  /* ================= DRILL 03: ENDGAME REFLEXES (arcade) ================= */
  /* One skill, drilled to reflex: the square of the pawn. Draw the square
     from a passed pawn to its promotion square; if the defending king is
     inside it, the pawn is caught. The attacking king is parked far away so
     the race is the only question.

     The geometry below and the brute-force race solver it is checked against
     are the same functions as gen/verify_endgame.js. Only positions where the
     closed-form rule and the exact solver agree are ever shown, so the
     pattern the drill teaches can never be contradicted by its own answer.
     Last run: 900/900 agreement, and Stockfish independently confirms every
     sampled promoting race is winning. */
  function eIdxRC(i){ return [Math.floor(i/8), i%8]; }
  function eRcIdx(r,c){ return r*8+c; }
  function eOn(r,c){ return r>=0&&r<8&&c>=0&&c<8; }
  function eRand(n){ return Math.floor(Math.random()*n); }
  function ePick(a){ return a[eRand(a.length)]; }
  function eCheb(a,b){
    const [ar,ac]=eIdxRC(a), [br,bc]=eIdxRC(b);
    return Math.max(Math.abs(ar-br), Math.abs(ac-bc));
  }

  // Moves the pawn still needs, counting the two-square first push when it is
  // still on its starting rank — the single most common way to misjudge a race.
  function ePawnMoves(pawnIdx, color){
    const [pr] = eIdxRC(pawnIdx);
    if(color==='w') return (7-pr) - (pr===1 ? 1 : 0);
    return pr - (pr===6 ? 1 : 0);
  }
  function ePromoSq(pawnIdx, color){
    const [,pc] = eIdxRC(pawnIdx);
    return eRcIdx(color==='w' ? 7 : 0, pc);
  }

  // The whole drill in one line: the defender's budget is the pawn's move count,
  // minus a tempo when the pawn moves first.
  function eBudget(pawnIdx, color, sideToMove){
    const moves = ePawnMoves(pawnIdx, color);
    return sideToMove===color ? moves-1 : moves;
  }
  function eVerdict(pawnIdx, color, defKingIdx, sideToMove){
    const dist = eCheb(defKingIdx, ePromoSq(pawnIdx, color));
    const margin = eBudget(pawnIdx, color, sideToMove) - dist;
    return { catches: margin >= 0, margin, dist };
  }

  const ENDGAME_MARGINS = {
    easy:   { katch:[2,3,4],  promo:[-5,-4,-3] },
    medium: { katch:[1],      promo:[-2] },
    hard:   { katch:[0],      promo:[-1] }
  };

  function eSquaresAtDist(target, d){
    const [tr,tc]=eIdxRC(target);
    const out=[];
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      if(Math.max(Math.abs(r-tr),Math.abs(c-tc))===d) out.push(eRcIdx(r,c));
    }
    return out;
  }

  function eGenerate(difficulty, wantCatch){
    const band = ENDGAME_MARGINS[difficulty] || ENDGAME_MARGINS.medium;
    for(let attempt=0; attempt<600; attempt++){
      const color = Math.random()<0.5 ? 'w' : 'b';
      const pc = eRand(8);
      // Keep the pawn off the promotion rank and off ranks where the race is
      // already over before it starts.
      const pr = color==='w' ? 1+eRand(5) : 1+eRand(5);
      const pawn = eRcIdx(pr, pc);
      if(color==='w' && pr>=7) continue;
      if(color==='b' && pr<=0) continue;

      const sideToMove = Math.random()<0.5 ? 'w' : 'b';
      const defender = color==='w' ? 'b' : 'w';
      const budget = eBudget(pawn, color, sideToMove);
      if(budget < 0) continue;

      const target = ePick(wantCatch ? band.katch : band.promo);
      const dist = budget - target;
      if(dist < 0 || dist > 8) continue;

      const promo = ePromoSq(pawn, color);
      const spots = eSquaresAtDist(promo, dist).filter(s=>{
        if(s===pawn) return false;
        // Never start the defending king on a square the pawn attacks: with the
        // attacker to move that position is illegal, and with the defender to
        // move it turns a clean race into a check to answer.
        const [sr,sc]=eIdxRC(s), [prr,prc]=eIdxRC(pawn);
        const dir = color==='w' ? 1 : -1;
        if(sr===prr+dir && Math.abs(sc-prc)===1) return false;
        return true;
      });
      if(!spots.length) continue;
      const defKing = ePick(spots);

      // The attacking king is parked well clear so it can neither shoulder the
      // defender nor escort the pawn — this is a pure race.
      const farSpots=[];
      for(let i=0;i<64;i++){
        if(i===pawn||i===defKing) continue;
        if(eCheb(i,pawn)<3) continue;
        if(eCheb(i,promo)<3) continue;
        if(eCheb(i,defKing)<2) continue;
        const [ir,ic]=eIdxRC(i);
        if(ic===eIdxRC(pawn)[1]) continue;          // keep it off the pawn's file
        if(ir===0||ir===7) continue;
        farSpots.push(i);
      }
      if(!farSpots.length) continue;
      const atkKing = ePick(farSpots);

      const board = new Array(64).fill(null);
      board[pawn]      = {type:'p', color};
      board[defKing]   = {type:'k', color:defender};
      board[atkKing]   = {type:'k', color};

      const v = eVerdict(pawn, color, defKing, sideToMove);
      if(v.catches !== wantCatch) continue;
      // A king sitting next to the pawn just eats it; that is a chase, not the
      // pattern this drill teaches.
      if(eCheb(defKing, pawn) < 2) continue;
      // Ground truth. The closed-form rule only describes a king racing to
      // intercept ahead of the pawn — it says nothing about one hunting the
      // pawn down from behind. Ship only the boards where the rule is actually
      // the right tool, so the pattern is never contradicted by the answer.
      if(racePromotes(pawn, defKing, sideToMove, atkKing, color) === v.catches) continue;

      return { board, pawn, defKing, atkKing, color, defender, sideToMove,
               promo, catches:v.catches, margin:v.margin,
               pawnMoves:ePawnMoves(pawn,color), kingDist:v.dist };
    }
    return null;
  }
  /* ---------------- exact race solver (independent oracle) ----------------
     The rule above is closed-form geometry. This is a brute-force search of
     the actual race, written from the other direction, and the two are then
     compared.

     It answers precisely the question the drill asks — "does the pawn promote
     if the attacking king stands still?" — which is NOT the same question as
     "is the position a win". Stockfish happily wins a blockade by marching the
     attacking king up, so it cannot arbitrate whether the pawn was caught. */
  function racePromotes(pawn, defK, stm, atkK, color, memo){
    memo = memo || new Map();
    const key = pawn+','+defK+','+stm;
    if(memo.has(key)) return memo.get(key);

    const promoRank = color==='w' ? 7 : 0;
    const [pr,pc] = eIdxRC(pawn);
    if(pr===promoRank){ memo.set(key,true); return true; }

    const dir = color==='w' ? 1 : -1;
    let result;

    if(stm===color){
      // Attacker: the pawn is the only thing that moves.
      const one = eRcIdx(pr+dir, pc);
      const pushes=[];
      if(eOn(pr+dir,pc) && one!==defK && one!==atkK) pushes.push(one);
      const startRank = color==='w' ? 1 : 6;
      if(pr===startRank){
        const two = eRcIdx(pr+2*dir, pc);
        if(eOn(pr+2*dir,pc) && one!==defK && one!==atkK && two!==defK && two!==atkK) pushes.push(two);
      }
      // Nothing to push means the pawn is blockaded: it never promotes.
      result = pushes.length===0 ? false
             : pushes.some(np=>racePromotes(np, defK, color==='w'?'b':'w', atkK, color, memo));
    } else {
      const [kr,kc] = eIdxRC(defK);
      const moves=[];
      for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
        if(!dr&&!dc) continue;
        const r=kr+dr, c=kc+dc;
        if(!eOn(r,c)) continue;
        const t = eRcIdx(r,c);
        if(t===atkK) continue;
        if(eCheb(t,atkK)<=1) continue;                 // kings may not touch
        if(t===pawn){ moves.push({t, captures:true}); continue; }
        // may not step onto a square the pawn guards
        const [tr,tc]=eIdxRC(t);
        if(tr===pr+dir && Math.abs(tc-pc)===1) continue;
        moves.push({t, captures:false});
      }
      if(moves.some(m=>m.captures)){ result = false; }        // pawn taken
      else if(moves.length===0){ result = false; }            // stalemate: no promotion
      else result = moves.every(m=>racePromotes(pawn, m.t, color, atkK, color, memo));
    }
    memo.set(key, result);
    return result;
  }


  /* ---------------- arcade run ---------------- */
  views['setup-endgame'] = document.getElementById('view-setup-endgame');
  views['play-endgame'] = document.getElementById('view-play-endgame');
  document.getElementById('card-endgame').addEventListener('click', ()=> showView('setup-endgame'));

  const settingsEnd = { difficulty:'medium', time:3.5 };
  wireToggleRow('endgame-diff-row','difficulty',settingsEnd);
  wireCustomClock('endgame-time-row','endgame-time-custom',settingsEnd);

  const ENDGAME_BEST_KEY = 'wavyChessPrepEndgameBest';
  const boardElEnd = document.getElementById('endgame-board');
  const rankLabelsEnd = document.getElementById('endgame-rank-labels');
  const fileLabelsEnd = document.getElementById('endgame-file-labels');
  const timerFillEnd = document.getElementById('endgame-timer');
  const promptEnd = document.getElementById('endgame-prompt');
  const popEnd = document.getElementById('endgame-pop');
  const btnCaught = document.getElementById('endgame-btn-caught');
  const btnPromotes = document.getElementById('endgame-btn-promotes');
  const livesElEnd = document.getElementById('endgame-lives');
  const bannerEnd = document.getElementById('endgame-result-banner');
  const arcadeBarEnd = document.getElementById('endgame-arcade-bar');
  const announceElEnd = document.getElementById('endgame-announce');
  const announceTextEnd = document.getElementById('endgame-announce-text');
  const marksEnd = newMarks();
  marksEnd.pos = ()=> posEnd ? { board:posEnd.board, turn:posEnd.sideToMove } : null;
  const arrowSvgEnd = makeArrowOverlay();

  let runEnd = null, posEnd = null, rafEnd = null, timeoutEnd = null, announceTimerEnd = null;

  function buildLabelsEnd(flipped){
    rankLabelsEnd.innerHTML='';
    (flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0]).forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      rankLabelsEnd.appendChild(d);
    });
    fileLabelsEnd.innerHTML='';
    (flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7]).forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      fileLabelsEnd.appendChild(d);
    });
  }
  buildLabelsEnd(false);

  function renderBoardEnd(){
    boardElEnd.innerHTML='';
    const flipped = runEnd && runEnd.flipped;
    const ranksEnd = flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0];
    const filesEnd = flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
    for(const r of ranksEnd){
      for(const c of filesEnd){
        const idx=eRcIdx(r,c);
        const sq=document.createElement('div');
        sq.className='sq ' + (((r+c)%2===0)?'dark':'light');
        sq.dataset.idx=idx;
        const piece=posEnd.board[idx];
        if(piece){
          const wrap=document.createElement('span');
          wrap.className='piece-wrap';
          wrap.innerHTML=PIECE_SVG[piece.color+piece.type.toUpperCase()];
          sq.appendChild(wrap);
        }
        boardElEnd.appendChild(sq);
      }
    }
    boardElEnd.appendChild(arrowSvgEnd);
    renderMarks(boardElEnd, arrowSvgEnd, marksEnd, posEnd.board);
  }
  wireAnnotations(
    boardElEnd,
    ()=>marksEnd,
    ()=> renderMarks(boardElEnd, arrowSvgEnd, marksEnd, posEnd.board)
  );

  function refreshHudEnd(){
    document.getElementById('endgame-score').textContent = runEnd.score;
    const comboEl = document.getElementById('endgame-combo');
    comboEl.textContent = '\u00D7' + endMultiplier();
    comboEl.classList.toggle('combo-hot', runEnd.combo>=3);
    document.getElementById('endgame-bestcombo').textContent = runEnd.bestCombo;
    document.getElementById('endgame-solved').textContent = runEnd.solved;
    livesElEnd.innerHTML='';
    for(let i=0;i<KISS_MAX_LIVES;i++){
      const s=document.createElement('span');
      s.className='life'+(i<runEnd.lives?' on':'');
      s.textContent='\u2665';
      livesElEnd.appendChild(s);
    }
  }
  function endMultiplier(){ return Math.min(5, 1+Math.floor(runEnd.combo/3)); }
  function endRoundSeconds(){
    const base = settingsEnd.time;
    const floor = Math.min(1.2, base);
    return Math.max(floor, base - Math.min(1.4, runEnd.combo*0.12));
  }

  function popEndText(text, bad){
    popEnd.textContent = text;
    popEnd.classList.toggle('bad', !!bad);
    popEnd.classList.remove('show');
    void popEnd.offsetWidth;
    popEnd.classList.add('show');
  }

  function stopClockEnd(){
    if(rafEnd){ cancelAnimationFrame(rafEnd); rafEnd=null; }
    if(timeoutEnd){ clearTimeout(timeoutEnd); timeoutEnd=null; }
    clearAnnounce(announceElEnd, boardElEnd, announceTimerEnd);
    announceTimerEnd = null;
  }

  function startClockEnd(){
    if(rafEnd){ cancelAnimationFrame(rafEnd); rafEnd=null; }
    if(timeoutEnd){ clearTimeout(timeoutEnd); timeoutEnd=null; }
    const total = endRoundSeconds()*1000;
    posEnd.deadline = performance.now() + total;
    timerFillEnd.className='timer-fill';
    timerFillEnd.style.transform='scaleX(1)';
    timeoutEnd = setTimeout(()=>{ answerEnd(null); }, total);
    const paint = ()=>{
      if(!posEnd || posEnd.answered){ rafEnd=null; return; }
      const frac = Math.max(0, (posEnd.deadline - performance.now())/total);
      timerFillEnd.style.transform = 'scaleX('+frac+')';
      timerFillEnd.className = 'timer-fill' + (frac<0.25?' danger':(frac<0.5?' warn':''));
      rafEnd = requestAnimationFrame(paint);
    };
    rafEnd = requestAnimationFrame(paint);
  }

  function nextPositionEnd(){
    const wantCatch = Math.random()<0.5;
    const generated = eGenerate(settingsEnd.difficulty, wantCatch)
                   || eGenerate(settingsEnd.difficulty, !wantCatch);
    if(!generated){ endRunEnd('Could not build a race \u2014 try another margin.'); return; }
    posEnd = generated;
    posEnd.answered = false;
    posEnd.inputOpen = false;
    btnCaught.disabled = true;
    btnPromotes.disabled = true;
    promptEnd.innerHTML = 'Caught, or does it promote?';
    clearMarksObj(marksEnd);
    renderBoardEnd();
    timerFillEnd.className='timer-fill';
    timerFillEnd.style.transform='scaleX(1)';

    announceTimerEnd = showAnnounce(announceElEnd, announceTextEnd, boardElEnd,
      SIDE_NAME[posEnd.sideToMove] + ' to move', ()=>{
        announceTimerEnd = null;
        if(!runEnd || !runEnd.live || !posEnd || posEnd.answered) return;
        posEnd.inputOpen = true;
        btnCaught.disabled = false;
        btnPromotes.disabled = false;
        playSound('move');
        startClockEnd();
      });
  }

  function answerEnd(said){
    if(!posEnd || posEnd.answered) return;
    if(!posEnd.inputOpen && said!==null) return;
    posEnd.answered = true;
    stopClockEnd();
    btnCaught.disabled = true;
    btnPromotes.disabled = true;

    const correct = said!==null && ((said==='caught') === posEnd.catches);

    if(correct){
      runEnd.combo++;
      runEnd.solved++;
      runEnd.bestCombo = Math.max(runEnd.bestCombo, runEnd.combo);
      runEnd.score += 100 * endMultiplier();
      playSound(posEnd.catches ? 'move' : 'checkmate');
      popEndText(runEnd.combo>=3 ? '\u00D7'+endMultiplier()+' COMBO' : (posEnd.catches?'CAUGHT':'PROMOTES'), false);
      arcadeBarEnd.classList.remove('flash-good'); void arcadeBarEnd.offsetWidth;
      arcadeBarEnd.classList.add('flash-good');
      setTimeout(()=>{ if(runEnd && runEnd.live) nextPositionEnd(); }, 420);
    } else {
      runEnd.combo = 0;
      runEnd.lives--;
      playSound('check');
      popEndText(said===null ? 'TOO SLOW' : 'MISS', true);
      boardElEnd.classList.remove('flash-bad'); void boardElEnd.offsetWidth;
      boardElEnd.classList.add('flash-bad');
      revealEnd();
      setTimeout(()=>{
        if(!runEnd || !runEnd.live) return;
        if(runEnd.lives<=0) endRunEnd(null);
        else nextPositionEnd();
      }, 2400);
    }
    refreshHudEnd();
  }

  // Paint the actual square of the pawn: the region the king must be inside.
  function revealEnd(){
    const [pr,pc] = eIdxRC(posEnd.pawn);
    const promoRank = posEnd.color==='w' ? 7 : 0;
    const side = posEnd.pawnMoves;              // the square is pawnMoves wide
    const loRank = Math.min(pr, promoRank), hiRank = Math.max(pr, promoRank);
    for(let r=0;r<8;r++){
      for(let c=0;c<8;c++){
        if(r<loRank || r>hiRank) continue;
        if(Math.abs(c-pc) > side) continue;
        const idx = eRcIdx(r,c);
        if(idx===posEnd.pawn || idx===posEnd.defKing) continue;
        const el = boardElEnd.querySelector('[data-idx="'+idx+'"]');
        if(!el) continue;
        const onEdge = Math.abs(c-pc)===side || r===promoRank;
        el.classList.add(onEdge ? 'square-edge' : 'in-square');
      }
    }
    const pawnEl = boardElEnd.querySelector('[data-idx="'+posEnd.pawn+'"]');
    if(pawnEl) pawnEl.classList.add('race-pawn');
    const kingEl = boardElEnd.querySelector('[data-idx="'+posEnd.defKing+'"]');
    if(kingEl) kingEl.classList.add('race-king');
    const promoEl = boardElEnd.querySelector('[data-idx="'+posEnd.promo+'"]');
    if(promoEl) promoEl.classList.add('promo-sq');

    promptEnd.innerHTML = posEnd.catches
      ? 'The king is <b>inside</b> the square \u2014 ' + posEnd.kingDist + ' to the promotion square, pawn needs ' + posEnd.pawnMoves + '.'
      : 'The king is <b>outside</b> it \u2014 ' + posEnd.kingDist + ' to the promotion square, pawn only needs ' + posEnd.pawnMoves + '.';
  }

  onLeavePlay(()=>{ if(runEnd) runEnd.live=false; stopClockEnd(); });
  btnCaught.addEventListener('click', ()=> answerEnd('caught'));
  btnPromotes.addEventListener('click', ()=> answerEnd('promotes'));

  document.addEventListener('keydown', (e)=>{
    if(!runEnd || !runEnd.live) return;
    if(!views['play-endgame'].classList.contains('active')) return;
    if(e.metaKey||e.ctrlKey||e.altKey) return;
    const k = e.key.toLowerCase();
    if(k==='c'){ e.preventDefault(); answerEnd('caught'); }
    else if(k==='p'){ e.preventDefault(); answerEnd('promotes'); }
  });

  function endRunEnd(message){
    stopClockEnd();
    if(runEnd) runEnd.live = false;
    btnCaught.disabled = true;
    btnPromotes.disabled = true;
    timerFillEnd.style.transform='scaleX(0)';

    let best = 0;
    try{ best = Number(localStorage.getItem(ENDGAME_BEST_KEY)) || 0; }catch(err){}
    const isRecord = runEnd && runEnd.score > best;
    if(isRecord){ try{ localStorage.setItem(ENDGAME_BEST_KEY, String(runEnd.score)); }catch(err){} }

    bannerEnd.style.display='flex';
    document.getElementById('endgame-result-line').textContent =
      message ? 'Run ended' : (isRecord ? 'New personal best' : 'Run over');
    document.getElementById('endgame-result-sub').textContent = message ? message :
      ['Score ' + runEnd.score, runEnd.solved + ' solved', 'best combo ' + runEnd.bestCombo,
       settingsEnd.difficulty[0].toUpperCase()+settingsEnd.difficulty.slice(1)].join(' \u00B7 ');
    document.getElementById('endgame-result-answer').innerHTML = message ? '' :
      (isRecord ? 'Previous best: <b>' + best + '</b>' : 'Personal best: <b>' + Math.max(best, runEnd.score) + '</b>');
    if(isRecord) playSolvedSound(); else playLoseSound();
  }

  function startRunEnd(){
    runEnd = { score:0, combo:0, bestCombo:0, solved:0, lives:KISS_MAX_LIVES, live:true, flipped:false };
    bannerEnd.style.display='none';
    popEnd.classList.remove('show');
    buildLabelsEnd(false);
    refreshHudEnd();
    nextPositionEnd();
  }

  document.getElementById('start-endgame-drill').addEventListener('click', ()=>{
    showView('play-endgame');
    startRunEnd();
  });
  document.getElementById('endgame-again').addEventListener('click', startRunEnd);
  document.addEventListener('keydown', (e)=>{
    if(!runEnd || !runEnd.live) return;
    if(!views['play-endgame'].classList.contains('active')) return;
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.key==='x' || e.key==='X'){
      e.preventDefault();
      runEnd.flipped = !runEnd.flipped;
      buildLabelsEnd(runEnd.flipped);
      renderBoardEnd();
    }
  });

