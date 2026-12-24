'use client';


import { useT } from '@/i18n/client';
import { useState } from 'react';
import { DEMO_SITE, SIMULATOR_DEMO } from '@/lib/clairmark/landing-demo';
import { bandForScore } from '@/lib/clairmark/scoring';
import { track } from '@/lib/clairmark/track';
import { focusHeroUrl } from './focus-url';

/**
 * Simulateur : cinq corrections réelles de la grille v3 à activer. Le score et
 * son libellé se mettent à jour en direct ; les points viennent de
 * CRITERIA_BY_ID (grille v3), pas d'un barème inventé.
 */
export function Simulator() {
  const t = useT();
  const [enabled, setEnabled] = useState<ReadonlySet<string>>(new Set());
  const gains = SIMULATOR_DEMO.fixes.reduce((total, fix) => (enabled.has(fix.criterionId) ? total + fix.points : total), 0);
  const score = SIMULATOR_DEMO.baseScore + gains;
  const band = bandForScore(score);

  function toggle(criterionId: string) {
    setEnabled((previous) => {
      const next = new Set(previous);
      if (next.has(criterionId)) next.delete(criterionId);
      else next.add(criterionId);
      return next;
    });
    track('simulateur_utilise', { critere: criterionId, actif: !enabled.has(criterionId) });
  }

  return (
    <div className="lp-sim">
      <div className="lp-sim__panel">
        <span className="lp-sim__eyebrow">
          {t("Simulateur ·")}{' '}<span className="cm-tnum">{DEMO_SITE.domain}</span> · {t("site fictif")}
        </span>
        <div className="lp-sim__score" data-band={band.tone} aria-hidden="true">
          <span className="lp-sim__num cm-tnum">{score}</span>
          <small>/100</small>
          <span className={`lp-sim__band lp-sim__band--${band.tone}`}>{t(band.label)}</span>
        </div>
        <p className="cm-visually-hidden" role="status" aria-live="polite">
          {t("Score simulé :")}{' '}{score} {t("sur 100,")} {t(band.label)}.
        </p>
        <div className="lp-sim__bar" aria-hidden="true">
          <span style={{ width: `${score}%` }} />
        </div>
        <p className="lp-sim__delta">
          {enabled.size === 0
            ? t('Score de départ : {score}/100. Activez une correction.', { score: SIMULATOR_DEMO.baseScore })
            : t('+{gains} points avec {count} correction(s) sur {total}.', { gains, count: enabled.size, total: SIMULATOR_DEMO.fixes.length })}
        </p>
        <a
          href="#audit"
          className="lp-btn lp-btn--primary lp-sim__cta"
          onClick={(event) => {
            event.preventDefault();
            track('clic_principal', { emplacement: 'simulateur' });
            focusHeroUrl();
          }}
        >
          {t("Voir mon vrai score")}{' '}<span className="lp-btn__arrow" aria-hidden="true">
            {t("→")}
          </span>
        </a>
        <p className="lp-sim__note">
          {t("Les points de chaque correction sont ceux de la grille v3. Sur votre site, le vrai rapport montre les preuves observées, pas celles de cette démo.")}{' '}</p>
      </div>

      <ul className="lp-sim__list" aria-label={t("Corrections à activer")}>
        {SIMULATOR_DEMO.fixes.map((fix) => {
          const on = enabled.has(fix.criterionId);
          return (
            <li key={fix.criterionId}>
              <button
                type="button"
                className="lp-sim__fix"
                aria-pressed={on}
                onClick={() => toggle(fix.criterionId)}
              >
                <span className="lp-sim__box" aria-hidden="true">
                  {on ? (
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" focusable="false">
                      <path d="M2.4 6.2 4.9 8.7 9.6 3.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </span>
                <span className="lp-sim__fixtext">
                  <strong>{t(fix.label)}</strong>
                  <small>{t(fix.action)}</small>
                </span>
                <span className="lp-sim__gain cm-tnum">+{fix.points} {t("pts")}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
