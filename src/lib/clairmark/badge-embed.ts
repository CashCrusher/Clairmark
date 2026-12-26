import { badgeSvgWidth } from './badge-svg';
import { badgeFormatMeta, type BadgeFormatId } from './badge-formats';
import type { Locale } from '@/i18n/config';
import { translate } from '@/i18n/translate';

/**
 * Extraits à coller pour intégrer le badge Clairmark sur un site client.
 * Deux formats : iframe HTML (hauteur fixe 64 px, lazy, thème clair ou sombre,
 * lien vers le rapport public) et image SVG liée au rapport.
 */

export interface BadgeEmbedInput {
  appUrl: string;
  auditId: string;
  reportUrl: string;
  domain: string;
  score: number;
  date: string;
  stale?: boolean;
  /** Langue du badge intégré (anglais par défaut). */
  lang?: Locale;
}

export const BADGE_IFRAME_HEIGHT = 64;

function escapeAttr(value: string): string {
  return value
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function badgeIframeSnippet(
  input: BadgeEmbedInput,
  theme: 'light' | 'dark' = 'light',
  format: BadgeFormatId = 'banniere',
): string {
  const { appUrl, auditId, domain, score, date, stale } = input;
  const baseUrl = appUrl.replace(/\/+$/, '');
  const lang = input.lang ?? 'en';
  const meta = badgeFormatMeta(format);
  const isBanner = meta.id === 'banniere';
  // La bannière actuelle garde son URL exacte (aucun paramètre format).
  const src = isBanner
    ? `${baseUrl}/badge/${auditId}/embed?theme=${theme}&lang=${lang}`
    : `${baseUrl}/badge/${auditId}/embed?theme=${theme}&lang=${lang}&format=${meta.id}`;
  const width = isBanner ? 560 : meta.width;
  const height = isBanner ? BADGE_IFRAME_HEIGHT : meta.height;
  const title = translate(lang, 'Badge Clairmark — {domain} : {score}/100, audité le {date}{stale}', { domain, score, date, stale: stale ? translate(lang, ', à actualiser') : '' });
  return `<iframe src="${escapeAttr(src)}" title="${escapeAttr(title)}" width="${width}" height="${height}" loading="lazy" scrolling="no" style="border:0;max-width:100%;height:${height}px;background:transparent;overflow:hidden" allowtransparency="true"></iframe>`;
}

export function badgeImgSnippet(input: BadgeEmbedInput, theme: 'light' | 'dark' = 'light'): string {
  const { appUrl, auditId, reportUrl, domain, score, date, stale } = input;
  const lang = input.lang ?? 'en';
  const width = badgeSvgWidth({ score, date, domain, stale, lang });
  const params = new URLSearchParams();
  if (theme === 'dark') params.set('theme', 'dark');
  params.set('lang', lang);
  const src = `${appUrl}/badge/${auditId}/svg?${params.toString()}`;
  const alt = translate(lang, 'Badge Clairmark — {domain} : {score}/100, audité le {date}', { domain, score, date });
  return `<a href="${reportUrl}" target="_blank" rel="noopener"><img src="${src}" alt="${alt}" width="${width}" height="64"></a>`;
}

export function badgeDownloadUrls(appUrl: string, auditId: string, theme: 'light' | 'dark' = 'light', lang: Locale = 'en') {
  const base = `${appUrl}/badge/${auditId}`;
  const dark = theme === 'dark' ? '&theme=dark' : '';
  const darkOnly = theme === 'dark' ? '?theme=dark&' : '?';
  return {
    svg: `${base}/svg?download=1${dark}&lang=${lang}`,
    png: `${base}/png?download=1${dark}&lang=${lang}`,
    svgEmbed: `${base}/svg${darkOnly}lang=${lang}`,
    pngEmbed: `${base}/png${darkOnly}lang=${lang}`,
  };
}
