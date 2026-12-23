import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LegalDraftBanner, Prose } from '@/components/Prose';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { LEGAL_BY_SLUG, LEGAL_DOCS } from '@/content/legal';
import { formatLongDate } from '@/lib/format';
import { pageMetadata } from '@/lib/seo';

export const dynamicParams = false;

export function generateStaticParams() {
  return LEGAL_DOCS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = LEGAL_BY_SLUG.get(slug);
  if (!doc) return { title: 'Document introuvable', robots: { index: false, follow: false } };
  return pageMetadata({
    title: doc.title,
    description: doc.intro.slice(0, 155),
    path: `/legal/${doc.slug}`,
    type: 'article',
    updated: doc.updated,
  });
}

export default async function LegalDocumentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = LEGAL_BY_SLUG.get(slug);
  if (!doc) notFound();
  const others = LEGAL_DOCS.filter((d) => d.slug !== doc.slug);

  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/legal', label: 'Informations légales' }, { label: doc.title }]}
          path={`/legal/${doc.slug}`}
          eyebrow="Informations légales"
          title={doc.title}
          lede={doc.intro}
          compact
        >
          <p className="cm-small cm-muted">Dernière mise à jour : {formatLongDate(doc.updated)}</p>
          <LegalDraftBanner />
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Prose sections={doc.sections} toc />

          {doc.slug === 'confidentialite' ? (
            <p className="cm-small cm-muted">
              Droits prévus par le RGPD :{' '}
              <Link href="/legal/retrait">exercer vos droits RGPD (contestation et retrait)</Link>, ou écrire via la page{' '}
              <Link href="/contact">contact</Link>.
            </p>
          ) : null}

          <nav className="cm-card cm-stack" aria-label="Autres documents légaux" style={{ gap: 10 }}>
            <h2 className="cm-h3">Autres documents</h2>
            <ul className="cm-list">
              {others.map((other) => (
                <li key={other.slug} className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <Link href={`/legal/${other.slug}`}>{other.title}</Link>
                </li>
              ))}
            </ul>
            <p className="cm-small cm-muted">
              Une question sur ces documents ? Écrivez-nous via la <Link href="/contact">page contact</Link>.
            </p>
          </nav>
        </div>
      </section>
    </SiteShell>
  );
}
