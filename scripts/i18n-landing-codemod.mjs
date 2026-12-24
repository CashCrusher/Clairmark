import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const dictEn = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/dict/en.json'), 'utf8'));
const dictHe = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/dict/he.json'), 'utf8'));
const dryRun = process.argv.includes('--dry');

function listFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.next', 'api'].includes(entry.name)) continue;
      listFiles(full, out);
    } else if (entry.name.endsWith('.tsx')) out.push(full);
  }
  return out;
}

const files = [...listFiles(path.join(root, 'src/components/landing')), path.join(root, 'src/app/page.tsx')];
const extraFiles = ['src/lib/clairmark/landing-demo.ts'];
const fileSet = new Set(files);

// 1. Détermine les fichiers client (directive 'use client' ou importés par un fichier client).
const sources = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
const clientSet = new Set(files.filter((f) => /^\s*['"]use client['"]/.test(sources.get(f))));
function resolveImport(from, spec) {
  let base;
  if (spec.startsWith('@/')) base = path.join(root, 'src', spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const ext of ['.tsx', '.ts', '/index.tsx', '/index.ts']) {
    const candidate = base + ext;
    if (fileSet.has(candidate)) return candidate;
  }
  return null;
}
let changed = true;
while (changed) {
  changed = false;
  for (const file of [...clientSet]) {
    const src = sources.get(file);
    const importRe = /(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g;
    let m;
    while ((m = importRe.exec(src))) {
      const resolved = resolveImport(file, m[1]);
      if (resolved && !clientSet.has(resolved)) {
        clientSet.add(resolved);
        changed = true;
      }
    }
  }
}

const TRANSLATABLE_ATTRS = new Set([
  'aria-label', 'aria-description', 'aria-placeholder', 'aria-valuetext', 'placeholder', 'title', 'alt',
  'label', 'hint', 'description', 'data-label', 'data-title', 'data-description', 'eyebrow',
  'lede', 'heading', 'subtitle', 'body', 'message', 'caption', 'question', 'answer', 'cta', 'text',
  'kicker', 'note', 'detail', 'emptyLabel', 'confirmLabel', 'cancelLabel', 'submitLabel', 'labelText',
]);
const SKIP_ATTRS = new Set(['className', 'class', 'style', 'id', 'href', 'src', 'type', 'name', 'key', 'role', 'rel', 'target', 'htmlFor', 'value', 'defaultValue', 'action', 'method', 'autoComplete', 'inputMode', 'pattern', 'slot', 'as', 'tone', 'size', 'variant', 'viewBox', 'fill', 'stroke', 'xmlns', 'd', 'width', 'height', 'x', 'y', 'rx', 'cx', 'cy', 'r', 'points', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'focusable', 'encType', 'lang', 'dir', 'hrefLang', 'sizes', 'media', 'loading', 'decoding', 'fetchPriority', 'crossOrigin', 'referrerPolicy', 'property', 'content', 'charSet', 'httpEquiv']);
const NON_TRANSLATABLE_PARENTS = new Set(['code', 'pre', 'kbd', 'script', 'style', 'svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon']);

const missing = new Set();
const stats = { files: 0, texts: 0, attrs: 0, exprs: 0, imports: 0 };

function normalize(text) {
  return text.replace(/\s+/g, ' ').trim();
}
function hasLetters(s) {
  return /\p{L}/u.test(s);
}
function looksTranslatable(key) {
  if (!key || key.length < 2 || key.length > 600) return false;
  if (!hasLetters(key)) return false;
  if (dictEn[key] !== undefined || dictHe[key] !== undefined) return true;
  // Chaîne absente du dictionnaire : on la remplace quand même si elle ressemble à du français.
  if (/[éèêàçùôûîïœ’]/.test(key)) return true;
  if (/\s/.test(key) && /^[A-ZÀ-Ý«]/.test(key)) return true;
  return false;
}

const report = [];

for (const file of files) {
  let src = sources.get(file);
  if (file.endsWith('layout.tsx') && (file.includes('/app/layout.tsx') || file.includes('/app/(auth)/layout.tsx') || file.includes('/app/app/layout.tsx') || file.includes('/app/admin/layout.tsx'))) {
    // Traités à la main (provider, dir, métadonnées).
    continue;
  }
  const isClient = clientSet.has(file);
  const kind = ts.ScriptKind.TSX;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, kind);
  const edits = []; // {start, end, text}
  const functionsNeedingT = new Map(); // node -> insertPosition
  let fileChanged = false;

  function keyFor(raw) {
    const key = normalize(raw);
    if (!looksTranslatable(key)) return null;
    if (dictEn[key] === undefined && dictHe[key] === undefined) missing.add(key);
    return key;
  }

  function inSkippedTag(node) {
    let p = node.parent;
    while (p) {
      if (ts.isJsxElement(p)) {
        const tag = p.openingElement.tagName.getText(sf);
        if (NON_TRANSLATABLE_PARENTS.has(tag.toLowerCase())) return true;
      }
      if (ts.isJsxSelfClosingElement(p)) {
        const tag = p.tagName.getText(sf);
        if (NON_TRANSLATABLE_PARENTS.has(tag.toLowerCase())) return true;
      }
      if (ts.isFunctionLike(p)) break;
      p = p.parent;
    }
    return false;
  }

  function enclosingFunction(node) {
    let p = node.parent;
    while (p) {
      if (ts.isFunctionLike(p)) return p;
      p = p.parent;
    }
    return null;
  }

  function markFunction(node) {
    const fn = enclosingFunction(node);
    if (!fn || !fn.body || !ts.isBlock(fn.body)) return;
    if (!functionsNeedingT.has(fn)) {
      const bodyText = fn.body.getText(sf);
      if (/const t = useT\(\)|const t = await getT\(\)|const \{ locale, t \} = await getI18n\(\)|const \{ t \} = await getI18n\(\)/.test(bodyText)) {
        functionsNeedingT.set(fn, -1);
      } else {
        functionsNeedingT.set(fn, fn.body.getStart(sf) + 1);
      }
    }
  }

  function visit(node) {
    // JSXText
    if (ts.isJsxText(node)) {
      const raw = node.getText(sf);
      const key = keyFor(raw);
      if (key && !inSkippedTag(node)) {
        const leading = /^[ \t]/.test(raw) && raw.trim().length > 0;
        const trailing = /[ \t]$/.test(raw) && raw.trim().length > 0;
        let replacement = '';
        if (leading) replacement += "{' '}";
        replacement += `{t(${JSON.stringify(key)})}`;
        if (trailing) replacement += "{' '}";
        edits.push({ start: node.getStart(sf), end: node.getEnd(), text: replacement });
        stats.texts++;
        fileChanged = true;
        markFunction(node);
      }
      return;
    }

    // JSXAttribute avec chaîne littérale
    if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
      const name = node.name.getText(sf);
      if (TRANSLATABLE_ATTRS.has(name)) {
        const key = keyFor(node.initializer.text);
        if (key) {
          edits.push({
            start: node.initializer.getStart(sf),
            end: node.initializer.getEnd(),
            text: `{t(${JSON.stringify(key)})}`,
          });
          stats.attrs++;
          fileChanged = true;
          markFunction(node);
        }
      }
      return;
    }
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText(sf);
      if (TRANSLATABLE_ATTRS.has(name) && node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression) {
        // Les littéraux dans l'expression seront traités par la règle suivante.
      }
    }

    // Littéraux de chaîne dans une expression JSX (enfants ou attributs traduisibles)
    if (ts.isStringLiteral(node)) {
      const parent = node.parent;
      const isPropName = (ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent) || ts.isMethodDeclaration(parent)) && parent.name === node;
      const isImport = ts.isImportDeclaration(parent) || ts.isImportSpecifier(parent) || ts.isExportDeclaration(parent) || ts.isExportSpecifier(parent);
      const isCallCallee = ts.isCallExpression(parent) && parent.expression === node;
      const isTCallArg = ts.isCallExpression(parent) && ['t', 'translate', 'localizeText', 'formatDate'].includes(parent.expression.getText(sf));
      if (!isPropName && !isImport && !isCallCallee && !isTCallArg) {
        let expr = parent;
        let top = null;
        while (expr && !ts.isJsxExpression(expr)) {
          if (ts.isFunctionLike(expr) || ts.isStatement(expr) || ts.isJsxElement(expr) || ts.isJsxSelfClosingElement(expr)) break;
          if (ts.isJsxElement(expr) || ts.isJsxFragment(expr) || ts.isJsxAttribute(expr)) break;
          top = expr;
          expr = expr.parent;
        }
        if (expr && ts.isJsxExpression(expr)) {
          const gp = expr.parent;
          let allowed = false;
          if ((ts.isJsxElement(gp) || ts.isJsxFragment(gp)) && !inSkippedTag(expr)) allowed = true;
          else if (ts.isJsxAttribute(gp) && TRANSLATABLE_ATTRS.has(gp.name.getText(sf))) allowed = true;
          if (allowed) {
            const key = keyFor(node.text);
            if (key) {
              edits.push({ start: node.getStart(sf), end: node.getEnd(), text: `t(${JSON.stringify(key)})` });
              stats.exprs++;
              fileChanged = true;
              markFunction(node);
            }
          }
        }
      }
    }

    // Littéraux dans les expressions de template JSX : {`${x} sites`} -> traité manuellement si besoin.
    ts.forEachChild(node, visit);
  }
  visit(sf);

  if (!fileChanged) continue;
  report.push(file);

  // Insertion des hooks / appels t.
  for (const [fn, pos] of functionsNeedingT) {
    if (pos < 0) continue;
    if (isClient) {
      // Les fonctions client doivent être des composants (ou des hooks). On insère useT().
      edits.push({ start: pos, end: pos, text: '\n  const t = useT();' });
    } else {
      // Rendre la fonction async si ce n'est pas déjà le cas.
      const modifiers = ts.canHaveModifiers(fn) ? ts.getModifiers(fn) : undefined;
      const isAsync = modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword);
      if (!isAsync) {
        // Insère 'async ' avant le mot-clé function ou la flèche.
        if (ts.isFunctionDeclaration(fn)) {
          edits.push({ start: fn.getStart(sf), end: fn.getStart(sf), text: 'async ' });
        } else if (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) {
          edits.push({ start: fn.getStart(sf), end: fn.getStart(sf), text: 'async ' });
        }
      }
      edits.push({ start: pos, end: pos, text: '\n  const t = await getT();' });
    }
  }

  // Import (évite les doublons si le codemod est relancé).
  const hasTImport = /from '@\/i18n\/(client|server)'/.test(src) && (/useT/.test(src) || /getT/.test(src) || /getI18n/.test(src));
  if (hasTImport) {
    // Déjà équipé : pas de nouvel import.
  } else if (isClient) {
    const directive = /^\s*['"]use client['"];?\s*\n/.exec(src);
    if (directive) {
      edits.push({ start: directive[0].length, end: directive[0].length, text: `\nimport { useT } from '@/i18n/client';\n` });
    } else {
      edits.push({ start: 0, end: 0, text: `'use client';\n\nimport { useT } from '@/i18n/client';\n` });
    }
  } else {
    edits.push({ start: 0, end: 0, text: `import { getT } from '@/i18n/server';\n` });
  }
  if (!hasTImport) stats.imports++;

  edits.sort((a, b) => b.start - a.start || b.end - a.end);
  for (const edit of edits) {
    src = src.slice(0, edit.start) + edit.text + src.slice(edit.end);
  }
  if (!dryRun) fs.writeFileSync(file, src);
  stats.files++;
}

fs.writeFileSync('/tmp/i18n-codemod-report.json', JSON.stringify({ files: report, missing: [...missing], stats }, null, 1));
console.log(JSON.stringify(stats));
console.log('missing keys:', missing.size, [...missing].slice(0, 30));
