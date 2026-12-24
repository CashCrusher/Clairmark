import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { notFound } from 'next/navigation';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { Prose } from '@/components/Prose';
import { SiteShell } from '@/components/SiteHeader';
import { GUIDES } from '@/content/resources';
import { getGuide, getGuides } from '@/i18n/content';
import { formatLongDate } from '@/lib/format';
import { JsonLd } from '@/components/JsonLd';
import { jsonLdArticle, pageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((g) => ({ guide: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ guide: string }> }): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const { guide } = await params;
  const found = getGuide(locale, guide);
  if (!found) return { title: t("Guide introuvable"), robots: { index: false, follow: false } };
  return pageMetadata({
    title: found.seoTitle ?? `${found.title} — ${t('Guides')}`,
    description: found.excerpt,
    path: `/ressources/guides/${found.slug}`,
    type: 'article',
    updated: found.updated,
    locale,
  });
}

export default async function GuidePage({ params }: { params: Promise<{ guide: string }> }) {
  const { locale, t } = await getI18n();
  const { guide } = await params;
  const doc = getGuide(locale, guide);
  if (!doc) notFound();
  const others = getGuides(locale).filter((g) => g.slug !== doc.slug);

  return (
    <SiteShell>
      <JsonLd
        data={jsonLdArticle({
          title: doc.title,
          description: doc.excerpt,
          path: `/ressources/guides/${doc.slug}`,
          updated: doc.updated,
          section: doc.category,
          type: 'Article',
        })}
      />
      <div className="cm-container cm-narrow">
        <PageHead
          breadcrumb={[
            { href: '/', label: t('Accueil') },
            { href: '/ressources', label: t('Ressources') },
            { href: '/ressources/guides', label: t('Guides') },
            { label: doc.title },
          ]}
          path={`/ressources/guides/${doc.slug}`}
          eyebrow={doc.category}
          title={doc.title}
          compact
        >
          <p className="cm-meta">
            <span>{formatLongDate(doc.updated, locale)}</span>
            <span>{doc.readMinutes} {t('min de lecture')}</span>
            <span>{t("Guide pratique — conseils Clairmark")}</span>
          </p>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Prose intro={doc.intro} sections={doc.sections} toc />

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Passez du guide au score")}</h2>
            <p>
              {t("Appliquez le guide, puis lancez un audit : la grille v3 mesure précisément les critères cités dans ces pages (crédibilité de l’éditeur, témoignages et avis, qualité du service, cookies et vie privée, sécurité et données).")}{' '}</p>
            <div className="cm-row">
              <Link href="/audit" className={buttonClass('primary')}>
                {t("Auditer mon site")}{' '}</Link>
              <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
                {t("Voir un rapport d’exemple")}{' '}</Link>
            </div>
          </Card>

          {others.length > 0 ? (
            <div className="cm-stack" style={{ gap: 12 }}>
              <h2 className="cm-h2">{t("Autre guide")}</h2>
              <div className="cm-grid">
                {others.map((item) => (
                  <Card key={item.slug} className="cm-link-card">
                    <Link
                      href={`/ressources/guides/${item.slug}`}
                      className="cm-link-card"
                      style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}
                    >
                      <span className="cm-caption cm-muted">{item.category}</span>
                      <span style={{ fontFamily: 'var(--cm-font-display)', fontWeight: 600, fontSize: '1.0625rem', lineHeight: 1.3 }}>
                        {t(item.title)}
                      </span>
                      <span className="cm-link-card__more">{t("Lire le guide →")}</span>
                    </Link>
                  </Card>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </SiteShell>
  );
}
