import { NextResponse } from 'next/server';
import { processWhopEvent } from '@/lib/clairmark/whop-server';
import { verifyWhopSignature } from '@/lib/clairmark/whop';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Webhook Whop (paiement et cycle de vie des abonnements Pro / Agence).
 * - signature vérifiée sur le corps brut (HMAC-SHA256, secret ws_…) ;
 * - événements traités : payment.succeeded, membership.activated,
 *   membership.deactivated, membership.updated ;
 * - idempotence par identifiant d'événement, journalisation dans admin_log.
 */
export async function POST(request: Request) {
  const secret = process.env.WHOP_WEBHOOK_SECRET ?? '';
  if (!secret.trim()) {
    console.error('[clairmark] webhook Whop reçu mais WHOP_WEBHOOK_SECRET est absent');
    return NextResponse.json({ ok: false, error: 'webhook_non_configure' }, { status: 503 });
  }

  const rawBody = await request.text();
  const webhookId = request.headers.get('webhook-id');
  const timestamp = request.headers.get('webhook-timestamp');
  const signature = request.headers.get('webhook-signature');

  const verified = verifyWhopSignature({
    rawBody,
    headers: { id: webhookId, timestamp, signature },
    secret,
  });
  if (!verified.ok) {
    console.warn('[clairmark] webhook Whop rejeté', verified.reason);
    return NextResponse.json({ ok: false, error: 'signature_invalide' }, { status: 401 });
  }

  let event: unknown;
  try {
    event = JSON.parse(rawBody) as unknown;
  } catch {
    return NextResponse.json({ ok: false, error: 'json_invalide' }, { status: 400 });
  }

  const parsed = event && typeof event === 'object' ? (event as { id?: unknown; type?: unknown }) : {};
  const eventId = typeof parsed.id === 'string' && parsed.id.trim() ? parsed.id.trim() : webhookId?.trim() || null;
  if (!eventId) {
    return NextResponse.json({ ok: false, error: 'evenement_sans_identifiant' }, { status: 400 });
  }

  try {
    const result = await processWhopEvent(parsed.id ? event : { ...(event as Record<string, unknown>), id: eventId }, webhookId);
    console.info(
      '[clairmark] webhook Whop',
      JSON.stringify({ eventId, type: typeof parsed.type === 'string' ? parsed.type : null, result: result.status }),
    );
    return NextResponse.json({ ok: true, result: result.status }, { status: 200 });
  } catch (error) {
    console.error('[clairmark] webhook Whop : traitement en échec', error);
    return NextResponse.json({ ok: false, error: 'traitement_impossible' }, { status: 500 });
  }
}
