import { getI18n } from '@/i18n/server';
import { OG_LOCALE } from '@/i18n/config';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound } from 'next/navigation';
import { AuditLauncher } from '@/components/AuditLauncher';
import { BrakeCard } from '@/components/BrakeCard';
import { Button, buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { CopyField } from '@/components/CopyField';
import { RenderNotice } from '@/components/RenderNotice';
import { ReportView } from '@/components/ReportView';
import { ScoreBadge } from '@/components/ScoreBadge';
import { SiteShell } from '@/components/SiteHeader';
import { badgeDownloadUrls, badgeIframeSnippet } from '@/lib/clairmark/badge-embed';
import type { PageRole } from '@/lib/clairmark/domain';
import { getEnv } from '@/lib/clairmark/env';
import { gridForVersion } from '@/lib/clairmark/grid-registry';
import { PRO_FEATURES } from '@/lib/clairmark/plans';
import { bandForScore, BADGE_REFRESH_DAYS, formatAuditDate } from '@/lib/clairmark/scoring';
import { fixForCriterion, outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { getAuditDetails } from '@/lib/clairmark/storage/repo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const { id } = await params;
  const details = await getAuditDetails(id);
  const base: Metadata = {
    title: t("Résultat de l’audit"),
    description: t("Résultat d’audit de preuve sociale Clairmark : score daté, preuves citées et plan d’action."),
    robots: { index: false, follow: true },
  };
  if (!details) return base;
  const { audit, report } = details;
  const slug = report?.publicSlug ?? report?.id ?? audit.id;
  const image = `/rapport/${slug}/opengraph-image`;
  if (audit.status !== 'termine' || audit.score === null || !audit.band) {
    return {
      ...base,
      title: audit.status === 'erreur' ? t('Audit interrompu — {domain}', { domain: audit.domain }) : t('Audit en cours — {domain}', { domain: audit.domain }),
      description:
        audit.status === 'erreur'
          ? t('L’audit de {domain} n’a pas abouti : aucun score n’a été produit.', { domain: audit.domain })
          : t('L’audit de {domain} est en cours d’analyse par Clairmark.', { domain: audit.domain }),
    };
  }
  const date = formatAuditDate(audit.completedAt ?? audit.createdAt);
  const band = bandForScore(audit.score);
  const grid = gridForVersion(audit.gridVersion);
  const bandLabel = t(band.label);
  const title = t('Audit de {domain} : {score}/100 · {band}', { domain: audit.domain, score: audit.score, band: bandLabel });
  const description = t('{domain} obtient {score}/100 ({band}) sur la preuve sociale, audité le {date}. {grid} : {count} critères, preuves citées et plan d’action.', { domain: audit.domain, score: audit.score, band: bandLabel, date, grid: t(grid.label), count: grid.criteria.length });
  return {
    ...base,
    title,
    description,
    openGraph: {
      type: 'article',
      locale: OG_LOCALE[locale],
      siteName: 'Clairmark',
      title,
      description,
      url: `/audit/${audit.id}`,
      images: [{ url: image, width: 1200, height: 630, alt: t('Audit de {domain} : {score}/100', { domain: audit.domain, score: audit.score }) }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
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

export default async function AuditResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { locale: _locale, t } = await getI18n();
  const { id } = await params;
  const details = await getAuditDetails(id);
  if (!details) notFound();
  const { audit, report, badge } = details;

  if (audit.status === 'en_attente' || audit.status === 'en_cours') {
    return (
      <SiteShell>
        <div className="cm-rp">
          <div className="cm-rp-sectionhead" style={{ marginBottom: 0 }}>
            <span className="cm-eyebrow">{t("Analyse en cours")}</span>
            <h1 className="cm-rp-title">{t("Nous analysons")}{' '}{audit.domain}</h1>
            <p className="cm-rp-lede">
              {t("Lecture des pages publiques, rendu mobile et bureau, calcul du score. Vous pouvez fermer cette page : le résultat reste disponible à cette adresse.")}{' '}</p>
          </div>
          <AuditLauncher resumeAuditId={audit.id} />
        </div>
      </SiteShell>
    );
  }

  if (audit.status === 'erreur') {
    const retryHref = `/audit?url=${encodeURIComponent(audit.url)}`;
    return (
      <SiteShell>
        <div className="cm-rp">
          <div className="cm-rp-sectionhead" style={{ marginBottom: 0 }}>
            <span className="cm-eyebrow">{t("Audit interrompu")}</span>
            <h1 className="cm-rp-title">{t("L’audit de")}{' '}{audit.domain} {t("n’a pas abouti")}</h1>
          </div>
          <Card className="cm-rp-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p className="cm-rp-prio__note">{audit.errorMessage || t("Le site n’a pas pu être analysé.")}</p>
            <p className="cm-rp-sub">
              {t("Aucun score n’a été produit : Clairmark n’invente pas de note quand une page est inaccessible ou bloquée.")}{' '}</p>
            <p className="cm-rp-meta">
              {t("Code :")}{' '}<code>{audit.errorCode ?? 'inconnu'}</code> {t("· Adresse testée :")}{' '}
              <span className="cm-tnum">{audit.url}</span>
            </p>
            <div className="cm-rp-row">
              <Link href={retryHref} className={buttonClass('primary')}>
                {t("Relancer l’audit")}{' '}</Link>
              <Link href="/audit" className={buttonClass('secondary')}>
                {t("Tester une autre adresse")}{' '}</Link>
            </div>
          </Card>
          <p className="cm-rp-method" style={{ marginTop: 0 }}>
            {t("Pistes : vérifiez que l’adresse est publique et sans faute de frappe, que le site répond, et que son fichier robots.txt autorise la lecture.")}{' '}</p>
        </div>
      </SiteShell>
    );
  }

  const outcome = outcomeFromDetails(details);
  if (!outcome) notFound();
  const grid = gridForVersion(audit.gridVersion);

  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatAuditDate(auditedAtIso);
  const ageDays = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000);
  const stale = ageDays > BADGE_REFRESH_DAYS;
  const band = bandForScore(outcome.score);
  const tone = band.tone;
  const appUrl = getEnv().appUrl;
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const embed = badgeIframeSnippet({
    appUrl,
    auditId: audit.id,
    reportUrl: `${appUrl}/rapport/${reportId}`,
    domain: audit.domain,
    score: outcome.score,
    date,
    stale,
  });
  const downloads = badgeDownloadUrls(appUrl, audit.id);
  const durationS = audit.durationMs ? Math.max(1, Math.round(audit.durationMs / 1000)) : null;
  const publicReportId = report?.publicSlug ?? report?.id ?? audit.id;
  const score = Math.max(0, Math.min(100, Math.round(outcome.score)));

  return (
    <SiteShell>
      <div className="cm-rp">
        {/* En-tête du rapport */}
        <header className="cm-rp-hero">
          <div className="cm-rp-scoreblock">
            <div
              className={`cm-rp-score cm-rp-score--${tone}`}
              role="img"
              aria-label={t('Score {score} sur 100, {band}, audité le {date}', { score, band: t(band.label), date })}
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
                {t("Ce rapport a plus de")}{' '}{BADGE_REFRESH_DAYS} {t("jours : relancez l’audit pour actualiser votre score et votre badge.")}{' '}</p>
            ) : null}
          </div>
          <div className="cm-rp-herocopy">
            <span className="cm-eyebrow">{t(grid.label)}</span>
            <h1 className="cm-rp-title">{t("Audit de")}{' '}{audit.domain}</h1>
            <p className="cm-rp-lede">{t(band.hint)}</p>
            <div className="cm-rp-kv">
              <span>
                {t("Pages analysées :")}{' '}<strong className="cm-tnum">{outcome.pages.length}</strong>
              </span>
              {durationS ? (
                <span>
                  {t("Durée :")}{' '}<strong className="cm-tnum">{durationS} s</strong>
                </span>
              ) : null}
              <span>
                {t("Référence :")}{' '}<strong>{audit.id}</strong>
              </span>
            </div>
            <div className="cm-rp-heroactions">
              <Link href={`/rapport/${publicReportId}`} className={buttonClass('primary')} data-testid="public-report-link">
                {t("Ouvrir le rapport public")}{' '}</Link>
              <Link href={`/inscription?rattacher=${audit.id}`} className={buttonClass('secondary')}>
                {t("Créer un compte pour suivre ce site")}{' '}</Link>
            </div>
            <div>
              <ScoreBadge score={outcome.score} date={date} domain={audit.domain} stale={stale} />
            </div>
          </div>
        </header>

        <RenderNotice render={outcome.render} />

        {audit.organizationId === null ? (
          <div className="cm-rp-card cm-rp-card--mint" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 className="cm-rp-h3">{t("Suivez ce site dans votre espace")}</h2>
            <p className="cm-rp-sub">
              {t("Créez un compte gratuit (3 sites maximum) pour rattacher cet audit : vous retrouvez ce rapport, le plan d’action et l’historique sans rien perdre. L’inscription gratuite suffit, sans carte bancaire.")}{' '}</p>
            <div className="cm-rp-row">
              <Link href={`/inscription?rattacher=${audit.id}`} className={buttonClass('primary', 'sm')}>
                {t("Créer un compte et rattacher cet audit")}{' '}</Link>
              <Link href="/connexion" className={buttonClass('ghost', 'sm')}>
                {t("J’ai déjà un compte")}{' '}</Link>
            </div>
          </div>
        ) : null}

        {/* Trois freins prioritaires */}
        <section aria-labelledby="freins-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Par où commencer")}</span>
            <h2 id="freins-titre" className="cm-rp-h2">
              {t("Vos trois freins prioritaires")}{' '}</h2>
            <p className="cm-rp-sub">
              {t("Classés par rapport entre les points gagnés et l’effort demandé. Des pistes, pas des reproches : chaque constat cite sa source.")}{' '}</p>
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
                {t("Tous les critères sont conformes sur les pages lues. Rien d’urgent à corriger : datez vos prochaines preuves et relancez un audit dans quelques mois.")}{' '}</p>
            </div>
          )}
        </section>

        {/* Rapport complet : tous les critères, toutes les preuves, aucun verrou */}
        <section aria-labelledby="rapport-complet-titre" data-testid="full-report">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Le rapport complet")}</span>
            <h2 id="rapport-complet-titre" className="cm-rp-h2">
              {t("Tous les constats, leur preuve et leur correction")}{' '}</h2>
            <p className="cm-rp-sub">
              {t("Les")}{' '}{grid.criteria.length} {t("critères de la grille, regroupés par pilier : état, points, constat, preuve citée et correction pour chacun. Le rapport complet est gratuit et entier, sans verrou ni paiement.")}{' '}</p>
          </div>
          <ReportView outcome={outcome} fixFor={fixForCriterion} aiAnalysis={audit.aiAnalysis} webSearch={audit.webSearch} />
        </section>

        <section className="cm-rp-card cm-rp-card--mint" aria-labelledby="offres-titre" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 id="offres-titre" className="cm-rp-h3">
            {t("Offres Pro et Agence")}{' '}</h2>
          <p className="cm-rp-sub">
            {t("Le rapport de cet audit reste complet et gratuit. Ce qui coûte de la ressource est proposé sur l’offre Pro (19 € HT / mois) et l’offre Agence (79 € HT / mois), HT, TVA ajoutée au paiement. Paiement sécurisé par Whop, résiliable, sans engagement :")}{' '}</p>
          <ul className="cm-rp-pages" style={{ marginTop: 0 }}>
            {PRO_FEATURES.map((item) => (
              <li key={item}>{t(item)}</li>
            ))}
          </ul>
          <div className="cm-rp-row">
            <Link href="/tarifs" className={buttonClass('primary', 'sm')}>
              {t("Voir les offres et tarifs")}{' '}</Link>
            <Link href="/exemple-de-rapport" className={buttonClass('secondary', 'sm')}>
              {t("Voir un exemple de rapport")}{' '}</Link>
            <Link href={`/rapport/${publicReportId}`} className={buttonClass('ghost', 'sm')}>
              {t("Ouvrir le rapport public →")}{' '}</Link>
          </div>
        </section>

        {/* Badge */}
        <section aria-labelledby="badge-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Badge public")}</span>
            <h2 id="badge-titre" className="cm-rp-h2">
              {t("Votre badge public")}{' '}</h2>
            <p className="cm-rp-sub">
              {t("Neutre, daté et non modifiable. Il renvoie vers votre rapport public. Après")}{' '}{BADGE_REFRESH_DAYS} {t("jours, il indique « à actualiser ».")}{' '}</p>
          </div>
          <Card className="cm-rp-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="cm-badge-preview__frame" style={{ width: 'fit-content', maxWidth: '100%' }}>
              <ScoreBadge score={outcome.score} date={date} domain={audit.domain} stale={stale} variant="dark" />
            </div>
            <div className="cm-badge-preview__frame" style={{ background: 'var(--p-bg)', border: '1px solid var(--p-line)', width: 'fit-content', maxWidth: '100%' }}>
              <ScoreBadge score={outcome.score} date={date} domain={audit.domain} stale={stale} href={`/rapport/${publicReportId}`} />
            </div>
            <CopyField label={t("Code à intégrer sur votre site (iframe, hauteur fixe 64 px, chargement différé)")} value={embed} />
            <div className="cm-rp-row">
              <Link href={`/badge/${audit.id}`} className={buttonClass('secondary', 'sm')}>
                {t("Prévisualiser, copier le code et télécharger")}{' '}</Link>
              <a href={downloads.png} className={buttonClass('ghost', 'sm')} download>
                {t("Télécharger le PNG (×2)")}{' '}</a>
              <a href={downloads.svg} className={buttonClass('ghost', 'sm')} download>
                {t("Télécharger le SVG")}{' '}</a>
              <Link href={`/rapport/${publicReportId}`} className={buttonClass('ghost', 'sm')}>
                {t("Voir le rapport public →")}{' '}</Link>
            </div>
            {badge ? (
              <p className="cm-rp-meta">
                {t("Badge émis le")}{' '}<span className="cm-tnum">{formatAuditDate(badge.issuedAt)}</span> {t("· à actualiser après le")}{' '}
                <span className="cm-tnum">{formatAuditDate(badge.refreshAfter)}</span>.
              </p>
            ) : null}
          </Card>
        </section>

        {/* Pages analysées */}
        <details className="cm-rp-card">
          <summary style={{ cursor: 'pointer', fontWeight: 600, minHeight: 44, display: 'flex', alignItems: 'center' }}>
            {t("Pages analysées (")}{outcome.pages.length}{t("), méthode et captures")}{' '}</summary>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 14, gap: 12 }}>
            <ul className="cm-rp-pages" style={{ marginTop: 0 }}>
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
            {audit.captures && audit.captures.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span className="cm-rp-label" style={{ marginBottom: 0 }}>
                  {t("Captures d’écran (mobile 390 px et ordinateur 1280 px)")}{' '}</span>
                <div className="cm-grid cm-grid--2">
                  {audit.captures.map((capture) => (
                    <figure key={capture.file} style={{ display: 'flex', flexDirection: 'column', gap: 6, margin: 0, minWidth: 0 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={capture.url}
                        alt={t('Capture {device} — {label}', { device: capture.device === 'mobile' ? 'mobile' : t('ordinateur'), label: capture.label })}
                        style={{ maxWidth: '100%', height: 'auto', borderRadius: 8, border: '1px solid var(--p-line)' }}
                      />
                      <figcaption className="cm-rp-meta">
                        {t(capture.label)} · {capture.device === 'mobile' ? 'mobile' : t('ordinateur')}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            ) : (
              <p className="cm-rp-method" style={{ marginTop: 0 }}>
                {t("Les captures réelles recadrées sur chaque preuve (témoignage, logos, note, étude de cas, premier écran) sont jointes aux constats des freins ci-dessus et au rapport public.")}{' '}</p>
            )}
            <p className="cm-rp-method" style={{ marginTop: 0 }}>
              {t(grid.label)} ·{' '}
              {audit.aiAnalysis?.status === 'ok'
                ? t("score et constats par règles, analyse IA en commentaire des preuves mesurées (score inchangé)")
                : t("analyse par règles, sans IA")}
              {' '}{t("· contenu des pages traité comme non fiable · chaque preuve cite le DOM rendu, sa position et sa capture.")}{' '}</p>
          </div>
        </details>

        <div className="cm-rp-row">
          <Button href="/audit" variant="primary">
            {t("Auditer un autre site")}{' '}</Button>
          <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
            {t("Exemple de rapport complet")}{' '}</Link>
        </div>
      </div>
    </SiteShell>
  );
}
