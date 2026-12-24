import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { DemoTag, SoonNotice } from '@/components/DemoTag';
import { PageHead } from '@/components/PageHead';
import { ProgressBar } from '@/components/ProgressBar';
import { SiteShell } from '@/components/SiteHeader';
import { SubscoreBars } from '@/components/SubscoreBars';
import { EXAMPLE_DATE_FR, EXAMPLE_OUTCOME } from '@/lib/clairmark/example';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Suivi des progrès"),
  description:
    t("Le suivi Clairmark : plusieurs audits datés sur un même site, l’évolution des sept piliers et les corrections qui font bouger le score. Annoncé dans l’offre Pro."),
  path: '/fonctionnalites/suivi',
  updated: '2026-12-23',
  locale,
});
}

const HISTORY = [
  { date: '18.09.2026', score: 61, band: 'À renforcer', note: 'Premier audit : 2 témoignages, sans photo ni lien.' },
  { date: '05.11.2026', score: 72, band: 'À renforcer', note: 'Témoignages attribués, logos reliés, méthode d’avis publiée.' },
  { date: '22.12.2026', score: 84, band: 'Solide', note: 'Étude de cas chiffrée, deux liens cassés restants.' },
];

export default async function SuiviFeaturePage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/fonctionnalites', label: t("Fonctionnalités") }, { label: t("Suivi des progrès") }]}
          path="/fonctionnalites/suivi"
          eyebrow={t("Fonctionnalité · à venir")}
          title={t("Voir si vos corrections font vraiment bouger le score")}
          lede={t("Un audit isolé dit où vous en êtes. Deux audits datés disent si vous progressez. Le suivi rassemblera vos audits successifs sur un même site, pilier par pilier, avec les corrections qui ont eu un effet et celles qui n’ont rien changé.")}
          compact
        >
          <SoonNotice title={t("Pas encore disponible.")}>
            {t("Le suivi est annoncé dans l’offre Pro. Aujourd’hui, chaque audit terminé reste consultable à son adresse, avec sa date et sa grille : vous pouvez déjà comparer deux rapports à la main.")}{' '}</SoonNotice>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-labelledby="historique-exemple-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <DemoTag>{t("données fictives d’un site d’exemple, pour montrer à quoi ressemblera le suivi.")}</DemoTag>

          <Card className="cm-stack" style={{ gap: 16 }}>
            <div className="cm-between">
              <h2 id="historique-exemple-titre" className="cm-h2">
                {t("Trois audits, une même grille")}{' '}</h2>
              <span className="cm-pill">{t("Grille v4 · 24.12.2026")}</span>
            </div>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <caption className="cm-visually-hidden">{t("Historique fictif de trois audits")}</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Score</th>
                    <th scope="col">{t("Libellé")}</th>
                    <th scope="col">{t("Ce qui a changé")}</th>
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
                      <td>{t(row.note)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="cm-stack" style={{ gap: 8 }}>
              <ProgressBar value={0.84} label={t("Progression illustrée : 61 → 84 sur 100")} />
              <span className="cm-small cm-muted">{t("Exemple : +23 points en trois mois, dont +15 rien qu’en rendant les preuves vérifiables.")}</span>
            </div>
          </Card>

          <Card className="cm-stack" style={{ gap: 14 }}>
            <h2 className="cm-h2">{t("Les sept piliers au dernier audit")}</h2>
            <p className="cm-muted">
              {t("Le suivi affichera l’évolution de chaque pilier entre deux dates, pas seulement le score global. Un pilier qui stagne malgré des corrections signale une correction mal placée ou une page non lue.")}{' '}</p>
            <SubscoreBars subscores={EXAMPLE_OUTCOME.subscores} />
            <p className="cm-small cm-muted">
              {t("Piliers du rapport fictif du")}{' '}{EXAMPLE_DATE_FR} : score global {EXAMPLE_OUTCOME.score}/100.
            </p>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="suivi-fonctions-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="suivi-fonctions-titre" className="cm-h2">
            {t("Ce que le suivi apportera")}{' '}</h2>
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">{t("Historique par site")}</h3>
              <p className="cm-muted">
                {t("Tous les audits d’un même domaine réunis au même endroit, avec la version de grille utilisée à chaque fois.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">{t("Écart critère par critère")}</h3>
              <p className="cm-muted">
                {t("Les critères qui sont passés de « absent » à « partiel », puis à « conforme », et ceux qui ont régressé.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">{t("Rappel de badge")}</h3>
              <p className="cm-muted">
                {t("Un rappel quand le badge approche des 90 jours, avec le lien pour relancer l’audit en un clic.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">{t("Rapport à votre marque (Agence)")}</h3>
              <p className="cm-muted">
                {t("Pour les agences, un PDF ou une page à leur nom reprenant l’évolution d’un client, sans marque Clairmark dominante. Prévu pour la version 3.")}{' '}</p>
            </Card>
          </div>
          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h3 className="cm-h3">{t("Ce que le suivi ne promettra pas")}</h3>
            <p>
              {t("Le suivi ne montre pas l’effet de vos corrections sur vos ventes, et ne note pas vos concurrents à votre place. Il mesure la preuve sociale telle que la grille la voit, à chaque date. Un score qui monte est une preuve de clarté, pas une garantie de résultat commercial.")}{' '}</p>
            <div className="cm-row">
              <Link href="/tarifs" className={buttonClass('secondary')}>
                {t("Voir ce que comprend l’offre Pro")}{' '}</Link>
              <Link href="/fonctionnalites/score" className={buttonClass('ghost')}>
                {t("← Score sur 100")}{' '}</Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
