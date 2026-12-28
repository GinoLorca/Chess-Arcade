  /* ---- See it coming (2026-12-25; the user: "Let's use some of the blundering moves that I make as some of the puzzles", ~/seeit-work):
     a kind of Puzzles from your games of its own, 'see', made of your own ??. Two steps: your ?? is on the board and you find the reply it
     ran into; then the board goes back and you find a better move. This part finds them: the rules, the letter, the store, the turn in
     the search. The board's two steps and the tab's second row are written further down.
     Which ?? become puzzles (measured on 2,822 of them: 867): you stood at -1.50 or better; they had 3 or more replies, the best of them
     20+ points of winning chances ahead of the next (the 3 best at 30,000 nodes; next to 2,000,000 nodes, 142 of 143 stayed the only
     answer); it is no plain take-back on the square you had just captured on; and you end up 15+ points worse.
     Where the ?? come from: the best scores the device has of the game (gevOf: its review, Lichess's analysis, the quick scores; your
     own badge on a move counts before them), else the scores the older kinds' scan kept (your turns only: a ?? they didn't punish
     doesn't show there; looked at again when better scores come).
     What checks them: Blunder Forensics' own check of that ?? (bfc*: ten lines before the move, three replies after it) when a fresh one
     is kept: read first, no engine, no wait for the older kinds' look at the game. Else the same two searches here (seGame), in a share
     of the nodes of its own (1 part to the older kinds' 10): most ?? are ruled out by the first, small one.
     In the tab's store under 's:' (items 's:' + fen4 before the move + '|' + your move, game records 's:' + id, attempts under the item's
     key): a build without this lists, changes and deletes none of them. Never reported to Lichess, never synced ---- */
  var SE = { G:new Map(), P:new Map(), run:new Map(), cur:null, cr:0, n:[0, 0], lc:new Map(), mk:new WeakMap(), nr:new Set(), rc:null, rq:null, got:0, fv:0, on:false, t0:0, off:false, nt:0, ns:'' };
  var SE_FAIL = new Set();
  var SE_V = 1;                                                       // the rules' version (a new one looks again, at this kind only)
  var SE_RV = 1;                                                      // the letters' version (read again, no search)
  var SE_NODES = { after:30000, before:100000 };                      // Blunder Forensics' own counts: their 3 best replies, your 10 best moves
  var SE_LIM = { gap:20, legal:3, stand:-150, cost:15, hold:15, line:8, lines:10 };
  var SE_SHARE = 10;                                                  // 1 part of the nodes to the older kinds' 10
  var SE_CREDIT = 1000000;                                            // saved up to a handful of ??
  // ---- a search's lines, from a kept check's rows ([score, 'uci uci ...']) or from hve.multi's answer: [{ u: the move, v: its score from
  // the side to move, on the kept check's scale (a mate in n: 30000 - n), pv }], best first, each move once (a search cut at its node
  // count can name a move twice: its first line counts) ----
  function seOnce(L){ const s = new Set(); return L.filter(x=> !!x && !s.has(x.u) && !!s.add(x.u)); }
  function seRowL(T){
    return seOnce((Array.isArray(T) ? T : []).map(x=>{
      const pv = Array.isArray(x) && typeof x[0]==='number' && typeof x[1]==='string' ? x[1].split(' ') : [];
      return pv[0] ? { u:pv[0], v:x[0], pv } : null;
    }));
  }
  function seAskL(a, side){
    return seOnce((a && Array.isArray(a.lines) ? a.lines : []).map(l=> l && l.score && l.ucis && l.ucis[0] ? { u:l.ucis[0], v:gevNum(l.score) * (side==='w' ? 1 : -1), pv:l.ucis } : null));
  }
  function seTx(v, side){ return hrEncScore(gevObj(side==='w' ? v : -v)); }      // a line's score as every kind keeps it: White's side, as text
  // the positions around these moves of yours (plies): { x0: before the move, x1: after it (gzNodeOf's), m: the move }, by one replay of the
  // game up to the last of them, a slice at a time (until). gzPositions makes every position's FEN and legal moves; this only these
  function sePos(g, ps, A, until){
    if(!A) A = { toks:gaToks(g), X:new Map(), want:new Set(ps), end:Math.max(0, ...ps), st:pzStartPosition(), half:0, i:0, done:false, ok:true };
    while(A.i < A.end){
      const m = rpSanToMove(A.st, A.toks[A.i]);
      if(!m){ A.ok = false; break; }                      // a move it can't read: nothing from this game
      const st = pzApplyMoveRaw(A.st, m), half = m.piece==='p' || m.captured || m.isEP ? 0 : A.half + 1, p = A.i + 1;
      if(A.want.has(p)) A.X.set(p, { x0:gzNodeOf(A.st, A.i, A.half), x1:gzNodeOf(st, p, half), m });
      A.st = st; A.half = half; A.i = p;
      if(until && p < A.end && performance.now() > until) return A;
    }
    A.done = true;
    A.st = null;
    return A;
  }
  // ---- the rules, on such a position pair x. Each gives '' (it still can be a puzzle) or why it is none: 'over' (your move ended the
  // game), 'few' (under 3 replies), 'lines' (no second reply to compare), 'bad' (a line that isn't this position's), 'gap' (no one clear
  // reply), 'back' (a plain take-back), 'own' (no move but yours is known), 'low' (you stood under -1.50), 'cheap' (it cost under 15) ----
  function seOver(x){ return x.x1.term ? 'over' : x.x1.legal < SE_LIM.legal ? 'few' : ''; }
  function seReply(x, R){
    const no = seOver(x);
    if(no) return no;
    if(R.length < 2) return 'lines';
    const r = diMv(x.x1.st, R[0].u);
    if(!r) return 'bad';
    if(ahcWin(R[0].v) - ahcWin(R[1].v) < SE_LIM.gap) return 'gap';
    return diCaps(x.x0.st, x.m) && diCaps(x.x1.st, r) && r.to===x.m.to ? 'back' : '';
  }
  // the puzzle, from their replies (R, seReply's '') and your ten best moves (T): { it } or { no }. k: what fell, when the kept check says it.
  // Your own ?? is never "a better move": it is taken out of the list first, even where the ten lines, a shallower look at each, missed
  // what it runs into. full: a move that isn't listed is wrong without asking (all your moves are listed, or the tenth is 15+ behind)
  function seMake(x, p, R, T, k){
    const me = x.x0.turn, them = opp(me), own = gzUci(x.m), legal = new Set(pzAllLegalMoves(x.x0.st).map(gzUci)), L = T.filter(y=> legal.has(y.u)), M = L.filter(y=> y.u!==own);
    if(!M.length) return { no:'own' };
    const b = M[0], w0 = ahcWin(b.v);
    if(b.v < SE_LIM.stand) return { no:'low' };
    if(w0 - (100 - ahcWin(R[0].v)) < SE_LIM.cost) return { no:'cheap' };
    const ok = M.slice(1).filter(y=> w0 - ahcWin(y.v) < SE_LIM.hold), line = [], tx = (y)=> [y.u, seTx(y.v, me)];
    let st = x.x1.st;
    for(const u of R[0].pv.slice(0, SE_LIM.line)){ const m = diMv(st, u); if(!m) break; line.push(u); st = pzApplyMoveRaw(st, m); }
    return { it:{ q:p - 1, gm:own, f:x.x0.f+'|'+own, fen:x.x1.fen, fen0:x.x0.fen, line, best:tx(b), ok:ok.map(tx), no:L.filter(y=> y!==b && ok.indexOf(y) < 0).map(tx),
      full:L.length >= legal.size || (L.length >= SE_LIM.lines && w0 - ahcWin(L[L.length - 1].v) >= SE_LIM.hold) ? 1 : 0,
      sc:[seTx(b.v, me), seTx(R[1].v, them), seTx(R[0].v, them)], k:k || bfHow(x.x0.st, x.m, x.x1.st, R[0].pv, bfMateN(b.v), bfMateN(-R[0].v)).k } };
  }
  // what a look at a game gives (seStore): the plies it settled, the puzzles among them, why the others are none
  function seOut(g, me, M){ return { id:String(g.id), me, src:M.src, n:M.L.length, res:ghGameResult(g, ghMe()), done:[], items:[], why:[] }; }
  function sePut(out, p, y){ out.done.push(p); if(y.it) out.items.push(y.it); else out.why.push(p+': '+y.no); }
  // one ?? from its kept check's row (bfcRow's); false when the row can't say (no replies in it): the small check looks then
  function seRow(x, p, row, out){
    let no = seOver(x);
    if(!no){
      const R = seRowL(row[2]), T = seRowL(row[1]);
      if(!R.length || !T.length) return false;
      no = seReply(x, R);
      if(!no){ sePut(out, p, seMake(x, p, R, T, row[4] && row[4].k ? String(row[4].k) : '')); return true; }
    }
    sePut(out, p, { no });
    return true;
  }
  // the small check, a generator of engine requests (gzGame's interface), a ?? at a time: their 3 best replies, and only when one of them
  // is the clear answer your 10 best moves before it. X: sePos's positions; ps: the plies to look at; out: seOut's
  function* seGame(X, ps, out){
    for(const p of ps){
      const x = X.get(p);
      let y = { no:seOver(x) };
      if(!y.no){
        const R = seAskL(yield { fen:x.x1.fen, k:3, nodes:SE_NODES.after, why:'their reply' }, x.x1.turn);
        y.no = seReply(x, R);
        if(!y.no) y = seMake(x, p, R, seAskL(yield { fen:x.x0.fen, k:Math.min(SE_LIM.lines, x.x0.legal), nodes:SE_NODES.before, why:'your ten best' }, x.x0.turn), '');
      }
      sePut(out, p, y);
    }
    return out;
  }
  // ---- the letter of their reply, read from the board along its line by the app's own reader (diCat: it wants a position where you are
  // to move, and passes for you: the passed position, and the real one ready-made, so an en passant reply isn't lost). pm: the line
  // mates you. For this kind three things more (the picture review, 2026-12-25). What Mobility read stays the mechanism (a trapped piece is
  // no hanging piece; still counted under L). The pin rule: where it says L or nothing, but the reply wins nothing at once, is no fork,
  // and makes a new pin, skewer or discovered attack on real pieces (the front one no pawn; behind it the king or a piece), the letter is
  // A and the word is that one. And no word that isn't true on the board: its own A only where the line holds (seAlign: it counts any two
  // men on a line, also when the piece that lines them up is just taken back), "a piece won a move later" only where the line wins one
  // (seWins: it looks for the first piece the line takes, an even trade too). { L: 'C' | 'L' | 'A' | 'P' | '', mech } ----
  function seCat(fen, me, line, pm){
    const Q = diSt(fen), c = diCat(diPassFen(fen), me, line, pm, false, Q), own = c.L==='A', a = own || !c.L || c.L==='L' ? seAlign(Q, me, line[0], own) : '';
    if(a) return { L:'A', mech:a };
    if(own || c.mech==='later') return seWins(Q, me, line) ? { L:'L', mech:'later' } : { L:'', mech:'' };
    if(c.L==='P' && c.mech==='run'){ const t = diMv(Q, line[0]), p = t && Q.board[t.to]; if(p && p.type!=='p') return { L:'L', mech:'hanging' }; }          // it takes a piece: that is what happens, not the pawn's run
    return { L:c.L, mech:c.m || c.mech };
  }
  // does their line win a piece of yours: one it takes after the reply itself nets 2 or more by exchange count, and still does with all that
  // fell before it; or the reply takes one that only looks guarded (its guard has to stay before the queen, or is needed elsewhere) and you never
  // get it back: 2 or more down after every move from there on, two more of theirs at least (3 of the 867)
  function seWins(Q, me, line){
    const bal = (st)=> ckMat(st.board, me) - ckMat(st.board, opp(me)), b0 = bal(Q);
    let st = Q, kept = 0;
    for(let i = 0; i < line.length; i++){
      const m = diMv(st, line[i]), p = m && st.board[m.to], big = !!p && p.color===me && p.type!=='p', n = i > 1 && big ? bfSeeMove(st, m) : 0;
      if(!m) break;
      if(n >= 2 && n + b0 - bal(st) >= 2) return true;
      st = pzApplyMoveRaw(st, m);
      kept = (i ? kept : big) && b0 - bal(st) >= 2 ? kept + 1 : 0;
    }
    return kept > 4;
  }
  // the pin, skewer or discovered attack their reply u makes in Q, where it holds: 'pin' | 'skewer' | 'disc' | ''. The piece whose line it is
  // can't just be taken; the men on it are pieces of yours (the one behind may be the king); one it opens a line to could be won. pw (the
  // app's reader said A itself): a pawn on the line counts too, where it matters: in front, it is what would take another piece of theirs;
  // behind, the piece in front could be won
  function seAlign(Q, me, u, pw){
    const t = Q ? diMv(Q, u) : null, them = opp(me);
    if(!t || (diCaps(Q, t) && bfSeeMove(Q, t) >= 1)) return '';
    const B = Q.board, Q2 = pzApplyMoveRaw(Q, t), B2 = Q2.board, T = Object.assign({}, Q2, { turn:them, epSquare:null });
    if(bfHitVal(B2, t.to, me).length >= 2 && bfSeeSq(Q2, t.to) < CK_V[B2[t.to].type]) return '';
    const was = new Set(ckAligns(B, them).map(ckAk)), big = (s)=> !!B2[s] && B2[s].color===me && B2[s].type!=='p';
    const won = (s, y)=>{ const m = diMv(T, idxToAlg(s)+idxToAlg(y)); return !!m && bfSeeMove(T, m) >= 1; };
    const holds = (s, a, c)=> big(a) ? bfSeeSq(Q2, s) < 1 && (big(c) || (!!pw && won(s, a))) : !!pw && bfAtts(B2, a).some(y=> y!==s && !!B2[y] && B2[y].color===them && B2[y].type!=='p');
    const al = ckAligns(B2, them).filter(a=> a[0]!=='x' && !was.has(ckAk(a)) && holds(a[1], a[2], a[3])).map(a=> a[0]);
    if(al.length) return al.some(k=> k!=='skewer') ? 'pin' : 'skewer';
    for(let s = 0; s < 64; s++){
      const p = B2[s];
      if(!p || p.color!==them || 'brq'.indexOf(p.type) < 0 || s===t.to) continue;
      const w = new Set(bfAtts(B, s));
      if(bfSeeSq(Q2, s) < 1 && bfAtts(B2, s).some(y=> !w.has(y) && big(y) && won(s, y))) return 'disc';
    }
    return '';
  }
  // an item's letter and mechanism (kept with it under SE_RV, read again when the letters' rules change), as diFacts
  function seFacts(it){
    let c = SE.lc.get(it.f);
    if(c && c.it===it) return c;
    let x = Array.isArray(it.lx) && it.lx[0]===SE_RV ? it.lx : null;
    if(!x){
      const me = String(it.fen).split(' ')[1]==='b' ? 'w' : 'b', a = diCp(diDec((it.sc || [])[2]), me), k = seCat(it.fen, me, (Array.isArray(it.line) ? it.line : []).map(String), a!=null && a <= -DI_LIM.mate);
      x = [SE_RV, k.L, k.mech];
    }
    c = { it, L:x[1], mech:x[2] };
    if(SE.lc.size > 2000) SE.lc.clear();
    SE.lc.set(it.f, c);
    return c;
  }
  // ---- your ?? in a game, by the best scores the device has of it: { src: 'r' its review, 'l' Lichess's analysis, 'q' the quick scores, 's' the
  // older kinds' scan, L: the plies }, or null while it has none. The marks are Blunder Forensics' own (bfMarks: your badge first) ----
  function seMarks(g, u){
    const id = String(g.id), me = gzMeOf(g, u), E = gevOf(g), r = E ? null : GZ.G.get(id) || null, own = gnBadgesOf(id), bl = E && E.src==='review' ? blOf(g) : null, c = SE.mk.get(g);
    if(c && c.E===E && c.r===r && c.own===own && c.bl===bl && c.me===me && c.mv===g.moves) return c.M;
    let M = null;
    if(E){
      const F = bfMarks(g, E);
      M = { src:E.src.charAt(0), L:[] };
      for(let p = 1; p <= E.n; p++) if(F[p] && gevTurn(g, p - 1)===me) M.L.push(p);
    } else if(r && !r.r && !r.bad && r.sv===GZ_SV && typeof r.s==='string' && r.s && r.h===gzH(g, me)){
      const S = gzDecS(r.s);
      M = { src:r.src, L:[] };
      for(let p = me==='w' ? 1 : 2; p < S.length; p += 2){
        const o = own && Object.prototype.hasOwnProperty.call(own, p) ? own[p] : null, a = S[p - 1], b = S[p] || S[p + 1];      // (the scan scores your turns only: the next one, after their reply)
        if(o!=null ? o==='blunder' : !!a && !!b && hrMoverScore(a, me) - hrMoverScore(b, me) - 15 > 300) M.L.push(p);
      }
    }
    SE.mk.set(g, { E, r, own, bl, me, mv:g.moves, M });
    return M;
  }
  // ---- the search's turn (gzNext, gzTake, gzHasWork call these) ----
  // the kept checks (bfc*) and the quick scores are read in first, or ten seconds have passed (gkReady's rule): the engine never looks at a
  // ?? the device has checked already. off: something outside a game's own work went wrong: this kind rests for the visit, the others go on
  function seReady(){
    if(SE.off) return false;
    if(!SE.on){
      SE.on = true; SE.t0 = Date.now();
      try{ gevOnNews(seNews); bfcLoad().then(seNews, seNews); }catch(e){}
      setTimeout(seNews, 10500);
    }
    return (BFC.loaded && gevReady()) || Date.now() - SE.t0 > 10000;
  }
  // new scores, a new kept check (bfcNews calls this too): with the tab open and no search running, look
  function seNews(){ try{ if(currentView==='history' && gzOn()) ojEnsure(); }catch(e){} }
  // which of these ?? the game's kept check can settle: [[ply, its row]]
  function seKept(g, ps){ const r = bfcRec(g, gevOf(g)); return r ? ps.map(p=> [p, bfcRow(r, p)]).filter(x=> !!x[1] && !SE.nr.has(g.id+'|'+x[0])) : []; }
  // this game's record while it is this look's (the moves, your side, the rules), and the ?? it hasn't settled
  function seRec(g, u){ const r = SE.G.get(String(g.id)); return r && r.v===SE_V && Array.isArray(r.done) && r.h===gzH(g, gzMeOf(g, u)) ? r : null; }
  function seLeft(g, u, M){ const r = seRec(g, u); return r ? M.L.filter(p=> r.done.indexOf(p) < 0) : M.L; }
  // what a game needs here: 'rec' (no engine: a kept check settles one of its ??, or it has none, and only that is noted), 'look' (the small
  // check), or '' (nothing left, or no scores yet: they come with its review, the quick scores or the older kinds' look)
  function seWorkOf(g, u){
    if(SE_FAIL.has(String(g.id)) || !seReady()) return '';
    const M = seMarks(g, u);
    if(!M) return '';
    if(!M.L.length) return seRec(g, u) ? '' : 'rec';
    const L = seLeft(g, u, M);
    return !L.length ? '' : seKept(g, L).length ? 'rec' : 'look';
  }
  function seLooked(g){ return !!seRec(g, ghMe()); }
  // what the list of games that need this kind depends on: the games loaded, the account, their scores, the kept checks, what the older kinds
  // stored (their scan's scores), your badges (their stamp at most every 2 s: it reads every note)
  function seKey(u){
    if(Date.now() - SE.nt > 2000){ SE.nt = Date.now(); SE.ns = gaNotesStamp(); }
    return [u || '', GH_STATE.games.length, GH_STATE.gen, ghCcUp() ? ccGames().length : 0, GZ_FV - SE.fv, gevVer(), BFC.ver, SE_FAIL.size, SE.nr.size, SE_V, SE.ns].join('|');
  }
  // the gate: a game being read from its kept check, a pass over the games not made since something changed, or games for the small check. The
  // pass is the search's own first step (seRecs, in slices), never made here
  function seHas(u){
    try{ const q = SE.rq; return seReady() && (!!SE.rc || !q || !q.done || q.k!==seKey(u) || q.look.size > 0); }
    catch(e){ SE.off = true; return false; }
  }
  // the first thing in every step of the search (gzNext), also between two searches of another kind's game: the games whose kept checks have
  // something new for this kind become puzzles here, newest first, with no engine. A slice (8 ms) a call; true when it did something
  function seRecs(job){
    const until = performance.now() + 8;
    let did = false;
    try{ while(seRecStep(job, until)){ did = true; if(performance.now() > until) break; } }
    catch(e){ const R = SE.rc; SE.rc = null; if(R) SE_FAIL.add(R.id); else SE.off = true; did = true; }
    return did;
  }
  function seRecStep(job, until){
    if(!seReady()) return false;
    const u = ghMe(), R = SE.rc;
    if(R){
      if(R.u!==u) SE.rc = null;
      else if(!R.A || !R.A.done) R.A = sePos(R.g, R.L.map(x=> x[0]), R.A, until);
      else if(!R.A.ok){ SE.rc = null; SE_FAIL.add(R.id); }
      else if(R.i < R.L.length){ const x = R.L[R.i++]; if(!seRow(R.A.X.get(x[0]), x[0], x[1], R.out)) SE.nr.add(R.id+'|'+x[0]); }
      else {
        const n = R.out.done.length || !R.L.length ? seStore(R.g, R.out, u) : 0;
        SE.rc = null; SE.got += n; job.found += n;
        if(SE.rq && seWorkOf(R.g, u)==='look') SE.rq.look.add(R.id);          // (another ?? of this game that its kept check doesn't hold: the small check, in this visit)
        if(n && !GZ_SOON) gzSoon();
      }
      return true;
    }
    const k = seKey(u);
    let q = SE.rq;
    if(!q || q.k!==k) q = SE.rq = { k, L:ghBaseList('all').filter(gzInBase), i:0, done:false, look:new Set() };
    if(q.done) return false;
    const none = [];
    while(q.i < q.L.length && !SE.rc && performance.now() <= until){
      const g = q.L[q.i++], w = seWorkOf(g, u);
      if(w==='look') q.look.add(String(g.id));
      else if(w==='rec'){
        const M = seMarks(g, u), me = gzMeOf(g, u), old = SE.G.get(String(g.id));
        if(M.L.length || (old && old.k && old.k.length)) SE.rc = { id:String(g.id), g, u, L:M.L.length ? seKept(g, seLeft(g, u, M)) : [], out:seOut(g, me, M), A:null, i:0 };      // (no ?? now, but puzzles of other moves or other rules kept: they go)
        else none.push({ id:'s:'+g.id, h:gzH(g, me), v:SE_V, src:M.src, at:ghoBriefNow(), n:0, done:[], k:[] });
      }
    }
    if(none.length){ none.forEach(r=> SE.G.set(r.id.slice(2), r)); GZ_FV++; SE.fv++; gzPut({ g:none }); }      // the games with no ??: noted together
    if(!SE.rc && q.i >= q.L.length){
      q.done = true; q.L = null;
      if(SE.got){ SE.got = 0; gzSoon(true); }          // all that was there, on screen at once (not in 30 s)
      gzStatus(); gzCountLine();
    }
    return true;
  }
  // the next game for the small check (the pass above lists them), in Defensive Intelligence's order: the tab's scope newest first, then the
  // rest of your games newest first. Its run is kept by id and hash: a search stopped halfway goes on where it was
  function sePick(job){
    const k = gzQKey(), u = ghMe(), q = SE.rq;
    if(!q || !q.look.size) return null;
    if(!job.Q || job.qk!==k){ job.Q = gzQueue(); job.qk = k; job.qi = 0; }
    if(job.seQ0!==job.Q){ job.seQ = diQueue(job.Q); job.seQ0 = job.Q; }
    const x = job.seQ.find(y=>{ const id = String(y.g.id); if(!q.look.has(id)) return false; if(seWorkOf(y.g, u)==='look') return true; q.look.delete(id); return false; });
    if(!x){ q.look.clear(); return null; }
    const me = gzMeOf(x.g, u), id = String(x.g.id), key = id+'|'+gzH(x.g, me), M = seMarks(x.g, u), ps = seLeft(x.g, u, M), sg = M.src+ps.join(',');
    let R = SE.run.get(key);
    if(!R || R.sg!==sg){
      R = { key, id, me, sg, ps, out:seOut(x.g, me, M), A:null, gen:null, res:null, fails:0, nulls:0 };
      SE.run.set(key, R);
      if(SE.run.size > 6) SE.run.delete(SE.run.keys().next().value);
    }
    R.g = x.g; R.at = x;
    return R;
  }
  // the next step ('cpu', a request, or null). alone: the older kinds have nothing left; else a game is begun only with credit
  function seNext(job, alone){
    try{ return seStep(job, alone); }
    catch(e){ if(!SE.cur){ SE.off = true; return null; } seFail(SE.cur); return 'cpu'; }
  }
  function seStep(job, alone){
    let R = SE.cur;
    if(R && seWorkOf(R.g, ghMe())!=='look'){ SE.run.delete(R.key); R = SE.cur = null; }          // (settled meanwhile by a kept check, or another account)
    if(!R){
      if(!seReady() || (!alone && SE.cr <= 0)) return null;
      R = SE.cur = sePick(job);
      if(!R){ SE.cr = Math.min(SE.cr, SE_CREDIT / 3); return null; }
      R.alone = alone;
      if(alone || !job.at) job.at = R.at;
      gzStatus(); gzCountLine();
      return 'cpu';
    }
    if(!R.A || !R.A.done){ R.A = sePos(R.g, R.ps, R.A, performance.now() + 8); return 'cpu'; }
    if(!R.gen){
      if(!R.A.ok){ seFail(R); return 'cpu'; }
      R.gen = seGame(R.A.X, R.ps, R.out);
      R.res = R.gen.next();
      return 'cpu';
    }
    if(R.res.done){ seFinish(job, R); return 'cpu'; }
    job.se = R;
    return R.res.value;
  }
  // the engine's answer to the request seNext gave (job.se): as diTake
  function seTake(job, a){
    const R = job.se;
    job.se = null;
    if(!R || SE.cur!==R || !R.gen || !R.res || R.res.done) return;
    if(a && typeof a==='object' && Array.isArray(a.lines) && a.lines.length){
      R.fails = 0; R.nulls = 0;
      gzSpeed(a);
      if(!R.alone) SE.cr -= Number(a.nodes) || 0;
      SE.n[1] += Number(a.nodes) || 0;
      try{ R.res = R.gen.next(a); }catch(e){ seFail(R); return; }
      if(R.res.done) seFinish(job, R);
      return;
    }
    if(a==null && ++R.nulls < 6) return;
    R.nulls = 0;
    if(++R.fails >= 2) seFail(R);
  }
  // the older kinds' nodes: a tenth of them is credit here
  function seCredit(a){ const n = a && typeof a==='object' ? Number(a.nodes) || 0 : 0; SE.n[0] += n; SE.cr = Math.min(SE_CREDIT, SE.cr + n / SE_SHARE); }
  function seFail(R){ SE_FAIL.add(R.id); SE.run.delete(R.key); if(SE.cur===R) SE.cur = null; gzStatus(); }
  function seFinish(job, R){
    SE.run.delete(R.key);
    if(SE.cur===R) SE.cur = null;
    try{ job.found += seStore(R.g, R.out, ghMe()); }catch(e){ seFail(R); return; }      // (a save that fails: the game set aside for another visit)
    if(SE.rq) SE.rq.look.delete(R.id);
    job.games++;
    gzStatus(); gzCountLine(); gzSoon();
  }
  // a look at a game into the store: its record ('s:' + id) and its puzzles ('s:' + fen4 before the move + '|' + your move), one transaction;
  // only this kind's own records and items are ever written or deleted here, attempts never. A record of the same moves, side and rules is
  // added to (a ?? a later review found); any other is replaced, what it gave losing this game first. Nothing changes before all is made
  function seStore(g, out, u){
    const id = out.id, h = gzH(g, out.me), was = SE.G.get(id), keep = was && was.v===SE_V && was.h===h && Array.isArray(was.done) ? was : null, toks = gaToks(g), touched = new Set(), del = new Set();
    const rec = { id:'s:'+id, h, v:SE_V, src:out.src, at:ghoBriefNow(), n:out.n, done:Array.from(new Set((keep ? keep.done : []).concat(out.done))).sort((a, b)=> a - b), k:keep ? (keep.k || []).slice() : [] };
    const add = out.items.map(it=>{
      const G = Object.assign({ id, q:it.q, san:toks[it.q] || '', toks:toks.slice(0, it.q).join(' '), gm:it.gm, pm:it.gm, src:out.src, res:out.res, fl:'', len:toks.length }, gzCardFacts(g, out.me, it.q, u), { u:String(u || '').toLowerCase() });      // pm: the card's board is the one after your ??, its two squares lit
      const p = { f:'s:'+it.f, v:SE_V, kind:'see', fen:it.fen, fen0:it.fen0, line:it.line, best:it.best, ok:it.ok, no:it.no, full:it.full, sc:it.sc, k:it.k, games:[G] }, F = seFacts(p);
      p.lx = [SE_RV, F.L, F.mech];
      return p;
    });
    if(!keep) ((was && was.k) || []).forEach(f=>{
      const it = SE.P.get(f);
      if(!it || !Array.isArray(it.games)) return;
      const games = it.games.filter(G=> String(G.id)!==id);
      if(games.length===it.games.length) return;
      if(!games.length){ SE.P.delete(f); del.add(f); return; }
      SE.P.set(f, Object.assign({}, it, { games }));
      touched.add(f);
    });
    add.forEach(p=>{ gzMergeInto(SE.P, p); touched.add(p.f); del.delete(p.f); if(rec.k.indexOf(p.f) < 0) rec.k.push(p.f); });
    SE.G.set(id, rec);
    GZ_FV++; SE.fv++;
    gzPut({ g:[rec], p:Array.from(touched).map(f=> SE.P.get(f)).filter(Boolean), del:Array.from(del) });
    return add.length;
  }

