import { getT } from '@/i18n/server';
import { CRITERIA, PILLARS } from '@/lib/clairmark/grid-v4';

/**
 * Grille asymétrique des sept piliers : la taille de chaque bloc suit son poids
 * (preuve sociale 26, promesse et offre 18, crédibilité 14, expérience 12,
 * sécurité 11, transparence 10, cookies 9). Chaque bloc montre un mini extrait
 * d'interface, pas une icône. L'ordre du DOM est l'ordre visuel (lecture au
 * clavier et au lecteur d'écran).
 */
const VISUAL_ORDER = [
  'preuve-sociale',
  'clarte-offre',
  'credibilite-editeur',
  'experience-service',
  'securite-donnees',
  'transparence-confiance',
  'cookies-vie-privee',
] as const;

async function MiniUi({ id }: { id: string }) {
  const t = await getT();
  switch (id) {
    case 'clarte-offre':
      return (
        <div className="lp-ui lp-ui--legal">
          <span className="lp-ui__row">
            <b>{t("Offre")}</b> {t("Fluxline, logiciel de reporting pour équipes finance")}{' '}</span>
          <span className="lp-ui__row">
            <b>{t("Tarif")}</b> 29 € {t("/ mois · essai gratuit 14 jours")}{' '}</span>
          <span className="lp-ui__row">
            <b>{t("Contact")}</b> bonjour@fluxline.fr
          </span>
        </div>
      );
    case 'credibilite-editeur':
      return (
        <div className="lp-ui lp-ui--legal">
          <span className="lp-ui__row">
            <b>{t("Éditeur")}</b> {t("Fluxline SAS")}{' '}</span>
          <span className="lp-ui__row">
            <b>{t("Immatriculation")}</b> {t("RCS Lyon 894 512 307")}{' '}</span>
          <span className="lp-ui__row">
            <b>{t("Contact")}</b> bonjour@fluxline.fr
          </span>
        </div>
      );
    case 'preuve-sociale':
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
    case 'experience-service':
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
    case 'transparence-confiance':
      return (
        <div className="lp-ui lp-ui--steps">
          <span className="lp-ui__step">
            <b className="cm-tnum">1</b> {t("Confidentialité expliquée")}{' '}</span>
          <span className="lp-ui__step">
            <b className="cm-tnum">2</b> {t("Conditions claires")}{' '}</span>
          <span className="lp-ui__result">{t("−42 % de temps de reporting chez Nordis")}</span>
        </div>
      );
    default:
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
  }
}

const EXCERPT_NOTES: Record<string, string> = {
  'preuve-sociale': 'Avis tiers vérifiables, témoignages attribués, résultats chiffrés.',
  'clarte-offre': 'Ce que le site vend, à quel prix, et comment essayer.',
  'credibilite-editeur': 'Qui édite, comment écrire, et une trace externe.',
  'experience-service': 'Lisible sur mobile, preuve au premier écran, parcours clair.',
  'securite-donnees': 'En-têtes HTTP réels et mesures de protection annoncées.',
  'transparence-confiance': 'Confidentialité, conditions et provenance des avis.',
  'cookies-vie-privee': 'Les finalités avant les traceurs.',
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
