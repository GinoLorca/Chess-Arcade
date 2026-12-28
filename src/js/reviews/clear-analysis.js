  /* ---- Clear analysis (2026-11-24). The user: "the only way to clear it is with a button that we'll create in the game
     review sections". In the card, beside Run again; it asks once, in the card. The review goes from this device at once (the
     session, the archive, the old store) and from every other one by a dated clear in the reviews' study (hrx*), sent once
     Undo's time is over; with it go the moves' "No badge" marks (they were about that review) and, when ticked, your own
     badges. Run again by you makes a newer review, which counts; the automatic reviewer never does. In Repertoire Lab the
     review is a record on the game ('rv'): it's taken out of this copy of the game, with the date in the analysis record
     (rc): an older copy of it that comes with or after that record (the two travel apart) is none here (hrValidEntry). The button
     shows there only on a game handed over with _noClear:false, the player's own copy (never a coach's delivered review). ---- */
  let hrAsk = null, hrUndo = null, hrUndoT = 0;          // the game it's asking about (hrAskKey); what was just cleared, while it can be undone
  var hrGone = null;          // { id, h, t: its clear, end }: the line that says so
  function hrAskKey(S){ return S && S.game ? String(S.game.id || '')+'.'+hrSig(S) : ''; }
  function hrRl(){ return document.documentElement.classList.contains('rl-embed'); }
  function hrCanClear(S){ return !!(S && S.review && !S.review.partial && S.game && (hrRl() ? S.game._noClear===false : !S.game._noClear) && HR_ID_RE.test(String(S.game.id || ''))); }
  function hrOwnBadges(S){ const o = []; S.nodes.forEach(n=>{ if(n.parent && !n.calc && hvOwnBadge(n)) o.push(n); }); return o; }
  function hrAskOpen(on){
    const S = HV_STATE;
    if(on && (!hrCanClear(S) || hrJob)) return;
    hrAsk = on ? hrAskKey(S) : null;
    hrUI.ownC.checked = false;
    hrRenderPane();
    const b = on ? hrUI.no : hrUI.clear;
    if(on) try{ hrUI.ask.scrollIntoView({ block:'nearest' }); }catch(e){}
    try{ b.focus({ preventScroll:true }); }catch(e){}
    if(on) hvSay(hrUI.askT.textContent);
  }
  // the redraws of a review gone or back, everything on screen at once
  function hrShowAgain(S){
    if(hrsOn()) hrsArrived();
    else if(typeof OJ_VER==='number'){ OJ_RS = null; OJ_VER++; }
    hrRenderAll();
    hvRedraw();
    hvRenderEval();
    hvComCard();
    try{ hpRender(S); }catch(e){}
  }
  // Repertoire Lab's copy: when its review was cleared, in the analysis record it keeps on the game (0: not any more)
  function hrRlMark(S, at){
    const id = hvAnnId(), cur = id ? gnNoteText(id) : '';
    if(!id) return;
    let A = null;
    try{ A = cur ? JSON.parse(cur) : null; }catch(e){ A = null; }
    if(!A || typeof A!=='object' || Array.isArray(A)) A = { v:1, l:[], c:[], m:[] };
    if(at) A.rc = at; else delete A.rc;
    const t = JSON.stringify(gnAnCanon(A));
    if(t.length > GN_MAX) return;
    const same = (S.annText || '')===cur;
    gnSetNote(id, t, S.game);
    if(same){ S.annText = gnNoteText(id); if(S.tree) S.tree.rec = S.annText; }
  }
  function hrClear(own){
    const S = HV_STATE, R = S && S.review;
    if(!hrCanClear(S) || hrJob) return;
    const id = String(S.game.id), h = hrSig(S), key = id+'.'+h, rl = hrRl(), kept = hrsOn() && HRS_GID.test(id);
    const arc = kept ? HRS.get(key) || null : null, st = hrReadLocal(), loc = st.g[id] || null, was = kept ? HRX.get(key) || null : null, rc = rl ? hrxAt(id, h) : 0;
    const badges = own ? hrOwnBadges(S) : [], none = S.main.filter(n=> n.noBadge);
    const at = Math.max(Date.now(), R.at || 0, arc ? arc.at : 0, loc ? loc.at : 0, was ? was.at + 1 : 0, rc ? rc + 1 : 0, kept ? Math.min(hraEnd(S.game), Date.now() + 43200e3) : 0);       // (never before the game's end: a clock that's behind)
    hrUndo = { id, h, R, arc, loc, was, rc, own:badges.map(n=> [hvAnnRef(n), n.badge]), none:none.map(n=> n.ply), dz:dzClearRows(S, badges), until:Date.now() + HRX_HOLD - 300 };
    hrAsk = null;
    if(loc){ delete st.g[id]; hrWriteStore(st); }
    HR_MEM.delete(id);
    if(kept){
      const t = hrxNew(id, h, at, arc);
      hrxTake(t);
      HRX_OWN = HRX_OWN.filter(x=> !x.up).concat([t]);
      hrsDb('r', [t]);
      hrsTell([t]);
      hrxPurge();
      clearTimeout(HRX_T);
      HRX_T = setTimeout(()=> hrsSoon(0), HRX_HOLD + 300);
    }
    hrGone = { id, h, t:kept ? HRX.get(key) : null, end:0 };
    S.review = null;
    hrNotice = '';
    badges.forEach(n=>{ delete n.badge; });
    none.forEach(n=>{ delete n.noBadge; });
    if(badges.length || none.length) hvAnnSave();
    if(rl){
      hrRlMark(S, at);
      const X = window.__rlReview;
      if(X && typeof X.records==='function' && typeof X.load==='function') try{ const rec = X.records(id); delete rec.rv; X.load(id, rec); }catch(e){}
      gnPersist();          // (Repertoire Lab reads the game's records again)
      S.review = null;
    }
    hrShowAgain(S);
    clearTimeout(hrUndoT);
    hrUndoT = setTimeout(hrUndoEnd, HRX_HOLD - 300);
    try{ hrUI.undo.focus({ preventScroll:true }); }catch(e){}
    hvSay(hrUI.goneT.textContent);
  }
  // Undo's time is over: the line stays while the clear is on its way, then says it's everywhere and goes
  function hrUndoEnd(){
    hrUndo = null;
    if(hrGone && (!hrGone.t || !getLichessToken())) hrGone = null;
    hrGoneDraw();
    if(HV_STATE && hvViewActive()) hrRenderPane();
  }
  function hrGoneClear(){ return hrGone.t ? HRX.get(hrGone.id+'.'+hrGone.h) || hrGone.t : null; }
  function hrGoneText(){
    const t = hrGoneClear(), st = HRS_ST.status;
    if(!t || !getLichessToken()) return 'Analysis cleared.';
    if(t.up) return 'Analysis cleared on all your devices.';
    return 'Analysis cleared on this device'+(st==='scope' || st==='csp' || !hrsMine(t) ? '.' : '; your others follow.');
  }
  function hrGoneDraw(){
    if(!hrGone) return;
    const G = hrGone, t = hrGoneClear();
    if(t && t.up && !G.end){ G.end = 1; setTimeout(()=>{ if(hrGone===G){ hrGone = null; if(HV_STATE && hvViewActive()) hrRenderPane(); } }, 8000); }
    if(HV_STATE && hvViewActive()) hrRenderPane();
  }
  function hrUndoClear(){
    const U = hrUndo, S = HV_STATE;
    if(!U || !S || hrJob || String(S.game.id || '')!==U.id || hrSig(S)!==U.h || Date.now() >= U.until) return;
    clearTimeout(hrUndoT);
    hrUndo = null; hrGone = null;
    const key = U.id+'.'+U.h;
    HRX_OWN = HRX_OWN.filter(t=> t.id+'.'+t.h!==key);
    if(hrsOn() && HRS_GID.test(U.id)){
      const put = [];
      HRX.delete(key);
      hrsDb('r', ['!'+key], true);
      if(U.was){ HRX.set(key, U.was); put.push(U.was); }
      if(U.arc && hrsTake(U.arc)) put.push(U.arc);
      hrsDb('r', put);
      if(HRS_BC) try{ HRS_BC.postMessage({ un:[key], put }); }catch(e){}
      hrxPurge();
    }
    if(U.loc){ const st = hrReadLocal(); st.g[U.id] = U.loc; hrWriteStore(st); }
    HR_MEM.set(U.id, { sig:U.h, n:S.main.length, review:U.R });
    S.review = U.R;
    // (a badge of Larry-Duet's put on one of these moves since the clear, by another device's copy: yours wins, as everywhere, 2026-11-26)
    const dzB = (n)=> !!n.badge && dzIs(U.id, 'b|'+dzRk(hvAnnRef(n))), skip = dzClearSkip(U.id, U.dz);
    U.own.forEach(x=>{ if(skip && skip.has('b|'+dzRk(x[0]))) return; const n = hvAnnNode(x[0]); if(n && n.parent && (!n.badge || dzB(n))) n.badge = x[1]; });
    U.none.forEach(p=>{ const n = S.main[p-1]; if(n && (!n.badge || dzB(n))){ delete n.badge; n.noBadge = true; } });
    // (Larry-Duet's own badges among them come back as Larry-Duet's: d's rows for them, dzDeBack in hvAnnText)
    if(U.own.length || U.none.length){ S.annDe = U.dz || null; try{ hvAnnSave(); } finally { S.annDe = null; } }
    if(hrRl()){ hrRlMark(S, U.rc); hrSave(S, U.R); }
    hrShowAgain(S);
    try{ hrUI.clear.focus({ preventScroll:true }); }catch(e){}
    hvSay('The analysis is back.');
  }
  // the question and the line after it
  function hrRenderClear(S, done, job){
    const U = hrUI, can = done && hrCanClear(S), on = can && !!hrAsk && hrAsk===hrAskKey(S);
    U.clear.hidden = !can;
    U.clear.setAttribute('aria-expanded', on ? 'true' : 'false');
    if(!on && !(hrAsk && !S.revIn && hrAsk===hrAskKey(S))) hrAsk = null;          // (the same game opening again, its review not read in yet: it stays open)
    U.ask.hidden = !on;
    if(on){
      const t = 'Clear this game\u2019s analysis'+(hrsOn() && HRS_GID.test(String(S.game.id || '')) && getLichessToken() ? ' on all your devices' : '')+'? The review\u2019s badges, accuracy and graph go. Your notes, comments, letters and lines stay.';
      if(U.askT.textContent!==t) U.askT.textContent = t;
      const n = hvAnnId() ? hrOwnBadges(S).length : 0;
      U.own.hidden = !n;
      U.ownT.textContent = 'Also remove my own badges ('+n+')';
    }
    const gone = !!hrGone && !done && !job && hrGone.id+'.'+hrGone.h===hrAskKey(S);
    U.gone.hidden = !gone;
    U.undo.hidden = !(gone && hrUndo && hrUndo.id===hrGone.id && hrUndo.h===hrGone.h && Date.now() < hrUndo.until);
    const t = gone ? hrGoneText() : '';
    if(gone && U.goneT.textContent!==t) U.goneT.textContent = t;
  }
  function hrRenderPane(){
    const S = HV_STATE, U = hrUI;
    if(!S) return;
    hrRenderCc(S);
    const fa = document.activeElement, fIn = !!(fa && U.wrap.contains(fa));
    const fCount = fIn && fa.classList && fa.classList.contains('hr-count') ? [fa.dataset.c, fa.dataset.id] : null;
    const R = S.review, job = hrJob && hrJob.S===S ? hrJob : null;
    const done = !!(R && !R.partial), N = S.main.length;
    U.start.hidden = !!job || done;
    if(!job && !done){
      const noEngine = !S.std || hve.state==='failed' || hrNotice==='engine';
      const au = hraPaneText(S);
      if(U.auto.textContent!==au) U.auto.textContent = au;
      U.auto.hidden = !au;
      U.go.hidden = !S.std || !N;
      U.lead.hidden = !S.std || !N;
      U.msg.textContent = noEngine ? (S.std && hve.state==='failed' && hve.failWhy==='slow' ? 'Game review needs the engine, which didn\u2019t finish downloading. Check your connection and try again.'
        : 'Game review needs the engine, which isn\u2019t available here.') : (!N ? 'This game has no moves to review.' : '');
      U.msg.hidden = !U.msg.textContent;
    }
    U.run.hidden = !job;
    if(job){
      const at = Math.min(job.done + 1, N);
      const loading = !job.t0;
      const left = loading ? '' : hrLeft(job);
      const txt = loading ? (hve.state==='loading' ? hvLoadingText() : 'Getting the engine ready\u2026')
        : 'Analyzing move '+at+' of '+N+(left ? ' \u00b7 '+left : '');
      if(U.ptext.textContent!==txt) U.ptext.textContent = txt;
      U.fill.style.width = (N ? job.done / N * 100 : 0)+'%';
      U.prog.setAttribute('aria-valuemax', String(N));
      U.prog.setAttribute('aria-valuenow', String(job.done));
      U.prog.setAttribute('aria-valuetext', job.done+' of '+N+' moves');
    }
    U.acc.hidden = !done;
    U.counts.hidden = !done;
    U.foot.hidden = !done;
    hrRenderClear(S, done, job);
    hrWhyLine(S, R, done);
    hrAhLine(S, R, done);
    if(done){
      hrRenderAcc(S, R);
      hrRenderCounts(S, R);
      // (an automatic one carries its game's end for a date: hraAt)
      const when = hrsOn() && R.at===(hraEnd(S.game) || 1) ? 'automatically' : R.at ? new Date(R.at).toLocaleDateString(undefined, { month:'short', day:'numeric' }) : '';
      U.ftext.textContent = 'Stockfish 16 \u00b7 depth '+R.d+(when ? ' \u00b7 reviewed '+when+(R.other ? ' on another device' : '') : '');
    }
    U.gwrap.hidden = !(R && R.ev && R.ev.length);
    // The focused control went away (Analyze game once it runs, Cancel once
    // it's done, a count redrawn): the keys move to what took its place.
    if(fIn && (!fa.isConnected || fa.closest('[hidden]') || fa.disabled)){
      const same = fCount ? U.counts.querySelector('.hr-count[data-c="'+fCount[0]+'"][data-id="'+fCount[1]+'"]') : null;
      // (Undo's time over, the question gone: never to a button that does something, for an Enter that was meant for them)
      const late = fa===U.undo || U.ask.contains(fa), tab = document.getElementById('hv-tab-review');
      if(late && !U.pane.hasAttribute('tabindex')) U.pane.tabIndex = -1;
      const to = (late ? [tab && tab.getClientRects().length ? tab : U.pane] : [same, U.cancel, U.svg, U.go, tab]).find(x=> x && x.isConnected && !x.closest('[hidden]') && !x.disabled);
      if(to) try{ to.focus({ preventScroll:true }); }catch(e){}
    }
  }
