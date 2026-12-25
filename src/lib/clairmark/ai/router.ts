/**
 * Routeur IA multi-fournisseurs de Clairmark.
 *
 * Inspiré de https://github.com/tashfeenahmed/freellmapi
 * Copyright (c) freellmapi contributors — licence MIT.
 * Permission is hereby granted, free of charge, to any person obtaining a copy of
 * this software and associated documentation files (the "Software"), to deal in
 * the Software without restriction, including without limitation the rights to
 * use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
 * of the Software, and to permit persons to whom the Software is furnished to do
 * so, subject to the following conditions: the above copyright notice and this
 * permission notice shall be included in all copies or substantial portions of
 * the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 *
 * Ici : pool de fournisseurs gratuits + bascule automatique + état persistant
 * (Postgres Supabase), délai maximum par appel, 2 à 3 tentatives sur un même
 * fournisseur (retry court sur les 5xx), cooldown après 429 / 5xx / quota.
 */

import {
  activeProviders,
  isAiModeOff,
  resolveProvider,
  type ProviderConfig,
  type ProviderId,
  type ResolvedProvider,
} from './providers';
import {
  defaultProviderState,
  getProviderStates,
  saveProviderState,
  type ProviderState,
} from './state-store';
import { extractJsonObject, validateJsonSchema, type JsonSchema } from './schema';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AttemptRecord {
  provider: ProviderId;
  model: string;
  attempt: number;
  ok: boolean;
  httpStatus?: number;
  error?: string;
  durationMs?: number;
}

export interface RouterCommonOptions {
  timeoutMs?: number;
  totalTimeoutMs?: number;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  env?: NodeJS.ProcessEnv;
  sleep?: (ms: number) => Promise<void>;
}

export interface ChatCompletionOptions extends RouterCommonOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface GenerateJsonOptions extends ChatCompletionOptions {
  schema: JsonSchema;
  /** Validation métier supplémentaire (références, score inchangé, etc.). */
  validate?: (data: unknown) => string[];
  /** Nombre maximal de tentatives par fournisseur (1 à 3, défaut 2). */
  maxAttemptsPerProvider?: number;
  /** Attend un cooldown court (≤ 10 s) si le budget le permet au lieu de sauter le fournisseur. */
  waitShortCooldown?: boolean;
  /** Garde les fournisseurs prioritaires (Google en tête) avant les autres, même après un échec. */
  preferPrimary?: boolean;
  /** Dernière passe sur tous les fournisseurs disponibles si la première passe échoue. */
  finalPass?: boolean;
}

export interface ProviderRef {
  id: ProviderId;
  label: string;
  model: string;
}

export type ChatResult =
  | { ok: true; content: string; provider: ProviderRef; attempts: AttemptRecord[]; skipped?: string[]; durationMs: number }
  | {
      ok: false;
      reason: 'off' | 'all_failed' | 'timeout';
      error: string;
      attempts: AttemptRecord[];
      skipped?: string[];
      durationMs: number;
    };

export type GenerateJsonResult<T> =
  | { ok: true; data: T; provider: ProviderRef; attempts: AttemptRecord[]; skipped?: string[]; durationMs: number }
  | {
      ok: false;
      reason: 'off' | 'all_failed' | 'invalid_schema' | 'timeout';
      error: string;
      attempts: AttemptRecord[];
      skipped?: string[];
      durationMs: number;
    };

/** Surcharge globale facultative ; sinon chaque fournisseur a ses propres délais. */
function configuredProviderTimeoutMs(): number | null {
  const n = Number(process.env.CLAIRMARK_AI_PROVIDER_TIMEOUT_MS);
  return Number.isFinite(n) && n >= 1000 ? n : null;
}

/**
 * Délai d'un appel : celui du fournisseur, borné pour laisser une part du budget
 * total aux fournisseurs de secours (sinon le premier fournisseur lent mange tout).
 */
function callTimeoutMs(base: number, remaining: number, othersAfter: number): number {
  const reserve = Math.max(0, othersAfter) * 3_000;
  const fair = Math.max(1_500, remaining - reserve);
  return Math.max(300, Math.min(base, fair, Math.max(300, remaining - 300)));
}

function providerBaseTimeout(opts: GenerateJsonOptions | ChatCompletionOptions, resolved: ResolvedProvider, maxTokens: number): number {
  if (opts.timeoutMs) return opts.timeoutMs;
  const envOverride = configuredProviderTimeoutMs();
  if (envOverride) return envOverride;
  return maxTokens >= 2500 ? resolved.timeouts.long : resolved.timeouts.short;
}

function defaultTotalTimeoutMs(): number {
  const n = Number(process.env.CLAIRMARK_AI_TOTAL_TIMEOUT_MS);
  return Number.isFinite(n) && n >= 1000 ? n : 50_000;
}

function refreshCounters(state: ProviderState, now: Date): ProviderState {
  const nowIso = now.toISOString();
  const minuteStart = state.minuteWindowStart ? new Date(state.minuteWindowStart).getTime() : 0;
  const next: ProviderState = { ...state };
  if (!minuteStart || now.getTime() - minuteStart >= 60_000) {
    next.minuteWindowStart = nowIso;
    next.minuteCount = 0;
  }
  const today = nowIso.slice(0, 10);
  if (next.day !== today) {
    next.day = today;
    next.dayCount = 0;
  }
  return next;
}

function retryAfterSeconds(headers: Headers | undefined, fallback: number): number {
  if (!headers) return fallback;
  const raw = headers.get('retry-after');
  if (!raw) return fallback;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(Math.max(seconds, 1), 3600);
  const date = Date.parse(raw);
  if (Number.isFinite(date)) {
    const delta = Math.ceil((date - Date.now()) / 1000);
    if (delta > 0) return Math.min(delta, 3600);
  }
  return fallback;
}

function friendlyHttpError(status: number, body: string): string {
  const compact = body.replace(/\s+/g, ' ').trim().slice(0, 180);
  return `HTTP ${status}${compact ? ` : ${compact}` : ''}`;
}

const SHORT_COOLDOWN_MS = 8_000;
const MAX_SHORT_COOLDOWN_WAIT_MS = 10_000;

function cooldownFor(status: number, headers: Headers | undefined, now: Date): string | null {
  if (status === 429) return new Date(now.getTime() + retryAfterSeconds(headers, 60) * 1000).toISOString();
  if (status === 402) return new Date(now.getTime() + retryAfterSeconds(headers, 60) * 1000).toISOString();
  // Erreur serveur passagère (503 « high demand ») : cooldown court, le temps de
  // réessayer sur le même fournisseur sans condamner l'étape.
  if (status >= 500) return new Date(now.getTime() + SHORT_COOLDOWN_MS).toISOString();
  if (status === 401) return new Date(now.getTime() + 30 * 60_000).toISOString();
  if (status === 403) return new Date(now.getTime() + 10 * 60_000).toISOString();
  return null;
}

interface RawCallResult {
  ok: boolean;
  content?: string;
  error?: string;
  status?: number;
  cooldownMs?: number;
  timeout?: boolean;
}

function parseContent(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const choices = root.choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0] as Record<string, unknown>;
  const message = first.message as Record<string, unknown> | undefined;
  const raw = message?.content ?? first.text;
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) {
    const joined = raw
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string') {
          return String((part as Record<string, unknown>).text);
        }
        return '';
      })
      .join('');
    return joined || null;
  }
  return null;
}

async function callProviderOnce(params: {
  provider: ResolvedProvider;
  state: ProviderState;
  messages: ChatMessage[];
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  fetchImpl: typeof fetch;
  now: () => Date;
}): Promise<{ result: RawCallResult; state: ProviderState }> {
  const { provider, messages, temperature, maxTokens, timeoutMs, fetchImpl, now } = params;
  const nowDate = now();
  const state = refreshCounters(params.state, nowDate);
  state.totalRequests += 1;
  state.minuteCount += 1;
  state.dayCount += 1;
  state.updatedAt = nowDate.toISOString();

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let result: RawCallResult;
  try {
    const response = await fetchImpl(provider.endpoint, {
      method: 'POST',
      headers: provider.headers,
      body: JSON.stringify({
        ...(provider.extraBody ?? {}),
        model: provider.model,
        messages,
        temperature,
        // Un modèle à raisonnement consomme des tokens avant sa réponse : marge de sécurité.
        max_tokens: provider.reasoning ? Math.min(8_192, maxTokens + 1_200) : maxTokens,
        stream: false,
      }),
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) {
      const cooldownIso = cooldownFor(response.status, response.headers, nowDate);
      result = {
        ok: false,
        status: response.status,
        error: friendlyHttpError(response.status, text),
        cooldownMs: cooldownIso ? Math.max(0, new Date(cooldownIso).getTime() - nowDate.getTime()) : undefined,
      };
    } else {
      let payload: unknown = null;
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
      const content = parseContent(payload);
      if (!content || !content.trim()) {
        const embedded = payload && typeof payload === 'object' ? (payload as Record<string, unknown>).error : null;
        result = {
          ok: false,
          status: response.status,
          error: embedded
            ? `Réponse sans contenu : ${JSON.stringify(embedded).slice(0, 160)}`
            : 'Réponse sans contenu texte.',
        };
      } else {
        result = { ok: true, status: response.status, content: content.trim() };
      }
    }
  } catch (error) {
    const aborted = timedOut || (error instanceof Error && error.name === 'AbortError');
    // Délai dépassé ou réseau : échec transitoire. On ne pose pas de cooldown :
    // le fournisseur passe simplement après les fournisseurs sains au prochain appel.
    result = {
      ok: false,
      error: aborted ? `Délai dépassé (${timeoutMs} ms).` : `Erreur réseau : ${error instanceof Error ? error.message : String(error)}`,
      timeout: aborted,
    };
  } finally {
    clearTimeout(timer);
  }

  const finishedAt = now();
  state.updatedAt = finishedAt.toISOString();
  if (result.ok) {
    state.healthy = true;
    state.lastSuccessAt = finishedAt.toISOString();
    state.lastError = null;
    state.lastErrorAt = null;
    state.cooldownUntil = null;
  } else {
    state.healthy = false;
    state.totalFailures += 1;
    state.lastError = (result.error ?? 'Erreur inconnue').slice(0, 300);
    state.lastErrorAt = finishedAt.toISOString();
    if (result.cooldownMs) {
      state.cooldownUntil = new Date(finishedAt.getTime() + result.cooldownMs).toISOString();
    }
  }
  return { result, state };
}

function providerLabel(config: ProviderConfig): string {
  return config.label;
}

interface Candidate {
  resolved: ResolvedProvider;
  state: ProviderState;
  /** Attente imposée par un cooldown court (0 si le fournisseur est disponible). */
  waitMs: number;
}

async function prepareCandidates(
  opts: RouterCommonOptions,
  now: () => Date,
  behavior: { waitShortCooldown?: boolean; preferPrimary?: boolean } = {},
): Promise<{ candidates: Candidate[]; off: boolean; skipped: string[] }> {
  const env = opts.env ?? process.env;
  if (isAiModeOff(env)) return { candidates: [], off: true, skipped: [] };
  const configs = activeProviders(env);
  if (configs.length === 0) return { candidates: [], off: true, skipped: [] };
  const states = await getProviderStates(env).catch(() => ({}) as Record<string, ProviderState>);
  const nowDate = now();
  const candidates: Candidate[] = [];
  const skipped: string[] = [];
  for (const config of configs) {
    const resolved = resolveProvider(config, env);
    if (!resolved) continue;
    const state = refreshCounters(
      states[config.id] ?? defaultProviderState(config.id, nowDate.toISOString()),
      nowDate,
    );
    let waitMs = 0;
    if (state.cooldownUntil && new Date(state.cooldownUntil).getTime() > nowDate.getTime()) {
      const cooldownMs = new Date(state.cooldownUntil).getTime() - nowDate.getTime();
      if (behavior.waitShortCooldown && cooldownMs <= MAX_SHORT_COOLDOWN_WAIT_MS) {
        waitMs = cooldownMs;
      } else {
        const rest = Math.max(1, Math.ceil(cooldownMs / 1000));
        skipped.push(`${providerLabel(config)} : en cooldown (${rest} s restantes)`);
        continue;
      }
    }
    if (state.minuteCount >= config.limits.rpm) {
      skipped.push(`${providerLabel(config)} : limite par minute atteinte`);
      continue;
    }
    if (state.dayCount >= config.limits.rpd) {
      skipped.push(`${providerLabel(config)} : limite par jour atteinte`);
      continue;
    }
    candidates.push({ resolved, state, waitMs });
  }
  candidates.sort((a, b) => {
    if (!behavior.preferPrimary && a.state.healthy !== b.state.healthy) return a.state.healthy ? -1 : 1;
    return a.resolved.config.priority - b.resolved.config.priority;
  });
  return { candidates, off: false, skipped };
}

function remainingMs(deadline: number, now: () => Date): number {
  return deadline - now().getTime();
}

async function persistState(state: ProviderState): Promise<void> {
  await saveProviderState(state).catch(() => undefined);
}

export async function chatCompletion(opts: ChatCompletionOptions): Promise<ChatResult> {
  const now = opts.now ?? (() => new Date());
  const fetchImpl = opts.fetchImpl ?? fetch;
  const started = now();
  const totalTimeout = opts.totalTimeoutMs ?? defaultTotalTimeoutMs();
  const deadline = started.getTime() + totalTimeout;
  const attempts: AttemptRecord[] = [];
  const { candidates, off, skipped } = await prepareCandidates(opts, now);
  if (off) {
    return {
      ok: false,
      reason: 'off',
      error: 'Analyse IA désactivée : aucun fournisseur configuré ou mode off.',
      attempts,
      durationMs: Math.max(0, now().getTime() - started.getTime()),
    };
  }

  let lastError = skipped.length > 0 ? skipped.join(' ; ') : 'Aucun fournisseur disponible.';
  for (let ci = 0; ci < candidates.length; ci += 1) {
    const candidate = candidates[ci];
    if (remainingMs(deadline, now) <= 300) {
      lastError = 'Délai total IA dépassé.';
      break;
    }
    const base = providerBaseTimeout(opts, candidate.resolved, opts.maxTokens ?? 1024);
    const timeout = callTimeoutMs(base, remainingMs(deadline, now), candidates.length - ci - 1);
    const { result, state } = await callProviderOnce({
      provider: candidate.resolved,
      state: candidate.state,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.2,
      maxTokens: opts.maxTokens ?? 1024,
      timeoutMs: timeout,
      fetchImpl,
      now,
    });
    await persistState(state);
    const record: AttemptRecord = {
      provider: candidate.resolved.config.id,
      model: candidate.resolved.model,
      attempt: 1,
      ok: result.ok,
      httpStatus: result.status,
      error: result.error,
    };
    attempts.push(record);
    if (result.ok && result.content) {
      return {
        ok: true,
        content: result.content,
        provider: {
          id: candidate.resolved.config.id,
          label: candidate.resolved.config.label,
          model: candidate.resolved.model,
        },
        attempts,
        skipped,
        durationMs: Math.max(0, now().getTime() - started.getTime()),
      };
    }
    lastError = `${candidate.resolved.config.label} : ${result.error ?? 'échec'}`;
  }

  const durationMs = Math.max(0, now().getTime() - started.getTime());
  const timedOut = lastError.includes('Délai total');
  return {
    ok: false,
    reason: timedOut ? 'timeout' : 'all_failed',
    error: lastError.slice(0, 300),
    attempts,
    skipped,
    durationMs,
  };
}

export async function generateJson<T>(opts: GenerateJsonOptions): Promise<GenerateJsonResult<T>> {
  const now = opts.now ?? (() => new Date());
  const fetchImpl = opts.fetchImpl ?? fetch;
  const sleepFn = opts.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const started = now();
  const totalTimeout = opts.totalTimeoutMs ?? defaultTotalTimeoutMs();
  const deadline = started.getTime() + totalTimeout;
  const attempts: AttemptRecord[] = [];
  const skipped: string[] = [];
  const maxTokens = opts.maxTokens ?? 1600;
  const maxAttempts = Math.max(1, Math.min(3, opts.maxAttemptsPerProvider ?? 2));
  // Les appels longs (synthèse) attendent un cooldown court et gardent le fournisseur
  // prioritaire (Google) en tête ; les petits appels gardent l'ordre habituel.
  const isLongCall = maxTokens >= 2500;
  const waitShortCooldown = opts.waitShortCooldown ?? true;
  const preferPrimary = opts.preferPrimary ?? isLongCall;
  const finalPassEnabled = opts.finalPass ?? isLongCall;
  const { candidates, off, skipped: initialSkipped } = await prepareCandidates(opts, now, { waitShortCooldown, preferPrimary });
  skipped.push(...initialSkipped);
  if (off) {
    return {
      ok: false,
      reason: 'off',
      error: 'Analyse IA désactivée : aucun fournisseur configuré ou mode off.',
      attempts,
      skipped,
      durationMs: Math.max(0, now().getTime() - started.getTime()),
    };
  }

  let lastError = skipped.length > 0 ? skipped.join(' ; ') : 'Aucun fournisseur disponible.';
  let sawInvalidSchema = false;
  const sleep = async (ms: number): Promise<void> => {
    if (ms > 0) await sleepFn(ms);
  };

  const runPass = async (list: Candidate[], final: boolean): Promise<GenerateJsonResult<T> | null> => {
    for (let ci = 0; ci < list.length; ci += 1) {
      const candidate = list[ci];
      const label = candidate.resolved.config.label;
      if (remainingMs(deadline, now) <= 300) {
        lastError = 'Délai total IA dépassé.';
        break;
      }
      const othersAfter = list.length - ci - 1;
      let state = candidate.state;
      let messages = opts.messages;
      if (candidate.waitMs > 0) {
        // Cooldown court : on l'attend si le budget laisse encore de quoi appeler.
        const reserve = Math.min(providerBaseTimeout(opts, candidate.resolved, maxTokens), 4_000);
        if (remainingMs(deadline, now) <= candidate.waitMs + reserve) {
          skipped.push(`${label} : cooldown trop long pour le budget (${Math.ceil(candidate.waitMs / 1000)} s restantes)`);
          continue;
        }
        await sleep(candidate.waitMs);
        state = refreshCounters(state, now());
        state.cooldownUntil = null;
      }
      const passAttempts = final ? Math.min(maxAttempts, 2) : maxAttempts;
      for (let attempt = 1; attempt <= passAttempts; attempt += 1) {
        if (remainingMs(deadline, now) <= 300) {
          lastError = 'Délai total IA dépassé.';
          break;
        }
        if (attempt > 1) {
          state = refreshCounters(state, now());
          if (state.minuteCount >= candidate.resolved.config.limits.rpm || state.dayCount >= candidate.resolved.config.limits.rpd) {
            skipped.push(`${label} : limite atteinte, pas de ${attempt}e tentative`);
            break;
          }
        }
        const base = providerBaseTimeout(opts, candidate.resolved, maxTokens);
        const timeout = callTimeoutMs(base, remainingMs(deadline, now), othersAfter);
        const callStarted = Date.now();
        const { result, state: nextState } = await callProviderOnce({
          provider: candidate.resolved,
          state,
          messages,
          temperature: opts.temperature ?? 0.2,
          maxTokens,
          timeoutMs: timeout,
          fetchImpl,
          now,
        });
        state = nextState;
        await persistState(state);
        attempts.push({
          provider: candidate.resolved.config.id,
          model: candidate.resolved.model,
          attempt,
          ok: result.ok,
          httpStatus: result.status,
          error: result.error,
          durationMs: Math.max(0, Date.now() - callStarted),
        });
        if (!result.ok || !result.content) {
          lastError = `${label} : ${result.error ?? 'échec'}`;
          if (result.timeout) {
            // Délai dépassé : inutile de réessayer le même fournisseur, on bascule.
            break;
          }
          const status = result.status;
          if (status !== undefined) {
            const transient = status >= 500 && status < 600;
            if (transient && attempt < passAttempts) {
              // 503 « high demand » : nouvelle tentative sur le même fournisseur après 1 à 2 s.
              const delay = Math.min(3_000, 1_000 * attempt);
              if (remainingMs(deadline, now) <= delay + 1_500) {
                lastError = 'Délai total IA dépassé pendant une nouvelle tentative.';
                break;
              }
              await sleep(delay);
              continue;
            }
            // 429 / 402 / 401 / 403 ou 5xx épuisé : bascule immédiate vers le suivant.
            break;
          }
          // Erreur réseau ou réponse vide : seconde tentative si le budget le permet.
          if (attempt < passAttempts) continue;
          break;
        }

        const parsed = extractJsonObject(result.content);
        if (!parsed) {
          lastError = `${label} : réponse non JSON`;
          sawInvalidSchema = true;
          state.healthy = false;
          state.lastError = 'Réponse non JSON';
          state.lastErrorAt = now().toISOString();
          state.totalFailures += 1;
          state.updatedAt = now().toISOString();
          await persistState(state);
          // Réessayer coûte cher (quota Pollinations, lenteur d'un modèle à raisonnement) :
          // une seule seconde tentative, et seulement pour les appels longs ou rapides.
          const canRetry = attempt < passAttempts && candidate.resolved.config.id !== 'pollinations' && (!candidate.resolved.reasoning || maxTokens >= 2500);
          if (canRetry) {
            messages = [
              ...opts.messages,
              { role: 'assistant', content: result.content.slice(0, 1500) },
              {
                role: 'user',
                content:
                  'Ta réponse précédente n’était pas un objet JSON valide. Renvoie uniquement l’objet JSON demandé, sans texte avant ni après, sans balise Markdown.',
              },
            ];
            continue;
          }
          break;
        }

        const schemaCheck = validateJsonSchema(parsed, opts.schema);
        const semanticErrors = schemaCheck.ok && opts.validate ? opts.validate(parsed) : [];
        if (!schemaCheck.ok || semanticErrors.length > 0) {
          const errors = schemaCheck.ok ? semanticErrors : schemaCheck.errors;
          lastError = `${label} : JSON hors schéma (${errors.slice(0, 3).join(' ; ')})`;
          const failedAttempt = attempts[attempts.length - 1];
          if (failedAttempt) failedAttempt.error = `validation : ${errors.slice(0, 2).join(' ; ')}`.slice(0, 180);
          sawInvalidSchema = true;
          state.healthy = false;
          state.lastError = `JSON hors schéma : ${errors.slice(0, 2).join(' ; ')}`.slice(0, 300);
          state.lastErrorAt = now().toISOString();
          state.totalFailures += 1;
          state.updatedAt = now().toISOString();
          await persistState(state);
          const canRetry = attempt < passAttempts && candidate.resolved.config.id !== 'pollinations' && (!candidate.resolved.reasoning || maxTokens >= 2500);
          if (canRetry) {
            messages = [
              ...opts.messages,
              { role: 'assistant', content: result.content.slice(0, 1500) },
              {
                role: 'user',
                content: `Ta réponse ne respecte pas le schéma imposé : ${errors.slice(0, 6).join(' ; ')}. Corrige-la et renvoie uniquement l’objet JSON valide, sans texte autour.`,
              },
            ];
            continue;
          }
          break;
        }

        // Succès validé : on efface le cooldown éventuel posé par un 503 précédent.
        state.healthy = true;
        state.lastSuccessAt = now().toISOString();
        state.lastError = null;
        state.lastErrorAt = null;
        state.cooldownUntil = null;
        state.updatedAt = now().toISOString();
        await persistState(state);
        return {
          ok: true,
          data: parsed as T,
          provider: {
            id: candidate.resolved.config.id,
            label: candidate.resolved.config.label,
            model: candidate.resolved.model,
          },
          attempts,
          skipped,
          durationMs: Math.max(0, now().getTime() - started.getTime()),
        };
      }
    }
    return null;
  };

  const first = await runPass(candidates, false);
  if (first) return first;

  // Dernière passe (synthèse) : on recharge l'état des fournisseurs et on retente
  // tous ceux qui sont disponibles ou dont le cooldown court est compatible avec le budget.
  if (finalPassEnabled && remainingMs(deadline, now) > 1_200) {
    const fresh = await prepareCandidates(opts, now, { waitShortCooldown: true, preferPrimary });
    for (const reason of fresh.skipped) {
      if (!skipped.includes(reason)) skipped.push(reason);
    }
    if (fresh.candidates.length > 0) {
      const second = await runPass(fresh.candidates, true);
      if (second) return second;
    }
  }

  const durationMs = Math.max(0, now().getTime() - started.getTime());
  const timedOut = lastError.includes('Délai total');
  return {
    ok: false,
    reason: timedOut ? 'timeout' : sawInvalidSchema ? 'invalid_schema' : 'all_failed',
    error: lastError.slice(0, 300),
    attempts,
    skipped,
    durationMs,
  };
}

/** État courant des fournisseurs (diagnostic / tests). */
export async function getAiRouterState(env: NodeJS.ProcessEnv = process.env): Promise<Record<string, ProviderState>> {
  return getProviderStates(env);
}
