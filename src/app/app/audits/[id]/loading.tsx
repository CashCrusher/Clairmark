import { getT } from '@/i18n/server';

/** Squelette du détail d’un audit : fil d’Ariane, héros score + piliers, plan d’action, widget. */
export default async function AppAuditDetailLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t('Chargement du détail de l’audit…')}</span>
      <div className="cm-skel cm-skel--line" style={{ width: 220, height: 12 }} />
      <div className="cm-dash-head">
        <div className="cm-skel-stack">
          <div className="cm-skel cm-skel--eyebrow" />
          <div className="cm-skel cm-skel--title" />
          <div className="cm-skel cm-skel--line" style={{ width: 'min(320px, 80%)', height: 12 }} />
        </div>
        <div className="cm-skel-row">
          <div className="cm-skel cm-skel--btn" style={{ width: 110 }} />
          <div className="cm-skel cm-skel--btn" style={{ width: 120 }} />
        </div>
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-hero2">
        <div className="cm-skel-stack" style={{ alignItems: 'center' }}>
          <div className="cm-skel cm-skel--score" style={{ borderRadius: '50%', width: 136, height: 136 }} />
          <div className="cm-skel cm-skel--pill" />
        </div>
        <div className="cm-skel-stack" style={{ gap: 12 }}>
          <div className="cm-skel cm-skel--sub" style={{ width: '85%' }} />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="cm-skel-stack" style={{ gap: 6 }}>
              <div className="cm-skel cm-skel--line" style={{ width: '55%', height: 12 }} />
              <div className="cm-skel cm-skel--bar" />
            </div>
          ))}
        </div>
      </div>
      <div className="cm-skel-stack" style={{ gap: 12 }}>
        <div className="cm-skel cm-skel--line" style={{ width: 200, height: 22 }} />
        <div className="cm-skel cm-skel--sub" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="cm-skel-finding">
            <div className="cm-skel cm-skel--line" style={{ width: '45%', height: 18 }} />
            <div className="cm-skel cm-skel--sub" />
            <div className="cm-skel" style={{ height: 48, borderRadius: 8 }} />
            <div className="cm-skel cm-skel--btn" style={{ width: 170, height: 36 }} />
          </div>
        ))}
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack">
        <div className="cm-skel cm-skel--line" style={{ width: 210, height: 22 }} />
        <div className="cm-skel" style={{ height: 64, borderRadius: 8 }} />
        <div className="cm-skel-row">
          <div className="cm-skel cm-skel--btn" style={{ width: 130, height: 36 }} />
        </div>
      </div>
    </div>
  );
}
