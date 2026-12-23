import fs from 'node:fs';
import path from 'node:path';

export const FIXED_NOW = new Date('2026-12-22T10:00:00.000Z');

export interface FakeSiteOptions {
  robots?: string | null;
  notFound?: string[];
}

/** Charge un mini-site de test : index.html → « / », nom.html → « /nom ». */
export function loadSiteFiles(folder: string): Record<string, string> {
  const dir = path.resolve(__dirname, '..', 'fixtures', folder);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.html')).sort();
  const pages: Record<string, string> = {};
  for (const file of files) {
    const route = file === 'index.html' ? '/' : `/${file.replace(/\.html$/, '')}`;
    pages[route] = fs.readFileSync(path.join(dir, file), 'utf8');
  }
  return pages;
}

/** Transport factice compatible fetch : aucune requête réseau réelle. */
export function fakeSiteTransport(origin: string, pages: Record<string, string>, options: FakeSiteOptions = {}): typeof fetch {
  const originUrl = new URL(origin);
  const robots = options.robots === undefined ? null : options.robots;
  const notFound = new Set(options.notFound ?? []);
  const SECURITY_HEADERS: Record<string, string> = {
    'strict-transport-security': 'max-age=31536000; includeSubDomains',
    'content-security-policy': "default-src 'self'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
  };

  const handler = async (input: RequestInfo | URL): Promise<Response> => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(raw, origin);
    const key = url.pathname.replace(/\/+$/, '') || '/';

    if (url.origin !== originUrl.origin) {
      return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain', ...SECURITY_HEADERS } });
    }
    if (key === '/robots.txt') {
      if (robots === null) {
        return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain', ...SECURITY_HEADERS } });
      }
      return new Response(robots, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS } });
    }
    if (notFound.has(key) || !(key in pages)) {
      return new Response('<html><body><h1>Page introuvable</h1></body></html>', {
        status: 404,
        headers: { 'content-type': 'text/html; charset=utf-8', ...SECURITY_HEADERS },
      });
    }
    return new Response(pages[key], { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', ...SECURITY_HEADERS } });
  };

  return handler as unknown as typeof fetch;
}
