import type { Metadata } from 'next';
import Link from 'next/link';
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

export const metadata: Metadata = pageMetadata({
  title: 'Badge public daté',
  description:
    'Le badge Clairmark : neutre, daté, non modifiable, il renvoie vers le rapport public et affiche « à actualiser » après 90 jours.',
  path: '/fonctionnalites/badge',
  updated: '2026-12-23',
});

export default function BadgeFeaturePage() {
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
          breadcrumb={[{ href: '/', label: 'Accueil' }, { href: '/fonctionnalites', label: 'Fonctionnalités' }, { label: 'Badge public' }]}
          path="/fonctionnalites/badge"
          eyebrow="Fonctionnalité · disponible"
          title="Un badge daté, qui renvoie vers votre rapport"
          lede="Le badge Clairmark n’est pas une décoration. Il affiche votre score, la date de l’audit et un lien vers le rapport public. Il reste neutre, le score est le chiffre le plus gros, et personne ne peut le modifier à la main."
          compact
        >
          <div className="cm-row">
            <Button href="/audit" size="lg">
              Auditer mon site
            </Button>
            <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
              Voir un rapport public
            </Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label="Exemples de badge">
        <div className="cm-container cm-stack--lg cm-stack">
          <DemoTag>badge fictif d’un audit du {date}, score {score}/100.</DemoTag>

          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 12 }}>
              <h2 className="cm-h3">Sur fond clair (version à intégrer)</h2>
              <div style={{ background: 'var(--cm-paper)', borderRadius: 14, padding: 22, display: 'flex', justifyContent: 'center' }}>
                <ScoreBadge score={score} date={date} domain="exemple.fr" />
              </div>
              <p className="cm-small cm-muted">
                Logo clairmark, score {score}/100, domaine audité, date et appel vers le rapport. Inter Display embarquée.
              </p>
            </Card>
            <Card tone="ink" className="cm-stack" style={{ gap: 12 }}>
              <h2 className="cm-h3">Sur fond sombre</h2>
              <div style={{ borderRadius: 14, padding: 22, display: 'flex', justifyContent: 'center', background: 'rgba(0,0,0,0.25)' }}>
                <ScoreBadge score={score} date={date} domain="exemple.fr" variant="dark" />
              </div>
              <p className="cm-small" style={{ color: 'rgba(246,251,250,0.75)' }}>
                Même contenu, même sobriété : le badge s’intègre dans un pied de page sombre sans crier.
              </p>
            </Card>
          </div>

          <Card className="cm-stack" style={{ gap: 14 }}>
            <h2 className="cm-h2">Le code à copier</h2>
            <p className="cm-muted">
              Une iframe de hauteur fixe 64 px, chargée en différé, avec le logo vectoriel et Inter Display de Clairmark. Le
              score, le domaine et la date viennent de l’audit enregistré : rien ne se règle par paramètre d’URL. Une variante
              image SVG et les téléchargements PNG (×2, fond transparent) et SVG sont proposés sur la page /badge/[id].
            </p>
            <CopyField label="Iframe à coller dans votre pied de page" value={embed} />
            <p className="cm-small cm-muted">
              Le code réel, avec votre identifiant d’audit, s’affiche à la fin de votre audit puis sur la page /badge/[id].
            </p>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="regles-badge-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="regles-badge-titre" className="cm-h2">
            Quatre règles, aucune exception
          </h2>
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">Règle 1</span>
              <h3 className="cm-h3">Le score n’est pas modifiable</h3>
              <p className="cm-muted">
                L’image est générée par Clairmark à partir de l’audit enregistré. Le site audité ne peut ni choisir un autre
                score, ni retirer la mention « à actualiser », ni changer la date.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">Règle 2</span>
              <h3 className="cm-h3">La date est obligatoire</h3>
              <p className="cm-muted">
                Un score sans date ne veut rien dire. Le badge affiche toujours « Audité le jj.mm.aaaa », même quand le score
                est élevé.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">Règle 3</span>
              <h3 className="cm-h3">« À actualiser » après {BADGE_REFRESH_DAYS} jours</h3>
              <p className="cm-muted">
                Passé {BADGE_REFRESH_DAYS} jours, la mention « à actualiser » apparaît automatiquement. Un nouvel audit remet le
                badge à jour, avec une nouvelle date.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">Règle 4</span>
              <h3 className="cm-h3">Le badge reste neutre</h3>
              <p className="cm-muted">
                Pas de vert, pas de rouge, pas de mention « certifié ». Le badge public ne porte pas la couleur du score : le
                chiffre et le rapport suffisent. Il n’est pas un label de conformité.
              </p>
            </Card>
          </div>
          <div className="cm-row">
            <Link href="/fonctionnalites/score" className={buttonClass('secondary')}>
              ← Score sur 100
            </Link>
            <Link href="/fonctionnalites/suivi" className={buttonClass('secondary')}>
              Suivi des progrès →
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
