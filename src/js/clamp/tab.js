  /* ---- CLAMP (ct*, 2026-11-02; the user: "how we have games on the top tab and openings, let's put clamp. And in clamp,
     that's just going to be basically the analytics page for the clamp. It keeps track of my games and tries to see the
     patterns in my games if I'm falling into the same type of blunder issues"). The third top tab, over the CLAMP letters
     you put on your moves by hand (gnClampOf) in the games the site tab and the Filters keep (the CLAMP filter itself is
     the Games view's). Your pattern: the letter in most of your marked games of the last 30 days (fewer than 5 there:
     your last 12), against the same window before. Your last 24 marked games letter by letter. Where the marked moves
     happen: the phase (hpfDivide, as the review's phase card divides a game), your color, the speed, low on time (the
     Boards cards' clocks). Every marked move as a board, the move drawn in its letter's color. A redraw that changes
     nothing touches nothing (CT.sig, CT.msig); boards fill in as they come on screen. Nothing is guessed by the engine. ---- */
  const CT_DAYS = 30, CT_MIN = 5, CT_LAST = 12, CT_GRID = 24, CT_HALF = 12, CT_MOM_N = 16;
  const CT_PHASES = ['Opening', 'Middlegame', 'Endgame'];
  var CT = { sig:'', msig:'', m:{ ch:'', b:null, out:'' }, shown:CT_MOM_N, model:null, back:null, y:null, ps:null, psN:0, gx:null, side:ctSideLoad(), flt:ctFltLoad(), hsig:'' };     // gx: the grid's sideways scroll (null: never moved)
  var CT_DRILL = null;          // filters a CLAMP drill-down set (a letter, losses, a date): put back on return, unless changed since
  var CT_RP = new Map();        // game id -> the review's replay of a marked game (ctReplay)
  var BL_RP = new Map();        // the same for the games with blunders, up to the last of them (either side's: blPlies)
  var CT_IO = null, CT_MS = 0, CT_DFMT = null;
  function ctOn(){ return GH_UI.view==='clamp'; }
  // Mine | Theirs (2026-11-12): the tab reads your marks (k) or the slips of theirs you marked (o), remembered on this device
  // (read while CT itself is made, before any const below it exists: the key is written out)
  // ('larry', the third side there was 2026-11-19 to 2026-11-25: Mine)
  function ctSideLoad(){ try{ return localStorage.getItem('wavyChessPrepClampSide')==='theirs' ? 'theirs' : 'mine'; }catch(e){ return 'mine'; } }
  // the card's Period and View (2026-11-27): kept on this device, the same for Mine and Theirs (written out as ctSideLoad is)
  function ctFltLoad(){
    let p = '30', v = '';
    try{ const o = JSON.parse(localStorage.getItem('wavyChessPrepClampView') || 'null'); if(o && ['7', '30', '90', 'all'].indexOf(o.p) >= 0) p = o.p; if(o && typeof o.v==='string' && /^[CLAMP]$/.test(o.v)) v = o.v; }catch(e){}
    return { p, v };
  }
  try{ localStorage.removeItem('wavyChessPrepLarry'); }catch(e){}          // that side's copy of two Lichess studies (they stay as they are)
  function ctT(){ return CT.side==='theirs'; }
  // a game's marks for the side shown, as [ply, letter, note?]
  function ctMarks(gid){ return ctT() ? gnClampOOf(gid).map(x=> x[2] ? [x[0], x[1], x[2]] : [x[0], x[1]]) : gnClampOf(gid); }
  function ctSide(v){
    v = v==='theirs' ? 'theirs' : 'mine';
    if(CT.side===v) return;
    CT.side = v;
    try{ localStorage.setItem('wavyChessPrepClampSide', v); }catch(e){}
    CT.m = { ch:'', b:null, out:'' };
    CT.shown = CT_MOM_N;
    CT.gx = null;
    CT.sig = CT.msig = '';
    ghRender();
  }
  function ctHas(e, ch){ return e.k.some(x=> x[1]===ch); }
  // games per letter over entries L ({ k }): { C:n, L:n, A:n, M:n, P:n }
  function ctCount(L){
    const n = {};
    CLAMP_K.forEach(K=>{ n[K.ch] = 0; });
    L.forEach(e=> CLAMP_K.forEach(K=>{ if(ctHas(e, K.ch)) n[K.ch]++; }));
    return n;
  }
  // the letter in the most of L's games (L newest first); a tie: the one marked in the newest game (then C L A M P)
  function ctTop(L, n){
    const best = Math.max(...CLAMP_K.map(K=> n[K.ch]));
    if(!best) return null;
    const tied = CLAMP_K.filter(K=> n[K.ch]===best).map(K=> K.ch);
    if(tied.length > 1) for(const e of L){ const c = tied.find(ch=> ctHas(e, ch)); if(c) return c; }
    return tied[0];
  }
  // your points in L's games, as a percentage (null for none)
  function ctPts(L){ return L.length ? 100*L.reduce((t, e)=> t + (e.res==='win' ? 1 : e.res==='draw' ? 0.5 : 0), 0)/L.length : null; }
  function ctRes(r){ return r==='win' ? 'Won' : r==='loss' ? 'Lost' : 'Drew'; }
  // "Oct 30" (this year), else with its year
  function ctDay(ts){
    const d = new Date(Number(ts) || 0);
    if(d.getFullYear()!==new Date(ghoBriefNow()).getFullYear()) return ghFormatDate(ts);
    try{ if(!CT_DFMT) CT_DFMT = new Intl.DateTimeFormat(undefined, { month:'short', day:'numeric' }); return CT_DFMT.format(d); }catch(e){ return ghFormatDate(ts); }
  }
  // "1 game in 5 has an L", "6 games in 10 have a C", "every marked game has a P"
  function ctRate(s, ch){
    const a = /[ALM]/.test(ch) ? 'an ' : 'a ';
    if(s >= 0.999) return 'every marked game has '+a+ch;
    if(s <= 0.5) return '1 game in '+Math.max(2, Math.round(1/s))+' has '+a+ch;
    return Math.min(9, Math.round(s*10))+' games in 10 have '+a+ch;
  }
  function ctDisc(K, t){
    const d = ghEl('span', 'clamp-d is-on'+(t ? ' is-theirs' : ''), K.ch);
    if(t) d.style.setProperty('--cw', K.color); else d.style.background = K.color;
    d.setAttribute('aria-hidden', 'true');
    return d;
  }
  // a marked game as the review replays it (its moves through the review's resolver: a Chess960 castle or a bad move ends
  // it, as there), kept per game, moves and marks: how far it goes (can), the phases (hpfDivide, standard games only, as
  // the review's phase card), the Black-first offset of a set-up game (off) and, for the boards, the position before each
  // marked move with the move (at). Replayed only up to its last marked move: where the middlegame and the endgame begin
  // up to there doesn't depend on the moves after it (the endgame's rule implies the middlegame's), so a marked move's
  // phase is the same as over the whole game, at a fraction of the work
  // xp: the moves to replay up to instead of the record's marks (the blunders: their own cache)
  function ctReplay(g, xp){
    const id = String(g.id), mv = String(g.moves || '').trim(), K = xp ? xp.map(p=> [p]) : gnClampOf(id).concat(gnClampOOf(id)), upTo = K.reduce((t, x)=> Math.max(t, x[0]), 0);
    const key = mv+'|'+(g.variant || '')+'|'+(g.initialFen || '')+'|'+(g._summary ? 1 : 0)+'|'+upTo+'|'+K.map(x=> x[0]).join(',');
    const C = xp ? BL_RP : CT_RP;
    let r = C.get(id);
    if(r && r.key===key) return r;
    const toks = mv ? mv.split(/\s+/) : [];
    const noStart = !!g._summary && !ghIsStd(g) && !(typeof g.initialFen==='string' && g.initialFen.trim());
    const st0 = hvStartState(g), states = [st0], moves = [], n = Math.min(toks.length, upTo);
    let st = st0;
    if(!noStart) for(let i = 0; i < n; i++){
      let m = null;
      try{ m = rpSanToMove(st, toks[i]); }catch(e){ m = null; }
      if(!m) break;
      st = pzApplyMoveRaw(st, m);
      states.push(st); moves.push(m);
    }
    const std = ghIsStd(g) && !noStart, at = {};
    K.forEach(x=>{ const p = x[0]; if(p >= 1 && p <= moves.length) at[p] = [states[p-1], moves[p-1]]; });
    r = { key, toks, can:moves.length, off:st0.turn==='b' ? 1 : 0, std, d: std && moves.length ? hpfDivide(states) : null, at, states, moves, mvs:mv };          // (states, moves: ckGame goes on from them)
    C.set(id, r);
    return r;
  }
  // a game with blunders, for their phases and labels: from the endgames' reading when it has read these very moves (EG: the
  // same division, hpfDivide's), so hundreds of reviewed games aren't replayed (2026-11-24); else replayed (ctReplay).
  // at null: the boards replay it when a card shows (ctMomFill)
  function blRead(g){
    const x = ghIsStd(g) && !g.initialFen ? EG.get(g.id) : null, sg = x && x.all ? hraSigOf(g) : null;
    if(sg && x.n===sg.n && x.h===sg.h) return { toks:gaToks(g), can:x.n, off:0, std:true, d:{ mid:x.m, end:x.s, N:x.n }, at:null };
    return ctReplay(g, blPlies(g));
  }
  function ctBucket(m, k){
    if(k==='phase') return m.ph==null ? null : String(m.ph);
    if(k==='color') return m.e.color;
    if(k==='speed') return m.e.g.speed || '';
    if(k==='none') return m.nl ? '1' : null;              // a blunder with no CLAMP letter yet
    if(k==='per') return null;                              // (the card's period: ctInB)
    return m.clk && m.clk.low ? 'low' : null;
  }
  // a moment in one of Where's groups, or in the card's period
  function ctInB(m, b){ return b.g==='per' ? m.e.at >= ctPerFrom(b.v, ghoBriefNow()) : ctBucket(m, b.g)===b.v; }
  function ctSpeedName(s){ const x = GHO_SPEEDS.find(y=> y[0]===s); return x ? x[1] : (s ? s.charAt(0).toUpperCase()+s.slice(1) : 'Other'); }
  function ctBucketName(k, v){
    if(k==='phase') return CT_PHASES[Number(v)] || '';
    if(k==='color') return v==='white' ? 'White' : 'Black';
    if(k==='speed') return ctSpeedName(v);
    if(k==='none') return 'no letter yet';
    if(k==='per') return ctPerName(v);
    return 'Low on time';
  }
  // the game has a move of yours (one you could mark): White's is the first ply, Black's the second (the first in a set-up
  // with Black to move). "Not marked yet" counts only these, and the Games view's "No CLAMP marks" filter (ghMatch) lists them
  function ctHasMine(g, u){ const bf = / b /.test(String(g.initialFen || '')); return ghPlies(g) >= ((ghMyColor(g, u)==='white')!==bf ? 1 : 2); }
  // your marked games that aren't loaded yet (older than the games loaded so far): from their analysis records' summaries,
  // as the Games view's "Has notes" adds them (ghBaseList), so a mark on an old game never drops out of the tab on a reload.
  // Lichess games only (the Chess.com tab holds all its games); never one against the computer
  // bl: those with a badge of yours on a move instead (their blunders count, 2026-11-23); sd: 'mine' | 'theirs', that side's marks
  // instead of the side shown (the card's both sides, 2026-11-27)
  function ctExtras(base, bl, sd){
    if(typeof GN!=='object' || !GN || GH_UI.site==='chesscom') return [];
    const have = new Set(base.map(g=> String(g.id))), out = [];
    Object.keys(GN.notes).forEach(id=>{
      if(!gnIsAn(id)) return;
      const n = GN.notes[id], gid = id.slice(3);
      if(!n || !n.g || ccIsId(gid) || have.has(gid) || GH_STATE.ids.has(gid) || !(bl ? Object.values(gnBadgesOf(gid) || {}).some(Boolean) : (sd ? (sd==='theirs' ? gnClampOOf(gid) : gnClampOf(gid)) : ctMarks(gid)).length)) return;
      const g = GH_STATE.extras.get(gid) || ghGameFromSummary(Object.assign({}, n, { id:gid }));
      if(!ghVsComputer(g)) out.push(g);
    });
    return out;
  }
  // what the tab shows, from the games the tab and the Filters keep (its own CLAMP filter aside), plus your marked games not
  // loaded yet. This part is quick (no replays): its signature (ctSig) decides whether anything is drawn again (ctModelMoves)
  function ctModel(base){
    const u = ghMe(), f = Object.assign({}, GH_FILTERS, { ck:'', ga:'' }), now = ghoBriefNow(), from = now - CT_DAYS*86400e3;
    const all = base.concat(ctExtras(base));
    const scope = all.filter(g=> ghMatch(g, u, f));
    // Not marked yet: your losses of the card's period (the Date filter's days when they are fewer) with no letters
    const df = f.date ? (f.date==='year' ? new Date(new Date(now).getFullYear(), 0, 1).getTime() : now - Number(f.date)*86400e3) : 0;
    const per = CT.flt.p, pf = ctPerFrom(per, now), lossFrom = Math.max(pf, df), lossDate = lossFrom===pf ? (per==='all' ? '' : per) : f.date;
    const G = [], T = ctT();
    let loss = 0;
    scope.forEach(g=>{
      const id = String(g.id), k = ctMarks(id), at = Number(g.createdAt) || 0, res = ghGameResult(g, u);
      // theirs: their squares from the entries, and punished or missed by move (o)
      const O = T && k.length ? gnClampOOf(id) : null, o = {};
      if(O) O.forEach(x=>{ if(x[3] && !o[x[0]]) o[x[0]] = x[3]; });
      if(k.length) G.push({ g, k, q:O ? O.flatMap(x=> x[4].map(sq=> [x[0], x[1], sq])) : gnClampSqOf(id), o:O ? o : null, at, res, color:ghMyColor(g, u)==='white' ? 'white' : 'black' });
      else if(!T && res==='loss' && at >= lossFrom && ctHasMine(g, u)) loss++;        // Not marked yet: your own side only
    });
    G.sort((a, b)=> b.at - a.at);
    // nothing marked here: are there marks outside the Filters, or in another site's tab? (the empty card says so)
    let any = G.length > 0, other = false;
    if(!any) any = all.some(g=> ctMarks(String(g.id)).length > 0);
    if(!any && GH_UI.site!=='all') other = ghBaseList('all').some(g=> ctMarks(String(g.id)).length > 0);
    // blunders: the same games, those that have a review or a badge of yours (the rest say nothing either way), and the
    // badged ones not loaded yet; this side's ?? in each
    const BG = [];
    scope.concat(ctExtras(all, true).filter(g=> ghMatch(g, u, f))).forEach(g=>{
      const v = blOf(g);
      if(v.has) BG.push({ g, bl:T ? v.theirs : v.mine, sig:v.sig, q:[], o:T ? {} : null, at:Number(g.createdAt) || 0, res:ghGameResult(g, u), color:ghMyColor(g, u)==='white' ? 'white' : 'black' });
    });
    BG.sort((a, b)=> b.at - a.at);
    const md = Object.assign({ T, scope, G, BG, BW:blWin(BG, from), any, other, loading:!base.length && ghTabBusy(), M:null, loss, lossDate,
      lossWhen: lossFrom===pf ? (per==='all' ? '' : 'in the last '+per+' days') : /^\d+$/.test(f.date) ? 'in the last '+f.date+' days' : 'this year' }, ctWin(G, from));
    md.D = ctDuo(md, base, u, f, now, all, df);
    return md;
  }
  // the blunders' window, by the pattern's rule: the last 30 days with 5+ games that have a review or a badge, else the last 12
  function blWin(BG, from){
    const in30 = BG.filter(e=> e.at >= from), days = in30.length >= CT_MIN, W = days ? in30 : BG.slice(0, CT_LAST);
    const L = W.filter(e=> e.bl.length);
    return { days, W, n:L.length, moves:L.reduce((t, e)=> t + e.bl.length, 0), score:ctPts(L) };
  }
  // a game's blunder moves, both sides' (one replay serves Mine and Theirs)
  function blPlies(g){ const v = blOf(g); return v.mine.concat(v.theirs).map(x=> x[0]).sort((a, b)=> a - b); }
  // the windows over marked games G (newest first): the pattern's, the grid's and its halves
  function ctWin(G, from){
    const byId = new Map(G.map(e=> [String(e.g.id), e]));
    // the pattern's window: the last 30 days with 5+ marked games, else your last 12; before it, the same kind of window
    const in30 = G.filter(e=> e.at >= from), days = in30.length >= CT_MIN;
    const W = days ? in30 : G.slice(0, CT_LAST);
    const B = days ? G.filter(e=> e.at >= from - CT_DAYS*86400e3 && e.at < from) : G.slice(W.length, 2*W.length);
    const nW = ctCount(W), nG = ctCount(G), top = ctTop(W, nW);
    let P = null;
    if(top){
      const tied = CLAMP_K.filter(K=> nW[K.ch]===nW[top]).length > 1;
      P = { ch:top, n:nW[top], of:W.length, tied, nB:B.length ? ctCount(B)[top] : 0, ofB:B.length, score:ctPts(W.filter(e=> ctHas(e, top))) };
    }
    // the grid: your newest 24 marked games. Last 12 from 13 of them: the newest half against the half before (12 and 12;
    // with fewer, as many as both halves have, so the two counts always compare like with like: "Last 10")
    const GG = G.slice(0, CT_GRID), hn = Math.min(CT_HALF, Math.floor(GG.length/2));
    const half = GG.length > CT_HALF ? { n:hn, a:GG.slice(0, hn), b:GG.slice(hn, 2*hn) } : null;
    const rows = CLAMP_K.map(K=>{
      const L = GG.filter(e=> ctHas(e, K.ch));
      return { K, n:L.length, score:ctPts(L), a:half ? half.a.filter(e=> ctHas(e, K.ch)).length : 0, b:half ? half.b.filter(e=> ctHas(e, K.ch)).length : 0 };
    });
    return { byId, days, W, B, nW, nG, P, GG, half, rows };
  }
  // every marked move: its phase and clock only where the review replays it (standard games, as far as their moves go).
  // The slow part (a replay per marked game, kept in CT_RP): only when the signature changed
  function ctModelMoves(md){
    const M = [];
    md.G.forEach(e=>{
      const r = e.r = ctReplay(e.g), mine = e.color==='white' ? 'w' : 'b', clock = md.T ? (mine==='w' ? 'b' : 'w') : mine;      // theirs: their clock
      e.k.forEach(x=>{
        const p = x[0], ok = r.std && p <= r.can;
        let ck = null;
        if(ok){ try{ ck = ghbClocks(e.g, p - 1, clock); }catch(err){ ck = null; } }
        M.push({ e, p, ch:x[1], note:x[2] || '', ph: ok && r.d ? hpfPhaseOf(r.d, p - 1) : null, clk: ck ? { low:!!ck.trouble } : null, out: e.o ? e.o[p] || '' : '' });
      });
    });
    M.sort((a, b)=> b.e.at - a.e.at || b.p - a.p || 'CLAMP'.indexOf(a.ch) - 'CLAMP'.indexOf(b.ch));
    // the blunders, the same way: their letters of this side's (nl: none yet), whose badge it is (dz: Larry-Duet's own, as it put it)
    const BM = [];
    md.BG.forEach(e=>{
      if(!e.bl.length) return;
      const r = e.r = blRead(e.g), mine = e.color==='white' ? 'w' : 'b', clock = md.T ? (mine==='w' ? 'b' : 'w') : mine, id = String(e.g.id);
      const k = md.T ? gnClampOOf(id) : gnClampOf(id);
      e.bl.forEach(x=>{
        const p = x[0], ok = r.std && p <= r.can, chs = CLAMP_K.filter(K=> k.some(y=> y[0]===p && y[1]===K.ch)).map(K=> K.ch);
        let ck = null;
        if(ok){ try{ ck = ghbClocks(e.g, p - 1, clock); }catch(err){ ck = null; } }
        BM.push({ e, p, ch:BL_CH, own:x[1]==='own', dz:x[1]==='own' && dzIs(id, 'b|'+p) ? 1 : 0, chs, nl:!chs.length, note:'', ph: ok && r.d ? hpfPhaseOf(r.d, p - 1) : null, clk: ck ? { low:!!ck.trouble } : null, out:'' });
      });
    });
    BM.sort((a, b)=> b.e.at - a.e.at || b.p - a.p);
    const all = M.concat(BM), sp = GHO_SPEEDS.map(x=> x[0]).filter(s=> all.some(m=> m.e.g.speed===s));
    all.forEach(m=>{ const s = m.e.g.speed || ''; if(sp.indexOf(s) < 0) sp.push(s); });
    Object.assign(md, { M, BM, blById:new Map(md.BG.map(e=> [String(e.g.id), e])), sp, clkN:M.filter(m=> m.clk).length, phN:M.filter(m=> m.ph!=null).length, bClkN:BM.filter(m=> m.clk).length });
    if(BL_RP.size > Math.max(400, 2*md.BG.length)) BL_RP.forEach((r, id)=>{ if(!md.blById.has(id)) BL_RP.delete(id); });
    // the replays kept: every marked game here, and others while there's room (going back to a filter costs nothing)
    if(CT_RP.size > Math.max(400, 2*md.G.length)) CT_RP.forEach((r, id)=>{ if(!md.byId.has(id)) CT_RP.delete(id); });
    return md;
  }
  // what the cards are drawn from: the same games (loaded or not), marks (notes too), Filters, tab and hour draw nothing again
  function ctSig(md){
    return [GH_UI.site, CT.side, JSON.stringify(Object.assign({}, GH_FILTERS, { ck:'', ga:'' })), Math.floor(ghoBriefNow()/36e5), md.scope.length, md.any ? 1 : 0, md.other ? 1 : 0,
      md.loading ? 1 : 0, md.G.map(e=> e.g.id+'@'+e.at+e.res+(e.g._summary ? 's' : '')+JSON.stringify(e.k)+(e.q.length ? JSON.stringify(e.q) : '')+(e.o ? JSON.stringify(e.o) : '')).join(';'),
      md.BG.map(e=> e.g.id+'@'+e.at+e.res+(e.g._summary ? 's' : '')+e.sig+(e.bl.length ? JSON.stringify(md.T ? gnClampOOf(String(e.g.id)) : gnClampOf(String(e.g.id))) : '')).join(';')].join('|');
  }
  function ctRender(base){
    const sec = document.getElementById('ct'), t0 = performance.now();
    const md = ctModel(base);
    const cnt = document.getElementById('gh-count');
    const ct = md.loading ? '' : (md.T ? ghoN(md.G.length, 'game')+' with their slips marked' : ghoN(md.G.length, 'marked game'))+' of '+ghoN(md.scope.length, 'game')+' against people';
    document.querySelectorAll('#ct-side .ct-sideb').forEach(b=>{ const on = b.dataset.side===CT.side; if(b.getAttribute('aria-pressed')!==String(on)) b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if(cnt.textContent!==ct) cnt.textContent = ct;
    ctFltSync();
    const sig = ctSig(md);
    if(sig!==CT.sig || !CT.model){
      const fa = document.activeElement, fid = fa && sec.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
      const all = !CT.sig || !CT.model;
      CT.sig = sig;
      CT.model = ctModelMoves(md);
      ctDrawAll(md, all);
      ctDrawMoments();
      if(fid){ const el = Array.from(sec.querySelectorAll('[data-fid]')).find(x=> x.dataset.fid===fid); if(el) try{ el.focus({ preventScroll:true }); }catch(e){} }
    } else {
      // the same marks and games: the card alone when its period, view or own numbers changed (a chip), the rest as it is
      Object.assign(CT.model, { D:md.D, loss:md.loss, lossDate:md.lossDate, lossWhen:md.lossWhen });
      const pat = document.getElementById('ct-pat');
      if(!pat.hidden && pat.querySelector('.ct-duo') && ctHeadSig(CT.model)!==CT.hsig){
        const fa = document.activeElement, fid = fa && pat.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
        ctDrawHead(CT.model);
        if(fid){ const el = Array.from(pat.querySelectorAll('[data-fid]')).find(x=> x.dataset.fid===fid); if(el) try{ el.focus({ preventScroll:true }); }catch(e){} }
      }
      ctDrawMoments();              // its own state (a chip, Show more, the piece set) may have changed
    }
    ctBack();
    lpSync();                       // the letter pairs' Practice: what the card's rows say (letter-pairs-practice.js)
    CT_MS = performance.now() - t0;
  }
  function ctDrawAll(md, all){
    const ids = ['ct-pat', 'ct-grid', 'ct-where'], empty = document.getElementById('ct-empty');
    const show = md.G.length > 0 || md.BM.length > 0;             // (letters, or blunders alone: no grid then, its columns are marked games)
    const hide = (el, v)=>{ if(el.hidden!==v) el.hidden = v; };           // (nothing is written that stays as it is)
    ids.forEach(id=> hide(document.getElementById(id), !show || (id==='ct-grid' && !md.G.length)));
    hide(document.getElementById('ct-flt'), !show);
    const src = document.getElementById('ct-src'), dzk = dzGames(md.G, md.T ? 'o' : 'k'), dzt = dzk ? ' and Larry-Duet\u2019s ('+dzk+' of '+ghoN(md.G.length, 'marked game')+')' : '';
    hide(src, !show);
    // (the parts: 0 on the card, 1 in the Info box. Larry-Duet's count stays on the card in its sentence; without it all of it is in the box)
    // (2026-11-26, one set: Larry-Duet's alone, no mark of that kind yours: "Larry-Duet put", never "you put"; a ?? badge of its own among
    // the blunders: named beside yours. Neither: the words as before)
    const dzo = !!dzt && !dzMine(md.G, md.T ? 'o' : 'k'), dzc = dzo ? ' ('+ghoN(md.G.length, md.T ? 'game' : 'marked game')+')' : dzt, dzb = md.BG.length > 0 && (md.BM || []).some(x=> x.dz);
    const bls = (s)=> ' Blunders: '+(dzb ? 'the ?? badges put on '+s+' moves, yours and Larry-Duet\u2019s, and the ?? of your game reviews where there is no badge.'
      : (dzt ? 'the ?? badges put on '+s+' moves' : s==='their' ? 'your ?? badges on their moves' : 'your ?? badges')+', and the ?? of your game reviews where you have no badge.');
    const sp = md.T ? [[(dzo ? 'From the slips of theirs Larry-Duet marked' : 'From the slips of theirs you marked by hand')+dzc, 0], [', punished or missed as '+(dzt ? 'marked' : 'you said it')+' (filled in from your reply\u2019s badge when that was plain)', 1], ['.', 0], [(md.BG.length ? bls('their') : '')+' The Filters above apply.', 1]]
      : md.BG.length ? [[(dzo ? 'Letters: the ones Larry-Duet put on your games' : 'Letters: the ones you put on your games by hand')+(dzc || ', never guessed by the engine')+'.', 0], [bls('your')+' The Filters above apply.', 1]]
      : [[(dzo ? 'From the CLAMP letters Larry-Duet put on your games' : 'From the CLAMP letters you put on your games by hand')+(dzc ? dzc+'.' : '.'), 0], [(dzt ? '' : ' Nothing here is guessed by the engine.')+' The Filters above apply.', 1]];
    const stx = sp.map(p=> p[0]).join('');
    if(src.classList.contains('info-stay')!==!!dzt) src.classList.toggle('info-stay', !!dzt);
    if(dzt) ibWords(src, sp);
    else { if(src.classList.contains('info-only')) src.classList.remove('info-only'); if(src.textContent!==stx || src.firstElementChild){ src.textContent = stx; src._ib = ''; } }
    if(empty.firstChild) empty.textContent = '';
    hide(empty, show || !!md.loading);      // games still loading: the footer says so
    if(!show){
      if(empty.hidden) return;
      // nothing marked here: how to mark; or your marks are outside the Filters, or in another site's tab
      const out = md.any && ghActiveCount() > (GH_FILTERS.ck ? 1 : 0), tab = !md.any && md.other;
      if(md.T){
        empty.appendChild(ghEl('h3', 'ct-h', out ? 'No games with their slips match the Filters' : tab ? 'No games with their slips in this tab' : 'No slips of theirs marked yet'));
        empty.appendChild(ghEl('p', 'ct-sub', out ? 'Your games with slips of theirs marked are outside the Filters you set.' : tab ? 'Your games with slips of theirs marked are in the other site\u2019s games: see them in All.'
          : 'In a review, right-click one of their moves (press and hold on a phone), set the CLAMP row to Theirs and pick its letters. How often you punish their slips shows here.'));
      } else {
        empty.appendChild(ghEl('h3', 'ct-h', out ? 'No marked games match the Filters' : tab ? 'No marked games in this tab' : 'No CLAMP marks yet'));
        empty.appendChild(ghEl('p', 'ct-sub', out ? 'Your games with CLAMP letters are outside the Filters you set.' : tab ? 'Your games with CLAMP letters are in the other site\u2019s games: see them in All.'
          : 'Mark a move with its letter: tap a letter under a game\u2019s opening in Games, or right-click a move in a review (press and hold on a phone) and use the CLAMP row. Your pattern shows here.'));
      }
      const b = ghEl('button', 'btn btn-ghost ct-empty-b', out ? 'Clear filters' : tab ? 'Show All' : 'Go to Games');
      b.type = 'button'; b.dataset.act = out ? 'clear' : tab ? 'all' : 'to-games'; b.dataset.fid = 'empty';
      empty.appendChild(b);
      return;
    }
    if(!md.G.length && !md.D.S.mine.length && !md.D.S.theirs.length) blDrawPat(md); else ctDrawHead(md);
    // a review that brings no blunder here changes the pattern card's base alone: the grid and Where stay as they are
    const key = [GH_UI.site, CT.side, Math.floor(ghoBriefNow()/36e5)].join('|');
    const gs = key+'|'+md.G.map(e=> e.g.id+'@'+e.at+e.res+(e.g._summary ? 's' : '')+JSON.stringify(e.k)+(e.o ? JSON.stringify(e.o) : '')).join(';')+'|'+md.GG.map(e=>{ const v = blOf(e.g); return v.has ? (md.T ? v.theirs : v.mine).length : '-'; }).join(',');
    const ws = key+'|'+md.sp.join(',')+'|'+md.M.concat(md.BM).map(m=> [m.e.g.id, m.p, m.ch, m.ph, m.clk ? (m.clk.low ? 1 : 0) : '', m.e.color, m.e.g.speed].join(':')).join(';');
    if(md.G.length && (all || gs!==CT.gsig)) ctDrawGrid(md);
    if(all || ws!==CT.wsig) ctDrawWhere(md);
    CT.gsig = md.G.length ? gs : '';
    CT.wsig = ws;
  }
  // the why, over every blunder here: how many also carry a letter and which, those with none yet (a press opens them, to be
  // marked), and where the numbers come from
  function blStrip(md){
    const L = md.BM, n = L.length, T = md.T, N = md.BG.length, W = L.filter(x=> !x.nl), none = n - W.length;
    const box = ghEl('div', 'ct-todo ct-blstrip'), t = ghEl('span', 'ct-todo-t'), whose = T ? 'their' : 'your';
    box.appendChild(ghEl('span', 'ct-k', T ? 'Their blunders' : 'Blunders'));
    const link = (text, lab)=>{ const o = ghEl('button', 'ct-l', text); o.type = 'button'; o.dataset.act = 'nolet'; o.dataset.fid = 'nolet'; o.setAttribute('aria-label', lab); return o; };
    const each = CLAMP_K.map(K=> [K, W.filter(x=> x.chs.indexOf(K.ch) >= 0).length]).filter(x=> x[1]).sort((a, b)=> b[1] - a[1]).map(x=> x[0].short+(n > 1 ? ' '+x[1] : '')).join(', ');
    // (every game the Filters keep, not the pattern's window: so it says since when)
    const base = ghoN(N, 'game')+' with a review or a badge ('+(N===1 ? '' : 'since ')+ctDay(md.BG[N - 1].at)+')';
    if(!n) t.textContent = 'None in '+base+'.';
    else if(!W.length){
      t.append(n===1 ? (T ? 'Their' : 'Your')+' 1 blunder has no letter yet. ' : 'None of '+whose+' '+n+' blunders has a letter yet. ', link(n===1 ? 'Open it' : 'Open them', 'Open '+whose+' '+ghoN(n, 'blunder')+' with no CLAMP letter yet'));
    }
    else if(!none) t.textContent = n===1 ? (T ? 'Their' : 'Your')+' 1 blunder also has a letter: '+each+'.' : 'All '+n+' of '+whose+' blunders also have a letter: '+each+'.';
    else t.append(W.length+' of '+whose+' '+n+' blunders also '+(W.length===1 ? 'has' : 'have')+' a letter: '+each+'; ', link(none===1 ? '1 has none yet' : none+' have none yet', 'Open '+whose+' '+ghoN(none, 'blunder')+' with no CLAMP letter yet'), '.');
    box.appendChild(t);
    const own = L.filter(x=> x.own).length, dz = L.filter(x=> x.dz).length, rv = n - own, src = [];
    if(own > dz) src.push((own - dz)+' from your badges');
    if(dz) src.push(dz+' from Larry-Duet\u2019s badges');          // (its own ??, as it put them: counted once with yours, named; 2026-11-26)
    if(rv) src.push(rv+' from game reviews');
    box.appendChild(ibWords(ghEl('span', 'ct-blsrc'), [[n ? ghoN(n, 'blunder')+' in '+base+': '+src.join(', ')+'.' : '', 0], [(n ? ' ' : '')+'Games with no review and no badge aren\u2019t counted.', 1]]));
    if(!T && !hrRl()){ const o = ghEl('button', 'ct-l ct-blbf', 'Rates, and your ?? in the balance: Blunder Forensics'); o.type = 'button'; o.dataset.act = 'blbf'; o.dataset.fid = 'blbf'; box.appendChild(o); }      // (2026-11-26) Analytics' view of every ??
    return box;
  }
  // no letters here, only blunders: the card is theirs
  function blDrawPat(md){
    const box = document.getElementById('ct-pat'), X = md.BW, T = md.T, n = md.BM.length;
    box.textContent = '';
    const head = ghEl('div', 'ct-head'), h = ghEl('h3', 'ct-k', (T ? 'Their blunders' : 'Your blunders')+' \u00b7 '+(X.days ? 'last '+CT_DAYS+' days' : 'your last '+ghoN(X.W.length, 'game')+' with a review or a badge'));
    h.id = 'ct-pat-k';
    head.append(h, ghEl('span', 'ct-n', X.days ? ghoN(X.W.length, 'game')+' with a review or a badge' : ''));
    const hero = ghEl('div', 'ct-hero'), fig = ghEl('div', 'ct-fig is-bl', '??'), acts = ghEl('div', 'ct-acts'), a = ghEl('button', 'ct-l', n===1 ? 'See the moment' : 'See the '+n+' moments');
    fig.setAttribute('aria-hidden', 'true');
    a.type = 'button'; a.dataset.act = 'mom'; a.dataset.ch = BL_CH; a.dataset.fid = 'pat|mom';
    acts.appendChild(a);
    hero.append(fig, ghEl('div', 'ct-big', X.n+' of '+X.W.length), ghEl('div', 'ct-what', (X.W.length===1 ? 'game had ' : 'games had ')+(T ? 'a blunder of theirs' : 'a blunder of yours')),
      ghEl('div', 'ct-vs', ghoN(X.moves, 'blunder')+' in them.'+(X.n ? ' You scored '+ghoPct(X.score)+' in the games with one.' : '')+' Mark a blunder with its CLAMP letter and your pattern shows here.'), acts);
    box.append(head, hero, blStrip(md));
  }
  // ---- the headline's Period and View (2026-11-27, the user: "it says 30 out of 33 for alignment. And ... for theirs, it says
  // 100 out of 149 that I've punished. So the comparison ... they're not even comparing the same things ... let's add a way
  // where you can filter the alignment - what's it been over the last X amount of days, what was the loose pieces over the X
  // amount of days - and then a general overview"). Two chip rows over the card, shared by Mine and Theirs and kept on this
  // device (CT.flt): Period 7 days | 30 days | 90 days | All, View Overview | C | L | A | M | P. The card counts both sides in one
  // unit, slips (one marked move, its letters together): yours and theirs, how many were punished each way (theirs as you
  // said it; yours read here from the game's saved review, ctTheyOut, never written), against as many days before. The grid,
  // Where they happen and Moments below keep every game the Filters keep, as before; Moments takes the period from the card's
  // own links (the bucket 'per'). ----
  const CT_PERS = ['7', '30', '90', 'all'], CT_GIFT = 5, CT_KEPT = 0.5;
  const CT_PUN = ['brilliant', 'great', 'best', 'excellent'], CT_MISS = ['miss', 'mistake', 'blunder'];         // hvClampGuess's
  function ctFltSave(){ try{ localStorage.setItem('wavyChessPrepClampView', JSON.stringify({ p:CT.flt.p, v:CT.flt.v })); }catch(e){} }
  // the period's first moment (0: All)
  function ctPerFrom(p, now){ return p==='all' ? 0 : now - Number(p)*86400e3; }
  function ctPerName(p){ return p==='all' ? 'all your games' : 'last '+p+' days'; }
  function ctFlt(patch){
    const was = CT.flt.p+'|'+CT.flt.v;
    if('p' in patch && CT_PERS.indexOf(patch.p) >= 0) CT.flt.p = patch.p;
    if('v' in patch) CT.flt.v = CLAMP_BY[patch.v] ? patch.v : '';
    if(CT.flt.p+'|'+CT.flt.v===was) return;
    ctFltSave();
    ghRender();
  }
  // the chips' pressed state (written only when it changes)
  function ctFltSync(){
    document.querySelectorAll('#ct-flt .ct-fchip').forEach(b=>{
      const on = b.dataset.per!=null ? b.dataset.per===CT.flt.p : b.dataset.vw===CT.flt.v;
      if(b.getAttribute('aria-pressed')!==String(on)) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  // A slip of yours as their reply met it: 'p' they punished it, 'm' they missed it, 'n' not said, 'x' not said (no review).
  // Read at view time, never written (your marks, k, have no such field). The rule a slip of theirs is said by: the badge on the
  // reply as the board shows it (your own badge on that move first, No badge: none, else the game review's), as hvClampGuess
  // reads it; else the review's scores (Lichess's winning chances, hpfWinPct, from their side): what your move gave them, punished
  // when their reply kept half of it or more, missed when less; under 5 points, the game ended on your move, or a mark on one of
  // their moves: not said. P: the plies of your marked moves. Kept per game while its record, reviews and moves are the same
  // a game's saved review as the CLAMP tab reads it (2026-11-30: ctTheyOut's reading, shared with the passed-up outcome, ckFixOf):
  // { n plies, x the review (null: none), score(i) after ply i, badge(r) on ply r as the board shows it (your own badge first) },
  // kept per game while its record's badges, its reviews (this device's, the archive's) and its moves are the same
  var CT_RV = new Map();
  function ctRevOf(g){
    const id = String(g.id), b = gnBadgesOf(id), mv = String(g.moves || '').trim();
    let mem = null, loc = null, arc = null;
    try{ ojRevs(); mem = HR_MEM.get(id) || null; loc = OJ_RS.loc[id] || null; arc = (hrsOn() && HRS_ID.get(id)) || null; }catch(e){ mem = loc = arc = null; }
    const was = CT_RV.get(id);
    if(was && was.b===b && was.mem===mem && was.loc===loc && was.arc===arc && was.mv===mv) return was.v;
    const sg = mv ? hraSigOf(g) : null, n = sg ? sg.n : 0;
    let x = null;
    try{ x = n && (mem || loc || arc) ? hrFind(id, n, sg.h, loc) : null; }catch(e){ x = null; }
    const ids = x ? (x.R ? x.R.b : x.e.b) : null, enc = x && !x.R ? String(x.e.e || '').split(',') : null;
    const score = (i)=>{ if(!x) return null; if(x.R) return x.R.ev[i] || null; const t = enc[i]; return t==null || t==='' ? null : hrDecScore(t); };
    const badge = (r)=>{
      if(b && r in b) return b[r] || null;
      if(!ids) return null;
      const c = ids[r-1];
      return x.R ? c || null : HR_BY_CODE[c] ? HR_BY_CODE[c].id : null;
    };
    const v = { n, x, score, badge };
    if(CT_RV.size > 3000) CT_RV.clear();
    CT_RV.set(id, { b, mem, loc, arc, mv, v });
    return v;
  }
  var CT_TO = new Map();
  function ctTheyOut(g, P){
    const id = String(g.id), mv = String(g.moves || '').trim(), me = ghMyColor(g, ghMe()), key = P.join(',');
    const bf = !ghIsStd(g) && (/ b /.test(String(g.initialFen || '')) || !!g._bf);
    const R = ctRevOf(g), was = CT_TO.get(id);
    if(was && was.R===R && was.me===me && was.bf===bf && was.mv===mv && was.key===key) return was.v;
    const n = R.n, x = R.x, score = R.score, badge = R.badge;
    const mine = (p)=> ((p + (bf ? 1 : 0)) % 2===1)===(me==='white'), opp = me==='white' ? 'b' : 'w', v = {};
    P.forEach(p=>{
      const r = p + (mine(p) ? 1 : 2);
      if(!n || r > n){ v[p] = 'n'; return; }
      const bd = badge(r);
      if(CT_PUN.indexOf(bd) >= 0){ v[p] = 'p'; return; }
      if(CT_MISS.indexOf(bd) >= 0){ v[p] = 'm'; return; }
      if(!x){ v[p] = 'x'; return; }
      const s0 = mine(p) ? score(p - 1) : null, s1 = s0 ? score(p) : null, s2 = s1 ? score(r) : null;
      if(!s0 || !s1 || !s2){ v[p] = 'n'; return; }
      const w0 = hpfWinPct(s0, opp), gift = hpfWinPct(s1, opp) - w0, kept = hpfWinPct(s2, opp) - w0;
      v[p] = gift < CT_GIFT ? 'n' : kept >= gift*CT_KEPT ? 'p' : 'm';
    });
    if(CT_TO.size > 3000) CT_TO.clear();
    CT_TO.set(id, { R, me, bf, mv, key, v });
    return v;
  }
  // A passed-up chance after the other side's reply (ctTheyOut's rule turned round, so both sides read the same way): the badge on
  // the reply first (Miss, Mistake or Blunder = left it; Brilliant, Great, Best or Excellent = fixed it in time), else the review's
  // scores from the mover's side: the chance was worth 5+ points and half of it or more came back after the reply = left it, else
  // fixed it. 'left' | 'fixed' | 'n' (not said: a smaller chance, the game ended on the move) | 'x' (no review). bf: the plies' offset
  // of a game whose first move is Black's
  function ckFixOf(g, p, bf){
    const R = ctRevOf(g), r = p + 1;
    if(!R.n || r > R.n) return 'n';
    const bd = R.badge(r);
    if(CT_MISS.indexOf(bd) >= 0) return 'left';
    if(CT_PUN.indexOf(bd) >= 0) return 'fixed';
    if(!R.x) return 'x';
    const s0 = R.score(p - 1), s1 = s0 ? R.score(p) : null, s2 = s1 ? R.score(r) : null;
    if(!s0 || !s1 || !s2) return 'n';
    const X = (p + (bf ? 1 : 0)) % 2===1 ? 'w' : 'b', w1 = hpfWinPct(s1, X), gap = hpfWinPct(s0, X) - w1;
    if(gap < CT_GIFT) return 'n';
    return hpfWinPct(s2, X) - w1 >= gap*CT_KEPT ? 'left' : 'fixed';
  }
