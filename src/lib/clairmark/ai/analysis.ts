import type {
  AiActionItem,
  AiAnalysis,
  AiAnalysisOk,
  AiAnalysisRulesOnly,
  AiAngleFinding,
  AiAngleId,
  AiCitation,
  AiExtraProof,
  AiExtraProofKind,
  AiHomepageReading,
  AiPageReading,
  AiPageReadingFinding,
  AiPillarInsight,
  AiProofFinding,
  AiQualitativeAnalysis,
  AiStageLog,
  AiSynthesis,
  AiWebInsight,
  AiWebResearch,
  AuditOutcome,
  GridCriterion,
  SiteDigestPage,
  WebSearchConfidence,
} from '../domain';
import { gridForVersion } from '../grid-registry';
import { effortLabel } from '../scoring';
import { researchWebQueries } from '../engine/web-search';
import { activeProviders } from './providers';
import { generateJson, type GenerateJsonOptions, type GenerateJsonResult } from './router';
import type { JsonSchema } from './schema';
import type { Locale } from '@/i18n/config';

/**
 * Analyse IA du rapport Clairmark. L'IA ne note jamais : les algorithmes mesurent
 * les faits (pages, en-têtes, cookies, balises, dates, liens, temps de réponse)
 * et calculent le score /100. L'IA lit, comprend et écrit :
 * - lecture multi-angles sourcée (chaque constat cite page + citation exacte) ;
 * - lecture page par page des pages clés (accueil, tarifs, à propos, clients) ;
 * - preuves supplémentaires uniquement si vérifiables par citation exacte
 *   (aucun point ajouté au score) ;
 * - recherche web complémentaire (hors score), sources datées et classées ;
 * - toute constatation non sourcée est marquée « non mesuré » et ne rapporte
 *   aucun point. Toute citation absente du paquet de preuves est rejetée.
 */

const EFFORT_WEIGHT = { faible: 1, moyen: 2, eleve: 3 } as const;

export const AI_ANGLES: AiAngleId[] = [
  'promise_clarity',
  'message_coherence',
  'social_proof_quality',
  'people_company_credibility',
  'tone',
  'conversion_friction',
  'grid_gaps',
];

export const AI_EXTRA_PROOF_KINDS: AiExtraProofKind[] = [
  'testimonial',
  'case_study',
  'rating',
  'legal_mention',
  'guarantee',
  'certification',
  'press',
  'social_profile',
  'other',
];

const MAX_PAGE_READINGS = 4;
const MAX_AI_QUERIES = 3;

export interface LostCriterion {
  criterionId: string;
  label: string;
  pillarLabel: string;
  gain: number;
  effort: string;
  note: string;
  fixExample: string;
  order: number;
}

/** Critères réellement perdus, triés du plus rentable (points / effort) au moins rentable. */
export function rankLostCriteria(outcome: AuditOutcome): LostCriterion[] {
  const grid = gridForVersion(outcome.gridVersion);
  const byId = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const pillarLabel = new Map(grid.pillars.map((p) => [p.id, p.label]));
  const order = new Map(grid.criteria.map((c, index) => [c.id, index]));
  return grid.criteria
    .map((def) => {
      const result = byId.get(def.id);
      if (!result || result.state === 'non_verifiable') return null;
      const gain = Math.max(0, def.points - result.earned);
      if (gain <= 0) return null;
      return {
        criterionId: def.id,
        label: def.label,
        pillarLabel: pillarLabel.get(def.pillarId) ?? def.pillarId,
        gain,
        effort: effortLabel(def.effort),
        note: result.note,
        fixExample: def.fixExample,
        order: order.get(def.id) ?? 0,
        _ratio: gain / EFFORT_WEIGHT[def.effort],
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((a, b) => b._ratio - a._ratio || b.gain - a.gain || a.order - b.order)
    .map(({ _ratio, ...row }) => {
      void _ratio;
      return row;
    });
}

const statementSchema: JsonSchema = {
  type: 'object',
  properties: {
    text: { type: 'string', maxLength: 320 },
    refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
  },
  required: ['text'],
  additionalProperties: false,
};

const proofSchema: JsonSchema = {
  type: 'object',
  properties: {
    text: { type: 'string', minLength: 1, maxLength: 320 },
    refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
    sourceUrl: { type: 'string', maxLength: 300 },
    quote: { type: 'string', maxLength: 320 },
  },
  required: ['text', 'sourceUrl', 'quote'],
  additionalProperties: false,
};

const questionSchema: JsonSchema = {
  type: 'object',
  properties: {
    question: { type: 'string', minLength: 8, maxLength: 180 },
    text: { type: 'string', maxLength: 280 },
    refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
    sourceUrl: { type: 'string', maxLength: 300 },
    quote: { type: 'string', maxLength: 320 },
  },
  required: ['question', 'text', 'sourceUrl', 'quote'],
  additionalProperties: false,
};

const angleProofSchema: JsonSchema = {
  type: 'object',
  properties: {
    angle: { type: 'string', enum: AI_ANGLES },
    text: { type: 'string', minLength: 1, maxLength: 320 },
    refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
    sourceUrl: { type: 'string', maxLength: 300 },
    quote: { type: 'string', maxLength: 320 },
  },
  required: ['angle', 'text', 'refs', 'sourceUrl', 'quote'],
  additionalProperties: false,
};

export const AI_ANALYSIS_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    homepage: {
      type: 'object',
      properties: {
        promise: statementSchema,
        clarity10s: statementSchema,
        jargon: statementSchema,
        clichesIA: statementSchema,
        missingToBelieve: statementSchema,
      },
      required: ['promise', 'clarity10s', 'jargon', 'clichesIA', 'missingToBelieve'],
      additionalProperties: false,
    },
    summary: { type: 'array', items: statementSchema, minItems: 3, maxItems: 3 },
    actionPlan: {
      type: 'array',
      minItems: 0,
      maxItems: 4,
      items: {
        type: 'object',
        properties: {
          criterionId: { type: 'string', minLength: 1, maxLength: 80 },
          text: { type: 'string', minLength: 12, maxLength: 220 },
          refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 1, maxItems: 2 },
        },
        required: ['criterionId', 'text'],
        additionalProperties: false,
      },
    },
    qualitative: {
      type: 'object',
      properties: {
        belief: proofSchema,
        contradictions: { type: 'array', items: proofSchema, minItems: 0, maxItems: 2 },
        unansweredQuestions: { type: 'array', items: questionSchema, minItems: 1, maxItems: 3 },
        inconsistencies: { type: 'array', items: proofSchema, minItems: 0, maxItems: 2 },
        unprovenPromises: { type: 'array', items: proofSchema, minItems: 0, maxItems: 2 },
        decisionGaps: { type: 'array', items: proofSchema, minItems: 1, maxItems: 3 },
      },
      required: ['belief', 'contradictions', 'unansweredQuestions', 'inconsistencies', 'unprovenPromises', 'decisionGaps'],
      additionalProperties: false,
    },
    synthesis: {
      type: 'object',
      properties: {
        overview: statementSchema,
        strengths: { type: 'array', items: statementSchema, minItems: 2, maxItems: 4 },
        weaknesses: { type: 'array', items: statementSchema, minItems: 2, maxItems: 4 },
        costliest: { type: 'array', items: statementSchema, minItems: 1, maxItems: 3 },
      },
      required: ['overview', 'strengths', 'weaknesses', 'costliest'],
      additionalProperties: false,
    },
    angles: { type: 'array', items: angleProofSchema, minItems: 5, maxItems: 10 },
    pillarInsights: {
      type: 'array',
      minItems: 0,
      maxItems: 8,
      items: {
        type: 'object',
        properties: {
          pillarId: { type: 'string', minLength: 1, maxLength: 60 },
          text: { type: 'string', minLength: 1, maxLength: 320 },
          refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
          sourceUrl: { type: 'string', maxLength: 300 },
          quote: { type: 'string', maxLength: 320 },
        },
        required: ['pillarId', 'text', 'sourceUrl', 'quote'],
        additionalProperties: false,
      },
    },
    extraProofs: {
      type: 'array',
      minItems: 0,
      maxItems: 6,
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: AI_EXTRA_PROOF_KINDS },
          criterionId: { type: 'string', maxLength: 80 },
          text: { type: 'string', minLength: 1, maxLength: 320 },
          refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
          sourceUrl: { type: 'string', maxLength: 300 },
          quote: { type: 'string', maxLength: 320 },
        },
        required: ['kind', 'text', 'sourceUrl', 'quote'],
        additionalProperties: false,
      },
    },
    webInsights: { type: 'array', items: proofSchema, minItems: 0, maxItems: 4 },
  },
  required: ['homepage', 'summary', 'actionPlan', 'qualitative', 'synthesis', 'angles', 'pillarInsights', 'extraProofs', 'webInsights'],
  additionalProperties: false,
};

export const AI_PAGE_READING_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    pageUrl: { type: 'string', maxLength: 300 },
    findings: {
      type: 'array',
      minItems: 1,
      maxItems: 6,
      items: {
        type: 'object',
        properties: {
          angle: { type: 'string', enum: AI_ANGLES },
          text: { type: 'string', minLength: 1, maxLength: 300 },
          refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
          quote: { type: 'string', minLength: 8, maxLength: 300 },
          severity: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['angle', 'text', 'refs', 'quote', 'severity'],
        additionalProperties: false,
      },
    },
    missing: { type: 'array', items: { type: 'string', maxLength: 240 }, minItems: 0, maxItems: 4 },
  },
  required: ['pageUrl', 'findings', 'missing'],
  additionalProperties: false,
};

export const AI_QUERY_PLAN_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    queries: {
      type: 'array',
      minItems: 1,
      maxItems: 4,
      items: { type: 'string', minLength: 6, maxLength: 140 },
    },
  },
  required: ['queries'],
  additionalProperties: false,
};

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

interface ProofCorpus {
  byUrl: Map<string, string>;
  homeUrl: string;
  homeCorpus: string;
  global: string;
  /** Sources autorisées pour les constats web (pages trouvées en ligne + marqueurs). */
  webSources: Set<string>;
  /** Textes des sources web uniquement (URL -> titre + extrait). */
  webByUrl: Map<string, string>;
  /** Toutes les URL (pages du site + web) reconnues comme source. */
  allSources: Set<string>;
}

function normalizeQuote(input: string): string {
  return input
    .replace(/[«»“”„‟"]/g, ' ')
    .replace(/[’‘]/g, "'")
    .replace(/[ \t\u00a0\u202f]+/g, ' ')
    .replace(/^[\s.…]+|[\s.…]+$/g, '')
    .toLowerCase()
    .trim();
}

function normalizeUrlKey(input: string): string {
  try {
    const u = new URL(input);
    u.hash = '';
    u.search = '';
    return `${u.protocol}//${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch {
    return input.trim().replace(/\/+$/, '').toLowerCase();
  }
}

function corpusKey(sourceUrl: string): string {
  const trimmed = sourceUrl.trim();
  if (trimmed === 'recherche-en-ligne' || trimmed === 'recherche-ia') return trimmed;
  return normalizeUrlKey(trimmed);
}

/** Corpus textuel vérifiable par URL : pages analysées, extraits de preuves du moteur, résultats web. */
function buildProofCorpus(outcome: AuditOutcome, webResearch?: AiWebResearch): ProofCorpus {
  const parts = new Map<string, string[]>();
  const webParts = new Map<string, string[]>();
  const add = (url: string, text: string, web = false): void => {
    if (!url || !text.trim()) return;
    const key = corpusKey(url);
    const list = parts.get(key) ?? [];
    list.push(text);
    parts.set(key, list);
    if (web) {
      const wlist = webParts.get(key) ?? [];
      wlist.push(text);
      webParts.set(key, wlist);
    }
  };
  if (outcome.digest) {
    for (const page of outcome.digest.pages) {
      add(page.url, page.text);
      for (const ex of page.excerpts) add(page.url, ex);
    }
  }
  for (const page of outcome.pages) add(page.url, page.title);
  for (const criterion of outcome.criteria) {
    for (const e of criterion.evidence) {
      if (e.extract) add(e.sourceUrl, e.extract);
    }
  }
  const web = outcome.webSearch;
  if (web) {
    add('recherche-en-ligne', `${web.summary} ${web.queries.join(' ')}`, true);
    if (web.domainInfo) {
      add(web.domainInfo.sourceUrl, web.domainInfo.note, true);
      add('recherche-en-ligne', `${web.domainInfo.note} ${web.domainInfo.sourceUrl}`, true);
    }
    for (const hit of web.hits) {
      add(hit.url, `${hit.title} ${hit.snippet}`, true);
      add('recherche-en-ligne', `${hit.title} ${hit.snippet} ${hit.url}`, true);
    }
  }
  if (webResearch) {
    add('recherche-ia', `${webResearch.queries.join(' ')} ${webResearch.errors.join(' ')}`, true);
    for (const hit of webResearch.hits) {
      add(hit.url, `${hit.title} ${hit.snippet}`, true);
      add('recherche-ia', `${hit.title} ${hit.snippet} ${hit.url}`, true);
    }
  }
  const byUrl = new Map<string, string>();
  const all: string[] = [];
  for (const [url, chunks] of parts) {
    const joined = normalizeQuote(chunks.join(' \n '));
    byUrl.set(url, joined);
    all.push(joined);
  }
  const webByUrl = new Map<string, string>();
  for (const [url, chunks] of webParts) webByUrl.set(url, normalizeQuote(chunks.join(' \n ')));
  const homeUrl = outcome.digest?.pages[0]?.url ?? outcome.pages[0]?.url ?? '';
  const homeKey = homeUrl ? corpusKey(homeUrl) : '';
  const webSources = new Set<string>(webByUrl.keys());
  const allSources = new Set<string>(byUrl.keys());
  return {
    byUrl,
    homeUrl,
    homeCorpus: homeKey ? byUrl.get(homeKey) ?? '' : '',
    global: all.join(' \n '),
    webSources,
    webByUrl,
    allSources,
  };
}

interface AnalysisExtras {
  pageReadings?: AiPageReading[];
  webResearch?: AiWebResearch;
}

function buildEvidencePacket(outcome: AuditOutcome, lost: LostCriterion[], level: number, extras?: AnalysisExtras): string {
  const grid = gridForVersion(outcome.gridVersion);
  const byId = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const noteMax = level === 0 ? 85 : level === 1 ? 60 : level === 2 ? 45 : 35;
  const extractMax = level === 0 ? 75 : level === 1 ? 40 : 0;
  const labelMax = level === 0 ? 32 : level === 1 ? 24 : 0;
  const criteria = grid.criteria.map((def) => {
    const result = byId.get(def.id);
    if (!result) return null;
    const firstEvidence = result.evidence.find((e) => e.type !== 'capture' && e.extract.trim());
    const extrait = extractMax > 0 && firstEvidence ? clip(firstEvidence.extract, extractMax) : undefined;
    return {
      id: def.id,
      ...(labelMax > 0 ? { label: clip(def.label, labelMax) } : {}),
      pts: def.points,
      earned: result.earned,
      state: result.state,
      note: clip(result.note, noteMax),
      ...(extrait ? { extrait, ...(firstEvidence ? { source_url: firstEvidence.sourceUrl } : {}) } : {}),
    };
  });
  const excerptCount = level === 0 ? 2 : 1;
  const digestPages = outcome.digest?.pages ?? [];
  const pages = digestPages.length
    ? digestPages.map((page) => ({
        url: page.url,
        role: page.role,
        ...(excerptCount > 0 ? { extraits: page.excerpts.slice(0, excerptCount) } : {}),
      }))
    : outcome.pages.map((page) => ({ url: page.url, role: page.role }));
  const web = outcome.webSearch;
  const webBlock = web
    ? {
        date: web.searchedAt.slice(0, 10),
        resume: clip(web.summary, level <= 1 ? 220 : 140),
        requetes: level === 0 ? web.queries : undefined,
        ...(web.domainInfo ? { domaine: clip(web.domainInfo.note, 140) } : {}),
        ...(web.hits.length > 0 && level <= 1
          ? {
              traces: web.hits.slice(0, level === 0 ? 3 : 2).map((h) => ({
                url: h.url,
                plateforme: h.platformLabel,
                statut_http: h.httpStatus,
                identite: h.matchedBy,
                confiance: h.confidence,
                date: h.checkedAt.slice(0, 10),
                titre: clip(h.title, 70),
                ...(level === 0 ? { extrait: clip(h.snippet, 180) } : {}),
                ...(h.rating ? { note: h.rating } : {}),
              })),
            }
          : {}),
        ...(level === 0 && web.searchErrors.length > 0 ? { erreurs: web.searchErrors.slice(0, 2).map((e) => clip(e, 120)) } : {}),
      }
    : undefined;
  const readings = extras?.pageReadings;
  const readingBlock =
    readings && readings.length > 0 && level <= 1
      ? readings.map((r) => ({
          url: r.url,
          role: r.role,
          constats: r.findings.slice(0, level === 0 ? 4 : 2).map((f) => ({
            angle: f.angle,
            texte: clip(f.text, level === 0 ? 110 : 70),
            citation: clip(f.quote, level === 0 ? 100 : 55),
            refs: f.refs.slice(0, 2),
            importance: f.severity,
          })),
          manques: r.missing.slice(0, level === 0 ? 2 : 1).map((m) => clip(m, 70)),
        }))
      : undefined;
  const research = extras?.webResearch;
  const researchBlock =
    research && level <= 1
      ? {
          date: research.searchedAt.slice(0, 10),
          requetes: research.queries,
          traces: research.hits.slice(0, level === 0 ? 4 : 2).map((h) => ({
            url: h.url,
            plateforme: h.platformLabel,
            statut_http: h.httpStatus,
            confiance: h.confidence,
            date: h.checkedAt.slice(0, 10),
            titre: clip(h.title, 70),
            extrait: clip(h.snippet, level === 0 ? 160 : 80),
            ...(h.rating ? { note: h.rating } : {}),
          })),
          erreurs: research.errors.slice(0, 2).map((e) => clip(e, 120)),
        }
      : undefined;
  return JSON.stringify({
    domaine: outcome.pages[0]?.url ? new URL(outcome.pages[0].url).hostname : undefined,
    score_moteur: `${outcome.score}/100`,
    pages,
    ...(webBlock ? { recherche_en_ligne: webBlock } : {}),
    ...(researchBlock ? { recherche_ia: researchBlock } : {}),
    ...(readingBlock ? { lecture_pages: readingBlock } : {}),
    criteres: criteria.filter(Boolean),
    criteres_perdus: lost.slice(0, 8).map((l) => ({ id: l.criterionId, gain: l.gain })),
  });
}

export function buildAnalysisMessages(outcome: AuditOutcome, lost: LostCriterion[], locale: Locale = 'en', extras?: AnalysisExtras) {
  const languageName = locale === 'he' ? 'Hebrew' : locale === 'en' ? 'English' : 'French';
  const styleGuide = locale === 'he'
    ? 'Hebrew simple, phrases courtes, ton direct.'
    : locale === 'en'
      ? 'Plain English, short sentences, direct tone.'
      : 'Français simple, phrases courtes, ton direct.';
  const lostIds = lost.slice(0, 8).map((l) => l.criterionId);
  const grid = gridForVersion(outcome.gridVersion);
  const pillarIds = grid.pillars.map((p) => p.id);
  const buildUser = (p: string): string => {
    const lines = [
      `Renvoie UNIQUEMENT cet objet JSON valide (sans texte ni Markdown), en ${languageName}, phrases courtes :`,
      '{"homepage":{"promise":{"text":"","refs":["id"]},"clarity10s":{"text":"","refs":["id"]},"jargon":{"text":"","refs":["id"]},"clichesIA":{"text":"","refs":["id"]},"missingToBelieve":{"text":"","refs":["id"]}},',
      '"summary":[{"text":"","refs":["id"]},{"text":"","refs":["id"]},{"text":"","refs":["id"]}],',
      '"actionPlan":[{"criterionId":"id","text":"","refs":["id"]}],',
      '"synthesis":{"overview":{"text":"","refs":["id"]},"strengths":[{"text":"","refs":["id"]}],"weaknesses":[{"text":"","refs":["id"]}],"costliest":[{"text":"","refs":["id"]}]},',
      '"angles":[{"angle":"promise_clarity","text":"","refs":["id"],"sourceUrl":"","quote":""}],',
      '"pillarInsights":[{"pillarId":"id","text":"","refs":["id"],"sourceUrl":"","quote":""}],',
      '"extraProofs":[{"kind":"testimonial","criterionId":"id","text":"","sourceUrl":"","quote":""}],',
      '"webInsights":[{"text":"","refs":["id"],"sourceUrl":"","quote":""}],',
      '"qualitative":{"belief":{"text":"","refs":["id"],"sourceUrl":"","quote":""},',
      '"contradictions":[{"text":"","refs":["id"],"sourceUrl":"","quote":""}],',
      '"unansweredQuestions":[{"question":"","text":"","refs":["id"],"sourceUrl":"","quote":""}],',
      '"inconsistencies":[{"text":"","refs":["id"],"sourceUrl":"","quote":""}],',
      '"unprovenPromises":[{"text":"","refs":["id"],"sourceUrl":"","quote":""}],',
      '"decisionGaps":[{"text":"","refs":["id"],"sourceUrl":"","quote":""}]}}',
      '',
      'Règles :',
      '- Ne note jamais, ne change jamais score_moteur. Chaque refs = ids présents dans criteres. Critère non_verifiable => écris « non mesuré ».',
      '- homepage : promesse, compréhension en 10 s, jargon observé, clichés IA observés, ce qui manque pour croire.',
      '- summary : exactement 3 phrases. actionPlan : au plus 4 critères perdus les plus rentables (criteres_perdus), même id dans criterionId et refs ; les autres actions sont complétées par les règles.',
      '- synthesis : vue d’ensemble (1 à 2 phrases), 2 à 4 points forts, 2 à 4 points faibles, 1 à 3 postes qui coûtent le plus de points (criteres_perdus). Chaque phrase cite ses refs.',
      '- angles : 5 à 10 constats multi-angles. angle parmi : ' + AI_ANGLES.join(', ') + '. Couvre la clarté de la promesse, la cohérence du discours, la pertinence et la qualité des preuves sociales montrées, la crédibilité des personnes et de l’entreprise, le ton, la friction du parcours de conversion, ce qui manque par rapport à la grille. Chaque constat cite sourceUrl (page exacte ou recherche-en-ligne / recherche-ia) et quote copiée mot pour mot.',
      '- pillarInsights : 0 à 8, un par pilier utile (pillarId parmi : ' + pillarIds.join(', ') + '), avec sourceUrl et quote exacte.',
      '- extraProofs : 0 à 6 preuves supplémentaires oubliées par la grille (témoignage ignoré, étude de cas, note moyenne, mention légale manquante, garantie, certification, presse, profil social). kind parmi : ' + AI_EXTRA_PROOF_KINDS.join(', ') + '. Chaque preuve cite sourceUrl et quote exacte. Liste vide si aucune. Ces preuves n’ajoutent aucun point au score.',
      '- webInsights : 0 à 4 constats sur ce que dit le web sur cette entreprise. sourceUrl = une URL de trace fournie (ou recherche-en-ligne / recherche-ia), quote exacte du titre ou de l’extrait fourni. Si rien, liste vide.',
      '- qualitative.belief : ce que l’acheteur croit en lisant l’accueil (sourceUrl = accueil, quote exacte).',
      '- contradictions : 0 à 2 faits d’une autre page qui contredisent cette croyance.',
      '- unansweredQuestions : 1 à 3 questions décisives sans réponse (prix, engagement, résiliation, données, qui est derrière, si ça ne marche pas).',
      '- inconsistencies : 0 à 2 incohérences entre pages (prix, promesses, dates, engagements). Liste vide si aucune.',
      '- unprovenPromises : 0 à 2 promesses non prouvées (« n°1 », « +200 % », « des milliers de clients »). Liste vide si aucune.',
      '- decisionGaps : 1 à 3 manques pour décider d’acheter, du plus au moins bloquant. Rien de cosmétique ni de générique.',
      '- PREUVE : chaque fait (sauf « Non mesuré ») exige sourceUrl exacte d’une page/trace fournie ET quote copiée mot pour mot d’un extrait de cette source. Sinon écris « Non mesuré : ... » avec quote "" (la source vide est acceptée). N’invente rien. Aucune constatation non sourcée ne rapporte de point.',
      '- Chaque objet de qualitative doit contenir TOUS les champs : text, refs, sourceUrl, quote (et question pour unansweredQuestions). Ne les omets jamais.',
      '- Ne dis jamais qu’une information manque (prix, engagement, résiliation) si elle figure dans les critères, les extraits ou la lecture_pages fournis : vérifie-les avant d’écrire « non précisé ».',
      '',
      `Critères perdus (ordre) : ${lostIds.join(', ') || 'aucun'}`,
      'PAQUET :',
      p,
    ];
    return lines.join('\n');
  };
  let packet = buildEvidencePacket(outcome, lost, 0, extras);
  for (let level = 1; level <= 3; level += 1) {
    if (buildUser(packet).length <= 11_500) break;
    packet = buildEvidencePacket(outcome, lost, level, extras);
  }
  const system = [
    'Relecteur qualitatif Clairmark. Tu ne notes pas et ne modifies jamais le score : les algorithmes mesurent, toi tu lis, comprends et écris.',
    'Tu ne commentes que les faits mesurés dans le paquet. Chaque phrase factuelle cite un criterionId dans refs.',
    'Qualité : chaque fait cite une page (sourceUrl) et une citation exacte (quote) copiée du paquet, sinon « Non mesuré ». Aucune invention, aucun chiffre, nom ou date absent.',
    'Aucun constat cosmétique ou générique : uniquement ce qui change la décision d’acheter. Listes vides si aucune preuve.',
    styleGuide,
  ].join(' ');
  return [
    { role: 'system' as const, content: system },
    { role: 'user' as const, content: buildUser(packet) },
  ];
}

interface RawStatement {
  text: string;
  refs: string[];
}

interface RawProof extends RawStatement {
  sourceUrl: string;
  quote: string;
}

interface RawQuestion extends RawProof {
  question: string;
}

interface RawQualitative {
  belief: RawProof;
  contradictions: RawProof[];
  unansweredQuestions: RawQuestion[];
  inconsistencies: RawProof[];
  unprovenPromises: RawProof[];
  decisionGaps: RawProof[];
}

interface RawSynthesis {
  overview: RawStatement;
  strengths: RawStatement[];
  weaknesses: RawStatement[];
  costliest: RawStatement[];
}

interface RawAngleProof extends RawProof {
  angle: string;
}

interface RawPillarInsight extends RawProof {
  pillarId: string;
}

interface RawExtraProof extends RawProof {
  kind: string;
  criterionId?: string;
}

interface RawAiAnalysis {
  homepage: {
    promise: RawStatement;
    clarity10s: RawStatement;
    jargon: RawStatement;
    clichesIA: RawStatement;
    missingToBelieve: RawStatement;
  };
  summary: RawStatement[];
  actionPlan: Array<{ criterionId: string; text: string; refs: string[] }>;
  qualitative: RawQualitative;
  synthesis?: RawSynthesis;
  angles?: RawAngleProof[];
  pillarInsights?: RawPillarInsight[];
  extraProofs?: RawExtraProof[];
  webInsights?: RawProof[];
  /** Compteur interne (non exposé) : constats sans citation vérifiée écartés ou marqués non mesurés. */
  __dropped?: number;
}

const NON_VERIFIABLE_PATTERN = /non mesur|non vérif|non verif|indisponible|non mesurable|pas de preuve|aucune preuve|not measured|not verified|לא נמדד/i;

function canonicalRef(ref: string, known: Map<string, GridCriterion>): string {
  const trimmed = ref.trim().replace(/[.,;:]+$/, '');
  if (known.has(trimmed)) return trimmed;
  const duplicated = trimmed.match(/^([a-z0-9-]+)\.\1\.(.+)$/i);
  if (duplicated) {
    const candidate = `${duplicated[1]}.${duplicated[2]}`;
    if (known.has(candidate)) return candidate;
  }
  return trimmed;
}

function canonicalizeRefs(raw: RawAiAnalysis, criteriaById: Map<string, GridCriterion>): void {
  const defaultRef = criteriaById.has('ed.coherence-promesse-offre')
    ? 'ed.coherence-promesse-offre'
    : Array.from(criteriaById.keys())[0] ?? '';
  const fixStatement = (statement: RawStatement | undefined, fillDefault = true): void => {
    if (!statement || typeof statement !== 'object') return;
    const isPageNoise = (ref: string): boolean =>
      /^https?:\/\//i.test(ref) || /^(accueil|home|id|cgu|cgv|tarifs|mentions-legales|confidentialite|cookies|preuves|contact)$/i.test(ref);
    const refs = Array.isArray(statement.refs) ? statement.refs.map((ref) => String(ref).trim()).filter((ref) => !isPageNoise(ref)) : [];
    // Une référence fournie mais inconnue reste telle quelle : le validateur la rejette (aucune invention tolérée).
    // Seuls les noms de page ou URL recopiés par erreur par le modèle sont retirés.
    statement.refs = [...new Set(refs.map((ref) => canonicalRef(ref, criteriaById)))];
    if (fillDefault && statement.refs.length === 0 && defaultRef) statement.refs = [defaultRef];
  };
  const fixOptionalRefs = (item: RawProof | undefined): void => {
    if (!item || typeof item !== 'object') return;
    item.refs = Array.isArray(item.refs)
      ? [...new Set(item.refs.map((r) => canonicalRef(String(r), criteriaById)).filter((r) => criteriaById.has(r)))]
      : [];
    if (typeof item.sourceUrl !== 'string') item.sourceUrl = '';
    if (typeof item.quote !== 'string') item.quote = '';
  };
  fixStatement(raw.homepage.promise);
  fixStatement(raw.homepage.clarity10s);
  fixStatement(raw.homepage.jargon);
  fixStatement(raw.homepage.clichesIA);
  fixStatement(raw.homepage.missingToBelieve);
  raw.summary.forEach((s) => fixStatement(s));
  for (const item of raw.actionPlan) {
    item.criterionId = canonicalRef(item.criterionId, criteriaById);
    fixStatement(item, false);
  }
  if (raw.qualitative) {
    const fixProof = (item: RawProof, isQuestion = false): void => {
      if (!item || typeof item !== 'object') return;
      // Les refs d’une preuve qualitative sont indicatives : on retire une ref inconnue au lieu de rejeter toute l’analyse.
      const validRefs = Array.isArray(item.refs)
        ? [...new Set(item.refs.map((r) => canonicalRef(String(r), criteriaById)).filter((r) => criteriaById.has(r)))]
        : [];
      item.refs = validRefs;
      fixStatement(item, false);
      if (typeof item.sourceUrl !== 'string') item.sourceUrl = '';
      if (typeof item.quote !== 'string') item.quote = '';
      if (typeof item.text === 'string' && NON_VERIFIABLE_PATTERN.test(item.text)) {
        // Un constat « Non mesuré » n’a pas de citation : on vide toute preuve partielle laissée par le modèle.
        item.sourceUrl = '';
        item.quote = '';
      } else if (!(item.sourceUrl.trim() && item.quote.trim())) {
        item.text = `Non mesuré : ${(item.text ?? '').trim() || 'aucune preuve citeable dans les pages analysées.'}`;
        item.sourceUrl = '';
        item.quote = '';
      }
      if (isQuestion && typeof (item as RawQuestion).question !== 'string') (item as RawQuestion).question = '';
    };
    fixProof(raw.qualitative.belief);
    for (const item of Array.isArray(raw.qualitative.contradictions) ? raw.qualitative.contradictions : []) fixProof(item);
    for (const item of Array.isArray(raw.qualitative.unansweredQuestions) ? raw.qualitative.unansweredQuestions : []) fixProof(item, true);
    for (const item of Array.isArray(raw.qualitative.inconsistencies) ? raw.qualitative.inconsistencies : []) fixProof(item);
    for (const item of Array.isArray(raw.qualitative.unprovenPromises) ? raw.qualitative.unprovenPromises : []) fixProof(item);
    for (const item of Array.isArray(raw.qualitative.decisionGaps) ? raw.qualitative.decisionGaps : []) fixProof(item);
  }
  if (raw.synthesis && typeof raw.synthesis === 'object') {
    fixStatement(raw.synthesis.overview);
    for (const list of [raw.synthesis.strengths, raw.synthesis.weaknesses, raw.synthesis.costliest]) {
      if (Array.isArray(list)) list.forEach((s) => fixStatement(s));
    }
  }
  if (Array.isArray(raw.angles)) {
    for (const item of raw.angles) {
      fixOptionalRefs(item);
      if (item && typeof item === 'string') continue;
    }
  }
  if (Array.isArray(raw.pillarInsights)) {
    for (const item of raw.pillarInsights) fixOptionalRefs(item);
  }
  if (Array.isArray(raw.extraProofs)) {
    for (const item of raw.extraProofs) fixOptionalRefs(item);
  }
  if (Array.isArray(raw.webInsights)) {
    for (const item of raw.webInsights) fixOptionalRefs(item);
  }
}

/** Vérifie qu'une preuve (source + citation) existe mot pour mot dans le corpus fourni. */
function verifyProof(
  proof: { sourceUrl?: string; quote?: string },
  corpus: ProofCorpus,
  opts: { webOnly?: boolean } = {},
): { ok: boolean; reason?: string } {
  const sourceUrl = (proof.sourceUrl ?? '').trim();
  const quote = (proof.quote ?? '').trim();
  if (!sourceUrl || !quote) return { ok: false, reason: 'sourceUrl et quote sont obligatoires' };
  if (quote.length < 8) return { ok: false, reason: 'citation trop courte pour être vérifiable' };
  const key = corpusKey(sourceUrl);
  const allowedSet = opts.webOnly ? corpus.webSources : corpus.allSources;
  if (!allowedSet.has(key)) {
    return { ok: false, reason: `sourceUrl "${clip(sourceUrl, 60)}" absente des preuves fournies` };
  }
  const normalizedQuote = normalizeQuote(quote);
  if (normalizedQuote.length < 8) return { ok: false, reason: 'citation vide après normalisation' };
  const sourceCorpus = opts.webOnly ? corpus.webByUrl.get(key) ?? '' : corpus.byUrl.get(key) ?? '';
  const foundExact = sourceCorpus.includes(normalizedQuote);
  // Tolérance : citation présente dans une autre preuve du paquet (ex. extrait de critère recopié avec la bonne source).
  const foundElsewhere = !foundExact && corpus.global.includes(normalizedQuote);
  if (opts.webOnly ? !foundExact : !foundExact && !foundElsewhere) {
    return { ok: false, reason: `citation introuvable dans les preuves de cette page (« ${clip(quote, 80)} »)` };
  }
  return { ok: true };
}

function validateSemantics(raw: RawAiAnalysis, outcome: AuditOutcome, lost: LostCriterion[], webResearch?: AiWebResearch, locale: Locale = 'en'): string[] {
  const errors: string[] = [];
  const grid = gridForVersion(outcome.gridVersion);
  const criteriaById = new Map<string, GridCriterion>(grid.criteria.map((c) => [c.id, c]));
  const resultsById = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const lostIds = new Set(lost.map((l) => l.criterionId));
  const pillarIds = new Set<string>(grid.pillars.map((p) => String(p.id)));
  const corpus = buildProofCorpus(outcome, webResearch);
  const fallbackText = locale === 'he'
    ? 'לא נמדד: אין ציטוט מדויק בבסיס הראיות.'
    : locale === 'en'
      ? 'Not measured: no exact quote in the evidence packet.'
      : 'Non mesuré : aucune citation exacte dans le paquet de preuves.';
  let dropped = 0;

  const checkScoreText = (text: string, where: string): void => {
    const scoreMatches = [...text.matchAll(/(\d{1,3})\s*\/\s*100/g)];
    for (const match of scoreMatches) {
      if (Number(match[1]) !== outcome.score) {
        errors.push(`${where} : score "${match[0]}" différent du score moteur ${outcome.score}/100`);
      }
    }
  };
  const checkStatement = (statement: RawStatement, where: string): void => {
    if (!Array.isArray(statement.refs) || statement.refs.length === 0) {
      errors.push(`${where} : au moins un critère de rattachement est obligatoire`);
      return;
    }
    for (const ref of statement.refs) {
      const def = criteriaById.get(ref);
      const result = resultsById.get(ref);
      if (!def || !result) {
        errors.push(`${where} : référence inconnue "${ref}"`);
        continue;
      }
      if (result.state === 'non_verifiable' && !NON_VERIFIABLE_PATTERN.test(statement.text)) {
        errors.push(`${where} : le critère "${ref}" n’est pas mesuré, le texte doit dire « non mesuré »`);
      }
    }
    checkScoreText(statement.text, where);
  };
  const checkProof = (proof: RawProof, where: string): void => {
    if (Array.isArray(proof.refs) && proof.refs.length > 0) checkStatement(proof, where);
    else checkScoreText(proof.text ?? '', where);
    const sourceUrl = (proof.sourceUrl ?? '').trim();
    const quote = (proof.quote ?? '').trim();
    if (!sourceUrl && !quote) {
      if (!NON_VERIFIABLE_PATTERN.test(proof.text)) {
        errors.push(`${where} : sourceUrl et quote sont obligatoires (ou écrire « Non mesuré »)`);
      }
      return;
    }
    if (!sourceUrl || !quote) {
      errors.push(`${where} : sourceUrl et quote doivent être fournis ensemble`);
      return;
    }
    const verdict = verifyProof(proof, corpus);
    if (!verdict.ok) errors.push(`${where} : ${verdict.reason}`);
  };
  /** Constat optionnel : s'il n'est pas vérifiable, il est marqué « Non mesuré » (aucun point), jamais rejeté. */
  const downgrade = (item: RawProof, where: string, opts: { webOnly?: boolean } = {}): boolean => {
    if (!item || typeof item !== 'object') return false;
    checkScoreText(item.text ?? '', where);
    if (NON_VERIFIABLE_PATTERN.test(item.text ?? '')) {
      item.sourceUrl = '';
      item.quote = '';
      return false;
    }
    const verdict = verifyProof(item, corpus, opts);
    if (!verdict.ok) {
      item.text = `${fallbackText} ${(item.text ?? '').trim()}`.slice(0, 340);
      item.sourceUrl = '';
      item.quote = '';
      dropped += 1;
      return false;
    }
    // Un critère non mesuré ne peut pas porter une conclusion ferme.
    if (Array.isArray(item.refs)) {
      const hasUnmeasured = item.refs.some((ref) => resultsById.get(ref)?.state === 'non_verifiable');
      if (hasUnmeasured && !NON_VERIFIABLE_PATTERN.test(item.text)) {
        item.text = `${fallbackText} ${(item.text ?? '').trim()}`.slice(0, 340);
        item.sourceUrl = '';
        item.quote = '';
        dropped += 1;
        return false;
      }
    }
    return true;
  };

  checkStatement(raw.homepage.promise, 'homepage.promise');
  checkStatement(raw.homepage.clarity10s, 'homepage.clarity10s');
  checkStatement(raw.homepage.jargon, 'homepage.jargon');
  checkStatement(raw.homepage.clichesIA, 'homepage.clichesIA');
  checkStatement(raw.homepage.missingToBelieve, 'homepage.missingToBelieve');
  if (raw.summary.length !== 3) errors.push('summary : exactement 3 phrases attendues');
  raw.summary.forEach((s, i) => checkStatement(s, `summary[${i}]`));
  raw.actionPlan.forEach((item) => {
    // Un id inventé ou non perdu est ignoré : le plan est complété par les règles du moteur.
    if (!lostIds.has(item.criterionId)) return;
    if (!Array.isArray(item.refs)) item.refs = [];
    if (!item.refs.includes(item.criterionId)) item.refs.push(item.criterionId);
    checkStatement({ text: item.text, refs: item.refs }, `actionPlan[${item.criterionId}]`);
  });

  if (!raw.qualitative || typeof raw.qualitative !== 'object') {
    errors.push('qualitative : objet obligatoire');
  } else {
    const q = raw.qualitative;
    if (corpus.homeUrl && q.belief.sourceUrl && normalizeUrlKey(q.belief.sourceUrl) !== normalizeUrlKey(corpus.homeUrl) && q.belief.quote) {
      // Si la citation existe mot pour mot sur l’accueil, on rattache la croyance à l’accueil (seule la source est corrigée).
      const homeCorpus = corpus.byUrl.get(corpusKey(corpus.homeUrl)) ?? '';
      const quoteNorm = normalizeQuote(q.belief.quote);
      if (quoteNorm.length >= 8 && homeCorpus.includes(quoteNorm)) q.belief.sourceUrl = corpus.homeUrl;
    }
    checkProof(q.belief, 'qualitative.belief');
    if (corpus.homeUrl && q.belief.sourceUrl && normalizeUrlKey(q.belief.sourceUrl) !== normalizeUrlKey(corpus.homeUrl)) {
      errors.push('qualitative.belief : sourceUrl doit être la page d’accueil');
    }
    if (outcome.digest && outcome.digest.pages.length > 0 && (!q.belief.sourceUrl?.trim() || !q.belief.quote?.trim())) {
      errors.push('qualitative.belief : une citation exacte de l’accueil est obligatoire');
    }
    const checkList = (list: RawProof[] | undefined, name: string, max: number, min = 0): void => {
      if (!Array.isArray(list)) {
        errors.push(`qualitative.${name} : tableau obligatoire`);
        return;
      }
      if (list.length < min || list.length > max) {
        errors.push(`qualitative.${name} : ${min} à ${max} éléments attendus`);
      }
      list.forEach((item, i) => {
        const where = `qualitative.${name}[${i}]`;
        if (!item || typeof item !== 'object') {
          errors.push(`${where} : objet attendu`);
          return;
        }
        if (name === 'unansweredQuestions') {
          const question = (item as RawQuestion).question?.trim() ?? '';
          if (question.length < 8) errors.push(`${where} : question obligatoire`);
          if (!(item.text ?? '').trim()) item.text = 'Non mesuré : aucune réponse trouvée dans les pages analysées.';
        }
        checkProof(item, where);
      });
    };
    checkList(q.contradictions, 'contradictions', 2);
    checkList(q.unansweredQuestions as RawProof[], 'unansweredQuestions', 3, 1);
    checkList(q.inconsistencies, 'inconsistencies', 2);
    checkList(q.unprovenPromises, 'unprovenPromises', 2);
    checkList(q.decisionGaps, 'decisionGaps', 3, 1);
  }

  // Synthèse rédigée (optionnelle pour les anciens appels / tests).
  if (raw.synthesis && typeof raw.synthesis === 'object') {
    if (!raw.synthesis.overview || typeof raw.synthesis.overview !== 'object') errors.push('synthesis.overview : objet obligatoire');
    else checkStatement(raw.synthesis.overview, 'synthesis.overview');
    for (const [name, list] of [
      ['strengths', raw.synthesis.strengths],
      ['weaknesses', raw.synthesis.weaknesses],
      ['costliest', raw.synthesis.costliest],
    ] as const) {
      if (!Array.isArray(list)) {
        errors.push(`synthesis.${name} : tableau obligatoire`);
        continue;
      }
      list.forEach((s, i) => checkStatement(s, `synthesis.${name}[${i}]`));
    }
  }

  // Lecture multi-angles : un constat non sourcé devient « Non mesuré », sans rejeter le reste.
  if (Array.isArray(raw.angles)) {
    if (raw.angles.length > 10) errors.push('angles : au plus 10 constats');
    raw.angles.forEach((item, i) => {
      const where = `angles[${i}]`;
      if (!item || typeof item !== 'object') {
        errors.push(`${where} : objet attendu`);
        return;
      }
      if (!AI_ANGLES.includes(item.angle as AiAngleId)) item.angle = 'grid_gaps';
      if (!(item.text ?? '').trim()) item.text = fallbackText;
      downgrade(item, where);
    });
  }

  // Lecture par pilier : une preuve non vérifiée est écartée (jamais comptée).
  if (Array.isArray(raw.pillarInsights)) {
    const kept: RawPillarInsight[] = [];
    raw.pillarInsights.forEach((item, i) => {
      const where = `pillarInsights[${i}]`;
      if (!item || typeof item !== 'object' || !pillarIds.has(String(item.pillarId))) return;
      checkScoreText(item.text ?? '', where);
      if (!downgrade(item, where)) return;
      kept.push(item);
    });
    raw.pillarInsights = kept;
  }

  // Preuves supplémentaires : seules les preuves citées et vérifiables sont conservées.
  if (Array.isArray(raw.extraProofs)) {
    const kept: RawExtraProof[] = [];
    raw.extraProofs.forEach((item, i) => {
      const where = `extraProofs[${i}]`;
      if (!item || typeof item !== 'object') return;
      checkScoreText(item.text ?? '', where);
      if (!(item.text ?? '').trim()) return;
      if (Array.isArray(item.refs)) {
        item.refs = item.refs.map((r) => canonicalRef(String(r), criteriaById)).filter((r) => criteriaById.has(r));
      }
      const verdict = verifyProof(item, corpus);
      if (!verdict.ok) {
        dropped += 1;
        return;
      }
      if (!AI_EXTRA_PROOF_KINDS.includes(item.kind as AiExtraProofKind)) item.kind = 'other';
      if (typeof item.criterionId === 'string' && item.criterionId.trim() && !criteriaById.has(item.criterionId)) delete item.criterionId;
      kept.push(item);
    });
    raw.extraProofs = kept;
  }

  // Constats web : source web uniquement, citation exacte du titre/extrait ; sinon « Non mesuré ».
  if (Array.isArray(raw.webInsights)) {
    raw.webInsights.forEach((item, i) => {
      const where = `webInsights[${i}]`;
      if (!item || typeof item !== 'object') return;
      if (!(item.text ?? '').trim()) item.text = fallbackText;
      downgrade(item, where, { webOnly: true });
    });
  }

  raw.__dropped = dropped;
  return errors;
}

/* ------------------------- Lecture page par page (IA) ---------------------- */

const ROLE_READING_PRIORITY: Record<SiteDigestPage['role'], number> = {
  accueil: 0,
  tarifs: 1,
  clients: 2,
  'cas-clients': 3,
  presse: 4,
  contact: 5,
  autre: 6,
  'mentions-legales': 7,
  cgv: 8,
  confidentialite: 9,
};

/** Pages clés à lire séparément (accueil, tarifs, à propos, clients / études de cas), pas tout en vrac. */
export function selectPagesForReading(outcome: AuditOutcome, maxPages = MAX_PAGE_READINGS): SiteDigestPage[] {
  const pages = outcome.digest?.pages ?? [];
  return pages
    .filter((p) => (p.text ?? '').trim().length >= 80 || p.excerpts.length > 0)
    .slice()
    .sort((a, b) => ROLE_READING_PRIORITY[a.role] - ROLE_READING_PRIORITY[b.role] || b.wordCount - a.wordCount)
    .slice(0, maxPages);
}

export function buildPageReadingMessages(page: SiteDigestPage, outcome: AuditOutcome, locale: Locale = 'en') {
  const languageName = locale === 'he' ? 'Hebrew' : locale === 'en' ? 'English' : 'French';
  const grid = gridForVersion(outcome.gridVersion);
  const knownIds = new Set(outcome.criteria.map((c) => c.criterionId));
  const criteriaIds = grid.criteria.filter((c) => knownIds.has(c.id)).map((c) => c.id);
  const system = [
    'Lecteur qualitatif Clairmark. Tu lis UNE page à la fois et tu ne notes rien.',
    'Tu réponds en JSON strict. Chaque constat cite une courte citation (quote) copiée mot pour mot du texte ou des extraits fournis.',
    'Aucune invention : aucun chiffre, nom ou date absent du texte. Si la page ne dit rien d’utile sur un angle, ne l’invente pas.',
    languageName === 'Hebrew' ? 'Hebrew simple, phrases courtes, ton direct.' : languageName === 'French' ? 'Français simple, phrases courtes, ton direct.' : 'Plain English, short sentences, direct tone.',
  ].join(' ');
  const text = clip(page.text, 4_500);
  const excerpts = page.excerpts.slice(0, 8).map((e) => `- ${clip(e, 220)}`).join('\n');
  const user = [
    `Lis cette page et renvoie UNIQUEMENT cet objet JSON valide, en ${languageName} :`,
    '{"pageUrl":"","findings":[{"angle":"promise_clarity","text":"","refs":["id"],"quote":"","severity":"high"}],"missing":[""]}',
    'Règles :',
    `- Page : role=${page.role}, url=${page.url}, titre=${clip(page.title, 120)}`,
    `- findings : 1 à 6 constats. angle parmi : ${AI_ANGLES.join(', ')}.`,
    '- Couvre selon la page : clarté de la promesse, cohérence du discours, pertinence et qualité des preuves sociales montrées, crédibilité des personnes et de l’entreprise, ton, friction du parcours de conversion, manques par rapport à la grille.',
    '- text : ce que tu observes, factuel, sans chiffre inventé. severity : high, medium ou low.',
    '- quote : 8 à 300 caractères copiés EXACTEMENT depuis le texte ou les extraits ci-dessous (même orthographe, même ponctuation).',
    `- refs : 1 à 3 ids de critères parmi cette liste uniquement : ${criteriaIds.join(', ')}`,
    '- missing : 0 à 4 éléments importants absents de cette page (en lien avec la grille), sans inventer.',
    '',
    'EXTRAITS EXACTS :',
    excerpts || '(aucun)',
    '',
    'TEXTE DE LA PAGE :',
    text,
  ].join('\n');
  return [
    { role: 'system' as const, content: system },
    { role: 'user' as const, content: user },
  ];
}

export function validatePageReadingData(data: unknown, page: SiteDigestPage, outcome: AuditOutcome): string[] {
  const errors: string[] = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) return ['réponse non objet'];
  const root = data as Record<string, unknown>;
  const criteriaById = new Map(gridForVersion(outcome.gridVersion).criteria.map((c) => [c.id, c]));
  const knownResults = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const pageCorpus = normalizeQuote(`${page.text} ${page.excerpts.join(' ')}`);
  const findings = root.findings;
  if (!Array.isArray(findings) || findings.length < 1 || findings.length > 6) {
    errors.push('findings : 1 à 6 constats attendus');
    return errors;
  }
  findings.forEach((entry, i) => {
    const where = `findings[${i}]`;
    if (!entry || typeof entry !== 'object') {
      errors.push(`${where} : objet attendu`);
      return;
    }
    const f = entry as Record<string, unknown>;
    if (!AI_ANGLES.includes(f.angle as AiAngleId)) errors.push(`${where}.angle : angle inconnu`);
    if (!['high', 'medium', 'low'].includes(String(f.severity))) errors.push(`${where}.severity : high, medium ou low attendu`);
    if (typeof f.text !== 'string' || !f.text.trim()) errors.push(`${where}.text : texte obligatoire`);
    if (typeof f.quote !== 'string' || normalizeQuote(f.quote).length < 8) {
      errors.push(`${where}.quote : citation exacte obligatoire`);
      return;
    }
    if (!pageCorpus.includes(normalizeQuote(f.quote))) {
      errors.push(`${where}.quote : citation introuvable sur la page (« ${clip(f.quote, 70)} »)`);
    }
    if (f.refs !== undefined) {
      if (!Array.isArray(f.refs)) errors.push(`${where}.refs : tableau attendu`);
      else {
        for (const ref of f.refs) {
          const id = canonicalRef(String(ref), criteriaById);
          const result = knownResults.get(id);
          if (!criteriaById.has(id) || !result) {
            errors.push(`${where}.refs : référence inconnue "${String(ref)}"`);
          } else if (result.state === 'non_verifiable' && !NON_VERIFIABLE_PATTERN.test(String(f.text))) {
            errors.push(`${where}.refs : le critère "${id}" n’est pas mesuré, le texte doit dire « non mesuré »`);
          }
        }
      }
    }
  });
  if (!Array.isArray(root.missing)) errors.push('missing : tableau attendu');
  else if (root.missing.length > 4) errors.push('missing : au plus 4 éléments');
  return errors;
}

function normalizePageReading(data: unknown, page: SiteDigestPage, provider: string, model: string, readAt: string, outcome: AuditOutcome): AiPageReading {
  const root = data as { findings?: Array<Record<string, unknown>>; missing?: unknown[] };
  const criteriaById = new Map(gridForVersion(outcome.gridVersion).criteria.map((c) => [c.id, c]));
  const findings: AiPageReadingFinding[] = (root.findings ?? []).map((f) => ({
    angle: (AI_ANGLES.includes(f.angle as AiAngleId) ? f.angle : 'grid_gaps') as AiAngleId,
    text: String(f.text ?? '').trim(),
    refs: Array.isArray(f.refs)
      ? [...new Set((f.refs as unknown[]).map((r) => canonicalRef(String(r), criteriaById)).filter((r) => criteriaById.has(r)))]
      : [],
    quote: String(f.quote ?? '').trim(),
    severity: (['high', 'medium', 'low'].includes(String(f.severity)) ? f.severity : 'medium') as AiPageReadingFinding['severity'],
  }));
  const missing = (root.missing ?? []).map((m) => String(m).trim()).filter(Boolean).slice(0, 4);
  return { url: page.url, role: page.role, title: page.title, readAt, findings, missing, provider, model };
}

/* ---------------------- Recherche web complémentaire (IA) ------------------ */

export function buildQueryPlanMessages(params: {
  brand: string;
  domain: string;
  outcome: AuditOutcome;
  existingQueries: string[];
  locale?: Locale;
}): Array<{ role: 'system' | 'user'; content: string }> {
  const { brand, domain, outcome, existingQueries, locale = 'en' } = params;
  const home = outcome.digest?.pages.find((p) => p.role === 'accueil') ?? outcome.digest?.pages[0];
  const homeExcerpts = home ? home.excerpts.slice(0, 5).map((e) => `- ${clip(e, 180)}`).join('\n') : '';
  const system = [
    'Chercheur web Clairmark. Tu proposes des requêtes de moteur de recherche pour vérifier en ligne l’entreprise et son produit.',
    'Renvoie un JSON strict, sans texte autour.',
  ].join(' ');
  const user = [
    'Renvoie UNIQUEMENT cet objet JSON valide :',
    '{"queries":["..."]}',
    'Règles :',
    `- 2 à 4 requêtes courtes (6 à 140 caractères), en anglais ou dans la langue du site, chacune contient "${brand}" ou "${domain}".`,
    '- Cherche des informations utiles et sourçables : avis ou notes sur des plateformes tierces (G2, Capterra, Product Hunt, Trustpilot, App Store), presse ou blog, profils sociaux, comparatifs ou concurrents cités, ancienneté de l’entreprise.',
    '- N’invente aucun fait et ne mets pas de guillemets inutiles autour de l’opérateur site:.',
    `- Requêtes déjà effectuées (ne les répète pas) : ${existingQueries.slice(0, 13).map((q) => `« ${clip(q, 90)} »`).join(', ') || 'aucune'}`,
    '',
    `Marque : ${brand}`,
    `Domaine : ${domain}`,
    ...(home ? [`Titre de l’accueil : ${clip(home.title, 120)}`, 'Extraits de l’accueil :', homeExcerpts || '(aucun)'] : []),
    ...(locale === 'he' ? ['Langue de recherche : hébreu ou anglais.'] : []),
  ].join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

function validateQueryPlan(data: unknown, brand: string, domain: string, existing: string[]): string[] {
  const errors: string[] = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) return ['réponse non objet'];
  const queries = (data as { queries?: unknown }).queries;
  if (!Array.isArray(queries) || queries.length < 1 || queries.length > 4) return ['queries : 1 à 4 requêtes attendues'];
  const brandNorm = normalizeQuote(brand);
  const core = domain.replace(/^www\./, '').split('.')[0].toLowerCase();
  const existingNorm = new Set(existing.map((q) => q.toLowerCase().replace(/\s+/g, ' ').trim()));
  queries.forEach((raw, i) => {
    const q = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (q.length < 6 || q.length > 140) errors.push(`queries[${i}] : longueur invalide`);
    const norm = normalizeQuote(q);
    if (!norm.includes(brandNorm) && !norm.includes(core)) errors.push(`queries[${i}] : la requête doit contenir la marque ou le domaine`);
    if (existingNorm.has(q.toLowerCase())) errors.push(`queries[${i}] : requête déjà effectuée`);
  });
  return errors;
}

/* ------------------------------- Orchestration ----------------------------- */

function normalizeActionPlan(raw: RawAiAnalysis, lost: LostCriterion[]): AiActionItem[] {
  const byId = new Map(raw.actionPlan.map((item) => [item.criterionId, item]));
  return lost.map((criterion) => {
    const aiItem = byId.get(criterion.criterionId);
    if (aiItem) {
      return {
        criterionId: criterion.criterionId,
        label: criterion.label,
        gain: criterion.gain,
        action: aiItem.text.trim(),
        refs: [...new Set([...(aiItem.refs ?? []), criterion.criterionId])],
        source: 'ia' as const,
      };
    }
    return {
      criterionId: criterion.criterionId,
      label: criterion.label,
      gain: criterion.gain,
      action: criterion.fixExample,
      refs: [criterion.criterionId],
      source: 'regles' as const,
    };
  });
}

function normalizeStatement(statement: RawStatement): AiCitation {
  const text = (statement.text ?? '').trim() || 'Non mesuré : aucun élément observé dans les extraits fournis.';
  return { text, refs: [...new Set(statement.refs ?? [])] };
}

function normalizeProof(proof: RawProof): AiProofFinding {
  return {
    text: proof.text.trim(),
    refs: [...new Set(proof.refs ?? [])],
    sourceUrl: (proof.sourceUrl ?? '').trim(),
    quote: (proof.quote ?? '').trim(),
  };
}

function normalizeQualitative(raw: RawQualitative): AiQualitativeAnalysis {
  return {
    belief: normalizeProof(raw.belief),
    contradictions: (raw.contradictions ?? []).map(normalizeProof),
    unansweredQuestions: (raw.unansweredQuestions ?? []).map((item) => ({
      ...normalizeProof({
        ...item,
        text: (item.text ?? '').trim() || 'Non mesuré : aucune réponse trouvée dans les pages analysées.',
      }),
      question: item.question.trim(),
    })),
    inconsistencies: (raw.inconsistencies ?? []).map(normalizeProof),
    unprovenPromises: (raw.unprovenPromises ?? []).map(normalizeProof),
    decisionGaps: (raw.decisionGaps ?? []).map(normalizeProof),
  };
}

function normalizeSynthesis(raw: RawSynthesis | undefined): AiSynthesis | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  return {
    overview: normalizeStatement(raw.overview),
    strengths: (raw.strengths ?? []).map(normalizeStatement),
    weaknesses: (raw.weaknesses ?? []).map(normalizeStatement),
    costliest: (raw.costliest ?? []).map(normalizeStatement),
  };
}

function webSourceMeta(
  sourceUrl: string,
  outcome: AuditOutcome,
  webResearch?: AiWebResearch,
): { checkedAt?: string; confidence?: WebSearchConfidence } {
  const key = corpusKey(sourceUrl);
  const allHits = [...(outcome.webSearch?.hits ?? []), ...(webResearch?.hits ?? [])];
  const hit = allHits.find((h) => corpusKey(h.url) === key);
  if (hit) return { checkedAt: hit.checkedAt, confidence: hit.confidence };
  if (key === 'recherche-ia') return { checkedAt: webResearch?.searchedAt };
  if (key === 'recherche-en-ligne') return { checkedAt: outcome.webSearch?.searchedAt };
  return {};
}

export function rulesOnlyAnalysis(reason: string, durationMs = 0, generatedAt = new Date().toISOString()): AiAnalysisRulesOnly {
  return {
    status: 'rules_only',
    generatedAt,
    durationMs: Math.max(0, Math.round(durationMs)),
    reason: reason.slice(0, 300),
  };
}

export interface AnalyzeOptions extends Partial<RouterCommonOptionsLike> {
  /** Langue des textes générés (anglais par défaut pour les nouveaux audits). */
  locale?: Locale;
  /** Injection pour les tests (par défaut generateJson). */
  generate?: (opts: GenerateJsonOptions) => Promise<GenerateJsonResult<unknown>>;
  /** Budget total de l'analyse IA (toutes étapes), en ms. */
  analysisTimeoutMs?: number;
  /** Coupe la lecture page par page et la recherche web complémentaire (tests / mode dégradé). */
  skipPageReadings?: boolean;
  skipWebResearch?: boolean;
  /** Lectures de pages déjà fournies (injection tests). */
  pageReadings?: AiPageReading[];
  /** Recherche web complémentaire déjà fournie (injection tests). */
  webResearch?: AiWebResearch;
  /** Transport/fetch pour la recherche web complémentaire (tests). */
  webFetchOpts?: (extra?: Partial<import('../engine/safe-fetch').SafeFetchOptions>) => import('../engine/safe-fetch').SafeFetchOptions;
}

interface RouterCommonOptionsLike {
  timeoutMs: number;
  totalTimeoutMs: number;
  fetchImpl: typeof fetch;
  now: () => Date;
  env: NodeJS.ProcessEnv;
  sleep?: (ms: number) => Promise<void>;
}

/** Budget minimal réservé à la synthèse (l'étape qui compte) en fin de pipeline. */
const SYNTHESIS_RESERVE_MS = 24_000;

function analysisBudgetMs(override?: number): number {
  if (override && Number.isFinite(override) && override > 0) return override;
  const envValue = Number(process.env.CLAIRMARK_AI_ANALYSIS_TIMEOUT_MS);
  return Number.isFinite(envValue) && envValue >= 5_000 ? envValue : 60_000;
}

interface ResultLike {
  ok?: boolean;
  provider?: { id: string; model: string };
  attempts?: Array<{ provider: string; model?: string; attempt: number; ok: boolean; httpStatus?: number; error?: string; durationMs?: number }>;
  skipped?: string[];
  error?: string;
}

/** Journalise une étape : fournisseurs tentés, ignorés, durée, erreur finale. */
function stageLogOf(stage: AiStageLog['stage'], target: string | undefined, startedAt: string, startedMs: number, result: unknown): AiStageLog {
  const r = (result ?? {}) as ResultLike;
  const attempts = Array.isArray(r.attempts)
    ? r.attempts.map((a) => ({
        provider: a.provider,
        model: a.model ?? '',
        attempt: a.attempt,
        ok: a.ok,
        ...(a.httpStatus !== undefined ? { httpStatus: a.httpStatus } : {}),
        ...(a.error ? { error: String(a.error).slice(0, 220) } : {}),
        ...(a.durationMs !== undefined ? { durationMs: a.durationMs } : {}),
      }))
    : [];
  const skipped = Array.isArray(r.skipped) ? r.skipped.map((x) => String(x).slice(0, 200)) : [];
  return {
    stage,
    ...(target ? { target } : {}),
    startedAt,
    durationMs: Math.max(0, Date.now() - startedMs),
    attempts,
    skipped,
    ...(r.ok === false ? { error: String(r.error ?? 'échec').slice(0, 260) } : {}),
  };
}

/** Diagnostic interne agrégé, lisible dans l'audit : une ligne par tentative et par fournisseur ignoré. */
function attemptNotesFromLogs(logs: AiStageLog[]): string[] {
  const notes: string[] = [];
  for (const log of logs) {
    const where = `${log.stage}${log.target ? ` ${clip(log.target, 80)}` : ''}`;
    for (const a of log.attempts) {
      notes.push(
        `${where} · ${a.provider}#${a.attempt} ${a.ok ? 'ok' : 'échec'}${a.httpStatus ? ` HTTP ${a.httpStatus}` : ''}${a.durationMs !== undefined ? ` ${a.durationMs} ms` : ''}${a.error ? ` : ${String(a.error).slice(0, 180)}` : ''}`,
      );
    }
    for (const reason of log.skipped) notes.push(`${where} · ${reason}`);
    if (log.attempts.length === 0 && log.skipped.length === 0 && log.error) notes.push(`${where} · ${log.error}`);
  }
  return notes.slice(0, 40);
}

export async function analyzeOutcomeWithAi(outcome: AuditOutcome, opts: AnalyzeOptions = {}): Promise<AiAnalysis> {
  const nowFn = opts.now ?? (() => new Date());
  const started = nowFn().getTime();
  const generatedAt = nowFn().toISOString();
  const locale = opts.locale ?? 'en';
  const deadline = started + analysisBudgetMs(opts.analysisTimeoutMs);
  const remaining = (): number => deadline - nowFn().getTime();
  const runner = opts.generate ?? (generateJson as (o: GenerateJsonOptions) => Promise<GenerateJsonResult<unknown>>);
  const lost = rankLostCriteria(outcome);
  const pageReadingFailures: string[] = [];
  const stageLogs: AiStageLog[] = [];
  const logStage = (stage: AiStageLog['stage'], target: string | undefined, startedAt: string, startedMs: number, result: unknown): void => {
    stageLogs.push(stageLogOf(stage, target, startedAt, startedMs, result));
  };
  const logger = (stage: AiStageLog['stage'], target?: string) => async (opts2: GenerateJsonOptions): Promise<GenerateJsonResult<unknown>> => {
    const startedAt = nowFn().toISOString();
    const startedMs = Date.now();
    const result = await runner(opts2);
    logStage(stage, target, startedAt, startedMs, result);
    return result;
  };
  const rulesOnly = (reason: string, result?: unknown): AiAnalysisRulesOnly => {
    const fb = rulesOnlyAnalysis(reason, Math.max(0, nowFn().getTime() - started), generatedAt);
    if (result !== undefined) {
      const extra = stageLogOf('synthese', undefined, generatedAt, Date.now(), result);
      // Le résultat final est déjà journalisé par logger ; on n'ajoute que s'il manque.
      if (stageLogs.length === 0) stageLogs.push(extra);
    }
    if (stageLogs.length > 0) {
      fb.stageLogs = stageLogs;
      const notes = attemptNotesFromLogs(stageLogs);
      if (notes.length > 0) fb.attemptNotes = notes;
    }
    return fb;
  };
  // Quota : le fournisseur sans clé (Pollinations) n'accepte qu'une réponse toutes les 45 s.
  // Dans ce cas on fait un seul appel (synthèse complète), sans lecture page par page ni recherche IA.
  const usingRealRouter = opts.generate === undefined;
  const providers = activeProviders(opts.env ?? process.env);
  const lowQuotaSingle = usingRealRouter && providers.length === 1 && providers[0].id === 'pollinations';

  const baseCall = (extra: Partial<GenerateJsonOptions>): GenerateJsonOptions => ({
    schema: AI_ANALYSIS_SCHEMA,
    messages: [],
    maxTokens: 1600,
    temperature: 0.2,
    timeoutMs: opts.timeoutMs,
    totalTimeoutMs: opts.totalTimeoutMs,
    fetchImpl: opts.fetchImpl,
    now: opts.now,
    env: opts.env,
    sleep: opts.sleep,
    ...extra,
  });
  const budgetedCall = (extra: Partial<GenerateJsonOptions>): GenerateJsonOptions => {
    const left = Math.max(1_000, remaining());
    const total = opts.totalTimeoutMs ? Math.min(opts.totalTimeoutMs, left) : left;
    return baseCall({ ...extra, totalTimeoutMs: total });
  };
  // Lecture des pages : phase bornée pour garder l'essentiel du budget à la synthèse.
  const budgetMs = analysisBudgetMs(opts.analysisTimeoutMs);
  const pagePhaseEnd = started + Math.min(18_000, Math.floor(budgetMs * 0.32));

  try {
    /* Étape 1 — lecture page par page des pages clés (accueil, tarifs, à propos, clients). */
    let pageReadings: AiPageReading[] = opts.pageReadings ?? [];
    if (!opts.skipPageReadings && !opts.pageReadings && !lowQuotaSingle && remaining() > 26_000) {
      const pages = selectPagesForReading(outcome);
      for (let pi = 0; pi < pages.length; pi += 1) {
        const page = pages[pi];
        const pagePhaseLeft = pagePhaseEnd - Date.now();
        // On garde au moins le budget de synthèse, et chaque page reste courte.
        if (remaining() < SYNTHESIS_RESERVE_MS + 4_000 || pagePhaseLeft < 1_500) {
          for (const rest of pages.slice(pi)) pageReadingFailures.push(rest.url);
          break;
        }
        const pageCallTotal = Math.min(10_000, pagePhaseLeft, Math.max(2_000, remaining() - SYNTHESIS_RESERVE_MS));
        const result = await logger('lecture_page', page.url)(
          budgetedCall({
            schema: AI_PAGE_READING_SCHEMA,
            messages: buildPageReadingMessages(page, outcome, locale),
            maxTokens: 1_300,
            maxAttemptsPerProvider: 2,
            totalTimeoutMs: pageCallTotal,
            validate: (data) => validatePageReadingData(data, page, outcome),
          }),
        );
        if (result.ok) {
          pageReadings = [
            ...pageReadings,
            normalizePageReading(result.data, page, result.provider.id, result.provider.model, nowFn().toISOString(), outcome),
          ];
          continue;
        }
        if (result.reason === 'off') {
          return rulesOnly('Analyse IA désactivée (mode off ou aucun fournisseur configuré).', result);
        }
        pageReadingFailures.push(page.url);
      }
    }

    /* Étape 2 — recherche web complémentaire demandée par l'IA (hors score). */
    let webResearch: AiWebResearch | undefined = opts.webResearch;
    const web = outcome.webSearch;
    if (!webResearch && !opts.skipWebResearch && !lowQuotaSingle && web && remaining() > SYNTHESIS_RESERVE_MS + 4_000) {
      const brand = web.brand;
      const domain = web.domain;
      const plan = await logger('plan_requetes')(
        budgetedCall({
          schema: AI_QUERY_PLAN_SCHEMA,
          messages: buildQueryPlanMessages({ brand, domain, outcome, existingQueries: web.queries, locale }),
          maxTokens: 300,
          temperature: 0.1,
          maxAttemptsPerProvider: 2,
          totalTimeoutMs: Math.min(Math.max(2_500, remaining() - SYNTHESIS_RESERVE_MS), 5_000),
          validate: (data) => validateQueryPlan(data, brand, domain, web.queries),
        }),
      );
      if (plan.ok) {
        const queries = ((plan.data as { queries?: unknown[] })?.queries ?? [])
          .map((q) => String(q ?? '').replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .slice(0, MAX_AI_QUERIES);
        if (queries.length > 0 && remaining() > SYNTHESIS_RESERVE_MS + 2_000) {
          webResearch = await researchWebQueries({
            domain,
            brand,
            queries,
            now: nowFn(),
            // Date.now() réel : la recherche réseau borne ses délais sur l'horloge murale.
            deadlineAt: Date.now() + Math.max(2_000, Math.min(remaining() - SYNTHESIS_RESERVE_MS, 8_000)),
            fetchOpts: opts.webFetchOpts,
          }).catch((): AiWebResearch => ({
            searchedAt: nowFn().toISOString(),
            queries,
            hits: [],
            errors: ['Recherche complémentaire impossible (erreur interne).'],
          }));
        }
      } else if (plan.reason === 'off') {
        return rulesOnly('Analyse IA désactivée (mode off ou aucun fournisseur configuré).', plan);
      }
      // Échec de la recherche complémentaire : ce n'est pas bloquant, la limite sera affichée.
    }

    /* Étape 3 — synthèse structurée (score inchangé). */
    if (remaining() < 3_000 && opts.generate === undefined) {
      return rulesOnly('Délai total de l’analyse IA atteint avant la rédaction du rapport ; seules les règles sont utilisées.');
    }
    const messages = buildAnalysisMessages(outcome, lost, locale, { pageReadings, webResearch });
    const result = await logger('synthese')(
      budgetedCall({
        schema: AI_ANALYSIS_SCHEMA,
        messages,
        maxTokens: 3_900,
        // Synthèse protégée : 3 tentatives sur les 5xx, Google en priorité, attente
        // des cooldowns courts et dernière passe sur tous les fournisseurs disponibles.
        maxAttemptsPerProvider: 3,
        preferPrimary: true,
        waitShortCooldown: true,
        finalPass: true,
        validate: (data) => {
          const typed = data as RawAiAnalysis;
          const raw: RawAiAnalysis = {
            homepage: {
              promise: typed.homepage.promise,
              clarity10s: typed.homepage.clarity10s,
              jargon: typed.homepage.jargon,
              clichesIA: typed.homepage.clichesIA,
              missingToBelieve: typed.homepage.missingToBelieve,
            },
            summary: typed.summary,
            actionPlan: typed.actionPlan,
            qualitative: typed.qualitative,
            synthesis: typed.synthesis,
            angles: typed.angles,
            pillarInsights: typed.pillarInsights,
            extraProofs: typed.extraProofs,
            webInsights: typed.webInsights,
          };
          const criteriaById = new Map(gridForVersion(outcome.gridVersion).criteria.map((c) => [c.id, c]));
          canonicalizeRefs(raw, criteriaById);
          const semantic = validateSemantics(raw, outcome, lost, webResearch, locale);
          // Les tableaux filtrés et le compteur de constats écartés suivent l'objet validé.
          if (data && typeof data === 'object') {
            const target = data as RawAiAnalysis;
            target.__dropped = raw.__dropped;
            if (raw.synthesis) target.synthesis = raw.synthesis;
            if (raw.angles) target.angles = raw.angles;
            if (raw.pillarInsights) target.pillarInsights = raw.pillarInsights;
            if (raw.extraProofs) target.extraProofs = raw.extraProofs;
            if (raw.webInsights) target.webInsights = raw.webInsights;
            if (raw.qualitative) target.qualitative = raw.qualitative;
          }
          return semantic;
        },
      }),
    );

    const elapsed = Math.max(0, nowFn().getTime() - started);
    if (!result.ok) {
      let reason: string;
      if (result.reason === 'off') {
        reason = 'Analyse IA désactivée (mode off ou aucun fournisseur configuré).';
      } else if (result.reason === 'invalid_schema') {
        reason = `La réponse IA n’a pas respecté le schéma imposé : ${result.error}`;
      } else {
        reason = `Aucun fournisseur IA n’a répondu : ${result.error}`;
      }
      return rulesOnly(reason, result);
    }

    const raw = result.data as RawAiAnalysis;
    const homepage: AiHomepageReading = {
      promise: normalizeStatement(raw.homepage.promise),
      clarity10s: normalizeStatement(raw.homepage.clarity10s),
      jargon: normalizeStatement(raw.homepage.jargon),
      clichesIA: normalizeStatement(raw.homepage.clichesIA),
      missingToBelieve: normalizeStatement(raw.homepage.missingToBelieve),
    };
    const synthesis = normalizeSynthesis(raw.synthesis);
    const angles: AiAngleFinding[] | undefined = Array.isArray(raw.angles)
      ? raw.angles.map((item) => ({
          ...normalizeProof(item),
          angle: (AI_ANGLES.includes(item.angle as AiAngleId) ? item.angle : 'grid_gaps') as AiAngleId,
        }))
      : undefined;
    const pillarInsights: AiPillarInsight[] | undefined = Array.isArray(raw.pillarInsights)
      ? raw.pillarInsights.map((item) => ({ ...normalizeProof(item), pillarId: String(item.pillarId) }))
      : undefined;
    const extraProofs: AiExtraProof[] | undefined = Array.isArray(raw.extraProofs)
      ? raw.extraProofs.map((item) => ({
          ...normalizeProof(item),
          kind: (AI_EXTRA_PROOF_KINDS.includes(item.kind as AiExtraProofKind) ? item.kind : 'other') as AiExtraProofKind,
          ...(item.criterionId ? { criterionId: item.criterionId } : {}),
        }))
      : undefined;
    const webInsights: AiWebInsight[] | undefined = Array.isArray(raw.webInsights)
      ? raw.webInsights.map((item) => ({ ...normalizeProof(item), ...webSourceMeta(item.sourceUrl ?? '', outcome, webResearch) }))
      : undefined;
    const analysis: AiAnalysisOk = {
      status: 'ok',
      provider: result.provider.id,
      providerLabel: result.provider.label,
      model: result.provider.model,
      generatedAt,
      durationMs: elapsed,
      homepage,
      summary: raw.summary.map(normalizeStatement),
      actionPlan: normalizeActionPlan(raw, lost),
      ...(raw.qualitative ? { qualitative: normalizeQualitative(raw.qualitative) } : {}),
      ...(synthesis ? { synthesis } : {}),
      ...(angles ? { angles } : {}),
      ...(pillarInsights && pillarInsights.length > 0 ? { pillarInsights } : {}),
      ...(extraProofs ? { extraProofs } : {}),
      ...(webInsights ? { webInsights } : {}),
      ...(pageReadings.length > 0 ? { pageReadings } : {}),
      ...(webResearch ? { webResearch } : {}),
      ...(pageReadingFailures.length > 0 ? { pageReadingFailures } : {}),
      ...(typeof raw.__dropped === 'number' && raw.__dropped > 0 ? { droppedUnsourced: raw.__dropped } : {}),
      ...(stageLogs.length > 0 ? { stageLogs } : {}),
      ...(attemptNotesFromLogs(stageLogs).length > 0 ? { attemptNotes: attemptNotesFromLogs(stageLogs) } : {}),
    };
    return analysis;
  } catch (error) {
    return rulesOnly(`Erreur interne pendant l’analyse IA : ${error instanceof Error ? error.message : String(error)}`);
  }
}
