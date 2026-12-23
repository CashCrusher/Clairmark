import fs from 'node:fs/promises';
import path from 'node:path';
import { dataDir, usesPostgres } from '../storage/json-store';
import { getSql } from '../storage/pg';
import type { ProviderId } from './providers';

/**
 * État persistant du routeur IA (santé, cooldown, compteurs minute/jour, dernière erreur).
 * En production : table Postgres `ai_provider_state` (serverless = pas de mémoire partagée).
 * En tests / stockage JSON : fichier dataDir/clairmark-ai-state.json.
 */

export interface ProviderState {
  provider: ProviderId;
  healthy: boolean;
  cooldownUntil: string | null;
  minuteWindowStart: string | null;
  minuteCount: number;
  day: string | null;
  dayCount: number;
  totalRequests: number;
  totalFailures: number;
  lastError: string | null;
  lastErrorAt: string | null;
  lastSuccessAt: string | null;
  updatedAt: string;
}

export function defaultProviderState(provider: ProviderId, nowIso = new Date().toISOString()): ProviderState {
  return {
    provider,
    healthy: true,
    cooldownUntil: null,
    minuteWindowStart: null,
    minuteCount: 0,
    day: null,
    dayCount: 0,
    totalRequests: 0,
    totalFailures: 0,
    lastError: null,
    lastErrorAt: null,
    lastSuccessAt: null,
    updatedAt: nowIso,
  };
}

function normalizeState(raw: unknown, provider: ProviderId, nowIso: string): ProviderState {
  const base = defaultProviderState(provider, nowIso);
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<ProviderState>;
  return {
    provider,
    healthy: typeof s.healthy === 'boolean' ? s.healthy : true,
    cooldownUntil: typeof s.cooldownUntil === 'string' ? s.cooldownUntil : null,
    minuteWindowStart: typeof s.minuteWindowStart === 'string' ? s.minuteWindowStart : null,
    minuteCount: Number.isFinite(s.minuteCount) ? Number(s.minuteCount) : 0,
    day: typeof s.day === 'string' ? s.day : null,
    dayCount: Number.isFinite(s.dayCount) ? Number(s.dayCount) : 0,
    totalRequests: Number.isFinite(s.totalRequests) ? Number(s.totalRequests) : 0,
    totalFailures: Number.isFinite(s.totalFailures) ? Number(s.totalFailures) : 0,
    lastError: typeof s.lastError === 'string' ? s.lastError : null,
    lastErrorAt: typeof s.lastErrorAt === 'string' ? s.lastErrorAt : null,
    lastSuccessAt: typeof s.lastSuccessAt === 'string' ? s.lastSuccessAt : null,
    updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : nowIso,
  };
}

/* ------------------------------ Repli JSON ------------------------------- */

let jsonQueue: Promise<unknown> = Promise.resolve();

function stateFile(): string {
  return path.join(dataDir(), 'clairmark-ai-state.json');
}

async function readJsonStates(): Promise<Record<string, ProviderState>> {
  try {
    const content = await fs.readFile(stateFile(), 'utf8');
    const parsed = JSON.parse(content) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ProviderState>) : {};
  } catch {
    return {};
  }
}

async function writeJsonStates(states: Record<string, ProviderState>): Promise<void> {
  const file = stateFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(states, null, 2), 'utf8');
  await fs.rename(tmp, file);
}

function withJsonLock<T>(task: () => Promise<T>): Promise<T> {
  const run = jsonQueue.then(task, task);
  jsonQueue = run.catch(() => undefined);
  return run;
}

/* ------------------------------ Postgres --------------------------------- */

export async function getProviderStates(env: NodeJS.ProcessEnv = process.env): Promise<Record<string, ProviderState>> {
  if (usesPostgres()) {
    try {
      const sql = getSql();
      const rows = await sql`select provider, data from ai_provider_state`;
      const out: Record<string, ProviderState> = {};
      for (const row of rows as unknown as Array<{ provider: string; data: unknown }>) {
        const data = typeof row.data === 'string' ? (JSON.parse(row.data) as unknown) : row.data;
        const state = normalizeState(data, row.provider as ProviderId, new Date().toISOString());
        out[row.provider] = state;
      }
      return out;
    } catch (error) {
      // Table absente ou base indisponible : le routeur continue sans état (jamais bloquant).
      console.error('[clairmark] ai state read failed', error instanceof Error ? error.message : String(error));
      return {};
    }
  }
  return withJsonLock(async () => {
    const states = await readJsonStates();
    void env;
    return states;
  });
}

export async function getProviderState(provider: ProviderId, env: NodeJS.ProcessEnv = process.env): Promise<ProviderState> {
  const states = await getProviderStates(env);
  return normalizeState(states[provider], provider, new Date().toISOString());
}

export async function saveProviderState(state: ProviderState): Promise<void> {
  if (usesPostgres()) {
    try {
      const sql = getSql();
      await sql`
        insert into ai_provider_state (
          provider, healthy, cooldown_until, minute_window_start, minute_count,
          day, day_count, last_error, last_error_at, last_success_at, updated_at, data
        ) values (
          ${state.provider}, ${state.healthy}, ${state.cooldownUntil},
          ${state.minuteWindowStart}, ${state.minuteCount}, ${state.day}, ${state.dayCount},
          ${state.lastError}, ${state.lastErrorAt}, ${state.lastSuccessAt}, ${state.updatedAt},
          ${JSON.stringify(state)}::jsonb
        )
        on conflict (provider) do update set
          healthy = excluded.healthy,
          cooldown_until = excluded.cooldown_until,
          minute_window_start = excluded.minute_window_start,
          minute_count = excluded.minute_count,
          day = excluded.day,
          day_count = excluded.day_count,
          last_error = excluded.last_error,
          last_error_at = excluded.last_error_at,
          last_success_at = excluded.last_success_at,
          updated_at = excluded.updated_at,
          data = excluded.data
      `;
    } catch (error) {
      console.error('[clairmark] ai state write failed', error instanceof Error ? error.message : String(error));
    }
    return;
  }
  await withJsonLock(async () => {
    const states = await readJsonStates();
    states[state.provider] = state;
    await writeJsonStates(states);
  });
}

export async function resetProviderStatesForTests(): Promise<void> {
  if (usesPostgres()) return;
  await withJsonLock(async () => {
    try {
      await fs.rm(stateFile(), { force: true });
    } catch {
      // ignore
    }
  });
}
