import type { Locale } from './config';

export type TranslateVars = Record<string, string | number>;
export type Translator = (key: string, vars?: TranslateVars) => string;

/** Remplace les variables {nom} dans une chaîne traduite. */
export function interpolate(template: string, vars?: TranslateVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

/** En hébreu (RTL), les flèches directionnelles sont retournées. */
export function flipArrowsForRtl(text: string): string {
  return text
    .replace(/→/g, '\u0000')
    .replace(/←/g, '→')
    .replace(/\u0000/g, '←')
    .replace(/↗/g, '\u0001')
    .replace(/↙/g, '↗')
    .replace(/\u0001/g, '↙');
}

/** Formate une traduction déjà résolue (dictionnaire ou clé de repli). */
export function formatMessage(locale: Locale, template: string, vars?: TranslateVars): string {
  const result = interpolate(template, vars);
  return locale === 'he' ? flipArrowsForRtl(result) : result;
}
