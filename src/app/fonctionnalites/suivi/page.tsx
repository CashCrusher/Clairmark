import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { DemoTag, SoonNotice } from '@/components/DemoTag';
import { PageHead } from '@/components/PageHead';
import { ProgressBar } from '@/components/ProgressBar';
import { SiteShell } from '@/components/SiteHeader';
import { SubscoreBars } from '@/components/SubscoreBars';
import { EXAMPLE_DATE_FR, EXAMPLE_OUTCOME } from '@/lib/clairmark/example';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Suivi des progrès',
  description:
    'Le suivi Clairmark : plusieurs audits datés sur un même site, l’évolution des cinq piliers et les corrections qui font bouger le score. Annoncé dans l’offre Pro.',
  path: '/fonctionnalites/suivi',
  updated: '2026-12-23',
});

const HISTORY = [
  { date: '18.09.2026', score: 61, band: 'À renforcer', note: 'Premier audit : 2 témoignages, sans photo ni lien.' },
  { date: '05.11.2026', score: 72, band: 'À renforcer', note: 'Témoignages attribués, logos reliés, méthode d’avis publiée.' },
  { date: '22.12.2026', score: 84, band: 'Solide', note: 'Étude de cas chiffrée, deux liens cassés restants.' },
];

export default function SuiviFeaturePage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/fonctionnalites', label: 'Fonctionnalités' }, { label: 'Suivi des progrès' }]}
          path="/fonctionnalites/suivi"
          eyebrow="Fonctionnalité · à venir"
          title="Voir si vos corrections font vraiment bouger le score"
          lede="Un audit isolé dit où vous en êtes. Deux audits datés disent si vous progressez. Le suivi rassemblera vos audits successifs sur un même site, pilier par pilier, avec les corrections qui ont eu un effet et celles qui n’ont rien changé."
          compact
        >
          <SoonNotice title="Pas encore disponible.">
            Le suivi est annoncé dans l’offre Pro. Aujourd’hui, chaque audit terminé reste consultable à son adresse, avec sa
            date et sa grille : vous pouvez déjà comparer deux rapports à la main.
          </SoonNotice>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-labelledby="historique-exemple-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <DemoTag>données fictives d’un site d’exemple, pour montrer à quoi ressemblera le suivi.</DemoTag>

          <Card className="cm-stack" style={{ gap: 16 }}>
            <div className="cm-between">
              <h2 id="historique-exemple-titre" className="cm-h2">
                Trois audits, une même grille
              </h2>
              <span className="cm-pill">Grille v2 · 23.12.2026</span>
            </div>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <caption className="cm-visually-hidden">Historique fictif de trois audits</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Score</th>
                    <th scope="col">Libellé</th>
                    <th scope="col">Ce qui a changé</th>
                  </tr>
                </thead>
                <tbody>
                  {HISTORY.map((row) => (
                    <tr key={row.date}>
                      <td className="cm-tnum">{row.date}</td>
                      <td className="cm-tnum">
                        <strong>{row.score}/100</strong>
                      </td>
                      <td>{row.band}</td>
                      <td>{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="cm-stack" style={{ gap: 8 }}>
              <ProgressBar value={0.84} label="Progression illustrée : 61 → 84 sur 100" />
              <span className="cm-small cm-muted">Exemple : +23 points en trois mois, dont +15 rien qu’en rendant les preuves vérifiables.</span>
            </div>
          </Card>

          <Card className="cm-stack" style={{ gap: 14 }}>
            <h2 className="cm-h2">Les cinq piliers au dernier audit</h2>
            <p className="cm-muted">
              Le suivi affichera l’évolution de chaque pilier entre deux dates, pas seulement le score global. Un pilier qui
              stagne malgré des corrections signale une correction mal placée ou une page non lue.
            </p>
            <SubscoreBars subscores={EXAMPLE_OUTCOME.subscores} />
            <p className="cm-small cm-muted">
              Piliers du rapport fictif du {EXAMPLE_DATE_FR} : score global {EXAMPLE_OUTCOME.score}/100.
            </p>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="suivi-fonctions-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="suivi-fonctions-titre" className="cm-h2">
            Ce que le suivi apportera
          </h2>
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Historique par site</h3>
              <p className="cm-muted">
                Tous les audits d’un même domaine réunis au même endroit, avec la version de grille utilisée à chaque fois.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Écart critère par critère</h3>
              <p className="cm-muted">
                Les critères qui sont passés de « absent » à « partiel », puis à « conforme », et ceux qui ont régressé.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Rappel de badge</h3>
              <p className="cm-muted">
                Un rappel quand le badge approche des 90 jours, avec le lien pour relancer l’audit en un clic.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Rapport à votre marque (Agence)</h3>
              <p className="cm-muted">
                Pour les agences, un PDF ou une page à leur nom reprenant l’évolution d’un client, sans marque Clairmark
                dominante. Prévu pour la version 3.
              </p>
            </Card>
          </div>
          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h3 className="cm-h3">Ce que le suivi ne promettra pas</h3>
            <p>
              Le suivi ne montre pas l’effet de vos corrections sur vos ventes, et ne note pas vos concurrents à votre place. Il
              mesure la preuve sociale telle que la grille la voit, à chaque date. Un score qui monte est une preuve de
              clarté, pas une garantie de résultat commercial.
            </p>
            <div className="cm-row">
              <Link href="/tarifs" className={buttonClass('secondary')}>
                Voir ce que comprend l’offre Pro
              </Link>
              <Link href="/fonctionnalites/score" className={buttonClass('ghost')}>
                ← Score sur 100
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
