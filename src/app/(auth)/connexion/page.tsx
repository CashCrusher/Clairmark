import type { Metadata } from 'next';
import Link from 'next/link';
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
    <div className="cm-authx__content">
      <div className="cm-authx__head">
        <span className="cm-eyebrow">Espace client</span>
        <h1 className="cm-authx__title">Connexion à Clairmark</h1>
        <p className="cm-authx__lede">Retrouvez vos sites, votre plan d’action et l’historique de vos audits.</p>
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
      <p className="cm-authx__legal">
        En continuant, vous acceptez les <Link href="/legal/cgu">conditions d’utilisation</Link> et la{' '}
        <Link href="/legal/confidentialite">politique de confidentialité</Link>.
      </p>
    </div>
  );
}
