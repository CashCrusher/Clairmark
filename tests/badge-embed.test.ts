import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

// Route autonome du badge intégré : aucun Supabase, stockage JSON isolé.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-embed-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';
process.env.CLAIRMARK_BASE_URL = 'https://clairmark-beta.vercel.app';

const AUDIT_ID = 'aud_27a9850ebaea462783a0';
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
import { WORDMARK_VIEWBOX } from '@/lib/clairmark/brand/logo-paths';

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function embed(search: string, id = AUDIT_ID) {
  return GET(new Request(`https://clairmark-beta.vercel.app/badge/${id}/embed${search}`), {
    params: Promise.resolve({ id }),
  });
}

describe('Badge intégré — /badge/[id]/embed', () => {
  it('répond 200 sans session avec les en-têtes d’intégration', async () => {
    const res = await embed('?theme=light&lang=en');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.get('content-security-policy')).toBe('frame-ancestors *');
    expect(res.headers.get('x-frame-options')).toBeNull();
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    expect(res.headers.get('permissions-policy')).toContain('camera=()');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('cache-control')).toContain('public');
    expect(res.headers.get('cache-control')).toContain('max-age=60');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('affiche le score en anglais et ouvre le rapport dans un nouvel onglet', async () => {
    const html = await (await embed('?theme=light&lang=en')).text();
    expect(html).toContain('lang="en"');
    expect(html).toContain('dir="ltr"');
    expect(html).toContain('mytemoign.com');
    expect(html).toContain('67');
    expect(html).toContain('Audited on 24.12.2026');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('https://clairmark-beta.vercel.app/rapport/' + AUDIT_ID);
    expect(html).toContain('background:transparent');
    expect(html).toContain('height:64px');
    expect(html).not.toContain('http://localhost:3001');
  });

  it('dessine le logo du badge à sa taille réelle, sans double mise à l’échelle', async () => {
    const html = await (await embed('?theme=light&lang=en')).text();
    expect(html).toContain(`viewBox="${WORDMARK_VIEWBOX}"`);
    const svg = html.slice(html.indexOf('<span class="logo"'), html.indexOf('</span><span class="divider"'));
    expect(svg).not.toContain('scale(');
    expect(svg).toContain('width="87.44"');
  });

  it('sert le thème sombre, le français et l’hébreu RTL', async () => {
    const darkFr = await (await embed('?theme=dark&lang=fr')).text();
    expect(darkFr).toContain('badge--dark');
    expect(darkFr).toContain('lang="fr"');
    expect(darkFr).toContain('Audité le 24.12.2026');
    expect(darkFr).toContain('Calculer le vôtre');
    const he = await (await embed('?theme=light&lang=he')).text();
    expect(he).toContain('lang="he"');
    expect(he).toContain('dir="rtl"');
    expect(he).toContain('/he/rapport/' + AUDIT_ID);
  });

  it('répond 404 pour un audit inconnu', async () => {
    const res = await embed('?theme=light&lang=en', 'aud_inconnu');
    expect(res.status).toBe(404);
    expect(res.headers.get('content-security-policy')).toBe('frame-ancestors *');
  });
});

describe('Snippet iframe du badge', () => {
  it('génère le code iframe exact : URL embed, largeur 560, hauteur 64, allowtransparency', () => {
    const snippet = badgeIframeSnippet({
      appUrl: 'https://clairmark-beta.vercel.app',
      auditId: AUDIT_ID,
      reportUrl: `https://clairmark-beta.vercel.app/rapport/${AUDIT_ID}`,
      domain: 'mytemoign.com',
      score: 67,
      date: '24.12.2026',
    });
    expect(snippet).toBe(
      `<iframe src="https://clairmark-beta.vercel.app/badge/${AUDIT_ID}/embed?theme=light&lang=en" title="Clairmark Badge — mytemoign.com: 67/100, audited on 24.12.2026" width="560" height="64" loading="lazy" scrolling="no" style="border:0;max-width:100%;height:64px;background:transparent;overflow:hidden" allowtransparency="true"></iframe>`,
    );
    expect(snippet).toContain('height="64"');
    expect(snippet).toContain('allowtransparency="true"');
  });

  it('adapte la langue et le thème', () => {
    const dark = badgeIframeSnippet(
      {
        appUrl: 'https://clairmark-beta.vercel.app',
        auditId: AUDIT_ID,
        reportUrl: 'https://clairmark-beta.vercel.app/rapport/x',
        domain: 'mytemoign.com',
        score: 67,
        date: '24.12.2026',
        lang: 'fr',
      },
      'dark',
    );
    expect(dark).toContain('/badge/' + AUDIT_ID + '/embed?theme=dark&lang=fr');
    expect(dark).toContain('title="Badge Clairmark — mytemoign.com : 67/100, audité le 24.12.2026"');
  });
});
