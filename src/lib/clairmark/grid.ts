import type { GridCriterion, GridVersion, Pillar } from './domain';

/**
 * Grille Clairmark v2 — datée du 23.12.2026.
 * Neutralité internationale : plus d'exigence « mentions légales et CGV » à la française.
 * 100 points répartis sur 5 piliers de poids inégaux :
 *   - Preuve visible 29, Preuves réelles 26, Autorité 15, Fraîcheur et cohérence 16, Confiance et transparence 14.
 * Les critères administratifs (confidentialité, identité, contact, conditions, cohérence prix) pèsent 10 points au total.
 * Aucun critère n'est bloquant.
 * Module pur : aucune dépendance réseau, DOM ou stockage.
 */

export const GRID_VERSION = 'v2' as const;
export const GRID_DATE = '2026-12-23' as const;
export const GRID_DATE_FR = '23.12.2026' as const;
export const GRID_LABEL = `Grille ${GRID_VERSION} · ${GRID_DATE_FR}` as const;
export const MAX_SCORE = 100;

export const PILLARS: readonly Pillar[] = [
  {
    id: 'preuve-visible',
    label: 'Preuve visible',
    points: 29,
    summary: 'Un visiteur voit une preuve crédible sans chercher, y compris sur mobile.',
  },
  {
    id: 'authenticite',
    label: 'Preuves réelles',
    points: 26,
    summary: 'Les preuves sont attribuées à des personnes réelles, vérifiables, datées et variées.',
  },
  {
    id: 'autorite',
    label: 'Autorité',
    points: 15,
    summary: 'Logos, études de cas et mentions externes appuient la preuve au lieu de rester décoratifs.',
  },
  {
    id: 'fraicheur-coherence',
    label: 'Fraîcheur et cohérence',
    points: 16,
    summary: 'Les preuves sont récentes, les chiffres concordent et les liens fonctionnent.',
  },
  {
    id: 'transparence',
    label: 'Confiance et transparence',
    points: 14,
    summary: "Le site dit d'où viennent ses preuves et permet d'identifier et de contacter l'éditeur.",
  },
] as const;

export const CRITERIA: readonly GridCriterion[] = [
  /* ------------------------------ Preuve visible (24) ------------------------------ */
  {
    id: 'pv.preuve-premier-ecran',
    pillarId: 'preuve-visible',
    points: 5,
    label: 'Preuve avant le premier défilement',
    description:
      "Une preuve sociale (témoignage, note chiffrée, logos clients) apparaît dans le haut de la page d'accueil, avant que le visiteur ait besoin de faire défiler.",
    fixExample:
      "Placez une citation courte avec prénom, fonction et entreprise sous le titre principal, ou une note « 4,8/5 · 120 avis » à côté du bouton principal",
    expectedEvidence:
      "Extrait de la page d'accueil situé dans la première partie du contenu (témoignage, note, section logos).",
    effort: 'faible',
  },
  {
    id: 'pv.temoignages-pres-cta',
    pillarId: 'preuve-visible',
    points: 4,
    label: 'Preuves près des appels à l’action',
    description:
      'Un témoignage ou une note est placé à côté d’un bouton d’action (essai, démo, inscription), au moment où le visiteur hésite.',
    fixExample:
      "Ajoutez sous le bouton principal une citation de 20 mots avec le résultat obtenu par le client",
    expectedEvidence: 'URL de la page et extrait de la preuve proche du bouton d’action.',
    effort: 'faible',
  },
  {
    id: 'pv.formats-variés',
    pillarId: 'preuve-visible',
    points: 7,
    label: 'Formats de preuve variés',
    description:
      "La preuve prend plusieurs formes : citation écrite, vidéo ou carte vidéo, logos clients, note chiffrée, étude de cas, avis embarqué (Trustpilot, G2, tweet) ou preuve visuelle.",
    fixExample:
      "Ajoutez un format que vous n'utilisez pas encore : une vidéo de 30 secondes, une note agrégée ou un avis embarqué",
    expectedEvidence: 'Liste des formats de preuve détectés sur le site.',
    effort: 'moyen',
  },
  {
    id: 'pv.lisibilite-mobile',
    pillarId: 'preuve-visible',
    points: 13,
    label: 'Lisibilité mobile',
    description:
      'Le site s’adapte au mobile (balise viewport), le texte de preuve reste lisible (taille, contraste, pas de débordement), les cibles tactiles sont assez grandes et aucune preuve n’est masquée.',
    fixExample:
      "Corrigez la taille du texte de preuve (14 px minimum), le contraste et les boutons de moins de 40 px mesurés en mobile 390×844",
    expectedEvidence: 'Mesures réelles dans le navigateur (police, débordement, contraste, cibles tactiles).',
    effort: 'faible',
  },

  /* ------------------------------ Preuves réelles (26) ------------------------------ */
  {
    id: 'pr.temoignages-nominatifs',
    pillarId: 'authenticite',
    points: 14,
    label: 'Témoignages nominatifs',
    description:
      'Les témoignages citent une personne identifiée : nom et fonction ou entreprise (ou une source tierce reconnue). Une citation nominative vaut plus qu’une citation anonyme, et une citation anonyme vaut plus qu’un logo seul.',
    fixExample:
      "Ajoutez la fonction et l'entreprise sous chaque avis, avec au moins trois témoignages nominatifs visibles sur le site",
    expectedEvidence: 'URL de la page, extrait de la citation avec son attribution.',
    effort: 'faible',
  },
  {
    id: 'pr.lien-verifiable',
    pillarId: 'authenticite',
    points: 6,
    label: 'Preuve vérifiable',
    description:
      "Une preuve renvoie vers une source consultable (profil LinkedIn, site du client, page d'avis tierce) ou provient d'une plateforme d'avis reconnue (Trustpilot, G2, Capterra, Product Hunt) dont le lien est testé.",
    fixExample:
      "Ajoutez un lien vers le profil LinkedIn du client ou vers sa page d'avis public à côté de la citation",
    expectedEvidence: 'URL externe associée à la preuve et statut HTTP constaté.',
    effort: 'faible',
  },
  {
    id: 'pr.date',
    pillarId: 'authenticite',
    points: 1,
    label: 'Date des preuves',
    description:
      'Les témoignages et études de cas sont datés (mois et année au minimum), pour que le visiteur juge de leur actualité.',
    fixExample:
      "Affichez la date de recueil à côté de chaque citation, par exemple « Recueilli en octobre 2026 »",
    expectedEvidence: 'URL de la page et extrait de la citation avec sa date.',
    effort: 'faible',
  },
  {
    id: 'pr.photo-video',
    pillarId: 'authenticite',
    points: 2,
    label: 'Photo, vidéo ou carte vidéo',
    description:
      "Au moins un témoignage est accompagné d'une photo de la personne, d'une vidéo ou d'un lecteur vidéo dans une section de clients.",
    fixExample:
      "Ajoutez une photo portrait ou une vidéo courte au témoignage mis en avant sur la page d'accueil",
    expectedEvidence: 'URL de la page et extrait du code montrant l’image ou la vidéo de preuve.',
    effort: 'moyen',
  },
  {
    id: 'pr.preuves-visuelles',
    pillarId: 'authenticite',
    points: 3,
    label: 'Preuves visuelles (captures)',
    description:
      "Une image dans une section de clients contient visiblement un témoignage (capture de message, de tweet, d'avis). Elle est signalée comme preuve visuelle au texte non lisible automatiquement, sans lui accorder le poids d'un témoignage écrit.",
    fixExample:
      "Ajoutez le texte de la citation à côté de la capture pour qu'il soit lisible par tous et par les moteurs de recherche",
    expectedEvidence: 'URL de la page, capture de l’image repérée dans la section de clients.',
    effort: 'faible',
  },

  /* -------------------------------- Autorité (18) --------------------------------- */
  {
    id: 'ao.logos',
    pillarId: 'autorite',
    points: 10,
    label: 'Logos clients',
    description:
      "Des logos clients identifiables (avec ou sans texte alternatif) sont affichés. Un logo cliquable vers une étude de cas ou un site client vaut plus qu'un logo posé seul.",
    fixExample:
      "Reliez chaque logo à une page qui raconte le client : son besoin, ce qui a changé, et un chiffre",
    expectedEvidence: 'URL de la page et extrait montrant les logos et leurs liens.',
    effort: 'moyen',
  },
  {
    id: 'ao.etudes-cas',
    pillarId: 'autorite',
    points: 2,
    label: 'Études de cas liées',
    description:
      'Des études de cas ou des mini-récits clients sont accessibles par un lien ou présentent des résultats mesurés (pourcentage, montant, durée).',
    fixExample:
      "Publiez trois études de cas d'une page : situation de départ, action, résultat chiffré (ex. « −38 % de tickets en 6 semaines »)",
    expectedEvidence: 'URL de la page et extrait contenant un résultat chiffré attribué à un client.',
    effort: 'eleve',
  },
  {
    id: 'ao.presse-certifications',
    pillarId: 'autorite',
    points: 3,
    label: 'Presse ou certifications vérifiables',
    description:
      "Les mentions presse, prix ou certifications (ISO 27001, SOC 2…) sont accompagnées d'un lien ou d'un badge qui permet de les vérifier.",
    fixExample:
      "Ajoutez un lien vers l'article de presse ou le certificat (ISO 27001, SOC 2) à côté de chaque mention",
    expectedEvidence: 'URL de la page et lien externe ou vers le certificat.',
    effort: 'moyen',
  },

  /* -------------------------- Fraîcheur et cohérence (18) ------------------------- */
  {
    id: 'fc.preuves-recentes',
    pillarId: 'fraicheur-coherence',
    points: 2,
    label: 'Preuves de moins de 12 mois',
    description:
      'Les preuves datées (témoignages, études de cas) ont moins de douze mois : la preuve sociale n’est pas figée à la création du site.',
    fixExample:
      "Relancez vos dix derniers clients pour obtenir une citation datée de cette année, et affichez la date de recueil",
    expectedEvidence: 'URL de la page et extrait de la citation avec sa date.',
    effort: 'moyen',
  },
  {
    id: 'fc.chiffres-coherents',
    pillarId: 'fraicheur-coherence',
    points: 9,
    label: 'Chiffres de preuve cohérents',
    description:
      "Les chiffres de preuve avancés (« 10 000 clients », « 4,9/5 sur G2 ») ne se contredisent pas d'une page à l'autre.",
    fixExample:
      "Tenez une liste des chiffres publics (clients, pays, satisfaction) et réutilisez les mêmes valeurs avec une date de mise à jour",
    expectedEvidence: 'Liste des chiffres détectés et pages où ils apparaissent.',
    effort: 'moyen',
  },
  {
    id: 'fc.liens-fonctionnels',
    pillarId: 'fraicheur-coherence',
    points: 5,
    label: 'Liens qui fonctionnent',
    description:
      'Les liens internes vérifiés (tarifs, clients, pages légales, contact) répondent correctement.',
    fixExample:
      "Corrigez ou retirez les liens internes qui renvoient une erreur, en priorité dans le pied de page et la navigation",
    expectedEvidence: 'Liste des liens testés avec leur code de réponse.',
    effort: 'faible',
  },

  /* ------------------------ Confiance et transparence (14) ------------------------ */
  {
    id: 'tr.provenance-preuves',
    pillarId: 'transparence',
    points: 4,
    label: 'Provenance des preuves expliquée',
    description:
      "Le site dit d'où viennent ses avis (clients, plateforme tierce, enquête) ou s'appuie sur un badge de plateforme reconnue. Une absence d'explication coûte peu de points.",
    fixExample:
      "Ajoutez une phrase qui dit d'où viennent les avis, par exemple « Avis recueillis auprès de clients après trois mois d'utilisation »",
    expectedEvidence: 'URL de la page et extrait du texte expliquant la provenance.',
    effort: 'faible',
  },
  {
    id: 'tr.confidentialite',
    pillarId: 'transparence',
    points: 2,
    label: 'Politique de confidentialité',
    description:
      'Une politique de confidentialité (Privacy Policy, Confidentialité) est accessible depuis le pied de page ou la navigation.',
    fixExample:
      "Ajoutez un lien « Confidentialité » ou « Privacy » dans le pied de page vers une page qui explique les données traitées",
    expectedEvidence: 'URL de la page de confidentialité et extrait du texte.',
    effort: 'faible',
  },
  {
    id: 'tr.identite-editeur',
    pillarId: 'transparence',
    points: 3,
    label: 'Identité de l’éditeur',
    description:
      "L'entreprise est identifiable : nom légal, adresse, pays ou numéro d'immatriculation, sur une page Mentions légales, Imprint, Legal, About ou dans le pied de page.",
    fixExample:
      "Affichez le nom légal de l'entreprise, son adresse ou son pays et, si applicable, son numéro d'immatriculation",
    expectedEvidence: 'URL de la page et extrait contenant l’identité de l’entreprise.',
    effort: 'faible',
  },
  {
    id: 'tr.contact-reel',
    pillarId: 'transparence',
    points: 2,
    label: 'Moyen de contact réel',
    description:
      "Un e-mail est affiché, ou un formulaire de contact permet réellement d'écrire (champ e-mail et message). Un simple lien vers un chatbot ne suffit pas.",
    fixExample:
      "Affichez une adresse e-mail sur votre domaine ou un formulaire de contact avec champ e-mail et message",
    expectedEvidence: 'URL de la page et extrait montrant l’e-mail ou le formulaire.',
    effort: 'faible',
  },
  {
    id: 'tr.conditions-remboursement',
    pillarId: 'transparence',
    points: 1,
    label: 'Conditions ou remboursement',
    description:
      "Quand l'offre est payante, les conditions (Terms, CGV) ou une politique de remboursement/annulation sont accessibles. Si aucune offre payante n'est détectée, le critère est non vérifiable et ne compte pas dans le potentiel récupérable.",
    fixExample:
      "Ajoutez un lien vers vos conditions ou votre politique de remboursement à côté du bouton d'abonnement",
    expectedEvidence: 'URL des conditions ou du remboursement, ou page tarifs sans offre payante.',
    effort: 'faible',
  },
  {
    id: 'tr.coherence-prix',
    pillarId: 'transparence',
    points: 2,
    label: 'Prix cohérents entre l’accueil et les tarifs',
    description:
      "Un prix annoncé sur l'accueil (« à partir de 19 €/mois ») correspond au prix affiché sur la page tarifs.",
    fixExample:
      "Alignez le prix affiché sur l'accueil avec le premier prix de la page tarifs, ou retirez le prix de l'accueil",
    expectedEvidence: 'Extraits du prix sur l’accueil et sur la page tarifs.',
    effort: 'moyen',
  },
] as const;

export const GRID_V2: GridVersion = {
  id: 'clairmark-grid-v2',
  version: GRID_VERSION,
  date: GRID_DATE,
  label: GRID_LABEL,
  pillars: [...PILLARS],
  criteria: [...CRITERIA],
};

export const CRITERIA_BY_ID: ReadonlyMap<string, GridCriterion> = new Map(
  CRITERIA.map((c) => [c.id, c]),
);

export const PILLAR_BY_ID: ReadonlyMap<string, Pillar> = new Map(
  PILLARS.map((p) => [p.id, p]),
);

export function criteriaOfPillar(pillarId: Pillar['id']): GridCriterion[] {
  return CRITERIA.filter((c) => c.pillarId === pillarId);
}
