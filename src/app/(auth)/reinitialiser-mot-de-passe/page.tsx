import { redirect } from 'next/navigation';

/** Ancienne adresse : redirige vers la page de nouveau mot de passe. */
export default function ReinitialiserMotDePasseRedirectPage() {
  redirect('/mot-de-passe/nouveau');
}
