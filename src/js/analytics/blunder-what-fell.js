  /* ---- Blunder Forensics, part 2 (2026-11-26; spec ~/blunder-work/spec.md F3.4, F3.5, F4, F5): What fell (the punishing reply's
     mechanism, in plain words; the eight names that were right in 85%+ of 40+ ?? read against deep Stockfish 18), Moves that held (the
     moves within 15 points of the best: only one, 2 to 9, 10 or more; How you got ahead's 15 points), the check at each ?? (bfc*: in the
     quick pass's job, its lock, Pause, power and tablet rules; never on a phone, in a live game or in Repertoire Lab; 10 lines at the
     position before the ??, 3 lines after it, their pass) and the move's own facts in the review's floating comment card at a ?? (bfFp*).
     Names come from the check's lines where this device has checked the ??, else from the review's own best moves (the mates, a piece
     taken at once, a fork, a discovered check: the same name as from the whole line in 406 of 406 read), else from the scores alone (a
     mate allowed or lost). Quick scores never name anything (the list and the review read reviews and Lichess's analysis only). ---- */
  // ---- the board tests: ~/blunder-work/measure/labels.py's rules (python-chess), written again on the app's own boards ----
  var BFV = { p:1, n:3, b:3, r:5, q:9, k:100 }, BF_PRO = { q:0, r:1, b:2, n:3 };
  function bfVal(p){ return p ? BFV[p.type] : 0; }
  function bfCapQ(m){ return !!(m.captured || m.isEP); }
  // python-chess's order of legal moves among equals: pieces before pawns, the higher square first, a queen promotion first
  function bfFirst(a, b){
    const pa = a.piece==='p' ? 1 : 0, pb = b.piece==='p' ? 1 : 0;
    if(pa!==pb) return pa < pb;
    if(a.from!==b.from) return a.from > b.from;
    return (BF_PRO[a.promotion] || 0) < (BF_PRO[b.promotion] || 0);
  }
  // the legal captures on an occupied square (only the pieces that attack it can)
  function bfCapsOn(st, sq){
    const out = [], B = st.board;
    for(let i = 0; i < 64; i++){
      const p = B[i];
      if(!p || p.color!==st.turn || !attacksSquare(B, i, p, sq)) continue;
      for(const x of pzPseudoMovesFor(st, i)) if(x.to===sq && !pzIsInCheck(pzApplyMoveRaw(st, x), st.turn)) out.push(x);
    }
    return out;
  }
  // the most the side to move wins by capturing on sq first (0 = it doesn't), the cheapest attacker each time (a promotion counts 8 more)
  function bfSeeSq(st, sq){
    const t = st.board[sq];
    if(!t) return 0;
    let m = null, mk = 0;
    for(const x of bfCapsOn(st, sq)){ const k = BFV[x.piece] + (x.promotion ? 8 : 0); if(!m || k < mk || (k===mk && bfFirst(x, m))){ m = x; mk = k; } }
    if(!m || t.type==='k') return 0;
    return Math.max(0, bfVal(t) + (m.promotion ? BFV[m.promotion] - 1 : 0) - bfSeeSq(pzApplyMoveRaw(st, m), sq));
  }
  // what the mover nets by m and the captures on its square that follow
  function bfSeeMove(st, m){
    const cap = st.board[m.to];
    return (cap ? bfVal(cap) : m.isEP ? 1 : 0) + (m.promotion ? BFV[m.promotion] - 1 : 0) - bfSeeSq(pzApplyMoveRaw(st, m), m.to);
  }
  function bfAtts(B, sq){ const p = B[sq], o = []; if(p) for(let t = 0; t < 64; t++) if(attacksSquare(B, sq, p, t)) o.push(t); return o; }
  // the pieces of c the piece on sq attacks that are worth more than it, or have no guard, or are the king (pawns left out)
  function bfHitVal(B, sq, c){
    const a = B[sq], out = [];
    bfAtts(B, sq).forEach(t=>{ const p = B[t]; if(p && p.color===c && p.type!=='p' && (p.type==='k' || bfVal(p) > bfVal(a) || !attackersOf(B, t, c).length)) out.push(t); });
    return out;
  }
  function bfUciMove(st, u){
    if(typeof u!=='string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) return null;
    const f = pzAlgToIdx(u.slice(0, 2)), t = pzAlgToIdx(u.slice(2, 4)), pr = u.length > 4 ? u[4] : null;
    return pzLegalMovesFrom(st, f).find(x=> x.to===t && (x.promotion || null)===pr) || null;
  }
  function bfMated(st){ return pzIsInCheck(st, st.turn) && !pzAllLegalMoves(st).length; }
  // a mate in a score from the side to move (the engine's: 30000 - n mates in n, -30000 + n mated in n): +n / -n, null for none
  function bfMateN(v){ return v==null || Math.abs(v) <= 20000 ? null : v > 0 ? 30000 - v : -(30000 + v); }
  // One ??: st0 the position before the move m (the mover M to move), st1 after it; pv the punishing line from st1 (UCI, theirs first);
  // mb / ma M's mate before / after (+n M mates in n, -n M is mated in n). { k, sub, chk }: k mate (sub 'back': a back-rank mate) | lost
  // (lost a mate) | exch (your capture lost material) | moved (the piece moved was taken) | loose (another piece was taken) | fork | disc
  // (a discovered attack; sub 'check') | other (none of these: labels.how's pin, skewer, pawn, missed, later, material and the rest)
  function bfHow(st0, m, st1, pv, mb, ma){
    const M = st0.turn, O = opp(M);
    pv = Array.isArray(pv) ? pv : [];
    if(ma!=null && ma < 0){
      let sub = '', c = st1, ok = true;
      for(const u of pv){ const x = bfUciMove(c, u); if(!x){ ok = false; break; } c = pzApplyMoveRaw(c, x); }
      if(ok && bfMated(c)){
        const ks = findKing(c.board, M), br = M==='w' ? 0 : 7;
        if(ks >= 0 && Math.floor(ks / 8)===br && attackersOf(c.board, ks, O).some(s=> Math.floor(s / 8)===br && (c.board[s].type==='r' || c.board[s].type==='q'))) sub = 'back';
      }
      return { k:'mate', sub };
    }
    if(mb!=null && mb > 0 && !(ma!=null && ma > 0)) return { k:'lost', sub:'' };
    if(!pv.length) return { k:'other', sub:'none' };
    const r1 = bfUciMove(st1, pv[0]);
    if(!r1) return { k:'other', sub:'bad' };
    const mc = bfCapQ(m), sm = mc ? bfSeeMove(st0, m) : 0;
    if(mc && sm <= -2 && r1.to===m.to) return { k:'exch', sub:'' };
    const st2 = pzApplyMoveRaw(st1, r1), cap = st1.board[r1.to], trade = mc && r1.to===m.to && sm > -2, s1 = cap ? bfSeeMove(st1, r1) : 0;
    if(cap && cap.color===M && cap.type!=='p' && s1 >= 2 && !trade) return { k:r1.to===m.to ? 'moved' : 'loose', sub:cap.type };
    if(!cap || s1 < 2){
      const tg = bfHitVal(st2.board, r1.to, M);
      if(tg.length >= 2 && bfSeeSq(st2, r1.to) < bfVal(st2.board[r1.to])) return { k:'fork', sub:st2.board[r1.to].type, chk:pzIsInCheck(st2, M) };
    }
    const line = [];
    let c = st1;
    for(const u of pv.slice(0, 6)){ const x = bfUciMove(c, u); if(!x) break; line.push([c, x]); c = pzApplyMoveRaw(c, x); }
    if(!r1.isCastle) for(let s = 0; s < 64; s++){
      const p = st2.board[s];
      if(!p || p.color!==O || (p.type!=='b' && p.type!=='r' && p.type!=='q') || s===r1.to) continue;
      const was = new Set(bfAtts(st1.board, s)), hit = bfAtts(st2.board, s).filter(t=> !was.has(t) && st2.board[t] && st2.board[t].color===M && (st2.board[t].type==='k' || bfVal(st2.board[t]) >= 3));
      if(!hit.length) continue;
      if(hit.some(t=> st2.board[t].type==='k')) return { k:'disc', sub:'check' };
      if(line.slice(2).some(([b, x])=> bfCapQ(x) && hit.indexOf(x.to) >= 0 && b.board[x.from] && b.board[x.from].color===O)) return { k:'disc', sub:'' };
    }
    return { k:'other', sub:'' };
  }
  // the engine's CLAMP letter for a name (spec F3.4: C 99%, L 95%, A 91% for discovered attacks on 40+ read; never counted with yours)
  function bfLetter(h){ return !h ? '' : h.k==='mate' || h.k==='lost' ? 'C' : h.k==='fork' ? (h.chk ? 'C' : 'L') : h.k==='disc' ? 'A' : h.k==='exch' || h.k==='moved' || h.k==='loose' ? 'L' : ''; }
  // their threat (labels.threat): their best move had you passed (N) was the very reply (or landed on its square): 'stood'
  function bfThreat(h, N, r1u, gain){
    if(!h || h.k==='other' || h.k==='lost') return 'na';
    if(!N) return 'check';
    const nb = N[1] || '';
    if(r1u && (nb===r1u || (nb.slice(2, 4)===r1u.slice(2, 4) && nb.length===r1u.length))) return 'stood';
    return gain!=null && gain >= 15 ? 'other' : 'created';
  }
  // moves that held from a search's lines (score from the side to move, best first): within 15 points of the best (How you got ahead's rule)
  function bfHeldN(L){ if(!Array.isArray(L) || !L.length) return null; const w0 = ahcWin(L[0][0]); return L.filter(x=> w0 - ahcWin(x[0]) < AHC_HOLD).length; }
  // the bucket: only one (the review's three lines say so, else the check's ten), 2 to 9, 10 or more (the check's ten); '2+' while
  // only the review says it; '' unknown
  function bfBucket(gp, cnt){
    if(gp && gp.one) return '';
    if(gp) return gp.two >= AHC_HOLD ? '1' : cnt==null ? '2+' : cnt >= 10 ? '10+' : '2-9';
    return cnt==null ? '' : cnt <= 1 ? '1' : cnt >= 10 ? '10+' : '2-9';
  }
  var BF_HOW = { mate:'Allowed a mate', back:'Allowed a back-rank mate', lost:'Lost a mate you had', exch:'Your capture lost material', moved:'The piece you moved was taken',
    loose:'A piece left loose was taken', fork:'A fork', disc:'A discovered attack', other:'Something else' };
  var BF_HOWT = { lost:'lost a mate they had', exch:'their capture lost material', moved:'the piece they moved was taken' };
  var BF_HK = ['loose', 'moved', 'exch', 'fork', 'disc', 'mate', 'lost', 'other'];
  function bfHowW(k, sub, theirs){ const w = k==='mate' && sub==='back' ? BF_HOW.back : (theirs && BF_HOWT[k]) || BF_HOW[k] || ''; return theirs ? w.charAt(0).toLowerCase()+w.slice(1) : w; }

