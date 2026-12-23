'use client';

import { track } from '@/lib/clairmark/track';

/** Lien de paiement Whop (inchangé) avec mesure du clic tarifs et de l'ouverture du paiement. */
export function CheckoutLink({
  href,
  label,
  plan,
  className,
  testId,
}: {
  href: string;
  label: string;
  plan: 'pro' | 'agence';
  className: string;
  testId: string;
}) {
  return (
    <a
      href={href}
      className={className}
      target="_blank"
      rel="noopener noreferrer"
      data-testid={testId}
      onClick={() => {
        track('clic_tarifs', { offre: plan });
        track('paiement_ouvert', { offre: plan });
      }}
    >
      {label}
    </a>
  );
}
