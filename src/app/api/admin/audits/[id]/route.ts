import { NextResponse } from 'next/server';
import { verifyCsrfFromRequest } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { deleteAuditAsAdmin } from '@/lib/clairmark/storage/admin-repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Suppression admin d'un audit et de ses données liées. Réservé au rôle admin ; 404 sinon. */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth || auth.user.role !== 'admin') {
    return NextResponse.json({ error: 'Introuvable.' }, { status: 404 });
  }
  if (!(await verifyCsrfFromRequest(request))) {
    return NextResponse.json({ error: 'Jeton de sécurité manquant ou invalide.' }, { status: 403 });
  }
  const { id } = await context.params;
  const result = await deleteAuditAsAdmin(id, auth.user.email);
  if (!result.ok) return NextResponse.json({ error: 'Audit introuvable.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
