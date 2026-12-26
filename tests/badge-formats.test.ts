import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// Route autonome du badge intégré : mêmes données isolées que badge-embed.test.ts.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-badge-formats-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';
process.env.CLAIRMARK_BASE_URL = 'https://clairmark-beta.vercel.app';

const AUDIT_ID = 'aud_27a9850ebaea462783a0';
const STALE_AUDIT_ID = 'aud_stale_0000000000000001';
fs.writeFileSync(
  path.join(tmpDir, 'clairmark-db.json'),
  JSON.stringify({
    schemaVersion: 1,
    users: [],
    organizations: [],
    sites: [],
    audits: [
      {
        id: AUDIT_ID,
        siteId: 'site_embed',
        organizationId: null,
        url: 'https://mytemoign.com',
        domain: 'mytemoign.com',
        status: 'termine',
        gridVersion: '4.0',
        gridDate: '2026-12-24',
        createdAt: '2026-12-24T10:00:00.000Z',
        completedAt: '2026-12-24T10:05:00.000Z',
        score: 67,
        band: 'a-renforcer',
        subscores: [],
        topBrakes: [],
        pages: [],
      },
      {
        id: STALE_AUDIT_ID,
        siteId: 'site_embed',
        organizationId: null,
        url: 'https://mytemoign.com',
        domain: 'mytemoign.com',
        status: 'termine',
        gridVersion: '4.0',
        gridDate: '2025-01-01',
        createdAt: '2025-01-01T10:00:00.000Z',
        completedAt: '2025-01-01T10:05:00.000Z',
        score: 42,
        band: 'critique',
        subscores: [],
        topBrakes: [],
        pages: [],
      },
    ],
    findings: [],
    evidence: [],
    reports: [
      {
        id: 'rep_embed',
        auditId: AUDIT_ID,
        organizationId: null,
        publicSlug: AUDIT_ID,
        publishedAt: '2026-12-24T10:00:00.000Z',
        fullAccess: true,
        scoreAtPublication: 67,
      },
    ],
    badges: [],
    subscriptions: [],
    disputes: [],
    contactRequests: [],
    rateLimitEvents: [],
    checklistItems: [],
    adminLog: [],
  }),
);

import { GET } from '@/app/badge/[id]/embed/route';
import { badgeIframeSnippet } from '@/lib/clairmark/badge-embed';
import { BADGE_FORMATS, type BadgeFormatId } from '@/lib/clairmark/badge-formats';
import { WORDMARK_VIEWBOX } from '@/lib/clairmark/brand/logo-paths';

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function embed(search: string, id = AUDIT_ID) {
  return GET(new Request(`https://clairmark-beta.vercel.app/badge/${id}/embed${search}`), {
    params: Promise.resolve({ id }),
  });
}

const NEW_FORMATS: { id: Exclude<BadgeFormatId, 'banniere'>; width: number; height: number }[] = [
  { id: 'laurier-clair', width: 360, height: 360 },
  { id: 'laurier-medaillon', width: 360, height: 360 },
  { id: 'laurier-compact', width: 360, height: 360 },
  { id: 'carte-jauge', width: 360, height: 320 },
  { id: 'pastille-footer', width: 360, height: 72 },
  { id: 'horizontal-clair', width: 360, height: 150 },
  { id: 'horizontal-sombre', width: 360, height: 150 },
  { id: 'lauriers-en-ligne', width: 440, height: 150 },
  { id: 'lauriers-en-ligne-sombre', width: 440, height: 150 },
  { id: 'lauriers-verts', width: 440, height: 150 },
];

describe('Badges — nouveaux formats (?format=…)', () => {
  it('expose les 10 formats + la bannière dans les métadonnées', () => {
    expect(BADGE_FORMATS).toHaveLength(11);
    expect(BADGE_FORMATS[0]).toMatchObject({ id: 'banniere', width: 560, height: 64 });
    for (const f of NEW_FORMATS) {
      expect(BADGE_FORMATS.find((m) => m.id === f.id)).toMatchObject({ width: f.width, height: f.height });
    }
  });

  it('sans paramètre ou format inconnu : bannière actuelle inchangée', async () => {
    const plain = await (await embed('?theme=light&lang=en')).text();
    const unknown = await (await embed('?theme=light&lang=en&format=inconnu')).text();
    expect(plain).toBe(unknown);
    expect(plain).toContain('height:64px');
    expect(plain).toContain('Audited on 24.12.2026');
  });

  for (const f of NEW_FORMATS) {
    it(`format ${f.id} : dimensions exactes ${f.width}×${f.height}, données réelles et lien sécurisé`, async () => {
      const res = await embed(`?format=${f.id}&theme=light&lang=en`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');
      expect(res.headers.get('content-security-policy')).toBe('frame-ancestors *');
      expect(res.headers.get('cache-control')).toContain('public');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('set-cookie')).toBeNull();
      const html = await res.text();
      expect(html).toContain(`badge-format--${f.id}`);
      expect(html).toContain(`width:${f.width}px;height:${f.height}px`);
      expect(html).toContain('overflow:hidden');
      expect(html).toContain('67');
      expect(html).toContain('target="_blank"');
      expect(html).toContain('rel="noopener noreferrer"');
      expect(html).toContain('aria-label="clairmark');
      expect(html).toContain('https://clairmark-beta.vercel.app/rapport/' + AUDIT_ID);
      expect(html).toContain(`viewBox="${WORDMARK_VIEWBOX}"`);
      // Vrai mot-symbole : chemin vectoriel + trait corail, pas de texte « clairmark » stylé.
      expect(html).toContain('fill="#FF6B5A"');
      expect(html).not.toContain('>clairmark</div>');
      // Pas de double mise à l'échelle du logo.
      expect(html).not.toMatch(/<g[^>]*scale\(/);
      expect(html).not.toContain('<script');
    });
  }

  it('données réelles : domaine et date dans la carte jauge', async () => {
    const html = await (await embed('?format=carte-jauge&lang=en')).text();
    expect(html).toContain('mytemoign.com');
    expect(html).toContain('Audited on 24.12.2026');
    expect(html).toContain('conic-gradient(#FF6B5B 67%');
  });

  it('mention « à actualiser » sur un audit périmé', async () => {
    for (const f of NEW_FORMATS) {
      const html = await (await embed(`?format=${f.id}&lang=fr`, STALE_AUDIT_ID)).text();
      expect(html).toContain('à actualiser');
    }
  });

  it('thème sombre : variantes sombres pour horizontal et en ligne, sinon couleurs de référence', async () => {
    const hc = await (await embed('?format=horizontal-clair&theme=dark')).text();
    expect(hc).toContain('background:#0E1F1F');
    expect(hc).toContain('border:1px solid #3A3A24');
    const le = await (await embed('?format=lauriers-en-ligne&theme=dark')).text();
    expect(le).toContain('background:#0E1F1F');
    const lc = await (await embed('?format=laurier-clair&theme=dark')).text();
    expect(lc).toContain('background:#FFFFFF');
    const lv = await (await embed('?format=lauriers-verts&theme=dark')).text();
    expect(lv).toContain('background:#FFFFFF');
  });

  it('langues fr / en / he : traductions et RTL', async () => {
    const fr = await (await embed('?format=laurier-clair&lang=fr')).text();
    expect(fr).toContain('lang="fr"');
    expect(fr).toContain('dir="ltr"');
    expect(fr).toContain('SCORE CERTIFIÉ');
    const en = await (await embed('?format=laurier-clair&lang=en')).text();
    expect(en).toContain('CERTIFIED SCORE');
    const he = await (await embed('?format=laurier-clair&lang=he')).text();
    expect(he).toContain('lang="he"');
    expect(he).toContain('dir="rtl"');
    expect(he).toContain('ציון מאומת');
    const hePastille = await (await embed('?format=pastille-footer&lang=he')).text();
    expect(hePastille).toContain('נבדק ✓');
    expect(hePastille).toContain('dir="rtl"');
  });
});

describe('Snippet iframe — formats', () => {
  const base = {
    appUrl: 'https://clairmark-beta.vercel.app',
    auditId: AUDIT_ID,
    reportUrl: `https://clairmark-beta.vercel.app/rapport/${AUDIT_ID}`,
    domain: 'mytemoign.com',
    score: 67,
    date: '24.12.2026',
  };

  it('format par défaut : bannière 560×64 sans paramètre format', () => {
    const snippet = badgeIframeSnippet(base);
    expect(snippet).toContain(`src="https://clairmark-beta.vercel.app/badge/${AUDIT_ID}/embed?theme=light&lang=en"`);
    expect(snippet).toContain('width="560" height="64"');
    expect(snippet).not.toContain('format=');
  });

  it('chaque nouveau format a la bonne URL et les bonnes dimensions', () => {
    for (const f of NEW_FORMATS) {
      const snippet = badgeIframeSnippet(base, 'light', f.id);
      expect(snippet).toContain(`&format=${f.id}"`);
      expect(snippet).toContain(`width="${f.width}" height="${f.height}"`);
      expect(snippet).toContain(`height:${f.height}px`);
      expect(snippet).toContain('max-width:100%');
    }
  });

  it('l’espace client propose le choix du format avec aperçu réel et copie', () => {
    const widgets = fs.readFileSync(path.resolve('src/app/app/widgets/page.tsx'), 'utf8');
    expect(widgets).toContain('<BadgeFormatPicker');
    const site = fs.readFileSync(path.resolve('src/app/app/sites/[id]/page.tsx'), 'utf8');
    expect(site).toContain('badge={badgePicker}');
    const customizer = fs.readFileSync(path.resolve('src/components/WidgetCustomizer.tsx'), 'utf8');
    expect(customizer).toContain('<BadgeFormatPicker');
    const picker = fs.readFileSync(path.resolve('src/components/BadgeFormatPicker.tsx'), 'utf8');
    expect(picker).toContain('BadgeFormatPicker');
    expect(picker).toContain('<CopyCodeButton');
    expect(picker).toContain('badge-format-preview');
  });
});
