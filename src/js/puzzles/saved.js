  /* ================= SAVED PUZZLES =================
     Puzzles worth keeping, saved from the Puzzles drill into the user's own
     collections (and browsable by Lichess's own themes), then replayed for
     practice -- a practice run never reports a result, so it can't move the
     Lichess rating. Kept in this browser (localStorage) and mirrored into
     private Lichess studies, one per collection ("Chess Arcade \u00b7 <name>",
     rolling over to "(2)" past a study's 64 chapters) with one chapter per
     puzzle, so the same library appears on every device and on lichess.org.
     Puzzles in no collection live in "Unsorted". Lichess can't rename or
     delete a study through its API, so renaming a collection moves its
     puzzles into a new study, and studies left empty are simply ignored. */
  const SAVED_KEY = 'wavyChessPrepSavedPuzzles';
  const SP_STUDY_PREFIX = 'Chess Arcade \u00b7 ';
  const SP_UNSORTED = 'unsorted';
  const SP_MAX_CHAPTERS = 64;
  let SP_PLAY = null;          // a practice run: { queue:[ids], index, label }
  let nextBoxAfterSave = null; // set by the Solved-it box: reopen it after the Save dialog
  let nextBoxAfterAnalyze = null; // set by the Solved-it box: reopen it on coming back from Analyze
  let spLibDirty = true, spPassiveRender = false, spColFocus = null;
  let spArmedPid = null, spArmTimer = 0;
  let spOtherTabValue = null, spBackoffUntil = 0;
  const spThumbCache = new Map();
  let spThumbOwner = null;
  let SP = spLoad();

  function spBlank(){
    return { v:1, puzzles:{}, collections:{ [SP_UNSORTED]:{ id:SP_UNSORTED, name:'Unsorted', createdAt:0, studies:[] } },
      sync:{ deletes:[], deletedPids:{}, retired:{}, lastSync:0, user:'' }, lastCols:[] };
  }
  function spCleanName(name){
    // Trailing "(2)" is how a collection's overflow studies are numbered.
    return String(name||'').replace(/[\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim()
      .replace(/\s*\((\d+)\)$/, ' #$1').slice(0, 60);
  }
  function spCleanPlayers(arr){
    return (Array.isArray(arr) ? arr : []).slice(0, 2).map(x=>({
      name: String((x && (x.name || x.id)) || '?').slice(0, 40),
      rating: x && x.rating!=null && isFinite(Number(x.rating)) ? Number(x.rating) : null,
      title: x && x.title ? String(x.title).slice(0, 4) : '',
      color: x && x.color==='black' ? 'black' : 'white'
    }));
  }
  function spCleanPuzzle(p){
    if(!p || typeof p!=='object' || !/^\w{5}$/.test(String(p.id||''))) return null;
    const strs = (a, max)=> Array.isArray(a) ? a.filter(x=> typeof x==='string' && x.length < 40).slice(0, max) : [];
    const fen = typeof p.fen==='string' && /^[1-8pnbrqkPNBRQK\/]+ [wb] /.test(p.fen) ? p.fen.slice(0, 100) : '';
    const links = {};
    if(p.links && typeof p.links==='object') Object.keys(p.links).forEach(cid=>{
      const l = p.links[cid];
      if(l && /^\w{8}$/.test(l.s) && /^\w{8}$/.test(l.c)) links[cid] = { s:l.s, c:l.c };
    });
    const pr = p.practice && typeof p.practice==='object' ? p.practice : {};
    const tokens = strs(p.tokens, 1000), solution = strs(p.solution, 60);
    return {
      id:String(p.id), rating:Number(p.rating)||0, plays:Number(p.plays)||0, themes:strs(p.themes, 24).filter(t=> /^[A-Za-z0-9]{1,30}$/.test(t)),   // Lichess theme keys
      // Both filled in, or both empty (a puzzle another device saved, not yet fetched).
      tokens: tokens.length && solution.length ? tokens : [], solution: tokens.length && solution.length ? solution : [],
      gameId: /^\w{8}$/.test(String(p.gameId||'')) ? String(p.gameId) : '',
      gamePerf:String(p.gamePerf||'').slice(0, 20), gameClock:String(p.gameClock||'').slice(0, 12),
      players:spCleanPlayers(p.players), fen,
      solver: fen ? (fen.split(' ')[1]==='b' ? 'b' : 'w') : (p.solver==='b' ? 'b' : 'w'),
      savedAt:Number(p.savedAt)||Date.now(), note:String(p.note||'').slice(0, 300),
      firstTry: p.firstTry==='solved' || p.firstTry==='missed' ? p.firstTry : null,
      practice:{ tries:Number(pr.tries)||0, solved:Number(pr.solved)||0, last:Number(pr.last)||0 },
      editedAt:Number(p.editedAt)||0, pushedAt:Number(p.pushedAt)||0,
      san: typeof p.san==='string' ? p.san.replace(/[^A-Za-z0-9.+#=\- ]/g, '').slice(0, 400) : '',
      fillTriedAt:Number(p.fillTriedAt)||0,
      collections: Array.isArray(p.collections) ? Array.from(new Set(p.collections.filter(x=> typeof x==='string' && x!==SP_UNSORTED))) : [],
      links
    };
  }
  function spLoad(raw){
    let d = null;
    try{ d = JSON.parse(raw!=null ? raw : (localStorage.getItem(SAVED_KEY) || 'null')); }catch(e){ d = null; }
    const out = spBlank();
    if(!d || typeof d!=='object') return out;
    const C = d.collections && typeof d.collections==='object' ? d.collections : {};
    Object.keys(C).forEach(cid=>{
      const c = C[cid];
      if(!c || typeof c.name!=='string') return;
      const name = cid===SP_UNSORTED ? 'Unsorted' : spCleanName(c.name);
      if(!name) return;
      out.collections[cid] = { id:cid, name, createdAt:Number(c.createdAt)||0,
        studies: Array.isArray(c.studies) ? c.studies.filter(x=> x && /^\w{8}$/.test(x.id))
          .map(x=>({ id:x.id, part:Number(x.part)||1, count:Number(x.count)||0 })) : [] };
    });
    const P = d.puzzles && typeof d.puzzles==='object' ? d.puzzles : {};
    Object.keys(P).forEach(id=>{ const p = spCleanPuzzle(P[id]); if(p) out.puzzles[p.id] = p; });
    Object.values(out.puzzles).forEach(p=>{
      p.collections = p.collections.filter(cid=> out.collections[cid]);
      Object.keys(p.links).forEach(cid=>{ if(!out.collections[cid]) delete p.links[cid]; });
    });
    const S = d.sync && typeof d.sync==='object' ? d.sync : {};
    out.sync.deletes = Array.isArray(S.deletes) ? S.deletes.filter(x=> x && /^\w{8}$/.test(x.s) && /^\w{8}$/.test(x.c)).map(x=>({ s:x.s, c:x.c, pid:/^\w{5}$/.test(String(x.pid||'')) ? String(x.pid) : '' })) : [];
    out.sync.user = typeof S.user==='string' ? S.user : '';
    out.sync.deletedPids = S.deletedPids && typeof S.deletedPids==='object' ? S.deletedPids : {};
    out.sync.retired = {};
    if(S.retired && typeof S.retired==='object') Object.keys(S.retired).forEach(id=>{
      if(!/^\w{8}$/.test(id)) return;
      const r = S.retired[id];
      out.sync.retired[id] = r && typeof r==='object'
        ? { at:Number(r.at)||0, to: typeof r.to==='string' ? r.to : SP_UNSORTED, emptySince:Number(r.emptySince)||0 }
        : { at:Number(r)||0, to:SP_UNSORTED, emptySince:0 };
    });
    out.sync.lastSync = Number(S.lastSync)||0;
    out.lastCols = Array.isArray(d.lastCols) ? d.lastCols.filter(cid=> typeof cid==='string' && out.collections[cid] && cid!==SP_UNSORTED) : [];
    return out;
  }
  // Reports failure: the library shares this browser's storage with uploaded
  // backgrounds and sounds, so a save can genuinely run out of room.
  function spPersist(){
    try{ localStorage.setItem(SAVED_KEY, JSON.stringify(SP)); return true; }
    catch(e){ spNotice('Couldn\u2019t save on this device \u2014 its storage is full.'); return false; }
  }
  function spNotice(msg){
    const t = document.getElementById('saved-sync-text');
    if(t) t.textContent = msg;
    spWarn(msg);                            // storage full: on the Saved screen too
    if(views['play-puzzle'] && views['play-puzzle'].classList.contains('active')) pzStatusEl.textContent = msg;
  }
  // After any change: store it, redraw what shows it, and (unless it's only
  // local bookkeeping) sync it to Lichess shortly.
  function spAfterChange(sync){
    spLibDirty = true;
    if(views['saved'] && views['saved'].classList.contains('active')) spRenderLibrary();
    spRefreshPlaySave();
    phSyncSaved();
    spRenderSync();
    if(sync) spScheduleSync(2000);
  }
  function spChanged(){ spPersist(); spAfterChange(true); }

  function spIsSaved(id){ return !!(id && SP.puzzles[id]); }
  function spUserCollections(){
    return Object.values(SP.collections).filter(c=> c.id!==SP_UNSORTED).sort((a,b)=> a.name.localeCompare(b.name));
  }
  function spDesired(p){ return p.collections.length ? p.collections.slice() : [SP_UNSORTED]; }
  // "Game notes" is Game History's study ("Chess Arcade \u00b7 Game notes").
  // "Larry suggestions" and "Larry history" are the Larry helper's (2026-11-19 to 2026-11-25): not read any more, never a collection
  function spReservedName(name){ return /^(?:game notes|larry suggestions|larry history)(?: \(\d+\))?$/.test(String(name||'').trim().toLowerCase()); }
  function spCreateCollection(name){
    name = spCleanName(name);
    if(!name || spReservedName(name)) return null;
    if(name.toLowerCase()==='unsorted') return SP_UNSORTED;
    const existing = Object.values(SP.collections).find(c=> c.name.toLowerCase()===name.toLowerCase());
    if(existing) return existing.id;
    const cid = 'c'+Date.now().toString(36)+Math.random().toString(36).slice(2, 7);
    SP.collections[cid] = { id:cid, name, createdAt:Date.now(), studies:[] };
    return cid;
  }
  // Leaving a collection (or Unsorted): its chapter is queued for deletion.
  function spDropLink(p, cid){
    const l = p.links[cid];
    if(l) SP.sync.deletes.push({ s:l.s, c:l.c, pid:p.id });
    delete p.links[cid];
  }
  function spSetCollections(id, cids){
    const p = SP.puzzles[id];
    if(!p) return;
    const before = spDesired(p);
    p.collections = Array.from(new Set(cids.filter(cid=> cid!==SP_UNSORTED && SP.collections[cid])));
    const after = spDesired(p);
    Object.keys(p.links).filter(cid=> !after.includes(cid)).forEach(cid=> spDropLink(p, cid));
  }
  function spSavePuzzle(entry, cids, note){
    const existing = SP.puzzles[entry.id];
    const p = existing || entry;
    if(!existing){ SP.puzzles[p.id] = p; delete SP.sync.deletedPids[p.id]; }
    if(note!=null){ const n = String(note).slice(0, 300); if(n!==(p.note||'')){ p.note = n; p.editedAt = Date.now(); } }
    spSetCollections(p.id, cids);
    spChanged();
  }
  function spRemovePuzzle(id){
    const p = SP.puzzles[id];
    if(!p) return;
    Object.keys(p.links).forEach(cid=> spDropLink(p, cid));
    delete SP.puzzles[id];
    SP.sync.deletedPids[id] = Date.now();
    spChanged();
  }
  function spRenameCollection(cid, name){
    const c = SP.collections[cid];
    if(!c || cid===SP_UNSORTED) return 'That one can\u2019t be renamed.';
    name = spCleanName(name);
    if(!name) return 'Give it a name.';
    if(spReservedName(name)) return 'That name is used for Game History notes.';
    if(name.toLowerCase()==='unsorted' || Object.values(SP.collections).some(o=> o.id!==cid && o.name.toLowerCase()===name.toLowerCase())) return 'There\u2019s already a collection with that name.';
    if(name===c.name) return '';
    c.name = name;
    // Its studies keep the old name on Lichess, so they're emptied and set
    // aside; the next sync files every puzzle under the new name.
    c.studies.forEach(st=> SP.sync.retired[st.id] = { at:Date.now(), to:cid });
    c.studies = [];
    Object.values(SP.puzzles).forEach(p=>{ if(p.links[cid]) spDropLink(p, cid); });
    spChanged();
    return '';
  }
  function spDeleteCollection(cid){
    const c = SP.collections[cid];
    if(!c || cid===SP_UNSORTED) return;
    Object.values(SP.puzzles).forEach(p=>{ if(p.collections.includes(cid) || p.links[cid]) spSetCollections(p.id, p.collections.filter(x=> x!==cid)); });
    c.studies.forEach(st=> SP.sync.retired[st.id] = { at:Date.now(), to:SP_UNSORTED });
    delete SP.collections[cid];
    if(spFilter.col===cid) spFilter.col = 'all';
    spChanged();
  }

  // FEN for a position, so a chapter (and a thumbnail) can show it without
  // replaying the game. The en passant square only when a capture is on.
  function pzStateToFEN(state, plies){
    const rows = [];
    for(let r=7; r>=0; r--){
      let row = '', empty = 0;
      for(let c=0; c<8; c++){
        const pc = state.board[rcIdx(r,c)];
        if(!pc){ empty++; continue; }
        if(empty){ row += empty; empty = 0; }
        row += pc.color==='w' ? pc.type.toUpperCase() : pc.type;
      }
      if(empty) row += empty;
      rows.push(row);
    }
    const cs = state.castling || {};
    const castle = ((cs.wK?'K':'')+(cs.wQ?'Q':'')+(cs.bK?'k':'')+(cs.bQ?'q':'')) || '-';
    let ep = '-';
    if(state.epSquare!=null){
      const [er, ec] = idxRC(state.epSquare);
      const pr = state.turn==='w' ? er-1 : er+1;
      const can = [ec-1, ec+1].some(c=>{
        if(c<0 || c>7 || pr<0 || pr>7) return false;
        const pc = state.board[rcIdx(pr,c)];
        return !!pc && pc.type==='p' && pc.color===state.turn;
      });
      if(can) ep = idxToAlg(state.epSquare);
    }
    return rows.join('/')+' '+state.turn+' '+castle+' '+ep+' 0 '+(Math.floor(plies/2)+1);
  }
  // knownFen: the solver-facing FEN when the caller already has it (Puzzle
  // History logs a puzzle as its board is drawn), saving a second replay.
  // A history practice run carries the puzzle's real first try in
  // replay.firstTry; a Saved run's replay has none, so that stays null.
  function spEntryFromRound(r, knownFen){
    if(!r || !/^\w{5}$/.test(String(r.id || ''))) return null;      // Lichess puzzles only
    let fen = knownFen || '';
    if(!fen) try{ fen = pzStateToFEN(pzReplayPGNWithStates(r.tokens).state, r.tokens.length); }catch(e){}
    return spCleanPuzzle({
      id:String(r.id), rating:r.rating, plays:r.plays, themes:r.themes || [], tokens:r.tokens, solution:r.solution,
      gameId:r.gameId, gamePerf:r.gamePerf, gameClock:r.gameClock, players:r.players, fen, solver:r.solverColor,
      savedAt:Date.now(), note:'', firstTry: r.replay ? (r.replay.firstTry || null) : (r.failed ? 'missed' : (r.done ? 'solved' : null)),
      practice:{}, collections:[], links:{}
    });
  }
  // A round just ended. A live puzzle that's saved records how the first try
  // went; a practice run counts towards the puzzle's practice record.
  function spRoundEnded(clean){
    if(!roundPz) return;
    phResult(clean);     // Puzzle History logs every result, saved or not
    const p = SP.puzzles[String(roundPz.id)];
    if(!p) return;
    if(roundPz.replay){
      p.practice.tries++;
      if(clean) p.practice.solved++;
      p.practice.last = Date.now();
    } else if(!p.firstTry){
      p.firstTry = clean ? 'solved' : 'missed';
      p.editedAt = Date.now();
    } else return;
    spPersist();
    spAfterChange(!roundPz.replay);
  }

  /* ---- Practice runs: play a list of saved puzzles in turn ---- */
  function spPlayUi(){
    if(SP_PLAY && SP_PLAY.kind==='game') return gzPlayUi();
    const on = !!SP_PLAY;
    const last = on && SP_PLAY.index >= SP_PLAY.queue.length-1;
    const next = document.getElementById('pz-next');
    const skip = document.getElementById('pz-skip');
    const back = document.querySelector('#view-play-puzzle > .back-link');
    // Where the run goes back to: Saved puzzles, Puzzle history (a one-puzzle
    // practice run from there), the Puzzle Dashboard (its misses to replay),
    // or the Puzzles setup for a live session.
    const home = on ? (SP_PLAY.home||'saved') : 'setup-puzzle';
    const name = home==='puzzle-history' ? 'Puzzle history' : home==='saved' ? 'Saved puzzles' : home==='puzzle-dash' ? 'Puzzle Dashboard' : 'Change settings';
    next.textContent = on ? (last ? 'Back to '+(home==='puzzle-dash' ? name : name.toLowerCase()) : SP_PLAY.byId ? 'Next missed puzzle' : 'Next saved puzzle') : 'Next puzzle';
    skip.textContent = on ? (last ? 'Skip' : 'Skip to next') : 'Skip puzzle';
    [pzResultBanner, pzErrorBanner].forEach(b=>{
      const btn = b.querySelector('.btn-row button[data-nav]');
      if(!btn) return;
      btn.dataset.nav = home;
      btn.textContent = name;
      btn.style.display = '';
    });
    if(back){ back.dataset.nav = home; back.innerHTML = '&larr; '+name; }
  }
  // extra: more fields for SP_PLAY, e.g. { home:'puzzle-history', firstTry }.
  function spPlayQueue(ids, index, label, extra){
    if(!ids.length) return;
    SP_PLAY = Object.assign({ queue:ids.slice(), index:index||0, label:label||'Saved' }, extra||{});
    roundNumPz = 0;
    statsPz.rounds=0; statsPz.solved=0; statsPz.streak=0; statsPz.best=0;
    refreshStatsPz();
    pzSideBadgeReset();
    playSound('puzzleStart');
    if(uptownDoors()) showDoorsIntro({ isReady: ()=> pzBoardEl.children.length>0 || pzErrorBanner.style.display!=='none' });
    showView('play-puzzle');
    spStartCurrent();
  }
  function spAdvance(){
    if(!SP_PLAY) return;
    if(SP_PLAY.kind==='game') return gzRunNext();
    SP_PLAY.index++;
    if(SP_PLAY.index >= SP_PLAY.queue.length){
      const home = SP_PLAY.home; SP_PLAY = null; spPlayUi();
      if(home==='puzzle-history') phOpen(); else if(home==='puzzle-dash') pdbOpen('puzzle-dash'); else spOpenLibrary();
      return;
    }
    spStartCurrent();
  }
  // The literal pzStartRound takes ({game, puzzle}, the batch/by-id shape)
  // for a stored puzzle entry.
  function spRoundEntry(p){
    return {
      game:{ id:p.gameId, pgn:p.tokens.join(' '), perf:{ name:p.gamePerf }, clock:p.gameClock, players:p.players.map(x=> Object.assign({}, x)) },
      puzzle:{ id:p.id, rating:p.rating, plays:p.plays, initialPly:p.tokens.length-1, solution:p.solution.slice(), themes:p.themes.slice() }
    };
  }
  function spStartCurrent(){
    if(SP_PLAY && SP_PLAY.kind==='game') return gzStartCurrent();      // Puzzles from your games (Game History)
    // by id (Puzzle History's one puzzle, the Puzzle Dashboard's misses): not only saved puzzles
    if(SP_PLAY && (SP_PLAY.home==='puzzle-history' || SP_PLAY.byId)) return phStartCurrent();
    if(!SP_PLAY) return;
    while(SP_PLAY.index < SP_PLAY.queue.length && !SP.puzzles[SP_PLAY.queue[SP_PLAY.index]]) SP_PLAY.index++;
    if(SP_PLAY.index >= SP_PLAY.queue.length){ SP_PLAY = null; spPlayUi(); spOpenLibrary(); return; }
    const p = SP.puzzles[SP_PLAY.queue[SP_PLAY.index]];
    const myFetch = pzResetForRound();
    spPlayUi();
    if(!p.tokens.length){
      // Saved on another device, or saved from Puzzle History without its
      // moves: they come from Lichess the first time.
      pzStatusEl.textContent = 'Fetching this puzzle from Lichess\u2026';
      spHydrateOne(p.id).then(ok=>{
        if(myFetch!==pzFetchToken) return;
        if(ok){ spPersist(); spStartCurrent(); }
        else pzShowError('Couldn\u2019t load this puzzle yet.', 'Its moves come from Lichess the first time. Check the connection and retry.');
      });
      return;
    }
    try{ pzStartRound(spRoundEntry(p), myFetch, { pos:SP_PLAY.index+1, total:SP_PLAY.queue.length, label:SP_PLAY.label }); }
    catch(e){ pzShowError('This saved puzzle wouldn\u2019t load.', 'Skip it, or remove it from Saved Puzzles.'); }
  }

  /* ---- The Save control and dialog ---- */
  function spRefreshPlaySave(){
    const btn = document.getElementById('pz-save');
    if(!btn) return;
    const saved = !!roundPz && spIsSaved(String(roundPz.id));
    btn.classList.toggle('is-saved', saved);
    btn.innerHTML = saved ? '&#9733; Saved' : '&#9734; Save';
    btn.disabled = !roundPz;
  }
  let spModal = null;     // { pid, entry (when not saved yet), cids:Set, returnFocus }
  const saveOverlay = document.getElementById('save-overlay');
  // given: a cleaned entry for a puzzle that isn't the one on screen (Puzzle
  // History saves its rows through this).
  function spOpenSave(pid, given){
    if(!/^\w{5}$/.test(String(pid || (roundPz && roundPz.id) || ''))) return;      // Lichess puzzles only: a game puzzle (gz:...) is never saved
    const nx = document.getElementById('next-overlay');
    if(!pid && nx && nx.classList.contains('active')){ document.getElementById('next-save').click(); return; }
    let entry = null;
    if(!pid){
      if(!roundPz) return;
      pid = String(roundPz.id);
      if(!SP.puzzles[pid]) entry = spEntryFromRound(roundPz);
    }
    else if(!SP.puzzles[pid] && given) entry = given;
    const p = SP.puzzles[pid] || entry;
    if(!p) return;
    // A new save starts in the collections used last time: saving a run of
    // puzzles for one theme is then one tap each.
    const start = SP.puzzles[pid] ? p.collections : (SP.lastCols || []).filter(cid=> SP.collections[cid] && cid!==SP_UNSORTED);
    spModal = { pid, entry, cids:new Set(start), returnFocus:document.activeElement };
    document.getElementById('save-title').textContent = SP.puzzles[pid] ? 'Saved puzzle' : 'Save puzzle';
    document.getElementById('save-sum').textContent = '#'+p.id+' \u00b7 rating '+p.rating+' \u00b7 '+(p.solver==='b' ? 'Black' : 'White')+' to move';
    document.getElementById('save-note').value = p.note || '';
    document.getElementById('save-new-col').value = '';
    document.getElementById('save-remove').style.display = SP.puzzles[pid] ? '' : 'none';
    document.getElementById('save-ok').textContent = SP.puzzles[pid] ? 'Done' : 'Save';
    spRenderModalCols();
    saveOverlay.classList.add('active');
    saveOverlay.querySelector('.modal-card').scrollTop = 0;   // after it shows: a hidden one ignores scrollTop
    document.getElementById('save-ok').focus({ preventScroll:true });
  }
  function spCloseSave(){
    if(!saveOverlay.classList.contains('active')) return;
    saveOverlay.classList.remove('active');
    const rf = spModal && spModal.returnFocus;
    spModal = null;
    if(rf && document.contains(rf)) rf.focus({ preventScroll:true });
    if(nextBoxAfterSave) nextBoxAfterSave();
  }
  function spRenderModalCols(){
    const row = document.getElementById('save-cols');
    row.textContent = '';
    spUserCollections().forEach(c=>{
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'toggle' + (spModal.cids.has(c.id) ? ' active' : '');
      b.textContent = c.name;
      b.addEventListener('click', ()=>{
        if(spModal.cids.has(c.id)) spModal.cids.delete(c.id); else spModal.cids.add(c.id);
        b.classList.toggle('active', spModal.cids.has(c.id));
      });
      row.appendChild(b);
    });
  }
  function spModalAddCol(){
    const input = document.getElementById('save-new-col');
    const hint = saveOverlay.querySelector('.field-hint');
    if(spReservedName(spCleanName(input.value))){ if(hint) hint.textContent = 'That name is used for Game History notes.'; return; }
    if(hint) hint.textContent = 'Pick any number. With none picked it stays in Unsorted.';
    const cid = spCreateCollection(input.value);
    input.value = '';
    if(!cid || cid===SP_UNSORTED) return;
    spModal.cids.add(cid);
    spPersist();
    spRenderModalCols();
    spRenderLibrary();
  }
  document.getElementById('save-add-col').addEventListener('click', spModalAddCol);
  document.getElementById('save-close').addEventListener('click', spCloseSave);
  saveOverlay.addEventListener('click', e=>{ if(e.target===saveOverlay) spCloseSave(); });
  document.getElementById('save-ok').addEventListener('click', ()=>{
    if(!spModal) return;
    const pending = document.getElementById('save-new-col').value.trim();
    if(pending) spModalAddCol();     // typed a name but didn't press Add
    const p = SP.puzzles[spModal.pid] || spModal.entry;
    SP.lastCols = Array.from(spModal.cids);
    if(p) spSavePuzzle(p, Array.from(spModal.cids), document.getElementById('save-note').value);
    spCloseSave();
  });
  document.getElementById('save-remove').addEventListener('click', ()=>{
    if(!spModal) return;
    spRemovePuzzle(spModal.pid);
    spCloseSave();
  });
  // While the dialog is open it has the keyboard: Escape closes it, Enter in
  // the name box adds the collection, and nothing reaches the board's keys
  // (x flips, arrows browse, s saves) underneath.
  document.addEventListener('keydown', e=>{
    if(!saveOverlay.classList.contains('active')) return;
    if(e.key==='Escape'){ e.preventDefault(); e.stopImmediatePropagation(); spCloseSave(); return; }
    if(e.key==='Enter' && e.target && e.target.id==='save-new-col'){ e.preventDefault(); e.stopImmediatePropagation(); spModalAddCol(); return; }
    e.stopImmediatePropagation();
  }, true);
  document.getElementById('pz-save').addEventListener('click', ()=> spOpenSave());

  /* ---- The library ---- */
  views['saved'] = document.getElementById('view-saved');
  const spFilter = { col:'all', theme:'', sort:'new' };
  let spColEdit = null;     // 'rename' | 'delete' while the collection tools ask
  function spOpenLibrary(){
    spLibDirty = true;
    showView('saved');       // draws it, through spLibraryShown
    spScheduleSync(400);
  }
  function spLibraryShown(){ if(spLibDirty) spRenderLibrary(); }
  // the Play tile and the setup's Saved puzzles open the Puzzle Dashboard (its PUZZLE DASHBOARD block wires them)
  function spInCol(p, col){
    return col==='all' ? true : col===SP_UNSORTED ? !p.collections.length : p.collections.includes(col);
  }
  function spMissScore(p){ return (p.firstTry==='missed' ? 2 : 0) + (p.practice.tries ? 1 - p.practice.solved/p.practice.tries : 0); }
  function spFilteredIds(){
    const list = Object.values(SP.puzzles).filter(p=> spInCol(p, spFilter.col) && (!spFilter.theme || p.themes.includes(spFilter.theme)));
    const s = spFilter.sort;
    list.sort((a,b)=>
      s==='old' ? a.savedAt-b.savedAt :
      s==='easy' ? (a.rating-b.rating) || (b.savedAt-a.savedAt) :
      s==='hard' ? (b.rating-a.rating) || (b.savedAt-a.savedAt) :
      s==='missed' ? (spMissScore(b)-spMissScore(a)) || (b.savedAt-a.savedAt) :
      b.savedAt-a.savedAt);
    return list.map(p=> p.id);
  }
  function spQueueLabel(){
    const c = spFilter.col==='all' ? 'All saved' : (SP.collections[spFilter.col] ? SP.collections[spFilter.col].name : 'Saved');
    return spFilter.theme ? c+' \u00b7 '+pzThemeLabel(spFilter.theme) : c;
  }
  function spBuildThumb(container, board, flip){
    container.textContent = '';
    for(let i=0; i<64; i++){
      const r = flip ? Math.floor(i/8) : 7-Math.floor(i/8);
      const c = flip ? 7-(i%8) : i%8;
      const sq = document.createElement('div');
      sq.className = 'sq ' + (((r+c)%2===0) ? 'dark' : 'light');
      const code = ghPieceCode(board[rcIdx(r,c)]);
      if(code && PIECE_SVG[code]){
        const w = document.createElement('span');
        w.className = 'piece-wrap';
        w.innerHTML = PIECE_SVG[code];
        sq.appendChild(w);
      }
      container.appendChild(sq);
    }
  }
  function spMake(tag, cls, text){
    const n = document.createElement(tag);
    if(cls) n.className = cls;
    if(text!=null) n.textContent = text;
    return n;
  }
  function spRenderLibrary(){
    const view = views['saved'];
    if(!view) return;
    spLibDirty = false;
    if(spFilter.col!=='all' && !SP.collections[spFilter.col]) spFilter.col = 'all';
    const all = Object.values(SP.puzzles);
    // collections row
    const colsRow = document.getElementById('saved-cols');
    colsRow.textContent = '';
    const addCol = (id, name, count)=>{
      const b = spMake('button', 'toggle' + (spFilter.col===id ? ' active' : ''));
      b.type = 'button';
      b.appendChild(document.createTextNode(name));
      b.appendChild(spMake('span', 'saved-count', String(count)));
      b.addEventListener('click', ()=>{ spFilter.col = id; spColEdit = null; spRenderLibrary(); });
      colsRow.appendChild(b);
    };
    addCol('all', 'All', all.length);
    const unsorted = all.filter(p=> !p.collections.length).length;
    if(unsorted || spFilter.col===SP_UNSORTED) addCol(SP_UNSORTED, 'Unsorted', unsorted);
    spUserCollections().forEach(c=> addCol(c.id, c.name, all.filter(p=> p.collections.includes(c.id)).length));
    // A sync finishing mustn't wipe a name being typed; the user's own clicks redraw.
    const tools = document.getElementById('saved-col-tools');
    const ae = document.activeElement;
    if(!(spPassiveRender && tools.contains(ae) && ae.tagName==='INPUT')) spRenderColTools();
    // theme filter: Lichess's themes present among the saved puzzles
    const themeSel = document.getElementById('saved-theme-filter');
    const counts = Object.create(null);
    all.forEach(p=> p.themes.forEach(t=> counts[t] = (counts[t]||0)+1));
    if(spFilter.theme && !counts[spFilter.theme]) spFilter.theme = '';
    themeSel.textContent = '';
    const optAll = spMake('option', null, 'All themes'); optAll.value = ''; themeSel.appendChild(optAll);
    Object.keys(counts).sort((a,b)=> pzThemeLabel(a).localeCompare(pzThemeLabel(b))).forEach(t=>{
      const o = spMake('option', null, pzThemeLabel(t)+' ('+counts[t]+')');
      o.value = t;
      themeSel.appendChild(o);
    });
    themeSel.value = spFilter.theme;
    document.getElementById('saved-sort').value = spFilter.sort;
    // the list
    const ids = spFilteredIds();
    const list = document.getElementById('saved-list');
    const fa = document.activeElement, fCard = fa && list.contains(fa) ? fa.closest('.saved-card') : null;
    const fPid = fCard ? fCard.dataset.pid : null, fIdx = fCard ? Array.from(fCard.querySelectorAll('button,a')).indexOf(fa) : -1;
    list.textContent = '';
    ids.forEach((id, i)=> list.appendChild(spCard(SP.puzzles[id], ids, i)));
    if(fPid){
      const c = list.querySelector('.saved-card[data-pid="'+fPid+'"]');
      const t = c && c.querySelectorAll('button,a')[fIdx];
      if(t) t.focus({ preventScroll:true });
    }
    const empty = document.getElementById('saved-empty');
    empty.style.display = ids.length ? 'none' : '';
    empty.textContent = all.length
      ? 'Nothing here with these filters.'
      : 'No saved puzzles yet. While solving a puzzle, tap Save on its card (or press S) to keep it here.';
    document.getElementById('saved-subtitle').textContent = all.length
      ? all.length+' saved \u00b7 '+spUserCollections().length+' collection'+(spUserCollections().length===1 ? '' : 's')
      : 'Puzzles you save from the Puzzles drill, sorted your way.';
    document.getElementById('saved-play').disabled = !ids.length;
    document.getElementById('saved-shuffle').disabled = ids.length < 2;
    spRenderSync();
  }
  function spCard(p, ids, index){
    const card = spMake('div', 'saved-card');
    card.dataset.pid = p.id;
    // Thumbnails are the costly part of a card and never change for a
    // puzzle, so they're built once (again only when the piece set changes).
    if(PIECE_SVG !== spThumbOwner){ spThumbCache.clear(); spThumbOwner = PIECE_SVG; }
    const tkey = p.id+'|'+p.fen+'|'+p.solver;
    let thumb = spThumbCache.get(tkey);
    if(!thumb){
      thumb = spMake('div', 'plaque-board saved-thumb');
      thumb.setAttribute('aria-hidden', 'true');
      if(p.fen){ try{ spBuildThumb(thumb, boardFromFENChecks(p.fen).board, p.solver==='b'); }catch(e){} }
      spThumbCache.set(tkey, thumb);
    }
    card.appendChild(thumb);
    const main = spMake('div', 'saved-main');
    const l1 = spMake('div', 'saved-line1');
    l1.appendChild(spMake('span', 'saved-id', '#'+p.id));
    l1.appendChild(spMake('span', 'saved-rating', String(p.rating)));
    l1.appendChild(spMake('span', 'saved-side', (p.solver==='b' ? 'Black' : 'White')+' to move'));
    if(p.firstTry) l1.appendChild(spMake('span', 'history-result-pill '+(p.firstTry==='solved' ? 'history-result-win' : 'history-result-loss'), p.firstTry==='solved' ? 'Solved first try' : 'Missed first try'));
    main.appendChild(l1);
    if(p.themes.length){
      const th = spMake('div', 'saved-themes');
      const shown = p.themes.filter(t=> !['short','long','veryLong','oneMove','master','masterVsMaster','superGM'].includes(t));
      (shown.length ? shown : p.themes).slice(0, 4).forEach(t=> th.appendChild(spMake('span', 'chip basic', pzThemeLabel(t))));
      main.appendChild(th);
    }
    const cn = p.collections.map(cid=> SP.collections[cid] && SP.collections[cid].name).filter(Boolean);
    main.appendChild(spMake('div', 'saved-cols-line', cn.length ? cn.join(' \u00b7 ') : 'Unsorted'));
    if(p.note) main.appendChild(spMake('div', 'saved-note', p.note));
    const pr = p.practice;
    main.appendChild(spMake('div', 'saved-practice', pr.tries
      ? 'Practiced '+pr.tries+'\u00d7 \u00b7 '+pr.solved+' clean \u00b7 last '+relTime(pr.last)
      : (p.tokens.length ? 'Saved '+relTime(p.savedAt) : 'Moves fill in from Lichess')));
    const acts = spMake('div', 'saved-actions');
    const play = spMake('button', 'btn btn-primary', 'Play');
    play.addEventListener('click', ()=> spPlayQueue(ids, index, spQueueLabel()));
    acts.appendChild(play);
    const an = spMake('button', 'btn btn-ghost sp-analyze', 'Analyze');
    an.setAttribute('aria-label', 'Analyze puzzle '+p.id);       // starts with the visible label
    an.addEventListener('click', ()=> pzaFromSaved(p.id, an));
    acts.appendChild(an);
    const edit = spMake('button', 'btn btn-ghost', 'Edit');
    edit.addEventListener('click', ()=> spOpenSave(p.id));
    acts.appendChild(edit);
    const link = spMake('a', 'btn-link', 'On Lichess');
    link.href = 'https://lichess.org/training/'+p.id;
    link.target = '_blank'; link.rel = 'noopener';
    acts.appendChild(link);
    const sh = spMake('button', 'btn-link sp-share', 'Share');
    sh.type = 'button';
    sh.setAttribute('aria-label', 'Share puzzle '+p.id);
    sh.addEventListener('click', ()=> sharePuzzle(sh, p));
    acts.appendChild(sh);
    const rm = spMake('button', 'btn-link danger', spArmedPid===p.id ? 'Remove it?' : 'Remove');
    rm.addEventListener('click', ()=>{
      if(spArmedPid===p.id){ clearTimeout(spArmTimer); spArmedPid = null; spRemovePuzzle(p.id); return; }
      spArmedPid = p.id;
      rm.textContent = 'Remove it?';
      clearTimeout(spArmTimer);
      spArmTimer = setTimeout(()=>{
        spArmedPid = null;
        const c = document.querySelector('#saved-list .saved-card[data-pid="'+p.id+'"] .btn-link.danger');
        if(c) c.textContent = 'Remove';
      }, 3000);
    });
    acts.appendChild(rm);
    main.appendChild(acts);
    card.appendChild(main);
    return card;
  }
  function spRenderColTools(){
    const box = document.getElementById('saved-col-tools');
    box.textContent = '';
    const c = SP.collections[spFilter.col];
    const userCol = c && c.id!==SP_UNSORTED;
    if(userCol && spColEdit==='rename'){
      const input = spMake('input', 'text-input');
      input.type = 'text'; input.maxLength = 60; input.value = c.name;
      input.setAttribute('aria-label', 'New name');
      const ok = spMake('button', 'btn btn-primary', 'Rename');
      const cancel = spMake('button', 'btn btn-ghost', 'Cancel');
      const hint = spMake('div', 'field-hint');
      const go = ()=>{ const err = spRenameCollection(c.id, input.value); if(err){ hint.textContent = err; return; } spColEdit = null; spRenderLibrary(); };
      ok.addEventListener('click', go);
      input.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); go(); } if(e.key==='Escape'){ spColEdit = null; spRenderLibrary(); } });
      cancel.addEventListener('click', ()=>{ spColEdit = null; spColFocus = 'rename'; spRenderLibrary(); });
      box.append(input, ok, cancel, hint);
      input.focus();
      return;
    }
    if(userCol && spColEdit==='delete'){
      box.appendChild(spMake('div', 'field-hint', 'Delete \u201c'+c.name+'\u201d? Its puzzles stay saved \u2014 in Unsorted if they\u2019re in no other collection.'));
      const yes = spMake('button', 'btn btn-primary', 'Delete collection');
      const no = spMake('button', 'btn btn-ghost', 'Keep it');
      yes.addEventListener('click', ()=>{ spColEdit = null; spDeleteCollection(c.id); });
      no.addEventListener('click', ()=>{ spColEdit = null; spColFocus = 'rename'; spRenderLibrary(); });
      box.append(yes, no);
      no.focus({ preventScroll:true });
      return;
    }
    const input = spMake('input', 'text-input');
    input.type = 'text'; input.maxLength = 60; input.placeholder = 'New collection, e.g. Counterattacking';
    input.setAttribute('aria-label', 'New collection name');
    const add = spMake('button', 'btn btn-ghost', 'Add');
    const go = ()=>{
      if(spReservedName(spCleanName(input.value))){ if(!box.querySelector('.sp-reserved')) box.appendChild(spMake('div', 'field-hint sp-reserved', 'That name is used for Game History notes.')); return; }
      const cid = spCreateCollection(input.value); if(!cid) return; spFilter.col = cid; spColFocus = 'input'; spPersist(); spRenderLibrary(); };
    add.addEventListener('click', go);
    input.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); go(); } });
    box.append(input, add);
    if(userCol){
      const ren = spMake('button', 'btn-link', 'Rename');
      ren.addEventListener('click', ()=>{ spColEdit = 'rename'; spRenderLibrary(); });
      const del = spMake('button', 'btn-link danger', 'Delete');
      del.addEventListener('click', ()=>{ spColEdit = 'delete'; spRenderLibrary(); });
      box.append(ren, del);
    }
    const want = spColFocus; spColFocus = null;
    if(want==='input') input.focus({ preventScroll:true });
    else if(want==='rename'){ const r = box.querySelector('.btn-link'); if(r) r.focus({ preventScroll:true }); }
    const st = c && c.studies.slice().sort((a,b)=> a.part-b.part)[0];
    if(st){
      const a = spMake('a', 'btn-link', 'Study on Lichess');
      a.href = 'https://lichess.org/study/'+st.id; a.target = '_blank'; a.rel = 'noopener';
      box.appendChild(a);
    }
  }
  document.getElementById('saved-theme-filter').addEventListener('change', e=>{ spFilter.theme = e.target.value; spRenderLibrary(); });
  document.getElementById('saved-sort').addEventListener('change', e=>{ spFilter.sort = e.target.value; spRenderLibrary(); });
  document.getElementById('saved-play').addEventListener('click', ()=> spPlayQueue(spFilteredIds(), 0, spQueueLabel()));
  document.getElementById('saved-shuffle').addEventListener('click', ()=>{
    const ids = spFilteredIds();
    for(let i=ids.length-1; i>0; i--){ const j = Math.floor(Math.random()*(i+1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    spPlayQueue(ids, 0, spQueueLabel()+' \u00b7 shuffled');
  });
  document.getElementById('saved-sync-now').addEventListener('click', ()=>{ liTokenDrop(); spSync(); });

