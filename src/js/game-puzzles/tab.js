  /* ---- Puzzles from your games (2026-11-21; the user: "something ... where it would go through the game and it would have
     me play the position again", spec ~/puzzles-work/SPEC.md): Game History's sixth tab. Positions from your own games
     (Lichess and chess.com, people only) where a big swing came, found and checked by Stockfish 16 on this device: never
     Lichess's puzzle database, never reported to Lichess, nothing saved to Saved Puzzles, Puzzle History, game notes or the
     review store. This part: the tab, its link and remembered Show chip, the keys, the empty states, the count line ---- */
  var GZ = { y:null, back:null, sig:'', model:null, emp:false, ms:0, shown:0, P:new Map(), G:new Map(), A:new Map(),
    M:{}, run:new Map(), cur:null, hw:null, rk:'', mmk:'', sp:{ n:0, ms:0 }, wl:null };
  var GZ_SOON = 0, GZ_SOON_AT = 0, GZ_FV = 0;
  var GZ_KS = ['all', 'job', 'mate'];                 // the Show chip (Win it again's 'win' comes with the second release)
  var GZ_ON_KEY = 'wavyChessPrepGamePuzzlesOn';
  // a phone: a touch screen under 600px on its short side (the iPad, 834, is not one, with or without its trackpad)
  function gzPhone(){ try{ return matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600; }catch(e){ return false; } }
  // the Puzzle search switch: on by default on the Mac and the iPad, off on a phone (the user's answer, 2026-11-21)
  var GZ_ON = (function(){ let v = null; try{ v = localStorage.getItem(GZ_ON_KEY); }catch(e){} if(v==='on' || v==='off') return v==='on'; return !gzPhone(); })();
  function gzOn(){ return GH_UI.view==='puzzles'; }
  // (ghLoadFilters runs at load, before this block's vars are set: no var here)
  function gzValidK(k){ return k==='job' || k==='mate' || k==='win' || k==='king' || k==='punish' || k==='def' || k==='plan' || k==='see' ? k : 'all'; }
  // the games Puzzles looks at: people only (ghBaseList), a real result, standard chess from the start, never a `cheat` game
  function gzInBase(g){ return gaInBase(g) && g.status!=='cheat'; }
  // ---- the list (build step 6; spec 4, 10, 13.4, 17): the model joins the found items (GZ.P), the game records (GZ.G) and the
  // attempts (GZ.A) with the games in scope, no replay and no engine. An item whose Lichess game isn't loaded this visit (past
  // the first 200 after a reload) is drawn from its stored card facts, and matched only on the Filters those facts answer ----
  var GZ_AV = 0;                                      // the attempts' stamp (bumped on each write)
  var GZ_MB = new Map(), GZ_MBK = '', GZ_IO = null;   // the mini boards: an LRU of 60 (FEN, flip), cleared when the piece set changes
  var GZ_LEARNED = 5;                                 // the ladder's top: Learned (13.2)
  var GZ_KW = { job:'Finish the job', mate:'Missed mate', win:'Win it again', king:'Find the king move', punish:'Punish it' };
  var GZ_WRW = { n:'Not won', q:'Stopped' };          // a Win it again record's words (10.4); w and h have their own
  var GZ_RW = { s:'Solved', h:'Solved with help', x:'Missed', v:'Solution shown', c:'Close' };
  var GZ_FONLY = ['opening', 'oq', 'tc', 'rated', 'gap', 'end', 'eg', 'oj', 'len', 'notes', 'gold', 'rep'];     // Filters stored facts can't answer
  var GZ_LDF = null;
  // a local day as a number (the ladder's "today" is ghoBriefNow's: the kits' fake clock), and back to a time at its noon
  function gzDay(ts){ const d = new Date(Number(ts) || 0); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function gzDayTs(n){ const u = new Date(n * 864e5); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), 12).getTime(); }
  function gzLongDay(ts){
    try{ if(!GZ_LDF) GZ_LDF = new Intl.DateTimeFormat(undefined, { month:'long', day:'numeric' }); return GZ_LDF.format(new Date(Number(ts) || 0)); }catch(e){ return ctDay(ts); }
  }
  // an item's game not loaded this visit: this account's (u: another account's stored puzzles never show; an entry from before
  // the account was kept is left out until its game loads), its site tab, the Date, Result, speed, color and opponent from its
  // stored facts
  function gzFactsOk(G, f, from, u){
    if(!G.u || G.u!==String(u || '').toLowerCase()) return false;
    if(G.site!=='l' || GH_UI.site==='chesscom') return false;
    if((Number(G.at) || 0) < from) return false;
    if(f.result && G.res!==f.result) return false;
    if(f.speed && G.speed!==f.speed) return false;
    if(f.color && (G.me==='w' ? 'white' : 'black')!==f.color) return false;
    if(f.opp && ghFold(G.opp || '').toLowerCase().indexOf(ghFold(f.opp).toLowerCase()) < 0) return false;
    return true;
  }
  // what the model reads (an unchanged key reuses it): the site, the Filters, the hour and day, the games loaded, the store
  // and attempts stamps, the rules check's records, the chip
  function gzPreKey(base, f, now, u){
    const a = base[0], z = base[base.length - 1];
    return [GH_UI.site, JSON.stringify(f), now, gzDay(ghoBriefNow()), u || '', base.length, a ? a.id : '', z ? z.id : '', GH_STATE.games.length,
      ghCcUp() ? ccGames().length : 0, ghTabBusy() ? 1 : 0, GZ_FV, GZ_AV, GZ.P.size, GA_MM.size, MM_V, GZ_V, gzValidK(GH_UI.gzk), diValidL(GH_UI.dil), SE_RV+':'+SE.P.size, f.oj==='below' ? ouSig() : f.oj ? OJ_VER+':'+RP_RES.size : ''].join('|');
  }
  function gzModelOf(base, u, now, f, pk){
    const f0 = Object.assign({}, f, { date:'' });
    const B = base.filter(gzInBase);
    const v = f.date || '', from = gaFrom(v, now), today = gzDay(ghoBriefNow());
    const md = { pk, u, now, f, v, from, today, nBase:base.length, nB:B.length, A:[], W:[], items:[], ent:[], list:[], n:{ all:0, job:0, mate:0, win:0, king:0, punish:0 },
      looked:0, any:0, src:{ r:0, l:0, s:0 }, mm:0, due:0, nw:0, next:0, wnt:0, wnw:0, loading:!base.length && ghTabBusy() };
    B.forEach(g=>{
      if(!ghMatch(g, u, f0)) return;
      md.A.push(g);
      if((Number(g.createdAt) || 0) >= from) md.W.push(g);
    });
    const inW = new Map();
    md.W.forEach(g=>{
      const id = String(g.id);
      inW.set(id, g);
      if(gzLookedG(g, u)){ md.looked++; const r = GZ.G.get(id); if(r && md.src[r.src]!=null) md.src[r.src]++; md.any++; }
      else if(seLooked(g)) md.any++;          // (See it coming reads the kept checks, often of more games: the count line names all its puzzles can come from)
      if(gaMmOf(g, gzMeOf(g, u))) md.mm++;
    });
    // the items found (GZ.P, by fen4) with a game in scope: the puzzles (Finish the job, Missed mate) and, from R2, Win it again.
    // A card names the newest of its games in scope (else the newest not loaded)
    const other = GZ_FONLY.some(k=> !!f[k]), rk = { loss:0, draw:1, win:2 };
    let loaded = null;
    GZ.P.forEach(it=>{
      if(!GZ_KW[it.kind] || gkHid(it)) return;
      const games = Array.isArray(it.games) ? it.games : [];
      let G = null, g = null;
      for(const x of games){ const y = inW.get(String(x.id)); if(y){ G = x; g = y; break; } }
      if(!G && !other){
        if(!loaded){ loaded = new Set(GH_STATE.games.map(x=> String(x.id))); if(ghCcUp()) ccGames().forEach(x=> loaded.add(String(x.id))); }
        G = games.find(x=> !loaded.has(String(x.id)) && gzFactsOk(x, f, from, u)) || null;
      }
      if(!G) return;
      // the order (10.3): lost, drawn, won (a "still winning" mate with the won); the newest game first; then by move
      md.ent.push({ it, G, g, fid:'gz|'+it.f, r:G.mo==='w' ? 2 : rk[G.res]!=null ? rk[G.res] : 1, at:Number(G.at) || (g ? Number(g.createdAt) || 0 : 0), q:Number(G.q) || 0 });
      md.n[it.kind]++;
    });
    diJoin(md, inW, other);                          // Defensive Intelligence's items (its own store, 'd:')
    seJoin(md, inW, other);                          // See it coming's items (its own store, 's:')
    wdpJoin(md);                                     // Find the plan's positions (read from the reviews, never stored)
    md.ent.sort((a, b)=> (a.r - b.r) || (b.at - a.at) || (a.q - b.q));
    md.items = md.ent.map(e=> e.it);
    md.n.all = md.items.length;
    md.k = gzValidK(GH_UI.gzk);
    md.list = md.k==='all' ? md.ent : md.ent.filter(e=> e.it.kind===md.k);
    if(md.k==='def') md.list = diList(md);
    if(md.k==='see') md.list = seList(md);
    if(md.k==='plan') md.list = wdpSort(md.list);
    // Due today and New (10.2, 13.2), of this chip: the next due day when nothing is. The puzzles only (Solve runs those);
    // Win it again (no ladder, 13.2) gives the Win it again chip's line instead: not tried, and not won by the card's record
    md.list.forEach(e=>{
      const A = GZ.A.get(e.it.f);
      if(e.it.kind==='win'){ const T = gzWinTry(A); if(!T) md.wnt++; else if(!T.won) md.wnw++; return; }
      if(!A || !Array.isArray(A.t) || !A.t.length){ md.nw++; return; }
      if(A.lv >= GZ_LEARNED) return;
      if(A.due > 0 && A.due <= today) md.due++;
      else if(A.due > today && (!md.next || A.due < md.next)) md.next = A.due;
    });
    return md;
  }
  // a score from your side, read out: "plus 3.10", "minus 0.40", "mate in 3"
  function gzSay(sc, me){
    if(!sc) return 'no score';
    const sg = me==='w' ? 1 : -1;
    if(sc.type==='mate'){ const v = sc.value * sg; return v > 0 ? 'mate in '+v : 'mated in '+(-v); }
    const v = sc.value * sg / 100;
    return (v > 0 ? 'plus ' : v < 0 ? 'minus ' : '')+Math.abs(v).toFixed(2);
  }
  // a card's four lines, from the item's stored card facts only (10.4): what happened, the game, kind and facts, your record
  // veil: the move as the See it coming card beside it says it, with the score you stood at and not the one after it (seVeil)
  function gzCardWords(e, veil){
    if(e.it.kind==='def') return diCardWords(e, veil);
    if(e.it.kind==='plan') return wdpCardWords(e, veil);
    if(e.it.kind==='see') return seCardWords(e);
    const it = e.it, G = e.G, me = G.me==='b' ? 'b' : 'w', q = Number(G.q) || 0, wb = it.kind==='win' ? G.wb || it.wb || 'a' : '';
    const lab = ghClampLabel(q + 1, G.san || '', 0), sc = Array.isArray(it.sc) ? it.sc : [];
    const dec = (t)=> t ? hrDecScore(String(t)) : null;
    let l1, say1;
    if(it.kind==='job' || gkKind(it.kind)){
      const a = dec(sc[0]), z = dec(sc[2]);
      l1 = veil ? 'You played '+lab+' at '+ghbScoreText(a, me) : lab+': '+ghbScoreText(a, me)+' \u2192 '+ghbScoreText(z, me);
      say1 = 'You played '+lab+(veil ? ', at '+gzSay(a, me) : ', '+gzSay(a, me)+' to '+gzSay(z, me));
    } else if(it.kind==='win'){
      // (a) as Finish the job; (b) a leak "From 31... at +2.40", a time loss "Winning from move 24": the move from q (gzFacts
      // can set fl 'their' on a (b) item and drop `since`); (c) several moves mate
      const a = q + 1, num = Math.ceil(a / 2), w0 = dec(G.w0);
      if(wb==='a'){
        const x = dec(sc[0]), z = dec(sc[2]);
        l1 = veil ? 'You played '+lab+' at '+ghbScoreText(x, me) : lab+': '+ghbScoreText(x, me)+' \u2192 '+ghbScoreText(z, me);
        say1 = 'You played '+lab+(veil ? ', at '+gzSay(x, me) : ', '+gzSay(x, me)+' to '+gzSay(z, me));
      } else if(wb==='c'){ l1 = lab+': missed a mate, several moves mate'; say1 = 'You played '+lab+', missed a mate, several moves mate'; }
      else if(G.tl){ l1 = 'Winning from move '+num+', then lost on time'; say1 = l1; }
      else {
        const at = num+(a % 2 ? '.' : '...');
        l1 = 'From '+at+(w0 ? ' at '+ghbScoreText(w0, me) : '')+': no single move let it go';
        say1 = 'From '+at+(w0 ? ' at '+gzSay(w0, me) : '')+', no single move let it go';
      }
    } else {
      const n = Number(it.n) || 1, w = G.mo==='w' ? (n <= 2 ? 'mate in '+n : 'a mate')+' not played, still winning' : gzMateWords(n).missed;
      l1 = lab+': '+w;
      say1 = 'You played '+lab+', '+w;
    }
    const site = G.site==='c' ? 'chess.com' : 'Lichess', sp = String(gaSpeedW(G.speed) || '').toLowerCase(), opp = G.opp || 'Anonymous';
    const also = (Array.isArray(it.games) ? it.games.length : 1) - 1;
    const l2 = ctRes(G.res)+' vs '+opp+(G.oppR!=null ? ' ('+G.oppR+')' : '')+' \u00b7 '+ctDay(G.at)+' \u00b7 '+site+(sp ? ' '+sp : '')+(also > 0 ? ' \u00b7 also in '+ghoN(also, 'other game') : '');
    const bits = [GZ_KW[it.kind]], ph = { o:0, m:1, e:2 }[G.ph], C = Array.isArray(G.clk) ? G.clk : null;
    if(ph!=null) bits.push(CT_PHASES[ph]);
    if(C && G.speed!=='correspondence') bits.push(gaClockW(C[0])+' left, took '+gaTookW(C[1]));
    let fact = '';
    if(it.kind==='job' || gkKind(it.kind) || wb==='a' || wb==='b'){
      const toks = String(G.toks || '').split(' ');
      if(G.fl==='their' && q >= 1) fact = 'after their mistake '+ghClampLabel(q, toks[q - 1] || '', 0);
      // a (b) item's line 1 already names its start ("From 31...", "Winning from move 24"): "winning since" only when earlier
      else if(G.fl==='since' && G.since && (wb!=='b' || Number(G.since) < Math.ceil((q + 1) / 2))) fact = 'winning since move '+G.since;
    }
    const say = GZ_KW[it.kind]+'. '+say1+'. '+ctRes(G.res)+' vs '+opp+', '+gzLongDay(G.at)+', '+site+(sp ? ' '+sp : '')+(also > 0 ? ', also in '+ghoN(also, 'other game') : '')+'.';
    return { l1, l2, l3:bits.join(' \u00b7 '), tt:!!(C && C[2] && G.speed!=='correspondence'), fact, say };
  }
  // your record on a puzzle (10.4, 13.2): New, Due today, Learned, or the last result and its day; no levels or streaks
  function gzRecWords(f, today){
    if(/^w:/.test(f) && wdpRight(f) >= 2) return { t:'Right twice: out of the set', learned:true };      // Find the plan
    const A = GZ.A.get(f), P = GZ.P.get(f);
    if(P && P.kind==='win') return gzWinRecWords(A);
    if(!A || !Array.isArray(A.t) || !A.t.length) return { t:'New' };
    if(A.lv >= GZ_LEARNED) return { t:'Learned', learned:true };
    if(A.due > 0 && A.due <= today) return { t:'Due today', due:true };
    // the day's FIRST try, the one the ladder counted (gzLadder), so a miss then a solve in the run's again pass says "Missed"
    // and matches the puzzle coming back tomorrow (the user's choice, 2026-11-22); a try the trim folded into A.b reads from it
    // (read by seLast, 2026-12-25: See it coming's tiles count "missed" by the same reading)
    const T = seLast(f);
    return { t:(GZ_RW[T.r] || 'Tried')+' '+ctDay(T.at) };
  }
  // one card: a button with its board (drawn lazily) and four lines; nothing on it gives the answer away
  function gzCard(e, md, W, rw){
    const it = e.it;
    W = W || gzCardWords(e); rw = rw || gzRecWords(it.f, md.today);
    const b = ghEl('button', 'ct-m gz-m is-'+it.kind);
    b.type = 'button'; b.dataset.act = 'open'; b.dataset.fid = e.fid;
    b.appendChild(ghEl('span', 'ct-mbd'));
    const l1 = ghEl('span', 'ct-mmv gz-l1');
    l1.appendChild(ghEl('b', '', W.l1));
    b.appendChild(l1);
    b.appendChild(ghEl('span', 'ct-mft gz-l2', W.l2));
    const l3 = ghEl('span', 'ct-mft gz-l3', W.l3);
    if(W.tt){ l3.appendChild(document.createTextNode(' \u00b7 ')); l3.appendChild(ghEl('span', 'gz-tt', 'time trouble')); }
    if(W.fact) l3.appendChild(document.createTextNode(' \u00b7 '+W.fact));
    b.appendChild(l3);
    b.appendChild(ghEl('span', 'ct-mft gz-rec'+(rw.learned ? ' is-learned' : rw.won ? ' is-won' : rw.due ? ' is-due' : ''), rw.t));
    b.setAttribute('aria-label', W.say+' '+rw.t+'.');
    if(W.di) diDress(b, W.di);
    if(W.wdp) wdpDress(b, W.wdp);
    return b;
  }
  // the piece set the boards were drawn with (a change redraws them)
  function gzPieceKey(){ try{ return gnFnv(String(PIECE_SVG.wK || '')+String(PIECE_SVG.bP || '')); }catch(e){ return ''; } }
  // the boards (10.8): from the stored FEN, your side at the bottom, their last move lit; the ones on screen (and 600px around
  // it) in this same task, the rest as they come near (one IntersectionObserver); an LRU of 60
  function gzFill(root, only){
    const pk = gzPieceKey();
    if(pk!==GZ_MBK){ GZ_MB.clear(); GZ_MBK = pk; }
    const fill = (bd)=>{
      if(bd.firstChild || !bd.isConnected) return;
      const card = bd.closest('.gz-m'), e = card && GZ.mby ? GZ.mby.get(card.dataset.fid) : null;
      if(!e || typeof e.it.fen!=='string') return;
      const flip = e.G.me==='b', key = e.it.fen+'|'+(flip ? 1 : 0);
      let mb = GZ_MB.get(key);
      if(mb) GZ_MB.delete(key);
      else {
        const pm = String(e.G.pm || ''), lit = /^[a-h][1-8][a-h][1-8]/.test(pm) ? [pm.slice(0, 2), pm.slice(2, 4)] : [];
        try{ mb = nbMiniBoard({ fen:e.it.fen, flip, arrows:[], squares:[], label:'', ply:null, line:null, extra:[] }); }catch(err){ return; }
        // their last move lit UNDER the pieces (the board's own squares, .gz-lit): nbMiniBoard's square tint is drawn over
        // the piece, which made a black piece on a lit square look light
        const cells = mb.querySelector('.nb-board');
        lit.forEach(a=>{ const f = 'abcdefgh'.indexOf(a.charAt(0)), r = Number(a.charAt(1)) - 1, row = flip ? r : 7 - r, col = flip ? 7 - f : f, sq = cells && cells.children[row*8 + col]; if(sq) sq.classList.add('gz-lit'); });
      }
      GZ_MB.set(key, mb);
      if(GZ_MB.size > 60) GZ_MB.delete(GZ_MB.keys().next().value);
      bd.appendChild(mb);
    };
    const list = Array.from(root.querySelectorAll('.ct-mbd'));
    if(!('IntersectionObserver' in window)){ list.forEach(fill); return; }
    if(!GZ_IO){
      const cb = (ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ GZ_IO.unobserve(en.target); fill(en.target); } }); };
      try{ GZ_IO = new IntersectionObserver(cb, { root:document, rootMargin:'600px 0px' }); }catch(e){ GZ_IO = new IntersectionObserver(cb, { rootMargin:'600px 0px' }); }
    }
    // only (a Set of the cards just built): the kept cards' empty boards are the observer's already (no layout read for them)
    const empty = list.filter(bd=> !bd.firstChild), read = only ? empty.filter(bd=> only.has(bd.parentElement)) : empty, rd = new Set(read);
    const vh = window.innerHeight || 800, rs = read.map(bd=> bd.getBoundingClientRect());      // read first, then write
    read.forEach((bd, i)=>{ const r = rs[i]; if(r.height && r.bottom > -600 && r.top < vh + 600) fill(bd); else GZ_IO.observe(bd); });
    if(only) empty.forEach(bd=>{ if(!rd.has(bd)) GZ_IO.observe(bd); });
  }
  // the top card's solve line (10.2): Due today and New, or when the next one is due; Solve only when there is one to run.
  // With the Win it again chip (R2): "Not tried 3 . Not won 2", no button
  function gzDrawTop(md){
    const el = document.getElementById('gz-due'), go = document.getElementById('gz-go'), n = md.due + md.nw, N = md.items.length;
    // a chip with none in it (a link, or Filters that left none of its kind): say so, and what to press
    let none = !md.list.length && N ? 'No '+(md.k==='mate' ? 'missed mates' : (GZ_KW[md.k] || 'Finish the job')+' puzzles')+(md.v || ghActiveCount() > 0 ? ' in these Filters' : ' yet')
      +'. Press All to see '+(N===1 ? 'the 1 puzzle' : 'all '+N.toLocaleString('en-US')+' puzzles')+'.' : '';
    if(md.k==='def') none = diNone(md, none);
    if(md.k==='see') none = seNone(md, none);
    // the Win it again chip: what's left to play, and no button (each opens from its card); md.list holds no puzzle then, so n is 0
    let t = none || (md.k==='win' ? 'Not tried '+md.wnt.toLocaleString('en-US')+' \u00b7 Not won '+md.wnw.toLocaleString('en-US')
      : n ? 'Due today '+md.due.toLocaleString('en-US')+' \u00b7 New '+md.nw.toLocaleString('en-US')+' \u00b7 On this device'
      : 'Nothing due today.'+(md.next ? ' Next: '+ctDay(gzDayTs(md.next))+'.' : ''));
    let gh = !n;
    if(md.k==='plan'){ const x = wdpTop(md, none); if(x){ t = x.t; gh = !x.go; } }      // Find the plan: the set, not the ladder's due day
    if(el.textContent!==t) el.textContent = t;
    go.hidden = gh;
    go.dataset.fid = 'gz-go';
    gkDrawBase(md);
  }
  // the grid: 12 cards (6 on a phone), then Show 12 more (6)
  function gzDrawGrid(md){
    const grid = document.getElementById('gz-grid'), more = document.getElementById('gz-more');
    const N = gaPhone() ? 6 : 12, shown = Math.min(md.list.length, Math.max(N, GZ.shown || 0)), rest = md.list.length - shown;
    // the cards kept by data-fid (the review round): an unchanged card keeps its node, its board and its focus; only new or
    // changed cards are built, gone ones removed, the order mended in place (a background redraw costs a card, not the grid).
    // Another piece set draws every board again
    const pk = String(gzPieceKey()), old = new Map();
    if(grid.dataset.pk===pk) Array.from(grid.children).forEach(b=>{ if(b.dataset && b.dataset.fid) old.set(b.dataset.fid, b); });
    else grid.textContent = '';
    grid.dataset.pk = pk;
    GZ.mby = new Map();
    const want = [], fresh = new Set();
    md.list.slice(0, shown).forEach(e=>{
      GZ.mby.set(e.fid, e);
      const W = gzCardWords(e, md.k==='all' && seVeil(md, e)), rw = gzRecWords(e.it.f, md.today);
      const ws = [e.it.kind, W.l1, W.l2, W.l3, W.tt ? 1 : 0, W.fact, W.say, rw.t, rw.learned ? 1 : 0, rw.due ? 1 : 0, rw.won ? 1 : 0, e.G.me, e.G.pm || '', e.it.fen].join('|');
      let b = old.get(e.fid);
      if(b && b._gzs===ws) old.delete(e.fid);
      else { b = gzCard(e, md, W, rw); b._gzs = ws; fresh.add(b); }
      want.push(b);
    });
    old.forEach(b=> b.remove());
    for(let i = 0; i < want.length; i++) if(grid.children[i]!==want[i]) grid.insertBefore(want[i], grid.children[i] || null);
    while(grid.children.length > want.length) grid.lastChild.remove();
    more.hidden = rest <= 0;
    more.dataset.fid = 'gz-more';
    if(rest > 0){ const k = Math.min(N, rest); more.textContent = 'Show '+k+' more'; more.setAttribute('aria-label', 'Show '+k+' more of '+md.list.length.toLocaleString('en-US')); }
    // the new cards' boards near the screen at the end of this task (still this task: nothing on screen is drawn empty), after
    // the redraw's caller has done its own layout work (a tab press scrolls), so the board fill never forces a layout of its own
    if(fresh.size) queueMicrotask(()=>{ if(grid.isConnected) gzFill(grid, fresh); });
  }
  // the source card, in the spec's exact form (10.5)
  function gzDrawSrc(md){
    const el = document.getElementById('gz-src'), N = (n)=> Number(n || 0).toLocaleString('en-US'), W = md.W.length;
    if(md.k==='plan') return wdpDrawSrc(md, el);          // Find the plan's own words (it needs no search)
    const p1 = 'Games against people, standard chess, in these Filters. ', p2 = 'Looked at: '+N(md.looked)+' of '+N(W)+', newest first, games you didn\u2019t win first. ', p3 =
      'Found in: your reviews '+N(md.src.r)+' \u00b7 Lichess\u2019s analysis '+N(md.src.l)+' \u00b7 Stockfish 16 on this device '+N(md.src.s)+' ('+N(GZ_NODES.scan)+' nodes a position). '
      +'Every Finish the job, Missed mate and Win it again checked by Stockfish 16 on this device ('+N(GZ_NODES.multi)+' nodes, the 2 best moves). ',
      p4 = 'Mates in 1: '+N(md.mm)+' of '+N(W)+' games checked by Chess Arcade\u2019s rules. ', p5 = 'Winning = +2.00 or better; a slip costs 15+ points of Lichess\u2019s winning chances. ';
    ibWords(el, [[p1, 1], [p2, 0], [p3, 1], [p4, 0], [p5, 1], GZ_MEM ? ['Kept for this visit only.', 0] : ['Kept on this device.', 1]]);          // how far it got (looked at, mates in 1 checked) stays here; the rules are in the Info box
  }
  // Show 12 more: the keyboard goes to the first new card
  function gzMore(){
    const md = GZ.model;
    if(!md) return;
    const N = gaPhone() ? 6 : 12, had = Math.min(md.list.length, Math.max(N, GZ.shown || 0)), next = md.list[had];
    GZ.shown = had + N;
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
    const el = next ? Array.from(document.querySelectorAll('#gz-grid [data-fid]')).find(x=> x.dataset.fid===next.fid) : null;
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  }
  // ---- solving (build step 7; spec 11, 13.1-13.3): Find the move and Missed mate on the puzzle board (#view-play-puzzle), as a
  // practice run that is never reported: spPlayQueue with { home:'gz', kind:'game' }, every round's `replay` { kind:'game' }, ids
  // 'gz:' + the fen4's hash (never 5 word characters). Results are written here at the moment they happen (gzRecord), never
  // by spRoundEnded; nothing goes to Lichess, Saved Puzzles, Puzzle History, the Dashboard's practice log, notes or reviews ----
  var GZ_RUN = 10;                                    // a run: up to 10 puzzles
  var GZ_STEP = [0, 3, 7, 14, 30];                    // the ladder's waits in days after a clean solve at levels 1-4 (13.2)
  var GZ_SRCW = { r:'Found in your review', l:'Found in Lichess\u2019s analysis', q:'Found with this device\u2019s quick scores', s:'Found by Stockfish 16 on this device', m:'Found by Chess Arcade\u2019s rules' };
  function gzRoundOn(){ return !!(roundPz && roundPz.replay && roundPz.replay.kind==='game'); }
  // an item that can be played: a puzzle with its start and its line; the game named is the card's (else its newest), the game
  // object when it is in memory
  function gzRunItem(f, e){
    const X = gzRunAt(f, e);
    if(!X) return null;
    const id = String(X.G.id);
    let g = e && e.g && String(e.g.id)===id ? e.g : null;
    if(!g) g = GH_STATE.games.find(x=> String(x.id)===id) || (ghCcUp() && ccIsId(id) ? ccGameById(id) : null) || null;
    return { it:X.it, G:X.G, g };
  }
  // ... without looking for its game among the loaded ones: enough to know that it can be played (2026-12-28: a long list asks for each one)
  function gzRunAt(f, e){
    let it = (e && e.tr ? TR.P.get(f) : null) || GZ.P.get(f) || DI.P.get(f) || WDP.P.get(f) || SE.P.get(f);      // a Train it run: its own item (TR.P) first
    if(it && !it.tr && it.kind==='plan' && typeof trFtp==='function') it = trFtp(it);       // (a Find the plan board with a Train it record: stage 2)
    if(!it || (it.kind!=='job' && it.kind!=='mate' && it.kind!=='def' && it.kind!=='plan' && it.kind!=='see' && !gkKind(it.kind)) || gkHid(it) || typeof it.fen!=='string' || !Array.isArray(it.line) || !it.line.length) return null;
    if(it.kind==='see' && !seItemOk(it)) return null;
    const games = Array.isArray(it.games) ? it.games : [];
    const G = (e && e.G && games.some(x=> x===e.G || String(x.id)===String(e.G.id)) ? e.G : null) || games[0];
    return G && Number(G.q) > 0 ? { it, G } : null;
  }
  // "3+2" from the stored "180+2"
  function gzTcW(tc){
    const m = /^(\d+)\+(\d+)$/.exec(String(tc || ''));
    if(!m) return '';
    const s = Number(m[1]);
    return (s % 60 ? String(Math.round(s / 6) / 10) : String(s / 60))+'+'+m[2];
  }
  // both players with their ratings, White first (the game's own names when it is in memory, else the stored facts)
  function gzNames(G, g){
    if(trMasterG(G)) return [{ color:'white', name:G.w, rating:G.we || null }, { color:'black', name:G.b, rating:G.be || null }];      // a master game (Train it: by its id, never src 'm')
    let mine = { name:ghMe() || 'You', rating:G.myR!=null ? G.myR : null }, opp = { name:G.opp || 'Anonymous', rating:G.oppR!=null ? G.oppR : null };
    if(g && g.players){
      const P = ghPlayers(g, ghMe());
      mine = { name:ghOppName(P.mine), rating:P.mine.rating!=null ? Number(P.mine.rating) : mine.rating };
      opp = { name:ghOppName(P.opp), rating:P.opp.rating!=null ? Number(P.opp.rating) : opp.rating };
    }
    const w = G.me==='b' ? opp : mine, b = G.me==='b' ? mine : opp;
    return [Object.assign({ color:'white' }, w), Object.assign({ color:'black' }, b)];
  }
  // the round's entry, in the shape spRoundEntry returns (11.1): your game's moves up to q (from the game, else the stored plies),
  // the line as the solution, an id that is never a Lichess id. See it coming: the moves up to and with your ??, which slides in as
  // every puzzle's last move does, and their reply alone as the solution (the better move: seBack)
  function gzEntry(P, G, g){
    const q = Number(G.q) || 0, see = P.kind==='see', n = see ? q + 1 : q;
    const toks = see ? seToks(G, g) : g && g.moves ? gaToks(g).slice(0, q) : String(G.toks || '').split(' ').filter(Boolean);
    if(!q || toks.length!==n || !Array.isArray(P.line) || !P.line.length || (see && !/^[a-h][1-8][a-h][1-8]/.test(String(G.gm)))) throw new Error('gz: no moves');
    return {
      game:{ id:String(G.id), pgn:toks.join(' '), perf:{ name:gaSpeedW(G.speed) }, clock:gzTcW(G.tc), players:gzNames(G, g) },
      puzzle:{ id:'gz:'+gnFnv(P.f), rating:null, plays:null, initialPly:n - 1, solution:see ? P.line.slice(0, 1) : P.line.slice(), themes:[] }
    };
  }
  // the HUD's line: "Puzzle 3 of 10 . Finish the job . from your game" (one line)
  function gzHudLine(rp){
    if(rp.door==='ps') return trHudLine(rp);            // Train it: the run and the structure, never the plan
    if(rp.P.kind==='plan') return wdpHudLine(rp);       // Find the plan: never the idea's name
    if(rp.lp) return (rp.again ? 'Again: '+rp.total+' you missed \u00b7 '+rp.pos+' of '+rp.total : 'Puzzle '+rp.pos+' of '+rp.total)+' \u00b7 '+lpName(rp.lp)+' \u00b7 '+(GZ_KW[rp.P.kind] || 'Puzzle');          // a letter pair's run: the pair you pressed, and which of the two kinds this one is
    return (rp.again ? 'Again: '+rp.total+' you missed \u00b7 '+rp.pos+' of '+rp.total : 'Puzzle '+rp.pos+' of '+rp.total)+' \u00b7 '+(GZ_KW[rp.P.kind] || 'Puzzle')+' \u00b7 from your '+(rp.P.kind==='see' ? 'blunders' : 'game');
  }
  // the board's dress for a game puzzle (11.2): the class that hides the scoreboard (its box kept), Link and Save; the rating
  // card says "Before your move" and the score (or the mate) in the same box; a Lichess puzzle gets its own words back
  function gzBadge(rp){
    const view = document.getElementById('view-play-puzzle'), on = !!(rp && rp.kind==='game');
    if(view) view.classList.toggle('is-gz', on);
    const lab = document.querySelector('#pz-rating-badge .pz-rating-label'), val = document.getElementById('pz-my-rating');
    if(!on){ if(lab && lab.textContent!=='Your Rating') lab.textContent = 'Your Rating'; pzRefreshMyRating(); return; }
    if(rp.door==='ps'){ if(lab) lab.textContent = 'Your move'; if(val) val.textContent = '\u2014'; return; }      // Train it: no score before the answer
    if(lab) lab.textContent = 'Before your move';
    const P = rp.P, me = rp.G.me==='b' ? 'b' : 'w', n = Number(P.n) || 1;
    if(!val) return;
    val.textContent = '';
    if(P.kind!=='mate') val.textContent = ghbScoreText(Array.isArray(P.sc) && P.sc[0] ? hrDecScore(String(P.sc[0])) : null, me) || '\u2014';
    else val.appendChild(ghEl('span', 'gz-words', n <= 2 ? 'Mate in '+n : 'A mate'));
  }
  function gzTurnWords(rp){
    if(rp.P.kind==='def') return diTurnWords(rp);
    if(rp.P.kind==='see') return seTurnWords();
    if(rp.door==='ps') return (rp.G.me==='b' ? 'Black' : 'White')+' to move.';
    if(rp.P.kind==='plan') return (rp.G.me==='b' ? 'Black' : 'White')+' to move. What is the plan?';
    if(rp.P.kind==='mate') return gzMateWords(Number(rp.P.n) || 1).find;
    if(gkKind(rp.P.kind)) return rp.P.kind==='king' ? 'Find the king move.' : 'They just slipped. Punish it.';
    return rp.G.fl==='their' ? 'They just slipped. Find the move that wins.' : 'You were winning. Find the move that keeps it.';
  }
  // the meta card (11.2, 11.6): "From your game . move 23 . Middlegame", then the kind; once done, where it was found
  function gzMeta(){
    const R = roundPz, rp = R.replay, G = rp.G, P = rp.P, q = Number(G.q) || 0, ph = { o:0, m:1, e:2 }[G.ph];
    const t = document.getElementById('pz-meta-gz'), sub = document.getElementById('pz-meta-gzsub');
    if(t) t.textContent = 'From your game \u00b7 move '+Math.ceil((q + 1) / 2)+(ph!=null ? ' \u00b7 '+CT_PHASES[ph] : '');
    const src = G.mo==='r' ? 'm' : G.src;
    if(sub) sub.textContent = R.done ? (GZ_SRCW[src] || GZ_SRCW.s)+(src!=='m' ? ' \u00b7 checked by Stockfish 16 on this device ('+(gkKind(P.kind) ? GK_NODES : GZ_NODES).multi.toLocaleString('en-US')+' nodes)' : '') : (GZ_KW[P.kind] || '');
    if(sub && P.kind==='def') sub.textContent = R.done ? diFoundW() : GZ_KW.def;
    if(sub && P.kind==='plan') sub.textContent = R.done ? wdpFoundW(G, rp.door!=='ps' ? P.rec : null) : GZ_KW.plan;
    if(sub && P.kind==='see') sub.textContent = R.done ? SE_BW.by : SE_BW.src;
    const row = document.getElementById('pz-meta-game-row'), tc = gzTcW(G.tc);
    row.style.display = '';
    document.getElementById('pz-meta-game').textContent = (G.site==='c' ? 'chess.com' : 'Lichess')+' \u00b7 '+gaSpeedW(G.speed)+(tc && G.speed!=='correspondence' ? ' '+tc : '')+' \u00b7 '+ghFormatDate(G.at);
    const pl = document.getElementById('pz-meta-players');
    pl.textContent = '';
    (R.players || []).forEach((p, i)=>{
      if(i) pl.appendChild(document.createElement('br'));
      pl.appendChild(document.createTextNode((p.name || '?')+(p.rating!=null ? ' ('+p.rating+')' : '')));
    });
    if(rp.door==='ps') trMeta(R);          // Train it: its own title, line, game and players
  }
  // a run (13.3): the keys (fen4s) in the grid's order from a card, or due then new from Solve; each one's card remembered
  function gzRun(keys, list){
    if(!keys.length) return;
    const ents = new Map((list || []).map(e=> [e.it.f, e]));
    spPlayQueue(keys, 0, 'Puzzles from your games', { home:'gz', kind:'game', n0:keys.length, first:new Map(), again:0, ents });
  }
  // a Win it again item's record (12.5, 13.1): the day's first try of its newest day (R1's rule for the puzzles' words, so
  // the card and the top line agree with it), or null when never tried; won: w, or h (won with a take-back)
  function gzWinTry(A){
    if(!A || !Array.isArray(A.t) || !A.t.length) return null;
    const L = A.t[A.t.length - 1], d = gzDay(L[0]), F = A.t.find(y=> Array.isArray(y) && gzDay(y[0])===d) || L;
    return { F, r:F[1], won:F[1]==='w' || F[1]==='h' };
  }
  // its card's words (10.4): New / Won at 1500 . Nov 18 / Won with a take-back . Nov 18 / Not won . Nov 18 / Stopped . Nov 18
  function gzWinRecWords(A){
    const T = gzWinTry(A);
    if(!T) return { t:'New' };
    const x = Array.isArray(T.F[4]) ? T.F[4] : null, day = ' \u00b7 '+ctDay(T.F[0]);
    if(T.r==='w') return { t:(x && Number(x[0]) > 0 ? 'Won at '+Math.round(Number(x[0])) : 'Won')+day, won:true };
    if(T.r==='h') return { t:'Won with a take-back'+day, won:true };
    return { t:(GZ_WRW[T.r] || 'Tried')+day };
  }
  // a Win it again card pressed (R2): Play it out's board (gzWinOpen, spec 12), never a run; back to this card (GZ.back,
  // and pxBack / Open the game from back.fid). Why it couldn't open, on the card
  function gzWinCard(t, e){
    const back = { y:window.scrollY, fid:e.fid };
    GZ.shown = Math.max(GZ.shown || 0, document.querySelectorAll('#gz-grid .gz-m').length);      // drawn again on the way back, any width
    const why = gzWinOpen(e.it, e.G, back);
    if(why){
      let n = t.querySelector('.px-note');
      if(!n){ n = ghEl('span', 'ct-mft px-note'); n.setAttribute('role', 'alert'); t.appendChild(n); }
      n.textContent = why;
      return;
    }
    GZ.back = { y:back.y, fid:back.fid };
    GZ.y = null;
  }
  // a card pressed: a run from it, on through the next puzzle cards of the grid (never a Win it again card), up to 10
  function gzOpenCard(t){
    const md = GZ.model, fid = t.dataset.fid;
    if(!md) return;
    const i = md.list.findIndex(e=> e.fid===fid);
    if(i < 0) return;
    if(md.list[i].it.kind==='win') return gzWinCard(t, md.list[i]);
    const keys = seApart(md.list.slice(i).filter(e=> !!gzRunItem(e.it.f, e)), GZ_RUN).map(e=> e.it.f);      // (never two that give each other away: seApart; the card pressed is the first, so it always opens)
    if(!keys.length) return;
    GZ.back = { y:window.scrollY, fid };
    GZ.y = null;
    GZ.shown = Math.max(GZ.shown || 0, document.querySelectorAll('#gz-grid .gz-m').length);      // drawn again on the way back, any width
    gzRun(keys, md.list);
  }
  // the puzzles one press plays, up to 10 of a list: the due ones first (the most overdue first), then new, in the list's order (by: the
  // new ones' own). Solve's, and a letter pair's Practice
  function gzDeal(list, today, by){
    const due = [], nw = [];
    list.forEach(e=>{
      const A = GZ.A.get(e.it.f);
      if(!A || !Array.isArray(A.t) || !A.t.length) nw.push(e);
      else if(A.lv < GZ_LEARNED && A.due > 0 && A.due <= today) due.push(e);
    });
    due.sort((a, b)=> GZ.A.get(a.it.f).due - GZ.A.get(b.it.f).due);
    if(by) nw.sort(by);
    const R = due.concat(nw).filter(e=> !!gzRunAt(e.it.f, e));
    const L = seApart(R, GZ_RUN, today);                  // (2026-12-25) never two that give each other away, nor one whose twin you tried today
    return L.length ? L : seApart(R, GZ_RUN);             // (nothing else left today: the button still opens them)
  }
  // Solve: this chip and these Filters
  function gzSolve(){
    const md = GZ.model;
    if(!md) return;
    if(md.k==='plan') return wdpSolve(md);                // Find the plan: its set
    const L = gzDeal(md.list, md.today, md.k==='def' ? diNewSort : null);
    if(!L.length) return;
    GZ.back = { y:window.scrollY, fid:'gz-go', fid2:L[0].fid };
    GZ.y = null;
    GZ.shown = Math.max(GZ.shown || 0, document.querySelectorAll('#gz-grid .gz-m').length);
    gzRun(L.map(e=> e.it.f), md.list);
  }
  // the run's current puzzle on the board (spStartCurrent's branch): an item gone since is skipped
  function gzStartCurrent(){
    const S = SP_PLAY;
    if(!S || S.kind!=='game') return;
    let X = null;
    while(S.index < S.queue.length && !(X = gzRunItem(S.queue[S.index], S.ents.get(S.queue[S.index])))) S.index++;
    if(!X){ gzHome(true); return; }
    const myFetch = pzResetForRound();
    spPlayUi();
    const again = !!S.again && S.index >= S.n0;
    const rp = { kind:'game', key:X.it.f, P:X.it, G:X.G, g:X.g, door:S.home==='ps' ? 'ps' : '', label:S.home==='ps' ? 'Train it' : 'Puzzles from your games', again, lp:S.lp || '',          // (lp: a letter pair's run, 'CL')
      pos:again ? S.index - S.n0 + 1 : S.index + 1, total:again ? S.queue.length - S.n0 : S.n0 };
    try{ pzStartRound(gzEntry(X.it, X.G, X.g), myFetch, rp); roundPz.gzT0 = Date.now(); }
    catch(e){ S.home==='ps' ? pzShowError('This position wouldn\u2019t load.', 'Skip it, or go back to '+psName(S.card)+'.') : pzShowError('This puzzle wouldn\u2019t load.', 'Skip it, or go back to Puzzles from your games.'); }
  }
  // the missed ones of the first pass (13.2: a hint, a wrong move or the solution shown) and whether this is the run's last round
  function gzRunMissed(S){ return S.queue.slice(0, S.n0).filter((k, i, a)=> a.indexOf(k)===i && /^[hvx]$/.test(S.first.get(k) || '')); }
  function gzRunLast(){
    const S = SP_PLAY;
    return !!S && S.kind==='game' && S.index >= S.queue.length - 1 && (!!S.again || !gzRunMissed(S).length);
  }
  // Next (spAdvance's branch): the next puzzle; after the last, the missed ones once more ("Again"), then back to the tab
  function gzRunNext(){
    const S = SP_PLAY;
    S.index++;
    if(S.index >= S.queue.length && !S.again){
      const miss = gzRunMissed(S);
      if(miss.length){ S.again = miss.length; S.queue = S.queue.slice(0, S.n0).concat(miss); S.index = S.n0; }
    }
    if(S.index >= S.queue.length){ gzHome(true); return; }
    gzStartCurrent();
  }
  // back to Game History's Puzzles tab (its scroll and the card, or Solve after a whole run)
  function gzHome(end){
    if(SP_PLAY && SP_PLAY.kind==='game' && SP_PLAY.home==='ps') return trHome(end);      // a Train it run: back to its structure's page
    const ga = !!(SP_PLAY && SP_PLAY.kind==='game' && SP_PLAY.home==='ga');      // a Find the plan run from Analytics' card: back there (GA.back)
    if(SP_PLAY && SP_PLAY.kind==='game'){ SP_PLAY = null; spPlayUi(); }
    if(!ga && end && GZ.back) GZ.back = Object.assign({}, GZ.back, { fid:'gz-go', fid2:GZ.back.fid2 || GZ.back.fid });
    showView('history');
  }
  // the banner and the back link for a run (spPlayUi's branch): Next puzzle / Back to Puzzles, Skip, "<- Puzzles from your games";
  // home is written as data-nav="history" (GH_UI.view is still 'puzzles', so Game History opens on the tab)
  function gzPlayUi(){
    if(SP_PLAY && SP_PLAY.home==='ps') return trPlayUi();
    const last = gzRunLast(), ga = !!(SP_PLAY && SP_PLAY.home==='ga'), to = ga ? SP_PLAY.to || 'Analytics' : 'Puzzles';      // (a Find the plan run from Analytics' card goes back there; What fell's says Blunder Forensics)
    document.getElementById('pz-next').textContent = last ? 'Back to '+to : 'Next puzzle';
    document.getElementById('pz-skip').textContent = 'Skip';
    [pzResultBanner, pzErrorBanner].forEach(b=>{
      const btn = b.querySelector('.btn-row button[data-nav]');
      if(!btn) return;
      btn.dataset.nav = 'history';
      btn.textContent = 'Back to '+to;
      btn.style.display = last && b===pzResultBanner ? 'none' : '';          // Next says it already
    });
    const back = document.querySelector('#view-play-puzzle > .back-link');
    if(back){ back.dataset.nav = 'history'; back.innerHTML = ga ? '&larr; '+to : '&larr; Puzzles from your games'; }
  }
  // castling written either way (the king two squares, or onto its rook): the king two squares
  function gzCastleNorm(st, uci){
    uci = String(uci || '');
    if(!/^[a-h][1-8][a-h][1-8]/.test(uci) || !st || !st.board) return uci;
    const p = st.board[pzAlgToIdx(uci.slice(0, 2))];
    if(!p || p.type!=='k' || uci[1]!==uci[3]) return uci;
    const a = 'abcdefgh'.indexOf(uci[0]), b = 'abcdefgh'.indexOf(uci[2]);
    if(Math.abs(b - a) < 2) return uci;
    return uci.slice(0, 2)+'abcdefgh'[a + (b > a ? 2 : -2)]+uci[3];
  }
  // a move on a game puzzle (pzTryMove's branch, 8.6 and 11.3): the line's move as today; any checkmate, or this step's stored
  // alternate, solves it at once; anything else is "Not the move" (your own game move says so), the first one sealed and
  // written at once as a miss (x); no score kept for these rounds
  function gzTryMove(move){
    if(roundPz.replay.P.kind==='plan') return plTry(move);        // Find the plan and Train it: a stored record judges (plTry), else Stockfish checks (wdpTry)
    if(roundPz.replay.P.kind==='see') return seTry(move);         // See it coming: their reply, then a better move
    const R = roundPz, rp = R.replay, want = R.solution[R.solIndex];
    const uci = idxToAlg(move.from)+idxToAlg(move.to)+(move.promotion || ''), nu = gzCastleNorm(R.state, uci);
    if(want && nu===gzCastleNorm(R.state, want)){ pzApplySolverMove(move); return; }
    let nx = null;
    try{ nx = pzApplyMoveRaw(R.state, move); }catch(e){ nx = null; }
    const mate = !!nx && pzIsInCheck(nx, nx.turn) && pzAllLegalMoves(nx).length===0;
    const step = Math.floor(R.solIndex / 2) + 1;
    const alt = (Array.isArray(rp.P.alt) ? rp.P.alt : []).some(a=> Array.isArray(a) && Number(a[0])===step && gzCastleNorm(R.state, String(a[1]))===nu);
    const good = mate || alt ? null : gkGood(R, nu);
    if(mate || alt || good){ R.gkGood = good; gzEndSolved(move, alt ? 'That mates too.' : good ? 'That works too.' : ''); return; }
    if(R.tries.length < 20) R.tries.push({ at:R.solIndex, uci });
    if(!R.failed){ R.failed = true; gzRecord(); }
    pzWrongFeedback();
    if(R.solIndex===0 && nu===gzCastleNorm(R.state, String(rp.G.gm || ''))) pzStatusEl.textContent = 'That\u2019s the move you played in the game.';
  }
  // a move that ends the puzzle as solved although it isn't the line's (a mate, a stored alternate)
  function gzEndSolved(move, words){
    const R = roundPz, before = R.state, cap = !!move.captured || !!move.isEP;
    R.state = pzApplyMoveRaw(before, move);
    R.sanMoves.push(pzMoveToSAN(before, move, R.state));
    R.plyStates.push(R.state);
    pzRenderMoveList();
    animatePieceMove(pzBoardEl, move.from, move.to, renderBoardPz);
    playSoundSequence(pzMoveSoundKeys(R.state, move, cap));
    R.solIndex = R.solution.length;
    R.gzWords = words || '';
    pzFinishSolved();
  }
  // the ladder (13.2), from the attempts: the first attempt of each day counts; a clean solve climbs (3 days, 1 week, 2 weeks,
  // 1 month, then Learned), anything else starts again tomorrow. A.b, when the newest 20 left older attempts out: the ladder
  // where those older ones had left it [level, due, their last day], so a trimmed record keeps its level
  function gzLadder(A){
    const b = Array.isArray(A.b) && A.b.length===3 ? A.b : null;
    let lv = b ? Number(b[0]) || 0 : 0, due = b ? Number(b[1]) || 0 : 0, last = b ? Number(b[2]) || null : null;
    (Array.isArray(A.t) ? A.t : []).forEach(e=>{
      const d = gzDay(e[0]);
      if(d===last) return;
      last = d;
      if(e[1]==='s'){ if(lv >= GZ_LEARNED - 1){ lv = GZ_LEARNED; due = 0; } else { lv++; due = d + GZ_STEP[lv]; } }
      else if(e[1]==='c') due = d + 1;               // close (Train it; Find the plan with TR_FTP_BANDS): the same step, back tomorrow
      else { lv = 0; due = d + 1; }
    });
    A.lv = lv; A.due = due;
    return A;
  }
  // this round's attempt, written or upgraded the moment it happens (11.5): [at, r, ms, dv, x?]; r from the round itself: v the
  // solution shown, s solved first try with no hint, h solved with help, x a wrong move or a hint not (yet) solved. One attempt a
  // round; the newest 20 kept per puzzle (by fen4, so every copy shares them); x keeps the first wrong move (a later theme tagger
  // reads it with the item's start, line, your game move and theirs before it). See it coming (2026-12-25) has one more: the step, 1 or
  // 2, of the first wrong move, hint or solution (the wrong move's place is '' when there was none)
  function gzRecord(){
    const R = roundPz;
    if(!gzRoundOn() || !R.replay.key) return null;
    const ru = R.replay.G && R.replay.G.u;
    if(ru && ru!==String(ghMe() || '').toLowerCase()) return null;      // another account's puzzle (the account changed during the run)
    const r = R.phRevealed ? 'v' : R.gzSolved ? (R.failed || R.hinted ? 'h' : R.close ? 'c' : 's') : (R.failed || R.hinted) ? 'x' : R.close ? 'c' : '';
    if(!r) return null;
    const f = R.replay.key, now = Date.now(), old = GZ.A.get(f);
    const A = old ? Object.assign({}, old, { t:Array.isArray(old.t) ? old.t.slice() : [] }) : { f, lv:0, due:0, t:[] };
    const e = [R.gzAt || now, r, Math.max(0, now - (R.gzT0 || now)), GZ.M.dv && typeof GZ.M.dv.v==='string' ? GZ.M.dv.v : ''];
    if(R.tries && R.tries.length) e.push(R.tries[0].uci);
    if(r!=='s' && seOn()){ R.seMiss = R.seMiss || (R.seHit ? 2 : 1); if(e.length < 5) e.push(''); e.push(R.tries && R.tries.length ? R.tries[0].at + 1 : R.seMiss); }
    const i = R.gzAt ? A.t.findIndex(y=> y[0]===R.gzAt) : -1;
    if(i >= 0) A.t[i] = e; else { A.t.push(e); R.gzAt = e[0]; }
    if(A.t.length > 20){
      const cut = A.t.slice(0, A.t.length - 20), B = gzLadder({ b:A.b, t:cut });
      A.b = [B.lv, B.due, gzDay(cut[cut.length - 1][0])]; A.t = A.t.slice(-20);
    }
    gzLadder(A);
    GZ.A.set(f, A);
    try{ trNoteAttempt(f, e); }catch(x){}
    GZ_AV++;
    gzPut({ a:[A] });
    const S = SP_PLAY;
    if(S && S.kind==='game' && !R.replay.again) S.first.set(f, r);
    if(S && S.kind==='game') gzPlayUi();
    return A;
  }
  // the line in SAN with move numbers, from the puzzle's start ("23...Qxf2+ 24. Kh1 Rd8")
  function gzLineSan(fen, line, q){
    let st = null;
    try{ st = hvStateFromFen(fen); }catch(e){ return ''; }
    const out = [];
    for(let i = 0; i < line.length; i++){
      let x = null;
      try{ x = pzApplyUCI(st, line[i]); }catch(e){ break; }
      const san = pzMoveToSAN(st, x.move, x.next), p = q + 1 + i, n = Math.ceil(p / 2);
      out.push(p % 2 ? n+'. '+san : (i===0 ? n+'...' : '')+san);
      st = x.next;
    }
    return out.join(' ');
  }
  // the result banner's lines (11.6), never "Rating": what you played and how the game ended, Stockfish's line, the next day
  function gzResultWords(mate){
    const R = roundPz;
    if(R.replay.door==='ps') return trResultWords(R);
    if(R.close && !R.failed && !R.hinted && TR_FTP_BANDS) return 'Close, then solved';          // (fix round 2) Find the plan, close then right: its record is c
    return R.failed ? 'Solved after a miss' : R.hinted ? 'Solved with a hint' : mate ? 'Checkmate \u2014 solved!' : 'Solved!';
  }
  function gzSubLine(R){
    if(R.replay.P.kind==='def') return diSubLine(R);
    if(R.replay.P.kind==='see') return seSubLine(R);
    if(R.replay.door==='ps') return trSubLine(R);
    if(R.replay.P.kind==='plan') return wdpSubLine(R);
    const rp = R.replay, P = rp.P, G = rp.G, me = G.me==='b' ? 'b' : 'w', q = Number(G.q) || 0;
    const sc = Array.isArray(P.sc) ? P.sc : [], dec = (t)=> t ? hrDecScore(String(t)) : null;
    const lab = ghClampLabel(q + 1, G.san || '', 0), len = Number(G.len) || (rp.g && rp.g.moves ? gaToks(rp.g).length : 0);
    const res = { loss:'lost', draw:'drew', win:'won' }[G.res];
    const end = res ? ', '+res+(len ? ' on move '+Math.ceil(len / 2) : '') : '';
    let t = 'In the game: '+lab+(P.kind==='job' || gkKind(P.kind) ? ', '+ghbScoreText(dec(sc[0]), me)+' \u2192 '+ghbScoreText(dec(sc[2]), me) : '')+end+'.';
    const ln = gzLineSan(P.fen, P.line || [], q);
    if(G.mo==='r' || P.games && P.games.every(x=> x.mo==='r')) t += ln ? ' The mate: '+ln+'.' : '';
    else if(gkKind(P.kind)){ if(ln) t += gkSub(R, q, me); }
    else if(ln){
      const z = dec(sc[3]);
      t += ' Stockfish 16: '+ln+(P.kind==='job' && z ? ', '+ghbScoreText(z, me)+' after it' : '')+'.';
      if(P.kind==='mate' && Number(P.n) >= 3) t += ' Stockfish 16: mate in '+P.n+'.';
    }
    const A = GZ.A.get(P.f);
    if(A && A.lv >= GZ_LEARNED) t += ' Learned.';
    else if(A && A.due > 0) t += ' Next: '+ctDay(gzDayTs(A.due))+'.';
    const S = SP_PLAY;
    if(gzRunLast()) t += ' Run done: '+Array.from(S.first.values()).filter(c=> c==='s').length+' of '+S.n0+' on the first try.';
    return t;
  }
  // Open the game (after it's tried): the review just before your move; it ends the run (the results are already kept); the
  // review's back link goes to Game History, where the tab puts back its scroll and the card (GZ.back)
  function gzOpenGame(){
    const R = roundPz;
    if(!gzRoundOn() || !R.done) return;
    if(trMasterG(R.replay.G)) return trOpenMaster(R);          // a master position (Train it, by its game's id): its game from the masters database
    if(R.replay.door==='ps' && TR.back) TR.back.og = String(R.replay.G.id);          // (Train it, stage 2) your own position: the review's way back puts the structure's page back (its leave hook)
    const G = R.replay.G, id = String(G.id);
    let g = R.replay.g && R.replay.g.moves ? R.replay.g : null;
    if(!g) g = GH_STATE.games.find(x=> String(x.id)===id) || (ghCcUp() && ccIsId(id) ? ccGameById(id) : null) || (R.replay.door==='ps' ? trOwnGame(G) : { id, _summary:true, _me:G.me==='b' ? 'black' : 'white' });          // (stage 3 review, L2) Train it's own position whose game this device doesn't have: the record's game (trOwnGame)
    if(SP_PLAY && SP_PLAY.kind==='game'){ SP_PLAY = null; spPlayUi(); }
    ghOpenGame(g, { at:{ ply:Number(G.q) || 0 } });
  }
  (function(){
    const b = document.getElementById('pz-gzgame');
    if(b) b.addEventListener('click', gzOpenGame);
  })();
  // the tab's scope: the site tab, the Filters (Result included; Variant, the CLAMP chip and Analytics' key not used) and
  // the Date (from gaNow(), the hour, so a link and its list count the same games); a forced redraw builds it again
  function gzModel(base){
    const u = ghMe(), now = gaNow(), F = GH_FILTERS;
    const f = Object.assign({}, F, { ck:'', variant:'', ga:'' });
    const pk = gzPreKey(base, f, now, u);
    const md = GZ.model && GZ.model.pk===pk && GZ.sig ? GZ.model : gzModelOf(base, u, now, f, pk);
    if(md.wdp && md.wdp.wait) setTimeout(wdpKick, 0);          // Find the plan's reviews still to read (a model kept from before too)
    md.countText = gzCountWords(md);
    return md;
  }
  // "18 puzzles from 50 of 212 games looked at \u00b7 last 30 days \u00b7 blitz" (text only, as Analytics' count line)
  function gzCountWords(md){
    if(md.loading) return '';
    const J = OJ_JOB;            // while the search runs (spec 9.8): text only, no redraw
    if(J && J.kind==='z' && J.at) return 'Looking for puzzles: game '+J.at.i.toLocaleString('en-US')+' of '+J.at.n.toLocaleString('en-US')+' \u00b7 '+J.found.toLocaleString('en-US')+' found so far';
    const bits = [ghoN(md.items.length, 'puzzle')+' from '+md.any.toLocaleString('en-US')+' of '+ghoN(md.W.length, 'game')+' looked at'];
    if(md.v) bits.push(md.v==='year' ? 'this year' : 'last '+md.v+' days');
    if(md.f.speed) bits.push(gaSpeedW(md.f.speed).toLowerCase());
    if(md.f.color) bits.push('as '+(md.f.color==='white' ? 'White' : 'Black'));
    if(md.f.result) bits.push(md.f.result==='win' ? 'games won' : md.f.result==='loss' ? 'games lost' : 'games drawn');
    const hint = ghActiveCount() > 0 ? ghCountHintText() : '';      // as Game History's own count line: with Filters set
    return bits.join(' \u00b7 ')+(hint ? '. '+hint : '');
  }
  // the empty states, in this order (spec 10.7): no account first (the Analytics fix), never "Loading" without one
  function gzEmpty(md){
    if(!getLichessToken()){
      if(!(ghCcUp() && ccUser())) return { t:'No account connected. Connect Lichess in Settings, or add your chess.com name on the Chess.com tab.', b:['Open Settings', 'settings', 'li'] };
      if(GH_UI.site==='lichess') return { t:'No Lichess account connected. Connect Lichess in Settings.', b:['Open Settings', 'settings', 'li'] };
    }
    if(md.loading) return { t:'Loading your games\u2026' };
    if(!md.nBase) return { t:'No games against people yet.' };
    if(!md.nB) return { t:'Puzzles come from standard games only.' };
    if(!md.A.length) return { t:'No games match the Filters.', b:['Clear filters', 'clear', ''] };
    if(!md.W.length){
      const days = (v)=> v==='' ? 1e9 : v==='year' ? (md.now - gaYear0(md.now)) / 864e5 : Number(v), cur = days(md.v);
      const nx = ['30', '90', ''].filter(v=> days(v) > cur).find(v=> md.A.some(g=> (Number(g.createdAt) || 0) >= gaFrom(v, md.now)));
      return { t:'No games in '+gaWinWords(md.v)+'.', b:nx==null ? null : [nx ? 'Show '+nx+' days' : 'Show all dates', 'date', nx] };
    }
    if(md.items.length) return null;
    if(md.wdp && md.wdp.wait) return { t:'Reading your reviews for Find the plan\u2026' };          // (its positions come in a moment: no engine needed)
    if(OJ_NOENG) return { t:'Stockfish can\u2019t run here, so only mates in 1 found by the rules are listed.' };
    if(!GZ_ON) return { t:'No puzzles yet. Turn on Puzzle search in Settings to look through your games with Stockfish 16 on this device.', b:['Open Settings', 'settings', 'gz-field'] };
    return { t:'No puzzles in the '+ghoN(md.any, 'game')+' looked at so far.' };
  }
  // the needs-you line: puzzles are listed, but the search can't run (text only, no button: spec 10.6)
  function gzNeed(md){
    if(!md.items.length) return '';
    if(OJ_NOENG) return 'Stockfish can\u2019t run here, so only mates in 1 found by the rules are listed.';
    if(!GZ_ON) return 'Puzzle search is off on this device. Turn it on in Settings.';
    return '';
  }
  // what the tab draws from: an unchanged signature touches no DOM
  function gzSig(md, em){
    return [md.pk, md.nBase, md.nB, md.A.length, md.W.length, md.looked, md.items.length, md.k, GZ.shown, gaPhone() ? 1 : 0, gzPieceKey(),
      GZ_ON ? 1 : 0, OJ_NOENG ? 1 : 0, GZ_MEM ? 1 : 0, em ? em.t : '', md.k==='punish' ? gevVer()+(gevReady() ? '' : '-') : md.k==='king' ? gevVer() : ''].join('|');
  }
  function gzRender(base){
    const t0 = performance.now(), sec = document.getElementById('gz');
    GZ_TR = false; gzLoad(); gaMmLoad();
    const md = gzModel(base);
    const sk = GH_UI.site+'|'+JSON.stringify(md.f)+'|'+md.k;
    if(GZ.sk!==sk){ GZ.sk = sk; GZ.shown = 0; }            // another scope or chip: back to the first 12
    const cnt = document.getElementById('gh-count');
    if(cnt.textContent!==md.countText) cnt.textContent = md.countText;
    const em = gzEmpty(md), sig = gzSig(md, em);
    if(sig!==GZ.sig || !GZ.model){
      const fa = document.activeElement, fid = fa && sec.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
      GZ.sig = sig; GZ.model = md; GZ.emp = !!em;
      gzDrawAll(md, em);
      if(fid){ const el = Array.from(sec.querySelectorAll('[data-fid]')).find(x=> x.dataset.fid===fid); if(el && el!==document.activeElement) try{ el.focus({ preventScroll:true }); }catch(e){} }
    } else GZ.model = md;
    gzBack();
    GZ.ms = performance.now() - t0;
    // the rules' mates in 1, free and at once (spec 9.4): the check over this scope first (gaMmKick), then their items
    if(GA_MM_LOADED && !GA_MM_JOB && GZ.mmk!==gzQKey()) setTimeout(gaMmKick, 0);
    gzRulesKick();
  }
  function gzDrawAll(md, em){
    const top = document.getElementById('gz-top'), empty = document.getElementById('gz-empty'), need = document.getElementById('gz-need');
    const row = document.getElementById('gz-showrow'), grid = document.getElementById('gz-grid'), more = document.getElementById('gz-more'), src = document.getElementById('gz-src');
    empty.textContent = '';
    empty.hidden = !em;
    top.hidden = !!em; row.hidden = !!em; src.hidden = !!em; more.hidden = true;
    gkDrawSrc(null);
    const nt = em ? '' : gzNeed(md);
    if(need.textContent!==nt) need.textContent = nt;
    need.hidden = !nt;
    if(em){
      diDraw(md, em);
      grid.textContent = ''; grid.dataset.pk = '';
      empty.appendChild(ghEl('p', 'ct-k', 'Puzzles from your games'));
      empty.appendChild(ghEl('h3', 'ct-h', em.t));
      if(em.b){ const b = gaBtn('btn btn-ghost ct-empty-b', em.b[0], em.b[1], 'empty'); b.dataset.val = em.b[2]; empty.appendChild(b); }
      return;
    }
    gzDrawChips(md);
    gzDrawTop(md);
    gzDrawGrid(md);
    gzDrawSrc(md);
    gkDrawSrc(md);
    diDraw(md, null);
    if(md.k==='plan') ['gz-src2', 'gz-src3', 'di-src', 'se-src'].forEach(id=>{ const x = document.getElementById(id); if(x) x.hidden = true; });      // the search's kinds' lines say nothing about it
  }
  // the Show chips: All, Finish the job, Missed mates, Win it again, Find the king move, Punish it (a chip with 0 hidden, except All and the one pressed); one Tab stop
  function gzDrawChips(md){
    const wr = document.getElementById('gz-show'), cur = md.k;
    const items = [['all', 'All', 'All puzzles'], ['job', 'Finish the job', 'Finish the job'], ['mate', 'Missed mates', 'Missed mates'], ['win', 'Win it again', 'Win it again'], ['king', GZ_KW.king, GZ_KW.king], ['punish', GZ_KW.punish, GZ_KW.punish], ['def', GZ_KW.def, GZ_KW.def], ['plan', GZ_KW.plan, GZ_KW.plan], ['see', GZ_KW.see, GZ_KW.see]]
      .filter(([v])=> v==='all' || v===cur || md.n[v] > 0);
    const sig = cur+'|'+items.map(([v])=> v+':'+(md.n[v] || 0)).join(',');
    if(wr.dataset.sig===sig) return;
    const fa = document.activeElement, fv = fa && wr.contains(fa) ? fa.dataset.val : null;
    wr.dataset.sig = sig;
    wr.textContent = '';
    items.forEach(([val, chip, words])=>{
      const on = val===cur, c = md.n[val] || 0, b = ghEl('button', 'toggle'+(on ? ' active' : ''));
      b.type = 'button'; b.dataset.act = 'show'; b.dataset.val = val; b.dataset.fid = 'gzk|'+val;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      b.appendChild(document.createTextNode(chip));
      b.appendChild(ghEl('span', 'ghv-chip-n', c.toLocaleString('en-US')));
      b.setAttribute('aria-label', words+': '+ghoN(c, 'puzzle'));
      wr.appendChild(b);
    });
    if(fv!=null){ const b = Array.from(wr.children).find(x=> x.dataset.val===cur); if(b) try{ b.focus({ preventScroll:true }); }catch(e){} }
  }
  // a Show chip pressed: kept (the filters key) and in the link, the hash written before the redraw
  function gzSetK(k){
    k = gzValidK(k);
    if(GH_UI.gzk===k) return;
    if(k==='see' || GH_UI.gzk==='see') GH_UI.dil = 'all';      // (the two rows share the pressed letter: one pressed in the first is not chosen in the second, whose cards would show it)
    GH_UI.gzk = k;
    GZ.shown = 0;
    ghSaveFilters();
    ghSyncHash();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
  }
  // back from a puzzle or the game: where you were, the keyboard on the card you pressed (gaBack's pattern)
  function gzBack(){
    const B = GZ.back;
    if(!B || currentView!=='history' || !gzOn()) return;
    GZ.back = null;
    const put = ()=>{
      if(currentView!=='history' || !gzOn()) return;
      window.scrollTo({ top:B.y });
      const find = (fid)=> fid ? Array.from(document.querySelectorAll('#gz [data-fid]')).find(x=> x.dataset.fid===fid && !!x.offsetParent) : null;
      const el = find(B.fid) || find(B.fid2);            // after a whole run, Solve (when it shows), else the card
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    };
    put();
    requestAnimationFrame(put);
  }
  (function gzWire(){
    const sec = document.getElementById('gz');
    if(!sec) return;
    const focusTab = ()=>{ const f = document.querySelector('#gz-show .toggle[aria-pressed="true"]') || document.querySelector('#gh-view .toggle[aria-pressed="true"]'); if(f && !f.closest('[hidden]')) try{ f.focus({ preventScroll:true }); }catch(err){} };
    sec.addEventListener('click', (e)=>{
      const t = e.target.closest('button');
      if(!t || !sec.contains(t) || t.disabled) return;
      const a = t.dataset.act;
      if(a==='show') gzSetK(t.dataset.val);
      else if(a==='clear'){ ghClearFilters(); focusTab(); }
      else if(a==='date'){ ghSetFilters({ date:t.dataset.val }); focusTab(); }
      else if(a==='settings') ghOpenSettingsAt(t.dataset.val || 'li');
      else if(a==='more') gzMore();
      else if(a==='open') gzOpenCard(t);
      else if(a==='solve') gzSolve();
    });
    // the Show chips: Left / Right (Home / End on a Mac) move and press (Analytics' roving code, in a listener of its own)
    sec.addEventListener('keydown', (e)=>{
      const row = e.target.closest && e.target.closest('#gz-show');
      if(!row || e.altKey || e.ctrlKey || e.metaKey) return;
      const tabs = Array.from(row.querySelectorAll('.toggle')), i = tabs.indexOf(document.activeElement);
      if(i < 0) return;
      const j = e.key==='ArrowRight' ? (i + 1) % tabs.length : e.key==='ArrowLeft' ? (i + tabs.length - 1) % tabs.length
        : e.key==='Home' ? 0 : e.key==='End' ? tabs.length - 1 : -1;
      if(j < 0) return;
      e.preventDefault();
      tabs[j].focus();
      tabs[j].click();
    });
  })();
