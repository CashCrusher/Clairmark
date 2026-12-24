import type { Effort, TopBrake } from '@/lib/clairmark/domain';
import { effortLabel } from '@/lib/clairmark/scoring';
import { EvidenceList } from './EvidenceList';

/** Une priorité (gain / effort) : rang, gain en points, constat, preuve citée et correction. */
export function BrakeCard({ brake, rank }: { brake: Omit<TopBrake, 'effort'> & { effort: Effort }; rank: number }) {
  const loss = brake.loss ?? -brake.gain;
  const action = brake.action ?? `${brake.fixExample} : +${brake.gain} point${brake.gain > 1 ? 's' : ''}`;
  return (
    <article className="cm-rp-prio" data-testid={`priority-${rank}`}>
      <div className="cm-rp-prio__head">
        <div className="cm-rp-prio__titlewrap">
          <span className="cm-rp-prio__rank cm-tnum" aria-label={`Priorité ${rank}`}>
            {rank}
          </span>
          <h3 className="cm-rp-prio__title">{brake.label}</h3>
        </div>
        <span className="cm-rp-gain">
          <span className="cm-tnum">+{brake.gain}</span>
          <small>pt{brake.gain > 1 ? 's' : ''} à gagner</small>
        </span>
      </div>
      <p className="cm-rp-prio__meta">
        {brake.pillarLabel} · {effortLabel(brake.effort)} · {Math.abs(loss)} point{Math.abs(loss) > 1 ? 's' : ''} manquant
        {Math.abs(loss) > 1 ? 's' : ''}
      </p>
      <p className="cm-rp-prio__note">{brake.note}</p>
      {brake.evidence.length > 0 ? (
        <div>
          <span className="cm-rp-label">Preuve citée</span>
          <EvidenceList items={brake.evidence} />
        </div>
      ) : null}
      <div className="cm-fix">
        <span className="cm-fix__label">Correction</span>
        <span>{action}</span>
      </div>
      <a href={`#${brake.criterionId}`} className="cm-rp-prio__more">
        Voir le constat détaillé →
      </a>
    </article>
  );
}
