import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetForm } from '@/components/AuthForms';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getEnv } from '@/lib/clairmark/env';
import { createSupabaseServer } from '@/lib/clairmark/supabase/server';

export const metadata: Metadata = {
  title: 'Nouveau mot de passe',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

/**
 * Page atteinte depuis le lien envoyé par Supabase Auth (/auth/callback ouvre
 * une session de récupération puis redirige ici). Sans session de récupération
 * valide, on invite à demander un nouveau lien.
 */
export default async function ReinitialiserMotDePassePage() {
  const csrf = await getCsrfToken();
  let hasRecoverySession = false;
  try {
    if (getEnv().supabaseUrl) {
      const supabase = await createSupabaseServer();
      const { data } = await supabase.auth.getUser();
      hasRecoverySession = Boolean(data.user);
    }
  } catch {
    hasRecoverySession = false;
  }

  return (
    <div className="cm-stack cm-stack--lg">
      <div className="cm-stack" style={{ gap: 8 }}>
        <h1 className="cm-h1" style={{ fontSize: 'clamp(1.9rem, 4.5vw, 2.5rem)' }}>
          Nouveau mot de passe
        </h1>
        <p className="cm-lede" style={{ fontSize: '1.0625rem' }}>
          Choisissez un mot de passe de 8 caractères minimum. Toutes les sessions existantes seront déconnectées.
        </p>
      </div>
      {hasRecoverySession ? (
        <ResetForm csrf={csrf} />
      ) : (
        <div className="cm-notice cm-notice--error" role="alert">
          Ce lien ne contient pas de session valable, ou il a expiré. Demandez un nouveau lien depuis la page{' '}
          <Link href="/mot-de-passe-oublie">Mot de passe oublié</Link>.
        </div>
      )}
    </div>
  );
}
