import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { JsonLd } from '@/components/JsonLd';
import { CheckoutLink } from '@/components/landing/CheckoutLink';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { UrlForm } from '@/components/landing/UrlForm';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';
import {
  PRICING_COMPARE_ROWS,
  PRICING_FAQ,
  PRICING_PLANS,
  PRICING_VIEW_COPY,
  WHOP_PAYMENT_MENTION,
  parsePricingView,
  type PricingPlan,
  type PricingView,
} from '@/lib/clairmark/pricing';
import { jsonLdBreadcrumb, jsonLdFaq, pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
    title: t('Tarifs'),
    description: t(
      'Tarifs Clairmark : rapport complet gratuit (jusqu’à 3 sites), Pro 19 € HT / mois et Agence 79 € HT / mois (HT, TVA ajoutée au paiement). Paiement sécurisé par Whop, résiliable, sans engagement.',
    ),
    path: '/tarifs',
    updated: '2026-12-25',
    locale,
  });
}

function Check() {
  return (
    <span className="lp-check" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" focusable="false">
        <path d="M2.5 6.2 5 8.7l4.5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** Résout la vue : paramètre ?vue= prioritaire, sinon provenance (landing, espace, audit). */
function resolveView(param: string | string[] | undefined, referer: string | null): PricingView {
  if (param !== undefined) {
    const explicit = parsePricingView(param);
    return explicit;
  }
  if (referer) {
    try {
      const path = new URL(referer).pathname;
      if (/^\/(app|admin)(\/|$)/.test(path)) return 'app';
      if (/^\/(audit|rapport)(\/|$)/.test(path)) return 'audit';
    } catch {
      // Referer invalide : vue publique par défaut.
    }
  }
  return 'public';
}

async function PricingPlanCard({ plan, view, t }: { plan: PricingPlan; view: PricingView; t: (key: string) => string }) {
  const isPaid = plan.ctaKind === 'checkout';
  return (
    <article
      id={`offre-${plan.id}`}
      className={`lp-plan${plan.featured ? ' lp-plan--featured' : ''}`}
      data-plan={plan.id}
    >
      <div className="lp-plan__head">
        <div className="lp-plan__namerow">
          <h3 className="lp-plan__name">{t(plan.name)}</h3>
          {plan.badge ? <span className="lp-plan__pill">{t(plan.badge)}</span> : null}
        </div>
        <p className="lp-plan__tagline">{t(plan.tagline)}</p>
      </div>
      <div className="lp-plan__price">
        <span className="lp-plan__amount cm-tnum">{plan.price}</span>
        {plan.period ? <span className="lp-plan__period">{t(plan.period)}</span> : null}
      </div>
      <p className="lp-plan__tax">{t(plan.priceNote)}</p>
      <ul className="lp-plan__list">
        {plan.features.map((feature) => (
          <li key={feature}>
            <Check />
            <span>{t(feature)}</span>
          </li>
        ))}
      </ul>
      <div className="lp-plan__foot">
        {isPaid ? (
          <CheckoutLink
            href={plan.ctaHref}
            label={t(plan.ctaLabel)}
            plan={plan.id === 'agence' ? 'agence' : 'pro'}
            className={`lp-btn lp-btn--block ${plan.featured ? 'lp-btn--primary' : 'lp-btn--secondary'}`}
            testId={plan.ctaTestId}
          />
        ) : (
          <Link
            href={plan.ctaHref}
            className="lp-btn lp-btn--secondary lp-btn--block"
            data-testid={plan.ctaTestId}
          >
            {t(plan.ctaLabel)}
          </Link>
        )}
        {isPaid ? (
          <p className="lp-small lp-plan__secondary">
            {t('Après paiement, créez votre compte ou connectez-vous avec la même adresse e-mail.')}{' '}
            <Link href="/inscription" className="lp-inline-link">
              {t('Créer un compte')}
            </Link>{' '}
            ·{' '}
            <Link href="/connexion" className="lp-inline-link">
              {t('Se connecter')}
            </Link>
          </p>
        ) : (
          <p className="lp-small lp-plan__secondary">
            {t('Sans compte ou avec un compte gratuit.')}{' '}
            {view === 'app' ? (
              <Link href="/app" className="lp-inline-link">
                {t('Retour à mon espace')}
              </Link>
            ) : (
              <Link href="/inscription" className="lp-inline-link">
                {t('Créer un compte gratuit')}
              </Link>
            )}
          </p>
        )}
        {isPaid ? <p className="lp-small lp-plan__secondary">{t(WHOP_PAYMENT_MENTION)}</p> : null}
      </div>
      <Link href="#comparer" className="lp-inline-link lp-plan__detail">
        {t('Voir le détail dans le comparatif')}{' '}
        <span aria-hidden="true">↓</span>
      </Link>
    </article>
  );
}

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string | string[] }>;
}) {
  const { t } = await getI18n();
  const params = await searchParams;
  const referer = (await headers()).get('referer');
  const view = resolveView(params.vue, referer);
  const copy = PRICING_VIEW_COPY[view];
  const faqItems = PRICING_FAQ.map((item) => ({ question: t(item.question), answer: t(item.answer) }));

  const methodFacts = [
    {
      value: '23',
      label: 'critères',
      note: t('répartis sur 7 piliers pondérés'),
    },
    {
      value: '8',
      label: t('pages max'),
      note: t('accueil + 7 pages utiles (clients, tarifs, mentions légales…), plafond configurable 10'),
    },
    {
      value: '3',
      label: t('bandes publiques'),
      note: t('Critique 0–39 · À renforcer 40–69 · Solide 70–100'),
    },
    {
      value: '0 €',
      label: t('rapport complet'),
      note: t('gratuit sur toutes les offres, aucune offre ne modifie le score'),
    },
  ];

  return (
    <div className="lp lp-pricingpage" data-pricing-view={view}>
      <a className="cm-skip-link" href="#contenu">
        {t('Aller au contenu')}{' '}
      </a>
      <JsonLd
        data={[
          jsonLdBreadcrumb([
            { name: t('Accueil'), path: '/' },
            { name: t('Tarifs'), path: '/tarifs' },
          ]),
          jsonLdFaq(faqItems),
        ]}
      />
      <LandingHeader />

      <main id="contenu">
        <section className="lp-pricing-hero" aria-labelledby="pricing-title">
          <div className="lp-wrap">
            <nav className="lp-breadcrumb" aria-label={t('Fil d’Ariane')}>
              <Link href="/">{t('Accueil')}</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{t('Tarifs')}</span>
            </nav>
            <div className="lp-pricing-context">
              <span className="lp-eyebrow">{t(copy.eyebrow)}</span>
              <Link href={copy.contextHref} className="lp-inline-link lp-pricing-context__back">
                {t(copy.contextBack)}{' '}
              </Link>
            </div>
            <h1 id="pricing-title" className="lp-h1 lp-pricing-hero__title">
              {t(copy.title)}
            </h1>
            <p className="lp-lede">{t(copy.lede)}</p>
            <p className="lp-pricing-hero__note">
              {t('Prix en euros HT, TVA ajoutée au paiement.')} {t(WHOP_PAYMENT_MENTION)}
            </p>
            <div className="lp-pricing-hero__links">
              <a href="#offres" className="lp-btn lp-btn--primary">
                {t('Voir les offres')} <span className="lp-btn__arrow" aria-hidden="true">→</span>
              </a>
              <a href="#comparer" className="lp-btn lp-btn--secondary">
                {t('Comparer les trois offres')}
              </a>
              <a href="#faq" className="lp-btn lp-btn--secondary">
                {t('Questions avant de payer')}
              </a>
            </div>
          </div>
        </section>

        <section className="lp-section lp-section--line" id="offres" aria-label={t('Offres Clairmark')}>
          <div className="lp-wrap">
            <div className="lp-pricing">
              {PRICING_PLANS.map((plan) => (
                <PricingPlanCard key={plan.id} plan={plan} view={view} t={t} />
              ))}
            </div>
            <p className="lp-pricing__note">
              {t('Résiliable à tout moment, sans remboursement au prorata. Détail des limites et questions avant de payer ci-dessous.')}{' '}
              <Link href="/legal/cgv" className="lp-inline-link">
                {t('Lire les conditions de vente')}
              </Link>
              .
            </p>
          </div>
        </section>

        <section className="lp-section lp-section--line" id="comparer" aria-labelledby="pricing-compare-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">{t('Comparatif')}</span>
              <h2 id="pricing-compare-title" className="lp-h2">
                {t('Comparer les trois offres')}
              </h2>
              <p className="lp-head__lede">
                {t('Chaque ligne correspond à une fonction disponible aujourd’hui dans le produit. Le rapport complet reste gratuit sur toutes les offres.')}
              </p>
            </div>
            <div className="lp-compare lp-compare--open">
              <div className="lp-compare__scroll">
                <table>
                  <caption className="cm-visually-hidden">
                    {t('Comparaison des offres Gratuit, Pro et Agence de Clairmark')}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('Fonctionnalité')}</th>
                      <th scope="col">{t('Gratuit')}</th>
                      <th scope="col">Pro</th>
                      <th scope="col">{t('Agence')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PRICING_COMPARE_ROWS.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{t(row.label)}</th>
                        <td>{t(row.gratuit)}</td>
                        <td>{t(row.pro)}</td>
                        <td>{t(row.agence)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-section lp-section--line" id="methode-score" aria-labelledby="pricing-method-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">{t('La méthode')}</span>
              <h2 id="pricing-method-title" className="lp-h2">
                {t('Le score sur 100, la même grille pour toutes les offres.')}
              </h2>
              <p className="lp-head__lede">
                {t('Chaque point s’appuie sur une preuve observée ; quand un critère ne peut pas être mesuré, il est marqué « non mesuré » et aucun point n’est inventé. Gratuit ou payant, la grille et le calcul sont les mêmes.')}{' '}
                {t(GRID_LABEL)}.
              </p>
            </div>
            <ul className="lp-method-grid">
              {methodFacts.map((fact) => (
                <li key={fact.label} className="lp-method-tile">
                  <span className="lp-method-tile__value cm-tnum">{fact.value}</span>
                  <span className="lp-method-tile__label">{t(fact.label)}</span>
                  <span className="lp-method-tile__note">{t(fact.note)}</span>
                </li>
              ))}
            </ul>
            <div className="lp-actions">
              <Link href="/methode" className="lp-link">
                {t('Lire la méthode')} <span aria-hidden="true">→</span>
              </Link>
              <Link href="/fonctionnalites/score" className="lp-link">
                {t('Comprendre le score sur 100')} <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>

        <section className="lp-section lp-section--line" id="faq" aria-labelledby="pricing-faq-title">
          <div className="lp-wrap lp-faqgrid">
            <div className="lp-faqgrid__intro">
              <span className="lp-eyebrow">{t('Questions fréquentes')}</span>
              <h2 id="pricing-faq-title" className="lp-h2">
                {t('Les questions qu’on se pose avant de payer')}
              </h2>
              <p className="lp-head__lede">
                {t('Des réponses courtes, vérifiables dans les conditions de vente et dans le produit. Une autre question ?')}{' '}
                <Link href="/contact" className="lp-inline-link">
                  {t('Écrire à Clairmark')}
                </Link>
                .
              </p>
              <div className="lp-actions">
                <Link href="/legal/cgv" className="lp-link">
                  {t('Lire les conditions de vente')} <span aria-hidden="true">→</span>
                </Link>
                <Link href="/fonctionnalites" className="lp-link">
                  {t('Voir le détail des fonctionnalités')} <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
            <div className="lp-faq">
              {PRICING_FAQ.map((item) => (
                <details key={item.question} className="lp-faq__item">
                  <summary>
                    <span>{t(item.question)}</span>
                    <span className="lp-faq__icon" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p>{t(item.answer)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-final" aria-labelledby="pricing-final-title">
          <div className="lp-wrap lp-final__inner">
            <span className="lp-eyebrow lp-eyebrow--onink">
              {t(view === 'app' ? 'Depuis votre espace' : 'Dernière étape')}
            </span>
            <h2 id="pricing-final-title" className="lp-h2 lp-final__title">
              {t(
                view === 'app'
                  ? 'Ajoutez un site ou changez d’offre depuis votre espace.'
                  : 'Voyez ce que voit un acheteur méfiant.',
              )}
            </h2>
            {view === 'app' ? (
              <>
                <p className="lp-final__lede">
                  {t('Le changement d’offre conserve vos sites et votre historique. Le paiement et la facturation passent par Whop.')}{' '}
                </p>
                <div className="lp-actions">
                  <Link href="/app" className="lp-btn lp-btn--primary">
                    {t('Retour à mon espace')} <span className="lp-btn__arrow" aria-hidden="true">→</span>
                  </Link>
                  <a href="#offres" className="lp-btn lp-btn--secondary">
                    {t('Voir les offres')}
                  </a>
                </div>
              </>
            ) : (
              <>
                <p className="lp-final__lede">
                  {t('Entrez l’adresse de votre site. Le rapport s’affiche sans inscription, avec la preuve de chaque constat.')}{' '}
                </p>
                <UrlForm inputId="pricing-url" variant="final" />
              </>
            )}
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}

