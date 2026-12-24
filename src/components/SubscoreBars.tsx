import { getT } from '@/i18n/server';
import type { PillarScore } from '@/lib/clairmark/domain';

const BAND_LABEL: Record<PillarScore['status'], string> = {
  solide: 'Solide',
  'a-renforcer': 'À renforcer',
  critique: 'Critique',
};

const BAND_TONE: Record<PillarScore['status'], string> = {
  solide: 'success',
  'a-renforcer': 'warning',
  critique: 'critical',
};

/** Les sous-scores par pilier : note, poids, barre fine et libellé (la couleur ne porte jamais le sens seule). */
export function SubscoreBars({ subscores }: { subscores: PillarScore[] }) {
  return (
    <ul className="cm-rp-pillars">
      {subscores.map(async (sub) => {
        const t = await getT();
        const pct = Math.round((sub.earned / sub.max) * 100);
        const tone = BAND_TONE[sub.status];
        return (
          <li key={sub.pillarId} className="cm-rp-pillar">
            <div className="cm-rp-pillar__top">
              <span className="cm-rp-pillar__label">{t(sub.label)}</span>
              <span className="cm-rp-pillar__pts cm-tnum">
                {sub.earned}
                <small>/{sub.max}</small>
              </span>
            </div>
            <div
              className={`cm-rp-bar cm-rp-bar--${tone}`}
              role="img"
              aria-label={t('{pillar} : {earned} sur {max}, {band}', { pillar: t(sub.label), earned: sub.earned, max: sub.max, band: t(BAND_LABEL[sub.status]) })}
            >
              <span style={{ width: `${pct}%` }} />
            </div>
            <div className="cm-rp-pillar__foot">
              <span className={`cm-rp-pillar__status cm-rp-pillar__status--${tone}`}>{t(BAND_LABEL[sub.status])}</span>
              <span className="cm-tnum">
                {t('{max} pts de poids', { max: sub.max })}{sub.recoverable > 0 ? t(' · +{n} récupérables', { n: sub.recoverable }) : t('· complet')}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
