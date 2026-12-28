  /* ---- the Game review card's own tabs (hct*, 2026-11-24; the user: "put that in the game review card as a tab, on by
     default, I can just switch over from game review into phase of the game"): Game review (what the card showed, and under
     three columns the review's results with it) | Phase of the game (hpf*) | Pawn structures (hctPawns). For a game of
     yours: a puzzle's card and a played-out position's have none. The tab is kept on this device (hvPrefs.ctab) and is
     never moved by a game that has nothing for it: that tab says so. Phase of the game off in Settings: no tab, the card
     on Game review meanwhile. Three columns: the strip is the card's first line; under them the top of the Game review
     tab. Only the shown tab is drawn. Key 4 on the card goes along them. ---- */
  function hctGame(){ return !!(HV_STATE && HV_STATE.game && !HV_STATE.game._puzzle && !HV_STATE.game._practice && !HV_STATE.game._model); }
  function hctTabs(){ return HCT.filter(t=> t!=='phase' || hvPrefs.cards.phase); }
  function hctTab(){ return hctGame() && hvPrefs.cards.head && hctTabs().indexOf(hvPrefs.ctab) >= 0 ? hvPrefs.ctab : 'review'; }
  function hctName(){ return document.getElementById('hct-'+hctTab()).getAttribute('aria-label') || 'Game review'; }
  // on screen (under three columns the Game review tab is up too)
  function hctShown(t){ return hctTab()===t && (!hvTabbed() || hvShownTab(1)==='review'); }
  function hctSync(){
    const on = hctGame() && !!hvPrefs.cards.head, t = hctTab();
    document.getElementById('hct').hidden = !on;
    document.getElementById('hv-pane-review').classList.toggle('hct-on', on && hvTabbed());
    HCT.forEach(k=>{
      const b = document.getElementById('hct-'+k), cur = k===t;
      b.hidden = k==='phase' && !hvPrefs.cards.phase;
      b.setAttribute('aria-selected', cur ? 'true' : 'false');
      b.tabIndex = cur ? 0 : -1;
      document.getElementById('hcp-'+k).classList.toggle('is-off', !cur);
    });
    document.getElementById('hv-pane-review').classList.toggle('hct-away', hvTabbed() && t!=='review');      // (three columns: that pane is the analysis card's)
    if(t==='phase') hpfRender();
    if(t==='pawns') hctPawns();
  }
  function hctSet(t, focus){
    if(HCT.indexOf(t) < 0) return;
    const before = hvVisiblePanes();
    hvPrefs.ctab = t;
    hvSavePrefs();
    hctSync();
    const p = document.getElementById('hv-pane-review');
    if(hvTabbed() && p.scrollTop) p.scrollTop = 0;
    if(focus) try{ document.getElementById('hct-'+t).focus({ preventScroll:true }); }catch(e){}
    hrRenderTabDot();
    hvVisiblePanes().forEach(x=>{ if(before.indexOf(x) < 0) hvFire(hvPaneLs, x); });
  }
  // key 4 with the card up: its next tab
  function hctNext(){
    if(!hctGame() || !hvPrefs.cards.head) return false;
    const L = hctTabs();
    hctSet(L[(L.indexOf(hctTab()) + 1) % L.length]);
    hvSay(hctName());
    return true;
  }
  (function(){
    const tl = document.getElementById('hct');
    tl.addEventListener('click', (e)=>{
      const b = e.target.closest('.hct-tab');
      if(!b) return;
      hctSet(b.id.slice(4));
      if(e.detail) b.blur();            // pressed with a pointer: the arrow keys stay the game's (on a tab reached by the keyboard they go along the tabs)
    });
    tl.addEventListener('keydown', (e)=>{
      const b = e.target.closest('.hct-tab'), L = hctTabs(), i = b ? L.indexOf(b.id.slice(4)) : -1;
      if(i < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
      const j = e.key==='ArrowRight' ? (i + 1) % L.length : e.key==='ArrowLeft' ? (i + L.length - 1) % L.length : e.key==='Home' ? 0 : e.key==='End' ? L.length - 1 : -1;
      if(j < 0) return;
      e.preventDefault(); e.stopPropagation();
      hctSet(L[j], true);
    });
  })();

  // ---- Pawn structures: the named structures this game reached (psOf), in the order they stood ----
  // [{ id, m (colors reversed), p (the ply it first stands at), at:[[from, to]...] }]: a structure once, with every stretch of it
  function hctList(S){
    const g = S && S.std && gnIdOk(String(S.game.id || '')) ? S.game : null, out = [];
    let L = [];
    if(g) try{ L = psOf(g); }catch(e){ L = []; }
    L.forEach(x=>{
      const r = psCard(x.id);
      if(!r || x.p > S.main.length) return;
      const m = r.sym ? 0 : (x.m ? 1 : 0), was = out.find(o=> o.id===x.id && o.m===m);
      if(was) was.at.push([x.p, x.z]); else out.push({ id:x.id, m, p:x.p, at:[[x.p, x.z]] });
    });
    return out;
  }
  function hctMove(p){ return Math.max(1, Math.ceil(p / 2)); }
  // "Moves 9 to 24", "Moves 9 to 12 and 20 to 24", "Move 9"
  function hctWhen(at){
    const t = at.map(x=>{ const a = hctMove(x[0]), z = hctMove(x[1]); return a===z ? String(a) : a+' to '+z; });
    return (t.length===1 && t[0].indexOf(' ') < 0 ? 'Move ' : 'Moves ')+(t.length < 2 ? t[0] : t.slice(0, -1).join(', ')+' and '+t[t.length - 1]);
  }
  // your own numbers, when every game of Game History's list is there and has been read (nothing is asked for here): Your structures' own
  function hctNums(){
    try{
      const base = ghBaseList();
      if(!base.length || psLoading() || psPart() || !base.every(g=> psGet(g))) return null;
      return psnNow(base).M;
    }catch(e){ return null; }
  }
  var HCT_PW = { sig:'', M:null, v:0, t:0, busy:false };      // M: the counts last made, v: goes up with every new M; busy: drawn during a game of yours
  function hctPawns(){
    if(!HV_STATE || !hctShown('pawns')) return;
    // the numbers come after the list is on screen (a first count takes a moment)
    if(!HCT_PW.t) HCT_PW.t = setTimeout(()=>{ HCT_PW.t = 0; const M = hctShown('pawns') && !olBusy() ? hctNums() : null; if(M!==HCT_PW.M){ HCT_PW.M = M; HCT_PW.v++; hctPawnsDraw(); } }, 30);
    hctPawnsDraw();
  }
  function hctPawnsDraw(){
    const S = HV_STATE, box = document.getElementById('hcp-pawns');
    if(!S || !hctShown('pawns')) return;
    const busy = olBusy(), L = busy ? [] : hctList(S), known = !!S.me, me = S.me || (S.flipped ? 'black' : 'white');
    const why = busy ? 'Pawn structures show once your game is over.' : !S.std ? 'Not a standard game, so its pawn structures have no names.' : 'No named structure in this game.';
    HCT_PW.busy = busy;
    // the counts in hand, unless Game History's site, speed or color has changed since (the new ones come in a moment)
    const M = !busy && HCT_PW.M && HCT_PW.M.who===psnWho() ? HCT_PW.M : null, sig = [S.game.id, S.main.length, me, known ? 1 : 0, M ? HCT_PW.v : '', L.length ? '' : why, L.map(x=> x.id+'.'+x.m+'.'+x.at.join('-')).join(' ')].join('|');
    if(HCT_PW.sig===sig && box.firstChild){ hctNow(); return; }
    const fa = document.activeElement, fid = fa && box.contains(fa) ? fa.dataset.k || '' : '';
    HCT_PW.sig = sig;
    box.textContent = '';
    if(!L.length){ box.appendChild(hvEl('p', 'hct-none', why)); return; }
    const ul = hvEl('ul', 'hcs');
    L.forEach((x, i)=>{
      const r = psCard(x.id), name = psName(x.id), mine = r.sym ? (me==='white' ? 'a' : 'b') : (me==='white')===!x.m ? 'a' : 'b', n = hctMove(x.p);
      const li = hvEl('li', 'hcs-it');
      li.dataset.i = String(i); li.dataset.id = x.id; li.dataset.m = String(x.m);
      const bd = hvEl('div', 'hcs-bd'), fen = x.p ? S.main[x.p - 1].fen : S.root.fen;
      try{ const b = nbMiniBoard({ fen:ghbPawnFen(fen), flip:me==='black', arrows:[], squares:[], label:'', ply:null, line:null, extra:[] }); b.setAttribute('aria-label', 'The pawns at move '+n); bd.appendChild(b); }catch(e){}
      li.appendChild(bd);
      const tx = hvEl('div', 'hcs-tx');
      tx.appendChild(hvEl('h3', 'hcs-n', name));
      tx.appendChild(document.createTextNode(' '));
      tx.appendChild(hvEl('span', 'hcs-w', hctWhen(x.at)));
      // your side of it, in its card's own words; with your numbers once they're there (a side's numbers say it themselves)
      const t = known && M ? M.by.get(x.id) : null, T = t ? t.T[mine] : null, two = t && T.n ? psnSideText(x.id, mine, x.m)[0] : '';
      // (both sides have the same: nothing to say; "the pressure on them" names the pawns when it stands alone)
      const ra = psRoleIs(x.id, 'a', x.m), rb = psRoleIs(x.id, 'b', x.m);
      const role = ra===rb ? '' : known ? 'You have '+(mine==='a' ? ra : rb.replace(/ them$/, ' '+ra)) : psColor('a', x.m)+' has '+ra+', '+psColor('b', x.m)+' has '+rb;
      if(role && two!==role) tx.appendChild(hvEl('span', 'hcs-r', role));
      if(two){
        const p = hvEl('span', 'hcs-r hcs-num', two+': ');
        p.appendChild(hvEl('b', '', ghoN(T.n, 'game')+', '+psnScore(T)));
        // (no site tabs on this screen: the words say which one when it isn't both)
        const only = psnOnly()+(GH_UI.site==='chesscom' ? ' on Chess.com' : GH_UI.site==='lichess' ? ' on Lichess' : '');
        if(only) p.appendChild(document.createTextNode(only));
        p.title = 'W '+T.W+' \u00b7 D '+T.D+' \u00b7 L '+T.L;
        tx.appendChild(p);
      }
      li.appendChild(tx);
      const acts = hvEl('div', 'hcs-b'), color = me==='white' ? 'White' : 'Black';
      const add = (k, text, label)=>{ const b = hvEl('button', 'btn btn-ghost', text); b.type = 'button'; b.dataset.a = k; b.dataset.k = k+'.'+x.id+'.'+x.m; b.title = label; b.setAttribute('aria-label', text+': '+label); acts.appendChild(b); return b; };
      add('go', 'Go to move '+n, 'where '+psThe(x.id)+' first stands');
      if(psLib(x.id)){
        const pg = add('page', hrRl() ? 'Find games with it' : 'Open its page', hrRl() ? 'the games that reach these pawns' : psThe(x.id)+' in Positions');
        if(hrRl()) pg.classList.add('hv-pop-findpawns');          // (Repertoire Lab hides it where there's no player to look in)
        add('px', 'Practice: Play it out', 'as '+color+', from the typical position of '+psThe(x.id)+', against Stockfish on this device. Nothing is kept.');
      }
      li.appendChild(acts);
      ul.appendChild(li);
    });
    box.appendChild(ul);
    psTie(ul);
    if(fid){ const b = box.querySelector('button[data-k="'+CSS.escape(fid)+'"]'); if(b) try{ b.focus({ preventScroll:true }); }catch(e){} }
    hctNow();
  }
  // the structure standing at the move shown (on a side line: at the game's move it branches from)
  function hctNow(){
    const S = HV_STATE;
    if(!S || !hctShown('pawns')) return;
    if(HCT_PW.busy!==olBusy()){ hctPawns(); return; }        // a game of yours began or ended since the list was drawn
    const items = document.querySelectorAll('#hcp-pawns .hcs-it');
    if(!items.length) return;
    const b = hvBranchBase(S.cur) || S.root, p = b.ply || 0, L = hctList(S);
    items.forEach((li, i)=>{
      const on = !!L[i] && L[i].at.some(a=> p >= a[0] && p <= a[1]);
      if(li.classList.contains('is-now')!==on){ li.classList.toggle('is-now', on); if(on) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }
    });
  }
  hvOnNode(()=> hctNow());
  // (the page's own Play it out and a master game from its Plans (2026-12-01) keep its Back to the game)
  hvOnGame((S)=>{ if(S && S.game && !S.game._practice && !S.game._model) PS_UI.rv = null; document.querySelectorAll('.hct-pane').forEach(p=>{ p.scrollTop = 0; }); hctPawns(); });
  // a structure's page in Positions (its Back to the game comes back here, at this move)
  function hctPage(x, me, k){
    const S = HV_STATE;
    if(olBusy()) return;
    if(hrRl()){ ghpFrom(x.p ? S.main[x.p - 1].fen : S.root.fen, me==='black', 'structures'); return; }      // Repertoire Lab: that player's Positions, by these pawns
    const rv = { game:S.game, user:S.username, at:hvNodeRef(S.cur), flip:S.flipped, sel:'#hcp-pawns button[data-k="'+k+'"]',
      gh:{ view:GH_UI.view, group:GH_UI.group || '', psub:GH_UI.psub, pcard:GH_UI.pcard || '', pm:GH_UI.pm, pc:GH_UI.pc || '' }, ga:GH_FILTERS.ga || '', pback:PS_UI.back };
    // straight to Positions: what Game History showed isn't drawn on the way (its scroll and its card are still there for Back
    // to the game); ghoSetView's own rules for the tab that's left
    if(GH_UI.view==='groups') ghgLeave();
    GH_FILTERS = Object.assign({}, GH_FILTERS, { ga:'' });
    GH_UI.view = 'positions'; GH_UI.psub = 'structures'; GH_UI.pcard = '';          // (a page open from before: it opens again, at its top)
    showView('history');
    PS_UI.rv = rv;
    psOpen(x.id, x.m, { color:me });
    PS_UI.rv = rv;
    const b = document.getElementById('ps-rv');
    b.hidden = false;
    try{ b.focus({ preventScroll:true }); }catch(e){}
  }
  function hctBack(){
    const rv = PS_UI.rv;
    if(!rv) return;
    PS_UI.rv = null;
    // Game History as it was when the game was opened: its own Back, and the address, go there (drawn when it's next shown)
    Object.assign(GH_UI, rv.gh);
    PS_UI.back = rv.pback;
    if(rv.ga && rv.gh.view==='games' && !GH_FILTERS.ga) GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, { ga:rv.ga }));       // (Positions had dropped Analytics' drill-down key)
    ghSaveFilters();
    ghSyncHash();
    hvOpen(rv.game, rv.user, { at:rv.at, flip:rv.flip });
    hctShowBtn(rv.sel);
  }
  // back at the button a screen was left by: the keyboard on it, its structure on the screen (false: it isn't there)
  function hctShowBtn(sel){
    const el = document.querySelector(sel);
    if(!el || !el.getClientRects().length) return false;
    try{ el.focus({ preventScroll:true }); (el.closest('.hcs-it') || el).scrollIntoView({ block:'nearest' }); }catch(e){}
    return true;
  }
  // Practice: its typical position as your side, against the built-in Stockfish (px*); back to this game at this move
  function hctPlay(x, me, btn){
    const S = HV_STATE, c = psLib(x.id), was = btn.parentNode.querySelector('.px-note');
    if(!S || !c) return;
    if(was) was.remove();
    if(olBusy()){ pxNote(btn, 'Finish your game first.'); return; }
    const back = { game:S.game, user:S.username, at:hvNodeRef(S.cur), flip:S.flipped, sel:'#hcp-pawns button[data-k="'+btn.dataset.k+'"]' };
    const why = pxOpen({ fen:x.m ? psMirrorFen(c.fen) : c.fen, color:me, title:psName(x.id), meta:'A typical position of '+psThe(x.id), back });
    if(why) pxNote(btn, why); else hvRevealBoard(true);          // (the same screen: one column may be scrolled down to the list)
  }
  document.getElementById('hcp-pawns').addEventListener('click', (e)=>{
    const b = e.target.closest('button[data-a]'), li = b ? b.closest('.hcs-it') : null, S = HV_STATE;
    if(!li || !S) return;
    const x = hctList(S)[Number(li.dataset.i)], me = S.me || (S.flipped ? 'black' : 'white');
    if(!x || x.id!==li.dataset.id) return;
    if(b.dataset.a==='go'){ hvGoto(x.p); hvRevealBoard(); }
    else if(b.dataset.a==='page') hctPage(x, me, b.dataset.k);
    else hctPlay(x, me, b);
  });

  // ---- the cards around the board (Settings: Analysis board cards) ----
  // A card turned off is hidden and the others in its column take its room. Notes off goes the
  // way a puzzle's does (no card, no tab, no "Add this line to notes"); the engine keeps running
  // with its card off (L turns it on or off).
  const HV_CARD_EL = { head:'hv-head', comment:'hv-com-card', engine:'hv-engine', tabs:'hv-tabs' };
  function hvApplyCards(){
    Object.keys(HV_CARD_EL).forEach(k=> document.getElementById(HV_CARD_EL[k]).classList.toggle('hv-card-off', !hvPrefs.cards[k]));
    hvSyncTabs();       // the two tabbed cards: a tab for each card that's on (the tabs card itself never hides there)
    if(HV_STATE){
      hvModeUi();
      hvComCard();
      if(hvNotesOff() && hvTab==='notes') hvSetTab('moves', { silent:true });
      hvPlaceNotes();
      if(hvTabbed()) hvVisiblePanes().forEach(p=> hvFire(hvPaneLs, p));      // what each card shows now
      else {
        if(hvPaneShown(hvTab)) hvFire(hvPaneLs, hvTab);
        if(hvTab!=='notes' && hvPaneShown('notes')) hvFire(hvPaneLs, 'notes');
      }
      if(hvPaneShown('moves')) requestAnimationFrame(hvKeepInView);     // the move list was hidden or changed size: the current move back in view
    }
    hpfRender();
  }
  (function(){
    const row = document.getElementById('hvcards-row');
    const sync = ()=> row.querySelectorAll('.toggle').forEach(b=>{ const on = !!hvPrefs.cards[b.dataset.card]; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    row.addEventListener('click', (e)=>{
      const b = e.target.closest('.toggle');
      if(!b || HV_CARDS.indexOf(b.dataset.card) < 0) return;
      hvPrefs.cards[b.dataset.card] = !hvPrefs.cards[b.dataset.card];
      hvSavePrefs();
      sync();
      hvApplyCards();
    });
    sync();
  })();
  hvPlaceTabs();        // (here: the review pane is built, hrUI empties #hv-pane-review first)
  hvApplyCards();

  // ---- folding the left column's two cards (three columns; the arrows are hidden elsewhere) ----
  // A folded card keeps its first lines (the review: the players, the result, the game and its
  // opening; Notes: its title) and the other card takes the room at once (CSS). Kept on this device.
  // (the arrow's name stays put; aria-expanded says open or folded)
  const HV_FOLD = { head:['hv-head', 'hv-fold-head', 'Game review card', 'Fold to its first lines (Arcade Review takes the room)'],
    notes:['hv-notes-card', 'hv-fold-notes', 'Arcade Review card', 'Fold to its title (the game review takes the room)'] };          // (Repertoire Lab: "Notes", hvTabWords)
  function hvApplyFold(){
    Object.keys(HV_FOLD).forEach(k=>{
      const [id, bid, name, tip] = HV_FOLD[k], folded = !!hvPrefs.fold[k], b = document.getElementById(bid);
      document.getElementById(id).classList.toggle('hv-folded', folded);
      b.setAttribute('aria-expanded', folded ? 'false' : 'true');
      b.setAttribute('aria-label', name);
      b.title = folded ? 'Show all of it' : tip;
    });
    hpfRenderMarker();          // (the folded card's strip)
  }
  // Notes opens when it's folded and something is added to it, or its title is clicked
  function hvUnfoldNotes(){
    if(!hvPrefs.fold.notes || !hvMqWide.matches) return;
    hvPrefs.fold.notes = false;
    hvSavePrefs();
    hvApplyFold();
  }
  Object.keys(HV_FOLD).forEach(k=>{
    document.getElementById(HV_FOLD[k][1]).addEventListener('click', ()=>{
      hvPrefs.fold[k] = !hvPrefs.fold[k];
      hvSavePrefs();
      hvApplyFold();
      if(hvPrefs.fold[k]){ document.getElementById(HV_FOLD[k][0]).scrollTop = 0; if(k==='head') document.querySelectorAll('.hct-pane').forEach(p=>{ p.scrollTop = 0; }); }    // its first lines in view
    });
  });
  hvApplyFold();

  function hrRenderAll(){
    hrRenderPane();
    hrRenderGraph();
    hrRenderTabDot();
    hpfRender();
  }
  function hrRenderAcc(S, R){
    const box = hrUI.acc, P = S.game.players || {};
    box.textContent = '';
    hrTopFirst(S).forEach(c=>{
      const side = hvEl('div', 'hr-acc-side');
      const who = hvEl('div', 'hr-acc-who');
      who.appendChild(hvEl('span', 'hv-chip hv-chip-'+(c==='white' ? 'w' : 'b')));
      who.appendChild(hvEl('span', 'hr-acc-name', ghOppName(P[c] || {})));
      const v = R.acc ? R.acc[c] : null;
      const line = hvEl('div', 'hr-acc-line');
      line.append(hvEl('span', 'hr-acc-num', v==null || !Number.isFinite(v) ? '\u2014' : v.toFixed(1)), hvEl('span', 'hr-acc-lab', 'Accuracy'));
      side.append(who, line);
      const ca = hrCcAcc(S), cv = ca ? ca[c] : null, cct = typeof cv==='number' && Number.isFinite(cv) ? cv.toFixed(1) : '';
      if(cct) side.appendChild(hvEl('div', 'hr-acc-cc', 'Chess.com accuracy '+cct));
      side.setAttribute('aria-label', ghOppName(P[c] || {})+': accuracy '+(v==null ? 'not available' : v.toFixed(1))+(cct ? ', chess.com accuracy '+cct : ''));
      box.appendChild(side);
    });
  }
  // chess.com's accuracy of a chess.com game (never stored with CA's own reviews)
  function hrCcAcc(S){
    const g = S && S.game;
    return g && ccIsId(String(g.id || '')) && g.ccAcc && typeof g.ccAcc==='object' ? g.ccAcc : null;
  }
  // "Chess.com accuracy: WavyWorks 81.8 \u00b7 castle_long 65.7" at the top of the pane, before and after a review
  function hrRenderCc(S){
    const el = hrUI.cc, a = hrCcAcc(S);
    if(!el) return;
    const num = (x)=> typeof x==='number' && Number.isFinite(x) ? x.toFixed(1) : '\u2014';
    let t = '';
    if(a && (typeof a.white==='number' || typeof a.black==='number')){
      const P = S.game.players || {}, me = S.game._me==='black' ? 'black' : 'white', other = me==='white' ? 'black' : 'white';
      t = 'Chess.com accuracy: '+ghOppName(P[me] || {})+' '+num(a[me])+' \u00b7 '+ghOppName(P[other] || {})+' '+num(a[other]);
    }
    if(el.textContent!==t) el.textContent = t;
    el.hidden = !t;
  }
  function hrSym(b){
    const s = hvEl('span', 'hr-sym hr-sym-'+b.id, b.symbol);
    s.setAttribute('aria-hidden', 'true');
    return s;
  }
  function hrRenderCounts(S, R){
    const t = hrUI.counts, P = S.game.players || {};
    t.textContent = '';
    const order = hrTopFirst(S);
    const n = { white:{}, black:{} };
    R.b.forEach((id, i)=>{ if(id && S.main[i]){ const c = hrMoverOf(S, i); n[c][id] = (n[c][id] || 0) + 1; } });
    const thead = hvEl('thead'), hr = hvEl('tr');
    const th0 = hvEl('th', 'hr-th0'); th0.scope = 'col';
    th0.appendChild(hvEl('span', 'hr-vh', 'Move type'));
    hr.appendChild(th0);
    order.forEach(c=>{
      const th = hvEl('th', 'hr-col'); th.scope = 'col';
      th.appendChild(hvEl('span', 'hv-chip hv-chip-'+(c==='white' ? 'w' : 'b')));
      th.appendChild(hvEl('span', 'hr-col-name', ghOppName(P[c] || {})));
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    const tbody = hvEl('tbody');
    HR_BADGES.forEach(b=>{
      if(b.own) return;          // Miss: yours only, never the engine's
      const tr = hvEl('tr');
      const th = hvEl('th', 'hr-cls'); th.scope = 'row';
      th.appendChild(hrSym(b));
      th.appendChild(hvEl('span', 'hr-cls-name', b.short));
      tr.appendChild(th);
      order.forEach(c=>{
        const td = hvEl('td', 'hr-num');
        const k = n[c][b.id] || 0;
        const btn = hvEl('button', 'hr-count', String(k));
        btn.type = 'button';
        btn.dataset.c = c; btn.dataset.id = b.id;
        btn.disabled = !k;
        btn.setAttribute('aria-label', k+' '+b.short.toLowerCase()+' by '+ghOppName(P[c] || {})+(k ? ': show the next one' : ''));
        td.appendChild(btn);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    // the Game rating row, and what it is
    const tfoot = hvEl('tfoot'), gr = hvEl('tr', 'hr-gr'), gth = hvEl('th', 'hr-cls', 'Game rating'), nr = hvEl('tr', 'hr-gr-note'), nt = ibWords(hvEl('td', ''), [['An estimate', 0], [' from the average centipawn loss in this review', 1], ['. One game can be off by about 400.', 0], [' Not chess.com\u2019s number.', 1]]);
    tfoot.dataset.info = 'Game rating';
    gth.scope = 'row';
    gr.appendChild(gth);
    order.forEach(c=>{
      const g = hrGameRating(S, R, c), td = hvEl('td', 'hr-num hr-gr-n', g ? String(g.rating) : '\u2014');
      if(g){
        td.title = 'Average loss '+Math.round(g.acpl)+' centipawns over '+g.n+' moves';
        td.setAttribute('aria-label', ghOppName(P[c] || {})+': game rating about '+g.rating+', from an average loss of '+Math.round(g.acpl)+' centipawns over '+g.n+' moves');
      } else td.setAttribute('aria-label', ghOppName(P[c] || {})+': no game rating, too few moves');
      gr.appendChild(td);
    });
    nt.colSpan = 3;
    nr.appendChild(nt);
    tfoot.append(gr, nr);
    t.append(thead, tbody, tfoot);
  }
  // That player's next move of that kind after the shown one, cycling.
  function hrJump(color, id){
    const S = HV_STATE, R = S && S.review;
    if(!R) return;
    const plies = [];
    R.b.forEach((x, i)=>{ if(x===id && S.main[i] && hrMoverOf(S, i)===color) plies.push(i+1); });
    if(!plies.length) return;
    const base = hvBranchBase(S.cur) || S.root;
    const at = S.cur.main ? base.ply : base.ply - 0.5;
    const p = plies.find(x=> x > at) || plies[0];
    hvGoNode(S.main[p-1]);
    hvRevealBoard();
  }
  function hrRenderTabDot(){
    const tab = document.getElementById('hv-tab-review');
    if(!tab) return;
    let dot = tab.querySelector('.hr-tabdot');
    if(!dot){ dot = hvEl('span', 'hr-tabdot'); dot.setAttribute('aria-hidden', 'true'); tab.appendChild(dot); }
    const job = hrJob && HV_STATE && hrJob.S===HV_STATE ? hrJob : null;
    dot.hidden = !job || hvPaneShown('review');
    if(job){
      const p = job.total ? Math.round(job.done / job.total * 100) : 0;
      dot.style.setProperty('--hr-p', p+'%');
      tab.title = 'Game review running: '+p+'% done';
    } else tab.title = hvTabTitle('review');
  }

  // ---- the eval graph (#hr-graph) ----
  function hrScoreText(s){
    if(!s) return 'no evaluation';
    if(s.type==='mate') return (s.value > 0 ? 'White' : 'Black')+' mates in '+Math.abs(s.value);
    if(Math.abs(s.value) <= 25) return 'Equal';
    return (s.value > 0 ? 'White +' : 'Black +')+(Math.abs(s.value)/100).toFixed(1);
  }
  function hrSvgEl(tag, attrs){
    const e = document.createElementNS(HR_SVG_NS, tag);
    Object.keys(attrs).forEach(k=> e.setAttribute(k, attrs[k]));
    return e;
  }
  function hrRenderGraph(){
    const S = HV_STATE, svg = hrUI.svg;
    while(svg.firstChild) svg.removeChild(svg.firstChild);
    const R = S && S.review;
    if(!R || !R.ev || !R.ev.length || hrUI.gwrap.hidden) return;
    const N = S.main.length;
    const base = hvBranchBase(S.cur) || S.root;
    svg.setAttribute('aria-valuemax', String(N));
    svg.setAttribute('aria-valuenow', String(base.ply));
    svg.setAttribute('aria-valuetext', (base.ply ? 'Move '+base.ply+' ('+hvNodeLabel(base)+'), ' : 'Start, ')+hrScoreText(R.ev[base.ply]));
    const r = svg.getBoundingClientRect(), w = r.width, h = r.height;
    if(w < 10 || h < 10) return;          // not on screen: drawn when its pane shows
    svg.setAttribute('viewBox', '0 0 '+w+' '+h);
    const X = (i)=> N ? i * w / N : 0;
    const Y = (s)=> h - (s ? hvEvalPct(s) : 50) / 100 * h;
    const pts = [];
    for(let i = 0; i <= N; i++){ const s = R.ev[i]; if(!s) break; pts.push([X(i), Y(s)]); }
    if(pts.length){
      let d = 'M0,'+h.toFixed(1);
      pts.forEach(p=>{ d += ' L'+p[0].toFixed(1)+','+p[1].toFixed(1); });
      d += ' L'+pts[pts.length-1][0].toFixed(1)+','+h.toFixed(1)+' Z';
      svg.appendChild(hrSvgEl('path', { d, 'class':'hr-area' }));
    }
    svg.appendChild(hrSvgEl('line', { x1:0, y1:h/2, x2:w, y2:h/2, 'class':'hr-mid' }));
    const cx = X(base.ply);
    svg.appendChild(hrSvgEl('line', { x1:cx, y1:0, x2:cx, y2:h, 'class':'hr-cursor-halo' }));
    svg.appendChild(hrSvgEl('line', { x1:cx, y1:0, x2:cx, y2:h, 'class':'hr-cursor'+(S.cur.main ? '' : ' is-var') }));
    (R.b || []).forEach((id, i)=>{
      if(id!=='inaccuracy' && id!=='mistake' && id!=='blunder') return;
      const s = R.ev[i+1];
      if(!s) return;
      svg.appendChild(hrSvgEl('circle', { cx:X(i+1), cy:Y(s), r:3.5, fill:HR_BY_ID[id].color, 'class':'hr-dot hr-dot-'+id, 'data-ply':i+1 }));
    });
  }
  (function(){
    const svg = hrUI.svg;
    let drag = false;
    const at = (e)=>{
      const S = HV_STATE;
      if(!S || !S.review) return;
      const r = svg.getBoundingClientRect(), N = S.main.length;
      if(!r.width) return;
      const p = Math.max(0, Math.min(N, Math.round((e.clientX - r.left) / r.width * N)));
      if(S.cur.main && S.cur.ply===p) return;
      hvGoto(p);
    };
    // A finger: a tap picks the move, a sideways slide scrubs, and an up or
    // down swipe scrolls the page (touch-action pan-y). A mouse picks on
    // press and scrubs while held.
    let tdown = null;
    svg.addEventListener('pointerdown', (e)=>{
      if(e.button!==0) return;
      if(e.pointerType!=='mouse'){ tdown = { id:e.pointerId, x:e.clientX, y:e.clientY }; return; }
      drag = true;
      try{ svg.setPointerCapture(e.pointerId); }catch(x){}
      try{ svg.focus({ preventScroll:true }); }catch(x){}
      e.preventDefault();
      at(e);
    });
    svg.addEventListener('pointermove', (e)=>{
      if(drag){ at(e); return; }
      const t = tdown;
      if(!t || e.pointerId!==t.id) return;
      const dx = e.clientX - t.x, dy = e.clientY - t.y;
      if(Math.abs(dx) >= 8 && Math.abs(dx) > Math.abs(dy)){
        tdown = null; drag = true;
        try{ svg.setPointerCapture(e.pointerId); }catch(x){}
        at(e);
      }
    });
    svg.addEventListener('pointerup', (e)=>{
      const t = tdown;
      tdown = null; drag = false;
      if(t && e.pointerId===t.id && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 10){ at(e); hvRevealBoard(); }
    });
    const end = ()=>{ drag = false; tdown = null; };
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('lostpointercapture', ()=>{ drag = false; });
    try{ new ResizeObserver(()=>{ if(HV_STATE) hrRenderGraph(); }).observe(svg); }catch(e){}
  })();

  // ---- the opening explorer (#hv-pane-explorer) ----
  const HX_HOST = 'https://explorer.lichess.org';
  const HX_UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
  let hxBackoffUntil = 0;              // Lichess's explorer asked to slow down (its own limiter: not spBackoffUntil)
  const HX_CACHE = new Map();          // 'masters|fen4' -> { ok, data } | { err:'401'|'429'|'net', tok }
  let hxTimer = 0, hxBackoffT = 0, hxBusy = false, hxCtl = null;
  // The one place the explorer is called: only https://explorer.lichess.org,
  // with the user's own token as Bearer, a 15 s limit.
  function hxFetch(url){
    let u;
    try{ u = new URL(String(url)); }catch(e){ throw new Error('explorer: not a URL'); }
    if(u.origin!==HX_HOST) throw new Error('explorer: only '+HX_HOST+' is allowed');
    const tok = getLichessToken();
    if(!tok) throw new Error('explorer: no Lichess token');
    const ctl = new AbortController();
    hxCtl = ctl;
    const t = setTimeout(()=> ctl.abort(), 15000);
    return fetch(u.href, { headers:{ Authorization:'Bearer '+tok }, signal:ctl.signal, credentials:'omit' })
      .finally(()=>{ clearTimeout(t); if(hxCtl===ctl) hxCtl = null; });
  }
  function hxUrl(db, fen){
    const enc = encodeURIComponent(fen);
    return db==='masters'
      ? HX_HOST+'/masters?fen='+enc+'&moves=12&topGames=0'
      : HX_HOST+'/lichess?variant=standard&fen='+enc+'&moves=12&topGames=0&recentGames=0&speeds=blitz,rapid,classical&ratings=1200,1400,1600,1800,2000,2200,2500';
  }
  function hxTokSig(){ const t = getLichessToken(); return t ? gnFnv(t) : ''; }
  function hxPut(key, entry){
    HX_CACHE.delete(key);
    HX_CACHE.set(key, entry);
    while(HX_CACHE.size > 400) HX_CACHE.delete(HX_CACHE.keys().next().value);
  }
  function hxGet(key){
    const c = HX_CACHE.get(key);
    if(!c) return null;
    if(c.err==='401' && c.tok!==hxTokSig()){ HX_CACHE.delete(key); return null; }   // a new token gets a new try
    if(c.err==='429' && Date.now() >= hxBackoffUntil){ HX_CACHE.delete(key); return null; }
    return c;
  }
  // Castling as the king taking its own rook (e1h1), as Lichess writes it,
  // becomes the king's two-square move this board plays.
  function hxNormUci(state, uci){
    const from = pzAlgToIdx(uci.slice(0, 2)), to = pzAlgToIdx(uci.slice(2, 4));
    const p = state.board[from], q = state.board[to];
    if(p && p.type==='k' && q && q.type==='r' && q.color===p.color && Math.floor(from/8)===Math.floor(to/8)){
      return uci.slice(0, 2)+idxToAlg(rcIdx(Math.floor(from/8), to%8 > from%8 ? 6 : 2));
    }
    return uci;
  }
  // Only what the table shows: counts as whole numbers, moves that are
  // legal here (SAN written by this board), the opening's name.
  function hxClean(j, state){
    const num = (v)=>{ const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
    const o = j && typeof j==='object' ? j : {};
    const out = { white:num(o.white), draws:num(o.draws), black:num(o.black), opening:null, moves:[] };
    if(o.opening && typeof o.opening==='object' && typeof o.opening.name==='string' && o.opening.name.trim()){
      out.opening = { eco: typeof o.opening.eco==='string' ? o.opening.eco.slice(0, 8) : '', name: o.opening.name.slice(0, 160) };
    }
    const seen = new Set();
    (Array.isArray(o.moves) ? o.moves : []).slice(0, 30).forEach(m=>{
      if(!m || typeof m.uci!=='string' || !HX_UCI_RE.test(m.uci)) return;
      const uci = hxNormUci(state, m.uci);
      if(!HX_UCI_RE.test(uci) || seen.has(uci)) return;
      let r;
      try{ r = pzApplyUCI(state, uci); }catch(e){ return; }
      seen.add(uci);
      out.moves.push({ uci, san: pzMoveToSAN(state, r.move, r.next), white:num(m.white), draws:num(m.draws), black:num(m.black) });
    });
    return out;
  }
  const hxUI = (function(){
    const pane = document.getElementById('hv-pane-explorer');
    const head = hvEl('div', 'hx-head');
    const trow = hvEl('div', 'hx-title-row');
    const title = hvEl('h2', 'hx-title', 'Opening explorer');
    const total = hvEl('span', 'hx-total'); total.id = 'hx-total';
    trow.append(title, total);
    const seg = hvEl('div', 'toggle-row hx-seg'); seg.id = 'hx-db';
    seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Games from');
    [['masters', 'Masters'], ['lichess', 'Lichess players']].forEach(([db, label])=>{
      const b = hvEl('button', 'toggle', label);
      b.type = 'button'; b.dataset.db = db; b.id = 'hx-db-'+db;
      seg.appendChild(b);
    });
    const opening = hvEl('div', 'hx-opening'); opening.id = 'hx-opening';
    head.append(trow, seg, opening);
    const body = hvEl('div', 'hx-body'); body.id = 'hx-body';
    pane.textContent = '';
    pane.append(head, body);
    seg.addEventListener('click', (e)=>{
      const b = e.target.closest('.toggle[data-db]');
      if(!b || hvPrefs.exDb===b.dataset.db) return;
      hvPrefs.exDb = b.dataset.db;
      hvSavePrefs();
      hxUpdate(true);
    });
    body.addEventListener('click', (e)=>{
      const retry = e.target.closest('.hx-retry');
      if(retry){ if(HV_STATE) HX_CACHE.delete(hvPrefs.exDb+'|'+HV_STATE.cur.fen4); hxUpdate(true); return; }
      const tr = e.target.closest('tr.hx-row[data-uci]');
      if(!tr || !HV_STATE || tr.dataset.fen4!==HV_STATE.cur.fen4) return;
      const n = hvPlay(HV_STATE.cur, tr.dataset.uci);
      if(n){ hvGoNode(n, { sound:true }); hvRevealBoard(); }
    });
    return { pane, total, seg, opening, body };
  })();
  function hxRenderHead(data){
    const U = hxUI, db = hvPrefs.exDb;
    U.seg.querySelectorAll('.toggle[data-db]').forEach(b=>{
      const on = b.dataset.db===db;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const op = data && data.opening;
    U.opening.textContent = op ? (op.eco ? op.eco+' \u00b7 ' : '')+op.name : '';
    U.opening.hidden = !op;
    const tot = data ? data.white + data.draws + data.black : 0;
    U.total.textContent = data && tot ? tot.toLocaleString()+' game'+(tot===1 ? '' : 's') : '';
  }
  function hxMsg(text, retry){
    const b = hxUI.body;
    b.textContent = '';
    const p = hvEl('p', 'hx-msg', text);
    b.appendChild(p);
    if(retry){
      const r = hvEl('button', 'hr-link hx-retry', 'Try again');
      r.type = 'button';
      b.appendChild(r);
    }
    hxRenderHead(null);
  }
  function hxTableHead(){
    const thead = hvEl('thead'), tr = hvEl('tr');
    [['Move', 'hx-c-mv'], ['Games', 'hx-c-n num'], ['%', 'hx-c-p num'], ['White / Draw / Black', 'hx-c-bar']].forEach(([t, c])=>{
      const th = hvEl('th', c, t); th.scope = 'col'; tr.appendChild(th);
    });
    thead.appendChild(tr);
    return thead;
  }
  function hxSkeleton(){
    const b = hxUI.body;
    if(b.querySelector('.hx-skel')) return;
    const keep = b.offsetHeight;
    b.textContent = '';
    const t = hvEl('table', 'hx-table hx-skel');
    t.setAttribute('aria-busy', 'true');
    t.appendChild(hxTableHead());
    const tb = hvEl('tbody');
    for(let i = 0; i < 6; i++){
      const tr = hvEl('tr');
      for(let k = 0; k < 4; k++){ const td = hvEl('td'); td.appendChild(hvEl('span', 'hx-ph')); tr.appendChild(td); }
      tb.appendChild(tr);
    }
    t.appendChild(tb);
    b.appendChild(t);
    if(keep > b.offsetHeight) b.style.minHeight = keep+'px';
    hxRenderHead(null);
  }
  function hxPctText(p){ return Math.round(p)+'%'; }
  function hxRenderTable(node, db, data){
    const b = hxUI.body;
    b.textContent = '';
    b.style.minHeight = '';
    hxRenderHead(data);
    if(!data.moves.length){
      b.appendChild(hvEl('p', 'hx-msg', db==='masters' ? 'No master games from this position.' : 'No Lichess games from this position.'));
      return;
    }
    const total = (data.white + data.draws + data.black) || data.moves.reduce((s, m)=> s + m.white + m.draws + m.black, 0) || 1;
    const game = node.main && node.children[0] && node.children[0].main ? node.children[0].uci : null;
    const t = hvEl('table', 'hx-table');
    t.appendChild(hxTableHead());
    const tb = hvEl('tbody');
    data.moves.forEach(m=>{
      const n = m.white + m.draws + m.black;
      const tr = hvEl('tr', 'hx-row');
      tr.dataset.uci = m.uci; tr.dataset.fen4 = node.fen4;
      const tdm = hvEl('td', 'hx-c-mv');
      const mb = hvEl('button', 'hx-mv', m.san);
      mb.type = 'button';
      mb.setAttribute('aria-label', 'Play '+m.san+': '+n.toLocaleString()+' games'+(m.uci===game ? ', the game move' : ''));
      tdm.appendChild(mb);
      if(m.uci===game){ const tag = hvEl('span', 'hx-tag', 'Game'); tag.title = 'The move played in this game'; tdm.appendChild(tag); }
      tr.appendChild(tdm);
      tr.appendChild(hvEl('td', 'hx-c-n num', n.toLocaleString()));
      tr.appendChild(hvEl('td', 'hx-c-p num', hxPctText(n / total * 100)));
      const tdb = hvEl('td', 'hx-c-bar');
      const bar = hvEl('div', 'hx-bar');
      const parts = [['w', m.white, 'White wins'], ['d', m.draws, 'Draws'], ['b', m.black, 'Black wins']];
      const lab = [];
      parts.forEach(([k, v, name])=>{
        const p = n ? v / n * 100 : 0;
        if(!p) return;
        const s = hvEl('span', 'hx-'+k, p >= 18 ? hxPctText(p) : '');
        s.style.width = p+'%';
        bar.appendChild(s);
        lab.push(name+' '+hxPctText(p));
      });
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', lab.join(', ') || 'No results');
      tdb.appendChild(bar);
      tr.appendChild(tdb);
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    b.appendChild(t);
  }
  function hxRenderEntry(node, db, c){
    if(c.ok) return hxRenderTable(node, db, c.data);
    if(c.err==='401') return hxMsg('Lichess didn\u2019t accept your token for the explorer. Check it in Settings.');
    if(c.err==='429') return hxMsg('Lichess asked to slow down. Try again in a minute.');
    return hxMsg('Couldn\u2019t reach the Lichess explorer.', true);
  }
  function hxArmBackoff(){
    clearTimeout(hxBackoffT);
    const ms = hxBackoffUntil - Date.now();
    if(ms > 0) hxBackoffT = setTimeout(()=> hxUpdate(true), ms + 50);
  }
  // Called on every node change (debounced 450 ms), when the pane shows and
  // when the database changes. Nothing is asked while the pane is hidden.
  function hxUpdate(soon){
    clearTimeout(hxTimer);
    const S = HV_STATE;
    if(!S) return;
    if(!S.std){ hxMsg('The opening explorer works for standard chess games only.'); return; }
    if(!hvPaneShown('explorer')){ hxRenderHead(null); return; }
    const node = S.cur, db = hvPrefs.exDb, key = db+'|'+node.fen4;
    const c = hxGet(key);
    if(c){ hxRenderEntry(node, db, c); return; }
    if(!getLichessToken()){ hxMsg('The explorer needs your Lichess account: connect it in Settings.'); return; }
    if(Date.now() < hxBackoffUntil){ hxMsg('Lichess asked to slow down. Try again in a minute.'); hxArmBackoff(); return; }
    hxSkeleton();
    hxTimer = setTimeout(()=> hxRequest(node, db), soon ? 0 : 450);
  }
  function hxRequest(node, db){
    const S = HV_STATE;
    if(!S || S.cur!==node || hvPrefs.exDb!==db || !hvPaneShown('explorer')) return;
    if(hxBusy){ hxBusy = 'again'; return; }       // one at a time: the newest position goes next
    const key = db+'|'+node.fen4;
    if(hxGet(key) || Date.now() < hxBackoffUntil){ hxUpdate(true); return; }
    let p;
    try{ p = hxFetch(hxUrl(db, node.fen)); }
    catch(e){ hxUpdate(true); return; }
    hxBusy = true;
    p.then((res)=>{
      if(res.status===401) return { err:'401', tok:hxTokSig() };
      if(res.status===429){ hxBackoffUntil = Math.max(hxBackoffUntil, Date.now() + 60000); return { err:'429' }; }
      if(!res.ok) return { err:'net' };
      return res.json().then((j)=> ({ ok:true, data:hxClean(j, node.state) }));
    }).catch(()=> ({ err:'net' })).then((entry)=>{
      hxBusy = false;
      if(entry.err==='net' && !HV_STATE) return;     // left the review: an aborted request isn't an answer
      hxPut(key, entry);
      if(HV_STATE) hxUpdate(true);
    });
  }
  function hxReset(){
    clearTimeout(hxTimer);
    hxUI.body.textContent = '';
    hxUI.body.style.minHeight = '';
    hxRenderHead(null);
  }
  function hxLeave(){
    clearTimeout(hxTimer);
    clearTimeout(hxBackoffT);
    if(hxCtl){ try{ hxCtl.abort(); }catch(e){} }
  }
  /* ---- end of the game review + explorer block ---- */

