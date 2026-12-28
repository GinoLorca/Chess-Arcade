// node tools/where.mjs 59830 (a line of the built index.html -> its part and line)   node where.mjs js/train-it/run.js:12 (back)
import { fileURLToPath } from 'node:url'; import { read } from './lib.mjs'; import path from 'node:path';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const q=process.argv[2], M=JSON.parse(read(process.argv[3]||path.join(root,'.page-map.json')));
if(/^\d+$/.test(q)){ const m=M.filter(x=>x[0]<=+q).pop(); console.log(m[1]+':'+(+q-m[0]+1)); }
else{ const [f,n]=q.split(':'); const m=M.find(x=>x[1]===f); console.log(m?m[0]+(+n||1)-1:'no such part'); }
