import { getT } from '@/i18n/server';
export default async function AppSiteLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t("Chargement du site suivi…")}</span>
      <div className="cm-skel cm-skel--line" style={{ width: 180, height: 14 }} />
      <div className="cm-dash-head">
        <div className="cm-skel-stack">
          <div className="cm-skel cm-skel--eyebrow" />
          <div className="cm-skel cm-skel--title" />
          <div className="cm-skel cm-skel--line" style={{ width: 'min(320px, 80%)', height: 12 }} />
        </div>
        <div className="cm-skel cm-skel--btn" style={{ width: 150 }} />
      </div>
      {/* Score global + piliers */}
      <div className="cm-skel cm-skel--panel cm-skel-hero2">
        <div className="cm-skel-stack" style={{ alignItems: 'center' }}>
          <div className="cm-skel cm-skel--score" style={{ borderRadius: '50%', width: 136, height: 136 }} />
          <div className="cm-skel cm-skel--pill" />
        </div>
        <div className="cm-skel-stack" style={{ gap: 14 }}>
          <div className="cm-skel-row">
            <div className="cm-skel cm-skel--btn" />
            <div className="cm-skel cm-skel--btn" style={{ width: 120 }} />
            <div className="cm-skel cm-skel--btn" style={{ width: 120 }} />
          </div>
          <div className="cm-skel-grid3">
            {[0, 1, 2, 4, 5, 6].map((i) => (
              <div key={i} className="cm-skel-stack" style={{ gap: 8 }}>
                <div className="cm-skel cm-skel--line" style={{ width: '70%', height: 12 }} />
                <div className="cm-skel cm-skel--bar" />
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* Plan d'action */}
      <div className="cm-skel-stack" style={{ gap: 12 }}>
        <div className="cm-skel cm-skel--line" style={{ width: 200, height: 24 }} />
        <div className="cm-skel cm-skel--sub" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="cm-skel-finding" style={{ borderLeft: '3px solid var(--p-line)' }}>
            <div className="cm-skel cm-skel--line" style={{ width: '45%', height: 20 }} />
            <div className="cm-skel cm-skel--sub" />
            <div className="cm-skel" style={{ height: 56, borderRadius: 8 }} />
            <div className="cm-skel cm-skel--btn" style={{ width: 170 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
