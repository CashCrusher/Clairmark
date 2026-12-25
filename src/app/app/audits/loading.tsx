import { getT } from '@/i18n/server';

/** Squelette de la liste des audits : en-tête, barre de filtres, tableau des audits. */
export default async function AppAuditsLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t('Chargement des audits…')}</span>
      <div className="cm-skel-stack">
        <div className="cm-skel cm-skel--eyebrow" />
        <div className="cm-skel cm-skel--title" />
        <div className="cm-skel cm-skel--sub" />
      </div>
      <div className="cm-skel cm-skel--panel">
        <div className="cm-skel-filterbar">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="cm-skel-stack" style={{ gap: 6 }}>
              <div className="cm-skel cm-skel--line" style={{ width: 64, height: 10 }} />
              <div className="cm-skel" style={{ height: 44, borderRadius: 8 }} />
            </div>
          ))}
          <div className="cm-skel cm-skel--btn" style={{ width: 150 }} />
        </div>
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack">
        <div className="cm-skel-row" style={{ opacity: 0.7 }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="cm-skel cm-skel--line" style={{ flex: 1, height: 10 }} />
          ))}
        </div>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="cm-skel-row" style={{ paddingTop: 10, paddingBottom: 10 }}>
            <div className="cm-skel cm-skel--line" style={{ width: 90, height: 12 }} />
            <div className="cm-skel cm-skel--line" style={{ flex: 1, height: 14 }} />
            <div className="cm-skel" style={{ width: 48, height: 24, borderRadius: 6 }} />
            <div className="cm-skel cm-skel--pill" />
            <div className="cm-skel cm-skel--btn" style={{ width: 130, height: 32 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
