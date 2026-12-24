import { BRAND, wordmarkGroup, wordmarkWidth } from './brand/wordmark';
import { fmt, measureText, textPath, truncateText } from './brand/text-path';

import type { Locale } from '@/i18n/config';
import { translate } from '@/i18n/translate';

/**
 * Badge public Clairmark en SVG autonome (module pur).
 *
 * Identité de marque : logo vectoriel « clairmark » (Inter Display Bold en
 * courbes) + trait corail, Inter Display SemiBold/Bold en courbes, palette
 * sarcelle/corail/encre. Deux thèmes : clair (fond blanc) et sombre (fond encre).
 * Le score est le chiffre le plus gros, la date est toujours présente.
 * Aucune police distante : le badge s'affiche à l'identique partout.
 */

export interface BadgeSvgInput {
  score: number;
  /** Date d'audit formatée jj.mm.aaaa. */
  date: string;
  /** Domaine audité (optionnel : badge générique sans domaine). */
  domain?: string;
  /** Vrai après 90 jours : ajoute « à actualiser ». */
  stale?: boolean;
  /** Thème du badge. */
  theme?: 'light' | 'dark';
  /** Langue du badge (anglais par défaut). */
  lang?: Locale;
}

interface Palette {
  bg: string;
  border: string;
  text: string;
  muted: string;
  cta: string;
  divider: string;
  wordmark: string;
}

const PALETTES: Record<'light' | 'dark', Palette> = {
  light: {
    bg: '#FFFFFF',
    border: '#C9DFDB',
    text: BRAND.ink,
    muted: BRAND.slate,
    cta: BRAND.tealText,
    divider: '#C9DFDB',
    wordmark: BRAND.ink,
  },
  dark: {
    bg: BRAND.ink,
    border: 'rgba(127, 217, 204, 0.4)',
    text: BRAND.paper,
    muted: 'rgba(246, 251, 250, 0.74)',
    cta: BRAND.lagoon,
    divider: 'rgba(127, 217, 204, 0.28)',
    wordmark: BRAND.paper,
  },
};

const HEIGHT = 64;

interface BadgeLayout {
  width: number;
  scoreWidth: number;
  infoWidth: number;
  ctaWidth: number;
}

function layout(input: BadgeSvgInput, infoText: string, cta: string): BadgeLayout {
  const scoreText = `${Math.max(0, Math.min(100, Math.round(input.score)))}`;
  const scoreWidth = measureText(scoreText, 'bold', 28, -0.8);
  const denomWidth = measureText('/100', 'semibold', 13);
  const domain = input.domain ? truncateText(input.domain, 'semibold', 13, 210) : '';
  const domainWidth = domain ? measureText(domain, 'semibold', 13) : 0;
  const dateWidth = measureText(infoText, 'semibold', 11.5);
  const infoWidth = Math.max(domainWidth, dateWidth, 150);
  const ctaWidth = measureText(cta, 'semibold', 12.5);
  const left = 18;
  const wordmarkW = wordmarkWidth(21);
  const divider = left + wordmarkW + 14;
  const scoreX = divider + 16;
  const infoX = scoreX + scoreWidth + denomWidth + 16;
  const ctaX = infoX + infoWidth + 18;
  const width = Math.ceil(ctaX + ctaWidth + left + 2);
  return { width, scoreWidth, infoWidth, ctaWidth };
}

function badgeTexts(input: BadgeSvgInput): { info: string; cta: string; score: string } {
  const rounded = Math.max(0, Math.min(100, Math.round(input.score)));
  const locale = input.lang ?? 'en';
  const info = translate(locale, 'Audité le {date}', { date: input.date }) + (input.stale ? translate(locale, ' · à actualiser') : '');
  return { info, cta: translate(locale, 'Calculer le vôtre →'), score: `${rounded}` };
}

export function badgeSvgWidth(input: BadgeSvgInput): number {
  const { info, cta } = badgeTexts(input);
  return layout(input, info, cta).width;
}

/** SVG autonome, lisible sur fond clair comme sur fond sombre. */
export function renderBadgeSvg(input: BadgeSvgInput): string {
  const theme = input.theme === 'dark' ? 'dark' : 'light';
  const p = PALETTES[theme];
  const { info, cta, score } = badgeTexts(input);
  const L = layout(input, info, cta);
  const width = L.width;

  const left = 18;
  const wordmarkW = wordmarkWidth(21);
  const divider = left + wordmarkW + 14;
  const scoreX = divider + 16;
  const scoreBaseline = 41;
  const scoreW = L.scoreWidth;
  const denomX = scoreX + scoreW + 3;
  const infoX = denomX + measureText('/100', 'semibold', 13) + 16;
  const ctaX = infoX + L.infoWidth + 18;

  const scorePaths = textPath(score, { weight: 'bold', size: 28, x: scoreX, y: scoreBaseline, letterSpacing: -0.8 });
  const denomPaths = textPath('/100', { weight: 'semibold', size: 13, x: denomX, y: scoreBaseline });
  const ctaPaths = textPath(cta, { weight: 'semibold', size: 12.5, x: ctaX, y: 38.5 });
  const domainText = input.domain ? truncateText(input.domain, 'semibold', 13, 210) : '';
  const domainPaths = domainText ? textPath(domainText, { weight: 'semibold', size: 13, x: infoX, y: domainText ? 27.5 : 36 }) : null;
  const datePaths = textPath(info, { weight: 'semibold', size: 11.5, x: infoX, y: domainText ? 45 : 36 });

  const label = `clairmark · ${info}${input.domain ? ` · ${input.domain}` : ''} · ${score}/100 · ${cta}`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${esc(label)}">`,
    `<title>${esc(label)}</title>`,
    `<rect x="0.75" y="0.75" width="${width - 1.5}" height="${HEIGHT - 1.5}" rx="14" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>`,
    wordmarkGroup({ x: left, y: (HEIGHT - 21) / 2 - 1.5, height: 21, color: p.wordmark }),
    `<rect x="${fmt(divider)}" y="16" width="1" height="32" fill="${p.divider}"/>`,
    `<g fill="${p.text}">${scorePaths.d}</g>`,
    `<g fill="${p.muted}">${denomPaths.d}</g>`,
    domainPaths ? `<g fill="${p.text}">${domainPaths.d}</g>` : '',
    `<g fill="${p.muted}">${datePaths.d}</g>`,
    `<g fill="${p.cta}">${ctaPaths.d}</g>`,
    '</svg>',
  ].join('');
}

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
