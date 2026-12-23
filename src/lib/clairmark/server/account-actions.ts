'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyCsrfFromFormData } from '../auth/csrf';
import { hashPassword, validatePassword, verifyPassword } from '../auth/password';
import { SESSION_COOKIE, getAuthContext } from '../auth/session';
import { deleteAccount, findUserById, updateAccountName, updatePasswordHash } from '../storage/account-repo';

export interface AccountFormState {
  error?: string;
  notice?: string;
}

export async function updateNameAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page.' };
  const auth = await getAuthContext();
  if (!auth) return { error: 'Vous devez être connecté.' };
  const name = String(formData.get('name') ?? '').trim();
  if (name.length < 2 || name.length > 80) return { error: 'Indiquez votre nom (2 caractères minimum).' };
  await updateAccountName(auth.user.id, name);
  return { notice: 'Nom enregistré.' };
}

export async function changePasswordAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page.' };
  const auth = await getAuthContext();
  if (!auth) return { error: 'Vous devez être connecté.' };
  const current = String(formData.get('current') ?? '');
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const user = await findUserById(auth.user.id);
  if (!user) return { error: 'Compte introuvable.' };
  const ok = await verifyPassword(current, user.passwordHash);
  if (!ok) return { error: 'Le mot de passe actuel est incorrect.' };
  const pwdError = validatePassword(password);
  if (pwdError) return { error: pwdError };
  if (password !== confirm) return { error: 'Les deux nouveaux mots de passe ne correspondent pas.' };
  await updatePasswordHash(user.id, await hashPassword(password));
  return { notice: 'Mot de passe mis à jour. Les autres sessions restent actives ; utilisez « Déconnecter toutes les sessions » si besoin.' };
}

export async function deleteAccountAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page.' };
  const auth = await getAuthContext();
  if (!auth) return { error: 'Vous devez être connecté.' };
  const confirmText = String(formData.get('confirm') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (confirmText !== 'SUPPRIMER') {
    return { error: 'Saisissez SUPPRIMER pour confirmer la suppression définitive.' };
  }
  const ok = await verifyPassword(password, auth.user.passwordHash);
  if (!ok) return { error: 'Mot de passe incorrect : la suppression n’a pas été effectuée.' };

  await deleteAccount(auth.user.id);
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect('/?compte=supprime');
}
