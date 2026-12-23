import { NextResponse, type NextRequest } from 'next/server';
import { updateSupabaseSession } from '@/lib/clairmark/supabase/middleware';

const CSRF_COOKIE = 'cm_csrf';

/**
 * Middleware :
 * 1. rafraîchit la session Supabase (@supabase/ssr) et pose les cookies httpOnly ;
 * 2. pose un jeton CSRF (cookie httpOnly, sameSite=lax, secure) s'il manque ;
 * 3. redirige /app vers /connexion (avec retour à la page demandée) si aucun
 *    utilisateur Supabase n'est authentifié. La validité réelle est revérifiée
 *    côté serveur dans les layouts et chaque action.
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const { response, user } = await updateSupabaseSession(request);

  if (pathname.startsWith('/app') && !user) {
    const url = request.nextUrl.clone();
    url.pathname = '/connexion';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    // Recopie le jeton CSRF éventuel posé par la réponse Supabase.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    ensureCsrfCookie(request, redirect);
    return redirect;
  }

  if (pathname === '/app' && request.nextUrl.searchParams.get('mdp') === 'change' && request.cookies.get('cm_recovery')) {
    // Fin du parcours de réinitialisation : la page /app affiche le bandeau de succès,
    // puis on efface le cookie qui autorisait le changement de mot de passe.
    response.cookies.delete('cm_recovery');
  }

  ensureCsrfCookie(request, response);
  return response;
}

function ensureCsrfCookie(request: NextRequest, response: NextResponse) {
  if (request.cookies.get(CSRF_COOKIE)?.value) return;
  const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
  response.cookies.set(CSRF_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60,
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|captures|badge/.*/svg).*)'],
};
