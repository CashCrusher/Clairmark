import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { CRITERIA, GRID_DATE_FR, GRID_LABEL, GRID_V1, PILLARS } from '@/lib/clairmark/grid';

export const metadata: Metadata = {
  title: 'Historique de la grille de score',
  description: 'Versions successives de la grille Clairmark : v1 du 22.12.2026, 5 piliers, 18 critères, 100 points.',
};

export default function GridHistoryPage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/methode', label: 'Méthode' }, { label: 'Historique de la grille' }]}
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
            <h2 className="cm-h2">Grille v1 · {GRID_DATE_FR}</h2>
            <p className="cm-muted">
              Version initiale de la grille Clairmark. Cinq piliers de 20 points, dix-huit critères, aucun critère bloquant.
              C’est la seule version publiée à ce jour : aucune version antérieure n’existe.
            </p>
            <div className="cm-grid cm-grid--3">
              {PILLARS.map((pillar) => (
                <div key={pillar.id} className="cm-stack" style={{ gap: 4 }}>
                  <strong>{pillar.label}</strong>
                  <span className="cm-small cm-muted">
                    {CRITERIA.filter((c) => c.pillarId === pillar.id).length} critères · 20 points
                  </span>
                </div>
              ))}
            </div>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <caption className="cm-visually-hidden">Critères de la grille v1 et points</caption>
                <thead>
                  <tr>
                    <th scope="col">Critère</th>
                    <th scope="col">Pilier</th>
                    <th scope="col">Points</th>
                    <th scope="col">Identifiant stable</th>
                  </tr>
                </thead>
                <tbody>
                  {GRID_V1.criteria.map((c) => (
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
