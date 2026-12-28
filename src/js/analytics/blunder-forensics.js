  /* ---- Blunder Forensics (bf*, 2026-11-26; the user, 2026-11-25: "a blundering card ... a blunder percentage for the week, and
     a good blunder rate for the week per rating", then 2026-11-26: "Blunder Forensics ... tucking it in somewhere ... a subsection"):
     Analytics' second view (the switch Overview | Blunder Forensics under the site tabs, link #blunders) and its summary on the
     Overview, the card How often do I blunder? (ga-blu). Part 1 (spec ~/blunder-work/spec.md, Blunder Forensics v1): This week,
     Where you stood (with the move right after their mistake), Your clock, Your ?? moves, Try one habit. Every rate is per 100 of
     your moves made when you were not already lost. The week, the typical and good lines and the habit read reviews only; Where you
     stood and the list, reviews and Lichess's analysis (they name moves); the clock grid every game's one source (gev*: quick scores
     too, a share over many moves). The ?? are the rows' (blOf: your own badge, else the review's); Lichess's analysis and quick
     scores by the review's own rule. Nothing here starts the engine. A habit is one ex-<hex> record of the Game notes (synced in
     the notes' study; an older build's gnIdOk refuses the id and leaves its chapter alone; its copy GN_EX_KEY). ---- */
  var BF_IN = 15, BF_WON = 85, BF_SLIP = 15, BF_MIN = 30, BF_CELL = 300, BF_TYP_N = 20, BF_TYP_R = 100, BF_TYP_D = 90, BF_GOOD = 0.75;
  var BF_DAY = 864e5, BF_PAGE = 20, BF_HAB = 140, BF_BEF = 60, BF_BEF_MIN = 30;
  // (fix round, 2026-11-26) the clock grid: the last 12 months, whatever the Date setting (all dates mixed a past player in: 78% of
  // the rapid grid's moves were from before 2026); the advice to good: your last 30 reviewed games, words only past a test
  var BF_GRID_D = 365, BF_ADV_N = 30;
  function bfPage(){ return gaPhone() ? 10 : BF_PAGE; }          // the list: 10 rows at a time on a phone
  var BF_ST = ['Behind', 'Level', 'Ahead', 'Winning'];
  var BF_CLW = ['2/3 or more', '1/3 to 2/3', '10% to 1/3', 'Under 10%'];
  var BF_SPW = ['Under 5 s', '5 to 15 s', '15 s to a long think', 'A long think'];
  var BF_CHIPS = [['all', 'All'], ['slip', 'Right after their mistake'], ['ahead', 'Ahead or winning'], ['clock', 'Under 1/3 of your clock'], ['one', 'Only one move held'], ['mid', '2 to 9 held'], ['ten', '10 or more held'], ['nomark', 'Not marked yet']];
  var BF_EXM = [['all', 'Every move'], ['slip', 'Right after their mistake'], ['ahead', 'Ahead or winning'], ['clock', 'With 1/3 of your clock or more']];
  // the view's own state (memory only): the list's chip and length, the clock grid's side, the grid opened on a phone, the
  // ended habits opened, the habit being written
  var BF = { chip:'all', more:0, who:'y', grid:false, ended:false, form:{ habit:'', moves:'all', last:false, sel:null }, by:new Map() };
  var BF_G = new WeakMap();          // per game object: its facts while its scores, badges, moves and clocks stay the same
  function bfOn(){ return gaOn() && GH_UI.asub==='blunders'; }
  // (2026-11-26, one set) a ?? badge of Larry-Duet's, as it put it, in the games of the section's speed: the rule lines name it beside
  // yours (it counts the same either way). Once a model
  function bfDzB(md){
    const K = md && md.bf;
    if(!K) return false;
    if(md._dzb && md._dzb[0]===K) return md._dzb[1];
    const v = !!(dzOn() && K.sp) && md.A.some(e=>{
      if(e.g.speed!==K.sp) return false;
      const id = String(e.g.id), z = dzLive(id), b = z && z.op!=='u' ? gnBadgesOf(id) : null;
      if(b) for(const k of z.live.keys()) if(/^b\|\d+$/.test(k) && b[k.slice(2)]==='blunder') return true;
      return false;
    });
    md._dzb = [K, v];
    return v;
  }
  // a list row's CLAMP letters for a screen reader: whose they are (Larry-Duet's own named)
  function bfChW(x){
    const id = String(x.e.g.id), dz = dzOn() ? x.ch.filter(ch=> dzIs(id, 'C|'+x.p+'|'+ch)) : [], s = x.ch.length > 1 ? 's ' : ' ';
    return !dz.length ? ', your CLAMP letter'+s+x.ch.join(' ') : ', CLAMP letter'+s+x.ch.join(' ')+' ('+(dz.length===x.ch.length ? 'Larry-Duet\u2019s' : dz.join(' ')+' Larry-Duet\u2019s')+')';
  }
  // X: the review's own ?? marks in the balance (no badge of yours: the habit's count, the same on both sides of a start); mB: your ??
  // right after their mistake that gave it back (your chances after it at or under where they were before their mistake)
  function bfSide(){ return { O:0, K:0, X:0, s:[0, 0, 0, 0], ks:[0, 0, 0, 0], mO:0, mK:0, mB:0, cO:new Array(16).fill(0), cK:new Array(16).fill(0), tO:0, tK:0, bal:0, won:0, lost:0, uns:0, g:0, h1O:0, h1K:0, h2O:0, h2K:0 }; }
  function bfAdd(T, S){
    T.O += S.O; T.K += S.K; T.X += S.X; T.mO += S.mO; T.mK += S.mK; T.mB += S.mB; T.tO += S.tO; T.tK += S.tK; T.h1O += S.h1O; T.h1K += S.h1K; T.h2O += S.h2O; T.h2K += S.h2K;
    for(let i = 0; i < 4; i++){ T.s[i] += S.s[i]; T.ks[i] += S.ks[i]; }
    for(let i = 0; i < 16; i++){ T.cO[i] += S.cO[i]; T.cK[i] += S.cK[i]; }
    T.bal += S.bal; T.won += S.won; T.lost += S.lost; T.uns += S.uns; T.g++;
    return T;
  }
  function bfSum(L, who){ const T = bfSide(); L.forEach(e=>{ if(e.b) bfAdd(T, e.b[who]); }); return T; }
  // one game's facts, both sides: { me, src, rv, named, clk, y, o, L (your ?? in the balance), rat, my } or null (no scores)
  function bfGame(g, u){
    const E = gevOf(g);
    if(!E) return null;
    const rv = E.src==='review', bl = rv ? blOf(g) : null, own = gnBadgesOf(String(g.id)), cl = Array.isArray(g.clocks) ? g.clocks.length : 0, c = BF_G.get(g);
    if(c && c.E===E && c.bl===bl && c.own===own && c.mv===g.moves && c.st===g.status && c.u===u && c.cl===cl) return c.v;
    let v = null;
    try{ v = bfMake(g, u, E, bl, own); }catch(e){ v = null; }
    BF_G.set(g, { E, bl, own, mv:g.moves, st:g.status, u, cl, v });
    return v;
  }
  function bfMake(g, u, E, bl, own){
    const me = ghMyColor(g, u)==='white' ? 'w' : 'b', n = E.n, s = E.s, rv = E.src==='review', gaps = rv && !!E.bg;
    // the ?? of each move: the rows' (blOf) where the game has its review; else your own badge, then the review's rule on the scores
    // (bfMarks: the same marks the check at each ?? reads)
    const F = bfMarks(g, E);
    // the clocks (gaGoFacts' rule): a clock game, no berserk, readings to the last move or the one before; a side's first move
    // on Lichess has no reading
    const C = g.clocks, P = g.players || {}, bz = !!((P.white && P.white.berserk) || (P.black && P.black.berserk));
    const clk = !!(g.clock && Number(g.clock.initial) > 0) && !gaCorr(g) && !bz && Array.isArray(C) && C.length > 0 && C.length >= n - 1;
    const S0 = clk ? kmStart(g, 'w') : null, li = g.site!=='cc', y = bfSide(), o = bfSide(), L = [], Lo = [];
    for(let p = 1; p <= n; p++){
      const mv = p % 2 ? 'w' : 'b', T = mv===me ? y : o, a = gevWin(s[p - 1], mv), b = gevWin(s[p], mv), f = F[p];
      if(a==null || b==null){ if(f) T.uns++; continue; }
      const won = a >= BF_WON && b >= BF_WON;
      if(f){ if(a <= BF_IN) T.lost++; else if(won) T.won++; else T.bal++; }
      if(a <= BF_IN) continue;                                         // already lost: not counted in the base
      const k = f && !won ? 1 : 0, st = a <= 36.5 ? 0 : a < 63.5 ? 1 : a < BF_WON ? 2 : 3;
      T.O++; T.K += k; T.s[st]++; T.ks[st] += k;
      if(rv && !won && E.b && E.b.charAt(p - 1)==='x') T.X++;          // the review's own mark (the habit's count)
      // right after their mistake: their move before this one lost 15 points of winning chances or more (the same scores)
      let sl = 0, a0 = null;
      if(p >= 2){ a0 = gevWin(s[p - 2], mv); if(a0!=null && a - a0 >= BF_SLIP) sl = 1; }
      if(sl){ T.mO++; T.mK += k; if(k && b <= a0) T.mB++; }
      // moves that held before it, from the review's three lines (only one: the second move 15 points or more behind the best)
      if(gaps){ const gp = gevGap(g, p - 1); if(gp && !gp.one){ if(gp.two >= AHC_HOLD){ T.h1O++; T.h1K += k; } else { T.h2O++; T.h2K += k; } } }
      let cl = -1, tk = -1;
      if(clk){ const l0 = p <= 2 ? (li ? null : S0.ini) : C[p - 3], l1 = C[p - 1]; if(typeof l0==='number' && typeof l1==='number'){ cl = l0; tk = Math.max(0, l0 - l1 + S0.inc); } }
      if(cl >= 0){
        const ini = S0.ini, r = 3*cl >= 2*ini ? 0 : 3*cl >= ini ? 1 : 10*cl >= ini ? 2 : 3, q = 15*tk >= ini ? 3 : tk < 500 ? 0 : tk < 1500 ? 1 : 2, i = r*4 + q;
        T.cO[i]++; T.cK[i] += k;
        if(r < 2){ T.tO++; T.tK += k; }
      }
      if(k) (mv===me ? L : Lo).push({ p, a, b, sl, cl, tk, ini:S0 ? S0.ini : 0 });
    }
    const ra = gaOpp(g, u);
    return { me, src:E.src, rv, gaps, named:rv || E.src==='lichess', clk, y, o, L, Lo, rat:ra && ra.ok ? ra : null };
  }
  // your rating after a rated game (chess.com sends it; Lichess: before it plus the change); 0 when there's none
  function bfNowRating(g, u){
    if(!g || !g.rated) return 0;
    const P = ghPlayers(g, u);
    if(g.site==='cc'){ const a = g.ccAfter && g.ccAfter[ghMyColor(g, u)]; return typeof a==='number' && a > 0 ? a : 0; }
    const r = Number(P.mine.rating);
    return isFinite(r) && r > 0 ? r + (typeof P.mine.ratingDiff==='number' ? P.mine.ratingDiff : 0) : 0;
  }
  function bfF(n){ return Number(n || 0).toLocaleString('en-US'); }
  // a rate per 100 moves, one decimal, from 30 moves ('' under that: the count says it)
  function bfR(k, n, min){ return n >= (min || BF_MIN) ? (Math.round(1000*k/n)/10).toFixed(1) : ''; }
  function bfKN(k, n){ return bfF(k)+' in '+ghoN(n, 'move'); }
  // two rates, the first against the second: k1 given k1 + k2 (a Poisson test); 0 when there's nothing to test
  function bfZ(k1, n1, k2, n2){ const t = k1 + k2; if(!t || !n1 || !n2) return 0; const q = n1/(n1 + n2); return (k1 - t*q)/Math.sqrt(t*q*(1 - q)); }
  function bfPct(k, n){ return n >= BF_MIN ? gaPfPct(k, n) : ''; }
  // a score from your side: "+1.2", "-2.8" (a real minus), "mate for you" / "mate for them"
  function bfCp(v, me){
    const a = gevObj(v);
    if(!a) return '?';
    if(a.type==='mate') return (a.value > 0)===(me==='w') ? 'mate for you' : 'mate for them';
    const x = (me==='w' ? a.value : -a.value)/100;
    return (x >= 0 ? '+' : '\u2212')+Math.abs(x).toFixed(1);
  }
  // ---- the model (in gaModel, from cached facts: no replay, no engine) ----
  function gaModelBf(md, base){
    const u = md.u, now = md.now, K = md.bf = { sig:'' }, cnt = {}, rc = {};
    md.A.forEach(e=>{ const s = e.g.speed || ''; if(!s) return; cnt[s] = (cnt[s] || 0) + 1; const E = gevOf(e.g); if(E && E.src==='review') rc[s] = (rc[s] || 0) + 1; });
    // one speed at a time (rapid and blitz ratings are different scales): Analytics' own, else the one with the most reviewed games
    let sp = md.f.speed || '';
    if(!sp){ const S = Object.keys(cnt).filter(s=> s!=='correspondence'); S.sort((a, b)=> (rc[b] || 0) - (rc[a] || 0) || cnt[b] - cnt[a] || (b==='rapid' ? 1 : 0) - (a==='rapid' ? 1 : 0)); sp = S[0] || ''; }
    K.sp = sp; K.auto = !md.f.speed;
    if(!sp){ K.sig = K.sigO = 'none'; K.ex = bfExModel(base, u, now, ''); md.bfS = bfOn() ? bfLive() : 'o'; return; }
    const G = md.A.filter(e=> e.g.speed===sp);
    G.forEach(e=>{ e.b = bfGame(e.g, u); });
    const R = G.filter(e=> e.b && e.b.rv).sort((a, b)=> b.at - a.at);
    K.nG = G.length; K.nR = R.length; K.R = R;
    // 1. the last 7 days (rolling, to the hour); under 5 reviewed games there, your last 10 reviewed games
    const w0 = now - 7*BF_DAY, in7 = G.filter(e=> e.at >= w0), r7 = in7.filter(e=> e.b && e.b.rv);
    const H = K.head = { m:in7.length, r:r7.length, L:r7, fb:false };
    if(r7.length < 5 && R.length > r7.length){ H.fb = true; H.L = R.slice(0, 10); }
    H.n = H.L.length; H.y = bfSum(H.L, 'y'); H.o = bfSum(H.L, 'o');
    H.since = H.L.reduce((m, e)=> Math.min(m, e.at), Infinity);
    const win = (from, to)=>{ const L = G.filter(e=> e.at >= from && e.at < to), Rv = L.filter(e=> e.b && e.b.rv); return { from, to, m:L.length, r:Rv.length, y:bfSum(Rv, 'y'), L:Rv }; };
    K.prev = win(now - 35*BF_DAY, w0);
    // the week against the 4 weeks before: a test with the spread of those games over chance (Poisson alone fired in 9 to 10% of
    // weeks with no change, the review found); phi from both windows' reviewed games together (the rate they share under no change)
    K.prev.phi = bfSpread(H.L.concat(K.prev.L), 'K').phi;
    // the way to good: your last 30 reviewed games of the speed (the week's when it has more), steadier than one week
    const A30 = H.n >= BF_ADV_N ? H.L : R.slice(0, BF_ADV_N);
    K.adv = { n:A30.length, y:bfSum(A30, 'y'), phi:bfSpread(A30, 'K').phi };
    K.bars = [];
    for(let i = 0; i < 8; i++) K.bars.push(win(now - (i + 1)*7*BF_DAY, now - i*7*BF_DAY));
    // typical at your rating: your opponents within 100 of your rating now, reviewed games of the last 90 days; good = typical x 0.75
    // (your rating now = after your newest rated game of the speed; its site's opponents only: Lichess and chess.com ratings differ)
    let my = 0, ms = '';
    G.slice().sort((a, b)=> b.at - a.at).some(e=>{ const r = bfNowRating(e.g, u); if(r > 0){ my = r; ms = e.site; return true; } return false; });
    const TL = my ? R.filter(e=> e.site===ms && e.at >= now - BF_TYP_D*BF_DAY && e.b.rat && Math.abs(e.b.rat.opp - my) <= BF_TYP_R) : [];
    K.typ = { r:my, n:TL.length, o:bfSum(TL, 'o'), site:ms, phi:bfSpread(TL, 'K', 'o').phi };
    // 2. where you stood, and 6. the list: the Date setting's window, games whose scores can name a move
    const D = G.filter(e=> e.at >= md.from && e.b && e.b.named);
    K.st = { n:D.length, nr:D.filter(e=> e.b.rv).length, ng:D.filter(e=> e.b.gaps).length, y:bfSum(D, 'y'), o:bfSum(D, 'o') };
    // the list, What fell and Moves that held: only while the section shows (the Overview's card reads none of them, so a check of a
    // ?? landing never recomputes the Overview: gaRender recomputes this part alone when the section shows and its stamp moved)
    const full = bfOn();
    md.bfS = full ? bfLive() : 'o';
    if(full && !BFC.loaded && !hrRl()) bfcLoad();          // this device's checks of the ?? (kept in IndexedDB), read once
    if(full && !hrRl()) sePracLoad();                      // and its puzzles (See it coming), for What fell's Practice
    const I = [], fell = K.fell = { y:{}, o:{}, yb:0, src:{ check:0, review:0, score:0 } }, held = K.held = { one:0, mid:0, ten:0, two:0, unk:0 }, pend = K.pend = [];
    if(full) D.forEach(e=>{
      if(!e.b.L.length && !e.b.Lo.length) return;
      const ck = gnClampOf(String(e.g.id)), E = gevOf(e.g);
      e.b.L.forEach(x=>{
        const f = E ? bfFactsOf(e.g, E, x.p, false) : { how:{ k:'u' }, hb:'', cnt:null, thr:'' };
        if(f.pend) pend.push([e.g, x.p]);
        I.push(Object.assign({ e, one:f.hb==='1', how:f.how, hb:f.hb, cnt:f.cnt, thr:f.thr, ch:CLAMP_K.filter(Q=> ck.some(z=> z[0]===x.p && z[1]===Q.ch)).map(Q=> Q.ch) }, x));
        const k = f.how.k;
        fell.y[k] = (fell.y[k] || 0) + 1;
        if(k==='mate' && f.how.sub==='back') fell.yb++;
        if(f.how.src) fell.src[f.how.src]++;
        if(f.hb==='1') held.one++; else if(f.hb==='2-9') held.mid++; else if(f.hb==='10+') held.ten++; else if(f.hb==='2+') held.two++; else held.unk++;
      });
      if(E) e.b.Lo.forEach(x=>{ const f = bfFactsOf(e.g, E, x.p, false), k = f.how.k; fell.o[k] = (fell.o[k] || 0) + 1; if(f.pend) pend.push([e.g, x.p]); });
    });
    I.sort((a, b)=> b.e.at - a.e.at || b.p - a.p);
    K.items = I;
    K.prac = full ? sePracOf(K) : {};                      // the puzzles made from these ??, by what fell
    K.chips = { all:I.length, slip:0, ahead:0, clock:0, one:0, mid:0, ten:0, nomark:0 };
    I.forEach(x=>{ if(x.sl) K.chips.slip++; if(x.a >= 63.5) K.chips.ahead++; if(x.cl >= 0 && 3*x.cl < x.ini) K.chips.clock++; if(x.one) K.chips.one++; if(x.hb==='2-9') K.chips.mid++; if(x.hb==='10+') K.chips.ten++; if(!x.ch.length) K.chips.nomark++;
      const k = x.how && x.how.k; if(k && BF_HK.indexOf(k) >= 0) K.chips['f:'+k] = (K.chips['f:'+k] || 0) + 1; });
    // 3. the clock: every game of the speed of the last 12 months (whatever the Date setting), by its one source
    const Gc = G.filter(e=> e.at >= now - BF_GRID_D*BF_DAY && e.b && e.b.clk);
    K.gr = { n:Gc.length, c:{ review:0, lichess:0, quick:0 }, y:bfSum(Gc, 'y'), o:bfSum(Gc, 'o') };
    Gc.forEach(e=>{ K.gr.c[e.b.src] = (K.gr.c[e.b.src] || 0) + 1; });
    K.ex = bfExModel(base, u, now, sp);
    const nums = (T)=> [T.O, T.K, T.X, T.s.join(), T.ks.join(), T.mO, T.mK, T.mB, T.cO.join(), T.cK.join(), T.bal, T.won, T.lost, T.uns];
    const adv = [K.adv.n, nums(K.adv.y), K.adv.phi.toFixed(3), K.typ.phi.toFixed(3)];
    // the Overview's card shows the week, the typical and good lines and the split (reviews only): its own signature, so quick scores
    // arriving redraw only the cards that read them
    K.sigO = gnFnv(JSON.stringify([sp, K.auto, G.length, R.length, H.m, H.r, H.fb, H.n, nums(H.y), K.typ.r, K.typ.n, nums(K.typ.o), adv]));
    K.sig = gnFnv(JSON.stringify([sp, K.auto, G.length, R.length, H.m, H.r, H.fb, H.n, nums(H.y), adv, K.prev.m, K.prev.r, nums(K.prev.y), K.prev.phi.toFixed(3), K.bars.map(B=> [B.m, B.r, B.y.O, B.y.K]),
      K.typ.r, K.typ.n, nums(K.typ.o), K.st.n, K.st.nr, nums(K.st.y), nums(K.st.o), K.gr.n, K.gr.c, nums(K.gr.y), nums(K.gr.o),
      I.map(x=> [x.e.g.id, x.p, x.sl, x.one, x.ch.join(''), x.cl, x.how ? x.how.k+(x.how.sub || '') : '', x.hb, x.thr]), fell, held, K.st.ng, K.ex.sig, Object.keys(K.prac).map(k=> k+K.prac[k].length).join()]));
  }
  // ---- the habit (spec F3.7, F6; fix round 2026-11-26): one ex-<hex> record of the Game notes. Both sides of a start count the same
  // way: the review's own ?? marks (no badge of yours, no Lichess, no quick score) per 100 of your moves not already lost, reviewed
  // games only. The before (your last 60 reviewed games of the speed before the start, 30 at least) is kept in the record at Start (b),
  // so a later badge, review or Clear analysis never moves it. The answer is read ONCE, after the games it takes to tell a halving
  // from chance 4 times in 5 (b.plan, fixed at Start): a change read as soon as the range left 1, at every redraw, showed one with no
  // change at all in 9 to 21% of habits (the review's simulation), against 2.5% a side ----
  function bfIsEx(id){ return /^ex-[0-9a-f]{8}$/.test(String(id || '')); }
  function bfHabit(t){ return typeof t==='string' ? t.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, BF_HAB) : ''; }
  // the kept before: { n games, O moves, K ??, phi spread, lam ?? a game, plan games, q share of your stretches of n reviewed games with
  // a lower rate (-1: too few to tell), w stretches } or null
  function bfExB(d){
    if(!d || typeof d!=='object' || Array.isArray(d)) return null;
    const n = Number(d.n), O = Number(d.O), K = Number(d.K), phi = Number(d.phi), lam = Number(d.lam), plan = Number(d.plan), q = d.q==null ? -1 : Number(d.q), w = Number(d.w) || 0;
    if(!(Number.isInteger(n) && n >= 0 && n <= BF_BEF && Number.isInteger(O) && O >= 0 && Number.isInteger(K) && K >= 0 && K <= O && phi >= 1 && phi < 100 && lam >= 0 && lam < 100
      && Number.isInteger(plan) && plan >= 0 && plan < 100000 && q >= -1 && q <= 1 && Number.isInteger(w) && w >= 0)) return null;
    return { n, O, K, phi, lam, plan, q, w };
  }
  function bfExParse(id, t){
    let d = null;
    try{ d = JSON.parse(t); }catch(e){ d = null; }
    if(!d || typeof d!=='object' || Array.isArray(d)) return null;
    const start = Number(d.start), end = d.end==null ? null : Number(d.end), habit = bfHabit(d.habit);
    if(!(start > 0) || !habit) return null;
    return { id, habit, speed:/^(?:ultraBullet|bullet|blitz|rapid|classical|correspondence)$/.test(String(d.speed)) ? String(d.speed) : 'rapid',
      moves:BF_EXM.some(m=> m[0]===d.moves) ? d.moves : 'all', start, end:end > 0 ? end : null, at:Number(d.at) || 0,
      was:Array.isArray(d.was) ? d.was.map(bfHabit).filter(Boolean).slice(0, 5) : [], b:bfExB(d.b), raw:d };
  }
  // saved through the notes' one door (gnSetNote: kept here and in its copy, synced); fields a newer build wrote are kept
  function bfExSave(X, raw, at){
    let keep = raw && typeof raw==='object' && !Array.isArray(raw) ? raw : null;
    if(!keep){ try{ const n = GN.notes[X.id], o = n && n.text ? JSON.parse(n.text) : null; keep = o && typeof o==='object' && !Array.isArray(o) ? o : {}; }catch(e){ keep = {}; } }
    const rec = Object.assign({}, keep, { v:1, habit:X.habit, speed:X.speed, moves:X.moves, start:X.start, end:X.end==null ? null : X.end, at:at || Date.now() });
    if(X.was && X.was.length) rec.was = X.was.slice(0, 5); else delete rec.was;
    if(X.b) rec.b = Object.assign({}, X.b);
    return gnSetNote(X.id, JSON.stringify(rec), { id:X.id, _op:gnCleanG({ opening:X.habit, variant:'standard' }) });
  }
  // every habit, newest start first; two devices' versions of one are settled (the newer edit's fields, the other's habit kept in
  // was); two open ones (each device started one): the newest start is the open one, the other shows as ended there
  function bfExAll(){
    if(typeof GN!=='object' || !GN) return [];
    const out = [];
    Object.values(GN.notes).forEach(n=>{
      if(!n || !bfIsEx(n.id)) return;
      if(n.conflict && n.text && !hrRl()){
        const a = bfExParse(n.id, n.text), c = bfExParse(n.id, n.conflict.text);
        if(a && c){
          const W = a.at >= c.at ? a : c, Lo = W===a ? c : a, was = [];
          W.was.concat(Lo.was, [Lo.habit]).forEach(h=>{ if(h && h!==W.habit && was.indexOf(h) < 0) was.push(h); });
          n.conflict = null;
          if(!bfExSave(Object.assign({}, W, { was, b:W.b || Lo.b }), W.raw, Math.max(a.at, c.at))) gnPersist();
        }
      }
      const X = n.text ? bfExParse(n.id, n.text) : n.conflict ? bfExParse(n.id, n.conflict.text) : null;
      if(X) out.push(X);
    });
    out.sort((a, b)=> b.start - a.start || b.at - a.at);
    let open = null;
    out.forEach(X=>{ if(X.end==null){ if(!open) open = X; else X.endShown = open.start; } });
    return out;
  }
  // the habits' records (Analytics' memo key; the checks of the ?? are not in it: they never move the Overview, gaRender recomputes the
  // section's part alone, bfLive)
  function bfExStamp(){
    const N = typeof GN==='object' && GN ? GN.notes : null;
    if(!N) return '';
    let s = '';
    for(const id in N){ if(id.charCodeAt(0)===101 && id.charCodeAt(1)===120 && id.charCodeAt(2)===45){ const n = N[id]; s += id+':'+(n.updatedAt || 0)+':'+(n.text ? n.text.length : 0)+':'+(n.conflict ? 1 : 0)+','; } }
    return s ? gnFnv(s) : '';
  }
  function bfLive(){ return 'f|'+BFC.ver+'|'+BF_NV+'|'+sePracKey(); }
  // games it takes, 80% of the time at the 5% level: equal halves, or the games after a fixed baseline of nb (0: never)
  var BF_Z2 = Math.pow(1.959964 + 0.841621, 2);
  function bfNeedEq(lam, phi, rr){ return lam > 0 ? Math.ceil(BF_Z2*phi*(1/lam + 1/(lam*rr))/(Math.log(rr)*Math.log(rr))) : 0; }
  function bfNeed(lam, phi, nb, rr){ const den = Math.log(rr)*Math.log(rr)/(BF_Z2*phi) - 1/(lam*nb); return lam > 0 && nb > 0 && den > 0 ? Math.ceil(1/(lam*rr*den)) : 0; }
  // ?? a game and their spread over games (1 = chance alone; Pearson's over the games' own moves): f the count (K: the section's, X: the
  // review's own marks), who 'y' / 'o'
  function bfSpread(L, f, who){
    f = f || 'K'; who = who || 'y';
    let O = 0, Kk = 0;
    L.forEach(e=>{ const T = e.b[who]; O += T.O; Kk += T[f]; });
    const p = O ? Kk/O : 0;
    let chi = 0, m = 0;
    L.forEach(e=>{ const T = e.b[who], n = T.O; if(n > 0 && p > 0){ const d = T[f] - p*n; chi += d*d/(p*n); m++; } });
    return { lam:L.length ? Kk/L.length : 0, phi:Math.max(1, m > 1 ? chi/(m - 1) : 1), p, K:Kk, O, n:L.length };
  }
  var bfR3 = (x)=> Math.round(1000*x)/1000;
  // the before of a start, from A (your reviewed games of the speed, newest first): the last 60 before it (30 at least), its spread, the
  // games its answer needs, and whether it was a bad stretch: its rate against every stretch of as many games among your last 300
  // reviewed games before the start (once there are twice as many; your own level of these months, not of years ago: against all your
  // history every recent stretch looked good, you have improved). A start right after a bad stretch reads a drop by itself (x0.87 in
  // your own games with no habit)
  var BF_HIST = 300;
  function bfExFreeze(A, start){
    const H = A.filter(e=> e.at < start).slice(0, BF_HIST), B = H.slice(0, BF_BEF), n = B.length;
    if(n < BF_BEF_MIN) return { n, O:0, K:0, phi:1, lam:0, plan:0, q:-1, w:0 };
    const S = bfSpread(B, 'X'), phi = bfR3(S.phi), lam = bfR3(S.lam);
    let q = -1, w = 0;
    if(H.length >= 2*n && S.O > 0){
      const r0 = S.K / S.O;
      let O = 0, Kk = 0, lower = 0;
      for(let i = 0; i < H.length; i++){
        O += H[i].b.y.O; Kk += H[i].b.y.X;
        if(i >= n){ O -= H[i - n].b.y.O; Kk -= H[i - n].b.y.X; }
        if(i >= n - 1){ w++; if(O > 0 && Kk/O < r0) lower++; }
      }
      q = bfR3(lower / w);
    }
    return { n, O:S.O, K:S.K, phi, lam, plan:bfNeed(lam, phi, n, 0.5), q, w };
  }
  // the ratio of the after's rate to the before's, and the range chance alone gives it: the after's share of all the ?? of both, given
  // that total and both sides' moves, with the before's own spread over games (the two-rate test; on the user's games with no change it
  // read "fewer" in 2.4 to 4.0% of habits and "more" in 0.4 to 4.4%; the log-ratio band it replaces read "fewer" in up to 5.8%)
  function bfExRatio(b, a){
    const p = b.O ? b.K / b.O : 0;
    if(!(p > 0 && b.K > 0 && a.O > 0)) return null;
    const t = a.K + b.K, q = a.O / (a.O + b.O), sd = Math.sqrt(b.phi * t * q * (1 - q)), r = (k)=>{ k = Math.max(0, Math.min(t - 0.5, k)); return (k / a.O) / ((t - k) / b.O); };
    return { ratio:(a.K / a.O) / p, band:[r(t*q - 1.96*sd), r(t*q + 1.96*sd)] };
  }
  // one habit: A its speed's reviewed games (newest first), M the games of the speed played since its start (reviewed or not)
  function bfExCalc(X, A, M){
    const end = X.end!=null ? X.end : X.endShown!=null ? X.endShown : Infinity;
    const b = X.b || bfExFreeze(A, X.start), Af = A.filter(e=> e.at >= X.start && e.at < end).sort((x, y)=> x.at - y.at);
    const sum = (L)=>{ let O = 0, Kk = 0; L.forEach(e=>{ O += e.b.y.O; Kk += e.b.y.X; }); return { O, K:Kk }; };
    const r = { b, kept:!!X.b, nb:b.n, na:Af.length, m:M, a:sum(Af), ok:b.n >= BF_BEF_MIN, plan:b.plan };
    if(!r.ok) return r;
    const now = bfExRatio(b, r.a);
    if(now){ r.ratio = now.ratio; r.band = now.band; }
    // the answer: once, on the first plan games after the start
    if(b.plan > 0 && Af.length >= b.plan){
      const z = bfExRatio(b, sum(Af.slice(0, b.plan)));
      if(z) r.ans = { n:b.plan, ratio:z.ratio, band:z.band, v:z.ratio < z.band[0] ? '-' : z.ratio > z.band[1] ? '+' : '0' };
    }
    return r;
  }
  // the habits, their numbers, and what a new one takes (sp: the section's speed)
  function bfExModel(base, u, now, sp){
    const L = bfExAll(), open = L.find(X=> X.end==null && X.endShown==null) || null, per = new Map();
    const games = (s)=>{
      if(per.has(s)) return per.get(s);
      const A = [], T = [];
      (base || []).forEach(g=>{ if(!gaInBase(g) || g.speed!==s) return; const at = Number(g.createdAt) || 0; T.push(at); const v = bfGame(g, u); if(v && v.rv) A.push({ g, at, b:v }); });
      A.sort((a, b)=> b.at - a.at);
      const o = { A, T };
      per.set(s, o);
      return o;
    };
    const since = (X)=>{ const G = games(X.speed), end = X.end!=null ? X.end : X.endShown!=null ? X.endShown : Infinity; return G.T.filter(t=> t >= X.start && t < end).length; };
    const out = { L, open, games, R:open ? bfExCalc(open, games(open.speed).A, since(open)) : null, ended:L.filter(X=> X!==open).map(X=> ({ X, R:bfExCalc(X, games(X.speed).A, since(X)) })) };
    // before one starts: what it takes against the before it would have now (your last 60 reviewed games of the speed, at least 30)
    if(sp){ const b = bfExFreeze(games(sp).A, Infinity); out.pw = { n:b.n, lam:b.lam, phi:b.phi, half:b.plan, qtr:b.n >= BF_BEF_MIN ? bfNeed(b.lam, b.phi, b.n, 0.75) : 0, q:b.q }; }
    else out.pw = { n:0 };
    const rs = (r)=> r ? [r.nb, r.na, r.m, r.b.O, r.b.K, r.b.phi, r.b.plan, r.b.q, r.a.O, r.a.K, r.kept ? 1 : 0, r.ans ? [r.ans.v, bfR3(r.ans.ratio)] : 0] : [];
    out.sig = gnFnv(JSON.stringify([L.map(X=> [X.id, X.habit, X.speed, X.moves, X.start, X.end, X.endShown || 0, X.was]), rs(out.R), out.ended.map(z=> rs(z.R)), out.pw]));
    return out;
  }
  // ---- drawing (one fragment; gaDrawAll swaps it in) ----
  function bfCard(id, title, wide){
    const c = ghEl('section', 'ct-card ga-bfc'+(wide ? ' ga-wide' : ''));
    c.id = id;
    const h = ghEl('h3', 'ct-h ga-bfh', title);
    h.id = id+'-h';
    h.tabIndex = -1; h.dataset.fid = 'bf|h|'+id;          // (a link that lands here keeps the keyboard on it through the next redraw)
    c.setAttribute('aria-labelledby', id+'-h');
    c.appendChild(h);
    return c;
  }
  function bfLink(text, act, fid, val){ const b = gaBtn('ct-l', text, act, fid); if(val!=null) b.dataset.val = val; return b; }
  function bfOlder(){ const b = gaBtn('btn btn-ghost ga-bfold', 'Review older games', 'settings', 'bf|older'); b.dataset.val = 'hra-field'; return b; }
  function bfDraw(md, frag){
    const K = md.bf;
    BF.by = new Map();
    if(!K || !K.sp){
      const c = bfCard('ga-bfw', 'This week', true);
      c.appendChild(ghEl('p', 'ga-say', 'No games with a clock speed here yet.'));
      frag.appendChild(c);
      return;
    }
    if(K.pend && K.pend.length){ K.pend.forEach(z=> bfNmQ(z[0], z[1])); bfNmGo(); }          // the names the review's best moves give: named now, in slices
    [bfDrawWeek, bfDrawStood, bfDrawClock, bfDrawFell, bfDrawHeld, bfDrawList, bfDrawEx].forEach(f=>{ try{ f(md, K, frag); }catch(e){ try{ console.warn('Blunder Forensics', e); }catch(e2){} } });
  }
  // the headline: the rate (or the count under 30 moves) and its base, for the week card and the Overview's card
  function bfHead(K, top){
    const H = K.head, sw = gaSpeedW(K.sp).toLowerCase(), r = bfR(H.y.K, H.y.O);
    if(!H.n){
      top.appendChild(ghEl('p', 'ga-say is-bold', H.m ? 'None of your '+ghoN(H.m, sw+' game')+' of the last 7 days has a review yet.' : 'No reviewed '+sw+' games yet.'));
      return false;
    }
    const big = ghEl('span', 'ct-big ga-big ga-bfbig', r || bfF(H.y.K));
    big.dataset.k = String(H.y.K); big.dataset.o = String(H.y.O);
    top.appendChild(big);
    top.appendChild(ghEl('span', 'ct-what', r ? 'of every 100 of your moves were ?? while the game was in the balance' : '?? while the game was in the balance, in '+ghoN(H.y.O, 'move')));
    const games = H.fb ? ghoN(H.n, 'game') : H.r===H.m ? ghoN(H.m, 'game')+', all reviewed' : H.r+' of '+ghoN(H.m, 'game')+' reviewed so far';
    const per = H.n ? (Math.round(10*H.y.K/H.n)/10).toFixed(1)+' a game' : '';
    const when = H.fb ? 'Your last '+ghoN(H.n, 'reviewed game')+', since '+ctDay(H.since)+' (the last 7 days have '+(H.m ? H.r+' of '+H.m+' reviewed' : 'no '+sw+' games')+')' : 'Last 7 days, '+sw;
    const b = ghEl('span', 'ct-vs ga-bfbase', when+': '+bfKN(H.y.K, H.y.O)+' \u00b7 '+games+(per ? ' \u00b7 '+per : ''));
    top.appendChild(b);
    return true;
  }
  // the typical and good lines (a sentence, its base after it, with the range chance alone allows), and the way to good: your last 30
  // reviewed games (steadier than one week) against good, in words only past a test (both rates' own spread over games; a week of 5 to
  // 20 games said "you are there now" for a steady player above good in 13 to 33% of weeks, the review found)
  function bfAdvice(K){
    const T = K.typ, A = K.adv;
    if(!T.r || T.n < BF_TYP_N || T.o.O < BF_MIN || !A || A.n < 5 || A.y.O < BF_MIN) return null;
    const good = BF_GOOD * T.o.K / T.o.O, r = A.y.K / A.y.O, out = { n:A.n, wk:A.n===K.head.n && K.head.n >= BF_ADV_N && !K.head.fb, r, good, k:'close', d:0 };
    const lr = Math.log((A.y.K + 0.5)/A.y.O) - Math.log(BF_GOOD * (T.o.K + 0.5)/T.o.O), se = Math.sqrt(A.phi/(A.y.K + 0.5) + T.phi/(T.o.K + 0.5)), z = lr/se;
    out.z = z;
    if(z >= 1.96){ out.k = 'more'; out.d = Math.max(1, Math.round((r - good) * (A.y.O / A.n) * 10)); }
    else if(z <= -1.96) out.k = 'under';
    return out;
  }
  function bfRange(k, n, phi){ if(!(n > 0)) return null; if(!k) return [0, 300/n]; const r = 100*k/n, e = 1.96*Math.sqrt((phi || 1)/k); return [r*Math.exp(-e), r*Math.exp(e)]; }
  function bfTypical(K, box){
    const T = K.typ, p = ghEl('p', 'ga-ln ga-bftyp');
    if(!T.r){ p.textContent = 'Typical at your rating: no rating in your '+gaSpeedW(K.sp).toLowerCase()+' games.'; box.appendChild(p); return; }
    const tr = T.n >= BF_TYP_N ? bfR(T.o.K, T.o.O) : '';
    if(!tr){
      p.textContent = 'Typical at your rating: needs '+BF_TYP_N+' reviewed games against players within '+BF_TYP_R+' of '+bfF(T.r)+' ('+T.n+' so far, last '+BF_TYP_D+' days).';
      box.appendChild(p);
      return;
    }
    const t = T.o.K / T.o.O, good = t*BF_GOOD, gd = (Math.round(1000*good)/10).toFixed(1);
    p.appendChild(ghEl('b', '', 'Typical at your rating: '+tr+'. Good for your rating: '+gd+'.'));
    p.dataset.typ = tr; p.dataset.good = gd;
    box.appendChild(p);
    const V = bfAdvice(K);
    if(V){
      const who = V.wk ? 'This week' : V.n===BF_ADV_N ? 'Your last '+BF_ADV_N+' reviewed games' : 'Your '+ghoN(V.n, 'reviewed game'), rr = (Math.round(1000*V.r)/10).toFixed(1);
      const q = ghEl('p', 'ga-ln ga-bfadv', V.k==='more' ? who+': '+rr+'. To be at good: about '+V.d+' fewer every 10 games.' : V.k==='under' ? who+': '+rr+', under good.' : who+': '+rr+', too close to good to tell apart yet.');
      q.dataset.k = V.k;
      box.appendChild(q);
    }
    const rg = bfRange(T.o.K, T.o.O, T.phi), f1 = (x)=> (Math.round(10*x)/10).toFixed(1);
    box.appendChild(ghEl('p', 'ct-vs ga-cov ga-bftypb', 'Typical: your opponents within '+BF_TYP_R+' of '+bfF(T.r)+' in your reviewed games of the last '+BF_TYP_D+' days, '+bfKN(T.o.K, T.o.O)+', '+ghoN(T.n, 'game')+(rg ? ' (chance alone allows '+f1(rg[0])+' to '+f1(rg[1])+')' : '')+'.'));
  }
  function bfDrawWeek(md, K, frag){
    const c = bfCard('ga-bfw', 'This week', true), top = ghEl('div', 'ga-num ga-bfnum'), H = K.head, P = K.prev;
    c.appendChild(top);
    const has = bfHead(K, top);
    if(K.auto) c.appendChild(ghEl('p', 'ct-vs ga-cov ga-bfsp', gaSpeedW(K.sp)+' games: your speed with the most reviews here (Speed above picks another).'));
    bfTypical(K, c);
    // the 4 weeks before (days 8 to 35), and words of change only past the test
    const pl = ghEl('p', 'ga-ln ga-bfprev'), pr = bfR(P.y.K, P.y.O);
    if(!P.m) pl.textContent = 'The 4 weeks before: no '+gaSpeedW(K.sp).toLowerCase()+' games.';
    else if(!P.r) pl.textContent = 'The 4 weeks before: '+ghoN(P.m, 'game')+', none reviewed.';
    else {
      pl.textContent = 'The 4 weeks before: '+(pr || bfF(P.y.K)+' ??')+' ('+bfKN(P.y.K, P.y.O)+', '+(P.r===P.m ? ghoN(P.m, 'game')+', all reviewed' : P.r+' of '+ghoN(P.m, 'game')+' reviewed')+').';
      if(has && !H.fb && H.y.O >= BF_MIN && P.y.O >= BF_MIN){
        const z = bfZ(H.y.K, H.y.O, P.y.K, P.y.O) / Math.sqrt(P.phi || 1);          // (over the games' own spread)
        if(z <= -2 || z >= 2){ const s = ghEl('b', 'ga-bfchg', z < 0 ? ' Fewer than the 4 weeks before.' : ' More than the 4 weeks before.'); pl.appendChild(s); pl.dataset.z = z < 0 ? '-' : '+'; }
      }
    }
    c.appendChild(pl);
    // the stretches of 7 days, oldest first, from the oldest one with a reviewed game (8 at most; none while only the last 7 days have
    // one: the headline says it); one under 90% reviewed is drawn faint and says so
    let old = -1;
    K.bars.forEach((B, i)=>{ if(B.r) old = i; });
    const bars = ghEl('div', 'ga-bfbars');
    bars.setAttribute('role', 'list');
    bars.setAttribute('aria-label', 'Your ?? rate in the last 8 stretches of 7 days, oldest first');
    let mx = 0;
    K.bars.forEach(B=>{ if(B.y.O >= BF_MIN) mx = Math.max(mx, B.y.K/B.y.O); });
    let thin = !!P.m && P.r < 0.9*P.m;
    K.bars.slice(0, old + 1).reverse().forEach((B, j)=>{
      const i = old - j, rr = bfR(B.y.K, B.y.O), part = B.m && B.r < 0.9*B.m;
      if(part) thin = true;
      const it = ghEl('div', 'ga-bfbar'+(part ? ' is-thin' : '')+(B.m ? '' : ' is-none'));
      it.setAttribute('role', 'listitem');
      it.dataset.i = String(i);
      it.appendChild(ghEl('span', 'ga-bfbv', !B.m ? '\u2013' : rr || (B.r ? bfF(B.y.K)+' ??' : '\u2013')));
      const col = ghEl('span', 'ga-bfbc'), fill = ghEl('span', 'ga-bfbf');
      fill.style.height = rr && mx > 0 ? Math.max(4, Math.round(100*(B.y.K/B.y.O)/mx))+'%' : '0';
      col.appendChild(fill);
      col.setAttribute('aria-hidden', 'true');
      it.appendChild(col);
      it.appendChild(ghEl('span', 'ga-bfbd', i===0 ? 'Last 7 days' : ctDay(B.from)));
      it.appendChild(ghEl('span', 'ga-bfbn', !B.m ? 'no games' : B.r===B.m ? ghoN(B.m, 'game') : B.r+' of '+B.m+' reviewed'));
      it.setAttribute('aria-label', (i===0 ? 'Last 7 days' : 'From '+ctDay(B.from))+': '+(!B.m ? 'no games' : (rr ? rr+' per 100 moves, ' : '')+bfKN(B.y.K, B.y.O)+', '+(B.r===B.m ? ghoN(B.m, 'game') : B.r+' of '+ghoN(B.m, 'game')+' reviewed')));
      bars.appendChild(it);
    });
    if(old >= 1) c.appendChild(bars);
    if(thin && !hrRl()){ const p = ghEl('p', 'ga-ln ga-bfthin'); p.appendChild(document.createTextNode(old >= 1 ? 'Faint stretches have games with no review yet: they count only what is reviewed. ' : 'Your older games have no review yet: only reviewed games count here. ')); p.appendChild(bfOlder()); c.appendChild(p); }
    gaSrc(c, '??: the review\u2019s blunder mark, a move that gave away more than 3.15 pawns (a mate counts as 10). '+(bfDzB(md) ? 'A ?? badge on the move, yours or Larry-Duet\u2019s, counts too.' : 'Your own ?? badge on a move counts too.')+' In the balance: you weren\u2019t already lost (15% winning chances or less, about a rook down), and you didn\u2019t stay winning (85% or more before and after). A ?? that drops a won game to just ahead still counts. Per 100 moves: counting your moves when you weren\u2019t already lost. Last 7 days: up to this hour; with under 5 reviewed games there, your last 10 reviewed games. Typical at your rating: your opponents within 100 points of your rating now, in your reviewed games on that site from the last 90 days (at least 20 games). Good for your rating: a quarter fewer than typical. In your own games the rate drops about that much every 200 rating points. Chance alone allows: where luck alone could put the typical rate. To be at good: your last 30 reviewed games (this week\u2019s, when there are more) set against good. It shows only when the gap is bigger than luck. The stretches start at the oldest one with a reviewed game. Only reviewed games count; quick scores never fill a gap. A change from the weeks before is called only when it is bigger than luck.');
    frag.appendChild(c);
  }
  // a cell of the tables: the rate and its base (a button when the list has a chip for it)
  function bfCell(k, n, lab, chip, min){
    const c = ghEl('span', 'ga-goc'), r = bfR(k, n, min);
    c.setAttribute('role', 'cell');
    if(!n){ c.appendChild(gaPcNone('no moves')); return c; }
    const b = chip && k ? gaBtn('ga-gob', '', 'bfchip', 'bf|'+lab.replace(/\W+/g, '').toLowerCase()) : ghEl('span', 'ga-gob is-sum');
    if(chip && k) b.dataset.val = chip;
    b.appendChild(ghEl('span', 'ga-gov', r || bfF(k)));
    b.appendChild(ghEl('span', 'ga-gon', r ? bfF(k)+' in '+bfF(n) : 'of '+bfF(n)));
    b.dataset.k = String(k); b.dataset.n = String(n);
    if(chip && k) b.setAttribute('aria-label', lab+': '+(r ? r+' per 100 moves, ' : '')+bfKN(k, n)+'. Show them in the list');
    c.appendChild(b);
    return c;
  }
  function bfDrawStood(md, K, frag){
    const S = K.st, c = bfCard('ga-bfs', 'Where you stood', false), wds = gaWinWords(md.v), sw = gaSpeedW(K.sp).toLowerCase(), role = (el, r)=>{ el.setAttribute('role', r); return el; };
    if(!S.n){ c.appendChild(ghEl('p', 'ga-say', 'No '+sw+' games of '+wds+' with a review or Lichess\u2019s analysis.')); frag.appendChild(c); return; }
    const tb = role(ghEl('div', 'ga-aht ga-bft'), 'table');
    tb.setAttribute('aria-label', 'Your ?? and your opponents\u2019 by where each stood before the move, per 100 moves');
    const hd = role(ghEl('div', 'ga-ahr is-head'), 'row');
    [['Before the move', ''], ['You', bfF(S.y.O)+' moves'], ['Opponents', bfF(S.o.O)+' moves']].forEach(([w, n], i)=>{
      const h = role(ghEl('span', 'ga-goh'+(i ? '' : ' is-l'), w), 'columnheader');
      if(n) h.appendChild(ghEl('span', 'ga-ahhn', n));
      hd.appendChild(h);
    });
    tb.appendChild(hd);
    const row = (w, ky, ny, ko, no, chip, k)=>{
      const r = role(ghEl('div', 'ga-ahr'), 'row'), l = role(ghEl('span', 'ga-ahn'), 'rowheader');
      r.dataset.k = k;
      l.appendChild(ghEl('span', 'ga-ahw', w));
      r.appendChild(l);
      r.appendChild(bfCell(ky, ny, w, chip));
      r.appendChild(bfCell(ko, no, w+', opponents', ''));
      tb.appendChild(r);
    };
    BF_ST.forEach((w, i)=> row(w, S.y.ks[i], S.y.s[i], S.o.ks[i], S.o.s[i], i >= 2 ? 'ahead' : '', 's'+i));
    row('Right after their mistake', S.y.mK, S.y.mO, S.o.mK, S.o.mO, 'slip', 'm');
    row('Your other moves', S.y.K - S.y.mK, S.y.O - S.y.mO, S.o.K - S.o.mK, S.o.O - S.o.mO, '', 'r');
    c.appendChild(tb);
    const ya = S.y.s[2] + S.y.s[3], oa = S.o.s[2] + S.o.s[3];
    if(S.y.O >= BF_MIN && S.o.O >= BF_MIN) c.appendChild(ghEl('p', 'ga-ln ga-bfmix', 'Ahead or winning before '+bfPct(ya, S.y.O)+' of your moves \u00b7 your opponents '+bfPct(oa, S.o.O)+'.'));
    if(S.y.K){
      const pc = bfPct(S.y.mK, S.y.K), pm = bfPct(S.y.mO, S.y.O);
      const sl = ghEl('p', 'ga-ln ga-bfslip', 'Right after their mistake: '+bfF(S.y.mK)+' of your '+bfF(S.y.K)+' ??'+(pc ? ' ('+pc+')' : '')+', on '+bfF(S.y.mO)+' of your '+ghoN(S.y.O, 'move')+(pm ? ' ('+pm+')' : '')+'.');
      // most of them hand their mistake straight back: chess.com files a move that fails to punish the opponent's mistake as a Miss
      if(S.y.mK) sl.appendChild(document.createTextNode(' In '+bfF(S.y.mB)+' of the '+bfF(S.y.mK)+' you gave their mistake straight back: chess.com calls that a Miss, not a blunder.'));
      sl.dataset.b = String(S.y.mB);
      c.appendChild(sl);
    }
    const lk = ghEl('p', 'ga-ln ga-bflk');
    const b = bfLink('How they got ahead on your mistakes: Why didn\u2019t I win?', 'bfcard', 'bf|why', 'ga-why');
    lk.appendChild(b);
    c.appendChild(lk);
    c.appendChild(ghEl('p', 'ct-vs ga-cov ga-bfstb', 'From '+ghoN(S.n, sw+' game')+' of '+wds+': '+S.nr+' reviewed'+(S.n > S.nr ? ', '+(S.n - S.nr)+' with Lichess\u2019s analysis' : '')+'.'));
    gaSrc(c, 'Where you stood: your winning chances before the move. Behind: 36.5% or less. Level: under 63.5%. Ahead: under 85%. Winning: 85% or more. Right after their mistake: your move just after one of theirs that cost them 15 points of winning chances or more, like 60% to 45%. Gave it back: after your ??, your chances were no better than before their mistake. Opponents: the same, for the other side of your games. A rate shows from 30 moves; under that, the count. From reviews and Lichess\u2019s analysis only.');
    frag.appendChild(c);
  }
  function bfDrawClock(md, K, frag){
    const Gr = K.gr, c = bfCard('ga-bfk', 'Your clock', false), sw = gaSpeedW(K.sp).toLowerCase(), who = BF.who==='o' ? 'o' : 'y', T = Gr[who], role = (el, r)=>{ el.setAttribute('role', r); return el; };
    const hd = ghEl('div', 'ga-gohd ga-bfkhd'), swb = ghEl('div', 'toggle-row ghv-chips ga-chips ga-bfsw');
    swb.setAttribute('role', 'group'); swb.setAttribute('aria-label', 'Whose moves');
    [['y', 'You'], ['o', 'Opponents']].forEach(([v, w])=>{ const on = v===who, b = gaBtn('toggle'+(on ? ' active' : ''), w, 'bfwho', 'bf|who|'+v); b.dataset.val = v; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; swb.appendChild(b); });
    hd.appendChild(ghEl('p', 'ct-k', (who==='o' ? 'Your opponents\u2019 ?? per 100 moves' : 'Your ?? per 100 moves')+', last 12 months'));
    hd.appendChild(swb);
    c.appendChild(hd);
    if(!Gr.n){ c.appendChild(ghEl('p', 'ga-say', 'No '+sw+' games with clocks and scores in the last 12 months.')); frag.appendChild(c); return; }
    const sum = (ix)=>{ let O = 0, Kk = 0; ix.forEach(i=>{ O += T.cO[i]; Kk += T.cK[i]; }); return [Kk, O]; };
    const rows = [0, 1, 2, 3].map(r=> sum([0, 1, 2, 3].map(q=> r*4 + q))), cols = [0, 1, 2, 3].map(q=> sum([0, 1, 2, 3].map(r=> r*4 + q)));
    const tot = sum(Array.from({ length:16 }, (x, i)=> i));
    const full = !gaPhone() || BF.grid;
    if(full){
      const tb = role(ghEl('div', 'ga-bfg'), 'table');
      tb.setAttribute('aria-label', (who==='o' ? 'Your opponents\u2019' : 'Your')+' ?? per 100 moves by clock left (rows) and time on the move (columns)');
      c.appendChild(ghEl('p', 'ga-bfgcap', 'Rows: your clock before the move. Columns: the time the move took.'));
      const hr = role(ghEl('div', 'ga-bfgr is-head'), 'row');
      hr.appendChild(role(ghEl('span', 'ga-goh is-l', 'Clock left'), 'columnheader'));
      BF_SPW.concat(['All']).forEach(w=> hr.appendChild(role(ghEl('span', 'ga-goh', w), 'columnheader')));
      tb.appendChild(hr);
      [0, 1, 2, 3].forEach(r=>{
        const rw = role(ghEl('div', 'ga-bfgr'), 'row');
        rw.dataset.r = String(r);
        rw.appendChild(role(ghEl('span', 'ga-bfgl', BF_CLW[r]), 'rowheader'));
        [0, 1, 2, 3].forEach(q=>{ const x = bfCell(T.cK[r*4 + q], T.cO[r*4 + q], BF_CLW[r]+', '+BF_SPW[q], '', BF_CELL); x.dataset.i = String(r*4 + q); rw.appendChild(x); });
        const x = bfCell(rows[r][0], rows[r][1], BF_CLW[r], '', BF_CELL); x.classList.add('is-tot'); rw.appendChild(x);
        tb.appendChild(rw);
      });
      const fr = role(ghEl('div', 'ga-bfgr is-foot'), 'row');
      fr.appendChild(role(ghEl('span', 'ga-bfgl', 'All'), 'rowheader'));
      [0, 1, 2, 3].forEach(q=>{ const x = bfCell(cols[q][0], cols[q][1], BF_SPW[q], '', BF_CELL); x.classList.add('is-tot'); fr.appendChild(x); });
      const x = bfCell(tot[0], tot[1], 'All', '', BF_CELL); x.classList.add('is-tot'); fr.appendChild(x);
      tb.appendChild(fr);
      c.appendChild(tb);
    } else {
      // a phone: the two margins only
      const m = (title, lab, L, k)=>{
        const box = ghEl('div', 'ga-bfm'), tb = role(ghEl('div', 'ga-bfmr'), 'table');
        tb.setAttribute('aria-label', title);
        box.appendChild(ghEl('p', 'ct-k', title));
        const hr = role(ghEl('div', 'ga-bfmh'), 'row'), vr = role(ghEl('div', 'ga-bfmv'), 'row');
        L.forEach((z, i)=>{ hr.appendChild(role(ghEl('span', 'ga-goh', lab[i]), 'columnheader')); const x = bfCell(z[0], z[1], title+', '+lab[i], '', BF_CELL); x.dataset.i = k+i; vr.appendChild(x); });
        tb.appendChild(hr); tb.appendChild(vr);
        box.appendChild(tb);
        c.appendChild(box);
      };
      m('Time on the move', BF_SPW, cols, 'q');
      m('Clock left', BF_CLW, rows, 'r');
    }
    if(gaPhone()){ const b = gaBtn('ct-l ga-bfgt', BF.grid ? 'Show the margins only' : 'Show the grid', 'bfgrid', 'bf|grid'); b.setAttribute('aria-expanded', BF.grid ? 'true' : 'false'); const p = ghEl('p', 'ga-ln'); p.appendChild(b); c.appendChild(p); }
    const u3 = (S)=>{ let a = 0, n = 0; for(let i = 0; i < 16; i++){ n += S.cO[i]; if(i >= 8) a += S.cO[i]; } return [a, n]; };
    const yu = u3(Gr.y), ou = u3(Gr.o);
    if(yu[1] >= BF_MIN && ou[1] >= BF_MIN) c.appendChild(ghEl('p', 'ga-ln ga-bfu3', 'Under 1/3 of your clock: '+bfPct(yu[0], yu[1])+' of your moves \u00b7 your opponents '+bfPct(ou[0], ou[1])+'.'));
    const lk = ghEl('p', 'ga-ln ga-bflk');
    lk.appendChild(bfLink('Where your clock goes: Am I down a lot on the clock?', 'bfcard', 'bf|clk', 'ga-clk'));
    c.appendChild(lk);
    const cc = Gr.c, bits = [];
    if(cc.review) bits.push(cc.review+' reviewed');
    if(cc.lichess) bits.push(cc.lichess+' with Lichess\u2019s analysis');
    if(cc.quick) bits.push(cc.quick+' with quick scores');
    c.appendChild(ghEl('p', 'ct-vs ga-cov ga-bfkb', 'All your '+sw+' games of the last 12 months with clocks and scores: '+bfF(Gr.n)+(bits.length ? ' ('+bits.join(', ')+')' : '')+'; '+bfKN(tot[0], tot[1])+(who==='o' ? ' of your opponents' : '')+' with a clock reading.'));
    gaSrc(c, 'Last 12 months: your games at this speed from the last 365 days, whatever the Date setting. Older games were a different player. Clock left: the mover\u2019s clock before the move, as a share of the starting time (in 15+10 the lines are 10:00, 5:00 and 1:30). A long think: a fifteenth of the starting time or more, like 1:00 in 15+10 or 20 s in 5+0. In games of 3 minutes or less, a long think starts under 15 s (12 s in 3+2), so 15 s to a long think stays empty there. A box shows its rate from 300 moves; under that, the count. Each game counts once, from one source: your review, else Lichess\u2019s analysis, else this device\u2019s quick scores. Quick scores give a rate only; they never name a move. Lichess games have no clock time for each side\u2019s first move.');
    frag.appendChild(c);
  }
  function bfMatch(x, k){ return k==='slip' ? !!x.sl : k==='ahead' ? x.a >= 63.5 : k==='clock' ? x.cl >= 0 && 3*x.cl < x.ini : k==='one' ? x.one : k==='mid' ? x.hb==='2-9' : k==='ten' ? x.hb==='10+' : k==='nomark' ? !x.ch.length : k.indexOf('f:')===0 ? !!x.how && x.how.k===k.slice(2) : true; }
  function bfPhase(g, me, p){
    const m = gevPhase(g, me, 'm'), e = gevPhase(g, me, 'e');
    if(m===undefined || e===undefined) return '';
    return e && e.p <= p - 1 ? 'endgame' : m && m.p <= p - 1 ? 'middlegame' : 'opening';
  }
  function bfDrawList(md, K, frag){
    const I = K.items, c = bfCard('ga-bfl', 'Your ?? moves', true), wds = gaWinWords(md.v), sw = gaSpeedW(K.sp).toLowerCase();
    const k = (BF_CHIPS.some(z=> z[0]===BF.chip) || /^f:\w+$/.test(BF.chip)) && (BF.chip==='all' || K.chips[BF.chip]) ? BF.chip : 'all';
    const chips = ghEl('div', 'toggle-row ghv-chips ga-chips ga-bfsw ga-bfchips');
    chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Show');
    BF_CHIPS.forEach(([v, w])=>{
      const n = K.chips[v] || 0;
      if(v!=='all' && !n) return;
      if(v==='nomark' && n===K.chips.all) return;          // nothing marked yet: the chip would be All again
      const on = v===k, b = gaBtn('toggle'+(on ? ' active' : ''), w, 'bfchip', 'bf|chip|'+v);
      b.dataset.val = v;
      b.appendChild(ghEl('span', 'ghv-chip-n', bfF(n)));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', w+', '+bfF(n));
      b.tabIndex = on ? 0 : -1;
      chips.appendChild(b);
    });
    if(k.indexOf('f:')===0){          // a name of What fell: its chip, pressed (All takes it off)
      const n = K.chips[k] || 0, w = BF_HOW[k.slice(2)] || '', b = gaBtn('toggle active', w, 'bfchip', 'bf|chip|'+k);
      b.dataset.val = k;
      b.appendChild(ghEl('span', 'ghv-chip-n', bfF(n)));
      b.setAttribute('aria-pressed', 'true'); b.setAttribute('aria-label', w+', '+bfF(n)); b.tabIndex = 0;
      chips.appendChild(b);
    }
    if(I.length) c.appendChild(chips);
    if(!BF.more) BF.more = bfPage();
    const L = I.filter(x=> bfMatch(x, k)), list = ghEl('ol', 'ga-bflist');
    list.setAttribute('role', 'list');
    L.slice(0, BF.more).forEach(x=>{
      const g = x.e.g, me = x.e.b.me, toks = gaToks(g), li = ghEl('li', 'ga-bfli'), b = gaBtn('ga-bfrow', '', 'bfgo', 'bfl|'+g.id+'|'+x.p);
      BF.by.set(b.dataset.fid, x);
      const E = gevOf(g), s = E ? E.s : null, ph = bfPhase(g, me, x.p);
      const l1 = ghEl('span', 'ga-bfr1'), l2 = ghEl('span', 'ga-bfr2'), f = [];
      l1.appendChild(ghEl('span', 'ga-bfrd', ctDay(x.e.at)));
      l1.appendChild(ghEl('b', 'ga-bfrm', ghClampLabel(x.p, toks[x.p - 1], 0)));
      l1.appendChild(ghEl('span', 'ga-bfrs', s ? bfCp(s[x.p - 1], me)+' \u2192 '+bfCp(s[x.p], me) : ''));
      if(ph) f.push(ph);
      if(x.sl) f.push('right after their mistake');
      const hw = x.how && x.how.k!=='other' ? bfHowText(x) : '';          // (something else: not said on every row)
      if(hw) f.push(hw.charAt(0).toLowerCase()+hw.slice(1));
      const hd = x.hb==='1' || x.hb==='2-9' || x.hb==='10+' ? bfHeldW(x.hb) : '';
      if(hd) f.push(hd);
      if(x.cl >= 0) f.push(gaTookW(x.tk)+' on it, '+gaClockW(x.cl)+' left');
      l2.textContent = f.join(' \u00b7 ');
      b.appendChild(l1);
      b.appendChild(l2);
      if(x.ch.length){ const d = ghEl('span', 'ga-bfrc'); x.ch.forEach(ch=> d.appendChild(ctDisc(CLAMP_BY[ch]))); b.appendChild(d); }
      const opp = ghoOppOf(g);
      b.setAttribute('aria-label', ctDay(x.e.at)+(opp ? ' vs '+opp : '')+', '+ghClampLabel(x.p, toks[x.p - 1], 0)+(s ? ', '+bfCp(s[x.p - 1], me)+' to '+bfCp(s[x.p], me) : '')+(f.length ? ', '+f.join(', ') : '')
        +(x.ch.length ? bfChW(x) : '')+'. Open the review at this move');
      li.appendChild(b);
      list.appendChild(li);
    });
    if(!I.length) c.appendChild(ghEl('p', 'ga-say', 'No ?? while the game was in the balance in your '+sw+' games of '+wds+' with a review or Lichess\u2019s analysis.'));
    else c.appendChild(list);
    if(L.length > BF.more){ const p = ghEl('p', 'ga-ln'), b = gaBtn('btn btn-ghost ga-bfmore', 'Show '+Math.min(bfPage(), L.length - BF.more)+' more', 'bfmore', 'bf|more'); p.appendChild(b); c.appendChild(p); }
    c.appendChild(ghEl('p', 'ct-vs ga-cov ga-bflb', bfF(I.length)+' ?? in the balance in your '+sw+' games of '+wds+(k!=='all' ? '; '+bfF(L.length)+' shown' : '')+', newest first.'));
    gaSrc(c, 'A row opens the review at that move, starting from the position before it. Only one move held: the engine\u2019s second-best move there was 15 points of winning chances or more behind its best. 2 to 9 and 10 or more held: from this device\u2019s check of the ?? (Moves that held says how). '+(dzOn() && I.some(x=> x.ch.some(ch=> dzIs(String(x.e.g.id), 'C|'+x.p+'|'+ch))) ? 'Not marked yet: no CLAMP letter on the move, yours or Larry-Duet\u2019s. The letters at the end of a row are the ones on it, yours and Larry-Duet\u2019s.' : 'Not marked yet: no CLAMP letter of yours on the move. The letters at the end of a row are your own.')+' Time on it and the clock left: from the game\u2019s clocks. From reviews and Lichess\u2019s analysis only.');
    frag.appendChild(c);
  }
  function bfExWords(X){ const m = BF_EXM.find(z=> z[0]===X.moves); return m ? m[1] : 'Every move'; }
  function bfX(x){ return 'x'+(x >= 10 ? x.toFixed(0) : x.toFixed(2)); }
  // one habit's numbers (the open one, or an ended one): since and before (the before as kept at Start), the ratio so far and the range
  // chance alone gives it, and the answer once its games are in (read once, never again after)
  function bfExBody(X, R, box, open){
    const sw = gaSpeedW(X.speed).toLowerCase(), b = R.b;
    box.appendChild(ghEl('p', 'ga-ln ga-bfxh is-bold', 'Habit: \u201c'+X.habit+'\u201d'));
    const end = X.end!=null ? X.end : X.endShown;
    box.appendChild(ghEl('p', 'ct-vs ga-bfxd', (end!=null ? ctDay(X.start)+' to '+ctDay(end) : 'Since '+ctDay(X.start))+' \u00b7 '+gaSpeedW(X.speed)+(X.moves!=='all' ? ' \u00b7 '+bfExWords(X) : '')
      +(X.was && X.was.length ? ' \u00b7 also written as \u201c'+X.was[0]+'\u201d on another device' : '')));
    if(!R.ok){
      const p = ghEl('p', 'ga-ln ga-bfxneed');
      p.appendChild(document.createTextNode('It needs '+BF_BEF_MIN+' reviewed '+sw+' games before it to compare with; it had '+R.nb+'. '));
      if(open && !hrRl()) p.appendChild(bfOlder());
      box.appendChild(p);
      return;
    }
    const ra = bfR(R.a.K, R.a.O), rb = bfR(b.K, b.O), seen = R.m!=null ? R.m : R.na;
    const ln = ghEl('p', 'ga-ln ga-bfxn');
    ln.textContent = (R.na ? 'Since: '+(ra || bfF(R.a.K)+' ??')+' ('+bfKN(R.a.K, R.a.O)+'; '+(R.na===seen ? ghoN(R.na, 'game')+', all reviewed' : R.na+' of '+ghoN(seen, 'game')+' reviewed')+')'
      : 'Since: no reviewed games yet'+(seen ? ' ('+ghoN(seen, 'game')+' played)' : ''))+' \u00b7 Before: '+(rb || bfF(b.K)+' ??')+' ('+bfKN(b.K, b.O)+', '+ghoN(b.n, 'game')+').';
    box.appendChild(ln);
    // a start right after one of your worse stretches reads a drop by itself (part of it comes back with no habit at all)
    if(b.q >= 0.75){ const q = ghEl('p', 'ga-ln ga-bfxq', 'You started after one of your worse stretches: worse than '+Math.round(100*b.q)+'% of your stretches of '+b.n+' reviewed games. Part of a drop can come back by itself.'); q.dataset.q = String(b.q); box.appendChild(q); }
    const t = ghEl('p', 'ga-ln ga-bfxr');
    if(R.ans){
      const A = R.ans, w = A.v==='-' ? 'fewer since the habit' : A.v==='+' ? 'more since the habit' : 'no change beyond chance';
      t.appendChild(ghEl('b', '', 'After its first '+ghoN(A.n, 'reviewed game')+': '+w+', '+bfX(A.ratio)+'.'));
      t.appendChild(document.createTextNode(' Chance alone gives '+bfX(A.band[0])+' to '+bfX(A.band[1])+'. The answer is read once, here.'));
      t.dataset.chg = A.v;
    } else if(R.ratio!=null && R.band){
      const left = R.plan > 0 ? R.plan - R.na : 0;
      t.textContent = bfX(R.ratio)+' so far. After '+ghoN(R.na, 'game')+' a ratio from '+bfX(R.band[0])+' to '+bfX(R.band[1])+' can be chance'
        +(R.plan > 0 ? (open ? ': keep going. The answer comes after '+ghoN(R.plan, 'reviewed game')+', '+left+' more.' : '. It ended '+left+' '+(left===1 ? 'game' : 'games')+' before its answer.')
          : '. Against '+ghoN(b.n, 'game')+' before, a halving can\u2019t be told from chance: no answer will be read.');
    } else if(open) t.textContent = R.plan > 0 ? 'The answer comes after '+ghoN(R.plan, 'reviewed game')+' with the habit.' : 'Against '+ghoN(b.n, 'game')+' before, a halving can\u2019t be told from chance: no answer will be read.';
    if(t.firstChild) box.appendChild(t);
  }
  function bfDrawEx(md, K, frag){
    const XM = K.ex, c = bfCard('ga-bfx', 'Try one habit', true), rl = hrRl();
    if(XM.open){
      const box = ghEl('div', 'ga-bfxo');
      bfExBody(XM.open, XM.R, box, true);
      if(!rl){ const p = ghEl('p', 'ga-ln'); p.appendChild(gaBtn('btn btn-ghost ga-bfend', 'End this experiment', 'bfend', 'bf|end')); box.appendChild(p); }
      c.appendChild(box);
    } else if(rl) c.appendChild(ghEl('p', 'ga-say', 'Start a habit to test in Chess Arcade.'));
    else {
      const F = BF.form, sw = gaSpeedW(K.sp).toLowerCase();
      c.appendChild(ghEl('p', 'ga-say', 'Name one habit, start it, and see your '+sw+' rate before and after.'));
      const lab = ghEl('label', 'ga-bfxl', 'Your habit');
      lab.setAttribute('for', 'ga-bfx-in');
      c.appendChild(lab);
      const inp = document.createElement('input');
      inp.type = 'text'; inp.className = 'text-input ga-bfxin'; inp.id = 'ga-bfx-in'; inp.maxLength = BF_HAB; inp.autocomplete = 'off'; inp.spellcheck = true;
      inp.placeholder = 'A blunder check before every move while I have 5 minutes or more';
      inp.value = F.habit; inp.dataset.fid = 'bf|habit';
      // a redraw while you type (a review arriving) puts the words and the caret back
      let back = !!F.sel;
      inp.addEventListener('input', ()=>{ F.habit = inp.value; F.sel = [inp.selectionStart, inp.selectionEnd]; const b = document.querySelector('#ga-bfx .ga-bfgo'); if(b) b.disabled = !bfHabit(inp.value); });
      inp.addEventListener('keyup', ()=>{ F.sel = [inp.selectionStart, inp.selectionEnd]; });
      inp.addEventListener('focus', ()=>{ if(back && F.sel){ back = false; try{ inp.setSelectionRange(F.sel[0], F.sel[1]); }catch(e){} } });
      inp.addEventListener('keydown', (e)=>{ if(e.key==='Enter' && !e.isComposing){ e.preventDefault(); bfExStart(); } });
      c.appendChild(inp);
      // (the habit is measured on every move, whatever it is for: no "For" row; spec F-6)
      const r = ghEl('div', 'ga-row ga-bfxrow'), sw2 = ghEl('div', 'toggle-row ghv-chips ga-chips ga-bfsw');
      r.appendChild(ghEl('span', 'ga-rl', 'Starts'));
      sw2.setAttribute('role', 'group'); sw2.setAttribute('aria-label', 'Starts');
      const last = K.nG ? md.A.filter(e=> e.g.speed===K.sp).reduce((m, e)=> !m || e.at > m.at ? e : m, null) : null;
      [['now', 'Now']].concat(last ? [['last', 'With my last game ('+ctDay(last.at)+')']] : []).forEach(([v, w])=>{ const on = v===(F.last && last ? 'last' : 'now'), b = gaBtn('toggle'+(on ? ' active' : ''), w, 'bfxl', 'bf|l|'+v); b.dataset.val = v; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; sw2.appendChild(b); });
      r.appendChild(sw2);
      c.appendChild(r);
      const go = ghEl('p', 'ga-ln'), b = gaBtn('btn btn-primary ga-bfgo', 'Start', 'bfstart', 'bf|start');
      b.disabled = !bfHabit(F.habit);
      go.appendChild(b);
      c.appendChild(go);
      // what it takes, against the before a start now would keep (the last 60 reviewed games at most: the same numbers the habit then uses)
      const P = XM.pw;
      if(P && P.n >= BF_BEF_MIN){
        const x = ghEl('p', 'ga-ln ga-bfxpw', 'Against your last '+ghoN(P.n, 'reviewed '+sw+' game')+' ('+(Math.round(10*P.lam)/10).toFixed(1)+' ?? a game): '
          +(P.half ? 'a halving shows after about '+P.half+' games with the habit' : 'a halving can\u2019t be told from chance yet')+'; '+(P.qtr ? 'a quarter fewer needs about '+P.qtr+'.' : 'a quarter fewer can\u2019t be told against '+P.n+' games.'));
        x.dataset.half = String(P.half || 0); x.dataset.qtr = String(P.qtr || 0);
        c.appendChild(x);
      }
      else c.appendChild(ghEl('p', 'ct-vs ga-bfxpw', 'A habit is measured against your last '+BF_BEF_MIN+' to '+BF_BEF+' reviewed '+sw+' games before it: you have '+(P ? P.n : 0)+' so far.'));
    }
    // the ended ones, newest first, folded
    if(XM.ended.length){
      const t = gaBtn('ct-l ga-bfxend', (BF.ended ? 'Hide' : 'Show')+' ended habits ('+XM.ended.length+')', 'bfended', 'bf|ended');
      t.setAttribute('aria-expanded', BF.ended ? 'true' : 'false');
      const p = ghEl('p', 'ga-ln'); p.appendChild(t); c.appendChild(p);
      if(BF.ended) XM.ended.forEach(z=>{
        const box = ghEl('div', 'ga-bfxe');
        box.dataset.id = z.X.id;
        bfExBody(z.X, z.R, box, false);
        if(!rl){ const q = ghEl('p', 'ga-ln'), d = gaBtn('ct-l ga-bfdel', 'Delete', 'bfdel', 'bf|del|'+z.X.id); d.dataset.val = z.X.id; d.setAttribute('aria-label', 'Delete the habit \u201c'+z.X.habit+'\u201d'); q.appendChild(d); box.appendChild(q); }
        c.appendChild(box);
      });
    }
    gaSrc(c, 'Before: your last 60 reviewed games at that speed before the start (at least 30), kept as they were at the start. Since: your reviewed games from the start; games not reviewed yet aren\u2019t counted. Both count only the review\u2019s own ?? marks, on every move, whatever the habit is about. '+(bfDzB(md) ? 'Badges, yours or Larry-Duet\u2019s, and No badge don\u2019t change them.' : 'Your own badges and No badge don\u2019t change them.')+' The band: how much of the change luck alone could explain, judged by how much your games varied before. The answer: given once, after a number of games set at the start, enough to spot a halving 4 times in 5. Checking after every game would find changes that aren\u2019t there far too often. A change smaller than a halving can read as no change. Worse stretches: your before against every stretch of as many games among your last 300 reviewed games. After a bad stretch, the next games are usually better on their own. One habit at a time: starting a new one ends the open one. Your habits are saved with your game notes, in your private Lichess study. A change in your opponents, your rating or your openings can move the rate too.');
    frag.appendChild(c);
  }
  // the Overview's card: the headline, the typical and good lines, the split, and the way in
  function gaDrawBlu(md, frag){
    const K = md.bf, c = gaCard('ga-blu', 'How often do I blunder?', 'Engine scores', true), top = ghEl('div', 'ga-num');
    c.appendChild(top);
    const go = gaBtn('btn btn-ghost ga-bfopen', 'Open Blunder Forensics', 'bfopen', 'bf|open');
    if(!K || !K.sp){ top.appendChild(ghEl('p', 'ga-say', 'No games with a clock speed here yet.')); frag.appendChild(c); gaX(c); return; }
    const has = bfHead(K, top);
    const x = gaX(c);
    bfTypical(K, x);
    const H = K.head, Y = H.y, all = Y.bal + Y.won + Y.lost + Y.uns;
    if(has && all){
      const p = ghEl('p', 'ga-ln ga-bfsplit');
      p.textContent = 'Your '+bfF(all)+' ?? in these games: in the balance '+bfF(Y.bal)+' \u00b7 kept a won game '+bfF(Y.won)+' \u00b7 already lost '+bfF(Y.lost)+(Y.uns ? ' \u00b7 not scored '+bfF(Y.uns) : '')+'.';
      x.appendChild(p);
    }
    const q = ghEl('p', 'ga-ln ga-bfgo2');
    q.appendChild(go);
    c.insertBefore(q, x);
    gaSrc(x, '??: the game review\u2019s blunder mark, for a move that gave away more than 3.15 pawns. '+(bfDzB(md) ? 'A badge on the move, yours or Larry-Duet\u2019s, can add a ?? or take one away.' : 'Your own badge on a move can add a ?? or take one away.')+
      ' In the balance: you weren\u2019t already lost, and didn\u2019t stay winning after the ??. Already lost: 15% winning chances or less, about a rook down. '+
      'Kept a won game: 85% winning chances or more before and after, about a rook up. Per 100 moves: counting your moves when you weren\u2019t already lost. '+
      'Typical at your rating: your opponents\u2019 rate near your rating. Good for your rating: a quarter fewer than typical. Chance alone allows: where luck could put the typical rate. '+
      'To be at good: how many fewer ?? every 10 games would get you there. Only games with a Chess Arcade review count.');
    frag.appendChild(c);
  }
  // ---- moving around ----
  function bfSetSub(v){
    v = v==='blunders' ? 'blunders' : 'overview';
    if((GH_UI.asub==='blunders' ? 'blunders' : 'overview')===v) return false;
    if(gaOn()) GA.y = null;
    GH_UI.asub = v;
    ghSaveFilters();
    ghSyncHash();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
    return true;
  }
  // Blunder Forensics from anywhere in Game History (CLAMP's strip, the brief, the Clock card, the Overview's card), at a block
  function bfOpen(at){
    GH_UI.asub = 'blunders';
    if(!gaOn()) ghoSetView('analytics');
    else { ghSaveFilters(); ghSyncHash(); ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; } }
    const el = document.getElementById(at || 'ga-bfw'), sub = document.getElementById('ga-sub');
    if(at && el) window.scrollTo({ top:Math.max(0, window.scrollY + el.getBoundingClientRect().top - 12) });
    else if(sub) window.scrollTo({ top:Math.max(0, window.scrollY + sub.getBoundingClientRect().top - 12) });
    const h = el && el.querySelector('.ga-bfh');
    if(h){ h.tabIndex = -1; try{ h.focus({ preventScroll:true }); }catch(e){} }
  }
  // a redraw of the view for its own controls (the keyboard kept on what was pressed)
  function bfRe(fid){
    if(!GA.model || !bfOn()) return;
    gaDrawAll(GA.model, null);
    const el = fid ? Array.from(document.querySelectorAll('#ga-body [data-fid]')).find(x=> x.dataset.fid===fid) : null;
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  }
  function bfExStart(){
    const h = bfHabit(BF.form.habit), md = GA.model, K = md && md.bf;
    if(hrRl() || !K || !K.sp) return false;
    if(!h){ const i = document.getElementById('ga-bfx-in'); if(i) try{ i.focus(); }catch(e){} return false; }
    const now = Date.now();
    let start = now;
    if(BF.form.last){ const last = md.A.filter(e=> e.g.speed===K.sp).reduce((m, e)=> !m || e.at > m.at ? e : m, null); if(last && last.at > 0 && last.at <= now) start = last.at; }
    // one at a time: the open one (or two: two devices) ends where this one starts
    bfExAll().forEach(X=>{ if(X.end==null){ X.end = Math.max(X.start, start); bfExSave(X); } });
    const bk = bfExFreeze(K.ex.games(K.sp).A, start);          // the before, as it is now: kept in the record, never counted again
    bfExSave({ id:'ex-'+gnFnv(h+'|'+now+'|'+Math.random()), habit:h, speed:K.sp, moves:'all', start, end:null, was:[], b:bk });
    BF.form = { habit:'', moves:'all', last:false, sel:null };
    GA.pk = '';
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
    const b = document.querySelector('#ga-bfx .ga-bfend');
    if(b) try{ b.focus({ preventScroll:true }); }catch(e){}
    return true;
  }
  GA_ACTS.bfopen = ()=>{ bfOpen(''); };
  GA_ACTS.bfcard = (b)=>{ const id = b.dataset.val; bfSetSub('overview'); if(id) gaOutGo(id); };
  GA_ACTS.bfchip = (b)=>{
    const v = b.dataset.val, fromList = !!b.closest('.ga-bfchips');
    BF.chip = BF_CHIPS.some(z=> z[0]===v) || /^f:\w+$/.test(v || '') ? v : 'all';          // (a name of What fell: f:<kind>)
    BF.more = bfPage();
    bfRe(fromList ? 'bf|chip|'+BF.chip : '');
    if(!fromList){ const l = document.getElementById('ga-bfl'); if(l){ window.scrollTo({ top:Math.max(0, window.scrollY + l.getBoundingClientRect().top - 12) }); const t = l.querySelector('.ga-bfchips .toggle.active'); if(t) try{ t.focus({ preventScroll:true }); }catch(e){} } }
  };
  GA_ACTS.bfmore = ()=>{
    const n = BF.more;
    BF.more += bfPage();
    bfRe('');
    const rows = document.querySelectorAll('#ga-bfl .ga-bfrow');
    if(rows[n]) try{ rows[n].focus({ preventScroll:true }); }catch(e){}
  };
  GA_ACTS.bfwho = (b)=>{ BF.who = b.dataset.val==='o' ? 'o' : 'y'; bfRe('bf|who|'+BF.who); };
  GA_ACTS.bfgrid = ()=>{ BF.grid = !BF.grid; bfRe('bf|grid'); };
  GA_ACTS.bfended = ()=>{ BF.ended = !BF.ended; bfRe('bf|ended'); };
  GA_ACTS.bfxm = (b)=>{ BF.form.moves = BF_EXM.some(z=> z[0]===b.dataset.val) ? b.dataset.val : 'all'; bfRe('bf|m|'+BF.form.moves); };
  GA_ACTS.bfxl = (b)=>{ BF.form.last = b.dataset.val==='last'; bfRe('bf|l|'+(BF.form.last ? 'last' : 'now')); };
  GA_ACTS.bfstart = ()=>{ bfExStart(); };
  GA_ACTS.bfend = ()=>{
    const md = GA.model, X = md && md.bf && md.bf.ex ? md.bf.ex.open : null;
    if(!X || hrRl()) return;
    if(!window.confirm('End the habit \u201c'+X.habit+'\u201d? It can\u2019t be started again with its date; its numbers stay under Show ended habits.')) return;
    X.end = Math.max(X.start, Date.now());
    bfExSave(X);
    GA.pk = '';
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
    const i = document.getElementById('ga-bfx-in');
    if(i) try{ i.focus({ preventScroll:true }); }catch(e){}
  };
  GA_ACTS.bfdel = (b)=>{
    const id = b.dataset.val, n = typeof GN==='object' && GN ? GN.notes[id] : null, X = n && n.text ? bfExParse(id, n.text) : null;
    if(!X || hrRl() || !window.confirm('Delete the habit \u201c'+X.habit+'\u201d and its dates? Your games and reviews stay as they are.')) return;
    gnSetNote(id, '');
    GA.pk = '';
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
    const t = document.querySelector('#ga-bfx .ga-bfxend') || document.querySelector('#ga-bfx .ga-bfh');
    if(t){ if(!t.hasAttribute('tabindex') && t.tagName!=='BUTTON') t.tabIndex = -1; try{ t.focus({ preventScroll:true }); }catch(e){} }
  };
  GA_ACTS.bfgo = (b)=>{
    const x = BF.by.get(b.dataset.fid);
    if(!x) return;
    GA.back = { y:window.scrollY, fid:b.dataset.fid };
    GA.y = null;
    ghOpenGame(x.e.g, { at:{ ply:x.p - 1 }, clamp:{ ply:x.p, ch:BL_CH } });
  };
  GA_DRAW_CARDS.splice(GA_DRAW_CARDS.findIndex(y=> y[0]==='ga-cas') + 1, 0, ['ga-blu', gaDrawBlu]);       // the wide card after the Where does my play drop? | Do I castle in time? pair
  // the user's order (2026-11-30): What stands out, Your record (placed by gaRecPlace), Is this stretch better, How do my games end |
  // Who do I drop points against, Am I down on the clock | Do I castle in time, Why didn't I win, then More questions with the color card
  // and the rest in their old order (half-width cards still in pairs)
  (function gaOrder(){
    const want = ['ga-out', 'ga-res', 'ga-end', 'ga-opp', 'ga-clk', 'ga-cas', 'ga-why', 'ga-more', 'ga-col', 'ga-acc', 'ga-ou'], at = new Map(GA_DRAW_CARDS.map((x, i)=> [x[0], i]));
    const pos = (id)=>{ const i = want.indexOf(id); return i < 0 ? want.length : i; };
    GA_DRAW_CARDS.sort((a, b)=> pos(a[0]) - pos(b[0]) || at.get(a[0]) - at.get(b[0]));
  })();
  GA_ACTS.bfat = (b)=>{ bfOpen(b.dataset.val || ''); };
