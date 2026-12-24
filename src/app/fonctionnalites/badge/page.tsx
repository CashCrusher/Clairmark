import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { Button, buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { CopyField } from '@/components/CopyField';
import { DemoTag } from '@/components/DemoTag';
import { PageHead } from '@/components/PageHead';
import { ScoreBadge } from '@/components/ScoreBadge';
import { SiteShell } from '@/components/SiteHeader';
import { EXAMPLE_DATE_FR, EXAMPLE_OUTCOME } from '@/lib/clairmark/example';
import { badgeIframeSnippet } from '@/lib/clairmark/badge-embed';
import { BADGE_REFRESH_DAYS } from '@/lib/clairmark/scoring';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Badge public daté"),
  description:
    t("Le badge Clairmark : neutre, daté, non modifiable, il renvoie vers le rapport public et affiche « à actualiser » après 90 jours."),
  path: '/fonctionnalites/badge',
  updated: '2026-12-23',
  locale,
});
}

export default async function BadgeFeaturePage() {
  const t = await getT();
  const score = EXAMPLE_OUTCOME.score;
  const date = EXAMPLE_DATE_FR;
  const embed = badgeIframeSnippet(
    {
      appUrl: 'https://clairmark-beta.vercel.app',
      auditId: 'aud_exemple',
      reportUrl: 'https://clairmark-beta.vercel.app/rapport/aud_exemple',
      domain: 'exemple.fr',
      score,
      date,
    },
    'light',
  );

  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/fonctionnalites', label: t("Fonctionnalités") }, { label: t("Badge public") }]}
          path="/fonctionnalites/badge"
          eyebrow={t("Fonctionnalité · disponible")}
          title={t("Un badge daté, qui renvoie vers votre rapport")}
          lede={t("Le badge Clairmark n’est pas une décoration. Il affiche votre score, la date de l’audit et un lien vers le rapport public. Il reste neutre, le score est le chiffre le plus gros, et personne ne peut le modifier à la main.")}
          compact
        >
          <div className="cm-row">
            <Button href="/audit" size="lg">
              {t("Auditer mon site")}{' '}</Button>
            <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
              {t("Voir un rapport public")}{' '}</Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label={t("Exemples de badge")}>
        <div className="cm-container cm-stack--lg cm-stack">
          <DemoTag>{t("badge fictif d’un audit du")}{' '}{date}, score {score}/100.</DemoTag>

          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 12 }}>
              <h2 className="cm-h3">{t("Sur fond clair (version à intégrer)")}</h2>
              <div style={{ background: 'var(--cm-paper)', borderRadius: 14, padding: 22, display: 'flex', justifyContent: 'center' }}>
                <ScoreBadge score={score} date={date} domain="exemple.fr" />
              </div>
              <p className="cm-small cm-muted">
                {t("Logo clairmark, score")}{' '}{score}{t("/100, domaine audité, date et appel vers le rapport. Inter Display embarquée.")}{' '}</p>
            </Card>
            <Card tone="ink" className="cm-stack" style={{ gap: 12 }}>
              <h2 className="cm-h3">{t("Sur fond sombre")}</h2>
              <div style={{ borderRadius: 14, padding: 22, display: 'flex', justifyContent: 'center', background: 'rgba(0,0,0,0.25)' }}>
                <ScoreBadge score={score} date={date} domain="exemple.fr" variant="dark" />
              </div>
              <p className="cm-small" style={{ color: 'rgba(246,251,250,0.75)' }}>
                {t("Même contenu, même sobriété : le badge s’intègre dans un pied de page sombre sans crier.")}{' '}</p>
            </Card>
          </div>

          <Card className="cm-stack" style={{ gap: 14 }}>
            <h2 className="cm-h2">{t("Le code à copier")}</h2>
            <p className="cm-muted">
              {t("Une iframe de hauteur fixe 64 px, chargée en différé, avec le logo vectoriel et Inter Display de Clairmark. Le score, le domaine et la date viennent de l’audit enregistré : rien ne se règle par paramètre d’URL. Une variante image SVG et les téléchargements PNG (×2, fond transparent) et SVG sont proposés sur la page /badge/[id].")}{' '}</p>
            <CopyField label={t("Iframe à coller dans votre pied de page")} value={embed} />
            <p className="cm-small cm-muted">
              {t("Le code réel, avec votre identifiant d’audit, s’affiche à la fin de votre audit puis sur la page /badge/[id].")}{' '}</p>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="regles-badge-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="regles-badge-titre" className="cm-h2">
            {t("Quatre règles, aucune exception")}{' '}</h2>
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">{t("Règle 1")}</span>
              <h3 className="cm-h3">{t("Le score n’est pas modifiable")}</h3>
              <p className="cm-muted">
                {t("L’image est générée par Clairmark à partir de l’audit enregistré. Le site audité ne peut ni choisir un autre score, ni retirer la mention « à actualiser », ni changer la date.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">{t("Règle 2")}</span>
              <h3 className="cm-h3">{t("La date est obligatoire")}</h3>
              <p className="cm-muted">
                {t("Un score sans date ne veut rien dire. Le badge affiche toujours « Audité le jj.mm.aaaa », même quand le score est élevé.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">{t("Règle 3")}</span>
              <h3 className="cm-h3">{t("« À actualiser » après")}{' '}{BADGE_REFRESH_DAYS} jours</h3>
              <p className="cm-muted">
                {t("Passé")}{' '}{BADGE_REFRESH_DAYS} {t("jours, la mention « à actualiser » apparaît automatiquement. Un nouvel audit remet le badge à jour, avec une nouvelle date.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">{t("Règle 4")}</span>
              <h3 className="cm-h3">{t("Le badge reste neutre")}</h3>
              <p className="cm-muted">
                {t("Pas de vert, pas de rouge, pas de mention « certifié ». Le badge public ne porte pas la couleur du score : le chiffre et le rapport suffisent. Il n’est pas un label de conformité.")}{' '}</p>
            </Card>
          </div>
          <div className="cm-row">
            <Link href="/fonctionnalites/score" className={buttonClass('secondary')}>
              {t("← Score sur 100")}{' '}</Link>
            <Link href="/fonctionnalites/suivi" className={buttonClass('secondary')}>
              {t("Suivi des progrès →")}{' '}</Link>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
