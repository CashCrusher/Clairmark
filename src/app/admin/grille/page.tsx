import type { Metadata } from 'next';
import { CRITERIA, GRID_DATE_FR, GRID_LABEL, GRID_VERSION, PILLARS } from '@/lib/clairmark/grid';
import { NAMED_PROOF_CRITERION, NAMED_PROOF_FLOOR, SCORE_BANDS } from '@/lib/clairmark/scoring';

export const metadata: Metadata = { title: 'Grille' };

/** Lecture seule : version de grille, critères, poids et seuils. Aucune édition en ligne. */
export default function AdminGrillePage() {
  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">Administration · lecture seule</span>
        <h1 className="cm-app__title">Grille {GRID_VERSION}</h1>
        <p className="cm-muted">
          {GRID_LABEL} · publiée le {GRID_DATE_FR} · {CRITERIA.length} critères · {PILLARS.reduce((s, p) => s + p.points, 0)}{' '}
          points. Toute évolution se fait par une nouvelle version datée, pas par une édition en ligne.
        </p>
      </header>

      <section className="cm-panel cm-stack" aria-labelledby="poids-titre">
        <h2 id="poids-titre" className="cm-h3">
          Poids des piliers
        </h2>
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr>
                <th scope="col">Pilier</th>
                <th scope="col">Points</th>
                <th scope="col">Critères</th>
                <th scope="col">Résumé</th>
              </tr>
            </thead>
            <tbody>
              {PILLARS.map((pillar) => (
                <tr key={pillar.id}>
                  <td>
                    <strong>{pillar.label}</strong>
                    <br />
                    <code className="cm-small">{pillar.id}</code>
                  </td>
                  <td className="cm-tnum">{pillar.points}</td>
                  <td className="cm-tnum">{CRITERIA.filter((c) => c.pillarId === pillar.id).length}</td>
                  <td>{pillar.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="cm-panel cm-stack" aria-labelledby="seuils-titre">
        <h2 id="seuils-titre" className="cm-h3">
          Seuils et plancher
        </h2>
        <ul className="cm-list">
          {SCORE_BANDS.map((band) => (
            <li key={band.id} className="cm-list__item">
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>
                <strong>{band.label}</strong> : {band.min} à {band.max} points. {band.hint}
              </span>
            </li>
          ))}
          <li className="cm-list__item">
            <span className="cm-list__dash" aria-hidden="true">
              —
            </span>
            <span>
              Plancher de crédibilité : si <code>{NAMED_PROOF_CRITERION}</code> est complet, le score est porté au minimum à{' '}
              <strong className="cm-tnum">{NAMED_PROOF_FLOOR}</strong> (bande « À renforcer »).
            </span>
          </li>
        </ul>
      </section>

      <section className="cm-panel cm-stack" aria-labelledby="criteres-titre">
        <h2 id="criteres-titre" className="cm-h3">
          Critères ({CRITERIA.length})
        </h2>
        <div className="cm-table-wrap">
          <table className="cm-table" data-testid="admin-grille-criteria">
            <thead>
              <tr>
                <th scope="col">Id</th>
                <th scope="col">Critère</th>
                <th scope="col">Pilier</th>
                <th scope="col">Points</th>
                <th scope="col">Effort</th>
              </tr>
            </thead>
            <tbody>
              {CRITERIA.map((criterion) => (
                <tr key={criterion.id}>
                  <td>
                    <code className="cm-small">{criterion.id}</code>
                  </td>
                  <td>
                    <strong>{criterion.label}</strong>
                    <br />
                    <span className="cm-small cm-muted">{criterion.description}</span>
                  </td>
                  <td>{PILLARS.find((p) => p.id === criterion.pillarId)?.label ?? criterion.pillarId}</td>
                  <td className="cm-tnum">{criterion.points}</td>
                  <td>{criterion.effort}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
