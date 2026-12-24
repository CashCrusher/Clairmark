import type {
  CriterionResult,
  Effort,
  PillarId,
  PillarScore,
  ScoreBandId,
  TopBrake,
} from './domain';
import {
  CRITERIA,
  CRITERIA_BY_ID,
  GRID_VERSION,
  MAX_SCORE,
  PILLARS,
  profileFor,
  type SiteType,
} from './grid-v4';

/** Seuils officiels (identiques à la v2 et à la v3, documentés). */
export interface ScoreBand {
  id: ScoreBandId;
  label: string;
  min: number;
  max: number;
  /** Variable CSS de couleur (toujours accompagnée du libellé). */
  tone: 'success' | 'warning' | 'critical';
  hint: string;
}

export const SCORE_BANDS: readonly ScoreBand[] = [
  {
    id: 'solide',
    label: 'Solide',
    min: 70,
    max: 100,
    tone: 'success',
    hint: 'Les preuves rassurent. Entretenez-les et datez les mises à jour.',
  },
  {
    id: 'a-renforcer',
    label: 'À renforcer',
    min: 40,
    max: 69,
    tone: 'warning',
    hint: 'La base est là. Trois corrections ciblées changent déjà la perception.',
  },
  {
    id: 'critique',
    label: 'Critique',
    min: 0,
    max: 39,
    tone: 'critical',
    hint: 'La confiance manque à la première visite. Commencez par les gains rapides.',
  },
] as const;

/**
 * Plancher de crédibilité (grille v2 uniquement, historique) : documenté pour
 * relire les anciens audits, jamais appliqué en v4.
 */
export const NAMED_PROOF_FLOOR = 40;
export const NAMED_PROOF_CRITERION = 'pr.temoignages-nominatifs';

export function bandForScore(score: number): ScoreBand {
  const s = clamp(Math.round(score), 0, MAX_SCORE);
  return (
    SCORE_BANDS.find((b) => s >= b.min && s <= b.max) ?? SCORE_BANDS[SCORE_BANDS.length - 1]
  );
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Un score s'affiche toujours avec son libellé, jamais la couleur seule. */
export function scoreWithLabel(score: number): string {
  return `${Math.round(score)}/100 · ${bandForScore(score).label}`;
}

const EFFORT_WEIGHT: Record<Effort, number> = { faible: 1, moyen: 2, eleve: 3 };
const EFFORT_LABEL: Record<Effort, string> = { faible: 'effort faible', moyen: 'effort moyen', eleve: 'effort élevé' };

export function effortLabel(effort: Effort): string {
  return EFFORT_LABEL[effort];
}

/** État d'un critère à partir des points obtenus. */
export function stateFor(earned: number, max: number): CriterionResult['state'] {
  if (earned >= max) return 'conforme';
  if (earned > 0) return 'partiel';
  return 'absent';
}

/** Sous-scores par pilier : seuls les critères réellement mesurés comptent dans le maximum. */
export function pillarScores(criteria: CriterionResult[]): PillarScore[] {
  const byId = new Map(criteria.map((c) => [c.criterionId, c]));
  return PILLARS.map((pillar) => {
    const rows = CRITERIA.filter((c) => c.pillarId === pillar.id);
    const measured = rows.filter((c) => byId.get(c.id)?.state !== 'non_verifiable');
    const earned = measured.reduce((sum, c) => sum + (byId.get(c.id)?.earned ?? 0), 0);
    const max = measured.reduce((sum, c) => sum + c.points, 0);
    const recoverable = Math.max(0, max - earned);
    const band = bandForScore(max > 0 ? (earned / max) * MAX_SCORE : 0);
    return {
      pillarId: pillar.id,
      label: pillar.label,
      earned,
      max,
      recoverable,
      status: band.id,
    };
  });
}

/**
 * Total des points encore récupérables : somme exacte des points manquants par
 * critère mesuré. Un critère « non vérifiable » reste à 0 point et ne gonfle
 * jamais ce potentiel.
 */
export function recoverableTotal(criteria: CriterionResult[]): number {
  return criteria.reduce((sum, c) => {
    if (c.state === 'non_verifiable') return sum;
    const def = CRITERIA_BY_ID.get(c.criterionId);
    const max = def?.points ?? c.max;
    return sum + Math.max(0, max - c.earned);
  }, 0);
}

/**
 * Les 3 freins prioritaires : meilleur rapport gain / effort.
 * Tri déterministe : ratio gain/effort décroissant, puis gain, puis ordre de la grille.
 * Chaque frein porte un impact chiffré (`loss`) et une action concrète avec son gain (`action`).
 */
export function topBrakes(criteria: CriterionResult[], limit = 3): TopBrake[] {
  const gridOrder = new Map(CRITERIA.map((c, index) => [c.id, index]));
  const rows = criteria
    .map((result) => {
      const def = CRITERIA_BY_ID.get(result.criterionId);
      if (!def) return null;
      if (result.state === 'non_verifiable') return null;
      const gain = Math.max(0, def.points - result.earned);
      if (gain <= 0) return null;
      const pillar = PILLARS.find((p) => p.id === def.pillarId);
      const action = `${def.fixExample} : +${gain} point${gain > 1 ? 's' : ''}`;
      return {
        criterionId: def.id,
        label: def.label,
        pillarLabel: pillar?.label ?? def.pillarId,
        gain,
        loss: -gain,
        effort: def.effort,
        note: result.note,
        fixExample: def.fixExample,
        action,
        evidence: result.evidence,
        _ratio: gain / EFFORT_WEIGHT[def.effort],
        _order: gridOrder.get(def.id) ?? 0,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b._ratio - a._ratio || b.gain - a.gain || a._order - b._order)
    .slice(0, limit);

  return rows.map(({ _ratio, _order, ...brake }) => {
    void _ratio;
    void _order;
    return brake;
  });
}

export interface ScoreSummary {
  score: number;
  band: ScoreBand;
  subscores: PillarScore[];
  topBrakes: TopBrake[];
  recoverable: number;
  gridVersion: string;
  siteType: SiteType;
  /** Points pondérés obtenus et maximum pondéré mesuré (avant normalisation sur 100). */
  weighted: { earned: number; max: number };
}

/**
 * Calcule le score global (100 points) à partir des critères.
 * Règles v4 :
 *  - un critère « non mesuré » (state non_verifiable) sort du dénominateur au
 *    lieu de compter 0 : il ne pénalise pas un site quand la mesure est
 *    impossible (HTML brut sans navigateur, aucune offre payante, etc.) ;
 *  - chaque pilier est pondéré selon le type de site (SaaS, e-commerce,
 *    agence, local, générique) ;
 *  - aucun plancher, aucun bonus : le score est la part des points mesurés
 *    réellement obtenus, ramenée sur 100.
 */
export function summarizeScore(criteria: CriterionResult[], siteType: SiteType = 'generic'): ScoreSummary {
  const profile = profileFor(siteType);
  let earnedW = 0;
  let maxW = 0;
  for (const c of criteria) {
    if (c.state === 'non_verifiable') continue;
    const def = CRITERIA_BY_ID.get(c.criterionId);
    if (!def) continue;
    const weight = profile.weights[def.pillarId] ?? 1;
    earnedW += c.earned * weight;
    maxW += (def.points ?? c.max) * weight;
  }
  const score = maxW > 0 ? clamp(Math.round((earnedW / maxW) * MAX_SCORE), 0, MAX_SCORE) : 0;
  return {
    score,
    band: bandForScore(score),
    subscores: pillarScores(criteria),
    topBrakes: topBrakes(criteria),
    recoverable: recoverableTotal(criteria),
    gridVersion: GRID_VERSION,
    siteType: profile.id,
    weighted: { earned: Math.round(earnedW * 100) / 100, max: Math.round(maxW * 100) / 100 },
  };
}

/** Date au format Clairmark : 22.12.2026 (toujours visible). */
export function formatAuditDate(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')}`;
}

export const BADGE_REFRESH_DAYS = 90;

/** Texte du badge public : score = chiffre le plus gros, date obligatoire. */
export function badgeText(params: { score: number; auditedAt: string | Date; now?: Date }): {
  score: string;
  date: string;
  stale: boolean;
  full: string;
} {
  const date = formatAuditDate(params.auditedAt);
  const audited = typeof params.auditedAt === 'string' ? new Date(params.auditedAt) : params.auditedAt;
  const now = params.now ?? new Date();
  const ageDays = Math.floor((now.getTime() - audited.getTime()) / 86_400_000);
  const stale = ageDays > BADGE_REFRESH_DAYS;
  const score = `${Math.round(params.score)}/100`;
  return {
    score,
    date,
    stale,
    full: `Clairmark · Audité le ${date} · ${score}${stale ? ' · à actualiser' : ''} · Calculer le vôtre →`,
  };
}

export function refreshDate(auditedAt: string | Date): Date {
  const start = typeof auditedAt === 'string' ? new Date(auditedAt) : auditedAt;
  return new Date(start.getTime() + BADGE_REFRESH_DAYS * 86_400_000);
}

export function isCriterionState(value: unknown): value is CriterionResult['state'] {
  return value === 'conforme' || value === 'partiel' || value === 'absent' || value === 'non_verifiable';
}

export function pillarIdOf(criterionId: string): PillarId | undefined {
  return CRITERIA_BY_ID.get(criterionId)?.pillarId;
}
