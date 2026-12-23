import type { GridCriterion, GridVersion, Pillar } from './domain';

/**
 * Grille Clairmark v3 — datée du 23.12.2026.
 * Orientée confiance et qualité : la mise en page passe au second plan (2 points
 * sur 100, deux critères légers). Les 98 autres points mesurent la crédibilité
 * de l'éditeur, les témoignages et avis, la qualité du service, les cookies et
 * la vie privée, et la sécurité et les données.
 * La grille v2 reste dans grid.ts et dans grid_versions : elle n'est pas modifiée.
 * Aucun critère n'est bloquant. 100 points répartis sur 6 piliers :
 *   - Crédibilité de l'éditeur 22, Témoignages et avis 24, Qualité du service 22,
 *     Cookies et vie privée 14, Sécurité et données 16, Mise en page (secondaire) 2.
 * Module pur : aucune dépendance réseau, DOM ou stockage.
 */

export const GRID_VERSION = 'v3' as const;
export const GRID_DATE = '2026-12-23' as const;
export const GRID_DATE_FR = '23.12.2026' as const;
export const GRID_LABEL = `Grille ${GRID_VERSION} · ${GRID_DATE_FR}` as const;
export const MAX_SCORE = 100;

export const PILLARS: readonly Pillar[] = [
  {
    id: 'credibilite-editeur',
    label: 'Crédibilité de l’éditeur',
    points: 22,
    summary: 'Un acheteur sait qui édite le site, où, comment écrire, et ce qui est réellement vendu.',
  },
  {
    id: 'avis-temoignages',
    label: 'Témoignages et avis',
    points: 24,
    summary: 'Les avis sont nombreux, attribués à des personnes, enrichis, datés et rattachés à une source identifiable.',
  },
  {
    id: 'qualite-service',
    label: 'Qualité du service',
    points: 22,
    summary: 'Le site montre des résultats, une note réelle, des étapes claires, un remboursement ou une garantie.',
  },
  {
    id: 'cookies-vie-privee',
    label: 'Cookies et vie privée',
    points: 14,
    summary: 'Les cookies, leurs finalités, le consentement avant les traceurs et les sous-traitants sont expliqués.',
  },
  {
    id: 'securite-donnees',
    label: 'Sécurité et données',
    points: 16,
    summary: 'HTTPS, en-têtes de sécurité réels, formulaires sécurisés et mentions de conformité affichées par le site.',
  },
  {
    id: 'mise-en-page',
    label: 'Mise en page (secondaire)',
    points: 2,
    summary: 'Deux vérifications légères seulement : lisibilité mobile et preuve visible au premier écran.',
  },
] as const;

export const CRITERIA: readonly GridCriterion[] = [
  /* ------------------------- Crédibilité de l'éditeur (22) ------------------------ */
  {
    id: 'ed.identite-statut',
    pillarId: 'credibilite-editeur',
    points: 6,
    label: 'Nom et statut de l’éditeur identifiables',
    description:
      'Mesure : le nom de l’éditeur et son statut (société avec forme juridique, auto-entrepreneur, entrepreneur individuel, particulier, association, etc.) sont lisibles dans les mentions légales, une page « À propos » ou le pied de page, avec si applicable un numéro d’immatriculation.',
    fixExample:
      'Affichez le nom exact de l’éditeur et son statut dans les mentions légales et le pied de page, par exemple « Clairmark, service édité par [nom], [statut] »',
    expectedEvidence: 'URL de la page légale ou « À propos » et extrait montrant le nom et le statut de l’éditeur.',
    effort: 'faible',
  },
  {
    id: 'ed.pays',
    pillarId: 'credibilite-editeur',
    points: 3,
    label: 'Pays d’établissement indiqué',
    description:
      'Mesure : le pays où l’éditeur est établi est écrit explicitement (par exemple « édité en France », « basé aux États-Unis », une adresse avec pays) dans une page légale, « À propos » ou le pied de page. Le pays n’est jamais déduit de l’extension du domaine.',
    fixExample: 'Écrivez le pays d’établissement dans les mentions légales et le pied de page, par exemple « Édité en France »',
    expectedEvidence: 'URL de la page et extrait contenant le pays explicitement nommé.',
    effort: 'faible',
  },
  {
    id: 'ed.contact-reel',
    pillarId: 'credibilite-editeur',
    points: 4,
    label: 'Moyen de contact réel',
    description:
      'Mesure : une adresse e-mail est affichée sur le site, ou un formulaire de contact contient un champ e-mail et un message. Un simple lien vers un chatbot ou une page sans coordonnées ne compte pas.',
    fixExample:
      'Affichez une adresse e-mail de contact ou un formulaire avec champ e-mail et message, et vérifiez qu’il répond',
    expectedEvidence: 'URL de la page et extrait montrant l’e-mail affiché ou les champs du formulaire.',
    effort: 'faible',
  },
  {
    id: 'ed.mentions-legales',
    pillarId: 'credibilite-editeur',
    points: 4,
    label: 'Mentions légales accessibles et substantielles',
    description:
      'Mesure : une page de mentions légales, d’impressum ou d’informations légales est accessible depuis le site et contient l’identité de l’éditeur ainsi que des coordonnées. Un lien seul vers une page vide ne suffit pas.',
    fixExample:
      'Publiez une page « Mentions légales » accessible depuis le pied de page avec nom, statut, adresse ou pays et contact',
    expectedEvidence: 'URL de la page de mentions légales et extrait de son contenu.',
    effort: 'faible',
  },
  {
    id: 'ed.coherence-promesse-offre',
    pillarId: 'credibilite-editeur',
    points: 5,
    label: 'Promesse cohérente avec ce qui est vendu',
    description:
      'Mesure : la page d’accueil annonce clairement ce que le site vend (catégorie de produit ou de service, offre ou tarif) et cette promesse correspond à une page tarifs ou produit accessible. Si un prix figure sur l’accueil et sur la page tarifs, les deux montants sont comparés.',
    fixExample:
      'Écrivez en une phrase ce que vous vendez et à qui, reliez-la à une page tarifs ou produit, et alignez les prix entre les deux pages',
    expectedEvidence: 'Extrait de l’accueil décrivant l’offre et URL de la page tarifs ou produit (ou les deux prix comparés).',
    effort: 'moyen',
  },

  /* --------------------------- Témoignages et avis (24) -------------------------- */
  {
    id: 'av.volume',
    pillarId: 'avis-temoignages',
    points: 6,
    label: 'Nombre d’avis ou de témoignages trouvés',
    description:
      'Mesure : le nombre de témoignages écrits distincts détectés sur les pages analysées et, s’il est affiché, le nombre d’avis d’une note agrégée (par exemple « 120 avis »). Les citations identiques répétées sur plusieurs pages ne sont comptées qu’une fois.',
    fixExample:
      'Affichez au moins cinq témoignages clients distincts sur une page dédiée, ou une note agrégée avec son nombre d’avis',
    expectedEvidence: 'URL des pages et extraits des témoignages ou de la mention du nombre d’avis.',
    effort: 'moyen',
  },
  {
    id: 'av.nominatifs',
    pillarId: 'avis-temoignages',
    points: 6,
    label: 'Témoignages nominatifs',
    description:
      'Mesure : combien de témoignages citent une personne identifiée, avec un nom et une fonction ou une entreprise. Une citation sans nom ou un logo seul ne compte pas.',
    fixExample:
      'Ajoutez le nom, la fonction et l’entreprise sous chaque témoignage, avec au moins trois témoignages nominatifs visibles',
    expectedEvidence: 'URL de la page et extrait de la citation avec son attribution complète.',
    effort: 'faible',
  },
  {
    id: 'av.preuves-riches',
    pillarId: 'avis-temoignages',
    points: 4,
    label: 'Avis enrichis : photo, vidéo ou lien vérifiable',
    description:
      'Mesure : présence réelle d’une photo de l’auteur, d’une vidéo ou d’un lecteur vidéo dans une preuve, et de liens vérifiables (profil public, page d’avis tierce) associés aux témoignages ou embarqués.',
    fixExample:
      'Ajoutez une photo ou une vidéo courte au témoignage mis en avant et un lien vers une source consultable (LinkedIn, Trustpilot, G2…)',
    expectedEvidence: 'URL de la page, extrait ou balise montrant l’image, la vidéo ou le lien de la preuve.',
    effort: 'moyen',
  },
  {
    id: 'av.dates',
    pillarId: 'avis-temoignages',
    points: 3,
    label: 'Témoignages datés',
    description:
      'Mesure : combien de témoignages ou d’avis comportent une date lisible (mois et année au minimum, ou balise time). Une date n’est jamais supposée à partir de l’ordre de la page.',
    fixExample:
      'Affichez la date de recueil à côté de chaque témoignage, par exemple « Recueilli en octobre 2026 »',
    expectedEvidence: 'URL de la page et extrait du témoignage avec sa date.',
    effort: 'faible',
  },
  {
    id: 'av.source-tierce',
    pillarId: 'avis-temoignages',
    points: 5,
    label: 'Source des avis identifiable',
    description:
      'Mesure : les avis proviennent d’une source tierce identifiable (widget ou lien vers Trustpilot, G2, Product Hunt, Google, Capterra, etc.) ou, à défaut, sont publiés par le site lui-même. La source réellement détectée est citée ; aucune plateforme n’est supposée.',
    fixExample:
      'Intégrez un widget ou un lien vers votre page Trustpilot, G2, Product Hunt ou Google, avec le nom de la plateforme visible',
    expectedEvidence: 'URL de la page, balise iframe/script ou lien vers la plateforme, avec le nom de la source.',
    effort: 'moyen',
  },

  /* ---------------------------- Qualité du service (22) -------------------------- */
  {
    id: 'qs.preuves-resultats',
    pillarId: 'qualite-service',
    points: 6,
    label: 'Preuves de résultats',
    description:
      'Mesure : des études de cas ou des mini-récits clients présentent un résultat chiffré attribué à un client (pourcentage, montant, durée, multiplicateur). Un chiffre décoratif sans client associé ne compte pas.',
    fixExample:
      'Publiez des études de cas courtes avec un résultat chiffré et attribué, par exemple « −38 % de tickets en 6 semaines chez [client] »',
    expectedEvidence: 'URL de la page et extrait contenant le résultat chiffré et le client associé.',
    effort: 'eleve',
  },
  {
    id: 'qs.note-moyenne',
    pillarId: 'qualite-service',
    points: 4,
    label: 'Note moyenne affichée',
    description:
      'Mesure : une note moyenne réelle est affichée avec un dénominateur (par exemple 4,8/5 ou 4,6/5 sur Trustpilot, G2 ou Google). Si aucune note n’est affichée, le critère est absent : aucune note n’est inventée.',
    fixExample:
      'Affichez la note moyenne réelle de votre plateforme d’avis avec son dénominateur et sa source, par exemple « 4,8/5 sur Trustpilot »',
    expectedEvidence: 'URL de la page et extrait de la note affichée avec son dénominateur.',
    effort: 'faible',
  },
  {
    id: 'qs.etapes-service',
    pillarId: 'qualite-service',
    points: 5,
    label: 'Étapes du service décrites',
    description:
      'Mesure : le site décrit comment se passe le service en plusieurs étapes ordonnées (liste numérotée, section « Comment ça marche », « Étape 1, 2, 3 »). Un menu de navigation n’est jamais compté comme des étapes.',
    fixExample:
      'Ajoutez une section « Comment ça marche » en trois étapes concrètes, de la commande à la livraison ou au résultat',
    expectedEvidence: 'URL de la page et extrait des étapes numérotées ou de la section « Comment ça marche ».',
    effort: 'moyen',
  },
  {
    id: 'qs.remboursement-annulation',
    pillarId: 'qualite-service',
    points: 4,
    label: 'Remboursement ou annulation',
    description:
      'Mesure : une politique de remboursement, de satisfaction ou d’annulation est accessible (page dédiée, section des conditions ou FAQ). Si aucune offre payante n’est détectée sur le site, ce critère est non mesuré et ne compte pas dans le potentiel récupérable.',
    fixExample:
      'Publiez une politique claire de remboursement ou d’annulation, par exemple « satisfait ou remboursé sous 14 jours, résiliable à tout moment »',
    expectedEvidence: 'URL de la page ou de la section et extrait de la politique de remboursement ou d’annulation.',
    effort: 'faible',
  },
  {
    id: 'qs.garanties',
    pillarId: 'qualite-service',
    points: 3,
    label: 'Garanties affichées',
    description:
      'Mesure : le site affiche une garantie explicite (satisfaction, remboursement, délai, disponibilité, sécurité, support) avec une durée ou une condition vérifiable. Une mention vague sans engagement ne compte pas.',
    fixExample:
      'Affichez une garantie concrète avec sa durée ou son niveau, par exemple « disponibilité 99,9 % » ou « garantie 30 jours »',
    expectedEvidence: 'URL de la page et extrait de la garantie avec sa durée ou sa condition.',
    effort: 'moyen',
  },

  /* -------------------------- Cookies et vie privée (14) ------------------------- */
  {
    id: 'cp.politique-confidentialite',
    pillarId: 'cookies-vie-privee',
    points: 3,
    label: 'Politique de confidentialité accessible',
    description:
      'Mesure : une politique de confidentialité est accessible depuis le pied de page ou la navigation et contient un texte substantiel sur les données traitées.',
    fixExample:
      'Publiez une politique de confidentialité accessible depuis le pied de page et décrivez les données traitées et vos droits',
    expectedEvidence: 'URL de la page de confidentialité et extrait de son contenu.',
    effort: 'faible',
  },
  {
    id: 'cp.cookies-page-bandeau',
    pillarId: 'cookies-vie-privee',
    points: 3,
    label: 'Page ou bandeau cookies présent',
    description:
      'Mesure : une page ou une section dédiée aux cookies, ou un bandeau de consentement, est présente sur le site. Le nom exact du support détecté est cité.',
    fixExample:
      'Ajoutez une page « Cookies » ou un bandeau de consentement qui explique les cookies utilisés',
    expectedEvidence: 'URL de la page cookies ou extrait de la balise/texte du bandeau détecté.',
    effort: 'faible',
  },
  {
    id: 'cp.finalites',
    pillarId: 'cookies-vie-privee',
    points: 3,
    label: 'Finalités des cookies listées',
    description:
      'Mesure : le site explique à quoi servent les cookies en listant explicitement des finalités (fonctionnement, mesure d’audience, publicité, préférences, etc.). Une simple mention « nous utilisons des cookies » ne suffit pas.',
    fixExample:
      'Listez les finalités des cookies par catégorie, par exemple « cookies essentiels, mesure d’audience, publicité »',
    expectedEvidence: 'URL de la page cookies et extrait listant les finalités.',
    effort: 'faible',
  },
  {
    id: 'cp.consentement-traceurs',
    pillarId: 'cookies-vie-privee',
    points: 3,
    label: 'Consentement avant les traceurs non nécessaires',
    description:
      'Mesure : dans un navigateur neuf, sans aucun consentement enregistré, l’audit observe les requêtes réellement émises vers des traceurs tiers non nécessaires (Google Analytics, GTM, Meta Pixel, Hotjar, Clarity, LinkedIn, Bing, etc.). Aucune requête de ce type ne part avant consentement : 3 points. Si des traceurs partent sans consentement : 0 point. En lecture HTML brut, sans exécution des scripts, le critère est non mesuré.',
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
      'Mesure : le site cite ses sous-traitants ou prestataires qui traitent des données (par exemple Google Analytics, Stripe, Vercel, Supabase, OVH, AWS, Cloudflare, Brevo, Mailchimp), dans une section dédiée ou la politique de confidentialité.',
    fixExample:
      'Ajoutez dans votre politique de confidentialité une liste des sous-traitants (hébergeur, paiement, e-mail, mesure d’audience)',
    expectedEvidence: 'URL de la page et extrait citant les sous-traitants.',
    effort: 'faible',
  },

  /* ---------------------------- Sécurité et données (16) ------------------------- */
  {
    id: 'sd.https-partout',
    pillarId: 'securite-donnees',
    points: 4,
    label: 'HTTPS partout',
    description:
      'Mesure : l’URL finale analysée est en HTTPS et aucun lien interne actif ne pointe vers HTTP en clair.',
    fixExample:
      'Redirigez tout le site en HTTPS et remplacez les liens internes qui pointent encore en HTTP',
    expectedEvidence: 'URL finale analysée et, s’il y a lieu, liste des liens internes en HTTP.',
    effort: 'faible',
  },
  {
    id: 'sd.en-tetes-securite',
    pillarId: 'securite-donnees',
    points: 6,
    label: 'En-têtes de sécurité réels',
    description:
      'Mesure : les en-têtes HTTP réellement renvoyés par la page d’accueil sont lus. Quatre protections sont vérifiées séparément : HSTS (Strict-Transport-Security, 2 points), CSP (Content-Security-Policy, 2 points), X-Content-Type-Options (1 point) et frame-ancestors dans la CSP (1 point). X-Frame-Options n’est pas compté comme frame-ancestors. Si les en-têtes n’ont pas pu être capturés, le critère est non mesuré.',
    fixExample:
      'Configurez sur l’hébergeur ou le serveur les en-têtes Strict-Transport-Security, Content-Security-Policy avec frame-ancestors, et X-Content-Type-Options: nosniff',
    expectedEvidence: 'URL de la page et valeur réelle de chaque en-tête HTTP présent ou absent.',
    effort: 'moyen',
  },
  {
    id: 'sd.formulaires-https',
    pillarId: 'securite-donnees',
    points: 2,
    label: 'Formulaires en HTTPS',
    description:
      'Mesure : chaque formulaire détecté sur les pages analysées envoie vers une URL en HTTPS (ou vers la page courante si elle est en HTTPS). S’il n’y a aucun formulaire, le critère est non mesuré.',
    fixExample:
      'Passez l’attribut action de chaque formulaire en HTTPS, ou supprimez l’action pour envoyer vers la page courante en HTTPS',
    expectedEvidence: 'URL de la page et action réelle de chaque formulaire détecté.',
    effort: 'faible',
  },
  {
    id: 'sd.mentions-chiffrement-conformite',
    pillarId: 'securite-donnees',
    points: 4,
    label: 'Mentions de chiffrement ou de conformité',
    description:
      'Mesure : le site affirme explicitement des mesures de sécurité ou de conformité : RGPD/GDPR, chiffrement (TLS, AES…), localisation de l’hébergement, certification (ISO 27001, SOC 2…). Ces mentions sont celles du site, non vérifiées par Clairmark ; aucune n’est supposée si elle n’est pas écrite.',
    fixExample:
      'Indiquez clairement les mesures réelles : hébergement et pays, chiffrement des données, conformité RGPD et droits associés',
    expectedEvidence: 'URL de la page et extrait contenant la mention affichée par le site.',
    effort: 'faible',
  },

  /* --------------------------- Mise en page (secondaire) (2) --------------------- */
  {
    id: 'lay.lisibilite-mobile',
    pillarId: 'mise-en-page',
    points: 1,
    label: 'Lisibilité mobile',
    description:
      'Mesure légère : la page d’accueil est rendue en mobile 390×844 ; le viewport est présent, aucun débordement horizontal, le texte principal reste lisible, le contraste est suffisant et les cibles tactiles sont assez grandes.',
    fixExample:
      'Corrigez le viewport, les débordements horizontaux et les textes ou boutons trop petits en mobile 390 px',
    expectedEvidence: 'Mesures réelles dans le navigateur (viewport, débordement, taille de police, contraste, cibles tactiles).',
    effort: 'faible',
  },
  {
    id: 'lay.preuve-premier-ecran',
    pillarId: 'mise-en-page',
    points: 1,
    label: 'Preuve visible au premier écran',
    description:
      'Mesure légère : une preuve sociale (témoignage, note, logos clients) est visible sans défiler au premier écran de l’accueil. Ce critère de mise en page ne pèse qu’un point.',
    fixExample:
      'Placez une citation courte ou une note sous le titre principal pour qu’elle soit visible sans défiler',
    expectedEvidence: 'Extrait et capture du premier écran de la page d’accueil.',
    effort: 'faible',
  },
] as const;

export const GRID_V3: GridVersion = {
  id: 'clairmark-grid-v3',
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
