import type { Organization } from './domain';

/**
 * Offres et quotas Clairmark. Le paiement n'est pas branché : le plan est un
 * champ persisté (Organization.plan) et les quotas s'appuient dessus, prêts pour
 * l'ajout d'un fournisseur de paiement sans refonte.
 */

export type PlanId = Organization['plan'];

export interface PlanLimits {
  id: PlanId;
  label: string;
  priceLabel: string;
  maxSites: number;
  /** Nombre d'audits conservés par site dans l'historique (illimité en pratique ici). */
  historyDays: number | null;
  summary: string;
}

export const PLANS: Record<PlanId, PlanLimits> = {
  gratuit: {
    id: 'gratuit',
    label: 'Gratuit',
    priceLabel: '0 €',
    maxSites: 3,
    historyDays: null,
    summary: 'Jusqu’à 3 sites suivis, audits illimités dans le temps, historique complet.',
  },
  rapport: {
    id: 'rapport',
    label: 'Rapport unique',
    priceLabel: '29 €',
    maxSites: 3,
    historyDays: null,
    summary: 'Rapport complet d’un audit, paiement unique (bientôt disponible).',
  },
  pro: {
    id: 'pro',
    label: 'Pro',
    priceLabel: '19 €/mois',
    maxSites: 10,
    historyDays: null,
    summary: 'Suivi de 10 sites, historique, concurrents (bientôt disponible).',
  },
};

export const DEFAULT_PLAN: PlanId = 'gratuit';

export function planFor(plan: string | null | undefined): PlanLimits {
  return PLANS[(plan as PlanId) ?? DEFAULT_PLAN] ?? PLANS[DEFAULT_PLAN];
}

export function siteQuotaFor(plan: string | null | undefined): number {
  return planFor(plan).maxSites;
}
