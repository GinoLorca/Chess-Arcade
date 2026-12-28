  /* ---- Train it's sync (stage 3, 2026-12-22; SPEC 10, STAGE3.md L1-L4): the quick scores' machinery (qs*) copied as trs*, with its
     own boot, for Train it progress on every device but Repertoire Lab: your own positions (the records the look kept: an r1, and a
     g1 a game) and this device's answers on Train it's positions (the outbox: t1) go to a private Lichess study of their own, "Chess
     Arcade train positions" (TR_NAME; parts (2), (3)... as qsPart), in chapters tr-<dev>-<seq> written only by their own device;
     what every device wrote comes back through the merges (trsMerge: records, then answers; they only add). On: trsOn() (TR_SYNC_OK,
     never in Repertoire Lab, IndexedDB there); the token and its study scope are checked in the run (spStudyAccess, liTokenInfo).
     - Reads (the studies listed first when none is known or the list is over two hours old): a page of Train it opened when the
       last read is over TR_GAP_MS old (trDraw: trsShown), once a day from the tick, before a write when the last read is over
       TR_FRESH_MS old, Sync now. A reply that failed or came cut reads nothing of that study and marks nothing missing.
     - Writes, only with something to send (an outbox row with s:0, a record of yours with u:0): a run's end (trHome, its board
       left, the last round's result shown), a record the look kept (R7), the tick at most every TR_WRITE_MS, Sync now at once.
       Asks coalesce (trsSoon keeps the earliest): one write a run. Into the open chapter when all of it fits there (one request),
       else into new ones (import-pgn; spCreateStudy when there is no study, after one list).
     - Sent is not kept: a sent row gets s:<seq>, a sent record u:1; the next whole read (every part read, nothing cut) deletes the
       rows whose exact entry the study has, and puts s:0 / u:0 back on what it hasn't (sent again; this visit's count as lost:
       more than 5 stop the writes for a day, or until Sync now). Only TR.P's keys are sent (must-never 9).
     - Never while a game of yours is on (hraPlaying): before a run Lichess is asked first when its last answer is two minutes old
       (hraLive, as the look does: L1), and while one is on the tick asks again every minute, so a game that ended elsewhere frees
       it. One Lichess request at a time beside the other syncs (hrsApi, hrsOthers); nothing for 65 s after a 429 (spBackoffUntil,
       shared with them). Writing needs navigator.locks (the lock TR_SYNC_LS: one tab at a time); without them this device only
       reads. Battery and data saver: nothing, as the quick scores' sync (L3) ---- */
  // TRS: the run's state (qs's QS_* as one object): S the stored state; P the run, T its timer (at: when), again / full asked during
  // a run; st the Settings line's state; open this device's open chapter { s, c, seq, toks }; read the last whole read this visit;
  // retry, errn after an error; listed, posted this run; held (a write held by a game: the tick sends it after); wr the last write's mark (another tab's: read first); t0 the boot; ran, done;
  // last (the last read's numbers); short (a study that came with chapters missing); batch (chapters a request); sent (this visit's
  // sendings, for the next whole read: 'o:'+entry, 'r:'+key), sentT (their tokens); have (the last whole read: its r1 / g1 tokens t,
  // its exact entries e, the keys with an r1 rf); reading (a read on its way)
  var TRS = { S:null, P:null, T:0, at:0, again:false, full:false, now:false, end:null, st:{ status:'idle', detail:'' }, open:null, read:0, retry:0, errn:0, listed:false,
    posted:false, held:false, wr:'', t0:Date.now(), ran:0, done:false, last:null, short:new Map(), batch:4, sent:new Map(), sentT:new Set(), have:null, reading:false };
  function trsOn(){ return !!TR_SYNC_OK && !trRl() && typeof indexedDB!=='undefined'; }
  function trsState(){ if(!TRS.S && trsOn()) trsLoadState(); return TRS.S; }
  function trsPart(name){
    if(name===TR_NAME) return 1;
    const m = typeof name==='string' && name.indexOf(TR_NAME+' (')===0 ? /^ \((\d{1,3})\)$/.exec(name.slice(TR_NAME.length)) : null;
    return m ? Math.max(2, Number(m[1]) || 2) : 0;
  }
  // ---- its own state (localStorage TR_SYNC_LS, the quick scores' shape: SPEC 3.6): this device's tag, the account (and whose token,
  // its gnFnv), the last write's mark, the studies, when it last listed, read and wrote, the chapters' seq, the stop ----
  function trsCleanState(o){
    const S = { v:1, dev:hrsTag(), user:'', tk:'', wr:'', studies:[], listAt:0, readAt:0, wroteAt:0, seq:0, stop:0 };
    if(!o || typeof o!=='object') return S;
    if(/^[a-z0-9]{6}$/.test(String(o.dev || ''))) S.dev = o.dev;
    if(typeof o.user==='string') S.user = o.user.slice(0, 40);
    if(/^[0-9a-f]{8}$/.test(String(o.tk || ''))) S.tk = o.tk;
    if(/^[a-z0-9]{12}$/.test(String(o.wr || ''))) S.wr = o.wr;
    if(Array.isArray(o.studies)) o.studies.slice(0, 60).forEach(x=>{ if(x && /^\w{8}$/.test(String(x.id || ''))) S.studies.push({ id:x.id, part:Math.max(1, Number(x.part) || 1), count:Math.max(0, Number(x.count) || 0) }); });
    ['listAt', 'readAt', 'wroteAt', 'seq', 'stop'].forEach(k=>{ if(Number.isFinite(o[k]) && o[k] >= 0) S[k] = o[k]; });
    ['listAt', 'readAt', 'wroteAt', 'stop'].forEach(k=>{ if(S[k] > Date.now() + 60000) S[k] = 0; });
    return S;
  }
  // (at the start of every run, inside the lock: another tab's run may have changed it; one that wrote since means a read first)
  function trsLoadState(){
    let o = null;
    try{ o = JSON.parse(localStorage.getItem(TR_SYNC_LS) || 'null'); }catch(e){ o = null; }
    const was = TRS.S;
    TRS.S = trsCleanState(o);
    if(!o) trsSaveState();
    if(TRS.S.wr!==TRS.wr){ if(was){ TRS.open = null; TRS.read = 0; } TRS.wr = TRS.S.wr; }
  }
  function trsSaveState(){ if(TRS.S) try{ localStorage.setItem(TR_SYNC_LS, JSON.stringify(TRS.S)); }catch(e){} }
  function trsWrote(){ TRS.S.wr = hrsTag()+hrsTag(); TRS.wr = TRS.S.wr; TRS.posted = true; trsSaveState(); }
  function trsGone(id){ const S = TRS.S; S.studies = S.studies.filter(x=> x.id!==id); if(TRS.open && TRS.open.s===id) TRS.open = null; S.listAt = 0; TRS.short.delete(id); }
  // ---- what this device sends (SPEC 10) ----
  // a record of yours (TR.P's own, not a master position's) and its tokens: the r1 and a g1 a game; a record read from the study (rx)
  // only its games (its r1 is never sent again by this device); none when its r1 can't be made
  function trsOwn(it){ return !!it && !trMasterIt(it) && it.src==='g'; }
  function trsRecToks(it){
    const r1 = it.rx ? '' : trsR1(it);
    if(!it.rx && !r1) return [];
    return [r1].concat((Array.isArray(it.games) ? it.games : []).map(G=> trsG1(it, G))).filter(Boolean);
  }
  function trsEnt(f, e){ return f+'|'+e[0]+'|'+e[1]+'|'+e[3]; }          // an attempt's exact entry: (f, at, r, dv)
  // now: your records with u:0 (what of them the last whole read didn't find and isn't on its way; a record read from the study only
  // to a study that holds its r1), then the outbox's rows with s:0 of TR.P's keys, one t1 token a key (split past HRS_CMT; a row it
  // can't hold is left). [{ k, f, toks, sig (a record's tokens now) or rows (a t1's) }]; nothing before the stores are read
  function trsPend(){
    const out = [], H = TRS.have;
    if(!(GZ_LOADED && TR.ld===2)) return out;
    TR.P.forEach((it, f)=>{
      if(!trsOwn(it) || it.u!==0 || (it.rx && !(H && H.rf.has(f)))) return;
      const all = trsRecToks(it), T = all.filter(t=> !(H && H.t.has(t)) && !TRS.sentT.has(t));
      if(T.length) out.push({ k:'r:'+f, f, toks:T, sig:all.join(' ') });
    });
    const by = new Map();
    TR.o.forEach(r=>{
      if(!trORowOk(r) || r.s!==0 || !TR.P.has(r.f) || (H && H.e.has(trsEnt(r.f, r.e)))) return;
      if(!by.has(r.f)) by.set(r.f, []);
      by.get(r.f).push(r);
    });
    by.forEach((L, f)=>{
      const ok = L.filter(r=> trsT1(f, [r.e]).length===1).sort((a, b)=> a.e[0] - b.e[0] || (String(a.e[3]) < String(b.e[3]) ? -1 : String(a.e[3]) > String(b.e[3]) ? 1 : 0));
      trsT1(f, ok.map(r=> r.e)).forEach(t=>{
        const x = trsDec(t), K = x.t1 ? new Set(x.t1.e.map(e=> trsEnt(f, e))) : null;
        if(K) out.push({ k:'t:'+t, f, toks:[t], rows:ok.filter(r=> K.has(trsEnt(f, r.e))) });
      });
    });
    return out;
  }
  // what a run learned, kept: memory first, then Train it's database in one transaction. D.del outbox rows to delete (their exact
  // entry is in the study); D.s [row, s] (sent in chapter s, or 0: to send again); D.put rows written back (a gone chapter's); D.u
  // [key, its tokens, u] (a record of yours: the study has all of it, or not). Each only while the row or record is still as it was
  // (an answer upgraded meanwhile, a game added meanwhile: left as they are, sent next time). A database that fails: the visit goes on
  // in memory (trLost). Resolves true when kept
  function trsKeep(D){
    const same = (x, r)=> trORowOk(x) && JSON.stringify(x.e)===JSON.stringify(r.e), sig = (x)=> trsRecToks(x).join(' ');
    const del = D.del || [], S = D.s || [], put = D.put || [], U = D.u || [];
    del.forEach(r=>{ if(same(TR.o.get(r.k), r)) TR.o.delete(r.k); });
    S.forEach(([r, s])=>{ const m = TR.o.get(r.k); if(same(m, r)) TR.o.set(r.k, Object.assign({}, m, { s })); });
    put.forEach(r=>{ if(!TR.o.has(r.k)) TR.o.set(r.k, r); });
    U.forEach(([f, g, u])=>{ const it = TR.P.get(f); if(it && trsOwn(it) && sig(it)===g) it.u = u; });
    if(TR.mem || !(del.length + S.length + put.length + U.length)) return Promise.resolve(true);
    return trIdb().then((db)=> new Promise((res)=>{
      if(!db){ trLost(); return res(false); }
      try{
        const tx = db.transaction(['o', 'p'], 'readwrite'), so = tx.objectStore('o'), sp = tx.objectStore('p');
        del.forEach(r=>{ const q = so.get(r.k); q.onsuccess = ()=>{ if(same(q.result, r)) so.delete(r.k); }; });
        S.forEach(([r, s])=>{ const q = so.get(r.k); q.onsuccess = ()=>{ const x = q.result; if(same(x, r) && x.s!==s) so.put(Object.assign({}, x, { s })); }; });
        put.forEach(r=>{ const q = so.get(r.k); q.onsuccess = ()=>{ if(!q.result) so.put(r); }; });
        U.forEach(([f, g, u])=>{ const q = sp.get(f); q.onsuccess = ()=>{ const x = q.result; if(trRecOk(x) && sig(x)===g && (x.u===1 ? 1 : 0)!==u) sp.put(Object.assign({}, x, { u })); }; });
        tx.oncomplete = ()=>{ if(U.length) trBcPost({ p:1 }); res(true); };
        tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} trLost(); res(false); };
        tx.onabort = ()=>{ trLost(); res(false); };
      }catch(e){ trLost(); res(false); }
    })).catch(()=>{ trLost(); return false; });
  }
  // the outbox as Train it's database has it now (another window may have noted, sent or deleted rows): its rows, but a row of this
  // window's that is further (an upgrade not written yet); a row of this window's that isn't there is kept only while it is to send
  function trsOSync(){
    if(TR.mem) return Promise.resolve(true);
    return trIdb().then((db)=> new Promise((res)=>{
      if(!db) return res(false);
      try{
        const tx = db.transaction(['o']), q = tx.objectStore('o').getAll();
        q.onsuccess = ()=>{
          const st = new Map();
          (q.result || []).forEach(r=>{ if(trORowOk(r)) st.set(r.k, r); });
          st.forEach((r, k)=>{ const m = TR.o.get(k); if(!m || JSON.stringify(m.e)===JSON.stringify(r.e) || trABetter(r.e, m.e)===r.e) TR.o.set(k, r); });
          Array.from(TR.o.keys()).forEach(k=>{ const m = TR.o.get(k); if(!st.has(k) && !(m && m.s===0)) TR.o.delete(k); });
        };
        tx.oncomplete = ()=> res(true);
        tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} res(false); };
        tx.onabort = ()=> res(false);
      }catch(e){ res(false); }
    })).catch(()=> false);
  }
  // a chapter Lichess took (its tokens): what went all of it is booked (s:<seq> on its rows, u:1 on its record) and noted for the next
  // whole read (TRS.sent); enc: token -> its item (left: its tokens not sent yet)
  function trsBook(ts, enc, seq){
    const D = { s:[], u:[] };
    ts.forEach(t=>{
      TRS.sentT.add(t);
      const x = enc.get(t);
      if(!x || --x.left > 0) return;
      if(x.rows) x.rows.forEach(r=>{ TRS.sent.set('o:'+trsEnt(r.f, r.e), { seq }); D.s.push([r, seq]); });
      else { const o = TRS.sent.get('r:'+x.f); TRS.sent.set('r:'+x.f, { seq, toks:(o ? o.toks : []).concat(x.toks) }); D.u.push([x.f, x.sig, 1]); }
    });
    return trsKeep(D);
  }
  // this device's open chapter is gone (deleted on lichess.org): what it held goes again (its rows s:0, or written back when they
  // were deleted since; its records u:0), and the last read no longer counts it as there
  function trsReopen(O){
    const H = TRS.have, dv = GZ.M && GZ.M.dv && typeof GZ.M.dv.v==='string' ? GZ.M.dv.v : '', D = { s:[], put:[], u:[] }, F = new Set();
    O.toks.forEach(t=>{
      const x = trsDec(t);
      if(H) H.t.delete(t);
      TRS.sentT.delete(t);
      if(x.r1 || x.g1) F.add((x.r1 || x.g1).f);
      if(x.t1) x.t1.e.forEach(e=>{
        const k = x.t1.f+'|'+e[0]+'|'+e[3], m = TR.o.get(k);
        if(H) H.e.delete(trsEnt(x.t1.f, e));
        if(e[3]!==dv || !TR.P.has(x.t1.f)) return;
        if(!m) D.put.push({ k, f:x.t1.f, e, s:0 });
        else if(m.s > 0) D.s.push([m, 0]);
      });
    });
    F.forEach(f=>{ const it = TR.P.get(f); if(trsOwn(it) && it.u===1) D.u.push([f, trsRecToks(it).join(' '), 0]); });
    return trsKeep(D);
  }
  // a whole read's word on what this device sent (SPEC 10, the qsMerge rule): the study's tokens and exact entries (TRS.have, for the
  // next write); the outbox rows it has, deleted; the sent ones it hasn't, s:0 (sent again); your records u:1 when it has all of what
  // this device sends of them, else u:0; this visit's sendings it hasn't, lost (more than 5: S.stop); the open chapter (this device's
  // newest, when there is room in it)
  function trsConfirm(chs){
    const S = TRS.S, H = { t:new Set(), e:new Set(), rf:new Set() }, D = { del:[], s:[], u:[], lost:0 };
    let o = null;
    chs.forEach(c=>{
      c.r1.forEach(x=>{ H.t.add(x.t); H.rf.add(x.f); });
      c.g1.forEach(x=> H.t.add(x.t));
      c.t1.forEach(x=> x.e.forEach(e=> H.e.add(trsEnt(x.f, e))));
      if(c.dev===S.dev){ S.seq = Math.max(S.seq, c.seq); if(!o || c.seq > o.seq) o = c; }
    });
    TR.o.forEach(r=>{ if(!trORowOk(r)) return; if(H.e.has(trsEnt(r.f, r.e))) D.del.push(r); else if(r.s > 0) D.s.push([r, 0]); });
    // (stage 3 review, data-1; SPEC 10's amendment of 2026-12-24) this device's answers to TR.P's keys that the study doesn't have
    // and the outbox doesn't hold (kept before stage 3, in a tab of an older build, before their record came, where the outbox
    // couldn't be written, or in a chapter deleted on lichess.org): put back in the outbox (s:0), so the next write sends them
    const dv = GZ.M && GZ.M.dv && typeof GZ.M.dv.v==='string' ? GZ.M.dv.v : '';
    D.put = [];
    if(dv) TR.P.forEach((it, f)=>{ const A = GZ.A.get(f); if(A && Array.isArray(A.t)) A.t.forEach(e=>{ if(!trAEntOk(e) || e[3]!==dv || H.e.has(trsEnt(f, e))) return; const k = f+'|'+e[0]+'|'+e[3]; if(!TR.o.has(k)) D.put.push({ k, f, e:e.slice(), s:0 }); }); });
    TR.P.forEach((it, f)=>{
      if(!trsOwn(it)) return;
      const T = trsRecToks(it), u = T.every(t=> H.t.has(t)) ? 1 : 0;
      if(T.length && (it.u===1 ? 1 : 0)!==u) D.u.push([f, T.join(' '), u]);
    });
    TRS.sent.forEach((v, k)=>{ if(k.charAt(0)==='o' ? !H.e.has(k.slice(2)) : !v.toks.every(t=> H.t.has(t))) D.lost++; });
    TRS.sent.clear(); TRS.sentT.clear();
    if(D.lost > 5) S.stop = Date.now();
    const toks = o ? [...new Set(o.toks)].filter(t=> !TRS_LIP.test(t)) : [];
    TRS.open = o && hrsPack(toks).length <= 1 ? { s:o.s, c:o.c, seq:o.seq, toks } : null;
    TRS.have = H;
    return D;
  }
  // ---- Lichess (hrsApi: one request at a time, never beside the notes', Saved Puzzles', Game History's or the reviews') ----
  async function trsList(user, same){
    const S = TRS.S, r = await hrsApi('/api/study/by/'+encodeURIComponent(user), { headers:{ Accept:'application/x-ndjson' } });
    same();
    if(!r.ok) throw new Error('couldn\u2019t list your studies ('+r.status+')');
    const all = new Map();
    r.text.split('\n').forEach(l=>{ let x = null; try{ x = JSON.parse(l); }catch(e){ x = null; } if(x && /^\w{8}$/.test(String(x.id || ''))) all.set(x.id, String(x.name || '')); });
    for(const st of S.studies.slice()){
      if(all.has(st.id)){ if(all.get(st.id) && !trsPart(all.get(st.id))) trsGone(st.id); continue; }          // renamed on lichess.org: no longer read
      const h = await hrsApi('/api/study/'+st.id+'.pgn', { method:'HEAD', auth:false });
      same();
      if(h.status===404) trsGone(st.id);
    }
    let news = 0;
    all.forEach((name, id)=>{ const part = trsPart(name); if(part && !S.studies.some(y=> y.id===id)){ S.studies.push({ id, part, count:0 }); news++; } });
    S.studies.sort((a, b)=> a.part - b.part || (a.id < b.id ? -1 : 1));
    S.listAt = Date.now(); TRS.listed = true;
    trsSaveState();
    return news;
  }
  async function trsReadAll(user, same){
    const S = TRS.S, chs = [];
    TRS.reading = true;
    if(!S.studies.length || Date.now() - S.listAt > TR_FRESH_MS) await trsList(user, same);
    let bad = '', kb = 0, n = 0, req = 0;
    for(let i = 0; i < S.studies.length; i++){
      const st = S.studies[i];
      const r = await hrsApi('/api/study/'+st.id+'.pgn?clocks=false&comments=true&variations=false');
      same(); req++;
      if(r.status===404){
        const h = await hrsApi('/api/study/'+st.id+'.pgn', { method:'HEAD', auth:false });
        same();
        if(h.status===404){ trsGone(st.id); i--; continue; }
      }
      // a reply that failed or was cut off is no read: nothing of that study counts, nothing is missing, it is tried again
      if(!r.ok){ bad = bad || 'couldn\u2019t read the study ('+r.status+')'; continue; }
      if(!/(?:\*|1-0|0-1|1\/2-1\/2)\s*$/.test(r.text)){ bad = bad || 'the study came back cut off'; continue; }
      let k = 0, t0 = performance.now();
      const now = Date.now();
      for(const g of r.text.trim().split(/\n\n(?=\[)/)){
        if(!g) continue;
        k++;
        const c = trsChapter(g, now);
        if(c) chs.push(c);
        if(performance.now() - t0 > 8){ await pdbNap(0); t0 = performance.now(); }
      }
      kb += r.text.length; n += k;
      if(k < st.count){          // fewer chapters than it had: deleted on lichess.org when the next read says the same
        if(TRS.short.get(st.id)!==k){ TRS.short.set(st.id, k); bad = bad || 'some chapters didn\u2019t come'; }
        else { TRS.short.delete(st.id); st.count = k; }
      } else { TRS.short.delete(st.id); st.count = k; }
    }
    same();
    // an own chapter with a record this device doesn't have (records are never dropped here): another browser has its tag, so
    // chapters of its own from now on (qsMerge's rule, by records only: answers fold past 20 and a device's answer tag can change)
    if(chs.some(c=> c.dev===S.dev && (c.r1.some(x=> !TR.P.has(x.f)) || c.g1.some(x=> !TR.P.has(x.f))))){ S.dev = hrsTag(); S.seq = 0; TRS.open = null; }
    const got = await trsMerge(chs), A = got.A;
    TRS.last = { kb:Math.round(kb / 1024), chapters:n, ours:chs.length, recs:got.recs, keys:A ? A.keys.length : 0, late:A ? A.late : 0, nokey:A ? A.nokey : 0, bad:got.bad, lost:0, all:!bad, req, at:Date.now() };
    if(!(got.stored || TR.mem) || !A || !(A.ok || GZ_MEM)) throw new Error('this device\u2019s storage didn\u2019t keep them');          // (a database that can't be used: merged into memory, SPEC 3.6)
    if(bad){ chs.forEach(c=>{ if(c.dev===S.dev) S.seq = Math.max(S.seq, c.seq); }); throw new Error(bad); }
    const D = trsConfirm(chs);
    TRS.last.lost = D.lost;
    await trsKeep(D);
    S.readAt = TRS.read = Date.now();
    trsSaveState();
  }
  async function trsWriteAll(user, same){
    const S = TRS.S;
    if(S.stop && Date.now() - S.stop < 86400e3) return;
    let pend = trsPend();
    if(!pend.length) return;
    const bad = (r, what)=>{ if(r.status===401 || r.status===403) throw new Error('Lichess refused a change ('+r.status+')'); throw new Error('couldn\u2019t '+what+' ('+r.status+')'); };
    const index = (L)=>{ const m = new Map(); L.forEach(x=>{ x.left = x.toks.length; x.toks.forEach(t=>{ if(!m.has(t)) m.set(t, x); }); }); return m; };
    // into this device's open chapter when all of it fits there: one request
    if(TRS.open){
      const O = TRS.open, E = index(pend), add = [...E.keys()], toks = O.toks.concat(add);
      if(hrsPack(toks).length <= 1){
        trsWrote();
        const r = await hrsApi('/api/study/'+O.s+'/'+O.c+'/moves', { method:'POST', body:new URLSearchParams({ pgn:trsPgn(S.dev, O.seq, hrsPack(toks)[0]) }) });
        if(!r.ok && r.status!==400 && r.status!==404) same();
        if(r.status===400 || r.status===404){
          // the chapter is gone: what it held goes again, in a new one
          TRS.open = null;
          const sx = S.studies.find(x=> x.id===O.s);
          if(r.status===404 && sx && sx.count > 0) sx.count--;
          await trsReopen(O);
          pend = trsPend();
        }
        else if(!r.ok) bad(r, 'add Train it progress');
        else { O.toks = toks; await trsBook(add, E, O.seq); pend = []; }
        same();          // (a game that began meanwhile: what Lichess kept is booked first)
      }
    }
    // the rest in new chapters, up to TRS.batch a request
    const enc = index(pend);
    const chapters = hrsPack([...enc.keys()]).map(c=> ({ c, ts:[].concat(...c), tries:0 }));
    while(chapters.length){
      let st = S.studies.filter(x=> x.count < HRS_PARTS).sort((a, b)=> a.part - b.part)[0], initial = false;
      if(!st){
        if(!TRS.listed){          // another device may have made one since
          if(await trsList(user, same)){ await trsReadAll(user, same); return trsWriteAll(user, same); }
          continue;
        }
        const part = S.studies.reduce((m, x)=> Math.max(m, x.part), 0) + 1;
        if(part > 50) throw new Error('Lichess didn\u2019t take the Train it progress');
        TRS.posted = true;
        const id = await hrsCall(()=> spCreateStudy(TR_NAME+(part > 1 ? ' ('+part+')' : '')));
        st = { id, part, count:0 };
        S.studies.push(st); S.listAt = 0; initial = true;
        trsSaveState();
        same();          // (kept first: after a game that began meanwhile, this study is used, not another made)
      }
      const batch = chapters.slice(0, Math.max(1, Math.min(TRS.batch, HRS_PARTS - st.count)));
      batch.forEach(b=>{ b.seq = ++S.seq; });
      trsWrote();
      const body = new URLSearchParams({ pgn:batch.map(b=> trsPgn(S.dev, b.seq, b.c)).join('\n\n'), orientation:'white' });
      if(initial) body.set('initial', 'true');          // drops the empty chapter a new study starts with
      const r = await hrsApi('/api/study/'+st.id+'/import-pgn', { method:'POST', body });
      if(!r.ok) same();
      if(r.status===404){ trsGone(st.id); throw new Error('the study is gone'); }
      if(r.status===413 && TRS.batch > 1){ TRS.batch = 1; continue; }          // too much at once for Lichess: a chapter a request
      if(!r.ok) bad(r, 'add Train it progress to the study');
      let data = null;
      try{ data = JSON.parse(r.text); }catch(e){ data = null; }
      const got = {};
      ((data && data.chapters) || []).forEach(ch=>{ const m = /tr-([a-z0-9]{6})-(\d{1,6})\b/.exec(String(ch.name || '')); if(m && m[1]===S.dev && /^\w{8}$/.test(String(ch.id || ''))) got[m[2]] = String(ch.id); });
      let added = 0;
      for(const b of batch){
        const c = got[b.seq];
        if(!c) continue;
        added++; st.count++;
        await trsBook(b.ts, enc, b.seq);
        TRS.open = { s:st.id, c, seq:b.seq, toks:b.ts.slice() };
      }
      trsSaveState();
      same();          // (a game that began meanwhile: the chapters Lichess made are booked first, so none goes twice)
      if(!added) throw new Error('Lichess didn\u2019t take the Train it progress');          // or took it and didn't say: read before sending again
      for(let i = 0; i < batch.length; i++){ const b = chapters.shift(); if(!got[b.seq]){ b.tries++; chapters.push(b); } }
      if(chapters.some(b=> b.tries > 2)) throw new Error('Lichess didn\u2019t take the Train it progress');
    }
    S.wroteAt = Date.now();
    trsSaveState();
  }
  // ---- a run: read when due (once a day; a page opened; before sending), then send what this device has ----
  function trsBusy(){ return hraPlaying(); }          // a game of yours is on (here, in another tab, or on Lichess): never then
  function trsSoon(ms, full){
    if(!trsOn() || !getLichessToken()) return;
    if(full) TRS.full = true;
    const at = Date.now() + Math.max(ms==null ? HRS_AFTER_MS : ms, spBackoffUntil - Date.now() + 250, TRS.retry - Date.now());
    if(TRS.T && TRS.at <= at) return;          // one is due before that: asks coalesce
    clearTimeout(TRS.T);
    TRS.at = at;
    TRS.T = setTimeout(()=>{ TRS.T = 0; trsSync(); }, Math.max(0, at - Date.now()));
  }
  function trsSync(full){
    clearTimeout(TRS.T); TRS.T = 0;
    if(!trsOn()) return Promise.resolve(false);
    if(full) TRS.full = true;
    if(TRS.P){ TRS.again = true; return TRS.P; }
    const done = (v)=>{ TRS.P = null; if(TRS.again){ TRS.again = false; if(TRS.full || trsPend().length) trsSoon(1500); } return v; };
    TRS.P = trsRun1().then(done, ()=> done(false));
    return TRS.P;
  }
  async function trsRun1(){
    trsState();
    if(!getLichessToken()){ TRS.done = true; trsSet('off'); return false; }
    if(HRS_CSP){ TRS.done = true; trsSet('csp'); return false; }
    const S = TRS.S, due = TRS.full || !S || Date.now() - S.readAt > TR_DAY_MS || !(GZ_LOADED && TR.ld===2) || trsPend().length > 0;
    if(due && !trsBusy() && (HRA.live || hraLiveDue(HRO_LIVE))) await hraLive();          // (L1) a game of yours started on another device: Lichess is asked first, as the look does
    if(trsBusy()){ if(TRS.full) trsSet('wait'); else if(due) TRS.held = true; return false; }          // (the tick, after the game: held, a write goes then too)
    if(Date.now() < spBackoffUntil){ trsSoon(0); return false; }
    if(hrsOthers()){ trsSoon(3000); return false; }
    if(!qsLocks()) return trsRun2(false);
    return navigator.locks.request(TR_SYNC_LS, { ifAvailable:true }, (k)=>{ if(!k){ trsSoon(6000); return false; } return trsRun2(true); });
  }
  async function trsRun2(lock){
    trsLoadState();
    const S = TRS.S, tk = hrsTk();
    const same = ()=>{ if(hrsTk()!==tk) throw new Error('the account changed'); if(trsBusy()){ const e = new Error('a game is on'); e.game = true; throw e; } };
    const was = TRS.st, forced = TRS.full;
    let keep = false;          // (Sync now's press kept for the next try when Lichess was busy)
    TRS.listed = false; TRS.posted = false; TRS.held = false;
    trsSet('busy');
    try{
      // the answers store and your records first: nothing is merged or sent before they are read (must-never 12)
      if(!GZ_LOADED && !GZ_LOADING) GZ_TR = true;          // (read for Train it alone, as trReadAnswers asks)
      gzLoad();
      for(let i = 0; i < 120 && !(GZ_LOADED && TR.ld===2); i++){ await pdbNap(100); if(i % 20===19){ gzLoad(); trLoad(); } }
      if(!(GZ_LOADED && TR.ld===2)) throw new Error('this device\u2019s storage didn\u2019t answer');
      await trsOSync();
      const access = await hrsCall(()=> spStudyAccess());
      same();
      if(access!=='ok'){ if(access==='scope') TRS.retry = Date.now() + TR_DAY_MS; trsSet(access); return false; }          // (stage 3 review, sync-1) a token without study access: tried again in a day (Sync now or a new token: at once), not at every tick
      const info = await hrsCall(()=> liTokenInfo()), uid = info ? info.userId : '';
      same();
      if(!uid) throw new Error('couldn\u2019t read your Lichess account');
      if(S.user && S.user!==uid){          // another Lichess account: its own study; what this device has stays, and goes there
        S.studies = []; S.listAt = 0; S.readAt = 0; S.stop = 0; TRS.read = 0; TRS.open = null; TRS.have = null; TRS.sent.clear(); TRS.sentT.clear(); TRS.short.clear();
        const D = { s:[], u:[] };
        TR.o.forEach(r=>{ if(trORowOk(r) && r.s > 0) D.s.push([r, 0]); });
        TR.P.forEach((it, f)=>{ if(trsOwn(it) && !it.rx && it.u===1) D.u.push([f, trsRecToks(it).join(' '), 0]); });
        await trsKeep(D);
      }
      S.user = uid; S.tk = tk;
      trsSaveState();
      const send = lock && (TRS.full || trsPend().length > 0);
      if(TRS.full || Date.now() - S.readAt > TR_DAY_MS || (send && (!TRS.read || Date.now() - TRS.read > TR_FRESH_MS))){
        TRS.full = false;
        await trsReadAll(uid, same);
      }
      // what the read found missing goes in this run too; but while a run of Train it is on, until its last round's result is shown
      // (TRS.end), its end asks the write (one a run: a read asked before it, as the page's, reads and sends nothing), unless Sync
      // now was pressed (at once)
      if(lock && TRS.read && (TRS.now || !(SP_PLAY && SP_PLAY.kind==='game' && SP_PLAY.home==='ps' && TRS.end!==SP_PLAY))) await trsWriteAll(uid, same);
      TRS.errn = 0; TRS.retry = 0;
      trsSet('ok');
      return true;
    }catch(e){
      if(forced) TRS.full = true;
      if(e && e.game){
        if(TRS.posted){ S.listAt = 0; TRS.read = 0; }          // a change was on its way: read before anything is sent again
        if(!forced) TRS.held = true;          // (what this run was to do goes after the game, from the tick)
        trsSet(forced ? 'wait' : was.status==='busy' ? 'idle' : was.status, was.detail); return false; }
      if(e && e.busy){ keep = true; trsSet(S.readAt ? 'ok' : 'idle'); trsSoon(5000); return false; }
      if(e && e.message==='no connection') await pdbNap(80);
      if(HRS_NOLI){ HRS_CSP = true; trsSet('csp'); return false; }
      const slow = e && e.status===429;
      if(slow) spBackoffUntil = Math.max(spBackoffUntil, Date.now() + 65000);
      S.listAt = 0; TRS.read = 0;          // what was sent may have arrived all the same: read before anything is sent again
      TRS.retry = Date.now() + (slow ? 65000 : [90e3, 300e3, 1800e3][Math.min(2, TRS.errn++)]);
      if(slow) trsSet('rest'); else trsSet('error', (e && e.message) || '');
      return false;
    } finally { TRS.done = true; TRS.ran = Date.now(); TRS.reading = false; if(!keep) TRS.now = false; trsSaveState(); }
  }
  // every minute: a read once a day; what this device has, at most every TR_WRITE_MS (a run at most every TR_GAP_MS); never while a
  // run of Train it is on (its end asks the write: one a run); a game Lichess says is on: asked again every minute (over elsewhere?)
  function trsTick(){
    if(!trsOn()) return;
    const ov = document.getElementById('settings-overlay');
    if(ov && ov.classList.contains('active')) trsRender();          // (its "2 hours ago" kept right while Settings is open)
    if(TRS.P || TRS.T || document.hidden || !getLichessToken() || !trsState()) return;
    const now = Date.now();
    if(now - TRS.t0 < TR_BOOT_MS || now < Math.max(TRS.retry, spBackoffUntil)) return;
    if(trsBusy()){ if((TRS.full || TRS.held) && !olBusy() && nowPlayingGame && hraLiveDue(HRA_LIVE_MS)) hraLive(); return; }          // (over on Lichess? asked again every minute while the sync waits)
    if(SP_PLAY && SP_PLAY.kind==='game' && SP_PLAY.home==='ps') return;
    if(TRS.full || TRS.held || now - TRS.S.readAt > TR_DAY_MS){ trsSync(); return; }
    if(qsLocks() && now - TRS.ran >= TR_GAP_MS && now - TRS.S.wroteAt >= TR_WRITE_MS && !(TRS.S.stop && now - TRS.S.stop < 86400e3) && GZ_LOADED && TR.ld===2 && trsPend().length) trsSync();          // (stage 3 review, sync-3: never for the sendings while they are stopped, SPEC 10's day)
  }
  // a page of Train it opened (trDraw, SPEC 8.1): a read when the last is over TR_GAP_MS old (none asked twice while one is on its way)
  function trsShown(){
    if(!trsOn() || !getLichessToken() || TRS.reading || (TRS.full && (TRS.T || TRS.P))) return;
    const S = trsState();
    if(S && Date.now() - S.readAt > TR_GAP_MS) trsSoon(2500, true);
  }
  // ---- Settings: the line under the quick scores' (SPEC 10's words) ----
  function trsSet(status, detail){ TRS.st = { status, detail:detail || '' }; trsRender(); }
  // the ok line's numbers: your own positions here (the shown records, as the page counts them) and the answers this device keeps on
  // Train it's positions (every device's); null before both stores are read
  function trsCounts(){
    if(!(GZ_LOADED && TR.ld===2)) return null;
    let p = 0, a = 0;
    TR.P.forEach((it, f)=>{ if(!Array.isArray(it.st) || !trOn(it.st[0])) return; if(trsOwn(it) && trShown(it)) p++; const A = GZ.A.get(f); if(A && Array.isArray(A.t)) a += A.t.length; });
    return { p, a };
  }
  function trsRender(){
    const box = document.getElementById('tr-sync'), t = document.getElementById('tr-sync-text'), b = document.getElementById('tr-sync-now');
    if(!box || !t || !b) return;
    const on = trsOn();
    box.style.display = on ? '' : 'none';
    if(!on) return;
    const tok = !!getLichessToken(), st = tok ? TRS.st.status : 'off', S = trsState() || {}, N = (x)=> x.toLocaleString('en-US');
    let msg;
    if(st==='off' || st==='csp') msg = 'Train it progress stays on this device. Connect Lichess below to share it with your other devices.';
    else if(st==='scope') msg = 'Train it progress stays on this device. To share it, make a new Lichess token that also has study:read and study:write, and paste it below.';
    else if(st==='busy') msg = 'Syncing Train it progress with Lichess\u2026';
    else if(st==='wait') msg = 'Train it progress syncs after your game.';
    else if(st==='rest') msg = 'Lichess asked to slow down: Train it progress syncs again in a minute.';
    else if(st==='error') msg = 'Couldn\u2019t sync Train it progress'+(TRS.st.detail ? ' ('+TRS.st.detail+')' : '')+'. What this device has stays; it\u2019ll try again.';
    else if(S.readAt){
      const c = trsCounts();
      msg = 'Train it progress synced with Lichess '+relTime(S.readAt)+(c ? ': '+N(c.p)+(c.p===1 ? ' position, ' : ' positions, ')+N(c.a)+(c.a===1 ? ' answer' : ' answers') : '')
        +'. Read from a private study named \u201c'+TR_NAME+'\u201d.';
    }
    else msg = 'Train it progress is read from your other devices once a day, in a private Lichess study named \u201c'+TR_NAME+'\u201d.';
    if(st==='ok' && S.stop && Date.now() - S.stop < 86400e3) msg += ' Lichess didn\u2019t keep the ones sent from here; they\u2019re kept on this device and go again in a day, or press Sync now.';
    if(t.textContent!==msg){ const k = (s)=> String(s).replace(/ synced with Lichess [^:.]*(?=[:.])/, ''); t.setAttribute('aria-live', t.textContent && k(t.textContent)===k(msg) ? 'off' : 'polite'); t.textContent = msg; }          // (stage 3 review, page-1) only its "2 hours ago" moved (the tick while Settings is open): not read out again
    box.dataset.state = st==='csp' ? 'off' : st;
    b.style.display = st==='off' || st==='busy' || st==='csp' ? 'none' : '';
  }
  function trsTokenChanged(){
    if(!trsOn()) return;
    TRS.retry = 0; TRS.errn = 0; TRS.read = 0; TRS.open = null; TRS.have = null;
    trsSet(getLichessToken() ? 'idle' : 'off');
    if(getLichessToken()) trsSoon(6000);
  }
  // its own boot: Sync now (a double click's second press does nothing: L4), the line drawn when Settings opens, the tick (the first
  // after TR_BOOT_MS, then every TR_TICK_MS). Nothing at all in Repertoire Lab (a frame whose class comes later: every way in asks
  // trsOn() again)
  (function trsBoot(){
    if(!TR_SYNC_OK || trRl()) return;
    const b = document.getElementById('tr-sync-now'), fab = document.getElementById('settings-fab');
    if(b) b.addEventListener('click', (e)=>{
      if(e && e.detail > 1) return;
      if(!trsOn() || !trsState()) return;
      TRS.retry = 0; TRS.errn = 0; TRS.S.stop = 0; TRS.S.listAt = 0; TRS.now = true; trsSaveState();
      if(spBackoffUntil > Date.now()){ trsSet('rest'); trsSoon(0, true); return; }          // (the other syncs' rest after a 429 too)
      trsSync(true);
    });
    if(fab) fab.addEventListener('click', ()=> setTimeout(trsRender, 0));
    setTimeout(trsTick, TR_BOOT_MS + 100);
    setInterval(trsTick, TR_TICK_MS);
  })();
