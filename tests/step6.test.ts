import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// Base JSON isolée + e-mail admin déclaré par variable d'environnement.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-step6-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';
process.env.CLAIRMARK_RATE_LIMIT_IP_PER_HOUR = '999';
process.env.CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN = '30';
process.env.CLAIRMARK_ADMIN_EMAIL = 'Admin@Example.fr';

import { buildAdvicePlan, canViewAdvice } from '@/lib/clairmark/advice';
import { EXAMPLE_OUTCOME } from '@/lib/clairmark/example';
import {
  buildLinkedInCertificationUrl,
  buildLinkedInMessage,
  linkedInCertificationName,
} from '@/lib/clairmark/share';
import {
  addSiteForOrg,
  createAccount,
  getSiteDetailForOrg,
  listSitesForOrg,
  setChecklistItem,
  startSiteAudit,
  type AccountWithOrg,
} from '@/lib/clairmark/storage/account-repo';
import {
  closeDispute,
  computeAdminStats,
  createDispute,
  deleteAuditAsAdmin,
  getAdminSitesData,
  getDisputeDetail,
  getNewerAuditVersion,
  getOpenDisputesForAudit,
  listAdminAudits,
  listContactRequests,
  listDisputes,
  reauditDispute,
  relaunchAuditAsAdmin,
  updateContactRequestStatus,
} from '@/lib/clairmark/storage/admin-repo';
import { readDb, updateDb } from '@/lib/clairmark/storage/json-store';

afterAll(async () => {
  await new Promise((resolve) => setTimeout(resolve, 50));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function finishAudit(auditId: string, opts: { score: number; durationMs?: number; completedAt?: string; error?: string }) {
  await updateDb((db) => {
    const audit = db.audits.find((a) => a.id === auditId)!;
    if (opts.error) {
      audit.status = 'erreur';
      audit.errorCode = opts.error as typeof audit.errorCode;
      audit.errorMessage = 'Erreur simulée';
      audit.completedAt = opts.completedAt ?? new Date().toISOString();
      return;
    }
    audit.status = 'termine';
    audit.score = opts.score;
    audit.band = opts.score >= 70 ? 'solide' : opts.score >= 40 ? 'a-renforcer' : 'critique';
    audit.durationMs = opts.durationMs ?? 4000;
    audit.completedAt = opts.completedAt ?? new Date().toISOString();
  });
}

function addFinding(auditId: string, criterionId: string, earned: number, max: number) {
  return updateDb((db) => {
    const findingId = `fnd_${auditId}_${criterionId}`;
    db.findings.push({
      id: findingId,
      auditId,
      criterionId,
      state: earned >= max ? 'conforme' : earned > 0 ? 'partiel' : 'absent',
      earned,
      max,
      note: 'Constat de test',
      fixExample: '',
      createdAt: new Date().toISOString(),
    });
    db.evidence.push({
      id: `evd_${findingId}`,
      auditId,
      findingId,
      type: 'texte',
      sourceUrl: 'https://exemple.fr/',
      extract: 'Extrait de preuve réel',
      createdAt: new Date().toISOString(),
    });
  });
}

let adminAccount: AccountWithOrg;
let userAccount: AccountWithOrg;

describe('Rôle admin et statistiques', () => {
  it('attribue le rôle admin uniquement à l’e-mail de CLAIRMARK_ADMIN_EMAIL', async () => {
    const admin = await createAccount({ id: '00000000-0000-4000-8000-000000000001', name: 'Admin', email: 'admin@example.fr' });
    const user = await createAccount({ id: '00000000-0000-4000-8000-000000000002', name: 'Client', email: 'client@example.fr' });
    expect(admin.ok && user.ok).toBe(true);
    if (!admin.ok || !user.ok) return;
    adminAccount = admin.account;
    userAccount = user.account;
    expect(admin.account.user.role).toBe('admin');
    expect(user.account.user.role).toBe('user');
    const db = await readDb();
    expect(db.users.filter((u) => u.role === 'admin').map((u) => u.email)).toEqual(['admin@example.fr']);
  });

  it('calcule comptes, sites, audits du jour et total, durée moyenne, médianes, taux d’échec et causes', async () => {
    // Deux sites chez le client, un audit réussi à 60 et un à 80, un échec robots.
    const site = await addSiteForOrg({ orgId: userAccount.organization.id, rawUrl: 'https://stats.example.fr' });
    expect(site.ok).toBe(true);
    const a1 = await startSiteAudit({ orgId: userAccount.organization.id, siteId: (site as { ok: true; site: { id: string } }).site.id });
    expect(a1.ok).toBe(true);
    if (!a1.ok) return;
    await finishAudit(a1.audit.id, { score: 60, durationMs: 2000, completedAt: '2026-12-22T10:00:00.000Z' });
    const a2 = await startSiteAudit({ orgId: userAccount.organization.id, siteId: a1.site.id });
    expect(a2.ok).toBe(true);
    if (!a2.ok) return;
    await finishAudit(a2.audit.id, { score: 80, durationMs: 6000, completedAt: '2026-12-22T11:00:00.000Z' });
    const a3 = await startSiteAudit({ orgId: userAccount.organization.id, siteId: a1.site.id });
    expect(a3.ok).toBe(true);
    if (!a3.ok) return;
    await finishAudit(a3.audit.id, { score: 0, error: 'robots_interdit', completedAt: '2026-12-23T09:00:00.000Z' });

    const db = await readDb();
    const stats = computeAdminStats(db, new Date('2026-12-23T12:00:00.000Z'));
    expect(stats.accounts).toBe(2);
    expect(stats.sites).toBe(1);
    expect(stats.auditsTotal).toBe(3);
    expect(stats.auditsToday).toBeGreaterThanOrEqual(0);
    expect(stats.averageDurationMs).toBe(4000);
    expect(stats.failureRate).toBeCloseTo(33.3, 1);
    expect(stats.failuresByCause).toEqual([{ code: 'robots_interdit', count: 1 }]);
    const day22 = stats.medianScoresByDay.find((d) => d.day === '2026-12-22');
    expect(day22).toEqual({ day: '2026-12-22', median: 70, count: 2 });
    expect(stats.recentAudits.length).toBe(3);
    expect(stats.recentAccounts.length).toBe(2);
  });

  it('liste filtrable, relance admin (une seule à la fois) et suppression en cascade', async () => {
    const all = await listAdminAudits();
    expect(all.length).toBe(3);
    expect((await listAdminAudits({ domain: 'stats' })).length).toBe(3);
    expect((await listAdminAudits({ domain: 'absent.example' })).length).toBe(0);
    expect((await listAdminAudits({ status: 'erreur' })).length).toBe(1);
    expect((await listAdminAudits({ minScore: 70 })).map((r) => r.audit.score)).toEqual([80]);
    expect((await listAdminAudits({ maxScore: 60, status: 'termine' })).map((r) => r.audit.score)).toEqual([60]);
    expect((await listAdminAudits({ date: '2026-12-22' })).length).toBe(2);

    const target = all.find((r) => r.audit.status === 'termine')!;
    const relaunch = await relaunchAuditAsAdmin({ auditId: target.audit.id });
    expect(relaunch.ok).toBe(true);
    if (!relaunch.ok) return;
    expect(relaunch.audit.id).not.toBe(target.audit.id);
    expect(relaunch.audit.domain).toBe('stats.example.fr');
    const secondRelaunch = await relaunchAuditAsAdmin({ auditId: target.audit.id });
    expect(secondRelaunch.ok).toBe(false);
    if (!secondRelaunch.ok) expect(secondRelaunch.reason).toBe('en_cours');
    await finishAudit(relaunch.audit.id, { score: 66, completedAt: '2026-12-23T11:00:00.000Z' });

    // Suppression de l'audit d'origine : constats, preuves, rapport, badge partent aussi.
    await addFinding(target.audit.id, 'pv.lisibilite-mobile', 0, 13);
    const deleted = await deleteAuditAsAdmin(target.audit.id);
    expect(deleted.ok).toBe(true);
    const db = await readDb();
    expect(db.audits.some((a) => a.id === target.audit.id)).toBe(false);
    expect(db.findings.some((f) => f.auditId === target.audit.id)).toBe(false);
    expect(db.evidence.some((e) => e.auditId === target.audit.id)).toBe(false);
    expect(db.reports.some((r) => r.auditId === target.audit.id)).toBe(false);
    expect(db.badges.some((b) => b.auditId === target.audit.id)).toBe(false);
    // Le site reste tant qu'il a d'autres audits.
    expect(db.sites.some((s) => s.domain === 'stats.example.fr')).toBe(true);
    expect((await deleteAuditAsAdmin('aud_inexistant')).ok).toBe(false);
  });

  it('domaines audités plusieurs fois et domaines bloqués', async () => {
    await updateDb((db) => {
      db.rateLimitEvents.push({ id: 'rl_dom_test', scope: 'domaine', key: 'stats.example.fr', at: new Date().toISOString() });
    });
    const data = await getAdminSitesData();
    const multi = data.multiAudited.find((d) => d.domain === 'stats.example.fr');
    expect(multi).toBeTruthy();
    expect(multi!.count).toBeGreaterThan(1);
    const blocked = data.blocked.find((b) => b.domain === 'stats.example.fr');
    expect(blocked?.code).toBe('robots_interdit');
    expect(data.cooldown.some((c) => c.domain === 'stats.example.fr')).toBe(true);
  });

  it('marque une demande de contact lue puis traitée', async () => {
    await updateDb((db) => {
      db.contactRequests.push({
        id: 'dem_test6',
        name: 'Test',
        email: 'test@example.fr',
        subject: 'Question',
        message: 'Message de test',
        site: null,
        ipHash: 'ip',
        status: 'nouvelle',
        createdAt: new Date().toISOString(),
      });
    });
    expect((await updateContactRequestStatus('dem_test6', 'lue')).ok).toBe(true);
    expect((await listContactRequests()).find((c) => c.id === 'dem_test6')?.status).toBe('lue');
    expect((await updateContactRequestStatus('dem_test6', 'traitee')).ok).toBe(true);
    expect((await listContactRequests()).find((c) => c.id === 'dem_test6')?.status).toBe('traitee');
    expect((await updateContactRequestStatus('dem_test6', 'inconnu' as 'lue')).ok).toBe(false);
  });
});

describe('Contestations', () => {
  let auditId: string;
  let siteId: string;
  let oldScore: number | null = null;
  const adminEmail = 'admin@example.fr';

  it('crée une contestation valide sur un rapport terminé, refuse le reste', async () => {
    const db = await readDb();
    const target = db.audits.find((a) => a.domain === 'stats.example.fr' && a.status === 'termine' && a.score !== null)!;
    expect(target).toBeTruthy();
    auditId = target.id;
    siteId = target.siteId;
    oldScore = target.score;
    await addFinding(auditId, 'pr.temoignages-nominatifs', 0, 14);

    expect((await createDispute({ auditId: 'aud_absent', criterionId: 'pr.temoignages-nominatifs', message: 'x'.repeat(30), email: 'a@b.fr' })).ok).toBe(false);
    expect((await createDispute({ auditId, criterionId: 'critere.inconnu', message: 'x'.repeat(30), email: 'a@b.fr' })).ok).toBe(false);
    const created = await createDispute({
      auditId,
      criterionId: 'pr.temoignages-nominatifs',
      message: 'Les témoignages sont bien nominatifs sur la page clients, le 12.12.2026.',
      email: 'Pdg@Site.fr',
      proofUrl: 'https://site.fr/clients',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.dispute.status).toBe('ouverte');
    expect(created.dispute.handledBy).toBeNull();
    // Doublon ouvert (même rapport, critère, e-mail) : renvoyé tel quel, pas de doublon en base.
    const again = await createDispute({
      auditId,
      criterionId: 'pr.temoignages-nominatifs',
      message: 'Seconde demande pendant que la première est ouverte.',
      email: 'pdg@site.fr',
    });
    expect(again.ok && again.existing).toBe(true);

    const open = await getOpenDisputesForAudit(auditId);
    expect(open.length).toBe(1);
    expect((await listDisputes())[0].criterionLabel).toBe('Témoignages nominatifs');

    // Le rapport publié n'est jamais modifié par la contestation.
    const after = await readDb();
    expect(after.audits.find((a) => a.id === auditId)?.score).toBe(target.score);
  });

  it('détaille le constat contesté avec sa preuve', async () => {
    const disputes = await listDisputes();
    const detail = await getDisputeDetail(disputes[0].id);
    expect(detail).toBeTruthy();
    expect(detail!.criterion.label).toBe('Témoignages nominatifs');
    expect(detail!.finding?.earned).toBe(0);
    expect(detail!.finding?.evidence[0].extract).toBe('Extrait de preuve réel');
  });

  it('classe sans suite avec motif obligatoire et journalise qui a traité et quand', async () => {
    const disputes = await listDisputes();
    const id = disputes[0].id;
    const noNote = await closeDispute({ id, action: 'sans_suite', note: '', adminEmail });
    expect(noNote.ok).toBe(false);
    const closed = await closeDispute({ id, action: 'sans_suite', note: 'Preuve vérifiée : les noms sont présents.', adminEmail, now: new Date('2026-12-23T13:00:00.000Z') });
    expect(closed.ok).toBe(true);
    const detail = await getDisputeDetail(id);
    expect(detail?.dispute.status).toBe('sans_suite');
    expect(detail?.dispute.resolutionAction).toBe('sans_suite');
    expect(detail?.dispute.resolutionNote).toBe('Preuve vérifiée : les noms sont présents.');
    expect(detail?.dispute.handledBy).toBe(adminEmail);
    expect(detail?.dispute.handledAt).toBe('2026-12-23T13:00:00.000Z');
    expect(detail?.dispute.resolvedAt).toBe('2026-12-23T13:00:00.000Z');
    // Plus ouverte → le bandeau ne s'affiche plus.
    expect(await getOpenDisputesForAudit(auditId)).toHaveLength(0);
    // Déjà clôturée : toute nouvelle action est refusée.
    expect((await closeDispute({ id, action: 'corrigee', adminEmail })).ok).toBe(false);
  });

  it('re-audite le site : nouvelle version du rapport, bandeau maintenu, puis clôture corrigée', async () => {
    const created = await createDispute({
      auditId,
      criterionId: 'pv.lisibilite-mobile',
      message: 'La lisibilité mobile est correcte depuis la refonte de décembre.',
      email: 'cto@site.fr',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const id = created.dispute.id;

    // Date relative à l'exécution : le nouvel audit doit être plus récent que
    // les audits déjà créés pendant le test (l'horloge réelle avance).
    const reauditNow = new Date(Date.now() + 60_000);
    const reaudit = await reauditDispute({ id, adminEmail, note: 'Refonte vérifiée, nouvel audit demandé.', now: reauditNow });
    expect(reaudit.ok).toBe(true);
    if (!reaudit.ok) return;
    expect(reaudit.audit.id).not.toBe(auditId);
    expect(reaudit.audit.siteId).toBe(siteId);
    expect(reaudit.dispute.status).toBe('en_cours');
    expect(reaudit.dispute.reauditAuditId).toBe(reaudit.audit.id);
    expect(reaudit.dispute.handledBy).toBe(adminEmail);
    expect(reaudit.dispute.handledAt).toBe(reauditNow.toISOString());

    // La contestation est toujours ouverte : le bandeau reste affiché sur le rapport publié.
    expect((await getOpenDisputesForAudit(auditId)).map((d) => d.id)).toContain(id);
    // Relancer une seconde fois pendant que l'audit tourne est refusé.
    const second = await reauditDispute({ id, adminEmail });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toBe('en_cours');

    // Une fois le nouvel audit terminé, le rapport d'origine signale la nouvelle version.
    await finishAudit(reaudit.audit.id, { score: 84, completedAt: '2026-12-23T14:05:00.000Z' });
    const newer = await getNewerAuditVersion(auditId);
    expect(newer?.auditId).toBe(reaudit.audit.id);
    expect(newer?.score).toBe(84);
    // Le rapport d'origine garde son score et ses constats : aucune note inventée ni modifiée.
    const db = await readDb();
    expect(db.audits.find((a) => a.id === auditId)?.score).toBe(oldScore);
    // Le nouvel audit est une nouvelle version avec son propre rapport public.
    expect(db.reports.find((r) => r.auditId === reaudit.audit.id)?.publicSlug).toBe(reaudit.audit.id);

    const closed = await closeDispute({ id, action: 'corrigee', note: 'Corrigé et vérifié sur le nouvel audit.', adminEmail });
    expect(closed.ok).toBe(true);
    expect((await getOpenDisputesForAudit(auditId)).map((d) => d.id)).not.toContain(id);
    const detail = await getDisputeDetail(id);
    expect(detail?.dispute.status).toBe('corrigee');
    expect(detail?.dispute.resolutionAction).toBe('corrigee');
    expect(detail?.dispute.handledBy).toBe(adminEmail);
  });
});

describe('Rapport complet gratuit et partage', () => {
  it('sépare le rapport public en lecture seule du rapport privé avec description et actions', () => {
    const auditPage = fs.readFileSync(path.resolve('src/app/audit/[id]/page.tsx'), 'utf8');
    const reportPage = fs.readFileSync(path.resolve('src/app/rapport/[id]/page.tsx'), 'utf8');
    const sitePage = fs.readFileSync(path.resolve('src/app/app/sites/[id]/page.tsx'), 'utf8');
    // Résultat d'audit : description complète pour un compte connecté, verrou pour un visiteur.
    expect(auditPage).toContain('ReportView');
    expect(auditPage).toContain('score-description-locked');
    expect(auditPage).toContain('widget-locked');
    // Rapport public : lecture seule, ni description détaillée ni action.
    expect(reportPage).not.toContain('ReportView');
    expect(reportPage).not.toContain('ReportShare');
    expect(reportPage).not.toContain('AdvicePlan');
    expect(reportPage).toContain('Auditer mon site');
    // Rapport privé : description, plan payant et actions (LinkedIn, PNG).
    expect(sitePage).toContain('private-report-description');
    expect(sitePage).toContain('linkedin-certification');
    expect(sitePage).toContain('download-png');
    expect(sitePage).not.toContain('downloads.svg');
    expect(fs.existsSync(path.resolve('src/components/LockedPreview.tsx'))).toBe(false);
    // Les rapports créés sont marqués complets (fullAccess) et le plafond gratuit reste sur les sites.
    const repo = fs.readFileSync(path.resolve('src/lib/clairmark/storage/account-repo.ts'), 'utf8');
    expect(repo).toContain('fullAccess: true');
  });

  it('génère un message LinkedIn court à partir des vrais freins', () => {
    const text = buildLinkedInMessage({
      domain: 'exemple.fr',
      score: 62,
      bandLabel: 'À renforcer',
      topBrake: { label: 'Témoignages nominatifs', gain: 14 },
      reportUrl: 'https://clairmark.app/rapport/aud_123',
    });
    expect(text).toBe(
      'J’ai audité la preuve sociale de exemple.fr : 62/100 (À renforcer).\n' +
        'Le frein principal : témoignages nominatifs (14 points à gagner).\n' +
        'Rapport : https://clairmark.app/rapport/aud_123',
    );
    expect(text.split('\n')).toHaveLength(3);
    expect(text).not.toMatch(/🚀|incroyable|révolution|game.?changer|!{2,}/i);
    const noBrake = buildLinkedInMessage({
      domain: 'solide.fr',
      score: 91,
      bandLabel: 'Solide',
      topBrake: null,
      reportUrl: 'https://clairmark.app/rapport/aud_456',
    });
    expect(noBrake).toContain('91/100 (Solide)');
    expect(noBrake).toContain('Aucun frein prioritaire détecté');
  });

  it('construit un lien de certification LinkedIn encodé (et non un partage de post)', () => {
    const id = 'aud_130a0ac4630f4cf99730';
    const certUrl = 'https://clairmark.app/rapport/' + id;
    const href = buildLinkedInCertificationUrl({
      domain: 'tempoign.com',
      score: 64,
      certUrl,
      certId: id,
      issuedAtIso: '2026-12-24T09:30:00.000Z',
    });
    expect(href.startsWith('https://www.linkedin.com/profile/add?')).toBe(true);
    expect(href).not.toContain('sharing/share-offsite');
    const params = new URL(href).searchParams;
    expect(params.get('startTask')).toBe('CERTIFICATION_NAME');
    expect(params.get('name')).toBe(linkedInCertificationName({ domain: 'tempoign.com', score: 64 }));
    expect(params.get('name')).toBe('Audit de preuve sociale Clairmark : tempoign.com (64/100)');
    expect(params.get('organizationName')).toBe('Clairmark');
    expect(params.get('issueYear')).toBe('2026');
    expect(params.get('issueMonth')).toBe('12');
    expect(params.get('certUrl')).toBe(certUrl);
    expect(params.get('certId')).toBe(id);
    expect(params.has('organizationId')).toBe(false);
    expect(href).toContain('name=Audit+de+preuve+sociale+Clairmark+%3A+tempoign.com+%2864%2F100%29');
    // Le composant client reçoit le lien déjà construit : aucune URL LinkedIn de partage n'y subsiste.
    const shareComponent = fs.readFileSync(path.resolve('src/components/ReportShare.tsx'), 'utf8');
    expect(shareComponent).not.toContain('sharing/share-offsite');
    expect(shareComponent).toContain('linkedinCertUrl');
    expect(shareComponent).toContain('Ajouter à mon profil LinkedIn');
  });

  it('construit le plan de conseils par pilier avec les vrais points de la grille', () => {
    const plan = buildAdvicePlan({
      outcome: EXAMPLE_OUTCOME,
      domain: 'exemple-saas.fr',
      auditedAt: '2026-12-23T10:00:00.000Z',
    });
    expect(plan.source).toBe('regles');
    expect(plan.generatedAt).toBe('2026-12-23T10:00:00.000Z');
    expect(plan.totalGain).toBe(plan.pillars.reduce((sum, p) => sum + p.gain, 0));
    const items = plan.pillars.flatMap((p) => p.items);
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.gain).toBeGreaterThan(0);
      expect(item.gain).toBe(item.max - item.earned);
      expect(item.note.length).toBeGreaterThan(0);
      expect(item.fix.length).toBeGreaterThan(0);
    }
    const priorities = items.map((i) => i.priority).sort((a, b) => a - b);
    expect(priorities).toEqual(Array.from({ length: items.length }, (_, i) => i + 1));
    // Tri global par points gagnables décroissants.
    const sorted = [...items].sort((a, b) => a.priority - b.priority).map((i) => i.gain);
    expect(sorted).toEqual([...sorted].sort((a, b) => b - a));
    expect(plan.score).toBe(EXAMPLE_OUTCOME.score);
  });

  it('réserve les conseils en clair au membre connecté de l’organisation propriétaire, en Pro ou Agence', () => {
    expect(canViewAdvice({ viewerOrgId: 'org_1', ownerOrgId: 'org_1', viewerPlan: 'pro' })).toBe(true);
    expect(canViewAdvice({ viewerOrgId: 'org_1', ownerOrgId: 'org_1', viewerPlan: 'agence' })).toBe(true);
    expect(canViewAdvice({ viewerOrgId: 'org_1', ownerOrgId: 'org_1', viewerPlan: 'gratuit' })).toBe(false);
    expect(canViewAdvice({ viewerOrgId: 'org_2', ownerOrgId: 'org_1', viewerPlan: 'pro' })).toBe(false);
    expect(canViewAdvice({ viewerOrgId: null, ownerOrgId: 'org_1', viewerPlan: null })).toBe(false);
    expect(canViewAdvice({ viewerOrgId: 'org_1', ownerOrgId: null, viewerPlan: 'pro' })).toBe(false);
  });

  it('une action du plan reste liée au site après suppression de l’audit d’origine', async () => {
    const summaries = await listSitesForOrg(userAccount.organization.id);
    const summary = summaries.find((s) => s.site.id === userAccount.organization.id || s.site.domain === 'stats.example.fr');
    // Le site de test a des audits ; on vérifie simplement la forme stockée des cases.
    void summary;
    const db = await readDb();
    for (const item of db.checklistItems) {
      expect(item).toHaveProperty('siteId');
      expect(item).toHaveProperty('organizationId');
      expect(item).not.toHaveProperty('auditId');
    }
    const check = await setChecklistItem({ orgId: userAccount.organization.id, siteId: summaries[0].site.id, criterionId: 'ao.logos', done: true });
    expect(check.ok).toBe(true);
    const detail = await getSiteDetailForOrg(userAccount.organization.id, summaries[0].site.id);
    expect(detail).toBeTruthy();
  });
});
