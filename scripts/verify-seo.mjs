#!/usr/bin/env node
/**
 * Vérification SEO et GEO de Clairmark sur un serveur local (ou toute URL publique).
 *
 * Usage : node scripts/verify-seo.mjs [baseUrl]
 *   BASE_URL=http://localhost:3001 node scripts/verify-seo.mjs
 *
 * Contrôle, sans exécuter JavaScript (le HTML brut doit suffire) :
 *  - titres uniques et non vides, descriptions présentes et uniques
 *  - URL canonique absolue conforme au chemin
 *  - Open Graph et Twitter complets
 *  - un seul <h1>, html lang="fr"
 *  - JSON-LD valide (parse) et types attendus : Organization, WebSite, SoftwareApplication
 *    avec les trois offres (0 €, 19 €, 79 €), FAQPage sur /tarifs, BreadcrumbList,
 *    Article sur les guides et les articles de blog
 *  - sitemap.xml complet (routes statiques + articles d'aide + blog + guides + légal)
 *    et sans page privée
 *  - robots.txt cohérent
 *  - /llms.txt présent et complet
 *  - aucune page publique en noindex
 *  - /app, /admin et les pages de compte/rapport/badge en noindex
 *  - aucune fuite de secret dans le HTML
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.BASE_URL || process.argv[2] || 'http://localhost:3001').replace(/\/+$/, '');

const errors = [];
const warnings = [];
const pagesReport = [];
let checks = 0;

function ok(condition, message) {
  checks += 1;
  if (!condition) errors.push(message);
  return Boolean(condition);
}

function info(message) {
  console.log(message);
}

async function get(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, { redirect: 'follow', ...options });
  const text = await response.text();
  return { response, text, status: response.status };
}

function decodeEntities(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return m ? decodeEntities(m[2] ?? m[3] ?? '') : null;
}

function metaTags(html) {
  return [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
}

function findMeta(html, key, value) {
  const tags = metaTags(html);
  const found = tags.find((tag) => (attr(tag, key) || '').toLowerCase() === value.toLowerCase());
  return found ? attr(found, 'content') : null;
}

function parseJsonLd(html) {
  const scripts = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const parsed = [];
  for (const match of scripts) {
    try {
      const data = JSON.parse(match[1]);
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        if (item && Array.isArray(item['@graph'])) {
          for (const node of item['@graph']) parsed.push(node);
        } else if (item) parsed.push(item);
      }
    } catch (error) {
      parsed.push({ __parseError: String(error), raw: match[1].slice(0, 120) });
    }
  }
  return parsed;
}

function typesOf(nodes) {
  const types = [];
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;
    const t = node['@type'];
    if (Array.isArray(t)) types.push(...t);
    else if (typeof t === 'string') types.push(t);
  }
  return types;
}

function slugList(file, pattern = /slug:\s*'([^']+)'/g) {
  const text = readFileSync(resolve(ROOT, file), 'utf8');
  return [...text.matchAll(pattern)].map((m) => m[1]);
}

/* ------------------------------ Attendu ------------------------------ */

const STATIC_PUBLIC_PATHS = [
  '/',
  '/methode',
  '/methode/historique',
  '/fonctionnalites',
  '/fonctionnalites/score',
  '/fonctionnalites/badge',
  '/fonctionnalites/suivi',
  '/fonctionnalites/concurrents',
  '/tarifs',
  '/agences',
  '/audit',
  '/exemple-de-rapport',
  '/aide',
  '/audit-impossible',
  '/ressources',
  '/ressources/blog',
  '/ressources/guides',
  '/ressources/nouveautes',
  '/a-propos',
  '/contact',
  '/developpeurs',
  '/statut',
  '/legal',
];

const HELP_SLUGS = slugList('src/content/help.ts');
const LEGAL_SLUGS = slugList('src/content/legal.ts');
// resources.ts contient d'abord les articles de blog puis les guides.
const RESOURCE_SLUGS = slugList('src/content/resources.ts');
const BLOG_SLUGS = RESOURCE_SLUGS.slice(0, 3);
const GUIDE_SLUGS = RESOURCE_SLUGS.slice(3);

const DYNAMIC_PUBLIC_PATHS = [
  ...HELP_SLUGS.map((s) => `/aide/${s}`),
  ...BLOG_SLUGS.map((s) => `/ressources/blog/${s}`),
  ...GUIDE_SLUGS.map((s) => `/ressources/guides/${s}`),
  ...LEGAL_SLUGS.map((s) => `/legal/${s}`),
];

const EXPECTED_PATHS = [...STATIC_PUBLIC_PATHS, ...DYNAMIC_PUBLIC_PATHS];

const EXCLUDED_SITEMAP = /^\/(app|admin|api|auth|captures|rapport|badge|connexion|inscription|mot-de-passe-oublie|reinitialiser-mot-de-passe|paiement-reussi|paiement-echoue|maintenance|acces-refuse|desabonnement)(\/|$)/;

const SECRET_PATTERNS = [/sb_secret_/, /service_role/, /DATABASE_URL/, /postgres(ql)?:\/\//i, /SUPABASE_SERVICE/];

/* ------------------------------ 1. sitemap.xml ------------------------------ */

info(`Base : ${BASE}`);
const sitemapRes = await get('/sitemap.xml');
ok(sitemapRes.status === 200, `sitemap.xml : statut ${sitemapRes.status}`);
ok((sitemapRes.response.headers.get('content-type') || '').includes('xml'), 'sitemap.xml : content-type non XML');
const sitemapLocs = [...sitemapRes.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decodeEntities(m[1].trim()));
const sitemapPaths = sitemapLocs.map((loc) => {
  try {
    return new URL(loc).pathname.replace(/\/+$/, '') || '/';
  } catch {
    return loc;
  }
});
ok(sitemapPaths.length === new Set(sitemapPaths).size, 'sitemap.xml : doublons d’URL');
for (const path of EXPECTED_PATHS) {
  ok(sitemapPaths.includes(path), `sitemap.xml : route manquante ${path}`);
}
for (const path of sitemapPaths) {
  ok(!EXCLUDED_SITEMAP.test(path), `sitemap.xml : page privée ou non pertinente présente ${path}`);
  ok(!/clients|admin|dashboard/i.test(path), `sitemap.xml : route suspecte ${path}`);
}
ok(sitemapLocs.every((loc) => loc.startsWith(BASE)), `sitemap.xml : URL hors du domaine public (${BASE})`);
const sitemapDates = [...sitemapRes.text.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
ok(sitemapDates.length >= EXPECTED_PATHS.length, 'sitemap.xml : lastmod manquant sur certaines entrées');
info(`sitemap.xml : ${sitemapPaths.length} URL (${EXPECTED_PATHS.length} attendues)`);

/* ------------------------------ 2. robots.txt ------------------------------ */

const robotsRes = await get('/robots.txt');
ok(robotsRes.status === 200, `robots.txt : statut ${robotsRes.status}`);
const robotsText = robotsRes.text;
ok(/user-agent:\s*\*/i.test(robotsText), 'robots.txt : User-agent * absent');
ok(/allow:\s*\//i.test(robotsText), 'robots.txt : Allow / absent');
for (const disallowed of ['/app', '/admin', '/api/']) {
  ok(robotsText.includes(`Disallow: ${disallowed}`), `robots.txt : Disallow ${disallowed} absent`);
}
ok(robotsText.includes(`Sitemap: ${BASE}/sitemap.xml`), 'robots.txt : ligne Sitemap absente ou incorrecte');
ok(!/Disallow:\s*\/rapport/i.test(robotsText), 'robots.txt : ne doit pas interdire /rapport (les pages portent noindex)');
info('robots.txt : OK');

/* ------------------------------ 3. /llms.txt ------------------------------ */

const llmsRes = await get('/llms.txt');
ok(llmsRes.status === 200, `/llms.txt : statut ${llmsRes.status}`);
ok((llmsRes.response.headers.get('content-type') || '').startsWith('text/plain'), '/llms.txt : content-type non text/plain');
const llmsText = llmsRes.text;
ok(/^#\s+Clairmark/m.test(llmsText), '/llms.txt : titre # Clairmark absent');
ok(llmsText.includes('21 critères'), '/llms.txt : phrase de définition absente');
const llmsLines = llmsText.split('\n').filter((l) => l.startsWith('- ['));
ok(llmsLines.length >= EXPECTED_PATHS.length, `/llms.txt : ${llmsLines.length} entrées, ${EXPECTED_PATHS.length} attendues`);
for (const line of llmsLines) {
  const m = line.match(/^- \[([^\]]+)\]\(([^)]+)\):\s*(.+)$/);
  ok(Boolean(m), `/llms.txt : ligne mal formée « ${line.slice(0, 60)} »`);
  if (m) ok(m[3].trim().length > 20, `/llms.txt : description trop courte pour ${m[1]}`);
}
for (const path of [...STATIC_PUBLIC_PATHS, ...DYNAMIC_PUBLIC_PATHS]) {
  const urls = path === '/' ? [`(${BASE})`, `(${BASE}/)`] : [`(${BASE}${path})`];
  ok(llmsLines.some((line) => urls.some((url) => line.includes(url))), `/llms.txt : URL absente ${path}`);
}
info(`/llms.txt : ${llmsLines.length} pages listées`);

/* ------------------------------ 4. Pages publiques ------------------------------ */

const seenTitles = new Map();
const seenDescriptions = new Map();

for (const path of EXPECTED_PATHS) {
  const { status, text: html, response } = await get(path);
  const contentType = response.headers.get('content-type') || '';
  if (!ok(status === 200, `${path} : statut ${status}`)) continue;
  if (!ok(contentType.includes('text/html'), `${path} : content-type ${contentType}`)) continue;

  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1]).trim() : '';
  ok(title.length > 0, `${path} : titre vide`);
  ok(title.length <= 75, `${path} : titre trop long (${title.length} caractères) : ${title}`);
  ok(!/^Accueil\s*\|/i.test(title), `${path} : titre « Accueil | … » interdit`);
  ok(!/Clairmark\s*·\s*Clairmark/.test(title), `${path} : « Clairmark » en double dans le titre`);
  if (title) {
    ok(!seenTitles.has(title), `${path} : titre en doublon avec ${seenTitles.get(title)} (${title})`);
    seenTitles.set(title, path);
  }

  const description = findMeta(html, 'name', 'description') || '';
  ok(description.length >= 50, `${path} : description absente ou trop courte (${description.length})`);
  ok(description.length <= 320, `${path} : description trop longue (${description.length})`);
  if (description) {
    ok(!seenDescriptions.has(description), `${path} : description en doublon avec ${seenDescriptions.get(description)}`);
    seenDescriptions.set(description, path);
  }

  ok(/<html[^>]*lang=["']fr["']/i.test(html), `${path} : attribut lang="fr" absent`);
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  ok(h1Count === 1, `${path} : ${h1Count} balise(s) <h1> (1 attendue)`);

  // Canonique
  const canonicalTag = [...html.matchAll(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi)][0]?.[0] || '';
  const canonical = canonicalTag ? attr(canonicalTag, 'href') : null;
  ok(canonical === `${BASE}${path === '/' ? '' : path}` || canonical === `${BASE}${path}`, `${path} : canonique incorrecte (${canonical})`);

  // Robots : aucune page publique en noindex
  const robotsMeta = (findMeta(html, 'name', 'robots') || '').toLowerCase();
  ok(!robotsMeta.includes('noindex'), `${path} : balise noindex présente sur une page publique`);
  ok(robotsMeta.includes('index'), `${path} : balise robots sans index (${robotsMeta || 'absente'})`);

  // Open Graph / Twitter
  const ogTitle = findMeta(html, 'property', 'og:title');
  const ogDescription = findMeta(html, 'property', 'og:description');
  const ogUrl = findMeta(html, 'property', 'og:url');
  const ogImage = findMeta(html, 'property', 'og:image');
  const ogType = findMeta(html, 'property', 'og:type');
  const twitterCard = findMeta(html, 'name', 'twitter:card');
  const twitterTitle = findMeta(html, 'name', 'twitter:title');
  const twitterImage = findMeta(html, 'name', 'twitter:image');
  ok(Boolean(ogTitle), `${path} : og:title absent`);
  ok(Boolean(ogDescription), `${path} : og:description absent`);
  ok(ogUrl === `${BASE}${path === '/' ? '' : path}` || ogUrl === `${BASE}${path}`, `${path} : og:url incorrect (${ogUrl})`);
  ok(Boolean(ogImage && (ogImage.startsWith('http') || ogImage.startsWith('/'))), `${path} : og:image absent`);
  ok(['website', 'article'].includes(ogType || ''), `${path} : og:type inattendu (${ogType})`);
  ok(twitterCard === 'summary_large_image', `${path} : twitter:card incorrect (${twitterCard})`);
  ok(Boolean(twitterTitle), `${path} : twitter:title absent`);
  ok(Boolean(twitterImage), `${path} : twitter:image absent`);

  // Images : tout <img> porte un alt non vide
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  for (const img of imgs) {
    const alt = attr(img, 'alt');
    ok(alt !== null && alt.trim().length > 0, `${path} : image sans texte alternatif (${img.slice(0, 80)})`);
  }

  // JSON-LD
  const nodes = parseJsonLd(html);
  const parseErrors = nodes.filter((n) => n && n.__parseError);
  ok(parseErrors.length === 0, `${path} : JSON-LD invalide (${parseErrors[0]?.__parseError ?? ''})`);
  const validNodes = nodes.filter((n) => n && !n.__parseError);
  ok(validNodes.length > 0, `${path} : aucun JSON-LD`);
  for (const node of validNodes) {
    ok(typeof node['@type'] === 'string' || Array.isArray(node['@type']), `${path} : JSON-LD sans @type`);
    ok(!node['@context'] || node['@context'] === 'https://schema.org', `${path} : @context inattendu`);
  }
  const types = typesOf(validNodes);

  // Fil d'Ariane visuel → BreadcrumbList structuré
  if (/aria-label=["']Fil d’Ariane["']/i.test(html)) {
    ok(types.includes('BreadcrumbList'), `${path} : fil d’Ariane sans JSON-LD BreadcrumbList`);
  }
  const breadcrumb = validNodes.find((n) => n['@type'] === 'BreadcrumbList');
  if (breadcrumb) {
    ok(Array.isArray(breadcrumb.itemListElement) && breadcrumb.itemListElement.length >= 2, `${path} : BreadcrumbList sans itemListElement`);
    for (const item of breadcrumb.itemListElement || []) {
      ok(item['@type'] === 'ListItem', `${path} : BreadcrumbList item sans @type ListItem`);
      ok(typeof item.position === 'number', `${path} : BreadcrumbList item sans position`);
      ok(typeof item.name === 'string' && item.name.length > 0, `${path} : BreadcrumbList item sans name`);
      ok(typeof item.item === 'string' && item.item.startsWith(BASE), `${path} : BreadcrumbList item sans URL absolue (${item.item})`);
    }
  }

  if (path === '/') {
    for (const expected of ['Organization', 'WebSite', 'SoftwareApplication']) {
      ok(types.includes(expected), `/ : JSON-LD ${expected} absent`);
    }
    const org = validNodes.find((n) => n['@type'] === 'Organization');
    ok(Boolean(org?.name === 'Clairmark' && org?.url?.startsWith(BASE)), '/ : Organization incomplète');
    const app = validNodes.find((n) => n['@type'] === 'SoftwareApplication');
    ok(Boolean(app), '/ : SoftwareApplication absente');
    if (app) {
      const offers = Array.isArray(app.offers) ? app.offers : [app.offers];
      const prices = offers.map((o) => String(o?.price));
      ok(offers.length === 3, `/ : SoftwareApplication doit avoir 3 offres (${offers.length})`);
      for (const price of ['0', '19', '79']) ok(prices.includes(price), `/ : offre ${price} € absente du JSON-LD (${prices.join(', ')})`);
      ok(offers.every((o) => o?.priceCurrency === 'EUR'), '/ : devise des offres différente de EUR');
    }
  }

  if (path === '/tarifs') {
    const faq = validNodes.find((n) => n['@type'] === 'FAQPage');
    ok(Boolean(faq), '/tarifs : JSON-LD FAQPage absent');
    if (faq) {
      const questions = Array.isArray(faq.mainEntity) ? faq.mainEntity : [faq.mainEntity];
      ok(questions.length >= 4, `/tarifs : FAQPage avec ${questions.length} question(s) (4 attendues)`);
      for (const q of questions) {
        ok(q?.['@type'] === 'Question', '/tarifs : FAQPage entrée sans @type Question');
        ok(typeof q?.name === 'string' && q.name.length > 5, '/tarifs : FAQPage question sans texte');
        ok(typeof q?.acceptedAnswer?.text === 'string' && q.acceptedAnswer.text.length > 20, '/tarifs : FAQPage réponse manquante');
      }
    }
  }

  if (GUIDE_SLUGS.some((slug) => path === `/ressources/guides/${slug}`)) {
    ok(types.includes('Article'), `${path} : JSON-LD Article absent`);
    const article = validNodes.find((n) => n['@type'] === 'Article');
    ok(Boolean(article?.headline && article?.dateModified && article?.author && article?.publisher), `${path} : Article incomplet`);
  }
  if (BLOG_SLUGS.some((slug) => path === `/ressources/blog/${slug}`)) {
    ok(types.includes('BlogPosting') || types.includes('Article'), `${path} : JSON-LD Article/BlogPosting absent`);
  }
  if (HELP_SLUGS.some((slug) => path === `/aide/${slug}`)) {
    ok(types.includes('TechArticle') || types.includes('Article'), `${path} : JSON-LD Article/TechArticle absent`);
  }

  // Fuite de secrets / identifiants
  for (const pattern of SECRET_PATTERNS) {
    ok(!pattern.test(html), `${path} : motif sensible trouvé dans le HTML (${pattern})`);
  }
  ok(!/sb_publishable_[A-Za-z0-9_-]{20,}/.test(html), `${path} : clé publiable exposée dans le HTML`);

  pagesReport.push({ path, title, description: description.slice(0, 80), jsonLd: types, h1: h1Count });
}

info(`Pages publiques vérifiées : ${pagesReport.length} (titres uniques : ${seenTitles.size}, descriptions uniques : ${seenDescriptions.size})`);

/* ------------------------------ 5. Pages noindex ------------------------------ */

const NOINDEX_TARGETS = ['/app', '/admin'];
for (const path of NOINDEX_TARGETS) {
  const { status, text: html, response } = await get(path);
  const finalUrl = response.url || `${BASE}${path}`;
  const robotsMeta = (findMeta(html, 'name', 'robots') || '').toLowerCase();
  const xRobots = (response.headers.get('x-robots-tag') || '').toLowerCase();
  const hasNoindex = robotsMeta.includes('noindex') || xRobots.includes('noindex');
  ok(hasNoindex, `${path} : noindex attendu (statut ${status}, redirigé vers ${finalUrl})`);
  ok(status !== 200 || html.length < 60000, `${path} : page privée servie en 200 sans garde`);
  info(`noindex ${path} → ${finalUrl} (statut ${status}, robots: ${robotsMeta || xRobots || 'absent'})`);
}

// Pages de compte, résultats et rapports inexistants : noindex attendu.
for (const path of [
  '/connexion',
  '/inscription',
  '/mot-de-passe-oublie',
  '/reinitialiser-mot-de-passe',
  '/rapport/inexistant',
  '/badge/inexistant',
  '/audit/inexistant',
  '/page-inexistante-verification',
]) {
  const { status, text: html, response } = await get(path);
  const robotsMeta = (findMeta(html, 'name', 'robots') || '').toLowerCase();
  const xRobots = (response.headers.get('x-robots-tag') || '').toLowerCase();
  ok(robotsMeta.includes('noindex') || xRobots.includes('noindex'), `${path} : noindex attendu (statut ${status}, robots: ${robotsMeta || 'absent'})`);
}

/* ------------------------------ 6. Rapport ------------------------------ */

const summary = {
  base: BASE,
  checks,
  errors: errors.length,
  warnings,
  sitemap: sitemapPaths.length,
  llms: llmsLines.length,
  pages: pagesReport,
};
mkdirSync(resolve(ROOT, 'shots'), { recursive: true });
writeFileSync(resolve(ROOT, 'shots', 'verify-seo.json'), JSON.stringify(summary, null, 2));

if (errors.length > 0) {
  console.error(`\n${errors.length} erreur(s) SEO/GEO :`);
  for (const error of errors.slice(0, 80)) console.error(` - ${error}`);
  if (errors.length > 80) console.error(` … et ${errors.length - 80} autres`);
  process.exit(1);
}
console.log(`\nSEO/GEO OK : ${checks} contrôles passés sur ${pagesReport.length} pages publiques, ${sitemapPaths.length} URL dans le sitemap, ${llmsLines.length} entrées dans /llms.txt.`);
console.log('Rapport : shots/verify-seo.json');
