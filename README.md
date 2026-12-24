# Clairmark — socle (chantier 1)

> Voyez ce qui freine la confiance, puis prouvez vos progrès.

SaaS Clairmark : Next.js 15 (App Router) + TypeScript, avec **Supabase** pour l'authentification, la base
Postgres et le stockage des captures. Il contient le design system, la grille de score v4, le moteur d'audit
d'URL par règles, le parcours d'essai (`/audit` → `/audit/[id]`), l'exemple de rapport, le rapport public et
le badge SVG daté.

## Commandes

```bash
npm install
cp .env.example .env.local      # facultatif : tout fonctionne sans variable
npm run dev                     # http://localhost:3001
npm run build && npm run start  # production locale
npm run lint
npm run typecheck
npm test                        # Vitest : grille, moteur (3 sites HTML), SSRF, robots.txt, auth/quotas/RGPD (stockage JSON local)
npm run db:import-json -- fichier.json  # importe un ancien clairmark-db.json dans Postgres
npm run test:cleanup            # supprime les comptes et demandes de contact de test (Supabase)
npm run verify:ui               # Playwright : captures 390/1280 px + parcours complet (serveur lancé)
node scripts/verify-app.mjs     # Playwright : parcours réel de l'espace client /app (serveur lancé, voir ci-dessous)
node scripts/verify-public.mjs  # Playwright : crawl des pages publiques, 404, débordements, contact
node scripts/verify-step6.mjs   # Playwright : admin, contestations, rapport non verrouillé, plan reporté, partage
node scripts/verify-polish.mjs  # Playwright : revue 390/1280 px, captures finales, LCP/JS/requêtes, audit en échec
npm run seed:demo               # compte de démonstration (demo@clairmark.fr) avec deux sites déjà audités
```

`verify-app.mjs` a besoin d'un serveur lancé avec `CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN=0` (deux audits successifs
du même site de test, `example.com` par défaut) et `CLAIRMARK_RATE_LIMIT_IP_PER_HOUR=100`. Il crée un compte jetable
`e2e-<horodatage>@example.fr`, écrit 10 captures `shots/app-*.png` (390 px et 1280 px) et vérifie le parcours complet :
inscription → ajout de site → audit → rapport public et badge SVG → case du plan d'action cochée et rechargée →
relance (anti-double-clic, progression réelle) → historique, courbe et comparaison → déconnexion → connexion avec
retour à la page demandée → audit toujours présent → suppression du compte → plus aucun accès.

`verify-step6.mjs` attend un serveur lancé avec `CLAIRMARK_ADMIN_EMAIL=admin-e2e@example.fr`,
`CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN=0`, `CLAIRMARK_RATE_LIMIT_IP_PER_HOUR=200` et
`NEXT_PUBLIC_APP_URL=http://localhost:3001`. Il vérifie : `/admin` en 404 (anonyme et compte normal), le rapport complet
non verrouillé, la case du plan d'action conservée avec sa date après relance, le message LinkedIn copié depuis les vrais
freins, la contestation envoyée depuis un rapport public puis traitée en admin (re-audit → bandeau maintenu → corrigée →
bandeau retiré, nouvelle version signalée), la suppression d'audit avec confirmation, les demandes lues/traitées, la
grille en lecture seule, l'image OG 1200×630 et les balises meta de `/rapport/[id]`, `/audit/[id]`, `/badge/[id]` et `/`.

`npm run verify:ui` attend le serveur sur `http://localhost:3001` (ou `BASE_URL`), accepte `AUDIT_ID=aud_…`
et écrit ses captures dans `shots/`. Playwright est une dépendance de développement ; si le navigateur manque :
`npx playwright install chromium`.

`verify-polish.mjs` suppose le serveur sur `http://localhost:3001` avec `CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN=0`
et `CLAIRMARK_RATE_LIMIT_IP_PER_HOUR=200`, et le compte de démonstration créé (`npm run seed:demo`). Il parcourt les
pages publiques, l'espace client et l'admin à 1280 et 390 px, mesure LCP / poids JS / nombre de requêtes, vérifie
qu'un audit impossible (`x.com`, robots.txt interdit) laisse un état propre (score nul, message clair, relance,
rapport public en 404) et écrit `shots/final-*.png` ainsi que `shots/step7-polish.json`.

## Mise en ligne

- `Dockerfile` : Node 22, Chromium Playwright et dépendances système, `PLAYWRIGHT_BROWSERS_PATH=/ms-playwright`,
  utilisateur non root (uid 10001), `next start` sur `$PORT`, volume `/app/data`.
- `docker-compose.yml` : build local, port `3001`, volume nommé `clairmark-data`, limite 2 Go, redémarrage auto.
- `docs/deploiement.md` : variables d'environnement Supabase, configuration du projet, déploiement Vercel
  (limites Hobby 300 s / 2 Go / 250 Mo, `@sparticuz/chromium`, budget de temps, vérifié / reste à vérifier),
  import JSON, sauvegarde/restauration, limites connues.
- `vercel.json` : `maxDuration: 300` sur les routes qui lancent un audit et les pages à action serveur
  (la mémoire est fixée à 2 Go par le plan Hobby, non configurable). Sur Vercel, l'audit s'exécute dans la
  requête (240 s de budget, 3 pages max) ; en local il reste en arrière-plan.
- Les données vivent dans Supabase : Auth (comptes, cookies httpOnly), Postgres (`DATABASE_URL`, pooler 6543,
  `prepare: false`), Storage (bucket public `captures`, chemin `auditId/fichier.png`). `/captures/[...path]` redirige
  vers l'URL publique du bucket. `CLAIRMARK_DATA_DIR` ne sert que de cache local / repli de test.
- Schéma : `supabase/migrations/0001_init.sql` (15 tables + bucket `captures`).
- Après un build local, lancer `docker compose up --build` (non exécuté dans l'environnement de développement sans Docker).

## Structure

```
src/app/                     Pages et routes (App Router)
  page.tsx                   Accueil : promesse, champ URL, audit réel linear.app (74/100, frein, capture), registre des
                             piliers, étapes, bande preuve réelle, badge
  audit/page.tsx             Formulaire + écran d'analyse (démarre l'audit depuis ?url=…)
  audit/[id]/page.tsx        Rapport complet public (aucun verrou) : score, 7 piliers, 23 critères, preuves,
                             plan d'action, badge, et CTA de rattachement pour un visiteur sans compte
  admin/                     Administration (layout 404 pour tout non-admin) : tableau de bord, audits
                             (filtres, relance, suppression), sites, demandes, contestations, grille en lecture seule
  rapport/[id]/opengraph-image.tsx  Image OG/Twitter 1200×630 par rapport (next/og, cache 1 h)
  rapport/[id]/contestation/ Formulaire de contestation d'un constat (CSRF + limitation de débit)
  opengraph-image.tsx        Image OG/Twitter de l'accueil
  (auth)/connexion/          Connexion (retour à la page demandée via ?next=)
  (auth)/inscription/        Inscription e-mail + mot de passe (et rattachement d'un audit via ?rattacher=)
  (auth)/mot-de-passe-oublie/        Demande de lien (jeton 30 min stocké côté serveur, aucun e-mail envoyé)
  (auth)/reinitialiser-mot-de-passe/ Nouveau mot de passe via jeton à usage unique
  app/                       Espace client protégé : layout (session + navigation), loading (squelette),
                             page.tsx (Mes sites : quota, ajout, tableau, relance), sites/[id] (score, piliers,
                             plan d'action persisté, historique + courbe + comparaison), compte, aide
  api/app/…                  Routes internes de l'espace : relance d'audit et case du plan d'action (CSRF)
  rapport/[id]/page.tsx      Rapport public complet (cible du badge)
  exemple-de-rapport/        Rapport complet type (statique, site fictif, 84/100)
  badge/[id]/page.tsx        Aperçu du badge en mode sombre + code à intégrer
  badge/[id]/svg/route.ts    Image SVG du badge (neutre, datée, « à actualiser » après 90 jours)
  api/audit/route.ts         POST { url } → { id } (interne au parcours, pas une API publique)
  api/audit/[id]/route.ts    GET état + progression pour l'écran d'analyse
  auth/callback/route.ts     Échange code/OTP Supabase (réinitialisation de mot de passe) puis redirige `next`
  captures/[...path]/route.ts  Redirige (307) vers l'URL publique Storage ; repli disque local en mode test
  globals.css                Design system (tokens couleur, typo, composants ; Inter Display + JetBrains Mono pour les données)
src/components/              Logo, Button, Card, Field, ScoreRing, ScoreBadge, EvidenceList,
                             ProgressBar, AuditLauncher, CriterionRow, SubscoreBars, BrakeCard,
                             ReportView, DisputeForm, AdminNav, AdminForms, SiteHeader/SiteFooter
src/lib/clairmark/
  grid.ts                    Grille v2 archivée (23.12.2026) : 5 piliers pondérés 29/26/15/16/14, 21 critères, plancher 40 si preuve nominative (non modifiée)
  grid-v4.ts                 Grille active v4 (24.12.2026) : 7 piliers pondérés 18/26/14/10/9/11/12 (poids adaptés au type de site), 23 critères orientés confiance et qualité ; grid-v3.ts et grid.ts restent archivées mise en page 2 pts
  grid-registry.ts           Relecture des audits historiques v2 + grille en vigueur
  scoring.ts                 Seuils, libellés, sous-scores, 3 freins, dates, texte du badge
  domain.ts                  Schéma de données complet (utilisateur, organisation, site, audit,
                             constat, preuve, version de grille, rapport, badge, abonnement, contestation)
  badge-svg.ts               Rendu SVG pur du badge
  example.ts                 Rapport d'exemple statique (vraie grille, vrai calcul)
  real-example.ts            Audit réel affiché sur l'accueil (linear.app, 74/100, frein et capture réels)
  env.ts                     Drapeaux d'intégration (toutes désactivées par défaut)
  steps.ts                   Étapes d'analyse (client-sûr)
    engine/engine.ts                runAudit(url) : orchestration, 4 pages max, erreurs claires, budget de temps (deadlineAt)
  engine/browser.ts              Lancement du navigateur : Chromium Playwright en local, @sparticuz/chromium sur Vercel
  engine/render.ts               Rendu mobile 390×844 + bureau 1280×800, SSRF, captures de preuve
    rules.ts                 Les 18 règles (preuve, exemple de correction, preuve attendue)
    signals.ts               Détection HTML : témoignages, logos, notes, vidéos, dates, CTA
    html.ts                  Parsing (cheerio), texte visible, résolution de liens
    safe-fetch.ts            Récupération sûre : SSRF, DNS, redirections, timeout, taille max
    url.ts                   Validation d'URL et refus des hôtes/IP internes
    robots.ts                Lecture de robots.txt
    screenshots.ts           Captures Playwright facultatives (CLAIRMARK_SCREENSHOTS=1)
  plans.ts                   Offres et quotas (gratuit : 3 sites, rapport complet ; PRO_LATER : limites annoncées pour Pro)
  history.ts                 Comparaison honnête de deux audits (critères communs à la grille seulement) + série de scores
  share.ts                   Message LinkedIn court construit depuis le score, le libellé et le premier frein réel
  og.tsx                     Gabarits JSX de l'image Open Graph / Twitter (rapport et accueil)
  auth/password.ts           Règles de mot de passe uniquement (8 caractères minimum) : aucun mot de passe stocké
  auth/session.ts            Contexte Supabase Auth (getAuthContext), rattachement profil/organisation
  auth/csrf.ts               Jeton CSRF double soumission (cookie cm_csrf posé par middleware.ts + champ/en-tête)
  auth/rate-limit.ts         Limitation de débit en mémoire (inscription, connexion, mot de passe oublié : IP et compte)
  supabase/server.ts         Clients Supabase serveur (session cookies httpOnly) et admin (clé secrète)
  supabase/middleware.ts     Rafraîchissement de session Supabase (@supabase/ssr) appelé par middleware.ts
  storage/pg.ts              Pool postgres.js (prepare: false, pool limité, ssl) + transaction
  storage/json-store.ts      Postgres en production (une requête json_agg en lecture, transaction verrouillée et upserts
                             groupés par table en écriture) ; repli fichier JSON local pour les tests uniquement
  storage/supabase-storage.ts Envoi/suppression/liste des captures dans le bucket Supabase Storage `captures`
  storage/repo.ts            Dépôt : audits, constats, preuves, rapports, badges, limites
  storage/account-repo.ts    Comptes (profil Supabase, rôle admin via CLAIRMARK_ADMIN_EMAIL), sites (quota,
                             normalisation), relance d'audit, rattachement d'audit anonyme, plan d'action rattaché au site
                             (reporté sur les relances, date de cochage conservée), suppression de compte en cascade (RGPD)
  storage/admin-repo.ts      Statistiques admin, liste/filtres d'audits, relance/suppression admin, sites, demandes,
                             contestations (création, détail avec preuve, clôture journalisée, re-audit = nouvelle version)
  server/                    Service d'audit (job en arrière-plan, file d'attente CLAIRMARK_AUDIT_CONCURRENCY), actions
                             serveur (auth, compte, site, contestations, admin), vue rapport
  api/admin/…                Routes internes admin : relance d'audit, suppression (DELETE), statut d'une demande (PATCH)
src/middleware.ts            Pose le cookie CSRF et redirige /app vers /connexion?next=… sans cookie de session
src/fonts/                   Inter Variable, Inter Display, JetBrains Mono (OFL, licences incluses)
tests/                       Tests Vitest et fixtures HTML (good, medium, empty) ; tests/auth.test.ts pour les
                             sessions, quotas, rattachement, protection des routes, CSRF, suppression de compte
scripts/verify-ui.mjs        Vérification Playwright (rendu + parcours public)
scripts/verify-app.mjs       Vérification Playwright de l'espace client /app (parcours complet + 10 captures)
scripts/verify-step6.mjs     Vérification Playwright de l'étape 6 (admin, contestations, partage, OG)
scripts/verify-polish.mjs    Vérification Playwright de l'étape 7 (design 390/1280, perf, audit en échec, captures)
scripts/seed-demo.ts/.mjs    Compte de démonstration (npm run seed:demo)
Dockerfile, docker-compose.yml, docs/deploiement.md  Déploiement mono-instance et sauvegarde
supabase/migrations/         0001_init.sql : 15 tables + bucket `captures` (RLS sans policy, accès Postgres serveur)
data/                        Cache local / repli de test uniquement (ignoré par git)
```

## Points de branchement pour la suite

- **Grille** : importer `CRITERIA`, `PILLARS`, `GRID_LABEL` depuis `src/lib/clairmark/grid-v4.ts` pour la grille active ; `src/lib/clairmark/grid.ts` (v2) reste intact pour l'historique et `src/lib/clairmark/grid-registry.ts` sert à relire les audits v2.
  Ne pas modifier les `id` existants ; toute évolution = nouvelle version datée (`grid-v4.ts`) et nouveau `gridVersion` sur l'audit.
- **Moteur** : `runAudit({ url, now, onProgress })` dans `engine/engine.ts` retourne
  `{ ok: true, outcome }` ou `{ ok: false, error: { code, message } }`. Testable hors réseau via `transport`/`lookup`.
  Règles dans `engine/rules.ts`, détection dans `engine/signals.ts`.
- **Score** : `summarizeScore`, `topBrakes`, `bandForScore`, `badgeText` dans `scoring.ts`.
- **Stockage** : `storage/repo.ts` expose `createAuditWithLimit`, `getAuditDetails`, `saveAuditResult`…
  Pour Supabase : réécrire ces fonctions avec le même contrat ; les types de `domain.ts` sont déjà normalisés
  (`audits`, `findings`, `evidence`, `reports`, `badges`, `rateLimitEvents`). `users`, `organizations`,
  `subscriptions`, `disputes` existent dans le schéma mais ne sont pas encore écrits.
- **Stripe** (offre Pro : plus de 3 sites, audits illimités, suivi automatique, comparatif concurrents, export PDF) :
  `env.ts` (`flags.stripe`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_*`). Le rapport complet est toujours gratuit et
  `Report.fullAccess` vaut `true` à la création ; les limites Pro sont listées dans `plans.ts` (`PRO_LATER`). À brancher
  avec un webhook qui passe `Organization.plan` à `pro` et crée un `Subscription`.
- **E-mails** : `env.ts` (`flags.email`, `RESEND_API_KEY`, `EMAIL_FROM`). Appeler l'envoi à la fin de
  `runAuditJob` (`src/lib/clairmark/server/audit-service.ts`).
- **Auth / Supabase** : en place (`@supabase/ssr`, `auth/session.ts`). Le rôle admin vient de `CLAIRMARK_ADMIN_EMAIL`.
- **Captures** : envoyées dans le bucket Supabase `captures` après chaque audit (`audit-service.ts`) et servies via
  `/captures/...` → URL publique. `CLAIRMARK_SCREENSHOTS=1` ajoute des captures pleine page.

## Limites connues

- **Supabase** : Auth (cookies httpOnly rafraîchis par le middleware), Postgres (pooler transaction 6543, `prepare: false`),
  Storage (bucket public `captures`). La limitation de débit applicative reste en mémoire de processus ; les limites
  Supabase Auth s'y ajoutent. Les tests unitaires utilisent le repli JSON local (`CLAIRMARK_STORAGE=json`).
- **E-mail** : « Mot de passe oublié » envoie un e-mail via Supabase Auth (SMTP intégré limité ; brancher un SMTP
  dédié pour la production). Les autres e-mails (rapport prêt…) ne sont pas branchés.
- **Paiement non branché** : le champ `Organization.plan` et les quotas (`plans.ts`) sont en place (gratuit = 3 sites),
  mais aucune souscription ni débit n'est possible : les limites Pro (plus de 3 sites, audits illimités, suivi
  automatique, comparatif concurrents, export PDF) sont affichées « prévu sur l'offre Pro » / « paiement bientôt
  disponible ». Le rapport complet, lui, n'est jamais verrouillé, avec ou sans compte.
- **Administration** : le rôle `admin` est attribué à la création du compte si l'e-mail figure dans
  `CLAIRMARK_ADMIN_EMAIL` (liste séparée par des virgules) ; aucune interface d'auto-promotion. Les pages `/admin`
  répondent 404 pour tout autre visiteur. Les contestations ne modifient jamais le rapport publié : un re-audit crée
  une nouvelle version, et le rapport d'origine affiche un bandeau tant que la contestation est ouverte.
- **Images OG** : générées à la demande par `next/og` (1200×630, cache `max-age=3600`), sans police externe.
- L'analyse lit le HTML servi (pas de rendu JavaScript) ; les sites entièrement rendus côté client obtiennent un score bas.
- Détection par heuristiques (blockquotes, classes `testimonial`/`review`/`quote`…, sections « ils nous parlent ») :
  les mises en page inhabituelles peuvent échapper aux règles.
- 4 pages lues au maximum (accueil + 3 pages utiles). Les critères dont la page n'a pas été lue reçoivent une note partielle
  quand un lien valide existe, jamais une preuve inventée.
- La limite par IP utilise `x-forwarded-for` seulement si `CLAIRMARK_TRUST_PROXY=1` (derrière un proxy de confiance).
- Le badge public et le rapport public ne sont pas indexés (pas de SEO tant que le produit n'est pas validé).
- Les navigateurs Playwright ne sont pas installés par `npm install` ; `verify:ui` et les captures d'écran
  nécessitent `npx playwright install chromium`.
- La couleur de marque sarcelle `#0E8C87` ne passe pas AA pour du texte courant : le design system utilise
  `--cm-teal-strong` (`#0B6F6B`) pour les liens et boutons, et garde `#0E8C87` pour les traits, icônes et grandes surfaces.
