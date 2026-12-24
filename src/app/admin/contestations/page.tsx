import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { listDisputes } from '@/lib/clairmark/storage/admin-repo';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Contestations") };
}

const STATUS_LABEL: Record<string, string> = {
  ouverte: 'Ouverte',
  en_cours: 'En cours d’examen',
  sans_suite: 'Classée sans suite',
  corrigee: 'Corrigée',
};

export default async function AdminContestationsPage() {
  const t = await getT();
  const rows = await listDisputes();
  const open = rows.filter((r) => r.status === 'ouverte' || r.status === 'en_cours').length;

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t("Administration")}</span>
        <h1 className="cm-app__title">{t("Contestations")}</h1>
        <p className="cm-muted">
          {rows.length} contestation{rows.length > 1 ? 's' : ''}, dont {open} ouverte{open > 1 ? 's' : ''}{t(". Le rapport publié garde ses constats ; une re-audit crée une nouvelle version.")}{' '}</p>
      </header>

      {rows.length === 0 ? (
        <p className="cm-notice" data-testid="admin-disputes-empty">
          {t("Aucune contestation pour l’instant.")}{' '}</p>
      ) : (
        <div className="cm-table-wrap">
          <table className="cm-table" data-testid="admin-disputes-table">
            <thead>
              <tr>
                <th scope="col">{t("Reçue le")}</th>
                <th scope="col">Domaine</th>
                <th scope="col">{t("Critère contesté")}</th>
                <th scope="col">E-mail</th>
                <th scope="col">{t("Statut")}</th>
                <th scope="col">{t("Détail")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="cm-tnum">{formatAuditDate(row.createdAt)}</td>
                  <td>
                    <strong style={{ overflowWrap: 'anywhere' }}>{row.domain}</strong>
                    {row.score !== null ? <span className="cm-small cm-muted"> · {row.score}/100</span> : null}
                  </td>
                  <td>{row.criterionLabel}</td>
                  <td style={{ overflowWrap: 'anywhere' }}>{row.email}</td>
                  <td>
                    <span
                      className={`cm-status cm-status--${
                        row.status === 'ouverte' ? 'warn' : row.status === 'en_cours' ? 'run' : row.status === 'corrigee' ? 'ok' : 'none'
                      }`}
                    >
                      {STATUS_LABEL[row.status] ?? row.status}
                    </span>
                  </td>
                  <td>
                    <Link href={`/admin/contestations/${row.id}`} data-testid={`dispute-link-${row.id}`}>
                      Ouvrir
                    </Link>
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
