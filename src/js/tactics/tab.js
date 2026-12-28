  /* ---- Tactics (tt*, 2026-11-03; the user: "how well I spot tactics, for me and for my opponent, which ones I fall prey to
     most, which I succeed with most, and which show up most in the middlegame"). The fourth top tab, over the tactics you
     marked by hand on your games' moves (gnTacOf), in the games the site tab and the Filters keep (the CLAMP filter aside).
     A chance on a move your opponent made is yours (you played it or missed it); one on your own move is theirs (your move
     allowed it; whether they then found it is their skill, so it is never a score of yours: Lichess Insights calls that
     half "luck"). Your chances: how many you played. Their chances: what your moves allowed, per marked game. By tactic:
     each name's chances, with flags past Lichess's own floors (3 failures, 3 wins: PuzzleDashboard.scala). When they
     happen: the phase of the position after the move (the review's Phase card's division). Every chance as a board. A
     "No tactics" game counts as marked, with none. Nothing here is guessed by the engine. ---- */
  const TT_DAYS = 30, TT_RING = 10, TT_TREND = 10, TT_FLOOR = 3, TT_FEW = 3, TT_MOM_N = 12, TT_MOM_PHONE = 6, TT_ROWS_PHONE = 5;
  const TT_KINDS = [['played', 'You played'], ['missed', 'You missed'], ['tplayed', 'They played'], ['tmissed', 'They missed'], ['ended', 'Game over']];
  const TT_KIND_WORD = { played:['You played it', 'is-g'], missed:['You missed it', 'is-r'], tplayed:['They played it', 'is-r'], tmissed:['They missed it', 'is-n'], ended:['Game over', 'is-n'] };
  var TT = { sig:'', msig:'', model:null, m:{ kind:'', key:'', ph:-1 }, shown:0, back:null, y:null, rows:false, note:'' };
  var TT_RP = new Map(), TT_IO = null, TT_MS = 0;
  function ttOn(){ return GH_UI.view==='tactics'; }
  function ttPhone(){ return !!(window.matchMedia && matchMedia('(max-width:520px)').matches); }
  // a game's chances as the tab counts them (cheap: no replay): whose by the side to move after the move; a row whose side
  // isn't that (hand-edited, a damaged sync) is kept in the record and never counted
  // a set-up known only from its summary, with no side to move in its last position: its rows' own side is trusted
  function ttSideUnknown(g){ return !!g._summary && !ghIsStd(g) && !(typeof g.initialFen==='string' && g.initialFen.trim()) && g._bf==null; }
  function ttChancesOf(g, u){
    const me = ghMyColor(g, u)==='white' ? 'w' : 'b', out = [];
    gnTacOf(String(g.id)).list.forEach(c=>{
      if(!ttSideUnknown(g) && c.plies.some(p=> gnTacSideAfter(g, p)!==c.side)) return;
      const mine = c.side===me;
      out.push({ c, p:c.plies[0], mine, kind:c.out==='e' ? 'ended' : mine ? (c.out==='p' ? 'played' : 'missed') : (c.out==='p' ? 'tplayed' : 'tmissed'), ld:gnTacLd(String(g.id), c) });          // (ld: Larry-Duet's, 2026-12-01)
    });
    return out;
  }
  // your marked games that aren't loaded yet (from their records' summaries, as CLAMP's ctExtras)
  function ttExtras(base){
    if(typeof GN!=='object' || !GN || GH_UI.site==='chesscom') return [];
    const have = new Set(base.map(g=> String(g.id))), out = [];
    Object.keys(GN.notes).forEach(id=>{
      if(!gnIsAn(id)) return;
      const n = GN.notes[id], gid = id.slice(3);
      if(!n || !n.g || ccIsId(gid) || have.has(gid) || GH_STATE.ids.has(gid) || !gnTacOf(gid).has) return;
      const g = GH_STATE.extras.get(gid) || ghGameFromSummary(Object.assign({}, n, { id:gid }));
      if(!ghVsComputer(g)) out.push(g);
    });
    return out;
  }
  // a marked game as the review replays it, up to its last marked move (ctReplay's way): how far it goes, the phases, the
  // position after each marked move
  function ttReplay(g){
    const id = String(g.id), mv = String(g.moves || '').trim(), L = gnTacOf(id).list, upTo = L.reduce((t, c)=> Math.max(t, c.plies[c.plies.length - 1]), 0);
    const key = mv+'|'+(g.variant || '')+'|'+(g.initialFen || '')+'|'+(g._summary ? 1 : 0)+'|'+upTo+'|'+L.map(c=> c.plies[0]).join(',');
    let r = TT_RP.get(id);
    if(r && r.key===key) return r;
    const toks = mv ? mv.split(/\s+/) : [];
    const noStart = !!g._summary && !ghIsStd(g) && !(typeof g.initialFen==='string' && g.initialFen.trim());
    const st0 = hvStartState(g), states = [st0], n = Math.min(toks.length, upTo);
    let st = st0;
    if(!noStart) for(let i = 0; i < n; i++){
      let m = null;
      try{ m = rpSanToMove(st, toks[i]); }catch(e){ m = null; }
      if(!m) break;
      st = pzApplyMoveRaw(st, m);
      states.push(st);
    }
    const can = states.length - 1, std = ghIsStd(g) && !noStart, after = {};
    L.forEach(c=>{ const p = c.plies[0]; if(p <= can) after[p] = states[p]; });
    r = { key, toks, can, off:st0.turn==='b' || (noStart && g._bf) ? 1 : 0, std, d:std && can ? hpfDivide(states) : null, after };
    TT_RP.set(id, r);
    return r;
  }
  function ttTop(xs){ const n = {}; xs.forEach(x=> x.c.keys.forEach(k=>{ n[k] = (n[k] || 0) + 1; })); return Object.entries(n).sort((a, b)=> b[1] - a[1] || tacName(a[0]).localeCompare(tacName(b[0])))[0] || null; }
  // per name: your chances (had, played; ended: yours on the game's last move, never in a rate), what your moves allowed
  // (allowed, they played), all its chances (n)
  function ttByKey(M){
    const by = {};
    M.forEach(x=> x.c.keys.forEach(k=>{
      const b = by[k] || (by[k] = { key:k, had:0, played:0, ended:0, allowed:0, tplayed:0, n:0 });
      b.n++;
      if(x.mine && x.kind==='ended') b.ended++;
      else if(x.mine){ b.had++; if(x.kind==='played') b.played++; }
      else if(!x.mine){ b.allowed++; if(x.kind==='tplayed') b.tplayed++; }
    }));
    return Object.values(by).sort((a, b)=> b.n - a.n || tacName(a.key).localeCompare(tacName(b.key)));
  }
  // the flags, each past Lichess's floor: YOU ALLOW (3+ allowed), YOU MISS (3+ missed, half or more of those you had), YOU
  // LAND (3+ played, a rate above your overall one)
  function ttFlags(rows, rate){
    const F = [];
    const allow = rows.filter(r=> r.allowed >= TT_FLOOR).sort((a, b)=> b.allowed - a.allowed || b.tplayed - a.tplayed)[0];
    if(allow) F.push({ k:'You allow', r:allow, t:'allow' });
    const miss = rows.filter(r=> r.had - r.played >= TT_FLOOR && (r.had - r.played) / r.had >= 0.5).sort((a, b)=> (b.had - b.played) - (a.had - a.played) || b.had - a.had)[0];
    if(miss) F.push({ k:'You miss', r:miss, t:'miss' });
    const land = rows.filter(r=> r.played >= TT_FLOOR && r.played / r.had > rate).sort((a, b)=> b.played - a.played || b.had - a.had)[0];
    if(land) F.push({ k:'You land', r:land, t:'land' });
    return F;
  }
  // what the tab shows (quick, no replays): over: filters on top of the page's (the brief's 30 days)
  function ttModel(base, over){
    const u = ghMe(), f = Object.assign({}, GH_FILTERS, { ck:'', ga:'' }, over || {}), now = ghoBriefNow(), from = now - TT_DAYS*86400e3;
    const all = base.concat(ttExtras(base)), scope = all.filter(g=> ghMatch(g, u, f));
    const G = [], todo = [];
    scope.forEach(g=>{
      const T = gnTacOf(String(g.id)), at = Number(g.createdAt) || 0, res = ghGameResult(g, u);
      if(T.has) G.push({ g, at, res, color:ghMyColor(g, u)==='white' ? 'white' : 'black', X:ttChancesOf(g, u) });
      else if(at >= from && ctHasMine(g, u)) todo.push({ g, at, res });
    });
    G.sort((a, b)=> b.at - a.at);
    todo.sort((a, b)=> (a.res==='loss' ? 0 : 1) - (b.res==='loss' ? 0 : 1) || b.at - a.at);
    const M = [];
    G.forEach(e=> e.X.forEach(x=> M.push(Object.assign({ e }, x))));
    M.sort((a, b)=> b.e.at - a.e.at || b.p - a.p);
    const yours = M.filter(x=> x.mine && x.kind!=='ended'), theirs = M.filter(x=> !x.mine), yEnded = M.filter(x=> x.mine && x.kind==='ended').length;
    const cnt = (xs, k)=> xs.filter(x=> x.kind===k).length;
    // the trend: your newest half of the marked games against the half before (CLAMP's Last 12)
    const half = Math.ceil(G.length / 2), nw = new Set(G.slice(0, half).map(e=> e.g.id));
    const yN = yours.filter(x=> nw.has(x.e.g.id)), yO = yours.filter(x=> !nw.has(x.e.g.id)), tN = theirs.filter(x=> nw.has(x.e.g.id)), tO = theirs.filter(x=> !nw.has(x.e.g.id));
    const played = cnt(yours, 'played'), rate = yours.length ? played / yours.length : 0, rows = ttByKey(M);
    let any = G.length > 0, other = false;
    if(!any) any = all.some(g=> gnTacOf(String(g.id)).has);
    if(!any && GH_UI.site!=='all') other = ghBaseList('all').some(g=> gnTacOf(String(g.id)).has);
    return { scope, G, M, yours, yEnded, theirs, played, tplayed:cnt(theirs, 'tplayed'), rate, rows, flags:ttFlags(rows, rate), todo, todoL:todo.filter(x=> x.res==='loss').length,
      trend:{ nN:half, nO:G.length - half, pN:cnt(yN, 'played'), hN:yN.length, pO:cnt(yO, 'played'), hO:yO.length, aN:tN.length, aO:tO.length },
      byId:new Map(G.map(e=> [String(e.g.id), e])), any, other, loading:!base.length && ghTabBusy(), phs:null };
  }
  // the phases (the slow part: a replay per marked game, kept in TT_RP): only when the signature changed
  function ttModelMoves(md){
    md.M.forEach(x=>{
      const r = ttReplay(x.e.g);
      x.r = r;
      x.can = x.p <= r.can;
      x.ph = x.can && r.std && r.d ? hpfPhaseOf(r.d, x.p) : null;
    });
    md.phs = [0, 1, 2].map(p=>{
      const xs = md.M.filter(x=> x.ph===p), y = xs.filter(x=> x.mine && x.kind!=='ended'), t = xs.filter(x=> !x.mine), yt = ttTop(y);
      return { p, n:xs.length, yTop:yt, yTopPlayed:yt ? y.filter(x=> x.c.keys.indexOf(yt[0]) >= 0 && x.kind==='played').length : 0, tTop:ttTop(t),
        played:y.filter(x=> x.kind==='played').length, had:y.length, allowed:t.length };
    });
    md.phN = md.M.filter(x=> x.ph!=null).length;
    // each tactic's chances per phase (the By tactic table; a chance under each of its names, as there)
    const byK = new Map(md.rows.map(r=>{ r.ph = [0, 0, 0]; return [r.key, r]; }));
    md.M.forEach(x=>{ if(x.ph!=null) x.c.keys.forEach(k=>{ const r = byK.get(k); if(r) r.ph[x.ph]++; }); });
    if(TT_RP.size > Math.max(400, 2*md.G.length)) TT_RP.forEach((r, id)=>{ if(!md.byId.has(id)) TT_RP.delete(id); });
    return md;
  }
  function ttSig(md){
    return [GH_UI.site, JSON.stringify(Object.assign({}, GH_FILTERS, { ck:'', ga:'' })), Math.floor(ghoBriefNow()/36e5), md.scope.length, md.todo.length, md.todoL, md.any ? 1 : 0, md.other ? 1 : 0,
      md.loading ? 1 : 0, ghMe() || '', md.G.map(e=> e.g.id+'@'+e.at+e.res+e.color+(e.g._summary ? 's' : '')+gnTacSig(String(e.g.id))).join(';')].join('|');
  }
  function ttRender(base){
    const sec = document.getElementById('tt'), t0 = performance.now();
    const md = ttModel(base);
    const cnt = document.getElementById('gh-count');
    const ct = md.loading ? '' : md.G.length ? ghoN(md.G.length, 'game')+' with tactic marks of '+ghoN(md.scope.length, 'game')+' against people' : 'No tactic marks yet in '+ghoN(md.scope.length, 'game')+' against people';
    if(cnt.textContent!==ct) cnt.textContent = ct;
    const sig = ttSig(md);
    if(sig!==TT.sig || !TT.model){
      const fa = document.activeElement, fid = fa && sec.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
      TT.sig = sig;
      TT.model = ttModelMoves(md);
      ttDrawAll(md);
      ttDrawMoments();
      if(fid){ const el = Array.from(sec.querySelectorAll('[data-fid]')).find(x=> x.dataset.fid===fid); if(el) try{ el.focus({ preventScroll:true }); }catch(e){} }
    } else ttDrawMoments();
    ttBack();
    TT_MS = performance.now() - t0;
  }
  const ttEl = (tag, cls, text)=> ghEl(tag, cls, text);
  function ttBtn(cls, text, act, fid){ const b = ghEl('button', cls, text); b.type = 'button'; b.dataset.act = act; if(fid) b.dataset.fid = fid; return b; }
  function ttDrawAll(md){
    const ids = ['tt-hero', 'tt-by', 'tt-when'], empty = document.getElementById('tt-empty'), show = md.G.length > 0;
    ids.forEach(id=>{ document.getElementById(id).hidden = !show; });
    document.getElementById('tt-src').hidden = !show;
    empty.textContent = '';
    empty.hidden = show || md.loading;
    if(!show){
      if(empty.hidden) return;
      const out = md.any && ghActiveCount() > (GH_FILTERS.ck ? 1 : 0), tab = !md.any && md.other;
      if(out || tab){
        empty.appendChild(ttEl('h3', 'ct-h', out ? 'No marked games match the Filters' : 'No marked games in this tab'));
        empty.appendChild(ttEl('p', 'ct-sub', out ? 'Your games with tactic marks are outside the Filters you set.' : 'Your games with tactic marks are in the other site\u2019s games: see them in All.'));
        const b = ttBtn('btn btn-ghost ct-empty-b', out ? 'Clear filters' : 'Show All', out ? 'clear' : 'all', 'empty');
        empty.appendChild(b);
        return;
      }
      empty.appendChild(ttEl('p', 'ct-k', 'Tactics'));
      empty.appendChild(ttEl('h3', 'ct-h', 'No tactics marked yet.'));
      const p = ttEl('p', 'tt-empty-t');
      p.append(document.createTextNode('In a game\u2019s review, press '), ttEl('span', 'kbd', 'T'), document.createTextNode(' on a move, or right-click it (press and hold on touch) and choose '), ttEl('b', '', 'Mark a tactic'), document.createTextNode('.'));
      empty.appendChild(p);
      const latest = md.scope.slice().sort((a, b)=> (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))[0];
      if(latest){ const b = ttBtn('tx-btn is-go ct-empty-b', 'Open your latest game', 'latest', 'empty'); b.dataset.gid = String(latest.id); empty.appendChild(b); }
      else { const b = ttBtn('btn btn-ghost ct-empty-b', 'Go to Games', 'to-games', 'empty'); empty.appendChild(b); }
      return;
    }
    ttDrawHero(md);
    ttDrawBy(md);
    ttDrawWhen(md);
    { const dzt = dzGames(md.G, 't'), dzo = !!dzt && !dzMine(md.G, 't'), nl = md.M.filter(x=> x.ld).length, nu = md.M.length - nl; ibWords(document.getElementById('tt-src'), [[dzo ? 'From the tactics Larry-Duet marked in '+ghoN(md.G.length, 'game')+' (of '+ghoN(md.scope.length, 'game')+' against people).' : dzt ? 'From the tactics in '+ghoN(md.G.length, 'game')+' (of '+ghoN(md.scope.length, 'game')+' against people): '+(nu ? nu+' you marked \u00b7 ' : '')+nl+' Larry-Duet\u2019s.' : 'From the tactics you marked by hand in '+ghoN(md.G.length, 'game')+' (of '+ghoN(md.scope.length, 'game')+' against people).', 0], [(dzt ? '' : ' Nothing here is guessed by the engine.')+' The Filters above apply.', 1]]); }      // (Larry-Duet's count stays on the card with the others; the rules are in the Info box)
  }
  // a trend chip: an arrow and a color only when each half has 10+ chances (else grey)
  function ttTrend(text, delta, enough, lowerIsBetter){
    let cls = ' is-flat', arrow = '';
    if(enough && Math.abs(delta) > 0.05){ const good = lowerIsBetter ? delta < 0 : delta > 0; cls = good ? ' is-down' : ' is-up'; arrow = delta > 0 ? '\u2191 ' : '\u2193 '; }
    return ttEl('span', 'ct-trend'+cls, arrow + text);
  }
  function ttRing(frac, label){
    const NS = ARROW_SVG_NS, s = document.createElementNS(NS, 'svg'), R = 34, C = 2 * Math.PI * R;
    const mk = (tag, a)=>{ const e = document.createElementNS(NS, tag); Object.keys(a).forEach(k=> e.setAttribute(k, a[k])); s.appendChild(e); return e; };
    s.setAttribute('class', 'tt-ring'); s.setAttribute('viewBox', '0 0 84 84'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', label);
    mk('circle', { cx:42, cy:42, r:R, fill:'none', 'stroke-width':12, 'class':'tt-ring-bg' });
    mk('circle', { cx:42, cy:42, r:R, fill:'none', 'stroke-width':12, 'stroke-dasharray':(C * frac)+' '+C, transform:'rotate(-90 42 42)', 'class':'tt-ring-fg' });
    mk('text', { x:42, y:49, 'text-anchor':'middle' }).textContent = Math.round(frac * 100)+'%';
    return s;
  }
  function ttDrawHero(md){
    const box = document.getElementById('tt-hero'), tr = md.trend, Y = md.yours.length, P = md.played, mg = md.G.length, E = md.yEnded;
    box.textContent = '';
    const halves = ttEl('div', 'tt-halves'), h1 = ttEl('div', 'tt-half'), ringed = Y >= TT_RING;
    if(!ringed) h1.classList.add('no-ring');
    // your chances on the game's last move (Game over) count as ones you had, never in the played rate
    const k1 = ttEl('h3', 'ct-k', 'Your chances \u00b7 '+(Y + E)+' in '+ghoN(mg, 'marked game'));
    k1.id = 'tt-hero-k';
    h1.appendChild(k1);
    if(ringed) h1.appendChild(ttRing(md.rate, P+' of '+Y+' played'));
    h1.appendChild(ttEl('div', 'ct-big', Y ? P+' of '+Y : '0'));
    h1.appendChild(ttEl('div', 'ct-what', Y ? 'You played '+P+' of the '+Y+' tactic'+(Y===1 ? '' : 's')+' you had.' : 'No tactics of yours to play or miss in these games.'));
    const ended = E ? E+(Y ? ' more' : '')+(E===1 ? ' was' : ' were')+' on the game\u2019s last move (Game over).' : '';
    if(Y || E) h1.appendChild(ttEl('div', 'ct-vs', (Y ? 'You missed '+(Y - P)+'.'+(E ? ' ' : '') : '')+ended));
    if(tr.nO){
      const t = ttEl('div', 'ct-vs tt-trl');
      t.appendChild(ttTrend(tr.pN+' of '+tr.hN, (tr.hN ? tr.pN / tr.hN : 0) - (tr.hO ? tr.pO / tr.hO : 0), tr.hN >= TT_TREND && tr.hO >= TT_TREND, false));
      t.appendChild(document.createTextNode(' in your newest '+ghoN(tr.nN, 'marked game')+', '+tr.pO+' of '+tr.hO+' in the '+tr.nO+' before.'));
      h1.appendChild(t);
    }
    const a1 = ttEl('div', 'ct-acts');
    if(Y - P) a1.appendChild(ttBtn('ct-l', 'See the '+(Y - P)+' you missed', 'kind', 'hero|missed')).dataset.kind = 'missed';
    if(P) a1.appendChild(ttBtn('ct-l', 'See the '+P+' you played', 'kind', 'hero|played')).dataset.kind = 'played';
    if(E) a1.appendChild(ttBtn('ct-l', 'See the '+E+' on the last move', 'kind', 'hero|yended')).dataset.kind = 'yended';
    h1.appendChild(a1);
    const h2 = ttEl('div', 'tt-half no-ring'), A = md.theirs.length, per = mg ? A / mg : 0;
    h2.appendChild(ttEl('h3', 'ct-k', 'Their chances \u00b7 what your moves allowed'));
    h2.appendChild(ttEl('div', 'ct-big', String(A)));
    h2.appendChild(ttEl('div', 'ct-what', 'Your moves allowed '+A+' tactic'+(A===1 ? '' : 's')+' in '+ghoN(mg, 'marked game')+' ('+per.toFixed(1)+' a game).'));
    h2.appendChild(ttEl('div', 'ct-vs', 'They played '+md.tplayed+' and missed '+md.theirs.filter(x=> x.kind==='tmissed').length+'.'));
    if(tr.nO){
      const pN = tr.nN ? tr.aN / tr.nN : 0, pO = tr.nO ? tr.aO / tr.nO : 0, t = ttEl('div', 'ct-vs tt-trl');
      t.appendChild(ttTrend(pN.toFixed(1)+' a game', pN - pO, tr.aN >= TT_TREND && tr.aO >= TT_TREND, true));
      t.appendChild(document.createTextNode(' in your newest '+tr.nN+', '+pO.toFixed(1)+' in the '+tr.nO+' before.'));
      h2.appendChild(t);
    }
    const a2 = ttEl('div', 'ct-acts');
    if(A) a2.appendChild(ttBtn('ct-l', 'See the '+A+' you allowed', 'kind', 'hero|allowed')).dataset.kind = 'allowed';
    h2.appendChild(a2);
    halves.append(h1, h2);
    box.appendChild(halves);
    if(md.todo.length){
      const todo = ttEl('div', 'ct-todo'), t = ttEl('span', 'ct-todo-t');
      todo.appendChild(ttEl('span', 'ct-k', 'Not marked yet'));
      t.append(ttEl('b', '', ghoN(md.todo.length, 'game')), document.createTextNode(' in the last '+TT_DAYS+' days '+(md.todo.length===1 ? 'has' : 'have')+' no tactic marks ('+md.todoL+(md.todoL===1 ? ' loss' : ' losses')+').'));
      const o = ttBtn('ct-l', md.todoL ? 'Open them, losses first' : 'Open them', 'todo', 'todo');
      o.setAttribute('aria-label', 'Open the first of them: '+(md.todoL ? 'your newest loss' : 'your newest game')+' with no tactic marks');
      todo.append(t, o);
      box.appendChild(todo);
    }
  }
  function ttDrawBy(md){
    const box = document.getElementById('tt-by');
    box.textContent = '';
    const head = ttEl('div', 'ct-head'), h = ttEl('h3', 'ct-h', 'By tactic');
    h.id = 'tt-by-h';
    head.append(h, ttEl('span', 'ct-n', ghoN(md.M.length, 'chance')));
    box.appendChild(head);
    if(md.flags.length){
      const ul = ttEl('ul', 'tt-flags');
      md.flags.forEach(f=>{
        const r = f.r, li = ttEl('li', ''), s = ttEl('span', 'tt-ft');
        li.appendChild(ttEl('span', 'tt-fk', f.k));
        s.append(tacIcon(r.key, ''), ttEl('b', '', tacName(r.key)), document.createTextNode(f.t==='allow' ? ': '+r.allowed+' times, they played '+r.tplayed+'.'
          : f.t==='miss' ? ': you missed '+(r.had - r.played)+' of the '+r.had+' you had.'
          : ': '+r.played+' of the '+r.had+' you had ('+Math.round(100 * r.played / r.had)+'%; '+Math.round(100 * md.rate)+'% overall).'));
        li.appendChild(s);
        if(f.t==='land'){ const b = ttBtn('ct-l', 'See them', 'had', 'flag|'+f.t); b.dataset.key = r.key; b.dataset.kind = 'played'; b.setAttribute('aria-label', 'See the '+r.played+' '+tacName(r.key)+(r.played===1 ? ' chance' : ' chances')+' you played'); li.appendChild(b); }
        else { const b = ttBtn('ct-l', 'Practice '+tacPlural(r.key), 'practice', 'flag|'+f.t); b.dataset.key = r.key; li.appendChild(b); }
        ul.appendChild(li);
      });
      box.appendChild(ul);
    }
    const T = ttEl('div', 'tt-t');
    T.setAttribute('role', 'table');
    T.setAttribute('aria-labelledby', 'tt-by-h');
    const hd = ttEl('div', 'tt-r tt-hd');
    hd.setAttribute('role', 'row');
    ['Tactic', 'You had it', 'You allowed it', 'Phase', 'Practice'].forEach(t=>{ const c = ttEl('span', '', t); c.setAttribute('role', 'columnheader'); hd.appendChild(c); });
    T.appendChild(hd);
    const lim = ttPhone() && !TT.rows ? TT_ROWS_PHONE : 1e9;
    md.rows.forEach((r, i)=>{
      const row = ttEl('div', 'tt-r');
      row.setAttribute('role', 'row');
      if(i >= lim) row.hidden = true;
      const n = ttBtn('tt-nm', '', 'key', 'row|'+r.key);
      n.dataset.key = r.key;
      n.append(tacIcon(r.key, ''), ttEl('span', '', tacName(r.key)));
      n.setAttribute('aria-label', tacName(r.key)+': see its '+ghoN(r.n, 'moment'));
      const c0 = ttEl('div', 'tt-c0'); c0.setAttribute('role', 'rowheader'); c0.appendChild(n); row.appendChild(c0);
      const a = ttEl('div', 'tt-b tt-a');
      a.setAttribute('role', 'cell');
      a.appendChild(ttEl('span', 'tt-lab', 'You had it'));
      if(r.had){
        const t = ttEl('div', ''), b = ttBtn('tt-n', r.played+' of '+r.had, 'had', 'had|'+r.key);
        b.dataset.key = r.key;
        b.setAttribute('aria-label', 'You played '+r.played+' of the '+r.had+' '+tacName(r.key)+' chances you had: show them');
        t.append(b, ttEl('span', 'tt-bt', ' played'));
        a.appendChild(t);
        const trk = ttEl('div', 'tt-tr'+(r.had < TT_FEW ? ' is-few' : '')), g = ttEl('i', 'g');
        g.style.width = (100 * r.played / r.had).toFixed(1)+'%';
        trk.appendChild(g);
        trk.setAttribute('aria-hidden', 'true');
        if(r.had < TT_FEW) trk.title = 'Too few to call';
        a.appendChild(trk);
      }
      if(r.ended){
        const t = ttEl('div', ''), b = ttBtn('tt-n', r.ended+' game over', 'had', 'end|'+r.key);
        b.dataset.key = r.key; b.dataset.kind = 'yended';
        b.setAttribute('aria-label', r.ended+' '+tacName(r.key)+(r.ended===1 ? ' chance' : ' chances')+' of yours on the game\u2019s last move: show them');
        t.appendChild(b);
        a.appendChild(t);
      }
      if(!r.had && !r.ended) a.appendChild(ttEl('span', 'tt-none', '\u2013'));
      row.appendChild(a);
      const c = ttEl('div', 'tt-b tt-c');
      c.setAttribute('role', 'cell');
      c.appendChild(ttEl('span', 'tt-lab', 'You allowed it'));
      if(r.allowed){
        const t = ttEl('div', ''), b = ttBtn('tt-n', r.allowed+(r.allowed===1 ? ' time' : ' times'), 'allowed', 'al|'+r.key);
        b.dataset.key = r.key;
        b.setAttribute('aria-label', 'Your moves allowed '+tacName(r.key)+' '+r.allowed+(r.allowed===1 ? ' time' : ' times')+', they played '+r.tplayed+': show them');
        t.append(b, ttEl('span', 'tt-bt', ' \u00b7 they played '+r.tplayed));
        c.appendChild(t);
      } else c.appendChild(ttEl('span', 'tt-none', '\u2013'));
      row.appendChild(c);
      // where this tactic came up (the user, 2026-11-04): only the phases it has; each count opens those moments
      const q = ttEl('div', 'tt-b tt-phc'), ql = ttEl('div', 'tt-phl');
      q.setAttribute('role', 'cell');
      q.appendChild(ttEl('span', 'tt-lab', 'Phase'));
      (r.ph || []).forEach((n, i)=>{
        if(!n) return;
        const b = ttBtn('tt-phn', CT_PHASES[i]+' '+n, 'keyph', 'keyph|'+r.key+'|'+i);
        b.dataset.key = r.key; b.dataset.ph = String(i);
        b.setAttribute('aria-label', tacName(r.key)+' in the '+CT_PHASES[i].toLowerCase()+': see its '+ghoN(n, 'moment'));
        ql.appendChild(b);
      });
      q.appendChild(ql.childNodes.length ? ql : ttEl('span', 'tt-none', '\u2013'));
      row.appendChild(q);
      const p = ttEl('span', 'tt-pr');
      p.setAttribute('role', 'cell');
      if((r.had - r.played) + r.allowed >= 2){
        const b = ttBtn('ct-l', 'Practice', 'practice', 'pr|'+r.key);
        b.dataset.key = r.key;
        b.setAttribute('aria-label', 'Practice '+tacPlural(r.key)+' in the Puzzles drill');
        const w = ttEl('small', '', pzrWord());          // rated, or unrated with Puzzle rating off (pzrShow keeps it right)
        w.dataset.pzr = '';
        p.append(b, w);
      }
      row.appendChild(p);
      T.appendChild(row);
    });
    box.appendChild(T);
    if(md.rows.length > lim){ const m = ttBtn('ct-l ct-more', 'Show '+(md.rows.length - lim)+' more tactic'+(md.rows.length - lim===1 ? '' : 's'), 'rows', 'rows'); box.appendChild(m); }
  }
  function ttDrawWhen(md){
    const box = document.getElementById('tt-when');
    box.textContent = '';
    const head = ttEl('div', 'ct-head'), h = ttEl('h3', 'ct-h', 'When they happen');
    h.id = 'tt-when-h';
    head.append(h, ttEl('span', 'ct-n info-only', 'Phase of the position after the move, as the review\u2019s Phase card divides the game'+(md.phN < md.M.length ? '. Standard games only' : '')+'.'));
    box.appendChild(head);
    const grid = ttEl('div', 'tt-phs');
    md.phs.forEach(x=>{
      const b = ttBtn('tt-p', '', 'ph', 'ph|'+x.p);
      b.dataset.ph = String(x.p);
      if(!x.n){ b.disabled = true; }
      b.appendChild(ttEl('span', 'ct-k', CT_PHASES[x.p]));
      const pn = ttEl('span', 'tt-pn', String(x.n));
      pn.appendChild(ttEl('small', '', x.n===1 ? ' chance' : ' chances'));
      b.appendChild(pn);
      const t = ttEl('span', 'tt-pt');
      if(!x.n) t.textContent = 'None marked here yet.';
      else {
        if(x.yTop) t.append(document.createTextNode('Yours most: '), tacIcon(x.yTop[0], ''), ttEl('b', '', tacName(x.yTop[0])), document.createTextNode(' ('+x.yTop[1]+', played '+x.yTopPlayed+')'));
        if(x.yTop && x.tTop) t.appendChild(ttEl('br', ''));
        if(x.tTop) t.append(document.createTextNode('Theirs most: '), tacIcon(x.tTop[0], ''), ttEl('b', '', tacName(x.tTop[0])), document.createTextNode(' ('+x.tTop[1]+')'));
      }
      b.appendChild(t);
      const r2 = ttEl('span', 'tt-pr2');
      if(x.had) r2.append(document.createTextNode('You played '), ttEl('b', '', x.played+' of '+x.had));
      if(x.had && x.allowed) r2.appendChild(document.createTextNode(' \u00b7 '));
      if(x.allowed) r2.append(document.createTextNode('allowed '), ttEl('b', '', String(x.allowed)));
      b.appendChild(r2);
      b.setAttribute('aria-label', CT_PHASES[x.p]+': '+ghoN(x.n, 'chance')+(x.n ? '. Show them' : ''));
      grid.appendChild(b);
    });
    box.appendChild(grid);
  }
  // Moments: the chances the chips keep, newest first (12, 6 on a phone, then as many more a tap)
  function ttKeep(x, m){
    if(m.kind==='had' && !(x.mine && x.kind!=='ended')) return false;
    if(m.kind==='allowed' && x.mine) return false;
    if(m.kind==='yended' && !(x.mine && x.kind==='ended')) return false;
    if(m.kind && m.kind!=='had' && m.kind!=='allowed' && m.kind!=='yended' && x.kind!==m.kind) return false;
    if(m.key && x.c.keys.indexOf(m.key) < 0) return false;
    if(m.ph >= 0 && x.ph!==m.ph) return false;
    return true;
  }
  function ttDrawMoments(){
    const box = document.getElementById('tt-mom'), md = TT.model;
    if(!md || !md.G.length || !md.M.length){ box.hidden = true; box.textContent = ''; TT.msig = ''; return; }
    const m = TT.m;
    if((m.key || m.kind || m.ph >= 0) && !md.M.some(x=> ttKeep(x, m))){ TT.m = { kind:'', key:'', ph:-1 }; TT.shown = 0; TT.note = ''; }
    const L = md.M.filter(x=> ttKeep(x, TT.m)), N = ttPhone() ? TT_MOM_PHONE : TT_MOM_N, shown = L.slice(0, Math.max(N, TT.shown));
    if(TT.ps!==PIECE_SVG){ TT.ps = PIECE_SVG; TT.psN = (TT.psN || 0) + 1; }          // a new piece set: the boards drawn again
    const msig = TT.sig+'|'+JSON.stringify(TT.m)+'|'+shown.length+'|'+TT.note+'|'+TT.psN;
    if(msig===TT.msig && box.firstChild){ box.hidden = false; return; }
    const fa = document.activeElement, fid = fa && box.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
    TT.msig = msig;
    box.hidden = false;
    box.textContent = '';
    const head = ttEl('div', 'ct-mom-h'), ht = ttEl('div', ''), h = ttEl('h3', 'ct-h', 'Moments');
    h.id = 'tt-mom-h';
    ht.append(h, ttEl('p', 'ct-sub info-only', (dzGames(md.G, 't') ? 'Every marked chance' : 'Every chance you marked')+', newest first: the position after the move that allowed it. A card opens the review there.'));
    head.appendChild(ht);
    const chips = ttEl('div', 'ct-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Show');
    const all = ttBtn('ct-chip is-all', 'All '+md.M.length, 'chip', 'chip|all');
    all.dataset.kind = '';
    all.setAttribute('aria-pressed', !TT.m.kind ? 'true' : 'false');
    chips.appendChild(all);
    TT_KINDS.forEach(k=>{
      const n = md.M.filter(x=> x.kind===k[0]).length;
      if(!n && k[0]==='ended') return;
      const b = ttBtn('ct-chip is-all', k[1]+' '+n, 'chip', 'chip|'+k[0]);
      b.dataset.kind = k[0];
      b.setAttribute('aria-pressed', TT.m.kind===k[0] ? 'true' : 'false');
      chips.appendChild(b);
    });
    const x = (label, act, ic)=>{
      const b = ttBtn('ct-chip is-b tt-kchip', '', act, 'chip|'+act);
      if(ic) b.appendChild(tacIcon(ic, ''));
      b.appendChild(ttEl('span', '', label+' ('+L.length+')'));
      const xx = ttEl('span', 'gh-rep-x', '\u00d7');
      xx.setAttribute('aria-hidden', 'true');
      b.appendChild(xx);
      b.setAttribute('aria-label', 'Remove: '+label);
      chips.appendChild(b);
    };
    if(TT.m.kind==='had') x('You had', 'unkind');
    if(TT.m.kind==='allowed') x('Your moves allowed', 'unkind');
    if(TT.m.kind==='yended') x('Yours, game over', 'unkind');
    if(TT.m.key) x(tacName(TT.m.key), 'unkey', TT.m.key);
    if(TT.m.ph >= 0) x(CT_PHASES[TT.m.ph], 'unph');
    head.appendChild(chips);
    box.appendChild(head);
    if(TT.note) box.appendChild(ttEl('p', 'ct-sub tt-fnote', TT.note));
    const grid = ttEl('div', 'ct-mgrid');
    shown.forEach(y=> grid.appendChild(ttMomCard(y)));
    box.appendChild(grid);
    if(L.length > shown.length){
      const k = Math.min(N, L.length - shown.length), b = ttBtn('ct-l ct-more', 'Show '+k+' more', 'more', 'more');
      b.setAttribute('aria-label', 'Show '+k+' more of '+L.length);
      box.appendChild(b);
    }
    ttMomFill(grid);
    if(fid){ const el = Array.from(box.querySelectorAll('[data-fid]')).find(y=> y.dataset.fid===fid); if(el) try{ el.focus({ preventScroll:true }); }catch(e){} }
  }
  function ttMomCard(x){
    const e = x.e, g = e.g, r = x.r || ttReplay(g), lab = ghClampLabel(x.p, r.toks[x.p - 1], r.off), opp = ghOppName(ghPlayers(g, ghMe()).opp);
    const can = x.can!==false, b = ttEl(can ? 'button' : 'div', 'ct-m tt-m'+(can ? '' : ' is-off'));
    if(can){ b.type = 'button'; b.dataset.act = 'open'; }
    b.style.setProperty('--c', TAC_COLOR);
    b.dataset.gid = String(g.id); b.dataset.ply = String(x.p); b.dataset.fid = 'm|'+g.id+'|'+x.p;
    if(can) b.appendChild(ttEl('span', 'ct-mbd'));
    else b.appendChild(ttEl('span', 'ct-moff', 'The review can\u2019t show this move'));
    const me = e.color==='white' ? 'w' : 'b', l1 = ttEl('span', 'ct-mmv tt-mtags');
    x.c.keys.forEach(k=>{ const t = ttEl('span', 'tt-mtag'); t.append(tacIcon(k, tacIconOut(x.c, me, null)), ttEl('span', '', tacName(k))); l1.appendChild(t); });
    b.appendChild(l1);
    const w = TT_KIND_WORD[x.kind], l2 = ttEl('span', 'ct-mmv');
    l2.appendChild(ttEl('span', 'tt-out '+w[1], w[0]));
    if(x.ph!=null) l2.appendChild(ttEl('span', 'ct-mph', CT_PHASES[x.ph]));
    b.appendChild(l2);
    const l3 = ttEl('span', 'ct-mft');
    l3.append(document.createTextNode('after '), ttEl('b', '', lab));
    b.appendChild(l3);
    if(x.c.note) b.appendChild(ttEl('span', 'ct-mnt', '\u201c'+x.c.note+'\u201d'));
    const ft = ttEl('span', 'ct-mft');
    ft.append(ttEl('b', '', ctRes(e.res)), document.createTextNode(' vs '+opp+' \u00b7 '+ctDay(e.at)));
    b.appendChild(ft);
    if(can) b.setAttribute('aria-label', x.c.keys.map(tacName).join(' and ')+', '+w[0]+', after '+lab+(x.ph!=null ? ', '+CT_PHASES[x.ph].toLowerCase() : '')+'. '+(x.c.note ? (x.ld ? 'Larry-Duet\u2019s note: ' : 'Your note: ')+x.c.note+'. ' : '')
      +ctRes(e.res)+' against '+opp+', '+ctDay(e.at)+'. Open the review there'+(x.ld ? ', Larry-Duet\u2019s' : ''));          // (its own: 2026-12-01)
    return b;
  }
  // a card's board: the position after the move that allowed it, from your side, the tactic's arrows and pieces in magenta
  // (no step numbers on a board this small)
  function ttMomFill(root){
    const fill = (bd)=>{
      if(bd.firstChild || !bd.isConnected) return;
      const card = bd.closest('.ct-m'), e = card && TT.model ? TT.model.byId.get(card.dataset.gid) : null;
      if(!e) return;
      const p = Number(card.dataset.ply), x = TT.model.M.find(y=> y.e===e && y.p===p), st = x && ttReplay(e.g).after[p];
      if(!st) return;
      try{
        const mb = nbMiniBoard({ fen:pzStateToFEN(st, p), flip:e.color==='black', arrows:[], squares:[], label:'', ply:null, line:null, extra:[] });
        const svg = mb.querySelector('.nb-board-svg');
        if(svg) hvTacPaint(svg, x.c, { flip:e.color==='black', mini:true, sqPx:24 });
        bd.appendChild(mb);
      }catch(err){}
    };
    const list = root.querySelectorAll('.ct-mbd');
    if(!('IntersectionObserver' in window)){ list.forEach(fill); return; }
    if(!TT_IO){
      const cb = (ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ TT_IO.unobserve(en.target); fill(en.target); } }); };
      try{ TT_IO = new IntersectionObserver(cb, { root:document, rootMargin:'600px 0px' }); }catch(e){ TT_IO = new IntersectionObserver(cb, { rootMargin:'600px 0px' }); }
    }
    list.forEach(bd=>{ if(!bd.firstChild) TT_IO.observe(bd); });
  }
  // Moments for a kind, a name or a phase, from the first again; go: scrolled to, the keyboard on its chips
  function ttSetMoments(m, go, note){
    TT.m = { kind:m.kind || '', key:TAC_SET.has(m.key) ? m.key : '', ph:m.ph >= 0 ? m.ph : -1 };
    TT.shown = 0;
    TT.note = note || '';
    ttDrawMoments();
    if(!go) return;
    const box = document.getElementById('tt-mom');
    if(!box || box.hidden) return;
    window.scrollTo({ top:Math.max(0, window.scrollY + box.getBoundingClientRect().top - 12) });
    const el = box.querySelector('.ct-chip.is-b') || box.querySelector('.ct-chip[aria-pressed="true"]');
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  }
  // a name's Puzzles drill (Lichess's own theme; it counts on your Lichess puzzle rating when a token is set and Puzzle rating is on)
  function ttPractice(key){ if(TAC_SET.has(key)) openDeepLink('puzzle?theme='+encodeURIComponent(key)+'&start=1'); }
  // the review at a marked move (it opens before the move and plays it, then the cue: hvTacGo); back here where you were
  function ttOpen(e, p, fid){
    TT.back = { y:window.scrollY, fid };
    ghOpenGame(e.g, { at:{ ply:p - 1 }, tac:{ ply:p } });
  }
  function ttBack(){
    const B = TT.back;
    if(!B || currentView!=='history') return;
    TT.back = null;
    const put = ()=>{
      if(currentView!=='history' || !ttOn()) return;
      window.scrollTo({ top:B.y });
      const el = B.fid ? Array.from(document.querySelectorAll('#tt [data-fid]')).find(x=> x.dataset.fid===B.fid) : null;
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    };
    put();
    requestAnimationFrame(put);
  }
  (function ttWire(){
    const sec = document.getElementById('tt');
    // a phone's limits (5 rows, 6 cards) follow the screen when it turns or narrows past them
    try{ const mq = matchMedia('(max-width:520px)'), redo = ()=>{ if(currentView==='history' && ttOn() && TT.model && TT.model.G.length){ ttDrawBy(TT.model); TT.msig = ''; ttDrawMoments(); } };
      if(mq.addEventListener) mq.addEventListener('change', redo); else if(mq.addListener) mq.addListener(redo); }catch(e){}
    sec.addEventListener('click', (e)=>{
      const t = e.target.closest('button');
      if(!t || !sec.contains(t) || t.disabled) return;
      const md = TT.model, a = t.dataset.act;
      if(a==='open'){
        const x = md && md.byId.get(t.dataset.gid);
        if(x) ttOpen(x, Number(t.dataset.ply), t.dataset.fid);
        return;
      }
      if(a==='kind') ttSetMoments({ kind:t.dataset.kind }, true);
      else if(a==='key') ttSetMoments({ key:t.dataset.key }, true);
      else if(a==='had') ttSetMoments({ key:t.dataset.key, kind:t.dataset.kind || 'had' }, true);
      else if(a==='allowed') ttSetMoments({ key:t.dataset.key, kind:'allowed' }, true);
      else if(a==='ph') ttSetMoments({ ph:Number(t.dataset.ph) }, true);
      else if(a==='keyph') ttSetMoments({ key:t.dataset.key, ph:Number(t.dataset.ph) }, true);
      else if(a==='practice') ttPractice(t.dataset.key);
      else if(a==='chip') ttSetMoments({ kind:t.dataset.kind, key:TT.m.key, ph:TT.m.ph }, false, TT.note);
      else if(a==='unkind' || a==='unkey' || a==='unph'){
        ttSetMoments({ kind:a==='unkind' ? '' : TT.m.kind, key:a==='unkey' ? '' : TT.m.key, ph:a==='unph' ? -1 : TT.m.ph }, false, TT.note);
        const f = document.querySelector('#tt-mom .ct-chip[aria-pressed="true"]');
        if(f) try{ f.focus({ preventScroll:true }); }catch(err){}
      }
      else if(a==='more'){
        const was = document.querySelectorAll('#tt-mom .ct-m').length;
        TT.shown = was + (ttPhone() ? TT_MOM_PHONE : TT_MOM_N);
        ttDrawMoments();
        const next = Array.from(document.querySelectorAll('#tt-mom .ct-m')).slice(was).find(c=> c.tagName==='BUTTON') || document.querySelector('#tt-mom .ct-more');
        if(next) try{ next.focus(); }catch(err){}
      }
      else if(a==='rows'){ TT.rows = true; ttDrawBy(md); const r = document.querySelectorAll('#tt-by .tt-r:not(.tt-hd)')[TT_ROWS_PHONE]; const b = r && r.querySelector('button'); if(b) try{ b.focus(); }catch(err){} }
      else if(a==='todo'){ const x = md && md.todo[0]; if(x){ TT.back = { y:window.scrollY, fid:'todo' }; ghOpenGame(x.g); } }
      else if(a==='latest'){ const g = (md ? md.scope : []).find(y=> String(y.id)===t.dataset.gid); if(g) ghOpenGame(g); }
      else if(a==='to-games'){ ghoSetView('games'); ctFocusList(); }
      else if(a==='clear' || a==='all'){ if(a==='clear') ghClearFilters(); else ghSetSite('all'); const f = document.querySelector('#gh-view .toggle[aria-pressed="true"]'); if(f) try{ f.focus({ preventScroll:true }); }catch(err){} }
    });
  })();
  // ---- the Openings Daily brief's one Tactics line (2026-11-03, the user: one line, after the CLAMP fact): the Tactics
  // tab's top flag over your marked games of the last 30 days (marks are few: the brief's own week would rarely clear the
  // floor). YOU MISS first (3+ missed, half or more of those you had), else YOU ALLOW (3+); under the floors, none. Its
  // note is the newest one; Go to move opens the move it names (else the newest); See the N sets the Date filter to the
  // last 30 days and opens Moments on exactly those N. ----
  function ttBriefOf(){
    const md = ttModel(ghBaseList(), { date:String(TT_DAYS) }), by = {};
    md.M.forEach(x=> x.c.keys.forEach(k=>{
      const b = by[k] || (by[k] = { key:k, had:0, missed:[], allowed:[], tplayed:0 });
      if(x.mine){ if(x.kind==='ended') return; b.had++; if(x.kind==='missed') b.missed.push(x); }
      else { b.allowed.push(x); if(x.kind==='tplayed') b.tplayed++; }
    }));
    const R = Object.values(by);
    const miss = R.filter(r=> r.missed.length >= TT_FLOOR && r.missed.length / r.had >= 0.5).sort((a, b)=> b.missed.length - a.missed.length || b.had - a.had)[0];
    if(miss) return { kind:'miss', r:miss, list:miss.missed };
    const allow = R.filter(r=> r.allowed.length >= TT_FLOOR).sort((a, b)=> b.allowed.length - a.allowed.length || b.tplayed - a.tplayed)[0];
    return allow ? { kind:'allow', r:allow, list:allow.allowed } : null;
  }
  function ttBriefFact(){
    let B = null;
    try{ B = ttBriefOf(); }catch(e){ B = null; }
    if(!B) return null;
    const r = B.r, list = B.list.slice().sort((a, b)=> b.e.at - a.e.at || b.p - a.p);
    const lab = (x)=>{ const toks = String(x.e.g.moves || '').trim().split(/\s+/), bf = / b /.test(String(x.e.g.initialFen || '')) || !!x.e.g._bf; return ghClampLabel(x.p, toks[x.p - 1], bf ? 1 : 0); };
    const noted = list.find(x=> x.c.note), go = noted || list[0], opp = ghOppName(ghPlayers(go.e.g, ghMe()).opp);
    const text = [{ ic:r.key }, [tacName(r.key)], B.kind==='miss' ? ': you missed '+r.missed.length+' of the '+r.had+' you had in the last '+TT_DAYS+' days.'
      : ': your moves allowed it '+r.allowed.length+' times in the last '+TT_DAYS+' days. They played it '+r.tplayed+'.'];
    if(noted) text.push(' Your note on ', [lab(noted)], ': \u201c'+noted.c.note+'\u201d.');
    const n = list.length;
    const acts = [
      { t:'Go to move', lab:'Go to '+lab(go)+' vs '+opp, go:()=>{ ghOpenGame(go.e.g, { at:{ ply:go.p - 1 }, tac:{ ply:go.p } }); } },
      { t:'See the '+n+' in Tactics', lab:'See the '+n+' in Tactics: the Date filter set to the last '+TT_DAYS+' days', go:()=>{ ttFromBrief(B.kind==='miss' ? 'missed' : 'allowed', r.key); } },
      { t:'Practice '+tacPlural(r.key), go:()=>{ ttPractice(r.key); } }];
    return { tag:'Tactics', cls:'is-tac', text, acts };
  }
  // See the N in Tactics: Game History's own Date filter to Last 30 days (its badge shows), the Tactics tab, Moments on
  // the brief's kind and name
  function ttFromBrief(kind, key){
    GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, { date:String(TT_DAYS) }));
    if(ttOn()) ghFiltersChanged(true); else { ghSaveFilters(); ghoSetView('tactics'); }
    if(!ttOn()) return;
    ttSetMoments({ kind, key }, true, 'Date: Last '+TT_DAYS+' days (Filters).');
  }
