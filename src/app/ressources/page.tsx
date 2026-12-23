import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { BLOG_ARTICLES, GUIDES } from '@/content/resources';
import { formatLongDate } from '@/lib/format';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Ressources',
  description: 'Blog, guides pratiques et nouveautés Clairmark pour améliorer la preuve sociale de votre site SaaS.',
  path: '/ressources',
  updated: '2026-12-23',
});

export default function ResourcesHubPage() {
  const latestBlog = BLOG_ARTICLES[0];
  const latestGuide = GUIDES[0];
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Ressources' }]}
          path="/ressources"
          eyebrow="Ressources"
          title="Des conseils pour rendre votre preuve sociale crédible"
          lede="Trois articles et deux guides écrits à partir de nos critères de confiance et de qualité. Pas de tendances éphémères : des actions concrètes, testables, que vous pouvez vérifier avec un audit avant et après."
          compact
        />
      </div>

      <section className="cm-section cm-section--tight" aria-label="Ressources Clairmark">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-grid cm-grid--3">
            <Card className="cm-link-card">
              <Link href="/ressources/blog" className="cm-link-card" style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}>
                <span className="cm-pill">Blog</span>
                <h2 className="cm-h3">Le blog</h2>
                <p className="cm-muted">Analyses courtes : preuve visible, témoignages anonymes, chiffres qui se contredisent.</p>
                <span className="cm-small cm-muted">{BLOG_ARTICLES.length} articles · dernier : {latestBlog.title}</span>
                <span className="cm-link-card__more">Lire le blog →</span>
              </Link>
            </Card>
            <Card className="cm-link-card">
              <Link href="/ressources/guides" className="cm-link-card" style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}>
                <span className="cm-pill">Guides</span>
                <h2 className="cm-h3">Les guides pratiques</h2>
                <p className="cm-muted">Des méthodes complètes, étape par étape, pour collecter et présenter vos preuves.</p>
                <span className="cm-small cm-muted">{GUIDES.length} guides · dernier : {latestGuide.title}</span>
                <span className="cm-link-card__more">Voir les guides →</span>
              </Link>
            </Card>
            <Card className="cm-link-card">
              <Link href="/ressources/nouveautes" className="cm-link-card" style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}>
                <span className="cm-pill">Nouveautés</span>
                <h2 className="cm-h3">Ce qui a changé</h2>
                <p className="cm-muted">Les versions de la grille, les ajouts du produit et les corrections, datés.</p>
                <span className="cm-small cm-muted">Journal public, mis à jour à chaque version</span>
                <span className="cm-link-card__more">Lire les nouveautés →</span>
              </Link>
            </Card>
          </div>

          <div className="cm-stack" style={{ gap: 12 }}>
            <h2 className="cm-h2">Derniers articles</h2>
            <div className="cm-grid cm-grid--2">
              {BLOG_ARTICLES.slice(0, 2).map((article) => (
                <Card key={article.slug} className="cm-link-card">
                  <Link
                    href={`/ressources/blog/${article.slug}`}
                    className="cm-link-card"
                    style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}
                  >
                    <span className="cm-meta">
                      <span>{article.category}</span>
                      <span>{formatLongDate(article.updated)}</span>
                    </span>
                    <h3 className="cm-h3">{article.title}</h3>
                    <p className="cm-muted">{article.excerpt}</p>
                    <span className="cm-link-card__more">Lire l’article →</span>
                  </Link>
                </Card>
              ))}
            </div>
          </div>

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Mesurez avant et après</h2>
            <p>
              Tous ces conseils se vérifient avec la grille v3 : lancez un audit avant de modifier votre site, puis un autre
              après. Les scores sont datés, donc comparables.
            </p>
            <div className="cm-row">
              <Link href="/audit" className={buttonClass('primary')}>
                Auditer mon site
              </Link>
              <Link href="/methode" className={buttonClass('secondary')}>
                Lire la grille v3
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
