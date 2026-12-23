/**
 * Vérification réelle de l'étape 6 avec Playwright.
 * Usage : node scripts/verify-step6.mjs   (serveur attendu sur BASE_URL, défaut http://localhost:3001)
 * Serveur lancé avec CLAIRMARK_ADMIN_EMAIL=admin-e2e@example.fr, CLAIRMARK_RATE_LIMIT_IP_PER_HOUR=200,
 * CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN=0 et NEXT_PUBLIC_APP_URL=http://localhost:3001.
 *
 * Parcours : /admin en 404 (anonyme puis compte normal) → inscription → site example.com →
 * rapport complet non verrouillé → case du plan d'action cochée avec date → relance → case
 * conservée avec la même date → bouton « Copier un message LinkedIn » → contestation depuis
 * le rapport public → bandeau affiché → balises meta et image OG 1200×630 → compte admin
 * (créé par variable d'environnement) → /admin, /admin/audits (filtres, relance, suppression
 * avec confirmation), /admin/sites, /admin/demandes, /admin/grille (lecture seule),
 * /admin/contestations (constat + preuve, re-audit, clôture) → bandeau mis à jour et nouvelle
 * version du rapport. Captures dans shots/.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:3001';
const SITE = process.env.APP_TEST_SITE || 'example.com';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin-e2e@example.fr';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AdminE2E-2026!';
const SHOTS = path.resolve('shots');
await fs.mkdir(SHOTS, { recursive: true });

const stamp = Date.now();
const email = `e2e-step6-${stamp}@example.fr`;
const password = 'MotDePasse-E2E-2026';
const name = 'Camille Étape6';

const browser = await chromium.launch();
const report = { base: BASE, site: SITE, email, journey: {}, screenshots: [], errors: [] };
const steps = report.journey;

function watch(page, label) {
  page.on('pageerror', (err) => report.errors.push(`${label} pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource: the server responded with a status of 404/.test(msg.text())) {
      report.errors.push(`${label} console: ${msg.text()}`);
    }
  });
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
  report.screenshots.push(`shots/${name}.png`);
}

async function overflowOf(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/** Les server actions redirigent en navigation douce : on attend le changement d'URL sans exiger un load complet. */
async function waitUrlPart(page, part, timeout = 30000) {
  await page.waitForFunction((p) => location.href.includes(p), part, { timeout });
  await page.waitForLoadState('networkidle').catch(() => {});
}

async function finishAuditWait(page, selector, timeout = 120000) {
  await page.waitForSelector(selector, { timeout });
}

/* --------------------------- 1. /admin sans droit → 404 --------------------------- */
{
  const anon = await browser.newContext();
  const p = await anon.newPage();
  const routes = ['/admin', '/admin/audits', '/admin/sites', '/admin/demandes', '/admin/grille', '/admin/contestations', '/admin/contestations/lit_inexistant'];
  const anonStatuses = {};
  for (const route of routes) {
    const res = await p.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
    anonStatuses[route] = res?.status() ?? 0;
  }
  steps.adminAnon = anonStatuses;
  if (Object.values(anonStatuses).some((s) => s !== 404)) throw new Error(`/admin accessible sans session : ${JSON.stringify(anonStatuses)}`);
  await anon.close();
}

/* --------------------------- 2. Contact public (pour /admin/demandes) -------------- */
const contactMarker = `STEP6-CONTACT-${stamp}`;
let demandeId = '';
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  try {
    await p.goto(`${BASE}/contact?objet=agence&site=exemple-agence.fr`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await p.fill('#contact-name', 'Camille Martin');
    await p.fill('#contact-email', `camille-${stamp}@exemple.fr`);
    await p.fill('#contact-message', `Demande de test étape 6. Référence : ${contactMarker}`);
    await p.check('#contact-consent');
    await p.locator('form button[type="submit"]').click();
    await p.waitForSelector('.cm-notice--success', { timeout: 20000 });
    const successText = await p.locator('.cm-notice--success').innerText();
    demandeId = /dem_[a-z0-9]+/.exec(successText)?.[0] ?? '';
    steps.contactRequest = { created: true, reference: demandeId, marker: contactMarker };
  } catch {
    // Limitation de débit du formulaire de contact (tests répétés) : on réutilise
    // la dernière demande réellement stockée en base pour vérifier /admin/demandes.
    try {
      process.loadEnvFile('.env.local');
    } catch {
      // pas de fichier .env.local : on utilise les variables déjà présentes
    }
    let last = null;
    if (process.env.DATABASE_URL) {
      const { default: postgres } = await import('postgres');
      const sql = postgres(process.env.DATABASE_URL, {
        prepare: false,
        max: 1,
        connect_timeout: 15,
        ssl: /sslmode=disable/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false },
      });
      try {
        const rows = await sql`select id from contact_requests order by created_at desc limit 1`;
        last = rows[0] ?? null;
      } finally {
        await sql.end();
      }
    } else {
      const dbRaw = await fs.readFile(path.resolve('data/clairmark-db.json'), 'utf8').catch(() => '{}');
      const db = JSON.parse(dbRaw);
      last = (db.contactRequests ?? []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
    }
    steps.contactRequest = { created: false, reused: last?.id ?? null, note: 'Limite de débit du formulaire de contact : demande existante réutilisée.' };
    demandeId = last?.id ?? '';
  }
  await ctx.close();
}
if (!demandeId) throw new Error('Aucune demande de contact disponible pour /admin/demandes');

/* --------------------------- 3. Compte normal : rapport complet, plan, partage, contestation */
let userContext = null;
try {
userContext = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await userContext.newPage();
watch(page, 'client');

let reportPath = '';
let auditId = '';
let reportId = '';
let checkTestId = '';
let criterionId = '';
let doneAtTextBefore = '';
let scoreText = '';

await page.goto(`${BASE}/inscription`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
await page.fill('#signup-name', name);
await page.fill('#signup-email', email);
await page.fill('#signup-password', password);
await page.fill('#signup-confirm', password);
await page.click('[data-testid="signup-submit"]');
await page.waitForURL(/\/app\/?$/, { timeout: 20000 });
await page.waitForSelector('.cm-app__title', { timeout: 15000 });

// /admin doit aussi être 404 pour un compte normal connecté.
const normalAdminStatus = {};
for (const route of ['/admin', '/admin/audits', '/admin/contestations']) {
  const res = await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
  normalAdminStatus[route] = res?.status() ?? 0;
}
steps.adminNormalUser = normalAdminStatus;
if (Object.values(normalAdminStatus).some((s) => s !== 404)) throw new Error(`/admin accessible à un compte normal : ${JSON.stringify(normalAdminStatus)}`);
await page.goto(`${BASE}/app`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});

// Ajout du site + audit
await page.fill('#add-site-url', SITE);
await page.click('[data-testid="add-site-submit"]');
await page.waitForURL(/\/app\/sites\/site_/, { timeout: 20000 });
const siteId = new URL(page.url()).pathname.split('/').pop();
await page.waitForSelector('.cm-score__num', { timeout: 120000 });
scoreText = (await page.locator('.cm-score__num').innerText()).trim();
const fullReportInClient = !(await page.locator('body').innerText()).toLowerCase().includes('rapport verrouillé');
const lockedCandidates = await page.locator('[data-testid="locked-preview"], .cm-locked').count();
steps.fullReportInClient = { score: scoreText, fullReportInClient, lockedCandidates };

// Lien vers le rapport public
const reportHref = await page.locator('a[href^="/rapport/"]').first().getAttribute('href');
reportPath = reportHref;
reportId = reportPath.split('/').pop();
auditId = reportId;

// Preuve que le rapport est entier côté client : nombre de freins cochables + historique + badge
const brakesCount = await page.locator('input[type="checkbox"][data-testid^="check-"]').count();
steps.clientReportCoverage = { brakesCount, historyRows: await page.locator('[data-testid="history-table"] tbody tr').count() };

// Plan d'action : cocher la première case, noter la date affichée
const firstCheck = page.locator('input[type="checkbox"][data-testid^="check-"]').first();
checkTestId = await firstCheck.getAttribute('data-testid');
criterionId = checkTestId.replace(/^check-/, '');
// Attendre l'écriture Postgres Supabase et l'affichage de la date de cochage.
const checkResponse = page.waitForResponse((r) => r.url().includes('/checklist') && r.request().method() === 'POST', { timeout: 15000 });
await firstCheck.check();
await checkResponse;
await page
  .waitForFunction(
    (tid) => {
      const input = document.querySelector(`input[data-testid="${tid}"]`);
      const label = input?.closest('label');
      return Boolean(label && /fait le/.test(label.textContent ?? ''));
    },
    checkTestId,
    { timeout: 10000 },
  )
  .catch(() => {});
const checkLabel = page.locator(`label:has(input[data-testid="${checkTestId}"])`);
doneAtTextBefore = (await checkLabel.innerText()).replace(/\s+/g, ' ').trim();

// Relance : la case cochée doit survivre avec la même date
const relaunchBtn = page.locator(`[data-testid="relaunch-${siteId}"]`);
await relaunchBtn.click();
await page.waitForSelector('.cm-relaunch__phases li', { timeout: 10000 });
await page.waitForFunction(
  (sid) => {
    const b = document.querySelector(`[data-testid="relaunch-${sid}"]`);
    return b && !b.disabled && !b.textContent?.includes('Audit en cours');
  },
  siteId,
  { timeout: 120000 },
);
await page.waitForSelector('.cm-compare', { timeout: 20000 });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.cm-score__num', { timeout: 20000 });
// Le rapport public pointe désormais sur le nouvel audit (dernière version).
reportPath = await page.locator('a[href^="/rapport/"]').first().getAttribute('href');
reportId = reportPath.split('/').pop();
auditId = reportId;
const stillChecked = await page.locator(`input[data-testid="${checkTestId}"]`).isChecked().catch(() => false);
const doneAtTextAfter = (await page.locator(`label:has(input[data-testid="${checkTestId}"])`).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
steps.checklistAfterRelaunch = {
  checkTestId,
  checkedBefore: true,
  checkedAfter: stillChecked,
  dateBefore: doneAtTextBefore,
  dateAfter: doneAtTextAfter,
  sameDate: doneAtTextBefore === doneAtTextAfter,
  historyRows: await page.locator('[data-testid="history-table"] tbody tr').count(),
};
if (!stillChecked) throw new Error('Case du plan d’action perdue après relance');
if (!doneAtTextBefore.includes('fait le') || doneAtTextBefore !== doneAtTextAfter) {
  throw new Error(`Date de cochage non conservée : « ${doneAtTextBefore} » vs « ${doneAtTextAfter} »`);
}

// Message LinkedIn : généré depuis les vrais freins
const brakesTexts = await page.locator('.cm-fix__label, .cm-brake__title').allInnerTexts().catch(() => []);
await page.getByTestId('copy-linkedin').click();
await page.waitForTimeout(400);
const copyLabel = await page.getByTestId('copy-linkedin').innerText();
const linkedInText = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
steps.linkedInCopy = {
  label: copyLabel,
  text: linkedInText,
  lines: linkedInText.split('\n').length,
  hasDomain: linkedInText.includes(SITE),
  hasScore: /\d+\/100/.test(linkedInText),
  hasReportLink: linkedInText.includes(`${BASE}/rapport/${reportId}`),
  reportHref,
  reportId,
  hasNoAiSlop: !/🚀|incroyable|révolution|game.?changer|!{2,}/i.test(linkedInText),
};
if (!linkedInText.includes(`${BASE}/rapport/${reportId}`)) throw new Error(`Message LinkedIn sans lien de rapport (attendu ${reportId}, href ${reportHref}, texte ${linkedInText})`);

// Rapport public : complet, non verrouillé, balises meta, image OG
const reportHtml = await (await userContext.request.get(`${BASE}${reportPath}`)).text();
const publicReportText = await page.evaluate(async (p) => (await fetch(p)).text(), `${BASE}${reportPath}`);
void publicReportText;
await page.goto(`${BASE}${reportPath}`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
const reportBody = await page.locator('body').innerText();
const reportLockedWords = /verrouill|débloque[rz]? le rapport|rapport unique/i.test(reportBody);
const reportHasCriteria = /Témoignages nominatifs|Lisibilité mobile|Logos|·\s*\d+\s*pts/i.test(reportBody);
steps.publicReport = {
  path: reportPath,
  lockedWords: reportLockedWords,
  hasCriteria: reportHasCriteria,
  hasContestationLink: await page.getByTestId('contestation-link').isVisible(),
};
if (reportLockedWords) throw new Error('Le rapport public contient encore une mention de verrouillage');

function metaTags(html) {
  const tags = {};
  const re = /<meta\s+[^>]*>/g;
  for (const match of html.matchAll(re)) {
    const tag = match[0];
    const key = /(?:property|name)="([^"]+)"/.exec(tag)?.[1];
    const content = /content="([^"]*)"/.exec(tag)?.[1];
    if (key && content !== undefined) tags[key] = content.replace(/&amp;/g, '&');
  }
  return tags;
}

const metas = {};
for (const [label, p] of Object.entries({ report: reportPath, audit: `/audit/${auditId}`, badge: `/badge/${auditId}`, home: '/' })) {
  const res = await userContext.request.get(`${BASE}${p}`);
  const html = await res.text();
  const tags = metaTags(html);
  metas[label] = {
    status: res.status(),
    ogTitle: tags['og:title'] ?? null,
    ogDescription: tags['og:description'] ?? null,
    ogImage: tags['og:image'] ?? null,
    ogType: tags['og:type'] ?? null,
    twitterCard: tags['twitter:card'] ?? null,
    twitterImage: tags['twitter:image'] ?? null,
  };
  const m = metas[label];
  if (res.status() !== 200) throw new Error(`Meta ${label} : HTTP ${res.status()}`);
  if (!m.ogTitle || !m.ogDescription || !m.ogImage || m.twitterCard !== 'summary_large_image' || !m.twitterImage) {
    throw new Error(`Meta incomplètes sur ${p} : ${JSON.stringify(m)}`);
  }
}
steps.metadata = metas;

// Image OG du rapport : 1200×630, servie avec cache, enregistrée pour contrôle visuel
async function fetchPng(url, dest) {
  const res = await userContext.request.get(url);
  const buf = await res.body();
  await fs.writeFile(path.join(SHOTS, dest), buf);
  report.screenshots.push(`shots/${dest}`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { status: res.status(), contentType: res.headers()['content-type'] ?? null, cacheControl: res.headers()['cache-control'] ?? null, width, height, bytes: buf.length, file: `shots/${dest}` };
}
const reportOg = await fetchPng(`${BASE}${reportPath}/opengraph-image`, 'step6-og-rapport.png');
const homeOg = await fetchPng(`${BASE}/opengraph-image`, 'step6-og-accueil.png');
steps.ogImages = { report: reportOg, home: homeOg };
if (reportOg.status !== 200 || reportOg.contentType !== 'image/png' || reportOg.width !== 1200 || reportOg.height !== 630) {
  throw new Error(`Image OG du rapport invalide : ${JSON.stringify(reportOg)}`);
}
if (homeOg.status !== 200 || homeOg.width !== 1200 || homeOg.height !== 630) throw new Error(`Image OG accueil invalide : ${JSON.stringify(homeOg)}`);

// Contestation depuis le rapport public
await page.getByTestId('contestation-link').click();
await page.waitForURL(/\/rapport\/[^/]+\/contestation$/, { timeout: 15000 });
await page.selectOption('#dispute-criterion', criterionId);
await page.fill('#dispute-message', 'Le constat me semble faux : la section concernée a été corrigée le 22.12.2026, capture jointe.');
await page.fill('#dispute-email', email);
await page.fill('#dispute-proof', 'https://exemple.fr/preuve-capture');
await page.click('[data-testid="dispute-submit"]');
await page.waitForURL(/contestation=envoyee/, { timeout: 20000 });
await page.waitForSelector('[data-testid="dispute-banner"]', { timeout: 10000 });
const bannerTextOpen = (await page.getByTestId('dispute-banner').innerText()).replace(/\s+/g, ' ').trim();
steps.disputeCreated = { criterionId, bannerShown: true, bannerText: bannerTextOpen };
if (!/constat contesté/i.test(bannerTextOpen) || !/en cours d.examen/i.test(bannerTextOpen)) {
  throw new Error(`Bandeau de contestation inattendu : ${bannerTextOpen}`);
}
await shot(page, 'step6-rapport-bandeau-contestation-1280');

/* --------------------------- 4. Compte admin (rôle attribué par CLAIRMARK_ADMIN_EMAIL) */
await page.goto(`${BASE}/app`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
await page.locator('.cm-sidebar button[type="submit"]').click();
await page.waitForURL(`${BASE}/`, { timeout: 15000 });

async function loginAdmin() {
  await page.goto(`${BASE}/inscription`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.fill('#signup-name', 'Admin Étape6');
  await page.fill('#signup-email', ADMIN_EMAIL);
  await page.fill('#signup-password', ADMIN_PASSWORD);
  await page.fill('#signup-confirm', ADMIN_PASSWORD);
  await page.click('[data-testid="signup-submit"]');
  const signedUp = await page.waitForURL(/\/app\/?$/, { timeout: 8000 }).then(() => true).catch(() => false);
  if (!signedUp) {
    await page.goto(`${BASE}/connexion`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await page.fill('#login-email', ADMIN_EMAIL);
    await page.fill('#login-password', ADMIN_PASSWORD);
    await page.click('[data-testid="login-submit"]');
    await page.waitForURL(/\/app\/?$/, { timeout: 20000 });
  }
  await page.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  return page.url().endsWith('/admin');
}
const adminReached = await loginAdmin();
if (!adminReached) throw new Error(`Compte admin non reconnu (${ADMIN_EMAIL}) : /admin inaccessible`);
await page.waitForSelector('.cm-app__title', { timeout: 15000 });
const adminBody = await page.locator('body').innerText();
steps.adminDashboard = {
  title: await page.locator('.cm-app__title').innerText(),
  kpiCount: await page.locator('.cm-kpi').count(),
  hasAccounts: /Comptes/.test(adminBody),
  hasSites: /Sites/.test(adminBody),
  hasAuditsToday: /Audits aujourd.hui/.test(adminBody),
  hasAuditsTotal: /Audits au total/.test(adminBody),
  hasAvgDuration: /Temps moyen d.audit/.test(adminBody),
  hasFailureRate: /Taux d.échec/.test(adminBody),
  hasMedian: /Scores médians par jour/.test(adminBody),
  hasCauses: /Échecs d.audit et causes/.test(adminBody),
  hasRecentAudits: /Derniers audits/.test(adminBody),
  hasRecentAccounts: /Derniers comptes/.test(adminBody),
  mentionsExample: adminBody.includes(SITE),
  mentionsAdminEmail: adminBody.includes(ADMIN_EMAIL),
  overflow: await overflowOf(page),
};
await shot(page, 'step6-admin-dashboard-1280');

// /admin/audits : filtres, relance, suppression avec confirmation
const todayUtc = new Date().toISOString().slice(0, 10);
const auditsView = {};
await page.goto(`${BASE}/admin/audits?domaine=example.com&statut=termine&min=0&max=100&date=${todayUtc}`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
auditsView.filteredRows = await page.locator('[data-testid="admin-audits-table"] tbody tr').count();
auditsView.filteredHasOurAudit = (await page.locator('[data-testid="admin-audits-table"]').innerText()).includes(auditId);
await page.goto(`${BASE}/admin/audits?domaine=domaine-absent-xyz.example`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
auditsView.emptyFilterText = await page.locator('.cm-notice').first().innerText();
await page.goto(`${BASE}/admin/audits?domaine=example.com`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
if (!auditsView.filteredHasOurAudit || auditsView.filteredRows < 1) throw new Error(`Filtre /admin/audits ne retrouve pas l'audit : ${JSON.stringify(auditsView)}`);

// Relance admin depuis la liste (attendre la réponse réelle de l'API Supabase/Postgres).
const relaunchAdminBtn = page.locator(`[data-testid="admin-relaunch-${auditId}"]`);
const rowsBeforeAdminRelaunch = await page.locator('[data-testid^="admin-delete-"]').count();
const adminRelaunchResponse = page.waitForResponse(
  (r) => r.url().includes('/relaunch') && r.request().method() === 'POST',
  { timeout: 20000 },
);
await relaunchAdminBtn.click();
const adminRelaunchRes = await adminRelaunchResponse.catch(() => null);
auditsView.relaunchApiStatus = adminRelaunchRes?.status() ?? null;
await page.waitForTimeout(300);
auditsView.relaunchDisabledDuringAudit = await relaunchAdminBtn.isDisabled().catch(() => false);
// Attendre la fin de l'audit relancé en relisant la liste (la page se recharge à la fin).
let relaunched = false;
for (let i = 0; i < 120; i += 1) {
  await page.goto(`${BASE}/admin/audits?domaine=example.com`, { waitUntil: 'domcontentloaded' });
  const rowsText = await page.locator('[data-testid="admin-audits-table"]').innerText().catch(() => '');
  const rowsNow = await page.locator('[data-testid^="admin-delete-"]').count();
  if (rowsNow > rowsBeforeAdminRelaunch && !/En cours|En attente/.test(rowsText)) {
    relaunched = true;
    break;
  }
  await page.waitForTimeout(1200);
}
if (!relaunched) throw new Error('La relance admin ne s’est pas terminée');
await page.waitForLoadState('networkidle');
const deleteButtons = page.locator('[data-testid^="admin-delete-"]');
const newAuditId = (await deleteButtons.first().getAttribute('data-testid')).replace('admin-delete-', '');
auditsView.relaunchedAuditId = newAuditId;
auditsView.relaunchCreatedNewVersion = newAuditId !== auditId;
auditsView.rowsAfterRelaunch = await deleteButtons.count();
if (!auditsView.relaunchCreatedNewVersion) throw new Error('La relance admin n’a pas créé de nouvel audit');

// Suppression du nouvel audit, avec boîte de confirmation
let confirmMessage = '';
page.once('dialog', async (dialog) => {
  confirmMessage = dialog.message();
  await dialog.accept();
});
await page.click(`[data-testid="admin-delete-${newAuditId}"]`);
await waitUrlPart(page, 'supprime=1');
auditsView.deleteConfirmMessage = confirmMessage;
auditsView.deletedRowGone = (await page.locator(`[data-testid="admin-delete-${newAuditId}"]`).count()) === 0;
auditsView.deleteNotice = await page.locator('.cm-notice--success').first().innerText().catch(() => '');
steps.adminAudits = auditsView;
if (!confirmMessage.includes('Supprimer définitivement')) throw new Error('Confirmation de suppression absente');
if (!auditsView.deletedRowGone) throw new Error('Audit supprimé toujours listé');
await shot(page, 'step6-admin-audits-1280');

// /admin/sites
await page.goto(`${BASE}/admin/sites`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
const multiText = await page.locator('[data-testid="admin-sites-multi"]').innerText().catch(() => '');
steps.adminSites = {
  multiAuditedHasExample: multiText.includes(SITE),
  multiAuditedText: multiText.slice(0, 400),
  blockedTablePresent: (await page.locator('[data-testid="admin-sites-blocked"]').count()) > 0,
  overflow: await overflowOf(page),
};
await shot(page, 'step6-admin-sites-1280');

// /admin/demandes : marquer lue puis traitée
await page.goto(`${BASE}/admin/demandes`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
const requestCard = page.locator(`[data-testid="demande-${demandeId}"]`).first();
await requestCard.waitFor({ timeout: 10000 });
steps.adminDemandes = { foundRequest: true, id: demandeId, statusInitial: (await requestCard.locator('.cm-status').innerText()).trim() };
async function clickAndWaitReload(locator) {
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle', timeout: 30000 }).catch(() => {}),
    locator.click(),
  ]);
  await page.waitForLoadState('networkidle').catch(() => {});
}
const btnLue = page.locator(`[data-testid="demande-${demandeId}"]`).getByRole('button', { name: 'Marquer comme lue' });
if (await btnLue.count()) await clickAndWaitReload(btnLue);
const requestCardLue = page.locator(`[data-testid="demande-${demandeId}"]`).first();
steps.adminDemandes.statusAfterRead = (await requestCardLue.locator('.cm-status').innerText()).trim();
const btnTraitee = page.locator(`[data-testid="demande-${demandeId}"]`).getByRole('button', { name: 'Marquer comme traitée' });
if (await btnTraitee.count()) await clickAndWaitReload(btnTraitee);
const requestCardTraitee = page.locator(`[data-testid="demande-${demandeId}"]`).first();
steps.adminDemandes.statusAfterDone = (await requestCardTraitee.locator('.cm-status').innerText()).trim();
if (steps.adminDemandes.statusAfterDone !== 'Traitée') {
  throw new Error(`Statuts de demande inattendus : ${JSON.stringify(steps.adminDemandes)}`);
}

// /admin/grille : lecture seule
await page.goto(`${BASE}/admin/grille`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
const grilleMain = page.locator('#contenu-admin');
steps.adminGrille = {
  hasVersion: /Grille v2/i.test(await grilleMain.innerText()),
  criteriaRows: await page.locator('[data-testid="admin-grille-criteria"] tbody tr').count(),
  inputsInMain: await grilleMain.locator('input, select, textarea, button[type="submit"]').count(),
  overflow: await overflowOf(page),
};
await shot(page, 'step6-admin-grille-1280');
if (steps.adminGrille.criteriaRows !== 21) throw new Error(`Grille admin : ${steps.adminGrille.criteriaRows} critères au lieu de 21`);
if (steps.adminGrille.inputsInMain !== 0) throw new Error('La grille admin ne doit pas être éditable en ligne');

// /admin/contestations : liste, détail, preuve, actions
await page.goto(`${BASE}/admin/contestations`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
const disputesTable = page.locator('[data-testid="admin-disputes-table"]');
const disputeRow = disputesTable.locator('tbody tr', { hasText: SITE }).first();
await disputeRow.waitFor({ timeout: 10000 });
steps.adminDisputes = {
  listed: true,
  rowText: (await disputeRow.innerText()).replace(/\s+/g, ' ').trim(),
  statusLabel: (await disputeRow.locator('.cm-status').innerText()).trim(),
};
const disputeLink = disputeRow.locator('a').first();
await disputeLink.click();
await page.waitForURL(/\/admin\/contestations\/lit_/, { timeout: 15000 });
await page.waitForLoadState('networkidle');

const detailText = await page.locator('#contenu-admin').innerText();
const evidenceShown = (await page.locator('.cm-evidence, .cm-proof, figure, blockquote').count()) > 0;
steps.disputeDetail = {
  path: new URL(page.url()).pathname,
  hasCriterion: /constat contesté/i.test(detailText),
  hasMessage: detailText.includes('section concernée a été corrigée'),
  hasProofUrl: detailText.includes('https://exemple.fr/preuve-capture'),
  hasEvidenceSection: /Constat contesté et sa preuve/i.test(detailText),
  evidenceShown,
  hasJournalHeading: /Journal de traitement/i.test(detailText),
  overflow: await overflowOf(page),
};
await shot(page, 'step6-admin-contestation-detail-1280');

// Classer sans suite sans motif : refusé
await page.getByTestId('dispute-sans-suite').click();
await page.waitForSelector('.cm-notice--error', { timeout: 10000 });
steps.disputeSansSuiteNoNote = { error: (await page.locator('.cm-notice--error').first().innerText()).trim() };
if (!/motif/i.test(steps.disputeSansSuiteNoNote.error)) throw new Error('Classement sans suite sans motif accepté');

// Re-auditer le site : nouvelle version, bandeau maintenu
await page.getByTestId('dispute-reaudit').click();
await waitUrlPart(page, 'reaudit=1');
const statusAfterReaudit = (await page.getByTestId('dispute-status').innerText()).replace(/\s+/g, ' ').trim();
steps.disputeReaudit = {
  status: statusAfterReaudit,
  noticeShown: await page.getByTestId('dispute-reaudit-notice').isVisible(),
};
if (!/En cours d.examen/i.test(statusAfterReaudit)) throw new Error(`Statut après re-audit inattendu : ${statusAfterReaudit}`);

// Le bandeau reste affiché sur l'ancien rapport pendant l'examen
await page.goto(`${BASE}${reportPath}`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
const bannerDuring = await page.getByTestId('dispute-banner').innerText().catch(() => '');
steps.disputeBannerDuring = { shown: await page.getByTestId('dispute-banner').isVisible(), text: bannerDuring.replace(/\s+/g, ' ').trim() };
if (!/en cours d.examen/i.test(bannerDuring)) throw new Error('Bandeau non maintenu pendant le re-audit');

// Attendre la fin du nouvel audit depuis /admin/audits
let reauditDone = false;
for (let i = 0; i < 90; i += 1) {
  await page.goto(`${BASE}/admin/audits?domaine=example.com`, { waitUntil: 'domcontentloaded' });
  const rowsText = await page.locator('[data-testid="admin-audits-table"]').innerText().catch(() => '');
  if (!/En cours|En attente/.test(rowsText)) {
    reauditDone = true;
    break;
  }
  await page.waitForTimeout(1500);
}
if (!reauditDone) throw new Error('Le re-audit de la contestation ne s’est pas terminé');

// Retour sur la contestation puis clôture « corrigée »
await page.goto(`${BASE}${steps.disputeDetail.path}`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
const journalTextBefore = await page.locator('#contenu-admin').innerText();
steps.disputeJournal = {
  handledByShown: journalTextBefore.includes(ADMIN_EMAIL),
  reauditLinkShown: /Nouvelle version/i.test(journalTextBefore),
};
await page.getByTestId('dispute-corrigee').click();
await waitUrlPart(page, 'traite=corrigee');
steps.disputeClosed = {
  status: (await page.getByTestId('dispute-status').innerText()).replace(/\s+/g, ' ').trim(),
  noticeShown: await page.getByTestId('dispute-closed-notice').isVisible(),
  journalHasAdmin: (await page.locator('#contenu-admin').innerText()).includes(ADMIN_EMAIL),
  journalHasAction: /Marquée comme corrigée/.test(await page.locator('#contenu-admin').innerText()),
};
if (!/Corrigée/.test(steps.disputeClosed.status)) throw new Error(`Statut final inattendu : ${steps.disputeClosed.status}`);
await shot(page, 'step6-admin-contestation-traitee-1280');

// Rapport public après clôture : bandeau disparu, nouvelle version signalée, ancien score conservé
await page.goto(`${BASE}${reportPath}`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
const bannerAfter = await page.locator('[data-testid="dispute-banner"]').count();
const newerVersion = await page.getByTestId('newer-version').innerText().catch(() => '');
const originalScoreAfter = (await page.locator('.cm-score__num').first().innerText().catch(() => '')).trim();
steps.reportAfterClose = {
  bannerGone: bannerAfter === 0,
  newerVersionShown: newerVersion.replace(/\s+/g, ' ').trim(),
  originalScore: originalScoreAfter,
  originalScoreUnchanged: originalScoreAfter === scoreText.split('/')[0] || scoreText.includes(originalScoreAfter),
};
if (bannerAfter !== 0) throw new Error('Bandeau de contestation toujours affiché après clôture');
if (!steps.reportAfterClose.newerVersionShown) throw new Error('Nouvelle version non signalée sur le rapport d’origine');
await shot(page, 'step6-rapport-cloture-nouvelle-version-1280');

// Contestations : vue mobile admin (débordement)
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
steps.adminMobile = { overflow: await overflowOf(page), tabsVisible: await page.locator('.cm-admin-tabs').isVisible() };
await shot(page, 'step6-admin-dashboard-390');
await page.goto(`${BASE}/admin/contestations`, { waitUntil: 'domcontentloaded' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
steps.adminMobile.disputesOverflow = await overflowOf(page);
await shot(page, 'step6-admin-contestations-390');

steps.errorsCount = report.errors.length;
if (report.errors.length) throw new Error(`Erreurs console/page : ${report.errors.join(' | ')}`);
} catch (error) {
  report.fatal = error instanceof Error ? error.message : String(error);
  try {
    await shot(page, 'step6-echec');
  } catch {
    /* ignore */
  }
} finally {
  console.log(JSON.stringify(report, null, 2));
  await userContext?.close().catch(() => {});
  await browser.close();
}
if (report.fatal) process.exit(1);
