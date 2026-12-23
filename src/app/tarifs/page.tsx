import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { JsonLd } from '@/components/JsonLd';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { GRID_LABEL } from '@/lib/clairmark/grid';
import { PRO_LATER } from '@/lib/clairmark/plans';
import { jsonLdFaq, pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Tarifs',
  description:
    'Tarifs Clairmark : rapport complet gratuit (jusqu’à 3 sites), Pro 19 €/mois prévu (plus de 3 sites, audits illimités, suivi automatique, comparatif concurrents, export PDF), Agence 79 €/mois (V3). Paiement bientôt disponible, aucun débit aujourd’hui.',
  path: '/tarifs',
  updated: '2026-12-23',
});

/** Réponses de la FAQ affichée sur la page, reprises à l’identique dans le JSON-LD FAQPage. */
const FAQ_ITEMS = [
  {
    question: 'Est-ce que je paie quelque chose aujourd’hui ?',
    answer:
      'Non. Le paiement n’est pas encore branché. L’audit, le score, le rapport complet (les 21 critères et toutes les preuves), le rapport public et le badge sont gratuits et fonctionnent. Cliquer sur une offre payante vous mène à la page de création de compte, qui explique l’ouverture prochaine.',
  },
  {
    question: 'Qu’est-ce qui sera payant plus tard ?',
    answer: `Uniquement ce qui coûte de la ressource, sur l’offre Pro : ${PRO_LATER.join(' ; ')}.`,
  },
  {
    question: 'Le rapport sera-t-il tronqué un jour ?',
    answer:
      'Non. Un audit lancé affiche toujours le rapport entier : score global, cinq piliers, 21 critères, preuves citées, plan d’action, historique et badge. Aucun verrou n’est prévu sur le rapport d’un audit.',
  },
  {
    question: 'Puis-je résilier ou me faire rembourser ?',
    answer:
      'Les abonnements seront mensuels et résiliables à tout moment, sans remboursement au prorata. Les particuliers disposeront de leur droit de rétractation de 14 jours. Le détail est dans les conditions de vente.',
  },
];

interface Plan {
  name: string;
  price: string;
  period?: string;
  tagline: string;
  featured?: boolean;
  badge?: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
  ctaNote: string;
}

const PLANS: Plan[] = [
  {
    name: 'Gratuit',
    price: '0 €',
    tagline: 'Pour voir où vous en êtes, rapport entier compris.',
    features: [
      'Jusqu’à 3 sites suivis',
      'Rapport complet : score sur 100, 5 piliers, 21 critères détaillés',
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
    period: 'par mois',
    tagline: 'Pour celles et ceux qui suivent plusieurs sites dans la durée.',
    featured: true,
    badge: 'Prévu sur l’offre Pro',
    features: [
      'Plus de 3 sites suivis',
      'Audits illimités, enchaînés sans limite horaire',
      'Suivi automatique et relances planifiées',
      'Comparatif concurrents sur la même grille',
      'Export PDF du rapport',
      'Tout le gratuit, avec le rapport complet à chaque audit',
    ],
    ctaLabel: 'Choisir Pro',
    ctaHref: '/inscription?offre=pro',
    ctaNote: 'Paiement bientôt disponible. Aucun débit aujourd’hui.',
  },
  {
    name: 'Agence',
    price: '79 €',
    period: 'par mois',
    tagline: 'Pour plusieurs sites clients, à votre marque.',
    badge: 'Prévu pour la version 3',
    features: [
      'Jusqu’à 10 sites clients',
      'Rapports à la marque de l’agence',
      'Vue d’ensemble multi-sites et historique par client',
      'Suivi et comparaison concurrentielle inclus',
      'Accès Pro pour l’équipe (places à préciser)',
    ],
    ctaLabel: 'Découvrir l’offre agence',
    ctaHref: '/agences',
    ctaNote: 'Paiement bientôt disponible. Offre en cours de conception.',
  },
];

export default function PricingPage() {
  return (
    <SiteShell>
      <JsonLd data={jsonLdFaq(FAQ_ITEMS)} />
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Tarifs' }]}
          eyebrow="Tarifs"
          path="/tarifs"
          updated="2026-12-23"
          title="Le rapport complet est gratuit. Le paiement viendra pour ce qui coûte de la ressource."
          lede="Clairmark se vend sur la confiance et des audits vrais : un rapport tronqué derrière un paiement non branché rendrait le produit inutile. Tous les audits affichent donc le rapport entier, sans verrou. Ce qui reste payant plus tard, c’est ce qui consomme des ressources : plus de 3 sites, audits illimités, suivi automatique, comparatif concurrents, export PDF. Le paiement n’est pas encore ouvert : aucun bouton ne demande de carte bancaire aujourd’hui."
        >
          <div className="cm-legal-banner" role="note">
            <span className="cm-dot cm-dot--teal" aria-hidden="true" />
            <p>
              <strong>Paiement bientôt disponible.</strong> Les prix affichés sont les tarifs annoncés, en euros TTC. Aucun
              montant n’est débité tant que le paiement n’est pas ouvert. Les offres payantes mènent à la création de compte ou
              à l’audit.
            </p>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label="Offres Clairmark">
        <div className="cm-container">
          <div className="cm-price-grid">
            {PLANS.map((plan) => (
              <Card key={plan.name} className={`cm-price-card${plan.featured ? ' cm-price-card--featured' : ''}`}>
                <div className="cm-stack" style={{ gap: 6 }}>
                  <div className="cm-between" style={{ gap: 8 }}>
                    <h2 className="cm-h3">{plan.name}</h2>
                    {plan.badge ? <span className="cm-pill">{plan.badge}</span> : null}
                  </div>
                  <p className="cm-small cm-muted">{plan.tagline}</p>
                </div>
                <div className="cm-row" style={{ gap: 8, alignItems: 'baseline' }}>
                  <span className="cm-price__amount cm-tnum">{plan.price}</span>
                  {plan.period ? <span className="cm-price__period">{plan.period}</span> : null}
                </div>
                <ul className="cm-price__list">
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <span className="cm-check" aria-hidden="true">
                        ✓
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <div className="cm-price-card__footer">
                  <Link href={plan.ctaHref} className={buttonClass(plan.featured ? 'primary' : 'secondary', 'md', true)}>
                    {plan.ctaLabel}
                  </Link>
                  <span className="cm-small cm-muted">{plan.ctaNote}</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="tarifs-details-titre">
        <div className="cm-container cm-stack--lg cm-stack" style={{ gap: 20 }}>
          <h2 id="tarifs-details-titre" className="cm-h2">
            Les questions qu’on se pose avant de payer
          </h2>
          <div className="cm-faq">
            <div className="cm-faq__row">
              <h3>Est-ce que je paie quelque chose aujourd’hui ?</h3>
              <p>
                Non. Le paiement n’est pas encore branché. L’audit, le score, le rapport complet (les 21 critères et toutes les
                preuves), le rapport public et le badge sont gratuits et fonctionnent. Cliquer sur une offre payante vous mène
                à la page de création de compte, qui explique l’ouverture prochaine.
              </p>
            </div>
            <div className="cm-faq__row">
              <h3>Qu’est-ce qui sera payant plus tard ?</h3>
              <div className="cm-stack" style={{ gap: 8 }}>
                <p>Uniquement ce qui coûte de la ressource, sur l’offre Pro :</p>
                <ul className="cm-list">
                  {PRO_LATER.map((item) => (
                    <li key={item} className="cm-list__item">
                      <span className="cm-list__dash" aria-hidden="true">
                        —
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="cm-faq__row">
              <h3>Le rapport sera-t-il tronqué un jour ?</h3>
              <p>
                Non. Un audit lancé affiche toujours le rapport entier : score global, cinq piliers, 21 critères, preuves
                citées, plan d’action, historique et badge. Aucun verrou n’est prévu sur le rapport d’un audit.
              </p>
            </div>
            <div className="cm-faq__row">
              <h3>Puis-je résilier ou me faire rembourser ?</h3>
              <p>
                Les abonnements seront mensuels et résiliables à tout moment, sans remboursement au prorata. Les particuliers
                disposeront de leur droit de rétractation de 14 jours. Le détail est dans les conditions de vente.
              </p>
            </div>
          </div>
          <div className="cm-row">
            <Link href="/legal/cgv" className={buttonClass('secondary')}>
              Lire les conditions de vente
            </Link>
            <Link href="/fonctionnalites" className={buttonClass('ghost')}>
              Voir le détail des fonctionnalités →
            </Link>
          </div>
          <p className="cm-small cm-muted">
            Tous les audits utilisent la même grille publique : {GRID_LABEL}. Les montants sont indiqués en euros TTC et
            pourront être ajustés avant l’ouverture du paiement.
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
