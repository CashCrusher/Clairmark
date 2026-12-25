import { getAuthContext } from '@/lib/clairmark/auth/session';
import { readDb } from '@/lib/clairmark/storage/json-store';

/**
 * Export des données de l'organisation connectée (JSON téléchargeable).
 * Aucun secret n'est exporté : ni mot de passe, ni jeton, ni empreinte d'IP.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const db = await readDb();
  const orgId = auth.organization.id;
  const sites = db.sites.filter((s) => s.organizationId === orgId);
  const siteIds = new Set(sites.map((s) => s.id));
  const audits = db.audits
    .filter((a) => siteIds.has(a.siteId) || a.organizationId === orgId)
    .map((a) => {
      const { ipHash: _ipHash, ...rest } = a;
      return rest;
    });
  const auditIds = new Set(audits.map((a) => a.id));
  const payload = {
    exportedAt: new Date().toISOString(),
    user: {
      id: auth.user.id,
      email: auth.user.email,
      name: auth.user.name,
      locale: auth.user.locale ?? null,
      createdAt: auth.user.createdAt,
      updatedAt: auth.user.updatedAt,
    },
    organization: auth.organization,
    sites,
    audits,
    findings: db.findings.filter((f) => auditIds.has(f.auditId)),
    evidence: db.evidence.filter((e) => auditIds.has(e.auditId)),
    reports: db.reports.filter((r) => auditIds.has(r.auditId) || r.organizationId === orgId),
    badges: db.badges.filter((b) => auditIds.has(b.auditId) || b.organizationId === orgId),
    checklistItems: db.checklistItems.filter((c) => c.organizationId === orgId),
    subscriptions: db.subscriptions.filter((s) => s.organizationId === orgId),
  };
  const filename = `clairmark-export-${new Date().toISOString().slice(0, 10)}.json`;
  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'no-store',
    },
  });
}
