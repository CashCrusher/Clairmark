import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Aide") };
}

const STEPS = [
  {
    title: '1. Vous ajoutez un domaine public',
    text: 'Clairmark vérifie l’adresse (https, pas de réseau interne), la normalise, puis lit uniquement des pages publiques : accueil, tarifs, clients, mentions légales. Votre site n’est jamais modifié.',
  },
  {
    title: '2. Le moteur lit, rend et analyse',
    text: 'Les pages sont lues en HTML et rendues dans un vrai navigateur aux tailles mobile 390 px et bureau 1280 px. Les preuves sociales (témoignages, notes, logos, embeds, chiffres) sont extraites avec leur position et une capture.',
  },
  {
    title: '3. Le score et les freins tombent de la grille v4',
    text: '23 critères répartis sur 7 piliers (Crédibilité de l’éditeur, Témoignages et avis, Qualité du service, Cookies et vie privée, Sécurité et données, Mise en page secondaire). Un critère non mesurable est marqué « non mesuré » : il ne rapporte ni ne retire de point et sort du potentiel récupérable.',
  },
  {
    title: '4. Vous agissez, puis vous relancez',
    text: 'Chaque frein affiche son impact en points, une action concrète et sa preuve. Cochez « Marquer comme fait » : c’est enregistré. Relancez l’audit plus tard : le nouvel audit est comparé au précédent, pilier par pilier.',
  },
];

export default async function AppAidePage() {
  const t = await getT();
  return (
    <div className="cm-app__inner cm-stack--lg cm-stack">
      <header className="cm-stack" style={{ gap: 6 }}>
        <span className="cm-eyebrow">{t("Aide")}</span>
        <h1 className="cm-app__title">{t("Comment fonctionne l’audit Clairmark")}</h1>
        <p className="cm-muted" style={{ maxWidth: '64ch' }}>
          {t("L’essentiel en une page. Le rapport complet est toujours gratuit : score, sept piliers, 23 critères, preuves et plan d’action. Ce qui coûte de la ressource (plus de 3 sites, audits illimités, suivi automatique, comparatif concurrents, export PDF) est proposé sur l’offre Pro (19 € HT / mois) et l’offre Agence (79 € HT / mois), HT, TVA ajoutée au paiement. L’offre Agence ajoute jusqu’à 10 sites clients et les rapports à votre marque. Paiement sécurisé par Whop, résiliable, sans engagement. Pour la grille complète, consultez la")}{' '}
          <Link href="/methode">{t("méthode publique")}</Link>.
        </p>
      </header>

      <ol className="cm-helpsteps">
        {STEPS.map((step) => (
          <li key={step.title} className="cm-panel">
            <h2 className="cm-h3">{t(step.title)}</h2>
            <p className="cm-small cm-muted">{t(step.text)}</p>
          </li>
        ))}
      </ol>

      <div className="cm-grid cm-grid--2">
        <section className="cm-panel cm-stack" style={{ gap: 8 }}>
          <h2 className="cm-h3">{t("Ce que « Marquer comme fait » change")}</h2>
          <p className="cm-small cm-muted">
            {t("La case est liée à votre site et au critère : elle est stockée en base, survit au rechargement, à la reconnexion et à une relance (un critère toujours en échec reste coché avec sa date de cochage ; un critère réussi sort de la liste). Elle ne modifie jamais le score : seul un nouvel audit mesure les progrès réels.")}{' '}</p>
        </section>
        <section className="cm-panel cm-stack" style={{ gap: 8 }}>
          <h2 className="cm-h3">{t("Un seul audit en cours par site")}</h2>
          <p className="cm-small cm-muted">
            {t("Le bouton « Relancer l’audit » se désactive pendant la relance et affiche la progression réelle : lecture, rendu, analyse, rapport. Un second clic pendant l’analyse est refusé.")}{' '}</p>
        </section>
        <section className="cm-panel cm-stack" style={{ gap: 8 }}>
          <h2 className="cm-h3">{t("Rapport public, badge et SVG")}</h2>
          <p className="cm-small cm-muted">
            {t("Le rapport public reste consultable par son lien daté. Le badge et son SVG sont neutres et non modifiables ; copiez le code fourni pour l’afficher sur votre site. Passé 90 jours, le badge indique « à actualiser ».")}{' '}</p>
        </section>
        <section className="cm-panel cm-stack" style={{ gap: 8 }}>
          <h2 className="cm-h3">{t("Historique et comparaison honnête")}</h2>
          <p className="cm-small cm-muted">
            {t("La courbe reprend chaque score daté. La comparaison ne porte que sur les critères présents dans les deux audits et dans la grille en vigueur. Un critère disparu de la grille n’est jamais comparé.")}{' '}</p>
        </section>
      </div>

      <p className="cm-small cm-muted">
        {t("Une question ?")}{' '}<Link href="/contact">{t("Écrivez-nous")}</Link> {t("ou retournez à")}{' '}<Link href="/app">{t("Mes sites")}</Link>.
      </p>
    </div>
  );
}
