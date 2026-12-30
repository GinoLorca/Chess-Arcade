  /* ---- Full screen (2026-11-23): the game over the whole window, as Repertoire Lab's full screen does (the app's own
     layout; the browser's own full screen is never asked for). A class on the view and one on body, nothing else: no
     board is rebuilt and nothing is redrawn, so a drag, a picked piece, a sent move and the clocks go on through a
     switch (the marks redraw themselves when the board's size changes: annoShowRO). Remembered on this device; the next
     game opens the same way, and so does the search for one. The button sits by your clock (in the HUD while there are
     no rows), the key is M: F is the blue pen. ---- */
  const OL_FULL_KEY = 'wavyChessPrepPlayFull';
  const olViewEl = document.getElementById('view-play-online'), olFullBtn = document.getElementById('ol-full-btn');
  let olFullPref = false, olFullDue = false, olFullHeld = null, olFullHeldAt = 0, olFullTap = null;
  try{ olFullPref = localStorage.getItem(OL_FULL_KEY)==='1'; }catch(e){}
  function olFullOn(){ return olViewEl.classList.contains('ol-full'); }
  function olFullPlace(){
    const me = document.getElementById('ol-me-row'), hud = olViewEl.querySelector('.hud');
    const game = olViewEl.classList.contains('ol-in-game'), host = game ? me : hud;
    if(olFullBtn.parentNode!==host) host.insertBefore(olFullBtn, game ? document.getElementById('ol-me-clock') : null);
  }
  function olFullPaint(){
    olFullDue = false;
    olFullPlace();
    const on = olFullPref && currentView==='play-online', was = olFullOn();
    const name = on ? 'Exit full screen' : 'Full screen';
    if(olFullBtn.getAttribute('aria-label')!==name){
      olFullBtn.setAttribute('aria-label', name);
      olFullBtn.title = name+' (M)';
      document.getElementById('ol-full-t').textContent = name;
    }
    if(on===was) return;
    olViewEl.classList.toggle('ol-full', on);
    document.body.classList.toggle('ol-full-on', on);
    try{ if(typeof osView==='function') osView(); }catch(e){}           // Outer Space: another picture of the page, so the station looks for its place anew
    if(!on) spotifyReserveWidgetSpace();
    if(currentView!=='play-online') return;
    window.scrollTo(0, 0);
    olFullPromo();
    olFullScroll();
    // an opening screen still up (VS, Uptown's doors) goes with the board; a friend's banner finds its spot again
    const vs = document.getElementById('vs-overlay'), doors = document.getElementById('doors-overlay');
    if(vs && vs.classList.contains('active')) placeOverBoard(vs);
    if(doors && doors.classList.contains('active')) placeOverBoard(doors, doorsTarget);
    if(chReady) chBannerSoon();
  }
  function olFullSet(on){
    olFullPref = !!on;
    try{ if(olFullPref) localStorage.setItem(OL_FULL_KEY, '1'); else localStorage.removeItem(OL_FULL_KEY); }catch(e){}
    olFullDue = olFullHeld!=null && (performance.now() - olFullHeldAt < 1500 || !!document.querySelector('.drag-ghost:not(.returning)'));
    if(!olFullDue) olFullPaint();
  }
  // a press on the board (a piece in the hand, a press on a dot, an arrow being drawn): a switch asked for meanwhile waits
  // for its end and its click. The squares moving under it lost the drop, or could play it on another square
  olBoardEl.addEventListener('pointerdown', (e)=>{ olFullHeld = e.pointerId; olFullHeldAt = performance.now(); }, true);
  ['pointerup', 'pointercancel'].forEach(t=> window.addEventListener(t, (e)=>{
    if(e.pointerId!==olFullHeld) return;
    olFullHeld = null;
    if(olFullDue) setTimeout(()=>{ if(olFullDue && olFullHeld==null) olFullPaint(); }, 60);
  }, true));
  // a promotion being chosen stays on its square, at the squares' new size; on a turned board (X) it opens upward where
  // the window ends below it, the queen still on the square
  function olFullPromo(){
    const p = document.getElementById('ol-promo-picker'), sq = p && olBoardEl.querySelector('[data-idx="'+p.dataset.to+'"]');
    if(!sq) return;
    const f = olBoardEl.closest('.board-frame').getBoundingClientRect(), r = sq.getBoundingClientRect();
    p.querySelectorAll('button').forEach(b=>{ b.style.width = b.style.height = r.width+'px'; });
    const up = r.top + p.offsetHeight > window.innerHeight && r.bottom >= p.offsetHeight;
    p.style.flexDirection = up ? 'column-reverse' : '';
    p.style.left = (r.left - f.left)+'px'; p.style.top = ((up ? r.bottom - p.offsetHeight : r.top) - f.top)+'px';
  }
  // the moves' box changed height: the last move stays in sight (the one you look at, on an older move)
  function olFullScroll(){
    const el = document.getElementById('ol-movelist');
    if(!roundOl || !el.offsetParent) return;
    const v = olIsLiveView() ? null : el.querySelector('.mv-viewed');
    if(!v) el.scrollTop = el.scrollHeight;
    else if(v.offsetTop < el.scrollTop + el.offsetTop || v.offsetTop + v.offsetHeight > el.scrollTop + el.offsetTop + el.clientHeight) el.scrollTop = v.offsetTop - el.offsetTop - el.clientHeight/2;
  }
  if(typeof ResizeObserver==='function') new ResizeObserver(()=>{ if(olFullOn()) olFullScroll(); }).observe(document.getElementById('ol-movelist'));
  window.addEventListener('resize', ()=>{ if(document.getElementById('ol-promo-picker')) olFullPromo(); });
  olFullBtn.addEventListener('click', (e)=>{
    olFullTap = e.clientX || e.clientY ? { x:e.clientX, y:e.clientY, t:performance.now(), eat:false } : null;
    olFullSet(!olFullPref);
  });
  // a double click (or tap) on the button: its second press isn't for what the switch put there (Offer draw, Abort, a square
  // of the board: with the king picked up it castled)
  ['pointerdown', 'click'].forEach(t=> window.addEventListener(t, (e)=>{
    const p = olFullTap;
    if(!p || olFullBtn.contains(e.target)) return;
    const now = performance.now();
    if(t==='click'){ if(!p.eat || now - p.t > 1500) return; p.eat = false; }
    else if(now - p.t < 500 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 32) p.eat = true;
    else { olFullTap = null; return; }
    p.t = now;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true));
  document.addEventListener('keydown', (e)=>{
    if(e.key!=='m' && e.key!=='M') return;
    if(currentView!=='play-online' || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if(document.querySelector('.modal-overlay.active')) return;      // Settings or the end box has the keys
    const a = document.activeElement, tag = a && a.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT' || (a && a.isContentEditable)) return;
    e.preventDefault();
    olFullSet(!olFullPref);
  });
  // leaving the screen (the leave hooks run before the view changes): off, the choice kept
  onLeavePlay(()=>{ if(olFullOn()){ olViewEl.classList.remove('ol-full'); document.body.classList.remove('ol-full-on'); spotifyReserveWidgetSpace(); } });

  function olFinishGame(){
    roundOl.phase='ended';
    clearInterval(roundOl.clockTimer);
    removePromoPickerOl();             // a promotion still being chosen can't be sent now
    if(roundOl.eventStreamHandle) roundOl.eventStreamHandle.abort();
    if(roundOl.gameStreamHandle) roundOl.gameStreamHandle.abort();
    document.getElementById('ol-live-controls').style.display='none';
    document.getElementById('ol-abort-controls').style.display='none';
    const myColor = roundOl.color==='white'?'w':'b';
    let line;
    if(roundOl.status==='draw' || roundOl.status==='stalemate') line='Draw';
    else if(roundOl.winner) line = (roundOl.winner===myColor) ? 'You won!' : 'You lost';
    else line = 'Game over';
    document.getElementById('ol-result-line').textContent = line;
    document.getElementById('ol-result-sub').textContent = OL_STATUS_LABELS[roundOl.status] || roundOl.status || '';
    document.getElementById('ol-result-banner').style.display='flex';
    // olApplyState has just drawn this final position: what made it a live board comes off without
    // a rebuild (a rebuild cut short the slide of your move that ended the game)
    olBoardEl.querySelectorAll('.sq.draggable').forEach(sq=> sq.classList.remove('draggable'));
    olPaintSelection();
    if(roundOl.winner){
      olShowKingDeath(roundOl.winner==='w' ? 'b' : 'w');
      if(roundOl.winner===myColor){
        playWinSound();
        celebrate(olBoardEl, 1);
      }
    }
    olAgainLabel();
    if(chReady) chBannerSoon();           // a friend's challenge held during the game shows now
    clearTimeout(olEndTimer);
    const R = roundOl;
    if(nowPlayingGame && R.gameId && String(nowPlayingGame.gameId).slice(0, 8)===String(R.gameId).slice(0, 8)){ nowPlayingGame = null; renderResumeBanner(); }
    hraWant(R);                           // reviewed by itself once you're done here
    let olEndWait = 1100; try{ if(typeof nnStamp==='function' && nnStamp(R)) olEndWait = 2600; }catch(e){}     // Grand Theft: the stamp is seen first
    olEndTimer = setTimeout(()=>{ if(roundOl===R && R.phase==='ended' && currentView==='play-online') olEndOpen(); }, olEndWait);
  }

  /* ---- The end of a game (as on chess.com): a box over the board with the result, "Review
     game" (Chess Arcade's analysis board, the game fetched from Lichess when it can) and "New
     game" at the same time control, seeking (or challenging the same AI level) at once. The
     banner under the board keeps both choices once the box is closed. ---- */
  let olEndTimer = 0;
  // "5+3", "\u00bd+0" (the clock in ms)
  function olTcText(initMs, incMs){
    const m = Number(initMs)/60000, frac = { 0.25:'\u00bc', 0.5:'\u00bd', 0.75:'\u00be' };
    return (frac[m] || String(Math.round(m*100)/100))+'+'+Math.round((Number(incMs)||0)/1000);
  }
  function olAgainLabel(){
    const f = roundOl && roundOl.full, b = document.getElementById('ol-again'), fr = olFriendOf(roundOl);
    const t = fr ? 'Challenge '+fr.name+' again' : f && f.clock ? 'New game \u00b7 '+olTcText(f.clock.initial, f.clock.increment) : 'Find another game';
    b.textContent = t;
    document.getElementById('ol-end-again').textContent = fr || (f && f.clock) ? t : 'New game';
  }
  function olEndOpen(){
    const R = roundOl;
    if(!R || R.phase!=='ended') return;
    const ov = document.getElementById('ol-end');
    document.getElementById('ol-end-title').textContent = document.getElementById('ol-result-line').textContent;
    document.getElementById('ol-end-sub').textContent = document.getElementById('ol-result-sub').textContent;
    const pl = document.getElementById('ol-end-players');
    pl.textContent = '';
    const side = (c)=>{
      const p = R.full ? R.full[c] : null, nm = c==='white' ? R.whiteName : R.blackName, sp = ghEl('span', 'ol-end-p', nm);
      if(p && p.rating!=null){ sp.appendChild(document.createTextNode(' ')); sp.appendChild(ghEl('span', 'ol-end-r', String(p.rating))); }
      if(c===R.color) sp.style.fontWeight = '700';
      return sp;
    };
    pl.appendChild(side('white')); pl.appendChild(ghEl('span', 'ol-end-vs', 'vs')); pl.appendChild(side('black'));
    olEndOpening(R);
    olAgainLabel();
    ov.classList.add('active');
    try{ document.getElementById('ol-end-review').focus({ preventScroll:true }); }catch(e){}
  }
  // the opening of the game that just ended, read against your Repertoire Lab lines (step 2, 2026-10-31): how far your
  // prep went, who left it, what your line has, and one tap to the move, or to learning the line. Games against
  // people only (a game against the computer is never sorted by your repertoire), and only once the game is over.
  let OL_END_G = null;
  function olEndOpening(R){
    const box = document.getElementById('ol-end-op');
    box.hidden = true; OL_END_G = null;
    if(!R || R.phase!=='ended' || !RP || !R.sanMoves || !R.sanMoves.length) return;
    let g = null, r = null;
    try{ g = olEndGame(R); r = rpResultNow(g); }catch(e){ r = null; }
    if(!r || r.kind==='norep' || r.color!==R.color) return;
    const t = hpTexts({ game:g, main:[] }, r), L = r.left || {};
    document.getElementById('ol-end-op-name').textContent = t.name + (t.sub || '');
    hpSet('ol-end-op-depth', t.depth);
    hpSet('ol-end-op-left', t.left);
    const go = document.getElementById('ol-end-op-go');
    const at = (L.who==='you' || L.who==='opp') && L.atPly!=null && L.played ? L.atPly : null;
    go.hidden = at==null;
    go.textContent = at==null ? '' : 'Review from '+rpMoveText(at, L.played);
    const l = rpLineFor(r), learn = document.getElementById('ol-end-op-learn'), pr = document.getElementById('ol-end-op-practice');
    learn.hidden = pr.hidden = !l;
    if(l) rlLineLinks(l, learn, pr);
    OL_END_G = { g, at };
    box.hidden = false;
  }
  document.getElementById('ol-end-op-go').addEventListener('click', ()=>{
    const e = OL_END_G;
    if(!e || e.at==null) return;
    olEndClose(false);
    ghOpenGame(e.g, { at:{ ply:e.at + 1 } });
  });
  function olEndClose(refocus){
    clearTimeout(olEndTimer);
    // the result seen: a friend's challenge held through the game shows now (the banner waits for this box)
    if(roundOl && roundOl.phase==='ended' && !roundOl.endDone){ roundOl.endDone = true; if(chReady) chBannerSoon(); }
    const ov = document.getElementById('ol-end');
    if(!ov.classList.contains('active')) return;
    ov.classList.remove('active');
    if(refocus) try{ document.getElementById('ol-again').focus({ preventScroll:true }); }catch(e){}
  }
  // the finished game as Game History knows a game; ghOpenGame fetches the whole one (opening,
  // clocks, PGN) from Lichess when it can, else opens this
  function olEndGame(R){
    R = R || roundOl;
    const f = R.full || {};
    const P = (c)=>{
      const p = f[c] || {}, out = { rating:p.rating };
      if(p.ai!=null) out.aiLevel = p.ai; else out.user = { id:String(p.id || (c==='white' ? R.whiteName : R.blackName) || '').toLowerCase(), name:p.name || (c==='white' ? R.whiteName : R.blackName), title:p.title || undefined };
      return out;
    };
    return { id:R.gameId, _summary:true, _me:R.color, moves:(R.sanMoves || []).join(' '), rated:!!f.rated, variant:'standard', speed:f.speed || '', perf:f.speed || '',
      status:R.status, winner: R.winner ? (R.winner==='w' ? 'white' : 'black') : undefined, createdAt:Date.now(), lastMoveAt:Date.now(),
      clock: f.clock ? { initial:Math.round(f.clock.initial/1000), increment:Math.round(f.clock.increment/1000) } : undefined,
      players:{ white:P('white'), black:P('black') } };
  }
  function olReview(){
    if(!roundOl || !roundOl.gameId) return;
    const g = olEndGame();
    olEndClose(false);
    ghOpenGame(g);
  }
  // another game like the one that ended: the same clock (and AI level), the color setting as is
  function olPlayAgain(){
    const R = roundOl, f = R && R.full;
    olEndClose(false);
    if(!f || !f.clock){ showView('setup-online'); return; }
    const time = f.clock.initial/60000, increment = Math.round(f.clock.increment/1000);
    // a friend game: the same terms to the same friend, waiting in Challenges' Sent (never a public seek)
    const fr = olFriendOf(R);
    if(fr){
      const tm = R.challenge.terms;
      olTeardown();
      chAgain(fr, { limit:Math.round(f.clock.initial/1000), inc:increment, rated:!!f.rated, color:(tm && tm.color) || 'random' });
      return;
    }
    olTeardown();
    if(f.ai!=null) startBotChallenge({ level:f.ai, time, increment, color:settingsBot.color });
    else startOnlineSeek({ time, increment, rated:f.rated, color:settingsOnline.color });
  }
  document.getElementById('ol-end-review').addEventListener('click', olReview);
  document.getElementById('ol-end-again').addEventListener('click', olPlayAgain);
  document.getElementById('ol-end-close').addEventListener('click', ()=> olEndClose(true));
  document.getElementById('ol-end').addEventListener('click', (e)=>{ if(e.target.id==='ol-end') olEndClose(true); });
  document.getElementById('ol-end').addEventListener('keydown', (e)=>{
    if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); olEndClose(true); }
    else if(e.key==='Tab'){
      const f = [...e.currentTarget.querySelectorAll('button, a[href]')].filter(el=> !el.closest('[hidden]') && el.offsetParent!==null);
      const i = f.indexOf(document.activeElement);
      if(!f.length || i < 0) return;                                  // somewhere else: the browser moves on
      if(e.shiftKey && i===0){ e.preventDefault(); f[f.length-1].focus(); }
      else if(!e.shiftKey && i===f.length-1){ e.preventDefault(); f[0].focus(); }
    }
  });
  onLeavePlay(()=> olEndClose(false));

