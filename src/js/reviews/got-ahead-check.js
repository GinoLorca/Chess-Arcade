  /* ================= HOW YOU GOT AHEAD: THE CHECK OF A MOMENT (ahc*, 2026-11-25) =================
     For "How you got ahead" (gaAh*, the Why didn't I win? card): at each moment a side got ahead by one move of the other's (the
     climb's 15-point move, gaAhTimes), a small search of its own, in the quick pass's job (qk*: the same lock, rules, rests and budget;
     never on a phone, never in Repertoire Lab, never beside a game, a review or other engine work), newest game first, right after a
     game's quick scores: their move's position with 4 lines and your reply's with 3 (AHC_NODES), and a pass of theirs (the null move,
     AHC_NULL), a fresh hash every search; a climb of quick scores without such a move is looked at again position by position
     (AHC_NODES, one line). The kind (c combination, t their clock, p under pressure, g a gift) is read from those lines there and then
     (ahcFacts) and kept with the lines in IndexedDB AHC_DBN (store m: { k: the game's id, h, n, v, src, at, m:[[color, p, j0, jf, kind,
     moves held, low clock, lines]] }), on this device only, never synced; tied to the game's one source of scores (gevOf: a new review,
     Lichess's analysis or Clear analysis makes it stale, and it is done again). Rules: ~/ahead-work/spec.md, section FINAL. ---- */
  var AHC_V = 1, AHC_DBN = 'wavyChessPrepMoments', AHC_NODES = 30000, AHC_NULL = 12000, AHC_HOLD = 15, AHC_VISIT = 0.15;
  var AHC_DB = new Map(), AHC_NEED = new WeakMap(), AHC_SKIP = new Map(), AHC_IDBP = null, AHC_BC = null, AHC = { todo:null, loaded:false };
  var AHC_PV = { p:1, n:3, b:3, r:5, q:9, k:0 }, AHC_EST = 0.19;          // (AHC_EST: see qkTime; 0.189 on the user's 2,277 quick-scored games)
  // the checks still to do, in quick-score positions: a moment = 4 and 3 lines at AHC_NODES and a pass at AHC_NULL; a quick climb looked at again =
  // one search at AHC_NODES a position, and a moment in about a third of them (measured on the user's archive)
  function ahcLeft(H){
    const m = (2*AHC_NODES + AHC_NULL) / QK_NODES, r = AHC_NODES / QK_NODES;
    let u = 0;
    H.list.forEach(x=>{ const E = gevOf(x.g); if(E) ahcNeed(x.g, E).forEach(z=>{ u += z.j0 >= 0 ? m : (z.p + 2 - z.b) * r + m / 3; }); });
    return u;
  }
  function ahcIdb(){
    return AHC_IDBP || (AHC_IDBP = new Promise((res)=>{
      try{
        const q = indexedDB.open(AHC_DBN, 1);
        q.onupgradeneeded = ()=>{ try{ q.result.createObjectStore('m', { keyPath:'k' }); }catch(e){} };
        q.onsuccess = ()=>{ const db = q.result; db.onversionchange = ()=>{ try{ db.close(); }catch(e){} AHC_IDBP = Promise.resolve(null); }; db.onclose = ()=>{ AHC_IDBP = null; }; res(db); };
        q.onerror = ()=> res(null); q.onblocked = ()=> res(null);
      }catch(e){ res(null); }
    }));
  }
  function ahcOkRec(r){ return !!r && typeof r.k==='string' && HRS_GID.test(r.k) && r.v===AHC_V && typeof r.h==='string' && Number.isInteger(r.n) && r.n > 0 && typeof r.src==='string' && Number.isFinite(r.at) && Array.isArray(r.m); }
  // read beside the quick scores (qkLoad starts it), and another tab's as they come. An open that answers late (Safari's) or a read that
  // fails is NOT an empty store: nothing counts as unchecked (ahcTodo lists nothing) until it is read; tried again 15 s later (40 times,
  // then whenever the job starts again); a late open is still waited for, a failed one opened again
  var AHC_LOADP = null, AHC_LOADT = 0, AHC_LOADN = 0, AHC_LOADTM = 0;
  function ahcLoad(){
    if(AHC.loaded) return Promise.resolve();
    if(AHC_LOADP) return AHC_LOADP;
    if(Date.now() - AHC_LOADT < 15000) return Promise.resolve();
    AHC_LOADT = Date.now();
    if(!AHC_BC) try{ AHC_BC = new BroadcastChannel(AHC_DBN); AHC_BC.onmessage = (e)=>{ const r = e.data && e.data.put; if(ahcOkRec(r)){ AHC_DB.set(r.k, r); AHC.todo = null; ahcNews(); } }; }catch(e){ AHC_BC = null; }
    return AHC_LOADP = (async ()=>{
      const db = await Promise.race([ahcIdb(), pdbNap(QK_OPEN).then(()=> 'late')]);
      const L = db && db!=='late' ? await qkAll(db, 'm') : null;
      AHC_LOADP = null; AHC_LOADT = Date.now();
      if(!L){
        if(db!=='late') AHC_IDBP = null;
        clearTimeout(AHC_LOADTM);
        if(++AHC_LOADN < 40) AHC_LOADTM = setTimeout(()=>{ AHC_LOADTM = 0; ahcLoad(); }, 15100);
        return;
      }
      L.forEach(r=>{ if(ahcOkRec(r) && !AHC_DB.has(r.k)) AHC_DB.set(r.k, r); });
      AHC.loaded = true; AHC.todo = null;
      if(QK_LOADED) qkNews(true);          // the cards and the job see them now (else qkLoad's own news does)
    })();
  }
  function ahcPutDb(rec){
    const p = ahcIdb().then(db=> new Promise(res=>{
      if(!db){ res(false); return; }
      try{ const t = db.transaction('m', 'readwrite'); t.oncomplete = ()=> res(true); t.onabort = t.onerror = (e)=>{ try{ if(e && e.preventDefault) e.preventDefault(); }catch(x){} res(false); }; t.objectStore('m').put(rec); }
      catch(e){ AHC_IDBP = null; res(false); }
    }));
    return Promise.race([p, pdbNap(QK_WRITE).then(()=> false)]);
  }
  // this game's record, while its scores are the ones it was made from
  function ahcRec(g, E){ return E ? ahcFind(String(g.id), E.h, E.n, E.src, E.at || 0) : null; }          // (a copy from the study first: qs*)
  function ahcRow(rec, c, p){ if(rec) for(const x of rec.m) if(x[0]===c && x[1]===p) return x; return null; }
  // the moments a game's check looks at: the times of either side with the other's 15-point move, and a quick-score climb without one.
  // Only what is shown: the first time (the card), and every time of a game with a review (the review's lines)
  function ahcNeed(g, E){
    let L = AHC_NEED.get(E);
    if(L) return L;
    L = [];
    if(E.known > E.n && E.n > GA_WY_PLY) ['w', 'b'].forEach(c=>{ gaAhTimes(E.s, E.n, c, gevTurn(g, 0)===c ? 0 : 1, E.src!=='review').forEach(t=>{ if(t.j >= 0 || E.quick) L.push({ c, i:t.i, p:t.p, b:t.b, j0:t.j }); }); });
    AHC_NEED.set(E, L);
    return L;
  }
  // the games whose moments this device hasn't checked, newest first (any source: a review, Lichess's analysis, quick scores)
  function ahcTodo(){
    const key = [AHC.loaded ? 1 : 0, GH_STATE.games.length, GH_STATE.gen, ghCcUp() ? ccGames().length : 0, gevVer(), QK_DB.size, AHC_DB.size, AHC_SKIP.size, Math.floor(Date.now()/300000)].join('|');
    if(AHC.todo && AHC.todo.key===key) return AHC.todo;
    const out = { key, list:[], all:0, done:0 };
    if(!AHC.loaded){ AHC.todo = out; return out; }
    let base = [];
    try{ base = ghBaseList('all'); }catch(e){ base = []; }
    base.forEach(g=>{
      if(!gaInBase(g) || !(gaPlies(g) > GA_WY_PLY)) return;
      const E = gevOf(g);
      if(!E || !ahcNeed(g, E).length) return;
      out.all++;
      if(ahcRec(g, E)){ out.done++; return; }
      const id = String(g.id), k = AHC_SKIP.get(id);
      if(k && k.h===E.h && k.src===E.src && (k.n >= 3 || Date.now() - k.at < 86400e3)) return;
      out.list.push({ g, id, at:Number(g.createdAt) || 0 });
    });
    out.list.sort((a, b)=> b.at - a.at);
    AHC.todo = out;
    return out;
  }
  // couldn't be checked (its moves, or the engine three times at a search): a day later, three times
  function ahcSkip(id, E){ const k = AHC_SKIP.get(id); AHC_SKIP.set(id, { h:E.h, src:E.src, at:Date.now(), n:k && k.h===E.h ? k.n + 1 : 1 }); AHC.todo = null; }
  function ahcFail(J){ ahcSkip(J.id, J.E); }
  function qkFailJ(J, why){ if(J && J.kind==='m') ahcFail(J); else if(J && J.kind==='b') bfcFail(J); else if(J) qkFail(J.g, why); }
  function ahcSettled(J){ const E = gevOf(J.g); return !E || E.h!==J.h || E.n!==J.n || E.src!==J.src || (E.at || 0)!==J.at || !!ahcRec(J.g, E); }
  // a job (qkStart, before the next game's quick scores): the game's positions, its moments, the searches
  async function ahcStart(x){
    const g = x.g, E = gevOf(g), need = E ? ahcNeed(g, E) : [];
    if(!E || !need.length || ahcRec(g, E)){ AHC.todo = null; return; }
    let T = null;
    try{ T = await hraTree(g); }catch(e){ T = null; }
    if(!T || T.main.length!==E.n){ ahcSkip(x.id, E); return; }
    if(qkBlock()) return;
    const J = QK.cur = { kind:'m', g, id:x.id, h:E.h, n:E.n, src:E.src, at:E.at || 0, E, P:[T.root].concat(T.main), q:[], cur:null, loops:0, ms:0, np:0,
      M:need.map(z=> ({ c:z.c, i:z.i, p:z.p, b:z.b, j0:z.j0, j:-1, R:null, L4:null, L3:null, N:null })) };
    try{ ahcPlan(J); }catch(e){ QK.cur = null; ahcSkip(x.id, E); return; }
    QK.held = false; QK.idle = Date.now();
    qkMark(true);
    qkDrive();
  }
  function ahcPlan(J){
    J.M.forEach((z, zi)=>{
      if(z.j0 >= 0){ ahcQ(J, zi, z.j0); return; }
      z.R = new Array(z.p + 2 - z.b).fill(null);
      for(let q = z.p + 1; q >= z.b; q--){          // the climb again, the last position first
        const t = hvTerminal(J.P[q]);
        if(t) z.R[q - z.b] = gevNum(t.score);
        else J.q.push({ w:'r', z:zi, pos:q, fen:J.P[q].fen, mpv:1, nodes:AHC_NODES });
      }
      if(!J.q.some(s=> s.z===zi)) ahcAgain(J, zi);
    });
  }
  // the moment's three searches (their move at j: 4 lines; your reply: 3; their pass, unless they are in check)
  function ahcQ(J, zi, j){
    const P = J.P, z = J.M[zi];
    z.j = j;
    J.q.push({ w:'4', z:zi, pos:j, fen:P[j].fen, mpv:4, nodes:AHC_NODES });
    if(!hvTerminal(P[j + 1])) J.q.push({ w:'3', z:zi, pos:j + 1, fen:P[j + 1].fen, mpv:3, nodes:AHC_NODES });
    const st = P[j].state;
    if(!pzIsInCheck(st, st.turn)){ const f = P[j].fen.split(' '); f[1] = f[1]==='w' ? 'b' : 'w'; f[3] = '-'; J.q.push({ w:'n', z:zi, pos:j, fen:f.join(' '), mpv:1, nodes:AHC_NULL }); }
  }
  // a quick-score climb looked at again: their move in it from these scores (none: it stays as it was)
  function ahcAgain(J, zi){
    const z = J.M[zi], W = new Array(J.n + 1);
    for(let q = z.b; q <= z.p + 1; q++) W[q] = gevWin(z.R[q - z.b], z.c);
    z.W = W;
    const j = gaAhJ(W, z.b, z.p, gevTurn(J.g, 0)===z.c ? 0 : 1);
    if(j >= 0) ahcQ(J, zi, j);
  }
  // the next search, a fresh hash for each (as measured); none left: the record
  function ahcDrive(J, E){
    if(!J.cur){ J.cur = J.q.shift() || null; if(J.cur) J.cur.fresh = true; }
    const s = J.cur;
    if(!s){ ahcEnd(J); return; }
    if(s.fresh){ s.fresh = false; E.sync = true; qkPost(E, 'ucinewgame'); qkPost(E, 'isready'); qkDog(E, HRA_ACK); return; }
    if((E.mpv || 1)!==s.mpv){ qkPost(E, 'setoption name MultiPV value '+s.mpv); E.mpv = s.mpv; }
    E.fen = s.fen; E.ah = { d:{} }; E.searching = true; E.stopping = false; E.goAt = Date.now();
    qkPost(E, 'position fen '+s.fen);
    qkPost(E, 'go nodes '+s.nodes);
    qkDog(E, QK_DOG);
  }
  // an exact line ([score from the side to move: centipawns, a mate in n 30000 - n, mated in n -30000 + n], its first move), by depth and line
  function ahcInfo(E, line){
    if(!E.ah) return;
    const dm = /\bdepth (\d+)/.exec(line), mm = /\bmultipv (\d+)/.exec(line), cp = /\bscore cp (-?\d+)/.exec(line), mt = /\bscore mate (-?\d+)/.exec(line), pv = /\bpv (\S+)/.exec(line);
    if(!dm || !pv || (!cp && !mt)) return;
    const k = mm ? Number(mm[1]) : 1, n = mt ? Number(mt[1]) : 0, v = cp ? Number(cp[1]) : n > 0 ? 30000 - n : -30000 - n;
    if(k < 1 || k > 4) return;
    (E.ah.d[dm[1]] || (E.ah.d[dm[1]] = []))[k - 1] = [v, pv[1]];
  }
  // its bestmove: the deepest depth that has all its lines (the measured rule)
  function ahcGot(J, E){
    const s = J.cur, D = E.ah ? E.ah.d : null;
    E.ah = null;
    const ds = D ? Object.keys(D).map(Number).sort((a, b)=> b - a) : [];
    if(!s) return;
    if(!ds.length){ if(++J.loops >= 3){ qkDrop(); ahcFail(J); QK.rest = Date.now() + 5000; } return; }
    const lo = D[ds[ds.length - 1]].filter(Boolean).length, need = Math.min(s.mpv, lo), full = ds.find(d=> D[d].filter(Boolean).length >= need);
    const seen = new Set(), L = [];
    (D[full!==undefined ? full : ds[0]] || []).forEach(x=>{ if(x && !seen.has(x[1])){ seen.add(x[1]); L.push(x); } });
    J.loops = 0; J.ms += Date.now() - E.goAt; J.np++;
    J.cur = null;
    const z = J.M[s.z];
    if(s.w==='4') z.L4 = L;
    else if(s.w==='3') z.L3 = L;
    else if(s.w==='n') z.N = L[0] || null;
    else {
      const turn = J.P[s.pos].state.turn, v = L[0] ? L[0][0] : 0;
      z.R[s.pos - z.b] = gevNum(Math.abs(v) > 20000 ? { type:'mate', value:(v > 0 ? 30000 - v : -30000 - v)*(turn==='w' ? 1 : -1) } : { type:'cp', value:turn==='w' ? v : -v });
      if(z.R.every(x=> x!=null)) ahcAgain(J, s.z);
    }
  }
  // ---- the facts of one moment, and its kind: their move from position j (P: the game's positions, each { fen, state, move }), c the side
  // that got ahead, my: the move c played next (UCI, '' none), L4 / L3 / N: the lines at j / j + 1 / their pass, wj2: c's chances after my
  // (the game's score, or the climb's looked at again), low: their clock under 10% of its start ----
  function ahcWin(v){ const c = Math.max(-1500, Math.min(1500, v)); return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, c)))) - 1); }
  function ahcMat(B, c){ let d = 0; for(let i = 0; i < 64; i++){ const p = B[i]; if(p) d += (p.color===c ? 1 : -1) * AHC_PV[p.type]; } return d; }
  function ahcCap(m){ return !!(m.captured || m.isEP); }
  // the exchanges on a square: the cheapest legal capture each time (python-chess's order among equals: the higher square, a queen first)
  function ahcSeeOn(st, sq){
    let m = null, mv = 0;
    for(const x of pzAllLegalMoves(st)){
      if(x.to!==sq) continue;
      const v = AHC_PV[x.piece] || 100;
      if(!m || v < mv || (v===mv && (x.from > m.from || (x.from===m.from && x.promotion==='q' && m.promotion!=='q')))){ m = x; mv = v; }
    }
    if(!m) return 0;
    const t = st.board[sq], cap = (t ? AHC_PV[t.type] : 0) + (m.promotion ? AHC_PV[m.promotion] - 1 : 0);
    return cap - Math.max(0, ahcSeeOn(pzApplyMoveRaw(st, m), sq));
  }
  function ahcSee(st, m){ const cap = (m.isEP ? 1 : m.captured ? AHC_PV[m.captured] : 0) + (m.promotion ? AHC_PV[m.promotion] - 1 : 0); return cap - Math.max(0, ahcSeeOn(pzApplyMoveRaw(st, m), m.to)); }
  // the material the side to move ends with after the captures that follow (it may stop, but not in check; mated: -100), 8 plies at most
  function ahcQs(st, al, be, d){
    const m = ahcMat(st.board, st.turn);
    if(d <= 0) return m;
    const chk = pzIsInCheck(st, st.turn);
    let best = chk ? -100 : m;
    if(best >= be) return best;
    let L = pzAllLegalMoves(st);
    if(!chk) L = L.filter(x=> ahcCap(x) || x.promotion==='q');
    if(chk && !L.length) return -100;
    L.sort((a, b)=> (b.captured ? AHC_PV[b.captured] : 0) - (a.captured ? AHC_PV[a.captured] : 0));
    for(const x of L){
      const v = -ahcQs(pzApplyMoveRaw(st, x), -be, -Math.max(al, best), d - 1);
      if(v > best){ best = v; if(best >= be) break; }
    }
    return best;
  }
  // my move at st: the material I end with at least, against every answer and the captures after it, minus now (a mate: 100)
  function ahcForced(st, mv){
    const c = st.turn, m0 = ahcMat(st.board, c), x = pzApplyMoveRaw(st, mv), A = pzAllLegalMoves(x);
    if(!A.length && pzIsInCheck(x, x.turn)) return 100;
    let worst = 200;
    for(const r of A){ worst = Math.min(worst, ahcQs(pzApplyMoveRaw(x, r), -200, 200, 8) - m0); if(worst < 1) break; }
    return worst===200 ? 0 : worst;
  }
  function ahcFacts(P, j, my, L4, L3, N, wj2, low){
    const st = P[j].state, s1 = P[j + 1].state, A = pzAllLegalMoves(st), wo = L4.map(x=> ahcWin(x[0])), wm = (L3 || []).map(x=> ahcWin(x[0]));
    const f = { legal:A.length, h:wo.filter(w=> wo[0] - w < AHC_HOLD).length, tb:false, two:wm.length > 1 ? wm[0] - wm[1] : 100, plain:false, mate:false, fz:null, myl:null, th:null, door:false, low:!!low, k:'g' };
    // R1: their best move took back on the square of my last capture, losing nothing by the exchanges there: not failing to take back is no hard find
    const last = j >= 1 ? P[j].move : null, b4 = L4[0] ? A.find(x=> gzUci(x)===L4[0][1]) : null;
    f.tb = !!(last && ahcCap(last) && b4 && b4.to===last.to && ahcCap(b4) && ahcSee(st, b4) >= 0);
    if(!L3 || !L3.length){ f.k = f.low ? 't' : !(f.h > 2 || f.h >= f.legal) && !f.tb ? 'p' : 'g'; return f; }          // (their move ended the game)
    const A1 = pzAllLegalMoves(s1), bm = A1.find(x=> gzUci(x)===L3[0][1]) || null;
    f.mate = Math.abs(L3[0][0]) > 20000;
    f.plain = (bm && (ahcCap(bm) || bm.promotion) ? ahcSee(s1, bm) >= 2 : false) || (f.mate && 30000 - Math.abs(L3[0][0]) <= 1);
    if(my){ const i = L3.findIndex(x=> x[1]===my); f.myl = i===0 ? 0 : i > 0 ? wm[0] - wm[i] : wj2!=null ? wm[0] - wj2 : null; }
    if(N && N[1]){
      f.th = ahcWin(N[0]) - (100 - wo[0]);
      const nm = A1.find(x=> gzUci(x)===N[1]) || null, dp = !!(nm && (ahcCap(nm) || nm.promotion) && ahcSee(s1, nm) >= 2);
      f.door = f.th >= 15 && (N[1]===L3[0][1] || N[1]===my) && !dp && !f.tb;
    }
    const c = my && f.myl!=null && f.myl < 5 && f.two >= 15 && !f.plain && bm && (f.mate || (f.fz = ahcForced(s1, bm)) >= 2);
    f.k = c ? 'c' : f.low ? 't' : (!(f.h > 2 || f.h >= f.legal) && !f.tb) || f.door ? 'p' : 'g';
    return f;
  }
  // their clock before their move from position j: under 10% of its start (the Clock card's kmClock().trouble)
  function ahcLow(g, j){
    const C = g.clocks;
    if(!Array.isArray(C) || !C.length || !(g.clock && Number(g.clock.initial) > 0) || gaCorr(g)) return false;
    const ini = kmStart(g, gevTurn(g, j)).ini, k = j < 2 ? ini : (j - 2 < C.length && typeof C[j - 2]==='number' ? C[j - 2] : null);
    return k!=null && k < ini / 10;
  }
  function ahcEnd(J){
    const P = J.P, sw = (t)=> P[t] && P[t].move ? gzUci(P[t].move) : '';
    const m = J.M.map(z=>{
      const jf = z.j0 >= 0 ? z.j0 : z.j;
      if(jf < 0) return [z.c, z.p, z.j0, -1, '', 0, 0, { r:z.R }];
      let f = null;
      try{
        const wj2 = z.W && z.W[jf + 2]!=null ? z.W[jf + 2] : jf + 2 <= J.n ? gevWin(J.E.s[jf + 2], z.c) : null;
        f = ahcFacts(P, jf, jf + 1 < J.n ? sw(jf + 2) : '', z.L4 || [], z.L3, z.N, wj2, ahcLow(J.g, jf));
      }catch(e){ f = null; }
      return [z.c, z.p, z.j0, jf, f ? f.k : 'g', f ? f.h : 0, f && f.low ? 1 : 0, { a:z.L4, b:z.L3, n:z.N, r:z.R }];
    });
    const rec = { k:J.id, h:J.h, n:J.n, v:AHC_V, src:J.src, at:J.at, m };
    const rest = Math.max(QK_BUDGET[hraClass()].rest, QK.slow ? J.ms : 0);
    QK.cur = null; QK.idle = Date.now();
    QK.rest = Date.now() + rest;
    QK.visit += AHC_VISIT; QK.done++; QK.deadN = 0;
    qkUnmark();
    AHC_DB.set(J.id, rec);
    AHC.todo = null;
    ahcPutDb(rec).then(ok=>{ if(ok){ if(AHC_BC) try{ AHC_BC.postMessage({ put:rec }); }catch(e){} } else if(AHC_DB.get(J.id)===rec){ AHC_DB.delete(J.id); ahcSkip(J.id, J.E); } });
    ahcNews();
    qkStatus();
    setTimeout(()=>{ if(!QK.cur && !QK.starting && !document.hidden) qkTick(Date.now()); }, rest + 20);
  }
  // the cards hear of new checks at most every 30 s (QK_NEWS), and at once when none is left: never a whole Analytics model a second
  function ahcNews(){
    if(!ahcTodo().list.length && !qkTodo().list.length){ qkNews(true); return; }
    if(!QK.newsT) QK.newsT = setTimeout(()=>{ QK.newsT = 0; QK.newsAt = Date.now(); QK_VER++; QK_LS.forEach(f=>{ try{ f(); }catch(e){} }); }, Math.max(0, QK_NEWS - (Date.now() - QK.newsAt)));
  }

