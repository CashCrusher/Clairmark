import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'Paiement échoué',
  description: 'Le paiement n’a pas abouti. Aucun montant n’a été débité par Clairmark, et le paiement n’est pas encore ouvert.',
  robots: { index: false, follow: true },
};

export default function PaymentFailedPage() {
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow="Paiement"
          title="Le paiement n’a pas abouti"
          lede="Rassurez-vous : aucun montant n’a été débité par Clairmark. Le paiement en ligne n’est pas encore ouvert, donc aucune transaction n’a pu être finalisée, quelle que soit la raison affichée par votre banque."
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Pas de débit, pas d’abonnement</h2>
            <p className="cm-muted">
              Aucun compte n’a été créé, aucun abonnement n’a été enregistré et aucune somme n’a été prélevée. Si vous voyez une
              ligne sur votre relevé bancaire portant le nom de Clairmark, écrivez-nous immédiatement via la page contact avec
              la date et le montant : il s’agira d’une usurpation ou d’une erreur, et nous vous aiderons à la faire corriger.
            </p>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Pour utiliser Clairmark dès maintenant : l’audit gratuit, le score, les trois freins, le rapport public et le
                  badge sont disponibles sans compte.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Pour connaître le contenu et le prix des offres prévues : voir la page <Link href="/tarifs">Tarifs</Link>.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Pour être informé de l’ouverture du paiement : écrivez-nous, sujet « Facturation et offres payantes ».
                </span>
              </li>
            </ul>
            <div className="cm-row">
              <Link href="/audit" className={buttonClass('primary')}>
                Auditer mon site
              </Link>
              <Link href="/tarifs" className={buttonClass('secondary')}>
                Voir les tarifs
              </Link>
              <Link href="/contact?objet=facturation" className={buttonClass('ghost')}>
                Contacter Clairmark
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
