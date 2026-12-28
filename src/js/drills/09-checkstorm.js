  /* ================= DRILL 09: CHECKSTORM (arcade) ================= */
  /* Kiss of Death trains one mating image; this trains the response
     geometry to check itself -- capture, block, or run, read as a set,
     not solved for the best one. A knight or pawn check structurally has
     no blocking squares (nothing can interpose on a jump or an adjacent
     step) -- that has to become visual, not a rule you recall.

     csCaptureAvailable/csBlockAvailable/csRunAvailable are full legality,
     not heuristics: a capture must not expose the king to a different
     attacker (pin-safety), a block only exists for a sliding checker with
     a real gap to the king, and a block by a pawn needs its actual PUSH
     reachability, not attacksSquare's diagonal-capture reachability --
     that distinction was a real bug caught by an 8000-trial independent
     oracle (a second, freshly-written "is this square attacked" check
     that never calls attacksSquare/attackersOf itself, so a bug in the
     primitive both sides would otherwise share can't hide from it).

     v1 ships waves 1-4 (rook/queen line checks, bishop checks, knight
     checks, mixed/cluttered). Pins, discovered check, double check, the
     five-check finale, and King Hunt boss mode need real pin and
     discovered-check construction and are a follow-up. */

  function csCaptureAvailable(board, defColor, kingSq, checkerSq){
    const attackColor = opp(defColor);
    if(ghostChebDist(kingSq, checkerSq)===1){
      const b2 = board.slice();
      b2[kingSq]=null; b2[checkerSq]={type:'k',color:defColor};
      if(attackersOf(b2, checkerSq, attackColor).length===0) return true;
    }
    for(let i=0;i<64;i++){
      const p=board[i];
      if(!p || p.color!==defColor || p.type==='k') continue;
      if(!attacksSquare(board,i,p,checkerSq)) continue;
      const b2 = board.slice();
      b2[i]=null; b2[checkerSq]=p;
      if(attackersOf(b2, kingSq, attackColor).length===0) return true;
    }
    return false;
  }
  function csBlockAvailable(board, defColor, kingSq, checkerSq){
    const checker = board[checkerSq];
    if(!checker || checker.type==='n' || checker.type==='p') return false;
    const between = ghostSquaresBetween(checkerSq, kingSq);
    if(!between.length) return false;
    const attackColor = opp(defColor);
    for(const X of between){
      for(let i=0;i<64;i++){
        const p=board[i];
        if(!p || p.color!==defColor || p.type==='k') continue;
        let reaches;
        if(p.type==='p'){
          const [fr,fc]=idxRC(i), [tr,tc]=idxRC(X);
          const dir = p.color==='w' ? 1 : -1;
          const startRank = p.color==='w' ? 1 : 6;
          if(tc===fc && tr-fr===dir) reaches = true;
          else if(tc===fc && fr===startRank && tr-fr===2*dir) reaches = !board[rcIdx(fr+dir,fc)];
          else reaches = false;
        } else {
          reaches = attacksSquare(board,i,p,X);
        }
        if(!reaches) continue;
        const b2 = board.slice();
        b2[i]=null; b2[X]=p;
        if(attackersOf(b2, kingSq, attackColor).length===0) return true;
      }
    }
    return false;
  }
  function csRunAvailable(board, defColor, kingSq){
    const attackColor = opp(defColor);
    const [kr,kc]=idxRC(kingSq);
    for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){
      if(!dr&&!dc) continue;
      const r=kr+dr,c=kc+dc; if(r<0||r>7||c<0||c>7) continue;
      const s=rcIdx(r,c);
      if(board[s] && board[s].color===defColor) continue;
      const b2 = board.slice();
      b2[kingSq]=null; b2[s]={type:'k',color:defColor};
      if(attackersOf(b2, s, attackColor).length===0) return true;
    }
    return false;
  }

  function csGenerateRound(wave){
    for(let attempt=0; attempt<200; attempt++){
      const defColor = Math.random()<0.5?'w':'b';
      const attackColor = opp(defColor);
      const kingSq = randInt(64);

      let checkerType;
      if(wave===1) checkerType = Math.random()<0.5?'r':'q';
      else if(wave===2) checkerType = 'b';
      else if(wave===3) checkerType = 'n';
      else checkerType = ['r','b','q','n','p'][randInt(5)];

      let checkerSq;
      if(checkerType==='n'){
        const opts = knightSquaresAttacking(kingSq);
        if(!opts.length) continue;
        checkerSq = opts[randInt(opts.length)];
      } else if(checkerType==='p'){
        const [kr,kc]=idxRC(kingSq);
        const rowOffset = attackColor==='w' ? -1 : 1;
        const fo = [-1,1][randInt(2)];
        const pr=kr+rowOffset, pc=kc+fo;
        if(pr<0||pr>7||pc<0||pc>7) continue;
        const cand = rcIdx(pr,pc);
        const [cr] = idxRC(cand);
        if(cr===0||cr===7) continue;
        checkerSq = cand;
      } else {
        const opts=[];
        for(let s=0;s<64;s++){
          if(s===kingSq) continue;
          if(checkerType==='b' && ghostSameDiagonal(s,kingSq)) opts.push(s);
          else if(checkerType==='r' && ghostSameRankOrFile(s,kingSq)) opts.push(s);
          else if(checkerType==='q' && (ghostSameDiagonal(s,kingSq)||ghostSameRankOrFile(s,kingSq))) opts.push(s);
        }
        if(!opts.length) continue;
        checkerSq = opts[randInt(opts.length)];
      }

      const board = new Array(64).fill(null);
      board[kingSq] = { type:'k', color:defColor };
      board[checkerSq] = { type:checkerType, color:attackColor };
      const hot = [kingSq, checkerSq];

      const ak = ghostRandSquareAway(board, hot, 3);
      if(ak===null) continue;
      board[ak] = { type:'k', color:attackColor };
      hot.push(ak);
      if(attackersOf(board, ak, defColor).length>0) continue;

      const fillerCount = wave<=3 ? (1+randInt(3)) : (3+randInt(4));
      ghostSprinkleFillerPawns(board, fillerCount, hot, 2);
      if(Math.random()<0.65){
        const s = ghostRandSquareAway(board, hot, 2);
        if(s!==null){
          board[s] = { type: ['n','b','r','q'][randInt(4)], color:defColor };
          hot.push(s);
        }
      }

      const checkers = attackersOf(board, kingSq, attackColor);
      if(checkers.length!==1 || checkers[0]!==checkerSq) continue;
      if(attackersOf(board, ak, defColor).length>0) continue;

      const capture = csCaptureAvailable(board, defColor, kingSq, checkerSq);
      const block = csBlockAvailable(board, defColor, kingSq, checkerSq);
      const run = csRunAvailable(board, defColor, kingSq);
      if(!capture && !block && !run) continue;

      return { board, defColor, attackColor, kingSq, checkerSq, checkerType, capture, block, run, wave };
    }
    return null;
  }

  views['setup-checkstorm'] = document.getElementById('view-setup-checkstorm');
  views['play-checkstorm'] = document.getElementById('view-play-checkstorm');
  document.getElementById('card-checkstorm').addEventListener('click', ()=> showView('setup-checkstorm'));

  const CHECKSTORM_MAX_LIVES = 3;
  const CHECKSTORM_BEST_KEY = 'wavyChessPrepCheckstormBest';
  const settingsCs = { time:1.2 };
  wireCustomClock('checkstorm-pace-row','checkstorm-pace-custom',settingsCs);

  const boardElCs = document.getElementById('checkstorm-board');
  const rankLabelsCs = document.getElementById('checkstorm-rank-labels');
  const fileLabelsCs = document.getElementById('checkstorm-file-labels');
  const timerFillCs = document.getElementById('checkstorm-timer');
  const promptCs = document.getElementById('checkstorm-prompt');
  const popCs = document.getElementById('checkstorm-pop');
  const livesElCs = document.getElementById('checkstorm-lives');
  const bannerCs = document.getElementById('checkstorm-result-banner');
  const arcadeBarCs = document.getElementById('checkstorm-arcade-bar');
  const announceElCs = document.getElementById('checkstorm-announce');
  const announceTextCs = document.getElementById('checkstorm-announce-text');
  const csButtons = {
    c: document.getElementById('checkstorm-btn-capture'),
    p: document.getElementById('checkstorm-btn-protect'),
    r: document.getElementById('checkstorm-btn-run')
  };
  const lockBtnCs = document.getElementById('checkstorm-lock-btn');
  const marksCs = newMarks();
  // The board as shown (blank between rounds); the side to move only once
  // the round's position is on screen.
  let shownCs = null;
  marksCs.pos = ()=> ({ board:shownCs || [], turn: posCs && shownCs===posCs.board ? posCs.defColor : 'w' });
  const arrowSvgCs = makeArrowOverlay();

  let runCs = null, posCs = null, rafCs = null, timeoutCs = null, announceTimerCs = null;

  function buildLabelsCs(){
    rankLabelsCs.innerHTML='';
    [7,6,5,4,3,2,1,0].forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      rankLabelsCs.appendChild(d);
    });
    fileLabelsCs.innerHTML='';
    [0,1,2,3,4,5,6,7].forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      fileLabelsCs.appendChild(d);
    });
  }
  buildLabelsCs();

  function renderBoardCs(board){
    shownCs = board;
    boardElCs.innerHTML='';
    for(let r=7;r>=0;r--){
      for(let c=0;c<8;c++){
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
        boardElCs.appendChild(sq);
      }
    }
    boardElCs.appendChild(arrowSvgCs);
    renderMarks(boardElCs, arrowSvgCs, marksCs, board);
  }
  wireAnnotations(
    boardElCs,
    ()=>marksCs,
    ()=> renderMarks(boardElCs, arrowSvgCs, marksCs, posCs?posCs.board:null)
  );
  function clearBoardCs(){ clearMarksObj(marksCs); renderBoardCs(new Array(64).fill(null)); }

  function refreshHudCs(){
    document.getElementById('checkstorm-score').textContent = runCs.score;
    const comboEl = document.getElementById('checkstorm-combo');
    comboEl.textContent = '\u00D7' + csMultiplier();
    comboEl.classList.toggle('combo-hot', runCs.combo>=3);
    document.getElementById('checkstorm-bestcombo').textContent = runCs.bestCombo;
    document.getElementById('checkstorm-solved').textContent = runCs.solved;
    livesElCs.innerHTML='';
    for(let i=0;i<CHECKSTORM_MAX_LIVES;i++){
      const s=document.createElement('span');
      s.className='life'+(i<runCs.lives?' on':'');
      s.textContent='\u2665';
      livesElCs.appendChild(s);
    }
  }
  function csMultiplier(){ return runCs.combo>=5 ? 2 : 1; }
  function csWave(){ return Math.min(4, 1+Math.floor(runCs.solved/4)); }
  function csWindowMs(){
    const paceMs = settingsCs.time*1000;
    const floor = Math.min(600, paceMs);
    return Math.max(floor, paceMs - Math.min(paceMs-floor, runCs.combo*80));
  }

  function popCsText(text, bad){
    popCs.textContent = text;
    popCs.classList.toggle('bad', !!bad);
    popCs.classList.remove('show');
    void popCs.offsetWidth;
    popCs.classList.add('show');
  }

  function setCsButtonsEnabled(on){
    Object.values(csButtons).forEach(b=> b.disabled = !on);
    lockBtnCs.disabled = !on;
  }
  function clearCsButtonMarks(){
    Object.values(csButtons).forEach(b=>{
      b.classList.remove('picked','correct-pick','wrong-pick','missed-pick');
    });
  }

  function stopClockCs(){
    if(rafCs){ cancelAnimationFrame(rafCs); rafCs=null; }
    if(timeoutCs){ clearTimeout(timeoutCs); timeoutCs=null; }
    clearAnnounce(announceElCs, boardElCs, announceTimerCs);
    announceTimerCs = null;
  }
  function startClockCs(total, onExpire){
    if(rafCs){ cancelAnimationFrame(rafCs); rafCs=null; }
    if(timeoutCs){ clearTimeout(timeoutCs); timeoutCs=null; }
    const deadline = performance.now() + total;
    timerFillCs.className='timer-fill';
    timerFillCs.style.transform='scaleX(1)';
    timeoutCs = setTimeout(onExpire, total);
    const paint = ()=>{
      if(!posCs || posCs.answered){ rafCs=null; return; }
      const frac = Math.max(0, (deadline - performance.now())/total);
      timerFillCs.style.transform = 'scaleX('+frac+')';
      timerFillCs.className = 'timer-fill' + (frac<0.25?' danger':(frac<0.5?' warn':''));
      rafCs = requestAnimationFrame(paint);
    };
    rafCs = requestAnimationFrame(paint);
  }

  function nextCheckstormRound(preGenerated){
    setCsButtonsEnabled(false);
    clearCsButtonMarks();
    clearBoardCs();
    promptCs.textContent = 'CHECK!';
    let round = preGenerated;
    if(!round) round = csGenerateRound(csWave());
    if(!round){ nextCheckstormRound(); return; } // exceedingly rare; just redraw
    posCs = { ...round, phase:'blank', answered:false, picked:new Set() };

    setTimeout(()=>{
      if(!runCs || !runCs.live || posCs.answered) return;
      posCs.phase = 'live';
      renderBoardCs(posCs.board);
      setCsButtonsEnabled(true);
      startClockCs(csWindowMs(), resolveCheckstormRound);
    }, 170);
  }

  function togglePick(key){
    if(!runCs || !runCs.live || !posCs || posCs.answered || posCs.phase!=='live') return;
    if(posCs.picked.has(key)) posCs.picked.delete(key);
    else posCs.picked.add(key);
    csButtons[key].classList.toggle('picked', posCs.picked.has(key));
  }
  csButtons.c.addEventListener('click', ()=> togglePick('c'));
  csButtons.p.addEventListener('click', ()=> togglePick('p'));
  csButtons.r.addEventListener('click', ()=> togglePick('r'));

  // Locking in is optional, never required: the clock still resolves the
  // round on its own, so the fast-pace arcade flow is unchanged. It exists
  // because at a slow custom pace (the whole point of which is room to
  // think) a decided answer would otherwise sit there with no feedback for
  // the rest of a long window.
  function lockInCs(){
    if(!runCs || !runCs.live || !posCs || posCs.answered || posCs.phase!=='live') return;
    resolveCheckstormRound();
  }
  lockBtnCs.addEventListener('click', lockInCs);

  document.addEventListener('keydown', (e)=>{
    if(!runCs || !runCs.live) return;
    if(!views['play-checkstorm'].classList.contains('active')) return;
    if(e.metaKey||e.ctrlKey||e.altKey) return;
    const k = e.key.toLowerCase();
    if(k==='c'||k==='p'||k==='r'){ e.preventDefault(); togglePick(k); }
    else if(e.key==='Enter'){ e.preventDefault(); lockInCs(); }
  });

  function resolveCheckstormRound(){
    if(!posCs || posCs.answered) return;
    posCs.answered = true;
    posCs.phase = 'resolve';
    stopClockCs();
    setCsButtonsEnabled(false);

    const truth = { c:posCs.capture, p:posCs.block, r:posCs.run };
    let exact = true;
    for(const k of ['c','p','r']){
      const want = truth[k], got = posCs.picked.has(k);
      if(want!==got) exact = false;
      if(want && got) csButtons[k].classList.add('picked','correct-pick');
      else if(!want && got) csButtons[k].classList.add('picked','wrong-pick');
      else if(want && !got) csButtons[k].classList.add('missed-pick');
    }

    let label, bad;
    if(exact){
      runCs.combo++; runCs.solved++;
      runCs.bestCombo = Math.max(runCs.bestCombo, runCs.combo);
      runCs.score += 100 * csMultiplier();
      label = runCs.combo>=5 ? 'LOCKED IN \u00D72' : 'CLEAR'; bad=false;
      playSound(runCs.combo>=5 ? 'checkmate' : 'move');
    } else {
      runCs.combo = 0; runCs.lives--;
      label = 'MISREAD'; bad=true;
      playSound('check');
    }

    popCsText(label, bad);
    refreshHudCs();
    if(bad){
      boardElCs.classList.remove('flash-bad'); void boardElCs.offsetWidth;
      boardElCs.classList.add('flash-bad');
    } else {
      arcadeBarCs.classList.remove('flash-good'); void arcadeBarCs.offsetWidth;
      arcadeBarCs.classList.add('flash-good');
    }

    const delay = exact ? 650 : 1300;
    setTimeout(()=>{
      if(!runCs || !runCs.live) return;
      if(runCs.lives<=0) endRunCs(null);
      else nextCheckstormRound();
    }, delay);
  }

  onLeavePlay(()=>{ if(runCs) runCs.live=false; stopClockCs(); });

  function endRunCs(message){
    stopClockCs();
    if(runCs) runCs.live = false;
    setCsButtonsEnabled(false);
    timerFillCs.style.transform='scaleX(0)';

    let best = 0;
    try{ best = Number(localStorage.getItem(CHECKSTORM_BEST_KEY)) || 0; }catch(err){}
    const isRecord = runCs && runCs.score > best;
    if(isRecord){ try{ localStorage.setItem(CHECKSTORM_BEST_KEY, String(runCs.score)); }catch(err){} }

    bannerCs.style.display='flex';
    document.getElementById('checkstorm-result-line').textContent =
      message ? 'Run ended' : (isRecord ? 'New personal best' : 'Run over');
    document.getElementById('checkstorm-result-sub').textContent = message ? message :
      ['Score ' + runCs.score, runCs.solved + ' cleared', 'best combo ' + runCs.bestCombo, 'wave ' + csWave()].join(' \u00B7 ');
    document.getElementById('checkstorm-result-answer').innerHTML = message ? '' :
      (isRecord ? 'Previous best: <b>' + best + '</b>' : 'Personal best: <b>' + Math.max(best, runCs.score) + '</b>');
    if(isRecord) playSolvedSound(); else playLoseSound();
  }

  function startRunCs(){
    runCs = { score:0, combo:0, bestCombo:0, solved:0, lives:CHECKSTORM_MAX_LIVES, live:true };
    bannerCs.style.display='none';
    popCs.classList.remove('show');
    popCs.textContent = '';
    clearBoardCs();
    clearCsButtonMarks();
    setCsButtonsEnabled(false);
    refreshHudCs();
    promptCs.textContent = 'Get ready\u2026';

    let firstRound = null;
    for(let tries=0; tries<5 && !firstRound; tries++) firstRound = csGenerateRound(1);
    const announceText = firstRound ? SIDE_NAME[firstRound.defColor] + ' to move' : 'Get ready';

    announceTimerCs = showAnnounce(announceElCs, announceTextCs, boardElCs, announceText, ()=>{
      announceTimerCs = null;
      if(!runCs || !runCs.live) return;
      nextCheckstormRound(firstRound);
    });
  }

  document.getElementById('start-checkstorm-drill').addEventListener('click', ()=>{
    showView('play-checkstorm');
    startRunCs();
  });
  document.getElementById('checkstorm-again').addEventListener('click', startRunCs);

