'use client';

import { useT } from '@/i18n/client';
import { useState, useEffect, useRef, useCallback, useTransition } from 'react';
import { CopyCodeButton } from './AppForms';
import { BadgeFormatPicker } from './BadgeFormatPicker';
import type { WidgetConfig } from '@/lib/clairmark/domain';
import { updateWidgetConfigAction } from '@/lib/clairmark/server/site-actions';
import { widgetSnippet } from '@/lib/clairmark/widget-embed';

interface Props {
  mode: 'static' | 'auto';
  appUrl: string;
  locale: string;
  widgetKey?: string | null;
  embed?: string;
  isPaid: boolean;
  siteId?: string;
  csrf?: string;
  initialConfig?: WidgetConfig | null;
  badge?: { auditId: string; reportUrl: string; domain: string; score: number; date: string; stale?: boolean } | null;
  // Alias pour compatibilité avec d'éventuels noms de prop.
  initial?: WidgetConfig | null;
  widgetConfig?: WidgetConfig | null;
  config?: WidgetConfig | null;
}

const COLORS = ['#0E8C87', '#FF6B5A', '#1F3A5F', '#7C3AED', '#111827'];
const BACKGROUNDS = ['transparent', '#FFFFFF', '#0E1F1F', '#F6FBFA'];

export function WidgetCustomizer({ mode, appUrl, locale, widgetKey, embed, isPaid, siteId, csrf, initialConfig, initial, widgetConfig, config, badge }: Props) {
  const t = useT();
  const resolvedInitial = initialConfig ?? initial ?? widgetConfig ?? config ?? null;
  const [theme, setTheme] = useState<'auto' | 'light' | 'dark'>(resolvedInitial?.theme ?? 'auto');
  const [format, setFormat] = useState<'compact' | 'full'>(resolvedInitial?.format ?? 'compact');
  const [style, setStyle] = useState<'rounded' | 'sharp' | 'pill'>(resolvedInitial?.style ?? 'rounded');
  const [transparent, setTransparent] = useState<boolean>(resolvedInitial?.transparent ?? false);
  const [color, setColor] = useState<string>(resolvedInitial?.color ?? COLORS[0]);
  const [background, setBackground] = useState<string>(resolvedInitial?.background ?? BACKGROUNDS[0]);

  const canCustomize = isPaid;

  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  const save = useCallback(() => {
    if (!siteId || !csrf) return;
    const fd = new FormData();
    fd.set('csrf', csrf);
    fd.set('siteId', siteId);
    fd.set('theme', theme);
    fd.set('format', format);
    fd.set('style', style);
    fd.set('color', color);
    fd.set('background', background);
    fd.set('transparent', transparent ? '1' : '0');
    startTransition(() => {
      void updateWidgetConfigAction(fd);
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, [siteId, csrf, theme, format, style, color, background, transparent]);

  // Sauvegarde automatique (debounce) lors d'un changement, pour que la
  // personnalisation persiste sans action manuelle.
  const firstRender = useRef(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!siteId || !csrf) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      save();
    }, 500);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [theme, format, style, color, background, transparent, siteId, csrf, save]);

  const code =
    mode === 'auto' && widgetKey
      ? widgetSnippet({ appUrl, widgetKey, locale, config: { theme, format, style, color, background, transparent } })
      : embed || '';

  return (
    <div className="cm-stack" style={{ gap: 12 }} data-testid="widget-customizer">
      <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <label className="cm-small">
          {t('Thème')}
          <select value={theme} onChange={(e) => setTheme(e.target.value as 'auto' | 'light' | 'dark')} className="cm-field__input" style={{ marginLeft: 6 }}>
            <option value="auto">Auto</option>
            <option value="light">Clair</option>
            <option value="dark">Sombre</option>
          </select>
        </label>
        <label className="cm-small">
          {t('Format')}
          <select value={format} onChange={(e) => setFormat(e.target.value as 'compact' | 'full')} className="cm-field__input" style={{ marginLeft: 6 }}>
            <option value="compact">Compact</option>
            <option value="full">Complet</option>
          </select>
        </label>
        <label className="cm-small">
          {t('Style')}
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as 'rounded' | 'sharp' | 'pill')}
            className="cm-field__input"
            style={{ marginLeft: 6 }}
            disabled={!canCustomize}
          >
            <option value="rounded">Arrondi</option>
            <option value="sharp">Carré</option>
            <option value="pill">Pilule</option>
          </select>
        </label>
      </div>
      <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <label className="cm-small">
          {t('Couleur')}
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            disabled={!canCustomize}
            style={{ marginLeft: 6 }}
          />
        </label>
        <label className="cm-small">
          {t('Fond')}
          <select
            value={background}
            onChange={(e) => setBackground(e.target.value)}
            className="cm-field__input"
            style={{ marginLeft: 6 }}
            disabled={!canCustomize}
          >
            {BACKGROUNDS.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </label>
        <label className="cm-small">
          <input
            type="checkbox"
            checked={transparent}
            onChange={(e) => setTransparent(e.target.checked)}
            disabled={!canCustomize}
          />
          {' '}{t('Transparent')}
        </label>
        {!canCustomize ? <span className="cm-small cm-muted">{t('Options Pro')}</span> : null}
      </div>
      {siteId && csrf ? (
        <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className="cm-btn cm-btn--secondary cm-btn--sm" onClick={() => save()} disabled={isPending} data-testid="save-widget-config">
            {isPending ? t('Enregistrement…') : saved ? t('Enregistré ✓') : t('Enregistrer')}
          </button>
        </div>
      ) : null}
      {mode === 'auto' ? (
        <>
          <code className="cm-code" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }} data-testid="widget-code-custom">
            {code}
          </code>
          <CopyCodeButton code={code} />
        </>
      ) : null}
      {badge ? (
        <div className="cm-stack" style={{ gap: 8 }} data-testid="widget-badge-format">
          <h3 className="cm-h3">{t('Format du badge')}</h3>
          <BadgeFormatPicker
            appUrl={appUrl}
            auditId={badge.auditId}
            reportUrl={badge.reportUrl}
            domain={badge.domain}
            score={badge.score}
            date={badge.date}
            stale={badge.stale}
            locale={locale}
          />
        </div>
      ) : null}
    </div>
  );
}