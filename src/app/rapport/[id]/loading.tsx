import { getT } from '@/i18n/server';
export default async function RapportLoading() {
  const t = await getT();
  return (
    <div className="cm-skelpage" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t("Chargement du rapport public…")}</span>
      {/* Bandeau de score */}
      <div className="cm-skel cm-skel--panel cm-skel-hero2">
        <div className="cm-skel-stack" style={{ gap: 12 }}>
          <div className="cm-skel cm-skel--score" />
          <div className="cm-skel cm-skel--bar" />
          <div className="cm-skel cm-skel--pill" />
          <div className="cm-skel cm-skel--line" style={{ width: 150, height: 12 }} />
        </div>
        <div className="cm-skel-stack" style={{ gap: 12 }}>
          <div className="cm-skel cm-skel--eyebrow" />
          <div className="cm-skel cm-skel--title" />
          <div className="cm-skel cm-skel--sub" />
          <div className="cm-skel cm-skel--line" style={{ width: '90%', height: 12 }} />
          <div className="cm-skel" style={{ width: 'min(320px, 100%)', height: 56, borderRadius: 8 }} />
        </div>
      </div>
      {/* Les sept piliers */}
      <div className="cm-skel-stack" style={{ gap: 14 }}>
        <div className="cm-skel cm-skel--eyebrow" />
        <div className="cm-skel cm-skel--line" style={{ width: 'min(320px, 70%)', height: 26 }} />
        <div className="cm-skel-grid3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="cm-skel cm-skel--pillar" style={{ padding: 18, height: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="cm-skel-row" style={{ justifyContent: 'space-between' }}>
                <div className="cm-skel cm-skel--line" style={{ width: '55%' }} />
                <div className="cm-skel cm-skel--line" style={{ width: 44, height: 22 }} />
              </div>
              <div className="cm-skel cm-skel--bar" />
              <div className="cm-skel cm-skel--line" style={{ width: '70%', height: 10 }} />
            </div>
          ))}
        </div>
      </div>
      {/* Priorités */}
      <div className="cm-skel-prio">
        <div className="cm-skel-row" style={{ justifyContent: 'space-between' }}>
          <div className="cm-skel cm-skel--line" style={{ width: '40%', height: 20 }} />
          <div className="cm-skel cm-skel--pill" />
        </div>
        <div className="cm-skel cm-skel--line" style={{ width: '70%', height: 12 }} />
        <div className="cm-skel" style={{ height: 52, borderRadius: 8 }} />
        <div className="cm-skel" style={{ height: 44, borderRadius: 8, background: '#eaf5f3' }} />
      </div>
      <div className="cm-skel-prio">
        <div className="cm-skel-row" style={{ justifyContent: 'space-between' }}>
          <div className="cm-skel cm-skel--line" style={{ width: '35%', height: 20 }} />
          <div className="cm-skel cm-skel--pill" />
        </div>
        <div className="cm-skel cm-skel--line" style={{ width: '65%', height: 12 }} />
        <div className="cm-skel" style={{ height: 44, borderRadius: 8, background: '#eaf5f3' }} />
      </div>
      {/* Constats */}
      <div className="cm-skel-stack" style={{ gap: 12 }}>
        <div className="cm-skel cm-skel--line" style={{ width: 'min(300px, 70%)', height: 24 }} />
        {[0, 1].map((i) => (
          <div key={i} className="cm-skel-finding">
            <div className="cm-skel-row" style={{ justifyContent: 'space-between' }}>
              <div className="cm-skel cm-skel--line" style={{ width: '45%', height: 18 }} />
              <div className="cm-skel cm-skel--line" style={{ width: 52 }} />
            </div>
            <div className="cm-skel cm-skel--sub" />
            <div className="cm-skel" style={{ height: 58, borderRadius: 8 }} />
            <div className="cm-skel" style={{ height: 44, borderRadius: 8, background: '#eaf5f3' }} />
          </div>
        ))}
      </div>
    </div>
  );
}
