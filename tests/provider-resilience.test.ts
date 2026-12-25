import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-provider-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';
process.env.DATABASE_URL = '';

import { isReasoningModel, resolveProvider, PROVIDERS_BY_ID, activeProviders } from '@/lib/clairmark/ai/providers';
import { generateJson } from '@/lib/clairmark/ai/router';
import { getProviderState, resetProviderStatesForTests, saveProviderState, defaultProviderState } from '@/lib/clairmark/ai/state-store';
import {
  buildQueries,
  parseHackerNewsResults,
  fetchDomainInfo,
  searchWebPresence,
  resetWebSearchCacheForTests,
} from '@/lib/clairmark/engine/web-search';
import { FIXED_NOW } from './helpers/fake-site';

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const simpleSchema = {
  type: 'object' as const,
  properties: { ok: { type: 'boolean' as const } },
  required: ['ok'],
  additionalProperties: false,
};

const simpleMessages = [{ role: 'user' as const, content: 'Réponds {"ok":true}' }];

function completion(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function baseEnv(extra: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
  return {
    CLAIRMARK_AI_POLLINATIONS: '0',
    CLOUDFLARE_API_TOKEN: undefined,
    CLOUDFLARE_ACCOUNT_ID: undefined,
    GROQ_API_KEY: undefined,
    CEREBRAS_API_KEY: undefined,
    MISTRAL_API_KEY: undefined,
    COHERE_API_KEY: undefined,
    HUGGINGFACE_API_KEY: undefined,
    GOOGLE_AI_STUDIO_API_KEY: undefined,
    OPENROUTER_API_KEY: undefined,
    ...extra,
  } as unknown as NodeJS.ProcessEnv;
}

const PUBLIC_LOOKUP = async () => [{ address: '93.184.216.34', family: 4 }];

describe('Fournisseurs IA : modèles et délais adaptés', () => {
  beforeEach(async () => {
    await resetProviderStatesForTests();
  });

  it('remplace un modèle OpenRouter à raisonnement sans sortie JSON fiable par le modèle par défaut actuel', () => {
    const config = PROVIDERS_BY_ID.get('openrouter')!;
    const env = baseEnv({ OPENROUTER_API_KEY: 'k', OPENROUTER_MODEL: 'nvidia/nemotron-3.5-lightning:free' });
    const resolved = resolveProvider(config, env)!;
    expect(resolved.model).toBe('google/gemma-4-31b-it:free');
    expect(resolved.reasoning).toBe(true);
    expect(resolved.extraBody).toMatchObject({ reasoning: { effort: 'low', exclude: true } });
    expect(resolved.timeouts.long).toBeGreaterThan(resolved.timeouts.short);

    // Ancien modèle retiré du catalogue : bascule aussi sur le défaut actuel.
    const retired = resolveProvider(config, baseEnv({ OPENROUTER_API_KEY: 'k', OPENROUTER_MODEL: 'meta-llama/llama-3.3-70b-instruct:free' }))!;
    expect(retired.model).toBe('google/gemma-4-31b-it:free');

    // Un modèle non raisonneur configuré explicitement est conservé.
    const plain = resolveProvider(config, baseEnv({ OPENROUTER_API_KEY: 'k', OPENROUTER_MODEL: 'acme/plain-instruct:free' }))!;
    expect(plain.model).toBe('acme/plain-instruct:free');
    expect(plain.reasoning).toBeUndefined();
    expect(plain.extraBody).toBeUndefined();
  });

  it('détecte les modèles à raisonnement et donne à Google un délai court plus serré', () => {
    expect(isReasoningModel('nvidia/nemotron-3.5-lightning:free')).toBe(true);
    expect(isReasoningModel('deepseek/deepseek-r1:free')).toBe(true);
    expect(isReasoningModel('google/gemma-4-31b-it:free')).toBe(true);
    expect(isReasoningModel('meta-llama/llama-3.3-70b-instruct:free')).toBe(false);
    const google = resolveProvider(PROVIDERS_BY_ID.get('google')!, baseEnv({ GOOGLE_AI_STUDIO_API_KEY: 'k' }))!;
    expect(google.timeouts.short).toBeLessThanOrEqual(8_000);
    expect(google.timeouts.long).toBeGreaterThan(google.timeouts.short);
  });

  it('un délai dépassé ne pose pas de cooldown et laisse le fournisseur de secours répondre', async () => {
    const env = baseEnv({ GOOGLE_AI_STUDIO_API_KEY: 'g', OPENROUTER_API_KEY: 'o' });
    const calls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('generativelanguage')) {
        return await new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const error = new Error('aborted');
            error.name = 'AbortError';
            reject(error);
          });
        });
      }
      return completion('{"ok":true}');
    }) as typeof fetch;
    const result = await generateJson({
      schema: simpleSchema,
      messages: simpleMessages,
      env,
      fetchImpl,
      timeoutMs: 150,
      totalTimeoutMs: 3000,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.provider.id).toBe('openrouter');
    expect(result.provider.model).toBe('google/gemma-4-31b-it:free');
    expect(result.attempts.map((a) => a.provider)).toEqual(['google', 'openrouter']);
    expect(result.attempts[0].error).toMatch(/Délai dépassé/);
    expect(result.attempts[0].durationMs).toBeGreaterThanOrEqual(0);
    expect(calls.filter((u) => u.includes('generativelanguage'))).toHaveLength(1); // pas de 2e tentative après un délai
    const googleState = await getProviderState('google');
    expect(googleState.healthy).toBe(false);
    expect(googleState.cooldownUntil).toBeNull(); // échec transitoire : pas de cooldown
  });

  it('journalise les fournisseurs ignorés (cooldown) dans le résultat', async () => {
    const env = baseEnv({ GOOGLE_AI_STUDIO_API_KEY: 'g', OPENROUTER_API_KEY: 'o' });
    expect(activeProviders(env).map((p) => p.id)).toEqual(['google', 'openrouter']);
    const state = defaultProviderState('google');
    state.cooldownUntil = new Date(Date.now() + 120_000).toISOString();
    await saveProviderState(state);
    const fetchImpl = (async () => completion('{"ok":true}')) as typeof fetch;
    const result = await generateJson({ schema: simpleSchema, messages: simpleMessages, env, fetchImpl });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.provider.id).toBe('openrouter');
    expect((result.skipped ?? []).join(' ')).toMatch(/Google AI Studio \(Gemini\) : en cooldown/);
  });
});

describe('Recherche web : sources réelles et honnêteté', () => {
  beforeEach(() => {
    resetWebSearchCacheForTests();
  });

  it('construit des requêtes naturelles sans guillemets ni OR complexes', () => {
    const queries = buildQueries('Témoign', 'mytemoign.com');
    expect(queries).toContain('Témoign avis');
    expect(queries).toContain('mytemoign.com avis');
    expect(queries.join('\n')).not.toMatch(/["«»]| OR /);
    expect(queries.join('\n')).toContain('site:capterra.com');
  });

  it('lit les résultats Hacker News et les vérifie comme les autres sources', async () => {
    expect(
      parseHackerNewsResults({
        hits: [
          { objectID: '1', title: 'Show HN: Senja testimonials', url: 'https://senja.io', points: 12, num_comments: 3, created_at: '2025-02-03T10:00:00Z' },
          { objectID: '2', title: 'Unrelated story', url: 'https://example.org/x' },
        ],
      }).map((i) => i.title),
    ).toEqual(['Show HN: Senja testimonials', 'Unrelated story']);

    const transport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('hn.algolia.com')) {
        return new Response(
          JSON.stringify({
            hits: [
              { objectID: '1', title: 'Show HN: Senja testimonials', url: 'https://senja.io', points: 12, num_comments: 3, created_at: '2025-02-03T10:00:00Z' },
              { objectID: '2', title: 'Unrelated story', url: 'https://example.org/x' },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('bing.com/search')) {
        return new Response('<?xml version="1.0"?><rss version="2.0"><channel></channel></rss>', {
          status: 200,
          headers: { 'content-type': 'application/rss+xml' },
        });
      }
      if (url.includes('rdap.org') || url.includes('rdap.')) {
        return new Response(JSON.stringify({ events: [{ eventAction: 'registration', eventDate: '2022-05-01T00:00:00Z' }] }), {
          status: 200,
          headers: { 'content-type': 'application/rdap+json' },
        });
      }
      if (url.includes('example.org')) {
        return new Response('<html><head><title>Unrelated story</title></head><body>Rien à voir.</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('<html><head><title>Senja — testimonials</title></head><body>Senja senja.io</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }) as typeof fetch;
    const fetchOpts = (extra: Record<string, unknown> = {}) => ({ transport, lookup: PUBLIC_LOOKUP, checkDns: false, ...extra });
    const report = await searchWebPresence({
      domain: 'senja.io',
      brand: 'Senja',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 30_000,
      fetchOpts: fetchOpts as never,
    });
    expect(report).not.toBeNull();
    if (!report) return;
    const hn = report.hits.find((h) => h.platform === 'forum');
    expect(hn).toBeDefined();
    expect(hn?.platformLabel).toBe('Hacker News');
    expect(hn?.url).toBe('https://senja.io');
    expect(report.hits.some((h) => h.url === 'https://example.org/x')).toBe(false);
    expect(report.providers?.find((p) => p.id === 'hackernews')?.status).toBe('ok');
    expect(report.providers?.find((p) => p.id === 'hackernews')?.items).toBe(2);
    expect(report.absent).toBe(false);
  });

  it('flux vide partout : recherche non concluante, jamais « aucune trace »', async () => {
    const transport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('hn.algolia.com')) return new Response(JSON.stringify({ hits: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
      if (url.includes('bing.com/search')) return new Response('<?xml version="1.0"?><rss version="2.0"><channel></channel></rss>', { status: 200, headers: { 'content-type': 'application/rss+xml' } });
      return new Response('nope', { status: 503 });
    }) as typeof fetch;
    const fetchOpts = (extra: Record<string, unknown> = {}) => ({ transport, lookup: PUBLIC_LOOKUP, checkDns: false, ...extra });
    const report = await searchWebPresence({
      domain: 'mytemoign.com',
      brand: 'Témoign',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 30_000,
      fetchOpts: fetchOpts as never,
    });
    expect(report?.inconclusive).toBe(true);
    expect(report?.absent).toBe(false);
    expect(report?.summary).toContain('non concluante');
    expect(report?.summary).not.toContain('Aucune trace publique trouvée');
    expect(report?.summary).toMatch(/non vérifiée/);
  });

  it('RDAP : bascule sur le registre du TLD (.io) quand rdap.org ne répond pas', async () => {
    const transport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('rdap.org')) return new Response('not found', { status: 404 });
      if (url.includes('rdap.identitydigital.services')) {
        return new Response(JSON.stringify({ events: [{ eventAction: 'registration', eventDate: '2021-01-15T00:00:00Z' }] }), {
          status: 200,
          headers: { 'content-type': 'application/rdap+json' },
        });
      }
      return new Response('nope', { status: 500 });
    }) as typeof fetch;
    const fetchOpts = (extra: Record<string, unknown> = {}) => ({ transport, lookup: PUBLIC_LOOKUP, checkDns: false, ...extra });
    const info = await fetchDomainInfo({ domain: 'senja.io', now: FIXED_NOW, deadlineAt: Date.now() + 20_000, fetchOpts: fetchOpts as never });
    expect(info.status).toBe('ok');
    expect(info.sourceUrl).toContain('rdap.identitydigital.services');
    expect(info.registeredAt?.slice(0, 10)).toBe('2021-01-15');
    expect(info.ageYears).toBeGreaterThan(4);
  });

  it('RDAP : échec réseau = non vérifié, jamais absence de domaine', async () => {
    const transport = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;
    const fetchOpts = (extra: Record<string, unknown> = {}) => ({ transport, lookup: PUBLIC_LOOKUP, checkDns: false, ...extra });
    const info = await fetchDomainInfo({ domain: 'mytemoign.com', now: FIXED_NOW, deadlineAt: Date.now() + 20_000, fetchOpts: fetchOpts as never });
    expect(info.status).toBe('erreur');
    expect(info.note).toMatch(/non vérifiée/);
    expect(info.note).toMatch(/pas absence de domaine/);
    expect(info.registeredAt).toBeUndefined();
  });
});
