import type { Article, ChangelogEntry, LegalDocument } from '@/content/types';
import { HELP_ARTICLES } from '@/content/help';
import { LEGAL_DOCS } from '@/content/legal';
import { BLOG_ARTICLES, CHANGELOG, GUIDES } from '@/content/resources';
import type { Locale } from './config';
import contentEn from './content/en.json';
import contentHe from './content/he.json';

interface ContentBundle {
  help: Article[];
  legal: LegalDocument[];
  blog: Article[];
  guides: Article[];
  changelog: ChangelogEntry[];
}

const FR: ContentBundle = {
  help: HELP_ARTICLES,
  legal: LEGAL_DOCS,
  blog: BLOG_ARTICLES,
  guides: GUIDES,
  changelog: CHANGELOG,
};

function bundleFor(locale: Locale): ContentBundle {
  if (locale === 'fr') return FR;
  const raw = (locale === 'he' ? contentHe : contentEn) as unknown as ContentBundle;
  return raw;
}

export function getHelpArticles(locale: Locale): Article[] {
  return bundleFor(locale).help;
}

export function getHelpArticle(locale: Locale, slug: string): Article | undefined {
  return getHelpArticles(locale).find((a) => a.slug === slug);
}

export function getLegalDocs(locale: Locale): LegalDocument[] {
  return bundleFor(locale).legal;
}

export function getLegalDoc(locale: Locale, slug: string): LegalDocument | undefined {
  return getLegalDocs(locale).find((d) => d.slug === slug);
}

export function getLegalNav(locale: Locale): { href: string; label: string }[] {
  return getLegalDocs(locale).map((d) => ({ href: `/legal/${d.slug}`, label: d.title }));
}

export function getBlogArticles(locale: Locale): Article[] {
  return bundleFor(locale).blog;
}

export function getBlogArticle(locale: Locale, slug: string): Article | undefined {
  return getBlogArticles(locale).find((a) => a.slug === slug);
}

export function getGuides(locale: Locale): Article[] {
  return bundleFor(locale).guides;
}

export function getGuide(locale: Locale, slug: string): Article | undefined {
  return getGuides(locale).find((a) => a.slug === slug);
}

export function getChangelog(locale: Locale): ChangelogEntry[] {
  return bundleFor(locale).changelog;
}
