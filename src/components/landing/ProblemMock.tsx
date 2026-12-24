'use client';


import { useT } from '@/i18n/client';
import { useState } from 'react';
import { PROBLEM_ZONES } from '@/lib/clairmark/landing-demo';
import { track } from '@/lib/clairmark/track';

/**
 * Maquette d'une page SaaS fictive (Fluxline) avec trois zones annotées.
 * Au survol, au focus ou au toucher, la preuve et la correction s'affichent
 * dans le panneau sous la maquette. La zone 1 est sélectionnée par défaut :
 * aucun contenu n'est accessible uniquement au survol.
 */
export function ProblemMock() {
  const t = useT();
  const [zone, setZone] = useState(0);
  const current = PROBLEM_ZONES[zone];

  function select(index: number) {
    if (index === zone) return;
    setZone(index);
    track('zone_probleme', { zone: PROBLEM_ZONES[index].id });
  }

  return (
    <div className="lp-problem">
      <div className="lp-mock" role="group" aria-label={t("Maquette d’une page SaaS fictive, Fluxline")}>
        <div className="lp-mock__chrome" aria-hidden="true">
          <span className="lp-demo__dots">
            <span />
            <span />
            <span />
          </span>
          <span className="lp-demo__url">fluxline.fr</span>
          <span className="lp-demo__tag">{t("Maquette, site fictif")}</span>
        </div>

        <div className="lp-mock__page">
          <div className="lp-mock__nav" aria-hidden="true">
            <span className="lp-mock__brand">Fluxline</span>
            <span className="lp-mock__links">{t("Produit · Tarifs · Clients")}</span>
          </div>

          <div className="lp-mock__hero" aria-hidden="true">
            <span className="lp-mock__kicker">{t("Prévision de trésorerie")}</span>
            <strong className="lp-mock__title">{t("Votre trésorerie, sans tableur.")}</strong>
            <span className="lp-mock__cta">{t("Essayer gratuitement")}</span>
          </div>

          <div className={`lp-mock__zone${zone === 0 ? ' is-on' : ''}`}>
            <p className="lp-mock__quote">{t("« Une équipe de 40 personnes a divisé son temps de reporting par deux. »")}</p>
            <span className="lp-mock__author">{t("— Un client satisfait")}</span>
            <button
              type="button"
              className="lp-pin"
              aria-pressed={zone === 0}
              aria-controls="lp-zone-detail"
              onMouseEnter={() => select(0)}
              onFocus={() => select(0)}
              onClick={() => select(0)}
            >
              1<span className="cm-visually-hidden"> {t(": témoignage anonyme")}</span>
            </button>
          </div>

          <div className={`lp-mock__foot${zone === 1 ? ' is-on' : ''}`}>
            <span className="lp-mock__legal" aria-hidden="true">
              {t("© Fluxline · Mentions légales · Confidentialité")}{' '}</span>
            <button
              type="button"
              className="lp-pin"
              aria-pressed={zone === 1}
              aria-controls="lp-zone-detail"
              onMouseEnter={() => select(1)}
              onFocus={() => select(1)}
              onClick={() => select(1)}
            >
              2<span className="cm-visually-hidden"> {t(": éditeur introuvable")}</span>
            </button>
          </div>

          <div className={`lp-mock__cookies${zone === 2 ? ' is-on' : ''}`}>
            <span aria-hidden="true">{t("Ce site utilise des cookies.")}</span>
            <span className="lp-mock__cookiebtn" aria-hidden="true">
              OK
            </span>
            <button
              type="button"
              className="lp-pin"
              aria-pressed={zone === 2}
              aria-controls="lp-zone-detail"
              onMouseEnter={() => select(2)}
              onFocus={() => select(2)}
              onClick={() => select(2)}
            >
              3<span className="cm-visually-hidden"> {t(": traceurs sans explication")}</span>
            </button>
          </div>
        </div>
      </div>

      <div id="lp-zone-detail" className="lp-zone" key={current.id} aria-live="polite">
        <div className="lp-zone__head">
          <span className="lp-zone__pin cm-tnum" aria-hidden="true">
            {current.pin}
          </span>
          <div>
            <span className="lp-zone__eyebrow">{t('Zone {pin} · {name}', { pin: current.pin, name: t(current.name) })}</span>
            <h3 className="lp-zone__title">{t(current.verdict)}</h3>
          </div>
        </div>
        <dl className="lp-zone__dl">
          <div>
            <dt>{t("Preuve observée")}</dt>
            <dd>{t(current.evidence)}</dd>
          </div>
          <div>
            <dt>{t("Correction")}</dt>
            <dd>{t(current.fix)}</dd>
          </div>
        </dl>
        <p className="lp-zone__gain">
          <strong className="cm-tnum">+{current.gain} {t("points")}</strong> {t("sur 100 · critère «")}{' '}{t(current.criterionLabel)} »
        </p>
      </div>
    </div>
  );
}
