  /* ---- Similar openings (sm*, 2026-11-17): the lines in your repertoire whose positions most resemble the one on
     the board, for when a game has left your book, or reached a book position by a road the book doesn't take.
     Repertoire Lab's Similar openings (its lib/similarOpenings.js), rule for rule, over this repertoire (RP, both
     sides' openings). Three kinds of match, closest first, and nothing looser: same (this very position is in a line:
     a transposition, any move order; or one move from one), pawns (every pawn on the same square; a few pieces
     elsewhere), pawn (one pawn not yet pushed as far as the line has it). Material must be the same. Each piece out of
     place costs 1, or 1/2 if it's one move from its square in the line; one gone where the line hasn't sent it yet costs 1
     (the line is behind the board). A pawn pushed further than the line's is no match. Castling counts as one, the
     other side to move as one too. Past SM_MAX_COST nothing is offered. A line's first few moves are left out, where
     every position looks alike, and so is the board's until it's that far in. Each suggestion's move is then tried
     here by a Stockfish of its own (smEngine), so the Engine card's lines carry on: graded as the review grades. ---- */
  const SM_MAX_COST = 3, SM_MAX_COST_PAWN = 2, SM_MIN_PLY = 6, SM_MAX_RANK = 3, SM_MAX_DIFFS = 3;
  const SM_FILES = 'abcdefgh';
  const SM_PIECE = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king' };
  const SM_HOME = { N:[57, 62], B:[58, 61], R:[56, 63], Q:[59], K:[60], n:[1, 6], b:[2, 5], r:[0, 7], q:[3], k:[4] };   // squares in FEN order (a8 = 0)
  const SM_TIER = { same:'Same position', move:'One move away', pawns:'Same pawns', pawn:'One pawn to push' };
  const SM_SAYS = { best:'the best move', excellent:'excellent', good:'good', inaccuracy:'an inaccuracy', mistake:'a mistake', blunder:'a blunder' };
  const SM_START4 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
  var SM = { R:null, idx:null, at:null, list:[], compare:null, checks:new Map(), checkSeq:0, checkT:0 };
  function smSquare(i){ return SM_FILES[i % 8]+(8 - Math.floor(i/8)); }
  function smAtHome(ch, i){ return (SM_HOME[ch] || []).indexOf(i) >= 0; }
  function smParse(key){
    const f = key.split(' '), board = new Array(64).fill(null);
    let i = 0;
    for(const ch of f[0]){ if(ch==='/') continue; if(ch >= '1' && ch <= '8') i += Number(ch); else { board[i] = ch; i++; } }
    return { board, turn:f[1] || 'w', castling:f[2] || '-' };
  }
  function smMaterial(board){
    const n = {};
    board.forEach(p=>{ if(p) n[p] = (n[p] || 0) + 1; });
    return Object.keys(n).sort().map(p=> p+n[p]).join('');
  }
  // every position in the repertoire, once (both sides' openings), grouped by material
  function smIndex(){
    if(!RP || !RP.built) return null;
    if(SM.R===RP && SM.idx) return SM.idx;
    const pos = new Map();
    ['white', 'black'].forEach(c=>{
      const ix = RP.side[c] && RP.side[c].idx;
      if(ix) ix.forEach((hs, key)=>{ const a = pos.get(key); if(a) hs.forEach(h=> a.push(h)); else pos.set(key, hs.slice()); });
    });
    const byMat = new Map();
    pos.forEach((hits, key)=>{
      const p = smParse(key), e = { key, board:p.board, turn:p.turn, hits, minPly:Math.min.apply(null, hits.map(h=> h.ply)) };
      const m = smMaterial(p.board);
      if(byMat.has(m)) byMat.get(m).push(e); else byMat.set(m, [e]);
    });
    SM.R = RP; SM.idx = { pos, byMat }; SM.at = null;
    return SM.idx;
  }
  // can the piece on from reach to in one move on this board (geometry and what stands in the way; no checks)
  function smOneMove(board, from, to){
    const piece = board[from];
    if(!piece || from===to) return false;
    const target = board[to];
    if(target && (target===target.toUpperCase())===(piece===piece.toUpperCase())) return false;
    const fr = Math.floor(from/8), fc = from % 8, tr = Math.floor(to/8), tc = to % 8, dr = tr - fr, dc = tc - fc;
    const t = piece.toLowerCase();
    if(t==='n') return (Math.abs(dr)===1 && Math.abs(dc)===2) || (Math.abs(dr)===2 && Math.abs(dc)===1);
    if(t==='k') return Math.max(Math.abs(dr), Math.abs(dc))===1;
    const straight = dr===0 || dc===0, diagonal = Math.abs(dr)===Math.abs(dc);
    if(t==='r' && !straight) return false;
    if(t==='b' && !diagonal) return false;
    if(t==='q' && !straight && !diagonal) return false;
    if(t==='p') return false;
    const sr = Math.sign(dr), sc = Math.sign(dc);
    for(let r = fr + sr, c = fc + sc; r!==tr || c!==tc; r += sr, c += sc) if(board[r*8 + c]) return false;
    return true;
  }
  // the cheapest pairing of a (squares here) with b (squares in the line), for pieces of one kind: never more than a few
  function smPairUp(a, b, cost){
    if(a.length <= 1) return a.length ? { total:cost(a[0], b[0]), pairs:[[a[0], b[0]]] } : { total:0, pairs:[] };
    let best = null;
    const permute = (rest, chosen)=>{
      if(!rest.length){
        const pairs = a.map((x, i)=> [x, chosen[i]]), total = pairs.reduce((s, xy)=> s + cost(xy[0], xy[1]), 0);
        if(!best || total < best.total) best = { total, pairs };
        return;
      }
      rest.forEach((y, i)=> permute(rest.slice(0, i).concat(rest.slice(i + 1)), chosen.concat([y])));
    };
    permute(b, []);
    return best;
  }
  const SM_CASTLES = [
    { color:'w', side:'short', king:[60, 62], rook:[63, 61] }, { color:'w', side:'long', king:[60, 58], rook:[56, 59] },
    { color:'b', side:'short', king:[4, 6], rook:[7, 5] }, { color:'b', side:'long', king:[4, 2], rook:[0, 3] },
  ];
  // how the board differs from a position in a line: { pawnDiffs, cost, diffs }, or null when it isn't close
  function smCompare(here, line){
    const diffs = [];
    let pawnDiffs = 0, cost = 0;
    for(const white of [true, false]){
      const color = white ? 'w' : 'b';
      for(const t of ['p', 'n', 'b', 'r', 'q', 'k']){
        const ch = white ? t.toUpperCase() : t, a = [], b = [];
        for(let i = 0; i < 64; i++){
          if(here.board[i]===ch && line.board[i]!==ch) a.push(i);
          if(line.board[i]===ch && here.board[i]!==ch) b.push(i);
        }
        if(!a.length) continue;
        if(t==='p'){
          if(a.length > 1 || a[0] % 8 !== b[0] % 8) return null;          // one pawn, on its own file…
          if(white ? a[0] < b[0] : a[0] > b[0]) return null;             // …not yet as far on as in the line
          pawnDiffs++; cost += 0.5;
          diffs.push({ kind:'pawn', color, here:a[0], line:b[0] });
          continue;
        }
        const price = (x, y)=> (smAtHome(ch, y) && !smAtHome(ch, x)) ? 1 : (smOneMove(here.board, x, y) ? 0.5 : 1);
        const pu = smPairUp(a, b, price);
        cost += pu.total;
        pu.pairs.forEach(xy=>{
          const x = xy[0], y = xy[1];
          diffs.push({ kind:'piece', color, type:t, here:x, line:y, near:price(x, y)===0.5, ahead:smAtHome(ch, y) && !smAtHome(ch, x), home:smAtHome(ch, x) });
        });
      }
    }
    if(pawnDiffs > 1) return null;
    // a king and rook that moved as one castling are one difference
    for(const c of SM_CASTLES){
      for(const v of [[c.king[0], c.king[1], c.rook[0], c.rook[1], false], [c.king[1], c.king[0], c.rook[1], c.rook[0], true]]){
        const k = diffs.findIndex(d=> d.kind==='piece' && d.color===c.color && d.type==='k' && d.here===v[0] && d.line===v[1]);
        const r = diffs.findIndex(d=> d.kind==='piece' && d.color===c.color && d.type==='r' && d.here===v[2] && d.line===v[3]);
        if(k < 0 || r < 0) continue;
        const pc = (d)=> (d.near && !d.ahead ? 0.5 : 1);
        cost -= pc(diffs[k]) + pc(diffs[r]) - 1;
        const castle = { kind:'castle', color:c.color, side:c.side, castledHere:v[4] };
        diffs.splice(Math.max(k, r), 1);
        diffs.splice(Math.min(k, r), 1, castle);
      }
    }
    if(here.turn!==line.turn){ cost += 1; diffs.push({ kind:'turn', here:here.turn, line:line.turn }); }
    return { pawnDiffs, cost, diffs };
  }
  function smSide(c){ return c==='w' ? 'White' : 'Black'; }
  function smDescribe(d){
    if(d.kind==='pawn') return smSide(d.color)+'’s '+SM_FILES[d.here % 8]+'-pawn is still on '+smSquare(d.here)+' (the line has it on '+smSquare(d.line)+')';
    if(d.kind==='piece'){
      const pc = smSide(d.color)+'’s '+SM_PIECE[d.type], near = d.near ? ', one move away' : '';
      if(d.ahead) return pc+' is already on '+smSquare(d.here)+' (still on '+smSquare(d.line)+' in the line)';
      if(d.home) return pc+' is still on '+smSquare(d.here)+' (the line has it on '+smSquare(d.line)+near+')';
      return pc+' is on '+smSquare(d.here)+' (the line has it on '+smSquare(d.line)+near+')';
    }
    if(d.kind==='castle') return d.castledHere ? smSide(d.color)+' has castled '+d.side+' here (not yet in the line)'
      : smSide(d.color)+' hasn’t castled yet here (the line castles '+d.side+')';
    if(d.kind==='turn') return smSide(d.here)+' to move here ('+smSide(d.line)+' in the line)';
    return '';
  }
  // "after 5…Nf6": where a line is at that position
  function smAfter(l, ply){
    if(ply <= 0) return 'at the start';
    const a = ply + (l.off || 0), san = String(l.moves[ply - 1]).replace(/[+#!?]+$/, '');
    return 'after '+(a % 2 ? Math.ceil(a/2)+'.' : (a/2)+'…')+san;
  }
  // the next move played from here, labelled from where the board is: "5.d4", "5…Nf6"
  function smMoveLabel(node, san){
    const a = node.ply + (node.off || 0);
    return (a % 2 ? Math.ceil(a/2)+'…' : (a/2 + 1)+'.')+san;
  }
  // the line's next moves from its position, most-played first, and whether each can be played on the board
  function smNext(hits, state){
    const count = new Map();
    hits.forEach(h=>{ const s = h.l.moves[h.ply]; if(s){ const k = s.replace(/[+#!?]+$/, ''); count.set(k, (count.get(k) || 0) + 1); } });
    return [...count.entries()].sort((a, b)=> b[1] - a[1]).slice(0, 3).map(e=>{
      const mv = state ? rpSanToMove(state, e[0]) : null;
      return { san: mv ? pzMoveToSAN(state, mv, pzApplyMoveRaw(state, mv)) : e[0], raw:e[0], lines:e[1], legal:!!mv, mv };
    });
  }
  // up to three suggestions for the review's position, each from a line of its own, closest first
  function smFind(node, opts){
    const I = smIndex();
    if(!I || !node || !node.state) return [];
    const key = rpKey(node.state), here = smParse(key), state = node.state;
    const early = opts.gamePly!=null && opts.gamePly < SM_MIN_PLY, found = [];
    const exact = I.pos.get(key);
    if(exact){
      found.push({ entry:{ key, board:here.board, turn:here.turn, hits:exact, minPly:Math.min.apply(null, exact.map(h=> h.ply)) }, tier:'same', cost:0, diffs:[] });
    } else {
      // one move away: a move from here that lands in a line (never a guess)
      pzAllLegalMoves(state).forEach(mv=>{
        const nx = pzApplyMoveRaw(state, mv), to = rpKey(nx), hits = I.pos.get(to);
        if(!hits) return;
        const p = smParse(to), san = pzMoveToSAN(state, mv, nx);
        found.push({ entry:{ key:to, board:p.board, turn:p.turn, hits, minPly:Math.min.apply(null, hits.map(h=> h.ply)), st:nx }, tier:'move', cost:0.5, diffs:[],
          via:{ san, label:smMoveLabel(node, san), lines:hits.length, mv } });
      });
    }
    if(!early){
      (I.byMat.get(smMaterial(here.board)) || []).forEach(e=>{
        if(e.key===key || e.minPly < SM_MIN_PLY) return;
        const c = smCompare(here, e);
        if(!c) return;
        if(c.diffs.filter(d=> d.ahead).length > 1) return;                       // the line is a stage behind
        if(c.diffs.filter(d=> d.kind!=='turn').length > SM_MAX_DIFFS) return;    // not "almost" any more
        const tier = c.pawnDiffs ? 'pawn' : (c.cost===0 ? 'same' : 'pawns');
        if(c.pawnDiffs ? c.cost > SM_MAX_COST_PAWN + 1 : c.cost > SM_MAX_COST) return;
        if(found.some(f=> f.entry.key===e.key)) return;
        found.push({ entry:e, tier, cost:c.cost, diffs:c.diffs });
      });
    }
    // this very position first, then one move away, then by closeness: a line with something to say ahead of one without
    found.forEach(f=>{
      f.next = f.via ? [{ san:f.via.san, lines:f.via.lines, legal:true, mv:f.via.mv }] : smNext(f.entry.hits, state);
      const own = !opts.side || f.entry.hits.some(h=> h.o.color===opts.side);
      const goesOn = f.via || f.entry.hits.some(h=> h.l.moves[h.ply]);
      f.rank = (f.tier==='same' && !f.diffs.length ? -2 : 0) + (f.tier==='move' ? -1 : 0) + f.cost
        + (goesOn ? 0 : 0.5) + (f.next.some(m=> m.legal) ? 0 : 0.5) + (own ? 0 : 1);
    });
    found.sort((a, b)=> a.rank - b.rank || (b.entry.minPly - a.entry.minPly));
    const shown = new Set(), out = [];
    for(const f of found){
      if(out.length >= 3 || f.rank > SM_MAX_RANK) break;
      const ls = f.entry.hits.map(h=> h.l);
      if(ls.some(l=> shown.has(l))) continue;
      ls.forEach(l=> shown.add(l));
      // named by the line from the side being played, going on with the most-played move, the shortest of those
      const lineNext = smNext(f.entry.hits, f.via ? f.entry.st : state);
      const mine = (h)=> (opts.side && h.o.color===opts.side ? 0 : 1);
      const pick = f.entry.hits.slice()
        .filter(h=> !lineNext.length || String(h.l.moves[h.ply] || '').replace(/[+#!?]+$/, '')===lineNext[0].raw)
        .sort((a, b)=> mine(a) - mine(b) || a.l.moves.length - b.l.moves.length)[0] || f.entry.hits[0];
      out.push({ tier:f.tier, key:f.entry.key, o:pick.o, c:pick.c, l:pick.l, ply:pick.ply, after:smAfter(pick.l, pick.ply),
        cost:f.cost, diffs:f.diffs, lines:new Set(ls.map(l=> l.id)).size, next:f.next, via:f.via || null, then:f.via ? lineNext : [] });
    }
    return out;
  }

  // ---- the Stockfish check: a Stockfish of its own, while the tab is on screen ----
  var SM_ENG = null;
  function smEngine(){
    if(SM_ENG) return SM_ENG;
    let w;
    try{ w = new Worker(hvSfUrl()); }catch(e){ return null; }
    const E = { w, q:[], cur:null, dead:false };
    E.ready = new Promise((res, rej)=>{ E.ok = res; E.t = setTimeout(()=> rej(new Error('slow')), 90000); });
    E.ready.catch(()=>{});
    w.onmessage = (e)=>{
      const line = String(e.data);
      if(line==='uciok'){ w.postMessage('isready'); return; }
      if(line==='readyok'){ if(E.ok){ clearTimeout(E.t); E.ok(); E.ok = null; } return; }
      const J = E.cur;
      if(!J) return;
      if(line.indexOf('info ')===0 && line.indexOf(' score ')>=0){
        const mp = / multipv (\d+)/.exec(line);
        if(mp && mp[1]!=='1') return;
        const sc = / score (cp|mate) (-?\d+)/.exec(line);
        if(sc) J.score = sc[1]==='mate' ? (Number(sc[2]) > 0 ? 1000 : -1000) : Number(sc[2]);
        return;
      }
      if(line.indexOf('bestmove')===0){ E.cur = null; J.res(J.score); smEngNext(E); }
    };
    w.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} if(SM_ENG===E) smEngQuit(); };
    w.postMessage('uci');
    SM_ENG = E;
    return E;
  }
  function smEngNext(E){
    if(E.dead || E.cur || !E.q.length) return;
    E.cur = E.q.shift();
    hraNudge();
    E.w.postMessage('position fen '+E.cur.fen);
    E.w.postMessage('go depth 14');
  }
  // the score of a position for the side to move (a mate as 1000, as the review counts one)
  function smScore(E, fen){
    return E.ready.then(()=> new Promise((res, rej)=>{
      if(E.dead){ rej(new Error('quit')); return; }
      E.q.push({ fen, res, rej, score:0 });
      smEngNext(E);
    }));
  }
  function smEngQuit(){
    const E = SM_ENG;
    SM_ENG = null;
    if(!E) return;
    E.dead = true;
    try{ E.w.postMessage('quit'); E.w.terminate(); }catch(e){}
    if(E.cur) try{ E.cur.rej(new Error('quit')); }catch(e){}
    E.q.splice(0).forEach(j=>{ try{ j.rej(new Error('quit')); }catch(e){} });
  }
  function smGrade(loss){ return loss <= 10 ? 'best' : loss <= 30 ? 'excellent' : loss <= 60 ? 'good' : loss <= 100 ? 'inaccuracy' : loss <= 300 ? 'mistake' : 'blunder'; }
  // each move played here, graded as the review grades a move: its score against the position's own, the mover's side
  async function smCheck(key, node, moves){
    const my = ++SM.checkSeq, E = smEngine();
    if(!E){ SM.checks.set(key, { failed:true, moves:{} }); smRender(); return; }
    E.q.splice(0).forEach(j=>{ try{ j.rej(new Error('dropped')); }catch(e){} });
    if(E.cur) try{ E.w.postMessage('stop'); }catch(e){}          // an earlier position's search: its answer is dropped
    let late = 0;
    const out = {};
    const run = (async ()=>{
      const best = await smScore(E, node.fen);
      for(const m of moves){
        if(my!==SM.checkSeq) return false;
        const after = pzApplyMoveRaw(node.state, m.mv);
        let mine;
        if(!pzAllLegalMoves(after).length) mine = pzIsInCheck(after, after.turn) ? 1000 : 0;
        else mine = -(await smScore(E, pzStateToFEN(after, node.ply + 1)));
        const loss = Math.max(0, best - mine);
        out[m.san] = { loss, grade:smGrade(loss) };
      }
      return true;
    })();
    const r = await Promise.race([run, new Promise(res=>{ late = setTimeout(()=> res('late'), 30000); })]).catch(()=> null);
    clearTimeout(late);
    if(my!==SM.checkSeq) return;
    if(r==='late') smEngQuit();                  // stuck: a fresh engine next time
    SM.checks.set(key, r===true ? { moves:out, failed:false } : { moves:{}, failed:true });
    if(SM.checks.size > 60) SM.checks.delete(SM.checks.keys().next().value);
    smRender();
  }

  // ---- the panel ----
  function smEl(tag, cls, text){ return hvEl(tag, cls, text); }
  function smMoveBtn(m){
    const b = smEl(m.legal ? 'button' : 'span', 'sm-move'+(m.legal ? '' : ' off'), m.label || m.san);
    if(m.legal){ b.type = 'button'; b.title = 'Play it on the board'; b._mv = m.mv; }
    else b.title = 'Can’t be played in this position';
    return b;
  }
  function smBoard(key, flip, marks){
    const st = hvStateFromFen(key+' 0 1'), box = smEl('div', 'plaque-board');
    box.setAttribute('aria-hidden', 'true');
    spBuildThumb(box, st.board, flip);
    [...box.children].forEach((sq, i)=>{
      const r = flip ? Math.floor(i/8) : 7 - Math.floor(i/8), c = flip ? 7 - (i % 8) : i % 8;
      if(marks.has((7 - r)*8 + c)) sq.classList.add('sm-diff');          // FEN order: a8 = 0
    });
    return box;
  }
  function smDiffSquares(a, b){
    const A = smParse(a).board, B = smParse(b).board, out = new Set();
    for(let i = 0; i < 64; i++) if(A[i]!==B[i]) out.add(i);
    return out;
  }
  function smCheckRow(san, ck){
    if(!san) return null;
    const row = smEl('div', 'sm-check');
    if(!ck){ row.textContent = 'Checking '+san+' with Stockfish…'; return row; }
    const got = ck.moves[san];
    if(!got){ if(!ck.failed) return null; row.textContent = 'Stockfish couldn’t check '+san+' just now.'; return row; }
    const b = HR_BY_ID[got.grade];
    const dot = smEl('span', 'sm-grade', b ? b.symbol || '•' : '');
    if(b) dot.style.background = b.color;
    dot.setAttribute('aria-hidden', 'true');
    const t = smEl('span', '');
    t.append('Stockfish here: ', smEl('strong', '', san), ' is '+SM_SAYS[got.grade]+(got.loss > 10 ? ' ('+(got.loss/100).toFixed(2)+' short of its best)' : ''));
    row.append(dot, t);
    return row;
  }
  // whose lines these are: Repertoire Lab's Game Review names them (RP.label on the card, RP.whose in a sentence); here, yours
  function smWhose(){ return RP && RP.whose ? RP.whose : 'your repertoire'; }
  function smRender(){
    const pane = document.getElementById('hv-pane-similar'), S = HV_STATE;
    if(!pane) return;
    if(!S || !hvPaneShown('similar')){ clearTimeout(SM.checkT); smEngQuit(); return; }
    const node = S.cur, head = smEl('div', 'sm-head');
    head.appendChild(smEl('span', '', 'Similar openings'));
    if(RP && RP.label) head.appendChild(smEl('span', 'sm-whose', RP.label));
    const kids = [head], say = (t)=> kids.push(smEl('p', 'sm-empty', t));
    const fromStart = !!(S.root && S.root.fen4===SM_START4), gamePly = fromStart ? node.ply : null;
    let list = [];
    if(!RP) say('Connect Repertoire Lab in Settings: the lines in your repertoire that a position resembles show here.');
    else if(!S.std) say('Similar openings work for standard chess games only.');
    else if(!RP.built){ say('Reading your repertoire…'); const R = RP; rpBuild().then(ok=>{ if(ok && RP===R) smRender(); }); }
    else if(fromStart && node.ply===0) say('Play some moves: the lines in '+smWhose()+' that the position resembles show here.');
    else {
      if(!SM.at || SM.at.R!==RP || SM.at.key!==node.fen4) SM.at = { R:RP, key:node.fen4, list:smFind(node, { gamePly, side:S.me || null }) };
      list = SM.at.list;
      if(!list.length) say(fromStart && node.ply < SM_MIN_PLY ? 'A few moves in, every opening looks alike: play on and the closest lines show here.'
        : 'Nothing in '+smWhose()+' is close to this position.');
    }
    // Stockfish's word on each suggestion's move here (up to three)
    const sans = [], movesToCheck = [];
    list.forEach(sg=>{ const m = sg.via || sg.next.find(x=> x.legal); if(m && sans.indexOf(m.san)<0 && sans.length < 3){ sans.push(m.san); movesToCheck.push({ san:m.san, mv:m.mv }); } });
    const ckey = sans.length ? node.fen4+'|'+sans.join(' ') : null, ck = ckey ? SM.checks.get(ckey) : null;
    if(ckey && !ck && SM.pending!==ckey){
      SM.pending = ckey;
      clearTimeout(SM.checkT);
      SM.checkT = setTimeout(()=>{ if(HV_STATE && HV_STATE.cur===node && hvPaneShown('similar')) smCheck(ckey, node, movesToCheck).finally(()=>{ if(SM.pending===ckey) SM.pending = null; }); else SM.pending = null; }, 500);
    }
    list.forEach(sg=>{
      const it = smEl('div', 'sm-item tier-'+sg.tier), top = smEl('div', 'sm-top');
      top.append(smEl('span', 'sm-tier', SM_TIER[sg.tier]), smEl('span', 'sm-after', sg.after));
      const name = smEl('div', 'sm-name');
      const side = sg.o.color==='white' || sg.o.color==='black' ? ', as '+sg.o.color.charAt(0).toUpperCase()+sg.o.color.slice(1) : '';
      name.append(smEl('strong', '', sg.o.name), ' — '+sg.l.name+' ', smEl('span', 'sm-where', '('+sg.c.name+side+')'+(sg.lines > 1 ? ' · in '+sg.lines+' lines' : '')));
      it.append(top, name);
      if(sg.via){
        const v = smEl('div', 'sm-via');
        v.append(smMoveBtn({ san:sg.via.san, label:sg.via.label, legal:true, mv:sg.via.mv }), ' reaches it'+(sg.then.length ? ', and the line goes on '+sg.then.map(m=> m.san).join(' or ') : '')+'.');
        it.appendChild(v);
      }
      if(sg.diffs.length){
        const ul = smEl('ul', 'sm-diffs');
        sg.diffs.forEach(d=> ul.appendChild(smEl('li', '', smDescribe(d))));
        it.appendChild(ul);
      }
      if(!sg.via){
        const nx = smEl('div', 'sm-next');
        if(sg.next.length){ nx.append('The line goes on '); sg.next.forEach((m, i)=>{ if(i) nx.append(' or '); nx.appendChild(smMoveBtn(m)); }); }
        else nx.textContent = 'The line ends here.';
        it.appendChild(nx);
      }
      const checked = sg.via ? sg.via.san : (sg.next.find(m=> m.legal) || {}).san;
      const cr = smCheckRow(checked, ck);
      if(cr) it.appendChild(cr);
      const acts = smEl('div', 'sm-acts'), cmp = smEl('button', 'btn-link', SM.compare===sg.key ? 'Hide boards' : 'Compare boards');
      cmp.type = 'button'; cmp.dataset.cmp = sg.key;
      acts.appendChild(cmp);
      if(sg.l.id && sg.l.openingId && sg.l.chapterId){
        const learn = smEl('a', 'btn-link', 'Learn'), pr = smEl('a', 'btn-link', 'Practice');
        learn.target = pr.target = '_blank'; learn.rel = pr.rel = 'noopener';
        rlLineLinks(sg.l, learn, pr);
        acts.append(smEl('span', 'sm-rl', 'In Repertoire Lab:'), learn, pr);
      }
      it.appendChild(acts);
      if(SM.compare===sg.key){
        const fl = !!S.flipped, marks = smDiffSquares(node.fen4, sg.key), wrap = smEl('div', 'sm-compare');
        [[node.fen4, 'This board'], [sg.key, 'The line, '+sg.after]].forEach(x=>{
          const fig = smEl('figure', '');
          fig.append(smBoard(x[0], fl, marks), smEl('figcaption', '', x[1]));
          wrap.appendChild(fig);
        });
        it.appendChild(wrap);
      }
      kids.push(it);
    });
    const fa = document.activeElement, focusCmp = fa && pane.contains(fa) && fa.dataset ? fa.dataset.cmp : null;
    pane.replaceChildren.apply(pane, kids);
    if(focusCmp){ const b = pane.querySelector('[data-cmp="'+focusCmp+'"]'); if(b) try{ b.focus({ preventScroll:true }); }catch(e){} }
  }
  document.getElementById('hv-pane-similar').addEventListener('click', (e)=>{
    const S = HV_STATE;
    if(!S) return;
    const mv = e.target.closest('.sm-move');
    if(mv && mv._mv){
      const n = hvPlay(S.cur, mv._mv);
      if(n){ hvGoNode(n, { sound:true }); hvRevealBoard(); }
      return;
    }
    const cmp = e.target.closest('[data-cmp]');
    if(cmp){ SM.compare = SM.compare===cmp.dataset.cmp ? null : cmp.dataset.cmp; smRender(); }
  });
  hvOnNode(()=>{ if(hvPaneShown('similar')) smRender(); });
  hvOnPane((name)=>{ if(name==='similar') smRender(); else if(!hvPaneShown('similar')) smRender(); });
  // a repertoire read, refreshed, toggled or signed out: the tab comes or goes, the lines follow
  rpOnChange(()=>{ SM.R = null; SM.idx = null; SM.at = null; if(HV_STATE){ hvSyncTabs(); smRender(); } });
  /* ---- end of Similar openings ---- */

  // Every drill's "how to annotate this board" hint row (.anno-hint) gets a
  // small collapse toggle -- one shared, persisted preference across all of
  // them, since they're all the same control (right-click-drag/hold-key
  // legend) repeated per drill, not independent settings. A couple of these
  // rows (Puzzles, Play Online) lead with a LIVE status span (current move
  // prompt, updated during play) rather than pure instructions -- data-dynamic
  // on those marks that first span to stay visible even when collapsed.
