import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';

export const metadata: Metadata = {
  title: 'Accès refusé',
  description: 'Cette page est réservée à un accès autorisé. Voici comment retrouver votre chemin sur Clairmark.',
  robots: { index: false, follow: true },
};

export default function AccessDeniedPage() {
  return (
    <SiteShell>
      <div className="cm-container cm-narrow">
        <PageHead
          eyebrow="Erreur 403"
          title="Accès refusé"
          lede="Cette page est réservée à un accès autorisé, et vous n’avez pas les droits nécessaires pour l’ouvrir. C’est le cas, par exemple, des futurs espaces clients et des pages d’administration : ils ne sont pas ouverts au public."
        />
      </div>
      <section className="cm-section cm-section--tight">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <Card className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Que faire maintenant</h2>
            <ul className="cm-list">
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Si vous cherchiez un rapport public, vérifiez son adresse : elle ressemble à{' '}
                  <code className="cm-inline-code">/rapport/aud_…</code>.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Si vous suiviez un lien de votre espace client, votre session a peut-être expiré :{' '}
                  <Link href="/connexion">reconnectez-vous</Link>.
                </span>
              </li>
              <li className="cm-list__item">
                <span className="cm-list__dash" aria-hidden="true">
                  —
                </span>
                <span>
                  Si vous pensez avoir été redirigé par erreur, écrivez-nous via la <Link href="/contact">page contact</Link>.
                </span>
              </li>
            </ul>
            <div className="cm-row">
              <Link href="/" className={buttonClass('primary')}>
                Retour à l’accueil
              </Link>
              <Link href="/audit" className={buttonClass('secondary')}>
                Auditer mon site
              </Link>
              <Link href="/exemple-de-rapport" className={buttonClass('ghost')}>
                Voir un exemple de rapport
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
