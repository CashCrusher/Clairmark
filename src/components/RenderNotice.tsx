import type { RenderSummary } from '@/lib/clairmark/domain';

const CONFIDENCE_LABEL: Record<RenderSummary['confidence'], string> = {
  haute: 'Confiance haute : toutes les pages ont été rendues dans un navigateur, en mobile et en bureau.',
  moyenne: 'Confiance moyenne : une partie des pages n’a pas pu être rendue dans le navigateur.',
  basse: 'Confiance basse : le HTML brut a été analysé, le contenu dynamique n’est pas rendu.',
};

const MODE_LABEL: Record<RenderSummary['mode'], string> = {
  navigateur: 'Rendu navigateur (Chromium)',
  mixte: 'Rendu mixte (navigateur + HTML brut)',
  html_brut: 'HTML brut uniquement',
};

/** Dit clairement comment les pages ont été lues, et baisse la confiance en cas de repli. */
export function RenderNotice({ render }: { render?: RenderSummary }) {
  if (!render) return null;
  return (
    <div className="cm-stack" style={{ gap: 8 }}>
      <p className="cm-meta">
        <span>Lecture : {MODE_LABEL[render.mode]}</span>
        {render.devices.length > 0 ? (
          <span>{render.devices.map((d) => (d === 'mobile' ? 'mobile 390×844' : 'bureau 1280×800')).join(' + ')}</span>
        ) : null}
        <span>{CONFIDENCE_LABEL[render.confidence]}</span>
      </p>
      {render.partial ? (
        <div className="cm-legal-banner" role="note">
          <span className="cm-dot cm-dot--warning" aria-hidden="true" />
          <p>
            <strong>Lecture partielle, contenu dynamique non rendu.</strong>{' '}
            {render.partialReason ?? 'Certaines pages n’ont pas pu être rendues dans le navigateur : leur HTML brut a été analysé.'}{' '}
            {CONFIDENCE_LABEL[render.confidence]}
          </p>
        </div>
      ) : null}
    </div>
  );
}
