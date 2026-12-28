  /* ---- Play it out (step 3, 2026-10-31) ----
     A position you struggled with, played out against Stockfish 16 on this device at the strength you set (the
     user: "not a memorization... just practical chess from that position"). Nothing reaches Lichess and nothing
     is kept (the user's choices: no clock, games not kept). It runs on the review board (hv*) as a game from a set
     position: until it's over and you press Analyze, the engine's lines, arrows and eval stay hidden and its keys do
     nothing; then the engine turns on there. You play the color you had; Take back and Start again any time. The
     engine is the review's one worker (hve.think): its strength is UCI_Elo, Stockfish's own scale (1320-3190,
     anchored to engine rating lists, so not a Lichess rating). Started from the review (any move), prep gaps and
     the brief's facts, the line card, a group's page and Positions. */
  var PX = null;               // the position being played out: { fen, color:'w'|'b', title, meta, back, phase:'play'|'over'|'analysis', end, thinking, gen, game }
  const PX_ELO_KEY = 'wavyChessPrepPlayOutElo';
  const PX_ELOS = [1320].concat(Array.from({ length:37 }, (_, i)=> 1350 + 50*i), [3190]);     // 1320, 1350, 1400 ... 3150, 3190
  const PX_MS = 1000, PX_MIN_MS = 450;     // the engine's time a move; a reply never lands quicker than this
  function pxPlaying(){ return !!(PX && HV_STATE && HV_STATE.game._practice===PX && PX.phase!=='analysis'); }
  // the board takes no move while the engine thinks or it isn't your turn on the move shown, nor after Win it again's judge
  // ended the game (until Take back or Start again: spec 12.4)
  function pxWaits(){ return pxPlaying() && (PX.thinking || HV_STATE.cur.state.turn!==PX.color || pxGzOver(PX)); }
  function pxGzOver(P){ return !!(P.end && (P.end.kind==='gzwin' || P.end.kind==='gzlost')); }
  function pxTabOk(t){ return t==='moves' || ((t==='explorer' || t==='similar') && !pxPlaying()); }
  function pxElo(){ return PX_ELOS[Number(document.getElementById('hv-px-elo').value)] || 1500; }
  function pxEloShow(){
    const r = document.getElementById('hv-px-elo'), v = String(pxElo());
    document.getElementById('hv-px-elo-v').textContent = v;
    r.setAttribute('aria-valuetext', v);
  }
  (function(){
    const r = document.getElementById('hv-px-elo');
    let v = 1500;
    try{ const n = Number(localStorage.getItem(PX_ELO_KEY)); if(PX_ELOS.indexOf(n) >= 0) v = n; }catch(e){}
    r.value = String(PX_ELOS.indexOf(v));
    pxEloShow();
    // the next move the engine plays is at the new strength
    r.addEventListener('input', ()=>{
      pxEloShow();
      try{ localStorage.setItem(PX_ELO_KEY, String(pxElo())); }catch(e){}
      const S = HV_STATE, P = S && S.game._practice;
      if(P){ const sf = S.game.players[P.color==='w' ? 'black' : 'white']; sf.rating = pxElo(); hvRenderStrips(); }
    });
  })();
  // the set position's move number, halfmove clock and FEN on the root (hvMkNode starts every set position at move 1)
  function pxRoot(root, fen){
    const f = String(fen).trim().split(/\s+/);
    root.off = rpPlyOffset(fen);
    root.half = Math.max(0, parseInt(f[4], 10) || 0);
    const g = pzStateToFEN(root.state, root.off).split(' ');
    g[4] = String(root.half);
    root.fen = g.join(' '); root.fen4 = g.slice(0, 4).join(' ');
  }
  // the FEN after the first n of SAN moves toks, from the start or from fen; null when a move doesn't replay
  function pxAfter(toks, n, fen){
    if(!Array.isArray(toks) || n > toks.length) return null;
    let st = fen ? hvStateFromFen(fen) : pzStartPosition(), half = fen ? Math.max(0, parseInt(String(fen).split(/\s+/)[4], 10) || 0) : 0;
    for(let i = 0; i < n; i++){
      const mv = rpSanToMove(st, toks[i]);
      if(!mv) return null;
      half = (mv.piece==='p' || mv.captured || mv.isEP) ? 0 : half + 1;
      st = pzApplyMoveRaw(st, mv);
    }
    const f = pzStateToFEN(st, (fen ? rpPlyOffset(fen) : 0) + n).split(' ');
    f[4] = String(half);
    return f.join(' ');
  }
  // why a position can't be played out ('' when it can)
  function pxCheck(fen){
    if(!nbValidFen(fen)) return 'A position needs one king of each color.';
    const st = hvStateFromFen(fen);
    for(let c = 0; c < 8; c++){ const a = st.board[c], b = st.board[56 + c]; if((a && a.type==='p') || (b && b.type==='p')) return 'A pawn can\u2019t stand on the first or last rank.'; }
    // each side: 15 pieces besides the king, 8 pawns, and pawns plus promoted extras 8 at most (as Lichess counts standard material)
    for(const c of ['w', 'b']){
      const k = { p:0, n:0, b:0, r:0, q:0 };
      let all = 0;
      st.board.forEach(x=>{ if(x && x.color===c && x.type!=='k'){ k[x.type]++; all++; } });
      const extra = Math.max(0, k.q - 1) + Math.max(0, k.r - 2) + Math.max(0, k.b - 2) + Math.max(0, k.n - 2);
      if(all > 15 || k.p > 8 || k.p + extra > 8) return 'That\u2019s more pieces than a game can have.';
    }
    if(pzIsInCheck(st, st.turn==='w' ? 'b' : 'w')) return 'The side that just moved can\u2019t be left in check.';
    if(!pzAllLegalMoves(st).length) return pzIsInCheck(st, st.turn) ? 'That position is already checkmate.' : 'That position is already stalemate.';
    if(hvInsufficient(st.board)) return 'Neither side has enough pieces left to win.';
    return '';
  }
  // o = { fen, color:'white'|'black' (yours), title, meta, back }: back is { game, user, at, flip } (a board to reopen)
  // or { y, fid | sel } (Game History, scrolled and focused as it was). '' once the board is open, else why not.
  // o.gz (Win it again, gzWinOpen; spec 12): the judge's start read and the goal line ride on PX.gz; without it, as before.
  function pxOpen(o){
    const why = pxCheck(o.fen);
    if(why) return why;
    const color = o.color==='black' ? 'b' : 'w';
    const P = { fen:o.fen, color, title:o.title || 'A position', meta:o.meta || '', back:o.back || {}, phase:'play', end:null, thinking:false, gen:0 };
    if(o.gz) P.gz = o.gz;
    const me = { user:{ name:'You' } }, sf = { user:{ name:'Stockfish 16' }, rating:pxElo() };
    // no id: nothing (notes, side lines, reviews) is ever kept for it
    P.game = { id:'', variant:'standard', moves:'', initialFen:o.fen, players: color==='w' ? { white:me, black:sf } : { white:sf, black:me },
      _me: color==='w' ? 'white' : 'black', _practice:P };
    const had = document.activeElement;
    pxDrop();
    PX = P;
    hvOpen(P.game, null, { flip: color==='b' });
    if(!HV_STATE || HV_STATE.game!==P.game){ PX = null; return 'The board couldn\u2019t open.'; }
    if(P.gz){ const r = HV_STATE.root; r._gzS = P.gz.w0 || null; r._gzW = P.gz.W0!=null ? P.gz.W0 : null; }      // the start's read: the stored W_0 (no search)
    hveBoot();                   // loading while you look at the position (the first time downloads the 40 MB network)
    if(HV_STATE.root.state.turn!==color) pxThink(); else pxRender();
    // the button pressed is gone (another screen, or hidden while you play): the focus goes to the card
    if(!had || had===document.body || !had.isConnected || !had.offsetParent || had.id==='hv-px-here' || (had.closest && had.closest('.hv-pop')))
      try{ document.getElementById('hv-px-again').focus({ preventScroll:true }); }catch(e){}
    return '';
  }
  function pxDrop(){
    const P = PX;
    if(!P) return;
    if(P.gz && P.gz.onEnd && !P.end) P.gz.onEnd(P.gz.moved ? 'q' : '');      // Win it again left before an ending: q after a move of yours, else nothing (12.5)
    P.gen++; P.thinking = false;
    PX = null;
    if(hve.kind==='px' || hve.kind==='mk') hve.stop();            // a move, or (Win it again) a check in flight
    if(P.engWas===false) hvPrefs.engine = false;                 // Analyze turned it on for that board only
    if(P.tabWas && hvTab==='moves') hvTab = P.tabWas;
    const v = views['play-history'];
    if(v){ v.classList.remove('is-px', 'is-px-play'); }
  }
  function pxBackText(P){ const g = P.back && P.back.game; return P.gz ? 'Puzzles from your games' : g ? (g._puzzle ? 'Back to the puzzle' : 'Back to the game') : 'Game History'; }
  // back where Play it out was pressed: the game or puzzle on the board at that move, or Game History as it was
  function pxBack(){
    const P = HV_STATE && HV_STATE.game._practice, b = (P && P.back) || {};
    if(P && P.gz){ GZ.back = { y:b.y, fid:b.fid }; GZ.y = null; showView('history'); return; }      // Win it again: the Puzzles tab at its card (gzBack)
    if(b.game){
      hvOpen(b.game, b.user, { at:b.at, flip:b.flip });
      if(b.sel && hctShowBtn(b.sel)) return;
      const h = document.getElementById('hv-px-here');
      try{ (h.hidden ? document.getElementById('hv-flip') : h).focus({ preventScroll:true }); }catch(e){}
      return;
    }
    showView('history');
    const put = ()=>{
      if(currentView!=='history') return;
      if(b.y!=null) window.scrollTo({ top:b.y });
      const el = b.fid ? Array.from(document.querySelectorAll('#view-history [data-fid]')).find(e=> e.dataset.fid===b.fid) : (b.sel ? document.querySelector(b.sel) : null);
      if(el && !el.hidden) try{ el.focus({ preventScroll:true }); }catch(e){}
    };
    put();
    requestAnimationFrame(put);
  }
  function pxModeClass(){
    const v = views['play-history'], P = HV_STATE ? HV_STATE.game._practice : null;
    const ex = !!P && hvTabbed() && hvViewActive() && document.getElementById('hv-pane-explorer').getClientRects().length > 0;
    v.classList.toggle('is-px', !!P);
    v.classList.toggle('is-px-play', !!P && P.phase!=='analysis');
    hvSyncTabs();       // the two tabbed cards: no Engine or Explorer tab while you play (card 2 goes)
    if(P && !ex && hvPaneShown('explorer')) hvFire(hvPaneLs, 'explorer');      // Analyze brings card 2 back on the Explorer
  }
  // back to playing (a move, Take back, Start again): the engine and the explorer out of sight again
  function pxToPlay(P){
    P.phase = 'play'; P.end = null;
    if(hve.state==='failed') hveBoot();          // the retry the failure text promises
    pxModeClass();
    if(hvTab==='explorer' || hvTab==='similar') hvSetTab('moves');
  }
  function pxEnd(S){ return S.main.length ? S.main[S.main.length - 1] : S.root; }
  // everything after node goes: the game ends there
  function pxCut(node){
    const S = HV_STATE;
    const drop = (n)=>{ n.children.forEach(drop); S.nodes.delete(n.id); };
    node.children.forEach(drop);
    node.children = [];
    S.main.length = node.ply;          // main[i] is ply i+1
  }
  // a move (object or uci) after `from`, as the game's next move; what followed `from` goes (playing on from an
  // earlier move of yours takes the rest back)
  function pxAppend(from, mv){
    const S = HV_STATE;
    let move = null;
    if(typeof mv==='string'){ try{ move = pzApplyUCI(from.state, mv).move; }catch(e){ return null; } }
    else move = pzAllLegalMoves(from.state).find(m=> m.from===mv.from && m.to===mv.to && (m.promotion || null)===(mv.promotion || null)) || null;
    if(!move) return null;
    pxCut(from);
    const next = pzApplyMoveRaw(from.state, move);
    const node = hvMkNode(from, move, next, pzMoveToSAN(from.state, move, next), 'm'+(++hvSeq), true);
    from.children.push(node); S.nodes.set(node.id, node); S.main.push(node);
    return node;
  }
  function pxUserMove(move){
    const S = HV_STATE, P = PX, from = S.cur;
    if(P.thinking || pxGzOver(P) || from.state.turn!==P.color) return;      // nor after Win it again's judge ended it (12.4: the promotion picker's own button too)
    const back = from!==pxEnd(S);                // a move made while looking back: an implicit take-back (what followed goes)
    const n = pxAppend(from, move);
    if(!n) return;
    if(P.gz){ P.gz.moved = true; if(back && !P.gz.done) P.gz.tb++; }      // Win it again: counted before its ending (12.4)
    pxToPlay(P);
    hvGoNode(n, { sound:true });
    hvRenderHead();
    pxAfterMove(n);
    if(P.gz) gzWinKeep(P.gz);                    // Win it again: the try kept so far (a reload or a thrown-out tab reads q)
    if(back && P.gz) gzJudgeEnsure();
  }
  function pxAfterMove(n){
    const t = hvTerminal(n);
    if(t) return pxOver(t);
    if(n.state.turn===PX.color) pxRender();
    else if(PX.gz) gzJudge(PX, n);           // Win it again: the check of the turn you moved from first (spec 12.2), then pxThink
    else pxThink();
  }
  async function pxThink(){
    const P = PX, S = HV_STATE;
    if(!P || !S || S.game._practice!==P || P.phase==='analysis') return;
    const node = pxEnd(S);
    if(node.state.turn===P.color || hvTerminal(node)) return;
    const gen = ++P.gen;
    P.thinking = true;
    hveBoot();                   // the first time downloads the 40 MB network (the status says so)
    pxRender(); hvRenderControls();
    const t0 = Date.now();
    const ok = await hve.think(node.fen, { elo:pxElo(), ms:PX_MS, fresh:!!P.gz }, (fen, uci)=>{
      if(PX!==P || P.gen!==gen) return;
      setTimeout(()=> pxReply(P, gen, node, uci), Math.max(0, PX_MIN_MS - (Date.now() - t0)));
    });
    if(!ok && PX===P && P.gen===gen){
      P.thinking = false;
      // still the move to make and the engine's there (a stop that never landed): asked again, a few times at most
      if(hve.state==='ready' && (P.retries = (P.retries || 0) + 1) <= 3) setTimeout(()=>{ if(PX===P && P.gen===gen) pxThink(); }, 300);
      pxRender();
    }
  }
  function pxReply(P, gen, node, uci){
    const S = HV_STATE;
    if(PX!==P || P.gen!==gen || !S || S.game._practice!==P) return;
    P.thinking = false; P.retries = 0;
    const n = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci || '') && node===pxEnd(S) ? pxAppend(node, uci) : null;
    if(!n){ pxRender(); return; }
    if(S.cur===node) hvGoNode(n, { sound:true });
    else { hvRenderMoveList(); hvRenderControls(); }     // you're looking back at an earlier move: the reply waits at the end
    pxAfterMove(n);
    if(P.gz) gzJudgeEnsure();                            // Win it again: your turn's check, while you think
  }
  function pxOver(t){
    const P = PX;
    P.phase = 'over'; P.thinking = false;
    P.end = { kind:t.kind, win: t.kind==='mate' ? (t.score.value > 0 ? 'w' : 'b') : null };
    if(P.gz) gzWinEnd(P, t);                 // Win it again (12.3, 12.5): WON / NOT WON and its words, the engine stopped, the record
    pxModeClass(); hvRenderHead(); hvRenderMoveList(); hvRenderControls(); pxRender();
  }
  // the engine's move stops coming (Take back, Start again, Analyze)
  function pxCancel(){
    const P = PX;
    if(P){ P.gen++; P.thinking = false; }
    if(hve.searching) hve.stop();
  }
  // your last move and the engine's reply go (or just your move, while it thinks)
  function pxUndoTo(){
    const S = HV_STATE, P = PX;
    if(!S || !P) return null;
    let n = pxEnd(S).parent;
    while(n && n.parent && n.state.turn!==P.color) n = n.parent;
    return n && n.state.turn===P.color ? n : null;
  }
  function pxUndo(){
    const n = pxPlaying() ? pxUndoTo() : null;
    if(n) pxBackTo(n);
  }
  // back to n, a turn of yours on the main line: what followed goes, the engine's move stops coming, play goes on from n
  // (Take back; Win it again's slip move, several take-backs in one step: gzSlipGo)
  function pxBackTo(n){
    const P = PX;
    if(P.gz && !P.gz.done) P.gz.tb++;
    pxCancel(); pxCut(n);
    pxToPlay(P);
    hvGoNode(n); hvRenderHead(); pxRender();
    if(P.gz) gzJudgeEnsure();
  }
  function pxAgain(){
    const P = PX, S = HV_STATE;
    if(!P || !S || S.game._practice!==P) return;
    if(P.gz && !P.gz.done && S.main.length) P.gz.tb++;
    pxCancel(); pxCut(S.root);
    pxToPlay(P);
    hvGoNode(S.root); hvRenderHead();
    if(S.root.state.turn!==P.color) pxThink(); else pxRender();
    if(P.gz) gzJudgeEnsure();
  }
  // the engine on, at full strength, over the game as it stands (stopped mid-game: as far as it went)
  function pxAnalyze(){
    const P = PX;
    if(!P || P.phase==='analysis') return;
    if(P.phase==='play'){ P.end = { kind:'stopped', win:null }; if(P.gz && P.gz.onEnd) P.gz.onEnd('q'); }      // (Win it again: it showed the engine)
    pxCancel();
    P.phase = 'analysis';
    if(!hvPrefs.engine){ P.engWas = false; hvPrefs.engine = true; }     // for this board only: never saved (hvSavePrefs), put back by pxDrop
    if(hve.state==='failed') hve.state = 'off';      // as the engine switch's own retry
    pxModeClass(); hvRenderHead(); hvRenderMoveList(); hvRenderControls();
    hvLiveAnalyze(); hvRenderEngineNow();
  }
  function pxEndText(P, S){
    const e = P.end;
    if(e.kind==='stopped'){ const n = pxEnd(S); return n.parent ? 'Stopped after '+hvNodeLabel(n)+'.' : 'Stopped before a move.'; }
    if(P.gz && e.words) return e.words;
    if(e.kind==='mate') return e.win===P.color ? 'Checkmate. You won.' : 'Checkmate. Stockfish won.';
    return { stalemate:'Stalemate: a draw.', threefold:'A draw by repetition.', insufficient:'A draw: neither side can mate.', fifty:'A draw by the fifty-move rule.' }[e.kind] || 'Game over.';
  }
  // Win it again once this opening's record is written: what's played from here on is practice (12.5)
  function gzPrac(P){ return !!(P && P.gz && P.gz.done && P.gz.wrote); }
  // the move list's last row: Play it out, then who won and how
  function pxResultBits(P){
    const e = P.end, b = [P.gz ? 'Win it again' : 'Play it out'];
    if(!e) return b.concat(gzPrac(P) ? 'Practice' : 'In progress');
    if(e.kind==='stopped') return b.concat('Stopped');
    if(P.gz && e.words) return b.concat(e.words.replace(/\.$/, ''));
    if(e.kind==='mate') return b.concat(e.win==='w' ? 'White wins' : 'Black wins', 'Checkmate');
    return b.concat('Draw', { stalemate:'Stalemate', threefold:'Repetition', insufficient:'Insufficient material', fifty:'Fifty-move rule' }[e.kind] || '');
  }
  function pxRenderHead(S){
    const P = S.game._practice;
    document.getElementById('hv-title').textContent = P.title;
    const res = document.getElementById('hv-result');
    res.textContent = '';
    const e = P.end;
    if(e && e.kind!=='stopped' && P.gz) res.appendChild(hvEl('span', 'history-result-pill history-result-'+(e.won ? 'win' : 'loss'), e.won ? 'WON' : 'NOT WON'));
    else if(e && e.kind!=='stopped'){
      const r = e.kind!=='mate' ? 'draw' : e.win===P.color ? 'win' : 'loss';
      res.appendChild(hvEl('span', 'history-result-pill history-result-'+r, r==='draw' ? 'DRAW' : (r==='win' ? 'WON' : 'LOST')));
    }
    document.getElementById('hv-meta').textContent = P.meta;
    const op = document.getElementById('hv-opening');
    op.textContent = ''; op.hidden = true; op.removeAttribute('title');
    document.getElementById('hv-prep').hidden = true;
    document.getElementById('hv-pgn').value = pxPgn(S);
  }
  // the game as PGN from its set position (Copy PGN)
  function pxPgn(S){
    const P = S.game._practice, sf = 'Stockfish 16 ('+pxElo()+')', e = P.end;
    // (Win it again's judge ending is no game result: *)
    const res = !e || e.kind==='stopped' || pxGzOver(P) ? '*' : e.win==='w' ? '1-0' : e.win==='b' ? '0-1' : '1/2-1/2';
    const tags = [['Event', P.gz ? 'Win it again' : 'Play it out'], ['Site', 'Chess Arcade'], ['White', P.color==='w' ? 'You' : sf], ['Black', P.color==='b' ? 'You' : sf],
      ['Result', res], ['SetUp', '1'], ['FEN', P.fen]];
    let mt = '';
    S.main.forEach((n, i)=>{
      const a = n.ply + (n.off || 0), num = Math.ceil(a/2);
      mt += a % 2===1 ? (mt ? ' ' : '')+num+'. '+n.san : (i===0 ? num+'... ' : ' ')+n.san;
    });
    return tags.map(t=> '['+t[0]+' "'+t[1]+'"]').join('\n')+'\n\n'+(mt ? mt+' ' : '')+res;
  }
  // the card: how it stands, the strength, Take back / Start again / Stop and analyze
  function pxRender(){
    const S = HV_STATE, P = S ? S.game._practice : null, card = document.getElementById('hv-px');
    if(card.hidden!==!P) card.hidden = !P;          // (called with every engine redraw: a review's touches nothing)
    if(!P) return;
    const st = document.getElementById('hv-px-status');
    let t = '', wait = false;
    if(P.end) t = pxEndText(P, S);
    else if(hve.state==='failed') t = hve.failWhy==='slow' ? 'Stockfish didn\u2019t finish downloading. Check your connection, then press Start again.'
      : 'Stockfish isn\u2019t available here, so this position can\u2019t be played out.';
    else if(P.thinking){ wait = true; t = hve.state!=='ready' ? hvLoadingText() : P.gzWait && P.gzWait.gen===P.gen ? 'Stockfish is checking the position\u2026' : 'Stockfish is thinking\u2026'; }
    else t = pxEnd(S).state.turn===P.color ? 'Your move.' : 'Stockfish to move.';
    const sb = P.end ? gzSlipBack(P, S) : null;          // Win it again's Not won names your slip move: that move a button (back to just before it)
    if(sb){
      if(st._gzSlip!==P.end){
        st._gzSlip = P.end; st.textContent = '';
        const w = P.end.wp, b = hvEl('button', 'btn-link hv-px-slip', w[1]);
        b.type = 'button';
        b.title = 'Go back to before '+w[1]+' and try again from there';      // its description (a name would be read inside the live sentence)
        b.addEventListener('click', gzSlipGo);
        st.append(w[0], b, w[2]);
      }
    }
    else if(st._gzSlip || st.textContent!==t){ st._gzSlip = null; st.textContent = t; }
    st.classList.toggle('is-wait', wait);
    // Win it again after the record closed (Take back or Start again after an ending, the slip move's button, a later ending)
    const pr = document.getElementById('hv-px-prac'), prac = gzPrac(P) && P.phase!=='analysis' && !(P.end && P.end.rec);
    if(pr.hidden!==!prac) pr.hidden = !prac;
    const goal = document.getElementById('hv-px-goal'), gl = P.gz ? gzWinGoal(P, S) : ['', ''];
    if(goal.hidden!==!P.gz) goal.hidden = !P.gz;
    let gch = false;
    [document.getElementById('hv-px-goal-w'), document.getElementById('hv-px-goal-n')].forEach((e, i)=>{ if(e.textContent!==gl[i]){ e.textContent = gl[i]; gch = true; } });
    if(gch && P.gz) gzGoalFit();
    const undo = document.getElementById('hv-px-undo'), stop = document.getElementById('hv-px-stop'), fa = document.activeElement;
    const af = document.getElementById('hv-px-after'), aft = !!(P.gz && P.end);
    if(af.hidden!==!aft) af.hidden = !aft;
    if(!aft && fa && af.contains(fa)) try{ document.getElementById('hv-px-again').focus({ preventScroll:true }); }catch(e){}
    undo.hidden = P.phase==='analysis';
    undo.disabled = !pxUndoTo();
    stop.hidden = P.phase==='analysis';
    stop.textContent = P.phase==='play' ? 'Stop and analyze' : 'Analyze';
    // the button pressed went away (Analyze) or can't be pressed again (Take back to the start): the focus moves to Start again
    if((fa===undo && (undo.hidden || undo.disabled)) || (fa===stop && stop.hidden)) try{ document.getElementById('hv-px-again').focus({ preventScroll:true }); }catch(e){}
    const pk = S.main.length+'|'+(P.end ? P.end.kind : '')+'|'+pxElo();
    if(P.pgnKey!==pk){ P.pgnKey = pk; document.getElementById('hv-pgn').value = pxPgn(S); }
  }
  document.getElementById('hv-px-undo').addEventListener('click', pxUndo);
  document.getElementById('hv-px-again').addEventListener('click', pxAgain);
  document.getElementById('hv-px-stop').addEventListener('click', pxAnalyze);
  document.getElementById('hv-px-here').addEventListener('click', ()=>{ if(HV_STATE) pxFromBoard(HV_STATE.cur); });
  document.getElementById('hv-share').addEventListener('click', (e)=>{ e.stopPropagation(); hvShareMenu(e.currentTarget); });
  // the board's back link goes back the same way while a position is played out (as the puzzle one does)
  (function(){
    const back = document.querySelector('#view-play-history .back-link');
    document.addEventListener('click', (e)=>{
      if(!back.contains(e.target) || !HV_STATE || !HV_STATE.game._practice) return;
      e.preventDefault();
      e.stopPropagation();
      pxBack();
    }, true);
  })();

