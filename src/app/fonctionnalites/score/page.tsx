import type { Metadata } from 'next';
import Link from 'next/link';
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
import { CRITERIA_BY_ID, GRID_LABEL } from '@/lib/clairmark/grid-v3';
import { bandForScore } from '@/lib/clairmark/scoring';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Score sur 100',
  description:
    'Le score Clairmark : six sous-scores pondérés (22 / 24 / 22 / 14 / 16 / 2), vingt-six critères orientés confiance et qualité, trois freins prioritaires et preuves citées.',
  path: '/fonctionnalites/score',
  updated: '2026-12-23',
});

export default function ScoreFeaturePage() {
  const example = EXAMPLE_OUTCOME;
  const band = bandForScore(example.score);
  const sampleCriteria = ['ed.identite-statut', 'av.source-tierce', 'qs.preuves-resultats']
    .map((id) => ({ def: CRITERIA_BY_ID.get(id)!, result: example.criteria.find((c) => c.criterionId === id)! }))
    .filter((row) => row.def && row.result);

  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/fonctionnalites', label: 'Fonctionnalités' }, { label: 'Score sur 100' }]}
          path="/fonctionnalites/score"
          eyebrow="Fonctionnalité · disponible"
          title="Un score sur 100 qui s’explique"
          lede="Clairmark ne se contente pas de noter. Chaque point gagné ou perdu renvoie à un extrait de votre site, à une page source ou à une capture. Vous savez ce qui a été vu, ce qui manque et ce que cela vaut."
          compact
        >
          <div className="cm-row">
            <Button href="/audit" size="lg">
              Obtenir mon score
            </Button>
            <Link href="/methode" className={buttonClass('secondary')}>
              Voir les 26 critères
            </Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-labelledby="exemple-score-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <DemoTag>
            site fictif exemple-saas.fr, rapport construit avec la {GRID_LABEL}. Les données affichées ici ne proviennent d’aucun
            site réel.
          </DemoTag>

          <Card hero className="cm-grid cm-grid--2" style={{ gap: 28, alignItems: 'center' }}>
            <div className="cm-stack" style={{ gap: 10 }}>
              <span className="cm-eyebrow">Le score global</span>
              <h2 id="exemple-score-titre" className="cm-h2">
                Un chiffre, un libellé, une date
              </h2>
              <p className="cm-muted">
                Le score global est la somme des points obtenus sur les 26 critères. Il s’affiche toujours avec son libellé
                (Solide, À renforcer ou Critique) et la date de l’audit : la couleur ne porte jamais le sens toute seule.
              </p>
              <p className="cm-small cm-muted">
                Ici : 90/100, « {band.label} », audité le {EXAMPLE_DATE_FR}.
              </p>
            </div>
            <ScoreRing score={example.score} band={example.band} date={EXAMPLE_DATE_FR} caption={band.hint} />
          </Card>

          <Card className="cm-stack" style={{ gap: 16 }}>
            <h2 className="cm-h2">Six sous-scores pondérés (22 / 24 / 22 / 14 / 16 / 2)</h2>
            <p className="cm-muted">
              Chaque pilier se lit séparément. Un pilier bas indique où concentrer l’effort, sans attendre que le score global
              bouge.
            </p>
            <SubscoreBars subscores={example.subscores} />
          </Card>

          <div className="cm-stack" style={{ gap: 12 }}>
            <h2 className="cm-h2">Trois freins prioritaires, offerts gratuitement</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              Parmi les critères non conformes, Clairmark classe les trois premiers par rapport entre les points à gagner et
              l’effort demandé. Les voici pour le site fictif.
            </p>
            <div className="cm-grid cm-grid--3">
              {example.topBrakes.map((brake, index) => (
                <BrakeCard key={brake.criterionId} brake={brake} rank={index + 1} />
              ))}
            </div>
          </div>

          <div className="cm-stack" style={{ gap: 12 }}>
            <h2 className="cm-h2">Le détail par critère (extrait du rapport complet)</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              Extrait de trois critères du rapport complet. Le rapport complet contient les 26 critères, chacun avec sa preuve
              et une piste de correction.
            </p>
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
                Voir le rapport d’exemple complet
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="determinisme-titre">
        <div className="cm-container cm-grid cm-grid--3">
          <Card className="cm-stack" style={{ gap: 8 }}>
            <h2 className="cm-h3">Déterministe</h2>
            <p className="cm-muted">
              Deux analyses d’un même site inchangé, le même jour, donnent exactement le même score. Pas de tirage au sort, pas
              d’humeur de modèle.
            </p>
          </Card>
          <Card className="cm-stack" style={{ gap: 8 }}>
            <h2 className="cm-h3">Sans IA pour l’instant</h2>
            <p className="cm-muted">
              Les constats viennent de règles lisibles sur le HTML public. C’est plus limité qu’un modèle de langage, et
              beaucoup plus facile à contester point par point.
            </p>
          </Card>
          <Card className="cm-stack" style={{ gap: 8 }}>
            <h2 className="cm-h3">Datable et comparable</h2>
            <p className="cm-muted">
              Chaque audit porte la version de la grille ({GRID_LABEL}) et sa date. Deux audits d’un même site se comparent donc
              honnêtement.
            </p>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
