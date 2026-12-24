(function () {
  'use strict';
  var scripts = document.querySelectorAll('script[data-site]');
  Array.prototype.forEach.call(scripts, function (script) {
    if (script.__cmWidget) return;
    script.__cmWidget = true;
    var key = script.getAttribute('data-site');
    if (!key) return;
    var themeAttr = script.getAttribute('data-theme') || 'auto';
    var format = script.getAttribute('data-format') || 'compact';
    var lang = script.getAttribute('data-lang') || 'en';
    var styleAttr = script.getAttribute('data-style') || 'rounded';
    var colorAttr = script.getAttribute('data-color') || '';
    var bgAttr = script.getAttribute('data-bg') || script.getAttribute('data-background') || '';
    var transparentAttr = script.getAttribute('data-transparent') === '1';
    var origin;
    try { origin = new URL(script.src).origin; } catch (e) { origin = window.location.origin; }
    var api = origin + '/api/widget/site/' + encodeURIComponent(key) + '?lang=' + encodeURIComponent(lang);

    var host = document.createElement('div');
    host.style.display = 'inline-block';
    script.parentNode.insertBefore(host, script.nextSibling);

    var shadow = host.attachShadow({ mode: 'open' });
    var style = document.createElement('style');
    style.textContent = [
      ':host{all:initial;font-family:system-ui,-apple-system,sans-serif}',
      '.w{display:inline-flex;align-items:center;gap:10px;padding:0 12px;height:64px;box-sizing:border-box;border-radius:12px;border:1px solid;cursor:pointer;text-decoration:none;color:inherit;max-width:100%}',
      '.w.full{height:120px;flex-direction:column;align-items:flex-start;justify-content:center;gap:6px}',
      '.logo{font-weight:700;font-size:13px;letter-spacing:-.03em}',
      '.trait{display:block;width:26px;height:2px;border-radius:2px;margin-top:2px}',
      '.score{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1}',
      '.denom{font-size:12px;opacity:.6;margin-left:2px}',
      '.meta{font-size:11px;opacity:.7}',
      '.verdict{font-size:12px;font-weight:600}',
      '.stale{color:#D9C69A;font-weight:600}',
      '.light{background:#F6FBFA;border-color:#C9DFDB;color:#0E1F1F}',
      '.light .trait{background:#FF6B5A}',
      '.light .logo{color:#0E1F1F}',
      '.dark{background:#0E1F1F;border-color:#2A3A3A;color:#F6FBFA}',
      '.dark .trait{background:#FF6B5A}',
      '.dark .logo{color:#F6FBFA}',
    ].join('');
    shadow.appendChild(style);

    var a = document.createElement('a');
    a.setAttribute('rel', 'noopener noreferrer');
    a.setAttribute('target', '_blank');
    a.setAttribute('aria-label', 'Clairmark');
    shadow.appendChild(a);

    var resolvedTheme = themeAttr;
    function isDark() {
      if (resolvedTheme === 'dark') return true;
      if (resolvedTheme === 'light') return false;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    function applyTheme() {
      a.className = 'w ' + (format === 'compact' ? '' : 'full ') + (isDark() ? 'dark' : 'light');
    }
    function applyCustomization() {
      var radius = styleAttr === 'sharp' ? '4px' : styleAttr === 'pill' ? '999px' : '12px';
      a.style.borderRadius = radius;
      if (transparentAttr) {
        a.style.background = 'transparent';
        a.style.borderColor = 'transparent';
      } else if (bgAttr && bgAttr !== 'transparent') {
        a.style.background = bgAttr;
      }
      if (colorAttr) {
        a.style.color = colorAttr;
      }
    }
    applyTheme();
    applyCustomization();
    if (themeAttr === 'auto' && window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
    }

    var lastEtag = null;
    var data = null;
    var lastFetch = 0;
    var visible = true;

    function render() {
      if (!data) {
        a.textContent = '';
        var span = document.createElement('span');
        span.className = 'meta';
        span.textContent = (window.__cmWidgetLabels && window.__cmWidgetLabels.loading) || 'Loading…';
        a.appendChild(span);
        return;
      }
      a.href = data.reportUrl;
      a.setAttribute('aria-label', (data.labels && data.labels.aria || 'Clairmark') + ' — ' + data.domain + ' : ' + data.score + '/100');
      a.textContent = '';
      var wrap = document.createElement('span');
      wrap.style.display = 'contents';
      // logo
      var logo = document.createElement('span');
      logo.className = 'logo';
      logo.textContent = 'clairmark';
      var trait = document.createElement('span');
      trait.className = 'trait';
      logo.appendChild(trait);
      a.appendChild(logo);
      // score
      var score = document.createElement('span');
      score.className = 'score';
      score.textContent = data.score;
      var denom = document.createElement('span');
      denom.className = 'denom';
      denom.textContent = '/100';
      score.appendChild(denom);
      a.appendChild(score);
      if (format !== 'compact') {
        var verdict = document.createElement('span');
        verdict.className = 'verdict';
        var stale = isStale(data.date);
        if (stale) { verdict.className = 'verdict stale'; verdict.textContent = (data.labels && data.labels.stale) || 'Refresh needed'; }
        else verdict.textContent = data.verdict;
        a.appendChild(verdict);
        var meta = document.createElement('span');
        meta.className = 'meta';
        meta.textContent = data.domain + ' · ' + formatDate(data.date, data.locale);
        a.appendChild(meta);
      } else {
        var meta2 = document.createElement('span');
        meta2.className = 'meta';
        var stale2 = isStale(data.date);
        meta2.textContent = stale2 ? ((data.labels && data.labels.stale) || 'Refresh needed') : formatDate(data.date, data.locale);
        if (stale2) meta2.className = 'meta stale';
        a.appendChild(meta2);
      }
    }

    function isStale(iso) {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return false;
      return (Date.now() - d.getTime()) > 90 * 86400000;
    }
    function formatDate(iso, locale) {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      var intl = locale === 'fr' ? 'fr-FR' : locale === 'he' ? 'he-IL' : 'en-US';
      return d.toLocaleDateString(intl, { day: '2-digit', month: '2-digit', year: 'numeric' });
    }

    function fetchWidget() {
      if (!visible) return;
      var headers = {};
      if (lastEtag) headers['If-None-Match'] = lastEtag;
      fetch(api, { headers: headers, credentials: 'omit' })
        .then(function (res) {
          if (res.status === 304) return null;
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function (json) {
          if (json) {
            data = json;
            lastEtag = json.etag || lastEtag;
            render();
          }
        })
        .catch(function () {});
    }

    // visibility
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          visible = e.isIntersecting;
          if (visible) fetchWidget();
        });
      }, { threshold: 0.1 });
      io.observe(host);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && visible) fetchWidget();
    });

    fetchWidget();
    setInterval(function () { fetchWidget(); }, 15 * 60 * 1000);
  });
})();