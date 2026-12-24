import { getT } from '@/i18n/server';
export default async function AuditResultLoading() {
  const t = await getT();
  return (
    <div className="cm-skelpage" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t("Chargement de l’audit…")}</span>
      <div className="cm-skel-stack" style={{ gap: 12 }}>
        <div className="cm-skel cm-skel--eyebrow" />
        <div className="cm-skel cm-skel--title" style={{ width: 'min(460px, 86%)' }} />
        <div className="cm-skel cm-skel--sub" />
      </div>
      {/* Écran d'attente : progression + étapes */}
      <div className="cm-skel cm-skel--panel cm-skel-hero2">
        <div className="cm-skel-stack" style={{ gap: 12 }}>
          <div className="cm-skel cm-skel--score" />
          <div className="cm-skel cm-skel--line" style={{ width: '60%' }} />
        </div>
        <div className="cm-skel-stack" style={{ gap: 10 }}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="cm-skel-row">
              <div className="cm-skel cm-skel--avatar" style={{ width: 26, height: 26 }} />
              <div className="cm-skel cm-skel--line" style={{ width: `${55 + (i % 3) * 12}%`, height: 12 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
