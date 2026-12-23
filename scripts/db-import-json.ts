/**
 * Import d'un ancien fichier data/clairmark-db.json vers Postgres Supabase.
 * Usage : npm run db:import-json [-- chemin/vers/clairmark-db.json]
 * - Les utilisateurs sont créés dans Supabase Auth (même e-mail, mot de passe
 *   aléatoire à réinitialiser via « Mot de passe oublié ») ; les identifiants
 *   sont remappés partout (propriétaire d'organisation).
 * - Les collections sont fusionnées par identifiant (idempotent).
 * - Les anciennes sessions et jetons de réinitialisation ne sont pas importés
 *   (Supabase Auth gère désormais les sessions).
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Database } from '../src/lib/clairmark/domain';
for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(file);
  } catch {
    // fichier absent
  }
}
import { getEnv } from '../src/lib/clairmark/env';
import { readDb, updateDb } from '../src/lib/clairmark/storage/json-store';
import { createSupabaseAdmin } from '../src/lib/clairmark/supabase/server';

async function findAuthUserByEmail(email: string): Promise<string | null> {
  const admin = createSupabaseAdmin();
  let page = 1;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    const found = data.users.find((u) => (u.email ?? '').toLowerCase() === email.toLowerCase());
    if (found) return found.id;
    if (data.users.length < 1000) return null;
    page += 1;
  }
}

async function main() {
  const env = getEnv();
  if (!env.databaseUrl) {
    console.error('DATABASE_URL manquant : renseignez la connexion Postgres Supabase.');
    process.exit(1);
  }
  if (!env.supabaseUrl || !env.supabaseSecretKey) {
    console.error('NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SECRET_KEY sont requis.');
    process.exit(1);
  }
  const rawPath = process.argv[2] || path.join(env.dataDir, 'clairmark-db.json');
  const file = path.resolve(rawPath);
  let raw: string;
  try {
    raw = await fs.readFile(file, 'utf8');
  } catch {
    console.error(`Fichier introuvable : ${file}`);
    process.exit(1);
  }
  const legacy = JSON.parse(raw) as Partial<Database> & { users?: Array<Record<string, unknown>> };

  const admin = createSupabaseAdmin();
  const idMap = new Map<string, string>();
  let created = 0;
  for (const user of legacy.users ?? []) {
    const email = String(user.email ?? '').trim().toLowerCase();
    if (!email) continue;
    const oldId = String(user.id ?? '');
    let authId = await findAuthUserByEmail(email);
    if (!authId) {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password: crypto.randomBytes(24).toString('base64url'),
        email_confirm: true,
        user_metadata: { name: String(user.name ?? '') },
      });
      if (error || !data.user) {
        console.error(`Création Auth impossible pour ${email} : ${error?.message ?? 'inconnu'}`);
        process.exit(1);
      }
      authId = data.user.id;
      created += 1;
    }
    idMap.set(oldId, authId);
  }

  const maps: Array<{ key: keyof Database; items: Array<Record<string, unknown>> }> = [
    {
      key: 'users',
      items: (legacy.users ?? []).map((u) => ({
        id: idMap.get(String(u.id)) ?? String(u.id),
        email: String(u.email ?? '').toLowerCase(),
        name: String(u.name ?? ''),
        role: u.role === 'admin' ? 'admin' : 'user',
        createdAt: String(u.createdAt ?? new Date().toISOString()),
        updatedAt: String(u.updatedAt ?? new Date().toISOString()),
      })),
    },
    {
      key: 'organizations',
      items: (legacy.organizations ?? []).map((o) => ({
        ...o,
        ownerUserId: o.ownerUserId ? idMap.get(o.ownerUserId) ?? o.ownerUserId : null,
      })) as Array<Record<string, unknown>>,
    },
    { key: 'sites', items: (legacy.sites ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'audits', items: (legacy.audits ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'findings', items: (legacy.findings ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'evidence', items: (legacy.evidence ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'reports', items: (legacy.reports ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'badges', items: (legacy.badges ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'subscriptions', items: (legacy.subscriptions ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'disputes', items: (legacy.disputes ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'contactRequests', items: (legacy.contactRequests ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'rateLimitEvents', items: (legacy.rateLimitEvents ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'checklistItems', items: (legacy.checklistItems ?? []) as unknown as Array<Record<string, unknown>> },
    { key: 'adminLog', items: (legacy.adminLog ?? []) as unknown as Array<Record<string, unknown>> },
  ];

  const counts = await updateDb((db) => {
    const result: Record<string, number> = {};
    for (const { key, items } of maps) {
      const target = db[key] as unknown as Array<{ id: string }>;
      const existing = new Set(target.map((item) => item.id));
      let added = 0;
      for (const item of items) {
        if (!item.id || existing.has(String(item.id))) continue;
        target.push(item as { id: string });
        existing.add(String(item.id));
        added += 1;
      }
      result[key] = added;
    }
    return result;
  });

  const total = await readDb();
  console.log(`Import terminé depuis ${file}`);
  console.log(`Comptes Auth créés : ${created}`);
  console.log('Lignes ajoutées par table :', counts);
  console.log(
    `Total en base : ${total.users.length} profils, ${total.organizations.length} organisations, ${total.sites.length} sites, ${total.audits.length} audits.`,
  );
  if (created > 0) {
    console.log('Les mots de passe scrypt ne sont pas transférables : chaque compte importé doit utiliser « Mot de passe oublié ».');
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
