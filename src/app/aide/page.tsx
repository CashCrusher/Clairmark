import { getI18n } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { getHelpArticles } from '@/i18n/content';
import { formatLongDate } from '@/lib/format';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Centre d’aide"),
  description: t("Huit articles pratiques : lancer un audit, lire son score, installer le badge, contester un score, facturation."),
  path: '/aide',
  updated: '2026-12-23',
  locale,
});
}


export default async function HelpHomePage() {
  const { locale, t } = await getI18n();
  const articles = getHelpArticles(locale);
  const categories = Array.from(new Set(articles.map((a) => a.category)));
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: t('Accueil') }, { label: t('Aide') }]}
          path="/aide"
          eyebrow={t("Centre d’aide")}
          title={t("Des réponses courtes, sans détour")}
          lede={t("Huit articles pour utiliser Clairmark sans se tromper : lancer un audit, comprendre le score, installer le badge, contester un résultat, gérer vos données. Si la réponse manque, écrivez-nous.")}
          compact
        >
          <div className="cm-row">
            <Link href="/contact" className="cm-btn cm-btn--primary">
              {t("Poser une question")}{' '}</Link>
            <Link href="/aide/lancer-un-audit" className="cm-btn cm-btn--secondary">
              {t("Commencer : lancer un audit")}{' '}</Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label={t("Articles d’aide")}>
        <div className="cm-container cm-stack--lg cm-stack">
          {categories.map((category) => (
            <div key={category} className="cm-stack" style={{ gap: 12 }}>
              <h2 className="cm-h2">{category}</h2>
              <div className="cm-grid cm-grid--2">
                {articles.filter((a) => a.category === category).map((article) => (
                  <Card key={article.slug} className="cm-link-card">
                    <Link
                      href={`/aide/${article.slug}`}
                      className="cm-link-card"
                      style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}
                    >
                      <h3 className="cm-h3">{t(article.title)}</h3>
                      <p className="cm-muted">{article.excerpt}</p>
                      <span className="cm-meta">
                        {article.readMinutes} {t("min de lecture · mis à jour le")}{' '}{formatLongDate(article.updated, locale)}
                      </span>
                      <span className="cm-link-card__more">{t("Lire l’article →")}</span>
                    </Link>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
