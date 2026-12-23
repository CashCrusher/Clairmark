# Déploiement de Clairmark

Clairmark tourne dans **un seul processus Node 22** (`next start`) avec Chromium
pour le rendu des pages auditées. Tout l'état persistant vit dans **un seul
volume** monté sur `CLAIRMARK_DATA_DIR` (`/app/data` dans l'image Docker) :

- `clairmark-db.json` : base JSON (comptes, sites, audits, rapports, contestations…) ;
- `captures/` : captures de preuve PNG, servies par `/captures/...`.

Le dossier `public/` de l'image reste en lecture seule : rien n'est écrit hors
du volume au runtime.

## Variables d'environnement

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `CLAIRMARK_BASE_URL` | **oui en production** | URL publique de l'application (https://…), utilisée pour les liens de rapport, badges, images Open Graph et redirections. `NEXT_PUBLIC_APP_URL` reste accepté comme ancien nom. |
| `CLAIRMARK_SESSION_SECRET` | **oui en production** | Secret de signature des sessions (HMAC-SHA256 du jeton stocké). Chaîne longue aléatoire, par exemple `openssl rand -hex 32`. Le changer déconnecte toutes les sessions. |
| `CLAIRMARK_ADMIN_EMAIL` | **oui pour l'admin** | E-mail(s) admin, séparés par des virgules. Un compte créé avec cet e-mail reçoit le rôle `admin`. Aucune interface d'auto-promotion. |
| `CLAIRMARK_DATA_DIR` | oui (défaut `./data`) | Chemin de la base JSON et des captures. Dans Docker : `/app/data`. |
| `PORT` | non (défaut 3001) | Port d'écoute HTTP de `next start`. |
| `CLAIRMARK_AUDIT_CONCURRENCY` | non (défaut 1) | Audits exécutés en même temps. Laisser 1 sur une instance à 2 Go : les audits supplémentaires attendent en file et ne lancent pas un second Chromium. |
| `CLAIRMARK_RATE_LIMIT_IP_PER_HOUR` | non (défaut 5) | Audits anonymes par heure et par IP. |
| `CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN` | non (défaut 30) | Délai entre deux audits anonymes d'un même domaine (0 pour désactiver). |
| `CLAIRMARK_MAX_PAGES` | non (défaut 4) | Pages analysées au maximum par audit (plafond 10). |
| `CLAIRMARK_TRUST_PROXY` | non (défaut 0) | Mettre `1` uniquement derrière un reverse proxy de confiance pour lire `x-forwarded-for`. |
| `CLAIRMARK_SCREENSHOTS` | non (défaut 0) | Captures pleine page complémentaires (facultatif). |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `RESEND_API_KEY`, `EMAIL_FROM` | non | Intégrations futures, désactivées quand elles sont vides. |

Rien d'autre n'est requis ni codé en dur : le serveur démarre sans clé externe.

## Lancer avec Docker Compose

```bash
cp .env.example .env
# Renseigner CLAIRMARK_BASE_URL, CLAIRMARK_SESSION_SECRET, CLAIRMARK_ADMIN_EMAIL
docker compose up --build
```

L'application écoute sur `http://localhost:3001` (ou `PORT`). Le volume nommé
`clairmark-data` est monté sur `/app/data`. La limite mémoire du service est
fixée à **2 Go** (`mem_limit: 2g`) : c'est le minimum conseillé pour Node +
un Chromium d'audit. Mesure locale sur un audit réel : pic à environ 1,9 Go
pour l'ensemble du processus (dont ~1,2 Go pour l'arbre Chromium), puis retour
vers 0,3–0,7 Go au repos. Sur des pages très riches, prévoir 2,5 à 3 Go de
marge ; la file d'attente (`CLAIRMARK_AUDIT_CONCURRENCY=1`) empêche deux
Chromium simultanés.

## Lancer sans Docker

```bash
npm ci
npx playwright install --with-deps chromium
npm run build
CLAIRMARK_BASE_URL=https://exemple.fr \
CLAIRMARK_SESSION_SECRET="$(openssl rand -hex 32)" \
CLAIRMARK_ADMIN_EMAIL=vous@exemple.fr \
CLAIRMARK_DATA_DIR=/var/lib/clairmark \
PORT=3001 \
npx next start -p "$PORT"
```

Prérequis : Node 22, Chromium Playwright et ses bibliothèques système. Mettre
l'application derrière un reverse proxy HTTPS : les cookies de session sont
`Secure`, donc le navigateur ne les envoie qu'en HTTPS (hors développement local).

## Compte de démonstration

```bash
npm run seed:demo
```

Le script crée, s'il est absent, le compte `demo@clairmark.fr` (rôle membre, non
admin) avec deux sites réels déjà audités et un audit terminé chacun, puis
affiche l'e-mail et le mot de passe en clair. Il refuse de tourner en production
sans `CLAIRMARK_SEED_DEMO=1`. Il n'est jamais appelé automatiquement au
démarrage. Dans Docker : `docker compose exec clairmark npm run seed:demo`.

## Sauvegarder et restaurer

Tout l'état tient dans le volume `/app/data` (base JSON + captures). Pour une
sauvegarde à chaud, copiez le fichier JSON et le dossier des captures :

```bash
# Avec Docker Compose (volume clairmark-data)
docker compose cp clairmark:/app/data ./sauvegarde-clairmark
# ou depuis l'hôte si vous montez un dossier local :
#   cp -a /var/lib/clairmark ./sauvegarde-clairmark

# Restauration : arrêter le service, remettre les fichiers, redémarrer
docker compose stop clairmark
docker compose cp ./sauvegarde-clairmark/. clairmark:/app/data/
docker compose start clairmark
```

`clairmark-db.json` est écrit de façon atomique (fichier temporaire puis
renommage) : une copie du fichier est toujours cohérente. Sauvegardez avant
chaque mise à jour de l'image.

## Limites connues

- **Stockage JSON mono-instance.** Un seul processus Node peut écrire la base
  (accès sérialisés en mémoire). Ne lancez pas plusieurs réplicas derrière un
  répartiteur de charge : ils s’écraseraient mutuellement. À remplacer par
  PostgreSQL (et un stockage objet pour les captures) avant une vraie montée en
  charge ou un déploiement multi-instances.
- La limitation de débit des formulaires d'authentification et des
  contestations est en mémoire de processus : elle se réinitialise au
  redémarrage et n'est pas partagée entre instances.
- Un audit à la fois par défaut (2 Go de mémoire conseillés). Un audit prend
  quelques secondes à quelques dizaines de secondes ; la file d'attente évite
  deux Chromium simultanés.
- Les captures de preuve sont servies publiquement par `/captures/...` lorsqu'on
  connaît l'identifiant d'audit et le nom du fichier, comme le rapport public.
- E-mail, paiement et Supabase ne sont pas branchés (variables présentes mais
  inactives).
