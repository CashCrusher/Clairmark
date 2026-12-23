import type { CriterionState, EvidenceDraft, GridCriterion } from '@/lib/clairmark/domain';
import { EvidenceList } from './EvidenceList';

const STATE_LABEL: Record<CriterionState, string> = {
  conforme: 'Conforme',
  partiel: 'Partiel',
  absent: 'Absent',
  non_verifiable: 'Non vérifiable',
};

const STATE_SYMBOL: Record<CriterionState, string> = {
  conforme: '✓',
  partiel: '◐',
  absent: '○',
  non_verifiable: '?',
};

export interface CriterionView {
  state: CriterionState;
  earned: number;
  max: number;
  note: string;
  evidence: EvidenceDraft[];
  fixExample: string;
}

export function StateChip({ state }: { state: CriterionState }) {
  return (
    <span className={`cm-state cm-state--${state}`}>
      <span aria-hidden="true">{STATE_SYMBOL[state]}</span>
      {STATE_LABEL[state]}
    </span>
  );
}

export function CriterionRow({ criterion, result }: { criterion: GridCriterion; result: CriterionView }) {
  return (
    <article className="cm-criterion" id={criterion.id}>
      <div className="cm-criterion__head">
        <h3 className="cm-criterion__title">
          {criterion.label}
          <StateChip state={result.state} />
        </h3>
        <span className="cm-criterion__points">
          {result.earned}/{result.max} pts
        </span>
      </div>
      <p className="cm-small cm-muted">{criterion.description}</p>
      <p className="cm-small" style={{ fontWeight: 600 }}>
        {result.note}
      </p>
      <EvidenceList items={result.evidence} />
      <div className="cm-fix">
        <span className="cm-fix__label">Piste :</span>
        <span>{result.fixExample || criterion.fixExample}</span>
      </div>
    </article>
  );
}
