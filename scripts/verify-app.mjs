/**
 * Vérification réelle de l'espace client /app (étape 5) avec Playwright.
 * Usage : node scripts/verify-app.mjs   (serveur attendu sur BASE_URL, défaut http://localhost:3001)
 * Serveur lancé avec CLAIRMARK_RATE_LIMIT_IP_PER_HOUR=100 et CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN=0
 * pour autoriser deux audits successifs du même site de test.
 *
 * Parcours : protection des routes → inscription → ajout d'un site public (example.com) →
 * audit complet avec progression → rapport public, badge SVG → case du plan d'action cochée
 * puis rechargement → relance (anti-double-clic) → historique, courbe, comparaison →
 * déconnexion → /app/compte protégé puis retour après connexion → audit toujours là →
 * suppression du compte → plus d'accès. Captures 390 px et 1280 px dans shots/.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3001';
const SITE = process.env.APP_TEST_SITE || 'example.com';
const SHOTS = path.resolve('shots');
await fs.mkdir(SHOTS, { recursive: true });

const stamp = Date.now();
const email = `e2e-${stamp}@example.fr`;
const password = 'MotDePasse-E2E-2026';
const name = 'Camille E2E';

const browser = await chromium.launch();
const report = {
  base: BASE,
  site: SITE,
  email,
  journey: {},
  pages: [],
  screenshots: [],
  errors: [],
};

const steps = report.journey;

function attachErrorCollectors(page, bucket, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') bucket.push(`${label} console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => bucket.push(`${label} pageerror: ${err.message}`));
}

async function pageMetrics(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const overflowing = Array.from(document.querySelectorAll('body *'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > doc.clientWidth + 1;
      })
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')}`);
    return {
      url: location.pathname + location.search,
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 100) ?? null,
      viewport: doc.clientWidth,
      overflow: doc.scrollWidth - doc.clientWidth,
      overflowing,
    };
  });
}

async function shoot(page, name, label) {
  const errorsBefore = report.errors.length;
  const metrics = await pageMetrics(page);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
  report.screenshots.push(`shots/${name}.png`);
  report.pages.push({ name, label, errors: report.errors.slice(errorsBefore), ...metrics });
  return metrics;
}

/* ============================ Parcours principal =========================== */
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
const journeyErrors = [];
attachErrorCollectors(page, journeyErrors, 'parcours');

try {
  // 1. Protection des routes : /app sans session → /connexion?next=…
  await page.goto(`${BASE}/app/compte`, { waitUntil: 'domcontentloaded' });
  steps.routeGuardAnonymous = {
    landedOn: page.url().replace(BASE, ''),
    redirected: page.url().includes('/connexion?next='),
  };
  if (!steps.routeGuardAnonymous.redirected) throw new Error('Route /app non protégée sans session');

  // 2. Inscription
  await page.goto(`${BASE}/inscription`, { waitUntil: 'networkidle' });
  await page.fill('#signup-name', name);
  await page.fill('#signup-email', email);
  await page.fill('#signup-password', password);
  await page.fill('#signup-confirm', password);
  await page.click('[data-testid="signup-submit"]');
  await page.waitForURL(/\/app\/?$/, { timeout: 20000 });
  await page.waitForSelector('.cm-app__title', { timeout: 15000 });
  steps.signup = { ok: true, landedOn: page.url().replace(BASE, ''), title: await page.locator('.cm-app__title').innerText() };

  // Le mot de passe n'est jamais en clair côté client ni dans le stockage local.
  const leaked = await page.evaluate((pwd) => {
    const all = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.body.innerHTML;
    return all.includes(pwd);
  }, password);
  steps.signup.passwordLeakedInDomOrStorage = leaked;
  // Session gérée par Supabase Auth (@supabase/ssr) : cookies httpOnly nommés sb-…-auth-token(.N).
  const authCookies = (await context.cookies(BASE)).filter((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'));
  steps.signup.authCookieNames = authCookies.map((c) => c.name);
  steps.signup.cookieHttpOnly = authCookies.length > 0 && authCookies.every((c) => c.httpOnly);
  steps.signup.cookieSecure = authCookies.length > 0 && authCookies.every((c) => c.secure);

  // 3. Ajout d'un site + audit
  await page.fill('#add-site-url', SITE);
  await page.click('[data-testid="add-site-submit"]');
  await page.waitForURL(/\/app\/sites\/site_/, { timeout: 20000 });
  const sitePath = new URL(page.url()).pathname;
  const siteId = sitePath.split('/').pop();
  steps.addSite = { ok: true, siteId, sitePath };
  // La progression réelle s'affiche pendant l'audit (lecture, rendu, analyse, rapport).
  const phaseSeen = await page
    .waitForSelector('.cm-relaunch__phases li', { timeout: 10000 })
    .then(() => true)
    .catch(() => false);
  const relaunchDisabledDuringAudit = await page.locator(`[data-testid="relaunch-${siteId}"]`).isDisabled().catch(() => false);
  steps.auditProgress = { phaseSeen, relaunchDisabledDuringAudit };

  // Attente de la fin de l'audit : le score et le plan apparaissent après rafraîchissement.
  await page.waitForSelector('.cm-score__num', { timeout: 120000 });
  const firstScore = (await page.locator('.cm-score__num').innerText()).trim();
  steps.firstAudit = {
    completed: true,
    score: firstScore,
    gridLabelShown: await page
      .locator('body')
      .innerText()
      .then((t) => t.toLowerCase().includes('grille v2 · 23.12.2026')),
    historyRows: await page.locator('[data-testid="history-table"] tbody tr').count(),
  };

  // 4. Rapport public, badge, SVG
  await Promise.all([
    page.waitForURL(/\/rapport\/aud_/, { timeout: 20000 }),
    page.getByRole('link', { name: 'Voir le rapport public' }).first().click(),
  ]);
  const reportPath = new URL(page.url()).pathname;
  const reportHasScore = await page.locator('.cm-score__num, .cm-score__num').first().isVisible().catch(() => false);
  steps.publicReport = { path: reportPath, shown: true, scoreVisible: reportHasScore };
  await page.goBack({ waitUntil: 'networkidle' });
  await page.waitForSelector('.cm-score__num', { timeout: 20000 });

  // Téléchargement du SVG du badge
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.getByRole('link', { name: 'Télécharger le SVG' }).click(),
  ]);
  const svgName = download.suggestedFilename();
  const svgPath = await download.path();
  const svgContent = svgPath ? await fs.readFile(svgPath, 'utf8') : '';
  steps.badgeSvg = { filename: svgName, isSvg: svgName.endsWith('.svg') && svgContent.includes('<svg') };

  // Copie du badge
  await page.getByTestId('copy-badge').click();
  await page.waitForTimeout(400);
  const copyLabel = await page.getByTestId('copy-badge').innerText();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  steps.badgeCopy = { label: copyLabel, clipboardHasEmbed: clipboard.includes('<img') };

  // 5. Plan d'action : cocher la première case, recharger, vérifier la persistance
  const firstCheck = page.locator('input[type="checkbox"][data-testid^="check-"]').first();
  const checkTestId = await firstCheck.getAttribute('data-testid');
  const brakesCount = await page.locator('input[type="checkbox"][data-testid^="check-"]').count();
  // Attendre la réponse serveur (écriture Postgres Supabase) et la mise à jour du compteur.
  const checkResponse = page.waitForResponse((r) => r.url().includes('/checklist') && r.request().method() === 'POST', { timeout: 15000 });
  await firstCheck.check();
  const checkRes = await checkResponse;
  steps.checklistApiStatus = checkRes.status();
  await page
    .waitForFunction(
      () => {
        const el = document.querySelector('[data-testid="plan-progress"]');
        return el && !/^\s*0\s*\//.test(el.textContent ?? '');
      },
      null,
      { timeout: 10000 },
    )
    .catch(() => {});
  const progressAfterCheck = await page.locator('[data-testid="plan-progress"]').innerText();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.cm-score__num', { timeout: 20000 });
  const persisted = await page.locator(`input[data-testid="${checkTestId}"]`).isChecked();
  const progressAfterReload = await page.locator('[data-testid="plan-progress"]').innerText();
  steps.checklist = {
    checkTestId,
    brakesCount,
    progressAfterCheck,
    persistedAfterReload: persisted,
    progressAfterReload,
  };
  if (!persisted) throw new Error('Case du plan d’action non persistée après rechargement');

  // 6. Relance de l'audit : anti-double-clic + progression, puis historique et comparaison
  const relaunchBtn = page.locator(`[data-testid="relaunch-${siteId}"]`);
  await relaunchBtn.click();
  const disabledAfterClick = await relaunchBtn.isDisabled();
  // Second clic tenté pendant l'audit : doit rester sans effet (bouton désactivé).
  await relaunchBtn.click({ force: true }).catch(() => {});
  await page.waitForSelector('.cm-relaunch__phases li', { timeout: 10000 });
  const phaseDuringRelaunch = await page.locator('.cm-relaunch__phases li.is-current').innerText().catch(() => '');
  // Attendre la fin du second audit : la ligne d'historique « En cours » disparaît et la comparaison apparaît.
  await page.waitForFunction(
    (sid) => {
      const b = document.querySelector(`[data-testid="relaunch-${sid}"]`);
      return b && !b.disabled && !b.textContent?.includes('Audit en cours');
    },
    siteId,
    { timeout: 120000 },
  );
  await page.waitForSelector('.cm-compare', { timeout: 20000 });
  const historyRowsAfter = await page.locator('[data-testid="history-table"] tbody tr').count();
  const chartPresent = await page.locator('.cm-chart__line').count();
  const compareText = await page.locator('.cm-compare').innerText();
  steps.relaunch = {
    disabledAfterClick,
    phaseDuringRelaunch,
    historyRows: historyRowsAfter,
    chartPresent: chartPresent > 0,
    comparisonShown: compareText.includes('Pilier') && compareText.includes('Variation'),
    comparisonMentionsCompared: /critère[s]? comparé/.test(compareText),
    secondScore: (await page.locator('.cm-score__num').innerText()).trim(),
  };

  // 7. Captures à 390 px et 1280 px (dashboard, page site, compte) avec la session en cours
  const storagePath = path.join('/tmp', `clairmark-app-state-${stamp}.json`);
  await context.storageState({ path: storagePath });
  for (const vp of [
    { name: '390', width: 390, height: 844 },
    { name: '1280', width: 1280, height: 800 },
  ]) {
    const vpContext = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, storageState: storagePath });
    const vpPage = await vpContext.newPage();
    attachErrorCollectors(vpPage, report.errors, `vue-${vp.name}`);

    await vpPage.goto(`${BASE}/app`, { waitUntil: 'networkidle' });
    await vpPage.waitForSelector('.cm-app__title', { timeout: 15000 });
    await shoot(vpPage, `app-dashboard-${vp.name}`, 'Tableau de bord');

    await vpPage.goto(`${BASE}${sitePath}`, { waitUntil: 'networkidle' });
    await vpPage.waitForSelector('.cm-score__num', { timeout: 20000 });
    await shoot(vpPage, `app-site-${vp.name}`, 'Page site');

    await vpPage.goto(`${BASE}/app/compte`, { waitUntil: 'networkidle' });
    await vpPage.waitForSelector('.cm-app__title', { timeout: 15000 });
    await shoot(vpPage, `app-compte-${vp.name}`, 'Compte');

    if (vp.name === '390') {
      const mobileNavVisible = await vpPage.locator('.cm-bottomnav').isVisible();
      const activeBottom = await vpPage.locator('.cm-bottomnav__link.is-active').innerText();
      steps.mobileNav = { mobileNavVisible, activeBottom };
      const desktopSidebarVisible = await vpPage.locator('.cm-sidebar').isVisible();
      steps.mobileNav.desktopSidebarVisibleOnMobile = desktopSidebarVisible;
    } else {
      const sidebarVisible = await page.locator('.cm-sidebar').isVisible().catch(() => false);
      steps.desktopNav = { sidebarVisible, separateCheck: true };
    }
    await vpContext.close();
  }

  // Navigation desktop : barre latérale visible et état actif
  await page.goto(`${BASE}/app`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.cm-app__title', { timeout: 15000 });
  steps.desktopNav = {
    sidebarVisible: await page.locator('.cm-sidebar').isVisible(),
    activeLink: await page.locator('.cm-sidebar .cm-appnav__link.is-active').innerText(),
    bottomNavHidden: !(await page.locator('.cm-bottomnav').isVisible()),
  };

  // 8. Déconnexion, protection, reconnexion avec retour à la page demandée
  await page.locator('.cm-sidebar button[type="submit"]').click();
  await page.waitForURL(`${BASE}/`, { timeout: 15000 });
  steps.logout = { landHome: true };
  await page.goto(`${BASE}/app`, { waitUntil: 'domcontentloaded' });
  steps.logout.appRedirectsToLogin = page.url().includes('/connexion?next=');

  // Connexion avec retour à la page demandée (/app/compte)
  await page.goto(`${BASE}/app/compte`, { waitUntil: 'domcontentloaded' });
  const loginUrl = page.url();
  // Mauvais mot de passe : message générique, aucune indication sur l'e-mail
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'MauvaisMotDePasse-123');
  await page.click('[data-testid="login-submit"]');
  await page.waitForSelector('.cm-notice--error', { timeout: 10000 });
  const wrongPwdMessage = await page.locator('.cm-notice--error').innerText();
  // E-mail inconnu : même message générique
  await page.fill('#login-email', `inconnu-${stamp}@example.fr`);
  await page.fill('#login-password', 'MauvaisMotDePasse-123');
  await page.click('[data-testid="login-submit"]');
  await page.waitForTimeout(600);
  const wrongEmailMessage = await page.locator('.cm-notice--error').innerText();

  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await page.click('[data-testid="login-submit"]');
  await page.waitForURL(/\/app\/compte/, { timeout: 20000 });
  steps.login = {
    redirectUrl: loginUrl.replace(BASE, ''),
    returnedToRequestedPage: new URL(page.url()).pathname === '/app/compte',
    genericErrors: {
      wrongPassword: wrongPwdMessage,
      unknownEmail: wrongEmailMessage,
      identical: wrongPwdMessage === wrongEmailMessage,
      revealsExistence: /existe|inconnu|introuvable|pas de compte/i.test(wrongEmailMessage),
    },
  };

  // L'audit et l'historique sont toujours là
  await page.goto(`${BASE}${sitePath}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.cm-score__num', { timeout: 20000 });
  steps.afterLogin = {
    score: (await page.locator('.cm-score__num').innerText()).trim(),
    historyRows: await page.locator('[data-testid="history-table"] tbody tr').count(),
    chartPresent: (await page.locator('.cm-chart__line').count()) > 0,
  };

  // 9. Suppression du compte (RGPD)
  await page.goto(`${BASE}/app/compte`, { waitUntil: 'networkidle' });
  await page.fill('#delete-confirm', 'SUPPRIMER');
  await page.fill('#delete-password', password);
  await page.click('[data-testid="delete-account-submit"]');
  // Suppression réelle : Postgres + Supabase Storage + Supabase Auth (clé secrète).
  await page.waitForURL(/\/\?compte=supprime/, { timeout: 60000 });
  steps.deleteAccount = { landedOn: page.url().replace(BASE, '') };

  // Plus aucun accès : /app redirige, la page site redirige, l'ancien compte ne peut plus se connecter
  await page.goto(`${BASE}/app`, { waitUntil: 'domcontentloaded' });
  steps.deleteAccount.appRedirects = page.url().includes('/connexion?next=');
  await page.goto(`${BASE}${sitePath}`, { waitUntil: 'domcontentloaded' });
  steps.deleteAccount.siteRedirects = page.url().includes('/connexion?next=');
  await page.goto(`${BASE}/connexion`, { waitUntil: 'networkidle' });
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await page.click('[data-testid="login-submit"]');
  await page.waitForSelector('.cm-notice--error', { timeout: 10000 });
  steps.deleteAccount.loginAfterDeletion = {
    blocked: page.url().includes('/connexion'),
    message: await page.locator('.cm-notice--error').innerText(),
  };
} catch (error) {
  steps.fatalError = error instanceof Error ? error.message : String(error);
  report.errors.push(`parcours: ${steps.fatalError}`);
  await page.screenshot({ path: path.join(SHOTS, 'app-e2e-failure.png'), fullPage: true }).catch(() => {});
} finally {
  report.errors.push(...journeyErrors);
  await context.close();
}

/* ===================== Captures publiques 390 px / 1280 px ================== */
for (const vp of [
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
]) {
  const pubContext = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  const pubPage = await pubContext.newPage();
  attachErrorCollectors(pubPage, report.errors, `public-${vp.name}`);
  await pubPage.goto(`${BASE}/connexion`, { waitUntil: 'networkidle' });
  await pubPage.waitForSelector('#login-email', { timeout: 15000 });
  await shoot(pubPage, `app-connexion-${vp.name}`, 'Connexion');
  await pubPage.goto(`${BASE}/inscription`, { waitUntil: 'networkidle' });
  await pubPage.waitForSelector('#signup-email', { timeout: 15000 });
  await shoot(pubPage, `app-inscription-${vp.name}`, 'Inscription');
  await pubContext.close();
}

await browser.close();

report.summary = {
  journeyErrors: report.errors,
  pagesWithOverflow: report.pages.filter((p) => p.overflow > 1).map((p) => ({ name: p.name, overflow: p.overflow, overflowing: p.overflowing })),
  pagesWithConsoleErrors: report.pages.filter((p) => p.errors.length > 0).map((p) => ({ name: p.name, errors: p.errors })),
  screenshots: report.screenshots.length,
  fatal: steps.fatalError ?? null,
};
console.log(JSON.stringify(report, null, 2));
process.exitCode = steps.fatalError || report.summary.pagesWithOverflow.length > 0 || report.errors.length > 0 ? 1 : 0;
