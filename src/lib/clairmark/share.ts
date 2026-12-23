/**
 * Texte de partage LinkedIn : court, factuel, en français, sans formule creuse.
 * Il est construit uniquement à partir des vrais freins de l'audit.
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
