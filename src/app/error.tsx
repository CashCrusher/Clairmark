'use client';


import { useT } from '@/i18n/client';
import { useEffect } from 'react';
import { LocalizedLink as Link } from '@/components/LocalizedLink';
import { Button, buttonClass } from '@/components/Button';
import { Card } from '@/components/Card';
import { SiteShell } from '@/components/SiteHeader';

/** Frontière d'erreur de l'application : affichée à la place d'une page en cas de panne (HTTP 500). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    console.error('[clairmark] erreur de page', error);
  }, [error]);

  return (
    <SiteShell>
      <section className="cm-section">
        <div className="cm-container cm-narrow cm-stack--lg cm-stack">
          <div className="cm-stack" style={{ gap: 12 }}>
            <span className="cm-eyebrow">{t("Erreur 500")}</span>
            <h1 className="cm-h1" style={{ fontSize: 'clamp(2rem, 5vw, 2.75rem)' }}>
              {t("Quelque chose s’est mal passé de notre côté")}{' '}</h1>
            <p className="cm-lede">
              {t("La page n’a pas pu être affichée. Ce n’est pas de votre faute : une erreur inattendue s’est produite sur le serveur. Aucune donnée n’a été perdue, et aucun audit en cours n’est affecté.")}{' '}</p>
          </div>
          <Card className="cm-stack" style={{ gap: 12 }}>
            <div className="cm-row">
              <Button type="button" onClick={() => reset()}>
                {t("Réessayer")}{' '}</Button>
              <Link href="/" className={buttonClass('secondary')}>
                {t("Retour à l’accueil")}{' '}</Link>
              <Link href="/statut" className={buttonClass('ghost')}>
                {t("État du service")}{' '}</Link>
            </div>
            <p className="cm-small cm-muted">
              {t("Si le problème persiste, signalez-le via la")}{' '}<Link href="/contact">page contact</Link> {t("en précisant l’adresse de la page et l’heure.")}{' '}{error.digest ? `Référence technique : ${error.digest}.` : ''}
            </p>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}
