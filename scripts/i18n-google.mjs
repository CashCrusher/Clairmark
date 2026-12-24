import fs from 'node:fs';
import path from 'node:path';

const mode = process.argv[2] || 'dict'; // dict | content
const lang = process.argv[3] || 'en';
const root = process.cwd();
const inputFile = mode === 'dict' ? '/tmp/fr-all.json' : mode === 'extra' ? '/tmp/fr-extra.json' : '/tmp/content-fr.json';
const outFile = path.join(root, 'src/i18n', mode === 'dict' || mode === 'extra' ? 'dict' : 'content', `${lang}.json`);
const cacheFile = `/tmp/gtranslate-${mode}-${lang}.json`;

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
  if (/^[a-z][a-zA-Z0-9_-]*$/.test(t) && !/[éèêàçùôûîï’]/.test(t)) {
    if (!['menu', 'contact', 'blog', 'guides', 'faq', 'statut', 'agence', 'agences', 'pro', 'gratuit', 'solide', 'critique'].includes(t)) return false;
  }
  return true;
}

const DELIM = '\n|||\n';

function protect(text) {
  const tokens = [];
  const replaced = text.replace(/\{[A-Za-z0-9_]+\}|\$\{[^}]+\}|%s/g, (m) => {
    tokens.push(m);
    return `⟦${tokens.length - 1}⟧`;
  });
  return { replaced, tokens };
}

function restore(text, tokens) {
  return text.replace(/⟦(\d+)⟧/g, (m, i) => tokens[Number(i)] ?? m);
}

async function googleTranslate(text, target) {
  const params = new URLSearchParams({ client: 'gtx', sl: 'fr', tl: target, dt: 't', q: text });
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(`https://translate.googleapis.com/translate_a/single?${params}`, {
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const translated = data?.[0]?.map((seg) => seg?.[0] ?? '').join('') ?? '';
      if (!translated.trim()) throw new Error('empty');
      return translated;
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise((r) => setTimeout(r, 1200 * attempt));
    }
  }
}

async function translateGroup(group, target) {
  if (!group.length) return [];
  const protectedItems = group.map((s) => protect(s));
  const joined = protectedItems.map((p) => p.replaced.replace(/\n+/g, ' ')).join(DELIM);
  const out = await googleTranslate(joined, target);
  const parts = out.split(/\s*\|\|\|\s*/);
  if (parts.length !== group.length) {
    if (group.length === 1) return [restore(out.trim(), protectedItems[0].tokens)];
    // Fallback: split group in half.
    const mid = Math.ceil(group.length / 2);
    const left = await translateGroup(group.slice(0, mid), target);
    const right = await translateGroup(group.slice(mid), target);
    return [...left, ...right];
  }
  return parts.map((part, index) => restore(part.trim(), protectedItems[index].tokens));
}

function chunkEntries(entries, maxChars, maxItems) {
  const chunks = [];
  let cur = [];
  let size = 0;
  for (const e of entries) {
    const len = e.value.length + 6;
    if (cur.length && (size + len > maxChars || cur.length >= maxItems)) {
      chunks.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(e);
    size += len;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

function rebuild() {
  if (mode === 'extra') {
    const existing = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
    input.forEach((src, index) => {
      const translated = cache[String(index)];
      if (typeof translated === 'string' && translated.trim() && !existing[src]) existing[src] = translated;
    });
    fs.writeFileSync(outFile, JSON.stringify(existing, null, 1));
  } else if (mode === 'dict') {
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
  if (mode === 'dict' || mode === 'extra') {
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
  const chunks = chunkEntries(entries, mode === 'dict' || mode === 'extra' ? 1400 : 1600, mode === 'dict' || mode === 'extra' ? 35 : 18);
  let count = 0;
  let index = 0;
  const concurrency = 4;
  async function worker() {
    while (index < chunks.length) {
      const my = chunks[index++];
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const values = await translateGroup(my.map((e) => e.value), lang);
          my.forEach((e, i) => {
            if (typeof values[i] === 'string' && values[i].trim()) {
              cache[e.key] = values[i];
              count++;
            }
          });
          fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
          break;
        } catch (error) {
          console.error(`[${mode}/${lang}] chunk attempt ${attempt + 1}: ${error.message}`);
          await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        }
      }
      if (count % 150 < 40) {
        rebuild();
        console.log(`[${mode}/${lang}] translated ${count}/${entries.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  rebuild();
  console.log(`[${mode}/${lang}] DONE translated ${count}/${entries.length}`);
}

await main();
