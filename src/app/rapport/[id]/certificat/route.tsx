import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';
import { findReportBySlug, getAuditDetails } from '@/lib/clairmark/storage/repo';
import { outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { BADGE_REFRESH_DAYS, bandForScore } from '@/lib/clairmark/scoring';
import { loadDisplayFonts } from '@/lib/clairmark/og-fonts';
import { translate } from '@/i18n/translate';
import type { Locale } from '@/i18n/config';
import { formatLongDate } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/* ImageResponse ne lit pas les woff2 : on réutilise les TTF embarqués,
   les mêmes que l'image Open Graph. Aucune requête vers Google Fonts. */

const INK = '#070A09';
const PAPER = '#F4F1EA';
const DIM = 'rgba(244,241,234,0.55)';
const FAINT = 'rgba(244,241,234,0.10)';
const TEAL = '#7FD9CC';
const GOLD = '#D9C69A';
const CORAL = '#FF6B5A';

function localeFromRequest(request: Request): Locale {
  const url = new URL(request.url);
  const q = url.searchParams.get('lang');
  if (q === 'fr' || q === 'he' || q === 'en') return q;
  const referer = request.headers.get('referer') ?? '';
  try {
    const path = new URL(referer).pathname;
    if (path === '/fr' || path.startsWith('/fr/')) return 'fr';
    if (path === '/he' || path.startsWith('/he/')) return 'he';
  } catch {
    // ignore
  }
  const cookie = request.headers.get('cookie') ?? '';
  const match = cookie.match(/(?:^|;\s*)cm_locale=(fr|he|en)/);
  if (match) return match[1] as Locale;
  return 'en';
}

function auditNumber(auditId: string, year: number): string {
  let hash = 0;
  for (let i = 0; i < auditId.length; i++) hash = (hash * 31 + auditId.charCodeAt(i)) >>> 0;
  return `CM-${year}-${String((hash % 99999) + 1).padStart(5, '0')}`;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await findReportBySlug(id);
  const details = await getAuditDetails(report?.auditId ?? id);
  if (!details || details.audit.status !== 'termine') notFound();
  const outcome = outcomeFromDetails(details);
  if (!outcome) notFound();

  const { audit } = details;
  const locale = localeFromRequest(request);
  const tr = (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatLongDate(auditedAtIso.slice(0, 10), locale);
  const number = auditNumber(audit.id, new Date(auditedAtIso).getFullYear());
  const band = bandForScore(outcome.score);
  const stale = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
  const topBrakesCount = outcome.topBrakes?.length ?? 0;
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, '');
  const reportUrl = `${appUrl}/rapport/${reportId}`;
  const fonts = await loadDisplayFonts();
  const pillars = outcome.subscores ?? [];

  return new ImageResponse(
    (
      <div
        style={{
          width: 1440,
          height: 1000,
          display: 'flex',
          position: 'relative',
          background: `linear-gradient(135deg, ${INK} 0%, #080B0A 100%)`,
          color: PAPER,
          fontFamily: 'Inter Display',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: -140,
            left: -100,
            width: 460,
            height: 460,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(127,217,204,0.12) 0%, rgba(127,217,204,0) 70%)',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -180,
            right: -140,
            width: 560,
            height: 560,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(255,107,90,0.10) 0%, rgba(255,107,90,0) 70%)',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 14,
            left: 14,
            right: 14,
            bottom: 14,
            border: `1px solid ${FAINT}`,
            borderRadius: 4,
            display: 'flex',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 52,
            left: 64,
            right: 64,
            bottom: 44,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* En-tête */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, letterSpacing: '-0.05em', color: PAPER }}>
                  clairmark
                </div>
                <div style={{ display: 'flex', width: 124, height: 5, borderRadius: 3, background: CORAL, marginTop: 3 }} />
              </div>
              <div
                style={{
                  display: 'flex',
                  marginTop: 16,
                  fontSize: 11,
                  letterSpacing: '4px',
                  textTransform: 'uppercase',
                  color: DIM,
                }}
              >
                {tr('Certificat de preuve sociale')}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 6,
                fontSize: 11,
                letterSpacing: '1px',
                color: DIM,
              }}
            >
              <div style={{ display: 'flex', fontSize: 13, fontWeight: 600, letterSpacing: '2px', color: PAPER }}>
                {tr('N°')} {number}
              </div>
              <div style={{ display: 'flex' }}>{tr('Grille v3 · 6 piliers · 26 critères')}</div>
              <div style={{ display: 'flex' }}>{tr('Vérifiable en ligne')}</div>
            </div>
          </div>

          {/* Corps */}
          <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: 56 }}>
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div
                style={{
                  display: 'flex',
                  fontSize: 14,
                  letterSpacing: '6px',
                  textTransform: 'uppercase',
                  color: TEAL,
                }}
              >
                {audit.domain}
              </div>
              <div style={{ display: 'flex', fontSize: 46, fontWeight: 600, lineHeight: 1.12, letterSpacing: '-0.02em', marginTop: 26 }}>
                {tr('Rapport daté du {date}.', { date })}
              </div>
              <div style={{ display: 'flex', fontSize: 46, fontWeight: 500, lineHeight: 1.12, letterSpacing: '-0.02em', color: DIM }}>
                {tr('Score de crédibilité vérifié à la source.')}
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', marginTop: 40 }}>
                <div style={{ display: 'flex', fontSize: 240, fontWeight: 700, lineHeight: 0.82, letterSpacing: '-0.06em' }}>
                  {outcome.score}
                </div>
                <div style={{ display: 'flex', fontSize: 44, color: 'rgba(244,241,234,0.35)', marginBottom: 26, marginLeft: 8 }}>
                  /100
                </div>
                <div
                  style={{
                    display: 'flex',
                    marginLeft: 28,
                    marginBottom: 44,
                    border: `1px solid ${GOLD}`,
                    color: GOLD,
                    padding: '8px 16px',
                    borderRadius: 2,
                    fontSize: 13,
                    letterSpacing: '2px',
                    textTransform: 'uppercase',
                  }}
                >
                  {tr(band.label)}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 40, marginTop: 18, fontSize: 13, color: DIM }}>
                <div style={{ display: 'flex' }}>
                  {topBrakesCount === 0
                    ? tr('Aucune priorité ouverte')
                    : tr('Éditeur identifié · {count} priorité(s) ouverte(s)', { count: topBrakesCount })}
                </div>
                <div style={{ display: 'flex' }}>{stale ? tr('Badge à actualiser dans 90 jours') : tr('Badge à jour')}</div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 34, width: 760 }}>
                {[pillars.slice(0, 3), pillars.slice(3, 6)].map((row, ri) => (
                  <div key={ri} style={{ display: 'flex', gap: 26 }}>
                    {row.map((p) => {
                      const pct = p.max > 0 ? Math.round((p.earned / p.max) * 100) : 0;
                      return (
                        <div key={p.pillarId} style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 13 }}>
                            <span style={{ color: 'rgba(244,241,234,0.78)' }}>{tr(p.label)}</span>
                            <span style={{ color: DIM }}>
                              {p.earned}/{p.max}
                            </span>
                          </div>
                          <div style={{ display: 'flex', height: 2, background: 'rgba(255,255,255,0.09)', width: '100%' }}>
                            <div style={{ display: 'flex', height: 2, background: TEAL, width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Sceau */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 330 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 300,
                  height: 300,
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.35)',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 14,
                    left: 14,
                    right: 14,
                    bottom: 14,
                    borderRadius: 999,
                    border: '1px dashed rgba(255,255,255,0.16)',
                    display: 'flex',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: 34,
                    left: 34,
                    right: 34,
                    bottom: 34,
                    borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.10)',
                    display: 'flex',
                  }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ display: 'flex', fontSize: 10, letterSpacing: '4px', color: DIM }}>CLAIRMARK</div>
                  <div style={{ display: 'flex', fontSize: 8, letterSpacing: '2px', color: 'rgba(244,241,234,0.35)', marginTop: 6 }}>
                    {tr('CONTRÔLE DE PREUVE')}
                  </div>
                  <div style={{ display: 'flex', fontSize: 86, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.05em', marginTop: 10 }}>
                    {outcome.score}
                  </div>
                  <div style={{ display: 'flex', width: 46, height: 1, background: 'rgba(255,255,255,0.3)', marginTop: 12 }} />
                  <div style={{ display: 'flex', fontSize: 11, letterSpacing: '3px', color: TEAL, marginTop: 12 }}>{date}</div>
                  <div style={{ display: 'flex', width: 6, height: 6, borderRadius: 99, background: CORAL, marginTop: 16 }} />
                </div>
              </div>
            </div>
          </div>

          {/* Pied */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              borderTop: `1px solid ${FAINT}`,
              paddingTop: 20,
              gap: 24,
              fontSize: 11,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: 'rgba(244,241,234,0.42)' }}>
              <div style={{ display: 'flex' }}>{tr('Édité par Paul Dumas · particulier · Paris, France')}</div>
              <div style={{ display: 'flex' }}>
                {tr('Ce certificat atteste uniquement des constats de l’audit à cette date. Ce n’est pas une certification.')}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              <div style={{ display: 'flex', color: 'rgba(244,241,234,0.42)' }}>{tr('Rapport public et preuves')}</div>
              <div style={{ display: 'flex', color: TEAL }}>{reportUrl}</div>
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1440, height: 1000, fonts: fonts as never },
  );
}
