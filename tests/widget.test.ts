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
