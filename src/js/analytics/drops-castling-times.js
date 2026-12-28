  // ---- Where does my play drop? (6.9): engine numbers from ONE source per number (the main source: more games in the scope;
  // ties: Chess Arcade's review); games of more than 10 plies; the other source on its own line; chess.com's own accuracy apart ----
  function gaAccWho(src, n){ return src==='r' ? ghoN(n, 'reviewed game') : ghoN(n, 'game')+' analyzed on Lichess'; }
  // their numbers beside yours, each pair over the same games (those that hold both): K.po = { n, mean, y (the games with both accuracies), ph:[{ n, m, y,
  // blu (your blunders there), d, h, weak }], bins:[{ g, n, acc, yn, y }] (the games where both have a scored move there, pooled), blu (blunders a game,
  // every game) }: m, mean, acc theirs, y yours; null under GA_PO_G games. Where theirs shows, yours is the pair's and the list it opens is the pair's (acc:..b)
  function gaPoAcc(K, G){
    const B = G.filter(y=> y[1].acc!=null && y[1].oacc!=null), many = (n)=> n >= GA_PO_G, W = G.filter(y=> y[1].oa);
    const P = K.po = { n:B.length, mean:many(B.length) ? gaMean(B.map(y=> y[1].oacc)) : null, y:many(B.length) ? gaMean(B.map(y=> y[1].acc)) : null, ph:[], bins:[], blu:many(W.length) ? W.reduce((s, y)=> s + y[1].oa.blu, 0) / W.length : null };
    K.ph.forEach(q=>{
      const L = q.pr.slice().sort((a, b)=> a[0] - b[0]), n = L.length, D = L.map(x=> x[1] - x[2]), o = { n, m:many(n) ? gaMean(L.map(x=> x[2])) : null, y:many(n) ? gaMean(L.map(x=> x[1])) : null, blu:L.reduce((s, x)=> s + x[3], 0), weak:false };
      if(n >= GA_PO_PH){
        const h = Math.floor(n / 2), d = gaMean(D), se = Math.sqrt(D.reduce((s, v)=> s + (v - d)*(v - d), 0) / (n - 1) / n);
        o.d = d; o.se = se; o.h = [gaMean(D.slice(0, h)), gaMean(D.slice(h))];
        o.weak = d <= -GA_PO_GAP + GA_EPS && o.h[0] <= -GA_PO_H + GA_EPS && o.h[1] <= -GA_PO_H + GA_EPS && d <= -GA_PO_Z*se + GA_EPS;
      }
      P.ph.push(o);
    });
    for(let i = 0; i < 5; i++){
      let n = 0, loss = 0, yn = 0, yl = 0, g = 0;
      G.forEach(([, f])=>{ const a = f.bins[i], b = f.ob && f.ob[i]; if(!b || !b.n || !a.n) return; n += b.n; loss += b.loss; yn += a.n; yl += a.loss; g++; });
      P.bins.push({ g, n, yn, acc:many(g) ? hrAccuracy(loss, n) : null, y:many(g) ? hrAccuracy(yl, yn) : null });
    }
  }
  // the sentence's end: the phase you are behind in (the widest gap: GA_PO_GAP points, GA_PO_H in each half of the games, GA_PO_Z standard errors game by
  // game, from GA_PO_PH games that reach it), or how many more games it takes; nothing without their numbers
  function gaPoSay(K){
    if(!K.phReady || K.po.mean==null) return '';
    const W = ['opening', 'middlegame', 'endgame'], P = K.po.ph, ok = P.filter(o=> o.n >= GA_PO_PH), w = ok.filter(o=> o.weak).sort((a, b)=> a.d - b.d)[0];
    if(w) return ' You are behind them in the '+W[P.indexOf(w)]+', in both the older and the newer half of these games: '+w.y.toFixed(1)+' to '+w.m.toFixed(1)+' over '+ghoN(w.n, 'game')+'.';
    if(ok.length) return ' You are not clearly behind them in '+(ok.length===3 ? 'any phase' : ok.map(o=> 'the '+W[P.indexOf(o)]).join(' or '))+'.';
    const b = P.slice().sort((x, y)=> y.n - x.n)[0];
    return ' Too few games to name a weak phase: it takes '+GA_PO_PH+' that reach it, '+(GA_PO_PH - b.n)+' more for the '+W[P.indexOf(b)]+'.';
  }
  function gaModelAcc(md){
    const R = ojRevs(), K = md.acc = { wait:md.eunread > 0, S:{ r:[], l:[] }, P:{ r:[], l:[] }, waitP:0, cc:null, newL:null };
    md.eunreadP = 0;
    md.W.forEach(e=>{ const f = gaE(e.g, R); if(f && f.src && f.n > 10) K.S[f.src].push([e, f]); });
    md.P.forEach(e=>{ const f = gaE(e.g, R); if(!f){ md.eunreadP++; return; } if(f.src && f.n > 10) K.P[f.src].push([e, f]); });
    K.waitP = md.eunreadP;
    // chess.com's own accuracy: its own scale and its own line, on the Chess.com tab only
    if(GH_UI.site==='chesscom'){
      const ca = (L)=> L.map(e=>{ const a = e.g.ccAcc ? e.g.ccAcc[e.color] : null; return typeof a==='number' && isFinite(a) ? a : null; }).filter(a=> a!=null);
      const a = ca(md.W), b = ca(md.P);
      if(a.length) K.cc = { n:a.length, m:gaMean(a), pn:b.length, pm:gaMean(b) };
    }
    if(K.wait){ md.say['ga-acc'] = { t:'', kind:'wait', bold:false }; return; }
    // the newest loss (else game) without engine scores: one press of Review there
    md.W.forEach(e=>{ const f = gaE(e.g, R); if(!f || f.src) return; const k = e.res==='loss' ? 1 : 0, o = K.newL; if(!o || k > o.k || (k===o.k && e.at > o.e.at)) K.newL = { e, k }; });
    const src = K.S.r.length >= K.S.l.length ? 'r' : 'l', G = K.S[src], P = K.P[src];
    K.src = src;
    const accs = G.filter(y=> y[1].acc!=null).map(y=> y[1].acc), pacc = P.filter(y=> y[1].acc!=null).map(y=> y[1].acc);
    Object.assign(K, { G, accs, pacc, mean:gaMean(accs), pmean:gaMean(pacc) });
    // by phase (once the endgames pass has the games): the mean of each game's phase accuracy; blunders a game over the
    // games with that phase scored; bg: the games with a blunder in it (what its button opens)
    K.phReady = egReady();
    K.ph = [0, 1, 2].map(()=> ({ acc:[], blu:0, bg:0, pr:[] }));
    G.forEach(([e, f])=>{
      const ph = gaEngPh(f, e.g);
      if(!ph) return;
      const op = gaPoPh(f, e.g);
      ph.forEach((o, i)=>{ const q = K.ph[i]; if(o.acc!=null){ q.acc.push(o.acc); q.blu += o.blu; if(op && op[i]!=null) q.pr.push([e.at, o.acc, op[i], o.blu]); } if(o.blu > 0) q.bg++; });
    });
    gaPoAcc(K, G);
    // by move number: pooled over your scored moves in each stretch (not a mean of games)
    K.bins = [0, 1, 2, 3, 4].map(i=>{ let n = 0, loss = 0, g = 0; G.forEach(([, f])=>{ const B = f.bins[i]; if(B.n){ n += B.n; loss += B.loss; g++; } }); return { n, loss, g, acc:n ? hrAccuracy(loss, n) : null }; });
    // errors a game (Chess Arcade's cut-offs: a loss over 60, 100, 300)
    const err = (L)=>{ const o = { n:L.length, ina:0, mis:0, blu:0, bg:0 }; L.forEach(([, f])=>{ o.ina += f.all.ina || 0; o.mis += f.all.mis || 0; o.blu += f.all.blu; if(f.all.blu) o.bg++; }); return o; };
    K.err = err(G); K.perr = err(P);
    // the other source: one line of its own
    const os = src==='r' ? 'l' : 'r', oa = K.S[os].filter(y=> y[1].acc!=null).map(y=> y[1].acc);
    K.other = oa.length ? { src:os, n:oa.length, m:gaMean(oa) } : null;
    // A2: this window vs the one before (the means test, the main source only, neither window partly loaded), else the fallback
    const SW = { r:'Chess Arcade\u2019s reviews', l:'Lichess\u2019s analysis' };
    let s = null;
    if(md.v && !K.waitP && !md.partial && accs.length && pacc.length){
      const x = gaTestMean(accs, pacc);
      if(x.pass) s = { t:'Your accuracy is '+Math.round(K.mean)+' in '+gaWinWords(md.v)+', '+Math.round(K.pmean)+' in '+gaBeforeWords(md.v)+' ('+SW[src]+').', z:x.z, n:x.n, pick:false, kind:'test', bold:true };
    }
    if(!s){
      if(!md.W.length) s = { t:'', kind:'fact', bold:false };
      else if(!accs.length) s = { t:G.length ? 'No accuracy yet: too few of your moves have scores.' : md.mate && md.mate.games.length ? 'No accuracy yet: the games with engine scores here are 5 moves or shorter.'
        : 'No accuracy yet: none of these games has engine scores.', kind:'fact', bold:false };
      else if(accs.length < GHO_MIN) s = { t:'Only '+ghoN(accs.length, 'game')+' here '+(accs.length===1 ? 'has' : 'have')+' an accuracy; the numbers show from 5.', kind:'fact', bold:false };
      else {
        // beside your opponents, where enough games hold both (a phase with fewer: yours alone, as before)
        let th = K.po.mean!=null;
        const nx = K.phReady ? K.ph.map((o, i)=>{
          if(o.acc.length < GHO_MIN) return '';
          const po = K.po.ph[i], t = po.m!=null ? (th ? ' to ' : ' to your opponents\u2019 ')+Math.round(po.m) : '';
          if(t) th = true;
          return ['opening', 'middlegame', 'endgame'][i]+' '+Math.round(t ? po.y : gaMean(o.acc))+t;
        }).filter(Boolean) : [];
        s = { t:'Accuracy '+Math.round(K.po.mean!=null ? K.po.y : K.mean)+(K.po.mean!=null ? ' to your opponents\u2019 '+Math.round(K.po.mean) : '')+' over '+gaAccWho(src, K.po.mean!=null ? K.po.n : accs.length)+(nx.length ? ': '+nx.join(', ') : '')+'.'+gaPoSay(K), kind:'fact', bold:false };
      }
    }
    md.say['ga-acc'] = s;
  }
  function gaDrawAcc(md, frag){
    const K = md.acc, c = gaCard('ga-acc', 'Where does my play drop?', 'Engine numbers'), top = ghEl('div', 'ga-num'), wds = 'in '+gaWinWords(md.v);
    c.appendChild(top);
    if(K.wait){ gaReading(c, frag, gaRead(md, md.W.length - md.eunread)); return; }
    const src = K.src, SN = GA_SRC_W[src], pw = md.v==='year' ? 'in the same stretch before this year' : 'in the '+md.v+' days before', pre = 'prev:'+md.v+'+';
    const before = !!md.v && !K.waitP;
    if(K.accs.length >= GHO_MIN){
      const m = Math.round(K.mean);
      gaBigNum(top, String(m), { ga:'acc:a:'+src }, 'acc|big', gaOpenLab(K.accs.length, 'with an accuracy from '+SN, wds), K.accs.length, null, m, K.accs.length < 10);
      top.appendChild(ghEl('span', 'ct-what', 'accuracy over '+gaAccWho(src, K.accs.length)));
      if(K.po.mean!=null){ const t = ghEl('span', 'ct-vs ga-acop', K.po.n===K.accs.length ? 'Your opponents '+Math.round(K.po.mean)+' in the same games' : 'In the '+ghoN(K.po.n, 'game')+' with an accuracy for both: '+Math.round(K.po.y)+' to your opponents\u2019 '+Math.round(K.po.mean)); t.dataset.v = String(Math.round(K.po.mean)); t.dataset.n = String(K.po.n); top.appendChild(t); }
      if(before && K.pacc.length){
        const vs = ghEl('span', 'ct-vs ga-accp');
        vs.appendChild(document.createTextNode((K.pacc.length >= GHO_MIN ? Math.round(K.pmean)+' in ' : 'In ')+gaBeforeWords(md.v)+' ('));
        const b = gaGo(ghoN(K.pacc.length, 'game'), { date:'', ga:pre+'acc:a:'+src }, 'acc|prev', gaOpenLab(K.pacc.length, 'with an accuracy from '+SN, pw));
        b.dataset.n = String(K.pacc.length);
        vs.appendChild(b);
        vs.appendChild(document.createTextNode(')'));
        if(md.pw && gaPartialAt(md.L, md.pw[0])) vs.appendChild(ghEl('span', 'ga-soft', ' \u00b7 partly loaded'));
        top.appendChild(vs);
      }
    }
    gaSay(c, md.say['ga-acc']);
    const x = gaX(c);
    if(!md.W.length){ frag.appendChild(c); return; }
    // coverage: which games have engine scores, from which source (this card shows the main one), the rest as one list,
    // and the newest loss without them (Review is one press there; nothing starts the engine from here)
    const M = md.mate, no = md.W.length - M.games.length, cv = ghEl('p', 'ct-vs ga-cov');
    if(M.games.length){
      cv.appendChild(document.createTextNode('From '));
      cv.appendChild(gaGo(M.games.length.toLocaleString('en-US'), { ga:'eng:y' }, 'acc|cov', gaOpenLab(M.games.length, 'with engine scores', wds)));
      const by = [], nr = K.S.r.length, nl = K.S.l.length, sh = M.games.length - nr - nl;        // this card: more than 10 plies (5.5)
      if(nr) by.push(nr+' reviewed by Chess Arcade'+(src==='r' ? ' (shown here)' : ''));
      if(nl) by.push(nl+' analyzed on Lichess'+(src==='l' ? ' (shown here)' : ''));
      if(sh > 0) by.push(sh+' of 5 moves or fewer (left out)');
      cv.appendChild(document.createTextNode(' of '+ghoN(md.W.length, 'game')+' with engine scores: '+by.join(', ')+'.'));
    }
    if(no){
      if(M.games.length) cv.appendChild(document.createTextNode(' '));
      const b = gaGo(no.toLocaleString('en-US')+' not scored', { ga:'eng:n' }, 'acc|no', gaOpenLab(no, 'with no engine scores', wds));
      b.dataset.n = String(no);
      cv.appendChild(b);
      cv.appendChild(document.createTextNode('.'));
    }
    x.appendChild(cv);
    if(K.newL){
      const p = ghEl('p', 'ga-ln'), w = K.newL.k ? 'Review your newest loss without them' : 'Review your newest game without them';
      const b = gaBtn('ct-l', w, 'mnew', 'acc|new');
      b.dataset.gid = String(K.newL.e.g.id);
      b.setAttribute('aria-label', w.replace('without them', 'without engine scores')+': open it in the review');
      p.appendChild(b);
      x.appendChild(p);
    }
    if(K.other){
      const p = ghEl('p', 'ct-vs ga-acco'), on = GA_SRC_W[K.other.src];
      p.appendChild(document.createTextNode(on+': '+(K.other.n >= GHO_MIN ? 'accuracy '+Math.round(K.other.m)+' over ' : '')));
      const b = gaGo(ghoN(K.other.n, 'game'), { ga:'acc:a:'+K.other.src }, 'acc|other', gaOpenLab(K.other.n, 'with an accuracy from '+on, wds));
      b.dataset.n = String(K.other.n);
      p.appendChild(b);
      p.appendChild(document.createTextNode('.'));
      x.appendChild(p);
    }
    if(K.accs.length >= GHO_MIN || K.G.length >= GHO_MIN){
      // 1. by phase
      if(!K.phReady) x.appendChild(ghEl('p', 'ga-ln ga-soft ga-phr', gaPhRead(md)));
      else {
        const box = ghEl('div', 'ga-acb');
        box.appendChild(ghEl('p', 'ct-k', 'By phase'));
        ['Opening', 'Middlegame', 'Endgame'].forEach((w, i)=>{
          const o = K.ph[i], k = 'ome'[i];
          if(!o.acc.length && !o.bg) return;
          const r = ghEl('div', 'ga-acr'+(o.acc.length < 10 ? ' is-thin' : ''));
          r.dataset.k = k;
          r.appendChild(ghEl('span', 'ga-acl', w));
          const v = ghEl('span', 'ga-acv'), po = K.po.ph[i], two = po.m!=null, n = two ? po.n : o.acc.length, bth = two && n!==o.acc.length;          // beside theirs: the games that hold both
          if(o.acc.length >= GHO_MIN){ const m = Math.round(two ? po.y : gaMean(o.acc)), b = gaGo(String(m), { ga:'acc:'+k+':'+src+(bth ? 'b' : '') }, 'acc|ph|'+k, gaOpenLab(n, 'with an accuracy '+(bth ? 'for both of you ' : '')+'in '+GA_PHW[i]+' from '+SN, wds)); b.dataset.n = String(n); b.dataset.v = String(m); v.appendChild(b); }
          else v.textContent = '\u2014';
          r.appendChild(v);
          const op = ghEl('span', 'ga-aco', two ? 'opponents '+Math.round(po.m) : '');
          if(two){ op.dataset.v = String(Math.round(po.m)); op.dataset.n = String(po.n); }
          r.appendChild(op);
          r.appendChild(ghEl('span', 'ga-acg', ghoN(n, 'game')));
          const bl = ghEl('span', 'ga-acx');
          if(o.bg && o.acc.length){
            const b = gaGo((two ? po.blu / n : o.blu / o.acc.length).toFixed(1), { ga:'blu:'+k+':'+src }, 'acc|blu|'+k, gaOpenLab(o.bg, 'with a blunder in '+GA_PHW[i]+', from '+SN, wds));
            b.dataset.n = String(o.bg);
            bl.appendChild(b);
            bl.appendChild(document.createTextNode(' blunders a game'));
          } else if(o.bg){
            const b = gaGo(ghoN(o.bg, 'game'), { ga:'blu:'+k+':'+src }, 'acc|blu|'+k, gaOpenLab(o.bg, 'with a blunder in '+GA_PHW[i]+', from '+SN, wds));
            b.dataset.n = String(o.bg);
            bl.appendChild(b);
            bl.appendChild(document.createTextNode(' with a blunder'));
          } else bl.textContent = 'no blunders';
          r.appendChild(bl);
          box.appendChild(r);
        });
        x.appendChild(box);
      }
      // 2. by move number (pooled: 30 scored moves to show, faint under 100)
      const bx = ghEl('div', 'ga-acb');
      bx.appendChild(ghEl('p', 'ct-k', 'By move number'));
      const bins = ghEl('div', 'ga-bins');
      ['1-10', '11-20', '21-30', '31-40', '41+'].forEach((w, i)=>{
        const B = K.bins[i], cell = ghEl('div', 'ga-bin'+(B.n < 100 ? ' is-thin' : ''));
        cell.dataset.i = String(i + 1);
        cell.appendChild(ghEl('span', 'ga-binl', 'Moves '+w));
        const v = ghEl('span', 'ga-acv');
        const bo = K.po.bins[i], two = bo.acc!=null, bth = two && bo.g!==B.g;          // beside theirs: the games where you both have a scored move there
        if(B.n >= 30){ const m = Math.round(two ? bo.y : B.acc), g = two ? bo.g : B.g, b = gaGo(String(m), { ga:'acc:'+(i + 1)+':'+src+(bth ? 'b' : '') }, 'acc|bin|'+(i + 1), gaOpenLab(g, 'with a scored move of '+(bth ? 'both of you' : 'yours')+' in moves '+w+', from '+SN, wds)); b.dataset.n = String(g); b.dataset.v = String(m); v.appendChild(b); }
        else v.textContent = '\u2014';
        cell.appendChild(v);
        cell.appendChild(ghEl('span', 'ga-soft', ghoN(two ? bo.yn : B.n, 'move')));
        if(two){ const t = ghEl('span', 'ga-soft ga-bino', 'opponents '+Math.round(bo.acc)+' '); t.appendChild(ghEl('span', 'ga-nw', 'of '+bo.n.toLocaleString('en-US'))); t.dataset.v = String(Math.round(bo.acc)); t.dataset.n = String(bo.n); cell.appendChild(t); }
        bins.appendChild(cell);
      });
      bx.appendChild(bins);
      x.appendChild(bx);
      // 3. errors a game, and blunders a game in the window before
      const E = K.err;
      if(E.n){
        const p = ghEl('p', 'ga-ln ga-err'), f1 = (v)=> (v / E.n).toFixed(1);
        p.appendChild(document.createTextNode(f1(E.ina)+' inaccuracies and '+f1(E.mis)+' mistakes a game. '));
        // (2026-11-26) its blunders a game, before and beside your opponents', moved to How often do I blunder? (one count of your ?? on the
        // Overview: Blunder Forensics' rule, per 100 moves in the balance); the phases keep theirs
        { const b = gaBtn('ct-l ga-errbf', 'Your ?? rate: How often do I blunder?', 'bfcard', 'acc|blu'); b.dataset.val = 'ga-blu'; p.appendChild(b); }
        x.appendChild(p);
      }
    }
    // 4. the Chess.com tab: chess.com's own accuracy, its own scale (never averaged with the rows above)
    if(K.cc){
      const C = K.cc, p = ghEl('p', 'ga-ln ga-cca');
      p.appendChild(document.createTextNode('chess.com\u2019s accuracy: '+(C.n >= GHO_MIN ? Math.round(C.m)+' ' : '')+'('));
      const b = gaGo(ghoN(C.n, 'game'), { ga:'cca' }, 'acc|cca', gaOpenLab(C.n, 'with chess.com\u2019s accuracy for you', wds));
      b.dataset.n = String(C.n);
      p.appendChild(b);
      p.appendChild(document.createTextNode(')'));
      if(md.v && C.pn){
        p.appendChild(document.createTextNode(', was '+(C.pn >= GHO_MIN ? Math.round(C.pm)+' ' : '')+'('));
        const b2 = gaGo(ghoN(C.pn, 'game'), { date:'', ga:'prev:'+md.v+'+cca' }, 'acc|cca|prev', gaOpenLab(C.pn, 'with chess.com\u2019s accuracy for you', pw));
        b2.dataset.n = String(C.pn);
        p.appendChild(b2);
        p.appendChild(document.createTextNode(')'));
      }
      p.appendChild(document.createTextNode('.'));
      x.appendChild(p);
    }
    gaSrc(x, 'Accuracy: how close your moves came to the engine\u2019s best, from 0 to 100, as in the game review. Inaccuracy: a move that gave away more than three-quarters of a pawn. Mistake: more than 1.15 pawns. Blunder: more than 3.15 pawns. '+
      'Faint: too few games or moves to trust much. Sources: your Chess Arcade reviews or Lichess\u2019s analysis, whichever covers more of these games; the other gets its own line. '+
      'Opponents: the same numbers for their moves in the same games. Weak phase: a phase where you trail your opponents by too much to be luck.');
    frag.appendChild(c);
  }

  // ---- Do I castle in time? (6.10): your first castling move and its phase (the position before it), games of 30+ plies ----
  var GA_CASW = [['o', 'In the opening', 'where you castled in the opening'], ['m', 'In the middlegame', 'where you castled in the middlegame'], ['e', 'In the endgame', 'where you castled in the endgame'], ['n', 'Never', 'where you never castled']];
  function gaModelCas(md){
    const T = { o:gaT(), m:gaT(), e:gaT(), n:gaT() }, K = md.cas = { wait:md.unread > 0, ready:egReady(), T, short:0, unph:0, n:0, long:0 };
    if(K.wait){ md.say['ga-cas'] = { t:'', kind:'wait', bold:false }; return; }
    md.W.forEach(e=>{
      const f = e.x;
      if(!f) return;
      if(f.n < 30){ K.short++; return; }
      K.long++;
      if(!f.cas){ gaAdd(T.n, e.res); return; }
      const x = EG.get(e.g.id);
      if(!x || !(x.n >= 0) || !x.all){ K.unph++; return; }
      gaAdd(T['ome'[hpfPhaseOf({ mid:x.m, end:x.s, N:x.n }, f.cas - 1)]], e.res);
    });
    K.n = T.o.n + T.m.n + T.e.n + T.n.n;
    let s = null;
    if(K.ready && K.n){
      // S1: castled in the opening vs later or never (k 2)
      const later = gaSum([T.m, T.e, T.n]), x = gaTestScore(later, T.o, 0, 2);
      if(x.pass && !md.partial) s = { t:'You score '+Math.round(gaSc(later)*100)+'% when you castle later or not at all, '+Math.round(gaSc(T.o)*100)+'% when you castle in the opening.', z:x.z, n:x.n, pick:false, kind:'test', bold:true };
      else if(K.n >= GHO_MIN) s = { t:'You castle in the opening in '+Math.round(100*T.o.n/K.n)+'% of your games.', kind:'fact', bold:false };
      else s = { t:ghoN(K.n, 'game')+' of 15 moves or more here.', kind:'fact', bold:false };
    }
    if(!s) s = { t:md.W.length && !K.long ? 'No games of 15 moves or more here.' : '', kind:'fact', bold:false };
    md.say['ga-cas'] = s;
  }
  function gaDrawCas(md, frag){
    const K = md.cas, c = gaCard('ga-cas', 'Do I castle in time?', ''), top = ghEl('div', 'ga-num'), wds = 'in '+gaWinWords(md.v);
    c.appendChild(top);
    if(K.wait){ gaReading(c, frag, gaRead(md, md.W.length - md.unread)); return; }
    if(K.ready && K.n >= GHO_MIN){
      const pct = Math.round(100*K.T.o.n/K.n);
      gaBigNum(top, pct+'%', { ga:'cs:o' }, 'cas|big', gaOpenLab(K.T.o.n, 'where you castled in the opening', wds), K.T.o.n, pct);
      top.appendChild(ghEl('span', 'ct-what', 'of games you castled in the opening'));
      top.appendChild(ghEl('span', 'ct-vs', K.T.o.n+' of '+ghoN(K.n, 'game')));
    }
    gaSay(c, md.say['ga-cas']);
    const x = gaX(c);
    if(!md.W.length){ frag.appendChild(c); return; }
    if(K.short) x.appendChild(ghEl('p', 'ct-vs ga-cov', 'Games of 15 moves or more: '+K.long.toLocaleString('en-US')+' of '+ghoN(md.W.length, 'game')+'.'));
    if(!K.ready) x.appendChild(ghEl('p', 'ga-ln ga-soft ga-phr', gaPhRead(md)));
    else if(K.n){
      const box = ghEl('div', 'ga-rows4');
      GA_CASW.forEach(([k, w, what])=>{
        const t = K.T[k];
        if(!t.n && k!=='o') return;
        box.appendChild(gaTRow({ key:k, label:w, t, patch:{ ga:'cs:'+k }, fid:'cas|'+k, what:what+' '+wds, extra:Math.round(100*t.n/K.n)+'% of games' }));
      });
      x.appendChild(box);
    }
    gaSrc(x, 'When you castled: the game\u2019s phase at your castling move (as in the game review). Only games of 15 moves or more count, so a short game isn\u2019t \u201cnever castled\u201d.');
    frag.appendChild(c);
  }

  // ---- When do I play my worst? (6.11): start times on this device's clock, four times of day and seven days; a verdict only
  // past k 3.0 (11 slots); the number never shows the lowest of 11 scores unless its test passed ----
  var GA_TOD = [['n', 'Night', 'at night', 'midnight to 6 am'], ['m', 'Morning', 'in the morning', '6 am to noon'], ['a', 'Afternoon', 'in the afternoon', 'noon to 6 pm'], ['e', 'Evening', 'in the evening', '6 pm to midnight']];
  var GA_DOW = [[1, 'Mon', 'Mondays'], [2, 'Tue', 'Tuesdays'], [3, 'Wed', 'Wednesdays'], [4, 'Thu', 'Thursdays'], [5, 'Fri', 'Fridays'], [6, 'Sat', 'Saturdays'], [0, 'Sun', 'Sundays']];
  function gaModelCal(md){
    const K = md.cal = { n:0, corr:0, tod:[0, 1, 2, 3].map(()=> gaT()), dow:[0, 1, 2, 3, 4, 5, 6].map(()=> gaT()), all:gaT(), l1:null, busy:null };
    md.W.forEach(e=>{
      if(gaCorr(e.g)){ K.corr++; return; }
      const d = new Date(e.at);
      gaAdd(K.tod[Math.floor(d.getHours()/6)], e.res);
      gaAdd(K.dow[d.getDay()], e.res);
      gaAdd(K.all, e.res);
    });
    K.n = K.all.n;
    const A = K.all, rest = (t)=> gaRest(A, t), C = [];
    GA_TOD.forEach(([k, , w, h], i)=>{
      const t = K.tod[i], o = rest(t), x = gaTestScore(t, o, 0, 3.0);
      if(x.pass && !md.partial) C.push({ t:w.charAt(0).toUpperCase()+w.slice(1)+' ('+h+') you score '+Math.round(gaSc(t)*100)+'% ('+ghoN(t.n, 'game')+'). At other times, '+Math.round(gaSc(o)*100)+'%.',
        z:x.z, n:x.n, pick:true, kind:'test', bold:true, o:i, slot:['tod', k, i] });
    });
    GA_DOW.forEach(([k, , w], i)=>{
      const t = K.dow[k], o = rest(t), x = gaTestScore(t, o, 0, 3.0);
      if(x.pass && !md.partial) C.push({ t:'On '+w+' you score '+Math.round(gaSc(t)*100)+'% ('+ghoN(t.n, 'game')+'). On other days, '+Math.round(gaSc(o)*100)+'%.',
        z:x.z, n:x.n, pick:true, kind:'test', bold:true, o:4 + i, slot:['dow', k, i] });
    });
    C.sort((a, b)=> b.z - a.z || b.n - a.n || a.o - b.o);
    K.l1 = C[0] || null;
    // the busiest time of day: the neutral number when no slot passed
    if(K.n){ const bi = [0, 1, 2, 3].sort((a, b)=> K.tod[b].n - K.tod[a].n || a - b)[0]; K.busy = { i:bi, n:K.tod[bi].n, pct:Math.round(100*K.tod[bi].n/K.n) }; }
    md.say['ga-cal'] = K.l1 || { t:!K.n ? (md.W.length ? 'Only daily or correspondence games here: their start times say nothing about when you played.' : '')
      : (K.busy.pct > 50 ? 'Most of your games start ' : 'Your games start most often ')+GA_TOD[K.busy.i][2]+' ('+K.busy.pct+'%).', kind:'fact', bold:false };
  }
  function gaDrawCal(md, frag){
    const K = md.cal, c = gaCard('ga-cal', 'When do I play my worst?', '', true), top = ghEl('div', 'ga-num'), wds = 'in '+gaWinWords(md.v);
    c.appendChild(top);
    if(K.l1){
      const [kind, k, i] = K.l1.slot, t = kind==='tod' ? K.tod[i] : K.dow[k], pct = Math.round(gaSc(t)*100);
      const w = kind==='tod' ? GA_TOD[i][2]+' ('+GA_TOD[i][3]+')' : 'on '+GA_DOW[i][2];
      gaBigNum(top, pct+'%', { ga:kind+':'+k }, 'cal|big', gaOpenLab(t.n, 'you started '+w, wds), t.n, pct);
      top.appendChild(ghEl('span', 'ct-what', w));
      top.appendChild(ghEl('span', 'ct-vs', ghoN(t.n, 'game')+' \u00b7 '+Math.round(gaSc(gaRest(K.all, t))*100)+'% in the rest'));
    } else if(K.busy && K.n >= GHO_MIN){
      const b = K.busy, k = GA_TOD[b.i][0];
      gaBigNum(top, b.pct+'%', { ga:'tod:'+k }, 'cal|big', gaOpenLab(b.n, 'you started '+GA_TOD[b.i][2], wds), b.n, b.pct);
      top.appendChild(ghEl('span', 'ct-what', 'of your games start '+GA_TOD[b.i][2]));
      top.appendChild(ghEl('span', 'ct-vs', b.n+' of '+ghoN(K.n, 'game')));
    }
    gaSay(c, md.say['ga-cal']);
    const x = gaX(c);
    if(!md.W.length){ frag.appendChild(c); return; }
    if(K.corr){
      const p = ghEl('p', 'ct-vs ga-cov'), b = gaGo(K.corr.toLocaleString('en-US'), { speed:'correspondence', ga:'all' }, 'cal|corr', gaOpenLab(K.corr, 'daily or correspondence', wds));
      b.dataset.n = String(K.corr);
      p.appendChild(b);
      p.appendChild(document.createTextNode(' daily or correspondence '+(K.corr===1 ? 'game' : 'games')+' left out.'));
      x.appendChild(p);
    }
    if(K.n){
      const two = ghEl('div', 'ga-cal2'), a = ghEl('div', 'ga-rows4 ga-tod'), d = ghEl('div', 'ga-dows');
      a.appendChild(ghEl('p', 'ct-k', 'Time of day'));
      GA_TOD.forEach(([k, w, ww, h], i)=>{ a.appendChild(gaTRow({ key:k, label:w, sub:h, t:K.tod[i], patch:{ ga:'tod:'+k }, fid:'cal|tod|'+k, what:'you started '+ww+' ('+h+') '+wds })); });
      d.appendChild(ghEl('p', 'ct-k', 'Day of the week'));
      const cells = ghEl('div', 'ga-days');
      GA_DOW.forEach(([k, w, ww])=>{
        const t = K.dow[k], cell = ghEl('div', 'ga-day'+(t.n < GHO_MIN ? ' is-thin' : ''));
        cell.dataset.d = String(k);
        cell.appendChild(ghEl('span', 'ga-dayn', w));
        const s = ghEl('span', 'ga-days-s', t.n >= GHO_MIN ? Math.round(gaSc(t)*100)+'%' : '\u2014');
        if(t.n >= GHO_MIN) s.dataset.pct = String(Math.round(gaSc(t)*100));
        cell.appendChild(s);
        const n = ghEl('span', 'ga-dayc');
        n.dataset.n = String(t.n);
        if(t.n){ const b = gaGo(t.n.toLocaleString('en-US'), { ga:'dow:'+k }, 'cal|dow|'+k, gaOpenLab(t.n, 'you started on '+ww, wds)); n.appendChild(b); } else n.textContent = '0';
        cell.appendChild(n);
        cells.appendChild(cell);
      });
      d.appendChild(cells);
      two.appendChild(a);
      two.appendChild(d);
      x.appendChild(two);
    }
    gaSrc(x, 'Time of day and day of the week: when each game started. A time or day is picked out only when your score there is too far from the rest to be luck.');
    frag.appendChild(c);
  }
  function gaRest(A, t){ return { n:A.n - t.n, W:A.W - t.W, D:A.D - t.D, L:A.L - t.L }; }
  // the heading above the five (a strip on the card surface, so it reads on every wallpaper)
  function gaDrawMoreH(md, frag){
    const s = ghEl('section', 'ct-card ga-mqc ga-wide');
    const h = ghEl('h2', 'ct-h ga-mqh', 'More questions');
    h.id = 'ga-more-h';
    s.appendChild(h);
    s.setAttribute('aria-labelledby', 'ga-more-h');
    frag.appendChild(s);
  }
  GA_ACTS.ends = (t)=> gaToOpenings('gho-ends', t.dataset.fid);
  GA_DRAW_CARDS.push(['ga-more', gaDrawMoreH], ['ga-opp', gaDrawOpp], ['ga-end', gaDrawEnd], ['ga-acc', (md, frag)=>{ gaDrawAcc(md, frag); gaPcNote(frag.lastElementChild); }], ['ga-cas', gaDrawCas], ['ga-cal', gaDrawCal]);
