import { describe, expect, it } from 'vitest';
import { CRITERIA } from '@/lib/clairmark/grid';
import { bandForScore } from '@/lib/clairmark/scoring';
import { runAudit } from '@/lib/clairmark/engine/engine';
import type { RuleContext } from '@/lib/clairmark/engine/rules';
import { FIXED_NOW, fakeSiteTransport, loadSiteFiles } from './helpers/fake-site';

const GOOD = 'https://good.example';
const MEDIUM = 'https://medium.example';
const EMPTY = 'https://empty.example';

function auditSite(origin: string, site: Record<string, string>, options: { robots?: string | null; notFound?: string[] } = {}) {
  const transport = fakeSiteTransport(origin, site, options);
  return runAudit({ url: origin, now: FIXED_NOW, transport, lookup: async () => [{ address: '93.184.216.34', family: 4 }] });
}

describe('Moteur d’audit — site « bonne »', () => {
  it('obtient un score Solide (≥ 75) avec un rapport complet', async () => {
    const res = await auditSite(GOOD, loadSiteFiles('good'));
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.score).toBeGreaterThanOrEqual(75);
    expect(outcome.band).toBe(bandForScore(outcome.score).id);
    expect(outcome.gridVersion).toBe('v1');
    expect(outcome.criteria).toHaveLength(CRITERIA.length);
    expect(outcome.subscores).toHaveLength(5);
    expect(outcome.topBrakes.length).toBeLessThanOrEqual(3);
    expect(outcome.subscores.reduce((s, p) => s + p.earned, 0)).toBe(outcome.score);
    // 4 pages maximum, accueil compris
    expect(outcome.pages.length).toBeLessThanOrEqual(4);
    expect(outcome.pages[0].role).toBe('accueil');
    expect(outcome.pages.map((p) => p.role)).toEqual(['accueil', 'clients', 'mentions-legales', 'cas-clients']);
    // Chaque critère porte au moins une preuve
    for (const c of outcome.criteria) {
      expect(c.evidence.length, c.criterionId).toBeGreaterThanOrEqual(1);
      expect(c.evidence[0].extract.length, c.criterionId).toBeGreaterThan(3);
      expect(c.recoverable).toBe(c.max - c.earned);
    }
    const byId = Object.fromEntries(outcome.criteria.map((c) => [c.criterionId, c]));
    expect(byId['pv.preuve-premier-ecran'].earned).toBe(6);
    expect(byId['pv.temoignages-pres-cta'].earned).toBe(5);
    expect(byId['au.nom-fonction'].earned).toBe(6);
    expect(byId['au.lien-verifiable'].earned).toBe(6);
    expect(byId['ao.etudes-cas-chiffrees'].earned).toBe(8);
    expect(byId['ao.presse-certifications'].earned).toBe(6);
    expect(byId['tr.methode-controle-avis'].earned).toBe(6);
    expect(byId['fc.liens-fonctionnels'].earned).toBe(5);
  });
});

describe('Moteur d’audit — site « moyen »', () => {
  it('obtient un score À renforcer (50-74)', async () => {
    const res = await auditSite(MEDIUM, loadSiteFiles('medium'), { notFound: ['/blog-inexistant'] });
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.score).toBeGreaterThanOrEqual(50);
    expect(outcome.score).toBeLessThan(75);
    expect(outcome.band).toBe('a-renforcer');
    expect(outcome.topBrakes).toHaveLength(3);
    for (const brake of outcome.topBrakes) {
      expect(brake.gain).toBeGreaterThan(0);
      expect(brake.fixExample.length).toBeGreaterThan(10);
    }
    const byId = Object.fromEntries(outcome.criteria.map((c) => [c.criterionId, c]));
    // Chiffres contradictoires (500 vs 800 clients)
    expect(byId['fc.chiffres-coherents'].earned).toBe(1);
    // Un lien cassé sur les liens vérifiés
    expect(byId['fc.liens-fonctionnels'].state).not.toBe('conforme');
  });
});

describe('Moteur d’audit — site « vide »', () => {
  it('obtient un score Critique (0-49) sans inventer de preuve', async () => {
    const res = await auditSite(EMPTY, loadSiteFiles('empty'));
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.score).toBeGreaterThanOrEqual(0);
    expect(outcome.score).toBeLessThan(50);
    expect(outcome.band).toBe('critique');
    expect(outcome.pages).toHaveLength(1);
    for (const c of outcome.criteria) {
      expect(c.evidence.length).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(c.earned)).toBe(true);
    }
  });
});

describe('Déterminisme', () => {
  it('deux analyses d’un site inchangé donnent exactement le même résultat', async () => {
    const site = loadSiteFiles('good');
    const first = await auditSite(GOOD, site);
    const second = await auditSite(GOOD, site);
    expect(first.ok && second.ok).toBe(true);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });
});

describe('Erreurs : aucun score inventé', () => {
  it('refuse une URL privée sans lancer d’audit', async () => {
    const res = await runAudit({ url: 'http://127.0.0.1:3000', now: FIXED_NOW });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('adresse_interne_refusee');
  });

  it('refuse un schéma autre que http/https', async () => {
    const res = await runAudit({ url: 'ftp://exemple.fr', now: FIXED_NOW });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('schema_non_supporte');
  });

  it('renvoie une erreur claire quand la page d’accueil répond 404', async () => {
    const site = loadSiteFiles('good');
    const transport = fakeSiteTransport(GOOD, { ...site, '/': '<html><body>introuvable</body></html>' }, { notFound: ['/'] });
    const res = await runAudit({ url: `${GOOD}/page-absente`, now: FIXED_NOW, transport });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('http_erreur');
      expect(res.error.message).toContain('404');
    }
  });

  it('respecte robots.txt quand l’accueil est interdit', async () => {
    const site = loadSiteFiles('good');
    const res = await auditSite(GOOD, site, { robots: 'User-agent: *\nDisallow: /\n' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('robots_interdit');
  });

  it('ignore une page utile interdite par robots.txt mais continue l’audit', async () => {
    const site = loadSiteFiles('medium');
    const robots = 'User-agent: *\nDisallow: /clients\n';
    const res = await auditSite(MEDIUM, site, { robots, notFound: ['/blog-inexistant'] });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.outcome.pages.some((p) => p.url.endsWith('/clients'))).toBe(false);
      const clientsLink = res.outcome.links.find((l) => l.url.endsWith('/clients'));
      expect(clientsLink?.status).toBe('robots');
    }
  });

  it('refuse une redirection vers une adresse interne', async () => {
    const redirecting = (async () =>
      new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } })) as unknown as typeof fetch;
    const res = await runAudit({ url: 'https://redirect.example', now: FIXED_NOW, transport: redirecting, lookup: async () => [{ address: '93.184.216.34', family: 4 }] });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('adresse_interne_refusee');
  });
});

describe('Types de contexte', () => {
  it('expose un contexte de règles sérialisable', () => {
    const ctx: Partial<RuleContext> = { maxPages: 4 };
    expect(ctx.maxPages).toBe(4);
  });
});
