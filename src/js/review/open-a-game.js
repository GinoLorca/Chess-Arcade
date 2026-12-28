  /* ---- Game History: open a row to review it on an analysis board ----
     Builder A of the game review (hv*, engine hve*). The game is a move
     tree: the game's own moves are the main line m1..mN (never reordered,
     never deleted), and moves you try on the board branch off it as
     variations, kept for this session only. Every node has its own
     arrows and highlights, its own engine lines (Stockfish 16, the same
     files and handling as Repertoire Lab) and its own clock reading.
     Contracts for the review/explorer block (hr*, hx*) and the rich notes
     block (nb*): hvNode, hvGoNode, hvGoto, hvPlay, hvMarksOf, hvNodeLabel,
     hvNodeRef, hvGoRef, hvTerminal, hvSanLine, hvOnNode, hvOnPane,
     hvOnGame, hvOnLeave, hvPaneShown, hvRenderMoveList, hvRedraw, hveGet,
     hveSetOwner, hvPrefs, hvSavePrefs. */
  // The games-export API gives moves as SAN ("e4 e5 Nf3 ..."), not UCI, and
  // this file has no SAN parser -- rather than write one, each token is
  // matched against pzAllLegalMoves() by generating every legal move's own
  // SAN (via the already-proven pzMoveToSAN) and comparing. Reuses the
  // engine's own notation instead of duplicating it.
  function hvFindMoveBySan(state, sanToken){
    const clean = sanToken.replace(/[+#!?]+$/,'');
    const moves = pzAllLegalMoves(state);
    for(const mv of moves){
      const next = pzApplyMoveRaw(state, mv);
      const san = pzMoveToSAN(state, mv, next).replace(/[+#!?]+$/,'');
      if(san === clean) return { move:mv, next };
    }
    return null;
  }
  // A game from a set position (Lichess's From Position, Chess960) starts
  // from its initialFen; castling there only as standard chess knows it
  // (king on e1/e8, rook in the corner), so a Chess960 castle ends the replay.
  function hvStateFromFen(fen){
    const f = String(fen).split(' ');
    const board = boardFromFENChecks(fen).board, c = f[2] || '-';
    const at = (i, t, col)=>{ const p = board[i]; return !!p && p.type===t && p.color===col; };
    const castling = {
      wK: c.indexOf('K')>=0 && at(4, 'k', 'w') && at(7, 'r', 'w'), wQ: c.indexOf('Q')>=0 && at(4, 'k', 'w') && at(0, 'r', 'w'),
      bK: c.indexOf('k')>=0 && at(60, 'k', 'b') && at(63, 'r', 'b'), bQ: c.indexOf('q')>=0 && at(60, 'k', 'b') && at(56, 'r', 'b') };
    const ep = /^[a-h][36]$/.test(f[3] || '') ? rcIdx(Number(f[3].charAt(1))-1, 'abcdefgh'.indexOf(f[3].charAt(0))) : null;
    return { board, turn: f[1]==='b' ? 'b' : 'w', castling, epSquare: ep };
  }
  function hvStartState(game){
    const f = game && typeof game.initialFen==='string' ? game.initialFen.trim() : '';
    if(f && game._practice && nbValidFen(f)) return hvStateFromFen(f);      // Play it out: a standard game from a set position
    if(!f || ghIsStd(game)) return pzStartPosition();
    // Chess960's Shredder castling letters (HFhf) aren't standard rights
    const p = f.split(/\s+/);
    if(p.length===6) p[2] = p[2].replace(/[^KQkq]/g, '') || '-';
    return nbValidFen(p.join(' ')) ? hvStateFromFen(p.join(' ')) : pzStartPosition();
  }
  function hvBuildPlyStates(sanTokens, start){
    let state = start || pzStartPosition();
    const plyStates = [state], moves = [];
    let appliedCount = 0;
    for(const tok of sanTokens){
      const found = hvFindMoveBySan(state, tok);
      if(!found) break;  // a bad token stops the replay rather than crashing it
      state = found.next;
      plyStates.push(state);
      moves.push(found.move);
      appliedCount++;
    }
    return { plyStates, sanMoves: sanTokens.slice(0, appliedCount), moves };
  }

  /* ==== Capture Calculator: the count (hvCalcRun, hvCalcWords), 2026-11-19 ====
     The calculator's arithmetic, with no page in it: from a start position and the moves played from it, what each
     move took and its points (MATERIAL_VALUE: pawn 1, knight 3, bishop 3, rook 5, queen 9; a promotion earns the new
     piece less its pawn, a queen +8, a rook +4, a bishop or knight +2, and a capturing one both; en passant takes a
     pawn), each side's total, and where the trades stand: 'mate' (the side to move is checkmated), 'open' (the side
     to move can take on the square of the last capture or promotion: pzAllLegalMoves, so a pinned piece can't),
     'done' (after one) or 'none' (before any). a0: the half-moves before the start (hvNodeLabel's ply + off), for the
     move numbers. test-kits/chess-arcade/calc/cases.json runs both in node; Repertoire Lab keeps the same rules and
     words (its own copy of the cases). */
  const HV_CALC_PIECE = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen' };
  function hvCalcRun(start, moves, a0){
    let st = start, last = null;
    const events = [], tot = { w:0, b:0 }, took = { w:[], b:[] }, promo = { w:[], b:[] };
    for(let i = 0; i < moves.length; i++){
      const w = moves[i];
      const mv = w ? pzAllLegalMoves(st).find(m=> m.from===w.from && m.to===w.to && (m.promotion || null)===(w.promotion || null)) : null;
      if(!mv) break;          // (a move that isn't legal there ends the count)
      const next = pzApplyMoveRaw(st, mv), side = st.turn;
      const cap = mv.isEP ? 'p' : (mv.captured || null), pr = mv.promotion || null;
      const pts = (cap ? MATERIAL_VALUE[cap] : 0) + (pr ? MATERIAL_VALUE[pr] - 1 : 0);
      const a = (a0 || 0) + i + 1, num = Math.ceil(a / 2);
      let san = pzMoveToSAN(st, mv, next);
      if(mv.isCastle && pzIsInCheck(next, next.turn)) san += pzAllLegalMoves(next).length ? '+' : '#';      // (pzMoveToSAN writes castling bare)
      events.push({ label: a % 2 ? num+'. '+san : num+'...'+san, san, side, took:cap, promo:pr, points:pts });
      if(cap) took[side].push(cap);
      if(pr) promo[side].push(pr);
      tot[side] += pts;
      if(pts) last = mv.to;
      st = next;
    }
    const legal = pzAllLegalMoves(st);
    let status = 'none', square = null;
    if(!legal.length && pzIsInCheck(st, st.turn)) status = 'mate';
    else if(last!=null && legal.some(m=> m.to===last && (m.captured || m.isEP))){ status = 'open'; square = idxToAlg(last); }
    else if(last!=null) status = 'done';
    return { events, white:tot.w, black:tot.b, balance:tot.w - tot.b, whiteTook:took.w, blackTook:took.b, whitePromo:promo.w, blackPromo:promo.b,
      toMove:st.turn, status, square };
  }
  // ... and its words (the same in Repertoire Lab). you: 'w' or 'b' when the app knows the player's color: "(you)"
  // after it in the balance and the took / promoted lines, never in the verdict
  function hvCalcWords(R, you){
    const SIDE = { w:'White', b:'Black' }, who = (s)=> SIDE[s]+(you===s ? ' (you)' : '');
    const sum = (l)=> l.reduce((x, p)=> x + MATERIAL_VALUE[p], 0), name = (l)=> l.map(p=> HV_CALC_PIECE[p]).join(', ');
    const any = R.events.some(e=> e.points > 0), b = R.balance;
    const took = (s, l)=> who(s)+' took: '+(l.length ? name(l)+' ('+sum(l)+')' : 'nothing');
    const promo = (s, l)=> l.length ? who(s)+' promoted: '+name(l)+' (+'+(sum(l) - l.length)+')' : null;
    return {
      events: R.events.map(e=> ({ label:e.label, pointsText: e.points ? '+'+e.points : '',
        text: [e.took ? 'takes a '+HV_CALC_PIECE[e.took] : '', e.promo ? 'promotes to a '+HV_CALC_PIECE[e.promo] : ''].filter(Boolean).join(', ') })),
      balance: b > 0 ? who('w')+' +'+b : b < 0 ? who('b')+' +'+(-b) : 'Even',
      whiteTook: any ? took('w', R.whiteTook) : null, blackTook: any ? took('b', R.blackTook) : null,
      whitePromo: promo('w', R.whitePromo), blackPromo: promo('b', R.blackPromo),
      status: R.status==='mate' ? 'Checkmate. The count doesn\u2019t matter now.' : R.status==='open' ? 'Not finished: '+SIDE[R.toMove]+' can take back on '+R.square+'.'
        : R.status==='done' ? 'Trades finished.' : 'No captures yet.',
      verdict: R.status!=='done' ? null : b > 0 ? 'White comes out ahead by '+b+'.' : b < 0 ? 'Black comes out ahead by '+(-b)+'.' : 'It\u2019s an even trade.',
    };
  }
  /* ==== end of the count ==== */

