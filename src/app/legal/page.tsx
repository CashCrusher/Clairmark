import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { LEGAL_DOCS } from '@/content/legal';
import { formatLongDate } from '@/lib/format';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Informations légales',
  description: 'Mentions légales, conditions, confidentialité, cookies, sous-traitants et politique de retrait de Clairmark.',
  path: '/legal',
  updated: '2026-12-23',
});

export default function LegalHubPage() {
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Informations légales' }]}
          path="/legal"
          eyebrow="Informations légales"
          title="Les règles du jeu, sans petites lignes cachées"
          lede="Sept documents courts et lisibles : qui édite Clairmark, ce que vous acceptez en utilisant le site, ce que deviendront les offres payantes, et comment vos données sont traitées. Chaque texte porte la mention « Modèle à faire valider par un juriste » tant que la relecture juridique n’a pas eu lieu."
          compact
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-grid">
          {LEGAL_DOCS.map((doc) => (
            <Card key={doc.slug} className="cm-link-card">
              <Link href={`/legal/${doc.slug}`} className="cm-link-card" style={{ padding: 0, border: 0, boxShadow: 'none', background: 'transparent' }}>
                <div className="cm-between" style={{ gap: 8 }}>
                  <h2 className="cm-h3">{doc.title}</h2>
                  <span className="cm-meta">{formatLongDate(doc.updated)}</span>
                </div>
                <p className="cm-muted">{doc.intro}</p>
                <span className="cm-link-card__more">Lire le document →</span>
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
