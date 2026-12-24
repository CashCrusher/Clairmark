import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const root=process.cwd();
const files=[];
function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory()){if(['api','node_modules'].includes(e.name))continue;walk(p);}else if(e.name.endsWith(('.tsx'))&&!e.name.startsWith('layout'))files.push(p);}}
walk(path.join(root,'src/app'));walk(path.join(root,'src/components'));
const dict=JSON.parse(fs.readFileSync(path.join(root,'src/i18n/dict/en.json'),'utf8'));
const out=[];
function fr(s){const t=s.trim();if(t.length<2||!/\p{L}/u.test(t))return false;if(/^(https?:|mailto:|#|\/)/i.test(t))return false;if(!/\s/.test(t)&&!/[À-ÿ]/.test(t)&&!/^[A-Z]/.test(t))return false;return /[éèêàçùôûîïœ’]/.test(t)||/\s/.test(t);}
for(const file of files){
 const src=fs.readFileSync(file,'utf8');const sf=ts.createSourceFile(file,src,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 function visit(n){
  if(ts.isJsxText(n)){const k=n.getText(sf).replace(/\s+/g,' ').trim();if(fr(k)&&!/(^|\s)[{}]/.test(k))out.push({file:path.relative(root,file),line:sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1,kind:'jsx',text:k});}
  if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)){
   const p=n.parent;const isProp=(ts.isPropertyAssignment(p)||ts.isPropertySignature(p))&&p.name===n;
   const isTCall=ts.isCallExpression(p)&&['t','translate','localizeText'].includes(p.expression.getText(sf));
   const isImport=ts.isImportDeclaration(p)||ts.isImportSpecifier(p);
   const isJSXAttr=ts.isJsxAttribute(p);
   if(!isProp&&!isTCall&&!isImport&&!isJSXAttr&&fr(n.text))out.push({file:path.relative(root,file),line:sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1,kind:'str',text:n.text.slice(0,160)});
  }
  if(ts.isTemplateExpression(n)){const txt=n.getText(sf);if(/[éèêàçùôûîïœ’]/.test(txt)||/\s/.test(txt.slice(1,-1)))out.push({file:path.relative(root,file),line:sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1,kind:'tpl',text:txt.slice(0,160)});}
  ts.forEachChild(n,visit);
 }
 visit(sf);
}
const byFile={};for(const o of out){byFile[o.file]=(byFile[o.file]||0)+1;}
console.log('total',out.length,'files',Object.keys(byFile).length);
console.log(Object.entries(byFile).sort((a,b)=>b[1]-a[1]).map(([f,c])=>c+' '+f).join('\n'));
fs.writeFileSync('/tmp/remaining-fr.json',JSON.stringify(out,null,1));
