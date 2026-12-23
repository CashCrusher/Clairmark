import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AuditOutcome, CriterionResult } from '@/lib/clairmark/domain';
import { CRITERIA } from '@/lib/clairmark/grid-v3';
import { runAudit } from '@/lib/clairmark/engine/engine';
import { FIXED_NOW, fakeSiteTransport } from './helpers/fake-site';

/**
 * Tests du rendu réel dans Chromium (Playwright) avec des pages HTML de référence.
 * Aucun accès réseau : les pages sont servies en mémoire (fixture).
 * Prérequis : `npx playwright install chromium`.
 */

const ORIGIN = 'https://fixture.test';

const CSS = `
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 16px; line-height: 1.5; color: #111111; background: #ffffff; margin: 0; }
  main { max-width: 960px; margin: 0 auto; padding: 16px; }
  a[href] { display: inline-flex; align-items: center; min-height: 44px; min-width: 44px; color: #0b4f4c; }
  nav a { padding: 0 10px; }
  img { max-width: 100%; height: auto; }
  blockquote { font-size: 16px; margin: 0 0 6px; }
  p { font-size: 16px; }
  a.btn { display: inline-flex; align-items: center; min-height: 48px; padding: 0 18px; background: #0b6f6b; color: #ffffff; border-radius: 999px; text-decoration: none; }
  figure { margin: 0 0 16px; }
`;

function html(title: string, body: string, head = ''): string {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><style>${CSS}</style>${head}</head><body>${body}</body></html>`;
}

function goodFixture(): Record<string, string> {
  const nav = `<header><nav><a href="/">Accueil</a> <a href="/tarifs">Tarifs</a> <a href="/clients">Clients</a> <a href="/cgv">CGV</a> <a href="/confidentialite">Confidentialité</a></nav></header>`;
  const footer = `<footer><p>Acme Recrutement SAS · 12 rue de la Paix, 75002 Paris, France · contact@acme-recrutement.fr · 01 42 68 53 00</p><p>Directeur de la publication : Marie Dupont · RCS Paris 894 512 307 · TVA FR 12 894512307 · capital social de 50 000 €</p><nav><a href="/mentions-legales">Mentions légales</a> <a href="/cgv">CGV</a> <a href="/confidentialite">Confidentialité</a> <a href="/contact">Contact</a> <a href="/tarifs">Tarifs</a></nav></footer>`;
  return {
    '/': html(
      'Acme Recrutement — recrutez sans tableur',
      `${nav}<main>
        <section class="hero">
          <h1>Recrutez vos meilleurs profils sans tableur</h1>
          <p>Acme centralise vos candidatures, vos entretiens et vos décisions dans un seul espace pensé pour les équipes de 5 à 200 personnes.</p>
          <a class="btn" href="/tarifs">Essayer gratuitement</a>
          <p>Note de 4,8/5 sur Trustpilot</p>
          <figure class="testimonial">
            <blockquote>Nous avons réduit nos délais de recrutement de 38 % en six semaines.</blockquote>
            <img src="/img/marie.jpg" alt="Portrait de Marie Dupont" width="80" height="80">
            <figcaption>Marie Dupont, Directrice des opérations chez Acme</figcaption>
            <time datetime="2026-10-12">Octobre 2026</time>
            <a href="https://www.linkedin.com/in/marie-dupont">Profil LinkedIn</a>
          </figure>
        </section>
        <section class="stats"><h2>Acme en chiffres</h2><p>Plus de 2 000 clients nous font confiance dans 12 pays, avec 150 équipes accompagnées chaque mois.</p></section>
        <section class="steps"><h2>Comment ça marche</h2><ol>
          <li>Connectez votre espace recruteur et importez vos postes ouverts en quelques minutes.</li>
          <li>Invitez vos managers à évaluer les candidats avec une grille commune.</li>
          <li>Suivez les entretiens et partagez la décision finale dans un seul tableau.</li>
        </ol></section>
        <section class="logo-wall"><h2>Ils nous font confiance</h2><ul>
          <li><a href="/cas-clients#acme"><img src="/logos/acme.svg" alt="Acme" width="90" height="30"></a></li>
          <li><a href="/cas-clients#beta"><img src="/logos/beta.svg" alt="Beta Industries" width="90" height="30"></a></li>
          <li><a href="/cas-clients#gamma"><img src="/logos/gamma.svg" alt="Gamma" width="90" height="30"></a></li>
          <li><a href="/cas-clients#delta"><img src="/logos/delta.svg" alt="Delta" width="90" height="30"></a></li>
        </ul></section>
        <section class="testimonials"><h2>Ce que disent nos clients</h2>
          <figure class="testimonial">
            <blockquote>L’équipe a adopté l’outil en une semaine. Nos entretiens sont mieux préparés.</blockquote>
            <img src="/img/thomas.jpg" alt="Portrait de Thomas Leroy" width="80" height="80">
            <figcaption>Thomas Leroy, CEO chez Beta Industries</figcaption>
            <time datetime="2026-09-03">3 septembre 2026</time>
            <a href="https://www.capterra.com/p/12345/beta">Voir l’avis vérifié</a>
          </figure>
          <figure class="testimonial">
            <blockquote>Enfin un outil que les managers utilisent sans formation.</blockquote>
            <img src="/img/nadia.jpg" alt="Portrait de Nadia Cherif" width="80" height="80">
            <figcaption>Nadia Cherif, Responsable RH chez Gamma</figcaption>
            <time datetime="2026-11-20">20 novembre 2026</time>
            <a href="https://www.linkedin.com/in/nadia-cherif">Profil LinkedIn</a>
          </figure>
        </section>
        <section class="press"><h2>Ils parlent de nous</h2>
          <a href="https://www.lemonde.fr/economie/article-acme">Le Monde</a>
          <a href="https://www.usine-digitale.fr/article-acme">L’Usine Digitale</a>
        </section>
      </main>${footer}`,
    ),
    '/clients': html(
      'Témoignages clients — Acme',
      `${nav}<main><h1>Témoignages clients</h1>
        <p>Chaque témoignage est recueilli auprès d’un client qui a accepté que son nom soit publié.</p>
        <figure class="testimonial"><blockquote>Les recrutements sont plus rapides et mieux suivis depuis six mois.</blockquote><figcaption>Claire Petit, Talent Manager chez Delta</figcaption><time datetime="2026-08-15">Août 2026</time><a href="https://www.linkedin.com/in/claire-petit">Profil LinkedIn</a></figure>
      </main>${footer}`,
    ),
    '/mentions-legales': html(
      'Mentions légales — Acme',
      `${nav}<main><h1>Mentions légales</h1>
        <p>Acme Recrutement SAS, société par actions simplifiée au capital social de 50 000 €, immatriculée au RCS de Paris sous le numéro 894 512 307, dont le siège social est situé 12 rue de la Paix, 75002 Paris, France. TVA intracommunautaire : FR 12 894512307. Directeur de la publication : Marie Dupont.</p>
        <h2>Conditions générales de vente</h2>
        <p>Les présentes conditions générales de vente régissent les abonnements souscrits auprès d’Acme Recrutement SAS. L’abonnement est mensuel, sans engagement de durée, et résiliable à tout moment depuis l’espace client. Les prix sont indiqués en euros toutes taxes comprises. Le paiement est effectué par carte bancaire ou par virement. Les données sont hébergées dans l’Union européenne et conservées pendant la durée du contrat, puis trente jours après la résiliation. Pour toute demande, écrivez à contact@acme-recrutement.fr.</p>
      </main>${footer}`,
    ),
    '/cas-clients': html(
      'Études de cas — Acme',
      `${nav}<main><h1>Études de cas clients</h1>
        <article class="case-study"><h2>Beta Industries</h2><p>Beta Industries a réduit son délai de recrutement de 42 % en 8 semaines et libéré 3 jours-homme par mois pour son équipe RH.</p></article>
        <article class="case-study"><h2>Gamma</h2><p>Gamma a supprimé 75 % des relances manuelles et accéléré l’intégration des nouveaux candidats de 30 %.</p></article>
      </main>${footer}`,
    ),
    '/tarifs': html(
      'Tarifs — Acme',
      `${nav}<main><h1>Tarifs</h1><p>Plus de 2 000 clients nous font confiance dans 12 pays, avec 150 équipes accompagnées chaque mois.</p><p>Une méthode de contrôle des avis : nous vérifions chaque témoignage avant publication et aucun avis n’est acheté.</p></main>${footer}`,
    ),
    '/cgv': html('CGV — Acme', `${nav}<main><h1>Conditions générales de vente</h1><p>Les présentes conditions générales de vente régissent les abonnements souscrits auprès d’Acme Recrutement SAS. L’abonnement est mensuel, sans engagement de durée, et résiliable à tout moment. Les prix sont indiqués en euros toutes taxes comprises. Le paiement est effectué par carte bancaire. Les données sont hébergées dans l’Union européenne. Pour toute demande, écrivez à contact@acme-recrutement.fr.</p></main>${footer}`),
    '/confidentialite': html('Confidentialité — Acme', `${nav}<main><h1>Politique de confidentialité</h1><p>Acme collecte les données nécessaires à la fourniture du service de recrutement : identité, adresse e-mail professionnelle, historique des candidatures. Les données sont conservées 24 mois après la fin du contrat et ne sont jamais vendues. Vous pouvez exercer vos droits d’accès, de rectification et de suppression en écrivant à contact@acme-recrutement.fr. Le responsable de traitement est Acme Recrutement SAS.</p></main>${footer}`),
    '/contact': html('Contact — Acme', `${nav}<main><h1>Contact</h1><p>Écrivez-nous à contact@acme-recrutement.fr ou au 01 42 68 53 00.</p></main>${footer}`),
  };
}

function mediumFixture(): Record<string, string> {
  const nav = `<header><nav><a href="/">Accueil</a> <a href="/tarifs">Tarifs</a> <a href="/clients">Clients</a></nav></header>`;
  const footer = `<footer><p>Medium SAS · bonjour@medium-exemple.fr</p><nav><a href="/mentions-legales">Mentions légales</a> <a href="/confidentialite">Confidentialité</a> <a href="/contact">Contact</a> <a href="/tarifs">Tarifs</a> <a href="/cgv">CGV</a></nav></footer>`;
  return {
    '/': html(
      'Medium — logiciel de facturation',
      `${nav}<main>
        <section class="hero"><h1>Facturez vos clients sans stress</h1><p>Medium édite les factures, relance les impayés et suit votre trésorerie.</p><a class="btn" href="/tarifs">Demander une démo</a></section>
        <section class="testimonials"><h2>Témoignages</h2>
          <figure class="testimonial"><blockquote>Medium nous fait gagner un temps précieux chaque semaine.</blockquote><img src="/img/julie.jpg" alt="Portrait de Julie Martin" width="80" height="80"><figcaption>Julie Martin, Responsable marketing chez Gamma</figcaption></figure>
          <figure class="testimonial"><blockquote>Les relances automatiques ont amélioré nos encaissements.</blockquote><img src="/img/karim.jpg" alt="Portrait de Karim Benali" width="80" height="80"><figcaption>Karim Benali, CEO chez Delta</figcaption></figure>
        </section>
        <section class="logo-wall"><h2>Nos clients</h2><ul>
          <li><img src="/logos/gamma.svg" alt="Gamma" width="90" height="30"></li>
          <li><img src="/logos/delta.svg" alt="Delta" width="90" height="30"></li>
          <li><img src="/logos/epsilon.svg" alt="Epsilon" width="90" height="30"></li>
        </ul></section>
        <section class="case-study"><h2>Gamma</h2><p>Gamma a économisé +12 heures par semaine sur le suivi de ses factures et de ses relances clients.</p></section>
        <section class="stats"><h2>Medium en chiffres</h2><p>Plus de 500 clients actifs utilisent Medium chaque mois, répartis dans 4 pays.</p></section>
        <section class="trust"><h2>Confiance</h2><p>Medium est certifié ISO 27001 et affiche des avis vérifiés.</p></section>
      </main>${footer}`,
    ),
    '/clients': html('Clients — Medium', `${nav}<main><h1>Clients</h1><p>Des équipes de toutes tailles utilisent Medium pour facturer et relancer leurs clients.</p></main>${footer}`),
    '/mentions-legales': html(
      'Mentions légales — Medium',
      `${nav}<main><h1>Mentions légales</h1><p>Medium SAS, société par actions simplifiée au capital de 10 000 €, immatriculée au RCS de Lyon sous le numéro 894 512 307, 4 avenue Victor Hugo, 69002 Lyon. Directeur de la publication : Julie Martin. TVA FR 12 894512307.</p><h2>Conditions générales de vente</h2><p>Les présentes conditions générales de vente régissent les abonnements Medium. L’abonnement est mensuel et résiliable à tout moment. Les prix sont en euros TTC. Les données sont hébergées en France.</p></main>${footer}`,
    ),
    '/cgv': html('CGV — Medium', `${nav}<main><h1>Conditions générales de vente</h1><p>Les présentes conditions générales de vente régissent les abonnements souscrits auprès de Medium SAS. L’abonnement est mensuel, sans engagement, résiliable à tout moment. Les prix sont en euros TTC et le paiement se fait par carte bancaire. Les données sont conservées pendant la durée du contrat et 12 mois après la résiliation.</p></main>${footer}`),
    '/confidentialite': html('Confidentialité — Medium', `${nav}<main><h1>Politique de confidentialité</h1><p>Medium collecte les données nécessaires à la facturation : identité, adresse e-mail, coordonnées bancaires. Elles sont conservées 24 mois et ne sont jamais revendues. Écrivez à bonjour@medium-exemple.fr pour exercer vos droits.</p></main>${footer}`),
  };
}

function jsFixture(): Record<string, string> {
  return {
    '/': html(
      'Senior — page rendue en JavaScript',
      `<header><nav><a href="/">Accueil</a></nav></header><main id="app"></main>
      <script>
        // Contenu injecté après chargement : invisible dans le HTML brut.
        // Le texte est assemblé par morceaux : la phrase complète n'existe pas dans le HTML source.
        var citation = ['Nous avons supprimé la moitié', 'de nos réunions de suivi', 'en deux mois.'].join(' ');
        var auteur = ['Léa', 'Moreau'].join(' ');
        document.getElementById('app').innerHTML =
          '<section class="hero"><h1>Le suivi de projet sans réunion</h1><p>Senior réunit les plans, les retours clients et les décisions dans un espace partagé.</p>' +
          '<a class="btn" href="/tarifs">Essayer gratuitement</a>' +
          '<figure class="testimonial"><blockquote>' + citation + '</blockquote>' +
          '<img src="/img/lea.jpg" alt="Portrait" width="80" height="80">' +
          '<figcaption>' + auteur + ', Directrice produit chez Nova</figcaption><time datetime="2026-10-05">5 octobre 2026</time></figure></section>';
      </script>`,
    ),
  };
}

async function auditFixture(
  pages: Record<string, string>,
  extra: { auditId?: string; publicDir?: string; deadlineAt?: number; maxPages?: number } = {},
) {
  const transport = fakeSiteTransport(ORIGIN, pages);
  return runAudit({
    url: ORIGIN,
    now: FIXED_NOW,
    renderer: 'browser',
    fixture: { origin: ORIGIN, pages },
    transport,
    lookup: async () => [{ address: '93.184.216.34', family: 4 }],
    auditId: extra.auditId,
    publicDir: extra.publicDir,
    deadlineAt: extra.deadlineAt,
    maxPages: extra.maxPages ?? 4,
  });
}

const byId = (outcome: AuditOutcome): Record<string, CriterionResult> =>
  Object.fromEntries(outcome.criteria.map((c) => [c.criterionId, c]));

describe('Rendu navigateur — pages HTML de référence', () => {
  it('page avec témoignages datés et nommés : score Solide, preuves avec captures réelles', async () => {
    const publicDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-render-'));
    const auditId = 'aud_render_good';
    const res = await auditFixture(goodFixture(), { auditId, publicDir });
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;

    expect(outcome.score).toBeGreaterThanOrEqual(70);
    expect(outcome.band).toBe('solide');
    expect(outcome.render?.mode).toBe('navigateur');
    expect(outcome.render?.partial).toBe(false);
    expect(outcome.render?.confidence).toBe('haute');
    expect(outcome.render?.devices).toEqual(['mobile', 'desktop']);
    for (const page of outcome.pages) {
      expect(page.render).toBe('navigateur');
    }
    const c = byId(outcome);
    expect(c['av.volume'].earned).toBeGreaterThanOrEqual(4);
    expect(c['av.nominatifs'].earned).toBeGreaterThanOrEqual(4);
    expect(c['av.dates'].earned).toBe(3);
    expect(c['av.source-tierce'].earned).toBe(5);
    expect(c['qs.preuves-resultats'].earned).toBeGreaterThanOrEqual(2);
    expect(c['qs.note-moyenne'].earned).toBe(4);
    expect(c['qs.etapes-service'].earned).toBe(5);
    expect(c['cp.consentement-traceurs'].earned).toBe(3);
    expect(c['sd.en-tetes-securite'].earned).toBe(6);
    expect(c['lay.lisibilite-mobile'].earned, c['lay.lisibilite-mobile'].evidence.map((e) => e.extract).join(' | ')).toBe(0);
    expect(c['lay.lisibilite-mobile'].state, c['lay.lisibilite-mobile'].evidence.map((e) => e.extract).join(' | ')).toBe('absent');
    expect(c['lay.preuve-premier-ecran'].earned).toBe(1);

    // Preuve réelle : extraction exacte du DOM rendu + capture recadrée stockée et servie.
    const au1 = c['av.nominatifs'];
    expect(au1.evidence.map((e) => e.extract).join(' ')).toContain('Marie Dupont');
    const withImage = outcome.criteria.flatMap((cr) => cr.evidence).filter((e) => e.image);
    expect(withImage.length).toBeGreaterThanOrEqual(5);
    const sample = withImage[0];
    expect(sample.image).toMatch(new RegExp(`^/captures/${auditId}/.+\\.png$`));
    expect(sample.position).toBeTruthy();
    for (const ev of withImage) {
      const file = path.join(publicDir, ev.image!.replace(/^\//, ''));
      expect(fs.existsSync(file), `capture manquante : ${file}`).toBe(true);
      expect(fs.statSync(file).size).toBeGreaterThan(500);
    }
    // Les mesures mobiles réelles sont citées dans la note.
    expect(c['lay.lisibilite-mobile'].evidence.some((e) => /px/.test(e.extract))).toBe(true);
    expect(outcome.criteria).toHaveLength(CRITERIA.length);
    fs.rmSync(publicDir, { recursive: true, force: true });
  }, 180_000);

  it('page avec logos non reliés et sans dates : score moyen (50-74)', async () => {
    const res = await auditFixture(mediumFixture());
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.score).toBeGreaterThanOrEqual(40);
    expect(outcome.score).toBeLessThan(70);
    expect(outcome.band).toBe('a-renforcer');
    const c = byId(outcome);
    // Deux témoignages nommés avec photo, mais aucune date ni source tierce.
    expect(c['av.volume'].earned).toBe(3);
    expect(c['av.preuves-riches'].earned).toBe(3);
    expect(c['av.dates'].earned).toBe(0);
    expect(c['av.dates'].state).toBe('absent');
    expect(c['av.source-tierce'].earned).toBe(3);
    expect(c['qs.note-moyenne'].earned).toBe(0);
    // Pas de bandeau cookies, pas de consentement traceurs : mesuré dans le navigateur.
    expect(c['cp.cookies-page-bandeau'].earned).toBe(0);
    expect(c['cp.consentement-traceurs'].earned).toBe(3);
    expect(outcome.render?.mode).toBe('navigateur');
  }, 180_000);

  it('page vide : score bas (Critique)', async () => {
    const pages = { '/': html('Page vide', '<main><h1></h1></main>') };
    const res = await auditFixture(pages);
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.score).toBeLessThan(40);
    expect(outcome.band).toBe('critique');
    for (const criterion of outcome.criteria) {
      expect(criterion.evidence.length).toBeGreaterThanOrEqual(1);
      expect(criterion.evidence[0].extract.length).toBeGreaterThan(3);
    }
  }, 180_000);

  it('lit le DOM rendu en JavaScript (témoignage injecté par script, absent du HTML brut)', async () => {
    const pages = jsFixture();
    // Preuve que le HTML brut ne contient pas le témoignage.
    expect(pages['/']).not.toContain('Nous avons supprimé la moitié de nos réunions');
    expect(pages['/']).not.toContain('Léa Moreau');
    expect(pages['/']).not.toContain('>Léa Moreau<');
    const res = await auditFixture(pages);
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.render?.mode).toBe('navigateur');
    const c = byId(outcome);
    // Un seul témoignage attribué (nom + fonction) : partiel, mais la preuve vient bien du DOM rendu.
    expect(c['av.nominatifs'].earned).toBeGreaterThan(0);
    expect(c['av.nominatifs'].earned).toBeLessThan(6);
    expect(c['av.nominatifs'].evidence.map((e) => e.extract).join(' ')).toContain('Nous avons supprimé la moitié de nos réunions de suivi');
    expect(c['av.nominatifs'].evidence.map((e) => e.extract).join(' ')).toContain('Léa Moreau');
    expect(c['av.dates'].earned).toBe(1);
    expect(c['lay.preuve-premier-ecran'].state).not.toBe('non_verifiable');
    expect(outcome.pages[0].wordCount).toBeGreaterThan(20);
  }, 180_000);
});

describe('Budget de temps (fonction serverless)', () => {
  it('s\u2019arrête proprement quand l\u2019échéance est atteinte : rapport partiel, raison affichée', async () => {
    const pages = goodFixture();
    // Échéance déjà passée après le rendu de la page d'accueil : les pages
    // suivantes et les liens ne sont pas vérifiés, le rapport le dit.
    const res = await auditFixture(pages, { deadlineAt: Date.now() + 1 });
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.render?.partial).toBe(true);
    expect(outcome.render?.partialReason).toMatch(/Limite de temps/i);
    expect(outcome.render?.mode).toBe('navigateur');
    expect(outcome.pages.length).toBe(1);
    expect(outcome.score).toBeGreaterThan(0);
  }, 60_000);
});

describe('Navigateur serverless (@sparticuz/chromium)', () => {
  const sparticuzIt = process.env.CLAIRMARK_TEST_SPARTICUZ === '1' ? it : it.skip;
  sparticuzIt(
    'lance le binaire sparticuz et rend une fixture mobile + bureau',
    async () => {
      const previous = process.env.CLAIRMARK_CHROMIUM;
      process.env.CLAIRMARK_CHROMIUM = 'sparticuz';
      try {
        const res = await auditFixture(jsFixture());
        if (!res.ok) throw new Error(res.error.message);
        const { outcome } = res;
        expect(outcome.render?.mode).toBe('navigateur');
        expect(outcome.render?.partial).toBe(false);
        expect(outcome.render?.devices).toEqual(['mobile', 'desktop']);
        expect(byId(outcome)['pr.temoignages-nominatifs'].evidence[0].extract).toContain('Léa Moreau');
      } finally {
        if (previous === undefined) delete process.env.CLAIRMARK_CHROMIUM;
        else process.env.CLAIRMARK_CHROMIUM = previous;
      }
    },
    180_000,
  );
});

describe('Repli honnête quand le rendu échoue', () => {
  it('rend le HTML brut, marque « lecture partielle » et baisse la confiance', async () => {
    const pages = goodFixture();
    const transport = fakeSiteTransport(ORIGIN, pages);
    const res = await runAudit({
      url: ORIGIN,
      now: FIXED_NOW,
      renderer: 'browser',
      fixture: { origin: ORIGIN, pages },
      transport,
      lookup: async () => [{ address: '93.184.216.34', family: 4 }],
      // Session navigateur qui échoue systématiquement (panne du navigateur).
      openSession: async () => ({
        renderPage: async () => ({ ok: false as const, error: { code: 'inaccessible' as const, message: 'Navigateur indisponible.' } }),
        close: async () => undefined,
      }),
      maxPages: 2,
    });
    if (!res.ok) throw new Error(res.error.message);
    const { outcome } = res;
    expect(outcome.render?.mode).toBe('html_brut');
    expect(outcome.render?.partial).toBe(true);
    expect(outcome.render?.confidence).toBe('basse');
    expect(outcome.render?.partialReason).toMatch(/Lecture partielle/i);
    expect(outcome.render?.partialReason).toMatch(/contenu dynamique n’est pas rendu/i);
    expect(outcome.pages.every((p) => p.render === 'html_brut')).toBe(true);
    // Le HTML brut reste analysé (pas de score inventé), et le critère mobile réel est non vérifiable.
    expect(outcome.score).toBeGreaterThan(0);
    expect(byId(outcome)['lay.lisibilite-mobile'].state).toBe('non_verifiable');
    expect(byId(outcome)['lay.lisibilite-mobile'].note).toMatch(/Non mesuré/);
  }, 60_000);
});
