import { describe, expect, it } from 'vitest';
import { CRITERIA } from '@/lib/clairmark/grid-v3';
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
    expect(outcome.gridVersion).toBe('v3');
    expect(outcome.criteria).toHaveLength(CRITERIA.length);
    expect(outcome.subscores).toHaveLength(6);
    expect(outcome.topBrakes.length).toBeLessThanOrEqual(3);
    expect(outcome.subscores.reduce((s, p) => s + p.earned, 0)).toBe(outcome.score);
    // 4 pages maximum, accueil compris
    expect(outcome.pages.length).toBeLessThanOrEqual(8);
    expect(outcome.pages[0].role).toBe('accueil');
    expect(outcome.pages.map((p) => p.role)).toEqual(['accueil', 'tarifs', 'mentions-legales', 'confidentialite', 'cgv', 'clients', 'cas-clients', 'contact']);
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
    expect(byId['ed.identite-statut'].earned).toBe(6);
    expect(byId['ed.pays'].earned).toBe(3);
    expect(byId['ed.contact-reel'].earned).toBe(4);
    expect(byId['ed.mentions-legales'].earned).toBe(4);
    expect(byId['av.volume'].earned).toBe(5);
    expect(byId['av.nominatifs'].earned).toBe(6);
    expect(byId['av.preuves-riches'].earned).toBe(4);
    expect(byId['av.dates'].earned).toBe(3);
    expect(byId['av.source-tierce'].earned).toBe(5);
    expect(byId['qs.preuves-resultats'].earned).toBe(6);
    expect(byId['qs.note-moyenne'].earned).toBe(4);
    expect(byId['qs.etapes-service'].earned).toBe(5);
    expect(byId['cp.politique-confidentialite'].earned).toBe(3);
    expect(byId['sd.en-tetes-securite'].earned).toBe(6);
    expect(byId['sd.https-partout'].earned).toBe(4);
    expect(byId['lay.lisibilite-mobile'].state).toBe('non_verifiable');
    expect(byId['lay.preuve-premier-ecran'].state).toBe('non_verifiable');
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
    // Mentions légales trop courtes, sans identifiants nets : score partiel honnête.
    expect(byId['ed.mentions-legales'].earned).toBe(3);
    // Deux témoignages datés sur deux détectés.
    expect(byId['av.dates'].earned).toBe(2);
    // Aucune source tierce ni note moyenne.
    expect(byId['av.source-tierce'].earned).toBe(3);
    expect(byId['qs.note-moyenne'].earned).toBe(0);
    // En-têtes de sécurité réels lus sur le transport.
    expect(byId['sd.en-tetes-securite'].earned).toBe(6);
    // Mise en page non mesurée en HTML brut : 0 point, hors potentiel.
    expect(byId['lay.lisibilite-mobile'].state).toBe('non_verifiable');
    expect(byId['lay.preuve-premier-ecran'].state).toBe('non_verifiable');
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

describe('Grille v3 — neutralité internationale, avis embarqués et mesures réelles', () => {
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
    expect(outcome.gridVersion).toBe('v3');
    // Politique de confidentialité accessible (lien Privacy), identité de l'éditeur en anglais
    expect(c['cp.politique-confidentialite'].earned).toBeGreaterThanOrEqual(1);
    expect(c['ed.identite-statut'].earned).toBeGreaterThanOrEqual(4);
    expect(c['ed.mentions-legales'].earned).toBeGreaterThanOrEqual(2);
    expect(c['ed.mentions-legales'].note).toContain('peu détaillée');
    // Avis embarqué Trustpilot via iframe : source tierce identifiable
    expect(c['av.source-tierce'].earned).toBe(5);
    // En-têtes réels du transport factice
    expect(c['sd.en-tetes-securite'].earned).toBe(6);
    expect(c['sd.https-partout'].earned).toBe(4);
    // Aucune offre payante : remboursement non mesurable, 0 point, hors potentiel récupérable.
    expect(c['qs.remboursement-annulation'].state).toBe('non_verifiable');
    expect(c['qs.remboursement-annulation'].recoverable).toBe(0);
    // En HTML brut, consentement traceurs et mise en page ne sont pas mesurables.
    expect(c['cp.consentement-traceurs'].state).toBe('non_verifiable');
    expect(c['cp.consentement-traceurs'].recoverable).toBe(0);
    expect(c['lay.lisibilite-mobile'].state).toBe('non_verifiable');
    expect(c['lay.preuve-premier-ecran'].state).toBe('non_verifiable');
    const recoverable = outcome.criteria.reduce((s, x) => s + x.recoverable, 0);
    const nvMissing = outcome.criteria.reduce((s, x) => s + (x.state === 'non_verifiable' ? x.max : 0), 0);
    expect(recoverable).toBe(100 - outcome.score - nvMissing);
    for (const brake of outcome.topBrakes) {
      expect(brake.criterionId).not.toBe('qs.remboursement-annulation');
      expect(brake.criterionId).not.toBe('cp.consentement-traceurs');
      expect(brake.criterionId).not.toBe('lay.lisibilite-mobile');
    }
  });
});
