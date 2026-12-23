'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';
import { buttonClass } from './Button';

const PRIMARY_NAV = [
  { href: '/methode', label: 'Méthode' },
  { href: '/fonctionnalites', label: 'Fonctionnalités' },
  { href: '/tarifs', label: 'Tarifs' },
  { href: '/aide', label: 'Aide' },
] as const;

const SECONDARY_NAV = [
  { href: '/agences', label: 'Agences' },
  { href: '/ressources', label: 'Ressources' },
  { href: '/a-propos', label: 'À propos' },
  { href: '/contact', label: 'Contact' },
  { href: '/statut', label: 'Statut' },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="cm-header">
      <div className="cm-container cm-header__inner">
        <Logo href="/" size="md" />

        <nav className="cm-header__desktop" aria-label="Navigation principale">
          {PRIMARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="cm-nav-link"
              aria-current={isCurrent(item.href) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
          <Link href="/connexion" className="cm-nav-link" aria-current={isCurrent('/connexion') ? 'page' : undefined}>
            Connexion
          </Link>
          <Link href="/audit" className={buttonClass('primary', 'sm')} style={{ marginLeft: 8 }}>
            Auditer mon site
          </Link>
        </nav>

        <button
          type="button"
          className="cm-nav-toggle"
          aria-expanded={open}
          aria-controls="menu-mobile"
          onClick={() => setOpen((value) => !value)}
        >
          <span className="cm-nav-toggle__bars" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          Menu
        </button>
      </div>

      {open ? (
        <div id="menu-mobile" className="cm-container cm-mobile-panel">
          <nav className="cm-mobile-nav" aria-label="Navigation mobile">
            {PRIMARY_NAV.map((item) => (
              <Link key={item.href} href={item.href} aria-current={isCurrent(item.href) ? 'page' : undefined}>
                {item.label}
              </Link>
            ))}
            <Link href="/connexion" aria-current={isCurrent('/connexion') ? 'page' : undefined}>
              Connexion
            </Link>
            <Link href="/audit" className={buttonClass('primary', 'md')} style={{ marginTop: 10 }}>
              Auditer mon site
            </Link>
            <div className="cm-mobile-nav__group">
              {SECONDARY_NAV.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

const FOOTER_COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: 'Produit',
    links: [
      { href: '/fonctionnalites', label: 'Fonctionnalités' },
      { href: '/fonctionnalites/score', label: 'Score sur 100' },
      { href: '/fonctionnalites/badge', label: 'Badge public' },
      { href: '/fonctionnalites/suivi', label: 'Suivi des progrès' },
      { href: '/fonctionnalites/concurrents', label: 'Concurrents' },
      { href: '/tarifs', label: 'Tarifs' },
      { href: '/agences', label: 'Offre agences' },
      { href: '/methode', label: 'Méthode et grille v2' },
    ],
  },
  {
    title: 'Ressources',
    links: [
      { href: '/ressources/blog', label: 'Blog' },
      { href: '/ressources/guides', label: 'Guides' },
      { href: '/ressources/nouveautes', label: 'Nouveautés' },
      { href: '/aide', label: 'Centre d’aide' },
      { href: '/developpeurs', label: 'Développeurs' },
      { href: '/statut', label: 'Statut du service' },
    ],
  },
  {
    title: 'Clairmark',
    links: [
      { href: '/a-propos', label: 'À propos' },
      { href: '/contact', label: 'Contact' },
      { href: '/exemple-de-rapport', label: 'Exemple de rapport' },
      { href: '/audit', label: 'Auditer mon site' },
      { href: '/connexion', label: 'Connexion' },
      { href: '/inscription', label: 'Créer un compte' },
    ],
  },
  {
    title: 'Légal',
    links: [
      { href: '/legal/mentions', label: 'Mentions légales' },
      { href: '/legal/cgu', label: 'Conditions d’utilisation' },
      { href: '/legal/cgv', label: 'Conditions de vente' },
      { href: '/legal/confidentialite', label: 'Confidentialité' },
      { href: '/legal/cookies', label: 'Cookies' },
      { href: '/legal/sous-traitants', label: 'Sous-traitants' },
      { href: '/legal/retrait', label: 'Contestation et retrait' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="cm-footer">
      <div className="cm-container">
        <div className="cm-footer__grid">
          <div className="cm-stack" style={{ gap: 8, maxWidth: 300 }}>
            <Logo href="/" size="sm" />
            <p>Voyez ce qui freine la confiance, puis prouvez vos progrès. Chaque constat cite sa source.</p>
            <p className="cm-tnum">Grille v2 · 23.12.2026</p>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} className="cm-footer__col" aria-label={column.title}>
              <span className="cm-footer__title">{column.title}</span>
              {column.links.map((link) => (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <div className="cm-footer__bottom">
          <p>
            © {new Date().getFullYear()} Clairmark, service édité en France par Lucas Ferreira-Costa, particulier. Scores
            indicatifs, datés et non modifiables par les sites audités. Clairmark n’est ni un organisme de certification ni
            un cabinet d’audit légal. Contact :{' '}
            <a href="mailto:fcostalulu@gmail.com">fcostalulu@gmail.com</a>.
          </p>
          <p>
            <Link href="/legal/mentions">Informations légales</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div id="haut">
      <a className="cm-skip-link" href="#contenu">
        Aller au contenu
      </a>
      <SiteHeader />
      <main id="contenu">{children}</main>
      <SiteFooter />
    </div>
  );
}
