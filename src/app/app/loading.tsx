import { getT } from '@/i18n/server';
export default async function AppLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t("Chargement de l’espace client…")}</span>
      {/* En-tête réel : titre + quota */}
      <div className="cm-dash-head">
        <div className="cm-skel-stack">
          <div className="cm-skel cm-skel--eyebrow" />
          <div className="cm-skel cm-skel--title" />
          <div className="cm-skel cm-skel--sub" />
        </div>
        <div className="cm-skel cm-skel--pillar" style={{ width: 200, height: 110 }} />
      </div>
      {/* Prochaine action */}
      <div className="cm-skel-stack">
        <div className="cm-skel cm-skel--eyebrow" style={{ width: 90 }} />
        <div className="cm-skel cm-skel--line" style={{ width: 'min(340px, 80%)', height: 24 }} />
        <div className="cm-skel cm-skel--sub" />
        <div className="cm-skel-row">
          <div className="cm-skel cm-skel--btn" />
          <div className="cm-skel cm-skel--btn" style={{ width: 120 }} />
        </div>
      </div>
      {/* Ajout de site */}
      <div className="cm-skel cm-skel--panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="cm-skel cm-skel--line" style={{ width: 130, height: 14 }} />
        <div className="cm-skel-row">
          <div className="cm-skel" style={{ flex: 1, height: 48, borderRadius: 8 }} />
          <div className="cm-skel cm-skel--btn" style={{ width: 160 }} />
        </div>
      </div>
      {/* Liste des sites : une carte par site */}
      <div className="cm-skel-stack" style={{ gap: 12 }}>
        <div className="cm-skel cm-skel--line" style={{ width: 180, height: 24 }} />
        {[0, 1, 2].map((i) => (
          <div key={i} className="cm-skel cm-skel--panel cm-skel-row" style={{ gap: 16 }}>
            <div className="cm-skel-stack" style={{ flex: 1 }}>
              <div className="cm-skel cm-skel--line" style={{ width: 'min(220px, 70%)', height: 20 }} />
              <div className="cm-skel cm-skel--line" style={{ width: 'min(280px, 90%)', height: 12 }} />
            </div>
            <div className="cm-skel" style={{ width: 64, height: 32, borderRadius: 6 }} />
            <div className="cm-skel cm-skel--pill" />
            <div className="cm-skel cm-skel--btn" style={{ width: 130 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
