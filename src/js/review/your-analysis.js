  /* ---- Your analysis on the board, kept with the game: comments on moves (right-click a
     move, or press and hold on a touch screen), the side lines you play, and the arrows and
     squares you draw. One record per game, an-<game id> (gnIsAn), saved as you go and synced
     like the game's note; opening the game again puts it all back. ---- */
  var hvAnnTimer = 0, hvAnnBusy = false;
  var HV_COM_MAX = 2000;
  function hvAnnId(){
    const S = HV_STATE, id = S && S.game && S.game.id ? String(S.game.id) : '';
    return S && !S.game._puzzle && !S.game._trq && /^(?:\w{8}|cc-d?\d{1,15})$/.test(id) ? 'an-'+id : '';          // (stage 3 review, L2: a Train it game made from its record, trOwnGame, has none)
  }
  function hvAnnRef(n){ return n.main ? n.ply : hvNodeRef(n).line; }
  function hvNodeFind(r){      // a record's ref on the tree, only a move that is there (hvNodeFromRef plays a line that isn't)
    const S = HV_STATE;
    if(typeof r==='number') return S.main[r-1] || null;
    let n = r[0]===0 ? S.root : S.main[r[0]-1] || null;
    for(let i = 1; n && i < r.length; i++) n = n.children.find(c=> c.uci===r[i]) || null;
    return n;
  }
  function hvAnnNode(r){ return typeof r==='number' ? hvNodeFromRef({ ply:r }) : (Array.isArray(r) ? hvNodeFromRef({ line:r }) : null); }
  // the record: { v:1, l:[side lines' ends, as refs], c:[[ref, comment]], m:[[ref, 'Ge2e4 ...', 'Re4 ...']],
  // b:[[ref, 'x']] } ('' when there's nothing); arrows as shown (the profile's colors) in the diagram codes;
  // b, your badges by their one-letter codes (HR_BADGES): only in a record that has had some (a record
  // without stays as an older build wrote it), and then always, b:[] once they're all off (never ''):
  // a newer copy without b over badges is an older build's (gnAnKeepB), not your edit. k, your CLAMP
  // marks (2026-11-02): [[ply, letter, note?]] on main-line moves of yours, kept the same way (k:[] once
  // they're all off), and q their squares, [[ply, letter, square]] (q:[] the same). A field this build
  // doesn't know (a newer build's) is kept from the record as it came. g, your golden rules: [[ref, 'c'|'l']] (gnGoldList).
  // d (Larry-Duet's, 2026-11-25): kept, with what is still as it wrote it (dzDKept); a record holding only it stays (no tombstone).
  function hvAnnText(noMarks){
    const S = HV_STATE, lines = [], com = [], mk = [], bd = [], hl = [], kd = hvClampListOf(S), qd = hvClampSqOf(S), td = gnTacRows(hvTacListOf(S), !!hvTacRoot(S).tacNone), od = hvClampOListOf(S).map(gnClampORow), zd = (S.tree || S).zKept || [], gd = [], nd = S.main.filter(n=> n.noBadge && !hvOwnBadge(n)).map(n=> n.ply).concat((S.tree || S).noBadgePast || []);
    let P = null;
    try{ P = S.annText ? JSON.parse(S.annText) : null; }catch(e){ P = null; }
    const hadB = !!P && Array.isArray(P.b), hadK = !!P && Array.isArray(P.k), hadQ = !!P && Array.isArray(P.q), hadT = !!P && Array.isArray(P.t), hadH = !!P && Array.isArray(P.h), hadO = !!P && Array.isArray(P.o), hadZ = !!P && Array.isArray(P.z), hadN = !!P && Array.isArray(P.n), hadG = !!P && Array.isArray(P.g), extra = gnAnExtra(P);
    const prof = annoProfile(), dsrc = S.annDj ? { d:S.annDj } : P && 'd' in P ? P : S.annD ? { d:S.annD } : null;          // (S.annD: "Add them to these" with the other version's; S.annDj: one packet's Undo, dzBoxUndo)
    const marks = (n)=>{
      if(noMarks) return;
      const r = hvAnnMarkRow(n, prof);
      if(r) mk.push(r);
    };
    (function walk(n){
      if(n.comment) com.push([hvAnnRef(n), n.comment]);
      if(n.parent && hvOwnBadge(n)) bd.push([hvAnnRef(n), hvOwnBadge(n).code]);
      if(n.parent && !n.main && hvHlInk(n)) hl.push([hvAnnRef(n), n.hl]);
      if(n.parent && hvGoldCom(n)) gd.push([hvAnnRef(n), 'c']);
      if(n.parent && !n.main && n.goldLine) gd.push([hvAnnRef(n), 'l']);
      marks(n);
      // (the Capture Calculator's scratch moves never, nor a letter card link's with nothing of yours: a line it went on from still ends where it did)
      n.children.forEach(c=>{ if(hvScratch(c)) return; if(!c.main && !c.children.some(x=> !hvScratch(x))) lines.push(hvNodeRef(c).line); walk(c); });
    })(S.root);
    ((S.tree || S).goldPast || []).forEach(x=> gd.push(x));
    if(!lines.length && !com.length && !mk.length && !bd.length && !hadB && !kd.length && !hadK && !qd.length && !hadQ && !td.length && !hadT && !hl.length && !hadH && !od.length && !hadO && !zd.length && !hadZ && !nd.length && !hadN && !gd.length && !hadG && !Object.keys(extra).length && !dsrc) return '';
    const A = { v:1, l:lines, c:com, m:mk };
    if(bd.length || hadB) A.b = bd;
    if(kd.length || hadK) A.k = kd;
    if(qd.length || hadQ) A.q = qd;
    if(td.length || hadT) A.t = td;          // your tactics (2026-11-03), t:[] once they're all off
    if(hl.length || hadH) A.h = hl;          // side lines' highlights (2026-11-04), h:[] once they're all off
    if(od.length || hadO) A.o = od;          // their CLAMP slips (2026-11-12), o:[] once they're all off
    if(zd.length || hadZ) A.z = zd;          // (kept as it came)
    if(nd.length || hadN) A.n = nd;          // the moves with no badge (2026-11-24), n:[] once they all show one again
    if(gd.length || hadG) A.g = gd;          // your golden rules (2026-11-24), g:[] once they're all off
    if(dsrc) A.d = dzDKept(dzDeBack(dsrc, S.annDe), A);          // what Larry-Duet wrote (d), with what of it is still as it wrote it
    return JSON.stringify(Object.assign(A, extra));
  }
  // a move's arrows and squares as the record keeps them: [ref, arrows, squares], null for none (the Capture Calculator's
  // start and followed moves while it's on: as they were, hvCalcMarks)
  function hvAnnMarkRow(n, prof){
    const m = hvCalcMarks(n);
    if(!m || !hasMarks(m)) return null;
    const p = m.noProfile ? null : annoResolveColors(m, prof), ar = [], sq = [];
    m.arrows.forEach((a, i)=>{ if(a.from==null || a.to==null || a.from===a.to || ar.length >= 24) return; ar.push(nbCodeOf(p ? p.arrows[i] : a.color)+idxToAlg(a.from)+idxToAlg(a.to)); });
    Object.keys(m.squares).forEach(k=>{ if(sq.length < 32) sq.push(nbCodeOf(p ? p.squares[k] : m.squares[k])+idxToAlg(Number(k))); });
    return ar.length || sq.length ? [hvAnnRef(n), ar.join(' '), sq.join(' ')] : null;
  }
  // A record onto the tree: its side lines, comments, marks, badges and CLAMP marks. mine: this device's
  // comments, marks, badges and CLAMP notes stay, and a different comment from the other version is added
  // under it. lost: the record is this device's own edit that lost to a newer one (the tree is the
  // other's): its badges and CLAMP notes win. CLAMP marks join by move and letter, never taken off here.
  function hvAnnMerge(A, mine, lost){
    if(!A || typeof A!=='object') return;
    hvAnnBusy = true;
    try{
      (Array.isArray(A.l) ? A.l : []).forEach(L=>{ if(Array.isArray(L)) hvNodeFromRef({ line:L }); });
      (Array.isArray(A.c) ? A.c : []).forEach(x=>{
        const n = Array.isArray(x) ? hvAnnNode(x[0]) : null;
        if(!n || typeof x[1]!=='string' || !x[1].trim()) return;
        if(mine && n.comment) n.comment = gnComJoin(n.comment, x[1]);          // (both, whole: they were cut at 2,000 characters together, 2026-12-28)
        else n.comment = x[1];
      });
      (Array.isArray(A.m) ? A.m : []).forEach(x=>{
        const n = Array.isArray(x) ? hvAnnNode(x[0]) : null;
        if(!n) return;
        const m = hvMarksOf(n);
        if(hasMarks(m)) return;
        String(x[1] || '').split(' ').forEach(t=>{ const k = /^([A-Z])([a-h][1-8])([a-h][1-8])$/.exec(t); if(k && NB_CODES[k[1]]) m.arrows.push({ from:nbAlgIdx(k[2]), to:nbAlgIdx(k[3]), color:NB_CODES[k[1]] }); });
        String(x[2] || '').split(' ').forEach(t=>{ const k = /^([A-Z])([a-h][1-8])$/.exec(t); if(k && NB_CODES[k[1]]) m.squares[nbAlgIdx(k[2])] = NB_CODES[k[1]]; });
      });
      (Array.isArray(A.b) ? A.b : []).forEach(x=>{
        const n = Array.isArray(x) ? hvAnnNode(x[0]) : null, B = n && n.parent && typeof x[1]==='string' && x[1].length===1 ? HR_BY_CODE[x[1]] : null;
        if(B && (lost || !(mine && (n.badge || n.noBadge)))){ n.badge = B.id; delete n.noBadge; }
      });
      const bPlies = new Set((Array.isArray(A.b) ? A.b : []).map(x=> Array.isArray(x) ? x[0] : null)), nPast = (HV_STATE.tree || HV_STATE).noBadgePast || ((HV_STATE.tree || HV_STATE).noBadgePast = []);
      gnNoBadges(A).forEach(p=>{
        const n = HV_STATE.main[p-1];
        if(!n){ if(nPast.indexOf(p) < 0) nPast.push(p); return; }          // past where the replay ends: kept as it came
        if(bPlies.has(p) || (n.badge && !lost)) return;
        delete n.badge;
        n.noBadge = true;
      });
      (Array.isArray(A.h) ? A.h : []).forEach(x=>{
        const n = Array.isArray(x) ? hvAnnNode(x[0]) : null;
        if(n && n.parent && !n.main && x[1]!==HV_GOLD && HV_HL.some(h=> h.c===x[1]) && (lost || !(mine && n.hl))) n.hl = x[1];
      });
      // golden rules join (2026-11-24): either side's stays one. A line or comment that isn't there any more (an older build
      // deleted it) never comes back with it
      const gPast = (HV_STATE.tree || HV_STATE).goldPast || ((HV_STATE.tree || HV_STATE).goldPast = []);
      gnGoldList(A).forEach(x=>{
        const base = Array.isArray(x[0]) ? x[0][0] : x[0];
        if(base > HV_STATE.main.length){ if(!gPast.some(y=> JSON.stringify(y)===JSON.stringify(x))) gPast.push(x); return; }      // past where the replay ends: kept as it came
        const n = hvNodeFind(x[0]);
        if(!n || !n.parent) return;
        if(x[1]==='c'){ if(typeof n.comment==='string' && n.comment.trim()) n.gold = true; }
        else if(!n.main) n.goldLine = true;
      });
      hvGoldUp(HV_STATE);
      const S = HV_STATE, past = (S.tree || S).clampPast || ((S.tree || S).clampPast = []);
      gnClampList(A).forEach(x=>{
        const n = hvAnnNode(x[0]), t = x[2] || '';
        if(x[0] > S.main.length){
          // past where the replay ends: kept as it came, by move and letter (hvClampListOf)
          const i = past.findIndex(y=> y[0]===x[0] && y[1]===x[1]);
          if(i < 0) past.push(x.slice());
          else if(t && (lost || !mine || !past[i][2])) past[i] = x.slice();
          past.sort((a, b)=> a[0] - b[0] || 'CLAMP'.indexOf(a[1]) - 'CLAMP'.indexOf(b[1]));
          return;
        }
        if(!n || !n.main || !n.parent) return;
        const c = n.clamp || (n.clamp = {});
        if(hvClampIsT(n, x[1])){ hvClampSetT(n, x[1], false); c[x[1]] = t || c[x[1]]; }          // the letter theirs here, yours there: yours
        else if(!(x[1] in c)) c[x[1]] = t;
        else if(t && (lost || !mine || !c[x[1]])) c[x[1]] = t;
      });
      // theirs join the same way (2026-11-12): by move and letter, a letter yours on that move stays yours; punished or
      // missed comes in where this device has none (or its edit lost)
      const opast = (S.tree || S).clampOPast || ((S.tree || S).clampOPast = []);
      gnClampOList(A).forEach(x=>{
        if(x[0] > S.main.length){
          const i = opast.findIndex(y=> y[0]===x[0] && y[1]===x[1]);
          if(i < 0) opast.push(x.slice());
          else if(lost || !mine) opast[i] = x.slice();
          opast.sort((a, b)=> a[0] - b[0] || 'CLAMP'.indexOf(a[1]) - 'CLAMP'.indexOf(b[1]));
          return;
        }
        const n = hvAnnNode(x[0]);
        if(!n || !n.main || !n.parent || (n.clamp && x[1] in n.clamp && !hvClampIsT(n, x[1]))) return;
        const c = n.clamp || (n.clamp = {});
        if(!(x[1] in c)){ c[x[1]] = x[2]; hvClampSetT(n, x[1], true); }
        else if(x[2] && (lost || !mine || !c[x[1]])) c[x[1]] = x[2];
        if(x[3] && (lost || !mine || !n.clampR)) n.clampR = x[3];
        x[4].forEach(s=> hvClampSqAdd(S, x[0], x[1], s));
      });
      // tactics join by move (2026-11-03): one on a move with none comes in; on the same move this device's stays (mine),
      // unless this device's edit lost (lost); "No tactics" only on a game with none
      const TL = gnTacList(A);
      TL.list.forEach(c=>{
        const have = hvTacListOf(S).filter(y=> y.plies.some(p=> c.plies.indexOf(p) >= 0));
        if(have.length && mine && !lost) return;
        have.forEach(y=> hvTacDrop(S, y));
        hvTacPut(S, c);
      });
      if(hvTacListOf(S).length) hvTacRoot(S).tacNone = false; else if(TL.none) hvTacRoot(S).tacNone = true;
      // z joins by key: this device's stays, unless its edit lost (the record's own is on the tree already, hvAnnApply)
      const ZR = S.tree || S, z0 = ZR.zKept || [], z1 = Array.isArray(A.z) ? A.z : [];
      if(mine && z1.length) ZR.zKept = lost ? gnZJoin(z1, z0) : gnZJoin(z0, z1);
      // their squares join by move, letter and square (up to CLAMP_SQ_MAX a letter on a move): how many didn't fit
      // is returned (2026-11-02: "Add them to these" says so, hvAnnResolve)
      const Q = gnClampSqList(A);
      Q.forEach(x=> hvClampSqAdd(S, x[0], x[1], x[2]));
      const have = new Set(hvClampSqOf(S).map(x=> x.join(' ')));
      return Q.filter(x=> !have.has(x.join(' '))).length;
    } finally { hvAnnBusy = false; }
  }
  // hvOpen: the game's saved analysis onto its tree (a tree kept from earlier in the session
  // already has it: nothing is added twice). Its CLAMP marks are the record's own, on a kept tree too:
  // marks changed since from Game History's letters (or another device) never come back from it.
  // A board there was no room for when it was last open (gnOverText) opens as it was left, with what isn't in its record yet.
  function hvAnnApply(){
    const S = HV_STATE, id = hvAnnId();
    S.annText = id ? gnNoteText(id) : '';
    if(S.tree) S.tree.rec = id ? S.annText : null;          // the record this tree stands for (hvTreeFor)
    let A = id ? dzObj(gnOverText(id)) : null;
    const left = A ? gnOverText(id) : '';
    if(A){ S.annPut = { t:left, was:null }; S.annHeld = left; S.annDj = A.d || null; hvAnnSoon(); }
    else if(S.annText) try{ A = JSON.parse(S.annText); }catch(e){ A = null; }
    if(id){ S.nodes.forEach(n=>{ delete n.badge; delete n.noBadge; }); (S.tree || S).noBadgePast = []; }      // the badges too: one taken off elsewhere never comes back from a kept tree
    if(id){ S.nodes.forEach(n=>{ delete n.gold; delete n.goldLine; }); (S.tree || S).goldPast = []; }      // the golden rules the same
    if(id){ hvClampOnto(S, gnClampList(A), gnClampSqList(A), gnClampOList(A)); hvTacOnto(S, gnTacList(A)); (S.tree || S).zKept = A && Array.isArray(A.z) ? A.z : []; }      // the record's tactics (and its z), exactly
    if(A) hvAnnMerge(A, false);
    if(id) dzSilverTags(S, A);          // Larry-Duet's words added into your analysis: silver (2026-11-25)
    S.annOwn = !id ? '' : left ? null : hvAnnText(false);          // the record as this tree writes it, whatever its order there: still the same, nothing was changed here (hvAnnSave, 2026-12-28)
    if(left) S.over = Math.max(1, hvAnnLen() - GN_MAX);
  }
  function hvAnnSoon(){ clearTimeout(hvAnnTimer); hvAnnTimer = setTimeout(hvAnnSave, 700); }
  // The board's text (Larry-Duet's marks that gave way on this board are never saved back from it)
  function hvAnnFull(S){ const t = hvAnnText(false); return S.dzGone ? dzStripGone(t, S.dzGone) : t; }
  // What a save would write. Too much to keep (10,000 characters): Larry-Duet's marks give way (gave), never the room of yours
  // (2026-11-26). Nothing of yours ever does (2026-12-28: every arrow of the game went, without a word)
  function hvAnnKeep(S){
    const full = hvAnnFull(S), g = full.length > GN_MAX ? dzGiveWay(full) : null;
    return { t:g || full, full, gave:g ? dzGoneOf(full) : null };
  }
  function hvAnnLen(){ return hvAnnKeep(HV_STATE).t.length; }
  // ... room for a badge or a color, for which Larry-Duet's marks give way too (hvAnnFits: letters, squares, tactics and golden rules, for
  // which they never did); one there is no room for is refused, on screen too (2026-12-28: it was on the board, and never saved)
  function hvAnnRoom(before){ return hvAnnLen() <= GN_MAX || hvAnnFits(before); }
  function hvAnnNo(){ hvSay(GH_CLAMP_FULL); nbToast(GH_CLAMP_FULL, 4000); }
  // What is on the board but not in the record, there being no room for it (a line just played, a drawing, a comment): said at once, and
  // over the moves until it fits. n: characters too many (0: all saved)
  const HV_OVER_SAY = 'This game\u2019s analysis is full: kept on this device only.';
  function hvAnnOver(S, n){
    const was = S.over || 0;
    if(was===n) return;
    S.over = n;
    hvRenderMoveList();
    if(n && !was){ hvSay(HV_OVER_SAY); nbToast(HV_OVER_SAY, 4000); }
  }
  function hvNum(n){ return n.toLocaleString('en-US')+(n===1 ? ' character' : ' characters')+' too many'; }
  function hvAnnSave(){
    clearTimeout(hvAnnTimer); hvAnnTimer = 0;
    const S = HV_STATE, id = hvAnnId();
    if(!S || !id) return;
    if(hvMenu && hvMenu.flush) hvMenu.flush();          // (a comment there is no room for, its box still open: with the rest)
    // the record moved on while the Capture Calculator was on: its tree is from before it, never saved over it (hvCalcStale);
    // an edit made since waits in the other-version notice, never silently dropped: put there at once with the calculator still
    // on (it stays on: the app may be closed next, 2026-12-28), else as the game opens again (hvAnnHold)
    if((S.annStale || hvCalcOn()) && hvTacStale()){ if(hvCalcOn()) hvAnnAside(S, id); else hvAnnHold(S, id); return; }
    const { t:keep, full, gave } = hvAnnKeep(S);
    let t = keep, again = false;
    // nothing changed here since the game opened or was last saved (S.annOwn): nothing to save, also when the record has it in another
    // order than the tree writes it. The record moved on meanwhile (another device's version): the game opens again on it (2026-12-28)
    if(full===S.annOwn){ hvAnnIn(S, id); if(hvTacStale()) hvAnnRefreshSoon(S); return; }
    // no room for it: said on screen, the record as it was, and all of the board kept beside it on this device until it fits (2026-12-28:
    // it was on the board, never saved, without a word). The record moved on meanwhile: a version like any other (hvAnnHold)
    if(t.length > GN_MAX){
      if(hvTacStale()){ hvAnnHold(S, id); return; }
      hvAnnOver(S, t.length - GN_MAX);
      hvAnnAside(S, id, true);
      HV_TREES.delete(String(S.game.id));          // (the game opens again from what is kept, never from this tree)
      return;
    }
    if(t===(S.annText || '') || ((S.annText || '').indexOf('"d":{') >= 0 && dzSame(t, S.annText))){ hvAnnIn(S, id); return; }          // (the same, in the tree's order)
    if(!t && !GN.notes[id]) return;
    // the record moved on since this board opened (another device's analysis, or Larry-Duet's, came while an edit waited: 2026-11-25):
    // never saved over. The same as the board: nothing to save. A pure write of Larry-Duet's on this board's own text: the board's
    // with it. Else the board's waits as this device's version beside the record (hvAnnHold), and the game opens again on the record.
    const cur = gnNoteText(id);
    if(cur!==(S.annText || '')){
      if(t===cur || dzSame(t, cur)){ S.annText = cur; if(S.tree) S.tree.rec = cur; S.annOwn = hvAnnText(false); hvAnnIn(S, id); return; }
      const W = dzOn() ? dzPureOf(cur) : null, j = W && W.d.h0===gnFnv(S.annText || '') ? dzReplay(W, t, id.slice(3)) : null;
      if(j===false){}          // (no room for both: the board's own, made on that same text; Larry-Duet's off it)
      else if(!j){ hvAnnHold(S, id); return; }
      else { if(W.d.op==='u') S.dzGone = (S.dzGone || []).concat(dzGoneOf(t)); t = j; again = true; }          // (the board opens again on it: W7)
    }
    gnSetNote(id, t, S.game);
    S.annD = S.annDj = null;
    S.annText = gnNoteText(id);
    if(S.tree) S.tree.rec = S.annText;
    S.annOwn = hvAnnText(false);
    hvAnnIn(S, id);
    dzSilverAgain(S);          // (your first mark on a game Larry-Duet annotated: its comments silver from now on)
    if(gave) dzGaveWay(S, gave);
    if(again) dzReopen(S);
  }
  // The tree is from before another device's version (the Capture Calculator was on when it came) and an edit was made on
  // it since (a comment written as it ended, review 2026-11-19): what's new is held as this device's own in the
  // other-version notice (Add them to these / Keep only these), as hvCalcStale does, and the game opens again on the
  // record as soon as nothing is open (hvAnnRefresh), also with nothing new to hold (a comment emptied: 2026-12-28)
  function hvAnnHold(S, id){ hvAnnAside(S, id); hvAnnRefreshSoon(S); }
  // This board's text into the notice (over: there is no room for it in its record, gnOverText). S.annPut: what it put there (t), and what
  // waited before (was): a later edit goes in its place, never added to itself, and one taken back leaves what waited as it was (2026-12-28)
  function hvAnnAside(S, id, over){
    const t = hvAnnFull(S), n = GN.notes[id], P = S.annPut, own = !!(P && n && n.conflict && n.conflict.text===P.t);
    if(t===(S.annHeld || '') && (own || !P)) return;
    S.annHeld = t;
    S.annPut = null;
    if(!n) return;
    const was = (own ? P.was : n.conflict) || null;
    if(!t || t===S.annOwn || t===S.annText || t===n.text){ if(own){ n.conflict = was; gnPersist(); } return; }          // (nothing new here)
    // a version already waiting here is never put over (2026-11-26): they wait together (gnAnJoin). Not this board's own last save, put
    // there by a sync: the board has all of it
    const X = was && was.text!==t && was.text!==n.text && was.text!==S.annText ? was : null, out = X ? gnAnJoin(t, X.text) : t;
    if(!out || out.length > GN_BOX){ const w = 'That edit could not be kept: '+(!X || dzObj(X.text) ? 'too much is waiting on this game already.' : 'the other version waiting on this game could not be read.'); hvSay(w); nbToast(w, 6000); return; }
    n.conflict = { text:out, at:Date.now(), mine:true, lost:!X || !!X.lost };
    if(over && !X) n.conflict.over = gnFnv(S.annText || '');
    gnPersist();
    S.annPut = { t:out, was };
  }
  // The record has all of this board: nothing of it waits in the notice any more (what waited there before still does), nothing is said
  function hvAnnIn(S, id){
    const n = GN.notes[id], P = S.annPut;
    if(P && n && n.conflict && n.conflict.text===P.t){ n.conflict = P.was; gnPersist(); }
    S.annPut = null;
    S.annHeld = '';
    hvAnnOver(S, 0);
  }
  // Another device's analysis arrived (a sync, another tab): the game opens again with it, at
  // the same move of the game. An edit of this device's still waiting to be saved goes first.
  function hvAnnRefresh(){
    const S = HV_STATE, id = hvAnnId();
    if(!S || !id || !hvViewActive()) return;
    if(gnNoteText(id)===(S.annText || '')){
      // the same analysis: only an other-version notice to show or clear (a redraw for nothing
      // would take the keyboard's place from the move list, the line menu's button)
      if(!!hvAnnWaits()!==!!document.querySelector('#hv-movelist .hv-ann-conflict:not(.is-note)')) hvRenderMoveList();
      return;
    }
    if(hvAnnTimer || (hvMenu && hvMenu.kind==='com') || HV_TAC_BOX || hvCalcOn()) return;          // (a tactic being marked, the Capture Calculator: after it)
    let n = S.cur;
    while(n && !n.main) n = n.parent;
    HV_TREES.delete(String(S.game.id));
    hvOpen(S.game, S.username, { at:{ ply:n ? n.ply : 0 }, flip:S.flipped });
  }
  function hvAnnRefreshSoon(S){ setTimeout(()=>{ try{ if(HV_STATE===S) hvAnnRefresh(); }catch(e){} }, 0); }      // (after what is closing now)
  function hvAnnOverRow(){          // what the board has that the record has no room for (hvAnnOver)
    const n = HV_STATE && hvAnnId() ? HV_STATE.over || 0 : 0;
    if(!n) return null;
    const row = hvEl('div', 'hv-ann-conflict is-note is-over');
    row.appendChild(hvEl('span', '', 'This game\u2019s analysis is full: '+hvNum(n)+'. Your latest changes are kept on this device only, until you delete a side line or shorten a comment.'));
    return row;
  }
  // The version waiting in the notice, to be asked about: not one that is only this board's own and on it already (no room for it, or put
  // there with the calculator on: S.annPut; its last save, put there by a sync that brought another version while the board waits)
  function hvAnnWaits(){
    const S = HV_STATE, id = hvAnnId(), c = id && GN.notes[id] ? GN.notes[id].conflict : null, P = S && S.annPut;
    if(!c || (c.text===S.annText && hvTacStale())) return null;
    return P && P.t===c.text && (!P.was || P.was.text===S.annText) ? null : c;
  }
  // another device's different version of this game's analysis: add it to this one, or not. Added, in its place
  // what of it didn't fit (S.annNote) until OK (2026-11-02)
  function hvAnnConflictRow(){
    const S = HV_STATE, c = hvAnnWaits();
    if(!c && S && S.annNote){
      const row = hvEl('div', 'hv-ann-conflict is-note'), ok = hvEl('button', 'btn-link', 'OK');
      row.appendChild(hvEl('span', '', S.annNote));
      ok.type = 'button';
      ok.dataset.ann = 'ok';
      row.appendChild(ok);
      return row;
    }
    if(!c) return null;
    const row = hvEl('div', 'hv-ann-conflict');
    row.appendChild(hvEl('span', '', 'Another device saved different comments, badges, CLAMP marks, tactics, golden rules or lines for this game '+relTime(c.at)+'.'));
    const b1 = hvEl('button', 'btn-link', 'Add them to these'); b1.type = 'button'; b1.dataset.ann = 'merge';
    const b2 = hvEl('button', 'btn-link', 'Keep only these'); b2.type = 'button'; b2.dataset.ann = 'keep';
    row.appendChild(b1); row.appendChild(b2);
    return row;
  }
  // Squares of the other version past CLAMP_SQ_MAX on a letter of a move stay out, and the notice's place says so
  // (2026-11-02: they were left out without a word)
  const HV_SQ_LEFT = 'Some of the other device\'s squares didn\'t fit. '+HV_SQ_FULL;
  function hvAnnResolve(merge){
    const old = hvTacStale();
    // the Capture Calculator ends first (review, 2026-11-19: the other version's lines went on through its scratch moves,
    // and went with them); its tree from before another version (hvCalcStale) opens again on the record first
    if(hvCalcOn()){
      hvCalcEnd('done');
      const T = HV_STATE;
      if(T && T.annStale && hvTacStale()){
        HV_TREES.delete(String(T.game.id));
        hvOpen(T.game, T.username, { at:hvNodeRef(T.cur), flip:T.flipped });
      }
    }
    // "Keep only these" said of a board from before another version: asked again on the version now shown (2026-12-28: this device's own
    // comments, on that board and waiting in the notice, went with it)
    if(!merge && old){ hvAnnRefreshSoon(HV_STATE); return; }
    const id = hvAnnId(), n = id ? GN.notes[id] : null, S = HV_STATE;
    if(!n || !n.conflict) return;
    const a = document.activeElement, kb = !!(a && a.closest && a.closest('#hv-movelist .hv-ann-conflict'));
    // one packet's two copies, one its Undo (findings K, B2-1): the board opens first on its own record without Larry-Duet's marks (the
    // Undo stands: no Put back), and only then is the other copy, without them too, added to it or left out
    const J = dzBoxUndo(S.annText || '', n.conflict.text, id.slice(3));
    if(J && J.gone.length){
      // (the board as it is, an edit still waiting to be saved in it too: written once, here, without Larry-Duet's)
      clearTimeout(hvAnnTimer); hvAnnTimer = 0;
      const tb = hvAnnText(false), Jb = dzBoxUndo(tb, n.conflict.text, id.slice(3)), cut = (t, K)=> JSON.stringify(Object.assign(dzStrip(dzObj(t), new Map(K.gone.map(r=> [r[0], r]))), { d:K.d }));
      let tU = Jb ? cut(tb, Jb) : '';
      if(!tU || tU.length > GN_MAX) tU = cut(S.annText, J);
      gnSetNote(id, tU, S.game);
      let at = S.cur;
      while(at && !at.main) at = at.parent;
      HV_TREES.delete(String(S.game.id));
      hvOpen(S.game, S.username, { at:{ ply:at ? at.ply : 0 }, flip:S.flipped });
      const T = HV_STATE, m = T && T!==S && GN.notes[id];
      if(m && m.conflict && dzD(dzObj(T.annText || '') || {}) && dzD(dzObj(T.annText || '')).op==='u') hvAnnResolve(merge);
      return;
    }
    let left = 0;
    if(merge){
      const A = J ? J.X : dzObj(n.conflict.text);
      if(!A){ const w = 'The other version could not be read. It stays here.'; hvSay(w); nbToast(w, 4000); return; }
      left = hvAnnMerge(A, true, !!n.conflict.lost) || 0;
      if('d' in A && !(S.annText || '').includes('"d":')) S.annD = A.d;          // (the d of the side that has one)
    }
    else { const X = dzOn() ? dzObj(n.conflict.text) : null, xd = X ? dzD(X) : null; if(xd && xd.op!=='u' && dzLiveOf(X).size && !(S.annText || '').includes('"d":')) S.annD = { v:1, x:xd.x, op:'u', h0:gnFnv(S.annText || ''), h1:'', s:0, e:[] }; }          // (kept without Larry-Duet's: said in d, so the device that added them never puts them back, 2026-11-26)
    if(J) S.annDj = J.d;          // (the Undo's d, whichever side held it)
    n.conflict = S.annPut = null;
    S.annHeld = '';
    S.annNote = left ? HV_SQ_LEFT : '';
    gnPersist();
    try{ hvAnnSave(); } finally { if(!S.over) S.annDj = null; }          // (no room for both: both on the board and kept here, hvAnnOver; the Undo's d with them)
    hvRedraw();
    if(!left) return;
    hvSay(HV_SQ_LEFT);
    const ok = kb && document.querySelector('#hv-movelist .hv-ann-conflict.is-note [data-ann="ok"]');
    if(ok) try{ ok.focus({ preventScroll:true }); }catch(e){}
  }
  // ---- comments ----
  function hvComRow(n){
    const row = hvEl('div', 'hv-com');
    row.dataset.node = n.id;
    const go = hvEl('button', 'hv-com-go', hvNodeLabel(n));
    go.type = 'button';
    go.dataset.node = n.id;
    go.title = 'Go to '+hvNodeLabel(n);
    row.appendChild(go);
    const gold = hvGoldCom(n), sv = gold ? -1 : hvSilverAt(n), t = hvEl('span', 'hv-com-text'+(gold ? ' is-gold' : sv >= 0 ? ' is-silver' : ''));
    hvComText(gold ? t.appendChild(hvEl('span', 'hv-gold-ink')) : t, n.comment, sv);      // (its ink an inline span, so each line of text gets its own stroke; silver: Larry-Duet's words alone)
    row.appendChild(t);
    return row;
  }
  // a comment's words, its moves ("14. Nf5") as links like the notes' (hvMv*)
  // sv: where Larry-Duet's words start in it (silver, hvSilverAt; -1 or none: no silver)
  function hvComText(host, text, sv){
    const S = HV_STATE, cut = Number.isInteger(sv) && sv >= 0 && sv < text.length ? sv : -1;
    let at = 0, prev = null, ink = null;
    const put = (el, i)=>{ (cut >= 0 && i >= cut ? (ink || (ink = host.appendChild(hvEl('span', 'hv-silver-ink')))) : host).appendChild(el); };
    const words = (a, z)=>{ if(z <= a) return; if(cut > a && cut < z){ put(document.createTextNode(text.slice(a, cut)), a); put(document.createTextNode(text.slice(cut, z)), cut); } else put(document.createTextNode(text.slice(a, z)), a); };
    (S && S.std ? hvMvScan(text) : []).forEach(seq=>{
      const path = hvMvResolve(seq, prev);
      prev = hvMvPrev(path, prev);
      path.forEach((x, i)=>{
        if(i < (path.skip || 0) || x.tk.ns < at) return;
        words(at, x.tk.ns);
        const b = hvEl('button', 'hv-com-mv'+(path.slice(0, i+1).every(y=> y.main) ? '' : ' alt'), text.slice(x.tk.ns, x.tk.e));
        b.type = 'button';
        b._mv = { path, i };
        put(b, x.tk.ns);
        at = x.tk.e;
      });
    });
    words(at, text.length);
  }
  function hvComIs(text){ return String(text || '').replace(/\r\n?/g, '\n').trim(); }          // (its length: the box's, HV_COM_MAX; two versions put together may be longer)
  function hvComPut(node, t, g){
    if(t) node.comment = t; else delete node.comment;
    if(g) node.gold = true; else delete node.gold;
  }
  // how many characters too many the game's record would have with this comment (0: it fits, or gets no longer than it was: before).
  // Nothing is changed
  function hvComOver(node, text, gold, before){
    const t = hvComIs(text), t0 = node.comment || '', g0 = !!node.gold;
    hvComPut(node, t, !!t && !!gold);
    const n = hvAnnLen();
    hvComPut(node, t0, g0);
    return n <= GN_MAX || n <= before ? 0 : n - GN_MAX;
  }
  function hvComSet(node, text, gold){
    const t = hvComIs(text), g = !!t && (gold===undefined ? !!node.gold : !!gold);
    if((node.comment || '')===t && !!node.gold===g) return;
    hvComPut(node, t, g);
    hvRenderMoveList();
    hvAnnSave();                 // a comment is kept at once
  }
  // The comment box, under the move: Save (or Cmd/Ctrl+Enter, or clicking elsewhere) keeps
  // what's written; Cancel or Escape leaves the comment as it was. No room for it in the game's record
  // (2026-12-28: it was on the board and never saved, without a word): the box stays open and says so, to
  // shorten it there; closed after that, in any way, it goes on the board, on this device only until it fits.
  function hvComEdit(node, gold){          // gold: the box opens with Golden rule on (a move with no comment yet)
    hvMenuClose();
    hvLcClose();
    const S = HV_STATE;
    if(!S || !node || !hvAnnId()) return;
    // the board goes to the move first (its position in view while writing; saved, its comment card
    // shows at once), before the box is placed: the move list is drawn again
    if(S.cur!==node) hvGoNode(node);
    const pane = document.getElementById('hv-pane-moves');
    const lab = hvNodeLabel(node);
    const el = hvEl('div', 'hv-pop hv-com-pop');
    el.id = 'hv-com-pop';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Comment on '+lab);
    const top = el.appendChild(hvEl('div', 'hv-com-pop-top'));
    top.appendChild(hvEl('div', 'hv-com-pop-title', 'Comment on '+lab));
    const ta = document.createElement('textarea');
    ta.className = 'text-input hv-com-ta';
    ta.rows = 3;
    ta.maxLength = HV_COM_MAX;
    ta.value = node.comment || '';
    ta.placeholder = 'What this move does, what you missed\u2026 Moves written like 14. Nf5 become links.';
    ta.setAttribute('aria-label', 'Comment on '+lab);
    el.appendChild(ta);
    const acts = hvEl('div', 'hv-com-pop-acts');
    const save = hvEl('button', 'btn', 'Save'); save.type = 'button';
    const cancel = hvEl('button', 'btn btn-ghost', 'Cancel'); cancel.type = 'button';
    const gsw = hvEl('button', 'hv-switch hv-com-gold');
    gsw.type = 'button';
    gsw.setAttribute('role', 'switch');
    gsw.setAttribute('aria-checked', gold || hvGoldCom(node) ? 'true' : 'false');
    const trk = hvEl('span', 'hv-switch-track');
    trk.setAttribute('aria-hidden', 'true');
    trk.appendChild(hvEl('span', 'hv-switch-knob'));
    gsw.appendChild(trk);
    gsw.appendChild(hvEl('span', 'hv-switch-text', 'Golden rule'));
    gsw.addEventListener('click', ()=>{ gsw.setAttribute('aria-checked', gsw.getAttribute('aria-checked')==='true' ? 'false' : 'true'); if(over) room(); });
    top.appendChild(gsw);
    const msg = el.appendChild(hvEl('div', 'hv-clamp-msg'));
    msg.setAttribute('role', 'alert');
    msg.hidden = true;
    acts.appendChild(save); acts.appendChild(cancel);
    el.appendChild(acts);
    pane.appendChild(el);
    const cell = document.querySelector('#hv-movelist [data-node="'+node.id+'"]');
    const pr = pane.getBoundingClientRect(), cr = cell ? cell.getBoundingClientRect() : pr;
    el.style.left = Math.max(4, Math.min(cr.left - pr.left + pane.scrollLeft, pane.clientWidth - el.offsetWidth - 4))+'px';
    el.style.top = (cr.bottom - pr.top + pane.scrollTop + 4)+'px';
    const isGold = ()=> gsw.getAttribute('aria-checked')==='true';
    const t0 = node.comment || '', g0 = !!node.gold, len0 = hvAnnLen();          // the comment as it was
    let over = 0;          // how many characters too many what's written is, once that was said
    const room = ()=>{
      over = hvComOver(node, ta.value, isGold(), len0);
      msg.textContent = over ? 'No room for this: '+hvNum(over)+' for this game. Shorten it, or press Close to keep it on this device only, until you delete a side line or another comment.' : '';
      msg.hidden = !over;
      cancel.textContent = over ? 'Close' : 'Cancel';
      return !over;
    };
    const done = (keep, out)=>{          // false: it stays open. out: a press elsewhere (it closes the box once told, or behind another tab)
      if(!hvMenu || hvMenu.el!==el) return true;
      if(keep && !(out && (over || !el.offsetParent)) && !room()){
        el.scrollIntoView({ block:'nearest' });
        if(!out) try{ ta.focus({ preventScroll:true }); }catch(e){}          // (a press elsewhere leaves it where it is: no keyboard called up again on a phone)
        return false;
      }
      const put = keep || over, v = ta.value, on = isGold();
      over = 0;
      hvMenuClose(true);
      if(put) hvComSet(node, v, on);
      else if((node.comment || '')!==t0 || !!node.gold!==g0) hvComSet(node, t0, g0);          // (on the board meanwhile: flush)
      return true;
    };
    // the click of the press that would have closed it does nothing else either when it stays open
    const hush = (e)=>{ if(over && !el.contains(e.target) && (e.detail || e.type!=='click')){ e.preventDefault(); e.stopImmediatePropagation(); } }, HUSH = ['mousedown', 'click', 'contextmenu'];
    const outside = (e)=>{ if(!el.contains(e.target) && !done(true, true)){ e.preventDefault(); e.stopImmediatePropagation(); } };
    const flush = ()=>{ if(over) hvComPut(node, hvComIs(ta.value), isGold()); };          // (the app closed, or the game left, with the box still open: hvAnnSave)
    // closed by something else after that (the game left): on the board too. Another device's version came while it was open (hvAnnRefresh
    // waited for it): however it closes, what is new here is kept and the game opens again on that version (hvAnnSave, 2026-12-28)
    const after = ()=>{
      HUSH.forEach(k=> document.removeEventListener(k, hush, true));
      if(over && HV_STATE===S) hvComSet(node, ta.value, isGold());
      setTimeout(()=>{ try{ if(HV_STATE===S && hvTacStale()) hvAnnSave(); }catch(e){} }, 0);
    };
    hvMenu = { el, node, opener:cell, outside, kind:'com', onClose:after, flush };
    setTimeout(()=>{ if(!hvMenu || hvMenu.el!==el) return; document.addEventListener('pointerdown', outside, true); HUSH.forEach(k=> document.addEventListener(k, hush, true)); }, 0);
    ta.addEventListener('input', ()=>{ if(over) room(); });
    save.addEventListener('click', ()=> done(true));
    cancel.addEventListener('click', ()=> done(false));
    el.addEventListener('keydown', (e)=>{
      e.stopPropagation();
      if(e.key==='Escape'){ e.preventDefault(); done(false); }
      else if(e.key==='Enter' && (e.metaKey || e.ctrlKey)){ e.preventDefault(); done(true); }
    });
    try{ ta.focus({ preventScroll:true }); ta.setSelectionRange(ta.value.length, ta.value.length); }catch(e){}
    if(el.getBoundingClientRect().bottom > pr.bottom) el.scrollIntoView({ block:'nearest' });
  }
  (function(){
    // arrows and squares drawn on the board (right-click, or the pen) are kept too
    const soon = ()=>{ if(HV_STATE && hvAnnId()) hvAnnSoon(); };
    hvBoardEl.addEventListener('pointerup', soon);
    hvBoardEl.addEventListener('contextmenu', soon);
    hvBoardEl.addEventListener('click', soon);
  })();
  // ---- Click to draw (Settings, off by default; 2026-11-23): arrows and highlights with left clicks alone, for a
  // pointer with no right button (an assistant's browser). Two clicks an arrow (or one left-drag), one click a highlight,
  // the same mark again removes it: the marks, the colors and the saving are the right button's own (wireAnnotations).
  // While it is on, the board's clicks draw: no piece is picked up, and a click doesn't clear the drawings. ----
  function hvCdSet(){ return lookPrefs.clickDraw==='on'; }
  function hvCdOn(){      // in charge of the board right now? (never in a game being played out, the calculator, or another box's board)
    const S = HV_STATE;
    if(!hvCdSet() || currentView!=='play-history' || !S || hvPromoOpen || pxPlaying() || hvCalcOn() || HV_TAC_BOX || hvSqAsk) return false;
    return true;
  }
  function hvCdAlg(i){ return 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1); }
  function hvCdMark(){
    if(HV_CD.from==null && !HV_CD.shown) return;      // (every redraw of the board comes by here)
    hvBoardEl.querySelectorAll('.sq.cd-from').forEach(q=> q.classList.remove('cd-from'));
    HV_CD.shown = HV_CD.from!=null;
    if(!HV_CD.shown) return;
    const q = hvBoardEl.querySelector('[data-idx="'+HV_CD.from+'"]');
    if(q) q.classList.add('cd-from');
  }
  function hvCdPaint(){
    const el = document.getElementById('hv-cd');
    if(!el) return;
    const on = hvCdSet();
    if(!on) HV_CD.from = null;
    el.hidden = !on;
    el.querySelectorAll('.hv-cd-b').forEach(b=> b.setAttribute('aria-pressed', String(b.dataset.m===HV_CD.mode)));
    el.querySelectorAll('.hv-cd-c').forEach(b=> b.setAttribute('aria-pressed', String(b.dataset.c===HV_CD.color)));
    const t = document.getElementById('hv-cd-t');
    const say = !on ? '' : HV_CD.mode==='square' ? 'Click a square to highlight it.'
      : HV_CD.from==null ? 'Click the arrow\u2019s first square.' : 'From '+hvCdAlg(HV_CD.from)+': click where it goes, or '+hvCdAlg(HV_CD.from)+' again to cancel.';
    if(t && t.textContent!==say) t.textContent = say;
    hvCdMark();
  }
  function hvCdDraw(from, to){
    annoClickPen = heldPenKey() || { key:'', color:HV_CD.color };      // (a letter held while clicking is that color, as with the right button)
    try{ hvAnnoPen.apply(from, to); } finally { annoClickPen = null; }
    if(hvAnnId()) hvAnnSoon();
  }
  function hvCdTap(i){
    if(HV_CD.mode==='square') hvCdDraw(i, i);
    else if(HV_CD.from==null) HV_CD.from = i;
    else if(HV_CD.from===i) HV_CD.from = null;
    else { const f = HV_CD.from; HV_CD.from = null; hvCdDraw(f, i); }
    hvCdPaint();
  }
  (function(){
    const strip = document.getElementById('hv-cd');
    strip.addEventListener('click', (e)=>{
      const b = e.target.closest ? e.target.closest('button') : null;
      if(!b) return;
      if(b.dataset.m){ HV_CD.mode = b.dataset.m==='square' ? 'square' : 'arrow'; HV_CD.from = null; }
      else if(b.dataset.c) HV_CD.color = b.dataset.c;
      hvCdPaint();
    });
    const sqAt = (x, y)=>{
      const u = document.elementFromPoint(x, y), q = u && u.closest ? u.closest('.sq') : null;
      return q && hvBoardEl.contains(q) ? Number(q.dataset.idx) : null;
    };
    const sqOf = (t)=>{ const q = t && t.closest ? t.closest('.sq') : null; return q && hvBoardEl.contains(q) ? Number(q.dataset.idx) : null; };
    let press = null, doneAt = -Infinity;
    // on the window, first: the board's own listeners (a piece picked up, a held finger's drawing, the clearing click) never hear of it
    window.addEventListener('pointerdown', (e)=>{
      press = null;
      if(e.button!==0 || !hvCdOn()) return;
      const i = sqOf(e.target);
      if(i==null) return;
      e.preventDefault(); e.stopPropagation();
      const menu = !!hvMenu;
      if(menu){ if(hvMenu.kind==='com') hvMenu.outside(e); else hvMenuClose(); }                  // an open menu: this press only puts it away (a comment box: as a press anywhere else, 2026-12-28)
      if(e.isPrimary) press = { id:e.pointerId, i:menu ? null : i };
    }, true);
    window.addEventListener('pointerup', (e)=>{
      const P = press;
      if(!P || e.pointerId!==P.id) return;
      press = null;
      doneAt = performance.now();
      e.preventDefault(); e.stopPropagation();
      if(P.i==null || !hvCdOn()) return;
      const i = sqAt(e.clientX, e.clientY);
      if(i==null) return;
      if(i===P.i) hvCdTap(i);
      else if(HV_CD.mode==='arrow'){ HV_CD.from = null; hvCdDraw(P.i, i); hvCdPaint(); }      // a left-drag is the arrow at once
    }, true);
    window.addEventListener('pointercancel', (e)=>{ if(press && e.pointerId===press.id) press = null; }, true);
    window.addEventListener('click', (e)=>{
      if(e.button!==0 || !hvCdOn() || !e.target || !hvBoardEl.contains(e.target)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if(e.isTrusted && performance.now() - doneAt < 700) return;      // the press above already drew
      const i = sqOf(e.target);                        // a click with no press before it (element.click())
      if(i!=null) hvCdTap(i);
    }, true);
    window.addEventListener('keydown', (e)=>{
      if(e.key!=='Escape' || HV_CD.from==null || !hvCdOn()) return;
      e.preventDefault(); e.stopPropagation();
      HV_CD.from = null; hvCdPaint();
    }, true);
    hvOnNode(()=>{ if(HV_CD.from!=null){ HV_CD.from = null; hvCdPaint(); } });
    hvOnGame(()=>{ HV_CD.from = null; hvCdPaint(); });
    onLeavePlay(()=>{ if(HV_CD.from!=null){ HV_CD.from = null; hvCdPaint(); } });
    hvCdPaint();
  })();
  // Whatever is being typed is saved before the page goes away.
  function gnFlushAll(){ try{ document.querySelectorAll('.fn-in').forEach(i=>{ try{ if(i._fnSave) i._fnSave(); }catch(e){} });          // (a why being written, fn*: saved, its box left open)
    if(gnEd) gnFieldSave(gnEd.F); if(hvNote) gnFieldSave(hvNote); hvOpxFields().forEach(gnFieldSave); hvAnnSave(); if(ghgF) gnFieldSave(ghgF); if(GH_LC && GH_LC.F) gnFieldSave(GH_LC.F); if(gnOtherTabValue!=null || gnUnsaved) gnPersist(); }catch(e){} }
  document.addEventListener('visibilitychange', ()=>{ if(document.hidden) gnFlushAll(); });
  window.addEventListener('pagehide', gnFlushAll);
  // First sync a few seconds after the Saved Puzzles one.
  gnRenderSync();
  if(getLichessToken()) setTimeout(()=> gnSync(), 8000);

