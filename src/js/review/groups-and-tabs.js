  // ---- a game's Groups (the header's Groups button): in or out of each of your groups, or a new
  // one from this game (gpNewDialog: its name, this game, the position on the board if you like) ----
  function hvGroupsMenu(btn){
    const S = HV_STATE;
    if(!S || S.game._puzzle || S.game._practice || S.game._model) return;
    gpMenu(btn, S.game, hvGroupFrom);
  }
  // A game's groups, from the board's Groups button or a Game History row's: a tick beside the
  // groups it's in (a click puts it in or takes it out), a new group with it, all your groups.
  // newFrom gives the new group's start (gpNewDialog); after: called when the menu closes.
  function gpMenu(btn, game, newFrom, after){
    if(hvMenu && hvMenu.kind==='groups' && hvMenu.opener===btn){ hvMenuClose(true); return; }
    hvMenuClose();
    const S = { game };
    const el = hvEl('div', 'hv-pop hv-groups-pop');
    el.id = 'hv-groups-pop';
    el.setAttribute('role', 'menu');
    el.setAttribute('aria-label', 'Groups');
    const item = (label, fn, cls, checked)=>{
      const b = hvEl('button', 'hv-pop-item'+(cls ? ' '+cls : ''), label);
      b.type = 'button';
      if(checked==null) b.setAttribute('role', 'menuitem');
      else { b.setAttribute('role', 'menuitemcheckbox'); b.setAttribute('aria-checked', checked ? 'true' : 'false'); }
      b.addEventListener('click', (e)=>{ e.stopPropagation(); fn(b); });
      el.appendChild(b);
      return b;
    };
    const groups = gpAll();
    if(groups.length) el.appendChild(hvEl('div', 'hv-pop-head', 'This game is in'));
    groups.forEach(G=> item(G.name, (b)=>{
      gpToggle(G, S.game);
      const on = gpIn(gpGet(G.id) || G, S.game);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    }, 'hv-pop-group', gpIn(G, S.game)));
    if(groups.length) el.appendChild(hvEl('div', 'hv-pop-sep'));
    item('New group with this game\u2026', ()=>{ hvMenuClose(); gpNewDialog(newFrom()); }, 'hv-pop-gnew');
    if(groups.length) item('See your groups', ()=>{ hvMenuClose(); if(currentView!=='history') showView('history'); ghgOpen(''); }, 'hv-pop-gall');
    document.body.appendChild(el);
    const r = btn.getBoundingClientRect();
    el.style.position = 'fixed';
    el.style.left = Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8))+'px';
    const below = r.bottom + 4 + el.offsetHeight <= innerHeight - 8;
    el.style.top = (below ? r.bottom + 4 : Math.max(8, r.top - 4 - el.offsetHeight))+'px';
    btn.setAttribute('aria-expanded', 'true');
    const outside = (e)=>{ if(!el.contains(e.target) && !btn.contains(e.target)) hvMenuClose(); };
    const scrolled = ()=> hvMenuClose();          // it floats over the page: a scroll would leave it behind its button
    hvMenu = { el, node:null, opener:btn, outside, kind:'groups', onClose:()=>{ window.removeEventListener('scroll', scrolled); btn.setAttribute('aria-expanded', 'false'); if(after) after(); } };
    setTimeout(()=>{ if(hvMenu && hvMenu.el===el){ document.addEventListener('pointerdown', outside, true); window.addEventListener('scroll', scrolled, { passive:true }); } }, 0);
    el.addEventListener('keydown', (e)=>{
      const items = [...el.querySelectorAll('.hv-pop-item')];
      const i = items.indexOf(document.activeElement);
      if(e.key==='ArrowDown'){ e.preventDefault(); e.stopPropagation(); items[(i+1) % items.length].focus(); }
      else if(e.key==='ArrowUp'){ e.preventDefault(); e.stopPropagation(); items[(i-1+items.length) % items.length].focus(); }
      else if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); hvMenuClose(true); }
      else if(e.key==='Tab') hvMenuClose();
    });
    const first = el.querySelector('.hv-pop-item');
    if(first) try{ first.focus({ preventScroll:true }); }catch(e){}
  }
  // the new group's start from the board: its suggested name (the move shown, "vs ..." when it's
  // the other side's), this game, and the position if you like
  function hvGroupFrom(){
    const S = HV_STATE, n = S.cur, sans = [];
    for(let x = n; x && x.parent; x = x.parent) sans.unshift(x.san);
    const label = n.parent ? hvNodeLabel(n) : '';
    const mover = n.parent ? (((n.ply + (n.off || 0)) % 2===1) ? 'white' : 'black') : null;
    const suggest = !label ? '' : (S.me && mover && mover!==S.me ? 'vs '+label : label);
    return { suggest, fen:n.parent ? n.fen : '', line:sans.join(' '), flip:!!S.flipped, label, game:String(S.game.id) };
  }
  document.getElementById('hv-groups').addEventListener('click', (e)=> hvGroupsMenu(e.currentTarget));
  document.getElementById('hv-fav').addEventListener('click', ()=>{ const g = fvRevGame(); if(g && !pxPlaying()) fvSet(g, !fvIs(g.id), 'review'); });
  document.getElementById('hv-why').addEventListener('click', (e)=> fnRevOpen(e.currentTarget));

  function hvPromote(node){
    const p = node.parent;
    if(!p || p.main) return;
    const i = p.children.indexOf(node);
    if(i<=0) return;
    p.children.splice(i, 1);
    p.children.unshift(node);
    hvGoldUp(HV_STATE);
    hvRenderMoveList();
    hvAnnSoon();
  }
  function hvDeleteFrom(node){
    const S = HV_STATE;
    if(!S || !node || node.main) return;
    const p = node.parent;
    let inside = false;
    (function drop(n){ if(n===S.cur) inside = true; S.nodes.delete(n.id); n.children.forEach(drop); })(node);
    p.children.splice(p.children.indexOf(node), 1);
    hvGoldUp(S);
    hvCalcAfterDelete(S);
    if(inside) hvGoNode(p); else { hvRenderMoveList(); if(CALC){ hvRenderControls(); hvCalcRender(); } }
    hvAnnSoon();
  }
  (function(){
    const list = document.getElementById('hv-movelist');
    let lp = null;        // a long press (touch) opens the menu, and the tap after it does nothing else
    list.addEventListener('click', (e)=>{
      if(!HV_STATE) return;
      if(lp && lp.fired){ lp = null; e.preventDefault(); e.stopPropagation(); return; }
      const mv = e.target.closest('.hv-com-mv');
      if(mv && mv._mv){ e.stopPropagation(); hvMvGo(mv._mv); return; }
      const cg = e.target.closest('.hv-com-go[data-node]');
      if(cg){ const n = HV_STATE.nodes.get(cg.dataset.node); if(n){ hvGoNode(n); hvRevealBoard(); } return; }
      const cf = e.target.closest('[data-ann]');
      if(cf){
        if(cf.dataset.ann==='ok'){ HV_STATE.annNote = ''; hvRenderMoveList(); return; }      // what didn't fit: read
        hvAnnResolve(cf.dataset.ann==='merge');
        return;
      }
      const mb = e.target.closest('.hv-var-menu');
      if(mb){
        e.stopPropagation();
        const n = HV_STATE.nodes.get(mb.dataset.node);
        if(hvMenu && hvMenu.node===n){ hvMenuClose(); return; }
        const r = mb.getBoundingClientRect();
        hvMenuOpen(n, mb, r.left, r.bottom, mb);
        return;
      }
      const cell = e.target.closest('.mv-san[data-node]');
      if(!cell) return;
      const n = HV_STATE.nodes.get(cell.dataset.node);
      if(n){ hvGoNode(n, { sound:true }); hvRevealBoard(); }
    });
    const HV_COM_SEL = '.mv-san[data-node], .hv-com[data-node], .hv-com-inline[data-node]';
    list.addEventListener('contextmenu', (e)=>{
      if(!HV_STATE) return;
      const cell = e.target.closest(HV_COM_SEL);
      const n = cell && HV_STATE.nodes.get(cell.dataset.node);
      if(!n || !n.parent || (n.main && !hvAnnId() && !HV_STATE.std)) return;
      e.preventDefault();
      hvMenuOpen(n, cell, e.clientX, e.clientY, cell);
    });
    list.addEventListener('dblclick', (e)=>{
      const cell = HV_STATE && e.target.closest('.hv-com[data-node], .hv-com-inline[data-node]');
      const n = cell && HV_STATE.nodes.get(cell.dataset.node);
      if(n && hvAnnId()){ e.preventDefault(); hvComEdit(n); }
    });
    list.addEventListener('pointerdown', (e)=>{
      if(e.pointerType!=='touch' || !HV_STATE) return;
      const cell = e.target.closest(HV_COM_SEL);
      if(!cell) return;
      const x = e.clientX, y = e.clientY;
      if(lp) clearTimeout(lp.t);
      lp = { x, y, fired:false, t:setTimeout(()=>{
        const n = HV_STATE && HV_STATE.nodes.get(cell.dataset.node);
        if(lp && n && n.parent && (!n.main || hvAnnId() || HV_STATE.std)){ lp.fired = true; hvMenuOpen(n, cell, x, y, cell); }
      }, 550) };
    });
    list.addEventListener('pointermove', (e)=>{ if(lp && !lp.fired && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10){ clearTimeout(lp.t); lp = null; } });
    list.addEventListener('pointercancel', ()=>{ if(lp){ clearTimeout(lp.t); lp = null; } });
    list.addEventListener('pointerup', ()=>{ if(lp && !lp.fired){ clearTimeout(lp.t); lp = null; } });
  })();

  // ---- tabs ----
  // three columns (CSS at 1440px): Notes is its own card under the header. Narrower (or a short
  // window) the side panels are two tabbed cards (hvPlaceTabs, 2026-11-02): Game review | Moves |
  // Notes, and Engine | Explorer. Notes is pinned (a card of its own) in the three columns only.
  const hvMqWide = window.matchMedia ? matchMedia('(min-width:1440px) and (min-height:561px)') : { matches:false };
  function hvTabbed(){ return !hvMqWide.matches; }
  // the shown tab: three columns, the tabs card's (Moves | Review | Explorer); else card 1's
  // (Game review | Moves | Notes), with card 2's in hvTab2 (Engine | Explorer). Each layout keeps its own.
  let hvTab = hvTabbed() ? hvPrefs.tab1 : (HV_TABS.indexOf(hvPrefs.tab)>=0 ? hvPrefs.tab : 'moves');
  let hvTab2 = hvPrefs.tab2;
  function hvPlaceNotes(){
    const pane = document.getElementById('hv-pane-notes');
    const host = document.getElementById(hvMqWide.matches ? 'hv-notes-card' : 'hv-tabs');
    if(pane.parentNode===host) return;
    const had = pane.contains(document.activeElement);
    host.appendChild(pane);
    if(had) try{ document.getElementById('hv-note').focus({ preventScroll:true }); }catch(e){}
  }
  const hvMqPhone = window.matchMedia ? matchMedia('(max-width:899.98px)') : { matches:false };
  function hvNotesPinned(){ return !!hvMqWide.matches; }
  // A puzzle on the board (pzaOpen) or a position played out (px*) has no Notes: its id isn't a game's.
  let hvTabAway = null;      // the tab a puzzle or a played-out position stood in for: hvOpen gives it back to the next game
  function hvNotesOff(){ return !!(HV_STATE && (HV_STATE.game._puzzle || HV_STATE.game._practice || HV_STATE.game._model || HV_STATE.game._trq)) || !hvPrefs.cards.notes; }      // a puzzle, played out, a master game, a Train it game made from its record (trOwnGame; stage 3 review fix-up, check-1), or Notes off in Settings
  // ---- the two tabbed cards (under three columns, 2026-11-02) ----
  // The same elements as the three columns' cards, moved (their ids and listeners kept): the header
  // goes to the top of the Review pane (the tab is "Game review"), the engine card into card 2's
  // Engine pane, the Explorer's tab and pane into card 2; card 1 goes under the Play it out card
  // (on top, where it was) and above the comment card. Each tab is there while what it shows is on
  // (Settings: Analysis board cards; a puzzle or a played-out position): the Game review tab holds the header (head) and the
  // review's results (tabs), Moves and Explorer are the tabs card's, Notes and Engine their own.
  const HV_TAB_KEYS = { review:'4', moves:'5', notes:'6', explorer:'7', similar:'8', engine:'E' };
  function hvTabName(t){ return t==='review' ? (hvTabbed() ? 'Game review' : 'Review') : t.charAt(0).toUpperCase()+t.slice(1); }
  function hvTabTitle(t){ return (t==='similar' ? 'Similar openings' : hvTabName(t))+' ('+HV_TAB_KEYS[t]+')'; }
  function hvResOff(){ return !hvPrefs.cards.tabs || !!(HV_STATE && HV_STATE.game._practice); }      // the review's results not in the Game review tab
  function hvTabOn(t){
    if(t==='review') return !!hvPrefs.cards.head || !hvResOff();
    if(t==='moves') return !!hvPrefs.cards.tabs;
    if(t==='notes') return !hvNotesOff();
    if(t==='engine') return !!hvPrefs.cards.engine && !pxPlaying();       // (while a position is played out: no engine, no explorer)
    if(t==='explorer') return !!hvPrefs.cards.tabs && !pxPlaying();
    if(t==='similar') return !!hvPrefs.cards.tabs && !pxPlaying() && !!RP;     // only with a repertoire to compare with
    return false;
  }
  // the tab a card shows: the one picked, or while that's off the first of its own that's on (null: none, the card hides)
  function hvShownTab(card){
    const set = card===2 ? HV_TABS2 : HV_TABS1, pick = card===2 ? hvTab2 : hvTab;
    if(set.indexOf(pick)>=0 && hvTabOn(pick)) return pick;      // (a card's own only: the three columns' Explorer isn't card 1's)
    return (card===2 ? HV_TABS2 : ['moves', 'review', 'notes']).find(hvTabOn) || null;
  }
  function hvPlaceTabs(){
    const t2 = hvTabbed(), $ = (id)=> document.getElementById(id);
    const v = $('view-play-history'), tabs = $('hv-tabs'), card2 = $('hv-card2'), head = $('hv-head'), eng = $('hv-engine'), rp = $('hv-pane-review');
    const tl1 = tabs.querySelector('.hv-tablist'), tl2 = $('hv-tablist2');
    const col = v.querySelector('.hv-sidecol-analysis'), rcol = v.querySelector('.hv-sidecol-review');
    if(t2!==(head.parentNode===rp)){
      const fa = document.activeElement, had = fa && [tabs, card2, head, eng].some(e=> e.contains(fa)) ? fa : null;
      if(t2){
        col.insertBefore(tabs, $('hv-calc').nextSibling);      // (under Play it out and the Capture Calculator)
        tl1.insertBefore($('hv-tab-review'), tl1.firstElementChild);
        rp.insertBefore(head, rp.firstChild);
        rp.insertBefore($('hct'), head);          // the card's own tabs, at the top of the Game review tab
        $('hv-pane-engine').appendChild(eng);
        tl2.appendChild($('hv-tab-explorer'));
        card2.appendChild($('hv-pane-explorer'));
        tl2.appendChild($('hv-tab-similar'));
        card2.appendChild($('hv-pane-similar'));
      } else {
        rcol.insertBefore(head, rcol.firstElementChild);
        head.querySelector('.hv-head-top').insertBefore($('hct'), $('hv-fold-head'));
        tl1.insertBefore($('hv-tab-review'), $('hv-tab-moves').nextSibling);
        tl1.insertBefore($('hv-tab-explorer'), $('hv-tab-review').nextSibling);
        tabs.insertBefore($('hv-pane-explorer'), rp.nextSibling);
        tl1.insertBefore($('hv-tab-similar'), $('hv-tab-explorer').nextSibling);
        tabs.insertBefore($('hv-pane-similar'), $('hv-pane-explorer').nextSibling);
        col.insertBefore(eng, card2);
        col.insertBefore(tabs, card2);
      }
      if(had && had.isConnected) try{ had.focus({ preventScroll:true }); }catch(e){}
    }
    v.classList.toggle('hv-tabbed', t2);
    tl1.setAttribute('aria-label', t2 ? 'Game review, moves and notes' : 'Analysis');
    $('hv-tab-review-name').textContent = hvTabName('review');
    Object.keys(HV_TAB_KEYS).forEach(t=>{ $('hv-tab-'+t).title = hvTabTitle(t); });
    hrRenderTabDot();       // (a review running: its progress is the tab's title)
  }
  // which tabs and cards show (tabbed), and which tab of each is selected; the three columns keep
  // their own (the tabs card off in Settings hides it there)
  function hvSyncTabs(){
    const t2 = hvTabbed(), tabs = document.getElementById('hv-tabs'), card2 = document.getElementById('hv-card2');
    tabs.classList.toggle('hv-card-off', !t2 && !hvPrefs.cards.tabs);
    HV_TABS1.concat(HV_TABS2).forEach(t=> document.getElementById('hv-tab-'+t).classList.toggle('hv-tab-gone', t2 && !hvTabOn(t)));
    // Similar is there only with a repertoire, in the three columns too; gone, its tab gives way to Moves
    if(!t2){
      document.getElementById('hv-tab-similar').classList.toggle('hv-tab-gone', !hvTabOn('similar'));
      if(hvTab==='similar' && !hvTabOn('similar') && HV_STATE) hvSetTab('moves');
    }
    tabs.classList.toggle('hv-tabs-none', t2 && !hvShownTab(1));
    card2.classList.toggle('hv-tabs-none', t2 && !hvShownTab(2));
    document.getElementById('hv-pane-review').classList.toggle('hv-res-off', t2 && hvResOff());
    hctSync();
    if(!t2) return;
    const a = hvShownTab(1), b = hvShownTab(2);
    [[HV_TABS1, a], [HV_TABS2, b]].forEach(([set, cur])=> set.forEach(t=>{
      const tab = document.getElementById('hv-tab-'+t), on = t===cur;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      tab.classList.toggle('active', on);
      document.getElementById('hv-pane-'+t).classList.toggle('active', on);
    }));
  }
  function hvVisiblePanes(){
    if(!HV_STATE || !hvViewActive()) return [];
    if(hvTabbed()){
      const v = [], a = hvShownTab(1);
      if(a && !(a==='review' && (hvResOff() || hctTab()!=='review'))) v.push(a);          // the Game review tab holding the header alone, or on another of its tabs: no review on screen
      const b = hvShownTab(2);
      if(b==='explorer' || b==='similar') v.push(b);
      return v;
    }
    const v = hvPrefs.cards.tabs ? [hvTab] : [];          // the tabs card turned off: none of its panes is on screen (the explorer asks nothing)
    // Notes pinned beside the active tab, or, with the tabs off, a card of its own (three columns)
    if(!hvNotesOff() && v.indexOf('notes') < 0 && (hvNotesPinned() || !hvPrefs.cards.tabs)) v.push('notes');
    return v;
  }
  function hvPaneShown(name){ return hvVisiblePanes().indexOf(name)>=0; }
  function hvSetTab(name, opts){
    if(hvTabbed()) return hvSetTabT(name, opts);
    if(HV_TABS.indexOf(name)<0) name = 'moves';
    if(name==='similar' && !hvTabOn('similar')) name = 'moves';
    const px = !!(HV_STATE && HV_STATE.game._practice);
    if(px && !pxTabOk(name)) name = 'moves';
    if(name==='notes' && hvNotesOff() && !(opts && opts.save)) hvTabAway = 'notes';
    if(name==='notes' && (hvNotesPinned() || hvNotesOff())) name = 'moves';
    if(opts && opts.save && !px) hvTabAway = null;      // a tab picked by hand is the one to keep
    const before = hvVisiblePanes();
    hvTab = name;
    HV_TABS.forEach(t=>{
      const tab = document.getElementById('hv-tab-'+t), pane = document.getElementById('hv-pane-'+t);
      const on = t===name;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      tab.classList.toggle('active', on);
      pane.classList.toggle('active', on);
    });
    if(opts && opts.save && !px){ hvPrefs.tab = name; hvSavePrefs(); }
    if(opts && opts.silent) return;
    if(opts && opts.focus) try{ document.getElementById('hv-tab-'+name).focus({ preventScroll:true }); }catch(e){}
    if(name==='moves') requestAnimationFrame(hvKeepInView);
    hvVisiblePanes().forEach(p=>{ if(before.indexOf(p)<0) hvFire(hvPaneLs, p); });
  }
  // the two tabbed cards: a tab of card 2 (Engine, Explorer) or card 1 (the rest)
  function hvSetTabT(name, opts){
    const px = !!(HV_STATE && HV_STATE.game._practice), two = HV_TABS2.indexOf(name)>=0;
    if(!two && HV_TABS1.indexOf(name)<0) name = 'moves';
    if(name==='similar' && !hvTabOn('similar')) name = 'engine';
    if(HV_TABS1.indexOf(hvTab)<0) hvTab = 'moves';       // a tab of the three columns' (the Explorer, given back by pxDrop): card 1 on Moves
    if(px && !two && name!=='moves' && name!=='review') name = 'moves';
    if(name==='notes' && hvNotesOff() && !(opts && opts.save)) hvTabAway = 'notes';
    if(name==='notes' && hvNotesOff()) name = 'moves';
    if(opts && opts.save && !px && !two) hvTabAway = null;      // a tab picked by hand is the one to keep
    const before = hvVisiblePanes();
    if(two) hvTab2 = name; else hvTab = name;
    hvSyncTabs();
    if(opts && opts.save && !px){ if(two) hvPrefs.tab2 = name; else hvPrefs.tab1 = name; hvSavePrefs(); }
    if(opts && opts.silent) return;
    if(opts && opts.focus) try{ document.getElementById('hv-tab-'+name).focus({ preventScroll:true }); }catch(e){}
    if(name==='moves') requestAnimationFrame(hvKeepInView);
    hvVisiblePanes().forEach(p=>{ if(before.indexOf(p)<0) hvFire(hvPaneLs, p); });
  }
  // the layout changed (three columns or not): the cards move, each layout's own tabs come back
  function hvTabsLayout(){
    const fa = document.activeElement, sl = window.getSelection ? getSelection() : null;
    const caret = fa && sl && sl.rangeCount && fa.contains(sl.anchorNode) ? [sl.anchorNode, sl.anchorOffset, sl.focusNode, sl.focusOffset] : null;
    hvPlaceNotes();
    hvPlaceTabs();
    const P = HV_STATE && HV_STATE.game._practice, own = hvTabbed() ? hvPrefs.tab1 : (HV_TABS.indexOf(hvPrefs.tab)>=0 ? hvPrefs.tab : 'moves');
    if(!P) hvTab = own;
    // a position played out keeps its tab where this layout has one (else Moves); the tab it stands in
    // for, which pxDrop gives back, is this layout's own
    else { if((hvTabbed() ? HV_TABS1 : HV_TABS).indexOf(hvTab)<0) hvTab = 'moves'; P.tabWas = own; }
    // what has the keys (a note being typed, the opening notes, an explorer move) stays on screen: its tab shows (not remembered)
    const fp = hvTabbed() && fa && fa.isConnected && fa.closest ? fa.closest('#hv-tabs > .hv-pane, #hv-card2 > .hv-pane') : null;
    if(fp){ const t = fp.id.slice(8); if(HV_TABS2.indexOf(t)>=0) hvTab2 = t; else if(HV_TABS1.indexOf(t)>=0) hvTab = t; }
    hvSyncTabs();
    hvSetTab(hvTab, { silent:true });
    // and keeps it: a card moved takes the focus away (its tab hidden a moment), the caret comes back where it was
    if(fa && fa!==document.body && fa.isConnected)
      try{ if(document.activeElement!==fa) fa.focus({ preventScroll:true }); if(caret && document.activeElement===fa) sl.setBaseAndExtent(caret[0], caret[1], caret[2], caret[3]); }catch(e){}
    if(!HV_STATE) return;
    hvVisiblePanes().forEach(p=> hvFire(hvPaneLs, p));
    if(hvPaneShown('moves')) requestAnimationFrame(hvKeepInView);
    hvRenderEngineNow();
  }
  (function(){
    // each tablist: a click picks a tab; Left / Right / Home / End move between the tabs it shows
    [document.querySelector('#hv-tabs .hv-tablist'), document.getElementById('hv-tablist2')].forEach(tl=>{
      tl.addEventListener('click', (e)=>{
        const t = e.target.closest('.hv-tab');
        if(t) hvSetTab(t.id.slice(7), { save:true });
      });
      tl.addEventListener('keydown', (e)=>{
        const t = e.target.closest('.hv-tab');
        if(!t || (e.key!=='ArrowLeft' && e.key!=='ArrowRight' && e.key!=='Home' && e.key!=='End')) return;
        e.preventDefault(); e.stopPropagation();
        const vis = Array.from(tl.querySelectorAll('.hv-tab')).filter(b=> b.getClientRects().length).map(b=> b.id.slice(7));
        let i = vis.indexOf(t.id.slice(7));
        if(i < 0 || !vis.length) return;
        if(e.key==='ArrowLeft') i = (i-1+vis.length) % vis.length;
        else if(e.key==='ArrowRight') i = (i+1) % vis.length;
        else i = e.key==='Home' ? 0 : vis.length-1;
        hvSetTab(vis[i], { save:true, focus:true });
      });
    });
    hvPlaceNotes();         // (the cards move once the review pane is built: hvPlaceTabs at hvApplyCards' first run)
    try{ hvMqWide.addEventListener('change', hvTabsLayout); }catch(e){ try{ hvMqWide.addListener(hvTabsLayout); }catch(e2){} }
    try{ hvMqPhone.addEventListener('change', ()=>{ if(HV_STATE) hvRenderEngineNow(); }); }catch(e){}
  })();

