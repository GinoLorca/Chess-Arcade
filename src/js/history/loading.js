  /* ---- Loading ---- */
  function ghReset(){
    GH_STATE.gen++;
    clearTimeout(GH_STATE.fillTimer);
    Object.assign(GH_STATE, { games:[], ids:new Set(), loadedFor:null, cursor:null, exhausted:false, loading:false,
      error:'', offline:false, capped:false, shown:GH_WINDOW, extras:new Map(), facets:null, newAt:0 });
    GH_THUMBS.clear();
  }
  // Lichess's line under the title; ghShowSub() shows it, or the chess.com / both-sites line for the tab
  function ghSetSub(t){ GH_STATE.sub = t; ghShowSub(); }
  // A load the user asked for waits for a running sync to finish its turn
  // (one request at a time); give up waiting after 20 s.
  async function ghWaitIdle(){
    const t0 = Date.now();
    while((spSyncRunning || gnSyncRunning || hrsReq()) && Date.now() - t0 < 20000) await new Promise(r=> setTimeout(r, 250));
  }
  async function ghLoadPage(max, background){
    if(GH_STATE.loading || GH_STATE.exhausted || GH_STATE.capped || ghVerifying) return false;
    if(!getLichessToken()){
      GH_STATE.offline = true;
      ghSetSub('Connect your Lichess account in Settings to see your games.');
      ghRender();
      return false;
    }
    if(Date.now() < spBackoffUntil){ if(!background){ GH_STATE.error = '429'; ghRender(); } return false; }
    const gen = GH_STATE.gen;
    GH_STATE.loading = true;
    ghRender();
    let ok = false;
    try{
      if(!background) await ghWaitIdle();
      else if(spSyncRunning || gnSyncRunning){ ghScheduleFill(1500); return false; }
      if(gen!==GH_STATE.gen) return false;
      let text, username;
      ghFetching = true;      // nothing else talks to Lichess until this page is read
      try{
        username = await ghEnsureUsername();
        if(!username){ if(gen===GH_STATE.gen){ GH_STATE.error = 'account'; GH_STATE.offline = !GH_STATE.games.length; ghSetSub('Could not verify your Lichess account \u2014 check your token in Settings.'); } return false; }
        const uid = username.toLowerCase();
        if(gen===GH_STATE.gen && GH_STATE.loadedFor && GH_STATE.loadedFor!==uid){
          // another account's games: start over for this one
          GH_STATE.games = []; GH_STATE.ids = new Set(); GH_STATE.cursor = null; GH_STATE.extras = new Map(); GH_THUMBS.clear();
        }
        const want = Math.max(1, Math.min(max, GH_CAP - GH_STATE.games.length));
        let path = '/api/games/user/'+encodeURIComponent(username)+'?max='+want+'&opening=true&moves=true&lastFen=true&pgnInJson=true&clocks=true&evals=true&sort=dateDesc';
        if(GH_STATE.cursor) path += '&until='+GH_STATE.cursor;
        const res = await spApi(path, { headers:{ Accept:'application/x-ndjson' } });
        if(!res.ok){ const err = new Error('status '+res.status); err.status = res.status; throw err; }
        text = await res.text();
        if(gen!==GH_STATE.gen) return false;
        GH_STATE.loadedFor = uid;
        const page = text.split('\n').map(l=> l.trim()).filter(Boolean)
          .map(l=>{ try{ return JSON.parse(l); }catch(e){ return null; } }).filter(g=> g && typeof g.id==='string' && g.players);
        if(!GH_STATE.games.length) GH_STATE.newAt = Date.now();
        if(page.length < want) GH_STATE.exhausted = true;
        page.forEach(g=>{ if(GH_STATE.ids.has(g.id)) return; ojTakeEvals(g); GH_STATE.ids.add(g.id); GH_STATE.games.push(g); });
        rpQueue();
        const oldest = page.reduce((m, g)=> Math.min(m, Number(g.createdAt) || Infinity), Infinity);
        if(isFinite(oldest)) GH_STATE.cursor = oldest - 1;
        if(GH_STATE.games.length >= GH_CAP) GH_STATE.capped = true;
        GH_STATE.error = ''; GH_STATE.offline = false;
        ghSetSub('Games for '+username+', newest first.');
        ok = true;
      } finally { ghFetching = false; }
      return true;
    }catch(e){
      if(gen!==GH_STATE.gen) return false;
      if(e && e.status===429){ spBackoffUntil = Math.max(spBackoffUntil, Date.now() + 65000); GH_STATE.error = '429'; }
      else GH_STATE.error = 'load';
      if(!GH_STATE.games.length){
        GH_STATE.offline = true;
        ghSetSub(GH_STATE.error==='429' ? 'Lichess asked to slow down. Try again in a minute.' : 'Could not load games \u2014 try again in a moment.');
      }
      return false;
    }finally{
      if(gen===GH_STATE.gen){ GH_STATE.loading = false; ghRender(); }
      if(ok && gen===GH_STATE.gen) ghScheduleFill(400);
    }
  }
  // Game History on screen again and its newest games read over 10 minutes ago: the games since, one page (the list is
  // otherwise loaded once a visit, so a game played elsewhere meanwhile would wait for a reload). any: on any screen (ghRecheck)
  var GH_NEW_MS = 600000;
  async function ghNewer(any){
    const u = GH_STATE.username, gen = GH_STATE.gen;
    if((!any && currentView!=='history') || document.hidden || !GH_STATE.games.length || GH_STATE.loading || ghVerifying || !getLichessToken() || !u || u.toLowerCase()!==GH_STATE.loadedFor
      || Date.now() - (GH_STATE.newAt || 0) < GH_NEW_MS || Date.now() < spBackoffUntil) return;
    GH_STATE.newAt = Date.now();                          // a try that fails waits for its 10 minutes too
    await ghWaitIdle();
    if(gen!==GH_STATE.gen || GH_STATE.loading) return;
    if(spSyncRunning || gnSyncRunning || ghFetching || hrsReq()){ GH_STATE.newAt = Date.now() - GH_NEW_MS + 15000; return; }
    ghFetching = true;
    let add = [];
    try{
      const top = GH_STATE.games.reduce((m, g)=> Math.max(m, Number(g.createdAt) || 0), 0);
      const res = await spApi('/api/games/user/'+encodeURIComponent(u)+'?since='+Math.max(1, top - 6*3600e3)+'&max=100&opening=true&moves=true&lastFen=true&pgnInJson=true&clocks=true&evals=true&sort=dateDesc', { headers:{ Accept:'application/x-ndjson' } });
      if(res.ok) add = (await res.text()).split('\n').map(l=>{ try{ return JSON.parse(l); }catch(e){ return null; } }).filter(g=> g && typeof g.id==='string' && g.players);
    }catch(e){ if(e && e.status===429) spBackoffUntil = Math.max(spBackoffUntil, Date.now() + 65000); }
    finally{ ghFetching = false; }
    if(gen!==GH_STATE.gen) return;
    add = add.filter(g=>{ if(GH_STATE.ids.has(g.id)) return false; GH_STATE.ids.add(g.id); return true; });
    if(!add.length) return;
    add.forEach(g=>{ ojTakeEvals(g); GH_STATE.games.push(g); });
    GH_STATE.games.sort((a, b)=> (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
    rpQueue();
    if(currentView==='history') ghRender();
  }
  // The rest of the newest 200, only while the list is on screen and the
  // tab is visible; it stops on an error and picks up when shown again.
  function ghScheduleFill(ms){
    clearTimeout(GH_STATE.fillTimer);
    GH_STATE.fillTimer = setTimeout(ghFillStep, ms==null ? 400 : ms);
  }
  function ghFillStep(){
    if(currentView!=='history' || document.hidden || !ghFilling() || GH_STATE.loading) return;
    if(spSyncRunning || gnSyncRunning || ghFetching || hrsReq()){ ghScheduleFill(1500); return; }
    ghLoadPage(Math.min(GH_PAGE, GH_FILL_TO - GH_STATE.games.length), true);
  }
  function ghLoadMoreClick(){
    if(Date.now() < spBackoffUntil) return;
    GH_STATE.error = '';
    ghLoadPage(GH_STATE.games.length ? GH_PAGE : GH_FIRST, false);
  }
  // After a token change: whose games are listed? One /api/account read (or
  // none, when a sync already resolved it), one request at a time.
  let ghVerifying = false;
  async function ghVerifyAccount(){
    if(ghVerifying) return;
    ghVerifying = true;
    let u = null;
    try{
      if(!GH_STATE.username) await ghWaitIdle();
      if(!GH_STATE.username && !ghFetching){ ghFetching = true; try{ await ghEnsureUsername(); } finally{ ghFetching = false; } }
      u = GH_STATE.username;
    } finally { ghVerifying = false; }
    if(!u){ if(currentView==='history') ghRender(); return; }   // unknown for now: checked again next time (All's chess.com offer stops waiting for it)
    if(GH_STATE.loadedFor && u.toLowerCase()!==GH_STATE.loadedFor) ghReset();
    if(currentView==='history') ghShown();
  }
  function ghShown(){
    rlShown();
    hrsShown();                      // reviews from the other devices: read again when the last read is 10 minutes old
    dzShown();                       // Larry-Duet's deliveries, the same way
    if(ghCcUp()) ccShown();          // chess.com: the saved copy, then what's due (chesscom SPEC A.6)
    ghReStart();                     // from now on, new games are looked for on any screen while the page is on screen (ghRecheck)
    // the account check starts before the first draw, so All's chess.com offer waits for it
    const verify = !!GH_STATE.games.length && !!GH_STATE.loadedFor && !!getLichessToken() && String(GH_STATE.username||'').toLowerCase()!==GH_STATE.loadedFor;
    if(verify) ghVerifyAccount();
    ghRender();
    if(verify){ gnViewShown(); return; }
    if(!GH_STATE.games.length && !GH_STATE.loading && !GH_STATE.exhausted && Date.now() >= spBackoffUntil){
      GH_STATE.error = '';
      ghLoadPage(GH_FIRST, false);
    } else { ghScheduleFill(400); ghNewer(); }
    gnViewShown();
  }
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && currentView==='history'){ ghScheduleFill(400); ghNewer(); } });
  /* ---- Left open on a screen (2026-12-07) ----
     The user plays on chess.com with Chess Arcade open in a window of its own on another screen, so the automatic reviews (hra*)
     take each game as it comes. They review what Game History has loaded, and its games were only asked for when Game History
     came on screen: a page left open never learned of a game finished after that. Now, once Game History has been opened in this
     page, a page on screen looks again by itself (every GH_RE_MS), on any screen but a live game, Play Online, Puzzle Rush and
     Check Storm: chess.com by its own rules (A.6: the current month at most every CC_MONTH_TTL, 10 minutes, the archives list
     every 6 hours; ccKick's run, Web Lock, backoffs and the error that waits for Try again, so two tabs or windows ask once) and
     Lichess's games since (ghNewer: at most every GH_NEW_MS, 10 minutes, never while Lichess asked to slow down). A hidden page
     never asks; back on screen it asks at once when due. New games reach Game History's rows and the reviews as on opening it.
     Not in Repertoire Lab's frame: its Game History stays as it was (nothing there reviews by itself). */
  var GH_RE_OK = true, GH_RE_MS = 30000, ghReT = 0;
  function ghReStart(){ if(!ghReT && GH_RE_OK) ghReT = setTimeout(ghReTick, GH_RE_MS); }
  function ghReTick(){ clearTimeout(ghReT); ghReT = setTimeout(ghReTick, GH_RE_MS); ghRecheck(); }
  function ghRecheck(){
    if(!GH_RE_OK || !ghReT || document.hidden || document.documentElement.classList.contains('rl-embed')) return;
    if(/^play-(online|rush|checkstorm)$/.test(currentView)) return;                 // Play Online; a drill against the clock
    if(hraPlaying()){                                                                // a game of yours is on: Lichess's word on it kept fresh,
      if(!olBusy() && nowPlayingGame && hraLiveDue(HRA_LIVE_MS)) hraLive();          // as the reviews do (one that ended elsewhere frees this)
      return;
    }
    if(ghCcUp() && CC.shown && CC.user && !CC.blocked && !CC.checking && CC.runGen!==CC_GEN && CC.phase!=='error' && ccDueAny(false)) ccKick();
    ghNewer(true);
  }
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) ghRecheck(); });
  // A noted game that isn't loaded opens from Lichess when it can (moves,
  // clocks, PGN), else from the summary kept with the note.
  // opts go through to hvOpen (opts.at: open at that move, for a note's diagram)
  async function ghOpenGame(g, opts){
    const u = ghMe();
    // a chess.com game: the loaded one (moves, clocks, PGN), else its note's summary; never Lichess
    if(g && ccIsId(String(g.id || ''))) return hvOpen((g._summary && ghCcUp() && ccGameById(g.id)) || g, u, opts);
    if(!g._summary) return hvOpen(g, u, opts);
    const have = GH_STATE.extras.get(g.id);
    if(have) return hvOpen(have, u, opts);
    if(getLichessToken() && Date.now() >= spBackoffUntil){
      await ghWaitIdle();
      ghFetching = true;
      try{
        const res = await spApi('/api/games/export/_ids?moves=true&pgnInJson=true&clocks=true&opening=true&lastFen=true&evals=true',
          { method:'POST', headers:{ Accept:'application/x-ndjson', 'Content-Type':'text/plain' }, body:g.id });
        if(res.ok){
          const full = (await res.text()).split('\n').map(l=>{ try{ return JSON.parse(l); }catch(e){ return null; } }).find(x=> x && x.id===g.id && x.players);
          if(full){
            ojTakeEvals(full);
            if(Array.isArray(full._ev)) OJ_VER++;
            full._me = g._me;
            GH_STATE.extras.set(g.id, full);
            ghFetching = false;
            return hvOpen(full, ghMe() || u, opts);
          }
        }
      }catch(e){ if(e && e.status===429) spBackoffUntil = Math.max(spBackoffUntil, Date.now() + 65000); }
      finally{ ghFetching = false; }
    }
    hvOpen(g, u, opts);
  }

  /* ---- Combobox (opening, opponent): an input with a listbox popover ---- */
  function ghCombo(wrap, getOptions, onPick, onText){
    const input = wrap.querySelector('input'), list = wrap.querySelector('[role="listbox"]'), clear = wrap.querySelector('.gh-combo-clear');
    let opts = [], act = -1, open = false;
    const base = list.id+'-o';
    let drawn = null;
    function render(){
      opts = getOptions(wrap.dataset.picked ? '' : input.value);
      if(act >= opts.length) act = opts.length - 1;
      // the same options, the same one highlighted: nothing to build again (a redraw of the games under an open list)
      const sig = act+'\n'+opts.map(o=> o.value+'\t'+o.label+'\t'+(o.sub || '')+'\t'+(o.count==null ? '' : o.count)).join('\n');
      if(sig===drawn && list.firstChild) return;
      drawn = sig;
      list.textContent = '';
      opts.forEach((o, i)=>{
        const d = ghEl('div', 'gh-opt');
        d.id = base+i;
        d.setAttribute('role', 'option');
        d.setAttribute('aria-selected', i===act ? 'true' : 'false');
        d.appendChild(ghEl('span', 'gh-opt-l', o.label));
        if(o.sub) d.appendChild(ghEl('span', 'gh-opt-sub', o.sub));
        if(o.count!=null) d.appendChild(ghEl('span', 'gh-opt-n', String(o.count)));
        d.addEventListener('mousedown', e=> e.preventDefault());    // keeps the focus in the input
        d.addEventListener('click', ()=> pick(i));
        list.appendChild(d);
      });
      if(!opts.length) list.appendChild(ghEl('div', 'gh-opt-empty', 'No matches in the loaded games'));
      if(act >= 0) input.setAttribute('aria-activedescendant', base+act); else input.removeAttribute('aria-activedescendant');
    }
    function show(){ open = true; act = -1; list.hidden = false; input.setAttribute('aria-expanded', 'true'); render(); }
    function hide(){ open = false; list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    function move(d){
      if(!open) show();
      if(!opts.length) return;
      act = act < 0 ? (d > 0 ? 0 : opts.length - 1) : (act + d + opts.length) % opts.length;
      render();
      const el = document.getElementById(base+act);
      if(el) el.scrollIntoView({ block:'nearest' });
    }
    function pick(i){
      const o = opts[i];
      if(!o) return;
      hide();
      input.value = o.label;
      wrap.dataset.picked = '1';
      onPick(o.value, o.label);
    }
    input.addEventListener('focus', ()=>{ if(wrap.dataset.picked) input.select(); show(); });
    input.addEventListener('input', ()=>{
      const v = ghCleanText(input.value);
      if(v!==input.value) input.value = v;
      wrap.dataset.picked = '';
      clear.hidden = !input.value;
      onText(v);
      if(!open) show(); else { act = -1; render(); }
    });
    input.addEventListener('keydown', e=>{
      if(e.key==='ArrowDown'){ e.preventDefault(); move(1); }
      else if(e.key==='ArrowUp'){ e.preventDefault(); move(-1); }
      else if(e.key==='Enter'){
        e.preventDefault();
        if(open && act >= 0) pick(act);
        else if(open && opts.length===1 && input.value.trim()) pick(0);
        else hide();
      }
      else if(e.key==='Escape'){ if(open){ e.preventDefault(); e.stopPropagation(); hide(); } else input.blur(); }
    });
    input.addEventListener('blur', ()=> setTimeout(()=>{ if(document.activeElement!==input) hide(); }, 120));
    clear.addEventListener('click', ()=>{ input.value = ''; wrap.dataset.picked = ''; clear.hidden = true; onPick(null, ''); input.focus(); });
    return { refresh(){ if(open) render(); }, hide };
  }
  const ghOpeningCombo = ghCombo(document.getElementById('gh-opening-wrap'), ghOpeningOptions,
    v=> ghSetFilters({ opening:v || '', oq:'' }), t=> ghSetFilterText('oq', t));
  const ghOppCombo = ghCombo(document.getElementById('gh-opp-wrap'), ghOppOptions,
    v=> ghSetFilters({ opp:v || '' }), t=> ghSetFilterText('opp', t));
  [['history-speed-filter','speed'], ['history-result-filter','result'], ['gh-tc','tc'], ['gh-gap','gap'],
   ['gh-end','end'], ['gh-eg','eg'], ['gh-oj','oj'], ['gh-len','len'], ['gh-date','date'], ['gh-variant','variant']].forEach(([id, k])=>{
    document.getElementById(id).addEventListener('change', e=> ghSetFilters({ [k]:e.target.value }));
  });
  [['gh-color','color'], ['gh-rated','rated']].forEach(([id, k])=>{
    document.getElementById(id).addEventListener('click', e=>{ const b = e.target.closest('.toggle'); if(b) ghSetFilters({ [k]:b.dataset.val }); });
  });
  document.getElementById('gh-notes').addEventListener('click', ()=> ghSetFilters({ notes:!GH_FILTERS.notes }));
  document.getElementById('gh-gold').addEventListener('click', ()=> ghSetFilters({ gold:!GH_FILTERS.gold }));
  document.getElementById('gh-fav').addEventListener('click', ()=> ghSetFilters({ fav:!GH_FILTERS.fav }));
  document.getElementById('gh-clear').addEventListener('click', ghClearFilters);
  document.getElementById('gh-filter-toggle').addEventListener('click', ()=>{ GH_UI.open = !GH_UI.open; ghSyncFilterUI(); });
  document.getElementById('gh-more-toggle').addEventListener('click', ()=>{ GH_UI.more = !GH_UI.more; ghSaveFilters(); ghSyncFilterUI(); });
  document.getElementById('gh-show-more').addEventListener('click', ()=>{ GH_STATE.shown += GH_WINDOW; ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; } });
  document.getElementById('history-load-more').addEventListener('click', ghLoadMoreClick);

