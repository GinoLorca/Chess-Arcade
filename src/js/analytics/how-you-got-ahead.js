  /* ---- How you got ahead (gaAh*, 2026-11-25; the user: "Obtaining an advantage isn't the same as creating one", "helps give better
     context on why I have an advantage, or why I'm given an advantage"): the other half of this card, the same games and the same base
     as "Score once up by 3". Rules: ~/ahead-work/spec.md, section FINAL. Up by 3 = 3 pawns or more for two positions in a row; a new time
     starts once it fell under 1.5. The climb: from the last position at +0.5 or less to the first one up by 3. Their move: their biggest
     move in it that cost 15 points of winning chances or more and that the next move kept (it cost under 10), else their last such move.
     The kinds, tested in this order: o out of the opening (the first time; no such move, and ahead by 1.5 where the middlegame began and
     not level again before +3, or +3 before it began), b bit by bit (no such move), then from this device's check of the moment (ahc*):
     c combination, t their clock, p under pressure, g a gift. 'u': not checked yet (or 'w': the phases not read yet). Quick scores count in
     the shares only: the boards and the review's line come from reviews and Lichess's analysis. ---- */
  var GA_AH_UP = 300, GA_AH_OUT = 150, GA_AH_LV = 50, GA_AH_D = 15, GA_AH_KEPT = 10, GA_AH_NB = 3, GA_AH_KS = ['o', 'c', 'p', 'g', 't', 'b'];
  // [the row, the words for you, ... for your opponents (when they differ)]
  var GA_AH_ROW = { o:['Built in the opening', 'built in the opening'], c:['Combination', 'a combination'], p:['Under pressure', 'they were under pressure', 'you were under pressure'],
    g:['A gift', 'a gift'], t:['Time trouble', 'their time trouble', 'your time trouble'], b:['Bit by bit', 'bit by bit'] };
  function gaAhW(k, theirs){ const R = GA_AH_ROW[k]; return theirs && R[2] ? R[2] : R[1]; }
  // their move in the climb b..p (their moves: from the positions of the other parity than odd), -1: none
  function gaAhJ(W, b, p, odd){
    let last = -1, kj = -1, kd = -1;
    for(let k = b; k < p; k++){
      if((k & 1)===odd) continue;
      const d = W[k + 1] - W[k];
      if(!(d >= GA_AH_D)) continue;
      last = k;
      if((k + 2 >= W.length || W[k + 1] - W[k + 2] < GA_AH_KEPT) && d >= kd){ kd = d; kj = k; }
    }
    return kj >= 0 ? kj : last;
  }
  // every time c was up by 3 (s: gevOf's scores, n plies; odd: the parity of the positions where c is to move; first: the first only):
  // [{ i, p, q, b, j, S }] (S: the scores from c's side, centipawns held to +-1500)
  function gaAhTimes(s, n, c, odd, first){
    const S = new Array(n + 1), out = [];
    for(let p = 0; p <= n; p++) S[p] = gevCp(s[p], c);
    let p = 0, prev = 0, W = null;
    while(p < n){
      if(S[p] >= GA_AH_UP && S[p + 1] >= GA_AH_UP){
        let q = p, b = p;
        while(q + 1 <= n && S[q + 1] >= GA_AH_OUT) q++;
        while(b > prev && S[b] > GA_AH_LV) b--;
        if(!W) W = new Array(n + 1);
        for(let k = b; k <= p + 1; k++) if(W[k]===undefined) W[k] = gevWin(s[k], c);
        out.push({ i:out.length, p, q, b, j:gaAhJ(W, b, p, odd), S });
        if(first) break;
        prev = p = q + 1;
      } else p++;
    }
    return out;
  }
  // where the middlegame began (the phase bar's rule, read by the endgames pass); straight into an endgame: there; never: Infinity;
  // undefined: not read yet; null: it can't be known
  function gaAhMid(g, n, x){
    if(!x) return rpCounted(g) ? undefined : null;
    if(!x.all || x.n!==n) return null;
    return x.m >= 0 ? x.m : x.s >= 0 ? x.s : Infinity;
  }
  // the first time alone, from gaWySide's `up` (the first of two positions in a row at +3): no array of the whole game (the card's model reads
  // every game: only the climb's own positions are read)
  function gaAhFirst(s, n, c, odd, up){
    if(!(up >= 0)) return null;
    let b = up;
    while(b > 0 && gevCp(s[b], c) > GA_AH_LV) b--;
    const W = new Array(n + 1);
    for(let k = b; k <= up + 1; k++) W[k] = gevWin(s[k], c);
    return { i:0, p:up, b, j:gaAhJ(W, b, up, odd), S:null, s, c, n };
  }
  // ahead out of the opening, the user's own words: +3 before the middlegame, or 1.5 there and not level again before +3
  function gaAhOpen(t, m){ return t.p <= m || (m <= (t.S ? t.S.length - 1 : t.n) && (t.S ? t.S[m] : gevCp(t.s[m], t.c)) >= GA_AH_OUT && t.b < m); }
  // a game's first times, kept with its facts (gaWyOf's w) while the check's record and the phases stay the same:
  // { y, o: { t, k, lit (out of the opening, any way), one (... and one move of theirs did it) } | null }
  function gaAhOf(g, w){
    if(w.uy < 0 && w.uo < 0) return (w.ah = { rec:null, x:null, y:null, o:null });
    const rec = ahcRec(g, w.E), x = EG.get(g.id) || null;
    if(w.ah && w.ah.rec===rec && w.ah.x===x) return w.ah;
    const E = w.E, m = gaAhMid(g, E.n, x), F = w.ahF || (w.ahF = gaAhClimbs(g, w));
    const side = (t, c)=>{
      if(!t) return null;
      const r = ahcRow(rec, c, t.p), jf = t.j >= 0 ? t.j : E.quick ? (r ? r[3] : undefined) : -1, lit = m!=null && gaAhOpen(t, m);
      const k = jf===undefined ? 'u' : jf >= 0 ? (r && r[4]) || 'u' : m===undefined ? 'w' : lit ? 'o' : 'b';
      return { t, k, lit, mk:m!=null, one:lit && jf!==undefined && jf >= 0, r };
    };
    return (w.ah = { rec, x, y:side(F.y, w.me), o:side(F.o, w.me==='w' ? 'b' : 'w') });
  }
  // both sides' first climbs: the scores alone decide them, so they are kept with the game's facts (made in the facts job's slices, not in the
  // card's one task)
  function gaAhClimbs(g, w){
    const E = w.E, t = (c, up)=> gaAhFirst(E.s, E.n, c, gevTurn(g, 0)===c ? 0 : 1, up);
    return { y:t(w.me, w.uy), o:t(w.me==='w' ? 'b' : 'w', w.uo) };
  }
  function gaAhZ(){ return { N:0, u:0, o:0, c:0, p:0, g:0, t:0, b:0, lit:0, lb:0, one:0 }; }
  function gaAhPut(T, s){ T.N++; if(s.k==='u' || s.k==='w') T.u++; else T[s.k]++; if(s.lit) T.lit++; if(s.mk) T.lb++; if(s.one) T.one++; }
  // the model (in gaModelWhy's own loop over the same games, one call a game with scores: gaAhTake; then gaModelAh): md.why.ah
  function gaAhTake(K, e, w){
    const A = K.ah || (K.ah = { y:gaAhZ(), o:gaAhZ(), one:[] });
    if(w.uy < 0 && w.uo < 0) return;
    const H = gaAhOf(e.g, w);
    if(H.y){ gaAhPut(A.y, H.y); if(!w.quick && 'cptg'.indexOf(H.y.k) >= 0) A.one.push({ e, g:e.g, w, s:H.y }); }
    if(H.o) gaAhPut(A.o, H.o);
  }
  function gaModelAh(md){
    const K = md.why;
    if(!K || K.wait) return;
    const A = K.ah || (K.ah = { y:gaAhZ(), o:gaAhZ(), one:[] });
    A.can = qkAble() && qkOn(); A.able = qkAble(); A.read = !!AHC.loaded;
    A.one.sort((a, b)=> b.e.at - a.e.at || (String(a.g.id) < String(b.g.id) ? -1 : 1));
    A.one = A.one.slice(0, GA_AH_NB);
    A.st = gnFnv(JSON.stringify([A.y, A.o, A.can, A.able, A.read, A.one.map(x=> x.g.id+':'+x.s.t.p+':'+x.s.k+':'+x.w.E.at)]));
  }
  // ---- the drill-down keys: why:h<kind> (yours), whyo:h<kind> (your opponents'), h u not checked yet, h w out of the opening any way,
  // h x ... and one move of theirs did it ----
  function gaAhAtom(g, u, t, v){
    const w = gaWyOf(g, u);
    if(!w || w.gap){ gevReady(); return false; }
    const H = gaAhOf(g, w), s = t==='whyo' ? H.o : H.y, k = v.charAt(1);
    if(!s) return false;
    return k==='w' ? s.lit : k==='x' ? s.one : k==='u' ? s.k==='u' || s.k==='w' : s.k===k;
  }
  function gaAhLabel(a){
    const m = /^why(o?):h([ocpgtbuwx])$/.exec(a);
    if(!m) return null;
    const o = !!m[1], k = m[2];
    const t = k==='u' ? 'up by 3, how not checked yet' : k==='w' ? 'up by 3 and ahead when the opening ended' : k==='x' ? 'up by 3 and ahead when the opening ended, one move did it'
      : 'got ahead: '+gaAhW(k, o);
    return o ? 'Your opponents '+t.replace(/^up/, 'were up').replace(/^got/, 'got') : t.charAt(0).toUpperCase()+t.slice(1);
  }
  // ---- drawing: at its place in gaDrawWhy (after Where it went), inside the fold ----
  function gaDrawAh(md, x, wds){
    const A = md.why.ah;
    if(!A || !(A.y.N + A.o.N)) return;
    const box = ghEl('div', 'ga-ah'), two = ghEl('div', 'ga-ah2'), left = ghEl('div', 'ga-ahl');
    box.id = 'ga-ah'; box.dataset.info = 'How you got ahead';          // (its own heading in the Info box, its own rules there: gaAhSrc; 2026-11-26)
    box.appendChild(ghEl('h4', 'ct-k ga-ahh', 'How you got ahead'));
    gaAhTable(md, left, wds);
    two.appendChild(left);
    const B = gaAhBoards(md);
    if(B) two.appendChild(B); else two.classList.add('is-one');
    box.appendChild(two);
    gaAhBase(md, box, wds);
    x.appendChild(box);
  }
  function gaAhTable(md, box, wds){
    const A = md.why.ah, F = (n)=> n.toLocaleString('en-US'), role = (el, r)=>{ el.setAttribute('role', r); return el; };
    const tb = role(ghEl('div', 'ga-aht'), 'table');
    tb.setAttribute('aria-label', 'How you and your opponents got ahead');
    const hd = role(ghEl('div', 'ga-ahr is-head'), 'row');
    [['How it came', ''], ['You', F(A.y.N)+' up by 3'], ['Opponents', F(A.o.N)+' up by 3']].forEach(([w, n], i)=>{
      const h = role(ghEl('span', 'ga-goh'+(i ? '' : ' is-l'), w), 'columnheader');
      if(n) h.appendChild(ghEl('span', 'ga-ahhn', n));
      hd.appendChild(h);
    });
    tb.appendChild(hd);
    // a share once 30 are checked on that side and no more than 1 in 10 is still to check; else the count
    const cell = (j, k, lab)=>{
      const T = j ? A.o : A.y, n = T[k], C = T.N - T.u, c = role(ghEl('span', 'ga-goc'), 'cell');
      if(!C){ c.appendChild(gaPcNone(T.N ? 'not checked yet' : 'no games')); return c; }
      const pc = C >= GA_WY_N && T.u*10 <= T.N ? gaPfPct(n, C) : '';
      const b = n ? gaBtn('ga-gob', '', 'go', 'ah|'+(j ? 'o' : 'y')+'|'+k) : ghEl('span', 'ga-gob is-sum');
      b.dataset.k = k;
      b.appendChild(ghEl('span', 'ga-gov', pc || F(n)));
      b.appendChild(ghEl('span', 'ga-gon', (pc ? F(n)+' of '+F(C) : 'of '+F(C))+(C < T.N ? ' so far' : '')));
      if(n){ b.dataset.q = JSON.stringify({ ga:(j ? 'whyo:h' : 'why:h')+k }); b.dataset.n = String(n); b.setAttribute('aria-label', (j ? 'Opponents' : 'You')+', '+lab+': '+(pc ? pc+', ' : '')+F(n)+' of '+F(C)+(C < T.N ? ' so far' : '')+'. '+gaOpenLab(n, j ? 'where your opponent got ahead that way' : 'where you got ahead that way', wds)); }
      c.appendChild(b);
      return c;
    };
    const num = (p, n, ga, fid, lab)=>{ if(!n){ p.appendChild(document.createTextNode('0')); return; } const b = gaGo(F(n), { ga }, fid, gaOpenLab(n, lab, wds)); b.dataset.n = String(n); p.appendChild(b); };
    GA_AH_KS.forEach(k=>{
      if(!A.y[k] && !A.o[k] && !(k==='o' && (A.y.lit || A.o.lit))) return;
      const r = role(ghEl('div', 'ga-ahr'), 'row'), l = role(ghEl('span', 'ga-ahn'), 'rowheader');
      r.dataset.k = 'h'+k;
      l.appendChild(ghEl('span', 'ga-ahw', GA_AH_ROW[k][0]));
      r.appendChild(l);
      r.appendChild(cell(0, k, gaAhW(k, false)));
      r.appendChild(cell(1, k, gaAhW(k, true)));
      const ex = [];
      if(k==='o' && (A.y.lit || A.o.lit)){
        // the user's own words beside it: ahead when the opening ended, whatever did it (a share from 30 games whose phases are read)
        const p = ghEl('p', 'ga-ln ga-ahx ga-ahlit'), T = (t)=> p.appendChild(document.createTextNode(t));
        const lit = (S, ga, fid, lab)=>{
          if(!S.lb){ T('0'); return; }
          const pc = S.lb >= GA_WY_N && (S.N - S.lb)*10 <= S.N ? gaPfPct(S.lit, S.lb) : '';
          if(!pc){ num(p, S.lit, ga, fid, lab); T(' of '+F(S.lb)); return; }
          if(S.lit){ const b = gaGo(pc, { ga }, fid, gaOpenLab(S.lit, lab, wds)); b.dataset.n = String(S.lit); p.appendChild(b); } else T(pc);
          T(' ('+F(S.lit)+' of '+F(S.lb)+')');
        };
        T('Ahead when the opening ended: you ');
        lit(A.y, 'why:hw', 'ah|w|y', 'where you were ahead when the opening ended');
        T(' \u00b7 opponents ');
        lit(A.o, 'whyo:hw', 'ah|w|o', 'where your opponent was ahead when the opening ended');
        T('; from one mistake: you ');
        num(p, A.y.one, 'why:hx', 'ah|x|y', 'where you were ahead when the opening ended after one move of theirs');
        T(' \u00b7 opponents ');
        num(p, A.o.one, 'whyo:hx', 'ah|x|o', 'where your opponent was ahead when the opening ended after one move of yours');
        T('.');
        ex.push(p);
        const d = ghEl('p', 'ga-ln ga-ahdo');
        d.appendChild(gaBtn('ct-l', 'See it in Openings', 'oj', 'ah|ojgo'));
        ex.push(d);
      }
      if(k==='t' && A.o.t && md.clk && md.clk.G && md.clk.G.length){
        const d = ghEl('p', 'ga-ln ga-ahdo'), b = gaBtn('ct-l', 'Your clock: Am I down a lot on the clock?', 'out', 'ah|clk');
        b.dataset.card = 'ga-clk';
        d.appendChild(b);
        ex.push(d);
      }
      if(ex.length){ const b = role(ghEl('div', 'ga-ahex'), 'cell'); b.setAttribute('aria-colspan', '3'); ex.forEach(p=> b.appendChild(p)); r.appendChild(b); }
      tb.appendChild(r);
    });
    box.appendChild(tb);
  }
  // under the rows: how many are checked, and where that happens
  function gaAhBase(md, box, wds){
    const A = md.why.ah, F = (n)=> n.toLocaleString('en-US'), p = ghEl('p', 'ct-vs ga-cov ga-ahcov'), T = (t)=> p.appendChild(document.createTextNode(t));
    const go = (n, ga, fid, lab)=>{ if(!n){ T('0'); return; } const b = gaGo(F(n), { ga }, fid, gaOpenLab(n, lab, wds)); b.dataset.n = String(n); p.appendChild(b); };
    T('Only each game\u2019s first time up by 3 counts.');
    if(A.y.u || A.o.u){
      T(!A.able ? ' Not checked here: you ' : !A.read ? ' Loading saved checks: you ' : A.can ? ' Still to check: you ' : ' Not checked: you ');
      go(A.y.u, 'why:hu', 'ah|u|y', 'where you were up by 3, how not checked yet'); T(' \u00b7 opponents '); go(A.o.u, 'whyo:hu', 'ah|u|o', 'where your opponent was up by 3, how not checked yet');
      T(!A.able ? '. They\u2019re checked on a Mac or iPad'+(qsHas() ? ', and arrive here once a day.' : '.') : !A.read ? '.' : A.can ? ', with quick scores, newest first.' : '. They\u2019re checked only while quick scores are on (Settings, Game reviews).');
    }
    box.appendChild(p);
  }
  // its rules, in its own block (the Info box's "How you got ahead"; on paper under its table)
  function gaAhSrc(md, x){
    if(!md.why.ah || !(md.why.ah.y.N + md.why.ah.o.N)) return;
    x = x.querySelector('.ga-ah') || x;
    gaSrc(x, 'Up by 3: 3 pawns or more ahead after two moves in a row. The climb: from when you were last half a pawn up or less, to up by 3. '+
      'Their move: a mistake of theirs on the climb, dropping their winning chances by 15 or more, like 60% to 45%. '+
      'Ahead when the opening ended: you were 1.5 pawns or more up when it ended and never about even again, or already up by 3. '+
      'Built in the opening: ahead when the opening ended, and no single mistake of theirs did it. Bit by bit: no single mistake of theirs did it, and it came after the opening. '+
      'Combination: after their mistake you found the only good move, not a simple capture, winning two pawns\u2019 worth or more by force, or mating. '+
      'Time trouble: their mistake came with under a tenth of their starting time left. Under pressure: they had only one or two safe moves and missed them, or they didn\u2019t stop a threat you had already made (a loose piece to take doesn\u2019t count). '+
      'A gift: they had several safe moves and time, or missed a take-back. Opponents: how they got ahead of you. '+
      'Checked: by Stockfish 16, on a Mac or iPad. A percentage shows once enough games are checked. Boards: only games you reviewed or Lichess analyzed.');
    if(x.lastChild) x.lastChild.classList.add('ga-ahsrc');
  }
  // the newest few of yours as boards: the position before their move (your side at the bottom), their move in red, their best in green where
  // the review kept it (reviews and Lichess's analysis only, never quick scores)
  function gaAhBoards(md){
    const L = md.why.ah.one;
    if(!L.length) return null;
    const box = ghEl('div', 'ga-ahbd');
    box.appendChild(ghEl('p', 'ct-k', L.length===1 ? 'Your newest one, as a board' : 'Your newest '+L.length+', as boards'));
    if(GA.ahPs!==PIECE_SVG){ GA.ahPs = PIECE_SVG; GA_AHB.clear(); }
    const grid = ghEl('div', 'ct-mgrid ga-mgrid ga-ahgrid');
    GA.ahby = new Map();
    L.forEach(y=>{ const c = gaAhCard(y); if(c){ GA.ahby.set(c.dataset.fid, y); grid.appendChild(c); } });
    if(!grid.firstChild) return null;
    box.appendChild(grid);
    gaAhFill(grid);
    return box;
  }
  var GA_AHB = new Map(), GA_AHIO = null;
  // drawn as they come near the screen (the card is folded at first: nothing to draw then), the ones drawn before put back at once
  function gaAhFill(root){
    const fill = (bd, kept)=>{ const c = bd.closest('.ct-m'), y = c && !bd.firstChild && GA.ahby ? GA.ahby.get(c.dataset.fid) : null, b = y ? gaAhBoard(y, kept) : null; if(b) bd.appendChild(b); };
    const list = root.querySelectorAll('.ct-mbd');
    if(!('IntersectionObserver' in window)){ list.forEach(bd=> fill(bd)); return; }
    if(!GA_AHIO){
      const cb = (ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ GA_AHIO.unobserve(en.target); fill(en.target); } }); };
      try{ GA_AHIO = new IntersectionObserver(cb, { root:document, rootMargin:'600px 0px' }); }catch(e){ GA_AHIO = new IntersectionObserver(cb, { rootMargin:'600px 0px' }); }
    }
    list.forEach(bd=>{ fill(bd, true); if(!bd.firstChild) GA_AHIO.observe(bd); });
  }
  // their move (legal there, from the game's own moves) and their best (only when the review kept it and it is legal there)
  function gaAhAt(y){
    if(y.at!==undefined) return y.at;
    const j = y.s.t.j, at = j >= 0 ? kmAt(y.g, j) : null, mv = at ? rpSanToMove(at.st, gaToks(y.g)[j]) : null;
    if(!mv) return (y.at = null);
    const u = gevBest(y.g, j), bm = u ? pzAllLegalMoves(at.st).find(z=> gzUci(z)===u) || null : null;
    let bs = '';
    if(bm && gzUci(mv)!==u) try{ bs = pzMoveToSAN(at.st, bm, pzApplyMoveRaw(at.st, bm)); }catch(e){ bs = ''; }
    return (y.at = { p:j + 1, fen:at.fen, mv:gzUci(mv), best:bs ? u : '', bs });
  }
  function gaAhBoard(y, kept){
    const A = gaAhAt(y), flip = y.e.color==='black', key = y.g.id+'|'+A.p+'|'+(flip ? 1 : 0)+'|'+A.best;
    let mb = GA_AHB.get(key);
    if(mb || kept) return mb || null;
    const arrows = (A.best ? [{ f:A.best.slice(0, 2), t:A.best.slice(2, 4), c:'G' }] : []).concat([{ f:A.mv.slice(0, 2), t:A.mv.slice(2, 4), c:'R' }]);
    try{ mb = nbMiniBoard({ fen:A.fen, flip, arrows, squares:[], label:'', ply:null, line:null, extra:[] }); }catch(e){ return null; }
    GA_AHB.set(key, mb);
    if(GA_AHB.size > 12) GA_AHB.delete(GA_AHB.keys().next().value);
    return mb;
  }
  function gaAhCard(y){
    const A = gaAhAt(y);
    if(!A) return null;
    const e = y.e, g = y.g, me = y.w.me, p = A.p, E = y.w.E, a = Math.round(gevWin(E.s[p - 1], me)), z = Math.round(gevWin(E.s[p], me));
    const b = ghEl('button', 'ct-m ga-mm is-x ga-ahm');
    b.type = 'button'; b.dataset.act = 'ahopen';
    b.dataset.gid = String(g.id); b.dataset.ply = String(p);
    b.dataset.fid = 'ahm|'+g.id+'|'+p;
    b.appendChild(ghEl('span', 'ct-mbd'));
    const opp = ghoOppOf(g), L = [ghClampLabel(p, gaToks(g)[p - 1], 0)+' \u00b7 '+GA_AH_ROW[y.s.k][0], 'Your chances '+a+'% \u2192 '+z+'%'];
    if(A.bs) L.push('Their best was '+ghClampLabel(p, A.bs, 0));
    const k = kmClock(g, p);
    if(k) L.push('Their clock '+gaClockW(k.me));
    L.push(ctRes(e.res)+(opp ? ' vs '+opp : '')+' \u00b7 '+ctDay(e.at)+' \u00b7 '+(y.w.src==='review' ? 'your review' : GA_SRC_W.l));
    const l1 = ghEl('span', 'ct-mmv ga-ml1');
    l1.appendChild(ghEl('b', '', L[0]));
    b.appendChild(l1);
    L.slice(1).forEach(t=> b.appendChild(ghEl('span', 'ct-mft', t)));
    b.setAttribute('aria-label', L.join('. ')+'. Open the review there');
    return b;
  }
  GA_ACTS.ahopen = (b)=>{
    const y = GA.ahby && GA.ahby.get(b.dataset.fid), A = y ? gaAhAt(y) : null;
    if(!A) return;
    GA.back = { y:window.scrollY, fid:b.dataset.fid };
    GA.y = null;
    ghOpenGame(y.g, { at:{ ply:A.p } });
  };
  // ---- the review's line: every time each side got ahead, by the same rules, from this game's own review (its scores; the kind of a
  // single move from this device's check of that same review, else "one move"). Any result; the move is a button that goes there ----
  var HR_AH_NEWS = null;
  function hrAhOf(S, R){
    const g = S && S.game, me = S && S.me ? String(S.me).charAt(0) : '';
    if(!g || !me || !S.std || !R || R.partial || g._puzzle || g._practice || g._model || g.initialFen || !Array.isArray(R.ev)) return null;
    const n = S.main.length;
    if(n <= GA_WY_PLY || R.ev.length!==n + 1) return null;
    const s = Int16Array.from(R.ev, gevNum);
    if(s.indexOf(GEV_NONE) >= 0) return null;
    const h = hraSigOf(g).h, rec = ahcFind(String(g.id), h, n, 'review', R.at || 0);
    let x = EG.get(g.id) || null;
    if(!x) try{ x = egOf(g); }catch(e){ x = null; }
    const m = gaAhMid(g, n, x), out = { s, n, me, rec, m, eg:!!x && !(x.m >= 0) && m===x.s };          // eg: straight into an endgame
    ['w', 'b'].forEach(c=>{
      out[c] = gaAhTimes(s, n, c, c==='w' ? 0 : 1, false).map(t=>{
        const r = ahcRow(rec, c, t.p), k = t.j >= 0 ? (r && r[4]) || '' : t.i===0 && m!=null && gaAhOpen(t, m) ? 'o' : 'b';
        return { t, k, low:!!(r && r[6]), h:r ? r[5] : 0 };
      });
    });
    return out;
  }
  function hrAhLine(S, R, done){
    let el = document.getElementById('hr-ahead');
    if(!el){ if(!done) return; el = hvEl('div', 'hr-why hr-ahead'); el.id = 'hr-ahead'; hrUI.counts.parentNode.insertBefore(el, hrUI.counts); }
    if(!HR_AH_NEWS) HR_AH_NEWS = gevOnNews(()=>{ const T = HV_STATE; if(T && T.review && document.getElementById('hr-ahead')) try{ hrAhLine(T, T.review, true); }catch(e){} });
    let A = null;
    if(done){ gevReady(); try{ A = hrAhOf(S, R); }catch(e){ A = null; } }
    const has = !!A && (A.w.length + A.b.length) > 0;
    el.hidden = !has;
    const key = has ? JSON.stringify([S.game.id, R.at, A.w.map(z=> [z.t.p, z.t.j, z.k]), A.b.map(z=> [z.t.p, z.t.j, z.k]), A.m]) : '';
    if(el.dataset.k===key) return;
    el.dataset.k = key;
    el.textContent = '';
    if(!has) return;
    const cp = (p)=>{ const a = gevObj(A.s[p]); if(a.type==='mate') return (a.value > 0)===(A.me==='w') ? 'mate for you' : 'mate for them'; const v = (A.me==='w' ? a.value : -a.value) / 100; return (v >= 0 ? '+' : '\u2212')+Math.abs(v).toFixed(1); };
    [[A.me, 'How you got ahead: '], [A.me==='w' ? 'b' : 'w', 'How they got ahead: ']].forEach(([c, lead])=>{
      const L = A[c];
      if(!L.length) return;
      const line = hvEl('p', 'hr-ahl'), T = (t)=> line.appendChild(document.createTextNode(t));
      const go = (p)=>{ const node = S.main[p], b = hvEl('button', 'hr-link', hvNodeLabel(node)); b.type = 'button'; b.addEventListener('click', ()=>{ if(HV_STATE===S && S.main[p]===node){ hvGoNode(node); hvRevealBoard(); } }); line.appendChild(b); };
      line.appendChild(hvEl('b', '', lead));
      L.forEach((z, i)=>{
        const t = z.t, mine = c===A.me, w = z.k ? gaAhW(z.k, !mine) : 'one move';
        if(i) T('; again'+(t.j >= 0 ? ' at ' : ', '));
        if(t.j >= 0){
          if(i){ go(t.j); T(', '+w); }
          else { T(w+(A.m!=null && t.j < A.m ? ' in the opening' : '')+', '); go(t.j); }
          const k = z.k==='t' ? kmClock(S.game, t.j + 1) : null, more = [];
          if(k) more.push(gaClockW(k.me)+' left');
          if(z.h===1 && (z.k==='t' || z.k==='p')) more.push('only one move held');
          T(' ('+cp(t.j)+' to '+cp(t.j + 1)+(more.length ? ', '+more.join(', ') : '')+')');
        } else if(z.k==='o'){ T(w); T(A.m < A.n ? ' ('+cp(A.m)+(A.eg ? ' when the endgame began)' : ' when the middlegame began)') : ' (the game never left it)'); }
        else { T(w); if(t.b < t.p){ T(', '); go(t.b); if(t.p - 1 > t.b){ T(' to '); go(t.p - 1); } } }
      });
      T('.');
      el.appendChild(line);
    });
  }
