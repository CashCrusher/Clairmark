import { NextResponse, type NextRequest } from 'next/server';

const CSRF_COOKIE = 'cm_csrf';
const SESSION_COOKIE = 'cm_session';

/**
 * Middleware léger :
 * 1. pose un jeton CSRF (cookie httpOnly, sameSite=lax, secure) s'il manque ;
 * 2. redirige /app vers /connexion (avec retour à la page demandée) si aucun
 *    cookie de session n'est présent. La validité réelle du jeton est vérifiée
 *    côté serveur (base JSON) dans le layout de /app.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith('/app') && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = '/connexion';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const response = NextResponse.redirect(url);
    ensureCsrfCookie(request, response);
    return response;
  }

  const response = NextResponse.next();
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
