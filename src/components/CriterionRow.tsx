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

/**
 * Un constat : état et points, constat en une phrase, preuve citée (extrait, source, capture)
 * puis correction concrète. La classe `cm-criterion` garde l'ancre #id utilisée par l'analyse IA.
 */
export function CriterionRow({ criterion, result }: { criterion: GridCriterion; result: CriterionView }) {
  const fix = result.fixExample || criterion.fixExample;
  const hasEvidence = result.evidence.length > 0;
  return (
    <article className="cm-criterion cm-rp-finding" id={criterion.id}>
      <div className="cm-rp-finding__head">
        <h3 className="cm-rp-finding__title">
          <span>{criterion.label}</span>
          <StateChip state={result.state} />
        </h3>
        <span className="cm-rp-finding__pts">
          {result.earned}/{result.max}
          <small> pts</small>
        </span>
      </div>
      <p className="cm-rp-finding__note">{result.note}</p>
      <p className="cm-rp-finding__desc">{criterion.description}</p>
      {hasEvidence ? (
        <div>
          <span className="cm-rp-label">Preuve citée</span>
          <EvidenceList items={result.evidence} />
        </div>
      ) : (
        <div>
          <span className="cm-rp-label">Preuve citée</span>
          <p className="cm-rp-finding__desc">Aucune preuve relevée pour ce critère sur les pages lues.</p>
        </div>
      )}
      {fix ? (
        <div className="cm-fix">
          <span className="cm-fix__label">Correction</span>
          <span>{fix}</span>
        </div>
      ) : null}
    </article>
  );
}
