import type { AiAnalysis, AuditOutcome, CriterionResult, WebSearchReport } from '@/lib/clairmark/domain';
import { ALL_CRITERIA_BY_ID, gridForVersion } from '@/lib/clairmark/grid-registry';
import { bandForScore } from '@/lib/clairmark/scoring';
import { AiAnalysisPanel } from './AiAnalysisPanel';
import { CriterionRow } from './CriterionRow';
import { WebSearchPanel } from './WebSearchPanel';
import type { CriterionView } from './CriterionRow';
import { RenderNotice } from './RenderNotice';
import { SubscoreBars } from './SubscoreBars';

export interface ReportViewProps {
  outcome: Pick<AuditOutcome, 'score' | 'band' | 'gridVersion' | 'criteria' | 'subscores' | 'pages' | 'topBrakes'> & {
    render?: AuditOutcome['render'];
  };
  /** Fournit l'exemple de correction d'un critère (grille de l'audit). */
  fixFor?: (criterionId: string) => string;
  /** Affiche les 5 sous-scores au-dessus du détail par pilier. */
  showSubscores?: boolean;
  /** Analyse IA enregistrée pour l'audit ; absente ou rules_only = analyse par règles. */
  aiAnalysis?: AiAnalysis;
  /** Recherche en ligne réelle : URL, date, statut HTTP et vérification d'identité. */
  webSearch?: WebSearchReport;
}

function toView(result: CriterionResult, fixFor?: (id: string) => string): CriterionView {
  const def = ALL_CRITERIA_BY_ID.get(result.criterionId);
  return {
    state: result.state,
    earned: result.earned,
    max: result.max,
    note: result.note,
    evidence: result.evidence,
    fixExample: fixFor ? fixFor(result.criterionId) : def?.fixExample ?? '',
  };
}

/** Rapport complet : sous-scores, puis les critères de la grille de l'audit regroupés par pilier. */
export function ReportView({ outcome, fixFor, showSubscores = true, aiAnalysis, webSearch }: ReportViewProps) {
  const grid = gridForVersion(outcome.gridVersion);
  const pillarCountLabel = grid.pillars.length === 6 ? 'Six' : 'Cinq';
  const byId = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const recoverable = outcome.criteria.reduce((sum, c) => {
    if (c.state === 'non_verifiable') return sum;
    return sum + Math.max(0, c.max - c.earned);
  }, 0);
  return (
    <div className="cm-stack--lg cm-stack">
      <RenderNotice render={outcome.render} />
      <WebSearchPanel report={webSearch} />
      <AiAnalysisPanel analysis={aiAnalysis} />
      {showSubscores ? (
        <section className="cm-stack" aria-labelledby="sous-scores-titre">
          <h2 id="sous-scores-titre" className="cm-h2">
            {pillarCountLabel} piliers, {grid.pillars.map((p) => p.points).join(' / ')} points
          </h2>
          <p className="cm-small cm-muted cm-tnum">
            Points encore récupérables : <strong>{recoverable} points</strong> sur 100 (somme des points manquants par critère, hors critères non vérifiables).
          </p>
          <SubscoreBars subscores={outcome.subscores} />
        </section>
      ) : null}

      {grid.pillars.map((pillar) => {
        const rows = grid.criteria.filter((c) => c.pillarId === pillar.id);
        const earned = rows.reduce((s, c) => s + (byId.get(c.id)?.earned ?? 0), 0);
        return (
          <section key={pillar.id} className="cm-stack" aria-labelledby={`pilier-${pillar.id}`}>
            <div className="cm-stack" style={{ gap: 6 }}>
              <h2 id={`pilier-${pillar.id}`} className="cm-h2">
                {pillar.label}{' '}
                <span className="cm-tnum" style={{ color: 'var(--cm-slate)', fontWeight: 600, fontSize: '0.65em' }}>
                  {earned}/{pillar.points} · {bandForScore((earned / pillar.points) * 100).label}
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
