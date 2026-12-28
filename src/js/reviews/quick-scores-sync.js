  /* ================= QUICK SCORES ON EVERY DEVICE (qs*, 2026-11-30) =================
     The user said yes (2026-11-25; started 2026-11-30): the quick scores (qk*) and How you got ahead's moment checks (ahc*) go through
     a private Lichess study of their own, "Chess Arcade quick scores" (QS_NAME: a name no other part of the app and no older build
     reads), read once a day: a Mac makes them once, an iPad and a phone read them, the same numbers on every device. Design and
     measurements: ~/qsync-work/DESIGN.md. In short:
     - One record a game. The study's copy is final: a record of this device that isn't in the study yet gives way to one that is;
       two copies of one game (two devices sent it before reading each other's): more nodes first, then the earliest made, the same
       pick on every device. Moment checks are tied to the scores they were made from (src, at) and kept apart (QS_MB, IndexedDB
       QS_DBN); ahcFind gives the study's copy first, then this device's own.
     - Only a device that made a record sends it (r.f marks one that came from the study; r.u one the study has), into chapters of
       its own ("qs-<dev>-<seq>"), never into another device's. It reads before it sends (once a visit, and when the read is two
       hours old), sends at most every 30 minutes, and never what the study has.
     - Reads: once a day (QS_DAY), Sync now in Settings, never during a game of yours (hraPlaying), one Lichess request at a time
       beside the other syncs (hrsApi), nothing for 65 s after a 429. A read that misses a part adds games that had nothing,
       replaces nothing, marks nothing missing and is tried again.
     - Tokens: ASCII, versioned (q1 / m1 inside comments marked aqs1), each with its own checksum; a broken one is skipped.
     - A phone loads the quick scores once a read found some (gevReady); never in Repertoire Lab (hrsOn). Writing needs
       navigator.locks (one tab at a time); without them this device only reads. QS_OK = false turns it off (the kits). */
  var QS_OK = true, QS_NAME = 'Chess Arcade quick scores', QS_LS = 'wavyChessPrepQuickSync', QS_DBN = 'wavyChessPrepQuickSync', QS_TAG = 'aqs1';
  var QS_DAY = 72000e3, QS_FRESH = 7200e3, QS_WRITE_MS = 1800e3, QS_GAP_MS = 600e3, QS_BOOT_MS = 20000, QS_TICK_MS = 60000, QS_HOLD_MS = 600e3, QS_MAX = 40000, QS_BATCH = 4;
  var QS_S = null, QS_P = null, QS_T = 0, QS_AGAIN = false, QS_FULL = false, QS_ST = { status:'idle', detail:'' }, QS_MB = new Map(), QS_SENT = new Map(), QS_TRY = new Map(), QS_SHORT = new Map();
  var QS_OPEN = null, QS_READ = 0, QS_RETRY = 0, QS_ERRN = 0, QS_LISTED = false, QS_WR = '', QS_IDBP = null, QS_LOADP = null, QS_LOADED = false, QS_BC = null, QS_T0 = Date.now(), QS_RAN = 0, QS_DONE = false, QS_LAST = null, QS_POSTED = false;
  function qsOn(){ return !!QS_OK && hrsOn() && typeof indexedDB!=='undefined'; }
  function qsState(){ if(!QS_S && qsOn()) qsLoadState(); return QS_S; }
  // this device has read quick scores from the study (a phone then loads them for the cards)
  function qsHas(){ const S = qsState(); return !!S && S.got > 0; }
  function qsLocks(){ return !!(navigator.locks && typeof navigator.locks.request==='function'); }
  // ---- the text: a record's scores (one character code each, qkChr) as differences from the one before, zigzag, in 1 to 3
  // characters: 40 that end a number, 24 that go on (bijective, so every text is one list of numbers) ----
  var QS_A = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-', QS_TN = 40, QS_CN = 24;
  function qsScOk(c){ return c===1 || (c >= 1000 && c <= 9000) || (c >= 9500 && c <= 10500); }
  function qsScEnc(s){
    let out = '', prev = 5000;
    for(let i = 0; i < s.length; i++){
      const c = s.charCodeAt(i), d = c - prev;
      let r = d >= 0 ? 2*d : -2*d - 1, n = QS_TN, k = 0;
      prev = c;
      while(r >= n){ r -= n; n *= QS_CN; k++; }
      for(let j = 0; j < k; j++){ out += QS_A.charAt(QS_TN + r % QS_CN); r = Math.floor(r / QS_CN); }
      out += QS_A.charAt(r);
    }
    return out;
  }
  function qsScDec(t, len){
    if(typeof t!=='string' || t.length < len || t.length > 3*len) return null;
    const out = new Array(len);
    let i = 0, prev = 5000;
    for(let p = 0; p < len; p++){
      let r = 0, mul = 1, base = 0, n = QS_TN, k = 0;
      for(;;){
        if(i >= t.length) return null;
        const x = QS_A.indexOf(t.charAt(i++));
        if(x < 0) return null;
        if(x < QS_TN){ r += x * mul; break; }
        r += (x - QS_TN) * mul; mul *= QS_CN; base += n; n *= QS_CN;
        if(++k > 2) return null;
      }
      const z = base + r;
      prev += z % 2 ? -(z + 1) / 2 : z / 2;
      if(!qsScOk(prev)) return null;
      out[p] = String.fromCharCode(prev);
    }
    return i===t.length ? out.join('') : null;
  }
  // a quick-score record: q<QK_V>:id:h:n:nodes:made at:scores:checksum ('' when it can't be sent)
  function qsEnc(r){
    if(!qkOkRec(r) || !(r.nd > 0) || !(r.at > 0)) return '';
    for(let i = 0; i < r.s.length; i++) if(!qsScOk(r.s.charCodeAt(i))) return '';
    const t = 'q'+r.v+':'+r.k+':'+r.h+':'+r.n.toString(36)+':'+Math.round(r.nd).toString(36)+':'+Math.floor(r.at).toString(36)+':'+qsScEnc(r.s);
    return t+':'+gnFnv(t);
  }
  function qsDec(t){
    if(typeof t!=='string' || t.length > HRS_CMT) return null;
    const p = t.split(':');
    if(p.length!==8 || p[0]!=='q'+QK_V || gnFnv(t.slice(0, t.lastIndexOf(':')))!==p[7]) return null;
    if(!HRS_GID.test(p[1]) || !/^[0-9a-f]{8}$/.test(p[2]) || !/^[0-9a-z]{1,3}$/.test(p[3]) || !/^[0-9a-z]{1,6}$/.test(p[4]) || !/^[0-9a-z]{1,10}$/.test(p[5])) return null;
    const n = parseInt(p[3], 36), nd = parseInt(p[4], 36), at = parseInt(p[5], 36);
    if(!(n > 0 && n <= 3000) || !(nd > 0) || !(at > 0 && at <= Date.now() + 86400e3)) return null;
    const s = qsScDec(p[6], n + 1);
    return s ? { k:p[1], h:p[2], n, v:QK_V, nd, at, s } : null;
  }
  // a moment check: m<AHC_V>:id:h:n:src:at of its scores:rows:checksum; a row = side, kind (n: none), then p, j0+1, jf+1,
  // moves that held, low clock, in base 36 (the lines it read are not sent: nothing on screen reads them)
  var QS_SRC = { review:'r', lichess:'l', quick:'q' }, QS_SRCN = { r:'review', l:'lichess', q:'quick' };
  function qsBasis(h, n, src, at){ return h+'.'+n+'.'+src+'.'+Math.floor(at || 0); }
  function qsMOk(r){
    return ahcOkRec(r) && !!QS_SRC[r.src] && r.at >= 0 && r.m.length <= 40 && r.m.every(x=> Array.isArray(x) && (x[0]==='w' || x[0]==='b') && /^[ctpg]?$/.test(String(x[4]))
      && [x[1], x[2], x[3], x[5] || 0].every(v=> Number.isInteger(v) && v >= -1 && v <= r.n + 1) && x[1] >= 0);
  }
  function qsMEnc(r){
    if(!qsMOk(r)) return '';
    const t = 'm'+r.v+':'+r.k+':'+r.h+':'+r.n.toString(36)+':'+QS_SRC[r.src]+':'+Math.floor(r.at).toString(36)+':'
      +r.m.map(x=> x[0]+(x[4] || 'n')+[x[1], x[2] + 1, x[3] + 1, x[5] || 0, x[6] ? 1 : 0].map(v=> v.toString(36)).join('.')).join(',');
    return t+':'+gnFnv(t);
  }
  function qsMDec(t){
    if(typeof t!=='string' || t.length > HRS_CMT) return null;
    const p = t.split(':');
    if(p.length!==8 || p[0]!=='m'+AHC_V || gnFnv(t.slice(0, t.lastIndexOf(':')))!==p[7]) return null;
    if(!HRS_GID.test(p[1]) || !/^[0-9a-f]{8}$/.test(p[2]) || !/^[0-9a-z]{1,3}$/.test(p[3]) || !QS_SRCN[p[4]] || !/^[0-9a-z]{1,10}$/.test(p[5])) return null;
    const n = parseInt(p[3], 36), at = parseInt(p[5], 36), m = [];
    if(!(n > 0 && n <= 3000) || at > Date.now() + 86400e3) return null;
    if(p[6]) for(const x of p[6].split(',')){
      const y = /^([wb])([ctpgn])([0-9a-z]{1,3})\.([0-9a-z]{1,3})\.([0-9a-z]{1,3})\.([0-9a-z]{1,3})\.([01])$/.exec(x);
      if(!y || m.length >= 40) return null;
      const v = [3, 4, 5, 6].map(i=> parseInt(y[i], 36));
      if(v[0] > n || v[1] > n + 2 || v[2] > n + 2) return null;
      m.push([y[1], v[0], v[1] - 1, v[2] - 1, y[2]==='n' ? '' : y[2], v[3], Number(y[7]), {}]);
    }
    return { k:p[1], h:p[2], n, v:AHC_V, src:QS_SRCN[p[4]], at, m, t };
  }
  // ---- chapters: as the reviews' (hrsPack: comments of HRS_CMT characters, HRS_PER a chapter, HRS_PARTS chapters a study) ----
  function qsPgn(dev, seq, comments){
    const c = comments.map((L, i)=> HRS_MV[i]+' { '+QS_TAG+' '+L.join(' ')+' }');
    if(!c.length) c.push(HRS_MV[0]);
    return '[Event "'+QS_NAME+'"]\n[Result "*"]\n[ChapterName "qs-'+dev+'-'+seq+'"]\n\n{ Quick engine scores kept by Chess Arcade for your other devices. '+QS_TAG+' @'+dev+'-'+seq+' } '+c.join(' ')+' *';
  }
  // one chapter of the study's export: { s, c, dev, seq, toks (as written), q, m }; null when it isn't one of ours
  function qsChapter(text){
    const u = /\[ChapterURL "[^"]*\/study\/(\w{8})\/(\w{8})"\]/.exec(text);
    if(!u) return null;
    const out = { s:u[1], c:u[2], dev:'', seq:0, toks:[], q:[], m:[], ours:false }, re = /\{([^}]*)\}/g;
    let m;
    while((m = re.exec(text))){
      const w = m[1].trim().split(/\s+/), i = w.indexOf(QS_TAG);
      if(i < 0) continue;
      out.ours = true;
      for(let j = i + 1; j < w.length; j++){
        const t = w[j];
        if(t.charAt(0)==='@'){ const d = /^@([a-z0-9]{6})-(\d{1,6})$/.exec(t); if(d){ out.dev = d[1]; out.seq = Number(d[2]); } continue; }
        if(t.length > HRS_CMT || out.toks.length >= 3000) continue;
        const q = t.charAt(0)==='q' ? qsDec(t) : null, x = !q && t.charAt(0)==='m' ? qsMDec(t) : null;
        if(q){ out.q.push(q); out.toks.push(t); }
        else if(x){ out.m.push(x); out.toks.push(t); }
        else if(/^[qm]\d{1,3}:[!-z|~]+$/.test(t) && t.split(':')[0]!=='q'+QK_V && t.split(':')[0]!=='m'+AHC_V) out.toks.push(t);          // a newer build's: kept as it came
      }
    }
    return out.ours ? out : null;
  }
  function qsPart(name){
    if(name===QS_NAME) return 1;
    const m = typeof name==='string' && name.indexOf(QS_NAME+' (')===0 ? /^ \((\d{1,3})\)$/.exec(name.slice(QS_NAME.length)) : null;
    return m ? Math.max(2, Number(m[1]) || 2) : 0;
  }
  // ---- the sync's own state (localStorage QS_LS): this device's tag, the account, the studies, when it last read and wrote ----
  function qsCleanState(o){
    const S = { v:1, dev:hrsTag(), user:'', tk:'', wr:'', studies:[], listAt:0, readAt:0, wroteAt:0, seq:0, stop:0, got:0 };
    if(!o || typeof o!=='object') return S;
    if(/^[a-z0-9]{6}$/.test(String(o.dev || ''))) S.dev = o.dev;
    if(typeof o.user==='string') S.user = o.user.slice(0, 40);
    if(/^[0-9a-f]{8}$/.test(String(o.tk || ''))) S.tk = o.tk;
    if(/^[a-z0-9]{12}$/.test(String(o.wr || ''))) S.wr = o.wr;
    if(Array.isArray(o.studies)) o.studies.slice(0, 60).forEach(x=>{ if(x && /^\w{8}$/.test(String(x.id || ''))) S.studies.push({ id:x.id, part:Math.max(1, Number(x.part) || 1), count:Math.max(0, Number(x.count) || 0) }); });
    ['listAt', 'readAt', 'wroteAt', 'seq', 'stop', 'got'].forEach(k=>{ if(Number.isFinite(o[k]) && o[k] >= 0) S[k] = o[k]; });
    ['listAt', 'readAt', 'wroteAt', 'stop'].forEach(k=>{ if(S[k] > Date.now() + 60000) S[k] = 0; });
    return S;
  }
  // (at the start of every run, inside the lock: another tab's run may have changed it; one that wrote since means a read first)
  function qsLoadState(){
    let o = null;
    try{ o = JSON.parse(localStorage.getItem(QS_LS) || 'null'); }catch(e){ o = null; }
    const was = QS_S;
    QS_S = qsCleanState(o);
    if(!o) qsSaveState();
    if(QS_S.wr!==QS_WR){ if(was){ QS_OPEN = null; QS_READ = 0; } QS_WR = QS_S.wr; }
  }
  function qsSaveState(){ if(QS_S) try{ localStorage.setItem(QS_LS, JSON.stringify(QS_S)); }catch(e){} }
  function qsWrote(){ QS_S.wr = hrsTag()+hrsTag(); QS_WR = QS_S.wr; QS_POSTED = true; qsSaveState(); }
  function qsGone(id){ const S = QS_S; S.studies = S.studies.filter(x=> x.id!==id); if(QS_OPEN && QS_OPEN.s===id) QS_OPEN = null; S.listAt = 0; QS_SHORT.delete(id); }
  // ---- the study's moment checks on this device (IndexedDB QS_DBN, store m, key b = id|basis) ----
  function qsIdb(){
    return QS_IDBP || (QS_IDBP = new Promise((res)=>{
      try{
        const q = indexedDB.open(QS_DBN, 1);
        q.onupgradeneeded = ()=>{ try{ q.result.createObjectStore('m', { keyPath:'b' }); }catch(e){} };
        q.onsuccess = ()=>{ const db = q.result; db.onversionchange = ()=>{ try{ db.close(); }catch(e){} QS_IDBP = Promise.resolve(null); }; db.onclose = ()=>{ QS_IDBP = null; }; res(db); };
        q.onerror = ()=> res(null); q.onblocked = ()=> res(null);
      }catch(e){ res(null); }
    }));
  }
  function qsLoadDb(again){
    if(QS_LOADED && !again) return Promise.resolve(true);
    if(QS_LOADP) return QS_LOADP;
    return QS_LOADP = (async ()=>{
      const db = await Promise.race([qsIdb(), pdbNap(QK_OPEN).then(()=> 'late')]);
      const L = db && db!=='late' ? await qkAll(db, 'm') : null;
      QS_LOADP = null;
      if(!L){ if(db!=='late') QS_IDBP = null; return false; }
      const M = new Map();
      L.forEach(r=>{ if(r && typeof r.t==='string' && typeof r.b==='string' && qsMOk(r)){ let G = M.get(r.k); if(!G) M.set(r.k, G = new Map()); G.set(qsBasis(r.h, r.n, r.src, r.at), r); } });
      QS_MB = M; QS_LOADED = true;
      return true;
    })();
  }
  // many records in one transaction; false when they weren't all kept
  function qsPutMany(dbp, store, recs){
    if(!recs.length) return Promise.resolve(true);
    const p = dbp.then(db=> new Promise(res=>{
      if(!db){ res(false); return; }
      try{
        const t = db.transaction(store, 'readwrite'), o = t.objectStore(store);
        t.oncomplete = ()=> res(true);
        t.onabort = t.onerror = (e)=>{ try{ if(e && e.preventDefault) e.preventDefault(); }catch(x){} res(false); };
        recs.forEach(r=> o.put(r));
      }catch(e){ res(false); }
    }));
    return Promise.race([p, pdbNap(QK_WRITE + recs.length * 5).then(()=> false)]);
  }
  // a game's moment check made from these scores: the study's copy, else this device's own
  function ahcFind(id, h, n, src, at){
    const G = QS_MB.get(id), f = G ? G.get(qsBasis(h, n, src, at)) : null;
    if(f) return f;
    const r = AHC_DB.get(id);
    return r && r.h===h && r.n===n && r.src===src && r.at===(at || 0) ? r : null;
  }
  // ---- what this device sends: its own records the study doesn't have (r.u), a moment check only while its scores are the ones
  // other devices have too (a review, Lichess's analysis, or the quick record this device holds now) ----
  function qsKey(r){ return 'q:'+r.k+'.'+r.h; }
  function qsMKey(r){ return 'm:'+r.k+'.'+qsBasis(r.h, r.n, r.src, r.at); }
  function qsOwnQ(r){ return !r.f && r.v===QK_V && r.n <= 1500; }
  function qsMShare(r, R){
    if(r.v!==AHC_V || !QS_SRC[r.src]) return false;
    if(r.src==='lichess') return true;
    if(r.src==='quick'){ const q = QK_DB.get(r.k); return !!q && q.h===r.h && q.n===r.n && q.at===r.at; }
    const a = HRS.get(r.k+'.'+r.h), o = R[r.k];
    return (!!a && a.n===r.n && a.at===r.at) || (!!o && o.h===r.h && o.n===r.n && o.at===r.at);
  }
  function qsPendN(){
    let n = 0;
    const R = ojRevs();
    QK_DB.forEach(r=>{ if(!r.u && qsOwnQ(r) && (QS_TRY.get(qsKey(r)) || 0) < 2) n++; });
    AHC_DB.forEach(r=>{ if(!r.u && (QS_TRY.get(qsMKey(r)) || 0) < 2 && qsMShare(r, R)) n++; });
    return n;
  }
  function qsPend(){
    const out = [], R = ojRevs();
    QK_DB.forEach(r=>{ if(r.u || !qsOwnQ(r)) return; const k = qsKey(r); if((QS_TRY.get(k) || 0) >= 2) return; const t = qsEnc(r); if(t && t.length <= HRS_CMT - 6) out.push({ k, t, r, q:1 }); });
    AHC_DB.forEach(r=>{ if(r.u || !qsMShare(r, R)) return; const k = qsMKey(r); if((QS_TRY.get(k) || 0) >= 2) return; const t = qsMEnc(r); if(t && t.length <= HRS_CMT - 6) out.push({ k, t, r, q:0 }); });
    return out.sort((a, b)=> b.q - a.q || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
  }
  // two copies of one game in the study: more nodes, then the earliest made (then the text: the same pick on every device); two
  // checks of one moment from the same scores: the first by their text
  function qsBetter(a, b){ return a.nd!==b.nd ? a.nd > b.nd : a.at!==b.at ? a.at < b.at : a.s!==b.s ? a.s < b.s : a.dev < b.dev; }
  function qsMBetter(a, b){ return a.t < b.t; }
  // what a read found, into this device. all: every study read whole (only then does anything replace what is here, or count as
  // missing from the study)
  async function qsMerge(chs, all){
    const S = QS_S, Q = new Map(), M = new Map(), have = new Set(), put = [], mput = [], uq = [], um = [];
    let nq = 0, nm = 0, foreign = false, lost = 0;
    chs.forEach(c=>{
      const own = c.dev===S.dev;
      c.q.forEach(x=>{
        if(++nq > QS_MAX) return;
        x.dev = c.dev; have.add(qsKey(x));
        if(own && !QK_DB.has(x.k)) foreign = true;          // in this device's chapters, yet not here: another browser has its tag
        let B = Q.get(x.k); if(!B) Q.set(x.k, B = new Map());
        const key = x.h+'.'+x.n, b = B.get(key);
        if(!b || qsBetter(x, b)) B.set(key, x);
      });
      c.m.forEach(x=>{
        if(++nm > QS_MAX) return;
        x.dev = c.dev; have.add(qsMKey(x));
        let B = M.get(x.k); if(!B) M.set(x.k, B = new Map());
        const key = qsBasis(x.h, x.n, x.src, x.at), b = B.get(key);
        if(!b || qsMBetter(x, b)) B.set(key, x);
      });
    });
    if(foreign){ S.dev = hrsTag(); S.seq = 0; QS_OPEN = null; }          // chapters of its own from now on
    Q.forEach((B, id)=>{
      const L = QK_DB.get(id);
      let b = null;
      if(L) b = B.get(L.h+'.'+L.n) || null;          // (another list of moves for this game: this device's stays)
      else B.forEach(x=>{ if(!b || qsBetter(x, b)) b = x; });
      if(!b || (L && L.at===b.at && L.nd===b.nd && L.s===b.s)) return;
      if(L && (L.nd > b.nd || !all)) return;          // more nodes here (it goes up); or a part wasn't read: nothing is replaced
      const r = { k:id, h:b.h, n:b.n, v:QK_V, nd:b.nd, at:b.at, s:b.s };
      if(b.dev!==S.dev) r.f = 1; else r.u = 1;
      QK_DB.set(id, r); put.push(r);
    });
    M.forEach((B, id)=>{
      let G = QS_MB.get(id);
      B.forEach((x, key)=>{
        const cur = G ? G.get(key) : null;
        if(cur && (cur.t===x.t || !all)) return;
        const r = { b:id+'|'+key, k:id, h:x.h, n:x.n, v:AHC_V, src:x.src, at:x.at, m:x.m, t:x.t };
        if(!G) QS_MB.set(id, G = new Map());
        G.set(key, r); mput.push(r);
      });
    });
    if(all && nq <= QS_MAX && nm <= QS_MAX){
      // this device's own records: the study has them (u) or not (sent again); sent this visit and not there: Lichess didn't keep them
      QK_DB.forEach(r=>{ if(r.f) return; const u = have.has(qsKey(r)) ? 1 : 0; if((r.u || 0)!==u){ r.u = u; uq.push(r); } });
      AHC_DB.forEach(r=>{ const u = have.has(qsMKey(r)) ? 1 : 0; if((r.u || 0)!==u){ r.u = u; um.push(r); } });
      QS_SENT.forEach((seq, k)=>{ if(!have.has(k)) lost++; });
      QS_SENT.clear();
      if(lost > 5) S.stop = Date.now();
      let o = null;
      chs.forEach(c=>{ if(c.dev===S.dev){ S.seq = Math.max(S.seq, c.seq); if(!o || c.seq > o.seq) o = c; } });
      const toks = o ? [...new Set(o.toks)] : [];
      QS_OPEN = o && hrsPack(toks).length <= 1 ? { s:o.s, c:o.c, seq:o.seq, toks } : null;
    } else chs.forEach(c=>{ if(c.dev===S.dev) S.seq = Math.max(S.seq, c.seq); });
    const ok = (await Promise.all([qsPutMany(qkIdb(), 'g', put.concat(uq)), qsPutMany(qsIdb(), 'm', mput), qsPutMany(ahcIdb(), 'm', um)])).every(Boolean);
    if(put.length && QK_BC) try{ QK_BC.postMessage({ puts:put }); }catch(e){}
    if(mput.length && QS_BC) try{ QS_BC.postMessage({ mb:1 }); }catch(e){}
    if(put.length || mput.length){ QK.todo = null; AHC.todo = null; qkNews(true); }
    if(nq || nm) S.got = 1;
    return { ok, q:nq, m:nm, put:put.length, mput:mput.length, lost, foreign };
  }
  // ---- Lichess (hrsApi: one request at a time, never beside the notes', Saved Puzzles', Game History's or the reviews') ----
  async function qsList(user, same){
    const S = QS_S, r = await hrsApi('/api/study/by/'+encodeURIComponent(user), { headers:{ Accept:'application/x-ndjson' } });
    same();
    if(!r.ok) throw new Error('couldn\u2019t list your studies ('+r.status+')');
    const all = new Map();
    r.text.split('\n').forEach(l=>{ let x = null; try{ x = JSON.parse(l); }catch(e){ x = null; } if(x && /^\w{8}$/.test(String(x.id || ''))) all.set(x.id, String(x.name || '')); });
    for(const st of S.studies.slice()){
      if(all.has(st.id)){ if(all.get(st.id) && !qsPart(all.get(st.id))) qsGone(st.id); continue; }          // renamed on lichess.org: no longer read
      const h = await hrsApi('/api/study/'+st.id+'.pgn', { method:'HEAD', auth:false });
      same();
      if(h.status===404) qsGone(st.id);
    }
    let news = 0;
    all.forEach((name, id)=>{ const part = qsPart(name); if(part && !S.studies.some(y=> y.id===id)){ S.studies.push({ id, part, count:0 }); news++; } });
    S.studies.sort((a, b)=> a.part - b.part || (a.id < b.id ? -1 : 1));
    S.listAt = Date.now(); QS_LISTED = true;
    qsSaveState();
    return news;
  }
  async function qsReadAll(user, same){
    const S = QS_S, chs = [];
    if(!S.studies.length || Date.now() - S.listAt > QS_FRESH) await qsList(user, same);
    let bad = '', kb = 0, n = 0, req = 0;
    for(let i = 0; i < S.studies.length; i++){
      const st = S.studies[i];
      const r = await hrsApi('/api/study/'+st.id+'.pgn?clocks=false&comments=true&variations=false');
      same(); req++;
      if(r.status===404){
        const h = await hrsApi('/api/study/'+st.id+'.pgn', { method:'HEAD', auth:false });
        same();
        if(h.status===404){ qsGone(st.id); i--; continue; }
      }
      // a reply that failed, came empty or was cut off is no read: what it holds counts, nothing is missing, it's tried again
      const whole = r.ok && /(?:\*|1-0|0-1|1\/2-1\/2)\s*$/.test(r.text);
      if(!r.ok){ bad = bad || 'couldn\u2019t read the study ('+r.status+')'; continue; }
      if(!whole) bad = bad || 'the study came back cut off';
      let k = 0, t0 = performance.now();
      for(const g of r.text.trim().split(/\n\n(?=\[)/)){
        if(!g) continue;
        k++;
        const c = qsChapter(g);
        if(c) chs.push(c);
        if(performance.now() - t0 > 8){ await pdbNap(0); t0 = performance.now(); }
      }
      kb += r.text.length; n += k;
      if(whole && k < st.count){          // fewer chapters than it had: deleted on lichess.org when the next read says the same
        if(QS_SHORT.get(st.id)!==k){ QS_SHORT.set(st.id, k); bad = bad || 'some chapters didn\u2019t come'; }
        else { QS_SHORT.delete(st.id); st.count = k; }
      } else if(whole){ QS_SHORT.delete(st.id); st.count = k; }
    }
    same();
    const got = await qsMerge(chs, !bad);
    QS_LAST = { kb:Math.round(kb / 1024), chapters:n, q:got.q, m:got.m, put:got.put, mput:got.mput, lost:got.lost, all:!bad, req, at:Date.now() };
    if(!got.ok) throw new Error('this device\u2019s storage didn\u2019t keep them');
    if(bad) throw new Error(bad);
    S.readAt = QS_READ = Date.now();
    qsSaveState();
  }
  async function qsWriteAll(user, same){
    const S = QS_S;
    if(S.stop && Date.now() - S.stop < 86400e3) return;
    let pend = qsPend();
    if(!pend.length) return;
    const bad = (r, what)=>{ if(r.status===401 || r.status===403) throw new Error('Lichess refused a change ('+r.status+')'); throw new Error('couldn\u2019t '+what+' ('+r.status+')'); };
    const sent = (L, seq)=>{
      const q = [], m = [];
      L.forEach(x=>{ QS_SENT.set(x.k, seq); QS_TRY.set(x.k, (QS_TRY.get(x.k) || 0) + 1); x.r.u = 1; (x.q ? q : m).push(x.r); });
      qsPutMany(qkIdb(), 'g', q); qsPutMany(ahcIdb(), 'm', m);
    };
    // into this device's open chapter, as many as fit
    if(QS_OPEN){
      const O = QS_OPEN, add = [];
      for(const x of pend){ if(hrsPack(O.toks.concat(add.map(y=> y.t), [x.t])).length > 1) break; add.push(x); }
      if(add.length){
        const toks = O.toks.concat(add.map(x=> x.t));
        qsWrote();
        const r = await hrsApi('/api/study/'+O.s+'/'+O.c+'/moves', { method:'POST', body:new URLSearchParams({ pgn:qsPgn(S.dev, O.seq, hrsPack(toks)[0]) }) });
        if(!r.ok && r.status!==400 && r.status!==404) same();
        if(r.status===400 || r.status===404){
          // the chapter is gone: what it held is sent again, in a new one
          QS_OPEN = null;
          const gone = new Set(O.toks.map(t=>{ const x = qsDec(t) || qsMDec(t); return x ? (x.s ? qsKey(x) : qsMKey(x)) : ''; }));
          QK_DB.forEach(r=>{ if(!r.f && r.u && gone.has(qsKey(r))) r.u = 0; });
          AHC_DB.forEach(r=>{ if(r.u && gone.has(qsMKey(r))) r.u = 0; });
          const sx = S.studies.find(x=> x.id===O.s);
          if(r.status===404 && sx && sx.count > 0) sx.count--;
          pend = qsPend();
        } else if(!r.ok) bad(r, 'add quick scores');
        else { O.toks = toks; sent(add, O.seq); pend = pend.filter(x=> !add.includes(x)); }
        same();          // (a game that began meanwhile: what Lichess kept is booked first)
      }
    }
    // the rest in new chapters, up to QS_BATCH a request
    const enc = new Map(pend.map(x=> [x.t, x]));
    const chapters = hrsPack([...enc.keys()]).map(c=> ({ c, xs:[].concat(...c).map(t=> enc.get(t)), tries:0 }));
    while(chapters.length){
      let st = S.studies.filter(x=> x.count < HRS_PARTS).sort((a, b)=> a.part - b.part)[0], initial = false;
      if(!st){
        if(!QS_LISTED){          // another device may have made one since
          if(await qsList(user, same)){ await qsReadAll(user, same); return qsWriteAll(user, same); }
          continue;
        }
        const part = S.studies.reduce((m, x)=> Math.max(m, x.part), 0) + 1;
        if(part > 50) throw new Error('Lichess didn\u2019t take the quick scores');
        QS_POSTED = true;
        const id = await hrsCall(()=> spCreateStudy(QS_NAME+(part > 1 ? ' ('+part+')' : '')));
        st = { id, part, count:0 };
        S.studies.push(st); S.listAt = 0; initial = true;
        qsSaveState();
        same();          // (kept first: after a game that began meanwhile, this study is used, not another made)
      }
      const batch = chapters.slice(0, Math.max(1, Math.min(QS_BATCH, HRS_PARTS - st.count)));
      batch.forEach(b=>{ b.seq = ++S.seq; });
      qsWrote();
      const body = new URLSearchParams({ pgn:batch.map(b=> qsPgn(S.dev, b.seq, b.c)).join('\n\n'), orientation:'white' });
      if(initial) body.set('initial', 'true');          // drops the empty chapter a new study starts with
      const r = await hrsApi('/api/study/'+st.id+'/import-pgn', { method:'POST', body });
      if(!r.ok) same();
      if(r.status===404){ qsGone(st.id); throw new Error('the study is gone'); }
      if(r.status===413 && QS_BATCH > 1){ QS_BATCH = 1; continue; }          // too much at once for Lichess: a chapter a request
      if(!r.ok) bad(r, 'add quick scores to the study');
      let data = null;
      try{ data = JSON.parse(r.text); }catch(e){ data = null; }
      const got = {};
      ((data && data.chapters) || []).forEach(ch=>{ const m = /qs-([a-z0-9]{6})-(\d{1,6})\b/.exec(String(ch.name || '')); if(m && m[1]===S.dev && /^\w{8}$/.test(String(ch.id || ''))) got[m[2]] = String(ch.id); });
      let added = 0;
      batch.forEach(b=>{
        const c = got[b.seq];
        if(!c) return;
        added++; st.count++;
        sent(b.xs, b.seq);
        QS_OPEN = { s:st.id, c, seq:b.seq, toks:[].concat(...b.c) };
      });
      qsSaveState();
      same();          // (a game that began meanwhile: the chapters Lichess made are booked first, so none goes twice)
      if(!added) throw new Error('Lichess didn\u2019t take the quick scores');          // or took them and didn't say: read before sending again
      for(let i = 0; i < batch.length; i++){ const b = chapters.shift(); if(!got[b.seq]){ b.tries++; chapters.push(b); } }
      if(chapters.some(b=> b.tries > 2)) throw new Error('Lichess didn\u2019t take the quick scores');
    }
    S.wroteAt = Date.now();
    qsSaveState();
  }
  // ---- a run: read when due (once a day; before sending), then send what this device made ----
  function qsBusy(){ return hraPlaying(); }          // a game of yours is on (here, in another tab, or on Lichess): never then
  function qsSoon(ms, full){
    if(!qsOn() || !getLichessToken()) return;
    if(full) QS_FULL = true;
    const at = Date.now() + Math.max(ms || 0, spBackoffUntil - Date.now() + 250, QS_RETRY - Date.now());
    if(QS_T && qsSoon.at <= at) return;
    clearTimeout(QS_T);
    qsSoon.at = at;
    QS_T = setTimeout(()=>{ QS_T = 0; qsSync(); }, Math.max(0, at - Date.now()));
  }
  function qsSync(full){
    clearTimeout(QS_T); QS_T = 0;
    if(!qsOn()) return Promise.resolve(false);
    if(full) QS_FULL = true;
    if(QS_P){ QS_AGAIN = true; return QS_P; }
    const done = (v)=>{ QS_P = null; if(QS_AGAIN){ QS_AGAIN = false; if(QS_FULL) qsSoon(1500); } return v; };
    QS_P = qsRun1().then(done, ()=> done(false));
    return QS_P;
  }
  async function qsRun1(){
    qsState();
    if(!getLichessToken()){ QS_DONE = true; qsSet('off'); return false; }
    if(HRS_CSP){ QS_DONE = true; qsSet('csp'); return false; }
    if(qsBusy()){ if(QS_FULL) qsSet('wait'); return false; }          // (the next tick, after the game)
    if(Date.now() < spBackoffUntil){ qsSoon(0); return false; }
    if(hrsOthers()){ qsSoon(3000); return false; }
    const L = navigator.locks;
    if(!qsLocks()) return qsRun2(false);
    return L.request('wavyChessPrepQuickSync', { ifAvailable:true }, (k)=>{ if(!k){ qsSoon(6000); return false; } return qsRun2(true); });
  }
  async function qsRun2(lock){
    qsLoadState();
    const S = QS_S, tk = hrsTk();
    const same = ()=>{ if(hrsTk()!==tk) throw new Error('the account changed'); if(qsBusy()){ const e = new Error('a game is on'); e.game = true; throw e; } };
    const was = QS_ST, forced = QS_FULL;
    QS_LISTED = false; QS_POSTED = false;
    qsSet('busy');
    try{
      // the device's stores first: nothing counts as missing here before they are read
      if(!QK_LOADED) qkLoad();
      ahcLoad();
      const db = qsLoadDb();
      for(let i = 0; i < 120 && !(QK_LOADED && AHC.loaded); i++){ await pdbNap(100); if(i % 20===19){ qkLoad(); ahcLoad(); } }
      if(!(QK_LOADED && AHC.loaded && await db)) throw new Error('this device\u2019s storage didn\u2019t answer');
      const access = await hrsCall(()=> spStudyAccess());
      same();
      if(access!=='ok'){ qsSet(access); return false; }
      const info = await hrsCall(()=> liTokenInfo()), uid = info ? info.userId : '';
      same();
      if(!uid) throw new Error('couldn\u2019t read your Lichess account');
      if(S.user && S.user!==uid){          // another Lichess account: its own study; what this device has stays
        S.studies = []; S.listAt = 0; S.readAt = 0; S.stop = 0; QS_READ = 0; QS_OPEN = null; QS_SENT.clear(); QS_TRY.clear(); QS_SHORT.clear();
        const q = [], m = [];
        QK_DB.forEach(r=>{ if(r.u){ r.u = 0; q.push(r); } }); AHC_DB.forEach(r=>{ if(r.u){ r.u = 0; m.push(r); } });
        qsPutMany(qkIdb(), 'g', q); qsPutMany(ahcIdb(), 'm', m);
      }
      S.user = uid; S.tk = tk;
      qsSaveState();
      const send = lock && (QS_FULL || qsPendN() > 0);
      if(QS_FULL || Date.now() - S.readAt > QS_DAY || (send && (!QS_READ || Date.now() - QS_READ > QS_FRESH))){
        QS_FULL = false;
        await qsReadAll(uid, same);
      }
      if(send && QS_READ) await qsWriteAll(uid, same);
      QS_ERRN = 0; QS_RETRY = 0;
      qsSet('ok');
      return true;
    }catch(e){
      if(forced) QS_FULL = true;
      if(e && e.game){
        if(QS_POSTED){ S.listAt = 0; QS_READ = 0; }          // a change was on its way: read before anything is sent again
        qsSet(forced ? 'wait' : was.status==='busy' ? 'idle' : was.status, was.detail); return false; }
      if(e && e.busy){ qsSet(S.readAt ? 'ok' : 'idle'); qsSoon(5000); return false; }
      if(e && e.message==='no connection') await pdbNap(80);
      if(HRS_NOLI){ HRS_CSP = true; qsSet('csp'); return false; }
      const slow = e && e.status===429;
      if(slow) spBackoffUntil = Math.max(spBackoffUntil, Date.now() + 65000);
      S.listAt = 0; QS_READ = 0;          // what was sent may have arrived all the same: read before anything is sent again
      QS_RETRY = Date.now() + (slow ? 65000 : [90e3, 300e3, 1800e3][Math.min(2, QS_ERRN++)]);
      if(slow) qsSet('rest'); else qsSet('error', (e && e.message) || '');
      return false;
    } finally { QS_DONE = true; QS_RAN = Date.now(); qsSaveState(); }
  }
  // the quick pass waits for this visit's first read when one is due and the study is known (it would score games another device
  // has), ten minutes at most
  function qsHold(){ const S = qsState(); return !QS_DONE && !!S && S.studies.length > 0 && !!getLichessToken() && Date.now() - S.readAt > QS_DAY && Date.now() - QS_T0 < QS_HOLD_MS; }
  // every minute: a read once a day; what this device made, at most every 30 minutes (a run at most every 10)
  function qsTick(){
    if(!qsOn() || QS_P || QS_T || document.hidden || !getLichessToken() || !qsState()) return;
    const now = Date.now();
    if(now - QS_T0 < QS_BOOT_MS || now < Math.max(QS_RETRY, spBackoffUntil) || qsBusy()) return;
    if(QS_FULL || now - QS_S.readAt > QS_DAY){ qsSync(); return; }
    if(qsLocks() && now - QS_RAN >= QS_GAP_MS && now - QS_S.wroteAt >= QS_WRITE_MS && QK_LOADED && AHC.loaded && qsPendN()) qsSync();
  }
  // ---- Settings: the line under the quick scores ----
  function qsSet(status, detail){ QS_ST = { status, detail:detail || '' }; qsRender(); }
  function qsRender(){
    const box = document.getElementById('qs-sync'), t = document.getElementById('qs-sync-text'), b = document.getElementById('qs-sync-now');
    if(!box || !t || !b) return;
    const on = qsOn();
    box.style.display = on ? '' : 'none';
    if(!on) return;
    const tok = !!getLichessToken(), st = tok ? QS_ST.status : 'off', S = qsState() || {}, phone = hraClass()==='phone', N = (x)=> x.toLocaleString('en-US');
    let msg;
    if(st==='off' || st==='csp') msg = phone ? 'Quick scores are made on a Mac or iPad. Connect Lichess below to read them here.' : 'Quick scores stay on this device. Connect Lichess below to share them with your other devices.';
    else if(st==='scope') msg = (phone ? 'Quick scores are made on a Mac or iPad. To read them here' : 'Quick scores stay on this device. To share them')+', make a new Lichess token that also has study:read and study:write, and paste it below.';
    else if(st==='busy') msg = 'Syncing quick scores with Lichess\u2026';
    else if(st==='wait') msg = 'Quick scores sync after your game.';
    else if(st==='rest') msg = 'Lichess asked to slow down: quick scores sync again in a minute.';
    else if(st==='error') msg = 'Couldn\u2019t sync quick scores'+(QS_ST.detail ? ' ('+QS_ST.detail+')' : '')+'. What this device has stays; it\u2019ll try again.';
    else if(S.readAt){
      let all = 0, from = 0;
      QK_DB.forEach(r=>{ all++; if(r.f) from++; });
      const n = N(all)+(all===1 ? ' game' : ' games')+' here, ';
      msg = 'Quick scores synced with Lichess '+relTime(S.readAt)+': '+(!QK_LOADED ? '' : !from ? n+(all > 1 ? 'all ' : '')+'scored on this device. ' : from===all ? n+(all > 1 ? 'all ' : '')+'from your other devices. ' : n+N(from)+' of them from your other devices. ')
        +'Read once a day, from a private study named \u201c'+QS_NAME+'\u201d.';
    }
    else msg = 'Quick scores are read from your other devices once a day, in a private Lichess study named \u201c'+QS_NAME+'\u201d.';
    if(st==='ok' && S.stop && Date.now() - S.stop < 86400e3) msg += ' Lichess didn\u2019t keep the ones sent from here; they\u2019re kept on this device and go again in a day, or press Sync now.';
    if(t.textContent!==msg) t.textContent = msg;
    box.dataset.state = st==='csp' ? 'off' : st;
    b.style.display = st==='off' || st==='busy' || st==='csp' ? 'none' : '';
  }
  function qsTokenChanged(){
    if(!qsOn()) return;
    QS_RETRY = 0; QS_ERRN = 0; QS_READ = 0; QS_OPEN = null;
    qsSet(getLichessToken() ? 'idle' : 'off');
    if(getLichessToken()) qsSoon(6000);
  }
  (function qsBoot(){
    if(!QS_OK) return;
    const b = document.getElementById('qs-sync-now');
    if(b) b.addEventListener('click', ()=>{
      if(!qsState()) return;
      QS_RETRY = 0; QS_ERRN = 0; QS_S.stop = 0; QS_S.listAt = 0; qsSaveState(); QS_TRY.clear();
      if(spBackoffUntil > Date.now()){ qsSet('rest'); qsSoon(0, true); return; }          // (the other syncs' rest after a 429 too)
      qsSync(true);
    });
    try{ QS_BC = new BroadcastChannel(QS_DBN); QS_BC.onmessage = (e)=>{ if(e.data && e.data.mb) qsLoadDb(true).then(ok=>{ if(ok){ AHC.todo = null; qkNews(true); } }); }; }catch(e){ QS_BC = null; }
    setTimeout(qsTick, QS_BOOT_MS + 100);
    setInterval(qsTick, QS_TICK_MS);
  })();

