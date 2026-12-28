  // ---- the door: every check, in order; the first that fails refuses the whole packet (marks and review) ----
  var DZ_SAY = { size:'it is too long', form:'it is not in the form Chess Arcade reads', acct:'it was made for another account', game:'it does not match your side of this game',
    live:'the game had not ended when it was made', moves:'its moves are not this game\u2019s moves', ply:'it marks a move the game does not have', line:'a side line has an illegal move',
    marks:'a CLAMP mark or tactic is not in Chess Arcade\u2019s form', codes:'it uses a mark Chess Arcade does not have', squares:'a square or a tactic\u2019s moves are not possible',
    count:'it has too many marks', text:'it has characters that are not allowed', html:'it contains a link or code', links:'a move in the text is not legal here' };
  var DZ_WHY = { engine:'Stockfish stopped', larry:'Larry did not answer', claude:'Claude did not answer', checks:'the review did not pass the Mac\u2019s checks', lichess:'Lichess did not take it', game:'the Mac could not find the game' };
  var DZ_RV_RE = /^[\n -~\u00c0-\u024f\u00b7\u00b1\u00bc-\u00be\u2010-\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u2192\u2212\u2264\u2265]*$/;
  var DZ_TLD = /[a-z0-9-]\.(?:com|org|net|io|ai|app|co|dev|gg|tv|me|info|biz|xyz|ly|us|uk|edu|gov|link|site|online|shop|be)\b/i;
  function dzNo(code, more){ return { ok:false, code, say:DZ_SAY[code]+(more ? ': '+more : '') }; }
  function dzInt(v, a, b){ return Number.isInteger(v) && v >= a && v <= b; }
  function dzRef(r){ return Array.isArray(r) && r.length >= 2 && r.length <= 13 && dzInt(r[0], 0, 3000) && r.every((u, i)=> !i || (typeof u==='string' && DZ_U.test(u))); }
  function dzCode(s){          // is there a link or code in it
    return /<[a-z\/!]/i.test(s) || /&#?\w{1,12};/.test(s) || /\]\(|!\[|```|~~~/.test(s) || /:\/\/|www\.|mailto:|javascript:/i.test(s)
      || DZ_TLD.test(s.replace(/\b(?:chess\.com|lichess\.org)\b(?![\/\w])/gi, ' '));
  }
  // a decoded packet into a fresh object, field by field: { P } as kept (P.bad: refused here already), or null: not ours
  function dzForm(R, rec){
    if(!R || typeof R!=='object' || Array.isArray(R) || R.v!==1 || R.id!==rec.id || R.x!==rec.x) return null;
    const P = { id:rec.id, x:rec.x, h:rec.h, ac:'', me:'', n:0, mv:'', sum:'', pk:'', en:'', at:0, rq:0, rv:'', mk:{ l:[], c:[], m:[], b:[], k:[], q:[], o:[], t:[], h:[] }, bad:null };
    const str = (v, re)=> typeof v==='string' && re.test(v);
    if(str(R.ac, /^[a-z0-9_-]{2,30}$/)) P.ac = R.ac;
    const M = R.mk, F = ['l', 'c', 'm', 'b', 'k', 'q', 'o', 't', 'h'];
    const mi = R.pk==='mine', tc = R.pk==='tactics', th = R.pk==='theirs' || mi || tc, lf = tc ? 't' : mi ? 'k' : 'o';          // letters alone, no review: of theirs (the Theirs backfill, 2026-11-26: only o, mark v=2
    // and only then) or of yours (the Mine backfill, 2026-11-27: only k with their squares q, mark v=3 and only then: older builds read v=3 as newer); tactics
    // alone (the nightly tactics pass, 2026-12-01: only t, mark v=4 and only then; the door counts them, 8 at most)
    if(typeof R.rv==='string' && (th ? R.rv!=='' : (R.rv.length < 200 || R.rv.length > GN_MAX))) P.bad = dzNo(th ? 'form' : 'size');
    try{ if(JSON.stringify(M).length > DZ_SLOTS) P.bad = dzNo('size'); }catch(e){ P.bad = dzNo('form'); }
    const note = (s)=> s===undefined || typeof s==='string';
    const okRow = {
      l:x=> dzRef(x), h:x=> x.length===2 && dzRef(x[0]) && typeof x[1]==='string', c:x=> x.length===2 && (dzInt(x[0], 1, 3000) || dzRef(x[0])) && typeof x[1]==='string' && !!x[1].trim(),
      m:x=> x.length===3 && dzInt(x[0], 0, 3000) && /^(?:[A-Z][a-h][1-8][a-h][1-8](?: (?=[A-Z])|$))*$/.test(x[1]) && /^(?:[A-Z][a-h][1-8](?: (?=[A-Z])|$))*$/.test(x[2]) && !!(x[1] || x[2]),
      b:x=> x.length===2 && dzInt(x[0], 1, 3000) && typeof x[1]==='string' && x[1].length===1, k:x=> x.length <= 3 && dzInt(x[0], 1, 3000) && typeof x[1]==='string' && note(x[2]),
      q:x=> x.length===3 && dzInt(x[0], 1, 3000) && typeof x[1]==='string' && typeof x[2]==='string', o:x=> x.length <= 5 && dzInt(x[0], 1, 3000) && typeof x[1]==='string' && x.slice(2).every(note),
      t:x=> x.length >= 6 && x.length <= 8 && (dzInt(x[0], 1, 3000) || (Array.isArray(x[0]) && x[0].length <= 6 && x[0].every(p=> dzInt(p, 1, 3000)))) && x.slice(1).every(s=> typeof s==='string') };
    const ok = !P.bad && !!P.ac && (R.me==='w' || R.me==='b') && dzInt(R.n, 1, 600) && str(R.mv, /^[a-h][1-8][a-h][1-8][qrbn]?(?: [a-h][1-8][a-h][1-8][qrbn]?)*$/) && R.mv.split(' ').length===R.n
      && str(R.s, /^[0-9a-f]{8}$/) && gnFnv(R.mv)===R.s && (R.pk==='light' || R.pk==='deep' || th) && (rec.v===4)===tc && (rec.v===3)===mi && (rec.v===2)===(th && !mi && !tc) && str(R.en, /^[\x20-\x7e]{1,40}$/) && !dzCode(R.en) && dzInt(R.at, 1, 1e14) && (R.rq==null || dzInt(R.rq, 0, 1e14)) && !(th && R.rq) && typeof R.rv==='string'
      && !!M && typeof M==='object' && !Array.isArray(M) && Object.keys(M).every(f=> F.indexOf(f) >= 0)
      && F.every(f=> M[f]===undefined || (Array.isArray(M[f]) && M[f].length <= 200 && M[f].every(x=> Array.isArray(x) && okRow[f](x))))
      && (!th || (Array.isArray(M[lf]) && M[lf].length > 0 && F.every(f=> f===lf || (mi && f==='q') || !M[f] || !M[f].length)));
    if(!ok){ if(!P.bad) P.bad = dzNo('form'); return { P }; }
    P.me = R.me; P.n = R.n; P.mv = R.mv; P.sum = R.s; P.pk = R.pk; P.en = R.en; P.at = R.at; P.rq = R.rq || 0; P.rv = R.rv;
    F.forEach(f=>{ P.mk[f] = (M[f] || []).map(x=> x.map(y=> Array.isArray(y) ? y.slice() : y)); });
    return { P };
  }
  function dzLab(p, s){ return Math.ceil(p/2)+(p % 2 ? '. ' : '...')+s; }
  // the rest, with the game (g) and the review's text (rv): yields between its steps, returns { ok, code, say }
  function* dzDoorGen(P, rv, g){
    const D = P.mk, J = JSON.stringify, bad = dzNo, me = ghMyColor(g, dzMe(g))==='white' ? 'w' : 'b';
    const th = dzLet(P);
    if(th ? !!rv : !rv) return bad('form');
    if(!ghIsStd(g) || (typeof g.initialFen==='string' && g.initialFen.trim()) || ghVsComputer(g) || me!==P.me) return bad('game');
    if(!g.status || ['created', 'started', 'aborted', 'noStart'].indexOf(String(g.status)) >= 0 || P.at < hraEnd(g) - 300e3 || P.at > Date.now() + 86400e3) return bad('live');
    const toks = String(g.moves || '').trim().split(/\s+/), root = { state:pzStartPosition(), off:0, children:[], main:true, uci:'' }, main = [];
    const T = { root, main };
    if(toks.length!==P.n) return bad('moves');
    for(let i = 0; i < toks.length; i++){
      const at = i ? main[i-1] : root, mv = rpSanToMove(at.state, toks[i]);
      if(!mv) return bad('moves');
      const n = { state:pzApplyMoveRaw(at.state, mv), off:0, children:[], main:true, uci:hvUci(mv) };
      at.children.push(n); main.push(n);
      if(i % 3===2) yield;
    }
    if(main.map(n=> n.uci).join(' ')!==P.mv) return bad('moves');
    const N = P.n, pos = (p)=> p ? main[p-1].state : root.state;
    // plies
    const plies = [].concat(D.c, D.b, D.k, D.q, D.o).map(x=> x[0]).concat(D.t.flatMap(x=> x[0]));
    if(plies.some(p=> !Array.isArray(p) && p > N) || D.m.some(x=> x[0] > N) || D.l.some(L=> L[0] > N - 1) || D.c.concat(D.h).some(x=> Array.isArray(x[0]) && x[0][0] > N - 1)) return bad('ply');
    // side lines
    for(const L of D.l){
      let st = pos(L[0]);
      if(L[1]===main[L[0]].uci) return bad('line', dzLab(L[0] + 1, L[1]));
      for(let i = 1; i < L.length; i++){
        let r = null;
        try{ r = pzApplyUCI(st, L[i]); }catch(e){ r = null; }
        if(!r || !r.move) return bad('line', dzLab(L[0] + i, L[i]));
        st = r.next;
        yield;
      }
    }
    const on = (r)=> D.l.some(L=> dzPre(r, L));
    if(D.c.some(x=> Array.isArray(x[0]) && !on(x[0])) || D.h.some(x=> x[0].length!==2 || !on(x[0]))) return bad('line');
    // marks: exactly as Chess Arcade writes them, a slot once, yours on your moves and theirs on theirs
    const once = (a)=> new Set(a).size===a.length, side = (p)=> p % 2 ? 'w' : 'b', them = P.me==='w' ? 'b' : 'w';
    const tl = gnTacList({ t:D.t });
    if(!once(D.l.map(dzRk)) || D.l.some((a, i)=> D.l.some((b, j)=> i!==j && dzPre(a, b))) || !once(D.c.map(x=> dzRk(x[0]))) || !once(D.m.map(x=> x[0])) || !once(D.b.map(x=> x[0])) || !once(D.h.map(x=> dzRk(x[0])))
      || D.m.some(x=> !once(dzToks(x[1]).map(t=> t.slice(1))) || !once(dzToks(x[2]).map(t=> t.slice(1))))
      || J(gnClampList({ k:D.k }))!==J(D.k) || J(gnClampSqList({ k:D.k, q:D.q }))!==J(D.q) || J(gnClampOList({ k:D.k, o:D.o }).map(gnClampORow))!==J(D.o)
      || tl.none || J(gnTacRows(tl.list, false))!==J(D.t)
      || D.o.some(x=> D.o.some(y=> y[0]===x[0] && (y[3] || '')!==(x[3] || ''))) || D.k.some(x=> side(x[0])!==P.me) || D.o.some(x=> side(x[0])!==them) || tl.list.some(c=> c.plies.some(p=> side(p)===c.side))) return bad('marks');
    // codes
    if(D.b.some(x=> !HR_BY_CODE[x[1]] || 'segk'.indexOf(x[1]) >= 0) || D.m.some(x=> dzToks(x[1]).concat(dzToks(x[2])).some(t=> 'ROYGBPW'.indexOf(t.charAt(0)) < 0)) || D.h.some(x=> 'ygbpwr'.indexOf(x[1]) < 0 || x[1].length!==1)
      || D.k.concat(D.o).some(x=> !CLAMP_BY[x[1]]) || tl.list.some(c=> c.out==='e' ? c.plies[c.plies.length - 1]!==N : c.plies[c.plies.length - 1]===N)) return bad('codes');
    // squares, and a tactic's moves from its position
    if(D.m.some(x=> dzToks(x[1]).some(t=> t.slice(1, 3)===t.slice(3)))) return bad('squares');
    for(const c of tl.list){
      let st = pos(c.plies[0]);
      for(const a of c.arrows){
        let r = null;
        try{ r = pzApplyUCI(st, a.join('')); }catch(e){ r = null; }
        if(!r || !r.move) return bad('squares');
        st = r.next;
        yield;
      }
    }
    const nA = D.m.map(x=> dzToks(x[1]).length), nQ = D.m.map(x=> dzToks(x[2]).length), sum = (a)=> a.reduce((x, y)=> x + y, 0);
    if(D.c.length > 20 || nA.some(x=> x > 3) || nQ.some(x=> x > 4) || sum(nA) + sum(nQ) > 40 || D.b.length > 20 || D.k.length + D.o.length > 60 || D.t.length > 8 || D.l.length > 10) return bad('count');          // (CLAMP letters, Mine + Theirs together: up to 60, was 20; the user, 2026-11-30)
    // the words
    const com = D.c.map(x=> x[1]), notes = D.k.concat(D.o).map(x=> x[2] || '').concat(tl.list.map(c=> c.note)).filter(Boolean), all = com.concat(notes);
    if(!DZ_RV_RE.test(rv) || rv!==hvLrNorm(rv) || all.some(s=> !DZ_RV_RE.test(s) || s.indexOf('\n') >= 0) || com.some(s=> s.length > 600 || s!==s.trim()) || D.k.concat(D.o).some(x=> (x[2] || '')!==gnClampNote(x[2] || '')) || D.t.some(x=> (x[6] || '')!==gnTacNote(x[6] || ''))) return bad('text');
    yield;
    if([rv].concat(all).some(dzCode)) return bad('html');
    const L0 = rv.split('\n').map(s=> s.trim()).filter(Boolean);
    if(!th && (!L0.length || /^\*\*White:\*\*/.test(L0[0]) || !L0.some(s=> /^\*\*White:\*\* \S/.test(s)))) return bad('form');
    // every move written is legal from this game, to its line's last, by the very reading that makes the links
    const box = document.createElement('div');
    hvLrBlocks(box, rv);
    yield;
    const texts = [[...box.children].map(b=> hvMvText(b).text)].concat(all.map(s=> [s]));
    for(const blocks of texts){
      let prev = null;
      for(const t of blocks){
        if(!/\d/.test(t)) continue;
        for(const seq of hvMvScan(t)){
          const W = yield* dzResolve(seq, prev, T), own = W.length - (W.skip || 0);
          if(own < seq.toks.length){ const tk = seq.toks[Math.max(0, own)]; return bad('links', dzLab(tk.ply + 1, tk.san)); }
          prev = hvMvPrev(W, prev);
          yield;
        }
      }
    }
    return { ok:true, code:'', say:'' };
  }
  // hvMvResolve on the game alone (no side lines of anyone's), a move at a time
  function* dzWalk(seq, node){
    const path = [];
    for(const tk of seq.toks){
      const f = hvMvFind(node.state, tk.san);
      yield;
      if(!f) break;
      const uci = hvUci(f.move), child = node.children.find(c=> c.uci===uci) || null;
      path.push({ tk, from:node, move:f.move, main:!!(child && child.main) });
      node = child || { state:f.next, children:[], stand:true };
    }
    path.end = node;
    return path;
  }
  function* dzResolve(seq, prev, T){
    if(prev && prev.ply===seq.toks[0].ply && prev.path.some(x=> !x.main)){
      const more = yield* dzWalk(seq, prev.path.end);
      if(more.length){ const path = prev.path.concat(more); path.skip = prev.path.length; path.end = more.end; return path; }
    }
    const base = seq.toks[0].ply - (T.root.off || 0);
    if(base < 0 || base > T.main.length) return [];
    return yield* dzWalk(seq, base===0 ? T.root : T.main[base-1]);
  }
  // one packet at a time, in slices of 8 ms
  function dzDoorSoon(ms){ if(DZ.doorT || DZ.door) return; DZ.doorT = setTimeout(()=>{ DZ.doorT = 0; dzDoorRun(); }, ms==null ? 30 : ms); }
  async function dzDoorRun(){
    if(DZ.door || !dzOn()) return;
    let P = null, g = null;
    const want = (id)=>{ const p = DZ.p.get(id), x = p && !p.bad && p.ac===DZ.user && !(DZ.hold.get(id) > Date.now()) ? dzGame(id) : null; return x && String(x.moves || '').trim() && (x._me || dzMe(x)) && !(p.door && p.door.v===DZ_DOOR && p.door.sg===dzSg(x)) ? [p, x] : null; };
    const S = HV_STATE, w0 = S && S.game && S.game.id ? want(String(S.game.id)) : null;          // the game on the board first
    if(w0) [P, g] = w0;
    else for(const id of [...DZ.dq]){
      const w = want(id), p = DZ.p.get(id);
      if(w){ [P, g] = w; break; }
      if(!p || p.bad || p.ac!==DZ.user || (p.door && p.door.v===DZ_DOOR)) DZ.dq.delete(id);          // (one whose game isn't loaded here waits)
    }
    if(!P) return;
    DZ.dq.delete(P.id);
    DZ.door = P;
    const sg = dzSg(g);
    let r = null;
    try{
      const rv = dzLet(P) ? '' : await dzRv(P);
      if(!rv && !dzLet(P)){          // its text isn't to be had just now: that's no verdict. Again in a while, the third time from Lichess
        DZ.door = null;
        const n = P.norv = (P.norv || 0) + 1;
        DZ.hold.set(P.id, Date.now() + 4000);
        if(DZ.p.get(P.id)===P){
          if(n < 3){ DZ.dq.add(P.id); dzDoorSoon(4100); }
          else { DZ.p.delete(P.id); DZ.n = DZ.p.size; if(DZ.m && P.s) delete DZ.m.full[P.s]; dzArrived(); }
        }
        return;
      }
      delete P.norv;
      const it = dzDoorGen(P, rv, g);
      for(;;){
        const t0 = performance.now();
        let x = null;
        do { x = it.next(); } while(!x.done && performance.now() - t0 < 8);
        if(x.done){ r = x.value; break; }
        await pdbNap(0);
      }
    }catch(e){ r = dzNo('form'); try{ console.warn('Larry-Duet door', e); }catch(e2){} }
    DZ.door = null;
    if(DZ.p.get(P.id)===P){
      P.door = { v:DZ_DOOR, sg, ok:!!r.ok, code:r.code, say:r.say };
      dzPut([P]);
      dzArrived();
      if(P.door.ok) dzSyncSoon();          // passed: added in the next notes sync (dzApplyDue)
    }
    dzDoorSoon(60);
  }

  // ---- kept on this device (IndexedDB: p packets, r their reviews' text, m the state) ----
  function dzIdb(){
    return DZ.db || (DZ.db = new Promise(res=>{
      try{
        const q = indexedDB.open(DZ_DBN, 1);
        q.onupgradeneeded = ()=>{ ['p', 'r', 'm'].forEach(s=>{ try{ q.result.createObjectStore(s, { keyPath:'k' }); }catch(e){} }); };
        q.onsuccess = ()=>{ const db = q.result; db.onversionchange = ()=>{ try{ db.close(); }catch(e){} DZ.nodb = true; DZ.db = Promise.resolve(null); }; db.onclose = ()=>{ DZ.db = null; }; DZ.nodb = false; res(db); };
        q.onerror = q.onblocked = ()=>{ DZ.nodb = true; res(null); };
      }catch(e){ DZ.nodb = true; res(null); }
    }));
  }
  // what a database answers within 8 s, else `none` (iOS Safari's sometimes never does): then memory alone, and nothing waits that long again
  function dzIn8(p, none){
    let done = false;
    return Promise.race([p.then(v=>{ done = true; DZ.slow = false; return v; }), pdbNap(DZ.slow ? 250 : 8000).then(()=>{ if(!done){ DZ.slow = true; DZ.nodb = true; } return none; })]);
  }
  function dzStore(s, recs){
    if(!recs.length) return Promise.resolve(false);
    return dzIn8(dzIdb().then(db=> new Promise(res=>{
      if(!db) return res(false);
      try{
        const t = db.transaction(s, 'readwrite'), o = t.objectStore(s);
        t.oncomplete = ()=> res(true); t.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} }; t.onabort = ()=>{ DZ.nodb = true; res(false); };
        recs.forEach(r=> o.put(r));
      }catch(e){ DZ.db = null; res(false); }
    })), false);
  }
  function dzKey(id){ return DZ.user+'/'+id; }
  function dzPut(list){
    if(!DZ.user) return;
    // (letters of theirs alone kept with their marks as mt, mk none: an older build's dzKept refuses them and reads the chapter as
    // "newer", instead of waiting for a review that never comes, a sync every 15 s: the Theirs fix round, 2026-11-26)
    dzStore('p', list.map(P=>{ const r = Object.assign({ k:dzKey(P.id), o:DZ.user }, P); delete r.rv; if(dzLet(P)){ r.mt = r.mk; r.mk = null; } return r; })).then(ok=>{ if(ok && DZ.bc) try{ DZ.bc.postMessage({ ids:list.map(P=> P.id), o:DZ.user }); }catch(e){} });
  }
  async function dzRv(P){          // a packet's review: in memory while it can't be kept, else read when it's wanted
    if(dzLet(P)) return '';          // (none: letters alone, of theirs or of yours)
    const m = DZ.rv.get(P.id);
    if(m && m.x===P.x) return m.rv;
    const r = await dzIn8(dzIdb().then(db=> !db ? null : new Promise(res=>{ try{ const q = db.transaction('r').objectStore('r').get(dzKey(P.id)); q.onsuccess = ()=> res(q.result || null); q.onerror = ()=> res(null); }catch(e){ res(null); } })), null);
    const rv = r && r.x===P.x && typeof r.rv==='string' ? r.rv : '';
    if(rv) dzRvMem(P, rv);
    return rv;
  }
  function dzRvMem(P, rv){ DZ.rv.delete(P.id); DZ.rv.set(P.id, { x:P.x, rv }); if(!DZ.nodb) while(DZ.rv.size > 16) DZ.rv.delete(DZ.rv.keys().next().value); }          // (a night's games added in one sync)
  function dzKept(r){
    if(r && dzLet(r) && r.mk===null && r.mt && typeof r.mt==='object' && !Array.isArray(r.mt)) r = Object.assign({}, r, { mk:r.mt });          // (letters of theirs alone: dzPut)
    if(!r || !DZ_ID.test(String(r.id || '')) || !Number.isFinite(r.x) || !r.mk || typeof r.mk!=='object' || typeof r.mv!=='string' || (!r.bad && ['l', 'c', 'm', 'b', 'k', 'q', 'o', 't', 'h'].some(f=> !Array.isArray(r.mk[f])))) return null;
    const P = Object.assign({}, r);
    delete P.k; delete P.o; delete P.rv; delete P.mt;
    return P;
  }
  // a review of Larry-Duet's this device holds for a game (refused ones aside): letters of theirs alone for that game never take its
  // place here; they are held beside it, in memory (DZ.th), so its line and Undo stay the review's (the Theirs fix round)
  function dzHolder(cur){ return !!cur && !dzLet(cur) && !cur.bad && cur.ac===DZ.user && !(cur.door && !cur.door.ok); }
  function dzHoldTh(P, cur){
    if(!P || !dzLet(P) || !dzHolder(cur) || !(P.x > cur.x)) return false;
    const w = DZ.th.get(P.id);
    if(!w || w.x < P.x) DZ.th.set(P.id, { x:P.x, s:P.s || '', pk:P.pk });          // (pk: which letters are held, for the line's words)
    return true;
  }
  function dzThHeld(gid, P){ const w = DZ.th.get(gid); return !!w && !!P && dzHolder(P) && w.x > P.x; }
  function dzCleanM(o){
    const M = { k:'state', user:'', tk:'', luser:'', listAt:0, desk:[], parts:[], full:{}, noHb:0, seen:0, hb:null, pz:null };
    if(!o || typeof o!=='object') return M;
    if(typeof o.user==='string') M.user = o.user.slice(0, 40);
    if(/^[0-9a-f]{8}$/.test(String(o.tk || ''))) M.tk = o.tk;
    if(typeof o.luser==='string') M.luser = o.luser.slice(0, 40);
    ['listAt', 'noHb', 'seen'].forEach(f=>{ if(Number.isFinite(o[f]) && o[f] > 0 && o[f] <= Date.now()) M[f] = o[f]; });
    if(Array.isArray(o.desk)) M.desk = o.desk.filter(x=> DZ_SID.test(String(x))).slice(0, 2);
    if(Array.isArray(o.parts)) M.parts = o.parts.filter(x=> x && DZ_SID.test(String(x.id)) && dzInt(x.part, 1, 999)).map(x=> ({ id:x.id, part:x.part })).slice(0, 200);
    if(o.full && typeof o.full==='object') Object.keys(o.full).forEach(s=>{ if(DZ_SID.test(s)) M.full[s] = String(o.full[s]).slice(0, 40); });
    if(o.hb && typeof o.hb==='object') M.hb = dzHbClean(o.hb);
    if(o.pz && typeof o.pz==='object' && dzInt(o.pz.at, 1, 1e14) && (o.pz.on===0 || o.pz.on===1)){ M.pz = { at:o.pz.at, on:o.pz.on }; if(o.pz.me===1) M.pz.me = 1; }          // (me: this device wrote it, dzPause)
    return M;
  }
  function dzSaveM(){ if(DZ.m) dzStore('m', [JSON.parse(JSON.stringify(DZ.m))]); }
  async function dzOwner(user){
    if(DZ.m && user && DZ.m.user!==user){ DZ.m.hb = null; DZ.m.pz = null; DZ.m.full = {}; DZ.m.seen = 0; DZ.m.noHb = 0; DZ.pzLater = null; }          // another account's check-in and reads (and its flip waiting for a game's end)
    DZ.dq.clear();
    DZ.user = user; DZ.p = new Map(); DZ.th.clear(); DZ.rv.clear(); DZ.res.clear(); DZ.lv.clear(); DZ.newer.clear(); DZ.n = 0; DZ.ver++;
    if(!user) return;
    const all = DZ.db ? await dzIn8(dzIdb().then(db=> db ? hrsAll(db, 'p') : []), []) : [];          // (none opened: nothing was ever kept)
    if(DZ.user===user) all.forEach(r=>{ if(r && r.o===user && r.k===user+'/'+r.id){ const P = dzKept(r); if(P){ DZ.p.set(P.id, P); if(!P.bad && !(P.door && P.door.v===DZ_DOOR)) DZ.dq.add(P.id); } } });
    if(DZ.user!==user) return;
    DZ.n = DZ.p.size; DZ.ver++;
  }

  // ---- the records on Lichess ----
  function dzChapters(text){
    const out = [];
    String(text || '').replace(/\r\n/g, '\n').trim().split(/\n\n(?=\[)/).forEach(game=>{
      const u = /\[ChapterURL "[^"]*\/study\/(\w{8})\/(\w{8})"\]/.exec(game), nm = /\[ChapterName "([^"]*)"\]/.exec(game);
      if(u) out.push({ s:u[1], c:u[2], name:nm ? nm[1] : '', body:game.replace(/^\[.*\][ \t]*$/gm, '') });
    });
    return out;
  }
  // whole records of one marker word in a chapter: [{ v, id, x, h, d }], its parts by their own numbers, whatever order they come in
  function dzMarks(body, word){
    const G = new Map(), out = [], b = String(body || '');
    if(b.length > 40000) return out;          // (a chapter of ours is at most 22,000: nothing longer is even looked through)
    for(const m of b.matchAll(new RegExp('\\b'+word+'\\s+((?:[a-z]+=\\S*\\s+)*?)end=1(?![^\\s}])', 'g'))){
      const kv = {};
      m[1].trim().split(/\s+/).forEach(p=>{ const i = p.indexOf('='); if(i > 0) kv[p.slice(0, i)] = p.slice(i + 1); });
      const pm = /^([1-6])\/([1-6])$/.exec(kv.p || '');
      if(!pm || !/^\d{1,3}$/.test(kv.v || '') || !/^\d{1,15}$/.test(kv.x || '') || !/^[0-9a-f]{8}$/.test(kv.h || '') || !/^\d{1,5}$/.test(kv.n || '') || (kv.d || '').length > DZ_PART) continue;
      const key = [kv.v, kv.id || '', kv.x, kv.h, kv.n, pm[2]].join('|');
      if(!G.has(key)) G.set(key, { v:+kv.v, id:kv.id || '', x:+kv.x, h:kv.h, n:+kv.n, k:+pm[2], parts:{} });
      G.get(key).parts[+pm[1]] = kv.d || '';
    }
    G.forEach(g=>{
      let d = '';
      for(let i = 1; i <= g.k; i++){ if(g.parts[i]==null) return; d += g.parts[i]; }
      if(Object.keys(g.parts).length!==g.k || d.length!==g.n || d.length > DZ_MAX || gnFnv(d)!==g.h) return;          // damaged: never used
      out.push({ v:g.v, id:g.id, x:g.x, h:g.h, d });
    });
    return out;
  }
  // base64url of gzip of the JSON, no more than DZ_RAW bytes of it; null when it isn't
  async function dzInflate(d){
    if(!/^[A-Za-z0-9_-]{20,}$/.test(d) || typeof DecompressionStream!=='function') return null;
    try{
      const u = Uint8Array.from(atob(d.replace(/-/g, '+').replace(/_/g, '/')), c=> c.charCodeAt(0)), ds = new DecompressionStream('gzip'), w = ds.writable.getWriter(), r = ds.readable.getReader(), parts = [];
      w.write(u).catch(()=>{}); w.close().catch(()=>{});
      let n = 0;
      for(;;){
        const x = await r.read();
        if(x.done) break;
        n += x.value.length;
        if(n > DZ_RAW){ r.cancel().catch(()=>{}); return null; }
        parts.push(x.value);
      }
      const b = new Uint8Array(n);
      let at = 0;
      parts.forEach(p=>{ b.set(p, at); at += p.length; });
      return JSON.parse(new TextDecoder('utf-8', { fatal:true }).decode(b));
    }catch(e){ return null; }
  }
  // a chapter's packet, newest usable; taken in when it's newer than the one here. 1: taken, 0: nothing new, -1: none usable
  async function dzTake(ch){
    let best = null;
    const L = dzMarks(ch.body, 'dzp').filter(r=> DZ_ID.test(r.id)).sort((a, b)=> b.x - a.x);
    for(const rec of L){
      const cur = DZ.p.get(rec.id);
      if(rec.v!==1 && rec.v!==2 && rec.v!==3 && rec.v!==4){ if(!cur || cur.x < rec.x) DZ.newer.set(rec.id, rec.x); continue; }          // a build that knows more reads it (2: letters of theirs alone, no review: pk 'theirs', 2026-11-26; 3: letters of yours alone, pk 'mine', 2026-11-27; 4: tactics alone, pk 'tactics', 2026-12-01)
      if(cur && (cur.x > rec.x || (cur.x===rec.x && (cur.c || '') <= ch.c))) return 0;
      const R = await dzInflate(rec.d), F = R ? dzForm(R, rec) : null;
      if(F){ best = F.P; break; }
    }
    if(!best) return -1;
    const cur = DZ.p.get(best.id);
    if(cur && (cur.x > best.x || (cur.x===best.x && (cur.c || '') <= ch.c))) return 0;
    if(dzLet(best) && dzHolder(cur) && best.x > cur.x){ const w = DZ.th.get(best.id); best.s = ch.s; dzHoldTh(best, cur); return w && w.x >= best.x ? 0 : 1; }          // (held beside the review: dzHolder)
    { const w = DZ.th.get(best.id); if(w && w.x <= best.x) DZ.th.delete(best.id); }
    DZ.hold.delete(best.id);
    best.s = ch.s; best.c = ch.c; best.got = Date.now(); best.nok = 0; best.door = null;
    if(cur && cur.nok) best.nok = 1;          // a newer one of a game whose notes were read before its first: what arrives since re-tests it all the same
    if(cur && cur.x===best.x && cur.h===best.h){ best.door = cur.door; best.got = cur.got; }          // the same one, from another chapter
    const rv = best.rv;
    delete best.rv;
    dzRvMem(best, rv);
    const user = DZ.user;
    await dzStore('r', [{ k:dzKey(best.id), x:best.x, rv }]);          // its text first: a packet never stands without it
    if(DZ.user!==user) return 0;
    DZ.p.set(best.id, best);
    DZ.n = DZ.p.size;
    DZ.dq.add(best.id);
    const nw = DZ.newer.get(best.id);
    if(nw && nw <= best.x) DZ.newer.delete(best.id);
    dzPut([best]);
    return 1;
  }
  // a check-in. cv >= 1 (phase 3, 2026-11-29; ~/duet-work/phase3/CONTRACT.md 1): a Mac that knows the automatic reviews: its line holds
  // queued games too, each entry [gid, state, ms, code, pk], and it says why it is paused (pr), until when (pu), the newest pause
  // switch it obeyed (pz) and the 3 AM letters window (nw). Without cv: the entries and fields of before, exactly
  function dzHbClean(o){
    if(!o || typeof o!=='object' || o.v!==1 || !dzInt(o.at, 1, 1e14)) return null;
    const ok = (a, n)=> Array.isArray(a) ? a.filter(Array.isArray).slice(0, n) : [], own = (k)=> typeof k==='string' && Object.prototype.hasOwnProperty.call(DZ_WHY, k);
    const cv = dzInt(o.cv, 1, 999) ? o.cv : 0, QS = cv ? ['asked', 'queued', 'working', 'failed', 'done'] : ['asked', 'working', 'failed', 'done'];
    const h = { v:1, at:o.at, st:['idle', 'working', 'paused'].indexOf(o.st) >= 0 ? o.st : 'idle', g:DZ_ID.test(String(o.g || '')) ? String(o.g) : '', since:dzInt(o.since, 0, 1e14) ? o.since : 0,
      q:ok(o.q, 20).filter(x=> DZ_ID.test(String(x[0])) && QS.indexOf(x[1]) >= 0 && dzInt(x[2], 0, 1e14)).map(x=> cv ? [x[0], x[1], x[2], own(x[3]) || x[3]==='cap' ? x[3] : '', x[4]==='light' || x[4]==='deep' ? x[4] : ''] : [x[0], x[1], x[2], own(x[3]) ? x[3] : '']),
      d:ok(o.d, 30).filter(x=> DZ_ID.test(String(x[0])) && dzInt(x[1], 1, 1e15) && DZ_SID.test(String(x[2])) && DZ_SID.test(String(x[3]))).map(x=> x.slice(0, 4)),
      parts:ok(o.parts, 200).filter(x=> DZ_SID.test(String(x[0])) && dzInt(x[1], 0, 64) && dzInt(x[2], 0, 1e15)).map(x=> x.slice(0, 3)) };
    if(cv){
      const two = (a, f)=> Array.isArray(a) && dzInt(a[0], 0, 1e14) && f(a[1]) ? [a[0], a[1]] : [0, 0];
      h.cv = cv;
      h.pr = h.st==='paused' && /^[a-z-]{1,16}$/.test(String(o.pr || '')) ? String(o.pr) : '';
      h.pu = dzInt(o.pu, 0, 1e14) ? o.pu : 0;
      h.pz = two(o.pz, (v)=> v===0 || v===1);
      h.nw = two(o.nw, (v)=> dzInt(v, 0, 1e14) && v >= (Array.isArray(o.nw) ? o.nw[0] : 0));
    }
    return h;
  }
  // the pause switch's chapter (pz-mac, written by dzPause): { at, on } or null (CONTRACT 3)
  function dzPzRead(ch){
    const m = ch.name==='pz-mac' && ch.body.length < 4000 && /\bduet-pause v=1 on=([01]) at=(\d{1,15}) by=([a-z0-9]{1,12}) h=([0-9a-f]{8}) end=1/.exec(ch.body);
    return m && gnFnv('pause|'+m[1]+'|'+m[2])===m[4] && Number(m[2]) <= Date.now() + 600e3 ? { at:Number(m[2]), on:Number(m[1]) } : null;
  }
  function dzDeskRead(chs){
    let hb = null, pz = null;
    const rq = new Map();
    chs.forEach(ch=>{
      const z = dzPzRead(ch);
      if(z && (!pz || z.at > pz.at)) pz = z;
      dzMarks(ch.body, 'dzh').forEach(r=>{
        if(r.v!==1) return;
        let o = null;
        try{ o = dzHbClean(JSON.parse(decodeURIComponent(r.d.replace(/\+/g, ' ')))); }catch(e){ o = null; }
        if(o && (!hb || o.at > hb.at)) hb = o;
      });
      const m = ch.body.length < 4000 && /\bduet-request v=1 id=(\S+) at=(\d{1,15}) pk=(light|deep) by=([a-z0-9]{1,12}) h=([0-9a-f]{8}) end=1/.exec(ch.body);
      if(m && DZ_ID.test(m[1]) && gnFnv(m[1]+'|'+m[2]+'|'+m[3])===m[5] && Number(m[2]) <= Date.now() + 86400e3){ const c = rq.get(m[1]); if(!c || c.at < Number(m[2])) rq.set(m[1], { at:Number(m[2]), pk:m[3] }); }
    });
    return { hb, rq, pz };
  }

  // ---- reading: only with Game History or a game's review on screen, one request at a time, never while a game is on ----
  function dzOthers(){ return !!(gnSyncRunning || spSyncRunning || ghFetching || HRS_REQ); }
  function dzOnScreen(){
    if(document.hidden) return false;
    if(currentView==='history') return true;
    const S = HV_STATE;
    return currentView==='play-history' && !!S && !!S.game && !S.game._puzzle && !S.game._practice && !S.game._model;
  }
  function dzErr(msg, f){ const e = new Error(msg); Object.assign(e, f || {}); return e; }
  async function dzCall(path, opts){
    for(;;){
      for(let i = 0; i < 150 && dzOthers(); i++) await pdbNap(200);
      const gap = DZ.last + DZ_GAP - Date.now();
      if(gap > 0){ await pdbNap(gap); continue; }
      if(dzOthers()) throw dzErr('Lichess is busy', { busy:true });
      break;
    }
    if(Date.now() < spBackoffUntil) throw dzErr('Lichess asked to slow down', { status:429 });
    if(dzTk()!==DZ.run) throw dzErr('the account changed');
    if(dzGameOn()) throw dzErr('a game is on', { busy:true });
    DZ.reads = DZ.reads.filter(t=> t > Date.now() - 3600e3);
    if(DZ.reads.length >= DZ_HOUR) throw dzErr('', { cap:true });
    DZ.reads.push(Date.now());
    DZ.req = true;
    try{ const r = await spApi(path, opts), text = opts && opts.method==='HEAD' ? '' : await hrsText(r); return { ok:r.ok, status:r.status, text }; }
    catch(e){ pdbSlow(e); throw e; }
    finally{ DZ.req = false; DZ.last = Date.now(); }
  }
  function dzSoon(ms, force){
    if(!dzOn() || !getLichessToken()) return;
    const at = Date.now() + Math.max(ms==null ? 1500 : ms, spBackoffUntil - Date.now() + 250);
    if(DZ.timer && dzSoon.at <= at && !force) return;
    clearTimeout(DZ.timer);
    dzSoon.at = at;
    DZ.timer = setTimeout(()=>{ DZ.timer = 0; if(force || dzOnScreen()) dzLook(!!force); }, Math.max(0, at - Date.now()));
  }
  function dzWait(){          // how long until the next look is due
    const S = HV_STATE, id = S && S.game ? String(S.game.id || '') : '', open = currentView==='play-history' && DZ.rq.has(id) && !DZ.p.has(id);
    const last = Math.max(DZ.lookAt, DZ.failAt);
    return !last ? 0 : last + (DZ.failAt > DZ.lookAt ? DZ_FAIL : open ? DZ_OPEN : DZ_TTL) - Date.now();
  }
  function dzShown(){ if(dzOn() && DZ.loaded && getLichessToken() && dzOnScreen()) dzSoon(Math.max(2000, dzWait())); }
  // the account's studies, from a list someone else has just read (gnSync, spSync, hrsList): no request of its own
  function dzList(user, list){
    if(!dzOn() || !DZ.m || !user) return;
    const desk = [], parts = [];
    list.forEach(x=>{
      const nm = x && typeof x.name==='string' ? x.name : '', m = nm.indexOf(DZ_REV)===0 ? /^(?: \((\d{1,3})\))?$/.exec(nm.slice(DZ_REV.length)) : null;
      if(nm===DZ_DESK) desk.push(String(x.id)); else if(m) parts.push({ id:String(x.id), part:m[1] ? Number(m[1]) : 1 });
    });
    const M = DZ.m, was = JSON.stringify([M.luser, M.desk, M.parts]);
    const u = String(user).toLowerCase();
    if(M.luser && M.luser!==u){ M.hb = null; M.pz = null; M.full = {}; M.seen = 0; }
    M.luser = u; M.listAt = Date.now();
    M.desk = desk.sort().slice(0, 2); M.parts = parts.sort((a, b)=> a.part - b.part || (a.id < b.id ? -1 : 1)).slice(0, 200);
    if(JSON.stringify([M.luser, M.desk, M.parts])!==was){ if(M.desk.length || M.parts.length || DZ.db) dzSaveM(); dzRenderSet(); }
    if(M.desk.length || M.parts.length) dzShown();
  }
  async function dzLook(force){
    if(DZ.busy){ if(force) DZ.again = true; return; }
    if(!dzOn() || !DZ.loaded) return;
    if(!getLichessToken()){ dzSet('off'); return; }
    if(DZ.csp || HRS_CSP){ dzSet('csp'); return; }
    if(dzGameOn()){ dzSoon(30000); return; }
    if(!force && dzWait() > 1000){ dzSoon(dzWait()); return; }
    if(Date.now() < spBackoffUntil){ dzSoon(0, force); return; }
    if(!force && !DZ.m.desk.length && !DZ.m.parts.length){ if(DZ.m.listAt) dzSet('none'); return; }          // nothing there: no request of its own, ever (2026-11-26: the notes sync's list finds a study made later, dzList)
    DZ.busy = true;
    const L = navigator.locks, run = ()=> dzLook1(force);
    try{ if(L && typeof L.request==='function') await L.request('wavyChessPrepDuet', { ifAvailable:true }, k=>{ if(!k){ dzSoon(8000, force); return; } return run(); }); else await run(); }
    finally{
      DZ.busy = false;
      if(DZ.again){ DZ.again = false; dzSoon(1500, true); } else if(dzOnScreen()) dzSoon(Math.max(5000, dzWait() + 500));
    }
  }
  async function dzLook1(force){
    const tk = dzTk(), M = DZ.m;
    DZ.run = tk;
    try{
      dzSet('busy');
      for(let i = 0; i < 150 && dzOthers(); i++) await pdbNap(200);
      let info = null;
      DZ.req = true;
      try{ info = await liTokenInfo(); }catch(e){ pdbSlow(e); throw e; }finally{ DZ.req = false; }
      if(dzTk()!==tk) return;
      if(!info){ dzSet('off'); return; }
      if(info.bad){ dzSet('bad'); return; }
      if(!info.scopes.has('study:read')){ dzSet('scope'); return; }
      const user = info.userId;
      if(!user) throw dzErr('couldn\u2019t read your Lichess account');
      if(DZ.user!==user){ await dzOwner(user); dzArrived(); }
      if(M.user!==user || M.tk!==tk){ M.user = user; M.tk = tk; dzSaveM(); }
      if(force || M.luser!==user || Date.now() - M.listAt > DZ_LIST){
        if(force || Date.now() - DZ.boot > DZ_LIST || M.listAt){
          const r = await dzCall('/api/study/by/'+encodeURIComponent(user), { headers:{ Accept:'application/x-ndjson' } });
          if(!r.ok) throw dzErr('couldn\u2019t list your studies ('+r.status+')');
          if(M.luser!==user){ M.full = {}; M.hb = null; M.pz = null; M.seen = 0; }
          dzList(user, r.text.split('\n').map(l=>{ try{ return JSON.parse(l); }catch(e){ return null; } }).filter(x=> x && DZ_SID.test(String(x.id || ''))));
        } else { dzSet(''); return; }
      }
      if(!M.desk.length && !M.parts.length){ DZ.lookAt = Date.now(); dzSet('none'); return; }
      let hb = null, rq = new Map(), news = 0, pz = null;
      for(const s of M.desk.slice()){
        const r = await dzCall('/api/study/'+s+'.pgn?clocks=false&comments=true&variations=false');
        if(r.status===404){ M.desk = M.desk.filter(x=> x!==s); continue; }          // deleted: the next list says
        if(!r.ok) throw dzErr('couldn\u2019t read the study ('+r.status+')');
        const D = dzDeskRead(dzChapters(r.text));
        if(D.hb && (!hb || D.hb.at > hb.at)) hb = D.hb;
        D.rq.forEach((v, k)=>{ const c = rq.get(k); if(!c || c.at < v.at) rq.set(k, v); });
        if(D.pz && (!pz || D.pz.at > pz.at)) pz = D.pz;
      }
      if(hb && (!M.hb || hb.at >= M.hb.at)) M.hb = hb;
      // (the switch: the newest chapter. One this device wrote itself (me) stands for 2 minutes until a read has it, unless the Mac has
      // obeyed a newer one since; one read from another device never stands: the Mac deletes them, 2026-11-30)
      if(M.desk.length){ DZ.rq = rq; if(!(M.pz && M.pz.me===1 && M.pz.at > (pz ? pz.at : 0) && Date.now() - M.pz.at < 120e3 && !(M.hb && M.hb.pz && M.hb.pz[0] > M.pz.at))) M.pz = pz; }
      const H = hb || null, have = (id, x)=>{ const P = DZ.p.get(id), w = DZ.th.get(id); return (!!P && P.x >= x) || (!!w && w.x >= x && dzHolder(P)); };          // (held letters of theirs: read once)
      let want = H ? H.d.filter(x=> !have(x[0], x[1]) && !(DZ.newer.get(x[0]) >= x[1]) && (DZ.badc.get(x[3]+x[1]) || 0) < 2) : [];
      const full = new Set();
      if(want.length > DZ_ONE){ want.forEach(x=> full.add(x[2])); want = []; }
      for(const [id, x, s, c] of want){
        const r = await dzCall('/api/study/'+s+'/'+c+'.pgn?clocks=false&comments=true&variations=false');
        let got = 0;
        if(r.ok) for(const ch of dzChapters(r.text)) if(ch.c===c){ const k = await dzTake(Object.assign(ch, { s })); if(k > 0){ got = 1; news++; } else if(k===0) got = 1; }
        if(!got){ DZ.badc.set(c+x, (DZ.badc.get(c+x) || 0) + 1); full.add(s); }          // its part, with whatever else is in it
      }
      const parts = H ? H.parts.concat([...full].filter(s=> !H.parts.some(p=> p[0]===s)).map(s=> [s, 64, 0])) : Date.now() - M.noHb > 3600e3 ? M.parts.map(p=> [p.id, 64, 0]) : [], held = {};
      DZ.p.forEach(P=>{ if(P.s) held[P.s] = (held[P.s] || 0) + 1; });
      DZ.th.forEach((w, id)=>{ if(w.s && dzHolder(DZ.p.get(id))) held[w.s] = (held[w.s] || 0) + 1; });
      if(!H && parts.length) M.noHb = Date.now();
      const due = parts.filter(p=> !H || (M.full[p[0]]!==p[1]+':'+p[2] && (full.has(p[0]) || (held[p[0]] || 0) < p[1]))).sort((a, b)=> b[2] - a[2]).slice(0, DZ_PARTS);
      for(const [s, n, x] of due){
        const r = await dzCall('/api/study/'+s+'.pgn?clocks=false&comments=true&variations=false');
        if(r.status===404){ M.parts = M.parts.filter(p=> p.id!==s); continue; }
        if(!r.ok) throw dzErr('couldn\u2019t read the study ('+r.status+')');
        const whole = /(?:\*|1-0|0-1|1\/2-1\/2)\s*$/.test(r.text);          // a reply cut off half-way: what it holds counts, and it's read again
        let t0 = performance.now();
        for(const ch of dzChapters(r.text)){
          if((await dzTake(Object.assign(ch, { s }))) > 0) news++;
          if(performance.now() - t0 > 8){ await pdbNap(0); t0 = performance.now(); }
        }
        if(whole && H) M.full[s] = n+':'+x;
      }
      if(dzTk()!==tk || DZ.user!==user) return;
      DZ.lookAt = Date.now(); DZ.failAt = 0;
      M.seen = Date.now();
      dzSaveM();
      dzSet('ok');
      dzArrived();
      if(news && DZ.bc) try{ DZ.bc.postMessage({ look:1, o:user }); }catch(e){}
    }catch(e){
      if(dzTk()!==tk) return;
      DZ.failAt = Date.now();
      if(e && e.message==='no connection') await pdbNap(80);          // the page's policy says so a moment after the refusal
      if(DZ.csp){ dzSet('csp'); }
      else if(e && e.cap) dzSet('cap');
      else if(e && e.busy){ DZ.failAt = 0; dzSet(DZ.lookAt ? 'ok' : ''); dzSoon(6000); }
      else dzSet('error', (e && e.message) || '');
      dzArrived();
    }
  }
