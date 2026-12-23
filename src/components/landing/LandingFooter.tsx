import Link from 'next/link';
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

export function LandingFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-footer__top">
          <div className="lp-footer__brand">
            <Logo href="/" size="md" />
            <p>Un score sur 100 pour la crédibilité de votre site SaaS. Chaque point cite sa source.</p>
          </div>
          <div className="lp-footer__cols">
            {COLUMNS.map((column) => (
              <nav key={column.title} className="lp-footer__col" aria-label={column.title}>
                <span className="lp-footer__title">{column.title}</span>
                {column.links.map((link) => (
                  <Link key={link.href} href={link.href}>
                    {link.label}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
        </div>
        <div className="lp-footer__bottom">
          <p>
            © {new Date().getFullYear()} Clairmark, service édité en France par Paul Dumas, particulier. Scores
            indicatifs, datés et non modifiables par les sites audités. Clairmark n’est ni un organisme de certification ni un
            cabinet d’audit légal. Contact : <a href="mailto:fcostalulu@gmail.com">fcostalulu@gmail.com</a>.
          </p>
          <p>
            <Link href="/legal/mentions">Informations légales</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
