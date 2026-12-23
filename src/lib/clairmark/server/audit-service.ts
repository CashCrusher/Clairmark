import type { Audit } from '../domain';
import { getEnv } from '../env';
import { runAudit } from '../engine/engine';
import { capturePages } from '../engine/screenshots';
import { validatePublicUrl } from '../engine/url';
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

export async function runAuditJob(auditId: string, url: string): Promise<void> {
  const env = getEnv();
  const startedAt = Date.now();
  await markAuditStarted(auditId);

  const result = await runAudit({
    url,
    maxPages: env.maxPages,
    onProgress: (progress) => {
      void updateAuditProgress(auditId, progress).catch(() => undefined);
    },
  });

  let captures: Audit['captures'];
  if (result.ok && env.flags.screenshots) {
    try {
      const done = await capturePages(
        result.outcome.pages.map((p) => ({ url: p.url, label: p.role })),
        { auditId, maxPages: 2 },
      );
      if (done.length > 0) captures = done;
    } catch {
      captures = undefined;
    }
  }

  await saveAuditResult(auditId, result, { durationMs: Date.now() - startedAt, captures });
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
