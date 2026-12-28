  /* ---- Defensive Intelligence (2026-12-01; the user's design, ~/defense-work/DESIGN.md version 2, its five decisions taken as
     recommended): a kind of Puzzles from your games of its own, 'def'. A defense puzzle is your turn in one of your games where
     they had a real threat (had you passed, they mate, or win 2+ pawns along their line and you drop 2.00+ pawns and 10+ points;
     being in check counts), the best move keeps you at -1.50 or better, and only 1 or 2 moves are within 15 points of winning
     chances of it (the 3 best searched: the third within 15 rules it out): the best defense. Left out: a take-back or a free
     capture among the moves that hold, and a check with only 3 legal moves. Every one of your turns is looked at (one search: no first pass that finds only some kinds,
     so every share counts whole games), by Stockfish 16 on this device, in a share of the search of its own (1 part to the
     older kinds' 3, as Find the king move and Punish it), each game after the older kinds' look. In the same store under 'd:'
     (items 'd:' + fen4, game records 'd:' + id, attempts under the item's key), so a build without this lists, changes and
     deletes none of them. A position another kind lists stays with that kind and keeps its history; Defensive Intelligence
     lists that same item (one record). The letter (C L A P; M counted under L for now: its rule was right 1 time in 4 by
     hand), hidden or visible and Countering are read from what the item keeps (their threat line, the 3 best moves), so a
     better rule later labels every puzzle again with no new search. The rules are the design's measured ones (its v5:
     data/scripts/defense.py categorize4 and s10_revise.py), on the CLAMP card's board facts and Blunder Forensics' exchange
     count, unchanged. The review (2026-12-01): the 3 best at 240,000 nodes in place of the 5 best at 400,000 (the same depth for
     each line, the same answers: line 3 alone decides 1 or 2, and lines 4 and 5 are behind it), a deeper look (1,200,000 nodes)
     at the best move and at yours before a puzzle you missed is kept, and its own order, newest first ---- */
  var DI = { G:new Map(), P:new Map(), run:new Map(), cur:null, cr:0, n:[0, 0], lc:new Map() }, DI_FAIL = new Set();
  var DI_V = 1, DI_RV = 1;                                            // the search's rules' version (a new one looks again), the letters' (read again)
  var DI_NODES = { scan:25000, pscr:12000, pass:150000, multi:240000, one:150000, deep:1200000 };     // pscr: the pass screen (build step 0, below); deep: a missed puzzle's deeper look
  var DI_LIM = { from:8, hold:15, deep:20, drop:200, dropW:10, gain:2, save:-150, scr:150, scrW:8, scrSave:-200, cnt:10, conv:150, lose:-150, quiet:4, line:8, gr:3, mate:100000 };
  var DI_SHARE = 3, DI_CREDIT = 3000000;                              // 1 part of the nodes to the older kinds' 3, saved up to a few games' worth
  var DI_GAP = { n:10, nf:3, pct:30 };                                // the sharpest gap: 10+ puzzles, 3+ not found; a share only from 30
  var DI_L = { C:{ aim:'King safety' }, L:{ aim:'Piece security' }, A:{ aim:'Geometric danger' }, M:{ aim:'Freedom and restriction' }, P:{ aim:'Promotion prevention' } };
  var DI_LS = ['C', 'L', 'A', 'P', 'K'];                              // the tiles you can press besides All (M is counted under L)
  var DI_GAPW = { chk:'in check, your reply cost 15+ points', C:'against checks and mating threats, your move cost 15+ points',
    L:'when they threatened a loose piece of yours, your move cost 15+ points', A:'against pins, skewers and discovered attacks, your move cost 15+ points',
    P:'against a passed pawn, your move cost 15+ points', K:'where a check, capture or attack was the best defense, your move cost 15+ points',
    hid:'against hidden threats, your move cost 15+ points' };
  // (2026-12-01, the review: "a bigger threat of your own" was wrong where the best defense also covers their threat, as 15...Nf6
  // covering h7 while it hits the queen: the words now say only what the move does)
  var DI_KHOW = { check:'Countering: the best defense gives check.', attack:'Countering: the best defense attacks a piece of theirs.', tempo:'Countering: the piece under attack moves away with a threat.', first:'Countering: you take something first.' };
  var DI_SHIELD = '<svg class="di-shield" viewBox="-16 -19 32 37" aria-hidden="true" focusable="false"><path d="M 0 -17 L 13 -12 V -2 C 12 6 6 12 0 16 C -6 12 -12 6 -13 -2 V -12 Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>';
  var DI_KGLYPH = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h13l-4-4M20 15H7l4 4"/></svg>';
  GZ_KW.def = 'Defensive Intelligence';
  CLAMP_K.forEach(K=>{ if(DI_L[K.ch]){ DI_L[K.ch].name = K.short; DI_L[K.ch].color = K.color; } });
  DI_L.K = { name:'Countering', aim:'Check, capture or attack first', color:'' };
  // the pressed tile (the Game History filters key, beside the Show chip; the link's dil): All, a letter, or Countering
  function diValidL(v){ return v==='C' || v==='L' || v==='A' || v==='P' || v==='K' ? v : 'all'; }
  GH_UI.dil = diValidL(GH_UI.dil);
  // ---- the scale: a score (White's side, as hve.multi gives it) from your side in centipawns, a mate +-100000, none null;
  // held to +-10.00 and read on Lichess's winning chances (the tab's own curve) ----
  function diCp(s, me){
    if(!s || typeof s.value!=='number' || !isFinite(s.value)) return null;
    const v = me==='w' ? s.value : -s.value;
    if(s.type==='mate') return s.value ? (v > 0 ? DI_LIM.mate : -DI_LIM.mate) : null;
    return v;
  }
  function diHeld(cp){ return Math.max(-1000, Math.min(1000, cp)); }
  function diW(cp){ return gzW(diHeld(cp)); }
  function diDec(t){ return t ? hrDecScore(String(t)) : null; }
  // the pass: the same position with the other side to move and no en passant (Blunder Forensics' and How you got ahead's)
  function diPassFen(fen){ const f = String(fen).split(' '); f[1] = f[1]==='w' ? 'b' : 'w'; f[3] = '-'; return f.join(' '); }
  function diSt(fen){ try{ return hvStateFromFen(fen); }catch(e){ return null; } }
  function diMv(st, u){ return st && typeof u==='string' && u ? pzAllLegalMoves(st).find(m=> gzUci(m)===u) || null : null; }
  function diCaps(st, m){ return !!st.board[m.to] || !!m.isEP; }
  // ---- board facts along a line (Q: the position the line starts from) ----
  // the square (where it stood at the start) of the first piece of yours the line takes within n plies, not a pawn or the king;
  // a piece that moved on one of your plies of the line is followed back (defense.py line_target / line_target8)
  function diTarget(Q, me, line, n){
    let st = Q;
    const origin = new Map();
    for(const u of line.slice(0, n)){
      const m = diMv(st, u);
      if(!m) break;
      const pc = st.board[m.to];
      if(st.turn!==me && pc && pc.color===me && pc.type!=='p' && pc.type!=='k') return origin.has(m.to) ? origin.get(m.to) : m.to;
      if(st.turn===me){ const o = origin.has(m.from) ? origin.get(m.from) : m.from; origin.delete(m.from); origin.set(m.to, o); }
      st = pzApplyMoveRaw(st, m);
    }
    return null;
  }
  // the piece of yours their threat move itself takes (not a pawn): its square, or null (defense.py first_target, its first ply)
  function diFirstTarget(Q, me, line){
    let st = Q;
    for(let i = 0; i < Math.min(4, line.length); i++){
      const m = diMv(st, line[i]);
      if(!m) break;
      const pc = st.board[m.to];
      if(st.turn!==me && pc && pc.color===me && pc.type!=='p') return i===0 ? m.to : null;
      st = pzApplyMoveRaw(st, m);
    }
    return null;
  }
  // the squares next to c's king it could step to (not its own piece's, not attacked)
  function diFlights(B, c){
    const k = findKing(B, c);
    if(k < 0) return 0;
    let n = 0;
    for(let t = 0; t < 64; t++){
      if(t===k || Math.max(Math.abs((t >> 3) - (k >> 3)), Math.abs((t & 7) - (k & 7)))!==1) continue;
      const q = B[t];
      if(q && q.color===c) continue;
      if(!attackersOf(B, t, opp(c)).length) n++;
    }
    return n;
  }
  // what they net in material along the pass line (1-3-3-5-9): your balance at the start minus the better for you of the line's
  // last two positions (a capture on its last ply that would be taken back isn't counted)
  function diGain(P, Q, me, line){
    const bal = (st)=> ckMat(st.board, me) - ckMat(st.board, opp(me)), b = [bal(P)];
    let st = Q;
    for(const u of line){ const m = diMv(st, u); if(!m) break; st = pzApplyMoveRaw(st, m); b.push(bal(st)); }
    return b.length < 2 ? 0 : b[0] - Math.max(b[b.length - 1], b[b.length - 2]);
  }
  // rule 4: a take-back (it takes, on its square, a piece that got there by a capture on their last move or the one before it,
  // or the piece that just moved) and a free capture (it takes the piece that makes the threat and nets 2+ by exchange count)
  function diTakeBack(A, q, u){
    const st = diSt(A.P[q].fen), m = diMv(st, u);
    if(!m || !diCaps(st, m)) return false;
    for(const k of [q - 1, q - 3]){
      if(k < 0) continue;
      const sk = diSt(A.P[k].fen), mk = diMv(sk, A.ucis[k]);
      if(!mk || mk.to!==m.to) continue;
      if((diCaps(sk, mk) || k===q - 1) && st.board[m.to] && st.board[m.to].color!==st.turn) return true;
    }
    return false;
  }
  function diFree(st, u, t){
    const m = diMv(st, u);
    return !!m && typeof t==='string' && t.length >= 4 && m.to===pzAlgToIdx(t.slice(0, 2)) && !!st.board[m.to] && bfSeeMove(st, m) >= 2;
  }
  // ---- the letter of their threat, read from the board along their line (defense.py categorize4; M counted under L) ----
  // fen: your position; line: their threat line from the pass (none in check); pm: passing lets them mate; chk: you're in check.
  // { L: 'C' | 'L' | 'A' | 'P' | '' (none fits), mech: the CLAMP card's mechanism (or 'escape': in check) }
  // Q0 (See it coming, 2026-12-25): the position their line starts from, ready-made, in place of passing again; with it, m says what M read
  function diCat(fen, me, line, pm, chk, Q0){
    const P = diSt(fen), them = opp(me), letters = [], facts = [], mech = {};
    if(!P) return { L:'', mech:'' };
    const has = (L)=> letters.indexOf(L) >= 0, add = (L, f)=>{ if(!has(L)) letters.push(L); facts.push(f); };
    if(chk) add('C', 'check');
    if(pm) add('C', 'mate');
    const Q = chk ? P : Q0 || diSt(diPassFen(fen)), t = Q && line.length ? diMv(Q, line[0]) : null;
    let Q2 = null;
    if(t){
      const B = Q.board, mv = B[t.from], cap = B[t.to], before = new Set(ckAligns(B, them).map(ckAk)), gives = ckGives(Q, t);
      const seeT = cap || t.isEP ? bfSeeMove(Q, t) : 0, looseT = !!cap && cap.color===me && ckLoose(B, t.to), guarded = [];
      if(cap && cap.color===me) for(let s = 0; s < 64; s++){ const p = B[s]; if(p && p.color===me && s!==t.to && p.type!=='p' && ckRealDef(B, s).indexOf(t.to) >= 0 && attackersOf(B, s, them).length) guarded.push(s); }
      const push = mv.type==='p' && ckPassed(B, t.from);
      Q2 = pzApplyMoveRaw(Q, t);
      const B2 = Q2.board;
      let promo = false, st = Q;
      for(const u of line.slice(0, 6)){ const m = diMv(st, u); if(!m) break; if(m.promotion && st.turn===them) promo = true; st = pzApplyMoveRaw(st, m); }
      if(gives) add('C', 'gives');
      if(promo || push) add('P', promo ? 'promo' : 'push');
      const newAl = ckAligns(B2, them).filter(a=> !before.has(ckAk(a)) && (a[0]==='pin' || a[0]==='rpin' || a[0]==='skewer') && B2[a[2]] && B2[a[2]].color===me);
      let disc = false;
      for(let s = 0; s < 64 && !disc; s++){
        const p = B2[s];
        if(!p || p.color!==them || 'brq'.indexOf(p.type) < 0 || s===t.to) continue;
        const was = new Set(bfAtts(B, s));
        disc = bfAtts(B2, s).some(x=> !was.has(x) && !!B2[x] && B2[x].color===me && (B2[x].type==='k' || CK_V[B2[x].type] >= 3));
      }
      if(newAl.length || disc) add('A', newAl.length ? 'new '+newAl[0][0] : 'disc');
      const fork = !!B2[t.to] && bfHitVal(B2, t.to, me).length >= 2 && bfSeeSq(Q2, t.to) < CK_V[B2[t.to].type];
      const removal = cap ? guarded.filter(s=> ckLoose(B2, s)) : [];
      if((looseT && seeT >= 1) || fork || removal.length) add('L', looseT ? 'loose' : fork ? 'fork' : 'removal');
      let trap = false;
      for(let s = 0; s < 64 && !trap; s++){ const p = B2[s]; if(p && p.color===me && ckTrapped(B2, s)) trap = true; }
      if(trap) add('M', 'trapped');
      else if(diFlights(B2, me)===0 && !gives && pm) add('M', 'net');
    }
    // M: the piece their threat takes first had at most one safe square, and was loose
    const tg = Q && line.length ? diFirstTarget(Q, me, line) : null;
    if(tg!=null && P.board[tg] && P.board[tg].type!=='p' && P.board[tg].type!=='k' && ckLoose(P.board, tg)){
      const n = ckSafe(P.board, tg);
      if(n <= 1){ add('M', 'short'); mech.M = n===1 ? 'short' : 'trapped'; }
    }
    if(has('C')) mech.C = pm ? 'mate' : chk ? 'escape' : 'wins';
    if(has('P')) mech.P = facts.indexOf('promo') >= 0 ? 'promo' : 'run';
    if(has('L')) mech.L = facts.indexOf('fork') >= 0 ? 'double' : facts.indexOf('removal') >= 0 ? 'removal' : 'hanging';
    if(has('A')){ const f = facts.find(x=> /^new |^disc$/.test(x)) || ''; mech.A = f==='disc' ? 'disc' : /skewer/.test(f) ? 'skewer' : 'pin'; }
    if(has('M') && !mech.M) mech.M = facts.indexOf('net') >= 0 ? 'king' : 'trapped';
    let prim = 'CPMLA'.split('').find(has) || '-', pmech = mech[prim] || '';
    const fin = ()=>{ const r = { L:prim==='M' ? 'L' : prim==='-' ? '' : prim, mech:prim==='M' ? (pmech==='later' ? 'later' : 'hanging') : pmech }; if(Q0 && prim==='M') r.m = pmech; return r; };
    if(facts.indexOf('promo') >= 0 && !chk){ prim = 'P'; pmech = 'promo'; return fin(); }
    // L: a quiet threat move that leaves a piece of yours loose, won a move later
    if(!has('L') && t){
      const tgt = diTarget(Q, me, line, 6);
      if(tgt!=null && tgt!==t.to && Q2.board[tgt] && ckLoose(Q2.board, tgt)){ add('L', 'later'); if(prim==='-' || prim==='A'){ prim = 'L'; pmech = 'later'; } }
    }
    // L: their capture nets 2+ by exchange count although the piece has a guard (outnumbered)
    if(t && !has('L')){
      const cap = Q.board[t.to];
      if(cap && cap.color===me && cap.type!=='p' && bfSeeMove(Q, t) >= 2){ add('L', 'outnumbered'); if(prim==='-' || prim==='A'){ prim = 'L'; pmech = 'hanging'; } }
    }
    // none yet: a piece of yours the line wins later (8 plies), short of squares once their move is on (M, under L) or not
    if(prim==='-' && t){
      const tgt = diTarget(Q, me, line, 8);
      if(tgt!=null && Q2.board[tgt]){ if(ckSafe(Q2.board, tgt) <= 1){ prim = 'M'; pmech = 'later'; } else { prim = 'L'; pmech = 'later'; } }
    }
    return fin();
  }
  function diMechName(L, m){ return m==='escape' ? 'In check' : L ? ckMechName(L, m) : ''; }
  // ---- Countering, read from the 3 best moves: you aren't in check; the best defense checks, captures or makes a new attack on
  // a piece worth more than the attacker or with no guard; every quiet move among the 3 is 10+ points worse (a 4th or 5th is 15+
  // behind: the third is, or 3 moves hold and it is no puzzle). Its kind: the piece under attack moves away with a threat (tempo),
  // you take something first (first), or another piece gives check or attacks (counter: its words say which, diForceOf) ----
  function diForce(st, me, m){
    if(ckGives(st, m)) return 'check';
    if(diCaps(st, m) && bfSeeMove(st, m) >= 1) return 'capture';
    const before = new Set(bfHitVal(st.board, m.from, opp(me)));
    return bfHitVal(pzApplyMoveRaw(st, m).board, m.to, opp(me)).some(x=> !before.has(x)) ? 'attack' : '';
  }
  function diCounter(it){
    if(it.chk) return '';
    const st = diSt(it.fen);
    if(!st) return '';
    const me = st.turn, L = (Array.isArray(it.ls) ? it.ls : []).map(x=> [String(x[0]), diCp(diDec(x[1]), me)]).filter(x=> x[1]!=null);
    if(!L.length) return '';
    const kind = (u)=>{ const m = diMv(st, u); return !m ? '' : diCaps(st, m) ? 'capture' : diForce(st, me, m); };
    const ks = L.map(x=> [kind(x[0]), x[1]]);
    if(!ks[0][0]) return '';
    const quiet = ks.filter(x=> !x[0]).map(x=> x[1]);
    if(quiet.length && diW(L[0][1]) - diW(Math.max(...quiet)) < DI_LIM.cnt) return '';
    const m = diMv(st, L[0][0]), t = it.th && it.th[0] ? String(it.th[0]) : '';
    return t && m.from===pzAlgToIdx(t.slice(2, 4)) ? 'tempo' : diCaps(st, m) ? 'first' : 'counter';
  }
  // an item's read-time facts: the letter and its mechanism, Countering's kind (kept with the item under DI_RV, read again when
  // the letters' rules change); and the game's: found in the game, left at -1.50 or worse
  function diFacts(it){
    let c = DI.lc.get(it.f);
    if(c && c.it===it) return c;
    let x = Array.isArray(it.lx) && it.lx[0]===DI_RV ? it.lx : null;
    if(!x){
      const me = String(it.fen).split(' ')[1]==='b' ? 'b' : 'w', pm = diCp(diDec(it.ts), me);
      const k = diCat(it.fen, me, Array.isArray(it.th) ? it.th.map(String) : [], pm!=null && pm <= -DI_LIM.mate, !!it.chk);
      x = [DI_RV, k.L, k.mech, diCounter(it)];
    }
    c = { it, L:x[1], mech:x[2], K:x[3] };
    if(DI.lc.size > 2000) DI.lc.clear();
    DI.lc.set(it.f, c);
    return c;
  }
  function diInfo(e){
    const it = e.di, G = e.dG || e.G, me = G.me==='b' ? 'b' : 'w', F = diFacts(it), gs = diCp(diDec(G.gs), me);
    return { L:F.L, mech:F.mech, K:F.K, chk:!!it.chk, vis:it.vis, gh:!!G.gh, lose:!G.gh && gs!=null && gs <= DI_LIM.lose };
  }
  // ---- the search, as a generator of engine requests (gzGame's interface): yields { fen, k, nodes, why }, takes hve.multi's
  // answer { lines:[{ score (White's side), ucis, depth }], nodes, ms }. o: { me, pos (gzPositions, done), S (the game's series, or null) } ----
  function* diGame(g, o){
    const A = o.pos, P = A.P, me = o.me, N = A.n, enc = (s)=> s ? hrEncScore(s) : '';
    const out = { id:String(g.id), me, n:N, ucis:A.ucis, c:0, s:0, checks:0, items:[], why:[], res:ghGameResult(g, ghMe()) };
    const no = (q, t)=>{ out.why.push('q'+q+': '+t); };
    const lines = (a, k)=> (a && Array.isArray(a.lines) ? a.lines : []).slice(0, k).filter(l=> l && l.ucis && l.ucis[0] && diCp(l.score, me)!=null).map(l=> ({ u:l.ucis[0], cp:diCp(l.score, me), s:l.score, pv:l.ucis, d:l.depth || 0 }));
    for(let q = DI_LIM.from; q < N; q++){
      const x = P[q];
      if(x.turn!==me || x.term || x.legal < 2) continue;
      out.c++;
      const st = diSt(x.fen), chk = !!st && pzIsInCheck(st, me);
      if(!st || x.legal < (chk ? 4 : 3)) continue;            // rule 5 (and 3+ legal moves): no search needed
      // the screen: on when passing costs 1.50+ pawns and 8+ points (or mates) and you stand at -2.00 or better. Build step 0
      // (2026-12-01): the design's own fallback, taken: the position's score from the game's series when the older kinds kept
      // one from a review, Lichess's analysis or their own scan (else 25,000 nodes), the pass at 12,000 nodes (Blunder
      // Forensics' count); measured on the design's 120 (Stockfish 18 at these counts): all 120 still pass, 277 turns of 615
      // screened against 279. The real Stockfish 16 WASM in Chrome does about 80,000 nodes a second on this Mac whatever its load
      // (the review measured the same 100 s a game at load 8 as at 150): the speed of the build, not of a busy Mac
      const s0 = o.S && o.S[q] ? diCp(o.S[q], me) : null;
      const b1 = s0!=null ? s0 : diCp(gzFirst(yield { fen:x.fen, k:1, nodes:DI_NODES.scan, why:'screen' }), me);
      if(b1==null || diHeld(b1) < DI_LIM.scrSave) continue;
      const pf = diPassFen(x.fen);
      if(!chk){
        const p1 = diCp(gzFirst(yield { fen:pf, k:1, nodes:DI_NODES.pscr, why:'pass screen' }), me);
        if(p1==null || !(p1 <= -DI_LIM.mate || (diHeld(b1) - diHeld(p1) >= DI_LIM.scr && diW(b1) - diW(p1) >= DI_LIM.scrW))) continue;
      }
      out.s++;
      // their threat (the pass at 150,000 nodes) first: their line alone rules most out, before the 400,000-node search
      let pas = null, pm = false, th = [], ts = null;
      if(!chk){
        const r = yield { fen:pf, k:1, nodes:DI_NODES.pass, why:'their threat' }, l0 = r && r.lines && r.lines[0];
        ts = l0 ? l0.score : null; pas = diCp(ts, me);
        if(pas==null){ no(q, 'no line for their threat'); continue; }
        pm = pas <= -DI_LIM.mate;
        th = (l0.ucis || []).slice(0, DI_LIM.line);
        if(!pm && diGain(st, diSt(pf), me, th) < DI_LIM.gain){ no(q, 'their line wins under 2 pawns'); continue; }
      }
      out.checks++;
      const M5 = yield { fen:x.fen, k:Math.min(3, x.legal), nodes:DI_NODES.multi, why:'the 3 best' }, L = lines(M5, 3);
      if(!L.length){ no(q, 'no line'); continue; }
      const best = L[0].cp, wb = diW(best);
      if(diHeld(best) < DI_LIM.save){ no(q, 'nothing to save'); continue; }
      const hold = L.filter(l=> wb - diW(l.cp) < DI_LIM.hold);
      if(hold.length > 2){ no(q, hold.length+' moves hold'); continue; }
      if(!chk && !pm && !(diHeld(best) - diHeld(pas) >= DI_LIM.drop && wb - diW(pas) >= DI_LIM.dropW)){ no(q, 'passing costs too little'); continue; }
      if(hold.some(l=> diTakeBack(A, q, l.u) || diFree(st, l.u, th[0]))){ no(q, 'a take-back or a free capture holds'); continue; }
      // your game move: its score (among the 5, else its own search) and their best line after it (up to 3 plies)
      const gm = A.ucis[q], gl = L.find(l=> l.u===gm);
      let gsS = null, gr = [];
      if(gl){ gsS = gl.s; gr = gl.pv.slice(1, 1 + DI_LIM.gr); }
      else if(P[q + 1] && P[q + 1].term) gsS = gzOff(P[q + 1]);
      else {
        const r = yield { fen:P[q + 1].fen, k:1, nodes:DI_NODES.one, why:'your move' }, l = r && r.lines && r.lines[0];
        gsS = l ? l.score : null; gr = l && l.ucis ? l.ucis.slice(0, DI_LIM.gr) : [];
      }
      const gs = diCp(gsS, me);
      if(gs==null){ no(q, 'no score for your move'); continue; }
      // a move you missed (15+ points behind): a deeper look first (the review, 2026-12-01), at the best move and at yours, 1,200,000
      // nodes each. The deeper score of the best decides again each rule that uses it: it still keeps you at -1.50 or better,
      // passing still costs 2.00+ pawns and 10+ points against it, and yours is 20+ points behind it (a margin over the 15: the
      // deeper look is still far from the truth); the puzzle then shows these two deeper scores. (One game's best was +3.33 at
      // 240,000 nodes, +0.55 at 1,200,000 and 0.00 far deeper, yours -1.27 at 1,200,000 and -0.94 far deeper: 17 points apart at
      // 1,200,000, 9 in truth. A shallow search can see a defense that isn't there. Of the design's 28 missed, Stockfish 18 at
      // 3,000,000 nodes had 25 still 20+ behind, 2 at 19-20 and 1 within 15)
      let bsS = L[0].s, ysS = gsS;
      if(wb - diW(gs) >= DI_LIM.hold){
        const sb = gzPlay(gzStateAt(x.fen, q), L[0].u), sy = P[q + 1];
        bsS = !sb ? null : sb.term ? gzOff(sb) : gzFirst(yield { fen:sb.fen, k:1, nodes:DI_NODES.deep, why:'the best, deeper' });
        ysS = !sy ? null : sy.term ? gzOff(sy) : gzFirst(yield { fen:sy.fen, k:1, nodes:DI_NODES.deep, why:'your move, deeper' });
        const bd = diCp(bsS, me), yd = diCp(ysS, me);
        if(bd==null || yd==null){ no(q, 'no deeper score'); continue; }
        if(diHeld(bd) < DI_LIM.save){ no(q, 'deeper: nothing to save'); continue; }
        if(!chk && !pm && !(diHeld(bd) - diHeld(pas) >= DI_LIM.drop && diW(bd) - diW(pas) >= DI_LIM.dropW)){ no(q, 'deeper: passing costs too little'); continue; }
        if(diW(bd) - diW(yd) < DI_LIM.deep){ no(q, 'deeper: your move within 20 points'); continue; }
      }
      // a second move, rarely: after the best move and their reply only one move holds, it is quiet, and you have 4+ legal moves
      let line = [L[0].u];
      const rep = L[0].pv[1], s1 = rep ? gzPlay(gzStateAt(x.fen, q), L[0].u) : null, s2 = s1 && !s1.term ? gzPlay(s1, rep) : null;
      if(s2 && !s2.term && s2.legal >= DI_LIM.quiet){
        const F = lines(yield { fen:s2.fen, k:Math.min(3, s2.legal), nodes:DI_NODES.multi, why:'the follow-up' }, 3);
        const fh = F.length ? F.filter(l=> diW(F[0].cp) - diW(l.cp) < DI_LIM.hold) : [];
        const m2 = fh.length===1 ? diMv(s2.st, fh[0].u) : null;
        if(m2 && !diCaps(s2.st, m2)) line = [L[0].u, rep, fh[0].u];
      }
      // hidden or visible (a board fact): in check, or their threat a capture by the piece that just moved; else hidden
      const t0 = th[0] || '', last = q >= 1 ? String(A.ucis[q - 1] || '') : '';
      const vis = chk ? 'c' : t0 && last && t0.slice(0, 2)===last.slice(2, 4) && !!st.board[pzAlgToIdx(t0.slice(2, 4))] ? 'd' : 'h';
      out.items.push({ q, f:x.f, fen:x.fen, gm, line, ok:hold.filter(l=> l.u!==L[0].u).map(l=> [l.u, enc(l.s)]), ls:L.map(l=> [l.u, enc(l.s)]),
        sc:[enc(bsS), enc(L[1] ? L[1].s : null), enc(ysS), enc(bsS)], th, ts:enc(ts), gr, gs:enc(ysS), gh:wb - diW(gs) < DI_LIM.hold ? 1 : 0,
        vis, chk:chk ? 1 : 0, lg:x.legal, n:hold.length, d:[Number(M5 && M5.nodes) || 0, L[0].d] });
    }
    return out;
  }
  // ---- the search's turn (gzNext, gzTake, gzHasWork call these), in a share of its own ----
  // what a game needs here: '' (nothing, or the older kinds look first) or 'look'
  function diWorkOf(g, u){
    const id = String(g.id), r0 = GZ.G.get(id);
    if(!r0 || r0.r || r0.bad || r0.sv!==GZ_SV || DI_FAIL.has(id) || GZ_FAIL.has(id) || r0.h!==gzH(g, gzMeOf(g, u))) return '';
    const r = DI.G.get(id);
    return r && r.v===DI_V && r.h===r0.h ? '' : 'look';
  }
  function diLooked(g){ const r = DI.G.get(String(g.id)), r0 = GZ.G.get(String(g.id)); return !!r && r.v===DI_V && !!r0 && r.h===r0.h; }
  // this kind's order (2026-12-01, the review): the tab's scope newest first, then the rest of your games newest first, whatever
  // the result. The older kinds' blocks put the games you lost first: taken in their order, the first hours here were mostly
  // losses (missed 33% against 14% in wins in the design's data) and the counts read worse than you play. Each entry is the
  // older kinds' own (its place in their block for the status line)
  function diQueue(Q){
    const sc = new Set(gzScope(ghMe()).map(g=> String(g.id))), t = (x)=> Number(x.g.createdAt) || 0, inS = (x)=> sc.has(String(x.g.id)) ? 0 : 1;
    return Q.slice().sort((a, b)=> (inS(a) - inS(b)) || (t(b) - t(a)));
  }
  // a game the older kinds still have to look at: this kind waits for it instead of going on to an older game, so the games
  // looked at here always run unbroken from the newest
  function diWaits(g, u){ const id = String(g.id); return !DI_FAIL.has(id) && !GZ_FAIL.has(id) && gzWorkOf(g, u)==='look'; }
  function diPick(job){
    const k = gzQKey(), u = ghMe();
    if(!job.Q || job.qk!==k){ job.Q = gzQueue(); job.qk = k; job.qi = 0; }
    if(job.diQ0!==job.Q){ job.diQ = diQueue(job.Q); job.diQ0 = job.Q; }
    job.diWait = false;
    let x = null;
    for(const y of job.diQ){
      if(diWorkOf(y.g, u)){ x = y; break; }
      if(diWaits(y.g, u)){ job.diWait = true; return null; }
    }
    if(!x) return null;
    const me = gzMeOf(x.g, u), id = String(x.g.id), h = gzH(x.g, me), key = id+'|'+h;
    let R = DI.run.get(key);
    if(!R){
      R = { key, id, me, h, A:null, gen:null, res:null, fails:0, nulls:0 };
      DI.run.set(key, R);
      if(DI.run.size > 6) DI.run.delete(DI.run.keys().next().value);
    }
    R.g = x.g; R.at = x;
    return R;
  }
  // the next step ('cpu', a request, or null). alone: the older kinds have nothing left; else a game is begun only with credit
  function diNext(job, alone){
    try{ return diStep(job, alone); }
    catch(e){ if(!DI.cur) return null; diFail(DI.cur); return 'cpu'; }
  }
  function diStep(job, alone){
    const u = ghMe();
    let R = DI.cur;
    if(R && !diWorkOf(R.g, u)){ DI.run.delete(R.key); R = DI.cur = null; }
    if(!R){
      if(!alone && DI.cr <= 0) return null;
      R = DI.cur = diPick(job);
      if(!R){ if(!job.diWait) DI.cr = Math.min(DI.cr, DI_CREDIT / 3); return null; }      // (waiting for the older kinds: the credit is kept)
      R.alone = alone;
      if(alone || !job.at) job.at = R.at;
      gzStatus(); gzCountLine();
      return 'cpu';
    }
    if(!R.A || !R.A.done){ R.A = gzPositions(R.g, R.A, performance.now() + 8); return 'cpu'; }
    if(!R.gen){
      if(!R.A.ok){ diFail(R); return 'cpu'; }
      const r0 = GZ.G.get(R.id), S = r0 && /^[rls]$/.test(String(r0.src)) && typeof r0.s==='string' && r0.s ? gzDecS(r0.s) : null;      // the series the older kinds kept (never the quick scores)
      R.gen = diGame(R.g, { me:R.me, pos:R.A, S:S && S.length===R.A.n + 1 ? S : null });
      R.res = R.gen.next();
      return 'cpu';
    }
    if(R.res.done){ diFinish(job, R); return 'cpu'; }
    job.di = R;
    return R.res.value;
  }
  // the engine's answer to the request diNext gave (job.di): as gkTake
  function diTake(job, a){
    const R = job.di;
    job.di = null;
    if(!R || DI.cur!==R || !R.gen || !R.res || R.res.done) return;
    if(a && typeof a==='object' && Array.isArray(a.lines) && a.lines.length){
      R.fails = 0; R.nulls = 0;
      gzSpeed(a);
      if(!R.alone) DI.cr -= Number(a.nodes) || 0;
      DI.n[1] += Number(a.nodes) || 0;
      try{ R.res = R.gen.next(a); }catch(e){ diFail(R); return; }
      if(R.res.done) diFinish(job, R);
      return;
    }
    if(a==null && ++R.nulls < 6) return;
    R.nulls = 0;
    if(++R.fails >= 2) diFail(R);
  }
  // the older kinds' nodes: a third of them is credit here
  function diCredit(a){ const n = a && typeof a==='object' ? Number(a.nodes) || 0 : 0; DI.n[0] += n; DI.cr = Math.min(DI_CREDIT, DI.cr + n / DI_SHARE); }
  function diFail(R){ DI_FAIL.add(R.id); DI.run.delete(R.key); if(DI.cur===R) DI.cur = null; gzStatus(); }
  function diFinish(job, R){
    const out = R.res.value;
    DI.run.delete(R.key);
    if(DI.cur===R) DI.cur = null;
    try{ job.found += diStore(R.g, out, ghMe()); }catch(e){ diFail(R); return; }      // (else the same game was searched again and again)
    job.games++;
    gzStatus(); gzCountLine(); gzSoon();
  }
  // a looked-at game into the store: its record ('d:' + id) and its items ('d:' + fen4), one transaction; only this kind's own
  // records and items are ever written or deleted here (what this game gave before loses its entry first; attempts stay)
  function diStore(g, out, u){
    const id = out.id, old = DI.G.get(id), toks = gaToks(g), touched = new Set(), del = new Set();
    const rec = { id:'d:'+id, h:gzH(g, out.me), v:DI_V, src:'s', at:ghoBriefNow(), n:out.checks, c:out.c, k:[] };
    ((old && old.k) || []).forEach(f=>{
      const it = DI.P.get(f);
      if(!it || !Array.isArray(it.games)) return;
      const games = it.games.filter(G=> String(G.id)!==id);
      if(games.length===it.games.length) return;
      if(!games.length){ DI.P.delete(f); del.add(f); touched.delete(f); return; }
      DI.P.set(f, Object.assign({}, it, { games }));
      touched.add(f);
    });
    out.items.forEach(it=>{
      const G = Object.assign({ id, q:it.q, san:toks[it.q] || '', toks:toks.slice(0, it.q).join(' '), gm:it.gm || '', pm:out.ucis[it.q - 1] || '', src:'s', res:out.res, fl:'', len:toks.length,
        gh:it.gh, gs:it.gs, gr:it.gr }, gzCardFacts(g, out.me, it.q, u), { u:String(u || '').toLowerCase() });
      const p = { f:'d:'+it.f, fen:it.fen, v:DI_V, kind:'def', line:it.line, ok:it.ok, sc:it.sc, ls:it.ls, th:it.th, ts:it.ts, vis:it.vis, chk:it.chk, lg:it.lg, n:it.n, d:it.d, games:[G] };
      const F = diFacts(p);
      p.lx = [DI_RV, F.L, F.mech, F.K];
      gzMergeInto(DI.P, p);
      touched.add(p.f); del.delete(p.f);
      if(rec.k.indexOf(p.f) < 0) rec.k.push(p.f);
    });
    DI.G.set(id, rec);
    GZ_FV++;
    gzPut({ g:[rec], p:Array.from(touched).map(f=> DI.P.get(f)).filter(Boolean), del:Array.from(del) });
    return out.items.length;
  }
  // Settings: how far this kind has got and what it found, while it has games left (the search on) or once it has puzzles
  function diStatus(all){
    let n = 0, p = 0;
    all.forEach(g=>{ if(diLooked(g)) n++; });
    const lu = String(ghMe() || '').toLowerCase(), ids = new Set(all.map(g=> String(g.id)));
    DI.P.forEach(it=>{ if(Array.isArray(it.games) && it.games.some(G=> ids.has(String(G.id)) || (!!G.u && G.u===lu))) p++; });
    if(!p && !(GZ_ON && n < all.length)) return '';
    return ' Defensive Intelligence: '+n.toLocaleString('en-US')+' of '+all.length.toLocaleString('en-US')+' looked at \u00b7 '+ghoN(p, 'puzzle')+'.';
  }
  // ---- the list: its items with a game in scope, into the tab's model (gzModelOf calls it after the other kinds' items) ----
  // the key of another kind's item on the same position that the tab lists: that item is the one record (Decision 3)
  function diHeldKey(it){
    const f4 = String(it.f).slice(2), o = GZ.P.get(f4);
    if(o && GZ_KW[o.kind] && o.kind!=='def') return f4;
    const k = GZ.P.get('k:'+f4);
    return k && gkKind(k.kind) && !gkHid(k) ? 'k:'+f4 : '';
  }
  function diJoin(md, inW, other){
    md.n.def = 0;
    md.dil = diValidL(GH_UI.dil);
    md.di = { ent:[], looked:0 };
    md.W.forEach(g=>{ if(diLooked(g)) md.di.looked++; });
    if(!DI.P.size) return;
    const at = new Map(), rk = { loss:0, draw:1, win:2 };
    md.ent.forEach(e=> at.set(e.it.f, e));
    let loaded = null;
    DI.P.forEach(it=>{
      if(it.kind!=='def' || !Array.isArray(it.games) || typeof it.fen!=='string' || !Array.isArray(it.line) || !it.line.length) return;
      let G = null, g = null;
      for(const x of it.games){ const y = inW.get(String(x.id)); if(y){ G = x; g = y; break; } }
      if(!G && !other){
        if(!loaded){ loaded = new Set(GH_STATE.games.map(x=> String(x.id))); if(ghCcUp()) ccGames().forEach(x=> loaded.add(String(x.id))); }
        G = it.games.find(x=> !loaded.has(String(x.id)) && gzFactsOk(x, md.f, md.from, md.u)) || null;
      }
      if(!G) return;
      const hk = diHeldKey(it), he = hk ? at.get(hk) : null;
      if(he){ he.di = it; he.dG = G; md.di.ent.push(he); return; }       // one record: the other kind's card, counted here too
      const e = { it, G, g, fid:'gz|'+it.f, r:rk[G.res]!=null ? rk[G.res] : 1, at:Number(G.at) || (g ? Number(g.createdAt) || 0 : 0), q:Number(G.q) || 0, di:it, dG:G };
      md.ent.push(e); md.di.ent.push(e);
    });
    md.n.def = md.di.ent.length;
  }
  // its own view (the chip pressed): the tile's entries, not found in the game first, then found; newest first in each
  function diList(md){
    const L = md.dil;
    return md.di.ent.filter(e=>{ if(L==='all') return true; const I = diInfo(e); return L==='K' ? !!I.K : I.L===L; })
      .sort((a, b)=> ((a.dG.gh ? 1 : 0) - (b.dG.gh ? 1 : 0)) || (b.at - a.at) || (a.q - b.q));
  }
  // an entry a run can play: this kind's own, or the item of the kind that holds the position when gzRunItem runs it (Win it
  // again's isn't: it is played out on the review board). The review, 2026-12-01: so "Solve these N" runs exactly N
  function diRuns(e){ return !!e.it && (e.it.kind==='def' || !!gzRunItem(e.it.f, e)); }
  // its counts in the tab's scope: [n, not found, left at -1.50 or worse] for All, each letter, Countering, in check, hidden
  // (the tiles: every entry listed); the sharpest gap over the entries a run can play (S.run)
  function diStats(md){
    const S = {}, R = {};
    ['all', 'C', 'L', 'A', 'P', 'K', 'chk', 'hid'].forEach(k=>{ S[k] = [0, 0, 0]; R[k] = [0, 0, 0]; });
    md.di.ent.forEach(e=>{
      const I = diInfo(e), T = diRuns(e) ? [S, R] : [S], add = (k)=> T.forEach(Z=>{ const x = Z[k]; x[0]++; if(!I.gh){ x[1]++; if(I.lose) x[2]++; } });
      add('all');
      if(I.L && S[I.L]) add(I.L);
      if(I.K) add('K');
      if(I.chk) add('chk');
      if(I.vis==='h') add('hid');
    });
    // the sharpest gap: the group with the highest share not found (10+ puzzles, 3+ not found; a tie to the bigger group)
    let gap = null;
    ['chk', 'C', 'L', 'A', 'P', 'K', 'hid'].forEach(k=>{
      const x = R[k];
      if(x[0] < DI_GAP.n || x[1] < DI_GAP.nf) return;
      if(!gap || x[1] * gap.n > gap.nf * x[0] || (x[1] * gap.n===gap.nf * x[0] && x[0] > gap.n)) gap = { g:k, n:x[0], nf:x[1], lose:x[2] };
    });
    S.gap = gap;
    return S;
  }
  function diInGroup(e, k){ const I = diInfo(e); return k==='all' || (k==='chk' ? I.chk : k==='hid' ? I.vis==='h' : k==='K' ? !!I.K : I.L===k); }
  // ---- the card (gzDrawAll calls it last): full with its chip pressed, one line with any other ----
  // (2026-12-25: See it coming's row uses it too: act, its presses; qq, the app's ?? badge in the shield's place; x, its own last line, gray
  // with x0; no aim. tab: the row's one Tab stop is its first tile while the other row, or another chip, is the one pressed)
  function diTile(key, on, o){
    const act = o.act || 'dil', aim = o.aim ? ', '+o.aim : '', b = ghEl(o.off ? 'div' : 'button', 'di-t'+(o.qq ? ' is-qq' : key==='all' ? ' is-all' : key==='K' ? ' is-k' : '')+(o.off ? ' is-off' : ''));
    if(!o.off){ b.type = 'button'; b.dataset.act = act; b.dataset.val = key; b.dataset.fid = act+'|'+key; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.tabIndex = on || o.tab ? 0 : -1; }
    const d = o.qq ? blDisc() : ghEl('span', 'di-d');
    if(o.qq) d.classList.add('di-d');
    else if(key==='all') d.innerHTML = DI_SHIELD.replace('di-shield', 'di-sh2').replace('stroke-width="2.6"', 'stroke-width="3.2"').replace('<svg ', '<svg width="15" height="17" ');
    else if(key==='K') d.innerHTML = DI_KGLYPH;
    else { d.textContent = key; d.style.setProperty('--dc', DI_L[key].color); }
    d.setAttribute('aria-hidden', 'true');
    b.appendChild(d);
    b.appendChild(ghEl('span', 'di-nm', o.name));
    if(o.aim) b.appendChild(ghEl('span', 'di-aim', o.aim));
    if(o.off){ b.appendChild(ghEl('span', 'di-x is-zero', o.offw)); b.setAttribute('role', 'note'); b.setAttribute('aria-label', o.name+aim+': '+o.offw+'.'); return b; }
    const n = ghEl('span', 'di-n', o.n.toLocaleString('en-US'));
    n.appendChild(ghEl('small', '', o.n===1 ? 'puzzle' : 'puzzles'));
    b.appendChild(n);
    const xw = o.x || (!o.n ? 'None in these games' : o.nf ? o.nf.toLocaleString('en-US')+' not found in the game' : 'All found in the game');
    b.appendChild(ghEl('span', 'di-x'+((o.x ? o.x0 : !o.nf) ? ' is-zero' : ''), xw));
    if(o.extra) b.appendChild(ghEl('span', 'di-x', o.extra));
    b.setAttribute('aria-label', o.name+aim+': '+ghoN(o.n, 'puzzle')+', '+xw.charAt(0).toLowerCase()+xw.slice(1)+(o.extra ? ', '+o.extra : '')+'.');
    return b;
  }
  // the card's words when it has no puzzle yet
  function diEmptyW(md){
    if(OJ_NOENG) return 'Stockfish can\u2019t run here, so defense puzzles can\u2019t be found on this device.';
    if(GZ_ON && md.di.looked) return 'No defense puzzles in the '+ghoN(md.di.looked, 'game')+' looked at so far.';
    return 'No defense puzzles yet. Puzzle search finds them in your games on this device.';
  }
  function diHead(c){
    const h = ghEl('div', 'di-head'), t = ghEl('div', 'di-ht'), h2 = ghEl('h2', 'ct-h', GZ_KW.def);
    h.insertAdjacentHTML('beforeend', DI_SHIELD);
    h2.id = 'di-h';
    t.appendChild(h2); t.appendChild(ghEl('p', 'ct-sub', 'Recognizing danger'));
    h.appendChild(t); c.appendChild(h);
  }
  function diDraw(md, em){
    const c = document.getElementById('di'), src = document.getElementById('di-src'), src2 = document.getElementById('se-src');
    if(!c) return;
    const def = !em && md.k==='def', see = !em && md.k==='see';          // (2026-12-25) See it coming's chip opens the full card too: its row is the second one
    // the other kinds' source lines say nothing about this view: hidden with its chip pressed (the older kinds' card stays
    // when the view lists one of their items)
    ['gz-src2', 'gz-src3'].forEach(id=>{ const el = document.getElementById(id); if(el && (def || see)) el.hidden = true; });
    const gs = document.getElementById('gz-src');
    if(gs && (see || (def && !md.list.some(e=> e.it.kind!=='def')))) gs.hidden = true;
    if(em){ c.hidden = true; c._sig = ''; if(src) src.hidden = true; if(src2) src2.hidden = true; return; }
    const S = diStats(md), N = S.all[0], T = seStats(md), n2 = T.all[0], one = !def && !see && (N > 0 || n2 > 0);
    const two = (def || see) && (N > 0 || n2 > 0 || md.see.looked > 0);          // both rows with their labels; nothing in either yet: the one sentence, as before
    const empty = N ? '' : diEmptyW(md);
    diDrawSrc(md, src);
    seDrawSrc(md, src2);
    if(see && src) src.hidden = true;
    if(def && src2) src2.hidden = true;
    const sig = [md.k, md.dil, N, JSON.stringify(S), empty, md.di.looked, md.W.length, two ? 1 : 0, JSON.stringify(T), two ? seEmptyW(md)+md.see.looked+'|'+md.v : ''].join('|');
    if(c._sig===sig && !c.hidden) return;
    const fa = document.activeElement, fid = fa && c.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
    c._sig = sig;
    c.textContent = ''; c.hidden = false;
    c.classList.toggle('di-one', one);
    if(one){
      const p = ghEl('p', ''), to = N ? 'def' : 'see';
      c.removeAttribute('aria-labelledby'); c.setAttribute('aria-label', GZ_KW[to]);
      c.insertAdjacentHTML('beforeend', DI_SHIELD);
      if(N){
        p.appendChild(ghEl('b', '', GZ_KW.def+':'));
        p.appendChild(document.createTextNode(' '+ghoN(N, 'puzzle')+' from your games, '+S.all[1].toLocaleString('en-US')+' not found in the game, '+S.hid[0].toLocaleString('en-US')+' with a hidden threat.'));
      }
      if(n2){
        if(N) p.appendChild(document.createTextNode(' '));
        p.appendChild(ghEl('b', '', GZ_KW.see+':'));
        p.appendChild(document.createTextNode(' '+ghoN(n2, 'puzzle')+' from your blunders.'));
      }
      c.appendChild(p);
      const o = gaBtn('btn btn-ghost di-open', 'Open', 'show', 'di|open');
      o.dataset.val = to; o.setAttribute('aria-label', 'Open '+GZ_KW[to]);
      c.appendChild(o);
    } else {
      c.removeAttribute('aria-label'); c.setAttribute('aria-labelledby', 'di-h');
      diHead(c);
      if(two) c.appendChild(seRowLab('The threat is already there', 'find the defense'));
      if(empty) c.appendChild(ghEl('p', 'di-say', empty));
      else {
        const G = S.gap;
        if(G){
          const b = gaBtn('di-gap', '', 'digap', 'di|gap');
          b.dataset.val = G.g;
          b.appendChild(ghEl('b', '', 'Your sharpest gap:'));
          b.appendChild(document.createTextNode(' '+DI_GAPW[G.g]+' '+G.nf.toLocaleString('en-US')+' of '+G.n.toLocaleString('en-US')+' times'+(G.n >= DI_GAP.pct ? ' ('+Math.round(100 * G.nf / G.n)+'%)' : '')+'.'
            +(G.lose ? ' '+G.lose.toLocaleString('en-US')+' of them left you at \u22121.50 or worse.' : '')+' '));
          b.appendChild(ghEl('span', 'di-go', 'Solve these '+G.n.toLocaleString('en-US')));
          c.appendChild(b);
        }
        const row = ghEl('div', 'di-tiles'), L = md.k==='def' ? md.dil : '';
        row.setAttribute('role', 'group'); row.setAttribute('aria-label', GZ_KW.def+' by letter');
        row.appendChild(diTile('all', L==='all', { tab:!L, name:'All defenses', aim:'Mixed, hidden threats first', n:S.all[0], nf:S.all[1], extra:ghoN(S.hid[0], 'hidden threat') }));
        ['C', 'L', 'A', 'M', 'P'].forEach(k=>{
          if(k==='M') row.appendChild(diTile('M', false, { off:true, name:DI_L.M.name, aim:DI_L.M.aim, offw:'Counted under L for now' }));
          else row.appendChild(diTile(k, L===k, { name:DI_L[k].name, aim:DI_L[k].aim, n:S[k][0], nf:S[k][1] }));
        });
        row.appendChild(diTile('K', L==='K', { name:DI_L.K.name, aim:DI_L.K.aim, n:S.K[0], nf:S.K[1] }));
        c.appendChild(row);
      }
      if(two) seDrawRow(md, c, T);
      if(two && (N || n2)) c.appendChild(ghEl('p', 'di-foot', 'Looked at so far: '+ghoN(md.di.looked, 'game')+' for the first row, '+md.see.looked.toLocaleString('en-US')+' for the second ('+gaWinWords(md.v)+'). Letters read from the board, not your CLAMP marks.'));
    }
    c.appendChild(ghEl('p', 'ct-src di-rules', (two || n2 ? diRules().concat(seRules(true)) : diRules()).map(p=> p[0]).join('').trim()));      // the Info box's words for this card (never on it)
    if(fid){ const el = Array.from(c.querySelectorAll('[data-fid]')).find(x=> x.dataset.fid===fid); if(el) try{ el.focus({ preventScroll:true }); }catch(e){} }
  }
  // the rules, in the Info box: under the source line at the foot, and the card's own (pointing at the card)
  function diRules(){
    const N = (n)=> Number(n || 0).toLocaleString('en-US');
    return [['A defense puzzle: your turn; had you passed, they mate, or win 2+ pawns along their line and you drop 2.00+ pawns and 10+ points ('+N(DI_NODES.pass)+' nodes); being in check counts; '
        +'the best move keeps you at \u22121.50 or better; only 1 or 2 moves are within 15 points of winning chances of it (the 3 best, '+N(DI_NODES.multi)+' nodes). '
        +'Each turn is screened first (the position and the pass, '+N(DI_NODES.scan)+' nodes each). ', 1],
      ['Left out: a take-back or a free capture among the moves that hold, and a check with only 3 legal moves. ', 1],
      ['Best defense = the best move or one within 15 points of it; a deeper search can move a move across that edge. Not found in the game = your move was 15+ points worse, '
        +'and 20+ points worse in a deeper look at the best move and at yours ('+N(DI_NODES.deep)+' nodes each), with passing still 2.00+ pawns worse; the scores shown are those. '
        +'Hidden = you are not in check, and their threat is not a capture by the piece that just moved. ', 1],
      ['Letters are read from the board along their threat, not taken from your CLAMP marks. Mobility is counted under L until its board rule is right 7 times in 10 (1 of 4 checked by hand so far). ', 1],
      ['Countering = the best defense is a check, a capture or an attack, and every quiet move among the 3 best is 10+ points worse. A position another kind lists stays with that kind and is counted here too. ', 1]];
  }
  // the source line: one sentence on the card, the rules in the Info box
  function diDrawSrc(md, el){
    if(!el) return;
    const N = (n)=> Number(n || 0).toLocaleString('en-US');
    if(!md.di.looked && !md.n.def){ el.hidden = true; return; }
    ibWords(el, [['Defensive Intelligence: '+N(md.di.looked)+' of '+N(md.W.length)+' games looked at, every one of your turns from move 5 on, newest first (Stockfish 16 on this device). ', 0]]
      .concat(diRules(), [GZ_MEM ? ['Kept for this visit only.', 0] : ['Kept on this device.', 0]]));
    el.hidden = false;
  }
  // the top card's words when the pressed tile has none in scope
  function diNone(md, none){
    if(md.list.length || !md.n.def || md.dil==='all') return none;
    const nm = md.dil==='K' ? 'Countering' : DI_L[md.dil].name;
    return 'No '+nm+' puzzles '+(md.v || ghActiveCount() > 0 ? 'in these Filters' : 'yet')+'. Press All defenses to see '+(md.n.def===1 ? 'the 1 puzzle' : 'all '+md.n.def.toLocaleString('en-US'))+'.';
  }
  // a tile pressed (it presses the chip too), kept in the filters key and the link
  function diSetL(v){
    v = diValidL(v);
    if(GH_UI.dil===v && gzValidK(GH_UI.gzk)==='def') return;
    GH_UI.dil = v; GH_UI.gzk = 'def'; GZ.shown = 0;
    ghSaveFilters();
    ghSyncHash();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
  }
  // Solve's new puzzles in this view: hidden threats first, then visible, newest first in each
  function diNewSort(a, b){ return ((diInfo(a).vis==='h' ? 0 : 1) - (diInfo(b).vis==='h' ? 0 : 1)) || (b.at - a.at) || (a.q - b.q); }
  // "Solve these 23": exactly the group the sentence counts, in the grid's order
  function diGapRun(k){
    const md = GZ.model;
    if(!md || !md.di) return;
    const L = md.di.ent.filter(e=> diInGroup(e, k)).sort((a, b)=> ((a.dG.gh ? 1 : 0) - (b.dG.gh ? 1 : 0)) || (b.at - a.at) || (a.q - b.q)).filter(e=> !!gzRunItem(e.it.f, e));
    if(!L.length) return;
    GZ.back = { y:window.scrollY, fid:'di|gap', fid2:L[0].fid };
    GZ.y = null;
    GZ.shown = Math.max(GZ.shown || 0, document.querySelectorAll('#gz-grid .gz-m').length);
    const keys = L.map(e=> e.it.f);      // (gzRun's call, with the group kept for the turn words)
    spPlayQueue(keys, 0, 'Puzzles from your games', { home:'gz', kind:'game', n0:keys.length, first:new Map(), again:0, ents:new Map(md.di.ent.map(e=> [e.it.f, e])), dik:k });
  }
  (function diWire(){
    const c = document.getElementById('di');
    if(!c) return;
    c.addEventListener('click', (e)=>{
      const t = e.target.closest('button');
      if(!t || !c.contains(t) || t.disabled) return;
      if(t.dataset.act==='dil') diSetL(t.dataset.val);
      else if(t.dataset.act==='sel') seSetL(t.dataset.val);          // (the second row's)
      else if(t.dataset.act==='sepat') sePatRun();
      else if(t.dataset.act==='digap') diGapRun(t.dataset.val);
      // Open (the tab's own handler presses the chip): the keyboard then on the card's All defenses tile
      else if(t.dataset.act==='show') setTimeout(()=>{ const a = c.querySelector('button.di-t[aria-pressed="true"]'); if(a) try{ a.focus({ preventScroll:true }); }catch(x){} }, 0);
    });
    // the tiles, one Tab stop: Left / Right (skipping Mobility) and Home / End move and press; Escape presses All defenses when
    // another tile is pressed (with All already pressed it is the Info box's own)
    c.addEventListener('keydown', (e)=>{
      const row = e.target.closest && e.target.closest('.di-tiles');
      if(!row || e.altKey || e.ctrlKey || e.metaKey) return;
      const tabs = Array.from(row.querySelectorAll('button.di-t')), i = tabs.indexOf(document.activeElement);
      if(i < 0) return;
      if(e.key==='Escape'){
        // back to All of its own row: only the row whose view is on has a letter to leave (they share the key)
        const see = row.classList.contains('se-tiles');
        if(gzValidK(GH_UI.gzk)!==(see ? 'see' : 'def') || (see ? seValidL(GH_UI.dil) : diValidL(GH_UI.dil))==='all') return;
        e.preventDefault(); e.stopPropagation();
        if(see) seSetL('all'); else diSetL('all');
        const a = c.querySelector(see ? '.se-tiles button.di-t[data-val="all"]' : '.di-tiles:not(.se-tiles) button.di-t[data-val="all"]');
        if(a) try{ a.focus({ preventScroll:true }); }catch(x){}
        return;
      }
      const j = e.key==='ArrowRight' ? (i + 1) % tabs.length : e.key==='ArrowLeft' ? (i + tabs.length - 1) % tabs.length : e.key==='Home' ? 0 : e.key==='End' ? tabs.length - 1 : -1;
      if(j < 0) return;
      e.preventDefault();
      tabs[j].focus();
      tabs[j].click();
    });
  })();
  // ---- a card's words (gzCardWords for 'def'): before your first try the letter stays hidden in the mixed view ----
  function diShowL(e){ const A = GZ.A.get(e.it.f), L = diValidL(GH_UI.dil); return (gzValidK(GH_UI.gzk)==='def' && L!=='all' && L!=='K') || !!(A && Array.isArray(A.t) && A.t.length); }      // a letter's own view (not Countering's), or tried
  function diCardWords(e, veil){
    const it = e.it, G = e.G, me = G.me==='b' ? 'b' : 'w', q = Number(G.q) || 0, a = diDec(it.sc[0]), z = diDec(G.gs || it.sc[2]);
    const lab = ghClampLabel(q + 1, G.san || '', 0), num = Math.ceil((q + 1) / 2)+((q + 1) % 2 ? '.' : '...');
    const l1 = G.gh ? num+' found in the game, '+ghbScoreText(a, me) : veil ? 'You played '+lab+' at '+ghbScoreText(a, me) : lab+': '+ghbScoreText(a, me)+' \u2192 '+ghbScoreText(z, me);
    const say1 = G.gh ? 'You found it in the game, at '+gzSay(a, me) : 'You played '+lab+(veil ? ', at '+gzSay(a, me) : ', '+gzSay(a, me)+' to '+gzSay(z, me));
    const site = G.site==='c' ? 'chess.com' : 'Lichess', sp = String(gaSpeedW(G.speed) || '').toLowerCase(), opp = G.opp || 'Anonymous';
    const also = (Array.isArray(it.games) ? it.games.length : 1) - 1;
    const l2 = ctRes(G.res)+' vs '+opp+(G.oppR!=null ? ' ('+G.oppR+')' : '')+' \u00b7 '+ctDay(G.at)+' \u00b7 '+site+(sp ? ' '+sp : '')+(also > 0 ? ' \u00b7 also in '+ghoN(also, 'other game') : '');
    const I = diInfo({ di:it, dG:G }), on = diShowL(e) && !!I.L, ph = { o:0, m:1, e:2 }[G.ph], kv = !on && gzValidK(GH_UI.gzk)==='def' && diValidL(GH_UI.dil)==='K';
    const bits = [on ? DI_L[I.L].name : kv ? 'Countering' : GZ_KW.def];      // (Countering's view, untried: its name only, the letter after a first try)
    if(ph!=null) bits.push(CT_PHASES[ph]);
    if(on && I.K) bits.push('Countering');
    const say = GZ_KW.def+(on ? ', '+DI_L[I.L].name : '')+'. '+say1+'. '+ctRes(G.res)+' vs '+opp+', '+gzLongDay(G.at)+', '+site+(sp ? ' '+sp : '')+'.';
    return { l1, l2, l3:bits.join(' \u00b7 '), tt:false, fact:'', say, di:on ? I.L : '' };
  }
  // the card's letter: its disc on line 3, its edge in the letter's color
  function diDress(b, L){
    if(!L || !DI_L[L]) return;
    b.style.setProperty('--dc', DI_L[L].color);
    b.classList.add('is-dl');
    const l3 = b.querySelector('.gz-l3'), d = ghEl('span', 'di-ld', L);
    d.setAttribute('aria-hidden', 'true');
    if(l3) l3.insertBefore(d, l3.firstChild);
  }
  // ---- the puzzle board's words ----
  function diConv(P, me){ const a = diCp(diDec(P.sc && P.sc[0]), me); return a!=null && a >= DI_LIM.conv; }
  function diTurnWords(rp){
    const R = roundPz;
    if(R && R.replay===rp && R.solIndex >= 2) return 'Right. Now find the move that holds.';
    const K = SP_PLAY && SP_PLAY.kind==='game' && SP_PLAY.dik ? SP_PLAY.dik : gzValidK(GH_UI.gzk)==='def' ? diValidL(GH_UI.dil) : '';
    if(K==='K') return 'They have a threat. Answer with a check, capture or attack.';
    if(rp.P.chk) return 'You\u2019re in check. Find the best defense.';
    return (diConv(rp.P, rp.G.me==='b' ? 'b' : 'w') ? 'You\u2019re winning. ' : '')+'They have a threat. Find the best defense.';
  }
  // after the right first move of a two-move puzzle and their reply (pzApplyOpponentReply): the turn words and the status
  function diStep2(){
    if(!gzRoundOn() || roundPz.replay.P.kind!=='def') return false;
    const w = diTurnWords(roundPz.replay), s = document.getElementById('pz-turn-sub');
    pzStatusEl.textContent = w;
    if(s) s.textContent = w;
    return true;
  }
  // Countering's 'counter' kind, said by what the best move does: 'check' or 'attack' (never a capture: that is 'first')
  function diForceOf(P){
    const st = diSt(P.fen), m = st && Array.isArray(P.line) ? diMv(st, String(P.line[0])) : null;
    return m ? diForce(st, st.turn, m) : '';
  }
  function diFoundW(){ return 'Found by Stockfish 16 on this device ('+DI_NODES.multi.toLocaleString('en-US')+' nodes)'; }
  // H, first press (not in check, on your first move): their threat as a red arrow and its words (help); the second press is
  // the hint every puzzle has, the piece to move. In check the hint comes at once (the threat is the check you can see)
  function diHint(){
    const R = roundPz, P = R.replay.P, u = P.th && P.th[0] ? String(P.th[0]) : '';
    if(P.chk || R.diH || R.solIndex > 0 || !/^[a-h][1-8][a-h][1-8]/.test(u)) return false;
    R.diH = true; R.hinted = true;
    gzRecord();
    marksPz.arrows.push({ from:pzAlgToIdx(u.slice(0, 2)), to:pzAlgToIdx(u.slice(2, 4)), color:'#e5534b' });
    renderMarks(pzBoardEl, arrowSvgPz, marksPz, R.state.board);
    const th = gzLineSan(diPassFen(P.fen), [u], (Number(R.replay.G.q) || 0) + 1) || u;
    pzStatusEl.style.color = '';
    pzStatusEl.textContent = 'Their threat: '+th+'. Press H again for the piece to move.';
    return true;
  }
  // your own CLAMP letter on your game move (Mine, the an- record's k), never mixed with the board's
  function diMine(G){
    const q = Number(G.q) || 0;
    try{ return gnClampOf(String(G.id)).filter(x=> x[0]===q + 1).map(x=> x[1]); }catch(e){ return []; }
  }
  // the result's sentences: your game move and what it cost, their threat, the best defense, Countering's kind, your letter, next
  function diSubLine(R){
    const rp = R.replay, P = rp.P, G = rp.G, me = G.me==='b' ? 'b' : 'w', q = Number(G.q) || 0, sc = (t)=> ghbScoreText(diDec(t), me);
    const res = { loss:'lost', draw:'drew', win:'won' }[G.res], lab = ghClampLabel(q + 1, G.san || '', 0), I = diInfo({ di:P, dG:G });
    let t = 'In the game: '+lab;
    if(G.gh) t += ', the best defense or within 15 points of it.';
    else {
      const a = diCp(diDec(P.sc[0]), me), z = diCp(diDec(G.gs), me), cost = a==null || z==null ? null : Math.round(diW(a) - diW(z));
      t += ', '+sc(P.sc[0])+' \u2192 '+sc(G.gs)+(cost!=null ? ' (cost '+cost+' points)' : '')+(res ? ', '+res : '')+'.';
      const st = diSt(P.fen), m = diMv(st, String(G.gm || '')), gr = Array.isArray(G.gr) ? G.gr.map(String) : [];
      const ln = m && gr.length ? gzLineSan(pzStateToFEN(pzApplyMoveRaw(st, m), q + 1), gr, q + 1) : '';
      if(ln) t += ' It allowed '+ln+'.';
    }
    if(P.chk) t += ' You were in check.';
    else if(P.th && P.th[0]){
      const th = gzLineSan(diPassFen(P.fen), [String(P.th[0])], q + 1), mn = diMechName(I.L, I.mech), lw = rp.lp ? lpWhy(P, rp.lp) : '';          // (lw: a run of a letter pair, how its two letters meet here)
      if(th) t += ' Their threat: '+th+(lw ? ' ('+lpName(rp.lp)+': '+lw+', read from the board)' : I.L ? ' ('+DI_L[I.L].name+(mn ? ': '+mn.charAt(0).toLowerCase()+mn.slice(1) : '')+', read from the board)' : '')+'.';
    }
    t += ' Best defense: '+gzLineSan(P.fen, P.line, q)+', '+sc(P.sc[3])+'.';
    const good = R.gkGood || null, ok = (Array.isArray(P.ok) ? P.ok : []).filter(a=> Array.isArray(a) && a[0] && (!good || a[0]!==good[0]));
    if(good) t += ' Yours, '+gzLineSan(P.fen, [String(good[0])], q)+' ('+sc(good[1])+'), is good too.';
    else if(ok.length) t += ' Also good: '+ok.map(a=> gzLineSan(P.fen, [String(a[0])], q)+' ('+sc(a[1])+')').join(', ')+'.';
    const kh = I.K==='counter' ? diForceOf(P) : I.K;
    if(kh && DI_KHOW[kh]) t += ' '+DI_KHOW[kh];
    const mine = diMine(G);
    if(mine.length) t += ' Your CLAMP letter'+(mine.length > 1 ? 's' : '')+' on this move: '+mine.join(', ')+'.';
    const A = GZ.A.get(P.f);
    if(A && A.lv >= GZ_LEARNED) t += ' Learned.';
    else if(A && A.due > 0) t += ' Next: '+ctDay(gzDayTs(A.due))+'.';
    const S = SP_PLAY;
    if(gzRunLast()) t += ' Run done: '+Array.from(S.first.values()).filter(c=> c==='s').length+' of '+S.n0+' on the first try.';
    return t;
  }
