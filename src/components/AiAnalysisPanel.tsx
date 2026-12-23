import type { AiAnalysis, AiCitation, AiHomepageReading } from '@/lib/clairmark/domain';
import { ALL_CRITERIA_BY_ID } from '@/lib/clairmark/grid-registry';

function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return 'moins d’1 s';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}

function CitationRefs({ refs }: { refs: string[] }) {
  return (
    <span className="cm-ai-refs" aria-label="Critères qui justifient cette phrase">
      {refs.map((ref) => {
        const def = ALL_CRITERIA_BY_ID.get(ref);
        return (
          <a key={ref} href={`#${ref}`} className="cm-ai-ref" title={`Voir le constat et la preuve : ${def?.label ?? ref}`}>
            {def?.label ?? ref}
          </a>
        );
      })}
    </span>
  );
}

function Statement({ citation }: { citation: AiCitation }) {
  return (
    <div className="cm-ai-statement">
      <p className="cm-ai-text">{citation.text}</p>
      <CitationRefs refs={citation.refs} />
    </div>
  );
}

const HOMEPAGE_FIELDS: Array<{ key: keyof AiHomepageReading; label: string }> = [
  { key: 'promise', label: 'Promesse claire ou non' },
  { key: 'clarity10s', label: 'Compris en 10 secondes' },
  { key: 'jargon', label: 'Jargon' },
  { key: 'clichesIA', label: 'Clichés de site fait par IA' },
  { key: 'missingToBelieve', label: 'Ce qui manque pour y croire' },
];

/**
 * Panneau d'analyse IA du rapport. Affiche clairement « Analyse IA » seulement
 * quand une analyse a réellement été validée ; sinon « Analyse par règles ».
 */
export function AiAnalysisPanel({ analysis }: { analysis?: AiAnalysis }) {
  if (!analysis || analysis.status !== 'ok') {
    const reason =
      analysis && analysis.status === 'rules_only'
        ? analysis.reason
        : 'Aucune analyse IA n’est enregistrée pour cet audit.';
    return (
      <section className="cm-ai-rules" data-testid="analysis-mode" data-analysis-mode="regles" aria-label="Mode d’analyse du rapport">
        <div className="cm-ai-head">
          <span className="cm-ai-badge cm-ai-badge--rules">Analyse par règles</span>
          <span className="cm-small cm-muted">Rapport calculé avec le moteur de règles seul, sans analyse IA.</span>
        </div>
        <p className="cm-small cm-muted">
          {reason} Le score, les constats et les preuves restent ceux du moteur de règles.
        </p>
      </section>
    );
  }

  return (
    <section className="cm-ai-panel" data-testid="analysis-mode" data-analysis-mode="ia" aria-labelledby="analyse-ia-titre">
      <div className="cm-ai-head">
        <span className="cm-ai-badge cm-ai-badge--ia">Analyse IA</span>
        <span className="cm-small cm-muted">
          {analysis.providerLabel} · modèle <code>{analysis.model}</code> · {formatDuration(analysis.durationMs)}
        </span>
      </div>
      <div className="cm-stack" style={{ gap: 6 }}>
        <h2 id="analyse-ia-titre" className="cm-h3">
          Lecture qualitative et plan personnalisé
        </h2>
        <p className="cm-small cm-muted">
          L’IA commente uniquement les preuves déjà mesurées par le moteur. Elle ne note pas et ne modifie jamais le score :
          le score affiché reste celui des règles. Chaque phrase renvoie au critère qui la justifie.
        </p>
      </div>

      <div className="cm-stack" style={{ gap: 10 }}>
        <h3 className="cm-ai-subtitle">Lecture de la page d’accueil</h3>
        <div className="cm-ai-grid">
          {HOMEPAGE_FIELDS.map(({ key, label }) => (
            <div key={key} className="cm-ai-item">
              <span className="cm-ai-item__label">{label}</span>
              <Statement citation={analysis.homepage[key]} />
            </div>
          ))}
        </div>
      </div>

      <div className="cm-stack" style={{ gap: 10 }}>
        <h3 className="cm-ai-subtitle">Résumé du rapport en trois phrases</h3>
        <ol className="cm-ai-summary">
          {analysis.summary.map((sentence, index) => (
            <li key={index} className="cm-ai-item">
              <Statement citation={sentence} />
            </li>
          ))}
        </ol>
      </div>

      <div className="cm-stack" style={{ gap: 10 }}>
        <h3 className="cm-ai-subtitle">Plan d’action personnalisé, du plus rentable au moins rentable</h3>
        {analysis.actionPlan.length === 0 ? (
          <p className="cm-small cm-muted">Aucun critère perdu : il n’y a pas d’action à prioriser.</p>
        ) : (
          <ol className="cm-ai-plan">
            {analysis.actionPlan.map((item) => (
              <li key={item.criterionId} className="cm-ai-item">
                <div className="cm-ai-plan__head">
                  <a href={`#${item.criterionId}`} className="cm-ai-plan__title">
                    {item.label}
                  </a>
                  <span className="cm-ai-gain cm-tnum">+{item.gain} pt{item.gain > 1 ? 's' : ''}</span>
                </div>
                <p className="cm-ai-text">{item.action}</p>
                <CitationRefs refs={item.refs} />
                {item.source === 'regles' ? (
                  <span className="cm-ai-source">Piste issue des règles du critère (non reformulée par l’IA).</span>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
