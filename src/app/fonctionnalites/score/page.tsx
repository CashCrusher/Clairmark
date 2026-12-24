import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { BrakeCard } from '@/components/BrakeCard';
import { Button, buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { CriterionRow } from '@/components/CriterionRow';
import { DemoTag } from '@/components/DemoTag';
import { PageHead } from '@/components/PageHead';
import { ScoreRing } from '@/components/ScoreRing';
import { SiteShell } from '@/components/SiteHeader';
import { SubscoreBars } from '@/components/SubscoreBars';
import { EXAMPLE_DATE_FR, EXAMPLE_OUTCOME } from '@/lib/clairmark/example';
import { CRITERIA_BY_ID, GRID_LABEL } from '@/lib/clairmark/grid-v4';
import { bandForScore } from '@/lib/clairmark/scoring';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Score sur 100"),
  description:
    t("Le score Clairmark : sept sous-scores pondérés (18 / 26 / 14 / 10 / 9 / 11 / 12), vingt-trois critères orientés confiance et qualité, trois freins prioritaires et preuves citées."),
  path: '/fonctionnalites/score',
  updated: '2026-12-23',
  locale,
});
}

export default async function ScoreFeaturePage() {
  const t = await getT();
  const example = EXAMPLE_OUTCOME;
  const band = bandForScore(example.score);
  const sampleCriteria = ['ps.avis-tierce', 'ps.temoignages', 'cl.tarifs']
    .map((id) => ({ def: CRITERIA_BY_ID.get(id)!, result: example.criteria.find((c) => c.criterionId === id)! }))
    .filter((row) => row.def && row.result);

  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/fonctionnalites', label: t("Fonctionnalités") }, { label: t("Score sur 100") }]}
          path="/fonctionnalites/score"
          eyebrow={t("Fonctionnalité · disponible")}
          title={t("Un score sur 100 qui s’explique")}
          lede={t("Clairmark ne se contente pas de noter. Chaque point gagné ou perdu renvoie à un extrait de votre site, à une page source ou à une capture. Vous savez ce qui a été vu, ce qui manque et ce que cela vaut.")}
          compact
        >
          <div className="cm-row">
            <Button href="/audit" size="lg">
              {t("Obtenir mon score")}{' '}</Button>
            <Link href="/methode" className={buttonClass('secondary')}>
              {t("Voir les 23 critères")}{' '}</Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-labelledby="exemple-score-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <DemoTag>
            {t("site fictif exemple-saas.fr, rapport construit avec la")}{' '}{GRID_LABEL}{t(". Les données affichées ici ne proviennent d’aucun site réel.")}{' '}</DemoTag>

          <Card hero className="cm-grid cm-grid--2" style={{ gap: 28, alignItems: 'center' }}>
            <div className="cm-stack" style={{ gap: 10 }}>
              <span className="cm-eyebrow">{t("Le score global")}</span>
              <h2 id="exemple-score-titre" className="cm-h2">
                {t("Un chiffre, un libellé, une date")}{' '}</h2>
              <p className="cm-muted">
                {t("Le score global est la part des points mesurés obtenus sur les 23 critères, pondérée selon le type de site (les critères impossibles à mesurer sortent du dénominateur). Il s’affiche toujours avec son libellé (Solide, À renforcer ou Critique) et la date de l’audit : la couleur ne porte jamais le sens toute seule.")}{' '}</p>
              <p className="cm-small cm-muted">
                {t("Ici : 90/100, «")}{' '}{t(band.label)} {t("», audité le")}{' '}{EXAMPLE_DATE_FR}.
              </p>
            </div>
            <ScoreRing score={example.score} band={example.band} date={EXAMPLE_DATE_FR} caption={band.hint} />
          </Card>

          <Card className="cm-stack" style={{ gap: 16 }}>
            <h2 className="cm-h2">{t("Six sous-scores pondérés (22 / 24 / 22 / 14 / 16 / 2)")}</h2>
            <p className="cm-muted">
              {t("Chaque pilier se lit séparément. Un pilier bas indique où concentrer l’effort, sans attendre que le score global bouge.")}{' '}</p>
            <SubscoreBars subscores={example.subscores} />
          </Card>

          <div className="cm-stack" style={{ gap: 12 }}>
            <h2 className="cm-h2">{t("Trois freins prioritaires, offerts gratuitement")}</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Parmi les critères non conformes, Clairmark classe les trois premiers par rapport entre les points à gagner et l’effort demandé. Les voici pour le site fictif.")}{' '}</p>
            <div className="cm-grid cm-grid--3">
              {example.topBrakes.map((brake, index) => (
                <BrakeCard key={brake.criterionId} brake={brake} rank={index + 1} />
              ))}
            </div>
          </div>

          <div className="cm-stack" style={{ gap: 12 }}>
            <h2 className="cm-h2">{t("Le détail par critère (extrait du rapport complet)")}</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Extrait de trois critères du rapport complet. Le rapport complet contient les 23 critères, chacun avec sa preuve et une piste de correction.")}{' '}</p>
            <div className="cm-criteria">
              {sampleCriteria.map(({ def, result }) => (
                <CriterionRow
                  key={def.id}
                  criterion={def}
                  result={{
                    state: result.state,
                    earned: result.earned,
                    max: result.max,
                    note: result.note,
                    evidence: result.evidence,
                    fixExample: def.fixExample,
                  }}
                />
              ))}
            </div>
            <div className="cm-row">
              <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
                {t("Voir le rapport d’exemple complet")}{' '}</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="determinisme-titre">
        <div className="cm-container cm-grid cm-grid--3">
          <Card className="cm-stack" style={{ gap: 8 }}>
            <h2 className="cm-h3">{t("Déterministe")}</h2>
            <p className="cm-muted">
              {t("Deux analyses d’un même site inchangé, le même jour, donnent exactement le même score. Pas de tirage au sort, pas d’humeur de modèle.")}{' '}</p>
          </Card>
          <Card className="cm-stack" style={{ gap: 8 }}>
            <h2 className="cm-h3">{t("Sans IA pour l’instant")}</h2>
            <p className="cm-muted">
              {t("Les constats viennent de règles lisibles sur le HTML public. C’est plus limité qu’un modèle de langage, et beaucoup plus facile à contester point par point.")}{' '}</p>
          </Card>
          <Card className="cm-stack" style={{ gap: 8 }}>
            <h2 className="cm-h3">{t("Datable et comparable")}</h2>
            <p className="cm-muted">
              {t("Chaque audit porte la version de la grille (")}{GRID_LABEL}{t(") et sa date. Deux audits d’un même site se comparent donc honnêtement.")}{' '}</p>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
