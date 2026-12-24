import type { CriterionResult, CriterionState, EvidenceDraft, PageProbe, WebSearchHit } from '../domain';
import { CRITERIA_BY_ID, type SiteType } from '../grid-v4';
import { clamp, stateFor } from '../scoring';
import { excerpt, normalizeWhitespace, truncate } from './html';
import type { PageDoc, RenderDevice } from './html';
import {
  caseStudyBlocks,
  dedupeRatings,
  dedupeTestimonials,
  pageWithRole,
  testimonialEvidence,
  validLink,
  withShot,
} from './rules';
import type { RuleContext, ShotCategory } from './rules';
import type { TestimonialSignals } from './signals';
import { collectTrackerHits } from './trackers';

/**
 * Règles de la grille v4 (orientée sur ce qui compte pour un SaaS et adaptée
 * par type de site). Chaque règle mesure un fait vérifiable sur les pages
 * réellement rendues, les en-têtes HTTP réels, les requêtes observées ou la
 * recherche en ligne vérifiée (Trustpilot, G2, Product Hunt, Google…).
 * Une information vérifiable trouvée ailleurs qu'en page d'accueil (profil
 * tiers, page produit) compte : un critère n'est « non mesuré » que quand la
 * mesure est réellement impossible, et il sort alors du dénominateur du score
 * au lieu de compter 0 (voir scoring.ts).
 * La grille v3 et ses règles (rules-v3.ts) restent intactes pour l'historique.
 */

const ev = (sourceUrl: string, extract: string, type: EvidenceDraft['type'] = 'texte'): EvidenceDraft => ({
  type,
  sourceUrl,
  extract,
});

function testimonialEv(ctx: RuleContext, t: TestimonialSignals, prefix = ''): EvidenceDraft {
  return withShot(ctx, [testimonialEvidence(ctx, t, prefix)], 'temoignage', { sourceUrl: t.pageUrl, device: t.device })[0];
}

interface MakeOptions {
  state?: CriterionState;
  shot?: ShotCategory;
  sourceUrl?: string;
  device?: RenderDevice;
}

function makeV4(
  ctx: RuleContext,
  id: string,
  earnedRaw: number,
  note: string,
  evidence: EvidenceDraft[],
  fallbackUrl: string,
  opts: MakeOptions = {},
): CriterionResult {
  const def = CRITERIA_BY_ID.get(id);
  if (!def) throw new Error(`Critère v4 inconnu : ${id}`);
  const earned = opts.state === 'non_verifiable' ? 0 : clamp(Math.round(earnedRaw), 0, def.points);
  const items: EvidenceDraft[] = evidence.length
    ? evidence
    : [
        {
          type: 'url',
          sourceUrl: fallbackUrl,
          extract:
            opts.state === 'non_verifiable'
              ? note.startsWith('Non mesuré')
                ? note
                : `Non mesuré : ${note}`
              : ctx.render?.mode === 'html_brut'
                ? 'Aucun élément correspondant détecté dans le HTML brut.'
                : 'Aucun élément correspondant détecté dans les pages analysées.',
        },
      ];
  const state = opts.state ?? stateFor(earned, def.points);
  return {
    criterionId: id,
    state,
    earned,
    max: def.points,
    recoverable: state === 'non_verifiable' ? 0 : def.points - earned,
    note,
    evidence: (opts.shot ? withShot(ctx, items, opts.shot, { sourceUrl: opts.sourceUrl ?? fallbackUrl, device: opts.device }) : items)
      .slice(0, 6)
      .map((e) => ({ ...e, extract: truncate(e.extract, 280) })),
  };
}

const wordCountOf = (text: string): number => text.split(/\s+/).filter(Boolean).length;
const VISIBLE_EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

/* ------------------------------ Prix et offres ----------------------------- */

interface PriceHit {
  value: number;
  currency: string;
  extract: string;
}

function pricesIn(text: string): PriceHit[] {
  const out: PriceHit[] = [];
  const seen = new Set<string>();
  // Deux écritures courantes : « 29 €/mois » (France) et « $8/user/month » ou « £12 » (international).
  const re =
    /(?:^|[^\d])(?:(\d{1,5}(?:[.,]\d{1,2})?)\s?(€|EUR|USD|\$|£|GBP)|(€|\$|£|EUR|USD|GBP)\s?(\d{1,5}(?:[.,]\d{1,2})?))(?!(?:\d|[.,]\d))(?:\s?\/\s?(?:mois|month|an|year|utilisateur|user|seat|si[èe]ge|membre|member|compte|account))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const raw = m[1] ?? m[4];
    const rawCurrency = m[2] ?? m[3];
    const value = Number(raw.replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0 || value > 100_000) continue;
    const at = m.index + m[0].search(/[\d$€£]/);
    const before = text.slice(Math.max(0, at - 36), at);
    if (/([ée]conomis|remise|r[ée]duction|gagnez|[ée]pargnez|offerte?|gratuit|free|instead of|au lieu de|save|discount)/i.test(before)) continue;
    const currency = /€|EUR/i.test(rawCurrency) ? 'EUR' : /£|GBP/i.test(rawCurrency) ? 'GBP' : 'USD';
    const key = `${currency}|${value}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ value, currency, extract: excerpt(text, at, 55) });
    if (out.length >= 8) break;
  }
  return out;
}

function hasPaidOffer(pages: PageDoc[]): { paid: boolean; evidenceUrl: string; extract: string } {
  for (const page of pages) {
    const prices = pricesIn(page.contentText);
    if (prices.length > 0) return { paid: true, evidenceUrl: page.url, extract: prices[0].extract };
  }
  const pricingPage = pages.find((p) => p.role === 'tarifs' || /\/(?:tarifs?|pricing|prix|plans?|abonnements?|shop|boutique)\/?/i.test(new URL(p.url).pathname));
  if (pricingPage && /(abonnement|commande[rz]?|acheter|panier|checkout|souscrire|payer|prix|tarifs?)/i.test(pricingPage.contentText)) {
    const m = pricingPage.contentText.match(/(abonnement|commande[rz]?|acheter|panier|checkout|souscrire|payer|prix|tarifs?)/i);
    return { paid: true, evidenceUrl: pricingPage.url, extract: m ? excerpt(pricingPage.contentText, m.index ?? 0, 80) : pricingPage.title };
  }
  return { paid: false, evidenceUrl: pages[0]?.url ?? '', extract: '' };
}

/* ------------------------------ Pages cookies ------------------------------ */

const COOKIE_PURPOSES: { label: string; re: RegExp }[] = [
  { label: 'fonctionnement / cookies essentiels', re: /(essentiels?|n[ée]cessaires?|fonctionnement|techniques?|strictly necessary|essential)/i },
  { label: 'mesure d’audience / statistiques', re: /(mesure d['’]?audience|analytique|statistiques?|analytics)/i },
  { label: 'publicité / marketing', re: /(publicit|marketing|ciblage|ads?|advertising)/i },
  { label: 'préférences / personnalisation', re: /(pr[ée]f[ée]rences?|personnalis|affichage|langue)/i },
  { label: 'réseaux sociaux / partage', re: /(r[ée]seaux sociaux|social media|partage|social)/i },
  { label: 'sécurité / prévention de la fraude', re: /(s[ée]curit[ée]|fraude|safety|security)/i },
];

function cookiesCorpus(pages: PageDoc[]): { text: string; sources: PageDoc[] } {
  const sources = pages.filter(
    (p) =>
      p.role === 'confidentialite' ||
      /\/(?:cookies?|cookies?-policy|politique-de-cookies|gestion-des-cookies)\/?/i.test(new URL(p.url).pathname) ||
      /\bcookies?\b/i.test(p.text),
  );
  return { text: normalizeWhitespace(sources.map((p) => p.text).join(' ')), sources };
}

function detectCookieBanner(pages: PageDoc[]): { page: PageDoc; extract: string; cmp: boolean } | null {
  const CMP_SRC_RE = /(?:tarteaucitron|axeptio|didomi|cookiebot|cookieconsent|cookie-consent|onetrust|quantcast|usercentrics|klaro|complianz|borlabs|iubenda|osano|consentmanager|cookieyes)/i;
  for (const page of pages) {
    const $ = page.$;
    const cmpScript = $('script[src], iframe[src], link[href]').toArray().find((el) => {
      const src = `${$(el).attr('src') ?? ''} ${$(el).attr('href') ?? ''}`;
      return CMP_SRC_RE.test(src);
    });
    if (cmpScript) {
      const src = `${$(cmpScript).attr('src') ?? ''} ${$(cmpScript).attr('href') ?? ''}`.trim();
      return { page, extract: `Outil de consentement (CMP) détecté : ${truncate(src, 180)}`, cmp: true };
    }
    const candidates = $('[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [id*="cmp" i], [class*="cmp" i], aside, div').toArray();
    for (const el of candidates) {
      if ($(el).closest('nav, footer').length > 0) continue;
      const text = normalizeWhitespace($(el).text());
      if (text.length < 25 || text.length > 900) continue;
      if (!/cookies?/i.test(text)) continue;
      if (!/(accepter|refuser|param[ée]trer|personnaliser|continuer sans accepter|tout accepter|accept|reject|manage)/i.test(text)) continue;
      return { page, extract: truncate(text, 160), cmp: false };
    }
  }
  return null;
}

/* ------------------------------ Identité éditeur --------------------------- */

const EDITOR_STOP_RE =
  /^(?:le|la|les|un|une|des|du|de|ce|cette|notre|votre|mon|ton|son|tous|toutes|mentions?|politique|l[ée]gales?|conditions?|g[ée]n[ée]rales?|confidentialit[ée]|cookies?|contact|accueil|directeur|directrice|responsable|[ée]diteur|editeur|publisher|editor|site|service|produits?|tarifs?|abonnement|clairmark|about|team|help|support|docs|blog|privacy|terms)$/i;

const STATUS_TEXT_RE =
  /\b(?:SASU?|SARL|EURL|SELARL)\b|\bSA\b(?=\s+au\s+capital)|soci[ée]t[ée]\s+anonyme|auto[- ]entrepreneur|entreprise\s+individuelle|particulier|association(?:\s+loi\s+1901)?|\b(?:Inc\.?|LLC|Ltd\.?|Limited(?=\s*(?:[,.;)]|$))|GmbH|AG|B\.?V\.?|Corp\.?|Corporation|PLC|Pte\.?\s+Ltd\.?|B\.?V\.?|S\.?A\.?S?|SRL|SpA|AB|OY|ApS)\b/g;

const EDITOR_NAME_PATTERNS: RegExp[] = [
  /([A-Z][\p{L}\w&'’+-]+(?:\s+[A-Z][\p{L}\w&'’+-]+){0,4})\s*,\s*(?:[ée]dit[ée]e?|exploit[ée]e?|op[ée]r[ée]e?|propos[ée]e?|g[ée]r[ée]e?|bas[ée]e?|situ[ée]e?|immatricul[ée]e?|enregistr[ée]e?)\b/u,
  /(?:[ée]dit[ée]|exploit[ée]|op[ée]r[ée]|propos[ée]|g[ée]r[ée])[^.]{0,50}?\bpar\s+([A-Z][\p{L}\w&'’+-]+(?:\s+[A-Z][\p{L}\w&'’+-]+){0,4})/u,
  /(?:[ÉE]diteur|Editeur|Publisher|Editor)\s*:?\s*([A-Z][\p{L}\w&'’+-]+(?:\s+[A-Z][\p{L}\w&'’+-]+){0,4})/u,
  /\b([A-Z][\p{L}\w&'’+.-]+(?:\s+[A-Z][\p{L}\w&'’+.-]+){0,4})\s+(?:Pte\.?\s+)?(?:SASU?|SARL|EURL|SELARL|SA|Inc\.?|LLC|Ltd\.?|Limited|GmbH|AG|B\.?V\.?|Corp\.?|Corporation|PLC)\b/u,
];

const COPYRIGHT_EDITOR_RE = /©\s*(?:\d{4}(?:\s*[-–]\s*\d{4})?)?\s*([A-Z][\p{L}\w&'’+-]+(?:\s+[A-Z][\p{L}\w&'’+-]+){0,3})/u;

function isProviderContext(text: string, index: number, length: number): boolean {
  const around = text.slice(Math.max(0, index - 320), index + length + 320);
  return /(h[ée]berg|hosting|sous-traitant|prestataire|processor|processors|subprocessor|fournisseur|datacenter|infrastructure|paiement|payment|cdn|third[- ]party|service providers?|vendors?|affiliates?)/i.test(around);
}

function findEditorName(text: string): { name: string; extract: string; index: number } | null {
  for (const re of EDITOR_NAME_PATTERNS) {
    const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
    let m: RegExpExecArray | null;
    while ((m = global.exec(text)) !== null) {
      if (m.index === undefined) continue;
      if (isProviderContext(text, m.index, m[0].length)) {
        global.lastIndex = m.index + 1;
        continue;
      }
      let raw = m[1].trim().replace(/[.,;:]+$/, '').replace(/\s+(?:Pte\.?\s+)?(?:SASU?|SARL|EURL|SELARL|SA|Inc\.?|LLC|Ltd\.?|GmbH|AG|B\.?V\.?|Corp\.?|PLC)\b.*$/i, '').replace(/\s+Pte\.?$/i, '').replace(/[.,;:]+$/, '');
      const NAME_TAIL_STOP_RE = /^(?:tous|toutes|droits|r[ée]serv[ée]s?|all|rights|reserved|mentions?|l[ée]gales?|politique|confidentialit[ée]|conditions?|contact|cookies?)$/i;
      const words = raw.split(/\s+/);
      const cut = words.findIndex((w, i) => i > 0 && NAME_TAIL_STOP_RE.test(w));
      if (cut > 0) raw = words.slice(0, cut).join(' ');
      const firstWord = raw.split(/\s+/)[0] ?? '';
      if (raw.length < 2 || EDITOR_STOP_RE.test(raw) || EDITOR_STOP_RE.test(firstWord)) {
        global.lastIndex = m.index + 1;
        continue;
      }
      return { name: raw, extract: excerpt(text, m.index, 110), index: m.index };
    }
  }
  return null;
}

/* ----------------------------- Avis et plateformes -------------------------- */

const REVIEW_PLATFORMS: { name: string; hostRe: RegExp; contextRe?: RegExp }[] = [
  { name: 'Trustpilot', hostRe: /(?:^|\.)trustpilot\.com$/i },
  { name: 'G2', hostRe: /(?:^|\.)g2\.com$/i },
  { name: 'Capterra', hostRe: /(?:^|\.)capterra\.com$/i },
  { name: 'Product Hunt', hostRe: /(?:^|\.)producthunt\.com$/i },
  {
    name: 'Google Avis',
    hostRe: /(?:^|\.)g\.page$|(?:^|\.)google\.[a-z.]+$/i,
    contextRe: /(avis|reviews?|note|rating|[ée]valu|google)/i,
  },
  { name: 'Reviews.io', hostRe: /(?:^|\.)reviews\.io$/i },
  { name: 'Feefo', hostRe: /(?:^|\.)feefo\.com$/i },
  { name: 'Trusted Shops', hostRe: /(?:^|\.)trustedshops\.[a-z.]+$/i },
  { name: 'Yelp', hostRe: /(?:^|\.)yelp\.[a-z.]+$/i },
  { name: 'App Store', hostRe: /(?:^|\.)apps\.apple\.com$/i },
  { name: 'Google Play', hostRe: /(?:^|\.)play\.google\.com$/i },
];

const EMBED_PLATFORM_LABEL: Record<string, string> = {
  trustpilot: 'Trustpilot',
  g2: 'G2',
  capterra: 'Capterra',
  producthunt: 'Product Hunt',
  twitter: 'X / Twitter',
  youtube: 'YouTube',
  vimeo: 'Vimeo',
};

const RESULT_RE =
  /(\d[\d\s\u00a0\u202f.,]*\s*%|\d[\d\s\u00a0\u202f.,]*\s*(?:€|k€|k\$|\$|£)|\b[×x]\s?\d+(?:[.,]\d+)?\b|\ben\s+\d+\s+(?:jours?|semaines?|mois|points)\b|\+\s?\d+\s*(?:%|points?|heures?|jours?))/i;

/* ------------------------- Pages absentes et sondes ------------------------ */

interface AbsenceAssessment {
  clean404: boolean;
  foundUnread: boolean;
  uncertain: boolean;
  probes: PageProbe[];
  detail: string;
}

function assessAbsence(probes: PageProbe[] | undefined, pathRe: RegExp): AbsenceAssessment {
  const relevant = (probes ?? []).filter((p) => {
    try {
      return pathRe.test(new URL(p.url).pathname);
    } catch {
      return false;
    }
  });
  const clean404 = relevant.length > 0 && relevant.every((p) => p.status === 404 || p.status === 410);
  const foundUnread = relevant.some((p) => typeof p.status === 'number' && p.status >= 200 && p.status < 400);
  const uncertain = relevant.some(
    (p) => p.status === 'erreur' || p.status === 'robots' || (typeof p.status === 'number' && p.status >= 500),
  );
  const detail = relevant.length
    ? relevant
        .slice(0, 6)
        .map((p) => `${new URL(p.url).pathname} → ${p.status === 'erreur' ? 'erreur réseau' : p.status === 'robots' ? 'robots.txt' : `HTTP ${p.status}`}`)
        .join(', ')
    : 'aucune URL probable sondée';
  return { clean404, foundUnread, uncertain: !clean404 && !foundUnread && (uncertain || relevant.length === 0), probes: relevant, detail };
}

function probeEvidence(probes: PageProbe[]): EvidenceDraft[] {
  return probes.slice(0, 3).map((p) => ev(p.url, `Sonde URL probable : ${p.url} → ${p.status === 'erreur' ? 'erreur réseau' : p.status === 'robots' ? 'interdit par robots.txt' : `HTTP ${p.status}`}`, 'url'));
}

function formatDateFr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${d.getUTCFullYear()}`;
}

function webHitEvidence(h: WebSearchHit): EvidenceDraft {
  return ev(
    h.url,
    `Recherche en ligne du ${formatDateFr(h.checkedAt)} : ${h.platformLabel} — « ${truncate(h.title, 90)} » (HTTP ${h.httpStatus === 'erreur' ? 'erreur réseau' : h.httpStatus}, identité : ${h.matchedBy}${h.rating ? `, note ${h.rating}` : ''}${h.reviewCount ? `, ${h.reviewCount} avis` : ''})`,
    'url',
  );
}

/* ----------------------------- Type de site ------------------------------- */

function countMatches(text: string, re: RegExp): number {
  return (text.match(re) ?? []).length;
}

/**
 * Détection déterministe du type de site à partir du contenu réel des pages
 * lues. Sert uniquement à choisir le profil de pondération (SaaS, e-commerce,
 * agence, local, générique) : le type n'ajoute ni ne retire aucun critère.
 */
export function detectSiteType(pages: PageDoc[], anchors: { url: string; external: boolean }[]): SiteType {
  const text = normalizeWhitespace(pages.map((p) => p.contentText).join(' ')).toLowerCase();
  const paths = pages.map((p) => new URL(p.url).pathname.toLowerCase()).join(' ');
  const linkPaths = anchors.map((a) => a.url.toLowerCase()).join(' ');

  let saas = 0;
  saas += countMatches(text, /\b(saas|logiciel|software|plateforme|platform|application web|api|tableau de bord|dashboard|int[ée]grations?|essai gratuit|free trial|per month|\/mois|par mois|s['’]inscrire|sign up|cr[ée]er un compte|workspace|documentation|docs|automati[sz]ation)\b/g);
  saas += countMatches(paths + ' ' + linkPaths, /\/(pricing|tarifs?|docs?|documentation|changelog|integrations?|fonctionnalites?|features?|signup|register|login|app|dashboard)(\/|$)/g) * 2;
  saas += countMatches(text, /\b(g2|product hunt|capterra|trustpilot)\b/g);

  let ecommerce = 0;
  ecommerce += countMatches(text, /\b(panier|add to cart|ajouter au panier|checkout|commander|livraison|exp[ée]dition|boutique|shop now|acheter|collection|retours?|shopify|woocommerce|promo code|code promo)\b/g);
  // Un SaaS affiche aussi plusieurs prix (mensuel, annuel, par siège) : le bonus prix
  // ne compte comme indice e-commerce que si le site parle déjà de panier, boutique ou livraison.
  ecommerce += ecommerce >= 2 && pricesIn(text).filter((p) => /(€|\$|£)/.test(p.currency)).length >= 2 ? 2 : 0;
  ecommerce += countMatches(paths + ' ' + linkPaths, /\/(shop|boutique|collections?|panier|cart|checkout)(\/|$)/g) * 3;

  let agence = 0;
  agence += countMatches(text, /\b(agence|nos r[ée]alisations|r[ée]alisations|portfolio|nos services|nos expertises|devis gratuit|demander un devis|studio|freelance|accompagnement|nos projets|nos clients|case studies)\b/g);
  agence += countMatches(paths + ' ' + linkPaths, /\/(realisations|portfolio|services|projets|projets?|references|agence)(\/|$)/g) * 2;

  let local = 0;
  local += countMatches(text, /\b(horaires|opening hours|ouvert du|ouvert le|restaurant|salon|coiffeur|boulangerie|pharmacie|itin[ée]raire|plan d['’]acc[èe]s|nous trouver|comment venir|r[ée]server une table|menu du jour|sur place|à emporter|local business)\b/g);
  local += /\b\d{1,4}\s+(?:rue|avenue|boulevard|place|chemin|route|street|road|avenue)\b/i.test(text) ? 2 : 0;
  local +=/\b0\d(?:[\s.-]?\d{2}){4}\b|\+33\s?\d/.test(text) ? 2 : 0;
  local += countMatches(paths + ' ' + linkPaths, /\/(contact|acces|horaires|reservation|menu)(\/|$)/g);

  const scores: [SiteType, number][] = [
    ['saas', saas],
    ['ecommerce', ecommerce],
    ['agence', agence],
    ['local', local],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  const [best, bestScore] = scores[0];
  const [, secondScore] = scores[1];
  // Seuil : un site sans indice net reste générique (poids de base).
  if (bestScore >= 6 && bestScore >= secondScore + 2) return best;
  return 'generic';
}

/* --------------------------------- Règles --------------------------------- */

export function evaluateRulesV4(ctx: RuleContext): CriterionResult[] {
  const { home, pages, signals, anchors, render: R } = ctx;
  const homeUrl = home.url;
  const allText = normalizeWhitespace(pages.map((p) => p.text).join(' '));
  const homeSignals = signals.filter((s) => s.page.role === 'accueil' || s.page.url === homeUrl);
  const homeSig = homeSignals.find((s) => s.page.render?.device === 'desktop') ?? homeSignals[0] ?? signals[0];
  const allTestimonials = dedupeTestimonials(signals.flatMap((s) => s.testimonials));
  const allVisibleTests = allTestimonials.filter((t) => !t.hidden && t.quote.trim().length >= 15);
  const visibleTests = allVisibleTests.filter((t) => !t.isExample);
  const allRatings = dedupeRatings(signals.flatMap((s) => s.ratings));
  const allEmbeds = signals.flatMap((s) => s.embeds);
  const caseBlocks = caseStudyBlocks(ctx);
  const results: CriterionResult[] = [];
  const push = (
    id: string,
    earned: number,
    note: string,
    evidence: EvidenceDraft[],
    fallbackUrl = homeUrl,
    opts?: MakeOptions,
  ) => results.push(makeV4(ctx, id, earned, note, evidence, fallbackUrl, opts));

  const legalPages = pages.filter((p) => ['mentions-legales', 'presse', 'cgv', 'confidentialite'].includes(p.role));
  const isLegalPath = (u: string) => /(mentions?[-_]?(?:legales?|légales?)|impressum|imprint|legal[-_]?notice)/i.test(new URL(u).pathname);
  const orderedLegalPages = [...legalPages.filter((p) => p.role === 'mentions-legales' || isLegalPath(p.url)), ...legalPages.filter((p) => !(p.role === 'mentions-legales' || isLegalPath(p.url)))];
  const footerText = normalizeWhitespace(home.$('footer').text());
  const identitySources: { url: string; text: string; footer?: boolean }[] = [
    ...orderedLegalPages.map((p) => ({ url: p.url, text: normalizeWhitespace(p.text) })),
    ...(footerText ? [{ url: homeUrl, text: footerText, footer: true }] : []),
  ];

  const web = ctx.web;
  const webSearchFailed = Boolean(web) && web!.hits.length === 0 && (web!.searchErrors.length > 0 || web!.summary.includes('non mesurée'));
  // Hors ligne (tests sans réseau) : pas de recherche, on juge sur ce que le site montre ;
  // si la recherche a été tentée mais a échoué, le critère est « non mesuré » (sort du dénominateur).
  const webUnavailable = webSearchFailed;
  const webAbsentPhrase = web && web.absent && web.searchErrors.length === 0 ? `Aucune trace publique trouvée le ${formatDateFr(web.searchedAt)}` : null;
  const webReviewPlatforms = new Set(['trustpilot', 'g2', 'capterra', 'producthunt', 'google']);
  const webReviewHits = web?.hits.filter((h) => webReviewPlatforms.has(h.platform)) ?? [];
  const webOtherHits = web?.hits.filter((h) => !webReviewPlatforms.has(h.platform)) ?? [];

  const reviewPlatformHits: { name: string; url: string; pageUrl: string; source: 'lien' | 'widget' }[] = [];
  for (const a of anchors) {
    if (!a.external) continue;
    let host: string;
    try {
      host = new URL(a.url).hostname.toLowerCase();
    } catch {
      continue;
    }
    for (const p of REVIEW_PLATFORMS) {
      if (!p.hostRe.test(host)) continue;
      if (p.contextRe && !p.contextRe.test(`${a.text} ${a.context} ${a.pathname}`)) continue;
      if (p.name === 'Google Avis') {
        const u = new URL(a.url);
        if (!/(\/maps|\/search|\/reviews|g\.page)/i.test(`${u.hostname}${u.pathname}`)) continue;
        if (!/(avis|reviews?|note|rating|[ée]valu)/i.test(`${a.text} ${a.context}`)) continue;
      }
      if (!reviewPlatformHits.some((h) => h.name === p.name)) {
        reviewPlatformHits.push({ name: p.name, url: a.url, pageUrl: a.pageUrl, source: 'lien' });
      }
      break;
    }
  }
  for (const e of allEmbeds) {
    const label = EMBED_PLATFORM_LABEL[e.platform] ?? e.platform;
    if (!['Trustpilot', 'G2', 'Capterra', 'Product Hunt'].includes(label)) continue;
    if (!reviewPlatformHits.some((h) => h.name === label)) {
      reviewPlatformHits.push({ name: label, url: e.src, pageUrl: e.pageUrl, source: 'widget' });
    }
  }
  if (!reviewPlatformHits.some((h) => h.name === 'Google Avis')) {
    for (const page of pages) {
      let hit: { src: string } | null = null;
      page.$('iframe[src], script[src]').each((_, el) => {
        if (hit) return;
        const src = page.$(el).attr('src') ?? '';
        if (/(?:elfsight|trustindex|google[-_]?reviews?|reviews?-widget).*google|google.*(?:reviews?|rating)|elfsight\.com\/widget\/\d+|trustindex\.io/i.test(src)) hit = { src };
      });
      if (hit) {
        reviewPlatformHits.push({ name: 'Google Avis', url: (hit as { src: string }).src, pageUrl: page.url, source: 'widget' });
        break;
      }
    }
  }
  const activeReviewPlatforms = reviewPlatformHits;
  const reviewWidgets = allEmbeds.filter((e) => ['trustpilot', 'g2', 'capterra', 'producthunt', 'twitter'].includes(e.platform));
  const widgetOnly = visibleTests.length === 0 && reviewWidgets.length > 0;
  const hasVerifiedThirdPartyReviews = activeReviewPlatforms.length > 0 || webReviewHits.length > 0;

  /* ========================= Promesse et offre (18) ========================= */

  // CL1 — promesse claire (7)
  {
    const h1 = normalizeWhitespace(home.$('h1').first().text());
    const homeText = normalizeWhitespace(home.contentText);
    const desc = home.description || homeText.slice(0, 260);
    const offerWords = /(essai|essayer|gratuit|abonnement|commande[rz]?|acheter|achat|prix|tarif|à partir de|dès|par mois|\/mois|€|\$|£|démo|réserver|s['’]inscrire|inscription|plateforme|logiciel|outil|solution|service|produit|accompagnement|formation|agence|livraison|prestation|SaaS|CRM|ERP|audit|app|application|témoignages?|reviews?|videos?|marketing|ventes|sales)/i;
    const ctaRegex = /(essayer|essai gratuit|démarrer|commencer|réserver|demander une démo|réserver une démo|book a demo|get started|start (for )?free|try (it )?free|sign up|s['’]inscrire|inscription|créer (mon|un) compte|parler à un expert|planifier un appel|voir la démo|acheter|commander|contactez-nous|contact us)/i;
    const hasCta = Boolean(homeSig?.ctas?.length) || ctaRegex.test(homeText);
    const comingSoon = /(bient[ôo]t|coming soon|en construction|under construction|site en maintenance|page en maintenance|en pr[ée]paration)/i.test(`${h1} ${desc}`) || /\.\.\.$/.test(h1.trim());
    const h1Clear = !comingSoon && h1.length >= 6 && (h1.split(/\s+/).length >= 2 || h1.length >= 12);
    const descClear = !comingSoon && (desc.length >= 30 || offerWords.test(homeText));
    let earned = 0;
    let note: string;
    if (h1Clear && descClear && hasCta) {
      earned = 7;
      note = `Promesse lisible (${h1 ? `« ${truncate(h1, 90)} »` : 'titre présent'}), offre décrite et appel à l’action visible.`;
    } else if (h1Clear && descClear) {
      earned = 5;
      note = `Promesse et description lisibles (${h1 ? `« ${truncate(h1, 90)} »` : 'titre présent'}), mais aucun appel à l’action principal net n’a été détecté.`;
    } else if (h1Clear) {
      earned = 3;
      note = `Titre principal présent (${h1 ? `« ${truncate(h1, 90)} »` : ''}), mais la description de l’offre reste vague ou absente.`;
    } else if (homeText.length >= 200) {
      earned = 1;
      note = 'La page d’accueil contient du texte, mais aucun titre principal clair ne dit ce que le site fait.';
    } else {
      note = 'Aucune promesse lisible sur la page d’accueil rendue (titre et description absents ou vides).';
    }
    const evidence: EvidenceDraft[] = [];
    if (h1) evidence.push(ev(homeUrl, `Titre d’accueil : « ${truncate(h1, 140)} »`));
    if (desc) evidence.push(ev(homeUrl, `Description : « ${truncate(desc, 160)} »`));
    const ctaText = homeSig?.ctas?.[0] ?? homeText.match(ctaRegex)?.[0];
    if (ctaText) evidence.push(ev(homeUrl, `Appel à l’action : « ${truncate(ctaText, 80)} »`));
    push('cl.promesse', earned, note, evidence ?? []);
  }

  // CL2 — offre et tarifs lisibles (6)
  clTarifs: {
    const pricingPage =
      pageWithRole(ctx, 'tarifs') ??
      pages.find((p) => /\/(?:tarifs?|pricing|prix|plans?|abonnements?|shop|boutique)\/?/i.test(new URL(p.url).pathname));
    const offerLink = validLink(ctx, /\/(?:tarifs?|pricing|prix|plans?|abonnements?|produits?|services?|offres?|shop|boutique|fonctionnalites?|features?)\/?/i);
    const pricingPrices = pricingPage ? pricesIn(pricingPage.contentText) : [];
    const homePrices = pricesIn(home.contentText);
    const pricingSignals = pricingPage ? /(plan|plans|mois|month|an|year|gratuit|free|abonnement|subscription|entreprise|enterprise|starter|pro|premium|basic|team|équipe)/i.test(pricingPage.contentText) : false;
    const evidence: EvidenceDraft[] = [];
    if (pricingPage) {
      evidence.push(
        ev(
          pricingPage.url,
          pricingPrices.length
            ? `Page tarifs : ${pricingPrices.slice(0, 4).map((p) => `${p.value} ${p.currency}`).join(', ')} — « ${pricingPrices[0].extract} »`
            : `Page tarifs accessible : ${pricingPage.title || pricingPage.url}`,
          'url',
        ),
      );
    } else if (offerLink) {
      evidence.push(ev(offerLink.url, `Lien vers l’offre : ${offerLink.url}`, 'url'));
    }
    if (homePrices.length > 0 && !pricingPage) evidence.push(ev(homeUrl, `Prix sur l’accueil : ${homePrices.slice(0, 3).map((p) => `${p.value} ${p.currency}`).join(', ')} — « ${homePrices[0].extract} »`));
    let earned = 0;
    let note: string;
    if (pricingPage && pricingPrices.length > 0) {
      earned = 6;
      note = `Page tarifs lisible avec des prix réels (${pricingPrices.slice(0, 4).map((p) => `${p.value} ${p.currency}`).join(', ')}).`;
    } else if (pricingPage && pricingSignals) {
      earned = 4;
      note = 'Page tarifs accessible avec des plans décrits, mais aucun montant chiffré n’a été détecté.';
    } else if (pricingPage) {
      earned = 3;
      note = 'Page tarifs accessible, mais ni prix chiffré ni plan clairement décrit.';
    } else if (offerLink) {
      earned = 2;
      note = 'Un lien valide vers une page d’offre ou de tarifs existe, mais la page n’a pas pu être lue (limite de pages).';
    } else if (homePrices.length > 0) {
      earned = 3;
      note = 'Prix affichés sur l’accueil, mais aucune page tarifs accessible n’a été détectée.';
    } else {
      const pricingPageRole = pages.some((p) => p.role === 'tarifs' || /(pricing|tarif|prix|plans?)/i.test(p.contentText)) && /(prix|pricing|tarifs?|plans?)/i.test(allText);
      const absence = assessAbsence(ctx.probes, /(?:tarifs?|pricing|prix|plans?|abonnements?|offres?|produits?|services?|shop|boutique)(?:\/|$)/i);
      evidence.push(...probeEvidence(absence.probes));
      if (absence.clean404) {
        note = `Aucune page tarifs ou offre accessible : URLs probables testées en 404 constaté (${absence.detail}).`;
      } else if (absence.foundUnread || pricingPageRole) {
        note = `Non mesuré : une page tarifs/produit semble exister (${absence.detail}) mais elle n’a pas pu être lue.`;
        push('cl.tarifs', 0, note, evidence, homeUrl, { state: 'non_verifiable' });
        break clTarifs;
      } else {
        note = `Aucune page tarifs ou offre lisible et vérification par URL probable incomplète (${absence.detail}).`;
      }
    }
    push('cl.tarifs', earned, note, evidence);
  }

  // CL3 — essai, démo ou engagement clair (5)
  {
    const TRIAL_RE =
      /(essai (?:gratuit|libre|sans engagement)|try (?:it )?for free|start (?:your )?free trial|free trial|free forever|plan gratuit|offre gratuite|free plan|r[ée]server une d[ée]mo|demander une d[ée]mo|book a demo|request a demo|schedule a demo|voir la d[ée]mo|watch (?:the )?demo|d[ée]mo gratuite|sans carte bancaire|no credit card|sans engagement|no commitment|annul(?:er|ez)[^.]{0,20}à tout moment|cancel (?:anytime|at any time)|r[ée]sili(?:er|able|ez)[^.]{0,20}(?:à tout moment|sans frais|quand vous voulez)|rembours(?:ement|é|ée)[^.]{0,40}\d+\s*(?:jours?|days?)|money[- ]back guarantee|devis gratuit|consultation gratuite|commencer gratuitement|get started (?:for )?free)/i;
    let hit: { page: PageDoc; extract: string } | null = null;
    for (const page of pages) {
      const m = TRIAL_RE.exec(page.text);
      if (m && m.index !== undefined) {
        hit = { page, extract: excerpt(page.text, m.index, 150) };
        break;
      }
    }
    if (!hit) {
      const ctaHit = homeSig?.ctas?.find((c) => /(essayer|essai|démarrer|commencer|démo|réserver|s['’]inscrire|get started|start|try|book|sign up)/i.test(c));
      if (ctaHit) hit = { page: home, extract: `Appel à l’action : « ${ctaHit} »` };
    }
    if (hit) {
      push('cl.essai-engagement', 5, 'Moyen simple de commencer ou engagement clair affiché (essai, démo, sans engagement, remboursement).', [
        ev(hit.page.url, `« ${hit.extract} »`),
      ]);
    } else {
      const homeCta = /(essayer|essai|démarrer|commencer|réserver|démo|s['’]inscrire|inscription|créer un compte|get started|try|book|sign up|contact)/i.test(home.contentText);
      push(
        'cl.essai-engagement',
        homeCta ? 2 : 0,
        homeCta
          ? 'Un appel à l’action existe sur l’accueil, mais aucune offre d’essai, de démo ou de condition (sans engagement, remboursement) n’est explicitement affichée.'
          : 'Aucune offre d’essai, de démo, de contact ni condition d’engagement explicite détectée sur les pages analysées.',
        [],
      );
    }
  }

  /* =========================== Preuve sociale (26) ========================== */

  // PS1 — avis tiers vérifiables (8)
  {
    const platformEvidence: EvidenceDraft[] = activeReviewPlatforms.slice(0, 3).map((h) =>
      h.source === 'lien'
        ? ev(h.pageUrl, `Lien vers une plateforme d’avis tierce : ${h.name} — ${h.url}`, 'url')
        : ev(h.pageUrl, `Widget d’avis ${h.name} détecté : ${h.url}`, 'url'),
    );
    const webReviewEvidence = webReviewHits.slice(0, 3).map(webHitEvidence);
    const webAbsentNote = webAbsentPhrase
      ? ` ${webAbsentPhrase} après ${web!.queries.length} recherches (${web!.queries.slice(0, 4).map((q) => `« ${q} »`).join(', ')}${web!.queries.length > 4 ? '…' : ''}).`
      : '';
    if (activeReviewPlatforms.length > 0) {
      const names = activeReviewPlatforms.map((h) => h.name).join(', ');
      push(
        'ps.avis-tierce',
        8,
        `Plateforme(s) d’avis tierce(s) reliée(s) au site : ${names}.${webReviewHits.length ? ` Profil(s) également vérifié(s) en ligne le ${formatDateFr(web!.searchedAt)}.` : ''}`,
        [...platformEvidence, ...webReviewEvidence],
      );
    } else if (webReviewHits.length > 0) {
      const labels = Array.from(new Set(webReviewHits.map((h) => `${h.platformLabel} (${h.url})`))).slice(0, 3).join(', ');
      push(
        'ps.avis-tierce',
        7,
        `Aucun lien vers une plateforme d’avis sur les pages lues, mais un profil tiers a été trouvé et vérifié par la recherche en ligne le ${formatDateFr(web!.searchedAt)} : ${labels}.`,
        [...webReviewEvidence, ev(homeUrl, `Recherche en ligne du ${formatDateFr(web!.searchedAt)} : ${web!.summary}`, 'url')],
      );
    } else if (widgetOnly) {
      push(
        'ps.avis-tierce',
        3,
        `Contenu tiers embarqué (${Array.from(new Set(reviewWidgets.map((e) => EMBED_PLATFORM_LABEL[e.platform] ?? e.platform))).join(', ')}), mais aucune plateforme d’avis vérifiable identifiée en ligne.${webAbsentNote}`,
        reviewWidgets.slice(0, 3).map((e) => ev(e.pageUrl, `Contenu tiers embarqué ${e.platform} : ${e.src}`, 'url')),
      );
    } else if (webUnavailable) {
      push(
        'ps.avis-tierce',
        0,
        `Non mesuré : aucune plateforme d’avis tierce reliée au site et recherche en ligne non concluante${web ? ` (${web.searchErrors[0]})` : ' (hors ligne)'}.`,
        [],
        homeUrl,
        { state: 'non_verifiable' },
      );
    } else {
      push('ps.avis-tierce', 0, `Aucune plateforme d’avis tierce (Trustpilot, G2, Product Hunt, Google, Capterra, widget) détectée.${webAbsentNote}`, []);
    }
  }

  // PS2 — note moyenne et volume d'avis (6)
  psNote: {
    const numeric = allRatings.filter((r) => /\b(\d[.,]\d)\s*\/\s*(5|10)\b|(?:sur|out of)\s*(?:5|10)\b/i.test(r.text) && /\d[.,]\d/.test(r.text));
    const ratingText = (t: string): { value: number; outOf: number } | null => {
      const m = t.match(/(\d[.,]\d)\s*\/\s*(5|10)/) ?? t.match(/(?:sur|out of)\s*(5|10)[^\d]{0,20}(\d[.,]\d)/);
      if (!m) return null;
      const a = m[1];
      const b = m[2];
      const value = Number((/\d[.,]\d/.test(a) ? a : b).replace(',', '.'));
      const outOf = Number((/\d[.,]\d/.test(a) ? b : a) || 5);
      return Number.isFinite(value) && Number.isFinite(outOf) ? { value, outOf } : null;
    };
    const countRe = /(\d[\d\s\u00a0.,]*\d|\d)\s*(?:\+)?\s*(?:avis|reviews?|[ée]valuations?|ratings?|notes?)\b/i;
    const pageCount = (() => {
      for (const page of pages) {
        const m = countRe.exec(page.contentText);
        if (m && m.index !== undefined) {
          const raw = m[1].replace(/[\s\u00a0]/g, '');
          const n = Number(raw.replace(/[.,]/g, '').length > 4 ? raw.replace(/[.,]/g, '') : raw.replace(',', '.'));
          if (Number.isFinite(n) && n >= 1) return { value: n, page, extract: excerpt(page.contentText, m.index, 100) };
        }
      }
      return null;
    })();
    const webRated = webReviewHits.filter((h) => Boolean(h.rating));
    const webWithCount = webReviewHits.find((h) => Boolean(h.rating) && (h.reviewCount ?? 0) > 0) ?? webRated.find((h) => (h.reviewCount ?? 0) > 0);
    const webCountOnly = webReviewHits.find((h) => (h.reviewCount ?? 0) > 0);
    const evidence: EvidenceDraft[] = [];
    let earned = 0;
    let note: string;
    if (numeric.length > 0) {
      const parsed = ratingText(numeric[0].text);
      const ratingStr = parsed ? `${parsed.value}${parsed.outOf === 10 ? '/10' : '/5'}` : truncate(numeric[0].text, 40);
      evidence.push(withShot(ctx, [ev(numeric[0].pageUrl, `Note affichée : ${numeric[0].text}`)], 'note', { sourceUrl: numeric[0].pageUrl, device: numeric[0].device })[0]);
      if (pageCount) {
        earned = 6;
        note = `Note moyenne affichée (${ratingStr}) avec volume d’avis (${Math.round(pageCount.value)}).`;
        evidence.push(ev(pageCount.page.url, `Volume affiché : « ${pageCount.extract} »`));
      } else {
        earned = webWithCount ? 6 : 4;
        note = `Note moyenne affichée (${ratingStr}), sans volume d’avis chiffré sur le site${webWithCount ? ` ; volume trouvé sur un profil tiers vérifié (${webWithCount.platformLabel}, ${webWithCount.reviewCount} avis).` : '.'}`;
      }
    } else if (webRated.length > 0) {
      const h = webWithCount ?? webRated[0];
      earned = h.reviewCount ? 6 : 5;
      note = `Note moyenne relevée sur un profil tiers vérifié le ${formatDateFr(web!.searchedAt)} : ${h.rating} sur ${h.platformLabel}${h.reviewCount ? ` (${h.reviewCount} avis)` : ' (volume non lisible)'}.`;
      evidence.push(...(webWithCount ? [webHitEvidence(webWithCount)] : webRated.slice(0, 2).map(webHitEvidence)));
    } else if (webCountOnly && webCountOnly.reviewCount) {
      earned = 2;
      note = `Volume d’avis trouvé sur un profil tiers vérifié (${webCountOnly.platformLabel} : ${webCountOnly.reviewCount} avis), sans note moyenne chiffrée lisible.`;
      evidence.push(webHitEvidence(webCountOnly));
    } else if (numeric.length === 0 && pageCount) {
      earned = 2;
      note = `Nombre d’avis affiché (${Math.round(pageCount.value)}) mais aucune note moyenne chiffrée (x/5 ou x/10).`;
      evidence.push(ev(pageCount.page.url, `« ${pageCount.extract} »`));
    } else if (webUnavailable) {
      push('ps.note-volume', 0, 'Non mesuré : aucune note ni volume d’avis affiché sur le site et recherche en ligne non concluante.', [], homeUrl, { state: 'non_verifiable' });
      break psNote;
    } else {
      note = 'Aucune note moyenne chiffrée (x/5 ou x/10) ni nombre d’avis affiché sur le site, et aucun profil tiers noté trouvé en ligne.';
    }
    push('ps.note-volume', earned, note, evidence);
  }

  // PS3 — témoignages clients attribués (7)
  {
    const named = visibleTests.filter((t) => Boolean(t.author));
    const n = named.length;
    const total = visibleTests.length;
    const evidence = named.slice(0, 3).map((t) => testimonialEv(ctx, t));
    if (n >= 3) {
      push('ps.temoignages', 7, `${n} témoignage${n > 1 ? 's' : ''} nominatif${n > 1 ? 's' : ''} détecté${n > 1 ? 's' : ''} sur ${total} témoignage${total > 1 ? 's' : ''} écrit${total > 1 ? 's' : ''}.`, evidence);
    } else if (n === 2) {
      push('ps.temoignages', 6, `2 témoignages nominatifs détectés sur ${total} : la preuve est là, un troisième la rendrait plus solide.`, evidence);
    } else if (n === 1) {
      push('ps.temoignages', 5, `1 témoignage nominatif détecté sur ${total}.`, evidence);
    } else if (total >= 2) {
      push('ps.temoignages', 4, `${total} témoignages écrits détectés, mais aucun n’est attribué à une personne nommée.`, visibleTests.slice(0, 2).map((t) => testimonialEv(ctx, t)));
    } else if (total === 1) {
      push('ps.temoignages', 3, 'Un témoignage écrit anonyme détecté ; aucun témoignage nominatif.', visibleTests.slice(0, 1).map((t) => testimonialEv(ctx, t)));
    } else if (hasVerifiedThirdPartyReviews) {
      const hit = webReviewHits[0];
      push(
        'ps.temoignages',
        4,
        `Aucun témoignage écrit lisible sur les pages analysées, mais des avis clients vérifiables existent sur une plateforme tierce${hit ? ` (${hit.platformLabel})` : ` (${activeReviewPlatforms.map((h) => h.name).join(', ')})`} : la preuve existe ailleurs.`,
        [...webReviewHits.slice(0, 2).map(webHitEvidence), ...activeReviewPlatforms.slice(0, 2).map((h) => ev(h.pageUrl, `Plateforme tierce : ${h.name} — ${h.url}`, 'url'))],
      );
    } else if (widgetOnly) {
      push('ps.temoignages', 3, 'Aucun témoignage lisible dans le HTML rendu, mais un widget d’avis tiers est présent ; ses citations ne sont pas comptées sans lecture.', [
        ev(reviewWidgets[0].pageUrl, `Widget d’avis : ${reviewWidgets[0].platform} — ${reviewWidgets[0].src}`, 'url'),
      ]);
    } else {
      push('ps.temoignages', 0, 'Aucun témoignage écrit détecté sur les pages analysées, ni avis vérifiable sur une plateforme tierce.', []);
    }
  }

  // PS4 — résultats chiffrés et logos (5)
  {
    const resultTests = visibleTests.filter((t) => RESULT_RE.test(t.quote));
    const seenQuotes = new Set<string>();
    const resultEvidence: EvidenceDraft[] = [];
    for (const b of caseBlocks) {
      if (resultEvidence.length >= 3) break;
      seenQuotes.add(b.extract.slice(0, 60));
      resultEvidence.push(withShot(ctx, [ev(b.pageUrl, `Étude de cas chiffrée : « ${truncate(b.extract, 180)} »`)], 'etudes', { sourceUrl: b.pageUrl, device: b.device })[0]);
    }
    for (const t of resultTests) {
      if (resultEvidence.length >= 3) break;
      if (seenQuotes.has(t.quote.slice(0, 60))) continue;
      resultEvidence.push(testimonialEv(ctx, t, 'Résultat chiffré : '));
    }
    const resultsCount = caseBlocks.length + resultTests.filter((t) => !caseBlocks.some((b) => b.extract.includes(t.quote.slice(0, 40)))).length;
    const logos = (() => {
      const seen = new Set<string>();
      const out: { name: string; pageUrl: string }[] = [];
      for (const s of signals) {
        for (const l of s.logos) {
          const key = l.name.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ name: l.name, pageUrl: l.pageUrl });
        }
      }
      return out;
    })();
    const visual = signals.flatMap((s) => s.visualProofs);
    const proofVideos = signals.flatMap((s) => s.videos).filter((v) => v.inProof);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (resultsCount >= 2) {
      earned = 5;
      note = `${resultsCount} preuves de résultat chiffré attribuées à des clients détectées (${caseBlocks.length} étude(s) de cas, ${resultTests.length} citation(s) chiffrée(s)).`;
      evidence.push(...resultEvidence);
    } else if (resultsCount === 1) {
      earned = 4;
      note = 'Une preuve de résultat chiffré attribuée à un client détectée ; une seconde rendrait la preuve plus solide.';
      evidence.push(...resultEvidence);
    } else if (logos.length >= 3) {
      earned = 3;
      note = `${logos.length} logos clients distincts affichés, mais aucun résultat chiffré attribué à un client.`;
      evidence.push(ev(logos[0].pageUrl, `Section logos : ${logos.slice(0, 6).map((l) => l.name).join(', ')}`, 'url'));
    } else if (logos.length >= 2) {
      earned = 2;
      note = `${logos.length} logos clients affichés, sans résultat chiffré attribué.`;
      evidence.push(ev(logos[0].pageUrl, `Logos : ${logos.map((l) => l.name).join(', ')}`, 'url'));
    } else if (visual.length > 0 || proofVideos.length > 0) {
      earned = 1;
      note = 'Preuve visuelle ou vidéo présente, mais ni logo client ni résultat chiffré détecté.';
      if (visual[0]) evidence.push(ev(visual[0].pageUrl, `Preuve visuelle : ${visual[0].label} (${visual[0].context})`, 'url'));
    } else {
      note = 'Aucune étude de cas chiffrée, citation avec résultat mesuré ni logos clients détectés.';
    }
    push('ps.resultats-logos', earned, note, evidence);
  }

  /* ====================== Crédibilité de l’éditeur (14) ===================== */

  // ED1 — identité de l'éditeur (5)
  {
    let nameHit: { name: string; extract: string; url: string } | null = null;
    let statusHit: { match: string; extract: string; url: string } | null = null;
    for (const src of identitySources) {
      if (!nameHit) {
        const found = findEditorName(src.text);
        if (found) nameHit = { name: found.name, extract: found.extract, url: src.url };
        else if (src.footer) {
          const cm = COPYRIGHT_EDITOR_RE.exec(src.text);
          if (cm && cm[1] && cm[1].trim().length >= 2 && !EDITOR_STOP_RE.test(cm[1].trim())) {
            nameHit = { name: cm[1].trim(), extract: excerpt(src.text, cm.index, 110), url: src.url };
          }
        }
      }
      if (!statusHit) {
        STATUS_TEXT_RE.lastIndex = 0;
        const m = STATUS_TEXT_RE.exec(src.text);
        if (m && m.index !== undefined) {
          statusHit = { match: normalizeWhitespace(m[0]), extract: excerpt(src.text, m.index, 110), url: src.url };
        }
      }
      if (nameHit && statusHit) break;
    }
    const legalPage = pages.find((p) => p.role === 'mentions-legales' || isLegalPath(p.url));
    const aboutPage = pages.find((p) => p.role === 'presse' || /\/(?:a-propos|about|qui-sommes-nous|about-us|company|equipe|team)\/?/i.test(new URL(p.url).pathname));
    const aboutHasTeam = aboutPage ? /\b(founder|co-founder|fondateur|fondatrice|fond[ée] en|founded in|our team|notre [ée]quipe|headquartered|based in|bas[ée]e? [àa]|si[è]ge)\b/i.test(aboutPage.text) : false;
    const legalLink = validLink(ctx, /(mentions?[-_]?(?:legales?|légales?)|impressum|imprint|legal[-_]?notice|about|a[-_]?propos)/i);
    const evidence: EvidenceDraft[] = [];
    if (nameHit) evidence.push(ev(nameHit.url, `Nom de l’éditeur : ${nameHit.name} — « ${nameHit.extract} »`));
    if (statusHit) evidence.push(ev(statusHit.url, `Statut de l’éditeur : ${statusHit.match} — « ${statusHit.extract} »`));
    let earned = 0;
    let note: string;
    if (nameHit && statusHit) {
      earned = 5;
      note = `Nom de l’éditeur « ${nameHit.name} » et statut « ${statusHit.match} » identifiés.`;
    } else if (nameHit) {
      earned = 3;
      note = `Nom de l’éditeur « ${nameHit.name} » trouvé, mais aucune forme juridique ou statut n’est indiqué.`;
    } else if (statusHit) {
      earned = 2;
      note = `Statut « ${statusHit.match} » trouvé, mais le nom de l’éditeur n’est pas identifié de façon lisible.`;
    } else if (aboutPage && aboutHasTeam) {
      earned = 2;
      note = 'Une page « À propos » présente l’équipe ou l’entreprise, mais ni nom légal ni statut de l’éditeur ne sont lisibles.';
      evidence.push(ev(aboutPage.url, `Page « À propos » : ${aboutPage.title || aboutPage.url}`, 'url'));
    } else if (legalPage || legalLink) {
      earned = 1;
      note = 'Une page légale existe, mais ni nom ni statut de l’éditeur n’ont été détectés.';
      if (legalPage) evidence.push(ev(legalPage.url, `Page légale sans nom ni statut détectés : ${legalPage.title || legalPage.url}`, 'url'));
      else if (legalLink) evidence.push(ev(legalLink.url, `Lien légal valide : ${legalLink.url}`, 'url'));
    } else {
      note = 'Ni nom ni statut de l’éditeur détectés dans les pages légales, « À propos » ou le pied de page.';
    }
    push('ed.identite', earned, note, evidence);
  }

  // ED2 — contact ou support réel (4)
  {
    let emailHit: { email: string; url: string; extract: string } | null = null;
    for (const page of pages) {
      VISIBLE_EMAIL_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = VISIBLE_EMAIL_RE.exec(page.text)) !== null) {
        const email = m[0];
        if (/^(?:no-?reply|do-?not-?reply)@/i.test(email)) continue;
        if (/(?:example|exemple|sentry|wixpress|@\d+x)\./i.test(email)) continue;
        emailHit = { email, url: page.url, extract: excerpt(page.text, m.index, 100) };
        break;
      }
      if (emailHit) break;
    }
    if (!emailHit) {
      for (const page of pages) {
        const mailto = page.$('a[href^="mailto:"]').first().attr('href');
        if (mailto) {
          const raw = decodeURIComponent(mailto.replace(/^mailto:/i, '').split('?')[0] ?? '');
          if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(raw)) {
            emailHit = { email: raw, url: page.url, extract: `Lien e-mail affiché : ${mailto}` };
            break;
          }
        }
      }
    }
    let formHit: { page: PageDoc; fields: string[] } | null = null;
    for (const page of pages) {
      const forms = page.$('form');
      for (let i = 0; i < forms.length; i += 1) {
        const form = forms.eq(i);
        const fields = form
          .find('input[type="email"], input[name*="email" i], input[placeholder*="email" i], input[name*="mail" i], input[placeholder*="mail" i], textarea')
          .toArray()
          .map((el) => page.$(el).attr('name') || page.$(el).attr('type') || page.$(el).attr('placeholder') || 'champ');
        if (fields.length > 0) {
          formHit = { page, fields: Array.from(new Set(fields)) };
          break;
        }
      }
      if (formHit) break;
    }
    const helpLink = validLink(ctx, /(support|help|aide|docs?|documentation|centre-d-aide|help-center|faq|knowledge|community|status)/i) ??
      pages.find((p) => /(support|help|aide|docs?|documentation|faq)/i.test(new URL(p.url).pathname));
    const contactPage = pageWithRole(ctx, 'contact');
    const contactLink = validLink(ctx, /(contact|nous[-_]?contacter)/i);
    if (emailHit) {
      push('ed.contact', 4, `Adresse e-mail de contact affichée : ${emailHit.email}.`, [ev(emailHit.url, `E-mail : ${emailHit.email} — « ${emailHit.extract} »`)]);
    } else if (formHit) {
      push('ed.contact', 3, `Formulaire de contact avec champ e-mail ou message détecté (champs : ${formHit.fields.slice(0, 4).join(', ')}), aucun e-mail affiché.`, [
        ev(formHit.page.url, `Formulaire de contact : ${formHit.page.title || formHit.page.url}`, 'url'),
      ]);
    } else if (helpLink) {
      push('ed.contact', 2, 'Aucun e-mail ni formulaire direct, mais un centre d’aide, une documentation ou un support accessible permet de joindre l’éditeur.', [
        ev(helpLink.url, `Support ou aide accessible : ${helpLink.url}`, 'url'),
      ]);
    } else if (contactPage || contactLink) {
      const target = contactPage ?? contactLink!;
      push('ed.contact', 1, 'Une page ou un lien de contact existe, mais sans e-mail affiché ni formulaire avec champ e-mail ou message.', [
        ev(target.url, `Contact sans moyen joignable détecté : ${target.url}`, 'url'),
      ]);
    } else {
      push('ed.contact', 0, 'Aucun e-mail, formulaire, page de contact ou centre d’aide accessible détecté.', []);
    }
  }

  // ED3 — présence externe vérifiable (5)
  edPresence: {
    const siteExternalLinks: { url: string; pageUrl: string; type: string }[] = [];
    for (const a of anchors) {
      if (!a.external) continue;
      let host = '';
      try {
        host = new URL(a.url).hostname.toLowerCase();
      } catch {
        continue;
      }
      if (/(?:^|\.)linkedin\.com$/.test(host) && /\/company\/|\/in\//.test(new URL(a.url).pathname)) {
        siteExternalLinks.push({ url: a.url, pageUrl: a.pageUrl, type: /\/company\//.test(a.url) ? 'LinkedIn entreprise' : 'LinkedIn fondateur' });
      } else if (/(?:^|\.)(crunchbase\.com|societe\.com|pappers\.fr|infogreffe\.fr|companieshouse\.gov\.uk)$/.test(host)) {
        siteExternalLinks.push({ url: a.url, pageUrl: a.pageUrl, type: 'registre / fiche entreprise' });
      } else if (/(?:^|\.)(trustpilot\.com|g2\.com|capterra\.com|producthunt\.com)$/.test(host)) {
        // Les plateformes d'avis sont comptées dans la preuve sociale, pas ici.
      } else if (/(press|presse|media|article|blog)/i.test(`${host}${new URL(a.url).pathname}`)) {
        siteExternalLinks.push({ url: a.url, pageUrl: a.pageUrl, type: 'presse' });
      }
    }
    const certRe = /\b(?:ISO\s?2700[01]|SOC\s?2(?:\s+Type\s+II)?|PCI[- ]?DSS|HDS|Cyber Essentials|HIPAA|GDPR|RGPD)\b/;
    const certHit = (() => {
      for (const page of pages) {
        const m = certRe.exec(page.text);
        if (m && m.index !== undefined) return { page, extract: excerpt(page.text, m.index, 120), match: m[0] };
      }
      return null;
    })();
    const pressLink = anchors.find((a) => a.external && /(press|presse|media|article|forbes|techcrunch|les echos|le monde|journal)/i.test(a.url) && !REVIEW_PLATFORMS.some((p) => p.hostRe.test((() => { try { return new URL(a.url).hostname; } catch { return ''; } })())));
    const evidence: EvidenceDraft[] = [];
    let earned = 0;
    let note: string;
    if (siteExternalLinks.length > 0) {
      earned = 5;
      const types = Array.from(new Set(siteExternalLinks.map((l) => l.type))).join(', ');
      note = `Présence externe reliée depuis le site (${types}) : ${siteExternalLinks.slice(0, 3).map((l) => l.url).join(', ')}.`;
      evidence.push(...siteExternalLinks.slice(0, 3).map((l) => ev(l.pageUrl, `${l.type} : ${l.url}`, 'url')));
    } else if (webOtherHits.length > 0) {
      const hit = webOtherHits[0];
      earned = 4;
      note = `Présence externe vérifiée par la recherche en ligne le ${formatDateFr(web!.searchedAt)} : ${Array.from(new Set(webOtherHits.map((h) => h.platformLabel))).join(', ')} (identité confirmée, statut HTTP contrôlé).`;
      evidence.push(...webOtherHits.slice(0, 3).map(webHitEvidence));
      void hit;
    } else if (certHit) {
      earned = 3;
      note = `Mention de conformité ou de certification affichée par le site (${certHit.match}), non vérifiée par Clairmark ; aucune source externe reliée.`;
      evidence.push(ev(certHit.page.url, `« ${certHit.extract} »`));
    } else if (pressLink) {
      earned = 3;
      note = 'Un lien vers une mention presse ou un article externe existe sur le site.';
      evidence.push(ev(pressLink.pageUrl, `Lien externe : ${pressLink.url}`, 'url'));
    } else if (webUnavailable) {
      push('ed.presence', 0, 'Non mesuré : aucune source externe reliée sur le site et recherche en ligne non concluante.', [], homeUrl, { state: 'non_verifiable' });
      break edPresence;
    } else {
      note = `Aucune présence externe vérifiable (LinkedIn, presse, registre, certification reliée) détectée.${webAbsentPhrase ? ` ${webAbsentPhrase} après ${web!.queries.length} recherches.` : ''}`;
    }
    push('ed.presence', earned, note, evidence);
  }

  /* ====================== Transparence et confiance (10) ==================== */

  // TR1 — politique de confidentialité (4)
  {
    const privacyPage =
      pageWithRole(ctx, 'confidentialite') ??
      pages.find((p) => /(confidentialite|confidentialité|privacy|donnees[-_]?personnelles|rgpd|data[-_]?protection)/i.test(new URL(p.url).pathname));
    const validPrivacy = validLink(ctx, /(privacy|confidentialit|rgpd|data[-_]?protection|donnees[-_]?personnelles)/i);
    if (privacyPage && privacyPage.wordCount >= 40) {
      push('tr.confidentialite', 4, `Politique de confidentialité accessible (${privacyPage.wordCount} mots).`, [
        ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — « ${truncate(privacyPage.contentText, 160)} »`),
      ]);
    } else if (privacyPage && privacyPage.wordCount >= 15) {
      push('tr.confidentialite', 3, `Une politique de confidentialité existe mais son contenu est court (${privacyPage.wordCount} mots).`, [
        ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — ${privacyPage.wordCount} mots.`, 'url'),
      ]);
    } else if (privacyPage) {
      push('tr.confidentialite', 1, `Une page de confidentialité existe mais elle est presque vide (${privacyPage.wordCount} mots).`, [
        ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — ${privacyPage.wordCount} mots.`, 'url'),
      ]);
    } else if (validPrivacy) {
      push('tr.confidentialite', 1, 'Un lien de politique de confidentialité valide existe, mais la page n’a pas pu être analysée (limite de pages).', [
        ev(validPrivacy.url, `Lien confidentialité valide : ${validPrivacy.url}`, 'url'),
      ]);
    } else {
      const absence = assessAbsence(ctx.probes, /(?:confidentialite|confidentialité|privacy|donnees[-_]?personnelles|données[-_]?personnelles)(?:\/|$)/i);
      const probeEv = probeEvidence(absence.probes);
      if (absence.clean404) {
        push('tr.confidentialite', 0, `Aucune politique de confidentialité accessible : URLs probables testées en 404 constaté (${absence.detail}).`, probeEv);
      } else if (absence.foundUnread) {
        push('tr.confidentialite', 0, `Non mesuré : une page de confidentialité existe (${absence.detail}) mais n’a pas pu être lue (limite de pages).`, probeEv, homeUrl, { state: 'non_verifiable' });
      } else {
        push('tr.confidentialite', 0, `Non mesuré : aucune politique de confidentialité lue et vérification par URL probable incomplète (${absence.detail}).`, probeEv, homeUrl, { state: 'non_verifiable' });
      }
    }
  }

  // TR2 — conditions ou politique commerciale (3)
  trConditions: {
    const paid = hasPaidOffer(pages);
    const termsPage = pageWithRole(ctx, 'cgv') ?? pages.find((p) => /(^|\/)(cgv|cgu|terms|conditions|legal\/terms|conditions-generales|conditions-d-utilisation)(\/|$)/i.test(new URL(p.url).pathname));
    const termsLink = validLink(ctx, /(cgv|cgu|terms|conditions|legal\/terms|conditions-generales|conditions-d-utilisation)/i);
    const REFUND_RE = /(rembours(?:ement|é|ée|ons|able)|satisfait ou rembours[ée]|money[- ]back|refund(?:s|able)?|annulation|r[ée]sili(?:ation|able|er|ez)|cancel(?:lation|able)?|r[ée]tractation|droit de r[ée]tractation)/i;
    const STRONG_REFUND_RE = /(rembours(?:ement|é|ée|ons|able)|satisfait ou rembours[ée]|money[- ]back|refund|annulation|r[ée]sili(?:ation|able|er)|cancel|r[ée]tractation)[^.\n]{0,90}?(\d+\s*(?:jours?|semaines?|mois|ans?|days?|weeks?|months?)|sous\s+\d+\s*(?:jours?|semaines?|mois)|[àa] tout moment|[àa] vie|conditions?|modalit[ée]s|frais)/i;
    if (!paid.paid) {
      push(
        'tr.conditions',
        0,
        'Non mesuré : aucune offre payante (prix, abonnement, panier) détectée sur les pages analysées ; ce critère sort du dénominateur.',
        [],
        homeUrl,
        { state: 'non_verifiable' },
      );
    } else {
      let strong: { page: PageDoc; extract: string } | null = null;
      let weak: { page: PageDoc; extract: string } | null = null;
      for (const page of pages) {
        const m = STRONG_REFUND_RE.exec(page.text);
        if (m && m.index !== undefined && !strong) strong = { page, extract: excerpt(page.text, m.index, 150) };
        const w = REFUND_RE.exec(page.text);
        if (w && w.index !== undefined && !weak) weak = { page, extract: excerpt(page.text, w.index, 150) };
      }
      const termsRead = termsPage && wordCountOf(termsPage.contentText) >= 40;
      if (termsRead) {
        const evidence = [ev(termsPage!.url, `${termsPage!.title || 'Conditions'} — ${wordCountOf(termsPage!.contentText)} mots : « ${truncate(termsPage!.contentText, 150)} »`)];
        if (strong) evidence.push(ev(strong.page.url, `« ${strong.extract} »`));
        push('tr.conditions', 3, `Conditions d’utilisation ou de vente accessibles et substantielles${strong ? ', avec politique de remboursement ou d’annulation explicite' : ''}.`, evidence);
      } else if (termsLink) {
        push('tr.conditions', 2, 'Un lien valide vers les conditions existe, mais la page n’a pas pu être analysée (limite de pages).', [ev(termsLink.url, `Lien conditions valide : ${termsLink.url}`, 'url')]);
      } else if (strong) {
        push('tr.conditions', 2, 'Politique de remboursement ou d’annulation explicite avec durée ou condition, mais aucune page de conditions lisible.', [ev(strong.page.url, `« ${strong.extract} »`)]);
      } else if (weak) {
        push('tr.conditions', 1, 'Mention de remboursement ou d’annulation trouvée, mais sans durée ni condition exploitable et sans conditions lisibles.', [ev(weak.page.url, `« ${weak.extract} »`)]);
      } else {
        const absence = assessAbsence(ctx.probes, /(?:cgv|cgu|terms|conditions|conditions-generales)(?:\/|$)/i);
        if (absence.foundUnread || absence.uncertain) {
          push('tr.conditions', 0, `Non mesuré : une page de conditions semble exister (${absence.detail}) mais n’a pas pu être lue.`, probeEvidence(absence.probes), homeUrl, { state: 'non_verifiable' });
          break trConditions;
        } else {
          push('tr.conditions', 0, `Ni conditions, ni politique de remboursement ou d’annulation détectée, alors qu’une offre payante est présente${absence.clean404 ? ` (URLs probables en 404 : ${absence.detail})` : ''}.`, [...probeEvidence(absence.probes)], paid.evidenceUrl || homeUrl);
        }
      }
    }
  }

  // TR3 — provenance des avis (3)
  {
    const PROVENANCE_RE =
      /(avis?[^.]{0,50}(?:v[ée]rifi[ée]s?|recueillis|collect[ée]s|authentiques|r[ée]els?|clients?)|reviews?[^.]{0,50}(?:verified|collected|from (?:our |real )?(?:customers|users|clients)|left by)|(?:verified|collected)[^.]{0,20}reviews?|recueillis (?:aupr[èe]s|par)|collect[ée]s aupr[èe]s|source[^.]{0,30}avis|trustscore|avis v[ée]rifi[ée]s|testimonials?[^.]{0,40}(?:collected|from (?:our )?customers))/i;
    let hit: { page: PageDoc; extract: string } | null = null;
    for (const page of pages) {
      const m = PROVENANCE_RE.exec(page.text);
      if (m && m.index !== undefined && !/^(?:trustpilot|g2|product hunt)$/i.test(m[0].trim())) {
        hit = { page, extract: excerpt(page.text, m.index, 150) };
        break;
      }
    }
    if (hit) {
      push('tr.provenance', 3, 'Le site explique d’où viennent ses avis ou affiche une preuve de provenance vérifiable.', [ev(hit.page.url, `« ${hit.extract} »`)]);
    } else if (hasVerifiedThirdPartyReviews) {
      const names = Array.from(new Set([...activeReviewPlatforms.map((h) => h.name), ...webReviewHits.map((h) => h.platformLabel)])).join(', ');
      push('tr.provenance', 2, `Aucune phrase d’explication sur la provenance, mais les avis s’appuient sur une plateforme reconnue et vérifiable : ${names}.`, [
        ...webReviewHits.slice(0, 1).map(webHitEvidence),
        ...activeReviewPlatforms.slice(0, 1).map((h) => ev(h.pageUrl, `Plateforme tierce : ${h.name} — ${h.url}`, 'url')),
      ]);
    } else if (visibleTests.length > 0) {
      push('tr.provenance', 1, 'Des témoignages sont publiés par le site lui-même, sans explication de leur provenance ni source tierce vérifiable.', [testimonialEv(ctx, visibleTests[0])]);
    } else {
      push('tr.provenance', 0, 'Aucune explication de la provenance des avis, ni source d’avis vérifiable.', []);
    }
  }

  /* ======================= Cookies et vie privée (9) ======================== */

  // CP1 — cookies expliqués (4)
  {
    const cookiePage = pages.find((p) => /\/(?:cookies?|cookies?-policy|politique-de-cookies|gestion-des-cookies|cookie-notice)\/?/i.test(new URL(p.url).pathname));
    const privacyPage = pages.find((p) => p.role === 'confidentialite' || /(confidentialite|privacy)/i.test(new URL(p.url).pathname));
    const cookieWordsOnPage = (p: PageDoc) => p.text.match(/\bcookies?\b/gi)?.length ?? 0;
    const cookiePageWords = cookiePage ? wordCountOf(cookiePage.text) : 0;
    const cookiePageMentions = cookiePage ? cookieWordsOnPage(cookiePage) : 0;
    const privacyCookieMentions = privacyPage ? cookieWordsOnPage(privacyPage) : 0;
    let privacyCookieSection: { page: PageDoc; extract: string } | null = null;
    if (privacyPage && privacyCookieMentions > 0) {
      const m = /\bcookies?\b/i.exec(privacyPage.text);
      if (m && m.index !== undefined) privacyCookieSection = { page: privacyPage, extract: excerpt(privacyPage.text, m.index, 220) };
    }
    const banner = detectCookieBanner(pages);
    const hasCookiePage = Boolean(cookiePage && (cookiePageWords >= 40 || cookiePageMentions >= 2));
    const hasCookieSection = Boolean(privacyCookieSection && privacyCookieMentions >= 2 && privacyCookieSection.extract.length >= 80);
    const corpus = cookiesCorpus(pages);
    const purposes = COOKIE_PURPOSES.filter((p) => p.re.test(corpus.text));
    const hasFinalityWord = /finalit[ée]s?|purposes?|objectifs?/i.test(corpus.text);
    const evidence: EvidenceDraft[] = [];
    if (cookiePage) evidence.push(ev(cookiePage.url, `Page cookies : ${cookiePage.title || cookiePage.url} — ${cookiePageWords} mots, ${cookiePageMentions} mention(s) « cookie(s) ».`, 'url'));
    if (privacyCookieSection && !cookiePage) evidence.push(ev(privacyCookieSection.page.url, `Section cookies : « ${truncate(privacyCookieSection.extract, 180)} »`));
    if (banner) evidence.push(ev(banner.page.url, `Bandeau / outil de consentement : ${banner.extract}`));
    const cookieAbsence = assessAbsence(ctx.probes, /(?:cookies?|cookie[-_]?policy|politique-cookies|gestion-des-cookies)(?:\/|$)/i);
    const cookieProbeEv = probeEvidence(cookieAbsence.probes);
    const purposesNote = purposes.length ? ` Finalités ou usages listés : ${purposes.map((f) => f.label).join(', ')}${hasFinalityWord ? '' : ' (sans le mot « finalités »)'}.` : ' Aucune finalité de cookies n’est listée.';
    if (hasCookiePage && purposes.length >= 2) {
      push('cp.cookies', 4, `Page cookies dédiée substantielle${banner ? ' et bandeau de consentement détecté' : ''}.${purposesNote}`, evidence);
    } else if ((hasCookiePage || hasCookieSection) && purposes.length >= 1) {
      push('cp.cookies', 3, `Section ou page cookies accessible, avec au moins un usage décrit.${purposesNote}`, evidence);
    } else if (banner && purposes.length >= 2) {
      push('cp.cookies', 3, `Bandeau ou outil de consentement (CMP) présent avec des finalités décrites.${purposesNote}`, evidence);
    } else if (hasCookiePage || hasCookieSection || banner) {
      push('cp.cookies', 2, `Support cookies présent (${hasCookiePage ? 'page dédiée' : banner ? 'bandeau ou CMP' : 'section dans la politique de confidentialité'}), mais les finalités restent vague${'s'}.${purposesNote}`, [...evidence, ...cookieProbeEv]);
    } else if (/\bcookies?\b/i.test(allText)) {
      const hit = pages.find((p) => /\bcookies?\b/i.test(p.text))!;
      const m = /\bcookies?\b/i.exec(hit.text)!;
      push('cp.cookies', 1, 'Simple mention de « cookies » sans page, section ou bandeau exploitable.', [
        ev(hit.url, `« ${excerpt(hit.text, m.index ?? 0, 130)} »`),
        ...cookieProbeEv,
      ]);
    } else if (cookieAbsence.clean404) {
      push('cp.cookies', 0, `Aucune page, section ou bandeau cookies : URLs probables testées en 404 constaté (${cookieAbsence.detail}).`, cookieProbeEv);
    } else if (cookieAbsence.foundUnread) {
      push('cp.cookies', 0, `Non mesuré : une page cookies existe (${cookieAbsence.detail}) mais n’a pas pu être lue (limite de pages).`, cookieProbeEv, homeUrl, { state: 'non_verifiable' });
    } else {
      push('cp.cookies', 0, `Non mesuré : aucun support cookies détecté et vérification par URL probable incomplète (${cookieAbsence.detail}).`, cookieProbeEv, homeUrl, { state: 'non_verifiable' });
    }
  }

  // CP2 — consentement avant traceurs (3)
  {
    const renderedHome = signals.filter((s) => s.page.role === 'accueil' && s.page.render);
    const trackersAvailable =
      Boolean(R && R.mode !== 'html_brut') &&
      renderedHome.length > 0 &&
      renderedHome.every((s) => Array.isArray(s.page.render?.metrics.trackerRequests));
    if (!trackersAvailable) {
      push(
        'cp.consentement-traceurs',
        0,
        'Non mesuré : les requêtes de traceurs avant consentement exigent un rendu navigateur avec observation réseau ; lecture HTML brut ou mesures indisponibles.',
        [],
        homeUrl,
        { state: 'non_verifiable' },
      );
    } else {
      const rawUrls = renderedHome.flatMap((s) => s.page.render?.metrics.trackerRequests ?? []);
      const hits = collectTrackerHits(rawUrls);
      const homeSource = renderedHome[0].page.url;
      if (hits.length === 0) {
        push(
          'cp.consentement-traceurs',
          3,
          `Aucun traceur tiers non nécessaire observé avant interaction dans un navigateur neuf (${renderedHome.length} rendu(s) de l’accueil, sans consentement enregistré).`,
          [ev(homeSource, '0 requête vers les réseaux publicitaires ou la mesure d’audience comportementale (Google Analytics, GTM, Meta Pixel, Hotjar, Clarity, LinkedIn, Bing, etc.) avant consentement.', 'url')],
        );
      } else {
        const names = Array.from(new Set(hits.map((h) => h.name))).join(', ');
        push(
          'cp.consentement-traceurs',
          0,
          `Traceur(s) tiers non nécessaire(s) chargé(s) sans consentement préalable : ${names}.`,
          hits.slice(0, 4).map((h) => ev(h.url, `${h.name} chargé avant toute interaction : ${h.url}`, 'url')),
          homeSource,
        );
      }
    }
  }

  // CP3 — sous-traitants cités (2)
  {
    const PROCESSORS: { name: string; re: RegExp }[] = [
      { name: 'Google Analytics', re: /\bGoogle Analytics\b/i },
      { name: 'Google Tag Manager', re: /\bGoogle Tag Manager\b/i },
      { name: 'Google', re: /\bGoogle Ireland\b|\bGoogle LLC\b/i },
      { name: 'Meta', re: /\bMeta Platforms\b|\bFacebook (?:Ireland|Inc)\b/i },
      { name: 'Stripe', re: /\bStripe\b/ },
      { name: 'PayPal', re: /\bPayPal\b/ },
      { name: 'Vercel', re: /\bVercel\b/ },
      { name: 'Supabase', re: /\bSupabase\b/ },
      { name: 'OVHcloud', re: /\bOVH(?:cloud)?\b/ },
      { name: 'AWS', re: /\bAmazon Web Services\b|\bAWS\b/ },
      { name: 'Cloudflare', re: /\bCloudflare\b/ },
      { name: 'Brevo', re: /\bBrevo\b|\bSendinblue\b/ },
      { name: 'Mailchimp', re: /\bMailchimp\b/ },
      { name: 'PostHog', re: /\bPostHog\b/ },
      { name: 'HubSpot', re: /\bHubSpot\b/ },
      { name: 'Intercom', re: /\bIntercom\b/ },
      { name: 'Crisp', re: /\bCrisp(?: Chat)?\b/ },
      { name: 'Zendesk', re: /\bZendesk\b/ },
      { name: 'Hotjar', re: /\bHotjar\b/ },
      { name: 'Matomo', re: /\bMatomo\b/ },
      { name: 'Plausible', re: /\bPlausible (?:Analytics|Insights)\b|\bplausible\.io\b/i },
      { name: 'Scaleway', re: /\bScaleway\b/ },
      { name: 'Netlify', re: /\bNetlify\b/ },
      { name: 'Hetzner', re: /\bHetzner\b/ },
      { name: 'DigitalOcean', re: /\bDigitalOcean\b/ },
      { name: 'Sentry', re: /\bSentry\b/ },
      { name: 'Twilio', re: /\bTwilio\b/ },
      { name: 'Klaviyo', re: /\bKlaviyo\b/ },
      { name: 'ActiveCampaign', re: /\bActiveCampaign\b/ },
      { name: 'Pipedrive', re: /\bPipedrive\b/ },
      { name: 'Calendly', re: /\bCalendly\b/ },
      { name: 'Typeform', re: /\bTypeform\b/ },
      { name: 'Notion', re: /\bNotion Labs\b|\bnotion\.so\b/i },
      { name: 'Slack', re: /\bSlack Technologies\b|\bslack\.com\b/i },
      { name: 'Auth0', re: /\bAuth0\b/ },
      { name: 'Algolia', re: /\bAlgolia\b/ },
      { name: 'Datadog', re: /\bDatadog\b/ },
      { name: 'OpenAI', re: /\bOpenAI\b/ },
      { name: 'Anthropic', re: /\bAnthropic\b/ },
    ];
    const preferred = [
      ...pages.filter((p) => p.role === 'confidentialite' || /\/(?:cookies?|confidentialite|privacy|mentions-legales|rgpd|trust|security|securite)\/?/i.test(new URL(p.url).pathname)),
      ...pages,
    ];
    const found: { name: string; page: PageDoc; extract: string }[] = [];
    for (const proc of PROCESSORS) {
      for (const page of preferred) {
        const m = proc.re.exec(page.text);
        if (m && m.index !== undefined) {
          found.push({ name: proc.name, page, extract: excerpt(page.text, m.index, 120) });
          break;
        }
      }
      if (found.length >= 8) break;
    }
    if (found.length >= 2) {
      push('cp.sous-traitants', 2, `Sous-traitants ou prestataires cités : ${found.map((f) => f.name).join(', ')}.`, found.slice(0, 3).map((f) => ev(f.page.url, `${f.name} — « ${f.extract} »`)));
    } else if (found.length === 1) {
      push('cp.sous-traitants', 1, `Un seul sous-traitant ou prestataire est cité : ${found[0].name}.`, [ev(found[0].page.url, `${found[0].name} — « ${found[0].extract} »`)]);
    } else {
      push('cp.sous-traitants', 0, 'Aucun sous-traitant ou prestataire traitant des données n’est nommé dans les pages analysées.', []);
    }
  }

  /* ======================== Sécurité et données (11) ======================== */

  // SD1 — HTTPS partout (3)
  {
    const insecurePages = pages.filter((p) => !p.url.startsWith('https://'));
    const insecureLinks = anchors.filter((a) => !a.external && a.url.startsWith('http://'));
    const uniqueLinks: { url: string; pageUrl: string }[] = [];
    const seen = new Set<string>();
    for (const a of insecureLinks) {
      if (seen.has(a.url)) continue;
      seen.add(a.url);
      uniqueLinks.push({ url: a.url, pageUrl: a.pageUrl });
    }
    if (!homeUrl.startsWith('https://') || insecurePages.length > 0) {
      const bad = insecurePages[0]?.url ?? homeUrl;
      push('sd.https', 0, `Le site n’est pas servi intégralement en HTTPS (page en HTTP : ${bad}).`, [ev(bad, `URL analysée en HTTP : ${bad}`, 'url')]);
    } else if (uniqueLinks.length === 0) {
      push('sd.https', 3, 'URL finale en HTTPS et aucun lien interne actif pointant en HTTP en clair.', [ev(homeUrl, `URL finale analysée : ${homeUrl} (HTTPS)`)]);
    } else {
      const earned = uniqueLinks.length <= 2 ? 2 : 1;
      push('sd.https', earned, `Site en HTTPS, mais ${uniqueLinks.length} lien(s) interne(s) pointent encore en HTTP en clair.`, [
        ev(homeUrl, `URL finale analysée : ${homeUrl} (HTTPS)`),
        ...uniqueLinks.slice(0, 2).map((l) => ev(l.pageUrl, `Lien interne en HTTP : ${l.url}`, 'url')),
      ]);
    }
  }

  // SD2 — en-têtes de sécurité réels (3)
  {
    const headers = home.headers ?? {};
    const headerEntries = Object.entries(headers);
    if (headerEntries.length === 0) {
      push('sd.en-tetes', 0, 'Non mesuré : les en-têtes HTTP réels de la page d’accueil n’ont pas pu être capturés.', [], homeUrl, { state: 'non_verifiable' });
    } else {
      const hsts = headers['strict-transport-security'] ?? '';
      const csp = headers['content-security-policy'] ?? '';
      const xcto = headers['x-content-type-options'] ?? '';
      const hasHsts = /max-age\s*=\s*\d+/i.test(hsts);
      const hasCsp = csp.trim().length > 0;
      const hasNoSniff = /nosniff/i.test(xcto);
      const hasFrameAncestors = /\bframe-ancestors\b/i.test(csp);
      const count = [hasHsts, hasCsp, hasNoSniff, hasFrameAncestors].filter(Boolean).length;
      const earned = count >= 4 ? 3 : count === 3 ? 2 : count === 2 ? 1 : 0;
      const evidence: EvidenceDraft[] = [
        ev(homeUrl, `Strict-Transport-Security : ${hasHsts ? hsts : 'absent ou sans max-age'}`, 'url'),
        ev(homeUrl, `Content-Security-Policy : ${hasCsp ? truncate(csp, 150) : 'absent'}`, 'url'),
        ev(homeUrl, `X-Content-Type-Options : ${xcto ? xcto : 'absent'}`, 'url'),
        ev(homeUrl, `frame-ancestors dans la CSP : ${hasFrameAncestors ? 'présent' : 'absent'}${headers['x-frame-options'] ? ` (X-Frame-Options: ${headers['x-frame-options']} présent mais non compté)` : ''}`, 'url'),
      ];
      const missing = [hasHsts ? '' : 'HSTS', hasCsp ? '' : 'CSP', hasNoSniff ? '' : 'X-Content-Type-Options: nosniff', hasFrameAncestors ? '' : 'frame-ancestors'].filter(Boolean);
      const note = missing.length === 0
        ? 'Les quatre protections sont présentes dans les en-têtes HTTP réels : HSTS, CSP, X-Content-Type-Options: nosniff et frame-ancestors.'
        : `En-têtes HTTP réels lus sur ${homeUrl} : ${count}/4 protections (${[hasHsts ? 'HSTS' : '', hasCsp ? 'CSP' : '', hasNoSniff ? 'X-Content-Type-Options' : '', hasFrameAncestors ? 'frame-ancestors' : ''].filter(Boolean).join(', ') || 'aucune'}). Manquant : ${missing.join(', ')}.`;
      push('sd.en-tetes', earned, note, evidence);
    }
  }

  // SD3 — protection des données annoncée (5)
  {
    const CLAIMS: { label: string; re: RegExp }[] = [
      { label: 'conformité RGPD/GDPR', re: /\b(?:RGPD|GDPR|r[èe]glement g[ée]n[ée]ral sur la protection des donn[ée]es)\b/i },
      { label: 'chiffrement', re: /\b(?:chiffr(?:ement|é|ée|ons)|encrypt(?:ed|ion|s)?|TLS\s?1\.[23]|AES[- ]?(?:256|128)|at rest and in transit|au repos et en transit)\b/i },
      { label: 'hébergement / localisation des données', re: /\b(?:h[ée]berg(?:é|ée|ement|ons)|hosted (?:in|on|by)|data cent(?:er|re)s?|centre de donn[ée]es|serveurs? (?:situ[ée]s? )?(?:en|au|aux|[àa])|data residency|r[ée]gion UE|EU region)\b/i },
      { label: 'certification de sécurité', re: /\b(?:ISO\s?2700[01]|SOC\s?2(?:\s+Type\s+II)?|PCI[- ]?DSS|HDS|Cyber Essentials|HIPAA)\b/i },
    ];
    const found: { label: string; page: PageDoc; extract: string }[] = [];
    for (const claim of CLAIMS) {
      for (const page of pages) {
        const m = claim.re.exec(page.text);
        if (m && m.index !== undefined) {
          found.push({ label: claim.label, page, extract: excerpt(page.text, m.index, 140) });
          break;
        }
      }
    }
    const trustPage = pages.find((p) => /\/(?:security|securite|sécurité|trust|confiance|privacy|legal\/security|compliance)(\/|$)/i.test(new URL(p.url).pathname));
    const hasCert = found.some((f) => f.label === 'certification de sécurité');
    let earned = Math.min(4, found.length);
    if ((trustPage || hasCert) && found.length > 0) earned = Math.min(5, earned + 1);
    const evidence = found.slice(0, 4).map((f) => ev(f.page.url, `${f.label} : « ${f.extract} »`));
    if (trustPage) evidence.push(ev(trustPage.url, `Page sécurité / confiance accessible : ${trustPage.title || trustPage.url}`, 'url'));
    const note = found.length === 0
      ? 'Aucune mention explicite de chiffrement, de conformité RGPD, d’hébergement ou de certification de sécurité affichée par le site.'
      : `Mentions affichées par le site (non vérifiées par Clairmark) : ${found.map((f) => f.label).join(', ')}${trustPage ? ' ; page sécurité / confiance dédiée' : ''}. Extrait : « ${truncate(found[0].extract, 100)} ».`;
    push('sd.donnees', earned, note, evidence);
  }

  /* ======================= Expérience et parcours (12) ====================== */

  // EX1 — lisibilité mobile mesurée (4)
  if (!(R && R.mode !== 'html_brut')) {
    push('ex.lisibilite', 0, 'Non mesuré : la lisibilité réelle en mobile 390×844 exige le rendu navigateur ; lecture HTML brut.', [], homeUrl, { state: 'non_verifiable' });
  } else {
    const metrics = R.mobileMetrics;
    const homeMobile = signals.find((s) => s.page.render?.device === 'mobile' && (s.page.role === 'accueil' || s.page.url === homeUrl))?.page ?? home;
    const viewport = homeMobile.viewport ?? home.viewport ?? '';
    const viewportOk = /width\s*=\s*device-width/i.test(viewport);
    if (!metrics) {
      push('ex.lisibilite', 0, 'Non mesuré : la version mobile 390×844 de l’accueil n’a pas pu être rendue.', [], homeUrl, { state: 'non_verifiable', shot: 'premier-ecran' });
    } else {
      const sizes = metrics.proofFontSource === 'preuve' ? metrics.proofFontSizes : metrics.paragraphFontSizes;
      const minFont = sizes.length ? Math.min(...sizes) : null;
      const fontOk = minFont !== null && minFont >= 14;
      const overflowOk = metrics.horizontalOverflow <= 2;
      const contrastOk = metrics.contrast.failures.length === 0;
      const tapsOk = metrics.smallTapTargets.count === 0;
      const issues = [viewportOk, fontOk, overflowOk, contrastOk, tapsOk].filter((ok) => !ok).length;
      const earned = Math.max(0, 4 - issues);
      const evidence: EvidenceDraft[] = [];
      evidence.push({
        type: 'capture',
        sourceUrl: R.mobileUrl ?? homeUrl,
        extract: `Viewport ${viewportOk ? `présent (${viewport})` : 'absent ou sans width=device-width'} ; police ${minFont !== null ? `${minFont} px` : 'non mesurée'} ; débordement horizontal ${metrics.horizontalOverflow} px ; contraste ${metrics.contrast.failures.length === 0 ? 'conforme' : `${metrics.contrast.failures.length} échec(s)`} ; cibles tactiles sous 40 px : ${metrics.smallTapTargets.count}.`,
      });
      if (!viewportOk) evidence.push({ type: 'capture', sourceUrl: homeMobile.url, extract: 'Balise viewport absente ou sans width=device-width dans le DOM rendu.', selector: 'head > meta[name="viewport"]' });
      if (metrics.horizontalOverflow > 2) evidence.push({ type: 'capture', sourceUrl: R.mobileUrl ?? homeUrl, extract: `Débordement horizontal de ${metrics.horizontalOverflow} px depuis : ${metrics.overflowElements.slice(0, 3).join(', ') || 'élément non identifié'}.` });
      if (metrics.contrast.failures.length > 0) {
        const f = metrics.contrast.failures[0];
        evidence.push({ type: 'capture', sourceUrl: R.mobileUrl ?? homeUrl, extract: `Contraste insuffisant ${f.ratio}:1 (${f.color} sur ${f.background}) pour « ${truncate(f.text, 60)} ».` });
      }
      if (metrics.smallTapTargets.count > 0) evidence.push({ type: 'capture', sourceUrl: R.mobileUrl ?? homeUrl, extract: `Cibles tactiles sous 40 px : ${metrics.smallTapTargets.samples.slice(0, 3).join(' ; ')}.` });
      const noteParts = [
        `Mesures réelles en mobile 390×844 : viewport ${viewportOk ? 'présent' : 'absent'}`,
        `police du texte ${minFont !== null ? `${minFont} px` : 'non mesurée'}`,
        metrics.horizontalOverflow > 2 ? `débordement horizontal de ${metrics.horizontalOverflow} px` : 'aucun débordement horizontal',
        metrics.contrast.failures.length > 0 ? `${metrics.contrast.failures.length} texte(s) sous le contraste minimal` : 'contraste du texte conforme',
        metrics.smallTapTargets.count > 0 ? `${metrics.smallTapTargets.count} cible(s) tactile(s) sous 40 px` : 'cibles tactiles assez grandes',
      ];
      const note = `${noteParts.join(' ; ')}.${issues > 0 ? ` ${issues} point(s) de lisibilité à corriger sur 5 vérifications.` : ' Les 5 vérifications de lisibilité sont conformes.'}`;
      push('ex.lisibilite', earned, note, evidence, homeUrl, { shot: 'lisibilite', sourceUrl: R.mobileUrl ?? homeUrl, device: 'mobile' });
    }
  }

  // EX2 — parcours vers l'essai, la démo ou l'aide (3)
  {
    const homeText = normalizeWhitespace(home.contentText);
    const CTA_ANY_RE = /(essayer|essai gratuit|démarrer|commencer|réserver|demander une démo|réserver une démo|book a demo|get started|start (for )?free|try (it )?free|sign up|s['’]inscrire|inscription|créer (mon|un) compte|parler à un expert|planifier un appel|voir la démo|acheter|commander|contactez-nous|contact us|request a demo)/i;
    const ctaText = homeSig?.ctas?.[0] ?? homeText.match(CTA_ANY_RE)?.[0] ?? null;
    const helpPage = pages.find((p) => /(docs?|documentation|aide|help|faq|guide|blog|ressources|resources|support|how-it-works|comment-ca-marche|academy|learn)/i.test(new URL(p.url).pathname));
    const helpLink = validLink(ctx, /(docs?|documentation|aide|help|faq|guide|blog|ressources|resources|support|how-it-works|comment-ca-marche|academy|learn)/i);
    const evidence: EvidenceDraft[] = [];
    if (ctaText) evidence.push(ev(homeUrl, `Appel à l’action principal : « ${truncate(ctaText, 90)} »`));
    if (helpPage) evidence.push(ev(helpPage.url, `Page utile : ${helpPage.title || helpPage.url}`, 'url'));
    else if (helpLink) evidence.push(ev(helpLink.url, `Lien utile : ${helpLink.url}`, 'url'));
    const hasCta = Boolean(ctaText);
    const hasHelp = Boolean(helpPage || helpLink);
    let earned = 0;
    let note: string;
    if (hasCta && hasHelp) {
      earned = 3;
      note = `Parcours clair : un appel à l’action principal est mis en avant et une aide ou un complément (documentation, FAQ, guide, blog) est accessible.`;
    } else if (hasCta) {
      earned = 2;
      note = 'Un appel à l’action principal est visible, mais aucune page d’aide, de documentation, de FAQ ou de guide n’a été trouvée.';
    } else if (hasHelp) {
      earned = 1;
      note = 'Une page d’aide ou de documentation est accessible, mais aucun appel à l’action principal n’est mis en avant sur l’accueil.';
    } else {
      note = 'Aucun appel à l’action principal ni page d’aide ou de documentation détecté.';
    }
    push('ex.parcours', earned, note, evidence);
  }

  // EX3 — preuve visible au premier écran (3)
  if (!(R && R.mode !== 'html_brut')) {
    push('ex.premier-ecran', 0, 'Non mesuré : la position réelle de la preuve dans le premier écran exige le rendu navigateur ; lecture HTML brut.', [], homeUrl, { state: 'non_verifiable' });
  } else {
    const variants = R.homeVariants?.length
      ? R.homeVariants
      : [{ device: homeSig?.page.render?.device ?? ('desktop' as RenderDevice), pageUrl: homeUrl, firstScreenRatio: homeSig?.firstScreenRatio ?? null, firstProofInViewport: null as boolean | null }];
    const measured = variants.filter((v) => v.firstProofInViewport !== null && v.firstProofInViewport !== undefined);
    const withRatio = variants
      .filter((v) => v.firstScreenRatio !== null)
      .sort((a, b) => (a.firstScreenRatio ?? 1) - (b.firstScreenRatio ?? 1) || (a.device === 'desktop' ? -1 : 1));
    const inViewport = measured.some((v) => v.firstProofInViewport === true);
    const best = (inViewport ? measured.find((v) => v.firstProofInViewport === true) : undefined) ?? withRatio[0] ?? variants[0];
    const bestSig = signals.find((s) => s.page.url === best.pageUrl && (s.page.render?.device ?? 'desktop') === best.device) ?? homeSig;
    const bestTests = bestSig?.testimonials ?? [];
    const bestRatings = bestSig?.ratings ?? [];
    const bestLogos = bestSig?.logos ?? [];
    const ratio = best?.firstScreenRatio ?? null;
    const firstProofEv: EvidenceDraft[] = [];
    let shotCat: ShotCategory = 'premier-ecran';
    const mainHome = bestSig?.page.role === 'accueil' ? bestSig.page : home;
    if (bestTests[0]) {
      firstProofEv.push(withShot(ctx, [ev(mainHome.url, `Témoignage en page d’accueil : « ${truncate(bestTests[0].quote, 150)} »`)], 'temoignage', { sourceUrl: best.pageUrl, device: best.device })[0]);
      shotCat = 'temoignage';
    } else if (bestRatings[0]) {
      firstProofEv.push(withShot(ctx, [ev(mainHome.url, `Note affichée : ${bestRatings[0].text}`)], 'note', { sourceUrl: best.pageUrl, device: best.device })[0]);
      shotCat = 'note';
    } else if (bestLogos.length >= 2) {
      firstProofEv.push(withShot(ctx, [ev(mainHome.url, `Section logos : ${bestLogos.slice(0, 4).map((l) => l.name).join(', ')}`)], 'logos', { sourceUrl: best.pageUrl, device: best.device })[0]);
      shotCat = 'logos';
    } else if (ratio !== null) {
      const marker = home.contentText.match(/(ils nous font confiance|ils en parlent|t[ée]moignages?|avis clients?|rejoints par|wall of love|trusted by|note de \d|[0-4][,.]\d\s*\/\s*5)/i);
      if (marker && marker.index !== undefined) firstProofEv.push(ev(homeUrl, excerpt(home.contentText, marker.index, 140)));
    }
    const hasProofHome = bestTests.length > 0 || bestRatings.length > 0 || bestLogos.length >= 2 || ratio !== null;
    const shotOpts: MakeOptions = { shot: shotCat, sourceUrl: best.pageUrl, device: best.device };
    if (!hasProofHome) {
      push('ex.premier-ecran', 0, 'Aucune preuve sociale détectée sur la page d’accueil rendue (témoignage, note ou logos clients).', [], homeUrl, { shot: 'premier-ecran', sourceUrl: best.pageUrl, device: best.device });
    } else if (measured.length === 0) {
      push('ex.premier-ecran', 0, 'Non mesuré : la position de la preuve dans le premier écran n’a pas été remontée par le navigateur.', firstProofEv, homeUrl, { state: 'non_verifiable', ...shotOpts });
    } else if (inViewport) {
      const proofDev = measured.find((v) => v.firstProofInViewport === true)?.device;
      push('ex.premier-ecran', 3, `Preuve visible sans défiler dans le premier écran (mesuré dans le navigateur, version ${proofDev === 'mobile' ? 'mobile 390 px' : 'bureau 1280 px'}).`, firstProofEv, homeUrl, shotOpts);
    } else {
      push('ex.premier-ecran', 1, 'Une preuve existe sur l’accueil, mais elle est placée sous le premier écran : le visiteur doit défiler pour la voir.', firstProofEv, homeUrl, shotOpts);
    }
  }

  // EX4 — pages utiles accessibles (2)
  {
    const checked = ctx.links.filter((l) => l.status !== 'robots');
    const okLinks = checked.filter((l) => typeof l.status === 'number' && l.status >= 200 && l.status < 400);
    const broken = checked.filter((l) => l.status === 'erreur' || (typeof l.status === 'number' && l.status >= 400));
    const usefulPages = pages.filter((p) => p.role !== 'accueil').length;
    const singleComplete = pages.length === 1 && wordCountOf(home.contentText) >= 250;
    let earned = 0;
    let note: string;
    if (checked.length === 0) {
      earned = singleComplete ? 1 : 0;
      note = singleComplete
        ? 'Site d’une seule page complète, sans lien interne cassé détecté.'
        : 'Aucun lien interne vérifié ni page utile distincte de l’accueil.';
    } else if (broken.length === 0 && (usefulPages >= 1 || singleComplete)) {
      earned = 2;
      note = `${okLinks.length} lien(s) interne(s) vérifié(s) sans erreur${usefulPages >= 1 ? ` et ${usefulPages} page(s) utile(s) lue(s) en plus de l’accueil` : ''}.`;
    } else if (broken.length === 0 || usefulPages >= 2) {
      earned = 1;
      note = broken.length > 0
        ? `${broken.length} lien(s) interne(s) sur ${checked.length} renvoient une erreur (${broken.slice(0, 2).map((l) => l.url).join(', ')}).`
        : `${usefulPages} pages utiles lues, mais aucun lien interne n’a pu être vérifié.`;
    } else {
      note = `${broken.length} lien(s) interne(s) sur ${checked.length} renvoient une erreur et une seule page a été lue.`;
    }
    push('ex.liens', earned, note, broken.slice(0, 2).map((l) => ev(l.url, `Lien interne en erreur : ${l.url} → ${l.status === 'erreur' ? 'erreur réseau' : `HTTP ${l.status}`}`, 'url')));
  }

  const order = new Map(Array.from(CRITERIA_BY_ID.keys()).map((id, i) => [id, i]));
  return results.sort((a, b) => (order.get(a.criterionId) ?? 0) - (order.get(b.criterionId) ?? 0));
}
