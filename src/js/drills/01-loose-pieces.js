  const ANNOUNCE_MS = 850;
  function showAnnounce(announceEl, textEl, boardEl, text, onStart){
    textEl.textContent = text;
    announceEl.classList.remove('show');
    void announceEl.offsetWidth;              // restart the animation
    announceEl.classList.add('show');
    boardEl.classList.add('pre-round');
    return setTimeout(()=>{
      announceEl.classList.remove('show');
      boardEl.classList.remove('pre-round');
      onStart();
    }, ANNOUNCE_MS);
  }
  function clearAnnounce(announceEl, boardEl, timerId){
    if(timerId) clearTimeout(timerId);
    announceEl.classList.remove('show');
    boardEl.classList.remove('pre-round');
  }

  // Board orientation follows whoever is on move: White-to-move looks from
  // White's side (rank 8 at top, a-file at left); Black-to-move flips both.
  function buildLabels(flipped){
    rankLabelsEl.innerHTML='';
    const ranks = flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    ranks.forEach(r=>{
      const d=document.createElement('div');
      d.className='rlabel';
      d.textContent = r+1;
      rankLabelsEl.appendChild(d);
    });
    fileLabelsEl.innerHTML='';
    const files = flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    files.forEach(c=>{
      const d=document.createElement('div');
      d.className='flabel';
      d.textContent = 'abcdefgh'[c];
      fileLabelsEl.appendChild(d);
    });
  }
  buildLabels(false);

  function renderBoard(opponentColor, flipped){
    boardEl.innerHTML='';
    const ranks = flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    const files = flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    ranks.forEach(r=>{
      files.forEach(c=>{
        const idx = rcIdx(r,c);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0) ? 'dark' : 'light');
        sq.dataset.idx = idx;
        const piece = round.board[idx];
        if(piece){
          const wrap = document.createElement('span');
          wrap.className = 'piece-wrap';
          wrap.innerHTML = PIECE_SVG[piece.color + piece.type.toUpperCase()];
          sq.appendChild(wrap);
          if(piece.type!=='k' && piece.color===opponentColor){
            sq.classList.add('clickable');
          }
        }
        boardEl.appendChild(sq);
      });
    });
    boardEl.appendChild(arrowSvg1);
    renderMarks(boardEl, arrowSvg1, marks1, round.board);
  }

  function setTag(idx, category){
    if(round.locked) return;
    const sqEl = boardEl.querySelector('[data-idx="'+idx+'"]');
    if(!sqEl || !sqEl.classList.contains('clickable')) return;
    sqEl.classList.remove('tag-loose','tag-hanging');
    if(round.selected.get(idx) === category){
      round.selected.delete(idx);
    } else {
      round.selected.set(idx, category);
      sqEl.classList.add('tag-'+category);
    }
    updateSelCount();
  }

  function updateSelCount(){
    let loose=0, hanging=0;
    round.selected.forEach(cat=>{ if(cat==='loose') loose++; else hanging++; });
    selCountEl.textContent = round.selected.size===0
      ? '0 tagged'
      : loose+' loose \u00B7 '+hanging+' hanging tagged';
  }

  boardEl.addEventListener('contextmenu', (e)=>{
    e.preventDefault();
    if(round.locked) return;
    const sqEl = e.target.closest('.sq.clickable');
    if(!sqEl) return;
    const idx = Number(sqEl.dataset.idx);
    const isPrimary = e.metaKey || e.ctrlKey;
    const isAlt = e.altKey;
    if(isPrimary && !isAlt) setTag(idx, 'loose');
    else if(isAlt && !isPrimary) setTag(idx, 'hanging');
  });

  // Arrows/highlights live alongside tagging: any right-click that carries
  // ⌘/⌥ is reserved for the tag hotkeys above, so annotation only engages
  // on a plain (or pen-key) right-click/drag.
  wireAnnotations(
    boardEl,
    ()=>marks1,
    ()=> renderMarks(boardEl, arrowSvg1, marks1, round.board),
    (e)=> e.metaKey || e.ctrlKey || e.altKey
  );

  function startTimer(){
    clearInterval(round.timerId);
    round.timeLeft = settings.time;
    clockEl.textContent = fmtTime(round.timeLeft);
    clockEl.classList.remove('low');
    round.timerId = setInterval(()=>{
      round.timeLeft--;
      clockEl.textContent = fmtTime(round.timeLeft);
      if(round.timeLeft<=5) clockEl.classList.add('low');
      if(round.timeLeft<=0){
        clearInterval(round.timerId);
        finishRound();
      }
    }, 1000);
  }

  const SIDE_NAME = { w:'White', b:'Black' };

  function newRound(){
    // Clear the outgoing round's own interval before it's replaced below —
    // round.timerId belongs to the OLD round object here. startTimer()'s own
    // clearInterval(round.timerId) runs *after* reassignment and would only
    // ever clear the fresh null on the new object, leaking one interval per
    // round played and eventually making the clock run faster than 1x.
    clearInterval(round.timerId);
    roundNum++;
    resultBanner.style.display='none';
    submitBtn.disabled=false;
    clearBtn.disabled=false;
    clearMarksObj(marks1);

    const side = settings.sideToMove==='random'
      ? (Math.random()<0.5 ? 'w' : 'b')
      : (settings.sideToMove==='white' ? 'w' : 'b');
    const opponent = opp(side);
    const flipped = side==='b';

    sideDotEl.className = 'side-dot ' + side;
    hudModeTextEl.textContent = SIDE_NAME[side].toUpperCase() + ' TO MOVE';
    hudRoundEl.textContent = "Find " + SIDE_NAME[opponent] + "'s loose pieces \u00B7 Round " + roundNum + ' \u00B7 ' + settings.difficulty[0].toUpperCase()+settings.difficulty.slice(1);

    const gen = generatePosition(settings.difficulty, opponent);
    round = {
      board: gen.board,
      analysis: gen.analysis,
      side, opponent, flipped,
      selected: new Map(),
      locked: false,
      timeLeft: settings.time,
      timerId: null
    };
    updateSelCount();
    buildLabels(flipped);
    renderBoard(opponent, flipped);
    startTimer();
  }

  function finishRound(){
    if(round.locked) return;
    round.locked = true;
    clearInterval(round.timerId);
    submitBtn.disabled = true;
    clearBtn.disabled = true;
    clearMarksObj(marks1);
    renderMarks(boardEl, arrowSvg1, marks1);

    const looseSet = new Set(round.analysis.loose);
    const hangingSet = new Set(round.analysis.hanging);
    const useRing = settings.reveal==='ring';

    let correct=0, partial=0, falseAlarm=0;
    round.selected.forEach((cat, idx)=>{
      const sqEl = boardEl.querySelector('[data-idx="'+idx+'"]');
      sqEl.classList.remove('tag-loose','tag-hanging');
      const isLoose = looseSet.has(idx), isHanging = hangingSet.has(idx);
      if((cat==='loose' && isLoose) || (cat==='hanging' && isHanging)){
        correct++;
        sqEl.classList.add(useRing ? 'ring-correct' : 'mark-correct');
      } else if(isLoose || isHanging){
        partial++;
        sqEl.classList.add(useRing ? 'ring-partial' : 'mark-partial');
      } else {
        falseAlarm++;
        sqEl.classList.add(useRing ? 'ring-wrong' : 'mark-wrong');
      }
    });

    let missedLoose=0, missedHanging=0;
    looseSet.forEach(idx=>{
      if(!round.selected.has(idx)){
        missedLoose++;
        boardEl.querySelector('[data-idx="'+idx+'"]').classList.add('mark-missed-loose');
      }
    });
    hangingSet.forEach(idx=>{
      if(!round.selected.has(idx)){
        missedHanging++;
        boardEl.querySelector('[data-idx="'+idx+'"]').classList.add('mark-missed-hanging');
      }
    });

    const total = looseSet.size + hangingSet.size;
    const missed = missedLoose + missedHanging;
    const perfect = correct===total && falseAlarm===0 && partial===0 && total>0;
    if(perfect) playSolvedSound();

    stats.rounds++;
    stats.correctTotal += correct;
    stats.targetTotal += total;
    if(perfect){ stats.streak++; stats.best = Math.max(stats.best, stats.streak); }
    else { stats.streak = 0; }
    refreshStats();

    resultBanner.style.display='flex';
    resultLine.textContent = perfect ? 'Clean sweep' : (total===0 ? 'Quiet position' : 'Round complete');
    const timeUsed = settings.time - Math.max(round.timeLeft,0);
    const parts = [];
    parts.push('Found ' + correct + '/' + total);
    if(partial>0) parts.push(partial + ' mislabeled');
    parts.push(falseAlarm + ' false alarm(s)');
    parts.push(missed + ' missed');
    parts.push(timeUsed + 's used');
    resultSub.textContent = parts.join(' \u00B7 ');
  }

  onLeavePlay(()=>{ clearInterval(round.timerId); });
  submitBtn.addEventListener('click', finishRound);
  clearBtn.addEventListener('click', ()=>{
    if(round.locked) return;
    round.selected.forEach((cat, idx)=>{
      const sqEl = boardEl.querySelector('[data-idx="'+idx+'"]');
      if(sqEl) sqEl.classList.remove('tag-loose','tag-hanging');
    });
    round.selected.clear();
    updateSelCount();
    clearMarksObj(marks1);
    renderMarks(boardEl, arrowSvg1, marks1);
  });

  document.getElementById('next-round').addEventListener('click', newRound);

  document.getElementById('start-drill').addEventListener('click', ()=>{
    roundNum = 0;
    stats.rounds=0; stats.correctTotal=0; stats.targetTotal=0; stats.streak=0; stats.best=0;
    refreshStats();
    showView('play');
    newRound();
  });

