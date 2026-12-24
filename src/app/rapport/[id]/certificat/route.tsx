import { ImageResponse } from 'next/og';
import fs from 'node:fs/promises';
import path from 'node:path';
import { notFound } from 'next/navigation';
import { findReportBySlug, getAuditDetails } from '@/lib/clairmark/storage/repo';
import { outcomeFromDetails } from '@/lib/clairmark/server/report-data';
import { bandForScore, formatAuditDate } from '@/lib/clairmark/scoring';
import { BADGE_REFRESH_DAYS } from '@/lib/clairmark/scoring';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function loadFonts() {
  const displayDir = path.join(process.cwd(), 'src', 'fonts', 'og');
  const display = await Promise.all(
    [
      { file: 'InterDisplay-Medium.ttf', weight: 500 },
      { file: 'InterDisplay-SemiBold.ttf', weight: 600 },
      { file: 'InterDisplay-Bold.ttf', weight: 700 },
    ].map(async ({ file, weight }) => {
      const buf = await fs.readFile(path.join(displayDir, file));
      const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      return { name: 'Inter Display', data, weight, style: 'normal' as const };
    }),
  );
  let mono: { name: string; data: ArrayBuffer; weight: 400 | 500; style: 'normal' }[] = [];
  try {
    const monoBuf = await fs.readFile(path.join(process.cwd(), 'src', 'fonts', 'JetBrainsMono-Regular.woff2'));
    const data = monoBuf.buffer.slice(monoBuf.byteOffset, monoBuf.byteOffset + monoBuf.byteLength) as ArrayBuffer;
    mono = [{ name: 'JetBrains Mono', data, weight: 400, style: 'normal' }];
  } catch {
    mono = [];
  }
  return [...display, ...mono];
}

function auditNumber(auditId: string, year: number): string {
  let hash = 0;
  for (let i = 0; i < auditId.length; i++) hash = (hash * 31 + auditId.charCodeAt(i)) >>> 0;
  return `CM-${year}-${String((hash % 99999) + 1).padStart(5, '0')}`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await findReportBySlug(id);
  const details = await getAuditDetails(report?.auditId ?? id);
  if (!details || details.audit.status !== 'termine') notFound();
  const outcome = outcomeFromDetails(details);
  if (!outcome) notFound();
  const { audit } = details;
  const auditedAtIso = audit.completedAt ?? audit.createdAt;
  const date = formatAuditDate(auditedAtIso);
  const year = new Date(auditedAtIso).getFullYear();
  const number = auditNumber(audit.id, year);
  const band = bandForScore(outcome.score);
  const stale = Math.floor((Date.now() - new Date(auditedAtIso).getTime()) / 86_400_000) > BADGE_REFRESH_DAYS;
  const topBrakesCount = outcome.topBrakes?.length ?? 0;
  const reportId = report?.publicSlug ?? report?.id ?? audit.id;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://clairmark.fr';
  const reportUrl = `${appUrl}/rapport/${reportId}`;
  const fonts = await loadFonts();
  const monoFamily = fonts.some((f) => f.name === 'JetBrains Mono') ? 'JetBrains Mono' : 'Inter Display';

  const pillars = outcome.subscores;

  return new ImageResponse(
    (
      <div
        style={{
          width: 1440,
          height: 1000,
          display: 'flex',
          position: 'relative',
          background: 'linear-gradient(135deg, #070A09 0%, #080B0A 100%)',
          color: '#F4F1EA',
          fontFamily: 'Inter Display',
          padding: 0,
        }}
      >
        {/* halo teal haut */}
        <div
          style={{
            position: 'absolute',
            top: -120,
            left: -80,
            width: 420,
            height: 420,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(127,217,204,0.12) 0%, rgba(127,217,204,0) 70%)',
            display: 'flex',
          }}
        />
        {/* halo corail bas droite */}
        <div
          style={{
            position: 'absolute',
            bottom: -160,
            right: -120,
            width: 520,
            height: 520,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(255,107,90,0.10) 0%, rgba(255,107,90,0) 70%)',
            display: 'flex',
          }}
        />
        {/* filet bord */}
        <div
          style={{
            position: 'absolute',
            top: 14,
            left: 14,
            right: 14,
            bottom: 14,
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 4,
            display: 'flex',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 40,
            left: 56,
            right: 56,
            bottom: 40,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {/* header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', fontFamily: 'Inter Display', fontSize: 26, fontWeight: 700, letterSpacing: '-0.05em' }}>clairmark</div>
                <div style={{ display: 'flex', width: 34, height: 3, borderRadius: 2, background: '#FF6B5A', marginLeft: 4 }} />
              </div>
              <div style={{ display: 'flex', fontSize: 11, letterSpacing: '3px', textTransform: 'uppercase', color: 'rgba(244,241,234,0.55)', fontFamily: monoFamily, fontWeight: 400 }}>
                Certificat de preuve sociale
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, fontFamily: monoFamily, fontSize: 11, color: 'rgba(244,241,234,0.55)' }}>
              <div style={{ display: 'flex', color: '#F4F1EA', fontSize: 13, fontWeight: 500 }}>N° {number}</div>
              <div style={{ display: 'flex' }}>Grille v3 · 6 piliers · 26 critères</div>
              <div style={{ display: 'flex' }}>Vérifiable en ligne</div>
            </div>
          </div>

          {/* body */}
          <div style={{ display: 'flex', gap: 48, flex: 1, marginTop: 24 }}>
            {/* left */}
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1.1, justifyContent: 'center', gap: 18 }}>
              <div style={{ display: 'flex', fontSize: 13, letterSpacing: '4px', textTransform: 'uppercase', color: '#7FD9CC', fontFamily: monoFamily }}>
                {audit.domain}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ display: 'flex', fontSize: 40, fontWeight: 600, lineHeight: 1.1, color: '#F4F1EA' }}>
                  Rapport daté du {date}.
                </div>
                <div style={{ display: 'flex', fontSize: 40, fontWeight: 600, lineHeight: 1.1, color: 'rgba(244,241,234,0.55)' }}>
                  Score de crédibilité vérifié à la source.
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 8 }}>
                <div style={{ display: 'flex', fontSize: 220, fontWeight: 700, lineHeight: 0.9, fontVariantNumeric: 'tabular-nums' }}>
                  {outcome.score}
                </div>
                <div style={{ display: 'flex', fontSize: 40, color: 'rgba(244,241,234,0.55)', marginBottom: 18 }}>/100</div>
                <div
                  style={{
                    display: 'flex',
                    marginLeft: 18,
                    border: '1px solid #D9C69A',
                    color: '#D9C69A',
                    padding: '6px 14px',
                    borderRadius: 999,
                    fontSize: 13,
                    letterSpacing: '1px',
                    textTransform: 'uppercase',
                    fontFamily: monoFamily,
                    alignSelf: 'center',
                  }}
                >
                  {band.label}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                <div style={{ display: 'flex', fontSize: 13, color: 'rgba(244,241,234,0.55)' }}>
                  {topBrakesCount === 0
                    ? 'Aucune priorité ouverte'
                    : `Éditeur identifié · ${topBrakesCount} priorité${topBrakesCount > 1 ? 's' : ''} ouverte${topBrakesCount > 1 ? 's' : ''}`}
                </div>
                <div style={{ display: 'flex', fontSize: 13, color: 'rgba(244,241,234,0.55)' }}>
                  {stale ? 'Badge à actualiser dans 90 jours' : 'Badge à jour'}
                </div>
              </div>

              {/* pillars */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
                {[pillars.slice(0, 3), pillars.slice(3, 6)].map((row, ri) => (
                  <div key={ri} style={{ display: 'flex', gap: 16 }}>
                    {row.map((p) => {
                      const pct = p.max > 0 ? Math.round((p.earned / p.max) * 100) : 0;
                      return (
                        <div key={p.pillarId} style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                            <span style={{ color: 'rgba(244,241,234,0.8)' }}>{p.label}</span>
                            <span style={{ fontFamily: monoFamily, color: 'rgba(244,241,234,0.55)' }}>
                              {p.earned}/{p.max}
                            </span>
                          </div>
                          <div style={{ display: 'flex', height: 3, background: 'rgba(255,255,255,0.08)', borderRadius: 2, width: '100%' }}>
                            <div style={{ display: 'flex', height: 3, background: '#7FD9CC', width: `${pct}%`, borderRadius: 2 }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* right: seal */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 340 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 290,
                  height: 290,
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.25)',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.12)',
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
                    borderRadius: 999,
                    border: '1px dashed rgba(255,255,255,0.18)',
                    display: 'flex',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', fontSize: 10, letterSpacing: '3px', color: 'rgba(244,241,234,0.55)', fontFamily: monoFamily }}>
                      SCORE
                    </div>
                    <div style={{ display: 'flex', fontSize: 72, fontWeight: 700, lineHeight: 0.9, fontVariantNumeric: 'tabular-nums' }}>
                      {outcome.score}
                    </div>
                    <div style={{ display: 'flex', width: 40, height: 1, background: 'rgba(255,255,255,0.25)', margin: '6px 0' }} />
                    <div style={{ display: 'flex', fontSize: 12, color: '#7FD9CC', fontFamily: monoFamily }}>{date}</div>
                    <div style={{ display: 'flex', width: 6, height: 6, borderRadius: 99, background: '#FF6B5A', marginTop: 8 }} />
                  </div>
                </div>
                {/* rotating text ring */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 10,
                    letterSpacing: '2px',
                    color: 'rgba(244,241,234,0.45)',
                    fontFamily: monoFamily,
                  }}
                >
                  <div style={{ display: 'flex', transform: 'rotate(-90deg)', transformOrigin: 'center' }}>
                    CLAIRMARK · CONTRÔLE DE PREUVE SOCIALE · RAPPORT DATÉ · SOURCE CITÉE ·
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              borderTop: '1px solid rgba(255,255,255,0.08)',
              paddingTop: 18,
              marginTop: 12,
              gap: 24,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, color: 'rgba(244,241,234,0.5)' }}>
              <div style={{ display: 'flex' }}>Édité par Paul Dumas · particulier · Paris, France</div>
              <div style={{ display: 'flex' }}>
                Ce certificat atteste uniquement des constats de l’audit à cette date. Ce n’est pas une certification.
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, fontSize: 11 }}>
              <div style={{ display: 'flex', color: 'rgba(244,241,234,0.5)' }}>Rapport public et preuves</div>
              <div style={{ display: 'flex', color: '#7FD9CC' }}>{reportUrl}</div>
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1440, height: 1000, fonts: fonts as never },
  );
}