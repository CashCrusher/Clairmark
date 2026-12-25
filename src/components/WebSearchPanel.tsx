import { getT } from '@/i18n/server';
import type { AiWebInsight, AiWebResearch, WebSearchConfidence, WebSearchHit, WebSearchReport } from '@/lib/clairmark/domain';

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

function statusLabel(status: number | 'erreur', t: (k: string, v?: Record<string, string | number>) => string): string {
  return status === 'erreur' ? t("erreur réseau") : `HTTP ${status}`;
}

const CONFIDENCE_LABELS: Record<WebSearchConfidence, string> = {
  high: 'Confiance élevée',
  medium: 'Confiance moyenne',
  low: 'Confiance faible',
};

function isBlockedStatus(status: number | 'erreur'): boolean {
  return status === 'erreur' || status === 401 || status === 403 || status === 429;
}

function HitDetails({ hit, t }: { hit: WebSearchHit; t: (k: string, v?: Record<string, string | number>) => string }) {
  return (
    <li className="cm-web-hit">
      <div className="cm-web-hit__head">
        <span className="cm-web-platform">{hit.platformLabel}</span>
        <a href={hit.url} target="_blank" rel="noopener noreferrer nofollow" className="cm-web-link">
          {hit.title || hit.url}
        </a>
      </div>
      <div className="cm-small cm-muted">
        <span className="cm-tnum">{statusLabel(hit.httpStatus, t)}</span> {t("· vérifiée le")}{' '}
        <span className="cm-tnum">{formatDate(hit.checkedAt)}</span> {t("· identité :")} {hit.matchedBy}
        {hit.confidence ? ` · ${t(CONFIDENCE_LABELS[hit.confidence])}` : ''}
        {hit.rating ? ` · ${t("note affichée :")} ${hit.rating}` : ''}
        {hit.reviewCount ? ` · ${t('{n} avis lisibles', { n: hit.reviewCount })}` : ''}
      </div>
      {isBlockedStatus(hit.httpStatus) ? (
        <p className="cm-small cm-muted">{t("Accès bloqué par le site : présence confirmée par le titre et l’URL, contenu non lisible.")}</p>
      ) : null}
      <div className="cm-web-url">
        <code>{hit.url}</code>
      </div>
      {hit.snippet ? <p className="cm-small cm-muted">« {hit.snippet} »</p> : null}
    </li>
  );
}

/**
 * Recherche en ligne réelle (gratuite) : chaque trace porte son URL, sa date,
 * son statut HTTP, sa confiance et la preuve d'identité (domaine ou nom).
 * Les accès bloqués sont rapportés tels quels. Si rien n'est trouvé, la phrase
 * exacte « Aucune trace publique trouvée le <date> » est affichée avec les
 * recherches effectuées.
 */
export async function WebSearchPanel({
  report,
  insights,
  research,
}: {
  report?: WebSearchReport;
  insights?: AiWebInsight[];
  research?: AiWebResearch;
}) {
  const t = await getT();
  if (!report) return null;
  const date = formatDate(report.searchedAt);
  const domainInfo = report.domainInfo;
  const aiInsights = insights ?? [];
  return (
    <section className="cm-web-panel" data-testid="web-search-panel" aria-labelledby="recherche-en-ligne-titre">
      <div className="cm-ai-head">
        <span className="cm-ai-badge cm-ai-badge--rules">{t("Recherche en ligne")}</span>
        <span className="cm-small cm-muted">
          {report.hits.length > 0 ? `${report.hits.length} trace${report.hits.length > 1 ? 's' : ''} vérifiée${report.hits.length > 1 ? 's' : ''} le ${date}` : `Recherche du ${date}`} {t("· sans clé payante")}{' '}</span>
      </div>
      <div className="cm-stack" style={{ gap: 6 }}>
        <h2 id="recherche-en-ligne-titre" className="cm-h3">
          {t("Ce que dit le web sur")}{' '}{report.brand} ({report.domain})
        </h2>
        <p className="cm-small">{t(report.summary)}</p>
        {domainInfo ? (
          <p className="cm-small cm-muted cm-web-domain">
            <strong>{t("Âge du domaine :")}</strong>{' '}
            {domainInfo.status === 'ok' && domainInfo.registeredAt
              ? t('Enregistré le {date} (environ {years} ans).', {
                  date: formatDate(domainInfo.registeredAt),
                  years: String(domainInfo.ageYears ?? 0).replace('.', ','),
                })
              : t("Non vérifié (registre RDAP indisponible ou illisible).")}{' '}
            <span className="cm-tnum">({t("consulté le")} {formatDate(domainInfo.checkedAt)})</span>{' '}
            <a href={domainInfo.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
              RDAP
            </a>
          </p>
        ) : null}
        {report.queries.length > 0 ? (
          <details className="cm-small">
            <summary>{t("Recherches effectuées (")}{report.queries.length})</summary>
            <ul className="cm-web-queries">
              {report.queries.map((q) => (
                <li key={q}>
                  <code>{q}</code>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>

      {aiInsights.length > 0 ? (
        <div className="cm-stack" style={{ gap: 8 }}>
          <h3 className="cm-ai-subtitle">{t("Lecture IA des informations trouvées en ligne")}</h3>
          <ul className="cm-ai-qual-list">
            {aiInsights.map((insight, index) => (
              <li key={index} className="cm-ai-item cm-ai-proof">
                <p className="cm-ai-text">{t(insight.text)}</p>
                {insight.sourceUrl && insight.quote ? (
                  <blockquote className="cm-ai-quote">
                    <span>« {insight.quote} »</span>
                    <span className="cm-ai-quote__source">
                      {insight.sourceUrl === 'recherche-en-ligne' || insight.sourceUrl === 'recherche-ia' ? (
                        <span>{insight.sourceUrl === 'recherche-ia' ? t("Recherche complémentaire (IA)") : t("Recherche en ligne")}</span>
                      ) : (
                        <a href={insight.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">
                          {insight.sourceUrl}
                        </a>
                      )}
                      {insight.checkedAt ? ` · ${t("consulté le")} ${formatDate(insight.checkedAt)}` : ''}
                      {insight.confidence ? ` · ${t(CONFIDENCE_LABELS[insight.confidence])}` : ''}
                    </span>
                  </blockquote>
                ) : (
                  <span className="cm-ai-source">{t("Non mesuré : aucune citation exacte dans les sources web fournies.")}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {report.hits.length > 0 ? (
        <ul className="cm-web-hits">
          {report.hits.map((hit) => (
            <HitDetails key={hit.url} hit={hit} t={t} />
          ))}
        </ul>
      ) : report.searchErrors.length > 0 ? (
        <p className="cm-small cm-muted">
          {t("Limite ou blocage du moteur :")}{' '}{report.searchErrors.slice(0, 3).join(' ; ')}
        </p>
      ) : null}

      {report.unverified && report.unverified.length > 0 ? (
        <details className="cm-small">
          <summary>{t("Liens trouvés mais non confirmés (")}{report.unverified.length})</summary>
          <ul className="cm-web-queries">
            {report.unverified.map((item) => (
              <li key={item.url}>
                <code>{item.url}</code> · {item.platformLabel} · {statusLabel(item.status, t)} — {t(item.reason)}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {report.searchErrors.length > 0 && report.hits.length > 0 ? (
        <p className="cm-small cm-muted">
          {t("Recherche partielle :")}{' '}{report.searchErrors.slice(0, 3).join(' ; ')}
        </p>
      ) : null}

      {research && (research.queries.length > 0 || research.hits.length > 0) ? (
        <div className="cm-stack" style={{ gap: 8 }}>
          <h3 className="cm-ai-subtitle">{t("Recherches complémentaires lancées par l’IA (hors score)")}</h3>
          <p className="cm-small cm-muted">
            {t("Requêtes proposées par l’IA à partir du contenu du site, exécutées et vérifiées de la même façon. Elles n’ajoutent aucun point au score.")}{' '}
            <span className="cm-tnum">{t("Consultées le")} {formatDate(research.searchedAt)}</span>
          </p>
          <details className="cm-small">
            <summary>{t("Requêtes complémentaires (")}{research.queries.length})</summary>
            <ul className="cm-web-queries">
              {research.queries.map((q) => (
                <li key={q}>
                  <code>{q}</code>
                </li>
              ))}
            </ul>
          </details>
          {research.hits.length > 0 ? (
            <ul className="cm-web-hits">
              {research.hits.map((hit) => (
                <HitDetails key={hit.url} hit={hit} t={t} />
              ))}
            </ul>
          ) : (
            <p className="cm-small cm-muted">{t("Aucune trace vérifiée par ces recherches complémentaires.")}</p>
          )}
          {research.errors.length > 0 ? (
            <p className="cm-small cm-muted">
              {t("Recherche complémentaire incomplète :")}{' '}{research.errors.slice(0, 3).join(' ; ')}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
