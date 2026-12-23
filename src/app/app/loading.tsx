export default function AppLoading() {
  return (
    <div className="cm-app__inner cm-stack--lg cm-stack" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">Chargement de l’espace client…</span>
      <div className="cm-stack" style={{ gap: 10 }}>
        <div className="cm-skel cm-skel--line" style={{ width: 120, height: 14 }} />
        <div className="cm-skel cm-skel--title" style={{ width: 'min(320px, 70%)', height: 38 }} />
        <div className="cm-skel cm-skel--line" style={{ width: 'min(520px, 92%)', height: 16 }} />
      </div>
      <div className="cm-skel" style={{ height: 126, borderRadius: 18 }} />
      <div className="cm-skel" style={{ height: 64, borderRadius: 14 }} />
      <div className="cm-skel" style={{ height: 64, borderRadius: 14 }} />
      <div className="cm-skel" style={{ height: 64, borderRadius: 14 }} />
    </div>
  );
}
