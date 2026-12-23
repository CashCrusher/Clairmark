import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { Prose } from '@/components/Prose';
import { SiteShell } from '@/components/SiteHeader';
import { HELP_ARTICLES, HELP_BY_SLUG } from '@/content/help';
import { formatLongDate } from '@/lib/format';
import { JsonLd } from '@/components/JsonLd';
import { jsonLdArticle, pageMetadata } from '@/lib/seo';

export const dynamicParams = false;

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ article: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ article: string }> }): Promise<Metadata> {
  const { article } = await params;
  const found = HELP_BY_SLUG.get(article);
  if (!found) return { title: 'Article introuvable', robots: { index: false, follow: false } };
  return pageMetadata({
    title: `${found.title} — Aide`,
    description: found.excerpt,
    path: `/aide/${found.slug}`,
    type: 'article',
    updated: found.updated,
  });
}

export default async function HelpArticlePage({ params }: { params: Promise<{ article: string }> }) {
  const { article } = await params;
  const doc = HELP_BY_SLUG.get(article);
  if (!doc) notFound();
  const related = HELP_ARTICLES.filter((a) => a.slug !== doc.slug && a.category === doc.category).slice(0, 3);
  const more = HELP_ARTICLES.filter((a) => a.slug !== doc.slug && !related.includes(a)).slice(0, 3);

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
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/aide', label: 'Aide' }, { label: doc.title }]}
          path={`/aide/${doc.slug}`}
          eyebrow={doc.category}
          title={doc.title}
          compact
        >
          <p className="cm-meta">
            <span>{doc.readMinutes} min de lecture</span>
            <span>Mis à jour le {formatLongDate(doc.updated)}</span>
          </p>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Prose intro={doc.intro} sections={doc.sections} />

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">La réponse n’est pas là ?</h2>
            <p>Écrivez-nous via la page contact : nous répondons en général sous deux jours ouvrés.</p>
            <div className="cm-row">
              <Link href="/contact" className={buttonClass('primary')}>
                Contacter Clairmark
              </Link>
              <Link href="/aide" className={buttonClass('secondary')}>
                Tous les articles d’aide
              </Link>
            </div>
          </Card>

          <div className="cm-stack" style={{ gap: 12 }}>
            <h2 className="cm-h2">À lire ensuite</h2>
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
                      {item.title}
                    </span>
                    <span className="cm-link-card__more">Lire →</span>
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
