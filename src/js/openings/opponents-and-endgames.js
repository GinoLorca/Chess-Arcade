  /* ---- By opponent (2026-11-09, the user: "so we can attribute certain openings and certain patterns to certain
     people"): each opponent in these games (with these filters), most games first: how many, how you scored, what was
     played against your repertoire (the chapter the game reached, the opening before the chapters split, or the move
     that took it out of your lines; Lichess's opening name without a repertoire) and, opened, each game with where it
     left your prep and by whom, to review. */
  var GHO_OPPS_N = 8, GHO_OPPS_SHOW = 8, GHO_OPPS_OPEN = new Set(), GHO_OPPS_LAST = [];
  function ghoGameWhat(e){
    const r = e.r;
    if(r && RP){
      if(r.kind==='chapter'){ const c = RP.chs.get(r.chapterId), o = c && RP.ops.get(c.openingId); if(o && c) return rpChapterPath(o, c); }
      if(r.kind==='trunk'){ const o = RP.ops.get(r.openingId); if(o) return o.name; }
      const L = r.left;
      if(L && (L.who==='opp' || L.who==='you') && L.played) return rpMoveText(L.atPly, L.played)+', outside your repertoire';
      return 'Outside your repertoire';
    }
    return ghFamily(e.g) || 'Opening not named';
  }
  function ghoGameLeft(e){
    const r = e.r, L = r && r.left;
    if(!L || !L.played || !(r.kind==='chapter' || r.kind==='trunk')) return '';
    if(L.who==='opp') return 'they left your prep with '+rpMoveText(L.atPly, L.played);
    if(L.who==='you') return 'you left your prep with '+rpMoveText(L.atPly, L.played);
    return '';
  }
  function ghoOpps(model){
    const E = ['white', 'black'].filter(c=> !model.sides[c].hidden).reduce((a, c)=> a.concat(model.sides[c].list || []), []);
    const m = new Map();
    E.forEach(e=>{
      const n = ghoOppOf(e.g);
      if(!n) return;
      const k = n.toLowerCase();
      let o = m.get(k);
      if(!o){ o = { k, name:n, list:[], rating:null, rAt:-1 }; m.set(k, o); }
      o.list.push(e);
      if(e.opp!=null && e.at > o.rAt){ o.rating = e.opp; o.rAt = e.at; }
    });
    return Array.from(m.values()).map(o=>{
      o.list.sort((a, b)=> b.at - a.at);
      o.m = ghoMetrics(o.list); o.last = o.list[0].at;
      // what was played, with the line to learn and practice when the game identifies one
      const what = new Map();
      o.list.forEach(e=>{ const w = ghoGameWhat(e), x = what.get(w) || { w, n:0, line:null }; x.n++; if(!x.line) x.line = rpLineFor(e.r) || null; what.set(w, x); });
      o.what = Array.from(what.values()).sort((a, b)=> b.n - a.n || a.w.localeCompare(b.w));
      return o;
    }).sort((a, b)=> b.list.length - a.list.length || b.last - a.last || a.name.localeCompare(b.name));
  }
  // Learn and Practice for a line, as links (Repertoire Lab opens them on the line)
  function ghoLineLinks(el, l){
    const a = ghEl('a', 'gho-gap-l', 'Learn'), p = ghEl('a', 'gho-gap-l', 'Practice');
    a.target = p.target = '_blank'; a.rel = p.rel = 'noopener';
    rlLineLinks(l, a, p);
    el.appendChild(a); el.appendChild(p);
  }
  function ghoDrawOpps(model){
    const box = document.getElementById('gho-opps');
    if(!box) return;
    const O = model ? ghoOpps(model) : [];
    GHO_OPPS_LAST = O;
    box.hidden = !O.length;
    if(box.hidden) return;
    const ul = document.getElementById('gho-opps-list');
    ul.textContent = '';
    const shown = O.slice(0, Math.max(GHO_OPPS_N, GHO_OPPS_SHOW));
    shown.forEach(o=>{
      const open = GHO_OPPS_OPEN.has(o.k), li = ghEl('li', 'gho-opp'+(open ? ' is-open' : '')), b = ghEl('button', 'gho-opp-go');
      b.type = 'button'; b.dataset.opp = o.k; b.setAttribute('aria-expanded', open ? 'true' : 'false');
      const t = ghEl('span', 'gho-opp-t');
      t.appendChild(ghEl('b', '', o.name));
      if(o.rating!=null) t.appendChild(ghEl('span', 'gho-opp-r', ' '+o.rating));
      b.appendChild(t);
      b.appendChild(ghEl('span', 'gho-gap-d', ghoN(o.list.length, 'game')+' \u00b7 you scored '+ghoPts(o.m)+' \u00b7 last '+ghFormatDate(o.last)));
      li.appendChild(b);
      // what was played: each line identified links to Learn and Practice (2026-11-09, the user: "always link to
      // practice ... when identifying one")
      const wl = ghEl('div', 'gho-opp-what');
      o.what.slice(0, open ? o.what.length : 3).forEach(w=>{
        const it = ghEl('span', 'gho-opp-w');
        it.appendChild(document.createTextNode(w.w+(w.n > 1 ? ' \u00d7'+w.n : '')));
        if(w.line) ghoLineLinks(it, w.line);
        wl.appendChild(it);
      });
      if(!open && o.what.length > 3) wl.appendChild(ghEl('span', 'gho-opp-w', '\u2026'));
      li.appendChild(wl);
      if(open){
        const gl = ghEl('ul', 'gho-opp-games');
        o.list.forEach((e, i)=>{
          const gi = ghEl('li', 'gho-opp-g');
          const res = e.res==='win' ? 'you won' : e.res==='loss' ? 'you lost' : 'drawn';
          gi.appendChild(ghEl('span', 'gho-opp-gt', [ghFormatDate(e.at), 'you had '+(e.color==='white' ? 'White' : 'Black'), res, ghoGameWhat(e), ghoGameLeft(e)].filter(Boolean).join(' \u00b7 ')));
          const gl2 = rpLineFor(e.r);
          if(gl2) ghoLineLinks(gi, gl2);
          const rv = ghEl('button', 'gho-gap-l gho-gap-more', 'Review');
          rv.type = 'button'; rv.dataset.oppk = o.k; rv.dataset.oppi = String(i);
          rv.title = 'Open this game';
          gi.appendChild(rv);
          gl.appendChild(gi);
        });
        li.appendChild(gl);
      }
      ul.appendChild(li);
    });
    if(O.length > GHO_OPPS_N){
      const li = ghEl('li', 'gho-gap-mores');
      if(shown.length < O.length){ const n = Math.min(GHO_OPPS_N, O.length - shown.length), m = ghEl('button', 'gho-gap-more', 'Show '+n+' more'); m.type = 'button'; m.dataset.oppmore = 'more'; li.appendChild(m); }
      if(shown.length > GHO_OPPS_N){ const f = ghEl('button', 'gho-gap-more', 'Show fewer'); f.type = 'button'; f.dataset.oppmore = 'fewer'; li.appendChild(f); }
      ul.appendChild(li);
    }
  }
  (function(){
    const box = document.getElementById('gho-opps');
    if(!box) return;
    box.addEventListener('click', e=>{
      const go = e.target.closest('.gho-opp-go');
      if(go){ const k = go.dataset.opp; if(GHO_OPPS_OPEN.has(k)) GHO_OPPS_OPEN.delete(k); else GHO_OPPS_OPEN.add(k); ghoDrawOpps(GHO_LAST); const again = box.querySelector('.gho-opp-go[data-opp="'+CSS.escape(k)+'"]'); if(again) again.focus({ preventScroll:true }); return; }
      const rv = e.target.closest('[data-oppk]');
      if(rv){ const o = GHO_OPPS_LAST.find(x=> x.k===rv.dataset.oppk), en = o && o.list[Number(rv.dataset.oppi)]; if(en) ghOpenGame(en.g); return; }
      const mr = e.target.closest('[data-oppmore]');
      if(mr){ GHO_OPPS_SHOW = mr.dataset.oppmore==='more' ? Math.max(GHO_OPPS_N, GHO_OPPS_SHOW) + GHO_OPPS_N : GHO_OPPS_N; ghoDrawOpps(GHO_LAST); }
    });
  })();
  /* ---- Where your games end up (step 2, 2026-10-31): each game's endgame, from its moves. It begins where the phase bar
     puts it (hpfDivide: 6 or fewer pieces, or 8 or fewer once the queens are off). From there every kind of endgame
     the game goes through counts (the user's choice): a kind that lasts past the reply, or the last position, so a
     capture and its recapture don't add one. One pass over the games in the background, 10 ms at a time, kept for the
     session; Game History draws once when it ends. ---- */
  const EG_TYPES = [['rook', 'Rook endgame'], ['pawn', 'Pawn endgame'], ['queen', 'Queen endgame'], ['knight', 'Knight endgame'],
    ['bishopOpp', 'Opposite-colored bishops'], ['bishopSame', 'Same-colored bishops'], ['bishopKnight', 'Bishop vs knight'],
    ['minor', 'Minor pieces'], ['rookMinor', 'Rook and minor pieces'], ['queenMix', 'Queen and other pieces'], ['uneven', 'Uneven pieces']];
  const EG_NAME = Object.fromEntries(EG_TYPES), EG_ORD = Object.fromEntries(EG_TYPES.map((x, i)=> [x[0], i]));
  // the kind of endgame on board B: the same pieces on both sides (a bishop and a knight count alike), else "uneven"
  function egType(B){
    const w = { q:0, r:0, b:0, n:0, bc:-1 }, k = { q:0, r:0, b:0, n:0, bc:-1 };
    for(let i = 0; i < 64; i++){
      const p = B[i];
      if(!p || p.type==='p' || p.type==='k') continue;
      const x = p.color==='w' ? w : k;
      x[p.type]++;
      if(p.type==='b') x.bc = ((i >> 3) + (i & 7)) % 2;          // the square's color
    }
    const m = (x)=> x.b + x.n;
    if(w.q!==k.q || w.r!==k.r || m(w)!==m(k)) return 'uneven';
    if(!w.q && !w.r && !m(w)) return 'pawn';
    if(w.q) return w.r || m(w) ? 'queenMix' : 'queen';
    if(w.r) return m(w) ? 'rookMinor' : 'rook';
    if(m(w)===1){
      if(w.b && k.b) return w.bc===k.bc ? 'bishopSame' : 'bishopOpp';
      if(w.n && k.n) return 'knight';
      return 'bishopKnight';
    }
    return 'minor';
  }
  // { s: the ply the endgame begins (-1: none), t: the kinds it went through, in order }
  function egOf(g){
    const toks = String(g.moves || '').trim().split(/\s+/), out = { s:-1, t:[] };
    if(!toks[0]) return out;
    let st = pzStartPosition(), run = '', runN = 0, half = 0, n = 0;
    // the opening's checkpoints (oj*): where the middlegame begins (the phase bar's rule, hpfDivide), then the first
    // calm position from there (the move into it no capture or promotion, no check), its FEN; the same from the endgame
    let mid = -1;
    const win = { a:[], b:[] };          // [position, calm, fen] in each window (up to 5 positions)
    const ac = ojMine(g), ag = [];       // your own early moves, "position move" (Same mistake again, agn*)
    let sq = -1, ps = -1, fs = '';       // ps, fs: the position at s, after the recapture on that square when one follows (lev*); sq: that square while one may
    for(let i = 0; i < toks.length; i++){
      const mv = rpSanToMove(st, toks[i]);
      if(!mv) break;
      if(i < AGN_PLIES && (i % 2 ? 'b' : 'w')===ac) ag.push(rpKey(st)+' '+gzUci(mv));
      st = pzApplyMoveRaw(st, mv);
      n = i + 1;
      half = (mv.piece==='p' || mv.captured || mv.isEP) ? 0 : half + 1;
      const B = st.board, p = i + 1;
      if(mid < 0 && (hpfPieces(B) <= 10 || hpfBackSparse(B) || hpfMixed(B) > 150)) mid = p;
      const calm = !mv.captured && !mv.isEP && !mv.promotion && !pzIsInCheck(st, st.turn);
      const keep = (w, from)=>{ if(from >= 0 && p - from < 5 && !w.some(x=> x[1])){ const f = pzStateToFEN(st, p).split(' '); f[4] = String(half); w.push([p, calm, f.join(' ')]); } };
      keep(win.a, mid);
      if(ps >= 0 && sq >= 0){ if(p - out.s < 5 && mv.to===sq && mv.captured){ ps = p; fs = pzStateToFEN(st, p); } else sq = -1; }
      if(out.s < 0){ const pc = hpfPieces(B); if(!(pc <= 6 || (pc <= 8 && !hpfQueens(B)))) continue; out.s = p; ps = p; fs = pzStateToFEN(st, p); sq = mv.captured || mv.isEP ? mv.to : -1; }
      keep(win.b, out.s);
      const k = egType(B);
      if(k===run) runN++; else { run = k; runN = 1; }
      if(runN===2 && out.t.indexOf(k) < 0) out.t.push(k);
    }
    if(run && out.t.indexOf(run) < 0) out.t.push(run);          // the last position counts however long it lasted
    // straight from the opening into an endgame (the phase bar's rule): no middlegame
    const m = out.s >= 0 && !(mid < out.s) ? -1 : mid;
    // a checkpoint needs a move played after it, else the game was over there
    const pick = (w, at)=>{ if(at < 0 || at >= n) return null; const c = w.filter(x=> x[0] < n); return c.find(x=> x[1]) || c[0] || null; };
    const A = pick(m >= 0 ? win.a : win.b, m >= 0 ? m : out.s), Bq = m >= 0 ? pick(win.b, out.s) : null;
    out.ac = ac; out.ag = ag;
    Object.assign(out, { m, n, h:gnFnv(toks.join(' ')), all:n===toks.length, qa: A ? A[0] : -1, fa: A ? A[2] : '', qb: Bq ? Bq[0] : -1, fb: Bq ? Bq[2] : '', ps, fs });
    out.pf = gaPfCount(toks, out);          // how often each piece moved, both colors (Analytics, gaPf*)
    const fg = GA_F.get(g);                 // ... and where the clock went by phase (gaGoPh), when the game's clock facts are read
    if(fg && fg.go) gaGoPhOf(fg.go, out);
    return out;
  }
  function egReady(){ return EG_DONE; }       // from the first finished pass on; a game read later just matches no setting until then
  function egMatch(g, v){
    const e = EG.get(g.id);
    if(!e) return false;                                    // a game the pass doesn't read (Chess960, no moves): no endgame setting matches it
    if(LEV_V.has(v)) return levMatch(g, v);
    return v==='yes' ? e.s >= 0 : v==='no' ? e.s < 0 : e.t.indexOf(v) >= 0;
  }
  // the first and the last game read: other games, as many of them, are other games (another player, in Repertoire Lab)
  function ghEnds(){ const L = GH_STATE.games, n = L.length; return n ? L[0].id+' '+L[n - 1].id : ''; }
  // the games without an endgame yet get one; only when the filter or the Openings tab wants them, and only when the
  // games changed (a draw costs nothing otherwise)
  function egEnsure(){
    if(!GH_FILTERS.eg && !ghoOn() && !agnFilterOn() && !((GH_UI.view==='games' || ctOn() || ttOn()) && (GH_FILTERS.oj || ghbOn())) && !gaOn() && !gzOn() && !gaNeedsEg(GH_FILTERS.ga)
      && !(currentView==='play-history' && typeof HV_STATE!=='undefined' && HV_STATE)) return;      // the review's usual line (hpUsual) reads them too
    if(EG_JOB){ EG_JOB.more = true; return; }
    const sig = GH_STATE.games.length+'|'+(ghCcUp() ? ccGames().length : 0)+'|'+gnSigN()+'|'+ghEnds();
    if(sig===EG_SIG) return;
    const list = rpGames().filter(g=> !EG.has(g.id));
    EG_SIG = sig;
    if(!list.length) return;
    const job = EG_JOB = { list, i:0, more:false };
    const tick = ()=>{
      if(EG_JOB!==job) return;
      const t = performance.now();
      while(job.i < job.list.length && performance.now() - t < 10){ const g = job.list[job.i++]; if(!EG.has(g.id)){ EG.set(g.id, egOf(g)); job.added = true; } }
      if(job.i < job.list.length){ setTimeout(tick, 0); return; }
      if(job.more){ job.more = false; job.list = rpGames().filter(g=> !EG.has(g.id)); job.i = 0; if(job.list.length){ setTimeout(tick, 0); return; } }
      EG_JOB = null;
      const first = !EG_DONE;
      EG_DONE = true;
      if(job.added) OJ_VER++;                                  // games read: the opening's job grades them (oj*)
      if(currentView==='play-history' && typeof HV_STATE!=='undefined' && HV_STATE) setTimeout(()=>{ try{ if(HV_STATE) hpRender(HV_STATE); }catch(e){} }, 0);
      // drawn once with the new endgames: right away the first time, else after a pause (never while you type a search)
      const draw = ()=>{ if(currentView!=='history' || !(GH_FILTERS.eg || GH_FILTERS.oj || ghoOn() || agnFilterOn() || GH_UI.boards || gaOn() || gzOn() || gaNeedsEg(GH_FILTERS.ga))) return; if(Date.now() - GHO_QAT < 900){ setTimeout(draw, 900); return; } OJ_VER++; ghRender(); };
      setTimeout(draw, first ? 0 : 400);
    };
    setTimeout(tick, 0);
  }
