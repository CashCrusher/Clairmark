import { getT } from '@/i18n/server';
export default async function AuditLoading() {
  const t = await getT();
  return (
    <div className="cm-skelpage" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t("Chargement du formulaire d’audit…")}</span>
      <div className="cm-skel-stack" style={{ gap: 12 }}>
        <div className="cm-skel cm-skel--eyebrow" />
        <div className="cm-skel cm-skel--title" style={{ width: 'min(480px, 88%)' }} />
        <div className="cm-skel cm-skel--sub" />
        <div className="cm-skel cm-skel--sub" style={{ width: 'min(420px, 76%)' }} />
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack" style={{ gap: 14 }}>
        <div className="cm-skel cm-skel--line" style={{ width: 180 }} />
        <div className="cm-skel-row">
          <div className="cm-skel" style={{ flex: 1, height: 48, borderRadius: 8 }} />
          <div className="cm-skel cm-skel--btn" style={{ width: 160, height: 48 }} />
        </div>
        <div className="cm-skel cm-skel--line" style={{ width: '70%', height: 12 }} />
      </div>
      <div className="cm-skel cm-skel--panel cm-skel-stack" style={{ gap: 12, background: '#f6fbfa' }}>
        <div className="cm-skel cm-skel--line" style={{ width: 150, height: 18 }} />
        <div className="cm-skel cm-skel--sub" />
        <div className="cm-skel cm-skel--sub" style={{ width: '82%' }} />
        <div className="cm-skel cm-skel--sub" style={{ width: '64%' }} />
      </div>
    </div>
  );
}
