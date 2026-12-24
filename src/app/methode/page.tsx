import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { CRITERIA, GRID_DATE_FR, GRID_LABEL, GRID_VERSION, PILLARS } from '@/lib/clairmark/grid-v3';
import { SCORE_BANDS } from '@/lib/clairmark/scoring';
import { effortLabel } from '@/lib/clairmark/scoring';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Méthode et grille de score v3"),
  description:
    t("Clairmark audite un site SaaS avec une grille v3 orientée confiance et qualité : 26 critères sur 6 piliers pondérés, un score sur 100, des seuils publics (Solide, À renforcer, Critique) et une procédure de contestation."),
  path: '/methode',
  updated: '2026-12-23',
  locale,
});
}

export default async function MethodePage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: t("Méthode") }]}
          eyebrow={`Grille ${GRID_VERSION} · ${GRID_DATE_FR}`}
          title={t("Comment Clairmark calcule votre score")}
          path="/methode"
          updated="2026-12-23"
          lede={t("Clairmark audite un site SaaS avec une grille v3 orientée confiance et qualité : 26 critères, un score sur 100, un plan d’action daté. Le score repose sur six piliers pondérés — crédibilité de l’éditeur, témoignages et avis, qualité du service, cookies et vie privée, sécurité et données — et la mise en page ne pèse que 2 points. Chaque point s’appuie sur un extrait, un en-tête HTTP, une balise ou une requête réellement observés ; sinon le critère est marqué « non mesuré ».")}
        >
          <div className="cm-row">
            <span className="cm-pill">{t("Grille")}{' '}{GRID_VERSION} · {GRID_DATE_FR}</span>
            <span className="cm-pill cm-pill--outline">{t("26 critères · 100 points")}</span>
            <Link href="/methode/historique" className={buttonClass('ghost', 'sm')}>
              {t("Historique de la grille →")}{' '}</Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-labelledby="piliers-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="piliers-titre" className="cm-h2">
              {t("Les six piliers")}{' '}</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Chaque pilier a un poids propre : crédibilité de l’éditeur 22, témoignages et avis 24, qualité du service 22, cookies et vie privée 14, sécurité et données 16, mise en page secondaire 2. Les critères de mise en page sont volontairement limités à deux critères légers (lisibilité mobile, preuve au premier écran). Aucun critère n’est bloquant : chaque critère indique ce qui est mesuré, la preuve réelle attendue et une action concrète pour progresser.")}{' '}</p>
          </div>
          <div className="cm-ledger" role="list">
            {PILLARS.map((pillar, index) => (
              <div key={pillar.id} className="cm-ledger__row" role="listitem">
                <span className="cm-ledger__idx cm-tnum">0{index + 1}</span>
                <span className="cm-ledger__weight cm-tnum">
                  {pillar.points}
                  <small>pts</small>
                </span>
                <div className="cm-ledger__body">
                  <h3 className="cm-h3">{t(pillar.label)}</h3>
                  <p className="cm-muted">{t(pillar.summary)}</p>
                </div>
                <span className="cm-ledger__meta cm-tnum">
                  {CRITERIA.filter((c) => c.pillarId === pillar.id).length} {t("critères")}{' '}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="criteres-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="criteres-titre" className="cm-h2">
              {t("Les 26 critères et leurs points")}{' '}</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Dépliez un critère pour voir ce qui est mesuré, la preuve réelle attendue (extrait, en-tête HTTP, balise ou requête) et une action concrète. Les points sont entiers ; certains critères peuvent être partiellement acquis ou marqués « non mesuré » lorsque la mesure est impossible.")}{' '}</p>
          </div>

          {PILLARS.map((pillar) => {
            const rows = CRITERIA.filter((c) => c.pillarId === pillar.id);
            return (
              <div key={pillar.id} className="cm-stack" style={{ gap: 12 }}>
                <h3 className="cm-h3" style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                  {t(pillar.label)}
                  <span className="cm-small cm-muted cm-tnum" style={{ fontWeight: 600 }}>
                    {pillar.points} {t('pts')}
                  </span>
                </h3>
                <div className="cm-criteria">
                  {rows.map((c) => (
                    <details key={c.id} className="cm-criterion">
                      <summary
                        style={{
                          cursor: 'pointer',
                          minHeight: 44,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          flexWrap: 'wrap',
                          listStyle: 'none',
                        }}
                      >
                        <span style={{ fontWeight: 600, fontFamily: 'var(--cm-font-display)', fontSize: '1.0625rem' }}>{t(c.label)}</span>
                        <span className="cm-row" style={{ gap: 8 }}>
                          <span className="cm-pill cm-pill--outline">{t(effortLabel(c.effort))}</span>
                          <span className="cm-criterion__points cm-tnum">{c.points} {t('pts')}</span>
                        </span>
                      </summary>
                      <div className="cm-stack" style={{ gap: 10, marginTop: 12 }}>
                        <p className="cm-small cm-muted">{t(c.description)}</p>
                        <p className="cm-small">
                          <strong>{t("Preuve attendue :")}</strong> {t(c.expectedEvidence)}
                        </p>
                        <div className="cm-fix">
                          <span className="cm-fix__label">{t("Exemple de correction :")}</span>
                          <span>{t(c.fixExample)}</span>
                        </div>
                        <p className="cm-small cm-muted">
                          {t("Identifiant stable :")}{' '}<code>{c.id}</code>
                        </p>
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="seuils-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="seuils-titre" className="cm-h2">
              {t("Les seuils de lecture")}{' '}</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Un score s’affiche toujours avec son chiffre et son libellé, jamais avec une couleur seule. Les seuils sont les mêmes pour tous les sites et ne changent pas d’une version à l’autre sans être documentés.")}{' '}</p>
          </div>
          <div className="cm-thresholds">
            {SCORE_BANDS.map((band) => (
              <div key={band.id} className="cm-threshold">
                <h3 className="cm-h3">
                  <span className={`cm-dot cm-dot--${band.tone}`} aria-hidden="true" />
                  {t(band.label)}
                  <span className="cm-tnum cm-muted" style={{ fontWeight: 500, fontSize: '0.8em' }}>
                    {band.min}–{band.max}
                  </span>
                </h3>
                <p className="cm-muted" style={{ fontSize: '0.9375rem' }}>
                  {t(band.hint)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="limites-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="limites-titre" className="cm-h2">
              {t("Ce que le score ne mesure pas")}{' '}</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Un score Clairmark est une photographie de la preuve sociale visible sur quelques pages publiques. Il ne dit rien de ce qui suit.")}{' '}</p>
          </div>
          <Card className="cm-stack" style={{ gap: 10 }}>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>{t("L’honnêteté réelle de l’entreprise.")}</strong> {t("Une citation vraie et vérifiable peut cacher des pratiques contestables. Le score vérifie la forme de la preuve, pas la moralité de ceux qui l’affichent.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>{t("Vos ventes futures, votre traction ou votre produit.")}</strong> {t("Un site « Solide » peut très bien ne pas convaincre un acheteur pour d’autres raisons : prix, fonctionnalités, marché.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>{t("Le contenu invisible sans JavaScript.")}</strong> {t("Le moteur rend les pages dans un navigateur (Chromium) en mobile et en bureau ; en repli HTML brut, le contenu affiché uniquement après exécution de scripts n’est pas vu et certains critères sont marqués « non mesuré ».")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>{t("Les pages non lues.")}</strong> {t("Quatre pages au maximum sont analysées. Les critères liés à une page non lue peuvent recevoir une note partielle, jamais une preuve inventée.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>{t("Ce qui ne peut pas être mesuré.")}</strong> {t("Un critère impossible à mesurer (en-têtes non capturés, lecture HTML brut sans navigateur, aucune offre payante pour le remboursement) est marqué « Non mesuré » : 0 point, mais exclu du potentiel récupérable. Aucun point n’est deviné.")}{' '}</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>{t("La conformité juridique ou la certification.")}</strong> {t("Clairmark lit les en-têtes HTTP réellement renvoyés et les mentions affichées par le site (RGPD, chiffrement, hébergement, certifications), sans les vérifier. Il n’est ni un audit légal, ni un organisme de certification ; les mentions « vérifié » ou « certifié » sont réservées à des tiers qui réalisent un contrôle réel.")}{' '}</span>
              </li>
            </ul>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="contestation-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="contestation-titre" className="cm-h2">
              {t("Procédure de contestation")}{' '}</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Un audit automatique peut se tromper. La contestation est un mécanisme normal, ouvert au responsable du site comme à toute personne citée dans un extrait.")}{' '}</p>
          </div>
          <Card className="cm-stack" style={{ gap: 20 }}>
            <ol className="cm-step-list">
              <li>
                <div className="cm-stack" style={{ gap: 4 }}>
                  <strong>{t("Vous envoyez une demande via /contact")}</strong>
                  <span className="cm-muted">
                    {t("Objet « Contestation d’un score » ou « Demande de retrait ». Indiquez l’adresse du site, l’identifiant du rapport, le constat concerné et la preuve qui le contredit.")}{' '}</span>
                </div>
              </li>
              <li>
                <div className="cm-stack" style={{ gap: 4 }}>
                  <strong>{t("Accusé d’enregistrement immédiat")}</strong>
                  <span className="cm-muted">
                    {t("La demande est enregistrée et numérotée. Aucune réponse automatique ne vous promet un résultat.")}{' '}</span>
                </div>
              </li>
              <li>
                <div className="cm-stack" style={{ gap: 4 }}>
                  <strong>{t("Réponse motivée sous 10 jours ouvrés")}</strong>
                  <span className="cm-muted">
                    {t("Si la demande porte sur des données personnelles, la réponse intervient sous 30 jours au plus, avec retrait ou rectification sans délai injustifié lorsqu’elle est fondée.")}{' '}</span>
                </div>
              </li>
              <li>
                <div className="cm-stack" style={{ gap: 4 }}>
                  <strong>{t("Correction ou retrait")}</strong>
                  <span className="cm-muted">
                    {t("Un constat erroné est corrigé et l’audit est relancé : le score change parce que la preuve a changé, jamais à la main. Le responsable du site peut aussi demander le retrait simple de son rapport et de son badge.")}{' '}</span>
                </div>
              </li>
            </ol>
            <div className="cm-row">
              <Link href="/contact" className={buttonClass('primary')}>
                {t("Contester un audit")}{' '}</Link>
              <Link href="/legal/retrait" className={buttonClass('secondary')}>
                {t("Lire la politique de retrait")}{' '}</Link>
            </div>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="version-titre">
        <div className="cm-container">
          <Card tone="mint" flat className="cm-stack" style={{ gap: 12 }}>
            <h2 id="version-titre" className="cm-h3">
              {t("Version de la grille")}{' '}</h2>
            <p>
              {t("La grille en vigueur est la")}{' '}<strong>{GRID_LABEL}</strong>{t(", orientée confiance et qualité. La grille v2 (23.12.2026) reste conservée en historique dans")}{' '}<code>grid_versions</code> {t("et n’est pas modifiée : chaque audit conserve la version avec laquelle il a été calculé. Toute modification des critères ou des points donne lieu à une nouvelle version datée.")}{' '}</p>
            <div className="cm-row">
              <Link href="/methode/historique" className={buttonClass('secondary')}>
                {t("Voir l’historique des versions")}{' '}</Link>
              <Link href="/audit" className={buttonClass('primary')}>
                {t("Auditer mon site")}{' '}</Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
