'use client';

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
 * points autour d'un critère réel de la grille v3 (Témoignages nominatifs,
 * 6 points). Navigation clavier : flèches, Début, Fin.
 */
export function AnatomyTabs() {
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
      <div className="lp-tabs__list" role="tablist" aria-label="Anatomie d’un constat du rapport">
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
            {tab.label}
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
            <span className="lp-tabs__crit">Critère « {criterion.label} » · pilier Témoignages et avis</span>
          </div>
          <p className="lp-tabs__lead">
            Sur {DEMO_SITE.domain}, trois citations sont détectées sur la page clients. Aucune ne nomme la personne qui parle :
            toutes sont signées « Un client satisfait ».
          </p>
          <p className="lp-tabs__text">{criterion.description}</p>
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
            <p>« Une équipe de 40 personnes a divisé son temps de reporting par deux. » — Un client satisfait</p>
            <footer>
              Page clients · <span className="cm-tnum">fluxline.fr/clients</span> · relevé le{' '}
              <span className="cm-tnum">{DEMO_SITE.dateFr}</span>
            </footer>
          </blockquote>
          <p className="lp-tabs__text">
            Preuve attendue par la grille : {criterion.expectedEvidence} Ici, le nom, la fonction et l’entreprise manquent.
          </p>
        </div>

        <div
          role="tabpanel"
          id="lp-panel-correction"
          aria-labelledby="lp-tab-correction"
          hidden={active !== 2}
          tabIndex={0}
          className="lp-tabs__panel"
        >
          <p className="lp-tabs__fix">{criterion.fixExample}.</p>
          <div className="lp-tabs__state">
            <span className="lp-tabs__pill">Effort {effortLabel(criterion.effort)}</span>
            <span className="lp-tabs__crit">Aucune refonte nécessaire : trois blocs de citation à compléter.</span>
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
            <strong className="cm-tnum">+{criterion.points} points</strong> sur 100 pour le critère « {criterion.label} ».
          </p>
          <p className="lp-tabs__text">
            Pour le site fictif de la démo, le score passerait de <span className="cm-tnum">{HERO_DEMO.score}</span> à{' '}
            <span className="cm-tnum">{nextScore}</span> sur 100. Les points sont ceux de la grille v3 publique : ni bonus, ni
            malus.
          </p>
        </div>
      </div>
    </div>
  );
}
