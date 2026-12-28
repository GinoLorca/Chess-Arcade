  /* ================= THE CHECK AT EACH ?? (bfc*, 2026-11-26) =================
     For Blunder Forensics and the review's facts at a ??: at the position before each ?? of either side (the rows' marks: your own
     badge, else the review's; Lichess's analysis by the review's rule), in a game with a review or Lichess's analysis, a small search of
     its own in the quick pass's job (qk*: the same lock, rules, rests and budget; never on a phone, never in Repertoire Lab, never beside
     a game, a review or other engine work), newest game first, before the quick scores: 10 lines there (BFC_HN), 3 lines after the ??
     (BFC_AN) and their pass (BFC_NN; skipped in check), a fresh hash every search. What fell, the engine's letter, moves that held and
     their threat are read from those lines there and then (bfHow) and kept with them in IndexedDB BFC_DBN (store b: { k: the game's id,
     h, n, v, src, at, ms, np, m:[[ply, ten lines, three lines, pass, { k, s, c, h, t }]] }), on this device only, never synced; tied to
     the game's one source of scores (a new review, Lichess's analysis or Clear analysis makes it stale, and it is done again). ---- */
  var BFC_V = 1, BFC_DBN = 'wavyChessPrepBlunderChecks', BFC_HN = 100000, BFC_HL = 10, BFC_AN = 30000, BFC_NN = 12000, BFC_VISIT = 0.5, BFC_PV = 24;
  var BFC_DB = new Map(), BFC_SKIP = new Map(), BFC_NEED = new WeakMap(), BFC_IDBP = null, BFC_BC = null, BFC = { todo:null, loaded:false, ver:0 };
  function bfcIdb(){
    return BFC_IDBP || (BFC_IDBP = new Promise((res)=>{
      try{
        const q = indexedDB.open(BFC_DBN, 1);
        q.onupgradeneeded = ()=>{ try{ q.result.createObjectStore('b', { keyPath:'k' }); }catch(e){} };
        q.onsuccess = ()=>{ const db = q.result; db.onversionchange = ()=>{ try{ db.close(); }catch(e){} BFC_IDBP = Promise.resolve(null); }; db.onclose = ()=>{ BFC_IDBP = null; }; res(db); };
        q.onerror = ()=> res(null); q.onblocked = ()=> res(null);
      }catch(e){ res(null); }
    }));
  }
  function bfcOkRec(r){ return !!r && typeof r.k==='string' && HRS_GID.test(r.k) && r.v===BFC_V && typeof r.h==='string' && Number.isInteger(r.n) && r.n > 0 && typeof r.src==='string' && Number.isFinite(r.at) && Array.isArray(r.m); }
  // read beside the quick scores (qkStart starts it), and another tab's as they come; a store that answers late or not at all is not an
  // empty one (nothing is listed to check until it is read; tried again 15 s later, 40 times), as the moments' (ahcLoad)
  var BFC_LOADP = null, BFC_LOADT = 0, BFC_LOADN = 0, BFC_LOADTM = 0;
  function bfcLoad(){
    if(BFC.loaded) return Promise.resolve();
    if(BFC_LOADP) return BFC_LOADP;
    if(Date.now() - BFC_LOADT < 15000) return Promise.resolve();
    BFC_LOADT = Date.now();
    if(!BFC_BC) try{ BFC_BC = new BroadcastChannel(BFC_DBN); BFC_BC.onmessage = (e)=>{ const r = e.data && e.data.put; if(bfcOkRec(r)){ BFC_DB.set(r.k, r); BFC.todo = null; BFC.ver++; bfcNews(); } }; }catch(e){ BFC_BC = null; }
    return BFC_LOADP = (async ()=>{
      const db = await Promise.race([bfcIdb(), pdbNap(QK_OPEN).then(()=> 'late')]);
      const L = db && db!=='late' ? await qkAll(db, 'b') : null;
      BFC_LOADP = null; BFC_LOADT = Date.now();
      if(!L){
        if(db!=='late') BFC_IDBP = null;
        clearTimeout(BFC_LOADTM);
        if(++BFC_LOADN < 40) BFC_LOADTM = setTimeout(()=>{ BFC_LOADTM = 0; bfcLoad(); }, 15100);
        return;
      }
      L.forEach(r=>{ if(bfcOkRec(r) && !BFC_DB.has(r.k)) BFC_DB.set(r.k, r); });
      BFC.loaded = true; BFC.todo = null; BFC.ver++;
      if(QK_LOADED) qkNews(true);
    })();
  }
  function bfcPutDb(rec){
    const p = bfcIdb().then(db=> new Promise(res=>{
      if(!db){ res(false); return; }
      try{ const t = db.transaction('b', 'readwrite'); t.oncomplete = ()=> res(true); t.onabort = t.onerror = (e)=>{ try{ if(e && e.preventDefault) e.preventDefault(); }catch(x){} res(false); }; t.objectStore('b').put(rec); }
      catch(e){ BFC_IDBP = null; res(false); }
    }));
    return Promise.race([p, pdbNap(QK_WRITE).then(()=> false)]);
  }
  // this game's record while its scores are the ones it was made from; one ?? of it
  function bfcRec(g, E){ const r = E ? BFC_DB.get(String(g.id)) : null; return r && r.h===E.h && r.n===E.n && r.src===E.src && r.at===(E.at || 0) ? r : null; }
  function bfcRow(rec, p){ if(rec) for(const x of rec.m) if(x[0]===p) return x; return null; }
  // a game's ?? (both sides): the rows' marks (blOf: your own badge, else the review's); Lichess's analysis: your badge, else the review's
  // rule on its scores (bfMake's)
  function bfMarks(g, E){
    const rv = E.src==='review', bl = rv ? blOf(g) : null, own = gnBadgesOf(String(g.id)), c = BFC_NEED.get(E);
    if(c && c.bl===bl && c.own===own) return c.F;
    const n = E.n, s = E.s, F = new Uint8Array(n + 1), t0 = gevTurn(g, 0), t1 = t0==='w' ? 'b' : 'w';
    if(rv && bl && bl.rv) bl.mine.concat(bl.theirs).forEach(x=>{ if(x[0] >= 1 && x[0] <= n) F[x[0]] = 1; });
    else for(let p = 1; p <= n; p++){
      const o = own && Object.prototype.hasOwnProperty.call(own, p) ? own[p] : null;
      if(o!=null){ F[p] = o==='blunder' ? 1 : 0; continue; }
      if(rv){ F[p] = E.b && E.b.charAt(p - 1)==='x' ? 1 : 0; continue; }
      const A = gevObj(s[p - 1]), B = gevObj(s[p]), mv = (p - 1) % 2 ? t1 : t0;
      if(A && B && hrMoverScore(A, mv) - hrMoverScore(B, mv) - 15 > 300) F[p] = 1;
    }
    BFC_NEED.set(E, { bl, own, F });
    return F;
  }
  function bfcNeed(g, E){ const F = bfMarks(g, E), out = []; for(let p = 1; p <= E.n; p++) if(F[p] && E.s[p - 1]!==GEV_NONE) out.push(p); return out; }
  function bfcAble(g, E){ return !!E && (E.src==='review' || E.src==='lichess') && gaInBase(g) && ghIsStd(g); }
  // the games whose ?? this device hasn't checked, newest first
  function bfcTodo(){
    const key = [BFC.loaded ? 1 : 0, GH_STATE.games.length, GH_STATE.gen, ghCcUp() ? ccGames().length : 0, gevVer(), gaNotesStamp(), BFC_DB.size, BFC.ver, BFC_SKIP.size, Math.floor(Date.now()/300000)].join('|');
    if(BFC.todo && BFC.todo.key===key) return BFC.todo;
    const out = { key, list:[], all:0, done:0, n:0 };
    if(!BFC.loaded){ BFC.todo = out; return out; }
    let base = [];
    try{ base = ghBaseList('all'); }catch(e){ base = []; }
    base.forEach(g=>{
      const E = gevOf(g);
      if(!bfcAble(g, E)) return;
      const need = bfcNeed(g, E);
      if(!need.length) return;
      out.all++;
      const r = bfcRec(g, E), left = need.filter(p=> !bfcRow(r, p)).length;
      if(!left){ out.done++; return; }
      const id = String(g.id), k = BFC_SKIP.get(id);
      if(k && k.h===E.h && k.src===E.src && (k.n >= 3 || Date.now() - k.at < 86400e3)) return;
      out.n += left;
      out.list.push({ g, id, at:Number(g.createdAt) || 0 });
    });
    out.list.sort((a, b)=> b.at - a.at);
    BFC.todo = out;
    return out;
  }
  // the time left, in quick-score positions (qkTime's unit): about 12 a ??
  function bfcLeft(B){ return B && B.n ? B.n * (BFC_HN + BFC_AN + BFC_NN) / QK_NODES : 0; }
  function bfcSkip(id, E){ const k = BFC_SKIP.get(id); BFC_SKIP.set(id, { h:E.h, src:E.src, at:Date.now(), n:k && k.h===E.h ? k.n + 1 : 1 }); BFC.todo = null; }
  function bfcFail(J){ bfcSkip(J.id, J.E); }
  function bfcSettled(J){
    const E = gevOf(J.g);
    if(!E || E.h!==J.h || E.n!==J.n || E.src!==J.src || (E.at || 0)!==J.at) return true;
    const r = bfcRec(J.g, E);
    return !!r && J.need.every(p=> bfcRow(r, p));
  }
  // a job (qkStart, after the moments of How you got ahead, before the next game's quick scores): the game's positions, its ??, the searches
  async function bfcStart(x){
    const g = x.g, E = gevOf(g);
    if(!bfcAble(g, E)){ BFC.todo = null; return; }
    const need = bfcNeed(g, E), was = bfcRec(g, E), left = need.filter(p=> !bfcRow(was, p));
    if(!left.length){ BFC.todo = null; return; }
    let T = null;
    try{ T = await hraTree(g); }catch(e){ T = null; }
    if(!T || T.main.length!==E.n){ bfcSkip(x.id, E); return; }
    if(qkBlock()) return;
    const P = [T.root].concat(T.main);
    const J = QK.cur = { kind:'b', g, id:x.id, h:E.h, n:E.n, src:E.src, at:E.at || 0, E, P, need, q:[], cur:null, loops:0, ms:0, np:0,
      keep:was ? was.m.filter(r=> need.indexOf(r[0]) >= 0) : [], M:left.map(p=> ({ p, L10:null, L3:null, N:null })) };
    try{
      J.M.forEach((z, zi)=>{
        const j = z.p - 1, st = P[j].state;
        J.q.push({ w:'h', z:zi, fen:P[j].fen, mpv:BFC_HL, nodes:BFC_HN });
        if(!hvTerminal(P[z.p])) J.q.push({ w:'3', z:zi, fen:P[z.p].fen, mpv:3, nodes:BFC_AN });
        if(!pzIsInCheck(st, st.turn)){ const f = P[j].fen.split(' '); f[1] = f[1]==='w' ? 'b' : 'w'; f[3] = '-'; J.q.push({ w:'n', z:zi, fen:f.join(' '), mpv:1, nodes:BFC_NN }); }
      });
    }catch(e){ QK.cur = null; bfcSkip(x.id, E); return; }
    QK.held = false; QK.idle = Date.now();
    qkMark(true);
    qkDrive();
  }
  function bfcDrive(J, E){
    if(!J.cur){ J.cur = J.q.shift() || null; if(J.cur) J.cur.fresh = true; }
    const s = J.cur;
    if(!s){ bfcEnd(J); return; }
    if(s.fresh){ s.fresh = false; E.sync = true; qkPost(E, 'ucinewgame'); qkPost(E, 'isready'); qkDog(E, HRA_ACK); return; }
    if((E.mpv || 1)!==s.mpv){ qkPost(E, 'setoption name MultiPV value '+s.mpv); E.mpv = s.mpv; }
    E.fen = s.fen; E.bf = { d:{} }; E.searching = true; E.stopping = false; E.goAt = Date.now();
    qkPost(E, 'position fen '+s.fen);
    qkPost(E, 'go nodes '+s.nodes);
    qkDog(E, QK_DOG);
  }
  // an exact line ([score from the side to move, its moves joined by spaces]), by depth and line (10 at most)
  function bfcInfo(E, line){
    if(!E.bf) return;
    const dm = /\bdepth (\d+)/.exec(line), mm = /\bmultipv (\d+)/.exec(line), cp = /\bscore cp (-?\d+)/.exec(line), mt = /\bscore mate (-?\d+)/.exec(line), pv = / pv (.+)$/.exec(line);
    if(!dm || !pv || (!cp && !mt)) return;
    const k = mm ? Number(mm[1]) : 1, n = mt ? Number(mt[1]) : 0, v = cp ? Number(cp[1]) : n > 0 ? 30000 - n : -30000 - n;
    if(k < 1 || k > BFC_HL) return;
    (E.bf.d[dm[1]] || (E.bf.d[dm[1]] = []))[k - 1] = [v, pv[1].trim().split(/\s+/).slice(0, BFC_PV).join(' ')];
  }
  // its bestmove: the deepest depth that has all its lines (the moment check's rule)
  function bfcGot(J, E){
    const s = J.cur, D = E.bf ? E.bf.d : null;
    E.bf = null;
    const ds = D ? Object.keys(D).map(Number).sort((a, b)=> b - a) : [];
    if(!s) return;
    if(!ds.length){ if(++J.loops >= 3){ qkDrop(); bfcFail(J); QK.rest = Date.now() + 5000; } return; }
    const lo = D[ds[ds.length - 1]].filter(Boolean).length, need = Math.min(s.mpv, lo), full = ds.find(d=> D[d].filter(Boolean).length >= need);
    // the 10 lines are counted as the engine left them at that depth (the spec's measured rule): a search stopped by its node budget can
    // leave a move twice there (10 of 59 positions in the kit); dropping the repeats agreed less with Stockfish 18 over every legal move
    // (45 v 54 of 59). The other searches keep each move once (only their first line is read)
    const seen = new Set(), L = [], raw = s.w==='h';
    (D[full!==undefined ? full : ds[0]] || []).forEach(x=>{ const f = x ? x[1].split(' ')[0] : ''; if(x && (raw || !seen.has(f))){ seen.add(f); L.push(x); } });
    J.loops = 0; J.ms += Date.now() - E.goAt; J.np++;
    J.cur = null;
    const z = J.M[s.z];
    if(s.w==='h') z.L10 = L.map(x=> [x[0], x[1].split(' ')[0]]);
    else if(s.w==='3') z.L3 = L.slice(0, 3);
    else if(s.w==='n') z.N = L[0] ? [L[0][0], L[0][1].split(' ')[0]] : null;
  }
  // the facts of one checked ?? from its lines: P the game's positions, p the ply
  function bfcFacts(P, p, L10, L3, N){
    const b = L10 && L10[0] ? L10[0][0] : null, a = L3 && L3[0] ? -L3[0][0] : null, pv = L3 && L3[0] ? L3[0][1].split(' ') : [];
    const h = bfHow(P[p - 1].state, P[p].move, P[p].state, pv, bfMateN(b), bfMateN(a));
    const gain = N && b!=null ? ahcWin(N[0]) - (100 - ahcWin(b)) : null;
    return { k:h.k, s:h.sub || '', c:bfLetter(h), h:bfHeldN(L10), t:bfThreat(h, N, pv[0] || '', gain) };
  }
  function bfcEnd(J){
    const P = J.P, rows = J.keep.slice();
    J.M.forEach(z=>{
      let d = null;
      try{ d = bfcFacts(P, z.p, z.L10, z.L3, z.N); }catch(e){ d = null; }
      if(z.L10 && z.L10.length) rows.push([z.p, z.L10, z.L3, z.N, d]);
    });
    rows.sort((a, b)=> a[0] - b[0]);
    const was = BFC_DB.get(J.id), keepMs = was && was.h===J.h && was.src===J.src && was.at===J.at ? was : null;
    const rec = { k:J.id, h:J.h, n:J.n, v:BFC_V, src:J.src, at:J.at, ms:(keepMs ? keepMs.ms || 0 : 0) + J.ms, np:(keepMs ? keepMs.np || 0 : 0) + J.np, m:rows };
    const rest = Math.max(QK_BUDGET[hraClass()].rest, QK.slow ? J.ms : 0);
    QK.cur = null; QK.idle = Date.now();
    QK.rest = Date.now() + rest;
    QK.visit += BFC_VISIT; QK.done++; QK.deadN = 0;
    qkUnmark();
    BFC_DB.set(J.id, rec);
    BFC.todo = null; BFC.ver++;
    if(rows.length < J.need.length) bfcSkip(J.id, J.E);          // a search that gave no line: the rest of this game a day later
    bfcPutDb(rec).then(ok=>{ if(ok){ if(BFC_BC) try{ BFC_BC.postMessage({ put:rec }); }catch(e){} } else if(BFC_DB.get(J.id)===rec){ BFC_DB.delete(J.id); BFC.ver++; bfcSkip(J.id, J.E); } });
    bfcNews();
    qkStatus();
    setTimeout(()=>{ if(!QK.cur && !QK.starting && !document.hidden) qkTick(Date.now()); }, rest + 20);
  }
  // the review and the section hear of new checks; nothing else reads them, so the quick scores' version (gevVer: every card's memo) never
  // moves for one: Blunder Forensics draws them at most every 30 s while the job runs, at once when none is left (fix round: one record
  // recomputed the whole Overview, 119 ms of a click at 4x CPU)
  var BFC_NEWT = 0, BFC_NEWAT = 0;
  function bfcNews(){
    bfFpNews();
    seNews();                                       // (See it coming, 2026-12-25: it can hold a new puzzle)
    const go = ()=>{ BFC_NEWT = 0; BFC_NEWAT = Date.now(); if(gaOn() && bfOn()) gaSoon(); };
    if(!bfcTodo().list.length){ clearTimeout(BFC_NEWT); go(); return; }
    if(!BFC_NEWT) BFC_NEWT = setTimeout(go, Math.max(0, QK_NEWS - (Date.now() - BFC_NEWAT)));
  }

  // ---- the names of the list's ?? (any device): from the check's record, else the review's best moves (the namer below), else the scores ----
  var BF_NM = new Map(), BF_NQ = new Map(), BF_NJ = null, BF_NV = 0;
  // M's mate before / after the move at ply p, from the game's own scores (White's side)
  function bfMateScores(E, p, M){
    const f = (v)=>{ const o = gevObj(v); if(!o || o.type!=='mate') return null; const x = M==='w' ? o.value : -o.value; return x===0 ? null : x; };
    return [f(E.s[p - 1]), f(E.s[p])];
  }
  function bfNmKey(E){ return E.h+'|'+E.n+'|'+E.src+'|'+(E.at || 0)+'|'+(E.bm ? E.bm.length : 0); }
  // one ?? of a game: { k, sub, ch (the engine's letter), src: 'check' | 'review' | 'score' } or { k:'u' } (not named on this device) or
  // { k:'w' } (being named: the namer's queue); held: the bucket; cnt: the check's count; thr: their threat
  function bfFactsOf(g, E, p, queue){
    const rec = bfcRec(g, E), row = bfcRow(rec, p), gp = E.src==='review' ? gevGap(g, p - 1) : null, out = { how:null, hb:'', cnt:null, thr:'', chk:!!row };
    if(row && row[4]){ const d = row[4]; out.how = { k:d.k, sub:d.s, ch:d.c, src:'check' }; out.cnt = d.h; out.thr = d.t; }
    out.hb = bfBucket(gp, out.cnt);
    if(out.how) return out;
    const M = gevTurn(g, p - 1), ms = bfMateScores(E, p, M), best = gevBest(g, p), id = String(g.id);
    const nm = best ? BF_NM.get(id) : null, x = nm && nm.key===bfNmKey(E) ? nm.rows.get(p) : null;
    if(best && !x){ out.pend = true; if(queue) bfNmQ(g, p); }          // the namer (a mate's back rank too)
    if(ms[1]!=null && ms[1] < 0){ out.how = { k:'mate', sub:x && x.k==='mate' ? x.sub : '', ch:'C', src:'score' }; return out; }
    if(ms[0]!=null && ms[0] > 0 && !(ms[1]!=null && ms[1] > 0)){ out.how = { k:'lost', sub:'', ch:'C', src:'score' }; return out; }
    if(!best){ out.how = { k:'u' }; return out; }
    if(x){ out.how = x.k==='other' || (x.k==='disc' && x.sub!=='check') ? { k:'u', rv:x.k } : { k:x.k, sub:x.sub, ch:bfLetter(x), src:'review' }; return out; }
    out.how = { k:'w' };
    return out;
  }
  // the namer: the review's own best moves after each ?? (gevBest), on the game's own boards, a game at a time, a few ms a slice; the
  // view is drawn again when it is done (BF_NV moves the model's key). Never the engine; only while Analytics is on
  function bfNmQ(g, p){ const id = String(g.id), q = BF_NQ.get(id) || { g, P:new Set() }; q.P.add(p); BF_NQ.set(id, q); }
  // (started by the section's drawing only: the Overview shows no names, so it never pays for them)
  function bfNmGo(){
    if(BF_NJ) return;
    BF_NJ = (async ()=>{
      await pdbNap(0);
      let did = false;
      while(BF_NQ.size){
        const [id, q] = BF_NQ.entries().next().value;
        BF_NQ.delete(id);
        const g = q.g, E = gevOf(g);
        if(!E || !E.bm) continue;
        let T = null;
        try{ T = await hraTree(g); }catch(e){ T = null; }
        if(!T || T.main.length!==E.n) continue;
        const P = [T.root].concat(T.main), key = bfNmKey(E);
        let nm = BF_NM.get(id);
        if(!nm || nm.key!==key){ nm = { key, rows:new Map() }; BF_NM.set(id, nm); }
        let t0 = performance.now();
        for(const p of q.P){
          if(nm.rows.has(p)) continue;
          const M = gevTurn(g, p - 1), ms = bfMateScores(E, p, M), best = gevBest(g, p);
          let h = { k:'other', sub:'none' };
          try{ h = bfHow(P[p - 1].state, P[p].move, P[p].state, best ? [best] : [], ms[0], ms[1]); }catch(e){ h = { k:'other', sub:'err' }; }
          nm.rows.set(p, h);
          did = true;
          if(performance.now() - t0 > 8){ await pdbNap(0); t0 = performance.now(); }
        }
        await pdbNap(0);
      }
      BF_NJ = null;
      if(did){ BF_NV++; if(gaOn()) gaSoon(); }
    })();
  }
  function bfHowText(x, theirs){ return x && x.how && x.how.k!=='u' && x.how.k!=='w' ? bfHowW(x.how.k, x.how.sub, theirs) : ''; }
  function bfHeldW(b){ return b==='1' ? 'only one move held' : b==='2-9' ? '2 to 9 moves held' : b==='10+' ? '10 or more held' : b==='2+' ? '2 or more held' : ''; }

  // ---- the blocks: What fell, Moves that held ----
  // where the rest is checked (How you got ahead's words): a phone and Repertoire Lab never check; a Mac or iPad with the quick scores
  // on checks them in its job, newest first
  function bfWhere(n){
    if(!n) return '';
    if(hrRl() || hraClass()==='phone') return 'Not checked here: '+bfF(n)+'. Chess Arcade checks them on a Mac or iPad.';
    if(!qkOn()) return 'Not checked: '+bfF(n)+'. They are checked with the quick scores (Settings, Game reviews), which are off.';
    return 'Still to check: '+bfF(n)+', with the quick scores, the newest first.';
  }
  function bfDrawFell(md, K, frag){
    const F = K.fell, c = bfCard('ga-bff', 'What fell', false), sw = gaSpeedW(K.sp).toLowerCase(), wds = gaWinWords(md.v);
    if(!K.items.length){ c.appendChild(ghEl('p', 'ga-say', 'No ?? while the game was in the balance in your '+sw+' games of '+wds+'.')); frag.appendChild(c); return; }
    c.appendChild(ghEl('p', 'ct-k ga-bffk', 'What their reply took, your ?? in the balance'));
    // (Something else isn't a name: it is a line of its own under them, its share of the same base, never a ranked row; the review found it
    // the biggest row, 63% of the ?? in the picture)
    const named = BF_HK.reduce((s, k)=> s + (F.y[k] || 0), 0), tb = ghEl('div', 'ga-bffl'), PR = K.prac || {}, pr = !hrRl() && BF_HK.some(k=> k!=='other' && F.y[k] && PR[k]);
    tb.setAttribute('role', 'list');
    let rows = 0;
    BF_HK.forEach(k=>{
      const n = F.y[k] || 0;
      if(!n || k==='other') return;
      rows++;
      const it = ghEl('div', 'ga-bffr'+(k==='other' ? ' is-other' : ''));
      it.setAttribute('role', 'listitem');
      it.dataset.k = k;
      const w = k==='mate' && F.yb ? BF_HOW.mate+' ('+bfF(F.yb)+' on the back rank)' : BF_HOW[k];
      const b = gaBtn('ga-bffb', '', 'bfchip', 'bf|f|'+k);
      b.dataset.val = 'f:'+k;
      b.appendChild(ghEl('span', 'ga-bffw', w));
      b.appendChild(ghEl('span', 'ga-bffn', bfF(n)));
      const pc = named >= BF_MIN ? gaPfPct(n, named) : '';
      if(pc) b.appendChild(ghEl('span', 'ga-bffp', pc));
      b.setAttribute('aria-label', w+': '+bfF(n)+(pc ? ', '+pc+' of the '+bfF(named)+' named' : '')+'. Show them in the list');
      it.appendChild(b);
      if(pr) sePracAdd(it, k, PR[k]);          // (2026-12-25) Practice 40, beside a kind with puzzles
      tb.appendChild(it);
    });
    if(rows) c.appendChild(tb);
    if(F.y.other){
      const n = F.y.other, pc = named >= BF_MIN ? gaPfPct(n, named) : '', p = ghEl('p', 'ga-ln ga-bffo');
      p.appendChild(document.createTextNode('Something else: '+bfF(n)+' of the '+bfF(named)+(pc ? ' ('+pc+')' : '')+', a longer idea than these. '));
      const b = gaBtn('ct-l ga-bffob', 'Show them', 'bfchip', 'bf|f|other');
      b.dataset.val = 'f:other';
      b.setAttribute('aria-label', 'Show the '+bfF(n)+' ?? named something else in the list');
      p.appendChild(b);
      p.dataset.n = String(n);
      c.appendChild(p);
    }
    const u = (F.y.u || 0) + (F.y.w || 0);
    if(F.y.w) c.appendChild(ghEl('p', 'ct-vs ga-cov ga-bffw2', 'Naming '+bfF(F.y.w)+' more from your reviews\u2026'));
    if(F.y.u){ const p = ghEl('p', 'ct-vs ga-cov ga-bffu', bfWhere(F.y.u)); c.appendChild(p); }
    // your own CLAMP letters on these ?? (the engine's letter is never added to them)
    const L = K.items, mk = L.filter(x=> x.ch.length), cnt = {};
    mk.forEach(x=> x.ch.forEach(ch=>{ cnt[ch] = (cnt[ch] || 0) + 1; }));
    const lp = ghEl('p', 'ga-ln ga-bffc');
    if(mk.length){
      lp.appendChild(document.createTextNode('Your CLAMP letters on these ??: '));
      CLAMP_K.filter(Q=> cnt[Q.ch]).forEach((Q, i)=>{ if(i) lp.appendChild(document.createTextNode(' \u00b7 ')); const s = ghEl('span', 'ga-bffl1'); s.appendChild(ctDisc(Q)); s.appendChild(document.createTextNode(' '+bfF(cnt[Q.ch]))); lp.appendChild(s); });
      lp.appendChild(document.createTextNode(' ('+bfF(mk.length)+' of '+bfF(L.length)+' marked).'));
    } else lp.textContent = 'Your CLAMP letters on these ??: none marked yet (0 of '+bfF(L.length)+').';
    c.appendChild(lp);
    c.appendChild(ghEl('p', 'ct-vs ga-cov ga-bffb2', bfF(L.length)+' ?? in your '+sw+' games of '+wds+': '+bfF(F.src.check)+' checked on this device'+(F.src.review ? ', '+bfF(F.src.review)+' named from the review alone' : '')+(F.src.score ? ', '+bfF(F.src.score)+' from the scores alone (a mate)' : '')+'.'));
    const O = F.o, on = BF_HK.filter(k=> O[k]).map(k=> BF_HOW[k].toLowerCase()+' '+bfF(O[k])).join(', ');
    gaSrc(c, 'What fell: what the engine\u2019s reply to your ?? did. Back rank: your king is mated on its first rank, by a rook or queen along it. Your capture lost material: counting the trades on that square. A piece left loose: worth 2 pawns or more after the trades. A fork: one piece attacks two that are worth more or unguarded. A discovered attack: a piece of theirs that didn\u2019t move now attacks one of yours. Something else: none of these, usually a longer idea; open the move. A name is used only if it was right 85% of the time or more, on 40 or more ?? checked by a deep Stockfish 18. Pins, skewers, a pawn that ran and a win you didn\u2019t take failed that test, so they show as something else. Checked by this device (Stockfish 16), else from the review\u2019s best moves, else from the scores (mates only). Your CLAMP letters: your own marks; the engine\u2019s letter shows only at the move.'+(on ? ' Opponents\u2019 ?? in the balance in the same games: '+on+'.' : ''));
    frag.appendChild(c);
  }
  function bfDrawHeld(md, K, frag){
    const H = K.held, S = K.st, c = bfCard('ga-bfd', 'Moves that held', false), sw = gaSpeedW(K.sp).toLowerCase(), wds = gaWinWords(md.v), role = (el, r)=>{ el.setAttribute('role', r); return el; };
    if(!K.items.length && !(S.y.h1O + S.y.h2O)){ c.appendChild(ghEl('p', 'ga-say', 'No ?? while the game was in the balance in your '+sw+' games of '+wds+'.')); frag.appendChild(c); return; }
    // the rate where only one move held against where more did (reviews with the engine's three lines)
    if(S.y.h1O + S.y.h2O){
      const tb = role(ghEl('div', 'ga-aht ga-bft ga-bfdt'), 'table');
      tb.setAttribute('aria-label', 'Your ?? and your opponents\u2019 per 100 moves, by how many moves held');
      const hd = role(ghEl('div', 'ga-ahr is-head'), 'row');
      [['Before the move', ''], ['You', bfF(S.y.h1O + S.y.h2O)+' moves'], ['Opponents', bfF(S.o.h1O + S.o.h2O)+' moves']].forEach(([w, n], i)=>{
        const h = role(ghEl('span', 'ga-goh'+(i ? '' : ' is-l'), w), 'columnheader');
        if(n) h.appendChild(ghEl('span', 'ga-ahhn', n));
        hd.appendChild(h);
      });
      tb.appendChild(hd);
      [['Only one move held', 'h1', 'one'], ['Two or more held', 'h2', '']].forEach(([w, f, chip])=>{
        const r = role(ghEl('div', 'ga-ahr'), 'row'), l = role(ghEl('span', 'ga-ahn'), 'rowheader');
        r.dataset.k = f;
        l.appendChild(ghEl('span', 'ga-ahw', w));
        r.appendChild(l);
        r.appendChild(bfCell(S.y[f+'K'], S.y[f+'O'], w, chip));
        r.appendChild(bfCell(S.o[f+'K'], S.o[f+'O'], w+', opponents', ''));
        tb.appendChild(r);
      });
      c.appendChild(tb);
    }
    // your ?? by bucket
    const n1 = H.one, n2 = H.mid, n3 = H.ten, n4 = H.two, ck = n1 + n2 + n3, tot = n1 + n2 + n3 + n4 + H.unk;
    if(tot){
      const p = ghEl('p', 'ga-ln ga-bfdb');
      const part = (n, w, chip)=>{ if(chip && n){ const b = gaBtn('ct-l ga-bfdl', bfF(n)+' '+w, 'bfchip', 'bf|d|'+chip); b.dataset.val = chip; return b; } return document.createTextNode(bfF(n)+' '+w); };
      if(!(ck + n4)) p.textContent = 'None of your '+bfF(tot)+' ?? in the balance has its moves counted yet.';
      else {
        p.appendChild(document.createTextNode('Your '+bfF(tot)+' ?? in the balance: '));
        p.appendChild(part(n1, 'with only one move held', 'one'));
        if(n2 + n3){ p.appendChild(document.createTextNode(' \u00b7 ')); p.appendChild(part(n2, 'with 2 to 9', 'mid')); p.appendChild(document.createTextNode(' \u00b7 ')); p.appendChild(part(n3, 'with 10 or more', 'ten')); }
        if(n4){ p.appendChild(document.createTextNode(' \u00b7 ')); p.appendChild(part(n4, 'with 2 or more (not counted further yet)', '')); }
        p.appendChild(document.createTextNode('.'));
      }
      c.appendChild(p);
      const w = bfWhere(n4 + H.unk);
      if(w) c.appendChild(ghEl('p', 'ct-vs ga-cov ga-bfdu', w));
    }
    c.appendChild(ghEl('p', 'ct-vs ga-cov ga-bfdb2', S.ng ? 'Per 100 moves from '+ghoN(S.ng, sw+' review')+' of '+wds+' that keep the engine\u2019s three lines.' : 'The rates where only one move held need reviews that keep the engine\u2019s three lines: none in your '+sw+' games of '+wds+' yet.'));
    gaSrc(c, 'Moves that held: moves that kept your winning chances within 15 points of the engine\u2019s best, like 45% when the best gives 60%. Only one held: from the review\u2019s three engine lines. 2 to 9 and 10 or more: from this device\u2019s check of the ?? (Stockfish 16). It\u2019s a count, not a share: one safe move out of 51 and the only move out of check both count as one. In your games, 4 to 9 safe moves were as risky as 2 or 3; with 10 or more, ?? came a third as often. Far ahead or far behind, many moves hold because the chances barely change, so 10 or more says little there. The rates: your moves when you weren\u2019t already lost, in reviews that keep the three lines (since November 2026). A rate shows from 30 moves.');
    frag.appendChild(c);
  }

  // ---- the move's own facts in the review's floating comment card, at a ?? (spec F4): one block, every line a fact ----
  function bfFpNews(){ try{ const S = HV_STATE; if(S && S.cur && hvViewActive()) hvComCard(); }catch(e){} }
  function bfFpLab(st0, mv, ply){ try{ const st1 = pzApplyMoveRaw(st0, mv); return ghClampLabel(ply, pzMoveToSAN(st0, mv, st1), 0); }catch(e){ return ''; } }
  function bfMatOf(B, c){ let d = 0; for(let i = 0; i < 64; i++){ const x = B[i]; if(x && x.type!=='k') d += (x.color===c ? 1 : -1) * BFV[x.type]; } return d; }
  // the time on ply q and the mover's clock before it (centiseconds), or null (bfMake's rule)
  function bfClk(g, q){
    const C = g.clocks, P = g.players || {}, n = gaPlies(g), bz = !!((P.white && P.white.berserk) || (P.black && P.black.berserk));
    if(!(g.clock && Number(g.clock.initial) > 0) || gaCorr(g) || bz || !Array.isArray(C) || !C.length || C.length < n - 1 || q < 1) return null;
    const S0 = kmStart(g, gevTurn(g, q - 1)), l0 = q <= 2 ? (g.site!=='cc' ? null : S0.ini) : C[q - 3], l1 = C[q - 1];
    return typeof l0==='number' && typeof l1==='number' ? { cl:l0, tk:Math.max(0, l0 - l1 + S0.inc), ini:S0.ini } : null;
  }
  // the move on the board is a ?? worth the block (yours shown over the engine's, as in the move list): its game's scores, else null
  // (a game with only Lichess's analysis has no ?? badge in the review: there its ?? are the section's, by the review's rule on Lichess's scores)
  function bfFpAt(S, n){
    const g = S && S.game, p = n && n.main ? n.ply : 0, b = p ? hvShownBadge(n) : null;
    if(!g || !p || (b && b.id!=='blunder') || g._practice || g._puzzle || g._model || !hvAnnId() || !n.parent || !n.move || !hvPrefs.cards.comment) return null;
    const E = gevOf(g);
    if(!E || E.quick || E.n!==S.main.length || !gevMove(g, p)) return null;
    if(!b && (n.noBadge || E.src!=='lichess' || !bfMarks(g, E)[p])) return null;
    return { g, p, E, li:!b };
  }
  // what the block shows changes with: the game's scores, this device's check of the ??, your marks, the quick scores' switch, the names
  function bfFpKey(S, n){
    const A = bfFpAt(S, n);
    if(!A) return '';
    if(!BFC.loaded && !hrRl()) bfcLoad();
    const row = bfcRow(bfcRec(A.g, A.E), A.p), ph = bfPhase(A.g, gevTurn(A.g, A.p - 1), A.p);
    return ['bf', A.p, A.E.h, A.E.src, A.E.at || 0, A.E.bm ? A.E.bm.length : 0, row ? 1 : 0, ph, qkOn() ? 1 : 0, BF_NV].join('|');
  }
  function bfFpEl(S, n){
    const A = bfFpAt(S, n);
    if(!A) return null;
    const { g, p, E } = A, mv = gevMove(g, p), M = gevTurn(g, p - 1), me = S.me==='white' ? 'w' : S.me==='black' ? 'b' : '', yours = !me || M===me, they = !!me && M!==me;
    const side = (w)=> M==='w' ? 'White'+w : 'Black'+w, other = (w)=> M==='w' ? 'Black'+w : 'White'+w;
    const Y = me ? (yours ? 'you' : 'they') : side(''), Yp = me ? (yours ? 'your' : 'their') : side('\u2019s'), Op = me ? (yours ? 'their' : 'your') : other('\u2019s');
    const box = hvEl('div', 'hv-cc-bf'), line = (cls, t)=>{ const x = hvEl('p', 'hv-cc-bfl '+cls, t || ''); box.appendChild(x); return x; };
    box.dataset.info = 'This ?? move';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'The facts of this ??');
    // before -> after, phase, material (before the move, the mover's side)
    const ph = bfPhase(g, M, p), d = bfMatOf(n.parent.state.board, M);
    const mw = !d ? 'material even' : 'material '+(d > 0 ? '+' : '\u2212')+Math.abs(d)+' for '+(me ? (yours ? 'you' : 'them') : side(''));
    line('is-score', (A.li ? '?? by Lichess\u2019s analysis \u00b7 ' : '')+bfCp(E.s[p - 1], M)+' \u2192 '+bfCp(E.s[p], M)+' (lost '+Math.round(mv.pts)+' points) \u00b7 '+(ph ? ph+' \u00b7 ' : '')+mw);
    // right after their mistake (the same scores)
    if(p >= 2){
      const a0 = gevWin(E.s[p - 2], M), a = gevWin(E.s[p - 1], M), z = gevWin(E.s[p], M), pm = n.parent;
      if(a0!=null && a!=null && a - a0 >= BF_SLIP && pm && pm.parent && pm.move){
        const back = z!=null && z <= a0;
        line('is-slip', 'Right after '+Op+' mistake: '+bfFpLab(pm.parent.state, pm.move, p - 1)+' lost '+Math.round(a - a0)+' points'+(back ? '; '+Y+' gave it back.' : '.'));
      }
    }
    // what fell, the engine's letter: from this device's check, else the review's best move after the ??, else the scores
    const rec = bfcRec(g, E), row = bfcRow(rec, p);
    let h = null, r1 = '';
    try{
      if(row && row[4]){ h = { k:row[4].k, sub:row[4].s, chk:row[4].c==='C' && row[4].k==='fork' }; r1 = row[2] && row[2][0] ? row[2][0][1].split(' ')[0] : ''; }
      else {
        const ms = bfMateScores(E, p, M), best = gevBest(g, p), x = bfHow(n.parent.state, n.move, n.state, best ? [best] : [], ms[0], ms[1]);
        r1 = best;
        h = x.k==='mate' || x.k==='lost' ? x : !best || x.k==='other' || (x.k==='disc' && x.sub!=='check') ? { k:'u' } : x;
      }
    }catch(e){ h = null; }
    const rm = r1 ? bfUciMove(n.state, r1) : null, rl = rm ? bfFpLab(n.state, rm, p + 1) : '';
    const fl = line('is-how', '');
    if(h && h.k!=='u'){
      const w = bfHowW(h.k, h.sub, they);
      fl.appendChild(document.createTextNode('What fell: '+w.charAt(0).toLowerCase()+w.slice(1)+(rl && h.k!=='lost' ? ' ('+rl+')' : '')+'.'));
      const L = bfLetter(h);
      if(L && CLAMP_BY[L]){ fl.appendChild(document.createTextNode(' Found by the engine: ')); const s = hvEl('span', 'hv-cc-bfe', L); s.setAttribute('aria-label', CLAMP_BY[L].name+', found by the engine'); fl.appendChild(s); fl.appendChild(document.createTextNode('.')); }
    } else fl.textContent = 'What fell: '+(hrRl() || hraClass()==='phone' ? 'Chess Arcade checks it on a Mac or iPad.' : !qkOn() ? 'checked with the quick scores (Settings, Game reviews), which are off.' : 'still to check, with the quick scores.');
    // your CLAMP mark on it (their slips on their move); the move's own menu marks it
    const ck = n.clamp && typeof n.clamp==='object' ? CLAMP_K.filter(K=> K.ch in n.clamp && hvClampIsT(n, K.ch)===they).map(K=> K.ch) : [];
    const cl = line('is-clamp', '');
    cl.appendChild(document.createTextNode((they ? 'Their CLAMP slip, your mark: ' : 'Your CLAMP mark: ')+(ck.length ? ck.join(' ')+'.' : 'none yet.')+' '));
    // (Repertoire Lab too: it only opens the move's own menu, which marks there)
    { const mb = hvEl('button', 'hv-cc-bfb hv-cc-bfmk', ck.length ? 'Change it' : 'Mark it'); mb.type = 'button'; mb._n = n; mb.setAttribute('aria-label', (ck.length ? 'Change the CLAMP mark of ' : 'Mark a CLAMP letter on ')+hvNodeLabel(n)); cl.appendChild(mb); }
    if(row && row[4] && row[4].t==='stood' && rl && h && h.k!=='u') line('is-thr', (Op.charAt(0).toUpperCase()+Op.slice(1))+' '+rl+' was already there before '+Yp+' move.');
    // the clock
    const c0 = bfClk(g, p);
    if(c0){
      const T = [];
      for(let q = p - 2; q >= 1 && T.length < 5; q -= 2){ const x = bfClk(g, q); if(x) T.push(x.tk); else break; }
      line('is-clk', 'Clock: '+gaTookW(c0.tk)+' on this move, '+gaClockW(c0.cl)+' left'+(T.length ? '; '+Yp+' '+T.length+' move'+(T.length===1 ? '' : 's')+' before: '+gaTookW(T.reduce((s, x)=> s + x, 0) / T.length)+' a move' : '')+'.');
    }
    // moves that held
    const gp = E.src==='review' ? gevGap(g, p - 1) : null, bk = bfBucket(gp, row && row[4] ? row[4].h : null);
    if(bk){
      const bu = gevBest(g, p - 1) || (row && row[1] && row[1][0] ? row[1][0][1] : ''), bm = bu ? bfUciMove(n.parent.state, bu) : null, bl = bm ? bfFpLab(n.parent.state, bm, p) : '';
      line('is-held', 'Moves that held: '+(bk==='1' ? 'only one'+(bl ? ' (the engine\u2019s '+bl+')' : '') : bk==='2-9' ? '2 to 9' : bk==='10+' ? '10 or more' : '2 or more'+(hrRl() || hraClass()==='phone' ? ' (Chess Arcade counts them on a Mac or iPad)' : ' (counted with the quick scores)'))+'.');
    }
    // is it in Blunder Forensics' rates and list? (in the balance: not already lost, not keeping a won game; the list has your ?? only)
    const wa = gevWin(E.s[p - 1], M), wb = gevWin(E.s[p], M), out = wa==null || wb==null ? '' : wa <= BF_IN ? 'lost' : wa >= BF_WON && wb >= BF_WON ? 'won' : '';
    if(out) line('is-out', 'Not counted in Blunder Forensics: the game was already '+(out==='lost' ? 'lost (15% or less before the move).' : 'won (85% or more before and after).'));
    // (not in Repertoire Lab: its player page has no Analytics, and its tabs couldn't bring you back)
    if(!hrRl()){ const a = hvEl('p', 'hv-cc-bfl is-go'), bb = hvEl('button', 'hv-cc-bfb hv-cc-bfgo', they ? 'Your opponents\u2019 rates beside yours \u00b7 Blunder Forensics' : 'All your ?? in the balance \u00b7 Blunder Forensics'); bb.type = 'button'; a.appendChild(bb); box.appendChild(a); }
    box.appendChild(hvEl('p', 'ct-src hv-cc-bfsrc', 'Points = points of winning chances, from the review\u2019s scores (Lichess\u2019s analysis where there is no review). Right after their mistake = the move before lost 15 points or more; gave it back = the chances after the ?? at or under the ones before that mistake. What fell = what the engine\u2019s reply did, from this device\u2019s check of the ?? (Stockfish 16: 10 lines before it, 3 after, their pass), else the review\u2019s best move. Found by the engine = the engine\u2019s CLAMP letter for it, never counted with your marks. Already there = had the move been passed, their best move was the same reply. Material = pieces counted 1, 3, 3, 5 and 9, before the move. Moves that held = moves within 15 points of the best: only one from the review\u2019s three lines; 2 to 9 and 10 or more from the check.'));
    return box;
  }
  // from the review to Blunder Forensics
  function bfFromReview(){ showView('history'); bfOpen(''); }
  // its buttons: Mark it (the move's own menu, where the CLAMP letters are marked), All your ?? (Blunder Forensics)
  document.addEventListener('click', (e)=>{
    const t = e.target && e.target.closest ? e.target.closest('.hv-cc-bfb') : null;
    if(!t) return;
    if(t.classList.contains('hv-cc-bfgo')){ bfFromReview(); return; }
    if(t.classList.contains('hv-cc-bfmk') && t._n){ const r = t.getBoundingClientRect(); hvMenuOpen(t._n, t, r.left, r.bottom, t); }
  });
