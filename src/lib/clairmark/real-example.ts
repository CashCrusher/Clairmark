/**
 * Audit réel affiché sur l'accueil : linear.app, exécuté par le moteur Clairmark
 * le 23.12.2026 (grille v2). Aucune donnée n'est inventée : score, frein, extrait
 * de preuve et capture viennent de l'audit réel. La capture est dans public/demo/.
 * linear.app est un site public, sans lien avec Clairmark.
 */
export const REAL_AUDIT = {
  domain: 'linear.app',
  url: 'https://linear.app/',
  score: 74,
  bandId: 'solide' as const,
  bandLabel: 'Solide',
  bandTone: 'success' as const,
  dateFr: '23.12.2026',
  gridLabel: 'Grille v2 · 23.12.2026',
  checkedPages: 4,
  brake: {
    label: 'Preuve vérifiable',
    pillarLabel: 'Preuves réelles',
    gain: 6,
    note: "Aucun lien externe (LinkedIn, site du client, plateforme d'avis) ni avis embarqué reconnu.",
    fix: "Ajoutez un lien vers le profil LinkedIn du client ou vers sa page d'avis public à côté de la citation",
  },
  evidence: {
    extract:
      "« With Linear’s context and coordination layer, we see our productivity materially improving. » — Chintan Turakhia, Coinbase",
    position: 'Bloc témoignage · bureau 1280 px',
    sourceUrl: 'https://linear.app/',
    image: '/demo/audit-reel-linear.png',
    alt: 'Capture réelle de la page d’accueil de linear.app pendant l’audit du 23.12.2026',
  },
  pillars: [
    { label: 'Preuve visible', earned: 23, max: 29 },
    { label: 'Preuves réelles', earned: 17, max: 26 },
    { label: 'Autorité', earned: 11, max: 15 },
    { label: 'Fraîcheur et cohérence', earned: 14, max: 16 },
    { label: 'Confiance et transparence', earned: 9, max: 14 },
  ],
} as const;
