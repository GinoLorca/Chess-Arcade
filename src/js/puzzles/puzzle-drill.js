  // Icon + name + description cards replace what used to be a plain
  // <select> -- "Healthy mix" (Lichess's own recommended default) gets a
  // distinct look and sits first, matching PUZZLE_THEMES' own array order
  // rather than a separately-maintained featured list.
  const puzzleThemeGrid = document.getElementById('puzzle-theme-grid');
  const settingsPz = { theme:'mix', difficulty:'normal', color:'any' };
  PUZZLE_THEMES.forEach(t=>{
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'puzzle-theme-card' + (t.v==='mix' ? ' featured' : '');
    card.dataset.val = t.v;
    card.innerHTML = '<span class="puzzle-theme-icon">'+t.i+'</span>'
      + '<span class="puzzle-theme-text"><span class="puzzle-theme-name">'+t.l+'</span>'
      + '<span class="puzzle-theme-desc">'+t.d+'</span></span>';
    card.addEventListener('click', ()=>{
      settingsPz.theme = t.v;
      puzzleThemeGrid.querySelectorAll('.puzzle-theme-card.active').forEach(c=>c.classList.remove('active'));
      card.classList.add('active');
    });
    puzzleThemeGrid.appendChild(card);
  });
  const initialPzThemeCard = puzzleThemeGrid.querySelector('[data-val="'+settingsPz.theme+'"]');
  if(initialPzThemeCard) initialPzThemeCard.classList.add('active');
  wireToggleRow('puzzle-diff-row','difficulty',settingsPz);
  wireToggleRow('puzzle-color-row','color',settingsPz);

  const statsPz = { rounds:0, solved:0, streak:0, best:0 };
  function refreshStatsPz(){
    document.getElementById('pz-stat-rounds').textContent = statsPz.rounds;
    renderSolvedStat('pz-stat-acc', statsPz.solved, statsPz.rounds);
    document.getElementById('pz-stat-streak').textContent = statsPz.streak;
    document.getElementById('pz-stat-best').textContent = statsPz.best;
  }

  const pzBoardEl = document.getElementById('pz-board');
  const pzRankLabels = document.getElementById('pz-rank-labels');
  const pzFileLabels = document.getElementById('pz-file-labels');
  const pzStatusEl = document.getElementById('pz-status');
  const pzResultBanner = document.getElementById('pz-result-banner');
  const pzResultLine = document.getElementById('pz-result-line');
  // a result line's words with each move's name in its own span (.pz-san keeps its case where the line is in capitals:
  // "RIGHT: 16.d5", not "16.D5"); a line without one stays one text node, as before. The box's title copies these nodes
  function pzLineSet(el, s){
    const re = /(\b\d+\.(?:\.\.)?(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h](?:x[a-h])?[1-8](?:=[QRBN])?)[+#]?)/, L = String(s).split(re);
    if(L.length < 2){ if(el.textContent!==L[0]) el.textContent = L[0]; return; }
    el.textContent = '';
    const fill = (box, x)=> x.split(re).forEach((t, i)=>{ if(!t) return; if(i % 2){ const sp = document.createElement('span'); sp.className = 'pz-san'; sp.textContent = t; box.appendChild(sp); } else box.appendChild(document.createTextNode(t)); });
    // (Train it, stage 2) its two-sentence title ("Right: 24...Ra4. Also right: 24...Bc6.") one unit a sentence: span.tr-snt, an
    // inline block that still wraps inside itself when a sentence is wider than the line, so a narrow title breaks between them
    const P = gzRoundOn() && roundPz.replay.door==='ps' ? String(s).split(/\. (?=[A-Z])/) : [];
    if(P.length < 2){ fill(el, String(s)); return; }
    P.forEach((x, i)=>{
      if(i) el.appendChild(document.createTextNode(' '));
      const u = document.createElement('span'); u.className = 'tr-snt';
      fill(u, i < P.length - 1 ? x+'.' : x);
      el.appendChild(u);
    });
  }
  const pzResultSub = document.getElementById('pz-result-sub');
  const pzErrorBanner = document.getElementById('pz-error-banner');
  const pzAnnounceEl = document.getElementById('pz-announce');
  const pzAnnounceTextEl = document.getElementById('pz-announce-text');

  let roundPz = null;
  let roundNumPz = 0;
  let pzSelected = null;
  let pzAnnounceTimer = null;
  let pzReplyTimer = null, pzWrongTimer = null;
  let pzFetchToken = 0;
  let pzPendingReport = Promise.resolve();
  const marksPz = newMarks();
  marksPz.pos = ()=>{ const s = pzViewState(); return s ? { board:s.board, turn:s.turn, ep:s.epSquare } : null; };
  const arrowSvgPz = makeArrowOverlay();

  function buildLabelsPz(flipped){
    pzRankLabels.innerHTML='';
    (flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0]).forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      pzRankLabels.appendChild(d);
    });
    pzFileLabels.innerHTML='';
    (flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7]).forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      pzFileLabels.appendChild(d);
    });
  }

  // Same viewPly/plyStates convention as Play Online's olEffectivePly/
  // olViewState/olIsLiveView (see those for the fuller explanation) --
  // viewPly===null means "follow the live position," a number means the
  // user has stepped back via the arrow keys or clicked a move in the list.
  function pzEffectivePly(){
    if(!roundPz || !roundPz.plyStates) return 0;
    const max = roundPz.plyStates.length-1;
    return roundPz.viewPly==null ? max : Math.max(0, Math.min(max, roundPz.viewPly));
  }
  function pzViewState(){
    if(!roundPz || !roundPz.plyStates) return roundPz && roundPz.state;
    if(roundPz.wdpPend && roundPz.viewPly==null) return roundPz.wdpPend;      // Find the plan: your move on the board while Stockfish checks it
    return roundPz.plyStates[pzEffectivePly()];
  }
  function pzIsLiveView(){ return !roundPz || roundPz.viewPly==null; }

  function renderBoardPz(){
    if(!roundPz) return;
    pzDrawSideKing(roundPz.solverColor);
    pzBoardEl.innerHTML='';
    const flipped = roundPz.flipped;
    const ranks = flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0];
    const files = flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
    const viewState = pzViewState();
    const live = pzIsLiveView();
    // Selection/legal-move dots only ever apply to the live position --
    // same reasoning (and the same real bug, once fixed for Play Online)
    // as gating the input handlers below: without this, a piece dragged
    // or clicked while browsing an old position would move against the
    // CURRENT live state even though the board is showing something else
    // entirely.
    const activeFrom = live ? pzSelected : null;
    const targets = (live && activeFrom!=null && !roundPz.done && !roundPz.locked)
      ? new Set(pzLegalMovesFrom(roundPz.state, activeFrom).map(m=>m.to))
      : null;
    ranks.forEach(r=>{
      files.forEach(c=>{
        const idx = rcIdx(r,c);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0)?'dark':'light');
        sq.dataset.idx = idx;
        const piece = viewState.board[idx];
        if(piece){
          const wrap=document.createElement('span');
          wrap.className='piece-wrap';
          wrap.innerHTML = PIECE_SVG[piece.color+piece.type.toUpperCase()];
          sq.appendChild(wrap);
          if(live && !roundPz.done && !roundPz.locked && piece.color===roundPz.state.turn){
            sq.classList.add('draggable');
          }
        }
        if(activeFrom===idx) sq.classList.add('picked');
        if(targets && targets.has(idx)){ sq.classList.add('move-dot'); sq.classList.add('movable'); }
        pzBoardEl.appendChild(sq);
      });
    });
    ccMarkPick(pzBoardEl, roundPz.state);
    pzBoardEl.appendChild(arrowSvgPz);
    renderMarks(pzBoardEl, arrowSvgPz, marksPz, viewState.board);
    if(seOn()) seDraw();          // See it coming: your ?? and its badge, their reply, the better move
  }

  wireAnnotations(
    pzBoardEl,
    ()=>marksPz,
    ()=>renderMarks(pzBoardEl, arrowSvgPz, marksPz, roundPz ? pzViewState().board : []),
    null, null,
    ()=> pzSelected!=null && !!roundPz && !roundPz.done
  );

  // 'x' flips the board -- roundPz.flipped already drives renderBoardPz's
  // own rank/file order (set once per puzzle, from whichever side is to
  // move), this just lets a press override that for the current puzzle.
  // Left/Right/Home/End (Up/Down as Home/End aliases) step through the
  // move list -- same convention Play Online's own move browser already
  // uses (olEffectivePly/roundOl.viewPly), mirrored here rather than
  // invented fresh.
  document.addEventListener('keydown', (e)=>{
    if(!roundPz) return;
    if(!views['play-puzzle'] || !views['play-puzzle'].classList.contains('active')) return;
    if(document.querySelector('.modal-overlay.active')) return;   // Settings or the Save dialog has the keys
    const tag = document.activeElement && document.activeElement.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT') return;
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    // H: a hint, on rounds that are never reported only (a rated puzzle's result isn't sealed by a hint)
    if(e.key==='h' || e.key==='H'){ if(roundPz.replay && !e.repeat){ e.preventDefault(); pzGetHint(); } return; }
    if(e.key==='s' || e.key==='S'){ e.preventDefault(); if(gzRoundOn()){ if(roundPz.replay.door!=='ps') pzStatusEl.textContent = 'Puzzles from your games stay in Game History.'; return; } spOpenSave(); return; }      // (Train it: S does nothing)
    if(e.key==='x' || e.key==='X'){
      e.preventDefault();
      roundPz.flipped = !roundPz.flipped;
      buildLabelsPz(roundPz.flipped);
      renderBoardPz();
    } else if(e.key==='ArrowLeft'){
      e.preventDefault();
      pzSelected = null;
      roundPz.viewPly = Math.max(0, pzEffectivePly()-1);
      renderBoardPz(); pzRenderMoveList();
    } else if(e.key==='ArrowRight'){
      e.preventDefault();
      pzSelected = null;
      const maxPly = roundPz.plyStates ? roundPz.plyStates.length-1 : 0;
      const next = pzEffectivePly()+1;
      roundPz.viewPly = (next>=maxPly) ? null : next;
      renderBoardPz(); pzRenderMoveList();
    } else if(e.key==='Home' || e.key==='ArrowUp'){
      e.preventDefault();
      pzSelected = null;
      roundPz.viewPly = 0;
      renderBoardPz(); pzRenderMoveList();
    } else if(e.key==='End' || e.key==='ArrowDown'){
      e.preventDefault();
      pzSelected = null;
      roundPz.viewPly = null;
      renderBoardPz(); pzRenderMoveList();
    }
  });

  function removePromoPickerPz(){
    const el = document.getElementById('pz-promo-picker');
    if(el) el.remove();
  }

  function showPromoPickerPz(sqEl, color, candidates){
    removePromoPickerPz();
    const R = roundPz;          // (left open by the keyboard, it never touches another round or a solution being played)
    R.locked = true;
    const frame = pzBoardEl.closest('.board-frame');
    const frameRect = frame.getBoundingClientRect();
    const sqRect = sqEl.getBoundingClientRect();
    const picker = document.createElement('div');
    picker.className = 'promo-picker';
    picker.id = 'pz-promo-picker';
    picker.style.left = (sqRect.left - frameRect.left) + 'px';
    // on the bottom row (their pawn in See it coming, or a turned board) it opens upward, the queen still on the square
    if(sqRect.top - frameRect.top < frameRect.height/2) picker.style.top = (sqRect.top - frameRect.top) + 'px';
    else { picker.style.bottom = (frameRect.bottom - sqRect.bottom) + 'px'; picker.style.flexDirection = 'column-reverse'; }
    function cleanup(){
      picker.remove();
      document.removeEventListener('pointerdown', onOutside, true);
      if(roundPz!==R || R.done || R.phRevealed) return;
      R.locked = false;
      renderBoardPz();
    }
    function onOutside(e){ if(!picker.contains(e.target)) cleanup(); }
    ['q','n','r','b'].forEach(pt=>{
      const m = candidates.find(c=>c.promotion===pt);
      if(!m) return;
      const btn = document.createElement('button');
      btn.style.width = sqRect.width+'px';
      btn.style.height = sqRect.width+'px';
      btn.innerHTML = PIECE_SVG[color+pt.toUpperCase()];
      btn.addEventListener('click', (e)=>{
        e.stopPropagation(); picker.remove(); document.removeEventListener('pointerdown', onOutside, true);
        if(roundPz!==R || R.done || R.phRevealed) return;
        if(R.viewPly!=null){ R.viewPly = null; pzRenderMoveList(); }          // (looking back meanwhile: the move is about the live board)
        R.locked = false;          // (the picker locked it: a wrong piece gives the board back, a right one locks it again for the reply)
        pzTryMove(m);
      });
      picker.appendChild(btn);
    });
    frame.appendChild(picker);
    setTimeout(()=> document.addEventListener('pointerdown', onOutside, true), 0);
  }

  // Returns the sound(s) a move earns, in the order they "happened" --
  // played back-to-back via playSoundSequence. A castle or a capture is the
  // move itself (mutually exclusive with each other and with plain 'move');
  // a promotion is additional on top of either; check/checkmate is always
  // last since it's a consequence of the piece's final position/identity.
  // A theme whose check and checkmate are full recordings (CHECK_ALONE_SKINS) plays that sound ALONE on a checking or
  // mating move, the way chess.com does: after a recorded move or capture, 110 ms later, it was lost in the first sound
  // (Court Cards, the user, 2026-11-15: "I'm not hearing the sound for check").
  const CHECK_ALONE_SKINS = { cards:true, glass:true, neon:true, dino:true, outerspace:true };
  function pzMoveSoundKeys(state, move, wasCapture){
    const keys = [];
    if(move && move.isCastle) keys.push('castle');
    else if(wasCapture) keys.push('capture');
    if(move && move.promotion) keys.push('promote');
    if(!keys.length) keys.push('move');
    if(pzIsInCheck(state, state.turn)){
      const k = pzAllLegalMoves(state).length===0 ? 'checkmate' : 'check';
      if(CHECK_ALONE_SKINS[(typeof lookPrefs==='object' && lookPrefs && lookPrefs.skin) || 'felt']) return [k];
      keys.push(k);
    }
    return keys;
  }

  function pzResolveDrop(from, to){
    if(!roundPz || roundPz.done || roundPz.locked) return;
    pzSelected = null;
    const candidates = pzLegalMovesFrom(roundPz.state, from).filter(m=>m.to===to);
    if(!candidates.length){ renderBoardPz(); return; }
    if(candidates.length===1){ pzTryMove(candidates[0]); return; }
    const sqEl = pzBoardEl.querySelector('[data-idx="'+to+'"]');
    showPromoPickerPz(sqEl, roundPz.state.turn, candidates);
  }

  function pzWrongFeedback(){
    const frame = pzBoardEl.closest('.board-frame');
    frame.classList.remove('flash-bad'); void frame.offsetWidth; frame.classList.add('flash-bad');
    pzStatusEl.textContent = 'Not the move \u2014 try again.';
    pzStatusEl.style.color = 'var(--bad)';
    renderBoardPz();
    clearTimeout(pzWrongTimer);
    pzWrongTimer = setTimeout(()=>{
      if(roundPz && !roundPz.done){ pzStatusEl.style.color=''; pzStatusEl.textContent='Your move.'; }
    }, 900);
  }

  function pzTryMove(move){
    if(gzRoundOn()) return gzTryMove(move);       // a puzzle from your game: any mate, the step's alternate, castling either way
    const uci = idxToAlg(move.from)+idxToAlg(move.to)+(move.promotion||'');
    if(uci !== roundPz.solution[roundPz.solIndex]){
      // Used to just flash red and let the user keep guessing forever, with
      // NO result ever reported to Lichess for the failed attempt -- only
      // pzFinishSolved (always win:true) ever called pzReportResult, so a
      // puzzle solved after several wrong tries still reported a clean win.
      // Real lichess.org locks in the result at the FIRST wrong guess (the
      // rating reflects that, permanently) but still lets the solver keep
      // trying afterward for their own benefit -- it doesn't force-reveal
      // the solution or end the attempt. Matched here with roundPz.failed:
      // the first wrong guess reports the loss and resets the streak, same
      // as before, then falls through to the existing flash-and-retry
      // feedback unchanged. Every SUBSEQUENT wrong guess on this same
      // puzzle skips the report entirely -- the result is already sealed,
      // so there's nothing left to record.
      if(!roundPz.failed){
        roundPz.failed = true;
        pzReportResult(roundPz.id, false);
        statsPz.rounds++; statsPz.streak=0;
        refreshStatsPz();
        if(!roundPz.replay) spRoundEnded(false);   // a saved puzzle: missed on the first try
      }
      // Kept for Analyze (and Puzzle History, live only); the move still does just what it did.
      if(roundPz.tries.length < 20){ roundPz.tries.push({ at:roundPz.solIndex, uci }); if(!roundPz.replay) phTries(roundPz); }
      pzWrongFeedback();
      return;
    }
    pzApplySolverMove(move);
  }

  function pzApplySolverMove(move){
    const wasCapture = !!move.captured || !!move.isEP;
    const stateBefore = roundPz.state;
    roundPz.state = pzApplyMoveRaw(roundPz.state, move);
    roundPz.sanMoves.push(pzMoveToSAN(stateBefore, move, roundPz.state));
    roundPz.plyStates.push(roundPz.state);
    pzRenderMoveList();
    animatePieceMove(pzBoardEl, move.from, move.to, renderBoardPz);
    playSoundSequence(pzMoveSoundKeys(roundPz.state, move, wasCapture));
    roundPz.solIndex++;
    if(roundPz.solIndex >= roundPz.solution.length){
      pzFinishSolved();
      return;
    }
    roundPz.locked = true;
    pzStatusEl.textContent = 'Nice \u2014 watching the reply\u2026';
    clearTimeout(pzReplyTimer);
    pzReplyTimer = setTimeout(pzApplyOpponentReply, 550);
  }

  function pzApplyOpponentReply(){
    if(!roundPz || roundPz.done) return;
    const uci = roundPz.solution[roundPz.solIndex];
    const stateBefore = roundPz.state;
    const { next, move } = pzApplyUCI(roundPz.state, uci);
    const wasCapture = !!move.captured || !!move.isEP;
    roundPz.state = next;
    roundPz.sanMoves.push(pzMoveToSAN(stateBefore, move, roundPz.state));
    roundPz.plyStates.push(roundPz.state);
    pzRenderMoveList();
    animatePieceMove(pzBoardEl, move.from, move.to, renderBoardPz);
    playSoundSequence(pzMoveSoundKeys(roundPz.state, move, wasCapture));
    roundPz.solIndex++;
    roundPz.locked = false;
    if(roundPz.solIndex >= roundPz.solution.length){
      pzFinishSolved();
      return;
    }
    if(!diStep2()) pzStatusEl.textContent = 'Your move.';
    renderBoardPz();
  }

  function pzFinishSolved(){
    roundPz.done = true;
    roundPz.locked = true;
    // If an earlier wrong guess already sealed this puzzle's result as a
    // loss (roundPz.failed, set in pzTryMove), finding the right
    // continuation afterward is for the solver's own benefit only -- real
    // lichess.org doesn't un-fail a puzzle you already got wrong once just
    // because you eventually found the right line. Skipping the stats
    // bump and the report here (rather than reporting a second, win:true
    // result for a puzzle id Lichess already has a result for) keeps the
    // rating/streak/solved-count matching what actually happened: one
    // attempt, wrong on the first try.
    const gz = gzRoundOn();
    if(gz){ roundPz.gzSolved = true; gzRecord(); }           // a puzzle from your game: s or h, kept now; nothing counted or reported
    else if(!roundPz.failed){
      statsPz.rounds++; statsPz.solved++; statsPz.streak++;
      statsPz.best = Math.max(statsPz.best, statsPz.streak);
      refreshStatsPz();
      pzReportResult(roundPz.id, true);
    }
    spRoundEnded(!roundPz.failed);
    const mate = pzIsInCheck(roundPz.state, roundPz.state.turn) && pzAllLegalMoves(roundPz.state).length===0;
    if(!mate) playSolvedSound();
    pzStatusEl.textContent = gz ? (roundPz.gzWords || '') : '';
    pzResultLine.textContent = gz ? gzResultWords(mate) : roundPz.failed
      ? (mate ? 'Checkmate \u2014 found it after a miss' : 'Found it \u2014 already marked wrong')
      : (mate ? 'Checkmate \u2014 solved!' : 'Solved!');
    pzLineSet(pzResultLine, pzResultLine.textContent);          // a move's name in its own span (Train it's words)
    pzResultSub.textContent = gz ? gzSubLine(roundPz) : 'Rating '+roundPz.rating+' \u00b7 '+(roundPz.replay ? roundPz.replay.label : pzThemeLabel(settingsPz.theme));
    pzResultBanner.style.display='flex';
    pzRefreshTurnCard();
    renderBoardPz();
  }

  // Lichess's puzzle:next / puzzle:batch GET endpoints keep re-serving the
  // *same* puzzle until a result is reported for it -- there is no separate
  // "skip" concept, so a skipped puzzle is reported as a loss. The report
  // itself doesn't block the UI (callers don't await this), but its promise
  // is tracked in pzPendingReport so fetchNewPuzzle can await it before
  // asking for what's next -- otherwise the GET can race the POST and come
  // back with the same puzzle that's supposedly just been reported solved.
  // Reporting a result was firing correctly all along (verified: the
  // request body already matches Lichess's own PuzzleBatchSolveRequest
  // schema exactly -- id/win/rated, nothing missing), but this never read
  // its OWN response, only fetchNewPuzzle's GET did. Since Lichess sends
  // the user's updated glicko rating back on EVERY batch call -- the GET
  // that fetches a puzzle and the POST that reports one both return it,
  // per PuzzleBatchSelect.yaml and PuzzleBatchSolveResponse.yaml -- the
  // "Your Puzzle Rating" badge only ever refreshed on the NEXT puzzle
  // fetch, never at the moment a result (right OR wrong) was actually
  // reported. A rating drop from a wrong guess was real on Lichess's side
  // the whole time, just invisible in this app until the user moved on to
  // another puzzle -- indistinguishable from "nothing happened" if they
  // checked the badge right after missing one, which is exactly what was
  // reported. Now updates the badge immediately from this response too.
  function pzReportResult(id, win){
    // A saved puzzle's practice run is never reported: Lichess already has
    // its first result, and a replay mustn't move the rating.
    if(roundPz && roundPz.replay){ pzPendingReport = Promise.resolve(); return pzPendingReport; }
    if(!/^\w{5}$/.test(String(id || ''))){ pzPendingReport = Promise.resolve(); return pzPendingReport; }      // only a Lichess puzzle id (a game puzzle's is gz:...)
    const token = getLichessToken();
    if(!token || !id){ pzPendingReport = Promise.resolve(); return pzPendingReport; }
    pzPendingReport = fetch('https://lichess.org/api/puzzle/batch/'+encodeURIComponent(settingsPz.theme)+'?nb=0', {
      method:'POST',
      headers:{ 'Authorization':'Bearer '+token, 'Content-Type':'application/json' },
      body: JSON.stringify({ solutions:[{ id, win, rated:pzRated() }] })          // off (Puzzle rating): no rating moves
    }).then(res=>res.ok ? res.json() : null).then(data=>{
      if(data && data.glicko){
        pzMyRating = Math.round(data.glicko.rating);
        pzMyRatingProv = !!data.glicko.provisional;
        pzRefreshMyRating();
      }
    }).catch(()=>{});
    return pzPendingReport;
  }

  wireDrag(pzBoardEl, {
    canDragFrom: (idx)=>{
      // Browsing an old position via the move list/arrow keys must never
      // let a drag start against roundPz.state (the LIVE state) while the
      // board is visually showing something else -- the same class of bug
      // already found and fixed for Play Online once this exact gap
      // existed there too.
      if(!roundPz || roundPz.done || roundPz.locked || !pzIsLiveView()) return false;
      const p = roundPz.state.board[idx];
      return !!p && p.color===roundPz.state.turn;
    },
    targetsFor: (from)=> pzLegalMovesFrom(roundPz.state, from).map(m=>m.to),
    onDrop: (from,to)=> pzResolveDrop(from,to)
  });

  // Dots have to show the instant a piece is touched, not only once a drag
  // clears wireDrag's own slop threshold or a click fully completes -- so
  // selection happens here, on pointerdown, before either of those. The
  // click handler below only ever *commits a move* or *deselects on a
  // re-press of the already-selected piece*; it never does the initial
  // selecting itself, which is what caused the old click-then-toggle logic
  // to fight a same-tick pointerdown-driven selection.
  let pzPreClickSelected = null;
  pzBoardEl.addEventListener('pointerdown', (e)=>{
    if(!roundPz || roundPz.done || roundPz.locked || !pzIsLiveView() || e.button!==0) return;
    const sqEl = e.target.closest('.sq');
    if(!sqEl || !pzBoardEl.contains(sqEl)) return;
    const idx = Number(sqEl.dataset.idx);
    pzPreClickSelected = pzSelected;
    const piece = roundPz.state.board[idx];
    if(piece && piece.color===roundPz.state.turn && pzSelected!==idx){
      pzSelected = idx;
      renderBoardPz();
    }
  });

  pzBoardEl.addEventListener('click', (e)=>{
    if(!roundPz || roundPz.done || roundPz.locked || !pzIsLiveView()) return;
    // Coordinate-based hit-testing, not e.target: the pointerdown that led
    // to this click called setPointerCapture (in wireDrag), which can
    // redirect the click's own e.target to the board element itself rather
    // than the square actually under the cursor -- elementFromPoint reads
    // the real cursor position instead, the same technique wireDrag uses
    // internally for its own drag-target detection.
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const sqEl = under && under.closest ? under.closest('.sq') : null;
    if(!sqEl || !pzBoardEl.contains(sqEl)) return;
    const idx = Number(sqEl.dataset.idx);
    if(pzPreClickSelected!=null){
      const targets = pzLegalMovesFrom(roundPz.state, pzPreClickSelected).map(m=>m.to);
      if(targets.includes(idx) && idx!==pzPreClickSelected){
        pzResolveDrop(pzPreClickSelected, idx);
        return;
      }
    }
    if(pzPreClickSelected===idx){
      pzSelected = null;
      renderBoardPz();
      return;
    }
    const piece = roundPz.state.board[idx];
    if(!(piece && piece.color===roundPz.state.turn)){
      pzSelected = null;
      renderBoardPz();
    }
  });

  // A press anywhere off the board -- the side panel, the HUD, the page
  // background -- deselects too, same as a click on the board that isn't
  // the selected piece or one of its legal squares.
  document.addEventListener('pointerdown', (e)=>{
    if(pzSelected!=null && !pzBoardEl.contains(e.target)){
      pzSelected = null;
      renderBoardPz();
    }
  }, true);

  function pzShowError(line, sub){
    pzSideBadgeReset();
    pzStatusEl.textContent = '';
    document.getElementById('pz-hud-round').textContent = '\u2014';
    document.getElementById('pz-error-line').textContent = line;
    document.getElementById('pz-error-sub').textContent = sub;
    pzErrorBanner.style.display='flex';
  }

  // Clears the board and every per-round timer for a new round, live or a
  // saved puzzle's practice run; returns the round's generation token.
  function pzResetForRound(){
    const myFetch = ++pzFetchToken;
    clearTimeout(pzReplyTimer); clearTimeout(pzWrongTimer);
    removePromoPickerPz();
    pzResultBanner.style.display='none';
    pzErrorBanner.style.display='none';
    pzSelected = null;
    roundPz = null;
    document.getElementById('pz-analyze').hidden = true;     // Hint and View the solution are back (pzRefreshTurnCard)
    document.getElementById('pz-hint').hidden = document.getElementById('pz-view-solution').hidden = false;
    document.getElementById('pz-gzgame').hidden = true;
    wdpRevHide();
    seOff();
    gzBadge(null);
    pzSideBadgeLoading();
    clearMarksObj(marksPz);
    pzBoardEl.closest('.board-frame').classList.remove('flash-bad');          // (left by a wrong try: it played again when the board came back on screen)
    pzBoardEl.innerHTML='';
    pzStatusEl.textContent = 'Loading puzzle\u2026';
    pzStatusEl.style.color='';
    document.getElementById('pz-hud-round').textContent = 'Loading\u2026';
    return myFetch;
  }

  async function fetchNewPuzzle(){
    const myFetch = pzResetForRound();

    await pzPendingReport;
    if(myFetch!==pzFetchToken) return;

    const token = getLichessToken();
    if(!token){
      if(myFetch!==pzFetchToken) return;
      pzShowError('No Lichess token connected.', 'Open Settings (the gear, top right) and paste a personal API token with the puzzle:read and puzzle:write scopes.');
      return;
    }

    const params = new URLSearchParams();
    params.set('difficulty', settingsPz.difficulty);
    params.set('nb', '1');
    if(settingsPz.color && settingsPz.color!=='any') params.set('color', settingsPz.color);

    try{
      // GET .../batch/{angle} (rather than .../puzzle/next) so the same
      // endpoint family is used for both fetching and, in pzReportResult,
      // reporting a result -- next/batch each keep re-serving one puzzle
      // until its result is reported, so this app always reports before
      // moving on rather than mixing the two endpoints.
      const res = await fetch('https://lichess.org/api/puzzle/batch/'+encodeURIComponent(settingsPz.theme)+'?'+params.toString(), {
        headers:{ 'Authorization':'Bearer '+token }
      });
      if(myFetch!==pzFetchToken) return;
      if(!res.ok){
        if(res.status===401 || res.status===403){
          pzShowError('Lichess rejected that token.', 'Check it has the puzzle:read and puzzle:write scopes in Settings, or hasn\u2019t been revoked.');
        } else {
          pzShowError('Lichess API error ('+res.status+').', 'Try again in a moment.');
        }
        return;
      }
      const data = await res.json();
      if(myFetch!==pzFetchToken) return;
      if(data.glicko){
        pzMyRating = Math.round(data.glicko.rating);
        pzMyRatingProv = !!data.glicko.provisional;
        pzRefreshMyRating();
      }
      const entry = data.puzzles && data.puzzles[0];
      if(!entry){
        pzShowError('No puzzle came back.', 'Try a different theme or difficulty.');
        return;
      }
      pzStartRound(entry, myFetch, null);
    }catch(err){
      if(myFetch!==pzFetchToken) return;
      pzShowError('Couldn\u2019t reach Lichess.', 'Puzzles need an internet connection \u2014 every drill except Puzzle Rush still works offline.');
    }
  }

  // Starts a round from a Lichess puzzle entry ({game, puzzle}, the shape the
  // batch and by-id endpoints both return). replay is null for a live puzzle,
  // or {pos, total, label} for a saved puzzle's practice run, which never
  // reports a result to Lichess.
  function pzStartRound(entry, myFetch, replay){
      const tokens = entry.game.pgn.trim().split(/\s+/).slice(0, entry.puzzle.initialPly+1);
      const { state, plyStates, moves } = pzReplayPGNWithStates(tokens);
      roundNumPz++;

      // Chess.com-style reveal, not lichess's own silent jump straight to
      // the puzzle position: show the board one move before the puzzle
      // actually starts, then animate that final setup move -- the one
      // that creates the tactic -- so the user watches it happen instead
      // of finding themselves already mid-idea with no sense of how they
      // got there. hasReveal guards the (very rare in practice, since a
      // real puzzle's initialPly is never 0) edge case of zero setup
      // moves, where there's nothing to reveal.
      const hasReveal = tokens.length >= 1;
      const lastSetupMove = hasReveal ? moves[moves.length-1] : null;
      // That move put on the board: when it slides in, or at once when View the solution is pressed before that.
      const land = ()=>{ roundPz.land = null; roundPz.state = state; roundPz.plyStates.push(state); roundPz.sanMoves.push(tokens[tokens.length-1]); };

      roundPz = {
        state: hasReveal ? plyStates[plyStates.length-2] : state,
        solution: entry.puzzle.solution.slice(), solIndex:0,
        solverColor: state.turn, flipped: (replay && replay.P && replay.P.kind==='see' ? replay.G.me : state.turn)==='b',          // See it coming: your side at the bottom, though it is their move
        rating: entry.puzzle.rating, themes: entry.puzzle.themes, id: entry.puzzle.id,
        plays: entry.puzzle.plays, gamePerf: entry.game.perf && entry.game.perf.name,
        gameClock: entry.game.clock, players: entry.game.players,
        // tokens are already SAN (that's what game.pgn is), so the setup
        // half of the move list needs no conversion -- only the solution
        // moves played live from here (pzApplySolverMove/
        // pzApplyOpponentReply) go through pzMoveToSAN, since those arrive
        // as bare UCI. Both sanMoves and plyStates start one move SHORT of
        // the full setup when a reveal is pending -- the last one is
        // appended once the reveal animation actually completes, so the
        // move list and the board never show that move before it's
        // visually happened.
        sanMoves: hasReveal ? tokens.slice(0,-1) : tokens.slice(),
        plyStates: hasReveal ? plyStates.slice(0,-1) : plyStates.slice(),
        viewPly: null,
        land: hasReveal ? land : null,          // null once that move is on the board
        // Set the first time this puzzle's result gets reported to
        // Lichess (a wrong guess in pzTryMove, or clicking "View the
        // solution") -- once true, neither path reports again or
        // double-counts stats, so the result stays exactly what actually
        // happened: right or wrong on the FIRST attempt, matching
        // lichess.org's own puzzle rating semantics.
        failed:false,
        done:false, locked:true,
        // Kept for saving: the setup moves, the source game, and whether
        // this is a saved puzzle's practice run (never reported).
        tokens: tokens.slice(), gameId: (entry.game && entry.game.id) || '',
        replay: replay || null,
        // The wrong moves, for Analyze: { at: solution index, uci }, the first 20.
        tries: [],
        step: 1          // See it coming has two: their reply, then a better move
      };
      buildLabelsPz(roundPz.flipped);
      renderBoardPz();
      pzRenderMoveList();
      document.getElementById('pz-side-dot').className = 'side-dot ' + roundPz.solverColor;
      document.getElementById('pz-hud-mode-text').textContent = (roundPz.solverColor==='w'?'WHITE':'BLACK') + ' TO MOVE';
      document.getElementById('pz-hud-round').textContent = replay && replay.kind==='game' ? gzHudLine(replay) : replay
        ? (replay.kind==='history' ? 'Practice' : replay.kind==='misses' ? 'Practice '+replay.pos+' of '+replay.total : 'Saved '+replay.pos+' of '+replay.total)+' \u00b7 rating '+roundPz.rating+' \u00b7 '+replay.label
        : 'Puzzle '+roundNumPz+' \u00b7 rating '+roundPz.rating+' \u00b7 '+pzThemeLabel(settingsPz.theme);
      gzBadge(replay);           // a puzzle from your game: its words, the scoreboard hidden (before the board is measured)
      pzRefreshMeta();
      pzRefreshTurnCard();
      pzStatusEl.textContent = '';
      // After every text update above that could change the HUD row's
      // height (and so shift the board itself down) -- measuring any
      // earlier would use stale layout from before this puzzle's own HUD
      // text was in place.
      pzPositionRatingBadge();
      // Puzzle History: logged the moment it's on screen, so a puzzle left
      // before any move can be found again (Lichess never records those).
      if(!replay) phSeen(roundPz, state);

      // Order is: the "White/Black to move" announce banner (the same
      // punch-in/skew fighting-game visual language the Play Online VS
      // splitscreen intro uses) plays FIRST, then a beat, THEN the reveal
      // animation -- not the other way around. The first version had the
      // reveal play immediately and the announce banner only afterward,
      // which read as the animation firing before the "intro" had even
      // happened.
      function pzRevealThenUnlock(){
        if(!hasReveal){
          roundPz.locked = false;
          pzStatusEl.textContent = 'Your move.';
          renderBoardPz();
          return;
        }
        // The delay between the announce banner finishing and the reveal
        // actually starting -- 1s originally, shortened to .2s ("too
        // long"), settled at .45s.
        setTimeout(()=>{
          if(!roundPz || myFetch!==pzFetchToken || roundPz.phRevealed) return;          // (View the solution was pressed meanwhile, and has put this move on the board)
          // animatePieceMove reads the CURRENT (pre-move) DOM for its
          // start position, then calls its render callback synchronously
          // to snap to the new position before playing the slide-in
          // transition -- so roundPz.state (and everything derived from
          // it) has to be updated to the POST-reveal position first, same
          // ordering pzApplySolverMove/pzApplyOpponentReply already use.
          roundPz.land();
          animatePieceMove(pzBoardEl, lastSetupMove.from, lastSetupMove.to, renderBoardPz);
          pzRenderMoveList();
          // A short buffer after kicking off the slide (animatePieceMove's
          // own CSS transition runs ~190ms) so the piece has actually
          // finished sliding into place before the board unlocks and
          // dragging becomes possible.
          setTimeout(()=>{
            if(!roundPz || myFetch!==pzFetchToken || roundPz.phRevealed) return;
            roundPz.locked = false;
            pzStatusEl.textContent = seOn() ? SE_BW.s1 : 'Your move.';
            renderBoardPz();
          }, 250);
        }, 450);
      }

      const sideName = roundPz.solverColor==='w' ? 'White' : 'Black';
      clearAnnounce(pzAnnounceEl, pzBoardEl, pzAnnounceTimer);
      pzAnnounceTimer = showAnnounce(pzAnnounceEl, pzAnnounceTextEl, pzBoardEl, sideName+' to move', ()=>{
        pzAnnounceTimer = null;
        if(!roundPz || myFetch!==pzFetchToken) return;
        pzRevealThenUnlock();
      });
  }

  onLeavePlay(()=>{
    clearTimeout(pzReplyTimer); clearTimeout(pzWrongTimer);
    clearAnnounce(pzAnnounceEl, pzBoardEl, pzAnnounceTimer);
    pzAnnounceTimer = null;
    removePromoPickerPz();
    pzBoardEl.closest('.board-frame').classList.remove('flash-bad');          // (back on this board: its red shake would play again)
    pzFetchToken++;
  });

  document.getElementById('pz-hint').addEventListener('click', pzGetHint);
  document.getElementById('pz-view-solution').addEventListener('click', pzRevealSolution);

  document.getElementById('start-puzzle-drill').addEventListener('click', ()=>{
    if(!getLichessToken()){ refreshTokenStatus(); return; }
    SP_PLAY = null; spPlayUi();
    playSound('puzzleStart');
    if(uptownDoors()) showDoorsIntro({ isReady: ()=> pzBoardEl.children.length>0 || pzErrorBanner.style.display!=='none' });
    roundNumPz = 0;
    statsPz.rounds=0; statsPz.solved=0; statsPz.streak=0; statsPz.best=0;
    refreshStatsPz();
    pzSideBadgeReset();
    showView('play-puzzle');
    fetchNewPuzzle();
  });
  document.getElementById('pz-next').addEventListener('click', ()=> SP_PLAY ? spAdvance() : gzRoundOn() ? gzHome(false) : fetchNewPuzzle());
  document.getElementById('pz-retry').addEventListener('click', ()=> SP_PLAY ? spStartCurrent() : gzRoundOn() ? gzHome(false) : fetchNewPuzzle());
  document.getElementById('pz-skip').addEventListener('click', ()=>{
    if(SP_PLAY){ spAdvance(); return; }
    if(gzRoundOn()){ gzHome(false); return; }
    if(!roundPz || roundPz.done) return;
    // A wrong guess already reported this puzzle as a loss and counted it;
    // skipping afterwards doesn't report or count it a second time.
    if(!roundPz.failed){
      pzReportResult(roundPz.id, false);
      statsPz.rounds++; statsPz.streak=0;
      refreshStatsPz();
      spRoundEnded(false);
    }
    fetchNewPuzzle();
  });

