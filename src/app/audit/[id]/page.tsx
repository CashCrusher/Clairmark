import { getI18n } from '@/i18n/server';
import { OG_LOCALE } from '@/i18n/config';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound } from 'next/navigation';
import { AdvicePlan } from '@/components/AdvicePlan';
import { AuditLauncher } from '@/components/AuditLauncher';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PricingCards } from '@/components/PricingCards';
import { ReportView } from '@/components/ReportView';
import { SiteShell } from '@/components/SiteHeader';
import { buildAdvicePlan } from '@/lib/clairmark/advice';
import { getAuthContext } from '@/lib/clairmark/auth/session';
import { getReportAccess } from '@/lib/clairmark/report-access';
import { gridForVersion } from '@/lib/clairmark/grid-registry';
import { bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { fixForCriterion, outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { getAuditDetails } from '@/lib/clairmark/storage/repo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const { id } = await params;
  const details = await getAuditDetails(id);
  const base: Metadata = {
    title: t("Résultat de l’audit"),
    description: t("Résultat d’audit de preuve sociale Clairmark : score daté, bande et domaine."),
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
  const description = t('{domain} obtient {score}/100 ({band}) sur la preuve sociale, audité le {date}. {grid} : {count} critères.', { domain: audit.domain, score: audit.score, band: bandLabel, date, grid: t(grid.label), count: grid.criteria.length });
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

export default async function AuditResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getI18n();
  const { id } = await params;
  const details = await getAuditDetails(id);
  if (!details) notFound();
  const { audit, report } = details;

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
              {t("Code :")}{' '}<code>{audit.errorCode ?? t('inconnu')}</code> {t("· Adresse testée :")}{' '}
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
  const band = bandForScore(outcome.score);
  const tone = band.tone;
  const score = Math.max(0, Math.min(100, Math.round(outcome.score)));
  const publicReportId = report?.publicSlug ?? report?.id ?? audit.id;

  const auth = await getAuthContext().catch(() => null);
  const ownerOrgId = audit.organizationId ?? report?.organizationId ?? null;
  const access = getReportAccess({
    authenticated: Boolean(auth),
    viewerPlan: auth?.organization.plan,
    viewerOrgId: auth?.organization.id ?? null,
    ownerOrgId,
  });
  const advicePlan = access.showAdvice
    ? buildAdvicePlan({ outcome, domain: audit.domain, auditedAt: auditedAtIso, aiAnalysis: audit.aiAnalysis })
    : null;
  const privateHref = access.isOwner ? `/app/sites/${audit.siteId}` : null;

  return (
    <SiteShell>
      <div className="cm-rp" data-viewer={access.authenticated ? 'member' : 'anonymous'}>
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
          </div>
          <div className="cm-rp-herocopy">
            <h1 className="cm-rp-title">{audit.domain}</h1>
            <p className="cm-rp-lede">{t(band.hint)}</p>
            {access.authenticated ? (
              <div className="cm-rp-heroactions">
                {privateHref ? (
                  <Link href={privateHref} className={buttonClass('primary')} data-testid="private-report-link">
                    {t("Ouvrir mon rapport privé")}{' '}
                  </Link>
                ) : null}
                <Link href={`/rapport/${publicReportId}`} className={buttonClass('secondary')} data-testid="public-report-link">
                  {t("Ouvrir le rapport public")}{' '}
                </Link>
              </div>
            ) : null}
          </div>
        </header>

        {!access.authenticated ? (
          <>
            {/* Verrou de la description : le HTML ne contient aucun constat réel. */}
            <section className="cm-rp-card" aria-labelledby="description-verrouillee-titre" data-testid="score-description-locked">
              <div className="cm-stack" style={{ gap: 10 }}>
                <span className="cm-eyebrow">{t("Description de la note")}</span>
                <h2 id="description-verrouillee-titre" className="cm-rp-h3">
                  {t("Créez un compte gratuit pour voir la description de cette note")}{' '}
                </h2>
                <p className="cm-rp-sub">
                  {t("Le détail des critères, les constats et leurs preuves sont réservés aux membres. Le score, la bande et la date restent gratuits et publics.")}{' '}
                </p>
                <div className="cm-locked-preview" aria-hidden="true" data-testid="description-blurred">
                  {[0, 1, 2].map((row) => (
                    <div key={row} className="cm-locked-preview__row">
                      <span className="cm-locked-preview__bar" style={{ width: `${68 - row * 12}%` }} />
                      <span className="cm-locked-preview__pill" />
                    </div>
                  ))}
                </div>
                <div className="cm-rp-row">
                  <Link href={`/inscription?rattacher=${audit.id}`} className={buttonClass('primary')} data-testid="signup-to-unlock">
                    {t("Créer un compte gratuit")}{' '}
                  </Link>
                  <Link href={`/connexion?next=${encodeURIComponent(`/audit/${audit.id}`)}`} className={buttonClass('secondary')} data-testid="login-to-unlock">
                    {t("Se connecter")}{' '}
                  </Link>
                </div>
              </div>
            </section>

            {/* Widget flouté pour un visiteur non connecté : aucun code réel exposé. */}
            <section className="cm-rp-card" aria-labelledby="widget-verrouille-titre" data-testid="widget-locked">
              <div className="cm-stack" style={{ gap: 10 }}>
                <span className="cm-eyebrow">{t("Widget")}</span>
                <h2 id="widget-verrouille-titre" className="cm-rp-h3">
                  {t("Affichez votre score sur votre site")}{' '}
                </h2>
                <p className="cm-rp-sub">
                  {t("Le widget est gratuit dès que vous avez créé un compte. Il affiche le score daté de votre site et renvoie vers votre rapport public.")}{' '}
                </p>
                <div className="cm-widget-preview cm-widget-preview--blurred" aria-hidden="true">
                  <span className="cm-widget-preview__logo">clairmark</span>
                  <span className="cm-widget-preview__score">84<span>/100</span></span>
                  <span className="cm-widget-preview__meta">exemple.fr · 24.12.2026</span>
                </div>
                <div className="cm-rp-row">
                  <Link href={`/inscription?rattacher=${audit.id}`} className={buttonClass('primary', 'sm')} data-testid="widget-signup">
                    {t("Créer un compte pour obtenir le widget")}{' '}
                  </Link>
                </div>
              </div>
            </section>
          </>
        ) : null}

        {!access.authenticated ? <PricingCards context="onboarding" currentPlan="gratuit" auditId={audit.id} /> : null}

        {access.authenticated ? (
          <section aria-labelledby="rapport-complet-titre" data-testid="full-report">
            <div className="cm-rp-sectionhead">
              <span className="cm-eyebrow">{t("Le rapport complet")}</span>
              <h2 id="rapport-complet-titre" className="cm-rp-h2">
                {t("Tous les constats, leur preuve et leur correction")}{' '}
              </h2>
              <p className="cm-rp-sub">
                {t("Les")}{' '}{grid.criteria.length} {t("critères de la grille, regroupés par pilier : état, points, constat et preuve citée pour chacun.")}{' '}
              </p>
            </div>
            <ReportView
              outcome={outcome}
              fixFor={access.showAdvice ? fixForCriterion : undefined}
              showFix={access.showAdvice}
              showSubscores={false}
              aiAnalysis={audit.aiAnalysis}
              webSearch={audit.webSearch}
            />
          </section>
        ) : null}

        {access.showAdvice && advicePlan ? (
          <section aria-labelledby="conseils-titre" data-testid="advice-unlocked">
            <div className="cm-rp-sectionhead">
              <span className="cm-eyebrow">{t("Conseils personnalisés")}</span>
              <h2 id="conseils-titre" className="cm-rp-h2">
                {t("Plan d’action par pilier, priorisé par points gagnables")}{' '}
              </h2>
              <p className="cm-rp-sub">
                {t("Pour chaque pilier, la preuve constatée sur")}{' '}{audit.domain}{t(", le correctif concret à faire et le gain estimé en points, lus dans la grille de l’audit.")}{' '}
              </p>
            </div>
            <AdvicePlan plan={advicePlan} unlocked variant="app" />
          </section>
        ) : null}

        {access.authenticated && !access.showAdvice && access.isOwner ? (
          <section className="cm-rp-card cm-rp-card--mint" aria-labelledby="offre-pro-titre" data-testid="advice-upgrade-card">
            <div className="cm-stack" style={{ gap: 10 }}>
              <h2 id="offre-pro-titre" className="cm-rp-h3">{t("Envie de savoir comment améliorer cette note ?")}</h2>
              <p className="cm-rp-sub">
                {t("Le plan d’action personnalisé, les correctifs concrets et le widget auto-actualisé sont inclus dans les offres Pro et Agence.")}{' '}
              </p>
              <div className="cm-rp-row">
                <Link href="/app/facturation" className={buttonClass('primary', 'sm')}>{t("Voir les offres")}</Link>
                <Link href={privateHref ?? '/app'} className={buttonClass('secondary', 'sm')}>{t("Ouvrir mon espace")}</Link>
              </div>
            </div>
          </section>
        ) : null}

        {!access.authenticated ? (
          <section className="cm-rp-cta" aria-labelledby="cta-audit-titre">
            <div>
              <h2 id="cta-audit-titre" className="cm-rp-h2">{t("Et votre site, que prouve-t-il ?")}</h2>
              <p className="cm-rp-sub" style={{ marginTop: 8 }}>
                {t("Lancez votre propre audit gratuitement, sans compte, et découvrez votre score en quelques secondes.")}{' '}
              </p>
            </div>
            <div className="cm-rp-cta__actions">
              <Link href="/audit" className={buttonClass('primary', 'lg')}>{t("Auditer mon site")}</Link>
            </div>
          </section>
        ) : null}

        <div className="cm-rp-row">
          <Link href={`/rapport/${publicReportId}`} className={buttonClass('ghost', 'sm')} data-testid="public-report-link-bottom">
            {t("Voir le rapport public")}{' '}
          </Link>
        </div>
      </div>
    </SiteShell>
  );
}
