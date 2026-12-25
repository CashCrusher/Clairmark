import { getEnv } from '../env';
import { analyzeOutcomeWithAi, rulesOnlyAnalysis } from '../ai/analysis';
import type { AiAnalysis } from '../domain';
import { isLocale, type Locale } from '@/i18n/config';
import { getAudit } from '../storage/repo';
import { runAudit } from '../engine/engine';
import { validatePublicUrl } from '../engine/url';
import { capturePublicDir, uploadAuditCaptures } from '../storage/supabase-storage';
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

/**
 * Sur Vercel (fonction serverless), le travail en arrière-plan s'arrête dès que
 * la réponse est envoyée : l'audit est donc exécuté dans la requête, avant la
 * réponse (dans la limite maxDuration de 300 s). En local (serveur Node long),
 * il reste lancé en arrière-plan pour ne pas bloquer l'interface.
 * `CLAIRMARK_INLINE_AUDIT=1` force le mode requête (tests).
 */
export function runsAuditInline(): boolean {
  return Boolean(process.env.VERCEL) || process.env.CLAIRMARK_INLINE_AUDIT === '1';
}

/** Enregistre l'échec d'un job (même contrat que l'ancien lancement en arrière-plan). */
async function markJobFailed(auditId: string, error: unknown): Promise<void> {
  await saveAuditResult(
    auditId,
    { ok: false, error: { code: 'erreur_interne', message: 'L’analyse a rencontré un problème inattendu. Réessayez dans un instant.' } },
    { durationMs: 0 },
  ).catch(() => undefined);
  console.error('[clairmark] audit job failed', error);
}

/**
 * Démarre l'audit : en arrière-plan en local, ou de façon bloquante (await)
 * dans la requête sur Vercel. À attendre avec `await` partout : en local la
 * promesse se résout immédiatement, sur Vercel elle se résout à la fin de l'audit.
 */
export async function scheduleAuditJob(auditId: string, url: string, locale?: Locale): Promise<void> {
  if (runsAuditInline()) {
    try {
      await runAuditJob(auditId, url, locale);
    } catch (error) {
      await markJobFailed(auditId, error);
    }
    return;
  }
  void runAuditJob(auditId, url, locale).catch((error) => {
    void markJobFailed(auditId, error);
  });
}

export async function startAuditJob(params: { rawUrl: string; ip: string; locale?: Locale }): Promise<StartAuditResult> {
  const checked = validatePublicUrl(params.rawUrl);
  if (!checked.ok) {
    return { ok: false, kind: 'validation', message: checked.message };
  }

  const ipHash = hashIp(params.ip);
  const created = await createAuditWithLimit({ url: checked.url.toString(), ipHash, locale: params.locale });
  if (!created.ok) {
    return {
      ok: false,
      kind: 'limite',
      message: created.limit.allowed ? 'Limite atteinte.' : created.limit.message,
      retryAfterMinutes: created.limit.allowed ? undefined : created.limit.retryAfterMinutes,
    };
  }

  const auditId = created.created.audit.id;
  // En local : lancement en arrière-plan. Sur Vercel : attend la fin dans la requête.
  await scheduleAuditJob(auditId, checked.url.toString(), params.locale);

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

export async function runAuditJob(auditId: string, url: string, localeOverride?: Locale): Promise<void> {
  const env = getEnv();
  const release = await acquireAuditSlot();
  try {
    const startedAt = Date.now();
    const inline = runsAuditInline();
    // Budget de temps : sur Vercel, la fonction est coupée à 300 s (limite Hobby).
    // L'audit s'arrête de lui-même à 240 s (pages et liens restants omis, rapport
    // partiel honnête) pour laisser le temps d'envoyer les captures et d'écrire
    // le résultat. Surcharge possible : CLAIRMARK_AUDIT_TIME_BUDGET_MS.
    const budgetEnv = Number(process.env.CLAIRMARK_AUDIT_TIME_BUDGET_MS);
    const budgetMs = Number.isFinite(budgetEnv) && budgetEnv > 0 ? budgetEnv : inline ? 240_000 : 0;
    const deadlineAt = budgetMs > 0 ? startedAt + budgetMs : undefined;
    // Jusqu'à 8 pages (accueil compris), 15 s par page sur Vercel : le budget
    // temps de 240 s protège la limite de 300 s de la fonction.
    const maxPages = env.maxPages;
    await markAuditStarted(auditId);

    // Rendu réel dans Chromium (mobile + bureau) et captures de preuve recadrées.
    // Les captures sont écrites dans le volume de données (dataDir/captures), pas
    // dans public/ : rien ne dépend d'un dossier hors volume en production.
    // Les mises à jour de progression sont limitées à une écriture par seconde
    // (le client interroge toutes les 800 ms) : moins d'écritures Postgres, et
    // la sauvegarde finale n'attend pas une longue file de transactions.
    let lastProgressAt = 0;
    const result = await runAudit({
      url,
      maxPages,
      auditId,
      // Sur Vercel : /tmp (le dossier de l'application est en lecture seule).
      publicDir: capturePublicDir(),
      deadlineAt,
      pageTimeoutMs: inline ? 15_000 : undefined,
      onProgress: (progress) => {
        const now = Date.now();
        const isFinalStep = progress.step === 'score' || progress.stepIndex >= progress.stepCount - 1;
        if (!isFinalStep && now - lastProgressAt < 1000) return;
        lastProgressAt = now;
        void updateAuditProgress(auditId, progress).catch(() => undefined);
      },
    });

    // Les captures de preuve quittent le disque local vers le bucket Supabase
    // « captures » (chemin <auditId>/<fichier>.png). En repli local, elles restent
    // dans data/captures/<auditId>/.
    if (result.ok) {
      await uploadAuditCaptures(auditId).catch((error) => {
        console.error('[clairmark] envoi des captures Supabase échoué', error);
      });
    }

    // Analyse qualitative par IA : uniquement si l'audit a produit un score. Elle
    // commente les preuves mesurées et ne touche jamais au score ; si aucun
    // fournisseur ne répond, le rapport garde les règles seules (rules_only).
    let aiAnalysis: AiAnalysis | undefined;
    const ruleDurationMs = Date.now() - startedAt;
    if (result.ok) {
      const aiStartedAt = Date.now();
      const storedLocale = localeOverride ?? (await getAudit(auditId).catch(() => null))?.locale;
      const locale: Locale = storedLocale && isLocale(storedLocale) ? storedLocale : 'en';
      // L'IA (lecture des pages clés, recherche web complémentaire, synthèse) reste
      // dans le budget temps de l'audit pour ne pas dépasser la limite de la fonction.
      const aiBudgetMs = deadlineAt ? Math.max(8_000, Math.min(60_000, deadlineAt - Date.now() - 5_000)) : undefined;
      try {
        aiAnalysis = await analyzeOutcomeWithAi(result.outcome, { locale, analysisTimeoutMs: aiBudgetMs });
      } catch (error) {
        aiAnalysis = rulesOnlyAnalysis(
          `Erreur interne pendant l’analyse IA : ${error instanceof Error ? error.message : String(error)}`,
          Date.now() - aiStartedAt,
        );
      }
    }

    await saveAuditResult(auditId, result, {
      durationMs: Date.now() - startedAt,
      ruleDurationMs,
      aiAnalysis,
    });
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
