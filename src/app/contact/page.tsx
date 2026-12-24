import { getI18n, getT } from '@/i18n/server';
import type { Metadata } from 'next';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { Card } from '@/components/Card';
import { ContactForm } from '@/components/ContactForm';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';

import { pageMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata({
  title: t("Contact"),
  description:
    t("Écrire à Clairmark : question générale, offre agence, contestation d’un score, données personnelles ou facturation. Également par e-mail à fcostalulu@gmail.com."),
  path: '/contact',
  updated: '2026-12-23',
  locale,
});
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ objet?: string; site?: string }>;
}) {
  const t = await getT();
  const params = await searchParams;
  const defaultSite = typeof params.site === 'string' ? params.site.slice(0, 200) : '';

  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Contact' }]}
          path="/contact"
          eyebrow={t("Contact")}
          title={t("Écrivez-nous, on vous répond")}
          lede={t("Une question sur un score, l’offre agence, vos données ou les offres Pro et Agence ? Remplissez ce formulaire ou écrivez directement à fcostalulu@gmail.com. Votre demande est enregistrée, et Paul Dumas, éditeur de Clairmark, y répond en général sous deux jours ouvrés.")}
          compact
        />
      </div>

      <section className="cm-section cm-section--tight" aria-label={t("Formulaire de contact")}>
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 24, alignItems: 'start' }}>
            <Card className="cm-stack" style={{ gap: 12 }}>
              <p className="cm-small cm-muted">
                {t("Par e-mail :")}{' '}<a href="mailto:fcostalulu@gmail.com">fcostalulu@gmail.com</a>
              </p>
              <ContactForm defaultSubject={params.objet} defaultSite={defaultSite} />
            </Card>

            <div className="cm-stack" style={{ gap: 16 }}>
              <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
                <h2 className="cm-h3">{t("Ce qui se passe après l’envoi")}</h2>
                <ol className="cm-step-list">
                  <li>
                    <span>
                      <strong>{t("Votre demande est enregistrée")}</strong> {t("dans notre base, avec une référence du type")}{' '}<code>dem_…</code>{' '}
                      {t("et la date d’envoi. Rien n’est perdu.")}{' '}</span>
                  </li>
                  <li>
                    <span>
                      <strong>{t("Aucun e-mail automatique n’est envoyé pour l’instant.")}</strong> {t("Nous n’avons pas encore branché de service d’envoi : c’est écrit noir sur blanc plutôt que de vous promettre un accusé de réception qui n’arrivera pas.")}{' '}</span>
                  </li>
                  <li>
                    <span>
                      <strong>{t("Paul Dumas lit la demande directement")}</strong> {t("et répond à l’adresse e-mail indiquée, en général sous deux jours ouvrés (jours fériés exclus).")}{' '}</span>
                  </li>
                </ol>
              </Card>
              <Card className="cm-stack" style={{ gap: 10 }}>
                <h2 className="cm-h3">{t("Vous cherchez peut-être déjà la réponse")}</h2>
                <ul className="cm-list">
                  <li className="cm-list__item">
                    <span className="cm-list__dash" aria-hidden="true">
                      —
                    </span>
                    <span>
                      <Link href="/aide">{t("Centre d’aide")}</Link> {t(": huit articles courts (audit, score, badge, contestation, données, facturation).")}{' '}</span>
                  </li>
                  <li className="cm-list__item">
                    <span className="cm-list__dash" aria-hidden="true">
                      —
                    </span>
                    <span>
                      <Link href="/legal/retrait">{t("Contestation et retrait")}</Link> {t(": la procédure complète pour faire vérifier un score ou demander un retrait.")}{' '}</span>
                  </li>
                  <li className="cm-list__item">
                    <span className="cm-list__dash" aria-hidden="true">
                      —
                    </span>
                    <span>
                      <Link href="/legal/confidentialite">{t("Confidentialité")}</Link> {t(": ce que deviennent votre nom, votre e-mail et votre message.")}{' '}</span>
                  </li>
                </ul>
              </Card>
              <p className="cm-small cm-muted">
                {t("Nous n’ajoutons personne à une liste de prospection. Votre adresse ne sert qu’à répondre à cette demande, sauf si vous nous demandez explicitement autre chose.")}{' '}</p>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
