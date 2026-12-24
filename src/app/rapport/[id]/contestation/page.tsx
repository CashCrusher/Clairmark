import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound, redirect } from 'next/navigation';
import { DisputeForm } from '@/components/DisputeForm';
import { SiteShell } from '@/components/SiteHeader';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { ALL_PILLARS_BY_ID as PILLAR_BY_ID, gridForVersion } from '@/lib/clairmark/grid-registry';
import { outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { findReportBySlug, getAuditDetails } from '@/lib/clairmark/storage/repo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
  title: t("Contester un constat"),
  description: t("Signaler à Clairmark un constat faux dans un rapport public d’audit de preuve sociale."),
  robots: { index: false, follow: false },
};
}

export default async function ContestationPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const { id } = await params;
  const report = await findReportBySlug(id);
  const auditId = report?.auditId ?? id;
  const details = await getAuditDetails(auditId);
  if (!details) notFound();
  if (details.audit.status === 'en_attente' || details.audit.status === 'en_cours') redirect(`/audit/${auditId}`);
  const outcome = details ? outcomeFromDetails(details) : null;
  if (!outcome) notFound();

  const { audit } = details;
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const csrf = await getCsrfToken();
  const criteria = gridForVersion(audit.gridVersion).criteria.map((c) => ({ id: c.id, label: c.label, pillarLabel: PILLAR_BY_ID.get(c.pillarId)?.label ?? c.pillarId }));

  return (
    <SiteShell>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <nav className="cm-breadcrumb" aria-label={t("Fil d’Ariane")}>
            <Link href={`/rapport/${reportId}`}>{t("Rapport public")}</Link>
            <span aria-hidden="true">/</span>
            <span>{t("Contester un constat")}</span>
          </nav>
          <div className="cm-stack" style={{ gap: 8 }}>
            <span className="cm-eyebrow">{t("Contestation")}</span>
            <h1 className="cm-h1" style={{ fontSize: 'clamp(1.9rem, 4.5vw, 2.6rem)' }}>
              {t("Un constat est faux ?")}{' '}</h1>
            <p className="cm-lede" style={{ fontSize: '1.0625rem' }}>
              {t("Rapport public de")}{' '}<strong>{audit.domain}</strong>{t(". Décrivez le constat contesté : Clairmark l’examine et peut classer sans suite, marquer le point comme corrigé ou relancer un audit. Le rapport publié conserve ses constats et affiche un bandeau tant que la contestation est ouverte.")}{' '}</p>
          </div>
          <div className="cm-panel">
            <DisputeForm csrf={csrf} reportId={reportId} criteria={criteria} />
          </div>
          <p className="cm-small cm-muted">
            <Link href={`/rapport/${reportId}`}>{t("Revenir au rapport public")}</Link>
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
