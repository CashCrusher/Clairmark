import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { CRITERIA, GRID_DATE_FR, GRID_LABEL, GRID_V2, PILLARS } from '@/lib/clairmark/grid';
import { SCORE_BANDS } from '@/lib/clairmark/scoring';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Historique de la grille de score',
  description:
    'Versions successives de la grille Clairmark : v2 du 23.12.2026 (5 piliers pondérés, 21 critères, 100 points) et v1 du 22.12.2026 archivée.',
  path: '/methode/historique',
  updated: '2026-12-23',
});

export default function GridHistoryPage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/methode', label: 'Méthode' }, { label: 'Historique de la grille' }]}
          path="/methode/historique"
          eyebrow="Historique"
          title="Versions de la grille de score"
          lede="Chaque version de la grille est datée et conservée. Un audit reste toujours rattaché à la version qui a servi à le calculer : un score de 2026 se lit avec la grille de 2026."
          compact
        />
      </div>

      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-stack--lg cm-stack">
          <Card hero className="cm-stack" style={{ gap: 14 }}>
            <div className="cm-between">
              <span className="cm-eyebrow">{GRID_LABEL}</span>
              <span className="cm-pill">Version en vigueur</span>
            </div>
            <h2 className="cm-h2">Grille v2 · {GRID_DATE_FR}</h2>
            <p className="cm-muted">
              Grille recalibrée et neutralisée internationalement : cinq piliers pondérés (29 / 26 / 15 / 16 / 14), vingt-et-un
              critères, aucun critère bloquant. Les critères administratifs pèsent 10 points au total ; la preuve sociale réelle
              domine. Un site qui affiche au moins trois témoignages nominatifs sur son accueil n’est jamais classé « Critique ».
            </p>
            <div className="cm-grid cm-grid--3">
              {PILLARS.map((pillar) => (
                <div key={pillar.id} className="cm-stack" style={{ gap: 4 }}>
                  <strong>{pillar.label}</strong>
                  <span className="cm-small cm-muted">
                    {CRITERIA.filter((c) => c.pillarId === pillar.id).length} critères · {pillar.points} points
                  </span>
                </div>
              ))}
            </div>
            <p className="cm-small cm-muted">
              Seuils : {SCORE_BANDS.map((b) => `${b.label} ${b.min}–${b.max}`).join(' · ')}.
            </p>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <caption className="cm-visually-hidden">Critères de la grille v2 et points</caption>
                <thead>
                  <tr>
                    <th scope="col">Critère</th>
                    <th scope="col">Pilier</th>
                    <th scope="col">Points</th>
                    <th scope="col">Identifiant stable</th>
                  </tr>
                </thead>
                <tbody>
                  {GRID_V2.criteria.map((c) => (
                    <tr key={c.id}>
                      <td>{c.label}</td>
                      <td>{PILLARS.find((p) => p.id === c.pillarId)?.label}</td>
                      <td className="cm-tnum">{c.points}</td>
                      <td>
                        <code>{c.id}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="cm-row">
              <Link href="/methode" className={buttonClass('secondary')}>
                Voir le détail des critères
              </Link>
              <Link href="/audit" className={buttonClass('primary')}>
                Auditer mon site
              </Link>
            </div>
          </Card>

          <Card className="cm-stack" style={{ gap: 10 }}>
            <span className="cm-eyebrow">Archive</span>
            <h2 className="cm-h3">Grille v1 · 22.12.2026</h2>
            <p className="cm-muted">
              Version initiale (remplacée le 23.12.2026) : cinq piliers de 20 points, dix-huit critères, seuils Solide ≥ 75,
              À renforcer 50–74, Critique &lt; 50. Elle exigeait des mentions légales et des CGV à la française et classait
              « Critique » des sites à forte preuve sociale. Les audits calculés avec la v1 restent rattachés à la v1 ; ils ne
              sont pas recalculés en silence.
            </p>
          </Card>

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Comment la grille évoluera</h2>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>Toute modification des critères, des points ou des seuils crée une nouvelle version datée.</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Les identifiants de critères ne sont jamais réutilisés pour un autre critère, afin de comparer les audits dans
                  le temps.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>Un score obtenu avec la v1 reste affiché comme « Grille v1 » ; il n’est pas recalculé en silence.</span>
              </li>
            </ul>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
