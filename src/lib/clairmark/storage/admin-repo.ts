import type {
  Audit,
  AuditStatus,
  Badge,
  ContactRequest,
  Database,
  Dispute,
  DisputeResolutionAction,
  Finding,
  Report,
  Site,
} from '../domain';
import { GRID_DATE, GRID_VERSION } from '../grid-v4';
import { ALL_CRITERIA_BY_ID as CRITERIA_BY_ID } from '../grid-registry';
import { getEnv } from '../env';
import { refreshDate } from '../scoring';
import { newId, readDb, updateDb } from './json-store';
import { expireStaleAudits, expireStaleAuditsInDb } from './repo';
import { deleteAuditCaptures } from './supabase-storage';

/** Journal admin : trace chaque action d'administration (table admin_log). */
function logAdmin(
  db: Database,
  entry: { adminEmail: string | null; action: string; targetType: string | null; targetId: string | null; details?: Record<string, unknown> | null; nowIso: string },
): void {
  db.adminLog.push({
    id: newId('log'),
    adminEmail: entry.adminEmail,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    details: entry.details ?? null,
    createdAt: entry.nowIso,
  });
}

/* ------------------------------ Statistiques ------------------------------ */

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
}

function isoDay(iso: string): string {
  return iso.slice(0, 10);
}

export interface AdminStats {
  accounts: number;
  sites: number;
  auditsTotal: number;
  auditsToday: number;
  auditsDone: number;
  auditsInProgress: number;
  auditsError: number;
  averageDurationMs: number | null;
  failureRate: number | null;
  failuresByCause: { code: string; count: number }[];
  medianScoresByDay: { day: string; median: number; count: number }[];
  recentAudits: { id: string; domain: string; status: AuditStatus; score: number | null; createdAt: string; completedAt: string | null }[];
  recentAccounts: { id: string; email: string; name: string; createdAt: string; role: string }[];
  openDisputes: number;
  newContactRequests: number;
}

/** Indicateurs du tableau de bord admin, calculés sur les données réelles stockées. */
export async function getAdminStats(now = new Date()): Promise<AdminStats> {
  await expireStaleAudits(now);
  const db = await readDb();
  return computeAdminStats(db, now);
}

export function computeAdminStats(db: Database, now = new Date()): AdminStats {
  const today = now.toISOString().slice(0, 10);
  const done = db.audits.filter((a) => a.status === 'termine');
  const errors = db.audits.filter((a) => a.status === 'erreur');
  const inProgress = db.audits.filter((a) => a.status === 'en_attente' || a.status === 'en_cours');
  const durations = done.map((a) => a.durationMs).filter((d): d is number => typeof d === 'number' && d > 0);
  const averageDurationMs = durations.length ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length) : null;
  const finished = done.length + errors.length;
  const failureRate = finished > 0 ? Math.round((errors.length / finished) * 1000) / 10 : null;

  const causeMap = new Map<string, number>();
  for (const audit of errors) {
    const code = audit.errorCode ?? 'inconnue';
    causeMap.set(code, (causeMap.get(code) ?? 0) + 1);
  }
  const failuresByCause = Array.from(causeMap.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));

  const byDay = new Map<string, number[]>();
  for (const audit of done) {
    if (audit.score === null) continue;
    const day = isoDay(audit.completedAt ?? audit.createdAt);
    const list = byDay.get(day) ?? [];
    list.push(audit.score);
    byDay.set(day, list);
  }
  const medianScoresByDay = Array.from(byDay.entries())
    .filter(([day]) => day <= today)
    .map(([day, scores]) => ({ day, median: median(scores) ?? 0, count: scores.length }))
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .slice(0, 7);

  const recentAudits = db.audits
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10)
    .map((a) => ({
      id: a.id,
      domain: a.domain,
      status: a.status,
      score: a.score,
      createdAt: a.createdAt,
      completedAt: a.completedAt ?? null,
    }));

  const recentAccounts = db.users
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 8)
    .map((u) => ({ id: u.id, email: u.email, name: u.name, createdAt: u.createdAt, role: u.role }));

  return {
    accounts: db.users.length,
    sites: db.sites.length,
    auditsTotal: db.audits.length,
    auditsToday: db.audits.filter((a) => isoDay(a.createdAt) === today).length,
    auditsDone: done.length,
    auditsInProgress: inProgress.length,
    auditsError: errors.length,
    averageDurationMs,
    failureRate,
    failuresByCause,
    medianScoresByDay,
    recentAudits,
    recentAccounts,
    openDisputes: db.disputes.filter((d) => d.status === 'ouverte' || d.status === 'en_cours').length,
    newContactRequests: db.contactRequests.filter((c) => c.status === 'nouvelle').length,
  };
}

/* ------------------------------ Audits (admin) ---------------------------- */

export interface AdminAuditFilters {
  domain?: string;
  status?: string;
  minScore?: number | null;
  maxScore?: number | null;
  date?: string;
}

export interface AdminAuditRow {
  audit: Audit;
  siteId: string;
  siteDomain: string;
  organizationId: string | null;
  reportSlug: string | null;
  activeOnSite: boolean;
}

export async function listAdminAudits(filters: AdminAuditFilters = {}): Promise<AdminAuditRow[]> {
  await expireStaleAudits();
  const db = await readDb();
  const statuses: AuditStatus[] = ['en_attente', 'en_cours', 'termine', 'erreur'];
  const domain = (filters.domain ?? '').trim().toLowerCase();
  const activeSiteIds = new Set(
    db.audits.filter((a) => a.status === 'en_attente' || a.status === 'en_cours').map((a) => a.siteId),
  );
  return db.audits
    .filter((audit) => {
      if (domain && !audit.domain.toLowerCase().includes(domain)) return false;
      if (filters.status && statuses.includes(filters.status as AuditStatus) && audit.status !== filters.status) return false;
      if (typeof filters.minScore === 'number' && (audit.score === null || audit.score < filters.minScore)) return false;
      if (typeof filters.maxScore === 'number' && (audit.score === null || audit.score > filters.maxScore)) return false;
      if (filters.date) {
        const day = isoDay(audit.completedAt ?? audit.createdAt);
        if (day !== filters.date && isoDay(audit.createdAt) !== filters.date) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 200)
    .map((audit) => {
      const site = db.sites.find((s) => s.id === audit.siteId);
      const report = db.reports.find((r) => r.auditId === audit.id);
      return {
        audit,
        siteId: audit.siteId,
        siteDomain: site?.domain ?? audit.domain,
        organizationId: audit.organizationId,
        reportSlug: report?.publicSlug ?? report?.id ?? audit.id,
        activeOnSite: activeSiteIds.has(audit.siteId),
      };
    });
}

function createAuditRecord(db: Database, site: Site, nowIso: string): Audit {
  const auditId = newId('aud');
  const orgId = site.organizationId;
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
  site.updatedAt = nowIso;
  return audit;
}

export type AdminRelaunchResult =
  | { ok: true; audit: Audit; site: Site }
  | { ok: false; reason: 'introuvable' | 'en_cours'; message: string };

/** Relance admin : crée un nouvel audit (nouvelle version du rapport) pour le site de l'audit. */
export async function relaunchAuditAsAdmin(params: { auditId: string; now?: Date }): Promise<AdminRelaunchResult> {
  const nowDate = params.now ?? new Date();
  const nowIso = nowDate.toISOString();
  return updateDb((db): AdminRelaunchResult => {
    expireStaleAuditsInDb(db, nowDate);
    const source = db.audits.find((a) => a.id === params.auditId);
    if (!source) return { ok: false, reason: 'introuvable', message: 'Audit introuvable.' };
    const site = db.sites.find((s) => s.id === source.siteId);
    if (!site) return { ok: false, reason: 'introuvable', message: 'Site introuvable.' };
    const active = db.audits.find((a) => a.siteId === site.id && (a.status === 'en_attente' || a.status === 'en_cours'));
    if (active) return { ok: false, reason: 'en_cours', message: 'Un audit est déjà en cours pour ce site.' };
    const audit = createAuditRecord(db, site, nowIso);
    logAdmin(db, { adminEmail: null, action: 'audit.relaunch', targetType: 'audit', targetId: params.auditId, details: { newAuditId: audit.id }, nowIso });
    return { ok: true, audit, site };
  });
}

/** Suppression admin d'un audit et de tout ce qui lui est rattaché (constats, preuves, rapport, badge, contestations). */
export async function deleteAuditAsAdmin(auditId: string, adminEmail: string | null = null): Promise<{ ok: boolean; message?: string }> {
  const result = await updateDb((db) => {
    const audit = db.audits.find((a) => a.id === auditId);
    if (!audit) return { ok: false, message: 'Audit introuvable.' };
    const site = db.sites.find((s) => s.id === audit.siteId);
    db.findings = db.findings.filter((f) => f.auditId !== auditId);
    db.evidence = db.evidence.filter((e) => e.auditId !== auditId);
    db.reports = db.reports.filter((r) => r.auditId !== auditId);
    db.badges = db.badges.filter((b) => b.auditId !== auditId);
    db.disputes = db.disputes.filter((d) => d.auditId !== auditId);
    db.audits = db.audits.filter((a) => a.id !== auditId);
    // Site anonyme devenu orphelin : on le retire aussi.
    if (site && !site.organizationId && !db.audits.some((a) => a.siteId === site.id)) {
      db.sites = db.sites.filter((s) => s.id !== site.id);
    }
    logAdmin(db, { adminEmail, action: 'audit.delete', targetType: 'audit', targetId: auditId, details: { domain: audit.domain }, nowIso: new Date().toISOString() });
    return { ok: true };
  });
  if (result.ok) await deleteAuditCaptures(auditId).catch(() => undefined);
  return result;
}

/* ------------------------------ Sites (admin) ----------------------------- */

const BLOCKING_CODES = new Set([
  'robots_interdit',
  'adresse_interne_refusee',
  'identifiants_url_refuses',
  'schema_non_supporte',
  'url_invalide',
  'http_erreur',
  'inaccessible',
]);

export interface AdminSitesData {
  multiAudited: { domain: string; count: number; lastAuditId: string; lastScore: number | null; lastDate: string; lastStatus: AuditStatus }[];
  blocked: { domain: string; auditId: string; code: string; message: string; date: string }[];
  cooldown: { domain: string; at: string; remainingMinutes: number }[];
}

/** Domaines audités plusieurs fois, domaines bloqués (refus technique ou délai de relance). */
export async function getAdminSitesData(now = new Date()): Promise<AdminSitesData> {
  const db = await readDb();
  const byDomain = new Map<string, Audit[]>();
  for (const audit of db.audits) {
    const domain = audit.domain.toLowerCase();
    const list = byDomain.get(domain) ?? [];
    list.push(audit);
    byDomain.set(domain, list);
  }
  const multiAudited = Array.from(byDomain.entries())
    .filter(([, list]) => list.length > 1)
    .map(([domain, list]) => {
      const sorted = list.slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const last = sorted[0];
      return {
        domain,
        count: list.length,
        lastAuditId: last.id,
        lastScore: last.score,
        lastDate: last.completedAt ?? last.createdAt,
        lastStatus: last.status,
      };
    })
    .sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain));

  const blocked: AdminSitesData['blocked'] = [];
  const seenBlocked = new Set<string>();
  const errored = db.audits
    .filter((a) => a.status === 'erreur' && a.errorCode && BLOCKING_CODES.has(a.errorCode))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  for (const audit of errored) {
    const key = `${audit.domain}|${audit.errorCode}`;
    if (seenBlocked.has(key)) continue;
    seenBlocked.add(key);
    blocked.push({
      domain: audit.domain,
      auditId: audit.id,
      code: audit.errorCode as string,
      message: audit.errorMessage ?? '',
      date: audit.completedAt ?? audit.createdAt,
    });
  }

  // Délai anti-abus par domaine encore actif (limite de relance).
  const cooldownMs = getEnv().rateLimit.domainCooldownMinutes * 60_000;
  const cooldown: AdminSitesData['cooldown'] = [];
  if (cooldownMs > 0) {
    const latestEvents = new Map<string, number>();
    for (const event of db.rateLimitEvents) {
      if (event.scope !== 'domaine') continue;
      const at = new Date(event.at).getTime();
      if (now.getTime() - at >= cooldownMs) continue;
      latestEvents.set(event.key, Math.max(latestEvents.get(event.key) ?? 0, at));
    }
    for (const [domain, at] of latestEvents) {
      cooldown.push({ domain, at: new Date(at).toISOString(), remainingMinutes: Math.max(1, Math.ceil((at + cooldownMs - now.getTime()) / 60_000)) });
    }
    cooldown.sort((a, b) => b.remainingMinutes - a.remainingMinutes);
  }
  return { multiAudited, blocked, cooldown };
}

/* --------------------------- Demandes de contact --------------------------- */

export async function listContactRequests(): Promise<ContactRequest[]> {
  const db = await readDb();
  return db.contactRequests.slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function updateContactRequestStatus(id: string, status: ContactRequest['status']): Promise<{ ok: boolean; message?: string }> {
  if (!['nouvelle', 'lue', 'traitee'].includes(status)) return { ok: false, message: 'Statut inconnu.' };
  return updateDb((db) => {
    const row = db.contactRequests.find((c) => c.id === id);
    if (!row) return { ok: false, message: 'Demande introuvable.' };
    row.status = status;
    return { ok: true };
  });
}

/* ------------------------------ Contestations ------------------------------ */

export interface DisputeRow extends Dispute {
  domain: string;
  score: number | null;
  criterionLabel: string;
}

export async function createDispute(params: {
  auditId: string;
  criterionId: string;
  message: string;
  email: string;
  proofUrl?: string | null;
  now?: Date;
}): Promise<{ ok: true; dispute: Dispute; existing: boolean } | { ok: false; message: string }> {
  const def = CRITERIA_BY_ID.get(params.criterionId);
  if (!def) return { ok: false, message: 'Choisissez le constat concerné dans la liste.' };
  const nowIso = (params.now ?? new Date()).toISOString();
  return updateDb((db) => {
    const audit = db.audits.find((a) => a.id === params.auditId);
    if (!audit || audit.status !== 'termine') return { ok: false as const, message: 'Ce rapport n’est pas contestable.' };
    // Une seule contestation ouverte par rapport, critère et e-mail.
    const existing = db.disputes.find(
      (d) =>
        d.auditId === audit.id &&
        d.criterionId === params.criterionId &&
        d.email.toLowerCase() === params.email.toLowerCase() &&
        (d.status === 'ouverte' || d.status === 'en_cours'),
    );
    if (existing) return { ok: true as const, dispute: existing, existing: true };
    const dispute: Dispute = {
      id: newId('lit'),
      auditId: audit.id,
      siteId: audit.siteId,
      organizationId: audit.organizationId,
      criterionId: params.criterionId,
      message: params.message,
      email: params.email,
      proofUrl: params.proofUrl || null,
      status: 'ouverte',
      resolutionAction: null,
      resolutionNote: null,
      handledBy: null,
      handledAt: null,
      reauditAuditId: null,
      createdAt: nowIso,
      resolvedAt: null,
    };
    db.disputes.push(dispute);
    return { ok: true as const, dispute, existing: false };
  });
}

export async function getOpenDisputesForAudit(auditId: string): Promise<Dispute[]> {
  const db = await readDb();
  return db.disputes
    .filter((d) => d.auditId === auditId && (d.status === 'ouverte' || d.status === 'en_cours'))
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export async function listDisputes(): Promise<DisputeRow[]> {
  const db = await readDb();
  const order = (d: Dispute) => (d.status === 'ouverte' ? 0 : d.status === 'en_cours' ? 1 : 2);
  return db.disputes
    .slice()
    .sort((a, b) => order(a) - order(b) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((d) => {
      const audit = db.audits.find((a) => a.id === d.auditId);
      return {
        ...d,
        domain: audit?.domain ?? '—',
        score: audit?.score ?? null,
        criterionLabel: CRITERIA_BY_ID.get(d.criterionId)?.label ?? d.criterionId,
      };
    });
}

export interface DisputeDetail {
  dispute: Dispute;
  audit: Audit | null;
  site: Site | null;
  criterion: { id: string; label: string; pillarLabel: string; points: number; description: string; fixExample: string };
  finding: (Finding & { evidence: Database['evidence'] }) | null;
  reaudit: Audit | null;
}

export async function getDisputeDetail(id: string): Promise<DisputeDetail | null> {
  const db = await readDb();
  const dispute = db.disputes.find((d) => d.id === id);
  if (!dispute) return null;
  const audit = db.audits.find((a) => a.id === dispute.auditId) ?? null;
  const site = db.sites.find((s) => s.id === dispute.siteId) ?? null;
  const def = CRITERIA_BY_ID.get(dispute.criterionId);
  const findingRow = db.findings.find((f) => f.auditId === dispute.auditId && f.criterionId === dispute.criterionId);
  const finding = findingRow
    ? { ...findingRow, evidence: db.evidence.filter((e) => e.findingId === findingRow.id) }
    : null;
  let pillarLabel = '';
  if (def) {
    const { ALL_PILLARS_BY_ID: PILLAR_BY_ID } = await import('../grid-registry');
    pillarLabel = PILLAR_BY_ID.get(def.pillarId)?.label ?? def.pillarId;
  }
  const reaudit = dispute.reauditAuditId ? db.audits.find((a) => a.id === dispute.reauditAuditId) ?? null : null;
  return {
    dispute,
    audit,
    site,
    criterion: def
      ? { id: def.id, label: def.label, pillarLabel, points: def.points, description: def.description, fixExample: def.fixExample }
      : { id: dispute.criterionId, label: dispute.criterionId, pillarLabel: '', points: 0, description: '', fixExample: '' },
    finding,
    reaudit,
  };
}

/** Clôture une contestation : classée sans suite (motif obligatoire) ou marquée corrigée. */
export async function closeDispute(params: {
  id: string;
  action: Extract<DisputeResolutionAction, 'sans_suite' | 'corrigee'>;
  note?: string | null;
  adminEmail: string;
  now?: Date;
}): Promise<{ ok: boolean; message?: string }> {
  const note = (params.note ?? '').trim();
  if (params.action === 'sans_suite' && note.length < 5) {
    return { ok: false, message: 'Indiquez un motif pour classer sans suite (5 caractères minimum).' };
  }
  const nowIso = (params.now ?? new Date()).toISOString();
  return updateDb((db) => {
    const dispute = db.disputes.find((d) => d.id === params.id);
    if (!dispute) return { ok: false, message: 'Contestation introuvable.' };
    if (dispute.status === 'sans_suite' || dispute.status === 'corrigee') {
      return { ok: false, message: 'Cette contestation est déjà clôturée.' };
    }
    dispute.status = params.action === 'sans_suite' ? 'sans_suite' : 'corrigee';
    dispute.resolutionAction = params.action;
    dispute.resolutionNote = note || null;
    dispute.handledBy = params.adminEmail;
    dispute.handledAt = nowIso;
    dispute.resolvedAt = nowIso;
    logAdmin(db, { adminEmail: params.adminEmail, action: `dispute.${params.action}`, targetType: 'dispute', targetId: dispute.id, nowIso });
    return { ok: true };
  });
}

/**
 * Re-audite le site d'une contestation : crée un nouvel audit (nouvelle version
 * du rapport public), sans jamais modifier le rapport publié existant. La
 * contestation passe « en cours d'examen » (le bandeau reste affiché sur
 * l'ancien rapport) et le nouvel audit est rattaché à la contestation.
 */
export async function reauditDispute(params: {
  id: string;
  adminEmail: string;
  note?: string | null;
  now?: Date;
}): Promise<{ ok: true; audit: Audit; site: Site; dispute: Dispute } | { ok: false; message: string; reason?: 'en_cours' | 'introuvable' }> {
  const nowDate = params.now ?? new Date();
  const nowIso = nowDate.toISOString();
  return updateDb((db) => {
    expireStaleAuditsInDb(db, nowDate);
    const dispute = db.disputes.find((d) => d.id === params.id);
    if (!dispute) return { ok: false as const, message: 'Contestation introuvable.', reason: 'introuvable' as const };
    if (dispute.status === 'sans_suite' || dispute.status === 'corrigee') {
      return { ok: false as const, message: 'Cette contestation est déjà clôturée.' };
    }
    const site = db.sites.find((s) => s.id === dispute.siteId);
    if (!site) return { ok: false as const, message: 'Site introuvable.', reason: 'introuvable' as const };
    const active = db.audits.find((a) => a.siteId === site.id && (a.status === 'en_attente' || a.status === 'en_cours'));
    if (active) {
      return { ok: false as const, message: 'Un audit est déjà en cours pour ce site. Attendez la fin avant de re-auditer.', reason: 'en_cours' as const };
    }
    const audit = createAuditRecord(db, site, nowIso);
    dispute.reauditAuditId = audit.id;
    dispute.status = 'en_cours';
    dispute.resolutionAction = 'reaudite';
    dispute.resolutionNote = (params.note ?? '').trim() || dispute.resolutionNote;
    dispute.handledBy = params.adminEmail;
    dispute.handledAt = nowIso;
    logAdmin(db, { adminEmail: params.adminEmail, action: 'dispute.reaudit', targetType: 'dispute', targetId: dispute.id, details: { newAuditId: audit.id }, nowIso });
    return { ok: true as const, audit, site, dispute };
  });
}

/** Version plus récente d'un audit pour le même site (créée par une re-audit admin ou une relance). */
export async function getNewerAuditVersion(auditId: string): Promise<{ auditId: string; date: string; score: number | null } | null> {
  const db = await readDb();
  const audit = db.audits.find((a) => a.id === auditId);
  if (!audit) return null;
  const newer = db.audits
    .filter(
      (a) =>
        a.siteId === audit.siteId &&
        a.id !== audit.id &&
        a.status === 'termine' &&
        a.score !== null &&
        new Date(a.createdAt).getTime() > new Date(audit.createdAt).getTime(),
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  if (!newer) return null;
  return { auditId: newer.id, date: newer.completedAt ?? newer.createdAt, score: newer.score };
}
