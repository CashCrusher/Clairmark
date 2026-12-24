import { getT } from '@/i18n/server';
import type { ScoreBandId } from '@/lib/clairmark/domain';

const BAND_TONE: Record<ScoreBandId, 'success' | 'warning' | 'critical'> = {
  solide: 'success',
  'a-renforcer': 'warning',
  critique: 'critical',
};

const BAND_LABEL: Record<ScoreBandId, string> = {
  solide: 'Solide',
  'a-renforcer': 'À renforcer',
  critique: 'Critique',
};

export interface ScoreRingProps {
  score: number;
  band: ScoreBandId;
  /** Date d'audit déjà formatée (jj.mm.aaaa). Toujours visible. */
  date: string;
  size?: 'md' | 'lg';
  /** Disposition horizontale à partir de 720 px. */
  row?: boolean;
  caption?: string;
}

/**
 * Score sur 100 : anneau + chiffre + libellé + date.
 * Le libellé est toujours affiché : la couleur ne porte jamais le sens seule.
 */
export async function ScoreRing({ score, band, date, size = 'md', row = false, caption }: ScoreRingProps) {
  const t = await getT();
  const rounded = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - rounded / 100);
  const tone = BAND_TONE[band];
  const label = BAND_LABEL[band];
  const aria = t('Score {score} sur 100, {band}, audité le {date}', { score: rounded, band: t(label), date });

  return (
    <div className={`cm-score${row ? ' cm-score--row' : ''}`} role="img" aria-label={aria}>
      <div className={`cm-score__ring${size === 'lg' ? ' cm-score__ring--lg' : ''}`} aria-hidden="true">
        <svg viewBox="0 0 120 120" focusable="false">
          <circle className="cm-score__track" cx="60" cy="60" r={radius} />
          <circle
            className="cm-score__value"
            cx="60"
            cy="60"
            r={radius}
            stroke={`var(--cm-${tone})`}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="cm-score__inner">
          <span className="cm-score__num">{rounded}</span>
          <span className="cm-score__denom">/100</span>
        </div>
      </div>
      <div className="cm-score__meta" aria-hidden="true">
        <span className="cm-score__band">
          <span className={`cm-dot cm-dot--${tone}`} />
          {t(label)}
        </span>
        <span className="cm-small cm-muted">
          {t("Audité le")}{' '}<strong className="cm-tnum">{date}</strong>
        </span>
        {caption ? <span className="cm-small cm-muted">{t(caption)}</span> : null}
      </div>
    </div>
  );
}

export { BAND_LABEL, BAND_TONE };
