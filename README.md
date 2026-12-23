# Clairmark — socle (chantier 1)

> Voyez ce qui freine la confiance, puis prouvez vos progrès.

Socle du SaaS Clairmark : Next.js 15 (App Router) + TypeScript, sans service payant ni compte externe.
Il contient le design system, la grille de score v1, le moteur d'audit d'URL par règles, le parcours d'essai
(`/audit` → `/audit/[id]`), l'exemple de rapport, le rapport public et le badge SVG daté.

## Commandes

```bash
npm install
cp .env.example .env.local      # facultatif : tout fonctionne sans variable
npm run dev                     # http://localhost:3001
npm run build && npm run start  # production locale
npm run lint
npm run typecheck
npm test                        # Vitest : grille, moteur (3 sites HTML), SSRF, robots.txt
npm run verify:ui               # Playwright : captures 390/1280 px + parcours complet (serveur lancé)
```

`npm run verify:ui` attend le serveur sur `http://localhost:3001` (ou `BASE_URL`), accepte `AUDIT_ID=aud_…`
et écrit ses captures dans `shots/`. Playwright est une dépendance de développement ; si le navigateur manque :
`npx playwright install chromium`.

## Structure

```
src/app/                     Pages et routes (App Router)
  page.tsx                   Accueil : promesse, champ URL, 5 piliers, exemple de score, badge
  audit/page.tsx             Formulaire + écran d'analyse (démarre l'audit depuis ?url=…)
  audit/[id]/page.tsx        Résultat gratuit : score, 5 sous-scores, 3 freins, reste verrouillé, badge
  rapport/[id]/page.tsx      Rapport public complet (cible du badge)
  exemple-de-rapport/        Rapport complet type (statique, site fictif, 84/100)
  badge/[id]/page.tsx        Aperçu du badge en mode sombre + code à intégrer
  badge/[id]/svg/route.ts    Image SVG du badge (neutre, datée, « à actualiser » après 90 jours)
  api/audit/route.ts         POST { url } → { id } (interne au parcours, pas une API publique)
  api/audit/[id]/route.ts    GET état + progression pour l'écran d'analyse
  globals.css                Design system (tokens couleur, typo, composants)
src/components/              Logo, Button, Card, Field, ScoreRing, ScoreBadge, EvidenceList,
                             ProgressBar, AuditLauncher, CriterionRow, SubscoreBars, BrakeCard,
                             ReportView, LockedPreview, SiteHeader/SiteFooter
src/lib/clairmark/
  grid.ts                    Grille v1 datée (22.12.2026) : 5 piliers × 20 pts, 18 critères
  scoring.ts                 Seuils, libellés, sous-scores, 3 freins, dates, texte du badge
  domain.ts                  Schéma de données complet (utilisateur, organisation, site, audit,
                             constat, preuve, version de grille, rapport, badge, abonnement, contestation)
  badge-svg.ts               Rendu SVG pur du badge
  example.ts                 Rapport d'exemple statique (vraie grille, vrai calcul)
  env.ts                     Drapeaux d'intégration (toutes désactivées par défaut)
  steps.ts                   Étapes d'analyse (client-sûr)
  engine/
    engine.ts                runAudit(url) : orchestration, 4 pages max, erreurs claires
    rules.ts                 Les 18 règles (preuve, exemple de correction, preuve attendue)
    signals.ts               Détection HTML : témoignages, logos, notes, vidéos, dates, CTA
    html.ts                  Parsing (cheerio), texte visible, résolution de liens
    safe-fetch.ts            Récupération sûre : SSRF, DNS, redirections, timeout, taille max
    url.ts                   Validation d'URL et refus des hôtes/IP internes
    robots.ts                Lecture de robots.txt
    screenshots.ts           Captures Playwright facultatives (CLAIRMARK_SCREENSHOTS=1)
  storage/json-store.ts      Fichier JSON unique, écriture atomique, accès sérialisés
  storage/repo.ts            Dépôt : audits, constats, preuves, rapports, badges, limites
  server/                    Service d'audit (job en arrière-plan) + vue rapport
src/fonts/                   Inter Variable + Inter Display (OFL, licence incluse)
tests/                       Tests Vitest et fixtures HTML (good, medium, empty)
scripts/verify-ui.mjs        Vérification Playwright (rendu + parcours)
data/                        Base JSON locale (créée au 1er audit, ignorée par git)
```

## Points de branchement pour la suite

- **Grille** : importer `GRID_V1`, `CRITERIA`, `GRID_LABEL` depuis `src/lib/clairmark/grid.ts`.
  Ne pas modifier les `id` existants ; toute évolution = nouvelle version datée (`grid-v2.ts`) et nouveau `gridVersion` sur l'audit.
- **Moteur** : `runAudit({ url, now, onProgress })` dans `engine/engine.ts` retourne
  `{ ok: true, outcome }` ou `{ ok: false, error: { code, message } }`. Testable hors réseau via `transport`/`lookup`.
  Règles dans `engine/rules.ts`, détection dans `engine/signals.ts`.
- **Score** : `summarizeScore`, `topBrakes`, `bandForScore`, `badgeText` dans `scoring.ts`.
- **Stockage** : `storage/repo.ts` expose `createAuditWithLimit`, `getAuditDetails`, `saveAuditResult`…
  Pour Supabase : réécrire ces fonctions avec le même contrat ; les types de `domain.ts` sont déjà normalisés
  (`audits`, `findings`, `evidence`, `reports`, `badges`, `rateLimitEvents`). `users`, `organizations`,
  `subscriptions`, `disputes` existent dans le schéma mais ne sont pas encore écrits.
- **Stripe** (déblocage du rapport complet) : `env.ts` (`flags.stripe`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_*`).
  Le verrou est `LockedPreview` dans `src/app/audit/[id]/page.tsx` + `Report.fullAccess` ; à brancher avec un
  webhook qui passe `fullAccess` à `true` et crée un `Subscription`.
- **E-mails** : `env.ts` (`flags.email`, `RESEND_API_KEY`, `EMAIL_FROM`). Appeler l'envoi à la fin de
  `runAuditJob` (`src/lib/clairmark/server/audit-service.ts`).
- **Auth / Supabase** : `env.ts` (`flags.supabase`). Remplacer `clientIpFromHeaders` par la session utilisateur,
  rattacher `Audit.organizationId` et `Site.organizationId`.
- **Captures** : `engine/screenshots.ts`, activer avec `CLAIRMARK_SCREENSHOTS=1`. Les images vont dans
  `public/captures/<auditId>/` et sont listées dans le rapport ; à déplacer vers Supabase Storage en production.

## Limites connues

- Stockage JSON local : un seul processus, non partagé entre instances (à remplacer par Supabase pour un déploiement multi-instances).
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
