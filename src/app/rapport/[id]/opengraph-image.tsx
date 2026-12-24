import { getI18n } from '@/i18n/server';
import { localizeText } from '@/i18n/grid';
import { ImageResponse } from 'next/og';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';
import { ReportOg, OG_HEADERS, OG_SIZE } from '@/lib/clairmark/og';
import { loadDisplayFonts } from '@/lib/clairmark/og-fonts';
import { bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { findReportBySlug, getAuditDetails } from '@/lib/clairmark/storage/repo';

export const runtime = 'nodejs';
export const alt = 'Rapport public d’audit de preuve sociale Clairmark';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default async function ReportOpengraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { locale, t } = await getI18n();
  const { id } = await params;
  const report = await findReportBySlug(id);
  const details = await getAuditDetails(report?.auditId ?? id);
  const outcome = details ? outcomeFromDetails(details) : null;
  const fonts = await loadDisplayFonts();

  if (!details || !outcome) {
    // Image de repli neutre si le rapport n'existe pas ou n'est pas terminé.
    return new ImageResponse(
      (
        <div
          style={{
            width: 1200,
            height: 630,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'flex-start',
            gap: 18,
            padding: '60px 72px',
            background: '#F6FBFA',
            color: '#0E1F1F',
            fontFamily: 'Inter Display',
          }}
        >
          <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, letterSpacing: '-0.055em' }}>clairmark</div>
          <div style={{ display: 'flex', width: 70, height: 5, borderRadius: 99, background: '#FF6B5A' }} />
          <div style={{ display: 'flex', fontSize: 54, fontWeight: 700 }}>{t('Rapport public d’audit de preuve sociale')}</div>
          <div style={{ display: 'flex', fontSize: 26, color: '#5F6F6F' }}>{t(GRID_LABEL)}</div>
        </div>
      ),
      { ...OG_SIZE, fonts, headers: OG_HEADERS },
    );
  }

  const { audit } = details;
  const date = formatAuditDate(audit.completedAt ?? audit.createdAt);
  return new ImageResponse(
    (
      <ReportOg
        locale={locale}
        data={{
          domain: audit.domain,
          score: outcome.score,
          bandLabel: localizeText(locale, bandForScore(outcome.score).label),
          date,
          gridLabel: localizeText(locale, GRID_LABEL),
          pillars: outcome.subscores.map((p) => ({ label: localizeText(locale, p.label), earned: p.earned, max: p.max })),
        }}
      />
    ),
    { ...OG_SIZE, fonts, headers: OG_HEADERS },
  );
}
