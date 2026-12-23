import type { LegalDocument } from './types';

/**
 * Pages légales : informations exactes sur l'éditeur particulier, les
 * prestataires réels et le fonctionnement actuel du service.
 */

export const LEGAL_DOCS: LegalDocument[] = [
  {
    slug: 'mentions',
    title: 'Mentions légales',
    updated: '2026-12-23',
    intro:
      'Informations sur l’éditeur de Clairmark, ses prestataires d’hébergement et de paiement, et la propriété de ses contenus. Conformément à la loi pour la confiance dans l’économie numérique, ces mentions sont portées à la connaissance des utilisateurs.',
    sections: [
      {
        title: 'Éditeur du site',
        paragraphs: [
          'Clairmark est un service édité en France par Lucas Ferreira-Costa, particulier.',
          'Aucune société n’est constituée : Clairmark n’a ni forme sociale, ni capital social, ni numéro d’immatriculation. Lucas Ferreira-Costa est le directeur de la publication.',
          'Contact : fcostalulu@gmail.com, ou le formulaire de la page /contact.',
        ],
        note: 'Clairmark ne collecte pas la TVA. Les offres payantes sont indiquées hors taxes ; la TVA applicable est ajoutée par Whop au moment du paiement.',
      },
      {
        title: 'Hébergement et prestataires techniques',
        bullets: [
          'Vercel Inc. : hébergement et exécution de l’application Clairmark.',
          'Supabase : base de données, authentification des comptes et stockage des captures, dans la région eu-west-1 (Union européenne).',
          'Whop : traitement des paiements et gestion des abonnements Pro et Agence.',
          'Google : fournisseur d’identité, utilisé uniquement si vous choisissez « Continuer avec Google ».',
        ],
        links: [
          { label: 'Vercel Inc. — informations légales et politiques', href: 'https://vercel.com/legal' },
          { label: 'Supabase — informations légales', href: 'https://supabase.com/legal' },
          { label: 'Whop — conditions d’utilisation', href: 'https://whop.com/tos/' },
          { label: 'Whop — politique de confidentialité', href: 'https://whop.com/privacy/' },
          { label: 'Google — règles de confidentialité', href: 'https://policies.google.com/privacy' },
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
    updated: '2026-12-23',
    intro:
      'Les présentes conditions encadrent l’utilisation du site Clairmark et de ses services : audit public d’une adresse, compte client, rapport, badge et pages d’information. En utilisant le site, vous acceptez ces conditions.',
    sections: [
      {
        title: 'Objet et définition du service',
        paragraphs: [
          'Clairmark est édité par Lucas Ferreira-Costa, particulier (voir les mentions légales sur /legal/mentions). Il analyse des pages web publiques et produit un score sur 100, des constats accompagnés de preuves et des pistes de correction. Le service accessible sans compte est désigné ci-après « essai gratuit ».',
          'Le service est fourni « en l’état ». Les scores ont une valeur informative : ils décrivent la preuve sociale détectée sur les pages lues à une date donnée, pas la qualité réelle de l’entreprise.',
        ],
      },
      {
        title: 'Accès au service',
        paragraphs: [
          'L’essai gratuit ne nécessite aucun compte. Il est soumis à des limites raisonnables, affichées sur la page /audit : nombre d’audits par heure et par adresse, et délai entre deux audits d’un même domaine. Ces limites peuvent évoluer pour préserver le service.',
          'Le rapport complet d’un audit (score, piliers, 21 critères et preuves) est gratuit et sans verrou. Un compte gratuit permet de suivre jusqu’à 3 sites, avec leur historique et leur plan d’action. Les offres payantes (Pro : plus de 3 sites, audits illimités, suivi automatique, comparatif concurrents, export PDF ; Agence : 10 sites clients, rapports à la marque) sont souscrites via la page /tarifs et réglées en ligne par Whop.',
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
          'Vous pouvez cesser d’utiliser le service à tout moment et supprimer votre compte depuis /app/compte. Nous pouvons suspendre l’accès en cas de manquement caractérisé, après information lorsque les circonstances le permettent. Le droit français s’applique ; les tribunaux français territorialement compétents peuvent être saisis, sous réserve des règles protectrices applicables aux consommateurs.',
        ],
      },
    ],
  },
  {
    slug: 'cgv',
    title: 'Conditions générales de vente',
    updated: '2026-12-23',
    intro:
      'Les présentes conditions régissent les offres payantes de Clairmark (Pro et Agence), souscrites en ligne et réglées par Whop. Elles s’appliquent à tout abonnement mensuel souscrit sur /tarifs.',
    sections: [
      {
        title: 'Offres et prix',
        bullets: [
          'Gratuit — 0 € : jusqu’à 3 sites suivis, rapport complet à chaque audit (score, cinq sous-scores, 21 critères et preuves), plan d’action, historique, rapport public et badge.',
          'Pro — 19 € HT / mois (HT, TVA ajoutée au paiement) : plus de 3 sites, audits illimités, suivi automatique et relances planifiées, comparatif concurrents, export PDF du rapport.',
          'Agence — 79 € HT / mois (HT, TVA ajoutée au paiement) : jusqu’à 10 sites clients, rapports à la marque de l’agence, vue multi-sites, suivi et comparaison.',
        ],
        note: 'Clairmark ne collecte pas la TVA. Les prix sont indiqués hors taxes ; la TVA applicable est ajoutée par Whop au moment du paiement.',
      },
      {
        title: 'Commande et paiement',
        paragraphs: [
          'Le paiement est réalisé en ligne par Whop, prestataire de paiement sécurisé. Aucune coordonnée bancaire n’est stockée par Clairmark. L’abonnement est activé après confirmation du paiement par Whop.',
          'Les reçus et factures sont émis par Whop et accessibles auprès de Whop. Clairmark conserve seulement les informations nécessaires au suivi de l’accès (offre, statut de l’abonnement et identifiant Whop). L’abonnement est mensuel, sans engagement, renouvelable par tacite reconduction. Il peut être résilié à tout moment ; la résiliation prend effet à la fin de la période déjà réglée, sans remboursement au prorata sauf disposition légale contraire.',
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
          'Clairmark s’engage à fournir l’accès souscrit avec des moyens raisonnables. Le service est fourni sans garantie de disponibilité absolue ; les interruptions prévues sont signalées sur la page /statut lorsque c’est possible.',
          'Si l’accès n’a pas pu être fourni du fait d’un blocage technique de Clairmark, le montant correspondant est remboursé sur demande. Un site inaccessible ou qui interdit la lecture dans robots.txt ne donne pas lieu à remboursement s’il est signalé avant l’achat, mais un rapport non délivré est toujours remboursé.',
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
        title: 'Garanties et litiges',
        paragraphs: [
          'Clairmark n’a pas désigné de médiateur de la consommation. En cas de litige, une solution amiable sera recherchée d’abord avec l’éditeur, joignable à fcostalulu@gmail.com. À défaut, les tribunaux français compétents peuvent être saisis dans les conditions prévues par la loi, sans priver le consommateur des règles protectrices qui lui sont applicables.',
        ],
      },
    ],
  },
  {
    slug: 'confidentialite',
    title: 'Politique de confidentialité',
    updated: '2026-12-23',
    intro:
      'Cette politique explique quelles données personnelles Clairmark traite, pourquoi, pendant combien de temps, et comment exercer vos droits, conformément au Règlement général sur la protection des données (RGPD) et à la loi Informatique et Libertés.',
    sections: [
      {
        title: 'Responsable du traitement',
        paragraphs: [
          'Le responsable de traitement est Lucas Ferreira-Costa, éditeur particulier de Clairmark. Pour toute question relative à vos données, écrivez à fcostalulu@gmail.com ou utilisez le formulaire de la page /contact.',
          'Aucun délégué à la protection des données (DPO) n’a été désigné : les demandes sont traitées par Lucas Ferreira-Costa.',
        ],
      },
      {
        title: 'Données traitées et bases légales',
        bullets: [
          'Audit d’un site public : adresse du site, date, constats et preuves (extraits de pages publiques pouvant contenir des noms et fonctions). Base légale : intérêt légitime à fournir un service d’information sur la preuve sociale (article 6.1.f du RGPD).',
          'Limite d’audit : empreinte hachée de l’adresse IP et horodatage. Base légale : intérêt légitime à prévenir les abus.',
          'Compte client : nom, adresse e-mail, identifiant Supabase Auth, sites suivis, audits, plan d’action coché et offre active. Si vous utilisez « Continuer avec Google », Google transmet votre adresse e-mail et le nom de votre profil. Base légale : exécution du contrat (article 6.1.b du RGPD).',
          'Paiement et abonnement : offre souscrite, statut de l’abonnement et identifiant Whop. Les coordonnées bancaires sont traitées par Whop, jamais par Clairmark. Base légale : exécution du contrat et intérêt légitime à gérer l’accès aux offres payantes.',
          'Demandes de contact et de contestation : nom, adresse e-mail, message, site concerné et pièces éventuelles. Base légale : intérêt légitime à répondre et exécution d’une mesure précontractuelle ou d’une obligation légale pour les demandes de retrait.',
        ],
      },
      {
        title: 'Durées de conservation',
        bullets: [
          'Audits, constats, preuves et rapports publics : conservés jusqu’à leur retrait ou leur remplacement, et 24 mois au plus après le dernier audit du site.',
          'Captures d’écran (option désactivée par défaut) : 12 mois au plus.',
          'Compte client : jusqu’à la suppression du compte, qui efface immédiatement le profil, les sites et les audits rattachés.',
          'Empreintes IP de limitation d’audit : 24 heures.',
          'Demandes de contact et de contestation : 24 mois après la clôture de la demande.',
          'Logs techniques de sécurité : 12 mois.',
          'Reçus et factures : conservés par Whop selon ses propres durées, accessibles depuis votre compte Whop.',
        ],
      },
      {
        title: 'Destinataires et transferts',
        paragraphs: [
          'Les données sont traitées par Lucas Ferreira-Costa et par les prestataires techniques listés sur la page /legal/sous-traitants : Vercel Inc. (application), Supabase (base de données, authentification et stockage), Whop (paiements et abonnements) et, si vous le choisissez, Google (connexion Google). Elles ne sont ni vendues ni louées.',
          'La base Supabase utilisée pour Clairmark est hébergée dans la région eu-west-1 (Union européenne). Vercel Inc., Whop et Google sont établis aux États-Unis et peuvent traiter des données hors de l’Union européenne ; leurs politiques et engagements de transfert sont accessibles depuis la page /legal/sous-traitants.',
        ],
      },
      {
        title: 'Vos droits',
        paragraphs: [
          'Vous disposez d’un droit d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité de vos données. Vous pouvez également définir des directives relatives au sort de vos données après votre décès.',
          'Pour exercer ces droits, écrivez à fcostalulu@gmail.com ou via /contact en précisant l’objet de la demande. Une réponse est apportée dans un délai d’un mois, prolongeable de deux mois en cas de demande complexe. Vous pouvez introduire une réclamation auprès de la CNIL (www.cnil.fr) si vous estimez que vos droits ne sont pas respectés.',
        ],
      },
      {
        title: 'Sécurité, prospection et communications',
        paragraphs: [
          'Les accès aux données sont limités, les échanges avec le site sont chiffrés et les mots de passe sont gérés par Supabase Auth : Clairmark ne les stocke jamais en clair. Les pages publiques analysées sont traitées comme des contenus non fiables : aucun script n’est exécuté.',
          'Clairmark ne pratique aucune prospection automatisée ni envoi de messages aux personnes citées dans les pages auditées. Les seuls e-mails automatiques liés aux comptes sont ceux de Supabase Auth (récupération de mot de passe, et confirmation ou changement d’adresse s’ils sont activés).',
        ],
      },
    ],
  },
  {
    slug: 'cookies',
    title: 'Cookies et traceurs',
    updated: '2026-12-23',
    intro:
      'Cette page explique quels cookies sont utilisés sur Clairmark et pourquoi vous ne voyez pas de bandeau de consentement.',
    sections: [
      {
        title: 'Ce qui est utilisé aujourd’hui',
        paragraphs: [
          'Clairmark n’utilise aucun cookie publicitaire, aucun traceur de réseau social et aucun outil de mesure d’audience. Les polices de caractères sont auto-hébergées : aucun appel n’est fait à Google Fonts ou à un autre tiers pour l’affichage.',
          'Deux cookies strictement techniques sont posés : le cookie de session Supabase Auth, nécessaire pour rester connecté à votre espace client, et le cookie cm_csrf, un jeton de protection des formulaires contre les requêtes forgées (httpOnly, durée 30 jours).',
        ],
      },
      {
        title: 'Pourquoi il n’y a pas de bandeau',
        paragraphs: [
          'Un bandeau de consentement est obligatoire pour les traceurs non strictement nécessaires (publicité, mesure d’audience non exemptée, contenus tiers). Les cookies de session et de sécurité strictement nécessaires au service demandé en sont exemptés. Nous préférons cette sobriété à un bandeau de façade.',
        ],
      },
      {
        title: 'Votre navigateur',
        paragraphs: [
          'Vous pouvez à tout moment supprimer ou bloquer les cookies depuis les réglages de votre navigateur. Bloquer le cookie de session empêche de rester connecté à votre espace client ; les pages publiques et l’audit sans compte restent accessibles. Supprimer le cookie cm_csrf oblige simplement à recharger le formulaire avant de l’envoyer.',
        ],
      },
    ],
  },
  {
    slug: 'sous-traitants',
    title: 'Sous-traitants et destinataires',
    updated: '2026-12-23',
    intro:
      'La liste des prestataires qui peuvent accéder à des données personnelles pour le compte de Clairmark, avec leur rôle, leur localisation et le lien vers leurs informations légales.',
    sections: [
      {
        title: 'Sous-traitants et services utilisés',
        bullets: [
          'Vercel Inc. — hébergement et exécution de l’application Clairmark. Données concernées : pages consultées, informations de compte et journaux techniques. Société établie aux États-Unis.',
          'Supabase — base de données Postgres, authentification des comptes (e-mail et Google) et stockage des captures, dans la région eu-west-1 (Union européenne). Supabase Auth envoie aussi les e-mails de récupération de mot de passe et, si elles sont activées, de confirmation ou de changement d’adresse.',
          'Whop — traitement des paiements et gestion des abonnements Pro et Agence. Whop reçoit les données de paiement, de facturation et l’adresse e-mail d’achat ; Clairmark ne stocke aucune coordonnée bancaire. Whop, Inc. est établie aux États-Unis.',
          'Google — fournisseur d’identité utilisé uniquement si vous choisissez « Continuer avec Google » (adresse e-mail et nom du profil transmis par Google). Google est établi aux États-Unis.',
        ],
        links: [
          { label: 'Vercel — politiques et informations légales', href: 'https://vercel.com/legal' },
          { label: 'Supabase — informations légales', href: 'https://supabase.com/legal' },
          { label: 'Whop — conditions d’utilisation', href: 'https://whop.com/tos/' },
          { label: 'Whop — politique de confidentialité', href: 'https://whop.com/privacy/' },
          { label: 'Google — confidentialité', href: 'https://policies.google.com/privacy' },
          { label: 'Google — conditions d’utilisation', href: 'https://policies.google.com/terms' },
        ],
        note: 'Aucun outil de prospection commerciale ni de mesure d’audience n’est utilisé. Aucun prestataire d’envoi d’e-mails marketing n’est branché.',
      },
      {
        title: 'Destinataires internes',
        paragraphs: [
          'L’éditeur, Lucas Ferreira-Costa, accède aux données strictement nécessaires à l’exploitation du service et au traitement des demandes de contact, de retrait ou d’exercice des droits. Aucune autre personne n’a accès aux données des comptes clients.',
        ],
      },
      {
        title: 'Transferts hors Union européenne',
        paragraphs: [
          'La base Supabase de Clairmark est hébergée dans la région eu-west-1 (Union européenne). Vercel Inc., Whop et Google sont établis aux États-Unis et peuvent traiter des données hors de l’Union européenne dans le cadre de leurs propres engagements contractuels et politiques, accessibles via les liens ci-dessus. Pour toute question sur ces transferts, écrivez à fcostalulu@gmail.com.',
        ],
      },
    ],
  },
  {
    slug: 'retrait',
    title: 'Contestation et retrait d’un audit',
    updated: '2026-12-23',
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
          'Écrivez à fcostalulu@gmail.com ou envoyez votre demande via le formulaire de la page /contact, avec l’objet « Contestation d’un score » ou « Demande de retrait ». Indiquez l’adresse du site, l’identifiant du rapport (aud_…) si vous l’avez, le critère ou l’extrait concerné, et joignez la preuve qui contredit le constat (extrait de page, URL, capture).',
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
