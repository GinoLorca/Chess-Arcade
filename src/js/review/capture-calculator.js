  /* ---- Capture Calculator (2026-11-19): on the analysis board ----
     V, or the Capture Calculator button under the board, starts it at the move on the board ("Start: after
     14...Nd7, White to move"); you then play moves for both sides as usual and its card (hv-calc) keeps the count
     along the moves from that start to the board: the arrow keys and buttons step through the sequence (at its end,
     the right arrow plays the line's next move into it), and a different move replaces the rest. Its moves are
     scratch: new nodes get n.calc, never saved (hvAnnText skips them), and they go when it ends with V, Esc or Done
     (the board back at the start) unless "Keep as a side line" (a game's review only: hvAnnId) keeps them as an
     ordinary side line. Moves that were already in the game or a line are followed, never marked, never dropped.
     A move picked outside the sequence (the move list, a note's link), another game or leaving the review ends it,
     dropping its moves, the board where it went. Not while a position is played out (Play it out) or on a board
     that takes no moves (Chess960); the unsolved puzzles and Play Online have boards of their own and never show it.
     CALC: { S, anchor, path } (path: the sequence's nodes after the anchor, in order); var: hvGoNode may read it
     before this line has run. */
  var CALC = null;
  function hvCalcOk(){ const S = HV_STATE; return !!(S && S.std && !S.game._practice); }
  function hvCalcOn(){ return !!(CALC && HV_STATE && CALC.S===HV_STATE); }
  // where a node is in the sequence: -1 its start, 0.. one of its moves, null outside it (or while a saved record is put back)
  function hvCalcAt(n){
    if(!hvCalcOn() || !n || hvAnnBusy) return null;
    if(n===CALC.anchor) return -1;
    const i = CALC.path.indexOf(n);
    return i>=0 ? i : null;
  }
  // the move n played after the sequence's move i (-1: from its start): it follows on, or replaces the rest
  function hvCalcPush(i, n){
    const P = CALC.path;
    if(P[i+1]===n) return;
    const drop = P.splice(i+1);
    P.push(n);
    CALC.full = false;
    if(!n.calc && !CALC.snaps.has(n)) CALC.snaps.set(n, hvCalcMkSnap(n));      // a move of the game or a line it follows
    const first = drop.find(x=> x.calc);
    if(first) hvCalcCut(CALC.S, first);
  }
  // Drawings while it's on are scratch too (review, 2026-11-19: arrows drawn on its start were saved and synced at
  // once): its start and the moves of the game or a line it follows keep, for the record (hvAnnMarkRow), what they had
  // when it came to them (snaps), and get it back when it ends; Keep keeps what's drawn on them
  function hvCalcMkSnap(n){
    const m = n.marks, o = { arrows:[], squares:{}, sqMeta:{}, segs:[], n:0 };
    if(m) Object.keys(m).forEach(k=>{ if(k!=='pos' && m[k]!==undefined && typeof m[k]!=='function') o[k] = JSON.parse(JSON.stringify(m[k])); });
    return o;
  }
  function hvCalcMkBack(n, o){
    const m = hvMarksOf(n), base = ['arrows', 'squares', 'sqMeta', 'segs', 'n'];
    clearMarksObj(m);
    if(!m.sqMeta) m.sqMeta = {};
    if(!m.segs) m.segs = [];
    (o.arrows || []).forEach(a=> m.arrows.push(a));
    Object.assign(m.squares, o.squares || {});
    Object.assign(m.sqMeta, o.sqMeta || {});
    (o.segs || []).forEach(s=> m.segs.push(s));
    m.n = o.n || 0;
    Object.keys(m).forEach(k=>{ if(k!=='pos' && base.indexOf(k)<0 && typeof m[k]!=='function' && !(k in o)) delete m[k]; });
    Object.keys(o).forEach(k=>{ if(base.indexOf(k)<0) m[k] = o[k]; });
  }
  // the marks the record has for n: while it's on, its start's and the followed moves' as they were
  function hvCalcMarks(n){
    const C = CALC;
    return C && C.S===HV_STATE && C.snaps.has(n) ? C.snaps.get(n) : n.marks;
  }
  // Keep fits the game's record (as the tactic box: hvAnnFits), never by pushing your arrows out of it, and never
  // "Kept" with nothing saved (review, 2026-11-19); with another device's version waiting, the record as it now is
  function hvCalcKeepFits(){
    const C = CALC, nodes = C.path.filter(n=> n.calc);
    if(!nodes.length) return false;
    if(hvTacStale()){ const t = hvCalcKeepRec(C, nodes); return !!t && t.length <= GN_MAX; }
    const before = hvAnnText(false).length;
    nodes.forEach(n=>{ delete n.calc; });
    CALC = null;          // (as the record would be: the line and what's drawn meanwhile kept)
    try{ return hvAnnFits(before); }
    finally{ CALC = C; nodes.forEach(n=>{ n.calc = true; }); }
  }
  // the record as it now is with the kept line in it, and the drawings on its moves (as without another version);
  // a move the record has drawings on already keeps those. null: no line
  function hvCalcKeepRec(C, nodes){
    const id = hvAnnId(), last = C.path[C.path.length-1], ref = last && !last.main ? hvNodeRef(last) : null, cur = gnNoteText(id);
    if(!id || !ref || !ref.line) return null;
    let A = null;
    try{ A = cur ? JSON.parse(cur) : null; }catch(e){ A = null; }
    if(!A || typeof A!=='object' || Array.isArray(A)) A = { v:1, l:[], c:[], m:[] };
    const L = ref.line, pre = (x)=> Array.isArray(x) && x.length <= L.length && x.every((v, i)=> v===L[i]);
    A.l = (Array.isArray(A.l) ? A.l : []).filter(x=> !pre(x)).concat([L]);          // (a line it went on from: now part of it)
    const M = Array.isArray(A.m) ? A.m : [], has = new Set(M.map(x=> Array.isArray(x) ? JSON.stringify(x[0]) : '')), prof = annoProfile();
    nodes.forEach(n=>{ const r = hvAnnMarkRow(n, prof); if(r && !has.has(JSON.stringify(r[0]))) M.push(r); });
    A.m = M;
    return JSON.stringify(gnAnCanon(A));
  }
  // a scratch line out of the tree, quietly (nothing saved, nothing drawn)
  function hvCalcCut(S, node){
    (function drop(x){ S.nodes.delete(x.id); x.children.forEach(drop); })(node);
    const p = node.parent, i = p ? p.children.indexOf(node) : -1;
    if(i>=0) p.children.splice(i, 1);
  }
  function hvCalcDropAll(S){
    const tops = [];
    S.nodes.forEach(n=>{ if(n.calc && !(n.parent && n.parent.calc)) tops.push(n); });
    tops.forEach(n=> hvCalcCut(S, n));
    return tops.length;
  }
  function hvCalcStartText(a){
    const side = a.state.turn==='b' ? 'Black' : 'White';
    return a.parent ? 'Start: after '+hvNodeLabel(a)+', '+side+' to move' : 'Start: this position, '+side+' to move';
  }
  function hvCalcStart(){
    const S = HV_STATE;
    if(!S || !hvViewActive()) return;
    if(!hvCalcOk()){ hvSay('The Capture Calculator isn\u2019t available here'); return; }
    hvMenuClose();
    if(hvPromoOpen){ hvRemovePromo(); hvRenderBoard(); }
    CALC = { S, anchor:S.cur, path:[], snaps:new Map([[S.cur, hvCalcMkSnap(S.cur)]]), full:false };
    hvCalcUi();
    hvRenderControls();
    hvSay('Capture Calculator on. '+hvCalcStartText(S.cur));
  }
  // how: 'done' (V, Esc, Done: its moves go, the board back at the start), 'keep' (its moves stay as a side line, the
  // board where it is), 'away' (the board left the sequence, another game, leaving: its moves go, nothing moves)
  function hvCalcEnd(how){
    const C = CALC;
    if(!C) return;
    CALC = null;
    const S = C.S, here = S===HV_STATE;
    if(how!=='keep') C.snaps.forEach((o, n)=> hvCalcMkBack(n, o));          // what was drawn meanwhile on its start, the followed moves: gone
    // another device's version came meanwhile; edits: this device's own since the last save (its scratch moves aside)
    const stale = here && hvTacStale(), edits = stale && hvAnnText(false)!==(S.annText || '');
    const nodes = how==='keep' ? C.path.filter(n=> n.calc) : [];
    if(how==='keep') nodes.forEach(n=>{ delete n.calc; });
    else hvCalcDropAll(S);
    const kept = stale && hvCalcStale(C, how, edits, nodes);
    if(here && how!=='away'){
      if(how==='done' && S.nodes.get(C.anchor.id)===C.anchor) hvGoNode(C.anchor);
      else { hvRenderMoveList(); hvRenderControls(); }
      if(how==='keep' && !stale) hvAnnSoon();         // kept with the game (and synced) like any line you play
    }
    hvCalcUi();
    // another device's version of this game's analysis waited while it was on (hvAnnRefresh): the game opens again
    // with it (on a kept line: at the move the board is on, the line now in the record)
    if(here) setTimeout(()=>{
      try{
        if(HV_STATE!==S || CALC) return;
        if(kept && hvViewActive() && hvTacStale()){ HV_TREES.delete(String(S.game.id)); hvOpen(S.game, S.username, { at:hvNodeRef(S.cur), flip:S.flipped }); }
        else hvAnnRefresh();
      }catch(e){}
    }, 0);
  }
  // The record moved on while it was on (another device's version: hvAnnRefresh waited, hvAnnSave held this device's
  // edits back): saving the tree now would write over that version (review, 2026-11-19). As the tactic box does
  // (hvTacIntoRecord), a kept line goes into the record as it now is; this device's other edits meanwhile (a comment,
  // a badge, arrows) wait beside it in the other-version notice (Add them to these / Keep only these), as a sync does
  // with edits it couldn't send; the tree isn't kept for the next opening. True: the record has the kept line.
  function hvCalcStale(C, how, edits, nodes){
    const S = C.S, id = hvAnnId();
    if(!id) return false;
    clearTimeout(hvAnnTimer); hvAnnTimer = 0;
    let kept = false;
    if(how==='keep'){
      const t = hvCalcKeepRec(C, nodes || []), cur = gnNoteText(id);         // (with the drawings on its moves: review, 2026-11-19)
      if(t && t.length <= GN_MAX){ if(t!==cur) gnSetNote(id, t, S.game); kept = true; }
    }
    const mine = edits || (how==='keep' && !kept) ? hvAnnText(false) : '', n = GN.notes[id];
    if(mine && n && mine!==n.text){ n.conflict = { text:mine, at:Date.now(), mine:true, lost:true }; gnPersist(); }
    HV_TREES.delete(String(S.game.id));
    S.annStale = true;          // (until it opens again on the record: hvAnnSave, hvOpen's flush included, holds what's new: hvAnnHold)
    S.annHeld = hvAnnText(false);          // (the tree as it is now: in the record, or in the notice)
    return kept;
  }
  function hvCalcToggle(){
    if(!hvCalcOn()) return hvCalcStart();
    hvCalcEnd('done');
    clearTimeout(hvLiveT);          // (the start's own announcement gives way)
    hvSay('Capture Calculator off');
  }
  // the arrows inside the sequence (false: not in it)
  function hvCalcStep(dir, rep){
    const S = HV_STATE, C = CALC, i = hvCalcAt(S.cur);
    if(i==null) return false;
    if(dir<0){ if(i>=0) hvGoNode(i===0 ? C.anchor : C.path[i-1]); return true; }
    let n = C.path[i+1];
    if(!n && S.cur.children.length){ n = S.cur.children[0]; hvCalcPush(i, n); }      // its end: the line's next move joins it
    if(n) hvGoNode(n, { sound:true, rep:!!rep });
    return true;
  }
  function hvGoStart(){ if(HV_STATE) hvGoNode(hvCalcOn() ? CALC.anchor : HV_STATE.root); }
  function hvGoEnd(){
    if(!HV_STATE) return;
    if(hvCalcOn()) hvGoNode(CALC.path.length ? CALC.path[CALC.path.length-1] : CALC.anchor);
    else hvGoNode(hvLineEnd(HV_STATE.cur));
  }
  // the button's pressed state, the view's edge and the card
  function hvCalcUi(){
    const on = hvCalcOn(), v = document.getElementById('view-play-history'), btn = document.getElementById('hv-calc-btn'), card = document.getElementById('hv-calc');
    v.classList.toggle('is-calc', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if(!on && card.contains(document.activeElement)){
      const to = !btn.hidden ? btn : document.getElementById('hv-flip');
      try{ to.focus({ preventScroll:true }); }catch(e){}
    }
    if(card.hidden===on) card.hidden = !on;
    if(on) hvCalcRender();
    if(HV_STATE) hvRenderStrips();          // (Hide the count hides the strips' material while it's on)
  }
  function hvCalcRender(){
    if(!hvCalcOn()) return;
    const S = HV_STATE, C = CALC, $ = (id)=> document.getElementById(id), hide = !!hvPrefs.calcHide;
    const at = hvCalcAt(S.cur), k = at==null ? 0 : at + 1, a0 = C.anchor.ply + (C.anchor.off || 0);
    const you = S.me==='white' ? 'w' : S.me==='black' ? 'b' : null;
    const R = hvCalcRun(C.anchor.state, C.path.slice(0, k).map(n=> n.move), a0), W = hvCalcWords(R, you);
    const all = k < C.path.length ? hvCalcWords(hvCalcRun(C.anchor.state, C.path.map(n=> n.move), a0), you) : W;     // the moves after the board: shown, not counted
    const set = (el, t)=>{ if(el.textContent!==t) el.textContent = t; };
    set($('hv-calc-start'), hvCalcStartText(C.anchor));
    const bal = $('hv-calc-bal');
    set(bal, hide ? 'Count hidden: work it out in your head first.' : W.balance);
    bal.classList.toggle('is-hidden', hide);
    $('hv-calc-bar').hidden = hide;
    set($('hv-calc-bar-w'), 'White'+(you==='w' ? ' (you)' : ''));
    set($('hv-calc-bar-b'), 'Black'+(you==='b' ? ' (you)' : ''));
    const fill = $('hv-calc-fill');
    fill.className = 'hv-calc-fill'+(R.balance > 0 ? ' is-w' : R.balance < 0 ? ' is-b' : '');
    fill.style.width = (Math.min(10, Math.abs(R.balance)) * 5)+'%';
    // the verdict whole on a line of its own when it doesn't fit beside the status (never "by 1." alone)
    const stEl = $('hv-calc-status'), vd = W.verdict && !hide ? W.verdict : '';
    if(stEl.textContent!==W.status+(vd ? ' '+vd : '')){
      stEl.textContent = W.status;
      if(vd){ stEl.appendChild(document.createTextNode(' ')); stEl.appendChild(hvEl('span', 'hv-calc-verdict', vd)); }
    }
    const ol = $('hv-calc-moves'), fa = document.activeElement, fNode = fa && ol.contains(fa) && fa.dataset ? fa.dataset.node || '' : null;
    ol.textContent = '';
    if(!C.path.length) ol.appendChild(hvEl('li', 'hv-calc-hint', 'Play moves for both sides on the board.'));
    C.path.forEach((n, i)=>{
      const e = all.events[i], li = hvEl('li', 'hv-calc-row'+(i >= k ? ' is-later' : '')), b = hvEl('button', 'hv-calc-mv');
      b.type = 'button';
      b.dataset.node = n.id;
      if(i===k-1) b.setAttribute('aria-current', 'step');
      b.appendChild(hvEl('span', 'hv-calc-l', e ? e.label : hvNodeLabel(n)));
      b.appendChild(hvEl('span', 'hv-calc-t', e ? e.text : ''));
      b.appendChild(hvEl('span', 'hv-calc-p', e && i < k && !hide ? e.pointsText : ''));
      li.appendChild(b);
      ol.appendChild(li);
    });
    if(fNode!=null){          // (the keyboard's place: the move it was on, else the move the board is on, else Done)
      const to = (fNode && ol.querySelector('.hv-calc-mv[data-node="'+fNode+'"]')) || ol.querySelector('[aria-current]') || $('hv-calc-done');
      try{ to.focus({ preventScroll:true }); }catch(e){}
    }
    const tk = $('hv-calc-took');
    tk.textContent = '';
    [W.whiteTook, W.whitePromo, W.blackTook, W.blackPromo].forEach(t=>{ if(t) tk.appendChild(hvEl('p', 'hv-calc-tk', t)); });
    tk.hidden = hide || !W.whiteTook;
    set($('hv-calc-hide'), hide ? 'Show the count' : 'Hide the count');
    const keep = $('hv-calc-keep'), kOff = !hvAnnId() || !C.path.some(n=> n.calc);
    if(kOff && document.activeElement===keep) try{ $('hv-calc-done').focus({ preventScroll:true }); }catch(e){}
    if(keep.hidden!==kOff) keep.hidden = kOff;
    const full = $('hv-calc-full');          // (Keep found no room in the game's record: hvCalcKeepFits)
    set(full, C.full && !kOff ? TAC_FULL : '');
    full.hidden = !(C.full && !kOff);
    const cur = ol.querySelector('[aria-current]');
    if(cur && ol.scrollHeight > ol.clientHeight + 1){
      const r = cur.getBoundingClientRect(), o = ol.getBoundingClientRect();
      if(r.bottom > o.bottom) ol.scrollTop += r.bottom - o.bottom; else if(r.top < o.top) ol.scrollTop -= o.top - r.top;
    }
  }
  // a line deleted from the move list (hvDeleteFrom): its start gone ends it; its moves gone leave the sequence
  function hvCalcAfterDelete(S){
    if(!CALC || CALC.S!==S) return;
    if(S.nodes.get(CALC.anchor.id)!==CALC.anchor){ hvCalcEnd('away'); return; }
    const j = CALC.path.findIndex(x=> S.nodes.get(x.id)!==x);
    if(j>=0) CALC.path.length = j;
  }
  hvOnLeave(()=>{ if(CALC) hvCalcEnd('away'); });
  document.getElementById('hv-calc-btn').addEventListener('click', ()=>{ if(HV_STATE) hvCalcToggle(); });
  document.getElementById('hv-calc-done').addEventListener('click', ()=>{ if(hvCalcOn()) hvCalcToggle(); });
  document.getElementById('hv-calc-keep').addEventListener('click', ()=>{
    if(!hvCalcOn() || !hvAnnId()) return;
    if(!hvCalcKeepFits()){ CALC.full = true; hvCalcRender(); hvSay(TAC_FULL); return; }      // (it stays on, nothing lost)
    hvCalcEnd('keep');
    hvSay('Kept as a side line. Capture Calculator off');
  });
  document.getElementById('hv-calc-hide').addEventListener('click', ()=>{
    hvPrefs.calcHide = !hvPrefs.calcHide;
    hvSavePrefs();
    hvCalcRender();
    hvRenderStrips();
    hvSay(hvPrefs.calcHide ? 'Count hidden' : 'Count shown');
  });
  document.getElementById('hv-calc-moves').addEventListener('click', (e)=>{
    const b = e.target.closest('.hv-calc-mv'), S = HV_STATE;
    if(!b || !S || !hvCalcOn()) return;
    const n = S.nodes.get(b.dataset.node);
    if(n){ hvGoNode(n); hvRevealBoard(); }          // (a phone scrolled down to the card: the board back in view)
  });

  views['history'] = document.getElementById('view-history');
  views['play-history'] = document.getElementById('view-play-history');
  document.getElementById('card-history').addEventListener('click', ()=> showView('history'));   // ghShown loads and draws it
  document.getElementById('card-play').addEventListener('click', ()=> showView('hub'));          // the Play page: Online, Bot, Game History, Saved Puzzles

