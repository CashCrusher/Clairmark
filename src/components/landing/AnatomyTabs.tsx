'use client';


import { useT } from '@/i18n/client';
import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ANATOMY_CRITERION, DEMO_SITE, HERO_DEMO } from '@/lib/clairmark/landing-demo';
import { effortLabel } from '@/lib/clairmark/scoring';
import { track } from '@/lib/clairmark/track';

const TABS = [
  { id: 'constat', label: 'Constat' },
  { id: 'preuve', label: 'Preuve citée' },
  { id: 'correction', label: 'Correction' },
  { id: 'gain', label: 'Gain en points' },
] as const;

/**
 * Anatomie du rapport : onglets Constat, Preuve citée, Correction, Gain en
 * points autour d'un critère réel de la grille v4 (Témoignages nominatifs,
 * 6 points). Navigation clavier : flèches, Début, Fin.
 */
export function AnatomyTabs() {
  const t = useT();
  const [active, setActive] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const criterion = ANATOMY_CRITERION;
  const nextScore = HERO_DEMO.score + criterion.points;

  function select(index: number) {
    const next = (index + TABS.length) % TABS.length;
    setActive(next);
    tabRefs.current[next]?.focus();
    track('onglet_anatomie', { onglet: TABS[next].id });
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      select(index + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      select(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      select(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      select(TABS.length - 1);
    }
  }

  return (
    <div className="lp-tabs">
      <div className="lp-tabs__list" role="tablist" aria-label={t("Anatomie d’un constat du rapport")}>
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`lp-tab-${tab.id}`}
            aria-selected={active === index}
            aria-controls={`lp-panel-${tab.id}`}
            tabIndex={active === index ? 0 : -1}
            className="lp-tabs__tab"
            onClick={() => {
              setActive(index);
              track('onglet_anatomie', { onglet: tab.id });
            }}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      <div className="lp-tabs__panels">
        <div
          role="tabpanel"
          id="lp-panel-constat"
          aria-labelledby="lp-tab-constat"
          hidden={active !== 0}
          tabIndex={0}
          className="lp-tabs__panel"
        >
          <div className="lp-tabs__state">
            <span className="lp-tabs__pill lp-tabs__pill--critical">0/{criterion.points}</span>
            <span className="lp-tabs__crit">{t("Critère «")}{' '}{t(criterion.label)} {t("» · pilier Témoignages et avis")}</span>
          </div>
          <p className="lp-tabs__lead">
            {t("Sur")} {DEMO_SITE.domain}{t(", trois citations sont détectées sur la page clients. Aucune ne nomme la personne qui parle : toutes sont signées « Un client satisfait ».")}{' '}</p>
          <p className="lp-tabs__text">{t(criterion.description)}</p>
        </div>

        <div
          role="tabpanel"
          id="lp-panel-preuve"
          aria-labelledby="lp-tab-preuve"
          hidden={active !== 1}
          tabIndex={0}
          className="lp-tabs__panel"
        >
          <blockquote className="lp-tabs__quote">
            <p>{t("« Une équipe de 40 personnes a divisé son temps de reporting par deux. » — Un client satisfait")}</p>
            <footer>
              {t("Page clients ·")}{' '}<span className="cm-tnum">fluxline.fr/clients</span> {t("· relevé le")}{' '}
              <span className="cm-tnum">{DEMO_SITE.dateFr}</span>
            </footer>
          </blockquote>
          <p className="lp-tabs__text">
            {t("Preuve attendue par la grille :")}{' '}{t(criterion.expectedEvidence)} {t("Ici, le nom, la fonction et l’entreprise manquent.")}{' '}</p>
        </div>

        <div
          role="tabpanel"
          id="lp-panel-correction"
          aria-labelledby="lp-tab-correction"
          hidden={active !== 2}
          tabIndex={0}
          className="lp-tabs__panel"
        >
          <p className="lp-tabs__fix">{t(criterion.fixExample)}.</p>
          <div className="lp-tabs__state">
            <span className="lp-tabs__pill">{t("Effort")} {t(effortLabel(criterion.effort))}</span>
            <span className="lp-tabs__crit">{t("Aucune refonte nécessaire : trois blocs de citation à compléter.")}</span>
          </div>
        </div>

        <div
          role="tabpanel"
          id="lp-panel-gain"
          aria-labelledby="lp-tab-gain"
          hidden={active !== 3}
          tabIndex={0}
          className="lp-tabs__panel"
        >
          <p className="lp-tabs__gain">
            <strong className="cm-tnum">+{criterion.points} {t("points")}</strong> {t("sur 100 pour le critère «")}{' '}{t(criterion.label)} ».
          </p>
          <p className="lp-tabs__text">
            {t("Pour le site fictif de la démo, le score passerait de")}{' '}<span className="cm-tnum">{HERO_DEMO.score}</span> {t("à")}{' '}
            <span className="cm-tnum">{nextScore}</span> {t("sur 100. Les points sont ceux de la grille v4 publique : ni bonus, ni malus.")}
          </p>
        </div>
      </div>
    </div>
  );
}
