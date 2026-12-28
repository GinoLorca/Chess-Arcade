  /* ---- the card: "What do I miss when nothing is hanging?" (tag Weakness Detector; the user's shape A, 2026-12-01: ~/weakness-work/v4/
     BRIEF.md and its mock). A wide card right after "How often do I blunder?", following the Window and Speed chips. Your quiet misses
     (your moves that cost 5+ points while nothing was hanging) as positions, costliest first, each with the rule's reason in plain words;
     the five categories as filter chips in a fixed order, counts only (nothing is ranked: the evidence shows no category ahead). It reads
     only games whose review keeps the engine's lines (gevHasLines: a review since 2026-11-30, or one "Add best moves to older reviews"
     did); under WD_THIN of them it shows counts only, faint. Analytics never starts the engine for it. Never in Repertoire Lab (its
     player pages show no Analytics). Each game is read once a session (WD.c, by the review it read), off the page in a worker of its own
     (wdWk*), only while the card is unfolded ---- */
  var WD = { c:new Map(), job:null, cat:'', lim:0, jmd:null, io:null, iox:null };          // c: game id -> { E: the scores it read (gevOf), col, r: wdRules' answer or null }; lim: positions shown past the first ones (Show more); jmd: the model the reading serves; io, iox: the boards drawn as they come near the screen
  var WD_NAMES = { activity:'Piece activity', breaks:'Pawn breaks', king:'King safety', exchanges:'Exchanges', passed:'Passed pawns' };
  var WD_THIN = 20, WD_TRAIN = 10, WD_PAGE = 100;          // WD_PAGE: a long list shows this many more at a press (a few thousand boards at once would hold the page)
  var WD_RULE = {
    tac:'Your costly moves where something concrete happened: the move cost 15 points or more, the reply wins material, or material changes hands in the engine\u2019s lines (up to 10 half-moves). They aren\u2019t quiet misses, so they aren\u2019t counted above. The ?? blunders have their own card, How often do I blunder?, with its own rule.',
    open:'Your costly moves before the middlegame (Chess Arcade\u2019s phases) with no material changing hands: a matter for your opening prep, so they aren\u2019t counted above. Openings shows how your lines do.',
    activity:'The engine\u2019s move put a piece to work (more squares, a rook to an open or half-open file, your least active piece, the king in an endgame), and you played something else. Also: in a queenless ending you took your king to the wing.',
    breaks:'The engine\u2019s move was a pawn break: a pawn move that hits an enemy pawn (now or a move later), a pawn trade that opens the position, or a break your structure\u2019s card lists. Also: you pushed a pawn past its trade, or took a pawn too early.',
    king:'The engine castled, stepped your king away from their pawn storm, or took a pawn that hits your king\u2019s cover, and you didn\u2019t. Also: your pawn move in front of your king opened a line to it or gave their pawns a hook.',
    exchanges:'The engine\u2019s move was an even trade you passed up. Also: your own even trade (or queen trade) cost 5+ points, or you traded too early.',
    passed:'The engine\u2019s move pushed your passed pawn (in an endgame, your majority\u2019s pawn). Also: you pushed it off its protection into a blockade, or your move let their passed pawn run or made them a new one.',
    rest:'Several moves were fine there and yours wasn\u2019t one of them, or the engine\u2019s move fits none of the five ideas. They aren\u2019t counted above.'
  };
  // what a review keeps for the rules (gev*): { id, sans, ev, best, lines, two } or null (no lines kept: not read)
  function wdInputOf(g){
    const E = gevOf(g);
    if(!E || E.quick || !gevHasLines(g)) return null;
    const M = gevLines(E);
    if(!M) return null;
    const best = [], lines = new Map(), two = new Map();
    for(let p = 0; p <= E.n; p++) best.push(gevBest(g, p, true));
    M.m.forEach((x, p)=>{
      const L = gevLine(g, p);
      if(L) lines.set(p, L);
      const s = gevSecond(g, p);
      if(s && s.move) two.set(p, { u:s.move, s:s.s, top:s.best });
    });
    return { id:String(g.id), sans:gaToks(g), ev:E.s, best, lines, two };
  }
  // a game's moments for your side: wdRules' answer, null (none read: no lines), undefined (not read yet)
  function wdOf(g, col){ const E = gevOf(g), c = WD.c.get(String(g.id)); return E && c && c.E===E && c.col===col ? c.r : undefined; }
  function wdRead(g, col){
    const E = gevOf(g);
    let r = null;
    try{ const I = wdInputOf(g); r = I ? wdRules(I, col) : null; if(r && r.bad!=null) r = null; }catch(e){ r = null; }
    WD.c.set(String(g.id), { E, col, r });
    return r;
  }
  /* ---- the reading, off the page (2026-12-01, the card's review round): one game's rules take tens of milliseconds on a slow device
     and can't be cut in the middle, so they run in a Web Worker made from their own source text (the same functions and tables, so its
     answers are the page's to the letter: t_card checks both on 240 games). The page only gathers each game's input (wdInputOf: what
     the review keeps, already decoded) for a few games at a time, under WD_SLICE ms a slice, and keeps the answers (WD.c). A game the
     worker can't answer is read on the page; where no worker can be made, the page reads a game at a time as before. No engine, no
     storage, no requests: the worker reads what it is sent ---- */
  var WD_WK = { w:null, id:0, wait:new Map(), fly:new Set() };          // w: the worker (null: not made yet, false: none here); wait: batch id -> { L, fin, t }; fly: game ids sent
  var WD_SLICE = 8, WD_BATCH = 24;
  function wdWkSrc(){
    const F = [psPop, psMask, psSwap, psFlip, psForm, psTest, psCompile, psFindAt, psMatchAt, psReady, psCard, psName, psLib, gevNum, hpfMixScore,
      wdbStart, wdCo, wdSq, wdRank, wdDist, wdAtt, wdAttackers, wdHit, wdKing, wdCheck, wdPush, wdNull, wdPseudo, wdLegal, wdSame, wdIsLegal, wdUci, wdMv, wdEp,
      wdCap, wdCastle, wdGives, wdSan, wdParseSan, wdVarSan, wdFen, wdEpLegal, wdKey, wdRep, wdInsufficient, wdOver, wdPiece, wdPieces, wdBetween, wdPySet, wdF,
      wdWc, wdPw, wdSeeSq, wdSeeMove, wdMat, wdBestCap, wdThreatOf, wdForcing, wdRecap, wdLineRead, wdSwing, wdHasPromo, wdPlay, wdLineFull, wdPassed,
      wdPassers, wdLever, wdMob, wdOwnPawnOn, wdCandidate, wdTotMob, wdFrees, wdFlipSq, wdStruct, wdCardBreak, wdKingZone, wdPawnHits, wdLineHitsKing,
      wdCheckThrough, wdLineGoesFor, wdPushIn, wdShelter, wdQueensOn, wdNoQueens, wdCd, wdCd2, wdNearPawn, wdEven, wdSanLine, wdFileWord, wdHangBefore,
      wdStillHang, wdReplyThreat, wdPieceThreat, wdRealThreat, wdAnswers, wdTradedAnyway, wdStorm, wdHook, wdLaterLever, wdPremature, wdBForcing, wdBCat,
      wdPushStatic, wdPushedPast, wdYCat, wdStopTheirs, wdSharedIdea, wdOwnDecision, wdSameIdea, wdSharedTwo, wdKeptTension, wdLeverNow, wdKingWalk, wdDecide,
      wdPhases, wdRules];
    const V = { PS_RULES, PS_CARDS, PS_FILES, GEV_NONE, GEV_MATE, WD_P, WD_N, WD_B, WD_R, WD_Q, WD_K, WD_VAL, WD_NAME, WD_SYM, WD_FILES, WD_T,
      WD_MIN, WD_MAX, WD_OPEN, WD_CLEAR, WD_CLEAR_CP, WD_FLAT, WD_SH_PTS, WD_SH_CP, WD_Y, WD_BEHIND, WD_PLY, WD_H, WD_V4, WD_LINE, WD_PUSH, WD_KW, WD_QP, WD_ANY,
      WD_CATS, WD_WEAK };
    return '"use strict";\n'+Object.keys(V).map(k=> 'var '+k+' = '+JSON.stringify(V[k])+';').join('\n')+'\nvar PS_C = null, PS_BY = null, PS_LB = null;\n'
      +F.map(String).join('\n')+'\nself.onmessage = '+String(wdWkOn)+';\n';
  }
  // (in the worker) a batch: [{ k: the game's id, col, I: wdInputOf's }] -> [{ k, r: wdRules' answer or null, err }]
  function wdWkOn(e){
    const d = e.data || {}, out = [];
    (d.L || []).forEach(x=>{
      let r = null, err = '';
      try{ r = wdRules(x.I, x.col); if(r && r.bad!=null) r = null; }catch(er){ r = null; err = String((er && er.name) || 'Error')+': '+String((er && er.message) || er).slice(0, 160); }
      out.push({ k:x.k, r, err });
    });
    postMessage({ id:d.id, out });
  }
  function wdWorker(){
    if(WD_WK.w!==null) return WD_WK.w || null;
    let w = null;
    try{ w = new Worker(URL.createObjectURL(new Blob([wdWkSrc()], { type:'text/javascript' }))); }catch(e){ w = null; }
    if(!w){ WD_WK.w = false; return null; }
    w.onmessage = wdWkGot;
    w.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} wdWkDrop('error'); };
    WD_WK.w = w;
    return w;
  }
  // the worker can't be used (it failed, stalled, or missed a part of the rules): its batches go back to their jobs, read on the page
  function wdWkDrop(why){
    const w = WD_WK.w;
    WD_WK.w = false;
    try{ if(w) w.terminate(); }catch(e){}
    try{ console.warn('Weakness Detector: reading on the page ('+why+')'); }catch(e){}
    const B = Array.from(WD_WK.wait.values());
    WD_WK.wait.clear();
    B.forEach(b=>{ clearTimeout(b.t); b.L.forEach(x=> WD_WK.fly.delete(x.k)); b.fin(); });
  }
  // send a batch ([{ k, col, E, g, I }]); fin() runs once its answers are kept (or it came back unread)
  function wdWkPost(L, fin){
    const w = wdWorker();
    if(!w) return false;
    const id = ++WD_WK.id, b = { L, fin, t:0 };
    WD_WK.wait.set(id, b);
    L.forEach(x=> WD_WK.fly.add(x.k));
    try{ w.postMessage({ id, L:L.map(x=> ({ k:x.k, col:x.col, I:x.I })) }); }
    catch(e){ WD_WK.wait.delete(id); L.forEach(x=> WD_WK.fly.delete(x.k)); wdWkDrop('post'); return false; }
    b.t = setTimeout(()=>{ if(WD_WK.wait.get(id)===b) wdWkDrop('no answer'); }, 30000);
    return true;
  }
  function wdWkGot(e){
    const d = e.data || {}, b = WD_WK.wait.get(d.id);
    if(!b) return;
    WD_WK.wait.delete(d.id);
    clearTimeout(b.t);
    let miss = false;
    (d.out || []).forEach((o, i)=>{
      const x = b.L[i];
      if(!x || !o || o.k!==x.k) return;
      WD_WK.fly.delete(x.k);
      if(o.err){                                                  // (read on the page instead: its answer, whatever it is, is the page's)
        if(/^ReferenceError/.test(o.err)) miss = true;
        try{ console.warn('Weakness Detector worker: '+o.err); }catch(er){}
        if(gevOf(x.g)===x.E) wdRead(x.g, x.col);
        return;
      }
      WD.c.set(x.k, { E:x.E, col:x.col, r:o.r });
    });
    b.L.forEach(x=> WD_WK.fly.delete(x.k));
    if(miss) wdWkDrop('a part missing');
    b.fin();
  }
  // a reading job (the card's: owner WD; the Puzzles tab's: WDP): list() -> the games to read [{ g, col }] newest first; ok() whether it
  // may go on (else it stops, picked up again by the next draw); step() after each batch; fin(n) at the end (n: games read by it)
  function wdJob(owner, list, ok, step, fin){
    const job = owner.job = { t:0, n:0, wait:false };
    const tick = ()=>{
      if(owner.job!==job || job.wait) return;
      if(!ok()){ owner.job = null; return; }
      const t = performance.now(), B = [], useW = WD_WK.w!==false;
      let left = 0, fly = 0;
      for(const x of list()){
        const g = x.g, k = String(g.id);
        if(!gevHasLines(g) || wdOf(g, x.col)!==undefined) continue;
        if(WD_WK.fly.has(k)){ fly++; continue; }
        if(performance.now() - t > (useW ? WD_SLICE : 12) || B.length >= WD_BATCH){ left++; break; }
        if(!useW){ wdRead(g, x.col); job.n++; continue; }
        const E = gevOf(g);
        let I = null;
        try{ I = wdInputOf(g); }catch(e){ I = null; }
        if(!I){ WD.c.set(k, { E, col:x.col, r:null }); job.n++; continue; }
        B.push({ k, col:x.col, E, g, I });
      }
      if(B.length && wdWkPost(B, ()=>{ job.wait = false; job.n += B.length; if(owner.job!==job) return; if(step) try{ step(); }catch(e){} job.t = setTimeout(tick, 0); })){ job.wait = true; return; }
      if(B.length){ job.t = setTimeout(tick, 0); return; }          // (no worker after all: read on the page from the next slice)
      if(left || fly){ job.t = setTimeout(tick, fly && !left ? 60 : 30); return; }          // (a batch another job sent is still out: wait for it)
      owner.job = null;
      fin(job.n);
    };
    job.t = setTimeout(tick, 0);
  }
  function wdCol(e){ return e.color==='black' ? 1 : 0; }
  // the window's numbers (gaModel): md.wd = { lined, own, added, wait, items: your moments [{ m, e }], n, games, pts, tac, open, rest, cats } or null
  function gaModelWd(md){
    md.wd = null;
    if(hrRl()) return;
    const K = { W:md.W.length, lined:0, own:0, added:0, wait:0, items:[], cats:{} };
    md.W.forEach(e=>{
      const g = e.g;
      if(!gevHasLines(g)) return;
      const r = wdOf(g, wdCol(e));
      if(r===undefined){ K.wait++; return; }
      if(!r) return;
      K.lined++;
      if(gevLineSrc(g)==='review') K.own++; else K.added++;
      r.moments.forEach(m=> K.items.push({ m, e }));
    });
    const by = (a, b)=> b.m.pts - a.m.pts || b.e.at - a.e.at || a.m.p - b.m.p, gs = (L)=> new Set(L.map(x=> x.e.g.id)).size, sum = (L)=> L.reduce((s, x)=> s + x.m.loss, 0);          // (the points each position shows, to 0.1)
    K.quiet = K.items.filter(x=> WD_CATS.indexOf(x.m.label) >= 0).sort(by);
    K.tac = K.items.filter(x=> x.m.label==='tactical').sort(by);
    K.open = K.items.filter(x=> x.m.label==='opening').sort(by);
    K.rest = K.items.filter(x=> x.m.label==='several good moves' || x.m.label==='no category').sort(by);
    K.n = K.quiet.length; K.games = gs(K.quiet); K.pts = sum(K.quiet);
    WD_CATS.forEach(k=>{ const L = K.quiet.filter(x=> x.m.label===k); K.cats[k] = { n:L.length, games:gs(L), pts:sum(L), list:L }; });
    K.restGames = gs(K.rest); K.restPts = sum(K.rest);
    K.tacGames = gs(K.tac); K.tacPts = sum(K.tac); K.openGames = gs(K.open); K.openPts = sum(K.open);
    md.wd = K;
    if(K.wait) wdKick(md);
  }
  // a list the card opens (a chip, the not-sorted ones, the tactical ones, the opening ones): { L, n, games, pts } or null
  function wdView(K, cat){
    if(!cat) return { L:K.quiet, n:K.n, games:K.games, pts:K.pts };
    if(cat==='rest') return { L:K.rest, n:K.rest.length, games:K.restGames, pts:K.restPts };
    if(cat==='tac') return { L:K.tac, n:K.tac.length, games:K.tacGames, pts:K.tacPts };
    if(cat==='open') return { L:K.open, n:K.open.length, games:K.openGames, pts:K.openPts };
    const c = K.cats[cat];
    return c ? { L:c.list, n:c.n, games:c.games, pts:c.pts } : null;
  }
  // the reading: the window's games newest first, off the page (wdJob) while Analytics is on screen with the card unfolded (picked up
  // again by its next draw, or by unfolding it); the count on the card follows; at the end the card is drawn again in place
  function wdReadOk(){ return currentView==='history' && gaOn() && !bfOn() && !olBusy() && !gaFolded('ga-wd'); }
  function wdKick(md){
    if(!md) return;
    WD.jmd = md;                                                       // (the newest model the reading serves)
    if(WD.job || !wdReadOk()) return;
    let at = null, L = [];
    const list = ()=>{ const M = WD.jmd; if(M!==at){ at = M; L = M.W.slice().sort((a, b)=> b.at - a.at).map(e=> ({ g:e.g, col:wdCol(e) })); } return L; };
    wdJob(WD, list, wdReadOk, wdProgress, wdDone);
  }
  // the card's "Reading N of M games" as the answers come in (its words only: nothing else moves); folded, what is read so far
  function wdCounts(M){
    let n = 0, all = 0;
    M.W.forEach(e=>{ if(!gevHasLines(e.g)) return; all++; if(wdOf(e.g, wdCol(e))!==undefined) n++; });
    return { n, all };
  }
  function wdReadingW(M){
    const c = wdCounts(M), N = (v)=> Number(v).toLocaleString('en-US');
    return gaFolded('ga-wd') ? 'Unfold this card to read your reviews: '+N(c.n)+' of '+ghoN(c.all, 'game')+' read so far.' : 'Reading '+N(c.n)+' of '+ghoN(c.all, 'game')+'\u2026';
  }
  function wdProgress(){
    const el = document.querySelector('#ga-wd .ga-reading'), M = GA.model && GA.model.wd ? GA.model : WD.jmd;
    if(el && M) el.textContent = wdReadingW(M);
  }
  // the card folded (f) or unfolded while it still has reviews to read: unfolded, the reading goes on; folded, it stops and says so
  function wdFoldNews(f){
    const M = GA.model;
    if(!M || !M.wd || !M.wd.wait) return;
    if(!f) wdKick(M);
    wdProgress();
  }
  function wdDone(){
    if(GA.pm && GA.pm!==GA.model && GA.pm.wd && GA.pm.wd.wait) gaModelWd(GA.pm);          // (a model computed and not drawn yet: up to date when it is)
    const M = GA.model;
    if(!M || !M.wd || !M.wd.wait) return;
    const fa = document.activeElement, fid = fa && fa.closest && fa.closest('#ga-wd') && fa.dataset ? fa.dataset.fid || '' : '';
    gaModelWd(M);
    gaDrawOne(M, 'ga-wd');
    wdRefocus(fid);
  }
  function wdRefocus(fid){
    if(!fid) return;
    const el = Array.from(document.querySelectorAll('#ga-wd [data-fid]')).find(x=> x.dataset.fid===fid);
    if(el && el!==document.activeElement) try{ el.focus({ preventScroll:true }); }catch(e){}
  }
  // a move as the card names it: 21...f6
  function wdMoveName(ply, san){ const n = Math.ceil(ply / 2); return n+(ply % 2 ? '.' : '...')+san; }
  function wdScore(cp){ const v = Math.abs(cp) < 5 ? 0 : cp / 100; return (v > 0 ? '+' : v < 0 ? '\u2212' : '')+Math.abs(v).toFixed(1); }
  // the rule's reason in one line of plain words (from its detail: lines and asides left out)
  function wdReason(m){
    const cut = (t)=> String(t || '').replace(/ \((?!it )[^()]*(?:\([^()]*\)[^()]*)*\)/g, '').replace(/\s+/g, ' ').trim();
    const cap = (t)=> t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
    const bare = (s)=> String(s || '').replace(/^\d+\.(\.\.)?/, '');
    const d = m.detail || '';
    if(m.label==='tactical'){                                          // (the rule's own words, asides and lines left out)
      if(m.kind==='big') return 'Blunder size: your move cost 15 points or more.';
      const w = cut(m.why).replace(/'/g, '\u2019');
      return w ? w.replace(/\.?$/, '.') : 'Material changes hands in the engine\u2019s lines: concrete, not a quiet plan.';
    }
    if(m.label==='opening') return 'In the opening, with no material changing hands: a matter for your prep.';
    if(WD_CATS.indexOf(m.label) < 0){
      if(m.label==='several good moves') return m.kind==='unstable' ? 'The engine\u2019s two searches disagree on whether your move was costly.' : 'Several moves were fine here, and yours wasn\u2019t one of them.';
      if(m.kind==='kingwalk') return 'Your king walked into checks: forcing play, not a quiet plan.';
      if(m.kind==='check' || m.kind==='attack') return 'The engine\u2019s move starts forcing play against their king.';
      if(m.kind==='threat') return 'The engine\u2019s move threatens to win material: its point is concrete.';
      if(m.kind==='short') return 'A line is too short to check that nothing was hanging.';
      return 'The engine\u2019s move fits none of the five ideas, and neither does yours.';
    }
    if(m.source==='engine' && /^it /.test(d)) return bare(m.best)+' '+cut(d.slice(3))+'.';
    if(m.kind==='both'){
      let x = /^the engine's (\S+) and its second choice (\S+) both carry it: it (.*?)(?:; .*)?$/.exec(d);
      if(x) return 'Both top moves, '+x[1]+' and '+x[2]+', share the idea: '+x[1]+' '+cut(x[3])+'.';
      x = /^the engine's second choice (\S+) \(it (.*)\) is also its line's next move for you/.exec(d);
      if(x) return 'Its second choice '+x[1]+' '+cut(x[2])+', and the engine\u2019s line plays it next.';
    }
    if(m.source==='shared'){ const x = d.replace(/, and the engine's line after your move plays it too \([^()]*\)$/, ''); return bare(m.best)+' '+cut(x.replace(/^it /, ''))+'; the engine\u2019s line still plays it after your move.'; }
    return cap(cut(d))+'.';
  }
  function wdChips(m){
    const out = [];
    if(m.clear===true) out.push('One clear move');
    if(m.source==='yours') out.push('Read from your move');
    else if(m.source==='both' || m.source==='shared') out.push('Shared idea');
    else if(m.source==='theirs') out.push('Their plan');
    if(m.struct && psName(m.struct)) out.push(psName(m.struct));
    return out;
  }
  // one position: the board from your side (filled when it comes near the screen), what each side played, the reason, the actions (a
  // tactical or opening one only opens the review: Find the plan's positions are the quiet misses and the not-sorted ones)
  function wdItem(x, i, set){
    const m = x.m, e = x.e, g = e.g, cat = WD_CATS.indexOf(m.label) >= 0 ? m.label : 'rest', P = ghPlayers(g, ghMe()), con = m.label==='tactical' || m.label==='opening';
    const box = ghEl('div', 'wd-m wd-c-'+cat), fid = 'wd|'+g.id+'|'+m.ply;
    box.dataset.gid = String(g.id); box.dataset.ply = String(m.ply);
    const bd = ghEl('div', 'wd-bd');
    bd.dataset.fen = m.fen; bd.dataset.bu = m.bu; bd.dataset.pu = m.pu; bd.dataset.flip = m.color==='b' ? '1' : '';
    bd.dataset.lab = 'The position before your move: the engine\u2019s move '+wdMoveName(m.ply, m.best)+', yours (dashed) '+wdMoveName(m.ply, m.played);
    box.appendChild(bd);
    const t = ghEl('div', 'wd-mt'), c = ghEl('span', 'wd-cat');
    c.appendChild(ghEl('i', 'wd-sw'));
    c.appendChild(document.createTextNode(m.label==='tactical' ? 'Tactical' : m.label==='opening' ? 'In the opening' : cat==='rest' ? (m.label==='several good moves' ? 'Several moves were fine' : 'No idea fit') : WD_NAMES[cat]));
    t.appendChild(c);
    t.appendChild(ghEl('span', 'wd-when', 'vs '+ghOppName(P.opp)+' \u00b7 '+ctDay(e.at)+' \u00b7 '+(m.phase==='e' ? 'endgame' : m.phase==='o' ? 'opening' : 'middlegame')));
    const row = (k, w, mv)=>{ const s = ghEl('span', 'wd-mv'), key = ghEl('span', 'wd-k'); key.appendChild(ghEl('i', k)); key.appendChild(document.createTextNode(w+':')); s.appendChild(key); s.appendChild(document.createTextNode(' ')); s.appendChild(ghEl('b', '', mv)); return s; };
    t.appendChild(row('', 'Engine', wdMoveName(m.ply, m.best)));
    t.appendChild(row('is-you', 'You', wdMoveName(m.ply, m.played)));
    t.appendChild(ghEl('span', 'wd-when wd-sc', wdScore(m.before)+' \u2192 '+wdScore(m.after)+' \u00b7 '+m.loss.toFixed(1)+' points'));
    t.appendChild(ghEl('span', 'wd-why', wdReason(m)));
    const ch = wdChips(m);
    if(ch.length){ const cw = ghEl('div', 'wd-chips'); ch.forEach(w=> cw.appendChild(ghEl('span', 'ct-chip', w))); t.appendChild(cw); }
    const acts = ghEl('div', 'wd-acts'), o = gaBtn('ga-b', 'Open the review', 'wdopen', fid+'|open'), tr = gaBtn('ga-b', 'Try it', 'wdtry', fid+'|try');
    o.dataset.gid = String(g.id); o.dataset.ply = String(m.ply);
    o.setAttribute('aria-label', 'Open the review at '+wdMoveName(m.ply, m.played)+' vs '+ghOppName(P.opp)+', the engine\u2019s moves hidden');
    tr.dataset.i = String(i); tr.dataset.set = set;
    tr.setAttribute('aria-label', 'Try the position before '+wdMoveName(m.ply, m.played)+' as a Find the plan puzzle');
    acts.appendChild(o);
    if(!con) acts.appendChild(tr);
    t.appendChild(acts);
    box.appendChild(t);
    return box;
  }
  // the boards: drawn when the card is on the page (the colors are the card's own, so they follow the skin and day or night); the first
  // WD_EAGER at once, the rest of a long list as they come near the screen. The engine's arrow has a halo (the arrow profiles' rule:
  // light around the day colors, dark around the night ones), so it reads on any board's squares
  var WD_EAGER = 24;
  function wdBoard(bd){
    if(bd.firstChild) return;
    let mb = null;
    try{ mb = nbMiniBoard({ fen:bd.dataset.fen, flip:!!bd.dataset.flip, arrows:[], squares:[], label:'', ply:null, line:null, extra:[] }); }catch(e){ return; }
    const svg = mb.querySelector('svg.nb-board-svg'), flip = !!bd.dataset.flip;
    const at = (s)=>{ const c = 'abcdefgh'.indexOf(s.charAt(0)), r = Number(s.charAt(1)) - 1; return { x:(flip ? 7 - c : c) + 0.5, y:(flip ? r : 7 - r) + 0.5, r, c }; };
    [[bd.dataset.pu, 'wd-ar-you'], [bd.dataset.bu, 'wd-ar-eng']].forEach(([u, cls])=>{
      if(!svg || !u || u.length < 4) return;
      const A = at(u.slice(0, 2)), Z = at(u.slice(2, 4)), sh = annoArrowShape(A.x, A.y, Z.x, Z.y, Z.r - A.r, Z.c - A.c, 1), eng = cls==='wd-ar-eng';
      if(!sh) return;
      const gr = annoArrowG(sh, 'currentColor', { shaft:eng ? ARROW_SHAFT : ARROW_SHAFT*0.6, halo:eng ? 'rgba(255,255,255,.6)' : null, haloShaft:ARROW_SHAFT + 0.1, haloHead:0.1, op:eng ? annoArrowOp('#000000') : '0.8', units:true });
      gr.setAttribute('class', cls);
      svg.appendChild(gr);
    });
    mb.setAttribute('aria-label', bd.dataset.lab || '');
    bd.appendChild(mb);
  }
  function wdFill(root){
    const IO = typeof IntersectionObserver!=='undefined';
    if(IO && !WD.io){ WD.io = new IntersectionObserver((es)=> es.forEach(x=>{ if(x.isIntersecting){ WD.io.unobserve(x.target); WD.iox.delete(x.target); wdBoard(x.target); } }), { rootMargin:'600px 0px' }); WD.iox = new Set(); }
    if(IO) WD.iox.forEach(bd=>{ if(!bd.isConnected){ WD.io.unobserve(bd); WD.iox.delete(bd); } });          // (a card drawn again: the old one's boards)
    root.querySelectorAll('.wd-bd').forEach((bd, i)=>{
      if(bd.firstChild || (IO && WD.iox.has(bd))) return;
      if(!IO || i < WD_EAGER) wdBoard(bd);
      else { WD.iox.add(bd); WD.io.observe(bd); }
    });
  }
  function gaDrawWd(md, frag){
    const K = md.wd;
    if(!K || hrRl()) return;
    try{ trLoad(); }catch(e){}          // (Train it, stage 2) its records read, so Try it and Train: Find the plan judge a board with one from it (R2, trFtp)
    const c = gaCard('ga-wd', 'What do I miss when nothing is hanging?', 'Weakness Detector', true), N = (v)=> Number(v).toLocaleString('en-US');
    const top = ghEl('div', 'ga-num wd-top');
    c.appendChild(top);
    if(K.wait){
      wdKick(md);
      top.appendChild(ghEl('p', 'ct-vs ga-reading', wdReadingW(md)));
      gaX(c); frag.appendChild(c); return;
    }
    const thin = K.lined < WD_THIN, all = K.lined===md.W.length, base = all ? 'your last '+ghoN(K.lined, 'game') : 'the '+ghoN(K.lined, 'game')+' checked';
    if(!K.lined){
      top.appendChild(ghEl('p', 'ga-say', md.W.length ? 'None of these '+ghoN(md.W.length, 'game')+' has what this card reads yet: a review that keeps the engine\u2019s lines where a move cost 5 points or more. Reviews keep them since November 30; Add best moves to older reviews (Settings, on a Mac) adds them to older ones.' : 'No games here.'));
      gaX(c); frag.appendChild(c); return;
    }
    let cat = WD.cat;
    if(cat){ const v = wdView(K, cat); if(!v || !v.n) cat = ''; }
    // a count of your tactical moves: opens them (costliest first, each with its reason), pressed again back to the quiet misses
    const tacB = (words, fid, lab)=>{
      const b = gaBtn('ga-b', words, 'wdcat', fid);
      b.dataset.cat = 'tac'; b.setAttribute('aria-pressed', cat==='tac' ? 'true' : 'false'); b.setAttribute('aria-label', lab);
      if(!K.tac.length){ b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      return b;
    };
    if(thin){
      c.classList.add('wd-thin');
      top.appendChild(ghEl('p', 'ga-say', 'Only '+N(K.lined)+' of '+ghoN(md.W.length, 'game')+' here '+(K.lined===1 ? 'has' : 'have')+' what this card reads: a review that keeps the engine\u2019s lines where a move cost 5 points or more. '+WD_THIN+' or more make its numbers worth reading; Add best moves to older reviews (Settings, on a Mac) adds the lines to older reviews.'));
      const p = ghEl('p', 'ct-vs wd-thinc');
      p.appendChild(document.createTextNode('In '+(K.lined===1 ? 'that game' : 'those '+N(K.lined))+': '+N(K.n)+' quiet miss'+(K.n===1 ? '' : 'es')+', '));
      p.appendChild(tacB(N(K.tac.length)+' tactical', 'wd|tac', K.tac.length+' tactical: show them'));
      p.appendChild(document.createTextNode('.'));
      top.appendChild(p);
    } else if(K.n){
      const big = gaBtn('ct-big ga-big ga-b wd-big', N(K.n), 'wdcat', 'wd|big');
      big.dataset.cat = ''; big.setAttribute('aria-label', K.n+' quiet misses: show them all');
      top.appendChild(big);
      const w = ghEl('div', '');
      w.appendChild(ghEl('span', 'ct-what', 'quiet misses: about one every '+N(Math.max(1, Math.round(K.lined / K.n)))+' game'+(Math.round(K.lined / K.n)===1 ? '' : 's')));
      w.appendChild(ghEl('br'));
      w.appendChild(ghEl('span', 'ct-vs', 'in '+N(K.games)+' of '+base+', '+N(Math.round(K.pts))+' points of winning chances'));
      top.appendChild(w);
    } else {
      const z = ghEl('span', 'ct-big ga-big', '0'); top.appendChild(z);
      top.appendChild(ghEl('span', 'ct-what', 'quiet misses in '+base));
    }
    if(!thin){
      const say = ghEl('p', 'ga-say is-bold');
      say.appendChild(document.createTextNode('In the same '+ghoN(K.lined, 'game')+', '));
      say.appendChild(tacB(N(K.tac.length), 'wd|tac', K.tac.length+' of your costly moves were tactical: show them'));
      say.appendChild(document.createTextNode(' of your costly moves were tactical'+(K.n && K.tac.length >= 2*K.n ? ': '+N(Math.round(K.tac.length / K.n))+' times as many.' : '.')));
      c.appendChild(say);
    }
    const x = gaX(c);
    // the categories: filter chips in a fixed order, counts only
    const fs = ghEl('div', 'wd-fs');
    fs.setAttribute('role', 'group'); fs.setAttribute('aria-label', 'Show quiet misses by idea');
    const chip = (k, w, n)=>{
      const b = gaBtn('wd-f'+(k ? ' wd-c-'+k : ' is-all')+(cat===k ? ' is-on' : ''), '', 'wdcat', 'wd|cat|'+(k || 'all'));
      b.dataset.cat = k; b.setAttribute('aria-pressed', cat===k ? 'true' : 'false');
      if(k) b.appendChild(ghEl('i', 'wd-sw'));
      b.appendChild(document.createTextNode(w+' ')); b.appendChild(ghEl('b', '', N(n)));
      b.setAttribute('aria-label', w+' '+n);
      if(!n && k){ b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      fs.appendChild(b);
    };
    chip('', 'All', K.n);
    WD_CATS.forEach(k=> chip(k, WD_NAMES[k], K.cats[k].n));
    x.appendChild(fs);
    const quiet = !cat || WD_CATS.indexOf(cat) >= 0, V = wdView(K, cat), L = V.L, o = ghEl('div', 'wd-open'+(cat ? ' wd-c-'+(quiet ? cat : 'rest') : ''));
    if(cat){
      const oh = ghEl('h4', 'wd-oh');
      oh.appendChild(ghEl('i', 'wd-sw'));
      oh.appendChild(document.createTextNode((cat==='rest' ? 'Not sorted' : cat==='tac' ? 'Tactical' : cat==='open' ? 'In the opening' : WD_NAMES[cat])+' \u00b7 '+N(V.n)+' in '+ghoN(V.games, 'game')+' \u00b7 '+N(Math.round(V.pts))+' points'));
      o.appendChild(oh);
      o.appendChild(ghEl('p', 'wd-rule', WD_RULE[cat]));
    }
    if(L.length){
      o.appendChild(ghEl('p', 'wd-note', quiet ? 'The costliest first. Each label is read by a rule from the engine\u2019s move and yours, so check it on the board.' : 'The costliest first.'));
      const first = gaPhone() ? 3 : 6, show = Math.min(L.length, first + WD.lim), grid = ghEl('div', 'wd-grid'), set = cat || 'all';
      L.slice(0, show).forEach((it, i)=> grid.appendChild(wdItem(it, i, set)));
      o.appendChild(grid);
      if(L.length > show){
        const more = gaBtn('ga-b wd-more', L.length - show <= WD_PAGE ? 'Show all '+N(L.length) : 'Show '+WD_PAGE+' more of '+N(L.length), 'wdall', 'wd|all');
        more.dataset.more = 'more'; o.appendChild(more);
      } else if(show > first){ const less = gaBtn('ga-b wd-more', 'Show fewer', 'wdall', 'wd|all'); less.dataset.more = 'less'; o.appendChild(less); }
    } else o.appendChild(ghEl('p', 'wd-note', thin ? 'No quiet misses in these games yet.' : 'No quiet misses here.'));
    x.appendChild(o);
    // not in this list, each a way to its own moments (the counts), with the cards and tabs that have more on them (the names)
    const also = ghEl('p', 'wd-also');
    also.appendChild(ghEl('span', 'wd-ai', quiet ? 'Not in this list: ' : 'Not counted as quiet misses: '));
    const it = (parts, sep)=>{ if(sep) also.appendChild(ghEl('span', 'wd-sep', ' \u00b7 ')); const s = ghEl('span', 'wd-ai'); parts.forEach(p=> s.appendChild(typeof p==='string' ? document.createTextNode(p) : p)); also.appendChild(s); };
    const lnk = (w, act, fid, lab)=>{ const b = gaBtn('ga-b', w, act, fid); b.setAttribute('aria-label', lab); return b; };
    it([tacB(N(K.tac.length)+' tactical', 'wd|also|tac', K.tac.length+' tactical: show them'), ' (', lnk('How often do I blunder?', 'wdblu', 'wd|also|blu', 'How often do I blunder? (the ?? blunders, a card of its own)'), ')'], false);
    const b2 = gaBtn('ga-b', N(K.open.length)+' in the opening', 'wdcat', 'wd|also|open');
    b2.dataset.cat = 'open'; b2.setAttribute('aria-pressed', cat==='open' ? 'true' : 'false'); b2.setAttribute('aria-label', K.open.length+' in the opening: show them');
    if(!K.open.length){ b2.disabled = true; b2.setAttribute('aria-disabled', 'true'); }
    it([b2, ' (', lnk('Openings', 'wdopn', 'wd|also|opn', 'Openings (the Openings tab)'), ')'], true);
    const b3 = gaBtn('ga-b', N(K.rest.length)+' where several moves were fine or no idea fit', 'wdcat', 'wd|also|rest');
    b3.dataset.cat = 'rest'; b3.setAttribute('aria-pressed', cat==='rest' ? 'true' : 'false');
    if(!K.rest.length){ b3.disabled = true; b3.setAttribute('aria-disabled', 'true'); }
    it([b3], true);
    x.appendChild(also);
    const tr = ghEl('div', 'wd-train'), tb = gaBtn('btn wd-tbtn', 'Train: Find the plan', 'wdtrain', 'wd|train'), pool = quiet ? L : K.quiet;
    tb.dataset.set = cat && quiet ? cat : 'all';
    if(!pool.length){ tb.disabled = true; tb.setAttribute('aria-disabled', 'true'); }
    tr.appendChild(tb);
    tr.appendChild(ghEl('span', '', WD_TRAIN+' at a time from '+(cat && quiet ? 'these '+N(pool.length) : 'your '+N(pool.length))+' position'+(pool.length===1 ? '' : 's')+'; the idea stays hidden until you answer. Game History \u2192 Puzzles.'));
    const live = ghEl('span', 'wd-live'); live.id = 'wd-live'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
    tr.appendChild(live);
    x.appendChild(tr);
    gaSrc(x, 'This card counts your quiet slips: moves that cost 5 points of winning chances or more (like 60% to 55%), after the opening, not in check, with the game still open (the best move within \u00b14.00). Tactical slips are left out: 15 points or more, or the reply wins material, or material changes hands in the engine\u2019s lines. The ?? blunders are in How often do I blunder? instead. A label comes from one clearly best engine move, an idea the engine\u2019s top moves share, or your own move. Reviews read: '
      +ghoN(K.lined, 'game')+' whose review keeps the engine\u2019s lines (Stockfish 16, depth 15): '+N(K.own)+' with the review\u2019s own, '+N(K.added)+' added by Add best moves to older reviews'+(md.W.length > K.lined ? '; the other '+N(md.W.length - K.lined)+' aren\u2019t read' : '')+'. Rules v6, checked on 240 of your games.');
    frag.appendChild(c);
  }
  // what a position is for "Try it" and "Train": the set the next step (Find the plan, Game History -> Puzzles) opens
  function wdSet(name){
    const K = GA.model && GA.model.wd;
    if(!K) return [];
    const L = name==='all' ? K.quiet : name==='rest' ? K.rest : K.cats[name] ? K.cats[name].list : [];
    return L.map(x=> ({ id:String(x.e.g.id), ply:x.m.ply, p:x.m.p, fen:x.m.fen, me:x.m.color, best:x.m.bu, played:x.m.pu, cat:x.m.label, pts:x.m.pts, clear:x.m.clear, m:x.m, g:x.e.g }));
  }
  // Find the plan (wdpOpen, with the Puzzles tab's kind 'plan' further down): Try it opens set's position i, Train (i -1) the set
  GA_ACTS.wdcat = (b)=>{
    const k = b.dataset.cat || '';
    WD.cat = WD.cat===k && k ? '' : k; WD.lim = 0;
    const fid = b.dataset.fid || '';
    if(GA.model) gaDrawOne(GA.model, 'ga-wd');
    wdRefocus(fid==='wd|big' || fid==='wd|also|rest' ? 'wd|cat|'+(WD_CATS.indexOf(WD.cat) >= 0 ? WD.cat : 'all') : fid);
  };
  // Show all N (or the next WD_PAGE of a long list), Show fewer; the keyboard on the first new position
  GA_ACTS.wdall = (b)=>{
    const n = document.querySelectorAll('#ga-wd .wd-m').length, more = b.dataset.more==='more';
    WD.lim = more ? WD.lim + WD_PAGE : 0;
    if(GA.model) gaDrawOne(GA.model, 'ga-wd');
    const m = more ? document.querySelectorAll('#ga-wd .wd-m')[n] : null, a = m ? m.querySelector('.wd-acts .ga-b') : null;
    if(a) try{ a.focus({ preventScroll:true }); }catch(e){}
    else wdRefocus('wd|all');
  };
  GA_ACTS.wdblu = ()=> gaOutGo('ga-blu');
  GA_ACTS.wdopn = (b)=> gaToOpenings('gho-white', b.dataset.fid);
  GA_ACTS.wdopen = (b)=>{
    const K = GA.model && GA.model.wd, x = K ? K.items.find(y=> String(y.e.g.id)===b.dataset.gid && String(y.m.ply)===b.dataset.ply) : null;
    if(!x) return;
    GA.back = { y:window.scrollY, fid:b.dataset.fid };
    GA.y = null;
    ghOpenGame(x.e.g, { at:{ ply:x.m.p }, mate:{ ply:x.m.p + 1, n:0, src:'r', kind:'wd', say:'Your move here cost '+x.m.loss.toFixed(1)+' points' } });
  };
  GA_ACTS.wdtry = (b)=> wdpOpen(wdSet(b.dataset.set || 'all'), Number(b.dataset.i) || 0, b.dataset.fid);
  GA_ACTS.wdtrain = (b)=> wdpOpen(wdSet(b.dataset.set || 'all'), -1, b.dataset.fid);         // the chip's set: up to WD_TRAIN, one clear move first
  // the chips row: Left / Right (Home / End) move and press, as the other chip rows (an iPad's Magic Keyboard too)
  (function wdWire(){
    const sec = document.getElementById('ga');
    if(!sec) return;
    sec.addEventListener('keydown', (e)=>{
      const row = e.target.closest && e.target.closest('#ga-wd .wd-fs');
      if(!row || e.altKey || e.ctrlKey || e.metaKey) return;
      const tabs = Array.from(row.querySelectorAll('.wd-f:not([disabled])')), i = tabs.indexOf(document.activeElement);
      if(i < 0) return;
      const j = e.key==='ArrowRight' ? (i + 1) % tabs.length : e.key==='ArrowLeft' ? (i + tabs.length - 1) % tabs.length : e.key==='Home' ? 0 : e.key==='End' ? tabs.length - 1 : -1;
      if(j < 0) return;
      e.preventDefault();
      tabs[j].focus();
      tabs[j].click();
    });
    // the boards once the card is on the page (a draw in place, or the whole tab)
    try{ new MutationObserver(()=>{ const c = document.getElementById('ga-wd'); if(c && c.querySelector('.wd-bd:empty')) wdFill(c); }).observe(document.getElementById('ga-body') || sec, { childList:true }); }catch(e){}
  })();
  GA_DRAW_CARDS.splice(GA_DRAW_CARDS.findIndex(y=> y[0]==='ga-blu') + 1, 0, ['ga-wd', gaDrawWd]);       // the wide card right after How often do I blunder?
