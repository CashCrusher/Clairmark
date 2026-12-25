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
  Subscription,
  User,
  WidgetConfig,
} from '../domain';
import { GRID_DATE, GRID_VERSION } from '../grid-v4';
import { bandForScore } from '../scoring';
import { ALL_CRITERIA_BY_ID as CRITERIA_BY_ID } from '../grid-registry';
import { getEnv } from '../env';
import { DEFAULT_PLAN, siteQuotaFor } from '../plans';
import { refreshDate } from '../scoring';
import { normalizePageUrl, validatePublicUrl } from '../engine/url';
import { newId, parseJsonRow, readDb, updateDb, usesPostgres } from './json-store';
import { translate } from '@/i18n/translate';
import { localizedPath, type Locale } from '@/i18n/config';
import { getSql } from './pg';
import { expireStaleAudits, expireStaleAuditsInDb } from './repo';
import crypto from 'node:crypto';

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

/**
 * Profil applicatif d'un utilisateur Supabase Auth (id = auth.users.id).
 * Crée le profil et son organisation (plan gratuit) au premier accès, met à
 * jour l'e-mail et le rôle admin (CLAIRMARK_ADMIN_EMAIL). Aucun mot de passe
 * n'est stocké ici : Supabase Auth s'en charge.
 */
export async function ensureAccountForAuthUser(params: {
  id: string;
  email: string;
  name?: string | null;
  now?: Date;
}): Promise<AccountWithOrg> {
  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  const email = params.email.trim().toLowerCase();
  const name = (params.name ?? '').trim() || email.split('@')[0] || email;
  const isAdmin = getEnv().adminEmails.includes(email);
  // Chemin rapide Postgres : deux lectures ciblées, aucune écriture si le profil
  // et son organisation existent déjà (évite une transaction à chaque page).
  if (usesPostgres()) {
    try {
      const sql = getSql();
      const rows = await sql`select
        (select data from profiles where id = ${params.id}::uuid limit 1) as profile,
        (select data from organizations where owner_user_id = ${params.id} limit 1) as org`;
      const profile = rows[0] ? parseJsonRow(rows[0].profile) : null;
      const org = rows[0] ? parseJsonRow(rows[0].org) : null;
      if (profile && org && profile.email === email && !(isAdmin && profile.role !== 'admin')) {
        return { user: profile as unknown as User, organization: org as unknown as Organization };
      }
    } catch (error) {
      console.error('[clairmark] lecture rapide du profil', error);
    }
  }
  return updateDb((db) => {
    let user = db.users.find((u) => u.id === params.id);
    if (!user) {
      // Ancien profil créé avec un autre identifiant pour le même e-mail : on le rattache.
      user = db.users.find((u) => u.email.toLowerCase() === email);
    }
    if (!user) {
      user = {
        id: params.id,
        email,
        name,
        role: isAdmin ? 'admin' : 'user',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.users.push(user);
    } else {
      if (user.id !== params.id) {
        const oldId = user.id;
        user.id = params.id;
        for (const org of db.organizations) if (org.ownerUserId === oldId) org.ownerUserId = params.id;
      }
      if (user.email !== email) user.email = email;
      if (isAdmin && user.role !== 'admin') user.role = 'admin';
      user.updatedAt = nowIso;
    }
    let organization = db.organizations.find((o) => o.ownerUserId === params.id);
    if (!organization) {
      organization = {
        id: newId('org'),
        name: user.name || email,
        slug: newId('org').toLowerCase(),
        ownerUserId: params.id,
        plan: DEFAULT_PLAN,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.organizations.push(organization);
    }
    return { user, organization };
  });
}

export type CreateAccountResult =
  | { ok: true; account: AccountWithOrg }
  | { ok: false; reason: 'email'; message: string };

/** Crée le profil et l'organisation d'un utilisateur Supabase Auth déjà créé. */
export async function createAccount(params: {
  id: string;
  name: string;
  email: string;
  now?: Date;
}): Promise<CreateAccountResult> {
  const email = params.email.trim().toLowerCase();
  const existing = await findUserByEmail(email);
  const existingById = await findUserById(params.id);
  if ((existing && existing.id !== params.id) || existingById) {
    return {
      ok: false,
      reason: 'email',
      message: 'Ce compte n’a pas pu être créé. Si vous avez déjà un compte, connectez-vous ou réinitialisez votre mot de passe.',
    };
  }
  const account = await ensureAccountForAuthUser({ id: params.id, email, name: params.name, now: params.now });
  return { ok: true, account };
}

export async function updateAccountLocale(userId: string, locale: 'en' | 'fr' | 'he'): Promise<void> {
  await updateDb((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return;
    user.locale = locale;
    user.updatedAt = new Date().toISOString();
  });
}

/** Enregistre le nom de l'organisation et, si fourni, le site suivi mis en avant. */
export async function updateOrganizationSettings(
  orgId: string,
  params: { name?: string; primarySiteId?: string | null },
): Promise<{ ok: boolean; message?: string }> {
  return updateDb((db) => {
    const org = db.organizations.find((o) => o.id === orgId);
    if (!org) return { ok: false, message: 'Compte introuvable.' };
    if (params.name !== undefined) {
      const name = params.name.trim();
      if (name.length < 2 || name.length > 80) {
        return { ok: false, message: 'Indiquez un nom d’organisation (2 caractères minimum).' };
      }
      org.name = name;
    }
    if (params.primarySiteId !== undefined) {
      if (params.primarySiteId === null || params.primarySiteId === '') {
        org.primarySiteId = null;
      } else {
        const site = db.sites.find((s) => s.id === params.primarySiteId && s.organizationId === orgId);
        if (!site) return { ok: false, message: 'Site introuvable dans votre espace.' };
        org.primarySiteId = site.id;
      }
    }
    org.updatedAt = new Date().toISOString();
    return { ok: true };
  });
}

/** Abonnement Whop le plus récent de l'organisation (pour la page Abonnement). */
export async function getSubscriptionForOrg(orgId: string): Promise<Subscription | null> {
  const db = await readDb();
  const list = db.subscriptions
    .filter((s) => s.organizationId === orgId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return list[0] ?? null;
}

/** Retrouve un audit de l'organisation (avec son site et son rapport public). */
export async function findAuditForOrg(
  orgId: string,
  auditId: string,
): Promise<{ audit: Audit; site: Site; report: Report | null } | null> {
  await expireStaleAudits();
  const db = await readDb();
  const audit = db.audits.find((a) => a.id === auditId);
  if (!audit) return null;
  const site = db.sites.find((s) => s.id === audit.siteId && s.organizationId === orgId);
  if (!site) return null;
  const report = db.reports.find((r) => r.auditId === audit.id) ?? null;
  return { audit, site, report };
}

export async function updateAccountName(userId: string, name: string): Promise<void> {
  await updateDb((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return;
    user.name = name;
    user.updatedAt = new Date().toISOString();
  });
}

/**
 * Suppression de compte (RGPD) : efface l'utilisateur, son organisation, ses
 * sites, tous les audits, constats, preuves, rapports, badges, plan d'action
 * et demandes de contact liées. Le compte Supabase Auth est supprimé par
 * l'appelant (auth.admin.deleteUser).
 */
export async function deleteAccount(userId: string): Promise<{ deletedAudits: number; deletedSites: number; auditIds: string[] }> {
  return updateDb((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { deletedAudits: 0, deletedSites: 0, auditIds: [] };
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
    db.contactRequests = db.contactRequests.filter((c) => c.email.toLowerCase() !== email.toLowerCase());
    db.users = db.users.filter((u) => u.id !== userId);
    return { deletedAudits, deletedSites, auditIds: Array.from(auditIds) };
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

function newWidgetKey(db: Database): string {
  let key = '';
  do {
    key = `st_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
  } while (db.sites.some((site) => site.widgetKey === key));
  return key;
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
  await expireStaleAudits();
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
      widgetKey: org.plan === 'pro' || org.plan === 'agence' ? newWidgetKey(db) : null,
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
    expireStaleAuditsInDb(db, now);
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
  await expireStaleAudits();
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
  await expireStaleAudits();
  const db = await readDb();
  const audit = db.audits.find((a) => a.id === auditId);
  if (!audit) return null;
  const site = db.sites.find((s) => s.id === audit.siteId);
  if (!site || site.organizationId !== orgId) return null;
  return { status: audit.status, audit };
}

/* ------------------------------ Widget auto-actualisé --------------------- */

/** Renvoie la clé widget d'un site (la génère si le plan est payant et absent). */
export async function getWidgetKeyForSite(orgId: string, siteId: string): Promise<string | null> {
  return updateDb((db) => {
    const site = db.sites.find((s) => s.id === siteId && s.organizationId === orgId);
    if (!site) return null;
    const org = site.organizationId ? db.organizations.find((o) => o.id === site.organizationId) : null;
    const paid = org?.plan === 'pro' || org?.plan === 'agence';
    if (!paid) {
      site.widgetKey = null;
      return null;
    }
    if (!site.widgetKey) site.widgetKey = newWidgetKey(db);
    site.updatedAt = new Date().toISOString();
    return site.widgetKey ?? null;
  });
}

/** Invalide l'ancienne clé et en génère une nouvelle (sites payants uniquement). */
export async function renewWidgetKey(orgId: string, siteId: string): Promise<string | null> {
  return updateDb((db) => {
    const site = db.sites.find((s) => s.id === siteId && s.organizationId === orgId);
    if (!site) return null;
    const org = site.organizationId ? db.organizations.find((o) => o.id === site.organizationId) : null;
    if (org?.plan !== 'pro' && org?.plan !== 'agence') return null;
    site.widgetKey = newWidgetKey(db);
    site.updatedAt = new Date().toISOString();
    return site.widgetKey;
  });
}

/**
 * Enregistre la personnalisation du widget d'un site (thème, format, style,
 * couleur, fond, transparence). Réservé aux sites de l'organisation.
 */
export async function updateWidgetConfigForSite(
  orgId: string,
  siteId: string,
  config: Partial<WidgetConfig>,
  now?: Date,
): Promise<boolean> {
  return updateDb((db) => {
    const site = db.sites.find((s) => s.id === siteId && s.organizationId === orgId);
    if (!site) return false;
    const previous = site.widgetConfig ?? {};
    site.widgetConfig = {
      theme: (config.theme ?? previous.theme ?? 'auto') as WidgetConfig['theme'],
      format: (config.format ?? previous.format ?? 'compact') as WidgetConfig['format'],
      style: (config.style ?? previous.style ?? 'rounded') as WidgetConfig['style'],
      color: config.color ?? previous.color ?? '#0E8C87',
      background: config.background ?? previous.background ?? 'transparent',
      transparent: config.transparent ?? previous.transparent ?? false,
    };
    site.updatedAt = (now ?? new Date()).toISOString();
    return true;
  });
}

// Alias pour compatibilité avec d'éventuels noms attendus.
export const updateSiteWidgetConfig = updateWidgetConfigForSite;
export const setWidgetConfig = updateWidgetConfigForSite;
export const saveWidgetConfig = updateWidgetConfigForSite;
export const setSiteWidgetConfig = updateWidgetConfigForSite;

/** Retrouve le site associé à une clé widget publique. */
export async function findSiteByWidgetKey(key: string): Promise<Site | null> {
  const db = await readDb();
  return db.sites.find((s) => s.widgetKey === key) ?? null;
}

function buildWidgetPayload(
  site: Site,
  org: Organization | null | undefined,
  latest: Audit | null | undefined,
  report: Report | null | undefined,
  appUrl: string,
  locale: Locale,
): {
  score: number;
  verdict: string;
  date: string;
  domain: string;
  reportUrl: string;
  updatedAt: string;
  etag: string;
  locale: Locale;
  labels: { loading: string; stale: string; aria: string };
} | null {
  if (!org || (org.plan !== 'pro' && org.plan !== 'agence')) return null;
  if (!latest || latest.status !== 'termine' || latest.score === null) return null;
  const reportUrl = report
    ? `${appUrl}${localizedPath(`/rapport/${report.publicSlug}`, locale)}`
    : `${appUrl}${localizedPath(`/audit/${latest.id}`, locale)}`;
  const band = bandForScore(latest.score);
  const updatedAt = latest.completedAt ?? latest.createdAt;
  return {
    score: latest.score,
    verdict: translate(locale, band.label),
    date: updatedAt,
    domain: site.domain,
    reportUrl,
    updatedAt,
    etag: `"${latest.id}:${updatedAt}:${locale}"`,
    locale,
    labels: {
      loading: translate(locale, 'Chargement…'),
      stale: translate(locale, 'À actualiser'),
      aria: translate(locale, 'Badge Clairmark'),
    },
  };
}

/** Données publiques du widget auto-actualisé (Pro/Agence) pour la clé donnée. */
export async function getWidgetPayload(key: string, appUrl: string, locale: Locale = 'en'): Promise<{
  score: number;
  verdict: string;
  date: string;
  domain: string;
  reportUrl: string;
  updatedAt: string;
  etag: string;
  locale: Locale;
  labels: { loading: string; stale: string; aria: string };
} | null> {
  // Production : une seule requête ciblée (site + organisation + dernier audit
  // terminé + rapport), au lieu de charger toute la base.
  if (usesPostgres()) {
    const sql = getSql();
    const rows = (await sql`
      select s.data as site, o.data as org, la.data as audit,
        (select r.data from reports r where r.audit_id = la.id limit 1) as report
      from sites s
      join organizations o on o.id = s.organization_id
      join lateral (
        select a.id, a.data from audits a
        where a.site_id = s.id and a.status = 'termine' and a.score is not null
        order by a.created_at desc
        limit 1
      ) la on true
      where s.widget_key = ${key}
      limit 1`) as Array<Record<string, unknown>>;
    const row = rows[0];
    if (!row) return null;
    const site = parseJsonRow(row.site) as unknown as Site | null;
    const org = parseJsonRow(row.org) as unknown as Organization | null;
    const audit = parseJsonRow(row.audit) as unknown as Audit | null;
    const report = parseJsonRow(row.report) as unknown as Report | null;
    if (!site) return null;
    return buildWidgetPayload(site, org, audit, report, appUrl, locale);
  }
  const db = await readDb();
  const site = db.sites.find((s) => s.widgetKey === key);
  if (!site) return null;
  const org = site.organizationId ? db.organizations.find((o) => o.id === site.organizationId) : null;
  const audits = auditsOfSite(db, site.id).filter((a) => a.status === 'termine' && a.score !== null);
  const latest = audits[0];
  if (!latest) return null;
  const report = db.reports.find((r) => r.auditId === latest.id);
  return buildWidgetPayload(site, org, latest, report, appUrl, locale);
}
