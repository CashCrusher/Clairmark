import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Polices Inter Display embarquées dans le projet (src/fonts) pour les images
 * générées côté serveur (Open Graph, PNG de badge, aperçus partagés).
 * Aucune requête vers Google Fonts : les fichiers sont locaux et versionnés.
 */

export type OgFont = {
  name: string;
  data: ArrayBuffer;
  weight: 500 | 600 | 700;
  style: 'normal';
};

const FONT_FILES: { file: string; weight: 500 | 600 | 700 }[] = [
  { file: 'InterDisplay-Medium.ttf', weight: 500 },
  { file: 'InterDisplay-SemiBold.ttf', weight: 600 },
  { file: 'InterDisplay-Bold.ttf', weight: 700 },
];

export async function loadDisplayFonts(): Promise<OgFont[]> {
  const dir = path.join(process.cwd(), 'src', 'fonts', 'og');
  const fonts = await Promise.all(
    FONT_FILES.map(async ({ file, weight }) => {
      const buf = await fs.readFile(path.join(dir, file));
      const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      return { name: 'Inter Display', data, weight, style: 'normal' as const };
    }),
  );
  return fonts;
}
