import type { Locale } from '@/i18n/config';

const DATE_LOCALES: Record<Locale, string> = { en: 'en-US', fr: 'fr-FR', he: 'he-IL' };

/** Formatage de dates éditoriales (déterministe, UTC), selon la langue. */
export function formatLongDate(iso: string, locale: Locale = 'en'): string {
  const date = new Date(`${iso}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(DATE_LOCALES[locale], { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

/** Date courte jj.mm.aaaa à partir d'une date ISO (AAAA-MM-JJ). */
export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y}`;
}
