/**
 * Vérification des pages publiques (étape 2) avec Playwright.
 * - crawl des liens internes (aucune 404 attendue, 404 réelle vérifiée)
 * - rendu 390 px et 1280 px : débordement, cibles tactiles, erreurs console
 * - menu mobile, formulaire de contact (succès réel, validation)
 * Usage : node scripts/verify-public.mjs   (serveur attendu sur BASE_URL, défaut http://localhost:3001)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3001';
const SHOTS = path.resolve('shots');

const SEEDS = [
  '/',
  '/methode',
  '/methode/historique',
  '/fonctionnalites',
  '/fonctionnalites/score',
  '/fonctionnalites/badge',
  '/fonctionnalites/suivi',
  '/fonctionnalites/concurrents',
  '/tarifs',
  '/legal',
  '/legal/mentions',
  '/legal/cgu',
  '/legal/cgv',
  '/legal/confidentialite',
  '/legal/cookies',
  '/legal/sous-traitants',
  '/legal/retrait',
  '/aide',
  '/aide/lancer-un-audit',
  '/aide/lire-son-score',
  '/aide/installer-le-badge',
  '/aide/revendiquer-un-domaine',
  '/aide/contester-un-score',
  '/aide/donnees-personnelles',
  '/aide/facturation',
  '/aide/score-critique',
  '/agences',
  '/ressources',
  '/ressources/blog',
  '/ressources/blog/citation-cachee-en-bas-de-page',
  '/ressources/blog/temoignages-anonymes',
  '/ressources/blog/chiffres-qui-se-contredisent',
  '/ressources/guides',
  '/ressources/guides/rendre-ses-temoignages-credibles',
  '/ressources/guides/expliquer-sa-methode-davis',
  '/ressources/nouveautes',
  '/a-propos',
  '/contact',
  '/statut',
  '/developpeurs',
  '/inscription',
  '/inscription?offre=pro',
  '/maintenance',
  '/acces-refuse',
  '/audit-impossible',
  '/paiement-reussi',
  '/paiement-echoue',
  '/desabonnement',
  '/exemple-de-rapport',
  '/audit',
];

const CHECK_WIDTHS = [
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
];

await fs.mkdir(SHOTS, { recursive: true });
const browser = await chromium.launch();
const report = { base: BASE, crawl: {}, checks: [], mobile: {}, contact: {}, failures: [] };

/* ------------------------------- 1. Crawl complet ------------------------------ */
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const seen = new Map();
  const queue = [...SEEDS];
  const external = new Set();
  const pageErrors = [];

  while (queue.length > 0) {
    const route = queue.shift();
    if (seen.has(route)) continue;
    let status = null;
    let response;
    try {
      response = await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 20000 });
      status = response?.status() ?? null;
    } catch (error) {
      status = `erreur: ${error.message.slice(0, 80)}`;
    }
    const links = await page
      .evaluate(() =>
        Array.from(document.querySelectorAll('a[href]')).map((a) => a.getAttribute('href')),
      )
      .catch(() => []);
    const mainText = await page.evaluate(() => document.querySelector('main')?.innerText?.trim().length ?? 0).catch(() => 0);
    seen.set(route, { status, textLength: mainText });
    if (status !== 200) report.failures.push(`GET ${route} → ${status}`);
    if (mainText < 200) report.failures.push(`Contenu trop court sur ${route} (${mainText} caractères)`);
    for (const href of links) {
      if (!href) continue;
      if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) continue;
      if (href.startsWith('http')) {
        external.add(href);
        continue;
      }
      if (href.startsWith('/api/') || href.startsWith('/rapport/') || href.startsWith('/badge/') || href.includes('${')) continue;
      const clean = href.split('#')[0];
      if (clean && !seen.has(clean) && !queue.includes(clean)) queue.push(clean);
    }
  }
  // 404 réelle
  const resp404 = await page.goto(`${BASE}/page-qui-n-existe-pas`, { waitUntil: 'domcontentloaded' });
  const notFoundStatus = resp404?.status();
  if (notFoundStatus !== 404) report.failures.push(`Page inconnue → ${notFoundStatus} au lieu de 404`);
  const notFoundHasLinks = await page.evaluate(() => document.querySelectorAll('main a[href]').length);

  const bad = [...seen.entries()].filter(([, value]) => value.status !== 200);
  report.crawl = {
    pagesChecked: seen.size,
    routes: [...seen.keys()],
    bad,
    externalHosts: [...new Set([...external].map((u) => { try { return new URL(u).host; } catch { return u; } }))],
    notFoundStatus,
    notFoundHasLinks,
    pageErrors,
  };
  await context.close();
}

/* ----------------------- 2. Rendu 390 px et 1280 px ---------------------------- */
for (const vp of CHECK_WIDTHS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text().slice(0, 160)}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message.slice(0, 160)}`));
  for (const route of SEEDS) {
    errors.length = 0;
    const response = await page.goto(BASE + route, { waitUntil: 'networkidle' });
    const info = await page.evaluate(() => {
      const doc = document.documentElement;
      const overflow = doc.scrollWidth - doc.clientWidth;
      const overflowing = Array.from(document.querySelectorAll('body *'))
        .filter((el) => el.getBoundingClientRect().right > doc.clientWidth + 1)
        .slice(0, 3)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`);
      const small = Array.from(document.querySelectorAll('a, button, select, input, summary')).filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        if (el.tagName === 'A' && el.closest('p, .cm-prose, .cm-table, .cm-toc, .cm-list, .cm-breadcrumb, .cm-code, .cm-field')) return false;
        if (el.tagName === 'A' && el.closest('.cm-footer__bottom')) return false;
        // Cases à cocher : la cible tactile est le libellé qui les entoure. Piège à robots : invisible et hors tabulation.
        if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.closest('[aria-hidden="true"]'))) return false;
        return r.height < 40;
      });
      const smallTargets = small.slice(0, 5).map((el) => `${el.tagName.toLowerCase()} « ${(el.textContent || '').trim().slice(0, 24)} » h=${Math.round(el.getBoundingClientRect().height)}`);
      const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]), select, textarea'))
        .filter((i) => !i.closest('[aria-hidden="true"]'))
        .map((i) => parseFloat(getComputedStyle(i).fontSize));
      const h1 = document.querySelectorAll('h1').length;
      return {
        title: document.title,
        h1Count: h1,
        overflow,
        overflowing,
        smallTargets,
        minInputFont: inputs.length ? Math.min(...inputs) : null,
      };
    });
    const status = response?.status() ?? null;
    const problems = [];
    if (status !== 200) problems.push(`status ${status}`);
    if (info.overflow > 0) problems.push(`overflow ${info.overflow}px (${info.overflowing.join(', ')})`);
    if (info.h1Count !== 1) problems.push(`h1 × ${info.h1Count}`);
    if (info.smallTargets.length) problems.push(`cibles < 40px : ${info.smallTargets.join(' | ')}`);
    if (info.minInputFont !== null && info.minInputFont < 16) problems.push(`police champ ${info.minInputFont}px`);
    if (errors.length) problems.push(`erreurs : ${errors.join(' | ')}`);
    report.checks.push({ width: vp.name, route, ...info, errors: [...errors], problems });
    for (const p of problems) report.failures.push(`[${vp.name}] ${route} : ${p}`);
  }
  // Captures d'un échantillon
  if (vp.name === '390' || vp.name === '1280') {
    for (const [route, name] of [
      ['/', 'home'],
      ['/fonctionnalites', 'fonctionnalites'],
      ['/fonctionnalites/score', 'fonctionnalites-score'],
      ['/fonctionnalites/badge', 'fonctionnalites-badge'],
      ['/tarifs', 'tarifs'],
      ['/legal/confidentialite', 'legal-confidentialite'],
      ['/aide', 'aide'],
      ['/aide/lancer-un-audit', 'aide-article'],
      ['/ressources/blog', 'blog'],
      ['/ressources/blog/temoignages-anonymes', 'blog-article'],
      ['/contact', 'contact'],
      ['/methode', 'methode'],
      ['/statut', 'statut'],
      ['/maintenance', 'maintenance'],
      ['/not-found-test-404', '404'],
    ]) {
      await page.goto(BASE + route, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(SHOTS, `step2-${name}-${vp.name}.png`), fullPage: true });
    }
  }
  await context.close();
}

/* ------------------------------- 3. Menu mobile -------------------------------- */
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const desktopVisible = await page.locator('.cm-header__desktop').isVisible();
  const toggle = page.locator('.cm-nav-toggle');
  const toggleVisible = await toggle.isVisible();
  const before = await toggle.getAttribute('aria-expanded');
  await toggle.click();
  const after = await toggle.getAttribute('aria-expanded');
  const panel = page.locator('#menu-mobile');
  const panelVisible = await panel.isVisible();
  const links = await panel.locator('a').allInnerTexts();
  const panelOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.screenshot({ path: path.join(SHOTS, 'step2-mobile-menu-390.png'), fullPage: true });
  await panel.locator('a', { hasText: 'Méthode' }).first().click();
  await page.waitForURL('**/methode', { timeout: 10000 });
  const closedAfterNav = (await page.locator('#menu-mobile').count()) === 0;
  // Escape
  await page.goto(`${BASE}/tarifs`, { waitUntil: 'networkidle' });
  await page.locator('.cm-nav-toggle').click();
  await page.keyboard.press('Escape');
  const closedByEscape = (await page.locator('#menu-mobile').count()) === 0;
  report.mobile = { desktopVisible, toggleVisible, before, after, panelVisible, panelLinks: links, panelOverflow, closedAfterNav, closedByEscape };
  if (desktopVisible) report.failures.push('Menu desktop visible à 390 px');
  if (!toggleVisible || before !== 'false' || after !== 'true' || !panelVisible) report.failures.push('Menu mobile ne s’ouvre pas correctement');
  if (panelOverflow > 0) report.failures.push(`Menu mobile déborde de ${panelOverflow}px`);
  for (const need of ['Méthode', 'Fonctionnalités', 'Tarifs', 'Aide', 'Auditer mon site']) {
    if (!links.some((l) => l.includes(need))) report.failures.push(`Menu mobile : lien « ${need} » absent`);
  }
  if (!closedAfterNav) report.failures.push('Menu mobile non refermé après navigation');
  if (!closedByEscape) report.failures.push('Menu mobile non refermé par Échap');
  await context.close();
}

/* ---------------------------- 4. Formulaire de contact ------------------------- */
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/contact?objet=agence&site=exemple-agence.fr`, { waitUntil: 'networkidle' });
  const preselected = await page.locator('#contact-subject').inputValue();
  const presite = await page.locator('#contact-site').inputValue();

  // Envoi vide → erreurs, pas de succès
  await page.locator('form button[type="submit"]').click();
  await page.waitForSelector('.cm-field__error', { timeout: 10000 });
  const emptyErrors = await page.locator('.cm-field__error').allInnerTexts();
  const successAfterEmpty = await page.locator('.cm-notice--success').count();

  // Envoi invalide (e-mail faux) → 400 et erreurs serveur
  await page.fill('#contact-name', 'Camille Martin');
  await page.fill('#contact-email', 'pas-un-email');
  await page.fill('#contact-message', 'Bonjour, je souhaite en savoir plus sur l’offre agence pour trois sites clients.');
  await page.check('#contact-consent');
  await page.locator('form button[type="submit"]').click();
  await page.waitForSelector('#contact-email-error', { timeout: 10000 });
  const emailError = await page.locator('#contact-email-error').innerText();

  // Envoi valide
  const marker = `VERIF-${Date.now()}`;
  await page.fill('#contact-email', 'camille@exemple.fr');
  await page.fill('#contact-message', `Bonjour, je souhaite en savoir plus sur l’offre agence. Référence de test : ${marker}`);
  await page.locator('form button[type="submit"]').click();
  await page.waitForSelector('.cm-notice--success', { timeout: 10000 });
  const successText = await page.locator('.cm-notice--success').innerText();
  const reference = /dem_[a-z0-9]+/.exec(successText)?.[0] ?? null;
  await page.screenshot({ path: path.join(SHOTS, 'step2-contact-succes-1280.png'), fullPage: true });

  // Vérifie la persistance réelle dans le fichier JSON
  const dbRaw = await fs.readFile(path.resolve('data/clairmark-db.json'), 'utf8').catch(() => '');
  const db = dbRaw ? JSON.parse(dbRaw) : null;
  const stored = db?.contactRequests?.find((c) => c.id === reference) ?? null;

  report.contact = {
    preselected,
    presite,
    emptyErrors,
    successAfterEmpty,
    emailError,
    reference,
    stored: stored
      ? { id: stored.id, name: stored.name, email: stored.email, subject: stored.subject, site: stored.site, status: stored.status, hasMarker: stored.message.includes(marker), hasIp: Boolean(stored.ipHash) }
      : null,
  };
  if (preselected !== 'agence') report.failures.push(`Contact : sujet présélectionné = ${preselected}`);
  if (presite !== 'exemple-agence.fr') report.failures.push(`Contact : site prérempli = ${presite}`);
  if (successAfterEmpty !== 0) report.failures.push('Contact : succès affiché sur un formulaire vide');
  if (!emailError.toLowerCase().includes('e-mail')) report.failures.push('Contact : erreur e-mail serveur non affichée');
  if (!reference || !stored || !stored.message.includes(marker)) report.failures.push('Contact : demande non retrouvée dans la base');
  await context.close();
}

await browser.close();

/* --------------------------------- Résumé ------------------------------------- */
const failures = report.failures;
console.log(
  JSON.stringify(
    {
      base: report.base,
      crawl: { pagesChecked: report.crawl.pagesChecked, bad: report.crawl.bad, externalHosts: report.crawl.externalHosts, notFoundStatus: report.crawl.notFoundStatus, notFoundHasLinks: report.crawl.notFoundHasLinks },
      checksCount: report.checks.length,
      mobile: report.mobile,
      contact: report.contact,
      failures,
    },
    null,
    2,
  ),
);
if (failures.length > 0) process.exitCode = 1;
