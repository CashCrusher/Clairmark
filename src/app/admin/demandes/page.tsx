import type { Metadata } from 'next';
import { ContactStatusButton } from '@/components/AdminForms';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { listContactRequests } from '@/lib/clairmark/storage/admin-repo';

export const metadata: Metadata = { title: 'Demandes' };

const STATUS_LABEL: Record<string, string> = { nouvelle: 'Nouvelle', lue: 'Lue', traitee: 'Traitée' };

export default async function AdminDemandesPage({
  searchParams,
}: {
  searchParams: Promise<{ maj?: string }>;
}) {
  const params = await searchParams;
  const csrf = await getCsrfToken();
  const requests = await listContactRequests();

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">Administration</span>
        <h1 className="cm-app__title">Demandes de contact</h1>
        <p className="cm-muted">
          {requests.length} demande{requests.length > 1 ? 's' : ''} enregistrée{requests.length > 1 ? 's' : ''}. Marquez-les lues ou
          traitées au fur et à mesure.
        </p>
      </header>

      {params.maj ? (
        <p className="cm-notice cm-notice--success" role="status">
          Statut de la demande mis à jour.
        </p>
      ) : null}

      {requests.length === 0 ? (
        <p className="cm-notice">Aucune demande de contact pour l’instant.</p>
      ) : (
        <div className="cm-stack" style={{ gap: 14 }}>
          {requests.map((request) => (
            <article key={request.id} id={request.id} className="cm-panel cm-stack" style={{ gap: 8 }} data-testid={`demande-${request.id}`}>
              <div className="cm-between" style={{ gap: 8 }}>
                <div className="cm-stack" style={{ gap: 2, minWidth: 0 }}>
                  <h2 className="cm-h3">{request.subject}</h2>
                  <span className="cm-small cm-muted">
                    {request.name} · <span style={{ overflowWrap: 'anywhere' }}>{request.email}</span> ·{' '}
                    <span className="cm-tnum">{formatAuditDate(request.createdAt)}</span>
                  </span>
                </div>
                <span className={`cm-status cm-status--${request.status === 'nouvelle' ? 'warn' : request.status === 'lue' ? 'run' : 'ok'}`}>
                  {STATUS_LABEL[request.status] ?? request.status}
                </span>
              </div>
              <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{request.message}</p>
              <div className="cm-kv">
                {request.site ? (
                  <span>
                    Site : <strong style={{ overflowWrap: 'anywhere' }}>{request.site}</strong>
                  </span>
                ) : null}
                <span>
                  Référence : <strong>{request.id}</strong>
                </span>
              </div>
              <div className="cm-row">
                {request.status !== 'lue' ? (
                  <ContactStatusButton id={request.id} csrf={csrf} status="lue" label="Marquer comme lue" variant="secondary" />
                ) : null}
                {request.status !== 'traitee' ? (
                  <ContactStatusButton id={request.id} csrf={csrf} status="traitee" label="Marquer comme traitée" variant="primary" />
                ) : null}
                {request.status !== 'nouvelle' ? (
                  <ContactStatusButton id={request.id} csrf={csrf} status="nouvelle" label="Rouvrir" variant="ghost" />
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
