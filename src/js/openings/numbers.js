  /* ---- Game History: your games by opening (gho*) ----
     Builder B of "your repertoire in Game History". A Games | Openings
     switch over the same filters. The Openings view breaks the games down
     by your Repertoire Lab repertoire (opening -> course / folder ->
     chapter -> line, plus where games left your prep): games, score,
     win %, performance, prep depth, who left first, accuracy where a
     review is kept, recent form and last played; an
     insights strip; and what you face outside your repertoire. Signed
     out (or in a copy that can't reach Repertoire Lab) it groups by
     Lichess's opening names. People only (ghBaseList), standard chess
     with moves (rpCounted). Every row and card filters the Games list
     (GH_FILTERS.rep, or opening/oq when signed out). Names from RL and
     Lichess go in with textContent only. */
  var GHO_MIN = 5;
  var GHO_FLOOR = { li:400, cc:100 };   // each site's lowest rating: a performance below it reads "under 400" / "under 100"
  var GHO_DP = [0,7,14,21,29,36,43,50,57,65,72,80,87,95,102,110,117,125,133,141,149,158,166,175,184,193,202,211,220,230,240,251,262,273,284,296,309,322,336,351,366,383,401,422,444,470,501,538,589,677,800];
  var GHO_SORTS = [['games','Most games'], ['best','Best score'], ['worst','Worst score'], ['job','Job done %'], ['perf','Performance'], ['xr','Beats the ratings'],
    ['prep','Deepest prep'], ['you','Left most by you'], ['opp','Left most by opponents'], ['last','Last played'], ['rep','Repertoire order']];
  var GHO_TOG = new Map();      // row key -> expanded (memory only); openings start expanded, the rest collapsed
  var GHO_LAST = null;          // the model last drawn (focus, tests)
  var GHO_STATS = { renders:0, ms:0 };
  var ghoTimer = 0, ghoLastAt = 0;
  var GHO_Y = null;             // where the Openings view was scrolled when you left it for the Games list
  var GHO_MIX = null;           // ghoModel: All with chess.com games in it (per-site performance, chesscom SPEC B.6)
  var GHO_DRILL = null;         // filters a drill-down set beyond its row's (game length, how it ended, rating gap, speed): put back on return

  function ghoOn(){ return GH_UI.view==='openings'; }
  function ghoSortKey(){
    const k = GHO_SORTS.some(s=> s[0]===GH_UI.osort) ? GH_UI.osort : 'games';
    return k==='perf' && ghMixed() ? 'games' : k;      // All with chess.com: a stored Performance sort waits for a site tab
  }
  var GHO_NUM = null;
  function ghoN(n, w){
    let t;
    try{ t = (GHO_NUM || (GHO_NUM = new Intl.NumberFormat('en-US'))).format(n); }catch(e){ t = n.toLocaleString('en-US'); }
    return t+' '+w+(n===1 ? '' : 's');
  }
  function ghoPct(v){ return v==null ? '\u2014' : Math.round(v)+'%'; }
  function ghoDp(p){ const q = Math.round(p*100); return q >= 50 ? GHO_DP[Math.min(50, q - 50)] : -GHO_DP[Math.min(50, 50 - q)]; }
  function ghoAgo(ts){
    if(!ts) return '';
    const ms = Math.max(0, Date.now() - ts), h = Math.floor(ms/3600e3), d = Math.floor(ms/86400e3);
    if(h < 1) return 'now';
    if(d < 1) return h+'h';
    if(d < 30) return d+'d';
    const mo = Math.floor(d/30.4375);
    return mo < 12 ? Math.max(1, mo)+'mo' : Math.max(1, Math.floor(d/365.25))+'y';
  }
  function ghoPush(m, k, v){ const a = m.get(k); if(a) a.push(v); else m.set(k, [v]); }

  // Points above (or below) what the ratings expected: "+3.1 vs ratings". For ranking, pulled toward
  // "as expected" when the games are few, so 5 lucky wins can't beat 70% over 60 games.
  function ghoXrRank(m){ return m && m.xn ? (m.xpts - m.xexp) / (m.xn + 10) : null; }
  function ghoXrTxt(m){ const v = m.xr; return (v > 0 ? '+' : v < 0 ? '\u2212' : '\u00b1')+Math.abs(v).toFixed(1)+' vs ratings'; }
  function ghoHalf(x){ const w = Math.floor(x + 1e-9), h = x - w >= 0.5 - 1e-9; return (w || !h ? String(w) : '')+(h ? '\u00bd' : ''); }
  function ghoXrTitle(m){
    return 'You scored '+ghoHalf(m.xpts)+' of '+ghoN(m.xn, 'game')+' with both ratings; the ratings expected '+m.xexp.toFixed(1)+'.'
      +(m.n > m.xn ? ' '+ghoN(m.n - m.xn, 'game')+' without both ratings left out.' : '')+(m.xn < GHO_MIN ? ' Too few games to read much into.' : '');
  }
  function ghoXrEl(m){
    if(!m.xn) return null;
    const t = ghoXrTxt(m), i = t.indexOf(' vs ratings');
    const e = ghEl('span', 'gho-xr'+(m.xn < GHO_MIN ? ' is-thin' : ''), t.slice(0, i));
    e.appendChild(ghEl('span', 'gho-lw', t.slice(i)));      // the words hidden from 680px (the column is 66px), shown on a phone
    e.title = ghoXrTitle(m);
    return e;
  }
  // B.3: every row's numbers, over the row's games after the filters
  function ghoMetrics(list){
    const n = list.length, left = { you:0, opp:0, end:0, inbook:0 };
    let W = 0, D = 0, rn = 0, rsum = 0, rpts = 0, prep = 0, pn = 0, an = 0, asum = 0, last = 0, xn = 0, xpts = 0, xexp = 0;
    let Lq = 0, Lt = 0, LtAll = 0, lineN = 0, lineSum = 0, reachSum = 0;
    let jg = 0, jn = 0, jd = 0, jl = 0, jm = 0, je = 0, jo = 0;          // the opening's job: graded, scored, did it, then lost (where), over early
    const ps = { li:{ rn:0, sum:0, pts:0 }, cc:{ rn:0, sum:0, pts:0 } };
    list.forEach(e=>{
      const pt = e.res==='win' ? 1 : e.res==='draw' ? 0.5 : 0;
      if(e.res==='win') W++; else if(e.res==='draw') D++;
      if(e.opp!=null){ rn++; rsum += e.opp; rpts += pt; const q = ps[e.site==='cc' ? 'cc' : 'li']; q.rn++; q.sum += e.opp; q.pts += pt; }
      // what the two ratings expected (Elo): each game on its own site's scale, so All can add them up
      if(e.opp!=null && e.me!=null){ xn++; xpts += pt; xexp += 1 / (1 + Math.pow(10, (e.opp - e.me) / 400)); }
      const r = e.r;
      if(r && (r.kind==='chapter' || r.kind==='trunk')){ prep += r.prepPly; pn++; }
      if(r && r.kind==='chapter' && r.lineEnd > 0){ lineN++; lineSum += r.lineEnd; reachSum += Math.min(1, r.prepPly / r.lineEnd); }
      // how a loss went: in 25 moves or fewer (the Games list's "short"), on time after that, or later
      if(e.res==='loss'){
        if(e.end==='time') LtAll++;
        if(e.mv <= 25) Lq++; else if(e.end==='time') Lt++;
      }
      if(r && r.left && r.left.who in left) left[r.left.who]++;
      if(e.acc!=null){ an++; asum += e.acc; }
      if(e.at > last) last = e.at;
      const j = e.j;
      if(j){ jg++; if(j.k!=='wait'){ jn++; if(j.k==='done') jd++; if(j.open) jo++; if(j.lost){ jl++; if(j.slip==='mid') jm++; else if(j.slip==='end') je++; } } }
    });
    const avg = rn ? rsum/rn : null;
    const form = list.slice().sort((a, b)=> b.at - a.at).slice(0, 5).reverse().map(e=> e.res);
    // ratings from Lichess and chess.com are on different scales: All shows each site's, never a mix
    // a performance under the site's lowest rating (0% against low-rated players) is "under 100" / "under 400": the floor, never negative
    const fin = (q, fl)=>{
      if(!q.rn) return { rn:0, avgOpp:null, perf:null, low:false, floor:fl };
      const p = Math.round(q.sum/q.rn + ghoDp(q.pts/q.rn));
      return { rn:q.rn, avgOpp:Math.round(q.sum/q.rn), perf:Math.max(fl, p), low:p < fl, floor:fl };
    };
    const sites = { li:fin(ps.li, GHO_FLOOR.li), cc:fin(ps.cc, GHO_FLOOR.cc) }, all = GHO_MIX==null ? ghMixed() : GHO_MIX, mixed = all && sites.li.rn > 0 && sites.cc.rn > 0;
    const one = avg==null || mixed ? null : fin({ rn, sum:rsum, pts:rpts }, ps.cc.rn && !ps.li.rn ? GHO_FLOOR.cc : GHO_FLOOR.li);
    return { n, W, D, L:n - W - D, score: n ? Math.round((W + D/2)/n*1000)/10 : null, win: n ? Math.round(W/n*1000)/10 : null,
      all, mixed, sites,
      avgOpp: one ? one.avgOpp : null, perf: one ? one.perf : null, perfLow: !!(one && one.low), floor: one ? one.floor : null,
      prep: pn ? Math.round(prep/pn/2*10)/10 : null, left, acc: an ? Math.round(asum/an) : null, accN:an, form, last: last || null, small: n < GHO_MIN,
      xn, xpts, xexp, xr: xn ? Math.round((xpts - xexp)*10)/10 : null,
      Lq, Lt, LtAll, lineLen: lineN ? Math.round(lineSum/lineN/2*10)/10 : null, reach: lineN ? reachSum/lineN : null,
      jg, jn, jd, jl, jm, je, jo, job: jn ? Math.round(1000*jd/jn)/10 : null };
  }
  // one record per counted game: the facts every row needs
  function ghoEntries(games, u, rep){
    let acc = {};
    try{ acc = hrReadStore().g || {}; }catch(e){ acc = {}; }
    const ccTab = GH_UI.site==='chesscom';
    return games.map(g=>{
      const color = ghMyColor(g, u)==='white' ? 'white' : 'black';
      const P = ghPlayers(g, u), or = P.opp && P.opp.rating!=null ? Number(P.opp.rating) : NaN, mr = P.mine && P.mine.rating!=null ? Number(P.mine.rating) : NaN;
      const h0 = acc[g.id], h = h0 && h0.n===ghPlies(g) && h0.h===hraSigOf(g).h ? h0 : null, a = ccTab ? (g.ccAcc ? g.ccAcc[color] : null) : (h && Array.isArray(h.a) ? h.a[color==='white' ? 0 : 1] : null);
      return { g, color, site:ccSiteOf(g), res:ghGameResult(g, u), opp: isFinite(or) ? or : null, me: isFinite(mr) ? mr : null, at:Number(g.createdAt) || 0,
        acc: typeof a==='number' && isFinite(a) ? a : null, r: rep ? rpResult(g) : null, mv:Math.ceil(ghPlies(g)/2), end:ghEndGroup(g.status), j:ojOf(g) };
    });
  }
  function ghoNode(key, type, name, ord, rep){ return { key, type, name, ord, rep, list:[], kids:[], sub:'', pre:'', full:'', m:null }; }
  // what a spot row says (B.4)
  function ghoSpotName(s){ return rpMoveText(s.atPly, s.played)+(s.who==='opp' ? ' by your opponent' : ' by you'); }
  function ghoSpotDetail(s){
    const ex = s.expected || [];
    if(!ex.length) return '';
    return s.who==='opp' ? 'you prepared '+rpMovesList(s.atPly, ex) : (ex.length > 1 ? 'your lines have ' : 'your line has ')+rpMovesList(s.atPly, ex);
  }
  // games grouped by where they left your prep (you / your opponent), most games first
  function ghoSpots(list, where){
    const m = new Map();
    list.forEach(e=>{
      const L = e.r && e.r.left;
      if(!L || !(L.who==='you' || L.who==='opp') || !L.spot) return;
      let s = m.get(L.spot);
      if(!s){ s = { spot:L.spot, who:L.who, atPly:L.atPly, played:L.played, expected:L.expected || [], list:[], where }; m.set(L.spot, s); }
      s.list.push(e);
    });
    return Array.from(m.values()).sort((a, b)=> b.list.length - a.list.length || a.atPly - b.atPly);
  }
  // "Lichess: Englund Gambit (3), Polish Defense (1)": the Lichess families of a row's games that your names don't say
  function ghoLiHint(list, names){
    const m = new Map();
    list.forEach(e=>{ const f = ghFamily(e.g); if(f) m.set(f, (m.get(f) || 0) + 1); });
    const out = Array.from(m.entries()).filter(x=> rpLiNew(x[0], names)).sort((a, b)=> b[1] - a[1] || a[0].localeCompare(b[0]));
    if(!out.length) return '';
    let nl = 0, nc = 0;
    list.forEach(e=>{ if(e.site==='cc') nc++; else nl++; });
    const pre = !nc ? 'Lichess: ' : !nl ? 'Chess.com: ' : 'Opening names: ';
    if(out.length===1 && out[0][1]===list.length) return pre+out[0][0];
    return pre+out.slice(0, 2).map(x=> x[0]+' ('+x[1]+')').join(', ')+(out.length > 2 ? ', \u2026' : '');
  }
  // a line's moves from just before it parts from every other line of its chapter
  function ghoPreview(l, lines){
    let dp = 0;
    lines.forEach(x=>{
      if(x===l || (x.fen || '')!==(l.fen || '')) return;
      let j = 0;
      while(j < l.moves.length && j < x.moves.length && l.moves[j]===x.moves[j]) j++;
      if(j > dp) dp = j;
    });
    const from = Math.max(0, Math.min(dp - 2, l.moves.length - 6)), seq = l.moves.slice(from, from + 8);
    return seq.length ? rpMoveSeq(l.off + from, seq)+(l.moves.length > from + 8 ? ' \u2026' : '') : '';
  }

  // ---- the model: per side, the tree of rows (repertoire or Lichess names) ----
  function ghoRepSide(color, E){
    const S = RP.side[color], c1 = color==='white' ? 'w' : 'b';
    const ops = S ? S.openings : [];
    const byO = new Map(), byC = new Map(), byL = new Map(), byK = new Map(), byT = new Map(), outside = [];
    E.forEach(e=>{
      const r = e.r;
      if(!r) return;
      if(r.kind==='chapter' || r.kind==='trunk'){
        ghoPush(byO, r.openingId, e);
        if(r.kind==='trunk') ghoPush(byT, r.openingId, e);
        else {
          ghoPush(byC, r.openingId+'.'+r.chapterId, e);
          ghoPush(byL, r.openingId+'.'+r.chapterId+'.'+r.lineId, e);
          if(r.courseId) ghoPush(byK, r.openingId+'.'+r.courseId, e);
        }
      } else outside.push(e);
    });
    // a spot row's filter is scoped to its row (s.<spot>.<row's filter>): the list it opens = the games it counts
    const spotNodes = (spots, pk)=> spots.slice(0, 5).map(s=>{
      const x = ghoNode(pk+'|s.'+s.spot, 's', ghoSpotName(s), s.atPly, 's.'+s.spot+'.'+pk);
      x.list = s.list; x.sub = ghoSpotDetail(s); x.spot = s;
      return x;
    });
    const tops = [], allSpots = [];
    ops.forEach((o, oi)=>{
      const on = ghoNode('o.'+o.id, 'o', o.name, oi, 'o.'+o.id);
      on.list = byO.get(o.id) || [];
      on.full = o.name;
      const tl = byT.get(o.id);
      if(tl){
        const t = ghoNode('t.'+o.id, 't', 'Before the chapters split', -1, 't.'+o.id);
        t.list = tl; t.sub = 'Left book while still in the moves your chapters share'; t.pin = true;
        const sp = ghoSpots(tl, { kind:'trunk', o });
        sp.forEach(s=> allSpots.push(s));
        t.kids = spotNodes(sp, t.key); t.kidsAreSpots = true;
        on.kids.push(t);
      }
      const chNode = (c, ci)=>{
        const n = ghoNode('c.'+o.id+'.'+c.id, 'c', (c.subsection ? c.subsection+': ' : '')+c.short, ci, 'c.'+o.id+'.'+c.id);
        n.full = c.name; n.list = byC.get(o.id+'.'+c.id) || []; n.ch = c; n.op = o;
        if(!n.list.length) n.sub = c.lines.length ? 'not played yet' : 'no lines yet';
        else n.sub = ghoLiHint(n.list, [o.name, c.section || '', c.name]);
        if(n.list.length){
          c.lines.forEach((l, li)=>{
            const ll = byL.get(o.id+'.'+c.id+'.'+l.id);
            if(!ll) return;
            const x = ghoNode('l.'+o.id+'.'+c.id+'.'+l.id, 'l', l.short, li, 'l.'+o.id+'.'+c.id+'.'+l.id);
            x.list = ll; x.full = l.name; x.pre = ghoPreview(l, c.lines); x.sub = ghoLiHint(ll, [o.name, c.section || '', c.name, l.name]);
            n.kids.push(x);
          });
          const sp = ghoSpots(n.list, { kind:'chapter', o, c });
          sp.forEach(s=> allSpots.push(s));
          n.spots = spotNodes(sp, n.key);
          n.ends = { end:n.list.filter(e=> e.r.left.who==='end').length, inbook:n.list.filter(e=> e.r.left.who==='inbook').length };
        }
        return n;
      };
      // chapters inside a course or the opening, folders (RL sections) grouped, in
      // RL's order (chapterOrder.js topItems): folders first unless the opening
      // was arranged by hand (freeChapterOrder), each where its first chapter is
      const place = (chs, parent, pk)=>{
        const folders = new Map();
        const list = o.free ? chs : chs.filter(c=> c.section).concat(chs.filter(c=> !c.section));
        list.forEach((c, ci)=>{
          const n = chNode(c, ci);
          if(!c.section){ parent.kids.push(n); return; }
          let f = folders.get(c.section);
          if(!f){
            f = ghoNode('f.'+o.id+'.'+pk+gnFnv(c.section), 'f', c.section, n.ord, null);
            f.sub = 'Folder'; folders.set(c.section, f); parent.kids.push(f);
          }
          f.kids.push(n); f.list = f.list.concat(n.list);
        });
        folders.forEach(f=>{ const k = f.kids.length; f.sub = 'Folder \u00b7 '+ghoN(k, 'chapter'); });
      };
      const courses = (o.courses || []).filter(k=> o.chapters.some(c=> c.courseId===k.id && c.lines.length));
      if(courses.length >= 2){
        const known = new Set((o.courses || []).map(k=> k.id));
        (o.courses || []).forEach((k, ki)=>{
          const chs = o.chapters.filter(c=> c.courseId===k.id);
          if(!chs.length) return;
          const kn = ghoNode('k.'+o.id+'.'+k.id, 'k', k.name, ki, 'k.'+o.id+'.'+k.id);
          kn.list = byK.get(o.id+'.'+k.id) || []; kn.full = o.name+' \u203a '+k.name;
          kn.sub = 'Course \u00b7 '+ghoN(chs.length, 'chapter');
          place(chs, kn, k.id+'.');
          on.kids.push(kn);
        });
        const rest = o.chapters.filter(c=> !c.courseId || !known.has(c.courseId));
        const before = on.kids.length;
        place(rest, on, '');
        on.kids.slice(before).forEach(n=>{ n.ord += 1000; });
      } else place(o.chapters, on, '');
      if(!on.list.length) on.sub = o.lines ? 'not played yet' : 'no lines yet';
      tops.push(on);
    });
    // outside your repertoire, by Lichess family
    const fam = new Map();
    outside.forEach(e=>{
      const slug = ghOpeningSlug(e.g);
      let f = fam.get(slug);
      if(!f){ f = ghoNode('x.'+c1+'.'+slug, 'x', slug==='none' ? 'Unknown' : ghFamily(e.g), 0, 'x.'+c1+'.'+slug); f.liName = e.site!=='cc'; fam.set(slug, f); }
      else if(!f.liName && e.site!=='cc' && slug!=='none'){ f.name = ghFamily(e.g); f.liName = true; }
      f.list.push(e);
    });
    const oSpots = ghoSpots(outside, { kind:'outside' });
    oSpots.forEach(s=> allSpots.push(s));
    const all = RP.openings.filter(o=> o.color===color);
    const norep = !S || !S.has;
    const outSub = !all.length ? 'You have no '+(color==='white' ? 'White' : 'Black')+' openings in Repertoire Lab.'
      : !ops.length ? 'Your '+(color==='white' ? 'White' : 'Black')+' openings are turned off in Settings.'
      : norep ? 'Your '+(color==='white' ? 'White' : 'Black')+' openings have no lines yet.'
      : color==='white' ? 'You opened with another first move.' : 'Your opponent opened with a move you have no line for.';
    return { color, tops, out:Array.from(fam.values()), outList:outside, outSub, spots:allSpots, norep };
  }
  // Lichess's names: family -> variation (signed out, or no repertoire here)
  // Lichess's name up to its first comma, whole ("Bird Opening: Dutch Variation"); when the family ends at a comma, the family and
  // the text up to the next "," or ":" as "Family: Variation" ("Rapport-Jobava System, with e6" -> "Rapport-Jobava System: with e6"),
  // so that group gets its own row as the Games row's second line says (fix8 F2). The filter value is cut to 40 characters: ghValidFilters
  function ghoCut(name){
    let f = ghFold(String(name || ''));
    const c = f.search(/[:,]/);
    if(c>=0 && f.charAt(c)===','){ const v = f.slice(c+1).split(/[:,]/)[0].trim(); f = f.slice(0, c).trim() + (v ? ': '+v : ''); }
    const m = /^[A-Za-z0-9 _.:'-]*/.exec(f);
    return (m ? m[0] : '').replace(/\s{2,}/g, ' ').trim().slice(0, 120);
  }
  function ghoLiSide(color, E){
    const c1 = color==='white' ? 'w' : 'b', fam = new Map();
    E.forEach(e=>{
      const slug = ghOpeningSlug(e.g);
      let f = fam.get(slug);
      if(!f){ f = ghoNode('f.'+c1+'.'+slug, 'lf', slug==='none' ? 'Unknown' : ghFamily(e.g), 0, null); f.li = { opening:slug, color }; f.vm = new Map(); f.liName = e.site!=='cc'; fam.set(slug, f); }
      else if(!f.liName && e.site!=='cc' && slug!=='none'){ f.name = ghFamily(e.g); f.liName = true; }
      f.list.push(e);
      if(slug==='none' || !ghVariation(e.g)) return;
      const q = ghoCut(e.g.opening.name), i = q.indexOf(':');
      if(i < 0 || !q.slice(i+1).trim()) return;
      let v = f.vm.get(q);
      if(!v){ v = ghoNode('v.'+c1+'.'+slug+'.'+gnFnv(q), 'lv', q.slice(i+1).trim(), 0, null); v.li = { oq:ghCleanText(q).trim(), color };
        v.full = /^[^:]*,/.test(e.g.opening.name) ? q.slice(0, i)+', '+q.slice(i+1).trim() : q; f.vm.set(q, v); f.kids.push(v); }
      v.list.push(e);
    });
    return { color, tops:Array.from(fam.values()), out:[], outList:[], spots:[], lichess:true };
  }
  function ghoMeasure(nd){
    nd.m = ghoMetrics(nd.list);
    nd.kids.forEach(ghoMeasure);
    if(nd.spots) nd.spots.forEach(ghoMeasure);
  }
  // B.11: siblings sorted at every level, ties by repertoire order; "before the chapters split" first, unplayed last
  function ghoSortNodes(nodes, key, byName){
    const val = (m)=>{
      switch(key){
        case 'best': return m.score; case 'worst': return m.score==null ? null : -m.score; case 'job': return m.job;
        case 'perf': return m.perf; case 'prep': return m.prep; case 'you': return m.left.you; case 'opp': return m.left.opp;
        case 'last': return m.last; case 'rep': return 0; case 'xr': return ghoXrRank(m); default: return m.n;
      }
    };
    const tie = byName ? (a, b)=> b.m.n - a.m.n || a.name.localeCompare(b.name) : (a, b)=> a.ord - b.ord;
    const out = nodes.slice().sort((a, b)=>{
      if(!!a.pin!==!!b.pin) return a.pin ? -1 : 1;
      if(key!=='rep' && (!a.m.n)!==(!b.m.n)) return a.m.n ? -1 : 1;
      // a rate over 1-4 games is noise: by score, win % or performance the small samples go after the rest
      if((key==='best' || key==='worst' || key==='perf' || key==='xr') && !!a.m.small!==!!b.m.small) return a.m.small ? 1 : -1;
      if(key==='job' && (a.m.jn < GHO_MIN)!==(b.m.jn < GHO_MIN)) return a.m.jn < GHO_MIN ? 1 : -1;     // under 5 scored games: after the rest
      if(key==='rep') return byName ? tie(a, b) : a.ord - b.ord;
      const x = val(a.m), y = val(b.m);
      if(x==null || y==null){ if(x!=null) return -1; if(y!=null) return 1; return tie(a, b); }
      return (y - x) || tie(a, b);
    });
    out.forEach(n=>{ if(n.kids.length && !n.kidsAreSpots) n.kids = ghoSortNodes(n.kids, key, n.type==='lf'); });
    return out;
  }
  function ghoModel(base){
    GHO_MIX = ghMixed();          // All with chess.com in it, once for the whole model (ghoMetrics runs per row)
    const u = ghMe(), f = GH_FILTERS;
    const fo = Object.assign({}, f, { opening:'', oq:'', result:'', rep:'', ck:'', ga:'' });
    const games = base.filter(g=> ghMatch(g, u, fo));
    const counted = games.filter(rpCounted);
    const rep = rpReady();
    const E = ghoEntries(counted, u, rep);
    const sides = {};
    ['white', 'black'].forEach(color=>{
      const SE = E.filter(e=> e.color===color);
      const sd = rep ? ghoRepSide(color, SE) : ghoLiSide(color, SE);
      sd.list = SE; sd.m = ghoMetrics(SE); sd.hidden = !!f.color && f.color!==color;
      sd.tops.forEach(ghoMeasure); sd.out.forEach(ghoMeasure);
      sd.outM = ghoMetrics(sd.outList);
      sd.spots.forEach(s=>{ s.m = ghoMetrics(s.list); });
      sd.tops = ghoSortNodes(sd.tops, ghoSortKey(), sd.lichess);
      sd.out = ghoSortNodes(sd.out, ghoSortKey()==='rep' ? 'games' : ghoSortKey(), true);
      sides[color] = sd;
    });
    const pending = rep ? E.filter(e=> !e.r).length : 0;
    return { rep, sides, counted:counted.length, other:games.filter(g=> !ghIsStd(g)).length, pending, ins:ghoInsights(sides, rep) };
  }

  // ---- B.5 insights: up to six cards over both colors (after filters) ----
  function ghoInsights(sides, rep){
    const cards = [], rows = [], spots = [];
    ['white', 'black'].forEach(color=>{
      const sd = sides[color];
      if(sd.hidden) return;
      const walk = (n, top)=>{
        // a row of games with no opening name ("Unknown") never wins an insight
        if(rep ? n.type==='c' : n.type==='lf' && !(n.li && n.li.opening==='none')) rows.push({ n, color, top, sideN:sd.m.n });
        n.kids.forEach(k=> walk(k, top));
      };
      sd.tops.forEach(n=> walk(n, n));
      sd.spots.forEach(s=> spots.push({ s, color }));
    });
    const gOrd = (x)=> rep ? (RP.order.get(x.n.op ? x.n.op.id : '') || 0)*10000 + x.n.ord : 0;
    const path = (x)=> rep ? rpChapterPath(x.n.op, x.n.ch) : x.n.name;
    const sideWord = (c)=> c==='white' ? 'White' : 'Black';
    const most = rows.filter(x=> x.n.m.n >= 3).sort((a, b)=> b.n.m.n - a.n.m.n || b.n.m.score - a.n.m.score || gOrd(a) - gOrd(b))[0];
    if(most) cards.push({ k:'Most played', t:path(most), d:ghoN(most.n.m.n, 'game')+' \u00b7 '+Math.round(100*most.n.m.n/Math.max(1, most.sideN))+'% of your games as '+sideWord(most.color), x:most });
    const big = rows.filter(x=> x.n.m.n >= GHO_MIN);
    // Best and Toughest: by the points against what the ratings expected (8+ rated games, 1.5 points off),
    // else by the score as before
    const rated = big.filter(x=> x.n.m.xn >= 8), off = (x)=> x.n.m.xpts - x.n.m.xexp;
    const xd = (x)=> ghoN(x.n.m.n, 'game')+(x.n.m.xn >= GHO_MIN ? ' \u00b7 '+ghoXrTxt(x.n.m) : '');
    const best = rated.filter(x=> off(x) >= 1.5).sort((a, b)=> ghoXrRank(b.n.m) - ghoXrRank(a.n.m) || b.n.m.n - a.n.m.n || gOrd(a) - gOrd(b))[0]
      || big.slice().sort((a, b)=> b.n.m.score - a.n.m.score || b.n.m.n - a.n.m.n || gOrd(a) - gOrd(b))[0];
    if(best) cards.push({ k:'Best score', t:path(best), d:xd(best), x:best });
    const worst = rated.filter(x=> x!==best && off(x) <= -1.5).sort((a, b)=> ghoXrRank(a.n.m) - ghoXrRank(b.n.m) || b.n.m.n - a.n.m.n || gOrd(a) - gOrd(b))[0]
      || big.filter(x=> x!==best).sort((a, b)=> a.n.m.score - b.n.m.score || b.n.m.n - a.n.m.n || gOrd(a) - gOrd(b))[0];
    if(worst) cards.push({ k:'Toughest', t:path(worst), d:xd(worst), x:worst });
    if(rep){
      const pick = (f)=> spots.filter(y=> f(y.s) && y.s.list.length >= 2).sort((a, b)=> b.s.list.length - a.s.list.length || a.s.m.score - b.s.m.score || a.s.atPly - b.s.atPly)[0];
      // the score on the card's bar from 5 games; in words below that
      const sc = (y)=> y.s.list.length >= GHO_MIN ? '' : ' \u00b7 score '+ghoPct(y.s.m.score);
      const sp = (y)=> ({ rep:'s.'+y.s.spot+'.'+ghoSpotScope(y.s.where, y.color) });
      const opp = pick(s=> s.who==='opp' && s.where.kind==='chapter');
      if(opp) cards.push({ k:'Opponents surprise you', t:rpMoveText(opp.s.atPly, opp.s.played)+' in '+opp.s.where.c.short,
        d:ghoN(opp.s.list.length, 'game')+sc(opp)+(ghoWho(opp.s.list) ? ' \u00b7 by '+ghoWho(opp.s.list) : '')+' \u00b7 '+ghoSpotDetail(opp.s), f:sp(opp), y:opp });
      const you = pick(s=> s.who==='you' && s.where.kind==='chapter');
      if(you) cards.push({ k:'You leave your prep', t:rpMoveText(you.s.atPly, you.s.played)+' instead of '+rpMovesList(you.s.atPly, you.s.expected),
        d:you.s.where.c.short+' \u00b7 '+ghoN(you.s.list.length, 'game')+sc(you)+(ghoWho(you.s.list) ? ' \u00b7 vs '+ghoWho(you.s.list) : ''), f:sp(you), y:you });
      const gap = pick(s=> s.who==='opp' && (s.where.kind==='trunk' || s.where.kind==='outside'));
      if(gap) cards.push({ k:'Biggest gap', t:rpMoveText(gap.s.atPly, gap.s.played)+(gap.s.where.kind==='trunk' ? ' against your '+gap.s.where.o.name : ' when you have '+sideWord(gap.color)),
        d:ghoN(gap.s.list.length, 'game')+' \u00b7 no line for it'+sc(gap)+(ghoWho(gap.s.list) ? ' \u00b7 by '+ghoWho(gap.s.list) : ''), f:sp(gap), y:gap });
    }
    // how the losses go: one card for the line where it's clearest (3+ losses of the kind, 30%+ of its losses)
    const ql = !GH_FILTERS.len && rows.filter(x=> x.n.m.Lq >= 3 && x.n.m.Lq >= 0.3*x.n.m.L).sort((a, b)=> b.n.m.Lq - a.n.m.Lq || b.n.m.Lq/b.n.m.L - a.n.m.Lq/a.n.m.L || gOrd(a) - gOrd(b))[0];
    if(ql) cards.push({ k:'Quick losses', t:path(ql), d:ql.n.m.Lq+' of '+ql.n.m.L+' losses in 25 moves or fewer', x:ql, drill:{ result:'loss', len:'short' } });
    const tl = !GH_FILTERS.end && rows.filter(x=> x.n.m.LtAll >= 3 && x.n.m.LtAll >= 0.3*x.n.m.L).sort((a, b)=> b.n.m.LtAll - a.n.m.LtAll || gOrd(a) - gOrd(b))[0];
    if(tl) cards.push({ k:'Losing on time', t:path(tl), d:tl.n.m.LtAll+' of '+tl.n.m.L+' losses on time', x:tl, drill:{ result:'loss', end:'time' } });
    const jx = !GH_FILTERS.oj && rows.filter(x=> x.n.m.jl >= 3 && x.n.m.jl >= 0.3*x.n.m.L).sort((a, b)=> b.n.m.jl - a.n.m.jl || b.n.m.jl/b.n.m.L - a.n.m.jl/a.n.m.L || gOrd(a) - gOrd(b))[0];
    if(jx) cards.push({ k:'Did its job, then lost', t:path(jx), d:jx.n.m.jl+' of '+jx.n.m.L+' losses came after the opening did its job', x:jx, drill:{ oj:'lost' } });
    if(rep){
      // a long line the games leave early: 10+ games, under 40% of the way through
      const dl = rows.filter(x=> x.n.m.n >= 10 && x.n.m.lineLen >= 8 && x.n.m.reach!=null && x.n.m.reach < 0.4).sort((a, b)=> a.n.m.reach - b.n.m.reach || gOrd(a) - gOrd(b))[0];
      if(dl) cards.push({ k:'Deep lines, early exits', t:path(dl), d:'your line runs '+dl.n.m.lineLen.toFixed(1)+' moves; games leave it after '+dl.n.m.prep.toFixed(1)+' on average', x:dl });
    }
    cards.forEach(c=>{
      if(c.x){ c.f = Object.assign({}, ghoNodeFilter(c.x.n), c.drill || null); c.m = c.x.n.m; c.color = c.x.color; }
      else if(c.y && c.y.s.list.length >= GHO_MIN){ c.m = c.y.s.m; c.color = c.y.color; }
    });
    return cards;
  }

  // ---- what a row or card does: filter the Games list to its games (B.7) ----
  function ghoNodeFilter(n){
    if(n.li) return n.li.opening!=null ? { opening:n.li.opening, color:n.li.color } : { oq:n.li.oq, color:n.li.color };
    return n.rep ? { rep:n.rep } : null;
  }
  function ghoApply(patch){
    if(!patch) return;
    if(ghoOn()) GHO_Y = window.scrollY;
    const extra = ['len', 'end', 'eg', 'oj', 'gap', 'speed', 'color', 'date'].filter(k=> Object.prototype.hasOwnProperty.call(patch, k));
    if(ghoOn()) GHO_DRILL = extra.length ? extra.map(k=> [k, GH_FILTERS[k] || '', patch[k]]) : null;     // "Games in this chapter" (the review) keeps a pending one
    GH_UI.view = 'games';
    GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, { opening:'', oq:'', result:'', rep:'' }, patch));
    ghFiltersChanged(true);
    const bar = document.querySelector('#view-history .gh-fbar');
    if(bar){
      const top = bar.getBoundingClientRect().top;
      if(top < 0 || top > innerHeight*0.6) window.scrollTo({ top:Math.max(0, scrollY + top - 12) });
    }
    const first = ghbOn() ? document.querySelector('#ghb .ghb-card, #ghb button') : document.querySelector('#history-list .history-row');     // Boards: the list is hidden
    const chip = document.getElementById('gh-rep-chip');
    try{ (first || (chip && !chip.hidden ? chip : null) || document.getElementById('gh-count')).focus({ preventScroll:true }); }catch(e){}
  }
  function ghoSetView(v){
    v = v==='openings' || v==='groups' || v==='positions' || v==='clamp' || v==='tactics' || v==='analytics' || v==='puzzles' ? v : 'games';
    if(v==='groups' && GH_UI.view==='groups' && GH_UI.group){ ghgOpen(''); return; }     // Groups again: back to all of them
    if(GH_UI.view===v) return;
    // Analytics' drill-down key works on the Games list only: any other view drops it (never a leak into their counts), and
    // Analytics itself (its drill-down's other filters put back below)
    if(v!=='games' && GH_FILTERS.ga) GH_FILTERS = Object.assign({}, GH_FILTERS, { ga:'' });
    if(GH_UI.view==='analytics') GA.y = window.scrollY;      // back to Analytics: where you were on it
    if(GH_UI.view==='puzzles') GZ.y = window.scrollY;        // and to Puzzles
    if(v==='analytics') gaUndrill();                          // back from a drill-down: its filters as they were
    if(v==='analytics') gaRecReset();                         // Your record: 24 hours each time Analytics opens
    else if(v!=='games') GA_REC.keep = false;                 // ... a drill-down's Games list left for another tab: opened afresh later
    if(GH_UI.view==='groups') ghgLeave();
    if(v==='games' && GH_UI.view==='openings') GHO_Y = window.scrollY;
    if(GH_UI.view==='clamp') CT.y = window.scrollY;          // back to CLAMP: where you were on it
    if(GH_UI.view==='tactics') TT.y = window.scrollY;        // and to Tactics
    if(v==='openings' && GHB_DRILL){ GH_UI.boards = GHB_DRILL.boards; GH_UI.bmom = GHB_DRILL.bmom; GHB_DRILL = null; }
    if(v==='clamp' && CT_DRILL){
      // back from a CLAMP drill-down (a letter's games, the losses with no letters): its filters as they were, unless changed since
      const back = {};
      CT_DRILL.forEach(([k, was, set])=>{ if((GH_FILTERS[k] || '')===set) back[k] = was; });
      CT_DRILL = null;
      if(Object.keys(back).length) GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, back));
    }
    if(v==='openings' && GHO_DRILL){
      // back from a drill-down: its extra filters as they were (unless you changed them since)
      const back = {};
      GHO_DRILL.forEach(([k, was, set])=>{ if((GH_FILTERS[k] || '')===set) back[k] = was; });
      GHO_DRILL = null;
      if(Object.keys(back).length) GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, back));
    }
    // the running job of the other kind ends (spec 9.3): Puzzles' search on leaving its tab, the Opening checks on entering
    // it; ojEnsure (in the redraw below) starts the kind this tab wants
    if(OJ_JOB && OJ_JOB.kind!==(v==='puzzles' ? 'z' : 'oj')) ojStop();
    GH_UI.view = v;
    ghSaveFilters();
    ghSyncHash();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }      // a tap: drawn now, never held for a scroll
    if(v==='openings'){
      rpQueue();
      if(GHO_Y!=null){ const y = GHO_Y; GHO_Y = null; window.scrollTo({ top:y }); }     // back where you were in the tree
    }
    if(v==='clamp' && CT.y!=null){ const y = CT.y; CT.y = null; window.scrollTo({ top:y }); }
    if(v==='tactics' && TT.y!=null){ const y = TT.y; TT.y = null; window.scrollTo({ top:y }); }
    if(v==='analytics' && GA.y!=null && !GA.back){ const y = GA.y; GA.y = null; window.scrollTo({ top:y }); }
    if(v==='puzzles' && GZ.y!=null && !GZ.back){ const y = GZ.y; GZ.y = null; window.scrollTo({ top:y }); }
  }
