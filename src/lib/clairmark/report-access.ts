/**
 * Règles d'accès du parcours de conversion :
 * - visiteur non connecté : score seul, description verrouillée, widget flouté ;
 * - compte gratuit connecté : description complète, widget statique, pas de conseils ;
 * - compte Pro/Agence propriétaire : description + conseils/plan d'action + widget auto-actualisé.
 */

export type ViewerPlan = 'gratuit' | 'pro' | 'agence' | null | undefined;

export interface ReportAccessInput {
  authenticated: boolean;
  viewerPlan?: ViewerPlan;
  viewerOrgId?: string | null;
  ownerOrgId?: string | null;
}

export interface ReportAccess {
  authenticated: boolean;
  isOwner: boolean;
  showDescription: boolean;
  showAdvice: boolean;
  widgetMode: 'locked' | 'static' | 'auto';
}

export function isPaidPlan(plan: ViewerPlan): boolean {
  return plan === 'pro' || plan === 'agence';
}

export function widgetModeForPlan(plan: ViewerPlan, authenticated = true): 'locked' | 'static' | 'auto' {
  if (!authenticated) return 'locked';
  return isPaidPlan(plan) ? 'auto' : 'static';
}

export function getReportAccess(input: ReportAccessInput): ReportAccess {
  const authenticated = Boolean(input.authenticated);
  const isOwner = Boolean(authenticated && input.viewerOrgId && input.ownerOrgId && input.viewerOrgId === input.ownerOrgId);
  return {
    authenticated,
    isOwner,
    showDescription: authenticated,
    showAdvice: isOwner && isPaidPlan(input.viewerPlan),
    widgetMode: widgetModeForPlan(input.viewerPlan, authenticated),
  };
}
