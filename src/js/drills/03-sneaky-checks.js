  /* ================= DRILL 03: SNEAKY CHECKS ================= */
  /* Reworked around what Marin calls the king as a fighting unit: under
     attack it is not a target to be shuffled, it is a piece that has to pick
     its square. Every position is a DOUBLE check, so blocking is impossible
     and the king must walk. Several squares are available and they all look
     playable — but on all except one the attacker still has a check waiting,
     and the attack rolls on. The right square leaves them with nothing.

     Two phases, because seeing and judging are different skills: first draw
     an arrow from each checker (perception), then choose the square
     (judgement). Phase two is gated on phase one, so the escape can't be
     guessed without first proving you saw what was attacking you.

     Positions come from gen/verify_defence.js, which needs real legal move
     generation — "does the attacker still have a check from here?" means
     generating every legal reply and testing it. That generator is
     perft-verified against Stockfish on the position and on every square the
     king can reach. Last run: 1011/1011 agreement across 180 positions. */
  const DEFENCE_POOL_DATA = "@@jsonp:data/sneaky-checks/DEFENCE_POOL_DATA.json@@";
  const CHECK_ARROW_COLOR = '#e8b339';   // phase 1: what is checking you
  const TRAP_ARROW_COLOR  = '#8b5cf6';   // phase 2: escapes that run into another check

  views['setup-checks'] = document.getElementById('view-setup-checks');
  views['play-checks'] = document.getElementById('view-play-checks');
  document.getElementById('card-checks').addEventListener('click', ()=> showView('setup-checks'));

  const settingsChecks = { difficulty:'medium', countHint:'on', time:35 };
  wireToggleRow('checks-diff-row','difficulty',settingsChecks);
  wireToggleRow('checks-hint-row','countHint',settingsChecks);
  wireCustomClock('checks-time-row','checks-time-custom',settingsChecks);

  const statsChecks = { rounds:0, solved:0, streak:0, best:0 };
  function refreshStatsChecks(){
    document.getElementById('checks-stat-rounds').textContent = statsChecks.rounds;
    renderSolvedStat('checks-stat-acc', statsChecks.solved, statsChecks.rounds);
    document.getElementById('checks-stat-streak').textContent = statsChecks.streak;
    document.getElementById('checks-stat-best').textContent = statsChecks.best;
  }

  const boardElChecks = document.getElementById('checks-board');
  const marksChecks = newMarks();
  // No arrow profile here: the colors are the answer (the prompts ask for
  // yellow and purple arrows), so forceColor alone decides them.
  marksChecks.noProfile = true;
  const arrowSvgChecks = makeArrowOverlay();
  const rankLabelsChecks = document.getElementById('checks-rank-labels');
  const fileLabelsChecks = document.getElementById('checks-file-labels');
  const clockElChecks = document.getElementById('checks-clock');
  const sideDotChecks = document.getElementById('checks-side-dot');
  const hudModeChecks = document.getElementById('checks-hud-mode-text');
  const hudRoundChecks = document.getElementById('checks-hud-round');
  const selCountChecks = document.getElementById('checks-sel-count');
  const promptChecks = document.getElementById('checks-prompt');
  const phase1El = document.getElementById('checks-phase-1');
  const phase2El = document.getElementById('checks-phase-2');
  const phase3El = document.getElementById('checks-phase-3');
  const bannerChecks = document.getElementById('checks-result-banner');
  const submitChecks = document.getElementById('checks-submit-round');
  const clearChecks = document.getElementById('checks-clear-sel');
  const announceElChecks = document.getElementById('checks-announce');
  const announceTextChecks = document.getElementById('checks-announce-text');

  let roundChecks = null;
  let roundNumChecks = 0;
  let announceTimerChecks = null;

  const usedChecks = new Set();
  function pickChecksPosition(){
    const want = settingsChecks.difficulty;
    let pool = DEFENCE_POOL_DATA.filter((p,i)=> p.difficulty===want && !usedChecks.has(i));
    if(!pool.length){
      DEFENCE_POOL_DATA.forEach((p,i)=>{ if(p.difficulty===want) usedChecks.delete(i); });
      pool = DEFENCE_POOL_DATA.filter(p=>p.difficulty===want);
    }
    if(!pool.length) pool = DEFENCE_POOL_DATA;
    const chosen = pool[randInt(pool.length)];
    usedChecks.add(DEFENCE_POOL_DATA.indexOf(chosen));
    return chosen;
  }

  function buildLabelsChecks(flipped){
    rankLabelsChecks.innerHTML='';
    (flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0]).forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      rankLabelsChecks.appendChild(d);
    });
    fileLabelsChecks.innerHTML='';
    (flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7]).forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      fileLabelsChecks.appendChild(d);
    });
  }

  function renderBoardChecks(){
    boardElChecks.innerHTML='';
    const flipped = roundChecks.flipped;
    const ranks = flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    const files = flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    ranks.forEach(r=>{
      files.forEach(c=>{
        const idx = rcIdx(r,c);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0) ? 'dark' : 'light');
        sq.dataset.idx = idx;
        const piece = roundChecks.board[idx];
        if(piece){
          const wrap = document.createElement('span');
          wrap.className='piece-wrap';
          wrap.innerHTML = PIECE_SVG[piece.color+piece.type.toUpperCase()];
          sq.appendChild(wrap);
          if(roundChecks.phase===3 && !roundChecks.done && idx===roundChecks.kingIdx){
            sq.classList.add('draggable');
          }
        }
        if(idx===roundChecks.kingIdx && roundChecks.phase===1) sq.classList.add('in-check');
        // The candidate squares appear in phase 2 so the set to judge is
        // explicit, but only become clickable in phase 3.
        if(roundChecks.phase>=2 && !roundChecks.done && roundChecks.flights.indexOf(idx)>=0){
          sq.classList.add('move-dot');
          if(roundChecks.phase===3) sq.classList.add('movable');
        }
        boardElChecks.appendChild(sq);
      });
    });
    ccMarkPick(boardElChecks, { board:roundChecks.board }, (roundChecks.phase>=2 && !roundChecks.done && roundChecks.board[roundChecks.kingIdx]) ? roundChecks.board[roundChecks.kingIdx].color+'K' : '');
    boardElChecks.appendChild(arrowSvgChecks);
    renderMarks(boardElChecks, arrowSvgChecks, marksChecks, roundChecks.board);
  }

  function arrowKey(a){ return a.from+'>'+a.to; }
  function wantedArrowKeys(){
    // Phase 1: every checker points at the king.
    // Phase 2: the king points at every flight square that is still a check.
    if(roundChecks.phase===1)
      return roundChecks.checkers.map(c=> c+'>'+roundChecks.kingIdx).sort();
    return roundChecks.unsafe.map(u=> roundChecks.kingIdx+'>'+u.to).sort();
  }
  function drawnArrowKeys(){
    return marksChecks.arrows.map(arrowKey).sort();
  }
  function arrowsExactlyRight(){
    const want = wantedArrowKeys(), got = drawnArrowKeys();
    return want.length===got.length && want.every((v,i)=>v===got[i]);
  }

  function updateSelCountChecks(){
    const n = marksChecks.arrows.length;
    if(!roundChecks || roundChecks.phase>2){ selCountChecks.textContent = 'Pick a square'; return; }
    const total = roundChecks.phase===1 ? roundChecks.checkers.length : roundChecks.unsafe.length;
    selCountChecks.textContent = settingsChecks.countHint==='on'
      ? n + ' of ' + total + ' arrows drawn'
      : n + (n===1 ? ' arrow drawn' : ' arrows drawn');
  }

  function setPhaseChecks(phase){
    roundChecks.phase = phase;
    phase1El.classList.toggle('is-live', phase===1);
    phase1El.classList.toggle('is-done', phase>1);
    phase2El.classList.toggle('is-live', phase===2);
    phase2El.classList.toggle('is-done', phase>2);
    phase3El.classList.toggle('is-live', phase===3);
    const drawing = phase<3;
    submitChecks.style.display = drawing ? '' : 'none';
    clearChecks.style.display = drawing ? '' : 'none';
    if(phase===2){
      clearMarksObj(marksChecks);
      promptChecks.innerHTML = 'Both checks found. Now mark the traps: a <b>purple arrow</b> from the king to every escape that runs into another check.';
    } else if(phase===3){
      clearMarksObj(marksChecks);
      promptChecks.innerHTML = 'Traps identified. One square is left \u2014 <b>walk the king</b> there.';
    } else {
      promptChecks.innerHTML = 'Draw a <b>yellow arrow</b> from each checking piece to the king.';
    }
    renderBoardChecks();
    updateSelCountChecks();
  }

  // Phase one grades itself the moment the arrows are exactly right, so a
  // correct read flows straight into the escape instead of waiting on a click.
  function onArrowsChanged(){
    renderMarks(boardElChecks, arrowSvgChecks, marksChecks, roundChecks.board);
    if(roundChecks.done || roundChecks.phase>2) return;
    updateSelCountChecks();
    if(arrowsExactlyRight()) setPhaseChecks(roundChecks.phase+1);
  }

  wireAnnotations(
    boardElChecks,
    ()=>marksChecks,
    onArrowsChanged,
    ()=> roundChecks && (roundChecks.done || roundChecks.phase>2),
    ()=> roundChecks && roundChecks.phase===2 ? TRAP_ARROW_COLOR : CHECK_ARROW_COLOR
  );

  boardElChecks.addEventListener('click', (e)=>{
    if(!roundChecks || roundChecks.done || roundChecks.phase!==3) return;
    const sqEl = e.target.closest('.sq.movable');
    if(!sqEl) return;
    resolveKingMove(Number(sqEl.dataset.idx));
  });

  // 'x' flips the board -- purely a viewing preference, doesn't touch
  // roundChecks.defColor or anything the drill is actually testing.
  document.addEventListener('keydown', (e)=>{
    if(!roundChecks) return;
    if(!views['play-checks'] || !views['play-checks'].classList.contains('active')) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT') return;
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.key==='x' || e.key==='X'){
      e.preventDefault();
      roundChecks.flipped = !roundChecks.flipped;
      buildLabelsChecks(roundChecks.flipped);
      renderBoardChecks();
    }
  });

  wireDrag(boardElChecks, {
    canDragFrom: (idx)=> roundChecks && !roundChecks.done && roundChecks.phase===3
                      && idx===roundChecks.kingIdx,
    targetsFor: ()=> roundChecks.flights,
    onDrop: (from,to)=> resolveKingMove(to)
  });

  function startTimerChecks(){
    clearInterval(roundChecks.timerId);
    roundChecks.timeLeft = settingsChecks.time;
    clockElChecks.textContent = fmtTime(roundChecks.timeLeft);
    clockElChecks.classList.remove('low');
    roundChecks.timerId = setInterval(()=>{
      roundChecks.timeLeft--;
      clockElChecks.textContent = fmtTime(Math.max(0,roundChecks.timeLeft));
      if(roundChecks.timeLeft<=5) clockElChecks.classList.add('low');
      if(roundChecks.timeLeft<=0){
        clearInterval(roundChecks.timerId);
        finishChecks(null);
      }
    }, 1000);
  }

  function newRoundChecks(){
    if(roundChecks) clearInterval(roundChecks.timerId);
    clearAnnounce(announceElChecks, boardElChecks, announceTimerChecks);
    announceTimerChecks = null;
    roundNumChecks++;
    bannerChecks.style.display='none';
    document.getElementById('checks-result-answer').innerHTML='';
    submitChecks.disabled=false;
    clearChecks.disabled=false;
    clearMarksObj(marksChecks);

    const pos = pickChecksPosition();
    const {board, sideToMove} = boardFromFENChecks(pos.fen);
    roundChecks = {
      pos, board,
      defColor: sideToMove,
      flipped: sideToMove==='b',
      kingIdx: pos.king,
      checkers: pos.checkers.slice(),
      flights: pos.flights.slice(),
      safe: pos.safe,
      unsafe: pos.unsafe,
      phase: 1, done:false, chosen:null,
      timeLeft: settingsChecks.time, timerId:null
    };

    sideDotChecks.className = 'side-dot ' + roundChecks.defColor;
    hudModeChecks.textContent = SIDE_NAME[roundChecks.defColor].toUpperCase() + ' IN DOUBLE CHECK';
    hudRoundChecks.textContent = 'Round ' + roundNumChecks + ' \u00B7 ' +
      settingsChecks.difficulty[0].toUpperCase()+settingsChecks.difficulty.slice(1);

    buildLabelsChecks(roundChecks.flipped);
    setPhaseChecks(1);

    announceTimerChecks = showAnnounce(announceElChecks, announceTextChecks, boardElChecks,
      SIDE_NAME[roundChecks.defColor] + ' in double check', ()=>{
        announceTimerChecks = null;
        if(!views['play-checks'].classList.contains('active')) return;
        if(!roundChecks || roundChecks.done) return;
        playSound('check');
        startTimerChecks();
      });
  }

  // Minimal FEN reader for the pool — the drills that had one were retired.
  function boardFromFENChecks(fen){
    const [placement, sideToMove] = fen.split(' ');
    const board = new Array(64).fill(null);
    placement.split('/').forEach((row,i)=>{
      const rank = 7-i;
      let file=0;
      for(const ch of row){
        if(/[1-8]/.test(ch)){ file += Number(ch); }
        else {
          board[rcIdx(rank,file)] = { type:ch.toLowerCase(), color: ch===ch.toUpperCase()?'w':'b' };
          file++;
        }
      }
    });
    return { board, sideToMove };
  }

  function resolveKingMove(toIdx){
    if(!roundChecks || roundChecks.done) return;
    roundChecks.chosen = toIdx;
    const from = roundChecks.kingIdx;
    roundChecks.board = (function(){
      const n = roundChecks.board.slice();
      n[toIdx] = n[from]; n[from] = null; return n;
    })();
    playSound(roundChecks.pos.safe===toIdx ? 'move' : 'check');
    finishChecks(toIdx);
  }

  function finishChecks(chosen){
    if(!roundChecks || roundChecks.done) return;
    roundChecks.done = true;
    clearInterval(roundChecks.timerId);
    clearAnnounce(announceElChecks, boardElChecks, announceTimerChecks);
    announceTimerChecks = null;
    submitChecks.disabled = true;
    clearChecks.disabled = true;

    const sawChecks = roundChecks.phase>=2;
    const sawTraps  = roundChecks.phase>=3;
    const solved = sawTraps && chosen===roundChecks.safe;

    clearMarksObj(marksChecks);
    renderBoardChecks();

    // Reveal: the checkers you had to see, then what each flight square runs
    // into. The refuting check is drawn as an arrow so the reason is visible,
    // not just asserted.
    roundChecks.checkers.forEach(cIdx=>{
      const el = boardElChecks.querySelector('[data-idx="'+cIdx+'"]');
      if(el) el.classList.add(sawChecks ? 'checker-found' : 'checker-missed');
    });
    roundChecks.flights.forEach(f=>{
      if(f===roundChecks.chosen && f!==roundChecks.safe) return;
      const el = boardElChecks.querySelector('[data-idx="'+f+'"]');
      if(el && f!==roundChecks.kingIdx) el.classList.add(f===roundChecks.safe ? 'flight-safe' : 'flight-unsafe');
    });
    if(chosen!=null){
      const el = boardElChecks.querySelector('[data-idx="'+chosen+'"]');
      if(el) el.classList.add(chosen===roundChecks.safe ? 'flight-safe' : 'flight-unsafe');
    }
    // If they walked into a check, show the move that punishes it.
    if(chosen!=null && chosen!==roundChecks.safe){
      const u = roundChecks.unsafe.find(x=>x.to===chosen);
      if(u){
        marksChecks.arrows.push({from:u.by, to:u.at, color:'#e5534b'});
        renderMarks(boardElChecks, arrowSvgChecks, marksChecks, roundChecks.board);
      }
    }

    statsChecks.rounds++;
    if(solved){ statsChecks.solved++; statsChecks.streak++; statsChecks.best=Math.max(statsChecks.best,statsChecks.streak); playSolvedSound(); }
    else statsChecks.streak = 0;
    refreshStatsChecks();

    // Deliberately NOT setPhaseChecks here: that re-renders the board and
    // clears the marks, which would wipe the reveal painted just above.
    submitChecks.style.display = 'none';
    clearChecks.style.display = 'none';
    selCountChecks.textContent = 'Round over';
    phase1El.classList.toggle('is-done', sawChecks); phase1El.classList.toggle('is-live', false);
    phase2El.classList.toggle('is-done', sawTraps);  phase2El.classList.toggle('is-live', false);
    phase3El.classList.toggle('is-done', solved);    phase3El.classList.toggle('is-live', false);

    bannerChecks.style.display='flex';
    document.getElementById('checks-result-line').textContent =
      solved ? 'Attack over'
             : (!sawChecks ? 'Missed a check'
             : (!sawTraps ? 'Misread the escapes' : 'Still under fire'));
    const timeUsed = settingsChecks.time - Math.max(roundChecks.timeLeft,0);
    document.getElementById('checks-result-sub').textContent =
      [ (chosen==null ? 'no move played' : 'King to ' + idxToAlg(chosen)),
        timeUsed + 's used' ].join(' \u00B7 ');

    const safeAlg = idxToAlg(roundChecks.safe);
    document.getElementById('checks-result-answer').innerHTML = !sawChecks
      ? 'Both checkers are ringed \u2014 in a double check nothing can block, so the king had to move to <b>'+safeAlg+'</b>.'
      : (!sawTraps
          ? 'Every square in red still runs into a check. Only <b>'+safeAlg+'</b> ends the attack.'
          : (solved
              ? 'After <b>'+safeAlg+'</b> the attacker has no check left. The attack is over.'
              : 'Only <b>'+safeAlg+'</b> ends it \u2014 the red arrow is the check that keeps you under fire.'));
  }

  submitChecks.addEventListener('click', ()=>{
    if(!roundChecks || roundChecks.done || roundChecks.phase>2) return;
    if(arrowsExactlyRight()) setPhaseChecks(roundChecks.phase+1);
    else finishChecks(null);
  });
  clearChecks.addEventListener('click', ()=>{
    if(!roundChecks || roundChecks.done) return;
    clearMarksObj(marksChecks);
    onArrowsChanged();
  });
  onLeavePlay(()=>{
    if(roundChecks) clearInterval(roundChecks.timerId);
    clearAnnounce(announceElChecks, boardElChecks, announceTimerChecks);
    announceTimerChecks = null;
  });

  document.getElementById('checks-next-round').addEventListener('click', newRoundChecks);
  document.getElementById('start-checks-drill').addEventListener('click', ()=>{
    roundNumChecks = 0;
    statsChecks.rounds=0; statsChecks.solved=0; statsChecks.streak=0; statsChecks.best=0;
    refreshStatsChecks();
    showView('play-checks');
    newRoundChecks();
  });

