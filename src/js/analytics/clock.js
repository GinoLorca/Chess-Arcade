  // ---- Where your clock goes (2026-11-24, ~/mine-work/list.md item 2): in the Clock card where the folded move 20/30/40 table was. One time
  // control at a time, never mixed (the most played first, up to three on a switch). From your own clocks (chess.com's %clk, Lichess's clock
  // times) with your opponents in the same games as the yardstick: the moves that took a fifteenth of the starting clock or more (1:00 in
  // 15+10) and the share of the clock they took, the seconds a move in each phase, and your clock right after your 25th move in thirds of
  // the starting clock (under 5:00, 5:00 to 10:00, 10:00 or more in 15+10) with your score there and, from 5 games with engine scores, the
  // engine's winning chances at that point beside your score in those same games. The sentence: the top third against the bottom one
  // (gaTestScore: 20 games each, 5 points, 2 standard errors), "Aim for" only when the gap holds against the engine too (gaGoSay). Every
  // cell opens its games: a band its own; a share or a time the games where it was highest (gaPfLink's rule). The engine never runs here.
  // Folded under its sentence (for this visit), as the table it replaced was ----
  var GA_GO_MV = 10, GA_GO_PM = 5, GA_GO_N = 20, GA_GO_TOP = 20, GA_GO_TCS = 3, GA_GO_PLY = { w:49, b:50 };
  // a game's facts (gaFacts, not for a berserk game): each move's time in centiseconds (your clock before it less after it, plus the
  // increment: kmClock's rule; -1 with no reading, and for each side's first move on Lichess, where that clock neither runs nor gets the
  // increment), your moves and theirs as [moves, long thinks, time, time in long thinks], your clock right after your own 25th move (White's
  // after ply 49, Black's after ply 50: GA_GO_PLY; null in a game that ended sooner), the starting clock (centiseconds), your color and the
  // time control (ghTcKey)
  function gaGoFacts(g, C, n, me){
    const S = kmStart(g, 'w'), li = g.site!=='cc', sp = new Int32Array(n), y = [0, 0, 0, 0], o = [0, 0, 0, 0];
    for(let p = 1; p <= n; p++){
      const a = p <= 2 ? (li ? null : S.ini) : C[p - 3], b = C[p - 1];
      if(typeof a!=='number' || typeof b!=='number'){ sp[p - 1] = -1; continue; }
      const s = Math.max(0, a - b + S.inc), t = (p % 2 ? 'w' : 'b')===me ? y : o;
      sp[p - 1] = s;
      t[0]++; t[2] += s;
      if(15*s >= S.ini){ t[1]++; t[3] += s; }
    }
    const q = GA_GO_PLY[me], m25 = n >= q && typeof C[q - 1]==='number' ? C[q - 1] : null;
    return { sp, y, o, m25, ini:S.ini, me, tc:ghTcKey(g) };
  }
  // a clock's third of the starting clock (centiseconds): 0 under a third, 1 under two thirds, 2 the rest
  function gaGoBand(m, ini){ return 3*m < ini ? 0 : 3*m < 2*ini ? 1 : 2; }
  // a clock in words: "5:00", "1:40", "20 s" under a minute; seconds a move with one decimal; a total of time in minutes or hours
  function gaGoClk(cs){ const s = Math.round(cs / 100); return s < 60 ? s+' s' : Math.floor(s / 60)+':'+String(s % 60).padStart(2, '0'); }
  function gaGoSec(cs, n){ return (Math.round(cs / n / 10) / 10).toFixed(1)+' s'; }
  function gaGoHrs(cs){
    const m = Math.round(cs / 6000);
    if(m < 60) return m===1 ? '1 minute' : m+' minutes';
    return (m < 600 ? (Math.round(m / 6) / 10).toFixed(1) : String(Math.round(m / 60)))+' hours';
  }
  // a game's phase sums, [moves, time] for your moves in the opening, middlegame, endgame (0-5) and theirs (6-11), by the phase of the
  // position before the move (the review's phase card); null when its phases can't be read. Kept with the game's facts while its phases stay
  var GA_GOP = new WeakMap();
  function gaGoPh(g, go){ return gaGoPhOf(go, EG.get(g.id)); }
  function gaGoPhOf(go, r){
    const n = go.sp.length;
    if(!r || !r.all || r.n!==n) return null;
    const c = GA_GOP.get(go);
    if(c && c[0]===r && c[1]===r.m && c[2]===r.s) return c[3];
    const B = hpfBounds({ mid:r.m, end:r.s, N:r.n }), b1 = B[1], b2 = B[2], mine = go.me==='w' ? 1 : 0, sp = go.sp, P = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for(let p = 1; p <= n; p++){
      const t = sp[p - 1];
      if(t < 0) continue;
      const k = (p - 1 < b1 ? 0 : p - 1 < b2 ? 1 : 2) + ((p & 1)===mine ? 0 : 3);
      P[2*k]++; P[2*k + 1] += t;
    }
    GA_GOP.set(go, [r, r.m, r.s, P]);
    return P;
  }
  // the model's part, per time control: T.y / T.o your moves and theirs [moves, long thinks, time, time in long thinks]; T.b the three bands
  // at move 25 (t: the results; e: the results in the games with engine scores there, e.x the engine's chances summed, 0 to 1 each); T.E the games (the window's entries). The phase sums T.ph (over
  // T.phG games; T.phMiss whose phases can't be read; T.P each game's), the engine's chances and the links T.L: the shown one's here, the others' when shown (gaGoFill)
  function gaModelGo(md){
    const K = md.clk, by = new Map(), eg = egReady();
    md.W.forEach(e=>{
      const x = e.x, go = x && x.clk ? x.go : null;
      if(!go) return;
      let T = by.get(go.tc);
      if(!T){
        T = { tc:go.tc, ini:go.ini, n:0, E:[], y:[0, 0, 0, 0], o:[0, 0, 0, 0], ph:[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], phG:0, phMiss:0, b25:0, eg, L:null,
          b:[0, 1, 2].map(()=> ({ t:gaT(), e:Object.assign(gaT(), { x:0 }) })) };
        by.set(go.tc, T);
      }
      const Y = T.y, O = T.o, y = go.y, o = go.o;
      T.n++;
      Y[0] += y[0]; Y[1] += y[1]; Y[2] += y[2]; Y[3] += y[3];
      O[0] += o[0]; O[1] += o[1]; O[2] += o[2]; O[3] += o[3];
      T.E.push(e);
      if(go.m25!=null){ T.b25++; gaAdd(T.b[gaGoBand(go.m25, go.ini)].t, e.res); }
    });
    const tcs = Array.from(by.values()).sort((a, b)=> b.n - a.n || b.ini - a.ini).slice(0, GA_GO_TCS);
    K.go = { tcs, on:tcs.find(T=> T.tc===GA.gotc) || tcs[0] || null, eg };
    if(K.go.on) gaGoFill(K.go.on);              // the one shown, with the model; the others when the switch shows them
  }
  // a time control's phase sums and links, once (its first drawing)
  function gaGoFill(T){
    if(T.L) return T;
    const R = ojRevs();
    T.P = T.E.map(e=>{
      const go = e.x.go;
      if(go.m25!=null){
        const f = gaE(e.g, R), sc = f && f.src && f.ev ? f.ev[GA_GO_PLY[go.me]] : null;     // right after your 25th move
        if(sc){ const E = T.b[gaGoBand(go.m25, go.ini)].e; gaAdd(E, e.res); E.x += hpfWinPct(sc, go.me) / 100; }
      }
      if(!T.eg) return null;
      const P = gaGoPh(e.g, go);
      if(!P){ T.phMiss++; return null; }
      T.phG++;
      for(let i = 0; i < 12; i++) T.ph[i] += P[i];
      return P;
    });
    gaGoLinks(T);
    return T;
  }
  // what a cell opens: the games where its figure (whole numbers, floored) was highest: the top 20 at most and a quarter of the games at
  // most, with those level with the last of them; nothing under 3 games, at or under the cell's own figure, or for more than half the games.
  // V: the figures (an Int32Array, its first k; or an array)
  function gaGoTop(V, avg, k){
    const S = (V instanceof Int32Array ? V.slice(0, k==null ? V.length : k) : Int32Array.from(V)).sort(), m = S.length, want = Math.min(GA_GO_TOP, Math.floor(m / 4));
    if(want < 3) return null;
    const th = S[m - want];
    let n = want;
    while(n < m && S[m - 1 - n]===th) n++;
    return th > avg + GA_EPS && 2*n <= m ? { th, n } : null;
  }
  // the keys: n / q (long thinks' share of the moves / of the time; games of 10 or more moves with a reading), s<phase> (seconds a move
  // there; games of 5 or more moves there), each with y (yours) or o (theirs); one pass over the games
  function gaGoLinks(T){
    const m = T.E.length, A = [], c = new Int32Array(10), L = T.L = {};
    for(let x = 0; x < 10; x++) A.push(new Int32Array(m));
    for(let i = 0; i < m; i++){
      const go = T.E[i].x.go, P = T.P[i];
      for(let j = 0; j < 2; j++){
        const a = j ? go.o : go.y;
        if(a[0] >= GA_GO_MV && a[2]){ A[2*j][c[2*j]++] = Math.floor(100*a[1] / a[0]); A[2*j + 1][c[2*j + 1]++] = Math.floor(100*a[3] / a[2]); }
        if(P) for(let k = 0; k < 3; k++){ const q = 2*(k + 3*j), x = 4 + 3*j + k; if(P[q] >= GA_GO_PM) A[x][c[x]++] = Math.floor(P[q + 1] / (100*P[q])); }
      }
    }
    [['y', 0], ['o', 1]].forEach(([w, j])=>{
      const t = j ? T.o : T.y;
      L['n'+w] = t[0] ? gaGoTop(A[2*j], 100*t[1] / t[0], c[2*j]) : null;
      L['q'+w] = t[2] ? gaGoTop(A[2*j + 1], 100*t[3] / t[2], c[2*j + 1]) : null;
      for(let k = 0; k < 3; k++){ const i = 2*(k + 3*j), x = 4 + 3*j + k; L['s'+w+'ome'[k]] = T.ph[i] ? gaGoTop(A[x], T.ph[i + 1] / (100*T.ph[i]), c[x]) : null; }
    });
  }
  // the drill-down atoms: clk:m25<a|b|c> (your clock after your 25th move in that third), clk:e25<a|b|c> (the same, with engine scores at
  // that point), clk:<n|q><y|o><N> (long thinks N% or more of the moves / of the time, yours or theirs), clk:s<y|o><o|m|e><N> (N seconds a
  // move or more in that phase, yours or theirs)
  function gaGoAtom(g, u, f, v){
    const go = f.go;
    if(!go) return false;
    let m = /^([me])25([abc])$/.exec(v);
    if(m){
      if(go.m25==null || gaGoBand(go.m25, go.ini)!=='abc'.indexOf(m[2])) return false;
      if(m[1]==='m') return true;
      const x = gaE(g);
      return !!(x && x.src && x.ev && x.ev[GA_GO_PLY[go.me]]);
    }
    m = /^([nq])([yo])(\d+)$/.exec(v);
    if(m){
      const a = m[2]==='y' ? go.y : go.o, N = Number(m[3]);
      if(a[0] < GA_GO_MV || !a[2]) return false;
      return m[1]==='n' ? 100*a[1] >= N*a[0] : 100*a[3] >= N*a[2];
    }
    m = /^s([yo])([ome])(\d+)$/.exec(v);
    if(m){
      const P = gaGoPh(g, go), i = 2*('ome'.indexOf(m[2]) + (m[1]==='y' ? 0 : 3));
      return !!P && P[i] >= GA_GO_PM && P[i + 1] >= Number(m[3])*100*P[i];
    }
    return false;
  }
  // the chip's words (the time control from the Games list's filter, which every link of the section sets)
  function gaGoLabel(v){
    const tc = /^(\d+)-(\d+)$/.exec(GH_FILTERS.tc || ''), ini = tc ? Number(tc[1])*100 : 0;
    const B = ini ? ['Under '+gaGoClk(ini / 3), gaGoClk(ini / 3)+' to '+gaGoClk(2*ini / 3), gaGoClk(2*ini / 3)+' or more']
      : ['Under a third of your starting clock', 'A third to two thirds of your starting clock', 'Two thirds of your starting clock or more'];
    let m = /^([me])25([abc])$/.exec(v);
    if(m) return B['abc'.indexOf(m[2])]+' on your clock after your 25th move'+(m[1]==='e' ? ', with engine scores' : '');
    const lt = ini ? gaGoClk(ini / 15)+' or more' : 'a fifteenth of the starting clock or more';
    m = /^([nq])([yo])(\d+)$/.exec(v);
    if(m) return 'Moves of '+lt+': '+(m[1]==='n' ? m[3]+'% or more of '+(m[2]==='y' ? 'your' : 'your opponent\u2019s')+' moves' : 'they took '+m[3]+'% or more of '+(m[2]==='y' ? 'your' : 'your opponent\u2019s')+' time');
    m = /^s([yo])([ome])(\d+)$/.exec(v);
    if(m) return ['Opening', 'Middlegame', 'Endgame']['ome'.indexOf(m[2])]+': '+m[3]+' s a move or more, '+(m[1]==='y' ? 'yours' : 'your opponent\u2019s');
    return '';
  }
  // the sentence: the top third against the bottom one at move 25 (10:00 or more against under 5:00 in 15+10); when one of them has fewer than
  // 20 games, the bottom third against the rest (5 min: under 1:40 against 1:40 or more) or the top one against the rest. Hard positions are
  // slow ones too, so a gap stays a fact ("You scored ...") until the engine can weigh it: "Aim for" only when, in 20 games with engine scores
  // on each side, your score less the engine's chances there still differs by 5 points and twice the standard error (gaTestBand). The two
  // groups are named in the order the sentence gives them
  function gaGoSay(T){
    const [a, b, c] = T.b, la = gaGoClk(T.ini / 3), lc = gaGoClk(2*T.ini / 3), ok = (x)=> x.t.n >= GA_GO_N, NF = (n)=> n.toLocaleString('en-US');
    const P = (t)=> Math.round(gaSc(t)*100)+'%', G = (x)=> ghoN(x.t.n, 'game'), E = (x)=> Math.round(100*x.e.x / x.e.n)+'%';
    const add = (s, u)=> ({ n:s.n + u.n, W:s.W + u.W, D:s.D + u.D, L:s.L + u.L, x:(s.x || 0) + (u.x || 0) }), M = (x, y)=> ({ t:add(x.t, y.t), e:add(x.e, y.e) });
    if(!T.b25) return { t:'None of these '+ghoN(T.n, 'game')+' reached move 25.', bold:false };
    let hi, lo, lh, ll;
    if(ok(a) && ok(c)){ hi = c; lo = a; lh = lc; ll = la; }
    else if(ok(a) && ok(M(b, c))){ hi = M(b, c); lo = a; lh = la; ll = la; }
    else if(ok(c) && ok(M(a, b))){ hi = c; lo = M(a, b); lh = lc; ll = lc; }
    else return { t:'Too few games to compare yet: '+G(a)+' under '+la+' at move 25 and '+ghoN(b.t.n + c.t.n, 'game')+' with '+la+' or more; the comparison needs '+GA_GO_N+' on each side.', bold:false };
    const k = gaTestScore(hi.t, lo.t, 0, 2), en = hi.e.n >= GA_GO_N && lo.e.n >= GA_GO_N, two = (x, y)=> NF(x.e.n)+' and '+NF(y.e.n)+' games';
    const fact = 'You scored '+P(hi.t)+' with '+lh+' or more left at move 25 ('+G(hi)+'), '+P(lo.t)+' under '+ll+' ('+G(lo)+').';
    if(k.pass && k.d > 0){
      if(!en) return { n:fact.length, t:fact+' Hard positions take time too: to tell how much of the gap is the clock, the engine needs scores in '+GA_GO_N+' games on each side ('+(hi.e.n || lo.e.n ? NF(hi.e.n)+' and '+NF(lo.e.n) : 'none')+' so far).', bold:true };
      const kk = gaTestBand(hi.e, lo.e, 2), seen = ' gave you '+E(hi)+' and '+E(lo)+' there and you scored '+P(hi.e)+' and '+P(lo.e)+' ('+two(hi, lo)+')';
      if(kk.pass && kk.diff > 0){
        const aim = 'Aim for '+lh+' left at move 25: you scored '+P(hi.t)+' from there ('+G(hi)+'), '+P(lo.t)+' under '+ll+' ('+G(lo)+').';
        return { n:aim.length, t:aim+' Not just better positions: where the engine scored them, it'+seen+'.', bold:true };
      }
      return { t:fact+' Where the engine scored them, it already'+seen+', so the gap may come from the positions, not the clock.', bold:false };
    }
    if(k.pass){
      const less = 'You scored more with less time left at move 25: '+P(lo.t)+' under '+ll+' ('+G(lo)+'), '+P(hi.t)+' with '+lh+' or more ('+G(hi)+').';
      return { n:less.length, t:less+(en ? ' Where the engine scored them, it gave you '+E(lo)+' under '+ll+' and '+E(hi)+' with '+lh+' or more ('+two(lo, hi)+').' : ''), bold:true };
    }
    return { t:'No clear difference at move 25: you scored '+P(hi.t)+' with '+lh+' or more ('+G(hi)+') and '+P(lo.t)+' under '+ll+' ('+G(lo)+'), a gap chance alone can make.', bold:false };
  }
  // the card's source line, this section's part
  function gaGoSrc(md){
    const G = md.clk && md.clk.go, T = G && G.on;
    if(!T) return '';
    return ' Where your clock goes: your time and theirs in the same games, one time control at a time ('+ghTcLabelKey(T.tc)+' here). Score: wins plus half the draws. '+
      'The line under the heading: how you scored with more time left at move 25 and with less. It calls a gap real only when it\u2019s too big to be luck. \u201cAim for\u201d: only when more time still helped after allowing for how good the engine said your positions were.';
  }
  // the numbers' own rules, under them in the fold
  function gaGoSrcIn(T){
    return 'A move\u2019s time: how far your clock dropped, plus the increment you got back. Long thinks: moves of '+gaGoClk(T.ini / 15)+' or more, a fifteenth of the starting time. Time those moves took: their share of all the thinking time. Seconds a move: the average in each phase (phases as in the game review). '+
      'Engine: the engine\u2019s average winning chances for you just after your 25th move, next to your score in those games. Only games with a game review or Lichess analysis count. '+
      'A number in the table opens the games where it was highest.';
  }
  function gaDrawGo(md, x){
    const G = md.clk.go;
    if(!G || !G.on) return;
    const NF = GHO_NUM || (GHO_NUM = new Intl.NumberFormat('en-US')), T = gaGoFill(G.on), tl = ghTcLabelKey(T.tc), wds = 'in '+gaWinWords(md.v), N = (n)=> NF.format(n), q = (ga)=> ({ tc:T.tc, ga });
    const box = ghEl('div', 'ga-go'), hd = ghEl('div', 'ga-gohd'), role = (el, r)=>{ el.setAttribute('role', r); return el; };
    box.id = 'ga-clk-go';
    box.dataset.tc = T.tc;
    hd.appendChild(ghEl('p', 'ct-k', 'Where your clock goes'));
    if(G.tcs.length > 1){
      const sw = ghEl('div', 'toggle-row ghv-chips ga-chips ga-gosw');
      sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Time control');
      G.tcs.forEach(t=>{
        const on = t===T, w = ghTcLabelKey(t.tc), b = gaBtn('toggle'+(on ? ' active' : ''), w, 'gotc', 'gotc|'+t.tc);
        b.dataset.val = t.tc;
        b.appendChild(ghEl('span', 'ghv-chip-n', N(t.n)));
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.setAttribute('aria-label', w+', '+ghoN(t.n, 'game'));
        b.tabIndex = on ? 0 : -1;
        sw.appendChild(b);
      });
      hd.appendChild(sw);
    } else hd.appendChild(ghEl('span', 'ga-gotc', tl+' \u00b7 '+ghoN(T.n, 'game')));
    box.appendChild(hd);
    const s = gaGoSay(T), cut = s.bold && s.n && s.n < s.t.length, p = ghEl('p', 'ga-ln ga-gosay'+(s.bold ? ' is-bold' : ''), cut ? s.t.slice(0, s.n) : s.t);
    if(cut) p.appendChild(ghEl('span', 'ga-gosay2', s.t.slice(s.n)));            // the bold lead, the engine's part after it in normal weight
    p.dataset.say = s.t;
    box.appendChild(p);
    // the numbers behind it, folded under the sentence (for this visit)
    const open = !!GA.open.go, fb = gaBtn('ct-l ga-clkt ga-gofold', open ? 'Hide the numbers' : 'Show the numbers', 'gofold', 'clk|gofold'), body = ghEl('div', 'ga-gobody');
    fb.setAttribute('aria-expanded', open ? 'true' : 'false');
    fb.setAttribute('aria-controls', 'ga-clk-gob');
    box.appendChild(fb);
    body.id = 'ga-clk-gob';
    body.hidden = !open;
    // you | your opponents, in the same games
    const lt = gaGoClk(T.ini / 15), tb = role(ghEl('div', 'ga-got'), 'table');
    tb.setAttribute('aria-label', 'Your time and your opponents\u2019, '+tl+' games');
    const head = role(ghEl('div', 'ga-gor is-head'), 'row');
    ['', 'You', 'Opponents'].forEach((w, i)=> head.appendChild(role(ghEl('span', 'ga-goh'+(i ? '' : ' is-l'), w), 'columnheader')));
    tb.appendChild(head);
    const row = (label, fill)=>{
      const r = role(ghEl('div', 'ga-gor'), 'row');
      r.appendChild(role(ghEl('span', 'ga-gol', label), 'rowheader'));
      [0, 1].forEach(j=>{ const c = role(ghEl('span', 'ga-goc'), 'cell'); fill(c, j); r.appendChild(c); });
      tb.appendChild(r);
    };
    const cell = (c, key, v, base, lab, what)=>{
      const L = T.L[key], b = L ? gaBtn('ga-gob', '', 'go', 'go|'+key) : ghEl('span', 'ga-gob is-sum');
      b.dataset.k = key;
      b.appendChild(ghEl('span', 'ga-gov', v));
      b.appendChild(ghEl('span', 'ga-gon', base));
      if(L){
        b.dataset.q = JSON.stringify(q('clk:'+key+L.th));
        b.dataset.n = String(L.n);
        b.setAttribute('aria-label', lab+'. '+gaOpenLab(L.n, what(L.th), wds));
      }
      c.appendChild(b);
    };
    const who = (j)=> j ? 'your opponents' : 'you', whose = (j)=> j ? 'their' : 'your';
    row('Moves of '+lt+' or more', (c, j)=>{
      const a = j ? T.o : T.y;
      if(!a[0]){ c.appendChild(gaPcNone('no moves')); return; }
      cell(c, 'n'+'yo'[j], gaPfPct(a[1], a[0]), N(a[1])+' of '+ghoN(a[0], 'move'), (j ? 'Opponents' : 'You')+': '+gaPfPct(a[1], a[0])+' of '+whose(j)+' moves took '+lt+' or more, '+N(a[1])+' of '+N(a[0]),
        (th)=> 'where '+th+'% or more of '+whose(j)+' moves took '+lt+' or more');
    });
    row('Time those moves took', (c, j)=>{
      const a = j ? T.o : T.y;
      if(!a[2]){ c.appendChild(gaPcNone('no time used')); return; }
      cell(c, 'q'+'yo'[j], gaPfPct(a[3], a[2]), 'of '+gaGoHrs(a[2]), (j ? 'Opponents' : 'You')+': those moves took '+gaPfPct(a[3], a[2])+' of '+whose(j)+' time, '+gaGoHrs(a[3])+' of '+gaGoHrs(a[2]),
        (th)=> 'where they took '+th+'% or more of '+whose(j)+' time');
    });
    if(G.eg) ['Opening', 'Middlegame', 'Endgame'].forEach((w, k)=> row('Seconds a move: '+w.toLowerCase(), (c, j)=>{
      const i = 2*(k + 3*j);
      if(!T.ph[i]){ c.appendChild(gaPcNone('no moves')); return; }
      cell(c, 's'+'yo'[j]+'ome'[k], gaGoSec(T.ph[i + 1], T.ph[i]), ghoN(T.ph[i], 'move'), w+', '+who(j)+': '+gaGoSec(T.ph[i + 1], T.ph[i])+' a move over '+ghoN(T.ph[i], 'move'),
        (th)=> 'where '+whose(j)+' '+w.toLowerCase()+' moves took '+th+' s or more each on average');
    }));
    body.appendChild(tb);
    if(!G.eg) body.appendChild(ghEl('p', 'ga-ln ga-soft ga-phr', gaPhRead(md)));
    else if(T.phMiss) body.appendChild(ghEl('p', 'ga-ln ga-soft', 'The phases of '+ghoN(T.phMiss, 'game')+' can\u2019t be read: they count in the first two rows only.'));
    // your clock after your 25th move, by thirds of the starting clock
    const r25 = ghEl('div', 'ga-rows3 ga-go25'), la = gaGoClk(T.ini / 3), lc = gaGoClk(2*T.ini / 3), BW = ['Under '+la, la+' to '+lc, lc+' or more'];
    r25.appendChild(ghEl('p', 'ct-k', 'Your clock after your 25th move'));
    r25.appendChild(ghEl('p', 'ga-ln ga-soft ga-go25n', N(T.b25)+' of '+ghoN(T.n, 'game')+' got to your 25th move.'));
    T.b.forEach((B, k)=>{
      const t = B.t, w = BW[k], key = 'abc'[k], r = ghEl('div', 'ga-r3 ga-r25'+(t.n < GHO_MIN ? ' is-thin' : '')), lab = 'where you had '+w.toLowerCase()+' on your clock after your 25th move';
      r.dataset.k = key;
      r.appendChild(ghEl('span', 'ga-r3l', w));
      r.appendChild(t.n ? gaBar(t, q('clk:m25'+key), gaBarLab(w+' at move 25', t), 'go25|'+key) : ghEl('span', 'gho-bar'));
      const n = ghEl('span', 'ga-r3n');
      n.dataset.n = String(t.n);
      if(t.n){ const b = gaGo(ghoN(t.n, 'game'), q('clk:m25'+key), 'go25|'+key+'|n', gaOpenLab(t.n, lab, wds)); b.dataset.n = String(t.n); n.appendChild(b); }
      else n.textContent = '0 games';
      r.appendChild(n);
      const sc = ghEl('span', 'ga-r3s', t.n >= GHO_MIN ? Math.round(gaSc(t)*100)+'%' : '');
      if(t.n >= GHO_MIN) sc.dataset.pct = String(Math.round(gaSc(t)*100));
      r.appendChild(sc);
      // the games with engine scores right after your 25th move: the engine's chances and your score in those same games, from GHO_MIN of them
      const en = ghEl('span', 'ga-r25e'), E = B.e;
      if(E.n){
        const fig = E.n >= GHO_MIN, v = fig ? Math.round(100*E.x / E.n) : 0, u = fig ? Math.round(gaSc(E)*100) : 0;
        const eb = gaGo(fig ? 'engine '+v+'%, you '+u+'%' : ghoN(E.n, 'game')+' with engine scores', q('clk:e25'+key), 'go25|'+key+'|e',
          (fig ? 'In the '+ghoN(E.n, 'game')+' with engine scores, the engine gave you '+v+'% at that point and you scored '+u+'%. ' : '')+gaOpenLab(E.n, lab+', with engine scores', wds));
        eb.dataset.n = String(E.n);
        en.appendChild(eb);
        en.appendChild(document.createTextNode(fig ? ' in '+ghoN(E.n, 'game')+' with engine scores' : ' (figures from '+GHO_MIN+')'));
      } else if(t.n) en.appendChild(ghEl('span', 'ga-soft', 'no engine scores'));
      r.appendChild(en);
      r25.appendChild(r);
    });
    body.appendChild(r25);
    body.appendChild(ghEl('p', 'ct-src ga-src ga-gosrc', gaGoSrcIn(T)));
    box.appendChild(body);
    x.appendChild(box);
  }
  // the time control switch: the section drawn again in place (the buttons stay under your finger)
  GA_ACTS.gotc = (b)=>{
    const G = GA.model && GA.model.clk ? GA.model.clk.go : null, T = G ? G.tcs.find(t=> t.tc===b.dataset.val) : null;
    if(!T || G.on===T) return;
    const top = b.getBoundingClientRect().top;
    GA.gotc = T.tc; G.on = T;
    gaDrawOne(GA.model, 'ga-clk');
    const el = Array.from(document.querySelectorAll('#ga-clk .ga-gosw .toggle')).find(x=> x.dataset.val===T.tc);
    if(!el) return;
    try{ el.focus({ preventScroll:true }); }catch(e){}
    const keep = ()=>{ const dy = el.isConnected ? el.getBoundingClientRect().top - top : 0; if(Math.abs(dy) > 1) window.scrollBy(0, dy); };
    keep();
    requestAnimationFrame(keep);
  };
  // the numbers under the sentence, opened or closed in place (for this visit)
  GA_ACTS.gofold = (b)=>{
    GA.open.go = !GA.open.go;
    b.setAttribute('aria-expanded', GA.open.go ? 'true' : 'false');
    b.textContent = GA.open.go ? 'Hide the numbers' : 'Show the numbers';
    const x = document.getElementById('ga-clk-gob');
    if(x) x.hidden = !GA.open.go;
  };
  GA_DRAW_CARDS.push(['ga-col', gaDrawCol], ['ga-clk', gaDrawClk], ['ga-ou', gaDrawUsual]);      // the wide card after the Color | Clock pair
  // ---- When did my opening fall short of my usual? (2026-11-22; ou*: your usual in each line where the middlegame starts) ----
  // the window's games (the Filters, the Date; the Opening's job filter left out, so the count is what "Below your usual" opens)
  // against your usual in their line (all dates and speeds); boards for the ones below
  function gaModelUsual(md){
    const U = { on:ojReady(), rows:[], ok:0, wait:0, sort:0, thin:0, lines:[], stamp:'' };
    md.ou = U;
    if(!U.on) return;
    const L = new Map();
    (md.Wou || md.W).forEach(e=>{
      const r = ouOf(e.g);
      if(!r) return;
      if(r.k==='wait'){ if(r.why==='rp') U.sort++; else U.wait++; return; }
      if(r.k==='thin'){ U.thin++; return; }
      U.ok++;
      if(!r.below) return;
      const K = OU.G.get(r.grp);
      if(!K) return;
      U.rows.push({ e, r, K, sp:undefined });           // its split: worked out when its card is drawn (ouRowSplit)
      let x = L.get(r.grp);
      if(!x){ x = { K, n:0, at:0 }; L.set(r.grp, x); }
      x.n++; x.at = Math.max(x.at, e.at);
    });
    U.rows.sort((a, b)=> b.e.at - a.e.at || (String(a.e.g.id) < String(b.e.g.id) ? -1 : 1));
    U.lines = Array.from(L.values()).sort((a, b)=> b.n - a.n || b.at - a.at || a.K.label.localeCompare(b.K.label));
    U.stamp = gnFnv(U.rows.map(x=> x.e.g.id+':'+x.r.usual+':'+x.r.my+':'+x.K.key).join(',')+'|'+U.ok+'|'+U.wait+'|'+U.sort+'|'+U.thin+'|'+
      U.lines.map(l=> l.K.label).join(','));
    const W = (c)=> c==='white' ? 'White' : 'Black';
    if(U.rows.length){
      const top = U.lines[0], lead = U.lines.length===1 ? ', all in '+top.K.label+' as '+W(top.K.color)
        : top.n > 1 && top.n > U.lines[1].n ? ', most in '+top.K.label+' as '+W(top.K.color)+' ('+top.n+')' : '';
      md.say['ga-ou'] = { t:ghoN(U.rows.length, 'game')+' of '+U.ok.toLocaleString('en-US')+' came out of the opening below your usual'+lead+'.', kind:'fact', bold:true };
    } else md.say['ga-ou'] = { t: U.ok ? 'No game came out of the opening below your usual.' : '', kind:'fact', bold:false };
  }
  var GA_OUIO = null, GA_OUB = new Map();     // the boards' observer; the boards drawn (40 kept)
  function gaDrawUsual(md, frag){
    const U = md.ou, c = gaCard('ga-ou', 'When did my opening fall short of my usual?', '', true);
    const top = ghEl('div', 'ga-num ga-mtop');
    c.appendChild(top);
    if(!U || !U.on){
      top.appendChild(ghEl('p', 'ct-vs ga-reading', 'Reading where your openings end\u2026'));
      gaX(c); frag.appendChild(c); return;
    }
    if(U.ok){
      const nb = ghEl('div', 'ga-num');
      if(U.rows.length){
        const b = gaGo(String(U.rows.length), { oj:'below', ga:'all' }, 'ou|big', gaOpenLab(U.rows.length, 'that came out of the opening below your usual', 'in '+gaWinWords(md.v)), 'ct-big ga-big');
        b.dataset.n = String(U.rows.length);
        nb.appendChild(b);
      } else { const z = ghEl('span', 'ct-big ga-big', '0'); z.dataset.n = '0'; nb.appendChild(z); }
      nb.appendChild(ghEl('span', 'ct-what', 'below your usual'));
      nb.appendChild(ghEl('span', 'ct-vs', 'of '+ghoN(U.ok, 'game')+' with a usual to compare'));
      top.appendChild(nb);
    }
    gaSay(c, md.say['ga-ou']);
    const x = gaX(c);
    // the lines (a chip each: the boards below show that line's games), then the boards; the state follows what's drawn
    const sel = GA.ou && U.lines.some(l=> l.K.key===GA.ou.line) ? GA.ou.line : '';
    GA.ouSel = sel;                                   // what's drawn (the choice in GA.ou is kept while its line is away)
    if(U.rows.length){
      const chips = ghEl('div', 'ct-chips ga-ouchips');
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', 'Show the games of one line');
      const chip = (key, text, n, lab)=>{
        const b = gaBtn('ct-chip is-all', text+' '+n, 'ouline', 'ouline|'+(key || 'all'));
        b.dataset.line = key;
        b.setAttribute('aria-pressed', sel===key ? 'true' : 'false');
        b.setAttribute('aria-label', lab+': '+ghoN(n, 'game')+' below your usual');
        return b;
      };
      if(U.lines.length > 1) chips.appendChild(chip('', 'All lines', U.rows.length, 'All lines'));
      U.lines.forEach(l=>{ const w = l.K.color==='white' ? 'White' : 'Black'; chips.appendChild(chip(l.K.key, l.K.label+' \u00b7 '+w, l.n, l.K.label+' as '+w)); });
      x.appendChild(chips);
      const L = U.rows.filter(y=> !sel || y.K.key===sel), N = gaPhone() ? 6 : 12;
      const shown = L.slice(0, Math.max(N, GA.ou && GA.ou.line===sel ? GA.ou.shown || 0 : 0));
      if(GA.ouPs!==PIECE_SVG){ GA.ouPs = PIECE_SVG; GA_OUB.clear(); }
      const grid = ghEl('div', 'ct-mgrid ga-mgrid ga-ougrid');
      GA.ouby = new Map();
      shown.forEach(y=>{ const card = gaOuCard(y); GA.ouby.set(card.dataset.fid, y); grid.appendChild(card); });
      x.appendChild(grid);
      if(L.length > shown.length){
        const k = Math.min(N, L.length - shown.length), acts = ghEl('div', 'ct-acts ga-macts'), b = gaBtn('ct-l ct-more', 'Show '+k+' more', 'oumore', 'oumore');
        b.setAttribute('aria-label', 'Show '+k+' more of '+L.length);
        acts.appendChild(b);
        x.appendChild(acts);
      }
      gaOuFill(grid);
    }
    // coverage: the games with a usual to compare, the ones whose line has too few, the ones not scored or sorted yet
    const cv = ghEl('p', 'ct-vs ga-cov'), bits = [];
    if(U.thin) bits.push(ghoN(U.thin, 'game')+' in lines with fewer than '+OU_MIN+' other games scored');
    if(U.wait) bits.push(ghoN(U.wait, 'game')+' not scored yet ('+(OJ_NOENG ? 'Stockfish can\u2019t run here' : OJ_ON ? 'Opening checks scores them while the Openings tab is open' : 'turn on Opening checks in Settings to score them')+')');
    if(U.sort) bits.push(ghoN(U.sort, 'game')+' not checked against your repertoire yet');
    if(bits.length || !U.ok){
      cv.textContent = (U.ok ? '' : 'No game here has a usual to compare yet. ')+(bits.length ? 'Left out: '+bits.join('; ')+'.' : '');
      x.appendChild(cv);
    }
    if(U.rows.length){
      const lk = ghEl('p', 'ga-ln ga-links'), b = gaGo('In the Games list \u2192', { oj:'below', ga:'all' }, 'ou|list', gaOpenLab(U.rows.length, 'below your usual', 'in '+gaWinWords(md.v)), 'ct-l');
      b.dataset.n = String(U.rows.length);          // the games it opens (every go button says how many)
      lk.appendChild(b);
      x.appendChild(lk);
    }
    gaSrc(x, 'Your usual: the middle score of your other games in the same line and color when the middlegame starts, from any date or speed. Below: '+OU_DROP+'+ points of winning chances under your usual, like 45% when you usually have 60%. A loss before the middlegame counts too. Your better games: the ones at your usual or better. Scores: from your review first, then Lichess\u2019s analysis, then Opening checks.');
    if(U.rows.length) x.appendChild(ghEl('p', 'ct-vs ga-cov', 'Red: where this game left your better games. Green: the move most of them played.'));
    frag.appendChild(c);
  }
  // the words for where the game left your better games
  function ouSplitWords(sp){
    if(!sp) return null;
    if(sp.at==null) return sp.end ? { a:'Lost from a position your better games also reached', b:'' }
      : { a:'The same position as your better games where the middlegame starts', b:sp.src ? 'Its score comes from another source than theirs' : '' };
    const w = sp.who==='opp' ? 'Their ' : 'Your ';
    const P = sp.who==='opp' ? { in:'in your lines', out:'not in your lines', past:'after your prep' } : { in:'one of your lines', out:'not your line', past:'after your prep' };
    const a = w+rpMoveText(sp.at, sp.mv)+(sp.prep && P[sp.prep] ? ' \u00b7 '+P[sp.prep] : '');
    const b = sp.alt.length ? 'Your better games here: '+sp.alt.map(m=> rpMoveText(sp.at, m.mv)+' \u00d7'+m.nb).join(' \u00b7 ') : '';
    return { a, b };
  }
  // the board's ply: before the move that left them; their shared checkpoint; a game lost early: its last position
  function ouBoardPly(y){
    const sp = ouRowSplit(y), x = EG.get(String(y.e.g.id));
    return sp && sp.at!=null ? sp.at : x && x.qa > 0 ? x.qa : gaToks(y.e.g).length;
  }
  function ouRowSplit(y){ if(y.sp===undefined) y.sp = ouSplit(y.e.g); return y.sp; }
  function gaOuCard(y){
    const e = y.e, g = e.g, r = y.r, W = ouSplitWords(ouRowSplit(y));
    const b = ghEl('button', 'ct-m ga-mm ga-ou');
    b.type = 'button'; b.dataset.act = 'ouopen';
    b.dataset.gid = String(g.id);
    b.dataset.fid = 'ou|'+g.id;
    b.appendChild(ghEl('span', 'ct-mbd'));
    const L = [];
    if(W){ L.push(W.a); if(W.b) L.push(W.b); }
    L.push((r.open ? 'Lost before a middlegame' : 'Out of the opening: '+ouPawns(r.my, r.mt))+' \u00b7 your usual '+ouPawns(r.usual));
    L.push(y.K.label);
    const opp = ghoOppOf(g);
    L.push(ctDay(e.at)+(e.speed ? ' \u00b7 '+gaSpeedW(e.speed) : '')+(opp ? ' \u00b7 vs '+opp : '')+' \u00b7 '+ctRes(e.res));
    const l1 = ghEl('span', 'ct-mmv ga-ml1');
    l1.appendChild(ghEl('b', '', L[0]));
    b.appendChild(l1);
    L.slice(1).forEach(t=> b.appendChild(ghEl('span', 'ct-mft', t)));
    b.setAttribute('aria-label', L.join('. ')+'. Open the review there');
    return b;
  }
  // the board the card was drawn with (its split, not a newer model's): before the move that left your better games, that
  // move (red) and theirs (green); your side at the bottom
  function gaOuFill(root){
    const fill = (bd)=>{
      if(bd.firstChild || !bd.isConnected) return;
      const card = bd.closest('.ct-m'), y = card && GA.ouby ? GA.ouby.get(card.dataset.fid) : null;
      if(!y) return;
      const g = y.e.g, sp = ouRowSplit(y), flip = y.e.color==='black', p = ouBoardPly(y);
      const key = g.id+'|'+p+'|'+(flip ? 1 : 0)+'|'+(sp && sp.at!=null ? sp.mv+'>'+(sp.alt[0] ? sp.alt[0].mv : '') : '');
      let mb = GA_OUB.get(key);
      if(mb){ GA_OUB.delete(key); GA_OUB.set(key, mb); }
      else {
        const at = kmAt(g, p);
        if(!at) return;
        const arrows = [];
        if(sp && sp.at!=null){
          const arw = (san, c)=>{ const m = rpSanToMove(at.st, san); if(m){ const u = gzUci(m); arrows.push({ f:u.slice(0, 2), t:u.slice(2, 4), c }); } };
          if(sp.alt[0]) arw(sp.alt[0].mv, 'G');
          arw(sp.mv, 'R');
        }
        try{ mb = nbMiniBoard({ fen:at.fen, flip, arrows, squares:[], label:'', ply:null, line:null, extra:[] }); }catch(err){ return; }
        GA_OUB.set(key, mb);
        if(GA_OUB.size > 40) GA_OUB.delete(GA_OUB.keys().next().value);
      }
      bd.appendChild(mb);
    };
    const list = root.querySelectorAll('.ct-mbd');
    if(!('IntersectionObserver' in window)){ list.forEach(fill); return; }
    if(!GA_OUIO){
      const cb = (ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ GA_OUIO.unobserve(en.target); fill(en.target); } }); };
      try{ GA_OUIO = new IntersectionObserver(cb, { root:document, rootMargin:'600px 0px' }); }catch(e){ GA_OUIO = new IntersectionObserver(cb, { rootMargin:'600px 0px' }); }
    }
    list.forEach(bd=>{ if(!bd.firstChild) GA_OUIO.observe(bd); });
  }
  // the review at the board's position (before the move: Right plays it); back here at this card
  GA_ACTS.ouopen = (t)=>{
    const y = GA.ouby && GA.ouby.get(t.dataset.fid);
    if(!y) return;
    GA.back = { y:window.scrollY, fid:t.dataset.fid };
    GA.y = null;
    ghOpenGame(y.e.g, { at:{ ply:ouBoardPly(y) } });
  };
  GA_ACTS.ouline = (t)=>{
    const k = t.dataset.line || '', cur = GA.ouSel || '';
    GA.ou = { line:k===cur && k ? '' : k, shown:0 };
    gaDrawOne(GA.model, 'ga-ou');
    const el = Array.from(document.querySelectorAll('#ga-ou [data-fid]')).find(z=> z.dataset.fid===t.dataset.fid);
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  };
  // more boards; the keyboard goes to the first new one (else the next Show more)
  GA_ACTS.oumore = ()=>{
    const N = gaPhone() ? 6 : 12, line = GA.ouSel || '', cur = GA.ou && GA.ou.line===line ? GA.ou : { line, shown:0 }, prev = document.querySelectorAll('#ga-ou .ga-ou[data-fid]').length;
    GA.ou = { line, shown:Math.max(N, cur.shown || 0, prev) + N };
    gaDrawOne(GA.model, 'ga-ou');
    const cards = document.querySelectorAll('#ga-ou .ga-ou[data-fid]'), el = cards[prev] || document.querySelector('#ga-ou [data-fid="oumore"]');
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  };
