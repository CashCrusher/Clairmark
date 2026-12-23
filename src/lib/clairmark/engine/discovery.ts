import type { PageProbe, PageRole } from '../domain';
import { looksLikeAsset } from './html';
import type { SafeFetchOptions, SafeFetchResult } from './safe-fetch';
import { safeFetch } from './safe-fetch';
import { hostKey, normalizePageUrl } from './url';

/**
 * Découverte des pages utiles : priorité par type de page, puis par
 * emplacement du lien (pied de page, en-tête, navigation), puis ordre du DOM.
 * Les URLs probables sont sondées uniquement quand aucun lien ne couvre la
 * catégorie : un 404 constaté autorise « absente », une erreur ou un délai
 * conduit à « non mesuré ».
 */

export type DiscoveryCategory =
  | 'tarifs'
  | 'mentions'
  | 'confidentialite'
  | 'cookies'
  | 'cgv'
  | 'a-propos'
  | 'securite'
  | 'preuves'
  | 'contact';

export type AnchorRegion = 'footer' | 'header' | 'nav' | 'content';

export const REGION_ORDER: Record<AnchorRegion, number> = { footer: 0, header: 1, nav: 2, content: 3 };

interface CategoryDef {
  category: DiscoveryCategory;
  role: PageRole;
  /** Rang de lecture (1 = le plus prioritaire). */
  priority: number;
  label: string;
  pattern: RegExp;
  paths: string[];
}

/** Ordre de lecture demandé : tarifs, mentions, confidentialité, cookies, CGU/CGV, à propos, sécurité/RGPD, preuves, contact. */
export const DISCOVERY_CATEGORIES: CategoryDef[] = [
  {
    category: 'tarifs',
    role: 'tarifs',
    priority: 1,
    label: 'tarifs',
    pattern: /(tarifs?|pricing|prix|plans?|abonnements?)/i,
    paths: ['/tarifs', '/pricing', '/prix', '/plans', '/abonnements'],
  },
  {
    category: 'mentions',
    role: 'mentions-legales',
    priority: 2,
    label: 'mentions légales',
    pattern: /(mentions?[-_]?(?:legales?|légales?)|impressum|imprint|legal[-_]?notice|(?:^|\/)legal\/mentions|^\/mentions(?:\/|$))/i,
    paths: ['/mentions-legales', '/mentions', '/legal/mentions', '/impressum', '/legal/notice'],
  },
  {
    category: 'confidentialite',
    role: 'confidentialite',
    priority: 3,
    label: 'politique de confidentialité',
    pattern: /(confidentialite|confidentialité|privacy|donnees[-_]?personnelles|données[-_]?personnelles)/i,
    paths: ['/politique-confidentialite', '/politique-de-confidentialite', '/confidentialite', '/privacy', '/privacy-policy', '/donnees-personnelles'],
  },
  {
    category: 'cookies',
    role: 'confidentialite',
    priority: 4,
    label: 'cookies',
    pattern: /(cookies?|cookie[-_]?policy|traceurs)/i,
    paths: ['/cookies', '/politique-cookies', '/cookie-policy', '/gestion-des-cookies'],
  },
  {
    category: 'cgv',
    role: 'cgv',
    priority: 5,
    label: 'CGU/CGV',
    pattern: /(^|[/_.-])(cgv|cgu|conditions[-_]?(?:generales?|générales?|de[-_]?vente|d[-_]?utilisation)|terms)([/_.-]|$)/i,
    paths: ['/cgu', '/cgv', '/conditions-generales', '/terms', '/conditions-generales-de-vente'],
  },
  {
    category: 'a-propos',
    role: 'presse',
    priority: 6,
    label: 'à propos',
    pattern: /(a[-_]?propos|about|qui[-_]?sommes[-_]?nous|notre[-_]?equipe|équipe|notre[-_]?histoire)/i,
    paths: ['/a-propos', '/about', '/qui-sommes-nous', '/notre-equipe'],
  },
  {
    category: 'securite',
    role: 'confidentialite',
    priority: 7,
    label: 'sécurité/RGPD',
    pattern: /(securite|sécurité|security|rgpd|gdpr|sous[-_]?traitants|subprocessors)/i,
    paths: ['/securite-rgpd', '/securite', '/security', '/rgpd', '/legal/security'],
  },
  {
    category: 'preuves',
    role: 'clients',
    priority: 8,
    label: 'preuves/témoignages',
    pattern: /(preuves?|temoignages?|témoignages?|testimonials?|avis|clients?|customers?|references|références|cas[-_]?clients?|etudes?[-_]?de[-_]?cas)/i,
    paths: ['/preuves', '/temoignages', '/avis', '/clients', '/references', '/testimonials', '/cas-clients', '/customers'],
  },
  {
    category: 'contact',
    role: 'contact',
    priority: 9,
    label: 'contact',
    pattern: /(contact|nous[-_]?contacter)/i,
    paths: ['/contact', '/nous-contacter'],
  },
];

const CATEGORY_BY_NAME = new Map(DISCOVERY_CATEGORIES.map((c) => [c.category, c]));

export function categoryOfPath(pathname: string): DiscoveryCategory | null {
  const clean = pathname.toLowerCase();
  for (const def of DISCOVERY_CATEGORIES) {
    if (def.pattern.test(clean)) return def.category;
  }
  return null;
}

export function categoryDef(category: DiscoveryCategory): CategoryDef {
  return CATEGORY_BY_NAME.get(category)!;
}

/** Priorité de lecture d'un chemin : type de page d'abord, puis autres pages utiles. */
export function discoveryPriority(pathname: string, role: PageRole, linkText = ''): number {
  const category = categoryOfPath(pathname);
  if (category) return categoryDef(category).priority;
  if (role !== 'autre') {
    const byRole: Record<string, number> = {
      tarifs: 1,
      'mentions-legales': 2,
      confidentialite: 3,
      cgv: 5,
      presse: 6,
      clients: 8,
      'cas-clients': 8,
      contact: 9,
    };
    return byRole[role] ?? 10;
  }
  // Pages produit / documentation / fonctionnalités : utiles pour l'analyse
  // qualitative, mais après les pages légales et commerciales.
  if (/(fonctionnalites?|features?|produits?|product|solutions?|docs?|documentation|demos?|glossaire|glossary|partenaires|partners|integrations?|blog|ressources|resources|aide|help|faq)/i.test(`${pathname} ${linkText}`)) {
    return 10;
  }
  return 11;
}

/** Chemins applicatifs ou d'authentification : jamais des pages de contenu à auditer. */
export const SKIP_DISCOVERY_PATH_RE =
  /(^|\/)(login|log-in|signin|sign-in|signup|sign-up|register|registration|logout|signout|auth|oauth|account|mon-compte|dashboard|admin|wp-admin|wp-login|collect|api|cart|panier|checkout|paiement|payment|callback|webhook|telecharger|download|app|workspace|console)(\/|$)/i;

export function isDiscoverablePath(url: URL): boolean {
  if (looksLikeAsset(url)) return false;
  if (SKIP_DISCOVERY_PATH_RE.test(url.pathname)) return false;
  return true;
}

export interface ProbeOutcome {
  /** URLs probables trouvées en HTTP 200/3xx, prêtes à être lues. */
  found: { url: string; role: PageRole; priority: number; category: DiscoveryCategory }[];
  /** Statut constaté pour chaque URL probable sondée. */
  probes: PageProbe[];
}

/**
 * Sonde les URLs probables des catégories non couvertes par un lien de la page.
 * Réponses limitées et mises en parallèle ; chaque statut est conservé pour
 * distinguer un 404 constaté d'une incertitude (« erreur », « robots »).
 */
export async function probeProbablePages(params: {
  siteOrigin: string;
  homeHost: string;
  coveredCategories: Set<DiscoveryCategory>;
  fetchOpts: (extra?: Partial<SafeFetchOptions>) => SafeFetchOptions;
  isAllowed: (url: URL) => boolean;
  deadlineAt: number;
  maxPerCategory?: number;
  /** URLs déjà tentées (liens ou sondes précédentes) à ne pas re-sonder. */
  skipUrls?: Set<string>;
}): Promise<ProbeOutcome> {
  const { siteOrigin, coveredCategories, fetchOpts, isAllowed, deadlineAt } = params;
  const maxPerCategory = params.maxPerCategory ?? 4;
  const targets: { url: string; role: PageRole; priority: number; category: DiscoveryCategory }[] = [];
  for (const def of DISCOVERY_CATEGORIES) {
    if (coveredCategories.has(def.category)) continue;
    // Une seule graphie par rôle pour éviter les doublons de rôle dans les candidats.
    for (const path of def.paths.slice(0, maxPerCategory)) {
      const url = normalizePageUrl(new URL(path, siteOrigin));
      if (params.skipUrls?.has(url)) continue;
      targets.push({ url, role: def.role, priority: def.priority, category: def.category });
    }
  }
  const probes: PageProbe[] = [];
  const found: ProbeOutcome['found'] = [];
  if (targets.length === 0) return { found, probes };
  // Ne pas dépasser ~20 sondes : les catégories basses restent alors « non mesurées ».
  const queue = targets.slice(0, 20);
  const discovered = new Set<DiscoveryCategory>();
  let attempted = 0;
  const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
    for (;;) {
      const target = queue.shift();
      if (!target) return;
      if (attempted >= 20 || Date.now() >= deadlineAt - 2_000) return;
      if (discovered.has(target.category)) continue;
      attempted += 1;
      const u = new URL(target.url);
      if (!isAllowed(u)) {
        probes.push({ url: target.url, status: 'robots', role: target.role, source: 'url-probable' });
        continue;
      }
      try {
        const res: SafeFetchResult = await safeFetch(target.url, fetchOpts({ method: 'GET', maxBytes: 250_000, allowNonHtml: true, timeoutMs: 5_000 }));
        const status = res.status;
        probes.push({ url: target.url, status, role: target.role, source: 'url-probable' });
        if (status >= 200 && status < 400 && /html/i.test(res.contentType) && res.body.trim().length > 80) {
          // Redirection vers une autre page du même site : c'est cette URL finale qui sera lue.
          let finalUrl = target.url;
          try {
            const final = new URL(res.url);
            if (hostKey(final.hostname) === params.homeHost && isDiscoverablePath(final)) finalUrl = normalizePageUrl(final);
          } catch {
            finalUrl = target.url;
          }
          if (discovered.has(target.category)) continue;
          discovered.add(target.category);
          coveredCategories.add(target.category);
          if (finalUrl !== target.url && !probes.some((p) => p.url === finalUrl)) {
            probes.push({ url: finalUrl, status, role: target.role, source: 'url-probable' });
          }
          found.push({ url: finalUrl, role: target.role, priority: target.priority, category: target.category });
        }
      } catch {
        probes.push({ url: target.url, status: 'erreur', role: target.role, source: 'url-probable' });
      }
    }
  });
  await Promise.all(workers);
  return { found, probes };
}
