import type { Article, ChangelogEntry } from './types';

/** Blog Clairmark : conseils pratiques sur la preuve sociale (3 articles). */
export const BLOG_ARTICLES: Article[] = [
  {
    slug: 'citation-cachee-en-bas-de-page',
    title: 'Votre meilleure citation est probablement cachée en bas de page',
    seoTitle: 'Votre meilleure citation est cachée en bas de page',
    excerpt:
      'La plupart des sites SaaS réservent leurs témoignages à une section « Ils nous font confiance » située après les tarifs. Trop tard pour le visiteur qui doute.',
    category: 'Preuve visible',
    updated: '2026-12-18',
    readMinutes: 5,
    intro:
      'Un visiteur qui arrive sur votre site se pose trois questions dans les dix premières secondes : est-ce que c’est pour moi, est-ce que ça marche, et est-ce que je peux vous faire confiance. Votre meilleure citation devrait répondre à la troisième avant qu’il ait à faire défiler la page.',
    sections: [
      {
        title: 'Le premier écran décide de la lecture',
        paragraphs: [
          'Sur mobile, le premier écran représente environ 650 pixels de haut. Il contient votre logo, votre titre, deux ou trois lignes et un bouton. Si la première preuve sociale arrive au troisième écran, une partie des visiteurs ne la verra jamais.',
          'La grille v3 a réduit la mise en page à deux critères légers : la preuve au premier écran ne pèse qu’un point sur 100. Elle reste utile au visiteur : une citation courte avec prénom, fonction et entreprise, ou une note agrégée (« 4,8/5 sur 120 avis »), suffit.',
        ],
      },
      {
        title: 'Pourquoi les équipes repoussent leurs témoignages',
        bullets: [
          'Par habitude : la mise en page classique place la preuve après les fonctionnalités.',
          'Par crainte de « surcharger » le premier écran.',
          'Parce que le témoignage est long et ne rentre pas dans une colonne.',
        ],
        paragraphs: [
          'La correction ne demande pas de refonte. Une citation de 15 à 25 mots avec son attribution, placée sous le titre ou à côté du bouton principal, tient dans une carte discrète. Le visiteur qui hésite la lit, les autres l’ignorent.',
        ],
      },
      {
        title: 'Le placer près du bouton, pas dans une page dédiée',
        paragraphs: [
          'Une page « Témoignages » complète est utile, mais elle ne sert que ceux qui la visitent. Le moment où le doute est le plus fort, c’est quand le doigt hésite au-dessus du bouton « Demander une démo » ou « Essayer gratuitement ». Une citation à cet endroit pèse plus qu’une page entière de citations.',
          'La grille v3 ne mesure plus la proximité avec le bouton : elle privilégie le volume de témoignages, les noms, les preuves enrichies, les dates et la source tierce identifiable (Trustpilot, G2, Product Hunt, Google ou widget). Placer une citation près du bouton reste un bon réflexe de conversion.',
        ],
      },
      {
        title: 'Un test simple à faire aujourd’hui',
        bullets: [
          'Ouvrez votre site sur un téléphone, sans compter les éléments : il faut combien de défilements pour voir la première preuve ?',
          'Demandez à une personne extérieure ce qu’elle a retenu du premier écran.',
          'Déplacez une seule citation sous votre titre principal, puis relancez un audit pour comparer le critère.',
        ],
        note: 'Ne multipliez pas les citations sur le premier écran. Une seule, courte et attribuée, est plus crédible qu’un mur de logos et de citations qui fait perdre le fil.',
      },
    ],
  },
  {
    slug: 'temoignages-anonymes',
    title: '« Un client satisfait » : ce que coûtent vraiment les témoignages anonymes',
    seoTitle: 'Témoignages anonymes : ce qu’ils coûtent vraiment',
    excerpt:
      'Une citation sans nom ni fonction rassure moins qu’une absence de citation. La grille v3 valorise les témoignages nominatifs (6 points) et les preuves enrichies (4 points) : une citation anonyme ne rapporte presque rien.',
    category: 'Authenticité',
    updated: '2026-12-10',
    readMinutes: 5,
    intro:
      'Beaucoup de sites affichent des citations du type « Super outil, on l’adore ! » sans dire qui parle. L’intention est bonne. L’effet est souvent inverse : le lecteur se demande si la phrase a été écrite par un client ou par l’équipe elle-même.',
    sections: [
      {
        title: 'Trois éléments transforment une citation en preuve',
        bullets: [
          'Un nom complet et une fonction, avec l’entreprise si possible : « Marie Dupont, Directrice des opérations chez Acme ».',
          'Un moyen de vérifier : un lien vers le profil LinkedIn, le site de l’entreprise ou sa page d’avis public.',
          'Une date : mois et année suffisent. Une citation de 2022 lue en 2026 demande au visiteur un effort qu’il ne fera pas.',
        ],
        paragraphs: [
          'La grille v3 consacre 24 points au pilier Témoignages et avis : 6 pour le volume, 6 pour les témoignages nominatifs, 4 pour les preuves enrichies (photo, vidéo ou lien vérifiable), 3 pour les dates et 5 pour une source tierce identifiable (Trustpilot, G2, Product Hunt, Google ou widget).',
        ],
      },
      {
        title: 'Pourquoi les clients acceptent plus souvent qu’on ne le croit',
        paragraphs: [
          'Le blocage est souvent dans la demande, pas dans l’accord. Une demande vague (« avez-vous un avis à donner ? ») produit une réponse vague. Une demande précise (« accepteriez-vous que nous affichions votre nom, votre fonction et une phrase sur le temps gagné ? ») produit une réponse exploitable.',
          'Proposez de montrer la citation avant publication. Laissez le client demander un retrait à tout moment. Certains refuseront le nom complet : proposez alors le prénom, la fonction et l’industrie, jamais l’anonymat total.',
        ],
      },
      {
        title: 'Et les photos ?',
        paragraphs: [
          'Une photo augmente fortement la crédibilité perçue, mais elle se demande aussi. Un portrait professionnel fourni par le client dépanne très bien ; une photo de banque d’images qui ne correspond pas à la personne citée est une faute.',
          'Sans photo, une vidéo courte ou une capture de message public (avec accord) donne un signal comparable : ce que le client a dit existe ailleurs que sur votre page.',
        ],
      },
      {
        title: 'Si vous n’avez pas encore de clients',
        paragraphs: [
          'Ne fabriquez pas de citations et n’achetez pas d’avis : cela se repère et détruit la confiance. Montrez ce qui est vérifiable : résultats de tests pilotes, engagement de remboursement, identité de l’équipe, page de contact réelle.',
          'Dès le premier client satisfait, demandez-lui la citation complète et datée. C’est le point de départ de tout le reste.',
        ],
      },
    ],
  },
  {
    slug: 'chiffres-qui-se-contredisent',
    title: '« Plus de 2 000 clients » sur l’accueil, « 500 clients » sur les tarifs',
    seoTitle: 'Chiffres qui se contredisent sur un site SaaS',
    excerpt:
      'Les chiffres publics se contredisent souvent sans qu’on s’en aperçoive. Un visiteur attentif le voit, et tout le reste de votre preuve sociale devient suspect.',
    category: 'Fraîcheur et cohérence',
    updated: '2026-12-02',
    readMinutes: 4,
    intro:
      'Un chiffre écrit sur une page d’accueil survit rarement à un changement d’offre. La page tarifs reprend un ancien texte, la page clients garde le chiffre d’origine, et personne ne fait le rapprochement.',
    sections: [
      {
        title: 'Pourquoi c’est un problème',
        paragraphs: [
          'Un visiteur qui compare deux pages et trouve deux nombres différents pour la même chose ne peut plus croire aucun des deux. Le doute ne porte pas seulement sur le chiffre : il s’étend à vos témoignages et à vos résultats.',
          'La grille v3 ne compare plus les chiffres entre pages : elle vérifie la cohérence entre la promesse d’accueil et l’offre (5 points) et les preuves de résultats chiffrés (6 points). Un chiffre contradictoire reste un signal d’alerte pour l’acheteur.',
        ],
      },
      {
        title: 'Les endroits où les chiffres se cachent',
        bullets: [
          'Le titre ou le sous-titre de la page d’accueil.',
          'La section tarifs et les questions fréquentes.',
          'Le pied de page et les pages de mentions légales (anciennes versions).',
          'Les études de cas et les présentations téléchargeables.',
        ],
      },
      {
        title: 'Une méthode simple pour remettre de l’ordre',
        bullets: [
          'Listez tous les chiffres publics : clients, utilisateurs, pays, notes, années. Pour chacun, notez la source et la date.',
          'Choisissez une seule valeur par indicateur, avec une formulation stable (« plus de 500 clients actifs, au 1er décembre 2026 »).',
          'Remplacez partout, y compris dans le pied de page et les anciens articles de blog.',
          'Relisez après chaque nouveau palier : un chiffre annoncé une seule fois est une promesse, un chiffre daté est une preuve.',
        ],
      },
      {
        title: 'Et les faux chiffres ronds ?',
        paragraphs: [
          '« 10 000 utilisateurs » quand on en compte 40 se remarque vite quand la page produit en cite 3. Mieux vaut un petit chiffre exact qu’un grand chiffre invérifiable. Un chiffre précis (« 47 équipes ») sonne plus vrai qu’un chiffre rond, tant qu’il est exact.',
        ],
        note: 'La cohérence ne se joue pas seulement entre vos pages : si vous citez une note agrégée, elle doit correspondre à la plateforme que vous nommez.',
      },
    ],
  },
];

/** Guides pratiques (2 guides réels). */
export const GUIDES: Article[] = [
  {
    slug: 'rendre-ses-temoignages-credibles',
    title: 'Rendre ses témoignages crédibles : le guide en sept étapes',
    seoTitle: 'Rendre ses témoignages crédibles : guide en 7 étapes',
    excerpt:
      'De la demande au client jusqu’à l’intégration sur le site : un guide complet pour transformer des citations vagues en preuves vérifiables.',
    category: 'Guide pratique',
    updated: '2026-12-20',
    readMinutes: 9,
    intro:
      'Ce guide part du principe que vous avez quelques clients satisfaits et peu de temps. Il reprend les critères des piliers Témoignages et avis et Qualité du service de la grille v3, dans l’ordre où ils se corrigent le plus facilement.',
    sections: [
      {
        title: '1. Choisissez le bon client et le bon moment',
        paragraphs: [
          'Le meilleur témoignage ne vient pas toujours du plus gros client. Il vient de celui qui a obtenu un résultat mesurable et qui accepte d’être nommé. Le bon moment est juste après un succès dont vous pouvez parler ou juste après un renouvellement.',
          'Préparez une liste de trois à cinq clients récents. Pour chacun, écrivez en une phrase le résultat qu’ils ont obtenu : c’est la matière première de la citation.',
        ],
      },
      {
        title: '2. Faites une demande précise',
        paragraphs: [
          'Écrivez un message court qui dit ce que vous allez afficher : nom, fonction, entreprise, photo ou non, lien vers leur profil. Expliquez où ce sera visible et combien de temps vous comptez le garder.',
          'Une bonne demande laisse le client maître de ce qu’il accepte. Un e-mail de cinq lignes obtient plus de réponses qu’un long questionnaire.',
        ],
        note: 'Demande type : « Puis-je afficher “Prénom Nom, fonction chez Entreprise” avec une phrase de votre choix sur ce que vous ont apporté les six dernières semaines ? Je vous montrerai la citation avant publication et vous pourrez me demander de la retirer à tout moment. »',
      },
      {
        title: '3. Posez deux questions, pas dix',
        bullets: [
          'Quel était votre problème avant ?',
          'Qu’est-ce qui a changé, avec un chiffre si possible ?',
        ],
        paragraphs: [
          'Vous n’écrivez pas le témoignage à leur place : vous partez de leurs mots et vous ne gardez que la phrase la plus concrète. Les clients ont tendance à être trop gentils ; cherchez une phrase avec un avant, un après et un chiffre.',
        ],
      },
      {
        title: '4. Recueillez les éléments de vérification',
        bullets: [
          'Le lien vers le profil LinkedIn du client ou le site de son entreprise.',
          'La date de recueil : mois et année au minimum.',
          'Si possible une photo professionnelle fournie par le client, ou une vidéo de 30 secondes.',
        ],
      },
      {
        title: '5. Intégrez la citation au bon endroit',
        paragraphs: [
          'Une citation courte près du bouton principal sur l’accueil, une section « Ce que disent nos clients » avec deux ou trois citations attribuées, et une page dédiée pour l’ensemble. Sur mobile, gardez les citations sous 250 caractères.',
          'Si vous utilisez une note agrégée (par exemple 4,8/5), nommez la plateforme et le nombre d’avis.',
        ],
      },
      {
        title: '6. Reliez logos et témoignages à des preuves',
        paragraphs: [
          'Un mur de logos sans lien est une décoration. Chaque logo doit renvoyer vers quelque chose : une citation, une étude de cas ou une fiche client. Cette exigence vaut jusqu’à 6 points dans le pilier Autorité.',
          'Écrivez au moins deux études de cas courtes (une page chacune) : situation de départ, action décrite simplement, résultat chiffré.',
        ],
      },
      {
        title: '7. Désenez et expliquez votre méthode',
        paragraphs: [
          'Affichez la date de recueil de chaque citation et rafraîchissez les plus anciennes tous les douze mois. Expliquez en trois phrases comment vous recueillez et contrôlez les avis, et ce que vous faites des demandes de retrait.',
          'La grille v3 donne 3 points aux témoignages datés et 5 points à une source d’avis tierce identifiable (Trustpilot, G2, Product Hunt, Google ou widget). Ce n’est pas du marketing : c’est ce qui distingue une preuve d’une affirmation.',
        ],
      },
    ],
  },
  {
    slug: 'expliquer-sa-methode-davis',
    title: 'Expliquer sa méthode de collecte et de contrôle des avis',
    seoTitle: 'Expliquer sa méthode de collecte et de contrôle des avis',
    excerpt:
      'Un paragraphe clair sur « comment nos avis sont recueillis » vaut jusqu’à 6 points, et rassure le visiteur. Modèle rédactionnel et exemples.',
    category: 'Guide pratique',
    updated: '2026-12-14',
    readMinutes: 7,
    intro:
      'Les plateformes d’avis ont leurs propres règles de vérification. Pour vos témoignages sur votre site, il n’y en a aucune par défaut. Dire en quelques phrases comment ils sont collectés et contrôlés change la façon dont ils sont lus.',
    sections: [
      {
        title: 'Pourquoi une méthode ?',
        paragraphs: [
          'Un visiteur ne sait pas d’où viennent les citations qu’il lit. Est-ce une sélection des meilleurs retours ? Un texte réécrit par l’équipe ? Le résultat d’un sondage de satisfaction ? Sans réponse, il suppose le pire.',
          'La grille v3 récompense surtout la présence d’une source tierce identifiable (5 points) et des témoignages nominatifs, datés et enrichis. Expliquer votre méthode reste utile au visiteur, même si ce n’est plus un critère distinct.',
        ],
      },
      {
        title: 'Ce que la méthode doit dire',
        bullets: [
          'D’où viennent les témoignages : demandés après un usage, recueillis lors d’un entretien, issus d’une plateforme tierce.',
          'Ce qui est contrôlé : qu’il s’agit bien d’un client actif ou passé, que le nom et la fonction sont exacts.',
          'Ce qui est modifié : par exemple uniquement la longueur ou l’orthographe, jamais le fond, toujours avec l’accord du client.',
          'Ce qui ne se fait pas : aucun avis acheté, aucun texte rédigé par l’équipe à la place du client.',
          'Comment demander une correction ou un retrait.',
        ],
      },
      {
        title: 'Un modèle à adapter',
        paragraphs: [
          '« Nos témoignages sont recueillis directement auprès de clients après au moins un mois d’utilisation. Nous vérifions chaque citation auprès du client avant publication et nous ne réécrivons pas ses mots. Les citations sont datées et retirées sur simple demande. Aucun avis n’est acheté ni rémunéré. »',
          'Ce paragraphe de 45 mots suffit s’il est vrai. Adaptez-le à votre pratique réelle : si vous modifiez l’orthographe, dites-le.',
        ],
      },
      {
        title: 'Où l’afficher',
        paragraphs: [
          'Trois endroits fonctionnent : une page « Avis » qui rassemble les témoignages et la méthode en tête de page, un encadré en bas de la section témoignages de l’accueil, et les mentions légales ou les CGU pour la partie conservation.',
          'Ajoutez un lien depuis chaque citation vers la méthode ou dans le même encadré. Le visiteur qui veut vérifier doit y arriver en un clic.',
        ],
      },
      {
        title: 'Quand vous utilisez une plateforme tierce',
        paragraphs: [
          'Si vos avis viennent de Trustpilot, G2 ou Capterra, dites-le et donnez le lien vers votre page sur la plateforme. La vérification vient de la plateforme : votre méthode consiste alors à expliquer comment vous sollicitez les clients et comment vous répondez aux avis négatifs.',
        ],
        note: 'Ne laissez jamais un badge ou une mention temporaire laisser croire à un contrôle que vous ne faites pas. Une méthode vraie mais imparfaite vaut mieux qu’une promesse invérifiable.',
      },
    ],
  },
];

export const BLOG_BY_SLUG: ReadonlyMap<string, Article> = new Map(BLOG_ARTICLES.map((a) => [a.slug, a]));
export const GUIDES_BY_SLUG: ReadonlyMap<string, Article> = new Map(GUIDES.map((a) => [a.slug, a]));

/** Nouveautés produit (ordre antéchronologique). */
export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '24.12.2026',
    version: 'Grille v4',
    title: 'Grille v4 : ce qui compte vraiment pour un SaaS',
    items: [
      'Sept piliers pondérés (18 / 26 / 14 / 10 / 9 / 11 / 12) : Promesse et offre, Preuve sociale, Crédibilité de l’éditeur, Transparence et confiance, Cookies et vie privée, Sécurité et données, Expérience et parcours.',
      'Vingt-trois critères : promesse claire, offre et tarifs lisibles, essai, avis tiers vérifiables (Trustpilot, G2, Product Hunt, Google), note et volume, témoignages attribués, résultats chiffrés et logos. Les critères peu utiles (pays, mentions légales substantielles, étapes numérotées, remboursement obligatoire, garanties) sont retirés.',
      'Poids adaptés au type de site détecté (SaaS, e-commerce, agence, local, générique) ; un critère impossible à mesurer sort du dénominateur au lieu de compter zéro ; le rendu navigateur lit les sites en JavaScript ; les grilles v2 et v3 restent archivées dans grid_versions.',
    ],
  },
  {
    date: '23.12.2026',
    version: 'Grille v3',
    title: 'Grille v3 orientée confiance et qualité',
    items: [
      'Six piliers pondérés (22 / 24 / 22 / 14 / 16 / 2) : Crédibilité de l’éditeur, Témoignages et avis, Qualité du service, Cookies et vie privée, Sécurité et données, Mise en page secondaire.',
      'Vingt-six critères : en-têtes HTTP réels, traceurs avant consentement, preuves de résultats, remboursement, garanties ; la mise en page ne pèse que 2 points.',
      'Chaque critère cite sa preuve réelle ou indique « non mesuré ». La grille v2 reste archivée dans grid_versions et n’est pas modifiée.',
    ],
  },
  {
    date: '23.12.2026',
    version: 'Grille v2',
    title: 'Publication de la grille de score v2',
    items: [
      'Cinq piliers pondérés (29 / 26 / 15 / 16 / 14) : Preuve visible, Preuves réelles, Autorité, Fraîcheur et cohérence, Confiance et transparence.',
      'Vingt-et-un critères publics, avec leurs points, la preuve attendue et un exemple de correction.',
      'Seuils : Solide 70-100, À renforcer 40-69, Critique 0-39. Toute évolution donne lieu à une nouvelle version datée.',
    ],
  },
  {
    date: '22.12.2026',
    version: 'Grille v1',
    title: 'Publication de la grille de score v1',
    items: [
      'Cinq piliers de 20 points et dix-huit critères publics.',
      'Seuils : Solide 75-100, À renforcer 50-74, Critique 0-49.',
    ],
  },
  {
    date: '22.12.2026',
    version: 'Socle 0.1',
    title: 'Parcours d’essai, rapport public et badge daté',
    items: [
      'Audit d’une URL publique : jusqu’à quatre pages lues, en respectant robots.txt.',
      'Protection contre les adresses internes, délais et tailles de réponse limités.',
      'Rapport gratuit avec trois freins prioritaires, rapport public complet et badge SVG daté, « à actualiser » après 90 jours.',
      'Deux analyses d’un même site inchangé donnent exactement le même score.',
    ],
  },
  {
    date: '22.12.2026',
    version: 'Pages publiques',
    title: 'Méthode, tarifs, aide, ressources et pages légales',
    items: [
      'Méthode et historique de la grille, fonctionnalités détaillées, tarifs annoncés sans paiement.',
      'Centre d’aide en huit articles, blog, guides et pages légales en cours de validation juridique.',
      'Formulaire de contact qui enregistre réellement les demandes.',
    ],
  },
];
