  /* ---- See it coming, the board (2026-12-25; ~/seeit-work/DESIGN.md and MAP.md section 3): a puzzle from your own ??, two steps on
     the puzzle board. Step 1: the position after your move, your side at the bottom; you play their reply (one right answer, or any
     mate). It stays on the board with what it did for 3 seconds, or until a click, a tap, Enter or the Right arrow; then the board
     goes back to before your move. Step 2: you play a better move: the best, a listed one that holds, or one that Stockfish 16 says
     holds on this device (within 15 points of winning chances, the app's own line). Right or wrong only. Until each answer is found
     nothing says it: not the words, the move list, a score or an accessible name. As every puzzle from your games, never reported to
     Lichess and no study written. A round (roundPz) carries: step (1 or 2), seHit (their reply once it is on the board: its squares,
     name, letter, words, what it hits), seLit (the better move's squares), seMsg and seBad (the words of the moment), seMiss (the step
     of the first miss), seNext (View the solution's next step) ---- */
  // every word of this board, in one place (DESIGN.md has the final ones; better, shown, instead, deep, none and off are not in it)
  var SE_BW = {
    t1:'Play their reply', t2:'Your move', found:'That\u2019s it', shown:'Their reply', better:'A better move',
    ask:(m)=> 'You played '+m+'. What does it run into?', askS:(m)=> 'You played '+m+'. Play their reply.',
    now:(m)=> 'Right: '+m+'. Now play a better move.', instead:(m)=> 'Instead of '+m+'.',
    s1:'Their move.', s2:'Your move.', drag:'Drag one of their pieces.',
    own:'That\u2019s the move you played in the game.', back:(m)=> 'Next: back to before '+m+'\u2026',
    src:'See it coming \u00b7 from your blunders', by:'Found by Stockfish 16 on this device',
    chk:(m)=> 'Stockfish 16 is checking '+m+' on this device\u2026', deep:(m)=> 'Stockfish 16 is still checking '+m+'\u2026',
    none:(m)=> 'Stockfish couldn\u2019t check '+m+'. Try it again, or another move.',
    off:(m)=> 'Stockfish can\u2019t run here, so '+m+' can\u2019t be checked. Try another move.',
  };
  var SE_STAY = 3000, SE_BAD = 1500;          // ms: their reply on the board; a wrong try's words, before the step's own again
  var SE_SEEN = new Map();          // Stockfish's answers of this visit, by puzzle and move
  function seOn(){ return gzRoundOn() && roundPz.replay.P.kind==='see'; }
  function seWait(){ return seOn() && !roundPz.done && roundPz.step===1 && !!roundPz.seHit; }          // their reply is on the board, before the step back
  function seQ(R){ return Number(R.replay.G.q) || 0; }
  function seMine(R){ return ghClampLabel(seQ(R) + 1, R.replay.G.san || '', 0); }          // "23. Rd1", your ??
  // what a run may take (gzRunItem): both positions, their reply and a better move
  function seItemOk(it){ return typeof it.fen0==='string' && typeof it.line[0]==='string' && Array.isArray(it.best) && typeof it.best[0]==='string'; }
  // the game's moves up to and with your ?? (gzEntry): from the game, else the stored ones (kept up to it, or with it)
  function seToks(G, g){
    const q = Number(G.q) || 0, t = g && g.moves ? gaToks(g) : String(G.toks || '').split(' ').filter(Boolean);
    return (t.length===q && G.san ? t.concat(String(G.san)) : t).slice(0, q + 1);
  }
  // ---- what their reply did, in a few words: DESIGN.md's table, the first row that fits; a row that would say something the board
  // doesn't bear out says nothing. u: the reply played (another mate than the line's counts too: then the words are its own). ln: gets the
  // line a pin, a skewer or a discovered attack runs on, [from, to] ----
  function seHitW(P, G, u, ln){
    const me = G.me==='b' ? 'b' : 'w', them = opp(me), st0 = diSt(P.fen0), st1 = diSt(P.fen), m0 = diMv(st0, gzCastleNorm(st0, G.gm)), m = diMv(st1, u);
    if(!m0 || !m) return '';
    const B = st1.board, st2 = pzApplyMoveRaw(st1, m), B2 = st2.board, chk = pzIsInCheck(st2, me), F = seFacts(P), z = diCp(diDec(P.sc && P.sc[2]), me);
    const line = u===gzCastleNorm(st1, P.line[0]) ? [u].concat(P.line.slice(1)) : [u];
    if(P.k==='mate' || bfMated(st2)){
      if(bfHow(st0, m0, st1, line, null, -1).sub==='back') return ', a back-rank mate';
      return bfMated(st2) ? ', checkmate' : z!=null && z <= -DI_LIM.mate ? ', a forced mate' : '';
    }
    const pc = B[m.to], cap = pc && pc.color===me && pc.type!=='p', onIt = m.to===m0.to, wc = F.L==='C' && chk ? ' with check' : '';          // cap: it takes a piece of yours (no pawn)
    const some = (f)=>{ for(let s = 0; s < 64; s++) if(f(s)) return true; return false; }, big = (s)=> !!B2[s] && B2[s].color===me && B2[s].type!=='p', mineAt = (s)=> big(s) && B2[s].type!=='k', top = (L, i)=> L.sort((a, b)=> bfVal(B2[b[i]]) - bfVal(B2[a[i]]))[0];
    const loose = ()=> cap && ckLoose(B, m.to), fork = ()=> bfHitVal(B2, m.to, me).length >= 2, on = (a, z)=>{ if(ln) ln.push([a, z]); return true; };
    const al = (ks)=>{ const was = new Set(ckAligns(B, them).map(ckAk)), a = top(ckAligns(B2, them).filter(x=> ks.indexOf(x[0]) >= 0 && !was.has(ckAk(x)) && big(x[2]) && big(x[3])), 2); return !!a && on(a[1], a[3]); };          // (real pieces: a pawn held in front of a rook is no pin worth a word)
    const disc = ()=>{          // another piece's line, opened by this move, onto the king or a piece of yours (the worthiest)
      const L = [];
      for(let s = 0; s < 64 && !m.isCastle; s++){
        const p = B2[s];
        if(!p || p.color!==them || s===m.to || 'brq'.indexOf(p.type) < 0) continue;
        const was = new Set(bfAtts(B, s));
        bfAtts(B2, s).forEach(x=>{ if(!was.has(x) && big(x)) L.push([s, x]); });
      }
      const a = top(L, 1);
      return !!a && on(a[0], a[1]);
    };
    // what they have won by the line's end, or with its move k (0 the reply, 2 their next): what fell before that move, and its own exchange count
    const bal = (st)=> ckMat(st.board, me) - ckMat(st.board, them);
    const won = (k)=>{ let st = st1, n = 0; for(let i = 0; i < line.length && !(i > k); i++){ const y = diMv(st, line[i]); if(!y) break; n = bal(st1) - bal(st) + (st.turn===them ? 1 : -1) * bfSeeMove(st, y); st = pzApplyMoveRaw(st, y); } return n; };
    const next = ()=>{ const a = diMv(st2, line[1]), b = a ? pzApplyMoveRaw(st2, a) : null, c = b ? diMv(b, line[2]) : null, t = c ? b.board[c.to] : null; return !!t && t.color===me && t.type!=='p' && won(2) >= 2 && won() >= 1; };          // their next move wins a piece, for two pawns at most
    const promo = ()=>{ let st = st1; for(const x of line.slice(0, 6)){ const y = diMv(st, x); if(!y) break; if(y.promotion && st.turn===them) return true; st = pzApplyMoveRaw(st, y); } return false; };
    if(F.L==='A') return F.mech==='pin' && al(['pin', 'rpin']) ? ', a pin' : F.mech==='skewer' && al(['skewer']) ? ', a skewer' : F.mech==='disc' && disc() ? ', a discovered attack' : '';
    if(P.k==='disc') return disc() ? ', a discovered attack'+wc : '';
    if(P.k==='fork') return fork() ? ', a fork'+wc : '';
    if(P.k==='moved') return cap && onIt ? ', which takes the piece you moved'+(wc ? ','+wc : '') : '';          // (a comma: not a piece "you moved with check")
    if(P.k==='loose') return loose() && !onIt ? ', which takes a loose piece'+wc : '';
    if(P.k==='exch') return bfCapQ(m0) && onIt && bfSeeMove(st0, m0) <= -2 ? ', and your capture lost material' : '';
    if(F.mech==='hanging') return loose() ? ', which takes a loose piece' : '';
    if(F.mech==='later') return next() ? ', which wins a piece a move later' : '';
    if(F.mech==='removal') return pc && pc.color===me && some(s=> s!==m.to && mineAt(s) && attackersOf(B, s, them).length > 0 && ckRealDef(B, s).indexOf(m.to) >= 0 && ckLoose(B2, s)) ? ', which removes a defender' : '';
    if(F.mech==='double') return fork() ? ', a double attack' : '';
    if(F.mech==='trapped') return some(s=> mineAt(s) && ckTrapped(B2, s) && !ckTrapped(B, s)) ? ', which traps a piece' : '';
    if(F.mech==='short') return loose() && ckSafe(B, m.to) <= 1 ? ', which wins a piece short of squares' : '';
    if(F.mech==='king') return diFlights(B2, me) < diFlights(B, me) ? ', which takes squares from your king' : '';
    if(F.mech==='wins') return chk && won() >= 1 ? ', a check that wins material' : '';
    if(F.mech==='run') return m.piece==='p' && !diCaps(st1, m) && ckPassed(B, m.from) ? ', which pushes a passed pawn' : '';
    if(F.mech==='promo') return promo() ? ', and a pawn promotes' : '';
    return '';
  }
  // what their reply hits, as arrows [from, to], two at most: the line the words are about (a pin or a skewer through to the piece behind),
  // the check, then the worthiest pieces it attacks itself; one arrow a direction. A mate: the check alone
  function seArrows(st, m, me, ln){
    const B = st.board, k = findKing(B, me), hits = bfMated(st) ? [] : bfHitVal(B, m.to, me).sort((a, b)=> bfVal(B[b]) - bfVal(B[a]));
    const L = ln.concat(attackersOf(B, k, opp(me)).map(s=> [s, k]), hits.map(x=> [m.to, x])), d = (a)=> [(a[1] & 7) - (a[0] & 7), (a[1] >> 3) - (a[0] >> 3)];
    const same = (a, b)=>{ const x = d(a), y = d(b); return a[0]===b[0] && x[0] * y[1]===x[1] * y[0] && x[0] * y[0] + x[1] * y[1] > 0; };
    return L.filter((a, i)=> !L.slice(0, i).some(b=> same(a, b))).slice(0, 2);
  }
  // their reply once it is on the board: its squares, name, the CLAMP letter, the words, and what it hits
  function seHitOf(R, m, san){
    const P = R.replay.P, G = R.replay.G, me = G.me==='b' ? 'b' : 'w', u = gzUci(m), own = u===gzCastleNorm(R.plyStates[seQ(R) + 1], P.line[0]), ln = [];
    let w = '', ar = [];
    try{ w = seHitW(P, G, u, ln); }catch(e){ w = ''; }
    try{ ar = seArrows(R.state, m, me, ln); }catch(e){ ar = []; }
    const L = own ? seFacts(P).L : 'C';          // (another mate than the line's: Checks)
    // (2026-12-28) a run of a letter pair (R.replay.lp, letter-pairs-practice.js): both letters, and how they meet on this board
    const lp = own ? String(R.replay.lp || '') : '', why = lp ? lpWhy(P, lp) : '';
    return { at:performance.now(), from:m.from, to:m.to, name:ghClampLabel(seQ(R) + 2, san, 0), L:why ? lp : DI_L[L] ? L : '', w:why ? ': '+why : w, ar };
  }
  // the letter's disc; a screen reader hears its name ("Checks")
  function seDisc(L){
    const d = ghEl('span', 'se-ld', L);
    d.style.setProperty('--dc', DI_L[L].color);
    d.setAttribute('role', 'img');
    d.setAttribute('aria-label', DI_L[L].name);
    return d;
  }
  function seFill(el, L, t){ el.textContent = ''; Array.from(L).forEach(x=> el.appendChild(seDisc(x))); el.appendChild(document.createTextNode(t)); }          // (L: '', a letter, or a pair's two)
  // ---- the words ----
  function seTurnWords(){
    const R = roundPz;
    return R.step!==2 ? SE_BW.ask(seMine(R)) : R.phRevealed ? SE_BW.instead(seMine(R)) : SE_BW.now(R.seHit.name);
  }
  // the turn card (pzRefreshTurnCard's last step): the title with "1 of 2", what to do, or their reply and what it did
  function seTurn(){
    if(!seOn()) return;
    const R = roundPz, v = document.getElementById('view-play-puzzle'), T = document.getElementById('pz-turn-title'), H = document.getElementById('pz-prompt-hint');
    v.classList.add('is-see');
    v.classList.toggle('is-see-hit', seWait());
    if(!H.dataset.w) H.dataset.w = H.textContent;
    H.textContent = R.step===1 && !R.done ? SE_BW.drag : H.dataset.w;
    if(!R.done){
      T.textContent = '';
      T.appendChild(ghEl('span', '', seWait() ? (R.phRevealed ? SE_BW.shown : SE_BW.found) : R.step===2 ? (R.phRevealed ? SE_BW.better : SE_BW.t2) : SE_BW.t1));
      T.appendChild(ghEl('span', 'se-step', R.step+' of 2'));
      if(seWait()) seFill(document.getElementById('pz-turn-sub'), R.seHit.L, R.seHit.name+R.seHit.w+'.');
    }
    seLine();
  }
  // under 1180 px there is no turn card and the status line is below the screen: the card over the board carries the words, and for
  // a moment what the status line says (a wrong try in its red, the engine at work, the solution)
  function seLine(){
    const R = roundPz, a = ghEl('span', 'se-r1'), b = ghEl('span', 'se-w');
    let q = document.getElementById('pz-see');
    if(!q){ q = ghEl('div', 'se-q'); q.id = 'pz-see'; document.getElementById('pz-glance').appendChild(q); }
    if(!R.done) a.appendChild(ghEl('span', 'se-step', R.step+' of 2'));
    a.appendChild(ghEl('span', 'se-n', gzHudLine(R.replay).replace(/ \u00b7 from your blunders$/, '')));
    if(R.done) b.textContent = pzResultLine.textContent;
    else if(seWait()) seFill(b, R.seHit.L, R.seHit.name+R.seHit.w+'.');
    else if(R.phRevealed) b.textContent = pzStatusEl.textContent;
    else if(R.seMsg){ b.textContent = R.seMsg; b.classList.toggle('se-bad', R.seBad); }
    else b.textContent = R.step===2 ? seTurnWords() : SE_BW.askS(seMine(R));
    q.replaceChildren(a, b);
  }
  // the words of the moment, on both lines; and the step's own again
  function seTell(R, t, bad){ R.seMsg = t; R.seBad = !!bad; pzStatusEl.style.color = bad ? 'var(--bad)' : ''; pzStatusEl.textContent = t; seLine(); }
  function seSay(R){ R.seMsg = ''; pzStatusEl.style.color = ''; pzStatusEl.textContent = R.step===2 ? SE_BW.s2 : SE_BW.s1; seLine(); }
  // a new round of any kind (pzResetForRound): this kind's words and classes go
  function seOff(){
    const H = document.getElementById('pz-prompt-hint'), q = document.getElementById('pz-see');
    document.getElementById('view-play-puzzle').classList.remove('is-see', 'is-see-hit');
    if(H.dataset.w) H.textContent = H.dataset.w;
    if(q) q.textContent = '';
  }
  // ---- the board's own marks, after every render (renderBoardPz), on the live position only: your ?? lit with its badge (step 1),
  // their reply lit with arrows to what it hits, your ?? as a faint arrow and badge (step 2), the better move lit (once played). In a
  // layer of its own under yours (the engine arrows', .hv-eng-svg), so your own arrows and colors are never touched ----
  function seDraw(){
    const R = roundPz, q = seQ(R);
    if(!pzIsLiveView() || R.wdpPend) return;
    const cell = (i)=> pzBoardEl.querySelector('[data-idx="'+i+'"]'), lit = (a, z)=>{ cell(a).classList.add('last-move'); cell(z).classList.add('last-move', 'lm-to'); };
    const u = gzCastleNorm(R.plyStates[q], R.replay.G.gm), f = pzAlgToIdx(u.slice(0, 2)), t = pzAlgToIdx(u.slice(2, 4)), K = HR_BY_ID.blunder, ar = [];
    const badge = (cls)=>{ const b = ghEl('span', 'hv-sq-badge hv-sq-badge-blunder'+cls, K.symbol); b.style.backgroundColor = K.color; b.setAttribute('aria-hidden', 'true'); cell(t).appendChild(b); };
    if(R.seLit) lit(R.seLit[0], R.seLit[1]);
    else if(R.step===2){ ar.push([f, t]); badge(' se-ghost'); }
    else if(R.seHit){ lit(R.seHit.from, R.seHit.to); R.seHit.ar.forEach(x=> ar.push(x)); }
    else if(R.plyStates.length > q + 1){ lit(f, t); badge(''); }
    if(!ar.length) return;
    const svg = document.createElementNS(ARROW_SVG_NS, 'svg'), x = (i)=> (R.flipped ? 7 - (i & 7) : i & 7) + 0.5, y = (i)=> (R.flipped ? i >> 3 : 7 - (i >> 3)) + 0.5;
    svg.setAttribute('class', 'hv-eng-svg se-ar'); svg.setAttribute('viewBox', '0 0 8 8'); svg.setAttribute('aria-hidden', 'true');
    ar.forEach(([a, z])=>{
      const g = annoArrowShape(x(a), y(a), x(z), y(z), (z >> 3) - (a >> 3), (z & 7) - (a & 7), 1);
      if(g) svg.appendChild(annoArrowG(g, '#e5534b', { shaft:ARROW_SHAFT, halo:null, haloShaft:ARROW_SHAFT, haloHead:0, op:arrowOp(R.step===2 ? 0.42 : 0.85), units:true }));
    });
    pzBoardEl.appendChild(svg);
  }
  // ---- the moves ----
  // a listed move is settled by the puzzle's own lists only when its kept score is clear of the line: under ok or over no points behind the
  // best. The ten lines share 100,000 nodes, about 10,000 each, and near the line they were wrong on 14 of 88 moves (against 1,500,000
  // nodes, the review), the judge on 2. In between Stockfish is asked, as about a move that isn't listed
  var SE_SURE = { ok:8, no:23 };
  function seBehind(P, x, me){ return x && P.best[1] && x[1] ? seGap(diDec(P.best[1]), diDec(x[1]), me) : null; }
  // a move on the board (gzTryMove's branch)
  function seTry(move){
    const R = roundPz, P = R.replay.P, nu = gzCastleNorm(R.state, gzUci(move)), is = (u)=> gzCastleNorm(R.state, u)===nu;
    if(R.done || R.wdpBusy || seWait()) return;
    R.locked = false;          // (the promotion picker locks the board: a wrong pick gives it back)
    clearTimeout(pzWrongTimer);
    const nx = pzApplyMoveRaw(R.state, move), mate = bfMated(nx), of = (L)=> (Array.isArray(L) ? L : []).find(x=> Array.isArray(x) && is(x[0]));
    if(R.step===1){ if(mate || is(R.solution[0])) seShow(R, move); else seWrong(R, nu, ''); return; }
    if(is(R.replay.G.gm)){ seWrong(R, nu, SE_BW.own); return; }
    if(is(R.solution[0])){ seRight(R, move, null, ''); return; }
    const x = of(P.ok), y = x ? null : of(P.no), d = seBehind(P, x || y, R.solverColor);
    if(mate || (x && (d==null || d < SE_SURE.ok))){ seRight(R, move, x || [nu, ''], mate ? '' : 'That works too.'); return; }
    if(y ? d==null || d > SE_SURE.no : !x && P.full){ seWrong(R, nu, ''); return; }
    seAsk(R, move, nu, nx, x || y ? { ok:!!x, y:(x || y)[1] } : null);
  }
  // a wrong one: the round's miss kept at once, the red flash and the app's own words (or w), then the step's words again
  function seWrong(R, nu, w){
    if(R.tries.length < 20) R.tries.push({ at:R.step - 1, uci:nu });
    if(!R.failed){ R.failed = true; gzRecord(); }
    pzWrongFeedback();
    seTell(R, w || pzStatusEl.textContent, true);
    clearTimeout(pzWrongTimer);
    pzWrongTimer = setTimeout(()=>{ if(roundPz===R && !R.done) seSay(R); }, SE_BAD);
  }
  // the better move, found: solved. good: [uci, score] of one that isn't the best ("Yours, 23. Kh1, is good too.")
  function seRight(R, move, good, w){
    R.gkGood = good; R.seMsg = ''; R.seLit = [move.from, move.to];
    R.seLit.forEach(i=>{ delete marksPz.squares[i]; });          // (a hint's color, over the lit square)
    gzEndSolved(move, w);
    seResult(R);
  }
  // a move the lists don't settle: Stockfish 16 on this device, the best move and yours from the same position (wdpAsk, with this
  // kind's own line; 12 to 18 points is looked at again, deeper). No engine or no answer: what the lists say of a listed move (own), else
  // its words, and no miss
  var SE_NEAR = { ok:(b, y, me)=>{ const d = seGap(b, y, me); return d!=null && d < DI_LIM.hold; }, close:(b, y, me)=>{ const d = seGap(b, y, me); return d!=null && d >= DI_LIM.hold - 3 && d <= DI_LIM.hold + 3; } };
  function seGap(b, y, me){ const a = diCp(b, me), z = diCp(y, me); return a==null || z==null ? null : diW(a) - diW(z); }
  var SE_WAIT = 10000;          // ms: a listed move has its answer in hand, so a slow, loading or silent Stockfish doesn't hold the board longer (nothing kept then: asked again next time)
  function seAsk(R, move, nu, nx, own){
    const P = R.replay.P, m = ghClampLabel(seQ(R) + 1, pzMoveToSAN(R.state, move, nx), 0), key = P.f+'|'+nu, was = SE_SEEN.get(key), gen = pzFetchToken;
    const say = (v)=>{ if(v.ok) seRight(R, move, [nu, v.y], 'That works too.'); else seWrong(R, nu, ''); }, on = ()=> roundPz===R && gen===pzFetchToken && !R.done && !R.phRevealed && R.wdpPend===nx;
    if(was){ say(was); return; }
    R.wdpBusy = true; R.locked = true; R.wdpPend = nx; pzSelected = null;          // (its names: pzViewState shows the move, View the solution and leaving drop it)
    renderBoardPz();
    seTell(R, SE_BW.chk(m));
    const ask = wdpAsk(P.fen0, R.solution[0], nu, R, ()=>{ if(on()) seTell(R, SE_BW.deep(m)); }, SE_NEAR);
    (own ? Promise.race([ask, new Promise(r=> setTimeout(r, SE_WAIT))]) : ask).then(v=>{
      if(!on()) return;
      R.wdpBusy = false; R.locked = false; R.wdpPend = null;
      if(R.viewPly!=null){ R.viewPly = null; pzRenderMoveList(); }          // (looking back meanwhile: the answer is about the live board)
      if(!v && own){ say(own); return; }
      if(!v){ renderBoardPz(); seTell(R, (hve.state==='failed' && hve.failWhy!=='slow' ? SE_BW.off : SE_BW.none)(m)); return; }          // (off: the engine can't start here; it is tried again with the next move)
      const a = { ok:!!v.ok, y:hrEncScore(v.y) };
      SE_SEEN.set(key, a);
      say(a);
    });
  }
  // their reply on the board, found or shown: it stays SE_STAY, or until seGo
  function seShow(R, move){
    const before = R.state, cap = diCaps(before, move), gen = pzFetchToken;
    clearTimeout(pzWrongTimer); clearTimeout(pzReplyTimer);
    removePromoPickerPz();
    clearMarksObj(marksPz);
    R.state = pzApplyMoveRaw(before, move);
    const san = pzMoveToSAN(before, move, R.state);
    R.seHit = seHitOf(R, move, san); R.seMsg = '';
    R.sanMoves.push(san); R.plyStates.push(R.state);
    R.locked = true; R.viewPly = null; pzSelected = null;
    pzRenderMoveList();
    animatePieceMove(pzBoardEl, move.from, move.to, renderBoardPz);
    playSoundSequence(pzMoveSoundKeys(R.state, move, cap));
    pzStatusEl.style.color = '';
    if(!R.phRevealed) pzStatusEl.textContent = SE_BW.back(seMine(R));
    pzRefreshTurnCard();
    pzReplyTimer = setTimeout(()=>{ if(roundPz===R && gen===pzFetchToken) seGo(); }, SE_STAY);
  }
  // on from their reply: its time is up, or a click, a tap, Enter or the Right arrow
  function seGo(){
    if(!seWait()) return;
    const R = roundPz, next = R.seNext;
    clearTimeout(pzReplyTimer);
    R.seNext = null;
    seBack(R);
    if(next) pzReplyTimer = setTimeout(next, 550);          // the solution goes on with the better move, at its own pace
  }
  // back to before your move: step 2, your side to move. The reply leaves the move list and the arrow keys; your flip stays; no sound
  function seBack(R){
    const me = R.replay.G.me==='b' ? 'b' : 'w', q = seQ(R), d = dragBoards.get(pzBoardEl);
    if(d && d.cancel) d.cancel();          // (a piece in hand)
    R.state = R.plyStates[q];
    R.plyStates.length = q + 1; R.sanMoves.length = q;
    R.viewPly = null; R.solIndex = 0; R.step = 2; R.solverColor = me;
    R.solution = [gzCastleNorm(R.state, R.replay.P.best[0])];
    pzSelected = null; pzPreClickSelected = null;
    clearMarksObj(marksPz);
    R.locked = !!R.phRevealed;
    document.getElementById('pz-side-dot').className = 'side-dot '+me;
    document.getElementById('pz-hud-mode-text').textContent = (me==='w' ? 'WHITE' : 'BLACK')+' TO MOVE';
    if(!R.phRevealed) seSay(R);
    pzRefreshTurnCard(); pzRenderMoveList(); renderBoardPz();
  }
  // View the solution (each step of pzRevealSolution asks first): in step 1 their reply goes on the board, unless you found it, stays
  // as long as a found one, then the step back, and `next` plays the better move. True: this step is taken over
  function seSolve(next){
    const R = roundPz;
    R.seMsg = ''; pzStatusEl.style.color = '';
    if(R.step===2){
      if(!R.seLit){ R.seLit = [pzAlgToIdx(R.solution[0].slice(0, 2)), pzAlgToIdx(R.solution[0].slice(2, 4))]; clearMarksObj(marksPz); pzSelected = null; }
      seTurn();
      return false;
    }
    R.seNext = next;
    if(R.seHit){ seGo(); return true; }
    seShow(R, pzApplyUCI(R.state, gzCastleNorm(R.state, R.solution[0])).move);
    return true;
  }
  // ---- the result: three lines, [letter, words] each: your ?? and what it cost, what it ran into, what holds and the next day ----
  function seLines(R){
    const P = R.replay.P, G = R.replay.G, me = G.me==='b' ? 'b' : 'w', q = seQ(R), sc = (t)=> ghbScoreText(diDec(t), me), one = (u)=> gzLineSan(P.fen0, [gzCastleNorm(R.plyStates[q], u)], q);
    const a = diCp(diDec(P.sc && P.sc[0]), me), z = diCp(diDec(P.sc && P.sc[2]), me), res = { loss:'lost', draw:'drew', win:'won' }[G.res], best = R.solution[0], good = R.gkGood ? gzCastleNorm(R.plyStates[q], String(R.gkGood[0])) : '';
    const ok = (Array.isArray(P.ok) ? P.ok : []).filter(x=> Array.isArray(x) && x[0] && !(seBehind(P, x, me) >= SE_SURE.ok)).map(x=> gzCastleNorm(R.plyStates[q], x[0])).filter(u=> u!==best && u!==good);
    let t = 'Best: '+one(best)+(P.best[1] ? ', '+sc(P.best[1]) : '')+'.';
    if(good) t += ' Yours, '+one(good)+', is good too.';
    if(ok.length) t += ' Also good: '+ok.slice(0, 3).map(one).join(', ')+(ok.length > 3 ? ' and others' : '')+'.';
    const A = GZ.A.get(P.f);
    if(A && A.lv >= GZ_LEARNED) t += ' Learned.';
    else if(A && A.due > 0) t += ' Next: '+ctDay(gzDayTs(A.due))+'.';
    const S = SP_PLAY;
    if(gzRunLast()) t += ' Run done: '+Array.from(S.first.values()).filter(c=> c==='s').length+' of '+S.n0+' on the first try.';
    return [
      ['', 'In the game: '+seMine(R)+(a!=null && z!=null ? ', '+sc(P.sc[0])+' \u2192 '+sc(P.sc[2])+' (cost '+Math.round(diW(a) - diW(z))+' points)' : '')+(res ? ', '+res : '')+'.'],
      [R.seHit.L, 'It ran into '+R.seHit.name+R.seHit.w+'.'],
      ['', t]];
  }
  function seSubLine(R){ return seLines(R).map(x=> x[1]).join(' '); }
  // the lines in the banner (the "solved it" box copies them), and the phone's line
  function seResult(R){
    pzResultSub.textContent = '';
    seLines(R).forEach(([L, t], i)=>{ const l = ghEl('span', 'se-l'); if(i) pzResultSub.appendChild(document.createTextNode(' ')); seFill(l, L, t); pzResultSub.appendChild(l); });
    seLine();
  }
  // on sooner from their reply: a click, a tap, Enter or the Right arrow, before the board's own Right arrow gets it. Only a press that
  // began after the reply was on the board (the lift that played it is no answer), on this screen or the bare page around it, never on
  // a button, a link, the move list or a panel over the page
  (function seWire(){
    const own = 'button, a, input, select, textarea, label, summary, [role="button"], #pz-movelist';
    let down = 0, x = 0, y = 0;
    const can = ()=> seWait() && currentView==='play-puzzle' && !document.querySelector('.modal-overlay.active, .next-overlay.active, .vs-overlay.active');
    const at = (e)=>{ const t = e.target; return !!t && !!t.closest && !t.closest(own) && (!!t.closest('#view-play-puzzle') || t.id==='wrap' || t===document.body || t===document.documentElement); };
    document.addEventListener('pointerdown', (e)=>{ down = performance.now(); x = e.clientX; y = e.clientY; }, true);
    document.addEventListener('pointerup', (e)=>{          // a finger or a pencil: iOS sends no click for a tap on plain page
      if((e.pointerType!=='touch' && e.pointerType!=='pen') || !can() || annoHoldActive || down <= roundPz.seHit.at || Math.hypot(e.clientX - x, e.clientY - y) > ANNO_HOLD_SLOP || !at(e)) return;
      annoSwallowClickNear(e.clientX, e.clientY);          // (the click that may follow is this tap's)
      seGo();
    }, true);
    document.addEventListener('click', (e)=>{
      if(!can() || down <= roundPz.seHit.at || !at(e)) return;
      e.preventDefault(); e.stopPropagation();
      seGo();
    }, true);
    document.addEventListener('keydown', (e)=>{
      if((e.key!=='Enter' && e.key!=='ArrowRight') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !can()) return;
      const a = document.activeElement;
      if(e.key==='Enter' ? !!a && a.matches(own) && a.matches(':focus-visible') : !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || !pzIsLiveView()) return;          // (Enter on a button you tabbed to is the button's, not on one a click left behind; looking back, the arrow steps on)
      e.preventDefault(); e.stopPropagation();
      seGo();
    }, true);
  })();
