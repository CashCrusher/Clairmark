import type {
  AnalyzedPage,
  AuditErrorCode,
  AuditOutcome,
  AuditProgress,
  PageRole,
} from '../domain';
import { GRID_VERSION } from '../grid';
import { summarizeScore } from '../scoring';
import { normalizeWhitespace, parsePage, resolveHref, looksLikeAsset } from './html';
import type { PageDoc } from './html';
import { EMPTY_ROBOTS, isPathAllowed, parseRobots } from './robots';
import type { RobotsRules } from './robots';
import { SafeFetchError, safeFetch } from './safe-fetch';
import type { LookupFn, SafeFetchOptions, SafeFetchResult } from './safe-fetch';
import { ROLE_PRIORITY, classifyPath, collectAnchors, evaluateRules } from './rules';
import type { LinkCheck } from './rules';
import { extractPageSignals } from './signals';
import { AUDIT_STEPS, AUDIT_STEP_COUNT } from '../steps';
import { domainKeyOf, hostKey, normalizePageUrl, validatePublicUrl } from './url';

/**
 * Moteur d'audit d'URL : règles d'abord, sans IA.
 * 100 % déterministe : mêmes pages + même date → même score.
 * Le contenu des pages est traité comme non fiable (texte analysé, jamais exécuté).
 */

export const DEFAULT_MAX_PAGES = 4;
export const MAX_LINK_CHECKS = 20;
export const MAX_ATTEMPTS_PER_ROLE = 2;
export const STEP_COUNT = AUDIT_STEP_COUNT;
export { AUDIT_STEPS };

export type AuditRunResult =
  | { ok: true; outcome: AuditOutcome }
  | { ok: false; error: { code: AuditErrorCode; message: string } };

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
}

function fail(code: AuditErrorCode, message: string): AuditRunResult {
  return { ok: false, error: { code, message } };
}

function errorCodeOf(error: unknown): { code: AuditErrorCode; message: string } {
  if (error instanceof SafeFetchError) return { code: error.code, message: error.message };
  return { code: 'erreur_interne', message: 'L’analyse a rencontré un problème inattendu. Réessayez dans un instant.' };
}

const SOFT_BLOCK_RE = /just a moment|attention required|access denied|checking your browser|captcha|cf-browser-verification/i;

export async function runAudit(input: RunAuditInput): Promise<AuditRunResult> {
  const now = input.now ?? new Date();
  const envMaxPages = Number(process.env.CLAIRMARK_MAX_PAGES);
  const maxPages = Math.max(1, Math.min(10, input.maxPages ?? (Number.isFinite(envMaxPages) && envMaxPages > 0 ? envMaxPages : DEFAULT_MAX_PAGES)));
  const effectiveCheckDns = input.checkDns ?? input.transport === undefined;

  const emit = (step: AuditProgress['step'], stepIndex: number, detail: string) => {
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
  const checked = validatePublicUrl(input.url);
  if (!checked.ok) return fail(checked.code, checked.message);
  const entryUrl = checked.url;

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

  /* 3. Page d'accueil */
  emit('accueil', 2, 'Lecture de la page d’accueil');
  const entryPath = `${entryUrl.pathname}${entryUrl.search}`;
  if (!isPathAllowed(rules, entryPath)) {
    return fail(
      'robots_interdit',
      'Le fichier robots.txt du site interdit l’analyse de cette page. Clairmark respecte cette règle : aucun score n’est produit.',
    );
  }

  let homeRes: SafeFetchResult;
  try {
    homeRes = await safeFetch(entryUrl.toString(), fetchOpts());
  } catch (error) {
    const e = errorCodeOf(error);
    return fail(e.code, e.message);
  }
  if (homeRes.status >= 400) {
    return fail(
      'http_erreur',
      `Le site a répondu avec le code HTTP ${homeRes.status}. Vérifiez l’adresse ou réessayez plus tard.`,
    );
  }

  const homeFinalUrl = new URL(homeRes.url);
  void homeFinalUrl;
  const home = parsePage(homeRes.url, 'accueil', homeRes.status, homeRes.body);
  if (SOFT_BLOCK_RE.test(home.title)) {
    return fail(
      'inaccessible',
      'Le site semble bloquer les visites automatiques (page de protection). Aucun score n’est produit.',
    );
  }
  // Page quasi vide ou sans contenu exploitable : on continue, le score le reflétera.

  const homeHost = hostKey(new URL(home.url).hostname);
  const siteOrigin = `${new URL(home.url).protocol}//${new URL(home.url).host}`;
  const pages: PageDoc[] = [home];
  const homeCanonical = normalizePageUrl(homeFinalUrl);
  const knownByUrl = new Map<string, LinkCheck['status']>();
  knownByUrl.set(homeCanonical, home.status);

  /* 4. Pages utiles (max 4 au total, accueil compris) */
  const homeAnchors = collectAnchors([home]);
  const isInternal = (a: { host: string }) => hostKey(a.host) === homeHost;

  interface Candidate {
    url: string;
    role: PageRole;
    order: number;
  }
  const candidates: Candidate[] = [];
  const candidateSeen = new Set<string>();
  homeAnchors.forEach((anchor, order) => {
    if (!isInternal(anchor)) return;
    if (looksLikeAsset(new URL(anchor.url))) return;
    const role = classifyPath(anchor.pathname);
    if (role === 'autre') return;
    const normalized = normalizePageUrl(new URL(anchor.url));
    if (candidateSeen.has(normalized)) return;
    if (!normalized.startsWith(siteOrigin)) return;
    candidateSeen.add(normalized);
    candidates.push({ url: normalized, role, order });
  });

  const subPagesBudget = maxPages - 1;
  const tried = new Set<string>([homeCanonical]);
  let fetchedSubPages = 0;

  for (const role of ROLE_PRIORITY) {
    if (fetchedSubPages >= subPagesBudget) break;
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
      emit('pages', 3, `Page ${pages.length + 1} sur ${maxPages} : ${target.pathname}`);
      try {
        const res = await safeFetch(candidate.url, fetchOpts({ timeoutMs: 7_000 }));
        if (res.status >= 200 && res.status < 300) {
          const page = parsePage(res.url, role, res.status, res.body);
          if (!SOFT_BLOCK_RE.test(page.title)) {
            pages.push(page);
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
    emit('pages', 3, `${pages.length} page${pages.length > 1 ? 's' : ''} analysée${pages.length > 1 ? 's' : ''}`);
  }

  /* 5. Contrôle des liens internes */
  emit('liens', 4, 'Vérification des liens internes');
  const allAnchors = collectAnchors(pages);
  const linkCandidates: string[] = [];
  const linkSeen = new Set<string>();
  const roleRank = new Map<PageRole, number>(ROLE_PRIORITY.map((r, i) => [r, i]));
  const internalTargets = allAnchors
    .filter((a) => isInternal(a) && !looksLikeAsset(new URL(a.url)))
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
      const res = await safeFetch(url, fetchOpts({ maxBytes: 300_000, allowNonHtml: true, timeoutMs: 6_000 }));
      return res.status;
    } catch {
      return 'erreur';
    }
  };
  for (let i = 0; i < toCheck.length; i += CONCURRENCY) {
    const chunk = toCheck.slice(i, i + CONCURRENCY);
    const statuses = await Promise.all(chunk.map((url) => checkOne(url)));
    chunk.forEach((url, idx) => linkResults.set(url, statuses[idx]));
  }

  const links: LinkCheck[] = [];
  for (const url of linkCandidates) {
    const alreadyKnown = knownByUrl.has(url);
    if (alreadyKnown && url === homeCanonical) continue;
    const status = linkResults.get(url) ?? knownByUrl.get(url);
    if (status !== undefined) links.push({ url, status });
  }

  /* 6. Analyse par règles */
  emit('analyse', 5, `Analyse de ${pages.length} page${pages.length > 1 ? 's' : ''}`);
  const signals = pages.map((page) => extractPageSignals(page, now));
  const dedupLinks = dedupeLinks(links);

  const criteria = evaluateRules({
    now,
    home,
    pages,
    signals,
    anchors: allAnchors,
    links: dedupLinks,
    maxPages,
  });
  const summary = summarizeScore(criteria);

  /* 7. Score */
  emit('score', 6, 'Score calculé');
  const analyzed: AnalyzedPage[] = pages.map((page) => ({
    url: page.url,
    role: page.role,
    httpStatus: page.status,
    title: page.title,
    wordCount: page.wordCount,
  }));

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
      links: dedupLinks.map((l) => ({ url: l.url, status: l.status === 'robots' ? 'robots' : l.status })),
    },
  };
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
