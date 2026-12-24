import { getI18n } from '@/i18n/server';
import type { Effort, TopBrake } from '@/lib/clairmark/domain';
import { effortLabel } from '@/lib/clairmark/scoring';
import { EvidenceList } from './EvidenceList';

/** Une priorité (gain / effort) : rang, gain en points, constat, preuve citée et correction. */
export async function BrakeCard({ brake, rank }: { brake: Omit<TopBrake, 'effort'> & { effort: Effort }; rank: number }) {
  const { t } = await getI18n();
  const loss = brake.loss ?? -brake.gain;
  const label = t(brake.label);
  const pillarLabel = t(brake.pillarLabel);
  const note = t(brake.note);
  const fixExample = t(brake.fixExample);
  const action = `${fixExample} : +${brake.gain} ${t('point(s)')}`;
  return (
    <article className="cm-rp-prio" data-testid={`priority-${rank}`}>
      <div className="cm-rp-prio__head">
        <div className="cm-rp-prio__titlewrap">
          <span className="cm-rp-prio__rank cm-tnum" aria-label={t('Priorité {rank}', { rank })}>
            {rank}
          </span>
          <h3 className="cm-rp-prio__title">{label}</h3>
        </div>
        <span className="cm-rp-gain">
          <span className="cm-tnum">+{brake.gain}</span>
          <small>pt{brake.gain > 1 ? 's' : ''} {t('à gagner')}</small>
        </span>
      </div>
      <p className="cm-rp-prio__meta">
        {pillarLabel} · {t(effortLabel(brake.effort))} · {t('{n} point manquant', { n: Math.abs(loss) })}
      </p>
      <p className="cm-rp-prio__note">{note}</p>
      {brake.evidence.length > 0 ? (
        <div>
          <span className="cm-rp-label">{t("Preuve citée")}</span>
          <EvidenceList items={brake.evidence} />
        </div>
      ) : null}
      <div className="cm-fix">
        <span className="cm-fix__label">{t('Correction')}</span>
        <span>{action}</span>
      </div>
      <a href={`#${brake.criterionId}`} className="cm-rp-prio__more">
        {t("Voir le constat détaillé →")}{' '}</a>
    </article>
  );
}
