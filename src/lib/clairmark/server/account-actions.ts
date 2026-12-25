'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { verifyCsrfFromFormData } from '../auth/csrf';
import { validatePassword } from '../auth/password';
import { getAuthContext } from '../auth/session';
import { deleteAccount, renewWidgetKey, updateAccountLocale, updateAccountName, updateOrganizationSettings } from '../storage/account-repo';
import { LOCALE_COOKIE, isLocale, type Locale } from '@/i18n/config';
import { deleteAuditCaptures } from '../storage/supabase-storage';
import { createSupabaseAdmin, createSupabasePasswordCheck, createSupabaseServer } from '../supabase/server';

/** Enregistre la langue du compte connecté (profil + cookie) depuis les paramètres. */
export async function saveLocalePreference(locale: string): Promise<void> {
  const next: Locale = isLocale(locale) ? locale : 'en';
  const auth = await getAuthContext().catch(() => null);
  if (auth) await updateAccountLocale(auth.user.id, next);
  const store = await cookies();
  store.set(LOCALE_COOKIE, next, { path: '/', maxAge: 365 * 24 * 60 * 60, sameSite: 'lax' });
}

export interface AccountFormState {
  error?: string;
  notice?: string;
}

/** Vérifie le mot de passe actuel auprès de Supabase Auth sans toucher la session courante. */
async function verifyCurrentPassword(email: string, password: string): Promise<boolean> {
  if (!password) return false;
  try {
    const checker = createSupabasePasswordCheck();
    const { error } = await checker.auth.signInWithPassword({ email, password });
    return !error;
  } catch {
    return false;
  }
}

export async function updateNameAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page.' };
  const auth = await getAuthContext();
  if (!auth) return { error: 'Vous devez être connecté.' };
  const name = String(formData.get('name') ?? '').trim();
  if (name.length < 2 || name.length > 80) return { error: 'Indiquez votre nom (2 caractères minimum).' };
  await updateAccountName(auth.user.id, name);
  // Le nom affiché dans l'e-mail Supabase Auth suit aussi le profil.
  try {
    const supabase = await createSupabaseServer();
    await supabase.auth.updateUser({ data: { name } });
  } catch {
    // Le profil applicatif est déjà enregistré.
  }
  return { notice: 'Nom enregistré.' };
}

export async function updateOrganizationAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page.' };
  const auth = await getAuthContext();
  if (!auth) return { error: 'Vous devez être connecté.' };
  const name = String(formData.get('orgName') ?? '').trim();
  const primarySiteId = String(formData.get('primarySiteId') ?? '').trim();
  const result = await updateOrganizationSettings(auth.organization.id, {
    name,
    primarySiteId: primarySiteId === '' ? null : primarySiteId,
  });
  if (!result.ok) return { error: result.message ?? 'Enregistrement impossible.' };
  revalidatePath('/app', 'layout');
  revalidatePath('/app/parametres');
  return { notice: 'Organisation enregistrée.' };
}

export async function renewWidgetKeyStateAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page.' };
  const auth = await getAuthContext();
  if (!auth) return { error: 'Vous devez être connecté.' };
  const siteId = String(formData.get('siteId') ?? '').trim();
  if (!siteId) return { error: 'Site introuvable dans votre espace.' };
  const key = await renewWidgetKey(auth.organization.id, siteId);
  if (!key) return { error: 'Le renouvellement de la clé widget est réservé aux offres Pro et Agence.' };
  revalidatePath('/app', 'layout');
  revalidatePath('/app/parametres');
  revalidatePath('/app/widgets');
  revalidatePath(`/app/sites/${siteId}`);
  return { notice: 'Nouvelle clé widget générée. L’ancienne clé est invalidée.' };
}

export async function changePasswordAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  if (!(await verifyCsrfFromFormData(formData))) return { error: 'Session de formulaire expirée. Rechargez la page.' };
  const auth = await getAuthContext();
  if (!auth) return { error: 'Vous devez être connecté.' };
  const current = String(formData.get('current') ?? '');
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  if (!(await verifyCurrentPassword(auth.user.email, current))) {
    return { error: 'Le mot de passe actuel est incorrect.' };
  }
  const pwdError = validatePassword(password);
  if (pwdError) return { error: pwdError };
  if (password !== confirm) return { error: 'Les deux nouveaux mots de passe ne correspondent pas.' };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: 'Le mot de passe n’a pas pu être mis à jour. Réessayez dans un instant.' };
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
  const ok = await verifyCurrentPassword(auth.user.email, password);
  if (!ok) return { error: 'Mot de passe incorrect : la suppression n’a pas été effectuée.' };

  // 1. Données applicatives (profil, organisation, sites, audits, constats, preuves, rapports, badges…).
  const deleted = await deleteAccount(auth.user.id);
  // 2. Captures de preuve dans Supabase Storage.
  for (const auditId of deleted.auditIds) {
    await deleteAuditCaptures(auditId).catch(() => undefined);
  }
  // 3. Compte Supabase Auth (clé secrète, jamais côté navigateur).
  try {
    const admin = createSupabaseAdmin();
    await admin.auth.admin.deleteUser(auth.user.id);
  } catch (error) {
    console.error('[clairmark] suppression du compte Supabase Auth', error);
  }
  // Le compte Supabase Auth est supprimé : la session en cours devient invalide.
  // On redirige directement (inutile d'appeler signOut sur un utilisateur supprimé).
  redirect('/?compte=supprime');
}
