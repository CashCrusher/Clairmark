import { getT } from '@/i18n/server';

/** Squelette des paramètres : en-tête + grille de panneaux (profil, langue, sécurité, organisation, abonnement, données). */
export default async function AppSettingsLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-skelpage cm-skelpage--app" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t('Chargement des paramètres…')}</span>
      <div className="cm-skel-stack">
        <div className="cm-skel cm-skel--eyebrow" />
        <div className="cm-skel cm-skel--title" />
        <div className="cm-skel cm-skel--sub" />
      </div>
      <div className="cm-account-grid">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="cm-skel cm-skel--panel cm-skel-stack" style={{ gap: 12 }}>
            <div className="cm-skel cm-skel--line" style={{ width: 130, height: 20 }} />
            <div className="cm-skel cm-skel--line" style={{ width: '82%', height: 11 }} />
            <div className="cm-skel cm-skel--line" style={{ width: '62%', height: 11 }} />
            <div className="cm-skel" style={{ height: 44, borderRadius: 8 }} />
            <div className="cm-skel cm-skel--btn" style={{ width: 140, height: 38 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
