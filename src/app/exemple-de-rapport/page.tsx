import type { Metadata } from 'next';
import Link from 'next/link';
import { BrakeCard } from '@/components/BrakeCard';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { ReportView } from '@/components/ReportView';
import { ScoreBadge } from '@/components/ScoreBadge';
import { ScoreRing } from '@/components/ScoreRing';
import { SiteShell } from '@/components/SiteHeader';
import {
  EXAMPLE_DATE_FR,
  EXAMPLE_LABEL,
  EXAMPLE_OUTCOME,
  EXAMPLE_URL,
  exampleFixExample,
} from '@/lib/clairmark/example';
import { GRID_LABEL } from '@/lib/clairmark/grid-v3';
import { bandForScore } from '@/lib/clairmark/scoring';

import { JsonLd } from '@/components/JsonLd';
import { jsonLdArticle, pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Exemple de rapport',
  description:
    'Exemple de rapport complet Clairmark : score 90/100, six piliers, preuves citées et pistes de correction pour un site SaaS fictif.',
  path: '/exemple-de-rapport',
  updated: '2026-12-23',
});

export default function ExampleReportPage() {
  const outcome = EXAMPLE_OUTCOME;
  const band = bandForScore(outcome.score);
  return (
    <SiteShell>
      <JsonLd
        data={jsonLdArticle({
          title: 'Exemple de rapport d’audit de preuve sociale',
          description:
            'Rapport complet d’illustration pour un site SaaS fictif : score 90/100, six piliers, preuves citées et pistes de correction.',
          path: '/exemple-de-rapport',
          updated: '2026-12-23',
          section: 'Exemple',
          type: 'Article',
        })}
      />
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-stack--lg cm-stack">
          <Card tone="mint" flat className="cm-stack" style={{ gap: 6 }}>
            <span className="cm-eyebrow">Exemple de rapport complet</span>
            <p>
              Site fictif <strong>{EXAMPLE_URL.replace('https://', '')}</strong> — rapport d’illustration construit avec la{' '}
              {GRID_LABEL}. Les extraits montrent le niveau de détail d’un rapport complet.
            </p>
          </Card>

          <Card hero>
            <div className="cm-report-head">
              <ScoreRing score={outcome.score} band={outcome.band} date={EXAMPLE_DATE_FR} size="lg" />
              <div className="cm-stack" style={{ gap: 10 }}>
                <span className="cm-eyebrow">Exemple · {EXAMPLE_LABEL}</span>
                <h1 className="cm-h1" style={{ fontSize: 'clamp(1.9rem, 4.6vw, 2.75rem)' }}>
                  Preuve sociale de exemple-saas.fr
                </h1>
                <p className="cm-lede" style={{ fontSize: '1.0625rem' }}>
                  {band.hint}
                </p>
                <div>
                  <ScoreBadge score={outcome.score} date={EXAMPLE_DATE_FR} />
                </div>
                <div className="cm-kv">
                  <span>
                    Audité le <strong className="cm-tnum">{EXAMPLE_DATE_FR}</strong>
                  </span>
                  <span>
                    Grille <strong className="cm-tnum">v3 · 23.12.2026</strong>
                  </span>
                  <span>
                    Pages analysées : <strong className="cm-tnum">{outcome.pages.length}</strong>
                  </span>
                </div>
              </div>
            </div>
          </Card>

          <section className="cm-stack" aria-labelledby="freins-exemple-titre">
            <div className="cm-stack" style={{ gap: 6 }}>
              <h2 id="freins-exemple-titre" className="cm-h2">
                Les trois freins prioritaires
              </h2>
              <p className="cm-muted">Meilleur rapport entre points gagnés et effort demandé.</p>
            </div>
            <div className="cm-grid cm-grid--3">
              {outcome.topBrakes.map((brake, index) => (
                <BrakeCard key={brake.criterionId} brake={brake} rank={index + 1} />
              ))}
            </div>
          </section>

          <ReportView outcome={outcome} fixFor={exampleFixExample} />

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Pages analysées</h2>
            <ul className="cm-list">
              {outcome.pages.map((page) => (
                <li key={page.url} className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    {page.title} — <span className="cm-small cm-muted cm-tnum">{page.url}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="cm-small cm-muted">
              Méthode : analyse par règles de la {GRID_LABEL}, sans IA, sur quatre pages publiques au maximum. Chaque constat cite
              sa source. Le score n’est pas modifiable par le site audité.
            </p>
          </Card>

          <div className="cm-row">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              Auditer mon site
            </Link>
            <Link href="/" className={buttonClass('secondary')}>
              Retour à l’accueil
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
