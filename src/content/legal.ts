import type { LegalDocument } from './types';

/**
 * Pages légales : bases sérieuses et honnêtes pour un éditeur français.
 * Les éléments qui dépendent de l'immatriculation ou de la mise en production
 * sont explicitement signalés « à compléter ». Chaque page affiche le bandeau
 * « Modèle à faire valider par un juriste ».
 */

export const LEGAL_DOCS: LegalDocument[] = [
  {
    slug: 'mentions',
    title: 'Mentions légales',
    updated: '2026-12-22',
    intro:
      'Informations sur l’éditeur du site Clairmark, son hébergement et la propriété de ses contenus. Conformément à la loi pour la confiance dans l’économie numérique, ces mentions sont portées à la connaissance des utilisateurs.',
    sections: [
      {
        title: 'Éditeur du site',
        paragraphs: [
          'Le site Clairmark est édité par Clairmark, projet en cours de constitution. Les mentions définitives (dénomination sociale, forme juridique, capital, numéro d’immatriculation, siège social et directeur de la publication) seront complétées avant la mise en ligne commerciale.',
          'Contact : via le formulaire de la page /contact. Une adresse e-mail dédiée sera publiée à l’ouverture officielle et reportée ici.',
        ],
        note: 'Tant que ces éléments ne sont pas complétés, le site est en phase de conception et aucun service payant n’est proposé.',
      },
      {
        title: 'Hébergement',
        paragraphs: [
          'Le site et les données associées sont destinés à être hébergés dans l’Union européenne. Le nom, la raison sociale, l’adresse et le numéro de téléphone de l’hébergeur seront indiqués ici dès la mise en production, conformément à la réglementation applicable.',
        ],
      },
      {
        title: 'Propriété intellectuelle',
        paragraphs: [
          'La marque Clairmark, le nom, le graphisme, la grille de score, les textes des pages éditoriales et le code du site sont protégés par les règles de la propriété intellectuelle. Toute reproduction non autorisée est interdite.',
          'Les rapports d’audit publics comprennent de courts extraits de pages publiques des sites audités. Ces extraits sont cités à titre de preuve du constat, dans le respect du droit de citation, et retirés sur demande fondée.',
        ],
      },
      {
        title: 'Nature du service',
        paragraphs: [
          'Clairmark est un outil d’information qui note la preuve sociale visible sur des pages publiques. Les scores sont indicatifs, datés et ne constituent ni une certification, ni un audit légal, ni une garantie de qualité ou de conformité.',
          'Les scores et badges ne peuvent pas être modifiés par les sites audités. La procédure de contestation et de retrait est décrite dans la page /legal/retrait.',
        ],
      },
      {
        title: 'Liens et responsabilité',
        paragraphs: [
          'Les pages publiques peuvent contenir des liens vers des sites tiers (plateformes d’avis, presse, sites de clients). Clairmark n’exerce aucun contrôle sur ces contenus et décline toute responsabilité à leur égard.',
          'L’éditeur met tout en œuvre pour assurer la disponibilité du site et l’exactitude des informations, sans pouvoir garantir l’absence totale d’erreur ou d’interruption. Les limites de responsabilité détaillées figurent dans les conditions générales d’utilisation (/legal/cgu).',
        ],
      },
    ],
  },
  {
    slug: 'cgu',
    title: 'Conditions générales d’utilisation',
    updated: '2026-12-22',
    intro:
      'Les présentes conditions encadrent l’utilisation du site Clairmark et de ses services gratuits : audit public d’une adresse, rapport, badge et pages d’information. En utilisant le site, vous acceptez ces conditions.',
    sections: [
      {
        title: 'Objet et définition du service',
        paragraphs: [
          'Clairmark analyse des pages web publiques et produit un score sur 100, des constats accompagnés de preuves et des pistes de correction. Le service accessible sans compte est désigné ci-après « essai gratuit ».',
          'Le service est fourni « en l’état ». Les scores ont une valeur informative : ils décrivent la preuve sociale détectée sur les pages lues à une date donnée, pas la qualité réelle de l’entreprise.',
        ],
      },
      {
        title: 'Accès au service',
        paragraphs: [
          'L’essai gratuit ne nécessite aucun compte. Il est soumis à des limites raisonnables, affichées sur la page /audit : nombre d’audits par heure et par adresse, et délai entre deux audits d’un même domaine. Ces limites peuvent évoluer pour préserver le service.',
          'Le rapport complet d’un audit (score, piliers, 21 critères et preuves) est gratuit et sans verrou. Seules les offres payantes (plus de 3 sites, audits illimités, suivi automatique, comparatif concurrents, export PDF, offre Agence) ne sont pas encore ouvertes : aucun paiement n’est demandé tant que le dispositif de paiement ne l’indique pas explicitement.',
        ],
      },
      {
        title: 'Ce que vous vous engagez à ne pas faire',
        bullets: [
          'Lancer des audits automatisés en masse, contourner les limites ou tenter de faire auditer des adresses internes ou privées.',
          'Utiliser le service pour harceler, dénigrer ou cibler une personne ou une entreprise.',
          'Reproduire, modifier ou imiter un badge ou un rapport d’une manière qui laisse croire à une certification ou à un score différent de celui de l’audit.',
          'Introduire des contenus illicites, des virus ou des scripts dans les formulaires du site.',
        ],
      },
      {
        title: 'Rapports publics, badges et contestation',
        paragraphs: [
          'Un audit terminé produit un rapport public lisible par tous et un badge daté que le site audité peut afficher. Le score n’est pas modifiable par le site audité ; il ne change qu’avec un nouvel audit, ou après une contestation fondée.',
          'Toute personne concernée peut demander une correction ou un retrait dans les conditions décrites sur /legal/retrait. Les demandes sont traitées de bonne foi et dans les délais indiqués.',
        ],
      },
      {
        title: 'Responsabilité',
        paragraphs: [
          'Clairmark met en œuvre des moyens raisonnables pour fournir un score déterministe et des preuves exactes, sans garantir que l’analyse reflète l’ensemble de la réalité d’un site : le moteur lit au plus quatre pages publiques et n’exécute pas le JavaScript.',
          'L’éditeur ne peut être tenu responsable des décisions commerciales prises sur la base d’un score. Les dommages indirects, pertes de chiffre d’affaires ou pertes de données sont exclus dans les limites permises par la loi.',
        ],
      },
      {
        title: 'Modification, résiliation et droit applicable',
        paragraphs: [
          'Les présentes conditions peuvent être modifiées pour tenir compte de l’évolution du service ou de la réglementation. La version applicable est toujours celle publiée sur cette page, avec sa date de mise à jour.',
          'Vous pouvez cesser d’utiliser le service à tout moment. Nous pouvons suspendre l’accès en cas de manquement caractérisé, après information lorsque les circonstances le permettent. Le droit français s’applique ; les tribunaux compétents sont ceux du ressort du siège de l’éditeur, sous réserve des règles protectrices applicables aux consommateurs.',
        ],
      },
    ],
  },
  {
    slug: 'cgv',
    title: 'Conditions générales de vente',
    updated: '2026-12-22',
    intro:
      'Les présentes conditions régiront les offres payantes de Clairmark lorsqu’elles seront ouvertes. À ce jour, aucun paiement n’est encaissé : les prix affichés sont des tarifs annoncés, soumis à la mise en service du paiement.',
    sections: [
      {
        title: 'Offres et prix',
        bullets: [
          'Gratuit — 0 € : un audit, le score, les cinq sous-scores, trois freins prioritaires, le badge public et le rapport public.',
          'Gratuit — 0 € : jusqu’à 3 sites suivis, rapport complet à chaque audit, plan d’action, historique, rapport public et badge.',
          'Pro — 19 € TTC par mois : plus de 3 sites, audits illimités, suivi automatique et relances planifiées, comparatif concurrents, export PDF du rapport.',
          'Agence — 79 € TTC par mois : dix sites et des rapports à la marque de l’agence. Cette offre est annoncée pour la version 3 et n’est pas encore disponible.',
        ],
        note: 'Les prix sont indiqués toutes taxes comprises pour la France métropolitaine. La TVA applicable est celle du pays de consommation pour les particuliers de l’Union européenne. Ces montants seront confirmés avant l’ouverture du paiement.',
      },
      {
        title: 'Commande et paiement',
        paragraphs: [
          'Le paiement sera réalisé en ligne par un prestataire de paiement sécurisé (Stripe). Aucune coordonnée bancaire n’est stockée par Clairmark. Tant que le paiement n’est pas ouvert, aucun bouton ne déclenche de débit.',
          'Un abonnement est conclu pour une durée mensuelle, renouvelable par tacite reconduction. Il peut être résilié à tout moment depuis l’espace client ; la résiliation prend effet à la fin de la période déjà réglée, sans remboursement au prorata sauf disposition légale contraire.',
        ],
      },
      {
        title: 'Droit de rétractation',
        paragraphs: [
          'Si vous souscrivez en tant que consommateur, vous disposez d’un délai de quatorze jours à compter de la conclusion du contrat pour exercer votre droit de rétractation, sans motif. Pour un contenu numérique fourni immédiatement, vous serez invité à demander expressément l’exécution avant la fin de ce délai et à renoncer à votre droit de rétractation pour ce contenu.',
          'Pour un professionnel, le droit de rétractation ne s’applique pas. Un geste commercial peut être étudié en cas de difficulté technique avérée.',
        ],
      },
      {
        title: 'Exécution, disponibilité et remboursement',
        paragraphs: [
          'Clairmark s’engage à fournir le rapport ou l’accès souscrit avec des moyens raisonnables. Le service est fourni sans garantie de disponibilité absolue ; les interruptions planifiées sont annoncées sur la page /statut lorsque c’est possible.',
          'Si un rapport n’a pas pu être produit du fait d’un blocage technique de Clairmark, le montant correspondant est remboursé sur demande. Un site inaccessible ou qui interdit la lecture dans robots.txt ne donne pas lieu à remboursement s’il est signalé avant l’achat, mais un rapport non délivré est toujours remboursé.',
        ],
      },
      {
        title: 'Obligations du client',
        paragraphs: [
          'Le client garantit disposer de l’autorité nécessaire pour demander l’audit du site concerné. Il s’interdit de revendre l’accès à un rapport unique ou de partager un compte Pro au-delà de son organisation.',
          'Pour l’offre Agence, l’agence reste responsable de l’usage qu’elle fait des rapports remis à ses clients, y compris des mentions « paiement » ou « certification » qu’elle serait tentée d’ajouter.',
        ],
      },
      {
        title: 'Facturation, garanties et litiges',
        paragraphs: [
          'Les factures seront mises à disposition dans l’espace client et conservées dix ans conformément aux obligations comptables. En cas de retard de paiement, des pénalités égales au taux légal applicable et une indemnité forfaitaire de recouvrement de 40 € seront dues pour les clients professionnels.',
          'Les présentes conditions sont soumises au droit français. En cas de litige, une solution amiable sera recherchée d’abord. Pour les consommateurs, le médiateur de la consommation compétent pourra être saisi dans les conditions qui seront précisées ici ; à défaut, les tribunaux français sont compétents.',
        ],
      },
    ],
  },
  {
    slug: 'confidentialite',
    title: 'Politique de confidentialité',
    updated: '2026-12-22',
    intro:
      'Cette politique explique quelles données personnelles Clairmark traite, pourquoi, pendant combien de temps, et comment exercer vos droits, conformément au Règlement général sur la protection des données (RGPD) et à la loi Informatique et Libertés.',
    sections: [
      {
        title: 'Responsable du traitement',
        paragraphs: [
          'Le responsable de traitement est l’éditeur du site Clairmark, dont l’identité complète sera précisée dans les mentions légales (/legal/mentions) lors de son immatriculation. Pour toute question relative à vos données, utilisez le formulaire de la page /contact.',
          'Un délégué à la protection des données n’a pas été désigné : les demandes sont centralisées et traitées par l’équipe fondatrice.',
        ],
      },
      {
        title: 'Données traitées et bases légales',
        bullets: [
          'Audit d’un site public : adresse du site, date, constats et preuves (extraits de pages publiques pouvant contenir des noms et fonctions). Base légale : intérêt légitime à fournir un service d’information sur la preuve sociale (article 6.1.f du RGPD).',
          'Limite d’audit : empreinte hachée de l’adresse IP et horodatage. Base légale : intérêt légitime à prévenir les abus.',
          'Demandes de contact et de contestation : nom, adresse e-mail, message et pièces jointes éventuelles. Base légale : intérêt légitime à répondre, et exécution d’une mesure précontractuelle ou d’une obligation légale pour les demandes de retrait.',
          'Comptes et facturation (à venir) : identité, adresse e-mail, coordonnées de facturation, historique de paiement. Base légale : exécution du contrat et obligation légale de conservation comptable.',
        ],
      },
      {
        title: 'Durées de conservation',
        bullets: [
          'Audits, constats, preuves et rapports publics : conservés jusqu’à leur retrait ou leur remplacement, et 24 mois au plus après le dernier audit du site.',
          'Captures d’écran (option désactivée par défaut) : 12 mois au plus.',
          'Empreintes IP de limitation d’audit : 24 heures.',
          'Demandes de contact et de contestation : 24 mois après la clôture de la demande.',
          'Logs techniques de sécurité : 12 mois.',
          'Documents de facturation (à venir) : 10 ans, conformément au Code de commerce.',
        ],
      },
      {
        title: 'Destinataires et transferts',
        paragraphs: [
          'Les données sont accessibles à l’équipe de Clairmark et à ses sous-traitants techniques, listés sur la page /legal/sous-traitants. Elles ne sont ni vendues ni louées.',
          'L’hébergement est prévu dans l’Union européenne. Si un sous-traitant devait traiter des données hors de l’Union européenne (par exemple pour les e-mails ou le paiement), le transfert serait encadré par les clauses contractuelles types de la Commission européenne et mentionné sur la page des sous-traitants.',
        ],
      },
      {
        title: 'Vos droits',
        paragraphs: [
          'Vous disposez d’un droit d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité de vos données. Vous pouvez également définir des directives relatives au sort de vos données après votre décès.',
          'Pour exercer ces droits, écrivez via /contact en précisant l’objet de la demande. Une réponse est apportée dans un délai d’un mois, prolongeable de deux mois en cas de demande complexe. Vous pouvez introduire une réclamation auprès de la CNIL (www.cnil.fr) si vous estimez que vos droits ne sont pas respectés.',
        ],
      },
      {
        title: 'Sécurité, prospection et communications',
        paragraphs: [
          'Les accès aux données sont limités, les fichiers de stockage sont sauvegardés et les échanges avec le site sont chiffrés en transit. Les pages publiques analysées sont traitées comme des contenus non fiables : aucun script n’est exécuté.',
          'Clairmark ne pratique aucune prospection automatisée ni envoi de messages aux personnes citées dans les pages auditées. Si une communication commerciale est un jour envoyée, elle le sera sur la base d’un consentement ou d’un intérêt légitime conforme, avec un refus possible dans chaque message.',
        ],
      },
    ],
  },
  {
    slug: 'cookies',
    title: 'Cookies et traceurs',
    updated: '2026-12-22',
    intro:
      'Cette page explique quels cookies et traceurs sont utilisés sur Clairmark, et pourquoi vous ne voyez pas de bandeau de consentement à ce jour.',
    sections: [
      {
        title: 'Ce qui est utilisé aujourd’hui',
        paragraphs: [
          'À ce jour, Clairmark n’utilise aucun cookie publicitaire, aucun traceur de réseau social et aucun outil de mesure d’audience. Les polices de caractères sont auto-hébergées : aucun appel n’est fait à Google Fonts ou à un autre tiers pour l’affichage.',
          'Le formulaire d’audit et le formulaire de contact fonctionnent sans cookie : aucune information n’est stockée dans votre navigateur pour vous suivre d’une visite à l’autre.',
        ],
      },
      {
        title: 'Pourquoi il n’y a pas de bandeau',
        paragraphs: [
          'Un bandeau de consentement est obligatoire pour les traceurs non strictement nécessaires (publicité, mesure d’audience non exemptée, contenus tiers). En l’absence de tels traceurs, il n’y a rien à consentir. Nous préférons cette sobriété à un bandeau de façade.',
        ],
      },
      {
        title: 'Ce qui changera à l’ouverture des comptes',
        paragraphs: [
          'Lorsque les comptes seront ouverts, un cookie de session strictement technique sera nécessaire pour vous maintenir connecté. Il sera exempté de consentement car indispensable au service demandé.',
          'Si une mesure d’audience est ajoutée, elle sera configurée pour être exemptée (pas de pistage individuel, pas de partage) ou soumise à votre consentement préalable via un bandeau clair avec un refus aussi simple que l’acceptation. Cette page sera mise à jour.',
        ],
      },
      {
        title: 'Votre navigateur',
        paragraphs: [
          'Vous pouvez à tout moment supprimer ou bloquer les cookies depuis les réglages de votre navigateur. Cela n’affecte pas le fonctionnement de l’essai gratuit actuel.',
        ],
      },
    ],
  },
  {
    slug: 'sous-traitants',
    title: 'Sous-traitants et destinataires',
    updated: '2026-12-22',
    intro:
      'La liste des prestataires qui peuvent accéder à des données personnelles pour le compte de Clairmark, avec leur rôle et leur localisation. Elle est mise à jour à chaque nouveau branchement.',
    sections: [
      {
        title: 'Sous-traitants actifs',
        paragraphs: [
          'Clairmark fonctionne aujourd’hui sans service externe : les audits, les rapports et les demandes de contact sont stockés dans un fichier local sur le serveur du projet. Aucun prestataire externe n’accède aux données tant que les branchements ci-dessous sont désactivés.',
          'L’hébergement de production sera confié à un hébergeur situé dans l’Union européenne. Son identité et son adresse seront ajoutées ici avant la mise en ligne.',
        ],
      },
      {
        title: 'Sous-traitants prévus (désactivés par défaut)',
        bullets: [
          'Supabase — hébergement de la base de données et authentification. Localisation prévue : Union européenne. Activé uniquement si les variables de configuration sont renseignées.',
          'Stripe — traitement des paiements et gestion des abonnements. Société irlandaise pour les clients européens. Activé uniquement à l’ouverture du paiement.',
          'Resend (ou prestataire équivalent) — envoi d’e-mails transactionnels (rapport prêt, badge à actualiser, réponse à une contestation). Activé uniquement si une clé d’envoi est configurée.',
        ],
        note: 'Tant que ces services sont désactivés, aucune donnée ne leur est transmise. Chaque activation fera l’objet d’une mise à jour de cette page et, si nécessaire, d’une information des personnes concernées.',
      },
      {
        title: 'Destinataires internes',
        paragraphs: [
          'L’équipe fondatrice de Clairmark accède aux données strictement nécessaires à l’exploitation du service et au traitement des demandes de contact ou de retrait. Les accès sont nominatifs et limités.',
        ],
      },
      {
        title: 'Transferts hors Union européenne',
        paragraphs: [
          'L’objectif est de conserver toutes les données dans l’Union européenne. Si un transfert hors UE devenait nécessaire, il serait encadré par les clauses contractuelles types de la Commission européenne ou une décision d’adéquation, et signalé dans le tableau ci-dessous.',
        ],
      },
    ],
  },
  {
    slug: 'retrait',
    title: 'Contestation et retrait d’un audit',
    updated: '2026-12-22',
    intro:
      'Un audit automatique peut se tromper, et un site audité n’a pas toujours demandé à l’être. Cette page décrit comment contester un constat, faire corriger un score ou demander le retrait d’un rapport ou d’un badge.',
    sections: [
      {
        title: 'Ce qui peut être contesté',
        bullets: [
          'Un constat erroné : témoignage mal lu, attribution inexacte, date mal interprétée, page non lue ou lien testé à tort comme cassé.',
          'Un score issu d’une analyse d’un site qui a changé depuis, ou d’une version obsolète de la grille.',
          'La présence d’un rapport public ou d’un badge qui vous cible, que vous soyez responsable du site ou personne citée dans un extrait.',
          'Une donnée personnelle inexacte, excessive ou traitée sans base légale.',
        ],
      },
      {
        title: 'Comment faire une demande',
        paragraphs: [
          'Envoyez votre demande via le formulaire de la page /contact, avec l’objet « Contestation d’un score » ou « Demande de retrait ». Indiquez l’adresse du site, l’identifiant du rapport (aud_…) si vous l’avez, le critère ou l’extrait concerné, et joignez la preuve qui contredit le constat (extrait de page, URL, capture).',
          'Une contestation envoyée depuis une adresse de domaine du site audité, ou justifiant d’un mandat (agence, salarié), est traitée en priorité. Une demande anonyme est examinée si le constat est manifestement erroné.',
        ],
      },
      {
        title: 'Délais de traitement',
        bullets: [
          'Accusé d’enregistrement : immédiat via le formulaire.',
          'Réponse motivée : sous 10 jours ouvrés en règle générale.',
          'Demande relative à des données personnelles : réponse sous 30 jours au plus, et retrait ou rectification sans délai injustifié lorsque la demande est fondée.',
          'Urgence (personne mineure, données sensibles, risque réputationnel caractérisé) : mesure conservatoire possible sous 48 heures ouvrées.',
        ],
      },
      {
        title: 'Ce que nous faisons si la demande est fondée',
        paragraphs: [
          'Le constat est corrigé ou l’audit est relancé. Le nouveau score porte la date du nouveau contrôle. Si le rapport public ou le badge est retiré, le badge renvoie alors vers une page indiquant que l’audit a été retiré et pourquoi, sans révéler d’information confidentielle.',
          'Le score n’est jamais modifié à la main : il change parce que la preuve a changé ou parce que l’audit a été refait.',
        ],
      },
      {
        title: 'Demande de retrait simple',
        paragraphs: [
          'Le responsable d’un site peut demander le retrait de son rapport public et de son badge sans avoir à se justifier. Le retrait est effectué sous 10 jours ouvrés. Les constats restent archivés de façon privée pendant la durée nécessaire au traitement des contestations, puis sont supprimés.',
        ],
        note: 'Une demande de retrait n’empêche pas un nouvel audit du même site public par un tiers plus tard. Elle garantit simplement que le rapport et le badge que vous ne souhaitez pas voir publics sont désactivés ou retirés.',
      },
      {
        title: 'Recours',
        paragraphs: [
          'Si la réponse ne vous satisfait pas, vous pouvez demander un second examen en mentionnant « Réexamen » dans votre message. Pour les données personnelles, vous pouvez saisir la CNIL. Pour les consommateurs, les voies de recours habituelles restent ouvertes.',
        ],
      },
    ],
  },
];

export const LEGAL_BY_SLUG: ReadonlyMap<string, LegalDocument> = new Map(LEGAL_DOCS.map((d) => [d.slug, d]));
export const LEGAL_NAV = LEGAL_DOCS.map((d) => ({ href: `/legal/${d.slug}`, label: d.title }));
