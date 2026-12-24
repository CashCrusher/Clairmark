import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { cookies } from 'next/headers';
import { ResetForm } from '@/components/AuthForms';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getEnv } from '@/lib/clairmark/env';
import { createSupabaseServer } from '@/lib/clairmark/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
  title: t("Nouveau mot de passe"),
  description: t("Choisissez un nouveau mot de passe pour votre compte Clairmark."),
  robots: { index: false, follow: false },
};
}

export const dynamic = 'force-dynamic';

/**
 * Page atteinte depuis le lien de réinitialisation Supabase Auth
 * (/auth/callback ouvre une session de récupération, pose le cookie
 * cm_recovery puis redirige ici). Sans session de récupération valide,
 * on affiche un message clair et un lien pour redemander un e-mail.
 */
export default async function NouveauMotDePassePage() {
  const t = await getT();
  const csrf = await getCsrfToken();
  let validRecovery = false;
  try {
    const jar = await cookies();
    if (jar.get('cm_recovery')?.value === '1' && getEnv().supabaseUrl) {
      const supabase = await createSupabaseServer();
      const { data } = await supabase.auth.getUser();
      validRecovery = Boolean(data.user);
    }
  } catch {
    validRecovery = false;
  }

  return (
    <div className="cm-authx__content">
      <div className="cm-authx__head">
        <span className="cm-eyebrow">{t("Espace client")}</span>
        <h1 className="cm-authx__title">{t("Nouveau mot de passe")}</h1>
        <p className="cm-authx__lede">
          {t("Choisissez un mot de passe pour votre compte Clairmark. Votre session de récupération reste ouverte à la fin : vous arrivez directement dans votre espace.")}{' '}</p>
      </div>
      {validRecovery ? (
        <>
          <p className="cm-authx__legal">
            {t("Règles : 8 caractères minimum, 72 caractères maximum. Le mot de passe est géré par Supabase Auth et n’est jamais stocké en clair par Clairmark.")}{' '}</p>
          <ResetForm csrf={csrf} />
        </>
      ) : (
        <div className="cm-notice cm-notice--error" role="alert" data-testid="reset-invalid">
          {t("Ce lien de réinitialisation n’est pas valide ou a expiré.")}{' '}
          <Link href="/mot-de-passe-oublie">{t("Demander un nouveau lien")}</Link>.
        </div>
      )}
    </div>
  );
}
