  /* ---- Puzzles: the search (build step 5; spec 7, 9, 13.4-13.5). A job kind of its own ('z') inside ojRun: one worker,
     one loop, the gate checked between engine calls; it runs only while the Puzzles tab is on screen, the page is visible
     and the switch is on. The work: the tab's scope (site tab, Filters, Date) newest first in blocks (lost, drawn, won in
     each), then the rest of your games. Inside a game: one replay in slices, the rules' mates in 1, then gzGame's requests
     (the scan, the checks, the line) one at a time over hve.multi; every search fresh, so a game stopped halfway resumes
     from memory (GZ.run, by id and hash) with the same scores. A finished game goes to IndexedDB in one transaction
     (wavyChessPrepGamePuzzles v1: g the game records, p the items by fen4, a the attempts, m the device's own: its tag and
     the measured speed); without IndexedDB everything stays in memory for the visit ("Kept for this visit only."). The
     rules' mates in 1 need no engine: they are listed at once (gzRulesKick), in every game, until the engine's own look
     replaces them ---- */
  // GZ_TR (Train it, 2026-12-20): the store was read for Train it alone. Until the Puzzles tab or Analytics asks for it (the three
  // places that read it before Train it), Settings' line and Analytics' Practice links read it as not read yet, as before Train it
  var GZ_DBN = 'wavyChessPrepGamePuzzles', GZ_IDBP = null, GZ_LOADED = false, GZ_LOADING = false, GZ_MEM = false, GZ_TR = false;
  var GZ_FAIL = new Set(), GZ_RJOB = null, GZ_H = new WeakMap();
  var GZ_BLOCK = 50, GZ_BLOCK_T = 20;                  // a block of the queue: 50 games, 20 on a touch screen (heat, battery)
  function gzIdb(){
    return GZ_IDBP || (GZ_IDBP = new Promise((res)=>{
      let done = false;
      const fin = (db)=>{ if(done){ if(db) try{ db.close(); }catch(e){} return; } done = true; res(db); };
      try{
        if(typeof indexedDB==='undefined' || !indexedDB || typeof indexedDB.open!=='function'){ fin(null); return; }
        setTimeout(()=> fin(null), MM_IDB_MS);         // a store that never answers: in memory for the visit
        const q = indexedDB.open(GZ_DBN, 1);
        q.onupgradeneeded = ()=>{
          try{
            const db = q.result;
            [['g', 'id'], ['p', 'f'], ['a', 'f'], ['m', 'k']].forEach(([n, k])=>{ if(!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath:k }); });
          }catch(e){}
        };
        q.onsuccess = ()=>{
          try{
            const db = q.result;
            // a later build opening a newer version (another tab): let go at once, so it's never blocked, and go on in memory
            db.onversionchange = ()=>{ try{ db.close(); }catch(e){} GZ_IDBP = null; gzLost(); };
            fin(db);
          }catch(e){ fin(null); }
        };
        q.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} fin(null); };
        q.onblocked = ()=> fin(null);
      }catch(e){ fin(null); }
    }));
  }
  // the store can't keep what's new (a write aborted, a full disk, a newer version elsewhere): the visit goes on in memory, and
  // the source card and Settings say "Kept for this visit only."
  function gzLost(){ if(GZ_MEM) return; GZ_MEM = true; gzStatus(); gzSoon(true); }
  // everything kept, read once (one getAll a store); the device tag made the first time
  function gzLoad(){
    try{ trLoad(); }catch(e){}          // (Train it, stage 2) its records read with the answers, so Find the plan's door finds a board's record (R2, trFtp); never in Repertoire Lab
    try{ if(GZ_ON && gzOn()) seReady(); }catch(e){}       // (See it coming, the tab on screen) Blunder Forensics' kept checks read in beside this: the search finds them there from its first step
    if(GZ_LOADED || GZ_LOADING) return;
    GZ_LOADING = true;
    gzIdb().then(db=> new Promise(res=>{
      if(!db){ GZ_MEM = true; return res(); }
      try{
        const tx = db.transaction(['g', 'p', 'a', 'm']);
        const all = (n, f)=>{ const q = tx.objectStore(n).getAll(); q.onsuccess = ()=>{ (q.result || []).forEach(r=>{ try{ f(r); }catch(e){} }); }; };
        all('g', r=>{ if(!r || !r.id || typeof r.h!=='string') return; const k = /^[kds]:/.test(r.id) ? r.id.charAt(0) : '', M = k==='d' ? DI.G : k==='s' ? SE.G : k ? GK.G : GZ.G, id = String(r.id).slice(k ? 2 : 0); if(!M.has(id)) M.set(id, r); });      // 'k:': the two newer kinds; 'd:' Defensive Intelligence; 's:' See it coming
        all('p', r=>{ const M = r && /^d:/.test(r.f) ? DI.P : r && /^s:/.test(r.f) ? SE.P : GZ.P; if(r && typeof r.f==='string' && Array.isArray(r.games) && !M.has(r.f)) M.set(r.f, r); });
        all('a', r=>{ if(r && typeof r.f==='string' && !GZ.A.has(r.f)) GZ.A.set(r.f, r); });
        all('m', r=>{ if(r && r.k) GZ.M[r.k] = r; });
        tx.oncomplete = ()=> res();
        tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} GZ_MEM = true; res(); };
        tx.onabort = ()=>{ GZ_MEM = true; res(); };
      }catch(e){ GZ_MEM = true; res(); }
    })).catch(()=>{ GZ_MEM = true; }).then(()=>{
      GZ_LOADED = true; GZ_LOADING = false;
      if(!GZ.M.dv || typeof GZ.M.dv.v!=='string'){ GZ.M.dv = { k:'dv', v:gzDevTag() }; gzPut({ m:[GZ.M.dv] }); }
      if(GZ.M.sp && GZ.M.sp.ms > 0) GZ.sp = { n:Number(GZ.M.sp.n) || 0, ms:Number(GZ.M.sp.ms) || 0 };
      GZ_FV++;
      gzStatus();
      if(currentView==='history' && gzOn()){ ghRender(); ojEnsure(); }
    });
  }
  function gzDevTag(){ let t = ''; for(let i = 0; i < 4; i++) t += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]; return t; }
  // one transaction: game records, items (a deleted one by its fen4), attempts, the device's own; every call in try/catch
  function gzPut(o){
    if(GZ_MEM) return;
    gzIdb().then(db=>{
      if(!db){ if(!GZ_MEM){ GZ_MEM = true; gzStatus(); } return; }
      try{
        const tx = db.transaction(['g', 'p', 'a', 'm'], 'readwrite');
        tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} const er = e && e.target && e.target.error; if(!er || er.name!=='ConstraintError') gzLost(); };
        tx.onabort = ()=> gzLost();
        const st = (n)=> tx.objectStore(n);
        (o.g || []).forEach(r=> st('g').put(r));
        (o.p || []).forEach(r=> st('p').put(r));
        (o.del || []).forEach(f=> st('p').delete(f));
        (o.a || []).forEach(r=> st('a').put(r));
        (o.m || []).forEach(r=> st('m').put(r));
      }catch(e){}
    }).catch(()=>{});
  }
  // your side of a game, and the record's hash of it (your side and the moves: new moves or another account look again)
  function gzMeOf(g, u){ return ghMyColor(g, u)==='white' ? 'w' : 'b'; }
  function gzH(g, me){
    const mv = g.moves, c = GZ_H.get(g);
    if(c && c[0]===mv && c[1]===me) return c[2];
    const h = gnFnv(me+'|'+gaToks(g).join(' '));
    GZ_H.set(g, [mv, me, h]);
    return h;
  }
  // looked at by the engine: a full record (not the rules' own) for these moves and this scan
  function gzLookedG(g, u){
    const r = GZ.G.get(String(g.id));
    return !!r && !r.r && r.sv===GZ_SV && r.h===gzH(g, gzMeOf(g, u));
  }
  // what a game needs (spec 9.6): 'look' (never looked at, the rules' own record only, new moves or another account, a new
  // scan version: the whole look), 'again' (a new rules version: candidates and checks from the series kept, no scan), or ''
  function gzWorkOf(g, u){
    const id = String(g.id);
    if(GZ_FAIL.has(id)) return '';
    const r = GZ.G.get(id);
    if(!r || r.r || r.sv!==GZ_SV || r.h!==gzH(g, gzMeOf(g, u))) return 'look';
    return r.v!==GZ_V && !r.bad ? 'again' : '';
  }
  // the tab's scope (gzModel's: the site tab, the Filters with Variant, the CLAMP chip and Analytics' key not used, the Date)
  function gzScope(u){
    const F = GH_FILTERS, f0 = Object.assign({}, F, { ck:'', variant:'', ga:'', date:'' }), from = gaFrom(F.date || '', gaNow());
    return ghBaseList().filter(g=> gzInBase(g) && ghMatch(g, u, f0) && (Number(g.createdAt) || 0) >= from);
  }
  // what the queue depends on: the site tab, the Filters, the hour, the games loaded, the account
  function gzQKey(){ return [GH_UI.site, JSON.stringify(GH_FILTERS), gaNow(), GH_STATE.games.length, ghCcUp() ? ccGames().length : 0, ghMe() || ''].join('|'); }
  function gzBlockN(){ let t = false; try{ t = (navigator.maxTouchPoints || 0) > 1 || matchMedia('(pointer:coarse)').matches; }catch(e){} return t ? GZ_BLOCK_T : GZ_BLOCK; }
  // the order of work (spec 9.4): the scope, newest first, in blocks; in a block the games you lost, then drew, then won,
  // newest first in each (a reviewed game or one Lichess analyzed is just quicker: checks only); then the rest of your games
  // the same way. Each entry: { g, i (its place in its block, from 1), n (the block's size) }
  function gzQueue(){
    const u = ghMe(), N = gzBlockN(), rk = { loss:0, draw:1, win:2 }, out = [];
    const by = (a, b)=> b.t - a.t;
    const sc = gzScope(u), ids = new Set(sc.map(g=> String(g.id)));
    const blocks = (G)=>{
      const L = G.map(g=> ({ g, t:Number(g.createdAt) || 0, r:rk[ghGameResult(g, u)] || 0 })).sort(by);
      for(let i = 0; i < L.length; i += N){
        const B = L.slice(i, i + N).sort((a, b)=> (a.r - b.r) || by(a, b));
        B.forEach((x, j)=> out.push({ g:x.g, i:j + 1, n:B.length }));
      }
    };
    blocks(sc);
    blocks(ghBaseList('all').filter(g=> gzInBase(g) && !ids.has(String(g.id))));
    return out;
  }
  // games left to look at (the gate asks between engine calls: kept until the games, the Filters or the store change)
  function gzHasWork(){
    const u = ghMe();
    if(GZ.cur && gzWorkOf(GZ.cur.g, u)) return true;
    if(GK.cur && gkWorkOf(GK.cur.g, u)) return true;
    if(DI.cur && diWorkOf(DI.cur.g, u)) return true;
    if(seHas(u)) return true;                                     // See it coming: its own answer (seKey), outside the one kept below
    const k = gzQKey()+'|'+GZ_FV+'|'+GZ_FAIL.size+'|'+GZ_V+'|'+GZ_SV+'|'+GK_FAIL.size+'|'+GK_V+'|'+(gkReady() ? 1 : 0)+'|'+gevVer()+'|'+DI_FAIL.size+'|'+DI_V;
    if(GZ.hw && GZ.hw[0]===k) return GZ.hw[1];
    const has = ghBaseList('all').some(g=> gzInBase(g) && (!!gzWorkOf(g, u) || !!gkWorkOf(g, u) || !!diWorkOf(g, u)));
    GZ.hw = [k, has];
    return has;
  }
  // the next game's run (kept in GZ.run by id and hash: a game stopped halfway goes on where it was)
  function gzPick(job){
    const k = gzQKey(), u = ghMe();
    if(!job.Q || job.qk!==k){ job.Q = gzQueue(); job.qk = k; job.qi = 0; }
    while(job.qi < job.Q.length){
      const x = job.Q[job.qi], nd = gzWorkOf(x.g, u);
      if(!nd){ job.qi++; continue; }
      job.at = x;
      const me = gzMeOf(x.g, u), h = gzH(x.g, me), key = String(x.g.id)+'|'+h;
      let R = GZ.run.get(key);
      if(!R){
        R = { key, id:String(x.g.id), g:x.g, me, h, A:null, mm:null, mmw:null, gen:null, res:null, fails:0, nulls:0, revs:job.revs, series:null, at:x };
        const r = GZ.G.get(R.id);
        if(nd==='again' && r && typeof r.s==='string' && r.s) R.series = { src:r.src, S:gzDecS(r.s) };      // GZ_V: no scan
        GZ.run.set(key, R);
        if(GZ.run.size > 12) GZ.run.delete(GZ.run.keys().next().value);
      }
      R.g = x.g; R.at = x;
      return R;
    }
    return null;
  }
  // the rules' check for the run: gaMmKick's record, else the same check over the replay, in slices
  function gzMmFor(R, until){
    if(R.mm) return true;
    const r = gaMmOf(R.g, R.me);
    if(r){ R.mm = r.bad ? [] : r.m; return true; }
    const A = R.A, P = A.P, M = R.mmw || (R.mmw = { p:1, m:[] });
    if(!A.ok){ R.mm = []; return true; }
    while(M.p <= A.n){
      const p = M.p++;
      if(((p % 2)===1)===(R.me==='w') && gaMates1(hvStateFromFen(P[p - 1].fen))) M.m.push([p, P[p].term==='mate' ? 1 : 0]);
      if(performance.now() > until) break;
    }
    if(M.p <= A.n) return false;
    R.mm = M.m;
    return true;
  }
  // the job's next step (spec 9.3): 'cpu' (a slice of main-thread work done), an engine request { fen, k, nodes, why }, or
  // null (nothing left)
  function gzNext(job){
    const u = ghMe();
    job.gk = null; job.di = null; job.se = null;
    if(seRecs(job)) return 'cpu';                 // See it coming's kept checks first, no engine: also in the middle of a game of these
    let R = GZ.cur;
    if(R && !gzWorkOf(R.g, u)){ GZ.run.delete(R.key); R = GZ.cur = null; }
    if(!R){
      const k = gkNext(job, false) || seNext(job, false) || diNext(job, false);      // Find the king move, Punish it, See it coming, Defensive Intelligence: a game of theirs between two of these, each in its share
      if(k) return k;
      R = GZ.cur = gzPick(job);
      if(!R) return gkNext(job, true) || seNext(job, true) || diNext(job, true);
      gzStatus(); gzCountLine();
      return 'cpu';                               // the pick (the queue, the status) in its own task; the replay in the next
    }
    if(R.at) job.at = R.at;
    if(!R.revs) R.revs = job.revs || ojRevs();
    const until = performance.now() + 8;
    if(!R.A || !R.A.done){ R.A = gzPositions(R.g, R.A, until); return 'cpu'; }
    if(!gzMmFor(R, until)) return 'cpu';
    if(!R.gen){
      try{ R.gen = gzGame(R.g, { me:R.me, pos:R.A, mm:R.mm, R:R.revs, series:R.series }); R.res = R.gen.next(); }catch(e){ R.res = null; }
      if(!R.res){ gzFail(R); return 'cpu'; }
    }
    if(R.res.done){ gzFinish(job, R); return 'cpu'; }
    return R.res.value;
  }
  // the engine's answer to the current run's request: into its generator; null (a stop, a newer search, the page hidden)
  // asks the same request again and isn't a failure; the watchdog or an answer with no line is, and twice leaves the game
  // for another visit (GZ_FAIL)
  function gzTake(job, a){
    if(job.gk) return gkTake(job, a);
    if(job.di) return diTake(job, a);
    if(job.se) return seTake(job, a);
    gkCredit(a); diCredit(a); seCredit(a);
    const R = GZ.cur;
    if(!R || !R.gen || !R.res || R.res.done) return;
    if(a && typeof a==='object' && Array.isArray(a.lines) && a.lines.length){
      R.fails = 0; R.nulls = 0;
      gzSpeed(a);
      try{ R.res = R.gen.next(a); }catch(e){ R.res = null; }
      if(!R.res){ gzFail(R); return; }
      if(R.res.done) gzFinish(job, R);
      return;
    }
    if(a==null && ++R.nulls < 6) return;
    R.nulls = 0;
    if(++R.fails >= 2) gzFail(R);
  }
  function gzFail(R){ GZ_FAIL.add(R.id); GZ.run.delete(R.key); if(GZ.cur===R) GZ.cur = null; gzStatus(); }
  function gzFinish(job, R){
    const out = R.res.value;
    GZ.run.delete(R.key);
    if(GZ.cur===R) GZ.cur = null;
    try{ job.found += gzStore(R.g, out, ghMe(), false); }catch(e){ gzFail(R); return; }      // (a save that fails: the game set aside for another visit, as Defensive Intelligence's; else it was searched again and again, 2026-12-01)
    job.games++;
    gzStatus(); gzCountLine(); gzSoon();
  }
  // a looked-at game into the store (spec 9.5, 9.6, 13.4): its record and its items merged by fen4. What it gave before (an
  // earlier look, or the rules' own) loses this game's entry first, and an item with no game left goes; attempts are never
  // deleted. One transaction. Returns how many listed kinds (Finish the job, Missed mate) it holds
  function gzStore(g, out, u, rules){
    const { rec, items } = gzRecords(g, out, u);
    if(rules) rec.r = 1;                       // the rules' own: the engine hasn't looked yet
    if(out.err) rec.bad = 1;                   // moves it couldn't read: nothing from this game
    const id = rec.id, old = GZ.G.get(id), touched = new Set(), del = new Set();
    ((old && old.k) || []).forEach(f=>{
      const it = GZ.P.get(f);
      if(!it || !Array.isArray(it.games)) return;
      const games = it.games.filter(G=> String(G.id)!==id);
      if(games.length===it.games.length) return;
      if(!games.length){ GZ.P.delete(f); del.add(f); touched.delete(f); return; }
      GZ.P.set(f, Object.assign({}, it, { games }));
      touched.add(f);
    });
    items.forEach(p=>{ gzMergeInto(GZ.P, p); touched.add(p.f); del.delete(p.f); });
    GZ.G.set(id, rec);
    GZ_FV++;
    const sp = GZ.sp.ms > 0 ? [{ k:'sp', n:Math.round(GZ.sp.n), ms:Math.round(GZ.sp.ms) }] : [];
    gzPut({ g:[rec], p:Array.from(touched).map(f=> GZ.P.get(f)).filter(Boolean), del:Array.from(del), m:sp });
    return items.filter(p=> p.kind==='job' || p.kind==='mate' || p.kind==='win').length;      // what the tab lists (R2: Win it again too)
  }
  // the measured speed (spec 9.1): the job's own searches, nodes over time (the newest ten minutes or so weigh most)
  function gzSpeed(a){
    const n = Number(a.nodes) || 0, ms = Number(a.ms) || 0;
    if(n <= 0 || ms <= 0) return;
    const S = GZ.sp;
    S.n += n; S.ms += ms;
    if(S.ms > 600000){ S.n /= 2; S.ms /= 2; }
  }
  function gzNps(){ const S = GZ.sp; return S.ms >= 1000 ? Math.round(S.n / S.ms) * 1000 : 0; }      // to the thousand, after a second of searching
  // ---- the rules' own (spec 9.4 step 1, 6.3): each game's mates in 1 that Chess Arcade's rules found (gaMmKick's records:
  // played, mated one move later or converted on the spot are not puzzles), listed at once with no engine (the hosted
  // Artifact, the switch off, a phone), at most 2 a game; its record says r:1, and the engine's own look replaces it. In
  // 8 ms slices while the Puzzles tab is on screen ----
  function gzRulesWant(){ return currentView==='history' && gzOn() && !document.hidden && GZ_LOADED && GA_MM_LOADED; }
  function gzRulesNeed(g, u, me){ const r = GZ.G.get(String(g.id)); return !r || r.h!==gzH(g, me) || (!!r.r && r.v!==GZ_V); }
  function gzRulesKick(){
    if(GZ_RJOB || !gzRulesWant()) return;
    const key = gzQKey()+'|'+GA_MM.size+'|'+GZ_V;
    if(GZ.rk===key) return;
    const u = ghMe(), job = GZ_RJOB = { list:null, i:0, u, key, A:null, me:'', mm:null, n:0 };
    const tick = ()=>{
      if(GZ_RJOB!==job) return;
      if(!gzRulesWant()){ GZ_RJOB = null; return; }          // picked up again by the next redraw of the tab
      if(!job.list){ try{ job.list = gzQueue().map(x=> x.g); }catch(e){ job.list = []; } setTimeout(tick, 0); return; }      // in a task of its own, never the redraw's
      const until = performance.now() + 8;
      while(job.i < job.list.length && performance.now() < until){
        const g = job.list[job.i];
        try{
          if(!job.A){
            const me = gzMeOf(g, u), r = gaMmOf(g, me);
            if(!r || r.bad || !r.m.some(x=> !x[1]) || !gzRulesNeed(g, u, me)){ job.i++; continue; }
            job.me = me; job.mm = r.m;
            job.A = gzPositions(g, null, until);
          } else job.A = gzPositions(g, job.A, until);
          if(!job.A.done) break;
          const A = job.A;
          job.A = null; job.i++;
          if(!A.ok || !gzRulesNeed(g, u, job.me)) continue;   // the engine looked at it meanwhile
          job.n += gzStore(g, gzRulesOut(g, job.me, A, job.mm, u), u, true);
        }catch(e){ job.A = null; job.i++; }                  // that game skipped: the pass goes on (the engine's look can still list it)
      }
      if(job.i < job.list.length){ setTimeout(tick, 0); return; }
      GZ_RJOB = null;
      GZ.rk = key;
      if(job.n) gzSoon();
      if(gzQKey()+'|'+GA_MM.size+'|'+GZ_V!==key) setTimeout(gzRulesKick, 0);      // more games checked meanwhile
    };
    setTimeout(tick, 0);
  }
  // a game's out (gzGame's shape) with only its rules' mates in 1, in move order, at most 2
  function gzRulesOut(g, me, A, mm, u){
    const J = { g, me, P:A.P, n:A.n, res:ghGameResult(g, u), S:[] };
    const items = gzRulesMates(J, mm).sort((a, b)=> a.q - b.q).filter((c, i, L)=> L.findIndex(y=> A.P[y.q].f===A.P[c.q].f)===i).slice(0, GZ_CAP.items)
      .map(c=> ({ q:c.q, f:A.P[c.q].f, fen:A.P[c.q].fen, gm:A.ucis[c.q], kind:'mate', n:1, src:'m', line:[c.mates[0]], mates:c.mates, rules:true, fl:'' }));
    return { id:String(g.id), me, n:A.n, ucis:A.ucis, src:'m', S:null, checks:0, items, res:J.res };
  }
  // the rules' check has news on the Puzzles tab (its scope read, its end, its store loaded): their items
  function gzMmNews(){ if(currentView==='history' && gzOn()) gzRulesKick(); }
  try{ document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) gzRulesKick(); }); }catch(e){}
  // background news on the tab (a game looked at, the rules' mates): drawn at most every 30 s, at once when the list was
  // empty (spec 9.8); ghRender cancels the timer, waits while a finger scrolls, and keeps the focus by data-fid
  function gzSoon(now){
    if(currentView!=='history' || !gzOn()) return;
    const empty = !GZ.model || !GZ.model.items.length;
    if(GZ_SOON && !now && !empty) return;
    const wait = now || empty ? 400 : Math.max(400, 30000 - (Date.now() - GZ_SOON_AT));
    clearTimeout(GZ_SOON);
    GZ_SOON = setTimeout(()=>{ GZ_SOON = 0; GZ_SOON_AT = Date.now(); if(currentView==='history' && gzOn()) ghRender(); }, wait);
  }
  // the count line's words now (while the search runs: "Looking for puzzles: game 12 of 50 ..."), its text only
  function gzCountLine(){
    if(currentView!=='history' || !gzOn() || !GZ.model) return;
    const el = document.getElementById('gh-count'), t = gzCountWords(GZ.model);
    if(el && el.textContent!==t) el.textContent = t;
  }
  // ---- Settings: the switch and how far the search has got (spec 9.1; worked out only while Settings is open) ----
  function gzStatus(){
    const el = document.getElementById('gz-status');
    if(!el) return;
    const row = document.getElementById('gz-row');
    if(row) row.querySelectorAll('.toggle').forEach(b=>{ const on = (b.dataset.val==='on')===GZ_ON; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const ov = document.getElementById('settings-overlay');
    if(!ov || !ov.classList.contains('active')) return;
    const t = gzStatusText();
    if(el.textContent!==t) el.textContent = t;
  }
  function gzStatusText(){
    const mem = GZ_MEM && !GZ_TR ? ' Kept for this visit only.' : '';
    if(OJ_NOENG) return 'Stockfish can\u2019t run here: mates in 1 only.'+mem;
    if(!GZ_LOADED || GZ_TR || !egReady()) return 'Open Game History\u2019s Puzzles tab to start.'+mem;
    const u = ghMe(), all = ghBaseList('all').filter(gzInBase);
    if(!all.length) return 'No games to look at yet.'+mem;
    let looked = 0, n = 0;
    all.forEach(g=>{ if(gzLookedG(g, u)) looked++; });
    const ids = new Set(all.map(g=> String(g.id))), lu = String(u || '').toLowerCase();      // this account's puzzles only
    GZ.P.forEach(it=>{ if(GZ_KW[it.kind] && !gkHid(it) && Array.isArray(it.games) && it.games.some(G=> ids.has(String(G.id)) || (!!G.u && G.u===lu))) n++; });
    const N = ghoN(all.length, 'game'), P = ghoN(n, 'puzzle');
    const J = OJ_JOB && OJ_JOB.kind==='z' ? OJ_JOB : null;
    if(J){
      const at = J.at ? 'game '+J.at.i.toLocaleString('en-US')+' of '+J.at.n.toLocaleString('en-US')+' \u00b7 ' : '', sp = gzNps();
      const F = (J.found || 0).toLocaleString('en-US')+' found so far';      // the same words as the tab's count line
      if(hve.state==='loading') return 'Looking: '+at+F+'. '+hvLoadingText()+mem;
      return 'Looking: '+at+F+(sp ? ' \u00b7 Stockfish 16 at '+sp.toLocaleString('en-US')+' nodes a second on this device' : '')+'.'+mem;
    }
    const k2 = gkStatus(all, looked)+diStatus(all)+seStatus(all);
    if(looked >= all.length) return 'All '+N+' looked at \u00b7 '+P+'.'+k2+mem;
    const of = looked.toLocaleString('en-US')+' of '+N+' looked at \u00b7 '+P;
    if(!GZ_ON) return 'Off: '+of+'.'+k2+mem;
    return of+'.'+k2+' The search runs while the Puzzles tab is open.'+mem;
  }
  (function(){
    const row = document.getElementById('gz-row');
    if(!row) return;
    row.addEventListener('click', (e)=>{
      const b = e.target.closest('.toggle');
      if(!b) return;
      GZ_ON = b.dataset.val==='on';
      if(GZ_ON) OJ_NOENG = false;                       // tried again
      try{ localStorage.setItem(GZ_ON_KEY, GZ_ON ? 'on' : 'off'); }catch(e2){}
      if(!GZ_ON){ if(OJ_JOB && OJ_JOB.kind==='z') ojStop(); } else ojEnsure();
      gzStatus();
      if(currentView==='history' && gzOn()) ghRender();          // the needs-you line and the empty state say it
    });
    const fab = document.getElementById('settings-fab');
    if(fab) fab.addEventListener('click', ()=> setTimeout(gzStatus, 0));
    gzStatus();
  })();
  // the screen kept on while the search runs with the Puzzles tab on screen (spec 9.7, the user's yes of 2026-11-21):
  // released when it stops, the tab is left or the page hides; every call in try/catch, a refusal ignored, nothing where
  // the API is missing
  function gzWakeSync(){
    const W = GZ.wl || (GZ.wl = { lock:null, asking:false });
    const want = !!(OJ_JOB && OJ_JOB.kind==='z' && currentView==='history' && gzOn() && !document.hidden);
    if(want && !W.lock && !W.asking){
      let api = null;
      try{ api = navigator.wakeLock; }catch(e){ api = null; }
      if(!api || typeof api.request!=='function') return;
      W.asking = true;
      let p = null;
      try{ p = api.request('screen'); }catch(e){ p = null; }
      Promise.resolve(p).then((l)=>{
        W.asking = false;
        if(!l) return;
        W.lock = l;
        try{ l.addEventListener('release', ()=>{ if(W.lock===l) W.lock = null; }); }catch(e){}
        gzWakeSync();                                    // stopped meanwhile: let it go
      }, ()=>{ W.asking = false; });
    } else if(!want && W.lock){
      const l = W.lock;
      W.lock = null;
      try{ Promise.resolve(l.release()).catch(()=>{}); }catch(e){}
    }
  }
