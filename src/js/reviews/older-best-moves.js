  /* ================= BEST MOVES FOR OLDER REVIEWS (hro*, 2026-11-30; v2 2026-12-01) =================
     Settings > Game reviews > "Add best moves to older reviews" (~/weakness-work/DESIGN.md, G2). A review made before 2026-11-25
     keeps no best moves, and none made before 2026-11-30 keeps the engine's lines (hrl*). Pressed (a Mac only, never in Repertoire
     Lab's frame: hroAble), this runs each such review of your games again, newest first: the review's own search (hrRun at the
     review's depth, three lines, a fresh hash a game; a Stockfish of its own, driven as the automatic reviewer's), and keeps beside the
     review what it found, at the positions where the run gives the review's own score (HRO_TOL points of winning chances, White's
     side; a mate: a mate the same way; a review where under half of them do is left as it is): the best move, how close the next two
     were, and the lines (chosen by the review's own scores). All of it in a text of its own (the review's field ab, hrd*), never the
     review's best moves (bm, '!b:') or lines (bl, '!l1:'): every reader reads it as added, apart. The review's scores, badges,
     accuracy, best moves, its record on Lichess and your own marks never change. The text goes to the other devices as '!a1:' pieces
     (hrk*), every HRO_PUSH games or HRO_PUSH_MS (the reviews' own sync: one write, with a read before it when the last is old; 429: it
     waits as the sync does). Only while the app is open and nothing else wants the engine (hraBusy: a live game, Puzzle Rush, another
     engine, a hidden page), after the automatic reviews (here or in another window), and it holds while you use the app (HRO_IDLE
     without input: then it goes on from that position). One window at a time (its own lock). Kept on (wavyChessPrepAddBest) until
     Stop: a reload goes on; Stop keeps every game done, and the one under way starts over next time. A game without a review is
     skipped (the line says how many). HRO_OK = false turns it off (the kits). */
  var HRO_OK = true, HRO_KEY = 'wavyChessPrepAddBest', HRO_FAIL_KEY = 'wavyChessPrepAddBestFail', HRO_FAIL_MAX = 400, HRO_IDLE = 3000, HRO_TOL = 1, HRO_MIN = 0.5, HRO_PUSH = 10, HRO_PUSH_MS = 600000, HRO_LIVE = 120000, HRO_REST = 1000;
  var HRO = { on:hraRead(HRO_KEY)==='on', stopped:false, cur:null, eng:null, held:true, why:'', clear:0, idle:0, rest:0, done:0, added:0, todo:null, fv:0, fail:new Map(), failTag:'',
    starting:false, asking:false, unlead:null, other:false, otherAt:0, dead:'', deadAt:0, deadN:0, push:0, pushAt:0, ms:0, msN:0, drawn:0, drawT:0, agree:0, of:0, lines:0 };
  function hroAble(){ return !!HRO_OK && hraOn() && hraClass()==='mac'; }
  // a review that needs nothing from it: it keeps its own lines (a review since 2026-11-30), or it was done (ab)
  function hroHas(r){ return !!r && ((!!r.bm && hrlOk(r.bl, r.n, r.bm)) || hrdOk(r.ab, r.n)); }
  // { list:[{ g, id, k, at }] the reviews of your games (these moves) without the engine's lines, newest first; all: games with a
  // review; done: those that have them; none: games without a review (skipped); failed: couldn't be done this visit }
  function hroTodo(){
    const key = [GH_STATE.games.length, GH_STATE.gen, ghCcUp() ? ccGames().length : 0, HRS_VER, HRO.fv].join('|');
    if(HRO.todo && HRO.todo.key===key) return HRO.todo;
    const out = { key, list:[], all:0, done:0, none:0, failed:0 };
    let base = [];
    try{ base = ghBaseList('all'); }catch(e){ base = []; }
    base.forEach(g=>{
      if(!hraGameOk(g)) return;
      const x = hraSigOf(g), r = HRS.get(String(g.id)+'.'+x.h);
      if(!r || r.n!==x.n){ out.none++; return; }
      out.all++;
      if(hroHas(r)){ out.done++; return; }
      const f = HRO.fail.get(r.k);
      if(f && f.fp===hrbFp(r).slice(0, 6)){ out.failed++; return; }
      out.list.push({ g, id:String(g.id), k:r.k, at:Number(g.createdAt) || 0 });
    });
    out.list.sort((a, b)=> b.at - a.at);
    HRO.todo = out;
    return out;
  }
  // the reviews it couldn't do: k -> { why, fp: the review's run (hrbFp's first 6) }, kept across visits (wavyChessPrepAddBestFail:
  // the last HRO_FAIL_MAX, and '~' the list's tag, new at each Add) so a reload doesn't run them all again; a review run again since
  // is tried again, and pressing "Add best moves" again tries all but those whose moves don't match. 'engine' (the engine stopped
  // under it) is for this visit only. A window keeps every entry it has seen since the last Add (the stored list is cut to the last
  // HRO_FAIL_MAX; a window's never is): another window's list adds to it and never takes from it, else past the cap each window's
  // read would drop what the other one's write pushed out, and run it again, and again. A new tag (Add pressed somewhere) starts a
  // window's list again from the stored one. { m, tag }
  function hroFailRead(){
    const m = new Map();
    let tag = '';
    try{
      const o = JSON.parse(hraRead(HRO_FAIL_KEY) || '{}');
      if(o && typeof o==='object'){
        if(typeof o['~']==='string' && /^[a-z0-9]{1,12}$/.test(o['~'])) tag = o['~'];
        Object.keys(o).forEach(k=>{ const x = String(o[k] || '').split(':'); if(HRS_GID.test(k.split('.')[0]) && /^[0-9a-f]{6}$/.test(x[0]) && /^(?:match|run|stuck|moves)$/.test(x[1] || '')) m.set(k, { fp:x[0], why:x[1] }); });
      }
    }catch(e){}
    return { m, tag };
  }
  // the stored list into this window's (another window's write: its entries added, the stored one winning where they differ; Add
  // pressed there, a new tag: this one's again from it, this visit's 'engine' ones kept)
  function hroFailTake(){
    const st = hroFailRead();
    if(st.tag!==HRO.failTag){ HRO.fail.forEach((x, k)=>{ if(x.why==='engine' && !st.m.has(k)) st.m.set(k, x); }); HRO.fail = st.m; HRO.failTag = st.tag; }
    else st.m.forEach((x, k)=>{ const c = HRO.fail.get(k); if(!c || c.fp!==x.fp || c.why!==x.why) HRO.fail.set(k, x); });
    HRO.fv++; HRO.todo = null;
  }
  // fresh: Add was pressed here (a new tag)
  function hroFailSave(fresh){
    try{
      if(fresh) HRO.failTag = hrsTag();
      const o = {}, L = [...HRO.fail].filter(([k, x])=> x.why!=='engine' && x.fp).slice(-HRO_FAIL_MAX);          // (oldest first, as they came)
      L.forEach(([k, x])=>{ o[k] = x.fp+':'+x.why; });
      if(HRO.failTag) o['~'] = HRO.failTag;
      if(L.length || HRO.failTag) localStorage.setItem(HRO_FAIL_KEY, JSON.stringify(o)); else localStorage.removeItem(HRO_FAIL_KEY);
    }catch(e){}
  }
  // (what another window wrote and this one hasn't read yet comes in first, so the write keeps it)
  function hroFail(k, why){ const r = HRS.get(k); hroFailTake(); HRO.fail.delete(k); HRO.fail.set(k, { why, fp:r ? hrbFp(r).slice(0, 6) : '' }); HRO.fv++; HRO.todo = null; hroFailSave(false); }
  (function(){ const st = hroFailRead(); HRO.fail = st.m; HRO.failTag = st.tag; })();
  // ---- when it may run: '' or why not ----
  function hroBlock(){
    if(!hroAble()) return 'off';
    if(!HRO.on) return 'stopped';
    if(HRO.dead || HRA.dead) return 'dead';
    const b = hraBusy();
    if(b) return b;
    if(qkReviewDue() || HRO.other) return 'reviews';          // the automatic reviews first: new games (here, or in another window)
    if(Date.now() - HRA.input < HRO_IDLE) return 'input';
    return '';
  }
  // the quick scores wait for it (qkBlock): it was asked for
  function hroDue(){ try{ return HRO.on && hroAble() && !HRO.dead && (!!HRO.cur || hroTodo().list.length > 0); }catch(e){ return false; } }
  function hroTick(now){
    if(!HRO_OK) return;
    if(HRO.dead && HRO.deadN <= 3 && now - HRO.deadAt > HRA_DEAD_MS) HRO.dead = '';
    if((HRO.other || (HRO.cur && !HRO.held)) && now - HRO.otherAt >= QK_OTHER){ HRO.otherAt = now; hroOther(); }
    const why = hroBlock();
    HRO.why = why;
    if(why==='game' && !olBusy() && nowPlayingGame && hraLiveDue(30000) && hroDue()) hraLive();          // a game Lichess says is on (the automatic reviews may be off): is it over? then it goes on
    if(why){ HRO.clear = 0; hroHold(); } else if(!HRO.clear) HRO.clear = now;
    if(HRO.cur && (why==='off' || why==='stopped' || why==='dead' || hroSettled(HRO.cur))) hroDrop();
    if(!why && now - HRO.clear >= HRA_CLEAR){
      if(HRO.cur){
        if(HRO.held && !HRO.asking){
          if(HRA.live || hraLiveDue(HRO_LIVE)) hraLive();          // (a game started elsewhere? then it goes on with the next tick)
          else { HRO.asking = true; hroLead().then(ok=>{ HRO.asking = false; if(!HRO.cur) return; if(!ok){ if(!HRO.other) hroDrop(); } else if(!hroBlock()){ HRO.held = false; HRO.idle = Date.now(); hroDrive(); } }); }
        }
        else if(!HRO.held && hraLiveDue(HRO_LIVE / 2)) hraLive();          // a game is long: one started meanwhile on lichess.org or the Lichess app holds it within a minute
      } else if(!HRO.starting && now >= HRO.rest) hroStart();
    }
    if(HRO.eng && (!HRO.cur || HRO.held) && now - HRO.idle > (why==='off' || why==='stopped' || why==='dead' ? 0 : HRA_KEEP)) hroQuit();
    if(HRO.unlead && !HRO.cur && !HRO.starting && !HRO.asking && (why || !hroTodo().list.length)) hroUnlead();
    if(why==='hidden' && !HRO.starting && !HRO.asking) hroUnlead();          // in the background: another window may go on (its game is kept: shown again, it asks again, hroLead; a start or an ask under way first ends, held, and the next tick lets go)
    hroPushDue(now);
  }
  // ---- one window at a time ----
  async function hroLead(){
    const L = navigator.locks;
    if(!L || typeof L.request!=='function') return true;
    if(await hroOther()) return false;
    if(HRO.unlead) return true;
    return new Promise(res=>{ L.request('wavyChessPrepAddBest', { ifAvailable:true }, (k)=>{ if(!k){ res(false); return; } res(true); return new Promise(done=>{ HRO.unlead = done; }); }).catch(()=> res(false)); });
  }
  function hroUnlead(){ const f = HRO.unlead; HRO.unlead = null; if(f) f(); }
  // this window holds the lock now (without Web Locks: as hroLead says, always)
  function hroHolds(){ const L = navigator.locks; return !L || typeof L.request!=='function' || !!HRO.unlead; }
  // another window runs the automatic reviews (asking takes no lock)
  async function hroOther(){
    const L = navigator.locks;
    let on = false;
    if(!HRA.lead && L && typeof L.query==='function') try{ on = ((await L.query()).held || []).some(k=> k.name==='wavyChessPrepAutoReview') && !HRA.lead; }catch(e){ on = false; }
    HRO.other = on; HRO.otherAt = Date.now();
    return on;
  }
  // something else of the engine's starts now (hraNudge), or you use the app: at once
  function hroNudge(why){
    if(!HRO.cur || HRO.held) return;
    HRO.why = why || 'engine'; HRO.clear = 0;
    hroHold();
  }
  function hroHold(){
    if(HRO.held) return;
    HRO.held = true; HRO.idle = Date.now();
    const E = HRO.eng;
    if(E) clearTimeout(E.dog);
    if(E && E.searching) hroStop(E);
  }
  // the review changed meanwhile (run again, cleared, another device's), or has them by now
  function hroSettled(J){ const r = HRS.get(J.k); return !r || r.e!==J.e || r.d!==J.depth || hroHas(r); }
  function hroDrop(){
    const J = HRO.cur;
    if(!J) return;
    HRO.cur = null; HRO.idle = Date.now();
    J.ctrl.abort();
    if(HRO.eng && HRO.eng.searching) hroStop(HRO.eng);
    HRO.todo = null;
  }
  async function hroStart(){
    HRO.starting = true;
    try{
      const x = hroTodo().list[0];
      if(!x){ HRO.rest = Date.now() + 5000; return; }
      if(!(await hraPower())){ HRO.rest = Date.now() + 15000; return; }
      if(!(await hroLead())){ HRO.rest = Date.now() + 2000; return; }          // (another window has it: asked again soon, it may let go)
      if(hraLiveDue(HRO_LIVE)) await hraLive();
      if(hroBlock()) return;
      const r = HRS.get(x.k);
      if(!r || hroHas(r)){ HRO.todo = null; return; }
      let T = null;
      try{ T = await hraTree(x.g); }catch(e){ T = null; }
      if(!T || T.main.length!==r.n || hrSig(T)!==r.h || r.e.split(',').length!==r.n + 1){ hroFail(x.k, 'moves'); return; }
      if(hroBlock() || HRS.get(x.k)!==r || !hroHolds()) return;          // (the lock let go meanwhile: another window may have this game)
      const J = { g:x.g, id:x.id, k:x.k, r, e:r.e, n:r.n, T, depth:r.d, ctrl:new AbortController(), ls:new Set(), need:null, loops:0, t0:0, done:0, ms:0, np:0 };
      J.onInfo = (cb)=>{ J.ls.add(cb); return ()=> J.ls.delete(cb); };
      J.analyze = (fen)=>{ J.need = fen; J.loops = 0; hroDrive(); return Promise.resolve(); };
      qkNudge();                                         // the quick scores' Stockfish gives way first
      HRO.cur = J; HRO.held = false; HRO.idle = Date.now();
      hroRun(J);
    }catch(e){ HRO.rest = Date.now() + 5000; }
    finally{ HRO.starting = false; if(!HRO.cur && !HRO.asking && hroBlock()) hroUnlead(); hroStatus(); }          // (a start that ended held, here hidden: another window may go on at once)
  }
  async function hroRun(J){
    let R = null;
    try{ R = await hrRun(J, [J.T.root].concat(J.T.main), { depth:J.depth, signal:J.ctrl.signal, onProgress:(i)=>{ J.done = i; } }); }
    catch(e){ if(!(e && e.hrAbort) && HRO.cur===J) hroFail(J.k, 'run'); R = null; }
    if(HRO.cur!==J) return;
    HRO.cur = null; HRO.idle = Date.now(); HRO.rest = Date.now() + HRO_REST;
    if(HRO.eng && HRO.eng.searching) hroStop(HRO.eng);
    if(J.np){ const ms = J.ms / J.np; if(ms > 5 && ms < 120000){ HRO.ms = HRO.msN ? (HRO.ms*Math.min(HRO.msN, 20) + ms) / (Math.min(HRO.msN, 20) + 1) : ms; HRO.msN++; } }
    if(R) try{ hroAdd(J, R); }catch(e){ hroFail(J.k, 'run'); }
    HRO.todo = null;
    hroStatus();
  }
  // does the run's score at a position agree with the review's? (both White's side)
  function hroAgree(a, b){
    if(!a || !b) return false;
    if(a.type==='mate' || b.type==='mate') return a.type===b.type && Math.sign(a.value)===Math.sign(b.value) && !!a.value;
    const x = gevWin(gevNum(a), 'w'), y = gevWin(gevNum(b), 'w');
    return x!=null && y!=null && Math.abs(x - y) <= HRO_TOL;
  }
  // what the run keeps beside the review (its field ab, hrd*: the same record, in place). It is a search of its own: at the review's
  // depth, its best move can be another near-equal move than the review's search showed (2026-11-30, the real Stockfish 16 at depth 15
  // on three of your games: the same best move at 144 of 161 positions, 37 of 50 in the game with the most near-equal moves), so it is
  // never the review's own: every reader reads it as added (gevLineSrc), with the run's own top score beside each second score. Its
  // best move and gap where the scores agree (HRO_TOL); and at the moves the review's own scores call costly, the lines where that run
  // either gives the review's score at the position or finds the move costly itself (its own scores: HRL_PTS, the game open), its best
  // move then kept with the line (as its first move). A review with best moves of its own keeps reading them: it gets lines only where
  // the run's best move is the same, and only those best moves (the lines' first moves). Nothing of the review changes
  function hroAdd(J, R){
    const r = HRS.get(J.k);
    if(!r || r.e!==J.e || r.d!==J.depth || hroHas(r)) return;          // run again, cleared or done meanwhile
    const n = r.n, ev = r.e.split(',').map(hrDecScore), nodes = [J.T.root].concat(J.T.main), ok = [];
    let k = 0;
    for(let p = 0; p <= n; p++){ ok[p] = hroAgree(ev[p], R.ev[p]); if(ok[p]) k++; }
    HRO.agree += k; HRO.of += n + 1;
    if(k < HRO_MIN * (n + 1)){ hroFail(J.k, 'match'); return; }          // most of it doesn't: not a run of this engine (another's, or made by hand)
    const own = r.bm ? hrbDec(r.bm, n) : null;          // (the review's own best moves)
    // the run's own view of the move from i: it cost HRL_PTS points or more, the game open there, and it isn't the run's best move
    const costly = (i)=>{
      const a = R.ev[i], b = R.ev[i + 1], u = R.best[i], mv = nodes[i].state.turn;
      if(!a || !b || a.type!=='cp' || !(Math.abs(a.value) <= HRL_OPEN) || !u || u===nodes[i + 1].uci) return false;
      const w0 = gevWin(gevNum(a), mv), w1 = gevWin(gevNum(b), mv);
      return w0!=null && w1!=null && w0 - w1 >= HRL_PTS;
    };
    const pick = hrlPick(ev, own || R.best, nodes), use = new Map();
    pick.forEach((w, p)=>{
      if(!R.best[p] || (own && R.best[p]!==own[p])) return;
      if(w ? ok[p] || costly(p) : ok[p] || use.get(p - 1)===true) use.set(p, w);
    });
    const best = R.best.map((u, p)=> (own ? use.has(p) : ok[p] || use.has(p)) ? u || '' : '');
    const bm = hrbEnc(best, n) || (own ? '.'.repeat(n + 1) : '');          // (a review with its own and no line kept: done, nothing added)
    if(!bm){ hroFail(J.k, 'match'); return; }
    const bg = own ? '' : (R.gaps || '').split('').map((c, p)=> ok[p] || use.has(p) ? c : '.').join('');
    const ab = bm + '!' + (hrgOk(bg, n) ? bg : '') + '!' + hrlEnc(n, use, best, R.pv || [], R.two || [], R.ev);
    if(!hrdOk(ab, n)){ hroFail(J.k, 'run'); return; }
    HRO.lines += use.size;
    r.ab = ab; r.au = 0; r.aw = 0; r.amiss = 0;
    HRS_VER++;
    if(typeof OJ_VER==='number'){ OJ_RS = null; OJ_VER++; }
    hrsDb('r', [r]);
    hrsTell([r]);
    HRO.done++; HRO.added++;
    if(!HRO.push) HRO.pushAt = Date.now();
    HRO.push++;
  }
  // to the other devices: a few games at a time (the reviews' sync writes them with whatever else it has)
  function hroPushDue(now){
    if(!HRO.push || hraPlaying()) return;          // (a game of yours is on: after it, as the quick scores' sync)
    if(HRO.push >= HRO_PUSH || now - HRO.pushAt >= HRO_PUSH_MS || (!HRO.cur && !hroTodo().list.length) || !HRO.on){ HRO.push = 0; hrsSoon(HRS_AFTER_MS); }
  }
  // ---- its Stockfish (as the automatic reviewer's: hra*) ----
  function hroQuit(){
    const E = HRO.eng;
    HRO.eng = null;
    if(!E) return;
    E.st = 'gone';
    clearTimeout(E.t1); clearTimeout(E.t2); clearTimeout(E.ts); clearTimeout(E.dog);
    try{ E.w.postMessage('quit'); }catch(e){}
    try{ E.w.terminate(); }catch(e){}
  }
  function hroPost(E, c){ try{ E.w.postMessage(c); }catch(e){} }
  function hroEngDead(E){
    if(HRO.eng!==E) return;
    const was = E.st;
    hroQuit();
    if(was!=='ready'){ HRO.dead = 'boot'; HRO.deadAt = Date.now(); HRO.deadN++; hroDrop(); }          // it didn't start: tried again in 10 minutes, three times
    else if(HRO.cur){ const J = HRO.cur; hroDrop(); hroFail(J.k, 'engine'); HRO.rest = Date.now() + 5000; }
    hroStatus();
  }
  function hroBoot(){
    let w;
    try{ w = new Worker(hvSfUrl()); }catch(e){ HRO.dead = 'no'; hroDrop(); return null; }
    const E = { w, st:'loading', fen:null, searching:false, stopping:false, job:null, sync:false, uci:false, t1:0, t2:0, ts:0, dog:0 };
    HRO.eng = E;
    w.onmessage = (e)=> hroMsg(E, String(e.data));
    w.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} hroEngDead(E); };
    w.onmessageerror = ()=> hroEngDead(E);
    E.t1 = setTimeout(()=>{ if(!E.uci) hroEngDead(E); }, 20000);
    E.t2 = setTimeout(()=>{ if(E.st==='loading') hroEngDead(E); }, HVE_LOAD_MS);
    hroPost(E, 'uci');
    return E;
  }
  function hroStop(E){
    E.stopping = true;
    hroPost(E, 'stop');
    clearTimeout(E.ts);
    let n = 0;
    const again = ()=>{ if(!E.searching || E.st==='gone' || ++n > 40) return; hroPost(E, 'stop'); E.ts = setTimeout(again, 250); };
    E.ts = setTimeout(again, 250);
    hroAck(E);
  }
  function hroAck(E){
    clearTimeout(E.dog);
    E.dog = setTimeout(()=>{ if(HRO.eng!==E || !(E.searching || E.sync)) return; hroQuit(); if(HRO.cur && !HRO.held) hroDrive(); }, HRA_ACK);
  }
  function hroMsg(E, line){
    if(HRO.eng!==E) return;
    if(line==='uciok'){
      E.uci = true;
      clearTimeout(E.t1);
      hroPost(E, 'setoption name MultiPV value '+hve.multiPV);
      hroPost(E, 'setoption name Use NNUE value true');
      hroPost(E, 'isready');
      return;
    }
    if(line==='readyok'){
      if(E.st==='loading'){ E.st = 'ready'; clearTimeout(E.t2); HRO.deadN = 0; }
      E.sync = false;
      if(!E.searching) clearTimeout(E.dog);
      hroDrive();
      return;
    }
    if(line.indexOf('bestmove')===0){
      const nat = !E.stopping, J = HRO.cur;
      E.searching = false; E.stopping = false;
      clearTimeout(E.ts); clearTimeout(E.dog);
      if(nat && J && E.job===J && J.need && E.fen===J.need && ++J.loops >= 3){ hroFail(J.k, 'stuck'); HRO.rest = Date.now() + 5000; hroDrop(); return; }          // it ended without a score at this depth, three times
      hroDrive();
      return;
    }
    const J = HRO.cur;
    if(!J || E.job!==J || E.sync || !E.searching || line.indexOf('info ')!==0 || line.indexOf(' pv ') < 0) return;
    const x = hveParse(line, E.fen);
    if(!x) return;
    if(x.fen===J.need && x.multipv===1 && x.depth >= J.depth){ J.need = null; J.np++; if(J.t0) J.ms += Date.now() - J.t0; J.t0 = 0; clearTimeout(E.dog); }
    J.ls.forEach(cb=>{ try{ cb(x); }catch(e){} });
  }
  // the next position: this game's, from a fresh hash at its start (as the reviewer's hraDrive)
  function hroDrive(){
    const J = HRO.cur;
    if(!J || HRO.held || !J.need) return;
    const E = HRO.eng || hroBoot();
    if(!E || E.st!=='ready' || E.sync) return;
    if(E.searching){ if(!E.stopping && E.fen!==J.need) hroStop(E); return; }
    if(E.job!==J){ E.job = J; E.sync = true; hroPost(E, 'ucinewgame'); hroPost(E, 'isready'); hroAck(E); return; }
    E.fen = J.need; E.searching = true; E.stopping = false;
    J.t0 = Date.now();
    hroPost(E, 'position fen '+E.fen);
    hroPost(E, 'go depth '+J.depth);
    clearTimeout(E.dog);
    const t0 = J.t0;
    E.dog = setTimeout(()=>{ if(HRO.eng!==E || HRO.cur!==J || HRO.held) return; hroQuit(); if(Date.now() - t0 > 2*HRA_DOG){ hroDrive(); return; } hroFail(J.k, 'stuck'); HRO.rest = Date.now() + 5000; hroDrop(); hroStatus(); }, HRA_DOG);          // (asleep meanwhile: searched again)
  }
  // ---- Settings ----
  function hroTime(T, idle){
    let p = 0;
    T.list.forEach(x=>{ p += ghPlies(x.g) + 1; });
    if(HRO.cur) p = Math.max(0, p - HRO.cur.done);
    const m = p * (HRO.ms || HRA.msAvg || 4000) / 60000 + T.list.length * HRO_REST / 60000;
    const left = idle ? ' on this Mac' : ' left';
    if(m < 1.5) return 'About a minute'+left;
    if(m < 55) return 'About '+Math.round(m)+' minutes'+left;
    const hr = Math.max(1, Math.round(m / 60));
    return 'About '+(hr===1 ? 'an hour' : hr.toLocaleString('en-US')+' hours')+left+', while the app is open';
  }
  function hroText(){
    const T = hroTodo(), N = (x)=> x.toLocaleString('en-US'), n = T.list.length;
    const skip = T.none ? ' '+N(T.none)+(T.none===1 ? ' game has no review: skipped.' : ' games have no review: skipped.') : '';
    const fail = T.failed ? ' '+N(T.failed)+' couldn\u2019t be done.' : '';
    if(!T.all) return 'No reviewed games yet.'+skip;
    if(HRO.dead || HRA.dead) return 'Stockfish can\u2019t run here.';
    if(!n && !HRO.cur) return (T.done===T.all ? (T.all===1 ? 'Your review has best moves.' : 'All '+N(T.all)+' reviews have best moves.') : N(T.done)+' of '+N(T.all)+' reviews have best moves.')+fail+skip;
    if(!HRO.on) return (HRO.stopped ? 'Stopped. ' : '')+N(n)+(n===1 ? ' older review has' : ' older reviews have')+' no best moves. '+hroTime(T, true)+'.'+fail+skip;
    const c = 'Adding best moves: '+N(T.done)+' of '+N(T.all)+' games.', why = HRO.why;
    if(why==='game') return c+' Waiting: a game is on.';
    if(why==='hidden') return c+' Waits while this page is in the background.';
    if(why==='engine') return c+' Waiting: the engine is in use.';
    if(why==='reviews') return c+' Waiting: reviews come first.';
    if(why==='view') return c+' Waiting: it goes on when you leave this screen.';
    if(why==='input') return c+' Paused while you use the app.';
    if(HRA.bat) return c+' Waiting: battery under '+Math.round(HRA.bat*100)+'%.';
    if(HRA.save) return c+' Waiting for the engine\u2019s download.';
    return c+' '+hroTime(T, false)+'.'+fail+skip;
  }
  function hroStatus(now){
    const ov = document.getElementById('settings-overlay'), el = document.getElementById('hro-status'), box = document.getElementById('hro-box');
    if(!el || !box || !ov || !ov.classList.contains('active')) return;
    const able = hroAble();
    if(box.hidden!==!able) box.hidden = !able;
    if(!able) return;
    if(!now && Date.now() - HRO.drawn < 5000){ if(!HRO.drawT) HRO.drawT = setTimeout(()=>{ HRO.drawT = 0; hroStatus(); }, 5000 - (Date.now() - HRO.drawn)); return; }
    HRO.drawn = Date.now();
    let t = '';
    try{ t = hroText(); }catch(e){ t = ''; }
    if(el.textContent!==t) el.textContent = t;
    const T = hroTodo(), left = T.list.length > 0 || !!HRO.cur, go = document.getElementById('hro-go'), stop = document.getElementById('hro-stop');
    const dead = !!(HRO.dead || HRA.dead);
    go.hidden = HRO.on || !left || dead;
    stop.hidden = !HRO.on || !left || dead;
  }
  function hroSet(on){
    HRO.on = on; HRO.stopped = !on;
    if(on){ HRO.fail.forEach((x, k)=>{ if(x.why!=='moves') HRO.fail.delete(k); }); hroFailSave(true); }          // (the list before the key, with a new tag: another window reads it when the key comes)
    try{ if(on) localStorage.setItem(HRO_KEY, 'on'); else localStorage.removeItem(HRO_KEY); }catch(e){}
    if(on){ HRO.fv++; HRO.todo = null; HRO.dead = ''; HRO.deadN = 0; HRO.rest = 0; }
    else { hroDrop(); hroUnlead(); if(HRO.push && !hraPlaying()){ HRO.push = 0; hrsSoon(HRS_AFTER_MS); } }
    hraTick();
    hroStatus(true);
  }
  (function hroInit(){
    const go = document.getElementById('hro-go'), stop = document.getElementById('hro-stop');
    if(!go || !stop) return;
    const focus = (b)=>{ if(b && !b.hidden) try{ b.focus({ preventScroll:true }); }catch(x){} };
    go.addEventListener('click', ()=>{ hroSet(true); focus(stop); });
    stop.addEventListener('click', ()=>{ hroSet(false); focus(go); });
    // you use the app: it holds at once (and goes on HRO_IDLE after the last input)
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t=> window.addEventListener(t, ()=>{ if(HRO.cur && !HRO.held) hroNudge('input'); }, { capture:true, passive:true }));
    // pressed in another window: Stop stops it here too, Add makes the quick scores here wait for it (as hroSet, without writing the key)
    window.addEventListener('storage', (e)=>{
      if(e.key===HRO_FAIL_KEY || e.key===null){          // what couldn't be done, as another window keeps it: added to this one's (hroFailTake)
        hroFailTake();
        if(e.key!==null){ hroStatus(true); return; }
      }
      if(e.key!==HRO_KEY && e.key!==null) return;
      const on = hraRead(HRO_KEY)==='on';
      if(on===HRO.on) return;
      HRO.on = on; HRO.stopped = !on;
      if(on){ HRO.fail.forEach((x, k)=>{ if(x.why!=='moves') HRO.fail.delete(k); }); HRO.fv++; HRO.todo = null; HRO.dead = ''; HRO.deadN = 0; HRO.rest = 0; }
      else { hroDrop(); hroUnlead(); if(HRO.push && !hraPlaying()){ HRO.push = 0; hrsSoon(HRS_AFTER_MS); } }
      hraTick();
      hroStatus(true);
    });
  })();

