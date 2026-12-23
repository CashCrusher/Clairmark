import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { BLOG_ARTICLES } from '@/content/resources';
import { formatLongDate } from '@/lib/format';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Blog — preuve sociale pour SaaS',
  description: 'Conseils pratiques sur la preuve sociale : citations visibles, témoignages attribués, chiffres cohérents.',
  path: '/ressources/blog',
  updated: '2026-12-23',
});

export default function BlogIndexPage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/ressources', label: 'Ressources' }, { label: 'Blog' }]}
          path="/ressources/blog"
          eyebrow="Blog"
          title="Le blog Clairmark"
          lede="Des conseils, pas des prédictions. Chaque article part d’un critère de confiance et de qualité de la grille v3 et montre comment le corriger sur un vrai site."
          compact
        >
          <div className="cm-row">
            <Link href="/ressources/guides" className="cm-btn cm-btn--secondary">
              Guides pratiques
            </Link>
            <Link href="/ressources/nouveautes" className="cm-btn cm-btn--ghost">
              Nouveautés →
            </Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label="Articles du blog">
        <div className="cm-container cm-stack" style={{ gap: 16 }}>
          {BLOG_ARTICLES.map((article) => (
            <Card key={article.slug} className="cm-link-card">
              <Link
                href={`/ressources/blog/${article.slug}`}
                className="cm-link-card"
                style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}
              >
                <span className="cm-meta">
                  <span>{article.category}</span>
                  <span>{formatLongDate(article.updated)}</span>
                  <span>{article.readMinutes} min</span>
                </span>
                <h2 className="cm-h2" style={{ fontSize: 'clamp(1.25rem, 2.6vw, 1.6rem)' }}>
                  {article.title}
                </h2>
                <p className="cm-lede" style={{ fontSize: '1.0625rem' }}>
                  {article.excerpt}
                </p>
                <span className="cm-link-card__more">Lire l’article →</span>
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
