import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { WHOP_PAYMENT_MENTION } from '@/lib/clairmark/whop';

export const metadata: Metadata = {
  title: 'Paiement',
  description:
    'Paiement Clairmark opéré par Whop : retrouvez votre offre Pro ou Agence dans votre espace client après confirmation.',
  robots: { index: false, follow: true },
};

export default function PaymentSuccessPage() {
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow="Paiement"
          title="Merci pour votre confiance"
          lede="Le paiement des offres Clairmark est opéré par Whop. Après un paiement confirmé, l’offre Pro ou Agence active apparaît dans votre espace client."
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
                <span>{WHOP_PAYMENT_MENTION}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Votre offre et votre quota de sites sont visibles dans <Link href="/app">votre espace client</Link>. Si vous
                  venez de payer, ouvrez-le : la confirmation Whop y est prise en compte automatiquement.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Les tarifs et le détail des offres sont sur la page <Link href="/tarifs">Tarifs</Link> : Pro 22,80 €/mois TTC
                  (TVA incluse, 19 € HT), Agence 94,80 €/mois TTC (TVA incluse, 79 € HT).
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>Le rapport complet d’un audit reste gratuit sur toutes les offres.</span>
              </li>
            </ul>
            <div className="cm-row">
              <Link href="/app" className={buttonClass('primary')}>
                Ouvrir mon espace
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
            Clairmark ne stocke aucune coordonnée bancaire : le paiement et la facture sont gérés par Whop. Pour toute question
            sur un prélèvement, écrivez-nous via la page contact avec la date et le montant.
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
