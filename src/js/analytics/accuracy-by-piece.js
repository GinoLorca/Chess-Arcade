  // ---- Accuracy by piece (gaPc*, 2026-11-24; the user: "I can see piece accuracy, especially during what phase of the game ...
  // seeing my accuracy with my pawns in the middle game considerably drop"). Your own moves in the window's games with engine
  // scores (gaE: Chess Arcade's review, else Lichess's analysis), by the piece that moved and the phase it was played in
  // (hpfDivide's, from EG; a move's phase is the position before it, as everywhere). A move's accuracy is Lichess's: from how
  // far your winning chances fell (a score past +-1000 counts as a mate does, so mating never costs); a cell is the plain mean
  // of its moves. The piece is the move's own first letter: castling a king move, a promotion and en passant pawn moves. The
  // per-move numbers are part of the engine facts (f.pc, gaEngine), so a review that arrives, is run again or is cleared reads
  // that game again; the card only adds them up. It never starts the engine. ----
  var GA_PC_MIN = 20, GA_PC_COST = 5;        // moves for a cell to count (faint under it, never the weakest); points a costly move lost
  // the rows: the piece's letter, its name, the moves' words ("Pawns in the middlegame are your weakest")
  var GA_PCT = [['P', 'Pawn', 'Pawns'], ['N', 'Knight', 'Knights'], ['B', 'Bishop', 'Bishops'], ['R', 'Rook', 'Rooks'], ['Q', 'Queen', 'Queen moves'],
    ['K', 'King', 'King moves'], ['', 'All moves', 'All moves']];
  var GA_PCP = ['All', 'Open\u00ading', 'Middle\u00adgame', 'End\u00adgame'];        // the columns (a soft hyphen: on a phone)
  function gaPcPiece(san){ const c = String(san || '').charAt(0); return c==='O' || c==='0' || c==='K' ? 5 : c==='Q' ? 4 : c==='R' ? 3 : c==='B' ? 2 : c==='N' ? 1 : 0; }
  // your winning chances (0..100) at a score
  function gaPcWin(s, me){ return hpfWinPct({ type:'cp', value:Math.max(-1000, Math.min(1000, hrMoverScore(s, 'w'))) }, me); }
  // a move's accuracy from the points of winning chances it lost (Lichess's AccuracyPercent)
  function gaPcAcc(w){ return w > 0 ? Math.max(0, Math.min(100, 103.1668100711649*Math.exp(-0.04354415386753951*w) - 3.166924740191411 + 1)) : 100; }
  // a game's facts: each of your scored moves' ply, piece, accuracy and points lost
  function gaPcFacts(ev, toks, me){
    const P = [], T = [], A = [], W = [];
    for(let p = me==='w' ? 1 : 2; p <= toks.length; p += 2){
      if(!ev[p - 1] || !ev[p]) continue;
      const w = Math.max(0, gaPcWin(ev[p - 1], me) - gaPcWin(ev[p], me));
      if(!isFinite(w)) continue;
      P.push(p); T.push(gaPcPiece(toks[p - 1])); A.push(gaPcAcc(w)); W.push(w);
    }
    return { p:new Uint16Array(P), t:new Uint8Array(T), a:new Float32Array(A), w:new Float32Array(W) };
  }
  // where a game's phases begin ([0, middlegame, endgame]), or null until the endgames pass has read it
  function gaPcBounds(f, g){
    const x = EG.get(g.id);
    return x && x.all && x.n===f.n ? hpfBounds({ mid:x.m, end:x.s, N:x.n }) : null;
  }
  function gaPcCol(B, p){ return !B ? 0 : p - 1 < B[1] ? 1 : p - 1 < B[2] ? 2 : 3; }
  // the automatic reviews run here (the switch on, this device able to; a build without them has none of these names)
  function gaPcAutoOn(){ return typeof hraOn==='function' && typeof HRA==='object' && !!HRA && hraOn() && HRA_ON && !HRA.dead && !HRA.paused; }
  // ---- Beside your opponents (gaPo*, 2026-11-25): their moves in the same games, from the same scores (a review, or Lichess's analysis; never a
  // quick score), as the yardstick in Accuracy by piece and in Where does my play drop?. A piece is named as weak only beside theirs, from contested
  // positions: 10 to 90% winning chances for the side to move, not answering a check, 2 minutes or more on its own clock before the move (a game without
  // clocks has none). On the user's 1,687 rapid games the rows of who was losing (rook, knight, bishop) go away there and the king in the endgame stays. ----
  var GA_PO_G = 30, GA_PO_N = 150, GA_PO_GAP = 2, GA_PO_H = 1, GA_PO_Z = 2.5, GA_PO_PH = 60;      // games on each side for their number to show; contested moves a side in each half of the games, points behind overall, in each half, standard errors; games a phase needs
  // the mover's own clock before ply p, centiseconds; null when it isn't known
  function gaPoClk(g, p){
    const C = g.clocks;
    if(!Array.isArray(C) || !C.length || !(g.clock && Number(g.clock.initial) > 0)) return null;
    if(p <= 2) return kmStart(g, p % 2 ? 'w' : 'b').ini;
    return typeof C[p - 3]==='number' ? C[p - 3] : null;
  }
  // a game's other half: f.pc.c (which of your moves were contested), f.po (theirs: ply, piece, accuracy, contested), their moves by move number,
  // their errors and their accuracy (f.ob, f.oa, f.oacc: as yours, gaEngine)
  function gaPoFacts(f, g, e, toks){
    const ev = f.ev, me = f.me, op = me==='w' ? 'b' : 'w';
    const con = (p, X)=>{
      const w = gaPcWin(ev[p - 1], X), k = p > 1 ? toks[p - 2].slice(-1) : '';
      if(!(w >= 10 && w <= 90) || k==='+' || k==='#') return 0;
      const c = gaPoClk(g, p);
      return c!=null && c >= 12000 ? 1 : 0;
    };
    f.pc.c = Uint8Array.from(f.pc.p, p=> con(p, me));
    const o = gaPcFacts(ev, toks, op);
    f.po = { p:o.p, t:o.t, a:o.a, c:Uint8Array.from(o.p, p=> con(p, op)) };
    const bins = [0, 1, 2, 3, 4].map(()=> ({ n:0, loss:0 }));
    let all = 0, sn = 0, sl = 0, blu = 0;
    for(let p = op==='w' ? 1 : 2; p <= f.n; p += 2){
      all++;
      const a = ev[p - 1], b = ev[p];
      if(!a || !b) continue;
      const loss = Math.max(0, hrMoverScore(a, op) - hrMoverScore(b, op) - 15), B = bins[Math.min(4, Math.floor((Math.ceil(p/2) - 1) / 10))];
      B.n++; B.loss += loss; sn++; sl += loss;
      if(loss > 300) blu++;
    }
    f.ob = bins;
    f.oa = { all, n:sn, loss:sl, blu };
    const ra = f.src==='r' && e && Array.isArray(e.a) ? e.a[op==='w' ? 0 : 1] : null;
    f.oacc = f.src==='r' ? (typeof ra==='number' ? ra : null) : sn && sn >= 0.9*all ? hrAccuracy(sl, sn) : null;
  }
  // their accuracy in each phase of a game (gaEngPh's, for the other side); null until the endgames pass has read it
  function gaPoPh(f, g){
    const x = EG.get(g.id);
    if(!f || !f.src || !x || !x.all || x.n!==f.n) return null;
    const k = x.m+'|'+x.s;
    if(f.oph && f.ophk===k) return f.oph;
    const d = { mid:x.m, end:x.s, N:x.n }, op = f.me==='w' ? 'b' : 'w';
    f.oph = (f.src==='r' ? hpfGrade(f.ev, null, d, op) : ojGradeGaps(f.ev, null, d, op)).map(o=> o.acc);
    f.ophk = k;
    return f.oph;
  }
  // the contested moves of the window's scored games, in two halves by date: K.po = { games (with one), q: 18 cells (piece*3 + phase) }; a cell: y, o (yours,
  // theirs) as [older, newer] of { n, s, q (squares) }, gy, go (games), d (points ahead), se, h ([older, newer] points ahead), min (the fewest moves a side has in a half)
  function gaPoModel(K, E){
    const Q = [];
    E.forEach(x=>{
      const f = x.f, B = x.B, Y = f.pc, O = f.po;
      if(!B || !O) return;
      for(let i = 0; i < Y.c.length; i++) if(Y.c[i]){ Q.push(x); return; }
      for(let i = 0; i < O.c.length; i++) if(O.c[i]){ Q.push(x); return; }
    });
    Q.sort((a, b)=> a.e.at - b.e.at);
    const z = ()=> [0, 1].map(()=> ({ n:0, s:0, q:0 })), cells = Array.from({ length:18 }, ()=> ({ y:z(), o:z(), gy:0, go:0 })), half = Math.floor(Q.length / 2);
    Q.forEach((x, i)=>{
      const h = i < half ? 0 : 1, add = (F, w)=>{
        let seen = 0;
        for(let j = 0; j < F.c.length; j++){
          if(!F.c[j]) continue;
          const c = gaPcCol(x.B, F.p[j]);
          if(!c) continue;
          const k = F.t[j]*3 + c - 1, t = cells[k][w][h], a = F.a[j];
          t.n++; t.s += a; t.q += a*a;
          if(!(seen & 1 << k)){ seen |= 1 << k; cells[k]['g'+w]++; }
        }
      };
      add(x.f.pc, 'y'); add(x.f.po, 'o');
    });
    cells.forEach((c, i)=>{
      const sum = (a)=> ({ n:a[0].n + a[1].n, s:a[0].s + a[1].s, q:a[0].q + a[1].q }), m = (u)=> u.n ? u.s / u.n : 0, vr = (u)=> u.n ? Math.max(0, u.q / u.n - m(u)*m(u)) / u.n : 0;
      c.t = Math.floor(i / 3); c.c = i % 3 + 1;
      c.Y = sum(c.y); c.O = sum(c.o);
      c.min = Math.min(c.y[0].n, c.y[1].n, c.o[0].n, c.o[1].n);
      c.my = m(c.Y); c.mo = m(c.O); c.d = c.my - c.mo; c.se = Math.sqrt(vr(c.Y) + vr(c.O));
      c.h = [0, 1].map(k=> m(c.y[k]) - m(c.o[k]));
      c.thick = c.min >= GA_PO_N && c.gy >= GA_PO_G && c.go >= GA_PO_G;
      c.weak = c.thick && c.d <= -GA_PO_GAP + GA_EPS && c.h[0] <= -GA_PO_H + GA_EPS && c.h[1] <= -GA_PO_H + GA_EPS && c.d <= -GA_PO_Z*c.se + GA_EPS;
    });
    K.po = { games:Q.length, q:cells };
  }
  function gaModelPc(md){
    const R = ojRevs(), no = [], E = [], K = md.pc = { wait:md.eunread, ph:egReady(), games:0, nr:0, nl:0, no:0, auto:0, miss:0, weak:[], po:null,
      cells:GA_PCT.map(()=> [0, 1, 2, 3].map(()=> ({ n:0, s:0, g:0, on:0, os:0, og:0 }))) };
    md.W.forEach(e=>{
      const f = gaE(e.g, R);
      if(!f) return;
      if(!f.src){ no.push(e.g); return; }
      K.games++;
      if(f.src==='r') K.nr++; else K.nl++;
      const F = f.pc, n = F ? F.p.length : 0, B = K.ph && n ? gaPcBounds(f, e.g) : null;
      if(K.ph && n && !B) K.miss++;
      E.push({ e, f, B });
      let seen = 0;                                          // the cells this game is in (7 rows x 4 columns: 28 bits)
      for(let i = 0; i < n; i++){
        const t = F.t[i], a = F.a[i], c = gaPcCol(B, F.p[i]);
        let x = K.cells[t][0]; x.n++; x.s += a;
        x = K.cells[6][0]; x.n++; x.s += a;
        seen |= (1 << t*4) | (1 << 24);
        if(c){ x = K.cells[t][c]; x.n++; x.s += a; x = K.cells[6][c]; x.n++; x.s += a; seen |= (1 << t*4 + c) | (1 << 24 + c); }
      }
      for(let i = 0; seen; i++, seen >>>= 1) if(seen & 1) K.cells[i >> 2][i & 3].g++;
      // their moves, the same way (on, os, og)
      const O = f.po, m = O ? O.p.length : 0;
      for(let i = 0; i < m; i++){
        const t = O.t[i], a = O.a[i], c = gaPcCol(B, O.p[i]);
        let x = K.cells[t][0]; x.on++; x.os += a;
        x = K.cells[6][0]; x.on++; x.os += a;
        seen |= (1 << t*4) | (1 << 24);
        if(c){ x = K.cells[t][c]; x.on++; x.os += a; x = K.cells[6][c]; x.on++; x.os += a; seen |= (1 << t*4 + c) | (1 << 24 + c); }
      }
      for(let i = 0; seen; i++, seen >>>= 1) if(seen & 1) K.cells[i >> 2][i & 3].og++;
    });
    if(K.ph) gaPoModel(K, E);
    K.no = no.length;
    if(no.length && gaPcAutoOn()){ const L = new Set(hraTodo().list.map(x=> x.id)); no.forEach(g=>{ if(L.has(String(g.id))) K.auto++; }); }
    const S = { t:'', kind:'fact', bold:false };
    md.say['ga-pc'] = S;
    if(K.wait || !md.W.length) return;
    if(!K.games){ S.t = md.W.length===1 ? 'This game has no review yet.' : 'None of these '+ghoN(md.W.length, 'game')+' has a review yet.'; return; }
    if(!K.ph){ S.t = gaPhRead(md); S.kind = 'wait'; return; }         // the sentence is all a folded card shows (gaRender moves its count in place)
    S.t = gaPcSay(K);
  }
  // the sentence, and K.weak: the cells it names (outlined): those where you are behind your opponents in contested positions by GA_PO_GAP points or more, by
  // GA_PO_H or more in the older and in the newer half of the games, and by GA_PO_Z standard errors; only a cell with GA_PO_N such moves a side in each half
  // can be named. The widest gap first, two at most. Too few moves anywhere: how many more games the first cell needs, and nothing is named
  function gaPcSay(K){
    const Q = K.po.q, N = (n)=> n.toLocaleString('en-US'), P = (v)=> v.toFixed(1)+'%', low = (x)=> GA_PCT[x.t][2].toLowerCase()+' in '+GA_PHW[x.c - 1], G = (n)=> gaPcGames(K, n);
    const T = Q.filter(x=> x.thick), next = Q.filter(x=> !x.thick && x.min > 0).sort((a, b)=> b.min - a.min)[0];
    const more = next ? Math.max(1, Math.ceil(K.po.games * GA_PO_N / next.min) - K.po.games) : 0, about = more > 20 ? Math.ceil(more / 10) * 10 : more;
    const need = next ? (T.length ? ' Next to tell: '+low(next)+', after ' : 'the first to tell ('+low(next)+') needs ')+'about '+N(about)+' more '+(about===1 ? 'game' : 'games')+(T.length ? '' : ' like these')+'.' : '';
    K.weak = [];
    if(!K.po.games) return 'No piece can be named yet beside your opponents: none of these '+G(K.games)+' has a move to compare (a contested position, 2 minutes or more on the clock).';
    if(!T.length) return 'Too few games to name a weak piece beside your opponents ('+G(K.po.games)+'): '+(need || 'no piece yet has contested moves from both of you in both the older and the newer half of them.');
    const W = T.filter(x=> x.weak).sort((a, b)=> a.d - b.d).slice(0, 2);
    K.weak = W;
    if(W.length){
      const a = W[0], b = W[1], nm = (x)=> P(x.my)+' to their '+P(x.mo)+' ('+N(x.Y.n)+' of your moves, '+N(x.O.n)+' of theirs)';
      return gaPcWords(a.t, a.c)+' are your weak spot beside your opponents: '+nm(a)+(b ? '; then '+low(b)+': '+nm(b) : '')+', in contested positions. You trail in both the older and the newer half of these '+G(K.po.games)+'.';
    }
    return 'No piece of yours is clearly behind your opponents\u2019: '+(T.length===18 ? 'all 18 piece-and-phase boxes have' : T.length+' of the 18 piece-and-phase boxes '+(T.length===1 ? 'has' : 'have'))+' enough contested moves in these '+G(K.po.games)+' to tell.'+need;
  }
  // "31 reviewed games", "22 games analyzed on Lichess", "31 reviewed or analyzed games" (the sources the card mixes)
  function gaPcGames(K, n){ return !K.nl ? ghoN(n, 'reviewed game') : !K.nr ? ghoN(n, 'game')+' analyzed on Lichess' : ghoN(n, 'reviewed or analyzed game'); }
  // the other half of that source line, at the end of the one on "Where does my play drop?" (added where the card is registered)
  function gaPcNote(card){
    const p = card && card.id==='ga-acc' ? card.querySelector('.ga-x > .ga-src:last-child') : null;
    if(p) p.appendChild(document.createTextNode(' Here one big mistake drags a game\u2019s number down. Each piece\u2019s accuracy, in its own card, scores each move on its own, so its numbers are usually higher.'));
  }
  // a cell's words: "Pawns in the middlegame", "All moves in the endgame", "Pawns"
  function gaPcWords(t, c){ return GA_PCT[t][2]+(c ? ' in '+GA_PHW[c - 1] : ''); }
  // the card's head: its title and the two views, "Accuracy | How often" (one Tab stop, Left and Right; kept with the folds: gaPfOn)
  function gaPcHead(c){
    const hd = ghEl('div', 'ga-pchd'), sw = ghEl('div', 'toggle-row ghv-chips ga-chips ga-pcsw'), cur = gaPfOn() ? 'f' : 'a';
    sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Show');
    [['a', 'Accuracy'], ['f', 'How often']].forEach(([v, w])=>{
      const b = gaBtn('toggle'+(v===cur ? ' active' : ''), w, 'pcview', 'pcview|'+v);
      b.dataset.val = v;
      b.setAttribute('aria-pressed', v===cur ? 'true' : 'false');
      b.tabIndex = v===cur ? 0 : -1;
      sw.appendChild(b);
    });
    c.insertBefore(hd, c.firstChild);
    hd.appendChild(c.querySelector('.ga-qh'));
    hd.appendChild(sw);
    return c;
  }
  // the other view, drawn in place (the boards under the accuracy close with it)
  GA_ACTS.pcview = (b)=>{
    const v = b.dataset.val==='f' ? 'f' : 'a';
    if(gaPfOn()===(v==='f') || !GA.model) return;
    const top = b.getBoundingClientRect().top;
    GH_UI.gaf = Object.assign({}, GH_UI.gaf || {}, { 'ga-pcf':v==='f' ? 1 : 0 });
    ghSaveFilters();
    GA.pcs = null;
    gaDrawOne(GA.model, 'ga-pc');
    gaDrawPcm();
    const el = document.querySelector('#ga-pc .ga-pcsw [data-val="'+v+'"]');
    if(!el) return;
    try{ el.focus({ preventScroll:true }); }catch(e){}
    // the buttons stay under your finger (the browser may follow what is below the card, whose height changed)
    const keep = ()=>{ const dy = el.isConnected ? el.getBoundingClientRect().top - top : 0; if(Math.abs(dy) > 1) window.scrollBy(0, dy); };
    keep();
    requestAnimationFrame(keep);
  };
  // the table both views fill: a row a piece (drawn in the set in use), a column a phase
  function gaPcTable(label, fill, cls){
    const tb = ghEl('div', 'ga-pct'+(cls ? ' '+cls : '')), role = (el, r)=>{ el.setAttribute('role', r); return el; };
    role(tb, 'table').setAttribute('aria-label', label);
    const head = role(ghEl('div', 'ga-pcr is-head'), 'row');
    head.appendChild(role(ghEl('span', 'ga-pch is-l', 'Piece'), 'columnheader'));
    GA_PCP.forEach(w=> head.appendChild(role(ghEl('span', 'ga-pch', w), 'columnheader')));
    tb.appendChild(head);
    GA_PCT.forEach(([ch, name], t)=>{
      const r = role(ghEl('div', 'ga-pcr'), 'row'), l = role(ghEl('span', 'ga-pcl'), 'rowheader'), ic = ghEl('span', 'ga-pci'+(ch ? '' : ' is-none'));
      r.dataset.t = String(t);
      ic.setAttribute('aria-hidden', 'true');
      if(ch && PIECE_SVG['w'+ch]){ const pw = ghEl('span', 'piece-wrap'); pw.innerHTML = PIECE_SVG['w'+ch]; ic.appendChild(pw); }      // an app constant; a new set repaints it (applyLookPrefs)
      l.appendChild(ic);
      l.appendChild(ghEl('span', '', name));
      r.appendChild(l);
      for(let k = 0; k < 4; k++){ const cell = role(ghEl('span', 'ga-pcc'), 'cell'); fill(cell, t, k); r.appendChild(cell); }
      tb.appendChild(r);
    });
    return tb;
  }
  function gaPcNone(w){ const z = ghEl('span', 'ga-pcz', '\u2013'); z.setAttribute('aria-label', w); z.setAttribute('role', 'img'); return z; }
  function gaDrawPc(md, frag){
    if(gaPfOn()){ gaDrawPf(md, frag); return; }
    const K = md.pc, c = gaPcHead(gaCard('ga-pc', 'Accuracy by piece', 'Engine numbers', true)), wds = 'in '+gaWinWords(md.v);
    if(K.wait){ c.appendChild(ghEl('div', 'ga-num')); gaReading(c, frag, gaRead(md, md.W.length - K.wait)); return; }
    const say = gaSay(c, md.say['ga-pc']), x = gaX(c);
    if(!md.W.length){ frag.appendChild(c); return; }
    if(K.games){
      if(!K.ph) say.classList.add('ga-phr');
      const open = GA.pcs;
      x.appendChild(gaPcTable('Your accuracy by piece and phase', (cell, t, k)=>{
        const x2 = K.cells[t][k];
        if(!x2.n){ cell.appendChild(gaPcNone(k && !K.ph ? 'not read yet' : 'no moves')); return; }
        const v = Math.round(x2.s / x2.n), weak = K.weak.some(w=> w.t===t && w.c===k), o = x2.g >= GA_PO_G && x2.og >= GA_PO_G ? Math.round(x2.os / x2.on) : null,
          b = gaBtn('ga-pcb'+(o!=null ? ' is-o' : '')+(x2.n < GA_PC_MIN ? ' is-thin' : '')+(weak ? ' is-weak' : ''), '', 'pcc', 'pc|'+t+'|'+k);
        b.dataset.t = String(t); b.dataset.c = String(k); b.dataset.n = String(x2.n); b.dataset.v = String(v);
        b.setAttribute('aria-label', gaPcWords(t, k)+': '+v+'%, '+ghoN(x2.n, 'move')+(o!=null ? '; opponents '+o+'%, '+ghoN(x2.on, 'move') : '')+(weak ? ', behind your opponents\u2019 in contested positions' : '')+(x2.n < GA_PC_MIN ? ', fewer than '+GA_PC_MIN : '')+'. Show the costliest'+(weak ? ' of those' : ''));
        b.setAttribute('aria-expanded', open && open.t===t && open.c===k ? 'true' : 'false');
        b.setAttribute('aria-controls', 'ga-pcm');
        b.appendChild(ghEl('span', 'ga-pcv', v+'%'));
        const n = ghEl('span', 'ga-pcn', x2.n.toLocaleString('en-US'));
        n.appendChild(ghEl('span', 'ga-pcw', x2.n===1 ? ' move' : ' moves'));
        b.appendChild(n);
        if(o!=null){
          const q = ghEl('span', 'ga-pcn ga-pfo');
          q.appendChild(ghEl('span', 'ga-pfl', 'opponents '));
          q.appendChild(ghEl('span', 'ga-pfs', 'opp. '));
          q.appendChild(document.createTextNode(o+'% '));
          q.appendChild(ghEl('span', 'ga-nw', 'of '+x2.on.toLocaleString('en-US')));
          b.appendChild(q);
          b.dataset.o = String(o); b.dataset.on = String(x2.on);
        }
        cell.appendChild(b);
      }, K.cells[6][0].og >= GA_PO_G ? 'ga-pft ga-pco' : ''));          // (a phone's narrower first column, as How often has, once their numbers show)
    }
    // coverage: which games have engine scores and from where; the rest as one list, and whether they are on their way
    const cv = ghEl('p', 'ct-vs ga-cov');
    if(K.games){
      const b = gaGo(K.games.toLocaleString('en-US'), { ga:'eng:y' }, 'pc|cov', gaOpenLab(K.games, 'with engine scores', wds)), by = [];
      b.dataset.n = String(K.games);
      cv.appendChild(b);
      if(K.nr) by.push(K.nr.toLocaleString('en-US')+' reviewed by Chess Arcade');
      if(K.nl) by.push(K.nl.toLocaleString('en-US')+' analyzed on Lichess');
      cv.appendChild(document.createTextNode(' of '+ghoN(md.W.length, 'game')+' here '+(K.games===1 ? 'has' : 'have')+' engine scores: '+by.join(', ')+'.'));
    }
    if(K.no){
      if(K.games){
        cv.appendChild(document.createTextNode(' '));
        const b = gaGo(K.no.toLocaleString('en-US'), { ga:'eng:n' }, 'pc|no', gaOpenLab(K.no, 'with no engine scores', wds));
        b.dataset.n = String(K.no);
        cv.appendChild(b);
        cv.appendChild(document.createTextNode(K.no===1 ? ' has none.' : ' have none.'));
      } else if(!K.auto) cv.appendChild(document.createTextNode('Review a game, or have Lichess analyze it, and it counts here.'));
      if(K.auto) cv.appendChild(document.createTextNode((cv.firstChild ? ' ' : '')+(K.auto < K.no ? K.auto.toLocaleString('en-US')+(K.games ? ' of them ' : ' of these games ') : K.no===1 ? 'It ' : 'They ')+'will be reviewed automatically while the app is open.'));
    }
    if(K.miss) cv.appendChild(document.createTextNode(' The phases of '+ghoN(K.miss, 'game')+' can\u2019t be read: those moves count under All only.'));
    if(cv.firstChild) x.appendChild(cv);
    if(K.games) gaSrc(x, 'Accuracy: each move scores 100 if it keeps your winning chances, and about 80 if it drops them 5 points, like 60% to 55%. Each number: your average score with that piece in that phase. '+
      'Under each number: how many of your moves it comes from. Faint: too few moves to trust much. Castling counts as a king move, a promotion as a pawn move. '+
      'Press a number to see your moves there that lost '+GA_PC_COST+' points or more, worst first. Opponents: the same score for their moves in the same games. '+
      'Weak spot: an outlined box, where you trail your opponents in contested positions by too much to be luck. Contested: still undecided, with 10% to 90% winning chances for the player to move. '+
      'Other accuracies: the game review, \u201cWhere does my play drop?\u201d and Lichess score many moves together, so one big mistake drags the whole number down. Here each move is scored on its own, so these numbers are usually higher.');
    frag.appendChild(c);
  }
