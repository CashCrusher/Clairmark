import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'Paiement',
  description: 'Le paiement en ligne de Clairmark n’est pas encore ouvert : aucun montant n’a été débité.',
  robots: { index: false, follow: true },
};

export default function PaymentSuccessPage() {
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow="Paiement"
          title="Le paiement n’est pas encore ouvert"
          lede="Vous êtes arrivé sur la page de confirmation, mais aucune transaction n’a été effectuée : le paiement en ligne de Clairmark n’est pas branché. Aucun montant ne vous a été débité et aucune carte ne vous a été demandée."
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Ce qu’il faut retenir</h2>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>Aucun débit, aucun abonnement, aucun engagement n’a été créé.</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Les offres payantes (Pro, Agence) sont annoncées sur la page <Link href="/tarifs">Tarifs</Link>, avec la
                  mention « paiement bientôt disponible ». Le rapport complet reste gratuit sur toutes les offres.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  En attendant, l’audit, le score, le rapport complet (21 critères et preuves), le rapport public et le badge
                  sont gratuits et fonctionnent sans compte.
                </span>
              </li>
            </ul>
            <div className="cm-row">
              <Link href="/audit" className={buttonClass('primary')}>
                Auditer mon site
              </Link>
              <Link href="/tarifs" className={buttonClass('secondary')}>
                Revoir les tarifs
              </Link>
              <Link href="/contact?objet=facturation" className={buttonClass('ghost')}>
                Une question ? Écrivez-nous
              </Link>
            </div>
          </Card>
          <p className="cm-small cm-muted">
            Si une page de paiement vous a demandé des informations bancaires en dehors de Clairmark, ne les saisissez pas et
            signalez-le via la page contact.
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
