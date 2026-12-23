import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/AuthForms';
import { GoogleButton } from '@/components/GoogleButton';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { getAuthContext } from '@/lib/clairmark/auth/session';

export const metadata: Metadata = {
  title: 'Connexion',
  description: 'Connectez-vous à votre espace client Clairmark pour suivre vos sites et vos audits.',
};

function safeNext(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/app';
  return raw;
}

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; deconnecte?: string; reinitialise?: string; oauth?: string }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const auth = await getAuthContext();
  if (auth) redirect(next);
  const csrf = await getCsrfToken();

  return (
    <div className="cm-stack cm-stack--lg">
      <div className="cm-stack" style={{ gap: 8 }}>
        <h1 className="cm-h1" style={{ fontSize: 'clamp(1.9rem, 4.5vw, 2.5rem)' }}>
          Connexion
        </h1>
        <p className="cm-lede" style={{ fontSize: '1.0625rem' }}>
          Retrouvez vos sites, votre plan d’action et l’historique de vos audits.
        </p>
      </div>
      {params.deconnecte ? (
        <p className="cm-notice cm-notice--success" role="status">
          Toutes vos sessions ont été déconnectées.
        </p>
      ) : null}
      {params.reinitialise ? (
        <p className="cm-notice cm-notice--success" role="status">
          Mot de passe enregistré. Connectez-vous avec votre nouveau mot de passe.
        </p>
      ) : null}
      {params.oauth === 'annule' ? (
        <p className="cm-notice" role="status">
          Connexion Google annulée. Vous pouvez réessayer ou vous connecter avec votre e-mail.
        </p>
      ) : null}
      {params.oauth === 'erreur' ? (
        <p className="cm-notice cm-notice--error" role="alert">
          La connexion Google n’a pas abouti. Réessayez ou connectez-vous avec votre e-mail.
        </p>
      ) : null}
      <GoogleButton next={next} />
      <LoginForm csrf={csrf} next={next} />
    </div>
  );
}
