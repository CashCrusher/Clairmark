import * as cheerio from 'cheerio';
import type { PageRole } from '../domain';

export type CheerioAPI = cheerio.CheerioAPI;
export type RenderDevice = 'mobile' | 'desktop';

/** Mesures réelles relevées dans le navigateur (version mobile ou bureau). */
export interface RenderMetrics {
  device: RenderDevice;
  viewportWidth: number;
  viewportHeight: number;
  scrollWidth: number;
  /** Débordement horizontal en pixels (scrollWidth - viewport). */
  horizontalOverflow: number;
  overflowElements: string[];
  /** Tailles de police (px) du texte de preuve (témoignages, citations, avis). */
  proofFontSizes: number[];
  /** Tailles de police (px) des paragraphes principaux (repli si aucune preuve textuelle). */
  paragraphFontSizes: number[];
  proofFontSource: 'preuve' | 'paragraphes' | 'aucun';
  /** Cibles tactiles plus petites que 40 px. */
  smallTapTargets: { count: number; samples: string[] };
  /** Contraste calculé sur les couleurs réelles du texte. */
  contrast: {
    checked: number;
    minRatio: number | null;
    failures: { ratio: number; text: string; color: string; background: string }[];
  };
  proofFontElement?: string;
  /** Position (px, depuis le haut du document) de la première preuve visible ; null si aucune. */
  firstProofTop: number | null;
  /** Vrai si une preuve de preuve sociale est visible dans le premier écran (sans défiler). */
  firstProofInViewport: boolean;
  /** URL des traceurs tiers non nécessaires demandés avant toute interaction (browser uniquement). */
  trackerRequests?: string[];
}

export interface PageDoc {
  /** Présent quand la page a été lue dans un navigateur (DOM rendu). */
  render?: { device: RenderDevice; metrics: RenderMetrics };
  url: string;
  role: PageRole;
  status: number;
  title: string;
  description: string;
  /** En-têtes HTTP réels de la réponse finale, en minuscules (absents en fixture ou si non capturés). */
  headers?: Record<string, string>;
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
export function parsePage(url: string, role: PageRole, status: number, html: string, headers?: Record<string, string>): PageDoc {
  const $ = cheerio.load(html);
  const title = normalizeWhitespace($('title').first().text());
  const description = normalizeWhitespace($('meta[name="description"]').attr('content') ?? '');
  const viewport = $('meta[name="viewport"]').attr('content') ?? null;
  const lang = $('html').attr('lang') ?? null;

  // Les éléments adjacents ne sont séparés par aucun espace dans .text() : on ajoute une frontière
  // entre blocs et éléments en ligne pour ne pas coller deux mots (« 50 countriesOver… », « TurakhiaCoinbase »).
  const TEXT_BOUNDARY_SELECTOR =
    'br, p, div, li, ul, ol, h1, h2, h3, h4, h5, h6, section, article, header, footer, aside, nav, blockquote, figure, figcaption, td, th, tr, table, dt, dd, time, span, a, button, strong, em, cite, label';
  const addBoundaries = (root: ReturnType<CheerioAPI>): void => {
    root.find(TEXT_BOUNDARY_SELECTOR).each((_, el) => {
      $(el).append(' ');
    });
  };

  const bodyClone = $('body').clone();
  bodyClone.find(NON_CONTENT_SELECTOR).remove();
  addBoundaries(bodyClone);
  const text = normalizeWhitespace(bodyClone.text());

  const contentClone = $('body').clone();
  contentClone.find(`${NON_CONTENT_SELECTOR}, nav, header, footer, aside, [role="navigation"]`).remove();
  addBoundaries(contentClone);
  const contentText = normalizeWhitespace(contentClone.text()) || text;

  const wordCount = text ? text.split(' ').filter(Boolean).length : 0;

  return { url, role, status, title, description, headers, html, text, wordCount, contentText, viewport, lang, $ };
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
