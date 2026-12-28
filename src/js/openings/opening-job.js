  /* ---- Did the opening do its job? (2026-10-31, the user: "a grade judging if an opening did its job ... white at least a
     slight advantage out of the opening, black at least even or slightly worse (-0.3); the failure then must happen in the
     middlegame and endgame"). Each game's checkpoint is the first calm position once the middlegame begins (the phase bar's
     rule; egOf finds it), scored from your side: as White +0.50 or better, as Black -0.30 or better (the user's numbers) is
     "did its job". The score comes from a game review, else Lichess's own analysis (games you had Lichess analyze),
     else a background check: Stockfish 16 on this device, one position at a time at a fixed node count, only while Game
     History's Openings tab (or the filter, or Boards) is open, kept in IndexedDB. A game over before any middlegame counts by
     its result (the user's choice): a win did its job, a draw did for Black, a loss didn't. Where a game that did its job was
     lost: the bigger drop in your winning chances, the middlegame (to the endgame's first calm position) or the endgame. ---- */
  const OJ_V = 1;                                   // the checkpoint rules' version: a change scores every game again
  var OJ_NODES = 150000;                            // about depth 16-18 in a middlegame, a second or so on a laptop
  const OJ_BAR = { w:50, b:-30 };                   // did its job: your side's score (centipawns) at the checkpoint
  const OJ_SKIP = new Set(['aborted', 'noStart', 'cheat', 'timeout', 'abandoned', 'unknownFinish', 'created', 'started']);    // no real result
  const OJ_KEY = 'wavyChessPrepOpeningChecksOn', OJ_DBN = 'wavyChessPrepOpeningChecks';
  var OJ_DB = new Map(), OJ_LOADED = false, OJ_LOADING = false, OJ_VER = 0, OJ_JOB = null, OJ_NOENG = false, OJ_DRAWN = 0, OJ_DRAWT = 0, OJ_IDBP = null;
  var OJ_C = new Map(), OJ_FAIL = new Set(), OJ_RS = null, OJ_IDLE = '';
  var OJ_ON = (function(){ let v = null; try{ v = localStorage.getItem(OJ_KEY); }catch(e){} if(v==='on' || v==='off') return v==='on';
    try{ return !matchMedia('(pointer:coarse)').matches; }catch(e){ return true; } })();          // off on phones and tablets until you turn it on
  // Lichess's analysis (evals=true): a score per position after each move, White's side; the judgments as review codes
  function ojTakeEvals(g){
    const A = g && g.analysis;
    if(!Array.isArray(A)) return;
    // a mate 0 ("the side to move is mated") can only be a final position, which is scored from the status (ojLiSeries): null here
    g._ev = A.map(x=> x && typeof x.eval==='number' ? { type:'cp', value:x.eval } : x && typeof x.mate==='number' && x.mate ? { type:'mate', value:x.mate } : null);
    g._evj = A.map(x=>{ const n = x && x.judgment && x.judgment.name; return n==='Inaccuracy' ? 'inaccuracy' : n==='Mistake' ? 'mistake' : n==='Blunder' ? 'blunder' : null; });
    delete g.analysis;
  }
  // Lichess's analysis of a game as one score per position 0..n (the checkmate-scoring fix, 2026-11-21): every reader of
  // Lichess's evals goes through here. Lichess sends a score after each of the n plies, or n - 1 of them when the game ended
  // in mate or stalemate, and a mated final position can come as {} or {mate:0}: so the final position is always scored from
  // the status (gaLiFinal), never read from Lichess. Position 0 gets +0.20, as before (Lichess sends none for it).
  // Interior gaps stay null (a position Lichess left unscored): callers must test for them and never read one as 0.00.
  // null when the analysis doesn't fit the game's n plies.
  function ojLiSeries(g, n){
    const A = g && g._ev;
    if(!Array.isArray(A) || !(n > 0)) return null;
    const st = g.status || '';
    if(A.length!==n && !(A.length===n - 1 && (st==='mate' || st==='stalemate'))) return null;
    const ev = [{ type:'cp', value:20 }].concat(A.slice(0, n - 1).map(x=> x || null));
    ev[n] = gaLiFinal(g, n);
    return ev;
  }
  function ojMine(g){ const u = ghMe(), c = g._me || (u ? ghMyColor(g, u) : null); return c==='white' ? 'w' : c==='black' ? 'b' : null; }
  // the reviews, this device's and those from the others (hrReadStore), read again at most every 5 s, and at once when one
  // arrived (HRS_VER). loc: the local store alone (blOf picks as hrLoad does)
  function ojRevs(){
    if(!OJ_RS || OJ_RS.ver!==HRS_VER || Date.now() - OJ_RS.at > 5000){
      let raw = null, st = null;
      try{ raw = localStorage.getItem('wavyChessPrepGameReviews'); }catch(e){ raw = null; }
      if(OJ_RS && OJ_RS.raw===raw && OJ_RS.ver===HRS_VER && !hrRl()) OJ_RS.at = Date.now();          // as they were (the game rows ask too, 2026-11-23; not in Repertoire Lab, where a clear comes in the analysis record: rc)
      else {
        try{ st = hrReadStore(); }catch(e){ st = null; }
        const g = (st && st.g) || {};
        OJ_RS = { at:Date.now(), g, raw, ver:HRS_VER, loc:HRS_MEMO && HRS_MEMO.st===st ? HRS_MEMO.loc : g };
      }
    }
    return OJ_RS.g;
  }
  // the score (White's side) at position p of game g: { s, src } or null (never a made-up 0)
  function ojEvalAt(g, x, p){
    if(p < 1 || p > x.n) return null;
    const e = ojRevs()[g.id];
    if(e && e.h===x.h && e.n===x.n && typeof e.e==='string'){ const t = e.e.split(',')[p]; if(t!=null && t!=='') return { s:hrDecScore(t), src:'review' }; }
    const L = ojLiSeries(g, x.n);
    if(L && L[p]) return { s:L[p], src:'lichess' };
    const r = OJ_DB.get(String(g.id));
    if(r && r.h===x.h && r.v===OJ_V){ const c = r.a && r.a.p===p ? r.a : r.b && r.b.p===p ? r.b : null; if(c) return { s:hrDecScore(c.s), src:c.src || 'sf' }; }
    return null;
  }
  // { k:'done'|'not'|'wait', open, res, my, src, lost, slip:'mid'|'end'|null } or null for a game that's never graded
  function ojOf(g){
    const id = String(g.id), c = OJ_C.get(id);
    if(!EG.has(id)) return null;                          // not read yet: nothing kept, so it's graded once it is
    if(c && c.ver===OJ_VER) return c.r;
    let r = null;
    try{ r = ojClassify(g); }catch(e){ r = null; }
    OJ_C.set(id, { ver:OJ_VER, r });
    return r;
  }
  function ojClassify(g){
    if(!ghIsStd(g) || g.initialFen || OJ_SKIP.has(g.status) || ghVsComputer(g)) return null;
    const x = EG.get(String(g.id)), mine = ojMine(g);
    if(!x || x.qa==null || !x.all || !mine) return null;
    const res = ghGameResult(g, ghMe() || '');
    if(x.qa < 0){      // over before any middlegame: by the result, as if it were the score there
      const done = res==='win' || (res==='draw' && mine==='b');
      return { k: done ? 'done' : 'not', open:true, res, lost:false, slip:null };
    }
    const A = ojEvalAt(g, x, x.qa);
    if(!A) return { k:'wait', res, lost:false, slip:null };
    const my = hrMoverScore(A.s, mine), done = my >= OJ_BAR[mine];
    const r = { k: done ? 'done' : 'not', open:false, res, my, mt:A.s.type==='mate', src:A.src, lost: done && res==='loss', slip:null };
    if(r.lost){
      if(x.qb < 0) r.slip = x.m < 0 ? 'end' : 'mid';           // no endgame: the middlegame; straight into one: the endgame
      else {
        const B = ojEvalAt(g, x, x.qb);
        if(B){ const wa = hpfWinPct(A.s, mine), wb = hpfWinPct(B.s, mine); r.slip = (wa - wb) >= wb ? 'mid' : 'end'; r.myB = hrMoverScore(B.s, mine); }
      }
    }
    return r;
  }
  function ojReady(){ return egReady() && OJ_LOADED; }
  function ojMatch(g, v){
    const r = ojOf(g);
    if(!r || r.k==='wait') return false;                       // not checked yet (or never graded): matches no setting
    return v==='done' ? r.k==='done' : v==='not' ? r.k==='not' : v==='lost' ? !!r.lost : v==='away' ? r.k==='done' && !r.open && r.res!=='win' : v==='open' ? !!r.open : v==='below' ? ouBelow(g) : false;
  }
  // ---- Your usual out of the opening (2026-11-22). The user: "Wavy Works usually by move number 6 in this opening is
  // usually up by 3. But now in this particular game, it's equal. I want to see how is my opponent making it equal in that
  // game." Each game's score where the middlegame starts (ojOf's `my`: Did its job's checkpoint, from your review, else
  // Lichess's analysis, else Opening checks' Stockfish 16) against your usual in the same line with the same color: the
  // middle score of your OTHER games there (all dates and speeds; OU_MIN of them at least). Below = OU_DROP+ points of
  // winning chances under it (Lichess's 0-100 scale, as Puzzles' swing), or lost before a middlegame. The split (by position,
  // not move order): the last position one of your games at or above your usual also reached, and the move this game played
  // there. No engine and no store of its own. ----
  var OU = { sig:'', by:new Map(), G:new Map(), sp:new Map(), n:{ ok:0, wait:0, thin:0 }, tick:false };
  var OU_MIN = 5, OU_DROP = 15;
  var OU_KEYS = new Map();          // a game's positions to its checkpoint, kept for the session (one replay a game): id -> { ck, keys }
  function ouWin(cp){ return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }
  // the middle of sorted scores; with an even count the two middle ones averaged, unless one is a mate (exactly +-1000: an average
  // would be a score no game had): then the lower one
  function ouMid(o){
    const m = o.length;
    if(!m) return null;
    if(m % 2) return o[(m - 1) / 2];
    const a = o[m / 2 - 1], b = o[m / 2];
    return Math.abs(a)===1000 || Math.abs(b)===1000 ? a : (a + b) / 2;
  }
  // the line a game is filed under, with your color: your Repertoire Lab chapter; the opening, when the game left your book
  // before its chapters split; else the game's own opening name (Lichess's or chess.com's, folded: the two sites' names meet)
  function ouGroupOf(g, color){
    const r = RP ? rpResult(g) : null;
    if(r && (r.kind==='chapter' || r.kind==='trunk')){
      const lb = rpPathLabel(r);
      if(lb && r.kind==='chapter') return { key:'c.'+r.openingId+'.'+r.chapterId+'|'+color, label:lb, rep:'c.'+r.openingId+'.'+r.chapterId };
      if(lb) return { key:'t.'+r.openingId+'|'+color, label:lb+' (before the chapters split)', rep:'t.'+r.openingId };
    }
    const nm = g.opening && g.opening.name ? String(g.opening.name).trim() : '', s = nm ? ghSlug(nm) : '';
    return s ? { key:'n.'+s+'|'+color, label:nm, rep:'' } : null;
  }
  // what the model reads: the games (both sites and noted ones), the scores (OJ_VER), the openings' ends read (EG), which
  // repertoire (its content and the openings turned off) and how far the games are sorted into it, the account
  function ouSig(){
    return [GH_STATE.games.length, ghCcUp() ? ccGames().length : 0, gnSigN(), OJ_VER, EG.size,
      RP ? RP.hash : '', RP_RES.size, ghMe() || ''].join('|');
  }
  // at most one check of the key a task (ghMatch asks for every game of a list): the model is built again only when it changed
  function ouEnsure(){
    if(OU.tick) return;
    OU.tick = true;
    try{ queueMicrotask(()=>{ OU.tick = false; }); }catch(e){ Promise.resolve().then(()=>{ OU.tick = false; }); }
    const s = ouSig();
    if(s===OU.sig) return;
    OU.sig = s;
    try{ ouBuild(); }catch(e){ OU.by = new Map(); OU.G = new Map(); OU.sp = new Map(); OU.n = { ok:0, wait:0, thin:0 }; }
  }
  // per game { k:'ok'|'thin'|'wait', why ('rp': not sorted into your lines yet), grp, n (other scored games in its line), my,
  // usual, below, open, res, src }; nothing for a game the opening's job never grades (a variant, no real result, a computer).
  // Noted games not loaded (summaries) count as ojOf grades them.
  function ouBuild(){
    const u = ghMe() || '', by = new Map(), G = new Map(), n = { ok:0, wait:0, thin:0 };
    rpGames().forEach(g=>{
      if(!ghIsStd(g) || g.initialFen || gaNoRes(g.status) || OJ_SKIP.has(g.status) || ghVsComputer(g)) return;
      const id = String(g.id), color = ghMyColor(g, u)==='white' ? 'white' : 'black';
      if(RP && !rpResult(g)){ by.set(id, { k:'wait', why:'rp' }); n.wait++; return; }       // not sorted into your lines yet
      const r = ojOf(g);
      if(!r) return;
      if(r.k==='wait'){ by.set(id, { k:'wait', why:'oj' }); n.wait++; return; }            // no score where the middlegame starts yet
      const gr = ouGroupOf(g, color);
      if(!gr) return;
      let K = G.get(gr.key);
      if(!K){ K = { key:gr.key, label:gr.label, rep:gr.rep, color, list:[] }; G.set(gr.key, K); }
      K.list.push({ g, id, open:!!r.open, res:r.res, my:r.open ? null : r.my, mt:!r.open && !!r.mt, src:r.src || '' });
    });
    G.forEach(K=>{
      const s = K.list.filter(e=> e.my!=null).map(e=> e.my).sort((a, b)=> a - b);
      K.list.forEach(e=>{
        let o = s;
        if(e.my!=null){ const k = s.indexOf(e.my); o = s.slice(0, k).concat(s.slice(k + 1)); }       // your OTHER games
        const m = o.length, rec = { k:'thin', grp:K.key, n:m, my:e.my, mt:e.mt, open:e.open, res:e.res, src:e.src, usual:null, below:false };
        if(m >= OU_MIN){
          rec.k = 'ok';
          rec.usual = ouMid(o);
          rec.below = e.open ? e.res==='loss' : ouWin(rec.usual) - ouWin(e.my) >= OU_DROP - 1e-9;
        }
        by.set(e.id, rec);
        n[rec.k]++;
      });
    });
    OU.by = by; OU.G = G; OU.sp = new Map(); OU.n = n;
  }
  function ouOf(g){ ouEnsure(); return g ? OU.by.get(String(g.id)) || null : null; }
  // the Games filter's "Below your usual"
  function ouBelow(g){ const r = ouOf(g); return !!(r && r.k==='ok' && r.below); }
  // where a game below your usual left your better games (kept until the model changes):
  // { at (plies before the move), who 'you'|'opp', mv, alt:[{ mv, nb, usual }], prep 'in'|'out'|'past'|'' }; { at:null, src }
  // when it reached one of their checkpoint positions itself (the scores differ: their sources); { at:null, end:true } for a
  // game lost before a middlegame from a position they reached too; null when there's nothing to say
  function ouSplit(g){
    const id = String(g.id);
    ouEnsure();
    if(OU.sp.has(id)) return OU.sp.get(id);
    let out = null;
    try{ out = ouSplitOf(g); }catch(e){ out = null; }
    OU.sp.set(id, out);
    return out;
  }
  // a game's positions from the start to its checkpoint (where the middlegame's score is read; a game over before one: its end),
  // kept for the session: the same moves and checkpoint are never replayed twice
  function ouKeys(e){
    if(e.keys) return e.keys;
    const g = e.g, id = String(g.id), t = e.toks || (e.toks = gaToks(g)), x = EG.get(id), cap = Math.min(t.length, x && x.qa > 0 ? x.qa : t.length);
    const ck = String(g.moves || '').length+'|'+cap+'|'+(x && x.h ? x.h : ''), c = OU_KEYS.get(id);
    if(c && c.ck===ck) return (e.keys = c.keys);
    let st = pzStartPosition();
    const k = [rpKey(st)];
    for(let i = 0; i < cap; i++){ const mv = rpSanToMove(st, t[i]); if(!mv) break; st = pzApplyMoveRaw(st, mv); k.push(rpKey(st)); }
    if(OU_KEYS.size > 6000) OU_KEYS.clear();
    OU_KEYS.set(id, { ck, keys:k });
    return (e.keys = k);
  }
  // by position, not move order (a game that reached your usual position another way is the same game there): the last
  // position of this game that one of your better games also reached before its own checkpoint, the move it played there and
  // theirs
  function ouSplitOf(g){
    const id = String(g.id), rec = OU.by.get(id), K = rec && OU.G.get(rec.grp);
    if(!rec || rec.k!=='ok' || !rec.below || !K) return null;
    const self = K.list.find(e=> e.id===id);
    if(!self) return null;
    // a game below its usual is under it (or has no score): its better games are every game at the usual or above, the same
    // set for every such game of the line, kept with its positions for this model
    const C = K.bs || (K.bs = new Map());
    let B = C.get(rec.usual);
    if(!B){
      const bt = K.list.filter(e=> e.my!=null && e.my >= rec.usual), sn = new Set();
      bt.forEach(e=> ouKeys(e).forEach(k=> sn.add(k)));
      B = { better:bt.filter(e=> e.id!==id), all:bt, seen:sn };
      C.set(rec.usual, B);
    }
    const better = B.all.filter(e=> e.id!==id), seen = B.seen;
    if(!better.length) return null;
    const toks = self.toks || (self.toks = gaToks(g)), mine = ouKeys(self);
    let at = -1;
    for(let i = mine.length - 1; i >= 0; i--) if(seen.has(mine[i])){ at = i; break; }
    if(at < 0) return null;
    const key = mine[at];
    if(at===mine.length - 1){
      if(self.open) return { at:null, end:true };                                     // lost from a position they reached too
      // this game's own checkpoint is a position they reached: its score was read there, so no later move explains it
      const same = better.filter(e=>{ const k = ouKeys(e); return k[k.length - 1]===key; });
      return { at:null, src:same.some(e=> e.src!==self.src) };
    }
    // the moves your better games played from that position (the first time each reached it)
    const M = new Map();
    better.forEach(e=>{
      const k = ouKeys(e), t = e.toks || (e.toks = gaToks(e.g)), j = k.indexOf(key);
      if(j < 0 || j >= t.length || t[j]===toks[at]) return;
      let m = M.get(t[j]);
      if(!m){ m = { mv:t[j], nb:0, s:[] }; M.set(t[j], m); }
      m.nb++;
      m.s.push(e.my);
    });
    const alt = Array.from(M.values()).sort((a, b)=> b.nb - a.nb || (a.mv < b.mv ? -1 : 1)).slice(0, 2)
      .map(m=> ({ mv:m.mv, nb:m.nb, usual:ouMid(m.s.slice().sort((p, q)=> p - q)) }));
    const color = K.color, mover = at % 2 ? 'black' : 'white';
    // your Repertoire Lab lines at that position (only for a line of your repertoire, a color you have lines for): the move is
    // in them, isn't, or the game was past your prep there (no line at that position, after the deepest point it reached in them)
    let prep = '';
    const S = RP && RP.side[color];
    if(S && S.has && /^[ct]\./.test(K.key)){
      const nz = (x)=> String(x).replace(/[+#!?]+$/, ''), bk = rpBookAt(color, key).map(nz), rr = rpResult(g);
      prep = bk.length ? (bk.indexOf(nz(toks[at])) >= 0 ? 'in' : 'out') : rr && (rr.kind==='chapter' || rr.kind==='trunk') && at >= rr.prepPly ? 'past' : '';
    }
    return { at, who: mover===color ? 'you' : 'opp', mv:toks[at], alt, prep };
  }
  // a score from your side in engine pawns ("+2.40"); a mate in words (mt: the score was a mate; unknown, a usual: exactly +-1000,
  // the value hrMoverScore gives a mate; 10+ pawns that aren't a mate stay numbers)
  function ouPawns(cp, mt){ const m = mt==null ? Math.abs(cp)===1000 : !!mt; return m ? (cp > 0 ? 'a mate for you' : 'a mate against you') : gaSign(cp / 100, 2); }
  // ---- the store: one record a game, { id, h, v, a:{ p, s, src, d }, b } ----
  function ojIdb(){
    return OJ_IDBP || (OJ_IDBP = new Promise((res)=>{
      try{
        const q = indexedDB.open(OJ_DBN, 1);
        q.onupgradeneeded = ()=>{ try{ q.result.createObjectStore('c', { keyPath:'id' }); }catch(e){} };
        q.onsuccess = ()=> res(q.result); q.onerror = ()=> res(null); q.onblocked = ()=> res(null);
      }catch(e){ res(null); }
    }));
  }
  function ojLoad(){
    if(OJ_LOADED || OJ_LOADING) return;
    OJ_LOADING = true;
    ojIdb().then(db=> new Promise(res=>{
      if(!db) return res();
      try{ const q = db.transaction('c').objectStore('c').getAll(); q.onsuccess = ()=>{ (q.result || []).forEach(r=>{ if(r && r.id) OJ_DB.set(String(r.id), r); }); res(); }; q.onerror = ()=> res(); }catch(e){ res(); }
    })).then(()=>{ OJ_LOADED = true; OJ_VER++; ojStatus(); if(currentView==='history' && OJ_DB.size && (ghoOn() || GH_FILTERS.oj || ghbOn() || gaOn())) ghRender(); if(currentView==='play-history' && typeof HV_STATE!=='undefined' && HV_STATE) hpRender(HV_STATE); });
  }
  function ojPut(rec){ ojIdb().then(db=>{ if(!db) return; try{ db.transaction('c', 'readwrite').objectStore('c').put(rec); }catch(e){} }); }
  function ojKeep(g, x, which, score, src, d){
    const id = String(g.id);
    let rec = OJ_DB.get(id);
    if(!rec || rec.h!==x.h || rec.v!==OJ_V) rec = { id, h:x.h, v:OJ_V };
    rec[which] = { p: which==='a' ? x.qa : x.qb, s:hrEncScore(score), src, d:d || 0 };
    OJ_DB.set(id, rec);
    ojPut(rec);
  }
  // ---- the background checks ----
  var OJ_DOG = 60000;                                  // a search's watchdog (ms): stopped, no answer
  // the gate (spec 9.2), shared by the two kinds of job: the Opening checks ('oj': the Openings tab, Boards, the Job done
  // filter) and Puzzles ('z': its tab, its switch, games left to look at); `kind` asks about one of them
  function ojWanted(kind){
    if(OJ_NOENG || !egReady() || currentView!=='history' || document.hidden) return false;
    const oj = ()=> OJ_ON && OJ_LOADED && (ghoOn() || (GH_UI.view==='games' && (ghbOn() || (!!GH_FILTERS.oj && !GH_FILTERS.ga))) || ((ctOn() || ttOn()) && !!GH_FILTERS.oj && !GH_FILTERS.ga));      // a list from Analytics never starts them
    const z = ()=> GZ_ON && GZ_LOADED && gzOn() && gzHasWork();
    return kind==='oj' ? oj() : kind==='z' ? z() : oj() || z();
  }
  // what's left to score: each game's checkpoint, then (games that did their job and were lost) the endgame's; newest first
  // (so the numbers on screen are fair while the checks run). A score from a review or Lichess is kept too, so it outlasts
  // the review (reviews give way to notes).
  function ojTodo(){
    const out = [], keep = [];
    rpGames().forEach(g=>{
      const x = EG.get(String(g.id));
      if(!x || !x.all || x.qa < 0 || OJ_FAIL.has(String(g.id))) return;
      const r = ojOf(g);
      if(!r) return;
      if(r.k==='wait') out.push({ g, x, which:'a', fen:x.fa, loss:r.res==='loss' });
      else {
        const rec = OJ_DB.get(String(g.id));
        if(r.src!=='sf' && !(rec && rec.h===x.h && rec.v===OJ_V && rec.a)) keep.push({ g, x, which:'a' });
        if(r.lost && !r.slip && x.qb >= 0) out.push({ g, x, which:'b', fen:x.fb, loss:true });
      }
    });
    keep.forEach(t=>{ const A = ojEvalAt(t.g, t.x, t.x.qa); if(A && A.src!=='sf') ojKeep(t.g, t.x, 'a', A.s, A.src, 0); });
    return out.sort((a, b)=> (Number(b.g.createdAt) || 0) - (Number(a.g.createdAt) || 0) || (a.which < b.which ? -1 : 1));
  }
  function ojEnsure(){
    ojLoad(); kmLoad();
    const z = gzOn();
    if(z){ GZ_TR = false; gzLoad(); }
    // on the Puzzles tab the idle test is skipped (ojIdleSig has no Puzzles term: an Opening checks job that ended empty
    // would keep the search from ever starting); there gzHasWork, in the gate, decides, in the timer's own task (it can
    // be a pass over every game), never inside this redraw
    if(OJ_JOB || (z ? !(GZ_ON && GZ_LOADED && !OJ_NOENG) : (!ojWanted() || OJ_IDLE===ojIdleSig()))) return;
    clearTimeout(ojEnsure.t);
    ojEnsure.t = setTimeout(()=>{ if(!OJ_JOB && ojWanted()) ojRun(); }, 1500);          // after the lists have drawn
  }
  async function ojRun(){
    // the job's kind, fixed at its start (spec 9.3): Puzzles on its tab ('z', its work from gzNext), else the Opening checks
    // and key moments ('oj'). One loop and one worker: two loops would cancel each other's searches (_thinkSeq)
    const kind = gzOn() ? 'z' : 'oj';
    const job = OJ_JOB = { kind, wake:null, todo:kind==='oj' ? ojTodo() : [], i:0, done:0, games:0, found:0, at:null, revs:kind==='z' ? ojRevs() : null };
    ojStatus(); gzStatus(); gzWakeSync();
    // one position to Stockfish: its info, false (it couldn't start, or the engine failed), null (no answer). With `mo`
    // (Puzzles: { k }), hve.multi's answer ({ lines, nodes, ms }; null when stopped) or 'dog' (the watchdog fired)
    const ask = async (fen, nodes, mo)=>{
      hveBoot();
      let off = null, dog = 0;
      const info = await new Promise(resolve=>{
        job.wake = resolve;
        off = hve.onState((st)=>{ if(st==='failed' || st==='off') resolve(st==='failed' ? false : null); });
        const arm = ()=>{ dog = setTimeout(()=>{ if(hve.kind==='ck' || hve.kind==='mk') hve.stop(); resolve(mo ? 'dog' : null); }, OJ_DOG); };
        if(mo){
          // the watchdog counts from the engine being ready (the first visit downloads the 40 MB network); multi settles on
          // every ending, and starts nothing once this call is over (live)
          Promise.resolve(hve.ready).then(()=>{ if(job.wake===resolve) arm(); }, ()=>{});
          hve.multi(fen, { k:mo.k, mv:mo.mv || '', nodes, fresh:true, live:()=> OJ_JOB===job && job.wake===resolve }).then(resolve, ()=> resolve(null));
        } else {
          arm();
          hve.check(fen, nodes, (f, best, ci)=> resolve(ci || null)).then(ok=>{ if(!ok) resolve(false); });
        }
      });
      job.wake = null; clearTimeout(dog); if(off) off();
      return info;
    };
    while(OJ_JOB===job && ojWanted(kind)){
      if(kind==='z'){
        // Puzzles: one step of the current game (a slice of its replay, or one engine call), the gate checked between steps
        let t;
        try{ t = gzNext(job); }
        catch(e){ if(!GZ.cur){ job.empty = true; job.err = true; break; } gzFail(GZ.cur); t = 'cpu'; }      // that game left for this visit
        if(!t){ job.empty = true; break; }
        if(t==='cpu'){ await new Promise(r=> setTimeout(r, 0)); continue; }
        const a = await ask(t.fen, t.nodes, t);
        if(OJ_JOB!==job) return;
        if((a===false || a==null) && hve.state==='failed'){ if(hve.failWhy!=='slow') OJ_NOENG = true; break; }       // Stockfish can't run here: the rules' mates only
        const by = job.gk ? [gkFail, job.gk] : job.di ? [diFail, job.di] : job.se ? [seFail, job.se] : [gzFail, GZ.cur];      // whose search this was: what goes wrong below sets that kind's game aside, never another kind's (2026-12-25)
        try{ gzTake(job, a===false ? null : a); }catch(e){ if(by[1]) by[0](by[1]); }
        // a task of its own for what comes next (the gate, the next game's pick and first replay slice): the answer's own task
        // (the engine's message, the generator's step, a finished game's store) stays short too (spec 17: a slice <= 12 ms)
        await new Promise(r=> setTimeout(r, !a || a==='dog' ? (a==='dog' ? 500 : 250) : 0));
        continue;
      }
      // Same mistake again (agn*): one search of its own between two of the others', so neither list waits for the other
      if(!job.ag){
        const t = agnNext();
        if(t){
          job.ag = true;
          const a = await ask(t.fen, t.nodes, t);
          if(OJ_JOB!==job) return;
          if((a===false || a==null) && hve.state==='failed'){ if(hve.failWhy!=='slow') OJ_NOENG = true; break; }
          agnTake(t, a===false ? null : a);
          if(!a || a==='dog') await new Promise(r=> setTimeout(r, 250));
          continue;
        }
      }
      job.ag = false;
      // the list done: what's left now (an endgame to score for a game that just turned out to be "did its job, then
      // lost"); with every checkpoint scored, the key moments, a position at a time (kmNext)
      if(job.i >= job.todo.length){
        job.todo = ojTodo(); job.i = 0;
        if(!job.todo.length){ const k = kmNext(); if(k) job.todo = [k]; else if(agnNext()) continue; else { job.empty = true; break; } }
      }
      const t = job.todo[job.i++], id = String(t.g.id);
      let info = null;
      if(t.which==='k'){
        let sc = null;
        try{ sc = kmTerminal(t.st); }catch(e){ sc = null; }
        if(!sc){
          info = await ask(t.fen, KM_NODES);
          if(OJ_JOB!==job) return;
          if(info===false){
            if(hve.state==='failed'){ if(hve.failWhy!=='slow') OJ_NOENG = true; break; }
            job.i--; await new Promise(r=> setTimeout(r, 500)); continue;
          }
          sc = info && info.score && hvFen4(info.fen)===hvFen4(t.fen) ? info.score : null;
        }
        if(!sc) KM_FAIL.add(id);                                  // no score for it: left for another visit
        else if(kmKeep(t, sc)){ job.done++; ojSoonDraw(); }       // a game's key moment found (or not there)
        ojStatus();
        continue;
      }
      const r = ojOf(t.g);
      if(!r || (t.which==='a' && r.k!=='wait') || (t.which==='b' && (!r.lost || r.slip))) continue;      // scored meanwhile
      info = await ask(t.fen, OJ_NODES);
      if(OJ_JOB!==job) return;
      if(info===false){
        if(hve.state==='failed'){ if(hve.failWhy!=='slow') OJ_NOENG = true; break; }       // Stockfish can't run here (the hosted Artifact): not tried again this visit
        job.i--; await new Promise(r=> setTimeout(r, 500)); continue;
      }
      if(info && info.score && hvFen4(info.fen)===hvFen4(t.fen)){
        ojKeep(t.g, t.x, t.which, info.score, 'sf', info.depth);
        job.done++;
      } else OJ_FAIL.add(id);                                     // no score for it: left for another visit
      OJ_VER++;
      ojStatus();
      ojSoonDraw();
    }
    if(OJ_JOB===job){
      OJ_JOB = null;
      if(kind==='oj'){ OJ_IDLE = job.empty ? ojIdleSig() : ''; ojStatus(); agnDraw(); if(job.done || OJ_NOENG) ojSoonDraw(true); }      // Stockfish can't run: once, so the lines say why
      else { ojStatus(); gzStatus(); gzWakeSync(); gzCountLine(); if(job.games || OJ_NOENG) gzSoon(true); }                // OJ_IDLE: only an Opening checks job sets it
      if(currentView==='history' && !job.err) setTimeout(ojEnsure, 0);     // the tab may have changed meanwhile: its own job, if it has work
    }
  }
  // what an empty to-do list depended on: while it's the same, there's nothing to check (no job, no redraw)
  function ojIdleSig(){ return OJ_VER+'|'+EG.size+'|'+OJ_FAIL.size+'|'+OJ_ON+'|'+OJ_DB.size+'|'+KM_VER+'|'+KM_FAIL.size+'|'+KM_LOADED+'|'+agnIdle(); }
  function ojStop(){
    const j = OJ_JOB;
    OJ_JOB = null;
    if(j && j.wake) j.wake(false);
    if(hve.kind==='ck' || hve.kind==='mk') hve.stop();          // an opening check, or a Puzzles search (hve.multi settles null)
    ojStatus();
    if(j && j.kind==='z'){ gzStatus(); gzWakeSync(); gzCountLine(); }
  }
  // leaving Game History: the checks stop, and the engine goes too unless a review is opening (it uses it)
  function ojLeave(name){
    ojStop();
    OJ_NOENG = false; OJ_IDLE = '';                        // tried again next time
    if(name!=='play-history' && hve.state!=='off') hve.quit();
  }
  document.addEventListener('visibilitychange', ()=>{
    if(currentView!=='history') return;
    if(document.hidden){ if(OJ_JOB) ojStop(); if(hve.state!=='off') hve.quit(); }      // a phone frees its memory; it loads again on return
    else ojEnsure();
  });
  // new scores show at most every 30 s, and once the checks finish; only on the Openings tab (a filtered list keeps
  // still while you read it) and never while you type a search
  function ojSoonDraw(now){
    const on = ()=> ghoOn() || (ghbOn() && GH_UI.bmom==='k');           // Boards at its Key moment shows them as they come
    if(currentView!=='history' || !on()) return;
    const go = ()=>{
      OJ_DRAWT = 0;
      if(currentView!=='history' || !on()) return;
      if(Date.now() - GHO_QAT < 900){ OJ_DRAWT = setTimeout(go, 900); return; }
      OJ_DRAWN = Date.now();
      ghRender();
    };
    const wait = now ? 0 : Math.max(0, 30000 - (Date.now() - OJ_DRAWN));
    if(now){ clearTimeout(OJ_DRAWT); OJ_DRAWT = setTimeout(go, 400); return; }
    if(!OJ_DRAWT) OJ_DRAWT = setTimeout(go, wait);
  }
  // ---- Settings: the switch, and how far the checks have got ----
  function ojCounts(){
    let all = 0, scored = 0;
    rpGames().forEach(g=>{ const r = ojOf(g); if(!r) return; all++; if(r.k!=='wait') scored++; });
    return { all, scored };
  }
  function ojStatus(){
    const el = document.getElementById('oj-status');
    if(!el) return;
    const row = document.getElementById('oj-row');
    row.querySelectorAll('.toggle').forEach(b=>{ const on = (b.dataset.val==='on')===OJ_ON; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if(!document.getElementById('settings-overlay').classList.contains('active')) return;      // worked out when Settings is open
    let t = '';
    if(!egReady() || !OJ_LOADED) t = 'Open Game History\u2019s Openings tab to start.';
    else {
      const c = ojCounts(), n = (v)=> ghoN(v, 'game').replace(/ games?$/, '');
      if(!c.all) t = 'No games to score yet.';
      else if(OJ_NOENG) t = 'Stockfish can\u2019t run here: '+n(c.scored)+' of '+ghoN(c.all, 'game')+' scored, from your reviews and Lichess\u2019s analysis.';
      else if(c.scored >= c.all) t = 'All '+ghoN(c.all, 'game')+' scored.';
      else if(!OJ_ON) t = 'Off: '+n(c.scored)+' of '+ghoN(c.all, 'game')+' scored.';
      else { const ck = !!(OJ_JOB && OJ_JOB.kind==='oj'); t = (ck ? 'Checking: ' : '')+n(c.scored)+' of '+ghoN(c.all, 'game')+' scored'+(ck ? '.' : '. Checks run while the Openings tab is open.'); }      // a Puzzles search leaves this line still
      const k = c.all ? kmCounts() : { all:0 };
      if(k.all) t += ' Key moments: '+n(k.done)+' of '+ghoN(k.all, 'game')+' looked at.';
    }
    if(el.textContent!==t) el.textContent = t;
  }
