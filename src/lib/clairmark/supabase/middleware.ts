import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { getEnv } from '../env';

/**
 * Rafraîchit la session Supabase à chaque requête et renvoie l'utilisateur
 * (ou null). Les cookies de session sont httpOnly, sameSite=lax, secure.
 * Si Supabase n'est pas configuré (tests unitaires), aucun utilisateur n'est
 * reconnu : les pages /app redirigent vers /connexion.
 */
export async function updateSupabaseSession(request: NextRequest): Promise<{ response: NextResponse; user: User | null }> {
  let response = NextResponse.next({ request });
  const env = getEnv();
  if (!env.supabaseUrl || !env.supabasePublishableKey) {
    return { response, user: null };
  }

  const supabase = createServerClient(env.supabaseUrl, env.supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) {
          response.cookies.set(name, value, { ...options, httpOnly: true, sameSite: 'lax', secure: true, path: '/' });
        }
      },
    },
  });

  let user: User | null = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user ?? null;
  } catch {
    user = null;
  }
  return { response, user };
}
