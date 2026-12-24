import type { Organization, Subscription } from './domain';
import crypto from 'node:crypto';
import { newId, readDb, updateDb } from './storage/json-store';
import {
  interpretWhopEvent,
  resolveWhopPlan,
  type InterpretedWhopEvent,
  type WhopPlan,
  type WhopSubscriptionStatus,
} from './whop';

/**
 * Traitement serveur des événements Whop : mise à jour de `subscriptions` et
 * du plan de l'organisation, avec idempotence et journalisation dans `admin_log`.
 * Aucune donnée bancaire n'est stockée (ni carte, ni montant).
 */

export type WhopProcessResult =
  | { status: 'traite'; eventId: string; type: string; plan: WhopPlan; organizationId: string; subscriptionId: string }
  | { status: 'doublon'; eventId: string }
  | { status: 'ignore'; eventId: string; type: string }
  | { status: 'plan_inconnu'; eventId: string; type: string }
  | { status: 'compte_inconnu'; eventId: string; type: string };

function nowIso(): string {
  return new Date().toISOString();
}

function findOrganizationIdForEvent(
  db: Awaited<ReturnType<typeof readDb>>,
  info: InterpretedWhopEvent,
): string | null {
  // 1. Abonnement Whop déjà rattaché à cet identifiant d'abonnement.
  if (info.membershipId) {
    const byMembership = db.subscriptions.find(
      (s) => s.provider === 'whop' && s.externalSubscriptionId === info.membershipId,
    );
    if (byMembership && db.organizations.some((o) => o.id === byMembership.organizationId)) {
      return byMembership.organizationId;
    }
  }
  // 2. Compte Clairmark dont l'e-mail correspond à l'acheteur.
  if (info.email) {
    const user = db.users.find((u) => u.email.toLowerCase() === info.email!.toLowerCase());
    if (user) {
      const org = db.organizations.find((o) => o.ownerUserId === user.id);
      if (org) return org.id;
    }
  }
  return null;
}

function applyEventToDb(
  db: Awaited<ReturnType<typeof readDb>>,
  info: InterpretedWhopEvent,
  organizationId: string,
  timestamp: string,
): Subscription {
  // Un abonnement Whop = une ligne (clé : identifiant de membership Whop).
  // Sans identifiant (événement de paiement incomplet), on reprend la dernière
  // ligne Whop de l'organisation.
  let subscription = info.membershipId
    ? db.subscriptions.find((s) => s.provider === 'whop' && s.externalSubscriptionId === info.membershipId)
    : undefined;

  if (!subscription && !info.membershipId) {
    const candidates = db.subscriptions
      .filter((s) => s.organizationId === organizationId && s.provider === 'whop')
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    subscription = candidates[0];
  }

  const plan: WhopPlan = info.plan!;

  if (!subscription) {
    subscription = {
      id: newId('sub'),
      organizationId,
      provider: 'whop',
      plan,
      status: info.status,
      externalCustomerId: info.whopUserId,
      externalSubscriptionId: info.membershipId,
      currentPeriodEnd: info.periodEnd,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    db.subscriptions.push(subscription);
  } else {
    subscription.organizationId = organizationId;
    subscription.provider = 'whop';
    subscription.plan = plan;
    subscription.status = info.status;
    if (info.whopUserId) subscription.externalCustomerId = info.whopUserId;
    if (info.membershipId) subscription.externalSubscriptionId = info.membershipId;
    if (info.periodEnd) subscription.currentPeriodEnd = info.periodEnd;
    subscription.updatedAt = timestamp;
  }

  const organization = db.organizations.find((o) => o.id === organizationId);
  if (organization) {
    // Le plan de l'organisation reflète l'abonnement Whop actif le plus récent.
    const granted = db.subscriptions
      .filter(
        (s) =>
          s.organizationId === organizationId &&
          s.provider === 'whop' &&
          (s.status === 'active' || s.status === 'trialing' || s.status === 'past_due'),
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    const top = granted[0]?.plan;
    const nextPlan: Organization['plan'] = top === 'agence' ? 'agence' : top === 'pro' ? 'pro' : 'gratuit';
    organization.plan = nextPlan;
    organization.updatedAt = timestamp;
    // Clé widget : présente pour les offres payantes, retirée pour le gratuit.
    for (const site of db.sites.filter((s) => s.organizationId === organizationId)) {
      if (nextPlan === 'gratuit') site.widgetKey = null;
      else if (!site.widgetKey) {
        // Génération locale unique (même logique que account-repo).
        let key = '';
        do {
          key = `st_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
        } while (db.sites.some((s) => s.widgetKey === key));
        site.widgetKey = key;
      }
      site.updatedAt = timestamp;
    }
  }
  return subscription;
}

/**
 * Applique un événement Whop. Idempotent : l'identifiant d'événement est
 * journalisé dans `admin_log` (id `whl_<eventId>`) dans la même transaction
 * que la mise à jour de l'abonnement ; un rejeu est ignoré sans double effet.
 */
export async function processWhopEvent(event: unknown, headerEventId?: string | null): Promise<WhopProcessResult> {
  const info = interpretWhopEvent(event, headerEventId);
  const timestamp = nowIso();

  return updateDb((db) => {
    if (!info.eventId) {
      // Sans identifiant, pas d'idempotence possible : on refuse côté route.
      return { status: 'ignore', eventId: '', type: info.type } as WhopProcessResult;
    }
    const logId = `whl_${info.eventId}`;
    if (db.adminLog.some((entry) => entry.id === logId)) {
      return { status: 'doublon', eventId: info.eventId } as WhopProcessResult;
    }

    const log = (action: string, targetType: string, targetId: string | null, result: string, organizationId?: string) => {
      db.adminLog.push({
        id: logId,
        adminEmail: null,
        action,
        targetType,
        targetId,
        details: {
          evenement: info.type,
          eventId: info.eventId,
          offre: info.plan,
          statut: info.status,
          abonnementWhop: info.membershipId,
          organisationId: organizationId ?? null,
          resultat: result,
        },
        createdAt: timestamp,
      });
    };

    if (!info.handled) {
      log('whop.webhook.ignore', 'webhook', info.type || null, 'ignore');
      return { status: 'ignore', eventId: info.eventId, type: info.type } as WhopProcessResult;
    }

    if (!info.plan) {
      console.warn('[clairmark] webhook Whop sans offre identifiable', info.eventId, info.type);
      log('whop.webhook.plan_inconnu', 'webhook', info.membershipId, 'plan_inconnu');
      return { status: 'plan_inconnu', eventId: info.eventId, type: info.type } as WhopProcessResult;
    }

    const organizationId = findOrganizationIdForEvent(db, info);
    if (!organizationId) {
      console.warn('[clairmark] webhook Whop sans compte Clairmark correspondant', info.eventId, info.type, info.membershipId);
      log('whop.webhook.compte_inconnu', 'webhook', info.membershipId, 'compte_inconnu');
      return { status: 'compte_inconnu', eventId: info.eventId, type: info.type } as WhopProcessResult;
    }

    const subscription = applyEventToDb(db, info, organizationId, timestamp);
    log('whop.webhook', 'subscription', subscription.id, 'traite', organizationId);
    return {
      status: 'traite',
      eventId: info.eventId,
      type: info.type,
      plan: info.plan,
      organizationId,
      subscriptionId: subscription.id,
    } as WhopProcessResult;
  });
}

function mapWhopMembershipStatus(raw: unknown): { status: WhopSubscriptionStatus; grantsAccess: boolean } {
  const value = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (value === 'active' || value === 'completed') return { status: 'active', grantsAccess: true };
  if (value === 'trialing') return { status: 'trialing', grantsAccess: true };
  if (value === 'past_due') return { status: 'past_due', grantsAccess: true };
  if (value === 'canceled' || value === 'expired') return { status: 'canceled', grantsAccess: false };
  return { status: 'inactive', grantsAccess: false };
}

/**
 * Relit l'abonnement Whop côté serveur (statut, offre, fin de période) quand
 * WHOP_API_KEY est configurée et que l'organisation a déjà un abonnement Whop.
 * Sert à rafraîchir /app?paiement=whop sans attendre un éventuel webhook.
 * Ne crée jamais d'abonnement : le rattachement initial passe par le webhook.
 */
export async function refreshWhopSubscriptionForOrg(orgId: string): Promise<boolean> {
  const apiKey = (process.env.WHOP_API_KEY ?? '').trim();
  if (!apiKey) return false;
  const db = await readDb();
  const current = db.subscriptions.find(
    (s) => s.organizationId === orgId && s.provider === 'whop' && Boolean(s.externalSubscriptionId),
  );
  if (!current?.externalSubscriptionId) return false;

  try {
    const response = await fetch(
      `https://api.whop.com/api/v1/memberships/${encodeURIComponent(current.externalSubscriptionId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!response.ok) {
      console.warn('[clairmark] relecture Whop impossible', response.status);
      return false;
    }
    const membership = (await response.json()) as Record<string, unknown>;
    const metadata =
      membership.metadata && typeof membership.metadata === 'object'
        ? (membership.metadata as Record<string, unknown>)
        : null;
    const plan = resolveWhopPlan({
      metadata,
      variantId:
        (typeof membership.variant_id === 'string' && membership.variant_id) ||
        (typeof membership.plan_id === 'string' && membership.plan_id) ||
        null,
    });
    const mapped = mapWhopMembershipStatus(membership.status);
    const periodEndRaw = membership.current_period_end ?? membership.renewal_period_end ?? membership.expires_at;
    const periodEnd =
      typeof periodEndRaw === 'string' && !Number.isNaN(Date.parse(periodEndRaw))
        ? new Date(periodEndRaw).toISOString()
        : current.currentPeriodEnd;
    const timestamp = nowIso();

    await updateDb((tx) => {
      const subscription = tx.subscriptions.find((s) => s.id === current.id);
      if (!subscription) return;
      if (plan) subscription.plan = plan;
      subscription.status = mapped.status;
      subscription.currentPeriodEnd = periodEnd;
      subscription.updatedAt = timestamp;
      const org = tx.organizations.find((o) => o.id === orgId);
      if (org) {
        const activePlan = plan ?? (subscription.plan === 'agence' ? 'agence' : subscription.plan === 'pro' ? 'pro' : null);
        const nextPlan: Organization['plan'] = mapped.grantsAccess && activePlan ? activePlan : 'gratuit';
        org.plan = nextPlan;
        org.updatedAt = timestamp;
        for (const site of tx.sites.filter((s) => s.organizationId === orgId)) {
          if (nextPlan === 'gratuit') site.widgetKey = null;
          else if (!site.widgetKey) {
            let key = '';
            do {
              key = `st_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
            } while (tx.sites.some((s) => s.widgetKey === key));
            site.widgetKey = key;
          }
          site.updatedAt = timestamp;
        }
      }
    });
    return true;
  } catch (error) {
    console.warn('[clairmark] relecture Whop en échec', error instanceof Error ? error.message : 'erreur');
    return false;
  }
}

