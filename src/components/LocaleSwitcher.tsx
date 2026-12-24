'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useLocale, useT } from '@/i18n/client';
import { saveLocalePreference } from '@/lib/clairmark/server/account-actions';
import {
  LOCALE_COOKIE,
  LOCALE_LABELS,
  LOCALES,
  localizedPath,
  splitLocalePath,
  type Locale,
} from '@/i18n/config';

function setLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * Sélecteur de langue sobre et accessible : English / Français / עברית.
 * Sur les pages publiques, chaque lien pointe vers l'URL localisée (/fr/..., /he/...)
 * en conservant le chemin et la query string. Dans le dashboard (/app, /admin),
 * le choix est enregistré en cookie et la page courante est rafraîchie sur place.
 */
export function LocaleSwitcher({ className = '' }: { className?: string }) {
  const locale = useLocale();
  const t = useT();
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [query, setQuery] = useState('');
  const { path: barePath } = splitLocalePath(pathname);
  const isPrivate = barePath === '/app' || barePath.startsWith('/app/') || barePath === '/admin' || barePath.startsWith('/admin/');

  useEffect(() => {
    setQuery(window.location.search.replace(/^\?/, ''));
  }, [pathname]);

  function hrefFor(target: Locale): string {
    const base = isPrivate ? barePath : localizedPath(barePath, target);
    return query ? `${base}?${query}` : base;
  }

  function onClick(event: React.MouseEvent<HTMLAnchorElement>, target: Locale) {
    setLocaleCookie(target);
    if (!isPrivate) return;
    event.preventDefault();
    void (async () => {
      try {
        await saveLocalePreference(target);
      } catch {
        // Le cookie local suffit si l'enregistrement serveur échoue.
      }
      if (pathname !== barePath) {
        router.replace(hrefFor(target));
      }
      router.refresh();
    })();
  }

  return (
    <nav className={`cm-locale ${className}`.trim()} aria-label={t('Langue')}>
      <ul className="cm-locale__list">
        {LOCALES.map((target) => {
          const active = target === locale;
          return (
            <li key={target}>
              <Link
                href={hrefFor(target)}
                lang={target}
                hrefLang={target}
                aria-current={active ? 'true' : undefined}
                className={`cm-locale__link${active ? ' is-active' : ''}`}
                onClick={(event) => onClick(event, target)}
              >
                {LOCALE_LABELS[target]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
