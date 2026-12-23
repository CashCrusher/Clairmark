import type {
  AiActionItem,
  AiAnalysis,
  AiAnalysisOk,
  AiAnalysisRulesOnly,
  AiCitation,
  AiHomepageReading,
  AuditOutcome,
  GridCriterion,
} from '../domain';
import { gridForVersion } from '../grid-registry';
import { effortLabel } from '../scoring';
import { generateJson, type GenerateJsonOptions, type GenerateJsonResult } from './router';
import type { JsonSchema } from './schema';

/**
 * Analyse IA du rapport Clairmark. L'IA ne note jamais : elle commente uniquement
 * les preuves déjà mesurées par le moteur, avec un critère de rattachement
 * obligatoire pour chaque phrase factuelle. Toute réponse invalide est rejetée.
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
    text: { type: 'string', minLength: 12, maxLength: 420 },
    refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 1, maxItems: 4 },
  },
  required: ['text', 'refs'],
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
      minItems: 1,
      maxItems: 26,
      items: {
        type: 'object',
        properties: {
          criterionId: { type: 'string', minLength: 1, maxLength: 80 },
          text: { type: 'string', minLength: 12, maxLength: 360 },
          refs: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 80 }, minItems: 1, maxItems: 3 },
        },
        required: ['criterionId', 'text', 'refs'],
        additionalProperties: false,
      },
    },
  },
  required: ['homepage', 'summary', 'actionPlan'],
  additionalProperties: false,
};

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function buildEvidencePacket(outcome: AuditOutcome, lost: LostCriterion[], level: number): string {
  const grid = gridForVersion(outcome.gridVersion);
  const byId = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const noteMax = level === 0 ? 130 : level === 1 ? 90 : 55;
  const extractMax = level === 0 ? 100 : level === 1 ? 70 : 0;
  const criteria = grid.criteria.map((def) => {
    const result = byId.get(def.id);
    if (!result) return null;
    const firstEvidence = result.evidence.find((e) => e.type !== 'capture' && e.extract.trim());
    const extrait = extractMax > 0 && firstEvidence ? clip(firstEvidence.extract, extractMax) : undefined;
    return {
      id: def.id,
      label: clip(def.label, 45),
      points: def.points,
      earned: result.earned,
      state: result.state,
      note: clip(result.note, noteMax),
      ...(extrait ? { extrait } : {}),
    };
  });
  const pages = outcome.pages.slice(0, 5).map((page) => ({
    url: clip(page.url, 100),
    role: page.role,
    title: clip(page.title || '', 70),
  }));
  return JSON.stringify({
    domaine: outcome.pages[0]?.url ? new URL(outcome.pages[0].url).hostname : undefined,
    grille: grid.label,
    score_moteur: `${outcome.score}/100`,
    bande: outcome.band,
    pages,
    criteres: criteria.filter(Boolean),
    criteres_perdus_ordonnes: lost.map((l) => ({
      id: l.criterionId,
      gain: l.gain,
      effort: l.effort,
    })),
  });
}

export function buildAnalysisMessages(outcome: AuditOutcome, lost: LostCriterion[]) {
  const lostIds = lost.map((l) => l.criterionId);
  // Pollinations Classic plafonne le prompt total à 16 000 caractères : le paquet
  // de preuves est compacté par paliers jusqu'à tenir sous 14 500 caractères.
  let packet = buildEvidencePacket(outcome, lost, 0);
  const buildUser = (p: string): string =>
    [
      'Analyse le rapport ci-dessous et renvoie UNIQUEMENT un objet JSON valide, sans texte avant ni après, conforme exactement à ce schéma :',
      '{',
      '  "homepage": {',
      '    "promise": {"text": "...", "refs": ["id"]},',
      '    "clarity10s": {"text": "...", "refs": ["id"]},',
      '    "jargon": {"text": "...", "refs": ["id"]},',
      '    "clichesIA": {"text": "...", "refs": ["id"]},',
      '    "missingToBelieve": {"text": "...", "refs": ["id"]}',
      '  },',
      '  "summary": [{"text": "...", "refs": ["id"]}, {"text": "...", "refs": ["id"]}, {"text": "...", "refs": ["id"]}],',
      '  "actionPlan": [{"criterionId": "id_perdu", "text": "...", "refs": ["id_perdu"]}]',
      '}',
      '',
      'Consignes :',
      '- homepage.promise : promesse de la page d’accueil claire ou non, d’après les preuves.',
      '- homepage.clarity10s : ce qu’un acheteur comprend en dix secondes.',
      '- homepage.jargon : jargon présent ou absent, avec les mots réellement observés dans les preuves.',
      '- homepage.clichesIA : clichés de site fait par IA réellement observés (formules vagues, superlatifs, design générique) ou leur absence.',
      '- homepage.missingToBelieve : ce qui manque concrètement pour croire la promesse, uniquement parmi les critères et preuves fournis.',
      '- summary : exactement 3 phrases de synthèse en français simple.',
      '- actionPlan : reprend TOUS les critères réellement perdus de "criteres_perdus_ordonnes", dans cet ordre (du plus rentable au moins rentable), avec le même id dans criterionId et dans refs ; texte = action concrète et personnalisée, sans inventer de fait.',
      '- Chaque "refs" ne contient que des ids présents dans "criteres". Pour un critère non mesuré (state "non_verifiable"), précise "non mesuré" dans le texte.',
      '',
      `Ids perdus dans l’ordre imposé : ${lostIds.join(', ') || 'aucun'}`,
      '',
      'PAQUET DE PREUVES MESURÉES :',
      p,
    ].join('\n');
  for (let level = 1; level <= 2; level += 1) {
    if (buildUser(packet).length <= 14_500) break;
    packet = buildEvidencePacket(outcome, lost, level);
  }
  const system = [
    'Tu es le relecteur qualitatif de Clairmark, un audit de preuve sociale.',
    'RÈGLE ABSOLUE : tu ne notes pas et tu ne modifies jamais le score. Tu commentes uniquement les faits déjà mesurés dans le paquet de preuves.',
    'Chaque phrase factuelle doit citer un ou plusieurs criterionId présents dans le paquet, dans le champ "refs".',
    'Si une preuve manque pour conclure, écris que c’est non mesuré et ne conclus pas. N’invente aucun chiffre, aucun nom, aucun témoignage, aucune date, aucun élément absent des preuves.',
    'N’utilise jamais un score différent de score_moteur. Tu peux dire "le score moteur est de X/100" uniquement avec la valeur fournie.',
    'Français simple, phrases courtes, ton professionnel et direct, sans jargon inutile.',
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
}

const NON_VERIFIABLE_PATTERN = /non mesur|non vérif|non verif|indisponible|non mesurable|pas de preuve|aucune preuve/i;

function canonicalRef(ref: string, known: Map<string, GridCriterion>): string {
  const trimmed = ref.trim().replace(/[.,;:]+$/, '');
  if (known.has(trimmed)) return trimmed;
  // Réparation déterministe d'un préfixe dupliqué par le petit modèle (ex. cp.cp.xxx → cp.xxx).
  const duplicated = trimmed.match(/^([a-z0-9-]+)\.\1\.(.+)$/i);
  if (duplicated) {
    const candidate = `${duplicated[1]}.${duplicated[2]}`;
    if (known.has(candidate)) return candidate;
  }
  return trimmed;
}

function canonicalizeRefs(raw: RawAiAnalysis, criteriaById: Map<string, GridCriterion>): void {
  const fixStatement = (statement: RawStatement): void => {
    statement.refs = [...new Set(statement.refs.map((ref) => canonicalRef(ref, criteriaById)))];
  };
  fixStatement(raw.homepage.promise);
  fixStatement(raw.homepage.clarity10s);
  fixStatement(raw.homepage.jargon);
  fixStatement(raw.homepage.clichesIA);
  fixStatement(raw.homepage.missingToBelieve);
  raw.summary.forEach(fixStatement);
  for (const item of raw.actionPlan) {
    item.criterionId = canonicalRef(item.criterionId, criteriaById);
    fixStatement(item);
  }
}

function validateSemantics(raw: RawAiAnalysis, outcome: AuditOutcome, lost: LostCriterion[]): string[] {
  const errors: string[] = [];
  const grid = gridForVersion(outcome.gridVersion);
  const criteriaById = new Map<string, GridCriterion>(grid.criteria.map((c) => [c.id, c]));
  const resultsById = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const lostIds = new Set(lost.map((l) => l.criterionId));

  const checkStatement = (statement: RawStatement, where: string): void => {
    if (statement.refs.length === 0) {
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
    const scoreMatches = [...statement.text.matchAll(/(\d{1,3})\s*\/\s*100/g)];
    for (const match of scoreMatches) {
      if (Number(match[1]) !== outcome.score) {
        errors.push(`${where} : score "${match[0]}" différent du score moteur ${outcome.score}/100`);
      }
    }
  };

  checkStatement(raw.homepage.promise, 'homepage.promise');
  checkStatement(raw.homepage.clarity10s, 'homepage.clarity10s');
  checkStatement(raw.homepage.jargon, 'homepage.jargon');
  checkStatement(raw.homepage.clichesIA, 'homepage.clichesIA');
  checkStatement(raw.homepage.missingToBelieve, 'homepage.missingToBelieve');
  if (raw.summary.length !== 3) errors.push('summary : exactement 3 phrases attendues');
  raw.summary.forEach((s, i) => checkStatement(s, `summary[${i}]`));
  raw.actionPlan.forEach((item, i) => {
    if (!lostIds.has(item.criterionId)) {
      errors.push(`actionPlan[${i}] : "${item.criterionId}" n’est pas un critère perdu`);
      return;
    }
    if (!item.refs.includes(item.criterionId)) {
      errors.push(`actionPlan[${i}] : refs doit contenir "${item.criterionId}"`);
    }
    checkStatement({ text: item.text, refs: item.refs }, `actionPlan[${i}]`);
  });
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
        refs: [...new Set(aiItem.refs)],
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
  return { text: statement.text.trim(), refs: [...new Set(statement.refs)] };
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
  const messages = buildAnalysisMessages(outcome, lost);
  const runner = opts.generate ?? (generateJson as (o: GenerateJsonOptions) => Promise<GenerateJsonResult<unknown>>);
  let result: GenerateJsonResult<unknown>;
  try {
    result = await runner({
      schema: AI_ANALYSIS_SCHEMA,
      messages,
      maxTokens: 1600,
      temperature: 0.2,
      validate: (data) => {
        const typed = data as RawAiAnalysis;
        const raw = {
          homepage: {
            promise: typed.homepage.promise,
            clarity10s: typed.homepage.clarity10s,
            jargon: typed.homepage.jargon,
            clichesIA: typed.homepage.clichesIA,
            missingToBelieve: typed.homepage.missingToBelieve,
          },
          summary: typed.summary,
          actionPlan: typed.actionPlan,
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
    return rulesOnlyAnalysis(reason, elapsed, generatedAt);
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
  };
  return analysis;
}
