import type { GridCriterion, GridVersion, Pillar } from './domain';

/**
 * Grille Clairmark v4 — datée du 24.12.2026.
 * Orientée sur ce qui compte pour juger un SaaS (et adaptée par type de site) :
 * clarté de la promesse et de l'offre, preuve sociale réelle (y compris avis
 * tiers vérifiés), crédibilité de l'éditeur, transparence, cookies et vie privée
 * à leur juste poids, sécurité et données, qualité mesurée du parcours.
 * Ce qui a été retiré de la v3 : pays d'implantation, mentions légales
 * substantielles, étapes numérotées du service, remboursement obligatoire,
 * garanties, page cookies dédiée obligatoire — des détails qui pénalisaient de
 * vrais bons SaaS sans dire grand-chose à un visiteur.
 *
 * 100 points de base sur 7 piliers. Chaque type de site (SaaS, e-commerce,
 * agence, local, générique) a son propre profil de poids de piliers (voir
 * SITE_TYPE_PROFILES) : le score final est normalisé sur les critères
 * réellement mesurés (un critère « non mesuré » sort du dénominateur au lieu
 * de compter 0).
 * La v3 (grid-v3.ts) et la v2 (grid.ts) restent inchangées dans le registre et
 * dans grid_versions pour relire les audits historiques.
 * Module pur : aucune dépendance réseau, DOM ou stockage.
 */

export const GRID_VERSION = 'v4' as const;
export const GRID_DATE = '2026-12-24' as const;
export const GRID_DATE_FR = '24.12.2026' as const;
export const GRID_LABEL = `Grille ${GRID_VERSION} · ${GRID_DATE_FR}` as const;
export const MAX_SCORE = 100;

export const PILLARS: readonly Pillar[] = [
  {
    id: 'clarte-offre',
    label: 'Promesse et offre',
    points: 18,
    summary: 'En quelques secondes, un visiteur comprend ce que le site vend, à qui, combien ça coûte et comment essayer.',
  },
  {
    id: 'preuve-sociale',
    label: 'Preuve sociale',
    points: 26,
    summary: 'Des avis tiers vérifiables ou des témoignages clients crédibles, avec une note et des résultats concrets.',
  },
  {
    id: 'credibilite-editeur',
    label: 'Crédibilité de l’éditeur',
    points: 14,
    summary: 'On sait qui édite le site, comment le joindre, et cette identité se retrouve sur des sources externes.',
  },
  {
    id: 'transparence-confiance',
    label: 'Transparence et confiance',
    points: 10,
    summary: 'Politique de confidentialité, conditions claires et provenance des avis expliquée.',
  },
  {
    id: 'cookies-vie-privee',
    label: 'Cookies et vie privée',
    points: 9,
    summary: 'Le consentement est respecté avant les traceurs et les cookies sont expliqués simplement.',
  },
  {
    id: 'securite-donnees',
    label: 'Sécurité et données',
    points: 11,
    summary: 'HTTPS, en-têtes de sécurité réels et informations concrètes sur la protection des données.',
  },
  {
    id: 'experience-service',
    label: 'Expérience et parcours',
    points: 12,
    summary: 'Le site est lisible sur mobile, une preuve est visible d’emblée et le parcours vers l’essai ou l’aide est clair.',
  },
] as const;

export const CRITERIA: readonly GridCriterion[] = [
  /* --------------------------- Promesse et offre (18) --------------------------- */
  {
    id: 'cl.promesse',
    pillarId: 'clarte-offre',
    points: 7,
    label: 'Promesse claire en page d’accueil',
    description:
      'Mesure : la page d’accueil rendue (même sur un site en JavaScript) affiche un titre principal lisible qui dit ce que le produit ou service fait, complété par une description ou des mots de l’offre (plateforme, logiciel, outil, service, produit, catégorie métier) et un appel à l’action principal.',
    fixExample:
      'Écrivez un titre qui dit ce que vous faites et pour qui, par exemple « Le logiciel de témoignages vidéo pour les équipes marketing », et ajoutez un bouton principal visible',
    expectedEvidence: 'URL de l’accueil, titre h1 rendu, description et appel à l’action extraits du DOM.',
    effort: 'faible',
  },
  {
    id: 'cl.tarifs',
    pillarId: 'clarte-offre',
    points: 6,
    label: 'Offre et tarifs lisibles',
    description:
      'Mesure : une page tarifs, pricing ou produit est accessible et affiche des prix réels (montants et devise) ou, à défaut, des plans clairement décrits. Un lien vers une page tarifs valide sans montant chiffré compte partiellement. Aucun prix n’est inventé.',
    fixExample:
      'Publiez une page tarifs avec au moins un prix affiché et sa périodicité, par exemple « 29 €/mois, essai gratuit 14 jours »',
    expectedEvidence: 'URL de la page tarifs et montants ou plans réellement affichés.',
    effort: 'faible',
  },
  {
    id: 'cl.essai-engagement',
    pillarId: 'clarte-offre',
    points: 5,
    label: 'Essai, démo ou engagement clair',
    description:
      'Mesure : le site propose un moyen simple de commencer (essai gratuit, plan gratuit, démo, « commencer », « réserver un appel ») ou annonce un engagement transparent (sans engagement, résiliable à tout moment, remboursement sous X jours, devis gratuit). Une mention trouvée sur n’importe quelle page analysée suffit.',
    fixExample:
      'Affichez clairement le moyen de commencer et la condition, par exemple « Essai gratuit 14 jours, sans carte bancaire, résiliable à tout moment »',
    expectedEvidence: 'URL de la page et extrait de l’offre d’essai, de démo ou de condition.',
    effort: 'faible',
  },

  /* ---------------------------- Preuve sociale (26) ---------------------------- */
  {
    id: 'ps.avis-tierce',
    pillarId: 'preuve-sociale',
    points: 8,
    label: 'Avis tiers vérifiables',
    description:
      'Mesure : une plateforme d’avis reconnue (Trustpilot, G2, Capterra, Product Hunt, Google, Reviews.io, Feefo, App Store, Google Play) est reliée depuis le site (lien ou widget) ou son profil est vérifié par la recherche en ligne (statut HTTP et identité contrôlés). La plateforme réellement trouvée est citée ; aucune n’est supposée.',
    fixExample:
      'Reliez votre page G2, Trustpilot ou Product Hunt depuis votre site, par exemple « Voir nos avis G2 » dans le pied de page ou à côté de la preuve sociale',
    expectedEvidence: 'URL de la page, lien ou widget vers la plateforme, ou profil tiers vérifié en ligne avec son statut HTTP.',
    effort: 'faible',
  },
  {
    id: 'ps.note-volume',
    pillarId: 'preuve-sociale',
    points: 6,
    label: 'Note moyenne et volume d’avis',
    description:
      'Mesure : une note chiffrée est affichée sur le site (x/5 ou x/10) ou relevée sur un profil tiers vérifié (Trustpilot, G2, Google…), idéalement avec un nombre d’avis. Une note sans volume compté partiellement ; aucun chiffre n’est déduit sans preuve.',
    fixExample:
      'Affichez la note réelle de votre plateforme d’avis avec sa source et son nombre d’avis, par exemple « 4,8/5 sur G2 · 320 avis »',
    expectedEvidence: 'URL de la page ou du profil tiers, note chiffrée et nombre d’avis extraits.',
    effort: 'faible',
  },
  {
    id: 'ps.temoignages',
    pillarId: 'preuve-sociale',
    points: 7,
    label: 'Témoignages clients attribués',
    description:
      'Mesure : des témoignages écrits sont visibles sur les pages analysées, avec le nom de la personne (et si possible sa fonction ou son entreprise). Des citations nominatives valent plus que des citations anonymes. Si aucun témoignage n’est lisible sur le site mais que des avis clients vérifiés existent sur une plateforme tierce, le critère reçoit une part du crédit : la preuve existe ailleurs de façon vérifiable.',
    fixExample:
      'Ajoutez trois témoignages courts avec nom, fonction et entreprise sous chaque citation, ou intégrez vos avis G2 / Trustpilot sur la page d’accueil',
    expectedEvidence: 'URL de la page et extrait de la citation avec son attribution, ou profil tiers vérifié.',
    effort: 'faible',
  },
  {
    id: 'ps.resultats-logos',
    pillarId: 'preuve-sociale',
    points: 5,
    label: 'Résultats chiffrés et logos clients',
    description:
      'Mesure : des études de cas ou citations attribuent un résultat mesuré à un client (pourcentage, montant, durée, multiplicateur), ou des logos clients identifiables sont affichés. Plusieurs résultats chiffrés valent le maximum ; des logos seuls comptent partiellement.',
    fixExample:
      'Publiez deux mini-études de cas avec un chiffre attribué, par exemple « −38 % de tickets en 6 semaines chez [client] », et affichez les logos de vos clients',
    expectedEvidence: 'URL de la page et extrait du résultat chiffré avec le client, ou section de logos.',
    effort: 'moyen',
  },

  /* ------------------------- Crédibilité de l’éditeur (14) ---------------------- */
  {
    id: 'ed.identite',
    pillarId: 'credibilite-editeur',
    points: 5,
    label: 'Identité de l’éditeur identifiable',
    description:
      'Mesure : le nom de l’éditeur et son statut ou sa forme (société avec forme juridique : SAS, SARL, Inc., LLC, Ltd, GmbH, Pte. Ltd., etc.) sont lisibles dans les pages légales, « À propos » ou le pied de page. Un nom seul, une page équipe ou un éditeur personne physique nommé comptent partiellement.',
    fixExample:
      'Indiquez le nom exact de l’éditeur et sa forme dans le pied de page et les mentions légales ou l’imprint, par exemple « Édité par Acme SAS »',
    expectedEvidence: 'URL de la page légale ou « À propos » et extrait montrant le nom et le statut de l’éditeur.',
    effort: 'faible',
  },
  {
    id: 'ed.contact',
    pillarId: 'credibilite-editeur',
    points: 4,
    label: 'Contact ou support réel',
    description:
      'Mesure : une adresse e-mail est affichée, ou un formulaire de contact contient un champ e-mail et un message, ou le site renvoie vers un centre d’aide / support / chat identifiable. Un simple lien mort ne compte pas.',
    fixExample:
      'Affichez une adresse e-mail de support ou un formulaire joignable, et un lien vers votre centre d’aide si vous en avez un',
    expectedEvidence: 'URL de la page et extrait de l’e-mail, des champs du formulaire ou du centre d’aide.',
    effort: 'faible',
  },
  {
    id: 'ed.presence',
    pillarId: 'credibilite-editeur',
    points: 5,
    label: 'Présence externe vérifiable',
    description:
      'Mesure : l’éditeur ou sa marque est retrouvé sur une source externe consultable (LinkedIn entreprise ou fondateur, presse, Crunchbase, annuaire professionnel) par la recherche en ligne, avec identité confirmée et statut HTTP, ou le site cite des certifications, prix ou mentions presse avec un lien vérifiable.',
    fixExample:
      'Créez ou reliez une page LinkedIn entreprise, ajoutez un lien vers vos mentions presse ou vos certifications (SOC 2, ISO 27001) pour qu’un visiteur puisse vérifier qui vous êtes',
    expectedEvidence: 'URL externe vérifiée (recherche en ligne datée, statut HTTP, identité) ou lien vers presse/certification.',
    effort: 'moyen',
  },

  /* ------------------------- Transparence et confiance (10) -------------------- */
  {
    id: 'tr.confidentialite',
    pillarId: 'transparence-confiance',
    points: 4,
    label: 'Politique de confidentialité accessible',
    description:
      'Mesure : une politique de confidentialité ou privacy policy est accessible depuis le site et contient un texte substantiel sur les données traitées. Une page très courte compte partiellement.',
    fixExample:
      'Publiez une politique de confidentialité accessible depuis le pied de page et décrivez les données traitées, leur durée et vos droits',
    expectedEvidence: 'URL de la page de confidentialité et extrait de son contenu.',
    effort: 'faible',
  },
  {
    id: 'tr.conditions',
    pillarId: 'transparence-confiance',
    points: 3,
    label: 'Conditions ou politique commerciale claire',
    description:
      'Mesure : quand le site vend quelque chose, les conditions (CGV, terms of service, conditions d’utilisation) ou une politique de remboursement / annulation / rétractation sont accessibles. Si aucune offre payante n’est détectée, le critère sort du dénominateur (« non mesuré »).',
    fixExample:
      'Ajoutez un lien vers vos conditions ou votre politique de remboursement à côté du bouton d’abonnement ou dans le pied de page',
    expectedEvidence: 'URL des conditions, du remboursement ou page tarifs sans offre payante.',
    effort: 'faible',
  },
  {
    id: 'tr.provenance',
    pillarId: 'transparence-confiance',
    points: 3,
    label: 'Provenance des avis expliquée',
    description:
      'Mesure : le site dit d’où viennent ses avis (clients, plateforme tierce, enquête) ou s’appuie sur une plateforme d’avis reconnue dont les avis sont vérifiables en ligne. Une plateforme reconnue sans phrase d’explication compte partiellement.',
    fixExample:
      'Ajoutez une phrase qui dit d’où viennent les avis, par exemple « Avis vérifiés collectés sur G2 après trois mois d’utilisation »',
    expectedEvidence: 'URL de la page et extrait expliquant la provenance, ou profil tiers vérifié.',
    effort: 'faible',
  },

  /* -------------------------- Cookies et vie privée (9) ------------------------ */
  {
    id: 'cp.cookies',
    pillarId: 'cookies-vie-privee',
    points: 4,
    label: 'Cookies expliqués (page, section ou bandeau)',
    description:
      'Mesure : une page cookies dédiée, une section cookies substantielle dans la politique de confidentialité ou un bandeau de consentement avec outil dédié (CMP) est présent, et les usages ou finalités des cookies sont listés (essentiels, mesure d’audience, publicité, préférences…). Une simple mention « nous utilisons des cookies » compte faiblement.',
    fixExample:
      'Ajoutez une page ou une section cookies qui liste les finalités (essentiels, mesure d’audience, marketing) et un bandeau de consentement si vous utilisez des traceurs',
    expectedEvidence: 'URL de la page ou de la section cookies, texte du bandeau ou script CMP détecté, finalités listées.',
    effort: 'faible',
  },
  {
    id: 'cp.consentement-traceurs',
    pillarId: 'cookies-vie-privee',
    points: 3,
    label: 'Consentement avant les traceurs non nécessaires',
    description:
      'Mesure : dans un navigateur neuf, sans aucun consentement enregistré, l’audit observe les requêtes réellement émises vers des traceurs tiers non nécessaires (Google Analytics, GTM, Meta Pixel, Hotjar, Clarity, LinkedIn, Bing, etc.). Aucune requête de ce type avant consentement : 3 points ; traceur chargé sans consentement : 0 point. En lecture HTML brut, sans exécution des scripts, le critère est non mesuré et sort du dénominateur.',
    fixExample:
      'Chargez les traceurs non nécessaires seulement après un clic « Accepter » dans un bandeau de consentement, ou retirez-les',
    expectedEvidence: 'Liste des requêtes de traceurs observées avant toute interaction, avec URL, ou mention d’absence de traceur.',
    effort: 'moyen',
  },
  {
    id: 'cp.sous-traitants',
    pillarId: 'cookies-vie-privee',
    points: 2,
    label: 'Sous-traitants cités',
    description:
      'Mesure : le site cite ses sous-traitants ou prestataires qui traitent des données (hébergeur, paiement, e-mail, mesure d’audience : Vercel, Supabase, AWS, Stripe, Google Analytics, Cloudflare…), dans une section dédiée ou la politique de confidentialité.',
    fixExample:
      'Ajoutez dans votre politique de confidentialité une liste des sous-traitants (hébergement, paiement, e-mail, mesure d’audience)',
    expectedEvidence: 'URL de la page et extrait citant les sous-traitants.',
    effort: 'faible',
  },

  /* ---------------------------- Sécurité et données (11) ----------------------- */
  {
    id: 'sd.https',
    pillarId: 'securite-donnees',
    points: 3,
    label: 'HTTPS partout',
    description:
      'Mesure : l’URL finale analysée est en HTTPS et aucun lien interne actif ne pointe vers HTTP en clair.',
    fixExample:
      'Redirigez tout le site en HTTPS et remplacez les liens internes qui pointent encore en HTTP',
    expectedEvidence: 'URL finale analysée et, s’il y a lieu, liste des liens internes en HTTP.',
    effort: 'faible',
  },
  {
    id: 'sd.en-tetes',
    pillarId: 'securite-donnees',
    points: 3,
    label: 'En-têtes de sécurité réels',
    description:
      'Mesure : les en-têtes HTTP réellement renvoyés par la page d’accueil sont lus : HSTS, CSP, X-Content-Type-Options: nosniff et frame-ancestors dans la CSP (X-Frame-Options n’est pas compté comme frame-ancestors). Les 3 points sont répartis proportionnellement aux protections présentes. Si les en-têtes n’ont pas pu être capturés, le critère est non mesuré.',
    fixExample:
      'Configurez sur l’hébergeur ou le serveur Strict-Transport-Security, Content-Security-Policy avec frame-ancestors, et X-Content-Type-Options: nosniff',
    expectedEvidence: 'URL de la page et valeur réelle de chaque en-tête HTTP présent ou absent.',
    effort: 'moyen',
  },
  {
    id: 'sd.donnees',
    pillarId: 'securite-donnees',
    points: 5,
    label: 'Protection des données annoncée',
    description:
      'Mesure : le site affirme explicitement des mesures de sécurité ou de protection des données : conformité RGPD/GDPR, chiffrement (TLS, AES…), localisation de l’hébergement, certification (ISO 27001, SOC 2, PCI-DSS) ou page sécurité / confiance dédiée. Ces mentions sont celles du site, non vérifiées par Clairmark ; aucune n’est supposée si elle n’est pas écrite.',
    fixExample:
      'Indiquez clairement vos mesures réelles : hébergement et pays, chiffrement des données, conformité RGPD et droits associés',
    expectedEvidence: 'URL de la page et extrait contenant la mention affichée par le site.',
    effort: 'faible',
  },

  /* -------------------------- Expérience et parcours (12) ---------------------- */
  {
    id: 'ex.lisibilite',
    pillarId: 'experience-service',
    points: 4,
    label: 'Lisibilité mobile mesurée',
    description:
      'Mesure réelle dans le navigateur en mobile 390×844 : balise viewport, absence de débordement horizontal, taille du texte principal, contraste suffisant et cibles tactiles assez grandes. Les points sont partiels si un seul aspect pose problème. En lecture HTML brut, le critère est non mesuré.',
    fixExample:
      'Corrigez le viewport, les débordements horizontaux et les textes ou boutons trop petits mesurés en mobile 390 px',
    expectedEvidence: 'Mesures réelles dans le navigateur (viewport, débordement, taille de police, contraste, cibles tactiles) et capture.',
    effort: 'faible',
  },
  {
    id: 'ex.parcours',
    pillarId: 'experience-service',
    points: 3,
    label: 'Parcours vers l’essai, la démo ou l’aide',
    description:
      'Mesure : l’accueil met en avant un appel à l’action vers l’essai, la démo, l’inscription, l’achat ou la prise de contact, et le site donne accès à une aide ou un complément utile (documentation, FAQ, aide, guide, blog, page produit ou « comment ça marche »). Un menu de navigation seul ne compte pas comme parcours.',
    fixExample:
      'Ajoutez un bouton principal clair (essai, démo, contact) et un lien vers la documentation, la FAQ ou l’aide depuis l’accueil',
    expectedEvidence: 'URL des pages et extraits des boutons d’action et des pages d’aide ou de documentation.',
    effort: 'faible',
  },
  {
    id: 'ex.premier-ecran',
    pillarId: 'experience-service',
    points: 3,
    label: 'Preuve visible au premier écran',
    description:
      'Mesure réelle dans le navigateur : une preuve sociale (témoignage, note, logos clients, section avis) est visible sans défiler au premier écran de l’accueil, en mobile ou en bureau. Sans navigateur, le critère est non mesuré.',
    fixExample:
      'Placez une citation courte, une note ou une rangée de logos clients sous le titre principal pour qu’elle soit visible sans défiler',
    expectedEvidence: 'Position réelle de la première preuve dans le premier écran et capture.',
    effort: 'faible',
  },
  {
    id: 'ex.liens',
    pillarId: 'experience-service',
    points: 2,
    label: 'Pages utiles accessibles',
    description:
      'Mesure : les liens internes prioritaires (tarifs, contact, confidentialité, à propos, documentation) vérifiés répondent correctement, et au moins deux pages utiles distinctes ont été lues. Un site vitrine d’une seule page peut obtenir les points si cette page est complète et sans lien cassé.',
    fixExample:
      'Corrigez ou retirez les liens internes qui renvoient une erreur, en priorité dans le pied de page et la navigation',
    expectedEvidence: 'Liste des liens testés avec leur code de réponse et pages analysées.',
    effort: 'faible',
  },
] as const;

export const GRID_V4: GridVersion = {
  id: 'clairmark-grid-v4',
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

/* ------------------------------- Types de site ------------------------------- */

export type SiteType = 'saas' | 'ecommerce' | 'agence' | 'local' | 'generic';

export const SITE_TYPES: readonly SiteType[] = ['saas', 'ecommerce', 'agence', 'local', 'generic'];

export const SITE_TYPE_LABELS: Record<SiteType, string> = {
  saas: 'SaaS / logiciel en ligne',
  ecommerce: 'E-commerce / boutique',
  agence: 'Agence / prestataire',
  local: 'Activité locale',
  generic: 'Site générique',
};

/**
 * Poids des piliers par type de site (multiplicateurs). Un site SaaS n'est pas
 * jugé comme une boutique ou un site local : un site local pèse plus sur la
 * preuve sociale et la crédibilité de l'éditeur, moins sur la sécurité et les
 * cookies ; une boutique pèse plus sur la transparence commerciale ; une agence
 * sur la preuve de résultats. Le score final est normalisé sur ces poids.
 */
export interface SiteTypeProfile {
  id: SiteType;
  label: string;
  /** Multiplicateur appliqué à chaque pilier (1 = poids de base de la grille). */
  weights: Record<string, number>;
  summary: string;
}

export const SITE_TYPE_PROFILES: Record<SiteType, SiteTypeProfile> = {
  generic: {
    id: 'generic',
    label: SITE_TYPE_LABELS.generic,
    weights: {
      'clarte-offre': 1,
      'preuve-sociale': 1,
      'credibilite-editeur': 1,
      'transparence-confiance': 1,
      'cookies-vie-privee': 1,
      'securite-donnees': 1,
      'experience-service': 1,
    },
    summary: 'Poids de base de la grille, sans ajustement.',
  },
  saas: {
    id: 'saas',
    label: SITE_TYPE_LABELS.saas,
    weights: {
      'clarte-offre': 1,
      'preuve-sociale': 1,
      'credibilite-editeur': 1,
      'transparence-confiance': 1,
      'cookies-vie-privee': 1,
      'securite-donnees': 1,
      'experience-service': 1,
    },
    summary: 'Poids de base : la grille est pensée d’abord pour un SaaS.',
  },
  ecommerce: {
    id: 'ecommerce',
    label: SITE_TYPE_LABELS.ecommerce,
    weights: {
      'clarte-offre': 0.9,
      'preuve-sociale': 1.1,
      'credibilite-editeur': 0.9,
      'transparence-confiance': 1.2,
      'cookies-vie-privee': 1,
      'securite-donnees': 1,
      'experience-service': 1,
    },
    summary: 'La preuve clients et la transparence commerciale (conditions, remboursement) pèsent davantage.',
  },
  agence: {
    id: 'agence',
    label: SITE_TYPE_LABELS.agence,
    weights: {
      'clarte-offre': 0.9,
      'preuve-sociale': 1.3,
      'credibilite-editeur': 1,
      'transparence-confiance': 0.8,
      'cookies-vie-privee': 0.8,
      'securite-donnees': 0.8,
      'experience-service': 0.9,
    },
    summary: 'La preuve de résultats, les études de cas et les témoignages pèsent plus lourd.',
  },
  local: {
    id: 'local',
    label: SITE_TYPE_LABELS.local,
    weights: {
      'clarte-offre': 1,
      'preuve-sociale': 1.2,
      'credibilite-editeur': 1.2,
      'transparence-confiance': 0.9,
      'cookies-vie-privee': 0.7,
      'securite-donnees': 0.7,
      'experience-service': 1,
    },
    summary: 'Les avis clients, l’identité et le contact de l’établissement priment sur les critères techniques.',
  },
};

export function isSiteType(value: unknown): value is SiteType {
  return typeof value === 'string' && (SITE_TYPES as readonly string[]).includes(value);
}

export function profileFor(siteType: SiteType | undefined): SiteTypeProfile {
  return SITE_TYPE_PROFILES[siteType ?? 'generic'] ?? SITE_TYPE_PROFILES.generic;
}
