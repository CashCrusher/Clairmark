import { NextRequest, NextResponse } from 'next/server';
import { getEnv } from '@/lib/clairmark/env';
import { getWidgetPayload } from '@/lib/clairmark/storage/account-repo';

export const dynamic = 'force-dynamic';

const CORS = { 'Access-Control-Allow-Origin': '*' };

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

export async function GET(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!key || !key.startsWith('st_')) {
    return NextResponse.json({ error: 'Clé invalide.' }, { status: 404, headers: CORS });
  }
  const appUrl = getEnv().appUrl;
  const payload = await getWidgetPayload(key, appUrl);
  if (!payload) {
    return NextResponse.json({ error: 'Widget introuvable.' }, { status: 404, headers: CORS });
  }
  const etag = payload.etag;
  if (request.headers.get('if-none-match') === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ...CORS,
        ETag: etag,
        'Cache-Control': 'private, max-age=300',
      },
    });
  }
  return NextResponse.json(payload, {
    headers: {
      ...CORS,
      ETag: etag,
      'Cache-Control': 'private, max-age=300',
    },
  });
}