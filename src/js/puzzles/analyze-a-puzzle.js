  /* ================= ANALYZE A FINISHED PUZZLE =================
     A finished puzzle (solved, missed, or its solution shown) opens on the
     review's analysis board (hv*): from the Puzzles drill, live or practice
     (the side panel and the Solved-it box), Puzzle Rush's result tiles,
     Saved Puzzles and Puzzle History. Every place hands pzaOpen one shape:
     the source game's moves through the opponent's setup move (tokens), the
     solution (UCI), your wrong tries ({at: solution index, uci}), how it
     went, the players, and where to come back to. The board gets a standard
     game -- so the engine, the review and the explorer all work; it can't
     start from a FEN -- opened at the puzzle position with your side at the
     bottom, the solution as the main line and each try as a side line.
     It only reads: nothing here reports to Lichess, counts a try or changes
     a result, and the back link (or Escape) goes back to exactly where
     Analyze was pressed. */
  var PZA_OUT = { solved:['history-result-win','Solved'], solvedAfterMiss:['history-result-draw','Solved after a miss'],
    missed:['history-result-loss','Missed'], viewed:['history-result-loss','Solution shown'], skipped:['history-result-loss','Skipped'],
    practiced:['history-result-draw','Practiced'] };
  var PZA_BACK = { 'play-puzzle':'Puzzle', 'play-rush':'Puzzle Rush', saved:'Saved puzzles', 'puzzle-history':'Puzzle history', 'puzzle-dash':'Puzzle Dashboard' };
  var PZA_BAD = 'This puzzle\u2019s moves don\u2019t replay here, so it can\u2019t open on the board.';
  // h = { id, tokens, solution, tries, outcome (a PZA_OUT key), rating, themes,
  // players (spCleanPlayers), ret: { view, y, top, focus, box, inner, limit } }.
  // '' once the board is open, else why it couldn't (the caller says so).
  function pzaOpen(h){
    if(!h || !/^\w{5}$/.test(String(h.id || ''))) return PZA_BAD;
    const id = String(h.id), tokens = (h.tokens || []).map(String), sol = (h.solution || []).map(String);
    const ret = h.ret || {};
    // the solution as SAN from the puzzle position (spSolutionSan, without the numbers)
    const sans = [];
    let solver = 'w';
    try{
      let st = pzReplayPGNWithStates(tokens).state;
      solver = st.turn;
      sol.forEach(u=>{ const b = st, r = pzApplyUCI(st, u); sans.push(pzMoveToSAN(b, r.move, r.next)); st = r.next; });
    }catch(e){ return PZA_BAD; }
    const moves = tokens.concat(sans);
    // the board's own replay must read every move: it stops quietly at the first it can't
    if(!tokens.length || !sans.length || hvBuildPlyStates(moves, pzStartPosition()).sanMoves.length !== moves.length) return PZA_BAD;
    const side = (c)=>{
      const p = (h.players || []).find(x=> x && x.color===c) || {};
      return { user:{ name: p.name && p.name!=='?' ? String(p.name) : (c==='white' ? 'White' : 'Black'), title:p.title || '' }, rating: p.rating!=null ? p.rating : null };
    };
    // Never the source game's id: notes and reviews would land on a stranger's game.
    const game = { id:'pz-'+id, variant:'standard', moves:moves.join(' '), players:{ white:side('white'), black:side('black') },
      _puzzle:{ id, outcome: PZA_OUT[h.outcome] ? h.outcome : null, rating:Number(h.rating) || 0, themes:(h.themes || []).filter(t=> typeof t==='string'),
        view: PZA_BACK[ret.view] ? ret.view : 'menu', back: PZA_BACK[ret.view] || 'All drills', ret } };
    hvOpen(game, null, { at:{ ply:tokens.length }, flip: solver==='b' });
    if(!HV_STATE || HV_STATE.main.length !== moves.length){ pzaReturn(); return PZA_BAD; }
    let added = false;
    (h.tries || []).slice(0, 20).forEach(t=>{
      const at = Number(t && t.at);
      if(Number.isInteger(at) && at >= 0 && at < sol.length && hvNodeFromRef({ line:[tokens.length + at, String(t.uci)] })) added = true;
    });
    if(added) hvRenderMoveList();
    return '';
  }
  // Back where Analyze was pressed: the finished puzzle as it was (its box
  // too, if Analyze came from there), the Rush results, or the Saved / History
  // list at the same place and length; the focus on the same Analyze.
  function pzaReturn(){
    const Z = HV_STATE ? HV_STATE.game._puzzle : null;
    if(!Z){ showView('history'); return; }
    const r = Z.ret, view = Z.view;
    if(view==='puzzle-history') phKeepLimit = r.limit || 0;
    showView(view);
    const box = view==='play-puzzle' && !!roundPz && String(roundPz.id)===Z.id && !!nextBoxAfterAnalyze && nextBoxAfterAnalyze();
    const put = ()=>{
      if(currentView!==view) return;
      if(r.inner!=null){ const t = document.getElementById('rush-tiles'); if(t) t.scrollTop = r.inner; }
      const el = r.focus ? document.querySelector(r.focus) : null;
      // a list's button back where it was on screen (its cards settle their size as they come into view), else the page
      if(el && r.top!=null) window.scrollTo({ top:Math.max(0, window.scrollY + el.getBoundingClientRect().top - r.top) });
      else if(r.y!=null) window.scrollTo({ top:r.y });
      if(el && !box) try{ el.focus({ preventScroll:true }); }catch(e){}
    };
    put();
    requestAnimationFrame(put);
  }
  // The Puzzles drill once the puzzle is done (live or practice): from the
  // side panel, or from the Solved-it box (box: it's there again on returning).
  function pzaFromRound(box){
    const r = roundPz;
    if(!r || !r.done) return;
    const why = pzaOpen({ id:r.id, tokens:r.tokens, solution:r.solution, tries:r.tries,
      outcome: !r.failed ? 'solved' : r.phRevealed ? 'viewed' : 'solvedAfterMiss',
      rating:r.rating, themes:r.themes, players:spCleanPlayers(r.players),
      ret:{ view:'play-puzzle', y:window.scrollY, box:!!box, focus:'#pz-analyze' } });
    if(why) pzStatusEl.textContent = 'Couldn\u2019t open this puzzle on the board.';
  }
  // Puzzle Rush, after the run: a result tile. Rush fetches without the
  // players or themes, so the board shows White and Black.
  function pzaFromRush(i){
    const run = runRush, a = run && run.attempts[i];
    if(!a || run.live || !a.entry) return;
    const tiles = document.getElementById('rush-tiles');
    const why = pzaOpen({ id:a.id, tokens:a.entry.tokens, solution:a.entry.solution, tries:a.miss ? [a.miss] : [],
      outcome:a.ok ? 'solved' : 'missed', rating:a.rating, themes:[], players:[],
      ret:{ view:'play-rush', y:window.scrollY, inner:tiles.scrollTop, focus:'#rush-tiles .rush-tile[data-i="'+i+'"]' } });
    if(why) document.getElementById('rush-tiles-hint').textContent = why;
  }
  // Saved Puzzles: a card's Analyze. One saved on another device has no moves
  // until Lichess fills them in (the public call its first practice makes);
  // the wrong tries come from its Puzzle History row, if it has one.
  async function pzaFromSaved(id, btn){
    let p = SP.puzzles[id];
    if(!p || btn.dataset.busy) return;
    const gen = ++phSaveGen, sel = '#saved-list .saved-card[data-pid="'+id+'"] .sp-analyze';
    if(!p.tokens.length){
      pzaBusy(btn, true);
      const ok = await spHydrateOne(id);
      pzaBusy(btn, false);
      if(ok){ spPersist(); spLibDirty = true; }
      if(gen!==phSaveGen || currentView!=='saved') return;           // moved on while it fetched
      btn = document.querySelector(sel) || btn;                       // a sync may have redrawn the list
      p = SP.puzzles[id];
      if(!ok || !p || !p.tokens.length) return pzaNote(btn, 'Couldn\u2019t load this puzzle\u2019s moves from Lichess. Check the connection and try again.');
    }
    const why = pzaOpen({ id, tokens:p.tokens, solution:p.solution, tries:pzaTries(phFind(id)),
      outcome: p.firstTry || (p.practice.tries ? 'practiced' : null), rating:p.rating, themes:p.themes, players:p.players,
      ret:pzaListRet('saved', btn, sel) });
    if(why) pzaNote(btn, why);
  }
  // Puzzle History: a finished card's Analyze. The moves: the saved copy,
  // then the logged ones, then Lichess's public by-id call (kept this visit).
  async function pzaFromHistory(x, btn){
    if(!PH || btn.dataset.busy) return;
    const gen = ++phSaveGen, sel = '#ph-list [data-ph-key="'+x.id+'|analyze"]';
    const sp = SP.puzzles[x.id];
    let e = (sp && sp.tokens.length) ? sp : phEntry(x.id);
    if(!e){
      pzaBusy(btn, true);
      const res = await phFetchEntry(x.id);
      pzaBusy(btn, false);
      if(gen!==phSaveGen || currentView!=='puzzle-history') return;
      btn = document.querySelector(sel) || btn;
      e = res.entry || null;
      if(!e){ const m = PH_FETCH_MSG[res.why] || PH_FETCH_MSG.net; return pzaNote(btn, m[0].replace('#ID', '#'+x.id)+' '+m[1]); }
    }
    const why = pzaOpen({ id:x.id, tokens:e.tokens, solution:e.solution, tries:pzaTries(phFind(x.id)), outcome:phStateOf(x),
      rating:e.rating || x.r, themes:e.themes.length ? e.themes : x.th, players:e.players, ret:pzaListRet('puzzle-history', btn, sel) });
    if(why) pzaNote(btn, why);
  }
  // A History row's wrong moves ('at:uci') as tries.
  function pzaTries(row){
    return ((row && row.w) || []).map(s=>{ const m = /^(\d+):(\w+)$/.exec(s); return m ? { at:Number(m[1]), uci:m[2] } : null; }).filter(Boolean);
  }
  // Where a list card's Analyze comes back to: the page, the button's place on screen, the list's length.
  function pzaListRet(view, btn, focus){
    return { view, y:window.scrollY, top:btn.getBoundingClientRect().top, focus, limit: view==='puzzle-history' ? phLimit : 0 };
  }
  // Fetching first: the button says so and keeps the focus (it isn't disabled).
  function pzaBusy(btn, on){
    if(on){ btn.dataset.busy = '1'; btn.setAttribute('aria-busy', 'true'); btn.dataset.label = btn.textContent; btn.textContent = 'Loading\u2026'; return; }
    delete btn.dataset.busy; btn.removeAttribute('aria-busy');
    if(btn.dataset.label!=null){ btn.textContent = btn.dataset.label; delete btn.dataset.label; }
  }
  // Why it didn't open, under the card's buttons (gone with the next redraw).
  function pzaNote(btn, text){
    const main = btn && btn.closest('.saved-main');
    if(!main) return;
    let n = main.querySelector('.pza-note');
    if(!n){ n = spMake('div', 'saved-practice pza-note'); n.setAttribute('role', 'alert'); main.appendChild(n); }
    n.textContent = text;
  }
  document.getElementById('pz-analyze').addEventListener('click', ()=> pzaFromRound(false));
  // The board's back link goes back the same way while a puzzle is open
  // (capture phase: ahead of its own data-nav listener, which it then stops).
  (function(){
    const back = document.querySelector('#view-play-history .back-link');
    document.addEventListener('click', (e)=>{
      if(!back.contains(e.target) || !HV_STATE || !HV_STATE.game._puzzle) return;
      e.preventDefault();
      e.stopPropagation();
      pzaReturn();
    }, true);
  })();
  phRenderLeft();

