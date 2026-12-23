import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'Paiement échoué',
  description: 'Le paiement n’a pas abouti. Aucun abonnement Clairmark n’a été activé ; vous pouvez réessayer sur la page Tarifs.',
  robots: { index: false, follow: true },
};

export default function PaymentFailedPage() {
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow="Paiement"
          title="Le paiement n’a pas abouti"
          lede="La transaction n’a pas été confirmée par Whop : aucun abonnement n’a été activé et votre compte reste sur son offre actuelle (gratuite ou existante)."
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Pas d’abonnement activé</h2>
            <p className="cm-muted">
              Une carte refusée, une vérification bancaire interrompue ou une page fermée avant la fin : dans tous les cas,
              Clairmark n’a reçu aucune confirmation de paiement. Si une ligne apparaît sur votre relevé avec le nom de Whop
              ou Clairmark, écrivez-nous via la page contact avec la date et le montant : nous vous aiderons à vérifier.
            </p>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Pour réessayer : retournez sur la page <Link href="/tarifs">Tarifs</Link> et choisissez Pro ou Agence.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Les prix sont indiqués TTC : Pro 22,80 €/mois (TVA incluse, 19 € HT), Agence 94,80 €/mois (TVA incluse, 79 €
                  HT).
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Pour utiliser Clairmark dès maintenant : l’audit gratuit, le score, le rapport complet et le badge restent
                  disponibles sans compte.
                </span>
              </li>
            </ul>
            <div className="cm-row">
              <Link href="/tarifs" className={buttonClass('primary')}>
                Voir les tarifs
              </Link>
              <Link href="/audit" className={buttonClass('secondary')}>
                Auditer mon site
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
