import { getT } from '@/i18n/server';
import { CRITERIA, PILLARS } from '@/lib/clairmark/grid-v3';

/**
 * Grille asymétrique des six piliers : la taille de chaque bloc suit son poids
 * (témoignages 24, éditeur 22, service 22, sécurité 16, cookies 14, mise en
 * page 2). Chaque bloc montre un mini extrait d'interface, pas une icône.
 * L'ordre du DOM est l'ordre visuel (lecture au clavier et au lecteur d'écran).
 */
const VISUAL_ORDER = [
  'avis-temoignages',
  'credibilite-editeur',
  'securite-donnees',
  'qualite-service',
  'cookies-vie-privee',
  'mise-en-page',
] as const;

async function MiniUi({ id }: { id: string }) {
  const t = await getT();
  switch (id) {
    case 'credibilite-editeur':
      return (
        <div className="lp-ui lp-ui--legal">
          <span className="lp-ui__row">
            <b>{t("Éditeur")}</b> {t("Fluxline SAS")}{' '}</span>
          <span className="lp-ui__row">
            <b>{t("Immatriculation")}</b> {t("RCS Lyon 894 512 307")}{' '}</span>
          <span className="lp-ui__row">
            <b>{t("Pays")}</b> {t("France")}{' '}</span>
          <span className="lp-ui__row">
            <b>{t("Contact")}</b> bonjour@fluxline.fr
          </span>
        </div>
      );
    case 'avis-temoignages':
      return (
        <div className="lp-ui lp-ui--quote">
          <p>{t("« Nos équipes ont divisé par deux leur temps de reporting. »")}</p>
          <span className="lp-ui__authorrow">
            <span className="lp-ui__avatar">CR</span>
            <span>
              <strong>{t("Camille Roy")}</strong>
              <small>{t("Directrice financière · Nordis · octobre 2026")}</small>
            </span>
            <span className="lp-ui__source">{t("Trustpilot")}</span>
          </span>
        </div>
      );
    case 'qualite-service':
      return (
        <div className="lp-ui lp-ui--steps">
          <span className="lp-ui__step">
            <b className="cm-tnum">1</b> {t("Connectez vos sources")}{' '}</span>
          <span className="lp-ui__step">
            <b className="cm-tnum">2</b> {t("Suivez vos indicateurs")}{' '}</span>
          <span className="lp-ui__step">
            <b className="cm-tnum">3</b> {t("Partagez vos prévisions")}{' '}</span>
          <span className="lp-ui__result">{t("−42 % de temps de reporting chez Nordis")}</span>
        </div>
      );
    case 'cookies-vie-privee':
      return (
        <div className="lp-ui lp-ui--cookies">
          <span className="lp-ui__row">
            <b>{t("Essentiels")}</b> {t("toujours actifs")}
          </span>
          <span className="lp-ui__row">
            <b>{t("Mesure d’audience")}</b> {t("après accord")}{' '}</span>
          <span className="lp-ui__row">
            <b>{t("Publicité")}</b> {t("aucun traceur")}
          </span>
        </div>
      );
    case 'securite-donnees':
      return (
        <div className="lp-ui lp-ui--headers">
          <span className="lp-ui__header">
            <b>strict-transport-security</b> max-age=63072000
          </span>
          <span className="lp-ui__header">
            <b>content-security-policy</b> frame-ancestors &apos;self&apos;
          </span>
          <span className="lp-ui__header">
            <b>x-content-type-options</b> nosniff
          </span>
        </div>
      );
    default:
      return (
        <div className="lp-ui lp-ui--mobile">
          <span className="lp-ui__phone" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>
            <b>390 px</b> {t("· aucun débordement")}{' '}<small>{t("Preuve visible au premier écran")}</small>
          </span>
        </div>
      );
  }
}

const EXCERPT_NOTES: Record<string, string> = {
  'credibilite-editeur': 'Qui édite, où, et comment écrire.',
  'avis-temoignages': 'Des citations attribuées, datées et sourcées.',
  'qualite-service': 'Des étapes claires et des résultats attribués.',
  'cookies-vie-privee': 'Les finalités avant les traceurs.',
  'securite-donnees': 'Des en-têtes HTTP réellement renvoyés.',
  'mise-en-page': 'Deux vérifications légères seulement.',
};

export async function PillarsGrid() {
  const t = await getT();
  const ordered = VISUAL_ORDER.map((id) => PILLARS.find((pillar) => pillar.id === id)).filter(
    (pillar): pillar is (typeof PILLARS)[number] => Boolean(pillar),
  );
  return (
    <div className="lp-pillars">
      {ordered.map((pillar) => {
        const count = CRITERIA.filter((criterion) => criterion.pillarId === pillar.id).length;
        return (
          <article key={pillar.id} className={`lp-pillar lp-pillar--${pillar.id}`}>
            <header className="lp-pillar__head">
              <h3 className="lp-pillar__title">{t(pillar.label)}</h3>
              <span className="lp-pillar__pts cm-tnum">
                {pillar.points}
                <small> {t("pts")}</small>
              </span>
            </header>
            <p className="lp-pillar__text">{t(pillar.summary)}</p>
            <div className="lp-pillar__ui" aria-hidden="true">
              <MiniUi id={pillar.id} />
            </div>
            <footer className="lp-pillar__foot">
              <span className="lp-pillar__meta">
                <span className="cm-tnum">{count} {t("critères")}</span> · {t(EXCERPT_NOTES[pillar.id])}
              </span>
              <span className="lp-pillar__bar" aria-hidden="true">
                <span style={{ width: `${pillar.points}%` }} />
              </span>
            </footer>
          </article>
        );
      })}
    </div>
  );
}
