import { NextResponse, type NextRequest } from 'next/server';
import { updateSupabaseSession } from '@/lib/clairmark/supabase/middleware';
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_HEADER, isLocale, localizedPath, splitLocalePath, type Locale } from '@/i18n/config';

const CSRF_COOKIE = 'cm_csrf';

function copyCookies(from: NextResponse, to: NextResponse) {
  for (const cookie of from.cookies.getAll()) to.cookies.set(cookie);
}

/**
 * Middleware :
 * 1. résout la langue : /fr/... et /he/... sont réécrits en interne vers la route
 *    existante avec l'en-tête x-cm-locale ; l'anglais reste à la racine ; le
 *    dashboard (/app, /admin) lit le cookie cm_locale ;
 * 2. rafraîchit la session Supabase (@supabase/ssr) et pose les cookies httpOnly ;
 * 3. pose un jeton CSRF (cookie httpOnly, sameSite=lax, secure) s'il manque ;
 * 4. redirige /app vers /connexion (localisée) avec retour à la page demandée.
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const split = splitLocalePath(pathname);
  const barePath = split.path;
  const isPrivate = barePath === '/app' || barePath.startsWith('/app/') || barePath === '/admin' || barePath.startsWith('/admin/');

  let locale: Locale = split.locale;
  if (!split.prefixed && isPrivate) {
    const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
    locale = isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;
  }
  request.headers.set(LOCALE_HEADER, locale);

  const { response, user } = await updateSupabaseSession(request);

  if (barePath.startsWith('/app') && !user) {
    const url = request.nextUrl.clone();
    url.pathname = localizedPath('/connexion', locale);
    url.search = `?next=${encodeURIComponent((split.prefixed ? pathname : barePath) + search)}`;
    const redirect = NextResponse.redirect(url);
    copyCookies(response, redirect);
    ensureCsrfCookie(request, redirect);
    return redirect;
  }

  if (barePath === '/app' && request.nextUrl.searchParams.get('mdp') === 'change' && request.cookies.get('cm_recovery')) {
    response.cookies.delete('cm_recovery');
  }

  ensureCsrfCookie(request, response);

  if (split.prefixed) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = barePath;
    const rewritten = NextResponse.rewrite(rewriteUrl, { request: { headers: request.headers } });
    copyCookies(response, rewritten);
    // Garde le choix de langue pour le dashboard quand on navigue depuis /fr ou /he.
    if (isPrivate) rewritten.cookies.set(LOCALE_COOKIE, locale, { path: '/', maxAge: 365 * 24 * 60 * 60, sameSite: 'lax', httpOnly: false });
    return rewritten;
  }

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
  // Hors middleware : assets statiques et endpoints publics du widget et du
  // badge intégré (ni session Supabase, ni cookie CSRF, aucune latence ajoutée).
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|captures|widget\\.js|api/widget/|badge/[^/]+/(?:embed|svg|png)).*)',
  ],
};
