import type { AuditOutcome, CriterionResult } from '@/lib/clairmark/domain';
import { CRITERIA, CRITERIA_BY_ID, PILLARS } from '@/lib/clairmark/grid';
import { bandForScore } from '@/lib/clairmark/scoring';
import { CriterionRow } from './CriterionRow';
import type { CriterionView } from './CriterionRow';
import { RenderNotice } from './RenderNotice';
import { SubscoreBars } from './SubscoreBars';

export interface ReportViewProps {
  outcome: Pick<AuditOutcome, 'score' | 'band' | 'criteria' | 'subscores' | 'pages' | 'topBrakes'> & {
    render?: AuditOutcome['render'];
  };
  /** Fournit l'exemple de correction d'un critère (grille v1). */
  fixFor?: (criterionId: string) => string;
  /** Affiche les 5 sous-scores au-dessus du détail par pilier. */
  showSubscores?: boolean;
}

function toView(result: CriterionResult, fixFor?: (id: string) => string): CriterionView {
  const def = CRITERIA_BY_ID.get(result.criterionId);
  return {
    state: result.state,
    earned: result.earned,
    max: result.max,
    note: result.note,
    evidence: result.evidence,
    fixExample: fixFor ? fixFor(result.criterionId) : def?.fixExample ?? '',
  };
}

/** Rapport complet : sous-scores, puis les 18 critères regroupés par pilier. */
export function ReportView({ outcome, fixFor, showSubscores = true }: ReportViewProps) {
  const byId = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  return (
    <div className="cm-stack--lg cm-stack">
      <RenderNotice render={outcome.render} />
      {showSubscores ? (
        <section className="cm-stack" aria-labelledby="sous-scores-titre">
          <h2 id="sous-scores-titre" className="cm-h2">
            Cinq piliers, 20 points chacun
          </h2>
          <SubscoreBars subscores={outcome.subscores} />
        </section>
      ) : null}

      {PILLARS.map((pillar) => {
        const rows = CRITERIA.filter((c) => c.pillarId === pillar.id);
        const earned = rows.reduce((s, c) => s + (byId.get(c.id)?.earned ?? 0), 0);
        return (
          <section key={pillar.id} className="cm-stack" aria-labelledby={`pilier-${pillar.id}`}>
            <div className="cm-stack" style={{ gap: 6 }}>
              <h2 id={`pilier-${pillar.id}`} className="cm-h2">
                {pillar.label}{' '}
                <span className="cm-tnum" style={{ color: 'var(--cm-slate)', fontWeight: 600, fontSize: '0.65em' }}>
                  {earned}/20 · {bandForScore((earned / 20) * 100).label}
                </span>
              </h2>
              <p className="cm-muted">{pillar.summary}</p>
            </div>
            <div className="cm-criteria">
              {rows.map((def) => {
                const result = byId.get(def.id);
                if (!result) return null;
                return <CriterionRow key={def.id} criterion={def} result={toView(result, fixFor)} />;
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
