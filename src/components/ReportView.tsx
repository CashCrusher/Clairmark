import { getI18n } from '@/i18n/server';
import { localizeGrid } from '@/i18n/grid';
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
  /** Affiche les sous-scores par pilier au-dessus du détail. */
  showSubscores?: boolean;
  /** Affiche les correctifs (réservés aux offres payantes). */
  showFix?: boolean;
  /** Analyse IA enregistrée pour l'audit ; absente ou rules_only = analyse par règles. */
  aiAnalysis?: AiAnalysis;
  /** Recherche en ligne réelle : URL, date, statut HTTP et vérification d'identité. */
  webSearch?: WebSearchReport;
}

function toView(result: CriterionResult, fixFor: ((id: string) => string) | undefined, showFix: boolean): CriterionView {
  const def = ALL_CRITERIA_BY_ID.get(result.criterionId);
  return {
    state: result.state,
    earned: result.earned,
    max: result.max,
    note: result.note,
    evidence: result.evidence,
    fixExample: showFix ? (fixFor ? fixFor(result.criterionId) : def?.fixExample ?? '') : '',
    showFix,
  };
}

/** Rapport complet : piliers, puis les critères de la grille de l'audit regroupés par pilier. */
export async function ReportView({ outcome, fixFor, showSubscores = true, showFix = true, aiAnalysis, webSearch }: ReportViewProps) {
  const { locale, t } = await getI18n();
  const grid = localizeGrid(locale, gridForVersion(outcome.gridVersion));
  const byId = new Map(outcome.criteria.map((c) => [c.criterionId, c]));
  const recoverable = outcome.criteria.reduce((sum, c) => {
    if (c.state === 'non_verifiable') return sum;
    return sum + Math.max(0, c.max - c.earned);
  }, 0);
  return (
    <div className="cm-rp-report">
      <RenderNotice render={outcome.render} />
      <WebSearchPanel report={webSearch} />
      <AiAnalysisPanel analysis={aiAnalysis} />
      {showSubscores ? (
        <section aria-labelledby="sous-scores-titre">
          <div className="cm-rp-sectionhead">
            <h2 id="sous-scores-titre" className="cm-rp-h2">
              {t('{count} piliers, {points} points', { count: grid.pillars.length, points: grid.pillars.map((p) => p.points).join(' / ') })}
            </h2>
            <p className="cm-rp-sub">
              {t("Points encore récupérables :")}{' '}
              <strong className="cm-tnum">{t('{n} points', { n: recoverable })}</strong> {t('sur 100 (somme des points manquants par critère, hors critères non vérifiables).')}{' '}</p>
          </div>
          <SubscoreBars subscores={outcome.subscores} />
        </section>
      ) : null}

      {grid.pillars.map((pillar) => {
        const rows = grid.criteria.filter((c) => c.pillarId === pillar.id);
        const earned = rows.reduce((s, c) => s + (byId.get(c.id)?.earned ?? 0), 0);
        return (
          <section key={pillar.id} className="cm-rp-block" aria-labelledby={`pilier-${pillar.id}`}>
            <div className="cm-rp-block__head">
              <h3 id={`pilier-${pillar.id}`} className="cm-rp-block__title">
                {t(pillar.label)}
              </h3>
              <span className="cm-rp-block__pts cm-tnum">
                <strong>
                  {earned}/{pillar.points}
                </strong>{' '}
                {t('pts')} · {t(bandForScore((earned / pillar.points) * 100).label)}
              </span>
            </div>
            <p className="cm-rp-block__desc">{t(pillar.summary)}</p>
            <div className="cm-rp-findings">
              {rows.map((def) => {
                const result = byId.get(def.id);
                if (!result) return null;
                return <CriterionRow key={def.id} criterion={def} result={toView(result, fixFor, showFix)} />;
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
