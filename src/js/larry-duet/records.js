  /* ================= LARRY-DUET REVIEWS (dz*, 2026-11-25; one set with yours since the rework that night) =================
     The user's Mac (tools/duet) makes a review of a game: Larry writes it, Claude adds its layer and the marks, Stockfish 18 checks
     every move. It puts the finished one into a private Lichess study of its own, "Chess Arcade Larry-Duet reviews" (then " (2)" ...),
     one chapter a game (dz-<id>); "Chess Arcade Larry-Duet" (the desk) holds its check-in (hb-mac) and the requests (rq-<id>). Chess
     Arcade reads them with the user's own sign-in (study:read). Neither study's name starts with "Chess Arcade \u00b7 ", so no build's
     notes or Saved Puzzles sync ever reads them.
     ONE SET (the user, 2026-11-25: "It's all one system... There shouldn't be any double"): a packet that passes every check at the
     door (dzDoorGen) is written into the game's own records by the notes sync (dzApplyDue, inside gnSync, after a whole read): its marks
     into the analysis record (an-), its review below whatever the Larry-Duet Review tab holds (lr-), add-only: nothing of the user's is
     taken off, moved or changed (dzAddText; a comment of theirs gets Duet's words after it). Every list counts the one record, each mark
     once. What Duet wrote is said in the record itself (d: its entries' hashes, dzLiveOf), so an entry the user changes is theirs for
     good, and Undo takes off exactly what is still as Duet wrote it (dzUndoText). The decisions no copy may lose (applied, undone, the
     review's added part, the bar closed) are in du-<id>, joined key by key. Duet's words added into a game the user had annotated show
     in silver (dzSilverTags). Never while a game is on; nothing in Repertoire Lab's frame (dzOn). */
  var DZ_ASK = true;              // Ask Larry-Duet (phase 3, 2026-11-29: the Mac's watcher answers it)
  var DZ_DESK = 'Chess Arcade Larry-Duet', DZ_REV = 'Chess Arcade Larry-Duet reviews', DZ_DBN = 'wavyChessPrepDuet';
  var DZ_DOOR = 3, DZ_ID = /^(?:\w{8}|cc-d?\d{1,15})$/, DZ_SID = /^\w{8}$/, DZ_U = /^[a-h][1-8][a-h][1-8][qrbn]?$/;          // (door 2, 2026-11-30: up to 60 letters, was 20; a verdict of door 1 is checked again, so what an older build refused for its letters is added. Door 3, 2026-12-01: Larry-Duet's tactics, pk 'tactics' under marker v 4; door 2's verdicts are checked again)
  var DZ_TTL = 600e3, DZ_OPEN = 120e3, DZ_FAIL = 120e3, DZ_LIST = 6*3600e3, DZ_GAP = 1500, DZ_HOUR = 40, DZ_ONE = 8, DZ_PARTS = 10, DZ_LATE = 3600e3;
  var DZ_MAX = 19800, DZ_PART = 3400, DZ_RAW = 40000, DZ_SLOTS = 9000;
  var DZ_ROOM = 2000;             // what an add of Larry-Duet's leaves free of a game's 10,000 characters of analysis, for yours (2026-11-26)
  var DZ_LR_SEP = '\n\n---\n\n';  // between a review the tab held and Larry-Duet's, added below it (the app's divider line)
  var DZ = { n:0, p:new Map(), th:new Map(), rv:new Map(), res:new Map(), lv:new Map(), dum:new Map(), newer:new Map(), dq:new Set(), hb:null, rq:new Map(), hold:new Map(), slow:false, user:'', m:null, loaded:false, boot:Date.now(), status:'', err:'',
    lookAt:0, failAt:0, req:false, busy:false, again:false, run:'', last:0, reads:[], timer:0, csp:false, ver:0, nodb:false, db:null, bc:null, li:{ a:null, n:-1, m:new Map() }, door:null, doorT:0, off:'', drawT:0, badc:new Map(), said:'', syncAt:0, againT:0, pzAt:0, pzErr:0, pzGo:0, pzLater:null, pzT:0, pzLine:'', sayT:0, asking:'' };
  var gnHold = 0, gnHeld = false, gnQuiet = false;          // gnBatch: the notes written once, after a batch of records (or not at all)
  function dzOn(){ return typeof DZ==='object' && !!DZ && !document.documentElement.classList.contains('rl-embed'); }
  function dzReq(){ return typeof DZ==='object' && !!DZ && !!DZ.req; }
  function dzTk(){ const t = getLichessToken(); return t ? gnFnv(t) : ''; }

  // ---- a record's parts, with no page in it ----
  // By name: 'c|49' a comment on ply 49 (a side line's move: its ref's moves joined with dots), 'm|49|Gg8g7' an arrow or square,
  // 'b|82' a badge, 'C|82|L' a CLAMP letter with its squares, either owner's, 't|87' a tactic, 'l|87.d4d3' a side line's end,
  // 'h|87.d4d3' a highlight; 'n|', 'g|', 'z|' are only ever the user's.
  function dzRk(r){ return Array.isArray(r) ? r.join('.') : String(r); }
  function dzPre(a, b){ return Array.isArray(a) && Array.isArray(b) && a.length <= b.length && a.every((v, i)=> b[i]===v); }      // line a starts line b
  function dzArr(A, f){ return A && Array.isArray(A[f]) ? A[f].filter(Array.isArray) : []; }
  function dzToks(s){ return String(s==null ? '' : s).split(' ').filter(Boolean); }
  function dzE(v){ return gnFnv(JSON.stringify(v)); }
  // a record's text as an object: null for none, undefined for one that can't be read (or that names __proto__: never written over)
  function dzObj(t){
    if(!t) return null;
    let A;
    try{ A = JSON.parse(t); }catch(e){ return undefined; }
    return A && typeof A==='object' && !Array.isArray(A) && !/"__proto__"\s*:/.test(t) ? A : undefined;
  }
  function dzSlots(A){
    const out = new Map();
    dzArr(A, 'l').forEach(x=> out.set('l|'+dzRk(x), x));
    dzArr(A, 'c').forEach(x=> out.set('c|'+dzRk(x[0]), x));
    dzArr(A, 'm').forEach(x=>{ dzToks(x[1]).concat(dzToks(x[2])).forEach(t=> out.set('m|'+dzRk(x[0])+'|'+t, t)); });
    dzArr(A, 'b').forEach(x=> out.set('b|'+dzRk(x[0]), x));
    dzArr(A, 'k').forEach(x=> out.set('C|'+x[0]+'|'+x[1], { k:x, q:[] }));
    dzArr(A, 'q').forEach(x=>{ const e = out.get('C|'+x[0]+'|'+x[1]); if(e && e.q) e.q.push(x); });
    dzArr(A, 'o').forEach(x=>{ if(!out.has('C|'+x[0]+'|'+x[1])) out.set('C|'+x[0]+'|'+x[1], { o:x }); });
    dzArr(A, 't').forEach(x=> out.set('t|'+(x[1]==='none' && x[0]===0 ? 'none' : dzRk(x[0])), x));
    dzArr(A, 'h').forEach(x=> out.set('h|'+dzRk(x[0]), x));
    (A && Array.isArray(A.n) ? A.n : []).forEach(x=> out.set('n|'+x, x));
    dzArr(A, 'g').forEach(x=> out.set('g|'+x[1]+'|'+dzRk(x[0]), x));
    dzArr(A, 'z').forEach(x=> out.set('z|'+x[0], x));
    return out;
  }
  function dzTally(keys){ let n = 0; keys.forEach(k=>{ if('cmbCtl'.indexOf(k.charAt(0)) >= 0 && k.charAt(1)==='|') n++; }); return n; }

  // ---- d: what Larry-Duet wrote into a record. { v:1, x: the packet, op: 'a' added | 'r' a newer one in an older's place | 'u' undone,
  // h0: fnv of the text it wrote onto, h1: fnv of what it wrote (without d), s: 1 its comments show in silver, px: the packet it replaced,
  // f: fields it made, lo: comments of its left out (too long beside yours), rl: 1 its review didn't fit in the tab, e: [[key, hash, n?]]
  // its entries as written (n: the length of its part of a comment it joined to yours, with the line break) }. Last in the record.
  // Nothing about time or the device in it: two devices adding the same packet to the same text write the same bytes.
  function dzD(A){ const d = A && A.d; return d && typeof d==='object' && !Array.isArray(d) && d.v===1 && Number.isFinite(d.x) && d.x > 0 && Array.isArray(d.e) ? d : null; }
  // its entries still exactly as it wrote them (the only ones that are its own): key -> [key, hash, n?]
  function dzLiveOf(A){
    const d = dzD(A), out = new Map();
    const b = d && d.op==='u' ? dzBOf(d) : null, E = b && b.op!=='u' ? b.e : d ? d.e : null;          // (one of two sets of letters undone: the other's, below it in d.b, 2026-11-27)
    const c = dzTcOf(d);
    if((!E || !E.length) && !(c && c.op==='a' && c.e.length)) return out;
    const S = dzSlots(A);
    if(E) E.forEach(r=>{ if(Array.isArray(r) && typeof r[0]==='string' && S.has(r[0]) && dzE(S.get(r[0]))===r[1] && !out.has(r[0])) out.set(r[0], r); });
    if(c) dzTcLive(A, S).forEach((r, k)=>{ if(!out.has(k)) out.set(k, r); });          // (its tactics, on while every set of letters is off too: 2026-12-01)
    return out;
  }
  // ---- Larry-Duet's tactics (2026-12-01, the nightly tactics pass; ~/tactics-work/DESIGN.md 4): a side-car set beside whatever letters d
  // holds, d.tc { v:1, x: its packet, op: 'a' on | 'u' undone, h0, h1, e: [[key, hash]] its 't|' entries as written }. The same entries
  // are in the e every build reads (d.e; d.b.e under an Undo of one of two sets of letters), so an older build counts them once and keeps
  // tc (it copies d); the letters' sets leave them out and carry tc through every rebuild of d; their own Undo (Undo tactics). A game with
  // no letters of Larry-Duet's gets a tactics-only d (d.x is tc.x, th 1): never a letters delivery, a later one lands over it
  function dzTcOf(d){ const c = d && d.tc; return c && typeof c==='object' && !Array.isArray(c) && c.v===1 && Number.isFinite(c.x) && c.x > 0 && (c.op==='a' || c.op==='u') && Array.isArray(c.e) ? c : null; }
  function dzTcOnly(d){ const c = dzTcOf(d); return !!c && d.x===c.x; }
  function dzTcP(P){ return !!P && P.pk==='tactics'; }
  // its entries still exactly as written: key -> entry (S: the record's slots, when read already)
  function dzTcLive(A, S){
    const c = dzTcOf(dzD(A)), out = new Map();
    if(!c || c.op!=='a' || !c.e.length) return out;
    S = S || dzSlots(A);
    c.e.forEach(r=>{ if(Array.isArray(r) && typeof r[0]==='string' && r[0].indexOf('t|')===0 && S.has(r[0]) && dzE(S.get(r[0]))===r[1] && !out.has(r[0])) out.set(r[0], r); });
    return out;
  }
  // live entries without the tactics' (the letters' own)
  function dzNoTc(L, A){
    const c = dzTcOf(dzD(A));
    if(!c || !c.e.length) return L;
    const K = new Set(c.e.filter(Array.isArray).map(r=> r[0])), o = new Map();
    L.forEach((r, k)=>{ if(!K.has(k)) o.set(k, r); });
    return o;
  }
  // a game's record as Larry-Duet's part of it (memoized by its text; null: nothing of Larry-Duet's said in it)
  function dzLive(gid){
    const t = gnNoteText('an-'+gid);
    if(!t || t.indexOf('"d":{') < 0 || typeof DZ!=='object' || !DZ) return null;
    const was = DZ.lv.get(gid);
    if(was && was.t===t) return was.v;
    const A = dzObj(t), d = A ? dzD(A) : null;
    let v = null;
    if(d){
      const live = dzLiveOf(A), S = dzSlots(A), ks = new Set();          // ks: the kinds it has, as the lists count them (k yours, o theirs, t)
      live.forEach((r, k)=>{ if(k.charAt(0)==='t') ks.add('t'); else if(k.charAt(0)==='C') ks.add(S.get(k).o ? 'o' : 'k'); });
      const us = new Set();          // us: the kinds the user has in it too, the same way (2026-11-26: "you marked" only when some are)
      S.forEach((x, k)=>{ if(live.has(k)) return; if(k.charAt(0)==='t') us.add('t'); else if(k.charAt(0)==='C') us.add(x.o ? 'o' : 'k'); });
      const sets = dzBOf(d) ? dzSetsOf(A) : null;          // (two sets of letters stacked, each its own Undo: 2026-11-27)
      const tc = d.tc ? dzTcLive(A, S).size : 0;          // (its tactics still on: their own Undo, 2026-12-01)
      v = { d, live, ks, us, n:dzTally([...live.keys()]), tc, u:dzHasUser(A, live), sets, op:sets || tc ? (live.size ? 'a' : 'u') : d.op };          // u: a mark of the user's in it too; op: on or off, as the lists read it
    }
    if(DZ.lv.size > 50000) DZ.lv.clear();          // (one a game: 600 cleared it all at every draw past 600 games, 2026-11-26)
    DZ.lv.set(gid, { t, v });
    return v;
  }
  // any mark of the user's in a record (live: Larry-Duet's own, left out of it). A comment Larry-Duet joined to the user's (its entry's
  // n: the length of its part, with the line break) is the user's too: their words before it (the row's words and silver, 2026-11-30)
  function dzHasUser(A, live){
    if(!A) return false;
    for(const [k, v] of dzSlots(A)){
      if(live && live.has(k)){
        const r = live.get(k), n = k.charAt(0)==='c' && Array.isArray(r) ? r[2] : 0;
        if(n > 0 && typeof v[1]==='string' && v[1].length > n && v[1].slice(0, v[1].length - n).trim()) return true;
        continue;
      }
      if(k.charAt(0)==='c' && !(typeof v[1]==='string' && v[1].trim())) continue;
      return true;
    }
    return false;
  }
  // d.s, the exact rule (2026-12-01; the Mac builder's parity check reads it the same way): a write of letters (dzPlan, dzStackSeal,
  // dzReplay, dzReplayStk; any op, stacked or not) gives d.s = dzS(A0), A0 the record it lands on as read (d and all): 1 when a mark of
  // the user's is in it, every live entry of Larry-Duet's left out (dzLiveOf(A0): its letters in either set AND its tactics, d.tc's),
  // a comment counted only with words in it, one Larry-Duet joined to the user's counted by the user's words before its part (dzHasUser).
  // The u dzLive reads on that record. No record, or one with no d: every mark in it is the user's. Tactics alone (dzTcSeal): a
  // tactics-only d by the same rule; tc added beside a d keeps that d's s, as an Undo does. (Until today a stacked write left d.tc's
  // entries in and read them as the user's: s 1 on a game the user never marked.) Older builds only copy s, never read it
  function dzS(A0){ return A0 && dzHasUser(A0, dzLiveOf(A0)) ? 1 : 0; }
  // a save on this build: d's entries that are no longer as Larry-Duet wrote them go from it, for good (they are the user's now)
  function dzPrune(t){
    if(!t || t.indexOf('"d":{') < 0) return t;
    const A = dzObj(t), d = A ? dzD(A) : null;
    if(!d) return t;
    const live = dzLiveOf(A), e = d.e.filter(r=> live.get(r[0])===r), d2 = dzBKept(e.length===d.e.length ? d : Object.assign({}, d, { e }), A);
    if(d2===d) return t;
    A.d = d2;
    return JSON.stringify(A);
  }
  // Clear analysis takes badges off (Larry-Duet's among them: one set). What d said of Larry-Duet's, kept for its Undo, which gives them
  // back as Larry-Duet's (hvAnnText, dzDeBack); one changed since is the user's, by its hash (2026-11-26)
  function dzClearRows(S, nodes){
    if(!dzOn() || !S || !nodes.length || (S.annText || '').indexOf('"d":{') < 0) return null;
    const A = dzObj(S.annText), d = A ? dzD(A) : null;
    if(!d || d.op==='u') return null;
    const keys = new Set(nodes.map(n=> 'b|'+dzRk(hvAnnRef(n)))), e = [...dzLiveOf(A).values()].filter(r=> keys.has(r[0]));
    return e.length ? { x:d.x, e } : null;
  }
  function dzDeBack(P, X){
    const d = X && P ? dzD(P) : null;
    if(!d || d.x!==X.x || d.op==='u') return P;          // (never onto an Undo: finding C)
    return { d:Object.assign({}, d, { e:d.e.concat(X.e.filter(r=> !d.e.some(q=> q[0]===r[0]))) }) };
  }
  // Clear analysis's Undo: Larry-Duet's badges among the cleared ones stay off when Larry-Duet is off the game since (its Undo pressed
  // inside the clear's 10 seconds, or another packet in its place): they never come back as yours (finding C). A Set of their keys, or null
  function dzClearSkip(gid, X){
    if(!X || !Array.isArray(X.e) || !X.e.length) return null;
    const A = dzObj(gnNoteText('an-'+gid)), d = A ? dzD(A) : null;
    return d && d.x===X.x && d.op!=='u' ? null : new Set(X.e.map(r=> r[0]));
  }
  // hvAnnText: a record's d on what the board writes now (A, without d): kept, its entries no longer as Larry-Duet wrote them off it
  function dzDKept(P, A){
    const d = P.d;
    if(!dzD(P)) return d;          // (a d this build can't read: as it came)
    const B = Object.assign({}, A, { d }), live = dzLiveOf(B);
    return dzBKept(Object.assign({}, d, { e:d.e.filter(r=> live.get(r[0])===r) }), B);
  }
  // side lines as they mean something: lines that part at one move keep their order (the first is shown first: "Promote this line"),
  // the rest by the move they start at (the record lists them in any order; the review's tree writes its own) (2026-11-26)
  function dzLineOrder(L){
    const root = new Map(), out = [];
    L.forEach(y=>{
      if(!Array.isArray(y) || !y.length){ out.push(JSON.stringify(y)); return; }
      const k0 = JSON.stringify(y[0]);
      if(!root.has(k0)) root.set(k0, new Map());
      let m = root.get(k0);
      y.slice(1).forEach(v=>{ const k = JSON.stringify(v); if(!m.has(k)) m.set(k, new Map()); m = m.get(k); });
      m.set('', null);
    });
    const walk = (m, p)=> m.forEach((c, k)=>{ if(k==='') out.push(p); else walk(c, p+','+k); });
    [...root.keys()].sort().forEach(k=> walk(root.get(k), k));
    return out;
  }
  // two texts of a record the same but for the order of entries that means nothing (the review's tree writes them in its own order)
  function dzCanon(t){
    const A = dzObj(t);
    if(!A) return A===null ? '' : null;
    const o = {};
    Object.keys(A).sort().forEach(k=>{
      const v = A[k];
      if(k==='d' && dzD(A)) o.d = JSON.stringify(Object.assign({}, v, { e:v.e.map(r=> JSON.stringify(r)).sort() }));
      else if(k==='l' && Array.isArray(v)) o.l = dzLineOrder(v);
      else if(k==='m' && Array.isArray(v)) o.m = v.map(x=> Array.isArray(x) ? JSON.stringify([x[0], dzToks(x[1]).sort().join(' '), dzToks(x[2]).sort().join(' ')]) : JSON.stringify(x)).sort();
      else o[k] = Array.isArray(v) ? v.map(x=> JSON.stringify(x)).sort() : JSON.stringify(v);
    });
    return JSON.stringify(o);
  }
  function dzSame(a, b){ if(a===b) return true; const x = dzCanon(a); return x!=null && x===dzCanon(b); }

  // ---- adding: U (the record as it is, without d; null: none) and D (a packet's marks, or the live entries of another copy) ----
  // { A: the record, keys: [[key, n?]] what was added, f: fields made, lo: comments left out }. Nothing of U is taken off, moved or
  // changed, but a comment of the user's that gets Duet's words after it (on a new line, as "Add them to these" joins two). On the same
  // place the user's stays: a badge (or No badge), an arrow or square on the same squares (any color), a CLAMP letter on that move,
  // either owner's, a tactic sharing a move (or No tactics), a highlight; a side line the same as one there, inside one, or one of
  // theirs would go on in (with its comments and highlight); a comment on a golden rule, already holding Duet's words, or too long.
  function dzAddText(U, D){
    const R = U ? JSON.parse(JSON.stringify(U)) : { v:1, l:[], c:[], m:[] }, keys = [], f = [];
    let lo = 0;
    const own = (k)=> Array.isArray(R[k]) ? R[k] : null;
    const field = (k)=>{ if(Array.isArray(R[k])) return R[k]; if(k in R) return null; R[k] = []; if(!U || !(k in U)) f.push(k); return R[k]; };
    const ins = (k, x, cmp)=>{ const a = field(k); if(!a) return false; let i = a.length; while(i > 0 && Array.isArray(a[i-1]) && cmp(a[i-1], x) > 0) i--; a.splice(i, 0, x); return true; };
    const twice = (k)=>{ const n = new Map(); dzArr(U, k).forEach(x=>{ const r = dzRk(x[0]); n.set(r, (n.get(r) || 0) + 1); }); return n; };
    // side lines
    const L = dzArr(D, 'l').length ? field('l') : own('l');
    if(L) dzArr(D, 'l').forEach(x=>{
      if(L.some(y=> Array.isArray(y) && (dzPre(x, y) || dzPre(y, x)))) return;
      L.push(x.slice()); keys.push(['l|'+dzRk(x)]);
    });
    const on = (r)=> !Array.isArray(r) || dzArr(R, 'l').some(y=> dzPre(r, y));
    // comments
    const C = dzArr(D, 'c').length ? field('c') : null, gold = new Set(gnGoldList(R).filter(x=> x[1]==='c').map(x=> dzRk(x[0]))), cn = twice('c');
    if(C) dzArr(D, 'c').forEach(x=>{
      const k = dzRk(x[0]);
      if(!on(x[0]) || (cn.get(k) || 0) > 1 || typeof x[1]!=='string' || !x[1].trim()) return;
      const i = C.findIndex(y=> Array.isArray(y) && dzRk(y[0])===k);
      if(i < 0){ C.push([x[0], x[1]]); keys.push(['c|'+k]); return; }
      const u = C[i];
      if(typeof u[1]!=='string' || !u[1].trim() || gold.has(k) || u[1].indexOf(x[1]) >= 0) return;
      const t = u[1]+'\n'+x[1];
      if(t.length > HV_COM_MAX){ lo++; return; }
      C[i] = [u[0], t].concat(u.slice(2));
      keys.push(['c|'+k, x[1].length + 1]);
    });
    // arrows and squares, a token at a time, at the end of the move's row (a row of its own at the end when the move has none)
    const M = dzArr(D, 'm').length ? field('m') : null, mn = twice('m');
    if(M) dzArr(D, 'm').forEach(x=>{
      const k = dzRk(x[0]);
      if((mn.get(k) || 0) > 1) return;
      let row = M.find(y=> Array.isArray(y) && dzRk(y[0])===k) || null;
      const sq = ()=> row ? dzToks(row[1]).concat(dzToks(row[2])).map(t=> t.slice(1)) : [];
      [1, 2].forEach(i=> dzToks(x[i]).forEach(t=>{
        if(sq().indexOf(t.slice(1)) >= 0) return;
        if(!row){ row = [x[0], '', '']; M.push(row); }
        if(typeof row[1]!=='string') row[1] = row[1]==null ? '' : String(row[1]);
        if(typeof row[2]!=='string') row[2] = row[2]==null ? '' : String(row[2]);
        row[i] = dzToks(row[i]).concat([t]).join(' ');
        keys.push(['m|'+k+'|'+t]);
      }));
    });
    // badges
    const bn = twice('b'), nb = new Set(Array.isArray(R.n) ? R.n.map(String) : []);
    dzArr(D, 'b').forEach(x=>{
      const k = dzRk(x[0]);
      if(bn.has(k) || nb.has(k) || dzArr(R, 'b').some(y=> dzRk(y[0])===k)) return;
      const B = field('b');
      if(B){ B.push(x.slice()); keys.push(['b|'+k]); }
    });
    // CLAMP letters (yours and theirs: one owner a move and letter), their squares, in the order every build writes them
    const has = new Set(dzArr(R, 'k').concat(dzArr(R, 'o'), dzArr(R, 'q')).map(y=> y[0]+'|'+y[1]));
    const oOut = new Map();
    dzArr(R, 'o').forEach(y=>{ if(!oOut.has(y[0])) oOut.set(y[0], y[3] || ''); });
    // a move the record already says you punished or missed gets no letter of theirs, whatever it says (the user, 2026-11-26:
    // "skip any move where I already set punished or missed"); read before anything of D's goes in, so D's own rows never block each other
    const oSaid = new Set(dzArr(R, 'o').filter(y=> y[3]==='p' || y[3]==='m').map(y=> y[0]));
    const cmpK = (a, b)=> a[0] - b[0] || 'CLAMP'.indexOf(a[1]) - 'CLAMP'.indexOf(b[1]);
    dzArr(D, 'k').forEach(x=>{
      if(has.has(x[0]+'|'+x[1]) || !ins('k', x.slice(), cmpK)) return;
      dzArr(D, 'q').forEach(q=>{ if(q[0]===x[0] && q[1]===x[1]) ins('q', q.slice(), gnClampSqCmp); });
      keys.push(['C|'+x[0]+'|'+x[1]]);
    });
    dzArr(D, 'o').forEach(x=>{          // (punished or missed is said once a move: a move with theirs said otherwise is left as it is)
      if(has.has(x[0]+'|'+x[1]) || oSaid.has(x[0]) || (oOut.has(x[0]) && oOut.get(x[0])!==(x[3] || '')) || !ins('o', x.slice(), cmpK)) return;
      if(!oOut.has(x[0])) oOut.set(x[0], x[3] || '');
      keys.push(['C|'+x[0]+'|'+x[1]]);
    });
    // tactics
    const t0 = (r)=> Array.isArray(r[0]) ? r[0][0] : r[0], tl = dzArr(R, 't'), tp = new Set(tl.flatMap(y=> Array.isArray(y[0]) ? y[0] : [y[0]]));
    if(!tl.some(y=> y[0]===0 && y[1]==='none')) dzArr(D, 't').forEach(x=>{
      const ps = Array.isArray(x[0]) ? x[0] : [x[0]];
      if(ps.some(p=> tp.has(p)) || !ins('t', x.map(y=> Array.isArray(y) ? y.slice() : y), (a, b)=> t0(a) - t0(b))) return;
      ps.forEach(p=> tp.add(p));
      keys.push(['t|'+dzRk(x[0])]);
    });
    // highlights, on a side line that is there
    const hn = twice('h');
    dzArr(D, 'h').forEach(x=>{
      const k = dzRk(x[0]);
      if(!on(x[0]) || hn.has(k) || dzArr(R, 'h').some(y=> dzRk(y[0])===k)) return;
      const H = field('h');
      if(H){ H.push(x.slice()); keys.push(['h|'+k]); }
    });
    // the user's fields in their order, a field made after them in the order this build writes them; d (dzSeal) last
    const out = {};
    (U ? Object.keys(U) : ['v', 'l', 'c', 'm']).forEach(k=>{ if(k!=='d' && k in R) out[k] = R[k]; });
    GN_AN_KNOWN.forEach(k=>{ if(k!=='d' && !(k in out) && k in R) out[k] = R[k]; });
    return { A:out, keys, f, lo };
  }
  // the text, with d
  function dzSeal(res, x, op, h0, s, more){
    const S = dzSlots(res.A), e = [];
    res.keys.forEach(r=>{ const v = S.get(r[0]); if(v!==undefined) e.push(r.length > 1 ? [r[0], dzE(v), r[1]] : [r[0], dzE(v)]); });
    const d = Object.assign({ v:1, x, op, h0, h1:gnFnv(JSON.stringify(res.A)), s:s ? 1 : 0 }, more || {});
    if(res.f.length) d.f = res.f.join('');
    if(res.lo) d.lo = res.lo;
    d.e = e;
    return JSON.stringify(Object.assign({}, res.A, { d }));
  }
  // R keeps every entry of U, in U's order (a comment of U as its start, a row of arrows with U's first): the runtime proof that a write
  // added and nothing else (dzAddText, dzAuto). False: nothing is written.
  function dzAddOnly(U, R){
    if(!U) return !!R;
    if(!R) return false;
    for(const k of Object.keys(U)){
      if(k==='d') continue;
      if(!(k in R)) return false;
      const u = U[k], r = R[k];
      if(!Array.isArray(u)){ if(JSON.stringify(u)!==JSON.stringify(r)) return false; continue; }
      if(!Array.isArray(r)) return false;
      let j = 0;
      for(const x of u){
        const X = JSON.stringify(x);
        const fits = (y)=>{
          if(JSON.stringify(y)===X) return true;
          if(!Array.isArray(x) || !Array.isArray(y) || JSON.stringify(x[0])!==JSON.stringify(y[0])) return false;
          if(k==='c') return typeof x[1]==='string' && typeof y[1]==='string' && y[1].indexOf(x[1]+'\n')===0 && JSON.stringify(x.slice(2))===JSON.stringify(y.slice(2));
          if(k==='m') return [1, 2].every(i=>{ const a = dzToks(x[i]), b = dzToks(y[i]); return a.every((t, n)=> b[n]===t); }) && x.length <= 3;
          return false;
        };
        while(j < r.length && !fits(r[j])) j++;
        if(j >= r.length) return false;
        j++;
      }
    }
    return true;
  }
  // a record without Larry-Duet's live entries (Undo, a newer version, dzAuto): what an entry of the user's stands on stays, and is
  // theirs from then on (a side line holding a comment, badge, highlight, golden rule or arrows of theirs; a comment with their golden
  // rule); a comment joined to theirs goes back to theirs; a row of arrows left empty goes; a field stays, empty or not
  function dzStrip(A, live){
    const R = JSON.parse(JSON.stringify(A)), L = new Map(live);
    delete R.d;
    gnGoldList(R).forEach(g=>{ if(g[1]==='c') L.delete('c|'+dzRk(g[0])); });
    const refs = [];
    ['c', 'b', 'h'].forEach(k=> dzArr(R, k).forEach(x=>{ if(!L.has(k+'|'+dzRk(x[0])) && Array.isArray(x[0])) refs.push(x[0]); }));
    dzArr(R, 'm').forEach(x=>{ if(Array.isArray(x[0]) && dzToks(x[1]).concat(dzToks(x[2])).some(t=> !L.has('m|'+dzRk(x[0])+'|'+t))) refs.push(x[0]); });
    dzArr(R, 'g').forEach(x=>{ if(Array.isArray(x[0])) refs.push(x[0]); });
    const lines = dzArr(R, 'l'), theirs = lines.filter(y=> !L.has('l|'+dzRk(y)));
    lines.forEach(y=>{ const k = 'l|'+dzRk(y); if(L.has(k) && refs.some(r=> dzPre(r, y) && !theirs.some(z=> dzPre(r, z)))) L.delete(k); });
    const off = (k)=> L.has(k);
    if(Array.isArray(R.l)) R.l = R.l.filter(y=> !(Array.isArray(y) && off('l|'+dzRk(y))));
    if(Array.isArray(R.c)) R.c = R.c.map(x=>{
      if(!Array.isArray(x)) return x;
      const r = L.get('c|'+dzRk(x[0]));
      if(!r) return x;
      return r[2] && typeof x[1]==='string' && x[1].length > r[2] ? [x[0], x[1].slice(0, x[1].length - r[2])].concat(x.slice(2)) : null;
    }).filter(x=> x!==null);
    if(Array.isArray(R.m)) R.m = R.m.map(x=>{
      if(!Array.isArray(x)) return x;
      const k = dzRk(x[0]), keep = (s)=> dzToks(s).filter(t=> !off('m|'+k+'|'+t)).join(' ');
      if(!dzToks(x[1]).concat(dzToks(x[2])).some(t=> off('m|'+k+'|'+t))) return x;
      const a = keep(x[1]), q = keep(x[2]);
      return a || q ? [x[0], a, q].concat(x.slice(3)) : null;
    }).filter(x=> x!==null);
    ['b', 'h'].forEach(k=>{ if(Array.isArray(R[k])) R[k] = R[k].filter(x=> !(Array.isArray(x) && off(k+'|'+dzRk(x[0])))); });
    const cOff = (x)=> Array.isArray(x) && off('C|'+x[0]+'|'+x[1]);
    ['k', 'q', 'o'].forEach(k=>{ if(Array.isArray(R[k])) R[k] = R[k].filter(x=> !cOff(x)); });
    if(Array.isArray(R.t)) R.t = R.t.filter(x=> !(Array.isArray(x) && off('t|'+(x[1]==='none' && x[0]===0 ? 'none' : dzRk(x[0])))));
    // (a field Larry-Duet made stays, empty: every build writes a field a record once had, and an older copy's restore, gnAnKeepB on
    // every build, never brings back what was taken off: 2026-11-26)
    return R;
  }
  // Undo on a record's text: Larry-Duet's live entries off (null: none there). d stays, as op u, with nothing of its own in it
  // (so no copy brings the marks back as new, dzAuto), even when nothing else is left in the record
  function dzUndoText(t, more, k){
    const A = dzObj(t), d = A ? dzD(A) : null;
    // its tactics (2026-12-01): k 'tactics' takes them alone off; Undo of letters (k yours or theirs) leaves them on; none named (room, or
    // a game with no tactics of its own) takes everything of Larry-Duet's off, them too
    const C = d ? dzTcCarry(A) : null;
    if(k==='tactics') return C && C.live.size ? dzTcUndo(A, t, d, C.live, more) : null;
    if(d && dzBOf(d)){          // two sets of letters: k's off (yours or theirs); none named, every one still on (room, or the last one)
      const sets = dzSetsOf(A), on = sets.filter(s=> s.op!=='u' && s.live.size), T = k ? on.filter(s=> s.k===k) : on;
      return T.length || (!k && C && C.live.size) ? dzUndoStk(A, t, sets, T, more, !k) : null;
    }
    if(!d) return null;
    if(d.op==='u') return !k && C && C.live.size ? dzTcUndo(A, t, d, C.live, more) : null;          // (letters off already: their tactics)
    const live = k && C ? dzNoTc(dzLiveOf(A), A) : dzLiveOf(A);
    if(!live.size) return null;
    const R = dzStrip(A, live, d.f), tc = C ? (k ? C.tc : Object.assign({}, C.tc, { op:'u', e:[] })) : null;
    return JSON.stringify(Object.assign(R, { d:Object.assign({ v:1, x:d.x, op:'u', h0:gnFnv(t), h1:gnFnv(JSON.stringify(R)), s:d.s ? 1 : 0 }, d.th===1 ? dzThMore(d) : null, more || {}, tc ? { tc } : null, { e:[] }) }));
  }
  // Undo of its tactics (TL: their live entries): they go, and their keys from the e every build reads; the letters as they are. A
  // tactics-only d is off (op u, e []); tc op u, e []. A t its add made stays, "t":[], as the letters' Undo leaves theirs (dzStrip):
  // to gnAnKeepB on every build a copy without t is an older build's, and a device still holding them would bring them back as yours
  function dzTcUndo(A, t, d, TL, more){
    const R = dzStrip(A, TL), h0 = gnFnv(t), h1 = gnFnv(JSON.stringify(R)), K = new Set(TL.keys()), drop = (E)=> E.filter(r=> !(Array.isArray(r) && K.has(r[0])));
    const c = dzTcOf(d), b = dzBOf(d), o = Object.assign({}, d, { h0, h1 }, dzTcOnly(d) ? { op:'u' } : null, more || {});
    if(b) o.b = Object.assign({}, b, { e:drop(b.e) });
    delete o.tc; delete o.e;
    o.tc = Object.assign({}, c, { op:'u', h0, h1, e:[] });
    o.e = dzTcOnly(d) ? [] : drop(d.e);
    return JSON.stringify(Object.assign(R, { d:o }));
  }
  // the add of a tactics packet's rows (res: dzAddText's, on base: the record without d) onto a record whose d is d0 (null: none): a
  // tactics-only d, or tc beside d0's letters (its entries also in the e every build reads). h0: the text it wrote onto
  function dzTcSeal(res, d0, x, h0, base){
    const S = dzSlots(res.A), e = [];
    res.keys.forEach(r=>{ const v = S.get(r[0]); if(v!==undefined) e.push([r[0], dzE(v)]); });
    const h1 = gnFnv(JSON.stringify(res.A)), tc = { v:1, x, op:'a', h0, h1, e }, cp = ()=> e.map(r=> r.slice());
    let d;
    if(!d0){
      d = { v:1, x, op:'a', h0, h1, s:dzHasUser(base) ? 1 : 0, th:1, tc };
      if(res.f.length) d.f = res.f.join('');
      d.e = cp();
    } else {
      const b = d0.op==='u' ? dzBOf(d0) : null;
      d = Object.assign({}, d0, { h0, h1 });
      if(res.f.length) d.f = String(d0.f || '')+res.f.filter(k=> String(d0.f || '').indexOf(k) < 0).join('');
      if(b) d.b = Object.assign({}, b, { e:b.e.concat(cp()) });
      delete d.tc; delete d.e;
      d.tc = tc;
      d.e = b ? d0.e.slice() : d0.e.concat(cp());
    }
    return JSON.stringify(Object.assign({}, res.A, { d }));
  }
  // a save that would pass 10,000 characters (hvAnnSave): Larry-Duet's live marks off it first (d: op u, rm 1: "to make room for yours");
  // null: none of its own on it. What the user wrote is never what gives way to Larry-Duet's (2026-11-26)
  function dzGiveWay(t){ return dzOn() && t && t.indexOf('"d":{') >= 0 ? dzUndoText(t, { rm:1 }) : null; }
  var DZ_ROOM_SAY = 'Larry-Duet\u2019s marks were taken off this game to make room for yours: a game\u2019s analysis holds 10,000 characters.';
  // the entries that gave way, as they were (key, hash, joined length): a board that still holds them never saves them back
  function dzGoneOf(t){ const A = dzObj(t); return A ? [...dzLiveOf(A).values()] : []; }
  function dzStripGone(t, gone){
    const A = dzObj(t);
    if(!A || !gone || !gone.length) return t;
    const S = dzSlots(A), L = new Map();
    gone.forEach(r=>{ if(S.has(r[0]) && dzE(S.get(r[0]))===r[1]) L.set(r[0], r); });
    if(!L.size) return t;
    const R = dzStrip(A, L);
    if('d' in A) R.d = A.d;
    return JSON.stringify(R);
  }
  function dzGaveWay(S, gone){
    hvSay(DZ_ROOM_SAY);
    DZ.ver++;
    S.dzGone = (S.dzGone || []).concat(gone);          // (hvOpen's flush, a comment saved before it opens again: without them)
    dzReopen(S);
  }
  // the board still holds what the record no longer has (Larry-Duet's marks gave way, or another tab's or device's write of Larry-Duet's
  // was replayed onto this board's save: fix round 5, W7): it opens again on what was saved, at the same move, once nothing is open on it
  function dzReopen(S){
    const again = ()=>{
      try{
        if(HV_STATE!==S) return;
        if(hvMenu || HV_TAC_BOX || hvCalcOn() || hvAnnTimer){ setTimeout(again, 400); return; }
        let n = S.cur;
        while(n && !n.main) n = n.parent;
        HV_TREES.delete(String(S.game.id));
        hvOpen(S.game, S.username, { at:{ ply:n ? n.ply : 0 }, flip:S.flipped });
      }catch(e){}
    };
    setTimeout(again, 0);
  }
  // the live entries of a record as a packet's marks (dzAuto adds them to another copy)
  function dzLiveMk(A, L){
    const live = L || dzLiveOf(A), S = dzSlots(A), D = { l:[], c:[], m:[], b:[], k:[], q:[], o:[], t:[], h:[] }, rows = new Map();
    live.forEach((r, k)=>{
      const f = k.charAt(0), v = S.get(k);
      if(f==='l') D.l.push(v.slice());
      else if(f==='c') D.c.push([v[0], r[2] ? v[1].slice(v[1].length - r[2] + 1) : v[1]]);
      else if(f==='m'){
        const i = k.lastIndexOf('|'), p = Number(k.slice(2, i)), tok = k.slice(i + 1);
        if(!Number.isInteger(p)) return;
        const row = rows.get(p) || [p, [], []];
        rows.set(p, row);
        row[tok.length > 3 ? 1 : 2].push(tok);
      }
      else if(f==='b') D.b.push(v.slice());
      else if(f==='C'){ if(v.k){ D.k.push(v.k.slice()); v.q.forEach(q=> D.q.push(q.slice())); } else D.o.push(v.o.slice()); }
      else if(f==='t') D.t.push(v.map(y=> Array.isArray(y) ? y.slice() : y));
      else if(f==='h') D.h.push(v.slice());
    });
    rows.forEach(row=> D.m.push([row[0], row[1].join(' '), row[2].join(' ')]));
    return D;
  }
  // a pure write of Larry-Duet's: a record exactly as it wrote it, untouched since (d.h1 is the text without d)
  function dzPureOf(t){
    if(!t || t.indexOf('"d":{') < 0) return null;
    const A = dzObj(t), d = A ? dzD(A) : null;
    if(!d || ['a', 'r', 'u'].indexOf(d.op) < 0) return null;
    const B = Object.assign({}, A);
    delete B.d;
    return gnFnv(JSON.stringify(B))===d.h1 ? { A, d, t } : null;
  }
  // W's op once more, on V (another copy, the user's): a / r: V with W's live entries (V wins every place they meet; an older packet's
  // live entries on V go first, as W's packet took their place), u: V without its live entries. null: nothing to do, or it wouldn't
  // fit. V came after W (2026-11-26): a newer packet's copy, a write made on W itself, or the later of an Undo and a Put back of the
  // same packet (du-'s last decision; a sync joins du- before any analysis record): W is old news, never put over V
  function dzReplay(W, V, gid){
    const B = dzObj(V);
    if(!B) return null;
    const vd = dzD(B), x = W.d.x, off = W.d.op==='u', th = W.d.th===1;
    { const j = dzReplayTc(W, B, V, gid); if(j!==undefined) return j; }          // (W's last write was of its tactics: 2026-12-01)
    if(th && (dzBOf(W.d) || (vd && dzBOf(vd)))) return dzReplayStk(W, B, V, gid);          // (two sets of letters on the game, 2026-11-27)
    // (an Undo goes onto a newer packet's copy too, when that packet was not asked for after it: Larry-Duet stays off the game, rule 4;
    // fix round 5, N-after / N-before)
    const onto = off && !!vd && vd.x > x && vd.op!=='u' && dzOffX(gid, vd.x);
    if(vd && ((vd.x > x && !onto) || vd.h0===gnFnv(W.t) || (vd.x===x && (vd.op==='u')!==off && !dzOpLater(off, gid)))) return null;
    // letters of theirs alone (d th) never go onto, or take off, another delivery of Larry-Duet's: held, as the apply holds them (the
    // Theirs fix round, 2026-11-26: a sync's merge put them in a live review's place)
    if(th && vd && vd.x!==x) return null;
    if(off){
      if(!vd || vd.op==='u') return null;
      const wc = dzTcOf(W.d), C = dzTcCarry(B), keep = !!C && !!wc && wc.op==='a';          // (an Undo of letters that left its tactics on: V's stay on too, 2026-12-01)
      const live = keep ? dzNoTc(dzLiveOf(B), B) : dzLiveOf(B);
      if(!live.size) return null;
      const R = dzStrip(B, live), tc = C ? (keep ? C.tc : Object.assign({}, C.tc, { op:'u', e:[] })) : null;
      const t = JSON.stringify(Object.assign(R, { d:Object.assign({ v:1, x:onto ? vd.x : x, op:'u', h0:gnFnv(V), h1:gnFnv(JSON.stringify(R)), s:vd.s ? 1 : 0 }, th ? dzThMore(W.d) : null, tc ? { tc } : null, { e:[] }) }));
      return t.length <= GN_MAX ? t : null;
    }
    if(vd && vd.x===x && vd.op!=='u') return null;          // (V has W's packet already)
    if(dzOffX(gid, x)) return false;          // (a packet not asked for after the game's Undo: never added, the user's copy whole; fix round 5)
    // (no d on V, yet a comment of Larry-Duet's in it word for word: V was made from W by a build that drops d, and what is not in it was
    // taken off there: never put back, 2026-11-26)
    if(!vd){ const SV = dzSlots(B); for(const [k, r] of dzLiveOf(W.A)) if(k.charAt(0)==='c' && SV.has(k) && dzE(SV.get(k))===r[1]) return null; }
    const old = !!vd && vd.op!=='u';          // (an older packet's live entries on V)
    let base = Object.assign({}, B);
    delete base.d;
    if(old) base = dzStrip(B, dzLiveOf(B));
    const res = dzAddText(base, dzLiveMk(W.A, dzNoTc(dzLiveOf(W.A), W.A)));          // (W's tactics are no part of its letters or review: 2026-12-01)
    if(!dzAddOnly(base, res.A)) return null;
    const px = old ? vd.x : W.d.px;
    const t = dzSeal(res, x, old ? 'r' : W.d.op, gnFnv(V), dzS(B), Object.assign({}, px ? { px } : null, th ? dzThMore(W.d) : null));          // (s: dzS, 2026-12-01)
    return t.length <= GN_MAX - DZ_ROOM ? t : false;          // (false: with Larry-Duet's it would leave less than 2,000 for yours: the caller keeps yours whole, 2026-11-26)
  }
  // W's last write was of its tactics (tc written with d: tc.h1 is d.h1): the same once more on V. Their add onto V's record (held as the
  // apply holds them; none when V has them), or their Undo off V's copy of them. undefined: not such a write (the letters' rules)
  function dzReplayTc(W, B, V, gid){
    const wd = W.d, wc = dzTcOf(wd), vd = dzD(B), vc = vd ? dzTcOf(vd) : null;
    if(!wc || wc.h1!==wd.h1) return undefined;
    if(vd && vd.h0===gnFnv(W.t)) return null;          // (V was made on W)
    if(wc.op==='u'){
      if(!vc || vc.x!==wc.x || vc.op!=='a') return null;
      const TL = dzTcLive(B);
      if(!TL.size) return null;
      const t = dzTcUndo(B, V, vd, TL, null);
      return t.length <= GN_MAX ? t : null;
    }
    if(vd && dzTcHold({ x:wc.x }, vd)) return null;          // (V has them, other tactics, a review, an Undo, or gave way)
    if(dzOffX(gid, wc.x)) return false;
    const base = Object.assign({}, B);
    delete base.d;
    const res = dzAddText(base, dzLiveMk(W.A, dzTcLive(W.A)));
    if(!dzAddOnly(base, res.A)) return null;
    const t = dzTcSeal(res, vd, wc.x, gnFnv(V), base);
    return t.length <= GN_MAX - DZ_ROOM ? t : false;
  }
  // of an Undo and an add (Put back, or a packet asked for after the Undo) of one packet on a game: is W's (off: the Undo) the later
  function dzOpLater(off, gid){ const u = gid ? dzDu(gid).u : null; return off ? !u || u[1]===1 : !!u && u[1]===0; }
  // gnReconcile / gnMergeFrom (and a save over a record that moved on, hvAnnSave): two different copies of a game's analysis, one of
  // them a pure write of Larry-Duet's and the other the user's: the user's with Larry-Duet's added, no other-version box. A pure write
  // from elsewhere counts only when it was made on a text this device had (its h0 seen here, or no record at all). null: today's rules
  function dzAuto(id, n, local, remote){
    if(!dzOn() || !gnIsAn(id) || !local || !remote || local===remote) return null;
    const Wl = dzPureOf(local), Wr = dzPureOf(remote);
    if(Wl && Wr) return dzUndoJoin(Wl, Wr) || dzUndoOnto(id.slice(3), Wl, Wr);          // (two Undos of one packet, one on each device; an Undo and a newer packet)
    // (a pure write made here on a text that never reached Lichess holds edits of yours from before it, which its replay would leave out:
    // never replayed while it is unsent, the box keeps this device's text, as for the other device's pure write below. Once it was sent,
    // it is replayed: the other device's box holds its text (finding B-B1, without round 4's B2-2: an Undo holds where it was pressed))
    if(Wl && !Wr && dzUnsentPure(n, local, Wl)) return null;
    if(Wl && !Wr){ const j = dzReplay(Wl, remote, id.slice(3)); return j===false ? remote : j; }          // (no room for both: the user's copy whole)
    if(Wr && !Wl){
      const h = Wr.d.h0;
      if(h===gnFnv(local) || !(h===gnFnv('') || (n && Array.isArray(n.seen) && n.seen.indexOf(h) >= 0))) return null;
      const j = dzReplay(Wr, local, id.slice(3));
      return j===false ? local : j;
    }
    return null;
  }
  // a pure write of Larry-Duet's made here (an Undo) on a text holding edits of yours that never reached Lichess, itself unsent
  function dzUnsentPure(n, local, W){ return !gnSeen(n || {}, local) && !(W.d.h0===gnFnv('') || (n && Array.isArray(n.seen) && n.seen.indexOf(W.d.h0) >= 0)); }
  // such an Undo, and the other device's newer copy: the Undo onto that copy at once (Larry-Duet's marks off everywhere, as pressed), and
  // this device's text kept in the other-version box (B-B1, B2-2). null: not that case
  function dzUnsentUndo(id, n, local, remote){
    if(!dzOn() || !gnIsAn(id) || !local || !remote || local===remote) return null;
    const Wl = dzPureOf(local), Wr = dzPureOf(remote);
    if(!Wl || Wl.d.op!=='u' || (Wr && Wr.d.x===Wl.d.x) || !dzUnsentPure(n, local, Wl)) return null;          // (a newer packet's pure write too: fix round 5)
    return dzReplay(Wl, remote, id.slice(3)) || null;
  }
  // two pure Undos of one packet (each device pressed it): the same record but for d. One text, no box, the same bytes in either order
  function dzUndoJoin(a, b){
    const da = a.d, db = b.d;
    if(da.op!=='u' || db.op!=='u' || da.x!==db.x || da.e.length || db.e.length) return null;
    const Ba = Object.assign({}, a.A), Bb = Object.assign({}, b.A);
    delete Ba.d; delete Bb.d;
    if(!dzSame(JSON.stringify(Ba), JSON.stringify(Bb))) return null;
    return a.t <= b.t ? a.t : b.t;
  }
  // two pure writes made on one text, an Undo and a newer packet's add that was not asked for after it (the other device had not heard of
  // the Undo yet): the Undo onto the add, the same bytes on either device (Larry-Duet stays off the game, rule 4; fix round 5, N-after)
  function dzUndoOnto(gid, a, b){
    const U = a.d.op==='u' ? a : b.d.op==='u' ? b : null, V = U===a ? b : a;
    if(!U || (V.d.op==='u' && !(dzBOf(U.d) && dzBOf(V.d))) || U.d.x===V.d.x || U.d.h0!==V.d.h0) return null;          // (or each undid a different one of two sets of letters: both off, 2026-11-27)
    return dzReplay(U, V.t, gid) || null;
  }
  // the other-version box between two copies of one packet's record, one of them its Undo (findings K and B2-1: "Add them to these"
  // merged the other copy onto a board that still held Larry-Duet's marks, so yours at those places went, its words came back inside
  // yours and the Undo no longer took them off). No Put back: the Undo stands. gone: the board's live entries of Larry-Duet's (the board
  // opens without them before anything is merged), X: the other copy without its own, d: the Undo's. null: not such a box
  function dzBoxUndo(tb, tx, gid){
    if(!dzOn() || !tb || !tx || tb.indexOf('"d":{') < 0 || tx.indexOf('"d":{') < 0) return null;
    const Ab = dzObj(tb), Ax = dzObj(tx), db = Ab ? dzD(Ab) : null, dx = Ax ? dzD(Ax) : null;
    // (or two packets' copies: the Undo, and a newer packet's add not asked for after it; fix round 5, N-before)
    const two = !!db && !!dx && db.x!==dx.x && (db.op==='u')!==(dx.op==='u') && dzOffX(gid, db.op==='u' ? dx.x : db.x);
    const ub = (q)=> q && q.op==='u' ? dzBOf(q) : null, cross = !!db && !!dx && db.x!==dx.x && !!ub(db) && !!ub(dx);          // (each copy undid a different one of two sets of letters: both off, 2026-11-27)
    if(!db || !dx || (db.x!==dx.x && !two && !cross) || (db.op!=='u' && dx.op!=='u')) return null;
    if(cross){
      const hi = db.x > dx.x ? db : dx, lo = hi===db ? dx : db;
      const d = Object.assign({ v:1, x:hi.x, op:'u', h0:db.h0, h1:db.h1, s:db.s || dx.s ? 1 : 0 }, dzThMore(hi), { b:Object.assign({ v:1, x:lo.x, op:'u' }, dzThMore(lo), { e:[] }) }, { e:[] });
      return { d, gone:[...dzLiveOf(Ab).values()], X:dzStrip(Ax, dzLiveOf(Ax)) };
    }
    // two Undos of one packet where only one copy still names the set below (P, d.b on): an older build's Undo (847ad94, b685bc8) wrote d
    // afresh without d.b, taking that set's letters off too. The other copy holding none of them as written: both off, the union of the
    // two Undos ("Add them to these" made them yours, no Undo left: X7, fix round 2026-11-27). Still holding them: d.b stays (below)
    const one = db.x===dx.x && db.op==='u' && dx.op==='u' && !ub(db)!==!ub(dx) ? (ub(db) ? db : dx) : null;
    if(one && ub(one).op==='a'){
      const AP = one===db ? Ab : Ax, SQ = dzSlots(one===db ? Ax : Ab), E = dzLiveOf(AP);
      if(E.size && ![...E.values()].some(r=> SQ.has(r[0]) && dzE(SQ.get(r[0]))===r[1])){
        const lo = ub(one), d = Object.assign({ v:1, x:one.x, op:'u', h0:one.h0, h1:one.h1, s:db.s || dx.s ? 1 : 0 }, dzThMore(one), one.rm ? { rm:1 } : null, { b:Object.assign({ v:1, x:lo.x, op:'u' }, dzThMore(lo), { e:[] }) }, { e:[] });
        return { d, gone:one===db ? [...E.values()] : [], X:dzStrip(Ax, one===dx ? E : new Map()) };
      }
    }
    const u = one || (db.op==='u' ? db : dx), kb = ub(u) && ub(u).op!=='u' ? ub(u) : null;          // (kb: the set of letters still on below an Undo of the other: it stays on, on the board too)
    const K = new Map(kb ? kb.e.filter(Array.isArray).map(r=> [r[0], r[1]]) : []), keep = (L)=>{ const o = new Map(); L.forEach((r, k)=>{ if(K.get(k)!==r[1]) o.set(k, r); }); return o; };
    const Lb = db.op==='u' ? new Map() : keep(dzLiveOf(Ab)), Lx = dx.op==='u' ? new Map() : keep(dzLiveOf(Ax));
    const bu = !kb && one && ub(one).op==='u' ? ub(one) : null;          // (P's both off: d.b, op u, stays said)
    const d = Object.assign({ v:1, x:kb ? u.x : Math.max(db.x, dx.x), op:'u', h0:u.h0, h1:u.h1, s:db.s || dx.s ? 1 : 0 }, kb || bu ? dzThMore(u) : db.th===1 || dx.th===1 ? dzThMore(db.th===1 ? db : dx) : null, u.rm ? { rm:1 } : null, kb || bu ? { b:JSON.parse(JSON.stringify(kb || bu)) } : null, { e:[] });
    return { d, gone:[...Lb.values()], X:dzStrip(Ax, Lx) };
  }
  // gnReconcile: a game's analysis in two chapters (two devices each wrote it first, before either had read the other's: 2026-11-26),
  // one a pure write of Larry-Duet's made on no record and the other the user's: the user's with Larry-Duet's added, so the one
  // chapter the sync keeps loses neither. null: today's rules (the newest copy)
  function dzDupJoin(gid, usable){
    if(!dzOn() || !gnIsAn(gid)) return null;
    const T = [...new Set(usable.filter(p=> !p.del && p.text).map(p=> p.text))];
    if(T.length!==2) return null;
    const W = T.map(dzPureOf), i = W[0] && !W[1] ? 0 : W[1] && !W[0] ? 1 : -1;
    if(i < 0 || W[i].d.op==='u' || W[i].d.h0!==gnFnv('')) return null;
    const j = dzReplay(W[i], T[1 - i], gid.slice(3));
    return j===false ? T[1 - i] : j;          // (no room for both: the user's copy whole)
  }

  // ---- du-<id>: the decisions on a game no copy may lose. { v:1, a:[[x, at]] packets added (the newest 4), u:[at, 0|1] Undo (1) or
  // Put back (0), r:[x, fnv, length] the review tab's text when it is Larry-Duet's (the tab held nothing), w:[x, fnv, length] its review
  // in a record of its own (lv-<id>) when the tab held the user's, c:[x, at] the bar closed for packet x }.
  // Two copies join key by key, never a conflict: a, every packet either has; u, the later one (a tie: 1); r and c, the newer packet's.
  // (dzInt: with the door's checks)
  function dzDuParse(t){
    const out = { a:[], u:null, r:null, w:null, c:null, mw:null, more:{} };
    let A = null;
    try{ A = t ? JSON.parse(t) : null; }catch(e){ A = null; }
    if(!A || typeof A!=='object' || Array.isArray(A) || A.v!==1) return out;
    Object.keys(A).forEach(f=>{ if(['v', 'a', 'u', 'r', 'w', 'c', 'mw', '__proto__'].indexOf(f) < 0) out.more[f] = A[f]; });
    if(Array.isArray(A.a)) A.a.forEach(x=>{ if(Array.isArray(x) && dzInt(x[0], 1, 1e15) && dzInt(x[1], 1, 1e15) && !out.a.some(y=> y[0]===x[0])) out.a.push([x[0], x[1]]); });
    if(Array.isArray(A.u) && dzInt(A.u[0], 1, 1e15) && (A.u[1]===0 || A.u[1]===1)) out.u = [A.u[0], A.u[1]];
    ['r', 'w'].forEach(f=>{ if(Array.isArray(A[f]) && dzInt(A[f][0], 1, 1e15) && /^[0-9a-f]{8}$/.test(String(A[f][1])) && dzInt(A[f][2], 1, 20000)) out[f] = [A[f][0], A[f][1], A[f][2]]; });
    if(Array.isArray(A.c) && dzInt(A.c[0], 1, 1e15) && dzInt(A.c[1], 1, 1e15)) out.c = [A.c[0], A.c[1]];
    if(Array.isArray(A.mw) && dzInt(A.mw[0], 1, 1e15) && dzInt(A.mw[1], 1, 1e15)) out.mw = [A.mw[0], A.mw[1]];          // (D2: packet x's review is on the tab, its marks wait for room)
    return out;
  }
  function dzDuText(o){
    const A = {}, a = o.a.slice().sort((p, q)=> q[0] - p[0]).slice(0, 4).sort((p, q)=> p[0] - q[0]);
    if(a.length) A.a = a;
    if(o.c) A.c = o.c;
    if(o.mw) A.mw = o.mw;
    Object.keys(o.more || {}).forEach(f=>{ A[f] = o.more[f]; });
    if(o.r) A.r = o.r;
    if(o.u) A.u = o.u;
    A.v = 1;
    if(o.w) A.w = o.w;
    const S = {};
    Object.keys(A).sort().forEach(k=>{ S[k] = A[k]; });
    return JSON.stringify(S);
  }
  function dzDuMerge(a, b){
    if(!a || !b || a===b) return a || b || '';
    const A = dzDuParse(a), B = dzDuParse(b);
    B.a.forEach(x=>{ const y = A.a.find(z=> z[0]===x[0]); if(!y) A.a.push(x.slice()); else if(x[1] < y[1]) y[1] = x[1]; });
    if(B.u && (!A.u || B.u[0] > A.u[0] || (B.u[0]===A.u[0] && B.u[1] > A.u[1]))) A.u = B.u;
    const newer = (p, q)=> !q ? p : !p ? q : q[0]!==p[0] ? (q[0] > p[0] ? q : p) : (JSON.stringify(q) > JSON.stringify(p) ? q : p);
    A.r = newer(A.r, B.r); A.w = newer(A.w, B.w); A.c = newer(A.c, B.c); A.mw = newer(A.mw, B.mw);
    Object.keys(B.more).forEach(f=>{ if(!(f in A.more) || JSON.stringify(B.more[f]) > JSON.stringify(A.more[f])) A.more[f] = B.more[f]; });
    return dzDuText(A);
  }
  function dzDu(gid){
    const t = gnNoteText('du-'+gid), was = DZ.dum.get(gid);
    if(was && was.t===t) return was.v;
    const v = dzDuParse(t);
    if(DZ.dum.size > 50000) DZ.dum.clear();
    DZ.dum.set(gid, { t, v });
    return v;
  }
  // letters of theirs alone never go onto another delivery's record: a live one, one that gave way to yours, or an Undo that was not of
  // letters of theirs (a review's: Larry-Duet is off that game; the Theirs fix rounds, 2026-11-26/27)
  // letters alone: a packet of letters of theirs (pk 'theirs') or of yours (pk 'mine', the Mine backfill, 2026-11-27), no review. Their
  // write's d says th 1 (and mi 1 for letters of yours: the words), so a sync's merge holds them as the apply does (dzReplay)
  function dzLet(P){ return !!P && (P.pk==='theirs' || P.pk==='mine' || P.pk==='tactics'); }          // (tactics alone, pk 'tactics': no review either, 2026-12-01)
  // tactics alone (P) on a record (d0): held on a live Larry-Duet review, a record whose marks gave way to yours, a game with an Undo, or one
  // holding a tactics set already (one delivery a game); beside letters alone that are on (one set or two)
  function dzTcHold(P, d0){
    if(!d0) return false;
    const c = dzTcOf(d0);
    if(c) return c.x!==P.x;
    return !!d0.rm || d0.th!==1 || d0.op==='u';
  }
  // does a record (d0) hold packet P already, or a newer one of its kind: tactics by tc; else d (a tactics-only d holds no letters or review)
  function dzHas(d0, P){
    if(!d0 || !P) return false;
    if(dzTcP(P)){ const c = dzTcOf(d0); return !!c && c.x >= P.x; }
    return !dzTcOnly(d0) && d0.x >= P.x;
  }
  function dzThMore(d){ return d && d.mi===1 ? { th:1, mi:1 } : { th:1 }; }
  // which letters a letters-alone write of Larry-Duet's holds: 'mine' (d mi, or an older build's write of the packet here) or 'theirs'
  function dzLetOf(d, P){ return !!d && (d.mi===1 || (!!P && P.pk==='mine' && P.x===d.x)) ? 'mine' : 'theirs'; }
  function dzThHold(P, d0){
    if(dzTcP(P)) return dzTcHold(P, d0);
    if(!dzLet(P) || !d0 || d0.x===P.x || dzTcOnly(d0) || dzStackable(P, d0)) return false;          // (a tactics-only d is no letters: the first set lands over it, 2026-12-01)
    const b = dzBOf(d0);          // (two sets of letters on the game: anything more is held while one of them is on; both off: Larry-Duet is off the game)
    return b ? d0.op!=='u' || b.op!=='u' || !!d0.rm : d0.op!=='u' || !!d0.rm || d0.th!==1;
  }
  // ---- two sets of letters on one game (the user's answers, 2026-11-27): letters of yours land on a live delivery of letters of theirs,
  // and the other way round, each set with its own Undo that takes off only its own letters still as written. d is the later write's,
  // as every build reads it (all of Larry-Duet's live entries in d.e: an older build counts them once, keeps them on a save, and its Undo
  // takes them all off); d.b ({ v:1, x, op, th:1, mi?, e }) names the set below it. One of the two undone: d is that Undo (op u, x its
  // packet, e []: an older build reads Larry-Duet as off and never puts it back), d.b the one still on (op a, its entries). Both: d.b op u.
  // An older build that writes d afresh drops d.b: the set still on is then yours (nothing of yours is taken off or changed)
  function dzBOf(d){ const b = d && d.th===1 ? d.b : null; return b && typeof b==='object' && !Array.isArray(b) && b.v===1 && Number.isFinite(b.x) && b.x > 0 && Array.isArray(b.e) && b.th===1 && (b.op==='a' || b.op==='u') ? b : null; }
  function dzKOf(d){ return d && d.mi===1 ? 'mine' : 'theirs'; }
  // a stacked record's sets, the later write first: [{ x, k: 'mine' | 'theirs', op, live: key -> entry }]
  function dzSetsOf(A){
    const d = dzD(A), b = dzBOf(d);
    if(!b) return d ? [{ x:d.x, k:dzKOf(d), op:d.op, live:dzNoTc(dzLiveOf(A), A) }] : [];
    const live = dzNoTc(dzLiveOf(A), A);          // (its tactics are no set of letters: 2026-12-01)
    if(d.op==='u') return [{ x:d.x, k:dzKOf(d), op:'u', live:new Map() }, { x:b.x, k:dzKOf(b), op:b.op, live:b.op==='u' ? new Map() : live }];
    const bk = new Map(b.e.filter(Array.isArray).map(r=> [r[0], r[1]])), top = new Map(), bot = new Map();
    live.forEach((r, k)=> (bk.get(k)===r[1] ? bot : top).set(k, r));
    return [{ x:d.x, k:dzKOf(d), op:d.op, live:top }, { x:b.x, k:dzKOf(b), op:'a', live:bot }];
  }
  // may letters alone (P) land on top of d0: a live delivery of the other letters alone, the only one on the game, older than P
  function dzStackable(P, d0){ return dzLet(P) && !dzTcP(P) && !!d0 && d0.th===1 && d0.op!=='u' && !d0.rm && !dzBOf(d0) && !dzTcOnly(d0) && P.x > d0.x && dzKOf(d0)!==P.pk; }
  // the set below's entries no longer as written go from it (a save on this build, as d.e's do)
  function dzBKept(d, A){
    const b = dzBOf(d), c = dzTcOf(d);
    if(!b && !c) return d;
    const S = dzSlots(A), keep = (E)=> E.filter(r=> Array.isArray(r) && typeof r[0]==='string' && S.has(r[0]) && dzE(S.get(r[0]))===r[1]);
    let o = d;
    if(b){ const e = keep(b.e); if(e.length!==b.e.length) o = Object.assign({}, o, { b:Object.assign({}, b, { e }) }); }
    if(c){ const e = keep(c.e); if(e.length!==c.e.length) o = Object.assign({}, o, { tc:Object.assign({}, c, { e }) }); }          // (its tactics as d.e: 2026-12-01)
    return o;
  }
  // the write of a set of letters (k, packet x) onto a record (A0, as read) whose one live set (d1, its live entries L1) stays on, below it
  function dzStackSeal(res, L1, d1, x, k, h0, A0, TC){
    const e1 = [...L1.values()].map(r=> r.slice()), b = Object.assign({ v:1, x:d1.x, op:'a', th:1 }, d1.mi===1 ? { mi:1 } : null, { e:e1 });
    const keys = e1.map(r=> r.length > 2 ? [r[0], r[2]] : [r[0]]).concat(res.keys).concat(TC ? [...TC.live.keys()].map(q=> [q]) : []);          // (TC: its tactics, carried: 2026-12-01)
    return dzSeal({ A:res.A, keys, f:res.f, lo:res.lo }, x, 'a', h0, dzS(A0), Object.assign({ th:1 }, k==='mine' ? { mi:1 } : null, { b }, TC ? { tc:TC.tc } : null));
  }
  // a record's tactics set to carry through a write of letters: { tc (its entries as still written), live }, or null: none
  function dzTcCarry(A){ const c = dzTcOf(dzD(A)); if(!c) return null; const live = dzTcLive(A); return { tc:Object.assign({}, c, { e:c.e.filter(r=> Array.isArray(r) && live.get(r[0])===r) }), live }; }
  // Undo of the sets T of a stacked record (A, its text t): their live entries off. One still on: d is this Undo (T's), d.b the one on.
  // None: d the newer packet's, d.b the other's, both op u (the same bytes whichever device undid the last one)
  function dzUndoStk(A, t, sets, T, more, all){
    const L = new Map(), C = dzTcCarry(A);
    T.forEach(s=> s.live.forEach((r, key)=> L.set(key, r)));
    if(all && C) C.live.forEach((r, key)=> L.set(key, r));          // (all: its tactics too, to make room for yours; else they stay on: 2026-12-01)
    const R = dzStrip(A, L), d = dzD(A), O = sets.find(s=> T.indexOf(s) < 0 && s.op!=='u' && s.live.size);
    const hi = O ? T[0] : sets[0].x > sets[1].x ? sets[0] : sets[1], lo = O || (hi===sets[0] ? sets[1] : sets[0]);
    const keepT = C && !all ? [...C.live.values()].map(r=> r.slice()) : [];          // (its tactics in the e every build reads: d.b's while it is on)
    const b = Object.assign({ v:1, x:lo.x, op:O ? 'a' : 'u', th:1 }, lo.k==='mine' ? { mi:1 } : null, { e:O ? [...O.live.values()].map(r=> r.slice()).concat(keepT) : [] });
    const tc = C ? (all ? Object.assign({}, C.tc, { op:'u', e:[] }) : C.tc) : null;
    return JSON.stringify(Object.assign(R, { d:Object.assign({ v:1, x:hi.x, op:'u', h0:gnFnv(t), h1:gnFnv(JSON.stringify(R)), s:d.s ? 1 : 0, th:1 }, hi.k==='mine' ? { mi:1 } : null, more || {}, { b }, tc ? { tc } : null, { e:[] }) }));
  }
  // a stacked record's write once more on V (dzReplay): W added its set onto the set below (V's own copy of that one set: the same add),
  // or W undid one set or both (V's copy of the two: the same sets off). null: not such a case (the box, or the newest copy)
  function dzReplayStk(W, B, V, gid){
    const wd = W.d, wb = dzBOf(wd), vd = dzD(B), vb = vd ? dzBOf(vd) : null;
    if(!wb || !vd) return null;
    if(wd.op!=='u'){
      if(vb || vd.op==='u' || vd.th!==1 || vd.x!==wb.x || dzOffX(gid, wd.x)) return null;
      const L1 = dzNoTc(dzLiveOf(B), B), base = Object.assign({}, B);
      delete base.d;
      const res = dzAddText(base, dzLiveMk(W.A, dzSetsOf(W.A)[0].live));
      if(!dzAddOnly(base, res.A)) return null;
      const t = dzStackSeal(res, L1, vd, wd.x, dzKOf(wd), gnFnv(V), B, dzTcCarry(B));          // (V's tactics carried: 2026-12-01; s: dzS)
      return t.length <= GN_MAX - DZ_ROOM ? t : false;
    }
    if(!vb) return null;
    const off = wb.op==='u' ? [wd.x, wb.x] : [wd.x], sets = dzSetsOf(B), T = sets.filter(s=> s.op!=='u' && s.live.size && off.indexOf(s.x) >= 0);
    if(!T.length) return null;
    const t = dzUndoStk(B, V, sets, T, wd.rm ? { rm:1 } : null);
    return t.length <= GN_MAX ? t : null;
  }
  function dzUndone(du, P){ return !!du.u && du.u[1]===1 && !(P && P.rq > du.u[0]); }
  // D2 (phase 3): packet P's review is on the tab and its marks wait for room: every device says it from du- alone
  function dzRvOnly(du, P){ return !!P && !!du.mw && du.mw[0]===P.x && !!du.w && du.w[0]===P.x && !du.a.some(y=> y[0]===P.x); }
  // packet P's review as its own record holds it (du.w says it is this one's, exactly): { x, rv }, or null
  function dzRvLanded(gid, P, du){ const V = gnNoteText('lv-'+gid); return du.w && du.w[0]===P.x && V && V.length===du.w[2] && gnFnv(V)===du.w[1] ? { x:P.x, rv:V } : null; }
  // is packet x off on game gid by its du- (rule 4: after Undo, Larry-Duet stays off a game until that game is asked for again): the last
  // decision an Undo, and x not a packet asked for after it (this device's copy of x says when it was asked for; none here: not asked)
  function dzOffX(gid, x){ const P = gid && typeof DZ==='object' && DZ && DZ.p ? DZ.p.get(gid) : null; return !!gid && dzUndone(dzDu(gid), P && P.x===x ? P : null); }
  // the review tab's text without the part Larry-Duet added (r), when it still ends with it exactly; else as it is
  function dzLrCut(T, r){ return r && T.length >= r[2] && gnFnv(T.slice(T.length - r[2]))===r[1] ? T.slice(0, T.length - r[2]) : T; }
  function dzLrLive(T, r){ return !!r && !!T && dzLrCut(T, r)!==T; }

  // ---- writing, in one go: the notes kept once at the end, or not at all (storage full: every record as it was before) ----
  function gnBatch(ids, fn){
    const was = ids.map(id=> [id, GN.notes[id] ? JSON.parse(JSON.stringify(GN.notes[id])) : null]);
    let ok = true;
    gnHold++; gnHeld = false;
    try{ fn(); }catch(e){ ok = false; try{ console.warn('Larry-Duet', e); }catch(x){} }
    finally{ gnHold--; }
    if(ok && gnHeld){ gnHeld = false; ok = gnPersist(); }
    if(!ok){
      was.forEach(([id, n])=>{ if(n) GN.notes[id] = n; else delete GN.notes[id]; });
      gnHeld = false;
      gnPersist();
      gnRenderSync();
    }
    return ok;
  }

  // ---- the apply (gnSync, after a whole read of the notes, before anything is sent) ----
  function dzGameOn(){ return hraPlaying(); }
  function dzApplyDue(began){
    if(!dzOn() || !DZ.n || !DZ.user || GN.sync.user!==DZ.user || dzGameOn()) return false;
    let again = false, wrote = false;
    DZ.p.forEach(P=>{
      const r = dzDue(P, began);
      if(r.st==='go'){ if(dzApply(P, r)) wrote = true; }
      else DZ.res.set(P.id, r);
      if(r.st==='wait' && (r.why==='open' || r.why==='rv' || r.why==='unsent')) again = true;
    });
    if(again) dzAgain();
    return wrote;
  }
  function dzAgain(){
    if(DZ.againT) return;
    DZ.againT = setTimeout(()=>{
      DZ.againT = 0;
      if(!dzPending() || !getLichessToken()) return;
      // (a game still open with a menu, box or save waiting: looked at again, with no sync, until it is free: 2026-11-26)
      let busy = false, other = false;
      DZ.p.forEach(P=>{ const r = DZ.res.get(P.id); if(r && r.st==='wait'){ if(r.why==='open' && dzBusyOn(P.id)) busy = true; else other = true; } });
      if(busy && !other) dzAgain(); else gnScheduleSync(1500);
    }, 15000);
  }
  // the game is open in the review with something not done: a save waiting, a menu, a box, the calculator, or the board not as the record
  function dzBusyOn(gid){
    const S = HV_STATE;
    if(!S || !S.game || String(S.game.id || '')!==gid || !hvAnnId()) return false;
    if(hvAnnTimer || hvMenu || HV_TAC_BOX || hvCalcOn()) return true;
    if(typeof hrUndo==='object' && hrUndo && hrUndo.id===gid && Date.now() < hrUndo.until) return true;          // (Clear analysis can still be undone here: its Undo first, 2026-11-26)
    const cur = gnNoteText('an-'+gid);
    if(cur!==(S.annText || '')) return true;
    try{ const t = hvAnnText(false); return t!==cur && !dzSame(t, cur); }catch(e){ return true; }
  }
  // is packet P due on its game: { st: 'go' | 'wait' (why) | 'done' | 'off' | 'no' | 'odd' | 'newer' }
  function dzDue(P, began){
    const gid = P.id;
    if(P.bad || P.ac!==DZ.user) return { st:'no' };
    const g = dzGame(gid);
    if(!g || !P.door || P.door.v!==DZ_DOOR || P.door.sg!==dzSg(g)){ if(g){ DZ.dq.add(gid); dzDoorSoon(); } return { st:'wait', why:'door' }; }
    if(!P.door.ok) return { st:'no' };
    const du = dzDu(gid);
    if(du.a.some(y=> y[0]===P.x)) return { st:'done' };          // (the cheap test first: every sync asks this of every packet)
    const an = GN.notes['an-'+gid], lr = GN.notes['lr-'+gid], A0 = an ? dzObj(an.text) : null, d0 = A0 ? dzD(A0) : null;
    if(dzHas(d0, P)) return { st:'done' };
    if(dzTcP(P) && dzUndone(du, P)) return { st:'off' };          // (tactics after an Undo on the game: off, as the rest of Larry-Duet, 2026-12-01)
    if(dzThHold(P, d0)) return { st:'held' };          // (letters of theirs alone never replace a live Larry-Duet delivery, one that gave way to yours, or a review's Undo: the Theirs backfill, 2026-11-26)
    if(dzUndone(du, P)) return { st:'off' };
    if(!(began > P.got)) return { st:'wait', why:'notes' };
    if((an && an.conflict && !gnOverText(an.id)) || (lr && lr.conflict)) return { st:'wait', why:'conflict' };
    const unsent = (n)=> !!n && n.updatedAt > n.pushedAt && !!(n.text || n.link);
    if(unsent(an) || unsent(lr)) return { st:'wait', why:'unsent' };
    if(A0===undefined || (A0 && 'd' in A0 && !d0)) return { st:'odd' };
    if(dzBusyOn(gid)) return { st:'wait', why:'open' };
    const m = dzLet(P) ? { x:P.x, rv:'' } : DZ.rv.get(gid) || dzRvLanded(gid, P, du);          // (letters alone have no review to wait for; a review already in its record: read there)
    if(!m || m.x!==P.x){ dzRv(P).then(t=>{ if(t && getLichessToken()) gnScheduleSync(1500); }); return { st:'wait', why:'rv' }; }
    return { st:'go', rv:m.rv, g };
  }
  // what P adds to the records as they are now: { tA, T, du, n, st } (st: 'long', 'odd' when nothing may be written)
  function dzPlan(P, rv){
    const gid = P.id, cur = gnNoteText('an-'+gid), A0 = dzObj(cur), d0 = A0 ? dzD(A0) : null, du = dzDu(gid);
    if(A0===undefined || (A0 && 'd' in A0 && !d0)) return { st:'odd' };
    if(dzThHold(P, d0)) return { st:'held' };          // (op 'r' would strip that delivery's live entries; one that gave way keeps its review)
    let base = A0 ? Object.assign({}, A0) : null, op = 'a', px = 0;
    if(base) delete base.d;
    if(dzTcP(P)) return dzTcPlan(P, cur, base, d0, du);          // (tactics alone: a set beside the letters, 2026-12-01)
    const stk = dzStackable(P, d0), L1 = stk ? dzNoTc(dzLiveOf(A0), A0) : null;          // (letters on top of a live delivery of the other letters: that one stays on, below it, 2026-11-27)
    const tco = dzLet(P) && !!d0 && dzTcOnly(d0) && d0.op!=='u', TC = stk || tco ? dzTcCarry(A0) : null;          // (letters onto a tactics-only d: the first set, its tactics carried; 2026-12-01)
    if(!stk && !tco && d0 && d0.x!==P.x && (d0.op!=='u' || dzLiveOf(A0).size)){ op = 'r'; px = d0.x; base = dzStrip(A0, dzLiveOf(A0), d0.f); }
    const res = dzAddText(base, P.mk);
    if(!dzAddOnly(base, res.A)){ try{ console.warn('Larry-Duet: an add that was not add-only, nothing written'); }catch(e){} return { st:'odd' }; }
    if(stk){ const S1 = dzSlots(res.A); if([...L1.values()].some(r=> !S1.has(r[0]) || dzE(S1.get(r[0]))!==r[1])) return { st:'odd' }; }          // (the set below exactly as it was)
    if(tco && TC) TC.live.forEach((r, k)=> res.keys.push([k]));          // (its tactics in d.e too, as every build reads it)
    // the review: always into a record of its own (lv-), shown below what the tab holds after the divider, or alone (the user,
    // 2026-11-25: the tab always gets it; one record of 10,000 characters can't hold both). The tab's own record (lr-) is the user's
    // alone: no apply writes it, so a review pasted on another device at the same moment never races it (2026-11-26)
    const T0 = gnNoteText('lr-'+gid), V0 = gnNoteText('lv-'+gid), rl = 0, T = T0, th = dzLet(P), V = th ? V0 : rv, r = du.r, w = th ? du.w : [P.x, gnFnv(rv), rv.length];          // (letters of theirs alone: the review's records as they are)
    const more = {};
    if(px) more.px = px;
    if(rl) more.rl = 1;
    if(th) more.th = 1;          // (letters alone, said in d: a sync's merge holds them as the apply does, dzReplay)
    if(P.pk==='mine') more.mi = 1;          // (letters of yours: the lines' words)
    if(tco && TC) more.tc = TC.tc;
    const tA = stk ? dzStackSeal(res, L1, d0, P.x, P.pk, gnFnv(cur), A0, TC) : dzSeal(res, P.x, op, gnFnv(cur), dzS(A0), more);          // (s: dzS, one rule for every path, 2026-12-01)
    if(tA.length > GN_MAX - DZ_ROOM){          // (room left for yours: 2026-11-26)
      if(th) return { st:'long' };
      // the review always lands (D2, phase 3, CONTRACT 6): its own record (lv-) and du- (w, and mw: its marks wait for room); the
      // analysis (an-) and the tab's own record (lr-) as they are, x not in du.a. Every sync plans it again: once they fit, the add
      const du0 = gnNoteText('du-'+gid), o = dzDuParse(du0), now = Date.now();
      o.r = r; o.w = w;
      if(!(o.mw && o.mw[0]===P.x)) o.mw = [P.x, now];          // (the same packet: the same mw, so a sync writes nothing new)
      if(o.u && o.u[1]===1) o.u = [Math.max(now, (o.u ? o.u[0] : 0) + 1), 0];
      return { st:'rvonly', V, V0, du:dzDuText(o), du0 };
    }
    const o = dzDuParse(gnNoteText('du-'+gid)), now = Date.now();
    if(!o.a.some(y=> y[0]===P.x)) o.a.push([P.x, now]);
    o.r = r; o.w = w;
    if(o.u && o.u[1]===1) o.u = [Math.max(now, (o.u ? o.u[0] : 0) + 1), 0];          // (a newer one asked for after an Undo: on again. No Put back: the user, 2026-11-27)
    return { st:'ok', tA, T, T0, V, V0, du:dzDuText(o), n:dzTally(res.keys.map(k=> k[0])) };
  }
  // tactics alone (pk 'tactics', 2026-12-01): their rows added (dzAddText's rules: a ply holding a chance, or No tactics, keeps the
  // user's), as a tactics-only d or a set beside the letters; du- a has the packet; the review's records as they are
  function dzTcPlan(P, cur, base, d0, du){
    const res = dzAddText(base, P.mk);
    if(!dzAddOnly(base, res.A)){ try{ console.warn('Larry-Duet: an add that was not add-only, nothing written'); }catch(e){} return { st:'odd' }; }
    const tA = dzTcSeal(res, d0, P.x, gnFnv(cur), base);
    if(tA.length > GN_MAX - DZ_ROOM) return { st:'long' };
    const gid = P.id, o = dzDuParse(gnNoteText('du-'+gid)), T0 = gnNoteText('lr-'+gid), V0 = gnNoteText('lv-'+gid);
    if(!o.a.some(y=> y[0]===P.x)) o.a.push([P.x, Date.now()]);
    return { st:'ok', tA, T:T0, T0, V:V0, V0, du:dzDuText(o), n:dzTally(res.keys.map(k=> k[0])) };
  }
  function dzWrite(gid, Q, g){
    return gnBatch(['an-'+gid, 'lr-'+gid, 'lv-'+gid, 'du-'+gid], ()=>{
      gnQuiet = true;
      try{
        gnSetNote('an-'+gid, Q.tA, g);
        if(Q.T!==Q.T0) gnSetNote('lr-'+gid, Q.T, g);
        if(Q.V!==Q.V0) gnSetNote('lv-'+gid, Q.V, g);
        gnSetNote('du-'+gid, Q.du, g);
      } finally { gnQuiet = false; }
    });
  }
  function dzApply(P, r){
    const Q = dzPlan(P, r.rv);
    if(Q.st==='rvonly'){          // (D2: the review on the tab, the marks waiting; nothing written when that is so already)
      if(Q.V===Q.V0 && Q.du===Q.du0){ DZ.res.set(P.id, { st:'rvonly' }); return false; }
      const ok = gnBatch(['lv-'+P.id, 'du-'+P.id], ()=>{
        gnQuiet = true;
        try{ if(Q.V!==Q.V0) gnSetNote('lv-'+P.id, Q.V, r.g); if(Q.du!==Q.du0) gnSetNote('du-'+P.id, Q.du, r.g); } finally { gnQuiet = false; }
      });
      DZ.res.set(P.id, ok ? { st:'rvonly' } : { st:'storage' });
      DZ.ver++;
      const S = HV_STATE;
      if(ok && S && S.game && String(S.game.id || '')===P.id) setTimeout(()=>{ try{ hvLrDraw(); hvAnnRefresh(); }catch(e){} }, 0);
      return ok;
    }
    if(Q.st!=='ok'){ DZ.res.set(P.id, { st:Q.st }); return false; }
    const ok = dzWrite(P.id, Q, r.g);
    DZ.res.set(P.id, ok ? { st:'done' } : { st:'storage' });
    DZ.ver++;
    const S = HV_STATE;
    if(ok && S && S.game && String(S.game.id || '')===P.id) setTimeout(()=>{ try{ hvLrDraw(); hvAnnRefresh(); }catch(e){} }, 0);          // the game on the board: opened again on its record at once
    return ok;
  }
  // a packet that may still be added (the tab says it waits; a sync is asked for it)
  // the records a sync's apply may write (A2: their parts are read first): those of every packet that may still be added, checked or not
  function dzWillWrite(){
    const out = [];
    if(!dzOn() || !DZ.n || !DZ.user) return out;
    DZ.p.forEach(P=>{
      if(P.bad || P.ac!==DZ.user || (P.door && !P.door.ok)) return;
      const du = dzDu(P.id);
      if(du.a.some(y=> y[0]===P.x) || dzUndone(du, P) || (!dzLet(P) && dzRvOnly(du, P))) return;
      const t = gnNoteText('an-'+P.id), A0 = t && t.indexOf('"d":{') >= 0 ? dzObj(t) : null, d0 = A0 ? dzD(A0) : null;
      if(dzHas(d0, P)) return;
      ['an-', 'lr-', 'lv-', 'du-'].forEach(k=> out.push(k+P.id));
    });
    return out;
  }
  function dzPending(){
    if(!dzOn() || !DZ.n || !DZ.user) return false;
    for(const P of DZ.p.values()){
      if(P.bad || P.ac!==DZ.user || !P.door || !P.door.ok) continue;
      const du = dzDu(P.id);
      if(du.a.some(y=> y[0]===P.x) || dzUndone(du, P) || (!dzLet(P) && dzRvOnly(du, P))) continue;          // (D2: a review on the tab whose marks wait asks no sync)
      const t = gnNoteText('an-'+P.id), A0 = t && t.indexOf('"d":{') >= 0 ? dzObj(t) : null, d0 = A0 ? dzD(A0) : null;
      if(dzThHold(P, d0)) continue;          // (held letters of theirs: nothing a sync could add)
      if(!dzHas(d0, P)) return true;
    }
    return false;
  }
  function dzSyncSoon(){
    if(!dzPending() || !getLichessToken()) return;
    let k = 0;          // their reviews' text read from this device first, so the sync can add them at once
    DZ.p.forEach(P=>{ const m = DZ.rv.get(P.id); if(k < 12 && P.door && P.door.ok && !(m && m.x===P.x)){ k++; dzRv(P); } });
    if(Date.now() - DZ.syncAt < 20e3) return;
    DZ.syncAt = Date.now();
    gnScheduleSync(1500);
  }
