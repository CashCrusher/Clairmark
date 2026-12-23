/**
 * Seed du compte de démonstration (exécuté par `npm run seed:demo`).
 * Crée si absent demo@clairmark.fr (rôle membre, jamais admin), deux sites réels
 * et un audit terminé pour chacun, pour que l'espace client ne soit pas vide.
 * Ne s'exécute jamais automatiquement : script manuel uniquement.
 */
import { hashPassword } from '../src/lib/clairmark/auth/password';
import {
  addSiteForOrg,
  createAccount,
  findUserByEmail,
  listSitesForOrg,
  startSiteAudit,
} from '../src/lib/clairmark/storage/account-repo';
import { readDb } from '../src/lib/clairmark/storage/json-store';
import { runAuditJob } from '../src/lib/clairmark/server/audit-service';

const DEMO_EMAIL = 'demo@clairmark.fr';
const DEMO_PASSWORD = 'Demo-Clairmark-2026!';
const DEMO_NAME = 'Demo Clairmark';
const DEMO_SITES = ['https://linear.app', 'https://plausible.io'];

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.CLAIRMARK_SEED_DEMO !== '1') {
    console.error(
      'Refus : NODE_ENV=production. Pour créer le compte de démonstration sur un serveur de démo, relancez avec CLAIRMARK_SEED_DEMO=1.',
    );
    process.exit(1);
  }

  const existing = await findUserByEmail(DEMO_EMAIL);
  if (existing) {
    console.log(`Compte de démonstration déjà présent : ${DEMO_EMAIL}`);
  } else {
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    const created = await createAccount({ name: DEMO_NAME, email: DEMO_EMAIL, passwordHash });
    if (!created.ok) {
      console.error(`Création impossible : ${created.message}`);
      process.exit(1);
    }
    console.log(`Compte créé : ${DEMO_EMAIL} (rôle ${created.account.user.role})`);
  }

  const db = await readDb();
  const user = db.users.find((u) => u.email === DEMO_EMAIL);
  const org = db.organizations.find((o) => o.ownerUserId === user?.id);
  if (!user || !org) {
    console.error('Compte de démonstration introuvable après création.');
    process.exit(1);
  }

  for (const url of DEMO_SITES) {
    let sites = await listSitesForOrg(org.id);
    const domain = new URL(url).hostname.replace(/^www\./, '');
    let site = sites.find((s) => s.site.domain === domain)?.site;
    if (!site) {
      const added = await addSiteForOrg({ orgId: org.id, rawUrl: url });
      if (!added.ok) {
        console.error(`Ajout du site ${url} impossible : ${added.message}`);
        process.exit(1);
      }
      site = added.site;
      console.log(`Site ajouté : ${site.domain}`);
    }

    const current = await readDb();
    const done = current.audits.find(
      (a) => a.siteId === site!.id && a.status === 'termine' && a.score !== null,
    );
    if (done) {
      console.log(`Audit déjà terminé pour ${domain} : ${done.score}/100 (${done.id})`);
      continue;
    }

    // Un audit en attente/en cours a pu rester d'une exécution interrompue : on le relance.
    sites = await listSitesForOrg(org.id);
    void sites;
    const active = current.audits.find(
      (a) => a.siteId === site!.id && (a.status === 'en_attente' || a.status === 'en_cours'),
    );
    let auditId: string;
    if (active) {
      auditId = active.id;
      console.log(`Reprise de l'audit ${auditId} pour ${domain}…`);
    } else {
      const started = await startSiteAudit({ orgId: org.id, siteId: site.id });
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
