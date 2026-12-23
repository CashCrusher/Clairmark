import type { Element } from 'domhandler';
import { excerpt, normalizeWhitespace, parsePage, resolveHref, truncate } from './html';
import type { CheerioAPI, PageDoc, RenderDevice } from './html';

/**
 * Détection par règles des signaux de preuve sociale dans une page HTML.
 * Tout est heuristique et déterministe : mêmes entrées → mêmes sorties.
 */

export interface TestimonialSignals {
  pageUrl: string;
  /** Appareil de la variante rendue (mobile ou bureau). */
  device?: RenderDevice;
  quote: string;
  author: string | null;
  role: string | null;
  attribution: string;
  hasPhoto: boolean;
  externalLinks: string[];
  dateText: string | null;
  date: Date | null;
  hasVideo: boolean;
  /** Exemple fictif ou démonstration affiché par le site (jamais compté comme avis réel). */
  isExample: boolean;
  isCapture: boolean;
  nearCta: boolean;
  elementIndex: number;
  hidden: boolean;
}

export interface LogosSignals {
  name: string;
  href: string | null;
  pageUrl: string;
  device?: RenderDevice;
}

export interface RatingSignals {
  text: string;
  pageUrl: string;
  device?: RenderDevice;
}

export interface EmbedSignals {
  platform: string;
  src: string;
  pageUrl: string;
  device?: RenderDevice;
}

export interface VisualProofSignals {
  pageUrl: string;
  label: string;
  context: string;
  device?: RenderDevice;
}

export interface PageSignals {
  page: PageDoc;
  testimonials: TestimonialSignals[];
  logos: LogosSignals[];
  videos: { src: string; inProof: boolean }[];
  ratings: RatingSignals[];
  embeds: EmbedSignals[];
  visualProofs: VisualProofSignals[];
  ctas: string[];
  firstScreenRatio: number | null;
  hasHiddenProof: boolean;
}

/* ------------------------------- Expressions ------------------------------- */

export const CTA_RE =
  /(essayer|essai gratuit|démarrer|commencer|réserver|demander une démo|demander une demo|réserver une démo|booker|démo gratuite|s['’]inscrire|inscription|créer (mon|un) compte|créer mon espace|get started|start (for )?free|try (it )?free|book a demo|sign up|parler à un expert|planifier un appel|voir la démo|auditer mon site)/i;

export const PROOF_MARKER_RE =
  /(ils nous font confiance|ils en parlent|témoignages?\b|temoignages?\b|avis (?:clients?|vérifiés|verifies)|ce que (?:disent|pensent)|rejoints par|wall of love|trusted by|testimonials?\b|note de \d|[0-4][,.]\d\s*\/\s*5|★{4,5})/i;

const TESTIMONIAL_TOKEN_RE = /(?:^|[-_])(testimonial|temoignage|témoignage|review|quote|citation|avis)(?:[-_]|$)/i;

const ROLE_RE =
  /\b(directeur|directrice|director|ceo|cto|cmo|coo|cfo|fondateur|fondatrice|founder|co[- ]fondateur|head|manager|responsable|chef|lead|président|présidente|presidente|owner|gérant|gérante|consultant|consultante|freelance|avocat|avocate|marketing|ventes|sales|produit|product|ops|growth|partenaire|associé|associée|VP|COO)\b/i;

const NAME_STOP_RE =
  /\b(directeur|directrice|director|ceo|cto|cmo|coo|cfo|fondateur|fondatrice|founder|head|manager|responsable|chef|lead|président|présidente|presidente|owner|gérant|gérante|consultant|consultante|freelance|chez|at|@|http|www|marketing|ventes|sales|produit|product|ops|growth)\b/i;

const MONTHS: Record<string, number> = {
  janvier: 0, fevrier: 1, février: 1, mars: 2, avril: 3, mai: 4, juin: 5, juillet: 6, aout: 7, août: 7,
  septembre: 8, octobre: 9, novembre: 10, decembre: 11, décembre: 11,
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8,
  october: 9, november: 10, december: 11,
};
const MONTH_RE =
  '(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre|january|february|march|april|may|june|july|august|september|october|november|december)';

/* ---------------------------------- Dates ---------------------------------- */

export interface FoundDate {
  text: string;
  date: Date;
}

/** Cherche une date exploitable dans un texte (mois + année, jj/mm/aaaa, année seule, « il y a X mois »). */
export function findDate(raw: string, now: Date): FoundDate | null {
  const text = normalizeWhitespace(raw);
  if (!text) return null;

  let m = text.match(new RegExp(`(\\d{1,2})[\\s./-]+${MONTH_RE}\\.?[\\s,./-]+(20\\d{2})`, 'i'));
  if (m) {
    const month = MONTHS[normalizeMonth(m[2])];
    const day = Number(m[1]);
    if (month !== undefined && day >= 1 && day <= 31) {
      return { text: m[0], date: new Date(Date.UTC(Number(m[3]), month, day)) };
    }
  }
  m = text.match(new RegExp(`${MONTH_RE}\\.?[\\s,./-]+(20\\d{2})`, 'i'));
  if (m) {
    const month = MONTHS[normalizeMonth(m[1])];
    if (month !== undefined) {
      return { text: m[0], date: new Date(Date.UTC(Number(m[2]), month, 15)) };
    }
  }
  m = text.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return { text: m[0], date: new Date(Date.UTC(Number(m[3]), month, day)) };
    }
  }
  m = text.match(/il y a\s+(\d{1,2})\s+(mois|semaines?|ans?|jours?)/i);
  if (m) {
    const n = Number(m[1]);
    const unit = m[2].toLowerCase();
    const date = new Date(now.getTime());
    if (unit.startsWith('mois')) date.setUTCMonth(date.getUTCMonth() - n);
    else if (unit.startsWith('semaine')) date.setUTCDate(date.getUTCDate() - n * 7);
    else if (unit.startsWith('an')) date.setUTCFullYear(date.getUTCFullYear() - n);
    else date.setUTCDate(date.getUTCDate() - n);
    return { text: m[0], date };
  }
  m = text.match(/\b(20\d{2})\b/);
  if (m) {
    const year = Number(m[1]);
    if (year <= now.getUTCFullYear() + 1) {
      return { text: m[0], date: new Date(Date.UTC(year, 5, 15)) };
    }
  }
  return null;
}

function normalizeMonth(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Extrait la date à partir d'un élément (<time datetime> prioritaire) ou d'un texte. */
function findDateInElement($: CheerioAPI, el: Element, text: string, now: Date): FoundDate | null {
  const time = $(el).find('time[datetime], time').first();
  if (time.length) {
    const raw = time.attr('datetime') || time.text();
    const iso = raw.match(/(20\d{2})-(\d{2})-(\d{2})/);
    if (iso) {
      return {
        text: normalizeWhitespace(time.text()) || iso[0],
        date: new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))),
      };
    }
    const parsed = findDate(raw, now);
    if (parsed) return parsed;
  }
  return findDate(text, now);
}

/* ------------------------------- Attribution ------------------------------- */

export function looksLikeName(value: string): boolean {
  const v = normalizeWhitespace(value);
  if (v.length < 3 || v.length > 60) return false;
  if (/[\d@/:]/.test(v)) return false;
  const words = v.replace(/[.,]/g, ' ').split(' ').filter(Boolean);
  if (words.length < 2 || words.length > 5) return false;
  return words.every((w) => /^[A-ZÀ-ÖØ-Þ]/.test(w)) && !NAME_STOP_RE.test(v);
}

export function looksLikeRole(value: string): boolean {
  const v = normalizeWhitespace(value);
  if (v.length < 3 || v.length > 120) return false;
  return ROLE_RE.test(v) || /\bchez\b|\bat\b|@/.test(v);
}

/** Sépare « Prénom Nom, Directrice chez Acme » en nom + fonction. */
export function splitAttribution(raw: string): { name: string | null; role: string | null } {
  const text = normalizeWhitespace(raw).replace(/^[—–\-|·\s]+/, '');
  if (!text) return { name: null, role: null };
  const parts = text.split(/\s*[,—–|·]\s*|\s+[-]\s+/).map((p) => p.trim()).filter(Boolean);
  let name: string | null = null;
  let role: string | null = null;
  for (const part of parts) {
    if (!name && looksLikeName(part)) {
      name = part;
    } else if (!role && (looksLikeRole(part) || (name && part.length > 2))) {
      role = part;
    }
  }
  if (!name && parts.length === 1) {
    const chez = text.split(/\s+(?:chez|at)\s+/i);
    if (chez.length === 2 && looksLikeName(chez[0])) {
      return { name: chez[0], role: `chez ${chez[1]}` };
    }
  }
  return { name, role };
}

/* ------------------------------- Témoignages ------------------------------- */

function tokensOf($: CheerioAPI, el: Element): string {
  return `${$(el).attr('class') ?? ''} ${$(el).attr('id') ?? ''} ${$(el).attr('data-testimonial') !== undefined || $(el).attr('data-temoignage') !== undefined ? 'testimonial' : ''}`;
}

function isTestimonialToken($: CheerioAPI, el: Element): boolean {
  return tokensOf($, el)
    .split(/[\s]+/)
    .some((token) => token && TESTIMONIAL_TOKEN_RE.test(token));
}

const VIDEO_RE = /(youtube\.com|youtu\.be|vimeo\.com|wistia\.|loom\.com|player\.|video)/i;
const CAPTURE_TOKEN_RE = /(twitter-tweet|instagram-media|trustpilot|g2-embed|linkedin-embed|capterra)/i;

function hasHiddenStyle($: CheerioAPI, el: Element): boolean {
  if ($(el).attr('hidden') !== undefined) return true;
  if ($(el).attr('aria-hidden') === 'true') return true;
  return /display\s*:\s*none|visibility\s*:\s*hidden/i.test($(el).attr('style') ?? '');
}

export interface CtaSignal {
  index: number;
  /** Section / en-tête / article qui contient le bouton (null si aucun). */
  container: Element | null;
}

export function extractTestimonials(
  page: PageDoc,
  now: Date,
  ctaSignals: CtaSignal[],
  elementIndex: Map<Element, number>,
): TestimonialSignals[] {
  const $ = page.$;
  const all = $('body *').toArray();
  const rawCandidates: Element[] = [];
  for (const el of all) {
    const tag = el.tagName?.toLowerCase();
    if (tag === 'blockquote' || (tag === 'figure' && $(el).find('blockquote, [class*="quote"]').length > 0) || isTestimonialToken($, el)) {
      if (tag === 'nav' || $(el).closest('nav, footer').length > 0) continue;
      rawCandidates.push(el);
    }
  }
  // Repli : sections « Témoignages / Avis / Ils nous font confiance » dont les cartes
  // n'utilisent ni <blockquote> ni de classe explicite (texte entre guillemets + attribution).
  $('h1, h2, h3, h4, [role="heading"]').each((_, h) => {
    const heading = normalizeWhitespace($(h).text());
    if (!heading || heading.length > 120 || !PROOF_MARKER_RE.test(heading)) return;
    const section = $(h).closest('section, article, div');
    if (!section.length || $(h).closest('nav, footer').length > 0) return;
    const sectionText = normalizeWhitespace(section.text());
    if (sectionText.length > 6000) return;
    section.find('blockquote, figure, article, li, [class*="card" i], [class*="item" i], [class*="slide" i]').each((__, card) => {
      if ($(card).closest('nav, footer').length > 0) return;
      if (rawCandidates.some((c) => c === card || $.contains(c, card))) return;
      const text = normalizeWhitespace($(card).text());
      if (text.length < 40 || text.length > 900) return;
      if (!/[«“"]/.test(text)) return;
      rawCandidates.push(card);
    });
  });
  // Un <blockquote> est rattaché à son encadré (figure, carte témoignage) pour récupérer l'attribution.
  // On cherche un ancêtre (jamais le blockquote lui-même, dont la classe contient souvent « quote »).
  const mapped: Element[] = [];
  for (const el of rawCandidates) {
    let target: Element = el;
    if (el.tagName?.toLowerCase() === 'blockquote') {
      const wrapper = $(el)
        .parent()
        .closest('figure, [class*="testimonial" i], [class*="temoignage" i], [class*="review" i], [class*="quote" i], [class*="citation" i], [class*="card" i]');
      if (wrapper.length) {
        const wrapperText = normalizeWhitespace(wrapper.text());
        const quoteText = normalizeWhitespace($(el).text());
        // Garde-fou : ne pas avaler une section entière autour de la citation.
        if (wrapperText.length <= quoteText.length + 300) target = wrapper[0] as Element;
      }
    }
    if (!mapped.includes(target)) mapped.push(target);
  }
  // Ne garder que les éléments les plus profonds (pas de conteneur qui englobe d'autres candidats).
  const candidates = mapped.filter(
    (el) => !mapped.some((other) => other !== el && $.contains(el, other)),
  );

  const results: TestimonialSignals[] = [];
  const seen = new Set<string>();

  for (const el of candidates) {
    const node = $(el);
    const fullText = normalizeWhitespace(node.text());
    if (fullText.length < 20) continue;

    // Citation : blockquote imbriqué, sinon premier paragraphe, sinon texte complet.
    const nestedQuote = node.find('blockquote').first();
    let quote = '';
    if (nestedQuote.length && nestedQuote[0] !== el) {
      quote = normalizeWhitespace(nestedQuote.text());
    } else {
      const firstP = node.find('p').first();
      quote = firstP.length ? normalizeWhitespace(firstP.text()) : fullText;
    }
    if (quote.length > 700) quote = truncate(quote, 700);
    // Données techniques (JSON/JS embarqué dans un widget) : ce n'est pas un texte lisible par le visiteur.
    if (/^[\[{<]/.test(quote) || /\?"[a-z_][\w-]*\?"\s*:/.test(quote)) continue;
    const letters = (quote.match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g) ?? []).length;
    if (quote.length > 20 && letters / quote.length < 0.45) continue;

    // Attribution : champs explicites, sinon figcaption / cite / footer / strong.
    const nameEl = node.find('[class*="author" i], [class*="name" i], [class*="nom" i]').not('img').first();
    const roleEl = node.find('[class*="role" i], [class*="poste" i], [class*="fonction" i], [class*="job" i], [class*="company" i], [class*="societe" i], [class*="entreprise" i]').first();
    let attributionText = '';
    const attrEl = node.find('figcaption, cite, footer, [class*="attribution" i]').first();
    if (attrEl.length) attributionText = normalizeWhitespace(attrEl.text());
    else {
      const strong = node.find('strong, b').last();
      if (strong.length && strong.text().trim() !== quote) attributionText = normalizeWhitespace(strong.parent().text());
    }
    // Repli générique : feuilles de texte hors citation et hors logo (nom, société, poste…).
    // Ex. carte Linear : « Chintan Turakhia » + « Coinbase » concaténés dans le DOM mais dans deux éléments distincts.
    if (!attributionText) {
      const leafParts: string[] = [];
      node.find('*').each((_, child) => {
        if (leafParts.length >= 6) return;
        if ($(child).closest('blockquote, svg, script, style, figure img').length > 0) return;
        let direct = '';
        for (const n of child.children ?? []) {
          if (n.type === 'text') direct += ` ${n.data ?? ''}`;
        }
        const clean = normalizeWhitespace(direct);
        if (clean.length < 2 || clean.length > 80) return;
        if (quote.includes(clean)) return;
        if (!leafParts.includes(clean)) leafParts.push(clean);
      });
      if (leafParts.length > 0) {
        // Le nom et la société se suivent souvent sans séparateur dans le texte agrégé.
        const joined = leafParts.join(', ');
        if (looksLikeName(leafParts[0]) || leafParts.some((p) => looksLikeName(p))) attributionText = joined;
      }
    }

    let author: string | null = null;
    let role: string | null = null;
    if (nameEl.length && normalizeWhitespace(nameEl.text())) {
      const candidate = normalizeWhitespace(nameEl.text());
      if (looksLikeName(candidate)) author = candidate;
    }
    if (roleEl.length && normalizeWhitespace(roleEl.text())) {
      role = normalizeWhitespace(roleEl.text());
    }
    if (!author || !role) {
      const parsed = splitAttribution(attributionText || (nameEl.length ? '' : fullText.slice(Math.max(0, fullText.length - 90))));
      author = author ?? parsed.name;
      role = role ?? parsed.role;
      // Société seule après le nom : « Chintan Turakhia, Coinbase ».
      if (author && !role && attributionText) {
        const rest = attributionText
          .split(/\s*[,—–|·]\s*/)
          .map((p) => p.trim())
          .filter((p) => p && p.toLowerCase() !== author!.toLowerCase());
        if (rest.length === 1 && rest[0].length >= 2 && rest[0].length <= 80) role = rest[0];
      }
    }
    // Un nom ne doit pas être un fragment de la citation elle-même.
    if (author && quote.toLowerCase().includes(author.toLowerCase()) && !attributionText) author = author;

    const imgs = node.find('img').filter((_, img) => {
      const cls = ($(img).attr('class') ?? '') + ' ' + ($(img).attr('src') ?? '');
      return !/logo|icon|badge|sprite/i.test(cls);
    });
    const hasPhoto = imgs.length > 0;

    const videoEls = node.find('video, iframe').filter((_, f) => {
      const src = ($(f).attr('src') ?? '') + ' ' + ($(f).attr('data-src') ?? '');
      return VIDEO_RE.test(src);
    });
    const captionText = normalizeWhitespace(node.find('figcaption, [class*="caption" i], [class*="video" i]').text());
    const hasVideo =
      videoEls.length > 0 ||
      /(?:^|[·•|—–\-\s])(?:vid[ée]o|video)(?:$|[·•|—–\-\s])/i.test(captionText || fullText.slice(0, 200)) ||
      node.find('[class*="video" i], [class*="play" i], [aria-label*="vidéo" i], [aria-label*="video" i]').length > 0;
    // Exemples fictifs / démonstrations : affichés par le site mais ce ne sont pas de vrais avis.
    const wrapper = node.closest('figure, article, li, [class*="card" i], [class*="temoign" i], [class*="testimonial" i], [class*="review" i], [class*="avis" i]');
    const wrapperText = wrapper.length && normalizeWhitespace(wrapper.text()).length <= fullText.length + 320 ? normalizeWhitespace(wrapper.text()) : fullText;
    const exampleContext = `${captionText} ${wrapperText} ${quote}`;
    const isExample = /(client fictif|nom et visage fictifs?|fictif|fictive|exemple de rendu|exemple recueilli|exemple illustratif|exemple de t[ée]moignage|exemples? (?:de|d['’])\s*(?:rendu|client|t[ée]moignage)|aucun t[ée]moignage client n['’]est affich[ée])/i.test(exampleContext) ||
      /(?:^|[·•|—–\-]\s*)exemple(?:\s*[·•|—–\-]|\s*$)/i.test(captionText || wrapperText);

    const externalLinks: string[] = [];
    node.find('a[href]').each((_, a) => {
      const resolved = resolveHref(page.url, $(a).attr('href'));
      if (resolved && resolved.hostname.replace(/^www\./, '') !== new URL(page.url).hostname.replace(/^www\./, '')) {
        externalLinks.push(resolved.toString());
      }
    });

    const dateInfo = findDateInElement($, el, fullText, now);
    const idx = elementIndex.get(el) ?? 0;
    const testContainer = ($(el).closest('section, header, article')[0] as Element | undefined) ?? null;
    const nearCta = ctaSignals.some(
      (c) => (testContainer !== null && c.container === testContainer) || Math.abs(c.index - idx) <= 20,
    );
    const isCapture = CAPTURE_TOKEN_RE.test(tokensOf($, el) + ' ' + node.find('iframe').map((_, f) => $(f).attr('src') ?? '').get().join(' ')) ||
      node.find('.twitter-tweet, .instagram-media, .trustpilot-widget, [class*="embedly"]').length > 0;
    const key = `${fullText.slice(0, 80)}|${idx}`;
    if (seen.has(key)) continue;
    seen.add(key);

    results.push({
      pageUrl: page.url,
      device: page.render?.device,
      quote: truncate(quote, 400),
      author,
      role,
      attribution: attributionText,
      hasPhoto,
      externalLinks: Array.from(new Set(externalLinks)).sort(),
      dateText: dateInfo?.text ?? null,
      date: dateInfo?.date ?? null,
      hasVideo,
      isExample,
      isCapture,
      nearCta,
      elementIndex: idx,
      hidden: hasHiddenStyle($, el) || $(el).parents('[hidden], [aria-hidden="true"]').length > 0,
    });
  }
  return results;
}

/* ---------------------------------- Logos ---------------------------------- */

const LOGO_CONTAINER_TOKEN_RE = /(?:^|[-_])(logos?|logo-wall|clients?|customers?|partenaires?|partners?|trusted|trust|brands?|references|rejoints)(?:[-_]|$)/i;
const LOGO_HEADING_RE =
  /(ils nous font confiance|rejoints par|partenaires?|trusted by|powering|world.?s best|companies like|used by|teams at|join .* teams|loved by|they trust us|font confiance|nos clients|our (?:customers|clients)|clients? (?:love|worldwide)|marques? partenaires)/i;
const PHOTO_ALT_RE = /(portrait|headshot|avatar|profile picture|photo de|screenshot|capture d|team member|visage|personne)/i;
const LOGO_ALT_RE = /(?:^|\s)logos?(?:\s|$)|logo$/i;

/** Taille rendue annotée par le navigateur (data-cm-w / data-cm-h), sinon null (HTML brut). */
function mediaSize($: CheerioAPI, el: Element): { w: number; h: number } | null {
  const w = Number($(el).attr('data-cm-w'));
  const h = Number($(el).attr('data-cm-h'));
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) return { w, h };
  return null;
}

/** Un média ressemble-t-il à un logo client (taille, alt, pas une photo ni une icône) ? */
function isLogoish($: CheerioAPI, el: Element, strict: boolean): boolean {
  const tag = el.tagName?.toLowerCase();
  if (tag !== 'img' && tag !== 'svg') return false;
  if (tag === 'svg' && $(el).parent().closest('svg').length > 0) return false;
  const alt = normalizeWhitespace(
    $(el).attr('alt') ?? $(el).attr('aria-label') ?? $(el).find('title').first().text() ?? '',
  );
  const src = `${$(el).attr('src') ?? ''} ${$(el).attr('class') ?? ''}`;
  if (PHOTO_ALT_RE.test(alt) && !/logo/i.test(alt)) return false;
  if (/(?:^|[-_/])(icon|ico|arrow|chevron|check|star|flag|emoji|badge|sprite)(?:[-_./]|$)/i.test(src) && !/logo/i.test(alt)) return false;
  const size = mediaSize($, el);
  if (size) {
    if (size.h < 10 || size.h > 110) return false;
    if (size.w < 12 || size.w > 320) return false;
    if (size.h > size.w * 1.8) return false;
    const looksLikeLogo = LOGO_ALT_RE.test(alt);
    if (!looksLikeLogo) {
      // Sans mention « logo » : écarter les carrés (avatars, icônes) et les vignettes très plates.
      if (size.h < 14 || size.h > 72) return false;
      if (size.w < size.h * 1.15) return false;
      if (strict) return false;
    }
    return true;
  }
  // HTML brut (pas de taille rendue) : heuristique sur l'alt.
  if (strict) return LOGO_ALT_RE.test(alt) && alt.length <= 60;
  if (alt && alt.length > 60) return false;
  return true;
}

/** Wordmark dans une section clients identifiable : média de taille raisonnable, sans alt obligatoire. */
function isWordmark($: CheerioAPI, el: Element): boolean {
  const tag = el.tagName?.toLowerCase();
  if (tag !== 'img' && tag !== 'svg') return false;
  if (tag === 'svg' && $(el).parent().closest('svg').length > 0) return false;
  const alt = normalizeWhitespace($(el).attr('alt') ?? $(el).attr('aria-label') ?? '');
  if (PHOTO_ALT_RE.test(alt) && !/logo/i.test(alt)) return false;
  if (alt.length > 60) return false;
  const size = mediaSize($, el);
  if (!size) return tag === 'img' || tag === 'svg';
  return size.h >= 8 && size.h <= 140 && size.w >= 10 && size.w <= 420;
}

function countLogos($: CheerioAPI, container: Element, strict: boolean): number {
  return $(container)
    .find('img, svg')
    .toArray()
    .filter((el) => isLogoish($, el, strict)).length;
}

/** Collecte les éléments logos d'un ensemble (img directe ou li contenant un logo). */
function logosFromItems($: CheerioAPI, page: PageDoc, items: Element[], seen: Set<string>): LogosSignals[] {
  const host = new URL(page.url).hostname.replace(/^www\./, '');
  const logos: LogosSignals[] = [];
  for (const item of items) {
    const $item = $(item);
    let name = '';
    if (item.tagName?.toLowerCase() === 'img') {
      name = normalizeWhitespace($item.attr('alt') ?? '');
    } else {
      const img = $item.find('img').first();
      const svgTitle = $item.find('svg title').first().text();
      name =
        normalizeWhitespace(img.attr('alt') ?? '') ||
        normalizeWhitespace(svgTitle) ||
        normalizeWhitespace($item.attr('aria-label') ?? '') ||
        normalizeWhitespace($item.text());
    }
    name = name.replace(/^logo\s+(?:de\s+|of\s+)?/i, '').replace(/\s+logo$/i, '').trim();
    // « Logo » seul = logo du site, pas un logo client.
    if (/^(?:site\s+|the\s+)?logo$/i.test(name)) continue;
    if (name.length > 40) name = truncate(name, 40);
    const anchor = $item.closest('a[href]');
    const anchorEl = anchor.length ? anchor : $item.find('a[href]').first();
    let href: string | null = null;
    if (anchorEl.length) {
      const resolved = resolveHref(page.url, anchorEl.attr('href'));
      if (resolved) {
        const sameAsPage = resolved.hostname.replace(/^www\./, '') === host && resolved.pathname === new URL(page.url).pathname;
        if (!sameAsPage) href = resolved.toString();
      }
    }
    const key = `${name}|${href ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    logos.push({ name: name || 'logo client', href, pageUrl: page.url, device: page.render?.device });
  }
  return logos;
}

export function extractLogos(page: PageDoc): LogosSignals[] {
  const $ = page.$;
  const all = $('body *').toArray();

  // 1. Conteneurs de logos : classe, id ou titre de section (« trusted by », « powering … teams »…).
  const candidates = all.filter((el) => {
    const tag = el.tagName?.toLowerCase();
    if (tag !== 'section' && tag !== 'div' && tag !== 'ul' && tag !== 'aside') return false;
    if ($(el).closest('nav, footer').length > 0) return false;
    // Un conteneur qui englobe la navigation ou l'en-tête est la page entière, pas un mur de logos.
    if ($(el).find('nav, header').length > 0) return false;
    const tokens = `${$(el).attr('class') ?? ''} ${$(el).attr('id') ?? ''}`.split(/\s+/);
    const byClass = tokens.some((t) => t && LOGO_CONTAINER_TOKEN_RE.test(t));
    const texts = $(el)
      .find('h2, h3, p, span')
      .toArray()
      .slice(0, 3)
      .map((n) => normalizeWhitespace($(n).text()))
      .filter((t) => t.length > 0 && t.length <= 160);
    const byHeading = texts.some((t) => LOGO_HEADING_RE.test(t));
    if (!byClass && !byHeading) return false;
    const minCount = byClass ? 2 : 3;
    // Section clients identifiable : les wordmarks sans alt (image ou SVG) y sont acceptés.
    const count = $(el)
      .find('img, svg')
      .toArray()
      .filter((m) => isLogoish($, m, false) || isWordmark($, m)).length;
    if (count < minCount) return false;
    // Un conteneur de logos reste raisonnable : pas la page entière.
    const imgs = $(el).find('img, svg').length;
    return imgs <= 40;
  });

  let best: { logos: LogosSignals[]; count: number; order: number } | null = null;
  if (candidates.length > 0) {
    const deepest = candidates.filter((el) => !candidates.some((other) => other !== el && $.contains(el, other)));
    const scored = deepest
      .map((el, order) => ({ el, order, count: countLogos($, el, false) }))
      .sort((a, b) => b.count - a.count || a.order - b.order);
    const container = scored[0].el;
    const isClientMedia = (m: Element) => isLogoish($, m, false) || isWordmark($, m);
    const items: Element[] = [];
    const listItems = $(container).find('li').toArray();
    if (listItems.length >= 2) {
      for (const li of listItems) {
        const media = $(li).find('img, svg').toArray().filter((m) => isClientMedia(m));
        if (media.length > 0) items.push(li);
      }
    }
    const direct = $(container)
      .find('img, svg')
      .toArray()
      .filter((m) => isClientMedia(m));
    if (direct.length >= 2) {
      const existing = new Set<Element>();
      for (const it of items) for (const m of $(it).find('img, svg').toArray()) existing.add(m);
      for (const m of direct) if (!existing.has(m)) items.push(m);
    }
    const logos = logosFromItems($, page, items, new Set());
    if (logos.length >= 2) best = { logos, count: logos.length, order: 0 };
  }

  // 2. Détection par attribution explicite : images/svg dont l'alt dit « X logo » (ex. /customers de Linear).
  const altItems = all.filter((el) => {
    const tag = el.tagName?.toLowerCase();
    if (tag !== 'img' && tag !== 'svg') return false;
    if (tag === 'svg' && $(el).parent().closest('svg').length > 0) return false;
    if ($(el).closest('nav, footer, figure, blockquote, [class*="testimonial" i], [class*="review" i]').length > 0) return false;
    const alt = normalizeWhitespace($(el).attr('alt') ?? $(el).attr('aria-label') ?? '');
    if (!LOGO_ALT_RE.test(alt) || alt.length > 60) return false;
    if (/^(?:site\s+|the\s+)?logo$/i.test(alt)) return false;
    return isLogoish($, el, false);
  });
  if (altItems.length >= 2) {
    const altLogos = logosFromItems($, page, altItems, new Set());
    if (altLogos.length >= 2 && (!best || altLogos.length > best.count)) {
      best = { logos: altLogos, count: altLogos.length, order: 1 };
    }
  }

  // 3. Page « clients / études de cas » : cartes de récit client dont le wordmark (souvent sans alt)
  // est dans un lien vers l'étude de cas. Section clients identifiable = la page elle-même.
  if (page.role === 'clients' || page.role === 'cas-clients') {
    const storyLinks = all.filter((el) => {
      const tag = el.tagName?.toLowerCase();
      if (tag !== 'a') return false;
      if ($(el).closest('nav, footer, header').length > 0) return false;
      const href = $(el).attr('href') ?? '';
      if (!/(customers?|clients?|cas[-_]?clients?|case[-_]?stud|customer[-_]?stor|success[-_]?stor|stories|temoignages?|testimonials?|realisations)/i.test(href)) return false;
      return $(el).find('img, svg').toArray().some((m) => isLogoish($, m, false) || isWordmark($, m));
    });
    if (storyLinks.length >= 3) {
      const storyLogos = logosFromItems($, page, storyLinks, new Set());
      if (storyLogos.length >= 3 && (!best || storyLogos.length > best.count)) {
        best = { logos: storyLogos, count: storyLogos.length, order: 2 };
      }
    }
  }

  return best ? best.logos : [];
}

/* --------------------------------- Notes ----------------------------------- */

const RATING_RE =
  /(?:note|rating|not[ée]s?|évalué[es]?|satisfaction)[^.]{0,24}?(\d[.,]\d)\s*\/\s*(?:5|10)|\b(\d[.,]\d)\s*\/\s*5\b|\b(\d[.,]\d)\s*\/\s*10\b|★{4,5}|⭐{4,5}/gi;

export function extractRatings(page: PageDoc): RatingSignals[] {
  const found: RatingSignals[] = [];
  const text = page.contentText;
  let match: RegExpExecArray | null;
  RATING_RE.lastIndex = 0;
  while ((match = RATING_RE.exec(text)) !== null) {
    found.push({ text: excerpt(text, match.index, 80), pageUrl: page.url, device: page.render?.device });
    if (found.length >= 8) break;
  }
  return found;
}

/* ------------------------- Avis embarqués et visuels ------------------------- */

const EMBED_PATTERNS: [string, RegExp][] = [
  ['twitter', /(platform\.twitter\.com|twitter-tweet|twitter\.com\/intent|widgets\.twitter\.com|x\.com\/intent)/i],
  ['trustpilot', /(trustpilot\.com|trustpilot-widget|tp-widget)/i],
  ['g2', /(g2\.com|g2-embed|data-g2|g2-rating|g2-widget)/i],
  ['capterra', /(capterra\.com|cta-widget)/i],
  ['producthunt', /(producthunt\.com|product-hunt|ph-laurel)/i],
  ['youtube', /(youtube\.com\/embed|youtube-nocookie\.com|youtu\.be)/i],
  ['vimeo', /(player\.vimeo\.com)/i],
];

/** Avis encastrés reconnus : iframes, widgets et scripts de plateformes tierces. */
function extractEmbeds(page: PageDoc): EmbedSignals[] {
  const $ = page.$;
  const out: EmbedSignals[] = [];
  const seen = new Set<string>();
  const add = (raw: string, src: string) => {
    for (const [platform, re] of EMBED_PATTERNS) {
      if (!re.test(raw)) continue;
      const key = `${platform}|${(src || raw).slice(0, 80)}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ platform, src: (src || raw).slice(0, 160), pageUrl: page.url, device: page.render?.device });
      }
      return;
    }
  };
  $('iframe, script[src], blockquote, div, a').each((_, el) => {
    const tag = el.tagName?.toLowerCase();
    const src = $(el).attr('src') ?? $(el).attr('data-src') ?? '';
    const cls = $(el).attr('class') ?? '';
    const id = $(el).attr('id') ?? '';
    if (tag === 'iframe') add(`${src} ${cls}`, src);
    else if (tag === 'script') add(src, src);
    else if (tag === 'blockquote' && /twitter-tweet|instagram-media/i.test(cls)) add(`${cls} ${src}`, src);
    else if (tag === 'div' && /twitter-tweet|trustpilot-widget|g2-embed|product-hunt|ph-laurel|capterra-widget/i.test(`${cls} ${id}`)) add(`${cls} ${id}`, '');
    if (out.length >= 8) return false;
    return undefined;
  });
  return out;
}

const VISUAL_PROOF_CLASS_RE = /(testimonial|temoignage|témoignage|review|avis|tweet|quote|wall|proof|client|case)/i;
const VISUAL_PROOF_HEADING_RE =
  /(temoignages?|témoignages?|testimonials?|avis|reviews?|wall of love|ils nous font confiance|trusted by|what .* say|ce que .* disent|social proof|client stories|customer stories)/i;
const VISUAL_CONTENT_RE = /(tweet|temoignage|témoignage|testimonial|avis|review|whatsapp|message|chat|screenshot|capture|slack|sms)/i;

/** Images de preuve (captures de messages, tweets, avis) dans une section de clients : texte non lisible automatiquement. */
function extractVisualProofs(page: PageDoc): VisualProofSignals[] {
  const $ = page.$;
  const out: VisualProofSignals[] = [];
  const seen = new Set<string>();
  for (const el of $('main img, article img, body img').toArray()) {
    if ($(el).closest('nav, footer, header, svg').length > 0) continue;
    const size = mediaSize($, el);
    if (!size) continue;
    if (size.w < 160 || size.h < 80 || size.w > 1500 || size.h > 1300) continue;
    const ratio = size.w / size.h;
    if (ratio < 0.9 || ratio > 4.5) continue;
    const alt = normalizeWhitespace($(el).attr('alt') ?? '');
    const src = $(el).attr('src') ?? '';
    const descriptor = `${alt} ${src}`;
    if (/(?:logo|icon|avatar|portrait|headshot|photo)/i.test(descriptor) && !VISUAL_CONTENT_RE.test(descriptor)) continue;
    let context = '';
    const proofEl = $(el).closest('figure, [class*="testimonial" i], [class*="temoignage" i], [class*="review" i], [class*="tweet" i], [class*="quote" i], [class*="wall" i], [class*="proof" i], [class*="client" i], [class*="case" i]');
    if (proofEl.length) {
      const cls = normalizeWhitespace(proofEl.first().attr('class') ?? '');
      if (VISUAL_PROOF_CLASS_RE.test(cls)) context = cls.slice(0, 80);
    }
    if (!context) {
      const section = $(el).closest('section, article');
      const heading = section.length ? normalizeWhitespace(section.find('h1, h2, h3').first().text()) : '';
      if (heading && VISUAL_PROOF_HEADING_RE.test(heading)) context = heading.slice(0, 80);
    }
    if (!context) continue;
    const key = (src || alt).slice(0, 100);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ pageUrl: page.url, label: alt || 'Image de preuve', context, device: page.render?.device });
    if (out.length >= 4) break;
  }
  return out;
}

/* ------------------------------ Signaux de page ----------------------------- */

export function extractPageSignals(page: PageDoc, now: Date): PageSignals {
  const $ = page.$;
  const all = $('body *').toArray();
  const elementIndex = new Map<Element, number>();
  all.forEach((el, index) => elementIndex.set(el, index));

  const ctas: string[] = [];
  const ctaSignals: CtaSignal[] = [];
  for (const el of all) {
    const tag = el.tagName?.toLowerCase();
    if (tag !== 'a' && tag !== 'button') continue;
    if ($(el).closest('nav').length > 0) continue;
    const text = normalizeWhitespace($(el).text());
    if (!text || text.length > 50) continue;
    if (CTA_RE.test(text)) {
      ctas.push(text);
      ctaSignals.push({
        index: elementIndex.get(el) ?? 0,
        container: ($(el).closest('section, header, article')[0] as Element | undefined) ?? null,
      });
    }
  }

  const testimonials = extractTestimonials(page, now, ctaSignals, elementIndex);
  const logos = extractLogos(page);
  const ratings = extractRatings(page);
  const embeds = extractEmbeds(page);
  const visualProofs = extractVisualProofs(page);

  const videos: { src: string; inProof: boolean }[] = [];
  $('video, iframe').each((_, el) => {
    const src = $(el).attr('src') ?? $(el).attr('data-src') ?? '';
    if (!src) return;
    if ($(el).closest('nav, footer').length > 0) return;
    if (!VIDEO_RE.test(src)) return;
    const section = $(el).closest('section');
    const heading = section.length ? normalizeWhitespace(section.find('h1, h2, h3').first().text()) : '';
    const inProof =
      $(el).closest('blockquote, figure, [class*="testimonial" i], [class*="temoignage" i], [class*="review" i], [class*="proof" i], [class*="video" i], [class*="client" i], [class*="case" i], [class*="stor" i]').length > 0 ||
      (heading.length > 0 && VISUAL_PROOF_HEADING_RE.test(heading)) ||
      testimonials.some((t) => t.hasVideo);
    videos.push({ src, inProof });
  });

  const firstScreenRatio = computeFirstScreenRatio(page);
  const hasHiddenProof = testimonials.some((t) => t.hidden);

  return { page, testimonials, logos, videos, ratings, embeds, visualProofs, ctas, firstScreenRatio, hasHiddenProof };
}

/** Position relative (0 → 1) de la première preuve sociale dans le contenu de la page. */
export function computeFirstScreenRatio(page: PageDoc): number | null {
  const $ = page.$;
  const clone = $('body').clone();
  clone.find('script, style, noscript, template, svg, nav, header, footer, aside').remove();
  const text = normalizeWhitespace(clone.text());
  if (!text) return null;
  const len = text.length;

  let first = -1;
  const consider = (index: number) => {
    if (index < 0) return;
    if (first === -1 || index < first) first = index;
  };

  const marker = text.match(PROOF_MARKER_RE);
  if (marker && marker.index !== undefined) consider(marker.index);

  const firstQuote = clone.find('blockquote').first().text();
  if (firstQuote) {
    const q = normalizeWhitespace(firstQuote);
    if (q.length >= 20) {
      const idx = text.toLowerCase().indexOf(q.slice(0, 60).toLowerCase());
      consider(idx);
    }
  }
  return first === -1 ? null : Math.min(1, first / len);
}

/** Re-parse un HTML brut (utilisé par les tests et l'exemple statique). */
export function pageDocFromHtml(url: string, role: PageDoc['role'], html: string, status = 200): PageDoc {
  return parsePage(url, role, status, html);
}
