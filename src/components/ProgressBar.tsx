export interface ProgressBarProps {
  /** Avancement entre 0 et 1. */
  value: number;
  label: string;
  /** Masque le libellé visuel (le nom accessible reste présent). */
  hideLabel?: boolean;
}

/** Barre de progression d'analyse, accessible (role=progressbar). */
export function ProgressBar({ value, label, hideLabel = false }: ProgressBarProps) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="cm-stack" style={{ gap: 8 }}>
      {hideLabel ? null : (
        <div className="cm-between" style={{ gap: 8 }}>
          <span className="cm-small" style={{ fontWeight: 600 }}>
            {label}
          </span>
          <span className="cm-small cm-muted cm-tnum">{pct} %</span>
        </div>
      )}
      <div
        className="cm-progress"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${pct} %`}
      >
        <div className="cm-progress__bar" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
