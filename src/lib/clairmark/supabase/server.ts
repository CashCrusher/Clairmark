import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { getEnv } from '../env';

/**
 * Clients Supabase côté serveur uniquement.
 * - createSupabaseServer : session de l'utilisateur, cookies httpOnly gérés par
 *   le middleware et les Server Actions / Route Handlers (@supabase/ssr).
 * - createSupabaseAdmin : clé secrète (auth.admin + Storage), jamais exposée au
 *   navigateur ni préfixée NEXT_PUBLIC_.
 */

function requireSupabase(): { url: string; publishableKey: string; secretKey: string } {
  const env = getEnv();
  if (!env.supabaseUrl || !env.supabasePublishableKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY sont requis.');
  }
  return { url: env.supabaseUrl, publishableKey: env.supabasePublishableKey, secretKey: env.supabaseSecretKey };
}

export async function createSupabaseServer() {
  const { url, publishableKey } = requireSupabase();
  const jar = await cookies();
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return jar.getAll().map(({ name, value }) => ({ name, value }));
      },
      setAll(list) {
        try {
          for (const { name, value, options } of list) {
            jar.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: 'lax',
              secure: true,
              path: '/',
            });
          }
        } catch {
          // Appelé depuis un Server Component en lecture seule : le middleware
          // rafraîchit déjà les cookies à la requête suivante.
        }
      },
    },
  });
}

export function createSupabaseAdmin() {
  const { url, secretKey } = requireSupabase();
  if (!secretKey) throw new Error('SUPABASE_SECRET_KEY est requis pour les opérations d’administration.');
  return createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

/** Petit client sans cookies : vérifie un mot de passe (ré-authentification) sans toucher la session. */
export function createSupabasePasswordCheck() {
  const { url, publishableKey } = requireSupabase();
  return createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

/** Adresse publique vers la session Supabase (pour les liens e-mail). */
export function supabaseAuthConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.supabaseUrl && env.supabasePublishableKey);
}
