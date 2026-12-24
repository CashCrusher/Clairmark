import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { getAdminStats } from '@/lib/clairmark/storage/admin-repo';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Tableau de bord") };
}

function duration(ms: number | null): string {
  if (ms === null) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}

const STATUS_LABEL: Record<string, string> = {
  en_attente: 'En attente',
  en_cours: 'En cours',
  termine: 'Terminé',
  erreur: 'Erreur',
};

export default async function AdminDashboardPage() {
  const t = await getT();
  const stats = await getAdminStats();

  const kpis = [
    { label: 'Comptes', value: stats.accounts, href: '/app' },
    { label: 'Sites', value: stats.sites, href: '/admin/sites' },
    { label: t("Audits aujourd’hui"), value: stats.auditsToday, href: '/admin/audits' },
    { label: t("Audits au total"), value: stats.auditsTotal, href: '/admin/audits' },
    { label: t("Temps moyen d’audit"), value: duration(stats.averageDurationMs) },
    {
      label: t("Taux d’échec"),
      value: stats.failureRate === null ? '—' : `${String(stats.failureRate).replace('.', ',')} %`,
      sub: `${stats.auditsError} échec${stats.auditsError > 1 ? 's' : ''} sur ${stats.auditsDone + stats.auditsError} audits finis`,
    },
    { label: t("Contestations ouvertes"), value: stats.openDisputes, href: '/admin/contestations' },
    { label: t("Demandes nouvelles"), value: stats.newContactRequests, href: '/admin/demandes' },
  ];

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t("Administration")}</span>
        <h1 className="cm-app__title">{t("Tableau de bord")}</h1>
        <p className="cm-muted">{t("Indicateurs calculés sur la base réelle : comptes, sites, audits, échecs et contestations.")}</p>
      </header>

      <section className="cm-kpi-grid" aria-label={t("Indicateurs clés")}>
        {kpis.map((kpi) => (
          <div key={kpi.label} className="cm-kpi">
            <span className="cm-caption cm-muted">{t(kpi.label)}</span>
            <strong className="cm-kpi__value cm-tnum">{kpi.value}</strong>
            {kpi.sub ? <span className="cm-small cm-muted">{kpi.sub}</span> : null}
            {kpi.href ? (
              <Link href={kpi.href} className="cm-small">
                {t("Explorer →")}{' '}</Link>
            ) : null}
          </div>
        ))}
      </section>

      <div className="cm-admin-grid">
        <section className="cm-panel cm-stack" aria-labelledby="medianes-titre">
          <h2 id="medianes-titre" className="cm-h3">
            {t("Scores médians par jour")}{' '}</h2>
          {stats.medianScoresByDay.length === 0 ? (
            <p className="cm-small cm-muted">{t("Aucun audit terminé pour l’instant.")}</p>
          ) : (
            <table className="cm-table">
              <thead>
                <tr>
                  <th scope="col">Jour</th>
                  <th scope="col">{t("Score médian")}</th>
                  <th scope="col">{t("Audits")}</th>
                </tr>
              </thead>
              <tbody>
                {stats.medianScoresByDay.map((row) => (
                  <tr key={row.day}>
                    <td className="cm-tnum">{row.day}</td>
                    <td className="cm-tnum">{row.median}/100</td>
                    <td className="cm-tnum">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="causes-titre">
          <h2 id="causes-titre" className="cm-h3">
            {t("Échecs d’audit et causes")}{' '}</h2>
          {stats.failuresByCause.length === 0 ? (
            <p className="cm-small cm-muted">{t("Aucun audit en erreur.")}</p>
          ) : (
            <ul className="cm-list">
              {stats.failuresByCause.map((cause) => (
                <li key={cause.code} className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    <code>{cause.code}</code> : <strong className="cm-tnum">{cause.count}</strong>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="cm-small cm-muted">
            {stats.auditsInProgress} audit{stats.auditsInProgress > 1 ? 's' : ''} {t("en attente ou en cours,")}{' '}{stats.auditsDone} {t("terminé")}{' '}{stats.auditsDone > 1 ? 's' : ''}.
          </p>
        </section>
      </div>

      <div className="cm-admin-grid">
        <section className="cm-panel cm-stack" aria-labelledby="derniers-audits-titre">
          <div className="cm-between">
            <h2 id="derniers-audits-titre" className="cm-h3">
              {t("Derniers audits")}{' '}</h2>
            <Link href="/admin/audits" className="cm-small">
              {t("Tous les audits →")}{' '}</Link>
          </div>
          {stats.recentAudits.length === 0 ? (
            <p className="cm-small cm-muted">{t("Aucun audit.")}</p>
          ) : (
            <div className="cm-table-wrap">
              <table className="cm-table">
                <thead>
                  <tr>
                    <th scope="col">Domaine</th>
                    <th scope="col">{t("Statut")}</th>
                    <th scope="col">Score</th>
                    <th scope="col">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentAudits.map((audit) => (
                    <tr key={audit.id}>
                      <td>
                        <Link href={`/audit/${audit.id}`} style={{ overflowWrap: 'anywhere' }}>
                          {audit.domain}
                        </Link>
                      </td>
                      <td>{STATUS_LABEL[audit.status] ?? audit.status}</td>
                      <td className="cm-tnum">{audit.score !== null ? `${audit.score}/100` : '—'}</td>
                      <td className="cm-tnum">{formatAuditDate(audit.completedAt ?? audit.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="derniers-comptes-titre">
          <h2 id="derniers-comptes-titre" className="cm-h3">
            {t("Derniers comptes")}{' '}</h2>
          {stats.recentAccounts.length === 0 ? (
            <p className="cm-small cm-muted">{t("Aucun compte.")}</p>
          ) : (
            <ul className="cm-datelist">
              {stats.recentAccounts.map((account) => (
                <li key={account.id} style={{ gridTemplateColumns: '96px minmax(0, 1fr) auto' }}>
                  <span className="cm-tnum">{formatAuditDate(account.createdAt)}</span>
                  <span style={{ overflowWrap: 'anywhere' }}>
                    {account.email}
                    {account.role === 'admin' ? t("· admin") : ''}
                  </span>
                  <span className="cm-muted">{account.name}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
