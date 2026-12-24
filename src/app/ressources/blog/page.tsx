import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { getBlogArticles } from '@/i18n/content';
import { formatLongDate } from '@/lib/format';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Blog — preuve sociale pour SaaS"),
  description: t("Conseils pratiques sur la preuve sociale : citations visibles, témoignages attribués, chiffres cohérents."),
  path: '/ressources/blog',
  updated: '2026-12-23',
  locale,
});
}

export default async function BlogIndexPage() {
  const { locale, t } = await getI18n();
  const BLOG_ARTICLES = getBlogArticles(locale);
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/ressources', label: 'Ressources' }, { label: 'Blog' }]}
          path="/ressources/blog"
          eyebrow={t("Blog")}
          title={t("Le blog Clairmark")}
          lede={t("Des conseils, pas des prédictions. Chaque article part d’un critère de confiance et de qualité de la grille v4 et montre comment le corriger sur un vrai site.")}
          compact
        >
          <div className="cm-row">
            <Link href="/ressources/guides" className="cm-btn cm-btn--secondary">
              {t("Guides pratiques")}{' '}</Link>
            <Link href="/ressources/nouveautes" className="cm-btn cm-btn--ghost">
              {t("Nouveautés →")}{' '}</Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label={t("Articles du blog")}>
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
                  <span>{formatLongDate(article.updated, locale)}</span>
                  <span>{article.readMinutes} min</span>
                </span>
                <h2 className="cm-h2" style={{ fontSize: 'clamp(1.25rem, 2.6vw, 1.6rem)' }}>
                  {t(article.title)}
                </h2>
                <p className="cm-lede" style={{ fontSize: '1.0625rem' }}>
                  {article.excerpt}
                </p>
                <span className="cm-link-card__more">{t("Lire l’article →")}</span>
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
