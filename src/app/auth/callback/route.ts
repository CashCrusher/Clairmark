import { NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/clairmark/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Retour des liens Supabase Auth (réinitialisation de mot de passe, confirmation).
 * Échange le code PKCE (ou le jeton OTP) contre une session Supabase, puis
 * redirige uniquement vers un chemin interne (anti open-redirect).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const rawNext = url.searchParams.get('next') ?? '/reinitialiser-mot-de-passe';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\') ? rawNext : '/app';

  try {
    const supabase = await createSupabaseServer();
    if (code) {
      await supabase.auth.exchangeCodeForSession(code);
    } else if (tokenHash && type) {
      await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as 'recovery' | 'email' | 'signup' | 'magiclink' | 'invite' | 'email_change' });
    }
  } catch (error) {
    console.error('[clairmark] callback Supabase', error);
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
