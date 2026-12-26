import { dirFor, localizedPath, type Locale } from '@/i18n/config';
import { translate } from '@/i18n/translate';
import { WORDMARK_PATH, WORDMARK_TRAIT, WORDMARK_VIEWBOX } from '@/lib/clairmark/brand/logo-paths';
import { BRAND, wordmarkWidth } from '@/lib/clairmark/brand/wordmark';
import { getEnv } from '@/lib/clairmark/env';
import { BADGE_REFRESH_DAYS, formatAuditDate } from '@/lib/clairmark/scoring';
import { getBadgeEmbedData } from '@/lib/clairmark/storage/repo';
import { parseBadgeFormat, renderBadgeFormat } from '@/lib/clairmark/badge-formats';

/**
 * Badge intégré en iframe sur un site client.
 *
 * Route autonome (pas de layout, pas de JavaScript, pas de cookie, pas de
 * session) : HTML + CSS en ligne uniquement. Fond transparent, hauteur exacte
 * 64 px, thème clair (?theme=light) ou sombre (?theme=dark), langue
 * ?lang=en|fr|he (hébreu en RTL). Le clic ouvre le rapport public dans la
 * nouvel onglet (target="_blank", rel="noopener noreferrer").
 */
export const dynamic = 'force-dynamic';

const EMBED_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'content-security-policy': 'frame-ancestors *',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'x-content-type-options': 'nosniff',
  // Le score peut changer après un ré-audit : cache court et revalidation en arrière-plan.
  'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400',
} as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseLang(value: string | null): Locale {
  return value === 'fr' || value === 'he' ? value : 'en';
}

function notFoundPage(): Response {
  return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Badge not found</title></head><body></body></html>', {
    status: 404,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': 'frame-ancestors *',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
    },
  });
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const details = await getBadgeEmbedData(id);
  if (!details || details.audit.status !== 'termine' || details.audit.score === null) {
    return notFoundPage();
  }
  const { audit, report } = details;
  const score = Math.max(0, Math.min(100, Math.round(details.audit.score ?? 0)));
  const lang = parseLang(url.searchParams.get('lang'));
  const dark = url.searchParams.get('theme') === 'dark';
  const format = parseBadgeFormat(url.searchParams.get('format'));
  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatAuditDate(auditedAtIso);
  const stale = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
  const staleLabel = stale ? translate(lang, '· à actualiser') : '';
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const href = `${getEnv().appUrl}${localizedPath(`/rapport/${reportId}`, lang)}`;
  const domain = audit.domain;
  const aria = translate(lang, 'clairmark · Audité le {date}{stale}{domain} · {score}/100 · Calculer le vôtre →', {
    date,
    stale: stale ? translate(lang, ' · à actualiser') : '',
    domain: ` · ${domain}`,
    score,
  });
  const meta = `${translate(lang, 'Audité le')} ${date}${staleLabel}`;
  const cta = translate(lang, 'Calculer le vôtre →');
  const logoWidth = Math.round(wordmarkWidth(22) * 100) / 100;
  // Le SVG du badge utilise directement le viewBox du wordmark : pas de
  // transformation supplémentaire (sinon le logo est mis à l'échelle deux fois).
  const logoColor = dark ? BRAND.paper : BRAND.ink;
  const logo = `<path d="${WORDMARK_PATH}" fill="${logoColor}"/><rect x="${WORDMARK_TRAIT.x}" y="${WORDMARK_TRAIT.y}" width="${WORDMARK_TRAIT.width}" height="${WORDMARK_TRAIT.height}" rx="${WORDMARK_TRAIT.rx}" fill="${BRAND.coral}"/>`;
  const docTitle = translate(lang, 'Badge Clairmark — {domain} : {score}/100, audité le {date}{stale}', {
    domain,
    score,
    date,
    stale: stale ? translate(lang, ', à actualiser') : '',
  });

  // Nouveaux formats (?format=laurier-clair, etc.). Sans paramètre ou format
  // inconnu : bannière actuelle, strictement inchangée ci-dessous.
  if (format !== 'banniere') {
    const html = renderBadgeFormat({ format, score, domain, date, stale, href, aria, docTitle, lang, dark });
    return new Response(html, { status: 200, headers: EMBED_HEADERS });
  }

  const css = `
@font-face{font-family:"Badge Inter";src:url("/fonts/InterDisplay-SemiBold.woff2") format("woff2");font-weight:600;font-style:normal;font-display:swap}
@font-face{font-family:"Badge Inter";src:url("/fonts/InterDisplay-Bold.woff2") format("woff2");font-weight:700;font-style:normal;font-display:swap}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0;background:transparent!important;overflow:hidden;width:100%;height:64px}
body{font-family:"Badge Inter","Inter",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.badge{display:inline-flex;align-items:center;gap:14px;height:64px;max-width:100%;padding:0 18px;border-radius:14px;border:1.5px solid ${dark ? 'rgba(127,217,204,.4)' : '#C9DFDB'};background:${dark ? BRAND.ink : '#FFFFFF'};color:${dark ? BRAND.paper : BRAND.ink};font-size:.8125rem;font-weight:600;line-height:1.2;text-decoration:none;white-space:nowrap;vertical-align:top}
.badge:hover{border-color:${dark ? BRAND.lagoon : BRAND.ink};color:${dark ? BRAND.paper : BRAND.ink}}
.logo{display:inline-flex;flex:none;height:22px;width:${logoWidth}px}
.logo svg{display:block;height:22px;width:${logoWidth}px}
.divider{width:1px;height:32px;flex:none;background:${dark ? 'rgba(127,217,204,.28)' : '#C9DFDB'}}
.score{display:inline-flex;align-items:baseline;gap:3px;font-weight:700;font-size:1.75rem;letter-spacing:-.03em;line-height:1;color:${dark ? BRAND.paper : BRAND.ink};white-space:nowrap;font-variant-numeric:tabular-nums lining-nums}
.denom{font-weight:600;font-size:.8125rem;letter-spacing:0;color:${dark ? 'rgba(246,251,250,.74)' : BRAND.slate}}
.info{display:flex;flex-direction:column;gap:3px;line-height:1.2;min-width:0;text-align:start}
.domain{max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:.8125rem;color:${dark ? BRAND.paper : BRAND.ink}}
.meta{font-weight:600;font-size:.72rem;color:${dark ? 'rgba(246,251,250,.74)' : BRAND.slate};white-space:nowrap}
.cta{color:${dark ? BRAND.lagoon : BRAND.tealText};font-weight:600;font-size:.78rem;white-space:nowrap}
@media (max-width:480px){
  .badge{gap:10px;padding:0 12px}
  .score{font-size:1.5rem}
  .cta{display:none}
  .domain{max-width:82px}
}
`.trim();

  const html = `<!doctype html>
<html lang="${lang}" dir="${dirFor(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(docTitle)}</title>
<style>${css}</style>
</head>
<body>
<a class="badge${dark ? ' badge--dark' : ''}" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(aria)}"><span class="logo" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${WORDMARK_VIEWBOX}" width="${logoWidth}" height="22" focusable="false">${logo}</svg></span><span class="divider" aria-hidden="true"></span><strong class="score">${score}<span class="denom">/100</span></strong><span class="info"><span class="domain">${escapeHtml(domain)}</span><span class="meta">${escapeHtml(meta)}</span></span><span class="cta">${escapeHtml(cta)}</span></a>
</body>
</html>`;

  return new Response(html, { status: 200, headers: EMBED_HEADERS });
}
