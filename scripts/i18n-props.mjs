import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const root=process.cwd();
const dry=process.argv.includes('--dry');
const PROPS=new Set(['title','body','label','description','detail','question','answer','tagline','summary','note','text','hint','eyebrow','header','ctaLabel','ctaNote','badge','period','priceNote']);
const files=[];
function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory()){if(['api','node_modules'].includes(e.name))continue;walk(p);}else if(e.name.endsWith('.tsx'))files.push(p);}}
walk(path.join(root,'src/app'));walk(path.join(root,'src/components'));
let count=0,filesChanged=0;const missing=new Set();
for(const file of files){
 if(/(\/app\/layout\.tsx|\/\(auth\)\/layout\.tsx|\/app\/app\/layout\.tsx|\/app\/admin\/layout\.tsx)$/.test(file))continue;
 let src=fs.readFileSync(file,'utf8');
 const isClient=/^\s*['"]use client['"]/.test(src);
 const sf=ts.createSourceFile(file,src,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const edits=[];let changed=false;
 function hasT(fn){return fn.body&&/const t = useT\(\)|const t = await getT\(\)|const \{ locale, t \} = await getI18n\(\)|const \{ t \} = await getI18n\(\)/.test(fn.body.getText(sf));}
 function visit(n){
  if(ts.isJsxExpression(n)&&n.expression){
   const e=n.expression;
   if(ts.isPropertyAccessExpression(e)&&PROPS.has(e.name.getText(sf))){
    const parent=n.parent;
    if(!(ts.isJsxAttribute(parent))){
     // ignore if already t(e)
     const txt=e.getText(sf);
     if(!/^t\(/.test(txt)){
      // ensure t exists in an ancestor function
      let p=n.parent;let ok=false;
      while(p){if(ts.isFunctionLike(p)){if(hasT(p)){ok=true;break;}}p=p.parent;}
      if(ok){
       edits.push({start:e.getStart(sf),end:e.getEnd(),text:`t(${txt})`});
       // if not key in dict and looks French, note
       changed=true;count++;
      }
     }
    }
   }
  }
  ts.forEachChild(n,visit);
 }
 visit(sf);
 if(!changed)continue;
 edits.sort((a,b)=>b.start-a.start);
 for(const ed of edits)src=src.slice(0,ed.start)+ed.text+src.slice(ed.end);
 if(!dry)fs.writeFileSync(file,src);
 filesChanged++;
}
console.log({count,filesChanged});
