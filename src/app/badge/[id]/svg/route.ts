import { renderBadgeSvg } from '@/lib/clairmark/badge-svg';
import { BADGE_REFRESH_DAYS, formatAuditDate } from '@/lib/clairmark/scoring';
import { getAudit } from '@/lib/clairmark/storage/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Image SVG du badge public (logo vectoriel, Inter Display en courbes).
 * Le score vient de l'audit persisté : il n'est jamais modifiable par le client.
 * « à actualiser » après 90 jours. Thème clair (défaut) ou sombre : ?theme=dark.
 * Téléchargement : ?download=1.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const audit = await getAudit(id);
  if (!audit || audit.status !== 'termine' || audit.score === null) {
    return new Response('Badge indisponible : audit introuvable ou non terminé.', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }
  const url = new URL(request.url);
  const theme = url.searchParams.get('theme') === 'dark' ? 'dark' : 'light';
  const rawLang = url.searchParams.get('lang');
  const lang = rawLang === 'fr' || rawLang === 'he' ? rawLang : (url.searchParams.get('lang') === 'en' ? 'en' : undefined);
  const download = url.searchParams.get('download') === '1';
  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatAuditDate(auditedAtIso);
  const stale = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
  const svg = renderBadgeSvg({ score: audit.score, date, domain: audit.domain, stale, theme, lang: lang ?? 'en' });
  const headers: Record<string, string> = {
    'content-type': 'image/svg+xml; charset=utf-8',
    'cache-control': 'public, max-age=1800, stale-while-revalidate=600',
    'x-content-type-options': 'nosniff',
  };
  if (download) {
    const safeDomain = audit.domain.replace(/[^a-z0-9.-]/gi, '-');
    headers['content-disposition'] = `attachment; filename="badge-clairmark-${safeDomain}-${date.replace(/\./g, '-')}${theme === 'dark' ? '-sombre' : ''}.svg"`;
  }
  return new Response(svg, { status: 200, headers });
}
