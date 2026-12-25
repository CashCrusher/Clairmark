import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-stale-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';
process.env.DATABASE_URL = '';
process.env.CLAIRMARK_RATE_LIMIT_IP_PER_HOUR = '999';
process.env.CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN = '0';

import {
  AUDIT_STALE_MESSAGE,
  createAuditWithLimit,
  expireStaleAuditsInDb,
  getAudit,
  isStaleActiveAudit,
  markAuditStarted,
  updateAuditProgress,
} from '@/lib/clairmark/storage/repo';
import { relaunchAuditAsAdmin } from '@/lib/clairmark/storage/admin-repo';
import { emptyDb } from '@/lib/clairmark/storage/json-store';

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000);

describe('Audits bloqués', () => {
  it('marque en erreur un audit en cours depuis plus de 6 minutes et permet de le relancer', async () => {
    const old = minutesAgo(10);
    const created = await createAuditWithLimit({ url: 'https://vercel.com', ipHash: 'stale-1', now: old });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const auditId = created.created.audit.id;
    await markAuditStarted(auditId, old);

    expect(isStaleActiveAudit({ ...created.created.audit, status: 'en_cours', startedAt: old.toISOString() })).toBe(true);

    const audit = await getAudit(auditId);
    expect(audit).not.toBeNull();
    expect(audit!.status).toBe('erreur');
    expect(audit!.errorCode).toBe('timeout');
    expect(audit!.errorMessage).toBe(AUDIT_STALE_MESSAGE);
    expect(audit!.completedAt).toBeTruthy();
    expect(audit!.progress?.detail).toBe('Analyse interrompue');

    // Un second appel reste stable (pas de double expiration).
    const again = await getAudit(auditId);
    expect(again!.status).toBe('erreur');
    expect(again!.errorMessage).toBe(AUDIT_STALE_MESSAGE);

    // La relance admin est autorisée : l'audit bloqué ne bloque plus le site.
    const relaunch = await relaunchAuditAsAdmin({ auditId });
    expect(relaunch.ok).toBe(true);
    if (!relaunch.ok) return;
    expect(relaunch.audit.id).not.toBe(auditId);
    expect(relaunch.audit.status).toBe('en_attente');
  });

  it('ne touche pas un audit récent encore en cours', async () => {
    const created = await createAuditWithLimit({ url: 'https://exemple-recent.fr', ipHash: 'stale-2' });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const auditId = created.created.audit.id;
    await markAuditStarted(auditId);
    await updateAuditProgress(auditId, { step: 'pages', stepIndex: 2, stepCount: 7, detail: 'Lecture des pages' });

    const audit = await getAudit(auditId);
    expect(audit!.status).toBe('en_cours');
    expect(audit!.errorMessage).toBeUndefined();
  });

  it('expire aussi les audits « en attente » jamais démarrés', () => {
    const db = emptyDb();
    const oldIso = minutesAgo(12).toISOString();
    db.audits.push({
      id: 'aud_stale_wait',
      siteId: 'site_x',
      organizationId: null,
      url: 'https://attente.fr',
      domain: 'attente.fr',
      status: 'en_attente',
      gridVersion: 'v4',
      gridDate: '2026-01-01',
      createdAt: oldIso,
      score: null,
      band: null,
      subscores: [],
      topBrakes: [],
      pages: [],
    });
    const expired = expireStaleAuditsInDb(db);
    expect(expired).toHaveLength(1);
    expect(db.audits[0].status).toBe('erreur');
    expect(db.audits[0].errorCode).toBe('timeout');
    expect(db.audits[0].errorMessage).toBe(AUDIT_STALE_MESSAGE);
  });
});
