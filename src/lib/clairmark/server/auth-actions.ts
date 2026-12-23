'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyCsrfFromFormData } from '../auth/csrf';
import { DUMMY_PASSWORD_HASH, hashPassword, validatePassword, verifyPassword } from '../auth/password';
import { AUTH_RATE_RULES, checkMemoryRateLimit } from '../auth/rate-limit';
import {
  SESSION_COOKIE,
  SESSION_COOKIE_OPTIONS,
  createSession,
  revokeAllSessions,
  revokeSessionByToken,
} from '../auth/session';
import { isValidEmail, normalizeEmail, randomToken, sha256Hex } from '../auth/tokens';
import { claimAuditForOrg, consumePasswordReset, createAccount, createPasswordReset, findUserByEmail } from '../storage/account-repo';
import { clientIpFromHeaders } from './audit-service';

export interface AuthFormState {
  error?: string;
  notice?: string;
}

const GENERIC_LOGIN_ERROR = 'E-mail ou mot de passe incorrect.';
const GENERIC_FORGOT_NOTICE =
  'Si un compte correspond à cette adresse, un lien de réinitialisation valable 30 minutes a été créé. Aucun e-mail n’est envoyé pour l’instant : le lien est enregistré côté serveur.';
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

  const passwordHash = await hashPassword(password);
  const created = await createAccount({ name, email, passwordHash });
  if (!created.ok) return { error: GENERIC_SIGNUP_ERROR };

  // Rotation : on révoque une éventuelle session existante avant d'en créer une neuve.
  const jar = await cookies();
  const oldToken = jar.get(SESSION_COOKIE)?.value;
  if (oldToken) await revokeSessionByToken(oldToken);
  const { token } = await createSession(created.account.user.id, { ipHash: sha256Hex(ip).slice(0, 16) });
  jar.set(SESSION_COOKIE, token, SESSION_COOKIE_OPTIONS);

  let destination = next;
  if (rattacher) {
    const claimed = await claimAuditForOrg({ orgId: created.account.organization.id, auditId: rattacher });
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

  if (!isValidEmail(email) || !password) return { error: GENERIC_LOGIN_ERROR };
  const user = await findUserByEmail(email);
  // Temps de réponse constant : on vérifie toujours un hash scrypt, même si l'e-mail est inconnu.
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !valid) return { error: GENERIC_LOGIN_ERROR };

  // Rotation du jeton à la connexion : l'ancien cookie éventuel est révoqué, un nouveau jeton est émis.
  const jar = await cookies();
  const oldToken = jar.get(SESSION_COOKIE)?.value;
  if (oldToken) await revokeSessionByToken(oldToken);
  const { token } = await createSession(user.id, { ipHash: sha256Hex(ip).slice(0, 16) });
  jar.set(SESSION_COOKIE, token, SESSION_COOKIE_OPTIONS);
  redirect(next);
}

export async function logoutAction(formData: FormData): Promise<void> {
  if (!(await verifyCsrfFromFormData(formData))) redirect('/app');
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await revokeSessionByToken(token);
  jar.delete(SESSION_COOKIE);
  redirect('/');
}

export async function logoutAllAction(formData: FormData): Promise<void> {
  if (!(await verifyCsrfFromFormData(formData))) redirect('/app/compte');
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  let userId: string | null = null;
  if (token) {
    // Retrouve l'utilisateur avant de tout révoquer.
    const { readDb } = await import('../storage/json-store');
    const db = await readDb();
    const hash = sha256Hex(token);
    userId = db.sessions.find((s) => s.tokenHash === hash)?.userId ?? null;
  }
  if (userId) await revokeAllSessions(userId);
  jar.delete(SESSION_COOKIE);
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
  if (isValidEmail(email)) {
    const accountLimit = checkMemoryRateLimit('forgot:compte', sha256Hex(email).slice(0, 24), AUTH_RATE_RULES.forgotAccount);
    if (accountLimit.allowed) {
      const user = await findUserByEmail(email);
      if (user) {
        const token = randomToken(32);
        const resetPath = `/reinitialiser-mot-de-passe?token=${token}`;
        await createPasswordReset({ userId: user.id, tokenHash: sha256Hex(token), resetPath });
        // Aucun e-mail n'est envoyé : le lien est stocké en base (champ resetPath) pour la suite du branchement.
        console.info('[clairmark] demande de réinitialisation enregistrée (aucun e-mail envoyé)');
      }
    }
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
  const token = String(formData.get('token') ?? '');
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const pwdError = validatePassword(password);
  if (pwdError) return { error: pwdError };
  if (password !== confirm) return { error: 'Les deux mots de passe ne correspondent pas.' };
  if (!token) return { error: 'Ce lien de réinitialisation n’est pas valide ou a expiré.' };
  const passwordHash = await hashPassword(password);
  const userId = await consumePasswordReset(sha256Hex(token), passwordHash);
  if (!userId) return { error: 'Ce lien de réinitialisation n’est pas valide ou a expiré.' };
  // Un changement de mot de passe déconnecte toutes les sessions existantes.
  await revokeAllSessions(userId);
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect('/connexion?reinitialise=1');
}

