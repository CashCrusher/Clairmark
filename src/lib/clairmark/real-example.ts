/**
 * Audits réels affichés sur la vitrine. Ils ont été exécutés par le moteur
 * Clairmark le 24.12.2026 avec la grille v4 en vigueur (7 piliers, 23 critères,
 * rendu navigateur mobile + bureau, recherche en ligne). Aucune donnée n'est
 * inventée : score, piliers, freins et extraits viennent de la sortie du moteur.
 * linear.app et supabase.com sont des sites tiers, sans lien avec Clairmark :
 * ce ne sont ni des clients ni des témoignages.
 */
import { GRID_LABEL } from './grid-v4';

export const REAL_AUDIT = {
  domain: 'linear.app',
  url: 'https://linear.app/',
  score: 77,
  bandId: 'solide' as const,
  bandLabel: 'Solide',
  bandTone: 'success' as const,
  dateFr: '24.12.2026',
  gridLabel: GRID_LABEL,
  checkedPages: 8,
  observationDateFr: '24 décembre 2026',
  brake: {
    label: 'Avis tiers vérifiables',
    pillarLabel: 'Preuve sociale',
    gain: 8,
    note: 'Aucune plateforme d’avis tierce (Trustpilot, G2, Product Hunt, Google) n’a été reliée depuis le site ni retrouvée par la recherche en ligne.',
    fix: 'Reliez votre page G2, Trustpilot ou Product Hunt depuis votre site, par exemple « Voir nos avis G2 » dans le pied de page ou à côté de la preuve sociale',
  },
  evidence: {
    extract:
      '« With Linear’s context and coordination layer, we see our productivity materially improving. » — Chintan Turakhia, Coinbase',
    criterion: 'Témoignages clients attribués',
    score: '7/7',
    position: 'Bloc témoignage de la page d’accueil',
    sourceUrl: 'https://linear.app/',
    image: '/demo/audit-reel-linear.png',
    alt: 'Capture réelle de la page d’accueil de linear.app pendant l’audit du 24.12.2026',
  },
  reportImage: {
    src: '/demo/rapport-linear.png',
    alt: 'Capture du rapport public de linear.app : 77/100 avec la grille v4, audité le 24.12.2026',
  },
  pillars: [
    { label: 'Promesse et offre', earned: 18, max: 18 },
    { label: 'Preuve sociale', earned: 12, max: 26 },
    { label: 'Crédibilité de l’éditeur', earned: 11, max: 14 },
    { label: 'Transparence et confiance', earned: 8, max: 10 },
    { label: 'Cookies et vie privée', earned: 8, max: 9 },
    { label: 'Sécurité et données', earned: 11, max: 11 },
    { label: 'Expérience et parcours', earned: 9, max: 12 },
  ],
} as const;

/**
 * Deuxième audit réel de la même passe : supabase.com, 80/100 avec la grille v4.
 */
export const SECOND_REAL_AUDIT = {
  domain: 'supabase.com',
  url: 'https://supabase.com/',
  score: 80,
  bandLabel: 'Solide',
  dateFr: '24.12.2026',
  observationDateFr: '24 décembre 2026',
  brake: {
    label: 'Avis tiers vérifiables',
    pillarLabel: 'Preuve sociale',
    gain: 8,
    note: 'Aucune plateforme d’avis tierce (Trustpilot, G2, Product Hunt, Google) n’a été reliée depuis le site ni retrouvée par la recherche en ligne.',
  },
  pillars: [
    { label: 'Promesse et offre', earned: 18, max: 18 },
    { label: 'Preuve sociale', earned: 12, max: 26 },
    { label: 'Crédibilité de l’éditeur', earned: 14, max: 14 },
    { label: 'Transparence et confiance', earned: 8, max: 10 },
    { label: 'Cookies et vie privée', earned: 8, max: 9 },
    { label: 'Sécurité et données', earned: 11, max: 11 },
    { label: 'Expérience et parcours', earned: 9, max: 12 },
  ],
} as const;
