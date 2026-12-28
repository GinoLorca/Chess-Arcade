  /* ---- Win it again (Puzzles R2, spec 12): a Win it again item of the Puzzles tab played out on Play it out's board from its
     stored start (q for (a) and (c), the chosen turn for (b)), against Stockfish 16 at the slider's strength. A judge reads
     each of your turns (hve.multi, k=1, 60,000 nodes, a fresh hash) and keeps the read on that node of the move list:
     node._gzW (your Win%, or null: no read), node._gzS (its score, White's side), node._gzP (the check in flight, started at
     P.gen node._gzG). The start's read is the stored W_0. A take-back to an earlier node reuses its read. Nothing is kept on
     the game (no id), as in Play it out ---- */
  const GZ_JUDGE_MS = 15000;               // the longest wait for a turn's check before Stockfish moves anyway
  // it: the tab's item (13.4's p record); G: its game entry (default the newest); back: { y, fid } (the card). '' once the
  // board is open, else why not (as pxOpen)
  function gzWinOpen(it, G, back){
    G = G || (it && Array.isArray(it.games) ? it.games[0] : null);
    if(!it || it.kind!=='win' || !G || !it.fen) return 'This position can\u2019t be played out.';
    const me = G.me==='b' ? 'b' : 'w', q = Number(G.q) || 0, wb = G.wb || it.wb || 'a';
    const w0 = G.w0 ? hrDecScore(String(G.w0)) : null, W0 = gzWin(w0, me);
    const crush = wb==='c' || !!G.crush || (W0!=null && W0 >= GZ_CRUSH);
    // the start's move number from q (gzFacts can set fl 'their' on a (b) item and drop `since`)
    const a = q + 1, num = Math.ceil(a / 2);
    let title;
    if(wb!=='b') title = 'Before '+ghClampLabel(a, G.san || '', 0);          // "Before 23...Rd8"
    else if(G.tl) title = 'From move '+num+', winning';                        // a time loss: from the final run's first turn
    else title = 'From '+num+(a % 2 ? '.' : '...')+(w0 ? ' at '+ghbScoreText(w0, me) : '');      // a leak: "From 31... at +2.40"
    const tc = gzTcW(G.tc), sp = gaSpeedW(G.speed), meta = ['From your game vs '+(G.opp || 'Anonymous')];
    if(Number(G.at) > 0) meta.push(ghFormatDate(G.at));
    meta.push(G.site==='c' ? 'chess.com' : 'Lichess');
    if(sp) meta.push(sp+(tc && G.speed!=='correspondence' ? ' '+tc : ''));
    // t0: opened; tb: take-backs before the ending; moved: a move of yours made; done: this opening's record is closed (12.5);
    // wrote: that record written (not when the account changed meanwhile)
    const z = { w0, W0, crush, key:it.f, kind:wb, G, t0:Date.now(), tb:0, moved:false, done:false, wrote:false, onEnd:null };
    z.onEnd = (code)=> gzWinRecord(z, code);
    return pxOpen({ fen:it.fen, color:me==='b' ? 'black' : 'white', title, meta:meta.join(' \u00b7 '), back:back || { y:window.scrollY }, gz:z });
  }
  // the goal line (12.1): [what wins, which of your moves this is (of GZ_CAP.moves)]: "Goal: mate, or +7.00 for 3 turns",
  // " . move 4 of 40" (two spans: the counter is never cut)
  function gzWinGoal(P, S){
    const mine = gzMine(P, S);
    const on = Math.max(1, Math.min(GZ_CAP.moves, mine + (!P.end && pxEnd(S).state.turn===P.color ? 1 : 0)));
    return [P.gz.crush ? 'Goal: checkmate' : 'Goal: mate, or +7.00 for 3 turns', ' \u00b7 move '+on+' of '+GZ_CAP.moves];
  }
  // the goal line's words whole on its one line: smaller (to 10.5px at most) when they don't fit at the size the style
  // guessed; run when its words change and when the card's width does (a reflow read only then)
  function gzGoalFit(){
    const p = document.getElementById('hv-px-goal'), w = document.getElementById('hv-px-goal-w');
    if(!p || p.hidden || !w.textContent) return;
    p.style.removeProperty('--gz-fs');
    for(let i = 0; i < 3 && w.scrollWidth > w.clientWidth; i++){
      const fs = parseFloat(getComputedStyle(w).fontSize), n = p.clientWidth, need = w.scrollWidth + p.querySelector('.hv-px-goal-n').scrollWidth;
      const to = Math.max(10.5, Math.floor(fs * n / need * 10) / 10 - 0.1);
      if(!(to < fs)) break;
      p.style.setProperty('--gz-fs', to+'px');
    }
  }
  try{ new ResizeObserver(()=>{ if(PX && PX.gz) gzGoalFit(); }).observe(document.getElementById('hv-px-goal')); }catch(e){}
  // the end of the main line, when it's your turn with no read and no check of this P.gen in flight: its check (12.2). Run on
  // Stockfish's reply, after a take-back (Take back, Start again, a move made while looking back) and when the page shows
  // again. The promise settles once, on every ending (hve.multi); a stale one (an older P.gen, or a timed-out turn) is ignored.
  // A read that lands calls the result at once (gzLanded)
  function gzJudgeEnsure(){
    const P = PX, S = HV_STATE;
    if(!P || !P.gz || !S || S.game._practice!==P || P.phase!=='play' || P.end) return null;
    const n = pxEnd(S);
    if(n.state.turn!==P.color || n._gzW!=null) return null;
    if(n._gzP && n._gzG===P.gen) return n._gzP;
    const t = hvTerminal(n);
    if(t){ n._gzS = t.score; n._gzW = gzWin(t.score, P.color); return null; }        // scored off the board, never sent
    if(hve.state==='off') hveBoot();
    const gen = P.gen, tok = {};
    n._gzT = tok; n._gzG = gen;
    const done = (r)=>{
      if(n._gzT!==tok) return r;
      const L = r && Array.isArray(r.lines) ? r.lines[0] : null;
      n._gzS = L ? L.score : null; n._gzW = L ? gzWin(L.score, P.color) : null;
      n._gzP = null; n._gzT = null;
      if(typeof n._gzW==='number') gzLanded(P, n, gen);
      return r;
    };
    n._gzP = hve.multi(n.fen, { k:1, nodes:GZ_NODES.judge, fresh:true, live:()=> PX===P && P.gen===gen }).then(done, ()=> done(null));
    return n._gzP;
  }
  // a your-turn read landed (the user's rule, 2026-11-22): the result is called the moment Stockfish's check lands, not on
  // your next move. While that turn is still the end of the main line and the game goes on (P.gen unchanged: no Take back,
  // Start again, Analyze or leaving since; no ending yet), the endings' rules run at once, so a Won or Not won ending shows
  // on your move, Stockfish's reply the last move on the board; looking back at an earlier move, or the page hidden, it
  // lands all the same (pxOver). A read that lands after you moved (the wait in gzJudge) is gzJudge's to apply
  function gzLanded(P, n, gen){
    const S = HV_STATE;
    if(PX!==P || !P.gz || !S || S.game._practice!==P || P.gen!==gen || P.phase!=='play' || P.end || n!==pxEnd(S) || n.state.turn!==P.color) return null;
    const t = gzWinRules(P, S);
    if(t) gzBoardShut();
    return t;
  }
  // an ending that landed with no move of yours (gzLanded) leaves nothing on the board that offers one (it takes none now:
  // 12.4): the promotion picker closes and a picked piece's pick and move dots go (the board drawn again); with nothing
  // picked only the drag look comes off your pieces (the grab cursor, touch-action none), so Stockfish's reply's slide
  // isn't cut short
  function gzBoardShut(){
    if(hvPromoOpen || hvSelected!=null){ hvRemovePromo(); hvSelected = null; hvRenderBoard(); return; }
    hvBoardEl.querySelectorAll('.sq.draggable').forEach(sq=> sq.classList.remove('draggable'));
  }
  // your move n is on the board, Stockfish to move: the check of the turn you moved from is waited for (GZ_JUDGE_MS at most;
  // then that turn has no read, and pxThink's think stops the check), the endings' rules run over the reads, then Stockfish
  // moves. P.thinking holds the board meanwhile, so multi and think never overlap (_thinkSeq). A read that landed before you
  // moved has had its rules run already (gzLanded); they run again here for the 40-move cap and a read that lands meanwhile
  async function gzJudge(P, n){
    const m = n.parent, p = m && m._gzP && m._gzG===P.gen ? m._gzP : null;
    if(p){
      const gen = P.gen;
      P.thinking = true; P.gzWait = { gen };
      pxRender(); hvRenderControls();
      let tm = 0;
      const late = await Promise.race([p.then(()=> false), new Promise(res=>{ tm = setTimeout(()=> res(true), GZ_JUDGE_MS); })]);
      clearTimeout(tm);
      if(PX!==P || P.gen!==gen) return;                 // taken back, started again, analyzed or left meanwhile
      P.thinking = false;
      if(late && m._gzT){ m._gzT = null; m._gzP = null; m._gzW = null; m._gzS = null; }      // that turn has no read
    }
    if(gzWinRules(P, HV_STATE)) return;
    pxThink();
  }
  // your moves on the main line
  function gzMine(P, S){ let k = 0; S.main.forEach(n=>{ if(n.parent && n.parent.state.turn===P.color) k++; }); return k; }
  // the endings over the your-turn reads of the main line (12.3), in order. Only your own turns count (the user's rule,
  // 2026-11-22): the runs are over the reads at your turns AFTER the start; the start's read (the stored W_0) never counts
  // toward a run (it only gives the "before" score of the slip words and the cap's score when nothing was read). A turn
  // with no read (null: a timeout, a stopped check) neither counts nor breaks a run. Won: +7.00 or better (a mate for you
  // counts) at 3 of your turns in a row; from a crushing start (P.gz.crush: W_0 +7.00 or better, and every (c)) a mate for
  // you at 2 of your turns in a row instead. Not won: under +2.00 at 2 of your turns in a row, or your 40th move
  // (GZ_CAP.moves) with neither. Checkmate and the draws by rule are pxOver's (hvTerminal). The game ends there (pxOver)
  // and the answer is truthy; null: play goes on
  function gzWinRules(P, S){
    const me = P.color, crush = !!P.gz.crush, T = S.main.filter(n=> n.state.turn===me);
    let hi = 0, mt = 0, lo = 0, first = null, last = S.root.state.turn===me && typeof S.root._gzW==='number' ? S.root : null, t = null;
    for(const n of T){
      const w = n._gzW;
      if(typeof w!=='number') continue;
      hi = w >= GZ_CRUSH ? hi + 1 : 0;
      mt = gzMateFor(n._gzS, me) > 0 ? mt + 1 : 0;
      if(w < GZ_WIN){ if(!lo) first = { n, prev:last }; lo++; } else lo = 0;
      last = n;
      if(crush ? mt >= 2 : hi >= 3){ t = { kind:'gzwin', words:crush ? 'Won: Stockfish sees a forced mate for you.' : 'Won: +7.00 or better for 3 turns in a row.' }; break; }
      if(lo >= 2){ const wp = gzSlipParts(first, me); t = { kind:'gzlost', words:wp.join(''), wp, slip:first.n.parent }; break; }
    }
    if(!t && gzMine(P, S) >= GZ_CAP.moves){
      const sc = ghbScoreText(last ? last._gzS : P.gz.w0, me);
      t = { kind:'gzlost', words:'Not won: still '+(sc || 'winning')+' after '+GZ_CAP.moves+' moves.' };
    }
    if(t) pxOver(t);
    return t;
  }
  // "Not won: the win slipped after 34. Kg2 (+3.10 -> +0.80)": your move before the first low read, your score at the turn
  // read before it and at that read (f: { n, prev } from gzWinRules)
  function gzSlipWords(f, me){ return gzSlipParts(f, me).join(''); }
  // the same words in three parts: before the move, the move named (a button on the board: gzSlipBack), after it
  function gzSlipParts(f, me){
    const a = f.prev ? ghbScoreText(f.prev._gzS, me) : '', b = ghbScoreText(f.n._gzS, me);
    return ['Not won: the win slipped after ', hvNodeLabel(f.n.parent), ' ('+(a ? a+' \u2192 ' : '')+b+').'];
  }
  // Win it again's Not won that names your slip move: the turn of yours just before that move, where its button goes back to.
  // The move named is always your own (the first low read is a turn of yours, and the move named is the one before
  // Stockfish's reply that led to it); were it Stockfish's, the turn before your move that led to it. Only while that ending
  // shows (not in Analyze, where Take back is hidden too) and the move is still on the main line.
  function gzSlipBack(P, S){
    const e = P && P.end, m = e && e.slip;
    if(!m || !P.gz || P.phase!=='over' || e.kind!=='gzlost' || !Array.isArray(e.wp) || !S || S.game._practice!==P || S.main[m.ply - 1]!==m) return null;
    let b = m.parent;
    while(b && b.parent && b.state.turn!==P.color) b = b.parent;
    return b && b.state.turn===P.color ? b : null;
  }
  // its button pressed: Take back to that turn, as many take-backs in one step (the record closed at the ending: practice, 12.5)
  function gzSlipGo(){
    const P = PX, S = HV_STATE, b = P && pxPlaying() ? gzSlipBack(P, S) : null;
    if(!b) return;
    const kb = document.getElementById('hv-px-status').contains(document.activeElement);
    pxBackTo(b);
    if(kb){      // the button went: the keyboard on Take back (Start again at the start)
      const u = document.getElementById('hv-px-undo'), f = u.disabled || u.hidden ? document.getElementById('hv-px-again') : u, t0 = Date.now();
      // the key that pressed it, held down (its repeats) or pressed again at once, isn't a Take back as well (past the slip)
      const eat = (e)=>{ if(e.key!=='Enter' && !hvSpaceKey(e)) return; if(e.repeat || Date.now() - t0 < 400){ e.preventDefault(); return; } off(); };
      const off = ()=>{ f.removeEventListener('keydown', eat); f.removeEventListener('blur', off); };
      f.addEventListener('keydown', eat); f.addEventListener('blur', off);
      try{ f.focus({ preventScroll:true }); }catch(e){}
    }
  }
  // a Win it again game ends (pxOver): the words (12.3) and WON / NOT WON (P.end.won) for the judge's endings and for a
  // checkmate or a draw by rule; the engine stops (a check still running: a mate or a draw on your move, a timed-out turn);
  // the record, once an opening (12.5): w, h with a take-back before it, n
  function gzWinEnd(P, t){
    const e = P.end;
    if(t.words){ e.words = t.words; e.won = t.kind==='gzwin'; if(t.slip){ e.slip = t.slip; e.wp = t.wp; } }
    else if(t.kind==='mate'){
      const k = gzMine(P, HV_STATE);
      e.won = e.win===P.color;
      e.words = e.won ? 'Won: checkmate in '+k+' move'+(k===1 ? '' : 's')+'.' : 'Not won: Stockfish won.';
    }
    else {
      e.won = false;
      e.words = 'Not won: '+({ threefold:'a draw by repetition', stalemate:'a draw by stalemate', fifty:'a draw by the fifty-move rule', insufficient:'a draw, neither side can mate' }[t.kind] || 'a draw')+'.';
    }
    e.rec = !P.gz.done;                      // the ending that closes this opening's record (a later one is practice: 12.5)
    pxCancel();
    if(P.gz.onEnd) P.gz.onEnd(e.won ? (P.gz.tb ? 'h' : 'w') : 'n');
  }
  // the try's record (12.5, 13.1), once an opening (PX.gz.onEnd): w won, h won with a take-back, n not won, q stopped (Analyze
  // before an ending, or leaving after a move of yours); '' (left before a move) records nothing. [at, r, ms, dv, [elo, your
  // moves, take-backs]], the newest 20 kept, on this device only (13.5); no ladder (13.2: the card shows the last result).
  // After it, this opening's games are practice
  function gzWinRecord(z, code){
    if(z.done || !/^[whnq]$/.test(code || '')) return null;
    z.done = true;
    if(!gzWinMine(z)) return null;      // another account's item (the account changed meanwhile)
    const A = gzWinRow(z, code, 0);
    GZ.A.set(z.key, A);
    GZ_AV++;
    z.wrote = true;
    gzPut({ a:[A] });                     // over the try kept so far (gzWinKeep), if any
    return A;
  }
  function gzWinMine(z){ const u = z.G && z.G.u; return !u || u===String(ghMe() || '').toLowerCase(); }
  // the item's record with this opening's entry added (a copy: the closed records in GZ.A, then this one; the newest 20)
  function gzWinRow(z, code, at){
    const S = HV_STATE, P = S && S.game._practice, now = Date.now(), old = GZ.A.get(z.key);
    const A = old ? Object.assign({}, old, { t:Array.isArray(old.t) ? old.t.slice() : [] }) : { f:z.key, lv:0, due:0, t:[] };
    A.t.push([at || now, code, Math.max(0, now - z.t0), GZ.M.dv && typeof GZ.M.dv.v==='string' ? GZ.M.dv.v : '', [pxElo(), P && P.gz===z ? gzMine(P, S) : 0, z.tb]]);
    if(A.t.length > 20) A.t = A.t.slice(-20);
    return A;
  }
  // a try still going after a move of yours, kept in the store only as q (12.5: leaving after a move), so a page reloaded or
  // closed, or a tab iPadOS throws out in the background (no pagehide), reads Stopped on the next visit; this visit's cards
  // never see it (GZ.A untouched), and the closing (gzWinRecord) writes over it. After each move of yours (a write in pagehide
  // is dropped by a reload), and when the page hides (time and take-backs, for a tab thrown out later); at: the first move's time
  function gzWinKeep(z){
    if(!z || z.done || !z.moved || !gzWinMine(z)) return;
    if(!z.at) z.at = Date.now();
    gzPut({ a:[gzWinRow(z, 'q', z.at)] });
  }
  // Open the game (12.6), once it's over: the real review just before your move at q (the game as R1's gzOpenGame finds it);
  // its back link goes to the Puzzles tab at the card (GZ.back)
  function gzWinGame(){
    const P = PX;
    if(!P || !P.gz || !P.end) return;
    const G = P.gz.G, id = String(G.id), b = P.back || {};
    const g = GH_STATE.games.find(x=> String(x.id)===id) || (ghCcUp() && ccIsId(id) ? ccGameById(id) : null) || { id, _summary:true, _me:G.me==='b' ? 'black' : 'white' };
    GZ.back = { y:b.y, fid:b.fid }; GZ.y = null;
    ghOpenGame(g, { at:{ ply:Number(G.q) || 0 } });
  }
  document.getElementById('hv-px-game').addEventListener('click', gzWinGame);
  document.getElementById('hv-px-home').addEventListener('click', ()=> pxBack());
  // the page shows again (iPadOS may have suspended it mid-check): the turn's check again when it has none
  document.addEventListener('visibilitychange', ()=>{ if(!PX || !PX.gz) return; if(document.hidden) gzWinKeep(PX.gz); else gzJudgeEnsure(); });
  window.addEventListener('pageshow', ()=>{ if(PX && PX.gz) gzJudgeEnsure(); });

  // ---- where Play it out starts ----
  const PX_NO_REPLAY = 'The moves to this position don\u2019t replay here, so it can\u2019t be played out.';
  // why it couldn't start, beside the button pressed (the next redraw of that list takes it away)
