import { cookies } from 'next/headers';
import { CSRF_COOKIE } from './session';
import { safeEqual } from './tokens';

/**
 * Protection CSRF : jeton double soumission. Le cookie cm_csrf (httpOnly,
 * sameSite=lax, secure) est posé par le middleware ; chaque formulaire ou
 * appel d'action le recopie dans un champ caché ou l'en-tête x-csrf-token,
 * et le serveur vérifie l'égalité avant tout effet de bord.
 */

export const CSRF_HEADER = 'x-csrf-token';

export async function getCsrfToken(): Promise<string> {
  const jar = await cookies();
  return jar.get(CSRF_COOKIE)?.value ?? '';
}

export async function verifyCsrfFromFormData(formData: FormData): Promise<boolean> {
  const jar = await cookies();
  const cookieToken = jar.get(CSRF_COOKIE)?.value ?? '';
  const sent = formData.get('csrf');
  if (typeof sent !== 'string' || !cookieToken || !sent) return false;
  return safeEqual(sent, cookieToken);
}

export async function verifyCsrfFromRequest(request: Request): Promise<boolean> {
  const jar = await cookies();
  const cookieToken = jar.get(CSRF_COOKIE)?.value ?? '';
  const sent = request.headers.get(CSRF_HEADER) ?? '';
  if (!cookieToken || !sent) return false;
  return safeEqual(sent, cookieToken);
}
