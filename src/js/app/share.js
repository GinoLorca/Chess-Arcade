  /* ---- Share (2026-11-01): a puzzle, a game at a move or a position, to a friend or a coach. The links are Lichess's
     own public pages, which open for anyone, no account and no Chess Arcade needed: a puzzle's training page, a game at
     the move (chess.com's game page for a chess.com game), a position on Lichess's analysis board. The device's share
     sheet when there is one (a phone, Safari), else the message copied; what happened is said beside the button. ---- */
  const SHARE_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  // a position on Lichess's analysis board, from the given side
  function shareLiPos(fen, color){ return 'https://lichess.org/analysis/'+String(fen || '').trim().replace(/\s+/g, '_')+(color==='black' ? '?color=black' : ''); }
  // what happened, beside the button (a status, read out); with a url: the link in a box to copy by hand, kept until the
  // next share there
  function shareSay(btn, msg, url){
    const box = btn && btn.parentNode;
    if(!box) return;
    let n = box.querySelector('.share-note');
    if(!msg){ if(n) n.remove(); return; }
    if(!n){ n = document.createElement('span'); n.className = 'share-note'; n.setAttribute('role', 'status'); box.appendChild(n); }
    clearTimeout(n._t); clearTimeout(n._f);
    n.textContent = '';
    n.classList.toggle('has-link', !!url);
    // its words a moment after it's on the page: a region that appears already filled isn't always read out (as hvSay)
    n._f = setTimeout(()=>{
      if(!n.isConnected) return;
      n.textContent = msg;
      if(!url){ n._t = setTimeout(()=>{ if(n.isConnected) n.remove(); }, 5000); return; }
      const inp = document.createElement('input');
      inp.type = 'text'; inp.readOnly = true; inp.value = url; inp.className = 'share-url';
      inp.setAttribute('aria-label', 'The link, to copy');
      inp.addEventListener('focus', ()=> inp.select());
      n.appendChild(inp);
      try{ inp.focus({ preventScroll:true }); inp.select(); }catch(e){}
    }, 60);
  }
  // the old way to copy, for a browser (or a frame) with no clipboard API: the keyboard goes back to the button
  function shareCopyOld(t, btn){
    let ok = false;
    try{
      const ta = document.createElement('textarea');
      ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      ok = document.execCommand('copy');
      ta.remove();
    }catch(e){ ok = false; }
    if(btn && btn.isConnected) try{ btn.focus({ preventScroll:true }); }catch(e){}
    return ok;
  }
  // o: { title, text, url }
  async function shareOut(btn, o){
    const data = { title:o.title, text:o.text, url:o.url };
    if(navigator.share){
      try{
        if(!navigator.canShare || navigator.canShare(data)){ await navigator.share(data); shareSay(btn, ''); return; }
      }catch(e){ if(e && e.name==='AbortError') return; }                 // the sheet was closed: nothing to say
    }
    const t = o.text+'\n'+o.url;
    let ok = false;
    try{ if(navigator.clipboard && navigator.clipboard.writeText){ await navigator.clipboard.writeText(t); ok = true; } }catch(e){ ok = false; }
    if(!ok) ok = shareCopyOld(t, btn);
    if(ok) shareSay(btn, 'Link copied'); else shareSay(btn, 'Copy this link:', o.url);
  }
  // a saved puzzle: its Lichess page, with its rating, who's to move and its themes
  function sharePuzzle(btn, p){
    const shown = (p.themes || []).filter(t=> !['short', 'long', 'veryLong', 'oneMove', 'master', 'masterVsMaster', 'superGM'].includes(t)).slice(0, 4).map(pzThemeLabel);
    shareOut(btn, { title:'Lichess puzzle #'+p.id, url:'https://lichess.org/training/'+p.id,
      text:'Lichess puzzle #'+p.id+' \u00b7 '+p.rating+' \u00b7 '+(p.solver==='b' ? 'Black' : 'White')+' to move'+(shown.length ? ' \u00b7 '+shown.join(', ') : '') });
  }
  // the review's Share: the game at the move you're on, or this position
  function hvShareMenu(btn){
    const S = HV_STATE;
    if(!S) return;
    if(hvMenu && hvMenu.opener===btn){ hvMenuClose(true); return; }
    hvMenuClose();
    const g = S.game, node = S.cur, base = hvBranchBase(node) || node;
    const d = g.createdAt ? new Date(Number(g.createdAt)).toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' }) : '';
    const bare = !!g._summary && !String(g.moves || '').trim();          // a game that didn't load here: its link only
    const who = bare ? 'A game on Lichess' : S.whiteName+' vs '+S.blackName+(d ? ', '+d : ''), color = S.flipped ? 'black' : 'white';
    const at = base && base.parent ? hvNodeLabel(base) : '', here = node && node.parent ? hvNodeLabel(node) : '';
    const items = [];
    if(g._puzzle) items.push(['The puzzle on Lichess', { title:'Lichess puzzle #'+g._puzzle.id, url:'https://lichess.org/training/'+g._puzzle.id, text:'Lichess puzzle #'+g._puzzle.id }]);
    else if(g._model) items.push(['The game on Lichess', { title:who, url:plMasterUrl(g._model, base && base.parent ? base.ply : 0), text:who+(at ? ' \u00b7 look at '+at : '') }]);
    else if(!g._practice && ccIsId(String(g.id)) && g.url) items.push(['The game on chess.com', { title:who, url:String(g.url), text:who+(at ? ' \u00b7 look at '+at : '') }]);
    else if(!g._practice && /^[A-Za-z0-9]{8}$/.test(String(g.id))) items.push(['The game, at this move', { title:who, url:'https://lichess.org/'+g.id+'/'+color+(base && base.parent ? '#'+((g.initialFen ? rpPlyOffset(g.initialFen) : 0) + base.ply) : ''), text:who+(at ? ' \u00b7 at '+at : '') }]);
    if(S.std && !bare && node && node.fen) items.push(['This position', { title:here ? 'After '+here : 'A position', url:shareLiPos(node.fen, color),
      text:(here ? 'After '+here : 'The starting position')+(g._puzzle ? ' \u00b7 Lichess puzzle #'+g._puzzle.id : g._practice ? '' : ' \u00b7 '+who) }]);
    if(!items.length) return;
    const el = hvEl('div', 'hv-pop hv-share-pop');
    el.setAttribute('role', 'menu');
    el.setAttribute('aria-label', 'Share');
    items.forEach(([label, o])=>{
      const b = hvEl('button', 'hv-pop-item', label);
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.addEventListener('click', (e)=>{ e.stopPropagation(); hvMenuClose(true); shareOut(btn, o); });
      el.appendChild(b);
    });
    const box = btn.parentNode;
    box.appendChild(el);
    el.style.left = Math.max(0, Math.min(btn.offsetLeft, box.clientWidth - el.offsetWidth))+'px';
    const fits = btn.getBoundingClientRect().bottom + 4 + el.offsetHeight <= (window.innerHeight || 800) - 8;      // else above the button
    el.style.top = (fits ? btn.offsetTop + btn.offsetHeight + 4 : btn.offsetTop - el.offsetHeight - 4)+'px';
    const outside = (e)=>{ if(!el.contains(e.target) && e.target!==btn) hvMenuClose(); };
    btn.setAttribute('aria-expanded', 'true');
    hvMenu = { el, node, opener:btn, outside, onClose:()=> btn.setAttribute('aria-expanded', 'false') };
    setTimeout(()=>{ if(hvMenu && hvMenu.el===el) document.addEventListener('pointerdown', outside, true); }, 0);
    el.addEventListener('keydown', (e)=>{
      const its = [...el.querySelectorAll('.hv-pop-item')], i = its.indexOf(document.activeElement);
      if(e.key==='ArrowDown'){ e.preventDefault(); e.stopPropagation(); its[(i + 1) % its.length].focus(); }
      else if(e.key==='ArrowUp'){ e.preventDefault(); e.stopPropagation(); its[(i - 1 + its.length) % its.length].focus(); }
      else if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); hvMenuClose(true); }
      else if(e.key==='Tab') hvMenuClose();
    });
    const first = el.querySelector('.hv-pop-item');
    if(first) try{ first.focus({ preventScroll:true }); }catch(e){}
  }
  function pxNote(btn, text){
    const box = btn && btn.parentNode;
    if(!box || !text) return;
    let n = box.querySelector('.px-note');
    if(!n){ n = document.createElement('span'); n.className = 'px-note'; n.setAttribute('role', 'alert'); box.appendChild(n); }
    n.textContent = text;
  }
  // the review (any move: under the board, the move menu), a puzzle's analysis, or a played-out game's own analysis
  function pxFromBoard(node){
    const S = HV_STATE;
    if(!S || !node || !S.std) return;
    const P = S.game._practice, g = S.game;
    const color = P ? (P.color==='b' ? 'black' : 'white') : (S.me || (S.flipped ? 'black' : 'white'));
    const back = P ? P.back : { game:g, user:S.username, at:hvNodeRef(node), flip:S.flipped };
    const d = g.createdAt ? new Date(g.createdAt).toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' }) : '';
    const meta = P ? P.meta : g._puzzle ? 'From puzzle #'+g._puzzle.id : 'From '+[S.whiteName+' vs '+S.blackName, d].filter(Boolean).join(' \u00b7 ');
    const why = pxOpen({ fen:node.fen, color, title: node.parent ? 'After '+hvNodeLabel(node) : P ? P.title : 'The starting position', meta, back });
    if(why) hvSay(why);
  }
  // a prep gap or a brief fact's spot: L = { who, atPly, played }, the games that reached it (the first replays it);
  // your opponents' move: the position after it; yours: the position you played it in
  function pxFromSpot(L, list, color, where, fid){
    const e = list && list[0];
    if(!e || !L || L.atPly==null) return PX_NO_REPLAY;
    const toks = String(e.g.moves || '').trim().split(/\s+/), n = L.who==='opp' ? L.atPly + 1 : L.atPly;
    const fen = pxAfter(toks, n, null);
    if(!fen) return PX_NO_REPLAY;
    const mv = rpMoveText(L.atPly, L.played);
    return pxOpen({ fen, color, title: n ? 'After '+rpMoveText(n - 1, toks[n - 1]) : 'The starting position',
      meta: (L.who==='opp' ? mv+' isn\u2019t in your lines' : 'You played '+mv+' here')+(where ? ' '+where : ''), back:{ y:window.scrollY, fid } });
  }
  // the end of one of your Repertoire Lab lines, as its color
  function pxFromLine(l, back){
    if(!l || !RP) return PX_NO_REPLAY;
    const o = RP.ops.get(l.openingId), c = RP.chs.get(l.chapterId);
    const fen = o ? pxAfter(l.moves, l.moves.length, l.fen || null) : null;
    if(!fen) return PX_NO_REPLAY;
    const k = l.moves.length;
    return pxOpen({ fen, color:o.color, title: k ? 'After '+rpMoveText(l.off + k - 1, l.moves[k - 1]) : 'Where your line starts',
      meta:'The end of your line: '+(c ? rpChapterPath(o, c)+' \u203a ' : '')+l.short, back });
  }
  // a group: its position, else where its moves end; the side it shows at the bottom
  function pxGroupFen(G){
    if(G.fen && nbValidFen(G.fen)) return G.fen;
    const t = G.line ? G.line.split(/\s+/) : [];
    return t.length ? pxAfter(t, t.length, null) : null;
  }
  function pxFromGroup(G){
    const fen = G ? pxGroupFen(G) : null;
    if(!fen) return PX_NO_REPLAY;
    const t = G.line ? G.line.split(/\s+/) : [];
    return pxOpen({ fen, color:G.flip ? 'black' : 'white', title:G.name, meta: t.length ? 'Your group, after '+rpMoveText(t.length - 1, t[t.length - 1]) : 'Your group\u2019s position',
      back:{ y:window.scrollY, sel:'#ghg-px' } });
  }
  // Positions: the board set up there, you to move (as the color picked under "Your games as", else the side at the bottom)
  function pxSetupFen(turn){
    const B = GHP.board, rows = [];
    for(let r = 7; r >= 0; r--){
      let row = '', gap = 0;
      for(let c = 0; c < 8; c++){
        const p = B[r*8 + c];
        if(!p){ gap++; continue; }
        if(gap){ row += gap; gap = 0; }
        row += p.charAt(0)==='w' ? p.charAt(1) : p.charAt(1).toLowerCase();
      }
      rows.push(row + (gap || ''));
    }
    const cs = (B[4]==='wK' && B[7]==='wR' ? 'K' : '')+(B[4]==='wK' && B[0]==='wR' ? 'Q' : '')+(B[60]==='bK' && B[63]==='bR' ? 'k' : '')+(B[60]==='bK' && B[56]==='bR' ? 'q' : '');
    return rows.join('/')+' '+turn+' '+(cs || '-')+' - 0 1';
  }
  function pxSetupKey(){ return GHP.board.join(',')+'|'+(GHP.color || (GHP.flip ? 'black' : 'white')); }
  function pxFromSetup(){
    const msg = document.getElementById('ghp-px-msg'), color = GHP.color || (GHP.flip ? 'black' : 'white');
    const why = pxOpen({ fen:pxSetupFen(color.charAt(0)), color, title:'Your position', meta:'Set up in Positions \u00b7 you move first',
      back:{ y:window.scrollY, sel:'#ghp-px' } });
    msg.textContent = ''; msg.dataset.k = pxSetupKey();
    if(why) setTimeout(()=>{ if(msg.dataset.k===pxSetupKey()) msg.textContent = why; }, 60);
  }
  document.getElementById('ghp-px').addEventListener('click', pxFromSetup);
  document.getElementById('ghg-px').addEventListener('click', (e)=>{ const G = GH_UI.group ? gpGet(GH_UI.group) : null; if(G) pxNote(e.currentTarget, pxFromGroup(G)); });
  document.getElementById('gh-lc-px').addEventListener('click', (e)=>{ const X = GH_LC, b = e.currentTarget; if(X && X.line) pxNote(b, pxFromLine(X.line, { y:window.scrollY, sel:'#gh-lc-px' })); });

  annoMountLabels();
  (function wireAnnoHintCollapse(){
    const KEY = 'annoHintCollapsed';
    let collapsed = false;
    try{ collapsed = localStorage.getItem(KEY) === '1'; }catch(e){}   // blocked storage must not stop the app booting
    const hints = [...document.querySelectorAll('.anno-hint')];
    hints.forEach(hint=>{
      const keepFirst = hint.dataset.dynamic === 'true';
      const kids = [...hint.childNodes];
      // The arrow-profile label / off note stay their own item at the end.
      const own = kids.filter(k=> k.nodeType===1 && k.matches('.anno-profile, .anno-profile-off'));
      const restKids = (keepFirst ? kids.slice(1) : kids).filter(k=> own.indexOf(k)<0);
      const textWrap = document.createElement('span');
      textWrap.className = 'anno-hint-text';
      restKids.forEach(k=> textWrap.appendChild(k));
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'anno-toggle';
      toggle.setAttribute('aria-label','Toggle controls hint');
      hint.insertBefore(toggle, hint.firstChild);
      hint.appendChild(textWrap);
      own.forEach(k=> hint.appendChild(k));
      toggle.addEventListener('click', ()=>{
        collapsed = !collapsed;
        try{ localStorage.setItem(KEY, collapsed?'1':'0'); }catch(e){}
        applyState();
      });
    });
    function applyState(){
      hints.forEach(hint=>{
        hint.classList.toggle('collapsed', collapsed);
        const btn = hint.querySelector('.anno-toggle');
        if(btn) btn.textContent = collapsed ? '\u25B8' : '\u25BE';
      });
    }
    applyState();
  })();

  // Installed (standalone/home-screen) mode has no browser chrome, so the
  // OS's own pull-to-refresh -- tied to dragging past the address bar --
  // never fires once the app is added to the home screen. This recreates
  // the gesture by hand: pull down past a threshold while scrolled to the
  // very top, release, and the page reloads, with the badge above
  // following the pull and flipping into a spin on release. Only armed in
  // standalone/installed mode (matchMedia, plus the older iOS-specific
  // navigator.standalone) so it never doubles up with a real browser
  // tab's own native gesture. Also never armed inside a play-* view --
  // every drill's own board fills the top of the page in play mode, so a
  // downward drag to move a piece would otherwise be indistinguishable
  // from this gesture and could misfire mid-game.
  (function initPullToRefresh(){
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if(!isStandalone) return;

    const indicator = document.getElementById('pull-refresh-indicator');
    const icon = document.getElementById('pull-refresh-icon');
    if(!indicator || !icon) return;

    const THRESHOLD = 70; // px of visual pull before release triggers a refresh
    const MAX_PULL = 110;
    let startY = null;
    let pulling = false;
    let refreshing = false;
    let lastPull = 0;

    function atTop(){
      return (document.scrollingElement || document.documentElement).scrollTop <= 0;
    }
    function reset(){
      pulling = false;
      startY = null;
      lastPull = 0;
      indicator.classList.remove('visible');
      indicator.style.transform = '';
      icon.style.transform = '';
    }

    document.addEventListener('touchstart', (e)=>{
      if(refreshing || currentView.indexOf('play')===0) return;
      if(e.touches.length !== 1 || !atTop()){ startY = null; return; }
      startY = e.touches[0].clientY;
      pulling = false;
    }, { passive:true });

    document.addEventListener('touchmove', (e)=>{
      if(startY === null || refreshing) return;
      const dy = e.touches[0].clientY - startY;
      if(dy <= 0 || !atTop()){
        if(pulling) reset();
        return;
      }
      pulling = true;
      lastPull = Math.min(dy * 0.5, MAX_PULL); // damped, like the native gesture
      indicator.classList.add('visible');
      indicator.style.transform = `translateX(-50%) translateY(${lastPull}px)`;
      icon.style.transform = `rotate(${Math.min(lastPull / THRESHOLD, 1) * 180}deg)`;
    }, { passive:true });

    document.addEventListener('touchend', ()=>{
      if(!pulling){ startY = null; return; }
      if(lastPull >= THRESHOLD){
        refreshing = true;
        indicator.style.transform = `translateX(-50%) translateY(${THRESHOLD}px)`;
        icon.style.transform = '';
        icon.classList.add('spinning');
        location.reload();
      } else {
        reset();
      }
    });

    document.addEventListener('touchcancel', reset);
  })();

  // Land on whatever section a shared link pointed at. Runs on the very
  // first load AND on every later hashchange -- a hash-only navigation
  // (clicking a second, different deep link while this same tab is still
  // open on this page) never reloads the document or re-runs this script,
  // it just fires 'hashchange', so without this listener a link clicked
  // into an already-open tab would silently do nothing at all. A
  // `?param=value&...start=1` suffix pre-fills that drill's own settings
  // rows the same way (see the DEEP_LINKS/dlApply* block near showView)
  // and, for drills that allow it, clicks the real Start button too.
  function openDeepLink(hash, opts){
    const hashIdx = hash.indexOf('?');
    const slug = hashIdx===-1 ? hash : hash.slice(0, hashIdx);
    const params = new URLSearchParams(hashIdx===-1 ? '' : hash.slice(hashIdx+1));
    if(!slug) return;
    if(slug === 'settings'){
      const overlay = document.getElementById('settings-overlay');
      if(overlay) overlay.classList.add('active');
      if(params.get('rl')==='1') rlOpenSettings();
      if(params.get('cc')==='1') ccOpenSettings();
      return;
    }
    // #game/<id>?ply=N: a game of yours in the review at that move (a reload, Back, Forward)
    if(slug.indexOf('game/')===0) return dlOpenGame(slug.slice(5), params);
    // #puzzle/<id>: one Lichess puzzle as practice (never reported, so it
    // works the same with or without a token). The cut at "?" above keeps
    // #puzzle?theme=...&start=1 on the Puzzles route.
    if(slug.indexOf('puzzle/')===0){
      const id = slug.slice(7);
      if(/^\w{5}$/.test(id)) phReplay(id, 'Shared link');
      else phOpen('setup-puzzle', 'That link doesn\u2019t name a Lichess puzzle.');   // also catches the reserved A,B,C form
      return;
    }
    // #blunders: Game History's Analytics on Blunder Forensics (a link's filters kept)
    if(slug==='blunders'){ params.set('view', 'analytics'); params.set('sub', 'blunders'); openDeepLink('history?'+params.toString()); return; }
    const route = DEEP_LINKS[slug];
    if(!route) return;
    const btn = document.getElementById(route.card);
    if(!btn) return;
    btn.click();
    // Back or Forward onto a settings screen (a drill, Puzzles, Play): the screen as it is now; a link or a reload sets it
    if(opts && opts.showOnly && !route.applyParams && (route.fields || []).length) return;
    if(route.applyParams) route.applyParams(params);
    else dlApplyFields(route, params);
    if(route.startBtn && params.get('start')==='1'){
      const startBtn = document.getElementById(route.startBtn);
      if(startBtn) startBtn.click();
    }
    // No explicit hash restore needed here: every click above (the card,
    // each applied field, Start) is a real click on a real control, and
    // the delegated listeners near showView re-sync the address bar off
    // the actual resulting DOM state after each one -- so by now it
    // already reflects reality, including any field this link left
    // unspecified (shown at its real current value, not just omitted).
  }
  dlApply(initialHash, initialState, true);         // the address the page opened with (a reload: the same page), written over nothing
  if(pdbReady) pdbRunResume();          // a RATED run started again by a reload: its setup values come back after (PUZZLE DASHBOARD)
  window.addEventListener('hashchange', (e)=>{
    if(dlEmbed()){ openDeepLink(decodeURIComponent(location.hash.slice(1))); return; }
    // Back/Forward's popstate (just before) applied it already, and may have tidied the address since
    if(e.newURL===DL_POP_HREF || e.newURL!==location.href){ if(e.newURL===DL_POP_HREF) DL_POP_HREF = null; return; }
    dlApply(decodeURIComponent(location.hash.slice(1)), history.state);
  });
  window.addEventListener('popstate', (e)=>{
    if(dlEmbed()) return;
    DL_POP_HREF = location.href;           // (a step at the same address as the page under it, a board, is a step all the same)
    // a game on (Play Online, a bot): the first Back only says how to leave it; the game goes on at Lichess either way
    // Forward (or Back) onto the step of a game left while it was on, and Lichess said lately it still is: back into it
    let back = null;
    try{ back = e.state && e.state.v==='play-online' && currentView!=='play-online' && nowPlayingGame && olPlayableHere(nowPlayingGame) && Date.now() - nowPlayingAt < 120000 ? nowPlayingGame : null; }catch(err){}
    if(back){
      DL_POP = true;
      try{ olResumeGame(back.gameId, back.color, back.source); }catch(err){}
      finally{ DL_POP = false; DL_HERE = location.href; }
      return;
    }
    let live = false;
    try{ live = currentView==='play-online' && !!roundOl && roundOl.phase==='live'; }catch(err){}
    if(live && Date.now() > DL_OL_ARMED){
      DL_OL_ARMED = Date.now() + 8000;
      try{ history.pushState(dlState({ pv:(e.state && e.state.v) || null }), '', DL_HERE); }catch(err){}
      DL_HERE = location.href;
      nbToast('Your game is still on. Press Back again to leave it (it keeps going on Lichess).');
      return;
    }
    dlApply(decodeURIComponent(location.hash.slice(1)), e.state);
  });
  // Challenges: home's option names fitted, then the first look a moment after boot (every 20 s from there, chRefresh)
  if(chReady){ pdFit(); setTimeout(()=> chRefresh(currentView==='challenges'), 1500); }

  // Covers the one case the menu-check inside showView() structurally
  // can't: the very first, boot-time call to showView('menu') runs long
  // before this point in the script, so it could never have shown the
  // "Return to game" banner for a game left running from a closed tab or
  // a quit app -- exactly the scenario this whole feature is for.
  checkNowPlaying();

  // The "solved it" box. It watches the result banners of the drills that
  // go position by position, and when one appears it opens over the middle
  // of the screen with the same words and the same next step. Every button
  // here just clicks the banner's own button, so each drill's logic stays
  // exactly where it was.
  (function wireNextBox(){
    const overlay = document.getElementById('next-overlay');
    const titleEl = document.getElementById('next-title');
    const subEl = document.getElementById('next-sub');
    const answerEl = document.getElementById('next-answer');
    const goBtn = document.getElementById('next-go');
    const reviewBtn = document.getElementById('next-review');
    const settingsBtn = document.getElementById('next-settings');
    const saveBtn = document.getElementById('next-save');
    const linkBtn = document.getElementById('next-link');
    const analyzeBtn = document.getElementById('next-analyze');
    const gzGameBtn = document.getElementById('next-gzgame');
    const BANNERS = ['result-banner', 'knight-result-banner', 'checks-result-banner', 'pz-result-banner', 'wl-result-banner', 'wl-step-banner', 'sb-result-banner', 'sb-step-banner']
      .map(id => document.getElementById(id)).filter(Boolean);
    // dismissed: the banner whose box was closed to look at the board, so it
    // stays closed until that round is over.
    let current = null, dismissed = null, openTimer = 0, returnFocus = null;
    // afterSave: the banner whose box made way for the Save dialog; it comes
    // back (focus on Next) when the dialog closes.
    let afterSave = null;
    const saveOv = document.getElementById('save-overlay');
    nextBoxAfterSave = () => { const b = afterSave; afterSave = null; if(b && shown(b) && dismissed !== b) open(b); };
    // afterAnalyze: the banner whose box made way for the analysis board. On
    // coming back (pzaReturn) the box is there again, focus on Analyze; one
    // that was about to open opens, one closed to look at the board stays
    // closed. True when it opened.
    let afterAnalyze = null;
    nextBoxAfterAnalyze = () => {
      const b = afterAnalyze || document.getElementById('pz-result-banner'), mine = !!afterAnalyze;
      afterAnalyze = null;
      if(!b || !shown(b) || dismissed === b) return false;
      open(b);
      returnFocus = document.getElementById('pz-analyze');
      if(mine) analyzeBtn.focus({ preventScroll:true });
      return true;
    };
    // A box-only banner (data-box-only, never drawn) counts as shown while
    // its display says so and its view is on screen.
    const shown = el => el.style.display !== 'none'
      && (el.hasAttribute('data-box-only') ? !!el.closest('.view.active') : el.offsetParent !== null);
    const bannerButtons = b => {
      const btns = b.querySelectorAll('.btn-row button');
      return { next: btns[0] || null, settings: btns[1] || null };
    };
    function open(banner){
      const line = banner.querySelector('.result-line');
      const sub = banner.querySelector('.result-sub');
      const ans = banner.querySelector('.result-answer');
      if(line && line.querySelector('.pz-san')){ titleEl.textContent = ''; line.childNodes.forEach(n=> titleEl.appendChild(n.cloneNode(true))); }      // a move's name keeps its span (pzLineSet)
      else titleEl.textContent = line ? line.textContent : 'Round complete';
      subEl.innerHTML = sub ? sub.innerHTML : '';
      answerEl.innerHTML = ans ? ans.innerHTML : '';
      const { next, settings } = bannerButtons(banner);
      const words = (el, b)=>{ if(b.querySelector('.tr-nw')) el.replaceChildren(trNoBreak(ghEl('span'), b.textContent)); else el.textContent = b.textContent; };          // (Train it: a name with a hyphen stays together here too)
      if(next) words(goBtn, next); else goBtn.textContent = 'Next position';
      settingsBtn.style.display = settings && settings.style.display !== 'none' ? '' : 'none';
      if(settings) words(settingsBtn, settings);
      const gzRound = banner.id === 'pz-result-banner' && gzRoundOn();          // a puzzle from your game: never saved or linked
      const isPuzzle = banner.id === 'pz-result-banner' && !!roundPz && !gzRound;
      gzGameBtn.style.display = gzRound && roundPz.done ? '' : 'none';
      saveBtn.style.display = isPuzzle ? '' : 'none';
      if(isPuzzle) saveBtn.innerHTML = spIsSaved(String(roundPz.id)) ? '&#9733; Saved' : '&#9734; Save puzzle';
      linkBtn.style.display = isPuzzle ? '' : 'none';
      if(isPuzzle) linkBtn.textContent = phShareMode() ? 'Share puzzle' : 'Copy link';
      analyzeBtn.style.display = isPuzzle && roundPz.done ? '' : 'none';     // never Whose Line or Static Boards
      current = banner;
      returnFocus = document.activeElement;
      overlay.classList.add('active');
      goBtn.focus({ preventScroll:true });
    }
    function close(){
      clearTimeout(openTimer);
      if(!overlay.classList.contains('active')) return;
      overlay.classList.remove('active');
      if(returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll:true });
      returnFocus = null;
    }
    onLeavePlay(close);          // Back, a swipe or a link with the box open: it goes with its board (2026-12-25)
    function act(which){
      const banner = current;
      close();
      if(!banner) return;
      const btn = bannerButtons(banner)[which];
      if(btn) btn.click();
    }
    goBtn.addEventListener('click', () => act('next'));
    // Save from the box: it steps aside (as "look at the board" does) so the
    // dialog has the keyboard to itself.
    saveBtn.addEventListener('click', () => { afterSave = current; close(); spOpenSave(); });
    // Copy (or share) a link to the puzzle; the box stays open.
    linkBtn.addEventListener('click', () => { if(roundPz) phShare(String(roundPz.id), linkBtn, linkBtn.closest('.next-card')); });
    // Analyze: the box steps aside for the analysis board, and is back on returning.
    analyzeBtn.addEventListener('click', () => { afterAnalyze = current; close(); pzaFromRound(true); });
    settingsBtn.addEventListener('click', () => act('settings'));
    gzGameBtn.addEventListener('click', () => { close(); gzOpenGame(); });
    const review = () => { dismissed = current; close(); };
    reviewBtn.addEventListener('click', review);
    overlay.addEventListener('click', e => { if(e.target === overlay) review(); });
    document.addEventListener('keydown', e => {
      if(!overlay.classList.contains('active')) return;
      if(e.key === 'Escape'){ e.preventDefault(); review(); }
      // Enter on a box button (or in the copy-by-hand link field) is that
      // control's own; anywhere else it's Next.
      else if(e.key === 'Enter' && ![reviewBtn, settingsBtn, saveBtn, linkBtn, analyzeBtn, gzGameBtn].includes(document.activeElement)
              && !(document.activeElement && document.activeElement.classList.contains('ph-url'))
              && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#next-answer button'))){      // (Find the plan's links in the box: their own Enter)
        e.preventDefault();
        // data-fresh-enter: an Enter still held from the press before the
        // box (Check, then the key repeats) is not a Next.
        if(e.repeat && current && current.hasAttribute('data-fresh-enter')) return;
        act('next');
      }
    }, true);
    // A short pause first, so the move that finished the round is seen
    // landing before the box covers the middle of the board.
    const watch = new MutationObserver(() => {
      for(const b of BANNERS){
        if(shown(b)){
          const isOpen = overlay.classList.contains('active') && current === b;
          if(!isOpen && dismissed !== b){
            clearTimeout(openTimer);
            openTimer = setTimeout(() => {
              if(!shown(b) || dismissed === b) return;
              if(saveOv && saveOv.classList.contains('active')){ afterSave = b; return; }   // not over the dialog
              open(b);
            }, 450);
          }
          return;
        }
      }
      close();
      current = null;
      dismissed = null;
      afterSave = null;
      afterAnalyze = null;
    });
    BANNERS.forEach(b => watch.observe(b, { attributes:true, attributeFilter:['style'] }));
  })();

