import type { Metadata } from 'next';
import Link from 'next/link';
import { Button, buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { ContactForm } from '@/components/ContactForm';
import { Field } from '@/components/Field';
import { JsonLd } from '@/components/JsonLd';
import { ScoreBadge } from '@/components/ScoreBadge';
import { SiteShell } from '@/components/SiteHeader';
import { CRITERIA, GRID_LABEL, PILLARS } from '@/lib/clairmark/grid-v3';
import { REAL_AUDIT, SECOND_REAL_AUDIT } from '@/lib/clairmark/real-example';
import { jsonLdOrganization, jsonLdSoftwareApplication, jsonLdWebSite, pageMetadata, SITE_DESCRIPTION, SITE_UPDATED, SITE_UPDATED_FR } from '@/lib/seo';

const STEPS = [
  {
    title: 'Vous entrez l’adresse de votre site',
    body: 'Aucun compte, aucune installation. Clairmark lit les pages publiques comme le ferait un visiteur curieux.',
  },
  {
    title: 'La grille v3 analyse vos preuves',
    body: 'Jusqu’à trois pages utiles sans compte (accueil, tarifs, confidentialité ou mentions), quatre avec un compte gratuit. Chaque point s’appuie sur un extrait cité.',
  },
  {
    title: 'Vous obtenez un score et trois priorités',
    body: 'Un score sur 100, daté, avec les trois freins à corriger en premier et un badge public à afficher.',
  },
];

export const metadata: Metadata = pageMetadata({
  title: 'Clairmark — Audit de preuve sociale pour SaaS B2B',
  description: SITE_DESCRIPTION,
  path: '/',
  imageAlt: 'Clairmark — audit de preuve sociale pour SaaS',
});

export default async function HomePage({ searchParams }: { searchParams: Promise<{ compte?: string }> }) {
  const { compte } = await searchParams;
  return (
    <SiteShell>
      <JsonLd data={[jsonLdOrganization(), jsonLdWebSite(), jsonLdSoftwareApplication()]} />
      {compte === 'supprime' ? (
        <div className="cm-container" style={{ paddingTop: 24 }}>
          <p className="cm-notice cm-notice--success" role="status" data-testid="compte-supprime">
            Votre compte Clairmark et toutes ses données ont été supprimés définitivement.
          </p>
        </div>
      ) : null}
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
              <strong>Clairmark audite la preuve sociale d’un site SaaS : 26 critères, un score sur 100, un plan d’action daté.</strong>
            </p>
            <p className="cm-muted" style={{ maxWidth: '58ch' }}>
              L’audit lit les pages publiques du site, cite chaque constat par un extrait, puis indique les trois freins à corriger
              en premier. Gratuit, sans compte, résultat daté.
            </p>
            <form className="cm-hero__form" action="/audit" method="get" role="search" aria-label="Auditer mon site">
              <Field
                id="home-url"
                name="url"
                label="L’adresse de votre site"
                hint="Gratuit · 3 pages analysées sans compte (4 avec un compte) · Aucun compte requis"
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
            <p className="cm-small cm-muted">
              Dernière mise à jour : <time dateTime={SITE_UPDATED}>{SITE_UPDATED_FR}</time> · <Link href="/methode">Méthode complète</Link> ·{' '}
              <Link href="/tarifs">Tarifs</Link> · <Link href="/a-propos">À propos</Link>
            </p>
          </div>

          <aside className="cm-real-card" aria-label="Exemple d’audit réel — site tiers, pas un client Clairmark">
            <header className="cm-real-card__head">
              <span className="cm-real-card__tag">Exemple d’audit réel</span>
              <span className="cm-real-card__meta cm-tnum">{REAL_AUDIT.gridLabel}</span>
            </header>
            <div className="cm-real-card__top">
              <div>
                <div className="cm-real-card__domain">{REAL_AUDIT.domain}</div>
                <div className="cm-real-card__label">
                  <span className={`cm-dot cm-dot--${REAL_AUDIT.bandTone}`} aria-hidden="true" />
                  {REAL_AUDIT.bandLabel} · audité le <span className="cm-tnum">{REAL_AUDIT.dateFr}</span>
                </div>
                <p className="cm-real-card__disclaimer">
                  Site tiers public, sans lien avec Clairmark : ce n’est pas un client ni un témoignage.
                </p>
              </div>
              <div className="cm-real-card__score">
                <span className="cm-real-card__num cm-tnum">{REAL_AUDIT.score}</span>
                <span className="cm-real-card__denom cm-tnum">/100</span>
              </div>
            </div>
            <figure className="cm-real-card__shot">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={REAL_AUDIT.evidence.image} alt={REAL_AUDIT.evidence.alt} width={1280} height={800} loading="eager" />
              <figcaption>Capture réelle de la page d’accueil pendant l’audit (filigrane Clairmark).</figcaption>
            </figure>
            <div className="cm-real-card__brake">
              <span className="cm-real-card__brake-label">Frein principal</span>
              <strong>
                {REAL_AUDIT.brake.label} <span className="cm-tnum">· {REAL_AUDIT.brake.gain} pts à gagner</span>
              </strong>
              <p>{REAL_AUDIT.brake.note}</p>
            </div>
            <Link href={REAL_AUDIT.reportUrl} className="cm-real-card__link">
              Voir le rapport public de {REAL_AUDIT.domain} →
            </Link>
          </aside>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="piliers-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <span className="cm-eyebrow">{GRID_LABEL}</span>
            <h2 id="piliers-titre" className="cm-h2">
              Six piliers pondérés : {PILLARS.map((p) => p.points).join(' / ')}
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

      <section className="cm-section cm-section--tight" aria-labelledby="aller-plus-loin-titre">
        <div className="cm-container">
          <Card tone="mint" flat className="cm-stack" style={{ gap: 12 }}>
            <h2 id="aller-plus-loin-titre" className="cm-h3">
              Comprendre la grille avant de lancer votre audit
            </h2>
            <p className="cm-muted">
              La grille est publique et versionnée : six piliers pondérés, 26 critères, 100 points. La v3 donne la priorité à la crédibilité de l’éditeur, aux avis, à la qualité du service, aux cookies et à la sécurité ; la mise en page ne pèse que 2 points. Vous pouvez lire les
              critères, comparer les offres ou parcourir le centre d’aide avant de soumettre votre site.
            </p>
            <p className="cm-small cm-muted">
              Audit et rapport complet gratuits, sans compte (jusqu’à {REAL_AUDIT.checkedPages} pages analysées sans compte, 4
              avec un compte gratuit). Les offres payantes sont disponibles : <strong>Pro à 19 € HT / mois</strong> et
              <strong>Agence à 79 € HT / mois</strong>, HT, TVA ajoutée au paiement, paiement sécurisé par Whop, résiliable, sans
              engagement. <Link href="/tarifs">Voir les tarifs</Link>.
            </p>
            <div className="cm-row">
              <Link href="/methode" className={buttonClass('secondary')}>
                Lire la méthode et les 26 critères
              </Link>
              <Link href="/aide" className={buttonClass('ghost')}>
                Consulter l’aide →
              </Link>
              <Link href="/agences" className={buttonClass('ghost')}>
                Offre agences →
              </Link>
            </div>
          </Card>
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
                <span className="cm-proof-strip__label">Extrait cité — exemple d’audit, pas un client</span>
                <p>{REAL_AUDIT.evidence.extract}</p>
                <footer className="cm-small cm-muted">
                  {REAL_AUDIT.evidence.position} · relevé le <span className="cm-tnum">{REAL_AUDIT.observationDateFr}</span> ·{' '}
                  <a href={REAL_AUDIT.evidence.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Vérifier la source sur linear.app
                  </a>
                </footer>
              </blockquote>
              <p className="cm-small cm-muted">
                Exemple réel, sans lien avec Clairmark : ce n’est pas une preuve sociale de Clairmark. Pour voir le détail complet
                des constats de cet audit, ouvrez <Link href={REAL_AUDIT.reportUrl}>le rapport public de {REAL_AUDIT.domain}</Link> ou{' '}
                <Link href="/exemple-de-rapport">le rapport d’exemple</Link>.
              </p>
              <div className="cm-row">
                <Link href="/audit" className={buttonClass('primary', 'sm')}>
                  Auditer mon site
                </Link>
                <Link href={REAL_AUDIT.reportUrl} className={buttonClass('secondary', 'sm')}>
                  Voir le rapport public de {REAL_AUDIT.domain}
                </Link>
              </div>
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

      <section className="cm-section cm-section--tight" aria-labelledby="cas-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <span className="cm-eyebrow">Cas d’audit réels</span>
            <h2 id="cas-titre" className="cm-h2">
              Deux sites tiers passés à la grille, rapports publics
            </h2>
            <p className="cm-muted" style={{ maxWidth: '66ch' }}>
              Ces deux exemples sont des audits réels de sites publics, sans lien avec Clairmark : ce ne sont ni des clients ni
              des témoignages. Chaque rapport est daté et consultable en entier, avec ses extraits et ses captures.
            </p>
          </div>
          <div className="cm-grid cm-grid--2">
            <article className="cm-case cm-card cm-stack" style={{ gap: 10 }}>
              <span className="cm-eyebrow">Cas d’audit public · {REAL_AUDIT.domain}</span>
              <h3 className="cm-h3">
                {REAL_AUDIT.domain} : {REAL_AUDIT.score}/100, « {REAL_AUDIT.bandLabel} », audité le{' '}
                {REAL_AUDIT.observationDateFr}
              </h3>
              <p className="cm-muted">
                Preuve visible : <strong className="cm-tnum">23 points sur 29</strong>, soit 79 % du pilier. Preuves réelles : 17
                points sur 26. Il reste 35 points récupérables, dont 6 sur « Preuve vérifiable ».
              </p>
              <figure className="cm-case__figure">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={REAL_AUDIT.reportImage.src} alt={REAL_AUDIT.reportImage.alt} width={1280} height={800} loading="lazy" />
                <figcaption>Capture réelle du rapport public de {REAL_AUDIT.domain} pendant l’audit.</figcaption>
              </figure>
              <Link href={REAL_AUDIT.reportUrl} className={buttonClass('secondary', 'sm')}>
                Lire le rapport public de {REAL_AUDIT.domain}
              </Link>
            </article>
            <article className="cm-case cm-card cm-stack" style={{ gap: 10 }}>
              <span className="cm-eyebrow">Cas d’audit public · {SECOND_REAL_AUDIT.domain}</span>
              <h3 className="cm-h3">
                {SECOND_REAL_AUDIT.domain} : {SECOND_REAL_AUDIT.score}/100, « {SECOND_REAL_AUDIT.bandLabel} », audité le{' '}
                {SECOND_REAL_AUDIT.observationDateFr}
              </h3>
              <p className="cm-muted">
                Preuve visible : <strong className="cm-tnum">12 points sur 29</strong>, soit 41 % du pilier. Preuves réelles : 0
                point sur 26. Il reste 64 points récupérables, dont 6 sur « Preuve vérifiable ».
              </p>
              <Link href={SECOND_REAL_AUDIT.reportUrl} className={buttonClass('secondary', 'sm')}>
                Lire le rapport public de {SECOND_REAL_AUDIT.domain}
              </Link>
            </article>
          </div>
          <p className="cm-small cm-muted">
            Ce sont des cas d’audit, pas des études de cas clients : Clairmark ne publie pas encore de témoignage client.
            Méthode et grille : <Link href="/methode">voir les 26 critères</Link>.
          </p>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="maillage-titre">
        <div className="cm-container">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="maillage-titre" className="cm-h2">
              Pour aller plus loin
            </h2>
          </div>
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 6 }}>
              <h3 className="cm-h3">
                <Link href="/ressources/guides">Guides pratiques</Link>
              </h3>
              <p className="cm-muted">
                Rendre ses témoignages crédibles, expliquer sa méthode de collecte et de contrôle des avis : deux guides complets.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 6 }}>
              <h3 className="cm-h3">
                <Link href="/aide/lire-son-score">Lire son score</Link>
              </h3>
              <p className="cm-muted">
                Les trois seuils, les six piliers, les trois freins prioritaires et ce que le score ne dit pas.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 6 }}>
              <h3 className="cm-h3">
                <Link href="/contact">Contacter Clairmark</Link>
              </h3>
              <p className="cm-muted">
                Une question, une contestation ou une demande de retrait : le formulaire de contact est le point d’entrée unique.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 6 }}>
              <h3 className="cm-h3">
                <Link href="/fonctionnalites">Fonctionnalités</Link>
              </h3>
              <p className="cm-muted">
                Score, badge public daté, suivi des progrès et comparaison concurrents : ce qui est disponible et ce qui est annoncé.
              </p>
            </Card>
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

      <section className="cm-section cm-section--tight" aria-labelledby="contact-accueil-titre">
        <div className="cm-container">
          <div className="cm-contact-home" style={{ maxWidth: 760 }}>
            <Card className="cm-stack" style={{ gap: 12 }}>
              <span className="cm-eyebrow">Contact</span>
              <h2 id="contact-accueil-titre" className="cm-h2">
                Une question ou un constat à contester ?
              </h2>
              <p className="cm-muted">
                Écrivez directement à Clairmark : la demande est enregistrée et nous répondons en général sous deux jours ouvrés.
                Aucun e-mail automatique n’est envoyé pour l’instant. Vous pouvez aussi lire la{' '}
                <Link href="/methode">méthode complète</Link>, la page <Link href="/contact">contact</Link> ou la{' '}
                <Link href="/legal/retrait">procédure de contestation et retrait</Link>.
              </p>
              <ContactForm />
            </Card>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
