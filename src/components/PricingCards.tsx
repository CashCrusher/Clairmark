import { getT } from '@/i18n/server';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { CheckoutLink } from '@/components/landing/CheckoutLink';
import { PLANS, PLAN_FEATURES, type PlanId } from '@/lib/clairmark/plans';
import { WHOP_CHECKOUT_URLS, WHOP_PAYMENT_MENTION, WHOP_TAX_MENTION } from '@/lib/clairmark/whop';

export type PricingContext = 'dashboard' | 'onboarding';

const ORDER: PlanId[] = ['gratuit', 'pro', 'agence'];

/**
 * Cartes d'offres partagées : mêmes données (plans.ts, Whop) et même composant
 * pour la vue du tableau de bord (/app/facturation) et celle du parcours
 * d'audit (/audit/[id]). Seul l'angle du texte change selon le contexte.
 */
export async function PricingCards({
  context,
  currentPlan,
  auditId,
}: {
  context: PricingContext;
  currentPlan: PlanId;
  auditId?: string;
}) {
  const t = await getT();
  const copy =
    context === 'dashboard'
      ? {
          eyebrow: t('Offres'),
          title: t('Choisissez l’offre adaptée à votre suivi'),
          lede: t(
            'Le rapport complet reste gratuit sur toutes les offres. Passez à Pro ou Agence pour suivre plus de sites et automatiser le suivi. Prix hors taxes, TVA ajoutée par Whop au paiement.',
          ),
        }
      : {
          eyebrow: t('Offres'),
          title: t('Ce que débloquent les offres Pro et Agence'),
          lede: t(
            'Votre score et le rapport complet restent gratuits. Créez un compte gratuit pour conserver ce résultat et obtenir le widget. Pro et Agence débloquent le plan d’action, le suivi automatique et plus de sites.',
          ),
        };

  const taglines: Record<PlanId, string> =
    context === 'dashboard'
      ? {
          gratuit: t('Pour un ou deux sites, avec le rapport complet.'),
          pro: t('Pour suivre plusieurs sites dans la durée.'),
          agence: t('Pour gérer plusieurs sites clients à votre marque.'),
        }
      : {
          gratuit: t('Votre score est gratuit et public.'),
          pro: t('Débloquez le plan d’action et le widget auto-actualisé.'),
          agence: t('Plusieurs sites clients, à votre marque.'),
        };

  const freeHref = auditId ? `/inscription?rattacher=${encodeURIComponent(auditId)}` : '/inscription';
  const freeLabel = context === 'onboarding' ? t('Créer un compte gratuit') : t('Créer un compte gratuit');

  return (
    <section className="cm-pricing cm-stack" aria-labelledby={`pricing-${context}-titre`} data-testid={`pricing-${context}`} data-context={context}>
      <div className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{copy.eyebrow}</span>
        <h2 id={`pricing-${context}-titre`} className="cm-h2">
          {copy.title}
        </h2>
        <p className="cm-muted" style={{ maxWidth: '68ch' }}>
          {copy.lede}
        </p>
      </div>
      <div className="cm-price-grid">
        {ORDER.map((id) => {
          const plan = PLANS[id];
          const current = currentPlan === id;
          const featured = id === 'pro';
          const isPaid = id !== 'gratuit';
          return (
            <article
              key={id}
              className={`cm-card cm-price-card${featured ? ' cm-price-card--featured' : ''}`}
              data-testid={`plan-card-${id}`}
              data-current={current ? 'true' : undefined}
            >
              <div className="cm-stack" style={{ gap: 6 }}>
                <div className="cm-between" style={{ gap: 8 }}>
                  <h3 className="cm-h3">{t(plan.label)}</h3>
                  {current ? (
                    <span className="cm-pill">{t('Votre offre actuelle')}</span>
                  ) : isPaid ? (
                    <span className="cm-pill">{t('Sans engagement')}</span>
                  ) : null}
                </div>
                <p className="cm-small cm-muted">{taglines[id]}</p>
              </div>
              <div className="cm-stack" style={{ gap: 4 }}>
                <div className="cm-row" style={{ gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                  <span className="cm-price__amount cm-tnum">{id === 'gratuit' ? '0 €' : plan.priceLabel.split(' ')[0]}</span>
                  <span className="cm-price__period">{id === 'gratuit' ? t('sans frais') : t('HT / mois')}</span>
                </div>
                {isPaid ? <p className="cm-small cm-muted">{t(WHOP_TAX_MENTION)}</p> : null}
              </div>
              <ul className="cm-price__list">
                {PLAN_FEATURES[id].map((feature) => (
                  <li key={feature}>
                    <span className="cm-check" aria-hidden="true">
                      ✓
                    </span>
                    <span>{t(feature)}</span>
                  </li>
                ))}
              </ul>
              <div className="cm-price-card__footer">
                {current ? (
                  <span className="cm-btn cm-btn--secondary cm-btn--md" aria-disabled="true" data-testid={`current-${id}`}>
                    {t('Votre offre actuelle')}
                  </span>
                ) : isPaid ? (
                  <CheckoutLink
                    href={WHOP_CHECKOUT_URLS[id as 'pro' | 'agence']}
                    label={id === 'pro' ? t('Passer à Pro') : t('Choisir Agence')}
                    plan={id as 'pro' | 'agence'}
                    className="cm-btn cm-btn--primary cm-btn--md cm-btn--block"
                    testId={`checkout-${id}`}
                  />
                ) : (
                  <Link href={freeHref} className="cm-btn cm-btn--secondary cm-btn--md cm-btn--block" data-testid="choose-gratuit">
                    {freeLabel}
                  </Link>
                )}
                <span className="cm-small cm-muted">
                  {isPaid ? t(WHOP_PAYMENT_MENTION) : t('Aucun paiement requis. Le rapport complet reste gratuit.')}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
