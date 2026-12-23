import { chromium as playwrightChromium } from 'playwright-core';
import sparticuzChromium from '@sparticuz/chromium';

/**
 * Lancement du navigateur d'audit.
 *
 * - En local (et dans les tests Playwright) : Chromium installé par Playwright
 *   (`playwright-core`), lancement classique.
 * - Sur Vercel (`process.env.VERCEL`) : binaire `@sparticuz/chromium`, conçu
 *   pour les fonctions serverless (extrait dans /tmp, arguments headless et
 *   `--no-sandbox`).
 * - Pour reproduire les conditions Vercel en local : `CLAIRMARK_CHROMIUM=sparticuz`
 *   (test de fumée du binaire sparticuz sous Linux).
 *
 * IMPORTANT (Vercel) : les deux paquets sont importés statiquement pour que le
 * traçage de fichiers de Next.js (`@vercel/nft`) les embarque dans la fonction
 * serverless. `next.config.ts` ajoute en plus les fichiers binaires
 * `node_modules/@sparticuz/chromium/bin/*` via `outputFileTracingIncludes`
 * (ils sont lus à l'exécution, donc invisibles pour le traçage statique).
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

export function browserMode(): BrowserMode {
  const forced = (process.env.CLAIRMARK_CHROMIUM || '').toLowerCase();
  if (forced === 'sparticuz') return 'sparticuz';
  if (forced === 'local') return 'local';
  return process.env.VERCEL ? 'sparticuz' : 'local';
}

/** playwright-core, chargé à l'exécution (paquet externe, jamais empaqueté). */
export async function loadPlaywrightCore(): Promise<PwPlaywrightLike> {
  return { chromium: playwrightChromium as unknown as PwChromiumLike };
}

interface SparticuzChromium {
  executablePath(input?: string): Promise<string>;
  args: string[];
  setGraphicsMode?: boolean;
}

async function loadSparticuz(): Promise<SparticuzChromium> {
  const resolved = sparticuzChromium as unknown as SparticuzChromium;
  if (!resolved || typeof resolved.executablePath !== 'function') {
    throw new Error('@sparticuz/chromium invalide');
  }
  return resolved;
}

/** Options de lancement selon l'environnement (local ou serverless Vercel). */
export async function browserLaunchOptions(): Promise<PwLaunchOptions> {
  const sandboxArgs = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'];
  if (browserMode() === 'sparticuz') {
    const sparticuz = await loadSparticuz();
    // Pas de WebGL : évite d'extraire swiftshader.tar.br dans /tmp (espace et temps).
    try {
      sparticuz.setGraphicsMode = false;
    } catch {
      // Ancienne version sans cette option : tant pis, comportement par défaut.
    }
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
const LAUNCH_TIMEOUT_MS = 90_000;

/** Lance Chromium avec les options adaptées à l'environnement, avec garde-fou de temps. */
export async function launchBrowser(): Promise<PwBrowserLike> {
  const launch = (async () => {
    let stage = 'chargement de playwright-core';
    try {
      const pw = await loadPlaywrightCore();
      stage = 'chargement de @sparticuz/chromium';
      const options = await browserLaunchOptions();
      stage = 'extraction / lancement de Chromium';
      return await pw.chromium.launch(options);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`${stage} : ${message}`);
    }
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  try {
    return await Promise.race([
      launch,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          reject(new Error('Délai de lancement du navigateur dépassé (90 s).'));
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
