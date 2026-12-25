import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { listSitesForOrg } from '@/lib/clairmark/storage/account-repo';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Audits') };
}

type AuditStatusFilter = 'tous' | 'termine' | 'en_cours' | 'erreur';
type PeriodFilter = 'tous' | '30' | '90' | '365';
type SortFilter = 'recent' | 'score_desc' | 'score_asc';

const BAND_LABEL = { solide: 'Solide', 'a-renforcer': 'À renforcer', critique: 'Critique' } as const;

function isOneOf<T extends string>(value: string | undefined, list: readonly T[]): value is T {
  return Boolean(value && (list as readonly string[]).includes(value));
}

export default async function AppAuditsPage({
  searchParams,
}: {
  searchParams: Promise<{ statut?: string; site?: string; periode?: string; tri?: string }>;
}) {
  const t = await getT();
  const auth = await getAuthContext();
  if (!auth) return null;
  const params = await searchParams;
  const statut: AuditStatusFilter = isOneOf(params.statut, ['tous', 'termine', 'en_cours', 'erreur'] as const) ? params.statut : 'tous';
  const periode: PeriodFilter = isOneOf(params.periode, ['tous', '30', '90', '365'] as const) ? params.periode : 'tous';
  const tri: SortFilter = isOneOf(params.tri, ['recent', 'score_desc', 'score_asc'] as const) ? params.tri : 'recent';
  const summaries = await listSitesForOrg(auth.organization.id);
  const siteFilter = params.site && summaries.some((s) => s.site.id === params.site) ? params.site : '';

  const now = Date.now();
  const minTime = periode === 'tous' ? 0 : now - Number(periode) * 86_400_000;

  const rows = summaries
    .flatMap((s) => s.audits.map((audit) => ({ audit, site: s.site, reportId: audit.id })))
    .filter(({ audit, site }) => {
      if (siteFilter && site.id !== siteFilter) return false;
      const date = new Date(audit.completedAt ?? audit.createdAt).getTime();
      if (date < minTime) return false;
      if (statut === 'termine') return audit.status === 'termine';
      if (statut === 'erreur') return audit.status === 'erreur';
      if (statut === 'en_cours') return audit.status === 'en_attente' || audit.status === 'en_cours';
      return true;
    })
    .sort((a, b) => {
      if (tri === 'score_desc' || tri === 'score_asc') {
        const sa = a.audit.score ?? -1;
        const sb = b.audit.score ?? -1;
        return tri === 'score_desc' ? sb - sa : sa - sb;
      }
      return new Date(b.audit.completedAt ?? b.audit.createdAt).getTime() - new Date(a.audit.completedAt ?? a.audit.createdAt).getTime();
    });

  const totalAudits = summaries.reduce((sum, s) => sum + s.audits.length, 0);
  const filtersActive = statut !== 'tous' || periode !== 'tous' || siteFilter !== '' || tri !== 'recent';

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t('Espace client')}</span>
        <h1 className="cm-app__title">{t('Audits')}</h1>
        <p className="cm-muted" style={{ maxWidth: '64ch' }}>
          {t('Tous les audits passés de vos sites, du plus récent au plus ancien. Filtrez par site, statut ou période, puis ouvrez le détail ou le rapport public.')}
        </p>
      </header>

      <form method="get" action="/app/audits" className="cm-panel cm-filterbar" role="search" aria-label={t('Filtrer les audits')} data-testid="audits-filters">
        <div className="cm-field">
          <label className="cm-field__label" htmlFor="filtre-site">
            {t('Site')}
          </label>
          <select id="filtre-site" name="site" className="cm-input" defaultValue={siteFilter}>
            <option value="">{t('Tous les sites')}</option>
            {summaries.map((s) => (
              <option key={s.site.id} value={s.site.id}>
                {s.site.domain}
              </option>
            ))}
          </select>
        </div>
        <div className="cm-field">
          <label className="cm-field__label" htmlFor="filtre-statut">
            {t('Statut')}
          </label>
          <select id="filtre-statut" name="statut" className="cm-input" defaultValue={statut}>
            <option value="tous">{t('Tous les statuts')}</option>
            <option value="termine">{t('Terminé')}</option>
            <option value="en_cours">{t('En cours')}</option>
            <option value="erreur">{t('Interrompu')}</option>
          </select>
        </div>
        <div className="cm-field">
          <label className="cm-field__label" htmlFor="filtre-periode">
            {t('Période')}
          </label>
          <select id="filtre-periode" name="periode" className="cm-input" defaultValue={periode}>
            <option value="tous">{t('Tout l’historique')}</option>
            <option value="30">{t('30 derniers jours')}</option>
            <option value="90">{t('90 derniers jours')}</option>
            <option value="365">{t('12 derniers mois')}</option>
          </select>
        </div>
        <div className="cm-field">
          <label className="cm-field__label" htmlFor="filtre-tri">
            {t('Trier par')}
          </label>
          <select id="filtre-tri" name="tri" className="cm-input" defaultValue={tri}>
            <option value="recent">{t('Date, du plus récent')}</option>
            <option value="score_desc">{t('Score, du plus haut')}</option>
            <option value="score_asc">{t('Score, du plus bas')}</option>
          </select>
        </div>
        <div className="cm-filterbar__actions">
          <button type="submit" className="cm-btn cm-btn--primary cm-btn--sm">
            {t('Appliquer les filtres')}
          </button>
          {filtersActive ? (
            <Link href="/app/audits" className="cm-btn cm-btn--ghost cm-btn--sm">
              {t('Réinitialiser')}
            </Link>
          ) : null}
        </div>
      </form>

      <div className="cm-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <p className="cm-small cm-muted" role="status" data-testid="audits-count">
          {rows.length === totalAudits
            ? t(totalAudits === 1 ? '1 audit' : '{count} audits', { count: totalAudits })
            : t('{shown} audit(s) sur {total}', { shown: rows.length, total: totalAudits })}
        </p>
        <Link href="/app" className="cm-btn cm-btn--ghost cm-btn--sm">
          ← {t('Vue d’ensemble')}
        </Link>
      </div>

      {rows.length === 0 ? (
        <section className="cm-empty">
          <h2 className="cm-h2">{totalAudits === 0 ? t('Aucun audit pour l’instant') : t('Aucun audit ne correspond aux filtres')}</h2>
          <p className="cm-muted" style={{ maxWidth: '58ch' }}>
            {totalAudits === 0
              ? t('Ajoutez un site depuis la vue d’ensemble pour lancer votre premier audit.')
              : t('Modifiez les filtres ci-dessus ou réinitialisez-les pour voir tous les audits.')}
          </p>
          {totalAudits === 0 ? (
            <Link href="/app#add-site" className="cm-btn cm-btn--primary cm-btn--sm">
              {t('Ajouter un site')}
            </Link>
          ) : null}
        </section>
      ) : (
        <div className="cm-table-wrap">
          <table className="cm-table" data-testid="audits-table">
            <thead>
              <tr>
                <th scope="col">{t('Date')}</th>
                <th scope="col">{t('Site')}</th>
                <th scope="col">{t('Score')}</th>
                <th scope="col">{t('Statut')}</th>
                <th scope="col">{t('Grille')}</th>
                <th scope="col">
                  <span className="cm-visually-hidden">{t('Actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ audit, site }) => {
                const band = audit.band ?? (audit.score !== null ? bandForScore(audit.score).id : null);
                return (
                  <tr key={audit.id}>
                    <td className="cm-tnum" data-label={t('Date')}>
                      {formatAuditDate(audit.completedAt ?? audit.createdAt)}
                    </td>
                    <td data-label={t('Site')}>
                      <Link href={`/app/sites/${site.id}`} className="cm-dash-sitecard__domain">
                        {site.domain}
                      </Link>
                    </td>
                    <td data-label={t('Score')} className="cm-tnum">
                      {audit.status === 'termine' && audit.score !== null ? (
                        <span className="cm-site-table__score">
                          {audit.score}
                          <span className="cm-small cm-muted">/100</span>
                        </span>
                      ) : (
                        <span className="cm-muted">—</span>
                      )}
                    </td>
                    <td data-label={t('Statut')}>
                      {audit.status === 'termine' && band ? (
                        <span className={`cm-status cm-status--${band === 'solide' ? 'ok' : band === 'a-renforcer' ? 'warn' : 'crit'}`}>
                          {t(BAND_LABEL[band])}
                        </span>
                      ) : audit.status === 'erreur' ? (
                        <span className="cm-status cm-status--err">{t('Interrompu')}</span>
                      ) : (
                        <span className="cm-status cm-status--run">{t('En cours')}</span>
                      )}
                    </td>
                    <td>{audit.gridVersion}</td>
                    <td data-label={t('Actions')}>
                      <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
                        <Link href={`/app/audits/${audit.id}`} className="cm-btn cm-btn--ghost cm-btn--sm">
                          {t('Détail')}
                        </Link>
                        {audit.status === 'termine' ? (
                          <Link href={`/rapport/${audit.id}`} className="cm-btn cm-btn--ghost cm-btn--sm">
                            {t('Rapport public')}
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
