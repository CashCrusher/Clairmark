import type { Article } from './types';

/** Centre d'aide : 8 articles pratiques et honnêtes sur l'état réel du produit (étape 1). */
export const HELP_ARTICLES: Article[] = [
  {
    slug: 'lancer-un-audit',
    title: 'Lancer un audit de votre site',
    excerpt:
      'Entrez l’adresse publique de votre site, suivez les étapes de l’analyse et obtenez un score daté en quelques secondes.',
    category: 'Premiers pas',
    updated: '2026-12-24',
    readMinutes: 3,
    intro:
      'Un audit Clairmark s’appuie sur les pages publiques de votre site. Aucun compte n’est nécessaire pour l’essai gratuit, et rien n’est installé sur votre serveur.',
    sections: [
      {
        title: 'Ce qu’il faut préparer',
        paragraphs: [
          'Vous avez seulement besoin de l’adresse publique de votre site, par exemple exemple.fr. Clairmark complète automatiquement l’adresse avec https:// si besoin.',
          'L’adresse doit être accessible sans mot de passe. Les adresses locales (localhost), les adresses privées (réseau interne, 169.254.x.x) et les ports non standard sont refusés : un audit ne porte que sur un site public.',
        ],
      },
      {
        title: 'Comment se déroule l’analyse',
        paragraphs: [
          'L’analyse suit sept étapes visibles à l’écran : vérification de l’adresse, lecture de robots.txt, lecture de la page d’accueil, lecture des pages utiles, contrôle des liens, analyse des preuves, calcul du score.',
        ],
        bullets: [
          'Quatre pages au maximum sont lues : l’accueil, puis trois pages utiles choisies parmi les pages clients, mentions légales, études de cas, tarifs, confidentialité, CGV, contact ou presse.',
          'Si le fichier robots.txt du site interdit la lecture d’une page, cette page est ignorée. S’il interdit l’accueil, l’audit s’arrête sans produire de score.',
          'Chaque lien interne contrôlé est limité à vingt cibles, avec un délai maximal de quelques secondes par page.',
        ],
      },
      {
        title: 'Quand un audit échoue',
        paragraphs: [
          'Si une page est inaccessible, bloquée, trop lourde ou renvoie une erreur, Clairmark affiche un message clair et ne produit aucun score. Un score nul ne veut pas dire « mauvais site » : cela veut dire « pages non lues ».',
          'Vous pouvez relancer l’audit depuis la page d’erreur. Si le site vient d’être audité, la limite par domaine vous demande d’attendre quelques minutes.',
        ],
      },
      {
        title: 'Limites de l’essai gratuit',
        paragraphs: [
          'Une limite simple s’applique pour éviter les abus : 5 audits par heure et par adresse, et un seul audit par domaine toutes les 30 minutes. Ces valeurs sont affichées sur la page /audit.',
        ],
        note: 'L’audit lit le HTML envoyé par le serveur. Il n’exécute pas le JavaScript de votre site : si votre contenu s’affiche uniquement après chargement dans le navigateur, il peut ne pas être vu.',
      },
    ],
  },
  {
    slug: 'lire-son-score',
    title: 'Lire son score et ses sept sous-scores',
    excerpt:
      'Un score sur 100, un libellé, une date, sept piliers pondérés (18 / 26 / 14 / 10 / 9 / 11 / 12) et vingt-trois critères orientés confiance et qualité : comment interpréter le résultat sans le surinterpréter.',
    category: 'Comprendre le score',
    updated: '2026-12-24',
    readMinutes: 4,
    intro:
      'Le score global résume la qualité de votre preuve sociale sur les pages lues, à la date de l’audit. Il s’accompagne toujours de son libellé, jamais d’une couleur seule.',
    sections: [
      {
        title: 'Les trois seuils',
        bullets: [
          'Solide (70 à 100) : les preuves rassurent. Il reste à les entretenir et à les dater.',
          'À renforcer (40 à 69) : la base est là. Trois corrections ciblées changent déjà la perception.',
          'Critique (0 à 39) : la confiance manque à la première visite. Commencez par les gains les plus rapides.',
        ],
      },
      {
        title: 'Les sept piliers',
        paragraphs: [
          'Les sept piliers sont pondérés (Promesse et offre 18, Preuve sociale 26, Crédibilité de l’éditeur 14, Transparence et confiance 10, Cookies et vie privée 9, Sécurité et données 11, Expérience et parcours 12) et les poids s’adaptent au type de site détecté (SaaS, e-commerce, agence, local, générique) : le détail des vingt-trois critères et de leurs points est public sur la page /methode.',
          'Un critère impossible à mesurer sur les pages lues est marqué « non mesuré » : il sort du dénominateur du score et du potentiel récupérable, au lieu de compter 0. Le score est la part des points mesurés réellement obtenus, ramenée sur 100. Aucun score n’est gonflé.',
          'Un score de 60 avec 20 sur 26 en Preuve sociale et 5 sur 11 en Sécurité et données ne se corrige pas comme un score de 60 homogène partout. Regardez d’abord le pilier le plus bas et les points encore récupérables.',
        ],
      },
      {
        title: 'Les trois freins prioritaires',
        paragraphs: [
          'L’affichage gratuit met en avant trois freins classés par rapport entre les points gagnés et l’effort demandé. Un critère à 7 points avec un effort faible passe avant un critère à 8 points qui demande de réécrire trois pages.',
          'Chaque frein s’accompagne de sa preuve (extrait, URL source ou capture) et d’une piste de correction. Une piste n’est pas un reproche : c’est une action concrète, testable lors du prochain audit.',
        ],
      },
      {
        title: 'Ce que le score ne dit pas',
        paragraphs: [
          'Le score ne mesure ni l’honnêteté réelle de l’entreprise, ni la qualité de votre produit, ni vos ventes futures. Il observe ce qu’un visiteur peut vérifier sur les pages publiques au moment de l’audit.',
          'Deux sites avec le même score peuvent avoir des situations très différentes. Utilisez le score comme une photographie datée, pas comme un verdict.',
        ],
        note: 'Deux analyses d’un même site inchangé, le même jour, donnent exactement le même score. Un site qui change obtient un nouveau score, daté lui aussi.',
      },
    ],
  },
  {
    slug: 'installer-le-badge',
    title: 'Installer le badge sur votre site',
    excerpt:
      'Le badge affiche votre score et sa date d’audit, et renvoie vers votre rapport public. Voici le code à copier et les règles à respecter.',
    category: 'Badge et rapport',
    updated: '2026-12-24',
    readMinutes: 3,
    intro:
      'Le badge public est une image SVG servie par Clairmark. Il contient votre score, la date de l’audit et un lien vers votre rapport public. Il est neutre : aucune couleur de score, le chiffre reste le plus gros élément.',
    sections: [
      {
        title: 'Récupérer le code',
        paragraphs: [
          'À la fin d’un audit, la page de résultat affiche le badge et le code à intégrer. Une page dédiée, /badge/[id], montre un aperçu sur fond sombre et sur fond clair, avec le code complet.',
        ],
        bullets: [
          'Le code est un lien vers /rapport/[id] qui contient une image /badge/[id]/svg.',
          'Copiez-le tel quel dans le pied de page ou la section « ils nous font confiance » de votre site.',
          'La largeur et la hauteur sont fournies dans le code pour éviter que la page ne saute au chargement.',
        ],
      },
      {
        title: 'Ce que le badge affiche',
        paragraphs: [
          'Le texte est toujours composé ainsi : « Clairmark · Audité le 22.12.2026 · 84/100 · Calculer le vôtre → ». Le score est le chiffre le plus gros, la date est obligatoire.',
          'Après 90 jours, la mention « à actualiser » s’ajoute automatiquement jusqu’à votre prochain audit. Vous n’avez rien à modifier sur votre site.',
        ],
      },
      {
        title: 'Ce qui est interdit',
        bullets: [
          'Modifier le score, la date ou le texte du badge : l’image est générée par Clairmark, le paramètre n’existe pas.',
          'Recréer un badge qui imite Clairmark sans audit terminé.',
          'Laisser un badge « à actualiser » en place pendant des mois : relancez un audit pour le remettre à jour.',
        ],
      },
      {
        title: 'Et le rapport public ?',
        paragraphs: [
          'Le badge pointe vers le rapport public complet de l’audit. Ce rapport est lisible par tous : c’est la contrepartie du badge. Si une donnée vous gêne, la procédure de contestation est décrite sur /legal/retrait et dans l’article « Contester un score ».',
        ],
      },
    ],
  },
  {
    slug: 'revendiquer-un-domaine',
    title: 'Revendiquer un domaine',
    excerpt:
      'Pourquoi revendiquer un domaine, comment cela fonctionnera, et ce que vous pouvez faire en attendant l’ouverture des comptes.',
    category: 'Compte et domaine',
    updated: '2026-12-24',
    readMinutes: 2,
    intro:
      'N’importe qui peut auditer un site public, y compris le vôtre. Revendiquer un domaine permet de rattacher durablement les audits, les badges et les abonnements à votre organisation.',
    sections: [
      {
        title: 'À quoi sert une revendication',
        bullets: [
          'Prouver que vous gérez le site, pour apparaître comme propriétaire du badge et du rapport.',
          'Regrouper plusieurs audits successifs sur un même site et suivre vos progrès.',
          'Recevoir les notifications utiles (badge à actualiser, réponse à une contestation).',
        ],
      },
      {
        title: 'Comment cela fonctionnera',
        paragraphs: [
          'La revendication se fera par un fichier texte déposé à la racine du site, par exemple https://votre-site.fr/clairmark.txt, contenant un code unique affiché dans votre espace. Une autre méthode (enregistrement DNS) pourra être proposée pour les sites sans accès aux fichiers.',
          'Le code est vérifié par Clairmark en lisant l’adresse publique. Une revendication n’est jamais accordée sur simple demande par e-mail.',
        ],
      },
      {
        title: 'État actuel',
        paragraphs: [
          'Les comptes sont ouverts (connexion e-mail ou Google) et permettent de suivre jusqu’à 3 sites et de rattacher un audit. La revendication de domaine par fichier ou DNS n’est pas encore disponible : la vérification de propriété du site n’est pas branchée.',
          'En attendant, lancez un audit depuis /audit. Le site audité et son rapport public sont conservés ; aucune donnée n’est perdue.',
        ],
        note: 'Vérifiez dès maintenant que vous avez accès aux fichiers de votre site ou à sa zone DNS : c’est la seule condition pour revendiquer un domaine plus tard.',
      },
    ],
  },
  {
    slug: 'contester-un-score',
    title: 'Contester un score ou demander un retrait',
    excerpt:
      'Vous pensez qu’un constat est faux, mal lu ou injuste ? Voici la procédure, les délais et ce que Clairmark s’engage à faire.',
    category: 'Badge et rapport',
    updated: '2026-12-24',
    readMinutes: 3,
    intro:
      'Un audit analyse des pages publiques de façon automatique. Une règle peut se tromper : une citation mal attribuée, une page non lue, une date mal interprétée. La contestation est prévue pour cela.',
    sections: [
      {
        title: 'Qui peut contester',
        paragraphs: [
          'Le responsable du site audité, ou toute personne qui justifie d’un intérêt légitime (salarié, agence mandatée, personne citée dans un témoignage). Une demande anonyme sans site identifiable peut être traitée si elle porte sur un contenu manifestement erroné.',
        ],
      },
      {
        title: 'Comment envoyer une demande',
        paragraphs: [
          'Écrivez depuis la page /contact en choisissant l’objet « Contestation d’un score ». Indiquez l’adresse du site, l’identifiant du rapport si vous l’avez, le critère concerné et la preuve qui contredit le constat (extrait de page, lien, capture).',
          'Une boîte dédiée sera ouverte lorsque les comptes seront disponibles. Pour l’instant, la demande est enregistrée par le formulaire de contact et traitée manuellement.',
        ],
      },
      {
        title: 'Délais et suite',
        bullets: [
          'Accusé de réception : immédiat à l’envoi du formulaire.',
          'Réponse motivée : sous 10 jours ouvrés en principe.',
          'Si la contestation est fondée : le constat est corrigé, l’audit est relancé et le score mis à jour avec la date du nouveau contrôle.',
          'Si des données personnelles sont en cause : le retrait ou la rectification est fait sans délai injustifié, et au plus tard sous 30 jours.',
        ],
      },
      {
        title: 'Retrait d’un rapport public',
        paragraphs: [
          'Le retrait d’un rapport public ou d’un badge est étudié en priorité lorsqu’il est demandé par le responsable du site, ou lorsqu’un contenu cite une personne sans base légale. Le détail figure sur la page /legal/retrait.',
        ],
        note: 'Une contestation n’est jamais un motif de colère ni de sanction : c’est un mécanisme normal d’un audit automatique. Vous pouvez aussi contester un audit qui vous concerne alors que vous n’avez rien demandé.',
      },
    ],
  },
  {
    slug: 'donnees-personnelles',
    title: 'Vos données personnelles et l’audit',
    excerpt:
      'Quelles données Clairmark traite, combien de temps elle les garde, et comment exercer vos droits quand vous êtes cité dans un audit.',
    category: 'Données et vie privée',
    updated: '2026-12-24',
    readMinutes: 3,
    intro:
      'Clairmark analyse des pages publiques. Ces pages peuvent contenir des noms, des photos et des fonctions de personnes citées en témoignage. Voici comment ces informations sont traitées.',
    sections: [
      {
        title: 'Ce que nous enregistrons pendant un audit',
        bullets: [
          'L’adresse du site et la date de l’audit.',
          'Le score, les constats et les preuves : de courts extraits de texte, l’URL source et, si l’option est activée, une capture d’écran.',
          'Une empreinte technique de l’adresse IP de la personne qui lance l’audit (hachée, jamais conservée en clair) pour appliquer la limite d’audits.',
        ],
      },
      {
        title: 'Ce que nous ne faisons pas',
        paragraphs: [
          'Nous ne créons pas de profil publicitaire, nous ne revendons aucune donnée et nous n’envoyons aucun message aux personnes citées dans les témoignages.',
          'Les extraits conservés sont limités à ce qui justifie le constat. Une citation longue est tronquée.',
        ],
      },
      {
        title: 'Vos droits',
        paragraphs: [
          'Vous pouvez demander l’accès, la rectification ou l’effacement des données qui vous concernent, et vous opposer à leur traitement. Écrivez via la page /contact ou à l’adresse de contact indiquée dans les mentions légales.',
          'Une réponse est apportée sous 30 jours. Pour une demande de retrait d’un extrait vous citant, le traitement est accéléré.',
        ],
        note: 'Les durées de conservation, la base légale et la liste des sous-traitants sont détaillées dans la politique de confidentialité (/legal/confidentialite) et sur /legal/sous-traitants.',
      },
    ],
  },
  {
    slug: 'facturation',
    title: 'Facturation, paiement et abonnements',
    excerpt:
      'Ce que couvrent les offres Pro et Agence, leur prix HT, la TVA ajoutée au paiement et comment le paiement sécurisé par Whop fonctionne.',
    category: 'Compte et domaine',
    updated: '2026-12-24',
    readMinutes: 2,
    intro:
      'L’audit, le score et le rapport complet sont gratuits. Les offres Pro et Agence sont payantes, mensuelles, sans engagement, et réglées en ligne par Whop.',
    sections: [
      {
        title: 'Ce qui est gratuit aujourd’hui',
        bullets: [
          'L’audit d’un site public et son score daté.',
          'Le rapport complet : sept sous-scores, les 23 critères, chaque preuve citée et le plan d’action.',
          'Le badge public SVG, le rapport public associé et le suivi de 3 sites avec un compte gratuit.',
        ],
      },
      {
        title: 'Les offres payantes',
        bullets: [
          'Pro — 19 € HT / mois (HT, TVA ajoutée au paiement) : plus de 3 sites, audits illimités, suivi automatique, comparatif concurrents, export PDF.',
          'Agence — 79 € HT / mois (HT, TVA ajoutée au paiement) : jusqu’à 10 sites clients, rapports à la marque de l’agence, vue multi-sites, suivi et comparaison.',
        ],
      },
      {
        title: 'Paiement et résiliation',
        paragraphs: [
          'Le paiement est opéré par Whop, prestataire de paiement sécurisé. Le bouton Pro ou Agence de la page /tarifs ouvre la page de paiement Whop ; Clairmark ne stocke aucune coordonnée bancaire.',
          'L’abonnement est mensuel, sans engagement, et résiliable à tout moment. La résiliation prend effet à la fin de la période déjà réglée, sans remboursement au prorata. Les particuliers disposent de leur droit de rétractation de 14 jours. Le détail est dans les conditions de vente (/legal/cgv).',
        ],
        note: 'Après le paiement, votre espace /app affiche l’offre active. Une question sur un prélèvement ? Écrivez via /contact, sujet « Facturation et offres payantes ».',
      },
    ],
  },
  {
    slug: 'score-critique',
    title: 'Que faire d’un score critique ?',
    excerpt:
      'Un score inférieur à 50 n’est pas une sanction. Cinq actions simples, classées par effort, pour remonter la pente en quelques jours.',
    category: 'Comprendre le score',
    updated: '2026-12-24',
    readMinutes: 4,
    intro:
      'Un score critique signifie qu’un visiteur qui découvre votre site trouve peu de preuves vérifiables, ou les trouve trop tard. C’est une bonne nouvelle : les critères concernés se corrigent souvent sans refonte.',
    sections: [
      {
        title: 'Semaine 1 : les corrections à effort faible',
        bullets: [
          'Ajoutez un témoignage court avec prénom, fonction et entreprise sous votre titre principal.',
          'Affichez une adresse e-mail sur votre domaine, et si possible un téléphone ou une adresse postale.',
          'Complétez la page mentions légales : forme juridique, immatriculation, adresse, responsable de la publication.',
          'Vérifiez que chaque lien du pied de page mène à une page qui existe (tarifs, clients, contact, confidentialité).',
        ],
      },
      {
        title: 'Semaine 2 : l’authenticité',
        paragraphs: [
          'Demandez à deux ou trois clients l’autorisation d’afficher leur nom, leur fonction, une photo et la date de recueil. Ajoutez un lien vers leur profil LinkedIn ou une plateforme d’avis.',
          'Si vous n’avez pas encore de clients, montrez ce que vous pouvez prouver : résultats de tests, engagements de conception, essai gratuit sans carte bancaire, présence réelle de l’équipe.',
        ],
      },
      {
        title: 'Semaine 3 et 4 : la transparence et la preuve d’autorité',
        paragraphs: [
          'Publiez une page « avis » qui explique comment vous recueillez et contrôlez les témoignages. Reliez vos logos clients à des études de cas courtes avec un chiffre.',
          'Ajoutez au moins une étude de cas chiffrée : situation de départ, action, résultat mesuré. Deux valent mieux qu’une.',
        ],
      },
      {
        title: 'Puis relancez l’audit',
        paragraphs: [
          'Relancez l’audit après chaque lot de corrections. Le score est daté : c’est la progression entre deux dates qui prouve vos progrès.',
        ],
        note: 'Ne modifiez jamais un badge à la main et n’affichez pas un score périmé. Laissez le badge se mettre à jour via un nouvel audit, et retirez-le tant que le score ne vous convient pas.',
      },
    ],
  },
  {
    slug: 'widget-auto-actualise',
    title: 'Installer le widget auto-actualisé',
    excerpt:
      'Un badge qui suit automatiquement le dernier audit terminé du site, sans recoller le code à chaque audit.',
    category: 'Badge et rapport',
    updated: '2026-12-24',
    readMinutes: 2,
    intro:
      'Le widget auto-actualisé est disponible pour les offres Pro et Agence. Il affiche toujours le score le plus récent du site, sans intervention manuelle.',
    sections: [
      {
        title: 'Récupérer le code',
        paragraphs: [
          'Dans votre espace, ouvrez un site suivi. Si votre offre est Pro ou Agence, la section « Widget auto-actualisé » affiche le code à copier.',
        ],
        bullets: [
          'Collez le code une seule fois sur votre site (pied de page ou en-tête).',
          'Le script crée lui-même son emplacement et rend dans un Shadow DOM : aucun style du site hôte ne le casse.',
          'Aucun cookie ni localStorage n’est utilisé.',
        ],
      },
      {
        title: 'Comment il se met à jour',
        paragraphs: [
          'Le widget vérifie l’ETag toutes les 15 minutes et à chaque retour sur l’onglet. Il se met en pause s’il n’est pas visible. Si l’audit a plus de 90 jours, il affiche « À actualiser ».',
        ],
      },
      {
        title: 'Renouveler la clé',
        paragraphs: [
          'Le bouton « Renouveler la clé » invalide l’ancienne clé et en génère une nouvelle. Un site gratuit n’a pas de clé et voit l’écran d’offre Pro à la place.',
        ],
      },
    ],
  },
];

export const HELP_BY_SLUG: ReadonlyMap<string, Article> = new Map(HELP_ARTICLES.map((a) => [a.slug, a]));
