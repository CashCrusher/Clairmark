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

---

# Étape 4 — recalibrage de la grille v2 (23.12.2026)

## Pourquoi une grille v2

La grille v1 (18 critères, 5 piliers de 20 points, seuils 75/50/25) jugeait la *complétude administrative* plus que la preuve sociale : elle exigeait des mentions légales et CGV à la française, une « méthode de contrôle des avis » sur 6 points, des dates sur les citations et des logos avec `alt`. Résultat mesuré à l'étape 3 : linear.app 43, notion.so 29, senja.io 44, tous « Critique » — un fondateur referme la page. La v2 corrige la grille, pas les sites.

## Grille v2 : structure et poids

- **5 piliers pondérés** : Preuve visible 29, Preuves réelles 26, Autorité 15, Fraîcheur et cohérence 16, Confiance et transparence 14 = **100 points**.
- **21 critères**, aucun critère bloquant.
- **Critères administratifs = 10 points exactement** : confidentialité 2, identité de l'éditeur 3, contact réel 2, conditions/remboursement 1, cohérence prix 2. La provenance des preuves (4 pts) est hors administratif et coûte peu quand elle manque.
- **Neutralité internationale** : plus de critère « mentions légales et CGV ». Accepte Privacy Policy / Privacy / Confidentialité, Terms / CGV / Conditions, Imprint / Legal / Mentions légales / About, les formes de société et adresses anglo-saxonnes (Inc., Ltd, GmbH, LLC, B.V., Company No., UEN, 500 Market Street, United States…). Un simple lien vers un chatbot ne vaut pas contact réel : il faut un e-mail affiché ou un formulaire avec champ e-mail/message.
- **Toute la preuve sociale comptée avec coefficients** : témoignage nominatif (nom + fonction/entreprise) 14 pts, lien externe vérifiable ou avis embarqué (Trustpilot, G2, Capterra, Product Hunt, Tweet/X, YouTube) 6 pts, date 1 pt, photo/vidéo 2 pts, preuve visuelle (capture de message/tweet dans une section clients, signalée « preuve visuelle, texte non lisible automatiquement », 3 pts sans jamais inventer son contenu), logos clients reliés à une preuve 10 pts (un logo cliquable > un logo seul ; wordmarks image/SVG sans `alt` acceptés dans une section clients identifiable et dans les cartes de récit client), chiffres de preuve cohérents 9 pts (statistiques + notes `4,9/5`), études de cas liées/chiffrées 2 pts, presse/certifications vérifiables 3 pts, lisibilité mobile mesurée 13 pts, chiffres 9 pts, liens fonctionnels 5 pts.
- **Seuils retenus** : **Solide 70–100**, **À renforcer 40–69**, **Critique 0–39**.
- **Plancher de crédibilité** : un site avec au moins 3 témoignages nominatifs visibles sur son accueil (`pr.temoignages-nominatifs` plein, 14/14) est remonté au minimum à **40/100** (« À renforcer ») et n'est jamais « Critique ».
- **Plan d'action vrai** : chaque frein porte un impact chiffré (`-6 points`, égal à `-gain`) et une action concrète en une phrase terminée par `+N points`. Le total récupérable affiché est la somme exacte des points manquants par critère (`recoverableTotal`, testé). Un critère `non_verifiable` (ex. conditions de paiement ou cohérence prix quand aucune offre payante n'est détectée ; lisibilité mobile si la version mobile n'a pas pu être rendue) reste à 0 point expliqué, a `recoverable = 0` et n'entre ni dans le total récupérable ni dans les freins.

## Calibration : journal des ajustements

**Campagne 1 (brouillon v2.0, 25 sites, 0 échec, déterminisme 3/3)** — piliers 24/26/18/18/14 ; critères : preuve visible 6/6/6/6, preuves réelles 11/6/4/3/2, autorité 8/6/4, fraîcheur 7/6/5, transparence 4/2/3/2/1/2. Résultat : **médiane 40,5**, min 18, max 57, 25/25 sous 70. Diagnostic par critère (taux moyen de points obtenus sur les 25 sites) : dates 0 % (aucun site ne date ses citations), preuves récentes 0 % (conséquence), études de cas chiffrées 5 %, photo/vidéo 23 %, témoignages nominatifs 25 %, presse/certifications 25 %, provenance 32 %, contre lisibilité mobile 68 %, liens 79 %, contact 79 %, cohérence chiffres 59 %, logos 59 %. La grille punissait surtout des signaux que le moteur ne trouve presque jamais, et sous-pondérait ce qui est réellement mesuré.

**Ajustements (v2.1)** :
1. **Poids des piliers** : 24/26/18/18/14 → 26/28/16/16/14 (premier rééquilibrage) puis → **29/26/15/16/14** (second, après simulation sur les résultats de la campagne 1). Les critères administratifs restent à 10 points.
2. **Dates moins lourdes** (0 % de réussite mesurée) : date des preuves 4 → 1 point, preuves récentes 7 → 2 points. Un site qui date ses preuves gagne toujours des points, mais l'absence de date ne coule plus le score.
3. **Études de cas** 6 → 2 points et **presse/certifications** 6 → 3 points (détection rare et souvent sans lien vérifiable), **photo/vidéo** 3 → 2 points.
4. **Renforcement des signaux mesurés et de la preuve réelle** : lisibilité mobile 6 → 10 → **13** points (5 mesures réelles dans le navigateur, barème 0/3/5/8/10/13) ; logos clients 8 → **10** points (reliés ≥3 = 10, 2 = 7, 1 = 6, non reliés ≥3 = 5) ; cohérence des chiffres 6 → 7 → **9** points (chiffres + notes `4,9/5` recoupés) ; formats de preuve 4 → 6 → **7** points (≥3 formats = 7) ; preuve avant défilement 6 → 5, preuves près des CTA 6 → 5 → 4 ; preuve vérifiable 6 (barème partiel 6/4/3/2).
5. **Barèmes plus justes pour la preuve nominative** (14 pts, critère le plus lourd) : ≥3 nominatifs = 14 ; 2 = 11 ; 1 = 8 ; noms sans fonction = 5 ; citations anonymes = 3. Une citation nominative vaut plus qu'une anonyme, qui vaut plus qu'un logo seul.
6. **Preuve visuelle** 2 → **3** points, toujours signalée « texte non lisible automatiquement ».
7. **Détection élargie** (entre les deux campagnes) : logos-wordmarks sans `alt` dans les cartes de récit client des pages `/customers` (Notion : 0 → 8 logos reliés), études de cas chiffrées dans les cartes liées vers `/customers/<slug>`, et sur un build intermédiaire Notion est passée de 36 à 45. Ces améliorations sont dans la campagne 2.

**Campagne 2 (v2.1 finale, 25 sites, 0 échec, déterminisme 3/3 identique)** : **médiane 50/100**, min 26, max 74, 1 site « Solide » (linear.app 74), 16 « À renforcer », 8 « Critique » (plausible.io 28, folk.app 26, lemlist.com 35, vercel.com 37, framer.com 34, mintlify.com 34, clerk.com 37, intercom.com 27). Durée : moyenne 23,6 s, p90 37,0 s, max 44,0 s. Aucun site « Critique » n'a de témoignages nominatifs sur son accueil : les 2 sites à 14/14 (`pr.temoignages-nominatifs` plein) sont linear.app (74, Solide) et webflow.com (59, À renforcer). Les sites « Critique » n'ont aucun témoignage nominatif détecté (0 à 5/14) et tombent sous 40 par absence réelle de preuve sociale écrite ; ils ne sont donc pas concernés par le plancher.

## Résultats des 25 sites (campagne 2)

Colonnes : site · score v2 · libellé · points par pilier (Preuve visible / Preuves réelles / Autorité / Fraîcheur et cohérence / Confiance et transparence) · 3 freins (impact) · 3 forces (critère points/max).

| Site | Score | Libellé | Piliers (PV / PR / AO / FC / TR) | 3 freins (impact) | 3 forces |
| --- | ---: | --- | --- | --- | --- |
| linear.app | 74 | solide | 23/29 / 17/26 / 11/15 / 14/16 / 9/14 | Preuve vérifiable (-6 pts) ; Provenance des preuves expliquée (-4 pts) ; Lisibilité mobile (-3 pts) | pr.temoignages-nominatifs 14/14 ; ao.logos 10/10 ; fc.chiffres-coherents 9/9 |
| notion.so | 61 | a-renforcer | 17/29 / 14/26 / 10/15 / 11/16 / 9/14 | Preuve vérifiable (-6 pts) ; Preuve avant le premier défilement (-5 pts) ; Preuves près des appels à l’action (-4 pts) | ao.logos 10/10 ; pv.formats-variés 7/7 ; fc.liens-fonctionnels 5/5 |
| senja.io | 57 | a-renforcer | 26/29 / 10/26 / 1/15 / 14/16 / 6/14 | Témoignages nominatifs (-9 pts) ; Preuve vérifiable (-6 pts) ; Logos clients (-10 pts) | fc.chiffres-coherents 9/9 ; pv.formats-variés 7/7 ; pv.preuve-premier-ecran 5/5 |
| testimonial.to | 50 | a-renforcer | 18/29 / 3/26 / 12/15 / 14/16 / 3/14 | Témoignages nominatifs (-14 pts) ; Preuve vérifiable (-6 pts) ; Lisibilité mobile (-5 pts) | ao.logos 10/10 ; fc.chiffres-coherents 9/9 ; pv.formats-variés 7/7 |
| plausible.io | 28 | critique | 11/29 / 4/26 / 2/15 / 5/16 / 6/14 | Témoignages nominatifs (-14 pts) ; Logos clients (-10 pts) ; Lisibilité mobile (-5 pts) | fc.liens-fonctionnels 5/5 ; tr.confidentialite 2/2 ; tr.contact-reel 2/2 |
| fathom.video | 54 | a-renforcer | 19/29 / 11/26 / 1/15 / 13/16 / 10/14 | Preuve vérifiable (-6 pts) ; Logos clients (-10 pts) ; Lisibilité mobile (-5 pts) | fc.chiffres-coherents 9/9 ; pv.temoignages-pres-cta 4/4 ; tr.provenance-preuves 4/4 |
| crisp.chat | 63 | a-renforcer | 21/29 / 10/26 / 12/15 / 11/16 / 9/14 | Témoignages nominatifs (-11 pts) ; Lisibilité mobile (-5 pts) ; Provenance des preuves expliquée (-4 pts) | ao.logos 10/10 ; pv.formats-variés 7/7 ; fc.liens-fonctionnels 5/5 |
| lemlist.com | 35 | critique | 18/29 / 6/26 / 2/15 / 6/16 / 3/14 | Témoignages nominatifs (-14 pts) ; Logos clients (-10 pts) ; Lisibilité mobile (-5 pts) | pr.lien-verifiable 6/6 |
| folk.app | 26 | critique | 13/29 / 4/26 / 1/15 / 6/16 / 2/14 | Témoignages nominatifs (-14 pts) ; Logos clients (-10 pts) ; Liens qui fonctionnent (-5 pts) | tr.contact-reel 2/2 |
| tally.so | 47 | a-renforcer | 15/29 / 4/26 / 9/15 / 11/16 / 8/14 | Témoignages nominatifs (-14 pts) ; Preuves près des appels à l’action (-4 pts) ; Lisibilité mobile (-3 pts) | fc.liens-fonctionnels 5/5 ; tr.conditions-remboursement 1/1 |
| vercel.com | 37 | critique | 8/29 / 4/26 / 1/15 / 11/16 / 13/14 | Témoignages nominatifs (-14 pts) ; Logos clients (-10 pts) ; Preuve avant le premier défilement (-5 pts) | fc.liens-fonctionnels 5/5 ; tr.provenance-preuves 4/4 ; tr.identite-editeur 3/3 |
| stripe.com | 56 | a-renforcer | 21/29 / 6/26 / 12/15 / 6/16 / 11/14 | Témoignages nominatifs (-11 pts) ; Preuve vérifiable (-6 pts) ; Lisibilité mobile (-5 pts) | ao.logos 10/10 ; pv.formats-variés 7/7 ; fc.liens-fonctionnels 5/5 |
| resend.com | 52 | a-renforcer | 19/29 / 9/26 / 13/15 / 5/16 / 6/14 | Témoignages nominatifs (-11 pts) ; Lisibilité mobile (-5 pts) ; Chiffres de preuve cohérents (-9 pts) | ao.logos 10/10 ; fc.liens-fonctionnels 5/5 ; pv.temoignages-pres-cta 4/4 |
| cal.com | 69 | a-renforcer | 18/29 / 13/26 / 11/15 / 14/16 / 13/14 | Témoignages nominatifs (-9 pts) ; Lisibilité mobile (-5 pts) ; Preuves visuelles (captures) (-3 pts) | ao.logos 10/10 ; fc.chiffres-coherents 9/9 ; pr.lien-verifiable 6/6 |
| dub.co | 54 | a-renforcer | 13/29 / 4/26 / 11/15 / 14/16 / 12/14 | Témoignages nominatifs (-14 pts) ; Lisibilité mobile (-5 pts) ; Preuves près des appels à l’action (-4 pts) | ao.logos 10/10 ; fc.chiffres-coherents 9/9 ; fc.liens-fonctionnels 5/5 |
| posthog.com | 57 | a-renforcer | 15/29 / 12/26 / 10/15 / 14/16 / 6/14 | Lisibilité mobile (-8 pts) ; Témoignages nominatifs (-6 pts) ; Preuve vérifiable (-6 pts) | ao.logos 10/10 ; fc.chiffres-coherents 9/9 ; pv.formats-variés 7/7 |
| supabase.com | 46 | a-renforcer | 15/29 / 4/26 / 11/15 / 6/16 / 10/14 | Témoignages nominatifs (-14 pts) ; Lisibilité mobile (-5 pts) ; Chiffres de preuve cohérents (-8 pts) | ao.logos 10/10 ; pv.preuve-premier-ecran 5/5 ; fc.liens-fonctionnels 5/5 |
| framer.com | 34 | critique | 13/29 / 4/26 / 10/15 / 5/16 / 2/14 | Témoignages nominatifs (-14 pts) ; Lisibilité mobile (-5 pts) ; Chiffres de preuve cohérents (-9 pts) | ao.logos 10/10 ; fc.liens-fonctionnels 5/5 ; tr.contact-reel 2/2 |
| webflow.com | 59 | a-renforcer | 18/29 / 18/26 / 7/15 / 14/16 / 2/14 | Lisibilité mobile (-5 pts) ; Provenance des preuves expliquée (-4 pts) ; Preuves visuelles (captures) (-3 pts) | pr.temoignages-nominatifs 14/14 ; fc.chiffres-coherents 9/9 ; fc.liens-fonctionnels 5/5 |
| attio.com | 63 | a-renforcer | 15/29 / 12/26 / 11/15 / 11/16 / 14/14 | Témoignages nominatifs (-11 pts) ; Lisibilité mobile (-8 pts) ; Preuves près des appels à l’action (-4 pts) | ao.logos 10/10 ; pv.formats-variés 7/7 ; pr.lien-verifiable 6/6 |
| mintlify.com | 34 | critique | 20/29 / 11/26 / 0/15 / 0/16 / 3/14 | Témoignages nominatifs (-9 pts) ; Logos clients (-10 pts) ; Liens qui fonctionnent (-5 pts) | pr.lien-verifiable 6/6 |
| clerk.com | 37 | critique | 7/29 / 4/26 / 7/15 / 6/16 / 13/14 | Témoignages nominatifs (-14 pts) ; Lisibilité mobile (-8 pts) ; Preuve avant le premier défilement (-5 pts) | fc.liens-fonctionnels 5/5 ; tr.provenance-preuves 4/4 ; tr.confidentialite 2/2 |
| retool.com | 48 | a-renforcer | 18/29 / 7/26 / 11/15 / 11/16 / 1/14 | Témoignages nominatifs (-14 pts) ; Lisibilité mobile (-5 pts) ; Preuves près des appels à l’action (-4 pts) | ao.logos 10/10 ; pv.formats-variés 7/7 ; fc.liens-fonctionnels 5/5 |
| typeform.com | 41 | a-renforcer | 21/29 / 11/26 / 7/15 / 0/16 / 2/14 | Témoignages nominatifs (-11 pts) ; Lisibilité mobile (-5 pts) ; Liens qui fonctionnent (-5 pts) | pv.formats-variés 7/7 ; pr.preuves-visuelles 3/3 ; tr.contact-reel 2/2 |
| intercom.com | 27 | critique | 16/29 / 5/26 / 0/15 / 6/16 / 0/14 | Témoignages nominatifs (-11 pts) ; Preuve vérifiable (-6 pts) ; Logos clients (-10 pts) | pr.photo-video 2/2 |

Distribution triée des scores : 26, 27, 28, 34, 34, 35, 37, 37, 41, 46, 47, 48, 50, 52, 54, 54, 56, 57, 57, 59, 61, 63, 63, 69, 74. Médiane = **50** (13e valeur sur 25).

## Vérifications de crédibilité

- **Preuves datées, nominatives et liées > 70** : linear.app obtient 74/100 « Solide » avec 14/14 en témoignages nominatifs (6 nominatifs sur l'accueil), 10/10 en logos reliés (27 logos vers une page de preuve), 9/9 en chiffres cohérents. Ses points perdus sont documentés : pas de date affichée, pas de lien externe par citation, pas de phrase sur la provenance des avis.
- **Site sans preuve < 40** : plausible.io 28 (0 témoignage écrit, pas de mur de logos), folk.app 26 (aucune preuve détectée sur l'accueil) — « Critique » assumé et expliqué par des constats sourcés.
- **Plancher** : les sites à ≥3 témoignages nominatifs sur l'accueil ne sont jamais « Critique » (testé dans `tests/grid.test.ts` : score remonté à 40, bande « À renforcer »).
- **Déterminisme** : plausible.io 28/28, senja.io 57/57, linear.app 74/74 — écart 0 sur le score et chaque critère.
- **Non vérifiable** : sur intercom.com, clerk.com, etc. les critères sans offre payante ou sans page tarifs lisible sont `non_verifiable` (0 pt, hors potentiel récupérable). Le total récupérable affiché sur le rapport reste exactement égal à la somme des points manquants par critère (hors non vérifiables).

## Limites connues de la v2

- Les dates restent rares sur les sites réels (0/25 en détectent) : le critère est volontairement passé à 3 points au total (date 1 + fraîcheur 2) pour ne pas couler un site crédible.
- Les sites très « produit » dont l'accueil n'affiche aucune citation écrite (vercel.com, framer.com, clerk.com, intercom.com) restent « Critique » : le rapport montre la preuve visuelle ou les logos détectés, sans inventer de témoignage (ex. intercom.com : 6 citations anonymes à 3/14 ; mintlify.com : 8 noms sans fonction à 5/14).
- Les preuves uniquement en image ou en vidéo sont comptées comme preuve visuelle (3 pts) ou photo/vidéo (2 pts), jamais comme témoignage nominatif écrit.
- Les audits v1 restent rattachés à la v1 dans l'historique ; ils ne sont pas recalculés en silence.


# Étape 14 — grille v3 orientée confiance et qualité (23.12.2026)

## Pourquoi une grille v3

La v2 consacrait 29 points sur 100 à la preuve visible, dont 13 à la lisibilité mobile. Les rapports montraient donc surtout des détails de mise en page. La v3 recentre l’analyse sur ce qui inquiète un acheteur : qui édite le site, ce que valent les avis, ce que le service promet et garantit, comment les cookies et les données sont traités, et si les protections HTTP existent réellement.

La grille v2 reste inchangée dans `src/lib/clairmark/grid.ts` et dans `grid_versions` (`[GRID_V2, GRID_V3]`). Les audits v2 restent affichés avec `Grille v2 · 23.12.2026` et sont relus avec `gridForVersion()` (`src/lib/clairmark/grid-registry.ts`).

## Structure de la grille v3 (100 points, 26 critères)

- **Crédibilité de l’éditeur — 22 pts** : nom et statut identifiables (`ed.identite-statut`, 6), pays d’établissement explicite (`ed.pays`, 3), moyen de contact réel (`ed.contact-reel`, 4), mentions légales substantielles (`ed.mentions-legales`, 4), cohérence promesse/offre (`ed.coherence-promesse-offre`, 5).
- **Témoignages et avis — 24 pts** : volume distinct (`av.volume`, 6), témoignages nominatifs (`av.nominatifs`, 6), preuves enrichies photo/vidéo/lien (`av.preuves-riches`, 4), dates (`av.dates`, 3), source tierce identifiable ou page elle-même (`av.source-tierce`, 5).
- **Qualité du service — 22 pts** : preuves de résultats chiffrés (`qs.preuves-resultats`, 6), note moyenne réelle (`qs.note-moyenne`, 4), étapes du service (`qs.etapes-service`, 5), remboursement ou annulation (`qs.remboursement-annulation`, 4), garanties (`qs.garanties`, 3).
- **Cookies et vie privée — 14 pts** : politique de confidentialité (`cp.politique-confidentialite`, 3), page ou bandeau cookies (`cp.cookies-page-bandeau`, 3), finalités listées (`cp.finalites`, 3), consentement avant traceurs non nécessaires (`cp.consentement-traceurs`, 3), sous-traitants cités (`cp.sous-traitants`, 2).
- **Sécurité et données — 16 pts** : HTTPS partout (`sd.https-partout`, 4), en-têtes HTTP réels HSTS/CSP/X-Content-Type-Options/frame-ancestors (`sd.en-tetes-securite`, 6), formulaires HTTPS (`sd.formulaires-https`, 2), mentions de chiffrement ou de conformité affichées par le site (`sd.mentions-chiffrement-conformite`, 4).
- **Mise en page secondaire — 2 pts** : lisibilité mobile 390×844 (`lay.lisibilite-mobile`, 1), preuve visible au premier écran (`lay.preuve-premier-ecran`, 1).

## Mesures réelles et « non mesuré »

- `safeFetch` renvoie les en-têtes HTTP réels (`headers`) et `parsePage` les conserve dans `PageDoc.headers` ; en mode navigateur, `render.ts` normalise aussi `response.headers()`.
- `render.ts` écoute `page.on('request')` avant toute interaction et enregistre les URL de traceurs tiers non nécessaires (`src/lib/clairmark/engine/trackers.ts` : Google Analytics, GTM, DoubleClick, Meta Pixel, Hotjar, Clarity, LinkedIn, Bing, X, TikTok, etc.) dans `RenderMetrics.trackerRequests`. En HTML brut, le consentement est `non_verifiable`.
- `X-Frame-Options` n’est pas compté comme `frame-ancestors`.
- Si les en-têtes ne sont pas capturés, si aucun formulaire n’existe, si le navigateur n’a pas rendu le mobile ou si aucune offre payante n’est détectée pour le remboursement, le critère vaut 0 point avec l’état `non_verifiable`, la note commence par « Non mesuré » et le critère sort du potentiel récupérable.
- Le plancher de crédibilité v2 (score porté à 40 si 3 témoignages nominatifs) n’est plus appliqué : la v3 ne gonfle aucun score.

## Ce qui reste non mesurable ou non vérifié

- Clairmark lit les mentions RGPD, chiffrement, hébergement ou certification affichées par le site sans les vérifier.
- Les avis contenus dans un widget tiers non lisible dans le HTML rendu (iframe) ne sont pas comptés individuellement ; le volume et les témoignages nominatifs sont alors « non mesurés » et la source tierce est citée.
- En repli HTML brut, le consentement avant traceurs et la lisibilité mobile réelle sont « non mesurés ».
- Les pages non lues (au-delà de 4) ne sont pas inventées : les critères concernés restent partiels ou non mesurés selon la preuve disponible.


# Étape 15 — grille v4 orientée acheteur et moteur plus juste (24.12.2026)

## Audit chiffré de la grille v3 (conservée en historique)

La v3 totalisait 100 points sur 6 piliers : Crédibilité de l’éditeur 22, Témoignages et avis 24, Qualité du service 22, Cookies et vie privée 14, Sécurité et données 16, Mise en page 2.

- **22 points sur 100 portaient sur des détails dont un acheteur n’a rien à faire** : pays d’établissement (`ed.pays`, 3), mentions légales substantielles (`ed.mentions-legales`, 4), étapes numérotées du service (`qs.etapes-service`, 5), remboursement obligatoire (`qs.remboursement-annulation`, 4), garanties (`qs.garanties`, 3), témoignages datés (`av.dates`, 3). Ces 22 points sont retirés ou reventilés en v4.
- **Les critères « non mesurés » comptaient 0 point dans un dénominateur fixe de 100.** Un SaaS rendu en JavaScript dont le HTML brut ne contient pas les témoignages perdait `av.volume` (6), `av.nominatifs` (6), `av.preuves-riches` (4), `av.source-tierce` (5), `qs.preuves-resultats` (6), `qs.note-moyenne` (4) : jusqu’à 31 points perdus pour une limite de mesure, pas pour un défaut du site. Sans navigateur, `cp.consentement-traceurs` (3) et les 2 points de mise en page tombaient aussi à 0. Sans offre payante détectée en HTML, `qs.remboursement-annulation` (4) valait 0 au lieu d’être hors sujet.
- **La preuve sociale réelle hors du site n’existait pas** : aucun critère pour Trustpilot, G2, Product Hunt ou Google, ni pour une note moyenne et un volume d’avis. Un SaaS avec 600 avis G2 à 4,7/5 et aucun widget sur sa page d’accueil pouvait perdre les 24 points « Témoignages et avis ».
- **Mise en page à 2 points** : la lisibilité mobile réelle valait 1 point, la preuve au premier écran 1 point. Un site illisible sur mobile n’était presque pas pénalisé.
- **Mesure des prix cassée à l’international** : la détection des montants n’acceptait que « 29 € » et ignorait « $8/user/month » ou « £12 », courants sur les SaaS américains et britanniques. Senja.io (tarifs « $0/month », « $290 billed annually ») était noté « plans décrits, aucun montant chiffré ».
- **Exemples réels avant/après** (mêmes pages, même moteur, rendu navigateur mobile + bureau, 24.12.2026 ; tableau complet avec ids d’audit dans `docs/audits-v4-panel.json`) :

| Site | v3 | v4 | Verdict v4 | Type | Id d’audit v4 |
| --- | ---: | ---: | --- | --- | --- |
| senja.io | 56 | 77 | Solide | saas | aud_5e9817ccc1254fb38aa2 |
| supabase.com | 79 | 80 | Solide | saas | aud_a1145b69f48943caac28 |
| linear.app | 58 | 77 | Solide | saas | aud_0c5f145eda9e48d4abe8 |
| cal.com | 63 | 75 | Solide | saas | aud_77f2e459126b41c5a6f6 |
| framer.com | 50 | 62 | À renforcer | saas | aud_d6771ba85287456384a0 |
| notion.com | 47 | 64 | À renforcer | saas | aud_88c8d9726205405183d4 |
| mytemoign.com | 54 | 59 | À renforcer | generic | aud_2c47aa009d1e47089297 |
| clairmark-beta.vercel.app | 58 | 61 | À renforcer | saas | aud_4a9d0b8376da41debfe6 |
| example.com | 7 | 10 | Critique | generic | aud_ca5e8b45fb4b4213bc64 |

Les écarts v3 de cette passe diffèrent de ceux de la passe précédente (supabase 76, linear 52) car la v3 est ici recalculée sur les mêmes pages rendues dans le navigateur ; les audits v3 précédents restent en historique.

## Structure de la grille v4 (100 points, 23 critères, 7 piliers)

- **Promesse et offre — 18 pts** : promesse claire (`cl.promesse`, 7), offre et tarifs lisibles (`cl.tarifs`, 6), essai, démo ou engagement clair (`cl.essai-engagement`, 5).
- **Preuve sociale — 26 pts** : avis tiers vérifiables (`ps.avis-tierce`, 8), note moyenne et volume (`ps.note-volume`, 6), témoignages attribués (`ps.temoignages`, 7), résultats chiffrés et logos (`ps.resultats-logos`, 5).
- **Crédibilité de l’éditeur — 14 pts** : identité (`ed.identite`, 5), contact ou support réel (`ed.contact`, 4), présence externe vérifiable (`ed.presence`, 5).
- **Transparence et confiance — 10 pts** : politique de confidentialité (`tr.confidentialite`, 4), conditions (`tr.conditions`, 3), provenance des avis (`tr.provenance`, 3).
- **Cookies et vie privée — 9 pts** : cookies expliqués (`cp.cookies`, 4), consentement avant traceurs (`cp.consentement-traceurs`, 3), sous-traitants (`cp.sous-traitants`, 2).
- **Sécurité et données — 11 pts** : HTTPS (`sd.https`, 3), en-têtes réels (`sd.en-tetes`, 3), protection des données annoncée (`sd.donnees`, 5).
- **Expérience et parcours — 12 pts** : lisibilité mobile mesurée (`ex.lisibilite`, 4), parcours vers l’essai ou l’aide (`ex.parcours`, 3), preuve au premier écran (`ex.premier-ecran`, 3), pages utiles accessibles (`ex.liens`, 2).

## Moteur et calcul

- **Poids par type de site** : `saas` et `generic` = base 1 ; `ecommerce` (preuve 1,1 ; transparence 1,2 ; offre/éditeur 0,9) ; `agence` (preuve 1,3 ; offre/expérience 0,9 ; grands piliers techniques 0,8) ; `local` (preuve et éditeur 1,2 ; cookies et sécurité 0,7). Type détecté par `detectSiteType` (produits/panier, doc/tarifs mensuels, portfolio/études de cas, horaires/adresse), surchargeable via `RunAuditInput.siteType`.
- **Score** : `round(100 × Σ points × poids / Σ max × poids)` sur les seuls critères mesurés. Un critère `non_verifiable` sort du dénominateur (pas de pénalité pour une mesure impossible) ; aucun plancher, aucun bonus.
- **Rendu** : Chromium mobile 390×844 puis bureau 1280 px, rendu séquentiel pour rester stable sur 2 Go ; attente d’hydratation supplémentaire si le texte rendu est court ; `networkidle` après défilement. Repli HTML brut : les critères qui dépendent du navigateur restent « non mesuré ».
- **Recherche en ligne** : requêtes Bing RSS élargies (G2, Trustpilot, Product Hunt, Capterra, avis), extraction des notes et volumes depuis le JSON-LD et les pages ; un profil tiers vérifié (statut HTTP, identité) peut créditer `ps.avis-tierce`, `ps.note-volume` et `ps.temoignages` sans preuve sur le site.
- **Preuves conservées** : chaque critère garde sa note, sa ou ses preuves sourcées (URL, extrait, en-tête, mesure) et son exemple de correction. Aucune preuve n’est inventée.
- **Historique** : `grid_versions` contient `[GRID_V2, GRID_V3, GRID_V4]` ; les audits v3 restent affichés avec la v3. Le moteur accepte `grid: 'v3' | 'v4'` pour comparer les deux grilles sur les mêmes pages.

## Limites connues

- G2, Product Hunt et Capterra bloquent les requêtes automatisées (403/Cloudflare) : seuls les profils accessibles par la recherche en ligne ou liés depuis le site sont vérifiés.
- Les temps de chargement (LCP, INP) et la disponibilité en conditions réelles ne sont pas mesurés.
- Les mentions RGPD, chiffrement, hébergement ou certification sont celles affichées par le site, non vérifiées par Clairmark.
