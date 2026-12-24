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
  title: t("Maintenance en cours"),
  description: t("Clairmark est momentanément en maintenance. Les audits et les pages publiques reviennent dès que possible."),
  robots: { index: false, follow: true },
};
}

export default async function MaintenancePage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow="Maintenance"
          title={t("Le service est momentanément en maintenance")}
          lede={t("Nous mettons Clairmark à jour ou réparons un composant. Le site revient dès que possible, sans que vous ayez à faire quoi que ce soit. Les audits déjà terminés et leurs rapports publics sont conservés.")}
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Ce que vous pouvez faire en attendant")}</h2>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>{t("Revenir dans quelques minutes : la page se recharge normalement dès la fin de l’intervention.")}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Consulter la page")}{' '}<Link href="/statut">{t("Statut du service")}</Link> {t("pour savoir ce qui est concerné.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Signaler un problème via la")}{' '}<Link href="/contact">page contact</Link> {t("si la maintenance dure plus longtemps que prévu.")}{' '}</span>
              </li>
            </ul>
            <div className="cm-row">
              <Link href="/statut" className={buttonClass('secondary')}>
                {t("Voir le statut du service")}{' '}</Link>
              <Link href="/" className={buttonClass('ghost')}>
                {t("Réessayer l’accueil")}{' '}</Link>
            </div>
          </Card>
          <p className="cm-small cm-muted">
            {t("Maintenance planifiée ou corrective : nous n’affichons pas de compte à rebours inventé. Si l’intervention se prolonge, l’information est mise à jour sur la page Statut.")}{' '}</p>
        </div>
      </section>
    </SiteShell>
  );
}
