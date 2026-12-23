import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { GRID_LABEL } from '@/lib/clairmark/grid';

export const metadata: Metadata = {
  title: 'Tarifs',
  description:
    'Tarifs Clairmark : Gratuit 0 €, Rapport unique 29 €, Pro 19 €/mois, Agence 79 €/mois (V3). Paiement bientôt disponible, aucun débit aujourd’hui.',
};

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
    tagline: 'Pour voir où vous en êtes.',
    features: [
      'Un audit d’un site public',
      'Score sur 100, daté, avec son libellé',
      'Cinq sous-scores pondérés (29 / 26 / 15 / 16 / 14)',
      'Trois freins prioritaires avec preuves',
      'Rapport public et badge daté',
      'Limite : 5 audits par heure, 1 par domaine toutes les 30 minutes',
    ],
    ctaLabel: 'Auditer mon site',
    ctaHref: '/audit',
    ctaNote: 'Disponible tout de suite, sans compte.',
  },
  {
    name: 'Rapport unique',
    price: '29 €',
    period: 'paiement unique',
    tagline: 'Pour tout voir une fois, sans abonnement.',
    features: [
      'Tout l’essai gratuit',
      'Rapport complet : les 21 critères détaillés',
      'Preuve citée et piste de correction pour chaque critère',
      'Le rapport reste consultable à son adresse datée',
    ],
    ctaLabel: 'Commencer',
    ctaHref: '/inscription?offre=rapport',
    ctaNote: 'Paiement bientôt disponible. Aucun débit aujourd’hui.',
  },
  {
    name: 'Pro',
    price: '19 €',
    period: 'par mois',
    tagline: 'Pour progresser et le montrer.',
    featured: true,
    badge: 'Le plus utile dans la durée',
    features: [
      'Un site, analyses illimitées dans la limite d’un usage raisonnable',
      'Tout le rapport complet à chaque audit',
      'Suivi des progrès : historique, évolution par pilier, rappel de badge',
      'Comparaison avec vos concurrents sur la même grille',
      'Badge toujours à jour, sans relance manuelle',
    ],
    ctaLabel: 'Choisir Pro',
    ctaHref: '/inscription?offre=pro',
    ctaNote: 'Paiement bientôt disponible. Suivi et concurrents arrivent avec l’offre.',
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
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Tarifs' }]}
          eyebrow="Tarifs"
          title="Gratuit pour commencer, payant pour aller au bout"
          lede="L’audit et le badge sont gratuits, sans compte. Le rapport complet, le suivi dans le temps et la comparaison avec les concurrents sont annoncés ci-dessous. Le paiement n’est pas encore ouvert : aucun bouton ne demande de carte bancaire aujourd’hui."
        >
          <div className="cm-legal-banner" role="note">
            <span className="cm-dot cm-dot--teal" aria-hidden="true" />
            <p>
              <strong>Paiement bientôt disponible.</strong> Les prix affichés sont les tarifs annoncés, en euros TTC. Aucun
              montant n’est débité tant que le paiement n’est pas ouvert. Les offres payantes mènent à la création de compte
              ou à l’audit.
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
        <div className="cm-container cm-stack-lg cm-stack" style={{ gap: 20 }}>
          <h2 id="tarifs-details-titre" className="cm-h2">
            Les questions qu’on se pose avant de payer
          </h2>
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Est-ce que je paie quelque chose aujourd’hui ?</h3>
              <p className="cm-muted">
                Non. Le paiement n’est pas encore branché. L’audit, le score, les trois freins, le rapport public et le badge
                sont gratuits et fonctionnent. Cliquer sur une offre payante vous mène à la page de création de compte, qui
                explique l’ouverture prochaine.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Que veut dire « analyses illimitées raisonnables » ?</h3>
              <p className="cm-muted">
                Relancer l’audit de votre site quand vous voulez, sans compter les audits. « Raisonnable » veut dire : pas
                d’automatisation en boucle ni d’usage qui mettrait le service en difficulté pour les autres. Les limites
                précises seront publiées avant l’ouverture du paiement.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Qu’est-ce qui est déjà là, et qu’est-ce qui arrive ?</h3>
              <p className="cm-muted">
                Déjà là : le score, les sous-scores, les trois freins, le rapport public, le badge et le rapport d’exemple.
                Annoncés : le rapport unique, le suivi des progrès, la comparaison avec les concurrents et l’offre Agence.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Puis-je résilier ou me faire rembourser ?</h3>
              <p className="cm-muted">
                Les abonnements seront mensuels et résiliables à tout moment, sans remboursement au prorata. Les particuliers
                disposeront de leur droit de rétractation de 14 jours. Le détail est dans les conditions de vente.
              </p>
            </Card>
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
