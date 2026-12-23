/**
 * Nettoie les comptes de test créés par verify-app / verify-step6 / seed-demo
 * dans Supabase (Auth + profils + organisations + sites + audits + captures).
 * Usage : node scripts/cleanup-test-accounts.mjs [motif d'e-mail …]
 * Par défaut : e2e-@example.fr, e2e-step6-@example.fr, admin-e2e@example.fr, demo@clairmark.fr.
 */
for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(file);
  } catch {
    // fichier absent
  }
}
import { getEnv } from '../src/lib/clairmark/env';
import { deleteAccount, findUserByEmail } from '../src/lib/clairmark/storage/account-repo';
import { deleteAuditCaptures } from '../src/lib/clairmark/storage/supabase-storage';
import { createSupabaseAdmin } from '../src/lib/clairmark/supabase/server';
import { updateDb } from '../src/lib/clairmark/storage/json-store';

const DEFAULT_MATCHERS: Array<(email: string) => boolean> = [
  (e) => /^e2e-\d+@example\.fr$/i.test(e),
  (e) => /^e2e-step6-\d+@example\.fr$/i.test(e),
  (e) => e.toLowerCase() === 'admin-e2e@example.fr',
  (e) => e.toLowerCase() === 'demo@clairmark.fr',
];

async function main() {
  if (!getEnv().supabaseUrl || !getEnv().supabaseSecretKey) {
    console.error('Supabase non configuré.');
    process.exit(1);
  }
  const args = process.argv.slice(2);
  const matchers = args.length > 0 ? args.map((m) => (email: string) => email.toLowerCase().includes(m.toLowerCase())) : DEFAULT_MATCHERS;
  const admin = createSupabaseAdmin();
  let page = 1;
  const removed: string[] = [];
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    for (const user of data.users) {
      const email = user.email ?? '';
      if (!email || !matchers.some((match) => match(email))) continue;
      const profile = await findUserByEmail(email.toLowerCase());
      if (profile) {
        const deleted = await deleteAccount(profile.id);
        for (const auditId of deleted.auditIds) await deleteAuditCaptures(auditId).catch(() => undefined);
      }
      const { error: delError } = await admin.auth.admin.deleteUser(user.id);
      if (delError) console.error(`Suppression Auth ${email} : ${delError.message}`);
      else removed.push(email);
    }
    if (data.users.length < 1000) break;
    page += 1;
  }
  // Demandes de contact envoyées par les scripts de test (domaines de test uniquement).
  const contacts = await updateDb((db) => {
    const before = db.contactRequests.length;
    db.contactRequests = db.contactRequests.filter(
      (c) => !/@(exemple|example)\.fr$/i.test(c.email) && !/^e2e-/i.test(c.email),
    );
    return before - db.contactRequests.length;
  });
  console.log(`Comptes de test supprimés (${removed.length}) : ${removed.join(', ') || 'aucun'}`);
  console.log(`Demandes de contact de test supprimées : ${contacts}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
