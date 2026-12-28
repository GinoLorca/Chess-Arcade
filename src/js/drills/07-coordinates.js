  /* ================= DRILL 07: COORDINATES (arcade) ================= */
  /* The skill underneath every other drill: naming a square on sight, no
     counting files. A bare board (labels optional, off by default), one
     target name, one click. Orientation is picked once per run rather than
     flipped every round -- flipping mid-run tests re-orientation, not
     recognition, and would fight the "reflex" pacing the rest of the arcade
     drills use. No per-round announce either: real coordinate trainers move
     the instant you answer, and an 850ms flash between every click would
     kill exactly the rapid-fire feel this drill exists to build. */
  views['setup-coord'] = document.getElementById('view-setup-coord');
  views['play-coord'] = document.getElementById('view-play-coord');
  document.getElementById('card-coord').addEventListener('click', ()=> showView('setup-coord'));

  const CRD_MAX_LIVES = 3;
  const COORD_BEST_KEY = 'wavyChessPrepCoordBest';
  const settingsCoord = { orient:'white', labels:'hidden', time:2.5 };
  wireToggleRow('coord-orient-row','orient',settingsCoord);
  wireToggleRow('coord-labels-row','labels',settingsCoord);
  wireCustomClock('coord-time-row','coord-time-custom',settingsCoord);

  const boardElCrd = document.getElementById('coord-board');
  const boardFrameCrd = document.getElementById('coord-board-frame');
  const rankLabelsCrd = document.getElementById('coord-rank-labels');
  const fileLabelsCrd = document.getElementById('coord-file-labels');
  const timerFillCrd = document.getElementById('coord-timer');
  const promptCrd = document.getElementById('coord-prompt');
  const popCrd = document.getElementById('coord-pop');
  const livesElCrd = document.getElementById('coord-lives');
  const bannerCrd = document.getElementById('coord-result-banner');
  const arcadeBarCrd = document.getElementById('coord-arcade-bar');
  const announceElCrd = document.getElementById('coord-announce');
  const announceTextCrd = document.getElementById('coord-announce-text');
  const marksCrd = newMarks();
  const arrowSvgCrd = makeArrowOverlay();

  let runCoord = null, posCoord = null, rafCrd = null, timeoutCrd = null, announceTimerCrd = null;

  function buildLabelsCrd(flipped){
    rankLabelsCrd.innerHTML='';
    (flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0]).forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      rankLabelsCrd.appendChild(d);
    });
    fileLabelsCrd.innerHTML='';
    (flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7]).forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      fileLabelsCrd.appendChild(d);
    });
  }

  function renderBoardCrd(flipped){
    boardElCrd.innerHTML='';
    const ranks = flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    const files = flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    ranks.forEach(r=>{
      files.forEach(c=>{
        const idx = rcIdx(r,c);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0) ? 'dark' : 'light');
        sq.dataset.idx = idx;
        boardElCrd.appendChild(sq);
      });
    });
    boardElCrd.appendChild(arrowSvgCrd);
    renderMarks(boardElCrd, arrowSvgCrd, marksCrd, null);
  }
  wireAnnotations(
    boardElCrd,
    ()=>marksCrd,
    ()=> renderMarks(boardElCrd, arrowSvgCrd, marksCrd, null)
  );

  function refreshHudCrd(){
    document.getElementById('coord-score').textContent = runCoord.score;
    const comboEl = document.getElementById('coord-combo');
    comboEl.textContent = '\u00D7' + crdMultiplier();
    comboEl.classList.toggle('combo-hot', runCoord.combo>=3);
    document.getElementById('coord-bestcombo').textContent = runCoord.bestCombo;
    document.getElementById('coord-solved').textContent = runCoord.solved;
    livesElCrd.innerHTML='';
    for(let i=0;i<CRD_MAX_LIVES;i++){
      const s=document.createElement('span');
      s.className='life'+(i<runCoord.lives?' on':'');
      s.textContent='\u2665';
      livesElCrd.appendChild(s);
    }
  }
  function crdMultiplier(){ return Math.min(5, 1+Math.floor(runCoord.combo/3)); }
  function crdRoundSeconds(){
    const base = settingsCoord.time;
    const floor = Math.min(1.2, base);
    return Math.max(floor, base - Math.min(1.4, runCoord.combo*0.12));
  }

  function popCrdText(text, bad){
    popCrd.textContent = text;
    popCrd.classList.toggle('bad', !!bad);
    popCrd.classList.remove('show');
    void popCrd.offsetWidth;
    popCrd.classList.add('show');
  }

  function stopClockCrd(){
    if(rafCrd){ cancelAnimationFrame(rafCrd); rafCrd=null; }
    if(timeoutCrd){ clearTimeout(timeoutCrd); timeoutCrd=null; }
    clearAnnounce(announceElCrd, boardElCrd, announceTimerCrd);
    announceTimerCrd = null;
  }

  function startClockCrd(){
    if(rafCrd){ cancelAnimationFrame(rafCrd); rafCrd=null; }
    if(timeoutCrd){ clearTimeout(timeoutCrd); timeoutCrd=null; }
    const total = crdRoundSeconds()*1000;
    posCoord.deadline = performance.now() + total;
    timerFillCrd.className='timer-fill';
    timerFillCrd.style.transform='scaleX(1)';
    timeoutCrd = setTimeout(()=>{ answerCrd(null); }, total);
    const paint = ()=>{
      if(!posCoord || posCoord.answered){ rafCrd=null; return; }
      const frac = Math.max(0, (posCoord.deadline - performance.now())/total);
      timerFillCrd.style.transform = 'scaleX('+frac+')';
      timerFillCrd.className = 'timer-fill' + (frac<0.25?' danger':(frac<0.5?' warn':''));
      rafCrd = requestAnimationFrame(paint);
    };
    rafCrd = requestAnimationFrame(paint);
  }

  function nextPositionCrd(){
    let target;
    do{ target = Math.floor(Math.random()*64); } while(target===runCoord.lastTarget);
    runCoord.lastTarget = target;
    posCoord = { target, answered:false, inputOpen:false };
    boardElCrd.querySelectorAll('.sq').forEach(sq=>{
      sq.classList.remove('mark-correct','mark-wrong','mark-missed');
    });
    clearMarksObj(marksCrd);
    renderMarks(boardElCrd, arrowSvgCrd, marksCrd, null);
    const alg = idxToAlg(target);
    promptCrd.innerHTML = 'Find <b>' + alg + '</b>';
    timerFillCrd.className='timer-fill';
    timerFillCrd.style.transform='scaleX(1)';

    announceTimerCrd = showAnnounce(announceElCrd, announceTextCrd, boardElCrd, alg, ()=>{
      announceTimerCrd = null;
      if(!runCoord || !runCoord.live || !posCoord || posCoord.answered) return;
      posCoord.inputOpen = true;
      startClockCrd();
    });
  }

  function answerCrd(clickedIdx){
    if(!posCoord || posCoord.answered) return;
    if(!posCoord.inputOpen) return;
    posCoord.answered = true;
    stopClockCrd();

    const correct = clickedIdx === posCoord.target;
    const targetEl = boardElCrd.querySelector('[data-idx="'+posCoord.target+'"]');

    if(correct){
      if(targetEl) targetEl.classList.add('mark-correct');
      runCoord.combo++;
      runCoord.solved++;
      runCoord.bestCombo = Math.max(runCoord.bestCombo, runCoord.combo);
      runCoord.score += 100 * crdMultiplier();
      playSound('move');
      popCrdText(runCoord.combo>=3 ? '\u00D7'+crdMultiplier()+' COMBO' : 'FOUND IT', false);
      arcadeBarCrd.classList.remove('flash-good'); void arcadeBarCrd.offsetWidth;
      arcadeBarCrd.classList.add('flash-good');
      setTimeout(()=>{ if(runCoord && runCoord.live) nextPositionCrd(); }, 320);
    } else {
      if(clickedIdx!==null){
        const clickedEl = boardElCrd.querySelector('[data-idx="'+clickedIdx+'"]');
        if(clickedEl) clickedEl.classList.add('mark-wrong');
      }
      if(targetEl) targetEl.classList.add('mark-missed');
      runCoord.combo = 0;
      runCoord.lives--;
      playSound('check');
      popCrdText(clickedIdx===null ? 'TOO SLOW' : 'MISS', true);
      boardElCrd.classList.remove('flash-bad'); void boardElCrd.offsetWidth;
      boardElCrd.classList.add('flash-bad');
      setTimeout(()=>{
        if(!runCoord || !runCoord.live) return;
        if(runCoord.lives<=0) endRunCrd(null);
        else nextPositionCrd();
      }, 1300);
    }
    refreshHudCrd();
  }

  onLeavePlay(()=>{ if(runCoord) runCoord.live=false; stopClockCrd(); });

  boardElCrd.addEventListener('click', (e)=>{
    if(!runCoord || !runCoord.live) return;
    const sqEl = e.target.closest('.sq');
    if(!sqEl || !boardElCrd.contains(sqEl)) return;
    answerCrd(Number(sqEl.dataset.idx));
  });

  // 'x' flips the board -- doesn't change what's being asked (a square
  // name is the same square regardless of viewing angle), just lets
  // someone fighting the White/Black view they were dealt see it the
  // other way round.
  document.addEventListener('keydown', (e)=>{
    if(!runCoord) return;
    if(!views['play-coord'] || !views['play-coord'].classList.contains('active')) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT') return;
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.key==='x' || e.key==='X'){
      e.preventDefault();
      runCoord.flipped = !runCoord.flipped;
      renderBoardCrd(runCoord.flipped);
      buildLabelsCrd(runCoord.flipped);
    }
  });

  function endRunCrd(message){
    stopClockCrd();
    if(runCoord) runCoord.live = false;
    timerFillCrd.style.transform='scaleX(0)';

    let best = 0;
    try{ best = Number(localStorage.getItem(COORD_BEST_KEY)) || 0; }catch(err){}
    const isRecord = runCoord && runCoord.score > best;
    if(isRecord){ try{ localStorage.setItem(COORD_BEST_KEY, String(runCoord.score)); }catch(err){} }

    bannerCrd.style.display='flex';
    document.getElementById('coord-result-line').textContent =
      message ? 'Run ended' : (isRecord ? 'New personal best' : 'Run over');
    document.getElementById('coord-result-sub').textContent = message ? message :
      ['Score ' + runCoord.score, runCoord.solved + ' solved', 'best combo ' + runCoord.bestCombo,
       (runCoord.flipped?'Black':'White') + ' view'].join(' \u00B7 ');
    document.getElementById('coord-result-answer').innerHTML = message ? '' :
      (isRecord ? 'Previous best: <b>' + best + '</b>' : 'Personal best: <b>' + Math.max(best, runCoord.score) + '</b>');
    if(isRecord) playSolvedSound(); else playLoseSound();
  }

  function startRunCrd(){
    const flip = settingsCoord.orient==='random' ? Math.random()<0.5 : settingsCoord.orient==='black';
    runCoord = { score:0, combo:0, bestCombo:0, solved:0, lives:CRD_MAX_LIVES, live:true, flipped:flip, lastTarget:null };
    bannerCrd.style.display='none';
    popCrd.classList.remove('show');
    boardFrameCrd.classList.toggle('labels-hidden', settingsCoord.labels==='hidden');
    refreshHudCrd();
    renderBoardCrd(flip);
    buildLabelsCrd(flip);
    promptCrd.textContent = 'Get ready\u2026';

    announceTimerCrd = showAnnounce(announceElCrd, announceTextCrd, boardElCrd,
      flip ? 'Black view' : 'White view', ()=>{
        announceTimerCrd = null;
        if(!runCoord || !runCoord.live) return;
        nextPositionCrd();
      });
  }

  document.getElementById('start-coord-drill').addEventListener('click', ()=>{
    showView('play-coord');
    startRunCrd();
  });
  document.getElementById('coord-again').addEventListener('click', startRunCrd);

