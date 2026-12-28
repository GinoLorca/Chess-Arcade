// node split.mjs index.html [--src src] [--parts parts.txt] [--dry] [--older] [--force]
// Cuts index.html into the parts of parts.txt, writes only the files that change, and says which.
//   --dry    say what would change, write nothing
//   --older  a page from before some parts existed: their lines stay in the part before (else a missing one stops the split)
//   --fix    where a first line was edited, write its new words into parts.txt
//   --force  write over parts edited since the last split (else they stop it)
// It never deletes: a data file nothing uses any more is named at the end.
import path from 'node:path'; import fs from 'node:fs';
import { parts, read, put, sha, expand, pretty, spaced, utf, lat } from './lib.mjs'; import { root, editedParts, goingBack, pageIsFree, stamp } from './guard.mjs';
const A=process.argv.slice(2), arg=(n,d)=>{ const i=A.indexOf('--'+n); return i<0?d:A[i+1]; };
if(!A[0]||A[0].startsWith('--')) A.unshift(path.join(root,'index.html'));
const src=arg('src',path.join(root,'src')), P=parts(arg('parts',path.join(root,'src/parts.txt'))), DRY=A.includes('--dry');
const t0=performance.now(), html=read(A[0]); if(/@@(json|jsonp|str|b64|raw):/.test(html)) stop('the page itself holds a token mark (@@raw: ...)');
if(/^(<<<<<<<|>>>>>>>) /m.test(html)) stop('the page still has merge marks'); if(!html.endsWith('\n')) stop('the page does not end with a new line');
function stop(m){ console.error('NOT SPLIT: '+m); process.exit(1); }
const L=html.split('\n'); L.pop();
const old=f=>{ const p=path.join(src,f); return fs.existsSync(p)?read(p):null; };

// --- the cuts
const notes=[]; let from=0; const cuts=[]; const gone=[];
P.forEach((p,i)=>{
  if(p.begins==='(the top)'){ cuts.push([0,p.file]); return; }
  let n=-1; for(let k=from+(i?1:0);k<L.length;k++) if(L[k].startsWith(p.begins)){ n=k; break; }
  if(n<0){ gone.push([p,cuts.length]); return; }
  cuts.push([n,p.file]); from=n;
});
// a first line edited by hand: its neighbors in the last split find it again
for(const [p,at] of gone){
  const mine=old(p.file), prevF=P[P.findIndex(x=>x.file===p.file)-1].file, prev=old(prevF); let hit=-1;
  if(mine && prev){ const a=mine.split('\n').slice(1,9), b=prev.split('\n').slice(0,-1).slice(-8), lo=at?cuts[at-1][0]:0, hi=at<cuts.length?cuts[at][0]:L.length; let best=0;
    for(let k=lo+1;k<hi;k++){ let s=0; a.forEach((x,j)=>{ if(x.trim() && L[k+1+j]===x) s++; }); b.forEach((x,j)=>{ if(x.trim() && L[k-b.length+j]===x) s++; }); if(s>best){ best=s; hit=k; } }
    if(best<5) hit=-1; }
  if(hit>=0){ notes.push(`first line of ${p.file} was edited (line ${hit+1}); put its new words in parts.txt: ${utf(L[hit].slice(0,70))}`); cuts.push([hit,p.file]); if(A.includes('--fix') && !DRY){ const pf=arg('parts',path.join(root,'src/parts.txt')), w=L[hit].slice(0,60).trimEnd(); put(pf,read(pf).split('\n').map(l=>l.startsWith(p.file+' ')&&l.endsWith(' | '+p.begins)?l.slice(0,l.length-p.begins.length)+w:l).join('\n')); } }
  else if(A.includes('--older')) notes.push(`${p.file} is not in this page; its lines, if any, are in the part before it`);
  else stop(`no line begins with "${p.begins}" (${p.file}). Its first line was edited or removed: fix its words in parts.txt, or --older`);
}
cuts.sort((a,b)=>a[0]-b[0]);
// the same first line twice between its neighbors: the first is taken, and said (a pasted copy higher up would move the cut)
cuts.forEach(([n,f],i)=>{ const w=P.find(p=>p.file===f).begins, to=i+1<cuts.length?cuts[i+1][0]:L.length; if(w!=='(the top)') for(let k=n+1;k<to;k++) if(L[k].startsWith(w)){ notes.push(`"${utf(w)}" stands twice, on lines ${n+1} and ${k+1}: ${f} begins at the first. Is that right?`); break; } });

// --- pictures, sounds and big data lines out of the code, each to its own file
const files=new Map(), data=new Map();
function group(lines,i,file){   // the set a "move: 'data:...'" line belongs to
  const ind=/^ */.exec(lines[i])[0].length;
  for(let k=i-1;k>=0&&k>i-60;k--){ const m=/^( *)(?:(?:const|let|var) )?['"]?([\w-]+)['"]?\s*[:=]\s*\{\s*(\/\/.*)?$/.exec(lines[k]); if(m && m[1].length<ind) return m[2]+'-'; } return ''; }
function keep(dir,name,ext,body){
  for(let k=1;;k++){ const f=`data/${dir}/${name}${k>1?'-'+k:''}.${ext}`; if(!data.has(f)){ data.set(f,body); return f; } if(data.get(f)===body) return f; } }
function lift(lines,file){
  const dir=path.basename(file).replace(/\.\w+$/,'').replace(/^\d+-/,''), isJs=file.startsWith('js/');
  return lines.map((s,i)=>{
    if(s.length<1000) return s; let m;
    if(isJs && s.length>=3000 && (m=/^(\s*(?:const|let|var) (\w+) = )([\[{].*[\]}])(;.*)$/.exec(s))){
      try{ const v=JSON.parse(utf(m[3])); const k=lat(JSON.stringify(v))===m[3]?'json':lat(spaced(v))===m[3]?'jsonp':''; if(k) return `${m[1]}"@@${k}:${keep(dir,m[2],'json',lat(pretty(v))+'\n')}@@"${m[4]}`; }catch(e){}
    }
    if(isJs && (m=/^(\s*(\w+)\s*:\s*|\s*const (\w+) = )("(?:[^"\\]|\\.)*")([,;]?.*)$/.exec(s)) && m[4].length>=1000){
      try{ const v=JSON.parse(utf(m[4])); if(lat(JSON.stringify(v))===m[4]) return `${m[1]}"@@str:${keep(dir,m[2]||m[3],v.startsWith('<svg')?'svg':'txt',lat(v))}@@"${m[5]}`; }catch(e){}
    }
    const nameAt=j=>{ const b=s.slice(0,j), g=isJs?group(lines,i,file):''; let x;
      if(x=/\brel="([\w-]+)"(?!.*\brel=)/.exec(b)) return x[1];
      const all=[...b.matchAll(/--([\w-]+)\s*:|(?:const|let|var)\s+(\w+)\s*=|(?:^|[\s{,])['"]?([A-Za-z][\w-]*)['"]?\s*:\s*['"]/g)]; if(all.length){ const y=all.at(-1); return y[1]||y[2]||g+y[3]; }
      if(x=/\.([\w-]+)\s*\{[^{}]*$/.exec(b)) return x[1]; if(x=/\bid="([\w-]+)"(?!.*\bid=")/.exec(b)) return x[1]; return 'picture'; };
    s=s.replace(/(data:([a-z]+\/[\w.+-]+);base64,(?:'\s*\+\s*')?)([A-Za-z0-9+\/]{800,}=*)/g,(all,head,mime,b,j)=>{
      const buf=Buffer.from(b,'base64'); const ext={'audio/mpeg':'mp3','image/jpeg':'jpg','application/manifest+json':'json'}[mime]||mime.split('/')[1].replace(/\W.*/,'');
      return buf.toString('base64')===b ? `${head}@@b64:${keep(dir,nameAt(j),ext,buf.toString('latin1'))}@@` : `${head}@@raw:${keep(dir,nameAt(j),ext+'.b64',b)}@@`; });
    return s.replace(/(url\("data:image\/svg\+xml,)([^"]{1000,})(?="\))/g,(all,head,b,j)=>`${head}@@raw:${keep(dir,nameAt(j),'svg.txt',b)}@@`);
  });
}
const state=src===path.join(root,'src')?stamp:path.join(src,'.last-split.json'), was=fs.existsSync(state)?JSON.parse(read(state)):null;
cuts.forEach(([n,f],i)=>{ const e=i+1<cuts.length?cuts[i+1][0]:L.length; if(e<=n) stop('empty part '+f); files.set(f,lift(L.slice(n,e),f).join('\n')+'\n'); });
for(const [f,b] of data) files.set(f,b);

// --- prove it before writing: the parts, put together in memory, are the page
const back=cuts.map(([,f])=>expand(files.get(f),src,f=>data.get(f))).join('');
if(back!==html) stop('the parts would not build the same page (nothing written)');

const changed=[], added=[], edited=[];
for(const [f,b] of files){ const o=old(f); if(o===null) added.push(f); else if(o!==b)changed.push(f); }
if(state===stamp){ const e=new Set(editedParts(changed)); edited.push(...changed.filter(f=>e.has(f))); }
if(state===stamp && changed.length && A[0]===path.join(root,'index.html') && !pageIsFree() && !A.includes('--force')) stop('the page holds nothing that src/ lacks; the newer edits are in src/. Run: node tools/build.mjs');
if(edited.length && !A.includes('--force')) stop('edited in src since the last split, and different in this page: '+edited.join(', ')+'. Settle those by hand, or --force to take the page\'s version');
if(state===stamp && !A.includes('--force')){ const g=goingBack(changed,f=>files.get(f)); if(g.length) stop('this page was made from an older page: it would undo newer work in '+g.join(', ')+'. Commit src/, make the change again on the page of HEAD, then split; or --force to undo that work on purpose'); }
if(!DRY){ for(const f of [...added,...changed]) put(path.join(src,f),files.get(f)); if(cuts.map(([,f])=>expand(read(path.join(src,f)),src)).join('')!==html) stop('the files on disk do not build this page (two names that differ only in capitals?)'); const S={page:sha(html),files:{}}; for(const [f,b] of files) S.files[f]=sha(b); put(state,JSON.stringify(S)); }
const unused=was?Object.keys(was.files).filter(f=>!files.has(f)):[];
console.log(`${DRY?'would write':'split'} ${A[0]} sha256 ${sha(html)}: ${cuts.length} parts and ${data.size} data files; ${added.length} new, ${changed.length} changed, ${files.size-added.length-changed.length} the same (${(performance.now()-t0).toFixed(0)} ms)`);
if(added.length && added.length<40) console.log('  new:     '+added.join('\n           ')); if(changed.length) console.log('  changed: '+changed.join('\n           '));
if(unused.length) console.log('  no longer used (left in place): '+unused.join(', ')); notes.forEach(n=>console.log('  note: '+n));
