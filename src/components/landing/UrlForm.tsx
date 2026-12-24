'use client';


import { useT } from '@/i18n/client';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { track } from '@/lib/clairmark/track';

export interface UrlFormProps {
  /** Identifiant du champ (le premier, dans le héros, doit rester « home-url »). */
  inputId: string;
  /** Emplacement mesuré : héros ou appel final. */
  variant: 'hero' | 'final';
}

type Check = { ok: true; value: string } | { ok: false; error: string };

/** Accepte « monsite.com » sans https ; refuse le reste avec un message précis. */
export function checkSiteUrl(raw: string, t: (key: string) => string = (key) => key): Check {
  const value = raw.trim();
  if (!value) return { ok: false, error: t("Saisissez l’adresse de votre site, par exemple monsite.com.") };
  if (/\s/.test(value)) return { ok: false, error: t("Une adresse ne contient pas d’espace. Exemple : monsite.com.") };
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value) && !/^https?:\/\//i.test(value)) {
    return { ok: false, error: t("Utilisez une adresse http ou https. Exemple : monsite.com.") };
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: t("Cette adresse ne semble pas valide. Exemple : monsite.com.") };
  }
  const host = parsed.hostname.toLowerCase();
  const labels = host.split('.');
  const validHost =
    labels.length >= 2 &&
    labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) &&
    labels[labels.length - 1].length >= 2;
  if (!validHost) return { ok: false, error: t("Cette adresse ne semble pas valide. Exemple : monsite.com.") };
  return { ok: true, value };
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" focusable="false" aria-hidden="true">
      <path d="M3.2 8.4 6.5 11.6 12.8 4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UrlForm({ inputId, variant }: UrlFormProps) {
  const t = useT();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const typed = useRef(false);

  const live = checkSiteUrl(value, t);
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  function onChange(next: string) {
    setValue(next);
    if (!typed.current && next.trim()) {
      typed.current = true;
      track('saisie_url', { emplacement: variant });
    }
    if (error && checkSiteUrl(next, t).ok) setError(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    track('clic_principal', { emplacement: variant });
    const result = checkSiteUrl(value, t);
    if (!result.ok) {
      setError(result.error);
      const input = document.getElementById(inputId);
      input?.focus();
      return;
    }
    setError(null);
    setBusy(true);
    track('audit_lance', { emplacement: variant });
    // /audit reçoit ?url= et lance l'analyse automatiquement (AuditLauncher).
    window.location.assign(`/audit?url=${encodeURIComponent(result.value)}`);
  }

  return (
    <form
      className={`lp-urlform lp-urlform--${variant}`}
      action="/audit"
      method="get"
      role="search"
      aria-label={t("Auditer mon site")}
      onSubmit={onSubmit}
      noValidate
    >
      <label htmlFor={inputId} className="cm-visually-hidden">
        {t("L’adresse de votre site")}{' '}</label>
      <div className={`lp-urlform__row${error ? ' is-error' : ''}${live.ok && !error ? ' is-valid' : ''}`}>
        <span className="lp-urlform__field">
          <input
            id={inputId}
            name="url"
            className="lp-urlform__input js-lp-url"
            type="text"
            inputMode="url"
            enterKeyHint="go"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="monsite.com"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${hintId}${error ? ` ${errorId}` : ''}`}
            required
            disabled={busy}
          />
          {live.ok && !error ? (
            <span className="lp-urlform__ok" aria-hidden="true">
              <CheckIcon />
            </span>
          ) : null}
        </span>
        <button type="submit" className="lp-btn lp-btn--primary lp-urlform__btn" disabled={busy} aria-busy={busy || undefined}>
          {busy ? (
            <>
              <span className="lp-spinner" aria-hidden="true" />
              {t("Analyse…")}
            </>
          ) : (
            <>
              {t("Obtenir mon score gratuit")}{' '}<span className="lp-btn__arrow" aria-hidden="true">
                {t("→")}
              </span>
            </>
          )}
        </button>
      </div>
      {error ? (
        <p id={errorId} className="lp-urlform__error" role="alert">
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      ) : null}
      <p id={hintId} className="lp-urlform__hint">
        {t("Rapport complet gratuit. Sans compte ni carte bancaire.")}{' '}</p>
      <noscript>
        <p className="lp-urlform__hint">{t("JavaScript est nécessaire pour lancer l’analyse : activez-le puis validez l’adresse.")}</p>
      </noscript>
    </form>
  );
}
