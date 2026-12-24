import { headers } from 'next/headers';
import { DEFAULT_LOCALE, LOCALE_HEADER, isLocale, type Locale } from './config';
import { createT, interpolate, translate, type Translator, type TranslateVars } from './translate';

export { interpolate, translate, createT };
export type { Translator, TranslateVars };

export async function getLocale(): Promise<Locale> {
  try {
    const h = await headers();
    const value = h.get(LOCALE_HEADER);
    if (isLocale(value)) return value;
  } catch {
    // Hors requête (test unitaire, script) : anglais par défaut.
  }
  return DEFAULT_LOCALE;
}

export async function getT(locale?: Locale): Promise<Translator> {
  const resolved = locale ?? (await getLocale());
  return createT(resolved);
}

export async function getI18n(): Promise<{ locale: Locale; t: Translator }> {
  const locale = await getLocale();
  return { locale, t: createT(locale) };
}
