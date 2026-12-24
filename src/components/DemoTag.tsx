import { getT } from '@/i18n/server';
import type { ReactNode } from 'react';

/** Marqueur des visuels de démonstration : jamais confondu avec un vrai rapport. */
export async function DemoTag({ children }: { children: ReactNode }) {
  const t = await getT();
  return (
    <div className="cm-row" style={{ gap: 10 }}>
      <span className="cm-pill cm-pill--outline">{t("Exemple illustratif")}</span>
      <span className="cm-small cm-muted">{children}</span>
    </div>
  );
}

/** Encadré « bientôt disponible » pour les fonctions annoncées mais non livrées. */
export function SoonNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="cm-legal-banner" role="note">
      <span className="cm-dot cm-dot--teal" aria-hidden="true" />
      <p>
        <strong>{title}</strong> {children}
      </p>
    </div>
  );
}
