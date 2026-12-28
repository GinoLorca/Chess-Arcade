  // ---- prefs: engine switch, engine arrows (best, 2nd, 3rd), suggested moves
  //      hidden (E: the arrows and lines, never the eval), last tab, explorer database ----
  const HV_PREFS_KEY = 'wavyChessPrepReviewPrefs';
  const HV_TABS = ['moves', 'review', 'explorer', 'similar', 'notes'];
  const HV_TABS1 = ['review', 'moves', 'notes'], HV_TABS2 = ['engine', 'explorer', 'similar'];      // the two cards under three columns
  const HV_CARDS = ['head', 'phase', 'notes', 'comment', 'engine', 'tabs'];     // the cards around the board (Settings)
  const HCT = ['review', 'phase', 'pawns'];      // the Game review card's own tabs (hct*, 2026-11-24)
  const hvPrefs = (function(){
    // v3 (2026-11-24): Phase of the game is a tab of the Game review card, on. v2 (2026-11-02) had it off
    // unless turned on, and wrote that off with every save: an off saved by v2 is nobody's choice and comes
    // on; one saved before v2 (on by default then) or since v3 is, and stays. ctab: the card's tab. fold: the
    // left column's two cards folded to their first lines (three columns). cards.comment (2026-11-02,
    // the comment card over the engine): on, and on for a save from before it (no key)
    // tab1 / tab2 (2026-11-02): the two tabbed cards' tabs under three columns (Game review | Moves |
    // Notes, Engine | Explorer); tab is the three columns' own
    const p = { v:3, engine:true, arrows:[true, true, true], hide:false, tab:'moves', exDb:'masters', cards:{ head:true, phase:true, notes:true, comment:true, engine:true, tabs:true }, ctab:'review',
      fold:{ head:false, notes:false }, tab1:'moves', tab2:'engine', calcHide:false };
    try{
      const raw = JSON.parse(localStorage.getItem(HV_PREFS_KEY) || 'null');
      if(raw && typeof raw==='object'){
        if(typeof raw.engine==='boolean') p.engine = raw.engine;
        if(Array.isArray(raw.arrows) && raw.arrows.length===3 && raw.arrows.every(b=> typeof b==='boolean')) p.arrows = raw.arrows.slice();
        else if(raw.arrow===false) p.arrows = [false, false, false];   // the earlier best-move switch, turned off
        if(typeof raw.hide==='boolean') p.hide = raw.hide;
        if(HV_TABS.indexOf(raw.tab)>=0) p.tab = raw.tab;
        if(HV_TABS1.indexOf(raw.tab1)>=0) p.tab1 = raw.tab1;
        if(HV_TABS2.indexOf(raw.tab2)>=0) p.tab2 = raw.tab2;
        if(raw.exDb==='masters' || raw.exDb==='lichess') p.exDb = raw.exDb;
        if(raw.cards && typeof raw.cards==='object') HV_CARDS.forEach(k=>{ if(typeof raw.cards[k]==='boolean') p.cards[k] = raw.cards[k]; });
        if(raw.v===2) p.cards.phase = true;
        if(HCT.indexOf(raw.ctab)>=0) p.ctab = raw.ctab;
        if(typeof raw.calcHide==='boolean') p.calcHide = raw.calcHide;     // the Capture Calculator's "Hide the count" (2026-11-19)
        if(raw.fold && typeof raw.fold==='object') ['head', 'notes'].forEach(k=>{ if(typeof raw.fold[k]==='boolean') p.fold[k] = raw.fold[k]; });
      }
    }catch(e){}
    return p;
  })();
  function hvSavePrefs(){
    // the engine Analyze turned on for a played-out position only (PX.engWas) is never the saved setting
    const o = PX && PX.engWas===false ? Object.assign({}, hvPrefs, { engine:false }) : hvPrefs;
    try{ localStorage.setItem(HV_PREFS_KEY, JSON.stringify(o)); }catch(e){}
    hvArrPaint();
  }

  // ---- state ----
  let HV_STATE = null;
  let hvSeq = 0;
  const HV_TREES = new Map();          // gameId -> tree, this session only (30 games, oldest dropped)
  const hvBoardEl = document.getElementById('hv-board');
  let marksHv = newMarks();            // live alias of the current node's marks (old tests read it)
  const arrowSvgHv = makeArrowOverlay();
  // The engine's arrow: its own layer under the user's (z-index 4 vs 5), in
  // square units, so it scales with the board without a resize observer.
  const hvEngSvg = document.createElementNS(ARROW_SVG_NS, 'svg');
  hvEngSvg.setAttribute('class', 'hv-eng-svg');
  hvEngSvg.setAttribute('id', 'hv-eng-svg');
  hvEngSvg.setAttribute('viewBox', '0 0 8 8');
  hvEngSvg.setAttribute('preserveAspectRatio', 'none');
  hvEngSvg.setAttribute('aria-hidden', 'true');
  let hvSelected = null, hvPreSel = null, hvPromoOpen = false;
  const hvNodeLs = new Set(), hvPaneLs = new Set(), hvGameLs = new Set(), hvLeaveLs = new Set();
  function hvOnNode(fn){ hvNodeLs.add(fn); return ()=> hvNodeLs.delete(fn); }
  function hvOnPane(fn){ hvPaneLs.add(fn); return ()=> hvPaneLs.delete(fn); }
  function hvOnGame(fn){ hvGameLs.add(fn); return ()=> hvGameLs.delete(fn); }     // a game was opened (HV_STATE is new)
  function hvOnLeave(fn){ hvLeaveLs.add(fn); return ()=> hvLeaveLs.delete(fn); }  // leaving the review (before the engine quits)
  function hvFire(set, arg){ set.forEach(fn=>{ try{ fn(arg); }catch(e){ try{ console.warn('game review listener', e); }catch(e2){} } }); }
  function hvEl(tag, cls, text){
    const e = document.createElement(tag);
    if(cls) e.className = cls;
    if(text!=null) e.textContent = String(text);
    return e;
  }
  function hvViewActive(){ return !!(views['play-history'] && views['play-history'].classList.contains('active')); }
  function hvUci(m){ return idxToAlg(m.from)+idxToAlg(m.to)+(m.promotion||''); }

  // ---- the move tree ----
  function hvMkNode(parent, move, state, san, id, isMain){
    const ply = parent ? parent.ply+1 : 0;
    const half = parent ? ((move.piece==='p' || move.captured || move.isEP) ? 0 : parent.half+1) : 0;
    const off = parent ? parent.off : (state.turn==='b' ? 1 : 0);     // 1: Black moved first (a set position)
    const f = pzStateToFEN(state, ply + off).split(' ');
    f[4] = String(half);
    return { id, parent, children:[], san: san || null, uci: move ? hvUci(move) : null, move: move || null,
      state, fen: f.join(' '), fen4: f.slice(0, 4).join(' '), ply, off, half, main: !!isMain, marks: null };
  }
  function hvTreeFor(game){
    const sig = String(game.moves || '').trim();
    const key = game.id ? String(game.id) : null;
    const have = key ? HV_TREES.get(key) : null;
    // a tree kept from before your analysis record changed (another device's marks came in while the review was closed) is built
    // again: what stands on it would hide theirs, and be saved over them (2026-11-25)
    if(have && have.sig===sig && (have.rec==null || have.rec===gnNoteText('an-'+key))){ HV_TREES.delete(key); HV_TREES.set(key, have); return have; }
    const built = hvBuildPlyStates(sig ? sig.split(/\s+/) : [], hvStartState(game));
    const root = hvMkNode(null, null, built.plyStates[0], null, 'root', true);
    if(game._practice) pxRoot(root, game.initialFen);
    const nodes = new Map([['root', root]]), main = [];
    let prev = root;
    built.moves.forEach((mv, i)=>{
      const n = hvMkNode(prev, mv, built.plyStates[i+1], built.sanMoves[i], 'm'+(i+1), true);
      prev.children.push(n); nodes.set(n.id, n); main.push(n); prev = n;
    });
    const tree = { sig, root, nodes, main, plyStates: built.plyStates, sanMoves: built.sanMoves };
    if(key){
      HV_TREES.set(key, tree);
      while(HV_TREES.size > 30) HV_TREES.delete(HV_TREES.keys().next().value);
    }
    return tree;
  }
  function hvNode(){ return HV_STATE ? HV_STATE.cur : null; }
  function hvEffectivePly(){ return HV_STATE ? HV_STATE.cur.ply : 0; }
  function hvMarksOf(node){
    if(!node.marks){
      const m = newMarks();
      m.pos = ()=> ({ board: node.state.board, turn: node.state.turn, ep: node.state.epSquare });
      node.marks = m;
    }
    return node.marks;
  }
  // Plays a move after `from` (a move object or a uci string): follows an
  // existing child with the same move, otherwise adds a variation. null when
  // the move isn't legal there. peek: a letter card's link (2026-11-28): a new move is a scratch move (hvPeekDrop).
  function hvPlay(from, mv, peek){
    if(!HV_STATE || !from || mv==null) return null;
    let move = null;
    if(typeof mv==='string'){
      if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(mv)) return null;
      try{ move = pzApplyUCI(from.state, mv).move; }catch(e){ return null; }
    } else {
      move = pzAllLegalMoves(from.state).find(m=> m.from===mv.from && m.to===mv.to && (m.promotion||null)===(mv.promotion||null)) || null;
      if(!move) return null;
    }
    const uci = hvUci(move);
    const ex = from.children.find(c=> c.uci===uci), calc = hvCalcAt(from);     // calc: from is in the Capture Calculator's sequence
    if(ex){ if(calc!=null) hvCalcPush(calc, ex); else if(ex.peek && !peek){ hvPeekKeep(ex); if(!hvAnnBusy) hvAnnSoon(); } return ex; }
    const next = pzApplyMoveRaw(from.state, move);
    const node = hvMkNode(from, move, next, pzMoveToSAN(from.state, move, next), 'v'+(++hvSeq), false);
    from.children.push(node);
    HV_STATE.nodes.set(node.id, node);
    if(calc!=null){ node.calc = true; hvCalcPush(calc, node); }       // scratch: never saved, gone when it ends (unless kept)
    else if(peek){ node.peek = true; hvPeekAny = true; }          // a letter card link's: scratch too, never saved (hvPeekDrop)
    else { if(from.peek) hvPeekKeep(from); if(!hvAnnBusy) hvAnnSoon(); }         // a new side line is kept with the game (hvAnnSave), with the scratch moves it goes on from
    return node;
  }
  // A letter card's link to a move the game didn't play (fix round, 2026-11-28; the rule: opening a card, reading it and its
  // links never save): the move is shown as a scratch move (n.peek, in italics like the Capture Calculator's), never in the
  // record (hvAnnText) unless something of yours is on it (hvPeekUsed: a move played on from it, a comment, a drawing, a
  // badge, a highlight, a golden rule). The board going off its line drops it (hvGoNode), or keeps it as an ordinary side
  // line when something of yours is on it. (Notes', the comment card's and the tactic card's links add the line as before.)
  var hvPeekAny = false, hvPeekTo = null;          // (a scratch move made since the last drop; the move a link is going to)
  function hvPeekUsed(n){
    const m = hvCalcMarks(n);
    return !!(n.comment || n.hl || n.gold || n.goldLine || hvOwnBadge(n) || (m && hasMarks(m)) || n.children.some(c=> !c.calc && (!c.peek || hvPeekUsed(c))));
  }
  function hvScratch(n){ return !!n.calc || (!!n.peek && !hvPeekUsed(n)); }
  function hvPeekKeep(n){ for(let x = n; x && x.peek; x = x.parent) delete x.peek; }
  function hvPeekDrop(S, to){
    const on = new Set(), tops = [];
    [to, hvPeekTo].forEach(t=>{ for(let x = t; x; x = x.parent) on.add(x); });
    S.nodes.forEach(n=>{ if(n.peek && !(n.parent && n.parent.peek)) tops.push(n); });
    let left = false;
    const settle = (n)=>{ if(!n.peek) return; if(hvPeekUsed(n)){ delete n.peek; n.children.slice().forEach(settle); } else hvCalcCut(S, n); };
    tops.forEach(n=>{ if(on.has(n)) left = true; else settle(n); });
    hvPeekAny = left;
  }
  // 'Start', '14. Nf5' or '14...Nf5'
  function hvNodeLabel(node){
    if(!node || !node.parent) return 'Start';
    const a = node.ply + (node.off || 0), num = Math.ceil(a/2);
    return a % 2 ? num+'. '+node.san : num+'...'+node.san;
  }
  function hvBranchBase(node){ let b = node; while(b && !b.main) b = b.parent; return b; }
  function hvNodeRef(node){
    if(!node) return null;
    if(node.main) return { ply: node.ply };
    const ucis = [];
    let n = node;
    while(n && !n.main){ ucis.unshift(n.uci); n = n.parent; }
    return { line: [n ? n.ply : 0].concat(ucis) };
  }
  function hvNodeFromRef(ref){
    const S = HV_STATE;
    if(!S || !ref || typeof ref!=='object') return null;
    if(ref.ply!=null){
      const p = Number(ref.ply);
      if(!Number.isInteger(p) || p < 0 || p > S.main.length) return null;
      return p===0 ? S.root : S.main[p-1];
    }
    const L = ref.line;
    if(!Array.isArray(L) || !L.length || L.length > 61) return null;
    const bp = Number(L[0]);
    if(!Number.isInteger(bp) || bp < 0 || bp > S.main.length) return null;
    const ucis = L.slice(1);
    // validate the whole line before adding any node
    let st = bp===0 ? S.root.state : S.main[bp-1].state;
    for(const u of ucis){
      if(typeof u!=='string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) return null;
      try{ st = pzApplyUCI(st, u).next; }catch(e){ return null; }
    }
    let n = bp===0 ? S.root : S.main[bp-1];
    for(const u of ucis){ n = hvPlay(n, u); if(!n) return null; }
    return n;
  }
  function hvGoRef(ref){
    const n = hvNodeFromRef(ref);
    if(n) hvGoNode(n);
    return n;
  }
  // Mate, stalemate and the automatic draws, as chess.js (Repertoire Lab)
  // counts them. score is RL's gameOverScore.
  function hvInsufficient(board){
    let n = 0, bishops = [], kn = 0, bs = 0;
    for(let i=0;i<64;i++){
      const p = board[i];
      if(!p) continue;
      n++;
      if(p.type==='b'){ bs++; bishops.push((Math.floor(i/8) + i%8) % 2); }
      else if(p.type==='n') kn++;
      else if(p.type!=='k') return false;
    }
    if(n===2) return true;
    if(n===3 && (bs===1 || kn===1)) return true;
    if(n===bs+2 && bs>0) return bishops.every(c=> c===bishops[0]);
    return false;
  }
  function hvTerminal(node){
    if(!node) return null;
    if(node._term!==undefined) return node._term;
    const st = node.state;
    let r = null;
    if(!pzAllLegalMoves(st).length){
      r = pzIsInCheck(st, st.turn)
        ? { kind:'mate', score:{ type:'mate', value: st.turn==='w' ? -1 : 1 } }
        : { kind:'stalemate', score:{ type:'cp', value:0 } };
    } else if(hvInsufficient(st.board)){
      r = { kind:'insufficient', score:{ type:'cp', value:0 } };
    } else {
      let seen = 0;
      for(let n = node; n; n = n.parent) if(n.fen4===node.fen4) seen++;
      if(seen >= 3) r = { kind:'threefold', score:{ type:'cp', value:0 } };
      else if(node.half >= 100) r = { kind:'fifty', score:{ type:'cp', value:0 } };
    }
    node._term = r;
    return r;
  }
  // SAN with move numbers from `node` along `ucis`: '14...Nf5 15. Qg4 Kh8'.
  // Stops at the first illegal move. Cached by position + moves.
  const HV_SAN_CACHE = new Map();
  function hvSanLine(node, ucis, max){
    if(!node || !ucis) return '';
    max = max || 12;
    const list = ucis.slice(0, max);
    const key = node.fen+'|'+list.join(' ');
    const hit = HV_SAN_CACHE.get(key);
    if(hit!=null) return hit;
    let st = node.state, ply = node.ply + (node.off || 0);
    const out = [];
    for(let i=0;i<list.length;i++){
      let r;
      try{ r = pzApplyUCI(st, list[i]); }catch(e){ break; }
      const san = pzMoveToSAN(st, r.move, r.next);
      const num = Math.floor(ply/2)+1;
      out.push(st.turn==='w' ? num+'. '+san : (i===0 ? num+'...'+san : san));
      st = r.next; ply++;
    }
    const s = out.join(' ');
    if(HV_SAN_CACHE.size > 3000) HV_SAN_CACHE.clear();
    HV_SAN_CACHE.set(key, s);
    return s;
  }

  // Click to draw's own state (hvCd*, below): the mode, the color, the arrow's first square
  var HV_CD = { mode:'arrow', color:'#2ecc71', from:null, shown:false };
  // ---- the board ----
  function hvCanMove(){ return !!(HV_STATE && HV_STATE.std && !hvPromoOpen && !pxWaits()); }
  function hvRenderBoard(){
    const S = HV_STATE;
    if(!S) return;
    const n = S.cur, st = n.state;
    hvBoardEl.innerHTML = '';
    hvBoardEl.setAttribute('aria-label', n.parent ? 'Board after '+hvNodeLabel(n) : 'Board at the starting position');
    const ranks = S.flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    const files = S.flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    const can = hvCanMove();
    if(hvSelected!=null && !(can && st.board[hvSelected] && st.board[hvSelected].color===st.turn)) hvSelected = null;
    const targets = hvSelected!=null ? new Set(pzLegalMovesFrom(st, hvSelected).map(m=> m.to)) : null;
    const lm = n.move;
    const chk = pzIsInCheck(st, st.turn) ? findKing(st.board, st.turn) : -1;
    ranks.forEach(r=>{
      files.forEach(c=>{
        const idx = rcIdx(r, c);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0) ? 'dark' : 'light');
        sq.dataset.idx = idx;
        if(lm && (idx===lm.from || idx===lm.to)){ sq.classList.add('last-move'); if(idx===lm.to) sq.classList.add('lm-to'); }
        if(idx===chk) sq.classList.add('in-check');
        const piece = st.board[idx];
        if(piece){
          const wrap = document.createElement('span');
          wrap.className = 'piece-wrap';
          wrap.innerHTML = PIECE_SVG[piece.color+piece.type.toUpperCase()];
          sq.appendChild(wrap);
          if(can && piece.color===st.turn) sq.classList.add('draggable');
        }
        if(hvSelected===idx) sq.classList.add('picked');
        if(targets && targets.has(idx)){ sq.classList.add('move-dot'); sq.classList.add('movable'); }
        hvBoardEl.appendChild(sq);
      });
    });
    ccMarkPick(hvBoardEl, st);
    hvBoardEl.appendChild(hvEngSvg);
    hvBoardEl.appendChild(arrowSvgHv);
    hvDrawEngArrow();
    renderMarks(hvBoardEl, arrowSvgHv, marksHv, st.board);
    if(typeof hrDecorateBoard==='function'){ try{ hrDecorateBoard(hvBoardEl, n); }catch(e){} }
    if(n.clamp) hvClampSqDraw();          // the move's CLAMP letters on their squares
    else if(HV_LC) hvLcAfter();           // (a letter card whose letters are gone closes)
    hvTacDraw();                          // a tactic on the move (or the one being marked): arrows, rings, icon, pill
    hvCdMark();                           // Click to draw: the arrow's first square
  }
  function hvBuildLabels(){
    const flipped = !!(HV_STATE && HV_STATE.flipped);
    const rankEl = document.getElementById('hv-rank-labels');
    const fileEl = document.getElementById('hv-file-labels');
    rankEl.innerHTML = '';
    (flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0]).forEach(r=>{
      const d = document.createElement('div'); d.className = 'rlabel'; d.textContent = r+1;
      rankEl.appendChild(d);
    });
    fileEl.innerHTML = '';
    (flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7]).forEach(c=>{
      const d = document.createElement('div'); d.className = 'flabel'; d.textContent = 'abcdefgh'[c];
      fileEl.appendChild(d);
    });
  }
  // Try your own moves: drag, or click a piece and then its square. Any side
  // may move, at any node (analysis is free). wireDrag goes first, before
  // the board's own listeners.
  wireDrag(hvBoardEl, {
    canDragFrom: (idx)=>{
      if(!hvCanMove()) return false;
      const st = HV_STATE.cur.state, p = st.board[idx];
      return !!p && p.color===st.turn;
    },
    targetsFor: (from)=> HV_STATE ? pzLegalMovesFrom(HV_STATE.cur.state, from).map(m=> m.to) : [],
    onDrop: (from, to)=> hvResolveDrop(from, to),
    // a board for going over a game: a finger rested on a piece draws from it, unless switched off (Settings)
    holdDraws: ()=> lookPrefs.holdDrawPieces!=='off'
  });
  const hvAnnoPen = wireAnnotations(
    hvBoardEl,
    ()=> marksHv,
    ()=>{ if(HV_UC) hvUcHide(); renderMarks(hvBoardEl, arrowSvgHv, marksHv, HV_STATE ? HV_STATE.cur.state.board : []); },          // (a drawing or a clear: the last Undo clear goes)
    ()=> hvSqSkip()          // Space + right-click is a square's CLAMP box, not a highlight (and while one is asked for)
  );
  // ---- Undo clear (hvUc*, 2026-11-28). The user lost drawings to a plain left-click on this board: "put the undo there, please,
  // just in case ... next to the share copy PGN calculator". A left-click (a tap) that clears the move's arrows and highlights keeps
  // what it took off, and the row under the board shows Undo clear: it puts them back exactly as they were (the record the same,
  // byte for byte: Larry-Duet's marks its own again) and saves at once. One level. It goes with the next drawing or clear, another
  // move, another game, leaving the review, or after 30 seconds (later while it has the keyboard). A click that clears nothing
  // shows nothing; Click to draw never clears. The puzzle Analyze board is this board: the same (nothing saved there). ----
  const HV_UC_MS = 30000;
  let HV_UC = null;          // { S, node, m: the marks object, snap: what was in it, d: Larry-Duet's d before the clear (undefined: none), t: the timer }
  const hvUcBtn = document.getElementById('hv-undo-clear');
  function hvUcCopy(m){
    const o = {};
    Object.keys(m).forEach(k=>{ if(m[k]!==undefined && typeof m[k]!=='function') o[k] = JSON.parse(JSON.stringify(m[k])); });
    return o;
  }
  function hvUcPut(m, o){          // (into the same object, arrays and maps: whatever holds them sees them back)
    clearMarksObj(m);
    Object.keys(o).forEach(k=>{
      const v = JSON.parse(JSON.stringify(o[k]));
      if(Array.isArray(m[k]) && Array.isArray(v)){ m[k].length = 0; v.forEach(x=> m[k].push(x)); }
      else if(m[k] && typeof m[k]==='object' && !Array.isArray(m[k]) && v && typeof v==='object' && !Array.isArray(v)){ Object.keys(m[k]).forEach(j=> delete m[k][j]); Object.assign(m[k], v); }
      else m[k] = v;
    });
  }
  function hvUcHide(){
    const U = HV_UC;
    HV_UC = null;
    if(U) clearTimeout(U.t);
    if(hvUcBtn && !hvUcBtn.hidden){
      const had = document.activeElement===hvUcBtn;
      hvUcBtn.hidden = true;
      hvUcBtn.parentElement.classList.remove('has-uc');
      if(had) try{ document.getElementById('hv-calc-btn').focus({ preventScroll:true }); }catch(e){}          // (the keyboard stays in the row)
    }
  }
  function hvUcArm(U){
    clearTimeout(U.t);
    U.t = setTimeout(()=>{ if(HV_UC!==U) return; if(document.activeElement===hvUcBtn) hvUcArm(U); else hvUcHide(); }, HV_UC_MS);
  }
  hvAnnoPen.onClear = (m)=>{
    const S = HV_STATE;
    if(!S || !hvUcBtn || m!==marksHv || m!==hvMarksOf(S.cur)) return null;
    let d;
    try{ const t = hvAnnId() ? hvAnnText(false) : '', A = t ? JSON.parse(t) : null; d = A && 'd' in A ? A.d : undefined; }catch(e){ d = undefined; }
    const U = { S, node:S.cur, m, snap:hvUcCopy(m), d, t:0 };
    return ()=>{ HV_UC = U; hvUcBtn.hidden = false; hvUcBtn.parentElement.classList.add('has-uc'); hvUcArm(U); };
  };
  function hvUcUndo(){
    const U = HV_UC;
    hvUcHide();
    if(!U || HV_STATE!==U.S || U.S.cur!==U.node || hvMarksOf(U.node)!==U.m || hasMarks(U.m)) return false;          // (something new in their place: never put over it)
    hvUcPut(U.m, U.snap);
    renderMarks(hvBoardEl, arrowSvgHv, U.m, U.node.state.board);
    if(hvAnnId()){
      clearTimeout(hvAnnTimer); hvAnnTimer = 0;
      if(U.d!==undefined) U.S.annDj = U.d;          // (Larry-Duet's entries for them, as before the clear: hvAnnText keeps each one still as written)
      try{ hvAnnSave(); } finally { U.S.annDj = null; }
    }
    hvSay('Drawings back on '+hvNodeLabel(U.node));
    return true;
  }
  if(hvUcBtn) hvUcBtn.addEventListener('click', ()=>{ hvUcUndo(); });
  hvOnNode(()=> hvUcHide());
  hvOnGame(()=> hvUcHide());
  hvOnLeave(()=> hvUcHide());
  onLeavePlay(()=> hvUcHide());
  // A touch screen scrolls this page (the panels are under the board). A
  // finger on a piece that can be moved has the piece at once, from the
  // first pixel, as on lichess and in Repertoire Lab: it used to have to
  // rest there first (120 ms), and one that set off at once scrolled the
  // page instead, so a quick move was a scroll and the board felt slow.
  // A swipe from an empty square, or a piece that can't move, still
  // scrolls. A finger held still draws (wireAnnotations, unless that is
  // switched off for pieces in Settings) and taps pick and move as before.
  // The touchmove listener goes on the touched element itself: the board
  // redraws on this pointerdown, and a removed square's touch events reach
  // neither the board nor the window.
  const HV_TOUCH_DECIDE = 8;
  hvBoardEl.addEventListener('pointerdown', (e)=>{
    if(e.pointerType==='mouse' || !e.isPrimary) return;
    const tgt = e.target;
    if(!tgt || !tgt.addEventListener) return;
    const sqEl = tgt.closest ? tgt.closest('.sq') : null;
    let movable = false;
    if(sqEl && hvCanMove()){
      const idx = Number(sqEl.dataset.idx), st = HV_STATE.cur.state, p = st.board[idx];
      movable = !!p && p.color===st.turn && pzLegalMovesFrom(st, idx).length > 0;
    }
    // event times (when the finger moved), not handling times: the board's
    // redraw on this pointerdown can hold the next touchmove back
    const h = { x:e.clientX, y:e.clientY, at:e.timeStamp, drag:null };
    const move = (ev)=>{
      if(h.drag===false) return;
      if(h.drag===true || annoHoldActive){ if(ev.cancelable) ev.preventDefault(); return; }
      const t = ev.touches && ev.touches[0];
      if(!t || Math.hypot(t.clientX - h.x, t.clientY - h.y) < HV_TOUCH_DECIDE) return;
      h.drag = movable;
      if(h.drag && ev.cancelable) ev.preventDefault();
    };
    const end = ()=>{ tgt.removeEventListener('touchmove', move); tgt.removeEventListener('touchend', end); tgt.removeEventListener('touchcancel', end); };
    tgt.addEventListener('touchmove', move, { passive:false });
    tgt.addEventListener('touchend', end);
    tgt.addEventListener('touchcancel', end);
  });
  // ... and the piece a scrolling swipe landed on isn't left picked
  hvBoardEl.addEventListener('pointercancel', ()=>{
    if(hvSelected!==hvPreSel){ hvSelected = hvPreSel; if(HV_STATE) hvRenderBoard(); }
  });
  hvBoardEl.addEventListener('pointerdown', (e)=>{
    if(!hvCanMove() || e.button!==0) return;
    const sqEl = e.target.closest('.sq');
    if(!sqEl || !hvBoardEl.contains(sqEl)) return;
    const idx = Number(sqEl.dataset.idx), st = HV_STATE.cur.state;
    hvPreSel = hvSelected;
    const piece = st.board[idx];
    if(piece && piece.color===st.turn && hvSelected!==idx){ hvSelected = idx; hvRenderBoard(); }
  });
  hvBoardEl.addEventListener('click', (e)=>{
    if(!hvCanMove()) return;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const sqEl = under && under.closest ? under.closest('.sq') : null;
    if(!sqEl || !hvBoardEl.contains(sqEl)) return;
    const idx = Number(sqEl.dataset.idx), st = HV_STATE.cur.state;
    if(hvPreSel!=null && hvPreSel!==idx && pzLegalMovesFrom(st, hvPreSel).some(m=> m.to===idx)){
      hvResolveDrop(hvPreSel, idx);
      return;
    }
    if(hvPreSel===idx){ hvSelected = null; hvRenderBoard(); return; }
    const piece = st.board[idx];
    if(!(piece && piece.color===st.turn)){ hvSelected = null; hvRenderBoard(); }
  });
  document.addEventListener('pointerdown', (e)=>{
    if(hvSelected!=null && !hvBoardEl.contains(e.target)){ hvSelected = null; if(HV_STATE) hvRenderBoard(); }
  }, true);
  function hvResolveDrop(from, to){
    if(!hvCanMove()) return;
    hvSelected = null;
    const st = HV_STATE.cur.state;
    const cands = pzLegalMovesFrom(st, from).filter(m=> m.to===to);
    if(!cands.length){ hvRenderBoard(); return; }
    if(cands.length===1){ hvMoveMade(cands[0]); return; }
    hvShowPromo(hvBoardEl.querySelector('[data-idx="'+to+'"]'), st.turn, cands);
  }
  function hvMoveMade(move){
    if(pxPlaying()){ pxUserMove(move); return; }      // Play it out: your move in the game, then the engine's reply
    const n = hvPlay(HV_STATE.cur, move);
    if(n) hvGoNode(n, { sound:true });
  }
  function hvRemovePromo(){
    const el = document.getElementById('hv-promo-picker');
    if(el) el.remove();
    hvPromoOpen = false;
  }
  // A copy of Puzzles' promotion picker (showPromoPickerPz).
  function hvShowPromo(sqEl, color, candidates){
    hvRemovePromo();
    if(!sqEl) return;
    hvPromoOpen = true;
    const frame = hvBoardEl.closest('.board-frame');
    const frameRect = frame.getBoundingClientRect(), sqRect = sqEl.getBoundingClientRect();
    const picker = document.createElement('div');
    picker.className = 'promo-picker';
    picker.id = 'hv-promo-picker';
    picker.setAttribute('role', 'dialog');
    picker.setAttribute('aria-label', 'Promote to');
    // A picker for Black's back rank opens upward so it stays on the board.
    const down = sqRect.top - frameRect.top < frameRect.height/2;
    picker.style.left = (sqRect.left - frameRect.left) + 'px';
    if(down) picker.style.top = (sqRect.top - frameRect.top) + 'px';
    else picker.style.bottom = (frameRect.bottom - sqRect.bottom) + 'px';
    function cleanup(){
      picker.remove();
      document.removeEventListener('pointerdown', onOutside, true);
      hvPromoOpen = false;
      hvRenderBoard();
    }
    function onOutside(e){ if(!picker.contains(e.target)) cleanup(); }
    const names = { q:'Queen', n:'Knight', r:'Rook', b:'Bishop' };
    ['q','n','r','b'].forEach(pt=>{
      const m = candidates.find(c=> c.promotion===pt);
      if(!m) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.promo = pt;
      btn.setAttribute('aria-label', names[pt]);
      btn.style.width = sqRect.width+'px';
      btn.style.height = sqRect.width+'px';
      btn.innerHTML = PIECE_SVG[color+pt.toUpperCase()];
      btn.addEventListener('click', (e)=>{
        e.stopPropagation();
        picker.remove();
        document.removeEventListener('pointerdown', onOutside, true);
        hvPromoOpen = false;
        hvMoveMade(m);
      });
      picker.appendChild(btn);
    });
    frame.appendChild(picker);
    setTimeout(()=> document.addEventListener('pointerdown', onOutside, true), 0);
  }

  // ---- showing a node ----
  function hvGoNode(node, opts){
    const S = HV_STATE;
    if(!S || !node) return;
    if(CALC && CALC.S===S && node!==CALC.anchor && CALC.path.indexOf(node)<0) hvCalcEnd('away');     // left the Capture Calculator's sequence
    if(hvPeekAny) hvPeekDrop(S, node);          // off a letter card link's scratch line: dropped
    const prev = S.cur;
    S.cur = node;
    dlGameMoveSoon();
    hvCcStep = !!(opts && opts.sound); hvCcRep = !!(opts && opts.rep);
    hvSelected = null;
    if(hvPromoOpen) hvRemovePromo();
    marksHv = hvMarksOf(node);
    const step = !!(opts && opts.sound && prev && node.parent===prev && node.move);
    if(step){
      animatePieceMove(hvBoardEl, node.move.from, node.move.to, hvRenderBoard);
      let keys = [];
      try{ keys = pzMoveSoundKeys(node.state, node.move, !!node.move.captured || !!node.move.isEP); playSoundSequence(keys); }catch(e){}
      hvTacCue(node, keys, !!opts.rep);          // a marked move: the tactic's cue after the move's own sound (rep: a held key's)
    } else hvRenderBoard();
    hvRenderMoveList();
    hvRenderStrips();
    hvRenderControls();
    if(CALC) hvCalcRender();
    hvUpdateSiteLink();
    hvLiveAnalyze();
    hvRenderEngineNow();
    if(node!==prev){ hvFire(hvNodeLs, node); hvAnnounce(node); }
  }
  // In one column (phone, iPad portrait) the panels sit under the board: a
  // jump picked there (a note's diagram, a review count, a move far down
  // the list, an explorer move) brings the board back into view, or
  // nothing would seem to happen. A board mostly in view stays put (whole:
  // only one all in view).
  function hvRevealBoard(whole){
    const b = hvBoardEl.getBoundingClientRect();
    if(!b.height || !hvViewActive()) return;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if((Math.min(b.bottom, vh) - Math.max(b.top, 0)) / b.height >= (whole ? 0.99 : 0.6)) return;
    const top = document.getElementById('hv-row-top').getBoundingClientRect().top;
    const fab = document.getElementById('home-fab'), fr = fab ? fab.getBoundingClientRect() : null;
    const clear = fr && fr.height ? fr.bottom + 6 : 8;           // under the corner buttons
    const y = Math.max(0, window.scrollY + top - clear);
    try{ window.scrollTo({ top:y, behavior: reducedMotion() ? 'auto' : 'smooth' }); }catch(e){ window.scrollTo(0, y); }
  }
  // A screen reader hears the move reached (once stepping pauses).
  const hvLive = hvEl('div', 'hv-sr');
  hvLive.id = 'hv-live';
  hvLive.setAttribute('aria-live', 'polite');
  (hvBoardEl.closest('.hv-frame') || hvBoardEl.parentNode).appendChild(hvLive);
  hvBoardEl.setAttribute('role', 'group');
  let hvLiveT = 0, hvSayT = 0;
  // A key that changes no move (1, 2, 3, E, a blocked B) says what it did.
  // Emptied first, so the same words twice are read twice.
  function hvSay(text){
    clearTimeout(hvSayT);
    hvLive.textContent = '';
    hvSayT = setTimeout(()=>{ hvLive.textContent = text; }, 60);
  }
  function hvAnnounce(node){
    clearTimeout(hvLiveT);
    hvLiveT = setTimeout(()=>{
      if(!HV_STATE || HV_STATE.cur!==node) return;
      const tc = hvTacAt(node);
      hvLive.textContent = node.parent ? hvNodeLabel(node)+(node.main ? '' : ', a variation')+(tc ? '. '+hvTacSay(tc) : '') : 'Starting position';
    }, 200);
  }
  // main-line ply 0..N (Infinity = the last move); kept for old tests
  function hvGoto(ply){
    const S = HV_STATE;
    if(!S) return;
    const N = S.main.length;
    const p = !(ply > 0) ? 0 : Math.min(N, Math.floor(ply === Infinity ? N : ply));
    hvGoNode(p===0 ? S.root : S.main[p-1]);
  }
  function hvLineEnd(node){ let n = node; while(n.children.length) n = n.children[0]; return n; }
  function hvStep(dir, rep){            // rep: a held key's repeat (a tactic's cue waits for its lift)
    const S = HV_STATE;
    if(!S) return;
    if(hvCalcOn() && hvCalcStep(dir, rep)) return;      // the Capture Calculator: its own sequence
    const n = S.cur;
    if(dir<0){ if(n.parent) hvGoNode(n.parent); }
    else if(n.children.length) hvGoNode(n.children[0], { sound:true, rep:!!rep });
    else if(hvAltStart(n) && !pxPlaying()) hvAltGo(hvAltOrig(hvAltStart(n)), rep);       // a side line's last move: on with the move it replaced
  }
