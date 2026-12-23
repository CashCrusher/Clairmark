import type { InputHTMLAttributes, ReactNode } from 'react';

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'id'> {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  /** Bouton ou contenu affiché à droite du champ (ex. « Auditer mon site »). */
  action?: ReactNode;
  /** Lien ou mention aligné à droite du libellé (ex. « Mot de passe oublié ? »). */
  labelAction?: ReactNode;
}

export interface FieldShellProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: ReactNode;
}

/** Enveloppe accessible pour select, textarea ou case à cocher (libellé, aide, erreur). */
export function FieldShell({ id, label, hint, error, required, children }: FieldShellProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="cm-field">
      <label className="cm-field__label" htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {children}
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

/**
 * Champ accessible : libellé associé, aide et erreur liées par aria-describedby,
 * police 16 px minimum sur mobile, cible tactile de 52 px.
 */
export function Field({ id, label, hint, error, action, labelAction, ...rest }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="cm-field">
      {labelAction ? (
        <div className="cm-field__top">
          <label className="cm-field__label" htmlFor={id}>
            {label}
          </label>
          {labelAction}
        </div>
      ) : (
        <label className="cm-field__label" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="cm-field__row">
        <input
          id={id}
          className="cm-input"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...rest}
        />
        {action}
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
