  /* ================= REVIEWS ON EVERY DEVICE (hrs*, 2026-11-23) =================
     The user: "when I click review, whether it's on my iPad, Mac, or iPhone, I want that to carry over on all devices."
     A finished review is kept as before (localStorage, hrWriteStore) and also in this browser's IndexedDB
     (HRS_DBN, store r: one record a game and its moves, 'id.h', never thinned), and goes to the user's other devices
     through a private Lichess study of its own, "Chess Arcade game reviews" (then "(2)" ...). Its name doesn't start with
     "Chess Arcade \u00b7 ", so no build's notes or Saved Puzzles sync ever reads or writes it.
     In the study, packed: a chapter 'rv-<device>-<n>' is written by ONE device (its tag in HRS_LS); four positions of it
     hold a comment each, 'arv1' and up to 3,400 characters of records (hrsEnc: id:when:plies:hash of the moves:depth:
     accuracy:badges:scores:checksum, ASCII, no spaces or brackets). The set only grows, so there is nothing to conflict
     and nothing is ever deleted on Lichess. Two reviews of the same moves: the deeper one shows, then the newer
     (hrsBetter), on every device. A record never shows for other moves (n and h, checked by every reader).
     Clear analysis (hrx*, 2026-11-24) is a dated record of its own in the same chapters, '!id:hash of the moves:when:checksum':
     every review of those moves no newer than it is none, on every device; a newer one (run again by you) counts. A build that
     doesn't know a '!' record reads past it and keeps it as it came when it writes its chapter again.
     Not in Repertoire Lab's frame (it carries reviews its own way: hrsOn). HRS_ON = false turns all of it off (the kits). */
  var HRS_ON = true;
  var HRS_LISTED = false, HRS_STALE = false, HRS_ME = '', HRS_TK = '', HRS_WR = '', HRS_SENT = new Map(), HRS_SHORT = new Map(), HRS_BATCH = 4;        // this run listed the studies; another tab wrote; whose reviews are made here; the run's token; the last write's mark; chapters sent and not read back (seq -> keys); a study that came with chapters missing; chapters a request
  var HRS_BIG = 480;          // KB in the studies (about 450 reviews with their best moves and lines, about 1.1 KB each with 10-ply lines): read less often from there (300 before they held the best moves)
  var HRS_IDLE_MS = 20000, HRS_CAP_MS = 60000;        // a reply that stops half-way is given up
  var HRS_DBN = 'wavyChessPrepReviews', HRS_LS = 'wavyChessPrepReviewSync', HRS_NAME = 'Chess Arcade game reviews';
  var HRS_GID = /^(?:\w{8}|cc-d?\d{1,15})$/;
  var HRS_CMT = 3400, HRS_PER = 4, HRS_MAX = 10000, HRS_PARTS = 64;        // a comment's length, comments a chapter, records read, chapters a study
  var HRS_FIRST_MS = 14000, HRS_AFTER_MS = 5000, HRS_OLD_MS = 600000, HRS_NONE_MS = 30000, HRS_LIST_MS = 600000, HRS_WOLD_MS = 180000;
  var HRS = new Map(), HRS_ID = new Map();        // 'id.h' -> the record (an entry and { k, id, up, from }); id -> its records
  var HRS_VER = 0, HRS_LOADED = false, HRS_DBP = null, HRS_MEMO = null, HRS_S = null, HRS_BC = null;
  var HRS_P = null, HRS_T = 0, HRS_AGAIN = false, HRS_FULL = false, HRS_REQ = false, HRS_RETRY = 0, HRS_ERRN = 0, HRS_CSP = false, HRS_NOLI = false;
  var HRS_READ = 0, HRS_KB = 0, HRS_OTHERS = false, HRS_OPEN = null, HRS_TXT = new Map(), HRS_CLAIMS = new Map(), HRS_CLAIM = null;
  var HRS_ST = { status:'idle', detail:'' }, HRS_DRAWT = 0, HRS_DRAWN = 0, HRS_STASH = null;
  var HRS_IN = new WeakSet(), HRS_LEFT = new WeakSet(), HRS_NODB = false;          // the records stored in IndexedDB for certain; true: this browser can't
  var HRX = new Map(), HRX_LS = 'wavyChessPrepReviewsCleared', HRX_HOLD = 10000, HRX_T = 0, HRX_OWN = [];       // 'id.h' -> when its review was cleared ({ k:'!id.h', id, h, at, x:1, up, from, u: not sent before }); Undo's time
  function hrsOn(){ return !!HRS_ON && !document.documentElement.classList.contains('rl-embed'); }
  // the same moves: which review shows; other moves of the same game (its moves so far, a text of it cut short): the longer, then the newer
  function hrsBetter(a, b){ return a.d!==b.d ? a.d > b.d : a.at!==b.at ? a.at > b.at : a.e < b.e; }
  function hrsPick(a, b){
    if(!a || !b) return a || b;
    if(a.h===b.h && a.n===b.n) return hrsBetter(b, a) ? b : a;
    if(a.n!==b.n) return b.n > a.n ? b : a;               // other moves: the longer game (the finished one), else the newer
    return b.at > a.at ? b : a;
  }
  // ---- on this device: IndexedDB (r: reviews, p: reviews under way, f: games that failed, m: the sync's state) ----
  function hrsIdb(){
    return HRS_DBP || (HRS_DBP = new Promise((res)=>{
      try{
        const q = indexedDB.open(HRS_DBN, 1);
        q.onupgradeneeded = ()=>{ ['r', 'p', 'f', 'm'].forEach(s=>{ try{ q.result.createObjectStore(s, { keyPath:'k' }); }catch(e){} }); };
        q.onsuccess = ()=>{ const db = q.result; db.onversionchange = ()=>{ try{ db.close(); }catch(e){} HRS_NODB = true; HRS_DBP = Promise.resolve(null); };
          db.onclose = ()=>{ HRS_DBP = null; };          // the browser closed it (Safari does, in the background): opened again at the next use
          HRS_NODB = false; res(db); };
        q.onerror = ()=>{ HRS_NODB = true; res(null); }; q.onblocked = ()=>{ HRS_NODB = true; res(null); };
      }catch(e){ HRS_NODB = true; res(null); }
    }));
  }
  function hrsAll(db, s){ return new Promise(res=>{ try{ const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = ()=> res(q.result || []); q.onerror = ()=> res([]); }catch(e){ res([]); } }); }
  function hrsDb(s, recs, del, again){
    if(!recs.length) return;
    hrsIdb().then(db=>{
      if(!db) return;
      let t = null;
      try{ t = db.transaction(s, 'readwrite'); }
      catch(e){          // the connection is gone and nothing said so: a new one, once
        if(again){ HRS_NODB = true; return; }
        HRS_DBP = null;
        hrsDb(s, recs, del, true);
        return;
      }
      try{
        const o = t.objectStore(s), put = [];
        t.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} };
        recs.forEach(r=>{ try{ const q = del ? o.delete(r) : o.put(r); if(!del && s==='r') q.onsuccess = ()=>{ put.push(r); }; }catch(e){} });
        t.oncomplete = ()=>{ HRS_NODB = false; put.forEach(r=> HRS_IN.add(r)); };
        t.onabort = ()=>{          // no room there either; or the connection went meanwhile: a new one, once
          if(again || (t.error && t.error.name==='QuotaExceededError')) HRS_NODB = true;
          else { HRS_DBP = null; hrsDb(s, recs, del, true); }
        };
      }catch(e){}
    });
  }
  function hrsRec(id, e, up, from, o){
    const r = { k:id+'.'+e.h, id, at:e.at, n:e.n, h:e.h, d:e.d, e:e.e, b:e.b, a:e.a.slice(), up:up ? 1 : 0, from:from || '', o:o==null ? hrsMe() : o };
    if(e.bm && hrbDec(e.bm, e.n)){ r.bm = e.bm; if(hrgOk(e.bg, e.n)) r.bg = e.bg; }
    if(r.bm && hrlOk(e.bl, e.n, r.bm)) r.bl = e.bl;          // (hrl*)
    return r;
  }
  // whose it is (o, a Lichess account's id): a review goes to its own account's study, never to another's. The account whose
  // games this page lists, else the one synced with; none known ('': made while not connected): the next that connects
  function hrsMe(){ return String(GH_STATE.loadedFor || HRS_ME || '').toLowerCase(); }
  function hrsMine(r){ return !r.o || !HRS_S || !HRS_S.user || r.o===HRS_S.user; }
  // a record into the Map, when there is none for these moves or it's the better one
  function hrsTake(r){
    const cur = HRS.get(r.k), x = HRX.get(r.k);
    hrbClean(r);
    if((x && x.at >= r.at) || (cur && !hrsBetter(r, cur))){ if(cur && r.bm) hrbGive(cur, hrbFull(r), hrbFp(r)); if(cur) HRK.forEach(K=>{ if(r[K.f]) hrkGive(K, cur, r[K.f], hrbFp(r)); }); return false; }
    if(cur && cur.bm && !r.bm && hrbFp(cur)===hrbFp(r) && hrbPut(r, hrbFull(cur))){ r.bu = cur.bu || 0; r.bw = cur.bw || 0; hrsDb('r', [r]); }          // the same run again, by an older build: its best moves stay
    if(cur) HRK.forEach(K=>{ if(cur[K.f] && !r[K.f] && hrbFp(cur)===hrbFp(r) && K.ok(cur[K.f], r)){ r[K.f] = cur[K.f]; r[K.u] = cur[K.u] || 0; r[K.w] = cur[K.w] || 0; hrsDb('r', [r]); } });          // (and its lines, what "Add best moves" added: hrk*)
    HRS.set(r.k, r);
    const L = (HRS_ID.get(r.id) || []).filter(x=> x.k!==r.k), m = HR_MEM.get(r.id);
    L.push(r);
    HRS_ID.set(r.id, L);
    if(r.from && m && m.sig===r.h) HR_MEM.delete(r.id);          // another device's, the better one: this session's copy gives way (two automatic ones have one date: hraAt)
    return true;
  }
  // a review just made here (hrSave): true when the archive has it (its device's storage works)
  function hrsKeep(id, e, hand){
    if(!hrsOn() || !HRS_GID.test(id)) return false;
    const r = hrsRec(id, e, 0, '');
    if(hand) r.m = 1;                // you ran it (on this device only: see hrxTake)
    if(hrsTake(r)){
      HRS_VER++; hrsDb('r', [r]); hrsTell([r]);
      if(r.bm) setTimeout(()=>{ if(HRS.get(r.k)===r) hrsDb('r', [r]); }, 2000);          // (an older build's tab beside this one stores its own copy of it, without them: once more after that)
    }
    if(typeof hraKept==='function') hraKept(r.k);
    hrsSoon(HRS_AFTER_MS);
    return !HRS_NODB;
  }
  // the reviews kept the old way that the archive doesn't have (an older build's, or from before it)
  function hrsAdopt(){
    const loc = hrReadLocal().g, put = [];
    if(HRS_STASH){          // dropped for a note's sake before the archive was read (hrDropCache)
      let o = null;
      try{ o = JSON.parse(HRS_STASH); }catch(e){ o = null; }
      HRS_STASH = null;
      if(o && o.v===1 && o.g && typeof o.g==='object') Object.keys(o.g).forEach(id=>{ if(HRS_GID.test(id) && !loc[id] && hrValidEntry(id, o.g[id]) && !hrxGone(id, o.g[id])) loc[id] = o.g[id]; });
    }
    Object.keys(loc).forEach(id=>{ if(!HRS_GID.test(id)) return; const r = hrsRec(id, loc[id], 0, ''); if(hrsTake(r)) put.push(r); });
    if(put.length){ HRS_VER++; hrsDb('r', put); }
    return put.length;
  }
  // ---- a review's best moves on their way to the other devices (hrb*, 2026-11-25) ----
  // In the same chapters, beside the review's record (which keeps the form every build reads): '!b:id:run:i/k:text:checksum', the
  // text (the moves, bm; '!' and the gaps, bg) in k pieces of up to 200 characters, run = the first 6 of hrbFp. A build that doesn't know a '!' record reads past it
  // and keeps it as it came when it writes its chapter again. Taken only for the review of that run; one whose review isn't
  // here (yet, or any more) is left. r.bu: they're there too (pieces seen in a read, or sent).
  var HRB = new WeakMap(), HRB_LEN = 158;
  function hrbFull(r){ return r.bm + (r.bg ? '!'+r.bg : ''); }
  function hrbPut(r, t){
    const i = t.indexOf('!'), bm = i < 0 ? t : t.slice(0, i), bg = i < 0 ? '' : t.slice(i + 1);
    if(!hrbDec(bm, r.n)) return false;
    r.bm = bm;
    if(hrgOk(bg, r.n)) r.bg = bg; else delete r.bg;
    return true;
  }
  function hrbGive(r, t, fp){
    if(r.bm || hrbFp(r)!==fp || !hrbPut(r, t)) return false;
    HRS_VER++;
    hrsDb('r', [r]);
    return true;
  }
  // its pieces, as the sync's records ({ y:1, k, id, h, t: as written, ... }): the same objects as long as r is the one kept
  function hrbOf(r){
    let L = HRB.get(r);
    const full = hrbFull(r);
    if(L && L.full===full) return L;
    const fp = hrbFp(r).slice(0, 6), k = Math.max(1, Math.ceil(full.length / HRB_LEN));
    L = [];
    for(let i = 0; i < k; i++){
      const t = 'b:'+r.id+':'+fp+':'+i+'/'+k+':'+full.slice(i*HRB_LEN, (i + 1)*HRB_LEN);
      L.push({ y:1, k:'!b'+r.k+'.'+i, id:r.id, h:r.h, i, at:r.at, t:'!'+t+':'+gnFnv(t).slice(0, 4), up:r.bu ? 1 : 0 });
    }
    L.full = full;
    HRB.set(r, L);
    return L;
  }
  function hrbTok(t){
    const m = /^!(b:(\w{8}|cc-d?\d{1,15}):([0-9a-f]{6}):(\d{1,2})\/(\d{1,2}):([A-Za-z0-9,.~!-]{1,160})):([0-9a-f]{4})$/.exec(String(t));
    if(!m || gnFnv(m[1]).slice(0, 4)!==m[7]) return null;
    const i = Number(m[4]), k = Number(m[5]);
    return k >= 1 && k <= 60 && i < k ? { id:m[2], fp:m[3], i, k, s:m[6], t } : null;
  }
  // not sent yet: of reviews that are (or go with them)
  // (r.bw: how often they were sent and not read back; three times in vain: not again until Sync now is pressed, as a review's)
  function hrbPend(out){ HRS.forEach(r=>{ if(r.bm && !r.bu && !(r.bw >= 3) && hrsMine(r) && (r.up || !(r.w >= 3 || hrsEnc(r).length > HRS_CMT - 6))) hrbOf(r).forEach(c=>{ if(!c.up) out.push(c); }); }); }
  // sent or seen: the review knows when all its pieces are there
  function hrbUp(list){
    const put = [];
    list.forEach(c=>{
      const r = HRS.get(c.id+'.'+c.h);
      if(r && r.bm && !r.bu && hrbOf(r).every(x=> x.up)){ r.bu = 1; r.bw = (r.bw || 0) + 1; put.push(r); }
    });
    hrsDb('r', put);
    hrsTell(put);
  }
  // pieces of one kind (the best moves', the lines', what "Add best moves" added) into whole texts (2026-11-30): Map(q -> [{ k, dev, p,
  // n, bad }]). Two texts for one review (two Macs ran "Add best moves to older reviews" on it before either read the other's: their
  // runs differ) can be there side by side: a text in one piece stands alone; a text of two or more is the set of its device's
  // pieces (x.dev: the chapter's writer, hrsMerge; a device keeps one text a review), and in such a set a piece that came twice with
  // different text is two of them mixed, and nothing is taken from that set
  function hrPieceSets(list, key){
    const run = new Map();
    list.forEach(x=>{
      const q = key(x), dev = x.dev || '';
      let A = run.get(q), L = null;
      if(!A) run.set(q, A = []);
      L = A.find(y=> y.k===x.k && (x.k > 1 ? y.dev===dev : y.p[0]===x.s));
      if(!L){ L = { k:x.k, dev, p:[], n:0, bad:false }; A.push(L); }
      if(L.p[x.i]==null){ L.p[x.i] = x.s; L.n++; } else if(L.p[x.i]!==x.s) L.bad = true;
    });
    return run;
  }
  // the whole texts there (complete, none mixed), in the same order on every device
  function hrPieceTexts(run, q){ return [...new Set((run.get(q) || []).filter(L=> !L.bad && L.n===L.k).map(L=> L.p.join('')))].sort(); }
  // what a read of the studies holds (bs: every piece): the best moves of the reviews here; all: nothing was missing in it
  function hrbMerge(bs, all){
    const run = hrPieceSets(bs, (x)=> x.id+'.'+x.fp), put = [];
    let news = 0;
    // (a review with them: its own text, else none; one without: the first there that reads)
    const of = (r)=>{ const T = hrPieceTexts(run, r.id+'.'+hrbFp(r).slice(0, 6)); return r.bm ? (T.indexOf(hrbFull(r)) >= 0 ? hrbFull(r) : '') : T.find(t=> hrbDec(t.split('!')[0], r.n)) || ''; };
    if(run.size) HRS.forEach(r=>{
      const t = hrsMine(r) ? of(r) : '';
      if(!t) return;
      if(!r.bm){ if(!hrbPut(r, t)) return; r.bu = 1; news++; put.push(r); }
      else if(!r.bu && hrbFull(r)===t){ r.bu = 1; hrbOf(r).forEach(c=>{ c.up = 1; c.w = 0; }); put.push(r); }
    });
    // sent, and a complete read doesn't hold them: deleted on lichess.org. Those of a review made here are filed again at once;
    // another device's are left to that device for a day (as the reviews are)
    const now = Date.now();
    HRS.forEach(r=>{ if(r.bm && (r.bmiss || r.bw) && of(r)){ r.bmiss = 0; r.bw = 0; put.push(r); } });
    if(all) HRS.forEach(r=>{
      if(!r.bm || !r.bu || !r.up || !hrsMine(r) || of(r)) return;
      if(r.from && !(r.bmiss > 0 && now - r.bmiss > 86400e3)){ if(!r.bmiss){ r.bmiss = now; put.push(r); } return; }
      r.bu = 0; r.bmiss = 0; hrbOf(r).forEach(c=>{ c.up = 0; }); put.push(r);
    });
    hrsDb('r', put);
    hrsTell(put);
    return news;
  }
  // ---- the lines, and what "Add best moves" added, on their way to the other devices (hrk*, 2026-11-30; two kinds 2026-12-01) ----
  // Pieces of a kind of their own each, as the best moves' ('!b:', which only ever hold the review's own best moves):
  // '!l1:id:run:i/k:text:checksum', the review's own lines (bl; run = the first 6 of hrbFp and the best moves' mark, hrlTag: a device
  // takes only the lines made with its own best moves, whatever else the study holds), and '!a1:id:run:i/k:text:checksum', what "Add
  // best moves to older reviews" added (ab, hrd*; run = the first 6 of hrbFp), each text in k pieces of up to K.len characters (200 a
  // piece at most). No reader takes one kind for another. Builds before them read past them and keep them as they came when they
  // write their chapter again (any '!' record of 200 characters or fewer: hrsChapter). r[K.u]: they're there too; r[K.w]: how often
  // they were sent and not read back (three times: not again until Sync now); r[K.miss]: as r.bmiss.
  const HRK_L = { y:2, pre:'l1', f:'bl', u:'lu', w:'lw', miss:'lmiss', len:HRL_LEN, C:new WeakMap(), run:(r)=> hrbFp(r).slice(0, 6) + hrlTag(r.bm), ok:(t, r)=> hrlOk(t, r.n, r.bm) };
  const HRK_A = { y:3, pre:'a1', f:'ab', u:'au', w:'aw', miss:'amiss', len:HRD_LEN, C:new WeakMap(), run:(r)=> hrbFp(r).slice(0, 6), ok:(t, r)=> hrdOk(t, r.n) };
  const HRK = [HRK_L, HRK_A];
  function hrkGive(K, r, t, fp){
    if(r[K.f] || hrbFp(r)!==fp || !K.ok(t, r)) return false;
    r[K.f] = t;
    HRS_VER++;
    hrsDb('r', [r]);
    return true;
  }
  // its pieces, as the sync's records ({ y, k, id, h, t: as written, ... }): the same objects as long as the text is the one kept
  function hrkOf(K, r){
    let L = K.C.get(r);
    const full = r[K.f];
    if(L && L.full===full) return L;
    const run = K.run(r), k = Math.max(1, Math.ceil(full.length / K.len));
    L = [];
    for(let i = 0; i < k; i++){
      const t = K.pre+':'+r.id+':'+run+':'+i+'/'+k+':'+full.slice(i*K.len, (i + 1)*K.len);
      L.push({ y:K.y, k:'!'+K.pre.charAt(0)+r.k+'.'+i, id:r.id, h:r.h, i, at:r.at, t:'!'+t+':'+gnFnv(t).slice(0, 4), up:r[K.u] ? 1 : 0 });
    }
    L.full = full;
    K.C.set(r, L);
    return L;
  }
  // a piece as written: { K, id, fp, tag, i, k, s } or null
  function hrkTok(t){
    const m = /^!(([la])1:(\w{8}|cc-d?\d{1,15}):([0-9a-f]{6})([0-9a-f]{3})?:(\d{1,2})\/(\d{1,2}):([A-Za-z0-9,.=~!-]{1,160})):([0-9a-f]{4})$/.exec(String(t));
    if(!m || gnFnv(m[1]).slice(0, 4)!==m[9]) return null;
    const K = m[2]==='l' ? HRK_L : HRK_A, i = Number(m[6]), k = Number(m[7]);
    if(!!m[5]!==(K===HRK_L) || (K===HRK_L && m[8].indexOf('!') >= 0)) return null;
    return k >= 1 && k <= HRK_MAXK && i < k ? { K, id:m[3], fp:m[4], tag:m[5] || '', i, k, s:m[8], t } : null;
  }
  function hrkPend(K, out){ HRS.forEach(r=>{ if(r[K.f] && !r[K.u] && !(r[K.w] >= 3) && hrsMine(r) && (r.up || !(r.w >= 3 || hrsEnc(r).length > HRS_CMT - 6))) hrkOf(K, r).forEach(c=>{ if(!c.up) out.push(c); }); }); }
  // sent or seen: the review knows when all its pieces are there
  function hrkUp(K, list){
    const put = [];
    list.forEach(c=>{
      const r = HRS.get(c.id+'.'+c.h);
      if(r && r[K.f] && !r[K.u] && hrkOf(K, r).every(x=> x.up)){ r[K.u] = 1; r[K.w] = (r[K.w] || 0) + 1; put.push(r); }
    });
    hrsDb('r', put);
    hrsTell(put);
  }
  // what a read of the studies holds (ls: every piece of this kind): the texts of the reviews here; all: nothing was missing in it
  function hrkMerge(K, ls, all){
    const run = hrPieceSets(ls, (x)=> x.id+'.'+x.fp+x.tag), put = [];
    let news = 0;
    // (a review with a text of this kind: its own there, else none; one without: the first there that reads; lines only with the
    // best moves they were made with)
    const of = (r)=>{ if(K===HRK_L && !r.bm) return ''; const T = hrPieceTexts(run, r.id+'.'+K.run(r)); return r[K.f] ? (T.indexOf(r[K.f]) >= 0 ? r[K.f] : '') : T.find(t=> K.ok(t, r)) || ''; };
    if(run.size) HRS.forEach(r=>{
      const t = hrsMine(r) ? of(r) : '';
      if(!t) return;
      if(!r[K.f]){ r[K.f] = t; r[K.u] = 1; news++; put.push(r); }
      else if(!r[K.u] && r[K.f]===t){ r[K.u] = 1; hrkOf(K, r).forEach(c=>{ c.up = 1; c.w = 0; }); put.push(r); }
    });
    // sent, and a complete read doesn't hold them: deleted on lichess.org. Those of a review made here are filed again at once;
    // another device's are left to that device for a day (as the reviews are)
    const now = Date.now();
    HRS.forEach(r=>{ if(r[K.f] && (r[K.miss] || r[K.w]) && of(r)){ r[K.miss] = 0; r[K.w] = 0; put.push(r); } });
    if(all) HRS.forEach(r=>{
      if(!r[K.f] || !r[K.u] || !r.up || !hrsMine(r) || of(r)) return;
      if(r.from && !(r[K.miss] > 0 && now - r[K.miss] > 86400e3)){ if(!r[K.miss]){ r[K.miss] = now; put.push(r); } return; }
      r[K.u] = 0; r[K.miss] = 0; hrkOf(K, r).forEach(c=>{ c.up = 0; }); put.push(r);
    });
    hrsDb('r', put);
    hrsTell(put);
    return news;
  }
  function hrsTell(recs){ if(HRS_BC && recs.length) try{ HRS_BC.postMessage({ put:recs }); }catch(e){} }
  function hrsOkRec(r){ return !!r && typeof r==='object' && HRS_GID.test(String(r.id || '')) && hrValidEntry(String(r.id), r) && r.k===r.id+'.'+r.h; }
  // ---- cleared reviews (Clear analysis) ----
  function hrxOk(t){ return !!t && typeof t==='object' && t.x===1 && HRS_GID.test(String(t.id || '')) && /^[0-9a-f]{8}$/.test(String(t.h || '')) && Number.isFinite(t.at) && t.at > 0 && t.k==='!'+t.id+'.'+t.h; }
  // when the review of these moves was last cleared (0: never); in Repertoire Lab the game's analysis record says (rc)
  function hrxAt(id, h){
    const t = HRX ? HRX.get(id+'.'+h) : null;
    let at = t ? t.at : 0;
    if(document.documentElement.classList.contains('rl-embed') && typeof GN==='object' && GN){
      const a = gnNoteText('an-'+id);
      if(a && a.indexOf('"rc"') >= 0) try{ const A = JSON.parse(a); if(Number.isFinite(A.rc)) at = Math.max(at, A.rc); }catch(e){}
    }
    return at;
  }
  function hrxGone(id, e){ const at = hrxAt(id, e.h); return at > 0 && at >= e.at; }
  // a clear of yours, the account's whose review it is (arc: the archive's; none there: hrsMe): that account's devices have it
  function hrxNew(id, h, at, arc){ return { k:'!'+id+'.'+h, id, h, at, x:1, up:0, from:'', u:Date.now() + HRX_HOLD, o:arc && arc.o ? arc.o : hrsMe() }; }
  // a clear into the Map: the review it clears goes from this device
  function hrxTake(t){
    const key = t.id+'.'+t.h, cur = HRX.get(key), r = HRS.get(key), m = HR_MEM.get(t.id);
    if(cur && cur.at >= t.at) return false;
    HRX.set(key, t);
    if(r && r.at <= t.at){
      // dated in this device's future, so one of the two clocks is off: a review you ran here and not sent yet isn't taken for an older one
      if(t.up && r.m && !r.up && !r.from && t.at > Date.now() + 2000){ r.at = t.at + 1; HRS_VER++; hrsDb('r', [r]); }
      else {
        HRS.delete(key);
        const L = (HRS_ID.get(t.id) || []).filter(x=> x.k!==key);
        if(L.length) HRS_ID.set(t.id, L); else HRS_ID.delete(t.id);
        hrsDb('r', [key], true);
      }
    }
    if(m && m.sig===t.h && m.review.at <= t.at) HR_MEM.delete(t.id);
    return true;
  }
  // the old store without what was cleared; and the clears themselves in localStorage too (the newest 500), written at once:
  // a refresh right after Clear, or a browser without IndexedDB, keeps them
  function hrxPurge(){
    try{ if(localStorage.getItem(HR_KEY)!=null) hrWriteStore(hrReadLocal()); }catch(e){}
    const g = {};
    [...HRX.values()].sort((a, b)=> b.at - a.at).slice(0, 500).forEach(t=>{ g[t.id+'.'+t.h] = t.o ? [t.at, t.o] : t.at; });          // (and whose it is)
    try{ localStorage.setItem(HRX_LS, JSON.stringify({ v:1, g })); }catch(e){}
  }
  // The page goes away, or to the background (closed, another app): Undo's time ends there and the clear is sent, by a request
  // that outlives the page. It's a chapter of its own, so it overwrites nothing, whatever else is being written; not answered
  // in time, the next read of the study says it's there.
  function hrxGo(leaving){
    if(HRS_S && !HRS_P && hrsOn()) hrsOtherTab();          // another tab has written: its chapter numbers and studies count
    const own = HRX_OWN.filter(t=> HRX.get(t.id+'.'+t.h)===t && !t.up), L = own.filter(hrsMine), now = Date.now(), held = L.filter(t=> t.u > now);
    if(!own.length){ HRX_OWN = []; return; }
    if(!hrsOn() || !getLichessToken() || !L.length) return;          // (kept on this device: nothing to send, or another account's; Undo stays)
    if(held.length){
      held.forEach(t=>{ t.u = 0; });
      hrsDb('r', held);
      hrsTell(held);
    }
    if(hrUndo){ clearTimeout(hrUndoT); hrUndoEnd(); }
    const S = HRS_S, st = S && S.studies.filter(x=> x.count < HRS_PARTS).sort((a, b)=> a.part - b.part)[0];
    if(!HRS_LOADED || HRS_CSP || now < spBackoffUntil) return;
    if(!st || !HRS_READ || S.tk!==hrsTk() || (!leaving && (HRS_P || hrsOthers()))){ hrsSoon(0); return; }          // (in the background: after the request under way; pagehide sends it whatever is, never with another account's token)
    const fly = L.filter(t=> !(t.fly > now));
    if(!fly.length) return;
    fly.forEach(t=>{ t.fly = now + 25000; });
    hrsTell(fly);
    const seq = ++S.seq;
    hrsWrote();
    const back = ()=>{ HRS_REQ = false; fly.forEach(t=>{ t.fly = 0; }); hrsSoon(2000); };
    HRS_REQ = true;
    spApi('/api/study/'+st.id+'/import-pgn', { method:'POST', keepalive:true, body:new URLSearchParams({ pgn:hrsPgn(S.dev, seq, hrsPack(fly.map(hrsEnc))[0] || [], ''), orientation:'white' }) }).then(async (r)=>{
      let d = null;
      if(r.ok) try{ d = JSON.parse(await hrsText(r)); }catch(e){ d = null; }          // (cut when it stops half-way: every other request waits for this one)
      HRS_REQ = false;
      const c = ((d && d.chapters) || []).find(x=>{ const m = /rv-([a-z0-9]{6})-(\d{1,6})\b/.exec(String((x && x.name) || '')); return m && m[1]===S.dev && Number(m[2])===seq; });
      if(!c){ back(); return; }
      if(!HRS_P) hrsOtherTab();
      if(HRS_S===S) st.count++;          // (else the next read counts)
      HRS_TXT.delete(st.id);
      if(fly.length===1) fly[0].alone = String(c.id || '');          // (not this device's open chapter from now on)
      hrsMarkUp(fly);
      hrsSaveState();
      hrGoneDraw();
    }, back);
  }
  function hrxMirror(){
    let o = null;
    try{ o = JSON.parse(localStorage.getItem(HRX_LS) || 'null'); }catch(e){ o = null; }
    if(o && o.v===1 && o.g && typeof o.g==='object') Object.keys(o.g).forEach(k=>{
      const i = k.indexOf('.'), v = Array.isArray(o.g[k]) ? o.g[k] : [o.g[k], ''], t = { k:'!'+k, id:k.slice(0, i), h:k.slice(i + 1), at:v[0], x:1, up:0, from:'', o:/^[\w-]{1,40}$/.test(String(v[1])) ? String(v[1]) : '' };
      if(hrxOk(t) && hrxTake(t)) hrsDb('r', [t]);
    });
  }
  // the local store and the archive as one (hrReadLocal's shape), read again only when one of them changed
  function hrReadStore(){
    if(!HRS || !HRS.size || !hrsOn()) return hrReadLocal();
    let raw = null;
    try{ raw = localStorage.getItem(HR_KEY); }catch(e){}
    if(HRS_MEMO && HRS_MEMO.raw===raw && HRS_MEMO.ver===HRS_VER) return HRS_MEMO.st;
    const g = {}, loc = hrReadLocal().g;
    HRS_ID.forEach((L, id)=>{ let p = null; L.forEach(r=>{ p = hrsPick(p, r); }); if(p) g[id] = p; });
    Object.keys(loc).forEach(id=>{ g[id] = hrsPick(g[id] || null, loc[id]); });
    HRS_MEMO = { raw, ver:HRS_VER, loc, st:{ v:1, g } };
    return HRS_MEMO.st;
  }
  // ---- the records on Lichess ----
  function hrsEnc(r){
    if(r.x) return hrxEnc(r);
    if(r.y) return r.t;
    const x = (v)=> v==null ? '-' : String(Math.round(v * 10) / 10);
    const t = [r.id, Math.floor(r.at).toString(36), r.n, r.h, r.d, x(r.a[0]), x(r.a[1]), r.b, r.e].join(':');
    return t+':'+gnFnv(t);
  }
  function hrsDec(t){
    if(typeof t!=='string' || t.length > 6000) return null;
    const p = t.split(':');
    if(p.length!==10 || gnFnv(t.slice(0, t.lastIndexOf(':')))!==p[9]) return null;
    if(!HRS_GID.test(p[0]) || !/^[0-9a-z]{1,10}$/.test(p[1]) || !/^\d{1,4}$/.test(p[2]) || !/^\d{1,2}$/.test(p[4])) return null;
    const acc = (s)=> s==='-' ? null : /^\d{1,3}(?:\.\d)?$/.test(s) ? Number(s) : NaN;
    const e = { at:parseInt(p[1], 36), n:Number(p[2]), h:p[3], d:Number(p[4]), e:p[8], b:p[7], a:[acc(p[5]), acc(p[6])] };
    if(!hrValidEntry(p[0], e)) return null;
    return Object.assign({ k:p[0]+'.'+e.h, id:p[0] }, e);
  }
  function hrxEnc(t){ const s = t.id+':'+t.h+':'+Math.floor(t.at).toString(36); return '!'+s+':'+gnFnv(s); }
  function hrxDec(t){
    const m = /^!((\w{8}|cc-d?\d{1,15}):([0-9a-f]{8}):([0-9a-z]{1,10})):([0-9a-f]{8})$/.exec(String(t));
    if(!m || gnFnv(m[1])!==m[5]) return null;
    const at = parseInt(m[4], 36);
    return at > 0 && at <= Date.now() + 86400e3 ? { k:'!'+m[2]+'.'+m[3], id:m[2], h:m[3], at, x:1 } : null;
  }
  function hrsClaimTok(c){ const t = c.id+':'+c.h+':'+Math.floor(c.until).toString(36); return '~'+t+':'+gnFnv(t); }
  function hrsDecClaim(t){
    const m = /^~((?:\w{8}|cc-d?\d{1,15}):([0-9a-f]{8}):([0-9a-z]{1,10})):([0-9a-f]{8})$/.exec(t);
    return m && gnFnv(m[1])===m[4] ? { id:m[1].split(':')[0], h:m[2], until:parseInt(m[3], 36) } : null;
  }
  // a study's export as our chapters: { s, c, dev, seq, toks (each record as written), recs, xs (clears), claims }
  function hrsChapter(text){
    const u = /\[ChapterURL "[^"]*\/study\/(\w{8})\/(\w{8})"\]/.exec(text);
    if(!u) return null;
    const out = { s:u[1], c:u[2], dev:'', seq:0, toks:[], recs:[], xs:[], bs:[], ls:[], claims:[], ours:false }, re = /\{([^}]*)\}/g;
    let m;
    while((m = re.exec(text))){
      const w = m[1].trim().split(/\s+/), i = w.indexOf('arv1');
      if(i < 0) continue;
      out.ours = true;
      for(let j = i + 1; j < w.length; j++){
        const t = w[j], d = t.charAt(0)==='@' ? /^@([a-z0-9]{6})-(\d{1,6})$/.exec(t) : null;
        if(d){ out.dev = d[1]; out.seq = Number(d[2]); continue; }
        if(t.charAt(0)==='~'){ const c = hrsDecClaim(t); if(c) out.claims.push(c); continue; }
        if(t.charAt(0)==='!'){          // a clear; or a newer build's kind of record: kept as it came
          const x = hrxDec(t), y = x ? null : hrbTok(t), z = x || y ? null : hrkTok(t);          // (z: lines, or what "Add best moves" added)
          if(x) out.xs.push(x);
          if(y) out.bs.push(y);
          if(z) out.ls.push(z);
          if(x || (t.length <= 200 && /^[!-z|~]+$/.test(t) && out.toks.length < 400)) out.toks.push(t);
          continue;
        }
        const r = hrsDec(t);
        if(r){ out.toks.push(t); out.recs.push(r); }
      }
    }
    return out.ours ? out : null;
  }
  // records (as written) into comments, HRS_PER of them a chapter
  function hrsPack(toks){
    const chs = [];
    let ch = null, cm = null, len = 0;
    toks.forEach(t=>{
      if(!cm || len + 1 + t.length > HRS_CMT){
        if(!ch || ch.length >= HRS_PER){ ch = []; chs.push(ch); }
        cm = []; ch.push(cm); len = 4;
      }
      cm.push(t); len += 1 + t.length;
    });
    return chs;
  }
  var HRS_MV = ['1. e4', '1... e5', '2. Nf3', '2... Nc6'];
  function hrsPgn(dev, seq, comments, claim){
    const c = comments.map((L, i)=> HRS_MV[i]+' { arv1 '+L.join(' ')+' }');
    for(let i = c.length; i < 1; i++) c.push(HRS_MV[i]);
    return '[Event "'+HRS_NAME+'"]\n[Result "*"]\n[ChapterName "rv-'+dev+'-'+seq+'"]\n\n{ Engine reviews kept by Chess Arcade for your other devices. arv1 @'+dev+'-'+seq
      +(claim ? ' '+claim : '')+' } '+c.join(' ')+' *';
  }
  function hrsPart(name){
    if(name===HRS_NAME) return 1;
    const m = typeof name==='string' && name.indexOf(HRS_NAME+' (')===0 ? /^ \((\d{1,3})\)$/.exec(name.slice(HRS_NAME.length)) : null;
    return m ? Math.max(2, Number(m[1]) || 2) : 0;
  }
  // ---- the sync's own state (the device's tag, the account, the studies) ----
  function hrsTag(){
    const a = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let s = '';
    for(let i = 0; i < 6; i++) s += a.charAt(Math.floor(Math.random() * 36));
    return s;
  }
  function hrsCleanState(o){
    const S = { k:'state', v:1, dev:hrsTag(), user:'', tk:'', wr:'', studies:[], listAt:0, lastSync:0, seq:0, stop:0 };
    if(!o || typeof o!=='object') return S;
    if(/^[a-z0-9]{6}$/.test(String(o.dev || ''))) S.dev = o.dev;
    if(typeof o.user==='string') S.user = o.user.slice(0, 40);
    if(/^[0-9a-f]{8}$/.test(String(o.tk || ''))) S.tk = o.tk;
    if(/^[a-z0-9]{12}$/.test(String(o.wr || ''))) S.wr = o.wr;
    if(Array.isArray(o.studies)) o.studies.slice(0, 60).forEach(x=>{ if(x && /^\w{8}$/.test(String(x.id || ''))) S.studies.push({ id:x.id, part:Math.max(1, Number(x.part) || 1), count:Math.max(0, Number(x.count) || 0) }); });
    ['listAt', 'lastSync', 'seq', 'stop'].forEach(k=>{ if(Number.isFinite(o[k]) && o[k] >= 0) S[k] = o[k]; });
    if(S.listAt > Date.now()) S.listAt = 0;
    return S;
  }
  function hrsLoadState(kept){
    let o = null;
    try{ o = JSON.parse(localStorage.getItem(HRS_LS) || 'null'); }catch(e){ o = null; }
    HRS_S = hrsCleanState(o || kept);
    HRS_S.listAt = 0;                                    // each visit lists the studies once
    HRS_WR = HRS_S.wr;
    HRS_ME = HRS_S.user && HRS_S.tk===hrsTk() ? HRS_S.user : '';
    // no navigator.locks: two tabs could write one chapter at once, so each tab writes chapters of its own
    if(!(navigator.locks && typeof navigator.locks.request==='function')) HRS_S.dev = hrsTag();
    hrsSaveState();
  }
  function hrsSaveState(){
    if(!HRS_S) return;
    try{ localStorage.setItem(HRS_LS, JSON.stringify(HRS_S)); HRS_WR = HRS_S.wr; }catch(e){}
    hrsDb('m', [HRS_S]);
  }
  // before a chapter is written: the other tabs of this browser see they must read it again (hrsOtherTab)
  function hrsWrote(){ HRS_S.wr = hrsTag()+hrsTag(); hrsSaveState(); }
  // another tab has written since: its state (device tag, chapter numbers, studies) counts, and a read comes before the next write
  function hrsOtherTab(){
    if(!(navigator.locks && typeof navigator.locks.request==='function')) return;          // (each tab writes chapters of its own)
    let o = null;
    try{ o = JSON.parse(localStorage.getItem(HRS_LS) || 'null'); }catch(e){ o = null; }
    if(!o || !o.wr || o.wr===HRS_WR) return;
    const n = hrsCleanState(o);
    if(n.user===HRS_S.user) HRS_S = n;
    HRS_WR = o.wr; HRS_OPEN = null; HRS_STALE = true;
  }
  // ---- Lichess: one request at a time, never beside the notes', Saved Puzzles' or Game History's (which wait for hrsReq) ----
  function hrsTk(){ const t = getLichessToken(); return t ? gnFnv(t) : ''; }          // whose token, never the token itself
  function hrsReq(){ return !!HRS_REQ || dzReq(); }          // (or Larry-Duet's: dz*)
  function hrsOthers(){ return !!(gnSyncRunning || spSyncRunning || ghFetching || dzReq()); }
  async function hrsTurn(){
    for(let i = 0; i < 150 && (hrsOthers() || HRS_REQ); i++) await pdbNap(200);
    if(hrsOthers() || HRS_REQ){ const e = new Error('Lichess is busy'); e.busy = true; throw e; }
    if(Date.now() < spBackoffUntil){ const e = new Error('Lichess asked to slow down'); e.status = 429; throw e; }
  }
  async function hrsCall(f, o){
    await hrsTurn();
    if(HRS_TK && !(o && o.free) && hrsTk()!==HRS_TK) throw new Error('the account changed');          // never another account's token for this one's studies
    HRS_REQ = true;
    let t = 0;
    const late = new Promise((res, rej)=>{ t = setTimeout(()=> rej(new Error('Lichess didn\u2019t answer in time')), o && o.cap || HRS_CAP_MS); });
    try{ return await Promise.race([f(), late]); }catch(e){ pdbSlow(e); throw e; }finally{ clearTimeout(t); HRS_REQ = false; }
  }
  // a reply's text. One that stops half-way (no byte for 20 s) is given up and its connection cut: spApi's own limit ends with
  // the headers, and the notes' and Saved Puzzles' syncs wait for this request
  async function hrsText(r){
    const rd = r.body && typeof r.body.getReader==='function' ? r.body.getReader() : null, td = rd ? new TextDecoder() : null;
    let out = '';
    for(;;){
      let t = 0, x = null;
      const late = new Promise((res, rej)=>{ t = setTimeout(()=> rej(new Error('Lichess didn\u2019t answer in time')), HRS_IDLE_MS); });
      try{ x = await Promise.race([rd ? rd.read() : r.text(), late]); }
      catch(e){ if(rd) try{ rd.cancel().catch(()=>{}); }catch(z){} throw e; }
      finally{ clearTimeout(t); }
      if(!rd) return x;
      if(x.done) return out + td.decode();
      out += td.decode(x.value, { stream:true });
    }
  }
  function hrsApi(path, opts){ return hrsCall(async ()=>{ const r = await spApi(path, opts), t = opts && opts.method==='HEAD' ? '' : await hrsText(r); return { ok:r.ok, status:r.status, text:t }; }, { cap:300000 }); }
  function hrsPend(){
    const now = Date.now(), out = [];
    HRS.forEach(r=>{ if(r.up || r.w >= 3 || !hrsMine(r) || hrsEnc(r).length > HRS_CMT - 6) return; out.push(r); });       // (three times in vain: not again until Sync now is pressed)
    HRX.forEach(t=>{ if(!(t.up || !hrsMine(t) || t.fly > now || (t.u > now && t.u - now <= HRX_HOLD) || (t.w >= 3 && now - (t.wt || 0) < 86400e3))) out.push(t); });       // (a clear waits for its Undo to end)
    hrbPend(out);                                        // (after its review's: the sort keeps their order)
    HRK.forEach(K=> hrkPend(K, out));                    // (then its lines, what "Add best moves" added: hrk*)
    return out.sort((a, b)=> a.at - b.at);
  }
  function hrsSoon(ms, full){
    if(!hrsOn()) return;
    if(full) HRS_FULL = true;
    if(!getLichessToken()) return;
    const at = Date.now() + Math.max(ms==null ? HRS_AFTER_MS : ms, spBackoffUntil - Date.now() + 250, HRS_RETRY - Date.now());
    if(HRS_T && hrsSoon.at <= at) return;      // one is due before that
    clearTimeout(HRS_T);
    hrsSoon.at = at;
    HRS_T = setTimeout(()=>{ HRS_T = 0; hrsSync(); }, Math.max(0, at - Date.now()));
  }
  // Game History or the review shown: read again when the last read is over 10 minutes old; a game with no review yet, over
  // half a minute (it may have just been made on another device)
  function hrsShown(none){
    if(hrsOn() && HRS_LOADED && getLichessToken()){
      if(HRS_ST.status==='error' && HRS_ST.detail==='no connection' && HRS_RETRY > Date.now() + 3000 && navigator.onLine!==false){ HRS_RETRY = 0; hrsSoon(1500); }       // it may be back
      if(Date.now() - HRS_READ > (!none || !HRS_READ ? HRS_OLD_MS : HRS_KB > HRS_BIG ? 4*HRS_NONE_MS : HRS_NONE_MS)) hrsSoon(none ? 300 : 2500, true);
    }
    hrsRender();
  }
  // before a game is reviewed by itself: a read no older than `age`
  async function hrsFresh(age){
    if(!hrsOn() || !HRS_LOADED || !getLichessToken() || HRS_CSP || Date.now() < Math.max(HRS_RETRY, spBackoffUntil) || Date.now() - HRS_READ < age) return false;
    for(let i = 0; i < 100 && hrsOthers(); i++) await pdbNap(200);
    return hrsSync(true);
  }
  function hrsSync(full){
    clearTimeout(HRS_T); HRS_T = 0;
    if(!hrsOn()) return Promise.resolve(false);
    if(full) HRS_FULL = true;
    if(HRS_P){ HRS_AGAIN = true; return HRS_P; }
    const done = (v)=>{
      HRS_P = null;
      if(HRS_AGAIN){ HRS_AGAIN = false; if(HRS_FULL || hrsPend().length) hrsSoon(1500); }
      return v;
    };
    HRS_P = hrsSync1().then(done, ()=> done(false));
    return HRS_P;
  }
  function hrsLock(f){
    const L = navigator.locks;
    if(!L || typeof L.request!=='function') return f();
    return L.request('wavyChessPrepReviewSync', { ifAvailable:true }, (k)=>{ if(!k){ hrsSoon(6000); return false; } return f(); });
  }
  async function hrsSync1(){
    if(!HRS_LOADED){ hrsSoon(1500); return false; }
    if(!getLichessToken()){ hrsSet('off'); return false; }
    if(HRS_CSP){ hrsSet('csp'); return false; }
    if(Date.now() < spBackoffUntil){ hrsSoon(0); return false; }
    if(hrsOthers()){ hrsSoon(1500); return false; }
    return hrsLock(hrsSync2);
  }
  async function hrsSync2(){
    hrsOtherTab();
    const S = HRS_S, tk = hrsTk(), same = ()=>{ if(hrsTk()!==tk) throw new Error('the account changed'); };
    HRS_LISTED = false;
    HRS_TK = tk;
    hrsSet('busy');
    try{
      const access = await hrsCall(()=> spStudyAccess());
      same();
      if(access!=='ok'){ hrsSet(access); return false; }
      const info = await hrsCall(()=> liTokenInfo()), uid = info ? info.userId : '';          // whose token this is, from the token itself (GH_STATE.username may be another tab's account)
      same();
      if(!uid) throw new Error('couldn\u2019t read your Lichess account');
      if(S.user && S.user!==uid){
        // another Lichess account: its own study. The first one's reviews stay on this device and in theirs, as they are (r.o)
        S.studies = []; S.listAt = 0; S.stop = 0; HRS_OPEN = null; HRS_READ = 0; HRS_FULL = true; HRS_SENT.clear(); HRS_TXT.clear(); HRS_CLAIMS.clear(); HRS_OTHERS = false;
      }
      S.user = uid; S.tk = tk; HRS_ME = uid;
      const own = [];
      [HRS, HRX].forEach(M=> M.forEach(r=>{ if(!r.o){ r.o = uid; own.push(r); } }));
      hrsDb('r', own);
      if(own.some(r=> r.x)) hrxPurge();
      hrsSaveState();
      if(HRS_FULL || ((hrsPend().length || hrsClaimNew()) && (HRS_STALE || Date.now() - HRS_READ > (HRS_KB > HRS_BIG ? HRS_OLD_MS : HRS_WOLD_MS)))){
        HRS_FULL = false;
        try{ await hrsReadAll(uid, same); }catch(e){ HRS_FULL = true; throw e; }
      }
      await hrsWriteAll(uid, same);
      S.lastSync = Date.now();
      hrsSaveState();
      HRS_ERRN = 0; HRS_RETRY = 0;
      hrsSet('ok');
      return true;
    }catch(e){
      if(e && e.busy){ hrsSet(HRS_READ ? 'ok' : 'idle'); hrsSoon(5000); return false; }
      if(e && e.message==='no connection') await pdbNap(80);             // the page's policy says so a moment after the refusal (HRS_NOLI)
      if(HRS_NOLI){ HRS_CSP = true; hrsSet('csp'); return false; }
      const slow = e && e.status===429;
      if(slow) spBackoffUntil = Math.max(spBackoffUntil, Date.now() + 65000);
      HRS_FULL = true; HRS_S.listAt = 0;                   // what was sent may have arrived all the same: the studies are listed and read before anything is sent again
      HRS_RETRY = Date.now() + (slow ? 65000 : [90e3, 300e3, 1800e3][Math.min(2, HRS_ERRN++)]);
      hrsSet('error', (e && e.message) || '');
      hrsSoon(0);
      return false;
    } finally { HRS_TK = ''; }
  }
  // the account's studies of reviews; how many of them are new here
  async function hrsList(user, same){
    const S = HRS_S, r = await hrsApi('/api/study/by/'+encodeURIComponent(user), { headers:{ Accept:'application/x-ndjson' } });
    same();
    if(!r.ok) throw new Error('couldn\u2019t list your studies ('+r.status+')');
    const all = new Map();
    r.text.split('\n').forEach(l=>{ let x = null; try{ x = JSON.parse(l); }catch(e){ x = null; } if(x && /^\w{8}$/.test(String(x.id || ''))) all.set(x.id, String(x.name || '')); });
    for(const st of S.studies.slice()){
      if(all.has(st.id)){ if(all.get(st.id) && !hrsPart(all.get(st.id))) hrsGone(st.id); continue; }       // renamed on lichess.org: no other device would find it, so its reviews are filed in one of that name
      const h = await hrsApi('/api/study/'+st.id+'.pgn', { method:'HEAD', auth:false });
      same();
      if(h.status===404) hrsGone(st.id);
    }
    let news = 0;
    dzList(user, [...all].map(([id, name])=> ({ id, name })));
    all.forEach((name, id)=>{ const part = hrsPart(name); if(part && !S.studies.some(y=> y.id===id)){ S.studies.push({ id, part, count:0 }); news++; } });
    S.studies.sort((a, b)=> a.part - b.part || (a.id < b.id ? -1 : 1));
    S.listAt = Date.now();
    HRS_LISTED = true;
    return news;
  }
  async function hrsReadAll(user, same){
    const S = HRS_S, chs = [];
    if(!S.studies.length || Date.now() - S.listAt > HRS_LIST_MS) await hrsList(user, same);
    let bad = '', short = false, kb = 0;
    for(let i = 0; i < S.studies.length; i++){
      const st = S.studies[i];
      let got = null, n = 0, len = 0, gone = false, whole = false;
      for(let k = 0; k < 2; k++){
        const r = await hrsApi('/api/study/'+st.id+'.pgn?clocks=false&comments=true&variations=false');
        same();
        if(r.status===404){
          const h = await hrsApi('/api/study/'+st.id+'.pgn', { method:'HEAD', auth:false });
          same();
          gone = h.status===404;
        }
        // a reply that failed, came empty (a study has a chapter at least) or was cut off half-way is no read: what it holds
        // counts, but nothing is missing, nothing is sent and it's tried again
        whole = r.ok && /(?:\*|1-0|0-1|1\/2-1\/2)\s*$/.test(r.text);
        if(gone) break;
        if(!whole) bad = 'couldn\u2019t read the study'+(r.ok ? '' : ' ('+r.status+')');
        if(!r.ok) break;
        len = r.text.length;
        const was = HRS_TXT.get(st.id);
        if(was && was.text===r.text){ got = was.chs; n = was.n; }
        else {
          got = []; n = 0;
          let t0 = performance.now();
          for(const g of r.text.trim().split(/\n\n(?=\[)/)){
            if(!g) continue;
            n++;
            const c = hrsChapter(g);
            if(c) got.push(c);
            if(performance.now() - t0 > 8){ await pdbNap(0); t0 = performance.now(); }
          }
          if(whole) HRS_TXT.set(st.id, { text:r.text, chs:got, n });
        }
        if(!whole || n >= st.count) break;          // fewer chapters than it had: read once more (a reply can end early between two of them)
      }
      if(whole && n < st.count){
        // still fewer: deleted on lichess.org when it's the same 10 minutes later; until then what is there counts and nothing is missing
        const d = st.count - n, was = HRS_SHORT.get(st.id);
        if(!was || was.d!==d) HRS_SHORT.set(st.id, { d, at:Date.now() });
        if(!was || was.d!==d || Date.now() - was.at < HRS_OLD_MS - 5000){ whole = false; short = true; }
      } else if(whole) HRS_SHORT.delete(st.id);
      if(gone){ hrsGone(st.id); i--; continue; }
      if(!got) continue;
      if(whole) st.count = n;
      kb += len;
      got.forEach(c=> chs.push(c));
    }
    same();
    if(!bad) HRS_KB = Math.round(kb / 1024);
    hrsMerge(chs, !bad && !short);
    if(bad) throw new Error(bad);
    if(!S.studies.length) S.listAt = 0;
    HRS_READ = Date.now();
    HRS_STALE = false;
    hrsSaveState();
  }
  function hrsGone(id){
    const S = HRS_S;
    S.studies = S.studies.filter(x=> x.id!==id);
    HRS_TXT.delete(id);
    if(HRS_OPEN && HRS_OPEN.s===id) HRS_OPEN = null;
    S.listAt = 0;
  }
  // what the studies hold, into the archive; this device's open chapter; what went missing is filed again
  function hrsMerge(chs, all){
    const S = HRS_S, seen = new Map(), xseen = new Map(), put = [], now = Date.now();
    let count = 0, news = 0, xn = 0, lost = 0, foreign = false;
    HRS_CLAIMS.clear();
    HRS_OTHERS = chs.some(c=> c.dev!==S.dev);
    // the clears first: what they clear is never taken in
    chs.forEach(c=> c.xs.forEach(t=>{
      if(++xn > HRS_MAX) return;
      const key = t.id+'.'+t.h, b = xseen.get(key), cur = HRX.get(key), mine = c.dev===S.dev;
      if(!b || t.at > b.at) xseen.set(key, t);
      if(!cur || t.at > cur.at){
        if(mine && !cur) foreign = true;
        const x = { k:t.k, id:t.id, h:t.h, at:t.at, x:1, up:1, from:mine ? '' : c.dev || 'other', o:S.user };
        if(hrxTake(x)){ put.push(x); news++; }
      } else if(cur.at<=t.at && hrsMine(cur) && (!cur.up || cur.w)){ cur.up = 1; cur.w = 0; put.push(cur); }
    }));
    if(news) hrxPurge();
    const bs = [], ks = new Map(HRK.map(K=> [K, []]));
    chs.forEach(c=>{
      c.bs.forEach(x=>{ if(bs.length < 4*HRS_MAX) bs.push(Object.assign({}, x, { dev:c.dev })); });          // (whose pieces: hrPieceSets)
      (c.ls || []).forEach(x=>{ const L = ks.get(x.K); if(L && L.length < 4*HRS_MAX) L.push(Object.assign({}, x, { dev:c.dev })); });          // (each kind apart: hrk*)
      const mine = c.dev===S.dev;
      if(!mine) c.claims.forEach(x=>{ if(x.until > now && x.until < now + 3600e3) HRS_CLAIMS.set(x.id+'.'+x.h, Math.max(x.until, HRS_CLAIMS.get(x.id+'.'+x.h) || 0)); });
      c.recs.forEach(r=>{
        if(++count > HRS_MAX || hrxGone(r.id, r)) return;
        const b = seen.get(r.k);
        if(!b || hrsBetter(r, b)) seen.set(r.k, r);
        const cur = HRS.get(r.k);
        if(!cur || hrsBetter(r, cur)){
          if(mine && !cur) foreign = true;                       // in this device's chapter, yet not made here: another device has its tag
          const x = hrsRec(r.id, r, 1, mine ? '' : c.dev || 'other', S.user);
          if(hrsTake(x)){ put.push(x); news++; }
        } else if(!hrsBetter(cur, r) && hrsMine(cur) && (!cur.up || cur.w || cur.miss)){ cur.up = 1; cur.w = 0; cur.miss = 0; put.push(cur); }       // a record any device already has
      });
    });
    // sent, and a complete read doesn't hold it (or only a lesser one): deleted or damaged on lichess.org. One made here is filed
    // again at once; another device's is left to that device for a day (else every device files it)
    if(all && count <= HRS_MAX) HRS.forEach(r=>{
      const b = seen.get(r.k);
      if(!r.up || !hrsMine(r) || (b && !hrsBetter(r, b))) return;
      if(r.from && !(r.miss > 0 && now - r.miss > 86400e3)){ if(!r.miss){ r.miss = now; put.push(r); } return; }
      r.up = 0; r.miss = 0; put.push(r);
    });
    if(all && xn <= HRS_MAX) HRX.forEach((t, key)=>{ const b = xseen.get(key); if(t.up && hrsMine(t) && (!b || b.at < t.at)){ t.up = 0; put.push(t); } });
    hrsDb('r', put);
    hrsTell(put);
    news += hrbMerge(bs, all && count <= HRS_MAX && bs.length < 4*HRS_MAX);
    ks.forEach((L, K)=>{ news += hrkMerge(K, L, all && count <= HRS_MAX && L.length < 4*HRS_MAX); });
    HRS_OPEN = null;
    if(all && count <= HRS_MAX){
      // chapters sent from here that are there, without what was sent: Lichess doesn't keep the records. No more of them for a day
      chs.forEach(c=>{ const L = c.dev===S.dev && HRS_SENT.get(c.seq); if(L) lost += L.filter(k=> k.charAt(0)!=='!' && !seen.has(k) && !HRX.has(k)).length; });          // (one you cleared since isn't missing)
      HRS_SENT.clear();
      if(lost > 5) S.stop = now;
    }
    if(foreign){ S.dev = hrsTag(); S.seq = 0; HRS_OTHERS = true; }       // a chapter of its own from now on
    else {
      let o = null;
      chs.forEach(c=>{ if(c.dev===S.dev && (!o || c.seq > o.seq) && !hrsAlone(c)) o = c; if(c.dev===S.dev) S.seq = Math.max(S.seq, c.seq); });
      if(all && o && hrsPack([...new Set(o.toks)]).length <= 1) HRS_OPEN = { s:o.s, c:o.c, seq:o.seq, toks:[...new Set(o.toks)], claim:o.claims.length ? hrsClaimTok(o.claims[0]) : '' };
    }
    if(news) hrsArrived();
  }
  function hrsAlone(c){ const r = c.recs.concat(c.xs); return r.length===1 && (hrsCur(r[0]) || {}).alone===c.c; }
  function hrsCur(r){
    if(r.y){ const q = HRS.get(r.id+'.'+r.h), K = r.y===1 ? null : HRK.find(K=> K.y===r.y); return K ? (q && q[K.f] ? hrkOf(K, q)[r.i] : null) : q && q.bm ? hrbOf(q)[r.i] : null; }
    return r.x ? HRX.get(r.id+'.'+r.h) : HRS.get(r.k);
  }          // what the archive has of it
  function hrsClaimNew(){
    const c = HRS_CLAIM;
    return !!(c && c.until > Date.now() && HRS_OTHERS && HRS_OPEN && HRS_OPEN.claim!==hrsClaimTok(c));
  }
  function hrsMarkUp(list){
    list = list.filter(r=> hrsCur(r)===r);             // run again meanwhile: the newer one goes next
    list.forEach(r=>{ r.up = 1; r.w = (r.w || 0) + 1; r.wt = Date.now(); });
    hrbUp(list.filter(r=> r.y===1));
    HRK.forEach(K=> hrkUp(K, list.filter(r=> r.y===K.y)));
    list = list.filter(r=> !r.y);
    hrsDb('r', list);
    hrsTell(list);
  }
  async function hrsWriteAll(user, same){
    const S = HRS_S;
    if(S.stop && Date.now() - S.stop < 86400e3) return;
    let pend = hrsPend();
    const keep = (body)=> document.hidden && body.toString().length < 60000;          // the page is going to the background: the request outlives it
    const claimTok = ()=> HRS_CLAIM && HRS_CLAIM.until > Date.now() ? hrsClaimTok(HRS_CLAIM) : '';
    const bad = (r, what)=>{ if(r.status===401 || r.status===403) throw new Error('Lichess refused a change ('+r.status+')'); throw new Error('couldn\u2019t '+what+' ('+r.status+')'); };
    // into this device's open chapter, as many as fit
    const two = pend.filter(r=> !r.y && (r.w || 0) >= 2), twice = two.length > 5 ? [] : two;             // filed twice and never read back: a chapter of its own (a few; many at once aren't damage to one)
    pend = pend.filter(r=> !twice.includes(r));
    if(HRS_OPEN && (pend.length || hrsClaimNew())){
      const O = HRS_OPEN, add = [];
      for(const r of pend){ if(hrsPack(O.toks.concat(add.map(hrsEnc), [hrsEnc(r)])).length > 1) break; add.push(r); }
      if(add.length || hrsClaimNew()){
        const toks = O.toks.concat(add.map(hrsEnc).filter(t=> !O.toks.includes(t))), claim = claimTok();
        const body = new URLSearchParams({ pgn:hrsPgn(S.dev, O.seq, hrsPack(toks)[0] || [], claim) });
        hrsWrote();
        const r = await hrsApi('/api/study/'+O.s+'/'+O.c+'/moves', { method:'POST', keepalive:keep(body), body });
        same();
        if(r.status===400 || r.status===404){
          // the chapter is gone: everything it held is filed again, in a new one
          const back = [];
          O.toks.forEach(t=>{
            const z = hrbTok(t), zk = z ? null : hrkTok(t), K = zk && zk.K;
            if(z){ (HRS_ID.get(z.id) || []).forEach(r=>{ if(r.bm && r.bu && hrbFp(r).slice(0, 6)===z.fp){ r.bu = 0; hrbOf(r).forEach(c=>{ c.up = 0; }); back.push(r); } }); return; }
            if(zk){ (HRS_ID.get(zk.id) || []).forEach(r=>{ if(r[K.f] && r[K.u] && K.run(r)===zk.fp+zk.tag){ r[K.u] = 0; hrkOf(K, r).forEach(c=>{ c.up = 0; }); back.push(r); } }); return; }
            const x = hrsDec(t) || hrxDec(t), y = x && hrsCur(x); if(y && y.up && !(x.x ? y.at > x.at : hrsBetter(y, x))){ y.up = 0; back.push(y); } });
          hrsDb('r', back);
          HRS_OPEN = null;
          HRS_TXT.delete(O.s);
          const sx = S.studies.find(x=> x.id===O.s);
          if(r.status===404 && sx && sx.count > 0) sx.count--;
          pend = hrsPend().filter(x=> !twice.includes(x));
          const h = await hrsApi('/api/study/'+O.s+'.pgn', { method:'HEAD', auth:false });
          same();
          if(h.status===404) hrsGone(O.s);
        } else if(!r.ok) bad(r, 'add a review');
        else {
          O.toks = toks; O.claim = claim;
          HRS_TXT.delete(O.s);
          if(add.length) HRS_SENT.set(O.seq, (HRS_SENT.get(O.seq) || []).concat(add.map(x=> x.k)));
          hrsMarkUp(add);
          pend = pend.filter(x=> !add.includes(x));
        }
      }
    }
    // the rest in new chapters, up to four a request
    const enc = new Map(pend.map(r=> [hrsEnc(r), r]));
    const chapters = hrsPack([...enc.keys()]).map(c=> ({ c, recs:[].concat(...c).map(t=> enc.get(t)), alone:false }))
      .concat(twice.map(r=> ({ c:[[hrsEnc(r)]], recs:[r], alone:true })));
    while(chapters.length){
      let st = S.studies.filter(x=> x.count < HRS_PARTS).sort((a, b)=> a.part - b.part)[0], initial = false;
      if(!st){
        if(!HRS_LISTED){          // another device may have made it since
          if(await hrsList(user, same)){ await hrsReadAll(user, same); return hrsWriteAll(user, same); }
          continue;
        }
        const part = S.studies.reduce((m, x)=> Math.max(m, x.part), 0) + 1;
        if(part > 50) throw new Error('Lichess didn\u2019t take the reviews');
        const id = await hrsCall(()=> spCreateStudy(HRS_NAME+(part > 1 ? ' ('+part+')' : '')));
        same();
        st = { id, part, count:0 };
        S.studies.push(st);
        S.listAt = 0;                       // the next read lists again: another device may have made one in the same moment
        initial = true;
        hrsSaveState();
      }
      const batch = chapters.slice(0, Math.max(1, Math.min(HRS_BATCH, HRS_PARTS - st.count)));
      const claim = claimTok();
      batch.forEach((b, i)=>{ b.seq = ++S.seq; b.claim = i===batch.length - 1 ? claim : ''; });
      hrsWrote();
      const body = new URLSearchParams({ pgn:batch.map(b=> hrsPgn(S.dev, b.seq, b.c, b.claim)).join('\n\n'), orientation:'white' });
      if(initial) body.set('initial', 'true');          // drops the empty chapter a new study starts with
      const r = await hrsApi('/api/study/'+st.id+'/import-pgn', { method:'POST', keepalive:keep(body), body });
      same();
      if(r.status===404){ hrsGone(st.id); throw new Error('the study is gone'); }
      if(r.status===413 && HRS_BATCH > 1){ HRS_BATCH = 1; continue; }          // too much at once for Lichess: a chapter a request
      if(!r.ok) bad(r, 'add reviews to the study');
      let data = null;
      try{ data = JSON.parse(r.text); }catch(e){ data = null; }
      const got = {};
      ((data && data.chapters) || []).forEach(ch=>{ const m = /rv-([a-z0-9]{6})-(\d{1,6})\b/.exec(String(ch.name || '')); if(m && m[1]===S.dev && /^\w{8}$/.test(String(ch.id || ''))) got[m[2]] = String(ch.id); });
      let added = 0;
      batch.forEach(b=>{
        const c = got[b.seq];
        if(!c) return;
        added++; st.count++;
        if(b.alone) b.recs.forEach(x=>{ x.alone = c; });
        else HRS_SENT.set(b.seq, b.recs.map(x=> x.k));
        hrsMarkUp(b.recs);
        if(!b.alone) HRS_OPEN = { s:st.id, c, seq:b.seq, toks:[].concat(...b.c), claim:b.claim };
      });
      HRS_TXT.delete(st.id);
      hrsSaveState();
      if(!added) throw new Error('Lichess didn\u2019t take the reviews');          // or took them and didn't say (or the study is full by now): read before anything is sent again
      for(let i = 0; i < batch.length; i++){ const b = chapters.shift(); if(!got[b.seq]) chapters.push(b), b.tries = (b.tries || 0) + 1; }
      if(chapters.some(b=> b.tries > 2)) throw new Error('Lichess didn\u2019t take a review');
    }
  }
  // ---- what arrived, on screen (a redraw at most every 3 s) ----
  function hrsArrived(){
    HRS_VER++;
    if(typeof OJ_VER==='number'){ OJ_RS = null; OJ_VER++; }
    hrsDrawSoon();
  }
  function hrsDrawSoon(){
    if(HRS_DRAWT) return;
    HRS_DRAWT = setTimeout(hrsDraw, Math.max(60, 3000 - (Date.now() - HRS_DRAWN)));
  }
  function hrsDraw(){
    HRS_DRAWT = 0;
    const H = currentView==='history';
    if(document.hidden || (H && Date.now() - GHO_QAT < 900)){ HRS_DRAWT = setTimeout(hrsDraw, 1500); return; }
    if(H && ghScrollBusy()){ HRS_DRAWT = setTimeout(hrsDraw, 400); return; }          // a finger on the list, or it still glides: after it
    HRS_DRAWN = Date.now();
    try{ blLines(); }catch(e){}                       // the rows' ?? (2026-11-24)
    if(H && !hrsRowsOnly()){ try{ ghRender(); }catch(e){} }
    hrsRefreshOpen();
  }
  // the Games list is on screen and a review changes nothing else of it: no filter, drill-down or card that reads one
  function hrsRowsOnly(){
    const L = document.getElementById('history-list'), lc = document.getElementById('gh-lc');
    return !!L && !L.hidden && !!GH_DRAWN && !GH_FILTERS.oj && !GH_FILTERS.ga && !(lc && !lc.hidden);
  }
  // the game on the review screen: its review from another device (none here, or that one is better), unless one runs
  function hrsRefreshOpen(){
    const S = HV_STATE;
    if(!S || !hvViewActive() || hrJob) return;
    let R = null;
    try{ R = hrLoad(S); }catch(e){ R = null; }
    const c = S.review, gone = !R && !!c && !c.partial && hrxAt(String(S.game.id || ''), hrSig(S)) >= c.at;       // cleared, here or on another device
    if(!R && !gone) return;
    if(R && c && !c.partial && c.at===R.at && c.d===R.d && c.b.join()===R.b.join()){ if(R.best && !c.best){ c.best = R.best; c.gaps = R.gaps; } if(R.lines && !c.lines) c.lines = R.lines; return; }          // (its best moves, its lines came after it: nothing on the screen reads them)
    if((hvMenu && hvMenu.kind==='com') || HV_TAC_BOX || hvCalcOn()){ setTimeout(hrsRefreshOpen, 3000); return; }       // something being written or counted: after it
    if(hvMenu && hvMenu.el.id==='hv-var-pop') hvMenuClose(hvMenu.el.contains(document.activeElement));          // the move menu: its badges aren't these any more
    S.review = R;
    hrNotice = '';
    hrRenderAll();
    hvRenderMoveList();
    hvRenderEval();
    const held = document.querySelector('.drag-ghost');
    if(!held) hvRenderBoard(); else setTimeout(()=>{ if(HV_STATE===S && !document.querySelector('.drag-ghost')) hvRenderBoard(); }, 1500);
    try{ hpRender(S); }catch(e){}
  }
  // ---- Settings: the line under Game reviews ----
  function hrsSet(status, detail){ HRS_ST = { status, detail:detail || '' }; hrsRender(); hrGoneDraw(); }
  function hrsRender(){
    const box = document.getElementById('hrs-sync'), t = document.getElementById('hrs-sync-text');
    if(!box || !t) return;
    const tok = !!getLichessToken(), st = tok ? HRS_ST.status : 'off', S = HRS_S || {};
    let msg;
    if(st==='off' || st==='csp') msg = 'Reviews are kept on this device. Connect Lichess below to have them on all your devices.';
    else if(st==='scope') msg = 'Reviews are kept on this device. To sync them, make a new Lichess token that also has study:read and study:write, and paste it below.';
    else if(st==='busy') msg = 'Syncing reviews with Lichess\u2026';
    else if(st==='error') msg = 'Couldn\u2019t sync reviews'+(HRS_ST.detail ? ' ('+HRS_ST.detail+')' : '')+'. They\u2019re kept on this device; it\u2019ll try again.';
    else if(S.lastSync && (S.studies || []).length) msg = 'Reviews synced with Lichess '+relTime(S.lastSync)+', in a private study named \u201c'+HRS_NAME+'\u201d.';
    else if(S.lastSync) msg = 'Your reviews sync to your other devices, in a private Lichess study named \u201c'+HRS_NAME+'\u201d.';
    else msg = 'Reviews are kept on this device.';
    let stuck = 0;
    HRS.forEach(r=>{ if(!r.up && r.w >= 3 && hrsMine(r)) stuck++; });
    if(st==='ok' && S.stop && Date.now() - S.stop < 86400e3) msg = 'Lichess didn\u2019t keep the reviews sent to it. They\u2019re kept on this device; it tries again in a day, or press Sync now.';
    else if(stuck && st==='ok') msg += ' '+(stuck===1 ? 'One review' : stuck+' reviews')+' didn\u2019t stay on Lichess; '+(stuck===1 ? 'it\u2019s' : 'they\u2019re')+' kept on this device. Press Sync now to try again.';
    if(t.textContent!==msg) t.textContent = msg;
    box.dataset.state = st==='csp' ? 'off' : st;
    document.getElementById('hrs-sync-now').style.display = st==='off' || st==='busy' || st==='csp' ? 'none' : '';
  }
  function hrsTokenChanged(){
    if(!hrsOn()) return;
    HRS_RETRY = 0; HRS_ERRN = 0; HRS_READ = 0; HRS_OPEN = null;
    HRA.want = []; HRA.got.clear(); HRA_FV++;
    HRS_ME = HRS_S && HRS_S.user && HRS_S.tk===hrsTk() ? HRS_S.user : '';
    hrsSet(getLichessToken() ? 'idle' : 'off');
    if(getLichessToken()) hrsSoon(4000, true);
  }
  // the page's own policy refusing Lichess (a hosted copy)
  document.addEventListener('securitypolicyviolation', (e)=>{
    try{ if(e.originalPolicy && !rlCspAllows(e.originalPolicy, 'lichess.org')) HRS_NOLI = true; }catch(x){}
  });
  (function hrsBoot(){
    const b = document.getElementById('hrs-sync-now');
    if(b) b.addEventListener('click', ()=>{
      HRS_RETRY = 0; HRS_ERRN = 0;
      if(HRS_S){ HRS_S.listAt = 0; HRS_S.stop = 0; }          // the studies listed again (another device may have made one)
      [HRS, HRX].forEach(M=> M.forEach(r=>{ if(!r.up && r.w >= 3) r.w = 0; if(r.bw) r.bw = 0; HRK.forEach(K=>{ if(r[K.w]) r[K.w] = 0; }); }));
      hrsSync(true);
    });
    setTimeout(async ()=>{
      if(!hrsOn()) return;
      const t0 = Date.now(), db = await Promise.race([hrsIdb(), pdbNap(8000).then(()=> null)]);          // (an open that never answers, as Safari's sometimes: without it until it does)
      if(db){
        const [R, P, F, M] = await Promise.all(['r', 'p', 'f', 'm'].map(s=> hrsAll(db, s)));
        R.forEach(r=>{ HRS_IN.add(r); if(hrxOk(r)) hrxTake(r); });               // the clears first
        hrxMirror();
        hrsDb('r', R.filter(r=> hrsOkRec(r) && !hrsTake(r) && hrxGone(r.id, r)).map(r=> r.k), true);
        hraLoaded(P, F);
        hrsLoadState(M.find(x=> x && x.k==='state'));
      } else { hrxMirror(); hraLoaded([], []); hrsLoadState(null); }
      const all = [];
      HRS_LOADED = true;
      hrsAdopt();
      if(HRS.size) hrsArrived();
      if(!db) hrsIdb().then(async (d2)=>{ if(!d2) return; const R = await hrsAll(d2, 'r'); R.forEach(r=>{ HRS_IN.add(r); if(hrxOk(r)) hrxTake(r); }); R.forEach(r=>{ if(hrsOkRec(r)) hrsTake(r); }); hrsArrived(); });
      try{
        HRS_BC = new BroadcastChannel('wavyChessPrepReviews');
        HRS_BC.onmessage = (e)=>{
          if(e.data && e.data.live){ HRA.liveTab = Date.now() + Math.min(90000, Number(e.data.live) || 0); hraTick(); return; }          // a game is on in another tab
          let n = 0;
          ((e.data && e.data.un) || []).forEach(k=>{ if(HRX.delete(k)) n++; });          // another tab's Undo
          ((e.data && e.data.put) || []).forEach(r=>{
            if(hrxOk(r)){
              const c0 = HRX.get(r.id+'.'+r.h);
              const t = c0 && c0.at===r.at ? c0 : r, left = Math.max(Math.min((r.u || 0) - Date.now(), HRX_HOLD), r.fly > Date.now() ? 6000 : 0, 0);
              if(r.fly) r.fly = Math.min(r.fly, Date.now() + 6000);
              if(t===c0){ c0.up = r.up; c0.w = r.w; c0.from = r.from; c0.u = r.u; c0.fly = r.fly; } else if(hrxTake(r)) n++;
              if(!r.up) setTimeout(()=>{ if(HRX.get(t.id+'.'+t.h)===t && !t.up) hrsSoon(0, !!r.fly); }, left + 1200);          // the tab it was cleared in may be gone by then (sent as it went: the study says whether it arrived)
              return;
            }
            if(!hrsOkRec(r)) return;
            const cur = HRS.get(r.k);
            if(cur && cur.at===r.at && cur.d===r.d && cur.e===r.e){ if(r.up && !cur.up && !r.from) HRS_STALE = true; cur.up = r.up; cur.w = r.w; cur.from = r.from; cur.o = r.o || cur.o; cur.miss = r.miss || 0;
              if(r.bm && !cur.bm && hrbPut(cur, hrbFull(r))) n++;
              if(cur.bm && cur.bm===r.bm){ if(!!cur.bu!==!!r.bu) hrbOf(cur).forEach(c=>{ c.up = r.bu ? 1 : 0; }); cur.bu = r.bu || 0; cur.bw = r.bw || 0; cur.bmiss = r.bmiss || 0; }
              HRK.forEach(K=>{          // (the lines, what "Add best moves" added: hrk*)
                if(r[K.f] && !cur[K.f] && K.ok(r[K.f], cur)){ cur[K.f] = r[K.f]; n++; }
                if(cur[K.f] && cur[K.f]===r[K.f]){ if(!!cur[K.u]!==!!r[K.u]) hrkOf(K, cur).forEach(c=>{ c.up = r[K.u] ? 1 : 0; }); cur[K.u] = r[K.u] || 0; cur[K.w] = r[K.w] || 0; cur[K.miss] = r[K.miss] || 0; }
              });
              if((cur.bm && !r.bm) || HRK.some(K=> cur[K.f] && !r[K.f])) hrsDb('r', [cur]);          // an older build's tab has stored its copy, without them
              return; }       // (sent by another tab: hrsOtherTab)
            if(hrsTake(r)) n++;
          });
          if(n) hrsArrived();
        };
      }catch(e){ HRS_BC = null; }
      window.addEventListener('storage', (e)=>{ if(e.key===HR_KEY && hrsOn() && hrsAdopt()){ hrsArrived(); hrsSoon(HRS_AFTER_MS); } });
      hrsRender();
      hrsSoon(Math.max(0, ([...HRX.values()].some(t=> !t.up) ? 3000 : HRS_FIRST_MS) - (Date.now() - t0)), true);          // (a clear not sent yet: soon)
    }, 0);
    document.addEventListener('visibilitychange', ()=>{ if(document.hidden && HRX_OWN.length) hrxGo(false); });
    window.addEventListener('pagehide', ()=>{ if(HRX_OWN.length) hrxGo(true); });
    document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && (currentView==='history' || currentView==='play-history')) hrsShown(); });
    // left right after a review (another app, the screen locked): it goes now, not in 5 s
    document.addEventListener('visibilitychange', ()=>{ if(document.hidden && hrsOn() && HRS_LOADED && getLichessToken() && Date.now() >= HRS_RETRY && hrsPend().length) hrsSync(false); });
    window.addEventListener('online', ()=>{ if(!hrsOn() || !HRS_LOADED || !getLichessToken()) return; HRS_RETRY = 0; HRS_ERRN = 0; if(HRS_FULL || hrsPend().length) hrsSoon(1000); });
  })();

  // ---- running a review on the screen's engine ----
  let hrDepth = 15;        // RL's review depth (the test kit lowers it)
  let hrJob = null;        // { ctrl, S, done, total, t0, prev, depth }
  let hrNotice = '';       // why the last run stopped, when it wasn't the user
  async function hrStart(){
    const S = HV_STATE;
    if(!S || !S.std || hrJob || !S.main.length) return;
    const ctrl = new AbortController();
    const job = { ctrl, S, done:0, total:S.main.length, t0:0, prev: S.review && !S.review.partial ? S.review : null, depth:hrDepth, cancelled:false };
    hrJob = job;
    hrNotice = '';
    hvRenderControls();            // Play it out steps aside while the review runs
    S.review = { ev:[], b:[], acc:{ white:null, black:null }, at:0, d:job.depth, partial:true };
    hveSetOwner('review');         // live lines pause; the eval bar reads the review's scores
    hveGet();                      // a failed engine is tried again here
    const offState = hve.onState((s)=>{ if(s==='failed' || s==='off') ctrl.abort(); });
    hrRenderAll();
    hvRedraw();
    let res = null, err = null;
    try{
      const ok = await hve.reset();   // a fresh hash, like RL's new Engine for a review
      if(ctrl.signal.aborted) throw hrAbortError();
      if(!ok) throw new Error('engine');
      job.t0 = Date.now();
      hrRenderAll();
      const known = hraPartialFor(S, job.depth);       // a review of it under way in the background (hra*): its positions aren't searched again
      job.skip = known ? known.size : 0;
      job.rec = hraRecorder(S, job.depth);
      res = await hrRun(known ? hraReplay(hve, known) : hve, [S.root].concat(S.main), { depth:job.depth, signal:ctrl.signal, onProgress:(i, N, part)=>{
        if(hrJob!==job) return;
        job.done = i;
        job.S.review.ev = part.ev.slice();
        job.S.review.b = part.b.slice();
        hrProgressRedraw(job.S, i);
      } });
    }catch(e){ err = e; }
    offState();
    if(job.rec) job.rec.end();
    if(hrJob!==job) return;          // left the review or opened another game meanwhile
    hrJob = null;
    hvRenderControls();
    if(res && !ctrl.signal.aborted){
      const arc = hrsOn() ? HRS.get(String(S.game.id || '')+'.'+hrSig(S)) : null;          // never dated before the one it replaces (a clock that's behind)
      job.S.review = { ev:res.ev, b:res.b, best:res.best, gaps:res.gaps, lines:res.lines, acc:res.acc, at:Math.max(Date.now(), arc ? arc.at + 1 : 0, job.prev ? (job.prev.at || 0) + 1 : 0), d:job.depth, partial:false };
      try{ hrSave(job.S, job.S.review); }catch(e){}
    } else {
      job.S.review = job.prev && hrxAt(String(S.game.id || ''), hrSig(S)) < job.prev.at ? job.prev : null;           // partial results are never kept (nor one cleared meanwhile)
      if(!job.cancelled) hrNotice = 'engine';
    }
    hveSetOwner('live');             // live lines resume, or the engine quits when its switch is off
    hrRenderAll();
    hvRedraw();
  }
  function hrCancel(){
    const job = hrJob;
    if(!job) return;
    job.cancelled = true;
    job.ctrl.abort();
  }
  // Badges and graph points as they come in; the board only when the
  // shown move just got its badge (a redraw mid-drag would drop the piece).
  function hrProgressRedraw(S, i){
    if(HV_STATE!==S) return;
    hvRenderMoveList();
    hvRenderEval();
    if(S.cur.main && S.cur.ply===i) hvRenderBoard();
    hrRenderAll();
  }
  hvOnGame((S)=>{
    const J = hrJob, same = J && J.S!==S && S.game.id && String(J.S.game.id)===String(S.game.id) && S.main.length===J.total && hrSig(S)===hrSig(J.S);
    S.revIn = true;
    if(hrGone && !hrUndo && hrGone.id+'.'+hrGone.h!==hrAskKey(S)) hrGone = null;
    if(same){ S.review = J.S.review; J.S = S; hrRenderAll(); hxReset(); return; }          // the same game again (another device's comments came in): its review goes on
    if(hrJob && hrJob.S!==S){ const j = hrJob; hrJob = null; j.cancelled = true; j.ctrl.abort(); hveSetOwner('live'); }
    hrNotice = '';
    try{ S.review = hrLoad(S); }catch(e){ S.review = null; }
    hrRenderAll();
    hrsShown(!S.review && S.std && !S.game._practice && HRS_GID.test(String(S.game.id || '')));
    hxReset();
  });
  hvOnLeave(()=>{
    hrAsk = null;
    if(hrJob){ const j = hrJob; hrJob = null; j.cancelled = true; j.ctrl.abort(); }   // the engine quits right after this
    hxLeave();
  });
  hvOnNode(()=>{ hrRenderGraph(); hxUpdate(false); });
  hvOnPane((name)=>{
    if(name==='review') hrRenderAll(); else hrRenderTabDot();
    if(name==='explorer') hxUpdate(true);
  });
  hve.onState(()=>{ if(HV_STATE && !hrJob) hrRenderPane(); });

