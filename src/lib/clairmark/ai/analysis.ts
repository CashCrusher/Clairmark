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

function buildEvidencePacket(outcome: AuditOutcome, lost: LostCriterion[]): string {
  const grid = gridForVersion(outcome.gridVersion);
  const byId = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const criteria = grid.criteria.map((def) => {
    const result = byId.get(def.id);
    if (!result) return null;
    const evidence = result.evidence
      .filter((e) => e.type !== 'capture')
      .slice(0, 2)
      .map((e) => ({
        type: e.type,
        sourceUrl: clip(e.sourceUrl, 180),
        position: e.position ? clip(e.position, 100) : undefined,
        extract: clip(e.extract, 220),
      }));
    return {
      criterionId: def.id,
      label: def.label,
      pillar: def.pillarId,
      points: def.points,
      earned: result.earned,
      state: result.state,
      note: clip(result.note, 240),
      evidence,
    };
  });
  const pages = outcome.pages.map((page) => ({
    url: clip(page.url, 180),
    role: page.role,
    title: clip(page.title || '', 120),
    wordCount: page.wordCount,
    httpStatus: page.httpStatus,
  }));
  return JSON.stringify(
    {
      domaine: outcome.pages[0]?.url ? new URL(outcome.pages[0].url).hostname : undefined,
      grille: grid.label,
      score_moteur: `${outcome.score}/100`,
      bande: outcome.band,
      pages,
      criteres: criteria.filter(Boolean),
      criteres_perdus_ordenances: lost.map((l) => ({
        criterionId: l.criterionId,
        label: l.label,
        pillar: l.pillarLabel,
        gain: l.gain,
        effort: l.effort,
        note: clip(l.note, 200),
        piste_regle: clip(l.fixExample, 200),
      })),
    },
    null,
    1,
  );
}

export function buildAnalysisMessages(outcome: AuditOutcome, lost: LostCriterion[]) {
  const packet = buildEvidencePacket(outcome, lost);
  const lostIds = lost.map((l) => l.criterionId);
  const system = [
    'Tu es le relecteur qualitatif de Clairmark, un audit de preuve sociale.',
    'RÈGLE ABSOLUE : tu ne notes pas et tu ne modifies jamais le score. Tu commentes uniquement les faits déjà mesurés dans le paquet de preuves.',
    'Chaque phrase factuelle doit citer un ou plusieurs criterionId présents dans le paquet, dans le champ "refs".',
    'Si une preuve manque pour conclure, écris que c’est non mesuré et ne conclus pas. N’invente aucun chiffre, aucun nom, aucun témoignage, aucune date, aucun élément absent des preuves.',
    'N’utilise jamais un score différent de score_moteur. Tu peux dire "le score moteur est de X/100" uniquement avec la valeur fournie.',
    'Français simple, phrases courtes, ton professionnel et direct, sans jargon inutile.',
  ].join(' ');
  const user = [
    'Analyse le rapport ci-dessous et renvoie UNIQUEMENT un objet JSON valide, sans texte avant ni après, conforme exactement à ce schéma :',
    '{',
    '  "homepage": {',
    '    "promise": {"text": "...", "refs": ["criterionId"]},',
    '    "clarity10s": {"text": "...", "refs": ["criterionId"]},',
    '    "jargon": {"text": "...", "refs": ["criterionId"]},',
    '    "clichesIA": {"text": "...", "refs": ["criterionId"]},',
    '    "missingToBelieve": {"text": "...", "refs": ["criterionId"]}',
    '  },',
    '  "summary": [{"text": "...", "refs": ["criterionId"]}, {"text": "...", "refs": ["criterionId"]}, {"text": "...", "refs": ["criterionId"]}],',
    '  "actionPlan": [{"criterionId": "criterionId_perdu", "text": "...", "refs": ["criterionId_perdu"]}]',
    '}',
    '',
    'Consignes de contenu :',
    '- homepage.promise : la promesse de la page d’accueil est-elle claire ou non, d’après les preuves ?',
    '- homepage.clarity10s : ce qu’un acheteur comprend en dix secondes.',
    '- homepage.jargon : le jargon présent ou absent, avec les mots réellement observés dans les preuves.',
    '- homepage.clichesIA : les clichés de site fait par IA réellement observés (formules vagues, superlatifs, design générique) ou leur absence.',
    '- homepage.missingToBelieve : ce qui manque concrètement pour croire la promesse, uniquement parmi les critères et preuves fournis.',
    '- summary : exactement 3 phrases de synthèse en français simple.',
    '- actionPlan : reprend TOUS les critères réellement perdus listés dans "criteres_perdus_ordenances", dans cet ordre (du plus rentable au moins rentable), avec le même criterionId ; texte = action concrète et personnalisée, sans inventer de fait. Si un critère n’a pas de preuve exploitable, dis-le et rattache quand même son criterionId.',
    '- Tous les "refs" doivent être des criterionId présents dans "criteres". Pour un critère non mesuré (state "non_verifiable"), précise "non mesuré" dans le texte.',
    '',
    `Critères perdus à traiter (ids dans l’ordre imposé) : ${lostIds.join(', ') || 'aucun'}`,
    '',
    'PAQUET DE PREUVES MESURÉES :',
    packet,
  ].join('\n');
  return [
    { role: 'system' as const, content: system },
    { role: 'user' as const, content: user },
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
