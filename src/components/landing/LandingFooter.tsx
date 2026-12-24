import { getT } from '@/i18n/server';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { Logo } from '../Logo';

/** Pied de page de la landing : logo, une phrase, colonnes Produit, Aide, Légal. */
const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: 'Produit',
    links: [
      { href: '/fonctionnalites', label: 'Fonctionnalités' },
      { href: '/methode', label: 'Méthode et grille v3' },
      { href: '/tarifs', label: 'Tarifs' },
      { href: '/exemple-de-rapport', label: 'Exemple de rapport' },
    ],
  },
  {
    title: 'Aide',
    links: [
      { href: '/aide', label: 'Centre d’aide' },
      { href: '/contact', label: 'Contact' },
      { href: '/statut', label: 'Statut du service' },
    ],
  },
  {
    title: 'Légal',
    links: [
      { href: '/legal/mentions', label: 'Mentions légales' },
      { href: '/legal/cgv', label: 'Conditions de vente' },
      { href: '/legal/confidentialite', label: 'Confidentialité' },
      { href: '/legal/cookies', label: 'Cookies' },
      { href: '/legal/retrait', label: 'Contestation et retrait' },
    ],
  },
];

export async function LandingFooter() {
  const t = await getT();
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-footer__top">
          <div className="lp-footer__brand">
            <Logo href="/" size="md" />
            <p>{t("Un score sur 100 pour la crédibilité de votre site SaaS. Chaque point cite sa source.")}</p>
          </div>
          <div className="lp-footer__cols">
            {COLUMNS.map((column) => (
              <nav key={column.title} className="lp-footer__col" aria-label={t(column.title)}>
                <span className="lp-footer__title">{t(column.title)}</span>
                {column.links.map((link) => (
                  <Link key={link.href} href={link.href}>
                    {t(link.label)}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
        </div>
        <div className="lp-footer__bottom">
          <p>
            © {new Date().getFullYear()} {t("Clairmark, service édité en France par Paul Dumas, particulier. Scores indicatifs, datés et non modifiables par les sites audités. Clairmark n’est ni un organisme de certification ni un cabinet d’audit légal. Contact :")}{' '}<a href="mailto:fcostalulu@gmail.com">fcostalulu@gmail.com</a>.
          </p>
          <p>
            <LocaleSwitcher />{' '}
            <Link href="/legal/mentions">{t("Informations légales")}</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
