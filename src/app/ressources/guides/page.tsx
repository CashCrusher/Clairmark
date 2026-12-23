import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { GUIDES } from '@/content/resources';
import { formatLongDate } from '@/lib/format';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Guides pratiques — preuve sociale',
  description: 'Deux guides complets : rendre ses témoignages crédibles en sept étapes, expliquer sa méthode de collecte et de contrôle des avis.',
  path: '/ressources/guides',
  updated: '2026-12-23',
});

export default function GuidesIndexPage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/ressources', label: 'Ressources' }, { label: 'Guides' }]}
          path="/ressources/guides"
          eyebrow="Guides pratiques"
          title="Des méthodes complètes, pas des checklists jetables"
          lede="Deux guides pour passer à l’action : l’un pour obtenir et afficher des témoignages crédibles, l’autre pour expliquer clairement comment vos avis sont recueillis et contrôlés."
          compact
        >
          <div className="cm-row">
            <Link href="/ressources/blog" className="cm-btn cm-btn--secondary">
              Blog
            </Link>
            <Link href="/ressources/nouveautes" className="cm-btn cm-btn--ghost">
              Nouveautés →
            </Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label="Guides">
        <div className="cm-container cm-grid cm-grid--2">
          {GUIDES.map((guide) => (
            <Card key={guide.slug} className="cm-link-card">
              <Link
                href={`/ressources/guides/${guide.slug}`}
                className="cm-link-card"
                style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}
              >
                <span className="cm-meta">
                  <span>{guide.category}</span>
                  <span>{guide.readMinutes} min de lecture</span>
                  <span>{formatLongDate(guide.updated)}</span>
                </span>
                <h2 className="cm-h3" style={{ fontSize: '1.3rem' }}>
                  {guide.title}
                </h2>
                <p className="cm-muted">{guide.excerpt}</p>
                <span className="cm-link-card__more">Lire le guide →</span>
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
