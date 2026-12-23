/**
 * Audits réels affichés sur la vitrine. Ils ont été exécutés par le moteur
 * Clairmark le 23.12.2026 avec la grille v3 en vigueur (6 piliers, 26 critères).
 * Aucune donnée n'est inventée : score, piliers, freins et extraits viennent de
 * la sortie du moteur. linear.app et supabase.com sont des sites tiers, sans
 * lien avec Clairmark : ce ne sont ni des clients ni des témoignages.
 */
import { GRID_LABEL } from './grid-v3';

export const REAL_AUDIT = {
  domain: 'linear.app',
  url: 'https://linear.app/',
  score: 51,
  bandId: 'a-renforcer' as const,
  bandLabel: 'À renforcer',
  bandTone: 'warning' as const,
  dateFr: '23.12.2026',
  gridLabel: GRID_LABEL,
  checkedPages: 4,
  observationDateFr: '23 décembre 2026',
  brake: {
    label: 'Nom et statut de l’éditeur identifiables',
    pillarLabel: 'Crédibilité de l’éditeur',
    gain: 5,
    note: 'Une page légale existe, mais ni nom ni statut de l’éditeur n’ont été détectés.',
    fix: 'Affichez le nom exact de l’éditeur et son statut dans les mentions légales et le pied de page',
  },
  evidence: {
    extract:
      '« With Linear’s context and coordination layer, we see our productivity materially improving. » — Chintan Turakhia, Coinbase',
    criterion: 'Témoignages nominatifs',
    score: '6/6',
    position: 'Bloc témoignage de la page d’accueil',
    sourceUrl: 'https://linear.app/',
    image: '/demo/audit-reel-linear.png',
    alt: 'Capture réelle de la page d’accueil de linear.app pendant l’audit du 23.12.2026',
  },
  reportImage: {
    src: '/demo/rapport-linear.png',
    alt: 'Capture réelle du rapport public de linear.app : 51/100, grille v3, audité le 23.12.2026',
  },
  pillars: [
    { label: 'Crédibilité de l’éditeur', earned: 11, max: 22 },
    { label: 'Témoignages et avis', earned: 14, max: 24 },
    { label: 'Qualité du service', earned: 4, max: 22 },
    { label: 'Cookies et vie privée', earned: 10, max: 14 },
    { label: 'Sécurité et données', earned: 12, max: 16 },
    { label: 'Mise en page (secondaire)', earned: 0, max: 2 },
  ],
} as const;

/**
 * Deuxième audit réel de la même passe : supabase.com, 49/100 avec la grille v3.
 */
export const SECOND_REAL_AUDIT = {
  domain: 'supabase.com',
  url: 'https://supabase.com/',
  score: 49,
  bandLabel: 'À renforcer',
  dateFr: '23.12.2026',
  observationDateFr: '23 décembre 2026',
  brake: {
    label: 'Témoignages nominatifs',
    pillarLabel: 'Témoignages et avis',
    gain: 6,
    note: 'Aucun témoignage nominatif écrit n’a été détecté sur les pages analysées.',
  },
  pillars: [
    { label: 'Crédibilité de l’éditeur', earned: 18, max: 22 },
    { label: 'Témoignages et avis', earned: 0, max: 24 },
    { label: 'Qualité du service', earned: 7, max: 22 },
    { label: 'Cookies et vie privée', earned: 10, max: 14 },
    { label: 'Sécurité et données', earned: 14, max: 16 },
    { label: 'Mise en page (secondaire)', earned: 0, max: 2 },
  ],
} as const;
