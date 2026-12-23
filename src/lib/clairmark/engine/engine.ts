import type {
  AnalyzedPage,
  AuditErrorCode,
  AuditOutcome,
  AuditProgress,
  PageRole,
  RenderSummary,
} from '../domain';
import { GRID_VERSION } from '../grid-v3';
import { summarizeScore } from '../scoring';
import { normalizeWhitespace, parsePage, resolveHref, looksLikeAsset } from './html';
import type { PageDoc, RenderDevice, RenderMetrics } from './html';
import { EMPTY_ROBOTS, isPathAllowed, parseRobots } from './robots';
import type { RobotsRules } from './robots';
import { openBrowserSession, RENDER_DEVICES } from './render';
import type { BrowserSession, EvidenceImage, RenderedVariant } from './render';
import { SafeFetchError, safeFetch } from './safe-fetch';
import type { LookupFn, SafeFetchOptions, SafeFetchResult } from './safe-fetch';
import { ROLE_PRIORITY, classifyPath, collectAnchors } from './rules';
import { evaluateRulesV3 } from './rules-v3';
import type { LinkCheck, RuleContext } from './rules';
import { extractPageSignals } from './signals';
import type { PageSignals } from './signals';
import { AUDIT_STEPS, AUDIT_STEP_COUNT } from '../steps';
import { domainKeyOf, hostKey, normalizePageUrl, validatePublicUrl } from './url';

/**
 * Moteur d'audit d'URL : règles d'abord, sans IA.
 * 100 % déterministe : mêmes pages rendues + même date → même score.
 *
 * Lecture réelle : chaque page est ouverte dans Chromium (Playwright) en
 * mobile 390×844 et en bureau 1280×800 ; les signaux sont détectés sur le DOM
 * rendu des deux versions et la meilleure preuve est conservée. Si le rendu
 * échoue, repli honnête sur le HTML brut avec mention « lecture partielle ».
 * Le contenu des pages est traité comme non fiable (texte analysé, jamais exécuté
 * dans le processus Node).
 */

export const DEFAULT_MAX_PAGES = 4;
export const MAX_LINK_CHECKS = 20;
export const MAX_EXTERNAL_LINK_CHECKS = 8;
export const MAX_ATTEMPTS_PER_ROLE = 2;
export const STEP_COUNT = AUDIT_STEP_COUNT;
export { AUDIT_STEPS };

export type AuditRunResult =
  | { ok: true; outcome: AuditOutcome }
  | { ok: false; error: { code: AuditErrorCode; message: string } };

export interface RenderFixture {
  origin: string;
  pages: Record<string, string>;
}

export interface RunAuditInput {
  url: string;
  /** Date de référence (défaut : maintenant). Fixe la fraîcheur et les dates. */
  now?: Date;
  /** Injectables pour les tests. */
  transport?: typeof fetch;
  lookup?: LookupFn;
  checkDns?: boolean;
  maxPages?: number;
  onProgress?: (progress: AuditProgress) => void;
  /**
   * Mode de lecture. « auto » (défaut) : navigateur, sauf si un transport
   * factice est fourni (tests hors réseau → HTML brut).
   */
  renderer?: 'auto' | 'browser' | 'html';
  /** Identifiant d'audit : utilisé pour nommer et stocker les captures de preuve. */
  auditId?: string;
  /** Dossier public où écrire les captures (défaut : ./public). */
  publicDir?: string;
  /** Délai maximal par page dans le navigateur (défaut : 20 s). */
  pageTimeoutMs?: number;
  /** Pages HTML fournies en mémoire (tests du rendu navigateur, aucun réseau). */
  fixture?: RenderFixture;
  /** Fabrique de session navigateur (tests). */
  openSession?: () => Promise<BrowserSession>;
  /**
   * Échéance absolue (epoch ms) : au-delà, l'audit arrête d'ouvrir des pages
   * et de vérifier des liens, puis rend un résultat partiel honnête. Utilisé
   * sur Vercel pour rendre la main avant la limite de 300 s de la fonction.
   */
  deadlineAt?: number;
}

function fail(code: AuditErrorCode, message: string): AuditRunResult {
  return { ok: false, error: { code, message } };
}

function errorCodeOf(error: unknown): { code: AuditErrorCode; message: string } {
  if (error instanceof SafeFetchError) return { code: error.code, message: error.message };
  return { code: 'erreur_interne', message: 'L’analyse a rencontré un problème inattendu. Réessayez dans un instant.' };
}

const SOFT_BLOCK_RE = /just a moment|attention required|access denied|checking your browser|captcha|cf-browser-verification/i;

/* ----------------------------- Types internes ------------------------------ */

interface CollectedPage {
  role: PageRole;
  /** Document de référence pour les règles (bureau, sinon mobile, sinon HTML brut). */
  primary: PageDoc;
  /** Variantes rendues (bureau et/ou mobile). Vide si repli HTML brut. */
  variants: RenderedVariant[];
  rendered: boolean;
  devices: RenderDevice[];
  images: Record<string, EvidenceImage>;
  /** Pour un repli HTML brut : statut et URL finale connus. */
  fallbackUrl?: string;
  fallbackStatus?: number;
}

interface ProgressFn {
  (step: AuditProgress['step'], stepIndex: number, detail: string): void;
}

interface AuditCore {
  now: Date;
  maxPages: number;
  deadlineAt: number;
  budgetExceeded: boolean;
  entryUrl: URL;
  rules: RobotsRules;
  fetchOpts: (extra?: Partial<SafeFetchOptions>) => SafeFetchOptions;
  emit: ProgressFn;
  isInternal: (a: { host: string }) => boolean;
  homeHost: string;
  siteOrigin: string;
}

/* --------------------------- Socle commun d'audit -------------------------- */

async function prepareCore(input: RunAuditInput): Promise<{ ok: true; core: AuditCore } | { ok: false; result: AuditRunResult }> {
  const now = input.now ?? new Date();
  const envMaxPages = Number(process.env.CLAIRMARK_MAX_PAGES);
  const maxPages = Math.max(1, Math.min(10, input.maxPages ?? (Number.isFinite(envMaxPages) && envMaxPages > 0 ? envMaxPages : DEFAULT_MAX_PAGES)));
  const effectiveCheckDns = input.checkDns ?? (input.transport === undefined && input.fixture === undefined);

  const emit: ProgressFn = (step, stepIndex, detail) => {
    input.onProgress?.({ step, stepIndex, stepCount: STEP_COUNT, detail });
  };
  const fetchOpts = (extra: Partial<SafeFetchOptions> = {}): SafeFetchOptions => ({
    transport: input.transport,
    lookup: input.lookup,
    checkDns: effectiveCheckDns,
    ...extra,
  });

  /* 1. Validation de l'URL */
  emit('validation', 0, 'Adresse examinée');
  const fixture = input.fixture;
  let entryUrl: URL;
  if (fixture && input.url.startsWith(fixture.origin)) {
    entryUrl = new URL(input.url);
  } else {
    const checked = validatePublicUrl(input.url);
    if (!checked.ok) return { ok: false, result: fail(checked.code, checked.message) };
    entryUrl = checked.url;
  }

  /* 2. robots.txt */
  emit('robots', 1, 'Lecture des règles du site');
  let rules: RobotsRules = EMPTY_ROBOTS;
  try {
    const robotsUrl = new URL('/robots.txt', entryUrl.origin).toString();
    const robotsRes = await safeFetch(robotsUrl, fetchOpts({ maxBytes: 200_000, allowNonHtml: true, timeoutMs: 5_000 }));
    if (robotsRes.status >= 200 && robotsRes.status < 300 && robotsRes.body) {
      rules = parseRobots(robotsRes.body, 'clairmark');
    }
  } catch {
    // robots.txt absent ou inaccessible : autorisé par défaut.
    rules = EMPTY_ROBOTS;
  }
  const entryPath = `${entryUrl.pathname}${entryUrl.search}`;
  if (!isPathAllowed(rules, entryPath)) {
    return {
      ok: false,
      result: fail(
        'robots_interdit',
        'Le fichier robots.txt du site interdit l’analyse de cette page. Clairmark respecte cette règle : aucun score n’est produit.',
      ),
    };
  }

  const host = hostKey(entryUrl.hostname);
  const core: AuditCore = {
    now,
    maxPages,
    deadlineAt: input.deadlineAt ?? Number.POSITIVE_INFINITY,
    budgetExceeded: false,
    entryUrl,
    rules,
    fetchOpts,
    emit,
    homeHost: host,
    siteOrigin: `${entryUrl.protocol}//${entryUrl.host}`,
    isInternal: (a) => hostKey(a.host) === core.homeHost,
  };
  return { ok: true, core };
}

interface Candidate {
  url: string;
  role: PageRole;
  order: number;
}

function discoverCandidates(docs: PageDoc[], core: AuditCore): Candidate[] {
  const anchors = collectAnchors(docs);
  const candidates: Candidate[] = [];
  const seen = new Set<string>();
  anchors.forEach((anchor, order) => {
    if (!core.isInternal(anchor)) return;
    if (looksLikeAsset(new URL(anchor.url))) return;
    const role = classifyPath(anchor.pathname);
    if (role === 'autre') return;
    const normalized = normalizePageUrl(new URL(anchor.url));
    if (seen.has(normalized)) return;
    if (!normalized.startsWith(core.siteOrigin)) return;
    seen.add(normalized);
    candidates.push({ url: normalized, role, order });
  });
  return candidates;
}

async function checkLinks(
  core: AuditCore,
  docs: PageDoc[],
  rules: RobotsRules,
  knownByUrl: Map<string, LinkCheck['status']>,
  skipHomeCanonical?: string,
): Promise<{ links: LinkCheck[]; allAnchors: ReturnType<typeof collectAnchors> }> {
  const outOfTime = (): boolean => {
    if (Date.now() < core.deadlineAt) return false;
    core.budgetExceeded = true;
    return true;
  };
  const allAnchors = collectAnchors(docs);
  const linkCandidates: string[] = [];
  const linkSeen = new Set<string>();
  const roleRank = new Map<PageRole, number>(ROLE_PRIORITY.map((r, i) => [r, i]));
  const siteOrigin = core.siteOrigin;
  const internalTargets = allAnchors
    .filter((a) => core.isInternal(a) && !looksLikeAsset(new URL(a.url)))
    .map((a, order) => ({
      url: normalizePageUrl(new URL(a.url)),
      rank: roleRank.get(classifyPath(a.pathname)) ?? 99,
      order,
    }))
    .filter((t) => t.url.startsWith(siteOrigin))
    .sort((a, b) => a.rank - b.rank || a.order - b.order);
  for (const target of internalTargets) {
    if (linkSeen.has(target.url) || linkCandidates.length >= MAX_LINK_CHECKS) continue;
    linkSeen.add(target.url);
    linkCandidates.push(target.url);
  }

  const linkResults = new Map<string, LinkCheck['status']>();
  const toCheck: string[] = [];
  for (const url of linkCandidates) {
    if (knownByUrl.has(url)) {
      linkResults.set(url, knownByUrl.get(url)!);
      continue;
    }
    const target = new URL(url);
    if (!isPathAllowed(rules, `${target.pathname}${target.search}`)) {
      linkResults.set(url, 'robots');
      continue;
    }
    toCheck.push(url);
  }

  // Téléchargements limités (4 en parallèle), résultats rangés dans l'ordre des candidats.
  const CONCURRENCY = 4;
  const checkOne = async (url: string): Promise<LinkCheck['status']> => {
    try {
      const res = await safeFetch(url, core.fetchOpts({ maxBytes: 300_000, allowNonHtml: true, timeoutMs: 6_000 }));
      return res.status;
    } catch {
      return 'erreur';
    }
  };
  for (let i = 0; i < toCheck.length; i += CONCURRENCY) {
    if (outOfTime()) break;
    const chunk = toCheck.slice(i, i + CONCURRENCY);
    const statuses = await Promise.all(chunk.map((url) => checkOne(url)));
    chunk.forEach((url, idx) => linkResults.set(url, statuses[idx]));
  }

  const links: LinkCheck[] = [];
  for (const url of linkCandidates) {
    const alreadyKnown = knownByUrl.has(url);
    if (alreadyKnown && (url === skipHomeCanonical || !linkResults.has(url))) {
      if (url === skipHomeCanonical) continue;
    }
    const status = linkResults.get(url) ?? knownByUrl.get(url);
    if (status !== undefined) links.push({ url, status });
  }
  return { links: dedupeLinks(links), allAnchors };
}

/** Teste réellement les liens de preuve externes (statut HTTP), sans jamais pénaliser un 403 anti-robot. */
async function checkExternalProofLinks(
  core: AuditCore,
  anchors: ReturnType<typeof collectAnchors>,
  skip: boolean,
): Promise<Map<string, number | 'erreur'>> {
  const result = new Map<string, number | 'erreur'>();
  if (skip) return result;
  if (Date.now() >= core.deadlineAt) {
    core.budgetExceeded = true;
    return result;
  }
  const PROOF_HOST_RE = /(trustpilot\.com|g2\.com|capterra\.com|producthunt\.com|linkedin\.com|crunchbase\.com|societe\.com|app\.apple\.com|play\.google\.com|reviews\.io|feefo\.com|pappers\.fr)/i;
  const PRESS_RE = /(ils parlent de nous|ils en parlent|presse|press|vu dans|dans les m[ée]dias|m[ée]dias)/i;
  const SKIP_HOST_RE = /(twitter\.com|x\.com|facebook\.com|instagram\.com|share|addtoany|linkedin\.com\/share|wa\.me|pinterest\.)/i;
  const ranked: { url: string; rank: number; order: number }[] = [];
  anchors.forEach((a, order) => {
    if (!a.external) return;
    let url: URL;
    try {
      url = new URL(a.url);
    } catch {
      return;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    if (SKIP_HOST_RE.test(url.hostname + url.pathname)) return;
    if (looksLikeAsset(url)) return;
    const rank = PROOF_HOST_RE.test(url.hostname) ? 0 : PRESS_RE.test(a.text) || PRESS_RE.test(a.context) ? 1 : 2;
    ranked.push({ url: url.toString(), rank, order });
  });
  ranked.sort((a, b) => a.rank - b.rank || a.order - b.order);
  const picked: string[] = [];
  const seen = new Set<string>();
  for (const row of ranked) {
    if (picked.length >= MAX_EXTERNAL_LINK_CHECKS) break;
    // Un seul lien testé par domaine pour rester rapide.
    const host = hostKey(new URL(row.url).hostname);
    if (seen.has(host)) continue;
    seen.add(host);
    picked.push(row.url);
  }
  const CONCURRENCY = 4;
  const checkOne = async (url: string): Promise<number | 'erreur'> => {
    try {
      const res = await safeFetch(url, core.fetchOpts({ method: 'GET', maxBytes: 60_000, allowNonHtml: true, timeoutMs: 5_000 }));
      return res.status;
    } catch {
      return 'erreur';
    }
  };
  for (let i = 0; i < picked.length; i += CONCURRENCY) {
    if (Date.now() >= core.deadlineAt) {
      core.budgetExceeded = true;
      break;
    }
    const chunk = picked.slice(i, i + CONCURRENCY);
    const statuses = await Promise.all(chunk.map((url) => checkOne(url)));
    chunk.forEach((url, idx) => result.set(url, statuses[idx]));
  }
  return result;
}

interface OutcomeInput {
  core: AuditCore;
  collected: CollectedPage[];
  links: LinkCheck[];
  allAnchors: ReturnType<typeof collectAnchors>;
  images: Map<string, EvidenceImage>;
  externalStatus: Map<string, number | 'erreur'>;
  render: RenderSummary;
  mobileMetrics: RenderMetrics | null;
  mobileUrl: string | null;
}

function finalizeOutcome(input: OutcomeInput): AuditRunResult {
  const { core, collected, links, allAnchors, images, externalStatus, render, mobileMetrics, mobileUrl } = input;
  const primaryPages = collected.map((c) => c.primary);
  const signalDocs: PageDoc[] = [];
  for (const c of collected) {
    if (c.variants.length > 0) {
      // Bureau d'abord, puis mobile (les règles dédupliquent et gardent la meilleure preuve).
      const ordered = [...c.variants].sort((a, b) => (a.device === 'desktop' ? -1 : b.device === 'desktop' ? 1 : 0));
      for (const v of ordered) signalDocs.push(v.doc);
    } else {
      signalDocs.push(c.primary);
    }
  }
  const home = primaryPages[0];
  core.emit('analyse', 5, `Analyse de ${primaryPages.length} page${primaryPages.length > 1 ? 's' : ''}`);

  const signals: PageSignals[] = signalDocs.map((page) => extractPageSignals(page, core.now));
  const homeVariants = signalDocs
    .filter((d) => d.role === 'accueil')
    .map((d) => ({
      device: d.render?.device ?? ('desktop' as RenderDevice),
      pageUrl: d.url,
      firstScreenRatio: signals.find((s) => s.page === d)?.firstScreenRatio ?? null,
      firstProofInViewport: d.render?.metrics.firstProofInViewport ?? null,
    }));

  const ctx: RuleContext = {
    now: core.now,
    home,
    pages: primaryPages,
    signals,
    anchors: allAnchors,
    links,
    maxPages: core.maxPages,
    render: {
      mode: render.mode,
      partial: render.partial,
      homeVariants,
      mobileMetrics,
      mobileUrl,
      images,
      externalStatus,
    },
  };
  const criteria = evaluateRulesV3(ctx);
  const summary = summarizeScore(criteria);

  core.emit('score', 6, 'Score calculé');
  const analyzed: AnalyzedPage[] = collected.map((c) => {
    const p = c.primary;
    return {
      url: p.url,
      role: p.role,
      httpStatus: p.status,
      title: p.title,
      wordCount: p.wordCount,
      render: c.rendered ? 'navigateur' : 'html_brut',
      devices: c.devices.length ? c.devices : undefined,
    };
  });

  return {
    ok: true,
    outcome: {
      score: summary.score,
      band: summary.band.id,
      gridVersion: GRID_VERSION,
      criteria,
      subscores: summary.subscores,
      topBrakes: summary.topBrakes,
      pages: analyzed,
      links: links.map((l) => ({ url: l.url, status: l.status === 'robots' ? 'robots' : l.status })),
      render,
    },
  };
}

/* ----------------------- Mode HTML brut (repli / tests) --------------------- */

async function runHtmlAudit(input: RunAuditInput, partialReason: string): Promise<AuditRunResult> {
  const prepared = await prepareCore(input);
  if (!prepared.ok) return prepared.result;
  const core = prepared.core;
  const { entryUrl, rules, maxPages, emit } = core;

  /* 3. Page d'accueil */
  emit('accueil', 2, 'Lecture de la page d’accueil');
  let homeRes: SafeFetchResult;
  try {
    homeRes = await safeFetch(entryUrl.toString(), core.fetchOpts());
  } catch (error) {
    const e = errorCodeOf(error);
    return fail(e.code, e.message);
  }
  if (homeRes.status >= 400) {
    return fail('http_erreur', `Le site a répondu avec le code HTTP ${homeRes.status}. Vérifiez l’adresse ou réessayez plus tard.`);
  }
  const homeFinalUrl = new URL(homeRes.url);
  const home = parsePage(homeRes.url, 'accueil', homeRes.status, homeRes.body, homeRes.headers);
  if (SOFT_BLOCK_RE.test(home.title)) {
    return fail('inaccessible', 'Le site semble bloquer les visites automatiques (page de protection). Aucun score n’est produit.');
  }

  const homeCanonical = normalizePageUrl(homeFinalUrl);
  const knownByUrl = new Map<string, LinkCheck['status']>();
  knownByUrl.set(homeCanonical, home.status);
  const collected: CollectedPage[] = [{ role: 'accueil', primary: home, variants: [], rendered: false, devices: [], images: {} }];

  /* 4. Pages utiles */
  const candidates = discoverCandidates([home], core);
  const subPagesBudget = maxPages - 1;
  const tried = new Set<string>([homeCanonical]);
  let fetchedSubPages = 0;
  for (const role of ROLE_PRIORITY) {
    if (fetchedSubPages >= subPagesBudget) break;
    if (Date.now() >= core.deadlineAt) {
      core.budgetExceeded = true;
      break;
    }
    const roleCandidates = candidates.filter((c) => c.role === role).sort((a, b) => a.order - b.order);
    let attempts = 0;
    for (const candidate of roleCandidates) {
      if (fetchedSubPages >= subPagesBudget || attempts >= MAX_ATTEMPTS_PER_ROLE) break;
      if (tried.has(candidate.url)) continue;
      tried.add(candidate.url);
      attempts += 1;
      const target = new URL(candidate.url);
      if (!isPathAllowed(rules, `${target.pathname}${target.search}`)) {
        knownByUrl.set(candidate.url, 'robots');
        continue;
      }
      emit('pages', 3, `Page ${collected.length + 1} sur ${maxPages} : ${target.pathname}`);
      try {
        const remaining = core.deadlineAt - Date.now();
        if (remaining <= 1_000) {
          core.budgetExceeded = true;
          break;
        }
        const res = await safeFetch(candidate.url, core.fetchOpts({ timeoutMs: Math.min(7_000, remaining - 500) }));
        if (res.status >= 200 && res.status < 300) {
          const page = parsePage(res.url, role, res.status, res.body, res.headers);
          if (!SOFT_BLOCK_RE.test(page.title)) {
            collected.push({ role, primary: page, variants: [], rendered: false, devices: [], images: {} });
            knownByUrl.set(candidate.url, res.status);
            fetchedSubPages += 1;
            break;
          }
        }
        knownByUrl.set(candidate.url, res.status);
      } catch {
        knownByUrl.set(candidate.url, 'erreur');
      }
    }
  }
  if (fetchedSubPages + 1 < maxPages) {
    emit('pages', 3, `${collected.length} page${collected.length > 1 ? 's' : ''} analysée${collected.length > 1 ? 's' : ''}`);
  }

  /* 5. Liens */
  emit('liens', 4, 'Vérification des liens internes');
  const primaryPages = collected.map((c) => c.primary);
  const { links, allAnchors } = await checkLinks(core, primaryPages, rules, knownByUrl, homeCanonical);

  const render: RenderSummary = {
    mode: 'html_brut',
    partial: true,
    partialReason: core.budgetExceeded
      ? `${partialReason} Limite de temps atteinte : certaines pages ou vérifications ont été omises.`
      : partialReason,
    devices: [],
    confidence: 'basse',
  };

  return finalizeOutcome({
    core,
    collected,
    links,
    allAnchors,
    images: new Map(),
    externalStatus: new Map(),
    render,
    mobileMetrics: null,
    mobileUrl: null,
  });
}

/* ------------------------- Mode navigateur (par défaut) --------------------- */

interface RenderOptions {
  session: BrowserSession;
  auditId?: string;
  publicDir?: string;
  pageTimeoutMs: number;
  fixture?: RenderFixture;
  lookup?: LookupFn;
  checkDns?: boolean;
}

async function renderBoth(
  opts: RenderOptions,
  core: AuditCore,
  url: string,
  role: PageRole,
  pageIndex: number,
): Promise<{ variants: RenderedVariant[]; errors: { code: AuditErrorCode; message: string }[] }> {
  const isAllowedFinalUrl = (finalUrl: string): boolean => {
    try {
      const u = new URL(finalUrl);
      return isPathAllowed(core.rules, `${u.pathname}${u.search}`);
    } catch {
      return false;
    }
  };
  const attempts = await Promise.all(
    RENDER_DEVICES.map((device) =>
      opts.session
        .renderPage(url, {
          role,
          device,
          timeoutMs: opts.pageTimeoutMs,
          isAllowedFinalUrl,
          auditId: opts.auditId,
          publicDir: opts.publicDir,
          pageIndex,
          fixture: opts.fixture,
          lookup: opts.lookup,
          checkDns: opts.checkDns,
        })
        .catch(
          (error): RenderAttemptLike => ({
            ok: false,
            error: { code: 'inaccessible', message: (error as Error)?.message || 'Erreur du navigateur.' },
          }),
        ),
    ),
  );
  const variants: RenderedVariant[] = [];
  const errors: { code: AuditErrorCode; message: string }[] = [];
  for (const attempt of attempts) {
    if (attempt.ok) {
      if (attempt.variant.status < 400) variants.push(attempt.variant);
      else errors.push({ code: 'http_erreur', message: `Le site a répondu avec le code HTTP ${attempt.variant.status}.` });
    } else {
      errors.push(attempt.error);
    }
  }
  void role;
  void pageIndex;
  return { variants, errors };
}

type RenderAttemptLike = Awaited<ReturnType<BrowserSession['renderPage']>>;

function collectPageFromVariants(role: PageRole, variants: RenderedVariant[]): CollectedPage {
  const desktop = variants.find((v) => v.device === 'desktop');
  const mobile = variants.find((v) => v.device === 'mobile');
  const ordered = [desktop, mobile].filter((v): v is RenderedVariant => Boolean(v));
  const primary = ordered[0];
  const images: Record<string, EvidenceImage> = {};
  for (const v of ordered) {
    for (const [category, image] of Object.entries(v.images)) {
      images[`${v.device}|${category}`] = image;
      images[`${v.device}|${normalizePageUrl(new URL(v.finalUrl)).replace(/\/+$/, '')}|${category}`] = image;
    }
  }
  return {
    role,
    primary: primary.doc,
    variants: ordered,
    rendered: true,
    devices: ordered.map((v) => v.device),
    images,
    fallbackUrl: primary.finalUrl,
    fallbackStatus: primary.status,
  };
}

async function runBrowserAudit(input: RunAuditInput, preparedCore: AuditCore): Promise<AuditRunResult> {
  const core = preparedCore;
  const { entryUrl, rules, maxPages, emit } = core;
  const pageTimeoutMs = input.pageTimeoutMs ?? 20_000;

  let session: BrowserSession;
  try {
    session = input.openSession ? await input.openSession() : await openBrowserSession();
  } catch (error) {
    console.error('[clairmark] navigateur indisponible', error);
    const detail = (error instanceof Error ? error.message : String(error || 'erreur inconnue')).replace(/\s+/g, ' ').slice(0, 180);
    return runHtmlAudit(
      input,
      `Le navigateur d’analyse n’a pas pu démarrer (${detail}) : lecture partielle du HTML brut, contenu dynamique non rendu.`,
    );
  }

  try {
    const opts: RenderOptions = {
      session,
      auditId: input.auditId,
      publicDir: input.publicDir,
      pageTimeoutMs,
      fixture: input.fixture,
      lookup: input.lookup,
      checkDns: input.checkDns ?? (input.fixture ? false : undefined),
    };
    // En mode fixture, le DNS réel n'est pas consulté (les requêtes sont servies en mémoire).
    if (input.fixture) opts.checkDns = false;

    /* 3. Page d'accueil : rendu mobile + bureau */
    emit('accueil', 2, 'Ouverture de la page d’accueil dans le navigateur');
    const homeRender = await renderBoth(opts, core, entryUrl.toString(), 'accueil', 0);
    const knownByUrl = new Map<string, LinkCheck['status']>();

    const collected: CollectedPage[] = [];
    const homeFailureReason: string[] = [];
    let homeFallbackPartial = false;

    if (homeRender.variants.length > 0) {
      const homePage = collectPageFromVariants('accueil', homeRender.variants);
      collected.push(homePage);
      knownByUrl.set(normalizePageUrl(new URL(homePage.fallbackUrl!)), homePage.fallbackStatus!);
    } else {
      // Repli honnête : HTML brut pour l'accueil.
      homeFallbackPartial = true;
      let homeRes: SafeFetchResult | null = null;
      let fetchError: { code: AuditErrorCode; message: string } | null = null;
      try {
        homeRes = await safeFetch(entryUrl.toString(), core.fetchOpts());
      } catch (error) {
        fetchError = errorCodeOf(error);
      }
      if (!homeRes) {
        const first = homeRender.errors[0];
        // Une page interdite par robots ou une redirection interne reste une erreur claire, pas un score inventé.
        if (first && (first.code === 'robots_interdit' || first.code === 'adresse_interne_refusee' || first.code === 'http_erreur')) {
          return fail(first.code, first.message);
        }
        const e = fetchError ?? { code: 'inaccessible' as AuditErrorCode, message: 'Le site est inaccessible pour le moment.' };
        return fail(e.code, e.message);
      }
      if (homeRes.status >= 400) {
        return fail('http_erreur', `Le site a répondu avec le code HTTP ${homeRes.status}. Vérifiez l’adresse ou réessayez plus tard.`);
      }
      const home = parsePage(homeRes.url, 'accueil', homeRes.status, homeRes.body, homeRes.headers);
      if (SOFT_BLOCK_RE.test(home.title)) {
        return fail('inaccessible', 'Le site semble bloquer les visites automatiques (page de protection). Aucun score n’est produit.');
      }
      homeFailureReason.push(...homeRender.errors.map((e) => e.message));
      const homeCanonical = normalizePageUrl(new URL(homeRes.url));
      knownByUrl.set(homeCanonical, home.status);
      collected.push({
        role: 'accueil',
        primary: home,
        variants: [],
        rendered: false,
        devices: [],
        images: {},
        fallbackUrl: homeRes.url,
        fallbackStatus: home.status,
      });
    }

    const home = collected[0].primary;
    if (SOFT_BLOCK_RE.test(home.title)) {
      return fail('inaccessible', 'Le site semble bloquer les visites automatiques (page de protection). Aucun score n’est produit.');
    }
    // Redirection du domaine (ex. notion.so → notion.com) : le site réel devient la base des liens internes.
    const finalHomeUrl = new URL(collected[0].fallbackUrl ?? home.url);
    const finalHomeHost = hostKey(finalHomeUrl.hostname);
    if (finalHomeHost && finalHomeHost !== core.homeHost) {
      core.homeHost = finalHomeHost;
      core.siteOrigin = `${finalHomeUrl.protocol}//${finalHomeUrl.host}`;
    }
    const homeCanonical = normalizePageUrl(finalHomeUrl);
    const homeDocsForLinks = collected[0].variants.length ? collected[0].variants.map((v) => v.doc) : [home];

    /* 4. Pages utiles (max 4 au total, accueil compris) */
    const candidates = discoverCandidates(homeDocsForLinks, core);
    const subPagesBudget = maxPages - 1;
    const tried = new Set<string>([homeCanonical]);
    let fetchedSubPages = 0;
    const subFallbackCount: { count: number } = { count: 0 };

    for (const role of ROLE_PRIORITY) {
      if (fetchedSubPages >= subPagesBudget || core.budgetExceeded) break;
      const roleCandidates = candidates.filter((c) => c.role === role).sort((a, b) => a.order - b.order);
      let attempts = 0;
      for (const candidate of roleCandidates) {
        if (fetchedSubPages >= subPagesBudget || attempts >= MAX_ATTEMPTS_PER_ROLE || core.budgetExceeded) break;
        const remainingMs = core.deadlineAt - Date.now();
        if (remainingMs <= 3_000) {
          core.budgetExceeded = true;
          break;
        }
        if (tried.has(candidate.url)) continue;
        tried.add(candidate.url);
        attempts += 1;
        const target = new URL(candidate.url);
        if (!isPathAllowed(rules, `${target.pathname}${target.search}`)) {
          knownByUrl.set(candidate.url, 'robots');
          continue;
        }
        emit('pages', 3, `Page ${collected.length + 1} sur ${maxPages} : ${target.pathname}`);
        const subOpts: RenderOptions = { ...opts, pageTimeoutMs: Math.max(3_000, Math.min(pageTimeoutMs, remainingMs - 1_000)) };
        const rendered = await renderBoth(subOpts, core, candidate.url, role, collected.length);
        if (rendered.variants.length > 0) {
          const page = collectPageFromVariants(role, rendered.variants);
          collected.push(page);
          knownByUrl.set(candidate.url, page.fallbackStatus ?? 200);
          fetchedSubPages += 1;
          break;
        }
        // Rendu impossible pour cette page : repli HTML brut pour ne pas perdre l'information.
        try {
          const res = await safeFetch(candidate.url, core.fetchOpts({ timeoutMs: 7_000 }));
          if (res.status >= 200 && res.status < 300) {
            const page = parsePage(res.url, role, res.status, res.body, res.headers);
            if (!SOFT_BLOCK_RE.test(page.title)) {
              collected.push({
                role,
                primary: page,
                variants: [],
                rendered: false,
                devices: [],
                images: {},
                fallbackUrl: res.url,
                fallbackStatus: res.status,
              });
              knownByUrl.set(candidate.url, res.status);
              fetchedSubPages += 1;
              subFallbackCount.count += 1;
              break;
            }
          }
          knownByUrl.set(candidate.url, res.status);
        } catch {
          knownByUrl.set(candidate.url, 'erreur');
        }
      }
    }
    if (fetchedSubPages + 1 < maxPages) {
      emit('pages', 3, `${collected.length} page${collected.length > 1 ? 's' : ''} analysée${collected.length > 1 ? 's' : ''}`);
    }

    /* 5. Liens internes + liens de preuve externes */
    emit('liens', 4, 'Vérification des liens');
    const docsForLinks = collected.flatMap((c) => (c.variants.length ? c.variants.map((v) => v.doc) : [c.primary]));
    const { links, allAnchors } = await checkLinks(core, docsForLinks, rules, knownByUrl, homeCanonical);
    const externalStatus = await checkExternalProofLinks(core, allAnchors, Boolean(input.fixture));

    /* Images de preuve + mesures mobiles */
    const images = new Map<string, EvidenceImage>();
    for (const c of collected) {
      for (const [key, image] of Object.entries(c.images)) {
        if (!images.has(key)) images.set(key, image);
      }
    }
    const mobileVariant = collected[0].variants.find((v) => v.device === 'mobile');
    const mobileMetrics = mobileVariant?.doc.render?.metrics ?? null;
    const mobileUrl = mobileVariant?.finalUrl ?? null;

    /* Résumé de rendu */
    const renderedCount = collected.filter((c) => c.rendered).length;
    const fallbackCount = collected.length - renderedCount;
    const mode: RenderSummary['mode'] = renderedCount === collected.length ? 'navigateur' : renderedCount === 0 ? 'html_brut' : 'mixte';
    const devicesSet = new Set<RenderDevice>();
    for (const c of collected) for (const d of c.devices) devicesSet.add(d);
    const devices = RENDER_DEVICES.filter((d) => devicesSet.has(d));
    const mobileMissing = renderedCount > 0 && !mobileMetrics;
    const partial = mode !== 'navigateur' || mobileMissing || core.budgetExceeded;
    const reasons: string[] = [];
    if (homeFallbackPartial) {
      reasons.push(
        `Lecture partielle : la page d’accueil n’a pas pu être rendue dans le navigateur (${homeFailureReason[0] ?? 'erreur de rendu'}). Le HTML brut a été analysé, le contenu dynamique n’est pas rendu.`,
      );
    } else if (fallbackCount > 0 || subFallbackCount.count > 0) {
      reasons.push(
        `Lecture partielle : ${fallbackCount} page${fallbackCount > 1 ? 's' : ''} n’${fallbackCount > 1 ? 'ont' : 'a'} pas pu être rendue${fallbackCount > 1 ? 's' : ''} dans le navigateur ; leur HTML brut a été analysé.`,
      );
    }
    if (mobileMissing) reasons.push('La version mobile (390×844) n’a pas pu être rendue : les mesures de lisibilité mobiles ne sont pas vérifiables.');
    if (core.budgetExceeded) {
      reasons.push(
        'Limite de temps de l’analyse atteinte : certaines pages ou vérifications de liens ont été omises pour rendre le rapport à temps.',
      );
    }
    const confidence: RenderSummary['confidence'] = !partial && devices.includes('mobile') && devices.includes('desktop') ? 'haute' : renderedCount > 0 ? 'moyenne' : 'basse';
    const render: RenderSummary = {
      mode,
      partial,
      partialReason: reasons[0],
      devices,
      confidence,
    };

    return finalizeOutcome({
      core,
      collected,
      links,
      allAnchors,
      images,
      externalStatus,
      render,
      mobileMetrics,
      mobileUrl,
    });
  } catch (error) {
    console.error('[clairmark] erreur de rendu', error);
    return fail('erreur_interne', 'L’analyse a rencontré un problème inattendu pendant le rendu. Réessayez dans un instant.');
  } finally {
    await session.close().catch(() => undefined);
  }
}

/* ------------------------------- Point d'entrée ----------------------------- */

export async function runAudit(input: RunAuditInput): Promise<AuditRunResult> {
  const mode = input.renderer ?? 'auto';
  const useBrowser = mode === 'browser' || (mode === 'auto' && input.transport === undefined);
  if (!useBrowser) {
    return runHtmlAudit(input, 'Rendu navigateur désactivé : lecture du HTML brut uniquement, contenu dynamique non rendu.');
  }
  const prepared = await prepareCore(input);
  if (!prepared.ok) return prepared.result;
  return runBrowserAudit(input, prepared.core);
}

function dedupeLinks(links: LinkCheck[]): LinkCheck[] {
  const seen = new Set<string>();
  const out: LinkCheck[] = [];
  for (const link of links) {
    if (seen.has(link.url)) continue;
    seen.add(link.url);
    out.push(link);
  }
  return out;
}

/** Extrait le domaine normalisé d'une URL d'audit valide (pour la limite par domaine). */
export function domainOfAuditUrl(raw: string): string | null {
  const checked = validatePublicUrl(raw);
  if (!checked.ok) return null;
  return domainKeyOf(checked.url);
}

/** Nettoie un titre de page pour l'affichage. */
export function cleanTitle(title: string, fallback: string): string {
  const clean = normalizeWhitespace(title);
  return clean || fallback;
}

/** Résout un lien relatif par rapport à une page (ré-export pratique). */
export function resolveOnPage(pageUrl: string, href: string): string | null {
  const resolved = resolveHref(pageUrl, href);
  return resolved ? resolved.toString() : null;
}
