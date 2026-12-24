import { getI18n, getT } from '@/i18n/server';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import type { AdvicePlan as AdvicePlanData } from '@/lib/clairmark/advice';
import { formatAuditDate } from '@/lib/clairmark/scoring';
import { EvidenceList } from './EvidenceList';

export interface AdvicePlanProps {
  plan: AdvicePlanData;
  /** Vrai uniquement pour un membre connecté de l'organisation propriétaire, en Pro ou Agence. */
  unlocked: boolean;
  variant: 'public' | 'app';
}

async function LockedAdvice({ variant }: { variant: 'public' | 'app' }) {
  const t = await getT();
  return (
    <div className="cm-advice cm-advice--locked" data-testid="advice-plan" data-state="locked">
      <div className="cm-advice__preview" aria-hidden="true">
        {[0, 1, 2].map((block) => (
          <div key={block} className="cm-advice__ghost">
            <div className="cm-advice__ghosthead">
              <span className="cm-advice__ghostline cm-advice__ghostline--title" />
              <span className="cm-advice__ghostline cm-advice__ghostline--gain" />
            </div>
            <span className="cm-advice__ghostline" />
            <span className="cm-advice__ghostline cm-advice__ghostline--wide" />
            <span className="cm-advice__ghostline cm-advice__ghostline--fix" />
          </div>
        ))}
      </div>
      <div className="cm-advice__gate" role="note">
        <span className="cm-advice__gatebadge">{t("Offre Pro et Agence")}</span>
        <p className="cm-advice__gatetitle">{t("Conseils personnalisés réservés aux offres Pro et Agence")}</p>
        <p className="cm-advice__gatetext">
          {t("Pour chaque pilier, le plan détaille la preuve constatée sur ce site, le correctif concret à faire et les points gagnables lus dans la grille en vigueur. Le score et les constats du rapport restent gratuits et complets.")}{' '}</p>
        <div className="cm-advice__gateactions">
          <Link href="/tarifs" className="cm-btn cm-btn--primary" data-testid="advice-upgrade">
            {t("Passer à l’offre Pro")}{' '}</Link>
          {variant === 'public' ? (
            <Link href="/connexion" className="cm-btn cm-btn--ghost">
              {t("Déjà abonné ? Se connecter")}{' '}</Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

async function UnlockedAdvice({ plan }: { plan: AdvicePlanData }) {
  const { locale: _locale, t } = await getI18n();
  return (
    <div className="cm-advice" data-testid="advice-plan" data-state="unlocked">
      <p className="cm-advice__meta">
        {t("Conseils générés le")}{' '}<strong className="cm-tnum">{formatAuditDate(plan.generatedAt)}</strong> {t("à partir de l’audit du")}{' '}
        <strong className="cm-tnum">{formatAuditDate(plan.auditedAt)}</strong> ({plan.score}/100).{' '}
        {plan.source === 'ia' && plan.providerLabel
          ? t('Formulations IA validées par Clairmark ({provider}), complétées par les règles des critères.', { provider: plan.providerLabel })
          : t("Formulations issues des règles des critères, sans IA.")}{' '}
        {t("Gain total encore gagnable :")}{' '}<strong className="cm-tnum">+{plan.totalGain} points</strong> {t("sur 100.")}{' '}</p>
      {plan.pillars.length === 0 ? (
        <p className="cm-advice__empty">
          {t("Tous les critères évaluables sont conformes sur cet audit : aucun conseil à donner pour l’instant. Datez vos preuves et relancez un audit plus tard.")}{' '}</p>
      ) : (
        <div className="cm-advice__pillars">
          {plan.pillars.map((pillar) => (
            <section key={pillar.pillarId} className="cm-advice__pillar" aria-labelledby={`advice-pilier-${pillar.pillarId}`}>
              <div className="cm-advice__pillarhead">
                <h3 id={`advice-pilier-${pillar.pillarId}`} className="cm-advice__pillartitle">
                  {t(pillar.label)}
                </h3>
                <span className="cm-advice__pillargain cm-tnum">
                  +{pillar.gain} pt{pillar.gain > 1 ? 's' : ''} {t("à gagner ·")}{' '}{pillar.earned}/{pillar.max}
                </span>
              </div>
              <ol className="cm-advice__list">
                {pillar.items.map((item) => (
                  <li key={item.criterionId} className="cm-advice__item">
                    <div className="cm-advice__itemhead">
                      <span className="cm-advice__rank cm-tnum" aria-label={t('Priorité {rank}', { rank: item.priority })}>
                        {item.priority}
                      </span>
                      <h4 className="cm-advice__itemtitle">{t(item.label)}</h4>
                      <span className="cm-advice__gain cm-tnum">
                        +{item.gain} pt{item.gain > 1 ? 's' : ''}
                      </span>
                    </div>
                    <p className="cm-advice__facts">
                      {t("Priorité")}{' '}{item.priority} · {t('effort')} {t(item.effortLabel)} · note actuelle {item.earned}/{item.max}
                    </p>
                    <div className="cm-advice__block">
                      <span className="cm-rp-label">{t("Preuve constatée sur ce site")}</span>
                      <p className="cm-advice__note">{t(item.note)}</p>
                      <EvidenceList items={item.evidence} />
                    </div>
                    <div className="cm-fix">
                      <span className="cm-fix__label">{t("Correctif concret")}</span>
                      <span>{t(item.fix)}</span>
                      {item.fixSource === 'regles' ? (
                        <span className="cm-advice__fixsource">
                          {t("Piste issue des règles du critère (non reformulée par l’IA).")}{' '}</span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Plan d'action personnalisé par pilier, priorisé par points gagnables.
 * Version floutée pour les visiteurs et comptes gratuits : le HTML ne contient
 * aucun conseil réel (ni constat, ni correctif, ni preuve), seulement un aperçu
 * décoratif et un bouton vers l'offre Pro.
 */
export function AdvicePlan({ plan, unlocked, variant }: AdvicePlanProps) {
  return unlocked ? <UnlockedAdvice plan={plan} /> : <LockedAdvice variant={variant} />;
}
