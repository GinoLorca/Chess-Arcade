  /* ---- Letter pairs: the rules (2026-12-28; ~/pairs-work/DESIGN.md; the user, 2026-11-27: a curriculum "around combinations of weaknesses
     rather than isolated tactical motifs"). A puzzle from your games keeps one CLAMP letter; this reads which TWO letters the best move of the
     side that hits you shows on the board, and says how they meet ("check, then takes the rook on d4"). Read from the position and the line the
     puzzle keeps: no engine, nothing written into the puzzle. Ten tests, each for a thing the board shows, never a guess: 223 of 224 pairs read by
     eye were right, and all 446 sentences of the user's games, and 901 more along their lines, were checked on the board by a second program
     (python-chess). A changed test or sentence: raise LP_V, and each device reads its puzzles again (about 2 s on a Mac, no search). What the
     card and a run do with them: the next block ---- */
  const LP_V = 1, LP_KS = ['CL', 'CA', 'CM', 'CP', 'LA', 'LM', 'LP', 'AM', 'AP', 'MP'];
  const LP_PN = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king' };
  function lpName(k){ return k.charAt(0)+' + '+k.charAt(1); }
  function lpBig(p){ return !!p && p.type!=='p' && p.type!=='k'; }
  function lpNm(B, y){ return (B[y] ? LP_PN[B[y].type] : 'piece')+' on '+idxToAlg(y); }
  function lpRank(s, c){ return c==='w' ? s >> 3 : 7 - (s >> 3); }                 // 0: c's own back rank .. 7: the last
  // the line played out: S the positions, M the moves, from[i]: where the piece taken on move i stood after the first move (it may have walked)
  function lpWalk(Q, line){
    const S = [Q], M = [], from = [];
    let o = new Map();
    for(const u of line){
      const st = S[S.length - 1], m = diMv(st, String(u));
      if(!m) break;
      from.push(o.has(m.to) ? o.get(m.to) : m.to);
      const a = o.has(m.from) ? o.get(m.from) : m.from;
      o = new Map(o); o.delete(m.from); o.set(m.to, M.length ? a : m.to);
      M.push(m); S.push(pzApplyMoveRaw(st, m));
    }
    return { S, M, from };
  }
  // the best capture for the side to move, by exchange count (on: on that square alone)
  function lpBestCap(st, on){
    let b = 0;
    for(const m of pzAllLegalMoves(st)) if((st.board[m.to] || m.isEP || m.promotion) && (on===undefined || m.to===on)) b = Math.max(b, bfSeeMove(st, m));
    return b;
  }
  // every piece of v that falls for good on the line: a knight, bishop, rook or queen, 2 or more up by exchange count (when it only takes back a
  // piece that has just taken something, less what that took), 2 or more up with all that fell before it; and at the end of the line still 2 up:
  // v to move there makes its best capture first, the other side to move takes back on the square of the last move. [] when nothing is won
  function lpWins(Q, v, W){
    const them = opp(v), bal = (st)=> ckMat(st.board, them) - ckMat(st.board, v), b0 = bal(Q), { S, M, from } = W, L = [];
    for(let i = 0; i < M.length; i += 2){
      const st = S[i], c = st.board[M[i].to];
      if(!lpBig(c) || c.color!==v) continue;
      const n = bfSeeMove(st, M[i]), took = i && M[i - 1].to===M[i].to && S[i - 1].board[M[i].to];
      if(n - (took ? CK_V[took.type] : 0) >= 2 && n + bal(st) - b0 >= 2) L.push({ i, at:M[i].to, o:from[i], p:c.type });
    }
    const e = S[S.length - 1], end = M.length && M[M.length - 1].to;
    return L.length && bal(e) - b0 + (e.turn===v ? -lpBestCap(e) : lpBestCap(e, end)) >= 2 ? L : [];
  }
  // how many moves of v's piece on y keep it (legal with v to move, not loose there or a fair trade, and no better piece behind it left to be taken)
  function lpFree(st, y, v){
    const B = st.board, s0 = { board:B, turn:v, castling:{ wK:false, wQ:false, bK:false, bQ:false }, epSquare:null };
    const back = ckAligns(B, opp(v)).filter(a=> (a[0]==='pin' || a[0]==='rpin') && a[2]===y);
    return pzLegalMovesFrom(s0, y).filter(m=>{
      const B1 = pzApplyMoveRaw(s0, m).board;
      return (!ckLoose(B1, m.to) || (B[m.to] && bfSeeMove(s0, m) >= 0)) && !back.some(a=> B1[a[3]] && B1[a[3]].type!=='k' && B1[a[1]] && ckLoose(B1, a[3]));
    }).length;
  }
  // { CL:'check, then takes the rook on d4', ... } for the pairs that hold. Q: the position with the side that hits to move; v: the side that is
  // hit; line: the hitting side's best line, its move first; pm: the engine calls it a mate; wait: v is to move in the real position (Defensive
  // Intelligence), so a piece the threat takes at once can still be a trapped one
  function lpPairs(Q, v, line, pm, wait){
    const out = {}, them = opp(v), W = lpWalk(Q, line), { S, M } = W;
    if(!M.length) return out;
    const t = M[0], B = Q.board, Q2 = S[1], B2 = Q2.board, k = findKing(B2, v), chk = pzIsInCheck(Q2, v), Z = S[S.length - 1];
    const net = !pzAllLegalMoves(Z).length && pzIsInCheck(Z, v);                       // the line ends in checkmate
    const F = net ? [] : lpWins(Q, v, W), w = F[0] || null, G = F.filter(x=> x.i >= 2);       // what falls: at once or later; w the first, G the later ones
    const sl = 'brq'.includes(B2[t.to].type), cap = t.isEP ? { type:'p', color:v } : B[t.to];
    const chks = M.map((m, i)=> i % 2===0 && pzIsInCheck(S[i + 1], v)), run = (i)=>{ for(let j = 0; j < i; j += 2) if(!chks[j]) return false; return true; };       // only checks before move i
    const hits = bfHitVal(B2, t.to, v), safe = bfSeeSq(Q2, t.to) < CK_V[B2[t.to].type];
    const was = new Set(ckAligns(B, them).map(ckAk)), nl = ckAligns(B2, them).filter(a=> a[0]!=='x' && !was.has(ckAk(a)) && B2[a[2]].color===v && B2[a[3]].color===v);      // new pins and skewers
    const disc = [];                                                                   // lines the move opened: [the piece that now looks, what it looks at]
    for(let s = 0; s < 64; s++){
      const p = B2[s];
      if(!p || p.color!==them || !'brq'.includes(p.type) || s===t.to || !B[s]) continue;          // (!B[s]: the rook of a castling move, which only landed there)
      const a = new Set(bfAtts(B, s));
      for(const y of bfAtts(B2, s)) if(!a.has(y) && B2[y] && B2[y].color===v && B2[y].type!=='p') disc.push([s, y]);
    }
    const pinned = (b, y)=> ckAligns(b, them).find(a=> (a[0]==='pin' || a[0]==='rpin') && a[2]===y);
    const bare = (c)=> !B.some(p=> p && p.color===c && lpBig(p));                         // only pawns and the king
    const far = (s)=> lpRank(s, v) >= 4 || (bare(v) && bare(them));                      // a passed pawn that matters: on its 5th rank or further, or any in a pawn ending
    // ---- C + M: the king is mated by force. The line ends in mate (from a check; from a quiet move, five half-moves at most), or the engine sees
    // the mate and every move of the line so far is a check
    if(net ? chk || (!t.promotion && M.length <= 5) : pm && chks.every((c, i)=> c || i % 2)) out.CM = chk && !pzAllLegalMoves(Q2).length ? 'checkmate, the king on '+idxToAlg(k)+' has no square left' : chk ? 'a check that leads to mate' : 'no check, but mate follows';
    // ---- C + L: a check that wins a piece: it takes it itself, or only checks come before the move that does
    // (one that steps in the way of the check first is named where it stands now, on the board the words are read on)
    if(w && chk && run(w.i)) out.CL = !w.i ? 'takes the '+LP_PN[w.p]+' on '+idxToAlg(w.at)+' with check' : w.o===w.at || !B2[w.o] || B2[w.o].type!==w.p ? 'check, then takes the '+LP_PN[w.p]+' on '+idxToAlg(w.at) : 'check, and the '+lpNm(B2, w.o)+' falls';
    // ---- C + A: a check and a line: the line to the king opens; the check opens a line to a piece that then falls; it goes through the king to a
    // piece that falls; or what could take the checking piece is pinned
    if(chk && (w || net || pm)){
      const dk = disc.find(x=> x[1]===k), fast = G.filter(x=> run(x.i)), da = disc.find(x=> fast.some(g=> g.o===x[1] && M[g.i].from===x[0]));
      const thr = sl && nl.find(a=> a[1]===t.to && a[2]===k && fast.some(g=> g.o===a[3]));
      const gd = attackersOf(B2, t.to, v).filter(d=> B2[d].type!=='k'), pin = gd.length && gd.every(d=>{ const q = ckPin(B2, v, d); return q && !ckOnLine(q, t.to); }) && !pzAllLegalMoves(Q2).some(m=> m.to===t.to);
      if(dk) out.CA = 'a discovered check from the '+lpNm(B2, dk[0]);
      else if(da) out.CA = 'check, and a line opens to the '+lpNm(B2, da[1]);
      else if(thr) out.CA = 'a check through the king to the '+lpNm(B2, thr[3]);
      else if(pin) out.CA = 'check, and what could take on '+idxToAlg(t.to)+' is pinned';
    }
    // ---- C + P: a check with a passed pawn, or a check that wins one or gets one home
    const pr = M.findIndex((m, i)=> i % 2===0 && m.promotion);
    if(chk && !net){
      const cp = M.findIndex((m, i)=> i % 2===0 && i <= 2 && S[i].board[m.to] && S[i].board[m.to].type==='p' && ckPassed(S[i].board, m.to) && far(m.to) && bfSeeMove(S[i], m) >= 1);
      if(t.promotion) out.CP = 'promotes with check';
      else if(pr > 0 && pr <= 6 && run(pr)) out.CP = 'check, then promotes on '+idxToAlg(M[pr].to);
      else if(cp >= 0 && run(cp) && !w) out.CP = cp ? 'check, then takes the passed pawn on '+idxToAlg(M[cp].to) : 'takes the passed pawn on '+idxToAlg(M[cp].to)+' with check';
    }
    // ---- L + A: a fork, a pin, a skewer, an opened line, or a guard that is taken, drawn away or pinned, and that very piece falls
    if(!t.promotion) for(const g of G){
      if(out.LA) break;
      const a = seAlign(Q, v, line[0], false) && nl.find(x=> x[2]===g.o || x[3]===g.o), op = disc.find(x=> x[1]===g.o && M[g.i].from===x[0]);
      const g0 = B[g.o] && B[g.o].color===v ? ckRealDef(B, g.o) : [], gone = g.i===2 && g0.length && g.o!==t.to && attackersOf(B, g.o, them).length;
      if(safe && hits.length >= 2 && hits.includes(g.o) && M[g.i].from===t.to) out.LA = 'a fork, and the '+lpNm(B2, g.o)+' falls';
      else if(a) out.LA = (a[0]==='skewer' ? 'a skewer' : 'a pin')+', and the '+lpNm(B2, g.o)+' falls';
      else if(op) out.LA = 'opens a line to the '+lpNm(B2, g.o)+', which falls';
      else if(gone && cap && g0.includes(t.to)) out.LA = 'takes the guard of the '+lpNm(B2, g.o)+', which falls';
      else if(gone && M[1].to===t.to && g0.includes(M[1].from)) out.LA = 'draws away the guard of the '+lpNm(B2, g.o)+', which falls';
      else if(pinned(B2, g.o) && bfAtts(B2, t.to).includes(g.o)) out.LA = pinned(B2, g.o)[1]===t.to ? 'a pin, and the '+lpNm(B2, g.o)+' falls' : 'hits the pinned '+lpNm(B2, g.o)+(attackersOf(B, g.o, them).length ? ' again' : '')+', and it falls';
    }
    if(!out.LA && w && w.i===0){
      const gd = attackersOf(B, t.to, v);
      if(gd.length && !ckRealDef(B, t.to).length && gd.some(d=>{ const q = ckPin(B, v, d); return q && !ckOnLine(q, t.to); })) out.LA = 'takes the '+lpNm(B, t.to)+', whose guard is pinned';
    }
    // ---- L + M: a piece that is attacked, has no safe move and falls (no check: a check would hold everything else still too): the first piece to
    // fall, or a later one when it is this move that shuts it in
    const stuck = (y)=> lpBig(B2[y]) && B2[y].color===v && ckLoose(B2, y) && lpFree(Q2, y, v)===0, made = (g)=> g===w || !(ckLoose(B, g.o) && lpFree(Q, g.o, v)===0);
    const shut = chk ? null : G.find(g=> stuck(g.o) && made(g));
    if(shut) out.LM = 'the '+lpNm(B2, shut.o)+' has no safe move';
    if(wait && w && w.i===0 && ckLoose(B, t.to) && lpFree(Q, t.to, v)===0) out.LM = 'the '+lpNm(B, t.to)+' has no safe move';
    // ---- L + P: a passed pawn with no real guard is taken
    if(!w && !net){
      const i = cap && cap.type==='p' ? 0 : 2, m = M[i], c = m && (S[i].board[m.to] || null), o = i ? W.from[2] : m && m.to, loose = (b, y)=> !!b[y] && b[y].type==='p' && b[y].color===v && ckPassed(b, y) && far(y) && !ckRealDef(b, y).length;
      // (one that falls next: free to take after their answer, and already so where it stands on the board after this move, the one the words are read on)
      if(c && !(i && chk) && loose(S[i].board, m.to) && (!i || loose(B2, o)) && bfSeeMove(S[i], m) >= 1)
        out.LP = i ? 'the passed pawn on '+idxToAlg(o)+' falls next, with no real guard' : 'takes the passed pawn on '+idxToAlg(o)+', which has no real guard';
    }
    // ---- A + M: as L + M, and that piece is pinned
    const held = chk ? null : G.find(g=> pinned(B2, g.o) && stuck(g.o) && made(g));
    if(held) out.AM = 'the pinned '+lpNm(B2, held.o)+' has no safe move';
    if(wait && w && w.i===0 && pinned(B, t.to) && ckLoose(B, t.to) && lpFree(Q, t.to, v)===0) out.AM = 'the pinned '+lpNm(B, t.to)+' has no safe move';
    // ---- A + P: a rook, bishop or queen clears the way of its own passed pawn, or takes the piece that held it, and the pawn promotes; or, with no
    // capture, it gets on a line to their passed pawn on its 6th or 7th rank (the pawn or its road), and that pawn falls or stands still
    if(!net && 'brq'.includes(B[t.from].type)){
      const up = (s, c)=>{ const L = [], d = c==='w' ? 8 : -8; for(let x = s + d; x >= 0 && x < 64; x += d) L.push(x); return L; };        // the squares in front of a pawn of c
      if(pr > 0 && pr <= 6){
        let f = M[pr].from;
        for(let i = pr - 2; i > 0; i -= 2) if(M[i].to===f) f = M[i].from;
        const way = up(f, them);
        if(way.includes(t.from)) out.AP = 'clears the way, then promotes on '+idxToAlg(M[pr].to);
        else if(lpBig(cap) && [f, ...way].some(x=> attackersOf(B, x, v).includes(t.to))) out.AP = 'takes the '+LP_PN[cap.type]+' that held the pawn, then promotes on '+idxToAlg(M[pr].to);
      }
      if(!out.AP && !cap) for(let s = 0; s < 64; s++){
        const p = B[s];
        if(!p || p.color!==v || p.type!=='p' || !ckPassed(B, s) || lpRank(s, v) < 5) continue;
        const on = [s, ...up(s, v)], a0 = bfAtts(B, t.from), a2 = bfAtts(B2, t.to);
        if(!on.some(x=> a2.includes(x)) || on.some(x=> a0.includes(x))) continue;
        const falls = M.findIndex((m, i)=> i % 2===0 && i && m.to===s && S[i].board[s] && S[i].board[s].type==='p' && S[i].board[s].color===v), e = Z.board[s], still = e && e.type==='p' && e.color===v;
        if(falls > 0 || (still && M.length > 1)) out.AP = (a2.includes(s) ? 'gets on a line to' : 'covers the road of')+' the passed pawn on '+idxToAlg(s)+(falls > 0 ? ', which falls' : ' and holds it');
      }
    }
    // ---- M + P: a piece steps right in front of a passed pawn and stays there
    if(!net && !cap && B2[t.to].type!=='p'){
      const s = t.to + (v==='w' ? -8 : 8), p = B2[s];
      if(p && p.color===v && p.type==='p' && ckPassed(B2, s) && lpRank(s, v) >= 4 && !(M[2] && M[2].from===t.to)) out.MP = 'stands in front of the passed pawn on '+idxToAlg(s);
    }
    return out;
  }
  // ---- a puzzle, read ---- the position with the side that hits to move, the side that is hit, its line, whether the engine calls it a mate. See it
  // coming: after your ??, their reply. Defensive Intelligence: as if you passed, their threat (in check none is kept: no pair). Others: null
  function lpFrame(it){
    if(!it || typeof it.fen!=='string') return null;
    const see = it.kind==='see', st = see || it.kind==='def' ? diSt(it.fen) : null;
    if(!st) return null;
    const v = see ? opp(st.turn) : st.turn, line = see ? it.line : it.th, cp = diCp(diDec(see ? it.sc && it.sc[2] : it.ts), v);
    const Q = see ? st : diSt(diPassFen(it.fen));
    return Q && cp!=null && Array.isArray(line) && line.length ? { Q, v, line, pm:cp <= -DI_LIM.mate, wait:!see } : null;
  }
  function lpOf(it){ try{ const F = lpFrame(it); return F ? lpPairs(F.Q, F.v, F.line, F.pm, F.wait) : {}; }catch(e){ return {}; } }        // (a bad line: no pair, never an error)
  // its pairs, in CLAMP's order ('CL LA', '' none), and how one of them shows ('' when it doesn't)
  function lpRead(it){ const P = lpOf(it); return LP_KS.filter(k=> P[k]).join(' '); }
  function lpWhy(it, k){ return lpOf(it)[k] || ''; }
  // what the reading rests on: the same position, line and score keep their answer
  function lpKey(it){ return gnFnv([it.kind, it.fen, (it.kind==='see' ? it.line : it.th) || '', it.kind==='see' ? it.sc && it.sc[2] : it.ts].join('|')); }
