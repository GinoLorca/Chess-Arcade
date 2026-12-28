  // ---- What mates did I miss? (6.5) ----
  function gaDrawMate(md, frag){
    const K = md.mate, c = gaCard('ga-mate', 'What mates did I miss?', 'Found by the engine');
    const top = ghEl('div', 'ga-num ga-mtop');
    c.appendChild(top);
    if(K.wait){
      top.appendChild(ghEl('p', 'ct-vs ga-reading', 'Reading '+(md.W.length - md.eunread).toLocaleString('en-US')+' of '+ghoN(md.W.length, 'game')+'\u2026'));
      gaX(c); frag.appendChild(c); return;
    }
    const m = K.m, ch = m.f + m.x;
    if(K.games.length && ch){
      if(ch >= TT_RING) top.appendChild(ttRing(m.f / ch, 'Found '+m.f+' of '+ch));
      const nb = ghEl('div', 'ga-num');
      if(m.x){
        const b = gaBtn('ga-b ct-big ga-big', String(m.x), 'mchip', 'mate|big');
        b.dataset.chip = 'x'; b.dataset.b = '0'; b.dataset.n = String(m.x);
        b.setAttribute('aria-label', 'You missed '+m.x+' of '+ch+' forced mates: show them on the boards below');
        nb.appendChild(b);
      } else { const z = ghEl('span', 'ct-big ga-big', '0'); z.dataset.n = '0'; nb.appendChild(z); }
      nb.appendChild(ghEl('span', 'ct-what', 'missed'));
      nb.appendChild(ghEl('span', 'ct-vs', 'of '+ghoN(ch, 'forced mate')+' \u00b7 found '+m.f));
      top.appendChild(nb);
    }
    gaSay(c, md.say['ga-mate']);
    const x = gaX(c);
    if(!md.W.length){ frag.appendChild(c); return; }
    const chip = (n, ch1, b, fid, lab)=>{ const t = gaBtn('ga-b', String(n), 'mchip', fid); t.dataset.chip = ch1; t.dataset.b = String(b); t.dataset.n = String(n); t.setAttribute('aria-label', lab+': show them on the boards below'); return t; };
    if(K.games.length){
      const rows = ghEl('div', 'ga-mrows');
      [1, 2, 3].forEach(k=>{
        const B = m.b[k], n = B.f + B.x;
        if(!n) return;
        const w = k===1 ? 'Mate in 1' : k===2 ? 'Mate in 2' : 'Mate in 3 or more', p = ghEl('p', 'ga-ln ga-mb');
        p.dataset.b = String(k);
        p.appendChild(document.createTextNode(w+': you found '));
        p.appendChild(B.f ? chip(B.f, 'f', k, 'mate|f|'+k, 'You found '+B.f+' '+w.toLowerCase()) : document.createTextNode('0'));
        p.appendChild(document.createTextNode(' of '+n+(n >= GHO_MIN ? ' ('+Math.round(100*B.f/n)+'%)' : '')));
        if(B.x){ p.appendChild(document.createTextNode(' \u00b7 ')); p.appendChild(chip(B.x, 'x', k, 'mate|x|'+k, 'You missed '+B.x+' '+w.toLowerCase())); p.appendChild(document.createTextNode(' missed')); }
        rows.appendChild(p);
      });
      if(m.w){ const p = ghEl('p', 'ga-ln'); p.append(document.createTextNode('Not kept, still winning: '), chip(m.w, 'w', 0, 'mate|w', 'Not kept, still winning: '+m.w)); rows.appendChild(p); }
      if(m.k){ const p = ghEl('p', 'ga-ln'); p.append(document.createTextNode('Your clock ran out with a mate on the board: '), chip(m.k, 'k', 0, 'mate|k', 'Your clock ran out with a mate on the board: '+m.k)); rows.appendChild(p); }
      const o = K.o, on = o.f + o.x;
      if(on){
        const p = ghEl('p', 'ga-ln ga-mopp');
        p.appendChild(document.createTextNode('Mates against you: they found '));
        p.appendChild(o.f ? chip(o.f, 'o', 0, 'mate|o', 'They found '+o.f+' of their forced mates') : document.createTextNode('0'));
        p.appendChild(document.createTextNode(' of '+on+' \u00b7 '));
        const esc = ghEl('span', 'ga-nw');
        esc.append(document.createTextNode('you escaped '), o.x ? chip(o.x, 'e', 0, 'mate|e', 'You escaped '+o.x+' of their forced mates') : document.createTextNode('0'));
        p.appendChild(esc);
        rows.appendChild(p);
      }
      if(rows.firstChild) x.appendChild(rows);
    }
    // coverage: which games had engine scores, from which source; the rest open as one list (to review them)
    const no = md.W.length - K.games.length, cv = ghEl('p', 'ct-vs ga-cov');
    if(K.games.length){
      cv.appendChild(document.createTextNode('From '));
      cv.appendChild(gaGo(K.games.length.toLocaleString('en-US'), { ga:'eng:y' }, 'mate|cov', gaOpenLab(K.games.length, 'with engine scores', 'in '+gaWinWords(md.v))));
      const by = [];
      if(K.nr) by.push(K.nr+' reviewed by Chess Arcade');
      if(K.nl) by.push(K.nl+' analyzed on Lichess');
      cv.appendChild(document.createTextNode(' of '+ghoN(md.W.length, 'game')+' with engine scores: '+by.join(', ')+'.'));
      cv.appendChild(ghEl('span', 'info-only', ' Forced mates: the engine saw a mate in 5 moves or fewer.'));
    }
    if(no){
      if(K.games.length) cv.appendChild(document.createTextNode(' '));
      const b = gaGo(no.toLocaleString('en-US')+' not scored', { ga:'eng:n' }, 'mate|no', gaOpenLab(no, 'with no engine scores', 'in '+gaWinWords(md.v)));
      b.dataset.n = String(no);
      cv.appendChild(b);
      cv.appendChild(document.createTextNode(K.games.length ? '.' : ': review one, or have Lichess analyze it.'));
    }
    x.appendChild(cv);
    gaSrc(x, 'Found: you gave the mate, or won another way first. Missed: your move let the mate slip, leaving you under 7 pawns ahead or facing a mate. Still winning: you stayed 7 pawns or more ahead. Mates against you: their forced mates; you escaped the ones they missed.');
    gaDrawMm(md, x);
    frag.appendChild(c);
  }
  // ---- the boards (#ga-mom): every chance of the chip, a board each (the Tactics tab's Moments) ----
  var GA_IO = null, GA_MB = new Map();       // the boards' observer; the boards drawn (60 kept)
  function gaMomSlot(md, frag){
    let box = document.getElementById('ga-mom');
    if(!box){ box = ghEl('section', 'ct-card ga-mom ga-wide'); box.id = 'ga-mom'; box.setAttribute('aria-labelledby', 'ga-mom-h'); box.hidden = true; GA.msig = ''; }
    frag.appendChild(box);
  }
  var GA_MCHIPS = [['x', 'You missed'], ['f', 'You found'], ['w', 'Still winning'], ['k', 'Clock ran out'], ['e', 'Your escapes'], ['o', 'Their mates'],
    ['n', 'Mate in 1 not played'], ['y', 'Mate in 1 played']];
  var GA_MDEF = ['x', 'n', 'f', 'w', 'k', 'e', 'o', 'y'];          // the chip shown first: a miss, the engine's before the rules check's
  var GA_MRULE = { n:1, y:1 };                                // the rules check's chips (Checked by Chess Arcade)
  function gaMomKeep(x, chip, b){ return x.chip===chip && (!b || x.b===b); }
  function gaDrawMoments(){
    const box = document.getElementById('ga-mom'), md = GA.model, K = md && md.mate;
    if(!box) return;
    const MM = md && md.mm && !md.mm.wait ? md.mm.items : [];
    const items = (K && !K.wait ? K.items.filter(x=> x.chip) : []).concat(MM);
    if(!items.length){ if(box.firstChild) box.textContent = ''; box.hidden = true; GA.msig = ''; return; }
    const fo = gaFolded('ga-mate');
    if(box.hidden!==fo) box.hidden = fo;
    const n = (ch, b)=> items.filter(x=> gaMomKeep(x, ch, b)).length;
    let mm = GA.mm || { chip:'', b:0, shown:0 };
    if(!mm.chip || !n(mm.chip, 0) || !mm.u){ const d = GA_MDEF.find((k)=> n(k, 0)) || 'x'; if(d!==mm.chip) mm = { chip:d, b:0, shown:0 }; }
    if(mm.b && !n(mm.chip, mm.b)) mm = { chip:mm.chip, b:0, shown:0, u:mm.u };
    GA.mm = mm;
    const L = items.filter(x=> gaMomKeep(x, mm.chip, mm.b));
    L.sort((a, b)=> (mm.chip==='x' || mm.chip==='n' ? (a.e.res==='win' ? 1 : 0) - (b.e.res==='win' ? 1 : 0) : 0) || b.e.at - a.e.at || b.it.p - a.it.p);
    const N = gaPhone() ? 6 : 12, shown = L.slice(0, Math.max(N, mm.shown || 0));
    if(GA.ps!==PIECE_SVG){ GA.ps = PIECE_SVG; GA.psN = (GA.psN || 0) + 1; GA_MB.clear(); }
    const msig = GA.sig+'|'+JSON.stringify(mm)+'|'+shown.length+'|'+GA.psN+'|'+(gaPhone() ? 1 : 0);
    if(msig===GA.msig && box.firstChild) return;
    const fa = document.activeElement, fid = fa && box.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
    GA.msig = msig;
    box.textContent = '';
    const head = ghEl('div', 'ct-mom-h ga-momh'), ht = ghEl('div', ''), h = ghEl('h3', 'ct-h ga-qh', 'Forced mates on the board');
    h.id = 'ga-mom-h';
    h.appendChild(ghEl('span', 'ct-chip ga-tag', GA_MRULE[mm.chip] ? 'Checked by Chess Arcade' : 'Found by the engine'));
    ht.appendChild(h);
    head.appendChild(ht);
    // the engine's chips and their lengths in one row; the rules check's in a row of its own under its tag (never mixed)
    const chips = ghEl('div', 'ct-chips ga-mchips'), rules = ghEl('div', 'ct-chips ga-mchips ga-mrules');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Show: found by the engine');
    rules.setAttribute('role', 'group');
    rules.setAttribute('aria-label', 'Show: checked by Chess Arcade');
    rules.appendChild(ghEl('span', 'ct-chip ga-tag', 'Checked by Chess Arcade'));
    GA_MCHIPS.forEach(([k, w])=>{
      const c = n(k, 0);
      if(!c && k!==mm.chip) return;
      const b = gaBtn('ct-chip is-all'+(GA_MRULE[k] ? ' ga-mrule' : ''), w+' '+c, 'mgchip', 'mg|'+k);
      b.dataset.chip = k; b.dataset.b = '0';
      if(GA_MRULE[k]) b.setAttribute('aria-label', w+' '+c+', checked by Chess Arcade');
      b.setAttribute('aria-pressed', mm.chip===k ? 'true' : 'false');
      (GA_MRULE[k] ? rules : chips).appendChild(b);
    });
    [1, 2, 3].forEach(k=>{
      const c = n(mm.chip, k);
      if(!c) return;
      const b = gaBtn('ct-chip is-all ga-mbk', (k===1 ? 'Mate in 1' : k===2 ? 'Mate in 2' : 'Mate in 3 or more')+' ('+c+')', 'mgchip', 'mgb|'+k);
      b.dataset.chip = mm.chip; b.dataset.b = mm.b===k ? '0' : String(k);
      b.setAttribute('aria-pressed', mm.b===k ? 'true' : 'false');
      chips.appendChild(b);
    });
    if(chips.firstChild) head.appendChild(chips);
    if(rules.children.length > 1) head.appendChild(rules);
    box.appendChild(head);
    const grid = ghEl('div', 'ct-mgrid ga-mgrid');
    GA.mby = new Map();
    shown.forEach(x=>{ const card = gaMomCard(x); GA.mby.set(card.dataset.fid, x); grid.appendChild(card); });
    box.appendChild(grid);
    const acts = ghEl('div', 'ct-acts ga-macts');
    if(L.length > shown.length){
      const k = Math.min(N, L.length - shown.length), b = gaBtn('ct-l ct-more', 'Show '+k+' more', 'mmore', 'mmore');
      b.setAttribute('aria-label', 'Show '+k+' more of '+L.length);
      acts.appendChild(b);
    }
    // practice the mates you miss most (the Puzzles drill by theme)
    const mb = K && K.m ? K.m.b : null, top = (mb ? [1, 2, 3].filter(k=> mb[k].x).sort((a, b)=> mb[b].x - mb[a].x || a - b)[0] : 0)
      || (MM.some(x=> x.chip==='n') ? 1 : 0);
    if(top){
      const b = gaBtn('ct-l', 'Practice mates in '+top, 'mprac', 'mprac');
      b.dataset.key = 'mateIn'+top;
      b.setAttribute('aria-label', 'Practice mates in '+top+' in the Puzzles drill');
      acts.appendChild(b);
    }
    if(acts.firstChild) box.appendChild(acts);
    gaMomFill(grid);
    if(fid){ const el = Array.from(box.querySelectorAll('[data-fid]')).find(y=> y.dataset.fid===fid); if(el) try{ el.focus({ preventScroll:true }); }catch(e){} }
  }
  // one chance: the position before the move (a found mate: its first position), your side at the bottom; what you played,
  // what came of it from your side, the clock, the day and the source; "You marked it too" when your tactic marks have it
  function gaMomCard(x){
    const e = x.e, g = e.g, it = x.it, me = e.color==='white' ? 'w' : 'b', toks = gaToks(g), n = toks.length;
    const lab = (p)=> ghClampLabel(p, toks[p - 1], 0), mv = (p)=> Math.ceil(p / 2);
    const b = ghEl('button', 'ct-m ga-mm is-'+x.chip);
    b.type = 'button'; b.dataset.act = 'mopen';
    b.dataset.gid = String(g.id); b.dataset.ply = String(it.p); b.dataset.side = it.side;
    b.dataset.fid = 'mm|'+g.id+'|'+it.side+'|'+it.p;
    b.appendChild(ghEl('span', 'ct-mbd'));
    const L = [];
    const N = gaMateNo(it);
    if(x.src==='c'){
      L.push('Mate in 1 for you \u00b7 you played '+lab(it.p));
      L.push(it.out==='y' ? 'Checkmate' : 'Not mate \u00b7 then '+ctRes(e.res).toLowerCase());
    } else if(it.side==='o' && (it.out==='f' || it.out==='c')){
      L.push('After '+(it.p0 > 1 ? lab(it.p0 - 1) : 'the start')+' they had mate in '+it.n0+' \u00b7 they played '+lab(it.p0));
      const H = { mate:'Checkmate', resign:'You resigned', outoftime:'Your clock ran out', timeout:'You left the game', abandoned:'You left the game' };
      L.push(H[it.how] || 'You lost');
    } else if(it.side==='o'){
      L.push('After '+(it.p0 > 1 ? lab(it.p0 - 1) : 'the start')+' they had mate in '+it.n0+(it.p <= n ? ' \u00b7 they played '+lab(it.p) : ''));
      L.push(it.out==='d' ? 'Drawn with their mate on the board' : 'After it: '+gaScoreW(it.af, me)+' \u00b7 then '+ctRes(e.res).toLowerCase());
    } else if(it.out==='f' || it.out==='c'){
      L.push('Mate in '+N+' for you \u00b7 you played '+lab(it.p0));
      const H = { mate:'Checkmate', resign:'They resigned', outoftime:'They ran out of time', timeout:'They left the game', abandoned:'They left the game' };
      L.push(H[it.how] || 'You won');
    } else if(it.p > n){
      L.push('Mate in '+N+' for you \u00b7 after '+lab(n));
      L.push(it.out==='k' ? 'Your clock ran out' : 'Drawn with a mate on the board');
    } else {
      L.push('Mate in '+N+' for you \u00b7 you played '+lab(it.p)+(it.p0 < it.p ? ' \u00b7 mate in '+it.n0+' from move '+mv(it.p0) : ''));
      L.push(it.out==='d' ? 'Drawn with a mate on the board' : 'After it: '+gaScoreW(it.af, me)+' \u00b7 then '+ctRes(e.res).toLowerCase());
    }
    const k = gaMateClock(x);
    if(k) L.push((it.side==='o' ? 'They had ' : '')+gaClockW(k.me)+(it.side==='o' ? '' : ' left')+' \u00b7 took '+gaTookW(k.spent));
    L.push(ctDay(e.at)+' \u00b7 '+GA_SRC_W[x.src]);
    const l1 = ghEl('span', 'ct-mmv ga-ml1');
    l1.appendChild(ghEl('b', '', L[0]));
    const xg = EG.get(g.id);
    if(xg && xg.all && xg.n===n){ const ph = hpfPhaseOf({ mid:xg.m, end:xg.s, N:xg.n }, Math.min(x.q, xg.n)); l1.appendChild(ghEl('span', 'ct-mph', CT_PHASES[ph])); }
    b.appendChild(l1);
    L.slice(1).forEach(t=> b.appendChild(ghEl('span', 'ct-mft', t)));
    const mk = it.side==='m' && gaMateMarked(g, me, it);
    if(mk) b.appendChild(ghEl('span', 'ct-mft ga-mk', 'You marked it too'));
    b.setAttribute('aria-label', L.join('. ')+'.'+(mk ? ' You marked it too.' : '')+' Open the review there');
    return b;
  }
  // your tactic marks on the same chance: a chance of yours whose moves include the position before the move (or the
  // chance's first one) and whose names include a mate (the two are never added together; this line is their only link)
  function gaMateMarked(g, me, it){
    const T = gnTacOf(String(g.id));
    if(!T.has) return false;
    return T.list.some(c=> c.side===me && (c.plies.indexOf(it.p - 1) >= 0 || c.plies.indexOf(it.p0 - 1) >= 0) && c.keys.some(k=> GA_MATE_KEYS.has(k)));
  }
  // the boards, drawn as they come near the screen (rootMargin 600px), at most 60 kept; one drawn before goes back at once (no empty frame)
  function gaMomFill(root){
    const fill = (bd, kept)=>{
      if(bd.firstChild || !bd.isConnected) return;
      const card = bd.closest('.ct-m'), x = card && GA.mby ? GA.mby.get(card.dataset.fid) : null;
      if(!x) return;
      const flip = x.e.color==='black', key = x.e.g.id+'|'+x.q+'|'+(flip ? 1 : 0);
      let mb = GA_MB.get(key);
      if(mb){ GA_MB.delete(key); GA_MB.set(key, mb); }
      else if(kept) return;
      else {
        const at = kmAt(x.e.g, x.q);
        if(!at) return;
        try{ mb = nbMiniBoard({ fen:at.fen, flip, arrows:[], squares:[], label:'', ply:null, line:null, extra:[] }); }catch(err){ return; }
        GA_MB.set(key, mb);
        if(GA_MB.size > 60) GA_MB.delete(GA_MB.keys().next().value);
      }
      bd.appendChild(mb);
    };
    const list = root.querySelectorAll('.ct-mbd');
    if(!('IntersectionObserver' in window)){ list.forEach(bd=> fill(bd)); return; }
    if(!GA_IO){
      const cb = (ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ GA_IO.unobserve(en.target); fill(en.target); } }); };
      try{ GA_IO = new IntersectionObserver(cb, { root:document, rootMargin:'600px 0px' }); }catch(e){ GA_IO = new IntersectionObserver(cb, { rootMargin:'600px 0px' }); }
    }
    list.forEach(bd=>{ fill(bd, true); if(!bd.firstChild) GA_IO.observe(bd); });
  }
  // a chip (on the boards, or a count on the card): the boards from the first again; from the card, scrolled to them
  function gaMomChip(t){
    const fromCard = !t.closest('#ga-mom');
    GA.mm = { chip:t.dataset.chip, b:Number(t.dataset.b) || 0, shown:0, u:1 };          // u: you picked it (else the first chip follows the news)
    if(fromCard && gaFolded('ga-mate')){ GA.unf = Object.assign({}, GA.unf || {}, { 'ga-mate':true }); gaApplyFold(document.getElementById('ga-mate')); }
    gaDrawMoments();
    if(!fromCard) return;
    const box = document.getElementById('ga-mom');
    if(!box || box.hidden) return;
    window.scrollTo({ top:Math.max(0, window.scrollY + box.getBoundingClientRect().top - 12) });
    const el = box.querySelector('.ga-mbk[aria-pressed="true"]') || box.querySelector('.ct-chip[aria-pressed="true"]');
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  }
  // the review at the chance: the position with the mate on the board, nothing played (opts.mate); back here at this card
  function gaMateOpen(t){
    const x = GA.mby && GA.mby.get(t.dataset.fid);
    if(!x) return;
    const it = x.it, toks = gaToks(x.e.g);
    GA.back = { y:window.scrollY, fid:t.dataset.fid };
    GA.y = null;
    const M = { ply:x.q + 1, n:gaMateNo(it), src:x.src, kind:it.side==='o' ? 'e' : it.out==='c' ? 'f' : it.out };
    if(it.side==='o'){ M.n = it.nAt; M.n0 = it.n0; M.pre = it.p0 > 1 ? ghClampLabel(it.p0 - 1, toks[it.p0 - 2], 0) : ''; }
    ghOpenGame(x.e.g, { at:{ ply:x.q }, mate:M });
  }
  GA_ACTS.mchip = gaMomChip;
  GA_ACTS.mgchip = gaMomChip;
  GA_ACTS.mopen = gaMateOpen;
  GA_ACTS.mmore = ()=>{ const mm = GA.mm || { chip:'x', b:0, shown:0 }, N = gaPhone() ? 6 : 12; GA.mm = Object.assign({}, mm, { shown:Math.max(N, mm.shown || 0) + N }); gaDrawMoments(); };
  GA_ACTS.mprac = (t)=> ttPractice(t.dataset.key);

  // ---- Mate in 1 on the board (spec 6.5's option and 10; the user's yes of 2026-11-20): Checked by Chess Arcade. Chess
  // Arcade's own move rules, not an engine: at every position where you were to move and had a mate in 1, did your move
  // mate? Counted per position ("times"), in every game, chess.com included; a position where the game ended before you
  // moved isn't counted. Its own row, chips and boards, never added to the engine's. One record a game in IndexedDB
  // wavyChessPrepMateChecks (store m, keyPath id): { id, h, v:MM_V, at, m:[[p, played], ...] } (p: your ply that had a mate
  // in 1 before it; played 1 or 0; m:[] = checked, none; bad:1 = a move the rules couldn't read, nothing counted). h hashes
  // your side and the moves, so new moves or another account read the game again, as does a new MM_V. Device-only, never
  // synced; every call in try/catch; without IndexedDB the checks stay in memory for the session. The job reads 10 ms
  // slices only while Analytics is on screen and the page is visible, after the facts job, newest games first: the
  // window's games, then the rest of the history. Never the engine. ----
  var MM_V = 1, MM_DBN = 'wavyChessPrepMateChecks', MM_IDB_MS = 4000;
  var GA_MM = new Map(), GA_MM_LOADED = false, GA_MM_LOADING = false, GA_MM_IDBP = null, GA_MM_JOB = null, GA_MM_H = new WeakMap();
  var GA_MM_COST = { games:0, pos:0, ms:0 };       // what the check has cost this session (the kit reads it)
  function gaMmIdb(){
    return GA_MM_IDBP || (GA_MM_IDBP = new Promise((res)=>{
      let done = false;
      const fin = (db)=>{ if(done){ if(db) try{ db.close(); }catch(e){} return; } done = true; res(db); };
      try{
        if(typeof indexedDB==='undefined' || !indexedDB || typeof indexedDB.open!=='function'){ fin(null); return; }
        setTimeout(()=> fin(null), MM_IDB_MS);         // a store that never answers: in memory for the session
        const q = indexedDB.open(MM_DBN, 1);
        q.onupgradeneeded = ()=>{ try{ q.result.createObjectStore('m', { keyPath:'id' }); }catch(e){} };
        q.onsuccess = ()=>{ try{ fin(q.result); }catch(e){ fin(null); } };
        q.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} fin(null); };
        q.onblocked = ()=> fin(null);
      }catch(e){ fin(null); }
    }));
  }
  function gaMmLoad(){
    if(GA_MM_LOADED || GA_MM_LOADING) return;
    GA_MM_LOADING = true;
    gaMmIdb().then(db=> new Promise(res=>{
      if(!db) return res();
      try{
        const q = db.transaction('m').objectStore('m').getAll();
        q.onsuccess = ()=>{
          (q.result || []).forEach(r=>{ if(r && r.id && typeof r.h==='string' && Array.isArray(r.m) && !GA_MM.has(String(r.id))) GA_MM.set(String(r.id), r); });
          res();
        };
        q.onerror = ()=> res();
      }catch(e){ res(); }
    })).catch(()=>{}).then(()=>{ GA_MM_LOADED = true; GA_MM_LOADING = false; if(currentView==='history' && (gaOn() || gzOn())){ if(gzOn()) gzMmNews(); else gaMmNews(); gaMmKick(); } });
  }
  function gaMmPut(list){
    if(!list.length) return;
    gaMmIdb().then(db=>{
      if(!db) return;
      try{ const tx = db.transaction('m', 'readwrite'), st = tx.objectStore('m'); tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} }; list.forEach(r=> st.put(r)); }catch(e){}
    }).catch(()=>{});
  }
  // the record's hash: your side and the moves (kept per game object while its moves stay the same)
  function gaMmH(g, me){
    const mv = g.moves, c = GA_MM_H.get(g);
    if(c && c[0]===mv && c[1]===me) return c[2];
    const h = gnFnv(me+'|'+String(mv || '').trim());
    GA_MM_H.set(g, [mv, me, h]);
    return h;
  }
  // this game's check, or null when it needs checking (me: 'w' | 'b')
  function gaMmOf(g, me){ const r = GA_MM.get(String(g.id)); return r && r.v===MM_V && r.h===gaMmH(g, me) ? r : null; }
  // the rules: color c's king is attacked (the first attacker is enough); the side to move has a legal move; it can mate in one
  function gaMmChk(B, c){
    const k = findKing(B, c);
    if(k < 0) return false;
    for(let i = 0; i < 64; i++){ const p = B[i]; if(p && p.color!==c && attacksSquare(B, i, p, k)) return true; }
    return false;
  }
  function gaMmAny(st){
    const c = st.turn, B = st.board;
    for(let i = 0; i < 64; i++){
      const p = B[i];
      if(!p || p.color!==c) continue;
      const ms = pzPseudoMovesFor(st, i);
      for(let j = 0; j < ms.length; j++) if(!gaMmChk(pzApplyMoveRaw(st, ms[j]).board, c)) return true;
    }
    return false;
  }
  function gaMates1(st){
    const c = st.turn, o = c==='w' ? 'b' : 'w', B = st.board;
    for(let i = 0; i < 64; i++){
      const p = B[i];
      if(!p || p.color!==c) continue;
      const ms = pzPseudoMovesFor(st, i);
      for(let j = 0; j < ms.length; j++){
        const nx = pzApplyMoveRaw(st, ms[j]);
        if(!gaMmChk(nx.board, o) || gaMmChk(nx.board, c)) continue;       // gives check, and legal
        if(!gaMmAny(nx)) return true;
      }
    }
    return false;
  }
  // one game: [[p, played], ...] for your plies p with a mate in 1 before them; null when a move can't be read
  function gaMmCheck(g, me){
    const toks = gaToks(g), n = toks.length, m = [];
    let st = pzStartPosition();
    for(let p = 1; p <= n; p++){
      const mv = rpSanToMove(st, toks[p - 1]);
      if(!mv) return null;
      const nx = pzApplyMoveRaw(st, mv);
      if(((p % 2)===1)===(me==='w')){
        GA_MM_COST.pos++;
        if(gaMates1(st)) m.push([p, gaMmChk(nx.board, nx.turn) && !gaMmAny(nx) ? 1 : 0]);
      }
      st = nx;
    }
    return m;
  }
  function gaMmMe(g, u){ return ghMyColor(g, u)==='white' ? 'w' : 'b'; }
  function gaMmWant(){ return currentView==='history' && !document.hidden && (gaOn() || gzOn()) && GA_MM_LOADED; }
  // the row's "checking N of M games" while the window's games are read (its text only: no redraw)
  function gaMmProgress(){
    const md = GA.model, el = document.getElementById('ga-mm1-w');
    if(!md || !el || !md.mm) return;
    let k = 0;
    md.W.forEach(e=>{ if(gaMmOf(e.g, e.color==='white' ? 'w' : 'b')) k++; });
    const t = 'checking '+k.toLocaleString('en-US')+' of '+ghoN(md.W.length, 'game')+'\u2026';
    if(el.textContent!==t) el.textContent = t;
  }
  function gaMmKick(){
    // on the Puzzles tab (z): its scope first (site tab, Filters, Date), newest first, then the rest of your games; it never
    // waits on Analytics' facts job there (that job doesn't run on this tab)
    const z = gzOn();
    if(GA_MM_JOB || (GA_JOB && !z) || !gaMmWant()) return;
    const u = ghMe(), md = z ? null : GA.model, seen = new Set(), list = [], by = (a, b)=> (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
    const add = (g)=>{ const id = String(g.id); if(seen.has(id)) return; seen.add(id); list.push(g); };
    const W = z ? gzScope(u).sort(by) : md ? md.W.slice().sort((a, b)=> b.at - a.at).map(e=> e.g) : [];
    W.forEach(add);
    const nW = list.length;
    (z ? ghBaseList('all').filter(gzInBase) : ghBaseList().filter(gaInBase)).sort(by).forEach(add);
    const pk = z ? gzQKey() : GA.pk;
    if(!list.length){ if(z) GZ.mmk = pk; else GA.mmk = GA.pk; return; }
    const job = GA_MM_JOB = { list, i:0, u, out:[], nW, told:!nW || (!z && !(md && md.mm && md.mm.wait)), at:0, n:0, pk, z };
    const news = ()=> z ? gzMmNews() : gaMmNews();
    const flush = ()=>{ if(job.out.length){ gaMmPut(job.out); job.out = []; } };
    const tick = ()=>{
      if(GA_MM_JOB!==job) return;
      if(!gaMmWant() || gzOn()!==z){ flush(); GA_MM_JOB = null; return; }          // picked up again by the next redraw on its tab
      if(GA_JOB && !z){ setTimeout(tick, 100); return; }                     // the facts first (the cards wait for them)
      const t = performance.now();
      while(job.i < job.list.length && performance.now() - t < 10){
        const g = job.list[job.i++], me = gaMmMe(g, job.u);
        if(gaMmOf(g, me)) continue;
        job.n++;
        const t1 = performance.now();
        let m = null;
        try{ m = gaMmCheck(g, me); }catch(e){ m = null; }
        GA_MM_COST.games++; GA_MM_COST.ms += performance.now() - t1;
        const rec = { id:String(g.id), h:gaMmH(g, me), v:MM_V, at:Date.now(), m:m || [] };
        if(!m) rec.bad = 1;
        GA_MM.set(rec.id, rec);
        job.out.push(rec);
      }
      if(job.out.length >= 200) flush();
      const end = job.i >= job.list.length;
      // the window's games all read: one redraw (the row's numbers); then the rest of the history, quietly
      if(!job.told && (job.i >= job.nW || end)){ job.told = true; flush(); news(); }
      else if(!job.told && !z && performance.now() - job.at > 500){ job.at = performance.now(); gaMmProgress(); }
      if(!end){ setTimeout(tick, 0); return; }
      flush();
      GA_MM_JOB = null;
      if(job.n) news(); else if(z) GZ.mmk = job.pk; else if(GA.pk===job.pk) GA.mmk = job.pk;       // nothing needed checking: no kick again until something changes
    };
    setTimeout(tick, 0);
  }
  try{ document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && gaMmWant()) gaMmKick(); }); }catch(e){}
  // the model's part: the window's positions with a mate in 1 for you, played or not (a game not checked yet: waiting)
  function gaModelMm(md){
    const K = md.mm = { wait:0, games:0, n:0, p:0, items:[], hs:0, loaded:GA_MM_LOADED };
    md.W.forEach(e=>{
      const r = gaMmOf(e.g, e.color==='white' ? 'w' : 'b');
      if(!r){ K.wait++; return; }
      K.games++;
      r.m.forEach(x=>{
        const p = x[0], pl = x[1] ? 1 : 0;
        K.n++; K.p += pl;
        K.hs = (K.hs*31 + p*2 + pl) % 1000000007;
        K.items.push({ e, it:{ side:'m', out:pl ? 'y' : 'n', p0:p, n0:1, p, nAt:1 }, src:'c', q:p - 1, chip:pl ? 'y' : 'n', b:0 });
      });
    });
  }
  // the rules check's news (its window read, its end, its store loaded): its part of the model again, the mates card only
  function gaMmNews(){
    const md = GA.model;
    if(currentView!=='history' || !gaOn() || !md || GA.emp || !md.W) return;
    gaModelMm(md);
    if(GA.pm && GA.pm!==md && GA.pm.W) gaModelMm(GA.pm);
    const sig = GA.sigB+'|'+gaMmStamp(md);
    if(sig===GA.sig) return;
    GA.sig = sig;
    gaDrawOne(md, 'ga-mate');
    gaDrawMoments();
  }
  function gaMmStamp(md){ const K = md.mm; return K ? [K.loaded ? 1 : 0, K.wait, K.games, K.n, K.p, K.hs].join(':') : ''; }
  // the card's row (after the engine's lines and their source): its own words, its own tag
  function gaDrawMm(md, x){
    const K = md.mm;
    if(!K || !md.W.length) return;
    const box = ghEl('div', 'ga-mm1');
    const p = ghEl('p', 'ga-ln ga-mm1r');
    p.dataset.wait = String(K.wait); p.dataset.n = String(K.n); p.dataset.p = String(K.p);
    p.appendChild(document.createTextNode('Mate in 1 on the board: '));
    if(K.wait){ const w = ghEl('span', 'ga-faint', 'checking '+K.games.toLocaleString('en-US')+' of '+ghoN(md.W.length, 'game')+'\u2026'); w.id = 'ga-mm1-w'; p.appendChild(w); }
    else if(!K.n) p.appendChild(document.createTextNode('none for you in these games'));
    else {
      const chip = (n, ch, fid, lab)=>{ const t = gaBtn('ga-b', String(n), 'mchip', fid); t.dataset.chip = ch; t.dataset.b = '0'; t.dataset.n = String(n); t.setAttribute('aria-label', lab+' (checked by Chess Arcade): show them on the boards below'); return t; };
      const no = K.n - K.p, tw = K.n===1 ? ' time' : ' times';
      p.appendChild(document.createTextNode('you played it '));
      p.appendChild(K.p ? chip(K.p, 'y', 'mm1|y', 'You played the mate in 1 '+K.p+' of '+K.n+tw) : document.createTextNode('0'));
      p.appendChild(document.createTextNode(' of '+K.n.toLocaleString('en-US')+tw));
      if(no){ p.appendChild(document.createTextNode(' \u00b7 ')); p.appendChild(chip(no, 'n', 'mm1|n', 'A mate in 1 you did not play: '+no)); p.appendChild(document.createTextNode(' not played')); }
    }
    p.appendChild(document.createTextNode(' '));
    p.appendChild(ghEl('span', 'ct-chip ga-tag', 'Checked by Chess Arcade'));
    box.appendChild(p);
    gaSrc(box, 'Checked by Chess Arcade: each position where you were to move and could mate in one, in every game, found by the app, not by an engine.');
    x.appendChild(box);
  }
  // ---- Which tactics do I miss? (6.6) Your marks: a summary with links; the Tactics and CLAMP tabs hold the detail ----
  // every analysis record (an-): its id, when it changed and its size, hashed: a mark added, edited or synced changes it
  function gaNotesStamp(){
    const N = typeof GN==='object' && GN ? GN.notes : null;
    if(!N) return '';
    let s = '';
    for(const id in N){ if(id.charCodeAt(0)===97 && id.charCodeAt(1)===110 && id.charCodeAt(2)===45){ const n = N[id]; s += id+':'+(n.updatedAt || 0)+':'+(n.text ? n.text.length : 0)+','; } }
    return gnFnv(s);
  }
  function gaModelMarks(md, base){
    const K = md.marks = { stamp:gaNotesStamp() }, W = md.W;
    // Tactics' own model (the page's Filters without the keys Analytics ignores), kept while nothing it reads changed
    const tk = [GH_UI.site, JSON.stringify(md.f), base.length, md.hash, Math.floor(ghoBriefNow()/36e5), K.stamp, ghMe() || ''].join('|');
    let T = GA.tt && GA.tt.k===tk ? GA.tt.T : null;
    // not kept yet while the window's facts are read: the facts job's first slice reads it (the first draw stays light)
    if(!T && md.unread > 0){ K.wait = true; GA.ttWant = { k:tk, base }; md.say['ga-marks'] = { t:'', kind:'wait', bold:false }; return; }
    if(!T){ try{ T = ttModel(base, { result:'', variant:'', ga:'' }); GA.tt = { k:tk, T }; }catch(e){ T = null; GA.tt = null; } }
    if(T){
      const missed = T.yours.filter(x=> x.kind==='missed');
      const all = T.yours.concat(T.theirs), ld = all.filter(x=> x.ld).length;          // (whose, of the chances it counts: 2026-12-01)
      K.tt = { G:T.G.length, had:T.yours.length, played:T.played, missed:missed.length, allowed:T.theirs.length, tplayed:T.tplayed, top:ttTop(missed),
        miss:(T.flags || []).find(f=> f.t==='miss') || null, ld, you:all.length - ld };
    } else K.tt = { G:0, had:0, played:0, missed:0, allowed:0, tplayed:0, top:null, miss:null, ld:0, you:0 };
    // CLAMP: one count per game per letter (yours); their slips one per move, punished or not
    const by = {};
    let marked = 0, cg = 0, slips = 0, pun = 0, nomark = 0;
    W.forEach(e=>{
      const id = String(e.g.id), t = gnNoteText('an-'+id), k = t ? gnClampOf(id) : [], o = t ? gnClampOOf(id) : [], tac = t ? gnTacOf(id) : null;
      if(k.length){ cg++; new Set(k.map(y=> y[1])).forEach(ch=>{ by[ch] = (by[ch] || 0) + 1; }); }
      if(o.length){ const P = {}; o.forEach(y=>{ if(!(y[0] in P)) P[y[0]] = ''; if(y[3] && !P[y[0]]) P[y[0]] = y[3]; }); Object.values(P).forEach(v=>{ slips++; if(v==='p') pun++; }); }
      if(k.length || o.length || (tac && tac.has && gnTacUser(id))) marked++;          // (the same rule as nomark below: Larry-Duet's tactics are not your marks, 2026-12-01)
      if(e.res==='loss' && !k.length && !(tac && tac.has && gnTacUser(id))) nomark++;          // (Larry-Duet's tactics are not yours, 2026-12-01)
    });
    const top = CLAMP_K.map(Kk=> [Kk, by[Kk.ch] || 0]).filter(y=> y[1]).sort((a, b)=> b[1] - a[1])[0] || null;
    Object.assign(K, { cg, top, slips, pun, marked, nomark });
    // the sentence: the Tactics tab's "You miss" flag, else a CLAMP letter in 3+ marked games, else how many games have marks
    const cap = (w)=> w.charAt(0).toUpperCase() + w.slice(1);
    let s;
    if(K.tt.miss){ const r = K.tt.miss.r; s = { t:cap(tacPlural(r.key))+': you missed '+(r.had - r.played)+' of the '+r.had+' you had.', kind:'count', bold:true }; }
    else if(top && top[1] >= 3) s = { t:cap(top[0].what)+' in '+top[1]+' of your '+cg+' marked games.', kind:'count', bold:true };
    else if(marked || K.tt.G) s = { t:marked+' of '+ghoN(W.length, 'game')+' '+(marked===1 ? 'has' : 'have')+' your marks.', kind:'fact', bold:false };
    else s = { t:'You haven\u2019t marked any games in '+(md.v ? gaWinWords(md.v) : 'these games')+'.', kind:'none', bold:false };
    md.say['ga-marks'] = s;
  }
  function gaDrawMarks(md, frag){
    const K = md.marks, tt = K.tt, c = gaCard('ga-marks', 'Which tactics do I miss?', tt && tt.ld ? 'Your marks + Larry-Duet\u2019s' : 'Your marks');          // (Larry-Duet's tactics, 2026-12-01)
    const top = ghEl('div', 'ga-num');
    c.appendChild(top);
    if(K.wait){ gaReading(c, frag, gaRead(md, md.W.length - md.unread)); return; }
    if(tt.G){
      if(tt.missed){
        const b = gaBtn('ga-b ct-big ga-big', String(tt.missed), 'tt', 'marks|big');
        b.dataset.kind = 'missed'; b.dataset.n = String(tt.missed);
        b.setAttribute('aria-label', 'The '+tt.missed+' tactics you missed: open them in Tactics');
        top.appendChild(b);
      } else { const z = ghEl('span', 'ct-big ga-big', '0'); z.dataset.n = '0'; top.appendChild(z); }
      top.appendChild(ghEl('span', 'ct-what', 'tactics you missed'));
      top.appendChild(ghEl('span', 'ct-vs', 'of '+tt.had+' you had in '+ghoN(tt.G, 'marked game')+' \u00b7 your moves allowed '+tt.allowed));
      if(tt.ld) top.appendChild(ghEl('span', 'ct-vs ga-whose', (tt.you ? tt.you+' you marked \u00b7 ' : '')+tt.ld+' Larry-Duet\u2019s'));          // (whose they are, 2026-12-01)
    }
    gaSay(c, md.say['ga-marks']);
    const x = gaX(c);
    if(!md.W.length){ frag.appendChild(c); return; }
    const line = (cls, text, btn)=>{ const p = ghEl('p', 'ga-ln '+cls, text+' '); if(btn) p.appendChild(btn); x.appendChild(p); return p; };
    const link = (t, act, fid, lab, data)=>{ const b = gaBtn('ct-l', t, act, fid); b.setAttribute('aria-label', lab); Object.assign(b.dataset, data || {}); return b; };
    if(!K.marked && !tt.G){
      const L = md.W.filter(e=> e.res==='loss').sort((a, b)=> b.at - a.at)[0] || md.W.slice().sort((a, b)=> b.at - a.at)[0];
      if(L){ const b = link(L.res==='loss' ? 'Open your newest loss' : 'Open your newest game', 'mnew', 'marks|new', L.res==='loss' ? 'Open your newest loss in the review' : 'Open your newest game in the review', { gid:String(L.g.id) }); const p = ghEl('p', 'ga-ln'); p.appendChild(b); x.appendChild(p); }
    } else {
      if(tt.had) line('ga-k1', 'You played '+tt.played+' of the '+tt.had+' tactic'+(tt.had===1 ? '' : 's')+' you had.'+(tt.top ? ' Most missed: '+tacName(tt.top[0]).toLowerCase()+' ('+tt.top[1]+').' : ''),
        link(tt.missed ? 'See the '+tt.missed+' you missed' : 'See them', 'tt', 'marks|tt', tt.missed ? 'See the '+tt.missed+' tactics you missed in Tactics' : 'See your tactics in Tactics', { kind:tt.missed ? 'missed' : 'had' }));
      if(tt.allowed) line('ga-k2', 'Your moves allowed '+tt.allowed+' tactic'+(tt.allowed===1 ? '' : 's')+'; they played '+tt.tplayed+'.', link('See them', 'tt', 'marks|al', 'See the '+tt.allowed+' tactics your moves allowed in Tactics', { kind:'allowed' }));
      if(K.top) line('ga-k3', 'Your most repeated CLAMP letter: '+K.top[0].what+', in '+K.top[1]+' of '+ghoN(K.cg, 'marked game')+'.', link('See them in CLAMP', 'clamp', 'marks|cl', 'See your '+K.top[0].what+' in CLAMP', { side:'mine', ch:K.top[0].ch }));
      if(K.slips) line('ga-k4', 'You punished '+K.pun+' of their '+ghoN(K.slips, 'slip')+'.', link('See them in CLAMP', 'clamp', 'marks|th', 'See the slips of theirs you marked in CLAMP', { side:'theirs', ch:'' }));
    }
    if(K.nomark){
      const w = md.v ? ' in '+gaWinWords(md.v) : '', p = ghEl('p', 'ga-ln ga-k6');
      const b = gaGo(K.nomark===1 ? '1 loss' : K.nomark.toLocaleString('en-US')+' losses', { result:'loss', ga:'nomark' }, 'marks|nm', gaOpenLab(K.nomark, 'you lost with no marks of yours', w ? w.trim() : ''));
      b.dataset.n = String(K.nomark);
      p.appendChild(b);
      p.appendChild(document.createTextNode(w+(K.nomark===1 ? ' has' : ' have')+' no marks of yours.'));
      x.appendChild(p);
    }
    gaSrc(x, 'Missed: a tactic you had but didn\u2019t play. Your moves allowed: tactics you gave your opponent, and how many they played. '+
      'Marked games: games with tactic marks (CLAMP letters in the CLAMP line). Top line: a tactic you keep missing, or your most repeated CLAMP letter. '+
      (tt.ld ? 'Larry-Duet\u2019s tactics: found by the engine and named by Larry-Duet.' : 'Only your marks count.'));
    frag.appendChild(c);
  }
  // CLAMP on Mine or Theirs whatever side was remembered (no redraw before the tab's), at a letter
  function gaToClamp(side, ch, fid){
    GA.back = { y:window.scrollY, fid:fid || '' };
    GA.y = null;
    if(CT.side!==side){
      CT.side = side;
      try{ localStorage.setItem('wavyChessPrepClampSide', side); }catch(e){}
      CT.m = { ch:'', b:null, out:'' }; CT.shown = CT_MOM_N; CT.gx = null; CT.sig = CT.msig = '';
    }
    ghoSetView('clamp');
    if(ch) ctSetMoments(ch, null, true);
  }
  // Tactics at its Moments (missed / allowed / had)
  function gaToTactics(kind, fid){
    GA.back = { y:window.scrollY, fid:fid || '' };
    GA.y = null;
    ghoSetView('tactics');
    ttSetMoments({ kind }, true);
  }
  GA_ACTS.tt = (t)=> gaToTactics(t.dataset.kind || 'missed', t.dataset.fid);
  GA_ACTS.clamp = (t)=> gaToClamp(t.dataset.side==='theirs' ? 'theirs' : 'mine', t.dataset.ch || '', t.dataset.fid);
  GA_ACTS.mnew = (t)=>{
    const md = GA.model, e = md && md.W.find(y=> String(y.g.id)===t.dataset.gid);
    if(!e) return;
    GA.back = { y:window.scrollY, fid:t.dataset.fid };
    GA.y = null;
    ghOpenGame(e.g);
  };
  GA_DRAW_CARDS.push(['ga-mate', gaDrawMate], ['ga-marks', gaDrawMarks], ['ga-mom', gaMomSlot]);
