/**
 * N'accepte que des chemins internes comme cible de redirection
 * (anti open-redirect : jamais d'URL externe, de protocole ou de double slash).
 */
export function safeNextPath(raw: string | null | undefined, fallback = '/app'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback;
  return raw;
}
