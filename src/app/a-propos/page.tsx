import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { JsonLd } from '@/components/JsonLd';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';
import { GRID_LABEL } from '@/lib/clairmark/grid-v4';
import { absoluteUrl, jsonLdOrganization, organizationId, pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("À propos"),
  description:
    t("Clairmark est un service indépendant édité en France par Paul Dumas, particulier, qui note la preuve sociale des sites SaaS avec une grille publique, datée et contestable."),
  path: '/a-propos',
  updated: '2026-12-23',
  locale,
});
}

const FACT_SHEET = [
  {
    label: 'Qui',
    value:
      'Clairmark, service édité en France par Paul Dumas, particulier. Aucune société n’est constituée ; aucun groupe ni fonds d’investissement n’est derrière le projet.',
  },
  {
    label: 'Quoi',
    value:
      'Un audit de la preuve sociale d’un site SaaS : 23 critères répartis sur 7 piliers pondérés, un score sur 100, un plan d’action daté, un rapport public et un badge daté.',
  },
  {
    label: 'Où',
    value:
      'Service édité en France, en français uniquement. La base et le stockage sont chez Supabase (région eu-west-1, Union européenne), l’application chez Vercel et les paiements chez Whop.',
  },
  {
    label: 'Depuis quand',
    value:
      'Site public et grille v1 en ligne le 22 décembre 2026 ; grilles v2 (23 décembre 2026) et v3 (23 décembre 2026) publiées, la v3 étant en vigueur. Le service est en phase d’essai public.',
  },
  {
    label: 'Contact',
    value: 'fcostalulu@gmail.com ou formulaire sur /contact — questions, offre agence, contestation, données personnelles et facturation.',
  },
  {
    label: 'Dernière mise à jour',
    value: '23 décembre 2026',
  },
];

export default async function AboutPage() {
  const t = await getT();
  return (
    <SiteShell>
      <JsonLd
        data={[
          jsonLdOrganization(),
          {
            '@context': 'https://schema.org',
            '@type': 'AboutPage',
            name: t("À propos de Clairmark"),
            url: absoluteUrl('/a-propos'),
            inLanguage: 'fr-FR',
            mainEntity: { '@id': organizationId() },
          },
        ]}
      />
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: t("À propos") }]}
          eyebrow={t("À propos")}
          path="/a-propos"
          updated="2026-12-23"
          title={t("Une mesure simple de la confiance affichée")}
          lede={t("Clairmark est un service indépendant édité en France par Paul Dumas, particulier. Il audite la preuve sociale des sites SaaS : 23 critères, un score sur 100, un plan d’action daté. Le service part d’un constat simple : beaucoup de sites demandent la confiance sans montrer grand-chose de vérifiable ; une grille publique et datée rend ces constats discutables.")}
        >
          <div className="cm-row">
            <Link href="/methode" className={buttonClass('primary')}>
              {t("Lire la méthode")}{' '}</Link>
            <Link href="/contact" className={buttonClass('secondary')}>
              {t("Nous écrire")}{' '}</Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-labelledby="faits-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 8 }}>
            <h2 id="faits-titre" className="cm-h2">
              {t("Clairmark en faits vérifiables")}{' '}</h2>
            <p className="cm-muted" style={{ maxWidth: '68ch' }}>
              {t("Les informations ci-dessous sont celles publiées et vérifiables sur le site. Tout ce qui n’est pas écrit ici n’est pas affirmé ailleurs.")}{' '}</p>
          </div>
          <Card className="cm-stack" style={{ gap: 0, padding: 0, overflow: 'hidden' }}>
            <dl>
              {FACT_SHEET.map((fact) => (
                <div
                  key={fact.label}
                  className="cm-between"
                  style={{
                    alignItems: 'baseline',
                    gap: 20,
                    padding: '14px 20px',
                    borderTop: '1px solid var(--cm-line)',
                    flexWrap: 'wrap',
                  }}
                >
                  <dt className="cm-eyebrow" style={{ margin: 0 }}>
                    {t(fact.label)}
                  </dt>
                  <dd className="cm-muted" style={{ margin: 0, maxWidth: '58ch' }}>
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="origine-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 10 }}>
              <h2 id="origine-titre" className="cm-h2">
                {t("Pourquoi Clairmark existe")}{' '}</h2>
              <p>
                {t("Les agences et les fondateurs passent des heures à discuter de « la crédibilité » d’une page d’accueil. Sans grille commune, ces discussions tournent souvent au goût personnel. Nous proposons une grille à 23 critères, chacun avec ses points, pour que la conversation porte sur des faits : ce qui est affiché, où, et depuis quand.")}{' '}</p>
              <p>
                {t("Le principe est de rester modeste. Un score sur 100 ne dit pas si votre produit est bon, ni si votre entreprise est honnête. Il dit ce que votre site montre de vérifiable sur la preuve sociale le jour de l’audit.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 10 }}>
              <h2 className="cm-h2">{t("Un service indépendant, en cours de lancement")}</h2>
              <p>
                {t("Clairmark est un projet indépendant édité en France par Paul Dumas, particulier. L’audit gratuit, le rapport public, le badge, les comptes clients, les e-mails de compte et le paiement des offres Pro et Agence (via Whop) fonctionnent. Certaines fonctions annexes annoncées sur /fonctionnalites restent en cours de développement.")}{' '}</p>
              <p>
                {t("Nous préférons le dire clairement plutôt que d’afficher une boutique qui ne débite personne. Chaque page du site indique ce qui est disponible, ce qui arrive, et ne promet rien d’autre.")}{' '}</p>
            </Card>
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="principes-titre">
        <div className="cm-container cm-stack--lg cm-stack">
          <h2 id="principes-titre" className="cm-h2">
            {t("Quatre principes qui tiennent le produit")}{' '}</h2>
          <div className="cm-grid cm-grid--2">
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">{t("Principe 1")}</span>
              <h3 className="cm-h3">{t("Un score qu’on ne peut pas acheter")}</h3>
              <p className="cm-muted">
                {t("Personne ne peut payer pour relever son score, ni pour retirer un constat. La seule façon de monter est de corriger son site, puis de relancer l’audit.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">{t("Principe 2")}</span>
              <h3 className="cm-h3">{t("Une grille publique et datée")}</h3>
              <p className="cm-muted">
                {t("La grille")}{' '}{GRID_LABEL} {t("est lisible par tous. Toute modification donne lieu à une nouvelle version, avec sa date et l’historique des changements.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">{t("Principe 3")}</span>
              <h3 className="cm-h3">{t("Le droit de contester")}</h3>
              <p className="cm-muted">
                {t("Un audit peut se tromper : un script mal lu, une page bloquée, un mauvais découpage. N’importe qui peut demander une vérification ou le retrait d’un rapport, selon une procédure écrite.")}{' '}</p>
            </Card>
            <Card className="cm-stack" style={{ gap: 8 }}>
              <span className="cm-pill">{t("Principe 4")}</span>
              <h3 className="cm-h3">{t("Pas de prospection automatique")}</h3>
              <p className="cm-muted">
                {t("Clairmark n’envoie pas d’e-mails commerciaux aux sites audités sans leur accord. Nous ne vendons pas de liste d’entreprises « mal notées ».")}{' '}</p>
            </Card>
          </div>
        </div>
      </section>

      <section className="cm-section cm-section--tight" aria-labelledby="limites-propos-titre">
        <div className="cm-container">
          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 id="limites-propos-titre" className="cm-h3">
              {t("Ce que Clairmark n’est pas")}{' '}</h2>
            <p>
              {t("Clairmark n’est ni un organisme de certification, ni un cabinet d’audit légal, ni un outil de génération de prospects. Nous ne délivrons pas de label de conformité et nous ne remplaçons ni un avocat pour vos mentions légales, ni une étude de conversion pour vos ventes. Un score élevé est un indice de clarté, pas une garantie de résultat.")}{' '}</p>
            <div className="cm-row">
              <Link href="/methode" className={buttonClass('secondary')}>
                {t("Voir ce que le score ne mesure pas")}{' '}</Link>
              <Link href="/exemple-de-rapport" className={buttonClass('ghost')}>
                {t("Lire un rapport d’exemple →")}{' '}</Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
