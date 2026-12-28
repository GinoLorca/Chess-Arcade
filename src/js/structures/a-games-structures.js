  /* ---- A game's pawn structures (2026-11-24): the named structures its pawns stood in, found by the rules above in the
     game's pawn boards (ghpIndex), kept by game id for the session. psOf(g) reads one game now; psGet(g) is what's known
     (null: not read yet) and never does any work, so a row can ask it while it is drawn. The reading is the background's
     (psTick): a few milliseconds at a time, the rows on screen first, only while Game History is on screen and never
     during a game of yours. A row whose game was read after it was drawn gets its line in place (psRow), nothing else
     on the page is touched. psAll() is every game of the list, for the numbers: it asks for the rest to be read.
     What was read is kept on this device too (about 30 bytes a game; 2,350 games: 0.6 s of work, a list drawn with its
     names at once instead of growing them), and read again when the rules change (PS_V, the rules' version) or a game's moves do.
     A stretch is { id, m (1: colors reversed, role a is Black's), f (the form), a, z (first and last ply), n (plies),
     p (the ply to open: where it first stands) }. ---- */
  var PS_OF = new Map(), PS_GEN = 0, PS_BY = null, PS_T = 0, PS_Q = null, PS_QI = 0, PS_ASK = false, PS_WANT = false;
  var PS_V = 1, PS_KEY = 'wavyChessPrepPawnStructures', PS_MAX = 5000, PS_DISK = null, PS_NEW = false, PS_KEEPT = 0;
  function psReady(){
    if(PS_BY) return;
    psCompile(PS_RULES);
    PS_BY = Object.create(null);
    PS_RULES.rules.forEach(r=>{ PS_BY[r.id] = r; });
  }
  function psCard(id){ psReady(); return PS_BY[id] || null; }              // what is known of a structure: its rule's entry (id, card, name, aka, mirror, sym, forms, roles)
  function psName(id){ const c = psCard(id); return c ? c.name : ''; }
  // "the Carlsbad structure", "the Advance structure"; a long name goes without the word, one that starts with a square without "the"
  function psThe(id){ const n = psName(id); return (/^[a-h][1-8] /.test(n) ? '' : 'the ')+n+(n.split(' ').length > 3 || /structure$/i.test(n) ? '' : ' structure'); }
  // your side of it: role a is White's, or Black's with colors reversed
  function psRole(g, s){ return (ghMyColor(g, ghMe())==='white')===!s.m ? 'a' : 'b'; }
  function psGet(g){
    if(!PS_OF || !g) return null;
    const mv = g.moves || '', x = PS_OF.get(g.id);
    if(x && x.mv===mv) return x.s;
    const d = psDisk().get(String(g.id)), sg = psSig(mv);
    if(d===undefined || d.slice(0, sg.length + 1)!==sg+'|') return null;
    const s = psUnpack(d.slice(sg.length + 1));
    if(!s){ PS_DISK.delete(String(g.id)); return null; }
    PS_OF.set(g.id, { mv, s });
    return s;
  }
  // ---- kept on this device: a line a game, "id|its moves' length and end|stretch;stretch" (a stretch: the rule's place in
  // PS_RULES, m, f, a, z, p; n is z - a + 1) ----
  function psSig(mv){ return mv.length.toString(36)+mv.slice(-6).replace(/\s/g, '_'); }
  function psPack(s){ return s.map(x=> [PS_RULES.rules.indexOf(PS_BY[x.id]).toString(36), x.m, x.f, x.a, x.z, x.p].join('.')).join(';'); }
  function psUnpack(t){
    const out = [];
    if(t) for(const u of t.split(';')){
      const k = u.split('.'), r = PS_RULES.rules[parseInt(k[0], 36)], a = Number(k[3]), z = Number(k[4]), p = Number(k[5]);
      if(k.length!==6 || !r || !(k[1]==='0' || k[1]==='1') || !(a >= 0 && z >= a && p >= a && p <= z)) return null;
      out.push({ id:r.id, m:Number(k[1]), f:k[2], a, z, n:z - a + 1, p });
    }
    return out;
  }
  function psDiskHead(){ return 'ps'+PS_V+'|'+PS_RULES.version; }
  function psDisk(){
    if(PS_DISK) return PS_DISK;
    PS_DISK = new Map();
    let t = '';
    try{ t = localStorage.getItem(PS_KEY) || ''; }catch(e){}
    const L = t.split('\n');
    if(L[0]===psDiskHead()) for(let i = 1; i < L.length; i++){ const j = L[i].indexOf('|'); if(j > 0) PS_DISK.set(L[i].slice(0, j), L[i].slice(j + 1)); }
    return PS_DISK;
  }
  function psKeep(){
    PS_KEEPT = 0;
    if(!PS_NEW) return;
    PS_NEW = false;
    const D = psDisk();
    PS_OF.forEach((x, id)=>{ id = String(id); if(!x.no && !/[|\n]/.test(id)) D.set(id, psSig(x.mv)+'|'+psPack(x.s)); });
    let cut = D.size - PS_MAX;
    if(cut > 0) for(const id of [...D.keys()]){ if(cut-- <= 0) break; D.delete(id); }              // the ones kept longest go first
    const out = [psDiskHead()];
    D.forEach((v, id)=> out.push(id+'|'+v));
    try{ localStorage.setItem(PS_KEY, out.join('\n')); }catch(e){}
  }
  function psOf(g){
    const mv = g.moves || '', x = PS_OF.get(g.id);
    if(x && x.mv===mv) return x.s;
    psReady();
    const k = psGet(g);
    if(k) return k;
    const ix = ghpIndex(g), s = ix.pw.length ? psGameStretches(ix.pw, ix.pl.length - 1) : [];
    PS_OF.set(g.id, { mv, s });
    PS_NEW = true; PS_GEN++;
    return s;
  }
  // every game of the list (the site tab, no bots) that has been read: { n games, done, ready (all read), list:[{ g, s }] }
  function psAll(base){
    base = base || ghBaseList();
    const list = [];
    base.forEach(g=>{ const s = psGet(g); if(s) list.push({ g, s }); });
    const ready = list.length===base.length;
    if(!ready && (!PS_WANT || !PS_T)){ PS_WANT = true; psSoon(); }        // (being read already: its queue stays as it is)
    return { n:base.length, done:list.length, ready, list };
  }
  function psMay(){ return currentView==='history' && !document.hidden && !olBusy(); }
  function psSoon(){ PS_ASK = true; if(!PS_T) PS_T = setTimeout(psTick, 0); }
  // a Game History redraw: the views with rows (the list, Groups, Positions, Openings' games) have theirs read
  function psEnsure(){ if(PS_OF && (PS_WANT || !(ctOn() || ttOn() || gaOn() || gzOn() || ghbOn()))) psSoon(); }
  function psRows(){ return [...document.querySelectorAll('#view-history .history-row')].filter(r=> r._ghG); }
  // what to read, in order: the rows on screen, the other rows shown, then (once the numbers want them) every game
  function psQueue(){
    const on = [], off = [], all = [], seen = new Set(), vh = window.innerHeight || 800;
    const todo = psRows().filter(r=> !psGet(r._ghG)).map(r=>{ const b = r.getBoundingClientRect(); return [r._ghG, b.width ? (b.bottom > 0 && b.top < vh ? 2 : 1) : 0]; });
    todo.forEach(([g, w])=>{ if(!w || seen.has(g.id)) return; seen.add(g.id); (w===2 ? on : off).push(g); });
    if(PS_WANT) ghBaseList().forEach(g=>{ if(!seen.has(g.id) && !psGet(g)) all.push(g); });
    return on.concat(off, all);
  }
  function psTick(){
    PS_T = 0;
    if(!psMay()){ PS_Q = null; return; }                                    // asked again by the next redraw of Game History
    if(ghScrollBusy()){ PS_T = setTimeout(psTick, 250); return; }
    if(PS_ASK || !PS_Q){
      PS_ASK = false; PS_Q = psQueue(); PS_QI = 0;
      psRows().forEach(r=>{ if(psGet(r._ghG)) psRow(r, r._ghG); });         // read meanwhile by something else: its line
    }
    const t0 = performance.now(), got = new Set();
    while(PS_QI < PS_Q.length && performance.now() - t0 < 8){ const g = PS_Q[PS_QI++]; if(!psGet(g)){ try{ psOf(g); }catch(e){ PS_OF.set(g.id, { mv:g.moves || '', s:[], no:true }); PS_GEN++; } got.add(g.id); } }
    if(got.size) psRows().forEach(r=>{ if(got.has(r._ghG.id)) psRow(r, r._ghG); });
    if(PS_QI < PS_Q.length){ PS_T = setTimeout(psTick, 10); if(PS_WANT) psnTick(PS_Q.length - PS_QI); return; }
    const all = PS_WANT;
    PS_Q = null; PS_WANT = false;
    if(PS_NEW && !PS_KEEPT) PS_KEEPT = setTimeout(psKeep, 1500);
    // the numbers' turn: counted in one task, drawn in the next (nothing on screen changes but them)
    if(all && GH_UI.view==='positions') setTimeout(()=>{ if(GH_UI.view!=='positions') return; psnNow(null); setTimeout(()=>{ if(GH_UI.view==='positions') ghRender(); }, 0); }, 0);
  }
  // the names of a game's row: each structure once, in the order they stood
  function psLabel(s){ const out = [], had = new Set(); s.forEach(x=>{ if(!had.has(x.id) && psName(x.id)){ had.add(x.id); out.push(x); } }); return out; }
  // a row's line: blank when the game has no named structure, else a button per name (two at most, then +N), each opening
  // the game where that structure first stands. Written only when it changes; a game not read yet is asked for
  function psRow(row, g){
    if(!PS_OF) return false;
    const s = psGet(g);
    if(!s){ psSoon(); return false; }
    const L = psLabel(s), sig = L.map(x=> x.id+'.'+x.p).join(' ');
    if((row._ps || '')===sig) return false;
    const op = row.querySelector('.gh-open'), was = row.querySelector('.gh-ps-l');
    if(!op) return false;
    row._ps = sig;
    const fa = was && was.contains(document.activeElement) ? document.activeElement.dataset.k : '';
    if(was) was.remove();
    if(L.length) op.appendChild(psLine(g, L));
    if(fa){ const b = row.querySelector('.gh-ps[data-k="'+fa+'"]') || row; b.focus({ preventScroll:true }); }
    return true;
  }
  function psLine(g, L){
    const el = ghEl('div', 'gh-ps-l');
    L.slice(0, 2).forEach((x, i)=>{
      const b = ghEl('button', 'gh-ps');
      b.type = 'button';
      b.dataset.k = i; b.dataset.id = x.id; b.dataset.p = x.p;
      b.title = 'Open at move '+Math.max(1, Math.ceil(x.p/2))+', where '+psThe(x.id)+' first stands';
      b.setAttribute('aria-label', b.title);
      const t = ghEl('span', 'gh-ps-t');
      psName(x.id).split(' ').forEach((w, j)=>{ if(j) t.appendChild(document.createTextNode(' ')); t.appendChild(w.indexOf('-') > 0 ? ghEl('span', 'gh-ps-w', w) : document.createTextNode(w)); });      // "d-pawn" never breaks at its hyphen
      b.appendChild(t);
      if(!i && L.length > 1) b.appendChild(document.createTextNode('\u00a0\u00b7'));        // the dot stays with the first name: a second line starts with its name
      el.appendChild(b);
    });
    if(L.length > 2){
      const m = ghEl('span', 'gh-ps-n', '+'+(L.length - 2));
      m.title = 'Then '+L.slice(2).map(x=> psName(x.id)).join(', then ');
      el.appendChild(m);
    }
    el.addEventListener('click', e=>{
      const b = e.target.closest('.gh-ps');
      if(!b) return;                  // beside the names: the row's click (the game opens)
      e.stopPropagation();
      ghOpenGame(g, { at:{ ply:Number(b.dataset.p) } });
    });
    el.addEventListener('keydown', e=>{ if(e.key==='Enter' || e.key===' ') e.stopPropagation(); });      // the name's press isn't the row's
    return el;
  }
  try{ document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && currentView==='history') psEnsure(); }); }catch(e){}
