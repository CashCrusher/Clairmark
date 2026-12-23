import type { Effort, TopBrake } from '@/lib/clairmark/domain';
import { effortLabel } from '@/lib/clairmark/scoring';
import { EvidenceList } from './EvidenceList';

/** Un des trois freins prioritaires (gain / effort) de l'affichage gratuit. */
export function BrakeCard({ brake, rank }: { brake: Omit<TopBrake, 'effort'> & { effort: Effort }; rank: number }) {
  return (
    <article className="cm-card cm-stack" style={{ gap: 12 }}>
      <div className="cm-between" style={{ gap: 8 }}>
        <span className="cm-eyebrow">Frein {rank}</span>
        <span className="cm-pill">
          +{brake.gain} pt{brake.gain > 1 ? 's' : ''} à gagner
        </span>
      </div>
      <h3 className="cm-h3">{brake.label}</h3>
      <p className="cm-small cm-muted">
        {brake.pillarLabel} · {effortLabel(brake.effort)}
      </p>
      <p className="cm-small" style={{ fontWeight: 600 }}>
        {brake.note}
      </p>
      <EvidenceList items={brake.evidence} />
      <div className="cm-fix">
        <span className="cm-fix__label">Piste :</span>
        <span>{brake.fixExample}</span>
      </div>
    </article>
  );
}
