import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { ReportView } from '@/components/ReportView';
import { ScoreBadge } from '@/components/ScoreBadge';
import { ScoreRing } from '@/components/ScoreRing';
import { SiteShell } from '@/components/SiteHeader';
import type { PageRole } from '@/lib/clairmark/domain';
import { ALL_CRITERIA_BY_ID, gridForVersion } from '@/lib/clairmark/grid-registry';
import { BADGE_REFRESH_DAYS, bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { fixForCriterion, outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { getNewerAuditVersion, getOpenDisputesForAudit } from '@/lib/clairmark/storage/admin-repo';
import { findReportBySlug, getAuditDetails } from '@/lib/clairmark/storage/repo';
import { getOrgPlan } from '@/lib/clairmark/storage/account-repo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const report = await findReportBySlug(id);
  const details = await getAuditDetails(report?.auditId ?? id);
  const outcome = details ? outcomeFromDetails(details) : null;
  const base: Metadata = {
    title: 'Rapport public',
    description: 'Rapport public d’audit de preuve sociale Clairmark : score daté, preuves citées et pistes de correction.',
    // Page de client : non indexée par défaut, mais les liens restent suivis.
    robots: { index: false, follow: true },
  };
  if (!details || !outcome) return base;
  const { audit } = details;
  const date = formatAuditDate(audit.completedAt ?? audit.createdAt);
  const band = bandForScore(outcome.score);
  const title = `${audit.domain} : ${outcome.score}/100 (${band.label}) — audit de preuve sociale`;
  const gridMeta = gridForVersion(audit.gridVersion);
  const description = `Rapport public de ${audit.domain} : ${outcome.score}/100, ${band.label.toLowerCase()}, audité le ${date}. ${gridMeta.label} : ${gridMeta.criteria.length} critères, preuves citées et actions concrètes.`;
  const image = `/rapport/${id}/opengraph-image`;
  return {
    ...base,
    title,
    description,
    alternates: { canonical: `/rapport/${id}` },
    openGraph: {
      type: 'article',
      locale: 'fr_FR',
      siteName: 'Clairmark',
      url: `/rapport/${id}`,
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: `Rapport public Clairmark de ${audit.domain} : ${outcome.score}/100` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

const ROLE_LABEL: Record<PageRole, string> = {
  accueil: 'Accueil',
  tarifs: 'Tarifs',
  clients: 'Clients / témoignages',
  'cas-clients': 'Études de cas',
  'mentions-legales': 'Mentions légales',
  cgv: 'CGV',
  confidentialite: 'Confidentialité',
  contact: 'Contact',
  presse: 'Presse / à propos',
  autre: 'Autre',
};

export default async function PublicReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ contestation?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const report = await findReportBySlug(id);
  const auditId = report?.auditId ?? id;
  const details = await getAuditDetails(auditId);
  if (!details) notFound();
  if (details.audit.status === 'en_attente' || details.audit.status === 'en_cours') {
    redirect(`/audit/${auditId}`);
  }
  if (details.audit.status === 'erreur') notFound();

  const outcome = outcomeFromDetails(details);
  if (!outcome) notFound();

  const { audit } = details;
  const grid = gridForVersion(audit.gridVersion);
  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatAuditDate(auditedAtIso);
  const stale = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
  const band = bandForScore(outcome.score);
  const openDisputes = await getOpenDisputesForAudit(audit.id);
  const newerVersion = await getNewerAuditVersion(audit.id);
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const authCtx = await getAuthContext().catch(() => null);
  const orgPlan = authCtx ? (await getOrgPlan(authCtx.organization.id)).plan : 'gratuit';
  const canDownloadCert = orgPlan === 'pro' || orgPlan === 'agence';

  return (
    <SiteShell>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-stack--lg cm-stack">
          {query.contestation === 'envoyee' ? (
            <p className="cm-notice cm-notice--success" role="status">
              Contestation envoyée. Le rapport publié garde ses constats ; un bandeau « constat contesté, en cours d’examen »
              s’affiche tant que la contestation est ouverte.
            </p>
          ) : null}

          {openDisputes.length > 0 ? (
            <div className="cm-dispute-banner" role="status" data-testid="dispute-banner">
              <span className="cm-dispute-banner__tag">Constat contesté, en cours d’examen</span>
              <p className="cm-small">
                {openDisputes.length === 1 ? 'Le constat suivant fait' : `Les ${openDisputes.length} constats suivants font`}{' '}
                l’objet d’une contestation ouverte :{' '}
                {openDisputes
                  .map((d) => `« ${ALL_CRITERIA_BY_ID.get(d.criterionId)?.label ?? d.criterionId} »`)
                  .join(', ')}
                . Le rapport publié conserve ses constats et son score : seule une nouvelle version, issue d’un nouvel audit,
                pourra les faire évoluer.
              </p>
            </div>
          ) : null}

          <Card hero>
            <div className="cm-report-head">
              <ScoreRing score={outcome.score} band={outcome.band} date={date} size="lg" />
              <div className="cm-stack" style={{ gap: 10 }}>
                <span className="cm-eyebrow">Rapport public · {gridForVersion(outcome.gridVersion).label}</span>
                <h1 className="cm-h1" style={{ fontSize: 'clamp(1.9rem, 4.6vw, 2.75rem)' }}>
                  Preuve sociale de {audit.domain}
                </h1>
                <p className="cm-lede" style={{ fontSize: '1.0625rem' }}>
                  {band.hint}
                </p>
                <div>
                  <ScoreBadge score={outcome.score} date={date} stale={stale} href="/audit" />
                </div>
                <div className="cm-kv">
                  <span>
                    Audité le <strong className="cm-tnum">{date}</strong>
                  </span>
                  <span>
                    <strong>{grid.label}</strong>
                  </span>
                  <span>
                    Pages analysées : <strong className="cm-tnum">{outcome.pages.length}</strong>
                  </span>
                  <span>
                    Version : <strong>{audit.id}</strong>
                  </span>
                </div>
                {newerVersion ? (
                  <p className="cm-small" data-testid="newer-version">
                    Une version plus récente de cet audit existe (auditée le{' '}
                    <strong className="cm-tnum">{formatAuditDate(newerVersion.date)}</strong>
                    {newerVersion.score !== null ? `, score ${newerVersion.score}/100` : ''}) :{' '}
                    <Link href={`/rapport/${newerVersion.auditId}`}>consulter la nouvelle version</Link>.
                  </p>
                ) : null}
                {stale ? (
                  <p className="cm-small" style={{ fontWeight: 600 }}>
                    Rapport de plus de {BADGE_REFRESH_DAYS} jours : les preuves peuvent avoir changé depuis.
                  </p>
                ) : null}
              </div>
            </div>
          </Card>

          <section className="cm-stack" aria-labelledby="certificat-titre">
            <div className="cm-stack" style={{ gap: 6 }}>
              <h2 id="certificat-titre" className="cm-h2">
                Certificat de preuve sociale
              </h2>
              <p className="cm-muted">
                Image générée à partir des données réelles de cet audit, à afficher ou à télécharger.
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/rapport/${id}/certificat`}
              alt={`Certificat de preuve sociale de ${audit.domain}`}
              style={{ maxWidth: '100%', borderRadius: 8, border: '1px solid var(--cm-line, #D5E3E1)' }}
            />
            {canDownloadCert ? (
              <a href={`/rapport/${id}/certificat`} download className={buttonClass('secondary')}>
                Télécharger le certificat
              </a>
            ) : (
              <p className="cm-small cm-muted">Téléchargement réservé aux offres Pro et Agence.</p>
            )}
          </section>

          <ReportView outcome={outcome} fixFor={fixForCriterion} aiAnalysis={audit.aiAnalysis} webSearch={audit.webSearch} />

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Pages analysées</h2>
            <ul className="cm-list">
              {outcome.pages.map((page) => (
                <li key={page.url} className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    <strong>{ROLE_LABEL[page.role]}</strong> · {page.title || page.url}
                    <br />
                    <span className="cm-small cm-muted cm-tnum">
                      {page.url} · HTTP {page.httpStatus} · {page.wordCount} mots
                      {page.render === 'html_brut'
                        ? ' · lecture HTML brut (repli)'
                        : page.render === 'navigateur'
                          ? ` · navigateur${page.devices?.length ? ` (${page.devices.map((d) => (d === 'mobile' ? 'mobile' : 'bureau')).join(' + ')})` : ''}`
                          : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="cm-small cm-muted">
              {audit.aiAnalysis?.status === 'ok'
                ? `Méthode : score et constats calculés par les règles de la ${grid.label} ; l’analyse IA commente uniquement les preuves mesurées, sans modifier le score.`
                : `Méthode : analyse par règles de la ${grid.label}, sans IA.`}{' '}
              Chaque constat cite un extrait, une URL source ou une capture. Le score n’est pas modifiable par le site audité.
            </p>
          </Card>

          <div className="cm-row">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              Calculer le vôtre →
            </Link>
            <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
              Voir un exemple de rapport
            </Link>
          </div>

          <p className="cm-small cm-muted cm-dispute-link">
            Un constat est faux ?{' '}
            <Link href={`/rapport/${reportId}/contestation`} data-testid="contestation-link">
              Signaler un constat contesté
            </Link>
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
