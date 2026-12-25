import { getT } from '@/i18n/server';
import type {
  AiAnalysis,
  AiAngleId,
  AiCitation,
  AiExtraProofKind,
  AiHomepageReading,
  AiPageReading,
  AiProofFinding,
  AiQuestionFinding,
  AiSynthesis,
} from '@/lib/clairmark/domain';
import { ALL_CRITERIA_BY_ID } from '@/lib/clairmark/grid-registry';

function formatDuration(ms: number, t: (k: string, v?: Record<string, string | number>) => string): string {
  if (!Number.isFinite(ms) || ms <= 0) return t("moins d’1 s");
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}

const ANGLE_LABELS: Record<AiAngleId, string> = {
  promise_clarity: 'Clarté de la promesse',
  message_coherence: 'Cohérence du discours',
  social_proof_quality: 'Pertinence et qualité des preuves sociales',
  people_company_credibility: 'Crédibilité des personnes et de l’entreprise',
  tone: 'Ton du site',
  conversion_friction: 'Friction du parcours de conversion',
  grid_gaps: 'Ce qui manque par rapport à la grille',
};

const EXTRA_KIND_LABELS: Record<AiExtraProofKind, string> = {
  testimonial: 'Témoignage',
  case_study: 'Étude de cas',
  rating: 'Note moyenne',
  legal_mention: 'Mention légale',
  guarantee: 'Garantie',
  certification: 'Certification',
  press: 'Presse',
  social_profile: 'Profil social',
  other: 'Autre preuve',
};

async function CitationRefs({ refs }: { refs: string[] }) {
  const t = await getT();
  if (!refs || refs.length === 0) return null;
  return (
    <span className="cm-ai-refs" aria-label={t("Critères qui justifient cette phrase")}>
      {refs.map((ref) => {
        const def = ALL_CRITERIA_BY_ID.get(ref);
        return (
          <a key={ref} href={`#${ref}`} className="cm-ai-ref" title={t('Voir le constat et la preuve : {criterion}', { criterion: def?.label ?? ref })}>
            {def?.label ?? ref}
          </a>
        );
      })}
    </span>
  );
}

function Quote({ finding, t }: { finding: AiProofFinding; t: (k: string, v?: Record<string, string | number>) => string }) {
  if (!(finding.sourceUrl && finding.quote)) return null;
  return (
    <blockquote className="cm-ai-quote">
      <span>« {finding.quote} »</span>
      <span className="cm-ai-quote__source">
        {finding.sourceUrl === 'recherche-en-ligne' || finding.sourceUrl === 'recherche-ia' ? (
          <span>{finding.sourceUrl === 'recherche-ia' ? t("Recherche complémentaire (IA)") : t("Recherche en ligne")}</span>
        ) : (
          <a href={finding.sourceUrl} target="_blank" rel="noopener noreferrer">
            {finding.sourceUrl}
          </a>
        )}
      </span>
    </blockquote>
  );
}

function NotMeasured() {
  return <span className="cm-ai-source">Non mesuré : aucune citation exacte disponible dans les preuves.</span>;
}

function Statement({ citation }: { citation: AiCitation }) {
  return (
    <div className="cm-ai-statement">
      <p className="cm-ai-text">{citation.text}</p>
      <CitationRefs refs={citation.refs} />
    </div>
  );
}

async function ProofFinding({ finding, question }: { finding: AiProofFinding; question?: string }) {
  const t = await getT();
  const hasProof = Boolean(finding.sourceUrl && finding.quote);
  return (
    <li className="cm-ai-item cm-ai-proof">
      {question ? <p className="cm-ai-question">{question}</p> : null}
      <p className="cm-ai-text">{t(finding.text)}</p>
      {hasProof ? <Quote finding={finding} t={t} /> : <NotMeasured />}
      <CitationRefs refs={finding.refs} />
    </li>
  );
}

async function QualitativeList({ title, items, empty, questions = false }: { title: string; items: AiProofFinding[]; empty: string; questions?: boolean }) {
  const t = await getT();
  return (
    <div className="cm-stack" style={{ gap: 6 }}>
      <h3 className="cm-ai-subtitle">{title}</h3>
      {items.length === 0 ? (
        <p className="cm-small cm-muted">{t(empty)}</p>
      ) : (
        <ul className="cm-ai-qual-list">
          {items.map((item, index) => (
            <ProofFinding key={index} finding={item} question={questions ? (item as AiQuestionFinding).question : undefined} />
          ))}
        </ul>
      )}
    </div>
  );
}

function SynthesisBlock({ synthesis }: { synthesis: AiSynthesis }) {
  return (
    <div className="cm-stack" style={{ gap: 10 }}>
      <h3 className="cm-ai-subtitle">Synthèse rédigée par l’IA</h3>
      <div className="cm-ai-item">
        <span className="cm-ai-item__label">Vue d’ensemble</span>
        <Statement citation={synthesis.overview} />
      </div>
      <div className="cm-ai-grid">
        <div className="cm-ai-item">
          <span className="cm-ai-item__label">Points forts</span>
          <ul className="cm-ai-qual-list">
            {synthesis.strengths.map((s, i) => (
              <li key={i}>
                <Statement citation={s} />
              </li>
            ))}
          </ul>
        </div>
        <div className="cm-ai-item">
          <span className="cm-ai-item__label">Points faibles</span>
          <ul className="cm-ai-qual-list">
            {synthesis.weaknesses.map((s, i) => (
              <li key={i}>
                <Statement citation={s} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="cm-ai-item">
        <span className="cm-ai-item__label">Ce qui coûte des points</span>
        <ol className="cm-ai-summary">
          {synthesis.costliest.map((s, i) => (
            <li key={i}>
              <Statement citation={s} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

async function AngleBlock({ analysis }: { analysis: AiAnalysis & { status: 'ok' } }) {
  const t = await getT();
  const angles = analysis.angles ?? [];
  if (angles.length === 0) return null;
  return (
    <div className="cm-stack" style={{ gap: 10 }}>
      <h3 className="cm-ai-subtitle">Lecture multi-angles du site</h3>
      <p className="cm-small cm-muted">
        {t("Chaque constat cite la page et la citation exacte qui le justifie. Sans citation vérifiable, le constat est marqué « non mesuré » et ne compte aucun point.")}
      </p>
      <ul className="cm-ai-qual-list">
        {angles.map((item, index) => {
          const hasProof = Boolean(item.sourceUrl && item.quote);
          return (
            <li key={index} className="cm-ai-item cm-ai-proof">
              <span className="cm-ai-item__label">{t(ANGLE_LABELS[item.angle] ?? ANGLE_LABELS.grid_gaps)}</span>
              <p className="cm-ai-text">{t(item.text)}</p>
              {hasProof ? <Quote finding={item} t={t} /> : <NotMeasured />}
              <CitationRefs refs={item.refs} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

async function ExtraProofsBlock({ analysis }: { analysis: AiAnalysis & { status: 'ok' } }) {
  const t = await getT();
  const proofs = analysis.extraProofs ?? [];
  if (proofs.length === 0) return null;
  return (
    <div className="cm-stack" style={{ gap: 10 }}>
      <h3 className="cm-ai-subtitle">Preuves supplémentaires vérifiées</h3>
      <p className="cm-small cm-muted">
        {t("Relevées par l’IA uniquement parce qu’elles sont citées mot pour mot sur une page. Elles n’ajoutent aucun point au score : le score reste celui de la grille.")}
      </p>
      <ul className="cm-ai-qual-list">
        {proofs.map((item, index) => (
          <li key={index} className="cm-ai-item cm-ai-proof">
            <span className="cm-ai-item__label">{t(EXTRA_KIND_LABELS[item.kind] ?? EXTRA_KIND_LABELS.other)}</span>
            <p className="cm-ai-text">{t(item.text)}</p>
            <Quote finding={item} t={t} />
            <CitationRefs refs={[...(item.refs ?? []), ...(item.criterionId ? [item.criterionId] : [])]} />
          </li>
        ))}
      </ul>
    </div>
  );
}

async function PageReadingsBlock({ readings }: { readings: AiPageReading[] }) {
  const t = await getT();
  if (readings.length === 0) return null;
  return (
    <div className="cm-stack" style={{ gap: 10 }}>
      <h3 className="cm-ai-subtitle">Lecture détaillée par page</h3>
      <p className="cm-small cm-muted">
        {t("Pages clés lues séparément par l’IA (accueil, tarifs, à propos, clients). Chaque constat est cité mot pour mot.")}
      </p>
      {readings.map((reading) => (
        <details key={reading.url} className="cm-ai-page-reading">
          <summary>
            <strong>{t(reading.title || reading.url)}</strong> · <code>{reading.url}</code>
          </summary>
          <ul className="cm-ai-qual-list">
            {reading.findings.map((f, i) => (
              <li key={i} className="cm-ai-item cm-ai-proof">
                <span className="cm-ai-item__label">
                  {t(ANGLE_LABELS[f.angle] ?? ANGLE_LABELS.grid_gaps)}
                </span>
                <p className="cm-ai-text">{t(f.text)}</p>
                <blockquote className="cm-ai-quote">
                  <span>« {f.quote} »</span>
                  <span className="cm-ai-quote__source">
                    <a href={reading.url} target="_blank" rel="noopener noreferrer">
                      {reading.url}
                    </a>
                  </span>
                </blockquote>
                <CitationRefs refs={f.refs} />
              </li>
            ))}
          </ul>
          {reading.missing.length > 0 ? (
            <p className="cm-small cm-muted">
              <strong>{t("Absent de cette page :")}</strong> {reading.missing.map((m) => t(m)).join(' ; ')}
            </p>
          ) : null}
        </details>
      ))}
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
export async function AiAnalysisPanel({
  analysis,
  hideDiagnostics = false,
  showActionPlan = true,
}: {
  analysis?: AiAnalysis;
  hideDiagnostics?: boolean;
  /** Le plan d'action personnalisé reste réservé au rapport privé / aux offres payantes. */
  showActionPlan?: boolean;
}) {
  const t = await getT();
  if (!analysis || analysis.status !== 'ok') {
    const reason =
      analysis && analysis.status === 'rules_only'
        ? hideDiagnostics
          ? t("Analyse IA indisponible ou incomplète : le rapport repose sur les règles seules. Aucun chiffre n’est inventé.")
          : analysis.reason
        : t("Aucune analyse IA n’est enregistrée pour cet audit.");
    return (
      <section className="cm-ai-rules" data-testid="analysis-mode" data-analysis-mode="regles" aria-label={t("Mode d’analyse du rapport")}>
        <div className="cm-ai-head">
          <span className="cm-ai-badge cm-ai-badge--rules">{t("Analyse par règles")}</span>
          <span className="cm-small cm-muted">{t("Rapport calculé avec le moteur de règles seul, sans analyse IA.")}</span>
        </div>
        <p className="cm-small cm-muted">
          {reason} {t("Le score, les constats et les preuves restent ceux du moteur de règles.")}{' '}</p>
        {!hideDiagnostics && (analysis?.attemptNotes?.length ?? 0) > 0 ? (
          <details className="cm-small" data-testid="ai-diagnostics">
            <summary>{t("Diagnostic interne (fournisseurs, échecs)")}</summary>
            <ul className="cm-web-queries">
              {(analysis?.attemptNotes ?? []).map((note, index) => (
                <li key={index}>
                  <code>{note}</code>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>
    );
  }

  return (
    <section className="cm-ai-panel" data-testid="analysis-mode" data-analysis-mode="ia" aria-labelledby="analyse-ia-titre">
      <div className="cm-ai-head">
        <span className="cm-ai-badge cm-ai-badge--ia">{t("Analyse IA")}</span>
        <span className="cm-small cm-muted">
          {analysis.providerLabel} {t("· modèle")}{' '}<code>{analysis.model}</code> · {formatDuration(analysis.durationMs, t)}
        </span>
      </div>
      {!hideDiagnostics && (analysis.attemptNotes?.length ?? 0) > 0 ? (
        <details className="cm-small" data-testid="ai-diagnostics">
          <summary>{t("Diagnostic interne (fournisseurs, échecs)")}</summary>
          <ul className="cm-web-queries">
            {(analysis.attemptNotes ?? []).map((note, index) => (
              <li key={index}>
                <code>{note}</code>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <div className="cm-stack" style={{ gap: 6 }}>
        <h2 id="analyse-ia-titre" className="cm-h3">
          {t("Lecture qualitative et plan personnalisé")}{' '}</h2>
        <p className="cm-small cm-muted">
          {t("Le score vient des algorithmes, à partir de faits vérifiés. L’IA lit, comprend et écrit : elle ne note pas et ne modifie jamais le score. Chaque constat cite sa page et sa citation exacte ; sinon il est marqué « non mesuré ».")}{' '}</p>
      </div>

      {analysis.synthesis ? <SynthesisBlock synthesis={analysis.synthesis} /> : null}

      <AngleBlock analysis={analysis} />

      <ExtraProofsBlock analysis={analysis} />

      {analysis.qualitative ? (
        <div className="cm-stack cm-ai-qualitative" style={{ gap: 12 }}>
          <h3 className="cm-ai-subtitle">{t("Ce qui décide l’achat : lecture qualitative sourcée")}</h3>
          <div className="cm-ai-grid">
            <div className="cm-ai-item">
              <span className="cm-ai-item__label">{t("Ce que l’acheteur croit en lisant l’accueil")}</span>
              <p className="cm-ai-text">{t(analysis.qualitative.belief.text)}</p>
              {analysis.qualitative.belief.sourceUrl && analysis.qualitative.belief.quote ? (
                <blockquote className="cm-ai-quote">
                  <span>« {analysis.qualitative.belief.quote} »</span>
                  <span className="cm-ai-quote__source">
                    <a href={analysis.qualitative.belief.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {analysis.qualitative.belief.sourceUrl}
                    </a>
                  </span>
                </blockquote>
              ) : null}
              <CitationRefs refs={analysis.qualitative.belief.refs} />
            </div>
          </div>
          <QualitativeList
            title={t("Ce qui contredit cette croyance ailleurs sur le site")}
            items={analysis.qualitative.contradictions}
            empty="Aucune contradiction prouvée par une citation exacte dans les pages analysées."
          />
          <QualitativeList
            title={t("Questions d’acheteur sans réponse sur le site")}
            items={analysis.qualitative.unansweredQuestions}
            empty="Aucune question sans réponse documentée."
            questions
          />
          <QualitativeList
            title={t("Incohérences entre pages")}
            items={analysis.qualitative.inconsistencies}
            empty="Aucune incohérence de prix, de promesse, de date ou d’engagement constatée entre les pages analysées."
          />
          <QualitativeList
            title={t("Promesses non prouvées")}
            items={analysis.qualitative.unprovenPromises}
            empty="Aucune promesse chiffrée ou superlatif non prouvé relevé dans les pages analysées."
          />
          <QualitativeList
            title={t("Ce qui manque pour décider d’acheter, classé par impact")}
            items={analysis.qualitative.decisionGaps}
            empty="Aucun manque bloquant documenté."
          />
        </div>
      ) : null}

      {analysis.pageReadings && analysis.pageReadings.length > 0 ? <PageReadingsBlock readings={analysis.pageReadings} /> : null}

      <div className="cm-stack" style={{ gap: 10 }}>
        <h3 className="cm-ai-subtitle">{t("Lecture de la page d’accueil")}</h3>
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
        <h3 className="cm-ai-subtitle">{t("Résumé du rapport en trois phrases")}</h3>
        <ol className="cm-ai-summary">
          {analysis.summary.map((sentence, index) => (
            <li key={index} className="cm-ai-item">
              <Statement citation={sentence} />
            </li>
          ))}
        </ol>
      </div>

      {showActionPlan ? (
      <div className="cm-stack" style={{ gap: 10 }}>
        <h3 className="cm-ai-subtitle">{t("Plan d’action personnalisé, du plus rentable au moins rentable")}</h3>
        {analysis.actionPlan.length === 0 ? (
          <p className="cm-small cm-muted">{t("Aucun critère perdu : il n’y a pas d’action à prioriser.")}</p>
        ) : (
          <ol className="cm-ai-plan">
            {analysis.actionPlan.map((item) => (
              <li key={item.criterionId} className="cm-ai-item">
                <div className="cm-ai-plan__head">
                  <a href={`#${item.criterionId}`} className="cm-ai-plan__title">
                    {t(item.label)}
                  </a>
                  <span className="cm-ai-gain cm-tnum">+{item.gain} pt{item.gain > 1 ? 's' : ''}</span>
                </div>
                <p className="cm-ai-text">{item.action}</p>
                <CitationRefs refs={item.refs} />
                {item.source === 'regles' ? (
                  <span className="cm-ai-source">{t("Piste issue des règles du critère (non reformulée par l’IA).")}</span>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </div>
      ) : null}
    </section>
  );
}
