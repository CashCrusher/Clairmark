import type { MetadataRoute } from 'next';
import { absoluteUrl, siteUrl } from '@/lib/seo';

/**
 * robots.txt : tout le contenu public est explorable.
 * Les espaces privés et techniques sont interdits. Les rapports publics, badges et
 * résultats d'audit ne sont pas interdits ici : ils portent une balise `noindex, follow`
 * pour que les moteurs voient la consigne sans explorer de données client.
 */
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/app', '/app/', '/admin', '/admin/', '/api/', '/auth/', '/captures/'],
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: siteUrl(),
  };
}
