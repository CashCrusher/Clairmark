'use client';


import { useT } from '@/i18n/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_SITE, HERO_DEMO } from '@/lib/clairmark/landing-demo';
import { bandForScore } from '@/lib/clairmark/scoring';
import { track } from '@/lib/clairmark/track';
import { prefersReducedMotion } from './focus-url';

/* Chronologie (ms) : analyse 1,6 s, critères cochés un à un, score qui monte en 900 ms, priorités une à une. */
const ANALYZE_MS = 1600;
const PILLAR_STEP = 110;
const SCORE_START = 1600;
const SCORE_MS = 900;
const PRIO_START = 2650;
const PRIO_STEP = 120;
const TOTAL_MS = PRIO_START + HERO_DEMO.priorities.length * PRIO_STEP + 200;

const BAND = bandForScore(HERO_DEMO.score);

function easeOutCubic(progress: number): number {
  return 1 - Math.pow(1 - progress, 3);
}

function LockIcon() {
  return (
    <svg width="11" height="12" viewBox="0 0 11 12" fill="none" focusable="false" aria-hidden="true">
      <rect x="1.5" y="5.2" width="8" height="6" rx="1.6" stroke="currentColor" strokeWidth="1.3" />
      <path d="M3.4 5V3.8a2.1 2.1 0 0 1 4.2 0V5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" focusable="false" aria-hidden="true">
      <path d="M2.4 6.2 4.9 8.7 9.6 3.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ReplayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" focusable="false" aria-hidden="true">
      <path
        d="M2.8 8a5.2 5.2 0 1 0 1.6-3.7M2.6 2.4v2.9h2.9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Grande démo du rapport dans le héros. Elle ressemble à la vraie application :
 * adresse, score, sept piliers, trois priorités avec leurs points. Le site
 * (fluxline.fr) est fictif et la mention « Démonstration, site fictif » reste
 * visible. L'animation respecte prefers-reduced-motion.
 */
export function HeroDemo() {
  const t = useT();
  const [elapsed, setElapsed] = useState(TOTAL_MS);
  const frame = useRef<number | null>(null);
  const startedAt = useRef(0);

  const run = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    track('demo_rejouee');
    if (prefersReducedMotion()) {
      setElapsed(TOTAL_MS);
      return;
    }
    setElapsed(0);
    startedAt.current = performance.now();
    const loop = (time: number) => {
      const value = time - startedAt.current;
      if (value >= TOTAL_MS) {
        setElapsed(TOTAL_MS);
        frame.current = null;
        return;
      }
      setElapsed(value);
      frame.current = requestAnimationFrame(loop);
    };
    frame.current = requestAnimationFrame(loop);
  }, []);

  useEffect(() => {
    run();
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [run]);

  const analyzing = elapsed < ANALYZE_MS;
  const scoreProgress = elapsed <= SCORE_START ? 0 : Math.min(1, (elapsed - SCORE_START) / SCORE_MS);
  const eased = easeOutCubic(scoreProgress);
  const displayScore = Math.round(eased * HERO_DEMO.score);
  const scanPct = Math.min(100, (elapsed / ANALYZE_MS) * 100);
  const shownPriorities = HERO_DEMO.priorities.filter((_, index) => elapsed >= PRIO_START + index * PRIO_STEP).length;

  return (
    <div
      className="lp-demo"
      data-stage={analyzing ? 'analyzing' : elapsed < TOTAL_MS ? 'revealing' : 'done'}
      role="group"
      aria-label={t('Démonstration du rapport Clairmark pour le site fictif {domain} : {score} sur 100, {band}.', { domain: DEMO_SITE.domain, score: HERO_DEMO.score, band: t(BAND.label) })}
    >
      <div className="lp-demo__chrome">
        <span className="lp-demo__dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span className="lp-demo__url">
          <LockIcon />
          {DEMO_SITE.domain}
        </span>
        <span className="lp-demo__tag">{t("Démonstration, site fictif")}</span>
      </div>

      <div className="lp-demo__body">
        <div className="lp-demo__head">
          <div className="lp-demo__id">
            <span className="lp-demo__eyebrow">
              {t("Rapport Clairmark ·")}{' '}<span className="cm-tnum">{DEMO_SITE.dateFr}</span>
            </span>
            <strong className="lp-demo__domain">{DEMO_SITE.domain}</strong>
          </div>
          <div className="lp-demo__score" aria-hidden="true">
            <span className="lp-demo__num cm-tnum">{displayScore}</span>
            <small>/100</small>
          </div>
        </div>

        <div className="lp-demo__statusrow">
          <span className={`lp-demo__band lp-demo__band--${BAND.tone}`}>{analyzing ? t('Analyse…') : t(BAND.label)}</span>
          <span className="lp-demo__status">
            {analyzing ? t('Lecture de {domain}…', { domain: DEMO_SITE.domain }) : t("Grille v4 · 23 critères · 7 piliers")}
          </span>
        </div>

        {analyzing ? (
          <div className="lp-demo__scan" aria-hidden="true">
            <span style={{ width: `${scanPct}%` }} />
          </div>
        ) : null}

        <ul className="lp-demo__pillars" aria-label={t("Points par pilier")}>
          {HERO_DEMO.pillars.map((pillar, index) => {
            const on = elapsed >= ANALYZE_MS + index * PILLAR_STEP;
            const ratio = pillar.max > 0 ? pillar.earned / pillar.max : 0;
            return (
              <li key={pillar.id} data-on={on ? 'true' : 'false'}>
                <span className="lp-demo__check" aria-hidden="true">
                  <CheckIcon />
                </span>
                <span className="lp-demo__plabel">{t(pillar.label)}</span>
                <span className="lp-demo__ptrack" aria-hidden="true">
                  <span style={{ width: `${Math.round(ratio * eased * 100)}%` }} />
                </span>
                <span className="lp-demo__pval cm-tnum">
                  {pillar.earned}/{pillar.max}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="lp-demo__prio">
          <span className="lp-demo__priolabel">{t("Trois priorités")}</span>
          <ul>
            {HERO_DEMO.priorities.map((priority, index) => (
              <li key={priority.criterionId} data-on={index < shownPriorities ? 'true' : 'false'}>
                <span className="lp-demo__prank cm-tnum" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="lp-demo__plabel2">{t(priority.label)}</span>
                <strong className="lp-demo__pgain cm-tnum">+{priority.gain} {t("pts")}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="lp-demo__foot">
        <span className="lp-demo__note">{t("Chiffres d’illustration construits avec la grille v4 réelle.")}</span>
        <button type="button" className="lp-demo__replay" onClick={run}>
          <ReplayIcon />
          {t("Rejouer")}
        </button>
      </div>
    </div>
  );
}
