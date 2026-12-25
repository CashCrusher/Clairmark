import { NextResponse } from 'next/server';
import { LOCALE_HEADER, isLocale } from '@/i18n/config';
import { clientIpFromHeaders, startAuditJob } from '@/lib/clairmark/server/audit-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Limite Hobby Vercel : 300 s. Sur Vercel l'audit s'exécute avant la réponse,
// avec un budget interne de 240 s (voir audit-service.ts).
export const maxDuration = 300;

/** Démarre un audit : { url } → { id }. Renvoie 400 (validation) ou 429 (limite). */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Requête invalide. Envoyez { "url": "exemple.fr" }.' }, { status: 400 });
  }
  const rawUrl = typeof (body as { url?: unknown })?.url === 'string' ? (body as { url: string }).url : '';
  if (!rawUrl.trim()) {
    return NextResponse.json({ error: 'Saisissez l’adresse de votre site, par exemple exemple.fr.' }, { status: 400 });
  }
  try {
    const rawLocale = request.headers.get(LOCALE_HEADER);
    const locale = isLocale(rawLocale) ? rawLocale : undefined;
    const result = await startAuditJob({ rawUrl, ip: clientIpFromHeaders(request.headers), locale });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.message, kind: result.kind, retryAfterMinutes: result.retryAfterMinutes },
        { status: result.kind === 'limite' ? 429 : 400 },
      );
    }
    return NextResponse.json({ id: result.auditId }, { status: 202 });
  } catch (error) {
    console.error('[clairmark] POST /api/audit', error);
    return NextResponse.json({ error: 'Le service d’audit est momentanément indisponible. Réessayez dans un instant.' }, { status: 500 });
  }
}
