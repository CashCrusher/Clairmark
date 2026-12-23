/**
 * Limitation de débit en mémoire pour l'inscription, la connexion et le mot de
 * passe oublié. Suffisant pour un serveur unique ; remplaçable par un stockage
 * partagé sans changer les appelants.
 */

interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();

export interface RateLimitRule {
  /** Nombre maximum de tentatives dans la fenêtre. */
  max: number;
  /** Fenêtre en millisecondes. */
  windowMs: number;
}

export type RateLimitOutcome =
  | { allowed: true; remaining: number }
  | { allowed: false; retryAfterSeconds: number };

function prune(bucket: Bucket, now: number, windowMs: number): number[] {
  return bucket.hits.filter((t) => now - t < windowMs);
}

export function checkMemoryRateLimit(scope: string, key: string, rule: RateLimitRule, now = Date.now()): RateLimitOutcome {
  const fullKey = `${scope}:${key}`;
  const bucket = buckets.get(fullKey) ?? { hits: [] };
  const hits = prune(bucket, now, rule.windowMs);
  if (hits.length >= rule.max) {
    const oldest = Math.min(...hits);
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + rule.windowMs - now) / 1000));
    buckets.set(fullKey, { hits });
    return { allowed: false, retryAfterSeconds };
  }
  hits.push(now);
  buckets.set(fullKey, { hits });
  // Nettoyage opportuniste pour borner la mémoire.
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) {
      if (prune(b, now, Math.max(rule.windowMs, 3_600_000)).length === 0) buckets.delete(k);
    }
  }
  return { allowed: true, remaining: rule.max - hits.length };
}

/** Remet les compteurs à zéro (tests). */
export function resetMemoryRateLimits(): void {
  buckets.clear();
}

export const AUTH_RATE_RULES = {
  signupIp: { max: 10, windowMs: 60 * 60_000 },
  loginIp: { max: 30, windowMs: 15 * 60_000 },
  loginAccount: { max: 8, windowMs: 15 * 60_000 },
  forgotIp: { max: 10, windowMs: 60 * 60_000 },
  forgotAccount: { max: 5, windowMs: 60 * 60_000 },
  resetIp: { max: 20, windowMs: 60 * 60_000 },
} as const satisfies Record<string, RateLimitRule>;
