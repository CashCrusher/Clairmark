import fs from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Sert les captures de preuve écrites pendant les audits.
 * Un fichier ajouté dans public/ après le build n'est pas servi par `next start` :
 * cette route lit le disque à la demande, avec validation stricte du chemin.
 */
const AUDIT_ID_RE = /^aud_[A-Za-z0-9]+$/;
const FILE_RE = /^[A-Za-z0-9._-]+\.png$/;

export async function GET(_request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.length !== 2) {
    return new Response('Capture introuvable.', { status: 404 });
  }
  const [auditId, file] = segments;
  if (!AUDIT_ID_RE.test(auditId) || !FILE_RE.test(file)) {
    return new Response('Capture introuvable.', { status: 404 });
  }
  const base = path.resolve(process.cwd(), 'public', 'captures', auditId);
  const full = path.resolve(base, file);
  if (!full.startsWith(`${base}${path.sep}`)) {
    return new Response('Capture introuvable.', { status: 404 });
  }
  try {
    const data = await fs.readFile(full);
    return new Response(new Uint8Array(data), {
      headers: {
        'content-type': 'image/png',
        'content-length': String(data.byteLength),
        'cache-control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Capture introuvable.', { status: 404 });
  }
}
