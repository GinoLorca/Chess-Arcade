  // ---- IndexedDB (A.4): meta {user, name, archives, at, v, m:{ym:{at, final, n}}}, months {k, user, ym, at, final, n, v, g} ----
  function ccToMem(){ if(!CC.mem){ CC.mem = true; ccFire('state'); } }
  function ccDb(){
    if(ccDbP) return ccDbP;
    ccDbP = new Promise(resolve=>{
      let done = false, timer = 0;
      const fin = (db)=>{
        if(done){ if(db) try{ db.close(); }catch(e){} return; }
        done = true; clearTimeout(timer); resolve(db);
      };
      const ok = (db)=> db.objectStoreNames.contains('meta') && db.objectStoreNames.contains('months');
      // opened at whatever version is there; a copy without its stores gets them once (version + 1)
      const open = (ver)=>{
        let req;
        try{ req = ver ? indexedDB.open(CC_DB_NAME, ver) : indexedDB.open(CC_DB_NAME); }catch(e){ fin(null); return; }
        req.onupgradeneeded = ()=>{
          try{
            const db = req.result;
            if(!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath:'user' });
            if(!db.objectStoreNames.contains('months')) db.createObjectStore('months', { keyPath:'k' });
          }catch(e){}
        };
        req.onsuccess = ()=>{
          let db = null;
          try{ db = req.result; }catch(e){ fin(null); return; }
          if(!ok(db)){ const v = db.version; try{ db.close(); }catch(e){} if(!ver && !done) open(v + 1); else fin(null); return; }
          db.onversionchange = ()=>{ try{ db.close(); }catch(e){} ccDbP = null; };
          fin(db);
        };
        req.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} fin(null); };
      };
      try{
        if(typeof indexedDB==='undefined' || !indexedDB || typeof indexedDB.open!=='function'){ fin(null); return; }
        timer = setTimeout(()=> fin(null), CC_IDB_MS);
        open(0);
      }catch(e){ fin(null); }
    }).then(db=>{ if(!db){ ccToMem(); } return db; });
    return ccDbP;
  }
  function ccReq(r){ return new Promise((res, rej)=>{ r.onsuccess = ()=> res(r.result); r.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} rej(r.error); }; }); }
  function ccTxDone(tx){
    const p = new Promise((res, rej)=>{
      tx.oncomplete = ()=> res(true);
      tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} };
      tx.onabort = ()=> rej(tx.error || new Error('aborted'));
    });
    p.catch(()=>{});            // a put that threw at once leaves this one unawaited
    return p;
  }
  function ccRange(u){ return IDBKeyRange.bound(u+'|', u+'|\uffff'); }
  async function ccDbRead(u){
    const db = await ccDb();
    if(!db) return null;
    try{
      const tx = db.transaction(['meta', 'months'], 'readonly');
      const both = await Promise.all([ccReq(tx.objectStore('meta').get(u)), ccReq(tx.objectStore('months').getAll(ccRange(u)))]);
      return { meta:both[0], months:both[1] };
    }catch(e){ ccToMem(); return null; }
  }
  function ccMetaRec(){
    const m = {};
    CC.months.forEach((x, ym)=>{ if(!x.gone) m[ym] = { at:x.at, final:x.final, n:x.c.length }; });
    return { user:CC.user, name:ccName(), archives:(CC.archives || []).slice(), at:CC.archAt, v:1, m };
  }
  async function ccDbPut(gen, rec){
    if(CC.mem || gen!==CC_GEN || !CC.user) return false;
    const db = await ccDb();
    if(!db || CC.mem || gen!==CC_GEN) return false;
    try{
      const tx = db.transaction(['meta', 'months'], 'readwrite'), done = ccTxDone(tx);
      if(rec) tx.objectStore('months').put(rec);
      tx.objectStore('meta').put(ccMetaRec());
      await done;
      return true;
    }catch(e){ ccToMem(); return false; }       // QuotaExceededError (or any write refused): memory only
  }
  // this device's copy is already this account's (saved before, but the setting wasn't kept)
  async function ccDbHas(u){
    const db = await ccDb();
    if(!db) return false;
    try{ return !!ccValidMeta(await ccReq(db.transaction('meta', 'readonly').objectStore('meta').get(u)), u); }catch(e){ return false; }
  }
  async function ccDbClear(){
    const db = await ccDb();
    if(!db) return false;
    try{
      const tx = db.transaction(['meta', 'months'], 'readwrite'), done = ccTxDone(tx);
      tx.objectStore('meta').clear(); tx.objectStore('months').clear();
      await done;
      return true;
    }catch(e){ return false; }
  }
  function ccValidMeta(x, u){
    if(!x || typeof x!=='object' || x.v!==1 || x.user!==u || !Array.isArray(x.archives)) return null;
    const archives = x.archives.filter(ym=> typeof ym==='string' && CC_YM_RE.test(ym));
    const m = x.m && typeof x.m==='object' ? x.m : {};
    return { archives:Array.from(new Set(archives)).sort(), at:Number(x.at) || 0, m };
  }
  function ccValidMonth(x, u){
    return !!x && typeof x==='object' && x.v===1 && x.user===u && typeof x.ym==='string' && CC_YM_RE.test(x.ym) && x.k===u+'|'+x.ym
      && Array.isArray(x.g) && typeof x.at==='number';
  }
  function ccTakeCanon(e, name){
    if(e >= CC.canonAt && ccValidName(name) && name.toLowerCase()===CC.user){
      CC.canonAt = e;
      if(name!==CC.name){ CC.name = name; ccWriteSetting(); return true; }
    }
    return false;
  }
  // the first ccShown() (or an account loaded from another tab): one read, normalized in slices, one render
  async function ccLoadCache(gen){
    const u = CC.user;
    if(!u) return;
    const r = await ccDbRead(u);
    if(gen!==CC_GEN || !r) return;
    const meta = ccValidMeta(r.meta, u);
    if(meta && meta.at >= CC.archAt){ CC.archives = meta.archives; CC.archAt = meta.at; }   // a list fetched just now (ccSetUser) stays
    const recs = (r.months || []).filter(x=> ccValidMonth(x, u));
    let canon = null;
    for(let i = 0; i < recs.length; i++){
      const rec = recs[i];
      const g = await ccNormList(gen, rec.g);
      if(!g || gen!==CC_GEN) return;
      const c = rec.g.filter(ccCompactOk);
      CC.months.set(rec.ym, { at:rec.at, final:!!rec.final, c, g, skip:0 });
      c.forEach(x=>{ if(!canon || x.e >= canon.e){ const s = ccMySide(x, u); if(s) canon = { e:x.e, name:s }; } });
    }
    let renamed = false;
    if(canon) renamed = ccTakeCanon(canon.e, canon.name);
    if(recs.length || meta){ ccRebuild(); ccFire('games'); }
    if(renamed) ccFire('user');
  }
  function ccEnsureRead(gen){
    if(CC.read) return Promise.resolve();
    if(!CC.readP || CC.readP.gen!==gen){
      const p = ccLoadCache(gen).catch(()=>{}).then(()=>{ if(gen===CC_GEN){ CC.read = true; ccFire('state'); } });
      p.gen = gen;
      CC.readP = p;
    }
    return CC.readP;
  }
  // another tab may have fetched while this one waited for the lock: take its newer months
  async function ccSyncFromDb(gen){
    if(CC.mem) return;
    const db = await ccDb();
    if(!db || gen!==CC_GEN) return;
    const u = CC.user;
    let meta;
    try{ meta = await ccReq(db.transaction('meta', 'readonly').objectStore('meta').get(u)); }catch(e){ return; }
    if(gen!==CC_GEN) return;
    const M = ccValidMeta(meta, u);
    if(!M) return;
    if(M.at > CC.archAt){ CC.archives = M.archives; CC.archAt = M.at; }
    const newer = Object.keys(M.m).filter(ym=> CC_YM_RE.test(ym) && M.m[ym] && (!CC.months.has(ym) || (Number(M.m[ym].at) || 0) > CC.months.get(ym).at));
    if(!newer.length) return;
    let recs;
    try{ const st = db.transaction('months', 'readonly').objectStore('months'); recs = await Promise.all(newer.map(ym=> ccReq(st.get(u+'|'+ym)))); }catch(e){ return; }
    if(gen!==CC_GEN) return;
    let changed = false;
    for(let i = 0; i < recs.length; i++){
      const rec = recs[i];
      if(!ccValidMonth(rec, u)) continue;
      const c = rec.g.filter(ccCompactOk), was = CC.months.get(rec.ym);
      const R = await ccMonthGames(gen, rec.ym, c, false);
      if(!R || gen!==CC_GEN) return;
      // the other tab's look found what this one has (the page left open, two windows: every 10 minutes): only its time is taken
      if(R.same && !was.gone){ CC.months.set(rec.ym, { at:rec.at, final:!!rec.final, c:was.c, g:was.g, skip:was.skip || 0 }); continue; }
      CC.months.set(rec.ym, { at:rec.at, final:!!rec.final, c, g:R.g, skip:0 });
      changed = true;
    }
    if(changed){ ccRebuild(); ccFire('games'); }
  }

  // ---- requests (A.3): ccNet is the only caller of fetch for chess.com; one at a time, 300 ms apart ----
  function ccArchUrl(u){ return CC_API+encodeURIComponent(u)+'/games/archives'; }
  function ccMonthUrl(u, ym){ return CC_API+encodeURIComponent(u)+'/games/'+ym; }
  async function ccNetKind(){
    await new Promise(r=> setTimeout(r, 120));          // a CSP report is its own task, just after the refusal
    if(CC.cspAt && Date.now() - CC.cspAt < 1500) return 'blocked';
    if(navigator.onLine===false) return 'offline';
    return 'net';
  }
  function ccNet(url, cacheMode){
    const go = async ()=>{
      const gap = ccNetEnd + CC_GAP_MS - Date.now();
      if(gap > 0) await new Promise(r=> setTimeout(r, Math.min(gap, CC_GAP_MS)));
      const ac = typeof AbortController==='function' ? new AbortController() : null;
      ccNetAc = ac;
      let timedOut = false;
      const timer = setTimeout(()=>{ timedOut = true; if(ac) try{ ac.abort(); }catch(e){} }, CC_TIMEOUT_MS);
      try{
        // no custom headers (a preflight), no cookies; revalidation is the browser's (cache mode)
        const o = { method:'GET', mode:'cors', credentials:'omit', cache:cacheMode || 'no-cache' };
        if(ac) o.signal = ac.signal;
        let res, text = '';
        try{ res = await fetch(url, o); text = await res.text(); }
        catch(e){
          if(timedOut) return { status:-1, kind:'timeout' };
          if(ac && ac.signal.aborted) return { status:-2, kind:'abort' };
          return { status:-1, kind:await ccNetKind() };
        }
        let data = null;
        try{ data = text ? JSON.parse(text) : null; }catch(e){ data = null; }
        return { status:res.status, data, kind:'' };
      } finally {
        clearTimeout(timer);
        if(ccNetAc===ac) ccNetAc = null;
        ccNetEnd = Date.now();
      }
    };
    const p = ccNetTail.then(go, go);
    ccNetTail = p.then(()=>{}, ()=>{});
    return p;
  }
  // the whole run holds a Web Lock, so two tabs never fetch at once (the other waits, then reads IndexedDB)
  async function ccLocked(gen, fn){
    const L = typeof navigator!=='undefined' && navigator.locks && typeof navigator.locks.request==='function' ? navigator.locks : null;
    if(!L) return fn();
    const ac = typeof AbortController==='function' ? new AbortController() : null;
    ccLockAc = ac;
    let ran = false;
    try{
      return await L.request(CC_LOCK, ac ? { signal:ac.signal } : {}, ()=>{ ran = true; return gen===CC_GEN ? fn() : 'stop'; });
    }catch(e){
      if(ran) throw e;
      if((ac && ac.signal.aborted) || gen!==CC_GEN) return 'stop';
      return fn();                                     // Web Locks refused in this frame: this tab alone
    } finally { if(ccLockAc===ac) ccLockAc = null; }
  }
  function ccActive(){ return !document.hidden && navigator.onLine!==false; }
  function ccWhenActive(gen){
    return new Promise(r=>{
      let iv = 0;
      const chk = ()=>{
        if(gen===CC_GEN && !ccActive()) return;
        document.removeEventListener('visibilitychange', chk); window.removeEventListener('online', chk); clearInterval(iv); r();
      };
      document.addEventListener('visibilitychange', chk); window.addEventListener('online', chk);
      iv = setInterval(chk, 2000);
      chk();
    });
  }
  function ccWait(ms, gen){
    return new Promise(r=>{
      if(gen!==CC_GEN) return r();
      ccWaitRes = r;
      ccWaitT = setTimeout(()=>{ ccWaitT = 0; ccWaitRes = null; r(); }, Math.max(0, ms));
    });
  }
  function ccStartTick(){ if(!ccTickT) ccTickT = setInterval(()=> ccFire('state'), Math.max(250, Math.min(10000, 5000*CC_WAIT_SCALE))); }
  function ccStopTick(){ if(ccTickT){ clearInterval(ccTickT); ccTickT = 0; } }
  // one request with A.3's backoff: 429 waits 1, 2, 4, 5, 5 min (6 tries); 5xx / network / timeout 10, 30, 90 s
  async function ccGet(gen, url, mode, parse){
    let n429 = 0, nErr = 0;
    for(;;){
      if(gen!==CC_GEN || CC.blocked) return null;
      if(!ccActive()) return { pause:true };
      const r = await ccNet(url, mode);
      if(gen!==CC_GEN || r.kind==='abort') return null;
      CC.stats.requests++;
      if(r.kind==='blocked'){ ccSetBlocked(); return null; }
      if(r.kind==='offline' || (r.status<0 && navigator.onLine===false)) return { pause:true };
      if(r.status===404 || r.status===410) return r;
      const parsed = r.status===200 ? parse(r.data) : null;
      if(parsed){ r.parsed = parsed; return r; }
      let wait, err;
      if(r.status===429){
        if(++n429 >= 6) return { fail:'429', status:429 };
        wait = CC_WAIT_429[Math.min(n429 - 1, CC_WAIT_429.length - 1)]; err = { kind:'429', status:429 };
      } else if(r.status>=400 && r.status<500) return { fail:'http', status:r.status };
      else {
        if(++nErr > CC_WAIT_ERR.length) return { fail:r.status>=500 ? 'http' : 'net', status:r.status };
        wait = CC_WAIT_ERR[nErr - 1]; err = r.status>=500 ? { kind:'http', status:r.status } : { kind:'net', status:0 };
      }
      CC.phase = 'waiting'; CC.err = err; CC.retryAt = Date.now() + wait*CC_WAIT_SCALE;
      ccStartTick(); ccFire('state');
      await ccWait(wait*CC_WAIT_SCALE, gen);
      ccStopTick();
      if(gen!==CC_GEN) return null;
      CC.phase = 'loading'; CC.err = null; CC.retryAt = 0; ccFire('state');
    }
  }
  function ccParseArchives(d){
    if(!d || typeof d!=='object' || !Array.isArray(d.archives)) return null;
    const out = [];
    d.archives.forEach(x=>{ const m = CC_ARCH_RE.exec(String(x)); const ym = m ? m[1]+'/'+m[2] : ''; if(ym && CC_YM_RE.test(ym) && out.indexOf(ym)<0) out.push(ym); });
    return out.sort();
  }
  function ccParseMonth(d){ return d && typeof d==='object' && Array.isArray(d.games) ? d.games : null; }

  // ---- when CA fetches (A.6) ----
  function ccMonthEnd(ym){ return Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 1); }
  function ccNowYm(now){ const d = new Date(now); return d.getUTCFullYear()+'/'+String(d.getUTCMonth() + 1).padStart(2, '0'); }
  function ccArchivesDue(force, now){
    if(force || !CC.archives || !CC.archAt) return true;
    if(now - CC.archAt > CC_ARCH_TTL) return true;
    const cur = ccNowYm(now), L = CC.archives, newest = L.length ? L[L.length - 1] : '';
    // this month isn't listed (no game in it yet when the list came): asked again as often as a month that can grow
    return cur > newest && (CC.archAt < Date.UTC(Number(cur.slice(0, 4)), Number(cur.slice(5, 7)) - 1, 1) || now - CC.archAt > CC_MONTH_TTL);
  }
  function ccDueMonths(force, now){
    return (CC.archives || []).filter(ym=>{
      const m = CC.months.get(ym);
      if(!m) return true;
      if(m.final) return false;
      return force || now - m.at > CC_MONTH_TTL;
    }).sort().reverse();
  }
  function ccDueAny(force){ const now = Date.now(); return ccArchivesDue(force, now) || ccDueMonths(force, now).length > 0; }

  // ---- the run: archives (when due), then the due months newest first ----
  function ccKick(){
    if(!CC.user || CC.blocked || CC.checking) return;
    if(CC.runGen===CC_GEN){ CC.again = true; return; }
    if(CC.phase==='error' && !CC.force) return;            // stays until Try again / Refresh
    const gen = CC_GEN;
    CC.runGen = gen;
    ccRun(gen).catch(e=>{ try{ console.error(e); }catch(x){} }).then(()=>{
      if(CC.runGen!==gen) return;
      CC.runGen = -1;
      if(CC.again && gen===CC_GEN){ CC.again = false; ccKick(); }
    });
  }
  async function ccRun(gen){
    await ccEnsureRead(gen);
    for(;;){
      if(gen!==CC_GEN || CC.blocked) return;
      if(!ccDueAny(CC.force)){ ccFinishRun(gen, 'idle'); return; }
      if(!ccActive()){ ccPaused(gen); await ccWhenActive(gen); continue; }
      const out = await ccLocked(gen, ()=> ccRunLocked(gen));
      if(gen!==CC_GEN) return;
      if(out==='pause'){ ccPaused(gen); await ccWhenActive(gen); continue; }
      ccFinishRun(gen, out);
      return;
    }
  }
  function ccPaused(gen){
    if(gen!==CC_GEN) return;
    if(navigator.onLine===false){ CC.phase = 'offline'; ccFire('state'); }   // hidden: paused quietly
  }
  async function ccRunLocked(gen){
    if(gen!==CC_GEN) return 'stop';
    await ccSyncFromDb(gen);
    if(gen!==CC_GEN) return 'stop';
    const force = CC.force;
    CC.force = false; CC.runForce = force;
    // quiet: the device has the whole history and this is the routine check of the newest month(s)
    // (a later visit): Game History shows no loading line for it (B.4), new games just appear
    // (never the run after one that gave up: Try again, or the next check, shows its line and its end)
    CC.quiet = !force && !CC.loud && CC.read && !!CC.archives && CC.archAt > 0 && ccFinal();
    CC.phase = 'loading'; CC.err = null; CC.prog = { done:0, total:0, cur:'' };
    ccFire('state');
    if(ccArchivesDue(force, Date.now())){
      const r = await ccGet(gen, ccArchUrl(CC.user), 'no-cache', ccParseArchives);
      if(!r || gen!==CC_GEN) return 'stop';
      if(r.pause) return 'pause';
      if(r.status===404 || r.status===410){ CC.phase = 'error'; CC.err = { kind:'gone' }; return 'error'; }
      if(r.fail){ CC.phase = 'error'; CC.err = { kind:'gaveup', ym:'', status:r.status }; return 'error'; }
      CC.archives = r.parsed; CC.archAt = Date.now();
      await ccDbPut(gen, null);
      if(gen!==CC_GEN) return 'stop';
    }
    const due = ccDueMonths(force, Date.now());
    if(due.length > 2) CC.quiet = false;          // months of catching up: the line shows them coming
    CC.prog = { done:0, total:due.length, cur:'' };
    for(let i = 0; i < due.length; i++){
      const ym = due[i];
      if(gen!==CC_GEN) return 'stop';
      if(!ccActive()) return 'pause';
      CC.prog.cur = ym; CC.phase = 'loading';
      ccFire('state');
      const mode = !CC.months.has(ym) && ccMonthEnd(ym) <= Date.now() ? 'default' : 'no-cache';
      const r = await ccGet(gen, ccMonthUrl(CC.user, ym), mode, ccParseMonth);
      if(!r || gen!==CC_GEN) return 'stop';
      if(r.pause) return 'pause';
      if(r.status===404 || r.status===410){                                    // listed but not there: skipped (memory only)
        CC.months.set(ym, { at:Date.now(), final:false, c:[], g:[], skip:0, gone:true });
        CC.prog.done++; continue;
      }
      if(r.fail){ CC.phase = 'error'; CC.err = { kind:'gaveup', ym, status:r.status }; return 'error'; }
      const took = await ccTakeMonth(gen, ym, r.parsed);
      if(!took) return 'stop';
      CC.prog.done++; CC.loadedAny = true;
      if(took!=='same') ccFire('games');          // the very same month (the routine look found nothing new): nothing to draw again
    }
    return 'done';
  }
  function ccFinishRun(gen, out){
    if(gen!==CC_GEN) return;
    ccStopTick();
    CC.retryForce = out==='error' && CC.runForce;      // a Refresh that gave up: Try again carries on as a Refresh
    if(out==='error') CC.loud = true;
    if(out==='done' || out==='idle'){
      CC.phase = ''; CC.err = null; CC.retryAt = 0;
      if(out==='done' && CC.loadedAny && ccFinal() && !CC.quiet){
        CC.doneAt = Date.now();
        clearTimeout(ccDoneT); ccDoneT = setTimeout(()=> ccFire('state'), CC_DONE_MS + 50);
      }
      CC.loadedAny = false; CC.loud = false;
    }
    CC.prog.cur = ''; CC.quiet = false;
    ccFire('state');
  }
  // a month from chess.com: this account's games, normalized, merged (a refetched month replaces its games), kept
  async function ccTakeMonth(gen, ym, list){
    const u = CC.user, now = Date.now(), keep = [];
    let skip = 0, newest = null;
    list.forEach(raw=>{
      if(!raw || typeof raw!=='object'){ skip++; return; }
      const w = raw.white || {}, b = raw.black || {};
      const side = String(w.username || '').toLowerCase()===u ? w : String(b.username || '').toLowerCase()===u ? b : null;
      const c = side ? ccCompact(raw) : null;
      if(!c){ skip++; return; }
      keep.push(c);
      if(!newest || c.e >= newest.e) newest = { e:c.e, name:String(side.username) };
    });
    // your display name: chess.com's own spelling in your newest game
    const renamed = newest ? ccTakeCanon(newest.e, newest.name) : false;
    // the same games as last time (the routine check of the current month): the ones already made, not new copies, so
    // Game History keeps their rows and boards (and a month with one game more makes only that one: ccMonthGames)
    const prev = CC.months.get(ym);
    const M = await ccMonthGames(gen, ym, keep, renamed);
    if(!M || gen!==CC_GEN) return false;
    const g = M.g, same = M.same && !prev.gone && (prev.skip || 0)===skip;
    const final = now >= ccMonthEnd(ym) + CC_FINAL_MS;
    CC.months.set(ym, { at:now, final, c:keep, g, skip });
    ccRebuild();
    if(renamed) ccFire('user');
    if(!CC.mem){
      await ccDbPut(gen, { k:u+'|'+ym, user:u, ym, at:now, final, n:keep.length, v:1, g:keep });
      if(gen!==CC_GEN) return false;
    }
    try{ rpQueue(); }catch(e){}
    return same ? 'same' : 'new';          // 'same': nothing to draw again (ccRunLocked tells no one)
  }
  // a month's games from its compact copies (chess.com's, or another tab's kept copy): a game whose copy is unchanged keeps
  // the game already made, so its row, board and what was worked out for it stay; only a new or changed game is made
  // (2026-12-07: with the page left open, the current month grows a game at a time and used to be made again whole).
  // all: every game made again (your display name changed). -> { g, same } (same: the very same month as before), or null
  // when the account changed meanwhile
  async function ccMonthGames(gen, ym, keep, all){
    const prev = all ? null : CC.months.get(ym);
    if(!prev || !Array.isArray(prev.g) || !Array.isArray(prev.c)){ const g = await ccNormList(gen, keep); return g ? { g, same:false } : null; }
    const ks = keep.map(c=> JSON.stringify(c));
    if(prev.c.length===keep.length && prev.c.every((c, i)=> JSON.stringify(c)===ks[i])) return { g:prev.g, same:true };
    const cid = (c)=> ccCompactOk(c) ? ccIdOf(ccExpand(c).url) : null;
    const byId = new Map(prev.g.map(g=> [g.id, g])), old = new Map();
    prev.c.forEach(c=>{ const g = byId.get(cid(c)); if(g) old.set(JSON.stringify(c), g); });
    const made = await ccNormList(gen, keep.filter((c, i)=> !old.has(ks[i])));
    if(!made || gen!==CC_GEN) return null;
    const mine = new Map(made.map(g=> [g.id, g])), g = [];
    keep.forEach((c, i)=>{ const x = old.get(ks[i]) || mine.get(cid(c)); if(x) g.push(x); });
    return { g, same:false };
  }
  function ccSkipped(){ let n = 0; CC.months.forEach(m=>{ n += m.skip || 0; }); return n; }
  function ccResetAccount(){
    CC.months = new Map(); CC.games = []; CC.byId = new Map(); CC.people = 0; CC.archives = null; CC.archAt = 0; CC.canonAt = 0;
    CC.read = false; CC.readP = null; CC.phase = ''; CC.err = null; CC.retryAt = 0; CC.prog = { done:0, total:0, cur:'' };
    CC.loadedAny = false; CC.doneAt = 0; CC.force = false; CC.again = false; CC.runForce = false; CC.retryForce = false; CC.loud = false;
  }
  // stop everything in flight: the request, the lock wait, a backoff, the slices (they check CC_GEN)
  function ccCancel(){
    CC_GEN++;
    if(ccNetAc) try{ ccNetAc.abort(); }catch(e){}
    if(ccLockAc) try{ ccLockAc.abort(); }catch(e){}
    if(ccWaitT){ clearTimeout(ccWaitT); ccWaitT = 0; }
    if(ccWaitRes){ const r = ccWaitRes; ccWaitRes = null; r(); }
    ccStopTick();
    CC.phase = ''; CC.err = null; CC.retryAt = 0; CC.prog = { done:0, total:0, cur:'' }; CC.again = false; CC.quiet = false;
  }
  function ccSetBlocked(){
    if(CC.blocked) return;
    CC.blocked = true;
    ccCancel();
    CC.checking = '';
    ccFire('state');
  }

  // ---- the account (A.2) ----
  async function ccSetUser(text, opts){
    const via = opts && typeof opts.via==='string' ? opts.via : '';
    ccSay('', ''); CC.nf = '';
    const name = ccValidName(text);
    if(!name){ ccSay(CC_MSG.bad, 'error'); ccFire('state'); return { ok:false, text:CC_MSG.bad }; }
    if(CC.blocked){ ccFire('state'); return { ok:false, text:CC_MSG.blocked }; }
    const user = name.toLowerCase();
    if(user===CC.user){                                                    // the same account (any case) = Refresh
      if(CC.checking){ ccCancel(); CC.checking = ''; }
      if(CC.unkept) ccWriteSetting();                                      // storage was full: try keeping the name again
      ccRefresh(); return { ok:true, text:'' };
    }
    ccCancel();                                                            // the old run stops (it resumes if this fails)
    const gen = CC_GEN;
    CC.checking = name; CC.via = via;
    ccFire('state');
    const out = await ccLocked(gen, async ()=>{
      const r = await ccNet(ccArchUrl(user), 'no-cache');
      if(gen!==CC_GEN || r.kind==='abort') return null;
      CC.stats.requests++;
      const list = r.status===200 ? ccParseArchives(r.data) : null;
      if(!list) return { r };
      // a new account: the old one's copy goes first (one chess.com account per device). A copy that
      // is already this account's stays and is read like a later visit's (the name was saved before,
      // but this device's storage was too full to keep the setting)
      const same = await ccDbHas(user);
      if(gen!==CC_GEN) return null;
      ccResetAccount();
      CC.user = user; CC.name = name; CC.at = Date.now(); CC.archives = list; CC.archAt = Date.now(); CC.read = !same; CC.checking = '';
      if(list.length) CC.phase = 'loading';     // until its run takes over (the run sets it again)
      ccKick();          // its lock request is queued now, so it runs next; a tab told by the storage event waits behind it, then reads what this one saved
      if(!same){ await ccDbClear(); await ccDbPut(gen, null); }
      if(gen===CC_GEN) ccWriteSetting();
      return { ok:true };
    });
    if(gen!==CC_GEN) return { ok:false, text:CC.blocked ? CC_MSG.blocked : '' };
    CC.checking = '';
    if(out && out.ok){ ccFire('user'); ccFire('games'); return { ok:true, text:'' }; }
    const r = out && out.r;
    let fail = CC_MSG.checkNet;
    if(r && r.kind==='blocked'){ ccSetBlocked(); return { ok:false, text:CC_MSG.blocked }; }
    if(r && (r.status===404 || r.status===410)){ fail = 'No chess.com player named '+name+'.'; CC.nf = name; }
    else if(r && r.status===429) fail = CC_MSG.checkSlow;
    else if(r && r.status<0) fail = r.kind==='offline' || navigator.onLine===false ? CC_MSG.checkOffline : CC_MSG.checkNet;
    else if(r) fail = 'Chess.com didn\u2019t answer (error '+r.status+'). Try again in a moment.';
    ccSay(fail, 'error');
    if(CC.user) ccKick();                                                  // the account you had keeps loading
    ccFire('state');
    return { ok:false, text:fail };
  }
  // archives + every non-final month now
  function ccRefresh(){
    if(!CC.user || CC.blocked) return;
    ccSay('', '');
    CC.force = true;
    if(CC.phase==='error'){ CC.phase = ''; CC.err = null; }
    if(CC.runGen===CC_GEN){ CC.again = true; ccFire('state'); return; }
    ccKick();
    ccFire('state');
  }
  // "Try again" after the run gave up: it restarts at the month that failed
  function ccRetry(){
    if(!CC.user || CC.blocked) return;
    ccSay('', '');
    if(CC.retryForce){ CC.force = true; CC.retryForce = false; }
    CC.loud = true;                    // asked for: never a quiet run (its line, then its end)
    if(CC.phase==='error'){ CC.phase = ''; CC.err = null; }
    ccKick();
    ccFire('state');
  }
  // forgets the account and its games on this device (notes on them stay)
  function ccForget(){
    const nm = ccName();
    ccCancel();
    ccResetAccount();
    CC.user = ''; CC.name = ''; CC.at = 0; CC.checking = ''; CC.nf = '';
    ccWriteSetting();
    ccDbClear();
    ccSay(nm ? 'Forgot '+nm+'. Your chess.com games were removed from this device; your notes on them are kept.' : '', 'info');
    ccFire('user'); ccFire('games');
  }
  // Game History came on screen: read the cache once, then apply A.6
  function ccShown(){
    CC.shown = true;
    if(CC.user && !CC.blocked) ccKick();
  }
  // boot, and another tab's change (storage event): the same account everywhere; IndexedDB is shared
  function ccFromStorage(live){
    const s = ccReadSetting() || { user:'', name:'', at:0, offer:'' };
    const offerChanged = s.offer!==CC.offer;
    CC.offer = s.offer;
    if(s.user!==CC.user){
      ccCancel();
      ccResetAccount();
      CC.user = s.user; CC.name = s.name; CC.at = s.at; CC.checking = ''; CC.nf = '';
      if(live){ ccSay('', ''); ccFire('user'); ccFire('games'); if(CC.user && CC.shown) ccKick(); }
    } else if(CC.user && s.name!==CC.name){
      CC.name = s.name;
      if(live){ ccRebuild(); ccFire('user'); ccFire('games'); }
    } else if(live && offerChanged) ccFire('user');
    if(live) ccRenderSettings();
  }

  // ---- Settings > Chess.com (A.1) ----
  function ccSumText(){
    if(!CC.user) return '';
    const n = CC.people, s = ccState();
    let t = '';
    if(s==='loading' || s==='waiting'){
      if(CC.read || n) t = ccNum(n)+' game'+(n===1 ? '' : 's')+' so far'+(CC.prog.cur ? ' \u00b7 loading '+ccMonthLabel(CC.prog.cur)+'\u2026' : '');
    } else {
      const ms = [];
      CC.months.forEach((m, ym)=>{ if(m.g.some(g=> !ghVsComputer(g))) ms.push(ym); });
      ms.sort();
      const range = ms.length ? (ms.length===1 || ms[0]===ms[ms.length - 1] ? ccMonthLabel(ms[0]) : ccMonthLabel(ms[0])+' to '+ccMonthLabel(ms[ms.length - 1])) : '';
      let at = CC.archAt;
      CC.months.forEach(m=>{ if(m.at > at) at = m.at; });
      t = (n ? ccNum(n)+' game'+(n===1 ? '' : 's')+(range ? ', '+range : '') : (CC.read ? 'No games on chess.com yet' : ''));
      if(at && CC.read) t += (t ? ' \u00b7 ' : '')+'checked '+relTime(at);
    }
    if(CC.mem) t += (t ? ' \u00b7 ' : '')+'kept for this visit only';
    return t;
  }
  function ccRenderSettings(){
    const $ = (id)=> document.getElementById(id);
    const status = $('cc-status');
    if(!status) return;
    const fa = document.activeElement, field = $('cc-field'), hadFocus = !!fa && fa!==document.body && !!field && field.contains(fa);
    const s = ccState();
    let label = 'Not set', cls = '';
    if(s==='blocked'){ label = 'Can\u2019t reach chess.com here'; cls = 'error'; }
    else if(s==='checking') label = 'Checking '+CC.checking+'\u2026';
    else if(s==='off'){ if(CC.nf){ label = 'No player named '+CC.nf; cls = 'error'; } }
    else if(s==='offline') label = 'Offline';
    else if(s==='loading' || s==='waiting') label = 'Loading your games\u2026';
    else if(s==='error' && !CC.people){ label = 'Couldn\u2019t load your games'; cls = 'error'; }
    else { label = 'Showing '+ccName(); cls = 'connected'; }
    status.textContent = label;
    status.classList.toggle('connected', cls==='connected');
    status.classList.toggle('error', cls==='error');
    const inp = $('cc-user'), key = CC.user ? CC.user+'|'+ccName() : '';
    if(inp && inp.dataset.k!==key){
      const prev = inp.dataset.k ? inp.dataset.k.split('|')[0] : '';
      const v = inp.value.trim().toLowerCase();
      if(fa!==inp || !v || v===prev || (CC.user && v===CC.user)){ inp.value = CC.user ? ccName() : ''; inp.dataset.k = key; }
    }
    const save = $('cc-save');
    save.disabled = !!CC.checking;
    save.textContent = CC.checking ? 'Checking\u2026' : 'Save';
    const sum = $('cc-sum'), st = ccSumText();
    sum.textContent = st; sum.hidden = !CC.user || !st;
    $('cc-acts').hidden = !CC.user;
    $('cc-refresh').disabled = s==='loading' || s==='waiting' || s==='checking' || s==='blocked';
    const msg = $('cc-msg'), m = ccMessage();
    // the plain loading line is in the summary above; the message is for errors, waits and actions
    const show = m.text && !(s==='loading' && !CC.note) ? m : { text:'', kind:'' };
    if(msg.textContent!==show.text) msg.textContent = show.text;
    msg.classList.toggle('is-error', show.kind==='error');
    if(hadFocus && (!fa.isConnected || fa.disabled || fa.closest('[hidden]'))){ if(inp) try{ inp.focus({ preventScroll:true }); }catch(e){} }
  }
  function ccSettingsOpened(){
    if(CC.user && !CC.read && !CC.blocked) ccEnsureRead(CC_GEN);
    ccRenderSettings();
  }
  function ccOpenSettings(){
    const ov = document.getElementById('settings-overlay');
    if(ov) ov.classList.add('active');
    ccSettingsOpened();
    const f = document.getElementById('cc-field');
    if(f && f.scrollIntoView) f.scrollIntoView({ block:'start' });
    const r = document.getElementById('cc-refresh');
    const t = CC.user && r && !r.disabled ? r : document.getElementById('cc-user');
    if(t){ try{ t.focus({ preventScroll:true }); }catch(e){ t.focus(); } }
  }
  document.getElementById('cc-form').addEventListener('submit', async (e)=>{
    e.preventDefault();
    if(CC.checking) return;
    const inp = document.getElementById('cc-user');
    const r = await ccSetUser(inp.value, { via:'settings' });
    const ov = document.getElementById('settings-overlay');
    if(!r.ok && ov && ov.classList.contains('active') && !inp.disabled) try{ inp.focus(); }catch(x){}
  });
  document.getElementById('cc-refresh').addEventListener('click', ()=> ccRefresh());
  document.getElementById('cc-forget').addEventListener('click', ()=>{
    const inp = document.getElementById('cc-user');
    ccForget();
    if(inp){ inp.value = ''; inp.dataset.k = ''; try{ inp.focus({ preventScroll:true }); }catch(e){} }
    ccRenderSettings();
  });
  document.getElementById('settings-fab').addEventListener('click', ()=> ccSettingsOpened());
  // A.11: the hosted copy's policy refuses api.chess.com (a refused Lichess call there says so early)
  document.addEventListener('securitypolicyviolation', (e)=>{
    try{ if(/connect-src/.test(String(e.violatedDirective || e.effectiveDirective || ''))) CC.cspAt = Date.now(); }catch(x){}
    try{ if(!CC.blocked && e.originalPolicy && !rlCspAllows(e.originalPolicy, 'api.chess.com')) ccSetBlocked(); }catch(x){}
  });
  window.addEventListener('storage', (e)=>{ if(e.key===null || e.key===CC_KEY) ccFromStorage(true); });
  ccFromStorage(false);
  ccRenderSettings();

