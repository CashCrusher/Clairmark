import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', '.next', 'tests', 'content', '.git'].includes(entry.name)) continue;
      walk(full);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name) && !/\.d\.ts$/.test(entry.name)) {
      files.push(full);
    }
  }
}
walk(path.join(root, 'src'));

function isFrenchish(s) {
  const t = s.trim();
  if (t.length < 2 || t.length > 600) return false;
  if (!/\p{L}/u.test(t)) return false;
  if (/^(https?:|mailto:|tel:|#|\/|\.|\$|var\(|rgb|hsl|linear-gradient)/i.test(t)) return false;
  if (/^[A-Za-z0-9_.:-]+$/.test(t)) {
    // Un mot unique est gardé s'il ressemble à un libellé (majuscule initiale ou accent),
    // pas s'il s'agit d'un identifiant technique en minuscules, camelCase ou MAJUSCULES.
    if (!/^[A-ZÀ-Ý][a-zà-ÿ]+$/.test(t) && !/[éèêàçùôûîï’]/.test(t)) return false;
  }
  if (/^(?:[a-z]+:)?[a-z0-9-]+(?:\s+[a-z0-9-]+)*$/.test(t) && !/[éèêàçùôûîï’]/.test(t)) return false;
  if (/^[a-z0-9-]+(\s+[a-z0-9-]+)+$/.test(t)) return false; // classes CSS probables
  if (/^(GET|POST|PUT|PATCH|DELETE|application\/|[A-Z_]{3,})/.test(t)) return false;
  if (/[{}]/.test(t) && !/^(.*\s).*$/.test(t)) return false;
  if (/^\d/.test(t) && !/[A-Za-zÀ-ÿ]/.test(t)) return false;
  if (/^[a-z]+[A-Z][a-zA-Z]*$/.test(t)) return false; // camelCase
  // Les chaînes purement techniques sans espace et sans majuscule accentuée sont ignorées.
  if (!/\s/.test(t) && !/[À-ÿ]/.test(t) && !/^[A-ZÉÈÀÇ]/.test(t)) return false;
  return true;
}

const strings = new Set(fs.existsSync('/tmp/fr-all.json') ? JSON.parse(fs.readFileSync('/tmp/fr-all.json', 'utf8')) : []);
let added = 0;

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, kind);
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const parent = node.parent;
      // Ignore les noms de propriétés, directives, clés d'objet techniques.
      let skip = false;
      if (ts.isPropertyAssignment(parent) && parent.name === node) skip = true;
      if (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) skip = true;
      if (ts.isJsxAttribute(parent)) skip = true; // traité comme expression via la valeur
      if (ts.isCallExpression(parent) && parent.expression.getText(sf) === 'clsx') skip = false;
      if (!skip) {
        const value = node.text;
        if (isFrenchish(value) && !strings.has(value.trim())) {
          strings.add(value);
          added++;
        }
        const norm = value.replace(/\s+/g, ' ').trim();
        if (norm && isFrenchish(norm) && !strings.has(norm)) {
          strings.add(norm);
          added++;
        }
      }
    }
    if (ts.isTemplateExpression(node)) {
      const raw = node.getText(sf).slice(1, -1).replace(/\$\{[^}]*\}/g, '{x}');
      if (isFrenchish(raw) && !strings.has(raw)) {
        strings.add(raw);
        added++;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
}

fs.writeFileSync('/tmp/fr-all.json', JSON.stringify([...strings], null, 1));
console.log(`files=${files.length} total=${strings.size} added=${added}`);
