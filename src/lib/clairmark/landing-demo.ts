import { CRITERIA_BY_ID, PILLARS } from './grid-v3';

/**
 * Données de démonstration de la landing.
 * Site fictif : fluxline.fr. Tous les points viennent de la grille v3 réelle
 * (CRITERIA_BY_ID) : la démo, le simulateur et l'anatomie du rapport ne
 * contiennent aucun chiffre inventé hors de la grille. Les gains, les libellés
 * de critères et les corrections sont ceux du moteur.
 */

export const DEMO_SITE = {
  domain: 'fluxline.fr',
  dateFr: '23.12.2026',
  dateLong: '23 décembre 2026',
  staleDateFr: '01.09.2026',
  label: 'Démonstration, site fictif',
} as const;

function criterionOf(id: string) {
  const criterion = CRITERIA_BY_ID.get(id);
  if (!criterion) throw new Error(`Critère inconnu dans la grille v3 : ${id}`);
  return criterion;
}

const HERO_EARNED: Record<string, number> = {
  'credibilite-editeur': 10,
  'avis-temoignages': 16,
  'qualite-service': 14,
  'cookies-vie-privee': 7,
  'securite-donnees': 9,
  'mise-en-page': 2,
};

/** Rapport de démonstration affiché dans le héros : 58/100, À renforcer. */
export const HERO_DEMO = {
  score: 58,
  pillars: PILLARS.map((pillar) => ({
    id: pillar.id,
    label: pillar.label,
    points: pillar.points,
    earned: HERO_EARNED[pillar.id] ?? 0,
    max: pillar.points,
  })),
  priorities: ['ed.identite-statut', 'av.nominatifs', 'qs.preuves-resultats'].map((id) => {
    const criterion = criterionOf(id);
    return { criterionId: id, label: criterion.label, gain: criterion.points, effort: criterion.effort };
  }),
} as const;

/** Trois zones annotées de la page fictive (section « Le problème »). */
export const PROBLEM_ZONES = [
  {
    id: 'temoignage',
    pin: 1,
    name: 'Témoignage anonyme',
    verdict: 'Un acheteur ne peut pas vérifier qui parle.',
    criterionId: 'av.nominatifs',
    evidence: '« Une équipe de 40 personnes a divisé son temps de reporting par deux. » — Un client satisfait',
  },
  {
    id: 'editeur',
    pin: 2,
    name: 'Éditeur introuvable',
    verdict: 'Impossible de savoir qui vend, ni où.',
    criterionId: 'ed.identite-statut',
    evidence: 'Pied de page : « © Fluxline · Mentions légales » — aucun nom, aucun statut, aucun pays.',
  },
  {
    id: 'traceurs',
    pin: 3,
    name: 'Traceurs sans explication',
    verdict: 'Le visiteur ne sait pas ce qui est mesuré, ni pourquoi.',
    criterionId: 'cp.finalites',
    evidence: 'Bandeau : « Ce site utilise des cookies. OK » — aucune finalité listée.',
  },
].map((zone) => {
  const criterion = criterionOf(zone.criterionId);
  return { ...zone, criterionLabel: criterion.label, gain: criterion.points, fix: criterion.fixExample };
});

/** Simulateur : corrections réelles de la grille v3 appliquées au site fictif. */
export const SIMULATOR_DEMO = {
  baseScore: 37,
  fixes: [
    {
      criterionId: 'ed.identite-statut',
      action: 'Affichez le nom et le statut de l’éditeur dans les mentions légales.',
    },
    {
      criterionId: 'av.nominatifs',
      action: 'Ajoutez le nom, la fonction et l’entreprise sous chaque témoignage.',
    },
    {
      criterionId: 'qs.preuves-resultats',
      action: 'Publiez une étude de cas avec un résultat chiffré attribué.',
    },
    {
      criterionId: 'av.source-tierce',
      action: 'Liez les avis à une plateforme tierce identifiable.',
    },
    {
      criterionId: 'cp.sous-traitants',
      action: 'Listez vos sous-traitants dans la politique de confidentialité.',
    },
  ].map((fix) => {
    const criterion = criterionOf(fix.criterionId);
    return { ...fix, label: criterion.label, points: criterion.points, effort: criterion.effort };
  }),
} as const;

/** Critère détaillé dans l'anatomie du rapport (onglets). */
export const ANATOMY_CRITERION = criterionOf('av.nominatifs');

/** Bande de faits de la landing (chiffres vérifiés dans le code). */
export const FACT_BAND = [
  { value: '26', label: 'critères publics', note: 'Chaque critère a ses points et sa preuve attendue.' },
  { value: '6', label: 'piliers pondérés', note: 'De 24 points pour les témoignages à 2 pour la mise en page.' },
  { value: '8', label: 'pages lues au maximum', note: 'Accueil compris ; plafond configurable jusqu’à 10. Sans compte.' },
  { value: 'Daté', label: 'à chaque audit', note: 'Le rapport et le badge portent la date de l’audit.' },
] as const;
