import { describe, expect, it } from 'vitest';
import { browserLaunchOptions, browserMode } from '@/lib/clairmark/engine/browser';

/**
 * Lancement du navigateur : choix local / serverless (Vercel).
 * Le lancement réel du binaire @sparticuz/chromium est testé par
 * tests/render.test.ts quand CLAIRMARK_TEST_SPARTICUZ=1.
 */
describe('Navigateur : choix du mode de lancement', () => {
  const withEnv = async (vars: Record<string, string | undefined>, fn: () => void | Promise<void>) => {
    const previous: Record<string, string | undefined> = {};
    for (const key of Object.keys(vars)) {
      previous[key] = process.env[key];
      if (vars[key] === undefined) delete process.env[key];
      else process.env[key] = vars[key];
    }
    try {
      await fn();
    } finally {
      for (const key of Object.keys(vars)) {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      }
    }
  };

  it('local par défaut : Chromium Playwright, --no-sandbox et pas de binaire serverless', async () => {
    await withEnv({ VERCEL: undefined, CLAIRMARK_CHROMIUM: undefined }, async () => {
      expect(browserMode()).toBe('local');
      const options = await browserLaunchOptions();
      expect(options.executablePath).toBeUndefined();
      expect(options.headless).toBe(true);
      expect(options.args).toContain('--no-sandbox');
      expect(options.args).toContain('--disable-dev-shm-usage');
    });
  });

  it('VERCEL=1 bascule sur @sparticuz/chromium avec --no-sandbox', async () => {
    await withEnv({ VERCEL: '1', CLAIRMARK_CHROMIUM: undefined }, async () => {
      expect(browserMode()).toBe('sparticuz');
      const options = await browserLaunchOptions();
      // executablePath() extrait le binaire dans /tmp et renvoie son chemin.
      expect(options.executablePath).toMatch(/chromium/);
      expect(options.headless).toBe(true);
      expect(options.args).toContain('--no-sandbox');
      const unique = new Set(options.args);
      expect(unique.size).toBe(options.args?.length);
    });
  }, 60_000);

  it('CLAIRMARK_CHROMIUM=local force le mode local même sous Vercel', async () => {
    await withEnv({ VERCEL: '1', CLAIRMARK_CHROMIUM: 'local' }, () => {
      expect(browserMode()).toBe('local');
    });
  });

  it('CLAIRMARK_CHROMIUM=sparticuz force le binaire serverless en local', async () => {
    await withEnv({ VERCEL: undefined, CLAIRMARK_CHROMIUM: 'sparticuz' }, () => {
      expect(browserMode()).toBe('sparticuz');
    });
  });
});
