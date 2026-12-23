import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { GRID_LABEL } from '@/lib/clairmark/grid';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Offre agences',
  description:
    'Clairmark pour les agences : 10 sites, rapports à votre marque, suivi des clients. Offre en cours de conception (version 3), sans promesse non tenue.',
  path: '/agences',
  updated: '2026-12-23',
});

export default function AgenciesPage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Agences' }]}
          path="/agences"
          eyebrow="Offre agence · version 3"
          title="Un argument factuel pour vos recommandations"
          lede="Vous conseillez déjà vos clients sur leur site. Clairmark vous donne un score daté, des preuves citées et un langage commun pour dire ce qui freine la confiance, sans juger les équipes en place."
        >
          <div className="cm-row">
            <Link href="/contact?objet=agence" className={buttonClass('primary', 'lg')}>
              Parler de l’offre agence
            </Link>
            <Link href="/tarifs" className={buttonClass('secondary')}>
              Voir tous les tarifs
            </Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label="Ce que comprend l’offre agence">
        <div className="cm-container cm-stack--lg cm-stack">
          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Soyons clairs sur l’état de l’offre</h2>
            <p>
              L’offre Agence est annoncée pour la <strong>version 3</strong> de Clairmark. Elle n’est pas disponible aujourd’hui
              et aucun paiement n’est ouvert. Ce qui fonctionne déjà — l’audit gratuit, le score, le rapport public et le badge
              — reste utilisable sans limite d’offre pour regarder quelques sites clients.
            </p>
          </Card>

          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">10 sites</span>
              <h2 className="cm-h3">Un espace par client</h2>
              <p className="cm-muted">
                Dix sites rattachés à votre organisation, chacun avec son historique d’audits datés et la version de grille
                utilisée.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">Marque blanche</span>
              <h2 className="cm-h3">Des rapports à votre marque</h2>
              <p className="cm-muted">
                Le rapport remis au client porte le nom et les couleurs de votre agence. La mention « Audit réalisé avec
                Clairmark » reste discrète, pour que votre client sache d’où vient la mesure.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">Suivi</span>
              <h2 className="cm-h3">Une progression montrable</h2>
              <p className="cm-muted">
                Avant et après vos corrections : l’évolution des cinq piliers entre deux audits, avec les critères qui ont
                bougé. Un support de restitution honnête, sans courbe inventée.
              </p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">Concurrents</span>
              <h2 className="cm-h3">Comparaison sur la même grille</h2>
              <p className="cm-muted">
                Deux ou trois concurrents publics comparés sur les mêmes critères, à la même date. Utile pour une
                recommandation chiffrée, sans analyse de trafic ni estimation de revenus.
              </p>
            </Card>
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="agence-limites-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="agence-limites-titre" className="cm-h2">
            Ce que l’offre agence ne promet pas
          </h2>
          <Card className="cm-stack" style={{ gap: 10 }}>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Pas de génération de leads ni de classement SEO.</strong> Clairmark n’améliore pas votre référencement
                  et ne remplace pas une étude de mots-clés.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Pas de relecture juridique.</strong> Les constats sur les mentions légales, la confidentialité ou les
                  CGV sont des signaux de présence, pas un avis d’avocat.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Pas de rapport garanti « 100/100 ».</strong> Un score élevé dépend du site du client et de ce qu’il
                  accepte de publier. Une agence sérieuse ne promet pas un score, elle promet une méthode.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  <strong>Pas de score modifié à la main.</strong> Le score d’un client change parce que son site change, comme
                  pour tout le monde.
                </span>
              </li>
            </ul>
          </Card>

          <Card className="cm-stack" style={{ gap: 12 }}>
            <h2 className="cm-h3">Tarif annoncé : 79 € par mois</h2>
            <p className="cm-muted">
              Prix mensuel TTC prévu pour l’offre Agence (10 sites, rapports à votre marque, suivi et concurrents). Le paiement
              ouvrira après la version 3, et le tarif définitif sera confirmé avant tout engagement. D’ici là, vous pouvez
              tester la grille v2 ({GRID_LABEL}) gratuitement sur les sites de vos clients.
            </p>
            <div className="cm-row">
              <Link href="/contact?objet=agence" className={buttonClass('primary')}>
                Écrire à propos de l’offre agence
              </Link>
              <Link href="/fonctionnalites/suivi" className={buttonClass('secondary')}>
                Voir ce que couvrira le suivi
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
