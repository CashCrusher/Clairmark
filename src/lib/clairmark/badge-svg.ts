/**
 * Génération du badge public en SVG (module pur, sans dépendance).
 * Badge neutre : fond blanc, texte encre/ardoise, aucune couleur de score.
 * Le score est le chiffre le plus gros ; la date est toujours présente.
 */

export interface BadgeSvgInput {
  score: number;
  /** Date d'audit formatée jj.mm.aaaa. */
  date: string;
  /** Vrai après 90 jours : ajoute « à actualiser ». */
  stale?: boolean;
}

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function badgeSvgParts(input: BadgeSvgInput): { before: string; score: string; after: string; cta: string } {
  const rounded = Math.max(0, Math.min(100, Math.round(input.score)));
  const before = `Clairmark · Audité le ${input.date} · `;
  const score = `${rounded}/100`;
  const after = input.stale ? ' · à actualiser · ' : ' · ';
  const cta = 'Calculer le vôtre →';
  return { before, score, after, cta };
}

export function badgeSvgWidth(input: BadgeSvgInput): number {
  const { before, score, after, cta } = badgeSvgParts(input);
  const small = before.length + after.length + cta.length;
  // Estimation déterministe : ~7,2 px par caractère en 13,5 px, ~15 px en 24 px gras.
  return Math.ceil(48 + small * 7.3 + score.length * 15.5);
}

/** SVG autonome, lisible sur fond clair comme sur fond sombre. */
export function renderBadgeSvg(input: BadgeSvgInput): string {
  const width = badgeSvgWidth(input);
  const height = 58;
  const { before, score, after, cta } = badgeSvgParts(input);
  const baseY = 36;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(
      `${before}${score}${after}${cta}`,
    )}">`,
    `<title>${esc(`${before}${score}${after}${cta}`)}</title>`,
    `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="13" fill="#FFFFFF" stroke="#5F6F6F" stroke-width="1.5"/>`,
    `<text x="24" y="${baseY}" font-family="Inter, 'Segoe UI', system-ui, -apple-system, sans-serif" font-size="13.5" font-weight="600" fill="#5F6F6F" style="font-variant-numeric: tabular-nums lining-nums">`,
    `<tspan>${esc(before)}</tspan>`,
    `<tspan font-size="24" font-weight="800" fill="#0E1F1F" letter-spacing="-0.5">${esc(score)}</tspan>`,
    `<tspan>${esc(after)}</tspan>`,
    `<tspan fill="#0B6F6B" font-weight="700">${esc(cta)}</tspan>`,
    `</text>`,
    `</svg>`,
  ].join('');
}
