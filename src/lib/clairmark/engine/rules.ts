import type { CriterionResult, EvidenceDraft, PageRole } from '../domain';
import { CRITERIA, CRITERIA_BY_ID } from '../grid';
import { clamp, stateFor } from '../scoring';
import { excerpt, normalizeWhitespace, resolveHref, truncate } from './html';
import type { PageDoc } from './html';
import type { LogosSignals, PageSignals, TestimonialSignals } from './signals';
import { computeFirstScreenRatio } from './signals';
import { hostKey } from './url';

/**
 * Règles de la grille v1 (moteur « règles d'abord », sans IA).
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
}

export interface LinkCheck {
  url: string;
  status: number | 'erreur' | 'robots';
}

export interface RuleContext {
  now: Date;
  home: PageDoc;
  pages: PageDoc[];
  signals: PageSignals[];
  anchors: AnchorInfo[];
  links: LinkCheck[];
  maxPages: number;
}

/* ------------------------------ Rôles de page ------------------------------ */

const ROLE_PATTERNS: [PageRole, RegExp][] = [
  ['mentions-legales', /(mentions?[-_]?(?:legales?|légales?)|impressum|legal[-_]?notice)/i],
  ['cgv', /(^|[/_.-])(cgv|cgu|conditions[-_]?(?:generales?|générales?|de[-_]?vente)|terms)([/_.-]|$)/i],
  ['confidentialite', /(confidentialite|confidentialité|privacy|donnees[-_]?personnelles|rgpd)/i],
  ['cas-clients', /(cas[-_]?clients?|etudes?[-_]?de[-_]?cas|case[-_]?stud|customer[-_]?stor|success[-_]?stor|realisations|réalisations)/i],
  ['clients', /(temoignages?|témoignages?|avis|ils[-_]?nous[-_]?font[-_]?confiance|wall[-_]?of[-_]?love|clients?|references|références)/i],
  ['tarifs', /(tarifs?|pricing|prix|plans?|abonnements?)/i],
  ['contact', /(contact|nous[-_]?contacter)/i],
  ['presse', /(presse|press|a[-_]?propos|about|qui[-_]?sommes[-_]?nous|equipe|équipe)/i],
];

/** Priorité de récupération des pages utiles (l'accueil est toujours la 1re). */
export const ROLE_PRIORITY: PageRole[] = [
  'clients',
  'mentions-legales',
  'cas-clients',
  'tarifs',
  'confidentialite',
  'cgv',
  'contact',
  'presse',
];

export function classifyPath(pathname: string): PageRole {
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
      anchors.push({
        url: resolved.toString(),
        text: normalizeWhitespace($(a).text()).slice(0, 120),
        pageUrl: page.url,
        external: hostKey(resolved.hostname) !== pageHost,
        context,
        pathname: resolved.pathname,
        host: resolved.hostname,
      });
    });
  }
  return anchors;
}

/* --------------------------------- Outils --------------------------------- */

function make(id: string, earnedRaw: number, note: string, evidence: EvidenceDraft[], fallbackUrl: string): CriterionResult {
  const def = CRITERIA_BY_ID.get(id);
  if (!def) throw new Error(`Critère inconnu : ${id}`);
  const earned = clamp(Math.round(earnedRaw), 0, def.points);
  const ev: EvidenceDraft[] = evidence.length
    ? evidence
    : [{ type: 'url', sourceUrl: fallbackUrl, extract: 'Aucun élément correspondant détecté sur les pages analysées.' }];
  return {
    criterionId: id,
    state: stateFor(earned, def.points),
    earned,
    max: def.points,
    recoverable: def.points - earned,
    note,
    evidence: ev.slice(0, 3).map((e) => ({ ...e, extract: truncate(e.extract, 280) })),
  };
}

const ev = (sourceUrl: string, extract: string, type: EvidenceDraft['type'] = 'texte'): EvidenceDraft => ({
  type,
  sourceUrl,
  extract,
});

function validLink(ctx: RuleContext, re: RegExp): LinkCheck | undefined {
  return ctx.links.find((l) => typeof l.status === 'number' && l.status >= 200 && l.status < 400 && re.test(new URL(l.url).pathname));
}

function anyAnchor(ctx: RuleContext, re: RegExp): AnchorInfo | undefined {
  return ctx.anchors.find((a) => !a.external && re.test(a.pathname));
}

function pageWithRole(ctx: RuleContext, role: PageRole): PageDoc | undefined {
  return ctx.pages.find((p) => p.role === role);
}

function testimonialEvidence(t: TestimonialSignals, prefix = ''): EvidenceDraft {
  const who = [t.author, t.role].filter(Boolean).join(', ');
  return ev(
    t.pageUrl,
    `${prefix}« ${truncate(t.quote, 130)} »${who ? ` — ${who}` : ' — sans attribution'}`,
  );
}

/* ----------------------------- Signaux dérivés ----------------------------- */

const CASE_PATH_RE = /(cas[-_]?clients?|etudes?[-_]?de[-_]?cas|case[-_]?stud|customer[-_]?stor|success[-_]?stor|realisations|réalisations)/i;
const CASE_BLOCK_TOKEN_RE = /(?:^|[-_])(case|study|etude|étude|success|story|resultat|résultat|realisation|réalisation)(?:[-_]|$)/i;
const RESULT_NUMBER_RE =
  /(\d[\d\s\u00a0\u202f.,]*\s*%|\d[\d\s\u00a0\u202f.,]*\s*(?:€|k€|k\$|\$|£)|\b[×x]\s?\d+(?:[.,]\d+)?\b|\ben\s+\d+\s+(?:jours?|semaines?|mois|points)\b|\+\s?\d+\s*(?:%|points?|heures?|jours?))/i;

interface CaseBlock {
  pageUrl: string;
  extract: string;
}

function caseStudyBlocks(ctx: RuleContext): CaseBlock[] {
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
      blocks.push({ pageUrl: url, extract: truncate(clean, 200) });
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
  }
  return blocks;
}

const REVIEW_PLATFORM_RE =
  /(trustpilot\.com|g2\.com|capterra\.com|producthunt\.com|linkedin\.com|crunchbase\.com|societe\.com|app\.apple\.com|play\.google\.com|google\.com\/maps|reviews\.io|feefo\.com|pappers\.fr)/i;

/* -------------------------- Identifiants légaux --------------------------- */

interface LegalId {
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

function legalIdentifiers(pages: PageDoc[]): LegalId[] {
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

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
const PHONE_RE = /(?:\+33\s?\(?0?\)?\s?|0)[1-9](?:[\s.\-]?\d{2}){4}\b/;
const ADDRESS_RE = /\b\d{1,4}\s?(?:bis\s|ter\s)?(?:rue|avenue|av\.|boulevard|bd|place|impasse|chemin|route|all[ée]e|quai|passage)\b[^.\n]{0,50}|\b\d{5}\s+[A-ZÉÀ][a-zà-ÿ]+/;

/* --------------------------------- Stats ---------------------------------- */

const STAT_RE =
  /(?:\+?\s?de\s+)?(\d[\d\s\u00a0\u202f]*(?:[.,]\d+)?)\s*(clients?|utilisateurs?|entreprises?|[ée]quipes?|marques?|pays|abonn[ée]s|sites|comptes|projets)\b/gi;

const UNIT_MAP: Record<string, string> = {
  client: 'clients', clients: 'clients',
  utilisateur: 'utilisateurs', utilisateurs: 'utilisateurs',
  entreprise: 'entreprises', entreprises: 'entreprises',
  'équipe': 'équipes', equipe: 'équipes', 'équipes': 'équipes', equipes: 'équipes',
  marque: 'marques', marques: 'marques',
  pays: 'pays',
  'abonné': 'abonnés', 'abonnés': 'abonnés', abonnes: 'abonnés',
  site: 'sites', sites: 'sites',
  compte: 'comptes', comptes: 'comptes',
  projet: 'projets', projets: 'projets',
};

interface StatClaim {
  unit: string;
  value: number;
  pageUrl: string;
  extract: string;
}

function statClaims(pages: PageDoc[]): StatClaim[] {
  const claims: StatClaim[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    STAT_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = STAT_RE.exec(page.contentText)) !== null) {
      const rawNumber = match[1].replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
      const value = Number(rawNumber);
      if (!Number.isFinite(value) || value <= 0) continue;
      const unitKey = match[2].toLowerCase();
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
  const allTestimonials = signals.flatMap((s) => s.testimonials);
  const homeSig = signals.find((s) => s.page.url === home.url) ?? signals[0];
  const allLogos: LogosSignals[] = signals.flatMap((s) => s.logos);
  const allRatings = signals.flatMap((s) => s.ratings);
  const allVideos = signals.flatMap((s) => s.videos);
  const allText = normalizeWhitespace(pages.map((p) => p.text).join(' '));
  const homeUrl = home.url;
  const caseBlocks = caseStudyBlocks(ctx);
  const validCaseLinks = links.filter((l) => typeof l.status === 'number' && l.status >= 200 && l.status < 400 && CASE_PATH_RE.test(new URL(l.url).pathname));
  const legal = legalIdentifiers(pages);
  const stats = statClaims(pages);

  const results: CriterionResult[] = [];

  /* ------------------------------ Preuve visible ------------------------------ */

  // PV1 — preuve avant le premier défilement (6)
  {
    const ratio = homeSig?.firstScreenRatio ?? null;
    const homeTests = homeSig?.testimonials ?? [];
    const homeRatings = homeSig?.ratings ?? [];
    const homeLogos = homeSig?.logos ?? [];
    const firstProofEv: EvidenceDraft[] = [];
    if (homeTests[0]) firstProofEv.push(ev(homeUrl, `Témoignage en page d'accueil : « ${truncate(homeTests[0].quote, 150)} »`));
    else if (homeRatings[0]) firstProofEv.push(ev(homeUrl, `Note affichée : ${homeRatings[0].text}`));
    else if (homeLogos.length >= 2) firstProofEv.push(ev(homeUrl, `Section logos : ${homeLogos.slice(0, 4).map((l) => l.name).join(', ')}`));
    else if (ratio !== null) {
      const marker = home.contentText.match(/(ils nous font confiance|ils en parlent|t[ée]moignages?|avis clients?|rejoints par|wall of love|trusted by)/i);
      if (marker && marker.index !== undefined) firstProofEv.push(ev(homeUrl, excerpt(home.contentText, marker.index, 140)));
    }
    const hasProofHome = homeTests.length > 0 || homeRatings.length > 0 || homeLogos.length >= 2 || ratio !== null;
    if (!hasProofHome) {
      results.push(make('pv.preuve-premier-ecran', 0, allTestimonials.length > 0
        ? "Des témoignages existent, mais pas sur la page d'accueil. Ajoutez-en un visibles dès l'arrivée."
        : "Aucune preuve sociale détectée sur la page d'accueil.", firstProofEv.filter(() => false), homeUrl));
    } else if (ratio !== null && ratio <= 0.45) {
      results.push(make('pv.preuve-premier-ecran', 6, `Preuve visible dans le premier écran (position ${Math.round(ratio * 100)} % du contenu).`, firstProofEv, homeUrl));
    } else if (ratio !== null) {
      results.push(make('pv.preuve-premier-ecran', 3, `Une preuve existe sur l'accueil, mais elle arrive plus bas (position ${Math.round(ratio * 100)} % du contenu).`, firstProofEv, homeUrl));
    } else {
      results.push(make('pv.preuve-premier-ecran', 3, "Preuve présente sur l'accueil, position exacte non déterminée.", firstProofEv, homeUrl));
    }
  }

  // PV2 — témoignages près des appels à l'action (5)
  {
    const homeTests = homeSig?.testimonials ?? [];
    const ctas = homeSig?.ctas ?? [];
    const near = homeTests.filter((t) => t.nearCta);
    if (homeTests.length === 0) {
      results.push(make('pv.temoignages-pres-cta', 0, ctas.length > 0
        ? "Des boutons d'action existent, mais aucun témoignage à côté sur la page d'accueil."
        : "Ni bouton d'action ni témoignage détectés sur la page d'accueil.", [], homeUrl));
    } else if (near.length > 0) {
      results.push(make('pv.temoignages-pres-cta', 5, "Un témoignage est placé près d'un bouton d'action.", [testimonialEvidence(near[0], 'Près du bouton : ')], homeUrl));
    } else {
      results.push(make('pv.temoignages-pres-cta', 2, ctas.length > 0
        ? "Des témoignages et des boutons existent, mais ils sont éloignés dans la page."
        : "Des témoignages existent, mais aucun bouton d'action clair n'a été repéré.", [testimonialEvidence(homeTests[0])], homeUrl));
    }
  }

  // PV3 — formats variés (4)
  {
    const formats: { label: string; sample: EvidenceDraft }[] = [];
    const textT = allTestimonials[0];
    if (textT) formats.push({ label: 'citation écrite', sample: testimonialEvidence(textT) });
    const videoProof = allVideos.find((v) => v.inProof) ?? allVideos[0];
    if (videoProof) {
      const pageUrl = signals.find((s) => s.videos.some((v) => v.src === videoProof.src))?.page.url ?? homeUrl;
      formats.push({ label: 'vidéo', sample: ev(pageUrl, `Vidéo intégrée : ${videoProof.src}`) });
    }
    if (allLogos.length >= 2) formats.push({ label: 'logos clients', sample: ev(allLogos[0].pageUrl, `Logos : ${allLogos.slice(0, 4).map((l) => l.name).join(', ')}`) });
    if (allRatings.length > 0) formats.push({ label: 'note chiffrée', sample: ev(allRatings[0].pageUrl, allRatings[0].text) });
    if (caseBlocks.length > 0 || validCaseLinks.length > 0) {
      const sample = caseBlocks[0] ? ev(caseBlocks[0].pageUrl, caseBlocks[0].extract) : ev(validCaseLinks[0].url, `Étude de cas liée : ${validCaseLinks[0].url}`, 'url');
      formats.push({ label: 'étude de cas', sample });
    }
    const captureT = allTestimonials.find((t) => t.isCapture);
    if (captureT) formats.push({ label: 'capture de message', sample: testimonialEvidence(captureT) });

    const n = formats.length;
    const earned = n >= 4 ? 4 : n;
    const note = n === 0
      ? "Aucun format de preuve détecté."
      : `${n} format${n > 1 ? 's' : ''} détecté${n > 1 ? 's' : ''} : ${formats.map((f) => f.label).join(', ')}.`;
    results.push(make('pv.formats-variés', earned, note, formats.map((f) => f.sample), homeUrl));
  }

  // PV4 — lisibilité mobile (5)
  {
    const viewport = home.viewport ?? '';
    const viewportOk = /width\s*=\s*device-width/i.test(viewport);
    let earned = viewportOk ? 2 : 0;
    const evidence: EvidenceDraft[] = [];
    if (viewportOk) evidence.push(ev(homeUrl, `<meta name="viewport" content="${viewport}">`, 'capture'));
    else evidence.push(ev(homeUrl, "Balise viewport absente ou sans width=device-width.", 'capture'));

    let quoteNote = 'Aucun témoignage pour évaluer la longueur des citations.';
    if (allTestimonials.length > 0) {
      const avg = Math.round(allTestimonials.reduce((sum, t) => sum + t.quote.length, 0) / allTestimonials.length);
      if (avg <= 300) earned += 2;
      else if (avg <= 420) earned += 1;
      quoteNote = `Longueur moyenne des citations : ${avg} caractères.`;
      evidence.push(ev(allTestimonials[0].pageUrl, `Citation de ${allTestimonials[0].quote.length} caractères : « ${truncate(allTestimonials[0].quote, 100)} »`));
    }
    const hidden = allTestimonials.some((t) => t.hidden);
    if (!hidden) earned += 1;
    const note = `Viewport mobile ${viewportOk ? 'présent' : 'absent'}. ${quoteNote} ${hidden ? 'Une preuve est masquée en CSS.' : 'Aucune preuve masquée.'}`;
    results.push(make('pv.lisibilite-mobile', earned, note, evidence, homeUrl));
  }

  /* ------------------------------- Authenticité ------------------------------- */

  // AU1 — nom et fonction (6)
  {
    const attributed = allTestimonials.filter((t) => t.author && t.role);
    const named = allTestimonials.filter((t) => t.author && !t.role);
    let earned = 0;
    let note: string;
    if (attributed.length >= 2) {
      earned = 6;
      note = `${attributed.length} témoignages avec nom et fonction.`;
    } else if (attributed.length === 1) {
      earned = 4;
      note = "Un témoignage avec nom et fonction. Ajoutez-en au moins un deuxième.";
    } else if (named.length >= 1) {
      earned = 2;
      note = "Des noms sont cités, mais la fonction ou l'entreprise manque.";
    } else {
      note = "Aucun témoignage attribué à une personne nommée avec sa fonction.";
    }
    results.push(make('au.nom-fonction', earned, note, attributed.concat(named).slice(0, 2).map((t) => testimonialEvidence(t)), homeUrl));
  }

  // AU2 — photo ou vidéo (4)
  {
    const videoProof = allVideos.some((v) => v.inProof) || allTestimonials.some((t) => t.hasVideo);
    const withPhoto = allTestimonials.filter((t) => t.hasPhoto);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (videoProof) {
      earned = 4;
      note = "Une vidéo de témoignage est présente.";
      evidence.push(ev(homeUrl, 'Vidéo de témoignage détectée dans un bloc de preuve.', 'capture'));
    } else if (withPhoto.length >= 2) {
      earned = 4;
      note = `${withPhoto.length} témoignages accompagnés d'une photo.`;
      evidence.push(ev(withPhoto[0].pageUrl, `Photo associée au témoignage de ${withPhoto[0].author ?? 'un client'}.`, 'capture'));
    } else if (withPhoto.length === 1) {
      earned = 3;
      note = "Un témoignage avec photo. Ajoutez une photo ou une vidéo à un deuxième témoignage.";
      evidence.push(ev(withPhoto[0].pageUrl, `Photo associée au témoignage de ${withPhoto[0].author ?? 'un client'}.`, 'capture'));
    } else {
      note = "Aucune photo ni vidéo associée aux témoignages.";
    }
    results.push(make('au.photo-video', earned, note, evidence, homeUrl));
  }

  // AU3 — lien vérifiable (6)
  {
    const hrefs = new Set<string>();
    for (const t of allTestimonials) t.externalLinks.forEach((h) => hrefs.add(h));
    for (const a of anchors) if (a.external && REVIEW_PLATFORM_RE.test(a.host + a.pathname)) hrefs.add(a.url);
    const domains = Array.from(new Set(Array.from(hrefs).map((h) => hostKey(new URL(h).hostname)))).sort();
    let earned = 0;
    let note: string;
    if (domains.length >= 2) {
      earned = 6;
      note = `${domains.length} sources externes vérifiables (${domains.slice(0, 4).join(', ')}).`;
    } else if (domains.length === 1) {
      earned = 3;
      note = `Une seule source externe vérifiable (${domains[0]}).`;
    } else {
      note = "Aucun lien externe (LinkedIn, site du client, plateforme d'avis) rattaché aux témoignages.";
    }
    const evidence: EvidenceDraft[] = Array.from(hrefs).slice(0, 3).map((href) => ev(href, href, 'url'));
    results.push(make('au.lien-verifiable', earned, note, evidence, homeUrl));
  }

  // AU4 — date (4)
  {
    const dated = allTestimonials.filter((t) => t.date);
    const total = allTestimonials.length;
    let earned = 0;
    let note: string;
    if (total === 0) {
      note = "Aucun témoignage détecté à dater.";
    } else {
      const ratio = dated.length / total;
      if (ratio >= 1) {
        earned = 4;
        note = `Tous les témoignages sont datés (${dated.length}/${total}).`;
      } else if (ratio >= 0.5) {
        earned = 3;
        note = `${dated.length} témoignages sur ${total} sont datés.`;
      } else if (dated.length > 0) {
        earned = 2;
        note = `Seuls ${dated.length} témoignages sur ${total} sont datés.`;
      } else {
        note = "Les témoignages ne portent aucune date.";
      }
    }
    results.push(make('au.date', earned, note, dated.slice(0, 2).map((t) => testimonialEvidence(t, `Daté « ${t.dateText} » : `)), homeUrl));
  }

  /* --------------------------------- Autorité -------------------------------- */

  // AO1 — logos reliés à une preuve (6)
  {
    const linked = allLogos.filter((l) => l.href);
    let earned = 0;
    let note: string;
    if (allLogos.length === 0) {
      note = "Aucun mur de logos clients détecté.";
    } else if (linked.length >= 3) {
      earned = 6;
      note = `${linked.length} logos clients sur ${allLogos.length} renvoient vers une page de preuve.`;
    } else if (linked.length === 2) {
      earned = 4;
      note = "Deux logos reliés à une preuve. Reliez aussi les autres.";
    } else if (linked.length === 1) {
      earned = 2;
      note = "Un seul logo est cliquable. Reliez chaque logo à une étude de cas.";
    } else {
      note = `${allLogos.length} logos affichés, aucun n'est relié à une preuve.`;
    }
    const evidence: EvidenceDraft[] = linked.slice(0, 3).map((l) => ev(l.pageUrl, `Logo « ${l.name} » → ${l.href}`, 'url'));
    if (evidence.length === 0 && allLogos.length > 0) evidence.push(ev(allLogos[0].pageUrl, `Logos sans lien : ${allLogos.slice(0, 5).map((l) => l.name).join(', ')}`));
    results.push(make('ao.logos-reliés-preuve', earned, note, evidence, homeUrl));
  }

  // AO2 — études de cas chiffrées (8)
  {
    const casePage = pageWithRole(ctx, 'cas-clients');
    const anyCaseAnchor = anyAnchor(ctx, CASE_PATH_RE);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = caseBlocks.slice(0, 3).map((b) => ev(b.pageUrl, b.extract));
    if (caseBlocks.length >= 2) {
      earned = 8;
      note = `${caseBlocks.length} études de cas chiffrées détectées.`;
    } else if (caseBlocks.length === 1) {
      earned = 5;
      note = "Une étude de cas chiffrée. Ajoutez-en au moins une deuxième.";
    } else if (casePage || validCaseLinks.length > 0) {
      earned = 3;
      note = "Des pages clients existent, mais sans résultat chiffré exploitable.";
      if (casePage) evidence.push(ev(casePage.url, `Page clients sans chiffre détecté : ${casePage.title || casePage.url}`, 'url'));
      if (validCaseLinks[0]) evidence.push(ev(validCaseLinks[0].url, `Lien étude de cas : ${validCaseLinks[0].url}`, 'url'));
    } else if (anyCaseAnchor) {
      earned = 2;
      note = "Un lien vers une étude de cas existe, mais la page n'a pas pu être analysée.";
      evidence.push(ev(anyCaseAnchor.pageUrl, `Lien « ${anyCaseAnchor.text || anyCaseAnchor.url} » vers ${anyCaseAnchor.url}`, 'url'));
    } else {
      note = "Aucune étude de cas chiffrée détectée.";
    }
    results.push(make('ao.etudes-cas-chiffrees', earned, note, evidence, homeUrl));
  }

  // AO3 — presse ou certifications vérifiables (6)
  {
    const PRESS_CONTEXT_RE = /(ils parlent de nous|ils en parlent|presse|press|vu dans|dans les m[ée]dias|m[ée]dias)/i;
    const pressLinks = anchors.filter((a) => a.external && (PRESS_CONTEXT_RE.test(a.text) || PRESS_CONTEXT_RE.test(a.context)));
    const pressDomains = new Set<string>();
    const pressEvidence: EvidenceDraft[] = [];
    for (const a of pressLinks) {
      const host = hostKey(a.host);
      if (pressDomains.has(host)) continue;
      if (/linkedin\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|youtube\.com/i.test(a.host)) continue;
      pressDomains.add(host);
      pressEvidence.push(ev(a.pageUrl, `Mention presse : « ${a.text || a.url} » → ${a.url}`, 'url'));
    }
    const CERT_RE = /(ISO\s?\d{4,5}(?:-\d+)?|SOC\s?2(?:\s+Type\s+II)?|PCI[- ]?DSS|HDS|Qualiopi|Cyber Essentials)/gi;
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
          (a) => !a.external && a.pageUrl === page.url && (new RegExp(label.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'), 'i').test(a.text + ' ' + a.context) || /certif|trust|securite|s[ée]curit[ée]|conformit/i.test(a.pathname)) && links.some((l) => l.url === a.url && typeof l.status === 'number' && l.status < 400),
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
      earned = 6;
      note = `${verifiable} mentions vérifiables (presse : ${pressDomains.size}, certifications liées : ${certs.size}).`;
    } else if (verifiable === 1) {
      earned = 3;
      note = "Une seule mention vérifiable (presse ou certification liée).";
    } else if (pressLinks.length > 0 || unlinkedCerts.size > 0 || /ils parlent de nous/i.test(home.text)) {
      earned = 2;
      note = `Des mentions presse ou certifications sont citées${unlinkedCerts.size ? ` (${Array.from(unlinkedCerts).join(', ')})` : ''}, mais sans lien permettant de les vérifier.`;
    } else {
      note = "Aucune mention presse ou certification vérifiable détectée.";
    }
    results.push(make('ao.presse-certifications', earned, note, pressEvidence.concat(certEvidence), homeUrl));
  }

  /* ------------------------------- Transparence ------------------------------- */

  // TR1 — mentions légales et CGV (6)
  {
    const legalPage = pageWithRole(ctx, 'mentions-legales');
    const cgvPage = pageWithRole(ctx, 'cgv');
    const cgvText = /conditions\s+g[ée]n[ée]rales(?:\s+de\s+vente|\s+d['’]utilisation|\s+de\s+service|\s+de\s+location)?/i;
    const validLegal = validLink(ctx, /(mentions?[-_]?(?:legales?|légales?)|impressum|legal[-_]?notice)/i);
    const validCgv = validLink(ctx, /(^|[/_.-])(cgv|cgu|conditions[-_]?(?:generales?|générales?|de[-_]?vente)|terms)([/_.-]|$)/i);

    let mentions = 0;
    if ((legalPage && legal.length >= 3) || legal.length >= 4) mentions = 3;
    else if (legal.length >= 2) mentions = 2;
    else if (validLegal) mentions = 1;

    let cgv = 0;
    if (cgvPage && cgvPage.wordCount >= 40 && cgvText.test(cgvPage.text)) cgv = 3;
    else if (legalPage && cgvText.test(legalPage.text) && legalPage.wordCount >= 80) cgv = 2;
    else if (validCgv) cgv = 1;

    const earned = Math.min(6, mentions + cgv);
    const evidence: EvidenceDraft[] = legal.slice(0, 3).map((id) => ev(id.pageUrl, `Mentions légales — ${id.label} : ${id.extract}`));
    if (legalPage && evidence.length === 0) evidence.push(ev(legalPage.url, `Page mentions légales sans identifiant d'entreprise détecté (${legalPage.wordCount} mots).`, 'url'));
    if (validCgv) evidence.push(ev(validCgv.url, `Conditions générales accessibles : ${validCgv.url}`, 'url'));
    else if (cgvPage) evidence.push(ev(cgvPage.url, `Page CGV : ${cgvPage.title || cgvPage.url}`, 'url'));
    const note = `Mentions légales : ${mentions}/3 (${legal.length} identifiant${legal.length > 1 ? 's' : ''} détecté${legal.length > 1 ? 's' : ''}${legalPage ? ', page analysée' : ', page non analysée'}). CGV : ${cgv}/3${cgvPage ? '' : validCgv ? ', lien valide seulement' : ''}.`;
    results.push(make('tr.mentions-cgv', earned, note, evidence, homeUrl));
  }

  // TR2 — confidentialité (4)
  {
    const privacyPage = pageWithRole(ctx, 'confidentialite');
    const validPrivacy = validLink(ctx, /(confidentialite|confidentialité|privacy|donnees[-_]?personnelles|rgpd)/i);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (privacyPage && privacyPage.wordCount >= 50) {
      earned = 4;
      note = `Politique de confidentialité accessible (${privacyPage.wordCount} mots).`;
      evidence.push(ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — ${truncate(privacyPage.contentText, 150)}`));
    } else if (privacyPage) {
      earned = 3;
      note = "Une page de confidentialité existe, mais son contenu semble trop court.";
      evidence.push(ev(privacyPage.url, `${privacyPage.title || 'Confidentialité'} — ${privacyPage.wordCount} mots.`, 'url'));
    } else if (validPrivacy) {
      earned = 2;
      note = "Un lien valide vers la confidentialité existe, mais la page n'a pas été analysée (limite de 4 pages).";
      evidence.push(ev(validPrivacy.url, `Lien confidentialité valide : ${validPrivacy.url}`, 'url'));
    } else {
      note = "Aucune politique de confidentialité accessible détectée.";
    }
    results.push(make('tr.confidentialite', earned, note, evidence, homeUrl));
  }

  // TR3 — méthode de contrôle des avis (6)
  {
    const STRONG_RE =
      /(comment\s+(?:nous\s+)?(?:v[ée]rifions|contr[ôo]lons|collectons|s[ée]lectionnons)|notre\s+m[ée]thode\s+(?:de\s+)?(?:v[ée]rification|contr[ôo]le|collecte)|m[ée]thode\s+de\s+(?:v[ée]rification|contr[ôo]le|collecte)|processus\s+de\s+(?:v[ée]rification|mod[ée]ration)|avis\s+(?:v[ée]rifi[ée]s|collect[ée]s\s+directement|recueillis\s+aupr[èe]s)|nous\s+(?:v[ée]rifions|contr[ôo]lons)\s+chaque\s+(?:avis|t[ée]moignage)|t[ée]moignages\s+recueillis\s+(?:aupr[èe]s|apr[èe]s|directement)|aucun\s+avis\s+(?:n['’]est\s+)?(?:achet[ée]|pay[ée]|r[ée]dig[ée]\s+par)|charte\s+des\s+avis)/i;
    const WEAK_RE = /avis\s+(?:v[ée]rifi[ée]s|contr[ôo]l[ée]s|authentiques|mod[ée]r[ée]s)/i;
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
      earned = 6;
      note = "Le site explique comment les avis sont recueillis et contrôlés.";
      evidence.push(ev(strongPage.url, excerpt(strongPage.text, strongMatch.index, 180)));
    } else {
      const weakPage = pages.find((p) => WEAK_RE.test(p.text));
      if (weakPage) {
        earned = 3;
        note = "Une mention rapide existe (« avis vérifiés »), mais la méthode n'est pas expliquée.";
        const m = weakPage.text.match(WEAK_RE);
        if (m && m.index !== undefined) evidence.push(ev(weakPage.url, excerpt(weakPage.text, m.index, 140)));
      } else {
        note = "Aucune explication sur la collecte ou le contrôle des avis.";
      }
    }
    results.push(make('tr.methode-controle-avis', earned, note, evidence, homeUrl));
  }

  // TR4 — contact identifiable (4)
  {
    const emailMatch = allText.match(EMAIL_RE);
    const phoneMatch = allText.match(PHONE_RE);
    const addressMatch = allText.match(ADDRESS_RE);
    const contactPage = pageWithRole(ctx, 'contact');
    const validContact = validLink(ctx, /(contact|nous[-_]?contacter)/i);
    const hasEmail = Boolean(emailMatch);
    const hasPhone = Boolean(phoneMatch) || anchors.some((a) => /^tel:/i.test(a.url));
    const hasAddress = Boolean(addressMatch);
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (hasEmail) evidence.push(ev(homeUrl, `E-mail : ${emailMatch![0]}`));
    if (hasPhone) evidence.push(ev(homeUrl, `Téléphone : ${phoneMatch ? phoneMatch[0] : 'lien tel: présent'}`));
    if (hasAddress) evidence.push(ev(homeUrl, `Adresse : ${truncate(addressMatch![0], 90)}`));
    if (hasEmail && (hasPhone || hasAddress)) {
      earned = 4;
      note = "Contact direct identifiable : e-mail et " + (hasPhone ? 'téléphone' : 'adresse') + '.';
    } else if (contactPage && (hasEmail || contactPage.$('form, input[type="email"]').length > 0)) {
      earned = 3;
      note = "Une page contact existe avec un moyen de réponse identifiable.";
      evidence.push(ev(contactPage.url, `Page contact : ${contactPage.title || contactPage.url}`, 'url'));
    } else if (hasEmail) {
      earned = 2;
      note = "Un e-mail est visible, mais ni téléphone ni adresse ne permettent d'identifier l'entreprise.";
    } else if (validContact) {
      earned = 2;
      note = "Un lien de contact valide existe, sans e-mail, téléphone ou adresse visible.";
      evidence.push(ev(validContact.url, `Lien contact valide : ${validContact.url}`, 'url'));
    } else {
      note = "Aucun e-mail, téléphone, adresse ou page contact identifiable.";
    }
    results.push(make('tr.contact-identifiable', earned, note, evidence, homeUrl));
  }

  /* -------------------------- Fraîcheur et cohérence -------------------------- */

  // FC1 — preuves de moins de 12 mois (8)
  {
    const YEAR_MS = 365 * 86_400_000;
    const cutoff = now.getTime() - YEAR_MS;
    const upper = now.getTime() + 31 * 86_400_000;
    const dated = allTestimonials.filter((t): t is TestimonialSignals & { date: Date } => t.date !== null);
    const recent = dated.filter((t) => t.date.getTime() >= cutoff && t.date.getTime() <= upper);
    let earned = 0;
    let note: string;
    if (recent.length >= 2) {
      earned = 8;
      note = `${recent.length} preuves datées ont moins de 12 mois.`;
    } else if (recent.length === 1) {
      earned = 5;
      note = "Une seule preuve datée a moins de 12 mois. Ajoutez-en d'autres.";
    } else if (dated.length > 0) {
      note = `${dated.length} preuve${dated.length > 1 ? 's' : ''} datée${dated.length > 1 ? 's' : ''}, mais toutes ont plus de 12 mois.`;
    } else {
      note = "Aucune preuve datée : impossible de vérifier la fraîcheur.";
    }
    results.push(make('fc.preuves-recentes', earned, note, recent.slice(0, 2).map((t) => testimonialEvidence(t, `Daté « ${t.dateText} » : `)), homeUrl));
  }

  // FC2 — chiffres cohérents entre pages (7)
  {
    const byUnit = new Map<string, StatClaim[]>();
    for (const claim of stats) {
      const list = byUnit.get(claim.unit) ?? [];
      list.push(claim);
      byUnit.set(claim.unit, list);
    }
    const conflicts: { unit: string; claims: StatClaim[] }[] = [];
    for (const [unit, claims] of byUnit) {
      if (new Set(claims.map((c) => c.value)).size > 1) conflicts.push({ unit, claims });
    }
    let earned = 0;
    let note: string;
    const evidence: EvidenceDraft[] = [];
    if (stats.length === 0) {
      note = "Aucun chiffre public (clients, utilisateurs, pays…) détecté à recouper.";
    } else if (conflicts.length > 0) {
      earned = 1;
      note = `Chiffres contradictoires détectés (${conflicts.map((c) => `${c.unit} : ${c.claims.map((x) => x.value).join(' vs ')}`).join(' ; ')}).`;
      for (const c of conflicts.slice(0, 2)) for (const claim of c.claims.slice(0, 2)) evidence.push(ev(claim.pageUrl, claim.extract));
    } else if (byUnit.size >= 3) {
      earned = 7;
      note = `${stats.length} chiffres publics cohérents sur ${byUnit.size} indicateurs.`;
      for (const claim of stats.slice(0, 3)) evidence.push(ev(claim.pageUrl, claim.extract));
    } else {
      earned = 5;
      note = `${stats.length} chiffre${stats.length > 1 ? 's' : ''} public${stats.length > 1 ? 's' : ''} cohérent${stats.length > 1 ? 's' : ''}, sur ${byUnit.size} indicateur${byUnit.size > 1 ? 's' : ''}. Ajoutez d'autres chiffres datés pour renforcer la cohérence.`;
      for (const claim of stats.slice(0, 3)) evidence.push(ev(claim.pageUrl, claim.extract));
    }
    results.push(make('fc.chiffres-coherents', earned, note, evidence, homeUrl));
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
    results.push(make('fc.liens-fonctionnels', earned, note, evidence, homeUrl));
  }

  // Ordre garanti = ordre de la grille.
  const byId = new Map(results.map((r) => [r.criterionId, r]));
  return CRITERIA.map((def) => byId.get(def.id) ?? make(def.id, 0, 'Critère non évalué.', [], homeUrl));
}

/** Point d'entrée utilitaire pour l'exemple statique (HTML → signaux → score). */
export function firstScreenRatioOf(page: PageDoc): number | null {
  return computeFirstScreenRatio(page);
}

export function excerptOf(text: string, start: number, length = 160): string {
  return excerpt(text, start, length);
}
