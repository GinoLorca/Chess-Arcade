  /* ---- Train it (2026-12-20; ~/train-work/SPEC.md, stage 1): a structure's master positions (PS_TRAIN, by card) played on the
     puzzle board and judged from the engine data stored with them, never by an engine while you answer. One exercise machine
     with Find the plan: the same kind ('plan'), key ('w:' + fen4), attempts (GZ.A, in the Puzzles database), ladder (gzLadder,
     with the letter c: close, back tomorrow at the same step) and judge; each door keeps its own words. This part is the core:
     the runner items (TR.P, in memory only and never in GZ.P, so the Puzzles tab's own kinds never see them), built once a
     load from PS_TRAIN (trBuildMasters); the plan signatures (plSig) and the board fact (plFacts); the score and engine words
     (trSc, trBy); which cards have Train it (trCardOf, trOn); Repertoire Lab (trRl: one line there, nothing else); and the
     read of the answers store before anything of Train it writes an attempt (trReadAnswers) ---- */
  var TR_OK = true, TR_SYNC_OK = true, TR_FTP_BANDS = true;
  // P: the runner items by key; back: where a run returns to (the page's scroll, card, orientation, role); mb: the masters
  // built; ask: the answers store asked for; draw, poll: the page's redraw once it is read, and the timer that waits for it
  // (stage 2) mem: the Train it database can't be used (your records live in memory for the visit); g: the look's rows by game id
  // (store g); m: this device's measures by k (store m); ld: your records read (0 not asked, 1 reading, 2 read); ldp: that read
  // (stage 3) o: the outbox's rows by k (store o: this device's attempts of Train it's keys); oq, oqT: attempts held until the answers
  // store and your records are read (trNoteAttempt), and the timer that waits for them
  var TR = { P:new Map(), back:null, mb:false, ask:false, draw:null, poll:0, mem:false, g:new Map(), m:new Map(), ld:0, ldp:null, o:new Map(), oq:[], oqT:0 };
  var PL_VAL = { p:1, n:3, b:3, r:5, q:9 };          // a unit's value (plSig's even; plFacts' order, a king after the queen)
  var PL_UNIT = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen' };
  // a card's Train it data (PS_TRAIN.cards[id]: by, sig, pos), or null; Train it is on for a card that has it
  function trCardOf(id){
    const C = typeof PS_TRAIN==='object' && PS_TRAIN && PS_TRAIN.cards;
    return C && typeof id==='string' && Object.prototype.hasOwnProperty.call(C, id) && C[id] && typeof C[id]==='object' ? C[id] : null;
  }
  function trOn(id){ return TR_OK && !!trCardOf(id); }
  // Repertoire Lab (its embed, or its own history page): there Train it is only the line "Train it runs in Chess Arcade."
  function trRl(){ return hrRl() || document.documentElement.classList.contains('rl-history'); }
  // a record is shown when one of its games is this account's (gzWinMine's rule: no account written, or the Lichess name as
  // the record was made with it); a master position always (its games have none)
  function trShown(rec){
    const me = String(ghMe() || '').toLowerCase();
    return !!rec && Array.isArray(rec.games) && rec.games.some(G=> !!G && (!G.u || G.u===me));
  }
  // a stored score (centipawns from the side to move; a mate in n as +-(10000 - n)) in the app's words, from that side's view:
  // +0.98, \u22121.76, #3, #-3; '' for no score
  function trSc(cp){
    const v = typeof cp==='number' ? cp : typeof cp==='string' && cp.trim() ? Number(cp) : NaN, a = Math.abs(v);
    if(!isFinite(v)) return '';
    return ghbScoreText(a >= 9000 ? { type:'mate', value:(v > 0 ? 1 : -1) * (10000 - a) } : { type:'cp', value:v }, 'w');
  }
  // (fix round 2, 2026-12-21) a master position is known by its game's id alone: 'm:' + the masters database's id (SPEC 3.4),
  // which no game of yours has (Lichess ids; cc-... for chess.com). Never by src 'm': the rules' mate-in-1 puzzles of Puzzles
  // from your games ("Found by Chess Arcade's rules") have it too
  function trMasterG(G){ return !!G && typeof G.id==='string' && G.id.slice(0, 2)==='m:'; }
  function trMasterIt(it){ return !!it && !!it.tr && Array.isArray(it.games) && trMasterG(it.games[0]); }
  // who checked a position: a master position the card's engine at that position's own depth, your own this Mac's Stockfish 16
  function trBy(rec){
    if(!trMasterIt(rec)) return 'Stockfish 16 on your Mac';
    const C = trCardOf(rec.st && rec.st[0]), d = Number(rec.d);
    return String((C && typeof C.by==='string' && C.by) || 'Stockfish 18').replace(/ /g, '\u00a0')+(d > 0 ? ' at\u00a0depth\u00a0'+d : '');          // "Stockfish 18" and "at depth 24" each on one line (stage 2: the line breaks before "at")
  }
  // the key of a board as Find the plan writes it (wdpKey of wdFen): 'w:' + the first four FEN fields, castling only where king
  // and rook still stand, en passant only when a legal capture can use it
  function trKey(st, fen){
    const c = st.castling, ep = st.epSquare!=null && pzAllLegalMoves(st).some(m=> m.isEP) ? idxToAlg(st.epSquare) : '-';
    return 'w:'+String(fen).split(' ')[0]+' '+st.turn+' '+(((c.wK ? 'K' : '')+(c.wQ ? 'Q' : '')+(c.bK ? 'k' : '')+(c.bQ ? 'q' : '')) || '-')+' '+ep;
  }
  // every card's master positions as runner items (SPEC 3.4), once a load. A position is left out (one console.warn names all
  // of them) when its game's moves don't replay as far as the position (by the round's own replay, pzApplySAN; the whole game is
  // replayed by the tool that writes the data and by its check), don't reach its board at q (board, side, castling, as plGameOk
  // compares) or don't play its master's move there; when its solution isn't one of
  // its right moves or isn't legal there; when its key isn't its board's; or when another position has the same board
  function trBuildMasters(){
    if(TR.mb) return TR.P;
    TR.mb = true;
    const C = typeof PS_TRAIN==='object' && PS_TRAIN && PS_TRAIN.cards ? PS_TRAIN.cards : {}, bad = [], R = new Map();
    Object.keys(C).forEach(id=>{
      const pos = C[id] && Array.isArray(C[id].pos) ? C[id].pos : [];
      pos.forEach((p, k)=>{
        const it = trMaster(id, p, R), dup = !!it && TR.P.has(it.f);
        if(it && !dup) TR.P.set(it.f, it);
        else bad.push(id+' #'+(k + 1)+(p && typeof p.id==='string' ? ' '+p.id : '')+(dup ? ' (its board is another position\u2019s)' : ''));
      });
    });
    if(bad.length) console.warn('Train it: '+bad.length+' master position'+(bad.length===1 ? '' : 's')+' left out (the game\u2019s moves don\u2019t reach the position, or its data doesn\u2019t hold): '+bad.join(', '));
    return TR.P;
  }
  // one master position as a runner item, or null. R: the games replayed so far, by their moves
  function trMaster(id, p, R){
    try{
      if(!p || typeof p.fen!=='string' || typeof p.mv!=='string' || typeof p.sol!=='string' || typeof p.mu!=='string') return null;
      const q = Number(p.q), T = p.mv.split(' ').filter(Boolean);
      if(!(q > 0) || Math.floor(q)!==q || T.length <= q) return null;
      if(!Array.isArray(p.top) || !p.top.length || !Array.isArray(p.ok) || p.ok.indexOf(p.sol) < 0 || (p.r!=='a' && p.r!=='b')) return null;
      let S = R.get(p.mv);
      if(S===undefined) R.set(p.mv, S = { st:[pzStartPosition()], mv:[] });
      if(S) try{ while(S.mv.length <= q){ const x = pzApplySAN(S.st[S.mv.length], T[S.mv.length]); S.st.push(x.next); S.mv.push(x.move); } }catch(e){ S = null; R.set(p.mv, null); }
      if(!S) return null;
      const f3 = (s)=> String(s).split(' ').slice(0, 3).join(' '), m = S.mv[q];
      if(f3(pzStateToFEN(S.st[q]))!==f3(p.fen) || idxToAlg(m.from)+idxToAlg(m.to)+(m.promotion || '')!==p.mu) return null;
      const st = hvStateFromFen(p.fen);
      pzApplyUCI(st, p.sol);                       // (throws when the solution isn't legal there)
      const f = trKey(st, p.fen);
      if(p.f!=null && p.f!==f) return null;
      const cp = (a)=> Array.isArray(a) ? a.map(x=> Array.isArray(x) ? x.slice() : x) : [];
      return { f, kind:'plan', tr:1, src:'m', fen:p.fen, line:[p.sol], sol:p.sol, d:Number(p.d) || 0, top:cp(p.top), ok:cp(p.ok), ok2:cp(p.ok2),
        bl:cp(p.bl), my:cp(p.my), pass:p.pass, mt:cp(p.mt), st:[id, Number(p.m) || 0, p.r], pl:Number(p.p) || 0,
        games:[{ id:'m:'+p.id, mid:p.id, q, san:T[q], toks:T.slice(0, q).join(' '), gm:'', src:'m', me:st.turn, w:p.w, b:p.b, we:p.we, be:p.be,
          ev:p.ev, yr:p.yr, res:p.res, mv:p.mv }] };
    }catch(e){ return null; }
  }
  // the plans a move carries out (SPEC 3.2): the indices (ascending) of the card's plans for this role whose signature holds;
  // a plan holds when any of its tests holds, a test when all its fields hold; squares are written for the card's m = 0 board
  // and flipped top to bottom when the position's m is 1. card: the card's id, or the card itself. [] for a move not legal
  function plSig(fen, uci, card, role, m){ return plSigTests(fen, uci, card, role, m).map(x=> x[0]); }
  // the same with the test that holds for each (its first): [[plan, test], ...]. A test may carry a sentence of its own (say, written as
  // PS_PLANS' does): shown under the plan's name in its place, on boards where only a part of the plan's sentence is true
  function plSigTests(fen, uci, card, role, m){
    const C = typeof card==='string' ? trCardOf(card) : card, T = C && C.sig && Array.isArray(C.sig[role]) ? C.sig[role] : null;
    if(!T) return [];
    let st = null, x = null;
    try{ st = hvStateFromFen(fen); x = pzApplyUCI(st, String(uci)); }catch(e){ return []; }
    const out = [];
    T.forEach((tests, i)=>{ const t = Array.isArray(tests) ? tests.find(t=> plSigHolds(t, st, x.move, x.next, Number(m)===1)) : null; if(t) out.push([i, t]); });
    return out;
  }
  // one test of a signature on a move (st the board before it, nx after it); a field this build doesn't know never holds
  function plSigHolds(t, st, mv, nx, flip){
    if(!t || typeof t!=='object') return false;
    const B = st.board, pc = B[mv.from], me = pc.color, sq = (s)=> flip ? wdFlipSq(String(s)) : String(s), ks = Object.keys(t);
    const him = me==='w' ? 'b' : 'w', could = (bd, c, X)=>{          // from where side c, to move on this board, could take on X, were a pawn of the other side there: legal captures (a unit pinned to its king can't)
      const N = { board:bd.slice(), turn:c, castling:{}, epSquare:null };
      N.board[X] = { type:'p', color:c==='w' ? 'b' : 'w' };
      return attackersOf(N.board, X, c).filter(j=> pzLegalMovesFrom(N, j).some(y=> y.to===X));
    };
    for(let i = 0; i < ks.length; i++){
      const k = ks[i], v = t[k];
      if(k==='pc'){ if(String(v).indexOf(pc.type.toUpperCase()) < 0) return false; }
      else if(k==='castle'){ if(!!v!==!!mv.isCastle) return false; }
      else if(k==='from' || k==='to'){ const s = idxToAlg(k==='from' ? mv.from : mv.to); if(!Array.isArray(v) || !v.some(y=> sq(y)===s)) return false; }
      else if(k==='home'){ if(!!v!==(idxRC(mv.from)[0]===(me==='w' ? 0 : 7))) return false; }
      else if(k==='cap'){ if(!!v!==(!!mv.captured || !!mv.isEP)) return false; }
      else if(k==='even'){ const tk = mv.isEP ? 'p' : mv.captured; if(!!v!==(!!tk && PL_VAL[tk]!==undefined && PL_VAL[tk]===PL_VAL[pc.type])) return false; }
      else if(k==='newFile'){ if(!!v!==(idxRC(mv.from)[1]!==idxRC(mv.to)[1])) return false; }
      else if(k==='file'){
        if(v!=='mine') return false;
        const f = idxRC(mv.to)[1];                   // no pawn of the mover on the file it goes to, before the move
        for(let r = 0; r < 8; r++){ const p = B[rcIdx(r, f)]; if(p && p.type==='p' && p.color===me) return false; }
      }
      else if(k==='hits'){
        const X = pzAlgToIdx(sq(v));
        if(!(X >= 0 && X < 64) || !attacksSquare(nx.board, mv.to, nx.board[mv.to], X) || attacksSquare(B, mv.from, pc, X)) return false;
      }
      // (batch 1, 2026-12-24) more, for the structures after the isolated d-pawn: a plan's sentence shows under the move, so its tests take
      // only boards where the sentence is true (an older build doesn't know them: never held there)
      else if(k==='at' || k==='my'){                 // what stands on named squares before the move: the other side's units (at), the mover's own (my), one of the letters given
        const who = k==='my' ? me : (me==='w' ? 'b' : 'w');
        if(!v || typeof v!=='object' || !Object.keys(v).every(s=>{ const p = B[pzAlgToIdx(sq(s))]; return !!p && p.color===who && String(v[s]).indexOf(p.type.toUpperCase()) >= 0; })) return false;
      }
      else if(k==='faces'){                          // after the move the moved unit attacks a unit of the other side of one of these letters
        let hit = false;
        for(let X = 0; X < 64 && !hit; X++){ const p = nx.board[X]; hit = !!p && p.color!==me && String(v).indexOf(p.type.toUpperCase()) >= 0 && attacksSquare(nx.board, mv.to, nx.board[mv.to], X); }
        if(!hit) return false;
      }
      else if(k==='opp'){                            // on the file it goes to stands, before the move, a unit of the other side of one of these letters (whatever is between), not on its own square
        const f = idxRC(mv.to)[1];
        let hit = false;
        for(let r = 0; r < 8 && !hit; r++){ const j = rcIdx(r, f), p = B[j]; hit = !!p && j!==mv.to && p.color!==me && String(v).indexOf(p.type.toUpperCase()) >= 0; }
        if(!hit) return false;
      }
      else if(k==='queens'){ if(!!v!==['w', 'b'].every(c=> B.some(p=> !!p && p.type==='q' && p.color===c))) return false; }          // both queens on the board before the move
      else if(k==='under'){ const X = pzAlgToIdx(sq(v)); if(!(X >= 0 && X < 64) || !could(B, him, X).length) return false; }          // the other side could take on this square, were it its turn, before the move
      else if(k==='need'){                           // the mover guards this square no more often than the other side attacks it, before the move (both counted by legal captures)
        const X = pzAlgToIdx(sq(v));
        if(!(X >= 0 && X < 64) || could(B, me, X).length > could(B, him, X).length) return false;
      }
      else if(k==='takes'){                          // at its next turn the unit that moved could take on this square (whatever stands there but a king, or nothing): like hits, but a unit pinned to its own king can't
        const X = pzAlgToIdx(sq(v)), p = nx.board[X];
        if(!(X >= 0 && X < 64) || (p && p.type==='k') || !could(nx.board, me, X).some(j=> j===mv.to)) return false;
      }
      else if(k==='guard'){ if(!!v!==could(nx.board, me, mv.to).some(j=> nx.board[j].type!=='k')) return false; }          // after the move another unit of the mover, not its king, could take back on the square it went to
      else if(k==='ahead'){                          // the mover's pieces and pawns are worth more than the other side's (1, 3, 3, 5, 9), before the move
        const w = (c)=> B.reduce((s, p)=> s + (p && p.color===c ? PL_VAL[p.type] || 0 : 0), 0);
        if(!!v!==(w(me) > w(him))) return false;
      }
      else if(k==='rights'){ const c = st.castling || {}; if(!!v!==!!(me==='w' ? c.wK || c.wQ : c.bK || c.bQ)) return false; }          // the mover may still castle (a right is left), before the move
      else if(k==='pawns'){                          // the mover has 'more' or 'less' pawns than the other side, before the move
        const n = (c)=> B.filter(p=> !!p && p.type==='p' && p.color===c).length, d = n(me) - n(him);
        if(!(v==='more' ? d > 0 : v==='less' && d < 0)) return false;
      }
      else if(k==='not'){ if(!Array.isArray(v) || v.some(u=> plSigHolds(u, st, mv, nx, flip))) return false; }          // none of these tests holds
      else if(k==='say') continue;                   // its own sentence (plSigTests): nothing to hold
      else return false;
    }
    return true;
  }
  // the board fact (SPEC 7): what the move newly attacks and how that unit is held, as one sentence, or ''. Hitters and guards
  // are legal captures (a piece pinned to its king never counts; a king only where it may take). On the board after the move,
  // given back to the mover (en passant cleared, castling kept), the mover's units that may take the unit (the moved piece
  // among them, else the unit is left out); then, the moved piece taken there (a pawn on the last rank as a queen), the other
  // side's units that may take back. At most two units, the most valuable first. Castling, or a check: none. q: the plies
  // before the position (the move is named wdMoveName(q + 1, its SAN))
  // (fix round 2, 2026-12-21; SPEC 7's amendment) per unit, in this order: b. one that may itself take the piece that moved,
  // the swap-off there (it takes first) 0 or better for its side: no fact for it; a. one worth more than the piece that moved:
  // "the c6-knight is now hit by the d5-pawn" (no counts, no guard); c. one hit more times than guarded whose swap-off (the
  // cheapest hitter first) loses material for the mover: ", but taking it now loses material" after the counts. None left: no fact
  // (2026-12-28) a knight, bishop, rook or queen that lands right in front of an isolated pawn of the other side blocks it: that
  // comes first, with its guards ("23.Nbd4 blocks the d5-pawn and is guarded 4 times (...)"), in place of the file. Of the units it hits
  // only what the block itself wins stays: one hit more often than guarded, or a bigger one while nothing may take the blocker
  function plFacts(fen, uci, q){
    let st = null, x = null;
    try{ st = hvStateFromFen(fen); x = pzApplyUCI(st, String(uci)); }catch(e){ return ''; }
    const mv = x.move, A = x.next, me = st.turn;
    if(mv.isCastle || pzIsInCheck(A, A.turn)) return '';
    const val = (t)=> PL_VAL[t] || 100;
    const nm = (B, i)=> B[i].type==='p' ? 'the '+idxToAlg(i)+'-pawn' : B[i].type.toUpperCase()+idxToAlg(i);
    const ord = (B, L)=> L.slice().sort((a, b)=> val(B[a].type) - val(B[b].type) || a - b);          // by value, then square (a1 = 0)
    // the swap-off on one square: v0 the unit taken first; VA the values of the side that takes first, in the order they take
    // (the first always takes), VG the other side's; a later capture only when it pays (either side may stop). What the side
    // that takes first comes out with (below 0: it loses material)
    const swap = (v0, VA, VG)=>{
      const V = [];
      for(;;){ const L = V.length % 2 ? VG : VA, k = V.length >> 1; if(k >= L.length) break; V.push(L[k]); }
      let g = 0;
      for(let i = V.length - 1; i > 0; i--) g = Math.max(0, V[i - 1] - g);
      return v0 - g;
    };
    const takers = (L, X)=>{ const o = []; L.forEach(y=>{ if(y.to===X && o.indexOf(y.from) < 0) o.push(y.from); }); return o; };
    const N = { board:A.board, turn:me, castling:Object.assign({}, A.castling), epSquare:null }, NL = pzAllLegalMoves(N), U = [];
    const AL = pzAllLegalMoves(A), mvV = val(A.board[mv.to].type), mvN = nm(A.board, mv.to);          // the other side's moves now; the piece that moved
    for(let X = 0; X < 64; X++){
      const p = A.board[X];
      if(!p || p.color===me || p.type==='k') continue;
      if(!attacksSquare(A.board, mv.to, A.board[mv.to], X) || attacksSquare(st.board, mv.from, st.board[mv.from], X)) continue;
      const hit = takers(NL, X), tk = NL.find(y=> y.from===mv.to && y.to===X && (!y.promotion || y.promotion==='q'));
      if(hit.indexOf(mv.to) < 0 || !tk) continue;
      const C = pzApplyMoveRaw(N, tk);
      const H = ord(N.board, hit), Gd = ord(C.board, takers(pzAllLegalMoves(C), X));
      const tb = AL.find(y=> y.from===X && y.to===mv.to && (!y.promotion || y.promotion==='q'));          // b: it may take the piece that moved
      if(tb){
        const C2 = pzApplyMoveRaw(A, tb), more = ord(A.board, takers(AL, mv.to).filter(i=> i!==X)), back = ord(C2.board, takers(pzAllLegalMoves(C2), mv.to));
        if(swap(mvV, [val(p.type)].concat(more.map(i=> val(A.board[i].type))), back.map(i=> val(C2.board[i].type))) >= 0) continue;
      }
      U.push({ X, v:val(p.type), t:p.type, hit:H.map(i=> nm(N.board, i)), guard:Gd.map(i=> nm(C.board, i)),
        lose:H.length > Gd.length && swap(val(p.type), H.map(i=> val(N.board[i].type)), Gd.map(i=> val(C.board[i].type))) < 0 });          // c
    }
    U.sort((a, b)=> b.v - a.v || a.X - b.X);
    const n = (k)=> k===1 ? 'once' : k===2 ? 'twice' : k+' times';
    const them = opp(me), aw = me==='w' ? 1 : -1, [tr, tc] = idxRC(mv.to), theirP = (r, c)=>{ const p = pzOnBoard(r, c) ? A.board[rcIdx(r, c)] : null; return !!p && p.type==='p' && p.color===them; };
    let block = '';
    if(A.board[mv.to].type!=='p' && A.board[mv.to].type!=='k' && theirP(tr + aw, tc) && ![0, 1, 2, 3, 4, 5, 6, 7].some(r=> theirP(r, tc - 1) || theirP(r, tc + 1))){
      const B = A.board.slice(); B[mv.to] = { type:'p', color:them };          // who may take back there: my units that could take a pawn on that square
      const g = ord(B, takers(pzAllLegalMoves({ board:B, turn:me, castling:N.castling, epSquare:null }), mv.to));
      block = ' blocks the '+idxToAlg(rcIdx(tr + aw, tc))+'-pawn and is '+(g.length ? 'guarded '+n(g.length)+' ('+g.map(i=> nm(B, i)).join(', ')+')' : 'not guarded');
    }
    const free = !takers(AL, mv.to).length;
    const facts = U.filter(u=> !block || (u.v > mvV ? free : u.hit.length > u.guard.length && !u.lose)).slice(0, 2).map(u=> 'the '+idxToAlg(u.X)+'-'+PL_UNIT[u.t]+' is now hit '+(u.v > mvV ? 'by '+mvN :          // a: worth more than the piece that moved
      n(u.hit.length)+' ('+u.hit.join(', ')+') and '+(u.guard.length ? 'guarded '+n(u.guard.length)+' ('+u.guard.join(', ')+')' : 'not guarded')+
      (u.lose ? ', but taking it now loses material' : '')));
    let file = '';
    const fc = idxRC(mv.to)[1];
    if((mv.piece==='r' || mv.piece==='q') && idxRC(mv.from)[1]!==fc){
      let mine = 0, theirs = 0;                     // the file it goes to, after the move
      for(let r = 0; r < 8; r++){ const p = A.board[rcIdx(r, fc)]; if(p && p.type==='p'){ if(p.color===me) mine++; else theirs++; } }
      file = !mine && !theirs ? 'open' : !mine ? 'half-open' : '';
    }
    const name = wdMoveName((Number(q) || 0) + 1, pzMoveToSAN(st, mv, A));
    if(block) return name+block+(facts.length ? ': '+facts.join('; ') : '')+'.';
    if(file) return name+' takes the '+file+' '+'abcdefgh'.charAt(fc)+'-file'+(facts.length ? ': '+facts.join('; ') : '')+'.';
    return facts.length ? name+': '+facts.join('; ')+'.' : '';
  }
  // the answers store (GZ.A: Find the plan's and every Puzzles kind's attempts), read once from Train it whatever GZ_ON says.
  // Until it is (GZ_LOADED) nothing of Train it writes an attempt: gzRecord would build a fresh row and gzPut it over the
  // stored one (must-never 12); so Start stays disabled and the state line says Reading your progress\u2026 (trDraw). draw: the
  // page's redraw, run once the store is read (checked every 400 ms, up to 20 times, as Analytics' card does; a later call
  // waits again). Never in Repertoire Lab. True when the store is read
  function trReadAnswers(draw){
    if(GZ_LOADED) return true;
    if(trRl()) return false;
    if(typeof draw==='function') TR.draw = draw;
    if(!TR.ask){ TR.ask = true; if(!GZ_LOADED && !GZ_LOADING) GZ_TR = true; gzLoad(); }          // read for Train it alone (GZ_TR) unless already read or being read
    if(!TR.poll){
      let k = 0;
      const w = ()=>{
        if(GZ_LOADED){ TR.poll = 0; const f = TR.draw; TR.draw = null; if(f) f(); }
        else if(k++ < 20) TR.poll = setTimeout(w, 400);
        else TR.poll = 0;
      };
      TR.poll = setTimeout(w, 400);
    }
    return false;
  }
