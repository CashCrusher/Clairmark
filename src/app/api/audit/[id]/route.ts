import { NextResponse } from 'next/server';
import { getAudit } from '@/lib/clairmark/storage/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** État d'un audit pour l'écran d'analyse : { id, status, progress, score }. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const audit = await getAudit(id);
    if (!audit) {
      return NextResponse.json({ error: 'Audit introuvable.' }, { status: 404 });
    }
    return NextResponse.json(
      {
        id: audit.id,
        status: audit.status,
        progress: audit.progress ?? null,
        score: audit.score,
        errorMessage: audit.errorMessage ?? null,
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (error) {
    console.error('[clairmark] GET /api/audit/[id]', error);
    return NextResponse.json({ error: 'Lecture de l’audit impossible.' }, { status: 500 });
  }
}
