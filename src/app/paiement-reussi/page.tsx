import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { WHOP_PAYMENT_MENTION } from '@/lib/clairmark/whop';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
  title: t("Paiement"),
  description:
    t("Paiement Clairmark opéré par Whop : retrouvez votre offre Pro ou Agence dans votre espace client après confirmation."),
  robots: { index: false, follow: true },
};
}

export default async function PaymentSuccessPage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow={t("Paiement")}
          title={t("Merci pour votre confiance")}
          lede={t("Le paiement des offres Clairmark est opéré par Whop. Après un paiement confirmé, l’offre Pro ou Agence active apparaît dans votre espace client.")}
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Ce qu’il faut retenir")}</h2>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>{t(WHOP_PAYMENT_MENTION)}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Votre offre et votre quota de sites sont visibles dans")}{' '}<Link href="/app">{t("votre espace client")}</Link>{t(". Si vous venez de payer, ouvrez-le : la confirmation Whop y est prise en compte automatiquement.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Les tarifs et le détail des offres sont sur la page")}{' '}<Link href="/tarifs">{t("Tarifs")}</Link> {t(": Pro 19 € HT / mois, Agence 79 € HT / mois, HT, TVA ajoutée au paiement.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>{t("Le rapport complet d’un audit reste gratuit sur toutes les offres.")}</span>
              </li>
            </ul>
            <div className="cm-row">
              <Link href="/app" className={buttonClass('primary')}>
                {t("Ouvrir mon espace")}{' '}</Link>
              <Link href="/tarifs" className={buttonClass('secondary')}>
                {t("Revoir les tarifs")}{' '}</Link>
              <Link href="/contact?objet=facturation" className={buttonClass('ghost')}>
                {t("Une question ? Écrivez-nous")}{' '}</Link>
            </div>
          </Card>
          <p className="cm-small cm-muted">
            {t("Clairmark ne stocke aucune coordonnée bancaire : le paiement et la facture sont gérés par Whop. Pour toute question sur un prélèvement, écrivez-nous via la page contact avec la date et le montant.")}{' '}</p>
        </div>
      </section>
    </SiteShell>
  );
}
