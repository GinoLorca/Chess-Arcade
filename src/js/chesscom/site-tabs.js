  /* ---- Game History x chess.com (B): the site tabs, the setup card, the offer, the loading line ----
     Builder B of "chess.com games in Game History" (test-kits/chess-arcade/chesscom/SPEC.md, B).
     All (the default: both sites, newest first) | Lichess | Chess.com: ghBaseList(site) is the one
     merge point, and the list, its counts, facets and filters and the Openings view follow the tab.
     With no chess.com account, games or notes on this device, All is exactly the Lichess list (no
     site marks, Lichess's copy). The Lichess name is only used after the user asks for it. */
  var GH_MARKS = false;                  // ghRow: a site mark on each row (All, with chess.com in it)
  var ghCcT = 0, ghCcAt = 0, ghCcSig = '', ghCcSr = { want:'', at:0, t:0 }, ghCcAskedBlocked = false, ghCcAsking = false;
  function ghCcUp(){ return typeof CC==='object' && !!CC; }
  // chess.com games with a note on this device (listed from the note's summary when not loaded)
  function ghCcNoted(){
    if(typeof GN!=='object' || !GN || !GN.notes) return 0;
    let k = 0;
    Object.values(GN.notes).forEach(n=>{ if(n && (n.text || n.conflict) && n.g && ccIsId(n.id)) k++; });
    return k;
  }
  function ghCcActive(){ return ghCcUp() && (!!ccUser() || ccGames().length > 0 || ghCcNoted() > 0); }
  function ghMixed(){ return GH_UI.site==='all' && ghCcActive(); }
  // a quiet check (a later visit's newest month) isn't "on their way": the copy is all listed
  function ghCcBusy(){ if(!ghCcUp()) return false; const s = ccState(); return (s==='loading' && !ccProgress().quiet) || s==='checking'; }
  // the tab's games are still on their way (the count line stays empty, the Openings view waits)
  function ghTabBusy(){
    // no Lichess token: no Lichess games are on their way (ghLoadPage stops before it ever sets exhausted), 2026-11-21
    const li = !!getLichessToken() && (GH_STATE.loading || !GH_STATE.exhausted);
    if(GH_UI.site==='chesscom') return ghCcBusy();
    return ghMixed() ? li || ghCcBusy() : li;
  }
  // Settings opened at one field, for an empty state's Open Settings (the ccOpenSettings pattern, 2026-11-21): 'li' = the
  // Lichess Connection field with its token box focused, else an element id. Through the Settings button, so every
  // Settings line is brought up to date as when you press it.
  function ghOpenSettingsAt(f){
    const fab = document.getElementById('settings-fab');
    if(fab) fab.click();
    else { const ov = document.getElementById('settings-overlay'); if(ov) ov.classList.add('active'); }
    const inp = f==='li' ? document.getElementById('lichess-token-input') : null;
    const el = inp ? inp.closest('.field') : document.getElementById(f);
    if(el && el.scrollIntoView) el.scrollIntoView({ block:'start' });
    const t = inp || (el && el.querySelector('button, input'));
    if(t){ try{ t.focus({ preventScroll:true }); }catch(e){ t.focus(); } }
  }
  // the count line's "Filters search the N games loaded so far." while the tab's games are still coming
  function ghCountHintText(){
    const liMore = !GH_STATE.exhausted && GH_STATE.games.length > 0;
    const ccMore = ghCcUp() && !!ccUser() && !ccProgress().final;
    const ln = GH_STATE.humans || 0, cn = GH_STATE.ccHumans || 0, g = (n)=> n===1 ? ' game' : ' games';
    if(GH_UI.site==='chesscom') return ccMore ? 'Filters search the '+cn.toLocaleString('en-US')+' chess.com'+g(cn)+' loaded so far.' : '';
    if(GH_UI.site==='lichess' || !ghMixed()) return liMore ? 'Filters search the '+ln.toLocaleString('en-US')+g(ln)+' loaded so far.' : '';
    if(!liMore && !ccMore) return '';
    return 'Filters search the '+ln.toLocaleString('en-US')+' Lichess'+g(ln)+' and '+cn.toLocaleString('en-US')+' chess.com'+g(cn)+' loaded so far.';
  }
  // the chess.com part of a tab: the account's games against people (newest first), plus noted
  // games that aren't loaded, from their summaries, when "Has notes" is on or chess.com can't list them
  function ghCcBase(){
    if(!ghCcUp()){ GH_STATE.ccHumans = 0; return []; }
    const out = ccGames().filter(g=> !ghVsComputer(g));
    GH_STATE.ccHumans = out.length;
    const st = ccState();
    const off = !ccUser() || st==='offline' || st==='blocked' || (st==='error' && !out.length);
    const fav = !!GH_FILTERS.fav && fvOn();
    if(typeof GN==='object' && GN && GN.notes && (GH_FILTERS.notes || GH_FILTERS.gold || fav || off)){
      let added = false;
      Object.values(GN.notes).forEach(n=>{
        if(!n || !(n.text || n.conflict) || !n.g || gnIsFn(n.id)) return;
        if(gnIsAn(n.id)){ const gid = n.id.slice(3); if(!ccIsId(gid) || ccHas(gid) || gnListed(gid) || (!n.conflict && !gnHasAnn(gid) && !gnClampOf(gid).length) || out.some(x=> x.id===gid)) return; n = Object.assign({}, n, { id:gid }); }      // your analysis on a game not loaded, as on Lichess (2026-11-24)
        else if(gnIsFv(n.id)){ const gid = n.id.slice(3); if(!fav || !ccIsId(gid) || ccHas(gid) || gnListed(gid) || out.some(x=> x.id===gid)) return; n = Object.assign({}, n, { id:gid }); }      // a favorite not loaded, with Favorites on (2026-12-06)
        if(!ccIsId(n.id) || ccHas(n.id)) return;
        let g = null;
        try{ g = ghGameFromSummary(n); }catch(e){ g = null; }
        if(!g || ghVsComputer(g)) return;
        out.push(g);
        added = true;
      });
      if(added) out.sort((a, b)=> (Number(b.createdAt)||0) - (Number(a.createdAt)||0));
    }
    return out;
  }
  // two lists, each newest first -> one, newest first (a tie: Lichess first)
  function ghMergeSites(a, b){
    const out = [];
    let i = 0, j = 0;
    while(i < a.length && j < b.length) out.push((Number(a[i].createdAt) || 0) >= (Number(b[j].createdAt) || 0) ? a[i++] : b[j++]);
    while(i < a.length) out.push(a[i++]);
    while(j < b.length) out.push(b[j++]);
    return out;
  }
  // B.1: a tab, not a filter (Clear filters keeps it); kept with the filters and in the #history link
  function ghSetSite(s){
    s = s==='lichess' || s==='chesscom' ? s : 'all';
    if(s===GH_UI.site) return;
    GH_UI.site = s;
    GH_STATE.shown = GH_WINDOW;
    ghSaveFilters();
    ghSyncHash();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
    if(ghoOn()) rpQueue();
  }
  function ghSyncSites(){
    const bar = document.getElementById('gh-site');
    if(!bar) return;
    const li = GH_STATE.humans || 0, cc = GH_STATE.ccHumans || 0, n = { all:li + cc, lichess:li, chesscom:cc };
    const tid = 'gh-site-'+GH_UI.site;          // the list and the Openings view are the selected tab's panel
    ['history-list', 'gho', 'ct', 'tt', 'ga', 'gz'].forEach(id=>{ const p = document.getElementById(id); if(p && p.getAttribute('aria-labelledby')!==tid) p.setAttribute('aria-labelledby', tid); });
    bar.querySelectorAll('.gh-site-tab').forEach(b=>{
      const on = b.dataset.site===GH_UI.site;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      const c = b.querySelector('.gh-site-n'), k = n[b.dataset.site] || 0, t = k ? k.toLocaleString('en-US') : '';
      if(c && c.textContent!==t) c.textContent = t;
    });
  }
  // the line under the title, per tab (Lichess's own line is GH_STATE.sub)
  function ghShowSub(){
    const el = document.getElementById('history-subtitle');
    if(!el) return;
    if(GH_STATE.sub==null) GH_STATE.sub = el.textContent;
    let t = GH_STATE.sub;
    const up = ghCcUp(), cu = up ? ccUser() : '', cn = cu ? ccName() : '';
    if(GH_UI.site==='chesscom'){
      // blocked with nothing to list: the setup card under the tabs says where chess.com works (once)
      t = up && ccState()==='blocked' && !ccGames().length ? (cu ? 'Chess.com games for '+cn+'.' : 'Your public chess.com games.')
        : cu ? 'Chess.com games for '+cn+', newest first.' : 'Add your chess.com games to see them here.';
    } else if(GH_UI.site==='all' && cu){
      const ln = String(GH_STATE.username || '');
      if(!getLichessToken()) t = 'Chess.com games for '+cn+', newest first. Connect Lichess in Settings to add your Lichess games.';
      else if(ln && GH_STATE.games.length) t = ln.toLowerCase()===cu ? 'Games for '+cn+' on Lichess and chess.com, newest first.'
        : 'Lichess games for '+ln+' and chess.com games for '+cn+', newest first.';
    }
    if(el.textContent!==t) el.textContent = t;
  }
  function ghCcBtn(b, label, busy){
    if(b.textContent!==label) b.textContent = label;
    if(busy) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
  }
  // the Chess.com tab's setup card and All's offer (B.4); true = the card is all the tab shows
  function ghCcPanel(base){
    ghCcProgress();
    const setup = document.getElementById('cc-setup'), offer = document.getElementById('cc-offer');
    if(!setup || !offer) return false;
    const $ = (id)=> document.getElementById(id);
    const up = ghCcUp(), site = GH_UI.site, st = up ? ccState() : 'off', cu = up ? ccUser() : '';
    const blocked = st==='blocked', checking = st==='checking', li = up ? ccLiName() : '';
    // a Lichess token whose account is still being read: which one-click to offer isn't known yet,
    // so neither is shown (no "Add your chess.com username" that turns into another link under the pointer)
    const liPending = up && !li && !checking && !!getLichessToken() && !GH_STATE.username && !GH_STATE.error && (GH_STATE.loading || ghVerifying);
    const who = checking ? String((CC && CC.checking) || li) : li;
    const m = up && !checking && !cu ? ccMessage() : { text:'', kind:'' };
    const showSetup = site==='chesscom' && up && (!cu || (blocked && !ccGames().length));
    setup.hidden = !showSetup;
    if(showSetup){
      $('cc-setup-h').hidden = blocked; $('cc-setup-p').hidden = blocked; $('cc-setup-acts').hidden = blocked || liPending;
      const one = $('cc-use-li');
      one.hidden = !li && !checking;
      ghCcBtn(one, checking ? 'Checking '+who+'\u2026' : 'Show chess.com games for '+li, checking);
      $('cc-other').hidden = !li && !checking;
      $('cc-add').hidden = !!li || checking;
      const sm = $('cc-setup-msg'), smt = blocked ? CC_MSG.blocked : m.text;
      if(sm.textContent!==smt) sm.textContent = smt;
      sm.classList.toggle('is-error', !blocked && m.kind==='error');
      const k = blocked ? 0 : ghCcNoted(), nt = k ? 'Your notes on '+ghoN(k, 'chess.com game')+' are kept on this device.' : '';
      if($('cc-setup-notes').textContent!==nt) $('cc-setup-notes').textContent = nt;
    }
    // blocked (the hosted copy): the offer stays only to answer a one-click asked from it, with the reason
    const showOffer = site==='all' && up && !cu && (!blocked || ghCcAskedBlocked || ghCcAsking) && !liPending && !ccOfferHidden();
    const had = !!document.activeElement && offer.contains(document.activeElement) ? document.activeElement : null;
    offer.hidden = !showOffer;
    if(showOffer){
      const one = $('cc-offer-li');
      one.hidden = blocked || (!li && !checking);
      ghCcBtn(one, checking ? 'Checking '+who+'\u2026' : 'Show chess.com games for '+li, checking);
      $('cc-offer-other').hidden = blocked || (!li && !checking);
      $('cc-offer-add').hidden = blocked || !!li || checking;
      offer.querySelector('.cc-offer-t').hidden = blocked;
      const hb = $('cc-offer-hide'), ht = blocked ? 'Hide' : 'Not now';
      if(hb.textContent!==ht) hb.textContent = ht;
      const om = $('cc-offer-msg'), omt = blocked ? CC_MSG.blocked : m.text;
      if(om.textContent!==omt) om.textContent = omt;
      om.classList.toggle('is-error', blocked || m.kind==='error');
      // the one-click's answer is the blocked line: the keyboard goes to Hide, not to the page
      if(blocked && had && had!==hb && had.hidden) try{ hb.focus({ preventScroll:true }); }catch(e){}
    }
    // noted chess.com games stay listed under the card
    return showSetup && !base.length;
  }
  // chess.com's loading line in All and the Chess.com tab (B.4): loading / waiting / gave up /
  // offline / blocked, and "All N chess.com games are loaded." for a few seconds after a run
  function ghCcProgress(){
    const box = document.getElementById('cc-progress');
    if(!box) return;
    const up = ghCcUp(), cu = up ? ccUser() : '', st = up ? ccState() : 'off';
    let text = '', err = false, bar = 0, retry = false;
    if(cu && GH_UI.site!=='lichess'){
      const m = ccMessage(), p = ccProgress();
      if(st==='loading' || st==='waiting'){ if(!p.quiet && !p.reading){ text = m.text; if(p.total) bar = Math.max(0.03, Math.min(1, p.done / p.total)); } }
      else if(st==='error'){ text = m.text; err = true; retry = true; }
      else if(st==='offline') text = m.text;
      else if(st==='blocked'){ text = GH_UI.site==='chesscom' && !ccGames().length ? '' : m.text; err = true; }
      else if(st==='ready' && /^(All [\d,]+ chess\.com games are loaded|Your chess\.com game is loaded)\.$/.test(m.text)) text = m.text;
      else if(st==='ready' && m.text===CC_MSG.unkept){ text = m.text; err = true; }
    }
    // each part written only when it changes: a quiet look (every 10 minutes, the page left open) touches nothing
    const hide = (el, h)=>{ if(el.hidden!==h) el.hidden = h; };
    hide(box, !text);
    box.classList.toggle('is-error', !!text && err);
    const t = document.getElementById('cc-progress-t');
    if(t.textContent!==text) t.textContent = text;
    hide(document.getElementById('cc-progress-retry'), !retry);
    hide(document.getElementById('cc-progress-bar'), !bar);
    const fill = document.getElementById('cc-progress-fill'), w = bar ? Math.round(bar*100)+'%' : '0px';
    if(fill.style.width!==w) fill.style.width = w;
    ghCcSay(text, !(st==='loading' || st==='waiting'));
  }
  // the line's live copy for screen readers: the month-by-month line at most every 5 s; the run's
  // end ("All N ... loaded", gave up, offline, blocked) at once, so it is never replaced unheard
  function ghCcSay(text, now){
    const sr = document.getElementById('cc-progress-sr'), S = ghCcSr;
    if(!sr) return;
    S.want = text;
    if(now){
      if(S.t){ clearTimeout(S.t); S.t = 0; }
      if(sr.textContent!==text){ sr.textContent = text; if(text) S.at = Date.now(); }
      return;
    }
    if(S.t) return;
    const go = ()=>{ S.t = 0; if(sr.textContent!==S.want){ sr.textContent = S.want; S.at = Date.now(); } };
    const wait = S.at + 5000 - Date.now();
    if(wait <= 0) go(); else S.t = setTimeout(go, wait);
  }
  // chess.com news (games arrived, the state or the account changed): one redraw, at most every
  // 400 ms (1 s in the Openings view); a tick of the same state only updates the loading line
  function ghCcSoon(){
    if(currentView!=='history' || ghCcT) return;
    const wait = Math.max(0, (ghoOn() ? 1000 : 400) - (Date.now() - ghCcAt));
    ghCcT = setTimeout(()=>{ ghCcT = 0; ghCcAt = Date.now(); if(currentView==='history') ghRender(); }, wait);
  }
  ccOnChange(ev=>{
    if(currentView!=='history') return;
    // a quiet run (the routine look at the newest month: every 10 minutes while the page is left open, ghRecheck) shows
    // nothing while it looks (ghCcProgress): its start and its end are no news, only games it brings are ('games')
    const st0 = ccState(), q = (st0==='loading' || st0==='waiting') && ccProgress().quiet, st = q ? 'ready' : st0, m = ccMessage(q);
    const sig = st+'|'+ccUser()+'|'+ccName()+'|'+(ccOfferHidden() ? 1 : 0)+'|'+(ccProgress().final ? 1 : 0)+'|'+(st==='loading' || st==='waiting' ? '' : m.kind+m.text);
    if(ev && ev.kind==='state' && sig===ghCcSig){ ghCcProgress(); return; }
    ghCcSig = sig;
    ghCcSoon();
  });
  (function ghSiteWire(){
    const bar = document.getElementById('gh-site');
    if(!bar) return;
    bar.addEventListener('click', e=>{ const b = e.target.closest('.gh-site-tab'); if(b) ghSetSite(b.dataset.site); });
    // roving tabindex: Left / Right / Home / End move and select; Enter / Space are the button's own
    bar.addEventListener('keydown', e=>{
      const tabs = Array.from(bar.querySelectorAll('.gh-site-tab')), i = tabs.indexOf(document.activeElement);
      if(i < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
      const j = e.key==='ArrowRight' ? (i + 1) % tabs.length : e.key==='ArrowLeft' ? (i + tabs.length - 1) % tabs.length
        : e.key==='Home' ? 0 : e.key==='End' ? tabs.length - 1 : -1;
      if(j < 0) return;
      e.preventDefault();
      tabs[j].focus();
      ghSetSite(tabs[j].dataset.site);
    });
    // "Show chess.com games for <your Lichess name>": only when asked (A.2.5)
    const one = (btn)=>{
      if(btn.getAttribute('aria-disabled')==='true') return;
      const nm = ccLiName();
      if(!nm || ccState()==='checking') return;
      ghCcAsking = true;               // a refusal (the hosted copy) redraws before the answer: the offer stays for it
      const p = ccSetUser(nm, { via:'lichess' });
      ghRender();
      p.then(r=>{
        ghCcAsking = false;
        if(r && !r.ok && ccState()==='blocked') ghCcAskedBlocked = true;
        if(currentView!=='history') return;
        ghRender();
        // the button is gone (loaded, or blocked: the card / offer line says why): the keyboard stays close
        const fa = document.activeElement;
        if(!fa || fa===document.body || (r && r.ok && fa===btn) || !fa.isConnected || fa.closest('[hidden]')){
          const h = document.getElementById('cc-offer-hide');
          const t = h && !h.closest('[hidden]') && ghCcAskedBlocked && GH_UI.site==='all' ? h : document.querySelector('#gh-site .gh-site-tab[aria-selected="true"]');
          if(t) try{ t.focus({ preventScroll:true }); }catch(e){}
        }
      });
    };
    document.getElementById('cc-use-li').addEventListener('click', e=> one(e.currentTarget));
    document.getElementById('cc-offer-li').addEventListener('click', e=> one(e.currentTarget));
    ['cc-other', 'cc-add', 'cc-offer-other', 'cc-offer-add'].forEach(id=> document.getElementById(id).addEventListener('click', ()=> ccOpenSettings()));
    document.getElementById('cc-offer-hide').addEventListener('click', ()=>{
      ccHideOffer();
      ghRender();
      const t = document.getElementById('gh-site-all');
      if(t) try{ t.focus({ preventScroll:true }); }catch(e){}
    });
    document.getElementById('cc-progress-retry').addEventListener('click', ()=>{
      ccRetry();                       // the button hides: the keyboard goes to the tab the line belongs to
      const t = document.querySelector('#gh-site .gh-site-tab[aria-selected="true"]');
      if(t) try{ t.focus({ preventScroll:true }); }catch(e){}
    });
  })();
  // phones (<= 640px, as the CSS): the site tabs sit above Games | Openings there (B.1), so the switch
  // moves after them in the DOM too: Tab and screen readers meet them in the order they are on screen.
  // From 641px it is back in the head, beside the title.
  (function ghHeadOrder(){
    const sw = document.getElementById('gh-view'), tabs = document.getElementById('gh-site');
    const head = document.querySelector('#view-history .history-head');
    const mq = window.matchMedia ? window.matchMedia('(max-width:640px)') : null;
    if(!sw || !tabs || !head || !mq) return;
    const put = ()=>{
      const ph = mq.matches;
      if(ph ? sw.previousElementSibling===tabs : sw.parentNode===head) return;
      const f = sw.contains(document.activeElement) ? document.activeElement : null;
      if(ph) tabs.after(sw); else head.appendChild(sw);
      if(f) try{ f.focus({ preventScroll:true }); }catch(e){}
    };
    put();
    if(mq.addEventListener) mq.addEventListener('change', put); else if(mq.addListener) mq.addListener(put);
  })();

