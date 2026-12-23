import { NextResponse } from 'next/server';
import { verifyCsrfFromRequest } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { startSiteAudit } from '@/lib/clairmark/storage/account-repo';
import { scheduleAuditJob } from '@/lib/clairmark/server/audit-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Limite Hobby Vercel : 300 s. L'audit s'arrête de lui-même à 240 s (budget interne).
export const maxDuration = 300;

/** Relance un audit pour un site de l'espace client. Un seul audit en cours par site. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await verifyCsrfFromRequest(request))) {
    return NextResponse.json({ error: 'Jeton de sécurité manquant ou invalide.' }, { status: 403 });
  }
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: 'Vous devez être connecté.' }, { status: 401 });

  const { id } = await context.params;
  const started = await startSiteAudit({ orgId: auth.organization.id, siteId: id });
  if (!started.ok) {
    return NextResponse.json({ error: started.message }, { status: started.reason === 'en_cours' ? 409 : 404 });
  }
  await scheduleAuditJob(started.audit.id, started.site.url);
  return NextResponse.json({ auditId: started.audit.id }, { status: 202 });
}
