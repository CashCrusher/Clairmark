import type { AiAnalysis, AuditOutcome, Effort, EvidenceDraft } from './domain';
import { gridForVersion } from './grid-registry';
import { effortLabel } from './scoring';

/**
 * Plan d'action personnalisé par pilier, priorisé par points gagnables.
 *
 * Le plan est construit à partir des résultats réels de l'audit :
 * - gain = points de la grille de l'audit encore perdus sur un critère évaluable
 *   (jamais inventé, jamais extrapolé) ;
 * - constat = note et preuves réelles du moteur ;
 * - correctif = formulation IA déjà validée par le routeur (audit.aiAnalysis.actionPlan),
 *   sinon repli sur l'exemple de correction des règles du critère ;
 * - date = date de génération de l'analyse IA, à défaut date de l'audit.
 *
 * L'IA ne note jamais : elle ne peut ni changer le score ni la grille.
 */

export interface AdviceItem {
  criterionId: string;
  label: string;
  pillarId: string;
  pillarLabel: string;
  /** Rang global, 1 = plus gros gain de points. */
  priority: number;
  /** Points encore gagnables sur ce critère, lus dans la grille de l'audit. */
  gain: number;
  earned: number;
  max: number;
  effort: Effort;
  effortLabel: string;
  /** Constat réel de l'audit (note du critère). */
  note: string;
  /** Correctif concret à faire. */
  fix: string;
  fixSource: 'ia' | 'regles';
  evidence: EvidenceDraft[];
}

export interface AdvicePillar {
  pillarId: string;
  label: string;
  earned: number;
  max: number;
  gain: number;
  items: AdviceItem[];
}

export interface AdvicePlan {
  domain: string;
  score: number;
  /** Date de l'audit (ISO). */
  auditedAt: string;
  /** Date de génération des conseils (ISO). */
  generatedAt: string;
  source: 'ia' | 'regles';
  providerLabel: string | null;
  totalGain: number;
  pillars: AdvicePillar[];
}

export interface AdviceInput {
  outcome: Pick<AuditOutcome, 'score' | 'gridVersion' | 'criteria' | 'subscores'>;
  domain: string;
  auditedAt: string;
  aiAnalysis?: AiAnalysis;
}

const EFFORT_ORDER: Record<Effort, number> = { faible: 0, moyen: 1, eleve: 2 };

export function buildAdvicePlan(input: AdviceInput): AdvicePlan {
  const grid = gridForVersion(input.outcome.gridVersion);
  const results = new Map(input.outcome.criteria.map((c) => [c.criterionId, c]));
  const aiPlan = input.aiAnalysis?.status === 'ok' ? input.aiAnalysis.actionPlan : [];
  const aiByCriterion = new Map(aiPlan.map((item) => [item.criterionId, item]));
  const order = new Map(grid.criteria.map((c, index) => [c.id, index]));
  const pillarLabel = new Map(grid.pillars.map((p) => [p.id, p.label]));

  const rows = grid.criteria
    .map((def) => {
      const result = results.get(def.id);
      if (!result || result.state === 'non_verifiable') return null;
      const gain = Math.max(0, def.points - result.earned);
      if (gain <= 0) return null;
      const aiItem = aiByCriterion.get(def.id);
      const aiFix = aiItem?.source === 'ia' ? aiItem.action.trim() : '';
      const fix = aiFix || def.fixExample;
      const evidence = result.evidence
        .filter((e) => e.extract.trim() || e.sourceUrl.trim() || Boolean(e.image))
        .slice(0, 2)
        .map((e) => ({ ...e }));
      return {
        criterionId: def.id,
        label: def.label,
        pillarId: def.pillarId,
        pillarLabel: pillarLabel.get(def.pillarId) ?? def.pillarId,
        gain,
        earned: result.earned,
        max: def.points,
        effort: def.effort,
        effortLabel: effortLabel(def.effort),
        note: result.note,
        fix,
        fixSource: aiFix ? ('ia' as const) : ('regles' as const),
        evidence,
        _order: order.get(def.id) ?? 0,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((a, b) => b.gain - a.gain || EFFORT_ORDER[a.effort] - EFFORT_ORDER[b.effort] || a._order - b._order);

  // Rang global par points gagnables décroissants, conservé dans chaque pilier.
  const globalRank = new Map(rows.map((row, index) => [row.criterionId, index + 1]));
  const pillars: AdvicePillar[] = [];
  for (const def of grid.pillars) {
    const sub = input.outcome.subscores.find((s) => s.pillarId === def.id);
    const items: AdviceItem[] = [];
    for (const row of rows) {
      if (row.pillarId !== def.id) continue;
      const { _order, ...rest } = row;
      void _order;
      items.push({ ...rest, priority: globalRank.get(row.criterionId) ?? 0 });
    }
    if (items.length === 0) continue;
    pillars.push({
      pillarId: def.id,
      label: def.label,
      earned: sub?.earned ?? items.reduce((sum, item) => sum + item.earned, 0),
      max: sub?.max ?? def.points,
      gain: items.reduce((sum, item) => sum + item.gain, 0),
      items,
    });
  }

  const aiOk = input.aiAnalysis && input.aiAnalysis.status === 'ok' ? input.aiAnalysis : null;
  const generatedAt = aiOk ? aiOk.generatedAt : input.auditedAt;
  return {
    domain: input.domain,
    score: input.outcome.score,
    auditedAt: input.auditedAt,
    generatedAt,
    source: aiOk ? 'ia' : 'regles',
    providerLabel: aiOk ? aiOk.providerLabel : null,
    totalGain: rows.reduce((sum, row) => sum + row.gain, 0),
    pillars,
  };
}

/**
 * Seul un membre connecté de l'organisation propriétaire de l'audit, sur une
 * offre Pro ou Agence, voit les conseils en clair. Visiteurs, comptes gratuits
 * et membres d'une autre organisation reçoivent la version floutée.
 */
export function canViewAdvice(params: {
  viewerOrgId: string | null | undefined;
  ownerOrgId: string | null | undefined;
  viewerPlan: string | null | undefined;
}): boolean {
  if (!params.viewerOrgId || !params.ownerOrgId) return false;
  if (params.viewerOrgId !== params.ownerOrgId) return false;
  return params.viewerPlan === 'pro' || params.viewerPlan === 'agence';
}
