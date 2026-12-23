import Link from 'next/link';
import type { ReactNode } from 'react';

export interface Crumb {
  href?: string;
  label: string;
}

/** Fil d'Ariane accessible (le dernier élément est la page courante). */
export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav className="cm-breadcrumb" aria-label="Fil d’Ariane">
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <span key={`${item.label}-${index}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            {item.href && !last ? <Link href={item.href}>{item.label}</Link> : <span aria-current={last ? 'page' : undefined}>{item.label}</span>}
            {!last ? (
              <span aria-hidden="true" className="cm-muted">
                /
              </span>
            ) : null}
          </span>
        );
      })}
    </nav>
  );
}

export interface PageHeadProps {
  eyebrow?: string;
  title: string;
  lede?: string;
  breadcrumb?: Crumb[];
  children?: ReactNode;
  /** Taille modérée pour les pages secondaires. */
  compact?: boolean;
}

/** En-tête de page standard des pages publiques. */
export function PageHead({ eyebrow, title, lede, breadcrumb, children, compact = false }: PageHeadProps) {
  return (
    <div className="cm-page-head">
      {breadcrumb ? <Breadcrumb items={breadcrumb} /> : null}
      {eyebrow ? <span className="cm-eyebrow">{eyebrow}</span> : null}
      <h1 className={compact ? 'cm-h1' : 'cm-h1 cm-page-head__title'} style={compact ? { fontSize: 'clamp(1.9rem, 4.6vw, 2.6rem)' } : undefined}>
        {title}
      </h1>
      {lede ? (
        <p className="cm-lede" style={compact ? { fontSize: '1.0625rem' } : undefined}>
          {lede}
        </p>
      ) : null}
      {children}
    </div>
  );
}
