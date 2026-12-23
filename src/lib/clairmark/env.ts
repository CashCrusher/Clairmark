/**
 * Configuration centrale. Toutes les intégrations externes sont désactivées
 * proprement quand leur variable d'environnement est vide (aucun compte requis).
 * À n'appeler que côté serveur.
 */

export interface FeatureFlags {
  /** Auth + base + stockage des captures via Supabase. */
  supabase: boolean;
  /** Abonnements et déblocage du rapport complet via Stripe. */
  stripe: boolean;
  /** E-mails transactionnels (rapport prêt, badge à actualiser…). */
  email: boolean;
  /** Captures d'écran Playwright (facultatif). */
  screenshots: boolean;
}

export interface AppEnv {
  appUrl: string;
  dataDir: string;
  /** Secret de signature des sessions (vide en développement : repli SHA-256). */
  sessionSecret: string;
  /** Nombre maximal d'audits exécutés en même temps (défaut 1 sur petite instance). */
  auditConcurrency: number;
  /** E-mails (séparés par des virgules) qui deviennent admin à la création du compte. */
  adminEmails: string[];
  rateLimit: {
    ipPerHour: number;
    domainCooldownMinutes: number;
    trustProxy: boolean;
  };
  maxPages: number;
  flags: FeatureFlags;
}

function num(value: string | undefined, fallback: number, allowZero = false): number {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  if (n > 0) return n;
  return allowZero && n === 0 ? 0 : fallback;
}

function filled(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

export function getEnv(): AppEnv {
  return {
    appUrl: (process.env.CLAIRMARK_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001').replace(/\/+$/, ''),
    dataDir: process.env.CLAIRMARK_DATA_DIR || './data',
    sessionSecret: process.env.CLAIRMARK_SESSION_SECRET || '',
    auditConcurrency: Math.max(1, Math.min(4, Math.trunc(num(process.env.CLAIRMARK_AUDIT_CONCURRENCY, 1)))),
    adminEmails: (process.env.CLAIRMARK_ADMIN_EMAIL || '')
      .split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
    rateLimit: {
      ipPerHour: num(process.env.CLAIRMARK_RATE_LIMIT_IP_PER_HOUR, 5),
      domainCooldownMinutes: num(process.env.CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN, 30, true),
      trustProxy: process.env.CLAIRMARK_TRUST_PROXY === '1',
    },
    maxPages: Math.min(10, num(process.env.CLAIRMARK_MAX_PAGES, 4)),
    flags: {
      supabase: filled(process.env.NEXT_PUBLIC_SUPABASE_URL) && filled(process.env.SUPABASE_SERVICE_ROLE_KEY),
      stripe: filled(process.env.STRIPE_SECRET_KEY),
      email: filled(process.env.RESEND_API_KEY),
      screenshots: process.env.CLAIRMARK_SCREENSHOTS === '1',
    },
  };
}
