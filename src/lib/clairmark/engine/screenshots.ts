import fs from 'node:fs/promises';
import path from 'node:path';
import type { AuditCapture } from '../domain';

/**
 * Captures d'écran facultatives (mobile 390 px + ordinateur 1280 px).
 * Playwright n'est pas installé par défaut : si le module manque ou échoue,
 * la fonction renvoie [] sans jamais casser le parcours d'audit.
 *
 * Activation : CLAIRMARK_SCREENSHOTS=1, `npm i -D playwright`, `npx playwright install chromium`.
 */

interface BrowserLike {
  newPage(options: { viewport: { width: number; height: number } }): Promise<PageLike>;
  close(): Promise<void>;
}
interface PageLike {
  goto(url: string, options: { timeout: number; waitUntil: string }): Promise<unknown>;
  screenshot(options: { path: string; fullPage: boolean }): Promise<unknown>;
  close(): Promise<void>;
}
interface PlaywrightLike {
  chromium: { launch(options: { headless: boolean }): Promise<BrowserLike> };
}

const dynamicImport = new Function('specifier', 'return import(specifier)') as (specifier: string) => Promise<PlaywrightLike>;

const DEVICES = [
  { device: 'mobile' as const, width: 390, height: 844 },
  { device: 'desktop' as const, width: 1280, height: 800 },
];

function slug(input: string, fallback: string): string {
  const s = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return s || fallback;
}

export async function capturePages(
  pages: { url: string; label: string }[],
  options: { auditId: string; publicDir?: string; maxPages?: number },
): Promise<AuditCapture[]> {
  let playwright: PlaywrightLike;
  try {
    playwright = await dynamicImport('playwright');
  } catch {
    return [];
  }

  const publicDir = options.publicDir ?? path.resolve(process.cwd(), 'public');
  const relDir = path.posix.join('captures', options.auditId);
  const outDir = path.join(publicDir, relDir);
  const captures: AuditCapture[] = [];
  let browser: BrowserLike | null = null;

  try {
    await fs.mkdir(outDir, { recursive: true });
    browser = await playwright.chromium.launch({ headless: true });
    for (const [index, target] of pages.slice(0, options.maxPages ?? 2).entries()) {
      for (const device of DEVICES) {
        const page = await browser.newPage({ viewport: { width: device.width, height: device.height } });
        try {
          await page.goto(target.url, { timeout: 15_000, waitUntil: 'domcontentloaded' });
          const file = `${String(index + 1).padStart(2, '0')}-${slug(target.label, 'page')}-${device.device}.png`;
          await page.screenshot({ path: path.join(outDir, file), fullPage: true });
          captures.push({
            device: device.device,
            label: target.label,
            file,
            url: `/${relDir}/${file}`,
            sourceUrl: target.url,
          });
        } catch {
          // Une capture ratée ne bloque pas l'audit.
        } finally {
          await page.close().catch(() => undefined);
        }
      }
    }
  } catch {
    return captures;
  } finally {
    await browser?.close().catch(() => undefined);
  }
  return captures;
}
