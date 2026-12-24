import { getI18n, getT } from '@/i18n/server';
import { localizeCriterion } from '@/i18n/grid';
import type { CriterionState, EvidenceDraft, GridCriterion } from '@/lib/clairmark/domain';
import { EvidenceList } from './EvidenceList';

const STATE_LABEL: Record<CriterionState, string> = {
  conforme: 'Conforme',
  partiel: 'Partiel',
  absent: 'Absent',
  non_verifiable: 'Non vérifiable',
};

const STATE_SYMBOL: Record<CriterionState, string> = {
  conforme: '✓',
  partiel: '◐',
  absent: '○',
  non_verifiable: '?',
};

export interface CriterionView {
  state: CriterionState;
  earned: number;
  max: number;
  note: string;
  evidence: EvidenceDraft[];
  fixExample: string;
  /** Faux pour un compte gratuit : la correction n'est pas affichée. */
  showFix?: boolean;
}

export async function StateChip({ state }: { state: CriterionState }) {
  const t = await getT();
  return (
    <span className={`cm-state cm-state--${state}`}>
      <span aria-hidden="true">{STATE_SYMBOL[state]}</span>
      {t(STATE_LABEL[state])}
    </span>
  );
}

/**
 * Un constat : état et points, constat en une phrase, preuve citée (extrait, source, capture)
 * puis correction concrète. La classe `cm-criterion` garde l'ancre #id utilisée par l'analyse IA.
 */
export async function CriterionRow({ criterion, result }: { criterion: GridCriterion; result: CriterionView }) {
  const { locale, t } = await getI18n();
  const localized = localizeCriterion(locale, criterion);
  const fix = result.showFix === false ? '' : t(result.fixExample || localized.fixExample);
  const hasEvidence = result.evidence.length > 0;
  return (
    <article className="cm-criterion cm-rp-finding" id={criterion.id}>
      <div className="cm-rp-finding__head">
        <h3 className="cm-rp-finding__title">
          <span>{t(localized.label)}</span>
          <StateChip state={result.state} />
        </h3>
        <span className="cm-rp-finding__pts">
          {result.earned}/{result.max}
          <small> {t('pts')}</small>
        </span>
      </div>
      <p className="cm-rp-finding__note">{t(result.note)}</p>
      <p className="cm-rp-finding__desc">{t(localized.description)}</p>
      {hasEvidence ? (
        <div>
          <span className="cm-rp-label">{t("Preuve citée")}</span>
          <EvidenceList items={result.evidence} />
        </div>
      ) : (
        <div>
          <span className="cm-rp-label">{t("Preuve citée")}</span>
          <p className="cm-rp-finding__desc">{t("Aucune preuve relevée pour ce critère sur les pages lues.")}</p>
        </div>
      )}
      {fix ? (
        <div className="cm-fix">
          <span className="cm-fix__label">{t('Correction')}</span>
          <span>{fix}</span>
        </div>
      ) : null}
    </article>
  );
}
