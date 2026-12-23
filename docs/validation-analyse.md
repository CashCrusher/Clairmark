# Validation de l'analyse — étape 3 (rendu réel)

Campagne réalisée le 23 décembre 2026 (date de référence des audits : 23/12/2026) sur 10 SaaS publics, via l'API locale (`POST /api/audit`, `GET /api/audit/[id]`), avec le build de production et Chromium piloté par Playwright.

- Moteur : `src/lib/clairmark/engine/` — `render.ts` (Chromium, mobile 390×844 + bureau 1280×800, 20 s max/page, 4 pages max, un navigateur par audit fermé dans `finally`), `signals.ts` (signaux), `rules.ts` (18 critères de la grille v1), `engine.ts` (orchestration, robots.txt, SSRF sur toutes les requêtes du navigateur, liens testés en HTTP).
- Rejeu : `node scripts/validate-sites.mjs` (serveur local avec `CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN=0` et `CLAIRMARK_RATE_LIMIT_IP_PER_HOUR=100` pour la campagne ; ces réglages ne changent pas le moteur).
- Les 10 audits ont rendu toutes leurs pages dans le navigateur : `mode: navigateur`, `partial: false`, `devices: [mobile, desktop]`, `confidence: haute`. Aucun audit n'a échoué ni basculé en HTML brut.

## Tableau des 10 sites

Temps = durée totale mesurée côté client (POST + interrogation jusqu'au statut terminé). Preuves = nombre de preuves enregistrées (dont captures d'écran réelles entre parenthèses).

| Site | Score | Libellé | Temps | Preuves | 3 freins principaux |
| --- | ---: | --- | ---: | ---: | --- |
| linear.app | 43/100 | Critique | 26,7 s | 26 (18 captures) | Lien vérifiable (6 pts) · Mentions légales et CGV (6) · Méthode de contrôle des avis (6) |
| notion.so | 29/100 | Critique | 35,5 s | 22 (15 captures) | Preuve avant le premier défilement (6) · Lien vérifiable (6) · Mentions légales et CGV (6) |
| senja.io | 44/100 | Critique | 23,0 s | 25 (8 captures) | Lien vérifiable (6) · Méthode de contrôle des avis (6) · Mentions légales et CGV (5) |
| testimonial.to | 26/100 | Critique | 29,5 s | 21 (12 captures) | Nom et fonction (6) · Lien vérifiable (6) · Mentions légales et CGV (6) |
| plausible.io | 22/100 | Critique | 10,7 s | 21 (13 captures) | Nom et fonction (6) · Méthode de contrôle des avis (6) · Témoignages près des appels à l'action (5) |
| fathom.video | 43/100 | Critique | 26,3 s | 22 (15 captures) | Lien vérifiable (6) · Mentions légales et CGV (5) · Preuves de moins de 12 mois (8) |
| crisp.chat | 43/100 | Critique | 19,9 s | 28 (16 captures) | Nom et fonction (6) · Méthode de contrôle des avis (6) · Preuves de moins de 12 mois (8) |
| lemlist.com | 19/100 | Critique | 15,0 s | 19 (16 captures) | Nom et fonction (6) · Mentions légales et CGV (6) · Méthode de contrôle des avis (6) |
| folk.app | 19/100 | Critique | 12,4 s | 19 (16 captures) | Nom et fonction (6) · Mentions légales et CGV (6) · Méthode de contrôle des avis (6) |
| tally.so | 24/100 | Critique | 18,7 s | 20 (13 captures) | Nom et fonction (6) · Méthode de contrôle des avis (6) · Témoignages près des appels à l'action (5) |

**Temps moyen : 21,1 s** (médiane ≈ 22 s, p90 = 35,5 s, max = 35,5 s). Les 10 sites sont sous 90 s ; le budget de 4 pages × 2 appareils tient avec une marge de plus de 2×.

**Lecture des scores.** Tous les sites tombent dans la bande « Critique » (< 50/100) parce que la grille v1 mesure la *complétude des preuves*, pas la qualité du site : elle exige notamment des témoignages datés et attribués (nom + fonction), des mentions légales/CGV à la française et une méthode de contrôle des avis. Les SaaS américains testés affichent rarement des dates sur leurs citations et n'ont presque jamais de bloc mentions légales/CGV identifiable par nos motifs français. Les scores bas sont donc cohérents avec la grille, pas des échecs de détection : chaque point perdu est justifié par une preuve (absence documentée + capture du premier écran ou du bloc concerné).

## Vérifications manuelles (contenu réel comparé au rapport)

1. **linear.app** — Le rapport compte 6 témoignages avec nom et fonction (6/6) et 26 logos reliés (6/6). Vérifié dans Chromium : la page d'accueil affiche bien les cartes citations, dont « With Linear's context and coordination layer, we see our productivity materially improving. » attribuée à Chintan Turakhia (Senior Director, AI-Native Engineering, Coinbase) ; la capture recadrée et enregistrée dans le rapport montre réellement ces cartes (citation + auteur + logo). Aucune date n'est affichée sur les cartes → `au.date` = 0/4 est exact. Sur `/customers`, les logos « X logo » (Dandelion, Salesforce, Scale, Figma, Vercel…) sont bien des images liées à `/customers/<slug>` ou au site du client → 26 logos reliés est exact.
2. **tally.so** — Le rapport affiche « 7 logos affichés, aucun n'est relié à une preuve » (0/6) avec la preuve « Logos sans lien : Notion, Make, Ghost, Brevo, Basedash » et une capture de la section logos. Vérifié dans le DOM rendu : les images `Notion logo`, `Make logo`, `Ghost logo`, `Brevo logo` sont bien présentes sous « Powering 2,500,000+ teams at the world's best companies » et n'ont aucun ancêtre `<a href>` → absence de lien confirmée. Le chiffre 2 500 000+ équipes est détecté comme chiffre public.
3. **crisp.chat** — Le rapport compte 10 logos clients reliés à une page de preuve (6/6). Vérifié : les logos `emma`, `airfrance`, `decathlon`, `refugiees` sont des images liées à `/fr/testimonials/<slug>/` ou `/fr/testimonials/` → détection exacte.
4. **plausible.io** — Le rapport ne trouve aucun témoignage écrit nominatif ni mur de logos (score 22/100). Vérifié sur la page d'accueil rendue : 0 `<blockquote>`, la seule preuve client est une phrase texte « trusted by thousands of organizations, including Stripe, Mozilla, MongoDB, Harvard University and the UK government » (pas de mur de logos) et un tweet encastré (John O'Nolan, Ghost) sans citation écrite lisible dans le DOM → l'absence de témoignage nominatif est réelle. Le tweet et les logos cités en texte sont documentés comme angles morts ci-dessous.

## Déterminisme

Trois sites inchangés ont été audités deux fois dans la même campagne (audits séparés, ids différents) :

| Site | 1re analyse | 2e analyse | Écart | Écarts par critère |
| --- | ---: | ---: | ---: | --- |
| plausible.io | 27/100 (campagne) → 22/100 | 22/100 | 0 | 0 |
| senja.io | 44/100 | 44/100 | 0 | 0 |
| linear.app | 43/100 | 43/100 | 0 | 0 |

Résultat final : **écart 0** sur le score et sur chaque critère pour les trois sites. Deux sources d'instabilité ont été trouvées puis neutralisées pendant la mise au point : (a) le texte des contrastes sur cartes animées (couleur = fond ou ancêtre semi-transparent, ex. carrousel Linear) est désormais ignoré quand le ratio mesuré est ≤ 1,05 ou qu'un ancêtre est en cours de fondu ; (b) les chiffres de quotas de plans (« 5 projects and 5 seats », « 2 teams ») ne sont plus comparés comme des chiffres publics. Limite : si un site change son contenu, fait de l'A/B testing ou charge un carrousel différent entre deux audits, le score peut varier — c'est le site qui change, pas le moteur.

## Ce qui est solide

- **Rendu réel** : le DOM exécuté (React/Next/Webflow) est lu dans les deux viewports ; les tests de référence (`tests/render.test.ts`) prouvent qu'un témoignage injecté par script est détecté alors qu'il est absent du HTML brut. Toutes les captures sont réelles (élément ciblé, repli capture de vue si l'élément bouge), stockées sous `public/captures/<auditId>/` et servies dans le rapport.
- **Preuves traçables** : chaque critère porte au moins une preuve (extrait exact du texte rendu, URL, sélecteur/position, capture mobile ou bureau). Aucun texte n'est fabriqué : les extraits sont copiés du DOM rendu. Les critères non mesurables (version mobile non rendue → lisibilité mobile) passent en « non vérifiable » à 0 point avec explication.
- **Fraîcheur et liens** : les dates sont cherchées dans les témoignages et études de cas (`<time>`, mois/année, jj/mm/aaaa) et comparées à la date de l'audit pour ne compter que les preuves de moins de 12 mois ; les liens internes sont testés en HTTP (et le sont tous sur les 10 sites) ; jusqu'à 8 liens externes de preuve sont testés (les 401/403/429 sont classés « protégés contre les robots », pas « cassés »).
- **Garde-fous** : robots.txt vérifié avant rendu et revalidé sur l'URL finale et les redirections ; toutes les requêtes du navigateur (sous-ressources, redirections) passent par un filtre SSRF/DNS qui bloque les adresses privées ; fuseaux, locale et date fixés pour les tests.
- **Performance** : 21,1 s de moyenne, 35,5 s au pire sur 10 sites, un seul navigateur réutilisé par audit, deux appareils rendus en parallèle par page.

## Ce qui reste fragile

- **Grille française sur sites anglophones** : mentions légales/CGV, méthode de contrôle des avis et parfois contact sont rédigées selon des formats français ; les équivalents anglais (`/terms`, `privacy policy`) ne donnent qu'une partie des points (TR1 plafonné par le lien valide quand la page n'est pas dans le budget de 4 pages). Conséquence : scores bas et libellés « Critique » pour des sites établis — à lire comme « preuves incomplètes pour la grille », pas comme un jugement de qualité.
- **Preuves non textuelles** : les témoignages en vidéo (une partie de crisp.chat et linear.app), les tweets encastrés (plausible.io) et les citations affichées uniquement dans une image ne sont pas comptés comme témoignages nominatifs écrits. Les dates affichées dans une vidéo ou une image sont invisibles.
- **Attribution** : quand une carte affiche le nom et la société sans séparateur DOM (ex. Senja, où certaines cartes n'ont que le nom), le rôle ou l'entreprise peut manquer → `au.nom-fonction` partiel (Senja 2/6). Sur les carrousels dont les cartes ont une boîte 0×0 (Linear), la capture fonctionne via le repli, mais ce cas a demandé un traitement spécifique.
- **Logos** : les wordmarks en SVG sans `alt` ni classe « logo » (une partie de Notion, Senja, plausible.io) échappent au mur de logos ; les logos cités en texte seul (« including Stripe, Mozilla… » sur plausible.io) ne sont pas des logos. Les logos détectés sont fiables quand ils portent un `alt` ou sont dans une section nommée (vérifié sur Linear, Tally, Crisp).
- **Chiffres entre pages** : seuls les nombres suivis d'une unité reconnue (clients, utilisateurs, équipes, pays, entreprises, avis…) sont recoupés ; une formulation sans unité (« trusted by thousands ») n'est pas comptée, et les quotas de plans sont écartés par filtre contextuel. Un chiffre public noyé dans une phrase inhabituelle peut donc être manqué, mais il n'y a plus de faux conflit signalé.
- **Contraste et lisibilité** : calculés sur les couleurs CSS calculées ; les textes sur dégradé, image de fond ou en cours d'animation sont ignorés (mesure non fiable) — un vrai problème de contraste sur fond dégradé peut passer. La police mesurée est celle des citations si présentes, sinon celle des paragraphes (indiqué dans la note).
- **Pages** : 4 pages maximum (accueil + 3 pages utiles par priorité : clients, mentions légales, études de cas, tarifs, confidentialité, CGV, contact, presse). Les pages de témoignage individuelles (`/customers/<slug>`, `/testimonials/<slug>`) ne sont pas ouvertes en plus de la page liste : une étude de cas chiffrée uniquement sur une page individu est vue comme un lien, pas comme un bloc chiffré. Le choix de la page « clients » suit des motifs d'URL (FR/EN) ; une page clients au chemin inhabituel n'est pas trouvée.
- **Dépendance au réseau et à la géolocalisation** : le contenu servi peut différer selon la région ou bloquer les robots (le repli HTML brut marque alors « lecture partielle » et baisse la confiance ; aucun des 10 sites n'a eu besoin de ce repli). Les sites à protection anti-bot (Cloudflare) peuvent être refusés proprement plutôt que notés.
- **Plafond de liens externes** : 8 liens externes testés au maximum (un par domaine, plateformes d'avis d'abord) ; au-delà, les liens sont comptés comme présents mais non testés (« non testé » dans la preuve, ex. tally.so).

## Tests automatisés

- `tests/render.test.ts` (5 tests, Chromium réel, pages servies en mémoire, aucun réseau) : témoignages datés nommés → score ≥ 75 « Solide » avec captures réelles sur disque ; logos non reliés et sans dates → 50-74 « À renforcer » ; page vide → < 50 « Critique » ; témoignage injecté par script (absent du HTML source) → détecté dans le DOM rendu ; échec du navigateur → repli HTML brut, mention « lecture partielle, contenu dynamique non rendu », confiance basse, lisibilité mobile « non vérifiable ».
- Les 72 tests existants (moteur HTML, grille, sécurité) restent verts : 77 tests au total.
- Prérequis local pour lancer les tests et le serveur avec Chromium : `npx playwright install chromium` (les bibliothèques système doivent être présentes ; dans le bac à sable de validation, `LD_LIBRARY_PATH` et `FONTCONFIG_FILE` ont été fournis au processus).
