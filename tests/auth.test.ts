import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';

// Base JSON isolée pour les tests (jamais la base de dev).
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-auth-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_RATE_LIMIT_IP_PER_HOUR = '999';
process.env.CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN = '0';

import { middleware } from '@/middleware';
import { hashPassword, validatePassword, verifyPassword } from '@/lib/clairmark/auth/password';
import { AUTH_RATE_RULES, checkMemoryRateLimit, resetMemoryRateLimits } from '@/lib/clairmark/auth/rate-limit';
import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  createSession,
  revokeAllSessions,
  revokeSessionByToken,
  validateSessionToken,
} from '@/lib/clairmark/auth/session';
import { sha256Hex } from '@/lib/clairmark/auth/tokens';
import { compareAuditFindings } from '@/lib/clairmark/history';
import {
  addSiteForOrg,
  claimAuditForOrg,
  createAccount,
  createPasswordReset,
  deleteAccount,
  findValidPasswordReset,
  getSiteDetailForOrg,
  listSitesForOrg,
  setChecklistItem,
  startSiteAudit,
  updatePasswordHash,
} from '@/lib/clairmark/storage/account-repo';
import { readDb, updateDb } from '@/lib/clairmark/storage/json-store';
import { createAuditWithLimit } from '@/lib/clairmark/storage/repo';
import type { Finding } from '@/lib/clairmark/domain';

import type { AccountWithOrg } from '@/lib/clairmark/storage/account-repo';

let accountA: AccountWithOrg;
let accountB: AccountWithOrg;

beforeAll(async () => {
  const a = await createAccount({ name: 'Camille A', email: 'camille@example.fr', passwordHash: await hashPassword('motdepasse1') });
  const b = await createAccount({ name: 'Bruno B', email: 'bruno@example.fr', passwordHash: await hashPassword('motdepasse2') });
  if (!a.ok || !b.ok) throw new Error('création des comptes de test impossible');
  accountA = a.account;
  accountB = b.account;
});

beforeEach(() => {
  resetMemoryRateLimits();
});

afterAll(async () => {
  await new Promise((resolve) => setTimeout(resolve, 50));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Mots de passe — scrypt', () => {
  it('hache avec scrypt, sans jamais stocker le mot de passe en clair', async () => {
    const hash = await hashPassword('secret-tres-long');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(hash).not.toContain('secret-tres-long');
    expect(await verifyPassword('secret-tres-long', hash)).toBe(true);
    expect(await verifyPassword('secret-tres-long2', hash)).toBe(false);
  });

  it('donne un sel différent à chaque hachage', async () => {
    const a = await hashPassword('meme-mot-de-passe');
    const b = await hashPassword('meme-mot-de-passe');
    expect(a).not.toBe(b);
    expect(await verifyPassword('meme-mot-de-passe', b)).toBe(true);
  });

  it('refuse moins de 8 caractères et accepte 8', () => {
    expect(validatePassword('1234567')).toMatch(/8 caractères/);
    expect(validatePassword('12345678')).toBeNull();
  });

  it('refuse un hash corrompu sans lever', async () => {
    expect(await verifyPassword('x', 'pas-un-hash')).toBe(false);
  });
});

describe('Sessions serveur', () => {
  it('stocke seulement l’empreinte du jeton, avec expiration 30 jours', async () => {
    const now = new Date();
    const { token, session } = await createSession(accountA.user.id, { now });
    expect(token.length).toBeGreaterThan(30);
    const db = await readDb();
    const stored = db.sessions.find((s) => s.id === session.id);
    expect(stored).toBeTruthy();
    expect(stored!.tokenHash).toBe(sha256Hex(token));
    expect(stored!.tokenHash).not.toBe(token);
    expect(JSON.stringify(db.sessions)).not.toContain(`"${token}"`);
    const ttl = new Date(stored!.expiresAt).getTime() - now.getTime();
    expect(ttl).toBe(SESSION_TTL_MS);
    expect(ttl).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it('valide le jeton et applique l’expiration glissante', async () => {
    const t0 = new Date('2026-12-01T10:00:00.000Z');
    const { token, session } = await createSession(accountA.user.id, { now: t0 });
    // 20 jours plus tard, la session est encore valide et repoussée à +30 jours.
    const t1 = new Date(t0.getTime() + 20 * 24 * 3600_000);
    const ctx = await validateSessionToken(token, t1);
    expect(ctx?.user.id).toBe(accountA.user.id);
    expect(ctx?.organization.id).toBe(accountA.organization.id);
    const db = await readDb();
    const stored = db.sessions.find((s) => s.id === session.id)!;
    expect(new Date(stored.expiresAt).getTime()).toBe(t1.getTime() + SESSION_TTL_MS);
    // 31 jours après ce dernier passage : expirée, supprimée.
    const t2 = new Date(t1.getTime() + 31 * 24 * 3600_000);
    expect(await validateSessionToken(token, t2)).toBeNull();
    expect((await readDb()).sessions.find((s) => s.id === session.id)).toBeUndefined();
  });

  it('révoque une session à la déconnexion et toutes les sessions sur demande', async () => {
    const s1 = await createSession(accountA.user.id);
    const s2 = await createSession(accountA.user.id);
    const other = await createSession(accountB.user.id);
    await revokeSessionByToken(s1.token);
    expect(await validateSessionToken(s1.token)).toBeNull();
    expect(await validateSessionToken(s2.token)).toBeTruthy();
    await revokeAllSessions(accountA.user.id);
    expect(await validateSessionToken(s2.token)).toBeNull();
    expect(await validateSessionToken(other.token)).toBeTruthy();
  });

  it('invalide un jeton inconnu', async () => {
    expect(await validateSessionToken('jeton-inexistant')).toBeNull();
  });
});

describe('Limitation de débit en mémoire', () => {
  it('bloque au-delà du maximum par IP et par compte', () => {
    const rule = { max: 2, windowMs: 60_000 };
    const now = 1_000_000;
    expect(checkMemoryRateLimit('login:ip', '1.2.3.4', rule, now).allowed).toBe(true);
    expect(checkMemoryRateLimit('login:ip', '1.2.3.4', rule, now + 1).allowed).toBe(true);
    const blocked = checkMemoryRateLimit('login:ip', '1.2.3.4', rule, now + 2);
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    // Une autre IP n'est pas bloquée.
    expect(checkMemoryRateLimit('login:ip', '5.6.7.8', rule, now + 2).allowed).toBe(true);
    // Après la fenêtre, c'est de nouveau permis.
    expect(checkMemoryRateLimit('login:ip', '1.2.3.4', rule, now + 61_000).allowed).toBe(true);
  });

  it('sépare le compteur par compte (empreinte e-mail)', () => {
    const key = sha256Hex('camille@example.fr').slice(0, 24);
    for (let i = 0; i < AUTH_RATE_RULES.loginAccount.max; i++) {
      expect(checkMemoryRateLimit('login:compte', key, AUTH_RATE_RULES.loginAccount).allowed).toBe(true);
    }
    expect(checkMemoryRateLimit('login:compte', key, AUTH_RATE_RULES.loginAccount).allowed).toBe(false);
    const otherKey = sha256Hex('bruno@example.fr').slice(0, 24);
    expect(checkMemoryRateLimit('login:compte', otherKey, AUTH_RATE_RULES.loginAccount).allowed).toBe(true);
  });
});

describe('CSRF et protection des routes', () => {
  it('redirige /app vers /connexion avec retour à la page demandée, sans session', () => {
    const req = new NextRequest('http://localhost:3001/app/compte?onglet=securite');
    const res = middleware(req);
    expect(res.status).toBe(307);
    const location = res.headers.get('location') ?? '';
    expect(location).toContain('/connexion?next=');
    expect(decodeURIComponent(location)).toContain('/app/compte?onglet=securite');
    expect(res.cookies.get('cm_csrf')?.value).toBeTruthy();
  });

  it('laisse passer /app avec un cookie de session et pose le jeton CSRF', () => {
    const req = new NextRequest('http://localhost:3001/app', { headers: { cookie: `${SESSION_COOKIE}=jeton-quelconque` } });
    const res = middleware(req);
    expect(res.headers.get('location')).toBeNull();
    const csrf = res.cookies.get('cm_csrf');
    expect(csrf?.httpOnly).toBe(true);
    expect(csrf?.sameSite).toBe('lax');
    expect(csrf?.secure).toBe(true);
    expect(csrf?.value.length).toBeGreaterThanOrEqual(32);
  });

  it('ne redirige pas les pages publiques et conserve le jeton CSRF existant', () => {
    const req = new NextRequest('http://localhost:3001/connexion', { headers: { cookie: 'cm_csrf=jeton-existant' } });
    const res = middleware(req);
    expect(res.headers.get('location')).toBeNull();
    expect(res.cookies.get('cm_csrf')).toBeUndefined();
  });
});

describe('Quotas de sites (offre gratuite)', () => {
  it('limite à 3 sites sur l’offre gratuite et affiche un message clair', async () => {
    const orgId = accountB.organization.id;
    const s1 = await addSiteForOrg({ orgId, rawUrl: 'https://alpha.example.fr' });
    const s2 = await addSiteForOrg({ orgId, rawUrl: 'beta.example.fr' });
    const s3 = await addSiteForOrg({ orgId, rawUrl: 'www.gamma.example.fr/' });
    expect(s1.ok && s2.ok && s3.ok).toBe(true);
    const s4 = await addSiteForOrg({ orgId, rawUrl: 'delta.example.fr' });
    expect(s4.ok).toBe(false);
    if (!s4.ok) {
      expect(s4.reason).toBe('quota');
      expect(s4.message).toMatch(/Limite de votre offre gratuite atteinte : 3 sites maximum/);
    }
    expect((await listSitesForOrg(orgId)).length).toBe(3);
  });

  it('normalise le domaine, refuse les doublons et les adresses internes', async () => {
    const orgId = accountB.organization.id;
    const dup = await addSiteForOrg({ orgId, rawUrl: 'https://www.alpha.example.fr' });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.reason).toBe('doublon');
    const bad = await addSiteForOrg({ orgId, rawUrl: 'http://localhost:3000' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe('validation');
    const sites = await listSitesForOrg(orgId);
    const alpha = sites.find((s) => s.site.domain === 'alpha.example.fr');
    expect(alpha?.site.url).toBe('https://alpha.example.fr/');
  });

  it('prépare le champ plan : un plan Pro autorise plus de 3 sites', async () => {
    await updateDb((db) => {
      const org = db.organizations.find((o) => o.id === accountB.organization.id);
      if (org) org.plan = 'pro';
    });
    const s4 = await addSiteForOrg({ orgId: accountB.organization.id, rawUrl: 'delta.example.fr' });
    expect(s4.ok).toBe(true);
    await updateDb((db) => {
      const org = db.organizations.find((o) => o.id === accountB.organization.id);
      if (org) org.plan = 'gratuit';
    });
  });
});

describe('Audits de site : un seul en cours par site', () => {
  it('crée un audit, refuse une seconde relance tant que le premier court', async () => {
    const orgId = accountA.organization.id;
    const added = await addSiteForOrg({ orgId, rawUrl: 'audit-a.example.fr' });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const first = await startSiteAudit({ orgId, siteId: added.site.id });
    expect(first.ok).toBe(true);
    const second = await startSiteAudit({ orgId, siteId: added.site.id });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toBe('en_cours');

    // Une fois l'audit terminé, la relance redevient possible.
    if (first.ok) {
      await updateDb((db) => {
        const a = db.audits.find((x) => x.id === first.audit.id);
        if (a) {
          a.status = 'termine';
          a.score = 55;
          a.completedAt = new Date().toISOString();
        }
      });
      const third = await startSiteAudit({ orgId, siteId: added.site.id });
      expect(third.ok).toBe(true);
    }
    // Un autre compte ne peut pas relancer ce site.
    const foreign = await startSiteAudit({ orgId: accountB.organization.id, siteId: added.site.id });
    expect(foreign.ok).toBe(false);
  });
});

describe('Rattachement d’un audit anonyme', () => {
  it('rattache le site, l’audit, le rapport et le badge à l’organisation, sans perte', async () => {
    const created = await createAuditWithLimit({ url: 'https://claim.example.fr', ipHash: 'ip-test' });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const auditId = created.created.audit.id;
    const claimed = await claimAuditForOrg({ orgId: accountA.organization.id, auditId });
    expect(claimed.ok).toBe(true);
    if (!claimed.ok) return;

    const db = await readDb();
    const audit = db.audits.find((a) => a.id === auditId)!;
    expect(audit.organizationId).toBe(accountA.organization.id);
    const site = db.sites.find((s) => s.id === audit.siteId)!;
    expect(site.organizationId).toBe(accountA.organization.id);
    expect(db.reports.find((r) => r.auditId === auditId)?.organizationId).toBe(accountA.organization.id);
    expect(db.badges.find((b) => b.auditId === auditId)?.organizationId).toBe(accountA.organization.id);
    expect((await listSitesForOrg(accountA.organization.id)).some((s) => s.site.id === claimed.siteId)).toBe(true);

    // Le site reste public et le rapport public reste accessible par le même slug.
    const report = db.reports.find((r) => r.auditId === auditId)!;
    expect(report.publicSlug).toBe(auditId);

    // Réclamer deux fois est idempotent.
    const again = await claimAuditForOrg({ orgId: accountA.organization.id, auditId });
    expect(again.ok && again.siteId === claimed.siteId).toBe(true);
  });

  it('refuse le rattachement au-delà du quota de 3 sites', async () => {
    const fresh = await createAccount({ name: 'Quota Plein', email: 'quota@example.fr', passwordHash: await hashPassword('motdepasse3') });
    if (!fresh.ok) throw new Error('compte de test impossible');
    const orgId = fresh.account.organization.id;
    for (const url of ['q1.example.fr', 'q2.example.fr', 'q3.example.fr']) {
      const r = await addSiteForOrg({ orgId, rawUrl: url });
      expect(r.ok).toBe(true);
    }
    const created = await createAuditWithLimit({ url: 'https://hors-quota.example.fr', ipHash: 'ip-test-2' });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const claimed = await claimAuditForOrg({ orgId, auditId: created.created.audit.id });
    expect(claimed.ok).toBe(false);
    if (!claimed.ok) expect(claimed.reason).toBe('quota');
    // Le rapport anonyme n'est pas perdu : l'audit reste consultable et non rattaché.
    const db = await readDb();
    expect(db.audits.find((a) => a.id === created.created.audit.id)?.organizationId).toBeNull();
  });

  it('rattache au site existant si le domaine est déjà suivi (pas de doublon)', async () => {
    const orgId = accountA.organization.id;
    const existing = (await listSitesForOrg(orgId)).find((s) => s.site.domain === 'claim.example.fr');
    expect(existing).toBeTruthy();
    const second = await createAuditWithLimit({ url: 'https://claim.example.fr', ipHash: 'ip-test-3' });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const claimed = await claimAuditForOrg({ orgId, auditId: second.created.audit.id });
    expect(claimed.ok).toBe(true);
    if (claimed.ok) expect(claimed.siteId).toBe(existing!.site.id);
    const all = await readDb();
    expect(all.sites.filter((s) => s.organizationId === orgId && s.domain === 'claim.example.fr').length).toBe(1);
  });
});

describe('Plan d’action persisté et reporté après relance', () => {
  function addFinding(auditId: string, criterionId: string, earned: number, max: number) {
    return updateDb((db) => {
      db.findings.push({
        id: `fnd_${auditId}_${criterionId}`,
        auditId,
        criterionId,
        state: earned >= max ? 'conforme' : earned > 0 ? 'partiel' : 'absent',
        earned,
        max,
        note: 'test',
        fixExample: '',
        createdAt: new Date().toISOString(),
      });
    });
  }

  it('coche puis décoche une action, retrouvée après relecture, rattachée au site', async () => {
    const orgId = accountA.organization.id;
    const summary = (await listSitesForOrg(orgId)).find((s) => s.site.domain === 'claim.example.fr')!;
    const siteId = summary.site.id;
    const auditId = summary.audits[0].id;
    await updateDb((db) => {
      const a = db.audits.find((x) => x.id === auditId);
      if (a) {
        a.status = 'termine';
        a.score = 52;
        a.completedAt = new Date().toISOString();
      }
    });
    await addFinding(auditId, 'pv.lisibilite-mobile', 0, 13);
    const done = await setChecklistItem({ orgId, auditId, criterionId: 'pv.lisibilite-mobile', done: true });
    expect(done.ok).toBe(true);
    expect(done.done).toBe(true);
    expect(done.doneAt).toBeTruthy();
    let detail = await getSiteDetailForOrg(orgId, siteId);
    expect(detail?.checklist).toContain('pv.lisibilite-mobile');

    // Persisté en base sur organisation + site + critère (pas sur l'audit).
    const db = await readDb();
    const stored = db.checklistItems.find((c) => c.criterionId === 'pv.lisibilite-mobile' && c.siteId === siteId);
    expect(stored).toBeTruthy();
    expect(stored?.organizationId).toBe(orgId);
    expect(JSON.stringify(stored)).not.toContain(auditId);

    const undone = await setChecklistItem({ orgId, auditId, criterionId: 'pv.lisibilite-mobile', done: false });
    expect(undone.done).toBe(false);
    detail = await getSiteDetailForOrg(orgId, siteId);
    expect(detail?.checklist).not.toContain('pv.lisibilite-mobile');
  });

  it('survit à une relance : reste cochée avec sa date si le critère échoue encore, sort de la liste s’il réussit', async () => {
    const orgId = accountA.organization.id;
    const summary = (await listSitesForOrg(orgId)).find((s) => s.site.domain === 'claim.example.fr')!;
    const siteId = summary.site.id;
    // Aucun audit actif ne doit bloquer la relance.
    await updateDb((db) => {
      for (const a of db.audits) {
        if (a.siteId === siteId && (a.status === 'en_attente' || a.status === 'en_cours')) {
          a.status = 'termine';
          a.score = 50;
          a.completedAt = new Date().toISOString();
        }
      }
    });
    // Nouvel audit terminé, critère toujours en échec.
    const relaunched = await startSiteAudit({ orgId, siteId });
    expect(relaunched.ok).toBe(true);
    if (!relaunched.ok) return;
    const secondAuditId = relaunched.audit.id;
    const checkedAt = '2026-12-20T09:00:00.000Z';
    await updateDb((db) => {
      const a = db.audits.find((x) => x.id === secondAuditId)!;
      a.status = 'termine';
      a.score = 61;
      a.completedAt = new Date().toISOString();
    });
    await addFinding(secondAuditId, 'pv.lisibilite-mobile', 0, 13);
    await addFinding(secondAuditId, 'ao.logos', 10, 10);
    const first = await setChecklistItem({ orgId, siteId, criterionId: 'pv.lisibilite-mobile', done: true, now: new Date(checkedAt) });
    expect(first.doneAt).toBe(checkedAt);
    const logoDone = await setChecklistItem({ orgId, siteId, criterionId: 'ao.logos', done: true });
    expect(logoDone.ok).toBe(true);

    let detail = await getSiteDetailForOrg(orgId, siteId);
    expect(detail?.latest?.id).toBe(secondAuditId);
    expect(detail?.checklist).toContain('pv.lisibilite-mobile');
    // `ao.logos` est réussi sur ce nouvel audit : il sort de la liste des freins.
    expect(detail?.checklist).not.toContain('ao.logos');
    expect(detail?.checklistDates['pv.lisibilite-mobile']).toBe(checkedAt);

    // Relance suivante : le critère est enfin réussi → il sort de la liste, la date est conservée.
    const third = await startSiteAudit({ orgId, siteId });
    expect(third.ok).toBe(true);
    if (!third.ok) return;
    const thirdAuditId = third.audit.id;
    await updateDb((db) => {
      const a = db.audits.find((x) => x.id === thirdAuditId)!;
      a.status = 'termine';
      a.score = 74;
      a.completedAt = new Date().toISOString();
    });
    await addFinding(thirdAuditId, 'pv.lisibilite-mobile', 13, 13);
    detail = await getSiteDetailForOrg(orgId, siteId);
    expect(detail?.latest?.id).toBe(thirdAuditId);
    expect(detail?.checklist).not.toContain('pv.lisibilite-mobile');
    expect(detail?.checklistDates['pv.lisibilite-mobile']).toBe(checkedAt);

    // Re-cocher un critère déjà coché conserve la date d'origine.
    const again = await setChecklistItem({ orgId, siteId, criterionId: 'ao.logos', done: true, now: new Date('2026-12-23T10:00:00.000Z') });
    expect(again.ok).toBe(true);
    const db = await readDb();
    const logosItem = db.checklistItems.find((c) => c.siteId === siteId && c.criterionId === 'ao.logos');
    expect(logosItem?.doneAt).toBe(logoDone.doneAt);
  });

  it('refuse un critère inconnu ou le site d’un autre compte', async () => {
    const orgId = accountA.organization.id;
    const summary = (await listSitesForOrg(orgId))[0];
    const auditId = summary.audits[0].id;
    expect((await setChecklistItem({ orgId, auditId, criterionId: 'critere.inconnu', done: true })).ok).toBe(false);
    expect((await setChecklistItem({ orgId: accountB.organization.id, auditId, criterionId: 'pv.lisibilite-mobile', done: true })).ok).toBe(false);
    expect(await getSiteDetailForOrg(accountB.organization.id, summary.site.id)).toBeNull();
  });
});

describe('Comparaison d’audits — aucun chiffre inventé', () => {
  const finding = (criterionId: string, earned: number, max: number): Finding => ({
    id: `f_${criterionId}_${earned}`,
    auditId: 'a',
    criterionId,
    state: earned >= max ? 'conforme' : earned > 0 ? 'partiel' : 'absent',
    earned,
    max,
    note: '',
    fixExample: '',
    createdAt: '2026-12-23T00:00:00.000Z',
  });

  it('ne compare que les critères présents dans les deux audits et dans la grille v2', () => {
    const before = [finding('pv.lisibilite-mobile', 5, 13), finding('ao.logos', 10, 10), finding('au.ancien-critere', 4, 8)];
    const after = [finding('pv.lisibilite-mobile', 13, 13), finding('ao.logos', 4, 10)];
    const cmp = compareAuditFindings(before, after);
    expect(cmp.comparable).toBe(true);
    expect(cmp.comparedCriteria).toBe(2);
    expect(cmp.skippedCriteria).toEqual(['au.ancien-critere']);
    const pv = cmp.pillars.find((p) => p.pillarId === 'preuve-visible')!;
    expect(pv.delta).toBe(8);
    const ao = cmp.pillars.find((p) => p.pillarId === 'autorite')!;
    expect(ao.delta).toBe(-6);
    const tr = cmp.pillars.find((p) => p.pillarId === 'transparence')!;
    expect(tr.delta).toBe(0);
    expect(cmp.totalDelta).toBe(2);
  });

  it('renvoie « non comparable » quand aucun critère n’est commun', () => {
    const cmp = compareAuditFindings([finding('au.ancien-critere', 4, 8)], [finding('pv.lisibilite-mobile', 13, 13)]);
    expect(cmp.comparable).toBe(false);
    expect(cmp.comparedCriteria).toBe(0);
  });
});

describe('Réinitialisation du mot de passe', () => {
  it('jeton à durée limitée, à usage unique, qui révoque les sessions', async () => {
    const token = 'jeton-reset-test';
    const hash = sha256Hex(token);
    await createPasswordReset({ userId: accountA.user.id, tokenHash: hash, resetPath: `/reinitialiser-mot-de-passe?token=${token}` });
    expect(await findValidPasswordReset(hash)).toBeTruthy();
    // Jeton expiré : refusé.
    await updateDb((db) => {
      const row = db.passwordResetTokens.find((t) => t.tokenHash === hash);
      if (row) row.expiresAt = new Date(Date.now() - 1000).toISOString();
    });
    expect(await findValidPasswordReset(hash)).toBeNull();

    // Nouveau jeton valide, puis mot de passe changé.
    const token2 = 'jeton-reset-test-2';
    const hash2 = sha256Hex(token2);
    await createPasswordReset({ userId: accountA.user.id, tokenHash: hash2, resetPath: `/reinitialiser-mot-de-passe?token=${token2}` });
    const s = await createSession(accountA.user.id);
    expect(await findValidPasswordReset(hash2)).toBeTruthy();
    await updatePasswordHash(accountA.user.id, await hashPassword('nouveau-mdp-123'));
    await revokeAllSessions(accountA.user.id);
    expect(await validateSessionToken(s.token)).toBeNull();
    const user = (await readDb()).users.find((u) => u.id === accountA.user.id)!;
    expect(user.passwordHash).not.toContain('nouveau-mdp-123');
    expect(await verifyPassword('nouveau-mdp-123', user.passwordHash)).toBe(true);
  });
});

describe('Suppression de compte (RGPD)', () => {
  it('efface compte, organisation, sites, audits, constats, rapports, badges, plan, sessions et demandes liées', async () => {
    // Compte dédié avec données liées.
    const pwd = await hashPassword('suppression-123');
    const created = await createAccount({ name: 'Zoé Suppr', email: 'zoe@example.fr', passwordHash: pwd, now: new Date() });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const { user, organization } = created.account;
    const added = await addSiteForOrg({ orgId: organization.id, rawUrl: 'https://suppr.example.fr' });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const started = await startSiteAudit({ orgId: organization.id, siteId: added.site.id });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const auditId = started.audit.id;
    // Constat + preuve + score simulés.
    await updateDb((db) => {
      const audit = db.audits.find((a) => a.id === auditId)!;
      audit.status = 'termine';
      audit.score = 40;
      audit.completedAt = new Date().toISOString();
      db.findings.push({
        id: 'fnd_suppr',
        auditId,
        criterionId: 'pv.lisibilite-mobile',
        state: 'absent',
        earned: 0,
        max: 13,
        note: 'test',
        fixExample: '',
        createdAt: new Date().toISOString(),
      });
      db.evidence.push({
        id: 'evd_suppr',
        auditId,
        findingId: 'fnd_suppr',
        type: 'texte',
        sourceUrl: 'https://suppr.example.fr',
        extract: 'x',
        createdAt: new Date().toISOString(),
      });
      db.contactRequests.push({
        id: 'dem_suppr',
        name: 'Zoé',
        email: 'ZOE@example.fr',
        subject: 'Question',
        message: 'Bonjour',
        site: null,
        ipHash: 'ip',
        status: 'nouvelle',
        createdAt: new Date().toISOString(),
      });
    });
    await setChecklistItem({ orgId: organization.id, auditId, criterionId: 'pv.lisibilite-mobile', done: true });
    const session = await createSession(user.id);
    const resetHash = sha256Hex('reset-suppr');
    await createPasswordReset({ userId: user.id, tokenHash: resetHash, resetPath: '/x' });

    // Témoin : un autre compte ne doit pas être touché.
    const witnessBefore = (await readDb()).audits.filter((a) => a.organizationId === accountA.organization.id).length;

    const deleted = await deleteAccount(user.id);
    expect(deleted.deletedSites).toBe(1);
    expect(deleted.deletedAudits).toBe(1);

    const db = await readDb();
    expect(db.users.some((u) => u.id === user.id)).toBe(false);
    expect(db.organizations.some((o) => o.id === organization.id)).toBe(false);
    expect(db.sites.some((s) => s.id === added.site.id)).toBe(false);
    expect(db.audits.some((a) => a.id === auditId)).toBe(false);
    expect(db.findings.some((f) => f.id === 'fnd_suppr')).toBe(false);
    expect(db.evidence.some((e) => e.id === 'evd_suppr')).toBe(false);
    expect(db.reports.some((r) => r.auditId === auditId)).toBe(false);
    expect(db.badges.some((b) => b.auditId === auditId)).toBe(false);
    expect(db.checklistItems.some((c) => c.siteId === added.site.id)).toBe(false);
    expect(db.contactRequests.some((c) => c.id === 'dem_suppr')).toBe(false);
    expect(db.sessions.some((s) => s.userId === user.id)).toBe(false);
    expect(db.passwordResetTokens.some((t) => t.userId === user.id)).toBe(false);
    // La session est invalidée et les données des autres comptes restent intactes.
    expect(await validateSessionToken(session.token)).toBeNull();
    expect((await readDb()).audits.filter((a) => a.organizationId === accountA.organization.id).length).toBe(witnessBefore);
  });
});
