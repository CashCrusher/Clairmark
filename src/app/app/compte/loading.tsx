import { getT } from '@/i18n/server';
export default async function AppCompteLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t("Chargement de votre compte…")}</span>
      <div className="cm-skel-stack">
        <div className="cm-skel cm-skel--eyebrow" />
        <div className="cm-skel cm-skel--title" />
        <div className="cm-skel cm-skel--sub" />
      </div>
      <div className="cm-skel-grid3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="cm-skel cm-skel--panel cm-skel-stack" style={{ gap: 12 }}>
            <div className="cm-skel cm-skel--line" style={{ width: 140, height: 20 }} />
            <div className="cm-skel cm-skel--line" style={{ width: '80%', height: 12 }} />
            <div className="cm-skel cm-skel--line" style={{ width: '60%', height: 12 }} />
            <div className="cm-skel" style={{ height: 48, borderRadius: 8 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
