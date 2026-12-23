/**
 * Règles de mot de passe Clairmark. Le hachage et la vérification sont
 * entièrement délégués à Supabase Auth : aucun mot de passe n'est stocké ni
 * haché par l'application.
 */

export function validatePassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Le mot de passe doit contenir au moins 8 caractères.';
  }
  if (password.length > 72) {
    return 'Le mot de passe ne doit pas dépasser 72 caractères.';
  }
  return null;
}
