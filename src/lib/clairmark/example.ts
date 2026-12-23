import type { AuditOutcome, CriterionResult } from './domain';
import { CRITERIA, CRITERIA_BY_ID, GRID_LABEL, GRID_VERSION } from './grid';
import { summarizeScore } from './scoring';

/**
 * Rapport d'exemple statique (page /exemple-de-rapport).
 * Construit avec la vraie grille v1 et le vrai calcul de score : aucun réseau.
 */

export const EXAMPLE_URL = 'https://exemple-saas.fr';
export const EXAMPLE_DATE_ISO = '2026-12-22T09:00:00.000Z';
export const EXAMPLE_DATE_FR = '22.12.2026';
export const EXAMPLE_SCORE = 84;

type Line = { earned: number; note: string; extract: string; source: string };

const LINES: Record<string, Line> = {
  'pv.preuve-premier-ecran': {
    earned: 6,
    note: 'Preuve visible dans le premier écran (position 21 % du contenu).',
    extract: '« Nos équipes ont divisé par deux leur temps de reporting. » — Camille Roy, Directrice financière chez Nordis',
    source: `${EXAMPLE_URL}/`,
  },
  'pv.temoignages-pres-cta': {
    earned: 5,
    note: 'Un témoignage est placé près d’un bouton d’action.',
    extract: 'Près du bouton : « Nous avons signé nos trois premiers clients grands comptes en un mois. » — Camille Roy',
    source: `${EXAMPLE_URL}/`,
  },
  'pv.formats-variés': {
    earned: 4,
    note: '4 formats détectés : citation écrite, logos clients, note chiffrée, étude de cas.',
    extract: 'Note affichée : 4,7/5 sur 86 avis vérifiés · Logos : Nordis, Sylvae, Kap, Bruma',
    source: `${EXAMPLE_URL}/`,
  },
  'pv.lisibilite-mobile': {
    earned: 5,
    note: 'Viewport mobile présent. Longueur moyenne des citations : 142 caractères.',
    extract: '<meta name="viewport" content="width=device-width, initial-scale=1">',
    source: `${EXAMPLE_URL}/`,
  },
  'au.nom-fonction': {
    earned: 6,
    note: '5 témoignages avec nom et fonction.',
    extract: '« Nos équipes ont divisé par deux leur temps de reporting. » — Camille Roy, Directrice financière chez Nordis',
    source: `${EXAMPLE_URL}/clients`,
  },
  'au.photo-video': {
    earned: 4,
    note: 'Une vidéo de témoignage est présente.',
    extract: 'Vidéo intégrée : https://www.youtube.com/embed/exemple-temoignage',
    source: `${EXAMPLE_URL}/clients`,
  },
  'au.lien-verifiable': {
    earned: 6,
    note: '2 sources externes vérifiables (linkedin.com, trustpilot.com).',
    extract: 'https://www.linkedin.com/in/camille-roy',
    source: `${EXAMPLE_URL}/clients`,
  },
  'au.date': {
    earned: 4,
    note: 'Tous les témoignages sont datés (5/5).',
    extract: 'Daté « Octobre 2026 » : « Nous avons signé nos trois premiers clients grands comptes en un mois. »',
    source: `${EXAMPLE_URL}/clients`,
  },
  'ao.logos-reliés-preuve': {
    earned: 4,
    note: 'Deux logos reliés à une preuve. Reliez aussi les deux autres.',
    extract: 'Logo « Nordis » → /cas-clients/nordis',
    source: `${EXAMPLE_URL}/`,
  },
  'ao.etudes-cas-chiffrees': {
    earned: 5,
    note: 'Une étude de cas chiffrée. Ajoutez-en au moins une deuxième.',
    extract: 'Nordis a réduit son temps de reporting de 42 % en 8 semaines et libéré 3 jours-homme par mois.',
    source: `${EXAMPLE_URL}/cas-clients/nordis`,
  },
  'ao.presse-certifications': {
    earned: 3,
    note: 'Une seule mention vérifiable : un article de presse avec lien.',
    extract: 'Mention presse : « Maddyness » → https://www.maddyness.com/article-exemple',
    source: `${EXAMPLE_URL}/`,
  },
  'tr.mentions-cgv': {
    earned: 5,
    note: 'Mentions légales : 3/3 (6 identifiants détectés). CGV : 2/3 (présentes dans les mentions légales).',
    extract: 'Mentions légales — immatriculation (RCS/SIREN/SIRET) : immatriculée au RCS de Lyon sous le numéro 894 512 307',
    source: `${EXAMPLE_URL}/mentions-legales`,
  },
  'tr.confidentialite': {
    earned: 4,
    note: 'Politique de confidentialité accessible (624 mots).',
    extract: 'Politique de confidentialité — données conservées 24 mois, droits d’accès et de suppression décrits.',
    source: `${EXAMPLE_URL}/confidentialite`,
  },
  'tr.methode-controle-avis': {
    earned: 3,
    note: 'Une mention rapide existe (« avis vérifiés »), mais la méthode n’est pas expliquée.',
    extract: '« Plus de 86 avis vérifiés »',
    source: `${EXAMPLE_URL}/`,
  },
  'tr.contact-identifiable': {
    earned: 3,
    note: 'Une page contact existe avec un moyen de réponse identifiable.',
    extract: 'Page contact : formulaire et adresse bonjour@exemple-saas.fr',
    source: `${EXAMPLE_URL}/contact`,
  },
  'fc.preuves-recentes': {
    earned: 8,
    note: '4 preuves datées ont moins de 12 mois.',
    extract: 'Daté « Octobre 2026 » : « Nos équipes ont divisé par deux leur temps de reporting. »',
    source: `${EXAMPLE_URL}/clients`,
  },
  'fc.chiffres-coherents': {
    earned: 7,
    note: '5 chiffres publics cohérents sur 3 indicateurs.',
    extract: '« Plus de 1 200 clients » · « 14 pays » · « 35 000 utilisateurs »',
    source: `${EXAMPLE_URL}/tarifs`,
  },
  'fc.liens-fonctionnels': {
    earned: 2,
    note: '5 liens sur 7 fonctionnent ; 2 en erreur.',
    extract: 'Lien cassé (404) : https://exemple-saas.fr/blog/reporting-roi',
    source: `${EXAMPLE_URL}/`,
  },
};

function buildCriteria(): CriterionResult[] {
  return CRITERIA.map((def) => {
    const line = LINES[def.id];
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
  render: {
    mode: 'navigateur',
    partial: false,
    devices: ['mobile', 'desktop'],
    confidence: 'haute',
  },
  links: [
    { url: `${EXAMPLE_URL}/clients`, status: 200 },
    { url: `${EXAMPLE_URL}/mentions-legales`, status: 200 },
    { url: `${EXAMPLE_URL}/tarifs`, status: 200 },
    { url: `${EXAMPLE_URL}/contact`, status: 200 },
    { url: `${EXAMPLE_URL}/blog/reporting-roi`, status: 404 },
    { url: `${EXAMPLE_URL}/cas-clients/nordis`, status: 200 },
    { url: `${EXAMPLE_URL}/webinaires`, status: 404 },
  ],
};

export function exampleFixExample(criterionId: string): string {
  return CRITERIA_BY_ID.get(criterionId)?.fixExample ?? '';
}

export const EXAMPLE_LABEL = GRID_LABEL;
