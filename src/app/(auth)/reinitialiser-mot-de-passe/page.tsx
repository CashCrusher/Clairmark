import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetForm } from '@/components/AuthForms';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';

export const metadata: Metadata = {
  title: 'Nouveau mot de passe',
  robots: { index: false, follow: false },
};

export default async function ReinitialiserMotDePassePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === 'string' ? params.token : '';
  const csrf = await getCsrfToken();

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
      {token ? (
        <ResetForm csrf={csrf} token={token} />
      ) : (
        <div className="cm-notice cm-notice--error" role="alert">
          Ce lien ne contient pas de jeton valable. Demandez un nouveau lien depuis la page{' '}
          <Link href="/mot-de-passe-oublie">Mot de passe oublié</Link>.
        </div>
      )}
    </div>
  );
}
