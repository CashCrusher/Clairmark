'use client';

import { useT } from '@/i18n/client';
import type { ReactNode } from 'react';
import { Logo } from './Logo';

export interface ScoreBadgeProps {
  score: number;
  /** Date d'audit formatée jj.mm.aaaa. Obligatoire. */
  date: string;
  /** Domaine audité (affiché dans le badge intégré). */
  domain?: string;
  /** Vrai après 90 jours : « à actualiser » est ajouté. */
  stale?: boolean;
  variant?: 'neutral' | 'dark';
  href?: string;
  children?: ReactNode;
}

/**
 * Badge public : logo vectoriel clairmark, score en chiffre le plus gros,
 * domaine audité, date d'audit et appel « Calculer le vôtre → ».
 * Même dessin que le SVG servi par /badge/[id]/svg (thème clair ou sombre).
 * Le badge est neutre (pas de couleur de score) et son score n'est pas modifiable.
 */
export function ScoreBadge({ score, date, domain, stale = false, variant = 'neutral', href, children }: ScoreBadgeProps) {
  const t = useT();
  const rounded = Math.max(0, Math.min(100, Math.round(score)));
  const dark = variant === 'dark';
  const label = t('clairmark · Audité le {date}{stale}{domain} · {score}/100 · Calculer le vôtre →', {
    date,
    stale: stale ? t(' · à actualiser') : '',
    domain: domain ? ` · ${domain}` : '',
    score: rounded,
  });
  const content = (
    <>
      <Logo tone={dark ? 'dark' : 'light'} size="sm" href={null} />
      <span className="cm-badge__divider" aria-hidden="true" />
      <strong className="cm-badge__score">
        {rounded}
        <span className="cm-badge__denom">/100</span>
      </strong>
      <span className="cm-badge__info">
        {domain ? <span className="cm-badge__domain">{domain}</span> : null}
        <span className="cm-badge__meta">
          {t("Audité le")}{' '}{date}
          {stale ? t("· à actualiser") : ''}
        </span>
      </span>
      <span className="cm-badge__cta">{t("Calculer le vôtre →")}</span>
    </>
  );
  const cls = `cm-badge${dark ? ' cm-badge--dark' : ''}`;
  if (href) {
    return (
      <a
        className={cls}
        href={href}
        aria-label={label}
        target={href.startsWith('http') ? '_blank' : undefined}
        rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
      >
        {content}
        {children}
      </a>
    );
  }
  return (
    <span className={cls} role="img" aria-label={label}>
      {content}
      {children}
    </span>
  );
}

export { badgeText, formatAuditDate, refreshDate } from '@/lib/clairmark/scoring';
