'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyCsrfFromFormData } from '../auth/csrf';
import { validatePassword } from '../auth/password';
import { AUTH_RATE_RULES, checkMemoryRateLimit } from '../auth/rate-limit';
import { isValidEmail, normalizeEmail, sha256Hex } from '../auth/tokens';
import { getEnv } from '../env';
import { claimAuditForOrg, ensureAccountForAuthUser } from '../storage/account-repo';
import { createSupabaseServer } from '../supabase/server';
import { clientIpFromHeaders } from './audit-service';

export interface AuthFormState {
  error?: string;
  notice?: string;
  /** Cible interne de redirection après affichage du message de succès. */
  redirectTo?: string;
}

const GENERIC_LOGIN_ERROR = 'E-mail ou mot de passe incorrect.';
const GENERIC_FORGOT_NOTICE =
  'Si un compte existe avec cet e-mail, un lien vient d’être envoyé. Ouvrez-le pour choisir un nouveau mot de passe.';
const GENERIC_SIGNUP_ERROR =
  'Ce compte n’a pas pu être créé avec cette adresse. Si vous avez déjà un compte, connectez-vous ou réinitialisez votre mot de passe.';

/** N'accepte que des chemins internes comme cible de redirection (anti open-redirect). */
function safeNext(next: string | null | undefined): string {
  if (!next || typeof next !== 'string') return '/app';
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/app';
  return next;
}

async function ipFromRequest(): Promise<string> {
  return clientIpFromHeaders(await headers());
}

export async function signupAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page et réessayez.' };
  const ip = await ipFromRequest();
  const ipLimit = checkMemoryRateLimit('signup:ip', ip, AUTH_RATE_RULES.signupIp);
  if (!ipLimit.allowed) {
    return { error: `Trop de tentatives. Réessayez dans ${Math.ceil(ipLimit.retryAfterSeconds / 60)} min.` };
  }

  const name = String(formData.get('name') ?? '').trim();
  const email = normalizeEmail(String(formData.get('email') ?? ''));
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const next = safeNext(String(formData.get('next') ?? ''));
  const rattacher = String(formData.get('rattacher') ?? '').trim();

  if (name.length < 2 || name.length > 80) return { error: 'Indiquez votre nom (2 caractères minimum).' };
  if (!isValidEmail(email)) return { error: 'Cette adresse e-mail ne semble pas valide.' };
  const pwdError = validatePassword(password);
  if (pwdError) return { error: pwdError };
  if (password !== confirm) return { error: 'Les deux mots de passe ne correspondent pas.' };

  const supabase = await createSupabaseServer();
  const env = getEnv();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name },
      emailRedirectTo: `${env.appUrl}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error || !data.user) return { error: GENERIC_SIGNUP_ERROR };
  const authUser = data.user;
  // Confirmation d'e-mail désactivée sur le projet : la session est immédiate.
  // Si la confirmation est activée dans Supabase, aucun profil n'est créé tant
  // que le lien de confirmation n'a pas été ouvert : on l'indique clairement.
  if (!data.session) {
    return {
      notice:
        'Compte créé. Ouvrez l’e-mail de confirmation envoyé à cette adresse pour activer votre compte, puis connectez-vous.',
    };
  }

  const account = await ensureAccountForAuthUser({ id: authUser.id, email, name });

  let destination = next;
  if (rattacher) {
    const claimed = await claimAuditForOrg({ orgId: account.organization.id, auditId: rattacher });
    if (claimed.ok) destination = `/app/sites/${claimed.siteId}`;
    else destination = `/app?rattache=echec`;
  }
  redirect(destination);
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page et réessayez.' };
  const ip = await ipFromRequest();
  const email = normalizeEmail(String(formData.get('email') ?? ''));
  const password = String(formData.get('password') ?? '');
  const next = safeNext(String(formData.get('next') ?? ''));

  const ipLimit = checkMemoryRateLimit('login:ip', ip, AUTH_RATE_RULES.loginIp);
  if (!ipLimit.allowed) {
    return { error: `Trop de tentatives depuis cette connexion. Réessayez dans ${Math.ceil(ipLimit.retryAfterSeconds / 60)} min.` };
  }
  const accountKey = sha256Hex(email || 'vide').slice(0, 24);
  const accountLimit = checkMemoryRateLimit('login:compte', accountKey, AUTH_RATE_RULES.loginAccount);
  if (!accountLimit.allowed) {
    return { error: `Trop de tentatives pour ce compte. Réessayez dans ${Math.ceil(accountLimit.retryAfterSeconds / 60)} min.` };
  }

  if (!email || !isValidEmail(email)) return { error: 'Indiquez une adresse e-mail valide.' };
  if (!password) return { error: 'Saisissez votre mot de passe.' };

  // Supabase Auth vérifie le mot de passe (aucun hachage stocké par Clairmark)
  // et renvoie le même message générique pour un e-mail inconnu ou un mauvais mot de passe.
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user || !data.user.email) return { error: GENERIC_LOGIN_ERROR };

  const meta = data.user.user_metadata as { name?: string } | null;
  await ensureAccountForAuthUser({ id: data.user.id, email: data.user.email, name: meta?.name ?? null });
  redirect(next);
}

export async function logoutAction(formData: FormData): Promise<void> {
  if (!(await verifyCsrfFromFormData(formData))) redirect('/app');
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut().catch(() => undefined);
  redirect('/');
}

export async function logoutAllAction(formData: FormData): Promise<void> {
  if (!(await verifyCsrfFromFormData(formData))) redirect('/app/compte');
  const supabase = await createSupabaseServer();
  // Portée « global » : révoque tous les jetons de rafraîchissement de l'utilisateur,
  // donc toutes ses sessions ouvertes sur tous ses appareils.
  const { error } = await supabase.auth.signOut({ scope: 'global' });
  if (error) await supabase.auth.signOut().catch(() => undefined);
  redirect('/connexion?deconnecte=1');
}

export async function forgotPasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page et réessayez.' };
  const ip = await ipFromRequest();
  const ipLimit = checkMemoryRateLimit('forgot:ip', ip, AUTH_RATE_RULES.forgotIp);
  if (!ipLimit.allowed) {
    return { error: `Trop de demandes. Réessayez dans ${Math.ceil(ipLimit.retryAfterSeconds / 60)} min.` };
  }
  const email = normalizeEmail(String(formData.get('email') ?? ''));
  if (!isValidEmail(email)) return { error: 'Indiquez une adresse e-mail valide.' };
  const accountLimit = checkMemoryRateLimit('forgot:compte', sha256Hex(email).slice(0, 24), AUTH_RATE_RULES.forgotAccount);
  if (!accountLimit.allowed) {
    return { error: 'Trop de demandes pour cette adresse. Réessayez dans quelques minutes.' };
  }
  try {
    const supabase = await createSupabaseServer();
    const env = getEnv();
    // L'e-mail est envoyé par Supabase Auth ; le lien revient sur /auth/callback
    // qui ouvre une session de récupération puis redirige vers le formulaire.
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${env.appUrl}/auth/callback?next=${encodeURIComponent('/mot-de-passe/nouveau')}`,
    });
    if (error) {
      console.error('[clairmark] demande de réinitialisation Supabase', error.message);
      // Adresse refusée par Supabase (domaine invalide) : même réponse neutre que pour
      // une adresse inconnue, pour ne pas révéler l'existence du compte.
      if (error.code === 'email_address_invalid') return { notice: GENERIC_FORGOT_NOTICE };
      const rateLimited =
        error.status === 429 || /rate.?limit|over_email_send_rate_limit/i.test(`${error.code ?? ''} ${error.message ?? ''}`);
      return {
        error: rateLimited
          ? 'Trop de demandes d’e-mails ont été envoyées récemment. Réessayez dans quelques minutes.'
          : 'L’e-mail n’a pas pu être envoyé pour le moment. Réessayez dans quelques minutes.',
      };
    }
  } catch (error) {
    console.error('[clairmark] demande de réinitialisation Supabase', error);
    return { error: 'L’e-mail n’a pas pu être envoyé pour le moment. Réessayez dans quelques minutes.' };
  }
  // Réponse identique que l'adresse existe ou non.
  return { notice: GENERIC_FORGOT_NOTICE };
}

export async function resetPasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page et réessayez.' };
  const ip = await ipFromRequest();
  const ipLimit = checkMemoryRateLimit('reset:ip', ip, AUTH_RATE_RULES.resetIp);
  if (!ipLimit.allowed) {
    return { error: `Trop de tentatives. Réessayez dans ${Math.ceil(ipLimit.retryAfterSeconds / 60)} min.` };
  }
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const jar = await cookies();
  const invalidLink =
    'Ce lien de réinitialisation n’est pas valide ou a expiré. Demandez un nouveau lien depuis la page Mot de passe oublié.';
  if (jar.get('cm_recovery')?.value !== '1') return { error: invalidLink };
  const pwdError = validatePassword(password);
  if (pwdError) return { error: pwdError };
  if (password !== confirm) return { error: 'Les deux mots de passe ne correspondent pas.' };

  const supabase = await createSupabaseServer();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return { error: invalidLink };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    console.error('[clairmark] mise à jour du mot de passe', error.message);
    if (/different/i.test(error.message ?? '')) {
      return { error: 'Choisissez un mot de passe différent de l’ancien.' };
    }
    if (/weak|at least|password/i.test(error.message ?? '')) {
      return { error: 'Le mot de passe ne respecte pas les règles de sécurité demandées par Supabase Auth.' };
    }
    return { error: invalidLink };
  }
  // Le cookie cm_recovery reste présent le temps que la page affiche le succès et
  // redirige (le supprimer ici ferait réafficher « lien invalide » au rendu du
  // formulaire). Le middleware l'efface à l'arrivée sur /app?mdp=change ; il expire
  // de lui-même après 15 minutes.
  // La session de récupération reste ouverte : l'utilisateur arrive directement dans /app.
  return { notice: 'Mot de passe enregistré. Redirection vers votre espace…', redirectTo: '/app?mdp=change' };
}
