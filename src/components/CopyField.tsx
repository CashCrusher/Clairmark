'use client';


import { useT } from '@/i18n/client';
import { useState } from 'react';

/** Bloc copiable propre : code affiché, bouton « Copier » avec confirmation. */
export function CopyField({ value, label, mono = true }: { value: string; label?: string; mono?: boolean }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Repli : sélection du texte pour copier à la main.
      setCopied(false);
    }
  }

  return (
    <div className="cm-copy">
      {label ? <span className="cm-caption cm-muted">{label}</span> : null}
      <div className="cm-copy__row">
        <code className={`cm-copy__code${mono ? '' : ' cm-copy__code--plain'}`} tabIndex={0}>
          {value}
        </code>
        <button type="button" className="cm-btn cm-btn--secondary cm-btn--sm cm-copy__btn" onClick={copy}>
          {copied ? t("Copié ✓") : t("Copier")}
        </button>
      </div>
    </div>
  );
}
