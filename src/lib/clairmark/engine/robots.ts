/** Analyse minimaliste et déterministe de robots.txt (RFC 9309 simplifiée). */

export interface RobotsRules {
  /** Règles applicables à Clairmark (groupe spécifique sinon « * »). */
  disallow: string[];
  allow: string[];
  crawlDelay: number | null;
  /** Vrai si le fichier a été trouvé et lu. */
  found: boolean;
}

export const EMPTY_ROBOTS: RobotsRules = { disallow: [], allow: [], crawlDelay: null, found: false };

interface Group {
  agents: string[];
  disallow: string[];
  allow: string[];
  crawlDelay: number | null;
}

export function parseRobots(txt: string, agent = 'clairmark'): RobotsRules {
  const groups: Group[] = [];
  let current: Group | null = null;
  let sawRule = false;

  for (const rawLine of txt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const sep = line.indexOf(':');
    if (sep === -1) continue;
    const field = line.slice(0, sep).trim().toLowerCase();
    const value = line.slice(sep + 1).trim();

    if (field === 'user-agent') {
      if (!current || sawRule) {
        current = { agents: [], disallow: [], allow: [], crawlDelay: null };
        groups.push(current);
        sawRule = false;
      }
      current.agents.push(value.toLowerCase());
      continue;
    }
    if (!current) continue;

    if (field === 'disallow') {
      sawRule = true;
      if (value) current.disallow.push(value);
    } else if (field === 'allow') {
      sawRule = true;
      if (value) current.allow.push(value);
    } else if (field === 'crawl-delay') {
      sawRule = true;
      const delay = Number(value);
      if (Number.isFinite(delay) && delay >= 0) current.crawlDelay = delay;
    }
  }

  const agentLower = agent.toLowerCase();
  const specific = groups.filter((g) =>
    g.agents.some((a) => a !== '*' && (agentLower.includes(a) || a.includes(agentLower))),
  );
  const chosen = specific.length > 0 ? specific : groups.filter((g) => g.agents.includes('*'));

  const rules: RobotsRules = { disallow: [], allow: [], crawlDelay: null, found: true };
  for (const group of chosen) {
    rules.disallow.push(...group.disallow);
    rules.allow.push(...group.allow);
    if (group.crawlDelay !== null) {
      rules.crawlDelay = Math.max(rules.crawlDelay ?? 0, group.crawlDelay);
    }
  }
  return rules;
}

function patternToRegex(pattern: string): RegExp {
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const escaped = body
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${escaped}${anchored ? '$' : ''}`);
}

function matchLength(pattern: string, path: string): number {
  if (!pattern) return -1;
  return patternToRegex(pattern).test(path) ? pattern.length : -1;
}

/** Chemin autorisé ? La règle la plus longue gagne ; à égalité, Allow gagne. */
export function isPathAllowed(rules: RobotsRules, pathWithQuery: string): boolean {
  if (!rules.found) return true;
  const path = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
  let bestAllow = -1;
  let bestDisallow = -1;
  for (const rule of rules.allow) bestAllow = Math.max(bestAllow, matchLength(rule, path));
  for (const rule of rules.disallow) bestDisallow = Math.max(bestDisallow, matchLength(rule, path));
  if (bestDisallow === -1) return true;
  if (bestAllow === -1) return false;
  return bestAllow >= bestDisallow;
}
