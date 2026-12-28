  /* ---- Train it's engine look (stage 2, 2026-12-21; SPEC 9), on a Mac only: while a structure's page is on screen, Stockfish 16
     looks through all your games (both sites, never the site tab or the Filters: trlBase) for the positions of the card where its
     plan was the move. Its own timer (TRL.t, started by trDraw; never hraTick's) runs the count pass (stretches, the board rules
     R1 R2 R6, the pre-filter's numbers known so far) in 8 ms slices whether or not the look is on; once Find my positions turned
     it on (localStorage TR_LOOK_KEY 'on', read on every tick, so Stop in one window stops it in another), game by game, newest
     first: the pre-filter (the quick scores and reviews, gevOf; else its own pair for the game, scored exactly as qkDrive scores
     one: every position, the last first, one hash a game, and never written to the quick-score store), the full check of each
     position it sends (sf16_check.cjs's commands and line reading), rules R3-R11 (o_judge's order), R7, the rows (store g, at
     once) and the records (store p; the R7 row in the same transaction: trPut). One window (navigator.locks TR_LOOK_KEY), one
     worker (the hro* pattern; stockfish/quick-1.js first), one search at a time: it gives way to a game (Lichess asked before it
     starts or goes on and every minute while it looks: hraLive, as hroTick), a low battery or data saver (hraPower), the reviews
     and the engine's other users (trlBlock),
     and they give way to it (R26: hraBusy says 'engine' while trlBusy(); R27: hraNudge holds it; before each search a quick
     score's or an Add best moves search is held: qkNudge, hroNudge). TRL_OK = false turns it off. The page's words: trlState and
     trlLine (8.3); Find my positions and Stop: trlFind and trlStop ---- */
  var TRL_OK = true, TR_LOOK_KEY = 'wavyChessPrepTrainLook';
  var TR_NODES = { top:400000, mine:150000, pass:150000, pre:12000 };
  var TR_RULE = { pre:40, ply:14, open:200, quiet:2, cost:50, within:25, close:50, n5:50, threat:150, lose:2, perGame:2, gap:6 };
  var TRL_EST = { full:5855, pre:97, rate:79 / 143 };          // ms, measured on the user's games with quick-1.js (t_real, 2026-12-22): until this device has 3 of its own; rate: the share of moves the pre-filter sends (79 of 143 there) until this device has pre-filtered 20
  var TRL_TICK = 1000, TRL_TICK_HID = 5000;      // the look's own timer
  // t: the timer; card: the structure it looks in (trDraw's); why: what holds it ('' nothing) and clear: since when nothing has
  // (HRA_CLEAR of that before it starts or goes on); cur: the job ({ kind:'pre' }: a game's own pair; { kind:'full' }: a position's
  // three searches) and held: it waits; eng: its one worker; dead ('' or 'boot'), deadAt, deadN: starts that failed; unlead: lets
  // the lock go; leading: the lock is asked for; other: another window has it; asking: hraBusy is asked (trlBusy says no then);
  // starting: a game's moves are read for its own pair; writing: a row is being written; C: the count pass's games (id -> { mv,
  // card, L:[{ p, role, m, u }] }: the plies that pass the board rules, u your move); cq: its place ({ key, card, i }); ct: its
  // slice timer; G: the candidate games ({ key, list }); skip: games set aside for this visit (moves that don't replay, an engine
  // that never answers); jd: what this visit judged (gid|ply -> the rules, one by one); qt: the quit timer once the page is left;
  // counted: the count pass has read every game (trlCounted); ver, ls: the look's news for the page (the state line: each function in
  // ls is called when it may have changed); peek: another window holds the lock now (navigator.locks.query, before this one asks;
  // peeking: asked); unleadAt: when this window let it go; bc: listening to TR_BC for the rows another window wrote ({ g:1 });
  // plain: quick-1.js didn't start, Stockfish's own file (hvSfUrl) for the rest of the visit; pow: what holds it of the battery and
  // data saver ('battery', 'saver'; hraPower asked at most every 15 s: powAt, powing); cc: the card whose count pass has been
  // complete once (trlState says 'reading' only before that); by: C, cq and cc of the other structures' pages opened this visit
  // (trlStart puts them back)
  var TRL = { t:0, card:'', why:'', clear:0, held:true, cur:null, eng:null, idle:0, dead:'', deadAt:0, deadN:0, unlead:null, leading:false, other:false,
    asking:false, starting:false, writing:false, C:new Map(), cq:null, ct:0, G:null, counted:false, skip:new Set(), jd:new Map(), qt:0, ver:0, ls:[],
    peek:false, peeking:false, unleadAt:0, bc:false, plain:false, pow:'', powAt:0, powing:false, cc:'', by:new Map() };
  // there is an account to look in: a Lichess token, or a chess.com username (the Puzzles tab's own test, gzEmpty)
  function trAcct(){ return !!getLichessToken() || (ghCcUp() && !!ccUser()); }
  function trlAble(){ return TRL_OK && !trRl() && hraClass()==='mac' && !!TRL.card && trOn(TRL.card) && trAcct() && !TR.mem; }
  // the switch: on after Find my positions, off after Stop (any window); read on every tick
  function trlIsOn(){ try{ return localStorage.getItem(TR_LOOK_KEY)==='on'; }catch(e){ return false; } }
  function trlFind(){ try{ localStorage.setItem(TR_LOOK_KEY, 'on'); }catch(e){} trlSoonTick(); }
  function trlStop(){ try{ localStorage.removeItem(TR_LOOK_KEY); }catch(e){} trlSoonTick(); }
  function trlSoonTick(){ if(TRL.t){ clearTimeout(TRL.t); TRL.t = setTimeout(trlTick, 0); } }
  // the card's page is on screen (searches also need !document.hidden: hraBusy's 'hidden')
  function trlOnPage(){ return currentView==='history' && GH_UI.view==='positions' && ghpSub()==='structures' && !!TRL.card && GH_UI.pcard===TRL.card; }
  // from trDraw (a Mac's page): the look's timer, when it isn't running
  function trlStart(id){
    if(!TRL_OK || trRl() || hraClass()!=='mac' || !id) return;
    if(TRL.card!==id){          // another structure: the count of your moves is kept for each (a page opened again has its numbers at once), the games set aside are tried again
      if(TRL.card) TRL.by.set(TRL.card, { C:TRL.C, cq:TRL.cq, cc:TRL.cc });
      const b = TRL.by.get(id) || { C:new Map(), cq:null, cc:'' };
      TRL.C = b.C; TRL.cq = b.cq; TRL.cc = b.cc; TRL.skip.clear();
      TRL.card = id;
    }
    clearTimeout(TRL.qt); TRL.qt = 0;
    if(!TRL.bc){ trBcOpen(); if(TR_BC && typeof TR_BC.addEventListener==='function'){ TR_BC.addEventListener('message', trlBcMsg); TRL.bc = true; } }
    if(!TRL.t){ TRL.skip.clear(); TRL.t = setTimeout(trlTick, document.hidden ? TRL_TICK_HID : TRL_TICK); }          // (back on the page: the games set aside are tried again)
  }
  function trlTick(){
    clearTimeout(TRL.t); TRL.t = 0;
    if(!trlOnPage()){ trlLeave(); return; }
    TRL.t = setTimeout(trlTick, document.hidden ? TRL_TICK_HID : TRL_TICK);
    try{ trlStep(Date.now()); }catch(e){}
  }
  // the page is left: the search held (the job kept), the lock let go, the worker quits after HRA_KEEP unless the page is back
  function trlLeave(){
    TRL.why = 'page'; TRL.clear = 0;
    trlHold();
    clearTimeout(TRL.ct); TRL.ct = 0;
    if(!TRL.starting && !TRL.writing && !TRL.leading) trlUnlead();
    clearTimeout(TRL.qt);
    TRL.qt = setTimeout(()=>{ TRL.qt = 0; if(!TRL.t){ trlUnlead(); trlQuit(); } }, HRA_KEEP);
    trlNews();
  }
  function trlStep(now){
    if(TRL.dead && TRL.deadN < 3 && now - TRL.deadAt > HRA_DEAD_MS) TRL.dead = '';          // it didn't start: tried again 10 minutes later (3 starts, then a reload)
    if(trlAble() && trlIsOn()) trlPow(now);          // the battery and data saver, asked at most every 15 s while it is on
    const why = trlBlock();
    TRL.why = why;
    if(why){ TRL.clear = 0; trlHold(); } else if(!TRL.clear) TRL.clear = now;
    if(!why && trlHolds() && (TRL.cur || trlPick()) && hraLiveDue(HRO_LIVE / 2)) hraLive();          // while it looks: Lichess asked every minute (a game started on lichess.org or the Lichess app holds it within a minute), as hroTick
    if(why==='off' || why==='stopped' || why==='dead'){ if(!TRL.leading && !TRL.writing) trlUnlead(); TRL.other = false; }
    else if(why==='hidden' && !TRL.leading && !TRL.writing && !TRL.starting) trlUnlead();          // in the background: another window may go on
    if(why!=='off' && !trlCounted()) trlCount();          // the count pass, whether or not the look is on
    if(trlHolds() || why==='off' || !trlIsOn()) TRL.peek = false; else if(!TRL.leading && now - TRL.unleadAt >= TRL_TICK) trlPeek();          // (not while its own lock may still be letting go)
    if(!why && now - TRL.clear >= HRA_CLEAR && trlReady() && trlPowed(now)){
      if(TRL.cur){ if(TRL.held){ if(HRA.live || hraLiveDue(HRO_LIVE)) hraLive(); else trlLeadThen(()=>{ if(!TRL.cur || !TRL.held || trlYield()) return; TRL.held = false; TRL.idle = Date.now(); trlDrive(); }); } }          // (Lichess first, as hroTick: a game started elsewhere? it goes on with a later tick)
      else if(TRL.starting || TRL.writing || TRL.leading || trlPick()){ if(HRA.live || hraLiveDue(HRO_LIVE)) hraLive(); else trlLeadThen(trlWork); }
      else TRL.other = false;          // nothing left here
    }
    if(TRL.eng && (!TRL.cur || TRL.held) && now - TRL.idle > (why==='off' || why==='stopped' || why==='dead' ? 0 : HRA_KEEP)) trlQuit();
    if(TRL.unlead && !TRL.cur && !TRL.starting && !TRL.writing && !TRL.leading && (why || !trlPick())) trlUnlead();          // nothing to do here: another window may
    trlNews();
  }
  // what holds it (SPEC 9.1): '' none; 'off' (not here), 'stopped' (not on), 'dead'; hraBusy's (its own search left out: asking);
  // 'battery', 'saver' (hraPower: trlPow); 'reviews' (the automatic reviews have games to review, here or in another window); 'game'. No input hold: the page is meant
  // to be used while it looks
  function trlBlock(){
    if(!trlAble()) return 'off';
    if(!trlIsOn()) return 'stopped';
    if(TRL.dead) return 'dead';
    TRL.asking = true;
    let b = '';
    try{ b = hraBusy(); }catch(e){ b = ''; }
    TRL.asking = false;
    if(b) return b;
    if(TRL.pow) return TRL.pow;          // the battery under 20% and not charging, or data saver (trlPow): it waits, as the reviews do
    if((HRA_OK && hraOn() && qkReviewDue()) || (typeof HRO==='object' && !!HRO && !!HRO.other)) return 'reviews';
    if(hraPlaying()) return 'game';
    return '';
  }
  // the battery and data saver (hraPower, the reviews' own test), asked at most every 15 s while the look is on: TRL.pow '' (fine),
  // 'battery' (under 20% and not charging) or 'saver' (data saver: the engine's download waits). A start or a resume waits for the
  // first answer (5 s at most: trlPowed)
  function trlPow(now){
    if(now - TRL.powAt < 15000 || typeof hraPower!=='function') return;
    TRL.powing = true; TRL.powAt = now;
    hraPower().then((ok)=>{ TRL.powing = false; trlPowIs(ok ? '' : HRA.bat ? 'battery' : 'saver'); }, ()=>{ TRL.powing = false; trlPowIs(''); });
  }
  function trlPowIs(w){ if(w!==TRL.pow){ TRL.pow = w; trlNews(); } }
  function trlPowed(now){ return !!TRL.powAt && (!TRL.powing || now - TRL.powAt > 5000); }
  // a search of the look is under way (R26: hraBusy says 'engine'; not while trlBlock asks it)
  function trlBusy(){ return !!TRL.cur && !TRL.held && !TRL.asking; }
  // something else of the engine's starts now (R27, hraNudge): the search stops, the job is kept
  function trlNudge(){
    TRL.clear = 0;
    if(TRL.cur && !TRL.held){ TRL.why = 'engine'; trlHold(); }
  }
  function trlHold(){
    if(TRL.held) return;
    TRL.held = true; TRL.idle = Date.now();
    const E = TRL.eng, J = TRL.cur;
    if(E) clearTimeout(E.dog);
    if(E && E.searching) trlHalt(E);
    if(J) trlReset(J);
  }
  // a stopped search is done again from its start: a position's search from its ucinewgame, a pair from the game's last position
  function trlReset(J){
    if(J.kind==='pre'){ J.i = J.n; J.S.fill(null); J.loops = 0; J.ms = 0; J.np = 0; J.slept = false; }
    else J.ready = false;
    if(TRL.eng && TRL.eng.job===J) TRL.eng.job = null;
  }
  // everything it needs read first: its records and rows (trLoad), all games (both sites), the count pass, the quick scores
  function trlReady(){ return TR.ld===2 && !trlLoading() && trlCounted() && gevReady(); }
  function trlLoading(){ return !!GH_STATE.loading || ghFilling() || psCcMore(); }
  // ---- one window at a time (navigator.locks, as hroLead) ----
  function trlLocks(){ const L = navigator.locks; return !!L && typeof L.request==='function'; }
  function trlLead(){
    if(!trlLocks() || TRL.unlead) return Promise.resolve(true);
    return new Promise(res=>{ navigator.locks.request(TR_LOOK_KEY, { ifAvailable:true }, (k)=>{ if(!k){ res(false); return; } res(true); return new Promise(done=>{ TRL.unlead = done; }); }).catch(()=> res(false)); });
  }
  function trlUnlead(){ const f = TRL.unlead; TRL.unlead = null; if(f){ TRL.unleadAt = Date.now(); f(); } }
  function trlHolds(){ return !trlLocks() || !!TRL.unlead; }
  // another window holds the lock now: the line says so at once (not only once this window has asked for it)
  function trlPeek(){
    const L = navigator.locks;
    if(TRL.peeking || !L || typeof L.query!=='function') return;
    TRL.peeking = true;
    L.query().then((s)=>{
      TRL.peeking = false;
      const o = !trlHolds() && !TRL.leading && !!s && Array.isArray(s.held) && s.held.some(x=> !!x && x.name===TR_LOOK_KEY);
      if(o!==TRL.peek){ TRL.peek = o; trlNews(); }
    }, ()=>{ TRL.peeking = false; });
  }
  // TR_BC { g:1 }: the window that looks wrote rows and its measures (stores g, m); a window that doesn't hold the lock reads them
  // again, so its counts and minutes are the stored ones
  function trlBcMsg(e){
    const d = e && e.data;
    if(!d || d.g!==1 || trlHolds() || TRL.leading) return;
    trlRows().then(()=>{ if(!trlHolds()) trlNews(); });
  }
  // f once this window has the lock; newly had: the rows (and records) another window wrote are read first, and a job of this
  // window's that one finished meanwhile is dropped (a finished position is never searched again)
  function trlLeadThen(f){
    if(trlHolds()){ TRL.other = false; f(); return; }
    if(TRL.leading) return;
    TRL.leading = true;
    trlLead().then(ok=>{
      if(!ok){ TRL.leading = false; TRL.other = true; trlNews(); return; }
      TRL.other = false;
      return Promise.all([trlRows(), trLoad(true)]).then(()=>{
        TRL.leading = false;
        if(TRL.cur && !trlValid(TRL.cur)){ trlQuit(); TRL.cur = null; }
        if(!TRL.t || !trlOnPage()){ trlUnlead(); return; }
        if(trlBlock()){ if(!TRL.cur) trlUnlead(); return; }
        f();
      });
    }).catch(()=>{ TRL.leading = false; });
  }
  // stores g and m as they are (the rows and measures another window wrote)
  function trlRows(){
    return trIdb().then((db)=> new Promise((res)=>{
      if(!db) return res(false);
      try{
        const tx = db.transaction(['g', 'm']), qg = tx.objectStore('g').getAll(), qm = tx.objectStore('m').getAll();
        qg.onsuccess = ()=>{ (qg.result || []).forEach(r=>{ if(r && typeof r.id==='string') TR.g.set(r.id, r); }); };
        qm.onsuccess = ()=>{ (qm.result || []).forEach(r=>{ if(r && typeof r.k==='string') TR.m.set(r.k, r); }); };
        tx.oncomplete = ()=> res(true);
        tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} res(false); };
        tx.onabort = ()=> res(false);
      }catch(e){ res(false); }
    })).catch(()=> false);
  }
  // ---- the games (9.2) ----
  // all your games against people, standard from the start, with a result, both sites: never ghBaseList (the site tab, and the
  // Filters' note-only games) nor ghCcBase
  function trlBase(){
    const ok = (g)=> gaInBase(g) && !ghVsComputer(g);
    return ghMergeSites(GH_STATE.games.filter(ok), ghCcUp() ? ccGames().filter(ok) : []);
  }
  // the games it reads: trlBase newest first (createdAt), bullet and ultraBullet left out; kept while the lists don't change
  function trlGames(){
    const key = [GH_STATE.games.length, GH_STATE.gen, ghCcUp() ? ccGames().length : -1, ghCcUp() ? CC.runGen : 0].join('|');
    if(TRL.G && TRL.G.key===key) return TRL.G;
    const at = (g)=> Number(g.createdAt) || 0;
    const list = trlBase().filter(g=> g.speed!=='bullet' && g.speed!=='ultraBullet').map((g, i)=> [g, i]).sort((a, b)=> (at(b[0]) - at(a[0])) || (a[1] - b[1])).map(x=> x[0]);
    return TRL.G = { key, list };
  }
  function trlCounted(){ const G = trlGames(), q = TRL.cq; return TRL.counted = !!q && q.key===G.key && q.card===TRL.card && q.i >= G.list.length; }
  // the count pass (steps 0-1): each game's plies of the card that pass the board rules, in 8 ms slices (psTick's way)
  function trlCount(){
    clearTimeout(TRL.ct); TRL.ct = 0;
    if(!TRL.t || !trlOnPage() || !trlAble() || trlLoading()) return;
    const G = trlGames(), card = TRL.card, t0 = performance.now();
    if(!TRL.cq || TRL.cq.key!==G.key || TRL.cq.card!==card) TRL.cq = { key:G.key, card, i:0 };
    const q = TRL.cq;
    while(q.i < G.list.length && performance.now() - t0 < 8){
      const g = G.list[q.i++], id = String(g.id), c = TRL.C.get(id);
      if(c && c.mv===g.moves && c.card===card) continue;
      let L = [];
      try{ L = trlPlies(g, card); }catch(e){ L = []; }
      TRL.C.set(id, { mv:g.moves, card, L });
    }
    if(q.i < G.list.length){ TRL.ct = setTimeout(trlCount, 10); return; }
    if(PS_NEW && !PS_KEEPT) PS_KEEPT = setTimeout(psKeep, 1500);          // (the stretches it read are kept, as psTick keeps them)
    trlNews();
  }
  // a game's plies that pass the board rules (9.2 steps 0-1): your move to play, the card's structure on the board as the stretch
  // has it (bridge plies out), ply 14 on, before the endgame, not in check, 3 legal moves or more, nothing hangs on either side
  function trlPlies(g, card){
    let S = psGet(g);
    if(!S){ try{ S = psOf(g); }catch(e){ S = null; } }
    const st = (S || []).filter(s=> !!s && s.id===card);
    if(!st.length) return [];
    const toks = gaToks(g), plies = Math.min(toks.length, 400), me = ghMyColor(g, ghMe())==='white' ? 0 : 1, eg = egOf(g).s;
    let z = -1;
    st.forEach(s=>{ z = Math.max(z, Math.min(s.z, plies - 1)); });
    const B = [], M = [], sym = !!(psCard(card) || {}).sym;
    let b = wdbStart();
    for(let i = 0; i <= z && b; i++){ B.push(b); const mv = wdParseSan(b, toks[i]); M.push(mv); b = mv ? wdPush(b, mv) : null; }
    const out = [], had = new Set();
    st.forEach(s=>{
      const role = psnSide({ c:me ? 'black' : 'white' }, s, sym), m = plM(card, s.m);          // (batch 1) as the page: the same structure for both sides (the open center) goes by color, its plans always one way round
      for(let p = s.a; p <= Math.min(s.z, plies - 1); p++){
        const x = B[p], mv = M[p];
        if(!x || !mv || had.has(p) || x.t!==me || p < TR_RULE.ply || !(eg < 0 || p < eg)) continue;
        const k = wdStruct(x);
        if(!k || k.id!==card || k.m!==s.m || wdCheck(x) || wdLegal(x).length < 3 || trBestCap(x) > 0 || trBestCap(wdNull(x)) > 0) continue;
        const mi = TR.P.get(wdpKey(wdFen(x)));
        if(mi && trMasterIt(mi)) continue;          // (a master position's board: never your own record too)
        had.add(p);
        out.push({ p, role, m, u:wdUci(mv) });
      }
    });
    return out.sort((a, b)=> a.p - b.p);
  }
  // what hangs (python's candidates.see): wdSeeSq / wdSeeMove / wdBestCap with a promotion's gain (WD_VAL[pr] - 1) on a capture
  function trSeeSq(b, sq){
    if(!b.q[sq]) return 0;
    let m = null;
    for(const x of wdLegal(b)) if(x.t===sq && (!m || WD_VAL[b.q[x.f] & 7] < WD_VAL[b.q[m.f] & 7])) m = x;
    if(!m) return 0;
    return Math.max(0, WD_VAL[b.q[sq] & 7] + (m.pr ? WD_VAL[m.pr] - 1 : 0) - trSeeSq(wdPush(b, m), sq));
  }
  function trSeeMove(b, m){
    if(!wdCap(b, m)) return 0;
    const v = (wdEp(b, m) ? 1 : WD_VAL[b.q[m.t] & 7]) + (m.pr ? WD_VAL[m.pr] - 1 : 0);
    return v - trSeeSq(wdPush(b, m), m.t);
  }
  function trBestCap(b){ let g = 0; for(const m of wdLegal(b)) if(wdCap(b, m)){ const v = trSeeMove(b, m); if(v > g) g = v; } return g; }
  // the pre-filter's drop at ply p from what is known (a review, Lichess's analysis, the quick scores: gevOf), your side's
  // centipawns before your move less after it; null when either is missing
  function trlKnown(E, p, me){
    if(!E || !E.s || p + 1 > E.n) return null;
    const a = gevCp(E.s[p], me), b = gevCp(E.s[p + 1], me);
    return a==null || b==null ? null : a - b;
  }
  // (batch 1, 2026-12-24) a row's id (store g's key, TR.g's): the game's own id for the isolated d-pawn (the first structure looked in:
  // its rows stay as they are), else the game's id, a | and the structure's (one game can have two of them: a row each)
  function trlKey(id, card){ return card==='isolated-d-pawn' ? String(id) : String(id)+'|'+card; }
  // a game's row for a structure when it is this game's (its moves, this rule version, that card), else null
  function trlRow(g, sg, card){ const r = TR.g.get(trlKey(g.id, card)); return r && r.h===sg.h && r.v===TR_RULE_V && r.card===card && Array.isArray(r.p) ? r : null; }
  // the next thing to do, newest game first: a game without its row gets the pre-filter; a row with a w, that position's full
  // check; a row with none left, R7. null: nothing left (or not counted yet)
  function trlPick(){
    const G = trlGames(), card = TRL.card;
    for(const g of G.list){
      const id = String(g.id), c = TRL.C.get(id);
      if(TRL.skip.has(id) || !c || c.mv!==g.moves || c.card!==card || !c.L.length) continue;
      const sg = hraSigOf(g), row = trlRow(g, sg, card);
      if(row && row.st==='done') continue;
      if(!row) return { t:'pre', g, c, sg };
      const w = row.p.find(y=> y[1]==='w');
      return w ? { t:'full', g, c, sg, row, p:w[0] } : { t:'r7', g, c, sg, row };
    }
    return null;
  }
  // a job still to do (the lock newly had: another window may have done it)
  function trlValid(J){
    const row = trlRow(J.g, hraSigOf(J.g), J.card);          // (the job's own structure: the page may be another's by now)
    if(J.kind==='pre') return !row;
    return !!row && row.st!=='done' && row.p.some(y=> y[0]===J.p && y[1]==='w');
  }
  // before each search: a quick score's or an Add best moves search under way stops first (qkNudge, hroNudge), and the look goes on
  // with the next tick (true: it waits)
  function trlYield(){
    let y = false;
    if(typeof QK==='object' && QK && QK.cur && !QK.held){ qkNudge(); y = true; }
    if(typeof HRO==='object' && HRO && HRO.cur && !HRO.held){ hroNudge('engine'); y = true; }
    return y;
  }
  function trlWork(){
    if(TRL.cur || TRL.starting || TRL.writing || TRL.leading || trlYield()) return;
    const x = trlPick();
    if(!x) return;
    if(x.t==='pre') trlPre(x);
    else if(x.t==='full') trlFull(x);
    else trlSeven(x.g, x.row);
  }
  // after a write: the next thing at once, while nothing holds it
  function trlSoon(){
    if(!TRL.t || !trlOnPage() || TRL.cur || TRL.starting || TRL.writing || TRL.leading) return;
    const why = trlBlock();
    if(why){ TRL.why = why; return; }
    if(trlHolds() && trlReady()) trlWork();
  }
  function trlSkipGame(g){ TRL.skip.add(String(g.id)); }
  // ---- step 2, the pre-filter ----
  function trlPre(x){
    const g = x.g, me = gzMeOf(g, ghMe()), E = gevOf(g), d = x.c.L.map(y=> trlKnown(E, y.p, me));
    if(d.every(v=> v!==null)){ trlPreRow(x, d); return; }
    // its own pair: the game scored as the quick scores score one (qkStart, qkDrive)
    const sg = x.sg;
    TRL.starting = true;
    hraTree(g).catch(()=> null).then((T)=>{
      TRL.starting = false;
      if(!T || T.main.length!==sg.n){ trlSkipGame(g); setTimeout(trlSoon, 0); return; }
      TRL.cur = { kind:'pre', g, x, id:String(g.id), card:x.c.card, me, d, n:sg.n, P:[T.root].concat(T.main), S:new Array(sg.n + 1).fill(null), i:sg.n, loops:0, ms:0, np:0, dogs:0 };
      TRL.held = true; TRL.idle = Date.now();
      if(!TRL.t){ trlUnlead(); return; }
      if(trlOnPage() && !trlBlock() && trlHolds() && !trlYield()){ TRL.held = false; trlDrive(); }
    });
  }
  // the pair done: each ply's drop (what is known first, else the pair's: the quick scores' numbers as they would be stored)
  function trlPreDone(J){
    TRL.cur = null; TRL.idle = Date.now();
    const ms = J.np ? J.ms / J.np : 0;
    if(ms > 5 && ms < 20000 && !J.slept) trlAvg('Pre', ms);
    const own = (i)=> gevCp(gevNum(qkScore(qkChr(J.S[i]).charCodeAt(0))), J.me);
    const d = J.d.map((v, j)=>{ if(v!==null) return v; const p = J.x.c.L[j].p, a = own(p), b = own(p + 1); return a==null || b==null ? null : a - b; });
    trlPreRow(J.x, d);
  }
  // the game's row once its pre-filter is complete: w (sent: a drop of 0.40 or more) or n for each ply; none sent: done at once
  function trlPreRow(x, d){
    const row = { id:trlKey(x.g.id, x.c.card), card:x.c.card, h:x.sg.h, v:TR_RULE_V, st:'part', p:x.c.L.map((y, j)=> [y.p, d[j]!=null && d[j] >= TR_RULE.pre ? 'w' : 'n']), at:Date.now() };
    if(!row.p.some(y=> y[1]==='w')) row.st = 'done';
    trlWrite({ g:[row] });
  }
  // ---- step 3, the full check (sf16_check.cjs: per search ucinewgame, MultiPV k, isready, position fen, go nodes [searchmoves]) ----
  function trlFull(x){
    const y = x.c.L.find(z=> z.p===x.p), toks = gaToks(x.g);
    let b = wdbStart();
    for(let i = 0; y && i < y.p && b; i++){ const mv = wdParseSan(b, toks[i]); b = mv ? wdPush(b, mv) : null; }
    if(!y || !b){ trlSkipGame(x.g); setTimeout(trlSoon, 0); return; }
    const fen = wdFen(b), nb = wdNull(b), np = wdLegal(nb).length;
    const J = { kind:'full', g:x.g, id:String(x.g.id), p:y.p, b, fen, role:y.role, m:y.m, u:y.u, card:x.c.card, step:0, ready:false, R:{}, ms:0, dogs:0,
      q:[{ r:'top', k:5, want:Math.min(5, wdLegal(b).length), fen, n:TR_NODES.top }, { r:'mine', k:1, want:1, fen, n:TR_NODES.mine, sm:y.u }, { r:'pass', k:1, want:1, fen:wdFen(nb), n:TR_NODES.pass, skip:!np }] };
    const it = TR.P.get(wdpKey(fen));
    if(it && !trMasterIt(it)){          // a record is never judged again: this game's ply takes the record's result when it is the record's move again (the same miss), else d (not kept: the board is your record already, of another move); no search
      trlDone(J, Array.isArray(it.my) && String(it.my[0])===y.u ? { code:'p', r:null, res:{ top:it.top, ok:it.ok, ok2:it.ok2, bl:it.bl, my:it.my, pass:it.pass, mt:it.mt, sol:it.sol, pl:it.pl, role:y.role, m:y.m } } : { code:'d', r:null });
      return;
    }
    TRL.cur = J; TRL.held = false; TRL.idle = Date.now();
    trlDrive();
  }
  // a search's info line (sf16_check's parse and collect): a line printed at a lower depth than one seen is ignored, a bound line
  // raises the depth but isn't kept, the last exact line per depth and multipv counts; scores from the side to move, a mate n
  // 10000 - n (n > 0), -10000 - n (n <= 0)
  function trlInfo(S, l){
    const d = /\bdepth (\d+)/.exec(l), mp = /\bmultipv (\d+)/.exec(l), s = /\bscore (cp|mate) (-?\d+)/.exec(l), pv = / pv (.+)$/.exec(l), n = /\bnodes (\d+)/.exec(l);
    if(!d) return;
    const x = { d:+d[1], mp:mp ? +mp[1] : 1, bound:/\b(lower|upper)bound\b/.test(l), cp:s ? (s[1]==='cp' ? +s[2] : (+s[2] > 0 ? 10000 - +s[2] : -10000 - +s[2])) : null, pv:pv ? pv[1].trim().split(/\s+/) : null, nodes:n ? +n[1] : 0 };
    if(x.nodes) S.nodes = x.nodes;
    if(x.d >= S.maxd){
      S.maxd = Math.max(S.maxd, x.d);
      if(!x.bound && x.pv && x.cp!==null && x.mp >= 1 && x.mp <= S.k) (S.by[x.d] = S.by[x.d] || {})[x.mp] = x;
    }
  }
  // the answer: the deepest depth that has all the lines wanted ([] when none has)
  function trlLines(S, want){
    const ds = Object.keys(S.by).map(Number).sort((a, b)=> b - a);
    for(const d of ds){
      const row = S.by[d], got = [];
      for(let i = 1; i <= want; i++) if(row[i]) got.push(row[i]);
      if(got.length===want) return got.map(x=> ({ uci:x.pv[0], cp:x.cp, pv:x.pv.slice(0, 12), depth:d }));
    }
    return [];
  }
  // rev_pool.swing: your material change (P1 N3 B3 R5 Q9) along a line's first 6 plies (7 when the 6th takes), to a move not legal
  function trSwing(b, ucis, me){
    const m0 = wdMat(b, me);
    let x = b;
    for(let i = 0; i < ucis.length; i++){
      const m = wdMv(ucis[i]), mv = m ? wdLegal(x).find(y=> wdSame(y, m)) : null;
      if(!mv) break;
      const cap = wdCap(x, mv);
      x = wdPush(x, mv);
      if(i + 1 >= 6 && !(i + 1===6 && cap)) break;
    }
    return wdMat(x, me) - m0;
  }
  // step 4, rules R3-R11 (o_judge.judge, in its order): { code:'p' | 'x<rule>', r:{ R3..R11 }, res }. Lines missing (a search with
  // no answer at any depth, or a pass position with no legal move): the rule that needs them fails
  function trlJudge(J){
    const T = J.R.top || [], mine = (J.R.mine || [])[0], ps = (J.R.pass || [])[0], b = J.b, me = b.t;
    if(!T.length) return { code:'xR3', r:null };
    if(!mine) return { code:'xR5', r:null };
    if(!ps) return { code:'xR9', r:null };
    const s = T.map(x=> x.cp), best = s[0], m0 = wdLegal(b).find(x=> wdUci(x)===T[0].uci);
    const sw = trSwing(b, T[0].pv, me), chk = !!m0 && wdGives(b, m0), within = T.filter(x=> best - x.cp <= TR_RULE.within);
    const cost = best - mine.cp, threat = ps.cp + best, lose = -trSwing(b, mine.pv, me);
    const plans = within.map(x=> plSig(J.fen, x.uci, J.card, J.role, J.m));
    const r = { R3:Math.abs(sw) < TR_RULE.quiet && !chk, R4:Math.abs(best) <= TR_RULE.open, R5:cost >= TR_RULE.cost && !within.some(x=> x.uci===J.u),          // (R5, review 2026-12-22: your move within 0.25 at the top search is no miss; o_judge reads the cost alone, no oracle case differs)
      R8:within.length < 5 && (s.length < 5 || best - s[4] >= TR_RULE.n5), R9:threat < TR_RULE.threat, R10:lose < TR_RULE.lose, R11:plans.some(x=> x.length > 0) };
    const fail = ['R3', 'R4', 'R5', 'R8', 'R9', 'R10', 'R11'].find(k=> !r[k]), n = { best, cost, threat, sw, lose, chk, within:within.map(x=> x.uci), plans };
    if(fail) return { code:'x'+fail, r, n };
    const i = plans.findIndex(x=> x.length > 0);
    return { code:'p', r, n, res:{ top:T.map(x=> [x.uci, x.cp]), ok:within.map(x=> x.uci), ok2:T.filter(x=> best - x.cp > TR_RULE.within && best - x.cp < TR_RULE.close).map(x=> x.uci),
      bl:T[0].pv.slice(0, 12), my:[J.u, mine.cp], pass:ps.cp, mt:[sw, lose], sol:within[i].uci, pl:plans[i][0], role:J.role, m:J.m } };
  }
  function trlFullDone(J){
    TRL.cur = null; TRL.idle = Date.now();
    if(J.ms > 5 && !J.slept) trlAvg('Full', J.ms);
    const V = trlJudge(J);
    TRL.jd.set(J.id+'|'+J.p, { code:V.code, r:V.r, n:V.n || null, lines:[(J.R.top || []).length, (J.R.mine || []).length, (J.R.pass || []).length] });
    trlDone(J, V);
  }
  // the ply's code in its row (written at once); the last w done: R7 with it
  function trlDone(J, V){
    const r0 = TR.g.get(trlKey(J.id, J.card));
    if(!r0 || !Array.isArray(r0.p)){ setTimeout(trlSoon, 0); return; }
    const row = Object.assign({}, r0, { at:Date.now(), p:r0.p.map(y=> y[0]===J.p && y[1]==='w' ? (V.code==='p' ? [y[0], 'p', V.res] : [y[0], V.code]) : y) });
    if(row.p.some(y=> y[1]==='w')) trlWrite({ g:[row] });
    else trlSeven(J.g, row);
  }
  // step 5, R7 (o_judge.spread, per role): of the p plies, earliest first, at most 2 a game, 6+ plies apart. Kept -> k (a record:
  // 3.3), the others -> d; the row (st done) and the records in one transaction. The same board as a record's: that record, with
  // this game added (newest first; u:0 again), never judged again
  function trlSeven(g, row){
    const keep = new Set(), P = row.p.filter(y=> y[1]==='p' && y[2] && typeof y[2]==='object');
    ['a', 'b'].forEach(r=>{
      const K = [];
      P.filter(y=> y[2].role===r).sort((a, b)=> a[0] - b[0]).forEach(y=>{ if(K.length < TR_RULE.perGame && K.every(k=> Math.abs(k[0] - y[0]) >= TR_RULE.gap)) K.push(y); });
      K.forEach(y=> keep.add(y[0]));
    });
    const recs = new Map();
    P.forEach(y=>{ if(keep.has(y[0])){ const rec = trlRecord(g, y[0], y[2], row.card, recs); if(rec) recs.set(rec.f, rec); } });
    const out = Object.assign({}, row, { st:'done', at:Date.now(), p:row.p.map(y=> y[1]==='p' ? [y[0], keep.has(y[0]) ? 'k' : 'd'] : y) });
    const L = Array.from(recs.values());
    trlWrite({ p:L, g:[out] }).then(()=>{
      if(!L.length) return;
      if(typeof trsSoon==='function') trsSoon();          // (stage 3: a sync write is asked, section 10)
      const dv = GZ.M && GZ.M.dv && typeof GZ.M.dv.v==='string' ? GZ.M.dv.v : '';
      if(dv && typeof trNoteAttempt==='function') L.forEach(rec=>{ const A = GZ.A.get(rec.f); if(A && Array.isArray(A.t)) A.t.forEach(e=>{ if(Array.isArray(e) && e[3]===dv) trNoteAttempt(rec.f, e); }); });          // (stage 3: this device's attempts of those keys go to the outbox)
    });
  }
  var TRL_REC = ['f', 'v', 'fen', 'top', 'ok', 'ok2', 'bl', 'my', 'pass', 'mt', 'sol', 'st', 'pl', 'src', 'nd', 'at', 'dv', 'rx', 'u', 'games'];
  // a kept ply's record (3.3): its game's facts as Find the plan's own items have them (gzCardFacts without the clock, the phase
  // from egOf when that has none); a board that has an own record already: that record with this game added
  function trlRecord(g, q, res, card, batch){
    const toks = gaToks(g);
    let b = wdbStart();
    for(let i = 0; i < q && b; i++){ const mv = wdParseSan(b, toks[i]); b = mv ? wdPush(b, mv) : null; }
    if(!b) return null;
    const fen = wdFen(b), f = wdpKey(fen), u0 = ghMe(), me = gzMeOf(g, u0), F = gzCardFacts(g, me, q, u0);
    delete F.clk;
    if(!F.ph){ const x = egOf(g); if(x && x.all && x.n===toks.length) F.ph = 'ome'[hpfPhaseOf({ mid:x.m, end:x.s, N:x.n }, Math.min(q, x.n))]; }
    const G = Object.assign(F, { id:String(g.id), q, san:toks[q], toks:toks.slice(0, q).join(' '), gm:res.my[0], src:'s', res:ghGameResult(g, u0), len:toks.length, me, u:String(u0 || '').toLowerCase() });
    const old = batch.get(f) || TR.P.get(f);
    if(old && !trMasterIt(old)){
      if((old.games || []).some(x=> !!x && x.id===G.id) || String((old.my || [])[0])!==String(res.my[0])) return null;          // (a game is added only with the record's own move: every game's gm is the record's my, which the round shows)
      const r = {};
      TRL_REC.forEach(k=>{ if(old[k]!==undefined) r[k] = old[k]; });
      r.games = (old.games || []).concat([G]).sort((a, c)=> (Number(c.at) || 0) - (Number(a.at) || 0));
      r.u = 0;
      return r;
    }
    return { f, v:1, fen, top:res.top, ok:res.ok, ok2:res.ok2, bl:res.bl, my:res.my, pass:res.pass, mt:res.mt, sol:res.sol, st:[card, res.m, res.role], pl:res.pl,
      src:'g', nd:TR_NODES.top, at:Date.now(), dv:GZ.M && GZ.M.dv && typeof GZ.M.dv.v==='string' ? GZ.M.dv.v : '', rx:0, u:0, games:[G] };
  }
  // what the look writes (rows, records, this device's measures), one transaction (trPut); the next thing once it is written
  function trlWrite(o){
    TRL.writing = true;
    (o.g || []).forEach(r=> TR.g.set(r.id, r));          // (the measures' counts with these rows)
    o.m = [trlMrow()];
    return trPut(o).catch(()=> false).then((ok)=>{ TRL.writing = false; if(ok) trBcPost({ g:1 }); if(!TRL.t) trlUnlead(); trlNews(); setTimeout(trlSoon, 0); return ok; });
  }
  // ---- this device's measures (store m, k 'look'): the means of a full check and of a quick-score position, 20 at most weighed ----
  function trlM(){ const M = TR.m.get('look'); return Object.assign({ k:'look', on:0, n:0, done:0, found:0, msFull:0, msPre:0, nFull:0, nPre:0 }, M && typeof M==='object' ? M : {}); }
  function trlAvg(k, ms){
    const M = trlM(), n = Math.min(Number(M['n'+k]) || 0, 20);
    M['ms'+k] = n ? (M['ms'+k]*n + ms) / (n + 1) : ms;
    M['n'+k] = (Number(M['n'+k]) || 0) + 1;
    TR.m.set('look', M);
  }
  function trlMrow(){ const M = trlM(), S = trlCounts(); M.on = trlIsOn() ? 1 : 0; M.n = S.total; M.done = S.done; M.found = S.found; TR.m.set('look', M); return M; }
  // ---- its Stockfish: one worker (stockfish/quick-1.js first, as qkBootEng; hvSfUrl when that doesn't start), the hro* pattern
  // (hroBoot, hroMsg, hroStop, hroAck, hroQuit) ----
  function trlPost(E, c){ try{ E.w.postMessage(c); }catch(e){} }
  function trlBoot(){
    let w;
    try{ w = new Worker(TRL.plain ? hvSfUrl() : new URL('stockfish/quick-1.js', document.baseURI)); }catch(e){ if(!TRL.plain){ TRL.plain = true; return trlBoot(); } trlFailed(); return null; }          // (quick-1.js first, as qkBootEng; Stockfish's own file when it doesn't start: TRL.plain)
    const E = { w, st:'loading', uci:false, sync:false, searching:false, stopping:false, job:null, mpv:1, fen:'', last:null, S:null, goAt:0, t1:0, t2:0, ts:0, dog:0 };
    TRL.eng = E;
    w.onmessage = (e)=> trlMsg(E, String(e.data));
    w.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} trlEngDead(E); };
    w.onmessageerror = ()=> trlEngDead(E);
    E.t1 = setTimeout(()=>{ if(!E.uci) trlEngDead(E); }, 20000);
    E.t2 = setTimeout(()=>{ if(E.st==='loading') trlEngDead(E); }, HVE_LOAD_MS);
    trlPost(E, 'uci');
    return E;
  }
  // a start that failed: tried again HRA_DEAD_MS later; the third: it stays so until a reload
  function trlFailed(){ TRL.dead = 'boot'; TRL.deadAt = Date.now(); TRL.deadN++; TRL.clear = 0; trlNews(); }
  function trlEngDead(E){
    if(TRL.eng!==E) return;
    const was = E.st, J = TRL.cur;
    trlQuit();
    if(was!=='ready' && !TRL.plain){ TRL.plain = true; if(J && !TRL.held) setTimeout(trlDrive, 0); return; }          // (quick-1.js didn't start: Stockfish's own file at once, as qkEngDead; not a failed start)
    if(was!=='ready'){ trlFailed(); return; }
    if(J && ++J.dogs >= 3){ TRL.cur = null; trlSkipGame(J.g); setTimeout(trlSoon, 0); return; }          // (a game whose search keeps ending it waits for the next visit)
    if(J && !TRL.held) setTimeout(trlDrive, 0);          // it stopped while it searched: that search again, a new worker
  }
  function trlQuit(){
    const E = TRL.eng;
    TRL.eng = null;
    if(!E) return;
    E.st = 'gone';
    clearTimeout(E.t1); clearTimeout(E.t2); clearTimeout(E.ts); clearTimeout(E.dog);
    try{ E.w.postMessage('quit'); }catch(e){}
    try{ E.w.terminate(); }catch(e){}
    if(TRL.cur) trlReset(TRL.cur);
  }
  // stop, sent again every 250 ms while it still searches (a stop lost in the same breath as its go), and an answer's watch
  function trlHalt(E){
    E.stopping = true;
    trlPost(E, 'stop');
    clearTimeout(E.ts);
    let n = 0;
    const again = ()=>{ if(!E.searching || E.st==='gone' || ++n > 40) return; trlPost(E, 'stop'); E.ts = setTimeout(again, 250); };
    E.ts = setTimeout(again, 250);
    trlDog(E, HRA_ACK);
  }
  // an answer that never comes: a new worker goes on (the search again); three times in one job, its game waits for the next visit
  function trlDog(E, ms){
    clearTimeout(E.dog);
    E.dog = setTimeout(()=>{
      if(TRL.eng!==E || !(E.searching || E.sync)) return;
      const J = TRL.cur;
      trlQuit();
      if(J && ++J.dogs >= 3){ TRL.cur = null; trlSkipGame(J.g); setTimeout(trlSoon, 0); return; }
      if(J && !TRL.held) trlDrive();
    }, ms);
  }
  function trlMsg(E, line){
    if(TRL.eng!==E) return;
    if(line==='uciok'){
      E.uci = true; E.sync = true;
      clearTimeout(E.t1);
      trlPost(E, 'setoption name Use NNUE value true');
      trlPost(E, 'isready');
      return;
    }
    if(line==='readyok'){
      if(E.st==='loading'){ E.st = 'ready'; clearTimeout(E.t2); TRL.deadN = 0; }
      E.sync = false;
      if(!E.searching) clearTimeout(E.dog);
      trlDrive();
      return;
    }
    if(line.indexOf('bestmove')===0){
      const nat = !E.stopping, J = TRL.cur, S = E.S;
      E.searching = false; E.stopping = false; E.S = null;
      clearTimeout(E.ts); clearTimeout(E.dog);
      if(nat && J && E.job===J) trlGot(J, E, S);
      if(TRL.cur && !TRL.held) trlDrive();
      return;
    }
    if(!E.searching || E.sync || line.indexOf('info ')!==0) return;
    const J = TRL.cur;
    if(!J || E.job!==J) return;
    if(J.kind==='pre'){          // (qkMsg's: the last exact multipv-1 line, White's side)
      if(line.indexOf(' pv ') < 0 || /\b(?:lower|upper)bound\b/.test(line)) return;
      const x = hveParse(line, E.fen);
      if(x && x.multipv===1) E.last = x.score;
      return;
    }
    if(E.S) trlInfo(E.S, line);
  }
  // a search ended by itself: its answer
  function trlGot(J, E, S){
    if(J.kind==='pre'){
      if(!J.P[J.i] || E.fen!==J.P[J.i].fen) return;
      if(E.last){ if(Date.now() - E.goAt > QK_DOG) J.slept = true; J.S[J.i--] = E.last; J.loops = 0; J.ms += Date.now() - E.goAt; J.np++; }          // (longer than its dog: the Mac slept, kept out of the means)
      else if(++J.loops >= 3){ TRL.cur = null; trlSkipGame(J.g); setTimeout(trlSoon, 0); }          // no score, three times: the game waits for the next visit
      return;
    }
    if(!S) return;
    const X = J.q[J.step];
    J.R[X.r] = trlLines(S, X.want);
    if(Date.now() - E.goAt > HRA_DOG) J.slept = true;
    J.ms += Date.now() - E.goAt;
    J.ready = false; J.step++;
    while(J.step < J.q.length && J.q[J.step].skip){ J.R[J.q[J.step].r] = []; J.step++; }          // (a pass position with no legal move: none, as sf16_check)
    if(J.step >= J.q.length) trlFullDone(J);
  }
  // the next command of the job
  function trlDrive(){
    const J = TRL.cur;
    if(!J || TRL.held) return;
    const E = TRL.eng || trlBoot();
    if(!E || E.st!=='ready' || E.sync || E.searching) return;
    if(J.kind==='pre'){          // (qkDrive's order: ucinewgame and isready once a game, MultiPV 1, the last position first, finished ones scored off the board)
      if(E.job!==J){ E.job = J; E.sync = true; trlPost(E, 'ucinewgame'); trlPost(E, 'isready'); trlDog(E, HRA_ACK); return; }
      if(E.mpv!==1){ trlPost(E, 'setoption name MultiPV value 1'); E.mpv = 1; }
      try{ for(let t; J.i >= 0 && (t = hvTerminal(J.P[J.i])); J.i--) J.S[J.i] = t.score; }catch(e){ TRL.cur = null; trlSkipGame(J.g); setTimeout(trlSoon, 0); return; }
      if(J.i < 0){ trlPreDone(J); return; }
      E.fen = J.P[J.i].fen; E.last = null; E.searching = true; E.stopping = false; E.goAt = Date.now();
      trlPost(E, 'position fen '+E.fen);
      trlPost(E, 'go nodes '+TR_NODES.pre);
      trlDog(E, QK_DOG);
      return;
    }
    const X = J.q[J.step];
    if(!X) return;
    if(!J.ready){ E.job = J; J.ready = true; E.sync = true; trlPost(E, 'ucinewgame'); trlPost(E, 'setoption name MultiPV value '+X.k); E.mpv = X.k; trlPost(E, 'isready'); trlDog(E, HRA_ACK); return; }
    E.job = J; E.fen = X.fen; E.S = { k:X.k, by:{}, maxd:0, nodes:0 }; E.searching = true; E.stopping = false; E.goAt = Date.now();
    trlPost(E, 'position fen '+X.fen);
    trlPost(E, 'go nodes '+X.n+(X.sm ? ' searchmoves '+X.sm : ''));
    trlDog(E, HRA_DOG);
  }
  // ---- the state line's numbers and words (8.3, a Mac's rows) ----
  // over trlGames (never the tab or the Filters): games, read (counted); total: plies that pass the board rules; done: those with
  // a final code; left: no code yet, or w; sent: w, or no row yet and a known drop of 0.40 or more; pos: positions its own pairs
  // still score (every position of a game whose numbers aren't all known); found: your shown records of this card; todo: moves
  // without a row whose drop isn't known yet (its own pair finds it); pf, ps: moves in rows (the pre-filter has read them) and of
  // those the ones it sent (the send rate: trlMin). A game set aside for this visit (TRL.skip) isn't counted
  function trlCounts(){
    const G = trlGames(), card = TRL.card, out = { games:G.list.length, read:0, total:0, done:0, left:0, sent:0, pos:0, found:0, todo:0, pf:0, ps:0 };
    for(const g of G.list){
      const c = TRL.C.get(String(g.id));
      if(!c || c.mv!==g.moves || c.card!==card) continue;
      out.read++;
      if(!c.L.length || TRL.skip.has(String(g.id))) continue;          // (a game set aside: counted again once it is tried again)
      const sg = hraSigOf(g), row = trlRow(g, sg, card), code = new Map(row ? row.p.map(y=> [y[0], y[1]]) : []), E = row ? null : gevOf(g), me = row ? '' : gzMeOf(g, ghMe());
      if(row){ out.pf += row.p.length; row.p.forEach(y=>{ if(y[1]!=='n') out.ps++; }); }
      let unk = false;
      c.L.forEach(y=>{
        out.total++;
        const k = code.get(y.p);
        if(k && k!=='w'){ out.done++; return; }
        out.left++;
        if(k==='w'){ out.sent++; return; }
        const d = trlKnown(E, y.p, me);
        if(d===null){ unk = true; out.todo++; } else if(d >= TR_RULE.pre) out.sent++;
      });
      if(unk) out.pos += sg.n + 1;
    }
    TR.P.forEach(it=>{ if(!trMasterIt(it) && Array.isArray(it.st) && it.st[0]===card && trShown(it)) out.found++; });
    return out;
  }
  // the minutes left (SPEC 8.3, amended 2026-12-22): the full checks queued (sent) and those still to come (todo by the send rate:
  // this device's, sent of pre-filtered, once it has pre-filtered 20 moves, else TRL_EST.rate) by a full check's time, plus the
  // positions its own pairs still score by a quick score's (this device's means once it has 3 of each, else TRL_EST)
  function trlMin(S){
    const M = trlM(), full = M.nFull >= 3 ? M.msFull : TRL_EST.full, pre = M.nPre >= 3 ? M.msPre : TRL_EST.pre, pf = Number(S.pf) || 0, rate = pf >= 20 ? (Number(S.ps) || 0) / pf : TRL_EST.rate;
    return Math.ceil(((S.sent + (Number(S.todo) || 0) * rate) * full + S.pos * pre) / 60000);
  }
  function trlMinWords(n){ return n <= 1 ? 'about a minute' : n >= 90 ? 'about '+Math.round(n / 60)+' hours' : 'about '+n+' minutes'; }
  // { k, S, min, why, sub }: k 'off' (not a Mac's look), 'acct', 'mem', 'loading' (so: games so far), 'reading', 'dead', 'none',
  // 'new' (not started), 'part' (stopped part way), 'other' (another window), 'on' (checking; why: what holds it), 'all'
  function trlState(){
    if(!TRL_OK || trRl() || hraClass()!=='mac' || !TRL.card || !trOn(TRL.card)) return { k:'off' };
    if(!trAcct()) return { k:'acct' };
    if(TR.mem) return { k:'mem' };
    if(trlLoading()) return { k:'loading', so:trlGames().list.length };
    const S = trlCounts();
    if(trlCounted()) TRL.cc = TRL.card; else if(TRL.cc!==TRL.card) return { k:'reading', S };          // (new games read later don't bring it back)
    if(TRL.dead) return { k:'dead', S };
    if(!S.total) return { k:'none', S };
    const on = trlIsOn(), min = trlMin(S);
    if(!on && !S.done) return { k:'new', S, min };
    if(!on && S.left) return { k:'part', S, min };
    if(on && S.left && (TRL.other || TRL.peek)) return { k:'other', S };          // (nothing left here: "all checked", whatever the other window is on)
    if(on && S.left) return { k:'on', S, min, why:TRL.why, sub:'Start uses what is found so far.' };
    return { k:'all', S };
  }
  var TRL_WAIT = { game:'Waiting: a game is on.', engine:'Waiting: the engine is in use.', reviews:'Waiting: your games are being reviewed first.', battery:'Waiting: the battery is low.', saver:'Waiting: data saver is on.' };
  function trlLine(st){
    const X = st || trlState(), S = X.S || {}, N = (x)=> Number(x || 0).toLocaleString('en-US'), mv = (n)=> n===1 ? ' move' : ' moves';
    if(X.k==='acct') return 'Connect Lichess or add your chess.com username in Settings to add positions from your games.';
    if(X.k==='mem') return 'This browser can\u2019t keep the positions it finds, so it doesn\u2019t look for them here.';
    if(X.k==='loading') return 'Loading your games\u2026 '+N(X.so)+' so far. Your positions are looked for once they are read.';
    if(X.k==='reading') return 'Reading your games: '+N(S.read)+' of '+N(S.games)+'. Your positions are looked for once they are read.';
    if(X.k==='dead') return 'Stockfish 16 didn\u2019t start on this Mac. Reload to try again.';
    if(X.k==='none') return 'No moves of yours in this structure to check yet.';
    if(X.k==='new') return 'Your games: '+N(S.left)+mv(S.left)+' to check. Stockfish 16 checks them on this Mac while this page is open: '+trlMinWords(X.min)+'.';
    if(X.k==='part') return 'Your games: '+N(S.left)+' of '+N(S.total)+mv(S.total)+' left to check. Stockfish 16 checks them on this Mac while this page is open: '+trlMinWords(X.min)+'.';
    if(X.k==='other') return 'Checking in another window.';
    if(X.k==='on') return N(S.done)+' of '+N(S.total)+' checked \u00b7 '+N(S.found)+' found \u00b7 '+(TRL_WAIT[X.why] || trlMinWords(X.min)+' left');          // (the switch is one for all structures: a page opened for the first time starts checking by itself, and says how long)
    if(X.k==='all') return 'Your games: '+(S.total===1 ? '' : 'all ')+N(S.total)+mv(S.total)+' checked, '+N(S.found)+(S.found===1 ? ' position' : ' positions')+' found. New games are checked when you open this page.';
    return '';
  }
  // the look's news (its state may have changed): the page's listeners (TRL.ls) are called
  function trlNews(){ TRL.ver++; TRL.ls.forEach(f=>{ try{ f(); }catch(e){} }); }
