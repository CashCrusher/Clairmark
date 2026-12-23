import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { WORDMARK_TRAIT, WORDMARK_VIEWBOX } from '@/lib/clairmark/brand/logo-paths';
import { wordmarkWidth } from '@/lib/clairmark/brand/wordmark';

describe('Logo clairmark — trait corail dans le cadre', () => {
  const [x, y, w, h] = WORDMARK_VIEWBOX.split(' ').map(Number);

  it('le viewBox contient entièrement le rectangle corail', () => {
    expect(WORDMARK_TRAIT.x).toBeGreaterThanOrEqual(x);
    expect(WORDMARK_TRAIT.x + WORDMARK_TRAIT.width).toBeLessThanOrEqual(x + w);
    expect(WORDMARK_TRAIT.y).toBeGreaterThanOrEqual(y);
    expect(WORDMARK_TRAIT.y + WORDMARK_TRAIT.height).toBeLessThanOrEqual(y + h);
    // Le bas du viewBox laisse une petite marge sous la barre, sans couper les glyphes.
    expect(y + h).toBeGreaterThanOrEqual(WORDMARK_TRAIT.y + WORDMARK_TRAIT.height + 0.5);
  });

  it('les SVG sources publics utilisent le même viewBox', () => {
    for (const file of ['clairmark-wordmark.svg', 'clairmark-wordmark-light.svg']) {
      const svg = fs.readFileSync(path.join(process.cwd(), 'public/brand', file), 'utf8');
      expect(svg).toContain(`viewBox="${WORDMARK_VIEWBOX}"`);
      expect(svg).toMatch(/<rect[^>]*y="11\.50"[^>]*height="8\.50"[^>]*fill="#FF6B5A"/);
    }
  });

  it('le logo ne repose pas sur une police : pas de balise text dans le composant', () => {
    const tsx = fs.readFileSync(path.join(process.cwd(), 'src/components/Logo.tsx'), 'utf8');
    expect(tsx).not.toContain('<text');
    expect(tsx).toContain('WORDMARK_PATH');
    expect(tsx).toContain('WORDMARK_TRAIT');
    expect(wordmarkWidth(27)).toBeGreaterThan(60);
  });
});
