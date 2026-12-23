import { NextResponse } from 'next/server';
import { verifyCsrfFromRequest } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { setChecklistItem } from '@/lib/clairmark/storage/account-repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Coche ou décoche une action du plan pour un audit de l'espace client. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await verifyCsrfFromRequest(request))) {
    return NextResponse.json({ error: 'Jeton de sécurité manquant ou invalide.' }, { status: 403 });
  }
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Vous devez être connecté.' }, { status: 401 });

  let body: { criterionId?: unknown; done?: unknown };
  try {
    body = (await request.json()) as { criterionId?: unknown; done?: unknown };
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }
  const criterionId = typeof body.criterionId === 'string' ? body.criterionId : '';
  const done = body.done === true;
  if (!criterionId) return NextResponse.json({ error: 'Critère manquant.' }, { status: 400 });

  const { id } = await context.params;
  const result = await setChecklistItem({ orgId: auth.organization.id, auditId: id, criterionId, done });
  if (!result.ok) return NextResponse.json({ error: result.message ?? 'Action impossible.' }, { status: 404 });
  return NextResponse.json({ ok: true, done: result.done, doneAt: result.doneAt ?? null }, { headers: { 'cache-control': 'no-store' } });
}
