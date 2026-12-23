import { badgeSvgWidth } from './badge-svg';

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
}

export const BADGE_IFRAME_HEIGHT = 64;

export function badgeIframeSnippet(input: BadgeEmbedInput, theme: 'light' | 'dark' = 'light'): string {
  const { appUrl, auditId, domain, score, date, stale } = input;
  const src = `${appUrl}/badge/${auditId}/embed?theme=${theme}`;
  const title = `Badge Clairmark — ${domain} : ${score}/100, audité le ${date}${stale ? ', à actualiser' : ''}`;
  return `<iframe src="${src}" title="${title}" width="560" height="${BADGE_IFRAME_HEIGHT}" loading="lazy" style="border:0;max-width:100%;height:${BADGE_IFRAME_HEIGHT}px;background:transparent" allowtransparency="true"></iframe>`;
}

export function badgeImgSnippet(input: BadgeEmbedInput, theme: 'light' | 'dark' = 'light'): string {
  const { appUrl, auditId, reportUrl, domain, score, date, stale } = input;
  const width = badgeSvgWidth({ score, date, domain, stale });
  const src = `${appUrl}/badge/${auditId}/svg${theme === 'dark' ? '?theme=dark' : ''}`;
  return `<a href="${reportUrl}" target="_blank" rel="noopener"><img src="${src}" alt="Badge Clairmark — ${domain} : ${score}/100, audité le ${date}" width="${width}" height="64"></a>`;
}

export function badgeDownloadUrls(appUrl: string, auditId: string, theme: 'light' | 'dark' = 'light') {
  const base = `${appUrl}/badge/${auditId}`;
  return {
    svg: `${base}/svg?download=1${theme === 'dark' ? '&theme=dark' : ''}`,
    png: `${base}/png?download=1${theme === 'dark' ? '&theme=dark' : ''}`,
    svgEmbed: `${base}/svg${theme === 'dark' ? '?theme=dark' : ''}`,
    pngEmbed: `${base}/png${theme === 'dark' ? '?theme=dark' : ''}`,
  };
}
