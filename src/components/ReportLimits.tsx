import { getT } from '@/i18n/server';
import type { AiAnalysis, AuditOutcome, WebSearchReport } from '@/lib/clairmark/domain';
import { ALL_CRITERIA_BY_ID } from '@/lib/clairmark/grid-registry';

type LimitsOutcome = Pick<AuditOutcome, 'criteria' | 'pages' | 'render'>;

/**
 * Section « Limites de cet audit » : ce qui n'a pas pu être vérifié est dit
 * honnêtement. Aucun point n'est accordé ni retiré pour ces éléments.
 */
export async function ReportLimits({
  outcome,
  analysis,
  webSearch,
}: {
  outcome: LimitsOutcome;
  analysis?: AiAnalysis;
  webSearch?: WebSearchReport;
}) {
  const t = await getT();
  const nonVerifiable = outcome.criteria.filter((c) => c.state === 'non_verifiable');
  const blockedHits = (webSearch?.hits ?? []).filter((h) => h.httpStatus === 'erreur' || h.httpStatus === 401 || h.httpStatus === 403 || h.httpStatus === 429);
  const aiOk = analysis?.status === 'ok' ? analysis : null;
  const aiFailures = aiOk?.pageReadingFailures ?? [];
  const dropped = aiOk?.droppedUnsourced ?? 0;
  const unverified = webSearch?.unverified?.length ?? 0;
  const domainNotVerified = Boolean(webSearch?.domainInfo && webSearch.domainInfo.status !== 'ok');
  const rows: Array<{ label: string; body: string }> = [];

  if (nonVerifiable.length > 0) {
    rows.push({
      label: t('Critères non mesurés ({n})', { n: nonVerifiable.length }),
      body: nonVerifiable
        .map((c) => {
          const label = ALL_CRITERIA_BY_ID.get(c.criterionId)?.label ?? c.criterionId;
          return t(label);
        })
        .join(' · '),
    });
  }
  if (outcome.render?.partial) {
    rows.push({
      label: t("Lecture partielle du site"),
      body: outcome.render.partialReason
        ? t(outcome.render.partialReason)
        : t("Certaines pages n’ont pas pu être lues dans le navigateur ; les constats portent sur le HTML brut."),
    });
  }
  if (analysis && analysis.status === 'rules_only') {
    rows.push({
      label: t("Analyse IA non disponible"),
      body: t("Le rapport repose sur les règles seules. Aucune analyse rédigée par l’IA n’est affichée et aucun chiffre n’est inventé."),
    });
  }
  if (aiFailures.length > 0) {
    rows.push({
      label: t('Pages clés non lues par l’IA ({n})', { n: aiFailures.length }),
      body: aiFailures.join(' · '),
    });
  }
  if (dropped > 0) {
    rows.push({
      label: t('Constats IA sans citation vérifiée : {n}', { n: dropped }),
      body: t("Ils ont été écartés ou marqués « non mesuré » et ne rapportent aucun point."),
    });
  }
  if (webSearch && webSearch.searchErrors.length > 0) {
    rows.push({
      label: t("Recherche en ligne partielle ou bloquée"),
      body: webSearch.searchErrors.slice(0, 4).join(' ; '),
    });
  }
  if (webSearch && (webSearch.inconclusive || (webSearch.hits.length === 0 && webSearch.absent === false && webSearch.searchErrors.length === 0))) {
    rows.push({
      label: t("Recherche en ligne non concluante"),
      body: t("Les sources gratuites interrogées n'ont pas renvoyé de résultat exploitable. Cela ne prouve pas l'absence de mentions en ligne."),
    });
  }
  if (unverified > 0) {
    rows.push({
      label: t('Liens web non confirmés ({n})', { n: unverified }),
      body: t("Leur identité ou leur contenu n’a pas pu être vérifié. Ils ne sont pas comptés comme une absence de preuve."),
    });
  }
  if (blockedHits.length > 0) {
    rows.push({
      label: t('Accès bloqués par des sites tiers ({n})', { n: blockedHits.length }),
      body: t("La présence du profil est confirmée par le titre et l’URL, mais le contenu n’a pas pu être lu. Aucun avis n’est inventé."),
    });
  }
  if (domainNotVerified) {
    rows.push({
      label: t("Ancienneté du domaine non vérifiée"),
      body: t("Le registre public RDAP n’a pas répondu ou ne fournit pas de date d’enregistrement lisible."),
    });
  }

  return (
    <section className="cm-ai-rules cm-report-limits" data-testid="report-limits" aria-labelledby="limites-titre">
      <div className="cm-ai-head">
        <span className="cm-ai-badge cm-ai-badge--rules">{t("Limites de cet audit")}</span>
        <span className="cm-small cm-muted">{t("Ce qui n’a pas pu être vérifié est listé ici.")}</span>
      </div>
      <h2 id="limites-titre" className="cm-h3">
        {t("Limites de cet audit")}
      </h2>
      {rows.length === 0 ? (
        <p className="cm-small cm-muted">{t("Aucune limite particulière : tous les critères évaluables ont pu être mesurés et la recherche en ligne a abouti.")}</p>
      ) : (
        <ul className="cm-ai-qual-list">
          {rows.map((row, index) => (
            <li key={index} className="cm-ai-item">
              <span className="cm-ai-item__label">{row.label}</span>
              <p className="cm-small">{row.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
