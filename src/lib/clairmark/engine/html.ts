import * as cheerio from 'cheerio';
import type { PageRole } from '../domain';

export type CheerioAPI = cheerio.CheerioAPI;

export interface PageDoc {
  url: string;
  role: PageRole;
  status: number;
  title: string;
  description: string;
  html: string;
  /** Texte visible complet (sans script/style). */
  text: string;
  wordCount: number;
  /** Texte hors navigation, en-tête et pied de page. */
  contentText: string;
  viewport: string | null;
  lang: string | null;
  $: CheerioAPI;
}

export function normalizeWhitespace(input: string): string {
  return input.replace(/[\s\u00a0\u202f]+/g, ' ').trim();
}

const NON_CONTENT_SELECTOR = 'script, style, noscript, template, svg, canvas';

/** Parse une page HTML. Le contenu est traité comme non fiable : aucun script exécuté. */
export function parsePage(url: string, role: PageRole, status: number, html: string): PageDoc {
  const $ = cheerio.load(html);
  const title = normalizeWhitespace($('title').first().text());
  const description = normalizeWhitespace($('meta[name="description"]').attr('content') ?? '');
  const viewport = $('meta[name="viewport"]').attr('content') ?? null;
  const lang = $('html').attr('lang') ?? null;

  const bodyClone = $('body').clone();
  bodyClone.find(NON_CONTENT_SELECTOR).remove();
  const text = normalizeWhitespace(bodyClone.text());

  const contentClone = $('body').clone();
  contentClone.find(`${NON_CONTENT_SELECTOR}, nav, header, footer, aside, [role="navigation"]`).remove();
  const contentText = normalizeWhitespace(contentClone.text()) || text;

  const wordCount = text ? text.split(' ').filter(Boolean).length : 0;

  return { url, role, status, title, description, html, text, wordCount, contentText, viewport, lang, $ };
}

export function resolveHref(baseUrl: string, href: string | undefined | null): URL | null {
  if (!href) return null;
  const raw = href.trim();
  if (!raw || raw.startsWith('#') || /^(javascript|mailto|tel|data|sms):/i.test(raw)) return null;
  try {
    const url = new URL(raw, baseUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

const ASSET_EXT = /\.(png|jpe?g|gif|webp|svg|ico|css|js|mjs|json|xml|txt|pdf|zip|mp4|webm|mp3|woff2?|ttf|eot|avif)(\?|$)/i;

export function looksLikeAsset(url: URL): boolean {
  return ASSET_EXT.test(url.pathname);
}

/** Texte court autour d'un extrait, pour la preuve affichée. */
export function excerpt(text: string, start: number, length = 160): string {
  const from = Math.max(0, start - 30);
  const slice = text.slice(from, from + length).trim();
  return slice.length < text.length - from ? `${slice}…` : slice;
}

export function truncate(text: string, max = 240): string {
  const clean = normalizeWhitespace(text);
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}
