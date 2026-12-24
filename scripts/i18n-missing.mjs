import fs from 'node:fs';
import ts from 'typescript';
import { execSync } from 'node:child_process';
const files = execSync("find src -name '*.tsx' -o -name '*.ts'").toString().trim().split('\n').filter(f=>!f.startsWith('src/i18n/dict'));
const en = JSON.parse(fs.readFileSync('src/i18n/dict/en.json','utf8'));
const keys = new Set();
const fnNames = new Set(['t','getT','translate']);
for (const file of files) {
  const src = fs.readFileSync(file,'utf8');
  if (!src.includes('t(')) continue;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  function visit(node){
    if (ts.isCallExpression(node)) {
      const expr = node.expression;
      const name = ts.isIdentifier(expr) ? expr.text : (ts.isPropertyAccessExpression(expr) ? expr.name.text : '');
      if (fnNames.has(name) && node.arguments.length && (ts.isStringLiteral(node.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(node.arguments[0]))) {
        const v = node.arguments[0].text;
        if (/\p{L}/u.test(v) && !en[v]) keys.add(v);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
}
const extra = JSON.parse(fs.readFileSync('/tmp/fr-extra.json','utf8'));
const have = new Set(extra);
const add = [...keys].filter(k=>!have.has(k));
if (add.length) { fs.writeFileSync('/tmp/fr-extra.json', JSON.stringify([...extra, ...add])); }
console.log('missing t keys added', add.length, add.slice(0,30));
