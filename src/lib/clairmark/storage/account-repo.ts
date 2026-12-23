import type {
  Audit,
  AuditStatus,
  Badge,
  Database,
  Evidence,
  Finding,
  Organization,
  Report,
  Site,
  User,
} from '../domain';
import { CRITERIA_BY_ID, GRID_DATE, GRID_VERSION } from '../grid';
import { getEnv } from '../env';
import { DEFAULT_PLAN, siteQuotaFor } from '../plans';
import { refreshDate } from '../scoring';
import { normalizePageUrl, validatePublicUrl } from '../engine/url';
import { newId, readDb, updateDb } from './json-store';

/* ------------------------------- Comptes ---------------------------------- */

export interface AccountWithOrg {
  user: User;
  organization: Organization;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const db = await readDb();
  return db.users.find((u) => u.email === email) ?? null;
}

export async function findUserById(id: string): Promise<User | null> {
  const db = await readDb();
  return db.users.find((u) => u.id === id) ?? null;
}

export type CreateAccountResult =
  | { ok: true; account: AccountWithOrg }
  | { ok: false; reason: 'email'; message: string };

/** Crée l'utilisateur et son organisation (plan gratuit par défaut, champ plan prêt pour le paiement). */
export async function createAccount(params: {
  name: string;
  email: string;
  passwordHash: string;
  now?: Date;
}): Promise<CreateAccountResult> {
  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  return updateDb((db): CreateAccountResult => {
    if (db.users.some((u) => u.email === params.email)) {
      return { ok: false, reason: 'email', message: 'Ce compte n’a pas pu être créé. Si vous avez déjà un compte, connectez-vous ou réinitialisez votre mot de passe.' };
    }
    const user: User = {
      id: newId('usr'),
      email: params.email,
      name: params.name,
      passwordHash: params.passwordHash,
      // Rôle admin uniquement si l'e-mail est déclaré dans CLAIRMARK_ADMIN_EMAIL.
      // Aucune interface ne permet de s'auto-promouvoir.
      role: getEnv().adminEmails.includes(params.email.toLowerCase()) ? 'admin' : 'user',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const organization: Organization = {
      id: newId('org'),
      name: params.name ? `${params.name}` : params.email,
      slug: newId('org').toLowerCase(),
      ownerUserId: user.id,
      plan: DEFAULT_PLAN,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.users.push(user);
    db.organizations.push(organization);
    return { ok: true, account: { user, organization } };
  });
}

export async function updateAccountName(userId: string, name: string): Promise<void> {
  await updateDb((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return;
    user.name = name;
    user.updatedAt = new Date().toISOString();
  });
}

export async function updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
  await updateDb((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return;
    user.passwordHash = passwordHash;
    user.updatedAt = new Date().toISOString();
  });
}

export async function createPasswordReset(params: {
  userId: string;
  tokenHash: string;
  resetPath: string;
  now?: Date;
  ttlMs?: number;
}): Promise<{ expiresAt: string }> {
  const now = params.now ?? new Date();
  const ttl = params.ttlMs ?? 30 * 60_000;
  const expiresAt = new Date(now.getTime() + ttl).toISOString();
  await updateDb((db) => {
    // Un seul jeton actif par utilisateur.
    db.passwordResetTokens = db.passwordResetTokens.filter((t) => t.userId !== params.userId || t.usedAt);
    db.passwordResetTokens.push({
      id: newId('rst'),
      userId: params.userId,
      tokenHash: params.tokenHash,
      resetPath: params.resetPath,
      createdAt: now.toISOString(),
      expiresAt,
      usedAt: null,
    });
  });
  return { expiresAt };
}

export async function findValidPasswordReset(tokenHash: string, now = new Date()): Promise<{ userId: string; id: string } | null> {
  const db = await readDb();
  const row = db.passwordResetTokens.find((t) => t.tokenHash === tokenHash);
  if (!row || row.usedAt) return null;
  if (new Date(row.expiresAt).getTime() <= now.getTime()) return null;
  return { userId: row.userId, id: row.id };
}

export async function consumePasswordReset(tokenHash: string, newPasswordHash: string, now = new Date()): Promise<string | null> {
  return updateDb((db) => {
    const row = db.passwordResetTokens.find((t) => t.tokenHash === tokenHash);
    if (!row || row.usedAt || new Date(row.expiresAt).getTime() <= now.getTime()) return null;
    const user = db.users.find((u) => u.id === row.userId);
    if (!user) return null;
    row.usedAt = now.toISOString();
    user.passwordHash = newPasswordHash;
    user.updatedAt = now.toISOString();
    // Tous les jetons de cet utilisateur deviennent inutilisables.
    for (const t of db.passwordResetTokens) if (t.userId === user.id && !t.usedAt) t.usedAt = now.toISOString();
    return user.id;
  });
}

/**
 * Suppression de compte (RGPD) : efface l'utilisateur, son organisation, ses
 * sites, tous les audits, constats, preuves, rapports, badges, plan d'action,
 * sessions, jetons de réinitialisation et demandes de contact liées.
 */
export async function deleteAccount(userId: string): Promise<{ deletedAudits: number; deletedSites: number }> {
  return updateDb((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { deletedAudits: 0, deletedSites: 0 };
    const email = user.email;
    const orgIds = new Set(db.organizations.filter((o) => o.ownerUserId === userId).map((o) => o.id));
    const siteIds = new Set(db.sites.filter((s) => s.organizationId && orgIds.has(s.organizationId)).map((s) => s.id));
    const auditIds = new Set(
      db.audits
        .filter((a) => siteIds.has(a.siteId) || (a.organizationId && orgIds.has(a.organizationId)))
        .map((a) => a.id),
    );
    const deletedSites = siteIds.size;
    const deletedAudits = auditIds.size;

    db.checklistItems = db.checklistItems.filter((c) => !orgIds.has(c.organizationId) && !siteIds.has(c.siteId));
    db.findings = db.findings.filter((f) => !auditIds.has(f.auditId));
    db.evidence = db.evidence.filter((e) => !auditIds.has(e.auditId));
    db.reports = db.reports.filter((r) => !auditIds.has(r.auditId) && !(r.organizationId && orgIds.has(r.organizationId)));
    db.badges = db.badges.filter((b) => !auditIds.has(b.auditId) && !(b.organizationId && orgIds.has(b.organizationId)));
    db.audits = db.audits.filter((a) => !auditIds.has(a.id));
    db.sites = db.sites.filter((s) => !siteIds.has(s.id));
    db.subscriptions = db.subscriptions.filter((s) => !orgIds.has(s.organizationId));
    db.disputes = db.disputes.filter(
      (d) => !auditIds.has(d.auditId) && !siteIds.has(d.siteId) && !(d.organizationId && orgIds.has(d.organizationId)),
    );
    db.organizations = db.organizations.filter((o) => !orgIds.has(o.id));
    db.sessions = db.sessions.filter((s) => s.userId !== userId);
    db.passwordResetTokens = db.passwordResetTokens.filter((t) => t.userId !== userId);
    db.contactRequests = db.contactRequests.filter((c) => c.email.toLowerCase() !== email.toLowerCase());
    db.users = db.users.filter((u) => u.id !== userId);
    return { deletedAudits, deletedSites };
  });
}

/* ------------------------------ Sites et audits ---------------------------- */

export interface SiteSummary {
  site: Site;
  audits: Audit[];
  latest: Audit | null;
  previous: Audit | null;
  evolution: number | null;
  inProgress: Audit | null;
}

function auditsOfSite(db: Database, siteId: string): Audit[] {
  return db.audits
    .filter((a) => a.siteId === siteId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function summarizeSite(db: Database, site: Site): SiteSummary {
  const audits = auditsOfSite(db, site.id);
  const done = audits.filter((a) => a.status === 'termine' && a.score !== null);
  const latest = done[0] ?? null;
  const previous = done[1] ?? null;
  const evolution = latest && previous && latest.score !== null && previous.score !== null ? latest.score - previous.score : null;
  const inProgress = audits.find((a) => a.status === 'en_attente' || a.status === 'en_cours') ?? null;
  return { site, audits, latest, previous, evolution, inProgress };
}

export async function listSitesForOrg(orgId: string): Promise<SiteSummary[]> {
  const db = await readDb();
  return db.sites
    .filter((s) => s.organizationId === orgId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map((s) => summarizeSite(db, s));
}

export async function getOrgPlan(orgId: string): Promise<{ plan: Organization['plan']; maxSites: number }> {
  const db = await readDb();
  const org = db.organizations.find((o) => o.id === orgId);
  return { plan: org?.plan ?? DEFAULT_PLAN, maxSites: siteQuotaFor(org?.plan) };
}

export type AddSiteError = { ok: false; reason: 'validation' | 'quota' | 'doublon'; message: string };

export async function addSiteForOrg(params: { orgId: string; rawUrl: string; now?: Date }): Promise<{ ok: true; site: Site } | AddSiteError> {
  const checked = validatePublicUrl(params.rawUrl);
  if (!checked.ok) return { ok: false, reason: 'validation', message: checked.message };
  const url = normalizePageUrl(checked.url);
  const domain = checked.url.hostname.toLowerCase().replace(/^www\./, '');
  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  return updateDb((db): { ok: true; site: Site } | AddSiteError => {
    const org = db.organizations.find((o) => o.id === params.orgId);
    if (!org) return { ok: false, reason: 'validation', message: 'Compte introuvable.' };
    const owned = db.sites.filter((s) => s.organizationId === params.orgId);
    if (owned.some((s) => s.domain === domain || s.url === url)) {
      return { ok: false, reason: 'doublon', message: 'Ce site est déjà dans votre espace.' };
    }
    const quota = siteQuotaFor(org.plan);
    if (owned.length >= quota) {
      return {
        ok: false,
        reason: 'quota',
        message: `Limite de votre offre ${org.plan === 'gratuit' ? 'gratuite' : ''} atteinte : ${quota} sites maximum. Supprimez un site ou passez à l’offre Pro pour en suivre davantage.`.replace('  ', ' '),
      };
    }
    const site: Site = {
      id: newId('site'),
      organizationId: org.id,
      url,
      domain,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.sites.push(site);
    return { ok: true, site };
  });
}

export type StartSiteAuditResult =
  | { ok: true; audit: Audit; site: Site }
  | { ok: false; reason: 'introuvable' | 'en_cours'; message: string };

/** Crée un nouvel audit pour un site de l'organisation. Un seul audit en cours par site. */
export async function startSiteAudit(params: { orgId: string; siteId: string; now?: Date }): Promise<StartSiteAuditResult> {
  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  return updateDb((db): StartSiteAuditResult => {
    const site = db.sites.find((s) => s.id === params.siteId && s.organizationId === params.orgId);
    if (!site) return { ok: false, reason: 'introuvable', message: 'Site introuvable dans votre espace.' };
    const active = db.audits.find((a) => a.siteId === site.id && (a.status === 'en_attente' || a.status === 'en_cours'));
    if (active) {
      return { ok: false, reason: 'en_cours', message: 'Un audit est déjà en cours pour ce site. Attendez la fin avant de relancer.' };
    }
    const audit = buildAudit(db, site, params.orgId, nowIso);
    site.updatedAt = nowIso;
    return { ok: true, audit, site };
  });
}

function buildAudit(db: Database, site: Site, orgId: string, nowIso: string): Audit {
  const auditId = newId('aud');
  const audit: Audit = {
    id: auditId,
    siteId: site.id,
    organizationId: orgId,
    url: site.url,
    domain: site.domain,
    status: 'en_attente',
    gridVersion: GRID_VERSION,
    gridDate: GRID_DATE,
    createdAt: nowIso,
    score: null,
    band: null,
    subscores: [],
    topBrakes: [],
    pages: [],
    progress: { step: 'validation', stepIndex: 0, stepCount: 7, detail: 'Audit en file d’attente' },
  };
  const report: Report = {
    id: newId('rep'),
    auditId,
    organizationId: orgId,
    publicSlug: auditId,
    publishedAt: nowIso,
    fullAccess: true,
    scoreAtPublication: 0,
  };
  const badge: Badge = {
    id: newId('bdg'),
    auditId,
    reportId: report.id,
    organizationId: orgId,
    issuedAt: nowIso,
    refreshAfter: refreshDate(new Date(nowIso)).toISOString(),
    gridVersion: GRID_VERSION,
  };
  db.audits.push(audit);
  db.reports.push(report);
  db.badges.push(badge);
  return audit;
}

/**
 * Rattache un audit lancé sans compte (résultat public) à l'organisation qui
 * vient de créer un compte. Pas de perte du rapport : le site et ses audits
 * rejoignent l'espace, dans la limite du quota de sites.
 */
export async function claimAuditForOrg(params: { orgId: string; auditId: string; now?: Date }): Promise<
  { ok: true; siteId: string } | { ok: false; reason: 'introuvable' | 'quota'; message: string }
> {
  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  return updateDb((db) => {
    const audit = db.audits.find((a) => a.id === params.auditId);
    if (!audit) return { ok: false as const, reason: 'introuvable' as const, message: 'Cet audit est introuvable.' };
    if (audit.organizationId === params.orgId) return { ok: true as const, siteId: audit.siteId };
    const org = db.organizations.find((o) => o.id === params.orgId);
    if (!org) return { ok: false as const, reason: 'introuvable' as const, message: 'Compte introuvable.' };
    const auditSite = db.sites.find((s) => s.id === audit.siteId);
    if (!auditSite) return { ok: false as const, reason: 'introuvable' as const, message: 'Site de l’audit introuvable.' };

    const owned = db.sites.filter((s) => s.organizationId === org.id);
    const existing = owned.find((s) => s.domain === auditSite.domain && s.id !== auditSite.id);
    if (existing) {
      // Le site est déjà suivi : on rattache l'audit à ce site, sans doublon.
      audit.siteId = existing.id;
      audit.organizationId = org.id;
      existing.updatedAt = nowIso;
      const report = db.reports.find((r) => r.auditId === audit.id);
      if (report) report.organizationId = org.id;
      const badge = db.badges.find((b) => b.auditId === audit.id);
      if (badge) badge.organizationId = org.id;
      return { ok: true as const, siteId: existing.id };
    }
    if (auditSite.organizationId && auditSite.organizationId !== org.id) {
      return { ok: false as const, reason: 'introuvable' as const, message: 'Cet audit appartient déjà à un autre compte.' };
    }
    if (!auditSite.organizationId) {
      const quota = siteQuotaFor(org.plan);
      if (owned.length >= quota) {
        return {
          ok: false as const,
          reason: 'quota' as const,
          message: `Votre offre permet ${quota} sites. Ce résultat n’a pas pu être rattaché : supprimez un site puis réessayez.`,
        };
      }
      auditSite.organizationId = org.id;
      auditSite.updatedAt = nowIso;
      for (const a of db.audits) {
        if (a.siteId === auditSite.id) {
          a.organizationId = org.id;
          const report = db.reports.find((r) => r.auditId === a.id);
          if (report) report.organizationId = org.id;
          const badge = db.badges.find((b) => b.auditId === a.id);
          if (badge) badge.organizationId = org.id;
        }
      }
    } else {
      audit.organizationId = org.id;
    }
    return { ok: true as const, siteId: auditSite.id };
  });
}

/* --------------------------- Page site : détail ---------------------------- */

export interface SiteDetail {
  site: Site;
  audits: Audit[];
  latest: Audit | null;
  findingsByAudit: Record<string, (Finding & { evidence: Evidence[] })[]>;
  /** Critères cochés (organisation + site + critère) qui sont toujours en échec sur le dernier audit. */
  checklist: string[];
  /** Date du cochage par critère (conservée lors des relances). */
  checklistDates: Record<string, string>;
  reportId: string | null;
}

export async function getSiteDetailForOrg(orgId: string, siteId: string): Promise<SiteDetail | null> {
  const db = await readDb();
  const site = db.sites.find((s) => s.id === siteId && s.organizationId === orgId);
  if (!site) return null;
  const audits = auditsOfSite(db, site.id);
  const latest = audits.find((a) => a.status === 'termine' && a.score !== null) ?? null;
  const findingsByAudit: Record<string, (Finding & { evidence: Evidence[] })[]> = {};
  for (const audit of audits) {
    findingsByAudit[audit.id] = db.findings
      .filter((f) => f.auditId === audit.id)
      .map((f) => ({ ...f, evidence: db.evidence.filter((e) => e.findingId === f.id) }));
  }
  // Le plan d'action est rattaché à l'organisation + au site + au critère : il est
  // reporté sur le nouvel audit. Un critère coché qui passe à réussi sort de la liste
  // (il n'est plus un frein), sans perdre sa date de cochage pour autant.
  const failingIds = new Set(
    latest
      ? (findingsByAudit[latest.id] ?? [])
          .filter((f) => f.state !== 'non_verifiable' && f.earned < f.max && CRITERIA_BY_ID.has(f.criterionId))
          .map((f) => f.criterionId)
      : [],
  );
  const siteItems = db.checklistItems.filter((c) => c.organizationId === orgId && c.siteId === site.id);
  const checklist = latest ? siteItems.filter((c) => failingIds.has(c.criterionId)).map((c) => c.criterionId) : [];
  const checklistDates: Record<string, string> = {};
  for (const item of siteItems) checklistDates[item.criterionId] = item.doneAt;
  const report = latest ? db.reports.find((r) => r.auditId === latest.id) : null;
  return { site, audits, latest, findingsByAudit, checklist, checklistDates, reportId: report?.publicSlug ?? latest?.id ?? null };
}

/**
 * Coche ou décoche une action du plan. L'état appartient à l'organisation + au
 * site + au critère : il est reporté sur chaque nouvel audit. La date du premier
 * cochage est conservée tant que la case reste cochée.
 */
export async function setChecklistItem(params: {
  orgId: string;
  auditId?: string;
  siteId?: string;
  criterionId: string;
  done: boolean;
  now?: Date;
}): Promise<{ ok: boolean; done: boolean; message?: string; doneAt?: string }> {
  if (!CRITERIA_BY_ID.has(params.criterionId)) return { ok: false, done: false, message: 'Critère inconnu dans la grille en vigueur.' };
  const nowIso = (params.now ?? new Date()).toISOString();
  return updateDb((db) => {
    let siteId = params.siteId;
    if (!siteId && params.auditId) {
      const audit = db.audits.find((a) => a.id === params.auditId);
      siteId = audit?.siteId;
    }
    const site = siteId ? db.sites.find((s) => s.id === siteId) : undefined;
    if (!site || site.organizationId !== params.orgId) {
      return { ok: false, done: false, message: 'Site introuvable dans votre espace.' };
    }
    const existing = db.checklistItems.find(
      (c) => c.organizationId === params.orgId && c.siteId === site.id && c.criterionId === params.criterionId,
    );
    if (params.done) {
      if (!existing) {
        db.checklistItems.push({
          id: newId('chk'),
          organizationId: params.orgId,
          siteId: site.id,
          criterionId: params.criterionId,
          doneAt: nowIso,
        });
        return { ok: true, done: true, doneAt: nowIso };
      }
      // Déjà coché : on conserve la date du cochage d'origine.
      return { ok: true, done: true, doneAt: existing.doneAt };
    }
    db.checklistItems = db.checklistItems.filter(
      (c) => !(c.organizationId === params.orgId && c.siteId === site.id && c.criterionId === params.criterionId),
    );
    return { ok: true, done: false };
  });
}

/** Retrouve le site d'un audit pour rediriger après rattachement. */
export async function findAuditOwner(auditId: string): Promise<{ audit: Audit; site: Site } | null> {
  const db = await readDb();
  const audit = db.audits.find((a) => a.id === auditId);
  if (!audit) return null;
  const site = db.sites.find((s) => s.id === audit.siteId);
  if (!site) return null;
  return { audit, site };
}

/** Dernier statut connu d'un audit (pour l'affichage de la progression). */
export async function getAuditStatusForOrg(orgId: string, auditId: string): Promise<{ status: AuditStatus; audit: Audit } | null> {
  const db = await readDb();
  const audit = db.audits.find((a) => a.id === auditId);
  if (!audit) return null;
  const site = db.sites.find((s) => s.id === audit.siteId);
  if (!site || site.organizationId !== orgId) return null;
  return { status: audit.status, audit };
}
