import type { MetadataRoute } from 'next';
import { HELP_ARTICLES } from '@/content/help';
import { LEGAL_DOCS } from '@/content/legal';
import { BLOG_ARTICLES, GUIDES } from '@/content/resources';
import { absoluteUrl, SITE_UPDATED } from '@/lib/seo';

/**
 * Sitemap généré depuis les vraies routes et les contenus (aide, blog, guides, légal).
 * Exclut volontairement : /app, /admin, /api, /auth, /rapport/*, /badge/*, /audit/*,
 * /captures et les pages d'état (paiement, maintenance, accès refusé…).
 * Les rapports publics, badges et résultats d'audit sont en noindex, follow.
 */
export const dynamic = 'force-dynamic';

interface RouteEntry {
  path: string;
  lastModified: string;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  priority: number;
}

const STATIC_ROUTES: RouteEntry[] = [
  { path: '/', lastModified: SITE_UPDATED, changeFrequency: 'weekly', priority: 1 },
  { path: '/methode', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.9 },
  { path: '/fonctionnalites', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.8 },
  { path: '/fonctionnalites/score', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.7 },
  { path: '/fonctionnalites/badge', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.7 },
  { path: '/fonctionnalites/suivi', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.6 },
  { path: '/fonctionnalites/concurrents', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.6 },
  { path: '/tarifs', lastModified: SITE_UPDATED, changeFrequency: 'weekly', priority: 0.9 },
  { path: '/agences', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.7 },
  { path: '/audit', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.9 },
  { path: '/exemple-de-rapport', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.7 },
  { path: '/methode/historique', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.6 },
  { path: '/aide', lastModified: SITE_UPDATED, changeFrequency: 'weekly', priority: 0.8 },
  { path: '/aide', lastModified: SITE_UPDATED, changeFrequency: 'weekly', priority: 0.8 },
  { path: '/audit-impossible', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.5 },
  { path: '/ressources', lastModified: SITE_UPDATED, changeFrequency: 'weekly', priority: 0.8 },
  { path: '/ressources/blog', lastModified: SITE_UPDATED, changeFrequency: 'weekly', priority: 0.7 },
  { path: '/ressources/guides', lastModified: SITE_UPDATED, changeFrequency: 'weekly', priority: 0.7 },
  { path: '/ressources/nouveautes', lastModified: SITE_UPDATED, changeFrequency: 'weekly', priority: 0.6 },
  { path: '/a-propos', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.7 },
  { path: '/contact', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.6 },
  { path: '/developpeurs', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.5 },
  { path: '/statut', lastModified: SITE_UPDATED, changeFrequency: 'weekly', priority: 0.5 },
  { path: '/legal', lastModified: SITE_UPDATED, changeFrequency: 'monthly', priority: 0.4 },
];

// Dédoublonnage défensif (une route = une entrée).
const STATIC_DEDUPED = Array.from(new Map(STATIC_ROUTES.map((r) => [r.path, r])).values());

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = STATIC_DEDUPED.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified: route.lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  for (const article of HELP_ARTICLES) {
    entries.push({
      url: absoluteUrl(`/aide/${article.slug}`),
      lastModified: article.updated,
      changeFrequency: 'monthly',
      priority: 0.6,
    });
  }
  for (const article of BLOG_ARTICLES) {
    entries.push({
      url: absoluteUrl(`/ressources/blog/${article.slug}`),
      lastModified: article.updated,
      changeFrequency: 'monthly',
      priority: 0.6,
    });
  }
  for (const guide of GUIDES) {
    entries.push({
      url: absoluteUrl(`/ressources/guides/${guide.slug}`),
      lastModified: guide.updated,
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }
  for (const doc of LEGAL_DOCS) {
    entries.push({
      url: absoluteUrl(`/legal/${doc.slug}`),
      lastModified: doc.updated,
      changeFrequency: 'yearly',
      priority: 0.3,
    });
  }

  return entries;
}
