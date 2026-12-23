/**
 * Étape 7 — revue visuelle et mesures de performance.
 * Usage : node scripts/verify-polish.mjs (serveur attendu sur BASE_URL, défaut http://localhost:3001)
 * Produit les captures finales dans shots/ (final-*.png) et un JSON de mesures.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3001';
const DEMO_EMAIL = process.env.DEMO_EMAIL || 'demo@clairmark.fr';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo-Clairmark-2026!';
const ADMIN_EMAIL = process.env.CLAIRMARK_ADMIN_EMAIL || 'admin-e2e@example.fr';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AdminE2E-2026!';
const REPORT_LINEAR = process.env.REPORT_ID || 'aud_adae51e71bba4f30b99c';
const SITE_LINEAR = process.env.SITE_ID || 'site_1cf99ba805f24d12a662';
const SHOTS = path.resolve('shots');
await fs.mkdir(SHOTS, { recursive: true });

const browser = await chromium.launch();
const results = { base: BASE, pages: [], perf: {}, errors: [] };
const LOGIN_INIT = () => {
  window.__lcp = 0;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__lcp = Math.max(window.__lcp, entry.startTime);
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}
};

async function newPage(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await context.addInitScript(LOGIN_INIT);
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') results.errors.push(`console ${page.url()}: ${msg.text().slice(0, 180)}`);
  });
  page.on('pageerror', (err) => results.errors.push(`pageerror ${page.url()}: ${err.message.slice(0, 180)}`));
  return { context, page };
}

async function login(page, email, password) {
  await page.goto(`${BASE}/connexion`, { waitUntil: 'networkidle' });
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith('/connexion'), { timeout: 15000 }), page.click('[data-testid="login-submit"]')]);
  await page.waitForLoadState('networkidle');
}

async function inspect(page, route, label, viewport, opts = {}) {
  const response = await page.goto(BASE + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const doc = document.documentElement;
    const imgs = Array.from(document.querySelectorAll('img'));
    return {
      title: document.title,
      status: null,
      overflow: doc.scrollWidth - doc.clientWidth,
      // Les images loading="lazy" hors du viewport ne sont pas encore chargées : on ne compte
      // comme cassée que celles qui ont fini de charger avec une largeur naturelle nulle.
      brokenImages: imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src')).slice(0, 5),
      lazyPending: imgs.filter((i) => !i.complete).length,
      h1: document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 100) ?? null,
      height: doc.scrollHeight,
    };
  });
  info.status = response?.status() ?? null;
  if (opts.shot) {
    const file = path.join(SHOTS, `${opts.shot}.png`);
    await page.screenshot({ path: file, fullPage: opts.fullPage !== false });
  }
  const row = { label, route, viewport: `${viewport.width}px`, ...info };
  results.pages.push(row);
  console.log(
    `[${label}] ${route} ${viewport.width}px → HTTP ${info.status}, overflow ${info.overflow}px, images cassées ${info.brokenImages.length}, hauteur ${info.height}px`,
  );
  if (info.overflow > 0) results.errors.push(`débordement ${label} ${viewport.width}px: ${info.overflow}px`);
  if (info.brokenImages.length) results.errors.push(`images cassées ${label}: ${info.brokenImages.join(', ')}`);
  return row;
}

async function measure(route, viewport) {
  const { context, page } = await newPage(viewport);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const response = await page.goto(BASE + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const data = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource');
    const scripts = resources.filter((r) => r.initiatorType === 'script' || /\.js(\?|$)/.test(r.name));
    const styles = resources.filter((r) => r.initiatorType === 'link' && /\.css(\?|$)/.test(r.name));
    const sum = (list, key) => list.reduce((acc, r) => acc + (r[key] || 0), 0);
    return {
      lcpMs: Math.round(window.__lcp || 0),
      domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd || 0),
      loadMs: Math.round(nav?.loadEventEnd || 0),
      requests: resources.length + 1,
      scripts: scripts.length,
      jsTransferBytes: sum(scripts, 'transferSize'),
      jsEncodedBytes: sum(scripts, 'encodedBodySize'),
      jsDecodedBytes: sum(scripts, 'decodedBodySize'),
      cssTransferBytes: sum(styles, 'transferSize'),
      totalTransferBytes: sum(resources, 'transferSize'),
    };
  });
  data.status = response?.status() ?? null;
  await context.close();
  return data;
}

const desktop = { name: '1280', width: 1280, height: 800 };
const mobile = { name: '390', width: 390, height: 844 };

/* ---------- Captures publiques ---------- */
{
  const { context, page } = await newPage(desktop);
  await inspect(page, '/', 'Accueil', desktop, { shot: 'final-accueil-1280' });
  await inspect(page, '/tarifs', 'Tarifs', desktop, { shot: 'final-tarifs-1280' });
  await inspect(page, '/methode', 'Méthode', desktop, { shot: 'final-methode-1280', fullPage: false });
  await inspect(page, '/fonctionnalites', 'Fonctionnalités', desktop, { shot: 'final-fonctionnalites-1280' });
  await inspect(page, `/rapport/${REPORT_LINEAR}`, 'Rapport public', desktop, { shot: 'final-rapport-1280', fullPage: false });
  await inspect(page, '/exemple-de-rapport', 'Rapport exemple', desktop);
  await inspect(page, '/connexion', 'Connexion', desktop, { shot: 'final-connexion-1280', fullPage: false });
  await inspect(page, '/inscription', 'Inscription', desktop);
  await inspect(page, '/contact', 'Contact', desktop);
  await inspect(page, '/legal/confidentialite', 'Légal — confidentialité', desktop, { shot: 'final-legal-1280', fullPage: false });
  await inspect(page, '/legal/cgu', 'Légal — CGU', desktop);
  await inspect(page, '/legal/cgv', 'Légal — CGV', desktop);
  await inspect(page, '/legal/mentions', 'Légal — mentions', desktop);
  await inspect(page, '/audit', 'Audit', desktop);
  await context.close();
}

{
  const { context, page } = await newPage(mobile);
  await inspect(page, '/', 'Accueil', mobile, { shot: 'final-accueil-390' });
  await inspect(page, '/tarifs', 'Tarifs', mobile, { shot: 'final-tarifs-390', fullPage: false });
  await inspect(page, `/rapport/${REPORT_LINEAR}`, 'Rapport public', mobile, { shot: 'final-rapport-390', fullPage: false });
  await inspect(page, '/connexion', 'Connexion', mobile);
  await inspect(page, '/inscription', 'Inscription', mobile, { shot: 'final-inscription-390', fullPage: false });
  await inspect(page, '/methode', 'Méthode', mobile);
  await inspect(page, '/contact', 'Contact', mobile);
  await context.close();
}

/* ---------- Espace client (compte de démonstration) ---------- */
{
  const { context, page } = await newPage(desktop);
  await login(page, DEMO_EMAIL, DEMO_PASSWORD);
  await inspect(page, '/app', 'Espace client', desktop, { shot: 'final-espace-client-1280' });
  await inspect(page, `/app/sites/${SITE_LINEAR}`, 'Espace client — site', desktop, { shot: 'final-site-1280', fullPage: false });
  await inspect(page, '/app/compte', 'Espace client — compte', desktop);
  await context.close();
}
{
  const { context, page } = await newPage(mobile);
  await login(page, DEMO_EMAIL, DEMO_PASSWORD);
  await inspect(page, '/app', 'Espace client', mobile, { shot: 'final-espace-client-390' });
  await inspect(page, `/app/sites/${SITE_LINEAR}`, 'Espace client — site', mobile);
  await context.close();
}

/* ---------- Admin ---------- */
{
  const { context, page } = await newPage(desktop);
  try {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await inspect(page, '/admin', 'Admin', desktop, { shot: 'final-admin-1280', fullPage: false });
    await inspect(page, '/admin/audits', 'Admin — audits', desktop);
    await inspect(page, '/admin/demandes', 'Admin — demandes', desktop);
  } catch (error) {
    results.errors.push(`connexion admin impossible: ${String(error.message).slice(0, 120)}`);
  }
  await context.close();
}

/* ---------- Robustesse : un audit qui échoue laisse un état propre ---------- */
async function failedAuditCheck() {
  const check = { ok: false };
  try {
    const start = await fetch(`${BASE}/api/audit`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'x.com' }),
    });
    const started = await start.json();
    if (start.status !== 202 || !started.id) throw new Error(`démarrage audit échoué: ${start.status} ${JSON.stringify(started)}`);
    check.auditId = started.id;
    let state = null;
    for (let i = 0; i < 45; i += 1) {
      await new Promise((r) => setTimeout(r, 1000));
      state = await (await fetch(`${BASE}/api/audit/${started.id}`)).json();
      if (state.status === 'erreur' || state.status === 'termine') break;
    }
    check.apiStatus = state?.status;
    check.apiScore = state?.score;
    check.apiError = state?.errorMessage;
    if (state?.status !== 'erreur' || state?.score !== null) throw new Error(`x.com devrait échouer sans score: ${JSON.stringify(state).slice(0, 200)}`);

    const { context, page } = await newPage(desktop);
    await page.goto(`${BASE}/audit/${started.id}`, { waitUntil: 'networkidle' });
    check.auditPage = await page.evaluate(() => {
      const text = document.body.innerText;
      const retry = Array.from(document.querySelectorAll('a')).find((a) => a.textContent?.includes('Relancer l’audit'));
      return {
        heading: document.querySelector('h1')?.textContent?.trim() ?? '',
        hasClearMessage: text.includes('Aucun score n’a été produit'),
        hasErrorReason: text.includes('robots.txt'),
        scoreElements: document.querySelectorAll('.cm-score__num, .cm-score__ring, .cm-score').length,
        retryHref: retry?.getAttribute('href') ?? null,
      };
    });
    await page.screenshot({ path: path.join(SHOTS, 'final-audit-erreur-1280.png'), fullPage: false });
    const report = await page.request.get(`${BASE}/rapport/${started.id}`);
    check.reportStatus = report.status();
    await context.close();
    if (!check.auditPage.hasClearMessage || !check.auditPage.hasErrorReason || check.auditPage.scoreElements !== 0) {
      throw new Error(`page d’erreur incorrecte: ${JSON.stringify(check.auditPage)}`);
    }
    if (!check.auditPage.retryHref?.startsWith('/audit?url=')) throw new Error('bouton Relancer absent');
    if (check.reportStatus !== 404) throw new Error(`rapport public d’un audit échoué: HTTP ${check.reportStatus}`);

    // Même scénario dans l’espace client, avec un compte jetable.
    const stamp = Date.now();
    const email = `echec-${stamp}@exemple.fr`;
    const { context: appContext, page: appPage } = await newPage(desktop);
    await appPage.goto(`${BASE}/inscription`, { waitUntil: 'networkidle' });
    await appPage.fill('#signup-name', 'Test Échec');
    await appPage.fill('#signup-email', email);
    await appPage.fill('#signup-password', 'Echec-Test-2026!');
    await appPage.fill('#signup-confirm', 'Echec-Test-2026!');
    await Promise.all([
      appPage.waitForURL((u) => u.pathname.startsWith('/app'), { timeout: 20000 }),
      appPage.click('[data-testid="signup-submit"]'),
    ]);
    await appPage.waitForLoadState('networkidle');
    await appPage.fill('#add-site-url', 'x.com');
    await Promise.all([
      appPage.waitForURL(/\/app\/sites\/site_/, { timeout: 20000 }),
      appPage.click('[data-testid="add-site-submit"]'),
    ]);
    await appPage.locator('.cm-notice--error').waitFor({ timeout: 60000 });
    check.appSite = await appPage.evaluate(() => ({
      errorText: document.querySelector('.cm-notice--error')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 180) ?? '',
      hasScoreHero: Boolean(document.querySelector('.cm-site-hero')),
      historyScore: document.querySelector('[data-testid="history-table"] tbody td:nth-child(2)')?.textContent?.trim() ?? null,
      hasRelaunch: Array.from(document.querySelectorAll('button')).some((b) => b.textContent?.includes('Relancer')),
    }));
    await appPage.screenshot({ path: path.join(SHOTS, 'final-site-erreur-1280.png'), fullPage: false });
    await appContext.close();
    if (check.appSite.hasScoreHero || (check.appSite.historyScore !== null && check.appSite.historyScore !== '—') || !check.appSite.hasRelaunch) {
      throw new Error(`état d’échec espace client incorrect: ${JSON.stringify(check.appSite)}`);
    }
    check.ok = true;
    console.log(`[échec] audit ${started.id} : état erreur, score null, page claire, relance possible, rapport 404, espace client propre`);
  } catch (error) {
    results.errors.push(`échec d’audit: ${String(error.message).slice(0, 220)}`);
    console.log(`[échec] ERREUR ${String(error.message).slice(0, 220)}`);
  }
  results.failedAudit = check;
}
await failedAuditCheck();

/* ---------- Mesures de performance ---------- */
for (const [label, route] of [
  ['Accueil', '/'],
  ['Rapport public', `/rapport/${REPORT_LINEAR}`],
  ['Tarifs', '/tarifs'],
  ['Méthode', '/methode'],
]) {
  const data = await measure(route, desktop);
  results.perf[label] = data;
  console.log(
    `[perf ${label}] LCP ${data.lcpMs} ms · ${data.requests} requêtes · JS ${(data.jsTransferBytes / 1024).toFixed(1)} Ko transférés (${(data.jsDecodedBytes / 1024).toFixed(1)} Ko décodés) · total ${(data.totalTransferBytes / 1024).toFixed(1)} Ko`,
  );
}
{
  const { context, page } = await newPage(desktop);
  await login(page, DEMO_EMAIL, DEMO_PASSWORD);
  const before = await page.evaluate(() => performance.getEntriesByType('resource').length);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.goto(`${BASE}/app`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const data = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource');
    const scripts = resources.filter((r) => r.initiatorType === 'script' || /\.js(\?|$)/.test(r.name));
    const sum = (list, key) => list.reduce((acc, r) => acc + (r[key] || 0), 0);
    return {
      lcpMs: Math.round(window.__lcp || 0),
      loadMs: Math.round(nav?.loadEventEnd || 0),
      requests: resources.length + 1,
      scripts: scripts.length,
      jsTransferBytes: sum(scripts, 'transferSize'),
      jsDecodedBytes: sum(scripts, 'decodedBodySize'),
      totalTransferBytes: sum(resources, 'transferSize'),
    };
  });
  data.before = before;
  results.perf['Espace client'] = data;
  console.log(
    `[perf Espace client] LCP ${data.lcpMs} ms · ${data.requests} requêtes · JS ${(data.jsTransferBytes / 1024).toFixed(1)} Ko transférés (${(data.jsDecodedBytes / 1024).toFixed(1)} Ko décodés)`,
  );
  await context.close();
}

await browser.close();
results.ok = results.errors.length === 0;
await fs.writeFile(path.join(SHOTS, 'step7-polish.json'), JSON.stringify(results, null, 2));
console.log(`\nRésultat : ${results.ok ? 'OK' : 'ERREURS'} — ${results.errors.length} erreur(s)`);
for (const e of results.errors) console.log(' - ' + e);
process.exit(results.ok ? 0 : 1);
