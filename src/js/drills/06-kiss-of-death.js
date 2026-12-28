  /* ================= DRILL 06: KISS OF DEATH (arcade) ================= */
  /* The motif: a white queen orthogonally adjacent to the black king gives a
     contact check that can never be blocked. Every square beside the king is
     covered by the queen herself EXCEPT the two diagonally behind him, away
     from the queen — so the whole position reduces to two questions: are
     those two squares sealed, and is the queen defended?

     The generator and mate logic below are byte-for-byte the same functions
     as gen/verify_kiss.js, which cross-checks them against real Stockfish on
     both the mate verdict and the exact count of legal replies. Last run:
     600/600 positions in exact agreement. */
  const KISS_KNIGHT_OFFSETS=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  function kIdxRC(i){ return [Math.floor(i/8), i%8]; }
  function kRcIdx(r,c){ return r*8+c; }
  function kOn(r,c){ return r>=0&&r<8&&c>=0&&c<8; }
  function kRand(n){ return Math.floor(Math.random()*n); }
  function kPick(a){ return a[kRand(a.length)]; }

  function kPathClear(board, fr,fc, sR,sC, dist){
    for(let i=1;i<dist;i++){ if(board[kRcIdx(fr+sR*i, fc+sC*i)]) return false; }
    return true;
  }
  function kAttacks(board, fromIdx, piece, toIdx){
    if(fromIdx===toIdx) return false;
    const [fr,fc]=kIdxRC(fromIdx), [tr,tc]=kIdxRC(toIdx);
    const dr=tr-fr, dc=tc-fc;
    switch(piece.type){
      case 'n': return KISS_KNIGHT_OFFSETS.some(([a,b])=>a===dr&&b===dc);
      case 'k': return Math.max(Math.abs(dr),Math.abs(dc))===1;
      case 'p': { const dir = piece.color==='w' ? 1 : -1; return dr===dir && Math.abs(dc)===1; }
      case 'b': { if(Math.abs(dr)!==Math.abs(dc)||dr===0) return false; return kPathClear(board,fr,fc,Math.sign(dr),Math.sign(dc),Math.abs(dr)); }
      case 'r': { if((dr===0)===(dc===0)) return false; const sR=dr===0?0:Math.sign(dr), sC=dc===0?0:Math.sign(dc); return kPathClear(board,fr,fc,sR,sC,Math.max(Math.abs(dr),Math.abs(dc))); }
      case 'q': { const diag=Math.abs(dr)===Math.abs(dc)&&dr!==0, str=(dr===0)!==(dc===0); if(!diag&&!str) return false; const sR=dr===0?0:Math.sign(dr), sC=dc===0?0:Math.sign(dc); return kPathClear(board,fr,fc,sR,sC,Math.max(Math.abs(dr),Math.abs(dc))); }
    }
    return false;
  }
  function kAttackersOf(board, target, color){
    const res=[];
    for(let i=0;i<64;i++){ const p=board[i]; if(!p||p.color!==color) continue; if(kAttacks(board,i,p,target)) res.push(i); }
    return res;
  }
  function kFindKing(board,color){
    for(let i=0;i<64;i++){ const p=board[i]; if(p&&p.type==='k'&&p.color===color) return i; }
    return -1;
  }
  function kMove(board, from, to){ const n=board.slice(); n[to]=n[from]; n[from]=null; return n; }

  function kBlackEscapes(board){
    const bk=kFindKing(board,'b');
    const [kr,kc]=kIdxRC(bk);
    const outs=[];
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      if(!dr&&!dc) continue;
      const r=kr+dr,c=kc+dc; if(!kOn(r,c)) continue;
      const t=kRcIdx(r,c), occ=board[t];
      if(occ&&occ.color==='b') continue;
      if(kAttackersOf(kMove(board,bk,t),t,'w').length===0) outs.push({type:'king',to:t});
    }
    const checkers=kAttackersOf(board,bk,'w');
    if(checkers.length===1){
      const cs=checkers[0];
      for(let i=0;i<64;i++){
        const p=board[i]; if(!p||p.color!=='b'||p.type==='k') continue;
        if(!kAttacks(board,i,p,cs)) continue;
        const nb=kMove(board,i,cs);
        if(kAttackersOf(nb,kFindKing(nb,'b'),'w').length===0) outs.push({type:'capture',from:i,to:cs});
      }
      const cp=board[cs];
      if(cp.type==='r'||cp.type==='b'||cp.type==='q'){
        const [cr,cc]=kIdxRC(cs);
        const sR=Math.sign(kr-cr), sC=Math.sign(kc-cc);
        const dist=Math.max(Math.abs(kr-cr),Math.abs(kc-cc));
        for(let s=1;s<dist;s++){
          const bsq=kRcIdx(cr+sR*s, cc+sC*s);
          if(board[bsq]) continue;
          for(let i=0;i<64;i++){
            const p=board[i]; if(!p||p.color!=='b'||p.type==='k') continue;
            let can=false;
            if(p.type==='p'){
              const [pr,pc]=kIdxRC(i), [br,bc]=kIdxRC(bsq);
              if(pc===bc){
                if(br===pr-1) can=true;
                else if(pr===6&&br===4&&!board[kRcIdx(5,pc)]) can=true;
              }
            } else can = kAttacks(board,i,p,bsq);
            if(!can) continue;
            const nb=kMove(board,i,bsq);
            if(kAttackersOf(nb,kFindKing(nb,'b'),'w').length===0) outs.push({type:'block',from:i,to:bsq});
          }
        }
      }
    }
    return outs;
  }
  function kIsMate(board){
    const bk=kFindKing(board,'b');
    if(kAttackersOf(board,bk,'w').length===0) return false;
    return kBlackEscapes(board).length===0;
  }
  function kSourcesAttacking(board, target, type, color){
    const out=[];
    for(let i=0;i<64;i++){
      if(board[i]) continue;
      const [r]=kIdxRC(i);
      if(type==='p' && (r===0||r===7)) continue;
      if(kAttacks(board,i,{type,color},target)) out.push(i);
    }
    return out;
  }

  const KISS_BANDS = {
    easy:   { decoys:[0,1], coverPrefersOccupy:0.5 },
    medium: { decoys:[2,4], coverPrefersOccupy:0.35 },
    hard:   { decoys:[5,8], coverPrefersOccupy:0.25 }
  };

  function kValid(board, q, wantMate){
    const bk=kFindKing(board,'b'), wk=kFindKing(board,'w');
    if(bk<0||wk<0) return false;
    const [br,bc]=kIdxRC(bk), [wr,wc]=kIdxRC(wk);
    if(Math.max(Math.abs(br-wr),Math.abs(bc-wc))<=1) return false;
    if(kAttackersOf(board,wk,'b').length>0) return false;
    for(let i=0;i<64;i++){
      const p=board[i]; if(!p||p.type!=='p') continue;
      const [r]=kIdxRC(i); if(r===0||r===7) return false;
    }
    const checkers=kAttackersOf(board,bk,'w');
    if(checkers.length!==1||checkers[0]!==q) return false;
    return kIsMate(board)===wantMate;
  }

  function kGenerate(difficulty, wantMate){
    const cfg = KISS_BANDS[difficulty] || KISS_BANDS.medium;
    for(let attempt=0; attempt<400; attempt++){
      const board = new Array(64).fill(null);
      const kr=kRand(8), kc=kRand(8);
      const bk=kRcIdx(kr,kc);
      const d=kPick([[1,0],[-1,0],[0,1],[0,-1]]);
      const dr=d[0], dc=d[1];
      if(!kOn(kr+dr,kc+dc)) continue;
      const q=kRcIdx(kr+dr,kc+dc);
      board[bk]={type:'k',color:'b'};
      board[q]={type:'q',color:'w'};

      const flights=[];
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        if(!a&&!b) continue;
        const r=kr+a,c=kc+b; if(!kOn(r,c)) continue;
        const t=kRcIdx(r,c); if(t===q) continue;
        if(kAttackersOf(kMove(board,bk,t),t,'w').length===0) flights.push(t);
      }
      if(flights.length===0) continue;

      const defType = kPick(['r','b','n','p','k']);
      const defSquares = kSourcesAttacking(board, q, defType, 'w');
      if(defSquares.length===0) continue;
      const defSq = kPick(defSquares);
      if(defType==='k'){
        const dk=kIdxRC(defSq);
        if(Math.max(Math.abs(dk[0]-kr),Math.abs(dk[1]-kc))<=1) continue;
      }
      board[defSq]={type:defType,color:'w'};

      const leaveOpen = wantMate ? -1 : kPick(flights);
      let sealFailed=false;
      for(const s of flights){
        if(s===leaveOpen) continue;
        if(Math.random()<cfg.coverPrefersOccupy){
          const sr=kIdxRC(s)[0];
          const t = (sr===0||sr===7) ? kPick(['n','b','r']) : kPick(['p','n','b','r']);
          board[s]={type:t,color:'b'};
        } else {
          const t = kPick(['r','b','n','p']);
          const srcs = kSourcesAttacking(board, s, t, 'w');
          if(srcs.length===0){ sealFailed=true; break; }
          board[kPick(srcs)]={type:t,color:'w'};
        }
      }
      if(sealFailed) continue;

      if(kFindKing(board,'w')<0){
        const spots=[];
        for(let i=0;i<64;i++){
          if(board[i]) continue;
          const rc=kIdxRC(i);
          if(Math.max(Math.abs(rc[0]-kr),Math.abs(rc[1]-kc))<=1) continue;
          spots.push(i);
        }
        if(spots.length===0) continue;
        board[kPick(spots)]={type:'k',color:'w'};
      }
      if(!kValid(board, q, wantMate)) continue;

      const band=cfg.decoys;
      const nDecoys = band[0] + kRand(band[1]-band[0]+1);
      for(let n=0;n<nDecoys;n++){
        const empties=[];
        for(let i=0;i<64;i++) if(!board[i]) empties.push(i);
        if(!empties.length) break;
        const sq=kPick(empties);
        const r=kIdxRC(sq)[0];
        const color = Math.random()<0.5 ? 'w':'b';
        const type = (r===0||r===7) ? kPick(['n','b','r','q']) : kPick(['p','n','b','r','q']);
        board[sq]={type,color};
        if(!kValid(board, q, wantMate)) board[sq]=null;
      }
      if(!kValid(board, q, wantMate)) continue;

      // Freeze the escape squares now, while the position is still in the
      // canonical orientation the verified engine expects. Everything after
      // this point reads the stored list instead of re-deriving it, so the
      // colour mirror below can never disagree with the Stockfish-checked logic.
      const kingEscapes = kBlackEscapes(board)
        .filter(e=>e.type==='king').map(e=>e.to);
      // A position can be "not mate" purely because some piece can capture the
      // queen, leaving the king itself with nowhere to run. Answering "escape"
      // there would be unwinnable — the drill then asks for a flight square
      // that does not exist — so those are not this drill's puzzles.
      if(!wantMate && kingEscapes.length===0) continue;
      return { board, kingIdx:bk, queenIdx:q, flights, isMate:wantMate,
               kingEscapes, defender:'b',
               openSquare: wantMate ? null : leaveOpen };
    }
    return null;
  }

  // Flips the position to the other colour so the pattern gets drilled from
  // both sides, not only "white queen hunting a black king". Mirroring the
  // ranks as well as swapping the colours is what keeps it sound: pawns are
  // the one piece whose attacks are direction-dependent, so a colour swap
  // without the rank flip would silently change which squares are covered.
  function kMirrorSides(pos){
    const flip = i => { const rc=kIdxRC(i); return kRcIdx(7-rc[0], rc[1]); };
    const board = new Array(64).fill(null);
    for(let i=0;i<64;i++){
      const p = pos.board[i];
      if(p) board[flip(i)] = { type:p.type, color: p.color==='w' ? 'b' : 'w' };
    }
    return {
      board,
      kingIdx: flip(pos.kingIdx),
      queenIdx: flip(pos.queenIdx),
      flights: pos.flights.map(flip),
      kingEscapes: pos.kingEscapes.map(flip),
      isMate: pos.isMate,
      defender: 'w',
      openSquare: pos.openSquare==null ? null : flip(pos.openSquare)
    };
  }

  /* ---------------- arcade run ---------------- */
  views['setup-kiss'] = document.getElementById('view-setup-kiss');
  views['play-kiss'] = document.getElementById('view-play-kiss');
  document.getElementById('card-kiss').addEventListener('click', ()=> showView('setup-kiss'));

  const settingsKiss = { difficulty:'medium', time:3.5 };
  (function(){
    const row = document.getElementById('kiss-diff-row');
    row.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        row.querySelectorAll('.toggle').forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        settingsKiss.difficulty = btn.dataset.val;
      });
    });
  })();

  wireCustomClock('kiss-time-row','kiss-time-custom',settingsKiss);

  const KISS_MAX_LIVES = 3;
  const KISS_POINT_SECONDS = 2.2;   // window to point at the flight square
  const KISS_BEST_KEY = 'wavyChessPrepKissBest';
  const boardElKiss = document.getElementById('kiss-board');
  const rankLabelsKiss = document.getElementById('kiss-rank-labels');
  const fileLabelsKiss = document.getElementById('kiss-file-labels');
  const timerFillKiss = document.getElementById('kiss-timer');
  const promptKiss = document.getElementById('kiss-prompt');
  const popKiss = document.getElementById('kiss-pop');
  const btnMateKiss = document.getElementById('kiss-btn-mate');
  const btnEscapeKiss = document.getElementById('kiss-btn-escape');
  const livesElKiss = document.getElementById('kiss-lives');
  const bannerKiss = document.getElementById('kiss-result-banner');
  const arcadeBarKiss = document.getElementById('kiss-arcade-bar');
  const marksKiss = newMarks();
  marksKiss.pos = ()=> posKiss ? { board:posKiss.board, turn:posKiss.defender } : null;
  const arrowSvgKiss = makeArrowOverlay();

  let runKiss = null;    // whole-run state
  let posKiss = null;    // current position
  let rafKiss = null;
  let timeoutKiss = null;
  let announceTimerKiss = null;
  const announceElKiss = document.getElementById('kiss-announce');
  const announceTextKiss = document.getElementById('kiss-announce-text');

  function buildLabelsKiss(flipped){
    rankLabelsKiss.innerHTML='';
    (flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0]).forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      rankLabelsKiss.appendChild(d);
    });
    fileLabelsKiss.innerHTML='';
    (flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7]).forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      fileLabelsKiss.appendChild(d);
    });
  }
  buildLabelsKiss(false);

  function renderBoardKiss(){
    boardElKiss.innerHTML='';
    const flipped = runKiss && runKiss.flipped;
    const ranksKiss = flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0];
    const filesKiss = flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
    for(const r of ranksKiss){
      for(const c of filesKiss){
        const idx=kRcIdx(r,c);
        const sq=document.createElement('div');
        sq.className='sq ' + (((r+c)%2===0)?'dark':'light');
        sq.dataset.idx=idx;
        const piece=posKiss.board[idx];
        if(piece){
          const wrap=document.createElement('span');
          wrap.className='piece-wrap';
          wrap.innerHTML=PIECE_SVG[piece.color+piece.type.toUpperCase()];
          sq.appendChild(wrap);
        }
        if(idx===posKiss.queenIdx) sq.classList.add('kiss-queen');
        boardElKiss.appendChild(sq);
      }
    }
    boardElKiss.appendChild(arrowSvgKiss);
    renderMarks(boardElKiss, arrowSvgKiss, marksKiss, posKiss.board);
  }
  wireAnnotations(
    boardElKiss,
    ()=>marksKiss,
    ()=> renderMarks(boardElKiss, arrowSvgKiss, marksKiss, posKiss.board)
  );

  function refreshHudKiss(){
    document.getElementById('kiss-score').textContent = runKiss.score;
    const comboEl = document.getElementById('kiss-combo');
    comboEl.textContent = '\u00D7' + kissMultiplier();
    comboEl.classList.toggle('combo-hot', runKiss.combo>=3);
    document.getElementById('kiss-bestcombo').textContent = runKiss.bestCombo;
    document.getElementById('kiss-solved').textContent = runKiss.solved;
    livesElKiss.innerHTML='';
    for(let i=0;i<KISS_MAX_LIVES;i++){
      const s=document.createElement('span');
      s.className='life'+(i<runKiss.lives?' on':'');
      s.textContent='\u2665';
      livesElKiss.appendChild(s);
    }
  }
  function kissMultiplier(){ return Math.min(5, 1+Math.floor(runKiss.combo/3)); }
  // The clock tightens as the combo climbs, but never below a floor a human
  // can actually react in.
  function kissRoundSeconds(){
    // The combo speed-up bottoms out at 1.2s — but never above the time the
    // player actually asked for, or a custom clock faster than that would be
    // silently ignored.
    const base = settingsKiss.time;
    const floor = Math.min(1.2, base);
    return Math.max(floor, base - Math.min(1.4, runKiss.combo*0.12));
  }

  function popKissText(text, bad){
    popKiss.textContent = text;
    popKiss.classList.toggle('bad', !!bad);
    popKiss.classList.remove('show');
    void popKiss.offsetWidth;   // restart the animation
    popKiss.classList.add('show');
  }

  function stopClockKiss(){
    if(rafKiss){ cancelAnimationFrame(rafKiss); rafKiss=null; }
    if(timeoutKiss){ clearTimeout(timeoutKiss); timeoutKiss=null; }
    if(announceTimerKiss){ clearTimeout(announceTimerKiss); announceTimerKiss=null; }
    announceElKiss.classList.remove('show');
    boardElKiss.classList.remove('pre-round');
  }

  // The deadline is owned by a real timer, not by requestAnimationFrame:
  // rAF stops firing whenever the page isn't compositing (backgrounded tab,
  // hidden panel), which would silently leave the round with no clock at all.
  // rAF only drives the smooth bar, and is allowed to miss frames.
  function startClockKiss(seconds){
    stopClockKiss();
    const total = (seconds!=null ? seconds : kissRoundSeconds())*1000;
    posKiss.deadline = performance.now() + total;
    timerFillKiss.className='timer-fill';
    timerFillKiss.style.transform = 'scaleX(1)';
    timeoutKiss = setTimeout(()=>{ answerKiss(null); }, total);
    const paint = ()=>{
      if(!posKiss || posKiss.answered){ rafKiss=null; return; }
      const frac = Math.max(0, (posKiss.deadline - performance.now())/total);
      timerFillKiss.style.transform = 'scaleX('+frac+')';
      timerFillKiss.className = 'timer-fill' + (frac<0.25?' danger':(frac<0.5?' warn':''));
      rafKiss = requestAnimationFrame(paint);
    };
    rafKiss = requestAnimationFrame(paint);
  }

  const SIDE_NAME_KISS = { w:'White', b:'Black' };

  function nextPositionKiss(){
    const wantMate = Math.random()<0.5;
    let generated = kGenerate(settingsKiss.difficulty, wantMate)
                 || kGenerate(settingsKiss.difficulty, !wantMate);
    if(!generated){ endRunKiss('Could not build a position \u2014 try another difficulty.'); return; }
    if(Math.random()<0.5) generated = kMirrorSides(generated);
    posKiss = generated;
    posKiss.answered = false;
    posKiss.awaitingSquare = false;
    // Disabling the buttons is not enough on its own — the M/E hotkeys would
    // still fire straight through the call-out and answer the round early.
    posKiss.inputOpen = false;
    btnMateKiss.disabled=true;
    btnEscapeKiss.disabled=true;
    promptKiss.innerHTML = 'Mate, or does it escape?';
    clearMarksObj(marksKiss);
    renderBoardKiss();
    // Show a full, neutral bar through the call-out — otherwise it sits there
    // still drained (and still red) from the round that just ended.
    timerFillKiss.className='timer-fill';
    timerFillKiss.style.transform='scaleX(1)';

    // Fight-game call-out, then the clock. The board stays blurred until the
    // announce ends so nobody gets a free look before the timer starts.
    announceTimerKiss = showAnnounce(announceElKiss, announceTextKiss, boardElKiss,
      SIDE_NAME_KISS[posKiss.defender] + ' to move', ()=>{
        announceTimerKiss = null;
        if(!runKiss || !runKiss.live || !posKiss || posKiss.answered) return;
        posKiss.inputOpen = true;
        btnMateKiss.disabled=false;
        btnEscapeKiss.disabled=false;
        playSound('move');
        startClockKiss();
      });
  }

  // Correct verdict of "escape" isn't scored until the player also points at
  // the square — that's what stops this being a coin flip.
  function answerKiss(said){
    if(!posKiss || posKiss.answered) return;
    // said===null is the clock expiring, which can only happen after the
    // call-out has cleared; every player-initiated answer waits for input.
    if(!posKiss.inputOpen && said!==null) return;
    if(said==='escape' && posKiss.isMate===false){
      // Committing to "escape" buys a short fresh window to point at the
      // square — otherwise a player who spent the clock deciding would have
      // no time left to answer the half that actually proves they saw it.
      posKiss.awaitingSquare = true;
      btnMateKiss.disabled=true;
      btnEscapeKiss.disabled=true;
      promptKiss.innerHTML = 'Now click the square the king <b>runs to</b>';
      startClockKiss(KISS_POINT_SECONDS);
      return;
    }
    resolveKiss(said, null);
  }

  function resolveKiss(said, clickedSquare){
    if(!posKiss || posKiss.answered) return;
    posKiss.answered = true;
    stopClockKiss();
    btnMateKiss.disabled=true;
    btnEscapeKiss.disabled=true;

    let correct;
    if(said===null) correct = false;                       // ran out of clock
    else if(posKiss.isMate) correct = (said==='mate');
    else correct = (said==='escape') && clickedSquare!=null &&
                   posKiss.kingEscapes.indexOf(clickedSquare)>=0;

    if(correct){
      runKiss.combo++;
      runKiss.solved++;
      runKiss.bestCombo = Math.max(runKiss.bestCombo, runKiss.combo);
      runKiss.score += 100 * kissMultiplier();
      playSound(posKiss.isMate ? 'checkmate' : 'move');
      popKissText(runKiss.combo>=3 ? '\u00D7'+kissMultiplier()+' COMBO' : (posKiss.isMate?'MATE':'ESCAPE'), false);
      arcadeBarKiss.classList.remove('flash-good'); void arcadeBarKiss.offsetWidth;
      arcadeBarKiss.classList.add('flash-good');
      setTimeout(()=>{ if(runKiss && runKiss.live) nextPositionKiss(); }, 420);
    } else {
      runKiss.combo = 0;
      runKiss.lives--;
      playSound('check');
      popKissText(said===null ? 'TOO SLOW' : 'MISS', true);
      boardElKiss.classList.remove('flash-bad'); void boardElKiss.offsetWidth;
      boardElKiss.classList.add('flash-bad');
      revealKiss();
      const delay = 1900;
      setTimeout(()=>{
        if(!runKiss || !runKiss.live) return;
        if(runKiss.lives<=0) endRunKiss(null);
        else nextPositionKiss();
      }, delay);
    }
    refreshHudKiss();
  }

  // On a miss, show the actual geometry: every flight square ringed, the open
  // one in red with a ghost king standing on it.
  function revealKiss(){
    posKiss.flights.forEach(f=>{
      const sqEl = boardElKiss.querySelector('[data-idx="'+f+'"]');
      if(!sqEl) return;
      const open = posKiss.kingEscapes.indexOf(f)>=0;
      sqEl.classList.add(open ? 'flight-open' : 'flight-sealed');
      if(open && !posKiss.board[f]){
        const wrap=document.createElement('span');
        wrap.className='piece-wrap';
        wrap.innerHTML=PIECE_SVG[posKiss.defender==='w' ? 'wK' : 'bK'];
        wrap.classList.add('settle');          // let the escaping king land
        sqEl.appendChild(wrap);
        sqEl.classList.add('ghost-king');
      }
    });
    promptKiss.innerHTML = posKiss.isMate
      ? 'That was <b>mate</b> \u2014 both flight squares sealed and the queen defended.'
      : 'It <b>escaped</b> \u2014 the red ring is the square the king slips to.';
  }

  boardElKiss.addEventListener('click', (e)=>{
    if(!posKiss || posKiss.answered || !posKiss.awaitingSquare) return;
    const sqEl = e.target.closest('.sq');
    if(!sqEl) return;
    resolveKiss('escape', Number(sqEl.dataset.idx));
  });

  onLeavePlay(()=>{ if(runKiss) runKiss.live=false; stopClockKiss(); });
  btnMateKiss.addEventListener('click', ()=> answerKiss('mate'));
  btnEscapeKiss.addEventListener('click', ()=> answerKiss('escape'));

  document.addEventListener('keydown', (e)=>{
    if(!runKiss || !runKiss.live) return;
    if(views['play-kiss'] && !views['play-kiss'].classList.contains('active')) return;
    if(e.metaKey||e.ctrlKey||e.altKey) return;
    const k = e.key.toLowerCase();
    if(k==='m'){ e.preventDefault(); answerKiss('mate'); }
    else if(k==='e'){ e.preventDefault(); answerKiss('escape'); }
  });

  function endRunKiss(message){
    stopClockKiss();
    if(runKiss) runKiss.live = false;
    btnMateKiss.disabled=true;
    btnEscapeKiss.disabled=true;
    timerFillKiss.style.transform='scaleX(0)';

    let best = 0;
    try{ best = Number(localStorage.getItem(KISS_BEST_KEY)) || 0; }catch(err){}
    const isRecord = runKiss && runKiss.score > best;
    if(isRecord){
      try{ localStorage.setItem(KISS_BEST_KEY, String(runKiss.score)); }catch(err){}
    }

    bannerKiss.style.display='flex';
    document.getElementById('kiss-result-line').textContent =
      message ? 'Run ended' : (isRecord ? 'New personal best' : 'Run over');
    document.getElementById('kiss-result-sub').textContent = message ? message :
      ['Score ' + runKiss.score, runKiss.solved + ' solved', 'best combo ' + runKiss.bestCombo,
       settingsKiss.difficulty[0].toUpperCase()+settingsKiss.difficulty.slice(1)].join(' \u00B7 ');
    document.getElementById('kiss-result-answer').innerHTML = message ? '' :
      (isRecord ? 'Previous best: <b>' + best + '</b>' : 'Personal best: <b>' + Math.max(best, runKiss.score) + '</b>');
    if(isRecord) playSolvedSound(); else playLoseSound();
  }

  function startRunKiss(){
    runKiss = { score:0, combo:0, bestCombo:0, solved:0, lives:KISS_MAX_LIVES, live:true, flipped:false };
    bannerKiss.style.display='none';
    popKiss.classList.remove('show');
    buildLabelsKiss(false);
    refreshHudKiss();
    nextPositionKiss();
  }

  document.getElementById('start-kiss-drill').addEventListener('click', ()=>{
    showView('play-kiss');
    startRunKiss();
  });
  document.getElementById('kiss-again').addEventListener('click', startRunKiss);
  // Leaving the view must kill the clock, or a backgrounded run keeps ticking.
  views['play-kiss'].addEventListener('transitionend', ()=>{});
  document.addEventListener('keydown', (e)=>{
    if(!runKiss || !runKiss.live) return;
    if(!views['play-kiss'].classList.contains('active')) return;
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.key==='x' || e.key==='X'){
      e.preventDefault();
      runKiss.flipped = !runKiss.flipped;
      buildLabelsKiss(runKiss.flipped);
      renderBoardKiss();
    }
  });
  document.querySelectorAll('[data-nav]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      if(runKiss && runKiss.live && !views['play-kiss'].classList.contains('active')){
        runKiss.live=false; stopClockKiss();
      }
    });
  });

