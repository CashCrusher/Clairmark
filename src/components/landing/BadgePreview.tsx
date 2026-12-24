'use client';


import { useT } from '@/i18n/client';
import { useEffect, useState } from 'react';
import { badgeIframeSnippet } from '@/lib/clairmark/badge-embed';
import { DEMO_SITE, HERO_DEMO } from '@/lib/clairmark/landing-demo';
import { track } from '@/lib/clairmark/track';
import { Logo } from '../Logo';
import { ScoreBadge } from '../ScoreBadge';

const DEMO_APP_URL = 'https://clairmark-beta.vercel.app';

function buildSnippet(appUrl: string): string {
  return badgeIframeSnippet({
    appUrl,
    auditId: 'demonstration',
    reportUrl: `${appUrl}/exemple-de-rapport`,
    domain: DEMO_SITE.domain,
    score: HERO_DEMO.score,
    date: DEMO_SITE.dateFr,
  });
}

/**
 * Aperçu du badge sur une landing fictive (Fluxline) : format complet et format
 * compact, avec la date de l'audit. Le bouton copie un code de démonstration.
 * Un état « Après 90 jours » montre la mention « à actualiser ».
 */
export function BadgePreview() {
  const t = useT();
  const [stale, setStale] = useState(false);
  const [copied, setCopied] = useState(false);
  const [snippet, setSnippet] = useState(() => buildSnippet(DEMO_APP_URL));
  const dateFr = stale ? DEMO_SITE.staleDateFr : DEMO_SITE.dateFr;
  const compactLabel = t('Badge Clairmark compact — {domain} : {score}/100, audité le {date}{stale}', {
    domain: DEMO_SITE.domain,
    score: HERO_DEMO.score,
    date: dateFr,
    stale: stale ? t(", à actualiser") : '',
  });

  // L'extrait pointe vers le domaine réel depuis lequel la page est servie.
  useEffect(() => {
    setSnippet(buildSnippet(window.location.origin));
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      track('copie_badge', { etat: stale ? 'a-actualiser' : 'a-jour' });
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="lp-badgeblock">
      <div className="lp-fake" role="group" aria-label={t("Aperçu du badge sur une page d’accueil fictive, Fluxline")}>
        <div className="lp-fake__bar">
          <span className="lp-fake__brand">Fluxline</span>
          <span className="lp-fake__url">{t("fluxline.fr · page fictive")}</span>
          <span className="lp-badgecompact" role="img" aria-label={compactLabel}>
            <Logo size="sm" href={null} />
            <strong className="cm-tnum">
              {HERO_DEMO.score}
              <small>/100</small>
            </strong>
            <span className="lp-badgecompact__date">
              {stale ? t('Audité le {date} · à actualiser', { date: dateFr }) : t('Audité le {date}', { date: dateFr })}
            </span>
          </span>
        </div>
        <div className="lp-fake__body">
          <strong className="lp-fake__title">{t("Votre trésorerie, sans tableur.")}</strong>
          <div className="lp-fake__lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="lp-fake__proof">
            <span className="lp-fake__prooflabel">{t("Format complet, dans le pied de page")}</span>
            <ScoreBadge score={HERO_DEMO.score} date={dateFr} domain={DEMO_SITE.domain} stale={stale} />
          </div>
        </div>
        <div className="lp-fake__foot" aria-hidden="true">
          <span />
          <span />
        </div>
      </div>

      <div className="lp-badge__side">
        <div className="lp-badge__toggle" role="group" aria-label={t("État du badge affiché")}>
          <button
            type="button"
            className="lp-badge__state"
            aria-pressed={!stale}
            onClick={() => {
              setStale(false);
              track('etat_badge', { etat: 'a-jour' });
            }}
          >
            {t("Aujourd’hui")}{' '}</button>
          <button
            type="button"
            className="lp-badge__state"
            aria-pressed={stale}
            onClick={() => {
              setStale(true);
              track('etat_badge', { etat: 'a-actualiser' });
            }}
          >
            {t("Après 90 jours")}{' '}</button>
        </div>
        <p className="lp-badge__note">
          {stale
            ? t("Sans nouvel audit depuis plus de 90 jours, le badge affiche « à actualiser » : le score reste daté, la date ne trompe personne.")
            : t("Le badge affiche le score et la date de l’audit, et renvoie vers le rapport public. Le format compact tient dans un en-tête.")}
        </p>
        <pre className="lp-badge__code" tabIndex={0}>
          <code>{snippet}</code>
        </pre>
        <div className="lp-badge__actions">
          <button type="button" className="lp-btn lp-btn--secondary" onClick={copy} data-testid="copy-badge-demo">
            {copied ? t("Code copié") : t("Copier le code")}
          </button>
          <span className="lp-badge__fine">{t("Code de démonstration (site fictif). Sur votre site, l’identifiant est celui de votre audit.")}</span>
        </div>
      </div>
    </div>
  );
}
