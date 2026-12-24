import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/AuthForms';
import { GoogleButton } from '@/components/GoogleButton';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
  title: t("Connexion"),
  description: t("Connectez-vous à votre espace client Clairmark pour suivre vos sites et vos audits."),
};
}

function safeNext(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/app';
  return raw;
}

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; deconnecte?: string; reinitialise?: string; oauth?: string }>;
}) {
  const t = await getT();
  const params = await searchParams;
  const next = safeNext(params.next);
  const auth = await getAuthContext();
  if (auth) redirect(next);
  const csrf = await getCsrfToken();

  return (
    <div className="cm-authx__content">
      <div className="cm-authx__head">
        <span className="cm-eyebrow">{t("Espace client")}</span>
        <h1 className="cm-authx__title">{t("Connexion à Clairmark")}</h1>
        <p className="cm-authx__lede">{t("Retrouvez vos sites, votre plan d’action et l’historique de vos audits.")}</p>
      </div>
      {params.deconnecte ? (
        <p className="cm-notice cm-notice--success" role="status">
          {t("Toutes vos sessions ont été déconnectées.")}{' '}</p>
      ) : null}
      {params.reinitialise ? (
        <p className="cm-notice cm-notice--success" role="status">
          {t("Mot de passe enregistré. Connectez-vous avec votre nouveau mot de passe.")}{' '}</p>
      ) : null}
      {params.oauth === 'annule' ? (
        <p className="cm-notice" role="status">
          {t("Connexion Google annulée. Vous pouvez réessayer ou vous connecter avec votre e-mail.")}{' '}</p>
      ) : null}
      {params.oauth === 'erreur' ? (
        <p className="cm-notice cm-notice--error" role="alert">
          {t("La connexion Google n’a pas abouti. Réessayez ou connectez-vous avec votre e-mail.")}{' '}</p>
      ) : null}
      <GoogleButton next={next} />
      <LoginForm csrf={csrf} next={next} />
      <p className="cm-authx__legal">
        {t("En continuant, vous acceptez les")}{' '}<Link href="/legal/cgu">{t("conditions d’utilisation")}</Link> {t("et la")}{' '}
        <Link href="/legal/confidentialite">{t("politique de confidentialité")}</Link>.
      </p>
    </div>
  );
}
