  // ---- How often each piece moves (gaPf*, 2026-11-24; the user: "along with piece accuracy, can we also include piece frequency? The percentage of how
  // many times I move a piece during the game"): the card's other view. Each piece's share of your moves, in the whole game and in each phase, your moves
  // a game and your opponents' share in the same games: every game of the window with a move, reviewed or not. The piece and the phase are the accuracy's.
  // A game is counted once, both colors, in the phases' own pass (egOf: x.pf); the card adds the games up when it is drawn. Never the engine. ----
  var GA_PF_G = 20, GA_PF_GAP = 5, GA_PF_MIN = 4.5, GA_PF_PC = 10, GA_PF_Z = 3.5;      // what the sentence names: a phase 20 games reached; 5 points as shown and 4.5 unrounded; 10 moves of the piece on the larger side; 3.5 standard errors, game by game
  var GA_PF_MV = 8, GA_PF_N = 20;                         // what a share opens: games with 8 of your moves there; the 20 (a quarter at most) that go furthest, with those level with the last of them half of the games at most
  var GA_PF = new WeakMap();                              // a game whose moves the pass couldn't all replay: its counts (no phases), by its moves
  var GA_PFW = [['Your pawns make', 'pawns'], ['Your knights make', 'knights'], ['Your bishops make', 'bishops'], ['Your rooks make', 'rooks'], ['Your queen makes', 'queens'], ['Your king makes', 'kings']];
  var GA_PFH = ['opening', 'middlegame', 'endgame'];
  function gaPfOn(){ return !!(GH_UI.gaf && GH_UI.gaf['ga-pcf']===1); }
  // a game's counts: [color*24 + piece*4 + column] (0 White; column 0 the whole game, 1-3 the phases), then the king's answers to a check
  // [48 + color*4 + column]. x: egOf's record (its phases only when every move was replayed)
  function gaPfCount(toks, x){
    const c = new Uint16Array(56), B = x && x.all ? hpfBounds({ mid:x.m, end:x.s, N:x.n }) : null;
    for(let i = 0; i < toks.length; i++){
      const s = i & 1, t = gaPcPiece(toks[i]), k = gaPcCol(B, i + 1), q = s*24 + t*4, chk = t===5 && i && toks[i - 1].indexOf('+') > 0;
      c[q]++;
      if(k) c[q + k]++;
      if(chk){ c[48 + s*4]++; if(k) c[48 + s*4 + k]++; }
    }
    return c;
  }
  // the counts of a game the pass has read (null: not yet); .length 56; ph: whether its phases count
  function gaPfOf(g){
    const x = EG.get(g.id);
    if(!x || !x.pf) return null;
    if(x.all && x.n===gaPlies(g)) return x.pf;
    let o = GA_PF.get(g);
    if(!o || o.mv!==g.moves){ o = { mv:g.moves, c:gaPfCount(gaToks(g), null) }; GA_PF.set(g, o); }
    return o.c;
  }
  // a window's numbers (kept with the model): each cell your moves y and theirs o, what its standard error needs, and how many games lie at each
  // whole percent or over (hi) and at it or under (lo); n, o: all moves a column, yours and theirs; g: the games with a move of yours there.
  // A seventh row (6): the king's moves that don't answer a check. Those are what the sentence and the king's links are about (gaPfZ): on the user's
  // archive 6 of the 10 points between the kings in the endgame are checks answered, the loser's king being chased
  function gaPfModel(md){
    if(md.pf) return md.pf;
    const K = md.pf = { ph:egReady(), games:0, wait:0, none:0, miss:0, n:[0, 0, 0, 0], o:[0, 0, 0, 0], g:[0, 0, 0, 0], el:[0, 0, 0, 0], nn:[0, 0, 0, 0], mm:[0, 0, 0, 0], nm:[0, 0, 0, 0],
      named:null, wide:null, cols:[],
      cells:[0, 1, 2, 3, 4, 5, 6].map(()=> [0, 1, 2, 3].map(()=> ({ y:0, o:0, yy:0, oo:0, yo:0, yn:0, ym:0, on:0, om:0, hi:new Uint32Array(101), lo:new Uint32Array(101) }))) };
    if(!K.ph) return K;
    const Y = [0, 0, 0, 0, 0, 0, 0], O = [0, 0, 0, 0, 0, 0, 0];
    md.W.forEach(e=>{
      const g = e.g, c = gaPfOf(g);
      if(!c){ if(gaPlies(g)) K.wait++; else K.none++; return; }
      const a = e.color==='white' ? 0 : 24, b = 24 - a, x = EG.get(g.id);
      K.games++;
      if(!(x.all && x.n===gaPlies(g))) K.miss++;
      for(let k = 0; k < 4; k++){
        let n = 0, m = 0;
        for(let t = 0; t < 6; t++){ n += Y[t] = c[a + t*4 + k]; m += O[t] = c[b + t*4 + k]; }
        if(!n && !m) continue;
        K.n[k] += n; K.o[k] += m; K.nn[k] += n*n; K.mm[k] += m*m; K.nm[k] += n*m;
        if(n) K.g[k]++;
        const el = n >= GA_PF_MV;
        if(el) K.el[k]++;
        Y[6] = Y[5] - c[48 + (a ? 4 : 0) + k]; O[6] = O[5] - c[48 + (b ? 4 : 0) + k];
        for(let t = 0; t < 7; t++){
          const z = K.cells[t][k], y = Y[t], o = O[t];
          z.y += y; z.o += o; z.yy += y*y; z.oo += o*o; z.yo += y*o; z.yn += y*n; z.ym += y*m; z.on += o*n; z.om += o*m;
          if(el){ z.hi[Math.floor(100*y/n)]++; z.lo[Math.ceil(100*y/n)]++; }
        }
      }
    });
    gaPfNamed(K);
    return K;
  }
  function gaPfZ(K, t, k){ return K.cells[t===5 ? 6 : t][k]; }
  // the standard error (in points) of your share less theirs, the games being the sample (each game's own distance from the two shares)
  function gaPfSe(K, t, k){
    const z = gaPfZ(K, t, k), N = K.n[k], M = K.o[k], p = z.y / N, q = z.o / M;
    const a = z.yy - 2*p*z.yn + p*p*K.nn[k], b = z.oo - 2*q*z.om + q*q*K.mm[k], x = z.yo - q*z.ym - p*z.on + p*q*K.nm[k];
    return 100*Math.sqrt(Math.max(0, a / (N*N) + b / (M*M) - 2*x / (N*M)));
  }
  // K.named: the biggest difference between you and your opponents that is 5 points or more as shown (4.5 or more unrounded), rests on 10 moves of the
  // piece or more and is 3.5 standard errors or more, in a phase 20 games reached; K.wide: the widest as shown, whatever the test says (big: 5 points;
  // few: only the 10 moves are missing). The king's are its moves that don't answer a check. (Over the user's 2,351 games the same difference moved 1 to
  // 4 points from month to month in the opening and middlegame and 2 to 10 in the endgame: a margin alone would name that; with 3 standard errors
  // windows of 25-100 games with the two players shuffled still named something 7-8% of the time, with 3.5 2-3%.)
  function gaPfNamed(K){
    const R = Math.round;
    for(let k = 1; k < 4; k++){
      if(K.g[k] < GA_PF_G || !K.o[k]) continue;
      K.cols.push(k);
      for(let t = 0; t < 6; t++){
        const z = gaPfZ(K, t, k), p = 100*z.y / K.n[k], q = 100*z.o / K.o[k], d = p - q, s = Math.abs(R(p) - R(q)), x = { t, c:k, d, s };
        x.big = s >= GA_PF_GAP && Math.abs(d) >= GA_PF_MIN - GA_EPS;
        const enough = (d > 0 ? z.y : z.o) >= GA_PF_PC, sure = x.big && Math.abs(d) >= GA_PF_Z*gaPfSe(K, t, k) - GA_EPS;
        x.few = sure && !enough;
        if(!K.wide || s > K.wide.s || (s===K.wide.s && Math.abs(d) > Math.abs(K.wide.d))) K.wide = x;
        if(sure && enough && (!K.named || Math.abs(d) > Math.abs(K.named.d))) K.named = x;
      }
    }
  }
  // "31%", "<1%" for a share that rounds to nothing
  function gaPfPct(y, n){ const v = Math.round(100*y / n); return y && !v ? '<1%' : v+'%'; }
  function gaPfPer(y, g){ const v = Math.round(10*y / g); return y && !v ? '<0.1' : (v / 10).toFixed(1); }
  function gaPfSay(K, md){
    if(!K.ph || (!K.games && K.wait)) return gaPhRead(md);
    if(!K.games) return md.W.length===1 ? 'This game has no moves.' : 'None of these '+ghoN(md.W.length, 'game')+' has a move.';
    if(!K.cols.length) return 'The biggest difference from your opponents shows once '+GA_PF_G+' games reach a phase; '+ghoN(K.games, 'game')+' here.';
    const x = K.named, w = K.wide, N = (n)=> n.toLocaleString('en-US'), NC = 'answers to a check left out';
    // the kings' gap in the table when it is wider than the sentence's: what it is without the answers to a check
    const king = (s, own)=>{
      let b = null;
      K.cols.forEach(k=>{ const z = K.cells[5][k], g = Math.abs(Math.round(100*z.y / K.n[k]) - Math.round(100*z.o / K.o[k])); if(g > s && !(own && own.t===5 && own.c===k) && (!b || g > b.g)) b = { g, k }; });
      if(!b) return '';
      const z = K.cells[5][b.k], f = K.cells[6][b.k], P = (q)=> gaPfPct(q.y, K.n[b.k])+' and '+gaPfPct(q.o, K.o[b.k]);
      return ' The kings\u2019 '+P(z)+' in '+GA_PHW[b.k - 1]+' are '+P(f)+' with '+NC+'.';
    };
    if(x){
      const z = gaPfZ(K, x.t, x.c), W = GA_PFW[x.t][0];
      return (x.t===5 ? NC[0].toUpperCase()+NC.slice(1)+', '+W[0].toLowerCase()+W.slice(1) : W)+' '+gaPfPct(z.y, K.n[x.c])+' of your '+GA_PFH[x.c - 1]+' moves, your opponents\u2019 '+GA_PFW[x.t][1]+' '+gaPfPct(z.o, K.o[x.c])+' of theirs: '+
        N(z.y)+' of your '+N(K.n[x.c])+' and '+N(z.o)+' of their '+N(K.o[x.c])+', in '+ghoN(K.g[x.c], 'game')+'.'+king(x.s, x);
    }
    if(w.big){
      const z = gaPfZ(K, w.t, w.c);
      return 'No piece stands out: the widest difference, '+GA_PFW[w.t][1].replace(/^(queen|king)s$/, 'the $1')+' in '+GA_PHW[w.c - 1]+' ('+(w.t===5 ? NC+': ' : '')+gaPfPct(z.y, K.n[w.c])+' of your moves, '+gaPfPct(z.o, K.o[w.c])+' of theirs), '+
        (w.few ? 'rests on only '+ghoN(w.d > 0 ? z.y : z.o, 'move') : 'could be chance in '+ghoN(K.g[w.c], 'game'))+'.'+king(w.s, w);
    }
    const ph = K.cols.length===3 ? 'each phase' : K.cols.map(k=> GA_PHW[k - 1]).join(' and ');
    return 'No piece stands out: in '+ph+' you and your opponents move every piece about as often, '+(w.s ? 'within '+ghoN(w.s, 'point') : 'to the point')+', in '+ghoN(K.games, 'game')+'.'+king(w.s, null);
  }
  // what a share opens: the games with 8 or more of your moves there where the piece moved most (20 of them, a quarter at most, and those level with the
  // last of them); where the sentence says it moved less than theirs, least. The king: its moves that don't answer a check. null: nothing worth opening
  // (or the level ones make it more than half of the games)
  function gaPfLink(K, t, k){
    const z = gaPfZ(K, t, k), want = Math.min(GA_PF_N, Math.floor(K.el[k] / 4)), low = !!K.named && K.named.t===t && K.named.c===k && K.named.d < 0, av = 100*z.y / K.n[k];
    if(want < 3) return null;
    let n = 0;
    for(let i = 0; i <= 100; i++){
      const p = low ? i : 100 - i;
      n += low ? z.lo[p] : z.hi[p];
      if(n >= want) return (low ? p < av : p > av) && 2*n <= K.el[k] ? { k:(low ? 'l' : 'h')+p, n, p, low } : null;
    }
    return null;
  }
  // the drill-down atom pf:<piece><column>:<h|l><percent>: at least / at most that share of 8 or more of your moves (a king's answers to a check left out)
  function gaPfAtom(g, u, v){
    const m = /^([pnbrqk])([aome]):([hl])(\d+)$/.exec(v), c = m ? gaPfOf(g) : null;
    if(!c) return false;
    const a = ghMyColor(g, u)==='white' ? 0 : 24, k = 'aome'.indexOf(m[2]), y = c[a + 'pnbrqk'.indexOf(m[1])*4 + k] - (m[1]==='k' ? c[48 + (a ? 4 : 0) + k] : 0);
    let n = 0;
    for(let t = 0; t < 6; t++) n += c[a + t*4 + k];
    return n >= GA_PF_MV && (m[3]==='h' ? 100*y >= Number(m[4])*n : 100*y <= Number(m[4])*n);
  }
  function gaPfLabel(v){
    const m = /^([pnbrqk])([aome]):([hl])(\d+)$/.exec(v);
    if(!m) return '';
    const p = Number(m[4]), ph = m[2]==='a' ? '' : GA_PFH['ome'.indexOf(m[2])]+' ';
    return GA_PCT['pnbrqk'.indexOf(m[1])][2].replace(/ moves$/, '')+(m[1]==='k' ? ', not answering a check' : '')+': '+(m[3]==='l' && !p ? 'never moved, in games with '+GA_PF_MV+' or more '+ph+'moves of yours' :
      (m[3]==='l' ? p+'% or less of' : p===100 ? 'all' : p+'% or more of')+' your '+ph+'moves, in games with '+GA_PF_MV+' or more of them');
  }
  function gaDrawPf(md, frag){
    const K = gaPfModel(md), c = gaPcHead(gaCard('ga-pc', 'How often each piece moves', '', true)), wds = 'in '+gaWinWords(md.v), N = (n)=> n.toLocaleString('en-US');
    const say = gaSay(c, { t:md.W.length ? gaPfSay(K, md) : '', kind:'fact', bold:false }), x = gaX(c);
    frag.appendChild(c);
    if(!md.W.length) return;
    if(!K.ph){ say.classList.add('ga-phr'); return; }              // the phases' pass counts the moves: its line until it has read them (gaRender moves the count)
    if(K.games) x.appendChild(gaPcTable('How often each piece moves, by phase', (cell, t, k)=>{
      if(!K.n[k]){ cell.appendChild(gaPcNone('no moves')); return; }
      const thin = K.g[k] < GA_PF_G ? ' is-thin' : '', per = (n)=> gaPfPer(n, K.g[k]);
      if(t===6){
        const b = ghEl('span', 'ga-pcb ga-pfb is-sum is-all'+thin);
        b.appendChild(ghEl('span', 'ga-pcv', per(K.n[k])));
        b.appendChild(ghEl('span', 'ga-pcn', 'a game, in'));
        b.appendChild(ghEl('span', 'ga-pcn', ghoN(K.g[k], 'game')));
        cell.appendChild(b);
        return;
      }
      const z = K.cells[t][k], v = gaPfPct(z.y, K.n[k]), o = K.o[k] ? gaPfPct(z.o, K.o[k]) : '', L = gaPfLink(K, t, k), top = !!K.named && K.named.t===t && K.named.c===k;
      const b = L ? gaBtn('ga-pcb ga-pfb', '', 'go', 'pf|'+t+'|'+k) : ghEl('span', 'ga-pcb ga-pfb is-sum');
      b.className += thin+(top ? ' is-weak' : '');
      b.dataset.t = String(t); b.dataset.c = String(k); b.dataset.n = String(z.y); b.dataset.o = String(z.o);
      if(L){
        b.dataset.q = JSON.stringify({ ga:'pf:'+'pnbrqk'[t]+'aome'[k]+':'+L.k });
        b.dataset.g = String(L.n);
        b.setAttribute('aria-label', GA_PCT[t][1]+(k ? ' in '+GA_PHW[k - 1] : '')+': '+v+' of your moves, '+per(z.y)+' a game'+(o ? '; opponents '+o : '')+(top ? ', your biggest difference' : '')+(thin ? '; fewer than '+GA_PF_G+' games' : '')+
          '. '+gaOpenLab(L.n, 'where it '+(L.low && !L.p ? 'never moved' : 'made '+(L.p===100 ? 'all' : L.p+'% or '+(L.low ? 'less' : 'more')+' of')+' your moves')+(t===5 ? ', answers to a check left out' : '')+' ('+GA_PF_MV+' or more moves of yours'+(k ? ' there' : '')+')', wds));
      }
      b.appendChild(ghEl('span', 'ga-pcv', v));
      const r = ghEl('span', 'ga-pcn', per(z.y));             // the words, and the shorter ones a phone shows
      r.appendChild(ghEl('span', 'ga-pfl', ' a game'));
      r.appendChild(ghEl('span', 'ga-pfs', '/game'));
      b.appendChild(r);
      if(o){
        const q = ghEl('span', 'ga-pcn ga-pfo');
        q.appendChild(ghEl('span', 'ga-pfl', 'opponents '));
        q.appendChild(ghEl('span', 'ga-pfs', 'opp. '));
        q.appendChild(document.createTextNode(o));
        b.appendChild(q);
      }
      cell.appendChild(b);
    }, 'ga-pft'));
    const cv = ghEl('p', 'ct-vs ga-cov');
    if(K.games){
      const all = K.games===md.W.length;
      if(all){ const b = gaGo(N(K.games), { ga:'all' }, 'pf|cov', gaOpenLab(K.games, '', wds).replace(/ {2,}/g, ' ')); b.dataset.n = String(K.games); cv.appendChild(b); }
      cv.appendChild(document.createTextNode((all ? '' : N(K.games)+' of '+N(md.W.length))+(md.W.length===1 ? ' game here counts' : ' games here count')+', reviewed or not: '+ghoN(K.n[0], 'move')+' of yours, '+N(K.o[0])+' of your opponents\u2019.'));
    }
    if(K.wait) cv.appendChild(document.createTextNode((cv.firstChild ? ' ' : '')+(K.wait===1 ? '1 isn\u2019t read yet.' : N(K.wait)+' aren\u2019t read yet.')));
    if(K.none) cv.appendChild(document.createTextNode((cv.firstChild ? ' ' : '')+(K.none===1 ? '1 has no moves.' : N(K.none)+' have no moves.')));
    if(K.miss) cv.appendChild(document.createTextNode(' The phases of '+ghoN(K.miss, 'game')+' can\u2019t be read: those moves count under All only.'));
    if(cv.firstChild) x.appendChild(cv);
    if(K.games) gaSrc(x, 'Share: the part of your moves made with that piece, like 30% for pawns. Under each share: how many times you move it a game, and your opponents\u2019 share in the same games. '+
      'No engine is needed, so every game counts. Castling counts as a king move, a promotion as a pawn move. '+
      'Top line: it names a piece you move clearly more or less often than your opponents, by too much to be luck. Outlined: the piece the top line names. Faint: too few games reach that phase. '+
      'Press a share to open the games where you moved that piece most, or least when the outlined share is below theirs.');
  }
  // ---- a cell's costliest moves as boards (#ga-pcm, under the card; the Moments pattern) ----
  var GA_PCIO = null, GA_PCB = new Map();       // the boards' observer; the boards drawn (60 kept)
  function gaPcSlot(md, frag){
    let box = document.getElementById('ga-pcm');
    if(!box){ box = ghEl('section', 'ct-card ga-mom ga-pcm ga-wide'); box.id = 'ga-pcm'; box.setAttribute('aria-labelledby', 'ga-pcm-h'); box.hidden = true; GA.pcsig = ''; }
    frag.appendChild(box);
  }
  // the moves of a cell that cost you 5 points or more, the costliest first (a tie: the newest game)
  function gaPcItems(md, t, c){
    const R = ojRevs(), out = [];
    md.W.forEach(e=>{
      const f = gaE(e.g, R), F = f && f.src ? f.pc : null, n = F ? F.p.length : 0, B = c && n ? gaPcBounds(f, e.g) : null;
      for(let i = 0; i < n; i++){
        if(!(F.w[i] >= GA_PC_COST) || (t < 6 && F.t[i]!==t) || (c && gaPcCol(B, F.p[i])!==c)) continue;
        out.push({ e, f, p:F.p[i], w:F.w[i], con:F.c ? F.c[i] : 0 });          // con: contested (gaPoFacts), the moves a weak spot is named from
      }
    });
    return out.sort((a, b)=> b.w - a.w || b.e.at - a.e.at || a.p - b.p);
  }
  function gaDrawPcm(){
    const box = document.getElementById('ga-pcm'), md = GA.model, K = md && md.pc, S = GA.pcs;
    if(!box) return;
    if(!S || !K || K.wait || !K.games || !K.cells[S.t][S.c].n){ if(box.firstChild) box.textContent = ''; if(!box.hidden) box.hidden = true; GA.pcsig = ''; return; }
    const fo = gaFolded('ga-pc');
    if(box.hidden!==fo) box.hidden = fo;
    if(GA.pcPs!==PIECE_SVG){ GA.pcPs = PIECE_SVG; GA.pcPsN = (GA.pcPsN || 0) + 1; GA_PCB.clear(); }
    const sig = GA.sig+'|'+JSON.stringify(S)+'|'+GA.pcPsN+'|'+(gaPhone() ? 1 : 0);
    if(sig===GA.pcsig && box.firstChild) return;
    const fa = document.activeElement, fid = fa && box.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
    GA.pcsig = sig;
    box.textContent = '';
    // a weak spot opens the moves it is named from, those in contested positions; the rest on a press (S.all)
    const A = gaPcItems(md, S.t, S.c), wk = K.weak.find(w=> w.t===S.t && w.c===S.c), C = wk ? A.filter(y=> y.con) : [], only = C.length > 0 && !S.all, cell = K.cells[S.t][S.c], nf = (n)=> n.toLocaleString('en-US');
    const L = only ? C : A, N = gaPhone() ? 6 : 12, shown = L.slice(0, Math.max(N, S.shown || 0));
    const head = ghEl('div', 'ct-mom-h ga-momh ga-pcmh'), ht = ghEl('div', ''), h = ghEl('h3', 'ct-h ga-qh', gaPcWords(S.t, S.c)+': your costliest moves');
    h.id = 'ga-pcm-h';
    ht.appendChild(h);
    const op = cell.g >= GA_PO_G && cell.og >= GA_PO_G ? ' Your opponents there: '+Math.round(cell.os / cell.on)+'%, '+ghoN(cell.on, 'move')+'.' : '';
    if(only) ht.appendChild(ghEl('p', 'ct-vs ga-cov', ghoN(L.length, 'move')+' of your '+nf(wk.Y.n)+' in contested positions cost you '+GA_PC_COST+' points of winning chances or more (10 to 90% before the move, not answering a check, 2 minutes or more on your clock). There you are at '+
      wk.my.toFixed(1)+'%, your opponents at '+wk.mo.toFixed(1)+'% ('+ghoN(wk.O.n, 'move')+').'));
    else if(L.length || op) ht.appendChild(ghEl('p', 'ct-vs ga-cov', (L.length ? ghoN(L.length, 'move')+' of '+nf(cell.n)+' cost you '+GA_PC_COST+' points of winning chances or more'+(wk ? ', '+nf(C.length)+' of them in contested positions' : '')+'.' : '')+op));
    if(C.length && C.length < A.length){
      const b = gaBtn('ct-l', only ? 'Show all '+nf(A.length) : 'Only the '+nf(C.length)+' in contested positions', 'pcall', 'pcall');
      b.setAttribute('aria-label', only ? 'Show all '+nf(A.length)+' moves that cost '+GA_PC_COST+' points or more' : 'Show only the '+nf(C.length)+' moves in contested positions');
      ht.appendChild(b);
    }
    head.appendChild(ht);
    const x = gaBtn('ct-l ga-pcx', 'Close', 'pcx', 'pcx');
    x.setAttribute('aria-label', 'Close the moves');
    head.appendChild(x);
    box.appendChild(head);
    if(!L.length) box.appendChild(ghEl('p', 'ga-ln', 'No move here cost you '+GA_PC_COST+' points or more.'));
    else {
      const grid = ghEl('div', 'ct-mgrid ga-mgrid');
      GA.pcby = new Map();
      shown.forEach(y=>{ const card = gaPcCard(y, S.c); GA.pcby.set(card.dataset.fid, y); grid.appendChild(card); });
      box.appendChild(grid);
      if(L.length > shown.length){
        const k = Math.min(N, L.length - shown.length), acts = ghEl('div', 'ct-acts ga-macts'), b = gaBtn('ct-l ct-more', 'Show '+k+' more', 'pcmore', 'pcmore');
        b.setAttribute('aria-label', 'Show '+k+' more of '+L.length);
        acts.appendChild(b);
        box.appendChild(acts);
      }
      gaPcFill(grid);
    }
    if(fid){ const el = Array.from(box.querySelectorAll('[data-fid]')).find(y=> y.dataset.fid===fid) || x; try{ el.focus({ preventScroll:true }); }catch(e){} }
  }
  // one move: the position before it (your side at the bottom, the move in red), what it cost, the clock, the game (its phase in the All column)
  function gaPcCard(y, col){
    const e = y.e, g = e.g, me = e.color==='white' ? 'w' : 'b', toks = gaToks(g), p = y.p, f = y.f;
    const a = Math.round(gaPcWin(f.ev[p - 1], me)), z = Math.round(gaPcWin(f.ev[p], me));
    const b = ghEl('button', 'ct-m ga-mm is-x');
    b.type = 'button'; b.dataset.act = 'pcopen';
    b.dataset.gid = String(g.id); b.dataset.ply = String(p);
    b.dataset.fid = 'pcm|'+g.id+'|'+p;
    b.appendChild(ghEl('span', 'ct-mbd'));
    const opp = ghoOppOf(g), L = [ghClampLabel(p, toks[p - 1], 0)+' \u00b7 cost '+(a - z)+' points of winning chances', a+'% \u2192 '+z+'%'];
    const k = kmClock(g, p);
    if(k) L.push(gaClockW(k.me)+' left \u00b7 took '+gaTookW(k.spent));
    L.push(ctRes(e.res)+(opp ? ' vs '+opp : '')+' \u00b7 '+ctDay(e.at)+' \u00b7 '+GA_SRC_W[f.src]);
    const l1 = ghEl('span', 'ct-mmv ga-ml1');
    l1.appendChild(ghEl('b', '', L[0]));
    const c = col ? 0 : gaPcCol(gaPcBounds(f, g), p);
    if(c) l1.appendChild(ghEl('span', 'ct-mph', CT_PHASES[c - 1]));
    b.appendChild(l1);
    L.slice(1).forEach(t=> b.appendChild(ghEl('span', 'ct-mft', t)));
    b.setAttribute('aria-label', L[0]+', from '+a+'% to '+z+'%. '+L.slice(2).join('. ')+'. Open the review there');
    return b;
  }
  function gaPcFill(root){
    const fill = (bd, kept)=>{
      if(bd.firstChild || !bd.isConnected) return;
      const card = bd.closest('.ct-m'), y = card && GA.pcby ? GA.pcby.get(card.dataset.fid) : null;
      if(!y) return;
      const g = y.e.g, flip = y.e.color==='black', key = g.id+'|'+y.p+'|'+(flip ? 1 : 0);
      let mb = GA_PCB.get(key);
      if(mb){ GA_PCB.delete(key); GA_PCB.set(key, mb); }
      else if(kept) return;
      else {
        const at = kmAt(g, y.p - 1), m = at ? rpSanToMove(at.st, gaToks(g)[y.p - 1]) : null;
        if(!at) return;
        const u = m ? gzUci(m) : '';
        try{ mb = nbMiniBoard({ fen:at.fen, flip, arrows:u ? [{ f:u.slice(0, 2), t:u.slice(2, 4), c:'R' }] : [], squares:[], label:'', ply:null, line:null, extra:[] }); }catch(err){ return; }
        GA_PCB.set(key, mb);
        if(GA_PCB.size > 60) GA_PCB.delete(GA_PCB.keys().next().value);
      }
      bd.appendChild(mb);
    };
    const list = root.querySelectorAll('.ct-mbd');
    if(!('IntersectionObserver' in window)){ list.forEach(bd=> fill(bd)); return; }
    if(!GA_PCIO){
      const cb = (ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ GA_PCIO.unobserve(en.target); fill(en.target); } }); };
      try{ GA_PCIO = new IntersectionObserver(cb, { root:document, rootMargin:'600px 0px' }); }catch(e){ GA_PCIO = new IntersectionObserver(cb, { rootMargin:'600px 0px' }); }
    }
    list.forEach(bd=>{ fill(bd, true); if(!bd.firstChild) GA_PCIO.observe(bd); });
  }
  // the cells say which one is open
  function gaPcMark(){ const S = GA.pcs; document.querySelectorAll('#ga-pc .ga-pcb').forEach(b=>{ const v = S && Number(b.dataset.t)===S.t && Number(b.dataset.c)===S.c ? 'true' : 'false'; if(b.getAttribute('aria-expanded')!==v) b.setAttribute('aria-expanded', v); }); }
  function gaPcShut(){
    const S = GA.pcs;
    GA.pcs = null;
    gaPcMark();
    gaDrawPcm();
    const el = S ? document.querySelector('#ga-pc .ga-pcb[data-t="'+S.t+'"][data-c="'+S.c+'"]') : null;
    if(el) try{ el.focus({ preventScroll:true }); el.scrollIntoView({ block:'nearest' }); }catch(e){}
  }
  // a cell: its moves, scrolled to; the same cell again closes them
  GA_ACTS.pcc = (b)=>{
    const t = Number(b.dataset.t), c = Number(b.dataset.c);
    if(GA.pcs && GA.pcs.t===t && GA.pcs.c===c){ gaPcShut(); return; }
    GA.pcs = { t, c, shown:0 };
    gaPcMark();
    gaDrawPcm();
    const box = document.getElementById('ga-pcm');
    if(!box || box.hidden) return;
    window.scrollTo({ top:Math.max(0, window.scrollY + box.getBoundingClientRect().top - 12) });
    const el = box.querySelector('.ga-pcx');
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  };
  GA_ACTS.pcx = gaPcShut;
  // a weak spot's moves: those in contested positions, or every one (the keyboard stays on the button)
  GA_ACTS.pcall = ()=>{ const S = GA.pcs; if(!S) return; GA.pcs = { t:S.t, c:S.c, shown:0, all:!S.all }; gaDrawPcm(); };
  // more boards; the keyboard goes to the first new one
  GA_ACTS.pcmore = ()=>{
    const S = GA.pcs, N = gaPhone() ? 6 : 12, prev = document.querySelectorAll('#ga-pcm .ct-m').length;
    if(!S) return;
    GA.pcs = { t:S.t, c:S.c, shown:Math.max(N, S.shown || 0, prev) + N, all:!!S.all };
    gaDrawPcm();
    const el = document.querySelectorAll('#ga-pcm .ct-m')[prev] || document.querySelector('#ga-pcm .ga-pcx');
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  };
  // the review at the move (played, its badge on it); back here at this card
  GA_ACTS.pcopen = (b)=>{
    const y = GA.pcby && GA.pcby.get(b.dataset.fid);
    if(!y) return;
    GA.back = { y:window.scrollY, fid:b.dataset.fid };
    GA.y = null;
    ghOpenGame(y.e.g, { at:{ ply:y.p } });
  };
  GA_DRAW_CARDS.push(['ga-pc', gaDrawPc], ['ga-pcm', gaPcSlot]);
