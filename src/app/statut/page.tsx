import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Statut du service"),
  description:
    t("État simple et honnête de Clairmark : ce qui fonctionne, ce qui n’est pas encore ouvert, et les limites connues du service."),
  path: '/statut',
  updated: '2026-12-23',
  locale,
});
}

const COMPONENTS = [
  { name: 'Site public (pages, méthode, ressources, aide)', state: 'operational', detail: 'Disponible en permanence.' },
  { name: 'Moteur d’audit et calcul du score', state: 'operational', detail: 'Disponible, limité à 5 audits par heure et par adresse IP.' },
  { name: 'Rapports publics et badges SVG', state: 'operational', detail: 'Disponible. Un badge signale « à actualiser » après 90 jours.' },
  { name: 'Formulaire de contact', state: 'operational', detail: 'Les demandes sont enregistrées et lues par l’éditeur. Aucun e-mail automatique n’est envoyé ; contact direct à fcostalulu@gmail.com.' },
  { name: 'Comptes, e-mails et espaces clients', state: 'operational', detail: 'Création de compte par e-mail ou Google, connexion, espace client, plan d’action, historique et mot de passe oublié disponibles. Les e-mails de récupération passent par Supabase Auth.' },
  { name: 'Paiement en ligne et abonnements', state: 'operational', detail: 'Offres Pro et Agence payables via Whop : 19 € et 79 € HT par mois (HT, TVA ajoutée au paiement), résiliable, sans engagement.' },
  { name: 'Suivi des progrès et comparaison concurrents', state: 'partial', detail: 'Historique et comparaison par pilier disponibles ; fonctions avancées en cours de déploiement.' },
  { name: 'Offre agence (multi-sites, marque blanche)', state: 'partial', detail: 'Souscription Agence disponible sur /tarifs ; fonctions multi-sites et marque blanche en cours de déploiement.' },
  { name: 'API publique', state: 'soon', detail: 'À l’étude. Aucune clé ni endpoint public n’est disponible.' },
];

export default async function StatusPage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: t('Accueil') }, { label: t('Statut') }]}
          path="/statut"
          updated="2026-12-23"
          eyebrow={t("Statut du service")}
          title={t("Ce qui marche, ce qui n’est pas encore ouvert")}
          lede={t("Cette page est mise à jour à la main, à chaque changement notable. Ce n’est pas une supervision en temps réel : elle dit l’état prévu du service, pas la latence d’une requête à l’instant où vous lisez.")}
          compact
        >
          <div className="cm-row">
            <Link href="/contact?objet=question-generale" className={buttonClass('secondary')}>
              {t("Signaler un problème")}{' '}</Link>
            <Link href="/ressources/nouveautes" className={buttonClass('ghost')}>
              {t("Voir les nouveautés →")}{' '}</Link>
          </div>
          <p className="cm-small cm-muted" style={{ marginTop: 12 }}>
            {t("Service édité en France par Paul Dumas, particulier. Contact :")}{' '}
            <a href="mailto:fcostalulu@gmail.com">fcostalulu@gmail.com</a> ·{' '}
            <Link href="/legal/mentions">{t("Mentions légales")}</Link> · <Link href="/legal/sous-traitants">{t('Sous-traitants')}</Link>.
          </p>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label={t("État des composants")}>
        <div className="cm-container cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 0, padding: 0, overflow: 'hidden' }}>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <caption className="cm-visually-hidden">{t("État des composants de Clairmark")}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('Composant')}</th>
                    <th scope="col">{t("État")}</th>
                    <th scope="col">{t("Détail")}</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPONENTS.map((item) => (
                    <tr key={item.name}>
                      <td>
                        <strong>{t(item.name)}</strong>
                      </td>
                      <td>
                        <span className={`cm-pill ${item.state === 'operational' ? 'cm-pill--ok' : 'cm-pill--outline'}`}>
                          {item.state === 'operational' ? t("Opérationnel") : item.state === 'partial' ? t("Partiel") : t("Pas encore ouvert")}
                        </span>
                      </td>
                      <td>{t(item.detail)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h2 className="cm-h3">{t("Limites connues")}</h2>
              <ul className="cm-list">
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    {t("Un audit peut échouer : site inaccessible, robots.txt qui interdit la lecture, délai dépassé ou page trop lourde. La raison est toujours affichée, et la")}{' '}<Link href="/audit-impossible">{t("page d’aide dédiée")}</Link>{' '}
                    {t("explique quoi faire.")}{' '}</span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    {t("Les limites par défaut sont de 5 audits par heure et par adresse IP, et d’un audit par domaine toutes les 30 minutes. Elles protègent le service et évitent de solliciter les sites audités.")}{' '}</span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    {t("Les libellés et textes du rapport sont en français uniquement, et le moteur lit le HTML public sans exécuter le JavaScript des pages.")}{' '}</span>
                </li>
                <li className="cm-list__item">
                  <span className="cm-list__dash" aria-hidden="true">
                    —
                  </span>
                  <span>
                    {t("La grille en vigueur est")}{' '}{t(GRID_LABEL)}{t(". Les audits plus anciens restent attachés à la version qui les a produits.")}{' '}</span>
                </li>
              </ul>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h2 className="cm-h3">{t("Comment nous prévenir")}</h2>
              <p className="cm-muted">
                {t("Vous constatez une panne, un audit bloqué ou un rapport incohérent ? Envoyez-nous la référence de l’audit ou l’adresse du site via le formulaire de contact, sujet « Question générale » ou « Contestation d’un score ». Chaque demande est enregistrée et lue par Paul Dumas, éditeur de Clairmark. Vous pouvez aussi écrire à")}{' '}
                <a href="mailto:fcostalulu@gmail.com">fcostalulu@gmail.com</a>.
              </p>
              <p className="cm-muted">
                {t("Pour un problème de score précis, la procédure de contestation et de retrait est décrite dans")}{' '}
                <Link href="/legal/retrait">{t("Contestation et retrait")}</Link>.
              </p>
              <div className="cm-row">
                <Link href="/contact" className={buttonClass('primary')}>
                  {t("Écrire à Clairmark")}{' '}</Link>
              </div>
            </Card>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
