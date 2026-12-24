import type { CriterionResult, CriterionState, EvidenceDraft, PageProbe, PageRole, WebSearchReport } from '../domain';
import { CRITERIA, CRITERIA_BY_ID } from '../grid';
import { clamp, stateFor } from '../scoring';
import { excerpt, normalizeWhitespace, resolveHref, truncate } from './html';
import type { PageDoc, RenderDevice, RenderMetrics } from './html';
import type { EvidenceImage } from './render';
import type { LogosSignals, PageSignals, TestimonialSignals } from './signals';
import { computeFirstScreenRatio, findDate } from './signals';
import { hostKey } from './url';

/**
 * Règles de la grille v2 (moteur « règles d'abord », sans IA).
 * Chaque règle renvoie un CriterionResult avec sa preuve.
 */

export interface AnchorInfo {
  url: string;
  text: string;
  pageUrl: string;
  external: boolean;
  context: string;
  pathname: string;
  host: string;
  /** Emplacement du lien : pied de page, en-tête, navigation ou contenu. */
  region?: 'footer' | 'header' | 'nav' | 'content';
}

export interface LinkCheck {
  url: string;
  status: number | 'erreur' | 'robots';
}

export type ShotCategory = 'premier-ecran' | 'temoignage' | 'logos' | 'note' | 'etudes' | 'lisibilite';

/** Contexte de rendu réel (navigateur) transmis aux règles. */
export interface RenderContext {
  mode: 'navigateur' | 'html_brut' | 'mixte';
  partial: boolean;
  homeVariants: { device: RenderDevice; pageUrl: string; firstScreenRatio: number | null; firstProofInViewport?: boolean | null }[];
  mobileMetrics: RenderMetrics | null;
  mobileUrl: string | null;
  images: Map<string, EvidenceImage>;
  externalStatus: Map<string, number | 'erreur'>;
}

export interface RuleContext {
  now: Date;
  home: PageDoc;
  pages: PageDoc[];
  signals: PageSignals[];
  anchors: AnchorInfo[];
  links: LinkCheck[];
  maxPages: number;
  /** Présent quand l’audit a été exécuté avec le moteur de rendu (ou en repli). */
  render?: RenderContext;
  /** Recherche en ligne réelle (Bing RSS + vérification des pages). */
  web?: WebSearchReport;
  /** Sondes des URLs probables (404 constaté, erreur, robots). */
  probes?: PageProbe[];
  /** Type de site détecté ou fourni : choix du profil de pondération (grille v4). */
  siteType?: 'saas' | 'ecommerce' | 'agence' | 'local' | 'generic';
}

/* ------------------------------ Rôles de page ------------------------------ */

const ROLE_PATTERNS: [PageRole, RegExp][] = [
  ['mentions-legales', /(mentions?[-_]?(?:legales?|légales?)|impressum|imprint|legal[-_]?notice|(?:^|\/)legal\/mentions(?:\/|$)|^\/mentions(?:\/|$))/i],
  ['cgv', /(^|[/_.-])(cgv|cgu|conditions[-_]?(?:generales?|générales?|de[-_]?vente)|terms)([/_.-]|$)/i],
  ['confidentialite', /(confidentialite|confidentialité|privacy|donnees[-_]?personnelles|données[-_]?personnelles|cookies?|traceurs|rgpd|gdpr|securite|sécurité|security)/i],
  ['cas-clients', /(cas[-_]?clients?|etudes?[-_]?de[-_]?cas|case[-_]?stud|customer[-_]?stor|success[-_]?stor|realisations|réalisations)/i],
  ['clients', /(preuves?|temoignages?|témoignages?|testimonials?|avis|ils[-_]?nous[-_]?font[-_]?confiance|wall[-_]?of[-_]?love|clients?|customers?|references|références)/i],
  ['tarifs', /(tarifs?|pricing|prix|plans?|abonnements?)/i],
  ['contact', /(contact|nous[-_]?contacter)/i],
  ['presse', /(presse|press|a[-_]?propos|about|qui[-_]?sommes[-_]?nous|notre[-_]?equipe|equipe|équipe)/i],
];

/** Priorité de récupération des pages utiles (l'accueil est toujours la 1re). */
export const ROLE_PRIORITY: PageRole[] = [
  'tarifs',
  'mentions-legales',
  'confidentialite',
  'cgv',
  'presse',
  'clients',
  'cas-clients',
  'contact',
];

// Pages produit ou outils dont l'URL contient un mot-clé de preuve (ex. /case-study-generator, /testimonial-software) :
// ce ne sont ni des études de cas ni des témoignages clients.
const PRODUCT_PAGE_GUARD_RE =
  /(case[-_]?stud(?:y|ies)?|testimonial|customer|review|temoignage)[-_]?(generator|maker|builder|software|tool|platform|template|templates|creator|examples?|widget|widgets|app|ai)\b/i;

export function classifyPath(pathname: string): PageRole {
  if (PRODUCT_PAGE_GUARD_RE.test(pathname)) return 'autre';
  for (const [role, re] of ROLE_PATTERNS) {
    if (re.test(pathname)) return role;
  }
  return 'autre';
}

export function collectAnchors(pages: PageDoc[]): AnchorInfo[] {
  const anchors: AnchorInfo[] = [];
  for (const page of pages) {
    const $ = page.$;
    const pageHost = hostKey(new URL(page.url).hostname);
    $('a[href]').each((_, a) => {
      const resolved = resolveHref(page.url, $(a).attr('href'));
      if (!resolved) return;
      resolved.hash = '';
      const holder = $(a).closest('section, article, footer, header, div');
      const context = truncate(holder.length ? holder.text() : $(a).parent().text(), 400);
      const region: AnchorInfo['region'] = $(a).closest('footer').length
        ? 'footer'
        : $(a).closest('header').length
          ? 'header'
          : $(a).closest('nav, [role="navigation"]').length
            ? 'nav'
            : 'content';
      anchors.push({
        url: resolved.toString(),
        text: normalizeWhitespace($(a).text()).slice(0, 120),
        pageUrl: page.url,
        external: hostKey(resolved.hostname) !== pageHost,
        context,
        pathname: resolved.pathname,
        host: resolved.hostname,
        region,
      });
    });
  }
  return anchors;
}

/* --------------------------------- Outils --------------------------------- */

const SHOT_LABEL: Record<ShotCategory, string> = {
  'premier-ecran': 'Premier écran',
  temoignage: 'Bloc témoignage',
  logos: 'Section logos',
  note: 'Note affichée',
  etudes: 'Étude de cas',
  lisibilite: 'Texte de preuve',
};

export function urlKey(url: string): string {
  return url.replace(/[#?].*$/, '').replace(/\/+$/, '');
}

function otherDevice(device: RenderDevice): RenderDevice {
  return device === 'mobile' ? 'desktop' : 'mobile';
}

/** Retrouve la capture réelle recadrée correspondant à une preuve (même page, même appareil en priorité). */
function findImage(ctx: RuleContext, category: ShotCategory, sourceUrl?: string, device?: RenderDevice): EvidenceImage | undefined {
  const R = ctx.render;
  if (!R || R.images.size === 0) return undefined;
  const devices: RenderDevice[] = device ? [device, otherDevice(device)] : ['desktop', 'mobile'];
  if (sourceUrl) {
    const base = urlKey(sourceUrl);
    for (const d of devices) {
      const hit = R.images.get(`${d}|${base}|${category}`);
      if (hit) return hit;
    }
  }
  // Repli : capture du même type prise sur la page d'accueil (uniquement si la source est absente ou est l'accueil).
  if (!sourceUrl || urlKey(sourceUrl) === urlKey(ctx.home.url)) {
    for (const d of devices) {
      const hit = R.images.get(`${d}|${category}`);
      if (hit) return hit;
    }
  }
  return undefined;
}

/** Ajoute à une preuve la capture d'écran réelle et sa position dans le DOM. */
export function withShot(
  ctx: RuleContext,
  items: EvidenceDraft[],
  category: ShotCategory,
  opts: { sourceUrl?: string; device?: RenderDevice; position?: string } = {},
): EvidenceDraft[] {
  const image = findImage(ctx, category, opts.sourceUrl, opts.device);
  if (!image) return items;
  return items.map((item) => ({
    ...item,
    image: item.image ?? image.url,
    device: item.device ?? image.device,
    selector: item.selector ?? (image.selector !== 'viewport' ? image.selector : undefined),
    position:
      item.position ??
      `${opts.position ?? SHOT_LABEL[category]} · ${image.device === 'mobile' ? 'mobile 390 px' : 'bureau 1280 px'}${image.selector !== 'viewport' ? ` · ${image.selector}` : ''}`,
  }));
}

interface MakeOptions {
  /** Force l'état (ex. « non_verifiable »). */
  state?: CriterionState;
  /** Capture réelle à joindre si la preuve n'a pas déjà été illustrée. */
  shot?: ShotCategory;
  sourceUrl?: string;
  device?: RenderDevice;
}

function make(
  ctx: RuleContext,
  id: string,
  earnedRaw: number,
  note: string,
  evidence: EvidenceDraft[],
  fallbackUrl: string,
  opts: MakeOptions = {},
): CriterionResult {
  const def = CRITERIA_BY_ID.get(id);
  if (!def) throw new Error(`Critère inconnu : ${id}`);
  let earned = opts.state === 'non_verifiable' ? 0 : clamp(Math.round(earnedRaw), 0, def.points);
  if (opts.state === 'non_verifiable') earned = 0;
  let ev: EvidenceDraft[] = evidence.length
    ? evidence
    : [
        {
          type: 'url',
          sourceUrl: fallbackUrl,
          extract:
            ctx.render?.mode === 'html_brut'
              ? 'Aucun élément correspondant détecté dans le HTML brut (contenu dynamique non rendu).'
              : 'Aucun élément correspondant détecté dans le DOM rendu des pages analysées.',
        },
      ];
  // Toute preuve doit être localisable : on joint la capture réelle (élément ciblé ou premier écran).
  if (opts.shot) {
    ev = withShot(ctx, ev, opts.shot, { sourceUrl: opts.sourceUrl ?? fallbackUrl, device: opts.device });
  } else if (evidence.length === 0 && ev[0]) {
    ev = withShot(ctx, ev, 'premier-ecran', { sourceUrl: fallbackUrl, device: opts.device });
  }
  return {
    criterionId: id,
    state: opts.state ?? stateFor(earned, def.points),
    earned,
    max: def.points,
    recoverable: (opts.state ?? stateFor(earned, def.points)) === 'non_verifiable' ? 0 : def.points - earned,
    note,
    evidence: ev.slice(0, 3).map((e) => ({ ...e, extract: truncate(e.extract, 280) })),
  };
}

const ev = (sourceUrl: string, extract: string, type: EvidenceDraft['type'] = 'texte'): EvidenceDraft => ({
  type,
  sourceUrl,
  extract,
});

/** Fusionne les témoignages des deux appareils : garde la version la mieux documentée. */
export function dedupeTestimonials(items: TestimonialSignals[]): TestimonialSignals[] {
  const rank = (t: TestimonialSignals) =>
    (t.author && t.role ? 4 : t.author ? 2 : 0) + (t.date ? 2 : 0) + (t.hasPhoto ? 2 : 0) + (t.externalLinks.length ? 1 : 0) + (t.hasVideo ? 1 : 0);
  const map = new Map<string, TestimonialSignals>();
  for (const t of items) {
    const key = `${urlKey(t.pageUrl)}|${normalizeWhitespace(t.quote).toLowerCase().slice(0, 90)}|${(t.author ?? '').toLowerCase()}`;
    const prev = map.get(key);
    if (!prev || rank(t) > rank(prev)) map.set(key, t);
  }
  return Array.from(map.values());
}

/** Fusionne les logos des deux appareils (même nom, même lien). */
function dedupeLogos(items: LogosSignals[]): LogosSignals[] {
  const map = new Map<string, LogosSignals>();
  for (const l of items) {
    const key = `${l.name.toLowerCase()}|${l.href ?? ''}`;
    const prev = map.get(key);
    if (!prev || (l.href && !prev.href)) map.set(key, l);
  }
  return Array.from(map.values());
}

export function dedupeRatings(items: { text: string; pageUrl: string; device?: RenderDevice }[]): { text: string; pageUrl: string; device?: RenderDevice }[] {
  const seen = new Set<string>();
  const out: { text: string; pageUrl: string; device?: RenderDevice }[] = [];
  for (const r of items) {
    const key = `${urlKey(r.pageUrl)}|${r.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

export function validLink(ctx: RuleContext, re: RegExp): LinkCheck | undefined {
  return ctx.links.find((l) => typeof l.status === 'number' && l.status >= 200 && l.status < 400 && re.test(new URL(l.url).pathname));
}

export function anyAnchor(ctx: RuleContext, re: RegExp): AnchorInfo | undefined {
  return ctx.anchors.find((a) => !a.external && re.test(a.pathname));
}

export function pageWithRole(ctx: RuleContext, role: PageRole): PageDoc | undefined {
  return ctx.pages.find((p) => p.role === role);
}

export function testimonialEvidence(ctx: RuleContext, t: TestimonialSignals, prefix = ''): EvidenceDraft {
  const who = [t.author, t.role].filter(Boolean).join(', ');
  const base = ev(
    t.pageUrl,
    `${prefix}« ${truncate(t.quote, 130)} »${who ? ` — ${who}` : ' — sans attribution'}`,
  );
  return withShot(ctx, [base], 'temoignage', { sourceUrl: t.pageUrl, device: t.device })[0];
}

/* ----------------------------- Signaux dérivés ----------------------------- */

export const CASE_PATH_RE = /(cas[-_]?clients?|etudes?[-_]?de[-_]?cas|case[-_]?stud|customer[-_]?stor|success[-_]?stor|realisations|réalisations)/i;
const CASE_BLOCK_TOKEN_RE = /(?:^|[-_])(case|study|etude|étude|success|story|resultat|résultat|realisation|réalisation)(?:[-_]|$)/i;
const RESULT_NUMBER_RE =
  /(\d[\d\s\u00a0\u202f.,]*\s*%|\d[\d\s\u00a0\u202f.,]*\s*(?:€|k€|k\$|\$|£)|\b[×x]\s?\d+(?:[.,]\d+)?\b|\ben\s+\d+\s+(?:jours?|semaines?|mois|points)\b|\+\s?\d+\s*(?:%|points?|heures?|jours?))/i;

export interface CaseBlock {
  pageUrl: string;
  extract: string;
  /** Date trouvée dans le bloc (étude de cas datée), sinon null. */
  date: Date | null;
  device?: RenderDevice;
}

export function caseStudyBlocks(ctx: RuleContext): CaseBlock[] {
  const blocks: CaseBlock[] = [];
  const seen = new Set<string>();
  for (const page of ctx.pages) {
    const $ = page.$;
    const push = (url: string, text: string) => {
      const clean = normalizeWhitespace(text);
      if (clean.length < 25) return;
      const key = `${url}|${clean.slice(0, 60)}`;
      if (seen.has(key)) return;
      seen.add(key);
      blocks.push({ pageUrl: url, extract: truncate(clean, 200), date: findDate(clean, ctx.now)?.date ?? null, device: page.render?.device });
    };

    // 1. Blocs explicites (article, section « case study »…) contenant un résultat chiffré.
    const candidates = $('article, section, div').toArray().filter((el) => {
      const tokens = `${$(el).attr('class') ?? ''} ${$(el).attr('id') ?? ''}`.split(/\s+/);
      if (!tokens.some((t) => t && CASE_BLOCK_TOKEN_RE.test(t))) return false;
      if ($(el).closest('nav, footer').length > 0) return false;
      const text = normalizeWhitespace($(el).text());
      return text.length >= 25 && text.length <= 1400 && RESULT_NUMBER_RE.test(text);
    });
    const deepest = candidates.filter((el) => !candidates.some((o) => o !== el && $.contains(el, o)));
    for (const el of deepest) {
      const text = normalizeWhitespace($(el).text());
      if ($(el).find('h1, h2, h3, h4, strong').length > 0) push(page.url, text);
    }

    // 2. Page « cas clients » : chaque sous-section chiffrée, sinon la page elle-même.
    if (page.role === 'cas-clients' && RESULT_NUMBER_RE.test(page.contentText)) {
      const sections = $('article, section').toArray().filter((el) => {
        const text = normalizeWhitespace($(el).text());
        return text.length >= 60 && $(el).find('h2, h3, h4').length > 0 && RESULT_NUMBER_RE.test(text);
      });
      if (sections.length >= 1) {
        for (const el of sections) push(page.url, normalizeWhitespace($(el).text()));
      } else {
        push(page.url, page.contentText);
      }
    }

    // 3. Cartes de récit client liées (lien vers une étude de cas) avec titre et résultat chiffré,
    // y compris sur une page « clients » (ex. grille de customer stories).
    const storyAnchors = $('a[href]').toArray().filter((a) => {
      if ($(a).closest('nav, footer, header').length > 0) return false;
      const href = resolveHref(page.url, $(a).attr('href'));
      if (!href || !CASE_PATH_RE.test(href.pathname)) return false;
      const text = normalizeWhitespace($(a).text());
      return text.length >= 25 && text.length <= 1400 && RESULT_NUMBER_RE.test(text) && $(a).find('h2, h3, h4, h5, strong').length > 0;
    });
    for (const a of storyAnchors) push(page.url, normalizeWhitespace($(a).text()));
  }
  return blocks;
}

export const REVIEW_PLATFORM_RE =
  /(trustpilot\.com|g2\.com|capterra\.com|producthunt\.com|linkedin\.com|crunchbase\.com|societe\.com|app\.apple\.com|play\.google\.com|google\.com\/maps|reviews\.io|feefo\.com|pappers\.fr)/i;

/* -------------------------- Identifiants légaux --------------------------- */

export interface LegalId {
  key: string;
  label: string;
  pageUrl: string;
  extract: string;
}

const LEGAL_PATTERNS: { key: string; label: string; re: RegExp }[] = [
  {
    key: 'forme',
    label: 'forme juridique',
    re: /\b(SASU?|SARL|EURL|SELARL)\b|\bSA\b(?=\s+au\s+capital)|soci[ée]t[ée]\s+anonyme|auto[- ]entrepreneur|entreprise\s+individuelle/i,
  },
  {
    key: 'immatriculation',
    label: 'immatriculation (RCS/SIREN/SIRET)',
    re: /\b(?:RCS|SIREN|SIRET)\b[^.\n]{0,40}?\d{3}[\s\d]{5,12}\d\b|\b\d{3}\s\d{3}\s\d{3}\b/,
  },
  {
    key: 'capital',
    label: 'capital social',
    re: /capital\s+(?:social\s+)?(?:de\s+)?[\d\s\u00a0.,]+\s*(?:€|euros?)/i,
  },
  {
    key: 'adresse',
    label: 'adresse postale',
    re: /\b\d{1,4}\s?(?:bis\s|ter\s)?(?:rue|avenue|av\.|boulevard|bd|place|impasse|chemin|route|all[ée]e|quai|passage)\b|\b\d{5}\s+[A-ZÉÀ][a-zà-ÿ]+/,
  },
  {
    key: 'responsable',
    label: 'responsable de la publication',
    re: /(directeur|directrice|responsable)\s+de\s+la\s+publication|repr[ée]sentant\s+l[ée]gal/i,
  },
  {
    key: 'tva',
    label: 'numéro de TVA',
    re: /\bFR\s?\d{2}\s?\d{9}\b|TVA\s+intracommunautaire/i,
  },
];

export function legalIdentifiers(pages: PageDoc[]): LegalId[] {
  const found: LegalId[] = [];
  const used = new Set<string>();
  for (const page of pages) {
    const text = normalizeWhitespace(page.text);
    for (const pattern of LEGAL_PATTERNS) {
      if (used.has(pattern.key)) continue;
      const match = text.match(pattern.re);
      if (match && match.index !== undefined) {
        used.add(pattern.key);
        found.push({
          key: pattern.key,
          label: pattern.label,
          pageUrl: page.url,
          extract: excerpt(text, match.index, 120),
        });
      }
    }
  }
  return found;
}

export const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;

/* --------------------------------- Stats ---------------------------------- */

const STAT_RE =
  /(\d[\d\s\u00a0\u202f.,]*\d|\d)\s*([kKmM])?\s*\+?\s*(clients?|customers?|utilisateurs?|users?|entreprises?|companies|businesses|soci[ée]t[ée]s?|[ée]quipes?|teams?|marques?|brands?|pays|countries|abonn[ée]s|subscribers?|sites?|comptes?|accounts?|projets?|projects?|reviews?|avis)\.?\b/gi;

const UNIT_MAP: Record<string, string> = {
  client: 'clients', clients: 'clients', customer: 'clients', customers: 'clients',
  utilisateur: 'utilisateurs', utilisateurs: 'utilisateurs', user: 'utilisateurs', users: 'utilisateurs',
  entreprise: 'entreprises', entreprises: 'entreprises', company: 'entreprises', companies: 'entreprises', business: 'entreprises', businesses: 'entreprises',
  'société': 'entreprises', 'sociétés': 'entreprises', societe: 'entreprises', societes: 'entreprises',
  'équipe': 'équipes', equipe: 'équipes', 'équipes': 'équipes', equipes: 'équipes', team: 'équipes', teams: 'équipes',
  marque: 'marques', marques: 'marques', brand: 'marques', brands: 'marques',
  pays: 'pays', country: 'pays', countries: 'pays',
  'abonné': 'abonnés', 'abonnés': 'abonnés', abonnes: 'abonnés', subscriber: 'abonnés', subscribers: 'abonnés',
  site: 'sites', sites: 'sites',
  compte: 'comptes', comptes: 'comptes', account: 'comptes', accounts: 'comptes',
  projet: 'projets', projets: 'projets', project: 'projets', projects: 'projets',
  review: 'avis', reviews: 'avis', avis: 'avis',
};

/** Convertit « 2,500,000 », « 2 500 », « 500 » + suffixe K/M en nombre. */
function parseStatNumber(raw: string, suffix: string | undefined): number {
  let s = raw.replace(/[\s\u00a0\u202f]/g, '');
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma !== -1 && lastDot !== -1) {
    // Le dernier séparateur est le décimal.
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastComma !== -1) {
    s = s.length - lastComma - 1 === 3 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (lastDot !== -1) {
    s = s.length - lastDot - 1 === 3 ? s.replace(/\./g, '') : s;
  }
  let value = Number(s);
  if (!Number.isFinite(value)) return NaN;
  if (suffix === 'k' || suffix === 'K') value *= 1_000;
  if (suffix === 'm' || suffix === 'M') value *= 1_000_000;
  return value;
}

export interface StatClaim {
  unit: string;
  value: number;
  pageUrl: string;
  extract: string;
}

export function statClaims(pages: PageDoc[]): StatClaim[] {
  const claims: StatClaim[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    STAT_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = STAT_RE.exec(page.contentText)) !== null) {
      const value = Math.round(parseStatNumber(match[1], match[2]));
      if (!Number.isFinite(value) || value <= 0) continue;
      // « Fortune 20 companies », quotas de plans (« Unlimited members 2 teams »), palmarès : pas des chiffres publics d'entreprise.
      const before = page.contentText.slice(Math.max(0, match.index - 40), match.index);
      if (/(?:fortune|top|classement|ranking|palmar[èe]s)\s*$/i.test(before)) continue;
      if (/(?:up to|jusqu['’]?[àa]|max(?:imum)?|limit[ée]?|limite)\s*$/i.test(before)) continue;
      if (/(?:unlimited\s+)?(?:members?|membres?|issues?|tickets?|projects?|workspaces?|guests?|invoices?|factures?|submissions?|seats?|si[èe]ges?|bo[îi]tes?)\b/i.test(before)) continue;
      // Quotas de plans : « 5 projects and 5 seats », « 2 teams 250 issues », « 1 Project ✓ 2 Seats ».
      const after = page.contentText.slice(match.index + match[0].length, match.index + match[0].length + 36);
      if (/(?:and\s+\d+\s+)?(?:seats?|si[èe]ges?|members?|membres?|issues?|tickets?|projects?|workspaces?|guests?|invoices?|factures?|submissions?|forms?|per month|\/mois|par mois)\b/i.test(after)) continue;
      const unitKey = match[3].toLowerCase();
      const unit = UNIT_MAP[unitKey] ?? unitKey;
      const key = `${unit}|${value}`;
      if (seen.has(key)) continue;
      seen.add(key);
      claims.push({ unit, value, pageUrl: page.url, extract: excerpt(page.contentText, match.index, 70) });
    }
  }
  return claims;
}

/* ------------------------------- Règles v1 -------------------------------- */

export function evaluateRules(ctx: RuleContext): CriterionResult[] {
  const { home, pages, signals, anchors, links, now } = ctx;
  const allTestimonials = dedupeTestimonials(signals.flatMap((s) => s.testimonials));
  const homeSignals = signals.filter((s) => s.page.url === home.url || s.page.role === 'accueil');
  const homeSig = homeSignals.find((s) => s.page.render?.device === 'desktop') ?? homeSignals[0] ?? signals[0];
  const allLogos: LogosSignals[] = dedupeLogos(signals.flatMap((s) => s.logos));
  const allRatings = dedupeRatings(signals.flatMap((s) => s.ratings));
  const allVideos = signals.flatMap((s) => s.videos);
  const allEmbeds = signals.flatMap((s) => s.embeds);
  const allVisualProofs = signals.flatMap((s) => s.visualProofs);
  const allText = normalizeWhitespace(pages.map((p) => p.text).join(' '));
  const homeUrl = home.url;
  const caseBlocks = caseStudyBlocks(ctx);
  const R = ctx.render;
  const mk = (id: string, earnedRaw: number, note: string, evidence: EvidenceDraft[], fallbackUrl: string, opts?: MakeOptions) =>
    make(ctx, id, earnedRaw, note, evidence, fallbackUrl, opts);
  const validCaseLinks = links.filter((l) => typeof l.status === 'number' && l.status >= 200 && l.status < 400 && CASE_PATH_RE.test(new URL(l.url).pathname));
  const legal = legalIdentifiers(pages);
  const stats = statClaims(pages);
  const homeTests = dedupeTestimonials(homeSignals.flatMap((s) => s.testimonials));
  const homeAttributed = homeTests.filter((t) => t.author && t.role);
  const results: CriterionResult[] = [];

  /* ------------------------------ Preuve visible ------------------------------ */

  // PV1 — preuve avant le premier défilement (5)
  {
    const variants: { device: RenderDevice; pageUrl: string; firstScreenRatio: number | null; firstProofInViewport?: boolean | null }[] = R?.homeVariants?.length
      ? R.homeVariants
      : [{ device: homeSig?.page.render?.device ?? 'desktop', pageUrl: homeUrl, firstScreenRatio: homeSig?.firstScreenRatio ?? null }];
    const measured = variants.filter((v) => v.firstProofInViewport !== null && v.firstProofInViewport !== undefined);
    const useViewportMeasure = R && R.mode !== 'html_brut' && measured.length > 0;
    const inViewport = measured.some((v) => v.firstProofInViewport === true);
    const withRatio = variants.filter((v) => v.firstScreenRatio !== null).sort((a, b) => (a.firstScreenRatio ?? 1) - (b.firstScreenRatio ?? 1) || (a.device === 'desktop' ? -1 : 1));
    const best = (inViewport ? measured.find((v) => v.firstProofInViewport === true) : undefined) ?? withRatio[0] ?? variants[0];
    const bestSig = signals.find((s) => s.page.url === best.pageUrl && (s.page.render?.device ?? 'desktop') === best.device) ?? homeSig;
    const ratio = best?.firstScreenRatio ?? null;
    const bestTests = bestSig?.testimonials ?? [];
    const bestRatings = bestSig?.ratings ?? [];
    const bestLogos = bestSig?.logos ?? [];
    const firstProofEv: EvidenceDraft[] = [];
    let shotCat: ShotCategory = 'premier-ecran';
    const devLabel = best.device === 'mobile' ? 'mobile' : 'bureau';
    if (bestTests[0]) {
      firstProofEv.push(withShot(ctx, [ev(homeUrl, `Témoignage en page d'accueil : « ${truncate(bestTests[0].quote, 150)} »`)], 'temoignage', { sourceUrl: best.pageUrl, device: best.device })[0]);
      shotCat = 'temoignage';
    } else if (bestRatings[0]) {
      firstProofEv.push(withShot(ctx, [ev(homeUrl, `Note affichée : ${bestRatings[0].text}`)], 'note', { sourceUrl: best.pageUrl, device: best.device })[0]);
      shotCat = 'note';
    } else if (bestLogos.length >= 2) {
      firstProofEv.push(withShot(ctx, [ev(homeUrl, `Section logos : ${bestLogos.slice(0, 4).map((l) => l.name).join(', ')}`)], 'logos', { sourceUrl: best.pageUrl, device: best.device })[0]);
      shotCat = 'logos';
    } else if (ratio !== null) {
      const marker = home.contentText.match(/(ils nous font confiance|ils en parlent|t[ée]moignages?|avis clients?|rejoints par|wall of love|trusted by)/i);
      if (marker && marker.index !== undefined) firstProofEv.push(ev(homeUrl, excerpt(home.contentText, marker.index, 140)));
    }
    const hasProofHome = bestTests.length > 0 || bestRatings.length > 0 || bestLogos.length >= 2 || ratio !== null;
    const shotOpts: MakeOptions = { shot: shotCat, sourceUrl: best.pageUrl, device: best.device };
    if (!hasProofHome) {
      results.push(
        mk(
          'pv.preuve-premier-ecran',
          0,
          allTestimonials.length > 0
            ? "Des témoignages existent, mais pas sur la page d'accueil. Ajoutez-en un visibles dès l'arrivée."
            : "Aucune preuve sociale détectée sur la page d'accueil rendue.",
          [],
          homeUrl,
          { shot: 'premier-ecran', sourceUrl: best.pageUrl, device: best.device },
        ),
      );
    } else if (useViewportMeasure) {
      if (inViewport) {
        const proofDev = measured.find((v) => v.firstProofInViewport === true)?.device;
        results.push(
          mk('pv.preuve-premier-ecran', 5, `Preuve visible sans défiler dans le premier écran (mesuré dans le navigateur, version ${proofDev === 'mobile' ? 'mobile' : 'bureau'}).`, firstProofEv, homeUrl, shotOpts),
        );
      } else {
        results.push(
          mk('pv.preuve-premier-ecran', 3, "Une preuve existe sur l'accueil, mais elle est placée sous le premier écran : le visiteur doit défiler pour la voir.", firstProofEv, homeUrl, shotOpts),
        );
      }
    } else if (ratio !== null && ratio <= 0.45) {
      results.push(mk('pv.preuve-premier-ecran', 5, `Preuve visible dans le premier écran (position ${Math.round(ratio * 100)} % du contenu, version ${devLabel}).`, firstProofEv, homeUrl, shotOpts));
    } else if (ratio !== null) {
      results.push(mk('pv.preuve-premier-ecran', 3, `Une preuve existe sur l'accueil, mais elle arrive plus bas (position ${Math.round(ratio * 100)} % du contenu, version ${devLabel}).`, firstProofEv, homeUrl, shotOpts));
    } else {
      results.push(mk('pv.preuve-premier-ecran', 3, "Preuve présente sur l'accueil, position exacte non déterminée.", firstProofEv, homeUrl, shotOpts));
    }
  }

  // PV2 — preuves près des appels à l'action (4)
  {
    const tests = homeSig?.testimonials ?? [];
    const ctas = homeSig?.ctas ?? [];
    const near = tests.filter((t) => t.nearCta);
    const ratings = homeSig?.ratings ?? [];
    if (tests.length === 0 && ratings.length === 0) {
      results.push(mk('pv.temoignages-pres-cta', 0, ctas.length > 0
        ? "Des boutons d'action existent, mais aucun témoignage à côté sur la page d'accueil."
        : "Ni bouton d'action ni témoignage détectés sur la page d'accueil.", [], homeUrl));
    } else if (near.length > 0) {
      results.push(mk('pv.temoignages-pres-cta', 4, "Un témoignage est placé près d'un bouton d'action.", [testimonialEvidence(ctx, near[0], 'Près du bouton : ')], homeUrl));
    } else if (tests.length > 0) {
      results.push(mk('pv.temoignages-pres-cta', ctas.length > 0 ? 3 : 2, ctas.length > 0
        ? "Des témoignages et des boutons existent, mais ils sont éloignés dans la page."
        : "Des témoignages existent, mais aucun bouton d'action clair n'a été repéré.", [testimonialEvidence(ctx, tests[0])], homeUrl));
    } else {
      results.push(mk('pv.temoignages-pres-cta', ctas.length > 0 ? 3 : 1,
        "Une note chiffrée est affichée, mais aucun témoignage écrit près du bouton d'action.",
        withShot(ctx, [ev(homeUrl, `Note affichée : ${ratings[0].text}`)], 'note', { sourceUrl: ratings[0].pageUrl, device: ratings[0].device }), homeUrl));
    }
  }

  // PV3 — formats de preuve variés (7)
  {
    const formats: { label: string; sample: EvidenceDraft }[] = [];
    const textT = allTestimonials[0];
    if (textT) formats.push({ label: 'citation écrite', sample: testimonialEvidence(ctx, textT) });
    const videoProof = allVideos.find((v) => v.inProof) ?? allVideos[0];
    if (videoProof) {
      const pageUrl = signals.find((s) => s.videos.some((v) => v.src === videoProof.src))?.page.url ?? homeUrl;
      formats.push({ label: 'vidéo', sample: ev(pageUrl, `Vidéo intégrée : ${videoProof.src}`) });
    }
    if (allLogos.length >= 2) {
      formats.push({
        label: 'logos clients',
        sample: withShot(ctx, [ev(allLogos[0].pageUrl, `Logos : ${allLogos.slice(0, 4).map((l) => l.name).join(', ')}`)], 'logos', { sourceUrl: allLogos[0].pageUrl, device: allLogos[0].device })[0],
      });
    }
    if (allRatings.length > 0) {
      formats.push({
        label: 'note chiffrée',
        sample: withShot(ctx, [ev(allRatings[0].pageUrl, allRatings[0].text)], 'note', { sourceUrl: allRatings[0].pageUrl, device: allRatings[0].device })[0],
      });
    }
    if (caseBlocks.length > 0 || validCaseLinks.length > 0) {
      const sample = caseBlocks[0]
        ? withShot(ctx, [ev(caseBlocks[0].pageUrl, caseBlocks[0].extract)], 'etudes', { sourceUrl: caseBlocks[0].pageUrl, device: caseBlocks[0].device })[0]
        : ev(validCaseLinks[0].url, `Étude de cas liée : ${validCaseLinks[0].url}`, 'url');
      formats.push({ label: 'étude de cas', sample });
    }
    if (allEmbeds.length > 0) {
      const e = allEmbeds[0];
      formats.push({ label: `avis embarqué (${e.platform})`, sample: ev(e.pageUrl, `Avis embarqué : ${e.src}`, 'url') });
    }
    if (allVisualProofs.length > 0) {
      const v = allVisualProofs[0];
      formats.push({
        label: 'preuve visuelle',
        sample: withShot(ctx, [ev(v.pageUrl, `Preuve visuelle : ${v.label} — texte non lisible automatiquement.`)], 'premier-ecran', { sourceUrl: v.pageUrl, device: v.device })[0],
      });
    }
    const n = formats.length;
    const earned = n >= 3 ? 7 : n === 2 ? 4 : n === 1 ? 2 : 0;
    const note = n === 0
      ? "Aucun format de preuve détecté."
      : `${n} format${n > 1 ? 's' : ''} détecté${n > 1 ? 's' : ''} : ${formats.map((f) => f.label).join(', ')}.`;
    results.push(mk('pv.formats-variés', earned, note, formats.map((f) => f.sample), homeUrl));
  }

  // PV4 — lisibilité mobile (13) : mesures réelles dans le navigateur (390×844)
  {
    if (R && R.mode !== 'html_brut') {
      const metrics = R.mobileMetrics;
      const homeMobile = signals.find((s) => s.page.render?.device === 'mobile' && (s.page.role === 'accueil' || s.page.url === homeUrl))?.page ?? home;
      const viewport = homeMobile.viewport ?? home.viewport ?? '';
      const viewportOk = /width\s*=\s*device-width/i.test(viewport);
      if (!metrics) {
        results.push(
          mk('pv.lisibilite-mobile', 0, 'La version mobile (390×844) n’a pas pu être rendue : la lisibilité mobile n’est pas vérifiable.', [], homeUrl, {
            state: 'non_verifiable',
            shot: 'premier-ecran',
          }),
        );
      } else {
        const sizes = metrics.proofFontSource === 'preuve' ? metrics.proofFontSizes : metrics.paragraphFontSizes;
        const minFont = sizes.length ? Math.min(...sizes) : null;
        const fontOk = minFont !== null && minFont >= 14;
        const overflowOk = metrics.horizontalOverflow <= 2;
        const contrastOk = metrics.contrast.failures.length === 0;
        const tapsOk = metrics.smallTapTargets.count === 0;
        const checks = [viewportOk, fontOk, overflowOk, contrastOk, tapsOk].filter(Boolean).length;
        const earned = [0, 3, 5, 8, 10, 13][checks] ?? 0;
        const noteParts: string[] = [
          `Mesures réelles en mobile 390×844 : viewport ${viewportOk ? 'présent' : 'absent'}`,
          `police du texte de preuve ${minFont !== null ? `${minFont} px (${metrics.proofFontSource === 'preuve' ? 'témoignages' : 'paragraphes'})` : 'non mesurée'}`,
          metrics.horizontalOverflow > 2 ? `débordement horizontal de ${metrics.horizontalOverflow} px` : 'aucun débordement horizontal',
          metrics.contrast.failures.length > 0
            ? `${metrics.contrast.failures.length} texte(s) sous le contraste minimal (${metrics.contrast.failures[0].ratio}:1, « ${truncate(metrics.contrast.failures[0].text, 40)} »)`
            : 'contraste du texte conforme',
          metrics.smallTapTargets.count > 0 ? `${metrics.smallTapTargets.count} cible(s) tactile(s) sous 40 px` : 'cibles tactiles assez grandes',
        ];
        const evidence: EvidenceDraft[] = [];
        if (metrics.proofFontElement) {
          evidence.push({
            type: 'capture',
            sourceUrl: R.mobileUrl ?? homeUrl,
            extract: `Texte de preuve mesuré à ${minFont ?? '?'} px (${metrics.proofFontSource === 'preuve' ? 'citations / avis' : 'paragraphes principaux'}).`,
            selector: metrics.proofFontElement,
          });
        }
        if (metrics.horizontalOverflow > 2) {
          evidence.push({
            type: 'capture',
            sourceUrl: R.mobileUrl ?? homeUrl,
            extract: `Débordement horizontal de ${metrics.horizontalOverflow} px depuis : ${metrics.overflowElements.slice(0, 3).join(', ') || 'élément non identifié'}.`,
          });
        }
        if (metrics.contrast.failures.length > 0) {
          const f = metrics.contrast.failures[0];
          evidence.push({
            type: 'capture',
            sourceUrl: R.mobileUrl ?? homeUrl,
            extract: `Contraste insuffisant ${f.ratio}:1 (${f.color} sur ${f.background}) pour « ${truncate(f.text, 60)} ».`,
          });
        }
        if (metrics.smallTapTargets.count > 0) {
          evidence.push({
            type: 'capture',
            sourceUrl: R.mobileUrl ?? homeUrl,
            extract: `Cibles tactiles sous 40 px : ${metrics.smallTapTargets.samples.slice(0, 3).join(' ; ')}.`,
          });
        }
        if (!viewportOk) {
          evidence.push({ type: 'capture', sourceUrl: homeMobile.url, extract: 'Balise viewport absente ou sans width=device-width dans le DOM rendu.', selector: 'head > meta[name="viewport"]' });
        }
        if (metrics.proofFontSource === 'preuve') {
          const avg = allTestimonials.length
            ? Math.round(allTestimonials.reduce((sum, t) => sum + t.quote.length, 0) / allTestimonials.length)
            : null;
          if (avg !== null) noteParts.push(`longueur moyenne des citations : ${avg} caractères`);
        }
        results.push(mk('pv.lisibilite-mobile', earned, `${noteParts.join(' ; ')}.`, evidence, homeUrl, { shot: 'lisibilite', sourceUrl: R.mobileUrl ?? homeUrl, device: 'mobile' }));
      }
    }
  }
  if (!(R && R.mode !== 'html_brut')) {
    // Repli HTML brut (ou mode de test hors navigateur) : heuristiques vérifiables sur le HTML.
    const viewport = home.viewport ?? '';
    const viewportOk = /width\s*=\s*device-width/i.test(viewport);
    let earned = viewportOk ? 4 : 0;
    const evidence: EvidenceDraft[] = [];
    if (viewportOk) evidence.push(ev(homeUrl, `<meta name="viewport" content="${viewport}">`, 'capture'));
    else evidence.push(ev(homeUrl, "Balise viewport absente ou sans width=device-width.", 'capture'));

    let quoteNote = 'Aucun témoignage pour évaluer la longueur des citations.';
    if (allTestimonials.length > 0) {
      const avg = Math.round(allTestimonials.reduce((sum, t) => sum + t.quote.length, 0) / allTestimonials.length);
      if (avg <= 300) earned += 5;
      else if (avg <= 420) earned += 3;
      else earned += 1;
      quoteNote = `Longueur moyenne des citations : ${avg} caractères.`;
      evidence.push(ev(allTestimonials[0].pageUrl, `Citation de ${allTestimonials[0].quote.length} caractères : « ${truncate(allTestimonials[0].quote, 100)} »`));
    }
    const hidden = allTestimonials.some((t) => t.hidden);
    if (!hidden) earned += 3;
    const note = `Viewport mobile ${viewportOk ? 'présent' : 'absent'}. ${quoteNote} ${hidden ? 'Une preuve est masquée en CSS.' : 'Aucune preuve masquée.'}${R ? ' Lecture partielle (HTML brut, contenu dynamique non rendu) : mesures mobiles réelles indisponibles.' : ''}`;
    results.push(mk('pv.lisibilite-mobile', earned, note, evidence, homeUrl));
  }

  /* ------------------------------ Preuves réelles ------------------------------ */

  // PR1 — témoignages nominatifs (14) : nominatif > anonyme > logo seul
  {
    const attributed = allTestimonials.filter((t) => t.author && t.role);
    const named = allTestimonials.filter((t) => t.author && !t.role);
    const anonymous = allTestimonials.filter((t) => !t.author);
    let earned = 0;
    let note: string;
    if (attributed.length >= 3) {
      earned = 14;
      note = `${attributed.length} témoignages nominatifs (nom et fonction ou entreprise)${homeAttributed.length ? `, dont ${homeAttributed.length} sur l'accueil` : ''}.`;
    } else if (attributed.length === 2) {
      earned = 11;
      note = `2 témoignages nominatifs${homeAttributed.length ? `, dont ${homeAttributed.length} sur l'accueil` : ''}. Ajoutez-en un troisième.`;
    } else if (attributed.length === 1) {
      earned = 8;
      note = `Un témoignage nominatif${homeAttributed.length ? ' sur l’accueil' : ''}. Ajoutez-en au moins deux autres avec nom, fonction et entreprise.`;
    } else if (named.length >= 1) {
      earned = 5;
      note = `Des noms sont cités (${named.length}), mais la fonction ou l'entreprise manque : preuve anonyme pour un lecteur.`;
    } else if (anonymous.length >= 1) {
      earned = 3;
      note = `${anonymous.length} citation${anonymous.length > 1 ? 's' : ''} anonyme${anonymous.length > 1 ? 's' : ''} sans nom : une preuve nominative est plus crédible.`;
    } else {
      note = "Aucun témoignage nominatif détecté.";
    }
    results.push(mk('pr.temoignages-nominatifs', earned, note, attributed.concat(named).slice(0, 3).map((t) => testimonialEvidence(ctx, t)), homeUrl));
  }

  // PR2 — preuve vérifiable (6) : liens externes testés + avis embarqués de plateformes reconnues
  {
    const hrefs = new Set<string>();
    for (const t of allTestimonials) t.externalLinks.forEach((h) => hrefs.add(h));
    for (const a of anchors) if (a.external && REVIEW_PLATFORM_RE.test(a.host + a.pathname)) hrefs.add(a.url);
    const hrefList = Array.from(hrefs).sort();
    const statusOf = (href: string): number | 'erreur' | undefined => R?.externalStatus.get(href);
    const isOk = (s: number | 'erreur' | undefined) => typeof s === 'number' && s >= 200 && s < 400;
    const isBroken = (s: number | 'erreur' | undefined) => typeof s === 'number' && (s === 404 || s === 410 || s >= 500);
    const isBlocked = (s: number | 'erreur' | undefined) =>
      typeof s === 'number' && [401, 403, 405, 429, 451, 999].includes(s);
    const hostOf = (href: string) => {
      try {
        return hostKey(new URL(href).hostname);
      } catch {
        return href;
      }
    };
    const embeddedPlatforms = Array.from(new Set(allEmbeds.map((e) => e.platform)));
    const embedDomains = embeddedPlatforms.map((p) => (p === 'twitter' ? 'twitter.com' : p === 'youtube' ? 'youtube.com' : `${p}.com`));
    const testedHrefs = hrefList.filter((h) => statusOf(h) !== undefined);
    const presentDomains = Array.from(new Set([...hrefList.filter((h) => !isBroken(statusOf(h))).map(hostOf), ...embedDomains])).sort();
    const okDomains = Array.from(new Set([...hrefList.filter((h) => statusOf(h) === undefined || isOk(statusOf(h))).map(hostOf), ...embedDomains])).sort();
    const reachableDomains = Array.from(new Set([...hrefList.filter((h) => isOk(statusOf(h))).map(hostOf), ...embedDomains])).sort();
    const brokenHrefs = hrefList.filter((h) => isBroken(statusOf(h)));
    const blockedHrefs = hrefList.filter((h) => isBlocked(statusOf(h)));
    let earned = 0;
    let note: string;
    if (okDomains.length >= 2) {
      earned = 6;
      note = reachableDomains.length > 0
        ? `${okDomains.length} sources vérifiables (${okDomains.slice(0, 4).join(', ')}), dont ${reachableDomains.length} confirmée${reachableDomains.length > 1 ? 's' : ''} joignable${reachableDomains.length > 1 ? 's' : ''} ou embarquée${reachableDomains.length > 1 ? 's' : ''}.`
        : `${okDomains.length} sources vérifiables (${okDomains.slice(0, 4).join(', ')}).`;
    } else if (okDomains.length === 1) {
      earned = 4;
      note = `Une seule source vérifiable (${okDomains[0]}). Ajoutez un deuxième lien externe ou une plateforme d'avis reconnue.`;
    } else if (presentDomains.length >= 2) {
      earned = 3;
      note = `${presentDomains.length} sources citées (${presentDomains.slice(0, 4).join(', ')}), mais aucune n’a pu être vérifiée automatiquement par HTTP.`;
    } else if (presentDomains.length === 1) {
      earned = 2;
      note = `Une source citée (${presentDomains[0]}), non vérifiée automatiquement.`;
    } else if (brokenHrefs.length > 0) {
      note = `Lien(s) externe(s) de preuve en erreur : ${brokenHrefs.slice(0, 2).join(', ')}.`;
    } else {
      note = "Aucun lien externe (LinkedIn, site du client, plateforme d'avis) ni avis embarqué reconnu.";
    }
    if (testedHrefs.length > 0 && earned > 0) {
      note += ` ${testedHrefs.length} lien(s) testé(s) : ${testedHrefs.filter((h) => isOk(statusOf(h))).length} joignable(s)`;
      if (blockedHrefs.length) note += `, ${blockedHrefs.length} protégé(s) contre les robots`;
      if (brokenHrefs.length) note += `, ${brokenHrefs.length} en erreur`;
      note += '.';
    }
    const evidence: EvidenceDraft[] = hrefList.slice(0, 3).map((href) => {
      const s = statusOf(href);
      const suffix = s === undefined ? 'non testé' : s === 'erreur' ? 'injoignable (erreur réseau)' : `HTTP ${s}`;
      return ev(href, `${href} — ${suffix}`, 'url');
    });
    for (const e of allEmbeds.slice(0, 2 - Math.min(2, evidence.length))) {
      evidence.push(ev(e.pageUrl, `Avis embarqué ${e.platform} : ${e.src}`, 'url'));
    }
    results.push(mk('pr.lien-verifiable', earned, note, evidence.slice(0, 3), homeUrl));
  }

  // PR3 — date des preuves (1)
  {
    const dated = allTestimonials.filter((t) => t.date);
    const total = allTestimonials.length;
    let earned = 0;
    let note: string;
    if (total === 0) {
      note = "Aucun témoignage détecté à dater.";
    } else if (dated.length === 0) {
      note = "Les témoignages ne portent aucune date.";
    } else {
      earned = 1;
      note = dated.length === total ? `Tous les témoignages sont datés (${dated.length}/${total}).` : `${dated.length} témoignages sur ${total} sont datés.`;
    }
    results.push(mk('pr.date', earned, note, dated.slice(0, 2).map((t) => testimonialEvidence(ctx, t, `Daté « ${t.dateText} » : `)), homeUrl));
  }

  // PR4 — photo, vidéo ou carte vidéo (2)
  {
    const videoProof = allVideos.some((v) => v.inProof) || allTestimonials.some((t) => t.hasVideo);
    const withPhoto = allTestimonials.filter((t) => t.hasPhoto);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (videoProof) {
      earned = 2;
      note = "Une vidéo ou une carte vidéo de témoignage est présente dans une section de clients.";
      const videoT = allTestimonials.find((t) => t.hasVideo);
      const video = allVideos.find((v) => v.inProof) ?? allVideos[0];
      const base = ev(videoT?.pageUrl ?? signals.find((s) => s.videos.some((v) => v.src === video?.src))?.page.url ?? homeUrl, `Vidéo de témoignage détectée : ${video?.src ?? 'vidéo intégrée'}.`, 'capture');
      evidence.push(videoT ? withShot(ctx, [base], 'temoignage', { sourceUrl: videoT.pageUrl, device: videoT.device })[0] : base);
    } else if (withPhoto.length >= 2) {
      earned = 2;
      note = `${withPhoto.length} témoignages accompagnés d'une photo.`;
      evidence.push(
        withShot(ctx, [ev(withPhoto[0].pageUrl, `Photo associée au témoignage de ${withPhoto[0].author ?? 'un client'}.`, 'capture')], 'temoignage', { sourceUrl: withPhoto[0].pageUrl, device: withPhoto[0].device })[0],
      );
    } else if (withPhoto.length === 1) {
      earned = 1;
      note = "Un témoignage avec photo. Ajoutez une photo ou une vidéo à un deuxième témoignage.";
      evidence.push(
        withShot(ctx, [ev(withPhoto[0].pageUrl, `Photo associée au témoignage de ${withPhoto[0].author ?? 'un client'}.`, 'capture')], 'temoignage', { sourceUrl: withPhoto[0].pageUrl, device: withPhoto[0].device })[0],
      );
    } else {
      note = "Aucune photo ni vidéo associée aux témoignages.";
    }
    results.push(mk('pr.photo-video', earned, note, evidence, homeUrl));
  }

  // PR5 — preuves visuelles (3) : capture de message/tweet dans une section clients, texte non lisible
  {
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (allVisualProofs.length > 0) {
      earned = 3;
      note = `${allVisualProofs.length} preuve${allVisualProofs.length > 1 ? 's' : ''} visuelle${allVisualProofs.length > 1 ? 's' : ''} (image${allVisualProofs.length > 1 ? 's' : ''} dans une section de clients) : texte non lisible automatiquement, preuve non vérifiée par nos règles.`;
      for (const v of allVisualProofs.slice(0, 2)) {
        evidence.push(withShot(ctx, [ev(v.pageUrl, `Preuve visuelle : ${v.label} (contexte : ${v.context}). Texte non lisible automatiquement.`)], 'temoignage', { sourceUrl: v.pageUrl, device: v.device })[0]);
      }
    } else {
      note = "Aucune image de preuve (capture de message, de tweet ou d'avis) détectée dans une section de clients.";
    }
    results.push(mk('pr.preuves-visuelles', earned, note, evidence, homeUrl, { shot: 'premier-ecran' }));
  }

  /* --------------------------------- Autorité -------------------------------- */

  // AO1 — logos clients (10) : logo cliquable > logo seul
  {
    const linked = allLogos.filter((l) => l.href);
    let earned = 0;
    let note: string;
    if (allLogos.length === 0) {
      note = "Aucun logo client détecté.";
    } else if (linked.length >= 3) {
      earned = 10;
      note = `${linked.length} logos clients sur ${allLogos.length} renvoient vers une page de preuve.`;
    } else if (linked.length === 2) {
      earned = 7;
      note = "Deux logos reliés à une preuve. Reliez aussi les autres.";
    } else if (linked.length === 1) {
      earned = 6;
      note = `${allLogos.length} logos affichés, un seul cliquable. Un logo seul vaut moins qu'un logo relié à une preuve.`;
    } else if (allLogos.length >= 3) {
      earned = 5;
      note = `${allLogos.length} logos affichés, aucun n'est relié à une preuve : un logo seul vaut moins qu'un témoignage.`;
    } else if (allLogos.length === 2) {
      earned = 3;
      note = "Deux logos affichés, aucun n'est relié à une preuve.";
    } else {
      earned = 1;
      note = "Un seul logo affiché, non relié à une preuve.";
    }
    const evidence: EvidenceDraft[] = linked
      .slice(0, 3)
      .map((l) => withShot(ctx, [ev(l.pageUrl, `Logo « ${l.name} » → ${l.href}`, 'url')], 'logos', { sourceUrl: l.pageUrl, device: l.device })[0]);
    if (evidence.length === 0 && allLogos.length > 0) {
      evidence.push(
        withShot(ctx, [ev(allLogos[0].pageUrl, `Logos sans lien : ${allLogos.slice(0, 5).map((l) => l.name).join(', ')}`)], 'logos', {
          sourceUrl: allLogos[0].pageUrl,
          device: allLogos[0].device,
        })[0],
      );
    }
    results.push(mk('ao.logos', earned, note, evidence, homeUrl, { shot: 'logos', sourceUrl: allLogos[0]?.pageUrl, device: allLogos[0]?.device }));
  }

  // AO2 — études de cas liées (2)
  {
    const casePage = pageWithRole(ctx, 'cas-clients');
    const anyCaseAnchor = anyAnchor(ctx, CASE_PATH_RE);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = caseBlocks
      .slice(0, 3)
      .map((b) => withShot(ctx, [ev(b.pageUrl, b.extract)], 'etudes', { sourceUrl: b.pageUrl, device: b.device })[0]);
    if (caseBlocks.length >= 1) {
      earned = 2;
      note = `${caseBlocks.length} études de cas chiffrées détectées.`;
    } else if (validCaseLinks.length > 0 || casePage) {
      earned = 1;
      note = "Des pages clients ou études de cas existent, mais sans résultat chiffré exploitable.";
      if (casePage) evidence.push(ev(casePage.url, `Page clients sans chiffre détecté : ${casePage.title || casePage.url}`, 'url'));
      if (validCaseLinks[0]) evidence.push(ev(validCaseLinks[0].url, `Lien étude de cas : ${validCaseLinks[0].url}`, 'url'));
    } else if (anyCaseAnchor) {
      earned = 1;
      note = "Un lien vers une étude de cas existe, mais la page n'a pas pu être analysée.";
      evidence.push(ev(anyCaseAnchor.pageUrl, `Lien « ${anyCaseAnchor.text || anyCaseAnchor.url} » vers ${anyCaseAnchor.url}`, 'url'));
    } else {
      note = "Aucune étude de cas liée ou chiffrée détectée.";
    }
    results.push(mk('ao.etudes-cas', earned, note, evidence, homeUrl));
  }

  // AO3 — presse ou certifications vérifiables (3)
  {
    const PRESS_SECTION_RE = /(ils parlent de nous|ils en parlent|vu dans|dans les m[ée]dias|as seen (?:in|on)|featured in|in the news|press mentions?|dans la presse)/i;
    const PRESS_TEXT_RE = /\b(?:presse|press|m[ée]dias|media)\b/i;
    const pressLinks = anchors.filter((a) => a.external && (PRESS_SECTION_RE.test(a.context) || PRESS_TEXT_RE.test(a.text)));
    const pressDomains = new Set<string>();
    const pressEvidence: EvidenceDraft[] = [];
    for (const a of pressLinks) {
      const host = hostKey(a.host);
      if (pressDomains.has(host)) continue;
      if (/linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|youtube\.com/i.test(a.host)) continue;
      pressDomains.add(host);
      pressEvidence.push(ev(a.pageUrl, `Mention presse : « ${a.text || a.url} » → ${a.url}`, 'url'));
    }
    const CERT_RE = /(ISO\s?\d{4,5}(?:-\d+)?|SOC\s?2(?:\s+Type\s+II)?|PCI[- ]?DSS|HDS|Qualiopi|Cyber Essentials|GDPR|RGPD)/gi;
    const certs = new Set<string>();
    const unlinkedCerts = new Set<string>();
    const certEvidence: EvidenceDraft[] = [];
    for (const page of pages) {
      CERT_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = CERT_RE.exec(page.text)) !== null) {
        const label = m[0].replace(/\s+/g, ' ').toUpperCase();
        if (certs.has(label)) continue;
        const linkedCert = anchors.find(
          (a) => !a.external && a.pageUrl === page.url && (new RegExp(label.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'), 'i').test(a.text + ' ' + a.context) || /certif|trust|securite|s[ée]curit[ée]|conformit|compliance/i.test(a.pathname)) && links.some((l) => l.url === a.url && typeof l.status === 'number' && l.status < 400),
        );
        if (linkedCert) {
          certs.add(label);
          certEvidence.push(ev(page.url, `Certification ${label} : ${linkedCert.url}`, 'url'));
        } else {
          unlinkedCerts.add(label);
        }
      }
    }
    const verifiable = pressDomains.size + certs.size;
    let earned = 0;
    let note: string;
    if (verifiable >= 2) {
      earned = 3;
      note = `${verifiable} mentions vérifiables (presse : ${pressDomains.size}, certifications liées : ${certs.size}).`;
    } else if (verifiable === 1) {
      earned = 2;
      note = "Une seule mention vérifiable (presse ou certification liée).";
    } else if (pressLinks.length > 0 || unlinkedCerts.size > 0) {
      earned = 1;
      note = `Des mentions presse ou certifications sont citées${unlinkedCerts.size ? ` (${Array.from(unlinkedCerts).join(', ')})` : ''}, mais sans lien permettant de les vérifier.`;
    } else {
      note = "Aucune mention presse ou certification vérifiable détectée.";
    }
    results.push(mk('ao.presse-certifications', earned, note, pressEvidence.concat(certEvidence), homeUrl));
  }

  /* -------------------------- Fraîcheur et cohérence -------------------------- */

  // FC1 — preuves de moins de 12 mois (2)
  {
    const YEAR_MS = 365 * 86_400_000;
    const cutoff = now.getTime() - YEAR_MS;
    const upper = now.getTime() + 31 * 86_400_000;
    const inRange = (d: Date) => d.getTime() >= cutoff && d.getTime() <= upper;
    const datedTests = allTestimonials.filter((t): t is TestimonialSignals & { date: Date } => t.date !== null);
    const datedCases = caseBlocks.filter((b): b is CaseBlock & { date: Date } => b.date !== null);
    const recentTests = datedTests.filter((t) => inRange(t.date));
    const recentCases = datedCases.filter((b) => inRange(b.date));
    const recentCount = recentTests.length + recentCases.length;
    const datedCount = datedTests.length + datedCases.length;
    let earned = 0;
    let note: string;
    if (recentCount >= 2) {
      earned = 2;
      note = `${recentCount} preuves datées ont moins de 12 mois (${recentTests.length} témoignage${recentTests.length > 1 ? 's' : ''}, ${recentCases.length} étude${recentCases.length > 1 ? 's' : ''} de cas).`;
    } else if (recentCount === 1) {
      earned = 1;
      note = "Une seule preuve datée a moins de 12 mois. Ajoutez-en d'autres.";
    } else if (datedCount > 0) {
      note = `${datedCount} preuve${datedCount > 1 ? 's' : ''} datée${datedCount > 1 ? 's' : ''}, mais toutes ont plus de 12 mois.`;
    } else {
      note = "Aucune preuve datée (témoignage ou étude de cas) : impossible de vérifier la fraîcheur.";
    }
    const evidence: EvidenceDraft[] = [
      ...recentTests.slice(0, 2).map((t) => testimonialEvidence(ctx, t, `Daté « ${t.dateText} » : `)),
      ...recentCases.slice(0, 2).map((b) =>
        withShot(ctx, [ev(b.pageUrl, `Étude de cas datée : ${b.extract}`)], 'etudes', { sourceUrl: b.pageUrl, device: b.device })[0],
      ),
    ];
    results.push(mk('fc.preuves-recentes', earned, note, evidence.slice(0, 3), homeUrl));
  }

  // FC2 — chiffres de preuve cohérents (9) : statistiques + notes chiffrées
  {
    const ratingClaims: StatClaim[] = [];
    for (const page of pages) {
      const re = /(\d[.,]\d)\s*\/\s*5\b|\b(\d[.,]\d)\s*\/\s*10\b/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(page.contentText)) !== null) {
        const raw = (m[1] ?? m[2]).replace(',', '.');
        let value = Number(raw);
        if (m[2]) value = Math.round((value / 10) * 5 * 100) / 100;
        if (!Number.isFinite(value) || value <= 0 || value > 5) continue;
        ratingClaims.push({ unit: 'note', value, pageUrl: page.url, extract: excerpt(page.contentText, m.index, 60) });
        if (ratingClaims.length >= 8) break;
      }
    }
    const claims = [...stats, ...ratingClaims];
    const byUnit = new Map<string, StatClaim[]>();
    for (const claim of claims) {
      const list = byUnit.get(claim.unit) ?? [];
      if (!list.some((c) => c.value === claim.value && c.pageUrl === claim.pageUrl)) list.push(claim);
      byUnit.set(claim.unit, list);
    }
    const conflicts: { unit: string; claims: StatClaim[] }[] = [];
    for (const [unit, unitClaims] of byUnit) {
      if (new Set(unitClaims.map((c) => c.value)).size > 1) conflicts.push({ unit, claims: unitClaims });
    }
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (claims.length === 0) {
      note = "Aucun chiffre de preuve (clients, utilisateurs, pays, note…) détecté à recouper.";
    } else if (conflicts.length > 0) {
      earned = 1;
      note = `Chiffres contradictoires détectés (${conflicts.map((c) => `${c.unit} : ${c.claims.map((x) => x.value).join(' vs ')}`).join(' ; ')}).`;
      for (const c of conflicts.slice(0, 2)) for (const claim of c.claims.slice(0, 2)) evidence.push(ev(claim.pageUrl, claim.extract));
    } else if (byUnit.size >= 3) {
      earned = 9;
      note = `${claims.length} chiffres de preuve cohérents sur ${byUnit.size} indicateurs.`;
      for (const claim of claims.slice(0, 3)) evidence.push(ev(claim.pageUrl, claim.extract));
    } else {
      earned = 6;
      note = `${claims.length} chiffre${claims.length > 1 ? 's' : ''} de preuve cohérent${claims.length > 1 ? 's' : ''}, sur ${byUnit.size} indicateur${byUnit.size > 1 ? 's' : ''}. Ajoutez d'autres chiffres datés pour renforcer la cohérence.`;
      for (const claim of claims.slice(0, 3)) evidence.push(ev(claim.pageUrl, claim.extract));
    }
    results.push(mk('fc.chiffres-coherents', earned, note, evidence, homeUrl));
  }

  // FC3 — liens qui fonctionnent (5)
  {
    const checked = links.filter((l): l is { url: string; status: number | 'erreur' } => l.status !== 'robots');
    const ok = checked.filter((l) => typeof l.status === 'number' && l.status >= 200 && l.status < 400);
    const broken = checked.filter((l) => !(typeof l.status === 'number' && l.status >= 200 && l.status < 400));
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = broken.slice(0, 3).map((l) => ev(l.url, `Lien cassé (${l.status}) : ${l.url}`, 'url'));
    if (checked.length === 0) {
      note = "Aucun lien interne vérifiable détecté.";
    } else if (ok.length === checked.length) {
      earned = checked.length >= 3 ? 5 : 3;
      note = `${ok.length} lien${ok.length > 1 ? 's' : ''} interne${ok.length > 1 ? 's' : ''} vérifié${ok.length > 1 ? 's' : ''}, tous fonctionnels.`;
      if (evidence.length === 0) evidence.push(ev(homeUrl, `Liens testés : ${checked.slice(0, 4).map((l) => new URL(l.url).pathname).join(', ')}`, 'url'));
    } else {
      const ratio = ok.length / checked.length;
      if (ratio >= 0.8) earned = 4;
      else if (ratio >= 0.5) earned = 2;
      else if (ratio > 0) earned = 1;
      note = `${ok.length} liens sur ${checked.length} fonctionnent ; ${broken.length} en erreur.`;
    }
    results.push(mk('fc.liens-fonctionnels', earned, note, evidence, homeUrl));
  }

  /* ------------------------ Confiance et transparence ------------------------ */

  const footerHrefs: string[] = [];
  const footerTextParts: string[] = [];
  for (const page of pages) {
    page.$('footer a[href], [class*="footer" i] a[href], [role="contentinfo"] a[href]').each((_, a) => {
      const resolved = resolveHref(page.url, page.$(a).attr('href'));
      if (resolved) footerHrefs.push(resolved.toString());
    });
    const footerText = normalizeWhitespace(page.$('footer, [class*="footer" i], [role="contentinfo"]').first().text());
    if (footerText) footerTextParts.push(footerText);
  }
  const footerHas = (re: RegExp) => footerHrefs.some((u) => { try { return re.test(new URL(u).pathname); } catch { return false; } });
  const footerText = normalizeWhitespace(footerTextParts.join(' '));

  // TR1 — provenance des preuves expliquée (4)
  {
    const STRONG_RE =
      /(comment\s+(?:nous\s+)?(?:v[ée]rifions|contr[ôo]lons|collectons|s[ée]lectionnons)|notre\s+m[ée]thode\s+(?:de\s+)?(?:v[ée]rification|contr[ôo]le|collecte)|m[ée]thode\s+de\s+(?:v[ée]rification|contr[ôo]le|collecte)|processus\s+de\s+(?:v[ée]rification|mod[ée]ration)|d['’]o[uù]\s+viennent\s+(?:les|nos)\s+(?:avis|t[ée]moignages)|avis\s+(?:v[ée]rifi[ée]s|collect[ée]s\s+directement|recueillis\s+aupr[èe]s)|t[ée]moignages?\s+(?:recueillis|collect[ée]s|v[ée]rifi[ée]s)\s+(?:aupr[èe]s|apr[èe]s|directement|de\s+clients)|nous\s+(?:v[ée]rifions|contr[ôo]lons)\s+chaque\s+(?:avis|t[ée]moignage)|aucun\s+avis\s+(?:n['’]est\s+)?(?:achet[ée]|pay[ée]|r[ée]dig[ée]\s+par)|pas\s+de\s+faux\s+avis|charte\s+des\s+avis|how\s+we\s+(?:verify|review|collect|moderate|vett)|how\s+we\s+collect\s+reviews|review\s+(?:verification|moderation|collection)\s+process|reviews?\s+are\s+(?:collected|gathered|sourced|verified|moderated)\s+(?:directly|from|by)|testimonials?\s+are\s+(?:collected|gathered|sourced)\s+(?:directly|from|by)|collected\s+from\s+(?:real|verified)\s+(?:customers|users|clients)|independently\s+verified|verified\s+by\s+(?:a\s+)?third[- ]party|we\s+(?:verify|vett|moderate)\s+(?:each|every)\s+review|no\s+reviews?\s+(?:are\s+)?(?:bought|paid|incentivized))/i;
    const WEAK_RE = /avis\s+(?:v[ée]rifi[ée]s|contr[ôo]l[ée]s|authentiques|mod[ée]r[ée]s)|verified\s+reviews?/i;
    const PLATFORM_RE = /(trustpilot\.com|g2\.com|capterra\.com|producthunt\.com|apps\.apple\.com|play\.google\.com|google\.com\/maps|feefo\.com|reviews\.io)/i;
    const platformAnchors = anchors.filter((a) => a.external && PLATFORM_RE.test(a.url));
    const platformEmbeds = allEmbeds.filter((e) => ['trustpilot', 'g2', 'capterra', 'producthunt'].includes(e.platform));
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    let strongPage: PageDoc | undefined;
    let strongMatch: RegExpMatchArray | null = null;
    for (const page of pages) {
      const m = page.text.match(STRONG_RE);
      if (m && m.index !== undefined) {
        strongPage = page;
        strongMatch = m;
        break;
      }
    }
    if (strongPage && strongMatch && strongMatch.index !== undefined) {
      earned = 4;
      note = "Le site explique d'où viennent ses avis ou comment ils sont recueillis.";
      evidence.push(ev(strongPage.url, excerpt(strongPage.text, strongMatch.index, 180)));
    } else if (platformAnchors.length > 0 || platformEmbeds.length > 0 || allEmbeds.length > 0) {
      earned = 3;
      note = "Les preuves s'appuient sur une plateforme tierce reconnue ou un avis embarqué, sans phrase d'explication.";
      if (platformAnchors[0]) evidence.push(ev(platformAnchors[0].pageUrl, `Plateforme d'avis : « ${platformAnchors[0].text || platformAnchors[0].url} » → ${platformAnchors[0].url}`, 'url'));
      else if (allEmbeds[0]) evidence.push(ev(allEmbeds[0].pageUrl, `Avis embarqué ${allEmbeds[0].platform} : ${allEmbeds[0].src}`, 'url'));
    } else {
      const weakPage = pages.find((p) => WEAK_RE.test(p.text));
      if (weakPage) {
        earned = 1;
        note = "Une mention rapide existe (« avis vérifiés »), mais la provenance n'est pas expliquée.";
        const m = weakPage.text.match(WEAK_RE);
        if (m && m.index !== undefined) evidence.push(ev(weakPage.url, excerpt(weakPage.text, m.index, 140)));
      } else {
        note = "Aucune explication sur la provenance des avis.";
      }
    }
    results.push(mk('tr.provenance-preuves', earned, note, evidence, homeUrl));
  }

  // TR2 — politique de confidentialité (2) : accessible depuis le pied de page ou la navigation
  {
    const PRIVACY_RE = /(privacy|confidentialit|rgpd|data[-_]?protection|donnees[-_]?personnelles)/i;
    const privacyPage = pageWithRole(ctx, 'confidentialite');
    const validPrivacy = validLink(ctx, PRIVACY_RE);
    const inFooter = footerHas(PRIVACY_RE);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (privacyPage && privacyPage.wordCount >= 40) {
      earned = 2;
      note = `Politique de confidentialité accessible${inFooter ? ' depuis le pied de page' : ''} (${privacyPage.wordCount} mots).`;
      evidence.push(ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — ${truncate(privacyPage.contentText, 150)}`));
    } else if (privacyPage) {
      earned = 1;
      note = `Une page de confidentialité existe mais son contenu est court (${privacyPage.wordCount} mots).`;
      evidence.push(ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — ${privacyPage.wordCount} mots.`, 'url'));
    } else if (validPrivacy) {
      earned = 1;
      note = `Lien de confidentialité valide${inFooter ? ' dans le pied de page' : ''}, page non analysée (limite de 4 pages).`;
      evidence.push(ev(validPrivacy.url, `Lien confidentialité valide : ${validPrivacy.url}`, 'url'));
    } else {
      note = "Aucune politique de confidentialité accessible (ni page, ni lien valide).";
    }
    results.push(mk('tr.confidentialite', earned, note, evidence, homeUrl));
  }

  // TR3 — identité de l'éditeur (3) : nom légal, adresse, pays ou immatriculation (FR/EN)
  {
    const legalPages = pages.filter((p) => ['mentions-legales', 'presse', 'cgv'].includes(p.role));
    const identityTexts: { pageUrl: string; text: string }[] = [
      ...legalPages.map((p) => ({ pageUrl: p.url, text: normalizeWhitespace(p.text) })),
      ...(footerText ? [{ pageUrl: homeUrl, text: footerText }] : []),
    ];
    const ID_PATTERNS: { key: string; label: string; re: RegExp }[] = [
      { key: 'societe', label: 'raison sociale', re: /\b(?:[A-Z][\w&.'-]+(?:\s+[A-Z][\w&.'-]+){0,4})\s+(?:Inc\.?|LLC|Ltd\.?|Limited|GmbH|AG|B\.?V\.?|SASU?|SARL|S\.?L\.?|Corp\.?|Corporation|Pte\.? Ltd|PLC)\b/ },
      { key: 'immatriculation', label: 'numéro d’immatriculation', re: /\b(?:RCS|SIREN|SIRET)\b[^.\n]{0,35}\d{3}[\s\d]{5,12}\d\b|\b(?:Company (?:No|Number)|Registration (?:No|Number)|Reg\.? (?:No|Number)|CIN|UEN|KVK|HRB|ABN|EIN)\b[^.\n]{0,20}\d[\w-]{2,}/i },
      { key: 'adresse', label: 'adresse', re: /\b\d{1,4}\s?(?:bis\s|ter\s)?(?:rue|avenue|av\.|boulevard|bd|place|impasse|chemin|route|all[ée]e|quai|passage)\b[^.\n]{0,60}|\b\d{1,5}\s+[A-Z][\w.'-]+(?:\s+[A-Z][\w.'-]+){0,3}\s+(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Boulevard|Blvd\.?|Lane|Drive|Dr\.?|Way|Place|Pl\.?)\b[^.\n]{0,50}|\b[A-Z][a-z]+,\s*(?:[A-Z]{2}\s+)?\d{5}(?:-\d{4})?\b/ },
      { key: 'pays', label: 'pays', re: /\b(?:France|United States(?: of America)?|USA|United Kingdom|Germany|Deutschland|Canada|Australia|Netherlands|Spain|Italy|Belgium|Switzerland|Singapore|Ireland|India|Suisse|Espagne|Italie|Belgique|Allemagne|Royaume-Uni|États-Unis)\b/ },
      { key: 'tva', label: 'numéro de TVA', re: /TVA\s+intracommunautaire|\bVAT\s+(?:number|ID|No\.?)/i },
    ];
    const identities: { key: string; label: string; pageUrl: string; extract: string }[] = [];
    for (const { pageUrl, text } of identityTexts) {
      for (const pat of ID_PATTERNS) {
        if (identities.some((id) => id.key === pat.key)) continue;
        const m = text.match(pat.re);
        if (m && m.index !== undefined) identities.push({ key: pat.key, label: pat.label, pageUrl, extract: excerpt(text, m.index, 110) });
      }
    }
    for (const id of legal) {
      if (!identities.some((x) => x.key === id.key || x.label === id.label)) {
        identities.push({ key: id.key, label: id.label, pageUrl: id.pageUrl, extract: id.extract });
      }
    }
    const keys = new Set(identities.map((i) => i.key));
    const strongCount = ['societe', 'immatriculation', 'adresse', 'tva', ...legal.map((l) => l.key)].filter((k) => keys.has(k)).length;
    const legalPage = legalPages[0];
    const validLegal = validLink(ctx, /(mentions?[-_]?(?:legales?|légales?)|impressum|legal|imprint|about|a[-_]?propos)/i);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = identities.slice(0, 3).map((id) => ev(id.pageUrl, `Identité — ${id.label} : ${id.extract}`));
    if (strongCount >= 2 || (strongCount >= 1 && keys.has('pays')) || (keys.has('societe') && (keys.has('adresse') || keys.has('pays') || keys.has('immatriculation')))) {
      earned = 3;
      note = `Identité de l'éditeur trouvée (${identities.slice(0, 4).map((i) => i.label).join(', ')}).`;
    } else if (strongCount >= 1 || keys.has('pays')) {
      earned = 2;
      note = `Un indice d'identité trouvé (${identities[0]?.label ?? 'pays'}), mais l'entreprise n'est pas pleinement identifiée (nom légal, adresse ou immatriculation).`;
    } else if (legalPage || validLegal) {
      earned = 1;
      note = "Une page légale ou « À propos » existe, mais sans nom légal, adresse ou pays identifiable.";
      if (legalPage) evidence.push(ev(legalPage.url, `Page légale sans identifiant détecté : ${legalPage.title || legalPage.url}`, 'url'));
      else if (validLegal) evidence.push(ev(validLegal.url, `Lien légal valide : ${validLegal.url}`, 'url'));
    } else {
      note = "Ni nom légal, ni adresse, ni pays, ni page Mentions légales / Imprint / Legal / About détectés.";
    }
    results.push(mk('tr.identite-editeur', earned, note, evidence, homeUrl));
  }

  // TR4 — moyen de contact réel (2) : e-mail affiché ou formulaire avec e-mail/message (pas un chatbot seul)
  {
    const emailMatch = allText.match(EMAIL_RE);
    const hasEmail = Boolean(emailMatch);
    let contactFormPage: PageDoc | undefined;
    for (const page of pages) {
      const form = page.$('form');
      if (form.length === 0) continue;
      if (form.find('input[type="email"], input[name*="email" i], input[placeholder*="email" i], textarea').length > 0) {
        contactFormPage = page;
        break;
      }
    }
    const contactPage = pageWithRole(ctx, 'contact');
    const validContact = validLink(ctx, /(contact|nous[-_]?contacter)/i);
    const hasChatOnly = pages.some((p) => p.$('script[src*="intercom"], script[src*="crisp"], script[src*="drift"], script[src*="tidio"], iframe[src*="intercom"]').length > 0);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (hasEmail) {
      earned = 2;
      note = `E-mail de contact affiché : ${emailMatch![0]}.`;
      evidence.push(ev(homeUrl, `E-mail : ${emailMatch![0]}`));
    } else if (contactFormPage) {
      earned = 2;
      note = "Formulaire de contact avec champ e-mail ou message : un visiteur peut écrire.";
      evidence.push(ev(contactFormPage.url, `Formulaire de contact : ${contactFormPage.title || contactFormPage.url}`, 'url'));
    } else if (contactPage) {
      earned = 1;
      note = "Une page contact existe, mais sans e-mail affiché ni formulaire avec champ e-mail ou message.";
      evidence.push(ev(contactPage.url, `Page contact : ${contactPage.title || contactPage.url}`, 'url'));
    } else if (validContact) {
      earned = 1;
      note = "Un lien de contact valide existe, sans e-mail affiché ni formulaire lisible.";
      evidence.push(ev(validContact.url, `Lien contact valide : ${validContact.url}`, 'url'));
    } else if (hasChatOnly) {
      note = "Seul un widget de chat est présent : pas de moyen de contact réel vérifiable (ni e-mail, ni formulaire).";
    } else {
      note = "Aucun e-mail affiché, formulaire de contact ou page contact identifiable.";
    }
    results.push(mk('tr.contact-reel', earned, note, evidence, homeUrl));
  }

  // Prix : extraction des montants pour TR5 (offre payante) et TR6 (cohérence des prix)
  const PRICE_RE = /(\d{1,6}(?:[.,]\d{1,2})?)\s*(?:€|\$|£)\s*(?:\/\s*(?:mois|month|mo|an|year|yr|user|utilisateur|seat|si[èe]ge))?|(?:€|\$|£)\s*(\d{1,6}(?:[.,]\d{1,2})?)/gi;
  const pricesIn = (text: string): { value: number; extract: string }[] => {
    const out: { value: number; extract: string }[] = [];
    PRICE_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = PRICE_RE.exec(text)) !== null) {
      const raw = (m[1] ?? m[2] ?? '').replace(',', '.');
      const value = Number(raw);
      if (Number.isFinite(value) && value > 0) out.push({ value, extract: excerpt(text, m.index, 50) });
      if (out.length >= 12) break;
    }
    return out;
  };
  const pricingPage = pageWithRole(ctx, 'tarifs');
  const pricingLink = validLink(ctx, /(tarifs?|pricing|prix|plans?|abonnements?)/i);
  const homePrices = pricesIn(normalizeWhitespace(home.text));
  const pricingPrices = pricingPage ? pricesIn(pricingPage.contentText) : [];
  const allPrices = [...homePrices, ...pricingPrices, ...pages.filter((p) => p.role !== 'accueil' && p.role !== 'tarifs').flatMap((p) => pricesIn(p.contentText))];
  const paidOffer = Boolean(pricingPage || pricingLink || allPrices.length > 0);

  // TR5 — conditions ou remboursement (1) si l'offre est payante, sinon non vérifiable (0, hors potentiel)
  {
    const TERMS_RE = /(terms(?:\s+of\s+(?:service|use))?|\bcgv\b|\bcgu\b|conditions\s+g[ée]n[ée]rales|refund|remboursement|money[- ]back|satisfait ou rembours|paiement s[ée]curis[ée]|secure payment)/i;
    const termsRePath = /(terms|cgv|cgu|conditions|refund|remboursement|guarantee|garantie|legal)/i;
    if (!paidOffer) {
      results.push(
        mk('tr.conditions-remboursement', 0, "Aucune offre payante détectée (ni page tarifs, ni prix) : conditions de paiement non applicables — critère non vérifiable, 0 point, hors potentiel récupérable.", [], homeUrl, { state: 'non_verifiable' }),
      );
    } else {
      const termsLink = validLink(ctx, termsRePath);
      const termsPage = pages.find((p) => p.role === 'cgv' && p.wordCount >= 30) ?? pages.find((p) => TERMS_RE.test(p.text) && (p.role === 'cgv' || p.role === 'mentions-legales' || p.role === 'confidentialite' || /(terms|refund|remboursement|guarantee)/i.test(new URL(p.url).pathname)));
      let earned = 0;
      let note: string;
      const evidence: EvidenceDraft[] = [];
      if (termsPage) {
        earned = 1;
        const m = termsPage.text.match(TERMS_RE);
        note = "Conditions ou politique de remboursement accessibles.";
        evidence.push(ev(termsPage.url, m && m.index !== undefined ? excerpt(termsPage.text, m.index, 120) : `Page conditions : ${termsPage.title || termsPage.url}`));
      } else if (termsLink) {
        earned = 1;
        note = "Un lien valide vers les conditions ou le remboursement existe (page non analysée dans les 4 pages).";
        evidence.push(ev(termsLink.url, `Conditions accessibles : ${termsLink.url}`, 'url'));
      } else {
        note = "Offre payante détectée, mais aucune condition ni politique de remboursement accessible.";
      }
      results.push(mk('tr.conditions-remboursement', earned, note, evidence, homeUrl));
    }
  }

  // TR6 — cohérence des prix entre l'accueil et la page tarifs (2)
  {
    if (!paidOffer) {
      results.push(
        mk('tr.coherence-prix', 0, "Aucune offre payante détectée : cohérence des prix non vérifiable (0 point, hors potentiel récupérable).", [], homeUrl, { state: 'non_verifiable' }),
      );
    } else if (homePrices.length > 0 && pricingPrices.length > 0) {
      const consistent = homePrices.some((h) => pricingPrices.some((p) => Math.abs(h.value - p.value) < 0.01));
      const evidence: EvidenceDraft[] = [ev(homeUrl, `Prix sur l'accueil : ${homePrices[0].extract}`), ev(pricingPage!.url, `Prix sur la page tarifs : ${pricingPrices[0].extract}`)];
      if (consistent) {
        results.push(mk('tr.coherence-prix', 2, "Le prix annoncé sur l'accueil correspond à un prix affiché sur la page tarifs.", evidence, homeUrl));
      } else {
        results.push(mk('tr.coherence-prix', 0, `Prix différents entre l'accueil (${homePrices.map((p) => p.value).join(', ')}) et la page tarifs (${pricingPrices.map((p) => p.value).join(', ')}).`, evidence, homeUrl));
      }
    } else if (pricingPrices.length > 0) {
      results.push(
        mk('tr.coherence-prix', 1, "Aucun prix annoncé sur l'accueil : rien à contredire avec la page tarifs. Affichez un prix de départ pour rassurer.", [ev(pricingPage!.url, `Prix sur la page tarifs : ${pricingPrices[0].extract}`)], homeUrl),
      );
    } else if (pricingPage) {
      results.push(
        mk('tr.coherence-prix', 0, "Page tarifs présente, mais aucun prix lisible automatiquement (contact commercial ou tarification sur mesure).", [ev(pricingPage.url, `Page tarifs : ${pricingPage.title || pricingPage.url}`, 'url')], homeUrl),
      );
    } else {
      results.push(
        mk('tr.coherence-prix', 0, "Prix mentionnés sur le site mais page tarifs non analysable : cohérence non vérifiable.", [], homeUrl, { state: 'non_verifiable' }),
      );
    }
  }

  // Ordre garanti = ordre de la grille.
  const byId = new Map(results.map((r) => [r.criterionId, r]));
  return CRITERIA.map(
    (def) => byId.get(def.id) ?? mk(def.id, 0, 'Critère non évalué.', [], homeUrl, { state: 'non_verifiable' }),
  );
}

/** Point d'entrée utilitaire pour l'exemple statique (HTML → signaux → score). */
export function firstScreenRatioOf(page: PageDoc): number | null {
  return computeFirstScreenRatio(page);
}

export function excerptOf(text: string, start: number, length = 160): string {
  return excerpt(text, start, length);
}
