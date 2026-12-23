/**
 * Mesure d'événements côté client, sans fournisseur imposé.
 * Chaque événement part dans window.dataLayer (GTM / mesure d'audience),
 * dans window.posthog s'il est présent, et dans l'événement DOM
 * « clairmark:track ». Aucun cookie n'est posé et aucune donnée n'est envoyée
 * sans qu'un outil de mesure configuré et consenti ne l'écoute.
 */

export type TrackProps = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    posthog?: { capture?: (event: string, props?: TrackProps) => void };
  }
}

export function track(event: string, props: TrackProps = {}): void {
  if (typeof window === 'undefined') return;
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event, ...props });
  } catch {
    /* mesure indisponible : on n'interrompt rien */
  }
  try {
    window.posthog?.capture?.(event, props);
  } catch {
    /* idem */
  }
  try {
    window.dispatchEvent(new CustomEvent('clairmark:track', { detail: { event, ...props } }));
  } catch {
    /* idem */
  }
}
