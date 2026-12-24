import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
  title: t("Paiement échoué"),
  description: t("Le paiement n’a pas abouti. Aucun abonnement Clairmark n’a été activé ; vous pouvez réessayer sur la page Tarifs."),
  robots: { index: false, follow: true },
};
}

export default async function PaymentFailedPage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow={t("Paiement")}
          title={t("Le paiement n’a pas abouti")}
          lede={t("La transaction n’a pas été confirmée par Whop : aucun abonnement n’a été activé et votre compte reste sur son offre actuelle (gratuite ou existante).")}
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Pas d’abonnement activé")}</h2>
            <p className="cm-muted">
              {t("Une carte refusée, une vérification bancaire interrompue ou une page fermée avant la fin : dans tous les cas, Clairmark n’a reçu aucune confirmation de paiement. Si une ligne apparaît sur votre relevé avec le nom de Whop ou Clairmark, écrivez-nous via la page contact avec la date et le montant : nous vous aiderons à vérifier.")}{' '}</p>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Pour réessayer : retournez sur la page")}{' '}<Link href="/tarifs">{t("Tarifs")}</Link> {t("et choisissez Pro ou Agence.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Les prix sont indiqués hors taxes : Pro 19 € HT / mois, Agence 79 € HT / mois ; HT, TVA ajoutée au paiement.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Pour utiliser Clairmark dès maintenant : l’audit gratuit, le score, le rapport complet et le badge restent disponibles sans compte.")}{' '}</span>
              </li>
            </ul>
            <div className="cm-row">
              <Link href="/tarifs" className={buttonClass('primary')}>
                {t("Voir les tarifs")}{' '}</Link>
              <Link href="/audit" className={buttonClass('secondary')}>
                {t("Auditer mon site")}{' '}</Link>
              <Link href="/contact?objet=facturation" className={buttonClass('ghost')}>
                {t("Contacter Clairmark")}{' '}</Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
