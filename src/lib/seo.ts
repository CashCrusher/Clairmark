import type { Metadata } from 'next';
import { DEFAULT_LOCALE, OG_LOCALE, localizedPath, type Locale } from '@/i18n/config';
import { translate } from '@/i18n/translate';

/**
 * Socle SEO et GEO de Clairmark.
 * Toutes les pages publiques passent par pageMetadata() : titre propre, description,
 * URL canonique, Open Graph, Twitter et robots explicites.
 * Les données structurées (JSON-LD) sont construites ici et rendues par <JsonLd />.
 */

export const SITE_NAME = 'Clairmark';
export const SITE_LOCALE = 'fr_FR';
export const SITE_LANG = 'fr-FR';
export const SITE_DESCRIPTION =
  'Clairmark audite la preuve sociale d’un site SaaS : 23 critères orientés confiance et qualité, un score sur 100, un plan d’action daté et un badge public. Rapport complet gratuit.';
/** Date de dernière révision éditoriale des pages piliers (AAAA-MM-JJ). */
export const SITE_UPDATED = '2026-12-23';
export const SITE_UPDATED_FR = '23 décembre 2026';

export const DEFAULT_OG_IMAGE = '/opengraph-image';

/** URL publique du site, sans slash final. */
export function siteUrl(): string {
  return (process.env.CLAIRMARK_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001').replace(/\/+$/, '');
}

/** URL absolue à partir d'un chemin interne. */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = siteUrl();
  if (!path || path === '/') return base;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export interface PageMetaInput {
  /** Titre propre à la page, sans le suffixe « · Clairmark ». */
  title: string;
  description: string;
  /** Chemin canonique (ex. « /methode »). */
  path: string;
  /** Titre complet pour Open Graph (défaut : `${title} · Clairmark`). */
  ogTitle?: string;
  type?: 'website' | 'article';
  updated?: string;
  published?: string;
  image?: string;
  imageAlt?: string;
  noindex?: boolean;
  follow?: boolean;
  /** Langue de la page (anglais par défaut). */
  locale?: Locale;
}

export function pageMetadata(input: PageMetaInput): Metadata {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const barePath = input.path.replace(/^\/(fr|he)(?=\/|$)/, '') || '/';
  const canonicalPath = localizedPath(barePath, locale);
  const fullTitle = input.title.includes(SITE_NAME) ? input.title : `${input.title} · ${SITE_NAME}`;
  const ogTitle = input.ogTitle ?? fullTitle;
  const rawImage = input.image ?? DEFAULT_OG_IMAGE;
  const image = rawImage.startsWith('/') ? localizedPath(rawImage, locale) : rawImage;
  const defaultAlt = translate(locale, `${SITE_NAME} — ${input.title}`);
  const imageAlt = input.imageAlt ? translate(locale, input.imageAlt) : defaultAlt;
  const url = absoluteUrl(canonicalPath);
  const index = !input.noindex;
  const languages: Record<string, string> = {
    en: localizedPath(barePath, 'en'),
    fr: localizedPath(barePath, 'fr'),
    he: localizedPath(barePath, 'he'),
    'x-default': localizedPath(barePath, 'en'),
  };
  return {
    title: input.title,
    description: input.description,
    alternates: {
      canonical: canonicalPath,
      languages: input.noindex ? undefined : languages,
    },
    robots: { index, follow: input.follow ?? true },
    openGraph: {
      type: input.type ?? 'website',
      locale: OG_LOCALE[locale],
      siteName: SITE_NAME,
      url,
      title: ogTitle,
      description: input.description,
      images: [{ url: image, width: 1200, height: 630, alt: imageAlt, ...(input.image ? {} : {}) }],
      ...(input.type === 'article' && input.published ? { publishedTime: input.published } : {}),
      ...(input.type === 'article' && input.updated ? { modifiedTime: input.updated } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: input.description,
      images: [image],
    },
  };
}

/* ----------------------------- JSON-LD (GEO) ------------------------------ */

type Json = Record<string, unknown>;

export function organizationId(): string {
  return `${siteUrl()}/#organization`;
}

export function jsonLdOrganization(): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': organizationId(),
    name: SITE_NAME,
    url: `${siteUrl()}/`,
    description:
      'Clairmark est un service indépendant édité en France qui audite la preuve sociale des sites SaaS avec une grille publique de 23 critères, un score sur 100 et un plan d’action daté.',
    inLanguage: SITE_LANG,
    areaServed: { '@type': 'Country', name: 'France' },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'service client',
        url: absoluteUrl('/contact'),
        availableLanguage: ['French'],
      },
    ],
  };
}

export function jsonLdWebSite(): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl()}/#website`,
    url: `${siteUrl()}/`,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    inLanguage: SITE_LANG,
    publisher: { '@id': organizationId() },
  };
}

/** Offres Clairmark : Gratuit (0 €), Pro (19 € HT/mois), Agence (79 € HT/mois), paiement Whop. */
export const SOFTWARE_OFFERS = [
  {
    name: 'Gratuit',
    price: '0',
    priceCurrency: 'EUR',
    description: 'Jusqu’à 3 sites suivis, rapport complet (23 critères et preuves), historique, rapport public, badge daté, certificat image et widget statique.',
    url: '/audit',
  },
  {
    name: 'Pro',
    price: '19',
    priceCurrency: 'EUR',
    description:
      '19 € HT par mois (HT, TVA ajoutée au paiement), paiement sécurisé par Whop, résiliable, sans engagement : jusqu’à 10 sites suivis, conseils personnalisés par pilier, widget auto-actualisé, rapport complet, historique, badge daté et certificat image.',
    url: '/tarifs',
  },
  {
    name: 'Agence',
    price: '79',
    priceCurrency: 'EUR',
    description:
      '79 € HT par mois (HT, TVA ajoutée au paiement), paiement sécurisé par Whop, résiliable, sans engagement : jusqu’à 10 sites clients, conseils personnalisés par pilier, widget auto-actualisé, rapport complet, historique, badge daté et certificat image.',
    url: '/agences',
  },
] as const;

export function jsonLdSoftwareApplication(): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Audit de preuve sociale',
    operatingSystem: 'Web',
    url: absoluteUrl('/'),
    description: SITE_DESCRIPTION,
    inLanguage: SITE_LANG,
    publisher: { '@id': organizationId() },
    featureList: [
      'Audit de 23 critères de preuve sociale sur 7 piliers pondérés',
      'Score sur 100 daté avec preuves citées (extraits et captures)',
      'Plan d’action priorisé et badge public daté',
      'Grille publique et versionnée (grille v4 du 24.12.2026)',
    ],
    offers: SOFTWARE_OFFERS.map((offer) => ({
      '@type': 'Offer',
      name: offer.name,
      price: offer.price,
      priceCurrency: offer.priceCurrency,
      description: offer.description,
      url: absoluteUrl(offer.url),
      availability: 'https://schema.org/InStock',
    })),
  };
}

export function jsonLdWebPage(input: { name: string; description: string; path: string }): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    inLanguage: SITE_LANG,
    isPartOf: { '@type': 'WebSite', '@id': `${siteUrl()}/#website`, name: SITE_NAME, url: `${siteUrl()}/` },
    publisher: { '@id': organizationId() },
  };
}

export interface FaqItem {
  question: string;
  answer: string;
}

export function jsonLdFaq(items: FaqItem[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export interface CrumbItem {
  name: string;
  path: string;
}

export function jsonLdBreadcrumb(items: CrumbItem[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export interface ArticleLdInput {
  title: string;
  description: string;
  path: string;
  updated: string;
  section?: string;
  type?: 'Article' | 'TechArticle' | 'BlogPosting';
}

export function jsonLdArticle(input: ArticleLdInput): Json {
  return {
    '@context': 'https://schema.org',
    '@type': input.type ?? 'Article',
    headline: input.title,
    description: input.description,
    inLanguage: SITE_LANG,
    datePublished: input.updated,
    dateModified: input.updated,
    mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrl(input.path) },
    url: absoluteUrl(input.path),
    ...(input.section ? { articleSection: input.section } : {}),
    author: { '@id': organizationId(), '@type': 'Organization', name: SITE_NAME, url: `${siteUrl()}/` },
    publisher: { '@id': organizationId(), '@type': 'Organization', name: SITE_NAME, url: `${siteUrl()}/` },
  };
}

/** Convertit une date AAAA-MM-JJ en date lisible « 23 décembre 2026 ». */
export function frenchDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/** URL de page publique avec description courte, pour /llms.txt. */
export interface LlmsEntry {
  path: string;
  title: string;
  description: string;
}
