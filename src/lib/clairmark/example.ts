import type { AuditOutcome, CriterionResult } from './domain';
import { CRITERIA, CRITERIA_BY_ID, GRID_LABEL, GRID_VERSION } from './grid';
import { summarizeScore } from './scoring';

/**
 * Rapport d'exemple statique (page /exemple-de-rapport).
 * Construit avec la vraie grille v2 et le vrai calcul de score : aucun réseau.
 */

export const EXAMPLE_URL = 'https://exemple-saas.fr';
export const EXAMPLE_DATE_ISO = '2026-12-23T09:00:00.000Z';
export const EXAMPLE_DATE_FR = '23.12.2026';
export const EXAMPLE_SCORE = 91;

type Line = { earned: number; note: string; extract: string; source: string };

const LINES: Record<string, Line> = {
  'pv.preuve-premier-ecran': {
    earned: 5,
    note: 'Preuve visible dans le premier écran (position 21 % du contenu, version bureau).',
    extract: '« Nos équipes ont divisé par deux leur temps de reporting. » — Camille Roy, Directrice financière chez Nordis',
    source: `${EXAMPLE_URL}/`,
  },
  'pv.temoignages-pres-cta': {
    earned: 4,
    note: "Un témoignage est placé près d'un bouton d'action.",
    extract: 'Près du bouton : « Nous avons signé nos trois premiers clients grands comptes en un mois. » — Camille Roy, Directrice financière chez Nordis',
    source: `${EXAMPLE_URL}/`,
  },
  'pv.formats-variés': {
    earned: 7,
    note: '4 formats détectés : citation écrite, logos clients, note chiffrée, étude de cas.',
    extract: 'Note affichée : 4,7/5 · Logos : Nordis, Sylvae, Kap, Bruma',
    source: `${EXAMPLE_URL}/`,
  },
  'pv.lisibilite-mobile': {
    earned: 10,
    note: 'Mesures réelles en mobile 390×844 : viewport présent ; police du texte de preuve 15 px (témoignages) ; aucun débordement horizontal ; contraste du texte conforme ; 1 cible tactile sous 40 px.',
    extract: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    source: `${EXAMPLE_URL}/`,
  },
  'pr.temoignages-nominatifs': {
    earned: 14,
    note: "5 témoignages nominatifs (nom et fonction ou entreprise), dont 2 sur l'accueil.",
    extract: '« Nos équipes ont divisé par deux leur temps de reporting. » — Camille Roy, Directrice financière chez Nordis',
    source: `${EXAMPLE_URL}/clients`,
  },
  'pr.lien-verifiable': {
    earned: 6,
    note: '2 sources vérifiables (linkedin.com, trustpilot.com), dont 2 confirmées joignables ou embarquées.',
    extract: 'https://www.linkedin.com/in/camille-roy',
    source: `${EXAMPLE_URL}/clients`,
  },
  'pr.date': {
    earned: 1,
    note: 'Tous les témoignages sont datés (5/5).',
    extract: 'Daté « Octobre 2026 » : « Nous avons signé nos trois premiers clients grands comptes en un mois. »',
    source: `${EXAMPLE_URL}/clients`,
  },
  'pr.photo-video': {
    earned: 2,
    note: 'Une vidéo ou une carte vidéo de témoignage est présente dans une section de clients.',
    extract: 'Vidéo de témoignage détectée : https://www.youtube.com/embed/exemple-temoignage',
    source: `${EXAMPLE_URL}/clients`,
  },
  'pr.preuves-visuelles': {
    earned: 3,
    note: 'Une preuve visuelle (image dans une section de clients) : texte non lisible automatiquement, preuve non vérifiée par nos règles.',
    extract: "Preuve visuelle : capture d'un message client (contexte : wall-of-love). Texte non lisible automatiquement.",
    source: `${EXAMPLE_URL}/clients`,
  },
  'ao.logos': {
    earned: 7,
    note: 'Deux logos reliés à une preuve. Reliez aussi les autres.',
    extract: 'Logo « Nordis » → /cas-clients/nordis',
    source: `${EXAMPLE_URL}/`,
  },
  'ao.etudes-cas': {
    earned: 2,
    note: "Une étude de cas chiffrée. Ajoutez-en au moins une deuxième.",
    extract: 'Nordis a réduit son temps de reporting de 42 % en 8 semaines et libéré 3 jours-homme par mois.',
    source: `${EXAMPLE_URL}/cas-clients/nordis`,
  },
  'ao.presse-certifications': {
    earned: 2,
    note: 'Une seule mention vérifiable (presse ou certification liée).',
    extract: 'Mention presse : « Maddyness » → https://www.maddyness.com/article-exemple',
    source: `${EXAMPLE_URL}/`,
  },
  'fc.preuves-recentes': {
    earned: 2,
    note: '4 preuves datées ont moins de 12 mois (3 témoignages, 1 étude de cas).',
    extract: 'Daté « Octobre 2026 » : « Nos équipes ont divisé par deux leur temps de reporting. »',
    source: `${EXAMPLE_URL}/clients`,
  },
  'fc.chiffres-coherents': {
    earned: 9,
    note: '5 chiffres de preuve cohérents sur 3 indicateurs.',
    extract: '« Plus de 1 200 clients » · « 14 pays » · « 35 000 utilisateurs »',
    source: `${EXAMPLE_URL}/tarifs`,
  },
  'fc.liens-fonctionnels': {
    earned: 4,
    note: '5 liens sur 7 fonctionnent ; 2 en erreur.',
    extract: 'Lien cassé (404) : https://exemple-saas.fr/blog/reporting-roi',
    source: `${EXAMPLE_URL}/`,
  },
  'tr.provenance-preuves': {
    earned: 3,
    note: "Les preuves s'appuient sur une plateforme tierce reconnue ou un avis embarqué, sans phrase d'explication.",
    extract: "Plateforme d'avis : « 4,7/5 sur Trustpilot » → https://www.trustpilot.com/review/exemple-saas.fr",
    source: `${EXAMPLE_URL}/`,
  },
  'tr.confidentialite': {
    earned: 2,
    note: 'Politique de confidentialité accessible depuis le pied de page (624 mots).',
    extract: 'Politique de confidentialité — données conservées 24 mois, droits d’accès et de suppression décrits.',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'tr.identite-editeur': {
    earned: 3,
    note: "Identité de l'éditeur trouvée (forme juridique, immatriculation, adresse, pays).",
    extract: 'Mentions légales — immatriculation : immatriculée au RCS de Lyon sous le numéro 894 512 307',
    source: `${EXAMPLE_URL}/mentions-legales`,
  },
  'tr.contact-reel': {
    earned: 2,
    note: 'E-mail de contact affiché : bonjour@exemple-saas.fr.',
    extract: 'Contact : bonjour@exemple-saas.fr',
    source: `${EXAMPLE_URL}/contact`,
  },
  'tr.conditions-remboursement': {
    earned: 1,
    note: 'Conditions ou politique de remboursement accessibles.',
    extract: 'Conditions générales de vente — remboursement sous 14 jours.',
    source: `${EXAMPLE_URL}/cgv`,
  },
  'tr.coherence-prix': {
    earned: 2,
    note: "Le prix annoncé sur l'accueil correspond à un prix affiché sur la page tarifs.",
    extract: "Prix sur l'accueil : à partir de 19 €/mois · Prix sur la page tarifs : 19 €/mois",
    source: `${EXAMPLE_URL}/tarifs`,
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
