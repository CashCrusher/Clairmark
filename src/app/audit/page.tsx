import type { Metadata } from 'next';
import { AuditLauncher } from '@/components/AuditLauncher';
import { Card } from '@/components/Card';
import { JsonLd } from '@/components/JsonLd';
import { SiteShell } from '@/components/SiteHeader';
import { getEnv } from '@/lib/clairmark/env';
import { GRID_LABEL } from '@/lib/clairmark/grid-v3';

import { jsonLdWebPage, pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Auditer mon site',
  description:
    'Auditez gratuitement la preuve sociale de votre site SaaS : 26 critères, score sur 100 daté, preuves citées, trois freins prioritaires et badge public. Sans compte.',
  path: '/audit',
  updated: '2026-12-23',
});

export const dynamic = 'force-dynamic';

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ url?: string | string[] }> }) {
  const params = await searchParams;
  const initialUrl = typeof params.url === 'string' ? params.url : '';
  const env = getEnv();

  return (
    <SiteShell>
      <JsonLd
        data={jsonLdWebPage({
          name: 'Auditer mon site',
          description:
            'Lancer gratuitement un audit de preuve sociale : 26 critères, score sur 100 daté, preuves citées, plan d’action et badge public.',
          path: '/audit',
        })}
      />
      <section className="cm-section">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 12 }}>
            <span className="cm-eyebrow">Essai gratuit</span>
            <h1 className="cm-h1" style={{ fontSize: 'clamp(2rem, 5vw, 2.75rem)' }}>
              Auditez la preuve sociale de votre site
            </h1>
            <p className="cm-lede">
              Entrez l’adresse publique de votre site. Clairmark lit quatre pages au maximum et applique la {GRID_LABEL}. Vous
              obtenez un score daté, trois freins prioritaires et un badge neutre.
            </p>
          </div>

          <AuditLauncher initialUrl={initialUrl} />

          <Card tone="mint" flat>
            <div className="cm-stack" style={{ gap: 8 }}>
              <h2 className="cm-h3">Ce qu’il faut savoir</h2>
              <ul className="cm-list">
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    Pages lues : l’accueil, puis trois pages utiles parmi clients, mentions légales, études de cas, tarifs,
                    confidentialité, CGV et contact.
                  </span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>Le fichier robots.txt du site est respecté. Les adresses internes ou privées sont refusées.</span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    Limite simple : {env.rateLimit.ipPerHour} audits par heure, et un seul audit par domaine toutes les{' '}
                    {env.rateLimit.domainCooldownMinutes} minutes.
                  </span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    Si une page est inaccessible ou bloquée, aucun score n’est inventé : un message clair explique pourquoi.
                  </span>
                </li>
              </ul>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
