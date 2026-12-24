import { getI18n } from '@/i18n/server';
import { ImageResponse } from 'next/og';
import { badgeSvgWidth } from '@/lib/clairmark/badge-svg';
import { BadgeCardPng } from '@/lib/clairmark/og';
import { loadDisplayFonts } from '@/lib/clairmark/og-fonts';
import { BADGE_REFRESH_DAYS, formatAuditDate } from '@/lib/clairmark/scoring';
import { getAudit } from '@/lib/clairmark/storage/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Badge PNG haute résolution (×2, fond transparent) pour le téléchargement :
 * logo vectoriel, Inter Display embarquée, score, domaine audité et date.
 * ?theme=dark → texte clair pour les fonds sombres.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { locale, t } = await getI18n();
  const { id } = await context.params;
  const audit = await getAudit(id);
  if (!audit || audit.status !== 'termine' || audit.score === null) {
    return new Response(t("Badge indisponible : audit introuvable ou non terminé."), {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }
  const url = new URL(request.url);
  const download = url.searchParams.get('download') === '1';
  const rawLang = url.searchParams.get('lang');
  const lang = rawLang === 'fr' || rawLang === 'he' || rawLang === 'en' ? rawLang : locale;
  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatAuditDate(auditedAtIso);
  const stale = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
  const width = Math.max(760, badgeSvgWidth({ score: audit.score, date, domain: audit.domain, stale, lang }) * 2);
  const height = 128;
  const fonts = await loadDisplayFonts();
  const image = new ImageResponse(
    <BadgeCardPng
      data={{ score: audit.score, date, domain: audit.domain, stale }}
      width={width}
      height={height}
      locale={lang}
    />,
    {
      width,
      height,
      fonts,
      headers: { 'cache-control': 'public, max-age=1800, stale-while-revalidate=600' },
    },
  );
  if (download) {
    const safeDomain = audit.domain.replace(/[^a-z0-9.-]/gi, '-');
    const filename = `badge-clairmark-${safeDomain}-${date.replace(/\./g, '-')}@2x.png`;
    image.headers.set('content-disposition', `attachment; filename="${filename}"`);
  }
  return image;
}
