import { getEnv } from '../env';
import { runAudit } from '../engine/engine';
import { validatePublicUrl } from '../engine/url';
import { dataDir } from '../storage/json-store';
import {
  createAuditWithLimit,
  hashIp,
  markAuditStarted,
  saveAuditResult,
  updateAuditProgress,
} from '../storage/repo';

/**
 * Service d'audit côté serveur : crée l'audit (limites comprises), puis
 * lance l'analyse en arrière-plan. Le client suit la progression par polling.
 */

export type StartAuditResult =
  | { ok: true; auditId: string }
  | { ok: false; kind: 'validation' | 'limite'; message: string; retryAfterMinutes?: number };

export async function startAuditJob(params: { rawUrl: string; ip: string }): Promise<StartAuditResult> {
  const checked = validatePublicUrl(params.rawUrl);
  if (!checked.ok) {
    return { ok: false, kind: 'validation', message: checked.message };
  }

  const ipHash = hashIp(params.ip);
  const created = await createAuditWithLimit({ url: checked.url.toString(), ipHash });
  if (!created.ok) {
    return {
      ok: false,
      kind: 'limite',
      message: created.limit.allowed ? 'Limite atteinte.' : created.limit.message,
      retryAfterMinutes: created.limit.allowed ? undefined : created.limit.retryAfterMinutes,
    };
  }

  const auditId = created.created.audit.id;
  // Analyse en arrière-plan (le serveur Node garde le processus actif).
  void runAuditJob(auditId, checked.url.toString()).catch(async (error) => {
    await saveAuditResult(
      auditId,
      { ok: false, error: { code: 'erreur_interne', message: 'L’analyse a rencontré un problème inattendu. Réessayez dans un instant.' } },
      { durationMs: 0 },
    ).catch(() => undefined);
    console.error('[clairmark] audit job failed', error);
  });

  return { ok: true, auditId };
}

/**
 * File d'attente d'audits : un seul audit tourne à la fois par défaut
 * (CLAIRMARK_AUDIT_CONCURRENCY=1), pour tenir sur une instance à 2 Go. Un audit
 * lancé pendant qu'un autre tourne reste « en attente » puis démarre dès que la
 * place se libère : le serveur ne lance jamais deux Chromium en même temps.
 */
let runningAudits = 0;
const auditQueue: Array<() => void> = [];

async function acquireAuditSlot(): Promise<() => void> {
  const limit = getEnv().auditConcurrency;
  if (runningAudits >= limit) {
    await new Promise<void>((resolve) => auditQueue.push(resolve));
  }
  runningAudits += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    runningAudits -= 1;
    const next = auditQueue.shift();
    if (next) next();
  };
}

export async function runAuditJob(auditId: string, url: string): Promise<void> {
  const env = getEnv();
  const release = await acquireAuditSlot();
  try {
    const startedAt = Date.now();
    await markAuditStarted(auditId);

    // Rendu réel dans Chromium (mobile + bureau) et captures de preuve recadrées.
    // Les captures sont écrites dans le volume de données (dataDir/captures), pas
    // dans public/ : rien ne dépend d'un dossier hors volume en production.
    const result = await runAudit({
      url,
      maxPages: env.maxPages,
      auditId,
      publicDir: dataDir(),
      onProgress: (progress) => {
        void updateAuditProgress(auditId, progress).catch(() => undefined);
      },
    });

    await saveAuditResult(auditId, result, { durationMs: Date.now() - startedAt });
  } finally {
    release();
  }
}

/** Extrait l'IP cliente : uniquement via un proxy de confiance explicitement activé. */
export function clientIpFromHeaders(headers: Headers): string {
  const env = getEnv();
  if (env.rateLimit.trustProxy) {
    const forwarded = headers.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();
    const real = headers.get('x-real-ip');
    if (real) return real.trim();
  }
  return 'local';
}
