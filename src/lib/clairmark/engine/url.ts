import type { AuditErrorCode } from '../domain';

/**
 * Validation d'URL et protection SSRF (partie pure, testable sans réseau).
 * Refuse : schémas autres que http/https, identifiants dans l'URL,
 * localhost, noms internes, IP privées / réservées / de métadonnées cloud.
 */

export type UrlCheck =
  | { ok: true; url: URL }
  | { ok: false; code: AuditErrorCode; message: string };

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);
const ALLOWED_PORTS = new Set(['', '80', '443', '8080', '8443']);

export const BLOCKED_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.lan',
  '.home.arpa',
  '.localdomain',
  '.intranet',
  '.corp',
];

export const BLOCKED_HOSTS = new Set([
  'localhost',
  'metadata',
  'metadata.google.internal',
  'instance-data',
  'kubernetes.default',
]);

function isPrivateIPv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (métadonnées cloud)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // multicast + réservé + broadcast
  return false;
}

/** Parse une IPv4 strictement en notation pointée. */
export function parseIPv4(host: string): [number, number, number, number] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    nums.push(n);
  }
  return nums as [number, number, number, number];
}

function isPrivateIPv6(raw: string): boolean {
  const host = raw.toLowerCase();
  if (host === '::' || host === '::1' || host === '0:0:0:0:0:0:0:0' || host === '0:0:0:0:0:0:0:1') {
    return true;
  }
  // IPv4 mappée : ::ffff:127.0.0.1 ou ::ffff:7f00:1
  const mappedDotted = host.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mappedDotted) {
    const v4 = parseIPv4(mappedDotted[1]);
    return v4 ? isPrivateIPv4(v4) : true;
  }
  const mappedHex = host.match(/::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1], 16);
    const lo = parseInt(mappedHex[2], 16);
    return isPrivateIPv4([(hi >> 8) & 255, hi & 255, (lo >> 8) & 255, lo & 255]);
  }
  // fc00::/7 (unique local), fe80::/10 (link-local), ff00::/8 (multicast)
  const first = host.split(':')[0];
  if (first.length > 0) {
    const firstHextet = parseInt(first.padStart(4, '0'), 16);
    if (Number.isNaN(firstHextet)) return true;
    if ((firstHextet & 0xfe00) === 0xfc00) return true;
    if ((firstHextet & 0xffc0) === 0xfe80) return true;
    if ((firstHextet & 0xff00) === 0xff00) return true;
    if (firstHextet === 0x0064 && host.startsWith('64:ff9b:')) return true; // NAT64
  }
  return false;
}

/** Vrai si l'hôte ne doit jamais être contacté par le moteur. */
export function isForbiddenHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '').replace(/^\[/, '').replace(/\]$/, '');
  if (!host) return true;
  if (BLOCKED_HOSTS.has(host)) return true;
  if (BLOCKED_SUFFIXES.some((suffix) => host.endsWith(suffix))) return true;
  if (host.includes('..') || host.startsWith('.') || host.endsWith('.')) return true;

  const v4 = parseIPv4(host);
  if (v4) return isPrivateIPv4(v4);

  if (host.includes(':')) return isPrivateIPv6(host);

  // Un nom d'hôte sans point est un nom interne (intranet, docker, etc.).
  if (!host.includes('.')) return true;

  // Chaque étiquette doit être un nom DNS valide.
  if (!host.split('.').every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return true;

  return false;
}

/** Vrai si l'adresse IP résolue est publique. */
export function isPublicIp(address: string): boolean {
  const v4 = parseIPv4(address);
  if (v4) return !isPrivateIPv4(v4);
  if (address.includes(':')) return !isPrivateIPv6(address);
  return false;
}

/** Valide et normalise une URL à auditer ou à suivre. */
export function validatePublicUrl(raw: string): UrlCheck {
  let candidate = raw.trim();
  if (!candidate) {
    return { ok: false, code: 'url_invalide', message: 'Saisissez l’adresse de votre site, par exemple exemple.fr.' };
  }
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, code: 'url_invalide', message: 'Cette adresse ne semble pas valide. Exemple attendu : https://exemple.fr' };
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    return {
      ok: false,
      code: 'schema_non_supporte',
      message: 'Seules les adresses http et https peuvent être auditées.',
    };
  }
  if (url.username || url.password) {
    return {
      ok: false,
      code: 'identifiants_url_refuses',
      message: 'Les adresses contenant un identifiant de connexion sont refusées.',
    };
  }
  if (!ALLOWED_PORTS.has(url.port)) {
    return {
      ok: false,
      code: 'adresse_interne_refusee',
      message: 'Ce port n’est pas ouvert aux audits. Utilisez l’adresse publique standard de votre site.',
    };
  }
  if (isForbiddenHostname(url.hostname)) {
    return {
      ok: false,
      code: 'adresse_interne_refusee',
      message: 'Cette adresse est interne ou privée. Un audit ne porte que sur un site public.',
    };
  }
  url.hash = '';
  url.username = '';
  url.password = '';
  return { ok: true, url };
}

/** Normalise une URL de page : sans fragment ni slash final (sauf racine). */
export function normalizePageUrl(url: URL): string {
  const copy = new URL(url.toString());
  copy.hash = '';
  let path = copy.pathname.replace(/\/+$/, '');
  if (!path) path = '/';
  return `${copy.protocol}//${copy.host}${path}${copy.search}`;
}

/** Hôte comparable : sans « www. ». */
export function hostKey(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

/** Clé de domaine pour la limite par domaine. */
export function domainKeyOf(url: URL): string {
  return hostKey(url.hostname);
}
