  /* ---- your own numbers (psn*, 2026-11-24): Your structures (#ps-you, By structure | By opening) and, on a structure's
     page, your games in it (#ps-mine). Counted from what psAll has read: your standard games against people on the site
     tab, at the Filters' own Speed and Color, as Openings counts them (the other filters never apply in Positions). The
     split by side is the headline: you have role a ("the isolated pawn"), or your opponent has it; a symmetric structure
     is split by your color instead. A game counts once for a structure, and once on each side it was played on. Nothing
     is drawn from a half-read list: a line says how far the reading is, and what was drawn before stays meanwhile. ---- */
  var PSN = { M:null, key:'', open:'', n:0, rows:0, more:'', sig:'', none:'', ps:null, pg:{ id:'', f:'', n:0, more:false }, psg:null, at:0, tot:0, drawn:0 };
  var PSN_NM = new Map();          // an opening's name -> { slug, fam, cut }: what By opening groups by (a few hundred names for thousands of games)
  var PSN_RANKS = ['played', 'best', 'worst'], PSN_ROWS = 10, PSN_PAGE = 3, PSN_REC = 8;
  function psnView(){ return psPref().v==='o' ? 'o' : 's'; }
  function psnRank(){ return PSN_RANKS.indexOf(psPref().r) >= 0 ? psPref().r : 'played'; }
  function psnLvl(){ return psPref().l==='o' ? 'o' : 'c'; }
  function psnSet(k, v){ psPref()[k] = v; psPrefSave(); PSN.open = ''; PSN.n = 0; PSN.rows = 0; PSN.more = ''; psnYou(null); }
  // won, drawn and lost over a list of { e, x }, the score a whole percent (null without games)
  function psnTally(L){
    let W = 0, D = 0;
    L.forEach(y=>{ if(y.e.r==='win') W++; else if(y.e.r==='draw') D++; });
    return { n:L.length, W, D, L:L.length - W - D, score:L.length ? Math.round(100*(W + D/2)/L.length) : null };
  }
  function psnScore(m){ return m.score==null ? '\u2014' : m.score+'%'; }
  // what both ratings expected over a side's games (2026-12-01, How you play it): the Elo formula at each game with both
  // ratings, as Openings counts it (ghoMetrics' xexp; the ratings as ghPlayers gives them), a whole percent; '' with none
  function psnExp(L){
    const u = ghMe();
    let n = 0, x = 0;
    L.forEach(y=>{ const P = ghPlayers(y.e.g, u), o = Number(P.opp && P.opp.rating), me = Number(P.mine && P.mine.rating); if(P.opp && P.mine && P.opp.rating!=null && P.mine.rating!=null && isFinite(o) && isFinite(me)){ n++; x += 1 / (1 + Math.pow(10, (o - me) / 400)); } });
    return n ? 'The ratings expected '+Math.round(100*x/n)+'%'+(n < L.length ? ' ('+n+' of '+L.length+' games have both ratings)' : '') : '';
  }
  // which side of it you are on: 'a' (you have it) or 'b' (your opponent has it); a symmetric one: White or Black
  function psnSide(e, x, sym){ return sym ? (e.c==='white' ? 'a' : 'b') : ((e.c==='white')===!x.m ? 'a' : 'b'); }
  // m 2 | 3: its games stood both ways round (mostly as written | with the colors reversed): both, where the words differ ("the c3-d4 or c6-d5 chain")
  function psnHas(id, role, m){
    if(m < 2) return psRoleIs(id, role, m);
    const x = psRoleIs(id, role, m - 2).split(' '), y = psRoleIs(id, role, 3 - m).split(' '), k = x.findIndex((w, i)=> w!==y[i]);
    return k < 0 ? x.join(' ') : x.slice(0, k + 1).concat('or', y[k], x.slice(k + 1)).join(' ');          // (the same words but for the square's: psnModel's labels)
  }
  // a share in words: never 0% of something there is, nor 100% of something less
  function psnPc(n, N, t){ const p = Math.round(100*n/N); return n && !p ? (t ? '<1%' : 'under 1%') : n < N && p===100 ? (t ? '>99%' : 'over 99%') : p+'%'; }
  // a side in words: [its line, the line under it]
  function psnSideText(id, k, m){
    if(psCard(id).sym) return ['You as '+(k==='a' ? 'White' : 'Black'), ''];
    return k==='a' ? ['You have '+psnHas(id, 'a', m), ''] : ['Your opponent has '+psnHas(id, 'a', m), 'you have '+psnHas(id, 'b', m)];
  }
  function psnSideSay(id, k, m){
    if(psCard(id).sym) return 'you as '+(k==='a' ? 'White' : 'Black');
    return k==='a' ? 'you have '+psnHas(id, 'a', m) : 'your opponent has '+psnHas(id, 'a', m)+', you have '+psnHas(id, 'b', m);
  }
  // ---- the counts ----
  function psnModel(A, f){
    const u = ghMe(), E = [], sp = new Map(), by = new Map();
    let all = 0, named = 0;
    A.list.forEach(({ g, s })=>{
      if(!rpCounted(g)) return;
      const c = ghMyColor(g, u)==='white' ? 'white' : 'black';
      if(f.color && c!==f.color) return;
      all++; sp.set(g.speed, (sp.get(g.speed) || 0) + 1);
      if(f.speed && g.speed!==f.speed) return;
      E.push({ g, s, c, r:ghGameResult(g, u) });
    });
    E.sort((p, q)=> (Number(q.g.createdAt) || 0) - (Number(p.g.createdAt) || 0));
    E.forEach(e=>{
      const had = new Map();
      e.s.forEach(x=>{
        const r = psCard(x.id);
        if(!r) return;
        let t = by.get(x.id), h = had.get(x.id);
        if(!t) by.set(x.id, t = { id:x.id, sym:!!r.sym, all:[], a:[], b:[], way:[0, 0], c:{ white:0, black:0 } });
        if(!h){ had.set(x.id, h = {}); t.all.push({ e, x }); t.way[x.m ? 1 : 0]++; t.c[e.c]++; }
        const k = psnSide(e, x, t.sym);
        if(!h[k]){ h[k] = 1; t[k].push({ e, x }); }
      });
      if(had.size) named++;
    });
    const way = (L, m)=>{ if(!L.length) return m; const k = L.filter(y=> y.x.m).length, w = k*2 > L.length ? 1 : 0; return k && k < L.length ? 2 + w : w; };          // the way round most of them were (for the words: "the e5 wedge", "the e4 wedge")
    by.forEach(t=>{ t.n = t.all.length; t.m = t.way[1] > t.way[0] ? 1 : 0; t.ms = { a:way(t.a, t.m), b:way(t.b, t.m) }; t.color = t.c.black > t.c.white ? 'black' : 'white'; t.T = { a:psnTally(t.a), b:psnTally(t.b) }; });
    return { E, by, sp, all, named, ops:{} };
  }
  // what there is to show: the model (or the one drawn before, while new games are read) and the progress line
  function psnWho(){ return GH_UI.site+'|'+(ghMe() || '')+'|'+(ghCcUp() ? ccUser() : '')+'|'+(GH_FILTERS.speed || '')+'|'+(GH_FILTERS.color || ''); }      // whose games a count is of
  function psnNow(base){
    base = base || ghBaseList();
    const A = psAll(base), f = GH_FILTERS, busy = psLoading(), who = psnWho();
    PSN.tot = A.n;
    if(A.ready && !busy){
      const key = who+'|'+ghpBaseKey(base)+'|'+PS_GEN;
      if(PSN.key!==key){ PSN.M = psnModel(A, f); PSN.M.who = who; PSN.key = key; }
      return { M:PSN.M, wait:'' };
    }
    return { M:PSN.M && PSN.M.who===who ? PSN.M : null, wait:psnWait(A, busy) };
  }
  function psnWait(A, busy){
    if(busy) return A.n ? 'Loading your games\u2026 '+A.n.toLocaleString('en-US')+' so far.' : 'Loading your games\u2026';
    if(olBusy()) return 'Your games will be read after your online game.';
    return 'Reading your games\u2019 pawns: '+A.done.toLocaleString('en-US')+' of '+A.n.toLocaleString('en-US')+'\u2026';
  }
  // while every game is read (psTick): how far it is, rest: the games still to read
  function psnTick(rest){
    const t = performance.now(), el = document.getElementById(GH_UI.pcard ? 'ps-mine-prog' : 'ps-prog');
    if(!el || el.hidden || t - PSN.at < 250) return;
    PSN.at = t;
    const w = psnWait({ n:PSN.tot, done:Math.max(0, PSN.tot - rest) }, psLoading());
    if(el.textContent!==w) el.textContent = w;
  }
  // the opening a game counts under: your Repertoire Lab opening (o) or chapter (c), else Lichess's family (o) or
  // variation (c). null: your repertoire is here and the game isn't sorted by it yet
  function psnOf(e, lvl){
    const g = e.g, rr = rpReady() ? rpResult(g) : null;
    if(rpReady() && !rr) return null;
    if(rr && (rr.kind==='chapter' || rr.kind==='trunk')){
      const o = RP.ops.get(rr.openingId), c = rr.kind==='chapter' ? RP.chs.get(rr.chapterId) : null;
      if(o && lvl==='o') return { k:'o.'+o.id, n:o.name, x:'' };
      if(o && c) return { k:'c.'+o.id+'.'+c.id, n:(c.section ? c.section+' \u203a ' : '')+c.short, x:o.name };
      if(o) return { k:'t.'+o.id, n:'Before the chapters split', x:o.name };
    }
    const name = g.opening && g.opening.name ? String(g.opening.name) : '';
    let q = PSN_NM.get(name);
    if(!q){
      const cut = name ? ghoCut(name) : '', i = cut.indexOf(':');
      PSN_NM.set(name, q = { slug:ghOpeningSlug(g), fam:ghFamily(g), cut:i > 0 && cut.slice(i + 1).trim() ? cut : '' });
    }
    const x = rr ? 'Not in your repertoire' : '';
    if(q.slug==='none') return { k:'x.none', n:'No opening name', x };
    if(lvl==='c' && q.cut) return { k:'v.'+q.slug+'.'+ghSlug(q.cut), n:q.cut.slice(q.cut.indexOf(':') + 1).trim(), x:(x ? x+' \u00b7 ' : '')+q.fam, li:!ccIsId(g.id) };
    return { k:'f.'+q.slug, n:q.fam, x, li:!ccIsId(g.id) };
  }
  // the openings and the structures their games reach: most games first
  function psnOps(M, lvl){
    const rep = rpReady(), key = rep ? String(RP_STATS.classified) : '', was = M.ops[lvl];
    if(was && was.key===key && was.rp===RP) return was;
    const map = new Map();
    let wait = 0;
    M.E.forEach(e=>{
      const o = psnOf(e, lvl);
      if(!o){ wait++; return; }
      const k = e.c+'|'+o.k;
      let t = map.get(k);
      if(!t) map.set(k, t = { k, name:o.n, ctx:o.x, color:e.c, all:[], none:[], by:new Map(), li:!!o.li });
      else if(!t.li && o.li){ t.name = o.n; t.ctx = o.x; t.li = true; }
      t.all.push({ e, x:e.s[0] || null });
      const had = new Set();
      e.s.forEach(x=>{
        if(had.has(x.id) || !psCard(x.id)) return;
        had.add(x.id);
        const L = t.by.get(x.id);
        if(L) L.push({ e, x }); else t.by.set(x.id, [{ e, x }]);
      });
      if(!had.size) t.none.push({ e, x:null });
    });
    const list = [...map.values()].sort((p, q)=> q.all.length - p.all.length || p.name.localeCompare(q.name) || p.color.localeCompare(q.color));
    list.forEach(t=>{ t.st = [...t.by.entries()].map(([id, L])=> ({ id, L })).sort((p, q)=> q.L.length - p.L.length || psName(p.id).localeCompare(psName(q.id))); });
    return (M.ops[lvl] = { key, rp:RP, list, wait, rep });
  }
  function psnRecurring(t, n){ return t.all.length >= PSN_REC && n/t.all.length >= 0.25; }
  function psnOpName(t){ return (t.ctx ? t.ctx+': ' : '')+t.name; }
  // ---- the controls both screens share: Speed (the Filters' own, with each speed's games) and your color ----
  function psnCtl(box, id){
    const g1 = ghEl('div', 'ghv-g ps-g-sp'), k1 = ghEl('span', 'ghv-k', 'Speed'), sp = ghEl('div', 'toggle-row ghv-chips ps-speed');
    k1.id = id+'-sp-k'; sp.id = id+'-sp'; sp.setAttribute('role', 'group'); sp.setAttribute('aria-labelledby', k1.id);
    g1.appendChild(k1); g1.appendChild(sp);
    const g2 = ghEl('div', 'ghv-g'), k2 = ghEl('span', 'ghv-k', 'Your color'), co = ghEl('div', 'toggle-row gh-seg ghv-seg ps-mc');
    k2.id = id+'-col-k'; co.id = id+'-col'; co.setAttribute('role', 'group'); co.setAttribute('aria-labelledby', k2.id);
    [['', 'Either'], ['white', 'White'], ['black', 'Black']].forEach(x=>{ const b = psBtn('toggle', x[1]); b.dataset.val = x[0]; co.appendChild(b); });
    g2.appendChild(k2); g2.appendChild(co);
    box.insertBefore(g2, box.firstChild); box.insertBefore(g1, g2);
  }
  function psnCtlSync(id, M){
    const f = GH_FILTERS, sp = document.getElementById(id+'-sp');
    if(M) ghvChips(sp, [['', 'All', M.all]].concat(GHO_SPEEDS.filter(x=> M.sp.get(x[0]) || x[0]===(f.speed || '')).map(x=> [x[0], x[1], M.sp.get(x[0]) || 0])));
    else if(sp.firstChild){ sp.textContent = ''; sp.dataset.sig = ''; }
    if(sp.parentNode.hidden===!!M) sp.parentNode.hidden = !M;
    psnSeg(id+'-col', f.color || '');
  }
  function psnSeg(id, v){
    document.querySelectorAll('#'+id+' button').forEach(b=>{
      const on = b.dataset.val===v;
      if(b.getAttribute('aria-pressed')!==String(on)) b.setAttribute('aria-pressed', String(on));
      b.classList.toggle(b.classList.contains('gh-sub-b') ? 'is-on' : 'active', on);
    });
  }
  function psnCtlPress(t){
    const r = t.closest('.ps-speed, .ps-mc');
    if(!r || t.dataset.val==null) return false;
    const k = r.classList.contains('ps-speed') ? 'speed' : 'color';
    if((GH_FILTERS[k] || '')!==t.dataset.val) ghSetFilters({ [k]:t.dataset.val });
    return true;
  }
  function psnOnly(){
    const f = GH_FILTERS, s = f.speed ? (GHO_SPEEDS.find(x=> x[0]===f.speed) || ['', f.speed])[1] : '';
    return (s ? ' in '+s : '')+(f.color ? ' as '+(f.color==='white' ? 'White' : 'Black') : '');
  }
  // a redraw keeps the keyboard where it was: the same button (data-fid) or the same game's row and its button (a row that
  // went: the button of its list, back), and at the same height on the screen (games that came in above push nothing;
  // not a button that makes its own list longer)
  function psnKeep(box, draw, back){
    const fa = document.activeElement, inB = fa && fa!==box && box.contains(fa), fid = inB ? fa.dataset.fid || '' : '';
    const row = inB && !fid ? fa.closest('.history-row') : null, gid = row ? row.dataset.gid : '', sel = row && fa!==row ? ghRowFocusSel(fa) : '';
    const y = inB && !/^(?:more\||om\||mine\|(?:more|ops)$)/.test(fid) ? fa.getBoundingClientRect().top : -1;
    draw();
    if(!inB) return;
    let el = fa;
    if(!fa.isConnected || document.activeElement!==fa){
      const r = gid ? box.querySelector('.history-row[data-gid="'+CSS.escape(gid)+'"]') : null;
      el = fid ? box.querySelector('[data-fid="'+CSS.escape(fid)+'"]') : r && ((sel && r.querySelector(sel)) || r);
      if(!el && gid && back) el = box.querySelector('[data-fid="'+CSS.escape(back)+'"]');
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    }
    if(!el || y < 0 || y > window.innerHeight) return;
    const by = el.getBoundingClientRect().top - y;
    if(Math.abs(by) > 1) window.scrollBy(0, by);
  }
  // an open list of games, drawn again after others came in above: it grows by them, so the last one shown still is.
  // was: { k (which list), n, id (its last row) } as it was drawn; n: how many it shows
  function psnGrow(was, k, L, n){
    if(!was || was.k!==k || was.n!==n || !L || !L.length) return n;
    const i = L.findIndex(y=> String(y.e.g.id)===was.id);
    return i >= n && i < n + 40 ? i + 1 : n;
  }
  function psnLast(k, L, n){ return L && L.length ? { k, n, id:String(L[Math.min(n, L.length) - 1].e.g.id) } : null; }
  // ---- games: rows that open at the move the structure first stands ----
  function psnRow(y, u, say){
    const g = y.e.g, x = y.x, row = ghRow(g, u);
    if(!x) return row;
    const p = Math.max(1, Math.ceil(x.p/2)), z = Math.ceil(x.z/2);
    row.appendChild(ghEl('div', 'ghp-at', (say ? say+' \u00b7 move ' : 'Move ')+p+(z > p ? ' to '+z : '')));
    const go = (ev)=>{ ev.stopImmediatePropagation(); ghOpenGame(g, { at:{ ply:x.p } }); };
    row.addEventListener('click', (ev)=>{ if(!ev.target.closest('button')) go(ev); }, true);
    row.addEventListener('keydown', (ev)=>{ if(ev.target===row && (ev.key==='Enter' || ev.key===' ')){ ev.preventDefault(); go(ev); } }, true);
    return row;
  }
  // the newest n of them under a line that says what they are; then a button for the next ones
  function psnGames(L, n, text, say, fid){
    const u = ghMe(), box = ghEl('div', 'ps-gx'), gl = ghEl('div', 'history-list ps-glist');
    box.appendChild(ghEl('p', 'ps-gx-h', text));
    gl.setAttribute('aria-label', text);
    L.slice(0, n).forEach(y=> gl.appendChild(psnRow(y, u, say ? say(y) : '')));
    box.appendChild(gl);
    if(L.length > n){
      const b = psBtn('btn btn-ghost ps-gx-more', 'Show '+(L.length - n > 20 ? '20 more of '+(L.length - n).toLocaleString('en-US') : (L.length - n)+' more'));
      b.dataset.act = 'more'; b.dataset.fid = fid;
      box.appendChild(b);
    }
    return box;
  }
  // what the shown rows look like (notes, analysis, groups): a redraw that changes none of it draws nothing
  function psnGsig(L, n){
    const GS = ghGroupsNow();
    return L.slice(0, n).map(y=>{ const id = y.e.g.id; return id+':'+(y.x ? y.x.p : '')+':'+gnFirstLine(gnNoteText(id))+':'+(gnWaiting(id) ? 1 : 0)+':'+gnAnnSummary(id)+':'+gnClampSig(id)+':'+GS.filter(G=> gpIn(G, y.e.g)).map(G=> G.name).join(';'); }).join(',')+'|'+L.length+'|'+(GH_MARKS ? 1 : 0);
  }
  // a side's button: its words, games, score, bar; nothing to press without games
  function psnSideEl(id, k, m, t, o){
    const w = psnSideText(id, k, m), d = t.n ? psBtn('ps-sd', '') : ghEl('div', 'ps-sd is-none');
    if(t.n < GHO_MIN) d.classList.add('is-thin');
    const a = ghEl('span', 'ps-sd-w');
    a.appendChild(ghEl('span', 'ps-sd-t', w[0]));
    if(w[1]) a.appendChild(ghEl('span', 'ps-sd-s', w[1]));
    d.appendChild(a);
    const c = ghEl('span', 'ps-sd-n');
    if(!t.n) c.textContent = 'No games'+psnOnly()+' on this side '+(psPart() ? 'so far' : 'yet');          // (2026-12-25; it said "0 games", which read as lost)
    else {
      c.appendChild(ghEl('b', '', t.n.toLocaleString('en-US')));
      c.appendChild(document.createTextNode(t.n===1 ? ' game' : ' games'));
      c.appendChild(document.createTextNode(' \u00b7 '));
      c.appendChild(ghEl('b', 'ps-sd-v', psnScore(t)));
    }
    d.appendChild(c);
    if(t.n){ const b = ghEl('span', 'ps-sd-b'); b.appendChild(ghoBar(t)); d.appendChild(b); }
    if(o.xp && t.n) d.appendChild(ghEl('span', 'ps-sd-r ps-sd-x', o.xp));          // How you play it (2026-12-01): what the ratings expected
    if(t.n) d.appendChild(ghEl('span', 'ps-sd-r ps-sd-wdl', 'W\u00a0'+t.W+' \u00b7 D\u00a0'+t.D+' \u00b7 L\u00a0'+t.L));
    if(o.sub && t.n) d.appendChild(ghEl('span', 'ps-sd-r', o.sub));
    if(o.rk){ d.classList.add('is-rk'); d.appendChild(ghEl('span', 'ps-tag ps-sd-k', 'Ranked by this side')); }
    if(t.n){
      d.dataset.gk = o.gk; d.dataset.fid = o.fid;
      d.setAttribute(o.press ? 'aria-pressed' : 'aria-expanded', o.on ? 'true' : 'false');
      d.classList.toggle('is-open', !!o.on);
      const s = psnSideSay(id, k, m);
      d.setAttribute('aria-label', psName(id)+', '+s+': '+ghoN(t.n, 'game')+', score '+psnScore(t)+(t.n < GHO_MIN ? ', a small sample' : '')+(o.xp ? '; '+o.xp.charAt(0).toLowerCase()+o.xp.slice(1) : '')+'. '+t.W+' won, '+t.D+' drawn, '+t.L+' lost'+(o.sub ? '; '+o.sub.replace(/ \u00b7 /g, ', ') : '')+'. '
        +(o.rk ? 'Ranked by this side. ' : '')+(o.press ? (o.on ? 'Show both sides\u2019 games' : 'Show only these games') : o.on ? 'Hide its games' : 'Show its games'));
    }
    return d;
  }
  // ---- Your structures: the rows, ranked (Best, Struggling: by one side of each, that side with GHO_MIN games or more) ----
  function psnRows(M, k){
    const rows = [...M.by.values()].map(t=>{
      const S = ['a', 'b'].filter(s=> t.T[s].n >= GHO_MIN);
      S.sort((p, q)=> (k==='worst' ? t.T[p].score - t.T[q].score : t.T[q].score - t.T[p].score) || t.T[q].n - t.T[p].n);
      return { t, rk:k==='played' ? '' : S[0] || '', v:k==='played' ? t.n : S.length ? t.T[S[0]].score : null };
    });
    const tie = (p, q)=> (p.rk && q.rk ? q.t.T[q.rk].n - p.t.T[p.rk].n : 0) || q.t.n - p.t.n || psName(p.t.id).localeCompare(psName(q.t.id));
    return { on:rows.filter(r=> r.v!=null).sort((p, q)=> (k==='worst' ? p.v - q.v : q.v - p.v) || tie(p, q)), thin:rows.filter(r=> r.v==null).sort(tie) };
  }
  function psnItem(r, i){
    const t = r.t, id = t.id, li = ghEl('li', 'ps-it'+(i ? '' : ' is-thin'));
    li.dataset.id = id;
    const top = ghEl('div', 'ps-it-r');
    top.appendChild(ghEl('span', 'ghv-rk', i ? String(i) : ''));
    const n = ghEl('div', 'ps-it-n'), b = psBtn('ps-nm', psName(id));
    b.dataset.id = id; b.dataset.m = String(t.m); b.dataset.c = t.color; b.dataset.fid = 'ps-nm-'+id;
    b.setAttribute('aria-label', psName(id)+': open its page');
    n.appendChild(b);
    const two = t.sym ? 0 : t.a.length + t.b.length - t.n;          // a game that had it on both sides counts once here and once on each side
    if(trOn(id) && !trRl()) n.appendChild(ghEl('span', 'ps-tag ps-trt', 'Train it'));
    n.appendChild(ghEl('span', 'ps-it-c', ghoN(t.n, 'game')+(two > 0 ? ' \u00b7 '+two+' on both sides' : '')));
    top.appendChild(n);
    ['a', 'b'].forEach(s=>{ const gk = 's|'+id+'|'+s; top.appendChild(psnSideEl(id, s, t.ms[s], t.T[s], { gk, fid:gk, on:PSN.open===gk, rk:r.rk===s })); });
    psTie(top);
    li.appendChild(top);
    const o = PSN.open.split('|');
    if(o[0]==='s' && o[1]===id && t[o[2]] && t[o[2]].length){
      const x = psnGames(t[o[2]], PSN.n || PSN_ROWS, psName(id)+', '+psnSideSay(id, o[2], t.ms[o[2]])+': '+ghoN(t[o[2]].length, 'game')+', newest first', null, 'more|'+PSN.open);
      li.appendChild(x);
    }
    return li;
  }
  // By opening: an opening, its games and score, and the share of its games that reach each structure
  function psnOpItem(t, MX){
    const li = ghEl('li', 'ps-op'), side = t.color==='white' ? 'White' : 'Black', T = psnTally(t.all), N = t.all.length;
    li.dataset.k = t.k;
    const h = ghEl('div', 'ps-op-h'), nm = ghEl('div', 'ghv-nm'), cx = ghEl('span', 'ghv-ctx'), dot = ghEl('span', 'ghv-dot is-'+(t.color==='white' ? 'w' : 'b'));
    dot.setAttribute('aria-hidden', 'true');
    cx.appendChild(dot);
    cx.appendChild(ghEl('span', '', side+(t.ctx ? ' \u00b7 '+t.ctx : '')));
    nm.appendChild(cx);
    nm.appendChild(ghEl('span', 'ghv-t', t.name));
    h.appendChild(nm);
    const list = (gk, text, aria)=>{ const b = psBtn('ps-op-n', text); b.dataset.gk = gk; b.dataset.fid = gk; b.setAttribute('aria-expanded', PSN.open===gk ? 'true' : 'false'); b.setAttribute('aria-label', aria+'. '+(PSN.open===gk ? 'Hide' : 'Show')+' its games'); return b; };
    const k0 = 'o|'+t.k;
    h.appendChild(list(k0, ghoN(N, 'game')+' \u00b7 '+psnScore(T), psnOpName(t)+' as '+side+': '+ghoN(N, 'game')+', score '+psnScore(T)));
    li.appendChild(h);
    const ul = ghEl('ul', 'ps-shs');
    const bar = (n)=>{ const b = ghEl('span', 'ps-sh-b'), i = ghEl('i', ''); b.setAttribute('aria-hidden', 'true'); i.style.width = (100*n/N).toFixed(1)+'%'; b.appendChild(i); return b; };
    const open = MX.more===t.k, shown = open ? t.st : t.st.filter((x, i)=> i < 4 && (i < 2 || x.L.length/N >= 0.05));
    shown.forEach(x=>{
      const n = x.L.length, pc = psnPc(n, N), rec = psnRecurring(t, n), sym = !!psCard(x.id).sym, A = x.L.filter(y=> psnSide(y.e, y.x, sym)==='a').length;
      const ways = x.L.filter(y=> y.x.m).length, m = ways*2 > n ? 1 : 0, ma = t.color==='white' ? 0 : 1, row = ghEl('li', 'ps-sh'+(rec ? ' is-rec' : ''));
      row.dataset.id = x.id;
      const a = ghEl('div', 'ps-sh-a'), b = psBtn('ps-nm', psName(x.id)), gk = k0+'|'+x.id;
      b.dataset.id = x.id; b.dataset.m = String(m); b.dataset.c = t.color; b.dataset.fid = 'ps-nm-'+gk;
      b.setAttribute('aria-label', psName(x.id)+': open its page');
      a.appendChild(b);
      if(rec) a.appendChild(ghEl('span', 'ps-tag', 'Recurring'));
      // who has it: one side when it is always (or nearly) the same one, else both counts
      if(!sym) a.appendChild(ghEl('span', 'ps-sh-s', A===n ? 'you have '+psnHas(x.id, 'a', ma) : !A ? 'you have '+psnHas(x.id, 'b', 1 - ma) : 'you have '+psnHas(x.id, 'a', ma)+' in '+A+', your opponent in '+(n - A)));
      row.appendChild(a);
      row.appendChild(bar(n));
      row.appendChild(ghEl('span', 'ps-sh-p', psnPc(n, N, 1)));
      row.appendChild(list(gk, ghoN(n, 'game'), psName(x.id)+' in '+pc+' of them: '+ghoN(n, 'game')));
      ul.appendChild(row);
    });
    if(t.none.length){
      const n = t.none.length, pc = psnPc(n, N), row = ghEl('li', 'ps-sh is-none'), a = ghEl('div', 'ps-sh-a'), gk = k0+'|none';
      row.dataset.id = 'none';
      a.appendChild(ghEl('span', 'ps-sh-no', 'No named structure'));
      row.appendChild(a); row.appendChild(bar(n)); row.appendChild(ghEl('span', 'ps-sh-p', psnPc(n, N, 1)));
      row.appendChild(list(gk, ghoN(n, 'game'), 'No named structure in '+pc+' of them: '+ghoN(n, 'game')));
      ul.appendChild(row);
    }
    psTie(ul);
    li.appendChild(ul);
    if(t.st.length > shown.length || open){
      const d = t.st.length - shown.length, b = psBtn('btn-link ps-lk ps-op-m', open ? 'Fewer structures' : d+' more structure'+(d===1 ? '' : 's'));
      b.dataset.more = t.k; b.dataset.fid = 'om|'+t.k; b.setAttribute('aria-expanded', open ? 'true' : 'false');
      li.appendChild(b);
    }
    const L = psnOpGames(t);
    if(L) li.appendChild(psnGames(L, PSN.n || PSN_ROWS, psnOpName(t)+' as '+side+(PSN.open===k0 ? '' : PSN.open===k0+'|none' ? ', no named structure' : ', '+psName(PSN.open.slice(k0.length + 1)))+': '+ghoN(L.length, 'game')+', newest first', null, 'more|'+PSN.open));
    return li;
  }
  // the open list's games under an opening's row, or null
  function psnOpGames(t){
    const k0 = 'o|'+t.k, o = PSN.open;
    if(o===k0) return t.all;
    if(o===k0+'|none') return t.none.length ? t.none : null;
    return o.slice(0, k0.length + 1)===k0+'|' ? t.by.get(o.slice(k0.length + 1)) || null : null;
  }
  function psnOpenList(M, view, R){
    if(!PSN.open) return null;
    const o = PSN.open.split('|');
    if(view==='s'){ const t = M.by.get(o[1]); return t && (o[2]==='a' || o[2]==='b') && t[o[2]].length ? t[o[2]] : null; }
    let L = null;
    R.list.some(t=> (L = psnOpGames(t)));
    return L;
  }
  function psnYou(base){
    const box = document.getElementById('ps-you');
    if(!box || box.hidden) return;
    if(!document.getElementById('ps-you-sp')) psnCtl(document.getElementById('ps-you-ctl'), 'ps-you');
    const W = psnNow(base), M = W.M, view = psnView(), k = psnRank(), lvl = psnLvl(), f = GH_FILTERS;
    const put = (id, t)=>{ const el = document.getElementById(id); if(el.textContent!==t) el.textContent = t; const h = !t; if(el.hidden!==h) el.hidden = h; };
    const hide = (id, h)=>{ const el = document.getElementById(id); if(el.hidden!==h) el.hidden = h; };
    psnSeg('ps-view', view); psnSeg('ps-rank', k); psnSeg('ps-lvl', lvl);
    hide('ps-rank-g', view!=='s'); hide('ps-lvl-g', view!=='o');
    const lw = rpReady() ? 'Chapters' : 'Variations', lb = document.querySelector('#ps-lvl [data-val="c"]');
    if(lb.textContent!==lw) lb.textContent = lw;
    psnCtlSync('ps-you', M);
    put('ps-prog', W.wait);
    const list = document.getElementById('ps-list'), more = document.getElementById('ps-you-all');
    if(!M){ if(list.firstChild) list.textContent = ''; PSN.sig = ''; PSN.drawn = 0; put('ps-sum', ''); put('ps-note', ''); hide('ps-none', true); hide('ps-you-all', true); return; }
    const R = view==='s' ? psnRows(M, k) : psnOps(M, lvl);
    const G = psnOpenList(M, view, R);
    if(!G) PSN.open = '';
    const gn0 = PSN.n || PSN_ROWS, gn = G ? psnGrow(PSN.last, PSN.open, G, gn0) : gn0;
    if(gn!==gn0) PSN.n = gn;
    PSN.last = G ? psnLast(PSN.open, G, gn) : null;
    // in words: what is listed, of how many games, and what the order is
    const only = psnOnly(), ns = M.by.size, part = psPart(), yours = part ? 'the '+ghoN(M.E.length, 'game')+' loaded so far' : 'your '+ghoN(M.E.length, 'game');
    let sum = '', note = '';
    if(!M.E.length) sum = M.all || f.speed || f.color ? 'No games'+only+'.' : 'No games here yet.';
    else if(view==='s') sum = (ns ? ns+' structure'+(ns===1 ? '' : 's')+' in ' : 'No named structure in ')+(ns ? M.named.toLocaleString('en-US')+' of ' : '')+yours+only
      +(ns ? ' \u00b7 '+(k==='played' ? 'most games first' : k==='best' ? 'highest score first, by your better side of each (sides with '+GHO_MIN+'+ games)' : 'lowest score first, by your weaker side of each (sides with '+GHO_MIN+'+ games)') : '');
    else {
      const big = R.list.filter(t=> t.all.length >= PSN_REC).length;
      const nl = R.list.length;
      sum = (lvl==='o' ? ghoN(nl, 'opening') : R.rep ? ghoN(nl, 'chapter')+' (openings outside your repertoire by name)' : ghoN(nl, 'variation'))+' in '+yours+only
        +' \u00b7 under each, how often its games reach each structure (a game can reach more than one)';
      note = (big ? 'Recurring: in at least a quarter of the opening\u2019s games, out of '+PSN_REC+' or more.' : '')+(R.wait ? (big ? ' ' : '')+'Still matching '+ghoN(R.wait, 'game')+' to your repertoire.' : '');
    }
    put('ps-sum', sum); put('ps-note', note);
    { const m = /^Recurring: .*? or more\./.exec(note), at = m ? m[0].length : 0; ibWords(document.getElementById('ps-note'), [[note.slice(0, at), 1], [note.slice(at), 0]]); }      // the rule is in the Info box
    const ph = !!window.matchMedia && matchMedia('(max-width:640px)').matches, lim = view==='s' ? (ph ? 5 : 10) : (ph ? 4 : 6), rows = view==='s' ? R.on.length + R.thin.length : R.list.length, want = Math.min(rows, Math.max(lim, PSN.rows));
    // into an empty list: the first few rows, the rest in the next task (a slow device paints them apart)
    const few = !list.firstChild && want > 4 ? (view==='s' ? 4 : 2) : 0, shown = few || want;
    if(few) setTimeout(()=>{ psnYou(null); setTimeout(()=>{ if(GH_UI.view==='positions' && ghpSub()==='structures' && !GH_UI.pcard) psLibrary(); }, 20); }, 30);
    PSN.few = few > 0;
    hide('ps-you-all', rows <= lim);
    const at = want >= rows ? 'Show fewer' : 'Show '+(rows - want > 30 ? '30 more of '+(rows - want) : (rows - want)+' more');
    if(more.textContent!==at) more.textContent = at;
    const item = (i)=> view==='s' ? psnItem(i < R.on.length ? R.on[i] : R.thin[i - R.on.length], i < R.on.length ? i + 1 : 0) : psnOpItem(R.list[i], PSN);
    const label = (i)=> view==='s' ? (i===R.on.length ? 'Fewer than '+GHO_MIN+' games on either side' : '')
      : i && R.list[i].all.length < PSN_REC && R.list[i - 1].all.length >= PSN_REC ? 'Fewer than '+PSN_REC+' games' : '';
    // a row's own state: its games open (and how they look), all its structures shown. A press draws again only the rows whose state changed
    const gsig = G ? [PSN.open, gn, psnGsig(G, gn)].join('\u0002') : '';
    const own = (i)=>{
      if(view==='s') return G && PSN.open.split('|')[1]===(i < R.on.length ? R.on[i] : R.thin[i - R.on.length]).t.id ? gsig : '';
      const t = R.list[i], k0 = 'o|'+t.k;
      return (PSN.more===t.k ? 'm' : '')+(G && (PSN.open===k0 || PSN.open.slice(0, k0.length + 1)===k0+'|') ? gsig : '');
    };
    const row = (i)=>{ const li = item(i); li._own = own(i); return li; };
    const rowsOf = (from, to)=>{ const fr = document.createDocumentFragment(); for(let i = from; i < to; i++){ const t = label(i); if(t) fr.appendChild(ghEl('li', 'ghv-lbl', t)); fr.appendChild(row(i)); } return fr; };
    const sig = [PSN.key, view, k, lvl, view==='o' ? R.key+'|'+(R.rep ? 1 : 0)+'|'+R.wait : ''].join('\u0001');
    if(PSN.sig!==sig || PSN.ps!==PIECE_SVG || PSN.rp!==RP){
      PSN.sig = sig; PSN.ps = PIECE_SVG; PSN.rp = RP;
      psnKeep(list, ()=>{ const fr = rowsOf(0, shown); list.textContent = ''; list.appendChild(fr); }, PSN.open);
    } else {
      const had = Array.from(list.children).filter(li=> !li.classList.contains('ghv-lbl')), redo = [];
      for(let i = 0; i < Math.min(had.length, shown); i++) if(had[i]._own!==own(i)) redo.push(i);
      if(redo.length || had.length > shown) psnKeep(list, ()=>{
        redo.forEach(i=> had[i].replaceWith(row(i)));
        had.slice(shown).forEach(li=> li.remove());
        while(list.lastElementChild && list.lastElementChild.classList.contains('ghv-lbl')) list.lastElementChild.remove();
      }, PSN.open);
      if(had.length < shown) list.appendChild(rowsOf(had.length, shown));          // more of the same rows: only the new ones are drawn
    }
    PSN.drawn = shown;
    ghThumbsFill(list);
    if(few) return;
    // the other cards, by name
    const gone = view==='s' && M.E.length && !part ? PS_CARDS.cards.filter(c=> !M.by.has(c.id)) : [], gs = gone.map(c=> c.id).join(' ')+'|'+only;
    hide('ps-none', !gone.length);
    if(gone.length && PSN.none!==gs){
      PSN.none = gs;
      const t = only ? 'Not in your games'+only+' yet' : 'Not in your games yet', hd = document.getElementById('ps-none-h'), bx = document.getElementById('ps-none-l');
      if(hd.textContent!==t) hd.textContent = t;
      psnKeep(bx, ()=>{ bx.textContent = ''; gone.forEach(c=>{ const b = psBtn('toggle', psName(c.id)); b.dataset.id = c.id; b.dataset.fid = 'ps-no-'+c.id; bx.appendChild(b); }); });
    }
  }
  // ---- a structure's page: the split by side (and color), the openings that lead to it, the games ----
  function psnPage(base){
    const box = document.getElementById('ps-mine'), X = PS_UI.cur;
    if(!box || !X) return;
    if(PSN.pg.id!==X.id) PSN.pg = { id:X.id, f:'', n:0, more:false };
    if(!box.firstChild){
      const h = ghEl('h3', 'ps-mine-h', 'How you play it'); h.id = 'ps-mine-h'; h.tabIndex = -1;          // ("Your games in this structure" until 2026-12-01)
      box.appendChild(h);
      const ctl = ghEl('div', 'ghv-ctl'); psnCtl(ctl, 'ps-mine'); box.appendChild(ctl);
      const pr = ghEl('p', 'ct-sub ps-prog'); pr.id = 'ps-mine-prog'; pr.setAttribute('role', 'status'); box.appendChild(pr);
      const bd = ghEl('div', 'ps-mine-b'); bd.id = 'ps-mine-b'; box.appendChild(bd);
      const tr = ghEl('section', 'ps-train'); tr.id = 'ps-train'; box.appendChild(tr); tr.hidden = true;          // Train it (2026-12-20): drawn by trDraw (psRender)
      box.hidden = false;
    }
    const W = psnNow(base), M = W.M, P = PSN.pg, pr = document.getElementById('ps-mine-prog'), bd = document.getElementById('ps-mine-b');
    psnCtlSync('ps-mine', M);
    if(pr.textContent!==W.wait) pr.textContent = W.wait;
    if(pr.hidden!==!W.wait) pr.hidden = !W.wait;
    const t = M ? M.by.get(X.id) : null, id = X.id, m = X.m, tm = document.getElementById('ps-tomine'), tt = 'How you play it'+(M ? ': '+(t ? ghoN(t.n, 'game') : 'no games yet') : '');
    if(tm && tm.textContent!==tt) tm.textContent = tt;
    if(!M){ if(bd.firstChild) bd.textContent = ''; bd.dataset.sig = ''; return; }
    const O = t ? psnOps(M, 'c') : null, ops = O ? O.list.filter(o=> o.by.has(id)).map(o=> ({ o, L:o.by.get(id) })).sort((p, q)=> q.L.length - p.L.length || q.L.length/q.o.all.length - p.L.length/p.o.all.length || psnOpName(p.o).localeCompare(psnOpName(q.o))) : [];
    const pick = P.f==='a' || P.f==='b' ? (t && t[P.f].length ? t[P.f] : null) : P.f ? (ops.find(y=> 'o|'+y.o.k===P.f) || {}).L : null;
    if(P.f && !pick) P.f = '';
    const L = pick || (t ? t.all : []), n0 = P.n || PSN_PAGE, n = psnGrow(P.last, id+'|'+P.f, L, n0), part = psPart();
    if(n!==n0) P.n = n;
    P.last = psnLast(id+'|'+P.f, L, n);
    const sig = [PSN.key, id, m, P.f, n, P.more ? 1 : 0, O ? O.key+'|'+O.wait : '', t ? psnGsig(L, n) : '', psnOnly(), part ? 1 : 0].join('\u0001');
    if(bd.dataset.sig===sig && PSN.psg===PIECE_SVG && PSN.rpg===RP){ ghThumbsFill(bd); return; }
    bd.dataset.sig = sig; PSN.psg = PIECE_SVG; PSN.rpg = RP;
    psnKeep(bd, ()=>{
      bd.textContent = '';
      if(!t){ bd.appendChild(ghEl('p', 'ps-p ps-hint', M.E.length ? (part ? 'Not in the games loaded so far'+psnOnly()+'.' : 'Not in your games'+psnOnly()+' yet.') : 'No games'+psnOnly()+' yet.')); return; }
      const sp = ghEl('div', 'ps-split');
      let xp = false;
      ['a', 'b'].forEach(s=>{
        const wc = { white:0, black:0 }, x = psnExp(t[s]);
        t[s].forEach(y=>{ wc[y.e.c]++; });
        if(x) xp = true;
        sp.appendChild(psnSideEl(id, s, t[s].length ? t.ms[s] : m, t.T[s], { gk:s, fid:'mine|'+s, on:P.f===s, press:true, xp:x, sub:t.sym ? '' : wc.white && wc.black ? wc.white+' as White \u00b7 '+wc.black+' as Black' : 'all as '+(wc.white ? 'White' : 'Black') }));
      });
      psTie(sp);
      bd.appendChild(sp);
      if(xp) bd.appendChild(ghEl('p', 'pl-exp', 'Expected: the score your rating and your opponent\u2019s predicted, as in Openings.'));
      if(ops.length){
        const hh = ghEl('h4', 'ps-bh2', 'How you get here'), ul = ghEl('ul', 'ps-get');
        bd.appendChild(hh);
        const few = P.more ? ops : ops.slice(0, 5);
        few.forEach(y=>{
          const T = psnTally(y.L), gk = 'o|'+y.o.k, on = P.f===gk, pc = psnPc(T.n, y.o.all.length), side = y.o.color==='white' ? 'White' : 'Black';
          const li = ghEl('li', ''), b = psBtn('ps-get-b'+(on ? ' is-open' : ''), ''), nm = ghEl('span', 'ghv-nm'), cx = ghEl('span', 'ghv-ctx'), dot = ghEl('span', 'ghv-dot is-'+(y.o.color==='white' ? 'w' : 'b'));
          b.dataset.gk = gk; b.dataset.fid = 'mine|'+gk; b.setAttribute('aria-pressed', on ? 'true' : 'false');
          dot.setAttribute('aria-hidden', 'true');
          cx.appendChild(dot); cx.appendChild(ghEl('span', '', side+(y.o.ctx ? ' \u00b7 '+y.o.ctx : '')));
          nm.appendChild(cx); nm.appendChild(ghEl('span', 'ghv-t', y.o.name));
          b.appendChild(nm);
          b.appendChild(ghEl('span', 'ps-get-n', ghoN(T.n, 'game')+' \u00b7 '+psnScore(T)));
          b.appendChild(ghEl('span', 'ps-get-s', 'in '+pc+' of its '+ghoN(y.o.all.length, 'game')));
          if(psnRecurring(y.o, T.n)) b.appendChild(ghEl('span', 'ps-tag', 'Recurring'));
          b.setAttribute('aria-label', psnOpName(y.o)+' as '+side+': '+ghoN(T.n, 'game')+' in this structure, score '+psnScore(T)+', '+pc+' of its '+ghoN(y.o.all.length, 'game')+'. '+(on ? 'Show every game' : 'Show only these games'));
          li.appendChild(b); ul.appendChild(li);
        });
        bd.appendChild(ul);
        if(ops.length > 5){ const b = psBtn('btn-link ps-lk ps-op-m', P.more ? 'Fewer openings' : (ops.length - 5)+' more opening'+(ops.length===6 ? '' : 's')); b.dataset.act = 'ops'; b.dataset.fid = 'mine|ops'; b.setAttribute('aria-expanded', P.more ? 'true' : 'false'); bd.appendChild(b); }
        if(few.some(y=> psnRecurring(y.o, y.L.length))) bd.appendChild(ghEl('p', 'ghv-note info-only', 'Recurring: in at least a quarter of its games, out of '+PSN_REC+' or more.'));
        if(O.wait) bd.appendChild(ghEl('p', 'ghv-note', 'Still matching '+ghoN(O.wait, 'game')+' to your repertoire.'));
      }
      const o = P.f.slice(0, 2)==='o|' ? ops.find(y=> 'o|'+y.o.k===P.f).o : null;
      const what = P.f==='a' || P.f==='b' ? ghoN(L.length, 'game')+(t.sym ? ', ' : ' where ')+psnSideSay(id, P.f, t.ms[P.f]) : ghoN(L.length, 'game')+(o ? ' from '+psnOpName(o)+' as '+(o.color==='white' ? 'White' : 'Black') : '');
      const say = (y)=> P.f==='a' || P.f==='b' ? '' : t.sym ? 'You as '+(y.e.c==='white' ? 'White' : 'Black') : psnSide(y.e, y.x, false)==='a' ? 'You have '+psnHas(id, 'a', y.x.m) : 'Your opponent has '+psnHas(id, 'a', y.x.m);
      bd.appendChild(psnGames(L, n, what+', newest first', say, 'mine|more'));
    }, P.f ? 'mine|'+P.f : '');
    ghThumbsFill(bd);
  }
  function psnReveal(sel, i){ const r = document.querySelectorAll(sel)[i]; if(r) try{ r.focus({ preventScroll:true }); }catch(e){} }
  (function(){
    const you = document.getElementById('ps-you');
    you.addEventListener('click', (e)=>{
      const b = e.target.closest('button');
      if(!b || !you.contains(b) || b.closest('.history-row') || psnCtlPress(b)) return;
      const g = b.closest('[role="group"]');
      if(g && g.id==='ps-view'){ if(psnView()!==b.dataset.val) psnSet('v', b.dataset.val); }
      else if(g && g.id==='ps-rank'){ if(psnRank()!==b.dataset.val) psnSet('r', b.dataset.val); }
      else if(g && g.id==='ps-lvl'){ if(psnLvl()!==b.dataset.val) psnSet('l', b.dataset.val); }
      else if(b.classList.contains('ps-nm')) psOpen(b.dataset.id, Number(b.dataset.m), { color:b.dataset.c, fid:b.dataset.fid });
      else if(b.closest('#ps-none-l')) psOpen(b.dataset.id, 0, { fid:b.dataset.fid });
      else if(b.dataset.gk){
        // (the list that closes may be above: the pressed one stays where it is, also where a press gives no focus)
        const y = b.getBoundingClientRect().top, fid = b.dataset.fid;
        PSN.open = PSN.open===b.dataset.gk ? '' : b.dataset.gk; PSN.n = 0; psnYou(null);
        const el = you.querySelector('[data-fid="'+CSS.escape(fid)+'"]'), by = el ? el.getBoundingClientRect().top - y : 0;
        if(Math.abs(by) > 1) window.scrollBy(0, by);
      }
      else if(b.dataset.to) psShow(document.getElementById(b.dataset.to), b.dataset.h);
      else if(b.dataset.more){ PSN.more = PSN.more===b.dataset.more ? '' : b.dataset.more; psnYou(null); }
      else if(b.dataset.act==='more'){ const was = PSN.n || PSN_ROWS; PSN.n = was + 20; psnYou(null); psnReveal('#ps-list .ps-glist .history-row', was); }
      else if(b.id==='ps-you-all'){
        // the next rows, the keyboard on the first of them; or back to the first few
        const was = PSN.drawn, more = b.textContent!=='Show fewer';
        PSN.rows = more ? was + 30 : 0;
        psnYou(null);
        const r = more ? document.querySelectorAll('#ps-list > li:not(.ghv-lbl)')[was] : null, x = r && r.querySelector('button');
        if(x) try{ x.focus({ preventScroll:true }); }catch(err){}
        else try{ b.scrollIntoView({ block:'nearest' }); }catch(err){}
      }
    });
    document.getElementById('ps-page-body').addEventListener('click', (e)=>{ const r = e.target.closest('.ps-ref'); if(r) psRefPress(r); });       // the words' squares, pawns and moves
    document.getElementById('ps-page-body').addEventListener('click', (e)=>{
      const b = e.target.closest('#ps-mine button'), P = PSN.pg;
      if(!b || b.closest('.history-row') || psnCtlPress(b)) return;
      if(b.dataset.act==='more'){ const was = P.n || PSN_PAGE; P.n = was + 20; psnPage(null); psnReveal('#ps-mine .ps-glist .history-row', was); }
      else if(b.dataset.act==='ops'){ P.more = !P.more; psnPage(null); }
      else if(b.dataset.gk){ P.f = P.f===b.dataset.gk ? '' : b.dataset.gk; P.n = P.f ? PSN_ROWS : 0; psnPage(null); }
    });
  })();
  // ---- the review's header: the game's structures, each a button to the move it first stands at (the row's own line) ----
  function psHead(S){
    const el = document.getElementById('hv-ps'), g = S && S.std && S.game && !S.game._puzzle && !S.game._practice && !S.game._model && gnIdOk(String(S.game.id || '')) ? S.game : null;
    if(!el) return;
    let L = [];
    if(g && !olBusy()) try{ L = psLabel(psOf(g)); }catch(e){ L = []; }
    el.textContent = '';
    el.hidden = !L.length;
    if(!L.length) return;
    el.appendChild(ghEl('span', 'hv-ps-k', 'Pawn structure'+(L.length > 1 ? 's' : '')));
    L.forEach((x, i)=>{
      const b = psBtn('btn-link hv-ps-b', psName(x.id));
      b.dataset.p = String(x.p);
      b.title = 'Go to move '+Math.max(1, Math.ceil(x.p/2))+', where '+psThe(x.id)+' first stands';
      b.setAttribute('aria-label', psName(x.id)+': '+b.title.charAt(0).toLowerCase()+b.title.slice(1));
      const w = ghEl('span', 'hv-ps-i', '');
      w.appendChild(b);
      if(i < L.length - 1) w.appendChild(document.createTextNode('\u00a0\u00b7'));
      el.appendChild(w);
    });
  }
  (function(){ const el = document.getElementById('hv-ps'); if(el) el.addEventListener('click', (e)=>{ const b = e.target.closest('.hv-ps-b'); if(b) hvGoto(Number(b.dataset.p)); }); })();
