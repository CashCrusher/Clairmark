import type { CSSProperties, ReactElement } from 'react';

/**
 * Images Open Graph / Twitter (1200 × 630) générées côté serveur avec next/og.
 * Identité Clairmark : fond blanc menthe, encre, sarcelle, trait corail sous le logo.
 */

const COLORS = {
  paper: '#F6FBFA',
  ink: '#0E1F1F',
  slate: '#5F6F6F',
  teal: '#0B6F6B',
  mint: '#DDF4EF',
  coral: '#FF6B5A',
  line: '#C9DFDB',
  white: '#FFFFFF',
};

export interface ReportOgData {
  domain: string;
  score: number;
  bandLabel: string;
  date: string;
  gridLabel: string;
  pillars: { label: string; earned: number; max: number }[];
}

function LogoMark({ dark = false }: { dark?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 5 }}>
      <div
        style={{
          display: 'flex',
          fontSize: 34,
          fontWeight: 700,
          letterSpacing: '-1.5px',
          color: dark ? COLORS.paper : COLORS.ink,
          lineHeight: 1,
        }}
      >
        clairmark
      </div>
      <div style={{ display: 'flex', width: 88, height: 5, borderRadius: 99, background: COLORS.coral }} />
    </div>
  );
}

export function ReportOg({ data }: { data: ReportOgData }): ReactElement {
  const score = Math.max(0, Math.min(100, Math.round(data.score)));
  return (
    <div
      style={{
        width: 1200,
        height: 630,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '54px 64px 46px',
        background: COLORS.paper,
        color: COLORS.ink,
        fontFamily: 'sans-serif',
        position: 'relative',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <LogoMark />
        <div style={{ display: 'flex', fontSize: 22, color: COLORS.slate, fontWeight: 600 }}>Rapport public · {data.gridLabel}</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 48 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 700 }}>
          <div style={{ display: 'flex', fontSize: 23, color: COLORS.teal, fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase' }}>
            Audit de preuve sociale
          </div>
          <div style={{ display: 'flex', fontSize: 58, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-2px', wordBreak: 'break-word' }}>
            {data.domain}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28, color: COLORS.ink, fontWeight: 600 }}>
            <span style={{ display: 'flex', width: 14, height: 14, borderRadius: 99, background: COLORS.teal }} />
            {data.bandLabel}
            <span style={{ color: COLORS.slate, fontWeight: 400 }}>·</span>
            <span style={{ color: COLORS.slate, fontWeight: 500 }}>Audité le {data.date}</span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: 290,
            padding: '26px 34px',
            borderRadius: 26,
            background: COLORS.white,
            border: `2px solid ${COLORS.line}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span style={{ display: 'flex', fontSize: 128, fontWeight: 700, lineHeight: 0.95, letterSpacing: '-6px' }}>{score}</span>
            <span style={{ display: 'flex', fontSize: 36, fontWeight: 600, color: COLORS.slate }}>/100</span>
          </div>
          <div style={{ display: 'flex', fontSize: 24, fontWeight: 600, color: COLORS.slate, marginTop: 8 }}>Score Clairmark</div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 18 }}>
        {data.pillars.map((pillar) => {
          const pct = pillar.max > 0 ? Math.round((pillar.earned / pillar.max) * 100) : 0;
          return (
            <div
              key={pillar.label}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 9,
                flex: 1,
                padding: '14px 16px',
                borderRadius: 14,
                background: COLORS.white,
                border: `1px solid ${COLORS.line}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17, fontWeight: 600, gap: 6 }}>
                <span>{pillar.label}</span>
                <span style={{ color: COLORS.slate }}>
                  {pillar.earned}/{pillar.max}
                </span>
              </div>
              <div style={{ display: 'flex', height: 8, borderRadius: 99, background: COLORS.mint, width: '100%' }}>
                <div style={{ display: 'flex', height: 8, borderRadius: 99, background: COLORS.teal, width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, color: COLORS.slate }}>
        <span>21 critères · preuves citées · score daté et non modifiable</span>
        <span style={{ color: COLORS.teal, fontWeight: 600 }}>clairmark.app</span>
      </div>
    </div>
  );
}

export function HomeOg(): ReactElement {
  return (
    <div
      style={{
        width: 1200,
        height: 630,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '58px 64px 50px',
        background: COLORS.paper,
        color: COLORS.ink,
        fontFamily: 'sans-serif',
      }}
    >
      <LogoMark />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', fontSize: 24, color: COLORS.teal, fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase' }}>
          Audit de preuve sociale pour SaaS
        </div>
        <div style={{ display: 'flex', fontSize: 66, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-2.5px', maxWidth: 980 }}>
          Voyez ce qui freine la confiance, puis prouvez vos progrès.
        </div>
        <div style={{ display: 'flex', fontSize: 27, color: COLORS.slate, maxWidth: 860 }}>
          Un score sur 100, daté, avec les preuves citées et l’action concrète à mener en premier.
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, color: COLORS.slate }}>
        <span>Grille v2 · 23.12.2026 · rapport complet gratuit</span>
        <span style={{ color: COLORS.teal, fontWeight: 600 }}>clairmark.app</span>
      </div>
    </div>
  );
}

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_HEADERS: Record<string, string> = {
  'cache-control': 'public, max-age=3600, stale-while-revalidate=600',
};

export const ogStyle: CSSProperties = { display: 'flex' };
