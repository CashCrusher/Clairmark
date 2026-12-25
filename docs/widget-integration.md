# Widget et badge Clairmark — intégration sur un site client

## 1. Widget auto-actualisé (offres Pro et Agence)

Le snippet est identique sur `/app/widgets`, la fiche site, la page audit et le
personnalisateur (`src/lib/clairmark/widget-embed.ts`) :

```html
<link rel="preconnect" href="https://clairmark-beta.vercel.app"><script src="https://clairmark-beta.vercel.app/widget.js" data-site="st_xxxxxxxxxxxx" data-lang="fr" data-theme="auto" data-format="compact" data-style="rounded" data-color="#0E8C87" data-bg="transparent" data-transparent="0" async></script>
```

- `public/widget.js` est minifié par `npm run build:widget` (esbuild, déjà
  présent dans les dépendances de développement, aucune dépendance à
  l'exécution). Le build Next.js le régénère avant `next build`.
- Le script est non bloquant (`async`). Il crée immédiatement son conteneur
  (hauteur réservée : 64 px en compact, 120 px en complet) et affiche un état
  de chargement sobre : jamais d'écran vide, pas de saut de mise en page.
- Si un score valide est en cache local (`localStorage`, clé
  `cm_widget_v1:<clé>:<langue>`, 24 h), il est affiché tout de suite, puis
  l'API est revalidée en arrière-plan (ETag / 304).
- Délai maximum par requête : 4 s. Une seule nouvelle tentative (900 ms plus
  tard) sur erreur réseau, 429 ou 5xx. Un 404 (clé inconnue) ne réessaie pas et
  affiche un repli silencieux vers la page d'accueil Clairmark.
- Toute réponse vide, invalide ou avec un score hors service est ignorée ;
  aucune exception JavaScript n'est levée ni journalisée dans la console de
  l'hôte (tout est encapsulé dans des `try/catch` et des `.catch`).
- Un seul widget par clé et par page, même si le script est chargé deux fois.
- Le widget suit `prefers-color-scheme` en thème `auto`, respecte
  `prefers-reduced-motion`, passe en RTL pour `data-lang="he"`, et ne déborde
  pas sous 390 px.
- Tous les liens sont absolus, en `target="_blank" rel="noopener noreferrer"`,
  avec focus clavier visible. L'origine est lue sur `script.src` : le script
  peut être servi depuis un autre domaine sans casser les liens.

### API publique

`GET https://clairmark-beta.vercel.app/api/widget/site/<clé>?lang=en|fr|he`

- CORS `Access-Control-Allow-Origin: *`, `Access-Control-Expose-Headers: ETag`.
- `ETag` fort (`"<auditId>:<date>:<langue>"`), `If-None-Match` géré (formes
  fortes, faibles et listes) → `304`.
- `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400`.
- Clé invalide ou inconnue, ou site sans audit terminé : `404` JSON
  `{ "error": "Widget introuvable." }`, `Cache-Control: public, max-age=30`.
- En production, une seule requête SQL ciblée (site + organisation + dernier
  audit terminé + rapport) au lieu de charger toute la base.
- L'API et le script ne passent pas par le middleware d'authentification :
  aucun cookie n'est posé, aucune session Supabase n'est interrogée.

### CSP stricte du site hôte

Le widget ne contient ni `eval`, ni `new Function`, ni script inline, ni style
inline (la feuille est un `CSSStyleSheet` constructible adopté par le Shadow
DOM, avec repli `<style>`). Directives minimales à autoriser :

```
script-src https://clairmark-beta.vercel.app;
connect-src https://clairmark-beta.vercel.app;
```

Pour le badge en iframe, ajoutez `frame-src https://clairmark-beta.vercel.app;`
et, à cause de l'attribut `style` du snippet d'iframe,
`style-src 'unsafe-inline';` (ou l'équivalent avec un hash si votre CSP
l'exige). Pour l'image SVG liée : `img-src https://clairmark-beta.vercel.app;`.

## 2. Badge en iframe (widget statique gratuit et page badge)

```html
<iframe src="https://clairmark-beta.vercel.app/badge/<auditId>/embed?theme=light&lang=fr" title="Badge Clairmark — exemple.fr : 74/100, audité le 20.12.2026" width="560" height="64" loading="lazy" scrolling="no" style="border:0;max-width:100%;height:64px;background:transparent;overflow:hidden" allowtransparency="true"></iframe>
```

- `GET /badge/<auditId>/embed?theme=light|dark&lang=en|fr|he`
- `Content-Security-Policy: frame-ancestors *`, aucun `X-Frame-Options`.
- Aucune session ni cookie (hors middleware), fond réellement transparent,
  hauteur 64 px, pas de barre de défilement.
- `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400`.
- Le clic sur le badge ouvre le rapport public (`/rapport/<slug>`, préfixé
  `/fr` ou `/he` selon la langue) dans un nouvel onglet, sans naviguer dans
  l'iframe.
- Les libellés suivent `lang` (anglais, français, hébreu).

## 3. Vérification

- Tests automatisés : `tests/widget.test.ts` (en-têtes API, cache, ETag/304,
  clé inconnue, réponse vide, snippet unique, minification sans `eval`/console,
  middleware et en-têtes Next).
- Vérification navigateur réelle (Chromium headless) contre un build de
  production local : vitesse, cache local, thèmes clair/sombre/auto, en/fr/he,
  560 px et 390 px, clics sur chaque lien, clé invalide, API coupée/lente/vide/
  invalide/500, script chargé deux fois, CSP stricte, reduced-motion, iframe
  64 px sans scroll.
