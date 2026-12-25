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
  title: t("Développeurs"),
  description:
    t("L’API publique de Clairmark est annoncée mais pas encore disponible. Ce qui est prévu : audits programmés, lecture des résultats, badges SVG et webhooks."),
  path: '/developpeurs',
  updated: '2026-12-23',
  locale,
});
}

const PLANNED = [
  {
    method: 'POST',
    path: '/v1/audits',
    title: 'Lancer un audit',
    body: 'Corps JSON { "url": "https://exemple.fr" }. Renvoie l’identifiant de l’audit et l’état initial. Même moteur, mêmes règles, même grille que le site.',
  },
  {
    method: 'GET',
    path: '/v1/audits/{id}',
    title: 'Lire un audit',
    body: 'Score, libellé, date, version de la grille, sous-scores, critères, preuves citées. Le même JSON servira à alimenter vos propres tableaux de bord.',
  },
  {
    method: 'GET',
    path: '/v1/audits/{id}/badge.svg',
    title: 'Récupérer le badge',
    body: 'Le SVG daté, identique à celui du site public. Non modifiable : il reflète l’audit enregistré.',
  },
  {
    method: 'POST',
    path: '/v1/webhooks',
    title: 'Recevoir un événement',
    body: 'Notification signée quand un audit est terminé ou en erreur, pour éviter le sondage répété.',
  },
];

export default async function DevelopersPage() {
  const t = await getT();
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: t("Développeurs") }]}
          path="/developpeurs"
          eyebrow={t("Développeurs · API à venir")}
          title={t("Une API publique est prévue, elle n’existe pas encore")}
          lede={t("Nous préférons l’écrire avant de publier une fausse documentation. Le site utilise déjà en interne les mêmes points d’entrée (audit, résultat, badge SVG). Une API publique, versionnée et documentée, sera ouverte plus tard, avec des clés et des quotas clairs.")}
          compact
        >
          <div className="cm-legal-banner" role="note">
            <span className="cm-dot cm-dot--teal" aria-hidden="true" />
            <p>
              <strong>{t("Rien n’est disponible aujourd’hui.")}</strong> {t("Pas de clé d’API, pas de bac à sable, pas de quota public. Les points d’entrée listés ci-dessous sont un projet, pas une offre.")}{' '}</p>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-labelledby="api-prevue-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="api-prevue-titre" className="cm-h2">
            {t("Ce qui est envisagé")}{' '}</h2>
          <div className="cm-grid cm-grid--2">
            {PLANNED.map((endpoint) => (
              <Card key={endpoint.path} className="cm-stack" style={{ gap: 8 }}>
                <div className="cm-row" style={{ gap: 8 }}>
                  <span className="cm-pill">{endpoint.method}</span>
                  <code className="cm-inline-code">{endpoint.path}</code>
                </div>
                <h3 className="cm-h3">{t(endpoint.title)}</h3>
                <p className="cm-muted">{t(endpoint.body)}</p>
              </Card>
            ))}
          </div>
          <p className="cm-small cm-muted">
            {t("Ces chemins, formats et noms de champs peuvent encore changer avant l’ouverture. Aucun engagement de compatibilité n’est pris sur cette page.")}{' '}</p>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="widget-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="widget-titre" className="cm-h2">
            Widget auto-actualisé (offres Pro et Agence)
          </h2>
          <p className="cm-muted">
            Un badge qui suit automatiquement le dernier audit terminé du site. Le client colle le code une seule fois ; le widget
            affiche toujours le score le plus récent, sans modifier le site hôte.
          </p>
          <Card className="cm-stack" style={{ gap: 8 }}>
            <code className="cm-inline-code">{`<link rel="preconnect" href="https://clairmark-beta.vercel.app"><script src="https://clairmark-beta.vercel.app/widget.js" data-site="st_7f3a9c" data-theme="auto" data-format="compact" async></script>`}</code>
            <p className="cm-small cm-muted">
              Le script affiche immédiatement le score gardé en cache local (localStorage, 24 h) puis vérifie l’ETag en arrière-plan
              toutes les 15 minutes et au retour sur l’onglet. Aucun cookie. Si l’audit a plus de 90 jours, il affiche
              « À actualiser ». Site à CSP stricte : autorisez <code className="cm-inline-code">script-src</code> et{' '}
              <code className="cm-inline-code">connect-src</code> sur https://clairmark-beta.vercel.app (aucun eval, aucun script inline).
            </p>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="api-principes-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="api-principes-titre" className="cm-h2">
            {t("Les règles que l’API respectera")}{' '}</h2>
          <div className="cm-grid cm-grid--3">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">{t("Même grille, mêmes limites")}</h3>
              <p className="cm-muted">
                {t("Un audit par API passera par le même moteur et la même grille que le site (")}{GRID_LABEL}{t("). Les garde-fous restent : sites publics uniquement, pas d’adresses internes, pas de contournement de robots.txt.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">{t("Clés révocables et quotas")}</h3>
              <p className="cm-muted">
                {t("Authentification par clé propre à chaque compte, avec un quota affiché et des réponses 429 explicites. Pas de clé partagée ni de revente d’accès.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <h3 className="cm-h3">{t("Erreurs lisibles")}</h3>
              <p className="cm-muted">
                {t("Les codes d’erreur du moteur sont déjà stables (URL invalide, adresse interne refusée, robots interdit, délai dépassé…). L’API les reprendra tels quels, avec un message en français.")}{' '}</p>
            </Card>
          </div>

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">{t("Un cas d’usage précis à nous soumettre ?")}</h2>
            <p>
              {t("Dites-nous ce que vous voudriez automatiser : audits programmés d’un portefeuille de sites, lecture des scores dans votre outil, badges à intégrer dans un CMS. Les demandes reçues orienteront les priorités de l’API.")}{' '}</p>
            <div className="cm-row">
              <Link href="/contact?objet=partenariat" className={buttonClass('primary')}>
                {t("Décrire votre besoin")}{' '}</Link>
              <Link href="/methode" className={buttonClass('secondary')}>
                {t("Lire la grille et les critères")}{' '}</Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
