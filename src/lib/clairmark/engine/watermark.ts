import fs from 'node:fs/promises';
import { BRAND, wordmarkGroup, wordmarkWidth } from '../brand/wordmark';
import { fmt, measureText, textPath } from '../brand/text-path';

/**
 * Filigrane discret apposé sur chaque capture d'écran (preuve réelle du site
 * audité) : pastille translucide en bas à droite avec le logo vectoriel
 * « clairmark » (Inter Display Bold en courbes), le trait corail et la mention
 * « audit indépendant » (Inter Display SemiBold en courbes).
 * Toujours le même, sans police externe : le rendu est identique partout.
 */

export interface WatermarkPage {
  setContent(html: string, options: { waitUntil: string }): Promise<void>;
  screenshot(options: { type: 'png' }): Promise<Buffer | Uint8Array>;
  close(): Promise<void>;
}

export interface WatermarkContext {
  newPage(): Promise<WatermarkPage>;
  close(): Promise<void>;
}

export interface WatermarkBrowser {
  newContext(options: Record<string, unknown>): Promise<WatermarkContext>;
}

const PAPER = BRAND.paper;

/** Dessin du filigrane (logo + texte en courbes) pour une hauteur donnée. */
export function watermarkArt(height: number): { svg: string; width: number } {
  const wordmarkW = wordmarkWidth(height);
  const gap = Math.round(height * 0.42);
  const textSize = height * 0.6;
  const textX = wordmarkW + gap;
  const textWidth = measureText('audit indépendant', 'semibold', textSize, 0.2);
  const totalWidth = textX + textWidth + 1;
  const text = textPath('audit indépendant', {
    weight: 'semibold',
    size: textSize,
    x: textX,
    y: height * 0.74,
    letterSpacing: 0.2,
  });
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(totalWidth)}" height="${fmt(height)}" viewBox="0 0 ${fmt(totalWidth)} ${fmt(height)}">`,
    wordmarkGroup({ x: 0, y: 0, height, color: PAPER }),
    `<g fill="${PAPER}" opacity="0.86">${text.d}</g>`,
    '</svg>',
  ].join('');
  return { svg, width: totalWidth };
}

/** Dimensions d'un PNG (IHDR). Retourne null si le fichier n'est pas un PNG lisible. */
function pngSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  if (buf.readUInt32BE(0) !== 0x89504e47 || buf.readUInt32BE(12) !== 0x49484452) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/**
 * Recouvre un PNG de son filigrane (en place). En cas d'échec, le fichier
 * d'origine reste intact : la capture réelle n'est jamais perdue.
 */
export async function watermarkPngFile(browser: WatermarkBrowser, filePath: string): Promise<boolean> {
  let context: WatermarkContext | null = null;
  try {
    const original = await fs.readFile(filePath);
    const size = pngSize(original);
    if (!size) return false;
    const { width, height } = size;
    // Capture démesurée : on ne risque pas de dépasser les limites du compositeur.
    if (width > 16_000 || height > 16_000 || width * height > 80_000_000) return false;

    const wmHeight = Math.max(11, Math.min(28, Math.round(Math.min(width * 0.027, height * 0.085))));
    const art = watermarkArt(wmHeight);
    const pad = Math.max(6, Math.round(wmHeight * 0.55));
    const pillH = wmHeight + pad * 2;
    const pillW = Math.ceil(art.width) + pad * 2;
    const left = Math.max(pad, width - pillW - pad);
    const top = Math.max(pad, height - pillH - pad);
    const radius = Math.round(pillH / 2);

    const html = [
      '<!DOCTYPE html><html><head><style>html,body{margin:0;background:transparent;overflow:hidden}img{display:block}</style></head><body>',
      `<div style="position:relative;width:${width}px;height:${height}px">`,
      `<img src="data:image/png;base64,${original.toString('base64')}" width="${width}" height="${height}" style="position:absolute;left:0;top:0">`,
      `<div style="position:absolute;left:${left}px;top:${top}px;display:flex;align-items:center;padding:${pad}px ${pad + 2}px;border-radius:${radius}px;background:rgba(14,31,31,0.62);box-shadow:0 1px 3px rgba(0,0,0,0.18)">${art.svg}</div>`,
      '</div></body></html>',
    ].join('');

    context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    const png = Buffer.from(await page.screenshot({ type: 'png' }));
    if (png.length > 0) await fs.writeFile(filePath, png);
    return true;
  } catch {
    return false;
  } finally {
    await context?.close().catch(() => undefined);
  }
}
