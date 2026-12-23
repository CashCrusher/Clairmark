import { NextResponse } from 'next/server';
import { verifyCsrfFromRequest } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { updateContactRequestStatus } from '@/lib/clairmark/storage/admin-repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Change le statut d'une demande de contact (nouvelle / lue / traitee). Réservé au rôle admin. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth || auth.user.role !== 'admin') {
    return NextResponse.json({ error: 'Introuvable.' }, { status: 404 });
  }
  if (!(await verifyCsrfFromRequest(request))) {
    return NextResponse.json({ error: 'Jeton de sécurité manquant ou invalide.' }, { status: 403 });
  }
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { status?: string };
  if (!body.status || !['nouvelle', 'lue', 'traitee'].includes(body.status)) {
    return NextResponse.json({ error: 'Statut invalide.' }, { status: 400 });
  }
  const result = await updateContactRequestStatus(id, body.status as 'nouvelle' | 'lue' | 'traitee');
  if (!result.ok) return NextResponse.json({ error: 'Demande introuvable.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
