import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { getLegalDocs } from '@/i18n/content';
import { formatLongDate } from '@/lib/format';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Informations légales"),
  description: t("Mentions légales, conditions, confidentialité, cookies, sous-traitants et politique de retrait de Clairmark."),
  path: '/legal',
  updated: '2026-12-23',
  locale,
});
}

export default async function LegalHubPage() {
  const { locale, t } = await getI18n();
  const docs = getLegalDocs(locale);
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: t("Informations légales") }]}
          path="/legal"
          eyebrow={t("Informations légales")}
          title={t("Les règles du jeu, sans petites lignes cachées")}
          lede={t("Sept documents courts et lisibles : qui édite Clairmark (Paul Dumas, particulier), ce que vous acceptez en utilisant le site, les conditions des offres payantes et comment vos données sont traitées. Chaque texte est daté de sa dernière mise à jour.")}
          compact
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-grid">
          {docs.map((doc) => (
            <Card key={doc.slug} className="cm-link-card">
              <Link href={`/legal/${doc.slug}`} className="cm-link-card" style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}>
                <div className="cm-between" style={{ gap: 8 }}>
                  <h2 className="cm-h3">{t(doc.title)}</h2>
                  <span className="cm-meta">{formatLongDate(doc.updated, locale)}</span>
                </div>
                <p className="cm-muted">{doc.intro}</p>
                <span className="cm-link-card__more">{t("Lire le document →")}</span>
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
