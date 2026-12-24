import type {
  AiActionItem,
  AiAnalysis,
  AiAnalysisOk,
  AiAnalysisRulesOnly,
  AiCitation,
  AiHomepageReading,
  AiProofFinding,
  AiQualitativeAnalysis,
  AuditOutcome,
  GridCriterion,
} from '../domain';
import { gridForVersion } from '../grid-registry';
import { effortLabel } from '../scoring';
import { generateJson, type GenerateJsonOptions, type GenerateJsonResult } from './router';
import type { JsonSchema } from './schema';
import type { Locale } from '@/i18n/config';

/**
 * Analyse IA du rapport Clairmark. L'IA ne note jamais : elle commente uniquement
 * les preuves déjà mesurées par le moteur, avec un critère de rattachement
 * obligatoire pour chaque phrase factuelle. L'analyse qualitative exige en plus
 * une citation exacte et l'URL de la page qui la porte ; toute citation absente
 * du paquet de preuves est rejetée (aucune invention possible).
 */

const EFFORT_WEIGHT = { faible: 1, moyen: 2, eleve: 3 } as const;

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
    text: { type: 'string', maxLength: 280 },
    refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
  },
  required: ['text'],
  additionalProperties: false,
};

const proofSchema: JsonSchema = {
  type: 'object',
  properties: {
    text: { type: 'string', minLength: 1, maxLength: 300 },
    refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
    sourceUrl: { type: 'string', maxLength: 300 },
    quote: { type: 'string', maxLength: 300 },
  },
  required: ['text'],
  additionalProperties: false,
};

const questionSchema: JsonSchema = {
  type: 'object',
  properties: {
    question: { type: 'string', minLength: 8, maxLength: 180 },
    text: { type: 'string', maxLength: 260 },
    refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
    sourceUrl: { type: 'string', maxLength: 300 },
    quote: { type: 'string', maxLength: 300 },
  },
  required: ['question', 'text'],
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
  },
  required: ['homepage', 'summary', 'actionPlan', 'qualitative'],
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

/** Corpus textuel vérifiable par URL : pages analysées, extraits de preuves du moteur, résultats web. */
function buildProofCorpus(outcome: AuditOutcome): ProofCorpus {
  const parts = new Map<string, string[]>();
  const add = (url: string, text: string): void => {
    if (!url || !text.trim()) return;
    const key = normalizeUrlKey(url);
    const list = parts.get(key) ?? [];
    list.push(text);
    parts.set(key, list);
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
    add('recherche-en-ligne', `${web.summary} ${web.queries.join(' ')}`);
    for (const hit of web.hits) {
      add(hit.url, `${hit.title} ${hit.snippet}`);
      add('recherche-en-ligne', `${hit.title} ${hit.snippet} ${hit.url}`);
    }
  }
  const byUrl = new Map<string, string>();
  const all: string[] = [];
  for (const [url, chunks] of parts) {
    const joined = normalizeQuote(chunks.join(' \n '));
    byUrl.set(url, joined);
    all.push(joined);
  }
  const homeUrl = outcome.digest?.pages[0]?.url ?? outcome.pages[0]?.url ?? '';
  const homeKey = homeUrl ? normalizeUrlKey(homeUrl) : '';
  return {
    byUrl,
    homeUrl,
    homeCorpus: homeKey ? byUrl.get(homeKey) ?? '' : '',
    global: all.join(' \n '),
  };
}

function buildEvidencePacket(outcome: AuditOutcome, lost: LostCriterion[], level: number): string {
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
        ...(web.hits.length > 0 && level <= 1
          ? {
              traces: web.hits.slice(0, level === 0 ? 3 : 2).map((h) => ({
                url: h.url,
                plateforme: h.platformLabel,
                statut_http: h.httpStatus,
                identite: h.matchedBy,
                titre: clip(h.title, 70),
                ...(level === 0 ? { extrait: clip(h.snippet, 180) } : {}),
                ...(h.rating ? { note: h.rating } : {}),
              })),
            }
          : {}),
      }
    : undefined;
  return JSON.stringify({
    domaine: outcome.pages[0]?.url ? new URL(outcome.pages[0].url).hostname : undefined,
    score_moteur: `${outcome.score}/100`,
    pages,
    ...(webBlock ? { recherche_en_ligne: webBlock } : {}),
    criteres: criteria.filter(Boolean),
    criteres_perdus: lost.slice(0, 8).map((l) => ({ id: l.criterionId, gain: l.gain })),
  });
}

export function buildAnalysisMessages(outcome: AuditOutcome, lost: LostCriterion[], locale: Locale = 'en') {
  const languageName = locale === 'he' ? 'Hebrew' : locale === 'en' ? 'English' : 'French';
  const styleGuide = locale === 'he'
    ? 'Hebrew simple, phrases courtes, ton direct.'
    : locale === 'en'
      ? 'Plain English, short sentences, direct tone.'
      : 'Français simple, phrases courtes, ton direct.';
  const lostIds = lost.slice(0, 8).map((l) => l.criterionId);
  const buildUser = (p: string): string => {
    const lines = [
      `Renvoie UNIQUEMENT cet objet JSON valide (sans texte ni Markdown), en ${languageName}, phrases courtes :`,
      '{"homepage":{"promise":{"text":"","refs":["id"]},"clarity10s":{"text":"","refs":["id"]},"jargon":{"text":"","refs":["id"]},"clichesIA":{"text":"","refs":["id"]},"missingToBelieve":{"text":"","refs":["id"]}},',
      '"summary":[{"text":"","refs":["id"]},{"text":"","refs":["id"]},{"text":"","refs":["id"]}],',
      '"actionPlan":[{"criterionId":"id","text":"","refs":["id"]}],',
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
      '- qualitative.belief : ce que l’acheteur croit en lisant l’accueil (sourceUrl = accueil, quote exacte).',
      '- contradictions : 0 à 2 faits d’une autre page qui contredisent cette croyance.',
      '- unansweredQuestions : 1 à 3 questions décisives sans réponse (prix, engagement, résiliation, données, qui est derrière, si ça ne marche pas).',
      '- inconsistencies : 0 à 2 incohérences entre pages (prix, promesses, dates, engagements). Liste vide si aucune.',
      '- unprovenPromises : 0 à 2 promesses non prouvées (« n°1 », « +200 % », « des milliers de clients »). Liste vide si aucune.',
      '- decisionGaps : 1 à 3 manques pour décider d’acheter, du plus au moins bloquant. Rien de cosmétique ni de générique.',
      '- PREUVE : chaque fait (sauf « Non mesuré ») exige sourceUrl exacte d’une page/trace fournie ET quote copiée mot pour mot d’un extrait de cette source. Sinon texte « Non mesuré : ... » avec sourceUrl "" et quote "". N’invente rien.',
      '- Chaque objet de qualitative doit contenir TOUS les champs : text, refs, sourceUrl, quote (et question pour unansweredQuestions). Ne les omets jamais.',
      '- Ne dis jamais qu’une information manque (prix, engagement, résiliation) si elle figure dans les critères ou les extraits fournis : vérifie-les avant d’écrire « non précisé ».',
      '',
      `Critères perdus (ordre) : ${lostIds.join(', ') || 'aucun'}`,
      'PAQUET :',
      p,
    ];
    return lines.join('\n');
  };
  let packet = buildEvidencePacket(outcome, lost, 0);
  for (let level = 1; level <= 3; level += 1) {
    if (buildUser(packet).length <= 11_500) break;
    packet = buildEvidencePacket(outcome, lost, level);
  }
  const system = [
    'Relecteur qualitatif Clairmark. Tu ne notes pas et ne modifies jamais le score.',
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
}

const NON_VERIFIABLE_PATTERN = /non mesur|non vérif|non verif|indisponible|non mesurable|pas de preuve|aucune preuve/i;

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
  const fixStatement = (statement: RawStatement, fillDefault = true): void => {
    const isPageNoise = (ref: string): boolean =>
      /^https?:\/\//i.test(ref) || /^(accueil|home|id|cgu|cgv|tarifs|mentions-legales|confidentialite|cookies|preuves|contact)$/i.test(ref);
    const refs = Array.isArray(statement.refs) ? statement.refs.map((ref) => String(ref).trim()).filter((ref) => !isPageNoise(ref)) : [];
    // Une référence fournie mais inconnue reste telle quelle : le validateur la rejette (aucune invention tolérée).
    // Seuls les noms de page ou URL recopiés par erreur par le modèle sont retirés.
    statement.refs = [...new Set(refs.map((ref) => canonicalRef(ref, criteriaById)))];
    if (fillDefault && statement.refs.length === 0 && defaultRef) statement.refs = [defaultRef];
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
}

function validateSemantics(raw: RawAiAnalysis, outcome: AuditOutcome, lost: LostCriterion[]): string[] {
  const errors: string[] = [];
  const grid = gridForVersion(outcome.gridVersion);
  const criteriaById = new Map<string, GridCriterion>(grid.criteria.map((c) => [c.id, c]));
  const resultsById = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const lostIds = new Set(lost.map((l) => l.criterionId));
  const corpus = buildProofCorpus(outcome);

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
    if (quote.length < 8) {
      errors.push(`${where} : citation trop courte pour être vérifiable`);
      return;
    }
    const key = normalizeUrlKey(sourceUrl);
    const allowed = corpus.byUrl.has(key) || sourceUrl === 'recherche-en-ligne';
    if (!allowed) {
      errors.push(`${where} : sourceUrl "${sourceUrl}" absente des preuves fournies`);
      return;
    }
    const normalizedQuote = normalizeQuote(quote);
    if (normalizedQuote.length < 8) {
      errors.push(`${where} : citation vide après normalisation`);
      return;
    }
    const sourceCorpus = sourceUrl === 'recherche-en-ligne' ? corpus.byUrl.get('recherche-en-ligne') ?? '' : corpus.byUrl.get(key) ?? '';
    const foundExact = sourceCorpus.includes(normalizedQuote);
    // Tolérance : citation présente dans une autre preuve du paquet (ex. extrait de critère recopié avec la bonne source).
    const foundElsewhere = !foundExact && corpus.global.includes(normalizedQuote);
    if (!foundExact && !foundElsewhere) {
      errors.push(`${where} : citation introuvable dans les preuves de cette page (« ${clip(quote, 80)} »)`);
    }
  };

  if (!raw.qualitative || typeof raw.qualitative !== 'object') {
    errors.push('qualitative : objet obligatoire');
    return errors;
  }
  const q = raw.qualitative;
  if (corpus.homeUrl && q.belief.sourceUrl && normalizeUrlKey(q.belief.sourceUrl) !== normalizeUrlKey(corpus.homeUrl) && q.belief.quote) {
    // Si la citation existe mot pour mot sur l’accueil, on rattache la croyance à l’accueil (seule la source est corrigée).
    const homeCorpus = corpus.byUrl.get(normalizeUrlKey(corpus.homeUrl)) ?? '';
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
  return errors;
}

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
    refs: [...new Set(proof.refs)],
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
}

interface RouterCommonOptionsLike {
  timeoutMs: number;
  totalTimeoutMs: number;
  fetchImpl: typeof fetch;
  now: () => Date;
  env: NodeJS.ProcessEnv;
}

export async function analyzeOutcomeWithAi(outcome: AuditOutcome, opts: AnalyzeOptions = {}): Promise<AiAnalysis> {
  const started = opts.now ? opts.now().getTime() : Date.now();
  const generatedAt = new Date().toISOString();
  const lost = rankLostCriteria(outcome);
  const messages = buildAnalysisMessages(outcome, lost, opts.locale ?? 'en');
  const runner = opts.generate ?? (generateJson as (o: GenerateJsonOptions) => Promise<GenerateJsonResult<unknown>>);
  let result: GenerateJsonResult<unknown>;
  try {
    result = await runner({
      schema: AI_ANALYSIS_SCHEMA,
      messages,
      maxTokens: 3200,
      temperature: 0.2,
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
        };
        const criteriaById = new Map(gridForVersion(outcome.gridVersion).criteria.map((c) => [c.id, c]));
        canonicalizeRefs(raw, criteriaById);
        return validateSemantics(raw, outcome, lost);
      },
      timeoutMs: opts.timeoutMs,
      totalTimeoutMs: opts.totalTimeoutMs,
      fetchImpl: opts.fetchImpl,
      now: opts.now,
      env: opts.env,
    } as GenerateJsonOptions);
  } catch (error) {
    return rulesOnlyAnalysis(`Erreur interne pendant l’analyse IA : ${error instanceof Error ? error.message : String(error)}`, Date.now() - started, generatedAt);
  }

  const elapsed = opts.now ? Math.max(0, opts.now().getTime() - started) : Math.max(0, Date.now() - started);
  if (!result.ok) {
    let reason: string;
    if (result.reason === 'off') {
      reason = 'Analyse IA désactivée (mode off ou aucun fournisseur configuré).';
    } else if (result.reason === 'invalid_schema') {
      reason = `La réponse IA n’a pas respecté le schéma imposé : ${result.error}`;
    } else {
      reason = `Aucun fournisseur IA n’a répondu : ${result.error}`;
    }
    const fallback = rulesOnlyAnalysis(reason, elapsed, generatedAt);
    const attempts = (result as unknown as { attempts?: Array<{ provider: string; attempt: number; ok: boolean; httpStatus?: number; error?: string }> }).attempts;
    if (Array.isArray(attempts) && attempts.length > 0) {
      fallback.attemptNotes = attempts.map((a) =>
        `${a.provider}#${a.attempt} ${a.ok ? 'ok' : 'échec'}${a.httpStatus ? ` HTTP ${a.httpStatus}` : ''}${a.error ? ` : ${String(a.error).slice(0, 180)}` : ''}`,
      );
    }
    return fallback;
  }

  const raw = result.data as RawAiAnalysis;
  const homepage: AiHomepageReading = {
    promise: normalizeStatement(raw.homepage.promise),
    clarity10s: normalizeStatement(raw.homepage.clarity10s),
    jargon: normalizeStatement(raw.homepage.jargon),
    clichesIA: normalizeStatement(raw.homepage.clichesIA),
    missingToBelieve: normalizeStatement(raw.homepage.missingToBelieve),
  };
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
    qualitative: normalizeQualitative(raw.qualitative),
  };
  return analysis;
}
