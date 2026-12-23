import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { CRITERIA, GRID_DATE_FR, GRID_LABEL, GRID_VERSION, PILLARS } from '@/lib/clairmark/grid';
import { SCORE_BANDS } from '@/lib/clairmark/scoring';
import { effortLabel } from '@/lib/clairmark/scoring';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Méthode et grille de score v2',
  description:
    'Clairmark audite la preuve sociale d’un site SaaS : 21 critères sur 5 piliers pondérés, un score sur 100, des seuils publics (Solide, À renforcer, Critique) et une procédure de contestation.',
  path: '/methode',
  updated: '2026-12-23',
});

export default function MethodePage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Méthode' }]}
          eyebrow={`Grille ${GRID_VERSION} · ${GRID_DATE_FR}`}
          title="Comment Clairmark calcule votre score"
          path="/methode"
          updated="2026-12-23"
          lede="Clairmark audite la preuve sociale d’un site SaaS : 21 critères, un score sur 100, un plan d’action daté. Le score repose sur cinq piliers pondérés et vingt-et-un critères publics ; chaque point s’appuie sur un extrait de votre site, jamais sur une impression. Voici ce que nous mesurons, ce que nous ne mesurons pas, et comment contester un résultat."
        >
          <div className="cm-row">
            <span className="cm-pill">Grille {GRID_VERSION} · {GRID_DATE_FR}</span>
            <span className="cm-pill cm-pill--outline">21 critères · 100 points</span>
            <Link href="/methode/historique" className={buttonClass('ghost', 'sm')}>
              Historique de la grille →
            </Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-labelledby="piliers-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="piliers-titre" className="cm-h2">
              Les cinq piliers
            </h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              Chaque pilier a un poids propre (preuve visible 29, preuves réelles 26, autorité 15, fraîcheur et cohérence 16,
              confiance et transparence 14). Les critères administratifs pèsent 10 points au total. Aucun critère n’est bloquant :
              tous les points sont récupérables, et chaque critère indique la preuve attendue ainsi qu’un exemple de correction.
            </p>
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
                  <h3 className="cm-h3">{pillar.label}</h3>
                  <p className="cm-muted">{pillar.summary}</p>
                </div>
                <span className="cm-ledger__meta cm-tnum">
                  {CRITERIA.filter((c) => c.pillarId === pillar.id).length} critères
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="criteres-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="criteres-titre" className="cm-h2">
              Les 21 critères et leurs points
            </h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              Dépliez un critère pour voir ce qu’il mesure, la preuve attendue et un exemple de correction. Les points sont
              entiers ; certains critères peuvent être partiellement acquis.
            </p>
          </div>

          {PILLARS.map((pillar) => {
            const rows = CRITERIA.filter((c) => c.pillarId === pillar.id);
            return (
              <div key={pillar.id} className="cm-stack" style={{ gap: 12 }}>
                <h3 className="cm-h3" style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                  {pillar.label}
                  <span className="cm-small cm-muted cm-tnum" style={{ fontWeight: 600 }}>
                    {pillar.points} pts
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
                        <span style={{ fontWeight: 600, fontFamily: 'var(--cm-font-display)', fontSize: '1.0625rem' }}>{c.label}</span>
                        <span className="cm-row" style={{ gap: 8 }}>
                          <span className="cm-pill cm-pill--outline">{effortLabel(c.effort)}</span>
                          <span className="cm-criterion__points cm-tnum">{c.points} pts</span>
                        </span>
                      </summary>
                      <div className="cm-stack" style={{ gap: 10, marginTop: 12 }}>
                        <p className="cm-small cm-muted">{c.description}</p>
                        <p className="cm-small">
                          <strong>Preuve attendue :</strong> {c.expectedEvidence}
                        </p>
                        <div className="cm-fix">
                          <span className="cm-fix__label">Exemple de correction :</span>
                          <span>{c.fixExample}</span>
                        </div>
                        <p className="cm-small cm-muted">
                          Identifiant stable : <code>{c.id}</code>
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
              Les seuils de lecture
            </h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              Un score s’affiche toujours avec son chiffre et son libellé, jamais avec une couleur seule. Les seuils sont les
              mêmes pour tous les sites et ne changent pas d’une version à l’autre sans être documentés.
            </p>
          </div>
          <div className="cm-thresholds">
            {SCORE_BANDS.map((band) => (
              <div key={band.id} className="cm-threshold">
                <h3 className="cm-h3">
                  <span className={`cm-dot cm-dot--${band.tone}`} aria-hidden="true" />
                  {band.label}
                  <span className="cm-tnum cm-muted" style={{ fontWeight: 500, fontSize: '0.8em' }}>
                    {band.min}–{band.max}
                  </span>
                </h3>
                <p className="cm-muted" style={{ fontSize: '0.9375rem' }}>
                  {band.hint}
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
              Ce que le score ne mesure pas
            </h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              Un score Clairmark est une photographie de la preuve sociale visible sur quelques pages publiques. Il ne dit rien
              de ce qui suit.
            </p>
          </div>
          <Card className="cm-stack" style={{ gap: 10 }}>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>L’honnêteté réelle de l’entreprise.</strong> Une citation vraie et vérifiable peut cacher des pratiques
                  contestables. Le score vérifie la forme de la preuve, pas la moralité de ceux qui l’affichent.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Vos ventes futures, votre traction ou votre produit.</strong> Un site « Solide » peut très bien ne pas
                  convaincre un acheteur pour d’autres raisons : prix, fonctionnalités, marché.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Le contenu invisible sans JavaScript.</strong> L’analyse lit le HTML envoyé par le serveur. Un
                  témoignage affiché uniquement après exécution de scripts n’est pas vu.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Les pages non lues.</strong> Quatre pages au maximum sont analysées. Les critères liés à une page non
                  lue peuvent recevoir une note partielle, jamais une preuve inventée.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>La conformité juridique ou la sécurité.</strong> Clairmark n’est ni un audit légal, ni un organisme de
                  certification. Les mentions « vérifié » ou « certifié » sont réservées à des tiers qui réalisent un contrôle
                  réel.
                </span>
              </li>
            </ul>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="contestation-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="contestation-titre" className="cm-h2">
              Procédure de contestation
            </h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              Un audit automatique peut se tromper. La contestation est un mécanisme normal, ouvert au responsable du site comme
              à toute personne citée dans un extrait.
            </p>
          </div>
          <Card className="cm-stack" style={{ gap: 20 }}>
            <ol className="cm-step-list">
              <li>
                <div className="cm-stack" style={{ gap: 4 }}>
                  <strong>Vous envoyez une demande via /contact</strong>
                  <span className="cm-muted">
                    Objet « Contestation d’un score » ou « Demande de retrait ». Indiquez l’adresse du site, l’identifiant du rapport, le
                    constat concerné et la preuve qui le contredit.
                  </span>
                </div>
              </li>
              <li>
                <div className="cm-stack" style={{ gap: 4 }}>
                  <strong>Accusé d’enregistrement immédiat</strong>
                  <span className="cm-muted">
                    La demande est enregistrée et numérotée. Aucune réponse automatique ne vous promet un résultat.
                  </span>
                </div>
              </li>
              <li>
                <div className="cm-stack" style={{ gap: 4 }}>
                  <strong>Réponse motivée sous 10 jours ouvrés</strong>
                  <span className="cm-muted">
                    Si la demande porte sur des données personnelles, la réponse intervient sous 30 jours au plus, avec retrait
                    ou rectification sans délai injustifié lorsqu’elle est fondée.
                  </span>
                </div>
              </li>
              <li>
                <div className="cm-stack" style={{ gap: 4 }}>
                  <strong>Correction ou retrait</strong>
                  <span className="cm-muted">
                    Un constat erroné est corrigé et l’audit est relancé : le score change parce que la preuve a changé, jamais à
                    la main. Le responsable du site peut aussi demander le retrait simple de son rapport et de son badge.
                  </span>
                </div>
              </li>
            </ol>
            <div className="cm-row">
              <Link href="/contact" className={buttonClass('primary')}>
                Contester un audit
              </Link>
              <Link href="/legal/retrait" className={buttonClass('secondary')}>
                Lire la politique de retrait
              </Link>
            </div>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="version-titre">
        <div className="cm-container">
          <Card tone="mint" flat className="cm-stack" style={{ gap: 12 }}>
            <h2 id="version-titre" className="cm-h3">
              Version de la grille
            </h2>
            <p>
              La grille en vigueur est la <strong>{GRID_LABEL}</strong>. Chaque rapport l’affiche et chaque audit conserve la
              version avec laquelle il a été calculé. Toute modification des critères ou des points donne lieu à une nouvelle
              version datée.
            </p>
            <div className="cm-row">
              <Link href="/methode/historique" className={buttonClass('secondary')}>
                Voir l’historique des versions
              </Link>
              <Link href="/audit" className={buttonClass('primary')}>
                Auditer mon site
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
