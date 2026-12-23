import { describe, expect, it } from 'vitest';
import { isForbiddenHostname, isPublicIp, validatePublicUrl } from '@/lib/clairmark/engine/url';
import { SafeFetchError, assertPublicDns, safeFetch } from '@/lib/clairmark/engine/safe-fetch';
import { EMPTY_ROBOTS, isPathAllowed, parseRobots } from '@/lib/clairmark/engine/robots';

describe('Protection SSRF — hôtes refusés', () => {
  it.each([
    'localhost',
    'LOCALHOST',
    'app.localhost',
    'mon-site.local',
    'api.internal',
    'intranet',
    'metadata.google.internal',
    '127.0.0.1',
    '127.10.20.30',
    '10.0.0.1',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '[::1]',
    '::1',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
  ])('refuse %s', (host) => {
    expect(isForbiddenHostname(host)).toBe(true);
  });

  it.each(['exemple.fr', 'www.exemple.fr', 'sous.exemple.co.uk', '93.184.216.34', '2606:2800:220:1:248:1893:25c8:1946'])(
    'accepte %s',
    (host) => {
      expect(isForbiddenHostname(host)).toBe(false);
    },
  );

  it('refuse les adresses résolues non publiques', () => {
    expect(isPublicIp('93.184.216.34')).toBe(true);
    expect(isPublicIp('10.1.2.3')).toBe(false);
    expect(isPublicIp('169.254.169.254')).toBe(false);
    expect(isPublicIp('fe80::1')).toBe(false);
    expect(isPublicIp('2a00:1450:4007:80e::200e')).toBe(true);
  });
});

describe('Validation d’URL', () => {
  it('ajoute https:// quand le schéma manque', () => {
    const res = validatePublicUrl('exemple.fr');
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.url.toString()).toBe('https://exemple.fr/');
  });

  it('refuse les schémas non http(s) et les identifiants', () => {
    const ftp = validatePublicUrl('ftp://exemple.fr');
    expect(ftp.ok).toBe(false);
    if (!ftp.ok) expect(ftp.code).toBe('schema_non_supporte');
    const file = validatePublicUrl('file:///etc/passwd');
    expect(file.ok).toBe(false);
    const creds = validatePublicUrl('https://user:pass@exemple.fr');
    expect(creds.ok).toBe(false);
    if (!creds.ok) expect(creds.code).toBe('identifiants_url_refuses');
  });

  it('refuse les hôtes internes et les ports non standard', () => {
    const local = validatePublicUrl('http://localhost:3000');
    expect(local.ok).toBe(false);
    if (!local.ok) expect(local.code).toBe('adresse_interne_refusee');
    const port = validatePublicUrl('https://exemple.fr:6379');
    expect(port.ok).toBe(false);
    const okPort = validatePublicUrl('https://exemple.fr:8443/app');
    expect(okPort.ok).toBe(true);
  });

  it('refuse une URL vide ou invalide', () => {
    expect(validatePublicUrl('   ').ok).toBe(false);
    expect(validatePublicUrl('http://').ok).toBe(false);
    expect(validatePublicUrl('https://ex..').ok).toBe(false);
  });
});

describe('safeFetch', () => {
  const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];
  const internalLookup = async () => [{ address: '10.0.0.5', family: 4 }];

  it('refuse un domaine qui résout vers une IP privée', async () => {
    const transport = (async () => new Response('ok', { status: 200 })) as unknown as typeof fetch;
    await expect(safeFetch('https://piege.example', { transport, lookup: internalLookup, checkDns: true })).rejects.toMatchObject({
      code: 'adresse_interne_refusee',
    });
  });

  it('refuse une redirection vers une adresse interne', async () => {
    const transport = (async () =>
      new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data' } })) as unknown as typeof fetch;
    await expect(safeFetch('https://exemple.fr', { transport, lookup: publicLookup })).rejects.toMatchObject({
      code: 'adresse_interne_refusee',
    });
  });

  it('suit une redirection publique puis renvoie le contenu', async () => {
    const transport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === 'https://exemple.fr/') {
        return new Response(null, { status: 301, headers: { location: 'https://exemple.fr/accueil' } });
      }
      return new Response('<html><body>Bonjour</body></html>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
    }) as unknown as typeof fetch;
    const res = await safeFetch('https://exemple.fr', { transport, lookup: publicLookup });
    expect(res.url).toBe('https://exemple.fr/accueil');
    expect(res.body).toContain('Bonjour');
  });

  it('abandonne après trop de redirections', async () => {
    const transport = (async () => new Response(null, { status: 302, headers: { location: 'https://exemple.fr/boucle' } })) as unknown as typeof fetch;
    await expect(safeFetch('https://exemple.fr', { transport, lookup: publicLookup, maxRedirects: 2 })).rejects.toMatchObject({
      code: 'trop_de_redirections',
    });
  });

  it('convertit un délai dépassé en erreur timeout', async () => {
    const transport = (async () => {
      const err = new Error('timeout');
      err.name = 'TimeoutError';
      throw err;
    }) as unknown as typeof fetch;
    await expect(safeFetch('https://exemple.fr', { transport, lookup: publicLookup })).rejects.toMatchObject({ code: 'timeout' });
  });

  it('refuse une réponse trop lourde (en-tête ou flux)', async () => {
    const big = (async () => new Response('x'.repeat(100), { status: 200, headers: { 'content-type': 'text/html', 'content-length': '1000000' } })) as unknown as typeof fetch;
    await expect(safeFetch('https://exemple.fr', { transport: big, lookup: publicLookup, maxBytes: 100 })).rejects.toMatchObject({
      code: 'reponse_trop_lourde',
    });
    const streamed = (async () => new Response('x'.repeat(250), { status: 200, headers: { 'content-type': 'text/html' } })) as unknown as typeof fetch;
    const res = await safeFetch('https://exemple.fr', { transport: streamed, lookup: publicLookup, maxBytes: 100 });
    expect(res.body.length).toBe(100);
    expect(res.truncated).toBe(true);
  });

  it('refuse un contenu non HTML pour une page', async () => {
    const transport = (async () => new Response('{"a":1}', { status: 200, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch;
    await expect(safeFetch('https://exemple.fr', { transport, lookup: publicLookup })).rejects.toMatchObject({ code: 'contenu_non_html' });
    const robots = await safeFetch('https://exemple.fr/robots.txt', { transport, lookup: publicLookup, allowNonHtml: true });
    expect(robots.status).toBe(200);
  });

  it('assertPublicDns refuse un mélange public / privé', async () => {
    const mixed = async () => [
      { address: '93.184.216.34', family: 4 },
      { address: '192.168.0.10', family: 4 },
    ];
    await expect(assertPublicDns('mixte.example', mixed)).rejects.toBeInstanceOf(SafeFetchError);
  });
});

describe('robots.txt', () => {
  it('autorise par défaut quand le fichier est absent', () => {
    expect(isPathAllowed(EMPTY_ROBOTS, '/tarifs')).toBe(true);
  });

  it('applique le groupe « * » et la règle la plus longue', () => {
    const rules = parseRobots(['User-agent: *', 'Disallow: /admin', 'Allow: /admin/public', 'Disallow: /prive/', 'Crawl-delay: 2'].join('\n'));
    expect(rules.found).toBe(true);
    expect(rules.crawlDelay).toBe(2);
    expect(isPathAllowed(rules, '/tarifs')).toBe(true);
    expect(isPathAllowed(rules, '/admin/secret')).toBe(false);
    expect(isPathAllowed(rules, '/admin/public/page')).toBe(true);
    expect(isPathAllowed(rules, '/prive/dossier')).toBe(false);
  });

  it('préfère le groupe nommé clairmark au groupe « * »', () => {
    const rules = parseRobots(['User-agent: *', 'Disallow: /', '', 'User-agent: ClairmarkBot', 'Allow: /', 'Disallow: /clients'].join('\n'), 'clairmark');
    expect(isPathAllowed(rules, '/tarifs')).toBe(true);
    expect(isPathAllowed(rules, '/clients')).toBe(false);
  });

  it('gère les jokers et la fin de ligne', () => {
    const rules = parseRobots('User-agent: *\nDisallow: /*.json$\nDisallow: /recherche*\n');
    expect(isPathAllowed(rules, '/data.json')).toBe(false);
    expect(isPathAllowed(rules, '/data.json?x=1')).toBe(true);
    expect(isPathAllowed(rules, '/recherche?q=test')).toBe(false);
  });
});
