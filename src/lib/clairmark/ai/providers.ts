/**
 * Fournisseurs gratuits du routeur IA Clairmark.
 * Inspiration : https://github.com/tashfeenahmed/freellmapi (MIT) — pool de fournisseurs
 * et bascule automatique, sans le serveur Express complet.
 * Aucune clé n'est écrite ici : lecture exclusive de process.env.
 */

export type ProviderId =
  | 'google'
  | 'groq'
  | 'cerebras'
  | 'mistral'
  | 'openrouter'
  | 'cloudflare'
  | 'cohere'
  | 'huggingface'
  | 'pollinations';

export interface ProviderConfig {
  id: ProviderId;
  label: string;
  /** Fournisseur sans clé (actif par défaut, désactivable par variable d'env). */
  noKey: boolean;
  /** Variables d'environnement dont la présence active le fournisseur (toutes requises). */
  envKeys: string[];
  /** Modèles par défaut et variable d'env de surcharge. */
  defaultModel: string;
  modelEnv: string;
  /** Limites gratuites prudentes (requêtes/minute et /jour). */
  limits: { rpm: number; rpd: number };
  priority: number;
  /** Délais par appel (ms) : appels courts (lecture, plan) et appels longs (synthèse). */
  timeouts?: { short: number; long: number };
}

export interface ResolvedProvider {
  config: ProviderConfig;
  endpoint: string;
  model: string;
  headers: Record<string, string>;
  /** Modèle à raisonnement : réponse plus lente, budget de tokens plus large, effort réduit. */
  reasoning?: boolean;
  /** Paramètres ajoutés au corps de la requête (ex. effort de raisonnement OpenRouter). */
  extraBody?: Record<string, unknown>;
  /** Délais adaptés au fournisseur et au modèle. */
  timeouts: { short: number; long: number };
}

/** Modèles openrouter gratuits retirés du catalogue : on bascule sur le modèle par défaut actuel. */
const RETIRED_OPENROUTER_MODELS = new Set([
  'meta-llama/llama-3.3-70b-instruct:free',
  'qwen/qwen3-next-80b-a3b-instruct:free',
  'mistralai/mistral-small-3.2-24b-instruct:free',
  'deepseek/deepseek-chat-v3.1:free',
  'qwen/qwen-2.5-72b-instruct:free',
  'google/gemini-2.0-flash-exp:free',
  'meta-llama/llama-4-maverick:free',
  'meta-llama/llama-4-scout:free',
]);

/** Modèles à raisonnement connus pour respecter response_format (sortie JSON fiable). */
const STRUCTURED_REASONING_MODELS = new Set([
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'z-ai/glm-5.3:free',
  'openrouter/free',
]);

/** Vrai si le modèle passe une partie de son budget en réflexion avant de répondre. */
export function isReasoningModel(model: string): boolean {
  const m = model.toLowerCase();
  return /(nemotron|reasoning|reasoner|deepseek-r1|qwq|thinking|minimax|glm-|gemma-4|intellect|flint|particle-1|lfm-|(^|[\/-])o[134]([-.]|$))/.test(m);
}

const APP_REFERER = 'https://clairmark-beta.vercel.app';

export const DEFAULT_PROVIDER_TIMEOUTS = { short: 12_000, long: 25_000 };

function envValue(env: NodeJS.ProcessEnv, ...names: string[]): string {
  for (const name of names) {
    const value = env[name]?.trim();
    if (value) return value;
  }
  return '';
}

export const PROVIDERS: ProviderConfig[] = [
  {
    id: 'google',
    label: 'Google AI Studio (Gemini)',
    noKey: false,
    envKeys: ['GOOGLE_AI_STUDIO_API_KEY'],
    defaultModel: 'gemini-3.5-flash-lite',
    modelEnv: 'GOOGLE_AI_MODEL',
    limits: { rpm: 10, rpd: 200 },
    priority: 10,
    timeouts: { short: 8_000, long: 25_000 },
  },
  {
    id: 'groq',
    label: 'Groq',
    noKey: false,
    envKeys: ['GROQ_API_KEY'],
    defaultModel: 'llama-3.3-70b-versatile',
    modelEnv: 'GROQ_MODEL',
    limits: { rpm: 20, rpd: 500 },
    priority: 20,
  },
  {
    id: 'cerebras',
    label: 'Cerebras',
    noKey: false,
    envKeys: ['CEREBRAS_API_KEY'],
    defaultModel: 'llama-3.3-70b',
    modelEnv: 'CEREBRAS_MODEL',
    limits: { rpm: 20, rpd: 500 },
    priority: 30,
  },
  {
    id: 'mistral',
    label: 'Mistral',
    noKey: false,
    envKeys: ['MISTRAL_API_KEY'],
    defaultModel: 'mistral-small-latest',
    modelEnv: 'MISTRAL_MODEL',
    limits: { rpm: 10, rpd: 200 },
    priority: 40,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    noKey: false,
    envKeys: ['OPENROUTER_API_KEY'],
    // Modèle gratuit actuel qui accepte response_format (JSON). Surcharge : OPENROUTER_MODEL.
    defaultModel: 'google/gemma-4-31b-it:free',
    modelEnv: 'OPENROUTER_MODEL',
    limits: { rpm: 10, rpd: 100 },
    priority: 50,
  },
  {
    id: 'cloudflare',
    label: 'Cloudflare Workers AI',
    noKey: false,
    envKeys: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
    defaultModel: '@cf/meta/llama-3.1-8b-instruct',
    modelEnv: 'CLOUDFLARE_AI_MODEL',
    limits: { rpm: 20, rpd: 300 },
    priority: 60,
  },
  {
    id: 'cohere',
    label: 'Cohere',
    noKey: false,
    envKeys: ['COHERE_API_KEY'],
    defaultModel: 'command-r7b-12-2024',
    modelEnv: 'COHERE_MODEL',
    limits: { rpm: 10, rpd: 100 },
    priority: 70,
  },
  {
    id: 'huggingface',
    label: 'HuggingFace',
    noKey: false,
    envKeys: ['HUGGINGFACE_API_KEY'],
    defaultModel: 'Qwen/Qwen2.5-7B-Instruct',
    modelEnv: 'HUGGINGFACE_MODEL',
    limits: { rpm: 10, rpd: 100 },
    priority: 80,
  },
  {
    id: 'pollinations',
    label: 'Pollinations (sans clé)',
    noKey: true,
    envKeys: [],
    defaultModel: 'openai-fast',
    modelEnv: 'POLLINATIONS_MODEL',
    limits: { rpm: 2, rpd: 40 },
    priority: 90,
    timeouts: { short: 25_000, long: 35_000 },
  },
];

export const PROVIDERS_BY_ID = new Map<ProviderId, ProviderConfig>(PROVIDERS.map((p) => [p.id, p]));

/** Mode global : `off` (ou `rules`) désactive toute IA ; `auto` (défaut) active les fournisseurs configurés. */
export function isAiModeOff(env: NodeJS.ProcessEnv = process.env): boolean {
  const mode = (env.CLAIRMARK_AI_MODE ?? 'auto').trim().toLowerCase();
  return mode === 'off' || mode === 'rules' || mode === 'disabled' || env.CLAIRMARK_AI_ENABLED === '0';
}

function hasKeys(config: ProviderConfig, env: NodeJS.ProcessEnv): boolean {
  if (config.id === 'google') {
    return Boolean(envValue(env, 'GOOGLE_AI_STUDIO_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY'));
  }
  if (config.id === 'huggingface') {
    return Boolean(envValue(env, 'HUGGINGFACE_API_KEY', 'HF_TOKEN', 'HUGGINGFACE_HUB_TOKEN'));
  }
  return config.envKeys.every((key) => Boolean(env[key]?.trim()));
}

/** Un fournisseur à clé n'est activé que si sa clé est présente ; Pollinations l'est sans clé. */
export function isProviderEnabled(config: ProviderConfig, env: NodeJS.ProcessEnv = process.env): boolean {
  if (isAiModeOff(env)) return false;
  if (config.noKey) {
    return env.CLAIRMARK_AI_POLLINATIONS !== '0' && env.CLAIRMARK_AI_NO_KEY !== '0';
  }
  return hasKeys(config, env);
}

export function activeProviders(env: NodeJS.ProcessEnv = process.env): ProviderConfig[] {
  if (isAiModeOff(env)) return [];
  const customOrder = (env.CLAIRMARK_AI_PROVIDER_ORDER ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return PROVIDERS.filter((p) => isProviderEnabled(p, env)).sort((a, b) => {
    if (customOrder.length > 0) {
      const ia = customOrder.indexOf(a.id);
      const ib = customOrder.indexOf(b.id);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    }
    return a.priority - b.priority;
  });
}

export function resolveProvider(config: ProviderConfig, env: NodeJS.ProcessEnv = process.env): ResolvedProvider | null {
  const model = env[config.modelEnv]?.trim() || config.defaultModel;
  const appUrl = env.CLAIRMARK_BASE_URL?.trim() || APP_REFERER;
  switch (config.id) {
    case 'google': {
      const key = envValue(env, 'GOOGLE_AI_STUDIO_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY');
      if (!key) return null;
      // Les anciens noms de modèle Gemini encore présents dans certaines variables d’environnement ne sont plus servis.
      const googleModel = model === 'gemini-2.5-flash' || model === 'gemini-2.5-flash-lite' || model === 'gemini-2.0-flash'
        ? 'gemini-3.5-flash-lite'
        : model;
      return {
        config,
        endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
        model: googleModel,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        timeouts: config.timeouts ?? DEFAULT_PROVIDER_TIMEOUTS,
      };
    }
    case 'groq': {
      if (!env.GROQ_API_KEY) return null;
      return {
        config,
        endpoint: 'https://api.groq.com/openai/v1/chat/completions',
        model,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.GROQ_API_KEY}` },
        timeouts: config.timeouts ?? DEFAULT_PROVIDER_TIMEOUTS,
      };
    }
    case 'cerebras': {
      if (!env.CEREBRAS_API_KEY) return null;
      return {
        config,
        endpoint: 'https://api.cerebras.ai/v1/chat/completions',
        model,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.CEREBRAS_API_KEY}` },
        timeouts: config.timeouts ?? DEFAULT_PROVIDER_TIMEOUTS,
      };
    }
    case 'mistral': {
      if (!env.MISTRAL_API_KEY) return null;
      return {
        config,
        endpoint: 'https://api.mistral.ai/v1/chat/completions',
        model,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.MISTRAL_API_KEY}` },
        timeouts: config.timeouts ?? DEFAULT_PROVIDER_TIMEOUTS,
      };
    }
    case 'openrouter': {
      if (!env.OPENROUTER_API_KEY) return null;
      let openrouterModel = model;
      // Un modèle retiré du catalogue ou un modèle à raisonnement sans sortie JSON fiable
      // (ex. nvidia/nemotron-3.5-lightning:free) ne convient pas : on prend le défaut actuel.
      if (RETIRED_OPENROUTER_MODELS.has(openrouterModel)) openrouterModel = config.defaultModel;
      if (isReasoningModel(openrouterModel) && !STRUCTURED_REASONING_MODELS.has(openrouterModel)) {
        openrouterModel = config.defaultModel;
      }
      const reasoning = isReasoningModel(openrouterModel);
      return {
        config,
        endpoint: 'https://openrouter.ai/api/v1/chat/completions',
        model: openrouterModel,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          'HTTP-Referer': appUrl,
          'X-Title': 'Clairmark',
        },
        ...(reasoning
          ? { reasoning: true, extraBody: { reasoning: { effort: 'low', exclude: true } } }
          : {}),
        timeouts: reasoning ? { short: 18_000, long: 38_000 } : { short: 15_000, long: 30_000 },
      };
    }
    case 'cloudflare': {
      const token = env.CLOUDFLARE_API_TOKEN?.trim();
      const account = env.CLOUDFLARE_ACCOUNT_ID?.trim();
      if (!token || !account) return null;
      return {
        config,
        endpoint: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/v1/chat/completions`,
        model,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        timeouts: config.timeouts ?? DEFAULT_PROVIDER_TIMEOUTS,
      };
    }
    case 'cohere': {
      if (!env.COHERE_API_KEY) return null;
      return {
        config,
        endpoint: 'https://api.cohere.ai/compatibility/v1/chat/completions',
        model,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.COHERE_API_KEY}` },
        timeouts: config.timeouts ?? DEFAULT_PROVIDER_TIMEOUTS,
      };
    }
    case 'huggingface': {
      const key = envValue(env, 'HUGGINGFACE_API_KEY', 'HF_TOKEN', 'HUGGINGFACE_HUB_TOKEN');
      if (!key) return null;
      return {
        config,
        endpoint: 'https://router.huggingface.co/v1/chat/completions',
        model,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        timeouts: config.timeouts ?? DEFAULT_PROVIDER_TIMEOUTS,
      };
    }
    case 'pollinations': {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Referer: appUrl,
      };
      // Clé Pollinations facultative (le fournisseur fonctionne sans clé).
      if (env.POLLINATIONS_API_KEY?.trim()) headers.Authorization = `Bearer ${env.POLLINATIONS_API_KEY.trim()}`;
      return {
        config,
        endpoint: 'https://text.pollinations.ai/openai',
        model,
        headers,
        timeouts: config.timeouts ?? DEFAULT_PROVIDER_TIMEOUTS,
      };
    }
  }
}
