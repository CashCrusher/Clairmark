import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHead } from '@/components/PageHead';
import { SiteShell } from '@/components/SiteHeader';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Audit impossible',
  description:
    'Pourquoi un audit Clairmark peut échouer et comment corriger la situation : site inaccessible, robots.txt, délai dépassé, page trop lourde, contenu non HTML.',
  path: '/audit-impossible',
  updated: '2026-12-23',
});

const REASONS: { title: string; body: string }[] = [
  {
    title: 'Le site est inaccessible',
    body: 'Le serveur n’a pas répondu, a refusé la connexion ou renvoie une adresse introuvable. Vérifiez que l’adresse existe, sans espace ni faute de frappe, et qu’elle est joignable depuis un navigateur.',
  },
  {
    title: 'Le robots.txt interdit la lecture',
    body: 'Clairmark respecte le fichier robots.txt. Si le site interdit l’exploration de l’accueil ou des pages analysées, l’audit s’arrête au lieu de passer en force.',
  },
  {
    title: 'Le délai est dépassé',
    body: 'Le site a mis trop de temps à répondre. Réessayez plus tard : le serveur était peut-être surchargé ou en cours de redémarrage.',
  },
  {
    title: 'La page est trop lourde ou n’est pas du HTML',
    body: 'Seules les pages HTML publiques sont analysées, dans une taille limitée. Un fichier PDF, une image ou une page de plusieurs mégaoctets ne peut pas être noté.',
  },
  {
    title: 'L’adresse est interne ou refusée',
    body: 'Les adresses locales, les adresses IP privées et les schémas autres que http(s) sont refusés par sécurité. Clairmark n’audite que des sites publics.',
  },
  {
    title: 'Trop de redirections',
    body: 'La page renvoie vers une autre adresse, qui redirige encore, et ainsi de suite. Indiquez l’adresse finale de votre site plutôt que l’ancienne.',
  },
];

export default function AuditImpossiblePage() {
  return (
    <SiteShell>
      <div className="cm-container">
        <PageHead
          breadcrumb={[{ href: '/', label: 'Accueil' }, { label: 'Audit impossible' }]}
          path="/audit-impossible"
          eyebrow="Aide · audit impossible"
          title="Votre audit n’a pas pu aboutir"
          lede="Cela arrive, et ce n’est pas grave. Un audit échoue pour une raison précise, toujours indiquée sur la page de l’audit. Voici les causes les plus fréquentes et ce qu’il faut faire dans chaque cas."
        >
          <div className="cm-row">
            <Link href="/audit" className={buttonClass('primary', 'lg')}>
              Réessayer avec une autre adresse
            </Link>
            <Link href="/contact?objet=question-generale" className={buttonClass('secondary')}>
              Signaler un problème
            </Link>
          </div>
        </PageHead>
      </div>

      <section className="cm-section cm-section--tight" aria-label="Causes fréquentes">
        <div className="cm-container cm-stack--lg cm-stack">
          <div className="cm-grid cm-grid--2">
            {REASONS.map((reason) => (
              <Card key={reason.title} className="cm-stack" style={{ gap: 8 }}>
                <h2 className="cm-h3">{reason.title}</h2>
                <p className="cm-muted">{reason.body}</p>
              </Card>
            ))}
          </div>

          <Card tone="mint" flat className="cm-stack" style={{ gap: 10 }}>
            <h2 className="cm-h3">Bon à savoir</h2>
            <p>
              Un audit échoué n’est pas compté comme un audit réussi dans votre limite, mais il compte dans la protection contre
              les abus. Si vous relancez plusieurs fois le même domaine en peu de temps, attendez le délai indiqué (30 minutes
              par défaut). Et si le site est le vôtre et bloque le robots.txt, c’est à vous de décider si vous voulez l’ouvrir
              aux robots : Clairmark ne contournera pas votre choix.
            </p>
            <div className="cm-row">
              <Link href="/aide/lancer-un-audit" className={buttonClass('secondary')}>
                Comment lancer un audit
              </Link>
              <Link href="/statut" className={buttonClass('ghost')}>
                Voir le statut du service →
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
