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
    <div className="cm-authx__content">
      <div className="cm-authx__head">
        <span className="cm-eyebrow">Espace client</span>
        <h1 className="cm-authx__title">Mot de passe oublié</h1>
        <p className="cm-authx__lede">
          Saisissez l’adresse de votre compte. Un lien de réinitialisation vous est envoyé par e-mail pour choisir un nouveau
          mot de passe.
        </p>
      </div>
      <ForgotForm csrf={csrf} />
      <p className="cm-authx__legal">
        L’e-mail part via Supabase Auth : le service d’envoi intégré est limité à quelques messages par heure, c’est normal.
        L’adresse du compte n’est jamais révélée.
      </p>
    </div>
  );
}
