import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { AnatomyTabs } from '@/components/landing/AnatomyTabs';
import { BadgePreview } from '@/components/landing/BadgePreview';
import { BeforeAfter } from '@/components/landing/BeforeAfter';
import { CheckoutLink } from '@/components/landing/CheckoutLink';
import { HeroDemo } from '@/components/landing/HeroDemo';
import { HowItWorks } from '@/components/landing/HowItWorks';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { PillarsGrid } from '@/components/landing/PillarsGrid';
import { ProblemMock } from '@/components/landing/ProblemMock';
import { Simulator } from '@/components/landing/Simulator';
import { UrlForm } from '@/components/landing/UrlForm';
import { CRITERIA, GRID_LABEL, PILLARS } from '@/lib/clairmark/grid-v3';
import { FACT_BAND } from '@/lib/clairmark/landing-demo';
import { AGENCE_FEATURES, PRO_FEATURES } from '@/lib/clairmark/plans';
import { WHOP_CHECKOUT_URLS, WHOP_PAYMENT_MENTION, WHOP_TAX_MENTION } from '@/lib/clairmark/whop';
import {
  jsonLdFaq,
  jsonLdOrganization,
  jsonLdSoftwareApplication,
  jsonLdWebSite,
  pageMetadata,
} from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Clairmark — Vos visiteurs vous croient-ils ?',
  description:
    'Clairmark note la crédibilité de votre site SaaS sur 100, cite la preuve de chaque constat et vous montre quoi corriger en premier. Rapport complet gratuit, sans compte ni carte bancaire.',
  path: '/',
  imageAlt: 'Clairmark — un score sur 100 pour la crédibilité de votre site SaaS, chaque point cite sa source.',
});

const FAQ_ITEMS = [
  {
    question: 'L’audit est-il vraiment gratuit ?',
    answer:
      'Oui. Le rapport complet — score sur 100, six piliers, 26 critères, preuves citées, plan d’action et badge daté — est gratuit et lisible sans compte. Les offres Pro et Agence financent le suivi dans la durée, pas l’accès au résultat.',
  },
  {
    question: 'Que veut dire le score sur 100 ?',
    answer:
      'Le score est calculé avec la grille v3 : 26 critères répartis sur 6 piliers pondérés. Trois bandes publiques : Critique (0 à 39), À renforcer (40 à 69), Solide (70 à 100). Chaque point s’appuie sur une preuve observée ; quand un critère ne peut pas être mesuré, il est marqué « non mesuré » et aucun point n’est inventé.',
  },
  {
    question: 'Quelles pages sont lues ?',
    answer:
      'L’accueil, puis jusqu’à sept pages utiles choisies parmi clients, tarifs, mentions légales, confidentialité, CGV, contact, presse ou études de cas. Le fichier robots.txt du site est respecté. Le code lit aujourd’hui 8 pages au maximum par audit (plafond configurable jusqu’à 10).',
  },
  {
    question: 'Quelles données sont conservées ?',
    answer:
      'Les audits, constats, preuves et rapports publics sont conservés jusqu’à leur retrait ou leur remplacement, et 24 mois au plus après le dernier audit du site. Les demandes de contact et de contestation sont conservées 24 mois après leur clôture. Le détail est dans la politique de confidentialité.',
  },
  {
    question: 'Le score peut-il être modifié ?',
    answer:
      'Non. Le score est calculé à partir des pages publiques, daté, et chaque point cite sa source. Un site audité ne peut pas modifier son score. Il peut demander le retrait de son rapport public et de son badge, sans avoir à se justifier ; le retrait est effectué sous 10 jours ouvrés.',
  },
  {
    question: 'Comment contester un constat ?',
    answer:
      'Depuis la page Contact, avec le sujet « Contestation d’un score », ou depuis la page Contestation et retrait. Une demande relative à des données personnelles reçoit une réponse sous 30 jours au plus, et une mesure conservatoire est possible sous 48 heures ouvrées en cas d’urgence.',
  },
  {
    question: 'Comment résilier un abonnement ?',
    answer:
      'L’abonnement Pro ou Agence est mensuel, sans engagement, résiliable à tout moment. La résiliation prend effet à la fin de la période déjà réglée, sans remboursement au prorata. Le paiement et la facturation passent par Whop.',
  },
];

const COMPARE_ROWS: { label: string; gratuit: string; pro: string; agence: string }[] = [
  { label: 'Prix', gratuit: '0 €', pro: '19 € HT / mois', agence: '79 € HT / mois' },
  { label: 'Sites suivis', gratuit: 'Jusqu’à 3', pro: 'Plus de 3 (jusqu’à 10)', agence: 'Jusqu’à 10 sites clients' },
  { label: 'Audits', gratuit: '5 par heure, 1 par domaine toutes les 30 min', pro: 'Illimités', agence: 'Illimités' },
  { label: 'Rapport complet (26 critères, preuves, plan d’action)', gratuit: 'Oui', pro: 'Oui', agence: 'Oui' },
  { label: 'Historique et badge daté', gratuit: 'Oui', pro: 'Oui', agence: 'Oui' },
  { label: 'Suivi automatique et relances planifiées', gratuit: 'Non', pro: 'Oui', agence: 'Oui' },
  { label: 'Comparatif concurrents sur la même grille', gratuit: 'Non', pro: 'Oui', agence: 'Oui' },
  { label: 'Export PDF', gratuit: 'Non', pro: 'Oui', agence: 'Oui (à votre marque)' },
  { label: 'Rapports à la marque de l’agence', gratuit: 'Non', pro: 'Non', agence: 'Oui' },
  { label: 'Vue multi-sites', gratuit: 'Non', pro: 'Non', agence: 'Oui' },
];

function Check() {
  return (
    <span className="lp-check" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" focusable="false">
        <path d="M2.5 6.2 5 8.7l4.5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ compte?: string }> }) {
  const { compte } = await searchParams;

  return (
    <div className="lp">
      <a className="cm-skip-link" href="#contenu">
        Aller au contenu
      </a>
      <JsonLd data={[jsonLdOrganization(), jsonLdWebSite(), jsonLdSoftwareApplication(), jsonLdFaq(FAQ_ITEMS)]} />
      <LandingHeader />

      <main id="contenu">
        {compte === 'supprime' ? (
          <div className="lp-wrap" style={{ paddingTop: 24 }}>
            <p className="cm-notice cm-notice--success" role="status" data-testid="compte-supprime">
              Votre compte Clairmark et toutes ses données ont été supprimés définitivement.
            </p>
          </div>
        ) : null}

        {/* 6.2 — Premier écran : titre, champ d'URL, démo du rapport. */}
        <section className="lp-hero" id="audit" aria-labelledby="lp-hero-title">
          <div className="lp-wrap lp-hero__grid">
            <div className="lp-hero__copy">
              <h1 id="lp-hero-title" className="lp-h1">
                Vos visiteurs vous croient-ils ?
              </h1>
              <p className="lp-lede">
                Clairmark note la crédibilité de votre site SaaS sur 100 et vous montre quoi corriger en premier.
              </p>
              <UrlForm inputId="home-url" variant="hero" />
            </div>
            <div className="lp-hero__demo">
              <HeroDemo />
            </div>
          </div>
        </section>

        {/* 6.3 — Bande de faits (chiffres vérifiés dans le code). */}
        <section className="lp-facts" aria-label="Les faits de Clairmark">
          <div className="lp-wrap">
            <ul className="lp-facts__list">
              {FACT_BAND.map((fact) => (
                <li key={fact.label}>
                  <span className="lp-facts__value cm-tnum">{fact.value}</span>
                  <span className="lp-facts__label">{fact.label}</span>
                  <span className="lp-facts__note">{fact.note}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 6.4 — Le problème : trois zones annotées sur une page fictive. */}
        <section className="lp-section lp-section--line" aria-labelledby="lp-problem-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">Le problème</span>
              <h2 id="lp-problem-title" className="lp-h2">
                Un acheteur cherche des raisons de douter.
              </h2>
              <p className="lp-head__lede">
                Avant de confier sa carte ou son e-mail, il regarde qui parle, qui édite et ce que le site fait de ses données.
                Trois zones suffisent à faire hésiter.
              </p>
            </div>
            <ProblemMock />
          </div>
        </section>

        {/* 6.5 — Avant / après sur la même page fictive. */}
        <section className="lp-section" aria-labelledby="lp-ba-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">Avant / après</span>
              <h2 id="lp-ba-title" className="lp-h2">
                La même page, avec les preuves à leur place.
              </h2>
              <p className="lp-head__lede">
                Un constat ne demande pas de refonte. Il indique la phrase, la mention ou la balise à corriger. Déplacez le
                curseur pour comparer.
              </p>
            </div>
            <BeforeAfter />
          </div>
        </section>

        {/* 6.6 — Anatomie du rapport. */}
        <section className="lp-section lp-section--line" id="rapport" aria-labelledby="lp-anatomy-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">Le rapport</span>
              <h2 id="lp-anatomy-title" className="lp-h2">
                Chaque point a une preuve.
              </h2>
              <p className="lp-head__lede">
                Un score ne vaut que par ce qu’il peut montrer. Pour chaque critère : le constat, l’extrait relevé, la correction
                et les points en jeu.
              </p>
            </div>
            <AnatomyTabs />
            <div className="lp-actions">
              <Link href="/exemple-de-rapport" className="lp-link">
                Voir un exemple de rapport <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 6.7 — Simulateur : corrections réelles de la grille v3. */}
        <section className="lp-section" aria-labelledby="lp-sim-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">Simulateur</span>
              <h2 id="lp-sim-title" className="lp-h2">
                Corrigez. Regardez le score monter.
              </h2>
              <p className="lp-head__lede">
                Cinq corrections courantes d’un site fictif, avec les points réels de la grille v3. Activez-les pour voir le
                score et son libellé évoluer.
              </p>
            </div>
            <Simulator />
          </div>
        </section>

        {/* 6.8 — Comment ça marche. */}
        <section className="lp-section lp-section--line" id="methode" aria-labelledby="lp-how-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">Comment ça marche</span>
              <h2 id="lp-how-title" className="lp-h2">
                De l’adresse au score, en trois étapes.
              </h2>
              <p className="lp-head__lede">
                Le même parcours pour tous les sites : des pages publiques, la grille v3, un rapport daté.
              </p>
            </div>
            <HowItWorks />
          </div>
        </section>

        {/* 6.9 — Les six piliers : grille asymétrique, mini extraits d'interface. */}
        <section className="lp-section" aria-labelledby="lp-pillars-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">{GRID_LABEL}</span>
              <h2 id="lp-pillars-title" className="lp-h2">
                Six piliers, 100 points, aucun critère bloquant.
              </h2>
              <p className="lp-head__lede">
                Chaque pilier pèse selon son rôle dans une décision d’achat : les témoignages 24 points, la mise en page 2. La
                grille est publique et versionnée.
              </p>
            </div>
            <PillarsGrid />
            <div className="lp-actions">
              <Link href="/methode" className="lp-link">
                Lire la méthode <span aria-hidden="true">→</span>
              </Link>
              <span className="lp-actions__note">
                {CRITERIA.length} critères détaillés · {PILLARS.length} piliers · grille v3 du 23.12.2026
              </span>
            </div>
          </div>
        </section>

        {/* 6.10 — Badge. */}
        <section className="lp-section lp-section--line" aria-labelledby="lp-badge-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">Le badge</span>
              <h2 id="lp-badge-title" className="lp-h2">
                Un badge daté, à afficher sur votre site.
              </h2>
              <p className="lp-head__lede">
                Le score, la date de l’audit et un lien vers le rapport public. Après 90 jours sans nouvel audit, il affiche « à
                actualiser ».
              </p>
            </div>
            <BadgePreview />
          </div>
        </section>

        {/* 6.11 — Pour qui. */}
        <section className="lp-section" aria-labelledby="lp-who-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">Pour qui</span>
              <h2 id="lp-who-title" className="lp-h2">
                Trois moments où la crédibilité se joue.
              </h2>
            </div>
            <ol className="lp-audiences">
              <li>
                <span className="lp-audiences__num cm-tnum" aria-hidden="true">
                  01
                </span>
                <h3>Avant un lancement</h3>
                <p>La landing est prête. Vérifiez que les preuves suivent la promesse avant d’envoyer du trafic.</p>
              </li>
              <li>
                <span className="lp-audiences__num cm-tnum" aria-hidden="true">
                  02
                </span>
                <h3>Avant d’acheter de la publicité</h3>
                <p>Un visiteur qui doute n’achète pas. Repérez les freins avant de payer des clics.</p>
              </li>
              <li>
                <span className="lp-audiences__num cm-tnum" aria-hidden="true">
                  03
                </span>
                <h3>Agence, avant de livrer</h3>
                <p>
                  Auditez le site d’un client avec la même grille publique, joignez les preuves et suivez les corrections.{' '}
                  <Link href="/agences" className="lp-inline-link">
                    Offre Agence
                  </Link>
                </p>
              </li>
            </ol>
          </div>
        </section>

        {/* 6.12 — Ce que le score ne fait pas. */}
        <section className="lp-section lp-section--line" aria-labelledby="lp-limits-title">
          <div className="lp-wrap lp-limits">
            <div className="lp-head">
              <span className="lp-eyebrow">Ce que le score ne fait pas</span>
              <h2 id="lp-limits-title" className="lp-h2">
                Quatre limites, écrites noir sur blanc.
              </h2>
            </div>
            <ul className="lp-limits__list">
              <li>
                <strong>Aucune offre ne modifie votre score.</strong>
                <span>Gratuit ou payant, la grille et le calcul sont les mêmes.</span>
              </li>
              <li>
                <strong>Ce n’est pas une certification.</strong>
                <span>Clairmark mesure des preuves publiques ; il ne délivre aucun label officiel.</span>
              </li>
              <li>
                <strong>Il ne prédit pas vos ventes.</strong>
                <span>Le score décrit ce qu’un visiteur peut vérifier, pas votre chiffre d’affaires.</span>
              </li>
              <li>
                <strong>Vous pouvez contester un constat.</strong>
                <span>
                  Demande de correction ou de retrait depuis la page{' '}
                  <Link href="/legal/retrait" className="lp-inline-link">
                    Contestation et retrait
                  </Link>
                  .
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* 6.13 — Qui est derrière : emplacement à compléter par le fondateur. */}
        <section className="lp-section" aria-labelledby="lp-founder-title">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow">Qui est derrière</span>
              <h2 id="lp-founder-title" className="lp-h2">
                Un service indépendant, édité en France.
              </h2>
              <p className="lp-head__lede">Clairmark est édité en France par Paul Dumas.</p>
            </div>
            <div className="lp-founder">
              <div className="lp-founder__photo" aria-hidden="true">
                <span>Photo à ajouter</span>
              </div>
              <div className="lp-founder__text">
                <p className="lp-founder__placeholder">
                  <strong>Emplacement à compléter.</strong> Le mot du fondateur (deux ou trois phrases), son parcours et sa photo
                  seront ajoutés ici par Lucas. Rien n’est inventé d’ici là.
                </p>
                <Link href="/a-propos" className="lp-link">
                  En savoir plus sur Clairmark <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 6.14 — Tarifs : alignés sur plans.ts et les liens Whop inchangés. */}
        <section className="lp-section lp-section--line" id="tarifs" aria-labelledby="lp-pricing-title">
          <div className="lp-wrap">
            <div className="lp-head lp-head--center">
              <span className="lp-eyebrow">Tarifs</span>
              <h2 id="lp-pricing-title" className="lp-h2">
                Le rapport complet est gratuit. Pro et Agence pour aller plus loin.
              </h2>
              <p className="lp-head__lede">
                Prix en euros HT, TVA ajoutée au paiement. {WHOP_PAYMENT_MENTION}
              </p>
            </div>

            <div className="lp-pricing">
              <article className="lp-plan">
                <div className="lp-plan__head">
                  <h3 className="lp-plan__name">Gratuit</h3>
                  <p className="lp-plan__tagline">Pour voir où vous en êtes, rapport entier compris.</p>
                </div>
                <div className="lp-plan__price">
                  <span className="lp-plan__amount cm-tnum">0 €</span>
                </div>
                <p className="lp-plan__tax">Sans compte ni carte bancaire</p>
                <ul className="lp-plan__list">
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
                <div className="lp-plan__foot">
                  <a href="#audit" className="lp-btn lp-btn--secondary lp-btn--block">
                    Obtenir mon score gratuit
                  </a>
                  <span className="lp-small">Sans compte ou avec un compte gratuit.</span>
                </div>
              </article>

              <article className="lp-plan lp-plan--featured">
                <div className="lp-plan__head">
                  <div className="lp-plan__namerow">
                    <h3 className="lp-plan__name">Pro</h3>
                    <span className="lp-plan__pill">Sans engagement</span>
                  </div>
                  <p className="lp-plan__tagline">Pour suivre plusieurs sites dans la durée.</p>
                </div>
                <div className="lp-plan__price">
                  <span className="lp-plan__amount cm-tnum">19 €</span>
                  <span className="lp-plan__period">HT / mois</span>
                </div>
                <p className="lp-plan__tax">{WHOP_TAX_MENTION}</p>
                <ul className="lp-plan__list">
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
                <div className="lp-plan__foot">
                  <CheckoutLink
                    href={WHOP_CHECKOUT_URLS.pro}
                    label="Choisir Pro"
                    plan="pro"
                    className="lp-btn lp-btn--primary lp-btn--block"
                    testId="checkout-pro"
                  />
                  <span className="lp-small">{WHOP_PAYMENT_MENTION}</span>
                </div>
              </article>

              <article className="lp-plan">
                <div className="lp-plan__head">
                  <div className="lp-plan__namerow">
                    <h3 className="lp-plan__name">Agence</h3>
                    <span className="lp-plan__pill lp-plan__pill--soft">Sans engagement</span>
                  </div>
                  <p className="lp-plan__tagline">Pour plusieurs sites clients, à votre marque.</p>
                </div>
                <div className="lp-plan__price">
                  <span className="lp-plan__amount cm-tnum">79 €</span>
                  <span className="lp-plan__period">HT / mois</span>
                </div>
                <p className="lp-plan__tax">{WHOP_TAX_MENTION}</p>
                <ul className="lp-plan__list">
                  {AGENCE_FEATURES.map((feature) => (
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
                <div className="lp-plan__foot">
                  <CheckoutLink
                    href={WHOP_CHECKOUT_URLS.agence}
                    label="Choisir Agence"
                    plan="agence"
                    className="lp-btn lp-btn--secondary lp-btn--block"
                    testId="checkout-agence"
                  />
                  <span className="lp-small">{WHOP_PAYMENT_MENTION}</span>
                </div>
              </article>
            </div>

            <p className="lp-pricing__note">
              Résiliable à tout moment, sans remboursement au prorata. Détail des limites et questions avant de payer :{' '}
              <Link href="/tarifs" className="lp-inline-link">
                voir les tarifs complets
              </Link>
              .
            </p>

            <details className="lp-compare">
              <summary>Comparer les trois offres</summary>
              <div className="lp-compare__scroll">
                <table>
                  <caption className="cm-visually-hidden">
                    Comparaison des offres Gratuit, Pro et Agence de Clairmark
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Fonctionnalité</th>
                      <th scope="col">Gratuit</th>
                      <th scope="col">Pro</th>
                      <th scope="col">Agence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COMPARE_ROWS.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{row.label}</th>
                        <td>{row.gratuit}</td>
                        <td>{row.pro}</td>
                        <td>{row.agence}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </section>

        {/* 6.15 — Questions fréquentes. */}
        <section className="lp-section" aria-labelledby="lp-faq-title">
          <div className="lp-wrap lp-faqgrid">
            <div className="lp-faqgrid__intro">
              <span className="lp-eyebrow">Questions fréquentes</span>
              <h2 id="lp-faq-title" className="lp-h2">
                Ce que les fondateurs demandent avant de lancer un audit.
              </h2>
              <p className="lp-head__lede">
                Des réponses courtes, vérifiables dans la méthode et dans le code. Une autre question ?{' '}
                <Link href="/contact" className="lp-inline-link">
                  Écrire à Clairmark
                </Link>
                .
              </p>
            </div>
            <div className="lp-faq">
              {FAQ_ITEMS.map((item) => (
                <details key={item.question} className="lp-faq__item">
                  <summary>
                    <span>{item.question}</span>
                    <span className="lp-faq__icon" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 6.16 — Appel final : seule section inversée, sur encre. */}
        <section className="lp-final" aria-labelledby="lp-final-title">
          <div className="lp-wrap lp-final__inner">
            <span className="lp-eyebrow lp-eyebrow--onink">Dernière étape</span>
            <h2 id="lp-final-title" className="lp-h2 lp-final__title">
              Voyez ce que voit un acheteur méfiant.
            </h2>
            <p className="lp-final__lede">
              Entrez l’adresse de votre site. Le rapport s’affiche sans inscription, avec la preuve de chaque constat.
            </p>
            <UrlForm inputId="final-url" variant="final" />
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
