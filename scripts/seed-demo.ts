/**
 * Seed du compte de démonstration (exécuté par `npm run seed:demo`).
 * Crée si absent demo@clairmark.fr via Supabase Auth (rôle membre, jamais admin),
 * deux sites réels et un audit terminé pour chacun. Nécessite les variables
 * Supabase (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
 * SUPABASE_SECRET_KEY, DATABASE_URL).
 * Ne s'exécute jamais automatiquement : script manuel uniquement.
 */
for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(file);
  } catch {
    // fichier absent
  }
}
import { getEnv } from '../src/lib/clairmark/env';
import { ensureAccountForAuthUser, listSitesForOrg, addSiteForOrg, startSiteAudit } from '../src/lib/clairmark/storage/account-repo';
import { readDb } from '../src/lib/clairmark/storage/json-store';
import { createSupabaseAdmin } from '../src/lib/clairmark/supabase/server';
import { runAuditJob } from '../src/lib/clairmark/server/audit-service';

const DEMO_EMAIL = 'demo@clairmark.fr';
const DEMO_PASSWORD = 'Demo-Clairmark-2026!';
const DEMO_NAME = 'Demo Clairmark';
const DEMO_SITES = ['https://linear.app', 'https://plausible.io'];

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
  if (process.env.NODE_ENV === 'production' && process.env.CLAIRMARK_SEED_DEMO !== '1') {
    console.error(
      'Refus : NODE_ENV=production. Pour créer le compte de démonstration sur un serveur de démo, relancez avec CLAIRMARK_SEED_DEMO=1.',
    );
    process.exit(1);
  }
  if (!getEnv().supabaseUrl || !getEnv().supabaseSecretKey) {
    console.error('Supabase non configuré : renseignez NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY et SUPABASE_SECRET_KEY.');
    process.exit(1);
  }
  if (!getEnv().databaseUrl) {
    console.error('DATABASE_URL manquant : le seed écrit dans Postgres Supabase.');
    process.exit(1);
  }

  let authUserId = await findAuthUserByEmail(DEMO_EMAIL);
  if (authUserId) {
    console.log(`Compte de démonstration déjà présent : ${DEMO_EMAIL}`);
  } else {
    const admin = createSupabaseAdmin();
    const { data, error } = await admin.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { name: DEMO_NAME },
    });
    if (error || !data.user) {
      console.error(`Création du compte Supabase Auth impossible : ${error?.message ?? 'inconnu'}`);
      process.exit(1);
    }
    authUserId = data.user.id;
    console.log(`Compte Auth créé : ${DEMO_EMAIL}`);
  }

  const account = await ensureAccountForAuthUser({ id: authUserId, email: DEMO_EMAIL, name: DEMO_NAME });
  console.log(`Profil applicatif : ${account.user.email} (rôle ${account.user.role})`);

  for (const url of DEMO_SITES) {
    const domain = new URL(url).hostname.replace(/^www\./, '');
    let sites = await listSitesForOrg(account.organization.id);
    let site = sites.find((s) => s.site.domain === domain)?.site;
    if (!site) {
      const added = await addSiteForOrg({ orgId: account.organization.id, rawUrl: url });
      if (!added.ok) {
        console.error(`Ajout du site ${url} impossible : ${added.message}`);
        process.exit(1);
      }
      site = added.site;
      console.log(`Site ajouté : ${site.domain}`);
    }

    const current = await readDb();
    const done = current.audits.find((a) => a.siteId === site!.id && a.status === 'termine' && a.score !== null);
    if (done) {
      console.log(`Audit déjà terminé pour ${domain} : ${done.score}/100 (${done.id})`);
      continue;
    }

    const active = current.audits.find((a) => a.siteId === site!.id && (a.status === 'en_attente' || a.status === 'en_cours'));
    let auditId: string;
    if (active) {
      auditId = active.id;
      console.log(`Reprise de l'audit ${auditId} pour ${domain}…`);
    } else {
      const started = await startSiteAudit({ orgId: account.organization.id, siteId: site.id });
      if (!started.ok) {
        console.error(`Démarrage de l'audit impossible pour ${domain} : ${started.message}`);
        process.exit(1);
      }
      auditId = started.audit.id;
      console.log(`Audit lancé pour ${domain} (${auditId})…`);
    }

    await runAuditJob(auditId, site.url);
    const after = await readDb();
    const audit = after.audits.find((a) => a.id === auditId);
    if (!audit || audit.status !== 'termine' || audit.score === null) {
      console.error(
        `L'audit de ${domain} n'a pas abouti (${audit?.status ?? 'inconnu'}${audit?.errorMessage ? ` : ${audit.errorMessage}` : ''}).`,
      );
      process.exit(1);
    }
    console.log(`Audit terminé pour ${domain} : ${audit.score}/100`);
  }

  console.log('\nCompte de démonstration prêt :');
  console.log(`  E-mail       : ${DEMO_EMAIL}`);
  console.log(`  Mot de passe : ${DEMO_PASSWORD}`);
  console.log('  Rôle         : membre (non admin)');
  console.log('  Connexion    : /connexion');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
