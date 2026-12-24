import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { Prose } from '@/components/Prose';
import { SiteShell } from '@/components/SiteHeader';
import { HELP_ARTICLES } from '@/content/help';
import { getHelpArticle, getHelpArticles } from '@/i18n/content';
import { formatLongDate } from '@/lib/format';
import { JsonLd } from '@/components/JsonLd';
import { jsonLdArticle, pageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const dynamicParams = false;

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ article: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ article: string }> }): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const { article } = await params;
  const found = getHelpArticle(locale, article);
  if (!found) return { title: t("Article introuvable"), robots: { index: false, follow: false } };
  return pageMetadata({
    title: `${found.title} — ${t('Aide')}`,
    description: found.excerpt,
    path: `/aide/${found.slug}`,
    type: 'article',
    updated: found.updated,
    locale,
  });
}

export default async function HelpArticlePage({ params }: { params: Promise<{ article: string }> }) {
  const { locale, t } = await getI18n();
  const { article } = await params;
  const doc = getHelpArticle(locale, article);
  if (!doc) notFound();
  const articles = getHelpArticles(locale);
  const related = articles.filter((a) => a.slug !== doc.slug && a.category === doc.category).slice(0, 3);
  const more = articles.filter((a) => a.slug !== doc.slug && !related.includes(a)).slice(0, 3);

  return (
    <SiteShell>
      <JsonLd
        data={jsonLdArticle({
          title: doc.title,
          description: doc.excerpt,
          path: `/aide/${doc.slug}`,
          updated: doc.updated,
          section: doc.category,
          type: 'TechArticle',
        })}
      />
      <div className="cm-container cm-narrow">
        <PageHead
          breadcrumb={[{ href: '/', label: t('Accueil') }, { href: '/aide', label: t('Aide') }, { label: doc.title }]}
          path={`/aide/${doc.slug}`}
          eyebrow={doc.category}
          title={doc.title}
          compact
        >
          <p className="cm-meta">
            <span>{t('{n} min de lecture', { n: doc.readMinutes })}</span>
            <span>{t("Mis à jour le")}{' '}{formatLongDate(doc.updated, locale)}</span>
          </p>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Prose intro={doc.intro} sections={doc.sections} />

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("La réponse n’est pas là ?")}</h2>
            <p>{t("Écrivez-nous via la page contact : nous répondons en général sous deux jours ouvrés.")}</p>
            <div className="cm-row">
              <Link href="/contact" className={buttonClass('primary')}>
                {t("Contacter Clairmark")}{' '}</Link>
              <Link href="/aide" className={buttonClass('secondary')}>
                {t("Tous les articles d’aide")}{' '}</Link>
            </div>
          </Card>

          <div className="cm-stack" style={{ gap: 12 }}>
            <h2 className="cm-h2">{t("À lire ensuite")}</h2>
            <div className="cm-grid cm-grid--2">
              {(related.length > 0 ? related : more).map((item) => (
                <Card key={item.slug} className="cm-link-card">
                  <Link
                    href={`/aide/${item.slug}`}
                    className="cm-link-card"
                    style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}
                  >
                    <span className="cm-caption cm-muted">{item.category}</span>
                    <span className="cm-h3" style={{ fontFamily: 'var(--cm-font-display)', fontWeight: 600, fontSize: '1.0625rem' }}>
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
