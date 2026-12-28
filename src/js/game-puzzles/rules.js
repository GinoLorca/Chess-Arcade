  /* ---- Puzzles: the rules (build step 4; spec 5-8), as pure functions over an engine interface. A game's whole check is one
     generator, gzGame(g, o): it yields one engine request at a time, { fen, k, nodes, why }, and takes back hve.multi's
     answer, { lines:[{ score (White's side), ucis, depth }], nodes, ms }; it returns what the game gives. gzDrive runs one
     over any `ask` (the kit's fake engine, or the job's own loop, which keeps the generator across stops and asks again).
     One scale: Lichess's winning chances (Win%) from your side, capped at +-10.00, a mate for either side +-10.00, a missing
     score null (never 0.00). The lines are Win% at their centipawn anchors, so "+2.00 or better" counts +2.00 itself ---- */
  function gzW(cp){ return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }
  var GZ_WIN = gzW(200), GZ_CRUSH = gzW(700), GZ_SLIP = 15, GZ_GAP = 15, GZ_RISE = 15;
  var GZ_CAND = { q:gzW(150), drop:7, after:gzW(250) };              // a candidate before the check: looser than the lines
  var GZ_CAP = { items:2, checks:4, line:3, mate:5, tries:3, moves:40 };      // per game; your moves in a line; a mate's length; (b)'s tries; Win it again's moves
  var GZ_NODES = { scan:20000, multi:250000, one:150000, judge:60000 };
  var GZ_V = 1, GZ_SV = 1;                                            // the rules' version, the scan's version (spec 9.6)
  // a score capped at +-10.00 (cp), a mate for either side as +-10.00; nothing (or "mated", mate 0) is null
  function gzCap(s){
    if(!s || typeof s.value!=='number' || !isFinite(s.value)) return null;
    if(s.type==='mate') return s.value ? { type:'cp', value:s.value > 0 ? 1000 : -1000 } : null;
    return { type:'cp', value:Math.max(-1000, Math.min(1000, s.value)) };
  }
  function gzWin(s, me){ const c = gzCap(s); return c ? hpfWinPct(c, me) : null; }
  // a mate for `me` in N (N > 0), against `me` (N < 0), or null (no mate)
  function gzMateFor(s, me){ return s && s.type==='mate' && s.value ? (me==='w' ? s.value : -s.value) : null; }
  // the clean test (8.3): no second move, or the second best is a slip too by the same line
  function gzClean(W1, W2){ return W2==null || (W2 < GZ_WIN && W1 - W2 >= GZ_GAP); }
  // the slip rule (6.2): the move cost 15+ points and left you under +2.00
  function gzSlip(W1, Wp){ return W1!=null && Wp!=null && W1 - Wp >= GZ_SLIP && Wp < GZ_WIN; }
  function gzUci(m){ return idxToAlg(m.from) + idxToAlg(m.to) + (m.promotion || ''); }
  // a terminal position, scored off the board (hvTerminal's scores): the side to move mated, else 0.00
  function gzOff(x){ return x.term==='mate' ? { type:'mate', value:x.turn==='w' ? -1 : 1 } : { type:'cp', value:0 }; }
  function gzFirst(a){ return a && a.lines && a.lines[0] ? a.lines[0].score : null; }
  function gzFirstUci(a){ return a && a.lines && a.lines[0] && a.lines[0].ucis ? a.lines[0].ucis[0] || '' : ''; }
  // a position from its FEN (a line's own positions): its legal-move count and terminal kind (no legal move, dead position)
  function gzNodeOf(st, ply, half){
    const f = pzStateToFEN(st, ply).split(' ');
    f[4] = String(half);
    const legal = pzAllLegalMoves(st).length;
    const term = !legal ? (pzIsInCheck(st, st.turn) ? 'mate' : 'stalemate') : hvInsufficient(st.board) ? 'insufficient' : '';
    return { st, ply, half, fen:f.join(' '), f:f.slice(0, 4).join(' '), turn:st.turn, legal, term };
  }
  function gzStateAt(fen, ply){ const st = hvStateFromFen(fen); return gzNodeOf(st, ply, Number(String(fen).split(' ')[4]) || 0); }
  function gzPlay(x, uci){
    if(!x || !uci) return null;
    const m = pzAllLegalMoves(x.st).find(y=> gzUci(y)===uci);
    if(!m) return null;
    const pc = x.st.board[m.from], cap = !!x.st.board[m.to] || !!m.isEP;
    return gzNodeOf(pzApplyMoveRaw(x.st, m), x.ply + 1, (pc && pc.type==='p') || cap ? 0 : x.half + 1);
  }
  // one replay of a game (spec 9.5): each position's FEN with its real counters, fen4, side to move, legal-move count, the
  // terminal kind (mate, stalemate, insufficient, threefold, fifty: hvTerminal's rules) and how often it has come up; each
  // move as UCI. In slices: `until` (a performance.now() time) stops it, and calling it again with the same `A` goes on
  function gzPositions(g, A, until){
    if(!A){
      const toks = gaToks(g);
      A = { toks, n:toks.length, P:[], ucis:[], seen:new Map(), st:pzStartPosition(), half:0, i:0, done:false, ok:true };
      gzPosPush(A);
    }
    while(A.i < A.n){
      const mv = rpSanToMove(A.st, A.toks[A.i]);
      if(!mv){ A.ok = false; break; }                     // a move it can't read: no puzzles from this game
      A.ucis.push(gzUci(mv));
      A.half = mv.piece==='p' || mv.captured || mv.isEP ? 0 : A.half + 1;
      A.st = pzApplyMoveRaw(A.st, mv);
      A.i++;
      gzPosPush(A);
      if(until && A.i < A.n && performance.now() > until) return A;      // at least one move a slice
    }
    A.done = true;
    A.st = null;
    return A;
  }
  function gzPosPush(A){
    const st = A.st, p = A.P.length, f = pzStateToFEN(st, p).split(' ');
    f[4] = String(A.half);
    const f4 = f.slice(0, 4).join(' '), rep = (A.seen.get(f4) || 0) + 1;
    A.seen.set(f4, rep);
    const legal = pzAllLegalMoves(st).length;
    const term = !legal ? (pzIsInCheck(st, st.turn) ? 'mate' : 'stalemate') : hvInsufficient(st.board) ? 'insufficient' : rep >= 3 ? 'threefold' : A.half >= 100 ? 'fifty' : '';
    A.P.push({ fen:f.join(' '), f:f4, turn:st.turn, legal, term, rep });
  }
  // the series (spec 7), one source a game: its review, else Lichess's analysis (through ojLiSeries; a
  // gap at one of your turns or right after your move: not used), else the Stockfish scan (your turns and the final
  // position; `todo` lists what the engine must score). A terminal position is always scored off the board
  function gzSeries(g, me, A, R){
    const P = A.P, n = A.n, id = String(g.id), e = (R || ojRevs())[id];
    const fix = (S)=>{ for(let p = 0; p <= n; p++) if(P[p].term) S[p] = gzOff(P[p]); return S; };
    if(n && e && e.n===n && typeof e.e==='string' && e.h===gnFnv(A.toks.join(' '))){
      const t = e.e.split(',');
      if(t.length===n + 1) return { src:'r', S:fix(t.map(x=> x==='' ? null : hrDecScore(x))) };
    }
    const ev = n ? ojLiSeries(g, n) : null;               // interior gaps stay null: tested here
    if(ev){
      let gap = false;
      for(let q = 1; q < n && !gap; q++) if(P[q].turn===me && (ev[q]==null || ev[q + 1]==null)) gap = true;
      if(!gap) return { src:'l', S:fix(ev.slice()) };
    }
    const S = new Array(n + 1).fill(null), todo = [];
    for(let p = 1; p <= n; p++){
      if(P[p].turn!==me && p!==n) continue;
      if(P[p].term){ S[p] = gzOff(P[p]); continue; }
      todo.push(p);
    }
    return { src:'s', S, todo };
  }
  // the score after your move at q: the next position for a full series; your next turn for a scan (their reply can't raise
  // your true score), or the final position when the game ended there
  function gzAfter(J, q){ return J.full || q + 1===J.n ? J.S[q + 1] : J.S[q + 2]; }
  // the slip candidates (6.1): +1.50 or better, a drop of 7+, under +2.50 after; a repeated position only at its biggest drop
  function gzCandidates(J){
    const P = J.P, me = J.me, out = [];
    for(let q = 1; q < J.n; q++){
      const x = P[q];
      if(x.turn!==me || x.legal < 2 || x.term) continue;
      const Wq = gzWin(J.S[q], me), Wa = gzWin(gzAfter(J, q), me);
      if(Wq==null || Wa==null) continue;
      if(Wq >= GZ_CAND.q && Wq - Wa >= GZ_CAND.drop && Wa < GZ_CAND.after) out.push({ q, drop:Wq - Wa });
    }
    const best = new Map();
    out.forEach(c=>{ const f = P[c.q].f, b = best.get(f); if(!b || c.drop > b.drop) best.set(f, c); });
    return out.filter(c=> best.get(P[c.q].f)===c);
  }
  // the mate candidates: Analytics' own rule on a full series (gaMates, your side, missed x / drawn d / still winning w),
  // else the scan's: a mate in 5 or fewer for you, none after your move (w when you were still +7.00 or better after it)
  function gzMateCands(J){
    const P = J.P, me = J.me, n = J.n, out = [];
    // q < n: a draw agreed with you to move and a mate on the board (gaMates' d closed at n + 1) is left out in R1, as the kit's
    // oracle (I10) reads it: no game move at that position, so no step 2 and no "your move" words (open for the user, 2026-11-21)
    const ok = (q)=> q >= 1 && q < n && P[q].turn===me && !P[q].term && P[q].legal >= 2;
    if(J.full){
      gaMates(J.S, n, J.g, me).forEach(it=>{
        if(it.side!=='m' || !(it.out==='x' || it.out==='d' || it.out==='w')) return;
        const q = gaMateQ(it);
        if(ok(q)) out.push({ q, bucket:it.out==='w' ? 'w' : 'x' });
      });
    } else {
      for(let q = 1; q < n; q++){
        if(!ok(q)) continue;
        const m = gzMateFor(J.S[q], me), a = gzAfter(J, q), ma = gzMateFor(a, me);
        if(m!=null && m >= 1 && m <= GZ_CAP.mate && !(ma!=null && ma > 0)) out.push({ q, bucket:(gzWin(a, me) || 0) >= GZ_CRUSH ? 'w' : 'x' });
      }
    }
    return out;
  }
  // every mating move of the side to move, as UCI, sorted (gaMates1's loop, collecting): a rules mate's stored answer
  function gzMate1Moves(st){
    const c = st.turn, o = c==='w' ? 'b' : 'w', B = st.board, out = [];
    for(let i = 0; i < 64; i++){
      const p = B[i];
      if(!p || p.color!==c) continue;
      const ms = pzPseudoMovesFor(st, i);
      for(let j = 0; j < ms.length; j++){
        const nx = pzApplyMoveRaw(st, ms[j]);
        if(!gaMmChk(nx.board, o) || gaMmChk(nx.board, c)) continue;          // gives check, and legal
        if(!gaMmAny(nx)) out.push(gzUci(ms[j]));
      }
    }
    return out.sort();
  }
  // the mates in 1 by Chess Arcade's rules (6.3; gaMmCheck's [p, played]): not played, not mated one move later (a slower
  // mate, kept), not converted on the spot (the game ended at that ply in your win by resignation, time or abandonment)
  function gzRulesMates(J, mm){
    const P = J.P, n = J.n, played = new Set((mm || []).filter(x=> x[1]).map(x=> x[0])), out = [];
    const conv = J.res==='win' && /^(resign|outoftime|timeout|abandoned)$/.test(J.g.status || '');
    (mm || []).forEach(([p, pl])=>{
      if(pl || played.has(p + 2) || (p===n && conv)) return;
      const q = p - 1;
      if(q < 1 || !P[q] || P[q].turn!==J.me) return;
      const mates = gzMate1Moves(hvStateFromFen(P[q].fen));
      if(mates.length) out.push({ q, mates });
    });
    return out;
  }
  // the order the candidates are checked in (6.5): the decisive slip (games you didn't win: your last candidate after which
  // the series never again reached +2.00), the missed mates (engine and rules, by move), the biggest other drops, the
  // still-winning mates
  function gzOrder(J, cands, mates, rules){
    const S = J.S, me = J.me, won = J.res==='win', order = [];
    let dec = null;
    if(!won) for(let i = cands.length - 1; i >= 0 && !dec; i--){
      const c = cands[i];
      let ok = true;
      for(let x = c.q + 1; x <= J.n && ok; x++){ const w = gzWin(S[x], me); if(w!=null && w >= GZ_WIN) ok = false; }
      if(ok) dec = c;
    }
    if(dec) order.push(['slip', dec]);
    const pri2 = mates.filter(m=> m.bucket==='x').map(m=> ['mate', m]).concat(rules.map(r=> ['rules', r]));
    pri2.sort((a, b)=> a[1].q - b[1].q);                 // stable: an engine mate before a rules mate at the same move
    pri2.forEach(x=> order.push(x));
    cands.filter(c=> c!==dec).sort((a, b)=> b.drop - a.drop || a.q - b.q).forEach(c=> order.push(['slip', c]));
    mates.filter(m=> m.bucket==='w').forEach(m=> order.push(['mate', m]));
    return order;
  }
  // a slip candidate checked (8.2): step 1 at q (k=2), step 2 after your game move (k=1), the clean test, then the line
  // (a Finish the job puzzle) or the (a) guard (a Win it again item)
  function* gzCheckSlip(J, q){
    const P = J.P, me = J.me, x = P[q];
    const A = yield { fen:x.fen, k:2, nodes:GZ_NODES.multi, why:'step 1' };
    const L1 = A.lines[0], L2 = A.lines[1] || null, gm = J.ucis[q];
    if(!L1){ J.why.push('q'+q+': no line'); return null; }
    if(gm===L1.ucis[0]){ J.why.push('q'+q+': the engine\u2019s move'); return null; }
    const m = gzMateFor(L1.score, me);
    if(m!=null && m > 0 && m <= GZ_CAP.mate) return yield* gzCheckMate(J, q, A);
    const W1 = gzWin(L1.score, me), W2 = L2 ? gzWin(L2.score, me) : null;
    if(!(W1 >= GZ_WIN)){ J.why.push('q'+q+': not winning at the check'); return null; }
    const p = q + 1, sp = P[p].term ? gzOff(P[p]) : gzFirst(yield { fen:P[p].fen, k:1, nodes:GZ_NODES.one, why:'step 2' });
    const Wp = gzWin(sp, me);
    if(!gzSlip(W1, Wp)){ J.why.push('q'+q+': no slip at the check'); return null; }
    const it = { q, f:x.f, fen:x.fen, gm, w1:L1.score, w2:L2 ? L2.score : null, wp:sp, d:[A.nodes || 0, L1.depth || 0], term:P[p].term };
    if(gzClean(W1, W2)){
      const ln = yield* gzLineJob(J, q, L1.ucis[0]);
      if(!ln.line){ J.why.push('q'+q+': the line dropped it ('+ln.why+')'); return null; }
      return Object.assign(it, { kind:'job', line:ln.line, end:ln.end });
    }
    // (a), several moves keep the win: their best reply to L1, then a check at your next turn must still read +2.00
    const n1 = gzPlay(gzStateAt(x.fen, q), L1.ucis[0]);
    if(n1 && !n1.term){
      const n2 = gzPlay(n1, gzFirstUci(yield { fen:n1.fen, k:1, nodes:GZ_NODES.one, why:'(a) reply' }));
      if(n2 && !n2.term){
        const w = gzWin(gzFirst(yield { fen:n2.fen, k:1, nodes:GZ_NODES.one, why:'(a) guard' }), me);
        if(w!=null && w >= GZ_WIN) return Object.assign(it, { kind:'win', wb:'a', w0:L1.score, crush:W1 >= GZ_CRUSH });
      }
    }
    J.why.push('q'+q+': the (a) guard failed');
    return null;
  }
  // the line (8.4, lichess-puzzler's cook_advantage): their best reply, then step 1 again at your next turn (always: the
  // abort guard). Repeated (in the game up to q, or in the line) or under +2.00: the whole puzzle dropped; the clean test
  // failing, a terminal position or 3 of your moves: the line ends. A last move that was your only legal one is trimmed
  function* gzLineJob(J, q, first){
    const P = J.P, me = J.me, seen = new Set();
    for(let i = 0; i <= q; i++) seen.add(P[i].f);
    let b = gzPlay(gzStateAt(P[q].fen, q), first), mine = 1, end = null;
    const line = [first], legalAt = [P[q].legal];
    while(b && !b.term){
      const r = gzFirstUci(yield { fen:b.fen, k:1, nodes:GZ_NODES.one, why:'reply' });
      const b2 = gzPlay(b, r);
      if(!b2) break;
      if(b2.term){ if(!(gzWin(gzOff(b2), me) >= GZ_WIN)) return { line:null, why:'a draw at the next turn' }; break; }      // scored off the board (8.4)
      const c = yield { fen:b2.fen, k:2, nodes:GZ_NODES.multi, why:'next turn' };
      const C1 = c.lines[0], C2 = c.lines[1] || null;
      if(!C1) break;
      const W1 = gzWin(C1.score, me), W2 = C2 ? gzWin(C2.score, me) : null;
      end = C1.score;
      if(seen.has(b2.f)) return { line:null, why:'it repeats a position' };
      if(!(W1 >= GZ_WIN)) return { line:null, why:'not winning at the next turn' };
      if(!gzClean(W1, W2) || mine >= GZ_CAP.line) break;
      seen.add(b.f); seen.add(b2.f);
      legalAt.push(b2.legal);
      line.push(r, C1.ucis[0]);
      b = gzPlay(b2, C1.ucis[0]);
      mine++;
    }
    if(mine > 1 && legalAt[legalAt.length - 1] < 2) line.length -= 2;
    return { line, end };
  }
  // a mate checked (8.5): L1 a mate in N <= 5; step 2 after your game move says how it ended (kept a mate of any length:
  // none, asked first; drawn d; still winning w; x); for a mate in 2 or more, when L2 mates no slower, a k=3 look (a third:
  // Win it again c), else L2 is step 1's alternate. A mate in 1 never gets that look: the puzzle board takes any checkmate
  // (8.6), so every mating move is an answer
  function* gzCheckMate(J, q, A){
    const P = J.P, me = J.me, x = P[q], gm = J.ucis[q];
    if(!A) A = yield { fen:x.fen, k:2, nodes:GZ_NODES.multi, why:'mate step 1' };
    const L1 = A.lines[0], L2 = A.lines[1] || null, N = L1 ? gzMateFor(L1.score, me) : null;
    if(L1 && gm===L1.ucis[0]){ J.why.push('q'+q+': you played the mate'); return null; }
    if(N==null || N <= 0 || N > GZ_CAP.mate){ J.why.push('q'+q+': no mate at the check'); return null; }
    const p = q + 1, sp = P[p].term ? gzOff(P[p]) : gzFirst(yield { fen:P[p].fen, k:1, nodes:GZ_NODES.one, why:'mate step 2' });
    const mp = gzMateFor(sp, me);
    if(mp!=null && mp > 0){ J.why.push('q'+q+': your move kept a mate'); return null; }
    const m2 = L2 ? gzMateFor(L2.score, me) : null;
    if(N > 1 && m2!=null && m2 > 0 && m2 <= N){
      const A3 = yield { fen:x.fen, k:3, nodes:GZ_NODES.multi, why:'mate k=3' };
      const m3 = A3.lines[2] ? gzMateFor(A3.lines[2].score, me) : null;
      if(m3!=null && m3 > 0 && m3 <= N) return { q, f:x.f, fen:x.fen, gm, kind:'win', wb:'c', w0:L1.score, crush:true, n:N, w1:L1.score, d:[A.nodes || 0, L1.depth || 0] };
    }
    const mo = P[p].term && P[p].term!=='mate' ? 'd' : (gzWin(sp, me) || 0) >= GZ_CRUSH ? 'w' : 'x';
    const ml = yield* gzMateLine(J, q, L1, L2, N);
    if(!ml.line){ J.why.push('q'+q+': the mate line broke'); return null; }
    return { q, f:x.f, fen:x.fen, gm, kind:'mate', n:N, line:ml.line, alt:ml.alt, mo, w1:L1.score, w2:L2 ? L2.score : null, wp:sp, end:ml.end, d:[A.nodes || 0, L1.depth || 0] };
  }
  // the mate's line: your moves are each check's best, their replies Stockfish's; at each later step a k=2 check must still
  // mate within the moves left (else dropped), and a second move that mates no slower is that step's alternate; at most 5
  function* gzMateLine(J, q, L1, L2, N){
    const P = J.P, me = J.me, alt = [];
    if(L2){ const m2 = gzMateFor(L2.score, me); if(m2!=null && m2 > 0 && m2 <= N) alt.push([1, L2.ucis[0]]); }
    let b = gzPlay(gzStateAt(P[q].fen, q), L1.ucis[0]), left = N - 1, step = 1, end = L1.score;
    const line = [L1.ucis[0]];
    while(left > 0 && step < GZ_CAP.mate && b && !b.term){
      const R = gzFirstUci(yield { fen:b.fen, k:1, nodes:GZ_NODES.one, why:'mate reply' });
      const b2 = gzPlay(b, R);
      if(!b2) break;
      if(b2.term) return { line:null };                    // their reply ended the game (a stalemate, a dead position): no mate left
      const c = yield { fen:b2.fen, k:2, nodes:GZ_NODES.multi, why:'mate next' };
      step++;
      const C1 = c.lines[0], m1 = C1 ? gzMateFor(C1.score, me) : null;
      if(m1==null || m1 <= 0 || m1 > left) return { line:null };
      const C2 = c.lines[1], m2 = C2 ? gzMateFor(C2.score, me) : null;
      if(m2!=null && m2 > 0 && m2 <= m1) alt.push([step, C2.ucis[0]]);
      line.push(R, C1.ucis[0]);
      end = C1.score;
      b = gzPlay(b2, C1.ucis[0]);
      left = m1 - 1;
    }
    return { line, alt, end };
  }
  // Win it again (b) (6.4): a game you lost or drew with a turn at +2.00 or better and nothing kept: a leak starts at your
  // last winning turn, a time loss at the first turn of the final unbroken winning run; one k=1 check must confirm +2.00
  // (else the next turn back, or on, at most 3 tries)
  function* gzCheckB(J){
    const P = J.P, S = J.S, n = J.n, me = J.me, mineT = [];
    for(let p = 1; p <= n; p++) if(P[p].turn===me) mineT.push(p);
    const win = mineT.filter(p=> S[p]!=null && gzWin(S[p], me) >= GZ_WIN);
    if(!win.length) return null;
    const timeloss = J.g.status==='outoftime' && J.res==='loss';
    let tries;
    if(timeloss){
      let cur = [], last = [];
      mineT.forEach(p=>{ const w = gzWin(S[p], me); if(w!=null && w >= GZ_WIN){ cur.push(p); last = cur; } else cur = []; });
      tries = last.slice(0, GZ_CAP.tries);
    } else tries = win.slice().reverse().slice(0, GZ_CAP.tries);
    for(const t of tries){
      if(P[t].term) continue;
      const c = gzFirst(yield { fen:P[t].fen, k:1, nodes:GZ_NODES.one, why:'(b)' }), w = gzWin(c, me);
      if(w!=null && w >= GZ_WIN) return { q:t, f:P[t].f, fen:P[t].fen, gm:J.ucis[t] || '', kind:'win', wb:'b', w0:c, crush:w >= GZ_CRUSH, timeloss, since:Math.floor(t / 2) + 1 };
    }
    J.why.push('(b) not confirmed');
    return null;
  }
  // one game, the whole check (spec 6-8). o: { me ('w'|'b'), R (the reviews), mm (the rules check's [[p, played]]; default
  // gaMmCheck), series ({ src, S } kept from an earlier look: no scan), pos (gzPositions' result, or a part of it) }
  function* gzGame(g, o){
    o = o || {};
    const me = o.me || (ghMyColor(g, ghMe())==='white' ? 'w' : 'b');
    const A = o.pos && o.pos.done ? o.pos : gzPositions(g, o.pos);
    const J = { g, me, P:A.P, ucis:A.ucis, toks:A.toks, n:A.n, res:ghGameResult(g, ghMe()), why:[], S:null, src:'', full:false };
    const out = { id:String(g.id), me, n:A.n, ucis:A.ucis, src:'', S:null, checks:0, checked:[], unchecked:[], items:[], cands:[], mates:[], rules:[], why:J.why, res:J.res };
    if(!A.ok || !A.n){ out.err = 'moves'; return out; }
    if(o.series && Array.isArray(o.series.S) && o.series.S.length===A.n + 1){ J.src = o.series.src; J.S = o.series.S.slice(); }
    else {
      const sr = gzSeries(g, me, A, o.R);
      J.src = sr.src; J.S = sr.S;
      if(sr.src==='s') for(const p of sr.todo) J.S[p] = gzFirst(yield { fen:A.P[p].fen, k:1, nodes:GZ_NODES.scan, why:'scan' });
    }
    J.full = J.src!=='s';
    out.src = J.src; out.S = J.S;
    let cands = gzCandidates(J);
    const mates = gzMateCands(J), mq = new Set(mates.map(m=> m.q));
    cands = cands.filter(c=> !mq.has(c.q));
    const rules = gzRulesMates(J, o.mm!==undefined ? o.mm : gaMmCheck(g, me));
    out.cands = cands.map(c=> c.q); out.mates = mates.map(m=> m.q).sort((a, b)=> a - b); out.rules = rules.map(r=> r.q);
    // one position, one item a game (6.5: a position that comes up again is never a second item); a rules mate in 1 at a move the
    // engine also checks waits for that look and is used only when it gives nothing (6.3: the engine's record wins), so it never
    // takes the game's second slot from a later candidate
    const order = gzOrder(J, cands, mates, rules), engQ = new Set(order.filter(x=> x[0]!=='rules').map(x=> x[1].q));
    const wait = new Map(order.filter(x=> x[0]==='rules' && engQ.has(x[1].q)).map(x=> [x[1].q, x[1]]));
    const has = (q)=> out.items.some(i=> i.f===A.P[q].f);
    const rulesItem = (c)=> ({ q:c.q, f:A.P[c.q].f, fen:A.P[c.q].fen, gm:A.ucis[c.q], kind:'mate', n:1, src:'m', line:[c.mates[0]], mates:c.mates, rules:true });
    const fallback = (q)=>{ const r = wait.get(q); if(r && out.items.length < GZ_CAP.items && !has(q)) out.items.push(rulesItem(r)); wait.delete(q); };
    for(const [kind, c] of order){
      if(has(c.q)) continue;
      if(kind==='rules' && engQ.has(c.q)) continue;
      if(out.items.length >= GZ_CAP.items){ out.unchecked.push(c.q); continue; }
      if(kind==='rules'){ out.items.push(rulesItem(c)); continue; }
      if(out.checks >= GZ_CAP.checks){ out.unchecked.push(c.q); fallback(c.q); continue; }
      out.checks++; out.checked.push(c.q);
      const it = kind==='mate' ? yield* gzCheckMate(J, c.q, null) : yield* gzCheckSlip(J, c.q);
      if(it){ it.src = J.src; out.items.push(it); } else fallback(c.q);
    }
    if(J.res!=='win' && !out.items.length){ const b = yield* gzCheckB(J); if(b){ b.src = J.src; out.items.push(b); } }
    out.items.forEach(it=> gzFacts(J, it));
    return out;
  }
  // how you got there (6.2), read from the series (a null ends it): "after their mistake" (your previous turn under +2.00,
  // a rise of 15+ to q) or "winning since move N" (the first of your unbroken run of turns at +2.00 or better ending at q)
  function gzFacts(J, it){
    const S = J.S, me = J.me, q = it.q, Wq = gzWin(S[q], me), Wpr = q >= 2 ? gzWin(S[q - 2], me) : null;
    if(Wq!=null && Wpr!=null && Wpr < GZ_WIN && Wq - Wpr >= GZ_RISE){ it.fl = 'their'; delete it.since; return it; }
    let t = q;
    if(Wq!=null && Wq >= GZ_WIN) while(t - 2 >= 1 && S[t - 2]!=null && gzWin(S[t - 2], me) >= GZ_WIN) t -= 2;
    it.fl = 'since'; it.since = Math.floor(t / 2) + 1;
    return it;
  }
  // a generator run to its end over `ask(request) -> Promise<answer | null>`; a null (a stopped search) asks again, twice
  // at most, then gives up (null)
  async function gzDrive(gen, ask){
    let r = gen.next();
    while(!r.done){
      let a = null;
      for(let i = 0; i < 3 && !a; i++) a = await ask(r.value);
      if(!a) return null;
      r = gen.next(a);
    }
    return r.value;
  }
  // the series kept with the game record (spec 9.6, 13.4): hrEncScore tokens, '' for a position with no score
  function gzEncS(S){ return (S || []).map(x=> x ? hrEncScore(x) : '').join(','); }
  function gzDecS(t){ return String(t || '').split(',').map(x=> x==='' ? null : hrDecScore(x)); }
  // the card facts an item keeps (13.4), so a card, a due count and "Open the game" never need the game in memory
  function gzCardFacts(g, me, q, u){
    const P = ghPlayers(g, u), C = kmClock(g, q + 1), x = EG.get(g.id), n = gaToks(g).length;
    let ph = '';
    if(x && x.all && x.n===n) ph = 'ome'[hpfPhaseOf({ mid:x.m, end:x.s, N:x.n }, Math.min(q, x.n))];
    const cl = g.clock && Number(g.clock.initial) > 0 ? String(g.clock.initial)+'+'+String(g.clock.increment || 0) : '';
    return { opp:ghOppName(P.opp), oppR:P.opp.rating!=null ? Number(P.opp.rating) : null, myR:P.mine.rating!=null ? Number(P.mine.rating) : null, me,
      at:Number(g.createdAt) || 0, site:g.site==='cc' ? 'c' : 'l', speed:g.speed || '', tc:cl, ph, clk:C ? [C.me, C.spent, C.trouble ? 1 : 0] : null };
  }
  // the store's records for one looked-at game (13.4): its game record, and each item with its card facts and what a later
  // theme tagger needs (the user, 2026-11-21: "if I keep blundering the same kind of way"): the start FEN, the solution
  // line, your game move (gm, UCI) and their move before it (pm, UCI); each attempt's result goes in the attempts store
  function gzRecords(g, out, u){
    const toks = gaToks(g), me = out.me, enc = (s)=> s ? hrEncScore(s) : '';
    const rec = { id:out.id, h:gnFnv(me+'|'+toks.join(' ')), sv:GZ_SV, v:GZ_V, src:out.src, at:ghoBriefNow(), s:gzEncS(out.S), n:out.checks, k:[] };
    const items = out.items.map(it=>{
      const G = Object.assign({ id:out.id, q:it.q, san:toks[it.q] || '', toks:toks.slice(0, it.q).join(' '), gm:it.gm || '', pm:'', src:it.src, res:out.res, fl:it.fl, len:toks.length },
        gzCardFacts(g, me, it.q, u), { u:String(u || '').toLowerCase() });      // whose game (the Lichess account): another account's never shows
      G.pm = (out.ucis && out.ucis[it.q - 1]) || '';
      if(it.fl==='since') G.since = it.since;
      if(it.kind==='mate') G.mo = it.rules ? 'r' : it.mo;
      if(it.kind==='win'){ G.wb = it.wb; G.w0 = enc(it.w0); G.crush = !!it.crush; if(it.timeloss) G.tl = 1; }
      const p = { f:it.f, fen:it.fen, v:GZ_V, kind:it.kind, line:it.line || [], sc:[enc(it.w1), enc(it.w2), enc(it.wp), enc(it.end)], d:it.d || [0, 0], games:[G] };
      if(it.n) p.n = it.n;
      if(it.alt && it.alt.length) p.alt = it.alt;
      if(it.wb) p.wb = it.wb;
      return p;
    });
    rec.k = items.map(p=> p.f);
    return { rec, items };
  }
  // one item into the found ones (by fen4): the same position in another game is one item, its games newest first; the
  // newest game's check speaks for it
  function gzMergeInto(M, p){
    const old = M.get(p.f);
    if(!old){ M.set(p.f, Object.assign({}, p, { games:p.games.slice() })); return; }
    const G = p.games[0], rest = old.games.filter(x=> x.id!==G.id);
    const games = rest.concat([G]).sort((a, b)=> b.at - a.at);
    const top = games[0]===G ? p : old;               // whole: an older check's alternates, mate length or kind never linger
    M.set(p.f, Object.assign({}, top, { games }));
  }
  // the tab's order (10.3): games you lost, then drew, then won; the newest game first; then by move
  function gzOrderItems(L){
    const rk = { loss:0, draw:1, win:2 };
    return L.slice().sort((a, b)=>{ const x = a.games[0], y = b.games[0]; return (rk[x.res] - rk[y.res]) || (y.at - x.at) || (x.q - y.q); });
  }
  // the words for a mate's length (6.3): named for mates in 1 and 2 only
  function gzMateWords(n){
    return n===1 || n===2 ? { find:'Find the mate in '+n+'.', missed:'missed mate in '+n } : { find:'Find the mate.', missed:'missed a mate' };
  }
