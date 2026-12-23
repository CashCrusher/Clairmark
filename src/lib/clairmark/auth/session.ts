import type { Organization, User } from '../domain';
import { ensureAccountForAuthUser } from '../storage/account-repo';
import { createSupabaseServer } from '../supabase/server';

/**
 * Contexte d'authentification Supabase. Les sessions (jetons, cookies httpOnly,
 * expiration, rafraîchissement) sont entièrement gérées par Supabase Auth via
 * @supabase/ssr et le middleware. Aucun mot de passe ni jeton n'est stocké par
 * Clairmark : seuls le profil applicatif et son organisation le sont.
 */

export interface AuthContext {
  user: User;
  organization: Organization;
}

function metadataName(user: { email?: string | null; user_metadata?: Record<string, unknown> | null }): string {
  const meta = user.user_metadata ?? {};
  const candidates = [meta.name, meta.full_name, meta.display_name];
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim().length >= 2) return value.trim().slice(0, 80);
  }
  return (user.email ?? '').split('@')[0] ?? '';
}

/** Vérifie l'utilisateur Supabase côté serveur et charge son profil + organisation. */
export async function getAuthContext(): Promise<AuthContext | null> {
  try {
    const supabase = await createSupabaseServer();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user || !data.user.email) return null;
    const account = await ensureAccountForAuthUser({
      id: data.user.id,
      email: data.user.email,
      name: metadataName(data.user),
    });
    return { user: account.user, organization: account.organization };
  } catch (error) {
    console.error('[clairmark] lecture de la session Supabase impossible', error);
    return null;
  }
}

/** Supprime le profil applicatif d'un compte Supabase (appelé avec la clé secrète). */
export function isAdminUser(user: User | null | undefined): boolean {
  return Boolean(user && user.role === 'admin');
}
