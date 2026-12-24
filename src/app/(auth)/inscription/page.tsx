import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { SignupForm } from '@/components/AuthForms';
import { GoogleButton } from '@/components/GoogleButton';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { findAuditOwner } from '@/lib/clairmark/storage/account-repo';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
  title: t("Créer un compte"),
  description: t("Créez votre compte Clairmark : suivez jusqu’à 3 sites, votre plan d’action et l’historique de vos audits."),
};
}

function safeNext(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/app';
  return raw;
}

export default async function InscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; rattacher?: string; oauth?: string }>;
}) {
  const t = await getT();
  const params = await searchParams;
  const next = safeNext(params.next);
  const rattacher = typeof params.rattacher === 'string' ? params.rattacher : undefined;
  const csrf = await getCsrfToken();
  const owned = rattacher ? await findAuditOwner(rattacher) : null;

  return (
    <div className="cm-authx__content">
      <div className="cm-authx__head">
        <span className="cm-eyebrow">{t("Espace client")}</span>
        <h1 className="cm-authx__title">{t("Créer un compte")}</h1>
        <p className="cm-authx__lede">
          {t("Offre gratuite : 3 sites suivis, audits illimités, historique et plan d’action. Aucune carte bancaire demandée.")}{' '}</p>
      </div>
      {rattacher && owned ? (
        <div className="cm-notice" role="note">
          <strong>{t("Rattachez votre audit de")}{' '}{owned.site.domain}.</strong> {t("En créant votre compte, ce résultat rejoint votre espace : vous ne perdez ni le score, ni le rapport, ni le badge.")}{' '}</div>
      ) : null}
      {params.oauth === 'annule' ? (
        <p className="cm-notice" role="status">
          {t("Connexion Google annulée. Vous pouvez réessayer ou créer un compte avec votre e-mail.")}{' '}</p>
      ) : null}
      {params.oauth === 'erreur' ? (
        <p className="cm-notice cm-notice--error" role="alert">
          {t("La connexion Google n’a pas abouti. Réessayez ou créez un compte avec votre e-mail.")}{' '}</p>
      ) : null}
      <GoogleButton next={next} />
      <SignupForm csrf={csrf} next={next} rattacher={rattacher && owned ? rattacher : undefined} />
      <p className="cm-authx__legal">
        {t("Vous lancez un audit sans compte ?")}{' '}<Link href="/audit">{t("Auditez un site")}</Link> {t(": le résultat reste public et rattachable ensuite.")}{' '}</p>
      <p className="cm-authx__legal">
        {t("En continuant, vous acceptez les")}{' '}<Link href="/legal/cgu">{t("conditions d’utilisation")}</Link> {t("et la")}{' '}
        <Link href="/legal/confidentialite">{t("politique de confidentialité")}</Link>.
      </p>
    </div>
  );
}
