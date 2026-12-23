import type { Metadata } from 'next';
import Link from 'next/link';
import { Button, buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { Field } from '@/components/Field';
import { ScoreBadge } from '@/components/ScoreBadge';
import { SiteShell } from '@/components/SiteHeader';
import { CRITERIA, GRID_LABEL, PILLARS } from '@/lib/clairmark/grid';
import { REAL_AUDIT } from '@/lib/clairmark/real-example';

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

          <aside className="cm-real-card" aria-label="Exemple d’audit réel">
            <header className="cm-real-card__head">
              <span className="cm-real-card__tag">Audit réel</span>
              <span className="cm-real-card__meta cm-tnum">{REAL_AUDIT.gridLabel}</span>
            </header>
            <div className="cm-real-card__top">
              <div>
                <div className="cm-real-card__domain">{REAL_AUDIT.domain}</div>
                <div className="cm-real-card__label">
                  <span className={`cm-dot cm-dot--${REAL_AUDIT.bandTone}`} aria-hidden="true" />
                  {REAL_AUDIT.bandLabel} · audité le <span className="cm-tnum">{REAL_AUDIT.dateFr}</span>
                </div>
              </div>
              <div className="cm-real-card__score">
                <span className="cm-real-card__num cm-tnum">{REAL_AUDIT.score}</span>
                <span className="cm-real-card__denom cm-tnum">/100</span>
              </div>
            </div>
            <figure className="cm-real-card__shot">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={REAL_AUDIT.evidence.image} alt={REAL_AUDIT.evidence.alt} width={1280} height={800} loading="eager" />
              <figcaption>Capture réelle de la page d’accueil pendant l’audit.</figcaption>
            </figure>
            <div className="cm-real-card__brake">
              <span className="cm-real-card__brake-label">Frein principal</span>
              <strong>
                {REAL_AUDIT.brake.label} <span className="cm-tnum">· {REAL_AUDIT.brake.gain} pts à gagner</span>
              </strong>
              <p>{REAL_AUDIT.brake.note}</p>
            </div>
          </aside>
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
          <div className="cm-ledger" role="list">
            {PILLARS.map((pillar, index) => {
              const count = CRITERIA.filter((c) => c.pillarId === pillar.id).length;
              return (
                <div key={pillar.id} className="cm-ledger__row" role="listitem">
                  <span className="cm-ledger__idx cm-tnum">0{index + 1}</span>
                  <span className="cm-ledger__weight cm-tnum">
                    {pillar.points}
                    <small>pts</small>
                  </span>
                  <div className="cm-ledger__body">
                    <h3 className="cm-h3">{pillar.label}</h3>
                    <p className="cm-muted">{pillar.summary}</p>
                  </div>
                  <span className="cm-ledger__meta cm-tnum">{count} critères</span>
                </div>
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
          <ol className="cm-steps">
            {STEPS.map((step, index) => (
              <li key={step.title} className="cm-step">
                <span className="cm-step__num cm-tnum">0{index + 1}</span>
                <h3 className="cm-h3">{step.title}</h3>
                <p className="cm-muted">{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="cm-row">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              Auditer mon site
            </Link>
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="preuve-reelle-titre">
        <div className="cm-container">
          <div className="cm-proof-strip">
            <div className="cm-stack" style={{ gap: 12 }}>
              <span className="cm-eyebrow">Ce que montre un audit</span>
              <h2 id="preuve-reelle-titre" className="cm-h2">
                Un constat, son extrait, sa capture
              </h2>
              <p className="cm-muted" style={{ maxWidth: '54ch' }}>
                Chaque point repose sur une preuve lisible sur le site audité. Voici le constat qui coûte le plus de points à{' '}
                {REAL_AUDIT.domain} lors de l’audit réel du <span className="cm-tnum">{REAL_AUDIT.dateFr}</span>.
              </p>
              <blockquote className="cm-proof-strip__quote">
                <span className="cm-proof-strip__label">Extrait cité</span>
                <p>{REAL_AUDIT.evidence.extract}</p>
                <footer className="cm-small cm-muted">
                  {REAL_AUDIT.evidence.position} · <span className="cm-tnum">source : {REAL_AUDIT.evidence.sourceUrl}</span>
                </footer>
              </blockquote>
              <p className="cm-small cm-muted">
                Exemple réel, sans lien avec Clairmark. Pour voir le détail complet des 21 critères, ouvrez{' '}
                <Link href="/exemple-de-rapport">le rapport d’exemple</Link>.
              </p>
            </div>
            <div className="cm-stack" style={{ gap: 12 }}>
              <div className="cm-proof-strip__fix">
                <span className="cm-proof-strip__label">Le frein : {REAL_AUDIT.brake.label}</span>
                <p>
                  <strong className="cm-tnum">+{REAL_AUDIT.brake.gain} points</strong> à gagner, effort faible.
                </p>
                <p className="cm-small">{REAL_AUDIT.brake.fix}.</p>
              </div>
              <ul className="cm-proof-bars" aria-label="Points par pilier lors de cet audit">
                {REAL_AUDIT.pillars.map((p) => (
                  <li key={p.label}>
                    <span className="cm-proof-bars__label">{p.label}</span>
                    <span className="cm-proof-bars__track" aria-hidden="true">
                      <span style={{ width: `${Math.round((p.earned / p.max) * 100)}%` }} />
                    </span>
                    <span className="cm-proof-bars__value cm-tnum">
                      {p.earned}/{p.max}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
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
                <ScoreBadge score={REAL_AUDIT.score} date={REAL_AUDIT.dateFr} />
              </div>
              <p className="cm-small" style={{ color: 'rgba(246, 251, 250, 0.72)' }}>
                Exemple réel : « Clairmark · Audité le {REAL_AUDIT.dateFr} · {REAL_AUDIT.score}/100 · Calculer le vôtre → »
              </p>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
