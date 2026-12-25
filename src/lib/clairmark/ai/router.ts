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
 * (Postgres Supabase), délai maximum par appel, jamais plus de 2 tentatives
 * sur un même fournisseur, cooldown après 429 / 5xx / quota.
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
}

export interface ProviderRef {
  id: ProviderId;
  label: string;
  model: string;
}

export type ChatResult =
  | { ok: true; content: string; provider: ProviderRef; attempts: AttemptRecord[]; durationMs: number }
  | {
      ok: false;
      reason: 'off' | 'all_failed' | 'timeout';
      error: string;
      attempts: AttemptRecord[];
      durationMs: number;
    };

export type GenerateJsonResult<T> =
  | { ok: true; data: T; provider: ProviderRef; attempts: AttemptRecord[]; durationMs: number }
  | {
      ok: false;
      reason: 'off' | 'all_failed' | 'invalid_schema' | 'timeout';
      error: string;
      attempts: AttemptRecord[];
      durationMs: number;
    };

function defaultProviderTimeoutMs(): number {
  const n = Number(process.env.CLAIRMARK_AI_PROVIDER_TIMEOUT_MS);
  return Number.isFinite(n) && n >= 1000 ? n : 28_000;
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

function cooldownFor(status: number, headers: Headers | undefined, now: Date): string | null {
  if (status === 429) return new Date(now.getTime() + retryAfterSeconds(headers, 60) * 1000).toISOString();
  if (status === 402) {
    const raw = headers?.get('retry-after') ?? '';
    void raw;
    return new Date(now.getTime() + retryAfterSeconds(headers, 60) * 1000).toISOString();
  }
  if (status >= 500) return new Date(now.getTime() + 60_000).toISOString();
  if (status === 401 || status === 403) return new Date(now.getTime() + 30 * 60_000).toISOString();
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
        model: provider.model,
        messages,
        temperature,
        max_tokens: maxTokens,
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
    result = {
      ok: false,
      error: aborted ? `Délai dépassé (${timeoutMs} ms).` : `Erreur réseau : ${error instanceof Error ? error.message : String(error)}`,
      timeout: aborted,
      cooldownMs: aborted ? 20_000 : 15_000,
    };
  } finally {
    clearTimeout(timer);
  }

  const finishedAt = now();
  state.updatedAt = finishedAt.toISOString();
  if (result.ok) {
    state.healthy = true;
    state.lastSuccessAt = finishedAt.toISOString();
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
}

async function prepareCandidates(
  opts: RouterCommonOptions,
  now: () => Date,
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
    if (state.cooldownUntil && new Date(state.cooldownUntil).getTime() > nowDate.getTime()) {
      skipped.push(`${providerLabel(config)} : en cooldown`);
      continue;
    }
    if (state.minuteCount >= config.limits.rpm) {
      skipped.push(`${providerLabel(config)} : limite par minute atteinte`);
      continue;
    }
    if (state.dayCount >= config.limits.rpd) {
      skipped.push(`${providerLabel(config)} : limite par jour atteinte`);
      continue;
    }
    candidates.push({ resolved, state });
  }
  candidates.sort((a, b) => {
    if (a.state.healthy !== b.state.healthy) return a.state.healthy ? -1 : 1;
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
  const perCallTimeout = opts.timeoutMs ?? defaultProviderTimeoutMs();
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
  for (const candidate of candidates) {
    if (remainingMs(deadline, now) <= 300) {
      lastError = 'Délai total IA dépassé.';
      break;
    }
    const timeout = Math.min(perCallTimeout, remainingMs(deadline, now));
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
    durationMs,
  };
}

export async function generateJson<T>(opts: GenerateJsonOptions): Promise<GenerateJsonResult<T>> {
  const now = opts.now ?? (() => new Date());
  const fetchImpl = opts.fetchImpl ?? fetch;
  const started = now();
  const totalTimeout = opts.totalTimeoutMs ?? defaultTotalTimeoutMs();
  const deadline = started.getTime() + totalTimeout;
  const perCallTimeout = opts.timeoutMs ?? defaultProviderTimeoutMs();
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
  let sawInvalidSchema = false;

  for (const candidate of candidates) {
    if (remainingMs(deadline, now) <= 300) {
      lastError = 'Délai total IA dépassé.';
      break;
    }
    let state = candidate.state;
    let messages = opts.messages;
    let providerFailed = false;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      if (remainingMs(deadline, now) <= 300) {
        lastError = 'Délai total IA dépassé.';
        providerFailed = true;
        break;
      }
      if (attempt > 1) {
        // Limite explicite : jamais plus de 2 tentatives sur un même fournisseur.
        state = refreshCounters(state, now());
        if (state.minuteCount >= candidate.resolved.config.limits.rpm || state.dayCount >= candidate.resolved.config.limits.rpd) {
          break;
        }
      }
      const timeout = Math.min(perCallTimeout, remainingMs(deadline, now));
      const { result, state: nextState } = await callProviderOnce({
        provider: candidate.resolved,
        state,
        messages,
        temperature: opts.temperature ?? 0.2,
        maxTokens: opts.maxTokens ?? 1600,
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
      });
      if (!result.ok || !result.content) {
        lastError = `${candidate.resolved.config.label} : ${result.error ?? 'échec'}`;
        if (attempt === 1 && (result.status === 429 || (result.status ?? 0) >= 500 || result.status === 402 || result.status === 401 || result.status === 403)) {
          // Cooldown déjà posé par callProviderOnce : bascule immédiate vers le suivant.
          providerFailed = true;
          break;
        }
        if (attempt === 1 && result.timeout) {
          providerFailed = true;
          break;
        }
        if (attempt === 1 && result.status !== undefined) {
          providerFailed = true;
          break;
        }
        // Erreur réseau ou réponse vide : une seule seconde tentative au maximum.
        continue;
      }

      const parsed = extractJsonObject(result.content);
      if (!parsed) {
        lastError = `${candidate.resolved.config.label} : réponse non JSON`;
        sawInvalidSchema = true;
        state.healthy = false;
        state.lastError = 'Réponse non JSON';
        state.lastErrorAt = now().toISOString();
        state.totalFailures += 1;
        state.updatedAt = now().toISOString();
        await persistState(state);
        // Même règle de quota : pas de seconde tentative immédiate sur Pollinations (1 réponse / 45 s).
        if (attempt === 1 && candidate.resolved.config.id !== 'pollinations') {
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
        providerFailed = true;
        break;
      }

      const schemaCheck = validateJsonSchema(parsed, opts.schema);
      const semanticErrors = schemaCheck.ok && opts.validate ? opts.validate(parsed) : [];
      if (!schemaCheck.ok || semanticErrors.length > 0) {
        const errors = schemaCheck.ok ? semanticErrors : schemaCheck.errors;
        lastError = `${candidate.resolved.config.label} : JSON hors schéma (${errors.slice(0, 3).join(' ; ')})`;
        const failedAttempt = attempts[attempts.length - 1];
        if (failedAttempt) failedAttempt.error = `validation : ${errors.slice(0, 2).join(' ; ')}`.slice(0, 180);
        sawInvalidSchema = true;
        state.healthy = false;
        state.lastError = `JSON hors schéma : ${errors.slice(0, 2).join(' ; ')}`.slice(0, 300);
        state.lastErrorAt = now().toISOString();
        state.totalFailures += 1;
        state.updatedAt = now().toISOString();
        await persistState(state);
        // Le fournisseur sans clé n'accepte qu'une réponse toutes les 45 s : une seconde
        // tentative immédiate échouerait en 402. On bascule sans gaspiller le quota.
        if (attempt === 1 && candidate.resolved.config.id !== 'pollinations') {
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
        providerFailed = true;
        break;
      }

      // Succès validé.
      state.healthy = true;
      state.lastSuccessAt = now().toISOString();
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
        durationMs: Math.max(0, now().getTime() - started.getTime()),
      };
    }
    void providerFailed;
  }

  const durationMs = Math.max(0, now().getTime() - started.getTime());
  const timedOut = lastError.includes('Délai total');
  return {
    ok: false,
    reason: timedOut ? 'timeout' : sawInvalidSchema ? 'invalid_schema' : 'all_failed',
    error: lastError.slice(0, 300),
    attempts,
    durationMs,
  };
}

/** État courant des fournisseurs (diagnostic / tests). */
export async function getAiRouterState(env: NodeJS.ProcessEnv = process.env): Promise<Record<string, ProviderState>> {
  return getProviderStates(env);
}
