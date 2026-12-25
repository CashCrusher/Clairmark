import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-widget-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';

import { addSiteForOrg, createAccount, getWidgetKeyForSite, getWidgetPayload, startSiteAudit } from '@/lib/clairmark/storage/account-repo';
import { updateDb } from '@/lib/clairmark/storage/json-store';

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Widget — gradation gratuit / payant', () => {
  it('compte gratuit : pas de clé auto-actualisée, widget statique fourni par la page privée', async () => {
    const account = await createAccount({ id: '00000000-0000-4000-8000-000000000101', name: 'Free', email: 'free-widget@example.fr' });
    expect(account.ok).toBe(true);
    if (!account.ok) return;
    const site = await addSiteForOrg({ orgId: account.account.organization.id, rawUrl: 'https://free-widget.example.fr' });
    expect(site.ok).toBe(true);
    if (!site.ok) return;
    expect(site.site.widgetKey ?? null).toBeNull();
    expect(await getWidgetKeyForSite(account.account.organization.id, site.site.id)).toBeNull();
    expect(await getWidgetPayload('st_inconnu', 'https://clairmark.test')).toBeNull();
    const page = fs.readFileSync(path.resolve('src/app/app/sites/[id]/page.tsx'), 'utf8');
    expect(page).toContain('data-testid="widget-code-static"');
    expect(page).toContain('Widget statique : le score affiché reste celui de cet audit');
    const auditPage = fs.readFileSync(path.resolve('src/app/audit/[id]/page.tsx'), 'utf8');
    expect(auditPage).toContain('data-testid="widget-locked"');
  });

  it('compte Pro : clé conservée et widget auto-actualisé sur le dernier audit', async () => {
    const account = await createAccount({ id: '00000000-0000-4000-8000-000000000102', name: 'Pro', email: 'pro-widget@example.fr' });
    expect(account.ok).toBe(true);
    if (!account.ok) return;
    const orgId = account.account.organization.id;
    const site = await addSiteForOrg({ orgId, rawUrl: 'https://pro-widget.example.fr' });
    expect(site.ok).toBe(true);
    if (!site.ok) return;
    await updateDb((db) => {
      db.organizations.find((o) => o.id === orgId)!.plan = 'pro';
    });
    const key1 = await getWidgetKeyForSite(orgId, site.site.id);
    expect(key1).toMatch(/^st_/);
    // La clé existante d'un compte payant n'est pas remplacée.
    expect(await getWidgetKeyForSite(orgId, site.site.id)).toBe(key1);
    await updateDb((db) => {
      db.organizations.find((o) => o.id === orgId)!.plan = 'agence';
    });
    expect(await getWidgetKeyForSite(orgId, site.site.id)).toBe(key1);

    const started = await startSiteAudit({ orgId, siteId: site.site.id });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    await updateDb((db) => {
      const audit = db.audits.find((a) => a.id === started.audit.id)!;
      audit.status = 'termine';
      audit.score = 61;
      audit.band = 'a-renforcer';
      audit.completedAt = '2026-12-24T10:00:00.000Z';
    });
    const payload = await getWidgetPayload(key1!, 'https://clairmark.test', 'en');
    expect(payload?.score).toBe(61);
    expect(payload?.verdict).toBe('Needs work');
    expect(payload?.labels.loading).toBe('Loading…');
    expect(payload?.reportUrl).toMatch(/\/(audit|rapport)\//);
    const page = fs.readFileSync(path.resolve('src/app/app/sites/[id]/page.tsx'), 'utf8');
    expect(page).toContain('data-testid="widget-code-auto"');
    expect(page).toContain('data-widget-mode={widgetMode}');
  });
});

describe('Widget public — en-têtes, cache, clé inconnue, réponse vide', () => {
  it('GET /api/widget/site/[key] : CORS, cache public, ETag, 304 et 404', async () => {
    const { NextRequest } = await import('next/server');
    const route = await import('@/app/api/widget/site/[key]/route');
    const account = await createAccount({ id: '00000000-0000-4000-8000-000000000103', name: 'Api', email: 'api-widget@example.fr' });
    expect(account.ok).toBe(true);
    if (!account.ok) return;
    const orgId = account.account.organization.id;
    const site = await addSiteForOrg({ orgId, rawUrl: 'https://api-widget.example.fr' });
    expect(site.ok).toBe(true);
    if (!site.ok) return;
    await updateDb((db) => {
      db.organizations.find((o) => o.id === orgId)!.plan = 'pro';
    });
    const key = await getWidgetKeyForSite(orgId, site.site.id);
    expect(key).toMatch(/^st_/);

    // Site payant sans audit terminé : réponse vide → 404 propre, sans erreur.
    const emptyRes = await route.GET(
      new NextRequest(`https://clairmark.test/api/widget/site/${key}?lang=fr`),
      { params: Promise.resolve({ key: key! }) },
    );
    expect(emptyRes.status).toBe(404);
    expect(emptyRes.headers.get('access-control-allow-origin')).toBe('*');
    expect(emptyRes.headers.get('cache-control')).toContain('max-age=30');
    expect(await emptyRes.json()).toEqual({ error: 'Widget introuvable.' });

    // Clé invalide : 404 immédiat.
    const badRes = await route.GET(
      new NextRequest('https://clairmark.test/api/widget/site/autre'),
      { params: Promise.resolve({ key: 'autre' }) },
    );
    expect(badRes.status).toBe(404);
    expect(badRes.headers.get('access-control-allow-origin')).toBe('*');

    // Clé inconnue mais bien formée.
    const unknownRes = await route.GET(
      new NextRequest('https://clairmark.test/api/widget/site/st_inconnu123456'),
      { params: Promise.resolve({ key: 'st_inconnu123456' }) },
    );
    expect(unknownRes.status).toBe(404);

    // Audit terminé : 200 avec cache agressif et frais + ETag.
    const started = await startSiteAudit({ orgId, siteId: site.site.id });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    await updateDb((db) => {
      const audit = db.audits.find((a) => a.id === started.audit.id)!;
      audit.status = 'termine';
      audit.score = 74;
      audit.band = 'solide';
      audit.completedAt = '2026-12-20T10:00:00.000Z';
    });
    const res = await route.GET(
      new NextRequest(`https://clairmark.test/api/widget/site/${key}?lang=fr`),
      { params: Promise.resolve({ key: key! }) },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('access-control-expose-headers')).toBe('ETag');
    const cache = res.headers.get('cache-control') || '';
    expect(cache).toContain('public');
    expect(cache).toContain('max-age=60');
    expect(cache).toContain('s-maxage=300');
    expect(cache).toContain('stale-while-revalidate=86400');
    const etag = res.headers.get('etag');
    expect(etag).toBeTruthy();
    const json = await res.json();
    expect(json.score).toBe(74);
    expect(json.reportUrl).toMatch(/^https?:\/\/.+\/(fr\/)?(rapport|audit)\//);

    // 304 sur ETag identique (forme forte, faible ou liste).
    for (const header of [etag!, `W/${etag!}`, `"autre", ${etag!}`]) {
      const notModified = await route.GET(
        new NextRequest(`https://clairmark.test/api/widget/site/${key}?lang=fr`, { headers: { 'If-None-Match': header } }),
        { params: Promise.resolve({ key: key! }) },
      );
      expect(notModified.status).toBe(304);
      expect(notModified.headers.get('etag')).toBe(etag);
      expect(notModified.headers.get('cache-control')).toContain('stale-while-revalidate=86400');
      expect(notModified.headers.get('access-control-allow-origin')).toBe('*');
    }
    const wrongEtag = await route.GET(
      new NextRequest(`https://clairmark.test/api/widget/site/${key}?lang=fr`, { headers: { 'If-None-Match': '"autre"' } }),
      { params: Promise.resolve({ key: key! }) },
    );
    expect(wrongEtag.status).toBe(200);

    // OPTIONS preflight.
    const opt = await route.OPTIONS();
    expect(opt.status).toBe(204);
    expect(opt.headers.get('access-control-allow-origin')).toBe('*');
    expect(opt.headers.get('access-control-allow-headers')).toContain('If-None-Match');
  });

  it('snippet unique du widget, liens et attributs de sécurité', async () => {
    const { widgetSnippet } = await import('@/lib/clairmark/widget-embed');
    const { badgeIframeSnippet, badgeImgSnippet } = await import('@/lib/clairmark/badge-embed');
    const snippet = widgetSnippet({
      appUrl: 'https://clairmark.test/',
      widgetKey: 'st_abc123',
      locale: 'fr',
      config: { theme: 'dark', format: 'full', style: 'pill', color: '#123456', background: 'transparent', transparent: true },
    });
    expect(snippet).toContain('<link rel="preconnect" href="https://clairmark.test">');
    expect(snippet).toContain('src="https://clairmark.test/widget.js"');
    expect(snippet).toContain('data-site="st_abc123"');
    expect(snippet).toContain('data-lang="fr"');
    expect(snippet).toContain('data-theme="dark"');
    expect(snippet).toContain('data-format="full"');
    expect(snippet).toContain('data-style="pill"');
    expect(snippet).toContain('data-color="#123456"');
    expect(snippet).toContain('data-bg="transparent"');
    expect(snippet).toContain('data-transparent="1"');
    expect(snippet).toContain(' async></script>');
    expect(snippet).not.toContain('http-equiv');
    // Valeurs invalides neutralisées, guillemets échappés.
    const escaped = widgetSnippet({
      appUrl: 'https://clairmark.test',
      widgetKey: 'st_"x"<',
      locale: 'xx',
      config: { theme: 'nope' as never, color: 'red";background:url(x)', background: 'javascript:x' },
    });
    expect(escaped).toContain('data-site="st_&quot;x&quot;&lt;"');
    expect(escaped).toContain('data-lang="en"');
    expect(escaped).toContain('data-theme="auto"');
    expect(escaped).toContain('data-color="#0E8C87"');
    expect(escaped).toContain('data-bg="transparent"');
    expect(escaped).not.toContain('javascript:');

    // Les pages clientes utilisent la même source unique.
    const files = [
      'src/app/app/widgets/page.tsx',
      'src/app/app/sites/[id]/page.tsx',
      'src/app/app/audits/[id]/page.tsx',
      'src/components/WidgetCustomizer.tsx',
    ];
    for (const file of files) {
      const src = fs.readFileSync(path.resolve(file), 'utf8');
      expect(src).toContain('widgetSnippet(');
      expect(src).not.toContain('/widget.js"');
    }

    const iframe = badgeIframeSnippet(
      {
        appUrl: 'https://clairmark.test',
        auditId: 'aud_1',
        reportUrl: 'https://clairmark.test/rapport/aud_1',
        domain: 'exemple"<fr',
        score: 74,
        date: '20.12.2026',
      },
      'dark',
    );
    expect(iframe).toContain('src="https://clairmark.test/badge/aud_1/embed?theme=dark&lang=en"');
    expect(iframe).toContain('height="64"');
    expect(iframe).toContain('scrolling="no"');
    expect(iframe).toContain('background:transparent');
    expect(iframe).toContain('title="Clairmark Badge — exemple&quot;&lt;fr: 74/100');
    const img = badgeImgSnippet({
      appUrl: 'https://clairmark.test',
      auditId: 'aud_1',
      reportUrl: 'https://clairmark.test/rapport/aud_1',
      domain: 'exemple.fr',
      score: 74,
      date: '20.12.2026',
    });
    expect(img).toContain('target="_blank" rel="noopener"');
  });

  it('widget minifié : petit, sans eval ni console, cache et rattrapage présents', async () => {
    const { build } = await import('esbuild');
    const src = fs.readFileSync(path.resolve('src/widget/widget.js'), 'utf8');
    const built = await build({
      entryPoints: [path.resolve('src/widget/widget.js')],
      bundle: false,
      minify: true,
      target: ['es2017'],
      legalComments: 'none',
      charset: 'utf8',
      write: false,
    });
    const published = fs.readFileSync(path.resolve('public/widget.js'), 'utf8');
    expect(published).toBe(built.outputFiles[0].text);
    expect(Buffer.byteLength(published, 'utf8')).toBeLessThan(10000);
    expect(published).not.toContain('console.');
    expect(published).not.toContain('eval(');
    expect(published).not.toContain('new Function');
    for (const needle of [
      'noopener',
      '_blank',
      'localStorage',
      'AbortController',
      'If-None-Match',
      'prefers-color-scheme',
      'prefers-reduced-motion',
      '"rtl"',
      'adoptedStyleSheets',
    ]) {
      expect(published).toContain(needle);
    }
    // Source : aucun script inline ni eval non plus.
    expect(src).not.toContain('eval(');
    // L'iframe du badge cible le rapport en nouvel onglet, sans navigation interne.
    const embed = fs.readFileSync(path.resolve('src/app/badge/[id]/embed/route.ts'), 'utf8');
    expect(embed).toContain('getBadgeEmbedData');
    expect(embed).toContain('localizedPath(`/rapport/${reportId}`, lang)');
    expect(embed).toContain('target="_blank"');
    expect(embed).toContain('noopener noreferrer');
    // Middleware : widget et badge intégré hors session/cookie.
    const middleware = fs.readFileSync(path.resolve('src/middleware.ts'), 'utf8');
    expect(middleware).toContain('widget\\\\.js');
    expect(middleware).toContain('api/widget/');
    expect(middleware).toContain('embed|svg|png');
    // En-têtes de cache du script et de l'iframe.
    const nextConfig = fs.readFileSync(path.resolve('next.config.ts'), 'utf8');
    expect(nextConfig).toContain("source: '/widget.js'");
    expect(nextConfig).toContain("value: 'public, max-age=3600, stale-while-revalidate=86400'");
    expect(nextConfig).toContain('Cross-Origin-Resource-Policy');
  });
});
