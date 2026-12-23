import { MARK_PATH, MARK_TRANSFORM, WORDMARK_PATH, WORDMARK_TRAIT, WORDMARK_VIEWBOX } from './logo-paths';
import { fmt } from './text-path';

/**
 * Logo Clairmark vectoriel : « clairmark » en minuscules (Inter Display Bold,
 * glyphes en courbes) et trait corail sous « mark ».
 * `public/brand/clairmark-wordmark.svg` et `public/brand/clairmark-mark.svg`
 * sont les fichiers sources ; ce module les reproduit en ligne (site, SVG de
 * badge, filigrane des captures).
 */

export const BRAND = {
  teal: '#0E8C87',
  tealText: '#0B6B6B',
  coral: '#FF6B5A',
  ink: '#0E1F1F',
  paper: '#F6FBFA',
  mint: '#DDF4EF',
  slate: '#5F6F6F',
  lagoon: '#7FD9CC',
  success: '#1D9A6E',
  warning: '#DFA11F',
  critical: '#B4232E',
} as const;

const VB = WORDMARK_VIEWBOX.split(' ').map(Number);
const VB_W = VB[2];
const VB_H = VB[3];

/** Groupe SVG du wordmark, positionné en (x, y) avec une hauteur donnée. */
export function wordmarkGroup(opts: { x?: number; y?: number; height: number; color?: string; opacity?: number }): string {
  const { x = 0, y = 0, height, color = BRAND.ink, opacity } = opts;
  const scale = height / VB_H;
  const t = WORDMARK_TRAIT;
  return [
    `<g${opacity !== undefined ? ` opacity="${fmt(opacity)}"` : ''} transform="translate(${fmt(x)} ${fmt(y)}) scale(${fmt(scale, 4)}) translate(${fmt(-VB[0])} ${fmt(-VB[1])})">`,
    `<path d="${WORDMARK_PATH}" fill="${color}"/>`,
    `<rect x="${t.x}" y="${t.y}" width="${t.width}" height="${t.height}" rx="${t.rx}" fill="${BRAND.coral}"/>`,
    `</g>`,
  ].join('');
}

export function wordmarkWidth(height: number): number {
  return (VB_W / VB_H) * height;
}

/** Logo compact (favicon) en SVG autonome, 64×64. */
export function markSvg(): string {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="clairmark">',
    '<title>clairmark</title>',
    `<rect width="64" height="64" rx="15" fill="${BRAND.ink}"/>`,
    `<path d="${MARK_PATH}" fill="${BRAND.paper}" transform="translate(${MARK_TRANSFORM.x} ${MARK_TRANSFORM.y}) scale(${MARK_TRANSFORM.scale})"/>`,
    `<rect x="${fmt(MARK_TRANSFORM.x + 52.93 * MARK_TRANSFORM.scale - 6)}" y="${fmt(MARK_TRANSFORM.y + 1.17 * MARK_TRANSFORM.scale + 2)}" width="12" height="4.2" rx="2.1" fill="${BRAND.coral}"/>`,
    '</svg>',
  ].join('');
}
