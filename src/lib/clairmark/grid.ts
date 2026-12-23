import type { GridCriterion, GridVersion, Pillar } from './domain';

/**
 * Grille Clairmark v1 — datée du 22.12.2026.
 * Cinq piliers de 20 points = 100 points. Aucun critère n'est bloquant.
 * Module pur : aucune dépendance réseau, DOM ou stockage.
 */

export const GRID_VERSION = 'v1' as const;
export const GRID_DATE = '2026-12-22' as const;
export const GRID_DATE_FR = '22.12.2026' as const;
export const GRID_LABEL = `Grille ${GRID_VERSION} · ${GRID_DATE_FR}` as const;
export const MAX_SCORE = 100;

export const PILLARS: readonly Pillar[] = [
  {
    id: 'preuve-visible',
    label: 'Preuve visible',
    points: 20,
    summary: 'Un visiteur voit une preuve crédible sans chercher, y compris sur mobile.',
  },
  {
    id: 'authenticite',
    label: 'Authenticité',
    points: 20,
    summary: 'Chaque témoignage est attribuable à une personne réelle et vérifiable.',
  },
  {
    id: 'autorite',
    label: 'Autorité',
    points: 20,
    summary: 'Les logos, cas clients et mentions externes sont reliés à des faits.',
  },
  {
    id: 'transparence',
    label: 'Transparence',
    points: 20,
    summary: "L'entreprise s'identifie, s'explique et dit comment elle contrôle ses avis.",
  },
  {
    id: 'fraicheur-coherence',
    label: 'Fraîcheur et cohérence',
    points: 20,
    summary: 'Les preuves sont récentes, les chiffres concordent et les liens fonctionnent.',
  },
] as const;

export const CRITERIA: readonly GridCriterion[] = [
  /* ------------------------------ Preuve visible ------------------------------ */
  {
    id: 'pv.preuve-premier-ecran',
    pillarId: 'preuve-visible',
    points: 6,
    label: 'Preuve avant le premier défilement',
    description:
      "Une preuve sociale (témoignage, note chiffrée, logos clients) apparaît dans le haut de la page d'accueil, avant que le visiteur ait besoin de faire défiler.",
    fixExample:
      'Placez une citation courte avec prénom, fonction et entreprise juste sous le titre principal, ou une note « 4,8/5 · 120 avis » à côté du bouton principal.',
    expectedEvidence:
      "Extrait de la page d'accueil situé dans la première partie du contenu (témoignage, note, section logos).",
    effort: 'faible',
  },
  {
    id: 'pv.temoignages-pres-cta',
    pillarId: 'preuve-visible',
    points: 5,
    label: 'Témoignages près des appels à l’action',
    description:
      'Un témoignage ou une note est placé à côté d’un bouton d’action (essai, démo, inscription), au moment où le visiteur hésite.',
    fixExample:
      'Ajoutez sous le bouton « Demander une démo » une citation de 20 mots avec le résultat obtenu par le client.',
    expectedEvidence: 'URL de la page et extrait du témoignage proche du bouton d’action.',
    effort: 'faible',
  },
  {
    id: 'pv.formats-variés',
    pillarId: 'preuve-visible',
    points: 4,
    label: 'Formats variés',
    description:
      'La preuve prend plusieurs formes : citation écrite, vidéo, logos clients, note chiffrée, étude de cas ou capture de message.',
    fixExample:
      'Ajoutez un format que vous n’utilisez pas encore : une vidéo de 30 secondes ou une note agrégée à côté de vos citations.',
    expectedEvidence: 'Liste des formats de preuve détectés sur le site.',
    effort: 'moyen',
  },
  {
    id: 'pv.lisibilite-mobile',
    pillarId: 'preuve-visible',
    points: 5,
    label: 'Lisibilité mobile',
    description:
      'Le site s’adapte au mobile (balise viewport), les témoignages restent courts et lisibles, et aucune preuve n’est masquée.',
    fixExample:
      'Raccourcissez les citations à 220 caractères environ et gardez la balise viewport « width=device-width, initial-scale=1 ».',
    expectedEvidence: 'URL de la page et extrait du code (balise viewport, longueur des citations).',
    effort: 'faible',
  },

  /* ------------------------------ Authenticité ------------------------------- */
  {
    id: 'au.nom-fonction',
    pillarId: 'authenticite',
    points: 6,
    label: 'Nom et fonction',
    description:
      'Les témoignages citent une personne identifiée : nom et fonction (ou entreprise). Les citations anonymes ne rassurent pas.',
    fixExample:
      'Demandez à vos clients l’autorisation d’afficher « Prénom Nom, fonction, entreprise » avec chaque citation.',
    expectedEvidence: 'URL de la page, extrait de la citation avec son attribution.',
    effort: 'faible',
  },
  {
    id: 'au.photo-video',
    pillarId: 'authenticite',
    points: 4,
    label: 'Photo ou vidéo',
    description:
      'Au moins un témoignage est accompagné d’une photo de la personne ou d’une vidéo.',
    fixExample:
      'Ajoutez une photo portrait (ou une vidéo courte) au témoignage mis en avant sur la page d’accueil.',
    expectedEvidence: 'URL de la page et extrait du code montrant l’image ou la vidéo du témoignage.',
    effort: 'moyen',
  },
  {
    id: 'au.lien-verifiable',
    pillarId: 'authenticite',
    points: 6,
    label: 'Lien vérifiable',
    description:
      'Un témoignage renvoie vers un profil ou une source consultable (LinkedIn, site de l’entreprise, avis tiers).',
    fixExample:
      'Ajoutez un lien vers le profil LinkedIn du client ou vers sa page d’avis public à côté de la citation.',
    expectedEvidence: 'URL externe associée au témoignage ou à la section d’avis.',
    effort: 'faible',
  },
  {
    id: 'au.date',
    pillarId: 'authenticite',
    points: 4,
    label: 'Date des témoignages',
    description:
      'Les témoignages sont datés (mois et année au minimum), pour que le visiteur juge de leur actualité.',
    fixExample:
      'Affichez la date de recueil à côté de chaque citation, par exemple « Recueilli en octobre 2026 ».',
    expectedEvidence: 'URL de la page et extrait de la citation avec sa date.',
    effort: 'faible',
  },

  /* -------------------------------- Autorité --------------------------------- */
  {
    id: 'ao.logos-reliés-preuve',
    pillarId: 'autorite',
    points: 6,
    label: 'Logos reliés à une preuve',
    description:
      'Les logos clients sont cliquables vers une étude de cas ou accompagnés d’un résultat, plutôt que posés seuls.',
    fixExample:
      'Reliez chaque logo à une page qui raconte le client : son besoin, ce qui a changé, et un chiffre.',
    expectedEvidence: 'URL de la page et extrait du code montrant les logos et leurs liens.',
    effort: 'moyen',
  },
  {
    id: 'ao.etudes-cas-chiffrees',
    pillarId: 'autorite',
    points: 8,
    label: 'Études de cas chiffrées',
    description:
      'Des études de cas ou des mini-récits clients présentent des résultats mesurés (pourcentage, montant, durée).',
    fixExample:
      'Publiez trois études de cas d’une page : situation de départ, action, résultat chiffré (ex. « −38 % de tickets en 6 semaines »).',
    expectedEvidence: 'URL de la page et extrait contenant un résultat chiffré attribué à un client.',
    effort: 'eleve',
  },
  {
    id: 'ao.presse-certifications',
    pillarId: 'autorite',
    points: 6,
    label: 'Presse ou certifications vérifiables',
    description:
      'Les mentions presse, prix ou certifications sont accompagnés d’un lien qui permet de les vérifier.',
    fixExample:
      'Ajoutez un lien vers l’article de presse ou le certificat (ISO 27001, SOC 2) à côté de chaque mention.',
    expectedEvidence: 'URL de la page et lien externe ou vers le certificat.',
    effort: 'moyen',
  },

  /* ------------------------------ Transparence ------------------------------- */
  {
    id: 'tr.mentions-cgv',
    pillarId: 'transparence',
    points: 6,
    label: 'Mentions légales et CGV',
    description:
      'Les mentions légales identifient l’entreprise (forme juridique, immatriculation, adresse, responsable) et les conditions générales sont accessibles.',
    fixExample:
      'Complétez la page mentions légales avec la forme juridique, le SIREN/RCS, l’adresse et le directeur de publication, et ajoutez un lien vers les CGV.',
    expectedEvidence: 'URL de la page légale et extrait contenant les identifiants de l’entreprise.',
    effort: 'faible',
  },
  {
    id: 'tr.confidentialite',
    pillarId: 'transparence',
    points: 4,
    label: 'Politique de confidentialité',
    description:
      'Une politique de confidentialité est accessible et explique le traitement des données personnelles.',
    fixExample:
      'Publiez une page « Confidentialité » qui précise les données collectées, leur finalité, la durée de conservation et comment exercer vos droits.',
    expectedEvidence: 'URL de la page de confidentialité et extrait du texte.',
    effort: 'faible',
  },
  {
    id: 'tr.methode-controle-avis',
    pillarId: 'transparence',
    points: 6,
    label: 'Méthode de contrôle des avis',
    description:
      'Le site explique comment les avis et témoignages sont recueillis et contrôlés (pas de faux avis, pas de sélection cachée).',
    fixExample:
      'Ajoutez une phrase ou un encadré « Notre méthode » : d’où viennent les avis, comment ils sont vérifiés, comment ils sont modérés.',
    expectedEvidence: 'URL de la page et extrait du texte décrivant la méthode.',
    effort: 'faible',
  },
  {
    id: 'tr.contact-identifiable',
    pillarId: 'transparence',
    points: 4,
    label: 'Contact identifiable',
    description:
      'Un moyen de contact direct et une identité sont visibles : e-mail, téléphone ou adresse, en plus d’un éventuel formulaire.',
    fixExample:
      'Affichez une adresse e-mail sur votre domaine et un numéro ou une adresse postale dans le pied de page ou sur la page contact.',
    expectedEvidence: 'URL de la page et extrait montrant l’e-mail, le téléphone ou l’adresse.',
    effort: 'faible',
  },

  /* -------------------------- Fraîcheur et cohérence ------------------------- */
  {
    id: 'fc.preuves-recentes',
    pillarId: 'fraicheur-coherence',
    points: 8,
    label: 'Preuves de moins de 12 mois',
    description:
      'Les preuves datées (témoignages, études de cas) ont moins de douze mois, ou sont actualisées régulièrement.',
    fixExample:
      'Relancez vos dix derniers clients pour obtenir une citation datée de cette année, et affichez la date de recueil.',
    expectedEvidence: 'URL de la page et extrait de la citation avec sa date.',
    effort: 'moyen',
  },
  {
    id: 'fc.chiffres-coherents',
    pillarId: 'fraicheur-coherence',
    points: 7,
    label: 'Chiffres cohérents entre pages',
    description:
      'Les chiffres avancés (nombre de clients, pourcentages, notes) ne se contredisent pas d’une page à l’autre.',
    fixExample:
      'Tenez une liste des chiffres publics (clients, pays, satisfaction) et réutilisez les mêmes valeurs avec une date de mise à jour.',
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
      'Corrigez ou retirez les liens internes qui renvoient une erreur, en priorité dans le pied de page et la navigation.',
    expectedEvidence: 'Liste des liens testés avec leur code de réponse.',
    effort: 'faible',
  },
] as const;

export const GRID_V1: GridVersion = {
  id: 'clairmark-grid-v1',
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
