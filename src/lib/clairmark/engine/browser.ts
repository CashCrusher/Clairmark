import { createRequire } from 'node:module';
import path from 'node:path';

/**
 * Lancement du navigateur d'audit.
 *
 * - En local (et dans les tests Playwright) : Chromium installé par Playwright
 *   (`playwright-core`), lancement classique.
 * - Sur Vercel (`process.env.VERCEL`) : binaire `@sparticuz/chromium`, conçu
 *   pour les fonctions serverless (extrait dans /tmp, arguments headless et
 *   `--no-sandbox`). Le paquet reste dans les dépendances de production ;
 *   Playwright complet (`playwright`) n'est qu'une dépendance de développement.
 * - Pour reproduire les conditions Vercel en local : `CLAIRMARK_CHROMIUM=sparticuz`
 *   (test de fumée du binaire sparticuz sous Linux).
 */

export interface PwLaunchOptions {
  headless?: boolean;
  executablePath?: string;
  args?: string[];
}

export interface PwBrowserLike {
  close(): Promise<void>;
}

export interface PwChromiumLike {
  launch(options: PwLaunchOptions): Promise<PwBrowserLike>;
}

export interface PwPlaywrightLike {
  chromium: PwChromiumLike;
}

export type BrowserMode = 'local' | 'sparticuz';

const dynamicImport = new Function('specifier', 'return import(specifier)') as (specifier: string) => Promise<unknown>;

function projectRequire(): NodeRequire {
  return createRequire(path.join(process.cwd(), 'package.json'));
}

export function browserMode(): BrowserMode {
  const forced = (process.env.CLAIRMARK_CHROMIUM || '').toLowerCase();
  if (forced === 'sparticuz') return 'sparticuz';
  if (forced === 'local') return 'local';
  return process.env.VERCEL ? 'sparticuz' : 'local';
}

let playwrightPromise: Promise<PwPlaywrightLike> | null = null;

/** Charge playwright-core sans le lier au bundler (require natif, repli import dynamique). */
export async function loadPlaywrightCore(): Promise<PwPlaywrightLike> {
  if (!playwrightPromise) {
    playwrightPromise = (async () => {
      try {
        return projectRequire()('playwright-core') as PwPlaywrightLike;
      } catch {
        return (await dynamicImport('playwright-core')) as PwPlaywrightLike;
      }
    })();
    playwrightPromise.catch(() => {
      playwrightPromise = null;
    });
  }
  return playwrightPromise;
}

interface SparticuzChromium {
  executablePath(input?: string): Promise<string>;
  args: string[];
}

let sparticuzPromise: Promise<SparticuzChromium> | null = null;

async function loadSparticuz(): Promise<SparticuzChromium> {
  if (!sparticuzPromise) {
    sparticuzPromise = (async () => {
      try {
        const mod = projectRequire()('@sparticuz/chromium') as { default?: SparticuzChromium } & Partial<SparticuzChromium>;
        const resolved = (mod.default ?? mod) as SparticuzChromium;
        if (!resolved || typeof resolved.executablePath !== 'function') {
          throw new Error('@sparticuz/chromium invalide');
        }
        return resolved;
      } catch {
        const mod = (await dynamicImport('@sparticuz/chromium')) as { default?: SparticuzChromium } & Partial<SparticuzChromium>;
        const resolved = (mod.default ?? mod) as SparticuzChromium;
        if (!resolved || typeof resolved.executablePath !== 'function') {
          throw new Error('@sparticuz/chromium invalide');
        }
        return resolved;
      }
    })();
    sparticuzPromise.catch(() => {
      sparticuzPromise = null;
    });
  }
  return sparticuzPromise;
}

/** Options de lancement selon l'environnement (local ou serverless Vercel). */
export async function browserLaunchOptions(): Promise<PwLaunchOptions> {
  const sandboxArgs = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'];
  if (browserMode() === 'sparticuz') {
    const sparticuz = await loadSparticuz();
    const executablePath = await sparticuz.executablePath();
    const args = Array.from(new Set([...(sparticuz.args ?? []), ...sandboxArgs, '--hide-scrollbars']));
    return { executablePath, args, headless: true };
  }
  const executablePath = process.env.CLAIRMARK_CHROMIUM_PATH || undefined;
  return {
    executablePath,
    args: [...sandboxArgs, '--hide-scrollbars'],
    headless: true,
  };
}

/** Délai maximal de lancement (extraction du binaire sparticuz comprise). */
const LAUNCH_TIMEOUT_MS = 60_000;

/** Lance Chromium avec les options adaptées à l'environnement, avec garde-fou de temps. */
export async function launchBrowser(): Promise<PwBrowserLike> {
  const launch = (async () => {
    const pw = await loadPlaywrightCore();
    const options = await browserLaunchOptions();
    return pw.chromium.launch(options);
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  try {
    return await Promise.race([
      launch,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          reject(new Error('Délai de lancement du navigateur dépassé (60 s).'));
        }, LAUNCH_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
    // Si le lancement aboutit après le délai, on ferme le navigateur orphelin.
    if (timedOut) {
      launch.then((browser) => browser.close().catch(() => undefined)).catch(() => undefined);
    }
  }
}

/** Dernière erreur de lancement (diagnostic), sans exposer de secret. */
export function isServerlessBrowser(): boolean {
  return browserMode() === 'sparticuz';
}
