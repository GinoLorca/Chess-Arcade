  /* ---- CLAMP data (ck*, 2026-11-30; the user: "clicking loose pieces would reveal not only I have an issue with loose pieces
     but when do I have a loose piece, what is the loose piece ... and all that for the rest of the other letters"). How each
     letter happened, read here from what the records already hold and never written: Made (the move left something the other
     side could use) or Passed up (it skipped a chance of its own), its mechanism, the piece in trouble and the squares in the
     line. From the letter's note (its words and the moves it names, played on the game's boards) and from the board itself; a
     letter marked by hand (no note), from the board alone. The rules: ~/clampdata-work/SPEC.md, a python-chess prototype first
     (proto/classify.py), the same tests written again here on the app's boards (attackersOf, bfSeeSq / bfSeeMove, bfHitVal).
     Board squares: rank*8 + file, as python-chess numbers them. ---- */
  const CK_V = { p:1, n:3, b:3, r:5, q:9, k:100 };
  const CK_PN = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king' };
  const CK_DIRS = { r:[[0, 1], [0, -1], [1, 0], [-1, 0]], b:[[1, 1], [1, -1], [-1, 1], [-1, -1]] };          // (file, rank) steps, python-chess's order
  CK_DIRS.q = CK_DIRS.r.concat(CK_DIRS.b);
  const CK_NONE = { wK:false, wQ:false, bK:false, bQ:false };
  // the mechanisms, each letter's in the order its card lists them (the rules that decide are the ckMech* functions': the first that
  // fits wins, then Other; Can't tell: not even Made or Passed up known)
  const CK_MECH = {
    C:[['mate', 'Mating attack'], ['wins', 'Check that wins material'], ['trade', 'Check that forces a trade'], ['drive', 'Check that drives the king'], ['tempo', 'Check that gains time'], ['spent', 'Wasted check']],
    L:[['hanging', 'Directly hanging piece'], ['later', 'Piece won a move later'], ['moved', 'Guard moved away'], ['removal', 'Removal of the defender'], ['overload', 'Overloaded defender'], ['double', 'Double attack'], ['exchange', 'Exchange miscalculation']],
    A:[['pin', 'Pin'], ['skewer', 'Skewer'], ['disc', 'Discovered attack'], ['line', 'Opened line / x-ray']],
    M:[['trapped', 'Trapped piece'], ['shut', 'Shut in'], ['king', 'King short of squares'], ['short', 'Short of squares']],
    P:[['run', 'Passed pawn pushed'], ['promo', 'Promotion'], ['lost', 'Passed pawn lost'], ['created', 'Passed pawn created'], ['block', 'Blockade']],
  };
  const CK_MADE_ONLY = { spent:1, moved:1, exchange:1 };
  function ckMechName(ch, m){ if(m==='other') return 'Other'; if(m==='cant') return 'Can\u2019t tell'; const x = (CK_MECH[ch] || []).find(y=> y[0]===m); return x ? x[1] : ''; }
  function ckSq(i){ return 'abcdefgh'[i & 7] + ((i >> 3) + 1); }
  function ckSame(a, b){ return !!a && !!b && a.from===b.from && a.to===b.to && (a.promotion || null)===(b.promotion || null); }
  function ckPcEq(a, b){ return !!a && !!b && a.type===b.type && a.color===b.color; }
  function ckIsCap(st, m){ return !!st.board[m.to] || !!m.isEP; }
  function ckRay(sq, d){ const o = []; let f = (sq & 7) + d[0], r = (sq >> 3) + d[1]; while(f >= 0 && f < 8 && r >= 0 && r < 8){ o.push(r*8 + f); f += d[0]; r += d[1]; } return o; }
  function ckGives(st, m){ return pzIsInCheck(pzApplyMoveRaw(st, m), opp(st.turn)); }
  function ckMat(B, c){ let t = 0; for(let i = 0; i < 64; i++){ const p = B[i]; if(p && p.color===c && p.type!=='k') t += CK_V[p.type]; } return t; }
  // python-chess's legal moves in its own order (its first one is what "the first move that does it" means): in check the king's
  // moves first; else every piece's (not pawns') by square from the highest, then castling, pawn captures, pushes, double pushes, en passant
  const CK_PRO = { q:0, r:1, b:2, n:3 };
  function ckLegal(st){
    const L = pzAllLegalMoves(st), chk = pzIsInCheck(st, st.turn);
    const grp = (m)=> m.isCastle ? 2 : m.piece!=='p' ? (chk && m.piece==='k' ? 0 : 1) : m.isEP ? 6 : (m.from & 7)!==(m.to & 7) ? 3 : m.doubleStep ? 5 : 4;
    const key = (m)=>{ const g = grp(m); return [g, g===0 || g===4 || g===5 ? 0 : -m.from, g===2 ? 0 : -m.to, CK_PRO[m.promotion] || 0]; };
    return L.map(m=> [key(m), m]).sort((a, b)=>{ for(let i = 0; i < 4; i++) if(a[0][i]!==b[0][i]) return a[0][i] - b[0][i]; return 0; }).map(x=> x[1]);
  }
  // python-chess's pin: the line through c's king and the slider of the other side that pins the piece on sq to it (null: not pinned)
  function ckPin(B, c, sq){
    const k = findKing(B, c);
    if(k < 0 || k===sq) return null;
    for(const [ts, dirs] of [['rq', CK_DIRS.r], ['bq', CK_DIRS.b]]) for(const d of dirs){
      const ray = ckRay(k, d);
      if(ray.indexOf(sq) < 0) continue;
      const occ = ray.filter(s=> B[s]);
      if(occ[0]!==sq || occ.length < 2) return null;
      const s2 = B[occ[1]];
      return s2.color!==c && ts.indexOf(s2.type) >= 0 ? { k, d } : null;
    }
    return null;
  }
  function ckOnLine(pin, s){ if(s===pin.k) return true; const d = pin.d; return ckRay(pin.k, d).indexOf(s) >= 0 || ckRay(pin.k, [-d[0], -d[1]]).indexOf(s) >= 0; }
  // the guards that can really take back: a pinned guard off its line can't, nor the king when a second attacker hits the square
  function ckRealDef(B, sq){
    const p = B[sq];
    if(!p) return [];
    const nAtt = attackersOf(B, sq, opp(p.color)).length, out = [];
    attackersOf(B, sq, p.color).forEach(d=>{
      if(B[d].type==='k'){ if(nAtt <= 1) out.push(d); return; }
      const pin = ckPin(B, p.color, d);
      if(pin && !ckOnLine(pin, sq)) return;
      out.push(d);
    });
    return out;
  }
  // loose: attacked, and no real guard or a cheaper attacker
  function ckLoose(B, sq){
    const p = B[sq];
    if(!p || p.type==='k') return false;
    const att = attackersOf(B, sq, opp(p.color));
    if(!att.length) return false;
    if(!ckRealDef(B, sq).length) return true;
    return Math.min(...att.map(a=> CK_V[B[a].type])) < CK_V[p.type];
  }
  function ckSeeSide(st, sq, side){ return bfSeeSq({ board:st.board, turn:side, castling:st.castling, epSquare:null }, sq); }
  // each slider's ray, its first two pieces: pin (their king behind), relative pin (worth more behind), skewer (worth more in
  // front, or their king), x-ray (its own piece in front): [kind, slider, front, back], by square from the highest
  function ckAligns(B, color){
    const out = [];
    for(let sq = 63; sq >= 0; sq--){
      const p = B[sq];
      if(!p || !CK_DIRS[p.type] || (color && p.color!==color)) continue;
      CK_DIRS[p.type].forEach(d=>{
        const seen = ckRay(sq, d).filter(s=> B[s]);
        if(seen.length < 2) return;
        const a = seen[0], c = seen[1], pa = B[a], pc = B[c];
        if(pc.color===p.color) return;
        let k;
        if(pa.color===p.color) k = 'x';
        else if(pc.type==='k') k = 'pin';
        else if(CK_V[pc.type] > CK_V[pa.type]) k = 'rpin';
        else if(CK_V[pa.type] > CK_V[pc.type] || pa.type==='k') k = 'skewer';
        else return;
        out.push([k, sq, a, c]);
      });
    }
    return out;
  }
  function ckAk(a){ return a.join(','); }
  function ckPassed(B, sq){
    const p = B[sq];
    if(!p || p.type!=='p') return false;
    const f = sq & 7, r = sq >> 3, step = p.color==='w' ? 1 : -1;
    for(let ff = f - 1; ff <= f + 1; ff++){
      if(ff < 0 || ff > 7) continue;
      for(let rr = r + step; rr >= 0 && rr < 8; rr += step){ const q = B[rr*8 + ff]; if(q && q.type==='p' && q.color!==p.color) return false; }
    }
    return true;
  }
  // its moves (its side to move, no en passant) that land on a square where it isn't loose: how many (one: any at all)
  function ckSafe(B, sq, one){
    const p = B[sq], st = { board:B, turn:p.color, castling:CK_NONE, epSquare:null };
    let n = 0;
    for(const m of pzPseudoMovesFor(st, sq)) if(!ckLoose(pzApplyMoveRaw(st, m).board, m.to)){ n++; if(one) return 1; }
    return n;
  }
  function ckTrapped(B, sq){ const p = B[sq]; return !!p && p.type!=='p' && p.type!=='k' && ckLoose(B, sq) && !ckSafe(B, sq, true); }
  // the board after each move of a line, the board before it first
  function ckBoards(st0, line){ return [st0].concat(line.map(x=> pzApplyMoveRaw(x[1], x[2]))); }
  // a game's boards, every one (its moves through the review's resolver: a bad move ends it): { st:[], mv:[], n, std }
  var CK_G = new Map();
  function ckGame(g){
    const id = String(g.id), was = CK_G.get(id);
    if(was && was.m0===g.moves && was.v0===g.variant && was.f0===g.initialFen) return was;          // (the same moves: nothing to build)
    const mv = (Array.isArray(g.moves) ? g.moves.join(' ') : String(g.moves || '')).trim(), key = mv+'|'+(g.variant || '')+'|'+(g.initialFen || '');
    if(was && was.key===key){ was.m0 = g.moves; was.v0 = g.variant; was.f0 = g.initialFen; return was; }
    const std = ghIsStd(g) && !(typeof g.initialFen==='string' && g.initialFen.trim() && !/^rnbqkbnr\/pppppppp\/8\/8\/8\/8\/PPPPPPPP\/RNBQKBNR w KQkq - 0 1$/.test(g.initialFen.trim()));
    // the CLAMP tab's replay of the game (ctReplay, up to its last marked move) when it has one for these very moves: on from there
    const rp = std ? CT_RP.get(id) : null, toks = mv ? mv.split(/\s+/) : [];
    let st = [pzStartPosition()], ms = [];
    if(rp && rp.states && rp.mvs===mv && !rp.off && rp.std){ st = rp.states.slice(); ms = rp.moves.slice(); }
    if(std) for(let i = ms.length; i < toks.length; i++){
      if(ms.length < i) break;
      let m = null;
      try{ m = rpSanToMove(st[st.length - 1], toks[i]); }catch(e){ m = null; }
      if(!m) break;
      ms.push(m); st.push(pzApplyMoveRaw(st[st.length - 1], m));
    }
    const G = { key, st, mv:ms, n:ms.length, std, kind:new Map(), full:new Map(), m0:g.moves, v0:g.variant, f0:g.initialFen };
    if(CK_G.size > 400) CK_G.clear();
    CK_G.set(id, G);
    return G;
  }
  function ckFind(st, san){
    let m = null;
    try{ m = rpSanToMove(st, san); }catch(e){ m = null; }
    if(m) return { move:m, next:pzApplyMoveRaw(st, m) };
    try{ return hvMvFind(st, san); }catch(e){ return null; }
  }
  // the note's move sequences as lines [[ply, board before, move, on the game]] (hvMvScan's tokens; a sequence that starts where
  // the last side line ended continues it, the book convention hvMvResolve keeps)
  function ckLines(G, text){
    const out = [];
    let prev = null;
    hvMvScan(text).forEach(seq=>{
      const t0 = seq.toks[0].ply;
      const walk = (st, on)=>{
        const res = [];
        for(const tk of seq.toks){
          const f = ckFind(st, tk.san);
          if(!f) break;
          on = on && tk.ply < G.n && ckSame(G.mv[tk.ply], f.move);
          res.push([tk.ply, st, f.move, on]);
          st = f.next;
        }
        return [res, st];
      };
      let got = [], end = null, cont = false;
      const last = out.length ? out[out.length - 1] : null;
      if(prev && prev[0]===t0 && last && !last[last.length - 1][3]){ [got, end] = walk(prev[1], false); cont = got.length > 0; }
      if(!got.length && t0 >= 0 && t0 <= G.n) [got, end] = walk(G.st[t0], true);
      if(!got.length && prev && prev[0]===t0){ [got, end] = walk(prev[1], false); cont = got.length > 0; }
      if(got.length){
        if(cont) out[out.length - 1] = last.concat(got); else out.push(got);
        prev = [got[got.length - 1][0] + 1, end];
      }
    });
    return out;
  }
  const CK_PASS_W = /^\s*(instead\b|also available|better was|it passed|it also passed)|\bpassed (up|on)\b|\bpassing up\b|\bwas (?:the \w+ )?(?:on offer|available)\b|\bwould have (?:won|taken|picked|pinned|skewered|pushed|promoted|checked|forked|hit|run|driven|collected|netted|removed|trapped|been|cleared|opened|lined)\b|\bcould (?:have )?(?:taken|take|won|win|played|play|picked|pick)\b|\bwas stronger\b|\bmissed\b/i;
  const CK_MADE_W = /\b(allowed|allowing|left|leaves|let|lets|walked into|walks into|gave up|gives up|put|opened|stepped|lined|spent|exposed|shutting|still left|freed|set the|moved|drops|dropped|hung|stood)\b/i;
  // Made or Passed up from the note: its first move after the letter's own decides (on the letter's ply: another move in its
  // place = Passed up; from the reply on = Made), else its words. ['made' | 'passed' | '', the line from there, how]
  function ckKindOf(G, p, note, lines){
    const slip = p - 1 < G.n ? G.mv[p - 1] : null;
    for(const ln of lines) for(let i = 0; i < ln.length; i++){
      const x = ln[i], ply = x[0];
      if(ply < p - 1) continue;
      if(ply===p - 1 && slip && ckSame(x[2], slip) && x[3]) continue;
      if(ply===p - 1) return ['passed', ln.slice(i), 'line'];
      if(ply >= p) return ['made', ln.slice(i), 'line'];
    }
    if(note){
      const pw = CK_PASS_W.exec(note), mw = CK_MADE_W.exec(note);
      if(pw && (!mw || pw.index <= mw.index)) return ['passed', [], 'words'];
      if(mw) return ['made', [], 'words'];
    }
    return ['', [], ''];
  }
  function ckGameLine(G, p, n){ const o = []; for(let k = p; k < Math.min(G.n, p + (n || 4)); k++) o.push([k, G.st[k], G.mv[k], true]); return o; }
  // the facts of a line for the side that gains (B): its checks, captures that win, forks, new pins and skewers, discovered
  // attacks, passed pawns pushed / taken / promoted, mate at the end, and what it nets (closed by the recapture the board offers)
  function ckFacts(line, B){
    const F = { net:0, anycap:false, checks:[], mate:false, caps:[], forks:[], pins:[], skewers:[], disc:[], promo:[], push:[], takep:[], kingmoves:0 };
    if(!line.length) return F;
    let end = null;
    line.forEach((x, i)=>{
      const st = x[1], mv = x[2], b = st.board, nb = pzApplyMoveRaw(st, mv);
      end = nb;
      if(st.turn!==B){ if(b[mv.from].type==='k') F.kingmoves++; return; }
      const pt = b[mv.from].type, O = opp(B);
      if(pzIsInCheck(nb, O)) F.checks.push(i);
      const cap = b[mv.to];
      if(cap && cap.color!==B && cap.type!=='k'){
        const rd = ckRealDef(b, mv.to), gain = bfSeeMove(st, mv);
        if(gain >= 1 || !rd.length) F.caps.push({ i, sq:mv.to, pt:cap.type, ndef:rd.length, gain, st, mv });
        if(cap.type==='p' && ckPassed(b, mv.to)) F.takep.push([i, mv.to]);
      }
      if(pt==='p' && mv.promotion) F.promo.push([i, mv.from]);
      else if(pt==='p' && ckPassed(b, mv.from)) F.push.push([i, mv.from]);
      const hv = bfHitVal(nb.board, mv.to, O);
      if(hv.length >= 2 && bfSeeSq(nb, mv.to) < CK_V[nb.board[mv.to].type]) F.forks.push({ i, sq:mv.to, hits:hv });
      const before = ckAligns(b, B), bk = new Set(before.map(ckAk));
      ckAligns(nb.board, B).forEach(al=>{
        if(bk.has(ckAk(al))) return;
        if(al[0]==='pin' || al[0]==='rpin') F.pins.push({ i, al });
        if(al[0]==='skewer' && CK_V[nb.board[al[3]].type] >= 3) F.skewers.push({ i, al });
      });
      before.forEach(al=>{
        if(al[0]!=='x' || al[2]!==mv.from || al[1]===mv.from) return;
        const was = new Set(bfAtts(b, al[1])), hit = bfAtts(nb.board, al[1]).filter(t=> !was.has(t) && nb.board[t] && nb.board[t].color!==B && (nb.board[t].type==='k' || CK_V[nb.board[t].type] >= 3));
        if(hit.length) F.disc.push({ i, slider:al[1], hits:hit });
      });
    });
    if(end && bfMated(end)) F.mate = true;
    const s0 = line[0][1].board;
    F.net = (ckMat(end.board, B) - ckMat(end.board, opp(B))) - (ckMat(s0, B) - ckMat(s0, opp(B)));
    const lx = line[line.length - 1];
    if(ckIsCap(lx[1], lx[2]) && !F.mate) F.net += end.turn!==B ? -bfSeeSq(end, lx[2].to) : bfSeeSq(end, lx[2].to);
    F.anycap = line.some(x=> ckIsCap(x[1], x[2]));
    return F;
  }
  function ckTouch(S, sqs){ return !S.size || sqs.some(s=> S.has(s)); }
  const CK_W = {
    L_FORK:/\bforks?\b|\bforking\b|double attack|\bhit(s|ting)? both\b|\battack(s|ing)? both\b|\btwo (pieces|targets)\b|\bboth the\b/i,
    L_REM:/\b(took|takes|taking|captur\w*|remov\w*|trad\w*|swap\w*|exchang\w*)\s+(off\s+)?(the\s+|its\s+|his\s+|their\s+|a\s+)?(only\s+|last\s+)?(guard|defender|protector)|\bhad (guarded|defended|protected)\b|\b(no longer|stopped) (guard|defend|protect)|\bleft its post\b|\blur(e|ed|es|ing)\b|\bdeflect|\bdrew the\b|\bdragg|\b(guard|defender)\b[^.;]{0,30}\b(left|moved|went|gone|stepped|traded|taken|removed)\b|\bstepp(ed|ing) away from\b|\bmoved away\b/i,
    L_OVER:/overload|both jobs|two jobs|also (had to )?(guard|defend)/i,
    L_EXCH:/\bcheaper\b|\btrades?\b|\bexchange\b|\bswap|\btook back\b|\brecaptur|outnumber|more attackers|two attackers|\btook with\b[^.;]*\binstead of\b|lost on the|capture lost/i,
    L_HANG:/\bloose\b|\bhanging\b|\bhung\b|undefended|unguarded|unprotected|unsupported|no (other )?(defender|guard|protection)|guarded by nothing|en prise|for free|for nothing|with nothing/i,
    L_CHEAP:/cheaper/i, L_ONLY:/cheaper|guarded only by|only (guard|defender)/i,
    C_MATE:/\bmat(e|es|ing)\b|checkmate|#/i,
    C_WIN:/\b(wins?|won|winning|picks? up|picked up|picking up|takes?|took|taking|collects?|nets?|grabs?|forks?|forking|hits? the (queen|rook|knight|bishop))\b/i,
    C_CHASE:/\bchas\w*|\bdriv\w*|\bwalk(ed|s)? (up|out|into the open|forward)\b|\bking hunt|up the board|forc\w* the king|push(es|ing)? the king|\bexposed\b|\bopen king\b|left the king (open|bare|exposed)|stripp|\bshelter|king (out|forward)\b|king away/i,
    C_SPENT:/\bspent\b|\bwasted\b|walked out of|for nothing|took with check instead|only helped|achieved nothing/i,
    C_TRADE:/\btrad(e|es|ed|ing)\b|\bswap/i, C_CHECK:/\bcheck/i,
    A_SKEW:/skewer/i, A_PIN:/\bpin(s|ned|ning)?\b/i,
    A_DISC:/\boff the ([a-h]-file|file|rank|diagonal|line|\w+ (rank|file|diagonal))\b|\bstep(s|ping|ped)? [^.;]{0,20}\boff\b|discover|uncover|unmask|\bstep(s|ping|ped)? off\b|\bmov(es|ing|ed)? off\b|\bcom(es|ing) off\b|out of the way|\bstep(s|ping|ped)? away\b|\bmoving away\b|\bleaving [a-h][1-8] so\b|\bleaving the [a-h]-file\b/i,
    A_LINE:/x-ray|\bthrough\b|\bbehind\b|\blin(ed|es|ing)? up\b|\bbattery\b|\bbears? down\b|\balong the\b|\bdown the\b|\bclear(s|ed|ing)?\b|\bopen(s|ed|ing)? the\b|\bup the [a-h]-file\b|\bon the (same )?(file|rank|diagonal)\b|\bthe [a-h]-file\b|\b[a-h][1-8]-[a-h][1-8]\b|\bdiagonal\b|\branks?\b|\bfiles?\b/i,
    M_TRAP:/\btrapp\w*|no safe square|nowhere to go|no escape|no retreat|no squares?\b|no way out/i,
    M_SHUT:/\bshut\w*|\bblock(ed|s|ing)?\b|\bburied\b|\blocked\b|\bhemmed\b|\bstuck\b|out of play|bad bishop|\bpassive\b/i,
    M_KING:/back rank|\bluft\b|king (had|has) no (square|escape)/i,
    P_CREATE:/becomes? passed|became passed|\bcreat\w*|new passed|made a passed|gets a passed|\bbecomes a passer/i,
    P_PROMO:/promot\w*|=Q|\bqueens\b|carr(y|ies|ied) [^.;]*through|through to/i,
    P_LOST:/\bg(a|i)ve(s)? up\b|\blost\b|\bloses\b|\bdrops?\b|\b(takes?|took|picks? up|picked up|wins?|won|remov\w*|collect\w*)\s+(it|the passed|their passed|his passed|your passed|the passer)|\bloose\b|\boff the board\b/i,
    P_RUN:/\bpush\w*|\brun\w*|\bran\b|\badvanc\w*|\bforward\b|\bgo\b|\bmarch\w*|\bcome\b|\bfre(e|ed|es)\b|\broll\w*|down the board|up the board|\bdrive\b/i,
    P_BLOCK:/blockad\w*|in front of it|\bstop\w*|\bhold\w*|\bheld\b|\bhalt\w*/i,
  };
  function ckMechL(G, p, kind, line, B, F, S, note){
    let caps = F.caps.filter(c=> ckTouch(S, [c.sq]));
    if(!caps.length) caps = F.caps;
    let t = caps.length ? caps[0] : null;
    const V = opp(B), sb = kind==='made' ? G.st[p].board : G.st[p - 1].board;
    let moved = false, fork = false, rem = false, over = false, exch = false, hang = false;
    if(t){
      const sq = t.sq, tb = t.st.board, same = !!sb[sq] && ckPcEq(sb[sq], tb[sq]);
      if(kind==='made'){
        const b0 = G.st[p - 1].board, b1 = G.st[p].board, sl = G.mv[p - 1];
        if(b0[sq] && ckPcEq(b0[sq], b1[sq]) && ckRealDef(b0, sq).indexOf(sl.from) >= 0 && !ckRealDef(b1, sq).length) moved = true;
      }
      fork = F.forks.some(f=> f.i < t.i && f.hits.indexOf(sq) >= 0);
      if(same && ckRealDef(sb, sq).length && !ckRealDef(tb, sq).length) rem = true;
      if(!ckRealDef(tb, sq).length && attackersOf(tb, sq, tb[sq].color).some(d=> tb[d].type!=='k')) rem = true;
      const rd = ckRealDef(tb, sq);
      if(rd.length===1){
        const d = rd[0];
        bfAtts(tb, d).forEach(s=>{
          if(s!==sq && tb[s] && tb[s].color===V && tb[s].type!=='k' && attackersOf(tb, s, B).length){ const r2 = ckRealDef(tb, s); if(r2.length===1 && r2[0]===d && ckSeeSide(t.st, s, B) > 0) over = true; }
        });
      }
      hang = same && attackersOf(sb, sq, B).length > 0 && (ckLoose(sb, sq) || bfSeeSq(kind==='made' ? G.st[p] : G.st[p - 1], sq) >= 1);          // takeable right after the move (loose, or outnumbered)
    }
    if(kind==='made' && p >= 1){ const st0 = G.st[p - 1], sl = G.mv[p - 1]; if(ckIsCap(st0, sl) && bfSeeMove(st0, sl) <= -1) exch = true; }
    if(!t && kind==='made' && S.size){
      const b0 = G.st[p - 1].board, b1 = G.st[p].board, sl = G.mv[p - 1];
      [...S].sort((a, b)=> a - b).forEach(s=>{
        const pc = b1[s];
        if(pc && pc.color===V && pc.type!=='k' && ckPcEq(b0[s], pc) && ckRealDef(b0, s).indexOf(sl.from) >= 0 && !ckRealDef(b1, s).length){ moved = true; t = { sq:s, pt:pc.type }; }
      });
    }
    const W = CK_W;
    let m;
    if(moved) m = 'moved';
    else if(fork || W.L_FORK.test(note)) m = 'double';
    else if(rem || W.L_REM.test(note)) m = 'removal';
    else if(over || W.L_OVER.test(note)) m = 'overload';
    else if(exch || (W.L_EXCH.test(note) && !W.L_CHEAP.test(note))) m = 'exchange';
    else if(hang || (!t && (W.L_HANG.test(note) || W.L_ONLY.test(note)))) m = 'hanging';          // takeable right after the move
    else if(t) m = 'later';          // (2026-11-30 review: not takeable yet; the line wins it a move or two on)
    else m = 'other';
    return [m, t ? t.sq : null, t ? t.pt : null];
  }
  function ckMechC(G, p, kind, line, B, F, S, note){
    const ch = F.checks, W = CK_W, O = opp(B);
    const spent = kind==='made' && ckGives(G.st[p - 1], G.mv[p - 1]);
    let win = false, drive = false, trade = false;
    if(ch.length){
      const fork = F.forks.some(f=> ch.indexOf(f.i) >= 0);
      let skew = false;
      ch.forEach(ci=>{
        const nb = pzApplyMoveRaw(line[ci][1], line[ci][2]).board, to = line[ci][2].to, pt = nb[to].type, ks = findKing(nb, O);
        if(!CK_DIRS[pt] || ks < 0) return;
        const d = [Math.max(-1, Math.min(1, (ks & 7) - (to & 7))), Math.max(-1, Math.min(1, (ks >> 3) - (to >> 3)))];
        const beh = ckRay(ks, d).filter(s=> nb[s]);
        if(beh.length && nb[beh[0]].color===O && CK_V[nb[beh[0]].type] >= 3 && (!attackersOf(nb, beh[0], O).length || CK_V[nb[beh[0]].type] > CK_V[pt])) skew = true;
      });
      win = F.net >= 1 || (fork && F.net >= 0 && line.length <= 2) || (skew && F.net >= 0);
      trade = !win && F.anycap && F.net===0;
      const st = line[ch[0]][1], nb = pzApplyMoveRaw(st, line[ch[0]][2]), reps = pzAllLegalMoves(nb), ks = findKing(nb.board, O);
      drive = ch.length >= 2 || (reps.length > 0 && reps.every(r=> nb.board[r.from].type==='k') && ks >= 0 && !bfMated(nb)
        && (st.castling[O+'K'] || st.castling[O+'Q'] || ((ks >> 3)!==0 && (ks >> 3)!==7)));
    }
    let m;
    if(W.C_MATE.test(note) || F.mate) m = 'mate';
    else if(kind==='made' && (W.C_SPENT.test(note) || (spent && !ch.length))) m = 'spent';
    else if(win) m = 'wins';
    else if(trade || (ch.length && W.C_TRADE.test(note))) m = 'trade';
    else if(drive || W.C_CHASE.test(note)) m = 'drive';
    else if(W.C_WIN.test(note) && ch.length && F.net >= 0 && !F.anycap) m = 'wins';
    else if(ch.length || W.C_CHECK.test(note)) m = 'tempo';
    else m = 'other';
    return [m, null, 'k'];
  }
  function ckMechA(G, p, kind, line, B, F, S, note){
    const pins = F.pins.filter(a=> ckTouch(S, a.al.slice(1))), sk = F.skewers.filter(a=> ckTouch(S, a.al.slice(1))), dc = F.disc.filter(a=> ckTouch(S, [a.slider].concat(a.hits))), W = CK_W;
    let m;
    if(W.A_SKEW.test(note)) m = 'skewer';
    else if(W.A_PIN.test(note)) m = 'pin';
    else if(W.A_DISC.test(note)) m = 'disc';
    else if(sk.length) m = 'skewer';
    else if(pins.length) m = 'pin';
    else if(dc.length) m = 'disc';
    else if(W.A_LINE.test(note)) m = 'line';
    else m = 'other';
    const src = sk.length ? sk : pins;
    return [m, (m==='pin' || m==='skewer') && src.length ? src[0].al[2] : null, null];
  }
  function ckMechM(G, p, kind, line, B, F, S, note){
    const V = opp(B), W = CK_W;
    let tr = null, short = null;
    ckBoards(G.st[p], line).forEach(st=>{
      const bb = st.board;
      for(let s = 63; s >= 0; s--){
        const pc = bb[s];
        if(!pc || pc.color!==V || pc.type==='p' || pc.type==='k' || !ckTouch(S, [s])) continue;
        if(ckTrapped(bb, s)){ if(!tr) tr = s; }
        else if(attackersOf(bb, s, B).length && ckSafe(bb, s) <= 1){ if(!short) short = s; }
      }
    });
    let m;
    if(W.M_TRAP.test(note) || tr) m = 'trapped';
    else if(W.M_SHUT.test(note)) m = 'shut';
    else if(W.M_KING.test(note)) m = 'king';
    else if(short) m = 'short';
    else m = 'other';
    return [m, tr!==null ? tr : short, null];
  }
  function ckMechP(G, p, kind, line, B, F, S, note){
    const W = CK_W;
    let created = false;
    if(kind==='made'){ const b0 = G.st[p - 1].board, b1 = G.st[p].board; created = [...S].some(s=> b1[s] && b1[s].type==='p' && ckPassed(b1, s) && !(ckPcEq(b0[s], b1[s]) && ckPassed(b0, s))); }
    let m;
    if(W.P_CREATE.test(note) || (created && !note)) m = 'created';
    else if(W.P_PROMO.test(note) || F.promo.length) m = 'promo';
    else if(W.P_LOST.test(note) || F.takep.length) m = 'lost';
    else if(W.P_RUN.test(note) || F.push.length) m = 'run';
    else if(W.P_BLOCK.test(note)) m = 'block';
    else m = 'other';
    return [m, null, 'p'];
  }
  const CK_MECHF = { C:ckMechC, L:ckMechL, A:ckMechA, M:ckMechM, P:ckMechP };
  // a hand mark (or a note with neither moves nor words to tell): the board on its squares. Made: after the move the other side
  // can use it there; else Passed up: the mover had a move doing it there before (the first, python-chess's order)
  function ckMadeSig(G, p, ch, S){
    const mover = G.st[p - 1].turn, st = G.st[p], b = st.board, O = opp(mover), F = ckFacts(ckGameLine(G, p), O);
    if(ch==='L'){
      for(let s = 63; s >= 0; s--){ const pc = b[s]; if(pc && pc.color===mover && pc.type!=='k' && S.size && S.has(s) && (ckLoose(b, s) || !ckRealDef(b, s).length)) return true; }
      return F.caps.some(c=> ckTouch(S, [c.sq]));
    }
    if(ch==='C') return pzAllLegalMoves(st).some(m=> ckGives(st, m) && ckTouch(S, [m.from, m.to]));
    if(ch==='A'){ const al = ckAligns(b, O); return al.some(a=> ckTouch(S, a.slice(1))) && !!(F.pins.length || F.skewers.length || F.disc.length || al.some(a=> a[0]!=='x' && ckTouch(S, a.slice(1)))); }
    if(ch==='M') return ckBoards(st, ckGameLine(G, p)).some(x=>{ const bb = x.board; for(let s = 0; s < 64; s++){ const pc = bb[s]; if(pc && ckTouch(S, [s]) && pc.color===mover && pc.type!=='p' && pc.type!=='k' && (ckTrapped(bb, s) || (attackersOf(bb, s, O).length && ckSafe(bb, s) <= 1))) return true; } return false; });
    if(ch==='P'){ for(let s = 0; s < 64; s++){ const pc = b[s]; if(pc && pc.color!==mover && ckTouch(S, [s]) && pc.type==='p' && ckPassed(b, s)) return true; } return F.takep.length > 0; }
    return false;
  }
  function ckPassTest(ch, S, mover){
    return (st, m)=>{
      const b = st.board, nb = pzApplyMoveRaw(st, m);
      if(ch==='C') return ckGives(st, m) && ckTouch(S, [m.from, m.to]);
      if(ch==='L') return ckIsCap(st, m) && ckTouch(S, [m.to]) && bfSeeMove(st, m) >= 2;
      if(ch==='A'){ const was = new Set(ckAligns(b, mover).map(ckAk)); return ckAligns(nb.board, mover).some(a=> !was.has(ckAk(a)) && (a[0]==='pin' || a[0]==='rpin' || a[0]==='skewer') && ckTouch(S, a.slice(1))); }
      if(ch==='P') return b[m.from].type==='p' && ckPassed(b, m.from) && ckTouch(S, [m.from, m.to]);
      if(ch==='M'){ for(let s = 0; s < 64; s++){ const pc = nb.board[s]; if(pc && ckTouch(S, [s]) && pc.color!==mover && ckTrapped(nb.board, s)) return true; } return false; }
      return false;
    };
  }
  function ckBestAlt(G, p, test){ const st = G.st[p - 1], sl = G.mv[p - 1]; for(const m of ckLegal(st)){ if(ckSame(m, sl)) continue; if(test(st, m)) return m; } return null; }
  // passed up, with no review: the passed-up move tried again after the other side's reply (still there and still doing it = left)
  function ckFixBoard(G, p, ch, line, B, tgt){
    if(p + 1 > G.n || !line.length) return 'n';
    const x = line.find(y=> y[1].turn===B), m = x ? x[2] : null;
    if(!m) return 'n';
    const st0 = G.st[p - 1], st2 = G.st[p + 1], b0 = st0.board, b2 = st2.board;
    if(p + 1 < G.n && ckSame(G.mv[p + 1], m)) return 'left';
    const m2 = pzAllLegalMoves(st2).find(y=> ckSame(y, m));
    if(!m2) return 'fixed';
    if(ch==='C') return ckGives(st2, m2) ? 'left' : 'fixed';
    if(ch==='L'){
      if(ckIsCap(st0, m)) return ckIsCap(st2, m2) && bfSeeMove(st2, m2) >= Math.max(1, bfSeeMove(st0, m) - 1) ? 'left' : 'fixed';
      if(tgt!=null) return b2[tgt] && ckPcEq(b2[tgt], b0[tgt]) && ckLoose(b2, tgt) ? 'left' : 'fixed';
      return 'left';
    }
    if(ch==='A'){
      const k0 = new Set(ckAligns(pzApplyMoveRaw(st0, m).board, B).filter(a=> a[0]!=='x').map(ckAk)), a2 = ckAligns(pzApplyMoveRaw(st2, m2).board, B).filter(a=> a[0]!=='x').map(ckAk);
      return a2.some(k=> k0.has(k)) || !k0.size ? 'left' : 'fixed';
    }
    if(ch==='P') return 'left';
    if(ch==='M') return tgt!=null && b2[tgt] && ckTrapped(b2, tgt) ? 'left' : 'fixed';
    return 'n';
  }
  // One letter, read: { kind 'made' | 'passed' | '' (can't tell), how 'line' | 'words' | 'board', mech, tgt (square or null), what
  // (the target's piece), when ('moved': it had just moved there, 'stood': left standing), piece / line (its squares: the piece in
  // trouble, a square in the line), fixB (passed up, the board's reading) }. side: 'mine' | 'theirs'; sqs: its squares ('b5')
  // The readings are kept on the game's boards (ckGame's G, made again when its moves change), per letter: its kind first (ckKind,
  // the card's Made / Passed up: the note's lines, the board only when they say nothing), the rest when asked (ckRead)
  var CK_MEMO = { clear(){ CK_G.forEach(G=>{ G.full.clear(); }); } };          // (a kit clears the full readings to time a first open)
  function ckSqSet(sqs){ return new Set((sqs || []).filter(s=> /^[a-h][1-8]$/.test(s)).map(s=> nbAlgIdx(s))); }
  function ckKey(side, p, ch, sqs, note){ return side+'|'+p+'|'+ch+'|'+(sqs || []).join(',')+'|'+note; }
  function ckKind(g, side, p, ch, note, sqs){
    note = String(note || '');
    const G = ckGame(g), k = ckKey(side, p, ch, sqs, note);
    let x = G.kind.get(k);
    if(x) return x;
    x = { kind:'', how:'', line:[], mover:null };
    if(G.std && p >= 1 && p <= G.n && CK_MECHF[ch]){
      const S = ckSqSet(sqs), lines = note ? ckLines(G, note) : [], mover = G.st[p - 1].turn;
      // a letter on the other side's move (5 of the user's): Made or can't tell, never Passed up (it wasn't that side's chance)
      const me = ghMyColor(g, ghMe())==='white' ? 'w' : 'b', own = (side==='theirs' ? opp(me) : me)===mover;
      let [kind, line, how] = ckKindOf(G, p, note, lines);
      if(kind==='passed' && !own){ kind = ''; line = []; how = ''; }
      if(!kind){
        const ms = ckMadeSig(G, p, ch, S), alt = own ? ckBestAlt(G, p, ckPassTest(ch, S, mover)) : null;
        if(ms){ kind = 'made'; how = 'board'; }
        else if(alt){ kind = 'passed'; how = 'board'; line = [[p - 1, G.st[p - 1], alt, false]]; }
      }
      x = { kind, how, line, mover };
    }
    G.kind.set(k, x);
    return x;
  }
  function ckRead(g, side, p, ch, note, sqs){
    note = String(note || '');
    const G = ckGame(g), key = ckKey(side, p, ch, sqs, note), was = G.full.get(key);
    if(was) return was;
    const K0 = ckKind(g, side, p, ch, note, sqs), S = ckSqSet(sqs);
    const r = { kind:'', how:'', mech:'cant', tgt:null, what:null, when:'', piece:[], line:[], fixB:'' };          // (can't tell: no circle reading, drawn as before)
    if(!K0.kind){ G.full.set(key, r); return r; }
    const kind = K0.kind, how = K0.how, mover = K0.mover, B = kind==='made' ? opp(mover) : mover, V = opp(B);
    let line = K0.line;
    if(kind==='made' && !line.length) line = ckGameLine(G, p);
    if(kind==='passed' && !line.length){ const alt = ckBestAlt(G, p, ckPassTest(ch, S, mover)); if(alt) line = [[p - 1, G.st[p - 1], alt, false]]; }
    const F = ckFacts(line, B), [m, tgt, what] = CK_MECHF[ch](G, p, kind, line, B, F, S, note);
    Object.assign(r, { kind, how, mech:m, tgt, what:ch==='L' ? (tgt!=null ? what : null) : null });
    if(ch==='L' && tgt!=null){ const lm = kind==='made' ? G.mv[p - 1] : p >= 2 ? G.mv[p - 2] : null; r.when = lm && lm.to===tgt ? 'moved' : 'stood'; }
    if(kind==='passed') r.fixB = ckFixBoard(G, p, ch, line, B, tgt);
    // the circles: the piece in trouble (on the board after the move) vs a square in the line
    const bp = G.st[p].board, T = new Set();
    if(tgt!=null) T.add(tgt);
    if(ch==='C'){ const k = findKing(bp, V); if(k >= 0){ T.add(k); F.forks.forEach(f=> f.hits.forEach(s=> T.add(s))); } }
    if(ch==='A'){
      F.pins.concat(F.skewers).forEach(a=>{ T.add(a.al[2]); T.add(a.al[3]); });
      [bp, G.st[p - 1].board].forEach(bb=> ckAligns(bb, B).forEach(a=>{ if(a[0]!=='x' && (S.has(a[1]) || S.has(a[2]) || S.has(a[3]))){ T.add(a[2]); T.add(a[3]); } }));
      F.disc.forEach(a=> a.hits.forEach(s=> T.add(s)));
    }
    if(ch==='P') S.forEach(s=>{ if(bp[s] && bp[s].type==='p' && ckPassed(bp, s)) T.add(s); });
    if(ch==='M') S.forEach(s=>{ if(bp[s] && ckTrapped(bp, s)) T.add(s); });
    if(ch==='L' && tgt==null) S.forEach(s=>{ if(bp[s] && bp[s].color===V && attackersOf(bp, s, B).length) T.add(s); });
    if(![...S].some(s=> T.has(s))){
      const bl = ckBoards(G.st[p], line).map(x=> x.board);
      S.forEach(s=>{ if(bp[s] && bp[s].color===V && bl.some(b2=> ckPcEq(b2[s], bp[s]) && ckLoose(b2, s))) T.add(s); });          // (a guarded piece merely attacked is a square in the line)
    }
    r.piece = [...S].filter(s=> T.has(s) && bp[s]).sort((a, b)=> a - b);
    r.line = [...S].filter(s=> !(T.has(s) && bp[s])).sort((a, b)=> a - b);
    G.full.set(key, r);
    return r;
  }
