import crypto from 'node:crypto';
import type { AiAnalysis, Audit, AuditProgress, Badge, ContactRequest, Database, Evidence, Finding, Report, Site } from '../domain';
import type { AuditRunResult } from '../engine/engine';
import { GRID_DATE, GRID_VERSION } from '../grid-v4';
import { ALL_CRITERIA_BY_ID as CRITERIA_BY_ID } from '../grid-registry';
import { refreshDate } from '../scoring';
import { getEnv } from '../env';
import { normalizePageUrl, validatePublicUrl } from '../engine/url';
import { newId, parseJsonRow, readDb, updateDb, usesPostgres } from './json-store';
import { getSql } from './pg';

/**
 * Dépôt de données Clairmark. Seules les lectures/écritures du parcours d'essai
 * (site, audit, constat, preuve, rapport, badge, limite) sont implémentées ici ;
 * utilisateur, organisation, abonnement et contestation existent dans le schéma.
 */

export function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(`clairmark:${ip}`).digest('hex').slice(0, 16);
}

/* --------------------------- Audits bloqués ------------------------------- */

/** Au-delà de ce délai, un audit encore actif est forcément interrompu (fonction coupée). */
export const AUDIT_STALE_MESSAGE =
  'L’audit a été interrompu avant la fin (fonction coupée ou délai dépassé). Relancez l’audit pour obtenir un nouveau rapport.';

export function auditStaleAfterMs(): number {
  const raw = Number(process.env.CLAIRMARK_AUDIT_STALE_AFTER_MS);
  return Number.isFinite(raw) && raw >= 30_000 ? raw : 360_000;
}

/** Un audit « en attente » ou « en cours » dont le démarrage dépasse le délai est expiré. */
export function isStaleActiveAudit(audit: Audit, now = new Date()): boolean {
  if (audit.status !== 'en_attente' && audit.status !== 'en_cours') return false;
  const ref = Date.parse(audit.startedAt ?? audit.createdAt);
  if (!Number.isFinite(ref)) return false;
  return now.getTime() - ref > auditStaleAfterMs();
}

/** Marque un audit bloqué en erreur, avec un message clair et relançable. */
export function expireStaleAuditInPlace(audit: Audit, now = new Date()): boolean {
  if (!isStaleActiveAudit(audit, now)) return false;
  const ref = Date.parse(audit.startedAt ?? audit.createdAt);
  audit.status = 'erreur';
  audit.errorCode = 'timeout';
  audit.errorMessage = AUDIT_STALE_MESSAGE;
  audit.completedAt = now.toISOString();
  audit.durationMs = Math.max(0, now.getTime() - ref);
  audit.score = null;
  audit.band = null;
  audit.progress = { step: 'score', stepIndex: 6, stepCount: 7, detail: 'Analyse interrompue' };
  return true;
}

/** Expire tous les audits bloqués d'un instantané (mutation en place). */
export function expireStaleAuditsInDb(db: Database, now = new Date()): Audit[] {
  const expired: Audit[] = [];
  for (const audit of db.audits) {
    if (expireStaleAuditInPlace(audit, now)) expired.push(audit);
  }
  return expired;
}

/**
 * Marque en base les audits bloqués (fonction coupée sans écriture finale).
 * N'écrit que s'il y a réellement un audit à expirer.
 */
export async function expireStaleAudits(now = new Date()): Promise<number> {
  const snapshot = await readDb();
  if (!snapshot.audits.some((a) => isStaleActiveAudit(a, now))) return 0;
  return updateDb((db) => expireStaleAuditsInDb(db, now).length);
}

async function persistExpiredAudit(audit: Audit, now = new Date()): Promise<Audit> {
  if (!expireStaleAuditInPlace(audit, now)) return audit;
  const id = audit.id;
  await updateDb((db) => {
    const row = db.audits.find((a) => a.id === id);
    if (row) expireStaleAuditInPlace(row, now);
  }).catch(() => undefined);
  return audit;
}

/* --------------------------------- Lecture -------------------------------- */

export interface AuditDetails {
  audit: Audit;
  findings: (Finding & { evidence: Evidence[] })[];
  report: Report | null;
  badge: Badge | null;
}

export async function getAuditDetails(id: string): Promise<AuditDetails | null> {
  const db = await readDb();
  const audit = db.audits.find((a) => a.id === id);
  if (!audit) return null;
  await persistExpiredAudit(audit);
  const findings = db.findings
    .filter((f) => f.auditId === id)
    .map((f) => ({ ...f, evidence: db.evidence.filter((e) => e.findingId === f.id) }));
  const report = db.reports.find((r) => r.auditId === id) ?? null;
  const badge = db.badges.find((b) => b.auditId === id) ?? null;
  return { audit, findings, report, badge };
}

/**
 * Données minimales du badge intégré en iframe (audit + rapport), lues en une
 * seule requête ciblée en production au lieu de charger toute la base.
 */
export async function getBadgeEmbedData(id: string): Promise<{ audit: Audit; report: Report | null } | null> {
  if (usesPostgres()) {
    const sql = getSql();
    const rows = (await sql`
      select a.data as audit,
        (select r.data from reports r where r.audit_id = a.id limit 1) as report
      from audits a
      where a.id = ${id}
      limit 1`) as Array<Record<string, unknown>>;
    const row = rows[0];
    if (!row) return null;
    const audit = parseJsonRow(row.audit) as unknown as Audit | null;
    if (!audit) return null;
    const report = parseJsonRow(row.report) as unknown as Report | null;
    if (audit) await persistExpiredAudit(audit);
    return { audit, report };
  }
  const db = await readDb();
  const audit = db.audits.find((a) => a.id === id);
  if (!audit) return null;
  await persistExpiredAudit(audit);
  const report = db.reports.find((r) => r.auditId === id) ?? null;
  return { audit, report };
}

export async function getAudit(id: string): Promise<Audit | null> {
  const db = await readDb();
  const audit = db.audits.find((a) => a.id === id);
  if (!audit) return null;
  return persistExpiredAudit(audit);
}

export async function findReportByAudit(auditId: string): Promise<Report | null> {
  const db = await readDb();
  return db.reports.find((r) => r.auditId === auditId) ?? null;
}

export async function findReportBySlug(slug: string): Promise<Report | null> {
  const db = await readDb();
  return db.reports.find((r) => r.publicSlug === slug || r.id === slug) ?? null;
}

/* --------------------------------- Limites -------------------------------- */

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; reason: 'ip' | 'domaine'; message: string; retryAfterMinutes: number };

const HOUR_MS = 3_600_000;

/** Limite simple : N audits / heure / IP et 1 audit / délai / domaine. */
export async function checkRateLimit(ipHash: string, domain: string, now = new Date()): Promise<RateLimitResult> {
  const env = getEnv().rateLimit;
  const db = await readDb();
  const since = now.getTime() - HOUR_MS;
  const ipEvents = db.rateLimitEvents.filter((e) => e.scope === 'ip' && e.key === ipHash && new Date(e.at).getTime() >= since);
  if (ipEvents.length >= env.ipPerHour) {
    const oldest = ipEvents.map((e) => new Date(e.at).getTime()).sort((a, b) => a - b)[0];
    const retryAfterMinutes = Math.max(1, Math.ceil((oldest + HOUR_MS - now.getTime()) / 60_000));
    return {
      allowed: false,
      reason: 'ip',
      message: `Limite atteinte : ${env.ipPerHour} audits par heure. Réessayez dans ${retryAfterMinutes} min.`,
      retryAfterMinutes,
    };
  }
  const cooldownMs = env.domainCooldownMinutes * 60_000;
  const recentDomain = db.rateLimitEvents
    .filter((e) => e.scope === 'domaine' && e.key === domain && now.getTime() - new Date(e.at).getTime() < cooldownMs)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())[0];
  if (recentDomain) {
    const retryAfterMinutes = Math.max(
      1,
      Math.ceil((new Date(recentDomain.at).getTime() + cooldownMs - now.getTime()) / 60_000),
    );
    return {
      allowed: false,
      reason: 'domaine',
      message: `Ce domaine a déjà été audité récemment. Un nouvel audit sera possible dans ${retryAfterMinutes} min.`,
      retryAfterMinutes,
    };
  }
  return { allowed: true };
}

/* ------------------------------ Demandes de contact ------------------------ */

export type CreateContactResult =
  | { ok: true; request: ContactRequest }
  | { ok: false; reason: 'limite'; message: string };

/** Enregistre une demande de contact (5 par heure et par empreinte d'IP). */
export async function createContactRequest(params: {
  name: string;
  email: string;
  subject: string;
  message: string;
  site: string | null;
  ipHash: string;
  now?: Date;
}): Promise<CreateContactResult> {
  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  const since = now.getTime() - HOUR_MS;
  return updateDb((db): CreateContactResult => {
    const recent = db.contactRequests.filter((c) => c.ipHash === params.ipHash && new Date(c.createdAt).getTime() >= since);
    if (recent.length >= 5) {
      return {
        ok: false,
        reason: 'limite',
        message: 'Vous avez déjà envoyé plusieurs demandes dans l’heure. Réessayez dans un moment ou attendez notre réponse.',
      };
    }
    const request: ContactRequest = {
      id: newId('dem'),
      name: params.name,
      email: params.email,
      subject: params.subject,
      message: params.message,
      site: params.site,
      ipHash: params.ipHash,
      status: 'nouvelle',
      createdAt: nowIso,
    };
    db.contactRequests.push(request);
    return { ok: true, request };
  });
}

/* ------------------------------ Création d'audit --------------------------- */

export interface CreateAuditResult {
  audit: Audit;
  report: Report;
  badge: Badge;
}

/**
 * Vérifie la limite puis crée site + audit + rapport + badge en une transaction.
 * Renvoie null si la limite est atteinte.
 */
export async function createAuditWithLimit(params: {
  url: string;
  ipHash: string;
  now?: Date;
  /** Langue de rédaction du rapport IA (anglais par défaut). */
  locale?: 'fr' | 'en' | 'he';
}): Promise<{ ok: true; created: CreateAuditResult } | { ok: false; limit: RateLimitResult }> {
  const now = params.now ?? new Date();
  const checked = validatePublicUrl(params.url);
  if (!checked.ok) throw new Error(checked.message);
  const url = normalizePageUrl(checked.url);
  const domain = checked.url.hostname.toLowerCase().replace(/^www\./, '');

  const env = getEnv().rateLimit;
  return updateDb((db) => {
    const since = now.getTime() - HOUR_MS;
    db.rateLimitEvents = db.rateLimitEvents.filter((e) => now.getTime() - new Date(e.at).getTime() < 24 * HOUR_MS);

    const ipEvents = db.rateLimitEvents.filter((e) => e.scope === 'ip' && e.key === params.ipHash && new Date(e.at).getTime() >= since);
    if (ipEvents.length >= env.ipPerHour) {
      const oldest = ipEvents.map((e) => new Date(e.at).getTime()).sort((a, b) => a - b)[0];
      const retryAfterMinutes = Math.max(1, Math.ceil((oldest + HOUR_MS - now.getTime()) / 60_000));
      const limit: RateLimitResult = {
        allowed: false,
        reason: 'ip',
        message: `Limite atteinte : ${env.ipPerHour} audits par heure. Réessayez dans ${retryAfterMinutes} min.`,
        retryAfterMinutes,
      };
      return { ok: false as const, limit };
    }
    const cooldownMs = env.domainCooldownMinutes * 60_000;
    const recentDomain = db.rateLimitEvents
      .filter((e) => e.scope === 'domaine' && e.key === domain && now.getTime() - new Date(e.at).getTime() < cooldownMs)
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())[0];
    if (recentDomain) {
      const retryAfterMinutes = Math.max(
        1,
        Math.ceil((new Date(recentDomain.at).getTime() + cooldownMs - now.getTime()) / 60_000),
      );
      const limit: RateLimitResult = {
        allowed: false,
        reason: 'domaine',
        message: `Ce domaine a déjà été audité récemment. Un nouvel audit sera possible dans ${retryAfterMinutes} min.`,
        retryAfterMinutes,
      };
      return { ok: false as const, limit };
    }

    const nowIso = now.toISOString();
    const site = ensureSite(db, url, domain, nowIso);
    const auditId = newId('aud');
    const audit: Audit = {
      id: auditId,
      siteId: site.id,
      organizationId: null,
      url,
      domain,
      status: 'en_attente',
      gridVersion: GRID_VERSION,
      gridDate: GRID_DATE,
      createdAt: nowIso,
      score: null,
      band: null,
      subscores: [],
      topBrakes: [],
      pages: [],
      ipHash: params.ipHash,
      ...(params.locale ? { locale: params.locale } : {}),
      progress: { step: 'validation', stepIndex: 0, stepCount: 7, detail: 'Audit en file d’attente' },
    };
    const report: Report = {
      id: newId('rep'),
      auditId,
      organizationId: null,
      publicSlug: auditId,
      publishedAt: nowIso,
      fullAccess: true,
      scoreAtPublication: 0,
    };
    const badge: Badge = {
      id: newId('bdg'),
      auditId,
      reportId: report.id,
      organizationId: null,
      issuedAt: nowIso,
      refreshAfter: refreshDate(now).toISOString(),
      gridVersion: GRID_VERSION,
    };
    db.audits.push(audit);
    db.reports.push(report);
    db.badges.push(badge);
    db.rateLimitEvents.push({ id: newId('rl'), scope: 'ip', key: params.ipHash, at: nowIso });
    db.rateLimitEvents.push({ id: newId('rl'), scope: 'domaine', key: domain, at: nowIso });

    return { ok: true as const, created: { audit, report, badge } };
  });
}

function ensureSite(db: Database, url: string, domain: string, nowIso: string): Site {
  let site = db.sites.find((s) => s.url === url);
  if (!site) {
    site = {
      id: newId('site'),
      organizationId: null,
      url,
      domain,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.sites.push(site);
  } else {
    site.updatedAt = nowIso;
  }
  return site;
}

/* ------------------------------ Mise à jour ------------------------------- */

export async function markAuditStarted(id: string, now = new Date()): Promise<void> {
  await updateDb((db) => {
    const audit = db.audits.find((a) => a.id === id);
    if (!audit) return;
    audit.status = 'en_cours';
    audit.startedAt = now.toISOString();
  });
}

export async function updateAuditProgress(id: string, progress: AuditProgress): Promise<void> {
  await updateDb((db) => {
    const audit = db.audits.find((a) => a.id === id);
    if (!audit || audit.status === 'termine' || audit.status === 'erreur') return;
    audit.progress = progress;
    if (audit.status === 'en_attente') {
      audit.status = 'en_cours';
      audit.startedAt = audit.startedAt ?? new Date().toISOString();
    }
  });
}

/** Enregistre le résultat (succès ou erreur) : constats et preuves normalisés. */
export async function saveAuditResult(
  id: string,
  result: AuditRunResult,
  extra: { durationMs: number; captures?: Audit['captures']; ruleDurationMs?: number; aiAnalysis?: AiAnalysis },
): Promise<void> {
  await updateDb((db) => {
    const audit = db.audits.find((a) => a.id === id);
    if (!audit) return;
    const completedAt = new Date().toISOString();
    audit.completedAt = completedAt;
    audit.durationMs = extra.durationMs;
    audit.ruleDurationMs = extra.ruleDurationMs;
    audit.aiAnalysis = result.ok ? extra.aiAnalysis : undefined;
    audit.render = result.ok ? result.outcome.render : undefined;
    audit.siteType = result.ok ? result.outcome.siteType : undefined;
    audit.webSearch = result.ok ? result.outcome.webSearch : undefined;
    audit.digest = result.ok ? result.outcome.digest : undefined;
    audit.probes = result.ok ? result.outcome.probes : undefined;
    if (extra.captures) audit.captures = extra.captures;

    // Remplace les constats précédents (relance éventuelle).
    const oldFindingIds = new Set(db.findings.filter((f) => f.auditId === id).map((f) => f.id));
    db.findings = db.findings.filter((f) => f.auditId !== id);
    db.evidence = db.evidence.filter((e) => e.auditId !== id && !oldFindingIds.has(e.findingId ?? ''));

    if (!result.ok) {
      audit.status = 'erreur';
      audit.errorCode = result.error.code;
      audit.errorMessage = result.error.message;
      audit.score = null;
      audit.band = null;
      audit.subscores = [];
      audit.topBrakes = [];
      audit.pages = [];
      audit.progress = { step: 'score', stepIndex: 6, stepCount: 7, detail: 'Analyse interrompue' };
      return;
    }

    const outcome = result.outcome;
    audit.status = 'termine';
    audit.errorCode = undefined;
    audit.errorMessage = undefined;
    audit.score = outcome.score;
    audit.band = outcome.band;
    audit.subscores = outcome.subscores;
    audit.topBrakes = outcome.topBrakes;
    audit.pages = outcome.pages;
    audit.progress = { step: 'score', stepIndex: 6, stepCount: 7, detail: 'Analyse terminée' };

    for (const criterion of outcome.criteria) {
      const findingId = newId('fnd');
      db.findings.push({
        id: findingId,
        auditId: id,
        criterionId: criterion.criterionId,
        state: criterion.state,
        earned: criterion.earned,
        max: criterion.max,
        note: criterion.note,
        fixExample: CRITERIA_BY_ID.get(criterion.criterionId)?.fixExample ?? '',
        createdAt: completedAt,
      });
      for (const item of criterion.evidence) {
        db.evidence.push({
          id: newId('evd'),
          auditId: id,
          findingId,
          type: item.type,
          sourceUrl: item.sourceUrl,
          extract: item.extract,
          selector: item.selector,
          position: item.position,
          image: item.image,
          device: item.device,
          createdAt: completedAt,
        });
      }
    }

    const report = db.reports.find((r) => r.auditId === id);
    if (report) report.scoreAtPublication = outcome.score;
  });
}
