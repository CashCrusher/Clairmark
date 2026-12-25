import * as cheerio from 'cheerio';
import type {
  AiWebResearch,
  WebDomainInfo,
  WebSearchConfidence,
  WebSearchHit,
  WebSearchReport,
  WebSearchUnverified,
} from '../domain';
import type { SafeFetchOptions } from './safe-fetch';
import { safeFetch } from './safe-fetch';

/**
 * Recherche en ligne réelle et gratuite (sans clé) : Bing RSS + vérification
 * de chaque page trouvée (statut HTTP, date, identité de l'entreprise) + RDAP
 * pour l'existence et l'ancienneté du domaine.
 * Aucun résultat n'est affirmé sans preuve d'identité (domaine ou nom).
 * Les accès bloqués (403, 429, erreur réseau) sont rapportés tels quels et ne
 * sont jamais comptés comme absence de preuve.
 */

interface BingItem {
  title: string;
  link: string;
  description: string;
}

export function parseBingRss(xml: string): BingItem[] {
  const $ = cheerio.load(xml, { xmlMode: true });
  const items: BingItem[] = [];
  $('item').each((_, el) => {
    const title = cleanText($(el).find('title').first().text());
    const link = cleanText($(el).find('link').first().text());
    const description = cleanText($(el).find('description').first().text());
    if (link && /^https?:\/\//i.test(link)) items.push({ title, link, description });
  });
  return items;
}

function cleanText(input: string): string {
  return input.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/\s+/g, ' ').trim();
}

export function normalizeMatchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function domainCore(domain: string): string {
  return domain.replace(/^www\./, '').split('.')[0].toLowerCase();
}

/** Vrai si le texte normalisé contient le mot entier (évite « temoign » dans « témoignage »). */
function hasToken(normalized: string, token: string): boolean {
  if (!token) return false;
  return ` ${normalized} `.includes(` ${token} `);
}

/** Vrai si le texte ou l'URL mentionne le domaine ou le nom de marque. */
export function identityMatches(
  text: string,
  url: string,
  brand: string,
  domain: string,
  siteHost?: string,
): { matched: boolean; matchedBy: string } {
  const normText = normalizeMatchText(text);
  const normUrl = normalizeMatchText(url);
  const brandNorm = normalizeMatchText(brand).replace(/\s+/g, ' ');
  const core = domainCore(domain);
  const domainNorm = normalizeMatchText(domain.replace(/^www\./, ''));
  const combined = `${normText} ${normUrl}`;
  const urlHost = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    } catch {
      return '';
    }
  })();
  const hostIsSite = urlHost === domain.replace(/^www\./, '').toLowerCase() || (siteHost !== undefined && urlHost === siteHost);
  const hasDomain = normUrl.includes(domainNorm) || normText.includes(domainNorm);
  const hasCore = core.length >= 4 && hasToken(combined, core);
  const brandWords = brandNorm.split(' ').filter((w) => w.length >= 3);
  const hasBrand = brandWords.length > 0 && brandWords.every((w) => hasToken(combined, w));
  if (hostIsSite || hasDomain) return { matched: true, matchedBy: hasBrand ? 'domaine + nom' : 'domaine' };
  if (hasBrand && (hasCore || core.length < 4)) return { matched: true, matchedBy: 'nom' };
  if (hasBrand) return { matched: true, matchedBy: 'nom' };
  if (hasCore) return { matched: true, matchedBy: 'domaine' };
  return { matched: false, matchedBy: '' };
}

export function classifyPlatform(url: string): { platform: WebSearchHit['platform']; label: string } {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { platform: 'mention', label: 'Mention' };
  }
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'trustpilot.com' || host.endsWith('.trustpilot.com')) return { platform: 'trustpilot', label: 'Trustpilot' };
  if (host === 'g2.com' || host.endsWith('.g2.com')) return { platform: 'g2', label: 'G2' };
  if (host === 'capterra.com' || host.endsWith('.capterra.com') || host.includes('capterra.')) return { platform: 'capterra', label: 'Capterra' };
  if (host === 'producthunt.com' || host.endsWith('.producthunt.com')) return { platform: 'producthunt', label: 'Product Hunt' };
  if (host === 'apps.apple.com' || host === 'itunes.apple.com' || host === 'play.google.com') return { platform: 'appstore', label: 'App Store' };
  if (host === 'google.com' || host.includes('google.')) {
    if (u.pathname.includes('/maps') || u.pathname.includes('/search') || u.pathname.includes('/store')) return { platform: 'google', label: 'Avis Google' };
  }
  if (host === 'crunchbase.com' || host.endsWith('.crunchbase.com')) return { platform: 'crunchbase', label: 'Crunchbase' };
  if (host === 'wikipedia.org' || host.endsWith('.wikipedia.org')) return { platform: 'wikipedia', label: 'Wikipédia' };
  if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) {
    if (u.pathname.startsWith('/in/')) return { platform: 'linkedin', label: 'LinkedIn fondateur' };
    return { platform: 'linkedin', label: 'LinkedIn entreprise' };
  }
  if (/(^|\.)(twitter\.com|x\.com|facebook\.com|instagram\.com|youtube\.com|tiktok\.com|github\.com)$/.test(host)) {
    return { platform: 'social', label: 'Réseau social' };
  }
  if (/(trustpilot|g2|capterra|producthunt|linkedin)/i.test(host + u.pathname)) return { platform: 'mention', label: 'Mention' };
  if (/(blog|news|presse|press|media|journal|magazine|article|actualite)/i.test(host + u.pathname) || /\/(20\d{2}|article|blog|actualite)\//i.test(u.pathname)) {
    return { platform: 'presse', label: 'Presse / blog' };
  }
  return { platform: 'mention', label: 'Mention' };
}

export function extractRating(text: string): string | undefined {
  const m =
    text.match(/"ratingValue"\s*:\s*"?(\d(?:[.,]\d)?)"?/i) ??
    text.match(/(?:trustscore|note|rating|évaluation|evaluation|rated)\s*[:\-]?\s*(\d[.,]\d)\s*(?:\/\s*5|\/\s*10|sur\s*5|out of\s*5)?/i) ??
    text.match(/(\d[.,]\d)\s*(?:\/\s*5|\/\s*10|sur\s*5|out of\s*5)/i);
  if (!m) return undefined;
  const value = m[1].replace(',', '.');
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 10) return undefined;
  if (num > 5) return `${value.replace('.', ',')}/10`;
  return `${value.replace('.', ',')}/5`;
}

/** Nombre d'avis lisible dans une page ou un JSON-LD (reviewCount, ratingCount, « 1 234 avis »). */
export function extractReviewCount(text: string): number | undefined {
  const fromLd = text.match(/"(?:reviewCount|ratingCount)"\s*:\s*"?(\d{1,9})"?/i);
  if (fromLd) {
    const n = Number(fromLd[1]);
    if (Number.isFinite(n) && n > 0 && n <= 20_000_000) return n;
  }
  const m = text.match(/(\d[\d\s\u00a0.,]*\d|\d)\s*(?:\+)?\s*(?:avis|reviews?|[ée]valuations?|ratings?)\b/i);
  if (!m) return undefined;
  const raw = m[1].replace(/[\s\u00a0]/g, '');
  // « 1,234 » ou « 1.234 » = milliers ; « 4,8 » = décimal (mais un nombre d'avis est entier).
  let n = Number(raw);
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(raw)) n = Number(raw.replace(/[.,]/g, ''));
  else n = Number(raw.replace(',', '.'));
  if (!Number.isFinite(n)) return undefined;
  const value = Math.round(n);
  if (value > 0 && value <= 20_000_000) return value;
  return undefined;
}

/** Requêtes gratuites couvrant avis, presse, profils sociaux, comparatifs et existence du domaine. */
export function buildQueries(brand: string, domain: string): string[] {
  const b = brand.trim();
  const d = domain.replace(/^www\./, '');
  const list = [
    `"${d}" avis OR trustpilot OR g2 OR capterra`,
    `"${b}" trustpilot OR g2 OR capterra OR producthunt`,
    `"${b}" site:trustpilot.com`,
    `"${b}" site:g2.com`,
    `"${b}" site:capterra.com`,
    `"${b}" site:producthunt.com`,
    `"${b}" site:apps.apple.com OR site:play.google.com`,
    `"${b}" "avis" OR "reviews" OR "note moyenne"`,
    `"${b}" linkedin entreprise OR fondateur`,
    `"${b}" avis OR presse OR interview OR article OR "ils parlent de nous"`,
    `"${b}" alternatives OR concurrents OR comparatif OR "vs"`,
    `"${b}" site:crunchbase.com OR site:wikipedia.org OR "date de création" OR "founded"`,
    `"${d}" -site:${d}`,
  ];
  return Array.from(new Set(list.map((q) => q.trim()).filter(Boolean)));
}

function platformRank(platform: WebSearchHit['platform']): number {
  const order: Record<WebSearchHit['platform'], number> = {
    trustpilot: 0,
    g2: 1,
    capterra: 2,
    producthunt: 3,
    appstore: 4,
    google: 5,
    linkedin: 6,
    crunchbase: 7,
    wikipedia: 8,
    social: 9,
    presse: 10,
    mention: 11,
  };
  return order[platform];
}

function htmlToText(html: string): { title: string; text: string } {
  const $ = cheerio.load(html);
  // Les données structurées (JSON-LD) portent souvent la note et le nombre d'avis : on les garde avant de retirer les scripts.
  const ld = $('script[type="application/ld+json"]')
    .toArray()
    .map((el) => $(el).text())
    .join(' ')
    .slice(0, 20_000);
  $('script, style, noscript, svg, template').remove();
  return { title: cleanText($('title').first().text()), text: `${cleanText($('body').text()).slice(0, 20_000)} ${ld}` };
}

export function formatFrenchDate(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

/* ------------------------------ Cache recherche ---------------------------- */

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const REPORT_CACHE = new Map<string, CacheEntry<WebSearchReport>>();
const RESEARCH_CACHE = new Map<string, CacheEntry<AiWebResearch>>();

function cacheTtlMs(): number {
  const n = Number(process.env.CLAIRMARK_WEB_CACHE_TTL_MIN);
  const minutes = Number.isFinite(n) ? n : 360;
  return minutes > 0 ? minutes * 60_000 : 0;
}

/** Vide le cache de recherche (tests). */
export function resetWebSearchCacheForTests(): void {
  REPORT_CACHE.clear();
  RESEARCH_CACHE.clear();
}

function defaultUseCache(fetchOpts: (extra?: Partial<SafeFetchOptions>) => SafeFetchOptions): boolean {
  // En test (transport injecté) on ne réutilise pas un résultat d'un autre appel.
  return !fetchOpts({}).transport;
}

/* --------------------------------- Recherche ------------------------------- */

interface CandidateItem extends BingItem {
  query: string;
  platform: WebSearchHit['platform'];
  label: string;
}

async function runBingQueries(params: {
  queries: string[];
  fetchOpts: (extra?: Partial<SafeFetchOptions>) => SafeFetchOptions;
  deadlineAt: number;
  queryTimeout: number;
}): Promise<{ candidates: CandidateItem[]; errors: string[] }> {
  const { queries, fetchOpts, deadlineAt, queryTimeout } = params;
  const errors: string[] = [];
  const raw: (BingItem & { query: string })[] = [];
  for (const query of queries) {
    if (Date.now() >= deadlineAt - 4_000) {
      errors.push(`Recherche interrompue par la limite de temps : ${query}`);
      continue;
    }
    const url = new URL('https://www.bing.com/search');
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'rss');
    url.searchParams.set('setlang', 'fr');
    url.searchParams.set('cc', 'FR');
    try {
      const res = await safeFetch(url.toString(), fetchOpts({ method: 'GET', maxBytes: 500_000, allowNonHtml: true, timeoutMs: queryTimeout }));
      if (res.status !== 200) {
        errors.push(`Bing RSS HTTP ${res.status} pour « ${query} »`);
        continue;
      }
      const items = parseBingRss(res.body);
      for (const item of items) {
        if (raw.length >= 40) break;
        raw.push({ ...item, query });
      }
    } catch (error) {
      errors.push(`Recherche impossible pour « ${query} » (${(error as Error)?.message || 'erreur réseau'})`);
    }
  }
  return { candidates: dedupeCandidates(raw), errors };
}

function dedupeCandidates(raw: (BingItem & { query: string })[]): CandidateItem[] {
  const deduped = new Map<string, CandidateItem>();
  for (const item of raw) {
    const platform = classifyPlatform(item.link);
    let key: string;
    try {
      const u = new URL(item.link);
      u.hash = '';
      u.search = '';
      key = u.toString().replace(/\/+$/, '');
    } catch {
      continue;
    }
    const existing = deduped.get(key);
    if (existing) {
      if (platformRank(platform.platform) < platformRank(existing.platform)) {
        existing.platform = platform.platform;
        existing.label = platform.label;
      }
      continue;
    }
    deduped.set(key, { ...item, link: key, platform: platform.platform, label: platform.label });
  }
  return Array.from(deduped.values()).sort(
    (a, b) => platformRank(a.platform) - platformRank(b.platform) || a.title.localeCompare(b.title),
  );
}

function confidenceOf(ok: boolean, status: number | 'erreur', matchedBy: string): WebSearchConfidence {
  void status;
  // Élevée : page lue et marque confirmée dans son contenu. Moyenne : page lue sans le nom, ou page bloquée avec identité confirmée. Faible : page bloquée, identité seulement déduite du nom.
  if (ok && /nom/.test(matchedBy)) return 'high';
  if (ok) return 'medium';
  if (/domaine/.test(matchedBy)) return 'medium';
  return 'low';
}

async function verifyCandidates(params: {
  candidates: CandidateItem[];
  brand: string;
  domain: string;
  searchedAt: string;
  deadlineAt: number;
  fetchOpts: (extra?: Partial<SafeFetchOptions>) => SafeFetchOptions;
  maxVerify: number;
}): Promise<{ hits: WebSearchHit[]; errors: string[]; unverified: WebSearchUnverified[] }> {
  const { candidates, brand, domain, searchedAt, deadlineAt, fetchOpts, maxVerify } = params;
  const hits: WebSearchHit[] = [];
  const errors: string[] = [];
  const unverified: WebSearchUnverified[] = [];
  for (const item of candidates.slice(0, maxVerify)) {
    if (Date.now() >= deadlineAt - 2_000) {
      errors.push(`Vérification interrompue par la limite de temps : ${item.link}`);
      break;
    }
    let status: number | 'erreur' = 'erreur';
    let pageTitle = item.title;
    let pageText = '';
    let ok = false;
    try {
      const res = await safeFetch(item.link, fetchOpts({ method: 'GET', maxBytes: 160_000, allowNonHtml: true, timeoutMs: 5_000 }));
      status = res.status;
      if (res.status >= 200 && res.status < 400 && /html|text/i.test(res.contentType)) {
        const parsed = htmlToText(res.body);
        pageTitle = parsed.title || item.title;
        pageText = parsed.text;
        ok = true;
      }
    } catch {
      status = 'erreur';
    }
    const corpus = `${pageTitle} ${pageText} ${item.title} ${item.description}`;
    const identity = identityMatches(corpus, item.link, brand, domain);
    // Identité vérifiée : sur la page chargée si disponible, sinon sur le titre/snippet du moteur.
    const verified = ok ? identity.matched : identityMatches(`${item.title} ${item.description}`, item.link, brand, domain).matched;
    if (!verified) {
      // On ne garde que les liens qui mentionnent la marque ou le domaine (titre, extrait ou URL) : les autres sont du bruit du moteur.
      const related = identityMatches(`${item.title} ${item.description}`, item.link, brand, domain).matched;
      if (!related) continue;
      // Identité non confirmée : on le dit, sans compter cela comme une absence de preuve.
      unverified.push({
        url: item.link,
        platformLabel: item.label,
        status,
        reason: ok
          ? 'La page ne mentionne ni le domaine ni le nom de la marque.'
          : `Page non chargée (${status === 'erreur' ? 'erreur réseau' : `HTTP ${status}`}) et identité non confirmée par le titre ou l’URL.`,
      });
      continue;
    }
    const ratingCorpus = `${pageTitle} ${pageText.slice(0, 6000)} ${item.description}`;
    const rating = extractRating(ratingCorpus);
    const reviewCount = extractReviewCount(ratingCorpus);
    hits.push({
      url: item.link,
      title: cleanText(pageTitle || item.title),
      snippet: cleanText(item.description).slice(0, 260),
      platform: item.platform,
      platformLabel: item.label,
      httpStatus: status,
      checkedAt: searchedAt,
      verified: true,
      matchedBy: identity.matchedBy || 'nom',
      query: item.query,
      rating,
      reviewCount,
      confidence: confidenceOf(ok, status, identity.matchedBy || 'nom'),
    });
  }
  return { hits, errors, unverified };
}

/* ------------------------------ Existence du domaine ----------------------- */

export function parseRdapRegistration(payload: unknown): { registeredAt?: string; registrar?: string } {
  if (!payload || typeof payload !== 'object') return {};
  const root = payload as Record<string, unknown>;
  const events = Array.isArray(root.events) ? (root.events as Array<Record<string, unknown>>) : [];
  const reg = events.find((e) => /registration|registered/i.test(String(e.eventAction ?? '')));
  const registeredAt = typeof reg?.eventDate === 'string' ? reg.eventDate : undefined;
  let registrar: string | undefined;
  const entities = Array.isArray(root.entities) ? (root.entities as Array<Record<string, unknown>>) : [];
  for (const entity of entities) {
    if (!Array.isArray(entity.roles) || !(entity.roles as unknown[]).includes('registrar')) continue;
    const vcard = Array.isArray(entity.vcardArray) ? (entity.vcardArray as unknown[]) : [];
    const props = Array.isArray(vcard[1]) ? (vcard[1] as unknown[][]) : [];
    const fn = props.find((p) => Array.isArray(p) && p[0] === 'fn');
    if (fn && typeof fn[3] === 'string') {
      registrar = fn[3];
      break;
    }
  }
  return { registeredAt, registrar };
}

export async function fetchDomainInfo(params: {
  domain: string;
  now: Date;
  deadlineAt: number;
  fetchOpts: (extra?: Partial<SafeFetchOptions>) => SafeFetchOptions;
}): Promise<WebDomainInfo> {
  const { domain, now, deadlineAt, fetchOpts } = params;
  const sourceUrl = `https://rdap.org/domain/${encodeURIComponent(domain.replace(/^www\./, ''))}`;
  const checkedAt = now.toISOString();
  if (Date.now() >= deadlineAt - 2_000) {
    return { domain, sourceUrl, checkedAt, status: 'erreur', note: 'Information sur le domaine non vérifiée : limite de temps atteinte.' };
  }
  try {
    const res = await safeFetch(sourceUrl, fetchOpts({ method: 'GET', maxBytes: 300_000, allowNonHtml: true, timeoutMs: 5_000 }));
    if (res.status !== 200) {
      return { domain, sourceUrl, checkedAt, status: 'indisponible', note: `Registre RDAP indisponible (HTTP ${res.status}) : ancienneté du domaine non vérifiée.` };
    }
    let payload: unknown = null;
    try {
      payload = JSON.parse(res.body);
    } catch {
      payload = null;
    }
    const parsed = parseRdapRegistration(payload);
    if (!parsed.registeredAt) {
      return { domain, sourceUrl, checkedAt, status: 'indisponible', note: 'Registre RDAP sans date d’enregistrement lisible : ancienneté non vérifiée.' };
    }
    const registeredMs = Date.parse(parsed.registeredAt);
    if (!Number.isFinite(registeredMs)) {
      return { domain, sourceUrl, checkedAt, status: 'indisponible', note: 'Date d’enregistrement illisible : ancienneté non vérifiée.' };
    }
    const ageYears = Math.max(0, Math.floor(((now.getTime() - registeredMs) / (365.25 * 86_400_000)) * 10) / 10);
    return {
      domain,
      sourceUrl,
      checkedAt,
      status: 'ok',
      registeredAt: new Date(registeredMs).toISOString(),
      ageYears,
      ...(parsed.registrar ? { registrar: parsed.registrar } : {}),
      note: `Domaine enregistré le ${formatFrenchDate(new Date(registeredMs))} (environ ${ageYears} an${ageYears >= 2 ? 's' : ''}).`,
    };
  } catch (error) {
    return {
      domain,
      sourceUrl,
      checkedAt,
      status: 'erreur',
      note: `Registre RDAP inaccessible (${(error as Error)?.message || 'erreur réseau'}) : ancienneté du domaine non vérifiée.`,
    };
  }
}

/* ------------------------------ Recherche principale ----------------------- */

export async function searchWebPresence(params: {
  domain: string;
  brand: string;
  now: Date;
  deadlineAt: number;
  fetchOpts: (extra?: Partial<SafeFetchOptions>) => SafeFetchOptions;
  /** Désactivé pour les tests hors réseau / fixtures. */
  skip?: boolean;
  /** Force ou coupe le cache (par défaut : actif seulement sans transport de test). */
  useCache?: boolean;
}): Promise<WebSearchReport | null> {
  const { domain, brand, now, deadlineAt, fetchOpts, skip } = params;
  if (skip) return null;
  const searchedAt = now.toISOString();
  const dateFr = formatFrenchDate(now);
  const queries = buildQueries(brand, domain);
  const ttl = cacheTtlMs();
  const cacheable = (params.useCache ?? defaultUseCache(fetchOpts)) && ttl > 0;
  const cacheKey = `${domain.toLowerCase().replace(/^www\./, '')}|${brand.trim().toLowerCase()}`;
  if (cacheable) {
    const cached = REPORT_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > now.getTime()) return { ...cached.value, cached: true };
  }
  if (Date.now() >= deadlineAt - 4_000) {
    return {
      searchedAt,
      brand,
      domain,
      queries,
      hits: [],
      absent: false,
      summary: `Recherche en ligne non mesurée le ${dateFr} (limite de temps atteinte).`,
      searchErrors: ['Limite de temps atteinte avant la recherche en ligne.'],
    };
  }

  const { candidates, errors: queryErrors } = await runBingQueries({ queries, fetchOpts, deadlineAt, queryTimeout: 6_000 });
  const searchErrors = [...queryErrors];
  const { hits, errors: verifyErrors, unverified } = await verifyCandidates({
    candidates,
    brand,
    domain,
    searchedAt,
    deadlineAt,
    fetchOpts,
    maxVerify: 8,
  });
  searchErrors.push(...verifyErrors);

  const domainInfo = await fetchDomainInfo({ domain: domain.replace(/^www\./, ''), now, deadlineAt, fetchOpts }).catch(
    (error): WebDomainInfo => ({
      domain,
      sourceUrl: `https://rdap.org/domain/${encodeURIComponent(domain)}`,
      checkedAt: searchedAt,
      status: 'erreur',
      note: `Registre RDAP inaccessible (${(error as Error)?.message || 'erreur réseau'}) : ancienneté du domaine non vérifiée.`,
    }),
  );

  const absent = hits.length === 0 && searchErrors.length === 0 && unverified.length === 0;
  let summary: string;
  if (hits.length > 0) {
    const labels = Array.from(new Set(hits.map((h) => h.platformLabel))).join(', ');
    summary = `${hits.length} trace${hits.length > 1 ? 's' : ''} publique${hits.length > 1 ? 's' : ''} vérifiée${hits.length > 1 ? 's' : ''} le ${dateFr} (${labels}). Chaque page est datée avec son statut HTTP et son identité confirmée.`;
    if (unverified.length > 0) summary += ` ${unverified.length} lien${unverified.length > 1 ? 's' : ''} non confirmé${unverified.length > 1 ? 's' : ''}.`;
  } else if (searchErrors.length > 0) {
    const allFailed = searchErrors.length >= queries.length;
    summary = allFailed
      ? `Recherche en ligne non mesurée le ${dateFr} : le moteur de recherche n'a pas répondu (${queries.length} requêtes tentées).`
      : `Aucune trace publique vérifiée le ${dateFr}, recherche partielle (${queries.length - searchErrors.length}/${queries.length} requêtes abouties) : ${searchErrors[0]}`;
  } else if (unverified.length > 0) {
    summary = `Aucune trace publique vérifiée le ${dateFr} : ${unverified.length} lien${unverified.length > 1 ? 's' : ''} trouvé${unverified.length > 1 ? 's' : ''} mais identité non confirmée.`;
  } else {
    summary = `Aucune trace publique trouvée le ${dateFr} après ${queries.length} recherches : ${queries.map((q) => `« ${q} »`).join(', ')}.`;
  }
  const report: WebSearchReport = {
    searchedAt,
    brand,
    domain,
    queries,
    hits,
    absent,
    summary,
    searchErrors,
    ...(domainInfo ? { domainInfo } : {}),
    ...(unverified.length > 0 ? { unverified } : {}),
  };
  if (cacheable) {
    REPORT_CACHE.set(cacheKey, { expiresAt: now.getTime() + ttl, value: report });
  }
  return report;
}

/**
 * Recherche complémentaire demandée par l'IA (hors score) : mêmes règles de
 * vérification d'identité, mêmes dates de consultation, même cache.
 */
export async function researchWebQueries(params: {
  domain: string;
  brand: string;
  queries: string[];
  now: Date;
  deadlineAt: number;
  fetchOpts?: (extra?: Partial<SafeFetchOptions>) => SafeFetchOptions;
  useCache?: boolean;
}): Promise<AiWebResearch> {
  const { domain, brand, queries, now, deadlineAt } = params;
  const searchedAt = now.toISOString();
  const fetchOpts = params.fetchOpts ?? ((extra: Partial<SafeFetchOptions> = {}) => ({ ...extra }));
  const cleanQueries = Array.from(new Set(queries.map((q) => q.replace(/\s+/g, ' ').trim()).filter((q) => q.length >= 6))).slice(0, 3);
  if (cleanQueries.length === 0) return { searchedAt, queries: [], hits: [], errors: [] };
  const ttl = cacheTtlMs();
  const cacheable = (params.useCache ?? defaultUseCache(fetchOpts)) && ttl > 0;
  const cacheKey = `${domain.toLowerCase().replace(/^www\./, '')}|${cleanQueries.map((q) => q.toLowerCase()).join('|')}`;
  if (cacheable) {
    const cached = RESEARCH_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > now.getTime()) return cached.value;
  }
  if (Date.now() >= deadlineAt - 3_000) {
    return { searchedAt, queries: cleanQueries, hits: [], errors: ['Limite de temps atteinte avant la recherche complémentaire.'] };
  }
  const { candidates, errors } = await runBingQueries({ queries: cleanQueries, fetchOpts, deadlineAt, queryTimeout: 5_000 });
  const verified = await verifyCandidates({ candidates, brand, domain, searchedAt, deadlineAt, fetchOpts, maxVerify: 6 });
  const result: AiWebResearch = {
    searchedAt,
    queries: cleanQueries,
    hits: verified.hits,
    errors: [...errors, ...verified.errors],
  };
  if (cacheable) RESEARCH_CACHE.set(cacheKey, { expiresAt: now.getTime() + ttl, value: result });
  return result;
}
