import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { BrakeCard } from '@/components/BrakeCard';
import { buttonClass } from '@/components/Button';
import { ReportShare } from '@/components/ReportShare';
import { ReportView } from '@/components/ReportView';
import { ScoreBadge } from '@/components/ScoreBadge';
import { SiteShell } from '@/components/SiteHeader';
import type { PageRole } from '@/lib/clairmark/domain';
import { getEnv } from '@/lib/clairmark/env';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { ALL_CRITERIA_BY_ID, gridForVersion } from '@/lib/clairmark/grid-registry';
import { BADGE_REFRESH_DAYS, bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { fixForCriterion, outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { buildLinkedInMessage } from '@/lib/clairmark/share';
import { getOrgPlan } from '@/lib/clairmark/storage/account-repo';
import { getNewerAuditVersion, getOpenDisputesForAudit } from '@/lib/clairmark/storage/admin-repo';
import { findReportBySlug, getAuditDetails } from '@/lib/clairmark/storage/repo';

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

  return (
    <SiteShell>
      <div className="cm-rp">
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
              {band.label}
            </span>
            <p className="cm-rp-date">
              Audité le <strong className="cm-tnum">{date}</strong>
            </p>
            {stale ? (
              <p className="cm-rp-date" style={{ color: 'var(--p-warning)', fontWeight: 600 }}>
                Rapport de plus de {BADGE_REFRESH_DAYS} jours : les preuves peuvent avoir changé depuis.
              </p>
            ) : null}
          </div>

          <div className="cm-rp-herocopy">
            <span className="cm-eyebrow">Rapport public · {grid.label}</span>
            <h1 className="cm-rp-title">Preuve sociale de {audit.domain}</h1>
            <p className="cm-rp-lede">{band.hint}</p>
            <div className="cm-rp-kv">
              <span>
                <strong className="cm-tnum">{grid.criteria.length} critères</strong> sur {grid.pillars.length} piliers
              </span>
              <span>
                Pages analysées : <strong className="cm-tnum">{outcome.pages.length}</strong>
              </span>
              <span>
                Points encore gagnables :{' '}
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
                Une version plus récente de cet audit existe (auditée le{' '}
                <strong className="cm-tnum">{formatAuditDate(newerVersion.date)}</strong>
                {newerVersion.score !== null ? `, score ${newerVersion.score}/100` : ''}) :{' '}
                <Link href={`/rapport/${newerVersion.auditId}`}>consulter la nouvelle version</Link>.
              </p>
            ) : null}
          </div>
        </header>

        {/* ------------------------------- Certificat ------------------------------- */}
        <section className="cm-rp-section" aria-labelledby="certificat-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">Preuve datée</span>
            <h2 id="certificat-titre" className="cm-rp-h2">
              Certificat de preuve sociale
            </h2>
            <p className="cm-rp-sub">
              Image générée à partir des données réelles de cet audit, à afficher ou à télécharger. Le numéro et la date
              viennent de l’audit ; le lien mène au rapport public.
            </p>
          </div>
          <div className="cm-stack" style={{ gap: 12 }}>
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
          </div>
        </section>

        {/* --------------------------------- Piliers -------------------------------- */}
        <section aria-labelledby="piliers-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">Lecture en cinq secondes</span>
            <h2 id="piliers-titre" className="cm-rp-h2">
              Les {grid.pillars.length} piliers, note et poids
            </h2>
            <p className="cm-rp-sub">
              Chaque pilier pèse un nombre fixe de points sur 100. La barre fine montre la part obtenue ; le libellé et le
              chiffre disent toujours la même chose que la couleur.
            </p>
          </div>
          <ul className="cm-rp-pillars">
            {outcome.subscores.map((sub) => {
              const pct = Math.round((sub.earned / sub.max) * 100);
              const subBand = bandForScore((sub.earned / sub.max) * 100);
              const count = grid.criteria.filter((c) => c.pillarId === sub.pillarId).length;
              return (
                <li key={sub.pillarId} className="cm-rp-pillar">
                  <div className="cm-rp-pillar__top">
                    <span className="cm-rp-pillar__label">{sub.label}</span>
                    <span className="cm-rp-pillar__pts cm-tnum">
                      {sub.earned}
                      <small>/{sub.max}</small>
                    </span>
                  </div>
                  <div
                    className={`cm-rp-bar cm-rp-bar--${subBand.tone}`}
                    role="img"
                    aria-label={`${sub.label} : ${sub.earned} sur ${sub.max}, ${subBand.label}`}
                  >
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <div className="cm-rp-pillar__foot">
                    <span className={`cm-rp-pillar__status cm-rp-pillar__status--${subBand.tone}`}>{subBand.label}</span>
                    <span className="cm-tnum">
                      poids {sub.max} pts · {count} critère{count > 1 ? 's' : ''}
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
            <span className="cm-eyebrow">Par où commencer</span>
            <h2 id="priorites-titre" className="cm-rp-h2">
              {outcome.topBrakes.length > 0
                ? `Les ${outcome.topBrakes.length} priorité${outcome.topBrakes.length > 1 ? 's' : ''}, classées par gain`
                : 'Aucune priorité bloquante'}
            </h2>
            <p className="cm-rp-sub">
              Classées par rapport entre les points à gagner et l’effort demandé. Chaque priorité cite sa preuve et donne la
              correction en une phrase.
            </p>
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
                Tous les critères évaluables sont conformes sur les pages lues. Rien d’urgent à corriger : datez vos prochaines
                preuves et relancez un audit dans quelques mois.
              </p>
            </div>
          )}
        </section>

        {/* --------------------------- Tous les constats --------------------------- */}
        <section aria-labelledby="constats-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">Le rapport complet</span>
            <h2 id="constats-titre" className="cm-rp-h2">
              Tous les constats, leur preuve et leur correction
            </h2>
            <p className="cm-rp-sub">
              Les {grid.criteria.length} critères de la grille, regroupés par pilier. Le rapport complet est gratuit et entier,
              sans verrou ni paiement.
            </p>
          </div>
          <ReportView
            outcome={outcome}
            fixFor={fixForCriterion}
            showSubscores={false}
            aiAnalysis={audit.aiAnalysis}
            webSearch={audit.webSearch}
          />
        </section>

        {/* ------------------------- Lien public et partage ------------------------- */}
        <section className="cm-rp-share" aria-labelledby="partage-titre">
          <div className="cm-rp-sectionhead" style={{ marginBottom: 0 }}>
            <span className="cm-eyebrow">Lien public et partage</span>
            <h2 id="partage-titre" className="cm-rp-h2">
              Partagez ce rapport daté
            </h2>
            <p className="cm-rp-sub">
              Ce lien ouvre le rapport public complet, sans compte. Le score et la date restent inchangés et consultables.
            </p>
          </div>
          <p className="cm-rp-share__url">
            <span className="cm-visually-hidden">Adresse du rapport public : </span>
            {publicUrl}
          </p>
          <ReportShare url={publicUrl} title={`Audit de preuve sociale de ${audit.domain} : ${score}/100`} message={linkedInMessage} />
        </section>

        {/* ----------------------------- Pages analysées ---------------------------- */}
        <section className="cm-rp-card cm-rp-card--mint" aria-labelledby="pages-titre">
          <h2 id="pages-titre" className="cm-rp-h3">
            Pages analysées et méthode
          </h2>
          <ul className="cm-rp-pages">
            {outcome.pages.map((page) => (
              <li key={page.url}>
                <span>
                  <strong>{ROLE_LABEL[page.role]}</strong> · {page.title || page.url}
                </span>
                <small className="cm-tnum">
                  {page.url} · HTTP {page.httpStatus} · {page.wordCount} mots
                  {page.render === 'html_brut'
                    ? ' · lecture HTML brut (repli)'
                    : page.render === 'navigateur'
                      ? ` · navigateur${page.devices?.length ? ` (${page.devices.map((d) => (d === 'mobile' ? 'mobile' : 'bureau')).join(' + ')})` : ''}`
                      : ''}
                </small>
              </li>
            ))}
          </ul>
          <p className="cm-rp-method">
            {audit.aiAnalysis?.status === 'ok'
              ? `Méthode : score et constats calculés par les règles de la ${grid.label} ; l’analyse IA commente uniquement les preuves mesurées, sans modifier le score.`
              : `Méthode : analyse par règles de la ${grid.label}, sans IA.`}{' '}
            Chaque constat cite un extrait, une URL source ou une capture. Le score n’est pas modifiable par le site audité.
          </p>
        </section>

        {/* ------------------------------- Action finale ---------------------------- */}
        <section className="cm-rp-cta" aria-labelledby="cta-rapport-titre">
          <div>
            <h2 id="cta-rapport-titre" className="cm-rp-h2">
              Et votre site, que prouve-t-il ?
            </h2>
            <p className="cm-rp-sub" style={{ marginTop: 8 }}>
              Un score sur 100, daté, six piliers et trois priorités concrètes. Gratuit, sans compte, en quelques secondes.
            </p>
          </div>
          <div className="cm-rp-cta__actions">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              Calculer le vôtre →
            </Link>
            <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
              Voir un exemple de rapport
            </Link>
          </div>
        </section>

        <p className="cm-rp-contest">
          Un constat est faux ?{' '}
          <Link href={`/rapport/${reportId}/contestation`} data-testid="contestation-link">
            Signaler un constat contesté
          </Link>
        </p>
      </div>
    </SiteShell>
  );
}
