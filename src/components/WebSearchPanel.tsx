import { getT } from '@/i18n/server';
import type { WebSearchReport } from '@/lib/clairmark/domain';

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

function statusLabel(status: number | 'erreur', t: (k: string, v?: Record<string, string | number>) => string): string {
  return status === 'erreur' ? t("erreur réseau") : `HTTP ${status}`;
}

/**
 * Recherche en ligne réelle (gratuite) : chaque trace porte son URL, sa date,
 * son statut HTTP et la preuve d'identité (domaine ou nom). Si rien n'est
 * trouvé, la phrase exacte « Aucune trace publique trouvée le <date> » est
 * affichée avec les recherches effectuées.
 */
export async function WebSearchPanel({ report }: { report?: WebSearchReport }) {
  const t = await getT();
  if (!report) return null;
  const date = formatDate(report.searchedAt);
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
      {report.hits.length > 0 ? (
        <ul className="cm-web-hits">
          {report.hits.map((hit) => (
            <li key={hit.url} className="cm-web-hit">
              <div className="cm-web-hit__head">
                <span className="cm-web-platform">{hit.platformLabel}</span>
                <a href={hit.url} target="_blank" rel="noopener noreferrer nofollow" className="cm-web-link">
                  {hit.title || hit.url}
                </a>
              </div>
              <div className="cm-small cm-muted">
                <span className="cm-tnum">{statusLabel(hit.httpStatus, t)}</span> {t("· vérifiée le")}{' '}<span className="cm-tnum">{formatDate(hit.checkedAt)}</span> {t("· identité :")}{' '}{hit.matchedBy}
                {hit.rating ? ` · note affichée : ${hit.rating}` : ''}
              </div>
              <div className="cm-web-url">
                <code>{hit.url}</code>
              </div>
              {hit.snippet ? <p className="cm-small cm-muted">« {hit.snippet} »</p> : null}
            </li>
          ))}
        </ul>
      ) : report.searchErrors.length > 0 ? (
        <p className="cm-small cm-muted">
          {t("Limite ou blocage du moteur :")}{' '}{report.searchErrors.slice(0, 3).join(' ; ')}
        </p>
      ) : null}
    </section>
  );
}
