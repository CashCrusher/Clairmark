'use client';


import { useT } from '@/i18n/client';
import { useActionState, useEffect, useState, type FormEvent } from 'react';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { useRouter } from 'next/navigation';
import { Button } from './Button';
import { Field } from './Field';
import { PasswordField } from './PasswordField';
import {
  forgotPasswordAction,
  loginAction,
  resetPasswordAction,
  signupAction,
  type AuthFormState,
} from '@/lib/clairmark/server/auth-actions';

const initialState: AuthFormState = {};
type FieldErrors = Record<string, string>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function emailError(raw: string, t: (key: string) => string): string | null {
  const value = raw.trim();
  if (!value) return t("Saisissez votre adresse e-mail.");
  if (!EMAIL_RE.test(value)) return t('Cette adresse e-mail n’est pas valide. Exemple : vous@exemple.fr.');
  return null;
}

function FormNotice({ state }: { state: AuthFormState }) {
  const t = useT();
  if (state.error) {
    return (
      <p className="cm-notice cm-notice--error" role="alert">
        {t(state.error)}
      </p>
    );
  }
  if (state.notice) {
    return (
      <p className="cm-notice cm-notice--success" role="status">
        {t(state.notice)}
      </p>
    );
  }
  return null;
}

function clearField(errors: FieldErrors, key: string): FieldErrors {
  if (!errors[key]) return errors;
  const next = { ...errors };
  delete next[key];
  return next;
}

export function LoginForm({ csrf, next }: { csrf: string; next: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(loginAction, initialState);
  const [errors, setErrors] = useState<FieldErrors>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const nextErrors: FieldErrors = {};
    const email = emailError(String(data.get('email') ?? ''), t);
    if (email) nextErrors.email = email;
    if (!String(data.get('password') ?? '')) nextErrors.password = t("Saisissez votre mot de passe.");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) event.preventDefault();
  }

  return (
    <form action={action} className="cm-stack" noValidate onSubmit={handleSubmit}>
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
        placeholder={t("vous@exemple.fr")}
        error={errors.email}
        onChange={() => setErrors((e) => clearField(e, 'email'))}
      />
      <PasswordField
        id="login-password"
        name="password"
        label={t("Mot de passe")}
        autoComplete="current-password"
        required
        error={errors.password}
        onChange={() => setErrors((e) => clearField(e, 'password'))}
        aside={<Link href="/mot-de-passe-oublie">{t("Mot de passe oublié ?")}</Link>}
      />
      <Button type="submit" block disabled={pending} data-testid="login-submit">
        {pending ? t("Connexion…") : t("Se connecter")}
      </Button>
      <p className="cm-small cm-muted" style={{ textAlign: 'center' }}>
        {t("Pas encore de compte ?")}{' '}<Link href="/inscription">{t("Créer un compte gratuit")}</Link>
      </p>
    </form>
  );
}

export function SignupForm({ csrf, next, rattacher }: { csrf: string; next: string; rattacher?: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(signupAction, initialState);
  const [errors, setErrors] = useState<FieldErrors>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const nextErrors: FieldErrors = {};
    if (!String(data.get('name') ?? '').trim()) nextErrors.name = t("Indiquez votre nom.");
    const email = emailError(String(data.get('email') ?? ''), t);
    if (email) nextErrors.email = email;
    const password = String(data.get('password') ?? '');
    if (!password) nextErrors.password = t("Choisissez un mot de passe.");
    else if (password.length < 8) nextErrors.password = t("Le mot de passe doit contenir au moins 8 caractères.");
    const confirm = String(data.get('confirm') ?? '');
    if (!confirm) nextErrors.confirm = t("Confirmez votre mot de passe.");
    else if (confirm !== password) nextErrors.confirm = t("Les deux mots de passe ne correspondent pas.");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) event.preventDefault();
  }

  return (
    <form action={action} className="cm-stack" noValidate onSubmit={handleSubmit}>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="next" value={next} />
      {rattacher ? <input type="hidden" name="rattacher" value={rattacher} /> : null}
      <FormNotice state={state} />
      <Field
        id="signup-name"
        name="name"
        type="text"
        label="Nom"
        autoComplete="name"
        required
        placeholder={t("Camille Martin")}
        error={errors.name}
        onChange={() => setErrors((e) => clearField(e, 'name'))}
      />
      <Field
        id="signup-email"
        name="email"
        type="email"
        label="E-mail"
        autoComplete="email"
        required
        placeholder={t("vous@exemple.fr")}
        error={errors.email}
        onChange={() => setErrors((e) => clearField(e, 'email'))}
      />
      <PasswordField
        id="signup-password"
        name="password"
        label={t("Mot de passe")}
        hint={t("8 caractères minimum. Géré par Supabase Auth, jamais stocké en clair par Clairmark.")}
        autoComplete="new-password"
        required
        minLength={8}
        error={errors.password}
        onChange={() => setErrors((e) => clearField(e, 'password'))}
      />
      <PasswordField
        id="signup-confirm"
        name="confirm"
        label={t("Confirmer le mot de passe")}
        autoComplete="new-password"
        required
        minLength={8}
        error={errors.confirm}
        onChange={() => setErrors((e) => clearField(e, 'confirm'))}
      />
      <Button type="submit" block disabled={pending} data-testid="signup-submit">
        {pending ? t("Création du compte…") : t("Créer mon compte")}
      </Button>
      <p className="cm-small cm-muted" style={{ textAlign: 'center' }}>
        {t("Déjà un compte ?")}{' '}<Link href="/connexion">{t("Se connecter")}</Link>
      </p>
    </form>
  );
}

export function ForgotForm({ csrf }: { csrf: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(forgotPasswordAction, initialState);
  const [errors, setErrors] = useState<FieldErrors>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const nextErrors: FieldErrors = {};
    const email = emailError(String(data.get('email') ?? ''), t);
    if (email) nextErrors.email = email;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) event.preventDefault();
  }

  return (
    <form action={action} className="cm-stack" noValidate onSubmit={handleSubmit}>
      <input type="hidden" name="csrf" value={csrf} />
      <FormNotice state={state} />
      <Field
        id="forgot-email"
        name="email"
        type="email"
        label={t("E-mail du compte")}
        autoComplete="email"
        required
        placeholder={t("vous@exemple.fr")}
        error={errors.email}
        onChange={() => setErrors((e) => clearField(e, 'email'))}
      />
      <Button type="submit" block disabled={pending} data-testid="forgot-submit">
        {pending ? t("Envoi…") : t("Envoyer le lien de réinitialisation")}
      </Button>
      <p className="cm-small cm-muted" style={{ textAlign: 'center' }}>
        <Link href="/connexion">{t("Revenir à la connexion")}</Link>
      </p>
    </form>
  );
}

export function ResetForm({ csrf }: { csrf: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(resetPasswordAction, initialState);
  const [errors, setErrors] = useState<FieldErrors>({});
  const router = useRouter();

  useEffect(() => {
    if (!state.redirectTo) return;
    const timer = setTimeout(() => {
      router.replace(state.redirectTo!);
      router.refresh();
    }, 1500);
    return () => clearTimeout(timer);
  }, [state.redirectTo, router]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const nextErrors: FieldErrors = {};
    const password = String(data.get('password') ?? '');
    if (!password) nextErrors.password = t("Choisissez un nouveau mot de passe.");
    else if (password.length < 8) nextErrors.password = t("Le mot de passe doit contenir au moins 8 caractères.");
    const confirm = String(data.get('confirm') ?? '');
    if (!confirm) nextErrors.confirm = t("Confirmez le nouveau mot de passe.");
    else if (confirm !== password) nextErrors.confirm = t("Les deux mots de passe ne correspondent pas.");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) event.preventDefault();
  }

  return (
    <form action={action} className="cm-stack" noValidate onSubmit={handleSubmit}>
      <input type="hidden" name="csrf" value={csrf} />
      <FormNotice state={state} />
      <PasswordField
        id="reset-password"
        name="password"
        label={t("Nouveau mot de passe")}
        hint={t("8 à 72 caractères.")}
        autoComplete="new-password"
        required
        minLength={8}
        error={errors.password}
        onChange={() => setErrors((e) => clearField(e, 'password'))}
      />
      <PasswordField
        id="reset-confirm"
        name="confirm"
        label={t("Confirmer le nouveau mot de passe")}
        autoComplete="new-password"
        required
        minLength={8}
        error={errors.confirm}
        onChange={() => setErrors((e) => clearField(e, 'confirm'))}
      />
      <Button type="submit" block disabled={pending} data-testid="reset-submit">
        {pending ? t("Enregistrement…") : t("Enregistrer le nouveau mot de passe")}
      </Button>
      <p className="cm-small cm-muted" style={{ textAlign: 'center' }}>
        <Link href="/connexion">{t("Revenir à la connexion")}</Link>
      </p>
    </form>
  );
}
