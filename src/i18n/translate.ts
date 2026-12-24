import type { Locale } from './config';
import { formatMessage, interpolate, type TranslateVars, type Translator } from './format';
import en from './dict/en.json';
import he from './dict/he.json';
import clientEn from './dict/client-en.json';
import clientHe from './dict/client-he.json';

export { interpolate, formatMessage };
export type { TranslateVars, Translator };

const DICTIONARIES: Record<Exclude<Locale, 'fr'>, Record<string, string>> = {
  en: en as Record<string, string>,
  he: he as Record<string, string>,
};

export function getDictionary(locale: Locale): Record<string, string> {
  if (locale === 'fr') return {};
  return locale === 'he' ? (clientHe as Record<string, string>) : (clientEn as Record<string, string>);
}

/**
 * Traduit une clé (la clé est la chaîne française source). En français, la clé
 * est renvoyée telle quelle ; en anglais/hébreu, la traduction du dictionnaire
 * est utilisée, avec repli sur la clé si elle manque.
 */
export function translate(locale: Locale, key: string, vars?: TranslateVars): string {
  if (locale === 'fr') return formatMessage('fr', key, vars);
  const dict = DICTIONARIES[locale];
  const translated = dict[key];
  return formatMessage(locale, typeof translated === 'string' && translated.trim() ? translated : key, vars);
}

export function createT(locale: Locale): Translator {
  return (key, vars) => translate(locale, key, vars);
}
