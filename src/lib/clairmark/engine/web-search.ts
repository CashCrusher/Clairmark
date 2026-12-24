import * as cheerio from 'cheerio';
import type { WebSearchHit, WebSearchReport } from '../domain';
import type { SafeFetchOptions } from './safe-fetch';
import { safeFetch } from './safe-fetch';

/**
 * Recherche en ligne réelle et gratuite (sans clé) : Bing RSS + vérification
 * de chaque page trouvée (statut HTTP, date, identité de l'entreprise).
 * Aucun résultat n'est affirmé sans preuve d'identité (domaine ou nom).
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
  if (host.includes('google.') && (u.pathname.includes('/maps') || u.pathname.includes('/search'))) return { platform: 'google', label: 'Avis Google' };
  if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) {
    if (u.pathname.startsWith('/in/')) return { platform: 'linkedin', label: 'LinkedIn fondateur' };
    return { platform: 'linkedin', label: 'LinkedIn entreprise' };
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

function buildQueries(brand: string, domain: string): string[] {
  const b = brand.trim();
  const d = domain.replace(/^www\./, '');
  const list = [
    `"${d}" avis OR trustpilot OR g2 OR capterra`,
    `"${b}" trustpilot OR g2 OR capterra OR producthunt`,
    `"${b}" site:trustpilot.com`,
    `"${b}" site:g2.com`,
    `"${b}" site:producthunt.com`,
    `"${b}" \"avis\" OR \"reviews\"`,
    `"${b}" linkedin entreprise OR fondateur`,
    `"${b}" avis OR presse OR interview OR article`,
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
    google: 4,
    linkedin: 5,
    presse: 6,
    mention: 7,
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

export async function searchWebPresence(params: {
  domain: string;
  brand: string;
  now: Date;
  deadlineAt: number;
  fetchOpts: (extra?: Partial<SafeFetchOptions>) => SafeFetchOptions;
  /** Désactivé pour les tests hors réseau / fixtures. */
  skip?: boolean;
}): Promise<WebSearchReport | null> {
  const { domain, brand, now, deadlineAt, fetchOpts, skip } = params;
  if (skip) return null;
  const searchedAt = now.toISOString();
  const dateFr = formatFrenchDate(now);
  const queries = buildQueries(brand, domain);
  const searchErrors: string[] = [];
  const candidates: (BingItem & { query: string })[] = [];
  const queryTimeout = 6_000;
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
  for (const query of queries) {
    if (Date.now() >= deadlineAt - 4_000) {
      searchErrors.push(`Recherche interrompue par la limite de temps : ${query}`);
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
        searchErrors.push(`Bing RSS HTTP ${res.status} pour « ${query} »`);
        continue;
      }
      const items = parseBingRss(res.body);
      for (const item of items) {
        if (candidates.length >= 40) break;
        candidates.push({ ...item, query });
      }
    } catch (error) {
      searchErrors.push(`Recherche impossible pour « ${query} » (${(error as Error)?.message || 'erreur réseau'})`);
    }
  }

  // Ne garder que les résultats qui mentionnent le domaine ou la marque, puis dédupliquer.
  const deduped = new Map<string, BingItem & { query: string; platform: WebSearchHit['platform']; label: string }>();
  for (const item of candidates) {
    const identity = identityMatches(`${item.title} ${item.description}`, item.link, brand, domain);
    if (!identity.matched) continue;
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
      // Garde la requête la plus spécifique (plateforme d'avis d'abord).
      if (platformRank(platform.platform) < platformRank(existing.platform)) {
        existing.platform = platform.platform;
        existing.label = platform.label;
      }
      continue;
    }
    deduped.set(key, { ...item, link: key, platform: platform.platform, label: platform.label });
  }

  const sorted = Array.from(deduped.values()).sort(
    (a, b) => platformRank(a.platform) - platformRank(b.platform) || a.title.localeCompare(b.title),
  );
  const toVerify = sorted.slice(0, 8);
  const hits: WebSearchHit[] = [];
  for (const item of toVerify) {
    if (Date.now() >= deadlineAt - 2_000) {
      searchErrors.push(`Vérification interrompue par la limite de temps : ${item.link}`);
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
    if (!verified) continue;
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
    });
  }

  const absent = hits.length === 0 && searchErrors.length === 0;
  let summary: string;
  if (hits.length > 0) {
    const labels = Array.from(new Set(hits.map((h) => h.platformLabel))).join(', ');
    summary = `${hits.length} trace${hits.length > 1 ? 's' : ''} publique${hits.length > 1 ? 's' : ''} vérifiée${hits.length > 1 ? 's' : ''} le ${dateFr} (${labels}). Chaque page est datée avec son statut HTTP et son identité confirmée.`;
  } else if (searchErrors.length > 0) {
    const allFailed = searchErrors.length >= queries.length;
    summary = allFailed
      ? `Recherche en ligne non mesurée le ${dateFr} : le moteur de recherche n'a pas répondu (${queries.length} requêtes tentées).`
      : `Aucune trace publique vérifiée le ${dateFr}, recherche partielle (${queries.length - searchErrors.length}/${queries.length} requêtes abouties) : ${searchErrors[0]}`;
  } else {
    summary = `Aucune trace publique trouvée le ${dateFr} après ${queries.length} recherches : ${queries.map((q) => `« ${q} »`).join(', ')}.`;
  }
  return {
    searchedAt,
    brand,
    domain,
    queries,
    hits,
    absent,
    summary,
    searchErrors,
  };
}
