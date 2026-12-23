import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { HELP_ARTICLES } from '@/content/help';
import { formatLongDate } from '@/lib/format';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Centre d’aide',
  description: 'Huit articles pratiques : lancer un audit, lire son score, installer le badge, contester un score, facturation.',
  path: '/aide',
  updated: '2026-12-23',
});

const CATEGORIES = Array.from(new Set(HELP_ARTICLES.map((a) => a.category)));

export default function HelpHomePage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Aide' }]}
          path="/aide"
          eyebrow="Centre d’aide"
          title="Des réponses courtes, sans détour"
          lede="Huit articles pour utiliser Clairmark sans se tromper : lancer un audit, comprendre le score, installer le badge, contester un résultat, gérer vos données. Si la réponse manque, écrivez-nous."
          compact
        >
          <div className="cm-row">
            <Link href="/contact" className="cm-btn cm-btn--primary">
              Poser une question
            </Link>
            <Link href="/aide/lancer-un-audit" className="cm-btn cm-btn--secondary">
              Commencer : lancer un audit
            </Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label="Articles d’aide">
        <div className="cm-container cm-stack--lg cm-stack">
          {CATEGORIES.map((category) => (
            <div key={category} className="cm-stack" style={{ gap: 12 }}>
              <h2 className="cm-h2">{category}</h2>
              <div className="cm-grid cm-grid--2">
                {HELP_ARTICLES.filter((a) => a.category === category).map((article) => (
                  <Card key={article.slug} className="cm-link-card">
                    <Link
                      href={`/aide/${article.slug}`}
                      className="cm-link-card"
                      style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}
                    >
                      <h3 className="cm-h3">{article.title}</h3>
                      <p className="cm-muted">{article.excerpt}</p>
                      <span className="cm-meta">
                        {article.readMinutes} min de lecture · mis à jour le {formatLongDate(article.updated)}
                      </span>
                      <span className="cm-link-card__more">Lire l’article →</span>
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
