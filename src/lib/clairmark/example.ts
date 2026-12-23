import type { AuditOutcome, CriterionResult } from './domain';
import { CRITERIA, CRITERIA_BY_ID, GRID_LABEL, GRID_VERSION } from './grid-v3';
import { summarizeScore } from './scoring';

/**
 * Rapport d'exemple statique (page /exemple-de-rapport).
 * Construit avec la vraie grille v3 et le vrai calcul de score : aucun réseau.
 * Site fictif : exemple-saas.fr. Chaque constat est une illustration du niveau
 * de détail du rapport, pas une mesure d'un site réel.
 */

export const EXAMPLE_URL = 'https://exemple-saas.fr';
export const EXAMPLE_DATE_ISO = '2026-12-23T09:00:00.000Z';
export const EXAMPLE_DATE_FR = '23.12.2026';
export const EXAMPLE_SCORE = 90;

type Line = { earned: number; note: string; extract: string; source: string };

const LINES: Record<string, Line> = {
  'ed.identite-statut': {
    earned: 6,
    note: 'Nom de l’éditeur « Exemple SaaS » et statut « SAS » identifiés dans les mentions légales.',
    extract: 'Mentions légales — Exemple SaaS, SAS au capital de 50 000 €, immatriculée au RCS de Lyon sous le numéro 894 512 307.',
    source: `${EXAMPLE_URL}/mentions-legales`,
  },
  'ed.pays': {
    earned: 3,
    note: 'Pays d’établissement mentionné explicitement : France.',
    extract: 'Siège social : 12 rue de la République, 69002 Lyon, France.',
    source: `${EXAMPLE_URL}/mentions-legales`,
  },
  'ed.contact-reel': {
    earned: 4,
    note: 'Adresse e-mail de contact affichée : bonjour@exemple-saas.fr.',
    extract: 'Contact : bonjour@exemple-saas.fr',
    source: `${EXAMPLE_URL}/mentions-legales`,
  },
  'ed.mentions-legales': {
    earned: 4,
    note: 'Page de mentions légales accessible et substantielle (340 mots, identifiants : forme juridique, immatriculation, adresse, responsable de la publication).',
    extract: 'Mentions légales — Exemple SaaS, SAS au capital de 50 000 €, RCS Lyon 894 512 307, siège social à Lyon.',
    source: `${EXAMPLE_URL}/mentions-legales`,
  },
  'ed.coherence-promesse-offre': {
    earned: 5,
    note: 'Promesse d’accueil lisible (« Pilotez vos revenus sans tableur ») et page tarifs accessible ; les prix de l’accueil (19 €) correspondent à ceux de la page tarifs.',
    extract: 'Prix sur l’accueil : à partir de 19 €/mois · Prix sur la page tarifs : 19 €, 49 €, 99 €',
    source: `${EXAMPLE_URL}/tarifs`,
  },
  'av.volume': {
    earned: 6,
    note: '8 témoignages écrits distincts détectés (les citations identiques ne sont comptées qu’une fois).',
    extract: '« Nos équipes ont divisé par deux leur temps de reporting. » — Camille Roy, Directrice financière chez Nordis',
    source: `${EXAMPLE_URL}/clients`,
  },
  'av.nominatifs': {
    earned: 6,
    note: '8 témoignages nominatifs (nom d’une personne identifié) sur 8 témoignages détectés.',
    extract: 'Camille Roy, Directrice financière chez Nordis — « Nos équipes ont divisé par deux leur temps de reporting. »',
    source: `${EXAMPLE_URL}/clients`,
  },
  'av.preuves-riches': {
    earned: 4,
    note: '4 témoignages enrichis (photo, vidéo ou lien vérifiable) sur 8 détectés.',
    extract: 'Photo et lien vers le profil LinkedIn de Camille Roy à côté de son témoignage.',
    source: `${EXAMPLE_URL}/clients`,
  },
  'av.dates': {
    earned: 3,
    note: '4 témoignages datés sur 8 détectés.',
    extract: 'Daté « Octobre 2026 » : « Nous avons signé nos trois premiers clients grands comptes en un mois. »',
    source: `${EXAMPLE_URL}/clients`,
  },
  'av.source-tierce': {
    earned: 5,
    note: 'Source tierce d’avis identifiable : Trustpilot (lien vers la plateforme et widget embarqué).',
    extract: 'Widget Trustpilot détecté · Lien « Voir nos avis Trustpilot » → https://www.trustpilot.com/review/exemple-saas.fr',
    source: `${EXAMPLE_URL}/clients`,
  },
  'qs.preuves-resultats': {
    earned: 5,
    note: '2 preuves de résultat chiffré détectées (1 étude de cas, 1 citation avec résultat chiffré).',
    extract: 'Nordis a réduit son temps de reporting de 42 % en 8 semaines et libéré 3 jours-homme par mois.',
    source: `${EXAMPLE_URL}/clients`,
  },
  'qs.note-moyenne': {
    earned: 4,
    note: 'Note moyenne chiffrée affichée : « 4,7/5 sur Trustpilot ».',
    extract: 'Note de 4,7/5 sur Trustpilot (128 avis)',
    source: `${EXAMPLE_URL}/`,
  },
  'qs.etapes-service': {
    earned: 5,
    note: '3 étapes ordonnées du service décrites dans une section dédiée « Comment ça marche ».',
    extract: '1. Connectez vos sources de revenus — 2. Suivez vos indicateurs en temps réel — 3. Partagez vos prévisions avec votre équipe.',
    source: `${EXAMPLE_URL}/`,
  },
  'qs.remboursement-annulation': {
    earned: 4,
    note: 'Politique de remboursement ou d’annulation explicite avec durée ou condition.',
    extract: 'Conditions générales de vente — remboursement sous 14 jours, résiliation à tout moment sans frais.',
    source: `${EXAMPLE_URL}/mentions-legales`,
  },
  'qs.garanties': {
    earned: 1,
    note: 'Le mot « garantie » ou « satisfait ou remboursé » apparaît, mais sans durée ni condition vérifiable.',
    extract: '« Une solution garantie pour votre tranquillité. »',
    source: `${EXAMPLE_URL}/tarifs`,
  },
  'cp.politique-confidentialite': {
    earned: 3,
    note: 'Politique de confidentialité accessible (624 mots).',
    extract: 'Politique de confidentialité — données conservées 24 mois, droits d’accès et de suppression décrits.',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'cp.cookies-page-bandeau': {
    earned: 2,
    note: 'Support cookies présent (bandeau ou outil de consentement), mais incomplet : page dédiée absente ou contenu trop court.',
    extract: 'Bandeau : « Nous utilisons des cookies pour mesurer l’audience. Accepter / Refuser / Paramétrer ».',
    source: `${EXAMPLE_URL}/`,
  },
  'cp.finalites': {
    earned: 2,
    note: 'Plusieurs usages de cookies sont décrits (fonctionnement / cookies essentiels, mesure d’audience / statistiques), mais le mot « finalités » ou une liste explicite manque.',
    extract: 'Cookies essentiels au fonctionnement du site et cookies de mesure d’audience.',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'cp.consentement-traceurs': {
    earned: 0,
    note: 'Traceur tiers non nécessaire chargé sans consentement préalable : Google Analytics.',
    extract: 'Google Analytics chargé avant toute interaction : https://www.google-analytics.com/g/collect?v=2&tid=G-EXEMPLE',
    source: `${EXAMPLE_URL}/`,
  },
  'cp.sous-traitants': {
    earned: 2,
    note: 'Sous-traitants ou prestataires cités : Google Analytics, Stripe, Vercel.',
    extract: 'Sous-traitants : Vercel (hébergement), Supabase (base de données), Stripe (paiement), Google Analytics (mesure d’audience).',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'sd.https-partout': {
    earned: 4,
    note: 'URL finale en HTTPS et aucun lien interne actif pointant en HTTP en clair.',
    extract: 'URL finale analysée : https://exemple-saas.fr/ (HTTPS)',
    source: `${EXAMPLE_URL}/`,
  },
  'sd.en-tetes-securite': {
    earned: 5,
    note: 'En-têtes HTTP réels lus sur https://exemple-saas.fr/ : HSTS, CSP, X-Content-Type-Options. Manquant : frame-ancestors.',
    extract: 'Strict-Transport-Security: max-age=31536000; includeSubDomains · Content-Security-Policy: default-src \'self\' · X-Content-Type-Options: nosniff',
    source: `${EXAMPLE_URL}/`,
  },
  'sd.formulaires-https': {
    earned: 2,
    note: '1 formulaire analysé, tous en HTTPS.',
    extract: 'Formulaire — action HTTPS : https://exemple-saas.fr/contact',
    source: `${EXAMPLE_URL}/`,
  },
  'sd.mentions-chiffrement-conformite': {
    earned: 3,
    note: 'Mentions affichées par le site (non vérifiées par Clairmark) : conformité RGPD/GDPR, chiffrement, hébergement / localisation des données.',
    extract: 'Données chiffrées en TLS, hébergées en France, traitement conforme au RGPD.',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'lay.lisibilite-mobile': {
    earned: 1,
    note: 'Mesures réelles en mobile 390×844 : viewport présent ; police du texte 16 px ; aucun débordement horizontal ; contraste conforme ; cibles tactiles assez grandes.',
    extract: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    source: `${EXAMPLE_URL}/`,
  },
  'lay.preuve-premier-ecran': {
    earned: 1,
    note: 'Preuve visible sans défiler dans le premier écran (mesuré dans le navigateur, version bureau 1280 px et mobile 390 px).',
    extract: 'Note de 4,7/5 sur Trustpilot et première citation visibles dans le premier écran.',
    source: `${EXAMPLE_URL}/`,
  },
};

function buildCriteria(): CriterionResult[] {
  return CRITERIA.map((def) => {
    const line = LINES[def.id] ?? { earned: 0, note: 'Critère non évalué.', extract: '', source: EXAMPLE_URL };
    const earned = Math.min(def.points, line.earned);
    return {
      criterionId: def.id,
      state: earned >= def.points ? 'conforme' : earned > 0 ? 'partiel' : 'absent',
      earned,
      max: def.points,
      recoverable: def.points - earned,
      note: line.note,
      evidence: [{ type: 'texte', sourceUrl: line.source, extract: line.extract }],
    };
  });
}

export const EXAMPLE_CRITERIA: CriterionResult[] = buildCriteria();

const summary = summarizeScore(EXAMPLE_CRITERIA);

export const EXAMPLE_OUTCOME: AuditOutcome = {
  score: summary.score,
  band: summary.band.id,
  gridVersion: GRID_VERSION,
  criteria: EXAMPLE_CRITERIA,
  subscores: summary.subscores,
  topBrakes: summary.topBrakes,
  pages: [
    { url: `${EXAMPLE_URL}/`, role: 'accueil', httpStatus: 200, title: 'Exemple SaaS — pilotez vos revenus', wordCount: 820 },
    { url: `${EXAMPLE_URL}/clients`, role: 'clients', httpStatus: 200, title: 'Témoignages clients — Exemple SaaS', wordCount: 610 },
    { url: `${EXAMPLE_URL}/mentions-legales`, role: 'mentions-legales', httpStatus: 200, title: 'Mentions légales — Exemple SaaS', wordCount: 340 },
    { url: `${EXAMPLE_URL}/tarifs`, role: 'tarifs', httpStatus: 200, title: 'Tarifs — Exemple SaaS', wordCount: 290 },
  ],
  links: [
    { url: `${EXAMPLE_URL}/tarifs`, status: 200 },
    { url: `${EXAMPLE_URL}/blog/reporting-roi`, status: 404 },
  ],
  render: { mode: 'navigateur', partial: false, devices: ['desktop', 'mobile'], confidence: 'haute' },
};

export const EXAMPLE_LABEL = GRID_LABEL;

/** Exemple de correction pour un critère (utilisé par le rapport d'exemple). */
export function exampleFixExample(criterionId: string): string {
  return CRITERIA_BY_ID.get(criterionId)?.fixExample ?? '';
}

export const EXAMPLE_META = {
  label: GRID_LABEL,
  score: summary.score,
  band: summary.band,
  recoverable: summary.recoverable,
  criteria: CRITERIA_BY_ID,
} as const;
