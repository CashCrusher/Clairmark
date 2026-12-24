import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const dryRun = process.argv.includes('--dry');
const dictEn = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/dict/en.json'), 'utf8'));
const dictHe = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/dict/he.json'), 'utf8'));
const missing = new Set();

function listFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['api', 'node_modules'].includes(e.name)) continue;
      listFiles(p, out);
    } else if (e.name.endsWith('.tsx')) out.push(p);
  }
  return out;
}
const files = [...listFiles(path.join(root, 'src/components/landing')), path.join(root, 'src/app/page.tsx')];

function frText(s) {
  const t = s.trim();
  if (t.length < 3 || t.length > 600) return false;
  if (!/\p{L}/u.test(t)) return false;
  if (/^(https?:|mailto:|tel:|#|\/|\$|\.)/i.test(t)) return false;
  if (t.includes('@') || t.includes('${')) return false;
  if (/^use (client|server)$/.test(t)) return false;
  if (/^[a-z0-9_-]+$/.test(t) && !/[éèêàçùôûîï’]/.test(t)) return false;
  if (/^[a-zA-Z0-9_./:-]+$/.test(t)) {
    if (!/[éèêàçùôûîï’]/.test(t)) return false;
  }
  const accent = /[éèêàçùôûîïœ’]/.test(t);
  const startsUpper = /^[A-ZÀ-Ý«]/.test(t);
  const words = t.split(/\s+/).length >= 2;
  return accent || (startsUpper && words);
}

const skipCallees = new Set(['clsx', 'cn', 'require', 'track', 'console', 'log', 'warn', 'error', 'querySelector', 'getElementById', 'add', 'remove', 'toggle', 'setAttribute', 'getAttribute']);
const stats = { files: 0, strings: 0, skippedModule: 0, hooks: 0 };
const processed = [];

for (const file of files) {
  let src = fs.readFileSync(file, 'utf8');
  if (/(\/app\/layout\.tsx|\/\(auth\)\/layout\.tsx|\/app\/app\/layout\.tsx|\/app\/admin\/layout\.tsx)$/.test(file)) continue;
  const isClient = /^\s*['"]use client['"]/.test(src);
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  const funcsToHook = new Set();
  let changed = false;

  function functionHasT(fn) {
    if (!fn.body) return false;
    return /const t = useT\(\)|const t = await getT\(\)|const \{ locale, t \} = await getI18n\(\)|const \{ t \} = await getI18n\(\)/.test(fn.body.getText(sf));
  }

  function ancestors(node) {
    const list = [];
    let p = node.parent;
    while (p) {
      if (ts.isFunctionLike(p)) list.push(p);
      p = p.parent;
    }
    return list;
  }

  function ensureT(node) {
    const fns = ancestors(node);
    if (!fns.length) return false;
    if (fns.some((fn) => functionHasT(fn))) return true;
    // Choisit la fonction englobante la plus haute (composant ou page).
    const top = fns[fns.length - 1];
    if (!top.body || !ts.isBlock(top.body)) return false;
    const name = top.name?.getText(sf) ?? '';
    const isComponent = /^[A-Z]/.test(name) || /export default/i.test(sf.text.slice(Math.max(0, top.getStart(sf) - 20), top.getStart(sf) + 20)) || ts.isFunctionDeclaration(top);
    if (!isClient && !ts.isFunctionDeclaration(top)) return false;
    if (isClient && !isComponent && !(top.name && /^[A-Z]/.test(top.name.getText(sf)))) return false;
    funcsToHook.add(top);
    return true;
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isStringLiteral(node)) {
      const raw = node.text;
      if (!frText(raw)) return;
      const parent = node.parent;
      const isPropName = (ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent) || ts.isMethodDeclaration(parent)) && parent.name === node;
      if (isPropName) return;
      if (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) return;
      if (ts.isCallExpression(parent)) {
        const callee = parent.expression.getText(sf);
        if (['t', 'translate', 'localizeText', 'formatDate'].includes(callee)) return;
        const base = callee.split('.').pop();
        if (skipCallees.has(base) && callee !== 't') return;
      }
      if (ts.isJsxAttribute(parent)) return;
      if (ts.isLiteralTypeNode(parent)) return;
      if (/^use (client|server)$/.test(raw)) return;
      const fns = ancestors(node);
      if (!fns.length) {
        stats.skippedModule++;
        return;
      }
      if (!ensureT(node)) {
        stats.skippedModule++;
        return;
      }
      if (dictEn[raw] === undefined && dictHe[raw] === undefined) missing.add(raw);
      edits.push({ start: node.getStart(sf), end: node.getEnd(), text: `t(${JSON.stringify(raw)})` });
      stats.strings++;
      changed = true;
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);

  if (!changed) continue;

  for (const fn of funcsToHook) {
    const pos = fn.body.getStart(sf) + 1;
    if (isClient) {
      edits.push({ start: pos, end: pos, text: '\n  const t = useT();' });
    } else {
      const mods = ts.canHaveModifiers(fn) ? ts.getModifiers(fn) : undefined;
      const isAsync = mods?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword);
      if (!isAsync) {
        const fnStart = fn.getStart(sf);
        const beforeBody = sf.text.slice(fnStart, fn.body.getStart(sf));
        const kwIdx = ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn) ? beforeBody.indexOf('function') : beforeBody.search(/[(<]/);
        const insert = fnStart + (kwIdx >= 0 ? kwIdx : 0);
        edits.push({ start: insert, end: insert, text: 'async ' });
      }
      edits.push({ start: pos, end: pos, text: '\n  const t = await getT();' });
    }
    stats.hooks++;
  }

  // Imports
  if (isClient) {
    if (!/import \{[^}]*\buseT\b[^}]*\} from '@\/i18n\/client'/.test(src)) {
      const directive = /^\s*['"]use client['"];?\s*\n/.exec(src);
      if (directive) edits.push({ start: directive[0].length, end: directive[0].length, text: `\nimport { useT } from '@/i18n/client';\n` });
      else edits.push({ start: 0, end: 0, text: `'use client';\n\nimport { useT } from '@/i18n/client';\n` });
    }
  } else {
    if (/import \{([^}]*)\} from '@\/i18n\/server';/.test(src)) {
      ++stats.hooks; // compte juste pour debug
      const m = /import \{([^}]*)\} from '@\/i18n\/server';/.exec(src);
      const names = m[1].split(',').map((x) => x.trim()).filter(Boolean);
      if (!names.includes('getT')) {
        const newImport = `import { ${[...names, 'getT'].sort().join(', ')} } from '@/i18n/server';`;
        edits.push({ start: m.index, end: m.index + m[0].length, text: newImport });
      }
    } else {
      edits.push({ start: 0, end: 0, text: `import { getT } from '@/i18n/server';\n` });
    }
  }

  edits.sort((a, b) => b.start - a.start || b.end - a.end);
  for (const e of edits) src = src.slice(0, e.start) + e.text + src.slice(e.end);
  if (!dryRun) fs.writeFileSync(file, src);
  stats.files++;
  processed.push({ file: path.relative(root, file), isClient });
}

fs.writeFileSync('/tmp/i18n-strings-report.json', JSON.stringify({ processed, missing: [...missing], stats }, null, 1));
console.log(JSON.stringify(stats), 'missing', missing.size, [...missing].slice(0, 20));
