import type { Metadata } from 'next';
import Link from 'next/link';
import { SignupForm } from '@/components/AuthForms';
import { GoogleButton } from '@/components/GoogleButton';
import { getCsrfToken } from '@/lib/clairmark/auth/csrf';
import { findAuditOwner } from '@/lib/clairmark/storage/account-repo';

export const metadata: Metadata = {
  title: 'Créer un compte',
  description: 'Créez votre compte Clairmark : suivez jusqu’à 3 sites, votre plan d’action et l’historique de vos audits.',
};

function safeNext(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/app';
  return raw;
}

export default async function InscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; rattacher?: string; oauth?: string }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const rattacher = typeof params.rattacher === 'string' ? params.rattacher : undefined;
  const csrf = await getCsrfToken();
  const owned = rattacher ? await findAuditOwner(rattacher) : null;

  return (
    <div className="cm-authx__content">
      <div className="cm-authx__head">
        <span className="cm-eyebrow">Espace client</span>
        <h1 className="cm-authx__title">Créer un compte</h1>
        <p className="cm-authx__lede">
          Offre gratuite : 3 sites suivis, audits illimités, historique et plan d’action. Aucune carte bancaire demandée.
        </p>
      </div>
      {rattacher && owned ? (
        <div className="cm-notice" role="note">
          <strong>Rattachez votre audit de {owned.site.domain}.</strong> En créant votre compte, ce résultat rejoint votre espace :
          vous ne perdez ni le score, ni le rapport, ni le badge.
        </div>
      ) : null}
      {params.oauth === 'annule' ? (
        <p className="cm-notice" role="status">
          Connexion Google annulée. Vous pouvez réessayer ou créer un compte avec votre e-mail.
        </p>
      ) : null}
      {params.oauth === 'erreur' ? (
        <p className="cm-notice cm-notice--error" role="alert">
          La connexion Google n’a pas abouti. Réessayez ou créez un compte avec votre e-mail.
        </p>
      ) : null}
      <GoogleButton next={next} />
      <SignupForm csrf={csrf} next={next} rattacher={rattacher && owned ? rattacher : undefined} />
      <p className="cm-authx__legal">
        Vous lancez un audit sans compte ? <Link href="/audit">Auditez un site</Link> : le résultat reste public et
        rattachable ensuite.
      </p>
      <p className="cm-authx__legal">
        En continuant, vous acceptez les <Link href="/legal/cgu">conditions d’utilisation</Link> et la{' '}
        <Link href="/legal/confidentialite">politique de confidentialité</Link>.
      </p>
    </div>
  );
}
