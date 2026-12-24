'use client';

import NextLink, { type LinkProps } from 'next/link';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { useLocale } from '@/i18n/client';
import { localizedHref } from '@/i18n/config';

type Props = LinkProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { children?: ReactNode };

/**
 * Lien interne sensible à la langue : en français et en hébreu, les pages
 * publiques reçoivent le préfixe /fr ou /he ; le dashboard (/app, /admin) reste
 * sans préfixe (le choix est conservé en cookie).
 */
export function LocalizedLink({ href, children, ...rest }: Props) {
  const locale = useLocale();
  const raw = typeof href === 'string' ? href : href.pathname ?? '/';
  const isPrivate = typeof raw === 'string' && (raw === '/app' || raw.startsWith('/app/') || raw.startsWith('/admin') || raw.startsWith('/api') || raw.startsWith('/auth'));
  const strHref = typeof href === 'string' ? href : null;
  const resolved = strHref ? (isPrivate ? strHref : localizedHref(strHref, locale)) : href;
  return (
    <NextLink href={resolved as LinkProps['href']} {...rest}>
      {children}
    </NextLink>
  );
}

export default LocalizedLink;
