  /* ---- Train it's own positions (stage 2, 2026-12-21; SPEC 3.3-3.7, R2, R28): the Train it database (IndexedDB
     wavyChessPrepPlanTrain, version 1, its four stores made at once: p your records, g the look's rows by game, m this device's
     measures, o the outbox, which stage 3 fills), never opened in Repertoire Lab (trIdb); your records read into the runner items
     beside the masters (trLoad: TR.P, shown by trShown), written with the look's rows (trPut) and announced to the other windows
     (TR_BC { p:1 }: they read store p again); a database that can't be used keeps them in memory for the visit (TR.mem). Find the
     plan's door on a board with a record (trFtp, R2; trFtpWords, R28) is judged from the record, never by an engine. Your own
     position's game (gzOpenGame) comes back to the structure's page (the leave hook below) ---- */
  var TR_DBN = 'wavyChessPrepPlanTrain', TR_SYNC_LS = 'wavyChessPrepTrainSync', TR_NAME = 'Chess Arcade train positions', TR_TAG = 'atr1', TR_RULE_V = 1;
  var TR_GAP_MS = 600e3, TR_WRITE_MS = 600e3, TR_FRESH_MS = 7200e3, TR_DAY_MS = 72000e3, TR_TICK_MS = 60000, TR_BOOT_MS = 20000;          // (stage 3) the sync's times (SPEC 3.7, 10)
  var TR_BC = null, TR_IDBP = null;          // the BroadcastChannel (named TR_DBN; stage 3 adds { a:[f...] }); the open database (a promise)
  // the database (gzIdb's way): null in Repertoire Lab, without IndexedDB, when it doesn't open in time (MM_IDB_MS) or at all (a
  // private window, a newer version a later build made); a later build opening a newer version elsewhere: let go at once (TR.mem)
  function trIdb(){
    if(trRl()) return Promise.resolve(null);
    return TR_IDBP || (TR_IDBP = new Promise((res)=>{
      let done = false;
      const fin = (db)=>{ if(done){ if(db) try{ db.close(); }catch(e){} return; } done = true; res(db); };
      try{
        if(typeof indexedDB==='undefined' || !indexedDB || typeof indexedDB.open!=='function'){ fin(null); return; }
        setTimeout(()=> fin(null), MM_IDB_MS);
        const q = indexedDB.open(TR_DBN, 1);
        q.onupgradeneeded = ()=>{
          try{
            const db = q.result;
            [['p', 'f'], ['g', 'id'], ['m', 'k'], ['o', 'k']].forEach(([n, k])=>{ if(!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath:k }); });
          }catch(e){}
        };
        q.onsuccess = ()=>{
          try{
            const db = q.result;
            db.onversionchange = ()=>{ try{ db.close(); }catch(e){} TR_IDBP = null; trLost(); };
            fin(db);
          }catch(e){ fin(null); }
        };
        q.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} fin(null); };
        q.onblocked = ()=> fin(null);
      }catch(e){ fin(null); }
    }));
  }
  // the database can't keep what's new (a write failed, a newer version elsewhere): the visit goes on in memory
  function trLost(){ TR.mem = true; }
  // a record as SPEC 3.3 writes it, as far as the board, the judge and the words read it: its key the board's (wdpKey of its fen),
  // its search (top: [uci, cp] rows), its right moves with the solution among them, your move, the card and role, and each game,
  // yours (never a master's id), with its moves up to the position
  function trRecOk(r){
    const num = (v)=> typeof v==='number' && isFinite(v);
    if(!r || typeof r!=='object' || r.v!==1 || r.src!=='g' || typeof r.fen!=='string' || typeof r.f!=='string' || r.f!==wdpKey(r.fen)) return false;
    if(!Array.isArray(r.top) || !r.top.length || !r.top.every(x=> Array.isArray(x) && typeof x[0]==='string' && num(x[1]))) return false;
    if(typeof r.sol!=='string' || !Array.isArray(r.ok) || r.ok.indexOf(r.sol) < 0 || (r.ok2!=null && !Array.isArray(r.ok2))) return false;
    if(!Array.isArray(r.my) || typeof r.my[0]!=='string' || !num(r.my[1])) return false;
    if(!Array.isArray(r.st) || typeof r.st[0]!=='string' || (r.st[2]!=='a' && r.st[2]!=='b')) return false;
    return Array.isArray(r.games) && r.games.length > 0 && r.games.every(G=> !!G && typeof G.id==='string' && !!G.id && !trMasterG(G) && num(G.q) && G.q > 0 &&
      Math.floor(G.q)===G.q && typeof G.toks==='string' && G.toks.split(' ').filter(Boolean).length===G.q);
  }
  // records into the runner items (3.4: the record and { kind:'plan', line:[sol], tr:1 }): the masters first (file order), then
  // your own, newest game first; replace: the given records take the place of every own item (a read of store p). One that
  // doesn't hold (trRecOk), or whose board is a master position's (the master stays), is left out. How many went in
  function trTake(list, replace){
    trBuildMasters();
    const own = new Map(), at = (it)=> Number(it.games[0].at) || 0;
    if(!replace) TR.P.forEach((it, f)=>{ if(!trMasterIt(it)) own.set(f, it); });
    let n = 0;
    (Array.isArray(list) ? list : []).filter(trRecOk).forEach(r=>{
      const o = TR.P.get(r.f);
      if(o && trMasterIt(o)) return;
      own.set(r.f, Object.assign({}, r, { kind:'plan', line:[r.sol], tr:1 }));
      n++;
    });
    Array.from(TR.P.keys()).forEach(f=>{ if(!trMasterIt(TR.P.get(f))) TR.P.delete(f); });
    Array.from(own.values()).sort((a, b)=> (at(b) - at(a)) || (a.games[0].q - b.games[0].q) || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0)).forEach(it=> TR.P.set(it.f, it));
    return n;
  }
  // the game a position is played and shown with: its newest game of this account (trShown's rule), else its newest
  function trG(it){
    const me = String(ghMe() || '').toLowerCase(), L = it && Array.isArray(it.games) ? it.games : [];
    return L.find(G=> !!G && (!G.u || G.u===me)) || L[0];
  }
  // the structure's section drawn again when your records change while it is on screen (its own signature decides)
  function trSeen(){
    const tr = document.getElementById('ps-train');
    if(tr && tr.isConnected && !tr.closest('[hidden]') && currentView==='history' && !trRl()) trDraw(null);
  }
  // your records read into the runner items (store p; the first time also the look's rows, g, and this device's measures, m), once a
  // visit, and store p again when another window says its records changed (again: TR_BC). The masters first (trBuildMasters). The
  // structure's section drawn again once read. A database that can't be used: TR.mem (what this visit wrote stays in memory)
  function trLoad(again){
    if(typeof TR!=='object' || !TR || typeof TR_DBN!=='string' || trRl()) return Promise.resolve(false);
    if(TR.ldp && !again) return TR.ldp;
    trBuildMasters();
    trBcOpen();
    const first = !TR.ld;
    if(first) TR.ld = 1;
    const p = trIdb().then((db)=> new Promise((res)=>{
      if(!db){ TR.mem = true; return res(null); }
      try{
        const names = first ? ['p', 'g', 'm', 'o'] : ['p'], out = { p:[], g:[], m:[], o:[] }, tx = db.transaction(names);          // (stage 3: the outbox too, the first time)
        names.forEach(n=>{ const q = tx.objectStore(n).getAll(); q.onsuccess = ()=>{ out[n] = q.result || []; }; });
        tx.oncomplete = ()=> res(out);
        tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} TR.mem = true; res(null); };
        tx.onabort = ()=>{ TR.mem = true; res(null); };
      }catch(e){ TR.mem = true; res(null); }
    })).catch(()=>{ TR.mem = true; return null; }).then((out)=>{
      if(out){
        trTake(out.p, !TR.mem);          // (merged, never replaced, once the database has failed: what this visit wrote is only here)
        out.g.forEach(r=>{ if(r && typeof r.id==='string' && !TR.g.has(r.id)) TR.g.set(r.id, r); });
        out.m.forEach(r=>{ if(r && typeof r.k==='string' && !TR.m.has(r.k)) TR.m.set(r.k, r); });
        out.o.forEach(r=>{ if(trORowOk(r) && !TR.o.has(r.k)) TR.o.set(r.k, r); });
      }
      TR.ld = 2;
      trSeen();
      return true;
    });
    if(!TR.ldp) TR.ldp = p;
    return p;
  }
  // the other windows: { p:1 } (records changed) has them read store p again; stage 3 adds { a:[f...] }. Never in Repertoire Lab
  function trBcOpen(){
    if(TR_BC || trRl() || typeof BroadcastChannel!=='function') return;
    try{
      TR_BC = new BroadcastChannel(TR_DBN);
      TR_BC.onmessage = (e)=>{ const d = e && e.data; if(d && d.p===1) trLoad(true); if(d && Array.isArray(d.a)) trARead(d.a); };          // (stage 3) { a:[keys] }: those rows read again
    }catch(e){ TR_BC = null; }
  }
  function trBcPost(msg){ trBcOpen(); try{ if(TR_BC) TR_BC.postMessage(msg); }catch(e){} }
  // what the look writes (o: { p:[records], g:[rows], m:[rows] }; store o never: stage 3), in one transaction. The records go into
  // the runner items at once (only there when the database can't be used: TR.mem); once written the other windows are told.
  // Resolves true when written
  function trPut(o){
    if(!o || typeof o!=='object' || typeof TR_DBN!=='string' || trRl()) return Promise.resolve(false);
    const P = (Array.isArray(o.p) ? o.p : []).filter(trRecOk), G = (Array.isArray(o.g) ? o.g : []).filter(r=> !!r && typeof r.id==='string' && !!r.id),
      M = (Array.isArray(o.m) ? o.m : []).filter(r=> !!r && typeof r.k==='string' && !!r.k);
    G.forEach(r=> TR.g.set(r.id, r));
    M.forEach(r=> TR.m.set(r.k, r));
    if(P.length){ trTake(P, false); trSeen(); }
    if(TR.mem || !(P.length + G.length + M.length)) return Promise.resolve(false);
    return trIdb().then((db)=> new Promise((res)=>{
      if(!db){ trLost(); return res(false); }
      try{
        const tx = db.transaction(['p', 'g', 'm'], 'readwrite');
        tx.oncomplete = ()=>{ if(P.length){ trTake(P, false); trBcPost({ p:1 }); } res(true); };          // (again: a read of store p may have come between)
        tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} trLost(); res(false); };
        tx.onabort = ()=>{ trLost(); res(false); };
        P.forEach(r=> tx.objectStore('p').put(r));
        G.forEach(r=> tx.objectStore('g').put(r));
        M.forEach(r=> tx.objectStore('m').put(r));
      }catch(e){ trLost(); res(false); }
    })).catch(()=>{ trLost(); return false; });
  }
  // Find the plan's item on a board with a record that is shown (R2): a copy with the record's solution and the record itself (plTry
  // judges from it, 6.2); else the item as it is
  function trFtp(it){
    const rec = TR.P.get(it.f);
    return rec && rec.sol && trShown(rec) ? Object.assign({}, it, { line:[rec.sol], rec }) : it;
  }
  // Find the plan's sub line on a board with a record (R28, 6.2): eng, the record's best ("Engine: 17...Nd5."; "Engine: 17...a5;
  // 17...Nd5, a plan move, is within 0.25 of it." when the solution is another move); yours, your right move's sentence with the
  // record's numbers and who found them (trBy), '' unless the round's right move was judged from the record. null with no record
  function trFtpWords(R){
    const rp = R && R.replay, P = rp && rp.P, rec = P && P.rec, G = rp && rp.G;
    if(!rec || !Array.isArray(rec.top) || !Array.isArray(rec.top[0])) return null;
    const best = String(rec.top[0][0]), sol = String(rec.sol), me = G && G.me==='b' ? 'b' : 'w', g = R.wdpGood;
    const eng = 'Engine: '+trName(R, best)+(best!==sol ? '; '+trName(R, sol)+', a plan move, is within 0.25 of it' : '')+'.';
    const yours = g && g.rec ? ' Yours, '+gzLineSan(P.fen, [g.u], Number(G.q) || 0)+', is within 0.25 of it ('+ghbScoreText(g.y, me)+' against '+ghbScoreText(g.b, me)+', '+trBy(rec)+').' : '';
    return { eng, yours };
  }
  // Open the game on your own position (gzOpenGame): the run ends there and the game opens in the review at the position; the review
  // left for Game History (its back link, Escape, the browser's Back) puts the structure's page back as a run's end does (trBack:
  // its scroll, the keyboard on the Start pressed); left anywhere else, nothing is put back
  onLeavePlay(()=>{
    if(currentView!=='play-history' || !TR.back || !TR.back.og) return;
    setTimeout(trBack, 0);
  });
