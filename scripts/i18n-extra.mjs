import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const files = [
  'src/lib/clairmark/grid-v4.ts',
  'src/lib/clairmark/grid-v2.ts',
  'src/lib/clairmark/scoring.ts',
  'src/lib/clairmark/plans.ts',
  'src/lib/clairmark/example.ts',
  'src/lib/clairmark/real-example.ts',
  'src/lib/clairmark/grid-registry.ts',
  'src/lib/clairmark/rules-v3.ts',
  'src/lib/clairmark/rules.ts',
].filter((f) => fs.existsSync(path.join(root, f)));

const keys = new Set();
const skip = /^(https?:|mailto:|\/|#|\.|[a-z0-9-]+$|[A-Z_]+$|[a-z]+[A-Z])/;
for (const rel of files) {
  const p = path.join(root, rel);
  const src = fs.readFileSync(p, 'utf8');
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  function visit(node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const v = node.text;
      const norm = v.replace(/\s+/g, ' ').trim();
      if (norm.length >= 3 && /\p{L}/u.test(norm) && !skip.test(norm) && /[a-zà-ÿ]/i.test(norm) && norm.includes(' ') || /^[A-ZÀ-Ý][a-zà-ÿ’'-]+$/.test(norm)) {
        if (!skip.test(norm) && /\p{L}/u.test(norm) && norm.length >= 2) keys.add(norm);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
}
const arr = [...keys].sort();
fs.writeFileSync('/tmp/fr-extra.json', JSON.stringify(arr));
console.log('extra keys', arr.length, 'from', files.length, 'files');
