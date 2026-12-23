import Link from 'next/link';
import { Logo } from './Logo';
import { buttonClass } from './Button';

export function SiteHeader() {
  return (
    <header className="cm-header">
      <div className="cm-container cm-header__inner">
        <Logo href="/" size="md" />
        <nav className="cm-header__nav" aria-label="Navigation principale">
          <Link href="/exemple-de-rapport" className="cm-nav-link">
            Exemple de rapport
          </Link>
          <Link href="/audit" className={buttonClass('primary', 'sm')}>
            Auditer mon site
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="cm-footer">
      <div className="cm-container cm-footer__inner">
        <div className="cm-stack" style={{ gap: 8, maxWidth: 420 }}>
          <Logo href="/" size="sm" />
          <p>
            Voyez ce qui freine la confiance, puis prouvez vos progrès. Chaque constat cite sa source.
          </p>
          <p className="cm-tnum">Grille v1 · 22.12.2026</p>
        </div>
        <nav className="cm-footer__links" aria-label="Liens utiles">
          <Link href="/audit">Auditer mon site</Link>
          <Link href="/exemple-de-rapport">Exemple de rapport</Link>
          <a href="#haut">Haut de page</a>
        </nav>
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
