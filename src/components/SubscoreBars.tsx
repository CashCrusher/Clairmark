import type { PillarScore } from '@/lib/clairmark/domain';

const BAND_LABEL: Record<PillarScore['status'], string> = {
  solide: 'Solide',
  'a-renforcer': 'À renforcer',
  critique: 'Critique',
};

/** Les sous-scores par pilier (poids v3 : 22 / 24 / 22 / 14 / 16 / 2) : chiffre, libellé et jauge. */
export function SubscoreBars({ subscores }: { subscores: PillarScore[] }) {
  return (
    <div className="cm-grid cm-grid--2" style={{ gap: '18px 28px' }}>
      {subscores.map((sub) => (
        <div key={sub.pillarId} className="cm-subscore">
          <div className="cm-subscore__head">
            <span className="cm-subscore__label">{sub.label}</span>
            <span className="cm-subscore__value cm-tnum">
              {sub.earned}/{sub.max} · {BAND_LABEL[sub.status]}
            </span>
          </div>
          <div
            className="cm-meter"
            role="img"
            aria-label={`${sub.label} : ${sub.earned} sur ${sub.max}, ${BAND_LABEL[sub.status]}`}
          >
            <div className="cm-meter__bar" style={{ width: `${Math.round((sub.earned / sub.max) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
