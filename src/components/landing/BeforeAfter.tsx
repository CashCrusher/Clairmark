'use client';

import { useRef, useState } from 'react';
import { DEMO_SITE } from '@/lib/clairmark/landing-demo';
import { track } from '@/lib/clairmark/track';

function PageChrome({ children, tone }: { children: React.ReactNode; tone?: string }) {
  return (
    <div className={`lp-ba__page${tone ? ` lp-ba__page--${tone}` : ''}`}>
      <div className="lp-ba__nav" aria-hidden="true">
        <span className="lp-mock__brand">Fluxline</span>
        <span className="lp-mock__links">Produit · Tarifs · Clients</span>
      </div>
      {children}
    </div>
  );
}

/**
 * Curseur avant / après sur la même page fictive. Les changements sont placés
 * dans la moitié droite (auteur du témoignage, identité de l'éditeur, choix de
 * cookies) pour que la comparaison se lise dès le milieu du curseur.
 * Aucune promesse de hausse des ventes.
 */
export function BeforeAfter() {
  const [pos, setPos] = useState(50);
  const moved = useRef(false);

  function onChange(next: number) {
    setPos(next);
    if (!moved.current) {
      moved.current = true;
      track('curseur_avant_apres', { emplacement: 'avant-apres' });
    }
  }

  return (
    <div className="lp-ba">
      <div className="lp-ba__labels">
        <span>Avant</span>
        <span className="lp-ba__demo">{DEMO_SITE.label}</span>
        <span>Après</span>
      </div>
      <div className="lp-ba__frame">
        {/* Calque de base (dans le flux) : la page avant correction. */}
        <div className="lp-ba__layer lp-ba__layer--before">
          <PageChrome tone="before">
            <div className="lp-ba__hero">
              <strong>Votre trésorerie, sans tableur.</strong>
              <span className="lp-mock__cta">Essayer gratuitement</span>
            </div>
            <div className="lp-ba__proof">
              <span className="lp-ba__kicker">Ce que disent nos clients</span>
              <div className="lp-ba__proofgrid">
                <p className="lp-mock__quote">« Une équipe de 40 personnes a divisé son temps de reporting par deux. »</p>
                <div className="lp-ba__author">
                  <span className="lp-mock__author">— Un client satisfait</span>
                </div>
              </div>
            </div>
            <div className="lp-ba__footer">
              <span className="lp-mock__legal">Mentions légales · Confidentialité</span>
              <span className="lp-mock__legal">© Fluxline</span>
            </div>
            <div className="lp-ba__cookies">
              <span className="lp-ba__cookietext">Ce site utilise des cookies.</span>
              <span className="lp-ba__cookieactions">
                <span className="lp-mock__cookiebtn">OK</span>
              </span>
            </div>
          </PageChrome>
        </div>

        {/* Calque « après », découpé par le curseur. */}
        <div
          className="lp-ba__layer lp-ba__layer--after"
          style={{ clipPath: `inset(0 0 0 ${pos}%)` }}
          aria-hidden={pos >= 100}
        >
          <PageChrome tone="after">
            <div className="lp-ba__hero">
              <strong>Votre trésorerie, sans tableur.</strong>
              <span className="lp-mock__cta">Essayer gratuitement</span>
            </div>
            <div className="lp-ba__proof">
              <span className="lp-ba__kicker">Ce que disent nos clients</span>
              <div className="lp-ba__proofgrid">
                <p className="lp-mock__quote">« Une équipe de 40 personnes a divisé son temps de reporting par deux. »</p>
                <div className="lp-ba__author">
                  <span className="lp-ba__avatar" aria-hidden="true">
                    CR
                  </span>
                  <span>
                    <strong>Camille Roy</strong>, Directrice financière chez Nordis
                    <small>Recueilli en octobre 2026</small>
                  </span>
                </div>
              </div>
            </div>
            <div className="lp-ba__footer">
              <span className="lp-mock__legal">Mentions légales · Confidentialité</span>
              <span className="lp-ba__legalname">Fluxline SAS · RCS Lyon 894 512 307 · Édité en France</span>
            </div>
            <div className="lp-ba__cookies lp-ba__cookies--ok">
              <span className="lp-ba__cookietext">Cookies : essentiels, mesure d’audience. Aucune publicité.</span>
              <span className="lp-ba__cookieactions">
                <span className="lp-mock__cookiebtn">Accepter</span>
                <span className="lp-mock__cookiebtn lp-mock__cookiebtn--ghost">Refuser</span>
              </span>
            </div>
          </PageChrome>
        </div>

        <span className="lp-ba__divider" style={{ left: `${pos}%` }} aria-hidden="true">
          <span className="lp-ba__handle">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" focusable="false" aria-hidden="true">
              <path d="M5.2 3.2 1.8 7l3.4 3.8M8.8 3.2 12.2 7l-3.4 3.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </span>
      </div>

      <div className="lp-ba__controls">
        <label htmlFor="lp-ba-range" className="lp-ba__rangelabel">
          Curseur avant / après correction
        </label>
        <input
          id="lp-ba-range"
          className="lp-ba__range"
          type="range"
          min={0}
          max={100}
          step={1}
          value={pos}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-valuetext={`${pos} % de la page après correction visible`}
        />
        <div className="lp-ba__legend">
          <span>
            <strong>Avant</strong> : preuve anonyme, éditeur introuvable, cookies sans finalité.
          </span>
          <span>
            <strong>Après</strong> : nom, fonction et date ; éditeur identifiable ; finalités listées.
          </span>
        </div>
      </div>
    </div>
  );
}
