import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { JsonLd } from '@/components/JsonLd';
import { SiteShell } from '@/components/SiteHeader';
import { CRITERIA, GRID_LABEL, PILLARS } from '@/lib/clairmark/grid-v3';
import { AGENCE_FEATURES, PRO_FEATURES } from '@/lib/clairmark/plans';
import { REAL_AUDIT, SECOND_REAL_AUDIT } from '@/lib/clairmark/real-example';
import { WHOP_CHECKOUT_URLS, WHOP_PAYMENT_MENTION, WHOP_TAX_MENTION } from '@/lib/clairmark/whop';
import {
  jsonLdFaq,
  jsonLdOrganization,
  jsonLdSoftwareApplication,
  jsonLdWebSite,
  pageMetadata,
  SITE_DESCRIPTION,
} from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Clairmark — Audit de preuve sociale pour SaaS B2B',
  description: SITE_DESCRIPTION,
  path: '/',
  imageAlt: 'Clairmark — audit de preuve sociale pour SaaS',
});

const STEPS = [
  {
    title: 'Vous entrez l’adresse de votre site',
    body: 'Aucun compte, aucune installation. Clairmark lit les pages publiques comme le ferait un visiteur curieux.',
  },
  {
    title: 'La grille v3 analyse vos preuves',
    body: 'Jusqu’à trois pages utiles sans compte (accueil, tarifs, confidentialité ou mentions), quatre avec un compte gratuit.',
  },
  {
    title: 'Vous obtenez un score et trois priorités',
    body: 'Un score sur 100, daté, avec les trois freins à corriger en premier et un badge public à afficher.',
  },
];

const FAQ_ITEMS = [
  {
    question: 'Clairmark, qu’est-ce que c’est ?',
    answer:
      'Clairmark est un service indépendant édité en France. Il audite la preuve sociale d’un site SaaS : 26 critères répartis sur 6 piliers pondérés, un score sur 100 daté, les preuves citées et un plan d’action.',
  },
  {
    question: 'L’audit est-il vraiment gratuit ?',
    answer:
      'Oui. Un audit et son rapport complet (score, six piliers, 26 critères, preuves, plan d’action, badge) sont gratuits et accessibles sans compte. Jusqu’à 3 pages sont analysées sans compte, 4 avec un compte gratuit. Les offres Pro et Agence financent le suivi dans la durée.',
  },
  {
    question: 'Que mesure la grille v3 ?',
    answer:
      'La grille v3 mesure la crédibilité de l’éditeur, les témoignages et avis, la qualité du service, les cookies et la vie privée, la sécurité et les données. La mise en page ne pèse que 2 points sur 100. Aucun critère n’est bloquant : tout se corrige.',
  },
  {
    question: 'Le score est-il modifiable ?',
    answer:
      'Non. Le score est calculé à partir des pages publiques, daté, et chaque point s’appuie sur un extrait ou une capture. Un site audité ne peut pas modifier son score ; il peut contester un constat par la procédure de contestation et retrait.',
  },
  {
    question: 'Comment se passe le paiement ?',
    answer: `Paiement sécurisé par Whop, résiliable, sans engagement. Pro : 19 € HT / mois. Agence : 79 € HT / mois. ${WHOP_TAX_MENTION}. L’abonnement est mensuel et résiliable à tout moment, sans remboursement au prorata.`,
  },
  {
    question: 'Puis-je suivre mes progrès ?',
    answer:
      'Oui. Chaque audit est conservé dans l’historique de votre espace, avec les points gagnés pilier par pilier et le plan d’action coché. Le badge public affiche toujours la date de l’audit et indique « à actualiser » après 90 jours.',
  },
];

function Check() {
  return (
    <span className="cm-lp-check" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" focusable="false">
        <path d="M2.5 6.2 5 8.7l4.5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ compte?: string }> }) {
  const { compte } = await searchParams;
  return (
    <SiteShell>
      <JsonLd data={[jsonLdOrganization(), jsonLdWebSite(), jsonLdSoftwareApplication(), jsonLdFaq(FAQ_ITEMS)]} />

      {compte === 'supprime' ? (
        <div className="cm-container" style={{ paddingTop: 24 }}>
          <p className="cm-notice cm-notice--success" role="status" data-testid="compte-supprime">
            Votre compte Clairmark et toutes ses données ont été supprimés définitivement.
          </p>
        </div>
      ) : null}

      {/* ------------------------------- Héro ------------------------------- */}
      <section className="cm-lp-hero">
        <div className="cm-lp-hero__glow" aria-hidden="true" />
        <div className="cm-container cm-lp-hero__grid">
          <div className="cm-lp-hero__copy">
            <span className="cm-lp-chip">
              <span className="cm-dot cm-dot--teal" aria-hidden="true" />
              Audit de preuve sociale pour SaaS B2B
            </span>
            <h1 className="cm-lp-h1">
              Voyez ce qui freine la confiance.
              <br />
              <span className="cm-lp-h1__soft">Puis prouvez vos progrès.</span>
            </h1>
            <p className="cm-lp-lede">
              Clairmark audite la preuve sociale de votre site SaaS : <strong>26 critères</strong>, un score sur 100 et un
              plan d’action daté. Chaque constat cite sa source.
            </p>

            <form className="cm-lp-urlform" action="/audit" method="get" role="search" aria-label="Auditer mon site">
              <label htmlFor="home-url" className="cm-visually-hidden">
                L’adresse de votre site
              </label>
              <div className="cm-lp-urlform__row">
                <input
                  id="home-url"
                  name="url"
                  className="cm-lp-urlform__input"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  placeholder="L’adresse de votre site — exemple.fr"
                  aria-describedby="home-url-hint"
                />
                <button type="submit" className={buttonClass('primary', 'md', false, 'cm-lp-urlform__btn')}>
                  Auditer mon site
                </button>
              </div>
              <p id="home-url-hint" className="cm-lp-urlform__hint">
                Gratuit, sans compte · 3 pages analysées (4 avec un compte) · Résultat daté
              </p>
            </form>
          </div>

          <aside className="cm-lp-report" aria-label="Exemple d’audit réel — site tiers, pas un client Clairmark">
            <header className="cm-lp-report__head">
              <span className="cm-lp-report__tag">
                <span className="cm-dot cm-dot--teal" aria-hidden="true" />
                Exemple d’audit réel
              </span>
              <span className="cm-lp-report__meta cm-tnum">{REAL_AUDIT.gridLabel}</span>
            </header>

            <div className="cm-lp-report__score">
              <div className="cm-lp-report__domainwrap">
                <span className="cm-lp-report__domain">{REAL_AUDIT.domain}</span>
                <span className="cm-lp-report__status">
                  <span className={`cm-dot cm-dot--${REAL_AUDIT.bandTone}`} aria-hidden="true" />
                  {REAL_AUDIT.bandLabel} · audité le <span className="cm-tnum">{REAL_AUDIT.dateFr}</span>
                </span>
              </div>
              <div className="cm-lp-report__num">
                <span className="cm-tnum">{REAL_AUDIT.score}</span>
                <small className="cm-tnum">/100</small>
              </div>
            </div>

            <ul className="cm-lp-report__bars" aria-label="Points par pilier lors de cet audit">
              {REAL_AUDIT.pillars.map((pillar) => (
                <li key={pillar.label}>
                  <span className="cm-lp-report__barlabel">{pillar.label}</span>
                  <span className="cm-lp-report__track" aria-hidden="true">
                    <span style={{ width: `${Math.round((pillar.earned / pillar.max) * 100)}%` }} />
                  </span>
                  <span className="cm-lp-report__barval cm-tnum">
                    {pillar.earned}/{pillar.max}
                  </span>
                </li>
              ))}
            </ul>

            <div className="cm-lp-report__brake">
              <span className="cm-lp-report__brakelabel">Frein principal</span>
              <strong>
                {REAL_AUDIT.brake.label} · <span className="cm-tnum">+{REAL_AUDIT.brake.gain} pts</span>
              </strong>
              <p>{REAL_AUDIT.brake.note}</p>
            </div>

            <p className="cm-lp-report__disclaimer">
              Site tiers public, sans lien avec Clairmark : ce n’est pas un client ni un témoignage.
            </p>
          </aside>
        </div>
      </section>

      {/* ---------------------------- La preuve d'abord ---------------------------- */}
      <section className="cm-section" aria-labelledby="preuve-titre">
        <div className="cm-container">
          <div className="cm-lp-head">
            <span className="cm-eyebrow">Le rapport public</span>
            <h2 id="preuve-titre" className="cm-lp-h2">
              Un score sur 100. Chaque point a une source.
            </h2>
            <p className="cm-lp-head__lede">
              Le rapport de {REAL_AUDIT.domain}, audité le <span className="cm-tnum">{REAL_AUDIT.observationDateFr}</span> avec la{' '}
              {REAL_AUDIT.gridLabel} : six piliers, 26 critères, et pour chacun un extrait, un en-tête HTTP ou une balise
              réellement observés.
            </p>
          </div>

          <div className="cm-lp-showcase">
            <figure className="cm-lp-browser">
              <div className="cm-lp-browser__bar" aria-hidden="true">
                <span className="cm-lp-browser__dots">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="cm-lp-browser__url">clairmark · rapport de {REAL_AUDIT.domain}</span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={REAL_AUDIT.reportImage.src}
                alt={REAL_AUDIT.reportImage.alt}
                width={1280}
                height={800}
                loading="lazy"
              />
              <figcaption>Capture réelle du rapport public de {REAL_AUDIT.domain} pendant l’audit.</figcaption>
            </figure>

            <div className="cm-lp-showcase__side">
              <blockquote className="cm-lp-quote">
                <span className="cm-lp-quote__label">
                  Extrait cité — critère « {REAL_AUDIT.evidence.criterion} », {REAL_AUDIT.evidence.score}
                </span>
                <p>{REAL_AUDIT.evidence.extract}</p>
                <footer className="cm-small cm-muted">
                  {REAL_AUDIT.evidence.position} · relevé le <span className="cm-tnum">{REAL_AUDIT.observationDateFr}</span> ·{' '}
                  <a href={REAL_AUDIT.evidence.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Vérifier la source sur linear.app
                  </a>
                </footer>
              </blockquote>

              <div className="cm-lp-fix">
                <span className="cm-lp-fix__label">
                  Le frein : {REAL_AUDIT.brake.label} · {REAL_AUDIT.brake.pillarLabel}
                </span>
                <p>
                  <strong className="cm-tnum">+{REAL_AUDIT.brake.gain} points</strong> à gagner, effort faible.
                </p>
                <p className="cm-small">{REAL_AUDIT.brake.fix}.</p>
              </div>
            </div>
          </div>

          <article className="cm-lp-case cm-lp-case--wide">
            <div className="cm-lp-case__top">
              <span className="cm-lp-case__domain">{SECOND_REAL_AUDIT.domain}</span>
              <span className="cm-lp-case__score cm-tnum">{SECOND_REAL_AUDIT.score}/100</span>
            </div>
            <p className="cm-lp-case__band">
              <span className="cm-dot cm-dot--warning" aria-hidden="true" />
              {SECOND_REAL_AUDIT.bandLabel} · audité le <span className="cm-tnum">{SECOND_REAL_AUDIT.observationDateFr}</span> ·{' '}
              {SECOND_REAL_AUDIT.brake.pillarLabel}
            </p>
            <p className="cm-small cm-muted">
              Frein principal : {SECOND_REAL_AUDIT.brake.label} (<strong className="cm-tnum">+{SECOND_REAL_AUDIT.brake.gain} pts</strong>).{' '}
              {SECOND_REAL_AUDIT.brake.note}
            </p>
          </article>
          <p className="cm-small cm-muted cm-lp-fineprint">
            Ces deux exemples sont des audits réels de sites publics, sans lien avec Clairmark : ce ne sont ni des clients ni
            des témoignages. Ils sont datés et rejoués avec la même grille que votre site.
          </p>
        </div>
      </section>

      {/* ------------------------------- La méthode ------------------------------- */}
      <section className="cm-section cm-lp-section--alt" aria-labelledby="methode-titre">
        <div className="cm-container">
          <div className="cm-lp-head">
            <span className="cm-eyebrow">Comment ça marche</span>
            <h2 className="cm-lp-h2">De l’adresse au score, en trois étapes</h2>
          </div>
          <ol className="cm-lp-steps">
            {STEPS.map((step, index) => (
              <li key={step.title} className="cm-lp-step">
                <span className="cm-lp-step__num cm-tnum">0{index + 1}</span>
                <h3 className="cm-lp-step__title">{step.title}</h3>
                <p className="cm-lp-step__body">{step.body}</p>
              </li>
            ))}
          </ol>

          <div className="cm-lp-head cm-lp-methodhead">
            <span className="cm-eyebrow">{GRID_LABEL}</span>
            <h2 id="methode-titre" className="cm-lp-h2">
              Six piliers pondérés, 26 critères, 100 points
            </h2>
            <p className="cm-lp-head__lede">
              La grille est publique et versionnée. Chaque critère vaut des points précis, et aucun point n’est bloqué : tout se
              corrige.
            </p>
          </div>
          <div className="cm-lp-pillars">
            {PILLARS.map((pillar, index) => {
              const count = CRITERIA.filter((c) => c.pillarId === pillar.id).length;
              return (
                <article key={pillar.id} className="cm-lp-pillar">
                  <div className="cm-lp-pillar__top">
                    <span className="cm-lp-pillar__idx cm-tnum">0{index + 1}</span>
                    <span className="cm-lp-pillar__pts cm-tnum">
                      {pillar.points}
                      <small> pts</small>
                    </span>
                  </div>
                  <h3 className="cm-lp-pillar__title">{pillar.label}</h3>
                  <p className="cm-lp-pillar__text">{pillar.summary}</p>
                  <div className="cm-lp-pillar__foot">
                    <span className="cm-lp-pillar__crit cm-tnum">{count} critères</span>
                    <span className="cm-lp-pillar__bar" aria-hidden="true">
                      <span style={{ width: `${pillar.points}%` }} />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="cm-lp-actions">
            <Link href="/methode" className={buttonClass('secondary')}>
              Lire la méthode →
            </Link>
          </div>
        </div>
      </section>

      {/* ---------------------------------- Tarifs ---------------------------------- */}
      <section className="cm-section" aria-labelledby="tarifs-titre">
        <div className="cm-container">
          <div className="cm-lp-head cm-lp-head--center">
            <span className="cm-eyebrow">Tarifs</span>
            <h2 id="tarifs-titre" className="cm-lp-h2">
              Le rapport complet est gratuit. Pro et Agence pour aller plus loin.
            </h2>
            <p className="cm-lp-head__lede">
              Prix en euros HT ; {WHOP_TAX_MENTION.toLowerCase()}. {WHOP_PAYMENT_MENTION}
            </p>
          </div>

          <div className="cm-lp-pricing">
            <article className="cm-lp-plan">
              <div className="cm-lp-plan__head">
                <h3 className="cm-lp-plan__name">Gratuit</h3>
                <p className="cm-lp-plan__tagline">Pour voir où vous en êtes, rapport entier compris.</p>
              </div>
              <div className="cm-lp-plan__price">
                <span className="cm-lp-plan__amount cm-tnum">0 €</span>
              </div>
              <ul className="cm-lp-plan__list">
                {[
                  'Jusqu’à 3 sites suivis',
                  'Rapport complet : score, 6 piliers, 26 critères',
                  'Chaque preuve citée et le plan d’action',
                  'Historique, rapport public et badge daté',
                ].map((feature) => (
                  <li key={feature}>
                    <Check />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <div className="cm-lp-plan__foot">
                <Link href="/audit" className={buttonClass('secondary', 'md', true)}>
                  Auditer mon site
                </Link>
                <span className="cm-small cm-muted">Sans compte ou avec un compte gratuit.</span>
              </div>
            </article>

            <article className="cm-lp-plan cm-lp-plan--featured">
              <div className="cm-lp-plan__head">
                <div className="cm-lp-plan__namerow">
                  <h3 className="cm-lp-plan__name">Pro</h3>
                  <span className="cm-lp-plan__pill">Sans engagement</span>
                </div>
                <p className="cm-lp-plan__tagline">Pour suivre plusieurs sites dans la durée.</p>
              </div>
              <div className="cm-lp-plan__price">
                <span className="cm-lp-plan__amount cm-tnum">19 €</span>
                <span className="cm-lp-plan__period">HT / mois</span>
              </div>
              <p className="cm-lp-plan__tax">HT, TVA ajoutée au paiement</p>
              <ul className="cm-lp-plan__list">
                {PRO_FEATURES.map((feature) => (
                  <li key={feature}>
                    <Check />
                    <span>{feature}</span>
                  </li>
                ))}
                <li>
                  <Check />
                  <span>Tout le gratuit, avec le rapport complet à chaque audit</span>
                </li>
              </ul>
              <div className="cm-lp-plan__foot">
                <a
                  href={WHOP_CHECKOUT_URLS.pro}
                  className={buttonClass('primary', 'md', true)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="checkout-pro"
                >
                  Choisir Pro
                </a>
                <span className="cm-small cm-muted">{WHOP_PAYMENT_MENTION}</span>
              </div>
            </article>

            <article className="cm-lp-plan">
              <div className="cm-lp-plan__head">
                <h3 className="cm-lp-plan__name">Agence</h3>
                <p className="cm-lp-plan__tagline">Pour plusieurs sites clients, à votre marque.</p>
              </div>
              <div className="cm-lp-plan__price">
                <span className="cm-lp-plan__amount cm-tnum">79 €</span>
                <span className="cm-lp-plan__period">HT / mois</span>
              </div>
              <p className="cm-lp-plan__tax">HT, TVA ajoutée au paiement</p>
              <ul className="cm-lp-plan__list">
                {AGENCE_FEATURES.map((feature) => (
                  <li key={feature}>
                    <Check />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <div className="cm-lp-plan__foot">
                <a
                  href={WHOP_CHECKOUT_URLS.agence}
                  className={buttonClass('secondary', 'md', true)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="checkout-agence"
                >
                  Choisir Agence
                </a>
                <span className="cm-small cm-muted">{WHOP_PAYMENT_MENTION}</span>
              </div>
            </article>
          </div>

          <p className="cm-small cm-muted cm-lp-fineprint cm-lp-fineprint--center">
            Le rapport complet reste gratuit sur toutes les offres. Détail des limites et questions avant de payer :{' '}
            <Link href="/tarifs">voir les tarifs complets</Link>.
          </p>
        </div>
      </section>

      {/* ----------------------------------- FAQ ----------------------------------- */}
      <section className="cm-section cm-lp-section--alt" aria-labelledby="faq-titre">
        <div className="cm-container cm-lp-faqgrid">
          <div className="cm-lp-faqgrid__intro">
            <span className="cm-eyebrow">FAQ</span>
            <h2 id="faq-titre" className="cm-lp-h2">
              Questions fréquentes
            </h2>
            <p className="cm-lp-head__lede">
              Tout ce qu’il faut savoir avant de lancer un audit ou de choisir une offre.
            </p>
          </div>
          <div className="cm-lp-faq">
            {FAQ_ITEMS.map((item) => (
              <details key={item.question} className="cm-lp-faq__item">
                <summary>
                  <span>{item.question}</span>
                  <span className="cm-lp-faq__icon" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------- Contact ---------------------------------- */}
      <section className="cm-section cm-lp-section--tight" aria-labelledby="contact-accueil-titre">
        <div className="cm-container">
          <div className="cm-lp-contactline">
            <div>
              <h2 id="contact-accueil-titre" className="cm-lp-h2">
                Une question ou un constat à contester ?
              </h2>
              <p className="cm-muted">
                Le formulaire de contact est sur la page dédiée. Nous répondons en général sous deux jours ouvrés.
              </p>
            </div>
            <Link href="/contact" className={buttonClass('secondary')}>
              Écrire à Clairmark
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
