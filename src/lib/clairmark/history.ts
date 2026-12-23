import type { Audit, Finding, PillarId } from './domain';
import { CRITERIA_BY_ID, PILLARS } from './grid-v3';

/**
 * Comparaison honnête entre deux audits d'un même site : seuls les critères
 * présents dans les deux audits ET dans la grille en vigueur sont comparés.
 * Un critère disparu de la grille (ou absent d'un des deux audits) n'est pas
 * comparé : aucun chiffre n'est inventé.
 */

export interface CriterionDelta {
  criterionId: string;
  pillarId: PillarId;
  before: number;
  after: number;
  delta: number;
}

export interface PillarDelta {
  pillarId: PillarId;
  label: string;
  before: number;
  after: number;
  delta: number;
}

export interface AuditComparison {
  comparable: boolean;
  comparedCriteria: number;
  skippedCriteria: string[];
  criteria: CriterionDelta[];
  pillars: PillarDelta[];
  totalDelta: number;
}

export function compareAuditFindings(before: Finding[], after: Finding[]): AuditComparison {
  const beforeMap = new Map(before.map((f) => [f.criterionId, f]));
  const afterMap = new Map(after.map((f) => [f.criterionId, f]));
  const ids = new Set([...beforeMap.keys(), ...afterMap.keys()]);
  const criteria: CriterionDelta[] = [];
  const skippedCriteria: string[] = [];

  for (const id of ids) {
    const def = CRITERIA_BY_ID.get(id);
    const b = beforeMap.get(id);
    const a = afterMap.get(id);
    // Critère inconnu de la grille en vigueur ou absent d'un des deux audits : pas de comparaison.
    if (!def || !b || !a) {
      skippedCriteria.push(id);
      continue;
    }
    criteria.push({
      criterionId: id,
      pillarId: def.pillarId,
      before: b.earned,
      after: a.earned,
      delta: a.earned - b.earned,
    });
  }

  const pillars: PillarDelta[] = PILLARS.map((pillar) => {
    const rows = criteria.filter((c) => c.pillarId === pillar.id);
    const beforeSum = rows.reduce((s, c) => s + c.before, 0);
    const afterSum = rows.reduce((s, c) => s + c.after, 0);
    return {
      pillarId: pillar.id,
      label: pillar.label,
      before: beforeSum,
      after: afterSum,
      delta: afterSum - beforeSum,
    };
  });

  return {
    comparable: criteria.length > 0,
    comparedCriteria: criteria.length,
    skippedCriteria: skippedCriteria.sort(),
    criteria,
    pillars,
    totalDelta: criteria.reduce((s, c) => s + c.delta, 0),
  };
}

/** Construit la série chronologique (ancien → récent) des audits terminés pour la courbe. */
export function scoreHistory(audits: Audit[]): { auditId: string; date: string; score: number }[] {
  return audits
    .filter((a) => a.status === 'termine' && a.score !== null)
    .slice()
    .sort((a, b) => new Date(a.completedAt ?? a.createdAt).getTime() - new Date(b.completedAt ?? b.createdAt).getTime())
    .map((a) => ({ auditId: a.id, date: a.completedAt ?? a.createdAt, score: a.score as number }));
}
