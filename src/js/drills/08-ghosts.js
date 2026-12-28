  /* ================= DRILL 08: GHOSTS! (arcade) ================= */
  /* A go/no-go trainer, not a puzzle. A position flashes; the player has one
     button (THREAT) and one non-action (do nothing = call it a ghost). Real
     threats and ghosts are built to share the same surface shape -- a fork
     the knight can't reach, a fork it CAN reach but that doesn't touch the
     king (so the opponent gets a free move to save the better piece and it
     was never urgent), a pin-shaped alignment that's actually blocked or
     already defended. The skill under training is "does this deserve a
     calculation," not "can I calculate it."

     Every generator below is checked against an independent oracle before
     it can return a round -- king and filler-pawn placement happen after
     the core geometry is chosen, and without the gate a coincidentally
     placed king can turn an intended ghost into an accidental real threat
     the earlier steps never accounted for (this shipped with two live bugs
     of exactly that shape until a 4000-trial Node harness against a
     from-scratch board re-scan caught both). Ships with three packs: Fork
     Fever (knight forks), Loose Cargo (hanging vs. defended pieces), and
     Sniper (bishop/rook/queen lines). Royal Alarm, Back Door, Shadow Pin
     and Check Loop -- the packs that need real mate/perpetual-check
     verification rather than pure geometry -- are a follow-up. */

  function ghostChebDist(a,b){
    const [ar,ac]=idxRC(a), [br,bc]=idxRC(b);
    return Math.max(Math.abs(ar-br), Math.abs(ac-bc));
  }
  function knightSquaresAttacking(target){
    const [tr,tc] = idxRC(target);
    const out=[];
    for(const [dr,dc] of KNIGHT_OFFSETS){
      const r=tr+dr, c=tc+dc;
      if(r>=0 && r<8 && c>=0 && c<8) out.push(rcIdx(r,c));
    }
    return out;
  }
  // A random empty square far from a set of "hot" squares, for parking an
  // uninvolved king or filler piece without touching the puzzle's geometry.
  function ghostRandSquareAway(board, hotSquares, minDist){
    for(let tries=0; tries<200; tries++){
      const s = randInt(64);
      if(board[s]) continue;
      if(hotSquares.some(h=>ghostChebDist(s,h)<minDist)) continue;
      return s;
    }
    return null;
  }
  function ghostSprinkleFillerPawns(board, count, hotSquares, minDist){
    for(let i=0;i<count;i++){
      const s = ghostRandSquareAway(board, hotSquares, minDist);
      if(s===null) continue;
      const [r] = idxRC(s);
      if(r===0 || r===7) continue;
      board[s] = { type:'p', color: Math.random()<0.5?'w':'b' };
    }
  }

  // Independent ground truth, scanning fresh from the final board rather
  // than trusting the generator's own bookkeeping of which square was
  // meant to be the fork square.
  function ghostForkOracle(board, attackColor){
    const defColor = opp(attackColor);
    const knights = [];
    for(let i=0;i<64;i++){ const p=board[i]; if(p&&p.type==='n'&&p.color===attackColor) knights.push(i); }
    if(knights.length!==1) return null;
    const N = knights[0];
    const dk = findKing(board, defColor);
    if(dk<0) return null;
    const victims = [];
    for(let i=0;i<64;i++){ const p=board[i]; if(p&&p.color===defColor&&p.type!=='k'&&p.type!=='p') victims.push(i); }
    const reachable = knightSquaresAttacking(N).filter(F=>!board[F]);
    let isRealThreat=false, isNonforcingFork=false;
    for(const F of reachable){
      const hits = knightSquaresAttacking(F);
      const targetsHit = [];
      if(hits.includes(dk)) targetsHit.push(dk);
      for(const v of victims) if(hits.includes(v)) targetsHit.push(v);
      if(targetsHit.length>=2){
        if(targetsHit.includes(dk)) isRealThreat=true;
        else isNonforcingFork=true;
      }
    }
    return { isRealThreat, isNonforcingFork };
  }

  /* ---- Fork Fever ----
     v1/v2 are the two "victims" belonging to defColor. When v1 is the king,
     landing on the fork square F is automatically check (knight checks
     can't be blocked) -- that's what makes a royal fork forcing/real. When
     neither victim is the king, F merely attacks two pieces with no forced
     reply, so even a knight that can truly reach it is a "you have time"
     ghost, not an alarm. */
  function genGhostFork(attackColor){
    const defColor = opp(attackColor);
    const wantThreat = Math.random() < 0.5;
    const ghostType = wantThreat ? null : (Math.random()<0.5 ? 'unreachable' : 'nonforcing');
    const wantRoyal = wantThreat ? true : (ghostType==='nonforcing' ? false : Math.random()<0.5);

    for(let attempt=0; attempt<150; attempt++){
      const board = new Array(64).fill(null);
      const v1 = randInt(64), v2 = randInt(64);
      if(v1===v2) continue;
      if(ghostChebDist(v1,v2)<2) continue;

      const forkSquares = knightSquaresAttacking(v1).filter(s=>
        knightSquaresAttacking(v2).includes(s) && s!==v1 && s!==v2);
      if(forkSquares.length===0) continue;
      const F = forkSquares[randInt(forkSquares.length)];

      board[v1] = wantRoyal ? { type:'k', color:defColor } : { type:'q', color:defColor };
      board[v2] = { type: wantRoyal ? 'q' : 'r', color:defColor };
      const hot = [v1, v2, F];

      let N = null, isThreat, sourceSq = null;
      if(wantThreat || ghostType==='nonforcing'){
        const candidates = knightSquaresAttacking(F).filter(n=> !board[n] && n!==v1 && n!==v2);
        if(!candidates.length) continue;
        N = candidates[randInt(candidates.length)];
        isThreat = wantThreat;
        if(wantThreat) sourceSq = F;
      } else { // unreachable
        const onlyV1 = knightSquaresAttacking(v1).filter(s=>
          !knightSquaresAttacking(v2).includes(s) && s!==F && !board[s] && s!==v1 && s!==v2);
        const onlyV2 = knightSquaresAttacking(v2).filter(s=>
          !knightSquaresAttacking(v1).includes(s) && s!==F && !board[s] && s!==v1 && s!==v2);
        const pool = onlyV1.length ? onlyV1 : onlyV2;
        if(!pool.length) continue;
        N = pool[randInt(pool.length)];
        isThreat = false;
      }
      board[N] = { type:'n', color:attackColor };
      hot.push(N);

      if(!wantRoyal){
        const dk = ghostRandSquareAway(board, hot, 3);
        if(dk===null) continue;
        board[dk] = { type:'k', color:defColor };
        hot.push(dk);
      }
      const ak = ghostRandSquareAway(board, hot, 3);
      if(ak===null) continue;
      board[ak] = { type:'k', color:attackColor };
      hot.push(ak);

      ghostSprinkleFillerPawns(board, 2+randInt(3), hot, 2);

      const check = ghostForkOracle(board, attackColor);
      if(!check) continue;
      const agrees = isThreat ? check.isRealThreat===true : check.isRealThreat===false;
      if(!agrees) continue;

      return { board, isThreat, sourceSq, pack:'fork', moveColor:attackColor };
    }
    return null;
  }

  /* ---- Loose Cargo ----
     Reuses tryGenerate's realistic scatter directly -- the ground truth is
     just attacker/defender counts, already mechanical. */
  function ghostAttackedSafety(board){
    const hanging=[], safe=[];
    for(let i=0;i<64;i++){
      const p=board[i];
      if(!p || p.type==='k') continue;
      const attackers = attackersOf(board, i, opp(p.color)).length;
      if(attackers===0) continue;
      const defenders = attackersOf(board, i, p.color).length;
      (defenders>0 ? safe : hanging).push(i);
    }
    return {hanging, safe};
  }
  function genGhostCargo(){
    for(let attempt=0; attempt<60; attempt++){
      const board = tryGenerate(DIFF_BANDS.medium);
      const wk=findKing(board,'w'), bk=findKing(board,'b');
      if(wk<0||bk<0) continue;
      if(attackersOf(board,wk,'b').length>0 || attackersOf(board,bk,'w').length>0) continue;
      const {hanging, safe} = ghostAttackedSafety(board);
      const wantThreat = Math.random()<0.5;
      if(wantThreat){
        if(!hanging.length) continue;
        const sq = hanging[randInt(hanging.length)];
        return { board, isThreat:true, sourceSq: sq, pack:'cargo', moveColor: opp(board[sq].color) };
      } else {
        if(!safe.length) continue;
        const sq = safe[randInt(safe.length)];
        return { board, isThreat:false, sourceSq: sq, pack:'cargo', moveColor: opp(board[sq].color) };
      }
    }
    return null;
  }

  /* ---- Sniper ---- */
  function ghostSameRankOrFile(a,b){ const [ar,ac]=idxRC(a), [br,bc]=idxRC(b); return (ar===br || ac===bc); }
  function ghostSameDiagonal(a,b){ const [ar,ac]=idxRC(a), [br,bc]=idxRC(b); return Math.abs(ar-br)===Math.abs(ac-bc); }
  function ghostSquaresBetween(a,b){
    const [ar,ac]=idxRC(a), [br,bc]=idxRC(b);
    const dr = Math.sign(br-ar), dc = Math.sign(bc-ac);
    const dist = Math.max(Math.abs(br-ar), Math.abs(bc-ac));
    const out=[];
    for(let i=1;i<dist;i++) out.push(rcIdx(ar+dr*i, ac+dc*i));
    return out;
  }
  function genGhostSniper(attackColor){
    const defColor = opp(attackColor);
    const pieceType = ['b','r','q'][randInt(3)];
    const alignFn = pieceType==='b' ? ghostSameDiagonal : pieceType==='r' ? ghostSameRankOrFile
                   : (a,b)=> ghostSameDiagonal(a,b) || ghostSameRankOrFile(a,b);
    const wantThreat = Math.random()<0.5;
    const ghostTypes = pieceType==='b' ? ['blocked','defended','offdiag'] : ['blocked','defended'];
    const ghostType = wantThreat ? null : ghostTypes[randInt(ghostTypes.length)];

    for(let attempt=0; attempt<150; attempt++){
      const A = randInt(64);
      let T;
      if(ghostType==='offdiag'){
        const [ar,ac]=idxRC(A);
        const dr = randInt(5)-2, dc = randInt(5)-2;
        if(dr===0 && dc===0) continue;
        const r=ar+dr, c=ac+dc;
        if(r<0||r>7||c<0||c>7) continue;
        T = rcIdx(r,c);
        if(ghostSameDiagonal(A,T)) continue;
        if(Math.abs(Math.abs(dr)-Math.abs(dc))>1) continue;
      } else {
        const candidates=[];
        for(let s=0;s<64;s++){ if(s!==A && alignFn(A,s)) candidates.push(s); }
        if(!candidates.length) continue;
        T = candidates[randInt(candidates.length)];
        if(ghostType==='blocked' && ghostSquaresBetween(A,T).length===0) continue;
      }

      const board = new Array(64).fill(null);
      board[A] = { type:pieceType, color:attackColor };
      board[T] = { type:'q', color:defColor };
      const between = ghostType==='offdiag' ? [] : ghostSquaresBetween(A,T);
      const hot = [A, T, ...between];
      let sourceSq = null, isThreat;

      if(wantThreat){
        isThreat = true; sourceSq = A;
      } else if(ghostType==='blocked'){
        const blockSq = between[randInt(between.length)];
        board[blockSq] = { type:'p', color: Math.random()<0.5?attackColor:defColor };
        isThreat = false;
      } else if(ghostType==='defended'){
        let placed=false;
        for(let tries=0; tries<40 && !placed; tries++){
          const [tr,tc]=idxRC(T);
          const dr=randInt(3)-1, dc=randInt(3)-1;
          if(dr===0&&dc===0) continue;
          const r=tr+dr, c=tc+dc;
          if(r<0||r>7||c<0||c>7) continue;
          const s = rcIdx(r,c);
          if(board[s]) continue;
          if(between.includes(s)) continue;
          board[s] = { type:'r', color:defColor };
          if(attacksSquare(board, s, board[s], T)){ hot.push(s); placed=true; }
          else board[s]=null;
        }
        if(!placed) continue;
        isThreat = false;
      } else {
        isThreat = false;
      }

      const defKingSq = ghostRandSquareAway(board, hot, 3);
      if(defKingSq===null) continue;
      board[defKingSq] = { type:'k', color:defColor };
      hot.push(defKingSq);
      const atkKingSq = ghostRandSquareAway(board, hot, 3);
      if(atkKingSq===null) continue;
      board[atkKingSq] = { type:'k', color:attackColor };
      hot.push(atkKingSq);

      ghostSprinkleFillerPawns(board, 2+randInt(3), hot, 2);

      const reallyReaches = attacksSquare(board, A, board[A], T);
      const defended = attackersOf(board, T, defColor).length>0;
      const agrees = isThreat ? (reallyReaches && !defended) : !(reallyReaches && !defended);
      if(!agrees) continue;

      return { board, isThreat, sourceSq, pack:'sniper', moveColor:attackColor };
    }
    return null;
  }

  const GHOST_GENERATORS = {
    fork:   ()=> genGhostFork(Math.random()<0.5?'w':'b'),
    cargo:  ()=> genGhostCargo(),
    sniper: ()=> genGhostSniper(Math.random()<0.5?'w':'b')
  };

  views['setup-ghosts'] = document.getElementById('view-setup-ghosts');
  views['play-ghosts'] = document.getElementById('view-play-ghosts');
  document.getElementById('card-ghosts').addEventListener('click', ()=> showView('setup-ghosts'));

  const GHOSTS_MAX_LIVES = 3;
  const GHOSTS_BEST_KEY = 'wavyChessPrepGhostsBest';
  const settingsGhosts = { packs:['fork','cargo','sniper'], time:1.4 };
  wireMultiToggleRow('ghosts-pack-row','packs',settingsGhosts);
  wireCustomClock('ghosts-pace-row','ghosts-pace-custom',settingsGhosts);

  const boardElGh = document.getElementById('ghosts-board');
  const rankLabelsGh = document.getElementById('ghosts-rank-labels');
  const fileLabelsGh = document.getElementById('ghosts-file-labels');
  const timerFillGh = document.getElementById('ghosts-timer');
  const promptGh = document.getElementById('ghosts-prompt');
  const popGh = document.getElementById('ghosts-pop');
  const livesElGh = document.getElementById('ghosts-lives');
  const bannerGh = document.getElementById('ghosts-result-banner');
  const arcadeBarGh = document.getElementById('ghosts-arcade-bar');
  const announceElGh = document.getElementById('ghosts-announce');
  const announceTextGh = document.getElementById('ghosts-announce-text');
  const threatBtnGh = document.getElementById('ghosts-threat-btn');
  const marksGh = newMarks();
  // Profiles read the board as SHOWN (renderBoardGh), never posGh.board,
  // which is kept while the board is blank: a Strategic walk on it would
  // give away the hidden pieces. The side to move is not shown either
  // (only round one's call-out names it), so an arrow from an empty square
  // starts as White's.
  let shownGh = null;
  marksGh.pos = ()=> ({ board:shownGh || [], turn:'w' });
  const arrowSvgGh = makeArrowOverlay();

  let runGh = null, posGh = null, rafGh = null, timeoutGh = null, announceTimerGh = null;

  function buildLabelsGh(flipped){
    rankLabelsGh.innerHTML='';
    (flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0]).forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      rankLabelsGh.appendChild(d);
    });
    fileLabelsGh.innerHTML='';
    (flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7]).forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      fileLabelsGh.appendChild(d);
    });
  }
  buildLabelsGh(false);

  function renderBoardGh(board){
    shownGh = board;
    boardElGh.innerHTML='';
    const flipped = runGh && runGh.flipped;
    const ranksGh = flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0];
    const filesGh = flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
    for(const r of ranksGh){
      for(const c of filesGh){
        const idx = rcIdx(r,c);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0)?'dark':'light');
        sq.dataset.idx = idx;
        const piece = board[idx];
        if(piece){
          const wrap = document.createElement('span');
          wrap.className = 'piece-wrap';
          wrap.innerHTML = PIECE_SVG[piece.color+piece.type.toUpperCase()];
          sq.appendChild(wrap);
        }
        boardElGh.appendChild(sq);
      }
    }
    boardElGh.appendChild(arrowSvgGh);
    renderMarks(boardElGh, arrowSvgGh, marksGh, board);
  }
  wireAnnotations(
    boardElGh,
    ()=>marksGh,
    ()=> renderMarks(boardElGh, arrowSvgGh, marksGh, posGh?posGh.board:null)
  );
  function clearBoardGh(){ clearMarksObj(marksGh); boardElGh.innerHTML=''; renderBoardGh(new Array(64).fill(null)); }

  function refreshHudGh(){
    document.getElementById('ghosts-score').textContent = runGh.score;
    const comboEl = document.getElementById('ghosts-combo');
    comboEl.textContent = '\u00D7' + ghostMultiplier();
    comboEl.classList.toggle('combo-hot', runGh.combo>=3);
    document.getElementById('ghosts-bestcombo').textContent = runGh.bestCombo;
    document.getElementById('ghosts-solved').textContent = runGh.solved;
    livesElGh.innerHTML='';
    for(let i=0;i<GHOSTS_MAX_LIVES;i++){
      const s=document.createElement('span');
      s.className='life'+(i<runGh.lives?' on':'');
      s.textContent='\u2665';
      livesElGh.appendChild(s);
    }
  }
  function ghostMultiplier(){ return runGh.combo>=5 ? 2 : 1; }
  function ghostWindowMs(){
    const paceMs = settingsGhosts.time*1000;
    return Math.max(500, paceMs - Math.min(paceMs-500, runGh.combo*90));
  }

  function popGhText(text, bad){
    popGh.textContent = text;
    popGh.classList.toggle('bad', !!bad);
    popGh.classList.remove('show');
    void popGh.offsetWidth;
    popGh.classList.add('show');
  }

  function stopClockGh(){
    if(rafGh){ cancelAnimationFrame(rafGh); rafGh=null; }
    if(timeoutGh){ clearTimeout(timeoutGh); timeoutGh=null; }
    clearAnnounce(announceElGh, boardElGh, announceTimerGh);
    announceTimerGh = null;
  }

  function startClockGh(total, onExpire){
    if(rafGh){ cancelAnimationFrame(rafGh); rafGh=null; }
    if(timeoutGh){ clearTimeout(timeoutGh); timeoutGh=null; }
    const deadline = performance.now() + total;
    timerFillGh.className='timer-fill';
    timerFillGh.style.transform='scaleX(1)';
    timeoutGh = setTimeout(onExpire, total);
    const paint = ()=>{
      if(!posGh || posGh.phase==='resolve'){ rafGh=null; return; }
      const frac = Math.max(0, (deadline - performance.now())/total);
      timerFillGh.style.transform = 'scaleX('+frac+')';
      timerFillGh.className = 'timer-fill' + (frac<0.25?' danger':(frac<0.5?' warn':''));
      rafGh = requestAnimationFrame(paint);
    };
    rafGh = requestAnimationFrame(paint);
  }

  function nextGhostRound(preGenerated){
    threatBtnGh.disabled = false;
    clearBoardGh();
    promptGh.textContent = 'Danger, or nothing?';
    let round = preGenerated;
    if(!round){
      const pool = settingsGhosts.packs.length ? settingsGhosts.packs : ['fork','cargo','sniper'];
      const pack = pool[randInt(pool.length)];
      round = GHOST_GENERATORS[pack]();
    }
    if(!round){ nextGhostRound(); return; } // exceedingly rare; just redraw
    posGh = { ...round, phase:'blank', answered:false };

    setTimeout(()=>{
      if(!runGh || !runGh.live || posGh.answered) return;
      posGh.phase = 'flash';
      renderBoardGh(posGh.board);
      startClockGh(ghostWindowMs(), ()=> resolveGhostRound('no-action'));
    }, 170);
  }

  // reason is one of:
  //   'no-action'      -- window closed, THREAT was never pressed
  //   'flinch'          -- THREAT pressed on a ghost; nothing to point at
  //   'phase2-timeout'  -- THREAT pressed correctly, but the source click
  //                        window closed before one landed
  //   'phase2-click'    -- THREAT pressed correctly and a square was clicked
  // Kept as an explicit reason rather than inferring intent from the clicked
  // square alone: both "never pressed THREAT" and "pressed THREAT, then let
  // the follow-up click window expire" resolve with no square in hand, and
  // collapsing those into one code path let a genuinely unflagged threat get
  // silently scored as a correct catch.
  function resolveGhostRound(reason, clickedSourceSq){
    if(!posGh || posGh.answered) return;
    posGh.answered = true;
    posGh.phase = 'resolve';
    stopClockGh();
    threatBtnGh.disabled = true;
    // The phase-2 click listener is {once:true}, so it only self-removes if
    // it actually fires. A 'phase2-timeout' resolution means it never did,
    // and it would otherwise sit on the board waiting to fire on some
    // unrelated click in a future round.
    boardElGh.removeEventListener('click', onGhostSourceClick);

    let label, bad;

    if(reason==='no-action'){
      // Correct only if this really was a ghost -- a real threat that never
      // got flagged is a miss, not a pass.
      if(!posGh.isThreat){
        runGh.combo++; runGh.solved++;
        runGh.bestCombo = Math.max(runGh.bestCombo, runGh.combo);
        runGh.score += 80 * ghostMultiplier();
        label = runGh.combo>=5 ? 'LOCKED IN \u00D72' : 'CALM'; bad=false;
        playSound('move');
      } else {
        runGh.combo = 0; runGh.lives--;
        label = 'TOO SLOW'; bad=true;
        playSound('check');
        revealGhostSource();
      }
    } else if(reason==='flinch'){
      runGh.combo = 0; runGh.lives--;
      label = 'FLINCH'; bad=true;
      playSound('check');
    } else if(reason==='phase2-timeout'){
      // THREAT was correctly pressed on a real threat -- detection was
      // right, they just didn't land the follow-up click in time.
      runGh.combo++; runGh.solved++;
      runGh.bestCombo = Math.max(runGh.bestCombo, runGh.combo);
      runGh.score += 100 * ghostMultiplier();
      label = 'SPOTTED'; bad=false;
      playSound('move');
    } else { // 'phase2-click'
      const exact = clickedSourceSq===posGh.sourceSq;
      runGh.combo++; runGh.solved++;
      runGh.bestCombo = Math.max(runGh.bestCombo, runGh.combo);
      runGh.score += (exact?150:100) * ghostMultiplier();
      label = runGh.combo>=5 ? 'LOCKED IN \u00D72' : 'RADAR'; bad=false;
      playSound(exact ? 'checkmate' : 'move');
    }

    popGhText(label, bad);
    refreshHudGh();
    if(bad){
      boardElGh.classList.remove('flash-bad'); void boardElGh.offsetWidth;
      boardElGh.classList.add('flash-bad');
    } else {
      arcadeBarGh.classList.remove('flash-good'); void arcadeBarGh.offsetWidth;
      arcadeBarGh.classList.add('flash-good');
    }

    // A FLINCH costs extra time, not just a life -- false alarms are meant
    // to be the expensive mistake, not just a slower version of a miss.
    const delay = label==='FLINCH' ? 1100 : 650;
    setTimeout(()=>{
      if(!runGh || !runGh.live) return;
      if(runGh.lives<=0) endRunGh(null);
      else nextGhostRound();
    }, delay);
  }

  function revealGhostSource(){
    if(posGh.sourceSq==null) return;
    const el = boardElGh.querySelector('[data-idx="'+posGh.sourceSq+'"]');
    if(el) el.classList.add('mark-missed');
  }

  threatBtnGh.addEventListener('click', ()=>{
    if(!runGh || !runGh.live || !posGh || posGh.answered) return;
    if(posGh.phase!=='flash') return;
    threatBtnGh.disabled = true;
    stopClockGh();
    if(!posGh.isThreat){
      resolveGhostRound('flinch'); // no phase-2, nothing real to point at
      return;
    }
    posGh.phase = 'freeze';
    promptGh.textContent = 'Where?';
    startClockGh(700, ()=> resolveGhostRound('phase2-timeout'));
    boardElGh.addEventListener('click', onGhostSourceClick, { once:true });
  });

  function onGhostSourceClick(e){
    if(!posGh || posGh.answered || posGh.phase!=='freeze') return;
    const sqEl = e.target.closest('.sq');
    if(!sqEl) return;
    resolveGhostRound('phase2-click', Number(sqEl.dataset.idx));
  }

  document.addEventListener('keydown', (e)=>{
    if(!runGh || !runGh.live) return;
    if(!views['play-ghosts'].classList.contains('active')) return;
    if(e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.code==='Space' || e.key===' '){ e.preventDefault(); threatBtnGh.click(); }
    else if(e.key==='x' || e.key==='X'){
      e.preventDefault();
      runGh.flipped = !runGh.flipped;
      buildLabelsGh(runGh.flipped);
      renderBoardGh(posGh ? posGh.board : new Array(64).fill(null));
    }
  });

  onLeavePlay(()=>{
    if(runGh) runGh.live=false;
    stopClockGh();
    boardElGh.removeEventListener('click', onGhostSourceClick);
  });

  function endRunGh(message){
    stopClockGh();
    if(runGh) runGh.live = false;
    threatBtnGh.disabled = true;
    timerFillGh.style.transform='scaleX(0)';

    let best = 0;
    try{ best = Number(localStorage.getItem(GHOSTS_BEST_KEY)) || 0; }catch(err){}
    const isRecord = runGh && runGh.score > best;
    if(isRecord){ try{ localStorage.setItem(GHOSTS_BEST_KEY, String(runGh.score)); }catch(err){} }

    bannerGh.style.display='flex';
    document.getElementById('ghosts-result-line').textContent =
      message ? 'Run ended' : (isRecord ? 'New personal best' : 'Run over');
    document.getElementById('ghosts-result-sub').textContent = message ? message :
      ['Score ' + runGh.score, runGh.solved + ' spotted clean', 'best combo ' + runGh.bestCombo].join(' \u00B7 ');
    document.getElementById('ghosts-result-answer').innerHTML = message ? '' :
      (isRecord ? 'Previous best: <b>' + best + '</b>' : 'Personal best: <b>' + Math.max(best, runGh.score) + '</b>');
    if(isRecord) playSolvedSound(); else playLoseSound();
  }

  function startRunGh(){
    runGh = { score:0, combo:0, bestCombo:0, solved:0, lives:GHOSTS_MAX_LIVES, live:true, flipped:false };
    bannerGh.style.display='none';
    popGh.classList.remove('show');
    popGh.textContent = '';
    buildLabelsGh(false);
    clearBoardGh();
    refreshHudGh();
    promptGh.textContent = 'Get ready\u2026';

    // Generated up front so the "White to move" / "Black to move" flash
    // names the side that's actually about to appear, rather than the
    // opening flash and the first real round disagreeing with each other.
    const pool = settingsGhosts.packs.length ? settingsGhosts.packs : ['fork','cargo','sniper'];
    let firstRound = null;
    for(let tries=0; tries<5 && !firstRound; tries++){
      firstRound = GHOST_GENERATORS[pool[randInt(pool.length)]]();
    }
    const announceText = firstRound ? SIDE_NAME[firstRound.moveColor] + ' to move' : 'Watch closely';

    announceTimerGh = showAnnounce(announceElGh, announceTextGh, boardElGh, announceText, ()=>{
      announceTimerGh = null;
      if(!runGh || !runGh.live) return;
      nextGhostRound(firstRound);
    });
  }

  document.getElementById('start-ghosts-drill').addEventListener('click', ()=>{
    showView('play-ghosts');
    startRunGh();
  });
  document.getElementById('ghosts-again').addEventListener('click', startRunGh);

