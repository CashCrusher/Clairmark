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
  title: t("Désabonnement"),
  description:
    t("Comment résilier un abonnement Clairmark Pro ou Agence souscrit via Whop, et quoi faire si vous pensez avoir été prélevé."),
  robots: { index: false, follow: true },
};
}

export default async function UnsubscribePage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow="Abonnement"
          title={t("Se désabonner de Clairmark")}
          lede={t("Les abonnements Pro et Agence sont mensuels, sans engagement, et gérés par Whop. La résiliation prend effet à la fin de la période déjà réglée : vous gardez l’accès jusqu’à cette date, sans nouveau prélèvement.")}
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Comment résilier")}</h2>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>{t("Depuis Whop")}</strong>{t(", via le lien de gestion de votre abonnement (reçu par e-mail ou accessible depuis votre compte Whop) : la résiliation s’arrête à la fin de la période en cours, sans reconduction.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>{t("Par simple demande")}</strong> {t("via la page contact, sujet « Facturation et offres payantes » : la demande est enregistrée et traitée sous deux jours ouvrés.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>{t("Sans remboursement au prorata")}</strong> {t("pour un mois entamé, conformément aux conditions de vente. Les rapports publics déjà publiés restent accessibles à leur adresse.")}{' '}</span>
              </li>
            </ul>
            <p className="cm-small cm-muted">{t(WHOP_PAYMENT_MENTION)}</p>
          </Card>

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Vous pensez avoir été prélevé ?")}</h2>
            <p>
              {t("Écrivez-nous immédiatement via la page contact avec la date, le montant et le libellé exact figurant sur votre relevé. Les paiements Clairmark sont opérés par Whop ; si le prélèvement ne vient pas de Clairmark, il s’agit probablement d’un homonyme ou d’une usurpation : nous vous aiderons à identifier l’origine et, si nécessaire, à faire opposition auprès de votre banque.")}{' '}</p>
            <div className="cm-row">
              <Link href="/contact?objet=facturation" className={buttonClass('primary')}>
                {t("Signaler un prélèvement")}{' '}</Link>
              <Link href="/tarifs" className={buttonClass('secondary')}>
                {t("Voir les tarifs")}{' '}</Link>
              <Link href="/legal/cgv" className={buttonClass('ghost')}>
                {t("Conditions de vente")}{' '}</Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
