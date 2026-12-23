/**
 * Audit réel affiché sur l'accueil : linear.app, exécuté par le moteur Clairmark
 * le 23.12.2026 (grille v2) et publié au rapport /rapport/aud_130a0ac4630f4cf99730.
 * Aucune donnée n'est inventée : score (65/100), piliers, frein, extrait et capture
 * viennent de cet audit public. linear.app est un site tiers, sans lien avec Clairmark :
 * ce n'est pas un client et ce n'est pas une preuve sociale de Clairmark.
 */
export const REAL_AUDIT = {
  domain: 'linear.app',
  url: 'https://linear.app/',
  reportUrl: '/rapport/aud_130a0ac4630f4cf99730',
  score: 65,
  bandId: 'a-renforcer' as const,
  bandLabel: 'À renforcer',
  bandTone: 'warning' as const,
  dateFr: '23.12.2026',
  gridLabel: 'Grille v2 · 23.12.2026',
  checkedPages: 3,
  observationDateFr: '23 décembre 2026',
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
  reportImage: {
    src: '/demo/rapport-linear.png',
    alt: 'Capture réelle du rapport public de linear.app : 65/100, audité le 23.12.2026',
  },
  pillars: [
    { label: 'Preuve visible', earned: 23, max: 29 },
    { label: 'Preuves réelles', earned: 17, max: 26 },
    { label: 'Autorité', earned: 10, max: 15 },
    { label: 'Fraîcheur et cohérence', earned: 14, max: 16 },
    { label: 'Confiance et transparence', earned: 1, max: 14 },
  ],
} as const;

/**
 * Deuxième cas d'audit réel publié (site tiers, sans lien avec Clairmark) :
 * supabase.com, audit public /rapport/aud_778487d1bca64dccb000 du 23.12.2026.
 */
export const SECOND_REAL_AUDIT = {
  domain: 'supabase.com',
  url: 'https://supabase.com/',
  reportUrl: '/rapport/aud_778487d1bca64dccb000',
  score: 36,
  bandLabel: 'Critique',
  dateFr: '23.12.2026',
  observationDateFr: '23 décembre 2026',
  pillars: [
    { label: 'Preuve visible', earned: 12, max: 29 },
    { label: 'Preuves réelles', earned: 0, max: 26 },
    { label: 'Autorité', earned: 11, max: 15 },
    { label: 'Fraîcheur et cohérence', earned: 6, max: 16 },
    { label: 'Confiance et transparence', earned: 7, max: 14 },
  ],
} as const;
