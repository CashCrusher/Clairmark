/**
 * Configuration centrale. Toutes les intégrations externes sont désactivées
 * proprement quand leur variable d'environnement est vide (aucun compte requis).
 * À n'appeler que côté serveur.
 */

export interface FeatureFlags {
  /** Auth + base + stockage des captures via Supabase. */
  supabase: boolean;
  /** Paiement et abonnements via Whop (webhook signé + API serveur). */
  whop: boolean;
  /** E-mails transactionnels (rapport prêt, badge à actualiser…). */
  email: boolean;
  /** Captures d'écran Playwright (facultatif). */
  screenshots: boolean;
}

export interface AppEnv {
  appUrl: string;
  dataDir: string;
  /** Supabase (auth, stockage). La clé secrète ne doit jamais atteindre le navigateur. */
  supabaseUrl: string;
  supabasePublishableKey: string;
  supabaseSecretKey: string;
  /** Connexion Postgres Supabase (pooler transaction port 6543). */
  databaseUrl: string;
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
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return {
    appUrl: (process.env.CLAIRMARK_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001').replace(/\/+$/, ''),
    dataDir: process.env.CLAIRMARK_DATA_DIR || './data',
    supabaseUrl,
    supabasePublishableKey,
    supabaseSecretKey,
    databaseUrl: process.env.DATABASE_URL || '',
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
    // Étape 16 : au moins 8 pages (accueil compris), plafond 10 ; la valeur d'env ne peut pas redescendre sous 8.
    maxPages: Math.min(10, Math.max(8, num(process.env.CLAIRMARK_MAX_PAGES, 8))),
    flags: {
      supabase: filled(supabaseUrl) && filled(supabasePublishableKey) && filled(supabaseSecretKey),
      whop: filled(process.env.WHOP_WEBHOOK_SECRET) && filled(process.env.WHOP_API_KEY),
      email: filled(process.env.RESEND_API_KEY),
      screenshots: process.env.CLAIRMARK_SCREENSHOTS === '1',
    },
  };
}
