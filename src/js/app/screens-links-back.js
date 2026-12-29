  /* ---------------- UI wiring ---------------- */

  const views = {
    menu: document.getElementById('view-menu'),
    hub: document.getElementById('view-hub'),
    setup: document.getElementById('view-setup'),
    play: document.getElementById('view-play')
  };
  const pageHeaderEl = document.getElementById('page-header');
  const wrapEl = document.getElementById('wrap');
  /* Leaving a play view has to stop that drill's clock. Without this a timer
     keeps ticking on a hidden board and can fire its end-of-round handler
     long after you have walked away — which the home button makes very easy
     to do. Each drill registers how to shut itself down. */
  const leaveHooks = [];
  function onLeavePlay(fn){ leaveHooks.push(fn); }
  let currentView = 'menu';
  const homeFabEl = document.getElementById('home-fab');
  // showView('menu') fires immediately below, long before getLichessToken/
  // checkNowPlaying exist (those come from the Play Online section much
  // further down the script) -- calling either from that first boot-time
  // call would hit a "used before initialization" error on a still-unset
  // const. This flips true only once that section finishes defining
  // itself, so the menu-check inside showView() is a no-op until then; a
  // separate, explicit checkNowPlaying() call at the very end of the
  // script (once everything really is ready) covers the boot case.
  let lichessResumeReady = false;
  // Challenges (the CHALLENGES block, after Play Online) is set up: showView and applyLookPrefs wait for it
  let chReady = false;

  // Deep-linking: one table covers both directions. On load, a `#slug` in
  // the address bar clicks the real card button (not showView directly) so
  // side effects like a card's own token-warning check still fire. Once a
  // mapped view becomes active, the address bar is rewritten to match, so
  // whatever's on screen always has a shareable link.
  //
  // A link can also carry `?param=value&...` to pre-fill that drill's own
  // settings, since every settings row in this file (whether wired through
  // wireToggleRow/wireMultiToggleRow/wireCustomClock or by hand) shares the
  // same DOM contract: a container element whose children carry a
  // `data-val` (or, for a combined time+increment row, `data-time`/
  // `data-inc`). Applying a param means finding and clicking the real
  // button for it -- same "trigger the real control" philosophy as the
  // card buttons above -- so every listener's own side effects (updating
  // its settings object, toggling a hint, revealing a custom-time input)
  // fire exactly as a manual click would, with nothing to keep in sync by
  // hand as those listeners change. `startBtn: null` means "pre-fill only,
  // never auto-start": Play Bot/Play Online's start buttons kick off a
  // real Lichess challenge or seek, a real-world action a shared link
  // shouldn't trigger without an explicit click.
  const DEEP_LINKS = {
    kiss:         { view:'setup-kiss',       card:'card-kiss',        startBtn:'start-kiss-drill',
                    fields:[ {param:'time', type:'clock', row:'kiss-time-row', input:'kiss-time-custom'} ] },
    ghosts:       { view:'setup-ghosts',     card:'card-ghosts',      startBtn:'start-ghosts-drill',
                    fields:[ {param:'packs', type:'multi', row:'ghosts-pack-row'},
                             {param:'time', type:'clock', row:'ghosts-pace-row', input:'ghosts-pace-custom'} ] },
    ground:       { view:'setup-ground',     card:'card-ground',      startBtn:'start-ground-drill',
                    fields:[ {param:'mode', type:'toggle', row:'ground-mode-row'},
                             {param:'time', type:'clock', row:'ground-pace-row', input:'ground-pace-custom'} ] },
    checkstorm:   { view:'setup-checkstorm', card:'card-checkstorm',  startBtn:'start-checkstorm-drill',
                    fields:[ {param:'time', type:'clock', row:'checkstorm-pace-row', input:'checkstorm-pace-custom'} ] },
    knight:       { view:'setup-knight',     card:'card-knight',      startBtn:'start-knight-drill',
                    fields:[ {param:'mode', type:'toggle', row:'knight-mode-row'},
                             {param:'difficulty', type:'toggle', row:'knight-diff-row'} ] },
    checks:       { view:'setup-checks',     card:'card-checks',      startBtn:'start-checks-drill',
                    fields:[ {param:'difficulty', type:'toggle', row:'checks-diff-row'},
                             {param:'countHint', type:'toggle', row:'checks-hint-row'},
                             {param:'time', type:'clock', row:'checks-time-row', input:'checks-time-custom'} ] },
    endgame:      { view:'setup-endgame',    card:'card-endgame',     startBtn:'start-endgame-drill',
                    fields:[ {param:'difficulty', type:'toggle', row:'endgame-diff-row'},
                             {param:'time', type:'clock', row:'endgame-time-row', input:'endgame-time-custom'} ] },
    loose:        { view:'setup',            card:'card-loose',       startBtn:'start-drill',
                    fields:[ {param:'side', type:'toggle', row:'side-row'},
                             {param:'difficulty', type:'toggle', row:'diff-row'},
                             {param:'time', type:'toggle', row:'time-row'},
                             {param:'reveal', type:'toggle', row:'reveal-row'} ] },
    coord:        { view:'setup-coord',      card:'card-coord',       startBtn:'start-coord-drill',
                    fields:[ {param:'orient', type:'toggle', row:'coord-orient-row'},
                             {param:'labels', type:'toggle', row:'coord-labels-row'},
                             {param:'time', type:'clock', row:'coord-time-row', input:'coord-time-custom'} ] },
    puzzle:       { view:'setup-puzzle',     card:'card-puzzle',      startBtn:'start-puzzle-drill',
                    fields:[ {param:'theme', type:'toggle', row:'puzzle-theme-grid'},
                             {param:'difficulty', type:'toggle', row:'puzzle-diff-row'},
                             {param:'color', type:'toggle', row:'puzzle-color-row'} ] },
    rush:         { view:'setup-rush',       card:'card-rush',        startBtn:'start-rush-drill',
                    fields:[ {param:'mode', type:'toggle', row:'rush-mode-row'} ] },
    'whose-line': { view:'setup-wl',         card:'card-wl',          startBtn:'start-wl-drill',
                    fields:[ {param:'pieces', type:'toggle', row:'wl-pieces-row'},
                             {param:'length', type:'toggle', row:'wl-length-row'},
                             {param:'time', type:'clock', row:'wl-time-row', input:'wl-time-custom'} ] },
    'static-boards': { view:'setup-sb', card:'card-sb', startBtn:'start-sb-drill',
                    fields:[ {param:'pieces', type:'toggle', row:'sb-pieces-row'},
                             {param:'area', type:'toggle', row:'sb-area-row'},
                             {param:'study', type:'toggle', row:'sb-study-row'},
                             {param:'place', type:'toggle', row:'sb-place-row'} ] },
    'play-bot':   { view:'setup-bot',        card:'card-play-bot',    startBtn:null,
                    fields:[ {param:'level', type:'toggle', row:'bot-level-row'},
                             {param:'color', type:'toggle', row:'bot-color-row'},
                             {param:'time', param2:'increment', type:'timeinc', row:'bot-time-row', timeInput:'bot-time-custom', incInput:'bot-inc-custom'} ] },
    'play-online':{ view:'setup-online',     card:'card-play-online', startBtn:null,
                    fields:[ {param:'color', type:'toggle', row:'online-color-row'},
                             {param:'rated', type:'toggle', row:'online-rated-row'},
                             {param:'showRatings', type:'toggle', row:'online-ratings-row'},
                             {param:'time', param2:'increment', type:'timeinc', row:'online-time-row', timeInput:'online-time-custom', incInput:'online-inc-custom'} ] },
    play:         { view:'hub',              card:'card-play',        startBtn:null, fields:[] },     // the Play page (#play)
    challenges:   { view:'challenges',       card:'card-challenges',  startBtn:null, fields:[] },     // games with friends (#challenges)
    // Game History's filters ride in the link (lazy: their code runs later)
    history:      { view:'history',          card:'card-history',     startBtn:null, fields:[],
                    getParams:()=> ghViewParams(), applyParams:p=> ghApplyViewParams(p) },
    // the Puzzle Dashboard's three tabs: Overview (?days=7|90, the PUZZLE DASHBOARD block), Saved, History; #saved and
    // #puzzle-dashboard open through hidden doors (the Play tile opens Overview), and go back to Play
    'puzzle-dashboard': { view:'puzzle-dash', card:'pzd-door-dash', startBtn:null, fields:[],
                    getParams:()=> pdbLinkParams(), applyParams:p=> pdbApplyLinkParams(p) },
    saved:        { view:'saved',            card:'pzd-door-saved',   startBtn:null, fields:[] },
    'puzzle-history': { view:'puzzle-history', card:'setup-ph-btn', startBtn:null,
                    fields:[ {param:'show', type:'toggle', row:'ph-show-row'} ] }
  };
  const VIEW_TO_SLUG = Object.fromEntries(Object.entries(DEEP_LINKS).map(([slug,r])=>[r.view,slug]));

  // Generic param appliers -- one per settings-row shape in this file (see
  // the DEEP_LINKS comment above). Each returns whether it found a real
  // control to act on, so a bad/typo'd param in a shared link degrades to
  // "left at default" instead of a thrown error.
  function dlFindRow(rowId){ return document.getElementById(rowId); }
  function dlClickValue(rowId, value){
    const row = dlFindRow(rowId);
    if(!row || value==null) return false;
    const btn = row.querySelector('[data-val="'+CSS.escape(String(value))+'"]');
    if(!btn) return false;
    btn.click();
    return true;
  }
  function dlClickMulti(rowId, valuesCsv){
    const row = dlFindRow(rowId);
    if(!row || valuesCsv==null) return false;
    const wanted = new Set(String(valuesCsv).split(',').map(s=>s.trim()).filter(Boolean));
    row.querySelectorAll('[data-val]').forEach(btn=>{
      const shouldBeActive = wanted.has(btn.dataset.val);
      if(btn.classList.contains('active') !== shouldBeActive) btn.click();
    });
    return true;
  }
  function dlSetClock(rowId, inputId, value){
    if(value==null) return false;
    if(dlClickValue(rowId, value)) return true; // exact preset match, e.g. time=4
    const row = dlFindRow(rowId);
    const input = document.getElementById(inputId);
    const customBtn = row && row.querySelector('[data-val="custom"]');
    if(!customBtn || !input || isNaN(parseFloat(value))) return false;
    customBtn.click();
    input.value = value;
    input.dispatchEvent(new Event('input', {bubbles:true}));
    input.dispatchEvent(new Event('change', {bubbles:true}));
    return true;
  }
  function dlSetTimeIncrement(rowId, timeInputId, incInputId, timeVal, incVal){
    const row = dlFindRow(rowId);
    if(!row || (timeVal==null && incVal==null)) return false;
    if(timeVal!=null && incVal!=null){
      const preset = [...row.querySelectorAll('[data-time]')]
        .find(b=> b.dataset.time===String(timeVal) && b.dataset.inc===String(incVal));
      if(preset){ preset.click(); return true; }
    }
    const customBtn = row.querySelector('[data-val="custom"]');
    const timeInput = document.getElementById(timeInputId);
    const incInput = document.getElementById(incInputId);
    if(!customBtn || !timeInput || !incInput) return false;
    customBtn.click();
    if(timeVal!=null){ timeInput.value = timeVal; timeInput.dispatchEvent(new Event('input', {bubbles:true})); }
    if(incVal!=null){ incInput.value = incVal; incInput.dispatchEvent(new Event('input', {bubbles:true})); }
    return true;
  }
  function dlApplyFields(route, params){
    (route.fields||[]).forEach(f=>{
      if(f.type==='toggle') dlClickValue(f.row, params.get(f.param));
      else if(f.type==='multi') dlClickMulti(f.row, params.get(f.param));
      else if(f.type==='clock') dlSetClock(f.row, f.input, params.get(f.param));
      else if(f.type==='timeinc') dlSetTimeIncrement(f.row, f.timeInput, f.incInput, params.get(f.param), params.get(f.param2));
    });
  }
  // The other direction: read whatever's CURRENTLY selected in a drill's
  // own settings rows back into URL params, so the address bar is always
  // a live, grab-able link for however the screen is actually configured
  // right now -- not just something a link could apply. Settings picked
  // by hand, with no link involved at all, still produce a real link.
  function dlCurrentParamsForRoute(route){
    const params = new URLSearchParams();
    (route.fields||[]).forEach(f=>{
      const row = document.getElementById(f.row);
      if(!row) return;
      if(f.type==='toggle'){
        const active = row.querySelector('[data-val].active');
        if(active) params.set(f.param, active.dataset.val);
      } else if(f.type==='multi'){
        const actives = [...row.querySelectorAll('[data-val].active')].map(b=>b.dataset.val);
        if(actives.length) params.set(f.param, actives.join(','));
      } else if(f.type==='clock'){
        const active = row.querySelector('.active');
        if(!active) return;
        if(active.dataset.val==='custom'){
          const input = document.getElementById(f.input);
          if(input) params.set(f.param, input.value);
        } else {
          params.set(f.param, active.dataset.val);
        }
      } else if(f.type==='timeinc'){
        const active = row.querySelector('.active');
        if(!active) return;
        if(active.dataset.val==='custom'){
          const t = document.getElementById(f.timeInput), i = document.getElementById(f.incInput);
          if(t) params.set(f.param, t.value);
          if(i) params.set(f.param2, i.value);
        } else if(active.dataset.time!=null){
          params.set(f.param, active.dataset.time);
          params.set(f.param2, active.dataset.inc);
        }
      }
    });
    return params;
  }
  // ---- Back and Forward (2026-12-02): every screen, Game History page, board and open game is a step in the browser's
  // history, so Back walks back through Chess Arcade instead of leaving it, and a reload opens the same page (a game
  // at its move). A new page is a new step (pushState); a filter, a setting, Start or the move in a game only updates
  // the step it's on (replaceState). Repertoire Lab's frame keeps the old way: its Back button stays its own.
  //   DL_BOOT: the page is still starting (nothing written until the address it opened with is applied)
  //   DL_POP: a Back/Forward step, a reload or a link being applied (it is the address already: nothing written)
  //   DL_CALM / DL_INPUT: just after a step is applied, a late redraw only updates it (never a new step) until a tap or key
  let DL_BOOT = true, DL_POP = false, DL_CALM = 0, DL_INPUT = 0, DL_GAME_TOK = 0, DL_HERE = location.href, DL_OL_ARMED = 0, DL_MOVE_T = 0, DL_Y = 0, DL_Y_AT = 0, DL_POP_HREF = null, DL_GAMEWAIT = false, DL_LASTPUSH = 0;
  const DL_SEEN = new Set();          // the screens opened in this visit (Back shows them as they are: dlApply)
  ['pointerdown', 'keydown'].forEach(t=> document.addEventListener(t, ()=>{ DL_INPUT = Date.now(); }, true));
  function dlEmbed(){ return document.documentElement.classList.contains('rl-embed'); }
  // the page an address names: Game History's tab and its pages (Blunder Forensics, a structure, a group, a puzzle kind)
  // are pages; its filters and site tab, a drill's settings and Start, and a game's move are not
  function dlKey(h){
    h = String(h || '').replace(/^#/, '');
    const i = h.indexOf('?'), slug = i < 0 ? h : h.slice(0, i), p = new URLSearchParams(i < 0 ? '' : h.slice(i+1));
    if(slug==='history') return ['history', p.get('view') || 'games', p.get('sub') || '', p.get('ps') || '', p.get('group') || '', p.get('gzk') || ''].join('|');
    return slug;
  }
  // h: '#...' or '' (home). opts.step: a new step even at the same address (a board opened over the page);
  // opts.replace: never a new step
  function dlWrite(h, opts){
    h = h || '';
    if(DL_GAMEWAIT) return;                        // a reload's game on its way: its address stays (dlOpenGame)
    const step = !!(opts && opts.step);
    if(step && (DL_BOOT || DL_POP)) return;        // applying a step: it is the step already
    if(!step && h===location.hash) return;
    const calm = Date.now() < DL_CALM + 1500 && DL_INPUT <= DL_CALM;        // a redraw just after a step, with no tap or key since
    // while a step is applied (or the page starts) the address is only tidied (its full form), never a new step
    // one tap is one step: a screen that passes through another on the way (no tap or key between) is the same step
    const merge = DL_LASTPUSH > 0 && DL_INPUT <= DL_LASTPUSH && Date.now() - DL_LASTPUSH < 1500;
    const push = !DL_BOOT && !DL_POP && !dlEmbed() && !(opts && opts.replace) && !calm && !merge && (step || dlKey(h)!==dlKey(location.hash));
    const url = h || (location.pathname + location.search);
    try{
      if(push){
        // the step being left keeps where the page was scrolled to (Back comes back there)
        const y = Date.now() - DL_Y_AT < 60 ? DL_Y : Math.round(window.scrollY || 0);       // (a screen change scrolls to the top first: showView kept it)
        history.replaceState(Object.assign({}, history.state || {}, { y }), '');
        history.pushState(dlState({ pv:(history.state && history.state.v) || null }), '', url);
        DL_LASTPUSH = Date.now();
        if(history.scrollRestoration!=='manual') history.scrollRestoration = 'manual';       // Back's scroll is ours (dlApply)
      } else history.replaceState(dlState(history.state), '', url);
    }catch(e){}
    DL_HERE = location.href;
  }
  // a step's own record: its screen (v), Game History's tab there (gv: a bare #history is the Games tab, or the tab you
  // were on last for a link of your own), the screen it was opened from (pv: an in-app back button goes Back to it)
  function dlState(base){
    const o = Object.assign({}, base || {}, { ca:1, v:currentView });
    try{ if(currentView==='history') o.gv = GH_UI.view; else delete o.gv; }catch(e){}
    return o;
  }
  // an in-app back button (data-nav) whose screen is the step before: Back itself (its tab and scroll come back with it)
  function dlBackTo(v){
    if(dlEmbed() || DL_BOOT || DL_POP) return false;
    const s = history.state;
    if(!s || !s.ca || s.pv!==v) return false;
    let live = false;
    try{ live = currentView==='play-online' && !!roundOl && roundOl.phase==='live'; }catch(e){}
    if(live) return false;              // a game on: the button leaves as it always has (Back would only warn)
    history.back();
    return true;
  }
  // a game in the review: its own address (Lichess's 8-character id, or chess.com's cc-<number>), at its move (a side
  // line: the move it left the game at; a side line not saved yet isn't played again by a reload)
  function dlGameOk(g){ return !!(g && !g._puzzle && !g._practice && !g._model && /^(cc-\d{1,20}|\w{8})$/.test(String(g.id || ''))); }
  function dlGameHash(g, ply){ return '#game/'+String(g.id)+(ply > 0 ? '?ply='+ply : ''); }
  function dlGameMoveSoon(){
    clearTimeout(DL_MOVE_T);
    DL_MOVE_T = setTimeout(()=>{        // (Safari takes 100 address writes in 10 s: a held arrow key writes once it stops)
      const S = typeof HV_STATE!=='undefined' ? HV_STATE : null;
      if(currentView!=='play-history' || !S || !dlGameOk(S.game)) return;
      const b = hvBranchBase(S.cur), h = dlGameHash(S.game, b ? b.ply || 0 : 0);
      if(dlKey(h)===dlKey(location.hash)) dlWrite(h, { replace:true });
    }, 350);
  }
  // all of the games are in (Lichess's list to its end or cap, chess.com's months), or nothing more is coming
  function dlGamesIn(){
    try{
      const li = !GH_STATE.loading && (GH_STATE.exhausted || GH_STATE.capped || !!GH_STATE.error || !ghMe());
      const cs = ghCcUp() ? ccState() : 'off', cc = cs==='off' || cs==='blocked' || cs==='error' || cs==='offline' || (cs==='ready' && ccFinal());
      return li && cc;
    }catch(e){ return false; }
  }
  // #game/<id>?ply=N: Game History comes up (its games load), then the game opens at that move. A tap or key before it
  // does means you've moved on: the wait stops there.
  async function dlOpenGame(id, params){
    const tok = ++DL_GAME_TOK, ply = Math.max(0, parseInt(params.get('ply'), 10) || 0), okId = /^(cc-\d{1,20}|\w{8})$/.test(id);
    if(okId && currentView==='play-history' && typeof HV_STATE!=='undefined' && HV_STATE && HV_STATE.game && String(HV_STATE.game.id)===id){
      const n = hvNodeFromRef({ ply }); if(n) hvGoNode(n); return true;         // the game on the board already: its move
    }
    if(okId){
      DL_GAMEWAIT = true;            // Game History's own writes wait: the address keeps naming the game (a second reload, too)
      try{ history.replaceState(dlState(history.state), '', '#game/'+id+(ply > 0 ? '?ply='+ply : '')); }catch(e){}
    }
    if(currentView!=='history' && currentView!=='play-history'){ const c = document.getElementById('card-history'); if(c) c.click(); }
    const stop = ()=>{
      if(tok!==DL_GAME_TOK) return;
      DL_GAME_TOK++; DL_GAMEWAIT = false; DL_POP = false; DL_BOOT = false;
      if(currentView==='history'){ const q = ghViewParams().toString(); dlWrite('#history'+(q ? '?'+q : ''), { replace:true }); }      // where you are, not the game
    };
    document.addEventListener('pointerdown', stop, true);
    document.addEventListener('keydown', stop, true);
    try{
      for(let i = 0; okId && i < 360 && tok===DL_GAME_TOK; i++){              // up to about 90 s of loading
        let g = null;
        try{ g = ghBaseList('all').find(x=> String(x.id)===id) || null; }catch(e){}
        if(g){ await ghOpenGame(g, ply ? { at:{ ply } } : {}); return tok===DL_GAME_TOK; }
        if(i > 4 && dlGamesIn()) break;
        await new Promise(r=> setTimeout(r, 250));
      }
      if(tok===DL_GAME_TOK){
        nbToast('That game isn\u2019t among the games loaded here.');
        if(currentView!=='history'){ const c = document.getElementById('card-history'); if(c) c.click(); }
      }
      return false;
    } finally {
      if(tok===DL_GAME_TOK) DL_GAMEWAIT = false;
      document.removeEventListener('pointerdown', stop, true);
      document.removeEventListener('keydown', stop, true);
    }
  }
  // Back, Forward, a reload or a typed address: the page it names, written over nothing; then the scroll it was left at
  function dlApply(h, state, boot){
    DL_POP = true;
    DL_HERE = location.href;
    const slug = h.split('?')[0];
    let r = null;
    try{
      if(!slug){
        const v = state && state.v;
        if(v && views[v] && v.indexOf('play')!==0 && !VIEW_TO_SLUG[v]) showView(v);
        else if(!boot || currentView!=='menu') showView('menu');        // (starting on home: home is up already)
      } else {
        // Game History's Games tab writes a bare #history (its other tabs say view=): a step this page wrote means Games
        // (a link of your own, from outside, still opens the tab you were on last)
        if(slug==='history' && state && state.ca && !/[?&]view=/.test(h)) h = 'history?' + (h.indexOf('?') > 0 ? h.slice(h.indexOf('?')+1) + '&' : '') + 'view=' + (state.gv==='games' || !state.gv ? 'games' : state.gv);
        // Back or Forward onto a screen of this visit: shown as it is (as the in-app back buttons do: its own back pill, its
        // settings, its period); Game History also takes its tab and page back. A screen not opened yet comes in by its door.
        const route = DEEP_LINKS[slug], ours = !boot && !!(state && state.ca);
        const tv = ours && route ? (state.v && views[state.v] && state.v.indexOf('play')!==0 ? state.v : route.view) : null;
        if(tv && DL_SEEN.has(tv)){
          showView(tv);
          if(slug==='history'){ const i = h.indexOf('?'); route.applyParams(new URLSearchParams(i < 0 ? '' : h.slice(i+1))); }
        } else r = openDeepLink(h, { showOnly:ours });
        // the Games tab's Favorites view is a step (ghGamesSub): a step of this page in the Games view without fav=1 is All games
        // (a bare #history keeps the remembered filters, the Favorites filter aside), on Back, Forward and a reload alike
        if(slug==='history' && state && state.ca && typeof ghStepFav==='function') ghStepFav(h);
      }
    }catch(e){}
    const done = ()=>{
      const gameGone = slug.indexOf('game/')===0 && currentView!=='play-history';
      DL_POP = false; DL_BOOT = false;
      DL_CALM = Date.now(); DL_HERE = location.href;
      if(!dlEmbed()) try{ history.replaceState(dlState(history.state), ''); }catch(e){}
      if(gameGone && currentView==='history'){ const q = ghViewParams().toString(); dlWrite('#history'+(q ? '?'+q : ''), { replace:true }); }      // the game wasn't found: the address says where you are
      const y = state && state.y;
      if(y > 0 && !boot){
        const at = Date.now();
        [0, 120, 400, 900].forEach(ms=> setTimeout(()=>{
          if(DL_INPUT > at) return;          // you've scrolled or tapped since: yours wins
          if(Math.abs((window.scrollY || 0) - y) > 4 && document.documentElement.scrollHeight >= y + window.innerHeight * .5) window.scrollTo(0, y);
        }, ms));
      }
    };
    if(r && typeof r.then==='function') return r.then(done, done);        // a game: Game History first, the game when it's in
    done();
    return null;
  }
  function dlSyncHash(slug, withStart, opts){
    if(!slug){ dlWrite(''); return; }
    const route = DEEP_LINKS[slug];
    const params = route ? (route.getParams ? route.getParams() : dlCurrentParamsForRoute(route)) : new URLSearchParams();
    if(withStart) params.set('start','1');
    const str = params.toString(), h = '#'+slug+(str?'?'+str:'');
    // the same address: nothing to write (Safari allows 100 replaceState calls per 10 s, then throws; a write after a
    // redraw also forces the browser to restyle the page there and then)
    if(location.hash===h) return;
    dlWrite(h, opts);
  }
  // showView('menu') below immediately rewrites the address bar, wiping any
  // incoming #hash before the page-bottom deep-link handler ever runs -- so
  // grab it now, while it's still there.
  const initialHash = decodeURIComponent(location.hash.slice(1));
  const initialState = (()=>{ try{ return history.state; }catch(e){ return null; } })();      // (before the first write tags it)

  function showView(name){
    const prevView = currentView;
    DL_SEEN.add(name);
    DL_Y = Math.round(window.scrollY || 0); DL_Y_AT = Date.now();        // the page being left: where it was scrolled to (dlWrite)
    // Game History opened on Analytics: Your record on 24 hours (gaRecReset; nothing while the page is still starting)
    if(name==='history' && currentView!=='history') try{ if(GH_UI.view==='analytics') gaRecReset(); }catch(e){}
    if(name!=='history' && currentView==='history') try{ GA_REC.keep = false; }catch(e){}        // (Game History left: opened afresh)
    if(name!=='history' && currentView==='history') GH_FAV_KEEP = null;          // (the games whose star was taken off under Favorites go: fvKept)
    if(currentView==='history' && name!=='history' && typeof ojLeave==='function') ojLeave(name);
    if(currentView==='history' && name!=='history' && typeof ghClampClose==='function') ghClampClose(false);    // a CLAMP letter's box stays with its list
    if(currentView !== name && currentView.indexOf('play')===0){
      leaveHooks.forEach(fn=>{ try{ fn(); }catch(e){} });
    }
    currentView = name;
    Object.entries(views).forEach(([k,el])=> el.classList.toggle('active', k===name));
    try{ if(typeof sgWxHold==='function') sgWxHold(); }catch(e){}       // Stained Glass: the weather holds still on a clock board
    try{ if(typeof nnSkyHold==='function') nnSkyHold(); }catch(e){}     // Grand Theft: the moving sky holds still on a board screen
    try{ if(typeof osView==='function') osView(); }catch(e){}           // Outer Space: Earth is drawn less often behind a board
    // The header eats real estate every "play" view needs for the board —
    // drop it there so the whole board fits without scrolling, instead of
    // shrinking the board itself. Menu/setup views keep it for orientation.
    const isPlay = name.indexOf('play')===0;
    pageHeaderEl.style.display = isPlay ? 'none' : '';
    wrapEl.classList.toggle('play-mode', isPlay);
    homeFabEl.style.display = name==='menu' ? 'none' : '';
    window.scrollTo({top:0, behavior:'smooth'});
    // Keep the address bar pointed at whatever's on screen -- but only for
    // "entry" views. A play-* sub-state isn't something you'd want to land
    // back on directly (mid-drill state isn't reconstructed from a link).
    if(!isPlay) dlSyncHash(VIEW_TO_SLUG[name]);
    else if(name!=='play-history' && name!==prevView && String(prevView).indexOf('play')!==0) dlWrite(location.hash, { step:true });   // a board over the page: Back comes back to the page (a game in the review: its own address, hvOpen)
    if(name==='saved') spLibraryShown();     // name first: never touches the library before it exists
    if(name==='history') ghShown();          // loads (first visit) and draws Game History
    // Puzzle History (all bail until its block has run: boot shows the menu first).
    if(PH) phSaveGen++;                      // a history Save still fetching won't open over the new screen
    if(name==='puzzle-history') phShown();
    // the Puzzle Dashboard: its tabs and back pill, Overview's numbers, a RATED run's setup put back once it's left
    if(pdbReady) pdbOnView(name);
    if(name==='menu' || name==='setup-puzzle') phRenderLeft();
    // Refresh whether there's a live Lichess game to offer "Return to
    // game" for every time the menu comes on screen -- covers both
    // landing here mid-game (home button, a back-link) and a game having
    // just ended while it was showing. See lichessResumeReady's own
    // comment above for why this can't just run unconditionally.
    if((name==='menu' || name==='setup-online' || name==='hub') && lichessResumeReady) checkNowPlaying();      // (Play Online and Play: where Back and a reload land)
    // Challenges: the list is looked at again on home, Play and Challenges; the banner follows the screen
    if(chReady) chOnView(name);
  }
  showView('menu');
  document.querySelectorAll('[data-nav]').forEach(btn=>{
    btn.addEventListener('click', ()=>{ if(!dlBackTo(btn.dataset.nav)) showView(btn.dataset.nav); });
  });
  // Live-update the address bar as settings change by hand on a setup
  // screen, and stamp &start=1 on when a run actually begins -- so
  // "grab the link" works whether or not it started from a link at all.
  // Delegated on document because the field rows above are wired by many
  // different functions across the file; this way nothing needs a second,
  // separate listener bolted onto every single one of them. Looked up by
  // scanning DEEP_LINKS for whichever route owns the clicked element,
  // rather than by `currentView` -- a Start click's own listener has
  // already moved currentView to the play-* view by the time this
  // delegated handler runs (it fires on the bubble phase, after), so
  // reading currentView here would miss the click entirely.
  document.addEventListener('click', (e)=>{
    for(const [slug, route] of Object.entries(DEEP_LINKS)){
      const inField = (route.fields||[]).some(f=>{
        const row = document.getElementById(f.row);
        return row && row.contains(e.target);
      });
      const isStart = route.startBtn && e.target.id===route.startBtn;
      if(inField || isStart){ dlSyncHash(slug, isStart); return; }
    }
  });
  document.addEventListener('input', (e)=>{
    for(const [slug, route] of Object.entries(DEEP_LINKS)){
      const hit = (route.fields||[]).some(f=> e.target.id===f.input || e.target.id===f.timeInput || e.target.id===f.incInput);
      if(hit){ dlSyncHash(slug); return; }
    }
  });

  document.getElementById('card-loose').addEventListener('click', ()=> showView('setup'));

