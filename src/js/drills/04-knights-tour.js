  /* ================= DRILL 04: KNIGHT'S TOUR ================= */
  /* A bare board with a single knight. Target-square mode asks for the
     board-optimal route (found by BFS over the knight-move graph); World
     tour just asks for full coverage, revisits allowed. No countdown here —
     the challenge is move count, not the clock, so the on-screen clock
     counts up as an informational stopwatch instead. */
  views['setup-knight'] = document.getElementById('view-setup-knight');
  views['play-knight'] = document.getElementById('view-play-knight');
  document.getElementById('card-knight').addEventListener('click', ()=> showView('setup-knight'));

  const settings4 = { mode:'target', difficulty:'medium' };
  const knightDiffField = document.getElementById('knight-diff-field');
  const knightModeHint = document.getElementById('knight-mode-hint');

  document.getElementById('knight-mode-row').querySelectorAll('.toggle').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.getElementById('knight-mode-row').querySelectorAll('.toggle').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      settings4.mode = btn.dataset.val;
      const isTarget = settings4.mode==='target';
      knightDiffField.style.display = isTarget ? '' : 'none';
      knightModeHint.textContent = isTarget
        ? 'Reach the marked square in the fewest hops possible \u2014 the board tells you exactly how many.'
        : 'Visit every square at least once. Revisiting is fine and often unavoidable \u2014 there is no move limit.';
    });
  });
  wireToggleRow('knight-diff-row','difficulty',settings4);

  const stats4 = { rounds:0, successes:0, streak:0, best:0 };
  function refreshStats4(){
    document.getElementById('knight-stat-rounds').textContent = stats4.rounds;
    renderSolvedStat('knight-stat-acc', stats4.successes, stats4.rounds);
    document.getElementById('knight-stat-streak').textContent = stats4.streak;
    document.getElementById('knight-stat-best').textContent = stats4.best;
  }

  const KNIGHT_DIFF_BANDS = { easy:[1,2], medium:[3,4], hard:[5,6] };
  const KNIGHT_EVERYWHERE = new Array(64).fill({type:'n', color:'w'});

  function legalKnightMoves4(fromIdx){
    const [r,c] = idxRC(fromIdx);
    const out = [];
    KNIGHT_OFFSETS.forEach(([dr,dc])=>{
      const nr=r+dr, nc=c+dc;
      if(nr>=0 && nr<8 && nc>=0 && nc<8) out.push(rcIdx(nr,nc));
    });
    return out;
  }

  function minKnightMoves(from, to){
    if(from===to) return 0;
    const dist = new Array(64).fill(-1);
    dist[from]=0;
    const q=[from]; let qi=0;
    while(qi<q.length){
      const cur=q[qi++];
      for(const ni of legalKnightMoves4(cur)){
        if(dist[ni]===-1){
          dist[ni]=dist[cur]+1;
          if(ni===to) return dist[ni];
          q.push(ni);
        }
      }
    }
    return dist[to];
  }

  function shortestKnightPath(from, to){
    if(from===to) return [from];
    const parent = new Array(64).fill(-1);
    const dist = new Array(64).fill(-1);
    dist[from]=0;
    const q=[from]; let qi=0;
    while(qi<q.length){
      const cur=q[qi++];
      for(const ni of legalKnightMoves4(cur)){
        if(dist[ni]===-1){
          dist[ni]=dist[cur]+1;
          parent[ni]=cur;
          if(ni===to){
            const path=[to];
            let cur2=to;
            while(cur2!==from){ cur2=parent[cur2]; path.push(cur2); }
            return path.reverse();
          }
          q.push(ni);
        }
      }
    }
    return null;
  }

  function generateTargetRound4(difficulty){
    const band = KNIGHT_DIFF_BANDS[difficulty];
    let best=null;
    for(let attempt=0; attempt<400; attempt++){
      const start = randInt(64), target = randInt(64);
      if(start===target) continue;
      const minMoves = minKnightMoves(start, target);
      if(minMoves>=band[0] && minMoves<=band[1]) return {start, target, minMoves};
      const dist = Math.min(Math.abs(minMoves-band[0]), Math.abs(minMoves-band[1]));
      if(!best || dist<best.dist) best = {start, target, minMoves, dist};
    }
    return best;
  }

  const boardEl4 = document.getElementById('knight-board');
  const marks4 = newMarks();
  // The board as shown: just the knight, which is White's.
  marks4.pos = ()=>{
    const b = new Array(64).fill(null), k = round4.path[round4.path.length-1];
    if(k!=null) b[k] = { type:'n', color:'w' };
    return { board:b, turn:'w' };
  };
  const arrowSvg4 = makeArrowOverlay();
  const rankLabelsEl4 = document.getElementById('knight-rank-labels');
  const fileLabelsEl4 = document.getElementById('knight-file-labels');
  const clockEl4 = document.getElementById('knight-clock');
  const hudModeTextEl4 = document.getElementById('knight-hud-mode-text');
  const hudRoundEl4 = document.getElementById('knight-hud-round');
  const statusEl4 = document.getElementById('knight-status');
  const resultBanner4 = document.getElementById('knight-result-banner');
  const resultLine4 = document.getElementById('knight-result-line');
  const resultSub4 = document.getElementById('knight-result-sub');
  const undoBtn4 = document.getElementById('knight-undo');
  const giveupBtn4 = document.getElementById('knight-giveup');
  const announceEl4 = document.getElementById('knight-announce');
  const announceTextEl4 = document.getElementById('knight-announce-text');
  let announceTimer4 = null;

  function buildLabels4(flipped){
    rankLabelsEl4.innerHTML='';
    (flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0]).forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      rankLabelsEl4.appendChild(d);
    });
    fileLabelsEl4.innerHTML='';
    (flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7]).forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      fileLabelsEl4.appendChild(d);
    });
  }
  buildLabels4(false);

  let round4 = { mode:'target', start:0, targetIdx:null, minMoves:0, path:[0], locked:true, elapsed:0, timerId:null, selected:false, flipped:false };

  function renderBoard4(){
    boardEl4.innerHTML='';
    const knightIdx = round4.path[round4.path.length-1];
    const legal = (round4.locked || !round4.selected) ? [] : legalKnightMoves4(knightIdx);
    const visited = new Set(round4.path);
    const flipped4 = round4.flipped;
    const ranks4 = flipped4?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0];
    const files4 = flipped4?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
    for(const r of ranks4){
      for(const c of files4){
        const idx = rcIdx(r,c);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0) ? 'dark' : 'light');
        sq.dataset.idx = idx;
        if(idx===knightIdx){
          const wrap = document.createElement('span');
          wrap.className = 'piece-wrap';
          wrap.innerHTML = PIECE_SVG.wN;
          sq.appendChild(wrap);
          if(!round4.locked && !round4.announcing) sq.classList.add('draggable');
          if(round4.selected) sq.classList.add('picked');
        }
        if(round4.mode==='target' && idx===round4.targetIdx) sq.classList.add('knight-target');
        if(visited.has(idx) && idx!==knightIdx) sq.classList.add('knight-visited');
        if(legal.includes(idx)){ sq.classList.add('movable','move-dot'); }
        boardEl4.appendChild(sq);
      }
    }
    ccMarkPick(boardEl4);
    boardEl4.appendChild(arrowSvg4);
    renderMarks(boardEl4, arrowSvg4, marks4, KNIGHT_EVERYWHERE);
  }

  function updateStatus4(){
    const moveCount = round4.path.length-1;
    if(round4.mode==='target'){
      statusEl4.textContent = 'Move ' + moveCount + ' of ' + round4.minMoves;
    } else {
      statusEl4.textContent = new Set(round4.path).size + '/64 visited \u00B7 Move ' + moveCount;
    }
  }

  // wireDrag's own pointerdown listener MUST be registered before the
  // drill's below -- it reads e.target and the piece's live
  // getBoundingClientRect() to build the drag ghost, and the drill's own
  // handler calls renderBoard4() (a full innerHTML='' rebuild) the instant
  // a first press selects the knight. Same event, same element: listeners
  // fire in registration order, so if the drill's handler ran first, by
  // the time wireDrag's ran the original e.target square would already be
  // a detached, destroyed node -- boardEl.contains(sqEl) would fail and
  // wireDrag would silently bail out of starting a real drag altogether.
  // That is exactly what was happening here: the very first touch on the
  // knight after every move (the one that also selects it, since
  // round4.selected resets to false in makeMove4) could never actually
  // grab -- only a second press, once already selected and thus not
  // re-rendering, would. Puzzles and Play Online already call wireDrag
  // first for this same reason; this brings Knight's Tour in line with
  // them rather than inventing a new fix.
  wireDrag(boardEl4, {
    canDragFrom: (idx)=> !round4.locked && !round4.announcing
                      && idx===round4.path[round4.path.length-1],
    targetsFor: ()=> legalKnightMoves4(round4.path[round4.path.length-1]),
    onDrop: (from, to)=> makeMove4(to)
  });

  // Same press-time reveal as Puzzles/Online: dots show the instant the
  // knight is touched, on pointerdown, not once a click completes or a
  // drag clears wireDrag's slop threshold. The click handler only ever
  // commits a move onto a lit square, or deselects a re-press of the
  // already-selected knight (there's only ever one piece here, so no
  // "switch to a different piece" case to handle).
  let round4PreClickSelected = false;
  boardEl4.addEventListener('pointerdown', (e)=>{
    if(round4.locked || round4.announcing || e.button!==0) return;
    const sqEl = e.target.closest('.sq');
    if(!sqEl) return;
    const idx = Number(sqEl.dataset.idx);
    if(idx!==round4.path[round4.path.length-1]) return;
    round4PreClickSelected = round4.selected;
    if(!round4.selected){
      round4.selected = true;
      renderBoard4();
    }
  });

  boardEl4.addEventListener('click', (e)=>{
    if(round4.locked || round4.announcing) return;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const sqEl = under && under.closest ? under.closest('.sq') : null;
    if(!sqEl) return;
    const idx = Number(sqEl.dataset.idx);
    if(sqEl.classList.contains('movable')){
      makeMove4(idx);
      return;
    }
    if(idx===round4.path[round4.path.length-1] && round4PreClickSelected){
      round4.selected = false;
      renderBoard4();
    }
  });

  wireAnnotations(
    boardEl4,
    ()=>marks4,
    ()=> renderMarks(boardEl4, arrowSvg4, marks4, KNIGHT_EVERYWHERE)
  );

  function makeMove4(idx){
    round4.selected = false;
    playSound('move');
    const from = round4.path[round4.path.length-1];
    round4.path.push(idx);
    animatePieceMove(boardEl4, from, idx, renderBoard4);
    updateStatus4();
    checkEnd4();
  }

  function checkEnd4(){
    const knightIdx = round4.path[round4.path.length-1];
    const moveCount = round4.path.length-1;
    if(round4.mode==='target'){
      if(knightIdx===round4.targetIdx) finishRound4(true);
      else if(moveCount>=round4.minMoves) finishRound4(false);
    } else {
      if(new Set(round4.path).size>=64) finishRound4(true);
    }
  }

  function undo4(){
    if(round4.locked || round4.announcing || round4.path.length<=1) return;
    round4.path.pop();
    renderBoard4();
    updateStatus4();
  }

  function startStopwatch4(){
    clearInterval(round4.timerId);
    round4.elapsed = 0;
    clockEl4.textContent = fmtTime(0);
    round4.timerId = setInterval(()=>{
      round4.elapsed++;
      clockEl4.textContent = fmtTime(round4.elapsed);
    }, 1000);
  }

  let roundNum4 = 0;

  function newRound4(){
    // See newRound()'s comment — clear the outgoing round's stopwatch
    // interval before round4 is reassigned below, or it leaks and the
    // elapsed time on later rounds runs faster than real time.
    clearInterval(round4.timerId);
    clearAnnounce(announceEl4, boardEl4, announceTimer4);
    announceTimer4 = null;
    roundNum4++;
    resultBanner4.style.display='none';
    // Re-enabled when the call-out clears, together with the stopwatch.
    undoBtn4.disabled=true;
    giveupBtn4.disabled=true;
    clearMarksObj(marks4);

    if(settings4.mode==='target'){
      const gen = generateTargetRound4(settings4.difficulty);
      round4 = { mode:'target', start:gen.start, targetIdx:gen.target, minMoves:gen.minMoves, path:[gen.start], locked:false, elapsed:0, timerId:null, selected:false, flipped:false };
      hudModeTextEl4.textContent = 'REACH THE TARGET';
      hudRoundEl4.textContent = 'Land on ' + idxToAlg(gen.target) + ' in ' + gen.minMoves + ' move' + (gen.minMoves===1?'':'s') + ' \u00B7 Round ' + roundNum4 + ' \u00B7 ' + settings4.difficulty[0].toUpperCase()+settings4.difficulty.slice(1);
    } else {
      const start = randInt(64);
      round4 = { mode:'world', start, targetIdx:null, minMoves:63, path:[start], locked:false, elapsed:0, timerId:null, selected:false, flipped:false };
      hudModeTextEl4.textContent = 'VISIT EVERY SQUARE';
      hudRoundEl4.textContent = 'Starting on ' + idxToAlg(start) + ' \u00B7 Round ' + roundNum4;
    }

    buildLabels4(false);
    round4.announcing = true;
    updateStatus4();
    renderBoard4();

    // Call out the goal before the stopwatch starts: the target square in
    // target mode, the objective itself on a world tour.
    const announceText = round4.mode==='target'
      ? idxToAlg(round4.targetIdx) + ' \u2014 ' + round4.minMoves +
        (round4.minMoves===1 ? ' move' : ' moves')
      : 'All 64 squares';
    announceTimer4 = showAnnounce(announceEl4, announceTextEl4, boardEl4, announceText, ()=>{
      announceTimer4 = null;
      // The player may have backed out of the view during the call-out.
      if(!views['play-knight'].classList.contains('active')) return;
      round4.announcing = false;
      undoBtn4.disabled=false;
      giveupBtn4.disabled=false;
      // The board was drawn while the call-out was still up, so the knight's
      // square never got its draggable state — without this redraw there is no
      // grab cursor, and touch-action never opts the square out of scrolling,
      // which makes the piece impossible to drag on a phone.
      renderBoard4();
      playSound('move');
      startStopwatch4();
    });
  }

  function finishRound4(success){
    if(round4.locked) return;
    round4.locked = true;
    clearInterval(round4.timerId);
    undoBtn4.disabled = true;
    giveupBtn4.disabled = true;
    // The round is over, so redraw: renderBoard4 keys the legal-move dots and
    // the draggable state off round4.locked, and without this they linger on
    // a finished board as if there were still moves to make.
    renderBoard4();

    const moveCount = round4.path.length-1;
    if(success) playSolvedSound();
    stats4.rounds++;
    if(success){ stats4.successes++; stats4.streak++; stats4.best=Math.max(stats4.best,stats4.streak); }
    else { stats4.streak = 0; }
    refreshStats4();

    resultBanner4.style.display='flex';
    if(round4.mode==='target'){
      if(success){
        resultLine4.textContent = 'Solved it';
        resultSub4.textContent = 'Landed on ' + idxToAlg(round4.targetIdx) + ' in the minimum ' + moveCount + ' move' + (moveCount===1?'':'s') + ' \u00B7 ' + round4.elapsed + 's on the clock';
      } else {
        resultLine4.textContent = 'Out of moves';
        clearMarksObj(marks4);
        const path = shortestKnightPath(round4.start, round4.targetIdx) || [];
        for(let i=0;i<path.length-1;i++){
          marks4.arrows.push({from:path[i], to:path[i+1], color:'#2ecc71'});
        }
        renderMarks(boardEl4, arrowSvg4, marks4, KNIGHT_EVERYWHERE);
        resultSub4.textContent = 'Needed ' + round4.minMoves + ', used ' + moveCount + ' without landing on ' + idxToAlg(round4.targetIdx) + ' \u00B7 one optimal route is shown';
      }
    } else {
      const visitedCount = new Set(round4.path).size;
      if(success){
        resultLine4.textContent = 'Full tour';
        resultSub4.textContent = 'Visited all 64 squares in ' + moveCount + ' moves \u00B7 ' + round4.elapsed + 's on the clock';
      } else {
        resultLine4.textContent = 'Gave up';
        resultSub4.textContent = visitedCount + '/64 squares visited in ' + moveCount + ' moves before stopping';
      }
    }
  }

  onLeavePlay(()=>{ clearInterval(round4.timerId);
                    clearAnnounce(announceEl4, boardEl4, announceTimer4);
                    announceTimer4 = null; });
  undoBtn4.addEventListener('click', undo4);
  giveupBtn4.addEventListener('click', ()=> finishRound4(false));
  document.addEventListener('keydown', (e)=>{
    if(round4.locked || round4.announcing) return;
    if(!views['play-knight'].classList.contains('active')) return;
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.key==='x' || e.key==='X'){
      e.preventDefault();
      round4.flipped = !round4.flipped;
      buildLabels4(round4.flipped);
      renderBoard4();
    }
  });
  document.getElementById('knight-next-round').addEventListener('click', newRound4);
  document.getElementById('start-knight-drill').addEventListener('click', ()=>{
    roundNum4 = 0;
    stats4.rounds=0; stats4.successes=0; stats4.streak=0; stats4.best=0;
    refreshStats4();
    showView('play-knight');
    newRound4();
  });

