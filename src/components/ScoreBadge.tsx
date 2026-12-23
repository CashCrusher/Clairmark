import type { ReactNode } from 'react';

export interface ScoreBadgeProps {
  score: number;
  /** Date d'audit formatée jj.mm.aaaa. Obligatoire. */
  date: string;
  /** Vrai après 90 jours : « à actualiser » est ajouté. */
  stale?: boolean;
  variant?: 'neutral' | 'dark';
  href?: string;
  children?: ReactNode;
}

/**
 * Badge public : « Clairmark · Audité le 22.12.2026 · 84/100 · Calculer le vôtre → ».
 * Le score est le chiffre le plus gros, la date est toujours présente.
 * Le badge est neutre (pas de couleur de score) et son score n'est pas modifiable.
 */
export function ScoreBadge({ score, date, stale = false, variant = 'neutral', href, children }: ScoreBadgeProps) {
  const rounded = Math.max(0, Math.min(100, Math.round(score)));
  const content = (
    <>
      <span>Clairmark</span>
      <span aria-hidden="true">·</span>
      <span>
        Audité le <span className="cm-tnum">{date}</span>
      </span>
      <span aria-hidden="true">·</span>
      <strong className="cm-badge__score cm-tnum">{rounded}/100</strong>
      {stale ? (
        <>
          <span aria-hidden="true">·</span>
          <span>à actualiser</span>
        </>
      ) : null}
      <span aria-hidden="true">·</span>
      <span className="cm-badge__cta">Calculer le vôtre →</span>
    </>
  );
  const cls = `cm-badge${variant === 'dark' ? ' cm-badge--dark' : ''}`;
  if (href) {
    return (
      <a className={cls} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}>
        {content}
        {children}
      </a>
    );
  }
  return (
    <span className={cls}>
      {content}
      {children}
    </span>
  );
}

export { badgeText, formatAuditDate, refreshDate } from '@/lib/clairmark/scoring';
