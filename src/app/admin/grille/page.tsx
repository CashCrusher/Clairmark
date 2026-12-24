import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { CRITERIA, GRID_DATE_FR, GRID_LABEL, GRID_VERSION, PILLARS } from '@/lib/clairmark/grid-v4';
import { SCORE_BANDS } from '@/lib/clairmark/scoring';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Grille") };
}

/** Lecture seule : version de grille, critères, poids et seuils. Aucune édition en ligne. */
export default async function AdminGrillePage() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t("Administration · lecture seule")}</span>
        <h1 className="cm-app__title">{t("Grille")}{' '}{GRID_VERSION}</h1>
        <p className="cm-muted">
          {GRID_LABEL} {t("· publiée le")}{' '}{GRID_DATE_FR} · {CRITERIA.length} {t("critères ·")}{' '}{PILLARS.reduce((s, p) => s + p.points, 0)}{' '}
          {t("points. Toute évolution se fait par une nouvelle version datée, pas par une édition en ligne.")}{' '}</p>
      </header>

      <section className="cm-panel cm-stack" aria-labelledby="poids-titre">
        <h2 id="poids-titre" className="cm-h3">
          {t("Poids des piliers")}{' '}</h2>
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr>
                <th scope="col">Pilier</th>
                <th scope="col">Points</th>
                <th scope="col">{t("Critères")}</th>
                <th scope="col">{t("Résumé")}</th>
              </tr>
            </thead>
            <tbody>
              {PILLARS.map((pillar) => (
                <tr key={pillar.id}>
                  <td>
                    <strong>{t(pillar.label)}</strong>
                    <br />
                    <code className="cm-small">{pillar.id}</code>
                  </td>
                  <td className="cm-tnum">{pillar.points}</td>
                  <td className="cm-tnum">{CRITERIA.filter((c) => c.pillarId === pillar.id).length}</td>
                  <td>{t(pillar.summary)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="cm-panel cm-stack" aria-labelledby="seuils-titre">
        <h2 id="seuils-titre" className="cm-h3">
          Seuils
        </h2>
        <ul className="cm-list">
          {SCORE_BANDS.map((band) => (
            <li key={band.id} className="cm-list__item">
              <span className="cm-list__dash" aria-hidden="true">
                —
              </span>
              <span>
                <strong>{t(band.label)}</strong> : {band.min} à {band.max} points. {t(band.hint)}
              </span>
            </li>
          ))}
          <li className="cm-list__item">
            <span className="cm-list__dash" aria-hidden="true">
              —
            </span>
            <span>
              {t("Aucun plancher en v3 : le score est la somme exacte des points obtenus. Un critère marqué « non mesuré » reste à 0 point et sort du potentiel récupérable.")}{' '}</span>
          </li>
        </ul>
      </section>

      <section className="cm-panel cm-stack" aria-labelledby="criteres-titre">
        <h2 id="criteres-titre" className="cm-h3">
          {t("Critères (")}{CRITERIA.length})
        </h2>
        <div className="cm-table-wrap">
          <table className="cm-table" data-testid="admin-grille-criteria">
            <thead>
              <tr>
                <th scope="col">Id</th>
                <th scope="col">{t("Critère")}</th>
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
                    <strong>{t(criterion.label)}</strong>
                    <br />
                    <span className="cm-small cm-muted">{t(criterion.description)}</span>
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
