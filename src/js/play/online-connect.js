  /* ================= PLAY ONLINE =================
     A real Lichess game against a random opponent, via the Board API. Two
     long-lived NDJSON streams: the account's event stream (to learn when a
     game starts) and, after matching, that game's own state stream (moves,
     clocks, status). Needs a token with board:play.

     Non-obvious wrinkle worth flagging: Board API move strings encode
     castling as "king takes its own rook" (e.g. e1h1, not e1g1) even in a
     standard game -- olNormalizeUCI/olMoveToApiUCI translate between that
     and this engine's normal g1/c1-style castling on the way in and out. */

  views['setup-online'] = document.getElementById('view-setup-online');
  views['play-online'] = document.getElementById('view-play-online');
  document.getElementById('card-play-online').addEventListener('click', ()=>{
    const warn = document.getElementById('online-token-warning');
    if(warn) warn.style.display = getLichessToken() ? 'none' : '';
    showView('setup-online');
  });

  const settingsOnline = { time:5, increment:0, rated:true, color:'random', showRatings:true };
  document.getElementById('online-ratings-row').querySelectorAll('.toggle').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.getElementById('online-ratings-row').querySelectorAll('.toggle').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      settingsOnline.showRatings = btn.dataset.val==='on';
    });
  });

  (function wireOnlineTimeRow(){
    const row = document.getElementById('online-time-row');
    const customRow = document.getElementById('online-time-custom-row');
    const timeInput = document.getElementById('online-time-custom');
    const incInput = document.getElementById('online-inc-custom');
    const customBtn = row.querySelector('[data-val="custom"]');
    function select(btn){
      row.querySelectorAll('.toggle').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const isCustom = btn===customBtn;
      customRow.style.display = isCustom ? 'flex' : 'none';
      if(isCustom){
        settingsOnline.time = Math.max(0, Number(timeInput.value)||0);
        settingsOnline.increment = Math.max(0, Number(incInput.value)||0);
      } else {
        settingsOnline.time = Number(btn.dataset.time);
        settingsOnline.increment = Number(btn.dataset.inc);
      }
    }
    row.querySelectorAll('.toggle').forEach(btn=> btn.addEventListener('click', ()=> select(btn)));
    timeInput.addEventListener('input', ()=>{ settingsOnline.time = Math.max(0, Number(timeInput.value)||0); });
    incInput.addEventListener('input', ()=>{ settingsOnline.increment = Math.max(0, Number(incInput.value)||0); });
  })();

  document.getElementById('online-rated-row').querySelectorAll('.toggle').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.getElementById('online-rated-row').querySelectorAll('.toggle').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      settingsOnline.rated = btn.dataset.val==='rated';
    });
  });
  wireToggleRow('online-color-row','color',settingsOnline);

  /* ================= PLAY BOT =================
     A real Lichess game against Lichess's own AI, via POST /api/challenge/ai
     -- reuses every bit of Play Online's game-stream/move/resign machinery
     unchanged (same roundOl, same olBoardEl, same view-play-online), since
     a Board API game behaves identically once started regardless of how it
     started. The one real difference: a seek doesn't know its game ID until
     the account event stream reports one, so startOnlineSeek opens that
     stream first and waits; an AI challenge returns its game id and color
     directly in the POST response, so there's no waiting step and no event
     stream needed at all here. Needs challenge:write and bot:play on top of
     board:play -- Lichess scopes personal tokens at creation time, so an
     existing token has to be replaced with a new one that includes them,
     the same reconnect story as every other scope this app has ever added. */
  const settingsBot = { level:3, time:5, increment:3, color:'random' };
  wireToggleRow('bot-level-row','level',settingsBot);
  wireToggleRow('bot-color-row','color',settingsBot);
  (function wireBotTimeRow(){
    const row = document.getElementById('bot-time-row');
    const customRow = document.getElementById('bot-time-custom-row');
    const timeInput = document.getElementById('bot-time-custom');
    const incInput = document.getElementById('bot-inc-custom');
    const customBtn = row.querySelector('[data-val="custom"]');
    function select(btn){
      row.querySelectorAll('.toggle').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const isCustom = btn===customBtn;
      customRow.style.display = isCustom ? 'flex' : 'none';
      if(isCustom){
        settingsBot.time = Math.max(0, Number(timeInput.value)||0);
        settingsBot.increment = Math.max(0, Number(incInput.value)||0);
      } else {
        settingsBot.time = Number(btn.dataset.time);
        settingsBot.increment = Number(btn.dataset.inc);
      }
    }
    row.querySelectorAll('.toggle').forEach(btn=> btn.addEventListener('click', ()=> select(btn)));
    timeInput.addEventListener('input', ()=>{ settingsBot.time = Math.max(0, Number(timeInput.value)||0); });
    incInput.addEventListener('input', ()=>{ settingsBot.increment = Math.max(0, Number(incInput.value)||0); });
  })();

  views['setup-bot'] = document.getElementById('view-setup-bot');
  document.getElementById('card-play-bot').addEventListener('click', ()=>{
    const warn = document.getElementById('bot-token-warning');
    if(warn) warn.style.display = getLichessToken() ? 'none' : '';
    showView('setup-bot');
  });

  function startBotChallenge(over){
    const gen = ++olGeneration;
    const token = getLichessToken();
    const bot = over || settingsBot;

    roundOl = { phase:'seeking', gameId:null, color:null, state:null,
      wtime:0, btime:0, winc:0, binc:0, status:'created', winner:null,
      wdraw:false, bdraw:false, lastMoveCount:0, whiteName:'White', blackName:'Black',
      clockTimer:null, eventStreamHandle:null, seekHandle:null, gameStreamHandle:null,
      manualFlip:false, viewPly:null, isResume:false };
    hraTick();                            // the background reviews stop
    clearMarksObj(marksOl);

    showView('play-online');
    olSetPhaseSeeking();
    document.getElementById('ol-hud-round').textContent = 'Setting up your game\u2026';
    olStatusEl.textContent = 'Challenging the Lichess AI\u2026';

    const body = new URLSearchParams();
    body.set('level', String(bot.level));
    body.set('clock.limit', String(Math.round(bot.time*60)));
    body.set('clock.increment', String(bot.increment));
    if(bot.color && bot.color!=='random') body.set('color', bot.color);

    fetch('https://lichess.org/api/challenge/ai', {
      method:'POST',
      headers:{ 'Authorization':'Bearer '+token, 'Content-Type':'application/x-www-form-urlencoded' },
      body
    }).then(async (res)=>{
      if(olIsStale(gen) || !roundOl) return;
      if(!res.ok){
        let msg = 'HTTP '+res.status;
        try{ const errBody = await res.json(); if(errBody && errBody.error) msg = errBody.error; }catch(e){}
        throw new Error(msg);
      }
      const game = await res.json();
      if(olIsStale(gen) || !roundOl) return;
      roundOl.phase = 'connecting';
      roundOl.gameId = game.id;
      roundOl.color = game.player==='black' ? 'black' : 'white';
      olOpenGameStream(gen);
    }).catch(err=>{
      if(olIsStale(gen) || !roundOl) return;
      olShowError('Couldn\u2019t start a game with the AI.', err.message || 'Check your token has the challenge:write and bot:play scopes, then try again.');
    });
  }

  document.getElementById('start-bot-challenge').addEventListener('click', ()=>{
    if(!getLichessToken()){
      document.getElementById('bot-token-warning').style.display='';
      return;
    }
    startBotChallenge();
  });

  /* ---- generic NDJSON stream reader, shared by the event and game streams ---- */
  function readNDJSON(url, opts, onLine){
    const controller = new AbortController();
    const fetchOpts = Object.assign({}, opts, { signal: controller.signal });
    const promise = (async ()=>{
      const res = await fetch(url, fetchOpts);
      if(!res.ok){
        let msg = 'HTTP '+res.status;
        try{ const body = await res.json(); if(body && body.error) msg = body.error; }catch(e){}
        throw new Error(msg);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while(true){
        const { done, value } = await reader.read();
        if(done) break;
        buf += decoder.decode(value, { stream:true });
        let idx;
        while((idx = buf.indexOf('\n')) >= 0){
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx+1);
          if(line) onLine(JSON.parse(line));
        }
      }
    })();
    return { promise, abort: ()=>controller.abort() };
  }

  let roundOl = null;
  let olGeneration = 0;
  let olSelected = null;
  const olBoardEl = document.getElementById('ol-board');
  const olRankLabels = document.getElementById('ol-rank-labels');
  const olFileLabels = document.getElementById('ol-file-labels');
  const olStatusEl = document.getElementById('ol-status');
  const marksOl = newMarks();
  marksOl.pos = ()=>{ const s = olViewState(); return s ? { board:s.board, turn:s.turn, ep:s.epSquare } : null; };
  const arrowSvgOl = makeArrowOverlay();

  function olIsStale(gen){ return gen !== olGeneration; }

  function buildLabelsOl(flipped){
    olRankLabels.innerHTML='';
    (flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0]).forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      olRankLabels.appendChild(d);
    });
    olFileLabels.innerHTML='';
    (flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7]).forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      olFileLabels.appendChild(d);
    });
  }

  // Board API move strings use "king takes own rook" for every castle, even
  // in standard chess -- translate that to this engine's normal g1/c1-style
  // target before handing it to pzApplyUCI.
  function olNormalizeUCI(state, uci){
    const from = pzAlgToIdx(uci.slice(0,2));
    const toRaw = pzAlgToIdx(uci.slice(2,4));
    const piece = state.board[from];
    const targetPiece = state.board[toRaw];
    if(piece && piece.type==='k' && targetPiece && targetPiece.type==='r' && targetPiece.color===piece.color){
      const [fr,fc] = idxRC(from);
      const [,tc] = idxRC(toRaw);
      const newTo = rcIdx(fr, tc>fc ? 6 : 2);
      return idxToAlg(from) + idxToAlg(newTo) + uci.slice(4);
    }
    return uci;
  }
  // ...and the reverse: this engine's move -> the king-to-rook string the
  // Board API's move endpoint expects.
  function olMoveToApiUCI(move){
    if(move.isCastle){
      const back = idxRC(move.from)[0];
      const rookFile = move.isCastle==='K' ? 7 : 0;
      return idxToAlg(move.from) + idxToAlg(rcIdx(back, rookFile)) + (move.promotion||'');
    }
    return idxToAlg(move.from) + idxToAlg(move.to) + (move.promotion||'');
  }

  function fmtClockOl(ms){
    ms = Math.max(0, ms);
    const totalSec = Math.floor(ms/1000);
    const m = Math.floor(totalSec/60), s = totalSec%60;
    return m+':'+String(s).padStart(2,'0');
  }

  // manualFlip (the 'x' shortcut) inverts whatever orientation the game
  // would otherwise use -- XOR, not an override, so it still tracks color
  // swaps correctly if that ever changes mid-flow.
  function olIsFlipped(){
    if(!roundOl) return false;
    return (roundOl.color==='black') !== !!roundOl.manualFlip;
  }
  // viewPly===null means "follow the live position"; a number means the
  // user has stepped back with the arrow keys or clicked a move in the
  // list. plyStates[0] is the start position, plyStates[N] is the position
  // after ply N.
  function olEffectivePly(){
    if(!roundOl || !roundOl.plyStates) return 0;
    const max = roundOl.plyStates.length-1;
    return roundOl.viewPly==null ? max : Math.max(0, Math.min(max, roundOl.viewPly));
  }
  function olViewState(){
    if(!roundOl || !roundOl.plyStates) return roundOl && roundOl.state;
    return roundOl.plyStates[olEffectivePly()];
  }
  function olIsLiveView(){ return !roundOl || roundOl.viewPly==null; }

  const MATERIAL_START = { p:8, n:2, b:2, r:2, q:1 };
  const MATERIAL_VALUE = { p:1, n:3, b:3, r:5, q:9 };
  const MATERIAL_ORDER = ['q','r','b','n','p'];
  function olMaterialInfo(board){
    const counts = { w:{p:0,n:0,b:0,r:0,q:0}, b:{p:0,n:0,b:0,r:0,q:0} };
    for(const cell of board){
      if(cell && cell.type!=='k') counts[cell.color][cell.type]++;
    }
    const capturedByWhite = {}, capturedByBlack = {};
    let diff = 0;
    for(const t of MATERIAL_ORDER){
      const missingBlack = MATERIAL_START[t] - counts.b[t];
      const missingWhite = MATERIAL_START[t] - counts.w[t];
      if(missingBlack > 0) capturedByWhite[t] = missingBlack;
      if(missingWhite > 0) capturedByBlack[t] = missingWhite;
      diff += MATERIAL_VALUE[t] * (counts.w[t]-counts.b[t]);
    }
    return { capturedByWhite, capturedByBlack, diff };
  }
  function olMaterialHtml(captured, color, diff, showDiff){
    let html = '';
    for(const t of MATERIAL_ORDER){
      const n = captured[t] || 0;
      for(let i=0;i<n;i++) html += '<span class="ol-material-icon">'+escapeHtml(MATERIAL_GLYPH[color+t])+'</span>';
    }
    if(showDiff && diff>0) html += '<span class="ol-material-diff">+'+diff+'</span>';
    return html;
  }
  const MATERIAL_GLYPH = {
    wp:'\u2659', wn:'\u2658', wb:'\u2657', wr:'\u2656', wq:'\u2655',
    bp:'\u265f', bn:'\u265e', bb:'\u265d', br:'\u265c', bq:'\u265b'
  };
  function olRenderMaterial(board){
    const oppEl = document.getElementById('ol-opp-material');
    const meEl = document.getElementById('ol-me-material');
    if(!oppEl || !meEl || !roundOl) return;
    const { capturedByWhite, capturedByBlack, diff } = olMaterialInfo(board);
    const myWhite = roundOl.color==='white';
    // Captured-by-me pieces (what I've taken from them) show on my own
    // row; the +N total only appears on whichever side is actually ahead.
    const meCaptured = myWhite ? capturedByWhite : capturedByBlack;
    const oppCaptured = myWhite ? capturedByBlack : capturedByWhite;
    const myDiff = myWhite ? diff : -diff;
    // every board render comes through here: a row whose pieces haven't changed isn't rewritten
    // (a rewrite cost a second style and layout pass before the board could paint)
    const meHtml = olMaterialHtml(meCaptured, myWhite?'b':'w', myDiff, myDiff>0), oppHtml = olMaterialHtml(oppCaptured, myWhite?'w':'b', -myDiff, myDiff<0);
    if(meEl._olHtml!==meHtml){ meEl.innerHTML = meHtml; meEl._olHtml = meHtml; }
    if(oppEl._olHtml!==oppHtml){ oppEl.innerHTML = oppHtml; oppEl._olHtml = oppHtml; }
  }

  // The move that led to ply p of the game shown, as its from and to squares (the two chess.com and Lichess light up, the
  // user 2026-11-10): read off the positions before and after, so your move as you make it, theirs, a takeback and an older
  // move you step back to all show their own. Castling: the king's two squares; en passant and promotion just work.
  function olLastMove(p){
    const P = roundOl && roundOl.plyStates;
    if(!P || p < 1 || !P[p] || !P[p-1]) return null;
    const a = P[p-1].board, b = P[p].board, me = P[p-1].turn, from = [], to = [];
    for(let i = 0; i < 64; i++){
      const x = a[i], y = b[i], had = !!x && x.color===me, has = !!y && y.color===me;
      if(had && !(has && y.type===x.type)) from.push(i);
      if(has && !(had && x.type===y.type)) to.push(i);
    }
    if(!from.length || !to.length) return null;
    const king = (list, B)=> list.find(i=> B[i] && B[i].type==='k');
    return { from: from.length > 1 ? (king(from, a) ?? from[0]) : from[0], to: to.length > 1 ? (king(to, b) ?? to[0]) : to[0] };
  }
  function renderBoardOl(){
    if(!roundOl || !roundOl.state) return;
    olBoardEl.innerHTML='';
    const flipped = olIsFlipped();
    const ranks = flipped?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0];
    const files = flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
    const myColorCode = roundOl.color==='white'?'w':'b';
    const viewState = olViewState();
    const live = olIsLiveView();
    const activeFrom = live ? olSelected : null;
    const targets = (live && activeFrom!=null && roundOl.phase==='live' && roundOl.myTurn)
      ? new Set(pzLegalMovesFrom(roundOl.state, activeFrom).map(m=>m.to))
      : null;
    const lm = olLastMove(olEffectivePly());
    ranks.forEach(r=>{
      files.forEach(c=>{
        const idx = rcIdx(r,c);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0)?'dark':'light');
        sq.dataset.idx = idx;
        if(lm && (idx===lm.from || idx===lm.to)){ sq.classList.add('last-move'); if(idx===lm.to) sq.classList.add('lm-to'); }
        const piece = viewState.board[idx];
        if(piece){
          const wrap=document.createElement('span');
          wrap.className='piece-wrap';
          wrap.innerHTML = PIECE_SVG[piece.color+piece.type.toUpperCase()];
          sq.appendChild(wrap);
          if(live && roundOl.phase==='live' && roundOl.myTurn && piece.color===myColorCode){
            sq.classList.add('draggable');
          }
        }
        if(activeFrom===idx) sq.classList.add('picked');
        if(targets && targets.has(idx)){ sq.classList.add('move-dot'); sq.classList.add('movable'); }
        olBoardEl.appendChild(sq);
      });
    });
    ccMarkPick(olBoardEl, roundOl.state);
    olBoardEl.appendChild(arrowSvgOl);
    renderMarks(olBoardEl, arrowSvgOl, marksOl, viewState.board);
    olRenderMaterial(viewState.board);
  }
  // Picking a piece up or putting it down changes three classes, not the board: the same marks
  // renderBoardOl gives, on the squares already there (rebuilding all 64 squares and their pieces
  // on every press is what made a press lag behind the finger)
  function olPaintSelection(){
    if(!roundOl || !roundOl.state) return;
    const live = olIsLiveView(), from = live ? olSelected : null;
    const targets = (live && from!=null && roundOl.phase==='live' && roundOl.myTurn)
      ? new Set(pzLegalMovesFrom(roundOl.state, from).map(m=>m.to))
      : null;
    olBoardEl.querySelectorAll('.sq').forEach(sq=>{
      const i = Number(sq.dataset.idx), t = !!(targets && targets.has(i));
      sq.classList.toggle('picked', i===from);
      sq.classList.toggle('move-dot', t);
      sq.classList.toggle('movable', t);
    });
    ccMarkPick(olBoardEl, roundOl.state);
  }

  wireAnnotations(
    olBoardEl,
    ()=>marksOl,
    ()=>{
      // a finger held to draw an arrow didn't mean to pick its piece up (the press picked it
      // before it was a hold, and the lift's click is swallowed): put back what was picked before
      // (only where a press can pick: on a finished game or an older move olPreClickSelected is stale)
      const back = olPreClickSelected, bp = back!=null && roundOl && roundOl.state ? roundOl.state.board[back] : null;
      if(roundOl && roundOl.phase==='live' && olIsLiveView() && performance.now() - annoHoldEndedAt < 50 && olSelected!==back
        && (back==null || (bp && bp.color===(roundOl.color==='white'?'w':'b')))){      // (their move may have taken it meanwhile)
        olSelected = olPreClickSelected; olPaintSelection();
      }
      renderMarks(olBoardEl, arrowSvgOl, marksOl, roundOl && roundOl.state ? roundOl.state.board : []);
    },
    null, null
  );

  function removePromoPickerOl(){ const el=document.getElementById('ol-promo-picker'); if(el) el.remove(); }
  function showPromoPickerOl(sqEl, color, candidates){
    removePromoPickerOl();
    const frame = olBoardEl.closest('.board-frame');
    const frameRect = frame.getBoundingClientRect();
    const sqRect = sqEl.getBoundingClientRect();
    const picker = document.createElement('div');
    picker.className='promo-picker'; picker.id='ol-promo-picker';
    picker.style.left=(sqRect.left-frameRect.left)+'px';
    picker.style.top=(sqRect.top-frameRect.top)+'px';
    picker.dataset.to = sqEl.dataset.idx;
    function cleanup(){ picker.remove(); document.removeEventListener('pointerdown', onOutside, true); }
    // (the full screen button isn't "outside": the choice stays open over a switch, olFullPromo)
    function onOutside(e){ if(!picker.contains(e.target) && !(e.target.closest && e.target.closest('#ol-full-btn'))) cleanup(); }
    ['q','n','r','b'].forEach(pt=>{
      const m = candidates.find(c=>c.promotion===pt);
      if(!m) return;
      const btn=document.createElement('button');
      btn.style.width=sqRect.width+'px'; btn.style.height=sqRect.width+'px';
      btn.innerHTML = PIECE_SVG[color+pt.toUpperCase()];
      btn.addEventListener('click',(e)=>{ e.stopPropagation(); cleanup(); olSendMove(m); });
      picker.appendChild(btn);
    });
    frame.appendChild(picker);
    olFullPromo();
    setTimeout(()=>document.addEventListener('pointerdown', onOutside, true), 0);
  }

  function olResolveDrop(from, to){
    if(!roundOl || roundOl.phase!=='live' || !roundOl.myTurn || !olIsLiveView()) return;
    olSelected = null;
    const candidates = pzLegalMovesFrom(roundOl.state, from).filter(m=>m.to===to);
    if(!candidates.length){ renderBoardOl(); return; }
    if(candidates.length===1){ olSendMove(candidates[0]); return; }
    const sqEl = olBoardEl.querySelector('[data-idx="'+to+'"]');
    showPromoPickerOl(sqEl, roundOl.state.turn, candidates);
  }

  wireDrag(olBoardEl, {
    canDragFrom: (idx)=>{
      if(!roundOl || roundOl.phase!=='live' || !roundOl.myTurn || !olIsLiveView()) return false;
      const p = roundOl.state.board[idx];
      return !!p && p.color === (roundOl.color==='white'?'w':'b');
    },
    targetsFor: (from)=> pzLegalMovesFrom(roundOl.state, from).map(m=>m.to),
    onDrop: (from,to)=> olResolveDrop(from,to)
  });

  // Same press-time selection as Puzzles (see its own comment): dots have
  // to show on touch, not wait for a completed click or a drag past slop.
  // During the opponent's turn too (as on Lichess): your piece is picked up
  // at once and its dots show the moment their move lands, so a press made
  // just before it arrives isn't lost. Moving still waits for your turn.
  // olPressMoves: how many moves the game had at the press. A click only moves a piece in the
  // position it was pressed in: their move landing under a held finger (a tap's click fires at the
  // lift on a touch screen) must not turn that tap into a move with the piece picked before it.
  // olPressIdx: the square pressed. A click elsewhere is the tail of a drag (the board isn't
  // rebuilt on a press any more, so the browser still sends it): an illegal drop of one piece must
  // not play the picked piece's move to that square.
  let olPreClickSelected = null, olPressMoves = -1, olPressIdx = -1;
  olBoardEl.addEventListener('pointerdown', (e)=>{
    if(!roundOl || roundOl.phase!=='live' || !olIsLiveView() || e.button!==0) return;
    const sqEl = e.target.closest('.sq');
    if(!sqEl || !olBoardEl.contains(sqEl)) return;
    const idx = Number(sqEl.dataset.idx);
    const myColorCode = roundOl.color==='white'?'w':'b';
    olPreClickSelected = olSelected;
    olPressMoves = roundOl.lastMoveCount;
    olPressIdx = idx;
    const piece = roundOl.state.board[idx];
    if(piece && piece.color===myColorCode && olSelected!==idx){
      olSelected = idx;
      olPaintSelection();
    }
  });

  olBoardEl.addEventListener('click', (e)=>{
    if(!roundOl || roundOl.phase!=='live' || !olIsLiveView()) return;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const sqEl = under && under.closest ? under.closest('.sq') : null;
    if(!sqEl || !olBoardEl.contains(sqEl)) return;
    const idx = Number(sqEl.dataset.idx);
    if(idx!==olPressIdx) return;          // a drag's tail, not a click (see olPressIdx)
    const myColorCode = roundOl.color==='white'?'w':'b';
    if(roundOl.myTurn && olPressMoves===roundOl.lastMoveCount && olPreClickSelected!=null){
      const targets = pzLegalMovesFrom(roundOl.state, olPreClickSelected).map(m=>m.to);
      if(targets.includes(idx) && idx!==olPreClickSelected){ olResolveDrop(olPreClickSelected, idx); return; }
    }
    if(olPreClickSelected===idx){
      olSelected = null;
      olPaintSelection();
      return;
    }
    const piece = roundOl.state.board[idx];
    if(!(piece && piece.color===myColorCode)){
      olSelected = null;
      olPaintSelection();
    }
  });

  function olSendMove(move){
    const uci = olMoveToApiUCI(move);
    const prevState = roundOl.state;
    const wasCapture = !!move.captured || !!move.isEP;
    const sentN = roundOl.lastMoveCount;
    // your clock stops where it stands until the echo brings Lichess's own times (the ticker counts
    // from the last sync for the side to move: without this, the moment the turn passed, your
    // clock jumped back to its start-of-turn time and your thinking time showed on theirs)
    const spent = roundOl.lastMoveCount >= 2 ? Date.now() - roundOl.serverSyncedAt : 0;     // (no clock on the first moves)
    if(roundOl.color==='white') roundOl.wtime = Math.max(0, roundOl.wtime - spent);
    else roundOl.btime = Math.max(0, roundOl.btime - spent);
    roundOl.serverSyncedAt = Date.now();
    roundOl.state = pzApplyMoveRaw(roundOl.state, move);
    roundOl.myTurn = false;
    // Your move shows at once, not when Lichess echoes it back a round trip later (till then the
    // board drew the position before it: a dropped piece jumped back to its square, and the slide
    // had nothing to slide). The echo rebuilds the game from the server's moves as before; a
    // rejected move comes back off (the .catch below).
    const prevPly = roundOl.plyStates, prevSan = roundOl.sanMoves;
    let mine = null;
    if(prevPly && olIsLiveView()){
      roundOl.plyStates = mine = prevPly.concat([roundOl.state]);
      roundOl.sanMoves = (prevSan || []).concat([pzMoveToSAN(prevState, move, roundOl.state)]);
    }
    animatePieceMove(olBoardEl, move.from, move.to, renderBoardOl);
    if(mine) olRenderMoveList();
    playSoundSequence(pzMoveSoundKeys(roundOl.state, move, wasCapture));

    const token = getLichessToken();
    fetch('https://lichess.org/api/board/game/'+roundOl.gameId+'/move/'+uci, {
      method:'POST', headers:{ 'Authorization':'Bearer '+token }
    }).then(res=>{
      if(!res.ok) return res.json().catch(()=>({})).then(body=>{ throw new Error(body.error||('HTTP '+res.status)); });
    }).catch(err=>{
      if(!roundOl || roundOl.phase!=='live') return;
      if(roundOl.lastMoveCount!==sentN) return;     // Lichess has played it (its echo came): only the answer was lost
      roundOl.state = prevState;
      roundOl.myTurn = true;
      if(mine && roundOl.plyStates===mine){ roundOl.plyStates = prevPly; roundOl.sanMoves = prevSan; }
      // pressing Left while it was in flight left you one move back, which is now the live position
      if(roundOl.viewPly!=null && roundOl.viewPly >= roundOl.plyStates.length-1) roundOl.viewPly = null;
      // nothing stays picked on a square that isn't yours in the position you're back to
      if(olSelected!=null){ const p = prevState.board[olSelected]; if(!(p && p.color===(roundOl.color==='white'?'w':'b'))) olSelected = null; }
      renderBoardOl();
      olRenderMoveList();
      olStatusEl.textContent = 'Move rejected \u2014 try again.';
    });
  }

  function olPostAction(path){
    const token = getLichessToken();
    return fetch('https://lichess.org/api/board/game/'+roundOl.gameId+path, {
      method:'POST', headers:{ 'Authorization':'Bearer '+token }
    });
  }
  document.getElementById('ol-resign').addEventListener('click', ()=>{
    if(!roundOl || roundOl.phase!=='live') return;
    olPostAction('/resign').catch(()=>{});
  });
  document.getElementById('ol-draw').addEventListener('click', ()=>{
    if(!roundOl || roundOl.phase!=='live') return;
    olPostAction('/draw/yes').catch(()=>{});
  });
  document.getElementById('ol-abort').addEventListener('click', ()=>{
    if(!roundOl || !roundOl.gameId) return;
    olPostAction('/abort').catch(()=>{});
  });
  document.getElementById('ol-cancel-seek').addEventListener('click', ()=>{
    olTeardown();
    showView('setup-online');
  });
  document.getElementById('ol-again').addEventListener('click', ()=> olPlayAgain());
  // the opponent asks to take back a move (Lichess's own takeback setting still applies): Yes or No
  function olTakebackShow(st){
    const box = document.getElementById('ol-takeback');
    if(!roundOl || !st){ box.hidden = true; return; }
    const asks = roundOl.color==='white' ? st.btakeback : st.wtakeback, over = st.status && st.status!=='created' && st.status!=='started';
    box.hidden = !(asks && !over);
    if(!box.hidden) document.getElementById('ol-takeback-text').textContent = (roundOl.color==='white' ? roundOl.blackName : roundOl.whiteName)+' asks to take back a move';
  }
  ['yes', 'no'].forEach(a=> document.getElementById('ol-takeback-'+a).addEventListener('click', ()=>{
    if(!roundOl || roundOl.phase!=='live') return;
    document.getElementById('ol-takeback').hidden = true;
    olPostAction('/takeback/'+a).catch(()=>{});
  }));

  function olSetPhaseSeeking(){
    document.getElementById('ol-seek-controls').style.display='flex';
    document.getElementById('ol-live-controls').style.display='none';
    document.getElementById('ol-abort-controls').style.display='none';
    document.getElementById('ol-opp-row').style.display='none';
    document.getElementById('ol-me-row').style.display='none';
    document.getElementById('view-play-online').classList.remove('ol-in-game');
    olFullPaint();
    document.getElementById('ol-movelist-wrap').style.display='none';
    document.getElementById('ol-result-banner').style.display='none';
    document.getElementById('ol-error-banner').style.display='none';
    document.getElementById('ol-takeback').hidden = true;
    clearTimeout(olOpenT); olOpeningShow(null);      // a new game: no opening yet
    document.getElementById('ol-hud-mode-text').textContent='SEEKING';
    document.getElementById('ol-side-dot').className='side-dot w';
    document.getElementById('ol-hud-round').textContent='Looking for an opponent\u2026';
    document.getElementById('ol-prompt-hint').textContent='Waiting for a game to start\u2026';
    const sk = (roundOl && roundOl.seek) || settingsOnline;
    olStatusEl.textContent = 'Searching for a '+olTcText(sk.time*60000, sk.increment*1000)+' opponent\u2026';
    olBoardEl.innerHTML='';
    buildLabelsOl(false);
  }

  function olSetPhaseLive(){
    document.getElementById('ol-seek-controls').style.display='none';
    document.getElementById('ol-abort-controls').style.display='none';
    document.getElementById('ol-opp-row').style.display='flex';
    document.getElementById('ol-me-row').style.display='flex';
    document.getElementById('view-play-online').classList.add('ol-in-game');      // the rows head the column (CSS)
    olFullPaint();
    document.getElementById('ol-movelist-wrap').style.display='flex';
    document.getElementById('ol-hud-mode-text').textContent = roundOl.color==='white' ? 'PLAYING WHITE' : 'PLAYING BLACK';
    document.getElementById('ol-side-dot').className = 'side-dot ' + (roundOl.color==='white'?'w':'b');

    const myWhite = roundOl.color==='white';
    const oppName = myWhite ? roundOl.blackName : roundOl.whiteName;
    const oppRating = myWhite ? roundOl.blackRating : roundOl.whiteRating;
    const meName = myWhite ? roundOl.whiteName : roundOl.blackName;
    const meRating = myWhite ? roundOl.whiteRating : roundOl.blackRating;
    document.getElementById('ol-opp-name').textContent = oppName;
    document.getElementById('ol-me-name').textContent = meName;
    const showRatings = settingsOnline.showRatings;
    document.getElementById('ol-opp-rating').textContent = (showRatings && oppRating!=null) ? '('+oppRating+')' : '';
    document.getElementById('ol-me-rating').textContent = (showRatings && meRating!=null) ? '('+meRating+')' : '';

    buildLabelsOl(olIsFlipped());
  }

  function olUpdateStatusText(){
    if(!roundOl || roundOl.phase!=='live') return;
    document.getElementById('ol-hud-round').textContent = 'Move '+Math.ceil(roundOl.lastMoveCount/2)+(roundOl.myTurn?' \u00b7 your move':' \u00b7 opponent\u2019s move');
    document.getElementById('ol-prompt-hint').textContent = roundOl.myTurn ? 'Your move.' : 'Waiting for opponent\u2026';
    const myColor = roundOl.color==='white'?'w':'b';
    if(roundOl.wdraw && myColor==='b') olStatusEl.textContent = 'White is offering a draw.';
    else if(roundOl.bdraw && myColor==='w') olStatusEl.textContent = 'Black is offering a draw.';
    else olStatusEl.textContent = '';
    const abortRow = document.getElementById('ol-abort-controls');
    const liveRow = document.getElementById('ol-live-controls');
    if(roundOl.lastMoveCount < 2){ abortRow.style.display='flex'; liveRow.style.display='none'; }
    else { abortRow.style.display='none'; liveRow.style.display='flex'; }
  }

  function olRenderClocksNow(){
    if(!roundOl || !roundOl.state) return;
    // Lichess runs no clock until both sides have made their first move (it has its own first-move
    // timer): counting before that showed time going that the echo then put back
    const elapsed = roundOl.phase==='live' && roundOl.lastMoveCount >= 2 ? (Date.now() - roundOl.serverSyncedAt) : 0;
    const turn = roundOl.state.turn;
    const w = turn==='w' ? Math.max(0, roundOl.wtime - elapsed) : roundOl.wtime;
    const b = turn==='b' ? Math.max(0, roundOl.btime - elapsed) : roundOl.btime;
    const myWhite = roundOl.color==='white';
    const oppMs = myWhite ? b : w, meMs = myWhite ? w : b;
    const oppTurn = myWhite ? turn==='b' : turn==='w';
    const meTurn = !oppTurn;
    const oppEl = document.getElementById('ol-opp-clock'), meEl = document.getElementById('ol-me-clock');
    // four ticks a second, but a clock shows whole seconds (and the waiting one doesn't move):
    // an unchanged clock isn't rewritten, as each write cost the page a style, layout and paint
    const oppText = fmtClockOl(oppMs), meText = fmtClockOl(meMs);
    if(oppEl.textContent!==oppText) oppEl.textContent = oppText;
    if(meEl.textContent!==meText) meEl.textContent = meText;
    oppEl.classList.toggle('low', oppMs<10000);
    meEl.classList.toggle('low', meMs<10000);
    oppEl.classList.toggle('active', roundOl.phase==='live' && oppTurn);
    meEl.classList.toggle('active', roundOl.phase==='live' && meTurn);
  }

  function olStartClockTicker(){
    if(roundOl.clockTimer) clearInterval(roundOl.clockTimer);
    roundOl.clockTimer = setInterval(()=>{
      if(!roundOl || roundOl.phase!=='live'){ clearInterval(roundOl.clockTimer); return; }
      olRenderClocksNow();
    }, 250);
  }

  const OL_STATUS_LABELS = { mate:'Checkmate', resign:'Resignation', stalemate:'Stalemate',
    timeout:'Timeout', outoftime:'Out of time', draw:'Draw agreed', aborted:'Aborted',
    cheat:'Cheat detected', noStart:'Opponent no-show', variantEnd:'Game ended',
    insufficientMaterialClaim:'Insufficient material', unknownFinish:'Game ended',
    abandoned:'Abandoned', repetition:'Draw by repetition', fiftyMove:'50-move rule', timeVsInsufficient:'Out of time vs. insufficient material' };

  // Chess.com-checkmate-style celebration, ported from Repertoire Lab's
  // celebrate.js: confetti bursts from both bottom corners of the board,
  // angled inward, plus a centre pop. Positions are computed from the
  // board's own screen rect so it lines up regardless of layout/scroll.
  let confettiWarmed = false;
  function warmUpConfetti(){
    if(confettiWarmed || !window.confetti) return;
    confettiWarmed = true;
    try{
      window.confetti({ particleCount:1, ticks:1, startVelocity:0, gravity:0, scalar:0.01, origin:{x:0.5,y:2} });
    }catch(e){}
  }
  function celebrate(boardEl, intensity){
    if(!window.confetti) return;
    intensity = intensity==null ? 1 : intensity;
    let left = { x:0.25, y:0.85 }, right = { x:0.75, y:0.85 }, center = { x:0.5, y:0.55 };
    const rect = boardEl && boardEl.getBoundingClientRect();
    if(rect && rect.width > 0){
      const vx = (px)=> Math.min(1, Math.max(0, px / window.innerWidth));
      const vy = (py)=> Math.min(1, Math.max(0, py / window.innerHeight));
      left = { x:vx(rect.left + rect.width*0.1), y:vy(rect.top + rect.height*0.9) };
      right = { x:vx(rect.left + rect.width*0.9), y:vy(rect.top + rect.height*0.9) };
      center = { x:vx(rect.left + rect.width*0.5), y:vy(rect.top + rect.height*0.45) };
    }
    const defaults = { ticks:110, gravity:1.5, decay:0.89, startVelocity:46, zIndex:200,
      colors:['#3b9cff','#2ecc71','#e8b339','#e9ecf2','#ff7eb6','#9b6bff'] };
    const n = (base)=> Math.max(8, Math.floor(base*intensity));
    try{
      window.confetti(Object.assign({}, defaults, { particleCount:n(70), spread:60, angle:55, origin:left }));
      window.confetti(Object.assign({}, defaults, { particleCount:n(70), spread:60, angle:125, origin:right }));
      if(intensity >= 1){
        window.confetti(Object.assign({}, defaults, { particleCount:n(50), spread:100, startVelocity:30, scalar:0.9, origin:center }));
      }
    }catch(e){}
  }
  document.addEventListener('pointerdown', warmUpConfetti, { once:true, capture:true });
  document.addEventListener('keydown', warmUpConfetti, { once:true });

  // The losing king topples on its square with a red flash and a skull --
  // shown for a checkmate, resignation, timeout, or abandonment (anything
  // decisive with a winner); a draw/stalemate/aborted game gets neither.
  function olShowKingDeath(loserColor){
    if(!roundOl || !roundOl.state) return;
    const kingIdx = findKing(roundOl.state.board, loserColor);
    if(kingIdx < 0) return;
    const sqEl = olBoardEl.querySelector('[data-idx="'+kingIdx+'"]');
    if(!sqEl) return;
    sqEl.classList.add('king-death');
    const pieceEl = sqEl.querySelector('.piece-wrap');
    if(pieceEl) pieceEl.classList.add('king-toppled');
    const skull = document.createElement('div');
    skull.className = 'king-death-skull';
    skull.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'
      + '<circle cx="24" cy="17" r="12"/>'
      + '<circle cx="18.5" cy="16" r="2.4" fill="currentColor" stroke="none"/>'
      + '<circle cx="29.5" cy="16" r="2.4" fill="currentColor" stroke="none"/>'
      + '<path d="M20 25v4M24 25v5M28 25v4"/>'
      + '<path d="M10 38 38 30M10 30 38 38"/>'
      + '<circle cx="10" cy="38" r="2" fill="currentColor" stroke="none"/>'
      + '<circle cx="38" cy="30" r="2" fill="currentColor" stroke="none"/>'
      + '<circle cx="10" cy="30" r="2" fill="currentColor" stroke="none"/>'
      + '<circle cx="38" cy="38" r="2" fill="currentColor" stroke="none"/>'
      + '</svg>';
    sqEl.appendChild(skull);
  }

  // Left/Right step through move history one ply at a time; Up/Home jump
  // to the start, Down/End jump back to live (Up/Down as aliases for
  // Home/End specifically, not a second stepping direction -- Left/Right
  // already own stepping). 'x' flips the board -- only while Play Online
  // is the active view, and not while some other control has keyboard
  // focus.
  document.addEventListener('keydown', (e)=>{
    if(!roundOl) return;
    if(!views['play-online'] || !views['play-online'].classList.contains('active')) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT') return;
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.key==='ArrowLeft'){
      e.preventDefault();
      roundOl.viewPly = Math.max(0, olEffectivePly()-1);
      renderBoardOl(); olRenderMoveList();
    } else if(e.key==='ArrowRight'){
      e.preventDefault();
      const maxPly = roundOl.plyStates ? roundOl.plyStates.length-1 : 0;
      const next = olEffectivePly()+1;
      roundOl.viewPly = (next>=maxPly) ? null : next;
      renderBoardOl(); olRenderMoveList();
    } else if(e.key==='Home' || e.key==='ArrowUp'){
      e.preventDefault();
      roundOl.viewPly = 0;
      renderBoardOl(); olRenderMoveList();
    } else if(e.key==='End' || e.key==='ArrowDown'){
      e.preventDefault();
      roundOl.viewPly = null;
      renderBoardOl(); olRenderMoveList();
    } else if(e.key==='x' || e.key==='X'){
      e.preventDefault();
      roundOl.manualFlip = !roundOl.manualFlip;
      buildLabelsOl(olIsFlipped());
      renderBoardOl();
    }
  });

