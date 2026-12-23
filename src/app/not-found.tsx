import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { SiteShell } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'Page introuvable',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <SiteShell>
      <section className="cm-section">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 12 }}>
            <span className="cm-eyebrow">Erreur 404 · page introuvable</span>
            <h1 className="cm-h1" style={{ fontSize: 'clamp(2rem, 5vw, 2.75rem)' }}>
              Cette page n’existe pas ou plus
            </h1>
            <p className="cm-lede">
              Le lien est peut-être incomplet, l’adresse mal recopiée, ou l’audit correspondant n’a pas été trouvé. Voici les
              chemins les plus utiles pour reprendre la main.
            </p>
          </div>
          <Card className="cm-stack" style={{ gap: 12 }}>
            <div className="cm-row">
              <Link href="/audit" className={buttonClass('primary')}>
                Auditer mon site
              </Link>
              <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
                Voir un exemple de rapport
              </Link>
              <Link href="/" className={buttonClass('ghost')}>
                Retour à l’accueil
              </Link>
            </div>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Vous cherchiez un rapport ? Son adresse ressemble à <code className="cm-inline-code">/rapport/aud_…</code> et
                  se retrouve dans l’historique de votre navigateur ou dans l’e-mail de fin d’audit s’il vous a été communiqué.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Vous cherchiez une réponse pratique ? Le <Link href="/aide">centre d’aide</Link> regroupe huit articles courts,
                  et la <Link href="/methode">méthode</Link> détaille la grille et la procédure de contestation.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Vous cherchiez une page du site ? <Link href="/fonctionnalites">Fonctionnalités</Link>,{' '}
                  <Link href="/tarifs">Tarifs</Link>, <Link href="/ressources">Ressources</Link>,{' '}
                  <Link href="/statut">Statut</Link> et <Link href="/contact">Contact</Link> sont accessibles depuis l’en-tête et
                  le pied de page.
                </span>
              </li>
            </ul>
          </Card>
          <p className="cm-small cm-muted">
            Un lien de ce site mène à une page introuvable ? Signalez-le via la <Link href="/contact">page contact</Link> : c’est
            un vrai bug, nous le corrigeons.
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
