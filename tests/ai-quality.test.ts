import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-ai-quality-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';
process.env.DATABASE_URL = '';

import {
  AI_ANALYSIS_SCHEMA,
  AI_PAGE_READING_SCHEMA,
  AI_QUERY_PLAN_SCHEMA,
  analyzeOutcomeWithAi,
  buildAnalysisMessages,
  buildPageReadingMessages,
  buildQueryPlanMessages,
  rankLostCriteria,
  selectPagesForReading,
  validatePageReadingData,
} from '@/lib/clairmark/ai/analysis';
import { validateJsonSchema, type JsonSchema } from '@/lib/clairmark/ai/schema';
import type { AiPageReading, AuditOutcome, SiteDigest, WebSearchReport } from '@/lib/clairmark/domain';
import { resetProviderStatesForTests } from '@/lib/clairmark/ai/state-store';
import { EXAMPLE_OUTCOME } from '@/lib/clairmark/example';
import {
  buildQueries,
  fetchDomainInfo,
  parseRdapRegistration,
  researchWebQueries,
  resetWebSearchCacheForTests,
  searchWebPresence,
} from '@/lib/clairmark/engine/web-search';
import { FIXED_NOW } from './helpers/fake-site';

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const PUBLIC_LOOKUP = async () => [{ address: '93.184.216.34', family: 4 }];

const homeUrl = 'https://exemple-saas.fr/';
const pricingUrl = 'https://exemple-saas.fr/tarifs';
const aboutUrl = 'https://exemple-saas.fr/a-propos';
const clientsUrl = 'https://exemple-saas.fr/clients';

const digest: SiteDigest = {
  pages: [
    {
      url: homeUrl,
      role: 'accueil',
      title: 'Exemple SaaS — pilotez vos revenus',
      httpStatus: 200,
      wordCount: 40,
      excerpts: ['Pilotez vos revenus sans tableur.', 'Essai gratuit 14 jours, sans engagement.', 'Déjà 10 000 clients nous font confiance.'],
      text: 'Pilotez vos revenus sans tableur. Essai gratuit 14 jours, sans engagement. Déjà 10 000 clients nous font confiance. « Super outil » dit Marie Dupont, CFO chez Acme.',
    },
    {
      url: pricingUrl,
      role: 'tarifs',
      title: 'Tarifs',
      httpStatus: 200,
      wordCount: 20,
      excerpts: ['Formule Pro à 49 € par mois, engagement 12 mois.'],
      text: 'Formule Pro à 49 € par mois, engagement 12 mois.',
    },
    {
      url: aboutUrl,
      role: 'presse',
      title: 'À propos',
      httpStatus: 200,
      wordCount: 16,
      excerpts: ['Fondée en 2019 par Alice Martin.'],
      text: 'Fondée en 2019 par Alice Martin. Équipe de 12 personnes à Lyon.',
    },
    {
      url: clientsUrl,
      role: 'clients',
      title: 'Clients',
      httpStatus: 200,
      wordCount: 16,
      excerpts: ['300 entreprises utilisent Exemple SaaS chaque jour.'],
      text: '300 entreprises utilisent Exemple SaaS chaque jour.',
    },
  ],
};

function outcomeWithDigest(extra: Partial<AuditOutcome> = {}): AuditOutcome {
  return {
    ...EXAMPLE_OUTCOME,
    pages: [
      { url: homeUrl, role: 'accueil', httpStatus: 200, title: 'Exemple SaaS — pilotez vos revenus', wordCount: 40 },
      { url: pricingUrl, role: 'tarifs', httpStatus: 200, title: 'Tarifs', wordCount: 20 },
    ],
    digest,
    ...extra,
  };
}

const refOf = (outcome: AuditOutcome): string => outcome.criteria.find((c) => c.state !== 'non_verifiable')!.criterionId;

function synthesisData(outcome: AuditOutcome, overrides: Record<string, unknown> = {}) {
  const ref = refOf(outcome);
  const st = (text: string) => ({ text, refs: [ref] });
  const loss = rankLostCriteria(outcome);
  return {
    homepage: {
      promise: st('La promesse est lisible dans le titre.'),
      clarity10s: st('Un acheteur comprend l’offre dès le premier écran.'),
      jargon: st('Le jargon reste limité aux termes métier nécessaires.'),
      clichesIA: st('Aucune formule creuse n’est relevée.'),
      missingToBelieve: st('Les preuves manquantes sont celles des critères perdus.'),
    },
    summary: [st('Le score moteur reste inchangé par cette lecture.'), st('Les preuves présentes couvrent une partie des attentes.'), st('Les actions portent sur les critères réellement perdus.')],
    actionPlan: loss.slice(0, 1).map((l) => ({ criterionId: l.criterionId, text: `Action concrète pour ${l.criterionId}.`, refs: [l.criterionId] })),
    qualitative: {
      belief: { text: 'L’acheteur comprend que le service se pilote sans tableur.', refs: [ref], sourceUrl: homeUrl, quote: 'Pilotez vos revenus sans tableur.' },
      contradictions: [],
      unansweredQuestions: [{ question: 'Quel est le prix réel ?', text: 'Non mesuré : aucune preuve de prix fournie.', refs: [ref], sourceUrl: '', quote: '' }],
      inconsistencies: [],
      unprovenPromises: [],
      decisionGaps: [{ text: 'Non mesuré : les preuves manquent pour conclure.', refs: [ref], sourceUrl: '', quote: '' }],
    },
    synthesis: {
      overview: st('Le site promet une offre claire mais les preuves restent à compléter.'),
      strengths: [st('La promesse du titre est lisible.'), st('Un essai gratuit est annoncé.')],
      weaknesses: [st('Les preuves sociales ne sont pas datées.'), st('Les mentions légales sont incomplètes.')],
      costliest: loss.slice(0, 2).map((l) => st(`Le critère ${l.label} coûte le plus de points.`)),
    },
    angles: [
      { angle: 'promise_clarity', text: 'La promesse est claire.', refs: [ref], sourceUrl: homeUrl, quote: 'Pilotez vos revenus sans tableur.' },
      { angle: 'message_coherence', text: 'Le discours est cohérent entre accueil et tarifs.', refs: [ref], sourceUrl: pricingUrl, quote: 'Formule Pro à 49 € par mois, engagement 12 mois.' },
      { angle: 'social_proof_quality', text: 'Un témoignage nominatif est présent.', refs: [ref], sourceUrl: homeUrl, quote: '« Super outil » dit Marie Dupont, CFO chez Acme.' },
      { angle: 'people_company_credibility', text: 'Le fondateur est nommé.', refs: [ref], sourceUrl: aboutUrl, quote: 'Fondée en 2019 par Alice Martin.' },
      { angle: 'tone', text: 'Le ton est direct.', refs: [ref], sourceUrl: homeUrl, quote: 'Essai gratuit 14 jours, sans engagement.' },
    ],
    pillarInsights: [],
    extraProofs: [],
    webInsights: [],
    ...overrides,
  };
}

function fakeRunner(data: unknown) {
  return (async (opts: { validate?: (d: unknown) => string[] }) => {
    const errors = opts.validate?.(data) ?? [];
    if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
    return { ok: true as const, data, provider: { id: 'groq' as const, label: 'Groq', model: 'test-model' }, attempts: [], durationMs: 1 };
  }) as never;
}

describe('Schéma IA strict et validation serveur', () => {
  it('exige la synthèse, les angles et les preuves dans le schéma de synthèse', () => {
    const properties = AI_ANALYSIS_SCHEMA.properties as Record<string, JsonSchema>;
    expect(properties.synthesis).toBeTruthy();
    expect(properties.angles.minItems).toBe(5);
    expect(properties.angles.maxItems).toBe(10);
    expect((properties.extraProofs.items as JsonSchema).properties?.kind?.enum).toContain('testimonial');

    const outcome = outcomeWithDigest();
    const full = synthesisData(outcome);
    expect(validateJsonSchema(full, AI_ANALYSIS_SCHEMA).ok).toBe(true);
    const withoutSynthesis = { ...full } as Record<string, unknown>;
    delete withoutSynthesis.synthesis;
    expect(validateJsonSchema(withoutSynthesis, AI_ANALYSIS_SCHEMA).ok).toBe(false);
    const badAngle = { ...full, angles: [...full.angles.slice(0, 4), { ...full.angles[0], angle: 'invente' }] };
    expect(validateJsonSchema(badAngle, AI_ANALYSIS_SCHEMA).ok).toBe(false);
  });

  it('valide la lecture d’une page avec citation exacte et rejette une citation inventée', () => {
    const outcome = outcomeWithDigest();
    const page = digest.pages[0];
    const valid = {
      pageUrl: page.url,
      findings: [
        { angle: 'promise_clarity', text: 'La promesse est claire.', refs: [refOf(outcome)], quote: 'Pilotez vos revenus sans tableur.', severity: 'high' },
      ],
      missing: ['Aucune date sur les témoignages.'],
    };
    expect(validateJsonSchema(valid, AI_PAGE_READING_SCHEMA).ok).toBe(true);
    expect(validatePageReadingData(valid, page, outcome)).toEqual([]);
    const invented = { ...valid, findings: [{ ...valid.findings[0], quote: 'Une citation qui n’existe pas sur la page.' }] };
    expect(validatePageReadingData(invented, page, outcome).join(' ')).toContain('citation introuvable');
    const badAngle = { ...valid, findings: [{ ...valid.findings[0], angle: 'magique' }] };
    expect(validatePageReadingData(badAngle, page, outcome).join(' ')).toContain('angle inconnu');
  });

  it('découpe les pages clés et construit un prompt par page dans les trois langues', () => {
    const outcome = outcomeWithDigest();
    const selected = selectPagesForReading(outcome);
    expect(selected.map((p) => p.role)).toEqual(['accueil', 'tarifs', 'clients', 'presse']);
    expect(selected).toHaveLength(4);
    expect(selectPagesForReading(outcome, 2)).toHaveLength(2);
    const fr = buildPageReadingMessages(selected[0], outcome, 'fr').map((m) => m.content).join('\n');
    expect(fr).toContain('Pilotez vos revenus sans tableur.');
    expect(fr).toContain('promise_clarity');
    expect(fr).toContain('Français simple');
    const he = buildPageReadingMessages(selected[0], outcome, 'he').map((m) => m.content).join('\n');
    expect(he).toContain('Hebrew');
    const en = buildAnalysisMessages(outcomeWithDigest(), rankLostCriteria(outcome), 'en', {
      pageReadings: [
        {
          url: homeUrl,
          role: 'accueil',
          title: 'Accueil',
          readAt: FIXED_NOW.toISOString(),
          provider: 'groq',
          model: 'm',
          findings: [{ angle: 'promise_clarity', text: 'Promesse claire.', refs: [refOf(outcome)], quote: 'Pilotez vos revenus sans tableur.', severity: 'high' }],
          missing: [],
        },
      ],
    });
    const content = en.map((m) => m.content).join('\n');
    expect(content).toContain('lecture_pages');
    expect(content).toContain('synthesis');
    expect(content).toContain('webInsights');
  });
});

describe('Faits non sourcés, preuves supplémentaires et score inchangé', () => {
  it('marque « Non mesuré » un constat d’angle non sourcé et ne change pas le score', async () => {
    const outcome = outcomeWithDigest();
    const data = synthesisData(outcome);
    // Constat avec citation inventée : doit être dégradé, pas rejeté.
    data.angles[0] = { ...data.angles[0], quote: 'Citation totalement inventée sur cette page.' } as never;
    const before = outcome.score;
    const analysis = await analyzeOutcomeWithAi(outcome, { generate: fakeRunner(data), skipPageReadings: true, skipWebResearch: true });
    expect(analysis.status).toBe('ok');
    if (analysis.status !== 'ok') return;
    const downgraded = analysis.angles?.[0];
    expect(downgraded?.text).toMatch(/Not measured/i);
    expect(downgraded?.sourceUrl).toBe('');
    expect(downgraded?.quote).toBe('');
    expect(analysis.droppedUnsourced).toBeGreaterThanOrEqual(1);
    // Les autres constats sourcés restent valides.
    expect(analysis.angles?.[1].sourceUrl).toBe(pricingUrl);
    expect(analysis.angles?.[1].quote).toContain('Formule Pro');
    expect(outcome.score).toBe(before);
  });

  it('ne garde que les preuves supplémentaires vérifiées par citation exacte', async () => {
    const outcome = outcomeWithDigest();
    const data = synthesisData(outcome);
    data.extraProofs = [
      { kind: 'testimonial', text: 'Un témoignage nominatif est présent.', sourceUrl: homeUrl, quote: '« Super outil » dit Marie Dupont, CFO chez Acme.' },
      { kind: 'rating', text: 'Note moyenne inventée.', sourceUrl: homeUrl, quote: '4,9/5 sur Trustpilot avec 1200 avis.' },
    ] as never;
    const analysis = await analyzeOutcomeWithAi(outcome, { generate: fakeRunner(data), skipPageReadings: true, skipWebResearch: true });
    expect(analysis.status).toBe('ok');
    if (analysis.status !== 'ok') return;
    expect(analysis.extraProofs).toHaveLength(1);
    expect(analysis.extraProofs?.[0].kind).toBe('testimonial');
    expect(analysis.droppedUnsourced).toBe(1);
    expect(outcome.score).toBe(EXAMPLE_OUTCOME.score);
  });
});

describe('Réponses partielles et repli sur les règles seules', () => {
  it('continue si la lecture d’une page échoue, et note la limite', async () => {
    const outcome = outcomeWithDigest();
    const data = synthesisData(outcome);
    const readings: AiPageReading[] = [];
    const generate = (async (opts: { schema: JsonSchema; validate?: (d: unknown) => string[]; messages: Array<{ content: string }> }) => {
      if (opts.schema === AI_PAGE_READING_SCHEMA) {
        const content = opts.messages.map((m) => m.content).join('\n');
        const pageUrl = content.includes(pricingUrl) ? pricingUrl : homeUrl;
        const payload =
          pageUrl === pricingUrl
            ? { pageUrl, findings: [{ angle: 'conversion_friction', text: 'Engagement long.', refs: [refOf(outcome)], quote: 'Citation qui n’existe pas ici.' }], missing: [] }
            : { pageUrl, findings: [{ angle: 'promise_clarity', text: 'Promesse claire.', refs: [refOf(outcome)], quote: 'Pilotez vos revenus sans tableur.', severity: 'high' }], missing: [] };
        const errors = opts.validate?.(payload) ?? [];
        if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
        readings.push(payload as unknown as AiPageReading);
        return { ok: true as const, data: payload, provider: { id: 'groq' as const, label: 'Groq', model: 'm' }, attempts: [], durationMs: 1 };
      }
      const errors = opts.validate?.(data) ?? [];
      if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
      return { ok: true as const, data, provider: { id: 'groq' as const, label: 'Groq', model: 'm' }, attempts: [], durationMs: 1 };
    }) as never;
    const analysis = await analyzeOutcomeWithAi(outcome, { generate, skipWebResearch: true });
    expect(analysis.status).toBe('ok');
    if (analysis.status !== 'ok') return;
    expect(analysis.pageReadings?.map((r) => r.url)).toContain(homeUrl);
    expect(analysis.pageReadings?.some((r) => r.url === pricingUrl)).toBe(false);
    expect(analysis.pageReadingFailures).toContain(pricingUrl);
  });

  it('bascule sur les règles seules si la synthèse reste invalide', async () => {
    const outcome = outcomeWithDigest();
    const bad = synthesisData(outcome);
    // Citation inventée dans la partie qualitative obligatoire : rejet strict.
    bad.qualitative.belief = { text: 'Croyance inventée.', refs: [refOf(outcome)], sourceUrl: homeUrl, quote: 'Citation introuvable partout.' };
    const analysis = await analyzeOutcomeWithAi(outcome, { generate: fakeRunner(bad), skipPageReadings: true, skipWebResearch: true });
    expect(analysis.status).toBe('rules_only');
    if (analysis.status === 'rules_only') expect(analysis.reason).toMatch(/citation/);
    expect(outcome.score).toBe(EXAMPLE_OUTCOME.score);
  });

  it('produit une synthèse complète quand tout est valide (mémoire aux nouveaux champs)', async () => {
    const outcome = outcomeWithDigest();
    const analysis = await analyzeOutcomeWithAi(outcome, { generate: fakeRunner(synthesisData(outcome)), skipPageReadings: true, skipWebResearch: true });
    expect(analysis.status).toBe('ok');
    if (analysis.status !== 'ok') return;
    expect(analysis.synthesis?.strengths).toHaveLength(2);
    expect(analysis.synthesis?.costliest.length).toBeGreaterThan(0);
    expect(analysis.angles).toHaveLength(5);
  });

  it('chaîne réelle : Google en délai dépassé, OpenRouter (modèle par défaut actuel) rédige la synthèse, sans cooldown', async () => {
    const outcome = outcomeWithDigest();
    await resetProviderStatesForTests();
    const env = {
      CLAIRMARK_AI_POLLINATIONS: '0',
      GOOGLE_AI_STUDIO_API_KEY: 'test-google',
      OPENROUTER_API_KEY: 'test-openrouter',
      OPENROUTER_MODEL: 'nvidia/nemotron-3.5-lightning:free',
    } as unknown as NodeJS.ProcessEnv;
    const seen: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      } catch {
        parsed = {};
      }
      seen.push({ url, body: parsed });
      if (url.includes('generativelanguage')) {
        return await new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const error = new Error('aborted');
            error.name = 'AbortError';
            reject(error);
          });
        });
      }
      if (url.includes('openrouter')) {
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(synthesisData(outcome)) } }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      throw new Error(`fournisseur inattendu : ${url}`);
    }) as typeof fetch;

    const before = outcome.score;
    const analysis = await analyzeOutcomeWithAi(outcome, {
      env,
      fetchImpl,
      timeoutMs: 200,
      skipWebResearch: true,
      locale: 'en',
    });
    expect(analysis.status).toBe('ok');
    if (analysis.status !== 'ok') return;
    expect(analysis.provider).toBe('openrouter');
    expect(analysis.model).toBe('google/gemma-4-31b-it:free');
    expect(outcome.score).toBe(before);
    const googleCall = seen.find((c) => c.url.includes('generativelanguage'));
    // Le dernier appel OpenRouter est la synthèse (après les lectures de pages).
    const openrouterCall = [...seen].reverse().find((c) => c.url.includes('openrouter'));
    expect(googleCall?.body.model).toBe('gemini-3.5-flash-lite');
    expect(openrouterCall?.body.model).toBe('google/gemma-4-31b-it:free');
    // Effort de raisonnement réduit et exclu de la réponse pour un modèle à raisonnement.
    expect(openrouterCall?.body.reasoning).toEqual({ effort: 'low', exclude: true });
    expect(Number(openrouterCall?.body.max_tokens)).toBeGreaterThan(3900);
    const synthesisLog = analysis.stageLogs?.find((l) => l.stage === 'synthese');
    expect(synthesisLog).toBeDefined();
    expect(synthesisLog?.attempts.map((a) => `${a.provider}:${a.ok}`)).toEqual(['google:false', 'openrouter:true']);
    expect(synthesisLog?.attempts[0].error).toMatch(/Délai dépassé/);
    expect((analysis.attemptNotes ?? []).join(' ')).toContain('synthese');
    // Un délai dépassé n'a pas condamné Google : pas de cooldown, et la synthèse
    // le garde en priorité (Google est retenté avant OpenRouter).
    const again = await analyzeOutcomeWithAi(outcome, {
      env,
      fetchImpl,
      timeoutMs: 200,
      skipPageReadings: true,
      skipWebResearch: true,
    });
    expect(again.status).toBe('ok');
    const synthAgain = again.status === 'ok' ? again.stageLogs?.find((l) => l.stage === 'synthese') : undefined;
    expect(synthAgain?.attempts.map((a) => `${a.provider}:${a.ok}`)).toEqual(['google:false', 'openrouter:true']);
    expect((synthAgain?.skipped ?? []).join(' ')).not.toMatch(/Google .* cooldown/);
  });
});

describe('Recherche web enrichie (sources, dates, confiance, cache)', () => {
  const rss = (items: string) => `<?xml version="1.0"?><rss version="2.0"><channel>${items}</channel></rss>`;
  const item = (title: string, link: string, description: string) =>
    `<item><title><![CDATA[${title}]]></title><link>${link}</link><description><![CDATA[${description}]]></description></item>`;
  const fetchOpts = (transport: typeof fetch) => (extra: Record<string, unknown> = {}) => ({
    transport,
    lookup: PUBLIC_LOOKUP,
    checkDns: false,
    ...extra,
  });

  it('construit des requêtes pour avis, presse, profils sociaux, comparatifs et domaine', () => {
    const queries = buildQueries('Témoign', 'mytemoign.com');
    const joined = queries.join('\n');
    expect(joined).toContain('site:capterra.com');
    expect(joined).toContain('site:apps.apple.com');
    expect(joined).toContain('crunchbase');
    expect(joined).toContain('alternatives');
    expect(joined).toContain('linkedin');
  });

  it('classe la confiance, date chaque fait et signale les liens non confirmés', async () => {
    const transport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('rdap.org')) {
        return new Response(JSON.stringify({ events: [{ eventAction: 'registration', eventDate: '2019-03-14T00:00:00Z' }] }), {
          status: 200,
          headers: { 'content-type': 'application/rdap+json' },
        });
      }
      if (url.includes('bing.com/search')) {
        return new Response(
          rss(
            item('Témoign — Trustpilot', 'https://www.trustpilot.com/review/mytemoign.com', 'Avis clients Témoign, TrustScore 4,6 sur 5') +
              item('Témoign sur G2', 'https://www.g2.com/products/mytemoign/reviews', 'Témoign reviews on G2') +
              item('Témoign App Store', 'https://apps.apple.com/app/mytemoign/id123', 'Témoign app for video testimonials') +
              item('Un lien qui parle de Témoign', 'https://inconnu.example/page', 'Témoign mentionné mais page inaccessible'),
          ),
          { status: 200, headers: { 'content-type': 'application/rss+xml' } },
        );
      }
      if (url.includes('trustpilot.com')) {
        return new Response('<html><head><title>Avis Témoign</title></head><body>Témoign</body></html>', {
          status: 403,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      if (url.includes('g2.com')) {
        return new Response('<html><head><title>Témoign reviews</title></head><body>Témoign 4.7 out of 5 from 320 reviews</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      if (url.includes('apps.apple.com')) {
        return new Response('<html><head><title>Témoign on the App Store</title></head><body>Témoign app</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      if (url.includes('inconnu.example')) {
        return new Response('<html><head><title>Inconnu</title></head><body>Rien</body></html>', {
          status: 500,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('<html><head><title>Inconnu</title></head><body>Rien</body></html>', {
        status: 500,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }) as typeof fetch;
    const report = await searchWebPresence({
      domain: 'mytemoign.com',
      brand: 'Témoign',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 30_000,
      fetchOpts: fetchOpts(transport) as never,
    });
    expect(report).not.toBeNull();
    if (!report) return;
    const trustpilot = report.hits.find((h) => h.platform === 'trustpilot');
    const g2 = report.hits.find((h) => h.platform === 'g2');
    const appstore = report.hits.find((h) => h.platform === 'appstore');
    expect(trustpilot?.httpStatus).toBe(403);
    expect(trustpilot?.confidence).toBe('medium'); // accès bloqué, identité confirmée par domaine + nom
    expect(g2?.confidence).toBe('high'); // page chargée, identité confirmée par le domaine
    expect(appstore?.platformLabel).toBe('App Store');
    expect(trustpilot?.checkedAt).toBe(FIXED_NOW.toISOString());
    expect(report.hits.every((h) => h.checkedAt && h.confidence)).toBe(true);
    expect(report.domainInfo?.status).toBe('ok');
    expect(report.domainInfo?.registeredAt?.slice(0, 10)).toBe('2019-03-14');
    expect(report.domainInfo?.ageYears).toBeGreaterThan(5);
    expect(report.absent).toBe(false);

    const emptyTransport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('bing.com/search')) {
        return new Response(rss(item('Témoign page introuvable', 'https://inconnu.example/page', 'Témoign mentionné dans un résultat')), {
          status: 200,
          headers: { 'content-type': 'application/rss+xml' },
        });
      }
      if (url.includes('rdap.org')) return new Response('nope', { status: 503 });
      // Page bloquée (403) : la présence est confirmée par le titre et l'URL, le contenu n'est pas lisible.
      return new Response('<html><head><title>Accès refusé</title></head><body>Accès refusé</body></html>', {
        status: 403,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }) as typeof fetch;
    const partial = await searchWebPresence({
      domain: 'mytemoign.com',
      brand: 'Témoign',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 30_000,
      fetchOpts: fetchOpts(emptyTransport) as never,
    });
    // Accès bloqué : la trace est gardée avec son statut et une confiance faible, jamais comptée comme absence de preuve.
    expect(partial?.hits).toHaveLength(1);
    expect(partial?.hits[0].httpStatus).toBe(403);
    expect(partial?.hits[0].confidence).toBe('low');
    expect(partial?.hits[0].checkedAt).toBe(FIXED_NOW.toISOString());
    expect(partial?.absent).toBe(false);
    expect(partial?.domainInfo?.status).toBe('indisponible');
    expect(partial?.domainInfo?.note).toMatch(/non vérifiée/);

    // Résultats sans rapport avec la marque : rien n'est retenu comme « non confirmé ».
    const noiseTransport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('bing.com/search')) {
        return new Response(rss(item('Facebook help', 'https://www.facebook.com/help', 'Page d’aide Facebook')), {
          status: 200,
          headers: { 'content-type': 'application/rss+xml' },
        });
      }
      if (url.includes('rdap.org')) return new Response('nope', { status: 503 });
      return new Response('<html><head><title>Facebook</title></head><body>Aide</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }) as typeof fetch;
    const noise = await searchWebPresence({
      domain: 'mytemoign.com',
      brand: 'Témoign',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 30_000,
      fetchOpts: fetchOpts(noiseTransport) as never,
    });
    expect(noise?.hits).toHaveLength(0);
    expect(noise?.unverified ?? []).toHaveLength(0);
    // Résultats hors sujet : recherche non concluante, jamais affirmée comme absence de preuve.
    expect(noise?.inconclusive).toBe(true);
    expect(noise?.absent).toBe(false);
    expect(noise?.summary).toContain('non concluante');
    expect(noise?.summary).not.toContain('Aucune trace publique');
  });

  it('met les recherches en cache pour ne pas refaire les mêmes requêtes', async () => {
    resetWebSearchCacheForTests();
    let bingCalls = 0;
    const transport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('rdap.org')) return new Response('nope', { status: 503 });
      if (url.includes('bing.com/search')) {
        bingCalls += 1;
        return new Response(rss(item('Témoign avis', 'https://www.trustpilot.com/review/mytemoign.com', 'Témoign TrustScore 4,6 sur 5')), {
          status: 200,
          headers: { 'content-type': 'application/rss+xml' },
        });
      }
      return new Response('<html><head><title>Avis Témoign</title></head><body>Témoign</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }) as typeof fetch;
    const params = {
      domain: 'cache-test.example',
      brand: 'Témoign',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 30_000,
      fetchOpts: fetchOpts(transport) as never,
      useCache: true,
    };
    const first = await searchWebPresence(params);
    const callsAfterFirst = bingCalls;
    const second = await searchWebPresence(params);
    expect(first?.hits.length).toBeGreaterThan(0);
    expect(second?.cached).toBe(true);
    expect(bingCalls).toBe(callsAfterFirst);
    resetWebSearchCacheForTests();
  });

  it('lit la date d’enregistrement RDAP et gère un registre indisponible', async () => {
    expect(parseRdapRegistration({ events: [{ eventAction: 'registration', eventDate: '2020-01-02T00:00:00Z' }] })).toEqual({ registeredAt: '2020-01-02T00:00:00Z' });
    const okTransport = (async () =>
      new Response(JSON.stringify({ events: [{ eventAction: 'registration', eventDate: '2021-06-01T00:00:00Z' }] }), {
        status: 200,
        headers: { 'content-type': 'application/rdap+json' },
      })) as typeof fetch;
    const info = await fetchDomainInfo({
      domain: 'exemple.fr',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 10_000,
      fetchOpts: fetchOpts(okTransport) as never,
    });
    expect(info.status).toBe('ok');
    expect(info.registeredAt?.slice(0, 10)).toBe('2021-06-01');
    const ko = await fetchDomainInfo({
      domain: 'exemple.fr',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 10_000,
      fetchOpts: fetchOpts((async () => new Response('blocked', { status: 403 })) as typeof fetch) as never,
    });
    expect(ko.status).toBe('indisponible');
  });

  it('recherche complémentaire IA : mêmes vérifications, dates et source', async () => {
    const transport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('bing.com/search')) {
        return new Response(
          rss(
            item('Témoign avis G2', 'https://www.g2.com/products/mytemoign/reviews', 'Témoign 4,8 sur 5, 120 avis') +
              item('Sans rapport', 'https://autre.example/x', 'Rien'),
          ),
          { status: 200, headers: { 'content-type': 'application/rss+xml' } },
        );
      }
      if (url.includes('autre.example')) {
        return new Response('<html><head><title>Sans rapport</title></head><body>Rien à voir</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('<html><head><title>Témoign G2 reviews</title></head><body>Témoign 4,8 sur 5, 120 avis</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }) as typeof fetch;
    const research = await researchWebQueries({
      domain: 'mytemoign.com',
      brand: 'Témoign',
      queries: ['"Témoign" G2 avis', '"Témoign" comparatif concurrents'],
      now: FIXED_NOW,
      deadlineAt: Date.now() + 20_000,
      fetchOpts: fetchOpts(transport) as never,
      useCache: false,
    });
    expect(research.hits).toHaveLength(1);
    expect(research.hits[0]).toMatchObject({ platform: 'g2', checkedAt: FIXED_NOW.toISOString(), verified: true });
    expect(research.hits[0].confidence).toBeDefined();
    expect(research.errors).toEqual([]);
  });

  it('plan de requêtes IA : exige la marque ou le domaine', () => {
    expect(
      validateJsonSchema({ queries: ['"Témoign" avis G2'] }, AI_QUERY_PLAN_SCHEMA).ok,
    ).toBe(true);
    const messages = buildQueryPlanMessages({
      brand: 'Témoign',
      domain: 'mytemoign.com',
      outcome: outcomeWithDigest(),
      existingQueries: ['"mytemoign.com" avis'],
      locale: 'fr',
    });
    expect(messages[1].content).toContain('Témoign');
    expect(messages[1].content).toContain('mytemoign.com');
  });

  it('intègre la recherche IA et les constats web sourcés sans toucher au score', async () => {
    const outcome = outcomeWithDigest();
    const webSearch: WebSearchReport = {
      searchedAt: FIXED_NOW.toISOString(),
      brand: 'Exemple SaaS',
      domain: 'exemple-saas.fr',
      queries: ['"exemple-saas.fr" avis'],
      hits: [],
      absent: true,
      summary: 'Aucune trace publique trouvée le 22/12/2026 après 1 recherches.',
      searchErrors: [],
    };
    outcome.webSearch = webSearch;
    const data = synthesisData(outcome);
    data.webInsights = [
      { text: 'Le web ne montre aucune trace vérifiée.', refs: [refOf(outcome)], sourceUrl: 'recherche-en-ligne', quote: 'Aucune trace publique trouvée le 22/12/2026' },
      { text: 'Une note inventée circule.', refs: [refOf(outcome)], sourceUrl: 'https://www.g2.com/products/exemple/reviews', quote: '4,9/5 avec 5 000 avis' },
    ] as never;
    const generate = (async (opts: { schema: JsonSchema; validate?: (d: unknown) => string[] }) => {
      if (opts.schema === AI_QUERY_PLAN_SCHEMA) {
        const plan = { queries: ['"Exemple SaaS" G2 avis'] };
        const errors = opts.validate?.(plan) ?? [];
        if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
        return { ok: true as const, data: plan, provider: { id: 'groq' as const, label: 'Groq', model: 'm' }, attempts: [], durationMs: 1 };
      }
      const errors = opts.validate?.(data) ?? [];
      if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
      return { ok: true as const, data, provider: { id: 'groq' as const, label: 'Groq', model: 'm' }, attempts: [], durationMs: 1 };
    }) as never;
    const transport = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('bing.com/search')) {
        return new Response(rss(item('Exemple SaaS G2', 'https://www.g2.com/products/exemple-saas/reviews', 'Exemple SaaS 4,7 sur 5')), {
          status: 200,
          headers: { 'content-type': 'application/rss+xml' },
        });
      }
      return new Response('<html><head><title>Exemple SaaS G2</title></head><body>Exemple SaaS 4,7 sur 5</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }) as typeof fetch;
    const analysis = await analyzeOutcomeWithAi(outcome, {
      generate,
      now: () => FIXED_NOW,
      skipPageReadings: true,
      webFetchOpts: fetchOpts(transport) as never,
    });
    expect(analysis.status).toBe('ok');
    if (analysis.status !== 'ok') return;
    expect(analysis.webResearch?.hits).toHaveLength(1);
    expect(analysis.webResearch?.hits[0].checkedAt).toBe(FIXED_NOW.toISOString());
    const sourced = analysis.webInsights?.find((w) => w.sourceUrl === 'recherche-en-ligne');
    expect(sourced?.checkedAt).toBe(FIXED_NOW.toISOString());
    const invented = analysis.webInsights?.find((w) => w.text.includes('note inventée'));
    expect(invented?.text).toMatch(/Not measured/i);
    expect(invented?.sourceUrl).toBe('');
    expect(outcome.score).toBe(EXAMPLE_OUTCOME.score);
  });
});
