import { LocalizedLink as Link } from '@/components/LocalizedLink';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'soft';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  /** Si fourni, rend un lien stylé en bouton. */
  href?: string;
  children: ReactNode;
  className?: string;
}

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', block = false, extra = ''): string {
  return ['cm-btn', `cm-btn--${variant}`, size !== 'md' ? `cm-btn--${size}` : '', block ? 'cm-btn--block' : '', extra]
    .filter(Boolean)
    .join(' ');
}

export function Button({ variant = 'primary', size = 'md', block = false, href, children, className = '', ...rest }: ButtonProps) {
  const cls = buttonClass(variant, size, block, className);
  if (href) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} {...rest}>
      {children}
    </button>
  );
}
