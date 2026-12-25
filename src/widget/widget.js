/* Clairmark — widget public intégrable.
 * Source lisible ; le fichier servi est public/widget.js, minifié par
 * scripts/build-widget.mjs (esbuild, aucune dépendance à l'exécution).
 *
 * Garanties :
 * - aucun eval, aucun script inline, aucune exception dans la console hôte ;
 * - premier rendu immédiat (état de chargement dimensionné) et cache local
 *   affiché sans attendre le réseau s'il est encore valide ;
 * - requêtes avec délai max et une seule nouvelle tentative ;
 * - liens absolus, nouvel onglet, focus clavier visible, RTL pour l'hébreu.
 */
(function () {
  'use strict';

  var doc = document;
  var win = window;
  var TTL = 86400000; // cache local valide 24 h
  var REFRESH = 900000; // rafraîchissement discret toutes les 15 min
  var FETCH_TIMEOUT = 4000; // délai max par requête
  var RETRY_DELAY = 900;
  var LABELS = {
    en: { loading: 'Loading…', stale: 'Refresh needed', aria: 'Clairmark score' },
    fr: { loading: 'Chargement…', stale: 'À actualiser', aria: 'Score Clairmark' },
    he: { loading: 'טוען…', stale: 'יש לרענן', aria: 'ציון Clairmark' }
  };

  var CSS = [
    ':host{all:initial;display:inline-block;max-width:100%;vertical-align:middle;height:64px;min-width:136px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;line-height:1.2}',
    ':host([data-format="full"]){height:120px;min-width:180px}',
    '.w{display:inline-flex;align-items:center;gap:10px;padding:0 12px;height:64px;box-sizing:border-box;border-radius:12px;border:1px solid;cursor:pointer;text-decoration:none;color:inherit;max-width:100%;min-width:0;overflow:hidden;font-family:inherit;line-height:1.2;-webkit-tap-highlight-color:transparent}',
    '.w.full{height:120px;flex-direction:column;align-items:flex-start;justify-content:center;gap:6px;overflow:visible}',
    '.w:focus-visible{outline:2px solid #0E8C87;outline-offset:2px}',
    '.w.dark:focus-visible{outline-color:#7FD9CC}',
    '.logo{display:inline-block;font-weight:700;font-size:13px;letter-spacing:-.03em;white-space:nowrap;flex:none}',
    '.trait{display:block;width:26px;height:2px;border-radius:2px;margin-top:2px}',
    '.score{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1;white-space:nowrap;flex:none}',
    '.denom{font-size:12px;font-weight:600;opacity:.6;margin-left:2px}',
    '.meta{font-size:11px;opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
    '.verdict{font-size:12px;font-weight:600;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.stale{color:#D9C69A;font-weight:600}',
    '.light{background:#F6FBFA;border-color:#C9DFDB;color:#0E1F1F}',
    '.light .trait{background:#FF6B5A}',
    '.light .logo{color:#0E1F1F}',
    '.dark{background:#0E1F1F;border-color:#2A3A3A;color:#F6FBFA}',
    '.dark .trait{background:#FF6B5A}',
    '.dark .logo{color:#F6FBFA}',
    '.w.sk .meta{animation:cmp 1.2s ease-in-out infinite}',
    '@keyframes cmp{50%{opacity:.35}}',
    '@media (prefers-reduced-motion:reduce){.w.sk .meta{animation:none}}',
    '@media (max-width:420px){.w{padding:0 10px;gap:8px}.score{font-size:22px}}'
  ].join('');

  function isLocale(value) {
    return value === 'en' || value === 'fr' || value === 'he';
  }

  function makeLabels(locale) {
    return LABELS[isLocale(locale) ? locale : 'en'];
  }

  function homeUrl(origin, locale) {
    if (!isLocale(locale) || locale === 'en') return origin + '/';
    return origin + '/' + locale;
  }

  function absoluteUrl(value, origin) {
    if (typeof value !== 'string') return '';
    var url = value.trim();
    if (!url) return '';
    if (url.charAt(0) === '/') url = origin + url;
    if (!/^https?:\/\//i.test(url)) return '';
    try {
      if (new URL(url).protocol !== 'http:' && new URL(url).protocol !== 'https:') return '';
    } catch {
      return '';
    }
    return url;
  }

  function cleanPayload(raw, origin, fallbackLang) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var score = raw.score;
    if (typeof score !== 'number' || !isFinite(score)) return null;
    score = Math.max(0, Math.min(100, Math.round(score)));
    var reportUrl = absoluteUrl(raw.reportUrl, origin);
    if (!reportUrl) return null;
    var locale = isLocale(raw.locale) ? raw.locale : fallbackLang;
    var base = makeLabels(locale);
    var labels = raw.labels && typeof raw.labels === 'object' ? raw.labels : {};
    return {
      score: score,
      verdict: typeof raw.verdict === 'string' ? raw.verdict : '',
      date: typeof raw.date === 'string' ? raw.date : '',
      domain: typeof raw.domain === 'string' ? raw.domain : '',
      reportUrl: reportUrl,
      locale: locale,
      etag: typeof raw.etag === 'string' ? raw.etag : '',
      labels: {
        loading: typeof labels.loading === 'string' && labels.loading ? labels.loading : base.loading,
        stale: typeof labels.stale === 'string' && labels.stale ? labels.stale : base.stale,
        aria: typeof labels.aria === 'string' && labels.aria ? labels.aria : base.aria
      }
    };
  }

  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function cssSafe(value) {
    return typeof value === 'string' && /^[#(),.%\w\s-]+$/.test(value) ? value : '';
  }

  function applyCss(shadow, extraCss) {
    var rules = CSS + (extraCss || '');
    try {
      if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in shadow) {
        var sheet = new CSSStyleSheet();
        if (typeof sheet.replaceSync === 'function') {
          sheet.replaceSync(rules);
          shadow.adoptedStyleSheets = [sheet];
          return;
        }
      }
    } catch {}
    try {
      var style = doc.createElement('style');
      style.textContent = rules;
      shadow.appendChild(style);
    } catch {}
  }

  function initWidget(script) {
    if (script.__cmWidget) return;
    script.__cmWidget = true;
    var key = (script.getAttribute('data-site') || '').trim();
    if (!key) return;
    // Un seul widget par clé et par page, même si le script est chargé deux fois.
    var mounted = win.__cmWidgetMounted || (win.__cmWidgetMounted = {});
    if (mounted[key]) return;
    mounted[key] = true;

    var themeAttr = script.getAttribute('data-theme') || 'auto';
    if (themeAttr !== 'light' && themeAttr !== 'dark') themeAttr = 'auto';
    var format = script.getAttribute('data-format') === 'full' ? 'full' : 'compact';
    var langAttr = script.getAttribute('data-lang') || 'en';
    var lang = isLocale(langAttr) ? langAttr : 'en';
    var styleAttr = script.getAttribute('data-style') || 'rounded';
    var colorAttr = (script.getAttribute('data-color') || '').trim();
    var bgAttr = (script.getAttribute('data-bg') || script.getAttribute('data-background') || '').trim();
    var transparentAttr = script.getAttribute('data-transparent') === '1';

    // Origine réelle du script (absolue, même servi depuis un autre domaine).
    var origin;
    try {
      origin = new URL(script.src, win.location.href).origin;
    } catch {
      origin = win.location.origin;
    }
    if (!/^https?:\/\//i.test(origin)) origin = win.location.origin;

    var api = origin + '/api/widget/site/' + encodeURIComponent(key) + '?lang=' + encodeURIComponent(lang);
    var home = homeUrl(origin, lang);
    var baseLabels = makeLabels(lang);

    // Conteneur dimensionné dès le départ pour éviter le saut de mise en page.
    // Tout le style passe par la feuille du Shadow DOM (aucun style inline).
    var extraCss = '.w{border-radius:' + (styleAttr === 'sharp' ? '4px' : styleAttr === 'pill' ? '999px' : '12px') + '}';
    if (transparentAttr) extraCss += '.w{background:transparent;border-color:transparent}';
    else if (bgAttr && bgAttr !== 'transparent' && cssSafe(bgAttr)) extraCss += '.w{background:' + cssSafe(bgAttr) + '}';
    if (cssSafe(colorAttr)) extraCss += '.w{color:' + cssSafe(colorAttr) + '}';

    var host = doc.createElement('div');
    host.setAttribute('data-format', format === 'full' ? 'full' : 'compact');
    if (script.parentNode) script.parentNode.insertBefore(host, script.nextSibling);
    else if (doc.body) doc.body.appendChild(host);

    var shadow;
    if (host.attachShadow) shadow = host.attachShadow({ mode: 'open' });
    else return;
    applyCss(shadow, extraCss);

    var a = doc.createElement('a');
    a.className = 'w light';
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
    a.setAttribute('href', home);
    a.setAttribute('aria-label', baseLabels.aria);
    if (lang === 'he') {
      a.setAttribute('dir', 'rtl');
      a.setAttribute('lang', 'he');
    } else {
      a.setAttribute('lang', lang);
    }
    shadow.appendChild(a);

    var mq = null;
    try {
      mq = win.matchMedia ? win.matchMedia('(prefers-color-scheme: dark)') : null;
    } catch {
      mq = null;
    }
    var state = 'loading';
    function isDark() {
      if (themeAttr === 'dark') return true;
      if (themeAttr === 'light') return false;
      return Boolean(mq && mq.matches);
    }
    function applyClass() {
      var cls = 'w' + (format === 'full' ? ' full' : '') + (isDark() ? ' dark' : ' light');
      if (state === 'loading') cls += ' sk';
      a.className = cls;
    }
    function applyThemeListener() {
      applyClass();
    }
    try {
      if (themeAttr === 'auto' && mq) {
        if (mq.addEventListener) mq.addEventListener('change', applyThemeListener);
        else if (mq.addListener) mq.addListener(applyThemeListener);
      }
    } catch {}

    function isStale(iso) {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return false;
      return Date.now() - d.getTime() > 90 * 86400000;
    }
    function formatDate(iso, locale) {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      var intl = locale === 'fr' ? 'fr-FR' : locale === 'he' ? 'he-IL' : 'en-US';
      try {
        return d.toLocaleDateString(intl, { day: '2-digit', month: '2-digit', year: 'numeric' });
      } catch {
        return '';
      }
    }
    function logoNode() {
      var logo = el('span', 'logo', 'clairmark');
      logo.appendChild(el('span', 'trait'));
      return logo;
    }

    function buildLoading() {
      state = 'loading';
      a.setAttribute('href', home);
      a.setAttribute('aria-label', baseLabels.aria);
      a.removeAttribute('dir');
      if (lang === 'he') a.setAttribute('dir', 'rtl');
      a.textContent = '';
      a.appendChild(logoNode());
      a.appendChild(el('span', 'meta', baseLabels.loading));
      applyClass();
    }

    function buildFallback() {
      // Repli silencieux : marque cliquable vers Clairmark, jamais de page d'erreur.
      state = 'error';
      a.setAttribute('href', home);
      a.setAttribute('aria-label', baseLabels.aria);
      a.textContent = '';
      a.appendChild(logoNode());
      applyClass();
    }

    function buildData(d) {
      state = 'data';
      a.setAttribute('href', d.reportUrl);
      a.setAttribute('lang', d.locale);
      a.setAttribute('dir', d.locale === 'he' ? 'rtl' : 'ltr');
      a.setAttribute('aria-label', d.labels.aria + ' — ' + (d.domain ? d.domain + ' : ' : '') + d.score + '/100');
      a.textContent = '';
      a.appendChild(logoNode());
      var score = el('span', 'score', String(d.score));
      score.appendChild(el('span', 'denom', '/100'));
      a.appendChild(score);
      var stale = isStale(d.date);
      var dateStr = formatDate(d.date, d.locale);
      if (format !== 'compact') {
        a.appendChild(el('span', stale ? 'verdict stale' : 'verdict', stale ? d.labels.stale : d.verdict));
        a.appendChild(el('span', 'meta', d.domain + (dateStr ? ' · ' + dateStr : '')));
      } else {
        a.appendChild(el('span', stale ? 'meta stale' : 'meta', stale ? d.labels.stale : dateStr));
      }
      applyClass();
    }

    // Cache local : affichage immédiat si valide, puis rafraîchissement discret.
    var cacheKey = 'cm_widget_v1:' + key + ':' + lang;
    function readCache() {
      try {
        var raw = win.localStorage.getItem(cacheKey);
        if (!raw) return null;
        var entry = JSON.parse(raw);
        if (!entry || typeof entry !== 'object') return null;
        if (Date.now() - (typeof entry.t === 'number' ? entry.t : 0) > TTL) return null;
        var payload = cleanPayload(entry.p, origin, lang);
        if (!payload) return null;
        return { payload: payload, etag: typeof entry.e === 'string' ? entry.e : '' };
      } catch {
        return null;
      }
    }
    function writeCache(d, etag) {
      try {
        win.localStorage.setItem(
          cacheKey,
          JSON.stringify({
            t: Date.now(),
            e: etag || '',
            p: {
              score: d.score,
              verdict: d.verdict,
              date: d.date,
              domain: d.domain,
              reportUrl: d.reportUrl,
              locale: d.locale,
              etag: d.etag || etag || '',
              labels: d.labels
            }
          })
        );
      } catch {}
    }

    var data = null;
    var lastEtag = null;
    var inflight = false;
    var dead = false;
    var lastFetch = 0;
    var retryTimer = null;

    function headerEtag(res) {
      try {
        return res && res.headers && res.headers.get ? res.headers.get('etag') || '' : '';
      } catch {
        return '';
      }
    }

    function finishOk(payload, res) {
      inflight = false;
      lastFetch = Date.now();
      if (!payload) return; // 304 : le rendu courant reste en place
      data = payload;
      lastEtag = payload.etag || headerEtag(res) || lastEtag;
      buildData(payload);
      writeCache(payload, lastEtag);
    }

    function finishError(attempt, status) {
      inflight = false;
      lastFetch = Date.now();
      var transient = status === 0 || status === 429 || status >= 500;
      if (transient && attempt < 1 && !data && !dead) {
        if (!retryTimer) {
          retryTimer = setTimeout(function () {
            retryTimer = null;
            request(1);
          }, RETRY_DELAY);
        }
        return;
      }
      if (!data) buildFallback();
    }

    function request(attempt) {
      if (inflight || dead) return;
      if (typeof win.fetch !== 'function') {
        buildFallback();
        return;
      }
      inflight = true;
      var headers = {};
      if (lastEtag) headers['If-None-Match'] = lastEtag;
      var options = { headers: headers, credentials: 'omit', cache: 'no-store' };
      var controller = null;
      var timer = null;
      try {
        if (typeof AbortController === 'function') {
          controller = new AbortController();
          options.signal = controller.signal;
          timer = setTimeout(function () {
            try {
              controller.abort();
            } catch {}
          }, FETCH_TIMEOUT);
        }
      } catch {}

      var pending;
      try {
        pending = win.fetch(api, options);
      } catch {
        if (timer) clearTimeout(timer);
        inflight = false;
        finishError(attempt, 0);
        return;
      }
      if (!pending || typeof pending.then !== 'function') {
        if (timer) clearTimeout(timer);
        inflight = false;
        finishError(attempt, 0);
        return;
      }
      pending.then(
        function (res) {
          if (timer) clearTimeout(timer);
          if (!res) {
            finishError(attempt, 0);
            return;
          }
          if (res.status === 304) {
            finishOk(null, res);
            return;
          }
          if (res.status === 404) {
            dead = true;
            finishError(attempt, 404);
            return;
          }
          if (!res.ok) {
            finishError(attempt, res.status || 0);
            return;
          }
          return res.text().then(
            function (text) {
              var json = null;
              try {
                json = text ? JSON.parse(text) : null;
              } catch {
                json = null;
              }
              var payload = cleanPayload(json, origin, lang);
              if (!payload) {
                finishError(attempt, 0);
                return;
              }
              finishOk(payload, res);
            },
            function () {
              finishError(attempt, 0);
            }
          );
        },
        function () {
          if (timer) clearTimeout(timer);
          finishError(attempt, 0);
        }
      );
    }

    // 1. Rendu immédiat : cache local s'il est valide, sinon état de chargement.
    try {
      var cached = readCache();
      if (cached) {
        data = cached.payload;
        lastEtag = cached.etag || cached.payload.etag || null;
        buildData(data);
      } else {
        buildLoading();
      }
    } catch {
      try {
        buildLoading();
      } catch {}
    }

    // 2. Requête réseau immédiate (non bloquante).
    request(0);

    // 3. Rafraîchissements discrets.
    try {
      setInterval(function () {
        if (!dead) request(0);
      }, REFRESH);
    } catch {}
    try {
      doc.addEventListener('visibilitychange', function () {
        if (doc.visibilityState === 'visible' && !dead && Date.now() - lastFetch > 60000) request(0);
      });
    } catch {}
    try {
      win.addEventListener('online', function () {
        if (!dead && Date.now() - lastFetch > 60000) request(0);
      });
    } catch {}
    try {
      if ('IntersectionObserver' in win) {
        var io = new IntersectionObserver(
          function (entries) {
            for (var i = 0; i < entries.length; i++) {
              if (entries[i].isIntersecting && !dead && Date.now() - lastFetch > 60000) request(0);
            }
          },
          { threshold: 0.1 }
        );
        io.observe(host);
      }
    } catch {}
  }

  try {
    var scripts = doc.querySelectorAll('script[data-site]');
    for (var i = 0; i < scripts.length; i++) {
      try {
        initWidget(scripts[i]);
      } catch {}
    }
  } catch {}
})();
