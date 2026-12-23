import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { GRID_V2 } from '@/lib/clairmark/grid';
import { CRITERIA, GRID_DATE_FR, GRID_LABEL, GRID_V3, PILLARS } from '@/lib/clairmark/grid-v3';
import { SCORE_BANDS } from '@/lib/clairmark/scoring';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Historique de la grille de score',
  description:
    'Versions successives de la grille Clairmark : v3 du 23.12.2026 en vigueur (6 piliers pondérés, 26 critères, 100 points), v2 et v1 archivées sans modification.',
  path: '/methode/historique',
  updated: '2026-12-23',
});

function CriteriaTable({ grid }: { grid: typeof GRID_V2 | typeof GRID_V3 }) {
  const pillars = new Map(grid.pillars.map((p) => [p.id, p.label]));
  return (
    <div className="cm-table-wrap">
      <table className="cm-table">
        <caption className="cm-visually-hidden">Critères de la {grid.label} et points</caption>
        <thead>
          <tr>
            <th scope="col">Critère</th>
            <th scope="col">Pilier</th>
            <th scope="col">Points</th>
            <th scope="col">Identifiant stable</th>
          </tr>
        </thead>
        <tbody>
          {grid.criteria.map((c) => (
            <tr key={c.id}>
              <td>{c.label}</td>
              <td>{pillars.get(c.pillarId) ?? c.pillarId}</td>
              <td className="cm-tnum">{c.points}</td>
              <td>
                <code>{c.id}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function GridHistoryPage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/methode', label: 'Méthode' }, { label: 'Historique de la grille' }]}
          path="/methode/historique"
          eyebrow="Historique"
          title="Versions de la grille de score"
          lede="Chaque version de la grille est datée et conservée. Un audit reste toujours rattaché à la version qui a servi à le calculer : un score de 2026 se lit avec la grille de 2026, et une nouvelle version ne réécrit jamais un ancien rapport."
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
            <h2 className="cm-h2">Grille v3 · {GRID_DATE_FR}</h2>
            <p className="cm-muted">
              Grille orientée confiance et qualité : six piliers pondérés (
              {PILLARS.map((p) => p.points).join(' / ')}), vingt-six critères, aucun critère bloquant et aucun plancher de
              crédibilité. La crédibilité de l’éditeur, les témoignages et avis, la qualité du service, les cookies et la vie
              privée ainsi que la sécurité et les données pèsent 98 points sur 100. La mise en page est réduite à deux critères
              légers (lisibilité mobile, preuve visible au premier écran) pour 2 points.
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
              Seuils : {SCORE_BANDS.map((b) => `${b.label} ${b.min}–${b.max}`).join(' · ')}. Un critère impossible à mesurer est
              marqué « non mesuré » (0 point, hors potentiel récupérable) ; aucun point n’est deviné.
            </p>
            <CriteriaTable grid={GRID_V3} />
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
            <h2 className="cm-h3">Grille v2 · 23.12.2026</h2>
            <p className="cm-muted">
              Grille précédente, conservée telle quelle dans <code>grid_versions</code> et jamais modifiée : cinq piliers pondérés
              (29 / 26 / 15 / 16 / 14), vingt-et-un critères. Elle accordait 29 points à la preuve visible, dont 13 à la
              lisibilité mobile, et appliquait un plancher de crédibilité à 40 si trois témoignages nominatifs étaient complets.
              Les audits calculés avec la v2 restent affichés avec la v2 et ne sont pas recalculés en silence.
            </p>
            <div className="cm-grid cm-grid--3">
              {GRID_V2.pillars.map((pillar) => (
                <div key={pillar.id} className="cm-stack" style={{ gap: 4 }}>
                  <strong>{pillar.label}</strong>
                  <span className="cm-small cm-muted">
                    {GRID_V2.criteria.filter((c) => c.pillarId === pillar.id).length} critères · {pillar.points} points
                  </span>
                </div>
              ))}
            </div>
            <CriteriaTable grid={GRID_V2} />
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
            <h2 className="cm-h3">Comment la grille évolue</h2>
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
                <span>Un score obtenu avec une version antérieure reste affiché avec cette version ; il n’est pas recalculé en silence.</span>
              </li>
            </ul>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
