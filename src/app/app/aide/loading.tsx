import { getT } from '@/i18n/server';

/** Squelette de la page Aide : en-tête + étapes numérotées en panneaux. */
export default async function AppHelpLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t('Chargement de l’aide…')}</span>
      <div className="cm-skel-stack">
        <div className="cm-skel cm-skel--eyebrow" />
        <div className="cm-skel cm-skel--title" />
        <div className="cm-skel cm-skel--sub" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="cm-skel cm-skel--panel cm-skel-stack">
          <div className="cm-skel cm-skel--line" style={{ width: 'min(320px, 72%)', height: 20 }} />
          <div className="cm-skel cm-skel--sub" />
          <div className="cm-skel cm-skel--sub" style={{ width: '80%' }} />
        </div>
      ))}
    </div>
  );
}
