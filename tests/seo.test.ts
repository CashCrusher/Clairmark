import { describe, expect, it } from 'vitest';
import { HELP_ARTICLES } from '@/content/help';
import { BLOG_ARTICLES, GUIDES } from '@/content/resources';
import { LEGAL_DOCS } from '@/content/legal';
import {
  jsonLdArticle,
  jsonLdBreadcrumb,
  jsonLdFaq,
  jsonLdOrganization,
  jsonLdSoftwareApplication,
  jsonLdWebSite,
  pageMetadata,
  SOFTWARE_OFFERS,
} from '@/lib/seo';

describe('SEO — métadonnées de page', () => {
  it('ajoute le suffixe Clairmark une seule fois', () => {
    const meta = pageMetadata({ title: 'Tarifs', description: 'Description.', path: '/tarifs' });
    expect(meta.title).toBe('Tarifs');
    expect(meta.openGraph?.title).toBe('Tarifs · Clairmark');
    const home = pageMetadata({ title: 'Clairmark — Audit de preuve sociale', description: 'Description.', path: '/' });
    expect(home.openGraph?.title).toBe('Clairmark — Audit de preuve sociale');
  });

  it('produit canonique, Open Graph, Twitter et robots', () => {
    const meta = pageMetadata({ title: 'Méthode', description: 'Description.', path: '/methode', updated: '2026-12-23' });
    expect(meta.alternates?.canonical).toBe('/methode');
    expect(meta.robots).toEqual({ index: true, follow: true });
    expect(meta.openGraph?.url).toMatch(/\/methode$/);
    expect(meta.openGraph?.images).toHaveLength(1);
    expect((meta.twitter as { card?: string } | undefined)?.card).toBe('summary_large_image');
  });

  it('passe en noindex, follow quand demandé', () => {
    const meta = pageMetadata({ title: 'Rapport', description: 'Description.', path: '/rapport/x', noindex: true });
    expect(meta.robots).toEqual({ index: false, follow: true });
  });
});

describe('SEO/GEO — JSON-LD', () => {
  it('décrit l’organisation et le site', () => {
    const org = jsonLdOrganization();
    expect(org['@type']).toBe('Organization');
    expect(org.name).toBe('Clairmark');
    expect((org.contactPoint as { url: string }[])[0].url).toMatch(/\/contact$/);
    expect(jsonLdWebSite()['@type']).toBe('WebSite');
  });

  it('décrit les trois offres réelles : 0 €, 19 € HT, 79 € HT', () => {
    const app = jsonLdSoftwareApplication();
    expect(app['@type']).toBe('SoftwareApplication');
    const offers = app.offers as { name: string; price: string; priceCurrency: string }[];
    expect(offers.map((o) => o.price)).toEqual(['0', '19', '79']);
    expect(offers.every((o) => o.priceCurrency === 'EUR')).toBe(true);
    expect(SOFTWARE_OFFERS).toHaveLength(3);
  });

  it('construit une FAQPage valide', () => {
    const faq = jsonLdFaq([
      { question: 'Question 1 ?', answer: 'Réponse complète.' },
      { question: 'Question 2 ?', answer: 'Autre réponse.' },
    ]);
    expect(faq['@type']).toBe('FAQPage');
    expect((faq.mainEntity as unknown[]).length).toBe(2);
  });

  it('construit un BreadcrumbList avec des URL absolues', () => {
    const crumb = jsonLdBreadcrumb([
      { name: 'Accueil', path: '/' },
      { name: 'Méthode', path: '/methode' },
    ]);
    const items = crumb.itemListElement as { position: number; item: string }[];
    expect(items.map((i) => i.position)).toEqual([1, 2]);
    expect(items[1].item).toMatch(/\/methode$/);
  });

  it('construit un Article daté avec auteur et éditeur', () => {
    const article = jsonLdArticle({ title: 'Guide', description: 'Description.', path: '/ressources/guides/x', updated: '2026-12-20' });
    expect(article['@type']).toBe('Article');
    expect(article.dateModified).toBe('2026-12-20');
    expect(article.author).toBeTruthy();
    expect(article.publisher).toBeTruthy();
  });
});

describe('GEO — contenus et dates', () => {
  it('les contenus portent des dates de mise à jour valides et passées', () => {
    const today = new Date().toISOString().slice(0, 10);
    for (const doc of [...HELP_ARTICLES, ...BLOG_ARTICLES, ...GUIDES, ...LEGAL_DOCS]) {
      expect(doc.updated, doc.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(doc.updated <= today, doc.slug).toBe(true);
    }
  });

  it('les slugs de contenu sont uniques par collection', () => {
    const unique = (slugs: string[]) => new Set(slugs).size === slugs.length;
    expect(unique(HELP_ARTICLES.map((a) => a.slug))).toBe(true);
    expect(unique(BLOG_ARTICLES.map((a) => a.slug))).toBe(true);
    expect(unique(GUIDES.map((g) => g.slug))).toBe(true);
    expect(unique(LEGAL_DOCS.map((d) => d.slug))).toBe(true);
  });
});

describe('Identité éditeur et pages légales', () => {
  const allText = LEGAL_DOCS.map((doc) => [
    doc.title,
    doc.intro,
    ...doc.sections.flatMap((section) => [
      section.title,
      ...(section.paragraphs ?? []),
      ...(section.bullets ?? []),
      ...(section.links ?? []).map((link) => `${link.label} ${link.href}`),
      section.note ?? '',
    ]),
  ].join('\n')).join('\n');

  it('nomme l’éditeur réel, l’e-mail de contact et les hébergeurs avec leurs liens', () => {
    expect(allText).toContain('Lucas Ferreira-Costa');
    expect(allText).toContain('particulier');
    expect(allText).toContain('fcostalulu@gmail.com');
    expect(allText).toContain('Vercel Inc.');
    expect(allText).toContain('Supabase');
    expect(allText).toContain('Whop');
    expect(allText).toMatch(/https:\/\/vercel\.com\/legal/);
    expect(allText).toMatch(/https:\/\/supabase\.com\/legal/);
    expect(allText).toMatch(/https:\/\/whop\.com\/tos\//);
  });

  it('ne promet ni société, ni TVA collectée, ni DPO désigné', () => {
    expect(allText).toContain('Aucune société n’est constituée');
    expect(allText).toContain('Clairmark ne collecte pas la TVA');
    expect(allText).toContain('Aucun délégué à la protection des données (DPO) n’a été désigné');
    expect(allText).not.toMatch(/projet en cours de constitution|sera publiée|à compléter|TTC|TVA incluse/i);
  });

  it('toutes les pages légales sont datées du 23 décembre 2026', () => {
    for (const doc of LEGAL_DOCS) expect(doc.updated).toBe('2026-12-23');
  });
});
