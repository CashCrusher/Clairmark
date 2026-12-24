'use client';


import { useT } from '@/i18n/client';
import { useState, type InputHTMLAttributes, type ReactNode } from 'react';

export interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'id' | 'type'> {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  /** Contenu affiché sur la ligne du libellé, à droite (ex. « Mot de passe oublié ? »). */
  aside?: ReactNode;
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}

/**
 * Champ mot de passe avec bouton œil (44 × 44 px, aria-pressed) et erreur sous le champ.
 * Le libellé peut porter un lien à droite (mot de passe oublié).
 */
export function PasswordField({ id, label, hint, error, aside, ...rest }: PasswordFieldProps) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="cm-field">
      <div className="cm-field__labelrow">
        <label className="cm-field__label" htmlFor={id}>
          {label}
        </label>
        {aside ? <span className="cm-field__labelside">{aside}</span> : null}
      </div>
      <div className="cm-pass">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className="cm-input"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...rest}
        />
        <button
          type="button"
          className="cm-pass__toggle"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={visible ? t("Masquer le mot de passe") : t("Afficher le mot de passe")}
          aria-controls={id}
          title={visible ? t("Masquer le mot de passe") : t("Afficher le mot de passe")}
        >
          <EyeIcon off={visible} />
        </button>
      </div>
      {hint && !error ? (
        <p id={hintId} className="cm-field__hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="cm-field__error" role="alert">
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
