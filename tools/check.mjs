// node tools/check.mjs            do the files here agree?          node tools/check.mjs HEAD    does this commit agree with itself? (ship.sh runs this)
import path from 'node:path'; import { read, sha, expand, parts } from './lib.mjs'; import { root, committed, oldWorkDropped } from './guard.mjs';
const ref=process.argv[2];
if(ref){ const c=committed(ref); if(!c || c.why){ console.error('PAGE AND PARTS DISAGREE: '+(c?c.id.slice(0,7)+' '+c.why:'no such commit')); process.exit(1); } console.log(`agree: ${c.id.slice(0,7)} builds ${c.page}`); }
else{ const S=path.join(root,'src'); let b=''; try{ b=sha(parts(path.join(S,'parts.txt')).map(p=>expand(read(path.join(S,p.file)),S)).join('')); }catch(e){ console.error('PAGE AND PARTS DISAGREE: '+e.message); process.exit(1); }
  const o=oldWorkDropped(); if(o){ console.error(o); process.exit(1); }
  const p=sha(read(path.join(root,'index.html'))); if(p!==b){ console.error('PAGE AND PARTS DISAGREE: build, or split'); process.exit(1); } console.log('agree: '+p); }
