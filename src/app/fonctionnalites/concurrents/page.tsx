import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { DemoTag, SoonNotice } from '@/components/DemoTag';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { CRITERIA, PILLARS } from '@/lib/clairmark/grid-v3';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Concurrents',
  description:
    'Comparer sa preuve sociale à celle de ses concurrents sur la même grille v3, sans classement inventé. Annoncé dans l’offre Pro.',
  path: '/fonctionnalites/concurrents',
  updated: '2026-12-23',
});

/** Données strictement fictives pour l'illustration. */
const SAMPLE = [
  { name: 'Vous (exemple)', score: 84, note: 'Étude de cas chiffrée, deux liens à corriger' },
  { name: 'Concurrent A (fictif)', score: 71, note: 'Bons témoignages, méthode d’avis absente' },
  { name: 'Concurrent B (fictif)', score: 63, note: 'Logos non reliés, chiffres contradictoires' },
  { name: 'Concurrent C (fictif)', score: 52, note: 'Témoignages anonymes, pas de date' },
];

export default function ConcurrentsFeaturePage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/fonctionnalites', label: 'Fonctionnalités' }, { label: 'Concurrents' }]}
          path="/fonctionnalites/concurrents"
          eyebrow="Fonctionnalité · à venir"
          title="Situer votre preuve sociale face à vos concurrents"
          lede="Sur la même grille, sur les mêmes pages publiques, à la même date. La comparaison avec les concurrents montre où vous êtes en avance, où vous êtes en retard, et ce que les autres font mieux que vous sans avoir à les espionner."
          compact
        >
          <SoonNotice title="Pas encore disponible.">
            La comparaison avec les concurrents est annoncée dans l’offre Pro. Aucune analyse de concurrent n’est vendue ni
            proposée à ce jour.
          </SoonNotice>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-labelledby="comparaison-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <DemoTag>scores et noms de concurrents entièrement fictifs, pour illustrer le principe.</DemoTag>

          <Card className="cm-stack" style={{ gap: 18 }}>
            <h2 id="comparaison-titre" className="cm-h2">
              Quatre sites, une seule grille
            </h2>
            <div className="cm-stack" style={{ gap: 16 }}>
              {SAMPLE.map((row) => (
                <div key={row.name} className="cm-subscore">
                  <div className="cm-subscore__head">
                    <span className="cm-subscore__label">
                      {row.name}{' '}
                      <span className="cm-small cm-muted" style={{ fontWeight: 500 }}>
                        — {row.note}
                      </span>
                    </span>
                    <span className="cm-subscore__value cm-tnum">{row.score}/100</span>
                  </div>
                  <div className="cm-meter" role="img" aria-label={`${row.name} : ${row.score} sur 100`}>
                    <div className="cm-meter__bar" style={{ width: `${row.score}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="cm-small cm-muted">
              Lecture : les quatre sites sont notés avec la grille v3 complète (6 piliers, 26 critères). Le chiffre affiché est
              toujours accompagné de son libellé dans le vrai rapport.
            </p>
          </Card>

          <Card className="cm-stack" style={{ gap: 14 }}>
            <h2 className="cm-h2">Ce que la comparaison montrera</h2>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <caption className="cm-visually-hidden">Aperçu fictif de comparaison par pilier</caption>
                <thead>
                  <tr>
                    <th scope="col">Pilier</th>
                    <th scope="col">Vous (fictif)</th>
                    <th scope="col">Concurrent A (fictif)</th>
                    <th scope="col">Lecture</th>
                  </tr>
                </thead>
                <tbody>
                  {PILLARS.map((pillar, index) => {
                    const you = [20, 20, 12, 15, 17][index];
                    const rival = [16, 11, 14, 12, 18][index];
                    return (
                      <tr key={pillar.id}>
                        <td>
                          <strong>{pillar.label}</strong>
                        </td>
                        <td className="cm-tnum">{you}/20</td>
                        <td className="cm-tnum">{rival}/20</td>
                        <td>
                          {you > rival
                            ? 'Vous êtes en avance.'
                            : you < rival
                              ? 'Le concurrent fait mieux sur ce pilier.'
                              : 'Égalité.'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="cm-small cm-muted">
              Chiffres du tableau : illustration uniquement. Le vrai rapport indiquera les critères précis qui expliquent
              l’écart, avec les extraits publics correspondants.
            </p>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="limites-concurrents-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="limites-concurrents-titre" className="cm-h2">
            Ce que la comparaison ne fera pas
          </h2>
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Pas de classement de notoriété</h3>
              <p className="cm-muted">
                Nous ne mesurons ni le trafic, ni les revenus, ni la notoriété. Deux sites sont comparés sur ce que la grille
                observe : la preuve sociale de leurs pages publiques.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Pas d’analyse cachée</h3>
              <p className="cm-muted">
                Un concurrent analysé dans le cadre de l’offre Pro ne fait pas l’objet d’un rapport public et ne reçoit pas de
                badge. Seuls les sites que vous ajoutez vous-même sont lus.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Trois concurrents suffisent</h3>
              <p className="cm-muted">
                La grille couvre {CRITERIA.length} critères : au-delà de trois ou quatre concurrents, la comparaison devient
                illisible. Mieux vaut un écart expliqué qu’un tableau géant.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">Une lecture datée</h3>
              <p className="cm-muted">
                Un concurrent peut refondre sa page le lendemain. Chaque comparaison portera la date des audits et la version de
                la grille.
              </p>
            </Card>
          </div>
          <div className="cm-row">
            <Link href="/tarifs" className={buttonClass('secondary')}>
              Voir l’offre Pro
            </Link>
            <Link href="/fonctionnalites/suivi" className={buttonClass('ghost')}>
              ← Suivi des progrès
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
