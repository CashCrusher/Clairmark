import fs from 'node:fs';
import ts from 'typescript';
import { execSync } from 'node:child_process';
const files = execSync("ls src/components/landing/*.tsx src/components/landing/*.ts src/app/page.tsx src/app/rapport/'[id]'/certificat/route.tsx src/lib/clairmark/landing-demo.ts").toString().trim().split('\n');
const keys = new Set();
const skip = /^(https?:|mailto:|\/|#|\.|@|use client|[a-z0-9_-]+$|[A-Z_]+$|[a-z]+[A-Z])/;
const skipAttr = new Set(['className','class','style','href','src','type','name','key','role','data-testid','aria-controls','aria-labelledby','aria-describedby','htmlFor','stroke','fill','d','viewBox','width','height','strokeWidth','strokeLinecap','strokeLinejoin','xmlns','focusable','clipPath']);
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  function visit(n) {
    if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && !ts.isImportDeclaration(n.parent) && !ts.isExportDeclaration(n.parent)) {
      let p = n.parent;
      let skipIt = false;
      while (p && !ts.isFunctionLike(p) && !ts.isSourceFile(p)) {
        if (ts.isJsxAttribute(p) && skipAttr.has(p.name.getText(sf))) { skipIt = true; break; }
        if (ts.isCallExpression(p) && ['track','bandForScore'].includes(p.expression.getText(sf))) { skipIt = true; break; }
        p = p.parent;
      }
      const v = n.text.replace(/\s+/g, ' ').trim();
      if (!skipIt && v.length >= 2 && /\p{L}/u.test(v) && !skip.test(v)) {
        if (/[éèêàçùôûîïœ’]/.test(v) || /\s/.test(v) || /^[A-ZÀ-Ý]/.test(v)) keys.add(v);
      }
    }
    ts.forEachChild(n, visit);
  }
  visit(sf);
}
const extra = JSON.parse(fs.readFileSync('/tmp/fr-extra.json', 'utf8'));
const have = new Set(extra);
const add = [...keys].filter((k) => !have.has(k));
fs.writeFileSync('/tmp/fr-extra.json', JSON.stringify([...extra, ...add]));
console.log('new landing keys added', add.length, add.slice(0, 25));
