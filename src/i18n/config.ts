export type Locale = 'en' | 'fr' | 'he';

export const LOCALES = ['en', 'fr', 'he'] as const;
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'cm_locale';
export const LOCALE_HEADER = 'x-cm-locale';

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  fr: 'Français',
  he: 'עברית',
};

export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  fr: 'French',
  he: 'Hebrew',
};

export const HTML_LANG: Record<Locale, string> = {
  en: 'en',
  fr: 'fr',
  he: 'he',
};

export const OG_LOCALE: Record<Locale, string> = {
  en: 'en_US',
  fr: 'fr_FR',
  he: 'he_IL',
};

export const INTL_LOCALE: Record<Locale, string> = {
  en: 'en-US',
  fr: 'fr-FR',
  he: 'he-IL',
};

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'fr' || value === 'he';
}

export function dirFor(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'he' ? 'rtl' : 'ltr';
}

/** Sépare un chemin public en préfixe de langue éventuel (/fr, /he) et chemin interne. */
export function splitLocalePath(pathname: string): { locale: Locale; path: string; prefixed: boolean } {
  const match = /^\/(fr|he)(?=\/|$)/.exec(pathname);
  if (match) {
    const locale = match[1] as Locale;
    const rest = pathname.slice(match[0].length);
    return { locale, path: rest === '' ? '/' : rest, prefixed: true };
  }
  return { locale: DEFAULT_LOCALE, path: pathname || '/', prefixed: false };
}

/** Chemin public localisé : anglais sans préfixe, français /fr/..., hébreu /he/.... */
export function localizedPath(path: string, locale: Locale): string {
  let clean = path.startsWith('/') ? path : `/${path}`;
  clean = clean.replace(/^\/(fr|he)(?=\/|$)/, '') || '/';
  if (locale === 'en') return clean;
  return clean === '/' ? `/${locale}` : `/${locale}${clean}`;
}

/** Variante qui conserve la query string d'une URL interne. */
export function localizedHref(href: string, locale: Locale): string {
  if (!href || /^(https?:|mailto:|tel:|#)/i.test(href)) return href;
  const [beforeHash, hash] = href.split('#');
  const [pathname, query] = beforeHash.split('?');
  const localized = localizedPath(pathname || '/', locale);
  return `${localized}${query !== undefined ? `?${query}` : ''}${hash !== undefined ? `#${hash}` : ''}`;
}

export function formatDate(iso: string | Date, locale: Locale, options?: Intl.DateTimeFormatOptions): string {
  const date = typeof iso === 'string' ? new Date(`${iso}T12:00:00Z`) : iso;
  if (Number.isNaN(date.getTime())) return String(iso);
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
    ...options,
  }).format(date);
}
