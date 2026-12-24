import type { CSSProperties, ReactElement } from 'react';
import type { Locale } from '@/i18n/config';
import { translate } from '@/i18n/translate';

/**
 * Images Open Graph / Twitter (1200 × 630) générées côté serveur avec next/og.
 * Identité Clairmark : Inter Display (fichiers locaux passés à ImageResponse),
 * logo vectoriel, palette blanc menthe / encre / sarcelle / trait corail.
 */

const COLORS = {
  paper: '#F6FBFA',
  ink: '#0E1F1F',
  slate: '#5F6F6F',
  teal: '#0B6B6B',
  mint: '#DDF4EF',
  coral: '#FF6B5A',
  line: '#C9DFDB',
  white: '#FFFFFF',
  lagoon: '#7FD9CC',
};

export const DISPLAY = 'Inter Display';

export interface ReportOgData {
  domain: string;
  score: number;
  bandLabel: string;
  date: string;
  gridLabel: string;
  pillars: { label: string; earned: number; max: number }[];
}

/** Logo « clairmark » (Inter Display Bold) avec le trait corail sous « mark ». */
function LogoMark({ dark = false, size = 36 }: { dark?: boolean; size?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: Math.round(size * 0.12) }}>
      <div
        style={{
          display: 'flex',
          fontFamily: DISPLAY,
          fontSize: size,
          fontWeight: 700,
          letterSpacing: '-0.055em',
          color: dark ? COLORS.paper : COLORS.ink,
          lineHeight: 1,
        }}
      >
        clairmark
      </div>
      <div
        style={{
          display: 'flex',
          width: Math.round(size * 1.75),
          height: Math.max(3, Math.round(size * 0.11)),
          borderRadius: 99,
          background: COLORS.coral,
          marginLeft: Math.round(size * 2.15),
        }}
      />
    </div>
  );
}

/** Filigrane discret, toujours le même : logo + police de marque. */
function Watermark({ dark = false, locale = 'en' }: { dark?: boolean; locale?: Locale }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: 0.62 }}>
      <div
        style={{
          display: 'flex',
          fontFamily: DISPLAY,
          fontSize: 19,
          fontWeight: 700,
          letterSpacing: '-0.055em',
          color: dark ? COLORS.paper : COLORS.ink,
        }}
      >
        clairmark
      </div>
      <div style={{ display: 'flex', width: 5, height: 5, borderRadius: 99, background: COLORS.coral }} />
      <div
        style={{
          display: 'flex',
          fontFamily: DISPLAY,
          fontSize: 15,
          fontWeight: 500,
          color: dark ? COLORS.paper : COLORS.slate,
        }}
      >
        {translate(locale, 'audit indépendant')}
      </div>
    </div>
  );
}

export function ReportOg({ data, locale = 'en' }: { data: ReportOgData; locale?: Locale }): ReactElement {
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
        fontFamily: DISPLAY,
        position: 'relative',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <LogoMark size={40} />
        <div style={{ display: 'flex', fontSize: 21, color: COLORS.slate, fontWeight: 600 }}>{translate(locale, 'Rapport public · {grid}', { grid: data.gridLabel })}</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 48 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 700 }}>
          <div style={{ display: 'flex', fontSize: 22, color: COLORS.teal, fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase' }}>
            {translate(locale, 'Audit de preuve sociale')}
          </div>
          <div style={{ display: 'flex', fontSize: 62, fontWeight: 700, lineHeight: 1.04, letterSpacing: '-2px', wordBreak: 'break-word' }}>
            {data.domain}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28, color: COLORS.ink, fontWeight: 600 }}>
            <span style={{ display: 'flex', width: 14, height: 14, borderRadius: 99, background: COLORS.teal }} />
            {translate(locale, data.bandLabel)}
            <span style={{ color: COLORS.slate, fontWeight: 500 }}>·</span>
            <span style={{ color: COLORS.slate, fontWeight: 500 }}>{translate(locale, 'Audité le {date}', { date: data.date })}</span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: 290,
            padding: '24px 34px',
            borderRadius: 26,
            background: COLORS.white,
            border: `2px solid ${COLORS.line}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span style={{ display: 'flex', fontSize: 132, fontWeight: 700, lineHeight: 0.92, letterSpacing: '-7px' }}>{score}</span>
            <span style={{ display: 'flex', fontSize: 36, fontWeight: 600, color: COLORS.slate }}>/100</span>
          </div>
          <div style={{ display: 'flex', fontSize: 23, fontWeight: 600, color: COLORS.slate, marginTop: 8 }}>{translate(locale, 'Score Clairmark')}</div>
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
                padding: '13px 16px',
                borderRadius: 14,
                background: COLORS.white,
                border: `1px solid ${COLORS.line}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 600, gap: 6 }}>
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

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 19, color: COLORS.slate }}>
        <span>{translate(locale, '26 critères · preuves citées · score daté et non modifiable')}</span>
        <Watermark locale={locale} />
      </div>
    </div>
  );
}

export function HomeOg({ locale = 'en' }: { locale?: Locale } = {}): ReactElement {
  return (
    <div
      style={{
        width: 1200,
        height: 630,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '58px 64px 48px',
        background: COLORS.paper,
        color: COLORS.ink,
        fontFamily: DISPLAY,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <LogoMark size={44} />
        <div style={{ display: 'flex', fontSize: 20, color: COLORS.slate, fontWeight: 600 }}>{translate(locale, 'Grille v3 · 23.12.2026')}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', fontSize: 23, color: COLORS.teal, fontWeight: 700, letterSpacing: '1.5px', textTransform: 'uppercase' }}>
          {translate(locale, 'Audit de crédibilité pour SaaS B2B')}
        </div>
        <div style={{ display: 'flex', fontSize: 76, fontWeight: 700, lineHeight: 1.03, letterSpacing: '-2.8px', maxWidth: 1040 }}>
          {translate(locale, 'Vos visiteurs vous croient-ils ?')}
        </div>
        <div style={{ display: 'flex', fontSize: 27, color: COLORS.slate, fontWeight: 500, maxWidth: 900 }}>
          {translate(locale, 'Clairmark note la crédibilité de votre site SaaS sur 100 et vous montre quoi corriger en premier.')}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 20, color: COLORS.slate }}>
        <span>{translate(locale, 'Rapport complet gratuit · sans compte ni carte bancaire')}</span>
        <Watermark locale={locale} />
      </div>
    </div>
  );
}

/** PNG de badge haute résolution, fond transparent (téléchargement). */
export interface BadgeCardData {
  score: number;
  date: string;
  domain: string;
  stale?: boolean;
}

export function BadgeCardPng({ data, width, height, locale = 'en' }: { data: BadgeCardData; width: number; height: number; locale?: Locale }): ReactElement {
  const score = Math.max(0, Math.min(100, Math.round(data.score)));
  return (
    <div
      style={{
        width,
        height,
        display: 'flex',
        alignItems: 'center',
        gap: 28,
        padding: '0 36px',
        background: 'transparent',
        color: COLORS.ink,
        fontFamily: DISPLAY,
      }}
    >
      <LogoMark size={42} />
      <div style={{ display: 'flex', width: 2, height: 64, background: COLORS.line }} />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{ display: 'flex', fontSize: 56, fontWeight: 700, lineHeight: 0.92, letterSpacing: '-2.4px' }}>{score}</span>
        <span style={{ display: 'flex', fontSize: 26, fontWeight: 600, color: COLORS.slate }}>/100</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', fontSize: 26, fontWeight: 600, letterSpacing: '-0.4px', lineHeight: 1.05 }}>{data.domain}</div>
        <div style={{ display: 'flex', fontSize: 23, fontWeight: 600, color: COLORS.slate }}>
          {translate(locale, 'Audité le {date}', { date: data.date })}
          {data.stale ? translate(locale, ' · à actualiser') : ''}
        </div>
      </div>
      <div style={{ display: 'flex', fontSize: 23, fontWeight: 600, color: COLORS.teal }}>{translate(locale, 'Calculer le vôtre →')}</div>
    </div>
  );
}

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_HEADERS: Record<string, string> = {
  'cache-control': 'public, max-age=3600, stale-while-revalidate=600',
};

export const ogStyle: CSSProperties = { display: 'flex' };
