import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const dryRun = process.argv.includes('--dry');
const dictEn = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/dict/en.json'), 'utf8'));
const dictHe = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/dict/he.json'), 'utf8'));
const missing = new Set();
const files = [];

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['api', 'node_modules'].includes(e.name)) continue;
      walk(full);
    } else if (e.name.endsWith('.tsx')) files.push(full);
  }
}
walk(path.join(root, 'src/app'));

function addMissing(key) {
  if (dictEn[key] === undefined && dictHe[key] === undefined) missing.add(key);
}

function wrapLiteralText(lit) {
  const raw = lit.text;
  if (!raw || !/\p{L}/u.test(raw)) return null;
  addMissing(raw);
  return `t(${JSON.stringify(raw)})`;
}

/** Transforme un objet pageMetadata({...}) en texte source avec t() et locale. */
function transformPageMetaObject(obj, sf) {
  let text = obj.getText(sf);
  const local = [];
  let hasLocale = false;
  for (const prop of obj.properties) {
    if (!ts.isPropertyAssignment(prop)) continue;
    const name = prop.name.getText(sf).replace(/['"]/g, '');
    if (name === 'locale') hasLocale = true;
    if (['title', 'description', 'ogTitle', 'imageAlt'].includes(name)) {
      if (ts.isStringLiteral(prop.initializer)) {
        const wrapped = wrapLiteralText(prop.initializer);
        if (wrapped) {
          const start = prop.initializer.getStart(sf) - obj.getStart(sf);
          const end = prop.initializer.getEnd() - obj.getStart(sf);
          local.push({ start, end, text: wrapped });
        }
      } else if (prop.initializer.getText(sf) === 'SITE_DESCRIPTION') {
        addMissing('Clairmark audite la preuve sociale d’un site SaaS : 26 critères orientés confiance et qualité, un score sur 100, un plan d’action daté et un badge public. Rapport complet gratuit.');
        const start = prop.initializer.getStart(sf) - obj.getStart(sf);
        const end = prop.initializer.getEnd() - obj.getStart(sf);
        local.push({ start, end, text: 't(SITE_DESCRIPTION)' });
      }
    }
  }
  local.sort((a, b) => b.start - a.start);
  for (const e of local) text = text.slice(0, e.start) + e.text + text.slice(e.end);
  if (!hasLocale) {
    // Insère locale avant l'accolade fermante, avec une virgule si nécessaire.
    const closeIdx = text.lastIndexOf('}');
    let inner = text.slice(0, closeIdx).replace(/\s+$/, '');
    if (!inner.endsWith(',')) inner += ',';
    text = `${inner}\n  locale,\n}`;
  }
  return { text, edited: local.length > 0 || !hasLocale };
}

/** Édits (positions dans le fichier) pour les appels pageMetadata d'un generateMetadata existant. */
function pageMetaEdits(obj, sf, edits) {
  let hasLocale = false;
  let lastPropEnd = null;
  for (const prop of obj.properties) {
    if (!ts.isPropertyAssignment(prop)) continue;
    const name = prop.name.getText(sf).replace(/['"]/g, '');
    if (name === 'locale') hasLocale = true;
    lastPropEnd = prop.getEnd();
    if (['title', 'description', 'ogTitle', 'imageAlt'].includes(name)) {
      if (ts.isStringLiteral(prop.initializer)) {
        const wrapped = wrapLiteralText(prop.initializer);
        if (wrapped) edits.push({ start: prop.initializer.getStart(sf), end: prop.initializer.getEnd(), text: wrapped });
      } else if (prop.initializer.getText(sf) === 'SITE_DESCRIPTION') {
        addMissing('Clairmark audite la preuve sociale d’un site SaaS : 26 critères orientés confiance et qualité, un score sur 100, un plan d’action un badge public. Rapport complet gratuit.');
        edits.push({ start: prop.initializer.getStart(sf), end: prop.initializer.getEnd(), text: 't(SITE_DESCRIPTION)' });
      }
    }
  }
  if (!hasLocale) {
    const closeIdx = obj.getEnd() - 1;
    const beforeClose = srcGlobal.slice(lastPropEnd ?? obj.getStart(sf), closeIdx).trim();
    if (lastPropEnd && !beforeClose.startsWith(',')) {
      edits.push({ start: lastPropEnd, end: lastPropEnd, text: ',' });
    }
    edits.push({ start: closeIdx, end: closeIdx, text: '\n  locale,\n' });
  }
  return true;
}

let srcGlobal = '';
const processed = [];

for (const file of files) {
  let src = fs.readFileSync(file, 'utf8');
  if (/(\/app\/layout\.tsx|\/\(auth\)\/layout\.tsx|\/app\/app\/layout\.tsx|\/app\/admin\/layout\.tsx)$/.test(file)) continue;
  if (!/metadata|generateMetadata/.test(src)) continue;
  srcGlobal = src;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  let needsImport = false;
  let changed = false;

  for (const stmt of sf.statements) {
    if (ts.isVariableStatement(stmt) && stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
      const decl = stmt.declarationList.declarations[0];
      if (!decl || decl.name.getText(sf) !== 'metadata' || !decl.initializer) continue;
      const init = decl.initializer;
      if (ts.isCallExpression(init) && init.expression.getText(sf) === 'pageMetadata' && init.arguments[0] && ts.isObjectLiteralExpression(init.arguments[0])) {
        const { text: objText } = transformPageMetaObject(init.arguments[0], sf);
        edits.push({
          start: stmt.getStart(sf),
          end: stmt.getEnd(),
          text: `export async function generateMetadata(): Promise<Metadata> {\n  const { locale, t } = await getI18n();\n  return pageMetadata(${objText});\n}`,
        });
        needsImport = true;
        changed = true;
      } else if (ts.isObjectLiteralExpression(init)) {
        let objText = init.getText(sf);
        const local = [];
        for (const prop of init.properties) {
          if (!ts.isPropertyAssignment(prop)) continue;
          const name = prop.name.getText(sf).replace(/['"]/g, '');
          if (name === 'title') {
            if (ts.isStringLiteral(prop.initializer)) {
              const wrapped = wrapLiteralText(prop.initializer);
              if (wrapped) local.push({ start: prop.initializer.getStart(sf) - init.getStart(sf), end: prop.initializer.getEnd() - init.getStart(sf), text: wrapped });
            } else if (ts.isObjectLiteralExpression(prop.initializer)) {
              for (const sub of prop.initializer.properties) {
                if (ts.isPropertyAssignment(sub) && ts.isStringLiteral(sub.initializer)) {
                  const subName = sub.name.getText(sf);
                  if (subName === 'default' || subName === 'absolute') {
                    const wrapped = wrapLiteralText(sub.initializer);
                    if (wrapped) local.push({ start: sub.initializer.getStart(sf) - init.getStart(sf), end: sub.initializer.getEnd() - init.getStart(sf), text: wrapped });
                  }
                }
              }
            }
          } else if (name === 'description' && ts.isStringLiteral(prop.initializer)) {
            const wrapped = wrapLiteralText(prop.initializer);
            if (wrapped) local.push({ start: prop.initializer.getStart(sf) - init.getStart(sf), end: prop.initializer.getEnd() - init.getStart(sf), text: wrapped });
          }
        }
        if (local.length) {
          local.sort((a, b) => b.start - a.start);
          for (const e of local) objText = objText.slice(0, e.start) + e.text + objText.slice(e.end);
          edits.push({
            start: stmt.getStart(sf),
            end: stmt.getEnd(),
            text: `export async function generateMetadata(): Promise<Metadata> {\n  const { t } = await getI18n();\n  return ${objText};\n}`,
          });
          needsImport = true;
          changed = true;
        }
      }
    }

    if (ts.isFunctionDeclaration(stmt) && stmt.name?.getText(sf) === 'generateMetadata' && stmt.body) {
      const bodyStart = stmt.body.getStart(sf);
      const bodyText = stmt.body.getText(sf);
      let hasPageMeta = false;
      function visit(node) {
        if (ts.isCallExpression(node) && node.expression.getText(sf) === 'pageMetadata' && node.arguments[0] && ts.isObjectLiteralExpression(node.arguments[0])) {
          hasPageMeta = true;
          pageMetaEdits(node.arguments[0], sf, edits);
        }
        ts.forEachChild(node, visit);
      }
      visit(stmt.body);
      if (hasPageMeta) {
        if (!/getI18n/.test(bodyText)) {
          edits.push({ start: bodyStart + 1, end: bodyStart + 1, text: '\n  const { locale, t } = await getI18n();' });
          needsImport = true;
        } else if (/const \{ t \} = await getI18n\(\)/.test(bodyText)) {
          const idx = src.indexOf('const { t } = await getI18n();', bodyStart);
          if (idx >= 0) edits.push({ start: idx, end: idx + 'const { t } = await getI18n();'.length, text: 'const { locale, t } = await getI18n();' });
        }
        changed = true;
      }
    }
  }

  if (!changed) continue;
  if (needsImport && !/from '@\/i18n\/server'/.test(src)) {
    edits.push({ start: 0, end: 0, text: `import { getI18n } from '@/i18n/server';\n` });
  }
  // Supprime les positions dupliquées exactes (même start/end/text).
  const seen = new Set();
  const unique = edits.filter((e) => {
    const k = `${e.start}:${e.end}:${e.text}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  unique.sort((a, b) => b.start - a.start || b.end - a.end);
  for (const e of unique) src = src.slice(0, e.start) + e.text + src.slice(e.end);
  if (!dryRun) fs.writeFileSync(file, src);
  processed.push(path.relative(root, file));
}

fs.writeFileSync('/tmp/i18n-metadata-report.json', JSON.stringify({ processed, missing: [...missing] }, null, 1));
console.log('processed', processed.length, 'missing', missing.size, [...missing].slice(0, 20));
