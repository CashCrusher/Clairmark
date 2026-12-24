import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { JsonLd } from '@/components/JsonLd';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';
import { AGENCE_FEATURES, PRO_FEATURES } from '@/lib/clairmark/plans';
import { WHOP_CHECKOUT_URLS, WHOP_PAYMENT_MENTION } from '@/lib/clairmark/whop';
import { jsonLdFaq, pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Tarifs"),
  description:
    t("Tarifs Clairmark : rapport complet gratuit (jusqu’à 3 sites), Pro 19 € HT / mois et Agence 79 € HT / mois (HT, TVA ajoutée au paiement). Paiement sécurisé par Whop, résiliable, sans engagement."),
  path: '/tarifs',
  updated: '2026-12-23',
  locale,
});
}

/** Réponses de la FAQ affichée sur la page, reprises à l’identique dans le JSON-LD FAQPage. */
const FAQ_ITEMS = [
  {
    question: 'Comment se passe le paiement ?',
    answer:
      'Paiement sécurisé par Whop, résiliable, sans engagement. Le bouton d’une offre payante ouvre la page de paiement Whop ; l’abonnement est mensuel et sans engagement. Aucune coordonnée bancaire n’est stockée par Clairmark.',
  },
  {
    question: 'Que comprend l’offre Pro ?',
    answer:
      'Pro à 19 € HT / mois (HT, TVA ajoutée au paiement) : Plus de 3 sites suivis ; Audits illimités et enchaînés sans limite horaire ; Suivi automatique et relances planifiées ; Comparatif concurrents sur la même grille ; Export PDF du rapport. Le rapport complet reste gratuit sur toutes les offres.',
  },
  {
    question: 'Que comprend l’offre Agence ?',
    answer:
      'Agence à 79 € HT / mois (HT, TVA ajoutée au paiement) : Jusqu’à 10 sites clients ; Rapports à la marque de l’agence ; Vue d’ensemble multi-sites et historique par client ; Suivi et comparaison concurrentielle inclus.',
  },
  {
    question: 'Le rapport sera-t-il tronqué un jour ?',
    answer:
      'Non. Un audit lancé affiche toujours le rapport entier : score global, sept piliers, 23 critères, preuves citées, plan d’action, historique et badge. Aucun verrou n’est prévu sur le rapport d’un audit.',
  },
  {
    question: 'Puis-je résilier ou me faire rembourser ?',
    answer:
      'L’abonnement est mensuel, résiliable à tout moment et sans engagement. La résiliation prend effet à la fin de la période déjà réglée, sans remboursement au prorata. Les particuliers disposent de leur droit de rétractation de 14 jours. Le détail est dans les conditions de vente.',
  },
];

interface Plan {
  name: string;
  price: string;
  period?: string;
  priceNote?: string;
  tagline: string;
  featured?: boolean;
  badge?: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
  external?: boolean;
  ctaNote: string;
}

const PLANS: Plan[] = [
  {
    name: 'Gratuit',
    price: '0 €',
    tagline: 'Pour voir où vous en êtes, rapport entier compris.',
    features: [
      'Jusqu’à 3 sites suivis',
      'Rapport complet : score sur 100, 7 piliers, 23 critères détaillés',
      'Chaque preuve citée (extrait, capture) et le plan d’action',
      'Historique des audits, comparaison par pilier, plan d’action conservé',
      'Rapport public, badge daté et texte de partage',
      'Limites d’essai sans compte : 5 audits par heure, 1 par domaine toutes les 30 minutes',
    ],
    ctaLabel: 'Auditer mon site',
    ctaHref: '/audit',
    ctaNote: 'Disponible tout de suite, sans compte ou avec un compte gratuit.',
  },
  {
    name: 'Pro',
    price: '19 €',
    period: 'HT / mois',
    priceNote: 'HT, TVA ajoutée au paiement',
    tagline: 'Pour celles et ceux qui suivent plusieurs sites dans la durée.',
    featured: true,
    badge: 'Sans engagement',
    features: [
      ...PRO_FEATURES,
      'Tout le gratuit, avec le rapport complet à chaque audit',
    ],
    ctaLabel: 'Choisir Pro',
    ctaHref: WHOP_CHECKOUT_URLS.pro,
    external: true,
    ctaNote: WHOP_PAYMENT_MENTION,
  },
  {
    name: 'Agence',
    price: '79 €',
    period: 'HT / mois',
    priceNote: 'HT, TVA ajoutée au paiement',
    tagline: 'Pour plusieurs sites clients, à votre marque.',
    badge: 'Sans engagement',
    features: [
      ...AGENCE_FEATURES,
      'Tout le gratuit, avec le rapport complet à chaque audit',
    ],
    ctaLabel: 'Choisir Agence',
    ctaHref: WHOP_CHECKOUT_URLS.agence,
    external: true,
    ctaNote: WHOP_PAYMENT_MENTION,
  },
];

async function PlanCta({ plan }: { plan: Plan }) {
  const t = await getT();
  const cls = buttonClass(plan.featured ? 'primary' : 'secondary', 'md', true);
  if (plan.external) {
    return (
      <a href={plan.ctaHref} className={cls} target="_blank" rel="noopener noreferrer" data-testid={`checkout-${plan.name.toLowerCase()}`}>
        {t(plan.ctaLabel)}
      </a>
    );
  }
  return (
    <Link href={plan.ctaHref} className={cls}>
      {t(plan.ctaLabel)}
    </Link>
  );
}

export default async function PricingPage() {
  const t = await getT();
  const faqItems = FAQ_ITEMS.map((item) => ({ question: t(item.question), answer: t(item.answer) }));
  return (
    <SiteShell>
      <JsonLd data={jsonLdFaq(faqItems)} />
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: t('Accueil') }, { label: t('Tarifs') }]}
          eyebrow={t("Tarifs")}
          path="/tarifs"
          updated="2026-12-23"
          title={t("Le rapport complet est gratuit. Les offres Pro et Agence sont disponibles.")}
          lede={t("Clairmark se vend sur la confiance et des audits vrais : le rapport entier reste gratuit et sans verrou. Les offres payantes financent ce qui consomme des ressources : plus de 3 sites, audits illimités, suivi automatique, comparatif concurrents, export PDF, et l’offre Agence pour plusieurs sites clients. Le paiement est opéré par Whop, en euros HT ; la TVA est ajoutée par Whop au paiement.")}
        >
          <div className="cm-legal-banner" role="note">
            <span className="cm-dot cm-dot--teal" aria-hidden="true" />
            <p>
              <strong>{t("Paiement sécurisé par Whop.")}</strong> {t("Pro : 19 € HT / mois. Agence : 79 € HT / mois. HT, TVA ajoutée au paiement. Abonnement mensuel, résiliable, sans engagement.")}{' '}</p>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label={t("Offres Clairmark")}>
        <div className="cm-container">
          <div className="cm-price-grid">
            {PLANS.map((plan) => (
              <Card key={plan.name} className={`cm-price-card${plan.featured ? ' cm-price-card--featured' : ''}`}>
                <div className="cm-stack" style={{ gap: 6 }}>
                  <div className="cm-between" style={{ gap: 8 }}>
                    <h2 className="cm-h3">{t(plan.name)}</h2>
                    {plan.badge ? <span className="cm-pill">{t(plan.badge)}</span> : null}
                  </div>
                  <p className="cm-small cm-muted">{t(plan.tagline)}</p>
                </div>
                <div className="cm-stack" style={{ gap: 4 }}>
                  <div className="cm-row" style={{ gap: 8, alignItems: 'baseline' }}>
                    <span className="cm-price__amount cm-tnum">{plan.price}</span>
                    {plan.period ? <span className="cm-price__period">{t(plan.period)}</span> : null}
                  </div>
                  {plan.priceNote ? <p className="cm-small cm-muted">{t(plan.priceNote)}</p> : null}
                </div>
                <ul className="cm-price__list">
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <span className="cm-check" aria-hidden="true">
                        ✓
                      </span>
                      <span>{t(feature)}</span>
                    </li>
                  ))}
                </ul>
                <div className="cm-price-card__footer">
                  <PlanCta plan={plan} />
                  <span className="cm-small cm-muted">{t(plan.ctaNote)}</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="tarifs-details-titre">
        <div className="cm-container cm-stack--lg cm-stack" style={{ gap: 20 }}>
          <h2 id="tarifs-details-titre" className="cm-h2">
            {t("Les questions qu’on se pose avant de payer")}{' '}</h2>
          <div className="cm-faq">
            {FAQ_ITEMS.map((item) => (
              <div key={item.question} className="cm-faq__row">
                <h3>{t(item.question)}</h3>
                <p>{t(item.answer)}</p>
              </div>
            ))}
          </div>
          <div className="cm-row">
            <Link href="/legal/cgv" className={buttonClass('secondary')}>
              {t("Lire les conditions de vente")}{' '}</Link>
            <Link href="/fonctionnalites" className={buttonClass('ghost')}>
              {t("Voir le détail des fonctionnalités →")}{' '}</Link>
          </div>
          <p className="cm-small cm-muted">
            {t("Tous les audits utilisent la même grille publique :")}{' '}{t(GRID_LABEL)}{t(". Les montants sont indiqués en euros HT ; la TVA applicable est celle du pays de consommation et est ajoutée par Whop au paiement. Les conditions de vente (/legal/cgv) s’appliquent à tout abonnement.")}{' '}</p>
        </div>
      </section>
    </SiteShell>
  );
}
