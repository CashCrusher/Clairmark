import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/Logo';

// Pages de compte : jamais indexées, liens suivis.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="cm-auth">
      <header className="cm-auth__top">
        <div className="cm-container cm-between">
          <Logo href="/" size="md" />
          <nav aria-label="Liens utiles" className="cm-row" style={{ gap: 6 }}>
            <Link href="/audit" className="cm-nav-link">
              Auditer un site
            </Link>
            <Link href="/" className="cm-nav-link">
              Retour au site
            </Link>
          </nav>
        </div>
      </header>
      <main id="contenu" className="cm-auth__main">
        <div className="cm-container cm-auth__grid">
          <section className="cm-auth__aside" aria-label="Clairmark">
            <span className="cm-eyebrow">Espace client</span>
            <p className="cm-auth__pitch">Suivez vos sites, corrigez vos freins, prouvez vos progrès.</p>
            <ul className="cm-list cm-auth__list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>Jusqu’à 3 sites suivis avec l’offre gratuite.</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>Un plan d’action daté, preuve et capture à l’appui.</span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>Historique des audits, points gagnés pilier par pilier.</span>
              </li>
            </ul>
            <p className="cm-small cm-muted">Offres Pro et Agence : paiement sécurisé par Whop, résiliable, sans engagement.</p>
          </section>
          <section className="cm-auth__panel">{children}</section>
        </div>
      </main>
    </div>
  );
}
