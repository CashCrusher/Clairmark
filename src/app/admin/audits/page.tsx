import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminRelaunchButton, DeleteAuditForm } from '@/components/AdminForms';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { listAdminAudits } from '@/lib/clairmark/storage/admin-repo';

export const metadata: Metadata = { title: 'Audits' };

const STATUS_LABEL: Record<string, string> = {
  en_attente: 'En attente',
  en_cours: 'En cours',
  termine: 'Terminé',
  erreur: 'Erreur',
};

function numberOrNull(value: string | undefined): number | null {
  if (value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.trunc(n))) : null;
}

export default async function AdminAuditsPage({
  searchParams,
}: {
  searchParams: Promise<{ domaine?: string; statut?: string; min?: string; max?: string; date?: string; supprime?: string }>;
}) {
  const params = await searchParams;
  const csrf = await getCsrfToken();
  const filters = {
    domain: params.domaine ?? '',
    status: params.statut ?? '',
    minScore: numberOrNull(params.min),
    maxScore: numberOrNull(params.max),
    date: params.date ?? '',
  };
  const rows = await listAdminAudits(filters);
  const hasFilter = Boolean(filters.domain || filters.status || filters.minScore !== null || filters.maxScore !== null || filters.date);

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">Administration</span>
        <h1 className="cm-app__title">Audits</h1>
        <p className="cm-muted">Filtrer, relancer (nouvelle version) ou supprimer un audit et ses constats. {rows.length} résultat{rows.length > 1 ? 's' : ''}.</p>
      </header>

      {params.supprime ? (
        <p className="cm-notice cm-notice--success" role="status">
          Audit supprimé avec ses constats, preuves, rapport, badge et contestations liées.
        </p>
      ) : null}

      <form method="get" action="/admin/audits" className="cm-panel cm-admin-filters" aria-label="Filtres des audits">
        <div className="cm-field">
          <label className="cm-field__label" htmlFor="f-domaine">
            Domaine
          </label>
          <input id="f-domaine" name="domaine" type="search" className="cm-input" defaultValue={filters.domain} placeholder="exemple.fr" />
        </div>
        <div className="cm-field">
          <label className="cm-field__label" htmlFor="f-statut">
            Statut
          </label>
          <select id="f-statut" name="statut" className="cm-input" defaultValue={filters.status}>
            <option value="">Tous</option>
            <option value="termine">Terminé</option>
            <option value="en_cours">En cours</option>
            <option value="en_attente">En attente</option>
            <option value="erreur">Erreur</option>
          </select>
        </div>
        <div className="cm-field">
          <label className="cm-field__label" htmlFor="f-min">
            Score min.
          </label>
          <input id="f-min" name="min" type="number" min={0} max={100} className="cm-input" defaultValue={filters.minScore ?? ''} />
        </div>
        <div className="cm-field">
          <label className="cm-field__label" htmlFor="f-max">
            Score max.
          </label>
          <input id="f-max" name="max" type="number" min={0} max={100} className="cm-input" defaultValue={filters.maxScore ?? ''} />
        </div>
        <div className="cm-field">
          <label className="cm-field__label" htmlFor="f-date">
            Date (AAAA-MM-JJ)
          </label>
          <input id="f-date" name="date" type="date" className="cm-input" defaultValue={filters.date} />
        </div>
        <div className="cm-row cm-admin-filters__actions">
          <button type="submit" className="cm-btn cm-btn--primary cm-btn--sm">
            Filtrer
          </button>
          {hasFilter ? (
            <Link href="/admin/audits" className="cm-btn cm-btn--ghost cm-btn--sm">
              Réinitialiser
            </Link>
          ) : null}
        </div>
      </form>

      {rows.length === 0 ? (
        <p className="cm-notice">Aucun audit ne correspond à ces filtres.</p>
      ) : (
        <div className="cm-table-wrap">
          <table className="cm-table" data-testid="admin-audits-table">
            <thead>
              <tr>
                <th scope="col">Domaine</th>
                <th scope="col">Statut</th>
                <th scope="col">Score</th>
                <th scope="col">Date</th>
                <th scope="col">Rapport</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.audit.id}>
                  <td>
                    <strong style={{ overflowWrap: 'anywhere' }}>{row.siteDomain}</strong>
                    <br />
                    <span className="cm-small cm-muted">{row.audit.id}</span>
                  </td>
                  <td>
                    <span
                      className={`cm-status cm-status--${
                        row.audit.status === 'termine'
                          ? 'ok'
                          : row.audit.status === 'erreur'
                            ? 'err'
                            : row.audit.status === 'en_cours'
                              ? 'run'
                              : 'none'
                      }`}
                    >
                      {STATUS_LABEL[row.audit.status] ?? row.audit.status}
                    </span>
                    {row.audit.status === 'erreur' && row.audit.errorCode ? (
                      <span className="cm-small cm-muted"> · {row.audit.errorCode}</span>
                    ) : null}
                  </td>
                  <td className="cm-tnum">{row.audit.score !== null ? `${row.audit.score}/100` : '—'}</td>
                  <td className="cm-tnum">{formatAuditDate(row.audit.completedAt ?? row.audit.createdAt)}</td>
                  <td>
                    {row.audit.status === 'termine' ? (
                      <Link href={`/rapport/${row.reportSlug}`}>Rapport public</Link>
                    ) : (
                      <Link href={`/audit/${row.audit.id}`}>Suivi</Link>
                    )}
                  </td>
                  <td>
                    <div className="cm-row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                      <AdminRelaunchButton auditId={row.audit.id} csrf={csrf} active={row.activeOnSite} />
                      <DeleteAuditForm auditId={row.audit.id} csrf={csrf} domain={row.siteDomain} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
