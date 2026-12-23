import type { Metadata } from 'next';
import { ForgotForm } from '@/components/AuthForms';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';

export const metadata: Metadata = {
  title: 'Mot de passe oublié',
  description: 'Demandez un lien de réinitialisation de votre mot de passe Clairmark.',
};

export default async function MotDePasseOubliePage() {
  const csrf = await getCsrfToken();
  return (
    <div className="cm-stack cm-stack--lg">
      <div className="cm-stack" style={{ gap: 8 }}>
        <h1 className="cm-h1" style={{ fontSize: 'clamp(1.9rem, 4.5vw, 2.5rem)' }}>
          Mot de passe oublié
        </h1>
        <p className="cm-lede" style={{ fontSize: '1.0625rem' }}>
          Saisissez l’adresse de votre compte. Un lien de réinitialisation vous est envoyé par e-mail pour choisir un nouveau
          mot de passe.
        </p>
      </div>
      <ForgotForm csrf={csrf} />
      <p className="cm-small cm-muted">
        L’e-mail part via Supabase Auth : le service d’envoi intégré est limité à quelques messages par heure, c’est normal.
        L’adresse du compte n’est jamais révélée.
      </p>
    </div>
  );
}
