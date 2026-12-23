import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'Créer un compte',
  description:
    'Les comptes Clairmark ne sont pas encore ouverts. L’audit gratuit, le rapport public et le badge fonctionnent sans inscription.',
};

const OFFERS: Record<string, { name: string; price: string; detail: string }> = {
  rapport: { name: 'Rapport unique', price: '29 €', detail: 'Rapport complet sur 18 critères, paiement unique.' },
  pro: { name: 'Pro', price: '19 €/mois', detail: 'Suivi des progrès, concurrents, analyses illimitées raisonnables.' },
  agence: { name: 'Agence', price: '79 €/mois', detail: '10 sites, rapports à votre marque. Prévu pour la version 3.' },
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ offre?: string }> }) {
  const params = await searchParams;
  const offer = typeof params.offre === 'string' ? OFFERS[params.offre] : undefined;

  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Créer un compte' }]}
          eyebrow="Comptes · ouverture prochaine"
          title="Les comptes ne sont pas encore ouverts"
          lede="Clairmark fonctionne aujourd’hui sans inscription : vous lancez un audit, vous obtenez un score daté, un rapport public et un badge. Les comptes arriveront avec le paiement et le suivi dans le temps. Rien n’est à payer ni à réserver pour l’instant."
          compact
        >
          {offer ? (
            <div className="cm-legal-banner" role="note">
              <span className="cm-dot cm-dot--teal" aria-hidden="true" />
              <p>
                <strong>Offre choisie : {offer.name} ({offer.price}).</strong> {offer.detail} Le paiement bientôt disponible :
                aucun montant n’a été débité et aucune carte ne vous sera demandée ici.
              </p>
            </div>
          ) : null}
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label="Ce que vous pouvez faire dès maintenant">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 10 }}>
              <h2 className="cm-h2">Ce qui marche sans compte</h2>
              <ul className="cm-list">
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>Auditer n’importe quel site public et obtenir son score sur 100, daté.</span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>Voir les cinq sous-scores et les trois freins prioritaires, preuves citées.</span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>Consulter le rapport public à son adresse et intégrer le badge daté.</span>
                </li>
              </ul>
              <div className="cm-row">
                <Link href="/audit" className={buttonClass('primary')}>
                  Auditer mon site
                </Link>
                <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
                  Voir un rapport d’exemple
                </Link>
              </div>
            </Card>
            <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
              <h2 className="cm-h2">Ce qu’apportera le compte</h2>
              <ul className="cm-list">
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>Le rapport complet (les 18 critères), avec l’offre Rapport unique ou Pro.</span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>L’historique de vos audits sur un même site, pilier par pilier (offre Pro).</span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>La comparaison avec vos concurrents, sur la même grille (offre Pro).</span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>Les rapports à la marque de votre agence, jusqu’à 10 sites (offre Agence, version 3).</span>
                </li>
              </ul>
              <p className="cm-small cm-muted">
                Envie d’être prévenu de l’ouverture ? Écrivez-nous via la page contact, sujet « Question générale ». Aucune carte
                bancaire, aucune prospection automatisée : une réponse à votre message, et c’est tout.
              </p>
              <div className="cm-row">
                <Link href="/contact?objet=question-generale" className={buttonClass('secondary')}>
                  Écrire à Clairmark
                </Link>
                <Link href="/tarifs" className={buttonClass('ghost')}>
                  Revoir les tarifs →
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
