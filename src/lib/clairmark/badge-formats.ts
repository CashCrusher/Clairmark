import type { Locale } from '@/i18n/config';
import { translate } from '@/i18n/translate';
import { WORDMARK_PATH, WORDMARK_TRAIT, WORDMARK_VIEWBOX } from './brand/logo-paths';
import { BRAND, wordmarkWidth } from './brand/wordmark';

/**
 * Nouveaux formats de badges Clairmark (maquettes de référence « Badges
 * Clairmark »). Chaque format a des dimensions fixes, sa propre palette et un
 * rendu HTML + CSS en ligne, sans JavaScript. Le format « banniere » désigne
 * la bannière actuelle, rendue par la route /badge/[id]/embed quand aucun
 * paramètre ?format= n'est fourni.
 */

export type BadgeFormatId =
  | 'banniere'
  | 'laurier-clair'
  | 'laurier-medaillon'
  | 'laurier-compact'
  | 'carte-jauge'
  | 'pastille-footer'
  | 'horizontal-clair'
  | 'horizontal-sombre'
  | 'lauriers-en-ligne'
  | 'lauriers-en-ligne-sombre'
  | 'lauriers-verts';

export interface BadgeFormatMeta {
  id: BadgeFormatId;
  label: string;
  width: number;
  height: number;
}

export const BADGE_FORMATS: BadgeFormatMeta[] = [
  { id: 'banniere', label: 'Bannière actuelle', width: 560, height: 64 },
  { id: 'laurier-clair', label: 'Laurier clair', width: 360, height: 360 },
  { id: 'laurier-medaillon', label: 'Laurier médaillon', width: 360, height: 360 },
  { id: 'laurier-compact', label: 'Laurier compact', width: 360, height: 360 },
  { id: 'carte-jauge', label: 'Carte jauge', width: 360, height: 320 },
  { id: 'pastille-footer', label: 'Pastille footer', width: 360, height: 72 },
  { id: 'horizontal-clair', label: 'Horizontal clair', width: 360, height: 150 },
  { id: 'horizontal-sombre', label: 'Horizontal sombre', width: 360, height: 150 },
  { id: 'lauriers-en-ligne', label: 'Lauriers en ligne', width: 440, height: 150 },
  { id: 'lauriers-en-ligne-sombre', label: 'Lauriers en ligne sombre', width: 440, height: 150 },
  { id: 'lauriers-verts', label: 'Lauriers verts', width: 440, height: 150 },
];

export const BADGE_FORMAT_IDS = BADGE_FORMATS.map((f) => f.id);

export function isBadgeFormat(value: unknown): value is BadgeFormatId {
  return typeof value === 'string' && (BADGE_FORMAT_IDS as string[]).includes(value);
}

export function parseBadgeFormat(value: string | null): BadgeFormatId {
  return isBadgeFormat(value) ? value : 'banniere';
}

export function badgeFormatMeta(id: BadgeFormatId): BadgeFormatMeta {
  return BADGE_FORMATS.find((f) => f.id === id) ?? BADGE_FORMATS[0];
}

export interface BadgeFormatRenderInput {
  format: Exclude<BadgeFormatId, 'banniere'>;
  score: number;
  domain: string;
  date: string;
  stale: boolean;
  href: string;
  aria: string;
  docTitle: string;
  lang: Locale;
  dark: boolean;
}

const INK = '#0E1F1F';
const PAPER = '#F7FAF9';
const TEAL = '#0F6B6B';
const CORAL = '#FF6B5B';
const MUTED = '#5F6F6F';
const MUTED_DARK = '#A9BDBD';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Vrai logo Clairmark (mot-symbole vectoriel + trait corail), sans double mise à l'échelle. */
function wordmark(height: number, color: string): string {
  const h = Math.round(height * 100) / 100;
  const w = Math.round(wordmarkWidth(h) * 100) / 100;
  const t = WORDMARK_TRAIT;
  return `<svg class="wm" xmlns="http://www.w3.org/2000/svg" viewBox="${WORDMARK_VIEWBOX}" width="${w}" height="${h}" aria-hidden="true" focusable="false"><path d="${WORDMARK_PATH}" fill="${color}"/><rect x="${t.x}" y="${t.y}" width="${t.width}" height="${t.height}" rx="${t.rx}" fill="${BRAND.coral}"/></svg>`;
}

// Couronnes de laurier 200×200 (formats carrés), reprises des maquettes.
const SQUARE_LEAVES = [
  'translate(85 188) rotate(145) scale(1.00)',
  'translate(87 172) rotate(235) scale(1.00)',
  'translate(60 179) rotate(162) scale(0.95)',
  'translate(67 165) rotate(252) scale(0.95)',
  'translate(38 164) rotate(179) scale(0.91)',
  'translate(49 153) rotate(269) scale(0.91)',
  'translate(22 143) rotate(196) scale(0.86)',
  'translate(36 135) rotate(286) scale(0.86)',
  'translate(13 119) rotate(213) scale(0.82)',
  'translate(29 115) rotate(303) scale(0.82)',
  'translate(11 92) rotate(230) scale(0.78)',
  'translate(27 94) rotate(320) scale(0.78)',
  'translate(17 67) rotate(247) scale(0.73)',
  'translate(32 73) rotate(337) scale(0.73)',
  'translate(31 44) rotate(264) scale(0.69)',
  'translate(43 54) rotate(354) scale(0.69)',
  'translate(50 26) rotate(281) scale(0.64)',
  'translate(59 39) rotate(371) scale(0.64)',
];

function squareLaurel(color: string, size: number): string {
  const leaves = SQUARE_LEAVES.map((t) => `<use href="#badge-leaf" transform="${t}"/>`).join('');
  return `<svg class="laurel" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 200 200" focusable="false"><defs><path id="badge-leaf" d="M-12 0Q0 -9 14 0Q0 9 -12 0Z"/><g id="badge-branch" fill="${color}"><path d="M86 179 A80 80 0 0 1 36 52" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>${leaves}</g></defs><use href="#badge-branch"/><use href="#badge-branch" transform="matrix(-1 0 0 1 200 0)"/></svg>`;
}

// Couronnes en ligne (440×150 et 360×150), reprises des maquettes.
const LINE_LEAVES = [
  'translate(63.9 133.8) rotate(156) scale(1.00)',
  'translate(68.2 120.5) rotate(240) scale(1.00)',
  'translate(45.8 124.6) rotate(174) scale(0.96)',
  'translate(54.0 113.3) rotate(258) scale(0.96)',
  'translate(31.4 110.2) rotate(192) scale(0.92)',
  'translate(42.7 102.0) rotate(276) scale(0.92)',
  'translate(22.2 92.1) rotate(210) scale(0.88)',
  'translate(35.5 87.8) rotate(294) scale(0.88)',
  'translate(19.0 72.0) rotate(228) scale(0.84)',
  'translate(33.0 72.0) rotate(312) scale(0.84)',
  'translate(22.2 51.9) rotate(246) scale(0.80)',
  'translate(35.5 56.2) rotate(330) scale(0.80)',
  'translate(31.4 33.8) rotate(264) scale(0.76)',
  'translate(42.7 42.0) rotate(348) scale(0.76)',
  'translate(45.8 19.4) rotate(282) scale(0.72)',
  'translate(54.0 30.7) rotate(366) scale(0.72)',
];

function lineLaurel(width: number, from: string, to: string): string {
  const leaves = LINE_LEAVES.map(
    (t) => `<path d="M-9 0Q0 -6.5 11 0Q0 6.5 -9 0Z" transform="${t}"/>`,
  ).join('');
  const tip = `<path d="M-8 0Q0 -5.5 10 0Q0 5.5 -8 0Z" transform="translate(62.3 18.2) rotate(338)"/>`;
  return `<svg class="laurel" aria-hidden="true" width="${width}" height="150" viewBox="0 0 ${width} 150" fill="url(#badge-au)" focusable="false"><defs><linearGradient id="badge-au" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="90" y2="150"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient><g id="badge-br">${leaves}${tip}<path d="M88.0 129.9A58 58 0 0 1 58.6 19.9" fill="none" stroke="url(#badge-au)" stroke-width="2.5" stroke-linecap="round"/></g></defs><use href="#badge-br"/><use href="#badge-br" transform="matrix(-1 0 0 1 ${width} 0)"/></svg>`;
}

interface Card {
  width: number;
  height: number;
  css: string;
  inner: string;
}

function formatCard(input: BadgeFormatRenderInput): Card {
  const { format, dark, stale, score } = input;
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const domain = esc(input.domain);
  const date = esc(input.date);
  const certified = esc(translate(input.lang, 'SCORE CERTIFIÉ'));
  const auditedOn = esc(translate(input.lang, 'Audité le'));
  const auditedOk = esc(translate(input.lang, 'Audité ✓'));
  const staleLabel = esc(translate(input.lang, '· à actualiser'));
  const staleHtml = (color: string, extra = '') =>
    stale ? `<div class="stale" style="color:${color}${extra}">${staleLabel}</div>` : '';

  switch (format) {
    case 'laurier-clair': {
      return {
        width: 360,
        height: 360,
        css: `.card{background:#FFFFFF;color:${INK}}
.laurel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
.content{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px}
.score{font-size:52px;color:${INK}}.denom{font-size:18px;letter-spacing:0;color:${MUTED}}
.label{font-size:10px;font-weight:800;color:${TEAL};line-height:1.15;letter-spacing:2px;margin-top:4px;white-space:nowrap}
.stale{font-size:9px;font-weight:600;line-height:1.15;letter-spacing:.5px;white-space:nowrap}`,
        inner: `${squareLaurel(TEAL, 330)}<div class="content">${wordmark(24, INK)}<div class="score">${safeScore}<span class="denom">/100</span></div><div class="label">${certified}</div>${staleHtml(MUTED)}</div>`,
      };
    }
    case 'laurier-medaillon': {
      return {
        width: 360,
        height: 360,
        css: `.card{background:${INK};border-radius:50%;color:${PAPER}}
.laurel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
.content{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px}
.score{font-size:52px;color:${PAPER}}.denom{font-size:18px;letter-spacing:0;color:${MUTED_DARK}}
.label{font-size:10px;font-weight:800;color:${CORAL};line-height:1.15;letter-spacing:2px;margin-top:4px;white-space:nowrap}
.stale{font-size:9px;font-weight:600;line-height:1.15;letter-spacing:.5px;white-space:nowrap}`,
        inner: `${squareLaurel(CORAL, 300)}<div class="content">${wordmark(24, PAPER)}<div class="score">${safeScore}<span class="denom">/100</span></div><div class="label">${certified}</div>${staleHtml(MUTED_DARK)}</div>`,
      };
    }
    case 'laurier-compact': {
      return {
        width: 360,
        height: 360,
        css: `.card{background:${PAPER};color:${INK}}
.stage{position:relative;width:200px;height:200px}
.laurel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
.score{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center;font-size:40px;color:${INK}}
.denom{font-size:14px;letter-spacing:0;color:${MUTED}}
.logo{position:absolute;left:0;right:0;bottom:32px;display:flex;justify-content:center}
.stale{position:absolute;left:0;right:0;bottom:14px;text-align:center;font-size:9px;font-weight:600;letter-spacing:.5px;white-space:nowrap;color:${MUTED}`,
        inner: `<div class="stage">${squareLaurel(INK, 200)}<div class="score">${safeScore}<span class="denom">/100</span></div></div><div class="logo">${wordmark(22, INK)}</div>${staleHtml(MUTED)}`,
      };
    }
    case 'carte-jauge': {
      return {
        width: 360,
        height: 320,
        css: `.card{background:${INK};border-radius:24px;color:${PAPER}}
.content{position:relative;display:flex;flex-direction:column;align-items:center;gap:12px}
.ring{width:150px;height:150px;border-radius:50%;background:conic-gradient(${CORAL} ${safeScore}%,#243A3A 0);display:flex;align-items:center;justify-content:center}
.ring__inner{width:126px;height:126px;border-radius:50%;background:${INK};display:flex;align-items:center;justify-content:center}
.score{font-size:42px;color:${PAPER}}.denom{font-size:15px;letter-spacing:0;color:${MUTED_DARK}}
.domain{font-size:16px;font-weight:600;color:${PAPER};line-height:1.15}
.meta{font-size:12px;font-weight:500;color:${MUTED_DARK};line-height:1.15}`,
        inner: `<div class="content">${wordmark(22, PAPER)}<div class="ring"><div class="ring__inner"><div class="score">${safeScore}<span class="denom">/100</span></div></div></div><div class="domain">${domain}</div><div class="meta">${auditedOn} ${date}${stale ? ` ${staleLabel}` : ''}</div></div>`,
      };
    }
    case 'pastille-footer': {
      return {
        width: 360,
        height: 72,
        css: `.card{background:#FFFFFF;border:1.5px solid ${INK};border-radius:36px;color:${INK};gap:16px}
.score{font-size:28px;color:${INK}}.denom{font-size:10px;letter-spacing:0;color:${MUTED}}
.audited{font-size:13px;font-weight:600;color:${TEAL};line-height:1.15;white-space:nowrap}`,
        inner: `${wordmark(20, INK)}<div class="score">${safeScore}<span class="denom">/100</span></div><div class="audited">${auditedOk}${stale ? ` ${staleLabel}` : ''}</div>`,
      };
    }
    case 'horizontal-clair':
    case 'horizontal-sombre': {
      const isDark = format === 'horizontal-sombre' || dark;
      const p = isDark
        ? { bg: INK, border: '#3A3A24', text: PAPER, muted: MUTED_DARK, label: '#E8C66A', from: '#F6DA85', to: '#C3942F' }
        : { bg: '#FFFFFF', border: '#EADFC2', text: INK, muted: MUTED, label: '#80590F', from: '#DDB44E', to: '#9C7016' };
      return {
        width: 360,
        height: 150,
        css: `.card{background:${p.bg};border:1px solid ${p.border};border-radius:16px;color:${p.text}}
.laurel{position:absolute;left:0;top:0}
.content{position:relative;display:flex;flex-direction:column;align-items:center;gap:7px}
.score{font-size:50px;color:${p.text}}.denom{font-size:18px;letter-spacing:0;color:${p.muted}}
.label{font-size:10px;font-weight:800;color:${p.label};line-height:1.15;letter-spacing:2px;white-space:nowrap}
.stale{font-size:9px;font-weight:600;line-height:1.15;letter-spacing:.5px;white-space:nowrap;color:${p.muted}`,
        inner: `${lineLaurel(360, p.from, p.to)}<div class="content">${wordmark(28, p.text)}<div class="score">${safeScore}<span class="denom">/100</span></div><div class="label">${certified}</div>${staleHtml(p.muted)}</div>`,
      };
    }
    case 'lauriers-en-ligne':
    case 'lauriers-en-ligne-sombre':
    case 'lauriers-verts': {
      const isInlineDark = format === 'lauriers-en-ligne-sombre' || (format === 'lauriers-en-ligne' && dark);
      const isGreen = format === 'lauriers-verts';
      const p = isInlineDark
        ? { bg: INK, border: '#3A3A24', text: PAPER, muted: MUTED_DARK, divider: '#2A4040', label: MUTED_DARK, from: '#F6DA85', to: '#C3942F' }
        : isGreen
          ? { bg: '#FFFFFF', border: '#D5E8E2', text: INK, muted: MUTED, divider: '#DFE9E6', label: MUTED, from: '#2FA57E', to: '#0F6B6B' }
          : { bg: '#FFFFFF', border: '#EADFC2', text: INK, muted: MUTED, divider: '#E6E6E0', label: MUTED, from: '#DDB44E', to: '#9C7016' };
      return {
        width: 440,
        height: 150,
        css: `.card{background:${p.bg};border:1px solid ${p.border};border-radius:16px;color:${p.text}}
.laurel{position:absolute;left:0;top:0}
.content{position:relative;display:flex;flex-direction:column;align-items:center;gap:22px}
.grid{display:grid;grid-template-columns:128px 1px 128px;align-items:center;column-gap:16px}
.grid__score{justify-self:end}
.grid__divider{height:40px;background:${p.divider}}
.grid__logo{justify-self:start}
.score{font-size:50px;color:${p.text}}.denom{font-size:18px;letter-spacing:0;color:${p.muted}}
.label{font-size:9px;font-weight:600;color:${p.label};line-height:1.15;letter-spacing:2.5px;white-space:nowrap}
.stale{font-size:9px;font-weight:600;line-height:1.15;letter-spacing:.5px;white-space:nowrap;color:${p.muted}`,
        inner: `${lineLaurel(440, p.from, p.to)}<div class="content"><div class="grid"><div class="grid__score"><div class="score">${safeScore}<span class="denom">/100</span></div></div><div class="grid__divider" aria-hidden="true"></div><div class="grid__logo">${wordmark(31, p.text)}</div></div><div class="label">${certified}</div>${staleHtml(p.muted)}</div>`,
      };
    }
  }
}

const FONT_FACES = `@font-face{font-family:"Badge Inter";src:url("/fonts/InterDisplay-SemiBold.woff2") format("woff2");font-weight:600;font-style:normal;font-display:swap}
@font-face{font-family:"Badge Inter";src:url("/fonts/InterDisplay-Bold.woff2") format("woff2");font-weight:700;font-style:normal;font-display:swap}`;

/** Document HTML complet d'un nouveau format, aux dimensions exactes de la carte. */
export function renderBadgeFormat(input: BadgeFormatRenderInput): string {
  const meta = badgeFormatMeta(input.format);
  const card = formatCard(input);
  const css = `${FONT_FACES}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0;width:${card.width}px;height:${card.height}px;overflow:hidden;background:transparent}
body{font-family:"Badge Inter","Inter",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
a{text-decoration:none}
.card{position:relative;display:flex;align-items:center;justify-content:center;width:${card.width}px;height:${card.height}px;overflow:hidden}
.wm{display:block;flex:none}
.score{white-space:nowrap;font-weight:800;line-height:1;letter-spacing:-2px;font-variant-numeric:tabular-nums lining-nums}
${card.css}`;
  return `<!doctype html>
<html lang="${input.lang}" dir="${input.lang === 'he' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(input.docTitle)}</title>
<style>${css}</style>
</head>
<body>
<a class="card badge-format badge-format--${meta.id}" href="${esc(input.href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(input.aria)}">${card.inner}</a>
</body>
</html>`;
}
