import { getT } from '@/i18n/server';

/** Squelette de la vue d’ensemble : en-tête + quota, 4 indicateurs, prochaine action, évolution, derniers audits, sites. */
export default async function AppLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t('Chargement de la vue d’ensemble…')}</span>
      <div className="cm-dash-head">
        <div className="cm-skel-stack">
          <div className="cm-skel cm-skel--eyebrow" />
          <div className="cm-skel cm-skel--title" />
          <div className="cm-skel cm-skel--sub" />
        </div>
        <div className="cm-skel cm-skel--quota" />
      </div>
      <div className="cm-skel-kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="cm-skel cm-skel--kpi">
            <div className="cm-skel cm-skel--line" style={{ width: '55%', height: 10 }} />
            <div className="cm-skel cm-skel--line" style={{ width: '40%', height: 26 }} />
            <div className="cm-skel cm-skel--line" style={{ width: '70%', height: 10 }} />
          </div>
        ))}
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack">
        <div className="cm-skel cm-skel--eyebrow" style={{ width: 90 }} />
        <div className="cm-skel cm-skel--line" style={{ width: 'min(340px, 80%)', height: 24 }} />
        <div className="cm-skel cm-skel--sub" />
        <div className="cm-skel-row">
          <div className="cm-skel cm-skel--btn" />
          <div className="cm-skel cm-skel--btn" style={{ width: 120 }} />
        </div>
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack">
        <div className="cm-skel cm-skel--line" style={{ width: 190, height: 20 }} />
        <div className="cm-skel cm-skel--chart" />
      </div>
      <div className="cm-dash-grid">
        <div className="cm-skel cm-skel--panel cm-skel-stack">
          <div className="cm-skel cm-skel--line" style={{ width: 150, height: 20 }} />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="cm-skel-row">
              <div className="cm-skel-stack" style={{ flex: 1 }}>
                <div className="cm-skel cm-skel--line" style={{ width: '50%', height: 14 }} />
                <div className="cm-skel cm-skel--line" style={{ width: '32%', height: 10 }} />
              </div>
              <div className="cm-skel" style={{ width: 52, height: 26, borderRadius: 6 }} />
              <div className="cm-skel cm-skel--btn" style={{ width: 70, height: 32 }} />
            </div>
          ))}
        </div>
        <div className="cm-skel cm-skel--panel cm-skel-stack">
          <div className="cm-skel cm-skel--line" style={{ width: 130, height: 14 }} />
          <div className="cm-skel" style={{ height: 46, borderRadius: 8 }} />
          <div className="cm-skel cm-skel--btn" style={{ width: 160 }} />
          <div className="cm-skel cm-skel--line" style={{ width: '80%', height: 10 }} />
        </div>
      </div>
      <div className="cm-skel-stack" style={{ gap: 12 }}>
        <div className="cm-skel cm-skel--line" style={{ width: 180, height: 22 }} />
        {[0, 1].map((i) => (
          <div key={i} className="cm-skel cm-skel--panel cm-skel-row">
            <div className="cm-skel-stack" style={{ flex: 1 }}>
              <div className="cm-skel cm-skel--line" style={{ width: 'min(220px, 70%)', height: 18 }} />
              <div className="cm-skel cm-skel--line" style={{ width: 'min(280px, 90%)', height: 12 }} />
            </div>
            <div className="cm-skel" style={{ width: 64, height: 32, borderRadius: 6 }} />
            <div className="cm-skel cm-skel--btn" style={{ width: 110 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
