import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: 'light' | 'mint' | 'ink';
  flat?: boolean;
  hero?: boolean;
  children: ReactNode;
}

export function Card({ tone = 'light', flat = false, hero = false, className = '', children, ...rest }: CardProps) {
  const cls = [
    'cm-card',
    tone === 'mint' ? 'cm-card--mint' : '',
    tone === 'ink' ? 'cm-card--ink' : '',
    flat ? 'cm-card--flat' : '',
    hero ? 'cm-card--hero' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls} {...rest}>
      {children}
    </div>
  );
}
