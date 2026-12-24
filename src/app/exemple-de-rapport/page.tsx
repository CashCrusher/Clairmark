import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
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
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';
import { bandForScore } from '@/lib/clairmark/scoring';
import { jsonLdArticle, pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Exemple de rapport"),
  description:
    t("Exemple de rapport complet Clairmark : score 95/100, sept piliers, preuves citées et pistes de correction pour un site SaaS fictif."),
  path: '/exemple-de-rapport',
  updated: '2026-12-24',
  locale,
});
}

export default async function ExampleReportPage() {
  const t = await getT();
  const outcome = EXAMPLE_OUTCOME;
  const band = bandForScore(outcome.score);
  const tone = band.tone;
  const score = Math.max(0, Math.min(100, Math.round(outcome.score)));
  const grid = {
    pillarsLabel: outcome.subscores.length === 7 ? 'Sept' : outcome.subscores.length === 6 ? 'Six' : 'Cinq',
    criteriaCount: outcome.criteria.length,
  };
  return (
    <SiteShell>
      <JsonLd
        data={jsonLdArticle({
          title: t("Exemple de rapport d’audit de preuve sociale"),
          description:
            t("Rapport complet d’illustration pour un site SaaS fictif : score 95/100, sept piliers, preuves citées et pistes de correction."),
          path: '/exemple-de-rapport',
          updated: '2026-12-24',
          section: 'Exemple',
          type: 'Article',
        })}
      />
      <div className="cm-rp">
        <p className="cm-notice" role="note">
          {t("Exemple de rapport complet — site fictif")}{' '}<strong>{EXAMPLE_URL.replace('https://', '')}</strong>{t(". Rapport d’illustration construit avec la")}{' '}{t(GRID_LABEL)} {t(": les extraits montrent le niveau de détail d’un rapport complet.")}{' '}</p>

        {/* Score global */}
        <header className="cm-rp-hero">
          <div className="cm-rp-scoreblock">
            <div
              className={`cm-rp-score cm-rp-score--${tone}`}
              role="img"
              aria-label={t('Score {score} sur 100, {band}, audité le {date}', { score, band: t(band.label), date: EXAMPLE_DATE_FR })}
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
              {t(band.label)}
            </span>
            <p className="cm-rp-date">
              {t("Audité le")}{' '}<strong className="cm-tnum">{EXAMPLE_DATE_FR}</strong>
            </p>
          </div>
          <div className="cm-rp-herocopy">
            <span className="cm-eyebrow">{t("Exemple ·")}{' '}{EXAMPLE_LABEL}</span>
            <h1 className="cm-rp-title">{t("Preuve sociale de exemple-saas.fr")}</h1>
            <p className="cm-rp-lede">{t(band.hint)}</p>
            <div className="cm-rp-kv">
              <span>
                {t("Grille")}{' '}<strong className="cm-tnum">{outcome.gridVersion} · {EXAMPLE_DATE_FR}</strong>
              </span>
              <span>
                {t("Pages analysées :")}{' '}<strong className="cm-tnum">{outcome.pages.length}</strong>
              </span>
              <span>
                <strong className="cm-tnum">{grid.criteriaCount} {t("critères")}</strong> sur {outcome.subscores.length} {t('piliers')}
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
            <span className="cm-eyebrow">{t("Lecture en cinq secondes")}</span>
            <h2 id="exemple-piliers-titre" className="cm-rp-h2">
              {t(grid.pillarsLabel)} {t("piliers, note et poids")}{' '}</h2>
          </div>
          <ul className="cm-rp-pillars">
            {outcome.subscores.map((sub) => {
              const pct = Math.round((sub.earned / sub.max) * 100);
              const subBand = bandForScore((sub.earned / sub.max) * 100);
              return (
                <li key={sub.pillarId} className="cm-rp-pillar">
                  <div className="cm-rp-pillar__top">
                    <span className="cm-rp-pillar__label">{t(sub.label)}</span>
                    <span className="cm-rp-pillar__pts cm-tnum">
                      {sub.earned}
                      <small>/{sub.max}</small>
                    </span>
                  </div>
                  <div
                    className={`cm-rp-bar cm-rp-bar--${subBand.tone}`}
                    role="img"
                    aria-label={t('{label} : {earned} sur {max}, {band}', { label: t(sub.label), earned: sub.earned, max: sub.max, band: t(subBand.label) })}
                  >
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <div className="cm-rp-pillar__foot">
                    <span className={`cm-rp-pillar__status cm-rp-pillar__status--${subBand.tone}`}>{t(subBand.label)}</span>
                    <span className="cm-tnum">{t('poids {max} pts', { max: sub.max })}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Priorités */}
        <section aria-labelledby="freins-exemple-titre">
          <div className="cm-rp-sectionhead">
            <span className="cm-eyebrow">{t("Par où commencer")}</span>
            <h2 id="freins-exemple-titre" className="cm-rp-h2">
              {t("Les trois freins prioritaires")}{' '}</h2>
            <p className="cm-rp-sub">{t("Meilleur rapport entre points gagnés et effort demandé.")}</p>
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
            <span className="cm-eyebrow">{t("Le rapport complet")}</span>
            <h2 id="exemple-constats-titre" className="cm-rp-h2">
              {t("Tous les constats, leur preuve et leur correction")}{' '}</h2>
          </div>
          <ReportView outcome={outcome} fixFor={exampleFixExample} />
        </section>

        {/* Pages analysées */}
        <section className="cm-rp-card cm-rp-card--mint" aria-labelledby="exemple-pages-titre">
          <h2 id="exemple-pages-titre" className="cm-rp-h3">
            {t("Pages analysées")}{' '}</h2>
          <ul className="cm-rp-pages">
            {outcome.pages.map((page) => (
              <li key={page.url}>
                <span>{t(page.title)}</span>
                <small className="cm-tnum">{page.url}</small>
              </li>
            ))}
          </ul>
          <p className="cm-rp-method">
            {t("Méthode : analyse par règles de la")}{' '}{t(GRID_LABEL)}{    t(", sans IA, sur huit pages publiques au maximum. Chaque constat cite sa source. Le score n’est pas modifiable par le site audité.")}{' '}</p>
        </section>

        {/* Action */}
        <section className="cm-rp-cta" aria-labelledby="exemple-cta-titre">
          <div>
            <h2 id="exemple-cta-titre" className="cm-rp-h2">
              {t("Et votre site, que prouve-t-il ?")}{' '}</h2>
            <p className="cm-rp-sub" style={{ marginTop: 8 }}>
              {t("Un score sur 100, daté, sept piliers et trois priorités concrètes. Gratuit, sans compte.")}{' '}</p>
          </div>
          <div className="cm-rp-cta__actions">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              {t("Auditer mon site")}{' '}</Link>
            <Link href="/" className={buttonClass('secondary')}>
              {t("Retour à l’accueil")}{' '}</Link>
          </div>
        </section>
      </div>
    </SiteShell>
  );
}
