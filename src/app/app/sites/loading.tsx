import { getT } from '@/i18n/server';

/** Squelette de la liste des sites : en-tête + quota, formulaire d’ajout, tableau des sites. */
export default async function AppSitesLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t('Chargement de mes sites…')}</span>
      <div className="cm-dash-head">
        <div className="cm-skel-stack">
          <div className="cm-skel cm-skel--eyebrow" />
          <div className="cm-skel cm-skel--title" />
          <div className="cm-skel cm-skel--sub" />
        </div>
        <div className="cm-skel cm-skel--quota" />
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack">
        <div className="cm-skel cm-skel--line" style={{ width: 120, height: 14 }} />
        <div className="cm-skel-row">
          <div className="cm-skel" style={{ flex: 1, height: 48, borderRadius: 8 }} />
          <div className="cm-skel cm-skel--btn" style={{ width: 150 }} />
        </div>
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack">
        <div className="cm-skel cm-skel--line" style={{ width: 160, height: 22 }} />
        <div className="cm-skel-row" style={{ opacity: 0.7 }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="cm-skel cm-skel--line" style={{ flex: 1, height: 10 }} />
          ))}
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="cm-skel-row" style={{ paddingTop: 10, paddingBottom: 10 }}>
            <div className="cm-skel-stack" style={{ flex: 1 }}>
              <div className="cm-skel cm-skel--line" style={{ width: 'min(220px, 70%)', height: 16 }} />
              <div className="cm-skel cm-skel--line" style={{ width: 'min(280px, 90%)', height: 10 }} />
            </div>
            <div className="cm-skel" style={{ width: 56, height: 26, borderRadius: 6 }} />
            <div className="cm-skel cm-skel--pill" />
            <div className="cm-skel cm-skel--btn" style={{ width: 120, height: 34 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
