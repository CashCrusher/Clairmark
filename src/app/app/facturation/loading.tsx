import { getT } from '@/i18n/server';

/** Squelette de la page Abonnement : offre actuelle + quota, puis grille de 3 offres. */
export default async function AppBillingLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t('Chargement de l’abonnement…')}</span>
      <div className="cm-skel-stack">
        <div className="cm-skel cm-skel--eyebrow" />
        <div className="cm-skel cm-skel--title" />
        <div className="cm-skel cm-skel--sub" />
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack">
        <div className="cm-skel-row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div className="cm-skel-stack" style={{ flex: 1 }}>
            <div className="cm-skel cm-skel--eyebrow" style={{ width: 90 }} />
            <div className="cm-skel cm-skel--line" style={{ width: 'min(280px, 70%)', height: 24 }} />
            <div className="cm-skel cm-skel--sub" />
          </div>
          <div className="cm-skel cm-skel--quota" style={{ minWidth: 168 }} />
        </div>
        <div className="cm-skel-row">
          <div className="cm-skel cm-skel--btn" style={{ width: 140, height: 36 }} />
          <div className="cm-skel cm-skel--btn" style={{ width: 110, height: 36 }} />
        </div>
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack" style={{ gap: 16 }}>
        <div className="cm-skel cm-skel--eyebrow" style={{ width: 80 }} />
        <div className="cm-skel cm-skel--line" style={{ width: 'min(360px, 80%)', height: 24 }} />
        <div className="cm-skel-grid3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="cm-skel-stack" style={{ gap: 10, padding: 14, border: '1px solid var(--p-line)', borderRadius: 12 }}>
              <div className="cm-skel cm-skel--line" style={{ width: '48%', height: 18 }} />
              <div className="cm-skel cm-skel--line" style={{ width: '42%', height: 30 }} />
              {[0, 1, 2, 3].map((j) => (
                <div key={j} className="cm-skel cm-skel--line" style={{ width: `${88 - j * 9}%`, height: 10 }} />
              ))}
              <div className="cm-skel cm-skel--btn" style={{ width: '100%', height: 42 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
