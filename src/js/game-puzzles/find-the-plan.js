  /* ---- Find the plan (2026-12-01; the Weakness Detector's exercise, ~/weakness-work/DESIGN.md section 7, the user's shape A): a kind
     of Puzzles from your games of its own, 'plan', beside the others in Game History -> Puzzles. Its positions are your quiet misses:
     the moments the Weakness Detector's rules (wdRules) sort into one of the five ideas, read from the reviews that keep the engine's
     lines (the card's own reading, WD.c, a few milliseconds at a time while the tab or Analytics is on screen), never stored: each
     visit reads them again, so a better rule later sorts every one again with nothing to search. Nothing on the board names the idea
     before you answer ("Your positions . 3 of 10", "Black to move. What is the plan?"). The engine's move is right at once; your game
     move is wrong at once (it cost 5 points or more); any other move is checked by Stockfish 16 on this device, started by that move:
     the engine's move and yours searched together from the same position (MultiPV 2 over just those two, GZ_NODES.one nodes, a fresh
     hash; a close answer searched again at WDP_DEEP), and yours is right within 0.25 of the engine's (a mate for you is right, missing the engine's mate is not). After the
     answer: the engine's move, what you played in the game (the score before -> after, the points), the idea's chip in its color, the
     rule's reason, and in a named structure the card's own words for that break, with the way to the structure's page (and to its
     Plans, the Plan Explorer, where the page has them). Results go where the other kinds' go (gzRecord: GZ.A under 'w:' + the
     position's fen4, the ladder, IndexedDB on this device only; nothing to Lichess, Saved Puzzles, Puzzle History, notes or reviews).
     A position answered right twice (two clean first tries) leaves the set; a set is up to 10 not yet right twice, one clear move
     first, then the costliest. From Analytics' card: Try it (that position, then the next ones of its list) and Train: Find the plan
     (the set of the chip pressed), back to the card. In the tab a position another kind lists stays with that kind ---- */
  var WDP = { last:null, P:new Map(), seen:new Map(), prev:new Map(), job:null, boot:null };
  var WDP_NEAR = 25;                                                  // centipawns: right within 0.25 of the engine's move
  GZ_KW.plan = 'Find the plan';
  function wdpKey(fen){ return 'w:'+String(fen || '').split(' ').slice(0, 4).join(' '); }
  // the move before position p, as UCI (the card's mini board lights it), by the rules' own board; kept for the visit
  function wdpPrev(g, p){
    const k = String(g.id)+'|'+p;
    if(WDP.prev.has(k)) return WDP.prev.get(k);
    const sans = gaToks(g);
    let b = wdbStart(), u = '';
    for(let i = 0; i < p && i < sans.length; i++){ const m = wdParseSan(b, sans[i]); if(!m){ u = ''; break; } u = wdUci(m); b = wdPush(b, m); }
    if(WDP.prev.size > 3000) WDP.prev.clear();
    WDP.prev.set(k, u);
    return u;
  }
  // a moment's game entry, in the shape the tab's cards and the board read (gzCardFacts'), with the moment itself (wd)
  function wdpGame(m, g, u){
    const toks = gaToks(g), p = m.p, me = m.color==='b' ? 'b' : 'w';
    return Object.assign({ id:String(g.id), q:p, san:toks[p] || m.played, toks:toks.slice(0, p).join(' '), gm:m.pu, pm:wdpPrev(g, p), src:'r', res:ghGameResult(g, u), fl:'', len:toks.length },
      gzCardFacts(g, me, p, u), { ph:m.phase==='e' ? 'e' : 'm', u:String(u || '').toLowerCase(), ab:gevLineSrc(g)==='added' ? 1 : 0, wd:m });
  }
  // a quiet miss as a puzzle item (by its position: the same position in another game is the same item, its games newest first)
  function wdpItem(m, g, u){
    if(!m || typeof m.fen!=='string' || !m.bu || !(m.p > 0)) return null;
    const f = wdpKey(m.fen), id = String(g.id), old = WDP.P.get(f);
    if(old){ const G0 = old.games.find(G=> G.id===id && G.q===m.p); if(G0 && G0.wd===m) return old; }
    const G = wdpGame(m, g, u), w = (v)=> hrEncScore({ type:'cp', value:m.color==='b' ? -v : v });
    const games = (old ? old.games.filter(x=> !(x.id===id && x.q===m.p)) : []).concat([G]).sort((a, b)=> (b.at - a.at) || (a.q - b.q));
    const it = { f, kind:'plan', fen:m.fen, line:[m.bu], ok:[], sc:[w(m.before), '', w(m.after), w(m.before)], games };
    WDP.P.set(f, it);
    return it;
  }
  // a position another kind lists (the tab's one position, one kind: the older kinds first)
  function wdpHeld(it){
    const f4 = String(it.f).slice(2), o = GZ.P.get(f4);
    if(o && GZ_KW[o.kind] && !gkKind(o.kind)) return true;
    const k = GZ.P.get('k:'+f4);
    if(k && gkKind(k.kind) && !gkHid(k)) return true;
    const d = DI.P.get('d:'+f4);
    return !!(d && d.kind==='def');
  }
  // how many times a position was answered right (a clean first try: the attempts' s)
  function wdpRight(f){ const A = GZ.A.get(f); return A && Array.isArray(A.t) ? A.t.filter(y=> Array.isArray(y) && y[1]==='s').length : 0; }
  // the set's order: not yet right twice, one clear move first, then the costliest, the newest
  function wdpSort(L){
    const k = (e)=> e.G && e.G.wd ? e.G.wd : {};
    return L.slice().sort((a, b)=>{
      const x = k(a), y = k(b), oa = wdpRight(a.it.f) >= 2 ? 1 : 0, ob = wdpRight(b.it.f) >= 2 ? 1 : 0;
      return (oa - ob) || ((y.clear===true ? 1 : 0) - (x.clear===true ? 1 : 0)) || ((Number(y.pts) || 0) - (Number(x.pts) || 0)) || (b.at - a.at) || (a.q - b.q);
    });
  }
  // ---- the tab's list (gzModelOf calls it after the other kinds): the quiet misses of the games in scope whose review keeps the
  // engine's lines; a game not read yet is read in the background (wdpKick), then the tab is drawn again ----
  function wdpJoin(md){
    md.n.plan = 0;
    md.wdp = { ent:[], wait:0, lined:0 };
    if(hrRl()) return;
    const rk = { loss:0, draw:1, win:2 }, at = new Map();
    md.W.forEach(g=>{
      if(!gevHasLines(g)) return;
      const r = wdOf(g, gzMeOf(g, md.u)==='b' ? 1 : 0);
      if(r===undefined){ md.wdp.wait++; return; }
      if(!r) return;
      md.wdp.lined++;
      r.moments.forEach(m=>{
        if(WD_CATS.indexOf(m.label) < 0) return;
        const it = wdpItem(m, g, md.u);
        if(!it || at.has(it.f) || wdpHeld(it)) return;
        const G = it.games.find(x=> x.id===String(g.id) && x.q===m.p) || it.games[0];
        const e = { it, G, g, fid:'gz|'+it.f, r:rk[G.res]!=null ? rk[G.res] : 1, at:Number(G.at) || 0, q:Number(G.q) || 0 };
        at.set(it.f, e); md.ent.push(e); md.wdp.ent.push(e);
      });
    });
    md.n.plan = md.wdp.ent.length;
  }
  // the reading for the tab: the scope's games newest first, off the page (wdJob, the card's worker) while the Puzzles tab is on screen
  // (never during a game of yours; picked up again by its next draw); at the end the tab is drawn again. No engine, nothing stored.
  // (It reads with the tab, not only with Find the plan's chip pressed: the chip, like the tab's others, shows only once it counts some)
  function wdpKick(){
    if(WDP.job) return;
    let at = null, L = [];
    const list = ()=>{ const md = GZ.model; if(md!==at){ at = md; L = md ? md.W.map(g=> ({ g, col:gzMeOf(g, md.u)==='b' ? 1 : 0 })) : []; } return L; };
    wdJob(WDP, list, ()=> currentView==='history' && gzOn() && !olBusy() && !!GZ.model, null, (n)=>{
      const md = GZ.model;
      if(!md || (!n && !(md.wdp && md.wdp.wait))) return;          // (nothing new: the list is as drawn)
      GZ_FV++;                                                  // (read here, or by Analytics' card meanwhile: the tab's list again)
      gzSoon(true);
    });
  }
  // the chip's top line: while reading, how far; else the set and what has left it (the cards below are what they count)
  function wdpTop(md, none){
    const N = (n)=> Number(n || 0).toLocaleString('en-US'), w = md.wdp || { wait:0, lined:0 };
    if(w.wait) return { t:'Reading your reviews: '+N(w.lined)+' of '+N(w.lined + w.wait)+' games\u2026', go:false };
    if(none || !md.list.length) return null;
    const out = md.list.filter(e=> wdpRight(e.it.f) >= 2).length;
    return { t:'In the set '+N(md.list.length - out)+' \u00b7 Right twice '+N(out)+' \u00b7 On this device', go:md.list.length > out };
  }
  // Solve with the chip pressed: the set (up to 10 not yet right twice, one clear move first)
  function wdpSolve(md){
    const L = wdpSort(md.list.filter(e=> wdpRight(e.it.f) < 2)).filter(e=> !!gzRunItem(e.it.f, e)).slice(0, GZ_RUN);
    if(!L.length) return;
    GZ.back = { y:window.scrollY, fid:'gz-go', fid2:L[0].fid };
    GZ.y = null;
    GZ.shown = Math.max(GZ.shown || 0, document.querySelectorAll('#gz-grid .gz-m').length);
    gzRun(L.map(e=> e.it.f), md.list);
  }
  // a card's words (gzCardWords for 'plan'): your move and its cost, the game, the kind and phase; the idea only after a first try
  function wdpCardWords(e, veil){
    const it = e.it, G = e.G, m = G.wd, lab = wdMoveName(m.ply, m.played);
    const site = G.site==='c' ? 'chess.com' : 'Lichess', sp = String(gaSpeedW(G.speed) || '').toLowerCase(), opp = G.opp || 'Anonymous';
    const also = (Array.isArray(it.games) ? it.games.length : 1) - 1;
    const l2 = ctRes(G.res)+' vs '+opp+(G.oppR!=null ? ' ('+G.oppR+')' : '')+' \u00b7 '+ctDay(G.at)+' \u00b7 '+site+(sp ? ' '+sp : '')+(also > 0 ? ' \u00b7 also in '+ghoN(also, 'other game') : '');
    const A = GZ.A.get(it.f), cat = A && Array.isArray(A.t) && A.t.length && WD_CATS.indexOf(m.label) >= 0 ? m.label : '';
    const sc = wdScore(m.before)+' \u2192 '+wdScore(m.after), ph = CT_PHASES[m.phase==='e' ? 2 : 1];
    return { l1:veil ? 'You played '+lab+' at '+wdScore(m.before) : lab+': '+sc, l2, l3:(cat ? WD_NAMES[cat] : GZ_KW.plan)+' \u00b7 '+ph, tt:false, fact:'', wdp:cat,
      say:GZ_KW.plan+(cat ? ', '+WD_NAMES[cat] : '')+'. You played '+lab+', '+(veil ? 'at '+wdScore(m.before) : sc)+'. '+ctRes(G.res)+' vs '+opp+', '+gzLongDay(G.at)+', '+site+(sp ? ' '+sp : '')+'.' };
  }
  // a tried card: its idea's color on its edge and a swatch on line 3
  function wdpDress(b, cat){
    b.classList.add('is-wp', 'wd-c-'+cat);
    const l3 = b.querySelector('.gz-l3'), s = ghEl('i', 'wd-sw');
    s.setAttribute('aria-hidden', 'true');
    if(l3) l3.insertBefore(s, l3.firstChild);
  }
  // the source line, with the chip pressed (gzDrawSrc's place): what it reads on the card, the rules in the Info box
  function wdpDrawSrc(md, el){
    const N = (n)=> Number(n || 0).toLocaleString('en-US'), w = md.wdp || { lined:0 };
    const of = w.lined===md.W.length ? 'these '+ghoN(w.lined, 'game')+', each with a review that keeps the engine\u2019s lines (Stockfish 16, depth 15). '
      : 'the '+N(w.lined)+' of these '+ghoN(md.W.length, 'game')+' with a review that keeps the engine\u2019s lines (Stockfish 16, depth 15); the other '+N(md.W.length - w.lined)+' aren\u2019t read. ';
    ibWords(el, [['Find the plan: '+ghoN(md.n.plan || 0, 'position')+' from '+of, 0],
      ['Your quiet misses, as the Weakness Detector\u2019s card on Analytics reads them: your moves that cost 5 points of winning chances or more while nothing was hanging, after the opening, each sorted into one of five ideas by its rules; the idea stays hidden until you answer. ', 1],
      ['The engine\u2019s move is right. Any other move is checked by Stockfish 16 on this device when you play it (yours and the engine\u2019s from the same position, '+N(GZ_NODES.one)+' nodes, and again at '+N(WDP_DEEP)+' when the answer is close to the line) and is right within 0.25 of the engine\u2019s; the move you played in the game is not. ', 1],
      ['A position answered right twice leaves the set; a set is up to 10, one clear move first, then the costliest. ', 1],
      GZ_MEM ? ['Kept for this visit only.', 0] : ['Kept on this device.', 1]]);
    el.hidden = false;
  }
  // ---- the board ----
  // the HUD's line: "Your positions . 3 of 10" (the kind's name is on the meta card; the idea nowhere before the answer)
  function wdpHudLine(rp){ return rp.again ? 'Again: '+rp.total+' you missed \u00b7 '+rp.pos+' of '+rp.total : 'Your positions \u00b7 '+rp.pos+' of '+rp.total; }
  function wdpFoundW(G, rec){ return (G && G.ab ? 'Found by Add best moves to older reviews' : 'Found in your review')+(rec && Number(rec.nd) > 0 ? ' \u00b7 checked by Stockfish 16 on your Mac ('+Number(rec.nd).toLocaleString('en-US')+'\u00a0nodes)' : ' \u00b7 Stockfish 16, depth 15'); }          // (stage 2, R28: a board judged from your record says what checked it; stage 3: "400,000 nodes" kept together)
  // within 0.25 (your side): both scores from the same search; a mate for you is right, missing the engine's mate is not
  function wdpNear(b, y, me){
    const sg = me==='w' ? 1 : -1, mt = (s)=> s && s.type==='mate' && s.value ? (s.value*sg > 0 ? 1 : -1) : 0;
    if(!b || !y) return false;
    if(mt(y) > 0) return true;
    if(mt(b) > 0) return false;
    if(mt(y) < 0) return mt(b) < 0;
    if(mt(b) < 0) return true;
    return (Number(b.value) - Number(y.value))*sg <= WDP_NEAR;
  }
  // Stockfish 16 on this device: the engine's move and yours from the same position, one search (MultiPV 2 over the two moves, a fresh
  // hash). A first answer close to the line (yours within WDP_BAND of 0.25 behind) is engine noise at GZ_NODES.one nodes (the review
  // round, 2026-12-01: the same engine deeper turned such answers both ways), so that position is searched again at WDP_DEEP nodes and
  // the deeper answer is the verdict; a clear answer stands. deep() runs before the second search (the status line says so).
  // { b: the engine's move's score, y: yours (White's side), ok, deep: 1 when searched again } or null (no answer: the engine can't run,
  // stopped, a move missing). o (See it coming, 2026-12-25): its own { ok, close } for wdpNear and wdpClose
  var WDP_DEEP = 600000, WDP_BAND = 40;
  async function wdpAsk(fen, best, nu, R, deep, o){
    if(hve.state!=='ready' && hve.state!=='loading'){ hveBoot(); WDP.boot = hve.worker; }
    let st = null;
    try{ st = hvStateFromFen(fen); }catch(e){ st = null; }
    if(!st) return null;
    const one = async (nodes)=>{
      let r = null;
      try{ r = await hve.multi(fen, { k:2, mv:best+' '+nu, nodes, fresh:true, live:()=> roundPz===R && !R.done && !R.phRevealed }); }catch(e){ r = null; }
      const L = r && Array.isArray(r.lines) ? r.lines : [], of = (u)=> L.find(l=> l && Array.isArray(l.ucis) && gzCastleNorm(st, String(l.ucis[0]))===u);
      const a = of(best), b = of(nu);
      return a && b ? { b:a.score, y:b.score, ok:(o ? o.ok : wdpNear)(a.score, b.score, st.turn) } : null;
    };
    const v = await one(GZ_NODES.one);
    if(!v || !(o ? o.close : wdpClose)(v.b, v.y, st.turn) || roundPz!==R || R.done || R.phRevealed) return v;
    if(deep) deep();
    const w = await one(WDP_DEEP);
    return w ? Object.assign(w, { deep:1 }) : null;
  }
  // a first answer near the line: both scores in centipawns and yours within WDP_BAND of WDP_NEAR behind the engine's
  function wdpClose(b, y, me){
    if(!b || !y || b.type!=='cp' || y.type!=='cp') return false;
    const behind = (Number(b.value) - Number(y.value))*(me==='w' ? 1 : -1);
    return Math.abs(behind - WDP_NEAR) < WDP_BAND;
  }
  // a move on a Find the plan puzzle (gzTryMove's branch)
  function wdpTry(move){
    const R = roundPz, rp = R.replay, P = rp.P;
    if(R.wdpBusy || R.done) return;
    const nu = gzCastleNorm(R.state, gzUci(move)), best = gzCastleNorm(R.state, String(P.line[0]));
    if(nu===best){ pzApplySolverMove(move); return; }
    let after = null;
    try{ after = pzApplyMoveRaw(R.state, move); }catch(e){ after = null; }
    const name = wdMoveName((Number(rp.G.q) || 0) + 1, after ? pzMoveToSAN(R.state, move, after) : nu);
    if(nu===gzCastleNorm(R.state, String(rp.G.gm || ''))){ wdpWrong(R, nu, 'That\u2019s the move you played in the game.'); return; }
    const key = P.f+'|'+nu, was = WDP.seen.get(key);
    if(was){ wdpVerdict(R, move, nu, name, was); return; }
    if(OJ_NOENG){ pzStatusEl.style.color = ''; pzStatusEl.textContent = 'Stockfish can\u2019t run here, so only the engine\u2019s own move can be checked. Try again, or press H for a hint.'; return; }
    R.wdpBusy = true; R.locked = true; R.wdpPend = after; pzSelected = null;
    renderBoardPz();
    clearTimeout(pzWrongTimer);
    pzStatusEl.style.color = '';
    pzStatusEl.textContent = 'Stockfish 16 is checking '+name+' on this device\u2026';
    const gen = pzFetchToken;
    wdpAsk(P.fen, best, nu, R, ()=>{ if(roundPz===R && gen===pzFetchToken && !R.done) pzStatusEl.textContent = 'A close one: Stockfish 16 is looking deeper at '+name+'\u2026'; }).then(v=>{
      if(roundPz!==R || gen!==pzFetchToken || R.done || R.phRevealed) return;
      R.wdpBusy = false; R.locked = false; R.wdpPend = null;
      if(R.viewPly!=null){ R.viewPly = null; pzRenderMoveList(); }          // (looking back meanwhile: the answer comes on the live board)
      if(!v){ renderBoardPz(); pzStatusEl.textContent = 'Stockfish couldn\u2019t check '+name+'. Try it again, or another move.'; return; }
      WDP.seen.set(key, v);
      wdpVerdict(R, move, nu, name, v);
    });
  }
  function wdpVerdict(R, move, nu, name, v){
    if(v.ok){
      const bu = String(R.replay.P.line[0]);
      R.wdpGood = { u:nu, b:v.b, y:v.y };
      marksPz.arrows.push({ from:pzAlgToIdx(bu.slice(0, 2)), to:pzAlgToIdx(bu.slice(2, 4)), color:'#2ecc71' });      // the engine's move beside yours
      gzEndSolved(move, 'That works too: '+name+' is within 0.25 of the engine\u2019s move (the green arrow).');
      return;
    }
    const sg = R.state.turn==='w' ? 1 : -1, d = v.b.type==='cp' && v.y.type==='cp' ? (Number(v.b.value) - Number(v.y.value))*sg / 100 : 0;
    if(TR_FTP_BANDS && v.b.type==='cp' && v.y.type==='cp'){             // close (SPEC 6.3): 0.25 to 0.50 behind is not a miss: c, the board goes back, no red flash
      const cl = (Number(v.b.value) - Number(v.y.value))*sg;
      if(cl > 25 && cl < 50){
        R.close = true;
        if(!R.failed) gzRecord();
        clearTimeout(pzWrongTimer);
        pzStatusEl.style.color = '';
        pzStatusEl.textContent = 'Close: '+d.toFixed(2)+' behind the engine\u2019s move. Try again, or View the solution.';
        renderBoardPz();
        return;
      }
    }
    wdpWrong(R, nu, 'Not the plan: '+name+(d > 0 ? ' is '+d.toFixed(2)+' behind the engine\u2019s move' : ' falls short of the engine\u2019s move')+'. Try again.');
  }
  // a wrong move: the round's miss kept at once (the first one), the board's red flash, the words kept until your next move
  function wdpWrong(R, nu, words){
    if(R.tries.length < 20) R.tries.push({ at:R.solIndex, uci:nu });
    if(!R.failed){ R.failed = true; gzRecord(); }
    pzWrongFeedback();
    clearTimeout(pzWrongTimer);
    pzStatusEl.textContent = words;
    pzWrongTimer = setTimeout(()=>{ if(roundPz===R && !R.done) pzStatusEl.style.color = ''; }, 900);
  }
  // the result's sentences (gzSubLine's branch): the engine's move, yours in the game and what it cost, a right move of your own,
  // the set; the reveal (#pz-wdp) filled beside them
  function wdpSubLine(R){
    const rp = R.replay, P = rp.P, G = rp.G, m = G.wd, me = G.me==='b' ? 'b' : 'w';
    wdpReveal(R);
    if(!m) return '';
    const W = P.rec && typeof trFtpWords==='function' ? trFtpWords(R) : null;          // (Train it, stage 2: a board with a record is judged from it, R28)
    let t = (W ? W.eng : 'Engine: '+wdMoveName(m.ply, m.best)+'.')+' In the game: '+wdMoveName(m.ply, m.played)+', '+wdScore(m.before)+' \u2192 '+wdScore(m.after)+' ('+m.loss.toFixed(1)+' points).';
    const good = R.wdpGood;
    if(good && W && good.rec) t += W.yours;
    else if(good) t += ' Yours, '+gzLineSan(P.fen, [good.u], Number(G.q) || 0)+', is within 0.25 of it ('+ghbScoreText(good.y, me)+' against '+ghbScoreText(good.b, me)+', Stockfish 16 on this device).';
    const A = GZ.A.get(P.f);
    if(wdpRight(P.f) >= 2) t += ' Right twice: it leaves the set.';
    else if(A && A.due > 0) t += ' Next: '+ctDay(gzDayTs(A.due))+'.';
    const S = SP_PLAY;
    if(gzRunLast()) t += ' Run done: '+Array.from(S.first.values()).filter(c=> c==='s').length+' of '+S.n0+' on the first try.';
    return t;
  }
  // the structure card's own words for the engine's move when it is one of the card's breaks for your side (wdCardBreak's match)
  function wdpBreak(m){
    if(!m || !m.struct || !m.bu) return null;
    const c = psLib(m.struct), R = psCard(m.struct);
    if(!c || !Array.isArray(c.b)) return null;
    const mir = m.sm===1, col = m.color==='b' ? 1 : 0, u = String(m.bu);
    let role = (col===0)!==mir ? 'a' : 'b';
    if(R && R.sym) role = null;
    for(const br of c.b){
      if(role && br[0]!==role) continue;
      let fr = br[1], via = br[2] || '', to = br[3];
      if(mir){ fr = wdFlipSq(fr); to = wdFlipSq(to); via = via ? wdFlipSq(via) : ''; }
      if(u.slice(0, 2)===fr && (u.slice(2, 4)===to || (via && u.slice(2, 4)===via)))
        return { name:psBreakName(br[0], br[2] || br[1], br[3], mir, mir ? psMirrorFen(c.fen) : c.fen) || (fr+'-'+to), what:psSay(br[4], mir, c.fen) };
    }
    return null;
  }
  // once answered: the idea's chip (its color), the other chips, the rule's reason in plain words, and in a named structure the
  // card's words for that break with the way to its page (and its Plans, where the Plan Explorer has them)
  function wdpReveal(R){
    if(R && R.replay && R.replay.door==='ps') return trReveal(R);
    const box = document.getElementById('pz-wdp'), m = R && R.replay && R.replay.G ? R.replay.G.wd : null;
    if(!box) return;
    box.textContent = '';
    box.classList.remove('tr-rev');
    if(!m){ box.hidden = true; return; }
    const cat = WD_CATS.indexOf(m.label) >= 0 ? m.label : 'rest', nm = m.struct ? psName(m.struct) : '';
    const rec = R.replay.P ? R.replay.P.rec : null;
    let off = false;          // (stage 2, R28: a board judged from your record whose moves don't hold the review's best: the review's reason, its break and "One clear move" left out)
    if(rec && Array.isArray(rec.ok)){ let st = null; try{ st = hvStateFromFen(R.replay.P.fen); }catch(e){ st = null; } const cn = (u)=> gzCastleNorm(st, String(u || '')); off = !rec.ok.some(u=> cn(u)===cn(m.bu)); }
    const row = ghEl('div', 'wdp-chips'), c = ghEl('span', 'wdp-cat wd-c-'+cat), sw = ghEl('i', 'wd-sw');
    sw.setAttribute('aria-hidden', 'true');
    c.appendChild(sw);
    c.appendChild(document.createTextNode(cat==='rest' ? (m.label==='several good moves' ? 'Several moves were fine' : 'No idea fit') : WD_NAMES[cat]));
    row.appendChild(c);
    wdChips(m).filter(w=> w!==nm && !(off && w==='One clear move')).forEach(w=> row.appendChild(ghEl('span', 'ct-chip', w)));
    box.appendChild(row);
    if(!off) box.appendChild(ghEl('p', 'wdp-why', wdReason(m)));
    if(nm){
      const br = off ? null : wdpBreak(m);
      if(br){ const p = ghEl('p', 'wdp-brk'); p.appendChild(ghEl('b', '', nm+', '+br.name+':')); p.appendChild(document.createTextNode(' '+br.what)); box.appendChild(p); }
      const lk = ghEl('div', 'wdp-links'), mk = (w, pl)=>{ const b = ghEl('button', 'btn-link wdp-ps', w); b.type = 'button'; b.dataset.id = m.struct; b.dataset.m = m.sm===1 ? '1' : '0'; if(pl) b.dataset.pl = '1'; lk.appendChild(b); };
      mk('Positions \u2192 Pawn structures: '+nm, false);
      if(plOf(m.struct)) mk('Plans for '+psThe(m.struct)+' (Plan Explorer)', true);
      box.appendChild(lk);
    }
    box.hidden = false;
  }
  function wdpRevHide(){ const b = document.getElementById('pz-wdp'); if(b && !b.hidden){ b.hidden = true; b.textContent = ''; } }
  // a structure's page in Positions from the answer (the run ends there: its results are kept, as Open the game); pl: its Plans
  function wdpStruct(id, mm, pl){
    const R = roundPz, G = R && R.replay ? R.replay.G : null;
    if(!psIdOk(id) || !psCard(id)) return;
    if(SP_PLAY && SP_PLAY.kind==='game'){ SP_PLAY = null; spPlayUi(); }
    if(GH_UI.view==='groups') ghgLeave();
    GH_FILTERS = Object.assign({}, GH_FILTERS, { ga:'' });
    GH_UI.view = 'positions'; GH_UI.psub = 'structures'; GH_UI.pcard = '';
    showView('history');
    psOpen(id, mm ? 1 : 0, { color:G && G.me==='b' ? 'black' : 'white', stay:pl ? '#ps-f-plans' : '' });
    if(!pl) return;
    const f = document.getElementById('ps-f-plans'), x = document.getElementById('ps-x-plans');
    if(!f) return;
    if(x && x.hidden) f.click();
    try{ window.scrollTo({ top:Math.max(0, Math.round(window.scrollY + f.getBoundingClientRect().top - 12)) }); f.focus({ preventScroll:true }); }catch(e){}
  }
  (function wdpWire(){
    // its links, in the banner and in the "solved it" box (which shows a copy of them): the box steps aside first, as Look at the board
    const go = (e)=>{
      const t = e.target.closest && e.target.closest('button.tr-pl');
      if(t && e.currentTarget.contains(t)){ const ov = document.getElementById('next-overlay'), lk = document.getElementById('next-review'); if(ov && ov.classList.contains('active') && lk) lk.click(); trReadPlan(t.dataset.id, t.dataset.role, Number(t.dataset.i) || 0); return; }
      const b = e.target.closest && e.target.closest('button.wdp-ps');
      if(!b || !e.currentTarget.contains(b)) return;
      const ov = document.getElementById('next-overlay'), lk = document.getElementById('next-review');
      if(ov && ov.classList.contains('active') && lk) lk.click();
      wdpStruct(b.dataset.id, Number(b.dataset.m) || 0, !!b.dataset.pl);
    };
    ['pz-wdp', 'next-answer'].forEach(id=>{ const el = document.getElementById(id); if(el) el.addEventListener('click', go); });
    // leaving the puzzle board: a check in flight is dropped, and the engine Find the plan started goes (the review starts its own)
    onLeavePlay(()=>{
      if(currentView!=='play-puzzle') return;
      if(roundPz && roundPz.wdpBusy){ roundPz.wdpBusy = false; roundPz.wdpPend = null; }
      if(WDP.boot && hve.worker===WDP.boot && hve.state!=='off') hve.quit();
      WDP.boot = null;
    });
  })();
