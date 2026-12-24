import fs from 'node:fs';
import ts from 'typescript';
import { execSync } from 'node:child_process';
const files = execSync("find src/lib/clairmark/server src/app/api -name '*.ts'").toString().trim().split('\n');
const all = new Set();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  if (!/error:|notice:|message:/.test(src)) continue;
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true);
  function v(n) {
    if (ts.isPropertyAssignment(n) && ['error', 'notice', 'message'].includes(n.name.getText(sf))) {
      const init = n.initializer;
      if (ts.isStringLiteral(init)) {
        const s = init.text;
        if (/\p{L}/u.test(s) && s.includes(' ') && !['webhook_non_configure','signature_invalide','json_invalide','evenement_sans_identifiant','traitement_impossible'].includes(s)) all.add(s);
      } else if (ts.isConditionalExpression(init)) {
        for (const b of [init.whenTrue, init.whenFalse]) if (ts.isStringLiteral(b) && /\p{L}/u.test(b.text) && b.text.includes(' ')) all.add(b.text);
      } else if (ts.isBinaryExpression(init)) {
        for (const side of [init.left, init.right]) if (ts.isStringLiteral(side) && /\p{L}/u.test(side.text) && side.text.includes(' ')) all.add(side.text);
      }
    }
    ts.forEachChild(n, v);
  }
  v(sf);
}
const extra = JSON.parse(fs.readFileSync('/tmp/fr-extra.json', 'utf8'));
const have = new Set(extra);
const add = [...all].filter((k) => !have.has(k));
fs.writeFileSync('/tmp/fr-extra.json', JSON.stringify([...extra, ...add]));
console.log('server strings added', add.length);
