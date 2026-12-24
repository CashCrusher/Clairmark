import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { Card } from '@/components/Card';
import { DemoTag } from '@/components/DemoTag';
import { PageHead } from '@/components/PageHead';
import { ScoreBadge } from '@/components/ScoreBadge';
import { ScoreRing } from '@/components/ScoreRing';
import { SiteShell } from '@/components/SiteHeader';
import { buttonClass } from '@/components/Button';
import { REAL_AUDIT } from '@/lib/clairmark/real-example';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Fonctionnalités"),
  description:
    t("Les briques de Clairmark : score sur 100, badge public daté, suivi des progrès et comparaison avec les concurrents. Ce qui est disponible et ce qui est annoncé."),
  path: '/fonctionnalites',
  updated: '2026-12-23',
  locale,
});
}

const FEATURES = [
  {
    href: '/fonctionnalites/score',
    title: 'Score sur 100',
    status: 'Disponible',
    body: 'Un score global, sept sous-scores pondérés (18 / 26 / 14 / 10 / 9 / 11 / 12) et vingt-trois critères publics orientés confiance et qualité. Chaque constat cite sa source. Les trois freins prioritaires sont montrés gratuitement.',
  },
  {
    href: '/fonctionnalites/badge',
    title: 'Badge public daté',
    status: 'Disponible',
    body: 'Une image SVG neutre avec le score, la date d’audit et un lien vers le rapport public. Le score n’est pas modifiable, et le badge affiche « à actualiser » après 90 jours.',
  },
  {
    href: '/fonctionnalites/suivi',
    title: 'Suivi des progrès',
    status: 'À venir — offre Pro',
    body: 'Plusieurs audits datés sur un même site, l’évolution de chaque pilier et les corrections qui ont fait bouger le score. Annoncé dans l’offre Pro.',
  },
  {
    href: '/fonctionnalites/concurrents',
    title: 'Concurrents',
    status: 'À venir — offre Pro',
    body: 'Comparez votre preuve sociale à celle de concurrents publics sur la même grille, sans classement inventé ni note de notoriété.',
  },
  {
    href: '/methode',
    title: 'Méthode et grille v4',
    status: 'Disponible',
    body: 'La grille complète, datée, avec les points, les seuils et ce que le score ne mesure pas. Toute évolution donne lieu à une nouvelle version.',
  },
];

export default async function FeaturesPage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: t("Fonctionnalités") }]}
          path="/fonctionnalites"
          eyebrow={t("Fonctionnalités")}
          title={t("Ce que Clairmark fait, brique par brique")}
          lede={t("Clairmark tient en quatre briques : un score daté et expliqué, un badge public qui prouve vos progrès, un suivi dans le temps et une comparaison avec vos concurrents. Deux sont disponibles aujourd’hui, deux arrivent avec l’offre Pro.")}
        >
          <div className="cm-row">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              {t("Auditer mon site")}{' '}</Link>
            <Link href="/tarifs" className={buttonClass('secondary')}>
              {t("Voir les tarifs")}{' '}</Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label={t("Les briques de Clairmark")}>
        <div className="cm-container">
          <div className="cm-feature-list">
            {FEATURES.map((feature, index) => (
              <Link key={feature.href} href={feature.href} className="cm-feature-row">
                <span className="cm-feature-row__idx cm-tnum">0{index + 1}</span>
                <span className="cm-feature-row__body">
                  <span className="cm-between" style={{ gap: 8 }}>
                    <span className="cm-feature-row__title">{t(feature.title)}</span>
                    <span className="cm-pill cm-pill--outline">{t(feature.status)}</span>
                  </span>
                  <span className="cm-muted">{t(feature.body)}</span>
                </span>
                <span className="cm-feature-row__go">{t("Découvrir →")}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="apercu-titre">
        <div className="cm-container">
          <Card tone="mint" flat className="cm-grid cm-grid--2" style={{ gap: 28, alignItems: 'center' }}>
            <div className="cm-stack" style={{ gap: 12 }}>
              <span className="cm-eyebrow">{t("Aperçu")}</span>
              <h2 id="apercu-titre" className="cm-h2">
                {t("Du score au badge, en passant par les preuves")}{' '}</h2>
              <p>
                {t("Un audit terminé donne un score daté, lisible avec son libellé. Le badge reprend ce score sans le changer et pointe vers le rapport public. Le rapport complet détaille les 23 critères, preuve et piste de correction à l’appui.")}{' '}</p>
              <div className="cm-row">
                <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
                  {t("Voir un exemple de rapport complet")}{' '}</Link>
                <Link href="/fonctionnalites/score" className={buttonClass('ghost')}>
                  {t("Comment lire le score →")}{' '}</Link>
              </div>
            </div>
            <div className="cm-stack" style={{ gap: 14, alignItems: 'center' }}>
              <DemoTag>{t("Exemple réel :")}{' '}{REAL_AUDIT.domain}{t(", audité le")}{' '}{REAL_AUDIT.dateFr} · {t("grille v4")}</DemoTag>
              <ScoreRing score={REAL_AUDIT.score} band={REAL_AUDIT.bandId} date={REAL_AUDIT.dateFr} />
              <ScoreBadge score={REAL_AUDIT.score} date={REAL_AUDIT.dateFr} />
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
