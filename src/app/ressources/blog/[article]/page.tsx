import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { Prose } from '@/components/Prose';
import { SiteShell } from '@/components/SiteHeader';
import { BLOG_ARTICLES } from '@/content/resources';
import { getBlogArticle, getBlogArticles } from '@/i18n/content';
import { formatLongDate } from '@/lib/format';
import { JsonLd } from '@/components/JsonLd';
import { jsonLdArticle, pageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_ARTICLES.map((a) => ({ article: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ article: string }> }): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const { article } = await params;
  const found = getBlogArticle(locale, article);
  if (!found) return { title: t("Article introuvable"), robots: { index: false, follow: false } };
  return pageMetadata({
    title: found.seoTitle ?? `${found.title} — ${t('Blog')}`,
    description: found.excerpt,
    path: `/ressources/blog/${found.slug}`,
    type: 'article',
    updated: found.updated,
    locale,
  });
}

export default async function BlogArticlePage({ params }: { params: Promise<{ article: string }> }) {
  const { locale, t } = await getI18n();
  const { article } = await params;
  const doc = getBlogArticle(locale, article);
  if (!doc) notFound();
  const others = getBlogArticles(locale).filter((a) => a.slug !== doc.slug);

  return (
    <SiteShell>
      <JsonLd
        data={jsonLdArticle({
          title: doc.title,
          description: doc.excerpt,
          path: `/ressources/blog/${doc.slug}`,
          updated: doc.updated,
          section: doc.category,
          type: 'BlogPosting',
        })}
      />
      <div className="cm-container cm-narrow">
        <PageHead
          breadcrumb={[
            { href: '/', label: t('Accueil') },
            { href: '/ressources', label: t('Ressources') },
            { href: '/ressources/blog', label: t('Blog') },
            { label: doc.title },
          ]}
          path={`/ressources/blog/${doc.slug}`}
          eyebrow={doc.category}
          title={doc.title}
          compact
        >
          <p className="cm-meta">
            <span>{formatLongDate(doc.updated, locale)}</span>
            <span>{doc.readMinutes} {t('min de lecture')}</span>
            <span>{t("Conseils — blog Clairmark")}</span>
          </p>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Prose intro={doc.intro} sections={doc.sections} />

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Vérifiez où vous en êtes")}</h2>
            <p>
              {t("Cet article s’appuie sur la grille publique v3 · 23.12.2026. Un audit gratuit vous montre en quelques secondes quels critères sont déjà acquis sur votre site et lesquels freinent la confiance.")}{' '}</p>
            <div className="cm-row">
              <Link href="/audit" className={buttonClass('primary')}>
                {t("Auditer mon site")}{' '}</Link>
              <Link href="/methode" className={buttonClass('secondary')}>
                {t("Voir les critères")}{' '}</Link>
            </div>
          </Card>

          <div className="cm-stack" style={{ gap: 12 }}>
            <h2 className="cm-h2">{t("À lire aussi")}</h2>
            <div className="cm-grid cm-grid--2">
              {others.map((item) => (
                <Card key={item.slug} className="cm-link-card">
                  <Link
                    href={`/ressources/blog/${item.slug}`}
                    className="cm-link-card"
                    style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}
                  >
                    <span className="cm-caption cm-muted">{item.category}</span>
                    <span style={{ fontFamily: 'var(--cm-font-display)', fontWeight: 600, fontSize: '1.0625rem', lineHeight: 1.3 }}>
                      {t(item.title)}
                    </span>
                    <span className="cm-link-card__more">{t("Lire →")}</span>
                  </Link>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
