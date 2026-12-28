  /* ---- Game review: engine review + explorer ----
     Builder B (hr* the game review, hx* the opening explorer), built on the
     analysis board above (hv*, hve*). The review is a faithful port of
     Repertoire Lab's lib/gameReview.js (runGameReview: the same one-shot
     search, the same thresholds, classifier and accuracy formula) with
     lib/badges.js's badges and colors, run on the screen's one Stockfish
     worker at depth 15. Its per-position evals also draw the eval graph.
     A finished review is kept on this device per game
     (wavyChessPrepGameReviews, newest 200), and gives way to notes when
     storage is full. The explorer asks Lichess's opening explorer (masters
     or Lichess players) about the shown position, only while its pane is
     on screen, debounced, cached, one request at a time. */

  // ---- badges: Repertoire Lab's lib/badges.js (ids, symbols, colors, nag numbers) ----
  // code: the one-letter form the device cache and the an- record store. chess.com's ten, in
  // its order: the engine review gives nine; Miss (own) is only ever yours (the move menu's
  // Badge row), so the review's count table leaves it out.
  const HR_BADGES = [
    { id:'brilliant', symbol:'!!', label:'Brilliant', short:'Brilliant', color:'#1aada6', code:'r', nag:3 },
    { id:'great', symbol:'!', label:'Great move', short:'Great', color:'#5b8bd6', code:'t', nag:1 },
    { id:'best', symbol:'\u2605', label:'Best move', short:'Best', color:'#7bab5a', code:'s' },
    { id:'excellent', symbol:'\u2713', label:'Excellent', short:'Excellent', color:'#8fbc6a', code:'e' },
    { id:'good', symbol:'\u2713', label:'Good', short:'Good', color:'#9db77f', code:'g' },
    { id:'book', symbol:'', label:'Book move', short:'Book', color:'#a88a6a', code:'k' },   // a small book icon (CSS), no emoji
    { id:'inaccuracy', symbol:'?!', label:'Inaccuracy', short:'Inaccuracy', color:'#e6a23c', code:'i', nag:6 },
    { id:'mistake', symbol:'?', label:'Mistake', short:'Mistake', color:'#e08331', code:'m', nag:2 },
    { id:'miss', symbol:'', label:'Miss', short:'Miss', color:'#f07f86', code:'w', own:true },   // an X (CSS), like the book
    { id:'blunder', symbol:'??', label:'Blunder', short:'Blunder', color:'#d4504a', code:'x', nag:4 },
  ];
  const HR_BY_ID = {}, HR_BY_CODE = {};
  HR_BADGES.forEach(b=>{ HR_BY_ID[b.id] = b; HR_BY_CODE[b.code] = b; });
  // The badge of a main-line move once the game is reviewed (the move list
  // and the board call this).
  function hvBadgeFor(node){
    const R = HV_STATE && HV_STATE.review;
    if(!R || !node || !node.main || !(node.ply > 0) || !Array.isArray(R.b)) return null;
    return HR_BY_ID[R.b[node.ply-1]] || null;
  }
  // Your own badge on a move, main line or side line (node.badge, from the move menu), or null.
  // It shows in place of the engine's; the review's numbers never read it.
  function hvOwnBadge(node){ return node && node.badge ? HR_BY_ID[node.badge] || null : null; }
  // what shows: yours, else the review's unless you took it off this move ("No badge": node.noBadge, 2026-11-24)
  function hvShownBadge(node){ return hvOwnBadge(node) || (node && node.noBadge ? null : hvBadgeFor(node)); }
  // chess.com's corner disc on the square the move landed on (yours with a dark ring outside the white).
  function hrDecorateBoard(boardEl, node){
    const own = hvOwnBadge(node), b = hvShownBadge(node);
    if(!b || !node.move) return;
    const sqEl = boardEl.querySelector('.sq[data-idx="'+node.move.to+'"]');
    if(!sqEl) return;
    const d = hvEl('span', 'hv-sq-badge hv-sq-badge-'+b.id+(own ? ' hv-own' : ''), b.symbol);
    d.setAttribute('aria-hidden', 'true');
    d.style.backgroundColor = b.color;
    sqEl.appendChild(d);
  }

  // ---- the classifier: RL lib/gameReview.js, branch for branch ----
  const HR_PIECE_VALUE = { p:1, n:3, b:3, r:5, q:9, k:0 };
  const HR_BOOK_PLIES = 10, HR_BOOK_LOSS_CEILING = 40;
  function hrClassify(o){
    const loss = o.loss, isTop = o.isTop, gap = o.gap, sacrificed = o.sacrificed, moverAfter = o.moverAfter, ply = o.ply;
    if(ply < HR_BOOK_PLIES && loss <= HR_BOOK_LOSS_CEILING) return 'book';
    if(loss <= 60){
      if(sacrificed > 0 && (isTop || loss <= 20) && moverAfter >= -50) return 'brilliant';
      if(isTop && gap >= 150) return 'great';
      if(isTop || loss <= 10) return 'best';
      if(loss <= 30) return 'excellent';
      return 'good';
    }
    if(loss <= 100) return 'inaccuracy';
    if(loss <= 300) return 'mistake';
    return 'blunder';
  }
  // Lichess's mapping from average centipawn loss to a 0-100 accuracy (RL accuracyFromAcpl).
  function hrAccuracy(lossSum, n){
    if(n === 0) return null;
    const acpl = lossSum / n;
    return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * acpl) - 3.1669));
  }
  // Game rating (2026-11-04, the user: chess.com's Game Rating in the review). chess.com publishes no formula, so this is an
  // estimate of ours: 3100 x e^(-ACPL/100) (a rule of thumb from the Lichess forum) on that player's average centipawn loss,
  // scores held to +/-1000 with no allowance (so not hrAccuracy's loss), rounded to 50. Under 10 scored moves, or with more
  // than 10% of the moves unscored, no number: { rating, acpl, n } or null.
  const HR_GR_MIN = 10;
  function hrGameRating(S, R, c){
    if(!R || R.partial || !Array.isArray(R.ev) || R.ev.length!==S.main.length + 1) return null;
    const side = c==='white' ? 'w' : 'b', clip = (x)=> Math.max(-1000, Math.min(1000, x));
    let loss = 0, n = 0, all = 0;
    S.main.forEach((m, i)=>{
      if(hrMoverOf(S, i)!==c) return;
      all++;
      if(!R.ev[i] || !R.ev[i+1]) return;
      loss += Math.max(0, clip(hrMoverScore(R.ev[i], side)) - clip(hrMoverScore(R.ev[i+1], side)));
      n++;
    });
    if(n < HR_GR_MIN || n < 0.9 * all) return null;
    const acpl = loss / n;
    return { rating:Math.max(100, Math.round(3100 * Math.exp(-acpl / 100) / 50) * 50), acpl, n };
  }
  // A White's-side score read from the mover's side; a mate is a flat 1000 (RL moverScore).
  function hrMoverScore(score, mover){
    if(!score) return 0;
    const cp = score.type === 'mate' ? Math.sign(score.value) * 1000 : score.value;
    return mover === 'w' ? cp : -cp;
  }
  // RL sacrificedMaterial: material offered that the opponent can take at
  // once without it coming straight back. The move is applied with a queen
  // promotion, as RL's promotion:'q'.
  function hrSacrificed(state, move){
    const moved = state && move ? state.board[move.from] : null;
    if(!moved) return 0;
    const cands = pzAllLegalMoves(state).filter(m=> m.from===move.from && m.to===move.to);
    const mv = cands.find(m=> !m.promotion || m.promotion==='q');
    if(!mv) return 0;
    const gained = mv.isEP ? HR_PIECE_VALUE.p : (mv.captured ? (HR_PIECE_VALUE[mv.captured] || 0) : 0);
    const netGiven = (HR_PIECE_VALUE[moved.type] || 0) - gained;
    if(netGiven < 2) return 0;
    const after = pzApplyMoveRaw(state, mv);
    const canRecapture = pzAllLegalMoves(after).some(m=> m.to===move.to && (m.captured || m.isEP));
    return canRecapture ? netGiven : 0;
  }
  function hrAbortError(){ const e = new Error('review cancelled'); e.hrAbort = true; return e; }
  // RL searchOnce: this position's top line at the target depth, with the
  // other lines that came in before it. (Stockfish prints line 1 first at
  // each depth, so line 2 is usually missing and "great" can't fire: kept,
  // so the badges match Repertoire Lab's.)
  function hrSearchOnce(engine, fen, depth, signal){
    return new Promise((resolve, reject)=>{
      const lines = {};
      let off = null;
      const onAbort = ()=>{ if(off) off(); reject(hrAbortError()); };
      if(signal){
        if(signal.aborted){ reject(hrAbortError()); return; }
        signal.addEventListener('abort', onAbort, { once:true });
      }
      off = engine.onInfo((info)=>{
        if(info.fen !== fen || info.depth < depth) return;
        lines[info.multipv] = info;
        if(info.multipv === 1){
          off();
          if(signal) signal.removeEventListener('abort', onAbort);
          resolve(lines);
        }
      });
      try{ const p = engine.analyze(fen, { depth }); if(p && p.catch) p.catch(()=>{}); }catch(e){}
    });
  }
  // RL positionLines: a finished position (mate, stalemate, the automatic
  // draws) is scored off the board, never sent to the engine.
  function hrPositionLines(engine, node, depth, signal){
    const t = hvTerminal(node);
    if(t) return Promise.resolve({ 1:{ score:t.score, ucis:[], depth, multipv:1, fen:node.fen } });
    return hrSearchOnce(engine, node.fen, depth, signal);
  }
  // RL runGameReview over [root, m1..mN]. engine: anything with
  // analyze(fen,{depth}) and onInfo(cb)->off whose infos carry
  // {depth, multipv, score, firstUci, fen}. Also returns ev[0..N], the
  // scores the classifier used, for the graph.
  async function hrRun(engine, nodes, opts){
    const hg = hrgNew(), off = engine.onInfo((x)=> hg.info(x));          // the second and third lines, as they come anyway (hrg*)
    try{
      const R = await hrRun1(engine, nodes, opts);
      await pdbNap(30);                                  // the last position's other lines
      R.gaps = nodes.map(n=> hrgChar(hg, n)).join('');          // (never throws: the review doesn't hang on them)
      R.two = nodes.map(n=> hrlTwo(hg, n.fen));          // the second line's score and first move (hrl*)
      R.lines = hrlRun(nodes, R);
      return R;
    }finally{ off(); }
  }
  async function hrRun1(engine, nodes, opts){
    opts = opts || {};
    const depth = opts.depth || 15, signal = opts.signal || null;
    const N = nodes.length - 1;
    const ev = [], b = [], best = [], pv = [];          // best[p]: the first move of the position's top line ('' when there is none); pv[p]: its first moves (hrl*)
    let lines = await hrPositionLines(engine, nodes[0], depth, signal);
    ev[0] = lines[1] ? lines[1].score : null;
    best[0] = lines[1] && lines[1].firstUci || '';
    pv[0] = hrlPv(lines[1]);
    let whiteLoss = 0, whiteMoves = 0, blackLoss = 0, blackMoves = 0;
    for(let i = 0; i < N; i++){
      const before = nodes[i], after = nodes[i+1];
      const mover = before.state.turn;
      const linesBefore = lines;
      const moverBefore = hrMoverScore(linesBefore[1] && linesBefore[1].score, mover);
      lines = await hrPositionLines(engine, after, depth, signal);
      ev[i+1] = lines[1] ? lines[1].score : null;
      best[i+1] = lines[1] && lines[1].firstUci || '';
      pv[i+1] = hrlPv(lines[1]);
      const moverAfter = hrMoverScore(lines[1] && lines[1].score, mover);
      const loss = Math.max(0, (moverBefore - moverAfter) - 15);
      // RL compares the line's first SAN with the move's; the first uci with the move's uci is the same test
      const isTop = !!(linesBefore[1] && linesBefore[1].firstUci) && linesBefore[1].firstUci === after.uci;
      const gap = linesBefore[2]
        ? hrMoverScore(linesBefore[1] && linesBefore[1].score, mover) - hrMoverScore(linesBefore[2].score, mover)
        : 0;
      const sacrificed = hrSacrificed(before.state, after.move);
      b[i] = hrClassify({ loss, isTop, gap, sacrificed, moverAfter, ply:i });
      if(mover === 'w'){ whiteLoss += loss; whiteMoves += 1; } else { blackLoss += loss; blackMoves += 1; }
      if(opts.onProgress) opts.onProgress(i + 1, N, { ev, b });
    }
    return { ev, b, best, pv, acc:{ white: hrAccuracy(whiteLoss, whiteMoves), black: hrAccuracy(blackLoss, blackMoves) } };
  }
  // ---- how far behind the engine's second and third moves are (hrg*, 2026-11-25) ----
  // The review searches three lines and stops when the first is done: the other two come in the same breath (at that depth, or
  // the one before), so they cost nothing. A position's character: the points of winning chances (the mover's, Lichess's curve)
  // the second and the third move are behind the first, in HRG_L's steps: HRB_A[i*(i+1)/2 + j], i the third's step and j the
  // second's (j <= i); HRB_A[28]: one legal move; '.': not known. The badges never read them.
  const HRG_L = [0, 5, 10, 15, 20, 30, 50];
  function hrgStep(pts){ let i = 0; while(i < 6 && pts >= HRG_L[i + 1] - 1e-9) i++; return i; }
  function hrgNew(){
    const M = new Map();          // fen -> { D: { depth: [, line 1, line 2, line 3] }, U: { depth: line 2's first move } } (or g: the character, of a position known from before)
    return {
      info(x){
        if(!x || !x.fen || !(x.multipv >= 1 && x.multipv <= 3)) return;
        let m = M.get(x.fen);
        if(!m) M.set(x.fen, m = { D:{}, g:'', max:0 });
        if(x.gaps){ m.g = x.gaps; return; }
        if(!(x.depth >= 6) || x.bound || x.depth < m.max) return;          // (a line of the depth before, printed again as the search stops: not searched at this one)
        m.max = x.depth;
        (m.D[x.depth] || (m.D[x.depth] = []))[x.multipv] = x.score;
        if(x.multipv===2) (m.U || (m.U = {}))[x.depth] = x.firstUci || '';          // (the second line's first move: hrl*)
      },
      of(fen){ return M.get(fen) || null; }
    };
  }
  function hrgChar(hg, node){ try{ return hrgChar1(hg, node); }catch(e){ return '.'; } }
  function hrgChar1(hg, node){
    const m = hg.of(node.fen);
    if(!m) return '.';
    if(m.g) return m.g;
    const mv = node.state.turn, W = (s)=> hpfWinPct(s, mv), ds = Object.keys(m.D).map(Number).sort((a, b)=> b - a);
    let d = ds.find(k=> m.D[k][1] && m.D[k][2] && m.D[k][3]);
    const legal = d==null ? pzAllLegalMoves(node.state).length : 3;
    if(d==null){
      if(legal===1) return HRB_A.charAt(28);
      if(legal!==2) return '.';
      d = ds.find(k=> m.D[k][1] && m.D[k][2]);
      if(d==null) return '.';
    }
    const L = m.D[d], w = W(L[1]), j = hrgStep(w - W(L[2])), i = legal===2 ? 6 : Math.max(j, hrgStep(w - W(L[3])));
    return HRB_A.charAt(i*(i + 1)/2 + j);
  }
  function hrgOk(t, n){ return typeof t==='string' && t.length===n + 1 && /^[A-Za-c.]+$/.test(t); }
  // { two, three: the points behind at least (HRG_L), one: the only legal move } or null
  function hrgRead(c){
    const v = c ? HRB_A.indexOf(c) : -1;
    if(v < 0 || v > 28) return null;
    if(v===28) return { two:100, three:100, one:true };
    let i = 0;
    while((i + 1)*(i + 2)/2 <= v) i++;
    return { two:HRG_L[v - i*(i + 1)/2], three:HRG_L[i], one:false };
  }
  // ---- the best moves of a review (hrb*, 2026-11-25), kept with it ----
  // As text: the positions 0..n in order, each '.' (none: a finished position) or two characters, from and to (HRB_A, a1 = 'A',
  // b1 = 'B' ... h8), a promotion as '~q' after them (also r, b, n): about 2 characters a ply. The entry's field bm.
  const HRB_A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789,-';
  const HRB_UCI = /^([a-h])([1-8])([a-h])([1-8])([qrbn]?)$/, HRB_RE = /^(?:\.|[A-Za-z0-9,-]{2}(?:~[qrbn])?){2,3001}$/;
  function hrbEnc(best, n){
    if(!Array.isArray(best) || best.length!==n + 1) return '';
    let t = '', any = 0;
    for(let p = 0; p <= n; p++){
      const m = HRB_UCI.exec(best[p] || '');
      if(!m){ t += '.'; continue; }
      any++;
      t += HRB_A.charAt(m[1].charCodeAt(0) - 97 + 8*(Number(m[2]) - 1)) + HRB_A.charAt(m[3].charCodeAt(0) - 97 + 8*(Number(m[4]) - 1)) + (m[5] ? '~'+m[5] : '');
    }
    return any ? t : '';
  }
  // the moves again ([0..n]: a UCI move or ''), or null when the text isn't n + 1 positions of them
  function hrbDec(t, n){
    if(typeof t!=='string' || t.length > 4*(n + 1) || !HRB_RE.test(t)) return null;
    const out = [], sq = (c)=>{ const i = HRB_A.indexOf(c); return 'abcdefgh'.charAt(i & 7) + ((i >> 3) + 1); };
    for(let i = 0; i < t.length; ){
      if(t.charAt(i)==='.'){ out.push(''); i++; continue; }
      const pr = t.charAt(i + 2)==='~' ? t.charAt(i + 3) : '';
      out.push(sq(t.charAt(i)) + sq(t.charAt(i + 1)) + pr);
      i += pr ? 4 : 2;
    }
    return out.length===n + 1 ? out : null;
  }
  // an entry without them; a record's, checked before anything reads them
  function hrbBare(e){ if(!e || (!e.bm && !e.bg && !e.bl && !e.ab)) return e; const x = Object.assign({}, e); delete x.bm; delete x.bg; delete x.bl; delete x.ab; return x; }
  function hrbClean(r){
    if(r.bm!==undefined && !hrbDec(r.bm, r.n)){ delete r.bm; delete r.bg; }
    else if(r.bg!==undefined && !(r.bm && hrgOk(r.bg, r.n))) delete r.bg;
    if(r.bl!==undefined && !hrlOk(r.bl, r.n, r.bm)) delete r.bl;          // (hrl*: only with the best moves they were made with)
    if(r.ab!==undefined && !hrdOk(r.ab, r.n)) delete r.ab;          // (hrd*: what "Add best moves" added, apart)
  }
  // the run a review's best moves belong to: its moves, depth and scores (never shown beside another run's scores)
  function hrbFp(e){ return gnFnv(e.h+'|'+e.d+'|'+e.e); }
  // ---- the engine's lines where a move cost 5 points or more (hrl*, 2026-11-30; v2 2026-12-01), kept with the review ----
  // For the Weakness Detector (~/weakness-work/DESIGN.md, G1). At each move, either side's, that cost HRL_PTS points of winning
  // chances or more against the engine's best move (gevMove's points, the review's own scores) while the game was still open (the
  // best move's score within +-4.00, no mate), and that isn't the best move: the engine's line from the position before the move (up
  // to HRL_PLY plies, the best move first), the second line's first move and its score there (MultiPV 2), and the engine's line from
  // the position after the move (the reply: what the move allowed). The review searches three lines anyway: nothing more for the engine.
  // As text, the review's field bl: HRL_V (this form), the best moves' mark (hrlTag: the first 3 hex of gnFnv(bm): lines go only with
  // the best moves they were made with, each line's first move being bm's at its position), then a position each, in order: '.', the
  // position (two characters of HRB_A), the line's moves after its first as from and to with '~q' after a promotion (as bm), and at a
  // position before such a move '=', the second line's score (two characters: White's side, centipawns held to +-19.00, a mate in n
  // past that) and its first move (as bm's). The form and mark alone: kept, and no such move in the game. A position whose line isn't
  // known has no entry. What "Add best moves to older reviews" finds is a text of its own (hrd*), never this one.
  const HRL_V = '1', HRL_PLY = 10, HRL_PTS = 5, HRL_OPEN = 400, HRL_MAX = 240, HRL_LEN = 153;
  function hrlTag(bm){ return bm ? gnFnv(bm).slice(0, 3) : ''; }
  function hrlA2(v){ return HRB_A.charAt(v >> 6) + HRB_A.charAt(v & 63); }
  function hrlN2(t, i){ const a = HRB_A.indexOf(t.charAt(i)), b = HRB_A.indexOf(t.charAt(i + 1)); return a < 0 || b < 0 || !t.charAt(i) || !t.charAt(i + 1) ? -1 : a*64 + b; }
  function hrlSc(s){
    if(!s || !Number.isFinite(s.value)) return '';
    if(s.type==='mate'){ if(!s.value) return ''; const n = Math.min(147, Math.abs(Math.round(s.value))); return hrlA2(2048 + (s.value > 0 ? 1900 + n : -1900 - n)); }
    return hrlA2(2048 + Math.max(-1900, Math.min(1900, Math.round(s.value))));
  }
  function hrlScDec(v){ const x = v - 2048; return x > 1900 ? { type:'mate', value:x - 1900 } : x < -1900 ? { type:'mate', value:-(-x - 1900) } : { type:'cp', value:x }; }
  function hrlMv(u){ const m = HRB_UCI.exec(u || ''); return m ? HRB_A.charAt(m[1].charCodeAt(0) - 97 + 8*(Number(m[2]) - 1)) + HRB_A.charAt(m[3].charCodeAt(0) - 97 + 8*(Number(m[4]) - 1)) + (m[5] ? '~'+m[5] : '') : ''; }
  // a line's moves after its first, as text ('' none); and back ([] for '', null when it isn't one)
  function hrlRest(ucis){ let t = ''; for(let i = 1; i < Math.min(HRL_PLY, ucis.length); i++){ const x = hrlMv(ucis[i]); if(!x) break; t += x; } return t; }
  function hrlRestDec(t){
    if(typeof t!=='string') return null;
    const out = [], sq = (c)=>{ const i = c ? HRB_A.indexOf(c) : -1; return i < 0 ? '' : 'abcdefgh'.charAt(i & 7) + ((i >> 3) + 1); };
    for(let i = 0; i < t.length; ){
      const a = sq(t.charAt(i)), b = sq(t.charAt(i + 1));
      if(!a || !b || out.length >= HRL_PLY - 1) return null;
      let u = a + b;
      i += 2;
      if(t.charAt(i)==='~'){ const pr = t.charAt(i + 1); if(!pr || 'qrbn'.indexOf(pr) < 0) return null; u += pr; i += 2; }
      out.push(u);
    }
    return out;
  }
  // the positions of a text of lines from its character i on: Map(position -> { pv: [the line's moves after its first, UCI], two: the
  // second line's { s: score (White's side), u: first move (UCI) } or null, best: (top only) the top line's score in that same run, or
  // null }), or null when they aren't n + 1 positions' worth of them (best: the best moves they go with, hrbDec's: a position without
  // one has none)
  function hrlBody(t, i, n, best, top){
    const out = new Map();
    let last = -1;
    while(i < t.length){
      if(t.charAt(i)!=='.') return null;
      const p = hrlN2(t, i + 1);
      if(p <= last || p > n || out.size >= HRL_MAX || (best && !best[p])) return null;
      let j = i + 3;
      while(j < t.length && t.charAt(j)!=='.' && t.charAt(j)!=='=') j++;
      const pv = hrlRestDec(t.slice(i + 3, j));
      if(!pv) return null;
      let two = null, tb = null;
      if(t.charAt(j)==='='){
        const a = hrlN2(t, j + 1), b = top ? hrlN2(t, j + 3) : 0;
        if(a < 0 || b < 0) return null;
        j += top ? 5 : 3;
        let k = j;
        while(k < t.length && t.charAt(k)!=='.') k++;
        const u = hrlRestDec(t.slice(j, k));
        if(!u || u.length!==1) return null;
        two = { s:hrlScDec(a), u:u[0] }; if(top) tb = hrlScDec(b);
        j = k;
      }
      out.set(p, { pv, two, best:tb });
      last = p; i = j;
    }
    return out;
  }
  // a review's lines again (hrlBody's Map), or null; bm: its best moves (lines made with others are none; without: read unchecked)
  function hrlDec(t, n, bm){
    if(typeof t!=='string' || !(n >= 1) || t.length > 8 + 50*Math.min(n + 1, HRL_MAX) || t.charAt(0)!==HRL_V || !/^[0-9a-f]{3}$/.test(t.slice(1, 4))) return null;
    const best = bm===undefined ? null : hrbDec(bm, n);
    if(bm!==undefined && (!best || t.slice(1, 4)!==hrlTag(bm))) return null;
    return hrlBody(t, 4, n, best, false);
  }
  function hrlOk(t, n, bm){ return !!bm && !!hrlDec(t, n, bm); }
  // which positions: Map(position -> true for the position before such a move (its second line goes with it), false after it)
  function hrlPick(ev, best, nodes){
    const out = new Map(), n = nodes.length - 1;
    for(let i = 0; i < n && out.size < HRL_MAX - 1; i++){
      const a = ev[i], b = ev[i + 1], u = best[i], mv = nodes[i].state.turn;
      if(!a || !b || a.type!=='cp' || !(Math.abs(a.value) <= HRL_OPEN) || !u || u===nodes[i + 1].uci) continue;
      const w0 = gevWin(gevNum(a), mv), w1 = gevWin(gevNum(b), mv);
      if(w0==null || w1==null || w0 - w1 < HRL_PTS) continue;
      out.set(i, true);
      if(!out.has(i + 1)) out.set(i + 1, false);
    }
    return out;
  }
  // the positions as text (without the form and mark): pv[p] the engine's line at p (its first move the best move there, else none),
  // two[p] the second line's { s, u }; top (hrd*'s only): top[p] the top line's score of that run, after each second score
  function hrlEnc(n, pick, best, pv, two, top){
    let t = '';
    [...pick.keys()].sort((a, b)=> a - b).forEach(p=>{
      const L = pv[p];
      if(!Array.isArray(L) || !L.length || L[0]!==best[p] || !hrlMv(L[0])) return;
      const w = pick.get(p) && two[p] && two[p].u!==L[0] ? two[p] : null, u = w ? hrlMv(w.u) : '', s = u ? hrlSc(w.s) : '', b = s && top ? hrlSc(top[p]) : '';          // (a second line with the best move: Stockfish's lines printed again as a search stops, not a second line)
      t += '.' + hrlA2(p) + hrlRest(L) + (s && (b || !top) ? '=' + s + b + u : '');
    });
    return t;
  }
  // the second line at a position, at the deepest depth that has it (hrg*'s tracker): { s: its score, u: its first move ('' when it
  // isn't known) } or null; min: not from a shallower depth (a run under way kept as it goes: its last position's second line comes
  // right after its first)
  function hrlTwo(hg, fen, min){ try{ return hrlTwo1(hg, fen, min); }catch(e){ return null; } }          // (never throws: a review never hangs on it)
  function hrlTwo1(hg, fen, min){
    const m = hg && hg.of(fen);
    if(!m) return null;
    const ds = Object.keys(m.D).map(Number).sort((a, b)=> b - a), d = ds.find(k=> m.D[k][2]);
    return d==null || d < (min || 0) ? null : { s:m.D[d][2], u:(m.U && m.U[d]) || '' };
  }
  // a review's: from its run (hrRun's ev, best, pv, two). Never throws ('' then: none kept)
  function hrlRun(nodes, R){
    try{ const n = nodes.length - 1, bm = hrbEnc(R.best, n); return bm ? HRL_V + hrlTag(bm) + hrlEnc(n, hrlPick(R.ev, R.best, nodes), R.best, R.pv || [], R.two || []) : ''; }catch(e){ return ''; }
  }
  // the top line of a position's search as hrRun1 keeps it: its first HRL_PLY moves, or null when they aren't known (a position
  // picked up from a run under way by a build that kept only its first move)
  function hrlPv(l){ return l && !l.nopv && Array.isArray(l.ucis) && l.ucis.length && l.ucis[0]===l.firstUci ? l.ucis.slice(0, HRL_PLY) : null; }
  // ---- what "Add best moves to older reviews" added (hrd*, 2026-12-01), kept apart from the review's own ----
  // A run of its own (hro*), so never read as the review's: the review's field ab, synced as pieces of a kind of their own ('!a1:',
  // hrk*), never as '!b:' or '!l1:'. As text: its best moves (as bm; to a review without best moves, where its score agrees with the
  // review's or where it keeps a line; to one with them, only those its lines start with, the same as the review's there), '!', how
  // close the next two were there (as bg; nothing for a review with its own), '!', its lines (as bl's positions, without the form and
  // mark: each line's first move is these best moves', and each second score is followed by that run's own top score, two characters
  // more, before the second line's first move)
  var HRD_LEN = 158, HRK_MAXK = 60;
  function hrdOf(t, n){          // { bm, bg, lines: their text } or null
    if(typeof t!=='string' || !(n >= 1) || t.length > HRK_MAXK*HRD_LEN) return null;
    const a = t.split('!');
    return a.length===3 && a[0] && hrbDec(a[0], n) && (!a[1] || hrgOk(a[1], n)) ? { bm:a[0], bg:a[1], lines:a[2] } : null;
  }
  // and its lines (x.m: hrlBody's Map), or null
  function hrdDec(t, n){ const x = hrdOf(t, n), m = x ? hrlBody(x.lines, 0, n, hrbDec(x.bm, n), true) : null; return m ? Object.assign(x, { m }) : null; }
  function hrdOk(t, n){ return !!hrdDec(t, n); }

  // ---- the device cache (wavyChessPrepGameReviews) ----
  const HR_KEY = 'wavyChessPrepGameReviews';
  const HR_MAX = 200, HR_MAX_CHARS = 300000;
  const HR_E_RE = /^(?:-?\d{1,6}|M-?\d{1,4})(?:,(?:-?\d{1,6}|M-?\d{1,4}))*$/;
  const HR_B_RE = /^[rtsegkimx.]*$/;
  const HR_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  const HR_MEM = new Map();   // gameId -> finished review this session (shown even when the device couldn't keep it)
  function hrIsQuota(e){ return !!e && (e.name==='QuotaExceededError' || e.name==='NS_ERROR_DOM_QUOTA_REACHED' || e.code===22 || e.code===1014); }
  function hrValidEntry(id, e){
    if(!HR_ID_RE.test(id) || !e || typeof e!=='object') return false;
    if(hrRl() && hrxGone(id, e)) return false;           // Repertoire Lab: cleared since (rc), so an older copy of it that comes later (shared field by field) is none
    if(typeof e.at!=='number' || !Number.isFinite(e.at) || e.at <= 0) return false;
    if(!Number.isInteger(e.n) || e.n < 1 || e.n > 3000) return false;
    if(typeof e.h!=='string' || !/^[0-9a-f]{8}$/.test(e.h)) return false;
    if(!Number.isInteger(e.d) || e.d < 1 || e.d > 60) return false;
    if(typeof e.e!=='string' || !HR_E_RE.test(e.e) || e.e.split(',').length !== e.n + 1) return false;
    if(typeof e.b!=='string' || !HR_B_RE.test(e.b) || e.b.length !== e.n) return false;
    if(!Array.isArray(e.a) || e.a.length !== 2 || !e.a.every(x=> x===null || (typeof x==='number' && x >= 0 && x <= 100))) return false;
    return true;
  }
  // Every entry checked; anything malformed is left out (and so dropped on the next write). hrReadStore (hrs*, below)
  // reads this and the reviews from the user's other devices as one.
  function hrReadLocal(){
    const out = { v:1, g:{} };
    let raw = null;
    try{ raw = localStorage.getItem(HR_KEY); }catch(e){ return out; }
    let o = null;
    try{ o = raw ? JSON.parse(raw) : null; }catch(e){ o = null; }
    if(o && o.v===1 && o.g && typeof o.g==='object' && !Array.isArray(o.g)){
      Object.keys(o.g).forEach(id=>{ if(hrValidEntry(id, o.g[id]) && !hrxGone(id, o.g[id])) out.g[id] = o.g[id]; });       // (not one you cleared: hrx*)
    }
    return out;
  }
  // Newest 200, under 300,000 characters; on a full storage the oldest half
  // goes and it tries once more, then gives up quietly.
  function hrWriteStore(st){
    let ids = Object.keys(st.g).sort((a, b)=> st.g[b].at - st.g[a].at).slice(0, HR_MAX);
    const build = ()=>{ const g = {}; ids.forEach(id=>{ g[id] = st.g[id]; }); return JSON.stringify({ v:1, g }); };
    const bare = ()=>{ ids.forEach(id=>{ st.g[id] = hrbBare(st.g[id]); }); return build(); };          // the best moves go before a review does (the archive has them)
    let json = build();
    if(json.length > HR_MAX_CHARS) json = bare();
    while(json.length > HR_MAX_CHARS && ids.length > 1){ ids.pop(); json = build(); }
    try{ localStorage.setItem(HR_KEY, json); return true; }
    catch(e){
      if(!hrIsQuota(e)) return false;
      const was = json.length;
      json = bare();
      if(json.length < was) try{ localStorage.setItem(HR_KEY, json); return true; }catch(e1){}
      ids = ids.slice(0, Math.max(1, Math.floor(ids.length / 2)));
      json = build();
      try{ localStorage.setItem(HR_KEY, json); return true; }catch(e2){ return false; }
    }
  }
  // Notes come first: when a note can't be saved for lack of room, the
  // reviews go (gnPersist calls this, then retries once).
  function hrDropCache(){
    try{
      const raw = localStorage.getItem('wavyChessPrepGameReviews');
      if(raw==null) return false;
      const left = {};
      try{
        if(hrsOn()){          // none is lost: the archive has them first (or takes them once it's read)
          if(!HRS_LOADED) HRS_STASH = raw;
          else {
            hrsAdopt();
            // one not stored there yet (nor on Lichess) stays here, once, as long as this browser has the archive at all
            const g = HRS_NODB ? {} : hrReadLocal().g, put = [];
            Object.keys(g).forEach(id=>{ const r = HRS_GID.test(id) ? HRS.get(id+'.'+g[id].h) : null; if(r && !r.up && !HRS_IN.has(r) && !HRS_LEFT.has(r)){ left[id] = hrbBare(g[id]); put.push(r); HRS_LEFT.add(r); } });
            hrsDb('r', put);
            if(put.length) setTimeout(()=>{ try{ if(gnUnsaved) gnPersist(); }catch(e){} }, 800);          // a note that had no room even so: again, now that they're stored
          }
        }
      }catch(e){}
      localStorage.removeItem('wavyChessPrepGameReviews');
      if(!Object.keys(left).length) return true;
      const json = JSON.stringify({ v:1, g:left });
      try{ localStorage.setItem('wavyChessPrepGameReviews', json); }catch(e){}
      return json.length < raw.length;
    }catch(e){ return false; }
  }
  function hrEncScore(s){
    if(!s) return '0';
    if(s.type==='mate') return 'M'+Math.max(-9999, Math.min(9999, Math.round(s.value)));
    return String(Math.max(-999999, Math.min(999999, Math.round(s.value))));
  }
  function hrDecScore(t){
    const m = /^M(-?\d+)$/.exec(t);
    return m ? { type:'mate', value:Number(m[1]) } : { type:'cp', value:Number(t) };
  }
  function hrSig(S){ return gnFnv(S.sanMoves.join(' ')); }
  function hrSave(S, R){
    const gid = S.game && S.game.id ? String(S.game.id) : '';
    if(!HR_ID_RE.test(gid)) return false;
    const r1 = (v)=> v==null || !Number.isFinite(v) ? null : Math.round(v*10)/10;
    const cut = hrxAt(gid, hrSig(S));
    if(cut && R.auto) return false;                      // (an automatic one never brings back what you cleared)
    if(cut && R.at <= cut) R.at = cut + 1;               // run after you cleared it (on a device whose clock is ahead): this one counts
    const entry = { at:R.at, n:S.main.length, h:hrSig(S), d:R.d,
      e: R.ev.map(hrEncScore).join(','),
      b: R.b.map(id=> (HR_BY_ID[id] || { code:'.' }).code).join(''),
      a: [r1(R.acc.white), r1(R.acc.black)] };
    const bm = hrRl() ? '' : hrbEnc(R.best, entry.n);          // (not in Repertoire Lab: its copy of a review, and what it hands students, is the text as it was)
    if(bm){ entry.bm = bm; if(hrgOk(R.gaps, entry.n)) entry.bg = R.gaps; if(hrlOk(R.lines, entry.n, bm)) entry.bl = R.lines; }          // the engine's best moves (hrb*), how close the next two are (hrg*), its lines where a move cost 5 points (hrl*); a review from before has none
    HR_MEM.set(gid, { sig:entry.h, n:entry.n, review:R });
    while(HR_MEM.size > 30) HR_MEM.delete(HR_MEM.keys().next().value);
    if(S.game._model || S.game._trq) return false;          // a master game from a structure's Plans (2026-12-01): shown this session, never kept (stage 3 review, L2: nor a Train it game made from its record, trOwnGame)
    if(!hrValidEntry(gid, entry)) return false;
    const st = hrReadLocal();
    st.g[gid] = entry;
    const kept = hrsKeep(gid, entry, !R.auto), ok = hrWriteStore(st) || kept;
    if(ok && typeof OJ_VER==='number'){ OJ_RS = null; OJ_VER++; }      // the opening's job reads reviews (oj*)
    if(ok && typeof HV_STATE!=='undefined' && HV_STATE) setTimeout(()=>{ try{ if(HV_STATE) hpRender(HV_STATE); }catch(e){} }, 0);      // your usual (hpUsual) with the new score
    return ok;
  }
  // The review a game of these moves shows (hrLoad), and the one its blunders are counted from (blOf): this session's, or the
  // better of the archive's (hrs*: this device's, another's) and the local store's (loc). { R } or { e }, null with none
  function hrFind(gid, n, sig, loc){
    const m0 = HR_MEM.get(gid), mem = m0 && m0.sig===sig && hrxGone(gid, { h:sig, at:m0.review.at }) ? null : m0, arc = hrsOn() ? HRS.get(gid+'.'+sig) : null;
    let e = null;       // this device's, or another device's (hrs*): the better of these moves'
    [arc, loc].forEach(x=>{ if(x && x.n===n && x.h===sig && (!e || hrsBetter(x, e))) e = x; });
    if(mem && mem.sig===sig && mem.n===n && !(e && (e.d > mem.review.d || (e.d===mem.review.d && e.at > mem.review.at)))) return { R:mem.review };
    return e ? { e } : null;
  }
  // A finished review of this exact game (same moves), or null.
  function hrLoad(S){
    const gid = S.game && S.game.id ? String(S.game.id) : '';
    if(!HR_ID_RE.test(gid) || !S.main.length) return null;
    const x = hrFind(gid, S.main.length, hrSig(S), hrReadLocal().g[gid]), e = x && x.e;
    if(x && x.R) return Object.assign({}, x.R, { ev:x.R.ev.slice(), b:x.R.b.slice() });          // (best with it, when it has them)
    if(!e) return null;
    return { ev: e.e.split(',').map(hrDecScore), b: e.b.split('').map(c=> HR_BY_CODE[c] ? HR_BY_CODE[c].id : null),
      acc:{ white:e.a[0], black:e.a[1] }, at:e.at, d:e.d, partial:false, other:!!e.from, best:e.bm ? hrbDec(e.bm, e.n) : null, gaps:e.bm && hrgOk(e.bg, e.n) ? e.bg : '',
      lines:hrlOk(e.bl, e.n, e.bm) ? e.bl : '' };          // (the review's own: what "Add best moves" added stays apart, hrd*)
  }

