/**
 * Vérification visuelle et parcours d'essai avec Playwright (chromium headless).
 * Usage : node scripts/verify-ui.mjs   (serveur attendu sur BASE_URL, défaut http://localhost:3001)
 * Produit des captures dans shots/ et un résumé JSON sur la sortie standard.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3001';
const AUDIT_ID = process.env.AUDIT_ID || '';
const SHOTS = path.resolve('shots');
const WIDTHS = [
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
];

await fs.mkdir(SHOTS, { recursive: true });

const browser = await chromium.launch();
const report = { base: BASE, pages: [], flow: {}, errors: [] };

async function inspect(page, route, name, extra = {}) {
  const errors = [];
  const onConsole = (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  };
  const onPageError = (err) => errors.push(`pageerror: ${err.message}`);
  page.on('console', onConsole);
  page.on('pageerror', onPageError);
  const response = await page.goto(BASE + route, { waitUntil: 'networkidle' });
  const info = await page.evaluate(() => {
    const doc = document.documentElement;
    const overflow = doc.scrollWidth - doc.clientWidth;
    const targets = Array.from(document.querySelectorAll('a, button, input, summary')).filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      // Les liens au fil du texte sont exemptés par WCAG 2.2 (cible en ligne).
      if (el.tagName === 'A' && el.closest('p, .cm-code, .cm-evidence')) return false;
      return r.height < 43.5;
    });
    const smallTargets = targets.map(
      (el) => `${el.tagName.toLowerCase()} « ${(el.textContent || '').trim().slice(0, 28)} » h=${Math.round(el.getBoundingClientRect().height)}`,
    );
    const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"])')).map((i) =>
      parseFloat(getComputedStyle(i).fontSize),
    );
    const overflowing = Array.from(document.querySelectorAll('body *'))
      .filter((el) => el.getBoundingClientRect().right > doc.clientWidth + 1)
      .slice(0, 4)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`);
    return {
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 90) ?? null,
      overflow,
      overflowing,
      smallTargets,
      minInputFont: inputs.length ? Math.min(...inputs) : null,
    };
  });
  page.off('console', onConsole);
  page.off('pageerror', onPageError);
  const shot = path.join(SHOTS, `${name}.png`);
  await page.screenshot({ path: shot, fullPage: true });
  report.pages.push({ name, route, status: response?.status() ?? null, shot: `shots/${name}.png`, errors, ...info, ...extra });
}

for (const vp of WIDTHS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await inspect(page, '/', `home-${vp.name}`);
  await inspect(page, '/exemple-de-rapport', `exemple-${vp.name}`);
  await inspect(page, '/audit', `audit-form-${vp.name}`);
  if (AUDIT_ID) {
    await inspect(page, `/audit/${AUDIT_ID}`, `audit-result-${vp.name}`);
    await inspect(page, `/rapport/${AUDIT_ID}`, `rapport-${vp.name}`);
    await inspect(page, `/badge/${AUDIT_ID}`, `badge-${vp.name}`);
  }
  await context.close();
}

/* ------------------------------- Parcours d'essai ------------------------------ */
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  // 1. Adresse interne refusée : message clair, aucun score.
  await page.goto(`${BASE}/audit`, { waitUntil: 'networkidle' });
  await page.fill('#site-url', 'http://127.0.0.1:3000');
  await page.click('button[type="submit"]');
  await page.waitForSelector('.cm-field__error', { timeout: 10000 });
  const validationError = await page.locator('.cm-field__error').innerText();
  await page.screenshot({ path: path.join(SHOTS, 'flow-validation-390.png'), fullPage: true });

  // 2. Audit d'un site public via le formulaire d'accueil (GET /audit?url=…, démarrage auto).
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.fill('#home-url', 'example.com');
  await Promise.all([page.waitForURL(/\/audit\?url=/, { timeout: 10000 }), page.click('form[role="search"] button[type="submit"]')]);
  const progressSeen = await page
    .waitForSelector('.cm-progress[role="progressbar"]', { timeout: 10000 })
    .then(() => true)
    .catch(() => false);
  if (progressSeen) {
    await page.screenshot({ path: path.join(SHOTS, 'flow-progress-390.png'), fullPage: true });
  }
  const gotResult = await page
    .waitForURL(/\/audit\/aud_[a-z0-9]+$/, { timeout: 45000 })
    .then(() => true)
    .catch(() => false);
  let resultInfo = null;
  if (gotResult) {
    await page.waitForSelector('.cm-score__num', { timeout: 20000 });
    await page.screenshot({ path: path.join(SHOTS, 'flow-result-390.png'), fullPage: true });
    resultInfo = await page.evaluate(() => ({
      url: location.pathname,
      score: document.querySelector('.cm-score__num')?.textContent?.trim(),
      band: document.querySelector('.cm-score__band')?.textContent?.trim(),
      date: Array.from(document.querySelectorAll('.cm-score__meta .cm-small')).map((e) => e.textContent?.trim()),
      brakes: document.querySelectorAll('.cm-card .cm-eyebrow').length,
      locked: document.querySelectorAll('.cm-locked').length,
      embed: document.querySelector('.cm-code')?.textContent?.slice(0, 120),
      gridLabelShown: document.body.innerText.includes('Grille v1 · 22.12.2026'),
    }));
  }
  report.flow = { validationError, progressSeen, gotResult, resultInfo, consoleErrors };
  await context.close();
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
