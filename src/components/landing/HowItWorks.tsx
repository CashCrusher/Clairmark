'use client';


import { useT } from '@/i18n/client';
import { useEffect, useRef, useState } from 'react';
import { DEMO_SITE, HERO_DEMO } from '@/lib/clairmark/landing-demo';
import { bandForScore } from '@/lib/clairmark/scoring';

const STEPS = [
  {
    title: 'Collez l’adresse de votre site',
    body: 'Aucun compte, aucune installation. Clairmark lit les pages publiques de votre site comme le ferait un visiteur curieux.',
  },
  {
    title: 'Lisez le rapport',
    body: 'Un score sur 100, sept piliers, 23 critères et, pour chaque constat, la preuve citée et la correction à faire. Les trois freins les plus rentables passent en premier.',
  },
  {
    title: 'Corrigez, puis relancez',
    body: 'Suivez vos progrès pilier par pilier, puis affichez un badge daté qui renvoie vers le rapport public.',
  },
] as const;

const START_BAND = bandForScore(HERO_DEMO.score);
const FIXES = HERO_DEMO.priorities.slice(0, 2);
const FIXED_SCORE = HERO_DEMO.score + FIXES.reduce((total, fix) => total + fix.gain, 0);
const FIXED_BAND = bandForScore(FIXED_SCORE);

function Visual({ index }: { index: number }) {
  const t = useT();
  if (index === 0) {
    return (
      <div className="lp-howvis">
        <span className="lp-howvis__label">{t("L’adresse de votre site")}</span>
        <div className="lp-howvis__urlrow">
          <span className="lp-howvis__input">
            {DEMO_SITE.domain}
            <span className="lp-urlform__ok" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" focusable="false">
                <path d="M3.2 8.4 6.5 11.6 12.8 4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </span>
          <span className="lp-howvis__btn">
            {t("Obtenir mon score gratuit")}{' '}<span aria-hidden="true">→</span>
          </span>
        </div>
        <span className="lp-howvis__hint">{t("Rapport complet gratuit. Sans compte ni carte bancaire.")}</span>
        <span className="lp-howvis__tag">{t("Démonstration, site fictif")}</span>
      </div>
    );
  }

  if (index === 1) {
    return (
      <div className="lp-howvis">
        <div className="lp-howvis__head">
          <span className="lp-howvis__domain">{DEMO_SITE.domain}</span>
          <span className="lp-howvis__score cm-tnum">
            {HERO_DEMO.score}
            <small>/100</small>
          </span>
        </div>
        <span className={`lp-howvis__band lp-demo__band--${START_BAND.tone}`}>{t(START_BAND.label)}</span>
        <ul className="lp-howvis__pillars">
          {HERO_DEMO.pillars.map((pillar) => (
            <li key={pillar.id}>
              <span>{t(pillar.label)}</span>
              <span className="lp-demo__ptrack" aria-hidden="true">
                <span style={{ width: `${Math.round((pillar.earned / pillar.max) * 100)}%` }} />
              </span>
              <span className="cm-tnum">
                {pillar.earned}/{pillar.max}
              </span>
            </li>
          ))}
        </ul>
        <span className="lp-howvis__tag">{t("Démonstration, site fictif")}</span>
      </div>
    );
  }

  return (
    <div className="lp-howvis">
      <span className="lp-howvis__label">{t("Après correction et nouvel audit")}</span>
      <ul className="lp-howvis__fixes">
        {FIXES.map((fix) => (
          <li key={fix.criterionId}>
            <span className="lp-howvis__check" aria-hidden="true">
              <svg width="10" height="10" viewBox="0 0 12 12" fill="none" focusable="false">
                <path d="M2.4 6.2 4.9 8.7 9.6 3.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>{t(fix.label)}</span>
            <strong className="cm-tnum">+{fix.gain} {t("pts")}</strong>
          </li>
        ))}
      </ul>
      <div className="lp-howvis__delta" aria-hidden="true">
        <span className="lp-howvis__old cm-tnum">{HERO_DEMO.score}</span>
        <span className="lp-howvis__arrow" aria-hidden="true">
          {t("→")}
        </span>
        <span className="lp-howvis__new cm-tnum">{FIXED_SCORE}</span>
        <small>/100</small>
        <span className={`lp-demo__band lp-demo__band--${FIXED_BAND.tone}`}>{t(FIXED_BAND.label)}</span>
      </div>
      <span className="lp-howvis__tag">{t("Démonstration, site fictif")}</span>
    </div>
  );
}

/**
 * Trois étapes. Sur ordinateur, le texte défile à gauche et le visuel reste
 * collant à droite en changeant selon l'étape lue. Sur mobile, chaque étape
 * garde son visuel juste en dessous.
 */
export function HowItWorks() {
  const t = useT();
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement | null>(null);

  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const steps = Array.from(root.querySelectorAll<HTMLElement>('.lp-how__step'));
    if (!steps.length) return;
    let frame: number | null = null;
    // L'étape active est celle dont le centre est le plus proche de la ligne
    // de lecture (environ 42 % de la hauteur de l'écran).
    const update = () => {
      frame = null;
      const focus = window.innerHeight * 0.42;
      let best = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      steps.forEach((step, index) => {
        const rect = step.getBoundingClientRect();
        const distance = Math.abs(rect.top + rect.height / 2 - focus);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      });
      setActive(best);
    };
    const onScroll = () => {
      if (frame === null) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="lp-how">
      <ol className="lp-how__steps" ref={list}>
        {STEPS.map((step, index) => (
          <li key={step.title} className={`lp-how__step${active === index ? ' is-active' : ''}`} data-step={index}>
            <span className="lp-how__num cm-tnum" aria-hidden="true">
              0{index + 1}
            </span>
            <h3 className="lp-how__title">{t(step.title)}</h3>
            <p className="lp-how__body">{t(step.body)}</p>
            <div className="lp-how__inline">
              <Visual index={index} />
            </div>
          </li>
        ))}
      </ol>
      <div className="lp-how__sticky" aria-hidden="true">
        <Visual key={active} index={active} />
      </div>
    </div>
  );
}
