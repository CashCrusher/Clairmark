'use client';

import { useActionState } from 'react';
import Link from 'next/link';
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
  return (
    <form action={action} className="cm-stack" noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="next" value={next} />
      <FormNotice state={state} />
      <Field id="login-email" name="email" type="email" label="E-mail" autoComplete="email" required placeholder="vous@exemple.fr" />
      <Field
        id="login-password"
        name="password"
        type="password"
        label="Mot de passe"
        autoComplete="current-password"
        required
      />
      <Button type="submit" block disabled={pending} data-testid="login-submit">
        {pending ? 'Connexion…' : 'Se connecter'}
      </Button>
      <div className="cm-between cm-small">
        <Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
        <span className="cm-muted">
          Pas de compte ? <Link href="/inscription">Créer un compte</Link>
        </span>
      </div>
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
        hint="8 caractères minimum. Stocké haché (scrypt), jamais en clair."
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
      <Button type="submit" block disabled={pending}>
        {pending ? 'Envoi…' : 'Créer un lien de réinitialisation'}
      </Button>
      <p className="cm-small cm-muted">
        <Link href="/connexion">Revenir à la connexion</Link>
      </p>
    </form>
  );
}

export function ResetForm({ csrf, token }: { csrf: string; token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, initialState);
  return (
    <form action={action} className="cm-stack" noValidate>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="token" value={token} />
      <FormNotice state={state} />
      <Field
        id="reset-password"
        name="password"
        type="password"
        label="Nouveau mot de passe"
        hint="8 caractères minimum."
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
      <Button type="submit" block disabled={pending}>
        {pending ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}
      </Button>
      <p className="cm-small cm-muted">
        <Link href="/connexion">Revenir à la connexion</Link>
      </p>
    </form>
  );
}
