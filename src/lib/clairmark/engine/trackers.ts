/**
 * Détection des traceurs tiers non nécessaires à partir des URL réellement
 * demandées par le navigateur avant toute interaction (consentement).
 * Liste volontairement limitée aux réseaux publicitaires et à la mesure
 * d'audience comportementale courants : pas de CDN, pas de polices, pas de
 * paiement, pas d'outil de consentement.
 */

export interface TrackerHit {
  name: string;
  url: string;
}

const TRACKER_RULES: { name: string; re: RegExp }[] = [
  { name: 'Google Analytics', re: /(?:^|\.)google-analytics\.com$|(?:^|\.)analytics\.google\.com$/i },
  { name: 'Google Tag Manager', re: /(?:^|\.)googletagmanager\.com$/i },
  { name: 'Google Ads / DoubleClick', re: /(?:^|\.)doubleclick\.net$|(?:^|\.)googleadservices\.com$|(?:^|\.)googlesyndication\.com$|(?:^|\.)adservice\.google\./i },
  { name: 'Meta Pixel', re: /(?:^|\.)facebook\.net$|(?:^|\.)facebook\.com$|(?:^|\.)fbcdn\.net$/i },
  { name: 'Hotjar', re: /(?:^|\.)hotjar\.com$|(?:^|\.)hotjar\.io$/i },
  { name: 'Microsoft Clarity', re: /(?:^|\.)clarity\.ms$/i },
  { name: 'LinkedIn Insight', re: /(?:^|\.)licdn\.com$|(?:^|\.)linkedin\.com$/i },
  { name: 'Bing UET', re: /(?:^|\.)bat\.bing\.com$|(?:^|\.)clarity\.bing\.com$/i },
  { name: 'X / Twitter Ads', re: /(?:^|\.)ads-twitter\.com$|(?:^|\.)analytics\.twitter\.com$|(?:^|\.)t\.co$/i },
  { name: 'TikTok Pixel', re: /(?:^|\.)analytics\.tiktok\.com$|(?:^|\.)business-api\.tiktok\.com$/i },
  { name: 'Snapchat Pixel', re: /(?:^|\.)tr\.snapchat\.com$|(?:^|\.)sc-static\.net$/i },
  { name: 'Criteo', re: /(?:^|\.)criteo\.com$|(?:^|\.)criteo\.net$/i },
  { name: 'Taboola', re: /(?:^|\.)taboola\.com$/i },
  { name: 'Outbrain', re: /(?:^|\.)outbrain\.com$/i },
  { name: 'Heap', re: /(?:^|\.)heapanalytics\.com$/i },
  { name: 'Mixpanel', re: /(?:^|\.)mxpnl\.com$|(?:^|\.)mixpanel\.com$/i },
  { name: 'Amplitude', re: /(?:^|\.)amplitude\.com$/i },
  { name: 'Segment', re: /(?:^|\.)segment\.com$|(?:^|\.)segment\.io$/i },
  { name: 'Pinterest Tag', re: /(?:^|\.)ct\.pinterest\.com$/i },
  { name: 'Reddit Pixel', re: /(?:^|\.)alb\.reddit\.com$|(?:^|\.)redditstatic\.com$/i },
];

/** Renvoie le traceur correspondant à une URL, ou null si l’URL n’en est pas un. */
export function trackerOf(rawUrl: string): TrackerHit | null {
  let host: string;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    host = u.hostname.toLowerCase();
  } catch {
    return null;
  }
  for (const rule of TRACKER_RULES) {
    if (rule.re.test(host)) return { name: rule.name, url: rawUrl };
  }
  return null;
}

/** Filtre une liste d’URL observées et ne garde que les traceurs uniques (par nom + hôte). */
export function collectTrackerHits(urls: string[], max = 20): TrackerHit[] {
  const seen = new Set<string>();
  const hits: TrackerHit[] = [];
  for (const u of urls) {
    const hit = trackerOf(u);
    if (!hit) continue;
    let key: string;
    try {
      key = `${hit.name}|${new URL(u).hostname.toLowerCase()}`;
    } catch {
      key = hit.name;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push(hit);
    if (hits.length >= max) break;
  }
  return hits;
}
