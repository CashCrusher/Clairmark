import { getT } from '@/i18n/server';
export default async function AdminLoading() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-stack--lg cm-stack" aria-busy="true" aria-live="polite">
      <span className="cm-visually-hidden">{t("Chargement de l’administration…")}</span>
      <div className="cm-stack" style={{ gap: 10 }}>
        <div className="cm-skel" style={{ width: 120, height: 14 }} />
        <div className="cm-skel" style={{ width: 'min(320px, 70%)', height: 38 }} />
      </div>
      <div className="cm-kpi-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="cm-skel" style={{ height: 92, borderRadius: 14 }} />
        ))}
      </div>
      <div className="cm-skel" style={{ height: 220, borderRadius: 18 }} />
    </div>
  );
}
