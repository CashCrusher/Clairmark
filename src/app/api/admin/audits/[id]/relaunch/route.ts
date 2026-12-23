import { NextResponse } from 'next/server';
import { verifyCsrfFromRequest } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { relaunchAuditAsAdmin } from '@/lib/clairmark/storage/admin-repo';
import { scheduleAuditJob } from '@/lib/clairmark/server/audit-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Limite Hobby Vercel : 300 s. L'audit s'arrête de lui-même à 240 s (budget interne).
export const maxDuration = 300;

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
  await scheduleAuditJob(started.audit.id, started.site.url);
  return NextResponse.json({ auditId: started.audit.id }, { status: 202 });
}
