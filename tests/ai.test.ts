import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-ai-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';
process.env.DATABASE_URL = '';
process.env.CLAIRMARK_RATE_LIMIT_IP_PER_HOUR = '999';
process.env.CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN = '0';

import { analyzeOutcomeWithAi, AI_ANALYSIS_SCHEMA, buildAnalysisMessages, rankLostCriteria } from '@/lib/clairmark/ai/analysis';
import { activeProviders, isProviderEnabled, PROVIDERS_BY_ID } from '@/lib/clairmark/ai/providers';
import { generateJson, chatCompletion } from '@/lib/clairmark/ai/router';
import { extractJsonObject, validateJsonSchema, type JsonSchema } from '@/lib/clairmark/ai/schema';
import { getProviderState, resetProviderStatesForTests } from '@/lib/clairmark/ai/state-store';
import { EXAMPLE_OUTCOME } from '@/lib/clairmark/example';
import { createAuditWithLimit, getAudit, saveAuditResult } from '@/lib/clairmark/storage/repo';
import type { AiAnalysis } from '@/lib/clairmark/domain';

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function baseEnv(overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    CLAIRMARK_AI_MODE: 'auto',
    CLAIRMARK_AI_POLLINATIONS: '0',
    CLOUDFLARE_API_TOKEN: '',
    CLOUDFLARE_ACCOUNT_ID: '',
    GOOGLE_AI_STUDIO_API_KEY: '',
    GEMINI_API_KEY: '',
    GROQ_API_KEY: '',
    CEREBRAS_API_KEY: '',
    MISTRAL_API_KEY: '',
    OPENROUTER_API_KEY: '',
    COHERE_API_KEY: '',
    HUGGINGFACE_API_KEY: '',
    HF_TOKEN: '',
  };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
  return env;
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function completion(content: string): Response {
  return jsonResponse({ choices: [{ message: { role: 'assistant', content } }] });
}

const simpleSchema: JsonSchema = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, text: { type: 'string', minLength: 2 } },
  required: ['ok', 'text'],
  additionalProperties: false,
};

const simpleMessages = [{ role: 'user' as const, content: 'Réponds {"ok":true,"text":"bonjour"}' }];

beforeEach(async () => {
  await resetProviderStatesForTests();
});

describe('Schéma JSON', () => {
  it('valide et rejette les champs manquants ou en trop', () => {
    expect(validateJsonSchema({ ok: true, text: 'salut' }, simpleSchema).ok).toBe(true);
    expect(validateJsonSchema({ ok: true }, simpleSchema).ok).toBe(false);
    expect(validateJsonSchema({ ok: true, text: 'salut', extra: 1 }, simpleSchema).ok).toBe(false);
    expect(validateJsonSchema({ ok: 'oui', text: 'salut' }, simpleSchema).ok).toBe(false);
  });

  it('extrait un objet JSON entouré de texte ou de balises Markdown', () => {
    expect(extractJsonObject('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJsonObject('Voici le résultat : {"a":2} Merci')).toEqual({ a: 2 });
    expect(extractJsonObject('pas du json')).toBeNull();
  });

  it('expose le schéma d’analyse avec exactement 3 phrases de résumé', () => {
    const summary = (AI_ANALYSIS_SCHEMA.properties as Record<string, JsonSchema>).summary;
    expect(summary.minItems).toBe(3);
    expect(summary.maxItems).toBe(3);
  });
});

describe('Fournisseurs gratuits', () => {
  it('active un fournisseur à clé seulement si sa clé est présente', () => {
    const empty = baseEnv();
    expect(activeProviders(empty)).toEqual([]);
    expect(isProviderEnabled(PROVIDERS_BY_ID.get('groq')!, empty)).toBe(false);

    const withGroq = baseEnv({ GROQ_API_KEY: 'test-key' });
    expect(activeProviders(withGroq).map((p) => p.id)).toEqual(['groq']);
  });

  it('active Pollinations sans aucune clé et sait le désactiver', () => {
    const noKey = baseEnv({ CLAIRMARK_AI_POLLINATIONS: undefined });
    expect(activeProviders(noKey).map((p) => p.id)).toEqual(['pollinations']);
    const disabled = baseEnv({ CLAIRMARK_AI_POLLINATIONS: '0' });
    expect(activeProviders(disabled)).toEqual([]);
  });

  it('mode off coupe tout, même avec des clés', () => {
    const off = baseEnv({ CLAIRMARK_AI_MODE: 'off', GROQ_API_KEY: 'test-key', CLAIRMARK_AI_POLLINATIONS: undefined });
    expect(activeProviders(off)).toEqual([]);
  });

  it('exige les deux variables Cloudflare', () => {
    expect(activeProviders(baseEnv({ CLOUDFLARE_API_TOKEN: 't' }))).toEqual([]);
    expect(activeProviders(baseEnv({ CLOUDFLARE_API_TOKEN: 't', CLOUDFLARE_ACCOUNT_ID: 'a' })).map((p) => p.id)).toEqual(['cloudflare']);
  });
});

describe('Routeur multi-fournisseurs', () => {
  it('réessaie un 5xx (2 tentatives) puis bascule et enregistre un cooldown court', async () => {
    const env = baseEnv({ GROQ_API_KEY: 'k1', CEREBRAS_API_KEY: 'k2' });
    const calls: string[] = [];
    const sleeps: number[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('groq')) return jsonResponse({ error: 'boom' }, 500);
      return completion('{"ok":true,"text":"bonjour"}');
    }) as typeof fetch;

    const result = await generateJson<{ ok: boolean; text: string }>({
      schema: simpleSchema,
      messages: simpleMessages,
      env,
      fetchImpl,
      sleep: async (ms) => { sleeps.push(ms); },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.provider.id).toBe('cerebras');
    expect(result.data).toEqual({ ok: true, text: 'bonjour' });
    expect(calls.length).toBe(3);
    expect(result.attempts.map((a) => a.provider)).toEqual(['groq', 'groq', 'cerebras']);
    expect(sleeps).toEqual([1000]);

    const groqState = await getProviderState('groq');
    expect(groqState.healthy).toBe(false);
    expect(groqState.cooldownUntil).toBeTruthy();
    expect(new Date(groqState.cooldownUntil!).getTime()).toBeGreaterThan(Date.now());
    expect(new Date(groqState.cooldownUntil!).getTime()).toBeLessThanOrEqual(Date.now() + 10_000);
    expect(groqState.lastError).toContain('HTTP 500');
    expect(groqState.totalRequests).toBe(2);
    expect(groqState.dayCount).toBe(2);
    expect(groqState.minuteCount).toBe(2);

    const cerebrasState = await getProviderState('cerebras');
    expect(cerebrasState.healthy).toBe(true);
    expect(cerebrasState.lastSuccessAt).toBeTruthy();
  });

  it('réessaie un 503 « high demand » sur le même fournisseur et réussit sans cooldown', async () => {
    const env = baseEnv({ GOOGLE_AI_STUDIO_API_KEY: 'gk' });
    let calls = 0;
    const sleeps: number[] = [];
    const fetchImpl = (async () => {
      calls += 1;
      if (calls === 1) return jsonResponse({ error: { message: 'This model is currently experiencing high demand' } }, 503);
      return completion('{"ok":true,"text":"bonjour"}');
    }) as typeof fetch;
    const result = await generateJson<{ ok: boolean; text: string }>({
      schema: simpleSchema,
      messages: simpleMessages,
      env,
      fetchImpl,
      sleep: async (ms) => { sleeps.push(ms); },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.provider.id).toBe('google');
    expect(result.attempts.map((a) => `${a.provider}:${a.ok}:${a.httpStatus ?? ''}`)).toEqual([
      'google:false:503',
      'google:true:200',
    ]);
    expect(sleeps).toEqual([1000]);
    const state = await getProviderState('google');
    expect(state.healthy).toBe(true);
    expect(state.cooldownUntil).toBeNull();
  });

  it('synthèse : 3 tentatives sur un 503 puis succès, Google reste prioritaire', async () => {
    const env = baseEnv({ GOOGLE_AI_STUDIO_API_KEY: 'gk', GROQ_API_KEY: 'gr' });
    let calls = 0;
    const sleeps: number[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      calls += 1;
      if (String(input).includes('generativelanguage')) {
        return calls <= 2 ? jsonResponse({ error: 'high demand' }, 503) : completion('{"ok":true,"text":"synthèse"}');
      }
      return completion('{"ok":true,"text":"secours"}');
    }) as typeof fetch;
    const result = await generateJson<{ ok: boolean; text: string }>({
      schema: simpleSchema,
      messages: simpleMessages,
      env,
      fetchImpl,
      maxTokens: 3_900,
      maxAttemptsPerProvider: 3,
      sleep: async (ms) => { sleeps.push(ms); },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.provider.id).toBe('google');
    expect(result.attempts.map((a) => a.provider)).toEqual(['google', 'google', 'google']);
    expect(sleeps).toEqual([1000, 2000]);
  });

  it('attend un cooldown court (≤ 10 s) au lieu de sauter le fournisseur', async () => {
    const env = baseEnv({ GROQ_API_KEY: 'gk' });
    let calls = 0;
    const sleeps: number[] = [];
    const fetchImpl = (async () => {
      calls += 1;
      if (calls === 1) return jsonResponse({ error: 'high demand' }, 503);
      return completion('{"ok":true,"text":"bonjour"}');
    }) as typeof fetch;
    const first = await generateJson({
      schema: simpleSchema,
      messages: simpleMessages,
      env,
      fetchImpl,
      maxAttemptsPerProvider: 1,
      sleep: async () => {},
    });
    expect(first.ok).toBe(false);
    const second = await generateJson({
      schema: simpleSchema,
      messages: simpleMessages,
      env,
      fetchImpl,
      maxAttemptsPerProvider: 1,
      sleep: async (ms) => { sleeps.push(ms); },
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(calls).toBe(2);
    expect(sleeps).toHaveLength(1);
    expect(sleeps[0]).toBeGreaterThan(5_000);
    expect(sleeps[0]).toBeLessThanOrEqual(8_000);
    expect((second.skipped ?? []).join(' ')).not.toContain('cooldown');
  });

  it('passe finale : retente Google après un 503 passager même après échec de la première passe', async () => {
    const env = baseEnv({ GOOGLE_AI_STUDIO_API_KEY: 'gk' });
    let calls = 0;
    const sleeps: number[] = [];
    const fetchImpl = (async () => {
      calls += 1;
      // Première passe : 2 échecs 503. Passe finale : succès.
      return calls <= 2 ? jsonResponse({ error: 'high demand' }, 503) : completion('{"ok":true,"text":"synthèse"}');
    }) as typeof fetch;
    const result = await generateJson<{ ok: boolean; text: string }>({
      schema: simpleSchema,
      messages: simpleMessages,
      env,
      fetchImpl,
      maxTokens: 3_900,
      maxAttemptsPerProvider: 2,
      sleep: async (ms) => { sleeps.push(ms); },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.provider.id).toBe('google');
    expect(calls).toBe(3);
    expect(result.attempts.map((a) => a.ok)).toEqual([false, false, true]);
    expect(sleeps[0]).toBe(1000);
  });

  it('un 402 Pollinations ne condamne pas l’étape si Google peut répondre à la passe finale', async () => {
    const env = baseEnv({ GOOGLE_AI_STUDIO_API_KEY: 'gk', CLAIRMARK_AI_POLLINATIONS: undefined });
    let googleCalls = 0;
    const providers: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('generativelanguage')) {
        providers.push('google');
        googleCalls += 1;
        return googleCalls <= 2 ? jsonResponse({ error: 'high demand' }, 503) : completion('{"ok":true,"text":"synthèse"}');
      }
      providers.push('pollinations');
      return jsonResponse({ error: { code: 'FREE_LIMIT', message: 'Free limit reached: 1 reply every 45 seconds per network. Retry after 39s' } }, 402, { 'Retry-After': '39' });
    }) as typeof fetch;
    const result = await generateJson<{ ok: boolean; text: string }>({
      schema: simpleSchema,
      messages: simpleMessages,
      env,
      fetchImpl,
      maxTokens: 3_900,
      maxAttemptsPerProvider: 2,
      sleep: async () => {},
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.provider.id).toBe('google');
    expect(providers).toEqual(['google', 'google', 'pollinations', 'google']);
  });

  it('respecte Retry-After sur un 429 et passe au fournisseur suivant', async () => {
    const env = baseEnv({ GROQ_API_KEY: 'k1', CEREBRAS_API_KEY: 'k2' });
    const fetchImpl = (async (input: RequestInfo | URL) => {
      if (String(input).includes('groq')) return jsonResponse({ error: 'rate limited' }, 429, { 'Retry-After': '120' });
      return completion('{"ok":true,"text":"ok"}');
    }) as typeof fetch;
    const before = Date.now();
    const result = await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    expect(result.ok).toBe(true);
    const state = await getProviderState('groq');
    expect(new Date(state.cooldownUntil!).getTime()).toBeGreaterThanOrEqual(before + 115_000);
  });

  it('traite le 402 de quota Pollinations comme un cooldown', async () => {
    const env = baseEnv({ CLAIRMARK_AI_POLLINATIONS: undefined });
    const fetchImpl = (async (input: RequestInfo | URL) => {
      expect(String(input)).toContain('pollinations');
      return jsonResponse({ error: { code: 'FREE_LIMIT', message: 'Too fast' } }, 402, { 'Retry-After': '60' });
    }) as typeof fetch;
    const result = await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    expect(result.ok).toBe(false);
    const state = await getProviderState('pollinations');
    expect(state.healthy).toBe(false);
    expect(state.cooldownUntil).toBeTruthy();
    expect(state.lastError).toContain('FREE_LIMIT');
  });

  it('skip un fournisseur en cooldown long sans le rappeler', async () => {
    const env = baseEnv({ GROQ_API_KEY: 'k1', CEREBRAS_API_KEY: 'k2' });
    let calls = 0;
    const fetchImpl = (async (input: RequestInfo | URL) => {
      calls += 1;
      if (String(input).includes('groq')) return jsonResponse({ error: 'rate limited' }, 429, { 'Retry-After': '120' });
      return completion('{"ok":true,"text":"ok"}');
    }) as typeof fetch;
    await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    const afterFirst = calls;
    const second = await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    expect(second.ok).toBe(true);
    expect(calls - afterFirst).toBe(1);
  });

  it('ne fait jamais plus de 2 tentatives sur le même fournisseur', async () => {
    const env = baseEnv({ GROQ_API_KEY: 'k1' });
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return completion('ceci n’est pas du JSON');
    }) as typeof fetch;
    const result = await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('invalid_schema');
    expect(calls).toBe(2);
    expect(result.attempts).toHaveLength(2);
    expect(result.attempts.every((a) => a.provider === 'groq')).toBe(true);
  });

  it('rejette un JSON hors schéma après 2 tentatives puis bascule', async () => {
    const env = baseEnv({ GROQ_API_KEY: 'k1', CEREBRAS_API_KEY: 'k2' });
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('groq')) return completion('{"ok":true}');
      return completion('{"ok":true,"text":"valide"}');
    }) as typeof fetch;
    const result = await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.provider.id).toBe('cerebras');
    expect(calls.filter((u) => u.includes('groq')).length).toBe(2);
  });

  it('applique le délai maximum par appel et bascule', async () => {
    const env = baseEnv({ GROQ_API_KEY: 'k1', CEREBRAS_API_KEY: 'k2' });
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('groq')) {
        return await new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const error = new Error('aborted');
            error.name = 'AbortError';
            reject(error);
          });
        });
      }
      return completion('{"ok":true,"text":"ok"}');
    }) as typeof fetch;
    const result = await generateJson({
      schema: simpleSchema,
      messages: simpleMessages,
      env,
      fetchImpl,
      timeoutMs: 40,
      totalTimeoutMs: 5000,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.provider.id).toBe('cerebras');
    const state = await getProviderState('groq');
    expect(state.healthy).toBe(false);
    expect(state.lastError).toContain('Délai dépassé');
  });

  it('mode off propre sans aucun fournisseur', async () => {
    const env = baseEnv();
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return completion('{}');
    }) as typeof fetch;
    const json = await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    expect(json.ok).toBe(false);
    if (!json.ok) expect(json.reason).toBe('off');
    const chat = await chatCompletion({ messages: simpleMessages, env, fetchImpl });
    expect(chat.ok).toBe(false);
    if (!chat.ok) expect(chat.reason).toBe('off');
    expect(called).toBe(false);
  });

  it('met à jour les compteurs minute et jour', async () => {
    const env = baseEnv({ GROQ_API_KEY: 'k1' });
    const fetchImpl = (async () => completion('{"ok":true,"text":"ok"}')) as typeof fetch;
    await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    const state = await getProviderState('groq');
    expect(state.minuteCount).toBe(2);
    expect(state.dayCount).toBe(2);
    expect(state.totalRequests).toBe(2);
  });
});

describe('Analyse IA et garde-fous', () => {
  const lost = rankLostCriteria(EXAMPLE_OUTCOME);
  const lostIds = lost.map((l) => l.criterionId);

  function validAiData() {
    const ref = EXAMPLE_OUTCOME.criteria.find((c) => c.state !== 'non_verifiable')!.criterionId;
    const statement = (text: string) => ({ text, refs: [ref] });
    return {
      homepage: {
        promise: statement('La promesse est lisible dans le titre et les preuves fournies.'),
        clarity10s: statement('Un acheteur comprend l’offre et la cible dès le premier écran.'),
        jargon: statement('Le jargon reste limité aux termes métier nécessaires, sans surcharge.'),
        clichesIA: statement('Aucune formule creuse de site généré automatiquement n’est relevée.'),
        missingToBelieve: statement('Les preuves manquantes sont celles des critères perdus listés.'),
      },
      summary: [
        statement('Le site obtient un score moteur qui reste inchangé par cette lecture.'),
        statement('Les preuves présentes couvrent une partie des attentes de l’acheteur.'),
        statement('Les actions prioritaires portent sur les critères réellement perdus.'),
      ],
      actionPlan: lostIds.map((id) => ({
        criterionId: id,
        text: `Action concrète et priorisée pour le critère ${id}.`,
        refs: [id],
      })),
      qualitative: {
        belief: { text: 'Non mesuré : aucune page complète fournie dans cet exemple.', refs: [ref], sourceUrl: '', quote: '' },
        contradictions: [],
        unansweredQuestions: [
          { question: 'Quel est le prix réel ?', text: 'Non mesuré : aucune preuve de prix fournie.', refs: [ref], sourceUrl: '', quote: '' },
        ],
        inconsistencies: [],
        unprovenPromises: [],
        decisionGaps: [
          { text: 'Non mesuré : les preuves manquent pour conclure.', refs: [ref], sourceUrl: '', quote: '' },
        ],
      },
    };
  }

  it('produit une analyse ok rattachée aux critères et complète le plan avec les règles', async () => {
    const data = validAiData();
    data.actionPlan = data.actionPlan.slice(0, 1); // un seul critère traité par l'IA
    const generate = (async (opts: Parameters<typeof generateJson>[0]) => {
      const errors = opts.validate?.(data) ?? [];
      if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
      return {
        ok: true as const,
        data,
        provider: { id: 'groq' as const, label: 'Groq', model: 'test-model' },
        attempts: [],
        durationMs: 12,
      };
    }) as unknown as Parameters<typeof analyzeOutcomeWithAi>[1] extends infer O ? never : never;
    const analysis = await analyzeOutcomeWithAi(EXAMPLE_OUTCOME, { generate: generate as never });
    expect(analysis.status).toBe('ok');
    if (analysis.status !== 'ok') return;
    expect(analysis.provider).toBe('groq');
    expect(analysis.summary).toHaveLength(3);
    expect(analysis.actionPlan.map((a) => a.criterionId)).toEqual(lostIds);
    expect(analysis.actionPlan[0].source).toBe('ia');
    if (lostIds.length > 1) {
      expect(analysis.actionPlan[1].source).toBe('regles');
      expect(analysis.actionPlan[1].refs).toEqual([lostIds[1]]);
    }
    // Le score du moteur n'est jamais touché par l'analyse.
    expect(EXAMPLE_OUTCOME.score).toBe(95);
  });

  it('répare un préfixe de critère dupliqué sans inventer de référence', async () => {
    const data = validAiData();
    const ref = lost[0]?.criterionId ?? EXAMPLE_OUTCOME.criteria.find((c) => c.state !== 'non_verifiable')!.criterionId;
    const duplicated = `${ref.split('.')[0]}.${ref}`;
    data.summary[0] = { text: 'Le constat reste rattaché au bon critère malgré le préfixe dupliqué.', refs: [duplicated] };
    const generate = (async (opts: Parameters<typeof generateJson>[0]) => {
      const errors = opts.validate?.(data) ?? [];
      if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
      return { ok: true as const, data, provider: { id: 'groq' as const, label: 'Groq', model: 'm' }, attempts: [], durationMs: 1 };
    }) as never;
    const analysis = await analyzeOutcomeWithAi(EXAMPLE_OUTCOME, { generate });
    expect(analysis.status).toBe('ok');
    if (analysis.status !== 'ok') return;
    expect(analysis.summary[0].refs).toEqual([ref]);
  });

  it('rejette une référence inconnue (aucune invention possible)', async () => {
    const data = validAiData();
    data.summary[0] = { text: 'Une affirmation sans preuve valide.', refs: ['critere-invente'] };
    const generate = (async (opts: Parameters<typeof generateJson>[0]) => {
      const errors = opts.validate?.(data) ?? [];
      if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
      return { ok: true as const, data, provider: { id: 'groq' as const, label: 'Groq', model: 'm' }, attempts: [], durationMs: 1 };
    }) as never;
    const analysis = await analyzeOutcomeWithAi(EXAMPLE_OUTCOME, { generate });
    expect(analysis.status).toBe('rules_only');
  });

  it('rejette un score différent du score moteur dans le texte IA', async () => {
    const data = validAiData();
    const ref = EXAMPLE_OUTCOME.criteria.find((c) => c.state !== 'non_verifiable')!.criterionId;
    data.summary[0] = { text: 'Le site obtient 75/100 selon cette analyse.', refs: [ref] };
    const generate = (async (opts: Parameters<typeof generateJson>[0]) => {
      const errors = opts.validate?.(data) ?? [];
      if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
      return { ok: true as const, data, provider: { id: 'groq' as const, label: 'Groq', model: 'm' }, attempts: [], durationMs: 1 };
    }) as never;
    const analysis = await analyzeOutcomeWithAi(EXAMPLE_OUTCOME, { generate });
    expect(analysis.status).toBe('rules_only');
    if (analysis.status === 'rules_only') expect(analysis.reason).toContain('score');
  });

  it('rejette une conclusion sur un critère non mesuré sans mention « non mesuré »', async () => {
    const data = validAiData();
    const nonVerifiable = EXAMPLE_OUTCOME.criteria.find((c) => c.state === 'non_verifiable');
    if (!nonVerifiable) return;
    data.summary[0] = { text: 'Ce point est conforme sans réserve.', refs: [nonVerifiable.criterionId] };
    const generate = (async (opts: Parameters<typeof generateJson>[0]) => {
      const errors = opts.validate?.(data) ?? [];
      if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
      return { ok: true as const, data, provider: { id: 'groq' as const, label: 'Groq', model: 'm' }, attempts: [], durationMs: 1 };
    }) as never;
    const analysis = await analyzeOutcomeWithAi(EXAMPLE_OUTCOME, { generate });
    expect(analysis.status).toBe('rules_only');
  });

  it('compacte le paquet de preuves sous la limite Pollinations de 16 000 caractères', () => {
    const dense = {
      ...EXAMPLE_OUTCOME,
      criteria: EXAMPLE_OUTCOME.criteria.map((c) => ({
        ...c,
        note: 'Constat détaillé avec de nombreux mots pour simuler un rapport réel très bavard. '.repeat(4),
        evidence: [
          { type: 'texte' as const, sourceUrl: 'https://exemple-saas.fr/accueil', extract: 'Extrait observé très long sur la page d’accueil. '.repeat(5) },
          { type: 'texte' as const, sourceUrl: 'https://exemple-saas.fr/tarifs', extract: 'Deuxième extrait encore plus long pour saturer le prompt. '.repeat(5) },
        ],
      })),
    };
    const messages = buildAnalysisMessages(dense, rankLostCriteria(dense));
    const totalChars = messages.reduce((sum, m) => sum + m.content.length, 0);
    expect(totalChars).toBeLessThanOrEqual(15_000);
  });

  it('repli rules_only quand aucun fournisseur n’est configuré (mode off)', async () => {
    const env = baseEnv();
    const analysis = await analyzeOutcomeWithAi(EXAMPLE_OUTCOME, { env });
    expect(analysis.status).toBe('rules_only');
    if (analysis.status === 'rules_only') {
      expect(analysis.reason).toContain('désactivée');
      expect(analysis.durationMs).toBeGreaterThanOrEqual(0);
    }
  });

  it('le stockage garde le score moteur et enregistre l’analyse IA à part', async () => {
    const created = await createAuditWithLimit({
      url: 'https://exemple-saas.fr',
      ipHash: 'test-ai',
      now: new Date('2026-12-23T10:00:00.000Z'),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const auditId = created.created.audit.id;
    const ai: AiAnalysis = {
      status: 'ok',
      provider: 'pollinations',
      providerLabel: 'Pollinations (sans clé)',
      model: 'openai-fast',
      generatedAt: '2026-12-23T10:00:05.000Z',
      durationMs: 1234,
      homepage: {
        promise: { text: 'Promesse lisible dans le titre fourni.', refs: ['ed.promesse'] },
        clarity10s: { text: 'Le titre et le sous-titre donnent l’offre.', refs: ['ed.promesse'] },
        jargon: { text: 'Peu de jargon dans les extraits fournis.', refs: ['ed.promesse'] },
        clichesIA: { text: 'Aucun cliché repéré dans les extraits.', refs: ['ed.promesse'] },
        missingToBelieve: { text: 'Les preuves manquent sur les critères perdus.', refs: ['ed.promesse'] },
      },
      summary: [
        { text: 'Le score moteur reste celui des règles.', refs: ['ed.promesse'] },
        { text: 'Des preuves sont présentes sur le premier écran.', refs: ['ed.promesse'] },
        { text: 'Les actions suivent les critères perdus.', refs: ['ed.promesse'] },
      ],
      actionPlan: [],
    };
    await saveAuditResult(
      auditId,
      { ok: true, outcome: EXAMPLE_OUTCOME },
      { durationMs: 5000, ruleDurationMs: 3800, aiAnalysis: ai },
    );
    const audit = await getAudit(auditId);
    expect(audit).not.toBeNull();
    expect(audit!.score).toBe(EXAMPLE_OUTCOME.score);
    expect(audit!.durationMs).toBe(5000);
    expect(audit!.ruleDurationMs).toBe(3800);
    expect(audit!.aiAnalysis).toEqual(ai);
  });
});

describe('Endpoint interne OpenAI /v1/chat/completions', () => {
  it('renvoie le format chat.completion quand un fournisseur répond', async () => {
    const previousFetch = globalThis.fetch;
    const previousEnv = { ...process.env };
    process.env.CLAIRMARK_AI_MODE = 'auto';
    process.env.CLAIRMARK_AI_POLLINATIONS = '0';
    process.env.GROQ_API_KEY = 'test-key';
    globalThis.fetch = (async () => completion('Bonjour depuis le routeur')) as typeof fetch;
    try {
      const { POST } = await import('@/app/v1/chat/completions/route');
      const response = await POST(
        new Request('http://localhost/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'auto', messages: [{ role: 'user', content: 'Bonjour' }] }),
        }),
      );
      expect(response.status).toBe(200);
      const body = (await response.json()) as {
        object: string;
        choices: Array<{ message: { role: string; content: string } }>;
        clairmark: { provider: string };
      };
      expect(body.object).toBe('chat.completion');
      expect(body.choices[0].message.content).toBe('Bonjour depuis le routeur');
      expect(body.choices[0].message.role).toBe('assistant');
      expect(body.clairmark.provider).toBe('groq');
    } finally {
      globalThis.fetch = previousFetch;
      process.env = previousEnv;
    }
  });

  it('répond proprement 503 quand l’IA est en mode off', async () => {
    const previousEnv = { ...process.env };
    process.env.CLAIRMARK_AI_MODE = 'off';
    try {
      const { POST } = await import('@/app/v1/chat/completions/route');
      const response = await POST(
        new Request('http://localhost/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: [{ role: 'user', content: 'Bonjour' }] }),
        }),
      );
      expect(response.status).toBe(503);
      const body = (await response.json()) as { error: { code: string } };
      expect(body.error.code).toBe('ai_off');
    } finally {
      process.env = previousEnv;
    }
  });
});
