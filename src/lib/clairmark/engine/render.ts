import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AuditErrorCode } from '../domain';
import { launchBrowser } from './browser';
import { parsePage, type PageDoc, type RenderDevice, type RenderMetrics } from './html';
import { assertPublicDns, SafeFetchError } from './safe-fetch';
import { trackerOf } from './trackers';
import type { LookupFn } from './safe-fetch';
import { validatePublicUrl } from './url';
import { watermarkPngFile, type WatermarkBrowser } from './watermark';

/**
 * Rendu réel des pages dans Chromium (Playwright).
 * Un seul navigateur est lancé par audit et réutilisé pour toutes les pages
 * et les deux appareils (mobile 390×844, bureau 1280×800). Le navigateur est
 * toujours fermé par l'appelant (finally).
 *
 * Sécurité : chaque requête du navigateur (page, sous-ressource, redirection)
 * passe par le même contrôle SSRF que le reste du moteur (schéma http/https,
 * hôte public, DNS public). Les requêtes vers une adresse privée sont bloquées.
 * Le contenu des pages reste non fiable : aucun script du site hôte n'est
 * exécuté dans le processus Node.
 */

export const RENDER_DEVICES: RenderDevice[] = ['mobile', 'desktop'];
export const DEFAULT_PAGE_TIMEOUT_MS = 20_000;

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const DESKTOP_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 ClairmarkBot/0.2';

const FIXTURE_HEADERS: Record<string, string> = {
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
};

const DEVICE_CONFIG: Record<RenderDevice, { width: number; height: number; mobile: boolean; ua: string }> = {
  mobile: { width: 390, height: 844, mobile: true, ua: MOBILE_UA },
  desktop: { width: 1280, height: 800, mobile: false, ua: DESKTOP_UA },
};

export interface EvidenceImage {
  url: string;
  selector: string;
  device: RenderDevice;
  label: string;
}

export interface RenderedVariant {
  device: RenderDevice;
  doc: PageDoc;
  url: string;
  finalUrl: string;
  status: number;
  images: Record<string, EvidenceImage>;
}

export type RenderAttempt =
  | { ok: true; variant: RenderedVariant }
  | { ok: false; error: { code: AuditErrorCode; message: string } };

/* ----------------------------- Types Playwright ---------------------------- */

interface PwResponse {
  status(): number;
  headers?(): Record<string, string>;
}
interface PwRequest {
  url(): string;
  resourceType(): string;
}
interface PwRoute {
  request(): PwRequest;
  continue(): Promise<void>;
  abort(reason?: string): Promise<void>;
  fulfill(options: { status: number; contentType?: string; body?: string; headers?: Record<string, string> }): Promise<void>;
}
interface PwLocator {
  first(): PwLocator;
  screenshot(options: { path: string; timeout: number }): Promise<unknown>;
}
interface PwPage {
  goto(url: string, options: { waitUntil: string; timeout: number }): Promise<PwResponse | null>;
  waitForLoadState(state: string, options: { timeout: number }): Promise<void>;
  waitForTimeout(ms: number): Promise<void>;
  evaluate<T, A>(fn: (arg: A) => T, arg: A): Promise<T>;
  evaluate<T>(fn: () => T): Promise<T>;
  locator(selector: string): PwLocator;
  screenshot(options: { path: string; fullPage?: boolean; type?: string }): Promise<unknown>;
  url(): string;
  on?(event: 'request', handler: (request: PwRequest) => void): void;
  close(): Promise<void>;
}
interface PwContext {
  route(url: string, handler: (route: PwRoute) => Promise<void>): Promise<void>;
  newPage(): Promise<PwPage>;
  close(): Promise<void>;
}
interface PwBrowser {
  newContext(options: Record<string, unknown>): Promise<PwContext>;
  close(): Promise<void>;
}
/* --------------------------------- Session -------------------------------- */

export interface BrowserSession {
  renderPage(
    url: string,
    options: {
      role: PageDoc['role'];
      device: RenderDevice;
      timeoutMs?: number;
      isAllowedFinalUrl?: (finalUrl: string) => boolean;
      auditId?: string;
      publicDir?: string;
      pageIndex?: number;
      fixture?: { origin: string; pages: Record<string, string> };
      lookup?: LookupFn;
      checkDns?: boolean;
    },
  ): Promise<RenderAttempt>;
  close(): Promise<void>;
}

export async function openBrowserSession(): Promise<BrowserSession> {
  // Chromium local ou @sparticuz/chromium sur Vercel (voir browser.ts).
  const browser = (await launchBrowser()) as unknown as PwBrowser;
  let closed = false;
  const dnsCache = new Map<string, Promise<void>>();

  const checkHost = (hostname: string, lookup?: LookupFn): Promise<void> => {
    if (!dnsCache.has(hostname)) {
      dnsCache.set(hostname, assertPublicDns(hostname, lookup));
    }
    return dnsCache.get(hostname)!;
  };

  async function renderPage(
    rawUrl: string,
    options: Parameters<BrowserSession['renderPage']>[1],
  ): Promise<RenderAttempt> {
    const timeoutMs = options.timeoutMs ?? DEFAULT_PAGE_TIMEOUT_MS;
    const device = options.device;
    const config = DEVICE_CONFIG[device];
    const fixture = options.fixture;
    const fixtureOrigin = fixture ? fixture.origin.replace(/\/+$/, '') : null;

    // Contrôle SSRF de l'URL demandée avant même d'ouvrir un contexte.
    if (!(fixture && rawUrl.startsWith(fixture.origin))) {
      const checked = validatePublicUrl(rawUrl);
      if (!checked.ok) return { ok: false, error: { code: checked.code, message: checked.message } };
      try {
        if (options.checkDns !== false) await checkHost(checked.url.hostname, options.lookup);
      } catch (error) {
        if (error instanceof SafeFetchError) return { ok: false, error: { code: error.code, message: error.message } };
        return { ok: false, error: { code: 'inaccessible', message: 'Le domaine n’a pas pu être résolu.' } };
      }
    }

    let context: PwContext | null = null;
    let abortedPrivate = 0;
    try {
      context = await browser.newContext({
        viewport: { width: config.width, height: config.height },
        screen: { width: config.width, height: config.height },
        userAgent: config.ua,
        isMobile: config.mobile,
        hasTouch: config.mobile,
        deviceScaleFactor: 1,
        locale: 'fr-FR',
        timezoneId: 'Europe/Paris',
        serviceWorkers: 'block',
        ignoreHTTPSErrors: true,
        javaScriptEnabled: true,
      });

      // Toutes les requêtes (page, scripts, images, redirections) sont filtrées.
      await context.route('**/*', async (route) => {
        const reqUrl = route.request().url();
        if (/^(data|blob|about):/i.test(reqUrl)) {
          await route.continue().catch(() => undefined);
          return;
        }
        if (route.request().resourceType() === 'media') {
          await route.abort('blockedbyclient').catch(() => undefined);
          return;
        }
        if (fixture && fixtureOrigin && (reqUrl === fixtureOrigin || reqUrl.startsWith(`${fixtureOrigin}/`) || reqUrl.startsWith(`${fixtureOrigin}?`))) {
          let pathname = '/';
          try {
            const u = new URL(reqUrl);
            pathname = u.pathname.replace(/\/+$/, '') || '/';
          } catch {
            pathname = '/';
          }
          const body = fixture.pages[pathname];
          if (body === undefined) {
            await route.fulfill({ status: 404, contentType: 'text/html; charset=utf-8', headers: FIXTURE_HEADERS, body: '<html><body>404</body></html>' }).catch(() => undefined);
            return;
          }
          const isHtml = route.request().resourceType() === 'document';
          await route
            .fulfill({ status: 200, contentType: isHtml ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8', headers: FIXTURE_HEADERS, body })
            .catch(() => undefined);
          return;
        }
        if (fixture) {
          // Mode fixture : aucun accès réseau réel en dehors des pages fournies.
          await route.abort('blockedbyclient').catch(() => undefined);
          return;
        }
        try {
          const checked = validatePublicUrl(reqUrl);
          if (!checked.ok) {
            abortedPrivate += 1;
            await route.abort('blockedbyclient').catch(() => undefined);
            return;
          }
          if (options.checkDns !== false) await checkHost(checked.url.hostname, options.lookup);
          await route.continue().catch(() => undefined);
        } catch {
          abortedPrivate += 1;
          await route.abort('blockedbyclient').catch(() => undefined);
        }
      });

      const page = await context.newPage();
      const trackerRequests = new Set<string>();
      page.on?.('request', (request) => {
        if (trackerRequests.size >= 20) return;
        const hit = trackerOf(request.url());
        if (hit) trackerRequests.add(hit.url);
      });
      let response: PwResponse | null;
      try {
        response = await page.goto(rawUrl, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
      } catch (error) {
        const msg = (error as Error)?.message ?? '';
        const timedOut = /timeout/i.test(msg);
        const detail = msg.replace(/\s+/g, ' ').slice(0, 180);
        return {
          ok: false,
          error: timedOut
            ? { code: 'timeout', message: `Le site met trop de temps à répondre dans le navigateur (${detail}).` }
            : { code: 'inaccessible', message: `Le site est inaccessible dans le navigateur (${detail}).` },
        };
      }
      if (!response) {
        return { ok: false, error: { code: 'inaccessible', message: 'Le navigateur n’a reçu aucune réponse.' } };
      }

      const status = response.status();
      const finalUrl = page.url();
      // Redirection finale : on revalide l'URL et robots.txt.
      if (!(fixture && fixtureOrigin && finalUrl.startsWith(fixtureOrigin))) {
        const checkedFinal = validatePublicUrl(finalUrl);
        if (!checkedFinal.ok) {
          return { ok: false, error: { code: checkedFinal.code, message: checkedFinal.message } };
        }
      }
      if (options.isAllowedFinalUrl && !options.isAllowedFinalUrl(finalUrl)) {
        return {
          ok: false,
          error: { code: 'robots_interdit', message: 'La redirection mène vers une page interdite par robots.txt.' },
        };
      }

      // Attente du réseau calme puis du contenu principal (bornée par le délai de page).
      await page.waitForLoadState('networkidle', { timeout: Math.min(4_000, Math.max(1_000, timeoutMs - 2_000)) }).catch(() => undefined);
      await page.waitForTimeout(350);
      // Site rendu en JavaScript (SPA, Next.js) : si le texte utile n'est pas encore là, on laisse l'hydratation se terminer.
      const earlyText = await page
        .evaluate(() => (document.body?.innerText ?? '').trim().length)
        .catch(() => 0);
      if (Number(earlyText) < 200) await page.waitForTimeout(900);
      // Défilement rapide pour déclencher les sections chargées en différé, puis retour en haut.
      const scrollHeight = await page.evaluate(() => Math.max(document.body?.scrollHeight ?? 0, document.documentElement.scrollHeight || 0)).catch(() => 0);
      const maxScroll = Math.min(Number(scrollHeight) || 0, 6000);
      for (let y = 800; y < maxScroll; y += 900) {
        await page.evaluate((yy) => window.scrollTo(0, yy), y).catch(() => undefined);
        await page.waitForTimeout(90);
      }
      await page.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await page.waitForLoadState('networkidle', { timeout: 2_500 }).catch(() => undefined);
      await page.waitForTimeout(220);

      const snapshot = await page.evaluate(collectInPage);
      if (!snapshot || !snapshot.html) {
        return { ok: false, error: { code: 'inaccessible', message: 'Le navigateur n’a pas pu lire le DOM de la page.' } };
      }

      const rawHeaders = response.headers?.() ?? {};
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawHeaders)) headers[k.toLowerCase()] = String(v);
      const doc = parsePage(finalUrl, options.role, status, snapshot.html, headers);
      doc.render = { device, metrics: { ...snapshot.metrics, device, trackerRequests: Array.from(trackerRequests) } };

      const images: Record<string, EvidenceImage> = {};
      const auditId = options.auditId;
      if (auditId) {
        const publicDir = options.publicDir ?? path.resolve(process.cwd(), 'public');
        const relDir = path.posix.join('captures', auditId);
        const outDir = path.join(publicDir, relDir);
        await fs.mkdir(outDir, { recursive: true });
        const safeRole = String(options.role).replace(/[^a-z0-9-]/gi, '-');
        const prefix = `${device}-${String(options.pageIndex ?? 0).padStart(2, '0')}-${safeRole}`;

        // Capture du premier écran (sert aussi de preuve d'absence).
        try {
          const file = `${prefix}-premier-ecran.png`;
          await page.screenshot({ path: path.join(outDir, file), fullPage: false, type: 'png' });
          await watermarkPngFile(browser as unknown as WatermarkBrowser, path.join(outDir, file));
          images['premier-ecran'] = {
            url: `/${relDir}/${file}`,
            selector: 'viewport',
            device,
            label: `Premier écran ${device === 'mobile' ? 'mobile 390×844' : 'bureau 1280×800'}`,
          };
        } catch {
          // Capture facultative : on continue sans.
        }

        const deadline = Date.now() + 8_000;
        for (const mark of snapshot.marks) {
          if (Date.now() > deadline) break;
          const file = `${prefix}-${mark.category}.png`;
          let captured = false;
          try {
            await page.locator(`[data-cm-shot="${mark.category}"]`).first().screenshot({ path: path.join(outDir, file), timeout: 3_000 });
            await watermarkPngFile(browser as unknown as WatermarkBrowser, path.join(outDir, file));
            captured = true;
          } catch {
            // Élément en mouvement (carrousel, animation) : repli sur une capture d'écran de la vue qui le contient.
            try {
              const scrolled = await page
                .evaluate((cat) => {
                  const el = document.querySelector(`[data-cm-shot="${cat}"]`);
                  if (!el) return false;
                  el.scrollIntoView({ block: 'center', inline: 'center' });
                  return true;
                }, mark.category)
                .catch(() => false);
              if (scrolled) {
                await page.waitForTimeout(150);
                await page.screenshot({ path: path.join(outDir, file), type: 'png' });
                await watermarkPngFile(browser as unknown as WatermarkBrowser, path.join(outDir, file));
                captured = true;
              }
            } catch {
              // Preuve textuelle conservée même sans capture.
            }
          }
          if (captured) {
            images[mark.category] = {
              url: `/${relDir}/${file}`,
              selector: mark.selector,
              device,
              label: mark.label,
            };
          }
        }
      }

      return {
        ok: true,
        variant: {
          device,
          doc,
          url: rawUrl,
          finalUrl,
          status,
          images,
        },
      };
    } catch (error) {
      const name = (error as { name?: string })?.name ?? '';
      const msg = (error as Error)?.message ?? '';
      if (/timeout/i.test(name) || /timeout/i.test(msg)) {
        return { ok: false, error: { code: 'timeout', message: 'Le rendu de la page a dépassé le délai autorisé.' } };
      }
      const detail = `${name ? `${name} : ` : ''}${msg}`.replace(/\s+/g, ' ').slice(0, 180);
      return {
        ok: false,
        error: {
          code: 'inaccessible',
          message: abortedPrivate > 0
            ? 'Le navigateur a été bloqué : la page charge des ressources internes ou privées.'
            : `Le rendu de la page a échoué dans le navigateur (${detail}).`,
        },
      };
    } finally {
      await context?.close().catch(() => undefined);
    }
  }

  return {
    renderPage,
    async close() {
      if (closed) return;
      closed = true;
      await browser.close().catch(() => undefined);
    },
  };
}

/* ----------------------- Collecte dans le navigateur ----------------------- */

type MetricsPayload = Omit<RenderMetrics, 'device'>;

interface BrowserSnapshot {
  html: string;
  url: string;
  metrics: MetricsPayload;
  marks: { category: string; selector: string; label: string }[];
}

/**
 * Fonction exécutée DANS la page (sérialisée par Playwright).
 * Autonome : aucune variable extérieure. Lit uniquement le DOM et les styles calculés.
 */
function collectInPage(): BrowserSnapshot {
  type RGB = [number, number, number, number];
  const norm = (s: string | null | undefined) => (s ?? '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
  const parseColor = (raw: string): RGB | null => {
    const m = raw.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/i);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
  };
  const lum = (c: RGB) => {
    const f = (v: number) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a: RGB, b: RGB) => {
    const l1 = lum(a);
    const l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const isVisible = (el: Element) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.15) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const cssPath = (el: Element): string => {
    const parts: string[] = [];
    let node: Element | null = el;
    let depth = 0;
    while (node && node.tagName && depth < 6) {
      const tag = node.tagName.toLowerCase();
      if (node.id && /^[a-zA-Z][\w-]*$/.test(node.id)) {
        parts.unshift(`${tag}#${node.id}`);
        break;
      }
      let part = tag;
      const parent = node.parentElement;
      if (parent) {
        const sameTag = Array.from(parent.children).filter((c) => c.tagName === node!.tagName);
        if (sameTag.length > 1) part += `:nth-of-type(${sameTag.indexOf(node) + 1})`;
      }
      parts.unshift(part);
      node = node.parentElement;
      depth += 1;
    }
    return parts.join(' > ');
  };
  const directText = (el: Element): string => {
    let out = '';
    for (const n of Array.from(el.childNodes)) {
      if (n.nodeType === 3) out += ` ${n.textContent ?? ''}`;
    }
    return norm(out);
  };
  const viewportW = window.innerWidth;
  const doc = document;
  const docEl = doc.documentElement;

  /* Débordement horizontal */
  const scrollWidth = Math.max(docEl.scrollWidth, doc.body ? doc.body.scrollWidth : 0);
  const horizontalOverflow = Math.max(0, scrollWidth - viewportW);
  const overflowElements: string[] = [];
  if (horizontalOverflow > 1) {
    for (const el of Array.from(doc.querySelectorAll('body *'))) {
      if (overflowElements.length >= 5) break;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > viewportW + 2 && r.left < viewportW + 200) {
        overflowElements.push(`${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(' ')[0]}` : ''}`);
      }
    }
  }

  /* Texte de preuve : taille de police */
  const inMain = (el: Element) => !el.closest('nav, footer') && (el.closest('main, article') !== null || doc.querySelector('main') === null);
  const proofSelector = 'blockquote, figure, [class*="testimonial" i], [class*="temoignage" i], [class*="review" i], [class*="quote" i], [class*="citation" i], [class*="avis" i]';
  const proofFontSizes: number[] = [];
  let proofFontElement: Element | null = null;
  let proofFontSize = 0;
  for (const el of Array.from(doc.querySelectorAll(proofSelector))) {
    if (!inMain(el) || !isVisible(el)) continue;
    const text = norm(el.textContent);
    if (text.length < 20) continue;
    let target: Element = el;
    if (el.tagName.toLowerCase() === 'figure' || el.tagName.toLowerCase() !== 'blockquote') {
      const inner = el.querySelector('blockquote, p');
      if (inner) target = inner;
    }
    const size = parseFloat(getComputedStyle(target).fontSize) || 0;
    if (size > 0) {
      proofFontSizes.push(Math.round(size * 10) / 10);
      if (!proofFontElement) {
        proofFontElement = target;
        proofFontSize = size;
      }
      if (proofFontSize < size) {
        proofFontElement = target;
        proofFontSize = size;
      }
    }
  }
  const paragraphFontSizes: number[] = [];
  let firstParagraph: Element | null = null;
  for (const el of Array.from(doc.querySelectorAll('main p, article p, p')).slice(0, 80)) {
    if (!inMain(el) || !isVisible(el)) continue;
    if (norm(el.textContent).length < 40) continue;
    const size = parseFloat(getComputedStyle(el).fontSize) || 0;
    if (size > 0) {
      paragraphFontSizes.push(Math.round(size * 10) / 10);
      if (!firstParagraph) firstParagraph = el;
    }
  }
  const proofFontSource: 'preuve' | 'paragraphes' | 'aucun' =
    proofFontSizes.length > 0 ? 'preuve' : paragraphFontSizes.length > 0 ? 'paragraphes' : 'aucun';

  /* Cibles tactiles */
  const tapSelector = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"]';
  let smallCount = 0;
  const smallSamples: string[] = [];
  for (const el of Array.from(doc.querySelectorAll(tapSelector))) {
    if (el.closest('[aria-hidden="true"]')) continue;
    if (el.tagName === 'A' && el.closest('p, li, blockquote, figcaption, span, td, sup')) continue;
    if (!isVisible(el)) continue;
    const r = el.getBoundingClientRect();
    // Contrôles masqués (inputs personnalisés 1×1 px, sr-only) : pas de cible tactile réelle.
    if (r.width <= 4 || r.height <= 4) continue;
    if (r.height < 40 || r.width < 40) {
      smallCount += 1;
      if (smallSamples.length < 5) {
        const label = norm(el.textContent || el.getAttribute('aria-label') || el.getAttribute('alt') || '').slice(0, 28);
        smallSamples.push(`${el.tagName.toLowerCase()} « ${label} » ${Math.round(r.width)}×${Math.round(r.height)} px`);
      }
    }
  }

  /* Contraste sur les couleurs réelles */
  const checked: { ratio: number; text: string; color: string; background: string }[] = [];
  const textSelector = 'p, li, blockquote, h1, h2, h3, h4, a, span, figcaption, cite, button, strong, em, label, td, th';
  for (const el of Array.from(doc.querySelectorAll(textSelector)).slice(0, 600)) {
    if (el.closest('script, style, noscript, svg, [aria-hidden="true"]')) continue;
    if (!isVisible(el)) continue;
    const text = directText(el);
    if (text.length < 2) continue;
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize) || 0;
    if (size < 12) continue;
    const fg = parseColor(cs.color);
    if (!fg || fg[3] < 0.5) continue;
    // Fond effectif : premier ancêtre avec un fond opaque ; on abandonne si une image sert de fond.
    let bg: RGB | null = null;
    let node: Element | null = el;
    let overImage = false;
    let faded = false;
    while (node) {
      const ncs = getComputedStyle(node);
      if (Number(ncs.opacity) < 0.9) faded = true;
      if (ncs.backgroundImage && ncs.backgroundImage !== 'none' && ncs.backgroundImage !== 'initial') {
        const c = parseColor(ncs.backgroundColor);
        if (!c || c[3] < 0.5) {
          overImage = true;
          break;
        }
      }
      const c = parseColor(ncs.backgroundColor);
      if (c && c[3] >= 0.9) {
        bg = c;
        break;
      }
      node = node.parentElement;
    }
    if (overImage || faded) continue;
    if (!bg) bg = [255, 255, 255, 1];
    const cr = ratio(fg, bg);
    // Couleur identique au fond (texte en dégradé, calque animé, clone de carrousel) : mesure non fiable.
    if (cr <= 1.05) continue;
    const bold = Number(cs.fontWeight) >= 700;
    const threshold = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    if (cr < threshold) {
      checked.push({
        ratio: Math.round(cr * 100) / 100,
        text: text.slice(0, 60),
        color: cs.color,
        background: `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`,
      });
    }
  }
  checked.sort((a, b) => a.ratio - b.ratio);
  const contrastFailures = checked.slice(0, 6);
  const contrastChecked = Math.min(600, doc.querySelectorAll(textSelector).length);

  /* Marquage des éléments pour captures recadrées */
  const marks: { category: string; selector: string; label: string }[] = [];
  const marked = new Set<string>();
  const mark = (category: string, el: Element | null, label: string) => {
    if (!el || marked.has(category)) return;
    marked.add(category);
    el.setAttribute('data-cm-shot', category);
    marks.push({ category, selector: cssPath(el), label });
  };

  // Témoignage : premier bloc rendu avec un texte de citation.
  // Certains carrousels (Linear) ont des cartes à boîte 0×0 mais bien peintes par le navigateur :
  // on se fie au style calculé plutôt qu'à la taille pour choisir la cible de capture.
  const isRendered = (el: Element) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.15) return false;
    let node: Element | null = el;
    for (let i = 0; i < 4 && node; i++) {
      const ncs = getComputedStyle(node);
      if (ncs.display === 'none' || ncs.visibility === 'hidden' || Number(ncs.opacity) < 0.15) return false;
      node = node.parentElement;
    }
    return true;
  };
  let testimonialEl: Element | null = null;
  for (const el of Array.from(doc.querySelectorAll(proofSelector))) {
    if (!inMain(el) || !isRendered(el)) continue;
    const text = norm(el.textContent);
    if (text.length < 20 || text.length > 700) continue;
    // Éviter les conteneurs qui englobent plusieurs témoignages.
    if (el.tagName.toLowerCase() !== 'blockquote' && el.querySelectorAll('blockquote').length > 1) continue;
    testimonialEl = el;
    break;
  }
  mark('temoignage', testimonialEl, 'Témoignage affiché');

  // Logos : conteneur visible avec au moins deux images/svg.
  let logoEl: Element | null = null;
  const logoToken = /(?:^|[-_])(logos?|clients?|customers?|partenaires?|partners?|trusted|brands?|references)(?:[-_]|$)/i;
  const logoHeading = /ils nous font confiance|trusted by|nos clients|powering|world.?s best|used by|customers/i;
  for (const el of Array.from(doc.querySelectorAll('section, div, ul'))) {
    if (!inMain(el) || !isVisible(el) || el.closest('nav, footer')) continue;
    const tokens = `${el.getAttribute('class') ?? ''} ${el.id ?? ''}`.split(/\s+/);
    const heading = norm(el.querySelector('h2, h3, p')?.textContent ?? '');
    if (!tokens.some((t) => t && logoToken.test(t)) && !logoHeading.test(heading)) continue;
    const media = el.querySelectorAll('img, svg').length;
    if (media < 2 || media > 24) continue;
    logoEl = el;
  }
  if (!logoEl) {
    // Logos identifiés par leur alt (« X logo ») : on cadre leur conteneur proche.
    const altLogo = Array.from(doc.querySelectorAll('main img[alt], main svg[aria-label]')).find((el) =>
      /(?:^|\s)logos?(?:\s|$)|logo$/i.test(el.getAttribute('alt') || el.getAttribute('aria-label') || ''),
    );
    if (altLogo) {
      const container = altLogo.closest('section, ul, div');
      if (container) logoEl = container;
    }
  }
  mark('logos', logoEl, 'Section logos clients');

  // Note chiffrée : plus petit élément contenant « x,x/5 » ou des étoiles.
  const ratingRe = /(\d[.,]\d)\s*\/\s*(?:5|10)|★{4,5}|⭐{4,5}/;
  let ratingEl: Element | null = null;
  for (const el of Array.from(doc.querySelectorAll('p, span, div, strong, a'))) {
    if (!inMain(el) || !isVisible(el)) continue;
    const text = norm(el.textContent);
    if (text.length < 3 || text.length > 160 || !ratingRe.test(text)) continue;
    if (ratingEl && ratingEl.contains(el)) continue;
    ratingEl = el;
  }
  mark('note', ratingEl, 'Note affichée');

  // Étude de cas : bloc avec un résultat chiffré.
  const resultRe = /(\d[\d\s\u00a0.,]*\s*%|\b[×x]\s?\d+|\+\s?\d+\s*(?:%|points?|heures?|jours?|semaines?|mois))/i;
  const caseToken = /(?:^|[-_])(case|study|etude|étude|success|story|resultat|résultat|realisation|réalisation)(?:[-_]|$)/i;
  let caseEl: Element | null = null;
  for (const el of Array.from(doc.querySelectorAll('article, section, div'))) {
    if (!inMain(el) || !isVisible(el)) continue;
    const tokens = `${el.getAttribute('class') ?? ''} ${el.id ?? ''}`.split(/\s+/);
    if (!tokens.some((t) => t && caseToken.test(t))) continue;
    const text = norm(el.textContent);
    if (text.length < 25 || text.length > 1200 || !resultRe.test(text)) continue;
    if (caseEl && caseEl.contains(el)) caseEl = el;
    else if (!caseEl) caseEl = el;
  }
  mark('etudes', caseEl, 'Étude de cas chiffrée');

  // Lisibilité : élément du texte de preuve (sinon premier paragraphe).
  mark('lisibilite', proofFontElement ?? firstParagraph, 'Texte de preuve');

  // Première preuve visible : position réelle dans le premier écran.
  let firstProofTop: number | null = null;
  for (const el of [testimonialEl, ratingEl, logoEl, caseEl]) {
    if (!el || !isVisible(el)) continue;
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY);
    if (firstProofTop === null || top < firstProofTop) firstProofTop = top;
  }
  const firstProofInViewport = firstProofTop !== null && firstProofTop <= window.innerHeight - 20;

  // Taille rendue des médias (permet de distinguer logos, icônes, photos et grandes images).
  let tagged = 0;
  for (const el of Array.from(doc.querySelectorAll('main img, main svg, body img'))) {
    if (tagged >= 400) break;
    if (el.tagName.toLowerCase() === 'svg' && el.parentElement?.closest('svg')) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    el.setAttribute('data-cm-w', String(Math.round(r.width)));
    el.setAttribute('data-cm-h', String(Math.round(r.height)));
    tagged += 1;
  }

  return {
    html: `<!DOCTYPE html>\n${docEl.outerHTML}`,
    url: location.href,
    metrics: {
      viewportWidth: viewportW,
      viewportHeight: window.innerHeight,
      scrollWidth,
      horizontalOverflow,
      overflowElements,
      proofFontSizes,
      paragraphFontSizes,
      proofFontSource,
      proofFontElement: proofFontElement ? cssPath(proofFontElement) : undefined,
      smallTapTargets: { count: smallCount, samples: smallSamples },
      firstProofTop,
      firstProofInViewport,
      contrast: {
        checked: contrastChecked,
        minRatio: contrastFailures.length ? contrastFailures[0].ratio : null,
        failures: contrastFailures,
      },
    },
    marks,
  };
}

/** Identifiant court déterministe (débogage, noms de fichiers). */
export function hashShort(value: string): string {
  return crypto.createHash('sha1').update(value).digest('hex').slice(0, 8);
}
