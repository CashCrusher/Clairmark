import type { Organization } from './domain';

/**
 * Offres et quotas Clairmark. Les abonnements Pro et Agence sont vendus via
 * Whop (prix affichés hors taxes : 19 € HT/mois pour Pro, 79 € HT/mois pour
 * Agence ; la TVA est ajoutée par Whop au paiement).
 * Le rapport complet reste gratuit sur toutes les offres.
 */

export type PlanId = Organization['plan'];

export interface PlanLimits {
  id: PlanId;
  label: string;
  /** Prix affiché, hors taxes pour les offres payantes (TVA ajoutée par Whop au paiement). */
  priceLabel: string;
  maxSites: number;
  /** Nombre d'audits conservés par site dans l'historique (illimité en pratique ici). */
  historyDays: number | null;
  summary: string;
  proFeatures: string[];
}

/** Fonctions listées dans les offres payantes (le rapport complet reste gratuit). */
export const PRO_FEATURES = [
  'Plus de 3 sites suivis',
  'Audits illimités et enchaînés sans limite horaire',
  'Suivi automatique et relances planifiées',
  'Comparatif concurrents sur la même grille',
  'Export PDF du rapport',
] as const;

export const AGENCE_FEATURES = [
  'Jusqu’à 10 sites clients',
  'Rapports à la marque de l’agence',
  'Vue d’ensemble multi-sites et historique par client',
  'Suivi et comparaison concurrentielle inclus',
] as const;

export const PLANS: Record<PlanId, PlanLimits> = {
  gratuit: {
    id: 'gratuit',
    label: 'Gratuit',
    priceLabel: '0 €',
    maxSites: 3,
    historyDays: null,
    summary:
      'Jusqu’à 3 sites suivis : rapport complet (21 critères et preuves), plan d’action, historique, badge. Relance manuelle.',
    proFeatures: [...PRO_FEATURES],
  },
  pro: {
    id: 'pro',
    label: 'Pro',
    priceLabel: '19 € HT / mois',
    maxSites: 10,
    historyDays: null,
    summary:
      'Offre Pro : plus de 3 sites (jusqu’à 10), audits illimités, suivi automatique, comparatif concurrents, export PDF. Prix hors taxes, TVA ajoutée par Whop au paiement.',
    proFeatures: [...PRO_FEATURES],
  },
  agence: {
    id: 'agence',
    label: 'Agence',
    priceLabel: '79 € HT / mois',
    maxSites: 10,
    historyDays: null,
    summary:
      'Offre Agence : jusqu’à 10 sites clients, rapports à la marque de l’agence, vue multi-sites, suivi et comparaison. Prix hors taxes, TVA ajoutée par Whop au paiement.',
    proFeatures: [...AGENCE_FEATURES],
  },
};

export const DEFAULT_PLAN: PlanId = 'gratuit';

export function planFor(plan: string | null | undefined): PlanLimits {
  return PLANS[(plan as PlanId) ?? DEFAULT_PLAN] ?? PLANS[DEFAULT_PLAN];
}

export function siteQuotaFor(plan: string | null | undefined): number {
  return planFor(plan).maxSites;
}
