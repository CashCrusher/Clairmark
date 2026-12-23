import { describe, expect, it } from 'vitest';
import { CRITERIA } from '@/lib/clairmark/grid';
import { bandForScore } from '@/lib/clairmark/scoring';
import { runAudit } from '@/lib/clairmark/engine/engine';
import { FIXED_NOW, fakeSiteTransport, loadSiteFiles } from './helpers/fake-site';

const GOOD = 'https://good.example';
const MEDIUM = 'https://medium.example';
const EMPTY = 'https://empty.example';

function auditSite(origin: string, site: Record<string, string>, options: { robots?: string | null; notFound?: string[] } = {}) {
  const transport = fakeSiteTransport(origin, site, options);
  return runAudit({ url: origin, now: FIXED_NOW, transport, lookup: async () => [{ address: '93.184.216.34', family: 4 }] });
}

describe('Moteur d’audit — site « bonne »', () => {
  it('obtient un score Solide (≥ 70) avec un rapport complet', async () => {
    const res = await auditSite(GOOD, loadSiteFiles('good'));
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.score).toBeGreaterThanOrEqual(70);
    expect(outcome.band).toBe(bandForScore(outcome.score).id);
    expect(outcome.gridVersion).toBe('v2');
    expect(outcome.criteria).toHaveLength(CRITERIA.length);
    expect(outcome.subscores).toHaveLength(5);
    expect(outcome.topBrakes.length).toBeLessThanOrEqual(3);
    expect(outcome.subscores.reduce((s, p) => s + p.earned, 0)).toBe(outcome.score);
    // 4 pages maximum, accueil compris
    expect(outcome.pages.length).toBeLessThanOrEqual(4);
    expect(outcome.pages[0].role).toBe('accueil');
    expect(outcome.pages.map((p) => p.role)).toEqual(['accueil', 'clients', 'mentions-legales', 'cas-clients']);
    for (const c of outcome.criteria) {
      expect(c.evidence.length, c.criterionId).toBeGreaterThanOrEqual(1);
      expect(c.evidence[0].extract.length, c.criterionId).toBeGreaterThan(3);
      expect(c.recoverable, c.criterionId).toBe(c.state === 'non_verifiable' ? 0 : c.max - c.earned);
    }
    // Total récupérable = somme exacte des points manquants
    const recoverable = outcome.criteria.reduce((s, c) => s + c.recoverable, 0);
    const missingNonVerifiable = outcome.criteria.reduce((s, c) => s + (c.state === 'non_verifiable' ? c.max : 0), 0);
    expect(recoverable).toBe(100 - outcome.score - missingNonVerifiable);
    const byId = Object.fromEntries(outcome.criteria.map((c) => [c.criterionId, c]));
    expect(byId['pv.preuve-premier-ecran'].earned).toBe(5);
    expect(byId['pr.temoignages-nominatifs'].earned).toBe(14);
    expect(byId['pr.lien-verifiable'].earned).toBe(6);
    expect(byId['ao.etudes-cas'].earned).toBe(2);
    expect(byId['ao.presse-certifications'].earned).toBe(3);
    expect(byId['tr.provenance-preuves'].earned).toBe(4);
    expect(byId['fc.liens-fonctionnels'].earned).toBe(5);
    for (const brake of outcome.topBrakes) {
      expect(brake.loss).toBe(-brake.gain);
      expect(brake.action).toContain(`+${brake.gain} point`);
    }
  });
});

describe('Moteur d’audit — site « moyen »', () => {
  it('obtient un score À renforcer (40-69)', async () => {
    const res = await auditSite(MEDIUM, loadSiteFiles('medium'), { notFound: ['/blog-inexistant'] });
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.score).toBeGreaterThanOrEqual(40);
    expect(outcome.score).toBeLessThan(70);
    expect(outcome.band).toBe('a-renforcer');
    expect(outcome.topBrakes).toHaveLength(3);
    for (const brake of outcome.topBrakes) {
      expect(brake.gain).toBeGreaterThan(0);
      expect(brake.loss).toBe(-brake.gain);
      expect(brake.fixExample.length).toBeGreaterThan(10);
      expect(brake.action).toBe(`${brake.fixExample} : +${brake.gain} point${brake.gain > 1 ? 's' : ''}`);
    }
    const byId = Object.fromEntries(outcome.criteria.map((c) => [c.criterionId, c]));
    // Chiffres contradictoires (500 vs 800 clients)
    expect(byId['fc.chiffres-coherents'].earned).toBe(1);
    // Un lien cassé sur les liens vérifiés
    expect(byId['fc.liens-fonctionnels'].state).not.toBe('conforme');
  });
});

describe('Moteur d’audit — site « vide »', () => {
  it('obtient un score Critique (0-39) sans inventer de preuve', async () => {
    const res = await auditSite(EMPTY, loadSiteFiles('empty'));
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.score).toBeGreaterThanOrEqual(0);
    expect(outcome.score).toBeLessThan(40);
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
});

describe('Grille v2 — neutralité internationale, preuves visuelles et avis embarqués', () => {
  it('accepte Privacy / Imprint, logos sans alt dans une section clients, avis embarqué et preuve visuelle', async () => {
    const site: Record<string, string> = {
      '/': `<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Acme</title></head><body><main>
        <h1>Acme helps teams ship</h1>
        <section class="testimonials"><h2>Wall of love</h2>
          <blockquote><p>Best tool we use every single day to ship faster.</p><footer>Jane Doe, VP Sales at Globex</footer></blockquote>
          <img src="/tweet.png" data-cm-w="420" data-cm-h="220" alt="Capture d'un tweet client">
          <iframe src="https://www.trustpilot.com/review/acme.test" width="300" height="200"></iframe>
        </section>
        <section class="logos"><h2>Trusted by teams</h2><ul>
          <li><a href="/customers/globex"><img src="/logos/globex.svg" width="140" height="28"></a></li>
          <li><a href="/customers/initech"><img src="/logos/initech.svg" width="140" height="28"></a></li>
          <li><img src="/logos/umbrella.svg" width="140" height="28"></li>
        </ul></section>
        <footer><a href="/privacy">Privacy Policy</a> · <a href="/imprint">Imprint</a> · <a href="/about">About</a></footer>
      </main></body></html>`,
      '/privacy': `<html><head><title>Privacy Policy</title></head><body><main><h1>Privacy Policy</h1><p>${'We collect only the data needed to provide the service and never sell it. '.repeat(12)}</p></main></body></html>`,
      '/imprint': `<html><head><title>Imprint</title></head><body><main><h1>Imprint</h1><p>Acme Labs Inc., 500 Market Street, San Francisco, CA 94105, United States. Company No. 1234567.</p><p><a href="/about">About</a></p></main></body></html>`,
      '/about': `<html><head><title>About</title></head><body><main><h1>About Acme Labs Inc.</h1><p>Acme Labs Inc. is based in San Francisco, United States.</p></main></body></html>`,
    };
    const res = await auditSite('https://eng.example', site);
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    const c = Object.fromEntries(outcome.criteria.map((x) => [x.criterionId, x]));
    expect(outcome.gridVersion).toBe('v2');
    // Politique de confidentialité accessible (lien Privacy), identité de l'éditeur en anglais
    expect(c['tr.confidentialite'].earned).toBeGreaterThanOrEqual(1);
    expect(c['tr.identite-editeur'].earned).toBe(3);
    // Logos wordmark sans alt dans une section clients identifiable : 2 reliés → 6
    expect(c['ao.logos'].earned).toBe(7);
    expect(c['ao.logos'].note).toContain('Deux logos reliés');
    // Preuve visuelle : signalée sans inventer le contenu
    expect(c['pr.preuves-visuelles'].earned).toBe(3);
    expect(c['pr.preuves-visuelles'].note).toContain('texte non lisible automatiquement');
    // Avis embarqué Trustpilot via iframe : compte comme source vérifiable
    expect(c['pr.lien-verifiable'].earned).toBeGreaterThanOrEqual(3);
    // Offre gratuite sans page tarifs ni prix : conditions et cohérence prix non vérifiables,
    // 0 point, et hors potentiel récupérable.
    expect(c['tr.conditions-remboursement'].state).toBe('non_verifiable');
    expect(c['tr.conditions-remboursement'].recoverable).toBe(0);
    expect(c['tr.coherence-prix'].state).toBe('non_verifiable');
    expect(c['tr.coherence-prix'].recoverable).toBe(0);
    const recoverable = outcome.criteria.reduce((s, x) => s + x.recoverable, 0);
    const nvMissing = outcome.criteria.reduce((s, x) => s + (x.state === 'non_verifiable' ? x.max : 0), 0);
    expect(recoverable).toBe(100 - outcome.score - nvMissing);
    for (const brake of outcome.topBrakes) {
      expect(brake.criterionId).not.toBe('tr.conditions-remboursement');
      expect(brake.criterionId).not.toBe('tr.coherence-prix');
    }
  });
});
