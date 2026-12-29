  /* ================= PUZZLE RUSH =================
     Chess.com's Puzzle Rush on Lichess's puzzle pool: puzzles start easy
     and climb steadily, a wrong move is a strike that moves straight on to
     the next puzzle (no retry), three strikes or the clock running out ends
     the rush, and nothing is ever reported back -- a rush never touches a
     puzzle rating, same as chess.com's.

     Puzzles come from GET /api/puzzle/batch/mix deliberately WITHOUT the
     saved Lichess token, even when one exists. Anonymous requests are
     banded by absolute rating (the spec's "1500 if anonymous" baseline:
     measured live: easiest ~650-1100, easier/normal ~1270-1470, harder
     ~1700-2000, hardest ~2000-2350) -- the same fixed easy-to-hard climb
     for everyone, like chess.com's. Sending a token would re-centre every band on the
     user's own puzzle rating instead. It also means Rush needs no Lichess
     account at all.

     Anonymous calls spend more of Lichess's per-IP fetch budget (roughly
     300 puzzles an hour), so fetched puzzles go into a local pool that
     survives across rushes and reloads, and each band is only refilled
     when it runs low: "Play again" usually starts with no network wait at
     all, and one rush costs a handful of puzzles of budget rather than a
     fresh hundred. Ids already played are remembered so the same puzzle
     doesn't come round again soon. */
  views['setup-rush'] = document.getElementById('view-setup-rush');
  views['play-rush'] = document.getElementById('view-play-rush');

  const RUSH_MODES = {
    '3':        { label:'3 Minute', seconds:180, hint:"Three minutes on the clock. Three strikes and you're out." },
    '5':        { label:'5 Minute', seconds:300, hint:"Five minutes on the clock. Three strikes and you're out." },
    'survival': { label:'Survival', seconds:0,   hint:'No clock at all. The rush only ends on your third strike.' }
  };
  const RUSH_TIERS = ['easiest','easier','normal','harder','hardest'];
  // Six puzzles from each of Lichess's five anonymous difficulty bands in
  // turn -- from under 1000 up past 2000 over the first two dozen puzzles, a
  // steeper climb than chess.com's own +50 a puzzle but starting far higher
  // than its 100, since Lichess serves nothing that easy. The top band has
  // no end, so it's drawn in blocks instead.
  const RUSH_TIER_LEN = 6;
  const RUSH_LAST_BLOCK = 10;
  const RUSH_FETCH_NB = 30;
  const RUSH_LOW_WATER = 10;
  const RUSH_MAX_STRIKES = 3;
  const RUSH_BEST_KEY = 'wavyChessPrepRushBest';
  const RUSH_POOL_KEY = 'wavyChessPrepRushPool';
  const RUSH_SEEN_MAX = 1500;
  // (worded to wrap as the old "on Lichess" text did: at 390px the view is centred whole, so a line
  // more or less here would move the board)
  const RUSH_TILES_HINT_LIVE = 'Every puzzle you attempt lands here. Once the rush is over, tap any of them to open it on a board and see the answer.';
  const RUSH_CHECK_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const RUSH_X_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

  const rushBoardEl = document.getElementById('rush-board');
  const rushRankLabelsEl = document.getElementById('rush-rank-labels');
  const rushFileLabelsEl = document.getElementById('rush-file-labels');
  const rushAnnounceEl = document.getElementById('rush-announce');
  const rushAnnounceTextEl = document.getElementById('rush-announce-text');
  const rushStatusEl = document.getElementById('rush-status');
  const rushSideDotEl = document.getElementById('rush-side-dot');
  const rushHudModeTextEl = document.getElementById('rush-hud-mode-text');
  const rushHudRoundEl = document.getElementById('rush-hud-round');
  const rushModeLabelEl = document.getElementById('rush-mode-label');
  const rushClockEl = document.getElementById('rush-clock');
  const rushTimerTrackEl = document.getElementById('rush-timer-track');
  const rushTimerEl = document.getElementById('rush-timer');
  const rushScoreEl = document.getElementById('rush-score');
  const rushScoreCardEl = document.getElementById('rush-score-card');
  const rushStrikesEl = document.getElementById('rush-strikes');
  const rushHudScoreEl = document.getElementById('rush-hud-score');
  const rushHudStrikesEl = document.getElementById('rush-hud-strikes');
  const rushHudClockEl = document.getElementById('rush-hud-clock');
  const rushEndLinkEl = document.getElementById('rush-end-link');
  const rushTurnBadgeEl = document.getElementById('rush-turn-badge');
  const rushTurnKingEl = document.getElementById('rush-turn-king');
  const rushTurnSideEl = document.getElementById('rush-turn-side');
  const rushTurnLabelEl = document.getElementById('rush-turn-label');
  let rushTurnShown = null;
  let rushTurnKingSrc = null;
  const rushTilesEl = document.getElementById('rush-tiles');
  const rushTilesHintEl = document.getElementById('rush-tiles-hint');
  const rushResultBanner = document.getElementById('rush-result-banner');
  const rushResultLineEl = document.getElementById('rush-result-line');
  const rushResultSubEl = document.getElementById('rush-result-sub');
  const rushErrorBanner = document.getElementById('rush-error-banner');
  const rushModeHintEl = document.getElementById('rush-mode-hint');

  // runRush = the whole rush (score, strikes, queued puzzles, attempts);
  // roundRush = the one puzzle currently on the board. rushToken is bumped
  // on every new puzzle, run end, restart and view change, so any timer or
  // await that outlives the thing it was for can tell and bail.
  let runRush = null;
  let roundRush = null;
  let rushSelected = null;
  let rushPreClickSelected = null;
  let rushToken = 0;
  let rushReplyTimer = null, rushNextTimer = null, rushRevealTimer = null;
  let rushClockTimeout = null, rushRaf = null, rushAnnounceTimer = null;
  const marksRush = newMarks();
  marksRush.pos = ()=> roundRush && roundRush.state ? { board:roundRush.state.board, turn:roundRush.state.turn, ep:roundRush.state.epSquare } : null;
  const arrowSvgRush = makeArrowOverlay();

  const settingsRush = { mode:5 };
  wireToggleRow('rush-mode-row','mode',settingsRush);
  document.getElementById('rush-mode-row').addEventListener('click', ()=>{
    const m = RUSH_MODES[String(settingsRush.mode)];
    if(m) rushModeHintEl.textContent = m.hint;
  });

  function rushLoadBests(){
    try{
      const b = JSON.parse(localStorage.getItem(RUSH_BEST_KEY));
      return (b && typeof b==='object') ? b : {};
    }catch(e){ return {}; }
  }
  function rushRenderBests(){
    const bests = rushLoadBests();
    const el = document.getElementById('rush-bests');
    el.innerHTML = '';
    Object.keys(RUSH_MODES).forEach(key=>{
      const card = document.createElement('div');
      card.className = 'rush-best';
      const lab = document.createElement('div');
      lab.className = 'rush-lab';
      lab.textContent = RUSH_MODES[key].label;
      const val = document.createElement('div');
      val.className = 'val';
      val.textContent = Number.isFinite(bests[key]) ? String(bests[key]) : '\u2014';
      card.appendChild(lab);
      card.appendChild(val);
      el.appendChild(card);
    });
  }
  rushRenderBests();

  function rushLoadPool(){
    let saved = null;
    try{ saved = JSON.parse(localStorage.getItem(RUSH_POOL_KEY)); }catch(e){}
    const tiers = {};
    RUSH_TIERS.forEach(t=>{
      const arr = (saved && saved.tiers && Array.isArray(saved.tiers[t])) ? saved.tiers[t] : [];
      tiers[t] = arr.filter(e=> e && e.id && Array.isArray(e.tokens) && e.tokens.length && Array.isArray(e.solution) && e.solution.length);
    });
    return { tiers, seen: (saved && Array.isArray(saved.seen)) ? saved.seen.slice(-RUSH_SEEN_MAX) : [] };
  }
  const rushPool = rushLoadPool();
  function rushSavePool(){
    try{ localStorage.setItem(RUSH_POOL_KEY, JSON.stringify(rushPool)); }catch(e){}
  }

  // Only the fields a rush needs, with the PGN already cut to the puzzle's
  // starting position (initialPly+1 plies: the last one is the opponent's
  // setup move that gets animated in, same convention as fetchNewPuzzle).
  // Split on anything that isn't a SAN character rather than just spaces,
  // so a stray newline in the PGN can't glue two moves together.
  function rushEntryFrom(item){
    const pz = item && item.puzzle, g = item && item.game;
    if(!pz || !g || typeof g.pgn!=='string' || !pz.id) return null;
    if(!Array.isArray(pz.solution) || !pz.solution.length || !Number.isInteger(pz.initialPly)) return null;
    const tokens = g.pgn.split(/[^a-zA-Z0-9+#=-]+/).filter(Boolean).slice(0, pz.initialPly+1);
    if(!tokens.length) return null;
    return { id:String(pz.id), rating:Number(pz.rating)||0, tokens, solution:pz.solution.map(String) };
  }

  // Lichess asks API clients to make one request at a time, so every Rush
  // fetch runs through one chain, and a band that's already being fetched
  // hands back the same promise instead of asking twice.
  let rushFetchChain = Promise.resolve();
  const rushInflight = {};
  function rushRefillTier(tier){
    if(rushInflight[tier]) return rushInflight[tier];
    const run = rushFetchChain.then(()=> rushFetchTierNow(tier));
    rushFetchChain = run.catch(()=>{});
    const tracked = run.finally(()=>{ if(rushInflight[tier]===tracked) delete rushInflight[tier]; });
    rushInflight[tier] = tracked;
    return tracked;
  }
  // Every fetch shares the one chain above, so a request that never
  // settles (Wi-Fi dropping mid-request, an iPad sleeping) would stall all
  // later ones for good. Give up after a while so it fails like any other
  // network error and Try again gets a fresh request.
  const RUSH_FETCH_TIMEOUT_MS = 15000;
  async function rushFetchTierNow(tier){
    const ctrl = typeof AbortController==='function' ? new AbortController() : null;
    const killer = ctrl ? setTimeout(()=> ctrl.abort(), RUSH_FETCH_TIMEOUT_MS) : null;
    let data;
    try{
      const res = await fetch('https://lichess.org/api/puzzle/batch/mix?nb='+RUSH_FETCH_NB+'&difficulty='+tier,
        ctrl ? { signal:ctrl.signal } : undefined);
      if(!res.ok){
        const err = new Error('HTTP '+res.status);
        err.status = res.status;
        throw err;
      }
      data = await res.json();
    } finally {
      clearTimeout(killer);
    }
    const pooled = new Set();
    RUSH_TIERS.forEach(t=> rushPool.tiers[t].forEach(e=> pooled.add(e.id)));
    const inRun = new Set(runRush ? runRush.queue.map(e=>e.id) : []);
    const seen = new Set(rushPool.seen);
    const fresh = [], repeats = [];
    ((data && data.puzzles) || []).forEach(item=>{
      const e = rushEntryFrom(item);
      if(!e || pooled.has(e.id) || inRun.has(e.id)) return;
      pooled.add(e.id);
      (seen.has(e.id) ? repeats : fresh).push(e);
    });
    // Lichess caches its anonymous pool for about a minute per band, so a
    // quick refill can come back with only puzzles already played. A
    // repeat beats stalling the rush with nothing to show.
    const add = fresh.length ? fresh : repeats;
    rushPool.tiers[tier] = rushPool.tiers[tier].concat(add);
    rushSavePool();
    return add.length;
  }

  function rushTierIndexFor(k){ return Math.min(RUSH_TIERS.length-1, Math.floor(k / RUSH_TIER_LEN)); }

  // Pulls a random block out of a band's pool into the run's queue, sorted
  // easiest-first so difficulty climbs inside the band too. Lichess's own
  // anonymous bands overlap rather than stack (measured live: "easier" and
  // "normal" both sit mostly around 1270-1340, and nothing lands between
  // roughly 1470 and 1690), so a band on its own can easily start BELOW
  // where the previous one ended. Preferring puzzles at least as hard as
  // the last one already queued keeps the climb from stepping backwards --
  // and it pulls "normal"'s few 1430-1470 puzzles forward to bridge most of
  // the gap up to "harder" -- falling back to the band's hardest remaining
  // puzzles only once nothing at that level is left.
  function rushDrawBlock(run, tier, want){
    const pool = rushPool.tiers[tier];
    const floor = run.queue.length ? run.queue[run.queue.length-1].rating : 0;
    const above = pool.filter(e=> e.rating >= floor);
    const below = pool.filter(e=> e.rating < floor).sort((a,b)=> b.rating - a.rating);
    const picked = [];
    while(picked.length < want && above.length){
      picked.push(above.splice(Math.floor(Math.random()*above.length), 1)[0]);
    }
    while(picked.length < want && below.length) picked.push(below.shift());
    const pickedIds = new Set(picked.map(e=>e.id));
    rushPool.tiers[tier] = pool.filter(e=> !pickedIds.has(e.id));
    picked.sort((a,b)=> a.rating - b.rating);
    picked.forEach(e=> run.queue.push(e));
    rushPool.seen = rushPool.seen.concat(picked.map(e=>e.id)).slice(-RUSH_SEEN_MAX);
    rushSavePool();
  }

  // Makes sure run.queue has a puzzle at index n, drawing from the local
  // pool and only touching the network when a band's pool is empty. Takes
  // the run explicitly (not the global) so an await that outlives a
  // restart can never draw puzzles into the NEXT run's queue -- and stops
  // once the run is over, so a refill landing after the clock runs out
  // (or after leaving) leaves its puzzles in the pool for the next rush.
  async function rushEnsureQueued(run, n){
    let refills = 0;
    while(runRush===run && !run.over && run.queue.length <= n){
      const k = run.queue.length;
      const tierIdx = rushTierIndexFor(k);
      const tier = RUSH_TIERS[tierIdx];
      if(!rushPool.tiers[tier].length){
        if(refills++ >= 2) return;
        const added = await rushRefillTier(tier);
        if(!added) return;
        continue;
      }
      const isLast = tierIdx === RUSH_TIERS.length-1;
      rushDrawBlock(run, tier, isLast ? RUSH_LAST_BLOCK : (tierIdx+1)*RUSH_TIER_LEN - k);
    }
  }

  // Keeps the bands the next several puzzles will come from stocked, in
  // the background, so crossing into a harder band never has to wait on
  // Lichess mid-rush.
  function rushPrefetch(run){
    const tiers = new Set();
    for(let k = run.queue.length; k <= run.idx + RUSH_TIER_LEN + 2; k++){
      tiers.add(RUSH_TIERS[rushTierIndexFor(k)]);
    }
    tiers.forEach(t=>{
      if(rushPool.tiers[t].length < RUSH_LOW_WATER) rushRefillTier(t).catch(()=>{});
    });
  }
  function rushWarmPool(){
    ['easiest','easier'].forEach(t=>{
      if(rushPool.tiers[t].length < RUSH_TIER_LEN) rushRefillTier(t).catch(()=>{});
    });
  }

  function buildLabelsRush(flipped){
    rushRankLabelsEl.innerHTML = '';
    (flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0]).forEach(r=>{
      const d = document.createElement('div'); d.className = 'rlabel'; d.textContent = r+1;
      rushRankLabelsEl.appendChild(d);
    });
    rushFileLabelsEl.innerHTML = '';
    (flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7]).forEach(c=>{
      const d = document.createElement('div'); d.className = 'flabel'; d.textContent = 'abcdefgh'[c];
      rushFileLabelsEl.appendChild(d);
    });
  }

  function rushCanMove(){
    return !!(runRush && runRush.live && roundRush && !roundRush.done && !roundRush.locked);
  }

  function renderBoardRush(){
    rushBoardEl.innerHTML = '';
    const r = roundRush;
    if(!r) return;
    rushDrawTurnKing(rushTurnShown);
    const st = r.state;
    const flipped = r.flipped;
    const ranks = flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0];
    const files = flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
    const canMove = rushCanMove();
    const activeFrom = canMove ? rushSelected : null;
    const targets = activeFrom!=null ? new Set(pzLegalMovesFrom(st, activeFrom).map(m=>m.to)) : null;
    const lm = r.lastMove;
    const checkedKing = pzIsInCheck(st, st.turn) ? findKing(st.board, st.turn) : -1;
    ranks.forEach(rank=>{
      files.forEach(file=>{
        const idx = rcIdx(rank,file);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((rank+file)%2===0)?'dark':'light');
        sq.dataset.idx = idx;
        if(lm && (idx===lm.from || idx===lm.to)){ sq.classList.add('last-move'); if(idx===lm.to) sq.classList.add('lm-to'); }
        if(idx===checkedKing) sq.classList.add('in-check');
        if(idx===r.missSq){ sq.classList.add('rush-miss'); sq.classList.add('ring-wrong'); }
        const piece = st.board[idx];
        if(piece){
          const wrap = document.createElement('span');
          wrap.className = 'piece-wrap';
          wrap.innerHTML = PIECE_SVG[piece.color+piece.type.toUpperCase()];
          sq.appendChild(wrap);
          if(canMove && piece.color===st.turn) sq.classList.add('draggable');
        }
        if(activeFrom===idx) sq.classList.add('picked');
        if(targets && targets.has(idx)){ sq.classList.add('move-dot'); sq.classList.add('movable'); }
        rushBoardEl.appendChild(sq);
      });
    });
    ccMarkPick(rushBoardEl, st);
    rushBoardEl.appendChild(arrowSvgRush);
    renderMarks(rushBoardEl, arrowSvgRush, marksRush, st.board);
  }

  wireAnnotations(
    rushBoardEl,
    ()=>marksRush,
    ()=>renderMarks(rushBoardEl, arrowSvgRush, marksRush, roundRush ? roundRush.state.board : []),
    null, null
  );

  function rushSetStatus(text, tone){
    rushStatusEl.textContent = text || '\u00a0'; rushStatusEl.toggleAttribute('data-blank', !text);      // (nothing to say: no pill behind it in Outer Space)
    rushStatusEl.style.color = tone==='bad' ? 'var(--bad)' : tone==='good' ? 'var(--good)' : '';
  }
  function rushRenderHud(){
    const r = roundRush;
    if(!r || !runRush){
      rushSideDotEl.className = 'side-dot w';
      rushHudModeTextEl.textContent = 'GET READY';
      rushRenderTurnBadge(null);
      return;
    }
    rushSideDotEl.className = 'side-dot ' + r.solverColor;
    rushHudModeTextEl.textContent = (r.solverColor==='w' ? 'WHITE' : 'BLACK') + ' TO MOVE';
    rushRenderTurnBadge(r.solverColor);
    rushHudRoundEl.textContent = 'Puzzle ' + (runRush.idx+1) + ' \u00b7 rating ' + r.entry.rating;
  }
  // The big side-to-move card left of the board (wide windows only; the
  // CSS hides it otherwise). Drawn with the board's own king artwork, like
  // Puzzles' turn card, so it follows the piece style and skin.
  function rushRenderTurnBadge(color){
    rushTurnBadgeEl.classList.remove('over');
    if(!color){
      rushTurnBadgeEl.classList.remove('flip');
      rushDrawTurnKing(null);
      rushTurnSideEl.innerHTML = '&#8212;';
      rushTurnLabelEl.textContent = 'Get ready';
    } else {
      rushDrawTurnKing(color);
      rushTurnSideEl.textContent = color==='w' ? 'White' : 'Black';
      rushTurnLabelEl.textContent = 'to move';
      if(rushTurnShown && rushTurnShown!==color){
        rushTurnBadgeEl.classList.remove('flip');
        // Only while the card is actually on screen: a pop queued on a
        // hidden card (under 1330px) would sit there and play the moment
        // the window widened or an iPad turned, long after the change.
        if(rushTurnBadgeEl.getClientRects().length){
          void rushTurnBadgeEl.offsetWidth;     // restart the pop if it's mid-play
          rushTurnBadgeEl.classList.add('flip');
        }
      }
    }
    rushTurnShown = color;
    rushPositionTurnBadge();
  }
  // Called from renderBoardRush too, so after a mid-rush piece-style or
  // skin change the card's king switches artwork the moment the board's
  // pieces do, not only at the next puzzle. Skips the DOM when unchanged.
  function rushDrawTurnKing(color){
    const src = color ? PIECE_SVG[color+'K'] : '';
    if(src === rushTurnKingSrc) return;
    rushTurnKingSrc = src;
    rushTurnKingEl.innerHTML = src ? '<span class="piece-wrap">' + src + '</span>' : '';
  }
  // Same centring as pzPositionRatingBadge: line the card's middle up
  // with the board's (the rank 4/5 boundary). offsetHeight, not the
  // bounding box, so the pop's scale() mid-animation can't skew it.
  function rushPositionTurnBadge(){
    if(getComputedStyle(rushTurnBadgeEl).position !== 'absolute'){
      rushTurnBadgeEl.style.top = '';
      rushTurnBadgeEl.classList.remove('flip');     // shrunk below 1330px mid-pop
      return;
    }
    const boardRect = rushBoardEl.getBoundingClientRect();
    const viewRect = views['play-rush'].getBoundingClientRect();
    if(!boardRect.height || !viewRect.height) return;
    const top = (boardRect.top - viewRect.top) + boardRect.height/2 - rushTurnBadgeEl.offsetHeight/2;
    rushTurnBadgeEl.style.top = Math.round(top) + 'px';
  }
  // Drop the class once the pop has played (or was cut off by leaving the
  // view): a CSS animation restarts whenever its element comes back from
  // display:none, so a leftover class would replay it on returning to Rush
  // or on widening past 1330px.
  ['animationend', 'animationcancel'].forEach(type=>
    rushTurnBadgeEl.addEventListener(type, ()=> rushTurnBadgeEl.classList.remove('flip')));
  window.addEventListener('resize', rushPositionTurnBadge);
  // Also re-centre whenever the view's own layout changes -- becoming
  // visible, the HUD wrapping onto a second line, the window crossing a
  // breakpoint -- none of which fire a window resize by themselves.
  if(typeof ResizeObserver==='function') new ResizeObserver(rushPositionTurnBadge).observe(views['play-rush']);

  function rushRenderScore(){
    rushScoreEl.textContent = rushHudScoreEl.textContent = runRush ? String(runRush.score) : '0';
  }
  function rushRenderStrikes(){
    [rushStrikesEl, rushHudStrikesEl].forEach(box=>{
      box.innerHTML = '';
      for(let i=0; i<RUSH_MAX_STRIKES; i++){
        const s = document.createElement('span');
        s.className = 'rush-strike' + (runRush && i < runRush.strikes ? ' on' : '');
        s.innerHTML = RUSH_X_SVG;
        box.appendChild(s);
      }
    });
  }
  // During a rush the tiles are just a record; once it's over each one
  // becomes a button that opens that puzzle on the analysis board (its Open
  // on Lichess link is one more click) -- chess.com also keeps the answers
  // hidden until the rush ends, then lets you open any of them.
  function rushRenderTiles(final){
    rushTilesEl.innerHTML = '';
    if(!runRush) return;
    runRush.attempts.forEach((a, i)=>{
      const tile = document.createElement(final ? 'button' : 'div');
      tile.className = 'rush-tile ' + (a.ok ? 'solved' : 'missed');
      tile.title = 'Puzzle ' + (i+1) + (a.ok ? ', solved' : ', missed') + (final ? ' - analyze it' : '');
      if(final){
        tile.type = 'button';
        tile.dataset.i = String(i);
        tile.setAttribute('aria-label', 'Analyze puzzle ' + (i+1) + (a.ok ? ', solved' : ', missed') + ', rating ' + a.rating);
      }
      tile.innerHTML = a.ok ? RUSH_CHECK_SVG : RUSH_X_SVG;
      const num = document.createElement('span');
      num.textContent = String(a.rating);
      tile.appendChild(num);
      rushTilesEl.appendChild(tile);
    });
    rushTilesEl.scrollTop = rushTilesEl.scrollHeight;
  }

  function rushFormatClock(ms){
    const s = Math.max(0, Math.ceil(ms/1000));
    return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0');
  }
  function rushPaintClock(ms){
    const total = runRush.cfg.seconds*1000;
    // Called every frame, but the digits change once a second: rewriting the
    // same text 60 times a second still makes the browser re-lay-out the
    // HUD and side panel each frame, which a slower iPad feels.
    const txt = rushFormatClock(ms);
    if(rushClockEl.textContent !== txt) rushClockEl.textContent = rushHudClockEl.textContent = txt;
    rushClockEl.classList.toggle('low', ms <= 10000);
    rushHudClockEl.classList.toggle('low', ms <= 10000);
    rushTimerEl.style.transform = 'scaleX(' + (total ? Math.max(0, Math.min(1, ms/total)) : 0) + ')';
    rushTimerEl.classList.toggle('warn', ms <= 30000 && ms > 10000);
    rushTimerEl.classList.toggle('danger', ms <= 10000);
  }
  function rushResetClockUi(){
    const cfg = runRush.cfg;
    rushModeLabelEl.textContent = cfg.label;
    if(cfg.seconds){
      rushTimerTrackEl.style.display = '';
      rushPaintClock(cfg.seconds*1000);
    } else {
      rushTimerTrackEl.style.display = 'none';
      rushClockEl.classList.remove('low');
      rushHudClockEl.classList.remove('low');
      rushClockEl.innerHTML = rushHudClockEl.innerHTML = '&#8734;';
    }
  }
  // Wall-clock deadline, not a countdown of ticks: requestAnimationFrame
  // pauses in a background tab, so it only ever PAINTS the clock; the
  // timeout (and a check inside every frame, in case a throttled
  // background timeout fires late) is what actually ends the rush.
  function rushBeginClock(){
    const run = runRush;
    if(!run || !run.cfg.seconds) return;
    run.endsAt = performance.now() + run.cfg.seconds*1000;
    clearTimeout(rushClockTimeout);
    rushClockTimeout = setTimeout(()=>{ if(runRush===run && run.live) rushEndRun('time'); }, run.cfg.seconds*1000 + 30);
    const tick = ()=>{
      if(runRush!==run || !run.live){ rushRaf = null; return; }
      const left = run.endsAt - performance.now();
      if(left <= 0){ rushRaf = null; rushEndRun('time'); return; }
      rushPaintClock(left);
      rushRaf = requestAnimationFrame(tick);
    };
    tick();
  }

  function rushStopAll(){
    rushToken++;
    clearTimeout(rushReplyTimer); clearTimeout(rushNextTimer); clearTimeout(rushRevealTimer); clearTimeout(rushClockTimeout);
    rushReplyTimer = rushNextTimer = rushRevealTimer = rushClockTimeout = null;
    if(rushRaf) cancelAnimationFrame(rushRaf);
    rushRaf = null;
    clearAnnounce(rushAnnounceEl, rushBoardEl, rushAnnounceTimer);
    rushAnnounceTimer = null;
    removePromoPickerRush();
  }

  function removePromoPickerRush(){
    const el = document.getElementById('rush-promo-picker');
    if(el) el.remove();
  }
  function showPromoPickerRush(sqEl, color, candidates){
    removePromoPickerRush();
    const myRound = roundRush;
    myRound.locked = true;
    const frame = rushBoardEl.closest('.board-frame');
    const frameRect = frame.getBoundingClientRect();
    const sqRect = sqEl.getBoundingClientRect();
    const picker = document.createElement('div');
    picker.className = 'promo-picker';
    picker.id = 'rush-promo-picker';
    picker.style.left = (sqRect.left - frameRect.left) + 'px';
    picker.style.top = (sqRect.top - frameRect.top) + 'px';
    function cleanup(){
      picker.remove();
      document.removeEventListener('pointerdown', onOutside, true);
      if(roundRush===myRound && !myRound.done) myRound.locked = false;
      renderBoardRush();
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
        e.stopPropagation();
        picker.remove();
        document.removeEventListener('pointerdown', onOutside, true);
        if(roundRush!==myRound || myRound.done) return;
        myRound.locked = false;
        rushTryMove(m);
      });
      picker.appendChild(btn);
    });
    frame.appendChild(picker);
    setTimeout(()=> document.addEventListener('pointerdown', onOutside, true), 0);
  }

  function rushResolveDrop(from, to){
    if(!rushCanMove()) return;
    rushSelected = null;
    const candidates = pzLegalMovesFrom(roundRush.state, from).filter(m=>m.to===to);
    if(!candidates.length){ renderBoardRush(); return; }
    if(candidates.length===1){ rushTryMove(candidates[0]); return; }
    showPromoPickerRush(rushBoardEl.querySelector('[data-idx="'+to+'"]'), roundRush.state.turn, candidates);
  }

  // Any move that delivers mate counts, even if it isn't the listed one --
  // mate ends the game, so there's nothing left to be "wrong" about (the
  // same rule lichess.org applies to its own puzzles).
  function rushTryMove(move){
    if(!rushCanMove()) return;
    const uci = idxToAlg(move.from) + idxToAlg(move.to) + (move.promotion||'');
    const after = pzApplyMoveRaw(roundRush.state, move);
    const mates = pzIsInCheck(after, after.turn) && pzAllLegalMoves(after).length===0;
    if(uci===roundRush.solution[roundRush.solIndex] || mates) rushApplySolverMove(move, after, mates);
    else rushMiss(move, after);
  }

  // Lock before animating, never re-render after: animatePieceMove renders
  // the new position synchronously and then runs its slide on that DOM, so
  // a second render straight afterward would wipe the animation out.
  function rushApplySolverMove(move, after, mates){
    const r = roundRush;
    r.state = after;
    r.lastMove = { from:move.from, to:move.to };
    r.solIndex++;
    r.locked = true;
    rushSelected = null;
    animatePieceMove(rushBoardEl, move.from, move.to, renderBoardRush);
    playSoundSequence(pzMoveSoundKeys(after, move, !!move.captured || !!move.isEP));
    if(mates || r.solIndex >= r.solution.length){ rushSolved(); return; }
    const myTok = rushToken;
    rushReplyTimer = setTimeout(()=> rushApplyReply(myTok), 320);
  }
  function rushApplyReply(myTok){
    const r = roundRush;
    if(myTok!==rushToken || !r || r.done || !runRush || !runRush.live) return;
    let res = null;
    try{ res = pzApplyUCI(r.state, r.solution[r.solIndex]); }catch(e){}
    if(!res){ rushSolved(); return; }
    r.state = res.next;
    r.lastMove = { from:res.move.from, to:res.move.to };
    r.solIndex++;
    const last = r.solIndex >= r.solution.length;
    r.locked = last;
    animatePieceMove(rushBoardEl, res.move.from, res.move.to, renderBoardRush);
    playSoundSequence(pzMoveSoundKeys(r.state, res.move, !!res.move.captured || !!res.move.isEP));
    if(last){ rushSolved(); return; }
    rushSetStatus('Keep going.');
  }

  function rushSolved(){
    const r = roundRush, run = runRush;
    if(!r || !run || r.done) return;
    r.done = true;
    r.locked = true;
    run.score++;
    run.highest = Math.max(run.highest, r.entry.rating);
    run.attempts.push({ id:r.entry.id, rating:r.entry.rating, ok:true, entry:r.entry });   // entry: for Analyze, from the result tiles
    rushRenderScore();
    rushRenderTiles(false);
    rushScoreCardEl.classList.remove('flash-good'); void rushScoreCardEl.offsetWidth; rushScoreCardEl.classList.add('flash-good');
    rushSetStatus('Correct!', 'good');
    const myTok = rushToken;
    rushNextTimer = setTimeout(()=>{
      if(myTok!==rushToken || runRush!==run || !run.live) return;
      run.idx++;
      rushLoadPuzzle();
    }, 420);
  }

  // Chess.com's rule: a wrong move ends that puzzle on the spot (a strike,
  // a red X on the piece) and the rush moves straight on -- no retry, and
  // the answer stays hidden until the rush is over.
  function rushMiss(move, after){
    const r = roundRush, run = runRush;
    r.done = true;
    r.locked = true;
    run.strikes++;
    run.attempts.push({ id:r.entry.id, rating:r.entry.rating, ok:false, entry:r.entry,
      miss:{ at:r.solIndex, uci:idxToAlg(move.from)+idxToAlg(move.to)+(move.promotion||'') } });   // Analyze shows the move that missed
    r.state = after;
    r.lastMove = null;
    r.missSq = move.to;
    rushSelected = null;
    animatePieceMove(rushBoardEl, move.from, move.to, renderBoardRush);
    playSound('check');
    const frame = rushBoardEl.closest('.board-frame');
    frame.classList.remove('flash-bad'); void frame.offsetWidth; frame.classList.add('flash-bad');
    rushRenderStrikes();
    rushRenderTiles(false);
    if(run.strikes >= RUSH_MAX_STRIKES){ rushEndRun('strikes'); return; }
    rushSetStatus('Strike ' + run.strikes + ' of ' + RUSH_MAX_STRIKES + '.', 'bad');
    const myTok = rushToken;
    rushNextTimer = setTimeout(()=>{
      if(myTok!==rushToken || runRush!==run || !run.live) return;
      run.idx++;
      rushLoadPuzzle();
    }, 800);
  }

  // A quick version of Puzzles' reveal: show the position one move early,
  // slide the opponent's setup move in, then hand over -- under half a
  // second, since the clock is running the whole time.
  function rushRevealAndUnlock(myTok){
    const r = roundRush;
    const unlock = ()=>{
      if(myTok!==rushToken || roundRush!==r || !runRush || !runRush.live) return;
      r.locked = false;
      rushSetStatus('Your move.');
      renderBoardRush();
    };
    if(!r.setupMove){ unlock(); return; }
    rushRevealTimer = setTimeout(()=>{
      if(myTok!==rushToken || roundRush!==r) return;
      const mv = r.setupMove;
      r.state = r.setupState;
      r.lastMove = { from:mv.from, to:mv.to };
      animatePieceMove(rushBoardEl, mv.from, mv.to, renderBoardRush);
      playSoundSequence(pzMoveSoundKeys(r.state, mv, !!mv.captured || !!mv.isEP));
      rushRevealTimer = setTimeout(unlock, 230);
    }, 240);
  }

  async function rushLoadPuzzle(){
    const run = runRush;
    if(!run || !run.live) return;
    const myTok = ++rushToken;
    clearTimeout(rushReplyTimer); clearTimeout(rushNextTimer); clearTimeout(rushRevealTimer);
    removePromoPickerRush();
    rushSelected = null;
    rushPreClickSelected = null;
    clearMarksObj(marksRush);
    if(run.queue.length <= run.idx){
      if(roundRush) roundRush.locked = true;
      rushSetStatus('Loading more puzzles\u2026');
      try{
        await rushEnsureQueued(run, run.idx);
      }catch(err){
        if(myTok===rushToken && runRush===run && run.live) rushEndRun('error', err);
        return;
      }
      if(myTok!==rushToken || runRush!==run || !run.live) return;
      if(run.queue.length <= run.idx){ rushEndRun('empty'); return; }
    }
    const entry = run.queue[run.idx];
    let replay = null;
    try{ replay = pzReplayPGNWithStates(entry.tokens); }catch(e){}
    if(!replay || !replay.plyStates || !replay.plyStates.length){
      // A PGN this engine can't replay -- drop it and quietly move on,
      // rather than handing the user a broken board or a strike.
      run.queue.splice(run.idx, 1);
      rushLoadPuzzle();
      return;
    }
    const { state, plyStates, moves } = replay;
    const hasReveal = plyStates.length >= 2 && moves.length >= 1;
    roundRush = {
      entry, solution:entry.solution, solIndex:0,
      state: hasReveal ? plyStates[plyStates.length-2] : state,
      setupState: state,
      setupMove: hasReveal ? moves[moves.length-1] : null,
      solverColor: state.turn, flipped: state.turn==='b',
      lastMove:null, missSq:null, locked:true, done:false
    };
    buildLabelsRush(roundRush.flipped);
    rushRenderHud();
    rushSetStatus('');
    renderBoardRush();
    if(!run.started){
      const go = ()=>{
        if(myTok!==rushToken || runRush!==run || !run.live) return;
        clearAnnounce(rushAnnounceEl, rushBoardEl, rushAnnounceTimer);
        rushAnnounceTimer = showAnnounce(rushAnnounceEl, rushAnnounceTextEl, rushBoardEl, 'Go!', ()=>{
          rushAnnounceTimer = null;
          if(myTok!==rushToken || runRush!==run || !run.live) return;
          run.started = true;
          if(!run.doorsSounded) playSound('matchStart');
          rushBeginClock();
          rushRevealAndUnlock(myTok);
        });
      };
      // Uptown: the doors open on the first puzzle, then "Go!" and the clock.
      if(uptownDoors()){ run.doorsSounded = true; playSound('matchStart'); showDoorsIntro({ onOpen: go }); }
      else go();
    } else {
      rushRevealAndUnlock(myTok);
    }
    rushPrefetch(run);
  }

  function rushShowError(err){
    rushSetStatus('');
    rushHudRoundEl.textContent = '\u2014';
    let line = "Couldn't reach Lichess";
    let sub = 'Puzzle Rush pulls its puzzles live from lichess.org, so it needs an internet connection.';
    if(err && err.status===429){
      line = 'Lichess needs a breather';
      sub = 'Too many puzzle requests in a short time. Wait about a minute, then try again.';
    } else if(err && err.status){
      line = 'Lichess API error (' + err.status + ')';
      sub = 'Try again in a moment.';
    } else if(!err){
      line = 'No puzzles came back';
      sub = 'Lichess sent an empty batch. Try again in a moment.';
    }
    document.getElementById('rush-error-line').textContent = line;
    document.getElementById('rush-error-sub').textContent = sub;
    rushErrorBanner.style.display = 'flex';
  }

  async function rushStartRun(){
    rushStopAll();
    const key = RUSH_MODES[String(settingsRush.mode)] ? String(settingsRush.mode) : '5';
    const run = {
      mode:key, cfg:RUSH_MODES[key], score:0, strikes:0, idx:0, queue:[], attempts:[],
      live:false, over:false, started:false, highest:0, endsAt:null
    };
    runRush = run;
    roundRush = null;
    rushSelected = null;
    rushPreClickSelected = null;
    clearMarksObj(marksRush);
    rushResultBanner.style.display = 'none';
    rushErrorBanner.style.display = 'none';
    rushEndLinkEl.innerHTML = '&larr; End rush';
    rushTilesHintEl.textContent = RUSH_TILES_HINT_LIVE;
    rushResetClockUi();
    rushRenderScore();
    rushRenderStrikes();
    rushRenderTiles(false);
    renderBoardRush();
    buildLabelsRush(false);
    rushRenderHud();
    rushHudRoundEl.textContent = 'Loading puzzles\u2026';
    rushSetStatus('Loading puzzles\u2026');
    const startTok = rushToken;
    try{
      await rushEnsureQueued(run, 0);
    }catch(err){
      if(startTok===rushToken && runRush===run) rushShowError(err);
      return;
    }
    if(startTok!==rushToken || runRush!==run) return;
    if(!run.queue.length){ rushShowError(null); return; }
    run.live = true;
    rushLoadPuzzle();
  }

  function rushEndRun(reason, err){
    const run = runRush;
    if(!run || !run.live) return;
    run.live = false;
    run.over = true;
    rushStopAll();
    const r = roundRush;
    if(r && !r.locked){ r.locked = true; rushSelected = null; renderBoardRush(); }
    if(run.cfg.seconds && run.started) rushPaintClock(reason==='time' ? 0 : Math.max(0, run.endsAt - performance.now()));
    const bests = rushLoadBests();
    const prev = Number.isFinite(bests[run.mode]) ? bests[run.mode] : null;
    const isBest = run.score > 0 && (prev===null || run.score > prev);
    if(isBest){
      bests[run.mode] = run.score;
      try{ localStorage.setItem(RUSH_BEST_KEY, JSON.stringify(bests)); }catch(e){}
    }
    rushRenderBests();
    // A rush Lichess cut short still keeps a best it earned (the score can
    // only be lower than a full run's), but its title says why it stopped
    // rather than letting "New personal best!" hide a lost connection.
    const cutShort = reason==='error' || reason==='empty';
    const status = err && err.status;
    const title = isBest && !cutShort ? 'New personal best!'
      : reason==='time' ? "Time's up"
      : reason==='strikes' ? 'Three strikes'
      : reason==='error' ? (status===429 ? 'Lichess needs a breather' : status ? 'Lichess API error' : 'Lost connection')
      : reason==='quit' ? 'Rush ended'
      : 'Out of puzzles';
    const bits = ['Score ' + run.score];
    if(isBest && cutShort) bits.push('still a new personal best');
    else if(isBest) bits.push(prev===null ? 'your first ' + run.cfg.label + ' rush' : 'previous best ' + prev);
    else if(prev!==null) bits.push('best ' + prev);
    if(run.highest) bits.push('hardest solved ' + run.highest);
    let sub = bits.join(' \u00b7 ');
    if(reason==='error'){
      sub += status===429 ? '. Too many puzzle requests in a short time, so wait about a minute before the next rush.'
        : status ? '. Lichess returned an error (' + status + ') for the next puzzle.'
        : ". Couldn't reach Lichess for the next puzzle.";
    }
    if(reason==='empty') sub += ". Lichess didn't send any more puzzles.";
    rushResultLineEl.textContent = title;
    rushResultSubEl.textContent = sub;
    rushResultBanner.style.display = 'flex';
    rushEndLinkEl.innerHTML = '&larr; Change mode';
    rushTurnBadgeEl.classList.add('over');     // nobody is to move any more
    rushSetStatus('');
    rushTilesHintEl.textContent = run.attempts.length
      ? 'Tap any puzzle to open it on a board and see the answer.'
      : 'No puzzles attempted this time.';
    rushRenderTiles(true);
    if(isBest) playSolvedSound(); else playLoseSound();
  }

  wireDrag(rushBoardEl, {
    canDragFrom: (idx)=>{
      if(!rushCanMove()) return false;
      const p = roundRush.state.board[idx];
      return !!p && p.color===roundRush.state.turn;
    },
    targetsFor: (from)=> pzLegalMovesFrom(roundRush.state, from).map(m=>m.to),
    onDrop: (from,to)=> rushResolveDrop(from,to)
  });
  // Same press-to-select / click-to-move / press-elsewhere-to-deselect
  // trio as Puzzles (see there for why selection happens on pointerdown
  // and why the click reads elementFromPoint rather than e.target).
  rushBoardEl.addEventListener('pointerdown', (e)=>{
    if(!rushCanMove() || e.button!==0) return;
    const sqEl = e.target.closest('.sq');
    if(!sqEl || !rushBoardEl.contains(sqEl)) return;
    const idx = Number(sqEl.dataset.idx);
    rushPreClickSelected = rushSelected;
    const piece = roundRush.state.board[idx];
    if(piece && piece.color===roundRush.state.turn && rushSelected!==idx){
      rushSelected = idx;
      renderBoardRush();
    }
  });
  rushBoardEl.addEventListener('click', (e)=>{
    if(!rushCanMove()) return;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const sqEl = under && under.closest ? under.closest('.sq') : null;
    if(!sqEl || !rushBoardEl.contains(sqEl)) return;
    const idx = Number(sqEl.dataset.idx);
    if(rushPreClickSelected!=null){
      const targets = pzLegalMovesFrom(roundRush.state, rushPreClickSelected).map(m=>m.to);
      if(targets.includes(idx) && idx!==rushPreClickSelected){
        rushResolveDrop(rushPreClickSelected, idx);
        return;
      }
    }
    if(rushPreClickSelected===idx){
      rushSelected = null;
      renderBoardRush();
      return;
    }
    const piece = roundRush.state.board[idx];
    if(!(piece && piece.color===roundRush.state.turn)){
      rushSelected = null;
      renderBoardRush();
    }
  });
  document.addEventListener('pointerdown', (e)=>{
    if(rushSelected!=null && !rushBoardEl.contains(e.target)){
      rushSelected = null;
      renderBoardRush();
    }
  }, true);

  // Leaving mid-rush (the home button, a menu link) just abandons it --
  // only a rush that actually ends counts toward a best.
  onLeavePlay(()=>{
    if(runRush){ runRush.live = false; runRush.over = true; }
    rushStopAll();
  });
  // "End rush" is how a Survival run finishes without taking three
  // strikes on purpose, so while a rush is live it ends it right here --
  // score, best and review tiles, like any other finish -- instead of
  // navigating away and throwing the run out. Once the rush is over it's a
  // plain back link again. Capture phase on document so this runs before
  // the button's own data-nav listener, which it then stops.
  document.addEventListener('click', (e)=>{
    if(!rushEndLinkEl.contains(e.target) || !runRush || !runRush.live) return;
    e.preventDefault();
    e.stopPropagation();
    rushEndRun('quit');
  }, true);

  document.getElementById('card-rush').addEventListener('click', ()=>{
    rushRenderBests();
    showView('setup-rush');
    rushWarmPool();
  });
  document.getElementById('start-rush-drill').addEventListener('click', ()=>{
    showView('play-rush');
    rushStartRun();
  });
  document.getElementById('rush-again').addEventListener('click', rushStartRun);
  // After the rush, a tile opens its puzzle on the analysis board (pzaFromRush).
  rushTilesEl.addEventListener('click', (e)=>{
    const t = e.target.closest('button.rush-tile');
    if(t && runRush && !runRush.live) pzaFromRush(Number(t.dataset.i));
  });
  document.getElementById('rush-retry').addEventListener('click', rushStartRun);

