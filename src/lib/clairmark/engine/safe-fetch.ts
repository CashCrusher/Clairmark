import dns from 'node:dns/promises';
import type { AuditErrorCode } from '../domain';
import { isPublicIp, parseIPv4, validatePublicUrl } from './url';

/**
 * Récupération HTTP sûre : protection SSRF, redirections contrôlées,
 * délai maximal, taille de réponse limitée. Le contenu renvoyé est
 * considéré comme non fiable (jamais exécuté, seulement analysé).
 */

export const DEFAULT_TIMEOUT_MS = 8_000;
export const DEFAULT_MAX_BYTES = 1_500_000;
export const DEFAULT_MAX_REDIRECTS = 5;
export const CLAIRMARK_USER_AGENT =
  'ClairmarkBot/0.1 (+https://clairmark.example/robot; audit de preuve sociale)';

export class SafeFetchError extends Error {
  readonly code: AuditErrorCode;
  readonly httpStatus?: number;
  constructor(code: AuditErrorCode, message: string, httpStatus?: number) {
    super(message);
    this.name = 'SafeFetchError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export type LookupFn = (hostname: string) => Promise<{ address: string; family: number }[]>;

export interface SafeFetchOptions {
  method?: 'GET' | 'HEAD';
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  /** Injectable pour les tests ; par défaut fetch global. */
  transport?: typeof fetch;
  /** Injectable pour les tests ; par défaut dns.lookup. */
  lookup?: LookupFn;
  /** Ignorer la résolution DNS (tests avec transport factice). Défaut : true. */
  checkDns?: boolean;
  accept?: string;
  /** Autoriser les réponses non HTML (robots.txt, vérification de liens). */
  allowNonHtml?: boolean;
}

export interface SafeFetchResult {
  url: string;
  status: number;
  contentType: string;
  /** En-têtes HTTP réels de la réponse finale, en minuscules. */
  headers: Record<string, string>;
  body: string;
  truncated: boolean;
}

const defaultLookup: LookupFn = async (hostname) => {
  const rows = await dns.lookup(hostname, { all: true, verbatim: true });
  return rows.map((r) => ({ address: r.address, family: r.family }));
};

function isIpLiteral(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, '');
  return parseIPv4(clean) !== null || clean.includes(':');
}

/** Vérifie que tous les enregistrements DNS pointent vers des adresses publiques. */
export async function assertPublicDns(hostname: string, lookup: LookupFn = defaultLookup): Promise<void> {
  const clean = hostname.replace(/^\[|\]$/g, '');
  if (isIpLiteral(clean)) {
    if (!isPublicIp(clean)) {
      throw new SafeFetchError('adresse_interne_refusee', 'Cette adresse est interne ou privée.');
    }
    return;
  }
  let addresses: { address: string; family: number }[];
  try {
    addresses = await lookup(hostname);
  } catch {
    throw new SafeFetchError('inaccessible', `Impossible de résoudre le nom de domaine « ${hostname} ».`);
  }
  if (addresses.length === 0) {
    throw new SafeFetchError('inaccessible', `Le domaine « ${hostname} » n’a renvoyé aucune adresse.`);
  }
  for (const entry of addresses) {
    if (!isPublicIp(entry.address)) {
      throw new SafeFetchError('adresse_interne_refusee', `« ${hostname} » pointe vers une adresse interne.`);
    }
  }
}

function charsetOf(contentType: string): string {
  const match = contentType.match(/charset=["']?([\w-]+)/i);
  const label = (match?.[1] ?? 'utf-8').toLowerCase();
  if (['iso-8859-1', 'latin1', 'latin-1', 'windows-1252', 'cp1252'].includes(label)) return 'windows-1252';
  try {
    new TextDecoder(label);
    return label;
  } catch {
    return 'utf-8';
  }
}

async function readLimited(response: Response, maxBytes: number): Promise<{ body: string; truncated: boolean }> {
  const contentType = response.headers.get('content-type') ?? '';
  const declared = Number(response.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new SafeFetchError('reponse_trop_lourde', 'La page dépasse la taille maximale autorisée.');
  }
  const decoder = new TextDecoder(charsetOf(contentType), { fatal: false });
  if (!response.body) {
    const text = await response.text();
    return { body: text.slice(0, maxBytes), truncated: text.length > maxBytes };
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    if (total + value.byteLength > maxBytes) {
      chunks.push(value.subarray(0, maxBytes - total));
      total = maxBytes;
      truncated = true;
      await reader.cancel().catch(() => undefined);
      break;
    }
    chunks.push(value);
    total += value.byteLength;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { body: decoder.decode(merged), truncated };
}

/** Récupère une URL publique avec toutes les protections SSRF. */
export async function safeFetch(input: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const {
    method = 'GET',
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxBytes = DEFAULT_MAX_BYTES,
    maxRedirects = DEFAULT_MAX_REDIRECTS,
    transport = fetch,
    lookup = defaultLookup,
    checkDns = true,
    accept = 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
    allowNonHtml = false,
  } = options;

  let current = input;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const checked = validatePublicUrl(current);
    if (!checked.ok) {
      throw new SafeFetchError(checked.code, checked.message);
    }
    if (checkDns || isIpLiteral(checked.url.hostname)) {
      await assertPublicDns(checked.url.hostname, lookup);
    }

    let response: Response;
    try {
      response = await transport(checked.url.toString(), {
        method,
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'user-agent': CLAIRMARK_USER_AGENT,
          accept,
          'accept-language': 'fr-FR,fr;q=0.9,en;q=0.5',
        },
      });
    } catch (error) {
      const name = (error as { name?: string })?.name ?? '';
      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new SafeFetchError('timeout', 'Le site met trop de temps à répondre.');
      }
      throw new SafeFetchError('inaccessible', 'Le site est inaccessible pour le moment.');
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) {
        throw new SafeFetchError('http_erreur', 'Redirection sans destination.', response.status);
      }
      if (hop === maxRedirects) {
        throw new SafeFetchError('trop_de_redirections', 'Trop de redirections successives.');
      }
      let resolved: URL;
      try {
        resolved = new URL(location, checked.url);
      } catch {
        throw new SafeFetchError('http_erreur', 'Redirection invalide.', response.status);
      }
      // Chaque saut repasse par la validation SSRF complète (schéma, hôte, DNS).
      current = resolved.toString();
      continue;
    }

    const contentType = response.headers.get('content-type') ?? '';
    const isHtml = /text\/html|application\/xhtml\+xml/i.test(contentType) || (method === 'HEAD' && !contentType);
    if (!allowNonHtml && method === 'GET' && response.status < 400 && !isHtml) {
      throw new SafeFetchError('contenu_non_html', 'La page demandée n’est pas une page HTML.', response.status);
    }
    let body = '';
    let truncated = false;
    try {
      if (method === 'GET') {
        const read = await readLimited(response, maxBytes);
        body = read.body;
        truncated = read.truncated;
      } else {
        await response.body?.cancel().catch(() => undefined);
      }
    } catch (error) {
      if (error instanceof SafeFetchError) throw error;
      const name = (error as { name?: string })?.name ?? '';
      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new SafeFetchError('timeout', 'Le site met trop de temps à répondre.');
      }
      throw new SafeFetchError('inaccessible', 'La réponse du site a été interrompue.');
    }
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    return { url: checked.url.toString(), status: response.status, contentType, headers, body, truncated };
  }
  throw new SafeFetchError('trop_de_redirections', 'Trop de redirections successives.');
}
