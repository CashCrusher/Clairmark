'use client';

import { useT } from '@/i18n/client';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { BRAND, wordmarkWidth } from '@/lib/clairmark/brand/wordmark';
import { WORDMARK_PATH, WORDMARK_TRAIT, WORDMARK_VIEWBOX } from '@/lib/clairmark/brand/logo-paths';

export interface LogoProps {
  /** « clairmark » en minuscules, Inter Display Bold vectoriel, trait corail sous « mark ». */
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  /** Lien vers l'accueil (null pour un logo décoratif). */
  href?: string | null;
}

const HEIGHTS = { sm: 22, md: 27, lg: 36 } as const;
const VB = WORDMARK_VIEWBOX.split(' ').map(Number);

/**
 * Logo de marque vectoriel (fichier source : public/brand/clairmark-wordmark.svg).
 * Les glyphes sont des courbes : la marque s'affiche à l'identique sans dépendre
 * d'une police chargée.
 */
export function Logo({ tone = 'light', size = 'md', href = '/' }: LogoProps) {
  const t = useT();
  const link = href === null ? null : href;
  const height = HEIGHTS[size];
  const width = Math.round(wordmarkWidth(height) * 100) / 100;
  const content = (
    <span className="cm-logo-svg" style={{ height, width }}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`${VB[0]} ${VB[1]} ${VB[2]} ${VB[3]}`}
        width={width}
        height={height}
        aria-hidden="true"
        focusable="false"
      >
        <path d={WORDMARK_PATH} fill={tone === 'dark' ? BRAND.paper : BRAND.ink} />
        <rect
          x={WORDMARK_TRAIT.x}
          y={WORDMARK_TRAIT.y}
          width={WORDMARK_TRAIT.width}
          height={WORDMARK_TRAIT.height}
          rx={WORDMARK_TRAIT.rx}
          fill={BRAND.coral}
        />
      </svg>
      <span className="cm-visually-hidden">clairmark</span>
    </span>
  );
  if (!link) return content;
  return (
    <Link href={link} aria-label={t("Clairmark — accueil")} className="cm-logo-link">
      {content}
    </Link>
  );
}
