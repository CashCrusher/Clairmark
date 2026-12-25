import { WHOP_CHECKOUT_URLS, WHOP_PAYMENT_MENTION, WHOP_TAX_MENTION } from './whop';

/**
 * Données de la page tarifs publique et de la section tarifs de la landing.
 * Une seule source : les textes décrivent uniquement ce qui existe dans le code.
 * Les promesses non implémentées (marque blanche, comparatif concurrents,
 * export PDF, relances planifiées, sièges) ne sont volontairement pas affichées.
 */

export type PricingView = 'public' | 'landing' | 'app' | 'audit';

export function parsePricingView(raw: string | string[] | undefined): PricingView {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === 'landing' || value === 'app' || value === 'audit' || value === 'public') return value;
  if (value === 'dashboard') return 'app';
  if (value === 'onboarding') return 'audit';
  return 'public';
}

export type PricingPlanId = 'gratuit' | 'pro' | 'agence';

export interface PricingPlan {
  id: PricingPlanId;
  name: string;
  price: string;
  period?: string;
  priceNote: string;
  tagline: string;
  badge?: string;
  featured?: boolean;
  features: string[];
  /** CTA principal : audit gratuit ou checkout Whop. */
  ctaLabel: string;
  ctaKind: 'audit' | 'checkout';
  ctaHref: string;
  ctaTestId: string;
}

const SHARED_FEATURES = [
  'Rapport complet : score sur 100, 7 piliers, 23 critères',
  'Chaque preuve citée et l’historique des audits',
  'Rapport public, badge daté et certificat image (PNG)',
];

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'gratuit',
    name: 'Gratuit',
    price: '0 €',
    priceNote: 'Sans compte ni carte bancaire',
    tagline: 'Pour voir où vous en êtes, rapport entier compris.',
    features: ['Jusqu’à 3 sites suivis', ...SHARED_FEATURES, 'Widget statique installé sur votre site'],
    ctaLabel: 'Auditer mon site',
    ctaKind: 'audit',
    ctaHref: '/audit',
    ctaTestId: 'plan-gratuit',
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '19 €',
    period: 'HT / mois',
    priceNote: WHOP_TAX_MENTION,
    tagline: 'Pour suivre plusieurs sites dans la durée.',
    badge: 'Sans engagement',
    featured: true,
    features: [
      'Jusqu’à 10 sites suivis',
      'Conseils personnalisés par pilier : preuve constatée, correctif concret, points gagnables',
      'Widget auto-actualisé : le score affiché suit le dernier audit',
      ...SHARED_FEATURES,
    ],
    ctaLabel: 'Choisir Pro',
    ctaKind: 'checkout',
    ctaHref: WHOP_CHECKOUT_URLS.pro,
    ctaTestId: 'checkout-pro',
  },
  {
    id: 'agence',
    name: 'Agence',
    price: '79 €',
    period: 'HT / mois',
    priceNote: WHOP_TAX_MENTION,
    tagline: 'Pour les agences qui suivent jusqu’à 10 sites clients.',
    badge: 'Sans engagement',
    features: [
      'Jusqu’à 10 sites clients',
      'Conseils personnalisés par pilier : preuve constatée, correctif concret, points gagnables',
      'Widget auto-actualisé sur chaque site suivi',
      ...SHARED_FEATURES,
    ],
    ctaLabel: 'Choisir Agence',
    ctaKind: 'checkout',
    ctaHref: WHOP_CHECKOUT_URLS.agence,
    ctaTestId: 'checkout-agence',
  },
];

export const PRICING_COMPARE_ROWS: { label: string; gratuit: string; pro: string; agence: string }[] = [
  { label: 'Prix', gratuit: '0 €', pro: '19 € HT / mois', agence: '79 € HT / mois' },
  { label: 'Sites suivis', gratuit: 'Jusqu’à 3', pro: 'Jusqu’à 10', agence: 'Jusqu’à 10 sites clients' },
  {
    label: 'Audits',
    gratuit: 'Sans limite horaire avec un compte (5 par heure et 1 par domaine toutes les 30 min sans compte)',
    pro: 'Sans limite horaire, un audit à la fois par site',
    agence: 'Sans limite horaire, un audit à la fois par site',
  },
  {
    label: 'Pages analysées par audit',
    gratuit: 'Jusqu’à 8 pages publiques (plafond configurable 10)',
    pro: 'Jusqu’à 8 pages publiques (plafond configurable 10)',
    agence: 'Jusqu’à 8 pages publiques (plafond configurable 10)',
  },
  { label: 'Rapport complet (23 critères, preuves citées)', gratuit: 'Oui', pro: 'Oui', agence: 'Oui' },
  { label: 'Conseils personnalisés par pilier', gratuit: 'Non', pro: 'Oui', agence: 'Oui' },
  { label: 'Widget auto-actualisé', gratuit: 'Non : widget statique', pro: 'Oui', agence: 'Oui' },
  { label: 'Rapport public et badge daté', gratuit: 'Oui', pro: 'Oui', agence: 'Oui' },
  { label: 'Certificat image (PNG) du rapport', gratuit: 'Oui', pro: 'Oui', agence: 'Oui' },
  { label: 'Historique des audits', gratuit: 'Oui', pro: 'Oui', agence: 'Oui' },
];

/** FAQ tarifs : affichée sur /tarifs et reprise à l’identique dans le JSON-LD FAQPage. */
export const PRICING_FAQ: { question: string; answer: string }[] = [
  {
    question: 'Comment se passe le paiement ?',
    answer:
      'Le paiement est opéré par Whop, en euros HT ; aucune coordonnée bancaire n’est stockée par Clairmark. L’abonnement Pro ou Agence est mensuel, sans engagement. Après le paiement, créez votre compte ou connectez-vous avec l’adresse e-mail utilisée au paiement pour retrouver votre offre dans votre espace.',
  },
  {
    question: 'Les prix sont-ils affichés hors taxes ?',
    answer:
      'Oui. Tous les prix sont affichés en euros hors taxes (HT) : Pro 19 € HT / mois, Agence 79 € HT / mois. La TVA applicable est ajoutée par Whop au paiement, selon le pays de consommation.',
  },
  {
    question: 'Puis-je résilier à tout moment ?',
    answer:
      'Oui. L’abonnement est mensuel, résiliable à tout moment et sans engagement. La résiliation prend effet à la fin de la période déjà réglée, sans remboursement au prorata. Les particuliers disposent de leur droit de rétractation de 14 jours. Le détail est dans les conditions de vente.',
  },
  {
    question: 'Que se passe-t-il si je change d’offre ?',
    answer:
      'Le changement d’offre conserve vos sites et votre historique. Le quota de sites appliqué est celui de la nouvelle offre : 3 sites en Gratuit, 10 sites en Pro ou Agence. Le changement se fait via Whop, qui gère la facturation.',
  },
  {
    question: 'Le rapport complet est-il vraiment gratuit ?',
    answer:
      'Oui. Un audit affiche toujours le rapport entier : score sur 100, sept piliers, 23 critères, preuves citées, historique et badge daté. Les offres Pro et Agence financent ce qui va au-delà : plus de sites, conseils personnalisés par pilier et widget auto-actualisé.',
  },
  {
    question: 'Quelle différence entre Pro et Agence aujourd’hui ?',
    answer:
      'Dans le produit actuel, Pro et Agence donnent accès aux mêmes fonctions et au même quota de 10 sites. Agence est l’offre destinée aux agences qui suivent plusieurs sites clients ; Pro convient à un éditeur qui suit ses propres sites. Aucune fonction n’est promise ici qui ne serait pas déjà disponible.',
  },
  {
    question: 'Combien d’audits puis-je lancer ?',
    answer:
      'Avec un compte, les audits sont sans limite horaire : un seul audit à la fois par site. Sans compte, la limite est de 5 audits par heure et 1 audit par domaine toutes les 30 minutes. Chaque audit lit jusqu’à 8 pages publiques (plafond configurable à 10) dans le respect du fichier robots.txt du site.',
  },
];

export interface PricingViewCopy {
  eyebrow: string;
  title: string;
  lede: string;
  contextLabel: string;
  contextHref: string;
  contextBack: string;
}

export const PRICING_VIEW_COPY: Record<PricingView, PricingViewCopy> = {
  public: {
    eyebrow: 'Tarifs',
    title: 'Le rapport complet est gratuit. Pro et Agence pour aller plus loin.',
    lede: 'Choisissez selon le nombre de sites à suivre et les conseils personnalisés. Prix en euros HT, TVA ajoutée au paiement. Paiement sécurisé par Whop, résiliable, sans engagement.',
    contextLabel: 'Page tarifs',
    contextHref: '/tarifs',
    contextBack: 'Voir les offres',
  },
  landing: {
    eyebrow: 'Tarifs · depuis la landing',
    title: 'Le rapport complet est gratuit. Pro et Agence pour aller plus loin.',
    lede: 'Vous arrivez depuis la page d’accueil : retrouvez ici les trois offres, le comparatif complet et les réponses avant de payer. Prix en euros HT, TVA ajoutée au paiement.',
    contextLabel: 'Depuis la landing',
    contextHref: '/#tarifs',
    contextBack: 'Revenir à la section tarifs de l’accueil',
  },
  app: {
    eyebrow: 'Tarifs · espace client',
    title: 'Votre offre et votre quota de sites.',
    lede: 'Gratuit inclut 3 sites suivis. Pro et Agence en incluent 10, avec les conseils personnalisés et le widget auto-actualisé. Le changement d’offre conserve vos sites et votre historique.',
    contextLabel: 'Depuis votre espace',
    contextHref: '/app',
    contextBack: 'Retour à mon espace',
  },
  audit: {
    eyebrow: 'Tarifs · après un audit',
    title: 'Votre rapport est gratuit. Débloquez les conseils et le widget auto-actualisé.',
    lede: 'Le score, les 23 critères et leurs preuves restent gratuits. Pro et Agence ajoutent les conseils personnalisés par pilier, le widget auto-actualisé et jusqu’à 10 sites suivis.',
    contextLabel: 'Depuis le parcours d’audit',
    contextHref: '/audit',
    contextBack: 'Relancer un audit',
  },
};

export { WHOP_PAYMENT_MENTION, WHOP_TAX_MENTION };
