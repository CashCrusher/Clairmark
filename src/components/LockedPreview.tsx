import type { CriterionResult, TopBrake } from '@/lib/clairmark/domain';
import { CRITERIA_BY_ID } from '@/lib/clairmark/grid';

/** Icône cadenas (SVG inline, décorative). */
export function LockIcon() {
  return (
    <svg className="cm-lock-symbol" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export interface LockedPreviewProps {
  criteria: CriterionResult[];
  topBrakes: TopBrake[];
}

/**
 * Aperçu du reste du rapport : les critères hors top 3 sont verrouillés.
 * Les titres restent visibles pour montrer l'étendue du rapport complet.
 */
export function LockedPreview({ criteria, topBrakes }: LockedPreviewProps) {
  const shown = new Set(topBrakes.map((b) => b.criterionId));
  const locked = criteria.filter((c) => !shown.has(c.criterionId));
  if (locked.length === 0) return null;
  return (
    <section className="cm-stack" aria-labelledby="rapport-complet-titre">
      <div className="cm-stack" style={{ gap: 6 }}>
        <h2 id="rapport-complet-titre" className="cm-h2">
          Le reste du rapport complet
        </h2>
        <p className="cm-muted">
          {locked.length} autres critères détaillés avec leur preuve, leur état et une piste de correction.
        </p>
      </div>
      <div className="cm-criteria">
        {locked.map((result) => {
          const def = CRITERIA_BY_ID.get(result.criterionId);
          if (!def) return null;
          return (
            <div key={result.criterionId} className="cm-locked">
              <span className="cm-locked__icon" aria-hidden="true">
                <LockIcon />
              </span>
              <div className="cm-stack" style={{ gap: 4, flex: 1 }}>
                <div className="cm-between" style={{ gap: 8 }}>
                  <span style={{ fontWeight: 600, color: 'var(--cm-ink)' }}>{def.label}</span>
                  <span className="cm-pill cm-pill--outline">
                    {result.earned}/{result.max} pts · verrouillé
                  </span>
                </div>
                <span className="cm-small">{def.expectedEvidence}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
