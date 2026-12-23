import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'Désabonnement',
  description:
    'Clairmark n’a pas encore d’abonnement actif. Voici comment la résiliation fonctionnera, et quoi faire si vous pensez être abonné.',
  robots: { index: false, follow: true },
};

export default function UnsubscribePage() {
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow="Abonnement"
          title="Se désabonner de Clairmark"
          lede="Les abonnements Pro et Agence ne sont pas encore ouverts. Si vous lisez cette page, vous n’avez donc aucun abonnement actif à résilier, et aucun prélèvement de Clairmark ne devrait apparaître sur vos relevés."
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Comment la résiliation fonctionnera</h2>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Depuis votre espace client</strong>, en un clic, dès que les comptes seront ouverts : l’abonnement
                  s’arrête à la fin de la période en cours, sans reconduction.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Par simple demande</strong> via la page contact, sujet « Facturation et offres payantes ». La demande
                  est enregistrée et traitée sous deux jours ouvrés.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Sans remboursement au prorata</strong> pour un mois entamé, conformément aux conditions de vente
                  prévues. Les rapports publics déjà publiés restent accessibles à leur adresse.
                </span>
              </li>
            </ul>
          </Card>

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Vous pensez avoir été prélevé ?</h2>
            <p>
              Écrivez-nous immédiatement via la page contact avec la date, le montant et le libellé exact figurant sur votre
              relevé. Si le prélèvement ne vient pas de Clairmark, il s’agit probablement d’un homonyme ou d’une usurpation :
              nous vous aiderons à identifier l’origine et, si nécessaire, à faire opposition auprès de votre banque.
            </p>
            <div className="cm-row">
              <Link href="/contact?objet=facturation" className={buttonClass('primary')}>
                Signaler un prélèvement
              </Link>
              <Link href="/tarifs" className={buttonClass('secondary')}>
                Voir les tarifs prévus
              </Link>
              <Link href="/legal/cgv" className={buttonClass('ghost')}>
                Conditions de vente
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
