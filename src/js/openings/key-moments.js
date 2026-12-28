  /* ---- Key moments (km*, 2026-11-01). In a game where the opening did its job and you then lost or drew: the move of
     yours that took your score out of the opening's zone (White +0.50, Black -0.30, OJ_BAR) for good, the last time it
     left and never came back. The user's definition: not the biggest drop (that's blunder spotting, another part of
     chess), but where the advantage the opening gave you started leaking away for good. The move gets Lichess's own word
     for what it cost in winning chances (0-100: inaccuracy 5+, mistake 10+, blunder 15+), none when the advantage went a
     little at a time. A score that only hovered under the line (never KM_CLEAR points of winning chances below it) is
     no key moment, and neither is a game that never left the zone (lost on time, resigned or drew while still fine).
     Scores, one source a game: your review, else Lichess's analysis, else Stockfish at KM_NODES, in the opening checks'
     background job once the checkpoints are all scored (ojRun), scanning your moves back from the end and stopping at
     the last one still in the zone. At the key move: your clock before it, what it took, your opponent's clock; time
     trouble is under 10% of your starting clock. Kept in IndexedDB wavyChessPrepKeyMoments: { id, h, v, s:{ ply:score } }. ---- */
  const KM_V = 1, KM_DBN = 'wavyChessPrepKeyMoments', KM_CLEAR = 5;
  var KM_NODES = 60000;                           // about depth 13-14 in a middlegame: a third of a second or so on a laptop
  var KM_DB = new Map(), KM_LOADED = false, KM_LOADING = false, KM_VER = 0, KM_IDBP = null;
  var KM_FAIL = new Set(), KM_C = new Map(), KM_RUN = new Map();      // games Stockfish couldn't score; results; scores of games in progress
  function kmIdb(){
    return KM_IDBP || (KM_IDBP = new Promise((res)=>{
      try{
        const q = indexedDB.open(KM_DBN, 1);
        q.onupgradeneeded = ()=>{ try{ q.result.createObjectStore('k', { keyPath:'id' }); }catch(e){} };
        q.onsuccess = ()=> res(q.result); q.onerror = ()=> res(null); q.onblocked = ()=> res(null);
      }catch(e){ res(null); }
    }));
  }
  function kmLoad(){
    if(KM_LOADED || KM_LOADING) return;
    KM_LOADING = true;
    kmIdb().then(db=> new Promise(res=>{
      if(!db) return res();
      try{ const q = db.transaction('k').objectStore('k').getAll(); q.onsuccess = ()=>{ (q.result || []).forEach(r=>{ if(r && r.id && r.s && typeof r.s==='object') KM_DB.set(String(r.id), r); }); res(); }; q.onerror = ()=> res(); }catch(e){ res(); }
    })).then(()=>{ KM_LOADED = true; KM_VER++; if(currentView==='history' && KM_DB.size && (ghoOn() || (ghbOn() && GH_UI.bmom==='k'))) ghRender(); });
  }
  function kmPut(rec){ kmIdb().then(db=>{ if(!db) return; try{ db.transaction('k', 'readwrite').objectStore('k').put(rec); }catch(e){} }); }
  // the games a key moment is looked for in: the opening did its job (scored where it ended) and you didn't win
  function kmIn(g){ const j = ojOf(g); return !!j && j.k==='done' && !j.open && j.res!=='win'; }
  // the position after ply p, as a FEN with the real halfmove clock, the state, and the move into it ({ from, to })
  function kmAt(g, p){
    const toks = String(g.moves || '').trim().split(/\s+/);
    let st = pzStartPosition(), half = 0, mv = null;
    for(let i = 0; i < p; i++){
      mv = rpSanToMove(st, toks[i]);
      if(!mv) return null;
      half = (mv.piece==='p' || mv.captured || mv.isEP) ? 0 : half + 1;
      st = pzApplyMoveRaw(st, mv);
    }
    const f = pzStateToFEN(st, p).split(' ');
    f[4] = String(half);
    return { fen:f.join(' '), st, mv };
  }
  // a finished position scored off the board (the engine prints no move there): mate, stalemate, bare kings
  function kmTerminal(st){
    if(pzAllLegalMoves(st).length) return hvInsufficient(st.board) ? { type:'cp', value:0 } : null;
    return pzIsInCheck(st, st.turn) ? { type:'mate', value: st.turn==='w' ? -1 : 1 } : { type:'cp', value:0 };
  }
  // the clocks at your move at ply p (centiseconds): yours before it, what it took, your opponent's; null when not kept
  // a side's starting clock and increment (centiseconds): a Lichess berserk halves the clock and drops the increment
  function kmStart(g, c){
    const ini = g.clock ? Number(g.clock.initial) || 0 : 0, inc = g.clock ? Number(g.clock.increment) || 0 : 0;
    const pl = g.players && g.players[c==='w' ? 'white' : 'black'];
    return pl && pl.berserk ? { ini:ini*50, inc:0 } : { ini:ini*100, inc:inc*100 };
  }
  function kmClock(g, p){
    const C = g.clocks;
    if(!Array.isArray(C) || !C.length || !(g.clock && Number(g.clock.initial) > 0) || p < 1) return null;
    const M = kmStart(g, p % 2 ? 'w' : 'b'), O = kmStart(g, p % 2 ? 'b' : 'w');
    const rd = (q, s)=> q < 1 ? s.ini : (q - 1 < C.length && typeof C[q - 1]==='number' ? C[q - 1] : null);     // the mover's own clock after ply q
    const me = rd(p - 2, M), after = rd(p, M), opp = rd(p - 1, O);
    if(me==null || after==null || opp==null) return null;
    return { me, opp, spent:Math.max(0, me - after + M.inc), trouble: me < M.ini/10 };
  }
  // the scan, given the scores (get(p): a score, null for a gap, undefined for not scored yet)
  function kmScan(g, x, mine, get, src){
    const bar = OJ_BAR[mine], P = [];
    for(let p = x.n; p > x.qa; p--) if((p % 2 ? 'w' : 'b')===mine) P.push(p);       // your moves after the opening, last first
    if(!P.length) return { k:'kept', src };
    let last = -1;
    for(let i = 0; i < P.length; i++){
      const s = get(P[i]);
      if(s===undefined) return { k:'wait', need:P[i], src };
      if(!s) return { k:'gap', src };
      if(hrMoverScore(s, mine) >= bar){ last = i; break; }
    }
    if(last===0) return { k:'kept', src };                                           // still in the zone after your last move
    const ki = last < 0 ? P.length - 1 : last - 1, p = P[ki];                         // the first of your moves out, for good
    const prev = get(p - 1), after = get(p);
    if(prev===undefined) return { k:'wait', need:p - 1, src };
    if(!prev) return { k:'gap', src };
    // the score it left from: just before your move, or (your opponent's reply had already dipped under the line) your
    // last position in the zone, the opening's end when there's none after it
    let before = prev, from = p - 1;
    if(hrMoverScore(prev, mine) < bar){
      from = last >= 0 ? P[last] : x.qa;
      const b = get(from);
      if(b===undefined) return { k:'wait', need:from, src };
      if(!b) return { k:'gap', src };
      before = b;
    }
    const line = hpfWinPct({ type:'cp', value: mine==='w' ? bar : -bar }, mine);
    let low = 101;
    for(let i = 0; i <= ki; i++) low = Math.min(low, hpfWinPct(get(P[i]), mine));
    if(line - low < KM_CLEAR) return { k:'near', p, src };                            // only ever just under the line
    const drop = hpfWinPct(prev, mine) - hpfWinPct(after, mine);             // what your move itself cost: Lichess's words are for one move
    return { k:'away', p, before, from, after, drop, tag: drop >= 15 ? 'blunder' : drop >= 10 ? 'mistake' : drop >= 5 ? 'inaccuracy' : '', src, clk:kmClock(g, p) };
  }
  function kmWork(g, x, mine){
    const id = String(g.id), R = ojRevs()[id];
    if(R && R.h===x.h && R.n===x.n && typeof R.e==='string'){
      const E = R.e.split(',');
      return kmScan(g, x, mine, (p)=> E[p]!=null && E[p]!=='' ? hrDecScore(E[p]) : null, 'review');
    }
    const L = ojLiSeries(g, x.n);
    if(L){
      const r = kmScan(g, x, mine, (p)=> p >= 1 ? L[p] || null : null, 'lichess');
      if(r.k!=='gap') return r;                                                       // a gap in Lichess's analysis: Stockfish for the whole game
    }
    const rec = KM_DB.get(id), run = KM_RUN.get(id);
    const kept = rec && rec.h===x.h && rec.v===KM_V ? rec.s : null, now = run && run.h===x.h ? run.s : null;
    return kmScan(g, x, mine, (p)=> kept && kept[p]!=null ? hrDecScore(kept[p]) : now && now[p]!=null ? hrDecScore(now[p]) : undefined, 'sf');
  }
  // a game's key moment: { k:'away'|'kept'|'near'|'wait'|'gap', p, before, after, drop, tag, src, clk } or null (not looked for)
  function kmOf(g){
    if(!KM_LOADED || !kmIn(g)) return null;
    const id = String(g.id), x = EG.get(id), mine = ojMine(g);
    if(!x || !x.all || x.qa < 0 || !mine) return null;
    const c = KM_C.get(id);
    if(c && c.ver===KM_VER && c.ov===OJ_VER) return c.r;
    const r = kmWork(g, x, mine);
    if(r.k==='wait' && KM_FAIL.has(id)) r.failed = true;
    KM_C.set(id, { ver:KM_VER, ov:OJ_VER, r });
    return r;
  }
  // the next position Stockfish scores (the newest game first), or null
  function kmNext(){
    if(!KM_LOADED) return null;
    let best = null;
    rpGames().forEach(g=>{
      const id = String(g.id);
      if(KM_FAIL.has(id)) return;
      const r = kmOf(g);
      if(!r || r.k!=='wait' || r.src!=='sf') return;
      if(!best || (Number(g.createdAt) || 0) > (Number(best.g.createdAt) || 0)) best = { g, p:r.need };
    });
    if(!best) return null;
    const A = kmAt(best.g, best.p);
    if(!A){ KM_FAIL.add(String(best.g.id)); return kmNext(); }
    return { g:best.g, x:EG.get(String(best.g.id)), which:'k', p:best.p, fen:A.fen, st:A.st };
  }
  // a score in: kept with the game's others; the game's done when its scan has what it needs
  function kmKeep(t, score){
    const id = String(t.g.id), h = t.x.h;
    let run = KM_RUN.get(id);
    if(!run || run.h!==h) KM_RUN.set(id, run = { h, s:{} });
    run.s[t.p] = hrEncScore(score);
    KM_C.delete(id);
    const r = kmWork(t.g, t.x, ojMine(t.g));
    if(r.k==='wait') return false;
    KM_RUN.delete(id);
    if(r.src==='sf'){
      const old = KM_DB.get(id), base = old && old.h===h && old.v===KM_V ? old.s : {};
      const rec = { id, h, v:KM_V, s:Object.assign({}, base, run.s), d:KM_NODES };
      KM_DB.set(id, rec); kmPut(rec);
    }
    KM_VER++;
    return true;
  }
  function kmCounts(){
    let all = 0, done = 0;
    if(KM_LOADED) rpGames().forEach(g=>{ const r = kmOf(g); if(!r) return; all++; if(r.k!=='wait') done++; });
    return { all, done };
  }
  // ---- Boards cards: how the game ended, the material, the clocks (2026-11-01) ----
  // "Lost on time", "Won by checkmate", "Resigned": the result in words with how it ended
  function ghbEnd(g, res){
    const s = String(g.status || '');
    if(res==='win') return s==='mate' ? 'Won by checkmate' : s==='resign' ? 'Won by resignation' : s==='outoftime' ? 'Won on time' : s==='timeout' || s==='abandoned' ? 'Won, they left' : 'Won';
    if(res==='loss') return s==='mate' ? 'Checkmated' : s==='resign' ? 'Resigned' : s==='outoftime' ? 'Lost on time' : s==='timeout' || s==='abandoned' ? 'Lost, left the game' : 'Lost';
    return s==='stalemate' ? 'Drawn by stalemate' : s==='repetition' ? 'Drawn by repetition' : s==='fiftyMove' ? 'Drawn, 50-move rule' : s==='insufficientMaterialClaim' ? 'Drawn, no mating material'
      : s==='outoftime' || s==='timeVsInsufficient' ? 'Drawn on time' : 'Drawn';
  }
  // the material at a position from your side, in words: "up a rook", "down 2 pawns", "up the exchange", "material +3"
  function ghbMaterial(fen, mine){
    let B;
    try{ B = boardFromFENChecks(fen).board; }catch(e){ return ''; }
    const n = { w:{ q:0, r:0, m:0, p:0 }, b:{ q:0, r:0, m:0, p:0 } };
    B.forEach(p=>{ if(!p || p.type==='k') return; const t = p.type==='b' || p.type==='n' ? 'm' : p.type; n[p.color][t]++; });
    const op = mine==='w' ? 'b' : 'w', d = { q:n[mine].q - n[op].q, r:n[mine].r - n[op].r, m:n[mine].m - n[op].m, p:n[mine].p - n[op].p };
    const pts = d.q*9 + d.r*5 + d.m*3 + d.p;
    if(!pts) return 'even material';
    const ud = pts > 0 ? 'up ' : 'down ';
    if(!d.q && !d.p && d.r===-d.m && Math.abs(d.r)===1) return ud+'the exchange';
    const one = ['q', 'r', 'm', 'p'].filter(t=> d[t]);
    if(one.length===1){
      const k = Math.abs(d[one[0]]), w = { q:'queen', r:'rook', m:'piece', p:'pawn' }[one[0]];
      return ud+(k===1 ? 'a '+w : k+' '+w+'s');
    }
    return 'material '+(pts > 0 ? '+' : '\u2212')+Math.abs(pts);
  }
  // both clocks at a position: yours and your opponent's, each after their last move (centiseconds), or null
  function ghbClocks(g, p, mine){
    const C = g.clocks;
    if(!Array.isArray(C) || !C.length || !(g.clock && Number(g.clock.initial) > 0)) return null;
    const at = (c)=>{ const q = (p % 2 ? 'w' : 'b')===c ? p : p - 1; return q < 1 ? kmStart(g, c).ini : (q - 1 < C.length && typeof C[q - 1]==='number' ? C[q - 1] : null); };
    const me = at(mine), opp = at(mine==='w' ? 'b' : 'w');
    return me==null || opp==null ? null : { me, opp, trouble: me < kmStart(g, mine).ini/10 };
  }

  // Opening checks on or off on this device: Settings' switch, and Same mistake again's own button
  function ojSet(on){
    OJ_ON = !!on;
    if(OJ_ON) OJ_NOENG = false;
    try{ localStorage.setItem(OJ_KEY, OJ_ON ? 'on' : 'off'); }catch(e2){}
    if(!OJ_ON){ if(!OJ_JOB || OJ_JOB.kind==='oj') ojStop(); } else ojEnsure();       // a Puzzles search goes on
    ojStatus();
    agnDraw();
    if(currentView==='history' && ((ghbOn() && GH_UI.bmom==='k') || gaOn())) ghRender();          // Boards at Key moment / Analytics' usual card say why some aren't scored
  }
  (function(){
    const row = document.getElementById('oj-row');
    row.addEventListener('click', (e)=>{
      const b = e.target.closest('.toggle');
      if(!b) return;
      ojSet(b.dataset.val==='on');
    });
    document.getElementById('settings-fab').addEventListener('click', ()=> setTimeout(ojStatus, 0));
    ojStatus();
  })();
  // ---- each phase's accuracy from Lichess's evals (a game you had Lichess analyze and didn't review here) ----
  // your moves with a score on both sides only; a phase whose moves aren't 90% covered is left blank
  function ojGradeGaps(ev, b, d, mine){
    const out = [0, 1, 2].map(()=> ({ n:0, all:0, loss:0, acc:null, marks:{ inaccuracy:0, mistake:0, blunder:0 } }));
    for(let p=1; p<=d.N; p++){
      const mover = p % 2 ? 'w' : 'b';
      if(mover!==mine) continue;
      const o = out[hpfPhaseOf(d, p-1)];
      o.all++;
      if(!ev[p-1] || !ev[p]) continue;
      o.loss += Math.max(0, (hrMoverScore(ev[p-1], mover) - hrMoverScore(ev[p], mover)) - 15);
      o.n++;
      if(b && o.marks[b[p-1]]!=null) o.marks[b[p-1]]++;
    }
    out.forEach(o=>{ o.acc = o.n && o.n >= 0.9 * o.all ? hrAccuracy(o.loss, o.n) : null; o.gap = o.all > 0 && o.acc==null; });
    return out;
  }
  // [opening, middlegame, endgame] from Lichess's evals of game g (its phases from the endgames pass), or null
  function ojLiGrades(g){
    const x = EG.get(String(g.id)), mine = ojMine(g);
    if(!x || !x.all || !mine) return null;
    const ev = ojLiSeries(g, x.n);                                          // the start position +0.20, the final from the status
    if(!ev) return null;
    return ojGradeGaps(ev, g._evj || null, { mid:x.m, end:x.s, N:x.n }, mine);
  }
