/**
 * Étapes d'analyse (module client-sûr : aucune dépendance Node).
 * Partagé entre le moteur (progression réelle) et l'écran d'analyse.
 */

export interface AuditStepInfo {
  id: 'validation' | 'robots' | 'accueil' | 'pages' | 'liens' | 'analyse' | 'score';
  label: string;
}

export const AUDIT_STEPS: AuditStepInfo[] = [
  { id: 'validation', label: 'Vérification de l’adresse' },
  { id: 'robots', label: 'Lecture de robots.txt' },
  { id: 'accueil', label: 'Lecture de la page d’accueil' },
  { id: 'pages', label: 'Lecture des pages utiles' },
  { id: 'liens', label: 'Contrôle des liens' },
  { id: 'analyse', label: 'Vérification des preuves' },
  { id: 'score', label: 'Calcul du score' },
];

export const AUDIT_STEP_COUNT = AUDIT_STEPS.length;
