import type { Metadata } from 'next';
import Link from 'next/link';
import { Button, buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { Field } from '@/components/Field';
import { ScoreBadge } from '@/components/ScoreBadge';
import { ScoreRing } from '@/components/ScoreRing';
import { SiteShell } from '@/components/SiteHeader';
import { EXAMPLE_DATE_FR, EXAMPLE_OUTCOME } from '@/lib/clairmark/example';
import { CRITERIA, GRID_LABEL, PILLARS } from '@/lib/clairmark/grid';
import { bandForScore } from '@/lib/clairmark/scoring';

const STEPS = [
  {
    title: 'Vous entrez l’adresse de votre site',
    body: 'Aucun compte, aucune installation. Clairmark lit les pages publiques comme le ferait un visiteur curieux.',
  },
  {
    title: 'La grille v2 analyse vos preuves',
    body: 'Jusqu’à quatre pages utiles : accueil, clients, tarifs et mentions légales. Chaque point s’appuie sur un extrait cité.',
  },
  {
    title: 'Vous obtenez un score et trois priorités',
    body: 'Un score sur 100, daté, avec les trois freins à corriger en premier et un badge public à afficher.',
  },
];

const STD_DESCRIPTION =
  'Clairmark analyse la preuve sociale de votre site SaaS : score sur 100 daté, 21 critères, preuves citées, plan d’action et badge public. Rapport complet gratuit.';

export const metadata: Metadata = {
  title: 'Clairmark — Voyez ce qui freine la confiance, puis prouvez vos progrès.',
  description: STD_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    siteName: 'Clairmark',
    url: '/',
    title: 'Clairmark — Voyez ce qui freine la confiance, puis prouvez vos progrès.',
    description: STD_DESCRIPTION,
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Clairmark — audit de preuve sociale pour SaaS' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Clairmark — Voyez ce qui freine la confiance, puis prouvez vos progrès.',
    description: STD_DESCRIPTION,
    images: ['/opengraph-image'],
  },
};

export default function HomePage() {
  const exampleBand = bandForScore(EXAMPLE_OUTCOME.score);
  return (
    <SiteShell>
      <section className="cm-hero cm-section">
        <div className="cm-container cm-hero__grid">
          <div className="cm-stack" style={{ gap: 20 }}>
            <span className="cm-eyebrow">Audit de preuve sociale pour SaaS B2B</span>
            <h1 className="cm-h1">
              Voyez ce qui freine la confiance,
              <br />
              puis prouvez vos progrès.
            </h1>
            <p className="cm-lede">
              Clairmark analyse les preuves sociales de votre site, leur donne un score sur 100 avec une grille datée, et vous
              montre quoi corriger en premier. Sans jugement : des pistes concrètes.
            </p>
            <form className="cm-hero__form" action="/audit" method="get" role="search" aria-label="Auditer mon site">
              <Field
                id="home-url"
                name="url"
                label="L’adresse de votre site"
                hint="Gratuit · 4 pages analysées au maximum · Aucun compte requis"
                placeholder="exemple.fr"
                type="text"
                inputMode="url"
                autoComplete="url"
                autoCapitalize="none"
                spellCheck={false}
                required
                action={
                  <Button type="submit" size="lg">
                    Auditer mon site
                  </Button>
                }
              />
            </form>
            <div className="cm-row">
              <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
                Voir un exemple de rapport
              </Link>
            </div>
          </div>

          <Card hero className="cm-badge-preview" aria-label="Exemple de score">
            <span className="cm-pill cm-pill--outline">Exemple · site fictif</span>
            <ScoreRing score={EXAMPLE_OUTCOME.score} band={EXAMPLE_OUTCOME.band} date={EXAMPLE_DATE_FR} caption={exampleBand.hint} />
            <div className="cm-badge-preview__frame">
              <ScoreBadge score={EXAMPLE_OUTCOME.score} date={EXAMPLE_DATE_FR} variant="dark" />
            </div>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="piliers-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <span className="cm-eyebrow">{GRID_LABEL}</span>
            <h2 id="piliers-titre" className="cm-h2">
              Cinq piliers pondérés : 29 / 26 / 15 / 16 / 14
            </h2>
            <p className="cm-muted" style={{ maxWidth: '62ch' }}>
              La grille est publique et versionnée. Chaque critère vaut des points précis, et aucun point n’est bloqué : tout se
              corrige.
            </p>
          </div>
          <div className="cm-grid cm-grid--3">
            {PILLARS.map((pillar, index) => {
              const count = CRITERIA.filter((c) => c.pillarId === pillar.id).length;
              return (
                <Card key={pillar.id} className="cm-pillar">
                  <span className="cm-pillar__num cm-tnum">0{index + 1}</span>
                  <h3 className="cm-h3">{pillar.label}</h3>
                  <p className="cm-muted">{pillar.summary}</p>
                  <span className="cm-small cm-muted cm-tnum" style={{ marginTop: 'auto', paddingTop: 8 }}>
                    {pillar.points} pts · {count} critères
                  </span>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="etapes-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <span className="cm-eyebrow">Comment ça marche</span>
            <h2 id="etapes-titre" className="cm-h2">
              Trois étapes, aucun compte
            </h2>
          </div>
          <div className="cm-grid cm-grid--3">
            {STEPS.map((step, index) => (
              <Card key={step.title} tone={index === 1 ? 'mint' : 'light'} className="cm-stack" flat>
                <span className="cm-pill">Étape {index + 1}</span>
                <h3 className="cm-h3">{step.title}</h3>
                <p className="cm-muted">{step.body}</p>
              </Card>
            ))}
          </div>
          <div className="cm-row">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              Auditer mon site
            </Link>
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="badge-titre">
        <div className="cm-container">
          <Card tone="ink" className="cm-grid cm-grid--2" style={{ alignItems: 'center', gap: 28 }}>
            <div className="cm-stack" style={{ gap: 12 }}>
              <span className="cm-eyebrow" style={{ color: 'var(--cm-lagoon)' }}>
                Badge public
              </span>
              <h2 id="badge-titre" className="cm-h2">
                Un badge daté, qui renvoie vers votre rapport
              </h2>
              <p style={{ color: 'rgba(246, 251, 250, 0.82)' }}>
                Le score est le chiffre le plus gros. La date d’audit est toujours visible, et le badge indique « à actualiser »
                après 90 jours. Le client ne peut pas modifier le score.
              </p>
              <Link href="/exemple-de-rapport" className={buttonClass('secondary')} style={{ borderColor: 'var(--cm-lagoon)', color: 'var(--cm-lagoon)' }}>
                Voir le rapport d’exemple
              </Link>
            </div>
            <div className="cm-badge-preview">
              <div style={{ background: 'var(--cm-paper)', borderRadius: 16, padding: 20, width: '100%', display: 'flex', justifyContent: 'center' }}>
                <ScoreBadge score={EXAMPLE_OUTCOME.score} date={EXAMPLE_DATE_FR} />
              </div>
              <p className="cm-small" style={{ color: 'rgba(246, 251, 250, 0.72)' }}>
                Exemple : « Clairmark · Audité le {EXAMPLE_DATE_FR} · {EXAMPLE_OUTCOME.score}/100 · Calculer le vôtre → »
              </p>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
