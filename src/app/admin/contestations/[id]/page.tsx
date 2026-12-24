import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound } from 'next/navigation';
import { DisputeActions } from '@/components/AdminForms';
import { EvidenceList } from '@/components/EvidenceList';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getEnv } from '@/lib/clairmark/env';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { getDisputeDetail } from '@/lib/clairmark/storage/admin-repo';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Contestation") };
}
// Le re-audit d'une contestation s'exécute pendant la requête sur Vercel
// (300 s maximum sur le plan Hobby, budget interne 240 s).
export const maxDuration = 300;

const STATUS_LABEL: Record<string, string> = {
  ouverte: 'Ouverte — bandeau affiché sur le rapport',
  en_cours: 'En cours d’examen — bandeau affiché sur le rapport',
  sans_suite: 'Classée sans suite',
  corrigee: 'Corrigée',
};

export default async function AdminDisputeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ traite?: string; reaudit?: string }>;
}) {
  const t = await getT();
  const { id } = await params;
  const query = await searchParams;
  const detail = await getDisputeDetail(id);
  if (!detail) notFound();
  const { dispute, audit, criterion, finding, reaudit } = detail;
  const csrf = await getCsrfToken();
  const closed = dispute.status === 'sans_suite' || dispute.status === 'corrigee';
  const appUrl = getEnv().appUrl;
  const reportUrl = audit ? `${appUrl}/rapport/${audit.id}` : '';

  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <nav className="cm-breadcrumb" aria-label={t("Fil d’Ariane")}>
        <Link href="/admin/contestations">{t("Contestations")}</Link>
        <span aria-hidden="true">/</span>
        <span>{dispute.id}</span>
      </nav>

      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t("Contestation ·")}{' '}{formatAuditDate(dispute.createdAt)}</span>
        <h1 className="cm-app__title" style={{ overflowWrap: 'anywhere' }}>
          {audit?.domain ?? dispute.siteId}
        </h1>
        <p className="cm-muted" data-testid="dispute-status">
          {t("Statut :")}{' '}<strong>{STATUS_LABEL[dispute.status] ?? dispute.status}</strong>
        </p>
      </header>

      {query.traite ? (
        <p className="cm-notice cm-notice--success" role="status" data-testid="dispute-closed-notice">
          {t("Contestation traitée et journalisée. Le bandeau du rapport public a été mis à jour.")}{' '}</p>
      ) : null}
      {query.reaudit ? (
        <p className="cm-notice cm-notice--success" role="status" data-testid="dispute-reaudit-notice">
          {t("Un nouvel audit a été créé pour ce site (nouvelle version du rapport). La contestation reste « en cours d’examen » tant qu’elle n’est pas clôturée.")}{' '}</p>
      ) : null}

      <div className="cm-admin-grid">
        <section className="cm-panel cm-stack" aria-labelledby="plainte-titre">
          <h2 id="plainte-titre" className="cm-h3">
            {t("Demande reçue")}{' '}</h2>
          <dl className="cm-deflist">
            <div>
              <dt>E-mail</dt>
              <dd style={{ overflowWrap: 'anywhere' }}>{dispute.email}</dd>
            </div>
            <div>
              <dt>{t("Critère contesté")}</dt>
              <dd>
                <strong>{t(criterion.label)}</strong> · {criterion.pillarLabel} · {criterion.points} pts
                <br />
                <code className="cm-small">{criterion.id}</code>
              </dd>
            </div>
            <div>
              <dt>{t("Rapport concerné")}</dt>
              <dd>
                {audit ? (
                  <Link href={`/rapport/${audit.id}`} target="_blank">
                    {t("Rapport public (")}{audit.score !== null ? `${audit.score}/100` : 'sans score'})
                  </Link>
                ) : (
                  t("Audit supprimé")
                )}
              </dd>
            </div>
            {dispute.proofUrl ? (
              <div>
                <dt>{t("Preuve fournie")}</dt>
                <dd>
                  <a href={dispute.proofUrl} target="_blank" rel="noopener noreferrer nofollow" style={{ overflowWrap: 'anywhere' }}>
                    {dispute.proofUrl}
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="cm-fix">
            <span className="cm-fix__label">{t("Explication :")}</span>
            <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }} data-testid="dispute-message">
              {dispute.message}
            </span>
          </div>
        </section>

        <section className="cm-panel cm-stack" aria-labelledby="constat-titre">
          <h2 id="constat-titre" className="cm-h3">
            {t("Constat contesté et sa preuve")}{' '}</h2>
          {finding ? (
            <>
              <div className="cm-kv">
                <span>
                  {t("État :")}{' '}<strong>{finding.state}</strong>
                </span>
                <span>
                  {t("Points :")}{' '}
                  <strong className="cm-tnum">
                    {finding.earned}/{finding.max}
                  </strong>
                </span>
                <span>
                  {t("Audit :")}{' '}<strong>{audit?.id}</strong>
                </span>
              </div>
              <p className="cm-small" style={{ fontWeight: 600 }}>
                {t(finding.note)}
              </p>
              {finding.evidence.length > 0 ? (
                <EvidenceList
                  items={finding.evidence.map((e) => ({
                    type: e.type,
                    sourceUrl: e.sourceUrl,
                    extract: e.extract,
                    selector: e.selector,
                    position: e.position,
                    image: e.image,
                    device: e.device,
                  }))}
                />
              ) : (
                <p className="cm-small cm-muted">{t("Aucune preuve n’est attachée à ce constat dans l’audit.")}</p>
              )}
              <div className="cm-fix">
                <span className="cm-fix__label">{t("Action attendue :")}</span>
                <span>{criterion.fixExample}</span>
              </div>
            </>
          ) : (
            <p className="cm-small cm-muted">{t("Le constat correspondant n’existe plus (audit modifié ou supprimé).")}</p>
          )}
        </section>
      </div>

      {dispute.handledBy || closed || reaudit ? (
        <section className="cm-panel cm-stack" aria-labelledby="journal-titre">
          <h2 id="journal-titre" className="cm-h3">
            {t("Journal de traitement")}{' '}</h2>
          <dl className="cm-deflist">
            <div>
              <dt>{t("Traité par")}</dt>
              <dd>{dispute.handledBy ?? '—'}</dd>
            </div>
            <div>
              <dt>{t("Traité le")}</dt>
              <dd className="cm-tnum">{dispute.handledAt ? `${formatAuditDate(dispute.handledAt)}` : '—'}</dd>
            </div>
            <div>
              <dt>Action</dt>
              <dd>
                {dispute.resolutionAction === 'sans_suite'
                  ? t("Classée sans suite")
                  : dispute.resolutionAction === 'reaudite'
                    ? t("Re-audit du site")
                    : dispute.resolutionAction === 'corrigee'
                      ? t("Marquée comme corrigée")
                      : '—'}
              </dd>
            </div>
            {dispute.resolutionNote ? (
              <div>
                <dt>{t("Motif / note")}</dt>
                <dd style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{dispute.resolutionNote}</dd>
              </div>
            ) : null}
            {reaudit ? (
              <div>
                <dt>{t("Nouvelle version")}</dt>
                <dd>
                  <Link href={`/rapport/${reaudit.id}`} target="_blank">
                    {t("Rapport du nouvel audit (")}{reaudit.status}
                    {reaudit.score !== null ? `, ${reaudit.score}/100` : ''})
                  </Link>
                </dd>
              </div>
            ) : null}
            {dispute.resolvedAt ? (
              <div>
                <dt>{t("Clôturée le")}</dt>
                <dd className="cm-tnum">{formatAuditDate(dispute.resolvedAt)}</dd>
              </div>
            ) : null}
          </dl>
        </section>
      ) : null}

      <section className="cm-stack" aria-labelledby="actions-titre">
        <div className="cm-stack" style={{ gap: 4 }}>
          <h2 id="actions-titre" className="cm-h2">
            {t("Traiter la contestation")}{' '}</h2>
          <p className="cm-muted">
            {t("Le rapport publié garde ses constats et sa note. Un re-audit crée une nouvelle version du rapport public ; le bandeau « constat contesté, en cours d’examen » reste affiché sur l’ancien rapport tant que la contestation est ouverte.")}{' '}</p>
        </div>
        <DisputeActions disputeId={dispute.id} csrf={csrf} closed={closed} />
      </section>

      {reportUrl ? (
        <p className="cm-small cm-muted">
          <Link href={`/rapport/${audit?.id}`} target="_blank">
            {t("Voir le rapport public dans un nouvel onglet →")}{' '}</Link>
        </p>
      ) : null}
    </div>
  );
}
