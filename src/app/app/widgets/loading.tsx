import { getT } from '@/i18n/server';

/** Squelette de la page Widget : en-tête, onglets de sites, panneau code + panneau aperçu. */
export default async function AppWidgetsLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t('Chargement du widget…')}</span>
      <div className="cm-skel-stack">
        <div className="cm-skel cm-skel--eyebrow" />
        <div className="cm-skel cm-skel--title" />
        <div className="cm-skel cm-skel--sub" />
      </div>
      <div className="cm-skel-row" style={{ gap: 8 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="cm-skel" style={{ width: i === 1 ? 160 : 130, height: 40, borderRadius: 999 }} />
        ))}
      </div>
      <div className="cm-widget-layout">
        <div className="cm-skel cm-skel--panel cm-skel-stack">
          <div className="cm-skel cm-skel--line" style={{ width: 190, height: 22 }} />
          <div className="cm-skel cm-skel--sub" style={{ width: '88%' }} />
          <div className="cm-skel" style={{ height: 76, borderRadius: 8 }} />
          <div className="cm-skel-row">
            <div className="cm-skel cm-skel--btn" style={{ width: 140, height: 36 }} />
          </div>
        </div>
        <div className="cm-skel cm-skel--panel cm-skel-stack" style={{ alignItems: 'center' }}>
          <div className="cm-skel cm-skel--eyebrow" style={{ alignSelf: 'flex-start' }} />
          <div className="cm-skel cm-skel--line" style={{ width: '70%', height: 22, alignSelf: 'flex-start' }} />
          <div className="cm-skel" style={{ width: '100%', maxWidth: 280, height: 96, borderRadius: 12 }} />
          <div className="cm-skel cm-skel--sub" style={{ alignSelf: 'flex-start' }} />
        </div>
      </div>
    </div>
  );
}
