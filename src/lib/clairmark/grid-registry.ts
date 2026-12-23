import type { GridCriterion, GridVersion, Pillar } from './domain';
import { GRID_V2 } from './grid';
import { GRID_V3 } from './grid-v3';
import { CRITERIA_BY_ID as V2_CRITERIA_BY_ID, PILLARS as V2_PILLARS } from './grid';
import { CRITERIA_BY_ID as V3_CRITERIA_BY_ID, PILLARS as V3_PILLARS } from './grid-v3';

/**
 * Registre multi-versions : sert uniquement à relire les audits historiques
 * (v2) et les actions déjà cochées, sans jamais modifier la grille v2.
 * La grille en vigueur reste la v3 (grid-v3.ts).
 */
export const ALL_GRID_VERSIONS = [GRID_V2, GRID_V3] as const;

export const ALL_CRITERIA_BY_ID: ReadonlyMap<string, GridCriterion> = new Map([
  ...V2_CRITERIA_BY_ID,
  ...V3_CRITERIA_BY_ID,
]);

export const ALL_PILLARS_BY_ID: ReadonlyMap<string, Pillar> = new Map([
  ...V2_PILLARS.map((p) => [p.id, p] as const),
  ...V3_PILLARS.map((p) => [p.id, p] as const),
]);

/** Grille d’un audit selon sa version enregistrée : v2 conservée, v3 par défaut. */
export function gridForVersion(version: string | undefined): GridVersion {
  return version === GRID_V3.version ? GRID_V3 : GRID_V2;
}
