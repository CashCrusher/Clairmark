# Déploiement de Clairmark

Clairmark tourne dans **un seul processus Node 22** (`next start`) avec Chromium
pour le rendu des pages auditées. L'état persistant vit dans **Supabase** :

- **Supabase Auth** : comptes, mots de passe, sessions (cookies httpOnly gérés par
  `@supabase/ssr` et rafraîchis par `src/middleware.ts`). Aucun mot de passe n'est
  stocké par Clairmark.
- **Postgres Supabase** (pooler transaction, port 6543, `prepare: false`) : profils,
  organisations, sites, audits, constats, preuves, rapports, badges, abonnements,
  contestations, demandes de contact, checklists, journal admin. Chaque table porte
  les colonnes utiles (`domain`, `status`, `score`, dates…) et une colonne `data jsonb`
  avec l'entité complète (`supabase/migrations/0001_init.sql`).
- **Supabase Storage** : bucket public `captures` (lecture publique, écriture via la
  clé secrète). Chemin `auditId/fichier.png` ; `/captures/[...path]` redirige (307)
  vers l'URL publique du bucket. La route et les images restent donc stables.

Le dossier `public/` de l'image reste en lecture seule : rien n'est écrit hors de
`CLAIRMARK_DATA_DIR` au runtime. Le fichier JSON local n'est plus lu ni écrit
quand `DATABASE_URL` est configuré (repli pour les tests unitaires uniquement).

## Variables d'environnement

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `CLAIRMARK_BASE_URL` | **oui en production** | URL publique de l'application (https://…), utilisée pour les liens de rapport, badges, images Open Graph, redirections et le lien de réinitialisation de mot de passe. `NEXT_PUBLIC_APP_URL` reste accepté comme ancien nom. |
| `NEXT_PUBLIC_SUPABASE_URL` | **oui** | URL du projet Supabase (`https://<ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **oui** | Clé publiable Supabase (navigateur + serveur pour l'auth). Ancien nom accepté : `NEXT_PUBLIC_SUPABASE_ANON_KEY`. |
| `SUPABASE_SECRET_KEY` | **oui** | Clé secrète Supabase (serveur uniquement) : upload/suppression des captures, suppression de compte (`auth.admin.deleteUser`). Ne doit jamais atteindre le navigateur. Ancien nom : `SUPABASE_SERVICE_ROLE_KEY`. |
| `DATABASE_URL` | **oui en production** | URL Postgres du pooler transaction (`…pooler.supabase.com:6543/postgres?sslmode=require`). Sans elle, repli fichier JSON local (tests). |
| `CLAIRMARK_ADMIN_EMAIL` | **oui pour l'admin** | E-mail(s) admin, séparés par des virgules. Un compte créé avec cet e-mail reçoit le rôle `admin`. Aucune interface d'auto-promotion. |
| `CLAIRMARK_DATA_DIR` | non (défaut `./data`) | Cache temporaire des captures avant envoi vers Storage (et dossier du fichier JSON en mode test). Dans Docker : `/app/data`. |
| `PORT` | non (défaut 3001) | Port d'écoute HTTP de `next start`. |
| `CLAIRMARK_AUDIT_CONCURRENCY` | non (défaut 1) | Audits exécutés en même temps. Laisser 1 sur une instance à 2 Go : les audits supplémentaires attendent en file et ne lancent pas un second Chromium. |
| `CLAIRMARK_RATE_LIMIT_IP_PER_HOUR` | non (défaut 5) | Audits anonymes par heure et par IP. |
| `CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN` | non (défaut 30) | Délai entre deux audits anonymes d'un même domaine (0 pour désactiver). |
| `CLAIRMARK_MAX_PAGES` | non (défaut 4) | Pages analysées au maximum par audit (plafond 10). |
| `CLAIRMARK_TRUST_PROXY` | non (défaut 0) | Mettre `1` uniquement derrière un reverse proxy de confiance pour lire `x-forwarded-for`. |
| `CLAIRMARK_SCREENSHOTS` | non (défaut 0) | Captures pleine page complémentaires (facultatif). |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `RESEND_API_KEY`, `EMAIL_FROM` | non | Intégrations futures, désactivées quand elles sont vides. |

Rien d'autre n'est requis ni codé en dur.

### Configuration du projet Supabase

1. **SQL Editor** ou connexion Postgres : appliquer `supabase/migrations/0001_init.sql`
   (tables + index + RLS sans policy + `revoke` anon/authenticated + bucket `captures`).
2. **Authentication → Providers → Email** : désactiver « Confirm email » (inscription =
   session immédiate). Le SMTP intégré est limité (quelques e-mails/heure) : c'est
   normal pour « Mot de passe oublié ». Ajouter un SMTP (Resend, Brevo…) pour la prod.
3. **Authentication → URL Configuration** : Site URL = `CLAIRMARK_BASE_URL` ;
   Redirect URLs = `https://<domaine>/auth/callback` (et `http://localhost:3001/auth/callback`
   pour le développement).
4. **Project Settings → API** : récupérer l'URL, la clé publiable et la clé secrète.
   **Connect** : récupérer la chaîne du pooler transaction (port 6543).
5. Ne pas accorder l'API Data aux nouvelles tables : tout passe par Postgres (RLS activé
   sans policy) ou la clé secrète côté serveur.

## Déployer sur Vercel

1. Importer `https://github.com/CashCrusher/Clairmark` (branche `main`).
2. Variables d'environnement (Production + Preview) : `CLAIRMARK_BASE_URL`,
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `CLAIRMARK_ADMIN_EMAIL`, et au besoin
   `CLAIRMARK_RATE_LIMIT_*`, `CLAIRMARK_MAX_PAGES`, `CLAIRMARK_AUDIT_CONCURRENCY`,
   `CLAIRMARK_TRUST_PROXY=1`.
3. Build : `npm run build` (par défaut). Les audits Playwright tournent dans la fonction
   serveur : vérifier que Chromium est disponible dans l'environnement d'exécution
   (sinon les captures et le moteur échouent ; préférer un hébergement conteneur pour
   les audits réels). Le rapport et les pages publiques fonctionnent sans Chromium.
4. Mettre à jour les Redirect URLs Supabase avec le domaine Vercel.

## Lancer avec Docker Compose

```bash
cp .env.example .env
# Renseigner CLAIRMARK_BASE_URL, les variables Supabase et CLAIRMARK_ADMIN_EMAIL
docker compose up --build
```

L'application écoute sur `http://localhost:3001` (ou `PORT`). La limite mémoire du
service est fixée à **2 Go** (`mem_limit: 2g`) : c'est le minimum conseillé pour Node +
un Chromium d'audit. Le volume `/app/data` ne sert plus que de cache local.

## Lancer sans Docker

```bash
npm ci
npx playwright install --with-deps chromium
npm run build
# Renseigner les variables Supabase (voir .env.example) puis :
npx next start -p 3001
```

Prérequis : Node 22, Chromium Playwright et ses bibliothèques système. Mettre
l'application derrière un reverse proxy HTTPS : les cookies de session sont
`Secure` en production.

## Reprendre un ancien fichier JSON

```bash
npm run db:import-json -- /chemin/vers/clairmark-db.json
```

Importe organisations, sites, audits, constats, preuves, rapports, badges,
contestations, demandes de contact et checklists dans Postgres (idempotent). Les
comptes doivent être recréés dans Supabase Auth (les mots de passe scrypt ne sont
pas transférables : utiliser « Mot de passe oublié »).

## Compte de démonstration

```bash
npm run seed:demo
```

Le script crée, s'il est absent, le compte `demo@clairmark.fr` dans Supabase Auth
(rôle membre, non admin) avec deux sites réels déjà audités, puis affiche l'e-mail
et le mot de passe en clair. Il refuse de tourner en production sans
`CLAIRMARK_SEED_DEMO=1`.

## Sauvegarder et restaurer

- **Données** : sauvegardes automatiques Supabase (Database → Backups) ou
  `pg_dump "$DATABASE_URL" --schema=public`.
- **Captures** : bucket Storage `captures` (console Supabase ou API Storage).
- **Auth** : gérée par Supabase (Authentication → Users).

## Limites connues

- **Latence Supabase** : depuis un serveur distant, chaque écriture coûte un
  aller-retour (~0,2–1 s). Les mutations sont groupées par table dans une transaction
  unique ; un audit écrit d'abord sa progression (au plus une fois par seconde) puis
  son résultat complet en une transaction.
- **Stockage des captures** : bucket public en lecture (comme le rapport public) ;
  l'URL n'est pas devinable sans l'identifiant d'audit, mais toute personne qui la
  connaît peut lire l'image. Les écritures passent uniquement par la clé secrète.
- **Limitation de débit en mémoire de processus** : elle se réinitialise au
  redémarrage et n'est pas partagée entre instances (les limites Supabase Auth
  s'ajoutent pour l'authentification).
- **Un audit à la fois par défaut** (2 Go de mémoire conseillés). Un audit prend
  quelques secondes à quelques dizaines de secondes.
- **Vercel** : les fonctions serverless ont une durée d'exécution limitée et
  n'embarquent pas Chromium par défaut ; les audits longs et captures sont plus
  fiables sur un conteneur (Docker/Fly/Railway) qui garde le même code et Supabase.
- E-mail transactionnel (Resend) et paiement (Stripe) ne sont pas branchés.
