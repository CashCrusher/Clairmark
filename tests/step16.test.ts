import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-step16-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';
process.env.DATABASE_URL = '';
process.env.CLAIRMARK_RATE_LIMIT_IP_PER_HOUR = '999';
process.env.CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN = '0';

import { analyzeOutcomeWithAi, buildAnalysisMessages, rankLostCriteria } from '@/lib/clairmark/ai/analysis';
import type { AuditOutcome, SiteDigest, WebSearchReport } from '@/lib/clairmark/domain';
import { DEFAULT_MAX_PAGES, runAudit } from '@/lib/clairmark/engine/engine';
import { probeProbablePages } from '@/lib/clairmark/engine/discovery';
import {
  classifyPlatform,
  extractRating,
  formatFrenchDate,
  identityMatches,
  parseBingRss,
  searchWebPresence,
} from '@/lib/clairmark/engine/web-search';
import { EXAMPLE_OUTCOME } from '@/lib/clairmark/example';
import { createAuditWithLimit, getAudit, saveAuditResult } from '@/lib/clairmark/storage/repo';
import { FIXED_NOW, loadSiteFiles, fakeSiteTransport } from './helpers/fake-site';

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const PUBLIC_LOOKUP = async () => [{ address: '93.184.216.34', family: 4 }];

function htmlPage(title: string, body: string, head = ''): string {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${title}</title>${head}</head><body>${body}</body></html>`;
}

function siteTransport(origin: string, pages: Record<string, string>): typeof fetch {
  return fakeSiteTransport(origin, pages);
}

async function auditMiniSite(pages: Record<string, string>, origin = 'https://mini.example') {
  return runAudit({
    url: origin,
    now: FIXED_NOW,
    transport: siteTransport(origin, pages),
    lookup: PUBLIC_LOOKUP,
    renderer: 'html',
  });
}

describe('Découverte des pages (étape 16)', () => {
  it('passe à 8 pages, priorise tarifs/mentions et suit le pied de page', async () => {
    expect(DEFAULT_MAX_PAGES).toBe(8);
    const links = `
      <header><nav><a href="/fonctionnalites">Fonctionnalités</a></nav></header>
      <main><h1>Un service clair pour les équipes</h1><p>Une description assez longue de l’offre pour les acheteurs.</p>
      <a href="/blog">Blog</a></main>
      <footer>
        <a href="/contact">Contact</a>
        <a href="/preuves">Preuves</a>
        <a href="/a-propos">À propos</a>
        <a href="/mentions-legales">Mentions légales</a>
        <a href="/tarifs">Tarifs</a>
        <a href="/cgu">CGU</a>
        <a href="/politique-confidentialite">Confidentialité</a>
        <a href="/cookies">Cookies</a>
        <a href="/login">Connexion</a>
        <a href="/collect/abc">Collecte</a>
      </footer>`;
    const pages: Record<string, string> = {
      '/': htmlPage('Mini — service clair', links, '<meta name="description" content="Service clair pour les équipes qui veulent un outil simple.">'),
    };
    for (const p of ['/fonctionnalites', '/blog', '/contact', '/preuves', '/a-propos', '/mentions-legales', '/tarifs', '/cgu', '/politique-confidentialite', '/cookies']) {
      pages[p] = htmlPage(`Page ${p}`, `<h1>${p}</h1><p>${'Contenu de la page '.repeat(30)}</p>`);
    }
    const res = await auditMiniSite(pages);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.outcome.pages.length).toBe(8);
    expect(res.outcome.pages.map((p) => p.role).slice(0, 4)).toEqual(['accueil', 'tarifs', 'mentions-legales', 'confidentialite']);
    expect(res.outcome.pages.some((p) => p.url.includes('/login'))).toBe(false);
    expect(res.outcome.pages.some((p) => p.url.includes('/collect/'))).toBe(false);
    expect(res.outcome.pages.some((p) => p.url.endsWith('/cookies'))).toBe(true);
    expect(res.outcome.pages.some((p) => p.url.endsWith('/cgu'))).toBe(true);
  });

  it('sonde les URLs probables quand aucun lien ne couvre la catégorie (404 constaté vs page trouvée)', async () => {
    const foundPages = new Set(['/pricing']);
    const transport = (async (input: RequestInfo | URL) => {
      const raw = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const u = new URL(raw);
      if (foundPages.has(u.pathname)) {
        return new Response(htmlPage('Tarifs', `<h1>Tarifs</h1><p>${'Nos prix et abonnements mensuels. '.repeat(12)}</p>`), {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('<html><body>404</body></html>', { status: 404, headers: { 'content-type': 'text/html' } });
    }) as typeof fetch;
    const covered = new Set<never>();
    const fetchOpts = (extra: Record<string, unknown> = {}) => ({
      transport,
      lookup: PUBLIC_LOOKUP,
      checkDns: false,
      ...extra,
    });
    const outcome = await probeProbablePages({
      siteOrigin: 'https://mini.example',
      homeHost: 'mini.example',
      coveredCategories: covered,
      fetchOpts: fetchOpts as never,
      isAllowed: () => true,
      deadlineAt: Date.now() + 30_000,
      maxPerCategory: 2,
    });
    expect(outcome.found.some((f) => f.url.endsWith('/pricing') && f.category === 'tarifs')).toBe(true);
    expect(outcome.probes.some((p) => p.url.endsWith('/tarifs') && p.status === 404)).toBe(true);
    expect(covered.has('tarifs' as never)).toBe(true);
  });

  it('n’écrit jamais « aucune page » sans vérification : page non lue = non mesuré', async () => {
    const home = htmlPage(
      'Mini — service clair',
      '<main><h1>Un service clair pour les équipes</h1><p>Une description assez longue de l’offre pour les acheteurs.</p></main>',
      '<meta name="description" content="Service clair pour les équipes qui veulent un outil simple.">',
    );
    const res = await auditMiniSite({ '/': home });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const byId = Object.fromEntries(res.outcome.criteria.map((c) => [c.criterionId, c]));
    expect(byId['tr.confidentialite'].state).toBe('non_verifiable');
    expect(byId['tr.confidentialite'].note).toMatch(/Non mesuré/);
    expect(byId['cp.cookies'].state).toBe('non_verifiable');
    expect(byId['cp.cookies'].note).toMatch(/Non mesuré/);
  });
});

describe('Éditeur et témoignages (étape 16)', () => {
  it('identifie l’éditeur depuis les mentions légales, pas depuis le copyright', async () => {
    const home = htmlPage(
      'Témoign — témoignages vidéo',
      `<main><h1>Témoign, les témoignages qui font vendre</h1><p>${'Une offre claire pour collecter des témoignages. '.repeat(6)}</p></main>
       <footer><a href="/mentions-legales">Mentions légales</a><p>© 2026 Témoign. Fait avec soin.</p></footer>`,
    );
    const legal = htmlPage(
      'Mentions légales',
      `<h1>Mentions légales</h1><p>Témoign, édité en France. Contact : contact@mytemoign.com.</p>
       <p>${'Informations légales complémentaires sur l’éditeur et l’hébergement du service. '.repeat(8)}</p>`,
    );
    const res = await auditMiniSite({ '/': home, '/mentions-legales': legal });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const byId = Object.fromEntries(res.outcome.criteria.map((c) => [c.criterionId, c]));
    expect(byId['ed.identite'].earned).toBeGreaterThan(0);
    expect(byId['ed.identite'].note).toContain('Témoign');
    expect(byId['ed.identite'].note).not.toContain('Témoign. Fait');
    expect(byId['ed.identite'].evidence[0].extract).toMatch(/Nom de l’éditeur : Témoign\b/);
    expect(byId['ed.contact'].earned).toBe(4);
    expect(byId['ed.contact'].note).toContain('contact@mytemoign.com');
  });

  it('ne compte pas les exemples fictifs comme avis réels et détecte la vidéo par sa légende', async () => {
    const home = htmlPage(
      'Témoign — témoignages vidéo',
      `<main><h1>Témoign, les témoignages qui font vendre</h1><p>${'Une offre claire pour collecter des témoignages. '.repeat(6)}</p>
       <h2>Témoignages</h2>
       <figure>
         <span>Exemple de rendu · client fictif</span>
         <blockquote>« Le lien reçu par SMS a pris moins d’une minute. J’ai enregistré ma vidéo depuis mon téléphone sans créer de compte. »</blockquote>
         <figcaption>Camille D. (nom et visage fictifs) · Vidéo · Exemple recueilli en octobre 2026</figcaption>
       </figure>
       <figure>
         <blockquote>« Nous avons doublé nos demandes de devis en trois semaines grâce aux vidéos clients. »</blockquote>
         <figcaption>Jean Dupont, dirigeant · Vidéo · mars 2025</figcaption>
       </figure>
       </main>`,
    );
    const res = await auditMiniSite({ '/': home });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const byId = Object.fromEntries(res.outcome.criteria.map((c) => [c.criterionId, c]));
    // L'exemple fictif « Camille D. » n'est jamais compté ; seul le vrai témoignage de Jean Dupont compte.
    const tes = byId['ps.temoignages'];
    expect(tes.earned).toBeGreaterThan(0);
    expect(tes.earned).toBeLessThan(7);
    const extracts = tes.evidence.map((e) => e.extract).join(' ');
    expect(extracts).toContain('Jean Dupont');
    expect(extracts).not.toContain('Camille D.');
  });
});

describe('Recherche en ligne gratuite (étape 16)', () => {
  it('classe les sources, vérifie l’identité et extrait une note', () => {
    expect(parseBingRss('<rss><channel><item><title>Avis Témoign</title><link>https://www.trustpilot.com/review/mytemoign.com</link><description>TrustScore 4,6 sur 5</description></item></channel></rss>')).toEqual([
      { title: 'Avis Témoign', link: 'https://www.trustpilot.com/review/mytemoign.com', description: 'TrustScore 4,6 sur 5' },
    ]);
    expect(classifyPlatform('https://www.trustpilot.com/review/mytemoign.com').platform).toBe('trustpilot');
    expect(classifyPlatform('https://www.linkedin.com/company/mytemoign/').label).toBe('LinkedIn entreprise');
    expect(identityMatches('Avis clients Témoign sur mytemoign.com', 'https://www.trustpilot.com/review/mytemoign.com', 'Témoign', 'mytemoign.com')).toMatchObject({ matched: true });
    expect(identityMatches('Un site sans rapport', 'https://exemple.fr/autre', 'Témoign', 'mytemoign.com').matched).toBe(false);
    expect(extractRating('TrustScore 4,6 sur 5')).toBe('4,6/5');
  });

  it('trouve une trace réelle avec URL, date, statut HTTP et identité, puis conclut honnêtement à l’absence', async () => {
    const rss = (items: string) => `<?xml version="1.0"?><rss version="2.0"><channel>${items}</channel></rss>`;
    const item = (title: string, link: string, description: string) =>
      `<item><title><![CDATA[${title}]]></title><link>${link}</link><description><![CDATA[${description}]]></description></item>`;
    const transportHit = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('bing.com/search')) {
        return new Response(
          rss(
            item('Témoign avis clients', 'https://www.trustpilot.com/review/mytemoign.com', 'Témoign : TrustScore 4,6 sur 5') +
              item('Un autre site', 'https://autre.example/page', 'Rien à voir'),
          ),
          { status: 200, headers: { 'content-type': 'application/rss+xml' } },
        );
      }
      // Trustpilot bloque les robots : statut 403 constaté, identité confirmée par titre + URL.
      return new Response('<html><head><title>Avis Témoign</title></head><body>Accès refusé</body></html>', {
        status: 403,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }) as typeof fetch;
    const fetchOpts = (transport: typeof fetch) => (extra: Record<string, unknown> = {}) => ({
      transport,
      lookup: PUBLIC_LOOKUP,
      checkDns: false,
      ...extra,
    });
    const report = await searchWebPresence({
      domain: 'mytemoign.com',
      brand: 'Témoign',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 30_000,
      fetchOpts: fetchOpts(transportHit) as never,
    });
    expect(report).not.toBeNull();
    if (!report) return;
    expect(report.queries.length).toBeGreaterThanOrEqual(3);
    expect(report.hits).toHaveLength(1);
    expect(report.hits[0]).toMatchObject({
      url: 'https://www.trustpilot.com/review/mytemoign.com',
      platform: 'trustpilot',
      httpStatus: 403,
      verified: true,
      checkedAt: FIXED_NOW.toISOString(),
      rating: '4,6/5',
    });
    expect(report.absent).toBe(false);
    expect(report.summary).toContain('vérifiée');

    const transportEmpty = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('bing.com/search')) {
        return new Response(rss(''), { status: 200, headers: { 'content-type': 'application/rss+xml' } });
      }
      if (url.includes('hn.algolia.com')) {
        return new Response(JSON.stringify({ hits: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('nope', { status: 404 });
    }) as typeof fetch;
    const empty = await searchWebPresence({
      domain: 'mytemoign.com',
      brand: 'Témoign',
      now: FIXED_NOW,
      deadlineAt: Date.now() + 30_000,
      fetchOpts: fetchOpts(transportEmpty) as never,
    });
    expect(empty).not.toBeNull();
    if (!empty) return;
    // Flux vide : on ne conclut pas à l'absence, la recherche est dite non concluante.
    expect(empty.absent).toBe(false);
    expect(empty.inconclusive).toBe(true);
    expect(empty.hits).toHaveLength(0);
    expect(empty.searchErrors).toHaveLength(0);
    expect(empty.summary).toContain(`Recherche en ligne non concluante le ${formatFrenchDate(FIXED_NOW)}`);
    expect(empty.summary).not.toContain('Aucune trace publique trouvée');
  });
});

describe('Analyse qualitative sourcée (étape 16)', () => {
  const homeUrl = 'https://exemple-saas.fr/';
  const digest: SiteDigest = {
    pages: [
      {
        url: homeUrl,
        role: 'accueil',
        title: 'Exemple SaaS — pilotez vos revenus',
        httpStatus: 200,
        wordCount: 30,
        excerpts: ['Pilotez vos revenus sans tableur.', 'Essai gratuit 14 jours, sans engagement.', 'Déjà 10 000 clients nous font confiance.'],
        text: 'Pilotez vos revenus sans tableur. Essai gratuit 14 jours, sans engagement. Déjà 10 000 clients nous font confiance.',
      },
      {
        url: 'https://exemple-saas.fr/tarifs',
        role: 'tarifs',
        title: 'Tarifs',
        httpStatus: 200,
        wordCount: 20,
        excerpts: ['Formule Pro à 49 € par mois, engagement 12 mois.'],
        text: 'Formule Pro à 49 € par mois, engagement 12 mois.',
      },
    ],
  };

  function outcomeWithDigest(): AuditOutcome {
    return {
      ...EXAMPLE_OUTCOME,
      pages: [{ url: homeUrl, role: 'accueil', httpStatus: 200, title: 'Exemple SaaS — pilotez vos revenus', wordCount: 30 }],
      digest,
    };
  }

  function rawData(outcome: AuditOutcome, quote = 'Pilotez vos revenus sans tableur.') {
    const ref = outcome.criteria.find((c) => c.state !== 'non_verifiable')!.criterionId;
    const lost = rankLostCriteria(outcome);
    const proof = (text: string, sourceUrl = homeUrl, q = quote) => ({ text, refs: [ref], sourceUrl, quote: q });
    return {
      homepage: {
        promise: { text: 'La promesse est lisible dans le titre et les preuves fournies.', refs: [ref] },
        clarity10s: { text: 'Un acheteur comprend l’offre et la cible dès le premier écran.', refs: [ref] },
        jargon: { text: 'Le jargon reste limité aux termes métier nécessaires.', refs: [ref] },
        clichesIA: { text: 'Aucune formule creuse n’est relevée dans les extraits.', refs: [ref] },
        missingToBelieve: { text: 'Les preuves manquantes sont celles des critères perdus listés.', refs: [ref] },
      },
      summary: [
        { text: 'Le site obtient un score moteur qui reste inchangé par cette lecture.', refs: [ref] },
        { text: 'Les preuves présentes couvrent une partie des attentes de l’acheteur.', refs: [ref] },
        { text: 'Les actions prioritaires portent sur les critères réellement perdus.', refs: [ref] },
      ],
      actionPlan: lost.map((l) => ({ criterionId: l.criterionId, text: `Action concrète pour ${l.criterionId}.`, refs: [l.criterionId] })),
      qualitative: {
        belief: proof('L’acheteur croit que le service se pilote seul sans tableur.', homeUrl, quote),
        contradictions: [proof('La page tarifs impose un engagement de 12 mois alors que l’accueil promet sans engagement.', 'https://exemple-saas.fr/tarifs', 'Formule Pro à 49 € par mois, engagement 12 mois.')],
        unansweredQuestions: [
          {
            question: 'Puis-je résilier à tout moment ?',
            text: 'Non mesuré : aucune preuve de résiliation trouvée dans les pages analysées.',
            refs: [ref],
            sourceUrl: '',
            quote: '',
          },
        ],
        inconsistencies: [proof('L’accueil promet un essai sans engagement mais les tarifs affichent 12 mois d’engagement.', 'https://exemple-saas.fr/tarifs', 'Formule Pro à 49 € par mois, engagement 12 mois.')],
        unprovenPromises: [proof('L’accueil affirme 10 000 clients sans source ni preuve.', homeUrl, 'Déjà 10 000 clients nous font confiance.')],
        decisionGaps: [proof('La durée d’engagement et les conditions de sortie manquent pour décider.', 'https://exemple-saas.fr/tarifs', 'Formule Pro à 49 € par mois, engagement 12 mois.')],
      },
    };
  }

  it('transmet les pages, extraits et la recherche en ligne au modèle', () => {
    const outcome = outcomeWithDigest();
    outcome.webSearch = {
      searchedAt: FIXED_NOW.toISOString(),
      brand: 'Exemple SaaS',
      domain: 'exemple-saas.fr',
      queries: ['"exemple-saas.fr" avis'],
      hits: [],
      absent: true,
      summary: 'Aucune trace publique trouvée le 22/12/2026 après 1 recherches.',
      searchErrors: [],
    };
    const messages = buildAnalysisMessages(outcome, rankLostCriteria(outcome));
    const content = messages.map((m) => m.content).join('\n');
    expect(content).toContain('Pilotez vos revenus sans tableur.');
    expect(content).toContain('recherche_en_ligne');
    expect(content).toContain('qualitative');
  });

  it('accepte une analyse qualitative dont les citations sont exactes', async () => {
    const outcome = outcomeWithDigest();
    const data = rawData(outcome);
    const runner = (async (opts: { validate?: (d: unknown) => string[] }) => {
      const errors = opts.validate?.(data) ?? [];
      if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
      return { ok: true as const, data, provider: { id: 'groq' as const, label: 'Groq', model: 'test' }, attempts: [], durationMs: 1 };
    }) as never;
    const analysis = await analyzeOutcomeWithAi(outcome, { generate: runner });
    expect(analysis.status).toBe('ok');
    if (analysis.status !== 'ok') return;
    expect(analysis.qualitative?.belief.quote).toBe('Pilotez vos revenus sans tableur.');
    expect(analysis.qualitative?.contradictions).toHaveLength(1);
    expect(analysis.qualitative?.unansweredQuestions[0].question).toContain('résilier');
    expect(outcome.score).toBe(EXAMPLE_OUTCOME.score);
  });

  it('rejette une citation inventée (aucune invention possible)', async () => {
    const outcome = outcomeWithDigest();
    const data = rawData(outcome, 'Citation totalement inventée qui n’existe pas.');
    const runner = (async (opts: { validate?: (d: unknown) => string[] }) => {
      const errors = opts.validate?.(data) ?? [];
      if (errors.length > 0) return { ok: false as const, reason: 'invalid_schema' as const, error: errors.join('; '), attempts: [], durationMs: 1 };
      return { ok: true as const, data, provider: { id: 'groq' as const, label: 'Groq', model: 'test' }, attempts: [], durationMs: 1 };
    }) as never;
    const analysis = await analyzeOutcomeWithAi(outcome, { generate: runner });
    expect(analysis.status).toBe('rules_only');
    if (analysis.status === 'rules_only') {
      expect(analysis.reason).toContain('citation');
    }
  });

  it('persiste la recherche en ligne sans toucher au score', async () => {
    const created = await createAuditWithLimit({ url: 'https://exemple-saas.fr', ipHash: 'step16-web', now: FIXED_NOW });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const webSearch: WebSearchReport = {
      searchedAt: FIXED_NOW.toISOString(),
      brand: 'Exemple SaaS',
      domain: 'exemple-saas.fr',
      queries: ['"exemple-saas.fr" avis'],
      hits: [],
      absent: true,
      summary: 'Aucune trace publique trouvée le 22/12/2026 après 1 recherches.',
      searchErrors: [],
    };
    const outcome = outcomeWithDigest();
    outcome.webSearch = webSearch;
    await saveAuditResult(created.created.audit.id, { ok: true, outcome }, { durationMs: 1200, ruleDurationMs: 900 });
    const audit = await getAudit(created.created.audit.id);
    expect(audit?.score).toBe(EXAMPLE_OUTCOME.score);
    expect(audit?.webSearch).toEqual(webSearch);
    expect(audit?.digest?.pages).toHaveLength(2);
  });
});
