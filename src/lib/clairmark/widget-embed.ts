import type { WidgetConfig } from './domain';
import { isLocale, type Locale } from '@/i18n/config';

/**
 * Extrait à coller pour le widget auto-actualisé (offres Pro et Agence).
 * Source unique utilisée par /app/widgets, la fiche site, la page audit et le
 * personnalisateur : le code copié correspond exactement à ce que sert
 * public/widget.js.
 */

export interface WidgetSnippetInput {
  appUrl: string;
  widgetKey: string;
  locale?: Locale | string;
  config?: Partial<WidgetConfig> | null;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function safeOrigin(appUrl: string): string {
  try {
    return new URL(appUrl).origin;
  } catch {
    return appUrl.replace(/\/+$/, '');
  }
}

function safeColor(value: string | undefined, fallback: string): string {
  return value && /^#[0-9a-fA-F]{3,8}$/.test(value) ? value : fallback;
}

function safeBackground(value: string | undefined): string {
  if (!value || value === 'transparent') return 'transparent';
  return /^#[0-9a-fA-F]{3,8}$/.test(value) ? value : 'transparent';
}

export function widgetSnippet(input: WidgetSnippetInput): string {
  const appUrl = input.appUrl.replace(/\/+$/, '');
  const origin = safeOrigin(appUrl);
  const locale: Locale = isLocale(input.locale) ? input.locale : 'en';
  const config = input.config ?? {};
  const theme = config.theme === 'light' || config.theme === 'dark' ? config.theme : 'auto';
  const format = config.format === 'full' ? 'full' : 'compact';
  const style = config.style === 'sharp' || config.style === 'pill' ? config.style : 'rounded';
  const color = safeColor(config.color, '#0E8C87');
  const bg = safeBackground(config.background);
  const transparent = config.transparent ? '1' : '0';
  const src = `${escapeAttr(appUrl)}/widget.js`;
  return (
    `<link rel="preconnect" href="${escapeAttr(origin)}">` +
    `<script src="${src}" data-site="${escapeAttr(input.widgetKey)}" data-lang="${locale}" data-theme="${theme}" data-format="${format}" data-style="${style}" data-color="${color}" data-bg="${bg}" data-transparent="${transparent}" async></script>`
  );
}
