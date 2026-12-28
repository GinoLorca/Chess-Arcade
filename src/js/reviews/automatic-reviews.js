  /* ================= GAMES REVIEWED BY THEMSELVES (hra*, 2026-11-23) =================
     The user: "after a game is automatically done, let's have the game analyzed automatically." Finished games against
     people that have no review get one in the background: the review the Review button runs (hrRun, depth hrDepth), kept
     the same way (hrSave) and carried to the other devices (hrs*), newest first (the game you're looking at before them: hraNext),
     one at a time, the last 14 days (older ones only when asked: Settings). A Stockfish of its own (HRA.eng), never hve, and it gives way at once to anything
     else of the engine's (hve.send, smEngNext, hveBoot call hraNudge), to a live game, and while the page isn't on screen;
     it goes on 1.5 s after that ends, from the position it was at (what it has is kept as a partial: store p, so a reload
     or the Review button picks it up too). Phones and tablets: a few games a visit, a rest between them, the worker gone
     while it waits, and it waits on a low battery where the browser tells (Safari doesn't). One tab at a time
     (navigator.locks); a game another device has claimed (hrs* claims) is left to it. Never in Repertoire Lab's frame.
     HRA_OK = false turns it off (the kits). */
  var HRA_OK = true, HRA_KEY = 'wavyChessPrepAutoReview', HRA_OLD_KEY = 'wavyChessPrepAutoReviewOlder', HRA_MS_KEY = 'wavyChessPrepAutoReviewMs';
  var HRA_DAYS = 14, HRA_BOOT = 20000, HRA_IDLE = 3000, HRA_CLEAR = 1500, HRA_DOG = 120000, HRA_TICK = 1000, HRA_WANT = 30000, HRA_CLAIM = 20*60e3, HRA_KEEP = 60000, HRA_DEAD_MS = 600000, HRA_ACK = 10000, HRA_LIVE_MS = 60000, HRA_LOOK = 30*60e3;
  var HRA_BUDGET = { mac:{ games:Infinity, rest:1000, bat:0.2 }, tablet:{ games:10, rest:10000, bat:0.3 }, phone:{ games:4, rest:30000, bat:0.3 } };
  var HRA_F = new Map(), HRA_FI = new Set(), HRA_PT = new Map(), HRA_FV = 0, HRA_H = new WeakMap(), HRA_TODO = null;
  var HRA = { cur:null, eng:null, held:true, why:'boot', clear:0, idle:0, t:0, boot:Date.now(), input:Date.now(), rest:0, done:0, visit:0, paused:false, dead:'', bat:null, save:'',
    lead:false, unlead:null, asking:false, otherTab:0, starting:false, want:[], wantBusy:false, got:new Map(), live:null, liveTry:0, liveTab:0, deadAt:0, deadN:0, nnAt:0, nn:false, ms:[], drawn:0, drawT:0, hid:0, ask:false, look:null };
  function hraRead(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  var HRA_ON = hraRead(HRA_KEY)!=='off', HRA_OLD = hraRead(HRA_OLD_KEY)==='on';
  function hraOn(){ return !!HRA_OK && hrsOn() && HRS_LOADED; }
  function hraTouch(){ try{ return navigator.maxTouchPoints > 1 || matchMedia('(pointer:coarse)').matches; }catch(e){ return false; } }
  function hraClass(){ return !hraTouch() ? 'mac' : Math.min(screen.width || 0, screen.height || 0) >= 600 ? 'tablet' : 'phone'; }
  function hraLoaded(P, F){
    const now = Date.now(), old = [];
    P.forEach(p=>{ if(p && typeof p.k==='string' && p.P && typeof p.P==='object' && now - p.at < 14*86400e3) HRA_PT.set(p.k, p); else if(p) old.push(p.k); });
    F.forEach(f=>{ if(f && typeof f.k==='string' && Number.isFinite(f.at)) { HRA_F.set(f.k, f); HRA_FI.add(f.k.split('.')[0]); } });
    hrsDb('p', old, true);
    const ms = Number(hraRead(HRA_MS_KEY));
    HRA.msAvg = ms > 50 && ms < 120000 ? ms : 0;
    clearTimeout(HRA.t);
    HRA.t = setTimeout(hraTick, HRA_TICK);
  }
  // ---- when it may run: '' or why not ----
  function hraViewOk(){
    const v = currentView, c = hraClass();
    if(olBusy() || /^play-(rush|checkstorm)$/.test(v)) return false;          // a live game; a drill against the clock
    if(c==='mac') return true;
    return c==='tablet' ? /^(menu|hub|history|play-history)$|^setup/.test(v) : /^(menu|hub|history)$/.test(v);
  }
  function hraBlock(){
    if(HRA.dead) return 'dead';
    if(!HRA_ON) return 'off';
    if(HRA.paused) return 'paused';
    return hraBusy();
  }
  // what the background's Stockfish gives way to (the automatic reviews', the quick scores': qk*)
  function hraBusy(){
    if(document.hidden) return 'hidden';
    if(hraPlaying()) return 'game';
    if(!hraViewOk()) return 'view';
    if(hrJob || hve.searching || hve.state==='loading' || OJ_JOB || (pxPlaying() && hvViewActive()) || (SM_ENG && SM_ENG.cur)) return 'engine';
    if(typeof trlBusy==='function' && trlBusy()) return 'engine';          // (Train it's look, R26: a search of its own under way)
    // a phone or tablet: one Stockfish at a time (the review screen's own, Similar openings'), and no other background work beside it
    if(hraTouch() && (GA_JOB || GA_MM_JOB || RP_JOB || EG_JOB || SM_ENG || (hve.state==='ready' && hvViewActive()))) return 'engine';
    return '';
  }
  // a game of yours is on: on this screen, in another tab of this browser (it says so: HRS_BC), or on Lichess's own list, which
  // knows one left with Home, one after a reload and one on another device (checkNowPlaying, "Return to game")
  function hraPlaying(){ return olBusy() || (!!nowPlayingGame && !!getLichessToken()) || Date.now() < HRA.liveTab; }
  // Lichess is asked again: while a game is on, every 30 s (is it over?); before a review starts or goes on, when last asked over
  // a minute ago (has one started elsewhere?)
  function hraLiveDue(age){ return !!getLichessToken() && Date.now() >= spBackoffUntil && Date.now() - Math.max(nowPlayingAt, HRA.liveTry) >= age; }
  function hraLive(){
    if(HRA.live) return HRA.live;
    const end = ()=>{ HRA.live = null; HRA.liveTry = Date.now(); };
    HRA.live = (async ()=>{
      for(let i = 0; i < 100 && (hrsOthers() || HRS_P || HRS_REQ); i++) await pdbNap(200);
      await hrsCall(()=> checkNowPlaying(), { free:true, cap:20000 });
    })().then(end, end);
    return HRA.live;
  }
  // something else of the engine's starts now: at once
  function hraNudge(){
    qkNudge();
    hroNudge('engine');
    try{ trlNudge(); }catch(e){}          // (Train it's look, R27: its search stops, its job is kept)
    if(typeof HRA!=='object' || !HRA || !HRA.eng) return;
    HRA.clear = 0;
    if(HRA.cur && !HRA.held){ HRA.why = 'engine'; hraHold(); }
    if(hraTouch()) hraQuit();
  }
  function hraHold(){
    if(HRA.held) return;
    HRA.held = true; HRA.idle = Date.now();
    const E = HRA.eng, J = HRA.cur;
    if(J) hraKeepP(J);
    if(E) clearTimeout(E.dog);
    if(E && E.searching) hraStop(E);
    if(hraTouch()) hraQuit();
  }
  function hraTick(){
    clearTimeout(HRA.t);
    if(!HRA_OK || !hrsOn()) return;
    HRA.t = setTimeout(hraTick, document.hidden ? 5000 : HRA_TICK);
    if(!hraOn()) return;
    if(HRS_BC && olBusy()) try{ HRS_BC.postMessage({ live:document.hidden ? 70000 : 4000 }); }catch(e){}          // a game here: no other tab's engine either
    const now = Date.now();
    if(HV_STATE && HV_STATE.game && HV_STATE.game.id && hvViewActive()) HRA.look = { id:String(HV_STATE.game.id), at:now };          // (hraNext: it goes first)
    if(HRA.dead && HRA.dead!=='no' && HRA.deadN <= 3 && now - HRA.deadAt > HRA_DEAD_MS) HRA.dead = '';          // it didn't start: tried again
    const why = hraBlock();
    if(why==='game' && !olBusy() && nowPlayingGame && hraLiveDue(30000) && (HRA.cur || HRA.want.length || hraTodo().list.length)) hraLive();
    if(why){ HRA.clear = 0; hraHold(); }
    else if(!HRA.clear) HRA.clear = now;
    HRA.why = why;
    if(HRA.cur && (why==='off' || why==='dead' || hraSettled(HRA.cur))) hraDrop();
    if(HRA.cur){
      if(!why && HRA.held && now - HRA.clear >= HRA_CLEAR){
        if(HRA.live || hraLiveDue(HRA_LIVE_MS)) hraLive();          // (then it goes on with the next tick)
        else if(HRA.lead) hraGo();
        else if(!HRA.asking){ HRA.asking = true; hraLead().then(ok=>{ HRA.asking = false; if(!HRA.cur) return; if(!ok) hraDrop(); else if(!hraBlock()) hraGo(); }); }      // another tab took it up meanwhile: what this one has is kept
      }
    }
    else {
      if(HRA.want.length) hraWantStep(now, why);
      if(!why && !HRA.starting && now - HRA.clear >= HRA_CLEAR && now >= HRA.rest && now - HRA.boot >= HRA_BOOT && now - HRA.input >= HRA_IDLE) hraStart();
    }
    if(HRA.eng && (!HRA.cur || HRA.held) && now - HRA.idle > (why==='off' || why==='dead' ? 0 : HRA_KEEP)) hraQuit();
    if(why==='hidden' || why==='off' || why==='paused') hraUnlead();
    qkTick(now);
    try{ hroTick(now); }catch(e){}          // (hro*: never in the reviewer's way)
    hraStatus();
  }
  // ---- the games ----
  function hraSigOf(g){
    const mv = g.moves, c = HRA_H.get(g);
    if(c && c.mv===mv) return c;
    const toks = gaToks(g), x = { mv, h:gnFnv(toks.join(' ')), n:toks.length };
    HRA_H.set(g, x);
    return x;
  }
  function hraGameOk(g){ return gaInBase(g) && !ghVsComputer(g) && HRS_GID.test(String(g.id || '')) && String(g.moves || '').trim().indexOf(' ') > 0; }
  function hraHas(g, R){
    const id = String(g.id), x = HRS_ID.has(id) ? HRS.get(id+'.'+hraSigOf(g).h) : null;
    if(x && x.n===ghPlies(g)) return true;
    const e = R[id];
    if(!e || e.n!==ghPlies(g)) return false;
    return e.h===hraSigOf(g).h;
  }
  // { list:[{ g, id, plies }] newest first (HRA_DAYS, then the older ones when asked for), old: how many older ones have no review;
  // of those days (or all, when asked for): now: the games, failed: couldn't be reviewed, cleared: you cleared it }
  function hraTodo(){
    const R = ojRevs(), key = [GH_STATE.games.length, GH_STATE.gen, ghCcUp() ? ccGames().length : 0, HRS_VER, HRA_OLD, HRA_FV, [...HRA.got.keys()].join(), Math.floor(Date.now()/60000)].join('|');
    if(HRA_TODO && HRA_TODO.key===key) return HRA_TODO;
    const cut = Date.now() - HRA_DAYS*86400e3, out = { key, list:[], old:0, rest:[], any:0, now:0, failed:0, never:0, cleared:0 };
    let base = [];
    try{ base = ghBaseList('all'); }catch(e){ base = []; }
    if(HRA.got.size){ const ids = new Set(base.map(g=> String(g.id))); base = [...HRA.got.values()].filter(g=> !ids.has(String(g.id))).concat(base); }
    base.forEach(g=>{
      if(!hraGameOk(g)) return;
      const at = Number(g.createdAt) || 0, near = at >= cut || HRA_OLD;
      out.any++;
      if(near) out.now++;
      if(hraHas(g, R)) return;
      if(hraCleared(g)){ if(near) out.cleared++; return; }
      const x = { g, id:String(g.id), at }, f = hraFailed(g);
      if(f){ if(near){ out.failed++; if(f===2) out.never++; } return; }
      if(at >= cut) out.list.push(x);
      else { out.old++; out.rest.push(x); }
    });
    out.list.sort((a, b)=> b.at - a.at);
    if(HRA_OLD) out.list = out.list.concat(out.rest.sort((a, b)=> b.at - a.at));
    HRA_TODO = out;
    return out;
  }
  function hraFailed(g){
    if(!HRA_FI.has(String(g.id))) return 0;
    const f = HRA_F.get(g.id+'.'+hraSigOf(g).h);
    return !f ? 0 : f.why==='moves' || f.tries >= 3 ? 2 : Date.now() - f.at < 86400e3 ? 1 : 0;          // 1: tried again after a day; 2: not again
  }
  function hraFail(k, why){
    const f = HRA_F.get(k) || { k, tries:0 };
    f.at = Date.now(); f.why = why; f.tries++;
    HRA_F.set(k, f); HRA_FI.add(k.split('.')[0]); HRA_FV++;
    hrsDb('f', [f]);
  }
  // An automatic review is dated by its game's end: a clear comes after a review, which comes after that, so one made on a
  // device that hasn't read the clear (no connection, no study scope yet, not sent yet) never brings a cleared game back.
  function hraEnd(g){ return Math.floor(Number(g && (g.lastMoveAt || g.createdAt)) || 0); }
  function hraAt(g){ const t = hraEnd(g); return t > 0 ? Math.min(t, Date.now()) : 1; }
  // you cleared its review: only Analyze game makes a new one
  function hraCleared(g){ return HRX.size > 0 && HRX.has(g.id+'.'+hraSigOf(g).h); }
  // the game you're looking at goes first (2026-12-07): the one on the review screen, else the one you opened there in the last
  // half hour, so its badges come while you're on it (or soon after), not after every newer game's; newest first otherwise
  function hraNext(){
    const now = Date.now(), L = hraTodo().list, free = (x)=>{ const c = HRS_CLAIMS.get(x.id+'.'+hraSigOf(x.g).h); return !(c && c > now); };
    const lk = HRA.look, on = HV_STATE && HV_STATE.game && hvViewActive() ? String(HV_STATE.game.id || '') : lk && now - lk.at < HRA_LOOK ? lk.id : '';
    return (on && L.find(x=> x.id===on && free(x))) || L.find(free) || null;
  }
  // its review came meanwhile (the button, another device), or the same one is here already
  function hraSettled(J){ const r = HRS.get(J.k); return HRX.has(J.k) || (!!r && r.d >= J.depth); }          // (or it was cleared meanwhile)
  function hraKept(k){ HRA_FV++; if(HRA_PT.has(k) && !(HRA.cur && HRA.cur.k===k)){ HRA_PT.delete(k); hrsDb('p', [k], true); } }
  // the game's positions, as the review screen's (hvTreeFor), in short slices
  async function hraTree(g){
    const toks = gaToks(g), root = hvMkNode(null, null, hvStartState(g), null, 'root', true), main = [];
    let prev = root, st = root.state, t0 = performance.now();
    for(let i = 0; i < toks.length; i++){
      const f = hvFindMoveBySan(st, toks[i]);
      if(!f) return null;
      st = f.next;
      const n = hvMkNode(prev, f.move, st, toks[i], 'm'+(i+1), true);
      prev.children.push(n); main.push(n); prev = n;
      if(performance.now() - t0 > 6){ await pdbNap(0); t0 = performance.now(); }
    }
    return { root, main, sanMoves:toks };
  }
  // one tab reviews at a time
  function hraLead(){
    if(HRA.lead) return Promise.resolve(true);
    const L = navigator.locks;
    if(!L || typeof L.request!=='function'){ HRA.lead = true; return Promise.resolve(true); }
    return new Promise(res=>{
      L.request('wavyChessPrepAutoReview', { ifAvailable:true }, (k)=>{
        if(!k){ HRA.otherTab = Date.now(); res(false); return; }
        HRA.lead = true; HRA.otherTab = 0;
        res(true);
        return new Promise(done=>{ HRA.unlead = done; });
      }).catch(()=> res(false));
    });
  }
  function hraUnlead(){ HRA.lead = false; const f = HRA.unlead; HRA.unlead = null; if(f) f(); }
  // the engine's network is in the browser's cache, so a worker here downloads nothing (asked again after 10 minutes, a minute
  // when it wasn't; a browser that can't be asked: the engine has run on this device)
  async function hraCached(){
    if(Date.now() - HRA.nnAt < (HRA.nn ? 600e3 : 60e3)) return HRA.nn;
    let q = null, ok = false;
    const u = new URL('stockfish/nn-5af11540bbfe.nnue', document.baseURI);
    try{ q = new Request(u, { cache:'only-if-cached', mode:'same-origin' }); }catch(e){ q = null; }
    if(!q) ok = !!HRA.msAvg;
    else try{ const r = await fetch(q); ok = r.ok; if(r.body) r.body.cancel().catch(()=>{}); }catch(e){ ok = false; }
    HRA.nnAt = Date.now(); HRA.nn = ok;
    return ok;
  }
  async function hraPower(){
    const b = HRA_BUDGET[hraClass()];
    HRA.save = ''; HRA.bat = null;
    // the engine's download (40 MB): never by itself on cellular or data saver, nor on a phone or tablet that can't say what it's
    // on (Safari): there it takes a network already in the browser's cache, as it is once you have run the engine there
    let c = null;
    try{ c = navigator.connection || null; }catch(e){ c = null; }
    const meter = !!c && (c.saveData || c.type==='cellular');
    if(hraTouch() ? !(c && c.type==='wifi' && !meter) && !(await hraCached()) : meter && !HRA.msAvg) HRA.save = meter ? 'net' : 'dl';
    if(HRA.save) return false;
    try{ if(navigator.getBattery){ const x = await navigator.getBattery(); if(x && !x.charging && x.level < b.bat){ HRA.bat = b.bat; return false; } } }catch(e){}
    return true;
  }
  async function hraStart(){
    HRA.starting = true;
    try{
      const b = HRA_BUDGET[hraClass()];
      if(HRA.visit >= b.games) return;
      if(!hraNext()){ hraUnlead(); return; }
      if(!(await hraPower())){ HRA.rest = Date.now() + 15000; return; }
      if(!(await hraLead())){ HRA.rest = Date.now() + 5000; return; }
      if(hraLiveDue(HRA_LIVE_MS)) await hraLive();
      if(hraBlock()) return;
      await hrsFresh(HRS_KB > HRS_BIG ? 15*60e3 : 4*60e3);
      if(hraBlock()) return;
      const x = hraNext();
      if(!x) return;
      const sig = hraSigOf(x.g), k = x.id+'.'+sig.h, T = await hraTree(x.g);
      if(!T){ hraFail(k, 'moves'); return; }
      if(hraBlock() || hraTodo().list.every(y=> y.g!==x.g)) return;
      const J = { g:x.g, id:x.id, k, h:sig.h, n:T.main.length, T, depth:hrDepth, ctrl:new AbortController(), done:0, ls:new Set(), idx:new Map(), P:{}, np:0, need:null, l2:null, t0:0, loops:0, hg:hrgNew() };
      [T.root].concat(T.main).forEach((nd, i)=> J.idx.set(nd.fen, i));
      const p = HRA_PT.get(k);
      if(p && p.d===J.depth && p.n===J.n) Object.assign(J.P, p.P);
      J.onInfo = (cb)=>{ J.ls.add(cb); return ()=> J.ls.delete(cb); };
      J.analyze = (fen)=>{
        const a = J.P[J.idx.get(fen)];
        if(a){ setTimeout(()=> hraTell(J, fen, a), 0); return Promise.resolve(); }
        J.need = fen; J.l2 = null; J.loops = 0;
        hraDrive();
        return Promise.resolve();
      };
      qkNudge();                                         // the quick scores' Stockfish gives way first
      hroNudge('reviews');                               // (and the older reviews': hro*)
      HRA.cur = J; HRA.held = false; HRA.why = '';
      HRS_CLAIM = { id:x.id, h:sig.h, until:Date.now() + HRA_CLAIM };
      if(hrsClaimNew()) hrsSoon(500);
      hraRun(J);
    } finally { HRA.starting = false; hraStatus(); }
  }
  async function hraRun(J){
    let res = null;
    try{ res = await hrRun(J, [J.T.root].concat(J.T.main), { depth:J.depth, signal:J.ctrl.signal, onProgress:(i)=>{ J.done = i; hraStatus(); hraPane(J); } }); }
    catch(e){ if(!(e && e.hrAbort) && HRA.cur===J) hraFail(J.k, 'run'); res = null; }
    if(HRA.cur!==J) return;
    const c = HRS_CLAIM;
    HRA.cur = null; HRA.idle = Date.now();
    HRA.rest = Date.now() + HRA_BUDGET[hraClass()].rest;
    if(c && c.id===J.id) HRS_CLAIM = null;
    if(HRA.eng && HRA.eng.searching) hraStop(HRA.eng);
    if(res && !hraSettled(J)){
      HRA.done++; HRA.visit++;
      HRA.got.delete(J.id);
      try{ hrSave({ game:J.g, main:J.T.main, sanMoves:J.T.sanMoves }, { ev:res.ev, b:res.b, best:res.best, gaps:res.gaps, lines:res.lines, acc:res.acc, at:hraAt(J.g), d:J.depth, partial:false, auto:true }); }catch(e){}
      hrsDrawSoon();
    }
    HRA_PT.delete(J.k); hrsDb('p', [J.k], true);
    if(HRA_BUDGET[hraClass()].rest > 5000) hraQuit();        // a rest on a phone or tablet: the worker's memory back
    hraStatus();
    if(HV_STATE && hvViewActive()) hrRenderPane();
  }
  // not this one any more (switched off, reviewed elsewhere); what it has is kept unless the game has its review
  function hraDrop(){
    const J = HRA.cur;
    if(!J) return;
    HRA.cur = null; HRA.idle = Date.now();
    if(HRS_CLAIM && HRS_CLAIM.id===J.id) HRS_CLAIM = null;
    J.ctrl.abort();
    if(hraSettled(J)){ HRA_PT.delete(J.k); hrsDb('p', [J.k], true); } else hraKeepP(J);
    if(HRA.eng && HRA.eng.searching) hraStop(HRA.eng);
    if(HV_STATE && hvViewActive()) hrRenderPane();
  }
  function hraGo(){
    HRA.held = false;
    HRA.idle = Date.now();
    hraDrive();
  }
  // ---- its Stockfish ----
  function hraQuit(){
    const E = HRA.eng;
    HRA.eng = null;
    if(!E) return;
    E.st = 'gone';
    clearTimeout(E.t1); clearTimeout(E.t2); clearTimeout(E.ts); clearTimeout(E.dog);
    try{ E.w.postMessage('quit'); }catch(e){}
    try{ E.w.terminate(); }catch(e){}
  }
  function hraEngDead(E, why){
    if(HRA.eng!==E) return;
    const was = E.st;
    hraQuit();
    if(was!=='ready'){ HRA.dead = why || 'blocked'; HRA.deadAt = Date.now(); HRA.deadN++; HRA.why = 'dead'; hraDrop(); }          // it didn't start: tried again in 10 minutes, three times, when the review's own does, and online again
    else if(HRA.cur){ const J = HRA.cur; hraFail(J.k, why || 'engine'); HRA.rest = Date.now() + 5000; hraDrop(); }
    hraStatus();
  }
  function hraEngBoot(){
    let w;
    if(hraTouch()) qkQuit();
    if(hraTouch() && hve.state==='ready' && !hve.searching && !hvViewActive()) hve.quit();          // Game History's, idle: one Stockfish's memory on a phone or tablet
    try{ w = new Worker(hvSfUrl()); }catch(e){ HRA.dead = 'no'; hraDrop(); return null; }          // (no workers here at all)
    const E = { w, st:'loading', fen:null, searching:false, stopping:false, job:null, sync:false, uci:false, t1:0, t2:0, ts:0, dog:0 };
    HRA.eng = E;
    w.onmessage = (e)=> hraMsg(E, String(e.data));
    w.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} hraEngDead(E); };
    w.onmessageerror = ()=> hraEngDead(E);
    E.t1 = setTimeout(()=>{ if(!E.uci) hraEngDead(E); }, 20000);
    E.t2 = setTimeout(()=>{ if(E.st==='loading') hraEngDead(E, 'slow'); }, HVE_LOAD_MS);
    hraPost(E, 'uci');
    return E;
  }
  function hraPost(E, c){ try{ E.w.postMessage(c); }catch(e){} }
  function hraStop(E){
    E.stopping = true;
    hraPost(E, 'stop');
    clearTimeout(E.ts);
    let n = 0;
    const again = ()=>{ if(!E.searching || E.st==='gone' || ++n > 40) return; hraPost(E, 'stop'); E.ts = setTimeout(again, 250); };
    E.ts = setTimeout(again, 250);                 // a stop lost in the same breath as its go (hveSendStop)
    hraAck(E);
  }
  // an answer that never comes (a bestmove, a readyok): a new worker goes on from this position, nothing is held against the game
  function hraAck(E){
    clearTimeout(E.dog);
    E.dog = setTimeout(()=>{ if(HRA.eng!==E || !(E.searching || E.sync)) return; hraQuit(); if(HRA.cur) hraDrive(); }, HRA_ACK);
  }
  function hraMsg(E, line){
    if(HRA.eng!==E) return;
    if(line==='uciok'){
      E.uci = true;
      clearTimeout(E.t1);
      hraPost(E, 'setoption name MultiPV value '+hve.multiPV);
      hraPost(E, 'setoption name Use NNUE value true');
      hraPost(E, 'isready');
      return;
    }
    if(line==='readyok'){
      if(E.st==='loading'){ E.st = 'ready'; clearTimeout(E.t2); HRA.idle = Date.now(); HRA.deadN = 0; if(!HRA.msAvg) hraMs(0); }
      E.sync = false;
      if(!E.searching) clearTimeout(E.dog);
      hraDrive();
      return;
    }
    if(line.indexOf('bestmove')===0){
      const nat = !E.stopping, K = HRA.cur;
      E.searching = false; E.stopping = false;
      clearTimeout(E.ts); clearTimeout(E.dog);
      // it ended without a score at this depth, three times: left for a day
      if(nat && K && E.job===K && K.need && E.fen===K.need && ++K.loops >= 3){ hraFail(K.k, 'stuck'); HRA.rest = Date.now() + 5000; hraDrop(); return; }
      hraDrive();
      return;
    }
    const J = HRA.cur;
    if(!J || E.job!==J || E.sync || !E.searching || line.indexOf('info ')!==0 || line.indexOf(' pv ') < 0) return;
    const x = hveParse(line, E.fen);
    if(!x) return;
    J.hg.info(x);
    if(x.fen===J.need && x.depth >= J.depth){
      if(x.multipv===2) J.l2 = x.score;
      if(x.multipv===1){
        J.P[J.idx.get(x.fen)] = [hrEncScore(x.score), x.firstUci, J.l2 ? hrEncScore(J.l2) : '', '', hrlRest(x.ucis || [])];          // (a[4]: the line's next moves, hrl*)
        J.np++;
        J.need = null;
        clearTimeout(E.dog);
        if(J.t0) hraMs(Date.now() - J.t0);
        J.t0 = 0;
        if(J.np % 5===0) hraKeepP(J);
      }
    }
    J.ls.forEach(cb=>{ try{ cb(x); }catch(e){} });
  }
  // the next thing for the engine: this game's position, from a fresh hash (as the Review button's reset)
  function hraDrive(){
    const J = HRA.cur;
    if(!J || HRA.held || !J.need) return;
    const E = HRA.eng || hraEngBoot();
    if(!E || E.st!=='ready' || E.sync) return;
    if(E.searching){ if(!E.stopping && E.fen!==J.need) hraStop(E); return; }
    if(E.job!==J){ E.job = J; E.sync = true; hraPost(E, 'ucinewgame'); hraPost(E, 'isready'); hraAck(E); return; }
    E.fen = J.need; E.searching = true; E.stopping = false;
    J.t0 = Date.now();
    hraPost(E, 'position fen '+E.fen);
    hraPost(E, 'go depth '+J.depth);
    clearTimeout(E.dog);
    const t0 = J.t0;
    E.dog = setTimeout(()=>{ if(HRA.eng!==E || HRA.cur!==J || HRA.held) return; hraQuit(); if(Date.now() - t0 > 2*HRA_DOG){ hraDrive(); return; } hraFail(J.k, 'stuck'); HRA.rest = Date.now() + 5000; hraDrop(); hraStatus(); }, HRA_DOG);          // (asleep meanwhile: searched again)
  }
  // a position known from before: its lines, as the engine would give them
  function hraLines(fen, depth, a){
    const L = [];
    const rest = a[4]==null ? null : hrlRestDec(a[4]);          // (hrl*: the line's next moves; none from a build before them)
    if(a[2]) L.push({ depth, multipv:2, score:hrDecScore(a[2]), ucis:[], firstUci:'', fen });
    L.push({ depth, multipv:1, score:hrDecScore(a[0]), ucis:[a[1]].concat(rest || []), firstUci:a[1], fen, gaps:a[3] || '', nopv:!rest });
    if(a[5]) L.push({ depth, multipv:2, score:hrDecScore(a[5]), ucis:a[6] ? [a[6]] : [], firstUci:a[6] || '', fen });          // (after line 1, as the engine sends it: the review's badges never see it; hrl*'s second line, a[6] its first move)
    return L;
  }
  function hraTell(J, fen, a){ hraLines(fen, J.depth, a).forEach(x=> J.ls.forEach(cb=>{ try{ cb(x); }catch(e){} })); }
  // ---- what a game has so far (store p): every 5 positions, when it gives way, when the page goes ----
  function hraKeepP(J){
    if(!J.np && !Object.keys(J.P).length) return;
    const all = J.T ? [J.T.root].concat(J.T.main) : J.nodes || [];
    Object.keys(J.P).forEach(i=>{ const a = J.P[i]; if(!Array.isArray(a) || !all[i] || (a[3] && (a[4]==null || a[5]!=null))) return;
      const y = a.slice(), c = a[3] ? '' : hrgChar(J.hg, all[i]);
      if(c && c!=='.'){ y[2] = a[2] || ''; y[3] = c; }
      if(a[4]!=null && a[5]==null){ const s = hrlTwo(J.hg, all[i].fen, J.depth); if(s && hrlMv(s.u)){ y[2] = y[2] || ''; y[3] = y[3] || ''; y[5] = hrEncScore(s.s); y[6] = s.u; } }          // (hrl*: a[4] the line's next moves, a[5] the second line's score, a[6] its first move)
      if(y.length!==a.length || y[3]!==a[3] || y[5]!==a[5]) J.P[i] = y; });          // (hrg*)
    const p = { k:J.k, at:Date.now(), d:J.depth, n:J.n, P:Object.assign({}, J.P) };
    HRA_PT.set(J.k, p);
    hrsDb('p', [p]);
    const L = [...HRA_PT.values()].sort((a, b)=> b.at - a.at).slice(5);
    L.forEach(x=> HRA_PT.delete(x.k));
    hrsDb('p', L.map(x=> x.k), true);
  }
  function hraCount(P){ return Object.keys(P).length; }
  // for the Review button: the positions of this game already known (fen -> its lines), or null
  function hraPartialFor(S, depth){
    if(!hraOn() || !S || !S.game || !S.game.id) return null;
    const k = S.game.id+'.'+hrSig(S), J = HRA.cur && HRA.cur.k===k ? HRA.cur : null;
    if(J) hraKeepP(J);          // (with the gaps it has so far)
    const p = J ? { d:J.depth, n:J.n, P:J.P } : HRA_PT.get(k);
    if(!p || p.d!==depth || p.n!==S.main.length || !hraCount(p.P)) return null;
    const m = new Map();
    [S.root].concat(S.main).forEach((nd, i)=>{ if(p.P[i] && Array.isArray(p.P[i])) m.set(nd.fen, p.P[i]); });
    return m.size ? m : null;
  }
  // the Review button's own run, kept as it goes (store p, as a game under way in the background): a refresh, leaving the game
  // or Cancel loses at most 5 positions; the next run goes on from there (2026-11-24)
  function hraRecorder(S, depth){
    const id = String(S.game.id || '');
    if(!hraOn() || !HRS_GID.test(id)) return null;
    const k = id+'.'+hrSig(S), was = HRA_PT.get(k), idx = new Map();
    const cur = ()=> HRA.cur && HRA.cur.k===k && HRA.cur.depth===depth ? HRA.cur : null, C0 = cur();          // the automatic one's, held meanwhile
    const J = { k, depth, n:S.main.length, P:Object.assign({}, was && was.d===depth && was.n===S.main.length ? was.P : null, C0 ? C0.P : null), np:0, hg:hrgNew(), nodes:[S.root].concat(S.main) };
    [S.root].concat(S.main).forEach((nd, i)=> idx.set(nd.fen, i));
    let fen = '', l2 = null, over = false;
    const off = hve.onInfo((x)=>{
      const i = idx.get(x.fen);
      if(i!=null) J.hg.info(x);
      if(i==null || x.depth < depth) return;
      if(x.fen!==fen){ fen = x.fen; l2 = null; }
      if(x.multipv===2) l2 = x.score;
      if(x.multipv!==1 || J.P[i]) return;
      J.P[i] = [hrEncScore(x.score), x.firstUci, l2 ? hrEncScore(l2) : '', '', hrlRest(x.ucis || [])];
      const C = cur();
      if(C && !C.P[i]) C.P[i] = J.P[i];
      if(++J.np % 5===0) hraKeepP(J);
    });
    const keep = ()=>{ if(J.np && !over) hraKeepP(J); };
    return { keep, end:()=>{ off(); keep(); over = true; } };
  }
  function hraReplay(eng, known){
    const ls = new Set();
    return {
      onInfo(cb){ const off = eng.onInfo(cb); ls.add(cb); return ()=>{ off(); ls.delete(cb); }; },
      analyze(fen, o){
        const a = known.get(fen);
        if(!a) return eng.analyze(fen, o);
        setTimeout(()=> hraLines(fen, o && o.depth || 15, a).forEach(x=> [...ls].forEach(cb=>{ try{ cb(x); }catch(e){} })), 0);
        return Promise.resolve();
      }
    };
  }
  // ---- the games that just ended on Play Online: fetched (as Game History's own), so they're next ----
  function hraWant(R){
    if(!hraOn() || !HRA_ON || !R || !R.gameId) return;
    let g = null;
    try{ g = olEndGame(R); }catch(e){ g = null; }
    if(!g || ghVsComputer(g) || gaNoRes(g.status) || ghPlies(g) < 2 || HRA.want.some(w=> w.id===String(R.gameId))) return;
    HRA.want.push({ id:String(R.gameId), at:Date.now(), R, n:0, next:0 });
  }
  function hraGot(w, g){ g._me = g._me || w.R.color; HRA.got.set(w.id, g); HRA_FV++; }
  // all of them in one request; one Lichess doesn't have yet (or a request that fails) is asked for again after 2, 10 and 30 minutes
  function hraWantStep(now, why){
    HRA.want = HRA.want.filter(w=>{
      const x = GH_STATE.extras.get(w.id);               // "Review game" fetched it
      if(x && String(x.moves || '') && !HRA.got.has(w.id)) hraGot(w, x);
      return !GH_STATE.ids.has(w.id) && !HRA.got.has(w.id) && w.n < 4 && now - w.at < 12*3600e3;
    });
    if(why==='hidden' || why==='game' || why==='off' || why==='paused' || HRA.wantBusy || now - HRA.input < HRA_IDLE || now < spBackoffUntil) return;
    if(!getLichessToken()){ HRA.want = []; return; }
    const due = HRA.want.filter(w=> now >= w.next && (w.R.endDone || now - w.at >= HRA_WANT)).slice(0, 50);
    if(!due.length) return;
    HRA.wantBusy = true;
    (async ()=>{
      await ghWaitIdle();
      if(ghFetching || hrsReq()){ HRA.wantBusy = false; return; }
      ghFetching = true;
      let asked = true;
      try{
        const res = await spApi('/api/games/export/_ids?moves=true&pgnInJson=true&clocks=true&opening=true&lastFen=true&evals=true',
          { method:'POST', headers:{ Accept:'application/x-ndjson', 'Content-Type':'text/plain' }, body:due.map(w=> w.id).join(',') });
        if(res.ok) (await res.text()).split('\n').forEach(l=>{
          let g = null;
          try{ g = JSON.parse(l); }catch(e){ g = null; }
          const w = g && g.players && due.find(x=> x.id===g.id);
          if(!w) return;
          ojTakeEvals(g);
          hraGot(w, g);
          GH_STATE.extras.set(w.id, g);
        });
      }catch(e){ if(e && e.status===429){ spBackoffUntil = Math.max(spBackoffUntil, Date.now() + 65000); asked = false; } }
      finally{ ghFetching = false; HRA.wantBusy = false; }
      if(asked) due.forEach(w=>{ if(!HRA.got.has(w.id)) w.next = Date.now() + [2, 10, 30, 30][w.n++]*60e3; });
    })();
  }
  // ---- Settings, and the Review tab's line ----
  function hraMs(ms){
    if(ms > HRA_DOG) return;                              // asleep meanwhile
    if(ms > 20){ HRA.ms.push(ms); if(HRA.ms.length > 60) HRA.ms.shift(); }
    if(HRA.ms.length >= 20 || !ms){
      if(HRA.ms.length >= 20) HRA.msAvg = Math.round(HRA.ms.reduce((s, x)=> s + x, 0) / HRA.ms.length);
      else if(!HRA.msAvg) HRA.msAvg = 4000;
      if(!ms || HRA.ms.length % 20===0) try{ localStorage.setItem(HRA_MS_KEY, String(HRA.msAvg)); }catch(e){}
    }
  }
  function hraPlies(L){ return L.reduce((s, x)=> s + ghPlies(x.g), 0); }
  function hraTime(plies){
    const ms = plies * (HRA.msAvg || 4000), m = ms / 60000;
    if(m < 1.5) return 'about a minute';
    if(m < 55) return 'about '+Math.round(m)+' minutes';
    const h = Math.max(1, Math.round(m / 60));
    return 'about '+(h===1 ? 'an hour' : h.toLocaleString('en-US')+' hours');
  }
  function hraText(){
    if(HRA.dead) return HRA.dead==='no' || HRA.deadN > 3 ? 'Stockfish can\u2019t run here.' : 'Stockfish didn\u2019t start. It tries again in a few minutes.';
    const T = hraTodo(), n = T.list.length, why = HRA.why, J = HRA.cur;
    const N = (x)=> x.toLocaleString('en-US')+(x===1 ? ' game' : ' games');
    if(!HRA_ON) return n ? 'Off: '+N(n)+(n===1 ? ' has' : ' have')+' no review.' : 'Off.';
    if(HRA.paused) return 'Paused.';
    if(HRA.otherTab && Date.now() - HRA.otherTab < 8000 && !J) return 'Another tab is reviewing.';
    if(why==='game') return 'Waiting: a game is on.';
    if(J){
      if(why==='hidden') return 'Waits while this page is in the background.';
      if(why==='engine') return 'Waiting: the engine is in use.';
      if(why==='view') return 'Waiting: it goes on when you leave this screen.';
      if(HRA.eng && HRA.eng.st==='loading') return 'Getting the engine ready\u2026';
      return 'Reviewing '+(HRA.done + 1)+' of '+(HRA.done + Math.max(1, n))+': move '+Math.min(J.done + 1, J.n)+' of '+J.n+'.';
    }
    const days = HRA_OLD ? '' : ' from the last '+HRA_DAYS+' days';
    if(!n && (T.failed || T.cleared)){
      const L = T.failed - T.never, them = (k)=> k===1 ? 'it\u2019s' : 'they\u2019re';
      return (T.now > T.failed + T.cleared ? 'All other games'+days+' are reviewed. ' : '')
        +(T.failed ? N(T.failed)+' couldn\u2019t be reviewed'+(!L ? '.' : L===T.failed ? '; '+them(L)+' tried again tomorrow.' : '; '+L+' of them tried again tomorrow.') : '')
        +(T.cleared ? (T.failed ? ' ' : '')+N(T.cleared)+' you cleared '+(T.cleared===1 ? 'is left as it is.' : 'are left as they are.') : '');
    }
    if(!n && T.any) return T.now ? (HRA_OLD ? 'All your games are reviewed.' : 'All games'+days+' are reviewed.') : 'No games'+days+'.';
    if(!n) return !getLichessToken() && !(ghCcUp() && ccUser()) ? 'Connect Lichess or add your chess.com name to start.' : 'Open Game History to start.';
    if(HRA.visit >= HRA_BUDGET[hraClass()].games) return HRA.visit+' reviewed this visit; the rest next time (to save battery).';
    if(HRA.bat) return 'Waiting: battery under '+Math.round(HRA.bat*100)+'%.';
    if(HRA.save==='net') return 'Waiting: the engine\u2019s first download (40 MB) waits for Wi-Fi.';
    if(HRA.save) return 'Waits: Stockfish (40 MB) isn\u2019t on this device. Press Analyze game in any review to get it.';
    if(why==='engine') return 'Waiting: the engine is in use.';
    return N(n)+(HRA_OLD && T.old ? '' : ' from the last '+HRA_DAYS+' days')+' to review, '+hraTime(hraPlies(T.list))+'.';
  }
  function hraStatus(now){
    const ov = document.getElementById('settings-overlay'), el = document.getElementById('hra-status');
    if(!el || !ov || !ov.classList.contains('active') || !hraOn()) return;
    if(!now && Date.now() - HRA.drawn < 5000){ if(!HRA.drawT) HRA.drawT = setTimeout(()=>{ HRA.drawT = 0; hraStatus(); }, 5000 - (Date.now() - HRA.drawn)); return; }
    HRA.drawn = Date.now();
    let t = '';
    try{ t = hraText(); }catch(e){ t = ''; }
    if(el.textContent!==t) el.textContent = t;
    hraButtons();
    qkStatus(now);
    qsRender();
    try{ hroStatus(now); }catch(e){}
    hrsRender();
  }
  function hraButtons(){
    document.querySelectorAll('#hra-row .toggle').forEach(b=>{ const on = (b.dataset.val==='on')===HRA_ON; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const T = hraTodo(), p = document.getElementById('hra-pause'), o = document.getElementById('hra-older'), ask = document.getElementById('hra-older-ask');
    p.hidden = !HRA_ON || !!HRA.dead || (!HRA.cur && !HRA.paused && !T.list.length);
    p.textContent = HRA.paused ? 'Resume' : 'Pause';
    o.hidden = HRA.ask || !!HRA.dead || !HRA_ON || !T.old;
    o.textContent = HRA_OLD ? 'Stop older games' : 'Review '+T.old.toLocaleString('en-US')+' older '+(T.old===1 ? 'game' : 'games');
    ask.hidden = !HRA.ask;
    if(HRA.ask){ const t = hraTime(hraPlies(T.rest)); document.getElementById('hra-older-text').textContent = t.charAt(0).toUpperCase() + t.slice(1)+' on this device, only while the app is open. Newest first.'; }
  }
  // the review screen: this game is under way in the background
  function hraPaneText(S){
    const J = HRA && HRA.cur;
    if(!J || !hraOn() || !S || !S.game || String(S.game.id)!==J.id || S.main.length!==J.n) return '';
    return 'Being reviewed automatically: move '+Math.min(J.done + 1, J.n)+' of '+J.n+'.';
  }
  function hraPane(J){ if(HV_STATE && HV_STATE.game && String(HV_STATE.game.id)===J.id && hvViewActive() && !hrJob) hrRenderPane(); }
  (function hraInit(){
    const row = document.getElementById('hra-row');
    if(!row) return;
    row.addEventListener('click', (e)=>{
      const b = e.target.closest('.toggle');
      if(!b) return;
      HRA_ON = b.dataset.val==='on';
      if(HRA_ON){ HRA.dead = ''; HRA.deadN = 0; HRA.paused = false; } else HRA.ask = false;
      try{ localStorage.setItem(HRA_KEY, HRA_ON ? 'on' : 'off'); }catch(x){}
      hraTick();
      hraStatus(true);
    });
    document.getElementById('hra-pause').addEventListener('click', ()=>{ HRA.paused = !HRA.paused; hraTick(); hraStatus(true); });
    const old = (on)=>{ HRA_OLD = on; HRA.ask = false; try{ localStorage.setItem(HRA_OLD_KEY, on ? 'on' : 'off'); }catch(x){} HRA_FV++; hraStatus(true); };
    const focus = (id)=>{ const b = document.getElementById(id); if(b && !b.hidden) try{ b.focus({ preventScroll:true }); }catch(x){} };
    document.getElementById('hra-older').addEventListener('click', ()=>{ if(HRA_OLD){ old(false); focus('hra-older'); } else { HRA.ask = true; hraStatus(true); focus('hra-older-go'); } });
    document.getElementById('hra-older-go').addEventListener('click', ()=>{ old(true); focus('hra-older'); });
    document.getElementById('hra-older-no').addEventListener('click', ()=>{ HRA.ask = false; hraStatus(true); focus('hra-older'); });
    const fab = document.getElementById('settings-fab');
    if(fab) fab.addEventListener('click', ()=> setTimeout(()=> hraStatus(true), 0));
    const alive = ()=>{ if(HRA.dead && HRA.dead!=='no'){ HRA.dead = ''; HRA.deadN = 0; } HRA.nnAt = 0; };
    hve.onState((s)=>{ if(s!=='ready') return; alive(); if(!HRA.msAvg && hraOn()) hraMs(0); });       // the engine has run on this device
    window.addEventListener('online', alive);
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t=> window.addEventListener(t, ()=>{ HRA.input = Date.now(); }, { capture:true, passive:true }));
    document.addEventListener('visibilitychange', ()=>{
      if(document.hidden){ HRA.hid = Date.now(); hraTick(); }
      else { if(HRA.hid && Date.now() - HRA.hid > 1800e3) HRA.visit = 0; hraTick(); }
    });
    window.addEventListener('pagehide', ()=>{ if(HRA.cur) hraKeepP(HRA.cur); if(hrJob && hrJob.rec) hrJob.rec.keep(); });
  })();

