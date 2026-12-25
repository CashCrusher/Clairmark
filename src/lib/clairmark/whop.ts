import crypto from 'node:crypto';

/**
 * Intégration Whop (paiement des offres Pro et Agence).
 * - liens de checkout et identifiants de plans réels du business Clairmark ;
 * - vérification de la signature des webhooks (Standard Webhooks, HMAC-SHA256) ;
 * - lecture des événements d'abonnement (paiement, activation, désactivation).
 */

export type WhopPlan = 'pro' | 'agence';

export const WHOP_COMPANY_ID = 'biz_XuvRkzihtXfJw1';
export const WHOP_PRODUCT_ID = 'prod_Lqo4SfAK0OqQU';

export const WHOP_PLAN_IDS: Record<string, WhopPlan> = {
  plan_DTLRyqnijgR9h: 'pro',
  plan_hEopiKex9ZFSR: 'agence',
};

export const WHOP_CHECKOUT_URLS: Record<WhopPlan, string> = {
  pro: 'https://whop.com/checkout/ch_NwJckEzRXIAu11K/',
  agence: 'https://whop.com/checkout/ch_Lejy1QOyPEkSf3x/',
};

/** Espace membre Whop : gestion et résiliation de l'abonnement en cours. */
export const WHOP_HUB_URL = 'https://whop.com/hub/';

export const WHOP_PAYMENT_MENTION = 'Paiement sécurisé par Whop, résiliable, sans engagement.';

/** Mention obligatoire à côté des prix : ils sont affichés hors taxes. */
export const WHOP_TAX_MENTION = 'HT, TVA ajoutée au paiement';
export const WHOP_TAX_NOTE = 'Prix hors taxes, TVA ajoutée par Whop au paiement.';

export const WHOP_HANDLED_EVENTS = [
  'payment.succeeded',
  'membership.activated',
  'membership.deactivated',
  'membership.updated',
] as const;

export type WhopHandledEvent = (typeof WHOP_HANDLED_EVENTS)[number];

type Rec = Record<string, unknown>;

function rec(value: unknown): Rec | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Rec) : null;
}

function text(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }
  if (typeof value === 'number') return String(value);
  return null;
}

function isoOrNull(value: unknown): string | null {
  const s = text(value);
  if (!s) return null;
  const time = Date.parse(s);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export interface WhopWebhookHeaders {
  id: string | null;
  timestamp: string | null;
  signature: string | null;
}

export type WhopSignatureResult =
  | { ok: true }
  | { ok: false; reason: 'secret_absent' | 'entetes_manquants' | 'horodatage_invalide' | 'horodatage_expire' | 'signature_invalide' };

/**
 * Vérifie la signature Whop : HMAC-SHA256 de `{webhook-id}.{webhook-timestamp}.{raw body}`
 * avec la clé UTF-8 du secret `ws_...` tel quel (préfixe inclus, jamais décodé).
 * L'en-tête `webhook-signature` contient `v1,<base64>` (parfois plusieurs valeurs séparées par un espace).
 */
export function verifyWhopSignature(params: {
  rawBody: string;
  headers: WhopWebhookHeaders;
  secret: string | null | undefined;
  nowMs?: number;
  toleranceSeconds?: number;
}): WhopSignatureResult {
  const secret = (params.secret ?? '').trim();
  if (!secret) return { ok: false, reason: 'secret_absent' };
  const { id, timestamp, signature } = params.headers;
  if (!id || !timestamp || !signature) return { ok: false, reason: 'entetes_manquants' };

  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || ts <= 0) return { ok: false, reason: 'horodatage_invalide' };
  const tolerance = params.toleranceSeconds ?? 300;
  const nowSeconds = (params.nowMs ?? Date.now()) / 1000;
  if (Math.abs(nowSeconds - ts) > tolerance) return { ok: false, reason: 'horodatage_expire' };

  const expected = crypto
    .createHmac('sha256', Buffer.from(secret, 'utf8'))
    .update(`${id}.${timestamp}.${params.rawBody}`, 'utf8')
    .digest();

  for (const candidate of signature.split(' ')) {
    const comma = candidate.indexOf(',');
    if (comma <= 0) continue;
    const version = candidate.slice(0, comma).trim();
    const value = candidate.slice(comma + 1).trim();
    if (version !== 'v1' || !value) continue;
    let provided: Buffer;
    try {
      provided = Buffer.from(value, 'base64');
    } catch {
      continue;
    }
    if (provided.length === expected.length && crypto.timingSafeEqual(provided, expected)) {
      return { ok: true };
    }
  }
  return { ok: false, reason: 'signature_invalide' };
}

/** Déduit l'offre depuis la metadata du checkout, sinon depuis l'identifiant de plan. */
export function resolveWhopPlan(input: { metadata?: Rec | null; variantId?: string | null }): WhopPlan | null {
  const offre = text(input.metadata?.offre)?.toLowerCase();
  if (offre === 'pro' || offre === 'agence') return offre;
  const variantId = text(input.variantId);
  if (variantId && WHOP_PLAN_IDS[variantId]) return WHOP_PLAN_IDS[variantId];
  return null;
}

export type WhopSubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'inactive';

export interface InterpretedWhopEvent {
  eventId: string;
  type: string;
  handled: boolean;
  email: string | null;
  whopUserId: string | null;
  membershipId: string | null;
  plan: WhopPlan | null;
  status: WhopSubscriptionStatus;
  grantsAccess: boolean;
  periodEnd: string | null;
}

/**
 * Lit un événement Whop (enveloppe `{ id, type, data }`) et en extrait ce qui
 * concerne l'abonnement Clairmark. Ne modifie rien : la persistance est faite
 * par processWhopEvent, sous verrou et avec idempotence.
 */
export function interpretWhopEvent(event: unknown, headerEventId?: string | null): InterpretedWhopEvent {
  const env = rec(event) ?? {};
  const data = rec(env.data) ?? {};
  const membership = rec(data.membership) ?? {};
  const planObj = rec(data.plan) ?? rec(membership.plan) ?? {};
  const user = rec(data.user) ?? rec(membership.user) ?? {};
  const customer = rec(data.customer) ?? {};
  const member = rec(data.member) ?? {};
  const membershipUser = rec(membership.user);

  const eventId = text(env.id) ?? text(headerEventId) ?? '';
  const type = text(env.type) ?? '';
  const handled = (WHOP_HANDLED_EVENTS as readonly string[]).includes(type);

  const email = (
    text(data.customer_email) ??
    text(data.email) ??
    text(user.email) ??
    text(customer.email) ??
    text(member.email) ??
    text(membership.customer_email) ??
    text(membership.email) ??
    null
  )?.toLowerCase() ?? null;

  const membershipId =
    type.startsWith('membership.')
      ? text(data.id)
      : (text(data.membership_id) ?? text(membership.id) ?? (typeof data.membership === 'string' ? text(data.membership) : null) ?? text(data.id));

  const whopUserId = text(data.user_id) ?? text(user.id) ?? text(membership.user_id) ?? text(membershipUser?.id) ?? null;

  const metadata = rec(data.metadata) ?? rec(membership.metadata) ?? rec(planObj.metadata) ?? null;
  const variantId = text(data.variant_id) ?? text(data.plan_id) ?? text(planObj.id) ?? text(membership.variant_id) ?? null;
  const plan = handled ? resolveWhopPlan({ metadata, variantId }) : null;

  const periodEnd =
    isoOrNull(data.renewal_period_end) ??
    isoOrNull(data.current_period_end) ??
    isoOrNull(membership.renewal_period_end) ??
    isoOrNull(membership.current_period_end) ??
    isoOrNull(data.expires_at) ??
    isoOrNull(data.cancels_at) ??
    isoOrNull(membership.expires_at) ??
    isoOrNull(membership.cancels_at) ??
    null;

  let status: WhopSubscriptionStatus = 'inactive';
  let grantsAccess = false;

  if (type === 'payment.succeeded') {
    status = 'active';
    grantsAccess = true;
  } else if (type === 'membership.activated') {
    const raw = text(data.status)?.toLowerCase();
    status = raw === 'trialing' ? 'trialing' : 'active';
    grantsAccess = true;
  } else if (type === 'membership.deactivated') {
    status = 'canceled';
    grantsAccess = false;
  } else if (type === 'membership.updated') {
    const raw = text(data.status)?.toLowerCase() ?? 'active';
    if (raw === 'trialing') {
      status = 'trialing';
      grantsAccess = true;
    } else if (raw === 'past_due') {
      status = 'past_due';
      grantsAccess = true;
    } else if (raw === 'active' || raw === 'completed') {
      status = 'active';
      grantsAccess = true;
    } else if (raw === 'canceled' || raw === 'expired') {
      status = 'canceled';
      grantsAccess = false;
    } else {
      status = 'inactive';
      grantsAccess = false;
    }
  }

  return {
    eventId,
    type,
    handled,
    email,
    whopUserId,
    membershipId,
    plan,
    status,
    grantsAccess,
    periodEnd,
  };
}
