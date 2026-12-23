/**
 * Validation de l'analyse sur de vrais sites.
 * Lance les audits via l'API locale (serveur démarré avec un délai de domaine à 0
 * et une limite IP élevée pour la campagne), mesure le temps réel et lit le
 * résultat complet dans data/clairmark-db.json.
 *
 * Usage : node scripts/validate-sites.mjs [--sites=a,b,c] [--out=/tmp/validation.json]
 */
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://localhost:3001';
const DB_FILE = path.resolve(process.env.CLAIRMARK_DATA_DIR || 'data', 'clairmark-db.json');

const DEFAULT_SITES = [
  "linear.app","notion.so","senja.io","testimonial.to","plausible.io","fathom.video","crisp.chat","lemlist.com","folk.app","tally.so",
  "vercel.com","stripe.com","resend.com","cal.com","dub.co","posthog.com","supabase.com","framer.com","webflow.com","attio.com","mintlify.com","clerk.com","retool.com","typeform.com","intercom.com",
];
const DETERMINISM_SITES = ['plausible.io', 'senja.io', 'linear.app'];

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), '1'];
  }),
);
const sites = args.sites ? args.sites.split(',').map((s) => s.trim()).filter(Boolean) : DEFAULT_SITES;
const outFile = args.out || '/tmp/validation.json';
const extraArg = args.extra ? args.extra.split(',').map((s) => s.trim()).filter(Boolean) : [];

function loadDb() {
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

async function runOne(site) {
  const started = Date.now();
  const res = await fetch(`${BASE}/api/audit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: `https://${site}` }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.id) {
    return { site, ok: false, error: json.error || `HTTP ${res.status}`, wallMs: Date.now() - started };
  }
  const id = json.id;
  let status = 'en_attente';
  let lastProgress = '';
  const deadline = Date.now() + 150_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 700));
    const poll = await fetch(`${BASE}/api/audit/${id}`);
    const pj = await poll.json().catch(() => ({}));
    status = pj.status || status;
    if (pj.progress?.detail) lastProgress = pj.progress.detail;
    if (status === 'termine' || status === 'erreur') break;
  }
  const wallMs = Date.now() - started;
  const db = loadDb();
  const audit = db.audits.find((a) => a.id === id);
  const findings = db.findings.filter((f) => f.auditId === id);
  const evidence = db.evidence.filter((e) => e.auditId === id);
  if (!audit) return { site, ok: false, id, error: 'audit introuvable en base', wallMs };
  const criteria = findings.map((f) => ({
    criterionId: f.criterionId,
    earned: f.earned,
    max: f.max,
    state: f.state,
    note: f.note,
    evidence: evidence
      .filter((e) => e.findingId === f.id)
      .map((e) => ({ extract: e.extract, sourceUrl: e.sourceUrl, image: e.image ?? null, position: e.position ?? null, device: e.device ?? null })),
  }));
  return {
    site,
    ok: status === 'termine',
    id,
    status,
    error: audit.errorMessage || audit.errorCode || null,
    wallMs,
    auditMs: audit.durationMs ?? null,
    url: audit.url,
    score: audit.score,
    band: audit.band,
    render: audit.render ?? null,
    pages: audit.pages ?? [],
    subscores: audit.subscores ?? [],
    topBrakes: (audit.topBrakes ?? []).map((b) => ({
      criterionId: b.criterionId,
      label: b.label,
      gain: b.gain,
      effort: b.effort,
      loss: b.loss ?? -b.gain,
      action: b.action ?? "",
      note: b.note,
      evidence: (b.evidence ?? []).map((e) => ({ extract: e.extract, image: e.image ?? null, device: e.device ?? null, sourceUrl: e.sourceUrl })),
    })),
    evidenceCount: evidence.length,
    imageCount: evidence.filter((e) => e.image).length,
    criteria,
    strengths: [...criteria]
      .filter((c) => c.state === "conforme")
      .sort((a, b) => b.earned - a.earned)[0]
      ? [...criteria].filter((c) => c.state === "conforme").sort((a, b) => b.earned - a.earned).slice(0, 3).map((c) => ({ criterionId: c.criterionId, earned: c.earned, max: c.max, note: c.note }))
      : [...criteria].sort((a, b) => b.earned / b.max - a.earned / a.max).slice(0, 3).map((c) => ({ criterionId: c.criterionId, earned: c.earned, max: c.max, note: c.note })),
    lastProgress,
  };
}

const results = [];
const extraResults = [];
for (const site of sites) {
  process.stderr.write(`→ ${site} … `);
  const r = await runOne(site);
  process.stderr.write(` ${r.ok ? `${r.score}/100 ${r.band}` : `ÉCHEC (${r.error})`} en ${(r.wallMs / 1000).toFixed(1)} s\n`);
  results.push(r);
  // Sauvegarde incrémentale
  fs.writeFileSync(outFile, JSON.stringify({ base: BASE, results: [...results, ...extraResults] }, null, 2));
}

// Déterminisme : deux analyses du même site inchangé → même score.
const determinism = [];
for (const site of DETERMINISM_SITES.filter((s) => sites.includes(s) || extraArg.includes(s))) {
  const before = results.find((r) => r.site === site);
  if (!before || !before.ok) continue;
  process.stderr.write(`↻ ${site} (2e analyse) … `);
  const again = await runOne(site);
  const sameScore = again.ok && again.score === before.score;
  const diffs = [];
  if (again.ok) {
    for (const c of before.criteria) {
      const other = again.criteria.find((x) => x.criterionId === c.criterionId);
      if (!other || other.earned !== c.earned) diffs.push(`${c.criterionId}: ${c.earned} → ${other?.earned}`);
    }
  }
  process.stderr.write(` ${again.ok ? `${again.score}/100` : `ÉCHEC (${again.error})`} — ${sameScore ? 'identique' : 'DIFFÉRENT'} (${(again.wallMs / 1000).toFixed(1)} s)\n`);
  determinism.push({
    site,
    first: { runId: before.id, score: before.score, band: before.band },
    second: { runId: again.id, score: again.score, band: again.band, error: again.error },
    sameScore,
    diffs,
  });
  if (again.ok) extraResults.push(again);
  fs.writeFileSync(outFile, JSON.stringify({ base: BASE, results: [...results, ...extraResults], determinism }, null, 2));
}

fs.writeFileSync(outFile, JSON.stringify({ base: BASE, results: [...results, ...extraResults], determinism }, null, 2));
const okRuns = results.filter((r) => r.ok);
const durations = okRuns.map((r) => r.wallMs).sort((a, b) => a - b);
const avg = durations.length ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length) : 0;
const p90 = durations.length ? durations[Math.min(durations.length - 1, Math.floor(durations.length * 0.9))] : 0;
console.log(
  JSON.stringify(
    {
      sites: okRuns.length,
      total: results.length,
      failed: results.filter((r) => !r.ok).map((r) => ({ site: r.site, error: r.error })),
      avgMs: avg,
      p90Ms: p90,
      maxMs: durations[durations.length - 1] ?? 0,
      determinism: determinism.map((d) => ({ site: d.site, first: d.first.score, second: d.second.score, sameScore: d.sameScore, diffs: d.diffs })),
    },
    null,
    2,
  ),
);
