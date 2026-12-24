import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const dictEn = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/dict/en.json'), 'utf8'));
const dictHe = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/dict/he.json'), 'utf8'));

function listFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['node_modules', '.next', 'api', 'dict', 'content'].includes(e.name)) continue;
      listFiles(p, out);
    } else if (e.name.endsWith('.tsx') || e.name.endsWith('.ts')) out.push(p);
  }
  return out;
}
const files = [...listFiles(path.join(root, 'src/app')), ...listFiles(path.join(root, 'src/components')), ...listFiles(path.join(root, 'src/lib'))];
for (const extraFile of ['src/lib/clairmark/server', 'src/app/api']) { if (fs.existsSync(path.join(root, extraFile))) files.push(...listFiles(path.join(root, extraFile))); }
const fileSet = new Set(files);
const sources = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
const clientSet = new Set(files.filter((f) => /^\s*['"]use client['"]/.test(sources.get(f))));

function resolveImport(from, spec) {
  let base;
  if (spec.startsWith('@/')) base = path.join(root, 'src', spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const ext of ['.tsx', '.ts', '/index.tsx', '/index.ts']) {
    if (fileSet.has(base + ext)) return base + ext;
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
      const r = resolveImport(file, m[1]);
      if (r && !clientSet.has(r)) {
        clientSet.add(r);
        changed = true;
      }
    }
  }
}

const keys = new Set();
for (const file of clientSet) {
  const src = sources.get(file);
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  function visit(node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const v = node.text;
      if (dictEn[v] !== undefined) keys.add(v);
      const norm = v.replace(/\s+/g, ' ').trim();
      if (dictEn[norm] !== undefined) keys.add(norm);
    }
    if (ts.isTemplateExpression(node)) {
      const raw = node.getText(sf).slice(1, -1).replace(/\$\{[^}]*\}/g, '{x}');
      if (dictEn[raw] !== undefined) keys.add(raw);
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
}
// Clés utilisées en pratique par les composants clients (t explicites et dynamiques).
const extra = ['Langue', 'Connexion', 'Se connecter', 'Créer un compte', 'Mot de passe oublié', 'Espace client', 'Retour au site', 'Se déconnecter', 'Auditer mon site', 'Auditer un autre site', 'Mes sites', 'Compte', 'Aide', 'Tarifs', 'Méthode', 'Fonctionnalités', 'Agences', 'Ressources', 'À propos', 'Contact', 'Statut', 'Accueil', 'Légal', 'Mentions légales', 'Confidentialité', "Conditions d’utilisation", 'Conditions de vente', 'Sous-traitants', 'Centre d’aide', 'Nouveautés', 'Statut du service', 'Développeurs', 'Informations légales', 'Ajouter à mon profil LinkedIn'];
extra.forEach((k) => { if (dictEn[k] !== undefined) keys.add(k); });

const enSubset = {};
const heSubset = {};
for (const k of keys) {
  enSubset[k] = dictEn[k];
  heSubset[k] = dictHe[k] ?? k;
}
fs.writeFileSync(path.join(root, 'src/i18n/dict/client-en.json'), JSON.stringify(enSubset));
fs.writeFileSync(path.join(root, 'src/i18n/dict/client-he.json'), JSON.stringify(heSubset));
console.log('client files', clientSet.size, 'subset keys', keys.size, 'bytes en', JSON.stringify(enSubset).length, 'he', JSON.stringify(heSubset).length);
