// The guard: src/ and index.html must always say the same. Used by build.mjs, split.mjs, check.mjs and ship.sh.
import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process'; import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
import { sha, read, expand, partsOf } from './lib.mjs';
export const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const git=(a,o={})=>execFileSync('git',['-C',root,...a],{maxBuffer:2**30,stdio:['pipe','pipe','ignore'],...o});
export const isCommit=r=>{ try{ return git(['rev-parse','--verify','-q',r+'^{commit}']).toString().trim(); }catch(e){ return ''; } };
// A commit's page, and the page its own src/ builds, both read out of git (no checkout, nothing written)
const seen=new Map();
export function committed(ref){
  const id=isCommit(ref); if(!id) return null; if(seen.has(id)) return seen.get(id);
  const files=git(['ls-tree','-r','-z','--name-only',id,'--','src','index.html']).toString().split('\0').filter(Boolean);
  const out=git(['cat-file','--batch'],{input:files.map(f=>id+':'+f).join('\n')+'\n'}), M=new Map(); let at=0;
  for(const f of files){ const e=out.indexOf(10,at), n=+out.toString('latin1',at,e).split(' ')[2]; M.set(f,out.toString('latin1',e+1,e+1+n)); at=e+1+n+1; }
  const r={ id, page:M.has('index.html')?sha(M.get('index.html')):'', built:'', why:'', files:new Map([...M].map(([f,t])=>[f,sha(t)])) };
  if(!M.has('src/parts.txt')) r.why='has no src/ (from before the split)';
  else try{ const used=new Set(); r.built=sha(partsOf(M.get('src/parts.txt')).map(p=>{ if(!M.has('src/'+p.file)) throw Error(p.file+' was not committed');
      return expand(M.get('src/'+p.file),'',f=>{ if(!M.has('src/'+f)) throw Error(f+' was not committed'); used.add('src/'+f); return M.get('src/'+f); }); }).join(''));
    const P=new Set(partsOf(M.get('src/parts.txt')).map(p=>'src/'+p.file)), x=files.find(f=>/^src\/(js|css|html)\//.test(f)&&!P.has(f)); if(x) r.why=x+' is not in parts.txt';
    else if(r.built!==r.page) r.why='src/ and index.html do not say the same';
    else{ const y=files.find(f=>/^src\/data\//.test(f)&&!used.has(f)); if(y) r.why=y+' is used by no part (git rm it, or it goes public for nothing)'; } }catch(e){ r.why=e.message; }
  seen.set(id,r); return r;
}
export const stamp=path.join(root,'.page-state.json');
const last=()=>{ try{ return JSON.parse(read(stamp)); }catch(e){ return null; } };
// An old branch (no src/) being merged, and index.html still as it was before: its work was dropped by mistake
export function oldWorkDropped(){
  const c=committed('MERGE_HEAD'), h=committed('HEAD'); if(!c || !c.why || !h) return '';
  return sha(read(path.join(root,'index.html')))===h.page ? `nothing of the branch being merged (${c.id.slice(0,7)}, ${c.why}) is in index.html. Bring its index.html in as text (git checkout -m -- index.html, settle it), then: node tools/split.mjs` : '';
}
// May index.html be written over? Only when it holds nothing src/ lacks: it is the last build here, or what committed src/ builds.
export function pageIsFree(){
  for(const h of ['MERGE_HEAD','CHERRY_PICK_HEAD','REBASE_HEAD']){ const c=committed(h); if(c && c.why) return `the commit being merged (${c.id.slice(0,7)}) ${c.why}. Settle index.html as text, then: node tools/split.mjs`; }
  const f=path.join(root,'index.html'); if(!fs.existsSync(f)) return '';
  const now=sha(read(f)), l=last(); if(l && l.page===now) return '';
  for(const r of ['HEAD','MERGE_HEAD','origin/main']){ const c=committed(r); if(c && c.built===now) return ''; }
  return 'index.html holds edits that src/ does not. If a tool or an old branch made them: node tools/split.mjs. If two branches from after the split clashed: git checkout HEAD -- index.html, then build';
}
// Parts with edits that neither the last build here nor a commit holds: split.mjs must not write over them.
export function editedParts(files){
  const l=last(), C=['HEAD','MERGE_HEAD','CHERRY_PICK_HEAD','origin/main'].map(committed).filter(Boolean);
  return files.filter(f=>{ const h=sha(read(path.join(root,'src',f))); return !(l && l.files[f]===h) && !C.some(c=>c.files.get('src/'+f)===h); });
}
// Parts the page would take BACK to a version git already holds: the page was made from an older page, so split.mjs must not write them.
export function goingBack(files,text){
  return files.filter(f=>{ const b=Buffer.from(text(f),'latin1'), id=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'); let log='';
    try{ log=git(['log','--format=','--raw','--no-abbrev','--no-renames','-m','HEAD','--','src/'+f]).toString(); }catch(e){} return log.includes(id); });
}
