// Shared by split.mjs, build.mjs and where.mjs. Text is handled as latin1, one character a byte, so nothing is ever re-encoded.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
export const sha = s => crypto.createHash('sha256').update(Buffer.from(s,'latin1')).digest('hex');
export const read = f => fs.readFileSync(f,'latin1');
export function put(f,s){ fs.mkdirSync(path.dirname(f),{recursive:true}); fs.writeFileSync(f,s,'latin1'); }
export const parts = file => partsOf(read(file));
export function partsOf(text){
  return text.split('\n').filter(l=>l && l[0]!=='#').map(l=>{ const i=l.indexOf(' | '); return { file:l.slice(0,i).trim(), begins:l.slice(i+3) }; });
}
export const utf = s => Buffer.from(s,'latin1').toString('utf8'), lat = s => Buffer.from(s,'utf8').toString('latin1');
// one line a card / position / puzzle, so git and a person can read it; back to one compact line in the build
export function pretty(v,d=0){
  const c=JSON.stringify(v); if(d>=4 || v===null || typeof v!=='object' || c.length<200) return c;
  const pad=' '.repeat(d+1), end='\n'+' '.repeat(d);
  return Array.isArray(v) ? '[\n'+v.map(x=>pad+pretty(x,d+1)).join(',\n')+end+']'
    : '{\n'+Object.keys(v).map(k=>pad+JSON.stringify(k)+':'+pretty(v[k],d+1)).join(',\n')+end+'}';
}
// JSON as Python's json.dumps writes it ("a": 1, "b": 2), which the piece sets and one puzzle pool use
export function spaced(v){
  if(v===null || typeof v!=='object') return JSON.stringify(v);
  return Array.isArray(v) ? '['+v.map(spaced).join(', ')+']' : '{'+Object.keys(v).map(k=>JSON.stringify(k)+': '+spaced(v[k])).join(', ')+'}';
}
// A token in a part stands for a file in data/:  @@b64:f@@ its bytes in base64   @@raw:f@@ its text as it is
//   "@@json:f@@" (with the quotes) the JSON on one line   "@@jsonp:f@@" the same with Python's spaces   "@@str:f@@" (with the quotes) the text as a JS string
export const TOKEN = /"@@(json|jsonp|str):([^@\n]+)@@"|@@(b64|raw):([^@\n]+)@@/g;
export function expand(s, src, get=f=> read(path.join(src,f))){
  return s.replace(TOKEN,(m,k1,f1,k2,f2)=>{ const k=k1||k2, t=get(f1||f2);
    if(k==='b64') return Buffer.from(t,'latin1').toString('base64');
    if(k==='raw') return t;
    return lat(k==='jsonp' ? spaced(JSON.parse(utf(t))) : JSON.stringify(k==='json' ? JSON.parse(utf(t)) : utf(t)));
  });
}
