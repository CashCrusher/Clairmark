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
  title: t("Accès refusé"),
  description: t("Cette page est réservée à un accès autorisé. Voici comment retrouver votre chemin sur Clairmark."),
  robots: { index: false, follow: true },
};
}

export default async function AccessDeniedPage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow={t("Erreur 403")}
          title={t("Accès refusé")}
          lede={t("Cette page est réservée à un accès autorisé, et vous n’avez pas les droits nécessaires pour l’ouvrir. C’est le cas, par exemple, des futurs espaces clients et des pages d’administration : ils ne sont pas ouverts au public.")}
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Que faire maintenant")}</h2>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Si vous cherchiez un rapport public, vérifiez son adresse : elle ressemble à")}{' '}
                  <code className="cm-inline-code">/rapport/aud_…</code>.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Si vous suiviez un lien de votre espace client, votre session a peut-être expiré :")}{' '}
                  <Link href="/connexion">reconnectez-vous</Link>.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Si vous pensez avoir été redirigé par erreur, écrivez-nous via la")}{' '}<Link href="/contact">page contact</Link>.
                </span>
              </li>
            </ul>
            <div className="cm-row">
              <Link href="/" className={buttonClass('primary')}>
                {t("Retour à l’accueil")}{' '}</Link>
              <Link href="/audit" className={buttonClass('secondary')}>
                {t("Auditer mon site")}{' '}</Link>
              <Link href="/exemple-de-rapport" className={buttonClass('ghost')}>
                {t("Voir un exemple de rapport")}{' '}</Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
