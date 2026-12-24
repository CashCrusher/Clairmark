import type { AuditOutcome, CriterionResult } from './domain';
import { CRITERIA, CRITERIA_BY_ID, GRID_LABEL, GRID_VERSION } from './grid-v4';
import { summarizeScore } from './scoring';

/**
 * Rapport d'exemple statique (page /exemple-de-rapport).
 * Construit avec la vraie grille v4 et le vrai calcul de score : aucun réseau.
 * Site fictif : exemple-saas.fr. Chaque constat est une illustration du niveau
 * de détail du rapport, pas une mesure d'un site réel.
 */

export const EXAMPLE_URL = 'https://exemple-saas.fr';
export const EXAMPLE_DATE_ISO = '2026-12-24T09:00:00.000Z';
export const EXAMPLE_DATE_FR = '24.12.2026';
export const EXAMPLE_SCORE = 95;

type Line = { earned: number; note: string; extract: string; source: string };

const LINES: Record<string, Line> = {
  'cl.promesse': {
    earned: 7,
    note: 'Promesse lisible (« Pilotez vos revenus sans tableur »), offre décrite et appel à l’action visible.',
    extract: 'Titre : « Pilotez vos revenus sans tableur » · Description : « Exemple SaaS réunit vos revenus, prévisions et alertes dans un seul tableau de bord. » · Bouton : « Essayer gratuitement »',
    source: `${EXAMPLE_URL}/`,
  },
  'cl.tarifs': {
    earned: 6,
    note: 'Page tarifs lisible avec des prix réels (19 EUR, 49 EUR, 99 EUR).',
    extract: 'Page tarifs : 19 EUR, 49 EUR, 99 EUR — « Starter 19 €/mois, Growth 49 €/mois, Scale 99 €/mois »',
    source: `${EXAMPLE_URL}/tarifs`,
  },
  'cl.essai-engagement': {
    earned: 5,
    note: 'Moyen simple de commencer ou engagement clair affiché (essai, démo, sans engagement, remboursement).',
    extract: '« Essai gratuit 14 jours, sans carte bancaire. Résiliable à tout moment. »',
    source: `${EXAMPLE_URL}/tarifs`,
  },
  'ps.avis-tierce': {
    earned: 8,
    note: 'Plateforme(s) d’avis tierce(s) reliée(s) au site : G2, Trustpilot. Profil(s) également vérifié(s) en ligne le 24/12/2026.',
    extract: 'Widget G2 détecté · Lien « Voir nos avis Trustpilot » → https://www.trustpilot.com/review/exemple-saas.fr · Recherche en ligne du 24/12/2026 : G2 — « Exemple SaaS Reviews » (HTTP 200, identité : domaine + nom)',
    source: `${EXAMPLE_URL}/clients`,
  },
  'ps.note-volume': {
    earned: 6,
    note: 'Note moyenne affichée (4,7/5) avec volume d’avis (128).',
    extract: 'Note de 4,7/5 sur Trustpilot (128 avis)',
    source: `${EXAMPLE_URL}/`,
  },
  'ps.temoignages': {
    earned: 7,
    note: '6 témoignages nominatifs détectés sur 6 témoignages écrits.',
    extract: '« Nos équipes ont divisé par deux leur temps de reporting. » — Camille Roy, Directrice financière chez Nordis',
    source: `${EXAMPLE_URL}/clients`,
  },
  'ps.resultats-logos': {
    earned: 5,
    note: '2 preuves de résultat chiffré attribuées à des clients détectées (1 étude de cas, 1 citation chiffrée).',
    extract: 'Nordis a réduit son temps de reporting de 42 % en 8 semaines et libéré 3 jours-homme par mois.',
    source: `${EXAMPLE_URL}/clients`,
  },
  'ed.identite': {
    earned: 5,
    note: 'Nom de l’éditeur « Exemple SaaS » et statut « SAS » identifiés.',
    extract: 'Mentions légales — Exemple SaaS, SAS au capital de 50 000 €, immatriculée au RCS de Lyon sous le numéro 894 512 307.',
    source: `${EXAMPLE_URL}/mentions-legales`,
  },
  'ed.contact': {
    earned: 4,
    note: 'Adresse e-mail de contact affichée : bonjour@exemple-saas.fr.',
    extract: 'Contact : bonjour@exemple-saas.fr',
    source: `${EXAMPLE_URL}/mentions-legales`,
  },
  'ed.presence': {
    earned: 5,
    note: 'Présence externe reliée depuis le site (LinkedIn entreprise, presse) : https://www.linkedin.com/company/exemple-saas.',
    extract: 'LinkedIn entreprise : https://www.linkedin.com/company/exemple-saas · Presse : https://techcrunch.com/2026/exemple-saas',
    source: `${EXAMPLE_URL}/a-propos`,
  },
  'tr.confidentialite': {
    earned: 4,
    note: 'Politique de confidentialité accessible (624 mots).',
    extract: 'Politique de confidentialité — données conservées 24 mois, droits d’accès et de suppression décrits.',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'tr.conditions': {
    earned: 3,
    note: 'Conditions d’utilisation ou de vente accessibles et substantielles, avec politique de remboursement ou d’annulation explicite.',
    extract: 'Conditions générales de vente — remboursement sous 14 jours, résiliation à tout moment sans frais.',
    source: `${EXAMPLE_URL}/cgv`,
  },
  'tr.provenance': {
    earned: 3,
    note: 'Le site explique d’où viennent ses avis ou affiche une preuve de provenance vérifiable.',
    extract: '« Avis vérifiés collectés sur Trustpilot et G2 auprès de clients après trois mois d’utilisation. »',
    source: `${EXAMPLE_URL}/clients`,
  },
  'cp.cookies': {
    earned: 4,
    note: 'Page cookies dédiée substantielle et bandeau de consentement détecté. Finalités ou usages listés : fonctionnement / cookies essentiels, mesure d’audience / statistiques, publicité / marketing.',
    extract: 'Page cookies : 380 mots · Bandeau : « Nous utilisons des cookies pour mesurer l’audience. Accepter / Refuser / Paramétrer ».',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'cp.consentement-traceurs': {
    earned: 0,
    note: 'Traceur(s) tiers non nécessaire(s) chargé(s) sans consentement préalable : Google Analytics.',
    extract: 'Google Analytics chargé avant toute interaction : https://www.google-analytics.com/g/collect?v=2&tid=G-EXEMPLE',
    source: `${EXAMPLE_URL}/`,
  },
  'cp.sous-traitants': {
    earned: 2,
    note: 'Sous-traitants ou prestataires cités : Google Analytics, Stripe, Vercel.',
    extract: 'Sous-traitants : Vercel (hébergement), Supabase (base de données), Stripe (paiement), Google Analytics (mesure d’audience).',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'sd.https': {
    earned: 3,
    note: 'URL finale en HTTPS et aucun lien interne actif pointant en HTTP en clair.',
    extract: 'URL finale analysée : https://exemple-saas.fr/ (HTTPS)',
    source: `${EXAMPLE_URL}/`,
  },
  'sd.en-tetes': {
    earned: 2,
    note: 'En-têtes HTTP réels lus sur https://exemple-saas.fr/ : 3/4 protections (HSTS, CSP, X-Content-Type-Options). Manquant : frame-ancestors.',
    extract: 'Strict-Transport-Security: max-age=31536000; includeSubDomains · Content-Security-Policy: default-src \'self\' · X-Content-Type-Options: nosniff',
    source: `${EXAMPLE_URL}/`,
  },
  'sd.donnees': {
    earned: 4,
    note: 'Mentions affichées par le site (non vérifiées par Clairmark) : conformité RGPD/GDPR, chiffrement, hébergement / localisation des données, certification de sécurité.',
    extract: 'Données chiffrées en TLS, hébergées en France, traitement conforme au RGPD, certification SOC 2 Type II.',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'ex.lisibilite': {
    earned: 4,
    note: 'Mesures réelles en mobile 390×844 : viewport présent ; police du texte 16 px ; aucun débordement horizontal ; contraste du texte conforme ; cibles tactiles assez grandes. Les 5 vérifications de lisibilité sont conformes.',
    extract: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    source: `${EXAMPLE_URL}/`,
  },
  'ex.parcours': {
    earned: 3,
    note: 'Parcours clair : un appel à l’action principal est mis en avant et une aide ou un complément (documentation, FAQ, guide, blog) est accessible.',
    extract: 'Appel à l’action principal : « Essayer gratuitement » · Page utile : « Centre d’aide — Exemple SaaS »',
    source: `${EXAMPLE_URL}/`,
  },
  'ex.premier-ecran': {
    earned: 3,
    note: 'Preuve visible sans défiler dans le premier écran (mesuré dans le navigateur, version bureau 1280 px).',
    extract: 'Note de 4,7/5 sur Trustpilot et première citation visibles dans le premier écran.',
    source: `${EXAMPLE_URL}/`,
  },
  'ex.liens': {
    earned: 2,
    note: '18 lien(s) interne(s) vérifié(s) sans erreur et 6 page(s) utile(s) lue(s) en plus de l’accueil.',
    extract: '20 liens testés : 18 en HTTP 200, 0 erreur, 2 en 404.',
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

const summary = summarizeScore(EXAMPLE_CRITERIA, 'saas');

export const EXAMPLE_OUTCOME: AuditOutcome = {
  score: summary.score,
  band: summary.band.id,
  gridVersion: GRID_VERSION,
  siteType: 'saas',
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
