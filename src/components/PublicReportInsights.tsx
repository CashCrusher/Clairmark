import { getT } from '@/i18n/server';
import type { AiAnalysis, AuditOutcome, WebSearchReport } from '@/lib/clairmark/domain';
import { AiAnalysisPanel } from './AiAnalysisPanel';
import { ReportLimits } from './ReportLimits';
import { WebSearchPanel } from './WebSearchPanel';

type PublicOutcome = Pick<AuditOutcome, 'criteria' | 'pages' | 'render'>;

/**
 * Contenu de lecture seule du rapport public : synthèse IA, lecture
 * multi-angles sourcée, ce que dit le web et limites de l'audit.
 * Aucun correctif personnalisé, aucun plan d'action payant, aucune action.
 */
export async function PublicReportInsights({
  outcome,
  analysis,
  webSearch,
}: {
  outcome: PublicOutcome;
  analysis?: AiAnalysis;
  webSearch?: WebSearchReport;
}) {
  const t = await getT();
  const aiOk = analysis && analysis.status === 'ok' ? analysis : null;
  return (
    <section className="cm-rp-section" aria-labelledby="rapport-detaille-titre" data-testid="public-report-insights">
      <div className="cm-rp-sectionhead">
        <span className="cm-eyebrow">{t("Rapport détaillé")}</span>
        <h2 id="rapport-detaille-titre" className="cm-rp-h2">
          {t("Synthèse, lecture multi-angles, sources web et limites")}{' '}</h2>
        <p className="cm-rp-sub">
          {t("Lecture seule, sans compte. Chaque constat cite sa preuve ; le score reste calculé par les règles à partir de faits vérifiés.")}{' '}</p>
      </div>
      <div className="cm-rp-report">
        <WebSearchPanel report={webSearch} insights={aiOk?.webInsights} research={aiOk?.webResearch} />
        <AiAnalysisPanel analysis={analysis} hideDiagnostics showActionPlan={false} />
        <ReportLimits outcome={outcome} analysis={analysis} webSearch={webSearch} />
      </div>
    </section>
  );
}
