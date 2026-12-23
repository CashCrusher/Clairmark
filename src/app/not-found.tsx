import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { SiteShell } from '@/components/SiteHeader';

export default function NotFound() {
  return (
    <SiteShell>
      <section className="cm-section">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 12 }}>
            <span className="cm-eyebrow">Page introuvable</span>
            <h1 className="cm-h1" style={{ fontSize: 'clamp(2rem, 5vw, 2.75rem)' }}>
              Cette page n’existe pas ou plus
            </h1>
            <p className="cm-lede">
              Le lien est peut-être incomplet, ou l’audit correspondant n’a pas été trouvé. Vous pouvez lancer un nouvel audit ou
              consulter l’exemple de rapport.
            </p>
          </div>
          <Card className="cm-row">
            <Link href="/audit" className={buttonClass('primary')}>
              Auditer mon site
            </Link>
            <Link href="/exemple-de-rapport" className={buttonClass('secondary')}>
              Voir un exemple de rapport
            </Link>
            <Link href="/" className={buttonClass('ghost')}>
              Retour à l’accueil
            </Link>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
