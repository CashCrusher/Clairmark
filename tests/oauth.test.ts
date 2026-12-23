import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Test unitaire du retour OAuth /auth/callback : Supabase Auth est remplacé par
// un double local ; le profil applicatif est créé dans le stockage JSON isolé.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clairmark-oauth-test-'));
process.env.CLAIRMARK_DATA_DIR = tmpDir;
process.env.CLAIRMARK_STORAGE = 'json';

const createSupabaseServerMock = vi.fn();
vi.mock('@/lib/clairmark/supabase/server', () => ({
  createSupabaseServer: (...args: unknown[]) => createSupabaseServerMock(...args),
}));

import { GET } from '@/app/auth/callback/route';
import { readDb } from '@/lib/clairmark/storage/json-store';

function fakeSupabase(options: {
  exchangeError?: unknown;
  user?: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null;
}) {
  return {
    auth: {
      exchangeCodeForSession: vi.fn(async () => ({ error: options.exchangeError ?? null })),
      verifyOtp: vi.fn(async () => ({ error: null })),
      getUser: vi.fn(async () => ({
        data: { user: options.user ?? null },
        error: options.user ? null : new Error('no user'),
      })),
    },
  };
}

beforeEach(() => {
  createSupabaseServerMock.mockReset();
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Retour OAuth /auth/callback', () => {
  it('retour sans code : redirige vers /connexion avec un message clair, sans page blanche', async () => {
    const res = await GET(new Request('https://clairmark-beta.vercel.app/auth/callback?next=%2Fapp'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://clairmark-beta.vercel.app/connexion?oauth=erreur');
    expect(createSupabaseServerMock).not.toHaveBeenCalled();
  });

  it('annulation Google (error=access_denied) : redirige vers /connexion?oauth=annule', async () => {
    const res = await GET(
      new Request('https://clairmark-beta.vercel.app/auth/callback?error=access_denied&error_description=User+denied+access'),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://clairmark-beta.vercel.app/connexion?oauth=annule');
  });

  it('provider en échec : redirige vers /connexion?oauth=erreur', async () => {
    const res = await GET(new Request('https://clairmark-beta.vercel.app/auth/callback?error=server_error'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://clairmark-beta.vercel.app/connexion?oauth=erreur');
  });

  it('code valide : crée le profil Google comme une inscription e-mail puis redirige vers /app', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    createSupabaseServerMock.mockResolvedValue(
      fakeSupabase({
        user: {
          id,
          email: 'Lulu.Google@Example.fr',
          user_metadata: { full_name: 'Lulu Google', name: 'Lulu', email: 'lulu.google@example.fr' },
        },
      }),
    );
    const res = await GET(new Request('https://clairmark-beta.vercel.app/auth/callback?code=abc&next=%2Fapp'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://clairmark-beta.vercel.app/app');
    const db = await readDb();
    const user = db.users.find((u) => u.id === id);
    expect(user?.email).toBe('lulu.google@example.fr');
    expect(user?.name).toBe('Lulu Google');
    expect(user?.role).toBe('user');
    expect(db.organizations.filter((o) => o.ownerUserId === id && o.plan === 'gratuit').length).toBe(1);
    // Rejouer le retour ne duplique ni le profil ni l'organisation.
    const again = await GET(new Request('https://clairmark-beta.vercel.app/auth/callback?code=abc&next=%2Fapp'));
    expect(again.status).toBe(307);
    expect((await readDb()).organizations.filter((o) => o.ownerUserId === id).length).toBe(1);
  });

  it('conserve un next interne sûr mais refuse toute URL externe', async () => {
    const id = '22222222-2222-4222-8222-222222222222';
    createSupabaseServerMock.mockResolvedValue(
      fakeSupabase({ user: { id, email: 'next@example.fr', user_metadata: {} } }),
    );
    const external = await GET(
      new Request('https://clairmark-beta.vercel.app/auth/callback?code=abc&next=https%3A%2F%2Fevil.example%2Fvol'),
    );
    expect(external.headers.get('location')).toBe('https://clairmark-beta.vercel.app/app');
    const internal = await GET(
      new Request('https://clairmark-beta.vercel.app/auth/callback?code=abc&next=%2Fapp%2Fcompte'),
    );
    expect(internal.headers.get('location')).toBe('https://clairmark-beta.vercel.app/app/compte');
  });

  it('lien de récupération valide : redirige vers /mot-de-passe/nouveau et pose le cookie de récupération', async () => {
    const id = '66666666-6666-4666-8666-666666666666';
    createSupabaseServerMock.mockResolvedValue(
      fakeSupabase({ user: { id, email: 'recovery@example.fr', user_metadata: { name: 'Recovery' } } }),
    );
    const res = await GET(
      new Request('https://clairmark-beta.vercel.app/auth/callback?token_hash=abc&type=recovery&next=%2Fmot-de-passe%2Fnouveau'),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://clairmark-beta.vercel.app/mot-de-passe/nouveau');
    expect(res.headers.get('set-cookie')).toContain('cm_recovery=1');
    const db = await readDb();
    expect(db.users.some((u) => u.id === id)).toBe(true);
  });

  it('récupération sans next : redirige par défaut vers /mot-de-passe/nouveau', async () => {
    const id = '77777777-7777-4777-8777-777777777777';
    createSupabaseServerMock.mockResolvedValue(
      fakeSupabase({ user: { id, email: 'recovery2@example.fr', user_metadata: {} } }),
    );
    const res = await GET(new Request('https://clairmark-beta.vercel.app/auth/callback?token_hash=abc&type=recovery'));
    expect(res.headers.get('location')).toBe('https://clairmark-beta.vercel.app/mot-de-passe/nouveau');
    expect(res.headers.get('set-cookie')).toContain('cm_recovery=1');
  });

  it('lien de récupération expiré ou invalide : redirige vers la page avec un message clair, sans cookie', async () => {
    createSupabaseServerMock.mockResolvedValue(fakeSupabase({ exchangeError: new Error('expired') }));
    const res = await GET(
      new Request('https://clairmark-beta.vercel.app/auth/callback?code=mauvais&next=%2Fmot-de-passe%2Fnouveau'),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://clairmark-beta.vercel.app/mot-de-passe/nouveau?lien=invalide');
    expect(res.headers.get('set-cookie') ?? '').not.toContain('cm_recovery=1');
  });

  it('échec de l’échange du code : redirige avec erreur, aucun profil créé', async () => {
    createSupabaseServerMock.mockResolvedValue(fakeSupabase({ exchangeError: new Error('invalid grant') }));
    const res = await GET(new Request('https://clairmark-beta.vercel.app/auth/callback?code=mauvais&next=%2Fapp'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://clairmark-beta.vercel.app/connexion?oauth=erreur');
    const db = await readDb();
    expect(db.users.some((u) => u.email === 'echec@example.fr')).toBe(false);
    expect(db.organizations.filter((o) => o.ownerUserId === '33333333-3333-4333-8333-333333333333').length).toBe(0);
  });
});
