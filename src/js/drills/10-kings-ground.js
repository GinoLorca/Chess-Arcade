  /* ================= DRILL 09: KING'S GROUND (arcade) ================= */
  /* King endgames taught as territory rather than as puzzles. Kings may
     never stand adjacent, so the eight squares around your king are squares
     the enemy king literally cannot enter -- "I own this space" is a rule of
     the game, not a metaphor. Everything else follows from that.

     DETOUR is the scoring core and has an exact definition: shortest-path
     the enemy king to its goal with your control zone impassable, compare to
     the same search with your king removed, and the difference is how much
     longer you made its route. Shouldering becomes measurable.

     Play is on a beat. You act once per beat; miss it and you forfeit the
     turn while the enemy still moves. The enemy is a deterministic greedy
     pathfinder with fixed tie-breaks -- never random -- so its behaviour is
     learnable the way Pac-Man ghost behaviour is learnable. Randomness here
     would make the geometry unreadable, which is the opposite of the point.

     Territory overlays are shown ONLY in the post-round replay. Displaying
     them during play would answer the question the drill is asking. */

  const G_DIRS8 = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  function gIdx(A,r,c){ return r*A.N+c; }
  function gRC(A,i){ return [Math.floor(i/A.N), i%A.N]; }
  function gOn(A,r,c){ return r>=0&&r<A.N&&c>=0&&c<A.N; }
  function gCheb(A,a,b){ const [ar,ac]=gRC(A,a),[br,bc]=gRC(A,b); return Math.max(Math.abs(ar-br),Math.abs(ac-bc)); }
  function gAdj(A,a,b){ return a!==b && gCheb(A,a,b)===1; }
  function gZone(A,k){
    const out=new Set([k]); const [r,c]=gRC(A,k);
    for(const [dr,dc] of G_DIRS8){ const nr=r+dr,nc=c+dc; if(gOn(A,nr,nc)) out.add(gIdx(A,nr,nc)); }
    return out;
  }
  function gKingMoves(A, from, enemyKing, blockers){
    const res=[]; const [r,c]=gRC(A,from);
    const denied = enemyKing==null ? new Set() : gZone(A,enemyKing);
    for(const [dr,dc] of G_DIRS8){
      const nr=r+dr,nc=c+dc; if(!gOn(A,nr,nc)) continue;
      const t=gIdx(A,nr,nc);
      if(denied.has(t)) continue;
      if(blockers && blockers.has(t)) continue;
      res.push(t);
    }
    return res;
  }
  function gBfs(A, goalSet, blocked){
    const n=A.N*A.N, dist=new Array(n).fill(Infinity), q=[];
    for(const g of goalSet){ if(blocked && blocked.has(g)) continue; dist[g]=0; q.push(g); }
    let head=0;
    while(head<q.length){
      const cur=q[head++]; const [r,c]=gRC(A,cur);
      for(const [dr,dc] of G_DIRS8){
        const nr=r+dr,nc=c+dc; if(!gOn(A,nr,nc)) continue;
        const t=gIdx(A,nr,nc);
        if(blocked && blocked.has(t)) continue;
        if(dist[t]!==Infinity) continue;
        dist[t]=dist[cur]+1; q.push(t);
      }
    }
    return dist;
  }
  function gDetour(A, enemyKing, goalSet, myKing){
    const withMe=new Set(gZone(A,myKing)); withMe.delete(enemyKing);
    const dWith=gBfs(A,goalSet,withMe)[enemyKing];
    const dWithout=gBfs(A,goalSet,new Set())[enemyKing];
    if(dWithout===Infinity) return {detour:0,dWith,dWithout,sealed:false};
    if(dWith===Infinity) return {detour:Infinity,dWith,dWithout,sealed:true};
    return {detour:Math.max(0,dWith-dWithout),dWith,dWithout,sealed:false};
  }
  function gEnemyMove(A, state, goalSet){
    const legal=gKingMoves(A,state.bk,state.wk,new Set());
    if(!legal.length) return null;
    const field=new Set(gZone(A,state.wk)); field.delete(state.bk);
    const dist=gBfs(A,goalSet,field);
    let best=null,bestD=null;
    for(const t of legal){
      const d = dist[t]===Infinity ? 1e9 : dist[t];
      if(best===null || d<bestD || (d===bestD && t<best)){ best=t; bestD=d; }
    }
    return best;
  }
  function gGoals(A, mode, state){
    if(mode==='gatekeeper'){ const s=[]; for(let c=0;c<A.N;c++) s.push(gIdx(A,0,c)); return s; }
    if(mode==='bodycheck') return [state.target];
    if(mode==='escort'){
      const out=[];
      if(state.pawn!=null){
        out.push(state.pawn);
        const [pr,pc]=gRC(A,state.pawn);
        if(gOn(A,pr+1,pc)) out.push(gIdx(A,pr+1,pc));
        out.push(gIdx(A,A.N-1,pc));
      }
      return out;
    }
    return [];
  }
  function gPushTarget(A,state){
    if(state.pawn==null) return null;
    const [pr,pc]=gRC(A,state.pawn);
    if(pr+1>=A.N) return null;
    return gIdx(A,pr+1,pc);
  }
  function gCanPush(A,state){
    const t=gPushTarget(A,state);
    return t!=null && t!==state.wk && t!==state.bk;
  }
  function gOutcome(A, mode, state, turnsLeft){
    if(mode==='gatekeeper'){
      if(gRC(A,state.bk)[0]===0) return 'lose';
      if(turnsLeft<=0) return 'win';
      return null;
    }
    if(mode==='bodycheck'){
      if(state.wk===state.target) return 'win';
      if(state.bk===state.target) return 'lose';
      if(turnsLeft<=0) return 'lose';
      return null;
    }
    if(mode==='escort'){
      if(state.pawn==null) return 'lose';
      if(gRC(A,state.pawn)[0]===A.N-1) return 'win';
      if(turnsLeft<=0) return 'lose';
      return null;
    }
    return null;
  }
  function gGenerate(A, mode){
    for(let attempt=0; attempt<400; attempt++){
      const state={wk:null,bk:null,pawn:null,target:null};
      if(mode==='gatekeeper'){
        state.bk=gIdx(A,A.N-1,randInt(A.N));
        state.wk=gIdx(A,1+randInt(Math.max(1,A.N-3)),randInt(A.N));
      } else if(mode==='bodycheck'){
        state.target=gIdx(A,Math.floor(A.N/2),Math.floor(A.N/2));
        state.wk=gIdx(A,0,randInt(A.N));
        state.bk=gIdx(A,A.N-1,randInt(A.N));
        if(state.wk===state.target||state.bk===state.target) continue;
      } else if(mode==='escort'){
        const file=1+randInt(Math.max(1,A.N-2));
        state.pawn=gIdx(A,1,file);
        state.wk=gIdx(A,2,Math.max(0,Math.min(A.N-1,file+(randInt(3)-1))));
        state.bk=gIdx(A,Math.max(2,A.N-2-randInt(2)),randInt(A.N));
        if(state.wk===state.pawn||state.bk===state.pawn) continue;
        if(gCheb(A,state.bk,gIdx(A,A.N-1,file))<2) continue;
      }
      if(state.wk==null||state.bk==null||state.wk===state.bk) continue;
      if(gAdj(A,state.wk,state.bk)) continue;
      return state;
    }
    return null;
  }

  /* Exact escort solve, by retrograde analysis over (pawn x wk x bk x side).
     Escort positions ship only if this table says they are won, so the drill
     never hands you a theoretically lost pawn ending and asks you to win it.
     The table stores DISTANCE to promotion rather than a win flag -- with
     only a boolean, every win-preserving move looks equally good and even a
     perfect player shuffles between two winning squares without ever pushing
     the pawn. Built lazily on first Escort round (~30-80ms) and cached. */
  const G_INF = 0xFFFF;
  const _gEscortTables = new Map();
  function gBuildEscortTable(A){
    const n=A.N*A.N, dtw=new Uint16Array(n*n*n*2).fill(G_INF);
    const key=(wk,bk,pawn,side)=> ((pawn*n+wk)*n+bk)*2+side;
    const kmCache=new Map();
    function movesFor(from,other,blockPawn){
      // n is out of range for a square index, so it is a safe "no blocker"
      // sentinel; a real index like n-1 would collide with that square.
      const ck=(from*n+other)*n+(blockPawn==null?n:blockPawn);
      let v=kmCache.get(ck);
      if(v) return v;
      v=gKingMoves(A,from,other,blockPawn==null?null:new Set([blockPawn]));
      kmCache.set(ck,v);
      return v;
    }
    const legalPos=(wk,bk,pawn)=> wk!==pawn && bk!==wk && !gAdj(A,wk,bk);
    for(let pawn=0;pawn<n;pawn++){
      if(gRC(A,pawn)[0]!==A.N-1) continue;
      for(let wk=0;wk<n;wk++) for(let bk=0;bk<n;bk++){
        if(!legalPos(wk,bk,pawn)) continue;
        dtw[key(wk,bk,pawn,0)]=0; dtw[key(wk,bk,pawn,1)]=0;
      }
    }
    let changed=true, passes=0;
    while(changed && passes<300){
      changed=false; passes++;
      for(let pawn=0;pawn<n;pawn++){
        const [prow,pcol]=gRC(A,pawn);
        if(prow===0||prow===A.N-1) continue;
        const pushTo=gIdx(A,prow+1,pcol);
        for(let wk=0;wk<n;wk++){
          if(wk===pawn) continue;
          for(let bk=0;bk<n;bk++){
            if(!legalPos(wk,bk,pawn) || bk===pawn) continue;
            let best=G_INF;
            for(const mv of movesFor(wk,bk,pawn)){
              const v=dtw[key(mv,bk,pawn,1)]; if(v<best) best=v;
            }
            if(pushTo!==wk && pushTo!==bk){
              const v=dtw[key(wk,bk,pushTo,1)]; if(v<best) best=v;
            }
            if(best!==G_INF){
              const k0=key(wk,bk,pawn,0);
              if(best+1<dtw[k0]){ dtw[k0]=best+1; changed=true; }
            }
            const evasions=movesFor(bk,wk,null);
            let worst=0, allWin=true;
            if(!evasions.length){
              const v=dtw[key(wk,bk,pawn,0)];
              if(v===G_INF) allWin=false; else worst=v;
            } else {
              for(const mv of evasions){
                if(mv===pawn){ allWin=false; break; }
                const v=dtw[key(wk,mv,pawn,0)];
                if(v===G_INF){ allWin=false; break; }
                if(v>worst) worst=v;
              }
            }
            if(allWin){
              const k1=key(wk,bk,pawn,1);
              if(worst+1<dtw[k1]){ dtw[k1]=worst+1; changed=true; }
            }
          }
        }
      }
    }
    return {dtw,key};
  }
  function gEscortTable(A){
    if(!_gEscortTables.has(A.N)) _gEscortTables.set(A.N, gBuildEscortTable(A));
    return _gEscortTables.get(A.N);
  }
  function gGenerateEscort(A){
    const T=gEscortTable(A);
    for(let i=0;i<400;i++){
      const s=gGenerate(A,'escort');
      if(s && T.dtw[T.key(s.wk,s.bk,s.pawn,0)]!==G_INF) return s;
    }
    return gGenerate(A,'escort');
  }

  /* ---------------- run state + view ---------------- */
  views['setup-ground'] = document.getElementById('view-setup-ground');
  views['play-ground'] = document.getElementById('view-play-ground');
  document.getElementById('card-ground').addEventListener('click', ()=> showView('setup-ground'));

  const GROUND_MAX_LIVES = 3;
  const GROUND_BEST_KEY = 'wavyChessPrepGroundBest';
  const GROUND_MODES = {
    gatekeeper: { N:5, turns:12, label:'Hold the line',
      hint:'Hold the line. The enemy king is trying to reach the bottom row \u2014 keep him out until the clock runs out.' },
    bodycheck:  { N:5, turns:14, label:'Reach the beacon first',
      hint:'Both kings want the beacon. Racing straight for it loses \u2014 stand where he has to walk around you.' },
    escort:     { N:6, turns:26, label:'Get the package home',
      hint:'Walk the pawn to the far row. SPACE pushes it, WASD moves your king. Every position is winnable \u2014 finding how is the drill.' }
  };
  const settingsGround = { mode:'gatekeeper', time:1.2 };
  wireToggleRow('ground-mode-row','mode',settingsGround);
  wireCustomClock('ground-pace-row','ground-pace-custom',settingsGround);
  (function wireGroundModeHint(){
    const row=document.getElementById('ground-mode-row');
    const hint=document.getElementById('ground-mode-hint');
    row.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const cfg=GROUND_MODES[btn.dataset.val];
        if(cfg) hint.textContent = cfg.hint;
      });
    });
  })();

  const boardElGr = document.getElementById('ground-board');
  const marksGr = newMarks();
  // King's Ground has no board array: build one from the three pieces on
  // its N-wide grid (idx r*N+c, the same idx the marks use). You are White.
  marksGr.pos = ()=>{
    if(!posGr) return null;
    const N = posGr.A.N, s = posGr.state, b = new Array(N*N).fill(null);
    const put = (i, type, color)=>{ if(i!=null && i>=0 && i<N*N) b[i] = { type, color }; };
    put(s.wk, 'k', 'w'); put(s.bk, 'k', 'b'); put(s.pawn, 'p', 'w');
    return { board:b, turn:'w' };
  };
  const arrowSvgGr = makeArrowOverlay();
  const timerFillGr = document.getElementById('ground-timer');
  const promptGr = document.getElementById('ground-prompt');
  const popGr = document.getElementById('ground-pop');
  const livesElGr = document.getElementById('ground-lives');
  const bannerGr = document.getElementById('ground-result-banner');
  const arcadeBarGr = document.getElementById('ground-arcade-bar');
  const announceElGr = document.getElementById('ground-announce');
  const announceTextGr = document.getElementById('ground-announce-text');
  const hintElGr = document.getElementById('ground-hint');
  const legendElGr = document.getElementById('ground-legend');

  let runGr=null, posGr=null, rafGr=null, beatGr=null, announceTimerGr=null, replayGr=null;

  function renderBoardGr(overlay){
    const A=posGr.A, state=posGr.state;
    boardElGr.style.setProperty('--acols', A.N);
    boardElGr.innerHTML='';
    for(let r=A.N-1;r>=0;r--){
      for(let c=0;c<A.N;c++){
        const i=gIdx(A,r,c);
        const sq=document.createElement('div');
        sq.className='sq '+(((r+c)%2===0)?'dark':'light');
        sq.dataset.idx=i;
        if(posGr.mode==='gatekeeper' && r===0) sq.classList.add('goal-line');
        if(posGr.mode==='escort' && r===A.N-1) sq.classList.add('promo-line');
        if(posGr.mode==='bodycheck' && i===state.target) sq.classList.add('beacon');
        if(overlay){
          const mine=overlay.mine.has(i), his=overlay.his.has(i);
          if(i===overlay.pivot) sq.classList.add('terr-pivot');
          else if(mine&&his) sq.classList.add('terr-both');
          else if(mine) sq.classList.add('terr-mine');
          else if(his) sq.classList.add('terr-his');
        }
        let code=null;
        if(i===state.wk) code='wK';
        else if(i===state.bk) code='bK';
        else if(i===state.pawn) code='wP';
        if(code){
          sq.dataset.piece=code;
          const wrap=document.createElement('span');
          wrap.className='piece-wrap';
          wrap.innerHTML=PIECE_SVG[code];
          sq.appendChild(wrap);
        }
        boardElGr.appendChild(sq);
      }
    }
    boardElGr.appendChild(arrowSvgGr);
    renderMarks(boardElGr, arrowSvgGr, marksGr, null, A.N);
  }
  wireAnnotations(
    boardElGr,
    ()=>marksGr,
    ()=> renderMarks(boardElGr, arrowSvgGr, marksGr, null, posGr ? posGr.A.N : 8)
  );

  function refreshHudGr(){
    document.getElementById('ground-score').textContent=runGr.score;
    document.getElementById('ground-detour').textContent=runGr.detourTotal;
    document.getElementById('ground-round').textContent=runGr.round;
    document.getElementById('ground-turns').textContent=posGr?Math.max(0,posGr.turnsLeft):0;
    livesElGr.innerHTML='';
    for(let i=0;i<GROUND_MAX_LIVES;i++){
      const s=document.createElement('span');
      s.className='life'+(i<runGr.lives?' on':'');
      s.textContent='\u2665';
      livesElGr.appendChild(s);
    }
  }
  function popGrText(text,bad){
    popGr.textContent=text;
    popGr.classList.toggle('bad',!!bad);
    popGr.classList.remove('show'); void popGr.offsetWidth; popGr.classList.add('show');
  }
  function stopClockGr(){
    if(rafGr){ cancelAnimationFrame(rafGr); rafGr=null; }
    if(beatGr){ clearTimeout(beatGr); beatGr=null; }
    if(replayGr){ clearTimeout(replayGr); replayGr=null; }
    clearAnnounce(announceElGr, boardElGr, announceTimerGr);
    announceTimerGr=null;
  }
  function beatMsGr(){
    const base=settingsGround.time*1000;
    return Math.max(600, base - Math.min(base-600, (runGr.round-1)*120));
  }

  function startBeatGr(){
    if(rafGr){ cancelAnimationFrame(rafGr); rafGr=null; }
    if(beatGr){ clearTimeout(beatGr); beatGr=null; }
    const total=beatMsGr();
    const deadline=performance.now()+total;
    posGr.acted=false;
    // Clear last beat's callout, or a stale "DETOUR +100" sits there on
    // turns where nothing was actually scored.
    popGr.classList.remove('show');
    popGr.textContent='';
    timerFillGr.className='timer-fill';
    timerFillGr.style.transform='scaleX(1)';
    beatGr=setTimeout(resolveBeatGr, total);
    const paint=()=>{
      if(!posGr||posGr.done){ rafGr=null; return; }
      const frac=Math.max(0,(deadline-performance.now())/total);
      timerFillGr.style.transform='scaleX('+frac+')';
      timerFillGr.className='timer-fill'+(frac<0.25?' danger':(frac<0.5?' warn':''));
      rafGr=requestAnimationFrame(paint);
    };
    rafGr=requestAnimationFrame(paint);
  }

  // Player acts immediately on keypress so input feels responsive; the beat
  // is when the ENEMY answers. Missing the beat forfeits your action but the
  // enemy still moves, which is what makes tempo matter.
  function playerActGr(dir){
    if(!runGr||!runGr.live||!posGr||posGr.done||posGr.acted) return;
    const A=posGr.A, state=posGr.state;
    if(dir==='push'){
      if(posGr.mode!=='escort'||!gCanPush(A,state)) return;
      state.pawn=gPushTarget(A,state);
      posGr.acted=true;
      afterPlayerActionGr();
      return;
    }
    const [dr,dc]=dir;
    const [r,c]=gRC(A,state.wk);
    const nr=r+dr, nc=c+dc;
    if(!gOn(A,nr,nc)) return;
    const t=gIdx(A,nr,nc);
    const blockers=new Set(state.pawn!=null?[state.pawn]:[]);
    if(!gKingMoves(A,state.wk,state.bk,blockers).includes(t)) return;
    state.wk=t;
    posGr.acted=true;
    afterPlayerActionGr();
  }

  function afterPlayerActionGr(){
    const A=posGr.A, state=posGr.state;
    renderBoardGr(null);
    // Score the shouldering: how much longer is his route now than it would
    // be with my king off the board entirely?
    const d=gDetour(A,state.bk,gGoals(A,posGr.mode,state),state.wk);
    const val = d.sealed ? 6 : d.detour;
    if(val>posGr.bestDetour){
      const gained=val-posGr.bestDetour;
      posGr.bestDetour=val;
      runGr.detourTotal+=gained;
      runGr.score+=100*gained;
      posGr.pivotSq=state.wk;
      popGrText(d.sealed?'SEALED':'DETOUR +'+(100*gained),false);
      arcadeBarGr.classList.remove('flash-good'); void arcadeBarGr.offsetWidth;
      arcadeBarGr.classList.add('flash-good');
    }
    refreshHudGr();
    const out=gOutcome(A,posGr.mode,state,posGr.turnsLeft);
    if(out){ endRoundGr(out); }
  }

  function resolveBeatGr(){
    if(!runGr||!runGr.live||!posGr||posGr.done) return;
    const A=posGr.A, state=posGr.state;
    if(!posGr.acted){
      popGrText('MISSED BEAT',true);
      boardElGr.classList.remove('flash-bad'); void boardElGr.offsetWidth;
      boardElGr.classList.add('flash-bad');
    }
    const em=gEnemyMove(A,state,gGoals(A,posGr.mode,state));
    if(em!=null){
      if(posGr.mode==='escort' && em===state.pawn) state.pawn=null;
      state.bk=em;
    }
    posGr.turnsLeft--;
    renderBoardGr(null);
    refreshHudGr();
    const out=gOutcome(A,posGr.mode,state,posGr.turnsLeft);
    if(out){ endRoundGr(out); return; }
    startBeatGr();
  }

  // Two-second territory replay: immediate feedback without ever being a
  // crutch during play.
  function showReplayGr(then){
    const A=posGr.A, state=posGr.state;
    const mine=gZone(A,state.wk), his=gZone(A,state.bk);
    renderBoardGr({mine, his, pivot: posGr.pivotSq});
    legendElGr.style.display='flex';
    replayGr=setTimeout(()=>{
      replayGr=null;
      legendElGr.style.display='none';
      then();
    }, 2000);
  }

  function endRoundGr(outcome){
    if(!posGr||posGr.done) return;
    posGr.done=true;
    stopClockGr();
    timerFillGr.style.transform='scaleX(0)';
    if(outcome==='win'){
      runGr.score+=500;
      runGr.cleared++;
      playSound('checkmate');
      popGrText('GROUND HELD',false);
    } else {
      runGr.lives--;
      playSound('check');
      popGrText(posGr.mode==='gatekeeper'?'BREACHED':'LOST IT',true);
    }
    refreshHudGr();
    showReplayGr(()=>{
      if(!runGr||!runGr.live) return;
      if(runGr.lives<=0){ endRunGr(null); return; }
      runGr.round++;
      nextRoundGr();
    });
  }

  function nextRoundGr(){
    const cfg=GROUND_MODES[settingsGround.mode]||GROUND_MODES.gatekeeper;
    const A={N:cfg.N};
    const state = settingsGround.mode==='escort' ? gGenerateEscort(A) : gGenerate(A,settingsGround.mode);
    if(!state){ endRunGr('Could not build an arena.'); return; }
    posGr={ A, mode:settingsGround.mode, state, turnsLeft:cfg.turns,
            acted:false, done:false, bestDetour:0, pivotSq:null };
    promptGr.textContent=cfg.label;
    hintElGr.innerHTML = settingsGround.mode==='escort'
      ? '<span>WASD / arrows: move your king</span><span>\u00B7 SPACE: push the pawn</span>'
      : '<span>WASD / arrows: move your king</span>';
    // That rewrite drops the arrow-profile label; put it back at the end,
    // as on every other row.
    hintElGr.appendChild(annoMakeLabel());
    annoSyncLabels();
    renderBoardGr(null);
    refreshHudGr();
    announceTimerGr=showAnnounce(announceElGr, announceTextGr, boardElGr,
      'Round '+runGr.round, ()=>{
        announceTimerGr=null;
        if(!runGr||!runGr.live||!posGr||posGr.done) return;
        startBeatGr();
      });
  }

  document.addEventListener('keydown',(e)=>{
    if(!runGr||!runGr.live) return;
    if(!views['play-ground'].classList.contains('active')) return;
    if(e.metaKey||e.ctrlKey||e.altKey) return;
    const k=e.key.toLowerCase();
    let dir=null;
    if(k==='w'||e.key==='ArrowUp') dir=[1,0];
    else if(k==='s'||e.key==='ArrowDown') dir=[-1,0];
    else if(k==='a'||e.key==='ArrowLeft') dir=[0,-1];
    else if(k==='d'||e.key==='ArrowRight') dir=[0,1];
    else if(e.code==='Space'||e.key===' ') dir='push';
    if(dir){ e.preventDefault(); playerActGr(dir); }
  });

  // Tapping a square adjacent to your king moves there -- the game has to be
  // playable on a phone, where there is no keyboard.
  boardElGr.addEventListener('click',(e)=>{
    if(!runGr||!runGr.live||!posGr||posGr.done||posGr.acted) return;
    const sqEl=e.target.closest('.sq');
    if(!sqEl) return;
    const t=Number(sqEl.dataset.idx);
    const A=posGr.A, state=posGr.state;
    if(posGr.mode==='escort' && t===gPushTarget(A,state)){ playerActGr('push'); return; }
    const [kr,kc]=gRC(A,state.wk), [tr,tc]=gRC(A,t);
    if(Math.max(Math.abs(tr-kr),Math.abs(tc-kc))!==1) return;
    playerActGr([tr-kr, tc-kc]);
  });

  onLeavePlay(()=>{ if(runGr) runGr.live=false; stopClockGr(); });

  function endRunGr(message){
    stopClockGr();
    if(runGr) runGr.live=false;
    timerFillGr.style.transform='scaleX(0)';
    legendElGr.style.display='none';
    let best=0;
    try{ best=Number(localStorage.getItem(GROUND_BEST_KEY))||0; }catch(err){}
    const isRecord = runGr && runGr.score>best;
    if(isRecord){ try{ localStorage.setItem(GROUND_BEST_KEY,String(runGr.score)); }catch(err){} }
    bannerGr.style.display='flex';
    document.getElementById('ground-result-line').textContent =
      message ? 'Run ended' : (isRecord ? 'New personal best' : 'Run over');
    document.getElementById('ground-result-sub').textContent = message ? message :
      ['Score '+runGr.score, runGr.cleared+' held', 'detour '+runGr.detourTotal,
       settingsGround.mode[0].toUpperCase()+settingsGround.mode.slice(1)].join(' \u00B7 ');
    document.getElementById('ground-result-answer').innerHTML = message ? '' :
      (isRecord ? 'Previous best: <b>'+best+'</b>' : 'Personal best: <b>'+Math.max(best,runGr.score)+'</b>');
    if(isRecord) playSolvedSound(); else playLoseSound();
  }

  function startRunGr(){
    runGr={ score:0, detourTotal:0, cleared:0, round:1, lives:GROUND_MAX_LIVES, live:true };
    bannerGr.style.display='none';
    legendElGr.style.display='none';
    popGr.classList.remove('show'); popGr.textContent='';
    nextRoundGr();
  }

  document.getElementById('start-ground-drill').addEventListener('click', ()=>{
    showView('play-ground');
    startRunGr();
  });
  document.getElementById('ground-again').addEventListener('click', startRunGr);

