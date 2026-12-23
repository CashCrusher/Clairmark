import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { ResetForm } from '@/components/AuthForms';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getEnv } from '@/lib/clairmark/env';
import { createSupabaseServer } from '@/lib/clairmark/supabase/server';

export const metadata: Metadata = {
  title: 'Nouveau mot de passe',
  description: 'Choisissez un nouveau mot de passe pour votre compte Clairmark.',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

/**
 * Page atteinte depuis le lien de réinitialisation Supabase Auth
 * (/auth/callback ouvre une session de récupération, pose le cookie
 * cm_recovery puis redirige ici). Sans session de récupération valide,
 * on affiche un message clair et un lien pour redemander un e-mail.
 */
export default async function NouveauMotDePassePage() {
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
    <div className="cm-stack cm-stack--lg">
      <div className="cm-stack" style={{ gap: 8 }}>
        <h1 className="cm-h1" style={{ fontSize: 'clamp(1.9rem, 4.5vw, 2.5rem)' }}>
          Nouveau mot de passe
        </h1>
        <p className="cm-lede" style={{ fontSize: '1.0625rem' }}>
          Choisissez un mot de passe pour votre compte Clairmark. Votre session de récupération reste ouverte à la fin :
          vous arrivez directement dans votre espace.
        </p>
      </div>
      {validRecovery ? (
        <>
          <p className="cm-small cm-muted">
            Règles : 8 caractères minimum, 72 caractères maximum. Le mot de passe est géré par Supabase Auth et n’est jamais
            stocké en clair par Clairmark.
          </p>
          <ResetForm csrf={csrf} />
        </>
      ) : (
        <div className="cm-notice cm-notice--error" role="alert" data-testid="reset-invalid">
          Ce lien de réinitialisation n’est pas valide ou a expiré.{' '}
          <Link href="/mot-de-passe-oublie">Demander un nouveau lien</Link>.
        </div>
      )}
    </div>
  );
}
