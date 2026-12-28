  // #history?view=openings (then the filters, which a link replaces only when it has some)
  function ghViewParams(){
    const p = new URLSearchParams();
    if(GH_UI.site==='lichess' || GH_UI.site==='chesscom') p.set('site', GH_UI.site);     // the tab first (All: none); never a username
    ghFilterParams().forEach((v, k)=> p.set(k, v));
    if(ghoOn()) p.set('view', 'openings');
    else if(ctOn()) p.set('view', 'clamp');
    else if(ttOn()) p.set('view', 'tactics');
    else if(gaOn()){ p.set('view', 'analytics'); p.delete('ga'); if(GH_UI.asub==='blunders') p.set('sub', 'blunders'); }
    else if(gzOn()){ p.set('view', 'puzzles'); p.delete('ga'); if(GH_UI.gzk!=='all') p.set('gzk', gzValidK(GH_UI.gzk)); const dl = GH_UI.gzk==='def' ? diValidL(GH_UI.dil) : GH_UI.gzk==='see' ? seValidL(GH_UI.dil) : 'all'; if(dl!=='all') p.set('dil', dl); }
    else if(ghgOn()){ p.set('view', 'groups'); if(GH_UI.group) p.set('group', GH_UI.group); }
    else if(GH_UI.view==='positions'){
      // the sub-tab, a structure's page (Pawn structures only), then the board
      p.set('view', 'positions'); p.set('sub', ghpSub());
      if(ghpSub()==='structures' && psIdOk(GH_UI.pcard)){ p.set('ps', GH_UI.pcard); if(GH_UI.pm && psFlips(GH_UI.pcard)) p.set('m', '1'); if(GH_UI.pc) p.set('as', GH_UI.pc); const pl = plLink(GH_UI.pcard, GH_UI.pm ? 1 : 0); if(pl) p.set('pl', pl); }
      const f = ghpPlacement(); if(f!=='8/8/8/8/8/8/8/8') p.set('fen', f);
    }
    return p;
  }
  // site: a link with one sets the tab (anything else = All); a link with filters or a view but
  // no site opens All; a bare #history keeps the remembered tab
  function ghApplyViewParams(p){
    if(p && (p.get('view')==='analytics' || p.get('view')==='puzzles') && p.has('ga')) p.delete('ga');        // the drill-down key works on the Games list only
    const v = p ? p.get('view') : null, hasF = !!p && GH_PARAM_KEYS.some(k=> p.has(k));
    const sp = p ? p.get('site') : null;
    const site = sp!=null ? (sp==='lichess' || sp==='chesscom' ? sp : 'all') : (hasF || v!=null ? 'all' : GH_UI.site);
    const siteChanged = site!==GH_UI.site;
    if(siteChanged){ GH_UI.site = site; GH_STATE.shown = GH_WINDOW; }
    const want = v==='openings' || v==='groups' || v==='positions' || v==='clamp' || v==='tactics' || v==='analytics' || v==='puzzles' ? v : (v==='games' || hasF) ? 'games' : GH_UI.view;
    if(want!=='games' && GH_FILTERS.ga && !hasF) GH_FILTERS = Object.assign({}, GH_FILTERS, { ga:'' });      // the Games list's key only (as ghoSetView)
    // Positions' sub-tab: a link names it (sub=structures|find); an old link with a position and no sub opens Find a
    // position; a link without the view keeps the one you were on. A structure's page (ps=<id>, m=1 colors reversed)
    // (as=white|black: your color, the page came from a game of yours) is Pawn structures' own
    let psub = ghpSub(), pcard = psIdOk(GH_UI.pcard) ? GH_UI.pcard : '', pm = pcard && GH_UI.pm ? 1 : 0, pc = pcard ? GH_UI.pc || '' : '';
    if(want==='positions' && p && v==='positions'){
      const sv = p.get('sub');
      psub = sv==='structures' || sv==='find' ? sv : psIdOk(p.get('ps')) ? 'structures' : p.get('fen') ? 'find' : psub;
      pcard = psub==='structures' && psIdOk(p.get('ps')) ? p.get('ps') : '';
      pm = pcard && p.get('m')==='1' && psFlips(pcard) ? 1 : 0;
      pc = pcard && (p.get('as')==='white' || p.get('as')==='black') ? p.get('as') : '';
    }
    const tabSet = want==='positions' && psub!==ghpSub();
    const subSet = tabSet || (want==='positions' && (pcard!==(GH_UI.pcard || '') || pm!==(GH_UI.pm ? 1 : 0) || pc!==(GH_UI.pc || '')));
    if(want==='positions'){ GH_UI.psub = psub; GH_UI.pcard = pcard; GH_UI.pm = pm; GH_UI.pc = pc; }
    if(want==='positions' && pcard && p && p.get('pl')) plFromLink(pcard, p.get('pl'));          // a structure's plan (pl=a2): that page's pick
    else if(want==='positions' && pcard && pc && subSet) plArrive(pcard, pm);          // as= and no pl=: your side's plans first
    let fenSet = false;            // a link's position: shown and searched (the first call can come before GHP exists)
    if(want==='positions' && p && p.get('fen')){ const was = ghpPlacement(); fenSet = ghpLoadFen(p.get('fen')) && ghpPlacement()!==was; }
    const grp = want==='groups' && p && /^gp-[0-9a-f]{8}$/.test(p.get('group') || '') ? p.get('group') : (want==='groups' && v==='groups' ? '' : GH_UI.group || '');
    // Puzzles' Show chip: a link naming the view says it (none: All); a link without the view keeps the one you're on
    const gzk = want!=='puzzles' ? GH_UI.gzk : p && p.has('gzk') ? gzValidK(p.get('gzk')) : v==='puzzles' ? 'all' : GH_UI.gzk;
    const dil = want!=='puzzles' ? diValidL(GH_UI.dil) : p && p.has('dil') ? diValidL(p.get('dil')) : v==='puzzles' ? 'all' : diValidL(GH_UI.dil);      // Defensive Intelligence's tile, the same way
    // Analytics' switch: a link naming the view says it (sub=blunders: Blunder Forensics, else the Overview); one without the view keeps it
    const asub = want==='analytics' && p && v==='analytics' ? (p.get('sub')==='blunders' ? 'blunders' : 'overview') : (GH_UI.asub==='blunders' ? 'blunders' : 'overview');
    const changed = want!==GH_UI.view || grp!==(GH_UI.group || '') || gzk!==GH_UI.gzk || dil!==diValidL(GH_UI.dil) || subSet || asub!==(GH_UI.asub==='blunders' ? 'blunders' : 'overview');
    if(GH_UI.view==='groups' && (want!=='groups' || grp!==GH_UI.group)) ghgLeave();
    if(want==='analytics' && GH_UI.view!=='analytics') gaRecReset();      // a link that opens Analytics: Your record on 24 hours
    GH_UI.view = want;
    GH_UI.group = want==='groups' ? grp : '';
    GH_UI.gzk = gzk;
    GH_UI.dil = dil;
    GH_UI.asub = asub;
    if(OJ_JOB && OJ_JOB.kind!==(want==='puzzles' ? 'z' : 'oj')) ojStop();      // ghoSetView's rule: the other kind's job ends
    if(changed || siteChanged) ghSaveFilters();
    const applied = ghApplyFilterParams(p);
    if((changed || siteChanged || fenSet) && !applied){ ghRender(); ghSyncHash(); }
    // a new board is searched at once; so is the board's last search when the link changed the sub-tab under it
    if(want==='positions' && typeof GHP==='object' && GHP && ((fenSet && ghpCanSearch()) || (tabSet && GHP.q))) ghpSearch();
    if(siteChanged && ghoOn()) rpQueue();
    return applied || changed || siteChanged;
  }
  // a row of the Games list filtered to a spot opens the review at that move
  function ghoOpenOpts(g){
    const rep = GH_FILTERS.rep;
    if(rep && rep.indexOf('m.')===0 && rpReady()){ const p = agnPly(g, rep); return p==null ? undefined : { at:{ ply:p + 1 } }; }
    if(!rep || rep.indexOf('s.')!==0 || !rpReady()) return undefined;
    const r = rpResult(g);
    return r && r.left && r.left.atPly!=null && r.left.spot===rep.split('.')[1] ? { at:{ ply:r.left.atPly + 1 } } : undefined;
  }

  // ---- the chip of the rep filter (B.7), and the controls the Openings view doesn't use (B.6) ----
  function ghoSpotWhere(r){
    if(r.kind==='chapter'){ const c = RP.chs.get(r.chapterId); return c ? c.short : ''; }
    if(r.kind==='trunk'){ const o = RP.ops.get(r.openingId); return o ? o.name+', before the chapters split' : ''; }
    return 'outside your repertoire';
  }
  // the rep filter a spot's games are counted under (ghoSpots' "where")
  function ghoSpotScope(w, color){
    if(w && w.kind==='chapter') return 'c.'+w.o.id+'.'+w.c.id;
    if(w && w.kind==='trunk') return 't.'+w.o.id;
    return 'x.'+(color==='black' ? 'b' : 'w');
  }
  function ghoRepLabel(rep){
    if(!rep) return '';
    if(!rpReady()) return null;
    const p = rep.split('.'), t = p[0], o = RP.ops.get(p[1]);
    if(t==='m') return agnLabel(rep);
    if(t==='x') return 'Outside your repertoire as '+(p[1]==='b' ? 'Black' : 'White')+(p[2] ? ': '+ghOpeningLabel(p[2]) : '');
    if(t==='s'){
      let r = null;
      const find = (g)=>{ const x = rpResult(g); if(x && x.left && rpRepMatch(g, rep)) r = x; return !!r; };
      rpGames().some(find);
      if(!r) return 'Where games left your prep';
      const w = ghoSpotWhere(r);
      return ghoSpotName(r.left)+(w ? ' ('+w+')' : '');
    }
    if(!o) return 'Not in your repertoire any more';
    if(t==='o') return o.name;
    if(t==='t') return o.name+' \u203a before the chapters split';
    if(t==='k'){ const k = (o.courses || []).find(x=> x.id===p[2]); return k ? o.name+' \u203a '+k.name : o.name; }
    if(t==='w'){ const c = RP.chs.get(p[2]); return c ? rpChapterPath(o, c)+(p[3]==='n' ? '' : ' + the same pawn structure')+', since '+ghFormatDate(parseInt(p[4], 36)) : 'Not in your repertoire any more'; }
    const c = RP.chs.get(p[2]);
    if(!c) return 'Not in your repertoire any more';
    if(t==='c') return rpChapterPath(o, c);
    const l = RP.lns.get(p[3]);
    return rpChapterPath(o, c)+(l ? ' \u203a '+l.short : '');
  }
  var GH_GSUB = 'games';           // the Games view last shown (All games or Groups): the top Games button goes back to it
  // the Games tab's own views (2026-12-07, the user: "in order to access favorites, can we put a favorite tab next to groups"):
  // All games | Groups | Favorites. Favorites is the Games list with the Favorites filter on (the chip beside Has notes, fav), so
  // the two always agree: the underline follows the filter (the chip, Clear filters, a #history?fav=1 link, Back, a reload) and a
  // tab pressed sets it. A tab pressed is a step of its own, as Groups is (Back: the tab before). Never in Repertoire Lab's frame (fvOn)
  function ghGamesSubOn(){ return GH_GSUB==='games' && ghIsOn('fav') ? 'favorites' : GH_GSUB; }
  var GH_TAB_STEP = false;         // a sub-tab pressed: its address is a new step (ghSyncHash), not the filter's in-place write
  function ghGamesSub(v){
    if(v==='groups'){ ghoSetView('groups'); return; }
    const fav = v==='favorites';
    if(fav && !fvOn()) return;
    if(GH_UI.view==='games' && !!GH_FILTERS.fav===fav) return;          // there already
    if(!!GH_FILTERS.fav!==fav){
      GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, { fav }));
      GH_STATE.shown = GH_WINDOW;
      GH_FAV_KEEP = null;
    }
    if(GH_UI.view!=='games'){ ghoSetView('games'); return; }           // from Groups (or another tab): one redraw, a new step (the view)
    GH_TAB_STEP = true;
    try{ ghFiltersChanged(true); } finally{ GH_TAB_STEP = false; }
  }
  function ghStepFav(h){
    const i = h.indexOf('?'), p = new URLSearchParams(i < 0 ? '' : h.slice(i+1));
    if(currentView==='history' && GH_UI.view==='games' && GH_FILTERS.fav && p.get('fav')!=='1') ghSetFilters({ fav:false });
  }
  function ghoSyncControls(){
    const on = ghoOn(), cv = ctOn(), tv = ttOn(), av = gaOn(), zv = gzOn(), pv = GH_UI.view==='positions';
    if(!on && !cv && !tv && !av && !zv && !pv) GH_GSUB = GH_UI.view==='groups' ? 'groups' : 'games';
    // the top switch: Games (either of its two views) | Openings | Positions | CLAMP | Tactics | Analytics | Puzzles
    document.querySelectorAll('#gh-view .toggle').forEach(b=>{
      const a = b.dataset.val===(on ? 'openings' : pv ? 'positions' : cv ? 'clamp' : tv ? 'tactics' : av ? 'analytics' : zv ? 'puzzles' : 'games');
      b.classList.toggle('active', a);
      b.setAttribute('aria-pressed', a ? 'true' : 'false');
    });
    // under the site tabs, in the Games view only: All games / Groups / Favorites (the Favorites filter on: ghGamesSubOn)
    const sub = document.getElementById('gh-sub');
    if(sub){
      sub.hidden = on || cv || tv || av || zv || pv;
      const gsv = ghGamesSubOn();
      sub.querySelectorAll('.gh-sub-b').forEach(b=>{
        const a = !on && !cv && !tv && !av && !zv && !pv && b.dataset.val===gsv;
        b.classList.toggle('is-on', a);
        b.setAttribute('aria-pressed', a ? 'true' : 'false');
      });
    }
    // in the Positions view: Pawn structures | Find a position
    const pb = document.getElementById('ghp-sub');
    if(pb){
      pb.hidden = !pv;
      const sv = ghpSub();
      pb.querySelectorAll('.gh-sub-b').forEach(b=>{
        const a = pv && b.dataset.val===sv;
        b.classList.toggle('is-on', a);
        b.setAttribute('aria-pressed', a ? 'true' : 'false');
      });
    }
    // and in the Openings view: Overview | Variations
    const os = document.getElementById('gho-sub');
    if(os){
      os.hidden = !on;
      const ov = GH_UI.osub==='variations' ? 'variations' : 'overview';
      os.querySelectorAll('.gh-sub-b').forEach(b=>{
        const a = on && b.dataset.val===ov;
        b.classList.toggle('is-on', a);
        b.setAttribute('aria-pressed', a ? 'true' : 'false');
      });
    }
    // and in the Analytics view: Overview | Blunder Forensics
    const as = document.getElementById('ga-sub');
    if(as){
      as.hidden = !av;
      const asv = GH_UI.asub==='blunders' ? 'blunders' : 'overview';
      as.querySelectorAll('.gh-sub-b').forEach(b=>{ const a = av && b.dataset.val===asv; b.classList.toggle('is-on', a); b.setAttribute('aria-pressed', a ? 'true' : 'false'); });
    }
    const off = (el, wrap)=>{
      if(!el) return;
      if(av && el.id==='history-result-filter') return;        // Analytics holds Result while it's on (below)
      el.disabled = on;
      if(on) el.title = 'Not used in the Openings view'; else el.removeAttribute('title');
      if(wrap) wrap.classList.toggle('is-off', on);
    };
    off(document.getElementById('gh-opening'), document.getElementById('gh-opening-wrap'));
    off(document.getElementById('history-result-filter'));
    const cl = document.querySelector('#gh-opening-wrap .gh-combo-clear');
    if(cl) cl.disabled = on;
    // Analytics measures results, standard chess only: Result and Variant aren't used there (their values are kept)
    [document.getElementById('history-result-filter'), document.getElementById('gh-variant')].forEach(el=>{
      if(!el) return;
      if(av){ if(!el.disabled) el.disabled = true; if(el.title!=='Not used in the Analytics view') el.title = 'Not used in the Analytics view'; if(!el.dataset.gaOff) el.dataset.gaOff = '1'; }
      // leaving Analytics: Variant always back (Openings never holds it); Result unless Openings holds it now
      else if(el.dataset.gaOff){ delete el.dataset.gaOff; if(!on || el.id==='gh-variant'){ el.disabled = false; el.removeAttribute('title'); } }
    });
    // Puzzles: standard chess only, so Variant isn't used there (its value kept); Result is (2026-11-21)
    const vr = document.getElementById('gh-variant');
    if(vr){
      if(zv){ if(!vr.disabled) vr.disabled = true; if(vr.title!=='Not used in the Puzzles view') vr.title = 'Not used in the Puzzles view'; if(!vr.dataset.gzOff) vr.dataset.gzOff = '1'; }
      else if(vr.dataset.gzOff){ delete vr.dataset.gzOff; if(!av){ vr.disabled = false; vr.removeAttribute('title'); } }
    }
    ctSyncChip(on, cv ? 'CLAMP' : tv ? 'Tactics' : av ? 'Analytics' : zv ? 'Puzzles' : '');
    gaSyncChip();
    const chip = document.getElementById('gh-rep-chip');
    if(!chip) return;
    const rep = GH_FILTERS.rep;
    chip.hidden = !rep;
    if(!rep){ chip.textContent = ''; return; }
    const label = ghoRepLabel(rep);
    const text = label==null ? 'Repertoire filter: sign in to Repertoire Lab to use it' : label;
    chip.textContent = '';
    chip.appendChild(ghEl('span', 'gh-rep-l', text));
    const x = ghEl('span', 'gh-rep-x', '\u00d7');
    x.setAttribute('aria-hidden', 'true');
    chip.appendChild(x);
    chip.classList.toggle('is-idle', label==null);
    chip.setAttribute('aria-label', 'Remove the filter: '+text);
    chip.disabled = on;
    if(on) chip.title = 'Not used in the Openings view'; else chip.title = label==null ? 'Kept for when you sign in' : 'Remove this filter';
  }
  // B.7 count line: a rep filter waits for the sorting
  function ghoCountHint(cnt){
    if(!GH_FILTERS.rep || !rpReady()) return;
    const p = rpProgress();
    if(p.done < p.total || p.running){
      cnt.appendChild(document.createTextNode(' '));
      cnt.appendChild(ghEl('span', 'gh-count-hint', 'still sorting games by your repertoire'));
    }
  }

  // ---- the search box (2026-10-30): a row shows when every word is in its name (with the names of the rows
  // above it) or in the opening name of one of its games (with those names), or when a row inside it does ----
  var GHO_Q = '';               // the box's text (memory only: a reload starts empty)
  var GHO_QS = null;            // its words while there's a search, else null
  var GHO_QTOG = new Map();     // rows opened or closed during this search (the usual ones come back after it)
  // an apostrophe joins its word ("queens" finds Queen's Gambit); any other mark splits words
  var GHO_QAPOS = /['\u2019\u02bc`]/g;
  function ghoQNorm(s){ return ghFold(s).toLowerCase().replace(GHO_QAPOS, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function ghoQWords(q){ const t = ghoQNorm(q); return t ? Array.from(new Set(t.split(' '))) : null; }
  // marks every row of the model (n.q); returns how many rows show why they match: a name match (not one inside
  // another, whose rows all match too), or a match by its games' names with no match inside it
  function ghoQMark(model){
    if(!model || !model.sides || !GHO_QS) return 0;
    const W = GHO_QS, seen = new Map();
    const nn = (t)=>{ let v = seen.get(t); if(v==null){ v = ghoQNorm(t); seen.set(t, v); } return v; };
    const has = (t)=> W.every(w=> t.indexOf(w) >= 0);
    const as = (x)=>{ x.q = { vis:true, path:true, hit:false, kid:false, games:null }; };    // where games left it: comes with its row, never searched
    let found = 0;
    const walk = (n, path, dpath, inOwn)=>{
      const p = path+' '+nn(n.name)+(n.full && n.full!==n.name ? ' '+nn(n.full) : ''), dp = dpath+' '+nn(n.name);
      const own = has(p);
      let games = null;
      if(!own){
        const by = new Map();
        n.list.forEach(e=>{ const o = e.g && e.g.opening && e.g.opening.name; if(o) by.set(o, (by.get(o) || 0) + 1); });
        by.forEach((k, o)=>{ if(has(p+' '+nn(o))) (games || (games = [])).push([o, k]); });
        if(games) games.sort((a, b)=> b[1] - a[1] || a[0].localeCompare(b[0]));
      }
      const hit = own || !!games;
      let kid = false;
      if(n.kidsAreSpots) n.kids.forEach(as);
      else n.kids.forEach(k=>{ if(walk(k, p, dp, inOwn || own)) kid = true; });
      if(own ? !inOwn : games && !kid) found++;
      if(n.spots) n.spots.forEach(as);
      // found by its full name, not by the shorter one the row shows: the row says the full name
      const hid = own && !inOwn && !!n.full && n.full!==n.name && !has(dp);
      n.q = { vis:hit || kid, path:own, hit, kid, games, hid };
      return n.q.vis;
    };
    ['white', 'black'].forEach(c=>{
      const sd = model.sides[c], at = found;
      sd.tops.forEach(n=> walk(n, '', '', false));
      sd.out.forEach(n=> walk(n, '', '', false));
      if(sd.hidden || !sd.m.n) found = at;          // a side that draws no rows (ghoDrawSide) adds none
    });
    return found;
  }
  // the words found in a name, marked (accents and case ignored, as in the search)
  function ghoQPaint(el, text){
    text = String(text || '');
    const on = new Uint8Array(text.length), at = [];
    let low = '';
    for(let i = 0; i < text.length; i++){
      const f = ghFold(text.charAt(i)).toLowerCase().replace(GHO_QAPOS, '').replace(/[^a-z0-9]/g, ' ');
      for(let j = 0; j < f.length; j++){ low += f.charAt(j); at.push(i); }
    }
    // a word found marks its whole span ("Queen's" in one piece, the apostrophe inside)
    GHO_QS.forEach(w=>{ for(let k = low.indexOf(w); k >= 0; k = low.indexOf(w, k + 1)) for(let j = at[k]; j <= at[k + w.length - 1]; j++) on[j] = 1; });
    el.textContent = '';
    for(let i = 0; i < text.length;){
      let j = i + 1;
      while(j < text.length && on[j]===on[i]) j++;
      el.appendChild(on[i] ? ghEl('mark', 'gho-mk', text.slice(i, j)) : document.createTextNode(text.slice(i, j)));
      i = j;
    }
  }
  // a row found by its games' opening names: which names ("12 games named Sicilian Defense: Najdorf Variation")
  function ghoQFound(games){
    const el = ghEl('div', 'gho-sub gho-found');
    el.appendChild(document.createTextNode(ghoN(games.reduce((t, x)=> t + x[1], 0), 'game')+' named '));
    games.slice(0, 2).forEach((x, i)=>{
      if(i) el.appendChild(document.createTextNode(', '));
      const nm = ghEl('span', 'gho-found-n');
      ghoQPaint(nm, x[0]);
      el.appendChild(nm);
      if(games.length > 1) el.appendChild(document.createTextNode(' ('+x[1]+')'));
    });
    if(games.length > 2) el.appendChild(document.createTextNode(', \u2026'));
    return el;
  }
  // while searching, a row's extras (where games left it, ran past, the splits) come with a row that matches by
  // name, or one with no match inside it; a row the search only passes through shows just the way down
  function ghoQExtras(n){ return !GHO_QS || !n.q || n.q.path || !n.q.kid; }
  function ghoQShow(n){
    const inp = document.getElementById('gho-q'), x = document.getElementById('gho-q-x'), out = document.getElementById('gho-q-n');
    if(!inp) return;
    x.hidden = !inp.value;            // the box is the only source of GHO_Q: never written back (a pending pause would lose the text)
    out.textContent = !GHO_QS ? '' : !n ? 'No matches' : n===1 ? '1 match' : n+' matches';
  }
  // the box changed: the model stays (a search only picks rows), so the two sides are drawn again from it
  var GHO_QMS = 0;              // how long the last search redraw took (the pause before the next one grows with it)
  var GHO_QDRAWN = null;        // the model and words last drawn by a search
  function ghoQSet(v){
    const w = ghoQWords(v), same = (GHO_QS || []).join(' ')===(w || []).join(' ');
    if(!same) GHO_QTOG.clear();
    GHO_Q = String(v || '');
    GHO_QS = w;
    if(!GHO_LAST || !document.getElementById('gho') || document.getElementById('gho').hidden){ ghoQShow(0); return; }
    if(same && GHO_QDRAWN===GHO_LAST){ ghoQShow(GHO_QDRAWN.qn); return; }      // the same words on the same model: nothing to draw
    const t0 = performance.now();
    const n = ghoQMark(GHO_LAST), mode = { rep:GHO_LAST.rep, lichess:!GHO_LAST.rep };
    ghoDrawSide(document.getElementById('gho-white'), GHO_LAST.sides.white, mode, false);
    ghoDrawSide(document.getElementById('gho-black'), GHO_LAST.sides.black, mode, false);
    ghoQShow(n);
    GHO_LAST.qn = n; GHO_QDRAWN = GHO_LAST;
    GHO_QMS = performance.now() - t0;
  }
  function ghoQPause(){
    const touch = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
    return Math.min(450, Math.max(touch ? 280 : 160, Math.round(GHO_QMS*3)));
  }

