import type { Metadata } from 'next';
import Link from 'next/link';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { getAdminSitesData } from '@/lib/clairmark/storage/admin-repo';

export const metadata: Metadata = { title: 'Sites' };

const CODE_LABEL: Record<string, string> = {
  robots_interdit: 'Robots.txt interdit la lecture',
  adresse_interne_refusee: 'Adresse interne ou port refusé',
  identifiants_url_refuses: 'Identifiants dans l’URL',
  schema_non_supporte: 'Schéma non supporté',
  url_invalide: 'URL invalide',
  http_erreur: 'Erreur HTTP',
  inaccessible: 'Site inaccessible',
};

export default async function AdminSitesPage() {
  const data = await getAdminSitesData();

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">Administration</span>
        <h1 className="cm-app__title">Sites</h1>
        <p className="cm-muted">Domaines audités plusieurs fois et domaines bloqués par un refus technique ou un délai de relance.</p>
      </header>

      <section className="cm-stack" aria-labelledby="multi-titre">
        <h2 id="multi-titre" className="cm-h2">
          Domaines audités plusieurs fois
        </h2>
        {data.multiAudited.length === 0 ? (
          <p className="cm-notice">Aucun domaine n’a encore été audité plusieurs fois.</p>
        ) : (
          <div className="cm-table-wrap">
            <table className="cm-table" data-testid="admin-sites-multi">
              <thead>
                <tr>
                  <th scope="col">Domaine</th>
                  <th scope="col">Audits</th>
                  <th scope="col">Dernier score</th>
                  <th scope="col">Dernier audit</th>
                  <th scope="col">Statut</th>
                </tr>
              </thead>
              <tbody>
                {data.multiAudited.map((row) => (
                  <tr key={row.domain}>
                    <td>
                      <strong style={{ overflowWrap: 'anywhere' }}>{row.domain}</strong>
                    </td>
                    <td className="cm-tnum">{row.count}</td>
                    <td className="cm-tnum">{row.lastScore !== null ? `${row.lastScore}/100` : '—'}</td>
                    <td>
                      <Link href={`/audit/${row.lastAuditId}`} className="cm-tnum">
                        {formatAuditDate(row.lastDate)}
                      </Link>
                    </td>
                    <td>{row.lastStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="cm-stack" aria-labelledby="bloques-titre">
        <h2 id="bloques-titre" className="cm-h2">
          Domaines bloqués
        </h2>
        <div className="cm-admin-grid">
          <div className="cm-panel cm-stack">
            <h3 className="cm-h3">Refus techniques</h3>
            {data.blocked.length === 0 ? (
              <p className="cm-small cm-muted">Aucun domaine bloqué par un refus technique.</p>
            ) : (
              <div className="cm-table-wrap">
                <table className="cm-table" data-testid="admin-sites-blocked">
                  <thead>
                    <tr>
                      <th scope="col">Domaine</th>
                      <th scope="col">Cause</th>
                      <th scope="col">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.blocked.map((row) => (
                      <tr key={`${row.domain}-${row.code}`}>
                        <td>
                          <Link href={`/audit/${row.auditId}`}>{row.domain}</Link>
                        </td>
                        <td>
                          <strong>{CODE_LABEL[row.code] ?? row.code}</strong>
                          <br />
                          <code className="cm-small">{row.code}</code>
                        </td>
                        <td className="cm-tnum">{formatAuditDate(row.date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="cm-panel cm-stack">
            <h3 className="cm-h3">Délai de relance par domaine</h3>
            {data.cooldown.length === 0 ? (
              <p className="cm-small cm-muted">
                Aucun domaine en délai de relance actuellement (limite par domaine désactivée ou délai écoulé).
              </p>
            ) : (
              <ul className="cm-list">
                {data.cooldown.map((row) => (
                  <li key={row.domain} className="cm-list__item">
                    <span className="cm-list__dash" aria-hidden="true">
                      —
                    </span>
                    <span>
                      <strong>{row.domain}</strong> · encore {row.remainingMinutes} min
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
