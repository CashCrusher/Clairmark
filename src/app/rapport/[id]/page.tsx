import { getI18n, getT } from '@/i18n/server';
import { OG_LOCALE } from '@/i18n/config';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound, redirect } from 'next/navigation';
import { AdvicePlan } from '@/components/AdvicePlan';
import { BrakeCard } from '@/components/BrakeCard';
import { buttonClass } from '@/components/Button';
import { ReportShare } from '@/components/ReportShare';
import { ReportView } from '@/components/ReportView';
import { ScoreBadge } from '@/components/ScoreBadge';
import { SiteShell } from '@/components/SiteHeader';
import { buildAdvicePlan, canViewAdvice } from '@/lib/clairmark/advice';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import type { PageRole } from '@/lib/clairmark/domain';
import { getEnv } from '@/lib/clairmark/env';
import { ALL_CRITERIA_BY_ID, gridForVersion } from '@/lib/clairmark/grid-registry';
import { BADGE_REFRESH_DAYS, bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { fixForCriterion, outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { buildLinkedInCertificationUrl, buildLinkedInMessage } from '@/lib/clairmark/share';
import { getOrgPlan } from '@/lib/clairmark/storage/account-repo';
import { getNewerAuditVersion, getOpenDisputesForAudit } from '@/lib/clairmark/storage/admin-repo';
import { findReportBySlug, getAuditDetails } from '@/lib/clairmark/storage/repo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const { id } = await params;
  const report = await findReportBySlug(id);
  const details = await getAuditDetails(report?.auditId ?? id);
  const outcome = details ? outcomeFromDetails(details) : null;
  const base: Metadata = {
    title: t("Rapport public"),
    description: t("Rapport public d’audit de preuve sociale Clairmark : score daté, preuves citées et pistes de correction."),
    // Page de client : non indexée par défaut, mais les liens restent suivis.
    robots: { index: false, follow: true },
  };
  if (!details || !outcome) return base;
  const { audit } = details;
  const date = formatAuditDate(audit.completedAt ?? audit.createdAt);
  const band = bandForScore(outcome.score);
  const bandLabel = t(band.label);
  const title = t('{domain} : {score}/100 ({band}) — audit de preuve sociale', { domain: audit.domain, score: outcome.score, band: bandLabel });
  const gridMeta = gridForVersion(audit.gridVersion);
  const description = t('Rapport public de {domain} : {score}/100, {band}, audité le {date}. {grid} : {count} critères, preuves citées et actions concrètes.', { domain: audit.domain, score: outcome.score, band: bandLabel, date, grid: t(gridMeta.label), count: gridMeta.criteria.length });
  const image = `/rapport/${id}/opengraph-image`;
  return {
    ...base,
    title,
    description,
    alternates: { canonical: `/rapport/${id}` },
    openGraph: {
      type: 'article',
      locale: OG_LOCALE[locale],
      siteName: 'Clairmark',
      url: `/rapport/${id}`,
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: t('Rapport public Clairmark de {domain} : {score}/100', { domain: audit.domain, score: outcome.score }) }],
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
  const { locale, t } = await getI18n();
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
  const tone = band.tone;
  const openDisputes = await getOpenDisputesForAudit(audit.id);
  const newerVersion = await getNewerAuditVersion(audit.id);
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const appUrl = getEnv().appUrl;
  const publicUrl = `${appUrl}/rapport/${reportId}`;
  const score = Math.max(0, Math.min(100, Math.round(outcome.score)));
  const topBrake = outcome.topBrakes[0] ?? null;
  const authCtx = await getAuthContext().catch(() => null);
  const orgPlan = authCtx ? (await getOrgPlan(authCtx.organization.id)).plan : 'gratuit';
  const canDownloadCert = orgPlan === 'pro' || orgPlan === 'agence';
  const linkedInMessage = buildLinkedInMessage({
    domain: audit.domain,
    score: outcome.score,
    bandLabel: band.label,
    topBrake: topBrake ? { label: topBrake.label, gain: topBrake.gain } : null,
    reportUrl: publicUrl,
  });
  const linkedinCertUrl = buildLinkedInCertificationUrl({
    domain: audit.domain,
    score: outcome.score,
    certUrl: publicUrl,
    certId: audit.id,
    issuedAtIso: auditedAtIso,
  });
  // Conseils personnalisés : en clair seulement pour un membre connecté de
  // l'organisation propriétaire de l'audit, sur une offre Pro ou Agence.
  const auth = await getAuthContext();
  const ownerOrgId = audit.organizationId ?? report?.organizationId ?? null;
  const adviceUnlocked = canViewAdvice({
    viewerOrgId: auth?.organization.id,
    ownerOrgId,
    viewerPlan: auth?.organization.plan,
  });
  const advicePlan = buildAdvicePlan({
    outcome,
    domain: audit.domain,
    auditedAt: auditedAtIso,
    aiAnalysis: audit.aiAnalysis,
  });

  return (
    <SiteShell>
      <div className="cm-rp">
        {query.contestation === 'envoyee' ? (
          <p className="cm-notice cm-notice--success" role="status">
            {t("Contestation envoyée. Le rapport publié garde ses constats ; un bandeau « constat contesté, en cours d’examen » s’affiche tant que la contestation est ouverte.")}{' '}</p>
        ) : null}

        {openDisputes.length > 0 ? (
          <div className="cm-dispute-banner" role="status" data-testid="dispute-banner">
            <span className="cm-dispute-banner__tag">{t("Constat contesté, en cours d’examen")}</span>
            <p className="cm-small">
              {openDisputes.length === 1 ? t('Le constat suivant fait') : t('Les {n} constats suivants font', { n: openDisputes.length })}{' '}
              {t("l’objet d’une contestation ouverte :")}{' '}
              {openDisputes
                .map((d) => `« ${t(ALL_CRITERIA_BY_ID.get(d.criterionId)?.label ?? d.criterionId)} »`)
                .join(', ')}
              {t(". Le rapport publié conserve ses constats et son score : seule une nouvelle version, issue d’un nouvel audit, pourra les faire évoluer.")}{' '}</p>
          </div>
        ) : null}

        {/* ------------------------------ Score global ------------------------------ */}
        <header className="cm-rp-hero">
          <div className="cm-rp-scoreblock">
            <div
              className={`cm-rp-score cm-rp-score--${tone}`}
              role="img"
              aria-label={`Score ${score} sur 100, ${band.label}, audité le ${date}`}
              data-testid="report-score"
            >
              <span className="cm-rp-score__num cm-tnum" aria-hidden="true">
                {score}
              </span>
              <span className="cm-rp-score__denom cm-tnum" aria-hidden="true">
                /100
              </span>
            </div>
            <div className="cm-rp-scorebar" aria-hidden="true">
              <span style={{ width: `${score}%` }} />
            </div>
            <span className={`cm-rp-verdict cm-rp-verdict--${tone}`}>
              <span className="cm-rp-verdict__dot" aria-hidden="true" />
              {t(band.label)}
            </span>
            <p className="cm-rp-date">
              {t("Audité le")}{' '}<strong className="cm-tnum">{date}</strong>
            </p>
            {stale ? (
              <p className="cm-rp-date" style={{ color: 'var(--p-warning)', fontWeight: 600 }}>
                {t("Rapport de plus de")}{' '}{BADGE_REFRESH_DAYS} {t("jours : les preuves peuvent avoir changé depuis.")}{' '}</p>
            ) : null}
          </div>

          <div className="cm-rp-herocopy">
            <span className="cm-eyebrow">{t("Rapport public ·")}{' '}{t(grid.label)}</span>
            <h1 className="cm-rp-title">{t("Preuve sociale de")}{' '}{audit.domain}</h1>
            <p className="cm-rp-lede">{t(band.hint)}</p>
            <div className="cm-rp-kv">
              <span>
                <strong className="cm-tnum">{grid.criteria.length} {t("critères")}</strong> sur {grid.pillars.length} piliers
              </span>
              <span>
                {t("Pages analysées :")}{' '}<strong className="cm-tnum">{outcome.pages.length}</strong>
              </span>
              <span>
                {t("Points encore gagnables :")}{' '}
                <strong className="cm-tnum">
                  +{outcome.criteria.reduce((sum, c) => (c.state === 'non_verifiable' ? sum : sum + Math.max(0, c.max - c.earned)), 0)}
                </strong>
              </span>
            </div>
            <div>
              <ScoreBadge score={outcome.score} date={date} stale={stale} href="/audit" />
            </div>
            {newerVersion ? (
              <p className="cm-rp-meta" data-testid="newer-version">
                {t("Une version plus récente de cet audit existe (auditée le")}{' '}
                <strong className="cm-tnum">{formatAuditDate(newerVersion.date)}</strong>
                {newerVersion.score !== null ? `, score ${newerVersion.score}/100` : ''}) :{' '}
                <Link href={`/rapport/${newerVersion.auditId}`}>{t("consulter la nouvelle version")}</Link>.
              </p>
            ) : null}
          </div>
        </header>

        {/* ------------------------------- Certificat ------------------------------- */}
        <section className="cm-rp-section" aria-labelledby="certificat-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Preuve datée")}</span>
            <h2 id="certificat-titre" className="cm-rp-h2">
              {t("Certificat de preuve sociale")}
            </h2>
            <p className="cm-rp-sub">
              {t("Image générée à partir des données réelles de cet audit, à afficher ou à télécharger. Le numéro et la date viennent de l’audit ; le lien mène au rapport public.")}
            </p>
          </div>
          <div className="cm-stack" style={{ gap: 12 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/rapport/${id}/certificat?lang=${locale}`}
              alt={t('Certificat de preuve sociale de {domain}', { domain: audit.domain })}
              style={{ maxWidth: '100%', borderRadius: 8, border: '1px solid var(--cm-line, #D5E3E1)' }}
            />
            {canDownloadCert ? (
              <a href={`/rapport/${id}/certificat?lang=${locale}`} download className={buttonClass('secondary')}>
                {t("Télécharger le certificat")}
              </a>
            ) : (
              <p className="cm-small cm-muted">{t("Téléchargement réservé aux offres Pro et Agence.")}</p>
            )}
          </div>
        </section>

        {/* --------------------------------- Piliers -------------------------------- */}
        <section aria-labelledby="piliers-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Lecture en cinq secondes")}</span>
            <h2 id="piliers-titre" className="cm-rp-h2">
              {t("Les")}{' '}{grid.pillars.length} {t("piliers, note et poids")}{' '}</h2>
            <p className="cm-rp-sub">
              {t("Chaque pilier pèse un nombre fixe de points sur 100. La barre fine montre la part obtenue ; le libellé et le chiffre disent toujours la même chose que la couleur.")}{' '}</p>
          </div>
          <ul className="cm-rp-pillars">
            {outcome.subscores.map(async (sub) => {
  const t = await getT();
              const pct = Math.round((sub.earned / sub.max) * 100);
              const subBand = bandForScore((sub.earned / sub.max) * 100);
              const count = grid.criteria.filter((c) => c.pillarId === sub.pillarId).length;
              return (
                <li key={sub.pillarId} className="cm-rp-pillar">
                  <div className="cm-rp-pillar__top">
                    <span className="cm-rp-pillar__label">{t(sub.label)}</span>
                    <span className="cm-rp-pillar__pts cm-tnum">
                      {sub.earned}
                      <small>/{sub.max}</small>
                    </span>
                  </div>
                  <div
                    className={`cm-rp-bar cm-rp-bar--${subBand.tone}`}
                    role="img"
                    aria-label={t('{pillar} : {earned} sur {max}, {band}', { pillar: t(sub.label), earned: sub.earned, max: sub.max, band: t(subBand.label) })}
                  >
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <div className="cm-rp-pillar__foot">
                    <span className={`cm-rp-pillar__status cm-rp-pillar__status--${subBand.tone}`}>{t(subBand.label)}</span>
                    <span className="cm-tnum">
                      {t('poids {max} pts · {count} critères', { max: sub.max, count })}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* ------------------------------- Priorités ------------------------------- */}
        <section aria-labelledby="priorites-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Par où commencer")}</span>
            <h2 id="priorites-titre" className="cm-rp-h2">
              {outcome.topBrakes.length > 0
                ? t('Les {n} priorités, classées par gain', { n: outcome.topBrakes.length })
                : t("Aucune priorité bloquante")}
            </h2>
            <p className="cm-rp-sub">
              {t("Classées par rapport entre les points à gagner et l’effort demandé. Chaque priorité cite sa preuve et donne la correction en une phrase.")}{' '}</p>
          </div>
          {outcome.topBrakes.length > 0 ? (
            <ol className="cm-rp-prios">
              {outcome.topBrakes.slice(0, 3).map((brake, index) => (
                <li key={brake.criterionId}>
                  <BrakeCard brake={brake} rank={index + 1} />
                </li>
              ))}
            </ol>
          ) : (
            <div className="cm-rp-card">
              <p className="cm-rp-prio__note">
                {t("Tous les critères évaluables sont conformes sur les pages lues. Rien d’urgent à corriger : datez vos prochaines preuves et relancez un audit dans quelques mois.")}{' '}</p>
            </div>
          )}
        </section>

        {/* --------------------------- Tous les constats --------------------------- */}
        <section aria-labelledby="constats-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Le rapport complet")}</span>
            <h2 id="constats-titre" className="cm-rp-h2">
              {t("Tous les constats, leur preuve et leur correction")}{' '}</h2>
            <p className="cm-rp-sub">
              {t("Les")}{' '}{grid.criteria.length} {t("critères de la grille, regroupés par pilier. Le rapport complet est gratuit et entier, sans verrou ni paiement.")}{' '}</p>
          </div>
          <ReportView
            outcome={outcome}
            fixFor={fixForCriterion}
            showSubscores={false}
            aiAnalysis={audit.aiAnalysis}
            webSearch={audit.webSearch}
          />
        </section>

        {/* ------------------- Conseils personnalisés par pilier ------------------ */}
        <section aria-labelledby="conseils-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Conseils personnalisés")}</span>
            <h2 id="conseils-titre" className="cm-rp-h2">
              {t("Plan d’action par pilier, priorisé par points gagnables")}{' '}</h2>
            <p className="cm-rp-sub">
              {t("Pour chaque pilier, la preuve constatée sur")}{' '}{audit.domain}{t(", le correctif concret à faire et le gain estimé en points, lus dans la grille de l’audit. Ces conseils ne changent ni le score ni la grille et ne constituent pas une certification.")}{' '}</p>
          </div>
          <AdvicePlan plan={advicePlan} unlocked={adviceUnlocked} variant="public" />
        </section>

        {/* ------------------------- Lien public et partage ------------------------- */}
        <section className="cm-rp-share" aria-labelledby="partage-titre">
          <div className="cm-rp-sectionhead" style={{ marginBottom: 0 }}>
            <span className="cm-eyebrow">{t("Lien public et partage")}</span>
            <h2 id="partage-titre" className="cm-rp-h2">
              {t("Partagez ce rapport daté")}{' '}</h2>
            <p className="cm-rp-sub">
              {t("Ce lien ouvre le rapport public complet, sans compte. Le score et la date restent inchangés et consultables. Vous pouvez aussi ajouter cet audit comme certification sur votre profil LinkedIn, avec sa date et le lien de vérification.")}{' '}</p>
          </div>
          <p className="cm-rp-share__url">
            <span className="cm-visually-hidden">{t("Adresse du rapport public :")}{' '}</span>
            {publicUrl}
          </p>
          <ReportShare
            url={publicUrl}
            title={`Audit de preuve sociale de ${audit.domain} : ${score}/100`}
            message={linkedInMessage}
            linkedinCertUrl={linkedinCertUrl}
          />
        </section>

        {/* ----------------------------- Pages analysées ---------------------------- */}
        <section className="cm-rp-card cm-rp-card--mint" aria-labelledby="pages-titre">
          <h2 id="pages-titre" className="cm-rp-h3">
            {t("Pages analysées et méthode")}{' '}</h2>
          <ul className="cm-rp-pages">
            {outcome.pages.map((page) => (
              <li key={page.url}>
                <span>
                  <strong>{t(ROLE_LABEL[page.role])}</strong> · {page.title ? t(page.title) : page.url}
                </span>
                <small className="cm-tnum">
                  {page.url} · HTTP {page.httpStatus} · {t('{n} mots', { n: page.wordCount })}
                  {page.render === 'html_brut'
                    ? t("· lecture HTML brut (repli)")
                    : page.render === 'navigateur'
                      ? ` ${t('· navigateur')}${page.devices?.length ? ` (${page.devices.map((d) => (d === 'mobile' ? 'mobile' : t('bureau'))).join(' + ')})` : ''}`
                      : ''}
                </small>
              </li>
            ))}
          </ul>
          <p className="cm-rp-method">
            {audit.aiAnalysis?.status === 'ok'
              ? t('Méthode : score et constats calculés par les règles de la {grid} ; l’analyse IA commente uniquement les preuves mesurées, sans modifier le score.', { grid: t(grid.label) })
              : t('Méthode : analyse par règles de la {grid}, sans IA.', { grid: t(grid.label) })}{' '}
            {t("Chaque constat cite un extrait, une URL source ou une capture. Le score n’est pas modifiable par le site audité.")}{' '}</p>
        </section>

        {/* ------------------------------- Action finale ---------------------------- */}
        <section className="cm-rp-cta" aria-labelledby="cta-rapport-titre">
          <div>
            <h2 id="cta-rapport-titre" className="cm-rp-h2">
              {t("Et votre site, que prouve-t-il ?")}{' '}</h2>
            <p className="cm-rp-sub" style={{ marginTop: 8 }}>
              {t("Un score sur 100, daté, six piliers et trois priorités concrètes. Gratuit, sans compte, en quelques secondes.")}{' '}</p>
          </div>
          <div className="cm-rp-cta__actions">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              {t("Calculer le vôtre →")}{' '}</Link>
            <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
              {t("Voir un exemple de rapport")}{' '}</Link>
          </div>
        </section>

        <p className="cm-rp-contest">
          {t("Un constat est faux ?")}{' '}
          <Link href={`/rapport/${reportId}/contestation`} data-testid="contestation-link">
            {t("Signaler un constat contesté")}{' '}</Link>
        </p>
      </div>
    </SiteShell>
  );
}
