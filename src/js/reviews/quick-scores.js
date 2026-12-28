  /* ================= QUICK SCORES (qk*, 2026-11-25) =================
     The user approved "a quick pass that adds Stockfish scores to older games". Rapid and blitz games against people that
     have no review (of these moves) and no analysis from Lichess get a score at every position, in the background: the built-in
     Stockfish 16, one line, QK_NODES nodes a position, a fresh hash a game, the last position first (what it found there helps
     with the ones before: nearer to a review than first to last), newest game first. Shares over many games
     only: a quick score never calls a single move a mistake (gev* below gives no per-move answer for them).
     It comes after the automatic reviews (hra*) and shares their rules: hraBusy (never in a live game, a hidden page, or
     beside any other engine work), hraPower (battery, the engine's download), plus no puzzle on screen; never on a phone. One
     tab at a time by a lock of its own (qkLead), so the reviews' stays free for any window that has a game to review; while
     another window holds that one, this waits (qkOther). On a tablet, or unplugged where the browser says so, it rests as long
     as it worked. A worker of its own, gone after a minute idle (at once on a tablet that holds).
     One record a game and its moves in IndexedDB (QK_DBN, store g: { k: the game's id, h, n, v, nd, at, s }, about 250 bytes),
     so nothing of it is in the app's 5 MB of localStorage; failures in store f. A game under way isn't kept: a reload starts
     that game again. On this device only (the reviews sync; these are cheap to make and the study would have to be read whole).
     QK_OK = false turns it off (the kits). */
  var QK_OK = true, QK_V = 1, QK_NODES = 12000, QK_DBN = 'wavyChessPrepQuickScores', QK_KEY = 'wavyChessPrepQuickScoresOn';
  var QK_BOOT = 60000, QK_LIVE = 120000, QK_DOG = 60000, QK_NEWS = 30000, QK_MAX = 12000, QK_DEAD = 600000, QK_OPEN = 8000, QK_WRITE = 10000, QK_OTHER = 3000, QK_RUN_KEY = 'wavyChessPrepQuickScoresRun';
  var QK_BUDGET = { mac:{ games:Infinity, rest:200 }, tablet:{ games:150, rest:1500 }, phone:{ games:0, rest:0 } };
  var QK_DB = new Map(), QK_F = new Map(), QK_VER = 0, QK_LOADED = false, QK_LOADP = null, QK_LOADT = 0, QK_IDBP = null, QK_BC = null, QK_LS = new Set(), QK_UNLEAD = null;
  var QK = { cur:null, eng:null, held:true, why:'', clear:0, idle:0, rest:0, visit:0, done:0, paused:false, full:'', bad:0, dead:'', deadAt:0, deadN:0,
    starting:false, asking:false, plain:false, slow:false, other:false, otherAt:0, hang:[], mark:false, todo:null, ms:0, msN:0, drawn:0, drawT:0, newsAt:0, newsT:0 };
  var QK_SET = hraRead(QK_KEY);                          // 'on' | 'off' | null: as the automatic reviews
  function qkAble(){ return !!QK_OK && hraOn() && hraClass()!=='phone'; }
  function qkOn(){ return qkAble() && (QK_SET==='on' || (QK_SET!=='off' && HRA_ON)); }
  // ---- one window at a time ----
  async function qkLead(){
    const L = navigator.locks;
    if(!L || typeof L.request!=='function') return true;
    if(await qkOther()) return false;
    if(QK_UNLEAD) return true;
    return new Promise(res=>{ L.request('wavyChessPrepQuickScores', { ifAvailable:true }, (k)=>{ if(!k){ res(false); return; } res(true); return new Promise(done=>{ QK_UNLEAD = done; }); }).catch(()=> res(false)); });
  }
  function qkUnlead(){ const f = QK_UNLEAD; QK_UNLEAD = null; if(f) f(); }
  // another window runs the automatic reviews (asked while this one scores or waits for it; asking takes no lock)
  async function qkOther(){
    const L = navigator.locks;
    let on = false;
    if(!HRA.lead && L && typeof L.query==='function') try{ on = ((await L.query()).held || []).some(k=> k.name==='wavyChessPrepAutoReview') && !HRA.lead; }catch(e){ on = false; }
    QK.other = on; QK.otherAt = Date.now();
    return on;
  }
  // ---- a page that goes away each time it starts (a device out of memory reloads it): not in a circle ----
  // how often in a row it went while its first game was under way, without being left or put in the background; three times: off
  // until On is pressed
  function qkMarks(){ return Number(hraRead(QK_RUN_KEY)) || 0; }
  function qkMark(on){
    if(QK.done || QK.mark===on) return;
    QK.mark = on;
    const n = qkMarks() + (on ? 1 : -1);
    try{ if(n > 0) localStorage.setItem(QK_RUN_KEY, String(n)); else localStorage.removeItem(QK_RUN_KEY); }catch(e){}
  }
  function qkUnmark(){ QK.mark = false; try{ if(hraRead(QK_RUN_KEY)!=null) localStorage.removeItem(QK_RUN_KEY); }catch(e){} }
  // ---- the store ----
  function qkIdb(){
    return QK_IDBP || (QK_IDBP = new Promise((res)=>{
      try{
        const q = indexedDB.open(QK_DBN, 1);
        q.onupgradeneeded = ()=>{ ['g', 'f'].forEach(s=>{ try{ q.result.createObjectStore(s, { keyPath:'k' }); }catch(e){} }); };
        q.onsuccess = ()=>{ const db = q.result; db.onversionchange = ()=>{ try{ db.close(); }catch(e){} QK_IDBP = Promise.resolve(null); }; db.onclose = ()=>{ QK_IDBP = null; }; res(db); };
        q.onerror = ()=> res(null); q.onblocked = ()=> res(null);
      }catch(e){ res(null); }
    }));
  }
  function qkOkRec(r){ return !!r && typeof r.k==='string' && HRS_GID.test(r.k) && r.v===QK_V && typeof r.h==='string' && Number.isInteger(r.n) && r.n > 0 && typeof r.s==='string' && r.s.length===r.n + 1; }
  function qkAll(db, n){ return new Promise(res=>{ try{ const q = db.transaction(n).objectStore(n).getAll(); q.onsuccess = ()=> res(q.result || []); q.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} res(null); }; }catch(e){ res(null); } }); }
  // read once, when something asks for scores (a visit that never does pays nothing). An open that answers late (Safari's) is
  // waited for: nothing counts as unscored before the store is read; a read that fails is tried again after 15 s
  function qkLoad(){
    if(QK_LOADP) return QK_LOADP;
    if(Date.now() - QK_LOADT < 15000) return Promise.resolve();
    QK_LOADT = Date.now();
    return QK_LOADP = (async ()=>{
      ahcLoad();          // (the moments' checks, ahc*: read beside the quick scores, never holding them back)
      if(qsOn()) qsLoadDb().then(ok=>{ if(ok && QS_MB.size){ AHC.todo = null; if(QK_LOADED) qkNews(true); } });          // (and those from the study, qs*)
      const db = await qkIdb();
      if(db){
        const [G, F] = await Promise.all([qkAll(db, 'g'), qkAll(db, 'f')]);
        if(!G || !F){ QK_IDBP = null; QK_LOADP = null; QK_LOADT = Date.now(); return; }
        G.forEach(r=>{ if(qkOkRec(r) && !QK_DB.has(r.k)) QK_DB.set(r.k, r); });
        F.forEach(f=>{ if(f && typeof f.k==='string' && Number.isFinite(f.at)) QK_F.set(f.k, f); });
      } else QK.full = 'db';          // this browser has nowhere to keep them: it doesn't start
      try{
        QK_BC = new BroadcastChannel('wavyChessPrepQuickScores');
        QK_BC.onmessage = (e)=>{ const d = e.data || {}, L = Array.isArray(d.puts) ? d.puts : [d.put]; let n = 0; L.forEach(r=>{ if(qkOkRec(r)){ QK_DB.set(r.k, r); n++; } }); if(n){ QK.todo = null; qkNews(); } };          // another tab's (puts: what a sync read brought, qs*)
      }catch(e){ QK_BC = null; }
      QK_LOADED = true;
      QK.todo = null;
      qkNews(true);
    })();
  }
  // one record (del: its key, to remove it); a full device, or a write that doesn't answer: what is stored stays, the pass stops for this visit and says so
  function qkPut(store, rec, del){
    const p = qkIdb().then(db=> new Promise(res=>{
      if(!db){ res(false); return; }
      try{
        const t = db.transaction(store, 'readwrite');
        t.oncomplete = ()=> res(true);
        t.onabort = t.onerror = (e)=>{ try{ if(e && e.preventDefault) e.preventDefault(); }catch(x){} res(false); };
        if(del) t.objectStore(store).delete(rec); else t.objectStore(store).put(rec);
      }catch(e){ QK_IDBP = null; res(false); }
    }));
    return Promise.race([p, pdbNap(QK_WRITE).then(()=> false)]);
  }
  // a score as one character (White's side): 1 none, 1000-9000 centipawns + 5000 (held to +-4000), 9500-10500 a mate in +-n + 10000
  function qkChr(s){
    return String.fromCharCode(!s ? 1 : s.type==='mate' ? 10000 + Math.max(-500, Math.min(500, Math.round(s.value))) : 5000 + Math.max(-4000, Math.min(4000, Math.round(s.value))));
  }
  function qkScore(c){ return c >= 9500 ? { type:'mate', value:c - 10000 } : c >= 1000 ? { type:'cp', value:c - 5000 } : null; }
  // ---- the games ----
  function qkGameOk(g){ return (g.speed==='rapid' || g.speed==='blitz') && hraGameOk(g); }
  function qkRec(g){
    const r = QK_DB.get(String(g.id));
    if(!r) return null;
    const x = hraSigOf(g);
    return r.n===x.n && r.h===x.h ? r : null;
  }
  // { list:[{ g, id, at }] to score, newest first; all: games that need a quick score (no review of their moves, no analysis
  // from Lichess), done: those that have one, failed: couldn't be scored (kept back; tried again after a day, three times) }
  function qkTodo(){
    const R = ojRevs(), key = [GH_STATE.games.length, GH_STATE.gen, ghCcUp() ? ccGames().length : 0, HRS_VER, QK_LOADED ? 1 : 0, Math.floor(Date.now()/300000)].join('|');
    if(QK.todo && QK.todo.key===key) return QK.todo;
    const out = { key, list:[], all:0, done:0, failed:0 };
    let base = [];
    try{ base = ghBaseList('all'); }catch(e){ base = []; }
    base.forEach(g=>{
      if(!qkGameOk(g) || hraHas(g, R) || (Array.isArray(g._ev) && ojLiSeries(g, gaPlies(g)))) return;
      out.all++;
      if(qkRec(g)){ out.done++; return; }
      const f = QK_F.get(String(g.id));
      if(f && f.h===hraSigOf(g).h && (f.why==='moves' || f.tries >= 3 || Date.now() - f.at < 86400e3)){ out.failed++; return; }
      out.list.push({ g, id:String(g.id), at:Number(g.createdAt) || 0 });
    });
    out.list.sort((a, b)=> b.at - a.at);
    QK.todo = out;
    return out;
  }
  function qkTook(id, failed){          // one fewer, without counting every game again
    const T = QK.todo;
    if(!T) return;
    const i = T.list.findIndex(x=> x.id===id);
    if(i >= 0) T.list.splice(i, 1);
    if(failed) T.failed++; else T.done++;
  }
  // couldn't be scored. 'moves' (they don't replay): for good. Otherwise the game's fault only once another one has been scored
  // since (qkEnd); three in a row without one: it's the engine, none of them is held against a game
  function qkFail(g, why){
    const id = String(g.id), h = hraSigOf(g).h, was = QK_F.get(id), f = { k:id, h, at:Date.now(), why, tries:was && was.h===h ? was.tries + 1 : 1 };
    QK_F.set(id, f);
    qkTook(id, true);
    if(why==='moves'){ qkPut('f', f); return; }
    QK.hang.push({ f, was });
    if(QK.hang.length < 3) return;
    QK.hang.forEach(x=>{ if(x.was) QK_F.set(x.f.k, x.was); else QK_F.delete(x.f.k); });
    QK.hang = []; QK.todo = null;
    QK.dead = 'run'; QK.deadAt = Date.now(); QK.deadN++;
    qkDrop(); qkQuit();
    qkStatus();
  }
  // On pressed: what the engine couldn't do is tried again
  function qkForgive(){
    QK.hang = [];
    QK_F.forEach((f, k)=>{ if(f.why!=='moves'){ QK_F.delete(k); qkPut('f', k, true); } });
    QK.todo = null;
  }
  // ---- when it may run: '' or why not ----
  // an automatic review that is due and may start comes first
  function qkReviewDue(){ return (!!HRA.cur && !HRA.paused) || HRA.starting || (HRA_ON && !HRA.paused && !HRA.dead && HRA.visit < HRA_BUDGET[hraClass()].games && !!hraNext()); }
  function qkBlock(){
    if(!qkOn()) return 'off';
    if(QK.dead || HRA.dead) return 'dead';
    if(QK.paused) return 'paused';
    if(QK.full) return 'full';
    if(qsHold()) return 'sync';          // this visit's first read of what the other devices scored, when one is due (qs*)
    const b = hraBusy();
    if(b) return b;
    if(currentView==='play-puzzle') return 'view';          // a puzzle
    return qkReviewDue() || QK.other || hroDue() ? 'reviews' : '';          // (and the best moves for older reviews, asked for: hro*)
  }
  function qkTick(now){
    if(QK.dead && QK.dead!=='no' && QK.dead!=='crash' && QK.deadN <= 3 && now - QK.deadAt > QK_DEAD){ QK.dead = ''; QK.plain = false; }
    if((QK.other || (QK.cur && !QK.held)) && now - QK.otherAt >= QK_OTHER){ QK.otherAt = now; qkOther(); }
    const why = qkBlock();
    QK.why = why;
    // a game noticed on Lichess: is it over? (the reviewer asks only while it has a game to review itself)
    if(why==='game' && !olBusy() && nowPlayingGame && hraLiveDue(30000) && (QK.cur || qkTodo().list.length || ahcTodo().list.length || bfcTodo().list.length)) hraLive();
    if(why){ QK.clear = 0; qkHold(); } else if(!QK.clear) QK.clear = now;
    if(QK.cur && (why==='off' || why==='dead' || why==='full' || qkSettled(QK.cur))) qkDrop();
    const left = QK.visit < QK_BUDGET[hraClass()].games;
    if(!why && now - QK.clear >= HRA_CLEAR){
      if(QK.cur){
        if(QK.held && !QK.asking){
          if(HRA.live || hraLiveDue(QK_LIVE)) hraLive();          // (a game started elsewhere? then it goes on with the next tick)
          else { QK.asking = true; qkLead().then(ok=>{ QK.asking = false; if(!QK.cur) return; if(!ok){ if(!QK.other) qkDrop(); } else if(!qkBlock()){ QK.held = false; QK.idle = Date.now(); qkMark(true); qkDrive(); } else qkUnlead(); }); }
        }
      } else if(!QK.starting && now >= QK.rest && now - HRA.boot >= QK_BOOT && now - HRA.input >= HRA_IDLE && left) qkStart();
    }
    if(QK.eng && (!QK.cur || QK.held) && now - QK.idle > (why==='off' || why==='dead' || why==='full' ? 0 : HRA_KEEP)) qkQuit();
    if(QK_UNLEAD && !QK.cur && !QK.starting && !QK.asking && (why || !left || (!qkTodo().list.length && !ahcTodo().list.length && !bfcTodo().list.length))) qkUnlead();
  }
  // something else of the engine's starts now: at once (hraNudge, the automatic review's start)
  function qkNudge(){
    if(!QK.eng) return;
    QK.clear = 0;
    if(QK.cur && !QK.held){ QK.why = 'engine'; qkHold(); }
    if(hraTouch()) qkQuit();
  }
  function qkHold(){
    if(QK.held) return;
    QK.held = true; QK.idle = Date.now();
    qkUnlead(); qkMark(false);
    const E = QK.eng;
    if(E && E.searching) qkStop(E);
    if(hraTouch()) qkQuit();
  }
  // scored (or reviewed) meanwhile: in another tab, by the Review button, from another device
  function qkSettled(J){ if(J.kind==='m') return ahcSettled(J); if(J.kind==='b') return bfcSettled(J); const r = QK_DB.get(J.id); return (!!r && r.h===J.h && r.n===J.n) || HRS.has(J.id+'.'+J.h); }
  function qkDrop(){
    const J = QK.cur;
    if(!J) return;
    QK.cur = null; QK.idle = Date.now();
    qkUnlead(); qkMark(false);
    if(QK.eng && QK.eng.searching) qkStop(QK.eng);
    if(qkSettled(J)) QK.todo = null;
  }
  // not plugged in, where the browser says so (Chrome; Safari doesn't)
  async function qkUnplugged(){ try{ if(navigator.getBattery){ const x = await navigator.getBattery(); return !!x && !x.charging; } }catch(e){} return false; }
  async function qkStart(){
    QK.starting = true;
    try{
      await Promise.race([qkLoad(), pdbNap(QK_OPEN)]);
      if(!QK_LOADED){ QK.rest = Date.now() + 15000; return; }          // the store hasn't answered: nothing is scored that may be in it
      if(!AHC.loaded) ahcLoad();
      if(!BFC.loaded) bfcLoad();          // (the checks of the ?? (bfc*): the same)          // (the moments' store: until it is read, no game's moments are checked again)
      if(QK.full || (!qkTodo().list.length && !ahcTodo().list.length && !bfcTodo().list.length)){ QK.rest = Date.now() + 5000; return; }
      if(QK_DB.size >= QK_MAX){ QK.full = 'max'; return; }
      if(!QK.done && !QK.mark && qkMarks() >= 3){ QK.dead = 'crash'; return; }
      if(!(await hraPower())){ QK.rest = Date.now() + 15000; return; }
      if(!(await qkLead())){ QK.rest = Date.now() + 5000; return; }
      if(hraLiveDue(QK_LIVE)) await hraLive();
      QK.slow = hraClass()!=='mac' || await qkUnplugged();
      if(qkBlock()) return;
      const mx = ahcTodo().list[0];          // a game's moments first (ahc*: right after its quick scores, and the reviewed games)
      if(mx){ await ahcStart(mx); return; }
      const bx = bfcTodo().list[0];          // then the ?? of the games with a review or Lichess's analysis (bfc*), newest first
      if(bx){ await bfcStart(bx); return; }
      const x = qkTodo().list[0];
      if(!x) return;
      const sig = hraSigOf(x.g);
      let T = null;
      try{ T = await hraTree(x.g); }catch(e){ T = null; }
      if(!T || T.main.length!==sig.n){ qkFail(x.g, 'moves'); return; }
      if(qkBlock()) return;
      QK.cur = { g:x.g, id:x.id, h:sig.h, n:sig.n, P:[T.root].concat(T.main), S:new Array(sig.n + 1).fill(null), i:sig.n, loops:0, ms:0, np:0 };
      QK.held = false; QK.idle = Date.now();
      qkMark(true);
      qkDrive();
    }catch(e){ QK.rest = Date.now() + 5000; }
    finally{ QK.starting = false; }
  }
  // ---- its Stockfish ----
  function qkQuit(){
    const E = QK.eng;
    QK.eng = null;
    if(!E) return;
    E.st = 'gone';
    clearTimeout(E.t1); clearTimeout(E.t2); clearTimeout(E.ts); clearTimeout(E.dog);
    try{ E.w.postMessage('quit'); }catch(e){}
    try{ E.w.terminate(); }catch(e){}
  }
  function qkPost(E, c){ try{ E.w.postMessage(c); }catch(e){} }
  function qkEngDead(E){
    if(QK.eng!==E) return;
    const was = E.st;
    qkQuit();
    if(was!=='ready' && !QK.plain){ QK.plain = true; qkDrive(); return; }          // without its loader: the engine's own file
    if(was!=='ready'){ QK.dead = 'boot'; QK.deadAt = Date.now(); QK.deadN++; qkDrop(); }          // it didn't start: tried again in 10 minutes, three times
    else if(QK.cur){ const J = QK.cur; qkDrop(); qkFailJ(J, 'engine'); QK.rest = Date.now() + 5000; }
    qkStatus();
  }
  function qkBootEng(){
    if(hraTouch() && HRA.eng) hraQuit();                 // one Stockfish's memory on a tablet
    if(hraTouch() && hve.state==='ready' && !hve.searching && !hvViewActive()) hve.quit();
    let w;
    try{ w = new Worker(QK.plain ? hvSfUrl() : new URL('stockfish/quick-1.js', document.baseURI)); }catch(e){ QK.dead = 'no'; qkDrop(); return null; }          // (a loader whose pauses cost no 4 ms: quick-1.js)
    const E = { w, st:'loading', fen:'', searching:false, stopping:false, job:null, sync:false, uci:false, last:null, goAt:0, t1:0, t2:0, ts:0, dog:0 };
    QK.eng = E;
    w.onmessage = (e)=> qkMsg(E, String(e.data));
    w.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} qkEngDead(E); };
    w.onmessageerror = ()=> qkEngDead(E);
    E.t1 = setTimeout(()=>{ if(!E.uci) qkEngDead(E); }, 20000);
    E.t2 = setTimeout(()=>{ if(E.st==='loading') qkEngDead(E); }, HVE_LOAD_MS);
    qkPost(E, 'uci');
    return E;
  }
  function qkStop(E){
    E.stopping = true;
    qkPost(E, 'stop');
    clearTimeout(E.ts);
    let n = 0;
    const again = ()=>{ if(!E.searching || E.st==='gone' || ++n > 40) return; qkPost(E, 'stop'); E.ts = setTimeout(again, 250); };
    E.ts = setTimeout(again, 250);                       // a stop lost in the same breath as its go (hveSendStop)
    qkDog(E, HRA_ACK);
  }
  // an answer that never comes: a new worker goes on from this position; three times at one position and the game waits a day
  function qkDog(E, ms){
    clearTimeout(E.dog);
    E.dog = setTimeout(()=>{
      if(QK.eng!==E || !(E.searching || E.sync)) return;
      const J = QK.cur, held = QK.held;
      qkQuit();
      if(!J || held) return;
      if(++J.loops >= 3){ qkDrop(); qkFailJ(J, 'stuck'); QK.rest = Date.now() + 5000; return; }
      qkDrive();
    }, ms);
  }
  function qkMsg(E, line){
    if(QK.eng!==E) return;
    if(line==='uciok'){
      E.uci = true;
      clearTimeout(E.t1);
      qkPost(E, 'setoption name MultiPV value 1');
      qkPost(E, 'setoption name Use NNUE value true');
      qkPost(E, 'isready');
      return;
    }
    if(line==='readyok'){
      if(E.st==='loading'){ E.st = 'ready'; clearTimeout(E.t2); }
      E.sync = false;
      if(!E.searching) clearTimeout(E.dog);
      qkDrive();
      return;
    }
    if(line.indexOf('bestmove')===0){
      const nat = !E.stopping, J = QK.cur;
      E.searching = false; E.stopping = false;
      clearTimeout(E.ts); clearTimeout(E.dog);
      if(J && J.kind==='m'){ if(nat && E.job===J) ahcGot(J, E); else E.ah = null; qkDrive(); return; }
      if(J && J.kind==='b'){ if(nat && E.job===J) bfcGot(J, E); else E.bf = null; qkDrive(); return; }          // a ??'s search (bfc*)          // a moment's search (ahc*)
      if(nat && J && E.job===J && J.P[J.i] && E.fen===J.P[J.i].fen){
        if(E.last){ J.S[J.i--] = E.last; J.loops = 0; J.ms += Date.now() - E.goAt; J.np++; }
        else if(++J.loops >= 3){ qkDrop(); qkFail(J.g, 'stuck'); QK.rest = Date.now() + 5000; return; }          // no score, three times
      }
      qkDrive();
      return;
    }
    if(!E.searching || E.sync || line.indexOf('info ')!==0 || line.indexOf(' pv ') < 0 || /\b(?:lower|upper)bound\b/.test(line)) return;
    if(E.bf){ bfcInfo(E, line); return; }
    if(E.ah){ ahcInfo(E, line); return; }
    const x = hveParse(line, E.fen);
    if(x && x.multipv===1) E.last = x.score;
  }
  // the next position for the engine (one that's over is scored off the board, as a review does), or the game is done
  function qkDrive(){
    const J = QK.cur;
    if(!J || QK.held) return;
    const E = QK.eng || qkBootEng();
    if(!E || E.st!=='ready' || E.sync || E.searching) return;
    if(E.job!==J){ E.job = J; E.sync = true; qkPost(E, 'ucinewgame'); qkPost(E, 'isready'); qkDog(E, HRA_ACK); return; }
    if(J.kind==='m'){ ahcDrive(J, E); return; }
    if(J.kind==='b'){ bfcDrive(J, E); return; }
    if((E.mpv || 1)!==1){ qkPost(E, 'setoption name MultiPV value 1'); E.mpv = 1; }
    try{ for(let t; J.i >= 0 && (t = hvTerminal(J.P[J.i])); J.i--) J.S[J.i] = t.score; }catch(e){ qkDrop(); qkFail(J.g, 'moves'); return; }
    if(J.i < 0){ qkEnd(J); return; }
    E.fen = J.P[J.i].fen; E.last = null; E.searching = true; E.stopping = false; E.goAt = Date.now();
    qkPost(E, 'position fen '+E.fen);
    qkPost(E, 'go nodes '+QK_NODES);
    qkDog(E, QK_DOG);
  }
  function qkEnd(J){
    const rest = Math.max(QK_BUDGET[hraClass()].rest, QK.slow ? J.ms : 0);          // (a tablet, or unplugged: half the time)
    QK.cur = null; QK.idle = Date.now();
    QK.rest = Date.now() + rest;
    QK.visit++; QK.done++; QK.deadN = 0;
    qkUnmark();
    QK.hang.forEach(x=> qkPut('f', x.f)); QK.hang = [];          // the engine works: those were the games'
    const ms = J.np ? J.ms / J.np : 0;          // the engine's own time, whatever it waited for in between
    if(ms > 5 && ms < 20000){ QK.ms = QK.msN ? (QK.ms*Math.min(QK.msN, 20) + ms) / (Math.min(QK.msN, 20) + 1) : ms; QK.msN++; }
    const rec = { k:J.id, h:J.h, n:J.n, v:QK_V, nd:QK_NODES, at:Date.now(), s:J.S.map(qkChr).join('') };
    if(QK_F.has(J.id)) QK_F.delete(J.id);
    QK_DB.set(J.id, rec);
    qkTook(J.id, false);
    qkPut('g', rec).then(ok=>{
      if(ok){ QK.bad = 0; if(QK_BC) try{ QK_BC.postMessage({ put:rec }); }catch(e){} return; }
      if(QK_DB.get(J.id)===rec) QK_DB.delete(J.id);          // not kept: not counted
      QK.todo = null;
      QK.bad++;
      if(QK.bad >= 2){ QK.full = 'room'; qkDrop(); qkStatus(); }          // twice in a row: no room: it stops for this visit
    });
    qkNews();
    qkStatus();
    setTimeout(()=>{ if(!QK.cur && !QK.starting && !document.hidden) qkTick(Date.now()); }, rest + 20);          // (the next one at once, not with the next tick)
  }
  // new scores, for the cards that read them (gevVer, gevOnNews): at most every 30 s, and once the last game is done
  function qkNews(now){
    const go = ()=>{ QK.newsT = 0; QK.newsAt = Date.now(); QK_VER++; QK_LS.forEach(f=>{ try{ f(); }catch(e){} }); };
    if(now || !qkTodo().list.length){ clearTimeout(QK.newsT); go(); return; }
    if(!QK.newsT) QK.newsT = setTimeout(go, Math.max(0, QK_NEWS - (Date.now() - QK.newsAt)));
  }
  // ---- Settings ----
  function qkText(){
    const T = qkTodo(), H = ahcTodo(), B = bfcTodo(), N = (x)=> x.toLocaleString('en-US'), J = QK.cur;
    if(QK.dead==='crash') return 'Stopped: the page closed three times while it scored. Press On to try again.';
    if(QK.dead || HRA.dead) return 'Stockfish can\u2019t run here.';
    if(!QK_LOADED) return QK_LOADP ? (Date.now() - QK_LOADT > QK_OPEN ? 'Waiting for this device\u2019s storage.' : '') : !qkOn() ? 'Off.' : QK.why==='game' ? 'Waiting: a game is on.' : 'Starts after the reviews.';
    if(!T.all && !H.all && !B.all) return !GH_STATE.games.length && !(ghCcUp() && ccGames().length) ? 'Open Game History to start.' : 'No rapid or blitz games without a review.';
    const c = (T.all ? 'Quick scores: '+N(T.done)+' of '+N(T.all)+(T.all===1 ? ' game.' : ' games.')+(T.failed ? ' '+N(T.failed)+' couldn\u2019t be scored.' : '') : '')
      +(H.all ? (T.all ? ' ' : '')+'How you got ahead: '+N(H.done)+' of '+N(H.all)+(H.all===1 ? ' game' : ' games')+' checked.' : '')          // (ahc*, the same job)
      +(B.all ? (T.all || H.all ? ' ' : '')+'Blunder Forensics: '+N(B.done)+' of '+N(B.all)+(B.all===1 ? ' game' : ' games')+' checked.' : '');          // (bfc*, the same job)
    if(!qkOn()) return 'Off. '+c;
    if(!T.list.length && !H.list.length && !B.list.length) return c;
    if(QK.full) return c+(QK.full==='db' ? ' This browser can\u2019t keep them.' : QK.full==='max' ? ' That\u2019s all this device keeps.' : ' No room on this device for more.');
    if(QK.paused) return 'Paused. '+c;
    const why = QK.why;
    if(why==='game') return c+' Waiting: a game is on.';
    if(why==='hidden') return c+' Waits while this page is in the background.';
    if(why==='engine') return c+' Waiting: the engine is in use.';
    if(why==='reviews') return c+' Waiting: reviews come first.';
    if(why==='sync') return c+' Waiting: reading what your other devices scored.';
    if(why==='view') return c+' Waiting: it goes on when you leave this screen.';
    if(HRA.bat) return c+' Waiting: battery under '+Math.round(HRA.bat*100)+'%.';
    if(HRA.save) return c+' Waiting for the engine\u2019s download.';
    if(!J && QK.visit >= QK_BUDGET[hraClass()].games) return c+' The rest next time (to save battery).';
    return c+' '+qkTime(T, H, B)+'.';
  }
  // the time left, in quick-score positions (12,000 nodes each): the games to score, the checks that follow them (AHC_EST of a game's
  // positions, measured on the user's archive) and the checks of the games already scored (ahcLeft)
  function qkTime(T, H, B){
    let p = 0;
    T.list.forEach(x=>{ p += (gaPlies(x.g) + 1) * (1 + AHC_EST); });
    if(H) p += ahcLeft(H);
    if(B) p += bfcLeft(B);
    const m = (p * (QK.ms || 130) * (QK.slow ? 2 : 1) + (QK.slow ? 0 : (T.list.length + (H ? H.list.length : 0) + (B ? B.list.length : 0)) * QK_BUDGET[hraClass()].rest)) / 60000;
    if(m < 1.5) return 'About a minute left';
    if(m < 55) return 'About '+Math.round(m)+' minutes left';
    const h = Math.max(1, Math.round(m / 60));
    return 'About '+(h===1 ? 'an hour' : h.toLocaleString('en-US')+' hours')+' left, while the app is open';
  }
  function qkStatus(now){
    const ov = document.getElementById('settings-overlay'), el = document.getElementById('qk-status'), box = document.getElementById('qk-box');
    if(!el || !ov || !ov.classList.contains('active')) return;
    const able = qkAble();
    if(box.hidden!==!able) box.hidden = !able;
    if(!able) return;
    if(!now && Date.now() - QK.drawn < 5000){ if(!QK.drawT) QK.drawT = setTimeout(()=>{ QK.drawT = 0; qkStatus(); }, 5000 - (Date.now() - QK.drawn)); return; }
    QK.drawn = Date.now();
    if(!QK_LOADED && qkOn() && !QK_LOADP) qkLoad().then(()=>{ if(QK_LOADED) qkStatus(true); });
    let t = '';
    try{ t = qkText(); }catch(e){ t = ''; }
    if(el.textContent!==t) el.textContent = t;
    const on = qkOn(), p = document.getElementById('qk-pause');
    document.querySelectorAll('#qk-row .toggle').forEach(b=>{ const a = (b.dataset.val==='on')===on; b.classList.toggle('active', a); b.setAttribute('aria-pressed', a ? 'true' : 'false'); });
    p.hidden = !on || QK.full || !!QK.dead || (!QK.paused && !QK.cur && ((!qkTodo().list.length && !ahcTodo().list.length && !bfcTodo().list.length) || QK.visit >= QK_BUDGET[hraClass()].games));
    p.textContent = QK.paused ? 'Resume' : 'Pause';
  }
  (function qkInit(){
    const row = document.getElementById('qk-row');
    if(!row) return;
    row.addEventListener('click', (e)=>{
      const b = e.target.closest('.toggle');
      if(!b) return;
      QK_SET = b.dataset.val==='on' ? 'on' : 'off';
      if(QK_SET==='on'){ QK.paused = false; if(QK.full!=='db') QK.full = ''; QK.bad = 0; QK.dead = ''; QK.deadN = 0; qkUnmark(); qkLoad().then(qkForgive); }
      try{ localStorage.setItem(QK_KEY, QK_SET); }catch(x){}
      hraTick();
      qkStatus(true);
    });
    document.getElementById('qk-pause').addEventListener('click', ()=>{ QK.paused = !QK.paused; hraTick(); qkStatus(true); });
    document.addEventListener('visibilitychange', ()=>{ if(document.hidden) qkMark(false); else if(HRA.hid && Date.now() - HRA.hid > 1800e3) QK.visit = 0; });
    window.addEventListener('pagehide', ()=> qkMark(false));
  })();

