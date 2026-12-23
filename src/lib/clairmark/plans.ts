import type { Organization } from './domain';

/**
 * Offres et quotas Clairmark. Le paiement n'est pas branché : le plan est un
 * champ persisté (Organization.plan) et les quotas s'appuient dessus, prêts pour
 * l'ajout d'un fournisseur de paiement sans refonte.
 *
 * Le rapport complet est toujours gratuit : ce qui reste payant plus tard, c'est
 * ce qui coûte de la ressource (plus de 3 sites, audits illimités, suivi
 * automatique, comparatif concurrents, export PDF).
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
  /** Ce qui est annoncé pour plus tard sur l'offre Pro. */
  proFeatures: string[];
}

/** Limites annoncées comme « prévu sur l'offre Pro » (jamais bloquantes pour un rapport). */
export const PRO_LATER = [
  'Plus de 3 sites suivis',
  'Audits illimités et enchaînés sans limite horaire',
  'Suivi automatique et relances planifiées',
  'Comparatif concurrents sur la même grille',
  'Export PDF du rapport',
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
    proFeatures: [...PRO_LATER],
  },
  pro: {
    id: 'pro',
    label: 'Pro',
    priceLabel: '19 €/mois',
    maxSites: 10,
    historyDays: null,
    summary: 'Prévu sur l’offre Pro : plus de 3 sites, audits illimités, suivi automatique, comparatif concurrents, export PDF.',
    proFeatures: [...PRO_LATER],
  },
};

export const DEFAULT_PLAN: PlanId = 'gratuit';

export function planFor(plan: string | null | undefined): PlanLimits {
  return PLANS[(plan as PlanId) ?? DEFAULT_PLAN] ?? PLANS[DEFAULT_PLAN];
}

export function siteQuotaFor(plan: string | null | undefined): number {
  return planFor(plan).maxSites;
}
