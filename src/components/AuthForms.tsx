'use client';

import { useActionState, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from './Button';
import { Field } from './Field';
import {
  forgotPasswordAction,
  loginAction,
  resetPasswordAction,
  signupAction,
  type AuthFormState,
} from '@/lib/clairmark/server/auth-actions';

const initialState: AuthFormState = {};

function FormNotice({ state }: { state: AuthFormState }) {
  if (state.error) {
    return (
      <p className="cm-notice cm-notice--error" role="alert">
        {state.error}
      </p>
    );
  }
  if (state.notice) {
    return (
      <p className="cm-notice cm-notice--success" role="status">
        {state.notice}
      </p>
    );
  }
  return null;
}

export function LoginForm({ csrf, next }: { csrf: string; next: string }) {
  const [state, action, pending] = useActionState(loginAction, initialState);
  const [showPassword, setShowPassword] = useState(false);
  return (
    <form action={action} className="cm-stack" noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="next" value={next} />
      <FormNotice state={state} />
      <Field
        id="login-email"
        name="email"
        type="email"
        label="E-mail"
        autoComplete="email"
        required
        placeholder="vous@exemple.fr"
        error={
          state.error === 'Indiquez une adresse e-mail valide.' ? 'Vérifiez l’adresse e-mail : il manque par exemple le @ ou le domaine.' : null
        }
      />
      <Field
        id="login-password"
        name="password"
        type={showPassword ? 'text' : 'password'}
        label="Mot de passe"
        autoComplete="current-password"
        required
        labelAction={
          <Link href="/mot-de-passe-oublie" className="cm-field__label-action">
            Mot de passe oublié ?
          </Link>
        }
        action={
          <button
            type="button"
            className="cm-pw-toggle"
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            aria-pressed={showPassword}
            aria-controls="login-password"
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? (
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                <path
                  d="M2.5 2.5l15 15M8.2 5.4A8.6 8.6 0 0 1 10 5.2c4 0 7 3.2 8 4.8-.4.7-1.3 2-2.7 3.1M12.4 14.4c-.8.3-1.6.4-2.4.4-4 0-7-3.2-8-4.8.5-.8 1.6-2.3 3.2-3.4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform="scale(0.9) translate(1 1)"
                />
                <circle cx="10" cy="10" r="2.1" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                <path
                  d="M2 10c1-1.6 4-4.8 8-4.8s7 3.2 8 4.8c-1 1.6-4 4.8-8 4.8S3 11.6 2 10Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <circle cx="10" cy="10" r="2.1" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            )}
          </button>
        }
      />
      <Button type="submit" block disabled={pending} data-testid="login-submit">
        {pending ? 'Connexion…' : 'Se connecter'}
      </Button>
      <p className="cm-small cm-muted cm-authx__alt">
        Pas de compte ? <Link href="/inscription">Créer un compte</Link>
      </p>
    </form>
  );
}

export function SignupForm({ csrf, next, rattacher }: { csrf: string; next: string; rattacher?: string }) {
  const [state, action, pending] = useActionState(signupAction, initialState);
  return (
    <form action={action} className="cm-stack" noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="next" value={next} />
      {rattacher ? <input type="hidden" name="rattacher" value={rattacher} /> : null}
      <FormNotice state={state} />
      <Field id="signup-name" name="name" type="text" label="Nom" autoComplete="name" required placeholder="Camille Martin" />
      <Field id="signup-email" name="email" type="email" label="E-mail" autoComplete="email" required placeholder="vous@exemple.fr" />
      <Field
        id="signup-password"
        name="password"
        type="password"
        label="Mot de passe"
        hint="8 caractères minimum. Géré par Supabase Auth, jamais stocké en clair par Clairmark."
        autoComplete="new-password"
        required
        minLength={8}
      />
      <Field
        id="signup-confirm"
        name="confirm"
        type="password"
        label="Confirmer le mot de passe"
        autoComplete="new-password"
        required
        minLength={8}
      />
      <Button type="submit" block disabled={pending} data-testid="signup-submit">
        {pending ? 'Création du compte…' : 'Créer mon compte'}
      </Button>
      <p className="cm-small cm-muted">
        Déjà un compte ? <Link href="/connexion">Se connecter</Link>
      </p>
    </form>
  );
}

export function ForgotForm({ csrf }: { csrf: string }) {
  const [state, action, pending] = useActionState(forgotPasswordAction, initialState);
  return (
    <form action={action} className="cm-stack" noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <FormNotice state={state} />
      <Field id="forgot-email" name="email" type="email" label="E-mail du compte" autoComplete="email" required placeholder="vous@exemple.fr" />
      <Button type="submit" block disabled={pending} data-testid="forgot-submit">
        {pending ? 'Envoi…' : 'Envoyer le lien de réinitialisation'}
      </Button>
      <p className="cm-small cm-muted">
        <Link href="/connexion">Revenir à la connexion</Link>
      </p>
    </form>
  );
}

export function ResetForm({ csrf }: { csrf: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, initialState);
  const router = useRouter();

  useEffect(() => {
    if (!state.redirectTo) return;
    const timer = setTimeout(() => {
      router.replace(state.redirectTo!);
      router.refresh();
    }, 1500);
    return () => clearTimeout(timer);
  }, [state.redirectTo, router]);

  return (
    <form action={action} className="cm-stack" noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <FormNotice state={state} />
      <Field
        id="reset-password"
        name="password"
        type="password"
        label="Nouveau mot de passe"
        hint="8 à 72 caractères."
        autoComplete="new-password"
        required
        minLength={8}
      />
      <Field
        id="reset-confirm"
        name="confirm"
        type="password"
        label="Confirmer le nouveau mot de passe"
        autoComplete="new-password"
        required
        minLength={8}
      />
      <Button type="submit" block disabled={pending} data-testid="reset-submit">
        {pending ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}
      </Button>
      <p className="cm-small cm-muted">
        <Link href="/connexion">Revenir à la connexion</Link>
      </p>
    </form>
  );
}
