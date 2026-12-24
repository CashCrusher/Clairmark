import type { GridCriterion, GridVersion, Pillar } from './domain';
import { GRID_V2 } from './grid';
import { GRID_V3 } from './grid-v3';
import { GRID_V4 } from './grid-v4';
import { CRITERIA_BY_ID as V2_CRITERIA_BY_ID, PILLARS as V2_PILLARS } from './grid';
import { CRITERIA_BY_ID as V3_CRITERIA_BY_ID, PILLARS as V3_PILLARS } from './grid-v3';
import { CRITERIA_BY_ID as V4_CRITERIA_BY_ID, PILLARS as V4_PILLARS } from './grid-v4';

/**
 * Registre multi-versions : sert à relire les audits historiques (v2, v3) et
 * les actions déjà cochées, sans jamais modifier une grille archivée.
 * La grille en vigueur est la v4 (grid-v4.ts).
 */
export const ALL_GRID_VERSIONS = [GRID_V2, GRID_V3, GRID_V4] as const;

export const ACTIVE_GRID = GRID_V4;

export const ALL_CRITERIA_BY_ID: ReadonlyMap<string, GridCriterion> = new Map([
  ...V2_CRITERIA_BY_ID,
  ...V3_CRITERIA_BY_ID,
  ...V4_CRITERIA_BY_ID,
]);

export const ALL_PILLARS_BY_ID: ReadonlyMap<string, Pillar> = new Map([
  ...V2_PILLARS.map((p) => [p.id, p] as const),
  ...V3_PILLARS.map((p) => [p.id, p] as const),
  ...V4_PILLARS.map((p) => [p.id, p] as const),
]);

/** Grille d’un audit selon sa version enregistrée : v2 et v3 conservées, v4 par défaut. */
export function gridForVersion(version: string | undefined): GridVersion {
  if (version === GRID_V4.version) return GRID_V4;
  if (version === GRID_V3.version) return GRID_V3;
  return GRID_V2;
}
