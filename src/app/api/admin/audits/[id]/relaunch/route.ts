import { NextResponse } from 'next/server';
import { verifyCsrfFromRequest } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { relaunchAuditAsAdmin } from '@/lib/clairmark/storage/admin-repo';
import { runAuditJob } from '@/lib/clairmark/server/audit-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Relance admin d'un audit (nouvelle version). Réservé au rôle admin ; 404 sinon. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getAuthContext();
  if (!auth || auth.user.role !== 'admin') {
    return NextResponse.json({ error: 'Introuvable.' }, { status: 404 });
  }
  if (!(await verifyCsrfFromRequest(request))) {
    return NextResponse.json({ error: 'Jeton de sécurité manquant ou invalide.' }, { status: 403 });
  }
  const { id } = await context.params;
  const started = await relaunchAuditAsAdmin({ auditId: id });
  if (!started.ok) {
    return NextResponse.json({ error: started.message }, { status: started.reason === 'en_cours' ? 409 : 404 });
  }
  void runAuditJob(started.audit.id, started.site.url).catch((error) => {
    console.error('[clairmark] audit job (admin relance) failed', error);
  });
  return NextResponse.json({ auditId: started.audit.id }, { status: 202 });
}
