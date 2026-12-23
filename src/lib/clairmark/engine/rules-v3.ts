import type { CriterionResult, CriterionState, EvidenceDraft, PageProbe, WebSearchHit } from '../domain';
import { CRITERIA_BY_ID } from '../grid-v3';
import { clamp, stateFor } from '../scoring';
import { excerpt, normalizeWhitespace, truncate } from './html';
import type { PageDoc, RenderDevice } from './html';
import {
  caseStudyBlocks,
  dedupeRatings,
  dedupeTestimonials,
  legalIdentifiers,
  pageWithRole,
  testimonialEvidence,
  validLink,
  withShot,
} from './rules';
import type { RuleContext, ShotCategory } from './rules';
import type { TestimonialSignals } from './signals';
import { collectTrackerHits } from './trackers';

/**
 * Règles de la grille v3 (orientée confiance et qualité).
 * Chaque règle mesure un fait vérifiable sur les pages analysées, les en-têtes
 * HTTP réels ou les requêtes observées dans le navigateur. Quand une mesure est
 * impossible, le critère vaut 0 point avec l'état « non_verifiable » et la
 * mention « Non mesuré ». Aucune note n'est inventée.
 * La grille v2 et ses règles (rules.ts) restent intactes pour l'historique.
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

function makeV3(
  ctx: RuleContext,
  id: string,
  earnedRaw: number,
  note: string,
  evidence: EvidenceDraft[],
  fallbackUrl: string,
  opts: MakeOptions = {},
): CriterionResult {
  const def = CRITERIA_BY_ID.get(id);
  if (!def) throw new Error(`Critère v3 inconnu : ${id}`);
  const earned = opts.state === 'non_verifiable' ? 0 : clamp(Math.round(earnedRaw), 0, def.points);
  let items: EvidenceDraft[] = evidence.length
    ? evidence
    : [
        {
          type: 'url',
          sourceUrl: fallbackUrl,
          extract:
            opts.state === 'non_verifiable'
              ? note.startsWith('Non mesuré') ? note : `Non mesuré : ${note}`
              : ctx.render?.mode === 'html_brut'
                ? 'Aucun élément correspondant détecté dans le HTML brut.'
                : 'Aucun élément correspondant détecté dans les pages analysées.',
        },
      ];
  if (opts.shot) {
    items = withShot(ctx, items, opts.shot, { sourceUrl: opts.sourceUrl ?? fallbackUrl, device: opts.device });
  }
  const state = opts.state ?? stateFor(earned, def.points);
  return {
    criterionId: id,
    state,
    earned,
    max: def.points,
    recoverable: state === 'non_verifiable' ? 0 : def.points - earned,
    note,
    evidence: items.slice(0, 6).map((e) => ({ ...e, extract: truncate(e.extract, 280) })),
  };
}

const wordCountOf = (text: string): number => text.split(/\s+/).filter(Boolean).length;

const VISIBLE_EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

const COUNTRY_NAMES =
  'France|Belgique|Belgium|Suisse|Switzerland|Luxembourg|Canada|Allemagne|Germany|Espagne|Spain|Italie|Italy|Pays-Bas|Netherlands|Portugal|Royaume-Uni|United Kingdom|Irlande|Ireland|Suède|Sweden|Autriche|Austria|Danemark|Denmark|Finlande|Finland|Norvège|Norway|Pologne|Poland|Tchéquie|Czechia|États-Unis|Etats-Unis|United States of America|United States|USA|Australie|Australia|Japon|Japan|Monaco|Andorre|Malte|Estonie|Lettonie|Lituanie|Slovénie|Slovaquie|Hongrie|Roumanie|Bulgarie|Grèce|Greece';

/** Pays cité avec un contexte d’établissement (jamais déduit du domaine). */
const COUNTRY_TOKEN = `(?<![\\p{L}])(${COUNTRY_NAMES})(?![\\p{L}])`;
const COUNTRY_CONTEXT_RES: RegExp[] = [
  new RegExp(
    `(?:[ée]tabli(?:e)?|[ée]dit[ée]e?|bas[ée]e?|situ[ée]e?|immatricul[ée]e?|enregistr[ée]e?|domicili[ée]e?|si[èe]ge(?: social)?|adresse|headquarter(?:s|ed)?|based|located|registered)(?![\\p{L}])[^.]{0,80}?${COUNTRY_TOKEN}`,
    'iu',
  ),
  new RegExp(`(?:si[èe]ge|adresse|address)(?![\\p{L}])[^.]{0,120}?\\b\\d{4,5}\\s+[^,.]{1,60},\\s*${COUNTRY_TOKEN}`, 'iu'),
  new RegExp(`\\b\\d{4,5}\\s+[A-ZÉÀ][\\p{L}-]+(?:\\s+[A-ZÉÀ][\\p{L}-]+){0,3}\\s*,?\\s*${COUNTRY_TOKEN}`, 'iu'),
];

/* ------------------------------ Prix et offres ----------------------------- */

interface PriceHit {
  value: number;
  currency: string;
  extract: string;
}

function pricesIn(text: string): PriceHit[] {
  const out: PriceHit[] = [];
  const seen = new Set<string>();
  const re = /(?:^|[^\d])(\d{1,5}(?:[.,]\d{1,2})?)\s?(€|EUR|USD|\$|£|GBP)(?:\s?\/\s?(?:mois|month|an|year|utilisateur|user|seat|si[èe]ge))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const value = Number(m[1].replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0 || value > 100_000) continue;
    const at = m.index + m[0].search(/\d/);
    const before = text.slice(Math.max(0, at - 36), at);
    if (/([ée]conomis|remise|r[ée]duction|gagnez|[ée]pargnez|offerte?|gratuit|free|instead of|au lieu de)/i.test(before)) continue;
    const currency = /€|EUR/i.test(m[2]) ? 'EUR' : /£|GBP/i.test(m[2]) ? 'GBP' : 'USD';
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

function detectCookieBanner(pages: PageDoc[]): { page: PageDoc; extract: string; selector?: string } | null {
  const CMP_SRC_RE = /(?:tarteaucitron|axeptio|didomi|cookiebot|cookieconsent|cookie-consent|onetrust|quantcast|usercentrics|klaro|complianz|borlabs|iubenda|osano|consentmanager)/i;
  for (const page of pages) {
    const $ = page.$;
    const cmpScript = $('script[src], iframe[src], link[href]').toArray().find((el) => {
      const src = `${$(el).attr('src') ?? ''} ${$(el).attr('href') ?? ''}`;
      return CMP_SRC_RE.test(src);
    });
    if (cmpScript) {
      const src = `${$(cmpScript).attr('src') ?? ''} ${$(cmpScript).attr('href') ?? ''}`.trim();
      return { page, extract: `Outil de consentement (CMP) détecté : ${truncate(src, 180)}` };
    }
    const candidates = $('[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i], [id*="cmp" i], [class*="cmp" i], aside, div').toArray();
    for (const el of candidates) {
      if ($(el).closest('nav, footer').length > 0) continue;
      const text = normalizeWhitespace($(el).text());
      if (text.length < 25 || text.length > 900) continue;
      if (!/cookies?/i.test(text)) continue;
      if (!/(accepter|refuser|param[ée]trer|personnaliser|continuer sans accepter|tout accepter|accept|reject|manage)/i.test(text)) continue;
      const id = $(el).attr('id');
      const cls = ($(el).attr('class') ?? '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
      return { page, extract: truncate(text, 160), selector: id ? `#${id}` : cls ? `.${cls}` : undefined };
    }
  }
  return null;
}

/* ------------------------------ Identité éditeur --------------------------- */

const EDITOR_STOP_RE =
  /^(?:le|la|les|un|une|des|du|de|ce|cette|notre|votre|mon|ton|son|tous|toutes|mentions?|politique|l[ée]gales?|conditions?|g[ée]n[ée]rales?|confidentialit[ée]|cookies?|contact|accueil|directeur|directrice|responsable|[ée]diteur|editeur|publisher|editor|site|service|produits?|tarifs?|abonnement|clairmark)$/i;

const STATUS_TEXT_RE =
  /\b(?:SASU?|SARL|EURL|SELARL)\b|\bSA\b(?=\s+au\s+capital)|soci[ée]t[ée]\s+anonyme|auto[- ]entrepreneur|entreprise\s+individuelle|particulier|association(?:\s+loi\s+1901)?|\b(?:Inc\.?|LLC|Ltd\.?|Limited(?=\s*(?:[,.;)]|$))|GmbH|AG|B\.?V\.?|Corp\.?|Corporation|PLC)\b/g;

const EDITOR_NAME_PATTERNS: RegExp[] = [
  // « Témoign, édité en France » / « Acme, société éditrice du service »
  /([A-Z][\p{L}\w&'’+-]+(?:\s+[A-Z][\p{L}\w&'’+-]+){0,4})\s*,\s*(?:[ée]dit[ée]e?|exploit[ée]e?|op[ée]r[ée]e?|propos[ée]e?|g[ée]r[ée]e?|bas[ée]e?|situ[ée]e?|immatricul[ée]e?|enregistr[ée]e?)\b/u,
  /(?:[ée]dit[ée]|exploit[ée]|op[ée]r[ée]|propos[ée]|g[ée]r[ée])[^.]{0,50}?\bpar\s+([A-Z][\p{L}\w&'’+-]+(?:\s+[A-Z][\p{L}\w&'’+-]+){0,4})/u,
  /(?:[ÉE]diteur|Editeur|Publisher|Editor)\s*:?\s*([A-Z][\p{L}\w&'’+-]+(?:\s+[A-Z][\p{L}\w&'’+-]+){0,4})/u,
  // « Supabase Pte. Ltd. » : accepte les points et « Pte » dans la raison sociale.
  /\b([A-Z][\p{L}\w&'’+.-]+(?:\s+[A-Z][\p{L}\w&'’+.-]+){0,4})\s+(?:Pte\.?\s+)?(?:SASU?|SARL|EURL|SELARL|SA|Inc\.?|LLC|Ltd\.?|Limited|GmbH|AG|B\.?V\.?|Corp\.?|Corporation|PLC)\b/u,
];

/** Le copyright ne sert que de dernier recours, sur le pied de page de l’accueil. */
const COPYRIGHT_EDITOR_RE =
  /©\s*(?:\d{4}(?:\s*[-–]\s*\d{4})?)?\s*([A-Z][\p{L}\w&'’+-]+(?:\s+[A-Z][\p{L}\w&'’+-]+){0,3})/u;

/** Écarte les entités citées comme hébergeur, prestataire ou processeur de paiement. */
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
  /** Toutes les URLs probables pertinentes répondent 404/410. */
  clean404: boolean;
  /** Au moins une URL probable répond 2xx/3xx : la page existe mais n'a pas été lue. */
  foundUnread: boolean;
  /** Délai, erreur réseau, robots ou 5xx : on ne peut pas conclure. */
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
    `Recherche en ligne du ${formatDateFr(h.checkedAt)} : ${h.platformLabel} — « ${truncate(h.title, 90)} » (HTTP ${h.httpStatus === 'erreur' ? 'erreur réseau' : h.httpStatus}, identité : ${h.matchedBy}${h.rating ? `, note ${h.rating}` : ''})`,
    'url',
  );
}

/* --------------------------------- Règles --------------------------------- */

export function evaluateRulesV3(ctx: RuleContext): CriterionResult[] {
  const { home, pages, signals, anchors, render: R } = ctx;
  const homeUrl = home.url;
  const allText = normalizeWhitespace(pages.map((p) => p.text).join(' '));
  const homeSignals = signals.filter((s) => s.page.role === 'accueil' || s.page.url === homeUrl);
  const homeSig = homeSignals.find((s) => s.page.render?.device === 'desktop') ?? homeSignals[0] ?? signals[0];
  const allTestimonials = dedupeTestimonials(signals.flatMap((s) => s.testimonials));
  const allVisibleTests = allTestimonials.filter((t) => !t.hidden && t.quote.trim().length >= 15);
  // Les exemples fictifs / démonstrations affichés par le site ne sont jamais comptés comme avis réels.
  const exampleTests = allVisibleTests.filter((t) => t.isExample);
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
  ) => results.push(makeV3(ctx, id, earned, note, evidence, fallbackUrl, opts));

  const legalPages = pages.filter((p) => ['mentions-legales', 'presse', 'cgv', 'confidentialite'].includes(p.role));
  // Les mentions légales passent avant « À propos » et le pied de page (dont le copyright n'est qu'un dernier recours).
  const orderedLegalPages = [
    ...legalPages.filter((p) => p.role === 'mentions-legales' || /(mentions?[-_]?(?:legales?|légales?)|impressum|legal[-_]?notice)/i.test(new URL(p.url).pathname)),
    ...legalPages.filter((p) => !(p.role === 'mentions-legales' || /(mentions?[-_]?(?:legales?|légales?)|impressum|legal[-_]?notice)/i.test(new URL(p.url).pathname))),
  ];
  const footerText = normalizeWhitespace(home.$('footer').text());
  const identitySources: { url: string; text: string; footer?: boolean }[] = [
    ...orderedLegalPages.map((p) => ({ url: p.url, text: normalizeWhitespace(p.text) })),
    ...(footerText ? [{ url: homeUrl, text: footerText, footer: true }] : []),
  ];

  /* ====================== Crédibilité de l’éditeur (22) ===================== */

  // ED1 — nom et statut identifiables (6)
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
    const evidence: EvidenceDraft[] = [];
    if (nameHit) evidence.push(ev(nameHit.url, `Nom de l’éditeur : ${nameHit.name} — « ${nameHit.extract} »`));
    if (statusHit) evidence.push(ev(statusHit.url, `Statut de l’éditeur : ${statusHit.match} — « ${statusHit.extract} »`));
    const legalPage = pages.find((p) => p.role === 'mentions-legales' || /(mentions?[-_]?(?:legales?|légales?)|impressum|imprint|legal[-_]?notice)/i.test(new URL(p.url).pathname));
    const legalLink = validLink(ctx, /(mentions?[-_]?(?:legales?|légales?)|impressum|imprint|legal[-_]?notice)/i);
    let earned = 0;
    let note: string;
    if (nameHit && statusHit) {
      earned = 6;
      note = `Nom de l’éditeur « ${nameHit.name} » et statut « ${statusHit.match} » identifiés.`;
    } else if (nameHit) {
      earned = 3;
      note = `Nom de l’éditeur « ${nameHit.name} » trouvé, mais aucun statut juridique ou assimlé n’est indiqué.`;
    } else if (statusHit) {
      earned = 2;
      note = `Statut « ${statusHit.match} » trouvé, mais le nom de l’éditeur n’est pas identifié de façon lisible.`;
    } else if (legalPage || legalLink) {
      earned = 1;
      note = 'Une page légale existe, mais ni nom ni statut de l’éditeur n’ont été détectés.';
      if (legalPage) evidence.push(ev(legalPage.url, `Page légale sans nom ni statut détectés : ${legalPage.title || legalPage.url}`, 'url'));
      else if (legalLink) evidence.push(ev(legalLink.url, `Lien légal valide : ${legalLink.url}`, 'url'));
    } else {
      note = 'Ni nom ni statut de l’éditeur détectés dans les mentions légales, une page « À propos » ou le pied de page.';
    }
    push('ed.identite-statut', earned, note, evidence);
  }

  // ED2 — pays d’établissement (3)
  {
    let found: { country: string; extract: string; url: string } | null = null;
    for (const src of identitySources) {
      for (const re of COUNTRY_CONTEXT_RES) {
        const m = re.exec(src.text);
        if (m && m.index !== undefined) {
          found = { country: normalizeWhitespace(m[1]), extract: excerpt(src.text, m.index, 130), url: src.url };
          break;
        }
      }
      if (found) break;
    }
    if (found) {
      push('ed.pays', 3, `Pays d’établissement mentionné explicitement : ${found.country}.`, [
        ev(found.url, `Pays : ${found.country} — « ${found.extract} »`),
      ]);
    } else {
      push(
        'ed.pays',
        0,
        'Pays d’établissement non mentionné explicitement dans les pages légales, « À propos » ou le pied de page (jamais déduit de l’extension du domaine).',
        [],
      );
    }
  }

  // ED3 — moyen de contact réel (4)
  {
    let emailHit: { email: string; url: string; extract: string } | null = null;
    for (const page of pages) {
      VISIBLE_EMAIL_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = VISIBLE_EMAIL_RE.exec(page.text)) !== null) {
        const email = m[0];
        if (/^(?:no-?reply|do-?not-?reply)@/i.test(email)) continue;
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
    if (emailHit) {
      push('ed.contact-reel', 4, `Adresse e-mail de contact affichée : ${emailHit.email}.`, [
        ev(emailHit.url, `E-mail : ${emailHit.email} — « ${emailHit.extract} »`),
      ]);
    } else if (formHit) {
      push(
        'ed.contact-reel',
        3,
        `Formulaire de contact avec champ e-mail ou message détecté (champs : ${formHit.fields.slice(0, 4).join(', ')}), aucun e-mail affiché.`,
        [ev(formHit.page.url, `Formulaire de contact : ${formHit.page.title || formHit.page.url}`, 'url')],
      );
    } else {
      const contactPage = pageWithRole(ctx, 'contact');
      const contactLink = validLink(ctx, /(contact|nous[-_]?contacter)/i);
      if (contactPage || contactLink) {
        const target = contactPage ?? contactLink!;
        push('ed.contact-reel', 1, 'Une page ou un lien de contact existe, mais sans e-mail affiché ni formulaire avec champ e-mail ou message.', [
          ev(target.url, `Contact sans moyen joignable détecté : ${target.url}`, 'url'),
        ]);
      } else {
        push('ed.contact-reel', 0, 'Aucun e-mail affiché, formulaire de contact ou page de contact accessible détecté.', []);
      }
    }
  }

  // ED4 — mentions légales accessibles et substantielles (4)
  {
    const legalPage =
      pageWithRole(ctx, 'mentions-legales') ??
      pages.find((p) => /(mentions?[-_]?(?:legales?|légales?)|impressum|imprint|legal[-_]?notice)/i.test(new URL(p.url).pathname));
    const validLegal = validLink(ctx, /(mentions?[-_]?(?:legales?|légales?)|impressum|imprint|legal[-_]?notice)/i);
    if (legalPage) {
      const words = wordCountOf(legalPage.contentText);
      const ids = legalIdentifiers([legalPage]);
      const hasContact = VISIBLE_EMAIL_RE.test(legalPage.text) || /(?:\+?\d[\d\s.()-]{8,}\d)/.test(legalPage.text);
      VISIBLE_EMAIL_RE.lastIndex = 0;
      const evidence = [ev(legalPage.url, `${legalPage.title || 'Mentions légales'} — ${words} mots : « ${truncate(legalPage.contentText, 150)} »`)];
      if (ids.length > 0) evidence.push(ev(legalPage.url, `Identifiants légaux détectés : ${ids.map((i) => i.label).join(', ')}`));
      let earned = 1;
      let note = `Page de mentions légales très courte (${words} mots).`;
      if (words >= 60 && (ids.length >= 1 || hasContact)) {
        earned = 4;
        note = `Page de mentions légales accessible et substantielle (${words} mots${ids.length ? `, identifiants : ${ids.map((i) => i.label).join(', ')}` : ''}${hasContact ? ', coordonnées présentes' : ''}).`;
      } else if (words >= 30) {
        earned = 3;
        note = `Page de mentions légales accessible (${words} mots), sans identifiant légal ou coordonnée détecté de façon nette.`;
      } else if (words >= 10) {
        earned = 2;
        note = `Page de mentions légales accessible mais peu détaillée (${words} mots).`;
      }
      push('ed.mentions-legales', earned, note, evidence);
    } else if (validLegal) {
      push(
        'ed.mentions-legales',
        1,
        'Un lien de mentions légales valide existe, mais la page n’a pas pu être analysée (limite de pages).',
        [ev(validLegal.url, `Lien mentions légales valide : ${validLegal.url}`, 'url')],
      );
    } else {
      const absence = assessAbsence(ctx.probes, /(?:mentions?[-_]?(?:legales?|légales?)|impressum|imprint|legal[-_]?notice|^\/mentions(?:\/|$))/i);
      const probeEv = probeEvidence(absence.probes);
      const detail = absence.detail;
      if (absence.clean404) {
        push('ed.mentions-legales', 0, `Aucune page de mentions légales accessible : URLs probables testées en 404 constaté (${detail}).`, probeEv);
      } else if (absence.foundUnread) {
        push(
          'ed.mentions-legales',
          0,
          `Non mesuré : une page de mentions légales existe (${detail}) mais n’a pas pu être lue (limite de pages).`,
          probeEv,
          homeUrl,
          { state: 'non_verifiable' },
        );
      } else {
        push(
          'ed.mentions-legales',
          0,
          `Non mesuré : aucune page de mentions légales lue et vérification par URL probable incomplète (${detail}).`,
          probeEv,
          homeUrl,
          { state: 'non_verifiable' },
        );
      }
    }
  }

  // ED5 — cohérence promesse / offre (5)
  {
    const h1 = normalizeWhitespace(home.$('h1').first().text());
    const homeDesc = home.description || normalizeWhitespace(home.contentText).slice(0, 220);
    const offerWords = /(essai|essayer|gratuit|abonnement|commande[rz]?|acheter|achat|prix|tarif|à partir de|dès|par mois|\/mois|€|\$|£|démo|réserver|s['’]inscrire|inscription|plateforme|logiciel|outil|solution|service|produit|accompagnement|formation|agence|livraison|prestation|SaaS|CRM|ERP|audit)/i;
    const homeOffer = h1.length >= 6 && (homeDesc.length >= 30 || offerWords.test(home.contentText));
    const homePrices = pricesIn(home.contentText);
    const pricingPage =
      pageWithRole(ctx, 'tarifs') ??
      pages.find((p) => /\/(?:tarifs?|pricing|prix|plans?|abonnements?|shop|boutique)\/?/i.test(new URL(p.url).pathname));
    const offerLink = validLink(ctx, /\/(?:tarifs?|pricing|prix|plans?|abonnements?|produits?|services?|offres?|shop|boutique|fonctionnalites?)\/?/i);
    const pricingPrices = pricingPage ? pricesIn(pricingPage.contentText) : [];
    const evidence: EvidenceDraft[] = [];
    if (h1 || homeDesc) {
      evidence.push(ev(homeUrl, `Promesse d’accueil : ${h1 ? `« ${h1} »` : '(titre h1 absent)'}${homeDesc ? ` — « ${truncate(homeDesc, 150)} »` : ''}`));
    }
    if (pricingPage) {
      evidence.push(
        ev(
          pricingPage.url,
          pricingPrices.length
            ? `Page tarifs : ${pricingPrices.slice(0, 3).map((p) => `${p.value} ${p.currency}`).join(', ')} — « ${pricingPrices[0].extract} »`
            : `Page tarifs accessible : ${pricingPage.title || pricingPage.url}`,
          'url',
        ),
      );
    } else if (offerLink) {
      evidence.push(ev(offerLink.url, `Lien vers l’offre : ${offerLink.url}`, 'url'));
    }
    if (homePrices.length > 0) {
      evidence.push(ev(homeUrl, `Prix sur l’accueil : ${homePrices.slice(0, 3).map((p) => `${p.value} ${p.currency}`).join(', ')} — « ${homePrices[0].extract} »`));
    }
    let earned = 0;
    let note: string;
    if (homeOffer && pricingPage) {
      if (homePrices.length > 0 && pricingPrices.length > 0) {
        const aligned = homePrices.some((hp) => pricingPrices.some((pp) => pp.currency === hp.currency && Math.abs(pp.value - hp.value) < 0.01));
        if (aligned) {
          earned = 5;
          note = `Promesse d’accueil lisible (${h1 ? `« ${h1} »` : 'titre présent'}) et page tarifs accessible ; les prix de l’accueil (${homePrices.map((p) => `${p.value} ${p.currency}`).join(', ')}) correspondent à ceux de la page tarifs.`;
        } else {
          earned = 1;
          note = `Incohérence de prix : l’accueil affiche ${homePrices.map((p) => `${p.value} ${p.currency}`).join(', ')} alors que la page tarifs affiche ${pricingPrices.map((p) => `${p.value} ${p.currency}`).join(', ')}.`;
        }
      } else {
        earned = 5;
        note = `Promesse d’accueil lisible et page tarifs accessible${pricingPrices.length ? ' avec prix affichés' : ''} ; aucune contradiction de prix détectée${homePrices.length || pricingPrices.length ? ' (prix présents d’un seul côté)' : ' (aucun prix chiffré à comparer)'}.`;
      }
      push('ed.coherence-promesse-offre', earned, note, evidence);
    } else if (homeOffer && offerLink) {
      earned = 3;
      note = 'Promesse d’accueil lisible et lien vers une page d’offre valide, mais la page d’offre n’a pas été analysée (limite de pages).';
      push('ed.coherence-promesse-offre', earned, note, evidence);
    } else if (homeOffer) {
      const absence = assessAbsence(ctx.probes, /(?:tarifs?|pricing|prix|plans?|abonnements?|offres?|produits?|services?|shop|boutique)(?:\/|$)/i);
      evidence.push(...probeEvidence(absence.probes));
      if (absence.clean404) {
        earned = homePrices.length > 0 ? 3 : 2;
        note = homePrices.length > 0
          ? `Promesse et prix affichés sur l’accueil ; aucune page tarifs ou produit trouvée : URLs probables testées en 404 constaté (${absence.detail}).`
          : `Promesse d’accueil lisible ; aucune page tarifs ou produit trouvée : URLs probables testées en 404 constaté (${absence.detail}).`;
        push('ed.coherence-promesse-offre', earned, note, evidence);
      } else if (absence.foundUnread) {
        push(
          'ed.coherence-promesse-offre',
          0,
          `Non mesuré : une page tarifs/produit existe (${absence.detail}) mais n’a pas pu être lue (limite de pages) ; la cohérence avec l’offre n’est pas vérifiée.`,
          evidence,
          homeUrl,
          { state: 'non_verifiable' },
        );
      } else {
        push(
          'ed.coherence-promesse-offre',
          0,
          `Non mesuré : la page tarifs/produit n’a pas été trouvée par lien et sa vérification par URL probable est incomplète (${absence.detail}).`,
          evidence,
          homeUrl,
          { state: 'non_verifiable' },
        );
      }
    } else if (pricingPage || offerLink) {
      earned = 2;
      note = 'Une page tarifs ou d’offre est accessible, mais la promesse de la page d’accueil reste vague (titre ou description absents).';
      push('ed.coherence-promesse-offre', earned, note, evidence);
    } else {
      const absence = assessAbsence(ctx.probes, /(?:tarifs?|pricing|prix|plans?|abonnements?|offres?|produits?|services?|shop|boutique)(?:\/|$)/i);
      evidence.push(...probeEvidence(absence.probes));
      if (absence.clean404) {
        push('ed.coherence-promesse-offre', 0, `Ni promesse claire sur l’accueil ni page tarifs/produit : URLs probables testées en 404 constaté (${absence.detail}).`, evidence);
      } else {
        push(
          'ed.coherence-promesse-offre',
          0,
          `Non mesuré : ni promesse claire sur l’accueil ni page tarifs/produit vérifiée (${absence.detail}).`,
          evidence,
          homeUrl,
          { state: 'non_verifiable' },
        );
      }
    }
  }

  /* ======================= Témoignages et avis (24) ======================== */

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
  // Widget Google Avis (Elfsight, Trustindex, etc.) détecté dans une iframe ou un script.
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
  const otherEmbeds = allEmbeds.filter((e) => ['twitter', 'youtube', 'vimeo'].includes(e.platform));
  const reviewWidgets = allEmbeds.filter((e) => ['trustpilot', 'g2', 'capterra', 'producthunt', 'twitter'].includes(e.platform));
  const widgetOnly = visibleTests.length === 0 && reviewWidgets.length > 0;
  const web = ctx.web;
  const webReviewPlatforms = new Set(['trustpilot', 'g2', 'capterra', 'producthunt', 'google']);
  const webReviewHits = web?.hits.filter((h) => webReviewPlatforms.has(h.platform)) ?? [];
  const webOtherHits = web?.hits.filter((h) => !webReviewPlatforms.has(h.platform)) ?? [];
  const webAbsentPhrase = web && web.absent && web.searchErrors.length === 0 ? `Aucune trace publique trouvée le ${formatDateFr(web.searchedAt)}` : null;

  // AV1 — volume de témoignages (6)
  {
    const n = visibleTests.length;
    if (n === 0 && widgetOnly) {
      push(
        'av.volume',
        0,
        `Non mesuré : un widget ou contenu tiers est présent (${Array.from(new Set(reviewWidgets.map((e) => EMBED_PLATFORM_LABEL[e.platform] ?? e.platform))).join(', ')}), mais ses avis ne sont pas lisibles dans le HTML rendu ; aucun témoignage écrit distinct n’est compté.`,
        [ev(reviewWidgets[0].pageUrl, `Contenu tiers embarqué : ${reviewWidgets[0].platform} — ${reviewWidgets[0].src}`, 'url')],
        homeUrl,
        { state: 'non_verifiable' },
      );
    } else {
      const earned = n >= 8 ? 6 : n >= 5 ? 5 : n >= 3 ? 4 : n === 2 ? 3 : n === 1 ? 2 : 0;
      const evidence = visibleTests.slice(0, 3).map((t) => testimonialEv(ctx, t));
      if (exampleTests.length > 0) {
        evidence.push(testimonialEv(ctx, exampleTests[0], 'Exemple fictif / démonstration (non compté comme avis) : '));
      }
      const exampleVideos = exampleTests.filter((t) => t.hasVideo).length;
      const exampleNote = exampleTests.length > 0
        ? ` ${exampleTests.length} exemple${exampleTests.length > 1 ? 's' : ''} fictif${exampleTests.length > 1 ? 's' : ''} ou de démonstration affiché${exampleTests.length > 1 ? 's' : ''} sur le site${exampleVideos > 0 ? ` (dont ${exampleVideos} avec vidéo)` : ''}, non compté${exampleTests.length > 1 ? 's' : ''} comme avis réel${exampleTests.length > 1 ? 's' : ''}.`
        : '';
      const note = (n === 0
        ? 'Aucun témoignage écrit réel distinct détecté sur les pages analysées.'
        : `${n} témoignage${n > 1 ? 's' : ''} écrit${n > 1 ? 's' : ''} distinct${n > 1 ? 's' : ''} détecté${n > 1 ? 's' : ''} (les citations identiques ne sont comptées qu’une fois).`) + exampleNote;
      push('av.volume', earned, note, evidence);
    }
  }

  // AV2 — témoignages nominatifs (6)
  {
    const named = visibleTests.filter((t) => Boolean(t.author));
    if (visibleTests.length === 0 && widgetOnly) {
      push(
        'av.nominatifs',
        0,
        'Non mesuré : les avis du contenu tiers ne sont pas lisibles dans le HTML rendu ; aucun témoignage nominatif lisible n’est compté.',
        [ev(reviewWidgets[0].pageUrl, `Contenu tiers embarqué : ${reviewWidgets[0].platform} — ${reviewWidgets[0].src}`, 'url')],
        homeUrl,
        { state: 'non_verifiable' },
      );
    } else {
      const n = named.length;
      const earned = n >= 5 ? 6 : n >= 4 ? 5 : n >= 3 ? 4 : n === 2 ? 3 : n === 1 ? 2 : 0;
      const evidence = named.slice(0, 3).map((t) => testimonialEv(ctx, t));
      const note = n === 0
        ? `Aucun témoignage nominatif détecté${visibleTests.length ? ` sur ${visibleTests.length} témoignage(s) trouvé(s)` : ''}.`
        : `${n} témoignage${n > 1 ? 's' : ''} nominatif${n > 1 ? 's' : ''} (nom d’une personne identifié${n > 1 ? 's' : ''}) sur ${visibleTests.length} témoignage${visibleTests.length > 1 ? 's' : ''} détecté${visibleTests.length > 1 ? 's' : ''}.`;
      push('av.nominatifs', earned, note, evidence);
    }
  }

  // AV3 — avis enrichis : photo, vidéo ou lien vérifiable (4)
  {
    const rich = visibleTests.filter((t) => t.hasPhoto || t.hasVideo || t.externalLinks.length > 0);
    const n = rich.length;
    const earned = n >= 3 ? 4 : n === 2 ? 3 : n === 1 ? 2 : 0;
    const evidence = rich.slice(0, 3).map((t) => {
      const parts = [t.hasPhoto ? 'photo' : '', t.hasVideo ? 'vidéo' : '', t.externalLinks[0] ? `lien ${t.externalLinks[0]}` : ''].filter(Boolean);
      return testimonialEv(ctx, t, `Preuve riche (${parts.join(', ')}) : `);
    });
    const note = n === 0
      ? 'Aucun témoignage lisible ne comporte de photo, de vidéo ou de lien vérifiable.'
      : `${n} témoignage${n > 1 ? 's' : ''} enrichi${n > 1 ? 's' : ''} (photo, vidéo ou lien vérifiable) sur ${visibleTests.length} détecté${visibleTests.length > 1 ? 's' : ''}.`;
    push('av.preuves-riches', earned, note, evidence);
  }

  // AV4 — témoignages datés (3)
  {
    const dated = visibleTests.filter((t) => Boolean(t.date || t.dateText));
    const n = dated.length;
    const earned = n >= 3 ? 3 : n === 2 ? 2 : n === 1 ? 1 : 0;
    const evidence = dated.slice(0, 3).map((t) => testimonialEv(ctx, t, `Daté « ${t.dateText ?? t.date?.toISOString().slice(0, 10)} » : `));
    const note = n === 0
      ? 'Aucun témoignage lisible ne comporte de date visible (mois et année ou date complète).'
      : `${n} témoignage${n > 1 ? 's' : ''} daté${n > 1 ? 's' : ''} sur ${visibleTests.length} détecté${visibleTests.length > 1 ? 's' : ''}.`;
    push('av.dates', earned, note, evidence);
  }

  // AV5 — source des avis identifiable (5)
  {
    const platformEvidence: EvidenceDraft[] = activeReviewPlatforms.slice(0, 3).map((h) =>
      h.source === 'lien'
        ? ev(h.pageUrl, `Lien vers une source tierce d’avis : ${h.name} — ${h.url}`, 'url')
        : ev(h.pageUrl, `Widget d’avis ${h.name} détecté : ${h.url}`, 'url'),
    );
    const webReviewEvidence = webReviewHits.slice(0, 3).map(webHitEvidence);
    const webOtherEvidence = webOtherHits.slice(0, 2).map(webHitEvidence);
    const webAbsentNote = webAbsentPhrase
      ? ` ${webAbsentPhrase} après ${web!.queries.length} recherches (${web!.queries.slice(0, 4).map((q) => `« ${q} »`).join(', ')}${web!.queries.length > 4 ? '…' : ''}).`
      : '';
    if (activeReviewPlatforms.length > 0) {
      const names = activeReviewPlatforms.map((h) => h.name).join(', ');
      push(
        'av.source-tierce',
        5,
        `Source tierce d’avis identifiable : ${names} (${activeReviewPlatforms[0].source === 'widget' ? 'widget ou script embarqué' : 'lien vers la plateforme'}).${webReviewHits.length ? ` Profil(s) également vérifié(s) en ligne le ${formatDateFr(web!.searchedAt)}.` : ''}`,
        [...platformEvidence, ...webReviewEvidence, ...webOtherEvidence],
      );
    } else if (webReviewHits.length > 0) {
      const labels = Array.from(new Set(webReviewHits.map((h) => h.platformLabel))).join(', ');
      const dated = formatDateFr(web!.searchedAt);
      push(
        'av.source-tierce',
        3,
        `Source tierce d’avis trouvée par la recherche en ligne (${labels}, vérifiée le ${dated}, statut HTTP et identité contrôlés) mais non reliée depuis les pages du site.`,
        [ev(homeUrl, `Recherche en ligne du ${dated} : ${webReviewHits.length} profil(s) d’avis vérifié(s) — ${webReviewHits.map((h) => `${h.platformLabel} (${h.url}, HTTP ${h.httpStatus === 'erreur' ? 'erreur' : h.httpStatus}, identité : ${h.matchedBy})`).join(' ; ')}`, 'url'), ...webReviewEvidence],
      );
    } else if (otherEmbeds.length > 0) {
      push(
        'av.source-tierce',
        3,
        `Contenu tiers embarqué (${Array.from(new Set(otherEmbeds.map((e) => EMBED_PLATFORM_LABEL[e.platform] ?? e.platform))).join(', ')}), mais aucune plateforme d’avis reconnue (Trustpilot, G2, Product Hunt, Google) détectée.${webAbsentNote}`,
        [...otherEmbeds.slice(0, 3).map((e) => ev(e.pageUrl, `Contenu tiers embarqué ${e.platform} : ${e.src}`, 'url')), ...webOtherEvidence],
      );
    } else if (visibleTests.length >= 2) {
      push(
        'av.source-tierce',
        3,
        `Avis publiés par la page elle-même (témoignages identifiés sur le site) ; aucune source tierce de type Trustpilot, G2, Product Hunt ou Google détectée.${webOtherHits.length ? ` Traces publiques vérifiées le ${formatDateFr(web!.searchedAt)} : ${Array.from(new Set(webOtherHits.map((h) => h.platformLabel))).join(', ')}.` : webAbsentNote}`,
        [...visibleTests.slice(0, 2).map((t) => testimonialEv(ctx, t)), ...webOtherEvidence],
      );
    } else if (visibleTests.length === 1) {
      push(
        'av.source-tierce',
        2,
        `Un seul témoignage, publié par la page elle-même ; aucune source tierce d’avis détectée.${webOtherHits.length ? ` Traces publiques vérifiées le ${formatDateFr(web!.searchedAt)} : ${Array.from(new Set(webOtherHits.map((h) => h.platformLabel))).join(', ')}.` : webAbsentNote}`,
        [testimonialEv(ctx, visibleTests[0]), ...webOtherEvidence],
      );
    } else if (webOtherHits.length > 0) {
      const dated = formatDateFr(web!.searchedAt);
      push(
        'av.source-tierce',
        0,
        `Aucune source tierce d’avis ni témoignage publié sur le site ; traces publiques vérifiées le ${dated} (${Array.from(new Set(webOtherHits.map((h) => h.platformLabel))).join(', ')}) sans avis client identifié.`,
        [ev(homeUrl, web!.summary, 'url'), ...webOtherEvidence],
      );
    } else if (webAbsentPhrase) {
      push(
        'av.source-tierce',
        0,
        `Aucune source tierce d’avis (Trustpilot, G2, Product Hunt, Google, widget) et aucun témoignage publié par la page. ${webAbsentPhrase} après ${web!.queries.length} recherches (${web!.queries.slice(0, 5).map((q) => `« ${q} »`).join(', ')}).`,
        [ev(homeUrl, `${webAbsentPhrase} — recherches : ${web!.queries.join(' ; ')}`, 'url')],
      );
    } else if (web && web.searchErrors.length > 0) {
      push(
        'av.source-tierce',
        0,
        `Non mesuré : aucune source tierce d’avis ni témoignage sur le site, et recherche en ligne non concluante le ${formatDateFr(web.searchedAt)} (${web.searchErrors[0]}).`,
        [ev(homeUrl, `Recherche en ligne non concluante : ${web.searchErrors.slice(0, 3).join(' ; ')}`, 'url')],
        homeUrl,
        { state: 'non_verifiable' },
      );
    } else {
      push('av.source-tierce', 0, 'Aucune source tierce d’avis (Trustpilot, G2, Product Hunt, Google, widget) et aucun témoignage publié par la page détecté.', []);
    }
  }

  /* ========================= Qualité du service (22) ========================= */

  // QS1 — preuves de résultats (6)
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
    const total = caseBlocks.length + resultTests.filter((t) => !caseBlocks.some((b) => b.extract.includes(t.quote.slice(0, 40)))).length;
    const earned = total >= 3 ? 6 : total === 2 ? 5 : total === 1 ? 4 : 0;
    const note = total === 0
      ? 'Aucune étude de cas ou citation comportant un résultat chiffré attribué à un client.'
      : `${total} preuve${total > 1 ? 's' : ''} de résultat chiffré${total > 1 ? 's' : ''} détectée${total > 1 ? 's' : ''} (${caseBlocks.length} étude(s) de cas, ${resultTests.length} citation(s) avec résultat chiffré).`;
    push('qs.preuves-resultats', earned, note, resultEvidence);
  }

  // QS2 — note moyenne affichée (4)
  {
    const numeric = allRatings.filter((r) => /\b(\d[.,]\d)\s*\/\s*(5|10)\b|(?:sur|out of)\s*(?:5|10)\b/i.test(r.text) && /\d[.,]\d/.test(r.text));
    if (numeric.length > 0) {
      push(
        'qs.note-moyenne',
        4,
        `Note moyenne chiffrée affichée : « ${truncate(numeric[0].text, 90)} ».`,
        withShot(
          ctx,
          numeric.slice(0, 3).map((r) => ev(r.pageUrl, `Note affichée : ${r.text}`)),
          'note',
          { sourceUrl: numeric[0].pageUrl, device: numeric[0].device },
        ),
      );
    } else {
      push('qs.note-moyenne', 0, 'Aucune note moyenne chiffrée (x/5 ou x/10) affichée sur les pages analysées.', []);
    }
  }

  // QS3 — étapes du service décrites (5)
  {
    const stepEvidence: EvidenceDraft[] = [];
    let best: { page: PageDoc; extract: string; count: number; hasHeading: boolean } | null = null;
    const STEP_HEADING_RE = /(comment (?:[çc]a )?(?:marche|fonctionne)|how it works|processus|[ée]tapes? (?:du service|de (?:la )?commande|du projet)|d[ée]roulement|mode d['’]emploi|en \d+ [ée]tapes?)/i;
    for (const page of pages) {
      const $ = page.$;
      // 1. Listes ordonnées dans le contenu (hors navigation, en-tête, pied de page).
      const ols = $('ol').toArray().filter((el) => $(el).closest('nav, header, footer, aside').length === 0);
      for (const ol of ols) {
        const items = $(ol).children('li').toArray().map((li) => normalizeWhitespace($(li).text())).filter((t) => t.length >= 12);
        if (items.length >= 2 && items.length <= 10) {
          const heading = normalizeWhitespace($(ol).closest('section, article, div').find('h2, h3, h4').first().text());
          const hasHeading = STEP_HEADING_RE.test(heading) || STEP_HEADING_RE.test($(ol).parent().text().slice(0, 220));
          const candidate = { page, extract: `Étapes : ${items.slice(0, 5).map((t, i) => `${i + 1}. ${truncate(t, 70)}`).join(' ; ')}`, count: items.length, hasHeading };
          const rank = (c: typeof candidate) => c.count * 2 + (c.hasHeading ? 10 : 0);
          if (!best || rank(candidate) > rank(best)) best = candidate;
        }
      }
      // 2. Éléments d’étape explicites (.step, .etape, [data-step]…) hors navigation.
      const stepEls = $('[class*="step" i], [class*="etape" i], [class*="étape" i], [data-step]').toArray().filter((el) => {
        if ($(el).closest('nav, header, footer, aside').length > 0) return false;
        const t = normalizeWhitespace($(el).text());
        return t.length >= 12 && t.length <= 260;
      });
      const deepestSteps = stepEls.filter((el) => !stepEls.some((o) => o !== el && $.contains(el, o)));
      if (deepestSteps.length >= 2 && deepestSteps.length <= 10) {
        const section = $(deepestSteps[0]).closest('section, article, div');
        const heading = normalizeWhitespace(section.find('h2, h3, h4').first().text());
        const hasHeading = STEP_HEADING_RE.test(heading) || STEP_HEADING_RE.test(section.text().slice(0, 220));
        const extract = deepestSteps.slice(0, 5).map((el, i) => `${i + 1}. ${truncate(normalizeWhitespace($(el).text()), 70)}`).join(' ; ');
        const candidate = { page, extract: `Étapes : ${extract}`, count: deepestSteps.length, hasHeading };
        const rank = (c: typeof candidate) => c.count * 2 + (c.hasHeading ? 10 : 0);
        if (!best || rank(candidate) > rank(best)) best = candidate;
      }
      // 3. Marqueurs textuels « Étape 1 … Étape 2 … Étape 3 » ou « Step 1… ».
      const markerRe = /\b(?:[ée]tape|step)\s*([1-9])\b/gi;
      const nums = new Set<number>();
      let mm: RegExpExecArray | null;
      while ((mm = markerRe.exec(page.contentText)) !== null) nums.add(Number(mm[1]));
      if (nums.size >= 2) {
        const maxNum = Math.max(...Array.from(nums));
        const idx = page.contentText.search(/\b(?:[ée]tape|step)\s*1\b/i);
        const candidate = {
          page,
          extract: excerpt(page.contentText, Math.max(0, idx), 190),
          count: Math.max(nums.size, maxNum <= 10 ? maxNum : nums.size),
          hasHeading: STEP_HEADING_RE.test(page.contentText.slice(0, 400)) || nums.size >= 2,
        };
        const rank = (c: typeof candidate) => c.count * 2 + (c.hasHeading ? 10 : 0);
        if (!best || rank(candidate) > rank(best)) best = candidate;
      }
    }
    if (best) {
      stepEvidence.push(ev(best.page.url, `${best.extract}${best.hasHeading ? '' : ' (aucun titre de section « étapes » détecté)'}`));
      const earned = best.count >= 3 && best.hasHeading ? 5 : best.count >= 3 ? 4 : best.hasHeading ? 3 : 2;
      const note = best.count >= 3 && best.hasHeading
        ? `${best.count} étapes ordonnées du service décrites dans une section dédiée (« ${truncate(best.extract, 110)} »).`
        : best.count >= 3
          ? `${best.count} étapes ordonnées détectées, mais sans titre de section explicite (« Comment ça marche », « Étapes »…).`
          : `${best.count} étape(s) détectée(s) seulement ; le déroulement du service n’est pas décrit de façon complète.`;
      push('qs.etapes-service', earned, note, stepEvidence);
    } else {
      push('qs.etapes-service', 0, 'Aucune liste ordonnée ou section décrivant les étapes du service (liste numérotée, « Comment ça marche », « Étape 1, 2, 3 ») détectée.', []);
    }
  }

  // QS4 — remboursement ou annulation (4)
  {
    const paid = hasPaidOffer(pages);
    const REFUND_RE = /(rembours(?:ement|é|ée|ons|able|ables)|satisfait ou rembours[ée]|money[- ]back|refund(?:s|able)?|annulation|r[ée]sili(?:ation|able|er|ez)|cancel(?:lation|able)?|r[ée]tractation|droit de r[ée]tractation)/i;
    const STRONG_REFUND_RE = /(rembours(?:ement|é|ée|ons|able)|satisfait ou rembours[ée]|money[- ]back|refund|annulation|r[ée]sili(?:ation|able|er)|cancel|r[ée]tractation)[^.\n]{0,90}?(\d+\s*(?:jours?|semaines?|mois|ans?|days?|weeks?|months?)|sous\s+\d+\s*(?:jours?|semaines?|mois)|[àa] tout moment|[àa] vie|conditions?|modalit[ée]s|frais)/i;
    if (!paid.paid) {
      push(
        'qs.remboursement-annulation',
        0,
        'Non mesuré : aucune offre payante (prix, abonnement, panier) détectée sur les pages analysées ; ce critère ne compte pas dans le potentiel récupérable.',
        [],
        homeUrl,
        { state: 'non_verifiable' },
      );
    } else {
      let strong: { page: PageDoc; extract: string } | null = null;
      let weak: { page: PageDoc; extract: string } | null = null;
      let strongReverse: { page: PageDoc; extract: string } | null = null;
      const reverseRe = /(\d+\s*(?:jours?|semaines?|mois|days?|weeks?|months?))[^.\n]{0,50}?(rembours|garanti|annul|r[ée]sili|refund|cancel)/i;
      for (const page of pages) {
        const m = STRONG_REFUND_RE.exec(page.text);
        if (m && m.index !== undefined && !strong) strong = { page, extract: excerpt(page.text, m.index, 150) };
        const r = reverseRe.exec(page.text);
        if (r && r.index !== undefined && !strongReverse) strongReverse = { page, extract: excerpt(page.text, r.index, 150) };
        const w = REFUND_RE.exec(page.text);
        if (w && w.index !== undefined && !weak) weak = { page, extract: excerpt(page.text, w.index, 150) };
      }
      if (strong || strongReverse) {
        const hit = (strong ?? strongReverse)!;
        push('qs.remboursement-annulation', 4, 'Politique de remboursement ou d’annulation explicite avec durée ou condition.', [
          ev(hit.page.url, `« ${hit.extract} »`),
        ]);
      } else if (weak) {
        push(
          'qs.remboursement-annulation',
          2,
          'Mention de remboursement ou d’annulation trouvée, mais sans durée ni condition exploitable.',
          [ev(weak.page.url, `« ${weak.extract} »`)],
        );
      } else {
        push(
          'qs.remboursement-annulation',
          0,
          'Aucune politique ni mention de remboursement ou d’annulation détectée, alors qu’une offre payante est présente.',
          [],
          paid.evidenceUrl || homeUrl,
        );
      }
    }
  }

  // QS5 — garanties affichées (3)
  {
    const GARANTIE_RES: RegExp[] = [
      /(garanti(?:e|es)?|garantie|guarantee|warranty|satisfait ou rembours[ée]|money[- ]back)[^.\n]{0,60}?(\d+\s*(?:jours?|mois|ans?|days?|months?|years?)|[àa] vie|[àa] tout moment|100\s*%|illimit[ée]e?)/i,
      /(\d+\s*(?:jours?|mois|ans?|days?|months?|years?))[^.\n]{0,40}?(rembours|garanti|satisfait ou rembours|money[- ]back)/i,
      /(disponibilit[ée]|uptime|SLA)[^.\n]{0,40}?\d+(?:[.,]\d+)?\s*%/i,
      /(support|assistance)[^.\n]{0,35}?(24\s*\/\s*7|7\s*\/\s*7|sous \d+\s*h(?:eures)?|[ée]ponse garantie|prioritaire d[ée]di[ée])/i,
    ];
    const NEG_RE = /(sans|aucune|non)\s+(?:garantie|remboursement|annulation)/i;
    let hit: { page: PageDoc; extract: string } | null = null;
    let vague: { page: PageDoc; extract: string } | null = null;
    for (const page of pages) {
      for (const re of GARANTIE_RES) {
        const m = re.exec(page.text);
        if (m && m.index !== undefined) {
          const before = page.text.slice(Math.max(0, m.index - 25), m.index);
          if (NEG_RE.test(before + m[0])) continue;
          hit = { page, extract: excerpt(page.text, m.index, 150) };
          break;
        }
      }
      if (hit) break;
      if (!vague) {
        const v = /\b(garanti(?:e|s)?|garantie|guarantee|warranty|satisfait ou rembours[ée])\b/i.exec(page.text);
        if (v && v.index !== undefined) vague = { page, extract: excerpt(page.text, v.index, 130) };
      }
    }
    if (hit) {
      push('qs.garanties', 3, 'Garantie explicite avec durée, niveau ou condition affichée.', [ev(hit.page.url, `« ${hit.extract} »`)]);
    } else if (vague) {
      push('qs.garanties', 1, 'Le mot « garantie » ou « satisfait ou remboursé » apparaît, mais sans durée ni condition vérifiable.', [ev(vague.page.url, `« ${vague.extract} »`)]);
    } else {
      push('qs.garanties', 0, 'Aucune garantie explicite avec durée ou condition affichée (satisfaction, disponibilité, délai, support).', []);
    }
  }

  /* ====================== Cookies et vie privée (14) ======================= */

  // CP1 — politique de confidentialité accessible (3)
  {
    const privacyPage =
      pageWithRole(ctx, 'confidentialite') ??
      pages.find((p) => /(confidentialite|confidentialité|privacy|donnees[-_]?personnelles|rgpd|data[-_]?protection)/i.test(new URL(p.url).pathname));
    const validPrivacy = validLink(ctx, /(privacy|confidentialit|rgpd|data[-_]?protection|donnees[-_]?personnelles)/i);
    if (privacyPage && privacyPage.wordCount >= 40) {
      push('cp.politique-confidentialite', 3, `Politique de confidentialité accessible (${privacyPage.wordCount} mots).`, [
        ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — « ${truncate(privacyPage.contentText, 160)} »`),
      ]);
    } else if (privacyPage && privacyPage.wordCount >= 15) {
      push('cp.politique-confidentialite', 2, `Une politique de confidentialité existe mais son contenu est court (${privacyPage.wordCount} mots).`, [
        ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — ${privacyPage.wordCount} mots.`, 'url'),
      ]);
    } else if (privacyPage) {
      push('cp.politique-confidentialite', 1, `Une page de confidentialité existe mais elle est presque vide (${privacyPage.wordCount} mots).`, [
        ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — ${privacyPage.wordCount} mots.`, 'url'),
      ]);
    } else if (validPrivacy) {
      push('cp.politique-confidentialite', 1, 'Un lien de politique de confidentialité valide existe, mais la page n’a pas pu être analysée (limite de pages).', [
        ev(validPrivacy.url, `Lien confidentialité valide : ${validPrivacy.url}`, 'url'),
      ]);
    } else {
      const absence = assessAbsence(ctx.probes, /(?:confidentialite|confidentialité|privacy|donnees[-_]?personnelles|données[-_]?personnelles)(?:\/|$)/i);
      const probeEv = probeEvidence(absence.probes);
      if (absence.clean404) {
        push('cp.politique-confidentialite', 0, `Aucune politique de confidentialité accessible : URLs probables testées en 404 constaté (${absence.detail}).`, probeEv);
      } else if (absence.foundUnread) {
        push('cp.politique-confidentialite', 0, `Non mesuré : une page de confidentialité existe (${absence.detail}) mais n’a pas pu être lue (limite de pages).`, probeEv, homeUrl, { state: 'non_verifiable' });
      } else {
        push('cp.politique-confidentialite', 0, `Non mesuré : aucune politique de confidentialité lue et vérification par URL probable incomplète (${absence.detail}).`, probeEv, homeUrl, { state: 'non_verifiable' });
      }
    }
  }

  // CP2 — page ou bandeau cookies présent (3)
  {
    const cookiePage = pages.find((p) => /\/(?:cookies?|cookies?-policy|politique-de-cookies|gestion-des-cookies)\/?/i.test(new URL(p.url).pathname));
    const privacyPage = pageWithRole(ctx, 'confidentialite');
    const cookieWordsOnPage = (p: PageDoc) => {
      const matches = p.text.match(/\bcookies?\b/gi)?.length ?? 0;
      return matches;
    };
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
    const evidence: EvidenceDraft[] = [];
    if (cookiePage) evidence.push(ev(cookiePage.url, `Page cookies : ${cookiePage.title || cookiePage.url} — ${cookiePageWords} mots, ${cookiePageMentions} mention(s) « cookie(s) ».`, 'url'));
    if (privacyCookieSection && !cookiePage) evidence.push(ev(privacyCookieSection.page.url, `Section cookies : « ${privacyCookieSection.extract} »`));
    if (banner) evidence.push(ev(banner.page.url, `Bandeau / outil de consentement : ${banner.extract}`));
    const cookieAbsence = assessAbsence(ctx.probes, /(?:cookies?|cookie[-_]?policy|politique-cookies|gestion-des-cookies)(?:\/|$)/i);
    const cookieProbeEv = probeEvidence(cookieAbsence.probes);
    const cookieDedicatedNote = cookieAbsence.clean404
      ? `aucune page cookies dédiée : URLs probables testées en 404 constaté (${cookieAbsence.detail})`
      : cookieAbsence.foundUnread
        ? `page cookies dédiée non lue (${cookieAbsence.detail}) : non mesurée`
        : `page cookies dédiée non vérifiée (non mesurée : ${cookieAbsence.detail})`;
    if (hasCookiePage && (hasCookieSection || banner)) {
      push('cp.cookies-page-bandeau', 3, `Page ou section cookies substantielle${banner ? ' et bandeau de consentement détecté' : ''}.`, evidence);
    } else if (hasCookiePage) {
      push('cp.cookies-page-bandeau', 2, `Page cookies accessible (${cookiePageWords} mots, ${cookiePageMentions} mention(s)) mais incomplète : ni bandeau de consentement ni section cookies détaillée dans la politique de confidentialité.`, evidence);
    } else if (hasCookieSection || banner) {
      const what = banner ? 'bandeau ou outil de consentement' : `section cookies dans la politique de confidentialité (${privacyCookieMentions} mention(s))`;
      push('cp.cookies-page-bandeau', 2, `Support cookies présent (${what}), mais incomplet : ${cookieDedicatedNote}.`, [...evidence, ...cookieProbeEv]);
    } else if (/\bcookies?\b/i.test(allText)) {
      const hit = pages.find((p) => /\bcookies?\b/i.test(p.text))!;
      const m = /\bcookies?\b/i.exec(hit.text)!;
      push('cp.cookies-page-bandeau', 1, `Simple mention de « cookies » sans bandeau de consentement ; ${cookieDedicatedNote}.`, [
        ev(hit.url, `« ${excerpt(hit.text, m.index ?? 0, 130)} »`),
        ...cookieProbeEv,
      ]);
    } else if (cookieAbsence.clean404) {
      push('cp.cookies-page-bandeau', 0, `Aucune page, section ou bandeau cookies : URLs probables testées en 404 constaté (${cookieAbsence.detail}).`, cookieProbeEv);
    } else if (cookieAbsence.foundUnread) {
      push('cp.cookies-page-bandeau', 0, `Non mesuré : une page cookies existe (${cookieAbsence.detail}) mais n’a pas pu être lue (limite de pages).`, cookieProbeEv, homeUrl, { state: 'non_verifiable' });
    } else {
      push('cp.cookies-page-bandeau', 0, `Non mesuré : aucune page, section ou bandeau cookies détecté et vérification par URL probable incomplète (${cookieAbsence.detail}).`, cookieProbeEv, homeUrl, { state: 'non_verifiable' });
    }
  }

  // CP3 — finalités des cookies listées (3)
  {
    const corpus = cookiesCorpus(pages);
    if (!/\bcookies?\b/i.test(corpus.text)) {
      const absence = assessAbsence(ctx.probes, /(?:cookies?|cookie[-_]?policy|politique-cookies|gestion-des-cookies)(?:\/|$)/i);
      const probeEv = probeEvidence(absence.probes);
      if (absence.clean404) {
        push('cp.finalites', 0, `Aucune explication sur les cookies : page cookies introuvable (URLs probables testées en 404 : ${absence.detail}) ; les finalités ne peuvent pas être listées.`, probeEv);
      } else if (absence.foundUnread) {
        push('cp.finalites', 0, `Non mesuré : une page cookies existe (${absence.detail}) mais n’a pas pu être lue (limite de pages).`, probeEv, homeUrl, { state: 'non_verifiable' });
      } else {
        push('cp.finalites', 0, `Non mesuré : aucune explication sur les cookies lue et vérification par URL probable incomplète (${absence.detail}).`, probeEv, homeUrl, { state: 'non_verifiable' });
      }
    } else {
      const hasFinalityWord = /finalit[ée]s?|purposes?|objectifs?/i.test(corpus.text);
      const found = COOKIE_PURPOSES.filter((p) => p.re.test(corpus.text));
      const source = corpus.sources.find((p) => /\bcookies?\b/i.test(p.text)) ?? pages[0];
      const m = /\bcookies?\b/i.exec(source.text);
      const evidence = m ? [ev(source.url, `Extrait cookies : « ${excerpt(source.text, m.index ?? 0, 180)} »`)] : [];
      if (found.length >= 2 && hasFinalityWord) {
        push('cp.finalites', 3, `Finalités des cookies listées : ${found.map((f) => f.label).join(', ')}.`, evidence);
      } else if (found.length >= 2) {
        push('cp.finalites', 2, `Plusieurs usages de cookies sont décrits (${found.map((f) => f.label).join(', ')}), mais le mot « finalités » ou une liste explicite manque sur les pages analysées.`, evidence);
      } else if (found.length === 1 || hasFinalityWord) {
        push('cp.finalites', 1, 'Les cookies sont mentionnés avec une explication vague, sans liste claire des finalités.', evidence);
      } else {
        push('cp.finalites', 0, 'Les cookies sont mentionnés sans finalités identifiables.', evidence);
      }
    }
  }

  // CP4 — consentement avant les traceurs non nécessaires (3, mesure navigateur réelle)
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

  // CP5 — sous-traitants cités (2)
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
    ];
    const preferred = [
      ...pages.filter((p) => p.role === 'confidentialite' || /\/(?:cookies?|confidentialite|privacy|mentions-legales|rgpd)\/?/i.test(new URL(p.url).pathname)),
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

  /* ======================= Sécurité et données (16) ======================== */

  // SD1 — HTTPS partout (4)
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
      push('sd.https-partout', 0, `Le site n’est pas servi intégralement en HTTPS (page en HTTP : ${bad}).`, [ev(bad, `URL analysée en HTTP : ${bad}`, 'url')]);
    } else if (uniqueLinks.length === 0) {
      push('sd.https-partout', 4, 'URL finale en HTTPS et aucun lien interne actif pointant en HTTP en clair.', [
        ev(homeUrl, `URL finale analysée : ${homeUrl} (HTTPS)`),
      ]);
    } else {
      const earned = uniqueLinks.length <= 2 ? 3 : 2;
      push('sd.https-partout', earned, `Site en HTTPS, mais ${uniqueLinks.length} lien(s) interne(s) pointent encore en HTTP en clair.`, [
        ev(homeUrl, `URL finale analysée : ${homeUrl} (HTTPS)`),
        ...uniqueLinks.slice(0, 2).map((l) => ev(l.pageUrl, `Lien interne en HTTP : ${l.url}`, 'url')),
      ]);
    }
  }

  // SD2 — en-têtes de sécurité réels (6)
  {
    const headers = home.headers ?? {};
    const headerEntries = Object.entries(headers);
    if (headerEntries.length === 0) {
      push(
        'sd.en-tetes-securite',
        0,
        'Non mesuré : les en-têtes HTTP réels de la page d’accueil n’ont pas pu être capturés.',
        [],
        homeUrl,
        { state: 'non_verifiable' },
      );
    } else {
      const hsts = headers['strict-transport-security'] ?? '';
      const csp = headers['content-security-policy'] ?? '';
      const xcto = headers['x-content-type-options'] ?? '';
      const hasHsts = /max-age\s*=\s*\d+/i.test(hsts);
      const hasCsp = csp.trim().length > 0;
      const hasNoSniff = /nosniff/i.test(xcto);
      const hasFrameAncestors = /\bframe-ancestors\b/i.test(csp);
      const earned = (hasHsts ? 2 : 0) + (hasCsp ? 2 : 0) + (hasNoSniff ? 1 : 0) + (hasFrameAncestors ? 1 : 0);
      const evidence: EvidenceDraft[] = [];
      evidence.push(ev(homeUrl, `Strict-Transport-Security : ${hasHsts ? hsts : 'absent ou sans max-age'}`, 'url'));
      evidence.push(ev(homeUrl, `Content-Security-Policy : ${hasCsp ? truncate(csp, 150) : 'absent'}`, 'url'));
      evidence.push(ev(homeUrl, `X-Content-Type-Options : ${xcto ? xcto : 'absent'}`, 'url'));
      evidence.push(ev(homeUrl, `frame-ancestors dans la CSP : ${hasFrameAncestors ? 'présent' : 'absent'}${headers['x-frame-options'] ? ` (X-Frame-Options: ${headers['x-frame-options']} présent mais non compté)` : ''}`, 'url'));
      const missing = [
        hasHsts ? '' : 'HSTS',
        hasCsp ? '' : 'CSP',
        hasNoSniff ? '' : 'X-Content-Type-Options: nosniff',
        hasFrameAncestors ? '' : 'frame-ancestors',
      ].filter(Boolean);
      const note = missing.length === 0
        ? 'Les quatre protections sont présentes dans les en-têtes HTTP réels : HSTS, CSP, X-Content-Type-Options: nosniff et frame-ancestors.'
        : `En-têtes HTTP réels lus sur ${homeUrl} : ${[hasHsts ? 'HSTS' : '', hasCsp ? 'CSP' : '', hasNoSniff ? 'X-Content-Type-Options' : '', hasFrameAncestors ? 'frame-ancestors' : ''].filter(Boolean).join(', ') || 'aucune protection'}. Manquant : ${missing.join(', ')}.`;
      push('sd.en-tetes-securite', earned, note, evidence);
    }
  }

  // SD3 — formulaires en HTTPS (2)
  {
    const forms: { page: PageDoc; action: string; https: boolean }[] = [];
    for (const page of pages) {
      const $ = page.$;
      $('form').each((_, el) => {
        const rawAction = ($(el).attr('action') ?? '').trim();
        let target = page.url;
        if (rawAction && !rawAction.startsWith('#') && !/^(?:javascript|mailto|tel):/i.test(rawAction)) {
          try {
            target = new URL(rawAction, page.url).toString();
          } catch {
            target = rawAction;
          }
        }
        forms.push({ page, action: target, https: target.startsWith('https://') });
      });
    }
    if (forms.length === 0) {
      push(
        'sd.formulaires-https',
        0,
        'Non mesuré : aucun formulaire détecté sur les pages analysées.',
        [],
        homeUrl,
        { state: 'non_verifiable' },
      );
    } else {
      const secure = forms.filter((f) => f.https).length;
      const insecure = forms.filter((f) => !f.https);
      const earned = insecure.length === 0 ? 2 : secure > 0 ? 1 : 0;
      const evidence = forms.slice(0, 4).map((f) =>
        ev(f.page.url, `Formulaire — action ${f.https ? 'HTTPS' : 'non HTTPS'} : ${f.action}`, 'url'),
      );
      const note = insecure.length === 0
        ? `${forms.length} formulaire${forms.length > 1 ? 's' : ''} analysé${forms.length > 1 ? 's' : ''}, tous en HTTPS.`
        : `${insecure.length} formulaire(s) sur ${forms.length} envoient vers une URL non HTTPS (${insecure.slice(0, 2).map((f) => f.action).join(', ')}).`;
      push('sd.formulaires-https', earned, note, evidence);
    }
  }

  // SD4 — mentions de chiffrement ou de conformité (4)
  {
    const CLAIMS: { label: string; re: RegExp; point: number }[] = [
      { label: 'conformité RGPD/GDPR', re: /\b(?:RGPD|GDPR|r[èe]glement g[ée]n[ée]ral sur la protection des donn[ée]es)\b/i, point: 1 },
      { label: 'chiffrement', re: /\b(?:chiffr(?:ement|é|ée|ons)|encrypt(?:ed|ion|s)?|TLS\s?1\.[23]|AES[- ]?(?:256|128)|SSL)\b/i, point: 1 },
      { label: 'hébergement / localisation des données', re: /\b(?:h[ée]berg(?:é|ée|ement|ons)|hosted (?:in|on|by)|data cent(?:er|re)s?|centre de donn[ée]es|serveurs? (?:situ[ée]s? )?(?:en|au|aux|[àa]))\b/i, point: 1 },
      { label: 'certification de sécurité', re: /\b(?:ISO\s?2700[01]|SOC\s?2(?:\s+Type\s+II)?|PCI[- ]?DSS|HDS|Cyber Essentials)\b/i, point: 1 },
    ];
    const found: { label: string; page: PageDoc; extract: string; point: number }[] = [];
    for (const claim of CLAIMS) {
      for (const page of pages) {
        const m = claim.re.exec(page.text);
        if (m && m.index !== undefined) {
          found.push({ label: claim.label, page, extract: excerpt(page.text, m.index, 140), point: claim.point });
          break;
        }
      }
    }
    const earned = found.reduce((sum, f) => sum + f.point, 0);
    const note = found.length === 0
      ? 'Aucune mention explicite de chiffrement, de conformité RGPD, d’hébergement ou de certification de sécurité affichée par le site.'
      : `Mentions affichées par le site (non vérifiées par Clairmark) : ${found.map((f) => f.label).join(', ')}. Extrait : « ${truncate(found[0].extract, 100)} ».`;
    const evidence = found.slice(0, 4).map((f) => ev(f.page.url, `${f.label} : « ${f.extract} »`));
    push('sd.mentions-chiffrement-conformite', earned, note, evidence);
  }

  /* ====================== Mise en page (secondaire) (2) ==================== */

  // LAY1 — lisibilité mobile (1) : mesure réelle navigateur uniquement
  if (!(R && R.mode !== 'html_brut')) {
    push(
      'lay.lisibilite-mobile',
      0,
      'Non mesuré : la lisibilité réelle en mobile 390×844 exige le rendu navigateur ; lecture HTML brut.',
      [],
      homeUrl,
      { state: 'non_verifiable' },
    );
  } else {
    const metrics = R.mobileMetrics;
    const homeMobile = signals.find((s) => s.page.render?.device === 'mobile' && (s.page.role === 'accueil' || s.page.url === homeUrl))?.page ?? home;
    const viewport = homeMobile.viewport ?? home.viewport ?? '';
    const viewportOk = /width\s*=\s*device-width/i.test(viewport);
    if (!metrics) {
      push(
        'lay.lisibilite-mobile',
        0,
        'Non mesuré : la version mobile 390×844 de l’accueil n’a pas pu être rendue.',
        [],
        homeUrl,
        { state: 'non_verifiable', shot: 'premier-ecran' },
      );
    } else {
      const sizes = metrics.proofFontSource === 'preuve' ? metrics.proofFontSizes : metrics.paragraphFontSizes;
      const minFont = sizes.length ? Math.min(...sizes) : null;
      const fontOk = minFont !== null && minFont >= 14;
      const overflowOk = metrics.horizontalOverflow <= 2;
      const contrastOk = metrics.contrast.failures.length === 0;
      const tapsOk = metrics.smallTapTargets.count === 0;
      const ok = viewportOk && fontOk && overflowOk && contrastOk && tapsOk;
      const evidence: EvidenceDraft[] = [];
      evidence.push({
        type: 'capture',
        sourceUrl: R.mobileUrl ?? homeUrl,
        extract: `Viewport ${viewportOk ? `présent (${viewport})` : 'absent ou sans width=device-width'} ; police ${minFont !== null ? `${minFont} px` : 'non mesurée'} ; débordement horizontal ${metrics.horizontalOverflow} px ; contraste ${metrics.contrast.failures.length === 0 ? 'conforme' : `${metrics.contrast.failures.length} échec(s)`} ; cibles tactiles sous 40 px : ${metrics.smallTapTargets.count}.`,
      });
      if (!viewportOk) evidence.push({ type: 'capture', sourceUrl: homeMobile.url, extract: 'Balise viewport absente ou sans width=device-width dans le DOM rendu.', selector: 'head > meta[name="viewport"]' });
      if (metrics.horizontalOverflow > 2) {
        evidence.push({ type: 'capture', sourceUrl: R.mobileUrl ?? homeUrl, extract: `Débordement horizontal de ${metrics.horizontalOverflow} px depuis : ${metrics.overflowElements.slice(0, 3).join(', ') || 'élément non identifié'}.` });
      }
      if (metrics.contrast.failures.length > 0) {
        const f = metrics.contrast.failures[0];
        evidence.push({ type: 'capture', sourceUrl: R.mobileUrl ?? homeUrl, extract: `Contraste insuffisant ${f.ratio}:1 (${f.color} sur ${f.background}) pour « ${truncate(f.text, 60)} ».` });
      }
      if (metrics.smallTapTargets.count > 0) {
        evidence.push({ type: 'capture', sourceUrl: R.mobileUrl ?? homeUrl, extract: `Cibles tactiles sous 40 px : ${metrics.smallTapTargets.samples.slice(0, 3).join(' ; ')}.` });
      }
      const noteParts = [
        `Mesures réelles en mobile 390×844 : viewport ${viewportOk ? 'présent' : 'absent'}`,
        `police du texte ${minFont !== null ? `${minFont} px (${metrics.proofFontSource === 'preuve' ? 'témoignages' : 'paragraphes'})` : 'non mesurée'}`,
        metrics.horizontalOverflow > 2 ? `débordement horizontal de ${metrics.horizontalOverflow} px` : 'aucun débordement horizontal',
        metrics.contrast.failures.length > 0 ? `${metrics.contrast.failures.length} texte(s) sous le contraste minimal` : 'contraste du texte conforme',
        metrics.smallTapTargets.count > 0 ? `${metrics.smallTapTargets.count} cible(s) tactile(s) sous 40 px` : 'cibles tactiles assez grandes',
      ];
      push('lay.lisibilite-mobile', ok ? 1 : 0, `${noteParts.join(' ; ')}.`, evidence, homeUrl, { shot: 'lisibilite', sourceUrl: R.mobileUrl ?? homeUrl, device: 'mobile' });
    }
  }

  // LAY2 — preuve visible au premier écran (1)
  if (!(R && R.mode !== 'html_brut')) {
    push(
      'lay.preuve-premier-ecran',
      0,
      'Non mesuré : la position réelle de la preuve dans le premier écran exige le rendu navigateur ; lecture HTML brut.',
      [],
      homeUrl,
      { state: 'non_verifiable' },
    );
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
      push('lay.preuve-premier-ecran', 0, 'Aucune preuve sociale détectée sur la page d’accueil rendue (témoignage, note ou logos clients).', [], homeUrl, { shot: 'premier-ecran', sourceUrl: best.pageUrl, device: best.device });
    } else if (measured.length === 0) {
      push('lay.preuve-premier-ecran', 0, 'Non mesuré : la position de la preuve dans le premier écran n’a pas été remontée par le navigateur.', firstProofEv, homeUrl, { state: 'non_verifiable', ...shotOpts });
    } else if (inViewport) {
      const proofDev = measured.find((v) => v.firstProofInViewport === true)?.device;
      push('lay.preuve-premier-ecran', 1, `Preuve visible sans défiler dans le premier écran (mesuré dans le navigateur, version ${proofDev === 'mobile' ? 'mobile 390 px' : 'bureau 1280 px'}).`, firstProofEv, homeUrl, shotOpts);
    } else {
      push('lay.preuve-premier-ecran', 0, 'Une preuve existe sur l’accueil, mais elle est placée sous le premier écran : le visiteur doit défiler pour la voir.', firstProofEv, homeUrl, shotOpts);
    }
  }

  // Ordre stable = ordre de la grille v3.
  const order = new Map(Array.from(CRITERIA_BY_ID.keys()).map((id, i) => [id, i]));
  return results.sort((a, b) => (order.get(a.criterionId) ?? 0) - (order.get(b.criterionId) ?? 0));
}
