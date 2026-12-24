/**
 * Textes et liens de partage LinkedIn : courts, factuels, en français, sans formule creuse.
 * Construits uniquement à partir des vrais freins et du vrai score de l'audit.
 */

export interface LinkedInMessageInput {
  domain: string;
  score: number;
  bandLabel?: string | null;
  topBrake?: { label: string; gain: number } | null;
  reportUrl: string;
}

function pointsLabel(gain: number): string {
  return `${gain} point${gain > 1 ? 's' : ''} à gagner`;
}

export function buildLinkedInMessage(input: LinkedInMessageInput): string {
  const score = Math.max(0, Math.min(100, Math.round(input.score)));
  const first = `J’ai audité la preuve sociale de ${input.domain} : ${score}/100${input.bandLabel ? ` (${input.bandLabel})` : ''}.`;
  let brake: string;
  if (input.topBrake && input.topBrake.gain > 0) {
    brake = `Le frein principal : ${input.topBrake.label.toLowerCase()} (${pointsLabel(input.topBrake.gain)}).`;
  } else {
    brake = 'Aucun frein prioritaire détecté sur la grille en vigueur.';
  }
  return `${first}\n${brake}\nRapport : ${input.reportUrl}`;
}

/* --------------------- Certification LinkedIn (profil) -------------------- */

export interface LinkedInCertificationInput {
  domain: string;
  score: number;
  /** URL absolue du rapport public, utilisée comme lien de vérification. */
  certUrl: string;
  /** Identifiant de l'audit (aud_…). */
  certId: string;
  /** Date ISO de l'audit (issueYear et issueMonth en sont tirés). */
  issuedAtIso: string;
}

/** Nom lisible de la certification ajoutée dans « Licences et certifications ». */
export function linkedInCertificationName(input: { domain: string; score: number }): string {
  const score = Math.max(0, Math.min(100, Math.round(input.score)));
  return `Audit de preuve sociale Clairmark : ${input.domain} (${score}/100)`;
}

function issueYearMonth(iso: string): { year: string; month: string } {
  const match = /^(\d{4})-(\d{2})/.exec(iso.trim());
  if (match) {
    const month = Number(match[2]);
    if (month >= 1 && month <= 12) return { year: match[1], month: String(month) };
    return { year: match[1], month: '1' };
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return { year: String(now.getUTCFullYear()), month: String(now.getUTCMonth() + 1) };
  }
  return { year: String(date.getUTCFullYear()), month: String(date.getUTCMonth() + 1) };
}

/**
 * Lien LinkedIn qui ouvre le formulaire « Ajouter une licence ou certification »
 * du profil, pré-rempli avec le nom, l'organisation, la date, l'URL du rapport
 * et l'identifiant de l'audit. Sans organizationId (pas de page entreprise
 * LinkedIn confirmée) et sans date d'expiration.
 */
export function buildLinkedInCertificationUrl(input: LinkedInCertificationInput): string {
  const { year, month } = issueYearMonth(input.issuedAtIso);
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: linkedInCertificationName({ domain: input.domain, score: input.score }),
    organizationName: 'Clairmark',
    issueYear: year,
    issueMonth: month,
    certUrl: input.certUrl,
    certId: input.certId,
  });
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}
