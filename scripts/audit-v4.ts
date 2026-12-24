/**
 * Campagne d'audits réels pour la grille v4 (et comparaison v3 sur les mêmes
 * pages rendues). Écrit les audits v4 dans le stockage local JSON (data/) pour
 * conserver leurs identifiants, et un récapitulatif JSON dans /tmp.
 *
 * Usage : node /tmp/audit-v4.js --sites=senja.io,linear.app --grid=both
 */
for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(file);
  } catch {
    // fichier absent
  }
}
process.env.CLAIRMARK_STORAGE = 'json';
process.env.CLAIRMARK_DATA_DIR = process.env.CLAIRMARK_DATA_DIR || 'data';
process.env.CLAIRMARK_RATE_LIMIT_IP_PER_HOUR = '10000';
process.env.CLAIRMARK_RATE_LIMIT_DOMAIN_COOLDOWN_MIN = '0';

import fs from 'node:fs';
import { runAudit } from '../src/lib/clairmark/engine/engine';
import { createAuditWithLimit, hashIp, markAuditStarted, saveAuditResult } from '../src/lib/clairmark/storage/repo';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), '1'];
  }),
);

const DEFAULT_SITES = [
  'senja.io',
  'senja.ai',
  'supabase.com',
  'linear.app',
  'cal.com',
  'framer.com',
  'notion.com',
  'mytemoign.com',
  'clairmark-beta.vercel.app',
  'example.com',
];
const sites = args.sites ? args.sites.split(',').map((s) => s.trim()).filter(Boolean) : DEFAULT_SITES;
const grid = args.grid || 'both';
const outFile = args.out || '/tmp/audits-v4.json';

interface Row {
  site: string;
  url: string;
  ok: boolean;
  error?: string;
  v3?: { score: number; band: string };
  v4?: {
    id: string;
    score: number;
    band: string;
    siteType: string;
    gridVersion: string;
    render: unknown;
    pages: number;
    criteria: { id: string; label: string; earned: number; max: number; state: string; note: string }[];
    subscores: { pillarId: string; label: string; earned: number; max: number }[];
    ms: number;
  };
}

const rows: Row[] = [];

function toUrl(site: string): string {
  return /^https?:\/\//i.test(site) ? site : `https://${site}`;
}

function summarizeV4(res: Extract<Awaited<ReturnType<typeof runAudit>>, { ok: true }>, id: string, ms: number) {
  const o = res.outcome;
  return {
    id,
    score: o.score,
    band: o.band,
    siteType: o.siteType ?? 'generic',
    gridVersion: o.gridVersion,
    render: o.render ?? null,
    pages: o.pages.length,
    criteria: o.criteria.map((c) => {
      const label = c.criterionId;
      return { id: c.criterionId, label, earned: c.earned, max: c.max, state: c.state, note: c.note };
    }),
    subscores: o.subscores.map((s) => ({ pillarId: s.pillarId, label: s.label, earned: s.earned, max: s.max })),
    ms,
  };
}

async function runOne(site: string): Promise<Row> {
  const url = toUrl(site);
  const row: Row = { site, url, ok: false };
  const started = Date.now();
  if (grid !== 'v4') {
    const v3 = await runAudit({ url, maxPages: 8, grid: 'v3' });
    if (v3.ok) row.v3 = { score: v3.outcome.score, band: v3.outcome.band };
    else process.stderr.write(`[v3 ${site}] échec : ${v3.error.message} `);
  }
  if (grid !== 'v3') {
    let auditId = '';
    try {
      const created = await createAuditWithLimit({ url, ipHash: hashIp('panel-v4') });
      if (!created.ok) throw new Error('message' in created.limit ? created.limit.message : 'Limite d’audits atteinte');
      auditId = created.created.audit.id;
      await markAuditStarted(auditId);
      const t0 = Date.now();
      const res = await runAudit({ url, maxPages: 8, auditId, publicDir: 'public' });
      const ms = Date.now() - t0;
      await saveAuditResult(auditId, res, { durationMs: ms, ruleDurationMs: ms });
      if (res.ok) {
        row.ok = true;
        row.v4 = summarizeV4(res, auditId, ms);
      } else {
        row.error = res.error.message;
      }
    } catch (error) {
      row.error = error instanceof Error ? error.message : String(error);
    }
  } else {
    row.ok = true;
  }
  row.ok = row.ok || Boolean(row.v3);
  process.stderr.write(
    `${site}: v3=${row.v3?.score ?? '—'} v4=${row.v4?.score ?? '—'} (${row.v4?.siteType ?? '—'}) ${((Date.now() - started) / 1000).toFixed(0)}s${row.error ? ` ERREUR ${row.error}` : ''}\n`,
  );
  return row;
}

async function main() {
  for (const site of sites) {
    const row = await runOne(site);
    rows.push(row);
    fs.writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), grid, rows }, null, 2));
  }
  fs.writeFileSync(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), grid, rows }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
