import { getT } from '@/i18n/server';
import { formatAuditDate } from '@/lib/clairmark/scoring';

export interface ScorePoint {
  auditId: string;
  date: string;
  score: number;
}

/** Courbe des scores d'un site (un point par audit terminé, dans l'ordre chronologique). */
export async function ScoreChart({ points, label }: { points: ScorePoint[]; label?: string }) {
  const t = await getT();
  if (points.length === 0) return null;
  const width = 560;
  const height = 168;
  const padX = 36;
  const padY = 24;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const stepX = points.length > 1 ? innerW / (points.length - 1) : 0;
  const coords = points.map((p, i) => ({
    x: points.length > 1 ? padX + i * stepX : width / 2,
    y: padY + innerH * (1 - p.score / 100),
    ...p,
  }));
  const line = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  return (
    <figure className="cm-chart cm-stack" style={{ gap: 8, margin: 0 }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${label ? `${label} — ` : ''}${t('Courbe des scores')} : ${points
          .map((p) => `${formatAuditDate(p.date)} ${p.score}/100`)
          .join(', ')}`}
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padY + innerH * (1 - tick / 100);
          return (
            <g key={tick}>
              <line x1={padX} x2={width - padX} y1={y} y2={y} className="cm-chart__grid" />
              <text x={padX - 8} y={y + 4} textAnchor="end" className="cm-chart__tick">
                {tick}
              </text>
            </g>
          );
        })}
        {coords.length > 1 ? <polyline points={line} className="cm-chart__line" fill="none" /> : null}
        {coords.map((c) => (
          <g key={c.auditId}>
            <circle cx={c.x} cy={c.y} r={5} className="cm-chart__dot" />
            <text x={c.x} y={c.y - 12} textAnchor="middle" className="cm-chart__value">
              {c.score}
            </text>
            <text x={c.x} y={height - 6} textAnchor="middle" className="cm-chart__date">
              {formatAuditDate(c.date).slice(0, 5)}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="cm-small cm-muted">
        {label ? `${label} · ` : ''}
        {t('Score sur 100 à chaque audit terminé')} ({points.length} {t(points.length > 1 ? 'points' : 'point')}).
      </figcaption>
    </figure>
  );
}
