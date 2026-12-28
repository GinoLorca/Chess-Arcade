  /* ---- Train it on a structure's page (2026-12-20; SPEC 8 and 11, stage 1): the section under How you play it (#ps-train, made
     once with it by psnPage, drawn by trDraw from psRender): a card a side (psSides' order) with its positions, where they come
     from, your progress on them (GZ.A, the answers store, read first: trReadAnswers) and its Start, which plays the side's run
     (trRun, the set of SPEC 8.2: trRunSet); the head link and the T key go to it. Stage 1: master positions only, and no state
     line but Reading your progress... (the look's lines come with stage 2). In Repertoire Lab only the line "Train it runs in
     Chess Arcade." (nothing read, nothing opened) ---- */
  // a side's positions as the page counts them: shown records only, in file order (TR.P's own)
  function trSide(card, role){
    const out = [];
    trBuildMasters().forEach(it=>{ if(it && Array.isArray(it.st) && it.st[0]===card && it.st[2]===role && trShown(it)) out.push(it); });
    return out;
  }
  // the letter of a day's first try at a position (the one the ladder counts; one the trim folded into A.b as gzRecWords reads
  // it), '' when it wasn't tried that day
  function trFirstOn(A, day){
    if(!A || !Array.isArray(A.t)) return '';
    if(Array.isArray(A.b) && A.b.length===3 && Number(A.b[2])===day) return Number(A.b[0]) > 0 ? 's' : 'x';
    const F = A.t.find(y=> Array.isArray(y) && gzDay(y[0])===day);
    return F ? String(F[1] || '') : '';
  }
  // a side's counts (SPEC 8.2): its positions (L; n, of them m from master games), new, due today, learned, tried today and right
  // then (the day's first try s), the next day one is due after today
  function trTally(card, role, today){
    const L = trSide(card, role), T = { L, n:L.length, m:0, nw:0, due:0, learned:0, tried:0, right:0, next:0 };
    L.forEach(it=>{
      if(trMasterIt(it)) T.m++;
      const A = GZ.A.get(it.f);
      if(!A || !Array.isArray(A.t) || !A.t.length){ T.nw++; return; }
      if(A.lv >= GZ_LEARNED) T.learned++;
      else if(A.due > 0 && A.due <= today) T.due++;
      else if(A.due > today && (!T.next || A.due < T.next)) T.next = A.due;
      const r = trFirstOn(A, today);
      if(r){ T.tried++; if(r==='s') T.right++; }
    });
    return T;
  }
  // a side's progress line: New 3 \u00b7 Due today 2, Not tried yet, All done for today: 2 of 3 right. Next due Dec 3., All 8 learned.
  function trProgress(T){
    if(!GZ_LOADED) return '';          // (fix round 2) the state line alone says Reading your progress\u2026 (once); Start stays disabled
    if(!T.n) return '';
    if(T.nw===T.n) return 'Not tried yet';
    if(T.learned===T.n) return 'All '+T.n+' learned.';
    if(!T.nw && !T.due) return 'All done for today'+(T.tried ? ': '+T.right+' of '+T.tried+' right.' : '.')+(T.next ? ' Next due '+trDay(gzDayTs(T.next))+'.' : '');          // (stage 2: trDay, "Nov 21" kept together)
    return [T.nw ? 'New '+T.nw : '', T.due ? 'Due today '+T.due : ''].filter(Boolean).join(' \u00b7 ');
  }
  // the run a side's Start plays (SPEC 8.2): up to GZ_RUN of its positions, the due ones first (the most overdue first), then the
  // new (your own newest first, then the masters in file order). Again (nothing new or due): those not learned, the ones missed
  // today first, then by the day they are due (every one learned: all of them, in file order). Only positions the board can open
  function trRunSet(card, role, today){
    const T = trTally(card, role, today), A = (it)=> GZ.A.get(it.f), tried = (it)=> !!A(it) && Array.isArray(A(it).t) && A(it).t.length > 0;
    const again = !T.nw && !T.due;
    let L = [];
    if(!again){
      const due = T.L.filter(it=> tried(it) && A(it).lv < GZ_LEARNED && A(it).due > 0 && A(it).due <= today).sort((p, q)=> A(p).due - A(q).due);
      const nw = T.L.filter(it=> !tried(it)), at = (it)=> Number((trG(it) || {}).at) || 0;
      L = due.concat(nw.filter(it=> !trMasterIt(it)).sort((p, q)=> at(q) - at(p)), nw.filter(it=> trMasterIt(it)));
    }
    else {
      const miss = (it)=> /^[hvx]$/.test(trFirstOn(A(it), today)) ? 0 : 1;
      L = T.L.filter(it=> A(it).lv < GZ_LEARNED).sort((p, q)=> miss(p) - miss(q) || A(p).due - A(q).due);
      if(!L.length) L = T.L.slice();
    }
    return { again, L:L.filter(it=> !!gzRunItem(it.f, { it, G:trG(it), g:null, tr:1 })).slice(0, GZ_RUN) };
  }
  // Start: the side's run on the puzzle board, back to this page at its end (TR.back: where the page was scrolled, the card, its
  // orientation, the side). Never while the answers aren't read (an attempt would be written over a row not read: must-never 12)
  // or while a game of yours is on: the section is drawn again then and says so
  function trRun(role){
    const X = PS_UI.cur, card = GH_UI.pcard;
    if(!X || !card || X.id!==card || !trOn(card) || trRl() || currentView!=='history') return false;
    if(!GZ_LOADED || hraPlaying()){ trDraw(null); return false; }
    const R = trRunSet(card, role, gzDay(ghoBriefNow()));
    if(!R.L.length) return false;
    const L = R.L.map(it=> ({ it, G:trG(it), g:null, fid:'gz|'+it.f, tr:1 }));
    TR.back = { y:window.scrollY, card, m:X.m, role };
    spPlayQueue(L.map(e=> e.it.f), 0, 'Train it', { home:'ps', kind:'game', n0:L.length, first:new Map(), again:0, ents:new Map(L.map(e=> [e.it.f, e])), card, m:X.m, role });
    try{ trlSoonTick(); }catch(e){}          // (stage 2: the look's next tick at once: the page is left, its search held now)
    return true;
  }
  // what changes the section with nothing else drawing the page: the answers read, the store lost, a game of yours starting or
  // ending (here, in another tab, on Lichess), a new attempt, a new day. Looked at every 2 s while the section is on screen
  function trLive(){ return [GZ_LOADED ? 1 : 0, GZ_MEM ? 1 : 0, GZ_LOADED && hraPlaying() ? 1 : 0, GZ_AV, gzDay(ghoBriefNow())].join('|'); }
  function trWatch(){
    if(TR.hw) return;
    TR.hw = setInterval(()=>{
      const tr = document.getElementById('ps-train');
      if(!tr || !tr.isConnected || tr.closest('[hidden]') || currentView!=='history' || trRl()){ clearInterval(TR.hw); TR.hw = 0; if(tr && tr.isConnected && trRl()) trDraw(null); return; }
      if(TR.live!==trLive()) trDraw(null);
      else if(GZ_LOADED && tr.dataset.sig && hraClass()!=='mac') trSyncSet(trSyncLine(GH_UI.pcard));          // (stage 3) an iPad's or iPhone's line in place: the sync's state, "synced 2 hours ago"
    }, 2000);
  }
  // the section (SPEC 8.1-8.3 in stage 1's cut), drawn from psRender after How you play it: hidden on a card without Train it; in
  // Repertoire Lab only its one line; else the heading, the lead, the state line (only while the answers are read), the note of a
  // browser that can't keep them, and a card a side. Its own signature (tr.dataset.sig): drawn again only when what it shows
  // changes, the keyboard kept on what it was on (psnKeep; a Start that can't be pressed now: the heading)
  function trDraw(base){
    const tr = document.getElementById('ps-train'), X = PS_UI.cur, id = GH_UI.pcard;
    if(!tr) return;
    const off = !X || !id || X.id!==id || !trOn(id), rl = !off && trRl();
    if(off || rl){
      const sig = off ? '' : 'rl';
      if((tr.dataset.sig || '')!==sig || (off && tr.firstChild)){
        tr.dataset.sig = sig; tr.textContent = ''; tr.removeAttribute('aria-labelledby');
        if(rl) tr.appendChild(ghEl('p', 'ct-sub tr-rl', 'Train it runs in Chess Arcade.'));
      }
      if(tr.hidden!==off) tr.hidden = off;
      return;
    }
    trReadAnswers(()=> trDraw(null));
    trLoad();          // (stage 2) your own positions read with them, once a visit (the section drawn again once they are)
    trlStart(id);          // (stage 2) the look's own timer (SPEC 9.1): a Mac's, when it isn't running
    trsShown();          // (stage 3) a sync read when the last is over TR_GAP_MS old (SPEC 8.1, 10)
    const m = X.m, today = gzDay(ghoBriefNow()), busy = GZ_LOADED && hraPlaying();
    // (stage 2) a Mac: the look's state line (L: trlState once the answers are read; lk: its shape) and its news heard (TRL.ls).
    // (stage 3) any other device (hraClass(), the test trlAble uses): its own state line, SPEC 8.3's iPad / iPhone rows (sw:
    // trSyncLine once the answers are read, else null); every device the full lead and the sources with your games (your positions
    // reach every device now)
    const mac = hraClass()==='mac', L = mac && GZ_LOADED ? trlState() : { k:'off' }, lk = trLookShape(L), sw = !mac && GZ_LOADED ? trSyncLine(id) : null;
    if(mac && TRL.ls.indexOf(trLookNews) < 0) TRL.ls.push(trLookNews);
    // the side of your color first, by the way round the plans have (plM: always 0 for the open center, the same for both sides); a
    // side's words name the square its own positions have it on, whichever way round the page stands ("the advanced e5 pawn"; "e5 or
    // e4" when they stand both ways: psnHas)
    const S = psSides(plM(id, m)).map(r=>{
      const T = trTally(id, r, today), k = T.L.filter(it=> plM(id, it.st[1])).length, w = !T.n ? m : k && k < T.n ? 2 + (k*2 > T.n ? 1 : 0) : k ? 1 : 0;
      return { r, t:psnSideText(id, r, w)[0], n:T.n, src:trSrcWords(T), p:trProgress(T), go:GZ_LOADED && T.n && !T.nw && !T.due ? 'Again' : 'Start', off:!GZ_LOADED || busy || !T.n };
    });
    const sig = JSON.stringify([id, m, GZ_LOADED ? 1 : 0, GZ_MEM ? 1 : 0, busy ? 1 : 0, S, mac ? 1 : 0, lk]);
    TR.live = trLive();
    trWatch();
    if(tr.hidden) tr.hidden = false;
    if(tr.dataset.sig===sig){ if(lk!=='off') trLookSet(L); else if(sw!==null) trSyncSet(sw); return; }          // (stage 2) the look's progress: its line's words and the bar, in place (stage 3: an iPad's or iPhone's line, its words)
    tr.dataset.sig = sig; tr.dataset.lk = lk;
    const had = tr.contains(document.activeElement);
    psnKeep(tr, ()=>{
      tr.textContent = '';
      tr.setAttribute('aria-labelledby', 'ps-train-h');
      const h = ghEl('h3', 'ps-mine-h', 'Train it'); h.id = 'ps-train-h'; h.tabIndex = -1; h.dataset.fid = 'train|h';
      tr.appendChild(h);
      tr.appendChild(ghEl('p', 'ps-p', 'Positions from all your games in this structure first, then from master games. Play the move you would play: any move within 0.25 of Stockfish\u2019s best is right. The plan is shown after you answer.'));
      const st = ghEl('p', 'ct-sub', GZ_LOADED ? '' : 'Reading your progress\u2026'); st.id = 'ps-train-st'; st.setAttribute('role', 'status'); st.hidden = !!GZ_LOADED;
      tr.appendChild(st);
      if(lk!=='off') trLookDraw(tr, st, L, lk);          // (stage 2) a Mac's look: its line (8.3), the bar and its sentence while it checks, Find my positions or Stop
      else if(sw) trSyncSet(sw);          // (stage 3) an iPad's or iPhone's line (8.3)
      if(GZ_MEM){ const mm = ghEl('p', 'ct-sub', 'This browser can\u2019t keep your answers. Train it still works, but nothing is saved.'); mm.id = 'ps-train-mem'; tr.appendChild(mm); }
      const sp = ghEl('div', 'ps-split');
      S.forEach(s=>{
        const c = ghEl('div', 'ps-sd tr-sd'), w = ghEl('span', 'ps-sd-w'), t = ghEl('span', 'ps-sd-t', s.t), n = ghEl('span', 'ps-sd-n');
        t.id = 'tr-sd-t-'+s.r; c.setAttribute('role', 'group'); c.setAttribute('aria-labelledby', t.id);
        w.appendChild(t); c.appendChild(w);
        n.appendChild(ghEl('b', '', String(s.n))); n.appendChild(document.createTextNode(s.n===1 ? ' position' : ' positions'));
        c.appendChild(n);
        if(s.src) c.appendChild(ghEl('span', 'ps-sd-r tr-src', s.src));
        if(s.p) c.appendChild(ghEl('span', 'ps-sd-r tr-prog', s.p));
        const b = psBtn('btn btn-primary tr-go', s.go); b.id = 'tr-go-'+s.r; b.dataset.fid = 'train|'+s.r; b.disabled = s.off;
        b.addEventListener('click', ()=> trRun(s.r));
        c.appendChild(b);
        if(busy) c.appendChild(ghEl('span', 'ps-sd-r tr-busy', 'Finish your game first.'));
        sp.appendChild(c);
      });
      tr.appendChild(sp);
      psTie(tr);
    });
    if(had && !tr.contains(document.activeElement)){ const h = document.getElementById('ps-train-h'); if(h) try{ h.focus({ preventScroll:true }); }catch(e){} }
  }
