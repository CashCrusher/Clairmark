import type { Metadata } from 'next';
import Link from 'next/link';
import { BrakeCard } from '@/components/BrakeCard';
import { buttonClass } from '@/components/Button';
import { JsonLd } from '@/components/JsonLd';
import { ReportView } from '@/components/ReportView';
import { ScoreBadge } from '@/components/ScoreBadge';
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
  const tone = band.tone;
  const score = Math.max(0, Math.min(100, Math.round(outcome.score)));
  const grid = {
    pillarsLabel: outcome.subscores.length === 6 ? 'Six' : 'Cinq',
    criteriaCount: outcome.criteria.length,
  };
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
      <div className="cm-rp">
        <p className="cm-notice" role="note">
          Exemple de rapport complet — site fictif <strong>{EXAMPLE_URL.replace('https://', '')}</strong>. Rapport
          d’illustration construit avec la {GRID_LABEL} : les extraits montrent le niveau de détail d’un rapport complet.
        </p>

        {/* Score global */}
        <header className="cm-rp-hero">
          <div className="cm-rp-scoreblock">
            <div
              className={`cm-rp-score cm-rp-score--${tone}`}
              role="img"
              aria-label={`Score ${score} sur 100, ${band.label}, audité le ${EXAMPLE_DATE_FR}`}
            >
              <span className="cm-rp-score__num cm-tnum" aria-hidden="true">
                {score}
              </span>
              <span className="cm-rp-score__denom cm-tnum" aria-hidden="true">
                /100
              </span>
            </div>
            <div className="cm-rp-scorebar" aria-hidden="true">
              <span style={{ width: `${score}%` }} />
            </div>
            <span className={`cm-rp-verdict cm-rp-verdict--${tone}`}>
              <span className="cm-rp-verdict__dot" aria-hidden="true" />
              {band.label}
            </span>
            <p className="cm-rp-date">
              Audité le <strong className="cm-tnum">{EXAMPLE_DATE_FR}</strong>
            </p>
          </div>
          <div className="cm-rp-herocopy">
            <span className="cm-eyebrow">Exemple · {EXAMPLE_LABEL}</span>
            <h1 className="cm-rp-title">Preuve sociale de exemple-saas.fr</h1>
            <p className="cm-rp-lede">{band.hint}</p>
            <div className="cm-rp-kv">
              <span>
                Grille <strong className="cm-tnum">v3 · 23.12.2026</strong>
              </span>
              <span>
                Pages analysées : <strong className="cm-tnum">{outcome.pages.length}</strong>
              </span>
              <span>
                <strong className="cm-tnum">{grid.criteriaCount} critères</strong> sur {outcome.subscores.length} piliers
              </span>
            </div>
            <div>
              <ScoreBadge score={outcome.score} date={EXAMPLE_DATE_FR} />
            </div>
          </div>
        </header>

        {/* Piliers */}
        <section aria-labelledby="exemple-piliers-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">Lecture en cinq secondes</span>
            <h2 id="exemple-piliers-titre" className="cm-rp-h2">
              {grid.pillarsLabel} piliers, note et poids
            </h2>
          </div>
          <ul className="cm-rp-pillars">
            {outcome.subscores.map((sub) => {
              const pct = Math.round((sub.earned / sub.max) * 100);
              const subBand = bandForScore((sub.earned / sub.max) * 100);
              return (
                <li key={sub.pillarId} className="cm-rp-pillar">
                  <div className="cm-rp-pillar__top">
                    <span className="cm-rp-pillar__label">{sub.label}</span>
                    <span className="cm-rp-pillar__pts cm-tnum">
                      {sub.earned}
                      <small>/{sub.max}</small>
                    </span>
                  </div>
                  <div
                    className={`cm-rp-bar cm-rp-bar--${subBand.tone}`}
                    role="img"
                    aria-label={`${sub.label} : ${sub.earned} sur ${sub.max}, ${subBand.label}`}
                  >
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <div className="cm-rp-pillar__foot">
                    <span className={`cm-rp-pillar__status cm-rp-pillar__status--${subBand.tone}`}>{subBand.label}</span>
                    <span className="cm-tnum">poids {sub.max} pts</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Priorités */}
        <section aria-labelledby="freins-exemple-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">Par où commencer</span>
            <h2 id="freins-exemple-titre" className="cm-rp-h2">
              Les trois freins prioritaires
            </h2>
            <p className="cm-rp-sub">Meilleur rapport entre points gagnés et effort demandé.</p>
          </div>
          <ol className="cm-rp-prios">
            {outcome.topBrakes.map((brake, index) => (
              <li key={brake.criterionId}>
                <BrakeCard brake={brake} rank={index + 1} />
              </li>
            ))}
          </ol>
        </section>

        {/* Constats */}
        <section aria-labelledby="exemple-constats-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">Le rapport complet</span>
            <h2 id="exemple-constats-titre" className="cm-rp-h2">
              Tous les constats, leur preuve et leur correction
            </h2>
          </div>
          <ReportView outcome={outcome} fixFor={exampleFixExample} />
        </section>

        {/* Pages analysées */}
        <section className="cm-rp-card cm-rp-card--mint" aria-labelledby="exemple-pages-titre">
          <h2 id="exemple-pages-titre" className="cm-rp-h3">
            Pages analysées
          </h2>
          <ul className="cm-rp-pages">
            {outcome.pages.map((page) => (
              <li key={page.url}>
                <span>{page.title}</span>
                <small className="cm-tnum">{page.url}</small>
              </li>
            ))}
          </ul>
          <p className="cm-rp-method">
            Méthode : analyse par règles de la {GRID_LABEL}, sans IA, sur quatre pages publiques au maximum. Chaque constat cite
            sa source. Le score n’est pas modifiable par le site audité.
          </p>
        </section>

        {/* Action */}
        <section className="cm-rp-cta" aria-labelledby="exemple-cta-titre">
          <div>
            <h2 id="exemple-cta-titre" className="cm-rp-h2">
              Et votre site, que prouve-t-il ?
            </h2>
            <p className="cm-rp-sub" style={{ marginTop: 8 }}>
              Un score sur 100, daté, six piliers et trois priorités concrètes. Gratuit, sans compte.
            </p>
          </div>
          <div className="cm-rp-cta__actions">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              Auditer mon site
            </Link>
            <Link href="/" className={buttonClass('secondary')}>
              Retour à l’accueil
            </Link>
          </div>
        </section>
      </div>
    </SiteShell>
  );
}
