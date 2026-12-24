import fs from 'node:fs';
import path from 'node:path';

const mode = process.argv[2] || 'dict'; // dict | content
const lang = process.argv[3] || 'en';
const root = process.cwd();
const inputFile = mode === 'dict' ? '/tmp/fr-all.json' : '/tmp/content-fr.json';
const outFile = path.join(root, 'src/i18n', mode === 'dict' ? 'dict' : 'content', `${lang}.json`);
const cacheFile = `/tmp/translate-${mode}-${lang}.json`;

fs.mkdirSync(path.dirname(outFile), { recursive: true });
const input = JSON.parse(fs.readFileSync(inputFile, 'utf8'));
const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};

function collectLeaves(obj, p = []) {
  const out = [];
  if (typeof obj === 'string') {
    out.push({ path: p, value: obj });
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => out.push(...collectLeaves(v, [...p, i])));
  } else if (obj && typeof obj === 'object') {
    for (const k of Object.keys(obj)) out.push(...collectLeaves(obj[k], [...p, k]));
  }
  return out;
}

function setPath(rootObj, p, value) {
  let cur = rootObj;
  for (let i = 0; i < p.length - 1; i++) cur = cur[p[i]];
  cur[p[p.length - 1]] = value;
}

function shouldTranslate(s) {
  if (typeof s !== 'string') return false;
  const t = s.trim();
  if (t.length < 2) return false;
  if (!/\p{L}/u.test(t)) return false;
  if (/^(https?:|mailto:|#|\/)/i.test(t)) return false;
  if (/^[\w.-]+\.(fr|com|app|org|net|io|ai|dev)$/i.test(t)) return false;
  if (['Clairmark', 'Pro', 'Agence', 'Gratuit', 'Solide', 'Critique'].includes(t)) return false;
  if (/^[a-z0-9_-]+$/i.test(t) && !/[éèêàçùôûîï’]/.test(t)) {
    if (!['Menu', 'Contact', 'Blog', 'Guides', 'FAQ', 'Statut', 'Agence', 'Agences', 'Pro', 'Gratuit', 'Solide', 'Critique'].includes(t)) return false;
  }
  return true;
}

const languageName = lang === 'en' ? 'English' : 'Hebrew';
const systemPrompt = `You are a professional website translator for Clairmark, a French SaaS social-proof audit service. Translate each value from French into natural, idiomatic ${languageName}. This is website UI, legal and marketing copy, not literal word-for-word. Keep:
- placeholders like {name}, {count}, {n}, {0} exactly;
- brand names Clairmark, Whop, Supabase, Vercel, Google, LinkedIn, Trustpilot, G2 unchanged;
- prices (0 €, 19 €, 79 €, HT), numbers, URLs and dates;
- the same tone: direct, factual, concise, no hype;
- short UI labels short.
Return ONLY a JSON object with the same keys as the input object. Every key must be present. Do not add commentary or Markdown. For Hebrew use natural modern Hebrew, keep product/brand names in Latin letters, keep numbers and € as is.`;

async function translateBatch(entries) {
  const payload = {};
  for (const e of entries) payload[e.key] = e.value;
  const body = {
    model: 'openai-fast',
    temperature: 0.2,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Translate this JSON object from French to ${languageName}. Return only the JSON object:\n${JSON.stringify(payload)}` },
    ],
  };
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch('https://text.pollinations.ai/openai', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(90000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const content = json?.choices?.[0]?.message?.content ?? '';
      const match = content.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('no json');
      const parsed = JSON.parse(match[0]);
      if (!parsed || typeof parsed !== 'object') throw new Error('bad object');
      return parsed;
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise((r) => setTimeout(r, 2500 * attempt));
    }
  }
}

function rebuild() {
  if (mode === 'dict') {
    const obj = {};
    input.forEach((src, index) => {
      const translated = cache[String(index)];
      if (typeof translated === 'string' && translated.trim()) obj[src] = translated;
    });
    fs.writeFileSync(outFile, JSON.stringify(obj, null, 1));
  } else {
    const result = JSON.parse(JSON.stringify(input));
    for (const [k, v] of Object.entries(cache)) setPath(result, JSON.parse(k), v);
    fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
  }
}

async function main() {
  let entries;
  if (mode === 'dict') {
    entries = input
      .map((value, index) => ({ key: String(index), value }))
      .filter((e) => shouldTranslate(e.value) && !(e.key in cache));
  } else {
    const leaves = collectLeaves(input);
    entries = leaves
      .map((l) => ({ key: JSON.stringify(l.path), value: l.value }))
      .filter((e) => shouldTranslate(e.value) && !(e.key in cache));
  }
  console.log(`[${mode}/${lang}] to translate: ${entries.length}, cached: ${Object.keys(cache).length}`);
  let done = 0;
  const batchSize = mode === 'dict' ? 25 : 10;
  for (let i = 0; i < entries.length; i += batchSize) {
    const batch = entries.slice(i, i + batchSize);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const translated = await translateBatch(batch);
        let count = 0;
        for (const e of batch) {
          const val = translated[e.key];
          if (typeof val === 'string' && val.trim()) {
            cache[e.key] = val;
            count++;
          }
        }
        if (count === 0) throw new Error('empty batch result');
        fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
        done += count;
        rebuild();
        console.log(`[${mode}/${lang}] ${Math.min(i + batchSize, entries.length)}/${entries.length} (+${count})`);
        break;
      } catch (error) {
        console.error(`[${mode}/${lang}] batch ${i} attempt ${attempt + 1}: ${error.message}`);
        await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
        if (attempt === 2) console.error(`[${mode}/${lang}] skipping batch ${i}`);
      }
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  rebuild();
  console.log(`[${mode}/${lang}] DONE translated ${done}`);
}

await main();
