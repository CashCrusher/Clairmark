import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { AddSiteForm, RelaunchButton } from '@/components/AppForms';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { planFor } from '@/lib/clairmark/plans';
import { bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { getOrgPlan, listSitesForOrg, type SiteSummary } from '@/lib/clairmark/storage/account-repo';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Mes sites') };
}
export const maxDuration = 300;

const BAND_LABEL = { solide: 'Solide', 'a-renforcer': 'À renforcer', critique: 'Critique' } as const;

async function StatusBadge({ summary }: { summary: SiteSummary }) {
  const { t } = await getI18n();
  if (summary.inProgress) return <span className="cm-status cm-status--run">{t('Audit en cours')}</span>;
  const latest = summary.latest;
  if (!latest || latest.score === null || !latest.band) {
    const last = summary.audits[0];
    if (last?.status === 'erreur') return <span className="cm-status cm-status--err">{t('Audit interrompu')}</span>;
    return <span className="cm-status cm-status--none">{t('À auditer')}</span>;
  }
  const band = latest.band ?? bandForScore(latest.score).id;
  return (
    <span className={`cm-status cm-status--${band === 'solide' ? 'ok' : band === 'a-renforcer' ? 'warn' : 'crit'}`}>
      {t(BAND_LABEL[band])}
    </span>
  );
}

function Evolution({ value }: { value: number | null }) {
  if (value === null) return <span className="cm-small cm-muted">—</span>;
  if (value === 0) return <span className="cm-evo cm-evo--flat">= 0 pt</span>;
  const up = value > 0;
  return (
    <span className={`cm-evo cm-evo--${up ? 'up' : 'down'}`}>
      {up ? '▲ +' : '▼ −'}
      {Math.abs(value)} pt{Math.abs(value) > 1 ? 's' : ''}
    </span>
  );
}

export default async function AppSitesPage() {
  const t = await getT();
  const auth = await getAuthContext();
  if (!auth) return null;
  const [summaries, planInfo, csrf] = await Promise.all([
    listSitesForOrg(auth.organization.id),
    getOrgPlan(auth.organization.id),
    getCsrfToken(),
  ]);
  const plan = planFor(planInfo.plan);
  const used = summaries.length;
  const quotaReached = used >= planInfo.maxSites;

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-dash-head">
        <div className="cm-stack" style={{ gap: 6, minWidth: 0 }}>
          <span className="cm-eyebrow">{t('Espace client')}</span>
          <h1 className="cm-app__title">{t('Mes sites')}</h1>
          <p className="cm-muted" style={{ maxWidth: '62ch' }}>
            {t('Ajoutez, relancez et ouvrez chaque site suivi. Un site par domaine, dans la limite de votre offre.')}
          </p>
        </div>
        <div className="cm-quota" aria-label={t('Quota de sites : {used} sur {max}', { used, max: planInfo.maxSites })}>
          <span className="cm-caption cm-muted">{t('Offre')} {t(plan.label)} · {plan.priceLabel}</span>
          <strong className="cm-quota__num cm-tnum">
            {used} / {planInfo.maxSites}
          </strong>
          <span className="cm-small cm-muted">{t('sites utilisés')}</span>
          <div className="cm-quota__bar" aria-hidden="true">
            <span style={{ width: `${Math.min(100, (used / planInfo.maxSites) * 100)}%` }} />
          </div>
        </div>
      </header>

      <section className="cm-addsite" aria-label={t('Ajouter un site')} id="add-site">
        <div className="cm-addsite__form">
          <AddSiteForm csrf={csrf} quotaReached={quotaReached} maxSites={planInfo.maxSites} />
        </div>
        <div className="cm-addsite__info">
          <p className="cm-small" style={{ fontWeight: 600 }}>
            {t('Offre')} {t(plan.label)} — {plan.priceLabel}
          </p>
          <p className="cm-small cm-muted">{t(plan.summary)}</p>
          <p className="cm-small cm-muted">
            <Link href="/app/facturation">{t('Voir les offres')}</Link>.
          </p>
        </div>
      </section>

      {summaries.length === 0 ? (
        <section className="cm-empty">
          <span className="cm-eyebrow">{t('Aucun site suivi')}</span>
          <h2 className="cm-h2">{t('Aucun site suivi pour l’instant')}</h2>
          <p className="cm-muted" style={{ maxWidth: '58ch' }}>
            {t('Ajoutez l’adresse publique d’un site ci-dessus : Clairmark lance l’audit et l’affiche ici avec son score et son évolution.')}
          </p>
        </section>
      ) : (
        <section className="cm-stack" aria-labelledby="sites-titre">
          <h2 id="sites-titre" className="cm-h2">
            {used === 1 ? t('1 site suivi') : t('{count} sites suivis', { count: used })}
          </h2>
          <div className="cm-site-table cm-table-wrap">
            <table className="cm-table cm-site-table__table">
              <thead>
                <tr>
                  <th scope="col">Site</th>
                  <th scope="col">{t('Dernier score')}</th>
                  <th scope="col">{t('Audité le')}</th>
                  <th scope="col">{t('Évolution')}</th>
                  <th scope="col">{t('Statut')}</th>
                  <th scope="col">
                    <span className="cm-visually-hidden">{t('Actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {summaries.map((summary) => {
                  const { site, latest, evolution } = summary;
                  const date = latest ? formatAuditDate(latest.completedAt ?? latest.createdAt) : null;
                  return (
                    <tr key={site.id}>
                      <td data-label="Site">
                        <Link href={`/app/sites/${site.id}`} className="cm-site-table__domain cm-dash-sitecard__domain">
                          {site.domain}
                        </Link>
                        <span className="cm-small cm-muted cm-site-table__url">{site.url}</span>
                      </td>
                      <td data-label={t('Dernier score')}>
                        {latest && latest.score !== null ? (
                          <span className="cm-site-table__score cm-tnum">
                            {latest.score}
                            <span className="cm-small cm-muted">/100</span>
                          </span>
                        ) : (
                          <span className="cm-muted">—</span>
                        )}
                      </td>
                      <td data-label={t('Audité le')} className="cm-tnum">
                        {date ?? <span className="cm-muted">—</span>}
                      </td>
                      <td data-label={t('Évolution')}>
                        <Evolution value={evolution} />
                      </td>
                      <td data-label={t('Statut')}>
                        <StatusBadge summary={summary} />
                      </td>
                      <td data-label={t('Actions')} className="cm-site-table__actions">
                        <div className="cm-row" style={{ gap: 8, flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                          <RelaunchButton siteId={site.id} csrf={csrf} activeAuditId={summary.inProgress?.id ?? null} />
                          <Link href={`/app/sites/${site.id}`} className="cm-btn cm-btn--ghost cm-btn--sm">
                            {t('Ouvrir')}
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {quotaReached ? (
            <p className="cm-notice" role="note">
              {t('Limite de')} {planInfo.maxSites} {t('sites atteinte sur votre offre')} {t(plan.label)}. {t('Le bouton d’ajout est désactivé tant qu’un site n’est pas supprimé.')}{' '}
              <Link href="/app/facturation">{t('Voir les offres')}</Link>.
            </p>
          ) : null}
        </section>
      )}
    </div>
  );
}
