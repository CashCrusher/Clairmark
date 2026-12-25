import { getI18n } from '@/i18n/server';
import { OG_LOCALE } from '@/i18n/config';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound, redirect } from 'next/navigation';
import { buttonClass } from '@/components/Button';
import { PublicReportInsights } from '@/components/PublicReportInsights';
import { SiteShell } from '@/components/SiteHeader';
import type { PageRole } from '@/lib/clairmark/domain';
import { ALL_CRITERIA_BY_ID, gridForVersion } from '@/lib/clairmark/grid-registry';
import { BADGE_REFRESH_DAYS, bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { outcomeFromDetails } from '@/lib/clairmark/server/report-data';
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
    description: t("Rapport public d’audit de preuve sociale Clairmark : score daté, piliers et méthode."),
    robots: { index: false, follow: true },
  };
  if (!details || !outcome) return base;
  const { audit } = details;
  const date = formatAuditDate(audit.completedAt ?? audit.createdAt);
  const band = bandForScore(outcome.score);
  const bandLabel = t(band.label);
  const title = t('{domain} : {score}/100 ({band}) — audit de preuve sociale', { domain: audit.domain, score: outcome.score, band: bandLabel });
  const gridMeta = gridForVersion(audit.gridVersion);
  const description = t('Rapport public de {domain} : {score}/100, {band}, audité le {date}. {grid} : {count} critères, méthode et pages analysées.', { domain: audit.domain, score: outcome.score, band: bandLabel, date, grid: t(gridMeta.label), count: gridMeta.criteria.length });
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

/**
 * Page de rapport public : lecture seule.
 * Aucune action (copie, téléchargement, partage, certification) ni conseil.
 * Les actions vivent dans le rapport privé (/app/sites/[id]).
 */
export default async function PublicReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ contestation?: string }>;
}) {
  const { t } = await getI18n();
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
  const score = Math.max(0, Math.min(100, Math.round(outcome.score)));

  return (
    <SiteShell>
      <div className="cm-rp" data-testid="public-report-readonly">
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

        {/* Score global et description générale datée */}
        <header className="cm-rp-hero">
          <div className="cm-rp-scoreblock">
            <div
              className={`cm-rp-score cm-rp-score--${tone}`}
              role="img"
              aria-label={t('Score {score} sur 100, {band}, audité le {date}', { score, band: t(band.label), date: String(date) })}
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

        {/* Piliers : lecture descriptive, sans conseil ni action */}
        <section aria-labelledby="piliers-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Lecture en cinq secondes")}</span>
            <h2 id="piliers-titre" className="cm-rp-h2">
              {t("Les")}{' '}{grid.pillars.length} {t("piliers, note et poids")}{' '}</h2>
            <p className="cm-rp-sub">
              {t("Chaque pilier pèse un nombre fixe de points sur 100. La barre fine montre la part obtenue ; le libellé et le chiffre disent toujours la même chose que la couleur.")}{' '}</p>
          </div>
          <ul className="cm-rp-pillars">
            {outcome.subscores.map((sub) => {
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

        {/* Contenu de lecture seule : synthèse IA, web, limites. Sans correctif ni plan payant. */}
        <PublicReportInsights outcome={outcome} analysis={audit.aiAnalysis} webSearch={audit.webSearch} />

        {/* Pages analysées et méthode */}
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

        {/* Unique appel à l'action, en fin de page */}
        <section className="cm-rp-cta" aria-labelledby="cta-rapport-titre">
          <div>
            <h2 id="cta-rapport-titre" className="cm-rp-h2">
              {t("Et votre site, que prouve-t-il ?")}{' '}</h2>
            <p className="cm-rp-sub" style={{ marginTop: 8 }}>
              {t("Un score sur 100, daté, sept piliers et une méthode publique. Gratuit, sans compte, en quelques secondes.")}{' '}</p>
          </div>
          <div className="cm-rp-cta__actions">
            <Link href="/audit" className={buttonClass('primary', 'lg')} data-testid="audit-my-site">
              {t("Auditer mon site")}{' '}</Link>
          </div>
        </section>

        <p className="cm-rp-contest">
          {t("Un constat est faux ?")}{' '}
          <Link href={`/rapport/${id}/contestation`} data-testid="contestation-link">
            {t("Signaler un constat contesté")}{' '}</Link>
        </p>
      </div>
    </SiteShell>
  );
}
