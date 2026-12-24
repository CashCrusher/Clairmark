import { describe, expect, it } from 'vitest';
import { CRITERIA } from '@/lib/clairmark/grid-v4';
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
    expect(outcome.gridVersion).toBe('v4');
    expect(outcome.siteType).toBe('generic');
    expect(outcome.criteria).toHaveLength(CRITERIA.length);
    expect(outcome.subscores).toHaveLength(7);
    expect(outcome.topBrakes.length).toBeLessThanOrEqual(3);
    expect(outcome.pages.length).toBeLessThanOrEqual(8);
    expect(outcome.pages[0].role).toBe('accueil');
    expect(outcome.pages.map((p) => p.role)).toEqual(['accueil', 'tarifs', 'mentions-legales', 'confidentialite', 'cgv', 'clients', 'cas-clients', 'contact']);
    for (const c of outcome.criteria) {
      expect(c.evidence.length, c.criterionId).toBeGreaterThanOrEqual(1);
      expect(c.evidence[0].extract.length, c.criterionId).toBeGreaterThan(3);
      expect(c.recoverable, c.criterionId).toBe(c.state === 'non_verifiable' ? 0 : c.max - c.earned);
    }
    // Le score v4 est normalisé sur les seuls critères mesurés : non mesuré ≠ 0 point.
    const measured = outcome.criteria.filter((c) => c.state !== 'non_verifiable');
    const earned = measured.reduce((s, c) => s + c.earned, 0);
    const measuredMax = measured.reduce((s, c) => s + c.max, 0);
    expect(outcome.score).toBe(Math.round((100 * earned) / measuredMax));
    expect(outcome.criteria.reduce((s, c) => s + c.recoverable, 0)).toBe(measuredMax - earned);
    const byId = Object.fromEntries(outcome.criteria.map((c) => [c.criterionId, c]));
    expect(byId['cl.promesse'].earned).toBe(7);
    expect(byId['cl.tarifs'].earned).toBe(6);
    expect(byId['cl.essai-engagement'].earned).toBe(5);
    expect(byId['ps.avis-tierce'].earned).toBe(8);
    expect(byId['ps.note-volume'].earned).toBe(4);
    expect(byId['ps.temoignages'].earned).toBe(7);
    expect(byId['ps.resultats-logos'].earned).toBe(5);
    expect(byId['ed.identite'].earned).toBe(5);
    expect(byId['ed.contact'].earned).toBe(4);
    expect(byId['ed.presence'].earned).toBe(5);
    expect(byId['tr.confidentialite'].earned).toBe(4);
    expect(byId['sd.en-tetes'].earned).toBe(3);
    expect(byId['sd.https'].earned).toBe(3);
    // Sans navigateur ni recherche en ligne : ces critères sont explicitement non mesurés, pas zéro.
    expect(byId['ex.lisibilite'].state).toBe('non_verifiable');
    expect(byId['ex.premier-ecran'].state).toBe('non_verifiable');
    expect(byId['cp.consentement-traceurs'].state).toBe('non_verifiable');
    for (const id of ['ex.lisibilite', 'ex.premier-ecran', 'cp.consentement-traceurs']) {
      expect(byId[id].recoverable).toBe(0);
      expect(outcome.topBrakes.map((b) => b.criterionId)).not.toContain(id);
    }
    for (const brake of outcome.topBrakes) {
      expect(brake.loss).toBe(-brake.gain);
      expect(brake.action).toContain(`+${brake.gain} point`);
    }
  });

  it('accepte un type de site explicite et applique ses poids', async () => {
    const generic = await auditSite(GOOD, loadSiteFiles('good'));
    const transport = fakeSiteTransport(GOOD, loadSiteFiles('good'));
    const forced = await runAudit({ url: GOOD, now: FIXED_NOW, transport, siteType: 'agence', lookup: async () => [{ address: '93.184.216.34', family: 4 }] });
    if (!generic.ok || !forced.ok) throw new Error('audit impossible');
    expect(forced.outcome.siteType).toBe('agence');
    expect(generic.outcome.siteType).toBe('generic');
    expect(forced.outcome.score).not.toBe(generic.outcome.score);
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
    // Identité nette, contact incomplet, pas de politique substantielle.
    expect(byId['ed.identite'].earned).toBe(5);
    expect(byId['ed.contact'].earned).toBe(1);
    expect(byId['tr.confidentialite'].earned).toBe(1);
    // Deux témoignages nommés, aucune source tierce ni note moyenne trouvée en ligne (hors ligne).
    expect(byId['ps.note-volume'].earned).toBe(0);
    expect(byId['ps.note-volume'].state).toBe('absent');
    expect(byId['ps.temoignages'].earned).toBe(6);
    expect(byId['ps.avis-tierce'].earned).toBe(0);
    // En-têtes de sécurité réels lus sur le transport.
    expect(byId['sd.en-tetes'].earned).toBe(3);
    // Sans navigateur : ces critères sont hors potentiel.
    expect(byId['ex.lisibilite'].state).toBe('non_verifiable');
    expect(byId['ex.premier-ecran'].state).toBe('non_verifiable');
    expect(byId['cp.cookies'].state).toBe('non_verifiable');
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
    const byId = Object.fromEntries(outcome.criteria.map((c) => [c.criterionId, c]));
    for (const c of outcome.criteria) {
      expect(c.evidence.length).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(c.earned)).toBe(true);
    }
    // Une page « bientôt disponible » ne marque pas de points de promesse.
    expect(byId['cl.promesse'].earned).toBeLessThanOrEqual(2);
    expect(byId['ps.avis-tierce'].state).toBe('absent');
    expect(byId['ps.note-volume'].state).toBe('absent');
    expect(byId['ps.temoignages'].earned).toBe(0);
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

describe('Comparaison v3 / v4 sur les mêmes pages', () => {
  it('produit les deux grilles sans mélanger les critères', async () => {
    const site = loadSiteFiles('good');
    const v3 = await runAudit({ url: GOOD, now: FIXED_NOW, transport: fakeSiteTransport(GOOD, site), grid: 'v3', lookup: async () => [{ address: '93.184.216.34', family: 4 }] });
    const v4 = await runAudit({ url: GOOD, now: FIXED_NOW, transport: fakeSiteTransport(GOOD, site), grid: 'v4', lookup: async () => [{ address: '93.184.216.34', family: 4 }] });
    if (!v3.ok || !v4.ok) throw new Error('audit impossible');
    expect(v3.outcome.gridVersion).toBe('v3');
    expect(v3.outcome.criteria).toHaveLength(26);
    expect(v4.outcome.gridVersion).toBe('v4');
    expect(v4.outcome.criteria).toHaveLength(23);
    expect(v4.outcome.criteria.some((c) => c.criterionId === 'cl.promesse')).toBe(true);
    expect(v3.outcome.criteria.some((c) => c.criterionId === 'cl.promesse')).toBe(false);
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

describe('Grille v4 — neutralité internationale, avis tiers et mesures honnêtes', () => {
  it('accepte Privacy / Imprint, avis embarqué et marque « non mesuré » ce qui ne l’est pas', async () => {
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
    expect(outcome.gridVersion).toBe('v4');
    // Politique de confidentialité accessible (lien Privacy), identité de l'éditeur en anglais.
    expect(c['tr.confidentialite'].earned).toBeGreaterThanOrEqual(2);
    expect(c['ed.identite'].earned).toBeGreaterThanOrEqual(3);
    // Avis embarqué Trustpilot via iframe : source tierce identifiable.
    expect(c['ps.avis-tierce'].earned).toBe(8);
    // Témoignage nominatif seul : crédit partiel, pas 100 %.
    expect(c['ps.temoignages'].earned).toBeGreaterThan(0);
    expect(c['ps.temoignages'].earned).toBeLessThan(7);
    // En-têtes réels du transport factice.
    expect(c['sd.en-tetes'].earned).toBe(3);
    expect(c['sd.https'].earned).toBe(3);
    // Aucune offre payante : conditions hors potentiel, ni points ni pénalité.
    expect(c['tr.conditions'].state).toBe('non_verifiable');
    expect(c['tr.conditions'].recoverable).toBe(0);
    // En HTML brut, consentement traceurs et mesures d'affichage ne sont pas mesurables.
    for (const id of ['cp.consentement-traceurs', 'ex.lisibilite', 'ex.premier-ecran']) {
      expect(c[id].state).toBe('non_verifiable');
      expect(c[id].recoverable).toBe(0);
      expect(outcome.topBrakes.map((b) => b.criterionId)).not.toContain(id);
    }
    const measured = outcome.criteria.filter((x) => x.state !== 'non_verifiable');
    const earned = measured.reduce((s, x) => s + x.earned, 0);
    const measuredMax = measured.reduce((s, x) => s + x.max, 0);
    expect(outcome.score).toBe(Math.round((100 * earned) / measuredMax));
    for (const brake of outcome.topBrakes) {
      expect(brake.criterionId).not.toBe('tr.conditions');
      expect(brake.criterionId).not.toBe('cp.consentement-traceurs');
      expect(brake.criterionId).not.toBe('ex.lisibilite');
    }
  });
});
