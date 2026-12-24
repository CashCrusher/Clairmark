'use client';


import { useT } from '@/i18n/client';
import { useEffect, useState } from 'react';

export interface ReportShareProps {
  /** Adresse absolue du rapport public. */
  url: string;
  /** Titre factuel pour le partage natif. */
  title: string;
  /** Message court pré-rempli pour le partage natif. */
  message: string;
  /** Lien LinkedIn de certification du profil, construit côté serveur. */
  linkedinCertUrl: string;
}

/** Actions de partage du rapport public : copier le lien, certification LinkedIn, partage natif. */
export function ReportShare({ url, title, message, linkedinCertUrl }: ReportShareProps) {
  const t = useT();
  const [copied, setCopied] = useState<'idle' | 'ok' | 'error'>('idle');
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  async function copy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const area = document.createElement('textarea');
        area.value = url;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (!ok) throw new Error('copy');
      }
      setCopied('ok');
    } catch {
      setCopied('error');
    }
    setTimeout(() => setCopied('idle'), 2500);
  }

  async function shareNative() {
    try {
      await navigator.share({ title, text: message, url });
    } catch {
      // Annulation par l'utilisateur ou partage indisponible : rien à signaler.
    }
  }

  return (
    <div className="cm-rp-share__actions">
      <button type="button" className="cm-btn cm-btn--primary" onClick={() => void copy()} data-testid="share-copy">
        {copied === 'ok' ? t("Lien copié ✓") : t("Copier le lien du rapport")}
      </button>
      <a
        href={linkedinCertUrl}
        className="cm-btn cm-btn--secondary"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="share-linkedin"
      >
        {t("Ajouter à mon profil LinkedIn")}{' '}</a>
      {canShare ? (
        <button type="button" className="cm-btn cm-btn--ghost" onClick={() => void shareNative()} data-testid="share-native">
          Partager…
        </button>
      ) : null}
      {copied === 'error' ? (
        <p className="cm-small cm-muted" role="status">
          {t("Copie refusée par le navigateur. Sélectionnez l’adresse ci-dessous pour la copier.")}{' '}</p>
      ) : null}
    </div>
  );
}
