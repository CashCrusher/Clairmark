import type { AuditOutcome, CriterionResult } from '../domain';
import { ALL_CRITERIA_BY_ID as CRITERIA_BY_ID, gridForVersion } from '../grid-registry';
import type { AuditDetails } from '../storage/repo';

/** Reconstruit la vue « outcome » d'un audit terminé à partir des constats persistés. */
export function outcomeFromDetails(details: AuditDetails): AuditOutcome | null {
  const { audit, findings } = details;
  if (audit.status !== 'termine' || audit.score === null || !audit.band) return null;
  const grid = gridForVersion(audit.gridVersion);
  const byCriterion = new Map(findings.map((f) => [f.criterionId, f]));
  const criteria: CriterionResult[] = grid.criteria.map((def) => {
    const finding = byCriterion.get(def.id);
    const earned = finding?.earned ?? 0;
    const state = finding?.state ?? 'absent';
    return {
      criterionId: def.id,
      state,
      earned,
      max: def.points,
      recoverable: state === 'non_verifiable' ? 0 : Math.max(0, def.points - earned),
      note: finding?.note ?? 'Critère non évalué.',
      evidence: (finding?.evidence ?? []).map((e) => ({
        type: e.type,
        sourceUrl: e.sourceUrl,
        extract: e.extract,
        selector: e.selector,
        position: e.position,
        image: e.image,
        device: e.device,
      })),
    };
  });
  return {
    score: audit.score,
    band: audit.band,
    gridVersion: audit.gridVersion,
    criteria,
    subscores: audit.subscores,
    topBrakes: audit.topBrakes,
    pages: audit.pages,
    links: [],
    render: audit.render,
  };
}

export function fixForCriterion(criterionId: string): string {
  return CRITERIA_BY_ID.get(criterionId)?.fixExample ?? '';
}
