import { HELP_ARTICLES } from '@/content/help';
import { LEGAL_DOCS } from '@/content/legal';
import { BLOG_ARTICLES, GUIDES } from '@/content/resources';
import { CRITERIA, GRID_LABEL, GRID_VERSION, PILLARS } from '@/lib/clairmark/grid-v4';
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, siteUrl } from '@/lib/seo';

/**
 * /llms.txt : index lisible par les modèles de langage (ChatGPT, Perplexity, Gemini…).
 * Chaque entrée tient sur une ligne : titre, URL absolue, phrase de description factuelle.
 * Le contenu est généré depuis les vraies données du site (aucune liste à maintenir en double).
 */
export const dynamic = 'force-dynamic';

interface Entry {
  path: string;
  title: string;
  description: string;
}

const PAGES: Entry[] = [
  {
    path: '/',
    title: 'Accueil',
    description: 'Clairmark audite un site SaaS avec une grille orientée confiance et qualité : 23 critères, un score sur 100, un plan d’action daté.',
  },
  {
    path: '/methode',
    title: 'Méthode et grille de score v3',
    description: 'Les sept piliers pondérés (22/24/22/14/16/2), les 23 critères publics, les preuves réelles, les en-têtes HTTP, les traceurs et ce que le score ne mesure pas.',
  },
  {
    path: '/methode/historique',
    title: 'Historique de la grille',
    description: 'Versions datées de la grille : v3 du 23.12.2026 en vigueur, v2 du 23.12.2026 et v1 du 22.12.2026 archivées.',
  },
  {
    path: '/fonctionnalites',
    title: 'Fonctionnalités',
    description: 'Les briques de Clairmark : score sur 100, badge public daté, suivi des progrès et comparaison concurrents.',
  },
  {
    path: '/fonctionnalites/score',
    title: 'Score sur 100',
    description: 'Comment lire le score : sept sous-scores pondérés, 23 critères, trois freins prioritaires et preuves citées.',
  },
  {
    path: '/fonctionnalites/suivi',
    title: 'Suivi des progrès',
    description: 'Plusieurs audits datés sur un même site, l’évolution des sept piliers et les corrections qui font bouger le score — annoncé dans l’offre Pro.',
  },
  {
    path: '/fonctionnalites/concurrents',
    title: 'Comparaison concurrents',
    description: 'Comparer sa preuve sociale à celle de ses concurrents sur la même grille v4, sans classement inventé — annoncé dans l’offre Pro.',
  },
  {
    path: '/fonctionnalites/badge',
    title: 'Badge public daté',
    description: 'Badge SVG neutre et daté, non modifiable, qui renvoie vers le rapport public et affiche « à actualiser » après 90 jours.',
  },
  {
    path: '/tarifs',
    title: 'Tarifs',
    description: 'Rapport complet gratuit ; Pro 19 € HT / mois et Agence 79 € HT / mois (HT, TVA ajoutée au paiement), paiement sécurisé par Whop, résiliable, sans engagement.',
  },
  {
    path: '/agences',
    title: 'Offre agences',
    description: 'Offre Agence à 79 € HT / mois (HT, TVA ajoutée au paiement) : jusqu’à 10 sites clients, rapports à la marque de l’agence, suivi et comparaison.',
  },
  {
    path: '/audit',
    title: 'Auditer mon site',
    description: 'Lancer gratuitement un audit de preuve sociale : quatre pages lues au maximum, score daté, aucun compte requis.',
  },
  {
    path: '/exemple-de-rapport',
    title: 'Exemple de rapport',
    description: 'Rapport complet d’illustration pour un site fictif : score, sept piliers, preuves citées et pistes de correction.',
  },
  {
    path: '/aide',
    title: 'Centre d’aide',
    description: 'Des réponses courtes sur l’audit, la lecture du score, le badge, la contestation, les données et la facturation.',
  },
  {
    path: '/audit-impossible',
    title: 'Audit impossible',
    description: 'Pourquoi un audit peut échouer (site inaccessible, robots.txt, délai, adresse privée) et comment corriger.',
  },
  {
    path: '/ressources',
    title: 'Ressources',
    description: 'Blog, guides pratiques et journal des versions pour rendre la preuve sociale de son site SaaS crédible.',
  },
  {
    path: '/ressources/blog',
    title: 'Blog',
    description: 'Articles pratiques sur la preuve sociale : citations visibles, témoignages attribués, chiffres cohérents.',
  },
  {
    path: '/ressources/nouveautes',
    title: 'Nouveautés',
    description: 'Journal daté des versions de Clairmark et de la grille de score : ce qui est livré, sans annonce prématurée.',
  },
  {
    path: '/ressources/guides',
    title: 'Guides pratiques',
    description: 'Guides complets pour rendre ses témoignages crédibles et expliquer sa méthode de collecte et de contrôle des avis.',
  },
  {
    path: '/a-propos',
    title: 'À propos',
    description: 'Qui édite Clairmark, ce que fait le service, où il est édité, depuis quand, comment le contacter et ce qu’il n’est pas.',
  },
  {
    path: '/contact',
    title: 'Contact',
    description: 'Écrire à Clairmark : question générale, offre agence, contestation, données personnelles ou facturation. E-mail : fcostalulu@gmail.com.',
  },
  {
    path: '/developpeurs',
    title: 'Développeurs',
    description: 'API publique annoncée mais pas encore disponible : ce qui est envisagé et les règles prévues.',
  },
  {
    path: '/statut',
    title: 'Statut du service',
    description: 'Ce qui fonctionne aujourd’hui, ce qui n’est pas encore ouvert et les limites connues de Clairmark.',
  },
  {
    path: '/legal',
    title: 'Informations légales',
    description: 'Mentions légales, CGU, CGV, confidentialité, cookies, sous-traitants et politique de contestation et retrait.',
  },
];

function line(entry: Entry): string {
  return `- [${entry.title}](${absoluteUrl(entry.path)}): ${entry.description}`;
}

export function GET(): Response {
  const lines: string[] = [];
  lines.push(`# ${SITE_NAME}`);
  lines.push('');
  lines.push(`> ${SITE_DESCRIPTION}`);
  lines.push('');
  lines.push(`Site served in English (default), French and Hebrew. Last updated: 2026-12-23. Contact : fcostalulu@gmail.com — ${absoluteUrl('/contact')}`);
  lines.push('');
  lines.push('## Pages principales');
  lines.push('');
  for (const entry of PAGES) lines.push(line(entry));
  lines.push('');
  lines.push('## Guides pratiques');
  lines.push('');
  for (const guide of GUIDES) {
    lines.push(line({ path: `/ressources/guides/${guide.slug}`, title: guide.title, description: guide.excerpt }));
  }
  lines.push('');
  lines.push('## Blog');
  lines.push('');
  for (const article of BLOG_ARTICLES) {
    lines.push(line({ path: `/ressources/blog/${article.slug}`, title: article.title, description: article.excerpt }));
  }
  lines.push('');
  lines.push('## Centre d’aide');
  lines.push('');
  for (const article of HELP_ARTICLES) {
    lines.push(line({ path: `/aide/${article.slug}`, title: article.title, description: article.excerpt }));
  }
  lines.push('');
  lines.push('## Informations légales');
  lines.push('');
  for (const doc of LEGAL_DOCS) {
    lines.push(line({ path: `/legal/${doc.slug}`, title: doc.title, description: doc.intro.split(/(?<=\.)\s/)[0] || doc.intro.slice(0, 160) }));
  }
  lines.push('');
  lines.push('## Pages non indexables (données client)');
  lines.push('');
  lines.push(`- Rapports publics d’audit : ${siteUrl()}/rapport/<id> — noindex, follow ; contient les constats d’un site audité.`);
  lines.push(`- Badges publics : ${siteUrl()}/badge/<id> — noindex, follow ; image SVG et code d’intégration d’un audit.`);
  lines.push(`- Résultats d’audit en cours : ${siteUrl()}/audit/<id> — noindex, follow.`);
  lines.push(`- Espaces privés : ${siteUrl()}/app et ${siteUrl()}/admin — interdits dans robots.txt.`);
  lines.push('');
  lines.push('## Faits vérifiables');
  lines.push('');
  lines.push(`- Grille en vigueur : ${GRID_LABEL} (${GRID_VERSION}), ${PILLARS.length} piliers pondérés (${PILLARS.map((p) => p.points).join('/')}), ${CRITERIA.length} critères, 100 points. La v2 (23.12.2026) et la v1 (22.12.2026) restent archivées sur /methode/historique.`);
  lines.push('- Chaque critère cite sa preuve réelle (extrait, en-tête HTTP, balise ou requête observée) ou indique « non mesuré » ; aucun point n’est deviné.');
  lines.push('- Seuils de lecture : Solide, À renforcer, Critique — détail et bornes sur /methode.');
  lines.push('- Service édité en France par Paul Dumas, particulier (aucune société constituée) ; offres Pro et Agence payables via Whop (paiement sécurisé, résiliable, sans engagement).');
  lines.push('- Les exemples d’audits réels citent le site, la date et l’extrait ; les exemples chiffrés d’illustration sont signalés comme fictifs.');
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}
