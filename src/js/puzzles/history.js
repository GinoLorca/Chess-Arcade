  /* ================= PUZZLE HISTORY =================
     Every puzzle the Puzzles drill puts on screen is logged on this device
     the moment its board is drawn (phSeen, from pzStartRound) -- including
     ones left before any move, which Lichess never records -- and its first
     live result once there is one (phResult, from spRoundEnded). The Puzzle
     History view lists them, merged at render time with the user's Lichess
     puzzle activity (other devices, lichess.org), which is kept in memory
     only. Practicing one from here is a one-puzzle practice run through the
     Saved machinery (SP_PLAY.home = 'puzzle-history'), so it never reports
     a result and can't move the rating; #puzzle/<id> opens any puzzle that
     way, with or without a token. Rush, practice runs and linked puzzles
     aren't logged. A "Puzzle left unfinished" banner on the menu and the
     Puzzles setup offers the newest live puzzle that never got a result.
     Everything here is a var: showView('menu') runs at boot, before this
     block, and reaches phRenderLeft, which must find PH unset and bail.
     Nothing here throws into the Puzzles code (every hook is wrapped), and
     a storage problem never reaches #pz-status (it shows in the view's
     subtitle only). */
  var PH_KEY = 'wavyChessPrepPuzzleHistory';
  var PH_OUTS = ['solved','missed','viewed','skipped'];
  var PH_MAX = 200, PH_FULL = 30, PH_LEFT_MS = 864e5;
  var PH_TRIES = 20, PH_TRY_RE = /^\d{1,2}:[a-h][1-8][a-h][1-8][qrbn]?$/;   // w: a live try's wrong moves, 'at:uci' (Analyze)
  var PH_FEN_RE = /^[1-8pnbrqkPNBRQK\/]+ [wb] /, PH_THEME_RE = /^[A-Za-z0-9]{1,30}$/;
  var PH_HIDE_THEMES = ['short','long','veryLong','oneMove','master','masterVsMaster','superGM'];
  var PH_ACT = phBlankAct('');      // Lichess activity, this visit only
  var phFetched = new Map();        // id -> spCleanPuzzle entry fetched by id this visit (cap 20)
  var phThumbCache = new Map(), phThumbOwner = null;   // apart from spThumbCache: a node lives in one place only
  var phFilter = { show:'all' }, phLimit = 40, phDirty = false, phSaveTimer = 0, phStoreFull = false;   // where it goes back to: pdbReturn
  var phKeepLimit = 0;              // coming back from Analyze: the list as long as it was
  var phFocusKey = null;            // a focused control that came back disabled ("Loading..."), refocused once enabled
  var PH = null;                    // { v:1, dis:{id,at}|null, rows:[...] }, set at the end of this block

  function phBlankAct(token){ return { token:token||'', rows:new Map(), newest:0, oldest:Infinity, done:false, busy:false, state:'off', detail:'', at:0, until:0 }; }
  function phFind(id){ return PH ? (PH.rows.find(x=> x.id===id) || null) : null; }
  function phLite(x){ const y = Object.assign({}, x); delete y.e; return y; }

  /* ---- The store: { v:1, dis, rows } newest first, unique by id ---- */
  function phCleanRow(x){
    if(!x || typeof x!=='object') return null;
    const id = String(x.id||''), t = Number(x.t);
    if(!/^\w{5}$/.test(id) || !isFinite(t) || t <= 0) return null;
    const fen = typeof x.fen==='string' && PH_FEN_RE.test(x.fen) ? x.fen.slice(0, 100) : '';
    const r = Number(x.r);
    const row = {
      id, t, out: PH_OUTS.includes(x.out) ? x.out : null, r: isFinite(r) ? (r||0) : 0, fen,
      s: fen ? (fen.split(' ')[1]==='b' ? 'b' : 'w') : (x.s==='b' ? 'b' : 'w'),
      th: (Array.isArray(x.th) ? x.th : []).filter(k=> typeof k==='string' && PH_THEME_RE.test(k)).slice(0, 8),
      a: typeof x.a==='string' && PH_THEME_RE.test(x.a) ? x.a : ''
    };
    ['pt','pc','pl'].forEach(k=>{ const n = Number(x[k]); if(isFinite(n) && n > 0) row[k] = n; });
    if(x.e){ const e = spCleanPuzzle(x.e); if(e && e.id===id && e.tokens.length) row.e = e; }
    // the live try's wrong moves (this device only: never synced anywhere)
    if(Array.isArray(x.w)){ const w = x.w.filter(s=> typeof s==='string' && PH_TRY_RE.test(s)).slice(0, PH_TRIES); if(w.length) row.w = w; }
    return row;
  }
  function phLoad(raw){
    const out = { v:1, dis:null, rows:[] };
    let d = null;
    try{ d = JSON.parse(raw!=null ? raw : (localStorage.getItem(PH_KEY) || 'null')); }catch(e){ d = null; }
    if(!d || typeof d!=='object') return out;
    try{
      const dis = d.dis;
      if(dis && typeof dis==='object' && /^\w{5}$/.test(String(dis.id||'')) && typeof dis.at==='number' && isFinite(dis.at)) out.dis = { id:String(dis.id), at:dis.at };
    }catch(e){ out.dis = null; }
    // Row by row: a hostile row (a field that can't become a string or a
    // number) drops only itself, never the rest of the log.
    const seen = new Set();
    (Array.isArray(d.rows) ? d.rows : []).forEach(x=>{
      let r = null;
      try{ r = phCleanRow(x); }catch(e){ r = null; }
      if(r && !seen.has(r.id)){ seen.add(r.id); out.rows.push(r); }
    });
    out.rows.sort((p,q)=> q.t - p.t);
    out.rows = out.rows.slice(0, PH_MAX);
    return out;
  }
  // Union by id: a = this tab's memory, b = what's on disk (or another tab's).
  function phMergeRows(a, b){
    const by = new Map();
    [...a, ...b].forEach(x=>{
      const m = by.get(x.id);
      if(!m){ by.set(x.id, Object.assign({}, x)); return; }
      const keep = x.t > m.t ? Object.assign({}, x) : m, other = keep===m ? x : m;
      keep.out = keep.out || other.out || null;          // a result is never lost
      if(!keep.e && other.e) keep.e = other.e;
      if(!keep.w && other.w) keep.w = other.w;
      ['pt','pc','pl'].forEach(k=>{ const n = Math.max(keep[k]||0, other[k]||0); if(n) keep[k] = n; });
      by.set(x.id, keep);
    });
    return [...by.values()].sort((p,q)=> q.t - p.t).slice(0, PH_MAX);
  }
  function phNewerDis(a, b){ return !a ? b : !b ? a : (b.at > a.at ? b : a); }
  // Read, merge, write. Full moves (e) ride on the newest 30 rows only; when
  // storage is full they're shed (30, then 5, then none), and past that the
  // log lives in memory for this visit and the view's subtitle says so.
  function phPersist(){
    if(!PH) return;
    const disk = phLoad();
    PH.rows = phMergeRows(PH.rows, disk.rows);
    PH.dis = phNewerDis(PH.dis, disk.dis);
    PH.rows.forEach((x,i)=>{ if(i >= PH_FULL) delete x.e; });
    for(const full of [PH_FULL, 5, 0]){
      try{
        localStorage.setItem(PH_KEY, JSON.stringify({ v:1, dis:PH.dis, rows:PH.rows.map((x,i)=> i<full ? x : phLite(x)) }));
        phStoreFull = false; phDirty = false; return;
      }catch(e){}
    }
    phStoreFull = true;
  }
  function phSaveSoon(){ phDirty = true; clearTimeout(phSaveTimer); phSaveTimer = setTimeout(phFlush, 1000); }
  function phFlush(){ clearTimeout(phSaveTimer); try{ if(PH && phDirty) phPersist(); }catch(e){} }

  /* ---- Capture: shown (C1), result (C2) ---- */
  function phSeen(r, state){
    if(!PH || !r || r.replay) return;
    try{
      const id = String(r.id); if(!/^\w{5}$/.test(id)) return;
      const e = spEntryFromRound(r, pzStateToFEN(state, r.tokens.length));   // the position pzStartRound already replayed
      if(!e) return;
      const old = PH.rows.find(x=> x.id===id);
      const row = Object.assign({}, old || { out:null }, { id, t:Date.now(), r:e.rating, fen:e.fen, s:e.solver,
        th:e.themes.slice(0, 8), a:String(settingsPz.theme||''), e });
      PH.rows = [row].concat(PH.rows.filter(x=> x.id!==id)).slice(0, PH_MAX);
      phSaveSoon();
    }catch(err){}
  }
  function phResult(clean){
    if(!PH || !roundPz) return;
    try{
      // every practice round, logged here or not: the Puzzle Dashboard's practice record (a Lichess-only replay id has no row)
      if(roundPz.replay && !roundPz.ppCounted){ roundPz.ppCounted = true; pdbPracticeRecord(String(roundPz.id), clean); }
      const row = PH.rows.find(x=> x.id===String(roundPz.id)); if(!row) return;
      if(roundPz.replay){                                   // practice: counters only, once per round
        if(roundPz.phCounted) return; roundPz.phCounted = true;
        row.pt = (row.pt||0) + 1; if(clean) row.pc = (row.pc||0) + 1; row.pl = Date.now();
      } else {
        if(row.out) return;                                 // the first live result, as reported to Lichess
        row.out = clean ? 'solved' : roundPz.phRevealed ? 'viewed' : roundPz.failed ? 'missed' : 'skipped';
      }
      phSaveSoon();
    }catch(err){}
  }
  // A live wrong move (pzTryMove): the row keeps the try's wrong moves, for Analyze.
  function phTries(r){
    if(!PH || !r || r.replay) return;
    try{
      const row = PH.rows.find(x=> x.id===String(r.id)); if(!row) return;
      row.w = r.tries.slice(0, PH_TRIES).map(t=> t.at+':'+t.uci).filter(s=> PH_TRY_RE.test(s));
      phSaveSoon();
    }catch(err){}
  }

  /* ---- Practice: a one-puzzle run that never reports ---- */
  function phReplay(id, label){
    if(!PH || !/^\w{5}$/.test(id)) return;
    try{
      spCloseSave();                                        // no-op when it's closed
      if(document.getElementById('settings-overlay').classList.contains('active')) document.getElementById('settings-close').click();
      // A bad-link notice is done with once a puzzle starts: the play view's
      // "Puzzle history" links go back to the view without phOpen.
      const n = document.getElementById('ph-notice'); n.textContent = ''; n.hidden = true;
    }catch(e){}
    spPlayQueue([id], 0, label || 'Puzzle history', { home:'puzzle-history', firstTry: phFirstTry(phFind(id)) });
    dlWrite('#puzzle/'+id, { replace:true });   // the address bar is the share link; a reload replays it (the board's own step, showView)
  }
  function phFirstTry(row){ return row && row.out ? (row.out==='solved' ? 'solved' : 'missed') : null; }
  function phEntry(id){ const r = phFind(id); return (r && r.e) || phFetched.get(id) || null; }
  var PH_FETCH_MSG = {
    missing:['Lichess has no puzzle #ID.', 'Puzzle ids are five letters and digits, and capitals matter.'],
    slow:['Lichess asked to slow down.', 'Wait a minute, then retry.'],
    net:['Couldn\u2019t reach Lichess.', 'This puzzle\u2019s moves come from Lichess the first time it opens here. Check the connection and retry.'],
    bad:['This puzzle wouldn\u2019t load.', 'Open it on Lichess instead.']
  };
  // From spStartCurrent while SP_PLAY.home is 'puzzle-history', or for any
  // run by id (SP_PLAY.byId: the Puzzle Dashboard's misses to replay), so
  // Retry, Next and Skip in the play view work unchanged. Puzzle History's
  // run is one puzzle; a run by id plays its queue in turn.
  function phStartCurrent(){
    const run = SP_PLAY, id = run.queue[run.index];
    const myFetch = pzResetForRound();
    spPlayUi();
    const sp = SP.puzzles[id];
    const p = (sp && sp.tokens.length) ? sp : phEntry(id);     // saved copy, then the logged moves, then fetched this visit
    if(!p){
      pzStatusEl.textContent = 'Fetching puzzle #'+id+' from Lichess\u2026';
      phFetchEntry(id).then(res=>{
        if(myFetch!==pzFetchToken || SP_PLAY!==run || run.queue[run.index]!==id) return;
        if(res.entry) return phStartCurrent();
        const m = PH_FETCH_MSG[res.why] || PH_FETCH_MSG.net;
        pzShowError(m[0].replace('#ID', '#'+id), run.byId && res.why==='missing' ? 'Skip to the next one.' : m[1]);
      });
      return;
    }
    try{ pzStartRound(spRoundEntry(p), myFetch, { pos:run.index+1, total:run.queue.length, label:run.label, kind:run.kind||'history', firstTry:run.firstTry||null }); }
    catch(e){ pzShowError('This puzzle wouldn\u2019t load.', run.byId ? 'Skip to the next one, or open it on Lichess.' : 'Go back to Puzzle history and try another, or open it on Lichess.'); }
  }
  // The public by-id call (no token), as spHydrateOne makes it.
  async function phFetchEntry(id){
    if(phFetched.has(id)) return { entry:phFetched.get(id) };
    try{
      const res = await spApi('/api/puzzle/'+id, { auth:false });
      if(res.status===404) return { why:'missing' };
      if(!res.ok) return { why:'net' };
      const it = await res.json();
      if(!it || !it.puzzle || !it.game) return { why:'bad' };
      const ip = Number(it.puzzle.initialPly);
      const tokens = String(it.game.pgn || '').trim().split(/\s+/).filter(Boolean).slice(0, ip+1);
      const e = spEntryFromRound({ id:it.puzzle.id, rating:it.puzzle.rating, plays:it.puzzle.plays, themes:it.puzzle.themes,
        tokens, solution:it.puzzle.solution, gameId:it.game.id, gamePerf:it.game.perf && it.game.perf.name,
        gameClock:it.game.clock, players:it.game.players, solverColor:'w', replay:{} });   // spCleanPuzzle takes the solver from the fen
      if(!e || e.id!==id || !e.tokens.length || !e.solution.length || !e.fen) return { why:'bad' };
      if(phFetched.size >= 20) phFetched.delete(phFetched.keys().next().value);
      phFetched.set(id, e);
      return { entry:e };
    }catch(err){ return { why: err && err.status===429 ? 'slow' : 'net' }; }
  }

  /* ---- Save a row (a logged one, or one only Lichess activity has) ---- */
  var phSaveGen = 0;                // every Save or Analyze tap and every change of screen; one still fetching checks it
  async function phSave(row, btn){
    if(!PH || !row || btn.dataset.busy) return;
    const gen = ++phSaveGen;
    if(spIsSaved(row.id)) return spOpenSave(row.id);         // already saved: the dialog edits collections and note
    let e = phEntry(row.id);
    if(!e){                                                  // no moves here yet: try Lichess, 3 s at most
      btn.dataset.busy = '1'; btn.setAttribute('aria-busy', 'true');   // NOT disabled: focus stays, for the dialog's returnFocus
      const label = btn.textContent; btn.textContent = 'Loading\u2026';
      const res = await Promise.race([phFetchEntry(row.id), new Promise(r=> setTimeout(()=> r({}), 3000))]);
      delete btn.dataset.busy; btn.removeAttribute('aria-busy'); btn.textContent = label;
      e = res.entry || null;
      // The user moved on while it fetched (another Save, a practice run,
      // another screen, Settings, the banner dismissed): opening now would
      // land on top of that, or swap a dialog they're filling in.
      if(gen !== phSaveGen || spModal || saveOverlay.classList.contains('active')
        || document.getElementById('settings-overlay').classList.contains('active')) return;
      if(document.contains(btn) ? btn.offsetParent===null : !document.querySelector('#ph-list [data-ph-key="'+row.id+'|save"]')) return;
    }
    // Without moves it saves as a stub, which fills in from Lichess on the
    // next sync (spHydrate) or its first practice (spHydrateOne).
    const base = e ? Object.assign({}, e) : { id:row.id, rating:row.r, themes:row.th, fen:row.fen, solver:row.s, tokens:[], solution:[] };
    Object.assign(base, { savedAt:Date.now(), firstTry:phFirstTry(row), practice:{}, collections:[], links:{}, note:'' });
    const clean = spCleanPuzzle(base);
    if(clean) spOpenSave(row.id, clean);
  }
  // From spAfterChange: relabel every history Save button in place (no
  // re-render, so the Save dialog returns focus to the same button).
  function phSyncSaved(){
    if(!PH) return;
    try{
      document.querySelectorAll('#ph-list .ph-save, .ph-left-save').forEach(b=>{
        const host = b.closest('[data-pid]'), pid = host && host.dataset.pid;
        if(!pid || b.dataset.busy) return;
        b.textContent = spIsSaved(pid) ? '\u2605 Saved' : '\u2606 Save';
      });
    }catch(e){}
  }

  /* ---- "Puzzle left unfinished" (menu + Puzzles setup) ---- */
  // Derived, never stored: the newest LIVE puzzle (practice never creates or
  // moves a row), with no result, not practiced, under a day old, and not
  // dismissed since it was last shown.
  function phLeftRow(){
    if(!PH) return null;
    const r = PH.rows[0];
    if(!r || r.out || r.pt || Date.now() - r.t > PH_LEFT_MS) return null;
    if(PH.dis && PH.dis.id===r.id && PH.dis.at >= r.t) return null;
    return r;
  }
  function phRenderLeft(){
    if(!PH) return;
    try{
      const r = phLeftRow();
      ['ph-left-menu','ph-left-setup'].forEach(bid=>{
        const b = document.getElementById(bid);
        if(!b) return;
        if(!r){ b.style.display = 'none'; delete b.dataset.pid; return; }
        b.dataset.pid = r.id;
        b.querySelector('.ph-left-detail').textContent = '#'+r.id+' \u00b7 rating '+r.r+' \u00b7 '+(r.s==='b' ? 'Black' : 'White')+' to move \u00b7 '+relTime(r.t);
        b.querySelector('.ph-left-save').textContent = spIsSaved(r.id) ? '\u2605 Saved' : '\u2606 Save';
        b.style.display = 'flex';
      });
    }catch(e){}
  }

  /* ---- The view ---- */
  function phOpen(from, notice){
    if(!PH) return;
    // the Puzzle Dashboard's one return target (all three tabs); phOpen() keeps it (the end of a practice run, a tab)
    if(from) pdbSetReturn(from);
    const n = document.getElementById('ph-notice'); n.textContent = notice || ''; n.hidden = !notice;
    showView('puzzle-history');                                 // phShown() and the back pill (pdbSyncHeads) run from showView
  }
  function phShown(){ if(!PH) return; phLimit = phKeepLimit || 40; phKeepLimit = 0; phRender(); phLoadActivity(false); }

  // A local result wins; otherwise Lichess's (latest) result; otherwise
  // practiced, or not finished.
  function phStateOf(x){ return x.out ? x.out : x.li!=null ? (x.li ? 'solved' : 'missed') : x.pt ? 'practiced' : 'open'; }
  var PH_PILL = { solved:['history-result-win','Solved'], missed:['history-result-loss','Missed'],
    viewed:['history-result-loss','Solution viewed'], skipped:['history-result-loss','Skipped'],
    practiced:['history-result-draw','Practiced'], open:['history-result-draw','Not finished'] };
  function phMatches(x, f){
    const s = phStateOf(x);
    return f==='open' ? s==='open' : f==='missed' ? (s==='missed' || s==='viewed' || s==='skipped') : f==='solved' ? s==='solved' : true;
  }
  // Under a day: "5 minutes ago". Older: the local date and time.
  function phWhen(ms){
    if(Date.now() - ms < 864e5) return relTime(ms);
    try{ return new Date(ms).toLocaleString([], { weekday:'short', day:'numeric', month:'short', hour:'numeric', minute:'2-digit' }); }
    catch(e){ return new Date(ms).toLocaleString(); }
  }
  function phCard(x){
    const card = spMake('div', 'saved-card');
    card.dataset.pid = x.id;
    if(PIECE_SVG !== phThumbOwner){ phThumbCache.clear(); phThumbOwner = PIECE_SVG; }
    const tkey = x.id+'|'+x.fen+'|'+x.s;
    let thumb = phThumbCache.get(tkey);
    if(!thumb){
      thumb = spMake('div', 'plaque-board saved-thumb');
      thumb.setAttribute('aria-hidden', 'true');
      if(x.fen){ try{ spBuildThumb(thumb, boardFromFENChecks(x.fen).board, x.s==='b'); }catch(e){} }
      phThumbCache.set(tkey, thumb);
    }
    card.appendChild(thumb);
    const main = spMake('div', 'saved-main');
    const l1 = spMake('div', 'saved-line1');
    l1.appendChild(spMake('span', 'saved-id', '#'+x.id));
    l1.appendChild(spMake('span', 'saved-rating', String(x.r||'')));
    l1.appendChild(spMake('span', 'saved-side', (x.s==='b' ? 'Black' : 'White')+' to move'));
    const pill = PH_PILL[phStateOf(x)];
    l1.appendChild(spMake('span', 'history-result-pill '+pill[0], pill[1]));
    main.appendChild(l1);
    if(x.th && x.th.length){
      const th = spMake('div', 'saved-themes');
      const shown = x.th.filter(t=> !PH_HIDE_THEMES.includes(t));
      (shown.length ? shown : x.th).slice(0, 3).forEach(t=> th.appendChild(spMake('span', 'chip basic', pzThemeLabel(t))));
      main.appendChild(th);
    }
    main.appendChild(spMake('div', 'saved-practice', x.here
      ? 'Shown '+phWhen(x.t)+(x.a ? ' \u00b7 Puzzles \u00b7 '+pzThemeLabel(x.a) : '')+(!x.out && x.li!=null ? ' \u00b7 finished on Lichess' : '')
      : 'Played '+phWhen(x.t)+' \u00b7 from your Lichess history'));
    if(x.pt) main.appendChild(spMake('div', 'saved-practice',
      'Practiced '+x.pt+'\u00d7 \u00b7 '+(x.pc||0)+' clean \u00b7 last '+relTime(x.pl||x.t)+(!x.out && x.li==null ? ' \u00b7 not counted on Lichess' : '')));
    const acts = spMake('div', 'saved-actions');
    const play = spMake('button', 'btn btn-primary', 'Practice');
    play.type = 'button'; play.dataset.phKey = x.id+'|play';
    play.addEventListener('click', ()=> phReplay(x.id, 'Puzzle history'));
    acts.appendChild(play);
    if(phStateOf(x)!=='open'){                               // finished ones only: Analyze shows the answer
      const an = spMake('button', 'btn btn-ghost ph-analyze', 'Analyze');
      an.type = 'button'; an.dataset.phKey = x.id+'|analyze';
      an.setAttribute('aria-label', 'Analyze puzzle '+x.id);
      an.addEventListener('click', ()=> pzaFromHistory(x, an));
      acts.appendChild(an);
    }
    const save = spMake('button', 'btn btn-ghost ph-save', spIsSaved(x.id) ? '\u2605 Saved' : '\u2606 Save');
    save.type = 'button'; save.dataset.phKey = x.id+'|save';
    save.addEventListener('click', ()=> phSave(x, save));
    acts.appendChild(save);
    const shareMode = phShareMode();
    const share = spMake('button', 'btn-link', shareMode ? 'Share' : 'Copy link');
    share.type = 'button'; share.dataset.phKey = x.id+'|share';
    share.setAttribute('aria-label', (shareMode ? 'Share puzzle ' : 'Copy link to puzzle ')+x.id);   // starts with the visible label
    share.addEventListener('click', ()=> phShare(x.id, share, main));
    acts.appendChild(share);
    const link = spMake('a', 'btn-link', 'On Lichess');
    link.href = 'https://lichess.org/training/'+x.id;      // ids reach here only after /^\w{5}$/
    link.target = '_blank'; link.rel = 'noopener'; link.dataset.phKey = x.id+'|lichess';
    acts.appendChild(link);
    main.appendChild(acts);
    card.appendChild(main);
    return card;
  }
  // Where the Lichess activity loaded so far ends, and the button for more.
  function phDivider(){
    const act = PH_ACT;
    const d = spMake('div', 'ph-divider');
    let when = '';
    try{ when = new Date(act.oldest).toLocaleString([], { dateStyle:'medium', timeStyle:'short' }); }catch(e){ when = new Date(act.oldest).toLocaleString(); }
    d.appendChild(spMake('span', '', 'Your Lichess history is loaded back to '+when+'.'));
    const wait = Date.now() < act.until;
    const b = spMake('button', 'btn btn-ghost', act.busy ? 'Loading\u2026' : wait ? 'Lichess asked to wait a minute' : 'Load more from Lichess');
    b.type = 'button'; b.dataset.phKey = 'li-more';
    b.disabled = act.busy || wait;
    b.addEventListener('click', ()=> phLoadActivity(true));
    d.appendChild(b);
    return d;
  }
  function phRender(){
    if(!PH) return;
    const view = views['puzzle-history'];
    if(!view) return;
    try{
      const list = document.getElementById('ph-list');
      const fa = document.activeElement;
      let fKey = fa && list.contains(fa) && fa.dataset ? (fa.dataset.phKey || null) : null;
      if(!fKey && phFocusKey && (!fa || fa===document.body)) fKey = phFocusKey;
      phFocusKey = null;
      const all = phMerged();
      const rows = all.filter(x=> phMatches(x, phFilter.show));
      const shown = rows.slice(0, phLimit);
      const act = PH_ACT;
      const actOn = !!(act && act.token && act.token===getLichessToken());
      // One divider where the loaded Lichess history ends: local rows older
      // than it stay visible below it.
      let divAt = -1;
      if(actOn && act.oldest!==Infinity && !act.done && act.state!=='scope' && phFilter.show!=='open'){
        divAt = shown.findIndex(x=> x.t < act.oldest);
        if(divAt===-1 && shown.length===rows.length) divAt = shown.length;
      }
      list.textContent = '';
      shown.forEach((x, i)=>{ if(i===divAt) list.appendChild(phDivider()); list.appendChild(phCard(x)); });
      if(divAt===shown.length) list.appendChild(phDivider());
      document.getElementById('ph-more').style.display = rows.length > phLimit ? '' : 'none';
      const empty = document.getElementById('ph-empty');
      empty.style.display = rows.length ? 'none' : '';
      empty.textContent = !all.length
        ? 'No puzzles yet. Every puzzle the Puzzles drill shows you lands here, even ones you leave before making a move.'
          + (getLichessToken() ? '' : ' Connect Lichess in Settings to add the ones you\u2019ve played on other devices and lichess.org.')
        : phFilter.show==='open' ? 'No unfinished puzzles on this device.' : 'Nothing here with this filter.';
      const n = PH.rows.length, m = all.length - n;
      document.getElementById('ph-subtitle').textContent = n+' on this device'
        + (m > 0 ? ' \u00b7 '+m+' more from Lichess' : '')
        + (phStoreFull ? ' \u00b7 This device\u2019s storage is full, so new history won\u2019t survive a reload.' : '');
      if(fKey){
        const t = list.querySelector('[data-ph-key="'+fKey+'"]');
        if(t && !t.disabled) t.focus({ preventScroll:true });
        else if(t) phFocusKey = fKey;
      }
      // A redraw while the Save dialog is open: its returnFocus pointed at a
      // button that's gone, so point it at the same row's new one.
      if(spModal && spModal.returnFocus && !document.contains(spModal.returnFocus)){
        const t = list.querySelector('[data-ph-key="'+spModal.pid+'|save"]');
        if(t) spModal.returnFocus = t;
      }
    }catch(e){}
  }
  var PH_SYNC_TEXT = {
    off:'History from this device. Connect Lichess in Settings to add puzzles you\u2019ve played on lichess.org and your other devices.',
    busy:'Checking your Lichess puzzle history\u2026',
    ok:'Includes your Lichess puzzle history. Puzzles you leave unfinished are kept on this device only.',
    net:'Couldn\u2019t reach Lichess. Showing this device\u2019s history.',
    slow:'Lichess asked to slow down. Try again in a minute.',
    status:'Lichess didn\u2019t answer properly. Showing this device\u2019s history.',
    scope:'Lichess didn\u2019t accept the token for puzzle history (it needs puzzle:read, in Settings).'
  };
  // Only the states the Saved status line already has dots for.
  function phRenderSync(){
    if(!PH) return;
    try{
      const box = document.getElementById('ph-sync'), t = document.getElementById('ph-sync-text');
      const tok = getLichessToken(), act = PH_ACT;
      const st = !tok || !act || act.token!==tok ? 'off' : act.state;
      box.dataset.state = st;
      t.textContent = st==='error' ? (PH_SYNC_TEXT[act.detail] || PH_SYNC_TEXT.net) : (PH_SYNC_TEXT[st] || PH_SYNC_TEXT.off);
      // the Puzzle History screen says it only when the token can't read it (the routine line is in Settings: Puzzles)
      const w = document.getElementById('ph-warn'), wt = document.getElementById('ph-warn-text');
      if(w && wt){ w.style.display = st==='scope' ? '' : 'none'; if(st==='scope' && wt.textContent!==t.textContent) wt.textContent = t.textContent; }
    }catch(e){}
  }

  /* ---- Links, Copy and Share ---- */
  function phLink(id){
    const base = (location.origin && location.origin!=='null') ? location.origin + location.pathname : location.href.split('#')[0].split('?')[0];
    return base + '#puzzle/' + id;          // only the public id: no query string, no token, no username
  }
  // iPhone / iPad: the share sheet. A Mac (fine pointer) copies, even though
  // desktop Safari has navigator.share too.
  function phShareMode(){ return !!navigator.share && !!window.matchMedia && matchMedia('(pointer:coarse)').matches; }
  async function phShare(id, btn, host){
    if(!/^\w{5}$/.test(id)) return;
    const url = phLink(id);
    if(phShareMode()){
      try{ await navigator.share({ title:'Chess puzzle #'+id, url }); return; }   // the first await: still the user's tap
      catch(e){ if(e && e.name==='AbortError') return; }      // they closed the sheet: say nothing
      return phShowUrl(host, url);                            // the tap is spent: show the link to copy by hand
    }
    let ok = false;
    try{ if(navigator.clipboard && window.isSecureContext){ await navigator.clipboard.writeText(url); ok = true; } }catch(e){}
    if(!ok) ok = phExecCopy(url);
    if(ok) phFlash(btn, 'Copied'); else phShowUrl(host, url);
  }
  // The #hv-copy-pgn way: a hidden readonly textarea, select(), execCommand.
  function phExecCopy(text){
    let ok = false;
    const prev = document.activeElement;
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.setAttribute('aria-hidden', 'true');
    ta.style.cssText = 'position:fixed; top:0; left:0; width:1px; height:1px; opacity:0;';
    try{
      document.body.appendChild(ta);
      ta.focus({ preventScroll:true }); ta.select();
      ok = !!document.execCommand('copy');
    }catch(e){ ok = false; }
    ta.remove();
    try{ if(prev && prev!==document.body && document.contains(prev)) prev.focus({ preventScroll:true }); }catch(e){}
    return ok;
  }
  // The button says "Copied" for 1.6 s (a text change, no toast), and
  // screen readers hear "Link copied".
  function phFlash(btn, text){
    if(!btn) return;
    if(btn.dataset.phLabel==null) btn.dataset.phLabel = btn.textContent;
    clearTimeout(Number(btn.dataset.phFlash)||0);
    btn.textContent = text;
    const live = document.getElementById('ph-live');
    if(live) live.textContent = 'Link copied';
    btn.dataset.phFlash = String(setTimeout(()=>{
      btn.textContent = btn.dataset.phLabel; delete btn.dataset.phLabel; delete btn.dataset.phFlash;
      if(live) live.textContent = '';
    }, 1600));
  }
  // Nothing could copy: a selected, read-only field holding the link, gone on blur.
  function phShowUrl(host, url){
    if(!host) return;
    let inp = host.querySelector('.ph-url');
    if(!inp){
      inp = document.createElement('input');
      inp.type = 'text'; inp.className = 'text-input ph-url'; inp.readOnly = true;
      inp.setAttribute('aria-label', 'Link to this puzzle');
      inp.addEventListener('blur', ()=> inp.remove());
      host.appendChild(inp);
    }
    inp.value = url;
    inp.focus({ preventScroll:true });
    inp.select();
  }

  /* ---- Lichess puzzle activity (other devices, lichess.org) ----
     Pages of 20, newest first, one request at a time. before = oldest+1
     (before is exclusive), so a round sharing the boundary millisecond comes
     back again (deduped by id) instead of being lost; paging stops when a
     page has nothing strictly older. Kept in memory only. */
  async function phLoadActivity(older){
    if(!PH) return;
    const token = getLichessToken();
    if(!token){ PH_ACT = phBlankAct(''); phRenderSync(); return; }
    if(PH_ACT.token !== token) PH_ACT = phBlankAct(token);
    const act = PH_ACT;
    if(act.busy) return;
    if(Date.now() < act.until){ phRenderSync(); return; }
    if(!older && act.at && Date.now() - act.at < 60000) return;            // fresh enough
    if(older && (act.done || act.oldest===Infinity)) return;
    const fa = document.activeElement, fromMore = older && !!fa && !!fa.dataset && fa.dataset.phKey==='li-more';
    act.busy = true; act.state = 'busy'; phRenderSync(); if(older) phRender();
    const prevOldest = act.oldest;
    try{
      const res = await spApi('/api/puzzle/activity?max=20' + (older ? '&before='+(prevOldest+1) : ''), { headers:{ Accept:'application/x-ndjson' } });
      if(act !== PH_ACT) return;
      if(res.status===401 || res.status===403){ act.state = 'scope'; act.rows.clear(); return; }
      if(!res.ok){ act.state = 'error'; act.detail = 'status'; return; }
      // spApi's timer stops at the headers; a stalled body must not keep busy set.
      const text = await Promise.race([res.text(), new Promise((_, rej)=> setTimeout(()=> rej(new Error('stalled')), 15000))]);
      if(act !== PH_ACT) return;
      const { rows, dates } = phParseActivity(text);
      if(!older){
        // Nothing overlapping what's loaded (20+ played elsewhere since): start the run again.
        if(act.rows.size && dates.length && Math.min(...dates) > act.newest){ act.rows.clear(); act.oldest = Infinity; act.done = false; }
        if(dates.length) act.newest = Math.max(act.newest, ...dates);
        act.at = Date.now();
        if(!dates.length && !act.rows.size) act.done = true;
      } else if(!dates.length || !dates.some(d=> d < prevOldest)) act.done = true;
      rows.forEach(r=> act.rows.set(r.id, r));
      if(dates.length) act.oldest = Math.min(act.oldest, ...dates);
      act.state = 'ok'; act.detail = '';
    }catch(err){
      if(act !== PH_ACT) return;
      act.state = 'error';
      if(err && err.status===429){
        act.detail = 'slow'; act.until = Date.now() + 60000;
        spBackoffUntil = Math.max(spBackoffUntil, act.until);    // one wait for everything that talks to Lichess
        setTimeout(()=>{ if(views['puzzle-history'].classList.contains('active')){ phRenderSync(); phRender(); } }, 60500);
      }
      else act.detail = 'net';
    }finally{
      act.busy = false;
      if(act === PH_ACT){
        phRenderSync(); phRender();
        if(fromMore && act.state==='ok') phFocusCard((t)=> t < prevOldest, 'li-more');   // the first card where the divider was
      }
    }
  }
  // Keyboard "Load more" / "Show more": focus moves to the Practice button of
  // the first card that passes test(t, index), the first one just shown, which
  // sits where the button was. Otherwise the button moves down off screen, or
  // goes with the last page and focus falls to <body>. With no such card,
  // focus stays on the button, or (button gone) goes to the last card. Focus
  // the user has put somewhere else is left alone.
  function phFocusCard(test, from){
    try{
      const a = document.activeElement;
      const onFrom = !!a && (a.id===from || (!!a.dataset && a.dataset.phKey===from));
      if(a && a!==document.body && !onFrom && document.contains(a) && a.offsetParent!==null) return;
      const at = new Map(phMerged().map(x=> [x.id, x.t]));
      const cards = [...document.querySelectorAll('#ph-list .saved-card')];
      let c = cards.find((el, i)=> test(at.get(el.dataset.pid), i));
      if(!c){
        if(onFrom && a.offsetParent!==null && !a.disabled) return;
        c = cards[cards.length - 1];
      }
      const b = c && c.querySelector('[data-ph-key$="|play"]');
      if(b) b.focus();
    }catch(e){}
  }
  // NDJSON lines -> rows. Every line with a numeric date counts for paging,
  // even when the rest of it is rejected. A line that throws (an id or a
  // rating that can't become text or a number) is dropped alone.
  function phParseActivity(text){
    const rows = [], dates = [], lim = Date.now() + 864e5;
    String(text || '').split('\n').forEach(line=>{ try{
      line = line.trim();
      if(!line) return;
      let o = null;
      try{ o = JSON.parse(line); }catch(e){ return; }
      if(!o || typeof o!=='object' || typeof o.date!=='number' || !isFinite(o.date)) return;
      dates.push(o.date);
      const pz = o.puzzle;
      if(!pz || typeof pz!=='object') return;
      const id = String(pz.id || ''), fen = typeof pz.fen==='string' ? pz.fen : '';
      if(!/^\w{5}$/.test(id) || !PH_FEN_RE.test(fen) || o.date > lim) return;
      const f = fen.slice(0, 100), r = Number(pz.rating);
      rows.push({ id, t:o.date, win: o.win===true ? 1 : 0, r: isFinite(r) ? (r||0) : 0, fen:f, s: f.split(' ')[1]==='b' ? 'b' : 'w',
        th:(Array.isArray(pz.themes) ? pz.themes : []).filter(k=> typeof k==='string' && PH_THEME_RE.test(k)).slice(0, 8) });
    }catch(e){} });
    return { rows, dates };
  }
  // Local rows plus activity, at render time only (never stored). Local
  // fields win, and a local result is never overwritten; li is Lichess's
  // latest result, which decides the pill only where there's no local one.
  function phMerged(){
    const m = new Map();
    PH.rows.forEach(r=> m.set(r.id, Object.assign({ here:true, li:null }, r)));
    if(PH_ACT && PH_ACT.token && PH_ACT.token===getLichessToken()) PH_ACT.rows.forEach(a=>{
      const x = m.get(a.id);
      if(x){ x.li = a.win; if(!x.fen){ x.fen = a.fen; x.s = a.s; } return; }
      m.set(a.id, { id:a.id, t:a.t, out:null, r:a.r, fen:a.fen, s:a.s, th:a.th, a:'', here:false, li:a.win });
    });
    return [...m.values()].sort((p,q)=> q.t - p.t);
  }

  /* ---- Writes go out on leaving a puzzle, hiding the page, or 1 s later ---- */
  onLeavePlay(phFlush);
  document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='hidden') phFlush(); });
  window.addEventListener('pagehide', phFlush);
  // Another tab wrote: fold its rows in (no write back, so tabs never ping-pong).
  window.addEventListener('storage', e=>{
    if(e.key!==PH_KEY || !PH) return;
    try{
      const o = phLoad(e.newValue);
      PH.rows = phMergeRows(PH.rows, o.rows);
      PH.dis = phNewerDis(PH.dis, o.dis);
      if(views['puzzle-history'].classList.contains('active')) phRender();
      if(currentView==='menu' || currentView==='setup-puzzle') phRenderLeft();
    }catch(err){}
  });

  views['puzzle-history'] = document.getElementById('view-puzzle-history');
  PH = phLoad();
  PH_ACT = phBlankAct(getLichessToken());
  wireToggleRow('ph-show-row', 'show', phFilter);
  document.getElementById('ph-show-row').addEventListener('click', e=>{
    if(e.target.closest('.toggle')){ phLimit = 40; phRender(); }
  });
  document.getElementById('ph-more').addEventListener('click', ()=>{
    const more = document.getElementById('ph-more'), had = document.activeElement===more, n = phLimit;
    phLimit += 40; phRender();
    if(had) phFocusCard((t, i)=> i >= n, 'ph-more');                       // the first new card, where the button was
  });
  document.getElementById('setup-ph-btn').addEventListener('click', ()=> phOpen('setup-puzzle'));
  ['ph-left-menu', 'ph-left-setup'].forEach(bid=>{
    const b = document.getElementById(bid);
    b.querySelector('.ph-left-go').addEventListener('click', ()=>{ if(b.dataset.pid) phReplay(b.dataset.pid, 'Puzzle history'); });
    const saveBtn = b.querySelector('.ph-left-save');
    saveBtn.addEventListener('click', ()=>{ const row = phFind(b.dataset.pid); if(row) phSave(row, saveBtn); });
    b.querySelector('.ph-left-history').addEventListener('click', ()=> phOpen(currentView));
    b.querySelector('.ph-left-dismiss').addEventListener('click', ()=>{
      if(!PH || !b.dataset.pid) return;
      PH.dis = { id:b.dataset.pid, at:Date.now() };
      phSaveSoon();
      phRenderLeft();
      // Focus moves on to the control that takes the banner's place (the
      // first drill on the menu, the first theme on setup), so it's on screen.
      const next = b.nextElementSibling;
      const f = next && [...next.querySelectorAll('button, a[href], input, select')].find(x=> !x.disabled && x.offsetParent!==null);
      if(f) f.focus();
    });
  });
  // The meta card's Link pill: copy (or share) the puzzle on screen.
  (function(){
    const btn = document.getElementById('pz-link');
    btn.textContent = phShareMode() ? 'Share' : 'Link';   // no aria-label: the name is the visible label, the title says more
    btn.title = phShareMode() ? 'Share this puzzle' : 'Copy a link to this puzzle';
    btn.addEventListener('click', ()=>{ if(roundPz) phShare(String(roundPz.id), btn, document.querySelector('.pz-meta-card')); });
  })();

