import { getI18n } from '@/i18n/server';
import { localizedPath } from '@/i18n/config';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ScoreBadge } from '@/components/ScoreBadge';
import { BADGE_REFRESH_DAYS, formatAuditDate } from '@/lib/clairmark/scoring';
import { getAuditDetails } from '@/lib/clairmark/storage/repo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
  title: t("Badge intégré"),
  robots: { index: false, follow: false },
};
}

/**
 * Page du badge intégré en iframe sur un site client : fond transparent,
 * hauteur fixe 64 px, thème clair (?theme=light) ou sombre (?theme=dark).
 * Le logo est vectoriel et Inter Display est servie par le site (fichiers
 * embarqués dans le projet). Le clic mène au rapport public (target=_top).
 */
export default async function BadgeEmbedPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ theme?: string; lang?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const details = await getAuditDetails(id);
  if (!details || details.audit.status !== 'termine' || details.audit.score === null) notFound();
  const { audit, report } = details;
  const score = audit.score;
  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatAuditDate(auditedAtIso);
  const stale = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
  const theme = query.theme === 'dark' ? 'dark' : 'light';
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const rawLang = query.lang;
  const lang = rawLang === 'fr' || rawLang === 'he' ? rawLang : 'en';
  const reportUrl = localizedPath(`/rapport/${reportId}`, lang);

  return (
    <div className="cm-embed" style={{ background: 'transparent' }}>
      <style>{`html,body{background:transparent!important;margin:0;padding:0;overflow:hidden}`}</style>
      <ScoreBadge
        score={score ?? 0}
        date={date}
        domain={audit.domain}
        stale={stale}
        variant={theme === 'dark' ? 'dark' : 'neutral'}
        href={reportUrl}
      />
    </div>
  );
}
