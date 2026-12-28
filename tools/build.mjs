// node build.mjs [--src src] [--parts parts.txt] [--out dist/index.html] [--map map.json] [--check]
import path from 'node:path'; import fs from 'node:fs'; import vm from 'node:vm';
import { parts, read, put, sha, expand } from './lib.mjs'; import { root, pageIsFree, oldWorkDropped, stamp } from './guard.mjs';
const A=process.argv.slice(2), arg=(n,d)=>{ const i=A.indexOf('--'+n); return i<0?d:A[i+1]; };
const src=arg('src',path.join(root,'src')), P=parts(arg('parts',path.join(root,'src/parts.txt'))), out=arg('out',path.join(root,'index.html'));
const t0=performance.now(); let html='', line=1; const map=[], bad=[], listed=new Set(), used=new Set();
for(const p of P){
  if(listed.has(p.file)) bad.push(p.file+' is listed twice in parts.txt'); listed.add(p.file);
  const f=path.join(src,p.file); if(!fs.existsSync(f)){ bad.push(p.file+' is in parts.txt but not in src'); continue; }
  const raw=read(f); if(/^(<<<<<<<|>>>>>>>) /m.test(raw)) bad.push(p.file+' still has merge marks'); if(!raw.endsWith('\n')) bad.push(p.file+' does not end with a new line');
  if(p.begins!=='(the top)' && !raw.startsWith(p.begins)) bad.push(p.file+': its first line does not begin as parts.txt says');
  map.push([line,p.file]); const s=expand(raw,src,f=>{ used.add(f); return read(path.join(src,f)); }); html+=s; for(let i=s.indexOf('\n');i>=0;i=s.indexOf('\n',i+1)) line++;
}
// a file under css/, html/ or js/ that parts.txt leaves out would silently not ship
for(const d of ['css','html','js']) for(const e of fs.readdirSync(path.join(src,d),{recursive:true,withFileTypes:true}))
  if(e.isFile() && e.name[0]!=='.'){ const f=path.relative(src,path.join(e.parentPath,e.name)); if(!listed.has(f)) bad.push(f+' is in src but not in parts.txt'); }
for(const f of listed) if(fs.existsSync(path.join(src,f)) && read(path.join(src,f)).includes('\r')) bad.push(f+' has Windows line endings');
for(const f of used) if(/\.svg\.txt$|\.b64$/.test(f) && read(path.join(src,f)).includes('\n')) bad.push(f+' has a new line in it, which would break the picture');
for(const e of fs.readdirSync(path.join(src,'data'),{recursive:true,withFileTypes:true})) if(e.isFile() && e.name[0]!=='.'){ const f=path.relative(src,path.join(e.parentPath,e.name)); if(!used.has(f)) console.error('  note: '+f+' is used by no part'); }
if(bad.length){ console.error('NOT BUILT\n  '+bad.join('\n  ')); process.exit(1); }
const t1=performance.now();
if(A.includes('--check')){   // the script's syntax, an error named by its part (nothing runs)
  const at=html.indexOf('\n<script>\n')+10, js=html.slice(at,html.lastIndexOf('</script>')), l0=html.slice(0,at).split('\n').length-1;
  try{ new vm.Script(Buffer.from(js,'latin1').toString('utf8'),{filename:'index.html',lineOffset:l0}); }
  catch(e){ // each part alone names the one at fault (a cut never falls inside a statement)
    for(const p of P) if(/^js\//.test(p.file) && !/00-open|99-close/.test(p.file)) try{ new vm.Script('(function(){"use strict";'+Buffer.from(read(path.join(src,p.file)),'latin1').toString('utf8')+'\n})',{filename:p.file}); }
      catch(e2){ const k=+(/\.js:(\d+)/.exec(e2.stack)||[])[1]; console.error('SYNTAX '+e2.message+' at '+p.file+':'+k); process.exit(1); }
    const n=+(/index\.html:(\d+)/.exec(e.stack)||[])[1], m=map.filter(x=>x[0]<=n).pop(); console.error('SYNTAX '+e.message+' at '+m[1]+':'+(n-m[0]+1)); process.exit(1); }
}
// what split.mjs compares with, to see edits not built yet
const S={page:sha(html),files:{}}; for(const f of [...listed,...used]) S.files[f]=sha(read(path.join(src,f))); if(out===path.join(root,'index.html')){ const w=fs.existsSync(out)&&read(out)===html?oldWorkDropped():pageIsFree(); if(w){ console.error('NOT BUILT: '+w); process.exit(1); } put(stamp,JSON.stringify(S)); }
put(out,html); put(arg('map',path.join(root,'.page-map.json')),JSON.stringify(map));
console.log(`built ${out}: ${P.length} parts, ${line-1} lines, ${html.length} bytes, sha256 ${sha(html)}, ${(t1-t0).toFixed(0)} ms`+(A.includes('--check')?`, syntax ok ${(performance.now()-t1).toFixed(0)} ms`:''));
