/** Petits utilitaires partagés par les composants clients de la landing. */

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Remonte au champ d'URL du héros et place le curseur dedans. */
export function focusHeroUrl(): void {
  const target = document.getElementById('audit');
  const input = document.getElementById('home-url');
  target?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  if (input) {
    window.setTimeout(
      () => {
        input.focus({ preventScroll: true });
      },
      prefersReducedMotion() ? 40 : 420,
    );
  }
}
