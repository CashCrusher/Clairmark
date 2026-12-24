import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { SiteShell } from '@/components/SiteHeader';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
  title: t("Page introuvable"),
  robots: { index: false, follow: true },
};
}

export default async function NotFound() {
  const t = await getT();
  return (
    <SiteShell>
      <section className="cm-section">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 12 }}>
            <span className="cm-eyebrow">{t("Erreur 404 · page introuvable")}</span>
            <h1 className="cm-h1" style={{ fontSize: 'clamp(2rem, 5vw, 2.75rem)' }}>
              {t("Cette page n’existe pas ou plus")}{' '}</h1>
            <p className="cm-lede">
              {t("Le lien est peut-être incomplet, l’adresse mal recopiée, ou l’audit correspondant n’a pas été trouvé. Voici les chemins les plus utiles pour reprendre la main.")}{' '}</p>
          </div>
          <Card className="cm-stack" style={{ gap: 12 }}>
            <div className="cm-row">
              <Link href="/audit" className={buttonClass('primary')}>
                {t("Auditer mon site")}{' '}</Link>
              <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
                {t("Voir un exemple de rapport")}{' '}</Link>
              <Link href="/" className={buttonClass('ghost')}>
                {t("Retour à l’accueil")}{' '}</Link>
            </div>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Vous cherchiez un rapport ? Son adresse ressemble à")}{' '}<code className="cm-inline-code">/rapport/aud_…</code> {t("et se retrouve dans l’historique de votre navigateur ou dans l’e-mail de fin d’audit s’il vous a été communiqué.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Vous cherchiez une réponse pratique ? Le")}{' '}<Link href="/aide">{t("centre d’aide")}</Link> {t("regroupe huit articles courts, et la")}{' '}<Link href="/methode">{t("méthode")}</Link> {t("détaille la grille et la procédure de contestation.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  {t("Vous cherchiez une page du site ?")}{' '}<Link href="/fonctionnalites">{t("Fonctionnalités")}</Link>,{' '}
                  <Link href="/tarifs">{t("Tarifs")}</Link>, <Link href="/ressources">{t("Ressources")}</Link>,{' '}
                  <Link href="/statut">{t("Statut")}</Link> et <Link href="/contact">{t("Contact")}</Link> {t("sont accessibles depuis l’en-tête et le pied de page.")}{' '}</span>
              </li>
            </ul>
          </Card>
          <p className="cm-small cm-muted">
            {t("Un lien de ce site mène à une page introuvable ? Signalez-le via la")}{' '}<Link href="/contact">page contact</Link> {t(": c’est un vrai bug, nous le corrigeons.")}{' '}</p>
        </div>
      </section>
    </SiteShell>
  );
}
