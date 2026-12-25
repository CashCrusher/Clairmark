import { NextRequest, NextResponse } from 'next/server';
import { getEnv } from '@/lib/clairmark/env';
import { getWidgetPayload } from '@/lib/clairmark/storage/account-repo';
import { isLocale, DEFAULT_LOCALE } from '@/i18n/config';

export const dynamic = 'force-dynamic';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'ETag',
};
// Cache public : 60 s navigateur, 5 min CDN, servi périmé pendant 24 h puis
// revalidé en arrière-plan ; en cas d'erreur serveur, le cache reste servi.
const CACHE_OK = 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400';
const CACHE_MISS = 'public, max-age=30, s-maxage=30';

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...CORS,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'If-None-Match',
      'Access-Control-Max-Age': '86400',
    },
  });
}

/** Compare un en-tête If-None-Match (liste, W/"…", "…") à l'ETag courant. */
function etagMatches(header: string | null, etag: string): boolean {
  if (!header) return false;
  const normalized = etag.replace(/^W\//, '');
  return header.split(',').some((part) => part.trim().replace(/^W\//, '') === normalized || part.trim() === '*');
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  // Clé invalide : réponse immédiate sans accès à la base.
  if (!key || !/^st_[A-Za-z0-9_-]{4,80}$/.test(key)) {
    return NextResponse.json(
      { error: 'Widget introuvable.' },
      { status: 404, headers: { ...CORS, 'Cache-Control': CACHE_MISS } },
    );
  }
  const appUrl = getEnv().appUrl;
  const lang = request.nextUrl.searchParams.get('lang');
  const locale = isLocale(lang) ? lang : DEFAULT_LOCALE;
  let payload = null;
  try {
    payload = await getWidgetPayload(key, appUrl, locale);
  } catch {
    return NextResponse.json(
      { error: 'Widget temporairement indisponible.' },
      { status: 503, headers: { ...CORS, 'Cache-Control': 'no-store', 'Retry-After': '60' } },
    );
  }
  if (!payload) {
    return NextResponse.json(
      { error: 'Widget introuvable.' },
      { status: 404, headers: { ...CORS, 'Cache-Control': CACHE_MISS } },
    );
  }
  const etag = payload.etag;
  if (etagMatches(request.headers.get('if-none-match'), etag)) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ...CORS,
        ETag: etag,
        'Cache-Control': CACHE_OK,
      },
    });
  }
  return NextResponse.json(payload, {
    headers: {
      ...CORS,
      ETag: etag,
      'Cache-Control': CACHE_OK,
    },
  });
}
