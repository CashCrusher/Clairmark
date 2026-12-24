'use client';


import { useT } from '@/i18n/client';
import { LocaleSwitcher } from './LocaleSwitcher';
import { splitLocalePath } from '@/i18n/config';
import { useEffect, useState } from 'react';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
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
  const t = useT();
  const [open, setOpen] = useState(false);
  const pathname = splitLocalePath(usePathname() || '/').path;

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

        <nav className="cm-header__desktop" aria-label={t("Navigation principale")}>
          <div className="cm-navpill">
            {PRIMARY_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="cm-nav-link"
                aria-current={isCurrent(item.href) ? 'page' : undefined}
              >
                {t(item.label)}
              </Link>
            ))}
          </div>
          <div className="cm-header__actions">
            <Link href="/connexion" className={buttonClass('soft', 'sm')} aria-current={isCurrent('/connexion') ? 'page' : undefined}>
              {t("Connexion")}{' '}</Link>
            <Link href="/audit" className={buttonClass('primary', 'sm')}>
              {t("Auditer mon site")}{' '}</Link>
          </div>
        </nav>

        <button
          type="button"
          className="cm-nav-toggle"
          aria-expanded={open}
          aria-controls="menu-mobile"
          aria-label={open ? t("Fermer le menu") : t("Ouvrir le menu")}
          onClick={() => setOpen((value) => !value)}
        >
          <span className={`cm-nav-toggle__bars${open ? ' is-open' : ''}`} aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="cm-nav-toggle__label">Menu</span>
        </button>
      </div>

      {open ? (
        <div id="menu-mobile" className="cm-mobile-panel">
          <div className="cm-container">
            <nav className="cm-mobile-nav" aria-label={t("Navigation mobile")}>
              {PRIMARY_NAV.map((item) => (
                <Link key={item.href} href={item.href} aria-current={isCurrent(item.href) ? 'page' : undefined}>
                  {t(item.label)}
                </Link>
              ))}
              <Link href="/connexion" aria-current={isCurrent('/connexion') ? 'page' : undefined}>
                {t("Connexion")}{' '}</Link>
              <Link href="/audit" className={buttonClass('primary', 'md', true, 'cm-mobile-nav__cta')}>
                {t("Auditer mon site")}{' '}</Link>
              <div className="cm-mobile-nav__group">
                {SECONDARY_NAV.map((item) => (
                  <Link key={item.href} href={item.href} aria-current={isCurrent(item.href) ? 'page' : undefined}>
                    {t(item.label)}
                  </Link>
                ))}
              </div>
            </nav>
          </div>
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
      { href: '/methode', label: 'Méthode et grille v4' },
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
  const t = useT();
  return (
    <footer className="cm-footer">
      <div className="cm-container">
        <div className="cm-footer__top">
          <div className="cm-footer__brand">
            <Logo href="/" size="md" />
            <p className="cm-footer__tagline">
              {t("Voyez ce qui freine la confiance, puis prouvez vos progrès. Chaque constat cite sa source.")}{' '}</p>
            <p className="cm-footer__meta cm-tnum">{t("Grille v4 · 24.12.2026")}</p>
          </div>
          <div className="cm-footer__cols">
            {FOOTER_COLUMNS.map((column) => (
              <nav key={column.title} className="cm-footer__col" aria-label={t(column.title)}>
                <span className="cm-footer__title">{t(column.title)}</span>
                {column.links.map((link) => (
                  <Link key={link.href} href={link.href}>
                    {t(link.label)}
                  </Link>
                ))}
              </nav>
            ))}
          </div>
        </div>
        <div className="cm-footer__bottom">
          <p>
            © {new Date().getFullYear()} {t("Clairmark, service édité en France par Paul Dumas, particulier. Scores indicatifs, datés et non modifiables par les sites audités. Clairmark n’est ni un organisme de certification ni un cabinet d’audit légal. Contact :")}{' '}
            <a href="mailto:fcostalulu@gmail.com">fcostalulu@gmail.com</a>.
          </p>
          <div className="cm-footer__bottommeta">
            <p>
              <Link href="/legal/mentions">{t("Informations légales")}</Link>
            </p>
            <LocaleSwitcher />
          </div>
        </div>
      </div>
    </footer>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  return (
    <div id="haut">
      <a className="cm-skip-link" href="#contenu">
        {t("Aller au contenu")}{' '}</a>
      <SiteHeader />
      <main id="contenu">{children}</main>
      <SiteFooter />
    </div>
  );
}
