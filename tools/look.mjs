// node look.mjs [src]  sizes by kind, the largest parts, long lines left in code, and whether each cut falls between whole pieces
import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { parts, read } from './lib.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))), src=process.argv[2]||path.join(root,'src'), P=parts(path.join(root,'src/parts.txt')).filter(p=>fs.existsSync(path.join(src,p.file)));
const K={}, rows=[]; let odd=[], long=[];
for(const p of P){ const s=read(path.join(src,p.file)), n=s.split('\n').length-1, k=p.file.split('/')[0]; K[k]??={files:0,lines:0,bytes:0}; K[k].files++; K[k].lines+=n; K[k].bytes+=s.length; rows.push([n,s.length,p.file]);
  s.split('\n').forEach((l,i)=>{ if(l.length>3000) long.push([p.file,i+1,l.length]); });
  if(k==='js' && !/00-open|99-close/.test(p.file)) try{ new vm.Script('(function(){"use strict";'+s+'\n})'); }catch(e){ odd.push(p.file+': '+e.message); }
  if(k==='css'){ const c=s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/"[^"\n]*"|'[^'\n]*'/g,''); let d=0,min=0; for(const x of c){ if(x==='{')d++; if(x==='}'){d--; min=Math.min(min,d);} } if(d||min) odd.push(p.file+': braces '+d+' '+min); }
}
const D=fs.readdirSync(path.join(src,'data'),{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>path.join(e.parentPath,e.name)); const X={}; for(const f of D){ const e=path.extname(f), z=fs.statSync(f).size; X[e]??=[0,0]; X[e][0]++; X[e][1]+=z; }
console.log(K,X); rows.sort((a,b)=>b[0]-a[0]); console.log('largest:',rows.slice(0,14).map(r=>r.join(' ')).join(' | ')); const v=rows.map(r=>r[0]).sort((a,b)=>a-b); console.log('median lines',v[v.length>>1],'over 1000:',v.filter(x=>x>1000).length,'over 1500:',v.filter(x=>x>1500).length); console.log('largest by bytes:',[...rows].sort((a,b)=>b[1]-a[1]).slice(0,8).map(r=>r[2]+' '+r[1]).join(' | '));
console.log('long lines left',long.length,long.reduce((a,x)=>a+x[2],0)); console.log([...new Set(long.map(x=>x[0]))].join(', ')); console.log('cuts inside a piece:',odd);
