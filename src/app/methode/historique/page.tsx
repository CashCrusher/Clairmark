import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import type { GridVersion } from '@/lib/clairmark/domain';
import { GRID_V2 } from '@/lib/clairmark/grid';
import { GRID_V3 } from '@/lib/clairmark/grid-v3';
import { CRITERIA, GRID_DATE_FR, GRID_LABEL, GRID_V4, PILLARS, SITE_TYPE_PROFILES } from '@/lib/clairmark/grid-v4';
import { SCORE_BANDS } from '@/lib/clairmark/scoring';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
    title: t("Historique de la grille de score"),
    description:
      t("Versions successives de la grille Clairmark : v4 du 24.12.2026 en vigueur (7 piliers pondérés par type de site, 23 critères, 100 points), v3, v2 et v1 archivées sans modification."),
    path: '/methode/historique',
    updated: '2026-12-24',
    locale,
  });
}

async function CriteriaTable({ grid }: { grid: GridVersion }) {
  const t = await getT();
  const pillars = new Map(grid.pillars.map((p) => [p.id, p.label]));
  return (
    <div className="cm-table-wrap">
      <table className="cm-table">
        <caption className="cm-visually-hidden">{t("Critères de la")}{' '}{t(grid.label)} {t("et points")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("Critère")}</th>
            <th scope="col">Pilier</th>
            <th scope="col">Points</th>
            <th scope="col">{t("Identifiant stable")}</th>
          </tr>
        </thead>
        <tbody>
          {grid.criteria.map((c) => (
            <tr key={c.id}>
              <td>{t(c.label)}</td>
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

export default async function GridHistoryPage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/methode', label: t("Méthode") }, { label: t("Historique de la grille") }]}
          path="/methode/historique"
          eyebrow="Historique"
          title={t("Versions de la grille de score")}
          lede={t("Chaque version de la grille est datée et conservée. Un audit reste toujours rattaché à la version qui a servi à le calculer : un score de 2026 se lit avec la grille de 2026, et une nouvelle version ne réécrit jamais un ancien rapport.")}
          compact
        />
      </div>

      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-stack--lg cm-stack">
          <Card hero className="cm-stack" style={{ gap: 14 }}>
            <div className="cm-between">
              <span className="cm-eyebrow">{GRID_LABEL}</span>
              <span className="cm-pill">{t("Version en vigueur")}</span>
            </div>
            <h2 className="cm-h2">{t("Grille v4 ·")}{' '}{GRID_DATE_FR}</h2>
            <p className="cm-muted">
              {t("Grille orientée sur ce qui compte pour un SaaS : sept piliers pondérés (")}{' '}{PILLARS.map((p) => p.points).join(' / ')}{t("), vingt-trois critères, aucun critère bloquant. La promesse et l’offre (18 points), la preuve sociale réelle (26 points, y compris les avis tiers vérifiés Trustpilot, G2, Product Hunt ou Google) et la crédibilité de l’éditeur (14 points) portent l’essentiel du score. Les cookies et la vie privée pèsent 9 points, la sécurité et les données 11 points, l’expérience et le parcours 12 points. Les poids s’adaptent au type de site détecté (SaaS, e-commerce, agence, local, générique) et un critère réellement impossible à mesurer sort du dénominateur au lieu de compter zéro.")}{' '}</p>
            <div className="cm-grid cm-grid--3">
              {PILLARS.map((pillar) => (
                <div key={pillar.id} className="cm-stack" style={{ gap: 4 }}>
                  <strong>{t(pillar.label)}</strong>
                  <span className="cm-small cm-muted">
                    {CRITERIA.filter((c) => c.pillarId === pillar.id).length} {t("critères ·")}{' '}{pillar.points} points
                  </span>
                </div>
              ))}
            </div>
            <p className="cm-small cm-muted">
              {t("Poids par type de site :")}{' '}{Object.values(SITE_TYPE_PROFILES).map((p) => `${t(p.label)} (${Object.entries(p.weights).map(([k, v]) => `${k} ×${v}`).join(', ')})`).join(' · ')}{'.'}
            </p>
            <p className="cm-small cm-muted">
              {t("Seuils :")}{' '}{SCORE_BANDS.map((b) => `${b.label} ${b.min}–${b.max}`).join(' · ')}{t(". Un critère impossible à mesurer est marqué « non mesuré » et sort du dénominateur du score ; aucun point n’est deviné.")}{' '}</p>
            <CriteriaTable grid={GRID_V4} />
            <div className="cm-row">
              <Link href="/methode" className={buttonClass('secondary')}>
                {t("Voir le détail des critères")}{' '}</Link>
              <Link href="/audit" className={buttonClass('primary')}>
                {t("Auditer mon site")}{' '}</Link>
            </div>
          </Card>

          <Card className="cm-stack" style={{ gap: 10 }}>
            <span className="cm-eyebrow">Archive</span>
            <h2 className="cm-h3">{t("Grille v3 · 23.12.2026")}</h2>
            <p className="cm-muted">
              {t("Grille précédente, conservée telle quelle dans")}{' '}<code>grid_versions</code> {t("et jamais modifiée : six piliers (22 / 24 / 22 / 14 / 16 / 2), vingt-six critères. Elle notait des détails peu utiles pour un SaaS (pays d’implantation, mentions légales substantielles, étapes numérotées du service, remboursement obligatoire, garanties) et comptait 0 point les critères non mesurés : un SaaS soigné sans page de cookies dédiée ou sans témoignages lisibles dans le HTML rendu perdait beaucoup de points. Les audits calculés avec la v3 restent affichés avec la v3 et ne sont pas recalculés en silence.")}{' '}</p>
            <CriteriaTable grid={GRID_V3} />
          </Card>

          <Card className="cm-stack" style={{ gap: 10 }}>
            <span className="cm-eyebrow">Archive</span>
            <h2 className="cm-h3">{t("Grille v2 · 23.12.2026")}</h2>
            <p className="cm-muted">
              {t("Grille précédente, conservée telle quelle dans")}{' '}<code>grid_versions</code> {t("et jamais modifiée : cinq piliers pondérés (29 / 26 / 15 / 16 / 14), vingt-et-un critères. Elle accordait 29 points à la preuve visible, dont 13 à la lisibilité mobile, et appliquait un plancher de crédibilité à 40 si trois témoignages nominatifs étaient complets.")}{' '}</p>
            <CriteriaTable grid={GRID_V2} />
          </Card>

          <Card className="cm-stack" style={{ gap: 10 }}>
            <span className="cm-eyebrow">Archive</span>
            <h2 className="cm-h3">{t("Grille v1 · 22.12.2026")}</h2>
            <p className="cm-muted">
              {t("Version initiale (remplacée le 23.12.2026) : cinq piliers de 20 points, dix-huit critères, seuils Solide ≥ 75, À renforcer 50–74, Critique < 50. Elle exigeait des mentions légales et des CGV à la française et classait « Critique » des sites à forte preuve sociale. Les audits calculés avec la v1 restent rattachés à la v1 ; ils ne sont pas recalculés en silence.")}{' '}</p>
          </Card>

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Comment la grille évolue")}</h2>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>{t("Toute modification des critères, des points ou des seuils crée une nouvelle version datée.")}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Les identifiants de critères ne sont jamais réutilisés pour un autre critère, afin de comparer les audits dans le temps.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>{t("Un score obtenu avec une version antérieure reste affiché avec cette version ; il n’est pas recalculé en silence.")}</span>
              </li>
            </ul>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
