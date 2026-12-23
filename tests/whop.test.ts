import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Test unitaire et HTTP local (stockage JSON isolé, aucun appel Whop réseau) :
// signature, traitement des événements, idempotence et mise à jour du plan.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-whop-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';
process.env.WHOP_WEBHOOK_SECRET = 'ws_test_secret_clairmark_0123456789';
delete process.env.WHOP_API_KEY;
delete process.env.DATABASE_URL;

import { POST } from '@/app/api/whop/webhook/route';
import { createAccount } from '@/lib/clairmark/storage/account-repo';
import { readDb } from '@/lib/clairmark/storage/json-store';
import { resolveWhopPlan, verifyWhopSignature } from '@/lib/clairmark/whop';

const SECRET = process.env.WHOP_WEBHOOK_SECRET!;
let orgId = '';
let userId = '';
let orgAgence = '';

beforeAll(async () => {
  const created = await createAccount({
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Lulu Test',
    email: 'lulu.whop@example.fr',
  });
  if (!created.ok) throw new Error('création du compte de test impossible');
  orgId = created.account.organization.id;
  userId = created.account.user.id;
  const createdAgence = await createAccount({
    id: '55555555-5555-4555-8555-555555555555',
    name: 'Agence Test',
    email: 'agence.whop@example.fr',
  });
  if (!createdAgence.ok) throw new Error('création du compte agence impossible');
  orgAgence = createdAgence.account.organization.id;
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function sign(rawBody: string, id: string, timestamp: string, secret = SECRET) {
  return crypto.createHmac('sha256', Buffer.from(secret, 'utf8')).update(`${id}.${timestamp}.${rawBody}`).digest('base64');
}

function signedRequest(event: unknown, options: { id?: string; timestamp?: number; secret?: string } = {}) {
  const rawBody = JSON.stringify(event);
  const id = options.id ?? (event as { id: string }).id;
  const timestamp = String(options.timestamp ?? Math.floor(Date.now() / 1000));
  const signature = `v1,${sign(rawBody, id, timestamp, options.secret ?? SECRET)}`;
  return new Request('http://localhost:3001/api/whop/webhook', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': timestamp,
      'webhook-signature': signature,
    },
    body: rawBody,
  });
}

function paymentEvent(id: string, data: Record<string, unknown> = {}) {
  return {
    id,
    type: 'payment.succeeded',
    api_version: 'v1',
    timestamp: new Date().toISOString(),
    account_id: 'biz_XuvRkzihtXfJw1',
    data: {
      id: 'pay_test_1',
      status: 'succeeded',
      membership_id: 'mem_test_pro',
      variant_id: 'plan_DTLRyqnijgR9h',
      customer_email: 'lulu.whop@example.fr',
      metadata: { produit: 'clairmark', offre: 'pro' },
      ...data,
    },
  };
}

describe('Signature Whop (Standard Webhooks)', () => {
  it('accepte une signature HMAC-SHA256 correcte et rejette une signature fausse', () => {
    const rawBody = JSON.stringify(paymentEvent('msg_sig'));
    const id = 'msg_sig';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const valid = `v1,${sign(rawBody, id, timestamp)}`;
    expect(verifyWhopSignature({ rawBody, headers: { id, timestamp, signature: valid }, secret: SECRET }).ok).toBe(true);
    const bad = verifyWhopSignature({
      rawBody,
      headers: { id, timestamp, signature: `v1,${sign(rawBody, id, timestamp, 'ws_mauvais_secret')}` },
      secret: SECRET,
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe('signature_invalide');
  });

  it('rejette un corps modifié, un horodatage périmé et des en-têtes absents', () => {
    const rawBody = JSON.stringify(paymentEvent('msg_alt'));
    const id = 'msg_alt';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = `v1,${sign(rawBody, id, timestamp)}`;
    expect(verifyWhopSignature({ rawBody: rawBody + ' ', headers: { id, timestamp, signature }, secret: SECRET }).ok).toBe(false);
    expect(
      verifyWhopSignature({
        rawBody,
        headers: { id, timestamp, signature },
        secret: SECRET,
        nowMs: Date.now() + 10 * 60 * 1000,
      }).ok,
    ).toBe(false);
    expect(verifyWhopSignature({ rawBody, headers: { id, timestamp, signature: null }, secret: SECRET }).ok).toBe(false);
  });

  it('rejette un secret sans le préfixe fourni (clé différente)', () => {
    const rawBody = '{}';
    const id = 'msg_x';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = `v1,${sign(rawBody, id, timestamp, 'ws_secret_complet')}`;
    const res = verifyWhopSignature({ rawBody, headers: { id, timestamp, signature }, secret: 'secret_complet' });
    expect(res.ok).toBe(false);
  });
});

describe('Webhook /api/whop/webhook', () => {
  it('accepte un payment.succeeded signé et active l’offre Pro depuis la metadata', async () => {
    const res = await POST(signedRequest(paymentEvent('msg_pro_1')));
    expect(res.status).toBe(200);
    expect((await res.json()).result).toBe('traite');
    const db = await readDb();
    const sub = db.subscriptions.find((s) => s.organizationId === orgId)!;
    expect(sub).toBeTruthy();
    expect(sub.provider).toBe('whop');
    expect(sub.plan).toBe('pro');
    expect(sub.status).toBe('active');
    expect(sub.externalSubscriptionId).toBe('mem_test_pro');
    expect(sub.organizationId).toBe(orgId);
    expect(db.organizations.find((o) => o.id === orgId)?.plan).toBe('pro');
    // Journalisation de l'événement reçu.
    expect(db.adminLog.some((l) => l.id === 'whl_msg_pro_1' && l.action === 'whop.webhook')).toBe(true);
  });

  it('rejette une signature fausse sans toucher la base', async () => {
    const res = await POST(signedRequest(paymentEvent('msg_faux', { membership_id: 'mem_faux' }), { secret: 'ws_mauvais' }));
    expect(res.status).toBe(401);
    const db = await readDb();
    expect(db.subscriptions.some((s) => s.externalSubscriptionId === 'mem_faux')).toBe(false);
    expect(db.adminLog.some((l) => l.id === 'whl_msg_faux')).toBe(false);
  });

  it('est idempotent : rejouer le même événement ne crée pas de doublon et ne prolonge pas deux fois', async () => {
    const before = await readDb();
    const subBefore = before.subscriptions.find((s) => s.organizationId === orgId)!;
    const res = await POST(signedRequest(paymentEvent('msg_pro_1')));
    expect(res.status).toBe(200);
    expect((await res.json()).result).toBe('doublon');
    const after = await readDb();
    expect(after.subscriptions.filter((s) => s.organizationId === orgId).length).toBe(1);
    const subAfter = after.subscriptions.find((s) => s.organizationId === orgId)!;
    expect(subAfter.currentPeriodEnd).toBe(subBefore.currentPeriodEnd);
    expect(subAfter.updatedAt).toBe(subBefore.updatedAt);
    expect(after.adminLog.filter((l) => l.id === 'whl_msg_pro_1').length).toBe(1);
  });

  it('déduit l’offre du plan_id quand la metadata est absente : plan Agence, quota 10 sites', async () => {
    const event = {
      id: 'msg_agence_1',
      type: 'membership.activated',
      data: {
        id: 'mem_test_agence',
        status: 'active',
        plan_id: 'plan_hEopiKex9ZFSR',
        user: { id: 'user_whop_1', email: 'agence.whop@example.fr', username: 'agence' },
        metadata: {},
        renewal_period_end: '2027-01-23T12:00:00.000Z',
      },
    };
    const res = await POST(signedRequest(event));
    expect(res.status).toBe(200);
    expect((await res.json()).result).toBe('traite');
    const db = await readDb();
    const sub = db.subscriptions.find((s) => s.externalSubscriptionId === 'mem_test_agence')!;
    expect(sub.plan).toBe('agence');
    expect(sub.status).toBe('active');
    expect(sub.currentPeriodEnd).toBe('2027-01-23T12:00:00.000Z');
    expect(sub.externalCustomerId).toBe('user_whop_1');
    expect(db.organizations.find((o) => o.id === orgAgence)?.plan).toBe('agence');
    expect(db.organizations.find((o) => o.ownerUserId === userId)?.plan).toBe('pro');
  });

  it('utilise uniquement les plans du business Clairmark : les anciens identifiants FastPoint ne donnent aucun plan', () => {
    expect(resolveWhopPlan({ metadata: {}, variantId: 'plan_DTLRyqnijgR9h' })).toBe('pro');
    expect(resolveWhopPlan({ metadata: {}, variantId: 'plan_hEopiKex9ZFSR' })).toBe('agence');
    expect(resolveWhopPlan({ metadata: {}, variantId: 'plan_rcqY8eZYFyEOZ' })).toBeNull();
    expect(resolveWhopPlan({ metadata: {}, variantId: 'plan_hf2qKnH2QwM1v' })).toBeNull();
  });

  it('membership.deactivated repasse le compte en offre gratuite et l’abonnement en canceled', async () => {
    const event = {
      id: 'msg_desactive_1',
      type: 'membership.deactivated',
      data: {
        id: 'mem_test_agence',
        status: 'canceled',
        plan_id: 'plan_hEopiKex9ZFSR',
        metadata: {},
      },
    };
    const res = await POST(signedRequest(event));
    expect(res.status).toBe(200);
    expect((await res.json()).result).toBe('traite');
    const db = await readDb();
    const sub = db.subscriptions.find((s) => s.externalSubscriptionId === 'mem_test_agence')!;
    expect(sub.status).toBe('canceled');
    expect(db.organizations.find((o) => o.id === orgAgence)?.plan).toBe('gratuit');
    expect(db.organizations.find((o) => o.id === orgId)?.plan).toBe('pro');
  });

  it('membership.updated canceled révoque aussi l’accès', async () => {
    const event = {
      id: 'msg_update_1',
      type: 'membership.updated',
      data: {
        id: 'mem_test_pro',
        status: 'expired',
        plan_id: 'plan_DTLRyqnijgR9h',
        metadata: {},
      },
    };
    const res = await POST(signedRequest(event));
    expect(res.status).toBe(200);
    const db = await readDb();
    expect(db.organizations.find((o) => o.id === orgId)?.plan).toBe('gratuit');
    expect(db.subscriptions.find((s) => s.externalSubscriptionId === 'mem_test_pro')?.status).toBe('canceled');
  });

  it('mappe un compte inconnu sans planter et journalise l’événement', async () => {
    const event = paymentEvent('msg_inconnu', { membership_id: 'mem_inconnu', customer_email: 'personne@example.fr' });
    const res = await POST(signedRequest(event));
    expect(res.status).toBe(200);
    expect((await res.json()).result).toBe('compte_inconnu');
    const db = await readDb();
    expect(db.subscriptions.some((s) => s.externalSubscriptionId === 'mem_inconnu')).toBe(false);
    expect(db.adminLog.some((l) => l.id === 'whl_msg_inconnu' && l.action === 'whop.webhook.compte_inconnu')).toBe(true);
  });
});
