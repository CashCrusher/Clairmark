'use client';

import { useState } from 'react';
import { useT } from '@/i18n/client';
import { CopyCodeButton } from './AppForms';
import { badgeIframeSnippet } from '@/lib/clairmark/badge-embed';
import { BADGE_FORMATS, badgeFormatMeta, type BadgeFormatId } from '@/lib/clairmark/badge-formats';

interface Props {
  appUrl: string;
  auditId: string;
  reportUrl: string;
  domain: string;
  score: number;
  date: string;
  stale?: boolean;
  locale: string;
  theme?: 'light' | 'dark';
}

/**
 * Choix du format de badge dans l'espace client : aperçu réel (iframe du
 * même rendu que /badge/[id]/embed) et code iframe à copier. La bannière
 * actuelle reste le format par défaut.
 */
export function BadgeFormatPicker({ appUrl, auditId, reportUrl, domain, score, date, stale, locale, theme = 'light' }: Props) {
  const t = useT();
  const [format, setFormat] = useState<BadgeFormatId>('banniere');
  const meta = badgeFormatMeta(format);
  const lang = locale === 'fr' || locale === 'he' ? locale : 'en';
  const base = appUrl.replace(/\/+$/, '');
  const previewSrc =
    format === 'banniere'
      ? `${base}/badge/${auditId}/embed?theme=${theme}&lang=${lang}`
      : `${base}/badge/${auditId}/embed?theme=${theme}&lang=${lang}&format=${format}`;
  const code = badgeIframeSnippet(
    { appUrl, auditId, reportUrl, domain, score, date, stale, lang },
    theme,
    format,
  );
  const previewHeight = format === 'banniere' ? 64 : meta.height;
  const previewWidth = format === 'banniere' ? 560 : meta.width;

  return (
    <div className="cm-stack" style={{ gap: 12 }} data-testid="badge-format-picker">
      <div className="cm-row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <label className="cm-small">
          {t('Format du badge')}
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as BadgeFormatId)}
            className="cm-field__input"
            style={{ marginLeft: 6 }}
            data-testid="badge-format-select"
          >
            {BADGE_FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label} ({f.width}×{f.height})
              </option>
            ))}
          </select>
        </label>
        <span className="cm-small cm-muted cm-tnum" data-testid="badge-format-dimensions">
          {t('Dimensions')} : {previewWidth}×{previewHeight}
        </span>
      </div>
      <div className="cm-widget-preview-frame" style={{ overflowX: 'auto' }}>
        <iframe
          src={previewSrc}
          title={`${t('Aperçu réel du badge')} — ${meta.label}`}
          width={previewWidth}
          height={previewHeight}
          loading="lazy"
          scrolling="no"
          data-testid="badge-format-preview"
          style={{ border: 0, display: 'block', maxWidth: '100%', width: previewWidth, height: previewHeight, background: 'transparent' }}
        />
      </div>
      <code className="cm-code" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }} data-testid="badge-format-code">
        {code}
      </code>
      <div>
        <CopyCodeButton code={code} />
      </div>
    </div>
  );
}
