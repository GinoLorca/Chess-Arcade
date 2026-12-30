  /* ---- The opening being played: its name only, from Wikibooks' Chess Opening Theory (wbLookup,
     the review's own): the deepest page the moves reach, kept once the game leaves the book. Never
     the page's text (theory during a game is book help, which Lichess's fair-play rules don't
     allow), and never your repertoire or your notes during a game. The first 24 plies of a
     standard game; looked up when the moves pause. ---- */
  let olOpenT = 0;
  function olOpeningSoon(){
    clearTimeout(olOpenT);
    const R = roundOl;
    if(!R || !R.sanMoves || !R.sanMoves.length) return;
    if(R.sanMoves.length > WB_PLIES && R.openingTried) return;      // past the book: the name stays
    olOpenT = setTimeout(()=> olOpening(R), 900);
  }
  async function olOpening(R){
    if(roundOl!==R) return;
    R.openingTried = true;
    let r = null;
    try{ r = await wbLookup(R.sanMoves.slice(0, WB_PLIES)); }catch(e){ r = null; }
    if(roundOl!==R) return;
    const name = olOpeningName(r);
    if(name) R.openingName = name;
    olOpeningShow(R);
  }
  // a page's heading without its move ("3. Bf4 \u00b7 Jobava London" -> "Jobava London"); a heading
  // that is only a move names nothing
  function olOpeningName(r){
    if(!r || !r.head) return '';
    const t = String(r.head).replace(/^\d+\.(?:\.\.)?\s*\S+\s*\u00b7\s*/, '').trim();
    return !t || /^\d+\./.test(t) ? '' : t.slice(0, 80);
  }
  function olOpeningShow(R){
    const box = document.getElementById('ol-opening');
    box.hidden = !(R && R.openingName);
    document.getElementById('ol-opening-name').textContent = (R && R.openingName) || '';
  }

  function olShowError(line, sub){
    document.getElementById('ol-error-line').textContent = line;
    document.getElementById('ol-error-sub').textContent = sub;
    document.getElementById('ol-error-banner').style.display='flex';
    document.getElementById('ol-seek-controls').style.display='none';
    document.getElementById('ol-live-controls').style.display='none';
    document.getElementById('ol-abort-controls').style.display='none';
  }

  function olApplyState(st){
    if(!roundOl) return;
    // what the board shows now, live (see the end: an unchanged board isn't rebuilt)
    const shown = roundOl.plyStates && roundOl.viewPly==null ? roundOl.plyStates[roundOl.plyStates.length-1] : null, wasMyTurn = roundOl.myTurn;
    const tokens = (st.moves||'').trim().length ? st.moves.trim().split(/\s+/) : [];
    let state = pzStartPosition();
    const sanMoves = [];
    // One entry per ply, position 0 being the start -- lets the arrow-key
    // move browser (olEffectivePly/olViewState) jump straight to any point
    // in the game without re-replaying from scratch each time.
    const plyStates = [state];
    for(const uci of tokens){
      const before = state;
      const { next, move } = pzApplyUCI(state, olNormalizeUCI(state, uci));
      sanMoves.push(pzMoveToSAN(before, move, next));
      state = next;
      plyStates.push(state);
    }
    roundOl.state = state;
    roundOl.plyStates = plyStates;
    roundOl.sanMoves = sanMoves;
    roundOl.lastMoveCount = tokens.length;
    roundOl.wtime = st.wtime; roundOl.btime = st.btime;
    roundOl.winc = st.winc; roundOl.binc = st.binc;
    roundOl.status = st.status;
    // Lichess sends "white"/"black" here (see GameColor in their API spec),
    // not the engine's 'w'/'b' -- normalize once, here, since every
    // comparison site (result text, confetti, king-death target) expects
    // 'w'/'b' to match myColor/state.turn's convention. Comparing the raw
    // "white"/"black" against 'w'/'b' silently never matches, which is
    // exactly the bug that made the king-death effect always target white
    // regardless of who actually lost.
    roundOl.winner = st.winner ? (st.winner==='white' ? 'w' : 'b') : null;
    roundOl.wdraw = !!st.wdraw; roundOl.bdraw = !!st.bdraw;
    roundOl.serverSyncedAt = Date.now();
    roundOl.myTurn = state.turn === (roundOl.color==='white'?'w':'b');
    const isOver = st.status && st.status!=='created' && st.status!=='started';
    // a piece picked up during their turn stays picked if it's still yours on that square
    // (their move may have taken it), and nothing stays picked once the game is over
    if(olSelected!=null){
      const p = state.board[olSelected];
      if(isOver || !(p && p.color===(roundOl.color==='white'?'w':'b'))) olSelected = null;
    }

    // The echo of your own move (already on the board, olSendMove) or a draw offer leaves the
    // board as it is shown: it isn't rebuilt (a rebuild cut your move's slide short), only the
    // selection is repainted. Anything else draws the new position.
    const sig = (b)=> b.map(p=> p ? p.color+p.type : '.').join('');
    if(shown && olIsLiveView() && wasMyTurn===roundOl.myTurn && sig(shown.board)===sig(state.board)) olPaintSelection();
    else renderBoardOl();
    olRenderClocksNow();
    olUpdateStatusText();
    olRenderMoveList();
    olOpeningSoon();
    olTakebackShow(st);

    if(isOver) olFinishGame();
    else olStartClockTicker();
  }

  function olRenderMoveList(){
    if(!roundOl) return;
    const el = document.getElementById('ol-movelist');
    const moves = roundOl.sanMoves || [];
    const viewedPly = olEffectivePly();
    let html = '';
    for(let i=0;i<moves.length;i+=2){
      const num = i/2+1;
      const whitePly = i+1, blackPly = i+2;
      html += '<div class="mv-num">'+num+'.</div>'
        + '<div class="mv-san'+(whitePly===viewedPly?' mv-viewed':'')+'" data-ply="'+whitePly+'">'+moves[i]+'</div>'
        + '<div class="mv-san'+(blackPly===viewedPly?' mv-viewed':'')+'" data-ply="'+blackPly+'">'+(moves[i+1]||'')+'</div>';
    }
    if(el._olHtml===html) return;                // the same moves and the same one viewed (your move's echo)
    el.innerHTML = html; el._olHtml = html;
    if(olIsLiveView()) el.scrollTop = el.scrollHeight;
    else {
      const viewedEl = el.querySelector('.mv-viewed');
      if(viewedEl) viewedEl.scrollIntoView({ block:'nearest' });
    }
  }
  document.getElementById('ol-movelist').addEventListener('click', (e)=>{
    const cell = e.target.closest('.mv-san');
    if(!cell || !cell.textContent || !roundOl) return;
    const ply = Number(cell.dataset.ply);
    const maxPly = roundOl.plyStates ? roundOl.plyStates.length-1 : 0;
    roundOl.viewPly = (ply>=maxPly) ? null : ply;
    renderBoardOl();
    olRenderMoveList();
  });

  // Street-Fighter-style split-screen intro, once per game -- gameFull is
  // only ever sent once, as the first event on a freshly-opened game
  // stream, so there's no risk of this re-firing mid-game.
  let vsIntroTimer = null;

  // Uptown Express opens a game, a Puzzles session or a Puzzle Rush with the
  // train's doors instead. They rumble to a stop, then open; with isReady
  // they hold until that's true (the first puzzle still loading), at most a
  // few seconds. onOpen runs as they start to part. A tap, Enter, Space or
  // Esc opens them at once.
  let doorsTimer = 0, doorsPoll = 0, doorsOnOpen = null, doorsSeq = 0;
  // Settings, Game intro: off skips every opening screen.
  function introOn(){ return !(lookPrefs && lookPrefs.intro==='off'); }
  function uptownDoors(){ return introOn() && !!(lookPrefs && lookPrefs.skin==='uptown'); }
  // Both openings cover the board and its frame, not the page. In page
  // coordinates so they scroll with the board; full screen only when the
  // view has no board.
  // Measured again over the first second, in case the board is still
  // settling (a banner, fonts, the coordinates) when the opening starts.
  function trackBoard(el, target){
    placeOverBoard(el, target);
    [150, 450, 900].forEach(ms => setTimeout(()=>{ if(el.classList.contains('active')) placeOverBoard(el, target); }, ms));
  }
  function placeOverBoard(el, target){
    const frame = target || document.querySelector('.view.active .board-frame');
    const r = frame && frame.getBoundingClientRect();
    if(r && r.width > 40 && r.height > 40){
      el.classList.remove('full');
      el.style.left = (r.left + window.scrollX) + 'px';
      el.style.top = (r.top + window.scrollY) + 'px';
      el.style.width = r.width + 'px';
      el.style.height = r.height + 'px';
    } else {
      el.classList.add('full');
      el.style.left = el.style.top = el.style.width = el.style.height = '';
    }
    // Sized from the measurement, not the overlay: it may not be shown yet.
    if(el.id === 'doors-overlay'){
      const full = !(r && r.width > 40 && r.height > 40);
      layoutDoors(el, full ? document.documentElement.clientWidth : r.width, full ? document.documentElement.clientHeight : r.height);
    }
  }
  // Uptown's doors, drawn at the size they're shown: the doorway's posts,
  // header, sill and pole scale with it, and each leaf is an SVG at its real
  // pixel size, so the windows keep their rounded shape on any board. Redrawn
  // only when the size changes.
  let doorsDrawnFor = '', doorsTarget = null;
  function layoutDoors(ov, W, H){
    const clamp = (v, lo, hi)=> Math.max(lo, Math.min(hi, v));
    const post = Math.round(clamp(W*0.05, 12, 40)), head = Math.round(clamp(Math.min(W, H)*0.07, 20, 46));
    const sill = Math.round(clamp(Math.min(W, H)*0.032, 8, 20)), pole = Math.round(clamp(W*0.024, 6, 16));
    ov.style.setProperty('--dh-post', post+'px');
    ov.style.setProperty('--dh-head', head+'px');
    ov.style.setProperty('--dh-sill', sill+'px');
    ov.style.setProperty('--dh-pole', pole+'px');
    const w = W/2 - post, h = H - head - sill;
    const key = Math.round(w)+'x'+Math.round(h);
    if(key === doorsDrawnFor || w < 30 || h < 60) return;
    doorsDrawnFor = key;
    ['l','r'].forEach(side=>{
      const svg = document.getElementById('door-art-'+side);
      if(!svg) return;
      svg.setAttribute('viewBox', '0 0 '+w.toFixed(1)+' '+h.toFixed(1));
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.innerHTML = doorLeafSVG(w, h, side);
    });
  }
  function doorRR(x, y, w, h, r){
    const f = n => Math.round(n*10)/10;
    r = Math.min(r, w/2, h/2);
    return 'M'+f(x+r)+' '+f(y)+'H'+f(x+w-r)+'A'+f(r)+' '+f(r)+' 0 0 1 '+f(x+w)+' '+f(y+r)
      +'V'+f(y+h-r)+'A'+f(r)+' '+f(r)+' 0 0 1 '+f(x+w-r)+' '+f(y+h)
      +'H'+f(x+r)+'A'+f(r)+' '+f(r)+' 0 0 1 '+f(x)+' '+f(y+h-r)
      +'V'+f(y+r)+'A'+f(r)+' '+f(r)+' 0 0 1 '+f(x+r)+' '+f(y)+'Z';
  }
  // One leaf: brushed stainless with a little honest grime, the window (a
  // hole, glazed with tinted glass, so the board shows through), its rim,
  // screws and gasket, the two stickers, rivets along the foot, and the
  // rubber seal on the edge that meets the other leaf.
  function doorLeafSVG(w, h, side){
    const f = n => Math.round(n*10)/10, id = 'dr'+side, L = side==='l';
    const ww = Math.min(w*0.6, h*0.34), wh = Math.max(ww*1.2, Math.min(ww*1.95, h*0.54));
    const wx = (w-ww)/2 + (L ? 1 : -1)*w*0.03, wy = Math.max(h*0.075, 14);
    const r = ww*0.3, rim = Math.max(4, ww*0.07);
    const inset = (k, rr)=> doorRR(wx+k, wy+k, ww-2*k, wh-2*k, Math.max(1, rr));
    const outer = inset(0, r), inner = inset(rim, r-rim*0.8);
    const leaf = 'M0 0H'+f(w)+'V'+f(h)+'H0Z';
    // Screws, evenly round the middle of the rim.
    const sr = Math.max(0.6, rim*0.07), cx = wx+rim/2, cy = wy+rim/2, cw = ww-rim, ch = wh-rim, cr = Math.max(1, r-rim/2);
    const step = Math.max(14, wh*0.12);
    let screws = '';
    const dot = (x, y)=>{ screws += '<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(sr)+'"/>'; };
    const run = (len)=> Math.max(1, Math.round(len/step));
    const nx = run(cw-2*cr), ny = run(ch-2*cr);
    for(let i=0; i<=ny; i++){ const y = cy+cr+i*(ch-2*cr)/ny; dot(cx, y); dot(cx+cw, y); }
    dot(cx+cw*0.36, cy+ch); dot(cx+cw*0.64, cy+ch);
    // Rivets along the foot of the leaf.
    let rivets = '';
    const rn = 8;
    for(let i=0; i<=rn; i++) rivets += '<circle cx="'+f(w*0.05 + i*(w*0.9)/rn)+'" cy="'+f(h - Math.max(3, h*0.013))+'" r="'+f(Math.max(0.7, w*0.0045))+'"/>';
    // A red-and-black safety sticker: a prohibition sign and the words.
    const sticker = (y, text, sh)=>{
      const fs = sh*0.62, tw = fs*0.55*text.length, tot = sh*1.15 + tw + sh*0.35, x = wx + ww/2 - tot/2;
      const ir = sh*0.33, icx = sh*0.56, icy = sh/2;
      return '<g transform="translate('+f(x)+' '+f(y)+')">'
        + '<rect width="'+f(tot)+'" height="'+f(sh)+'" rx="'+f(sh*0.12)+'" fill="#0d0d0d" stroke="#e8e8e4" stroke-opacity=".55" stroke-width=".7"/>'
        + '<circle cx="'+f(icx)+'" cy="'+f(icy)+'" r="'+f(ir)+'" fill="#d42a2a"/>'
        + '<rect x="'+f(icx-ir*0.32)+'" y="'+f(icy-ir*0.5)+'" width="'+f(ir*0.64)+'" height="'+f(ir*0.95)+'" rx="'+f(ir*0.25)+'" fill="#fff"/>'
        + '<path d="M'+f(icx-ir*0.68)+' '+f(icy-ir*0.68)+'L'+f(icx+ir*0.68)+' '+f(icy+ir*0.68)+'" stroke="#d42a2a" stroke-width="'+f(ir*0.32)+'"/>'
        + '<text x="'+f(sh*1.15)+'" y="'+f(sh*0.71)+'" font-size="'+f(fs)+'" textLength="'+f(tw)+'" lengthAdjust="spacingAndGlyphs"'
        + ' font-family="Helvetica Neue,Helvetica,Arial,sans-serif" font-weight="700" fill="#f2f2f0">'+text+'</text></g>';
    };
    const sh = Math.max(6, Math.min(22, ww*0.085, wy*0.62));
    // Grime: wear and a few stains, heavier toward the foot.
    const stains = (L ? [[.24,.70,.035,.016],[.31,.725,.018,.01],[.2,.9,.04,.012],[.55,.86,.028,.014],[.66,.64,.007,.03]]
                      : [[.62,.565,.008,.03],[.70,.585,.006,.024],[.52,.63,.03,.011],[.35,.84,.03,.014],[.78,.9,.025,.01]])
      .map(([x,y,rx,ry]) => '<ellipse cx="'+f(x*w)+'" cy="'+f(y*h)+'" rx="'+f(rx*w)+'" ry="'+f(ry*h)+'"/>').join('');
    const g = (n, stops)=> '<linearGradient id="'+id+n+'" '+stops[0]+'>'+stops.slice(1).map(([o,c])=>'<stop offset="'+o+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
    return '<defs>'
      + g('s', [L ? 'x1="0" y1="0" x2="1" y2="0"' : 'x1="1" y1="0" x2="0" y2="0"', [0,'#a09b91'],[.6,'#bdb8ae'],[1,'#c9c4ba']])
      + '<linearGradient id="'+id+'v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>'
      + g('m', ['x1="0" y1="0" x2="0" y2="1"', [0,'#dcdcd7'],[.5,'#c2c2bd'],[1,'#cfcfca']])
      + '<linearGradient id="'+id+'f" x1="0" y1="0" x2="1" y2="1"><stop offset=".28" stop-color="#fff" stop-opacity="0"/><stop offset=".36" stop-color="#fff" stop-opacity=".06"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset=".66" stop-color="#fff" stop-opacity=".03"/><stop offset=".72" stop-color="#fff" stop-opacity="0"/></linearGradient>'
      + '<linearGradient id="'+id+'t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset=".3" stop-color="#000" stop-opacity="0"/></linearGradient>'
      + g('u', ['x1="0" y1="0" x2="1" y2="0"', [0,'#050506'],[.5,'#2e3134'],[1,'#08090a']])
      + '<linearGradient id="'+id+'gm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>'
      + '<mask id="'+id+'k" maskUnits="userSpaceOnUse" x="0" y="0" width="'+f(w)+'" height="'+f(h)+'"><rect width="'+f(w)+'" height="'+f(h)+'" fill="url(#'+id+'gm)"/></mask>'
      + '<clipPath id="'+id+'c"><path clip-rule="evenodd" d="'+leaf+outer+'"/></clipPath>'
      + '<clipPath id="'+id+'g"><path d="'+inner+'"/></clipPath>'
      // Brushed grain: noise stretched down the leaf, laid on with overlay.
      + '<filter id="'+id+'n" filterUnits="userSpaceOnUse" x="0" y="0" width="'+f(w)+'" height="'+f(h)+'" color-interpolation-filters="sRGB">'
      + '<feTurbulence type="fractalNoise" baseFrequency="0.003 1.1" numOctaves="2" seed="'+(L?4:9)+'"/>'
      + '<feColorMatrix values="1.6 0 0 0 -.3  1.6 0 0 0 -.3  1.6 0 0 0 -.3  0 0 0 0 .2"/></filter>'
      // Wear: soft blotches where the noise runs high.
      + '<filter id="'+id+'w" filterUnits="userSpaceOnUse" x="0" y="0" width="'+f(w)+'" height="'+f(h)+'" color-interpolation-filters="sRGB">'
      + '<feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="3" seed="'+(L?2:7)+'"/>'
      + '<feColorMatrix values="0 0 0 0 .36  0 0 0 0 .31  0 0 0 0 .22  4 0 0 0 -2.3"/></filter>'
      + '<filter id="'+id+'b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="'+f(Math.max(0.8, w*0.004))+'"/></filter>' + '<filter id="'+id+'d" filterUnits="userSpaceOnUse" x="0" y="0" width="'+f(w)+'" height="'+f(h)+'"><feTurbulence type="fractalNoise" baseFrequency="'+(6/w).toFixed(4)+'" numOctaves="3" seed="'+(L?5:11)+'"/><feDisplacementMap in="SourceGraphic" scale="'+f(w*0.05)+'" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="'+f(Math.max(0.6, w*0.0025))+'"/></filter>' + '<filter id="'+id+'i" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="'+f(Math.max(1.5, rim*0.45))+'"/></filter>'
      + '</defs>'
      + '<g clip-path="url(#'+id+'c)">'
      +   '<rect width="'+f(w)+'" height="'+f(h)+'" fill="url(#'+id+'s)"/>'
      +   '<rect width="'+f(w)+'" height="'+f(h)+'" filter="url(#'+id+'n)" style="mix-blend-mode:overlay"/>'
      +   '<rect width="'+f(w)+'" height="'+f(h)+'" filter="url(#'+id+'w)" mask="url(#'+id+'k)" opacity=".12"/>'
      +   '<g fill="#4f3f27" opacity=".22" filter="url(#'+id+'d)">'+stains+'</g>'
      +   '<rect width="'+f(w)+'" height="'+f(h)+'" fill="url(#'+id+'v)"/>'
      +   (L ? '' : '<rect width="'+f(w)+'" height="'+f(h)+'" fill="#000" opacity=".06"/>')
      +   '<rect x="'+(L ? 0 : f(w-1.5))+'" width="1.5" height="'+f(h)+'" fill="#000" opacity=".3"/>'
      +   '<rect width="'+f(w)+'" height="1.5" fill="#000" opacity=".35"/>'
      +   '<g fill="#4e5153" fill-opacity=".75">'+rivets+'</g>'
      +   '<path d="'+outer+'" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="2.5"/>'
      + '</g>'
      // The glass: tinted, a little reflection, the rim's shadow at its top.
      + '<path d="'+inner+'" fill="#17140e" fill-opacity=".5"/>'
      + '<g clip-path="url(#'+id+'g)"><rect x="'+f(wx)+'" y="'+f(wy)+'" width="'+f(ww)+'" height="'+f(wh)+'" fill="url(#'+id+'f)"/>'
      +   '<rect x="'+f(wx)+'" y="'+f(wy)+'" width="'+f(ww)+'" height="'+f(wh)+'" fill="url(#'+id+'t)"/>'
      +   '<path d="'+inner+'" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="'+f(rim*1.1)+'" filter="url(#'+id+'i)"/></g>'
      // The rim: polished metal, a highlight along its crown, a black gasket.
      + '<path fill-rule="evenodd" d="'+outer+inner+'" fill="url(#'+id+'m)"/>'
      + '<path d="'+inset(rim*0.3, r-rim*0.15)+'" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="'+f(Math.max(0.8, rim*0.16))+'"/>'
      + '<path d="'+inset(rim*0.82, r-rim*0.7)+'" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="'+f(Math.max(0.8, rim*0.28))+'"/>'
      + '<path d="'+inner+'" fill="none" stroke="#1c1d1d" stroke-width="'+f(Math.max(1, rim*0.14))+'"/>'
      + '<g fill="#4e5153" fill-opacity=".8">'+screws+'</g>'
      + sticker(Math.max(2, wy*0.18), 'Do not hold doors', sh)
      + sticker(wy + wh + Math.max(5, h*0.035), 'Do not lean on door', sh)
      // The rubber seal where this leaf meets the other.
      + '<rect x="'+(L ? f(w - Math.min(10, Math.max(3, w*0.024))) : 0)+'" width="'+f(Math.min(10, Math.max(3, w*0.024)))+'" height="'+f(h)+'" fill="url(#'+id+'u)"/>';
  }
  function openDoors(){
    const ov = document.getElementById('doors-overlay');
    if(ov && ov.classList.contains('open')) return;  // already parting: keep its removal timer
    clearTimeout(doorsTimer); clearInterval(doorsPoll);
    const cb = doorsOnOpen; doorsOnOpen = null;
    if(ov && ov.classList.contains('active')){
      placeOverBoard(ov, doorsTarget);  // the board may have moved while they waited
      ov.classList.add('open');
      doorsTimer = setTimeout(()=> ov.classList.remove('active','open'), 900);
    }
    if(cb) cb();
  }
  function showDoorsIntro(opts){
    const o = opts || {};
    const ov = document.getElementById('doors-overlay');
    if(!ov){ if(o.onOpen) o.onOpen(); return; }
    clearTimeout(doorsTimer); clearInterval(doorsPoll);
    if(doorsOnOpen){ const prev = doorsOnOpen; doorsOnOpen = null; prev(); }
    doorsOnOpen = o.onOpen || null;
    document.getElementById('door-sign-l').textContent = o.left || '';
    document.getElementById('door-sign-r').textContent = o.right || '';
    ov.classList.toggle('signed', !!(o.left || o.right));
    ov.classList.remove('open');
    // Over the board and its frame, not the whole page. Measured a frame
    // later, so a view switched to in the same click has laid out first.
    doorsTarget = o.target || null;
    const place = ()=> trackBoard(ov, o.target);
    const car = ov.querySelector('.doors-car');
    car.style.animation = 'none';
    const seq = ++doorsSeq;
    requestAnimationFrame(()=>{
      if(seq !== doorsSeq) return;  // replaced by a later call
      place();
      ov.classList.add('active');
      void car.offsetWidth;         // restart the rumble
      car.style.animation = '';
      const began = Date.now();
      // Timed from when they're on screen: a background tab gets no frames,
      // so they wait (and so does onOpen) until it's looked at again.
      doorsTimer = setTimeout(()=>{
        if(!o.isReady || o.isReady()) return openDoors();
        doorsPoll = setInterval(()=>{ if(o.isReady() || Date.now()-began > 6000) openDoors(); }, 100);
      }, 950);
    });
  }
  (function wireDoors(){
    const ov = document.getElementById('doors-overlay');
    if(!ov) return;
    ov.addEventListener('click', openDoors);
    window.addEventListener('resize', ()=>{ if(ov.classList.contains('active') && !ov.classList.contains('open')) requestAnimationFrame(()=> placeOverBoard(ov, doorsTarget)); });
    document.addEventListener('keydown', e=>{
      if(!ov.classList.contains('active') || ov.classList.contains('open')) return;
      if(e.key==='Enter' || e.key===' ' || e.key==='Escape'){ e.preventDefault(); openDoors(); }
    }, true);
  })();
  // Lichess usernames can run to 30 chars -- keep each side well clear of
  // the center VS badge regardless of length, on top of the CSS wrapping.
  function vsShortenName(name){
    if(!name) return name;
    const short = name.length > 18 ? name.slice(0,17)+'\u2026' : name;
    // A zero-width space after each underscore gives narrow (phone-width)
    // screens a natural break point -- e.g. "gino_hustle" wraps cleanly as
    // "gino_" / "hustle" instead of the CSS fallback slicing mid-word.
    return short.replace(/_/g, '_\u200b');
  }
  // Lichess has no profile photos (that's a chess.com thing, not something
  // the API exposes at all) -- a FIDE-style title badge (GM/IM/FM/...) is
  // the closest real per-player visual it does have, so that's what shows
  // here instead, when the player has one.
  // The VS splash armies: tall Staunton pieces modelled and rendered in
  // Blender for this app (ivory and ebony, transparent, the clash on the right).
  const VS_ARMY_ART = {
    w: 'data:image/webp;base64,@@b64:data/online-game/VS_ARMY_ART-w.webp@@',
    b: 'data:image/webp;base64,@@b64:data/online-game/VS_ARMY_ART-b.webp@@'
  };
  function showVsIntro(meName, meColor, oppName, oppColor, meTitle, oppTitle, vsBot){
    if(uptownDoors()){
      playSound('matchStart');
      showDoorsIntro({ left: vsShortenName(meName), right: vsShortenName(oppName) });
      return;
    }
    // Every game gets the VS screen, the bot's too (Play Bot is how new
    // in-game features get tried out); the bot's side wears a BOT badge
    // where a player's title would go. With the intro switched off, the
    // start sound still plays, just no screen.
    if(!introOn()){ playSound('matchStart'); return; }
    if(vsBot && !oppTitle) oppTitle = 'BOT';
    const overlay = document.getElementById('vs-overlay');
    if(!overlay) return;
    clearTimeout(vsIntroTimer);
    overlay.classList.remove('leaving');
    const halfMe = document.getElementById('vs-half-me');
    const halfOpp = document.getElementById('vs-half-opp');
    halfMe.classList.remove('vs-white','vs-black');
    halfOpp.classList.remove('vs-white','vs-black');
    halfMe.classList.add(meColor==='white' ? 'vs-white' : 'vs-black');
    halfOpp.classList.add(oppColor==='white' ? 'vs-white' : 'vs-black');
    // Each side's army in its own colour (the right half mirrors its art so
    // the two face each other).
    const army = color => '<img class="vs-fighters" alt="" decoding="sync" src="'+VS_ARMY_ART[color==='white' ? 'w' : 'b']+'">';
    document.getElementById('vs-army-me').innerHTML = army(meColor);
    document.getElementById('vs-army-opp').innerHTML = army(oppColor);
    document.getElementById('vs-name-me').textContent = vsShortenName(meName);
    document.getElementById('vs-name-opp').textContent = vsShortenName(oppName);
    const meTitleEl = document.getElementById('vs-title-me');
    const oppTitleEl = document.getElementById('vs-title-opp');
    // A title on either side keeps its space on both, so the two names
    // line up across the slash.
    [[meTitleEl, meTitle], [oppTitleEl, oppTitle]].forEach(([el, t])=>{
      el.textContent = t || oppTitle || meTitle || '';
      el.style.display = (meTitle || oppTitle) ? 'inline-block' : 'none';
      el.style.visibility = t ? 'visible' : 'hidden';
    });
    // Over the board, not the page (measured once the game view is laid out).
    requestAnimationFrame(()=>{ overlay.classList.add('active'); trackBoard(overlay); });
    // The built-in "Round one, fight", whatever the theme; Outer Space plays its own sound for the start of a game (2026-12-30).
    if(lookPrefs && lookPrefs.skin==='outerspace') playSound('matchStart'); else playSoundSrc(SOUND_DATA.matchStart);
    vsIntroTimer = setTimeout(()=>{
      overlay.classList.add('leaving');
      vsIntroTimer = setTimeout(()=>{
        overlay.classList.remove('active','leaving');
      }, 350);
    }, 1900);
  }

  function olOnGameFull(gen, full){
    if(olIsStale(gen) || !roundOl) return;
    roundOl.phase = 'live';
    // Belt-and-suspenders for bot games: startBotChallenge already set
    // roundOl.color from the challenge/ai response's own `player` field, but
    // this is the authoritative source straight from the game itself --
    // whichever side has no aiLevel is the human, i.e. me. Recomputing it
    // here means a mismatch in that earlier field can never leave color
    // wrong for the whole game (unflippable board, every piece ungrabbable
    // since myTurn/canDragFrom both derive from roundOl.color).
    if(full.white.aiLevel!=null || full.black.aiLevel!=null){
      roundOl.color = full.white.aiLevel!=null ? 'black' : 'white';
    }
    // a friend game (olStartChallengeGame, or one picked up again): your color is the side with your own id
    if(roundOl.challenge){
      const me = spScopeCache.userId, w = String(full.white.id || '').toLowerCase(), bl = String(full.black.id || '').toLowerCase();
      if(me && (w===me || bl===me)) roundOl.color = w===me ? 'white' : 'black';
      else if(!roundOl.color) roundOl.color = 'white';
    }
    roundOl.whiteName = full.white.aiLevel!=null ? ('AI level '+full.white.aiLevel) : (full.white.name || full.white.id || 'White');
    roundOl.blackName = full.black.aiLevel!=null ? ('AI level '+full.black.aiLevel) : (full.black.name || full.black.id || 'Black');
    roundOl.whiteRating = full.white.rating;
    roundOl.blackRating = full.black.rating;
    roundOl.whiteTitle = full.white.title || null;
    roundOl.blackTitle = full.black.title || null;
    // what "New game" and "Review game" need when it ends (olEnd*)
    roundOl.full = { clock: full.clock && full.clock.initial!=null ? { initial:Number(full.clock.initial), increment:Number(full.clock.increment)||0 } : null,
      rated:!!full.rated, speed:full.speed || '', ai: full.white.aiLevel!=null ? full.white.aiLevel : (full.black.aiLevel!=null ? full.black.aiLevel : null),
      white:{ id:full.white.id || '', name:full.white.name || '', rating:full.white.rating, title:full.white.title || null, ai:full.white.aiLevel },
      black:{ id:full.black.id || '', name:full.black.name || '', rating:full.black.rating, title:full.black.title || null, ai:full.black.aiLevel } };
    olSetPhaseLive();
    olApplyState(full.state);
    if(chReady && roundOl) chGameLive(roundOl.gameId);     // a challenge you sent and still wait on is canceled
    // Every game stream connection -- a brand-new game or reconnecting to
    // one already running -- sends this same gameFull event first, so
    // there's no other way to tell those two apart here. Skip the splash
    // for a resume: it is a real "match starting" cue, and repeating it
    // just for tapping back into a game already in progress would be
    // exactly the kind of friction this feature exists to remove.
    if(!roundOl.isResume){
      const myWhite = roundOl.color==='white';
      showVsIntro(
        myWhite ? roundOl.whiteName : roundOl.blackName, roundOl.color,
        myWhite ? roundOl.blackName : roundOl.whiteName, myWhite ? 'black' : 'white',
        myWhite ? roundOl.whiteTitle : roundOl.blackTitle,
        myWhite ? roundOl.blackTitle : roundOl.whiteTitle,
        full.white.aiLevel!=null || full.black.aiLevel!=null
      );
    }
  }

  function olOpenGameStream(gen){
    const token = getLichessToken();
    const handle = readNDJSON('https://lichess.org/api/board/game/stream/'+roundOl.gameId, {
      headers:{ 'Authorization':'Bearer '+token }
    }, (obj)=>{
      if(olIsStale(gen)) return;
      if(obj.type==='gameFull') olOnGameFull(gen, obj);
      else if(obj.type==='gameState') olApplyState(obj);
      else if(obj.type==='opponentGone' && obj.gone){
        olStatusEl.textContent = 'Opponent has disconnected\u2026';
      }
    });
    roundOl.gameStreamHandle = handle;
    // a friend game that never opened here: back to Challenges with Lichess's words on its row
    const failed = (msg)=> roundOl && roundOl.challenge && !roundOl.full && !roundOl.isResume && chReady ? (chStartFailed(roundOl.challenge, msg), true) : false;
    handle.promise.then(()=>{ if(!olIsStale(gen)) failed('the game ended before it began'); }, ()=>{});
    handle.promise.catch(err=>{
      if(err && err.name==='AbortError') return;
      if(olIsStale(gen) || !roundOl) return;
      if(failed((err && err.message) || '')) return;
      if(roundOl.phase!=='ended') olShowError('Lost the game connection.', err.message || 'Check lichess.org to see how the game stands.');
    });
  }

  function olOnGameStart(gen, gameInfo){
    if(olIsStale(gen) || !roundOl || roundOl.phase!=='seeking') return;
    roundOl.phase = 'connecting';
    roundOl.gameId = gameInfo.gameId;
    roundOl.color = gameInfo.color;
    if(chReady) chClaimGame(roundOl);      // a challenge you sent, accepted: a friend game (never a seek's)
    if(roundOl.seekHandle) roundOl.seekHandle.abort();
    olOpenGameStream(gen);
  }

  // over: another game like the one that just ended (olPlayAgain), instead of the settings
  function startOnlineSeek(over){
    const token = getLichessToken();
    const seek = over || { time:settingsOnline.time, increment:settingsOnline.increment, rated:settingsOnline.rated, color:settingsOnline.color };
    // onto the screen FIRST (2026-12-07), as olStartChallengeGame does: from another play-* screen showView's leave hooks run
    // olTeardown, which would drop the round built here and leave its event stream open with nothing to close it
    showView('play-online');
    const gen = ++olGeneration;

    roundOl = { phase:'seeking', gameId:null, color:null, state:null,
      wtime:0, btime:0, winc:0, binc:0, status:'created', winner:null,
      wdraw:false, bdraw:false, lastMoveCount:0, whiteName:'White', blackName:'Black',
      clockTimer:null, eventStreamHandle:null, seekHandle:null, gameStreamHandle:null,
      manualFlip:false, viewPly:null, isResume:false, seek };
    hraTick();
    clearMarksObj(marksOl);

    olSetPhaseSeeking();

    const eventHandle = readNDJSON('https://lichess.org/api/stream/event', {
      headers:{ 'Authorization':'Bearer '+token }
    }, (obj)=>{
      if(olIsStale(gen)) return;
      if(obj.type==='gameStart' && obj.game && obj.game.gameId) olOnGameStart(gen, obj.game);
    });
    roundOl.eventStreamHandle = eventHandle;
    eventHandle.promise.catch(err=>{
      if(err && err.name==='AbortError') return;
      if(olIsStale(gen)) return;
      olShowError('Lost connection to Lichess.', err.message || 'Check your token has the board:play scope.');
    });

    const body = new URLSearchParams();
    body.set('rated', String(seek.rated));
    body.set('time', String(seek.time));
    body.set('increment', String(seek.increment));
    if(seek.color && seek.color!=='random') body.set('color', seek.color);

    const seekHandle = readNDJSON('https://lichess.org/api/board/seek', {
      method:'POST',
      headers:{ 'Authorization':'Bearer '+token, 'Content-Type':'application/x-www-form-urlencoded' },
      body
    }, ()=>{});
    roundOl.seekHandle = seekHandle;
    seekHandle.promise.catch(err=>{
      if(err && err.name==='AbortError') return;
      if(olIsStale(gen) || !roundOl || roundOl.phase!=='seeking') return;
      olShowError('Couldn\u2019t start the search.', err.message || 'Check your token has the board:play scope, then try again.');
    });
  }

  function olTeardown(){
    olGeneration++;
    if(olBusy()) nowPlayingAt = 0;         // left with a game on: Lichess is asked before anything else of the engine's
    if(roundOl){
      if(roundOl.eventStreamHandle) roundOl.eventStreamHandle.abort();
      if(roundOl.seekHandle) roundOl.seekHandle.abort();
      if(roundOl.gameStreamHandle) roundOl.gameStreamHandle.abort();
      clearInterval(roundOl.clockTimer);
    }
    roundOl = null;
    olSelected = null;
    if(chReady) chBannerSoon();           // a challenge held during a seek or a game shows now
  }
  onLeavePlay(()=> olTeardown());

  // "Return to game" on the menu, for accidentally closing the tab or
  // tapping home mid-game -- the game itself keeps running on Lichess's
  // own servers regardless of whether this app is open, so on its own
  // this app would just silently lose track of it. /api/account/playing
  // is Lichess's own list of the token's currently-ongoing games; only
  // ever the first one is shown, since this app can only ever be playing
  // one game through it at a time.
  let nowPlayingGame = null, nowPlayingAt = 0;       // when Lichess last said (the background reviews ask again: hraLive)
  async function checkNowPlaying(){
    const token = getLichessToken();
    if(!token) return;
    try{
      const res = await fetch('https://lichess.org/api/account/playing', { headers:{ Authorization:'Bearer '+token } });
      if(res.status===429) spBackoffUntil = Math.max(spBackoffUntil, Date.now() + 65000);
      if(!res.ok) return;
      const data = await res.json();
      const games = (data && data.nowPlaying) || [];
      nowPlayingGame = games.find(olPlayableHere) || null;     // a correspondence game or a variant is left to Lichess
      nowPlayingAt = Date.now();
    }catch(e){
      // Leave nowPlayingGame at whatever it last was -- a network hiccup
      // here shouldn't flip a real banner off, and there's nothing better
      // to show in its place anyway.
      return;
    }
    renderResumeBanner();
  }
  // a game this board can pick up again: standard chess with a clock
  function olPlayableHere(g){
    const v = g && g.variant ? (g.variant.key || g.variant) : 'standard';
    return !!g && v==='standard' && !['correspondence', 'ultraBullet', 'unlimited'].includes(g.speed);
  }
  function renderResumeBanner(){
    const banner = document.getElementById('resume-game-banner');
    if(!banner) return;
    const more = [...document.querySelectorAll('[data-resume]')];          // Play Online's and Play's own (2026-12-02)
    if(!nowPlayingGame){ banner.style.display = 'none'; more.forEach(b=> b.style.display = 'none'); return; }
    const g = nowPlayingGame;
    const oppName = (g.opponent && g.opponent.username) || 'Opponent';
    const color = g.color === 'black' ? 'Black' : 'White';
    const speed = g.speed ? (g.speed.charAt(0).toUpperCase()+g.speed.slice(1)) : '';
    document.getElementById('resume-game-detail').textContent =
      'vs. '+oppName+' \u00b7 '+color+(speed ? ' \u00b7 '+speed : '');
    document.querySelectorAll('[data-resume-detail]').forEach(e=> e.textContent = document.getElementById('resume-game-detail').textContent);
    banner.style.display = 'flex';
    more.forEach(b=> b.style.display = 'flex');
  }
  function olResumeGame(gameId, color, source){
    // onto the screen FIRST (2026-12-07): Forward from a game's review onto a game still on came here from play-history, and
    // showView's leave hooks (olTeardown) dropped the round built before it: stuck on "Reconnecting", no stream ever opened
    showView('play-online');
    const gen = ++olGeneration;
    roundOl = { phase:'connecting', gameId, color, state:null,
      wtime:0, btime:0, winc:0, binc:0, status:'created', winner:null,
      wdraw:false, bdraw:false, lastMoveCount:0, whiteName:'White', blackName:'Black',
      clockTimer:null, eventStreamHandle:null, seekHandle:null, gameStreamHandle:null,
      manualFlip:false, viewPly:null, isResume:true,
      challenge: source==='friend' ? { id:gameId, name:'', terms:null, c:null } : null };     // a friend game: "Challenge again" after
    hraTick();
    clearMarksObj(marksOl);
    // Reuses the seeking phase's own DOM resets (clears the board, hides
    // the live/result/error panels) then overwrites its "looking for an
    // opponent" copy -- accurate for a fresh seek, not for reconnecting to
    // a game that's already running.
    olSetPhaseSeeking();
    document.getElementById('ol-hud-mode-text').textContent = 'RECONNECTING';
    document.getElementById('ol-hud-round').textContent = 'Reconnecting to your game\u2026';
    document.getElementById('ol-prompt-hint').textContent = 'Reconnecting to your game\u2026';
    olStatusEl.textContent = 'Reconnecting to your game\u2026';
    olOpenGameStream(gen);
  }
  document.getElementById('resume-game-btn').addEventListener('click', ()=>{
    if(nowPlayingGame) olResumeGame(nowPlayingGame.gameId, nowPlayingGame.color, nowPlayingGame.source);
  });
  document.querySelectorAll('[data-resume-go]').forEach(b=> b.addEventListener('click', ()=>{
    if(nowPlayingGame) olResumeGame(nowPlayingGame.gameId, nowPlayingGame.color, nowPlayingGame.source);
  }));
  lichessResumeReady = true;

  document.getElementById('start-online-seek').addEventListener('click', ()=>{
    if(!getLichessToken()){
      document.getElementById('online-token-warning').style.display='';
      return;
    }
    startOnlineSeek();
  });

