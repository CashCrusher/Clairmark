import type { GridCriterion, GridVersion, Pillar } from '@/lib/clairmark/domain';
import type { ScoreBand } from '@/lib/clairmark/scoring';
import type { PlanLimits } from '@/lib/clairmark/plans';
import type { Locale } from './config';
import { translate } from './translate';

/** Traduit un libellé de grille/plan/verdict à l'affichage (clé = texte français). */
export function localizeText(locale: Locale, value: string): string {
  return translate(locale, value);
}

export function localizeCriterion(locale: Locale, criterion: GridCriterion): GridCriterion {
  if (locale === 'fr') return criterion;
  return {
    ...criterion,
    label: translate(locale, criterion.label),
    description: translate(locale, criterion.description),
    fixExample: translate(locale, criterion.fixExample),
    expectedEvidence: translate(locale, criterion.expectedEvidence),
  };
}

export function localizePillar(locale: Locale, pillar: Pillar): Pillar {
  if (locale === 'fr') return pillar;
  return {
    ...pillar,
    label: translate(locale, pillar.label),
    summary: translate(locale, pillar.summary),
  };
}

export function localizeGrid(locale: Locale, grid: GridVersion): GridVersion {
  if (locale === 'fr') return grid;
  return {
    ...grid,
    label: grid.label ? translate(locale, grid.label) : grid.label,
    pillars: grid.pillars.map((p) => localizePillar(locale, p)),
    criteria: grid.criteria.map((c) => localizeCriterion(locale, c)),
  };
}

export function localizeBand(locale: Locale, band: ScoreBand): ScoreBand {
  if (locale === 'fr') return band;
  return {
    ...band,
    label: translate(locale, band.label),
    hint: translate(locale, band.hint),
  };
}

export function localizePlan(locale: Locale, plan: PlanLimits): PlanLimits {
  if (locale === 'fr') return plan;
  return {
    ...plan,
    label: translate(locale, plan.label),
    summary: translate(locale, plan.summary),
    proFeatures: plan.proFeatures.map((f) => translate(locale, f)),
  };
}

/** Libellé traduit d'un critère (v2/v3) par son identifiant, si connu. */
export function criterionLabelFor(locale: Locale, criterionId: string, fallback: string): string {
  return locale === 'fr' ? fallback : translate(locale, fallback);
}

export function effortLabelFor(locale: Locale, effort: string): string {
  const map: Record<string, string> = { faible: 'Faible', moyen: 'Moyen', eleve: 'Élevé', 'élevé': 'Élevé' };
  return translate(locale, map[effort] ?? effort);
}
