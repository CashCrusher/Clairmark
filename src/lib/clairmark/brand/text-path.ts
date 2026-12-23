import { FONT_GLYPHS } from './font-paths';

/**
 * Texte composé en courbes SVG avec Inter Display (glyphes embarqués).
 * Aucune police distante ou système n'est nécessaire pour le rendu.
 */

export type FontWeight = 'bold' | 'semibold';

export interface TextPathOptions {
  weight: FontWeight;
  /** Taille du texte en pixels (comme font-size). */
  size: number;
  /** Position.x de départ. */
  x?: number;
  /** Ligne de base.y. */
  y?: number;
  /** Interlettrage en px (négatif pour resserré). */
  letterSpacing?: number;
  /** Texte de remplacement pour un caractère absent de la police. */
  fill?: string;
}

export function measureText(text: string, weight: FontWeight, size: number, letterSpacing = 0): number {
  const glyphs = FONT_GLYPHS[weight];
  let width = 0;
  for (const ch of text) {
    const glyph = glyphs[ch] ?? glyphs['?'];
    if (!glyph) continue;
    width += (glyph[0] * size) / 100 + letterSpacing;
  }
  return Math.max(0, width - letterSpacing);
}

/** Retourne le tracé SVG (path d) et la largeur du texte. */
export function textPath(text: string, opts: TextPathOptions): { d: string; width: number } {
  const { weight, size, x = 0, y = 0, letterSpacing = 0 } = opts;
  const glyphs = FONT_GLYPHS[weight];
  const scale = size / 100;
  const parts: string[] = [];
  let cursor = x;
  let hasGlyph = false;
  for (const ch of text) {
    const glyph = glyphs[ch] ?? glyphs['?'];
    if (!glyph) continue;
    hasGlyph = true;
    if (glyph[1]) {
      parts.push(`<path d="${glyph[1]}" transform="translate(${fmt(cursor)} ${fmt(y)}) scale(${fmt(scale, 4)})"/>`);
    }
    cursor += glyph[0] * scale + letterSpacing;
  }
  return { d: hasGlyph ? parts.join('') : '', width: Math.max(0, cursor - x - letterSpacing) };
}

/** Texte tronqué avec « … » pour tenir dans une largeur donnée. */
export function truncateText(text: string, weight: FontWeight, size: number, maxWidth: number, letterSpacing = 0): string {
  if (measureText(text, weight, size, letterSpacing) <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && measureText(`${out}…`, weight, size, letterSpacing) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trimEnd()}…`;
}

export function fmt(value: number, digits = 2): string {
  return Number(value.toFixed(digits)).toString();
}
