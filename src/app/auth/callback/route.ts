import { NextResponse } from 'next/server';
import { safeNextPath } from '@/lib/clairmark/auth/safe-next';
import { ensureAccountForAuthUser } from '@/lib/clairmark/storage/account-repo';
import { createSupabaseServer } from '@/lib/clairmark/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type OtpType = 'recovery' | 'email' | 'signup' | 'magiclink' | 'invite' | 'email_change';

function errorRedirect(origin: string, reason: 'annule' | 'erreur') {
  return NextResponse.redirect(new URL(`/connexion?oauth=${reason}`, origin));
}

/**
 * Retour OAuth (Google) et liens Supabase Auth (réinitialisation, confirmation).
 * - annulation Google (error=access_denied) → /connexion?oauth=annule ;
 * - retour sans code, échange en échec ou provider en erreur → /connexion?oauth=erreur ;
 * - succès : cookies de session posés, profil applicatif créé comme pour
 *   l'inscription e-mail, puis redirection vers un chemin interne (next sûr).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const providerError = url.searchParams.get('error');
  const providerErrorDescription = url.searchParams.get('error_description') ?? '';
  const isRecovery = type === 'recovery';
  const next = safeNextPath(url.searchParams.get('next'), isRecovery ? '/reinitialiser-mot-de-passe' : '/app');

  // Refus / annulation côté Google ou provider en échec.
  if (providerError) {
    console.warn('[clairmark] callback auth refusé', providerError, providerErrorDescription.slice(0, 200));
    const cancelled = providerError === 'access_denied' || /cancel|denied|refus/i.test(providerErrorDescription);
    return errorRedirect(origin, cancelled ? 'annule' : 'erreur');
  }

  // Retour sans code ni jeton : rien à échanger.
  if (!code && !(tokenHash && type)) {
    return errorRedirect(origin, 'erreur');
  }

  let userId: string | null = null;
  let email: string | null = null;
  let name: string | null = null;

  try {
    const supabase = await createSupabaseServer();
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as OtpType });
      if (error) throw error;
    }
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user) throw userError ?? new Error('Utilisateur absent après échange.');
    const user = data.user;
    userId = user.id;
    email = user.email ?? null;
    const meta = (user.user_metadata ?? {}) as {
      full_name?: string;
      name?: string;
      display_name?: string;
      given_name?: string;
    };
    name = meta.full_name || meta.name || meta.display_name || meta.given_name || null;
  } catch (error) {
    console.error('[clairmark] callback Supabase Auth', error);
    return errorRedirect(origin, 'erreur');
  }

  if (!userId || !email) {
    console.error('[clairmark] callback Supabase Auth : utilisateur sans e-mail');
    return errorRedirect(origin, 'erreur');
  }

  try {
    // Même point d'entrée que l'inscription e-mail : crée le profil + l'organisation.
    await ensureAccountForAuthUser({ id: userId, email, name });
  } catch (error) {
    console.error('[clairmark] création du profil après connexion', error);
    return errorRedirect(origin, 'erreur');
  }

  return NextResponse.redirect(new URL(next, origin));
}
