import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { dataDir } from '@/lib/clairmark/storage/json-store';
import { capturesRemoteEnabled, publicCaptureUrl } from '@/lib/clairmark/storage/supabase-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

/**
 * Sert les captures de preuve.
 * - Avec Supabase : redirige vers l'URL publique du bucket « captures »
 *   (objet <auditId>/<fichier>.png, chemin imprévisible).
 * - Repli local (développement / tests) : lit CLAIRMARK_DATA_DIR/captures/<auditId>/<fichier>.png.
 */
export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.length !== 2) {
    return new NextResponse('Introuvable.', { status: 404 });
  }
  for (let i = 0; i < segments.length; i += 1) {
    const segment = segments[i];
    const isLast = i === segments.length - 1;
    if (!SEGMENT_RE.test(segment) || segment === '.' || segment === '..' || (isLast && !segment.endsWith('.png'))) {
      return new NextResponse('Introuvable.', { status: 404 });
    }
  }

  if (capturesRemoteEnabled()) {
    const url = publicCaptureUrl(segments.join('/'));
    if (!url) return new NextResponse('Introuvable.', { status: 404 });
    return new NextResponse(null, {
      status: 307,
      headers: { location: url, 'cache-control': 'public, max-age=31536000, immutable' },
    });
  }

  const root = path.join(dataDir(), 'captures');
  const file = path.resolve(root, ...segments);
  if (!file.startsWith(root + path.sep)) {
    return new NextResponse('Introuvable.', { status: 404 });
  }
  try {
    const data = await fs.readFile(file);
    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        'content-type': 'image/png',
        'content-length': String(data.byteLength),
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse('Introuvable.', { status: 404 });
  }
}
