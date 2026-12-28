  // ---- what arrived, on screen ----
  function dzArrived(){ DZ.ver++; dzDoorSoon(); dzDrawSoon(); dzSyncSoon(); }
  function dzDrawSoon(ms){ if(!DZ.drawT) DZ.drawT = setTimeout(dzDraw, ms || 120); }
  function dzDraw(){
    DZ.drawT = 0;
    dzRenderSet();
    if(document.hidden){ dzDrawSoon(1500); return; }
    if(currentView==='history'){
      if(ghScrollBusy()){ dzDrawSoon(400); return; }
      try{ ghRender(); }catch(e){}
    }
    dzRefreshOpen();
  }
  // the game on the review screen: its tab, and its board when its record changed
  function dzRefreshOpen(){
    const S = HV_STATE;
    if(!S || !hvViewActive() || !hvAnnId()) return;
    try{ hvLrDraw(); hvAnnRefresh(); }catch(e){}
  }

  // ---- on screen: the record's own words for what Larry-Duet added (no view with or without it: one set) ----
  // how many of Larry-Duet's marks a game holds, as it wrote them (the row's "Larry-Duet: 24 marks", the bar); is this place one of them
  function dzN(gid){ if(!dzOn()) return 0; const v = dzLive(gid); return v && v.op!=='u' ? v.n : 0; }
  function dzUserToo(gid){ const v = dzOn() ? dzLive(gid) : null; return !v || !!v.u; }          // a mark of the user's on the game too
  function dzIs(gid, slot){ if(!dzOn()) return false; const v = dzLive(gid); return !!v && v.live.has(slot); }
  // how many of these games hold a mark of Larry-Duet's of one kind (k, o: CLAMP, theirs; t), where the lists count them
  function dzGames(G, f){
    if(!dzOn() || typeof DZ!=='object' || !DZ) return 0;
    return G.filter(e=>{ const v = dzLive(String(e.g.id)); return !!v && v.ks.has(f); }).length;
  }
  // any mark of the user's of that kind in these games (Larry-Duet's own left out): the source lines say "you marked" only then
  function dzMine(G, f){ return !dzOn() || G.some(e=>{ const v = dzLive(String(e.g.id)); return !v || !v.ks.has(f) || v.us.has(f); }); }
  // hvAnnApply, hvAnnSave: Larry-Duet's comments in a game that also holds a mark of the user's show in silver: where its words start,
  // as long as the comment is still as it wrote it and no golden rule is on it (gold and silver never share a comment)
  function dzSilverAgain(S){
    if(!dzOn() || !S || !S.nodes || (S.annText || '').indexOf('"d":{') < 0) return;
    const sig = ()=>{ const o = []; S.nodes.forEach(n=>{ if(n.silver) o.push(n.id+':'+n.silver.at); }); return o.join(); }, was = sig();
    let A = null;
    try{ A = JSON.parse(S.annText); }catch(e){ return; }
    dzSilverTags(S, A);
    if(sig()!==was) setTimeout(()=>{ try{ if(HV_STATE===S && !hvMenu && !HV_TAC_BOX) hvRenderMoveList(); }catch(e){} }, 0);
  }
  function dzSilverTags(S, A){
    if(S && S.nodes) S.nodes.forEach(n=>{ delete n.silver; });
    const d = dzOn() && A ? dzD(A) : null;
    if(!d || d.op==='u') return;
    const S2 = dzSlots(A), live = dzLiveOf(A);
    if(!dzHasUser(A, live)) return;          // (a game Larry-Duet annotated alone: none; silver once a mark of yours is on it too, 2026-11-26)
    live.forEach((r, k)=>{
      if(k.charAt(0)!=='c') return;
      const n = hvAnnNode(S2.get(k)[0]);
      if(!n || !n.parent || typeof n.comment!=='string' || !n.comment) return;
      n.silver = { t:n.comment, at:r[2] ? Math.max(0, n.comment.length - r[2] + 1) : 0 };
    });
  }
  function hvSilverAt(n){ return n && n.silver && n.silver.t===n.comment && !hvGoldCom(n) ? n.silver.at : -1; }
  // the move menu's line: one of Larry-Duet's own on this move
  function dzOnNode(n){
    const S = HV_STATE;
    if(!dzOn() || !S || !n || !n.parent || !hvAnnId()) return false;
    const v = dzLive(String(S.game.id || ''));
    if(!v || !v.live.size) return false;
    const k = dzRk(hvAnnRef(n));
    for(const s of v.live.keys()){
      const f = s.charAt(0), rest = s.slice(2);
      if((f==='c' || f==='b' || f==='h') && rest===k) return true;
      if(n.main && (s.indexOf('C|'+k+'|')===0 || s.indexOf('m|'+k+'|')===0 || (f==='t' && rest.split('.').indexOf(k) >= 0))) return true;
      if(!n.main && f==='l' && (rest===k || rest.indexOf(k+'.')===0)) return true;
    }
    return false;
  }

  // ---- what stands on a game ----
  function dzGame(gid){
    const S = HV_STATE, g0 = S && S.game;
    if(g0 && String(g0.id || '')===gid && !g0._puzzle && !g0._practice && !g0._summary) return g0;
    if(ccIsId(gid)) return ghCcUp() ? ccGameById(gid) : null;
    const M = DZ.li, G = GH_STATE.games;
    if(M.a!==G || M.n!==G.length){ M.a = G; M.n = G.length; M.m = new Map(G.map(g=> [String(g.id), g])); }
    return M.m.get(gid) || GH_STATE.extras.get(gid) || null;
  }
  function dzWho(g, u){ if(typeof DZ==='object' && DZ) DZ.who = { g, u:u || null }; }          // the game being opened, and as whom (hvOpen)
  function dzMe(g){ const S = HV_STATE; return ghMe() || (S && S.game===g && S.username) || (DZ.who && DZ.who.g===g && DZ.who.u) || null; }          // whose side is mine in it
  function dzSg(g){ return hraSigOf(g).h+'.'+String(g.status || ''); }
  // { st: '' none | 'newer' | 'failed' (say) | 'check' | 'wait' (why) | 'long' | 'storage' | 'odd' | 'added' | 'undone' | 'lost', P, n }
  // a stacked record's state: both sets on (two: each one's kind and count), one (one: its kind, offk: the one undone), none (both)
  function dzStk(v, P){
    const on = v.sets.filter(s=> s.op!=='u' && s.live.size), off = v.sets.filter(s=> s.op==='u');
    if(!on.length) return off.length===2 ? { st:'undone', P, both:1 } : { st:'added', P, n:0, lo:0, rl:0, offk:off.length ? off[0].k : '' };          // (none on and not both undone: the rest is yours now)
    if(on.length===2) return { st:'added', P, n:v.n, lo:0, rl:0, two:on.map(s=> ({ k:s.k, n:dzTally([...s.live.keys()]) })) };
    return { st:'added', P, n:v.n, lo:0, rl:0, one:on[0].k, offk:off.length ? off[0].k : '' };
  }
  function dzState(gid, game){
    const P = dzOn() && DZ.user ? DZ.p.get(gid) : null, du = dzDu(gid), v = dzLive(gid), d = v ? v.d : null;
    if(!P){
      if(DZ.newer.size && DZ.user && DZ.newer.has(gid)) return { st:'newer' };
      if(dzOn() && v && v.sets) return dzStk(v, null);
      if(d && d.op==='u' && dzUndone(du, null)) return { st:'undone', P:null };
      if(du.a.length && (!d || d.op==='u') && !dzUndone(du, null)) return { st:'lost', P:null, rm:!!(d && d.rm) };
      return { st:'' };
    }
    if(P.bad) return { st:'failed', code:P.bad.code, say:P.bad.say, P };
    if(P.ac!==DZ.user) return { st:'failed', code:'acct', say:DZ_SAY.acct, P };
    const g = game && !game._summary ? game : dzGame(gid);
    if(!g || !P.door || P.door.v!==DZ_DOOR || P.door.sg!==dzSg(g)){ if(g){ DZ.dq.add(gid); dzDoorSoon(); } return { st:'check', P }; }          // (checked again for the game as it is now)
    if(!P.door.ok) return { st:'failed', code:P.door.code, say:P.door.say, P };
    const on = du.a.some(y=> y[0]===P.x) || dzHas(d, P), tP = dzTcP(P), c = d ? dzTcOf(d) : null;
    if(v && v.sets && (tP ? on : P.x <= Math.max(v.sets[0].x, v.sets[1].x))) return dzStk(v, P);          // (two sets of letters on the game, 2026-11-27; tactics beside them, added: the letters' words)
    // letters of theirs here while the record is another packet's Undo that was not of letters of theirs (a review undone, its packet
    // never read on this device): the review's own words (dzThHold; the Theirs fix round 2)
    if(dzLet(P) && d && d.op==='u' && d.x!==P.x && d.th!==1 && !d.rm && dzUndone(du, null)) return { st:'undone', P:null };
    if(dzUndone(du, P)) return d && (v.tc ? v.op!=='u' : d.op!=='u') && v && v.n ? { st:'added', P, n:v.n, lo:d.lo || 0, rl:d.rl || 0 } : { st:'undone', P };          // (never "off" over live marks; its tactics on after an Undo of letters too, 2026-12-01)
    if(!on && dzRvOnly(du, P)) return { st:'rvonly', P };          // (D2: its review on the tab, its marks waiting for room; said by du-, so on every device)
    if(on && d && d.x===P.x && d.op!=='u' && dzThHeld(gid, P)) return { st:'held', P, hk:DZ.th.get(gid).pk || 'theirs' };          // (letters alone held beside the review added, hk which: dzHoldTh; only while the record is the review's own)
    if(on && tP) return !c || c.x < P.x || c.op==='u' ? { st:'lost', P, rm:!!(d && d.rm) } : { st:'added', P, n:v.n, lo:0, rl:0 };          // (tactics: by their own set, 2026-12-01)
    if(on) return !d || d.x < P.x || d.op==='u' ? { st:'lost', P, rm:!!(d && d.op==='u' && d.rm) } : { st:'added', P, n:v.n, lo:d.lo || 0, rl:d.rl || 0 };
    const r = DZ.res.get(gid);
    const lk = v && v.sets ? v.sets.filter(s=> s.op!=='u' && s.live.size).map(s=> s.k) : null, hk = dzLet(P) ? P.pk : 'theirs';          // (lk: the sets of letters on, when two were stacked)
    if(r && r.st==='held' && tP) return { st:'held', P, th:!!c, hk, ek:'tactics' };          // (tactics: over a tactics set already, else a review's or an Undo's record, 2026-12-01)
    if(r && r.st==='off' && tP) return { st:'undone', P };
    if(r && ['long', 'storage', 'odd', 'held'].indexOf(r.st) >= 0) return { st:r.st, P, th:r.st==='held' && !!d && d.th===1 && (lk ? lk.length > 0 : d.op!=='u'), hk, ek:lk && lk.length ? (lk.indexOf(hk) >= 0 ? hk : lk[0]) : d && (d.mi===1 || (v.ks.has('k') && !v.ks.has('o'))) ? 'mine' : 'theirs' };          // (th: held over letters alone, not a review; ek: which)
    return { st:'wait', why:r && r.st==='wait' ? r.why : 'notes', P };
  }
  // ---- Undo, Close: the user's own edits of the records (on every device after its next sync; offline too). No Put back (the user,
  // 2026-11-27, "Simplify Undo"): after Undo, Larry-Duet stays off the game until that game is asked for again ----
  function dzUndoNow(gid, g, k){
    const cur = gnNoteText('an-'+gid), tA = cur ? dzUndoText(cur, null, k) : null, o = dzDuParse(gnNoteText('du-'+gid)), T0 = gnNoteText('lr-'+gid), T = o.r ? dzLrCut(T0, o.r) : T0, V0 = gnNoteText('lv-'+gid), now = Date.now();
    const P = DZ.p.get(gid);
    o.u = [Math.max(now, (o.u ? o.u[0] : 0) + 1, P && P.rq ? P.rq + 1 : 0), 1];          // (later than the request it answers, whatever the clocks)
    if(T!==T0) o.r = null;
    o.w = null;          // (its review's own record goes: it is never the user's)
    return gnBatch(['an-'+gid, 'lr-'+gid, 'lv-'+gid, 'du-'+gid], ()=>{
      if(tA!=null) gnSetNote('an-'+gid, tA, g);
      if(T!==T0) gnSetNote('lr-'+gid, T, g);
      if(V0) gnSetNote('lv-'+gid, '', g);
      gnSetNote('du-'+gid, dzDuText(o), g);
    });
  }
  // the live letters of one set (k) of a stacked record, counted as the lists count them
  function dzKN(gid, k){
    const v = dzLive(gid);
    if(!v) return 0;
    if(k==='tactics') return v.tc || 0;          // (its tactics, 2026-12-01)
    const s = v.sets ? v.sets.find(x=> x.k===k && x.op!=='u') : null;
    return s ? dzTally([...s.live.keys()]) : !v.sets && v.tc && v.d.op!=='u' && !dzTcOnly(v.d) ? v.n - v.tc : 0;
  }
  // the Undo buttons a game's record calls for: lk the sets of letters on (each its own: Undo yours, Undo theirs), tc its tactics on (Undo
  // tactics), all: one Undo for everything (a review, or letters with no tactics beside them: as before 2026-12-01)
  function dzUndoKs(gid){
    const v = dzOn() ? dzLive(gid) : null, U = { lk:[], tc:0, all:false, two:false };
    if(!v || !v.d) return U;
    U.tc = v.tc || 0;
    if(v.sets){ U.lk = v.sets.filter(s=> s.op!=='u' && s.live.size).map(s=> s.k); U.two = U.lk.length===2; return U; }
    if(!U.tc){ U.all = v.op!=='u' && v.n > 0; return U; }
    if(v.d.op!=='u' && !dzTcOnly(v.d) && v.n > U.tc) U.lk = [v.d.th===1 ? dzKOf(v.d) : 'theirs'];
    return U;
  }
  var DZ_TC_TIP = 'Take Larry-Duet\u2019s tactics off this game, on all your devices. Its letters stay, and what you added or changed stays.';
  function dzUndo(k){
    const S = HV_STATE, id = S && hvAnnId() ? String(S.game.id) : '';
    if(!id || !dzOn()) return;
    if(hvCalcOn()) hvCalcEnd('done');
    hvMenuClose();
    if(HV_TAC_BOX) hvTacClose(true);
    hvAnnSave();
    const U = dzUndoKs(id), kk = k==='tactics' ? (U.tc ? k : '') : (k==='mine' || k==='theirs') && U.lk.indexOf(k) >= 0 ? k : '', two = U.two && kk!=='tactics';          // (two sets of letters: k's only, 2026-11-27; its tactics alone, 2026-12-01)
    const a = document.activeElement, inTab = !!(a && a.closest && a.closest('#hv-lr-wrap')), n = kk ? dzKN(id, kk) : dzN(id), had = !!dzLrParts(id);
    if((k==='mine' || k==='theirs' || k==='tactics') && !kk) return;          // (that Undo is not on this game any more: nothing taken off)
    if(!dzUndoNow(id, S.game, kk)){ hvSay('That couldn\u2019t be saved: this browser\u2019s storage is full.'); DZ.err2 = id; hvRenderMoveList(); return; }
    DZ.off = id;
    DZ.offRv = had;          // (the bar says what went: its review too, when its part of the tab was there)
    DZ.offN = n;          // (none: a review whose marks were still waiting for room; decision 11, 2026-11-30)
    DZ.said = id;
    DZ.ver++;
    hvLrDraw();
    hvAnnRefresh();
    hvRenderMoveList();
    hvSay(kk==='tactics' ? 'Larry-Duet\u2019s '+ghoN(n, 'tactic')+(n===1 ? ' is' : ' are')+' off for this game.'+(U.lk.length ? ' Its letters stay.' : '')
      : kk ? 'Larry-Duet\u2019s '+ghoN(n, 'letter')+' of '+(kk==='mine' ? 'yours' : 'theirs')+(n===1 ? ' is' : ' are')+' off for this game.'+(two ? ' Its letters of '+(kk==='mine' ? 'theirs' : 'yours')+' stay.' : '')+(U.tc ? ' Its tactics stay.' : '')
      : had && !n ? 'Larry-Duet\u2019s review is off for this game.' : 'Larry-Duet\u2019s '+(had ? 'review and ' : '')+ghoN(n, 'mark')+(n===1 ? ' is' : ' are')+' off for this game.');
    // (the Undo pressed is gone with them: the keyboard goes to the tab it was in, as Close does)
    const to = inTab ? ['#hv-lr-tab', '#hv-tab-notes', '#hv-tab-moves'] : ['#hv-tab-moves', '#hv-lr-tab', '#hv-tab-notes'];
    const b = to.map(q=> document.querySelector(q)).find(x=> x && x.getClientRects().length);
    if(b) try{ b.focus({ preventScroll:true }); }catch(e){}
  }
  function dzClose(id, x){
    const S = HV_STATE, o = dzDuParse(gnNoteText('du-'+id));
    o.c = [x, Math.max(Date.now(), o.c && o.c[0]===x ? o.c[1] + 1 : 0)];
    gnSetNote('du-'+id, dzDuText(o), S && S.game);
    hvRenderMoveList();
    const f = ['hv-lr-tab', 'hv-tab-notes', 'hv-tab-moves'].map(x=> document.getElementById(x)).find(x=> x && x.getClientRects().length);          // (where Undo still is)
    if(f) try{ f.focus({ preventScroll:true }); }catch(e){}
    hvSay('Closed. Undo stays in the Larry-Duet Review tab.');
  }
  // the bar over the moves, a reminder: what was added, Undo, Close; after Undo, that they are off until the game is left (no Put back)
  function dzBar(){
    const S = HV_STATE, id = S && hvAnnId() && dzOn() && typeof DZ==='object' && DZ ? String(S.game.id) : '';
    if(!id) return null;
    const v = dzLive(id), du = dzDu(id), n = v && v.op!=='u' ? v.n : 0, off = DZ.off===id && !!du.u && du.u[1]===1 && !n, full = DZ.err2===id;
    const cx = v && v.tc && dzTcOf(v.d) && dzTcOf(v.d).x > v.d.x ? dzTcOf(v.d).x : v ? v.d.x : 0;          // (the newest delivery on it: its tactics, when they came later, 2026-12-01)
    if(!off && !full && (!n || (du.c && du.c[0]===cx))) return null;
    if(off && dzTabSeen()) return null;
    const row = hvEl('div', 'dz-bar'), b = (cls, label, fn)=>{ const x = hvEl('button', 'btn-link '+cls, label); x.type = 'button'; x.addEventListener('click', (e)=>{ e.stopPropagation(); fn(); }); row.appendChild(x); return x; };
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Larry-Duet');
    row.setAttribute('aria-live', 'polite');
    if(full && !off){ row.appendChild(hvEl('span', 'dz-bar-t', 'That couldn\u2019t be saved: this browser\u2019s storage is full.')); return row; }
    const had = !!dzLrParts(id), st = v && v.sets && n ? dzStk(v, null) : null, two = st && st.two, one = st && st.one ? st.one : '';          // (two sets of letters stacked: each its own Undo, 2026-11-27)
    const U = dzUndoKs(id), tcn = U.tc, ln = n - tcn;          // (its tactics: their own Undo, 2026-12-01)
    const nk = (k)=> (two.find(s=> s.k===k) || { n:0 }).n, LK = (k)=> k==='mine' ? 'yours' : 'theirs';
    const tip = (k)=> 'Take Larry-Duet\u2019s letters of '+LK(k)+' off this game, on all your devices.'+(two ? ' Its letters of '+LK(k==='mine' ? 'theirs' : 'mine')+' stay, and what you added or changed stays.' : ' What you added or changed stays.');
    row.appendChild(hvEl('span', 'dz-bar-t', off ? (DZ.offRv ? (DZ.offN===0 ? 'Larry-Duet\u2019s review is off.' : 'Larry-Duet\u2019s marks and review are off.') : 'Larry-Duet\u2019s marks are off.') : two ? 'Larry-Duet added '+ghoN(n, 'mark')+': '+ghoN(nk('mine'), 'letter')+' of yours, '+nk('theirs')+' of theirs'+(tcn ? ', '+ghoN(tcn, 'tactic') : '')
      : one && st.offk ? 'Larry-Duet\u2019s letters of '+LK(st.offk)+' are off; '+ghoN(ln, 'letter')+' of '+LK(one)+(ln===1 ? ' stays' : ' stay')+(tcn ? ', and '+ghoN(tcn, 'tactic') : '') : 'Larry-Duet added '+ghoN(n, 'mark')));
    if(!off){
      if(two){ row.classList.add('dz-bar2'); b('dz-undo', 'Undo yours', ()=> dzUndo('mine')).title = tip('mine'); b('dz-undo dz-undo-t', 'Undo theirs', ()=> dzUndo('theirs')).title = tip('theirs'); }
      else if(one) b('dz-undo', one==='mine' ? 'Undo yours' : 'Undo theirs', ()=> dzUndo(one)).title = tip(one);
      else if(U.lk.length){ const k1 = U.lk[0]; b('dz-undo', k1==='mine' ? 'Undo yours' : 'Undo theirs', ()=> dzUndo(k1)).title = 'Take Larry-Duet\u2019s letters of '+LK(k1)+' off this game, on all your devices. Its tactics stay, and what you added or changed stays.'; }
      else if(!tcn) b('dz-undo', 'Undo', ()=> dzUndo()).title = 'Take Larry-Duet\u2019s '+(had ? 'review and ' : '')+'marks off this game, on all your devices. What you added or changed stays.';
      if(tcn){ if(two || one || U.lk.length) row.classList.add('dz-bar2'); b('dz-undo dz-undo-tc', 'Undo tactics', ()=> dzUndo('tactics')).title = DZ_TC_TIP; }          // (its tactics, 2026-12-01)
      b('dz-close', 'Close', ()=> dzClose(id, cx)).title = 'Close this reminder. The marks stay; Undo stays in the Larry-Duet Review tab.';
      if(DZ.said!==id){ DZ.said = id; setTimeout(()=>{ if(HV_STATE===S) hvSay('Larry-Duet added '+ghoN(n, 'mark')+' to this game.'); }, 900); }
    }
    return row;
  }
  // the tab's own line is on screen: the bar doesn't say it a second time
  function dzTabSeen(){ const e = document.getElementById('dz-state'); return !!e && !e.hidden && !!e.querySelector('.dz-line') && e.getClientRects().length > 0; }

  // ---- the Larry-Duet Review tab ----
  function dzClock(ms){ try{ return new Date(ms).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' }); }catch(e){ return ''; } }          // (as pdbTime: 4:09 PM)
  function dzDay(ms, y){ try{ return new Date(ms).toLocaleDateString('en-US', y ? { month:'short', day:'numeric', year:'numeric' } : { month:'short', day:'numeric' }); }catch(e){ return ''; } }
  function dzWhen(ms){ const same = dzDay(ms, true)===dzDay(Date.now(), true); return (same ? 'at ' : dzDay(ms)+' at ')+dzClock(ms); }
  function dzFoot(P){ return P ? 'Larry ('+P.en+' on your Mac) and Claude, '+dzDay(P.at, true)+'. '+(P.pk==='deep' ? 'Larry-Duet\u2019s full analysis.' : 'Larry-Duet\u2019s light review.') : 'Larry and Claude, on your Mac.'; }
  // the review tab in its parts: { before: the user's text in it (or ''), duet: Larry-Duet's review, P } when Larry-Duet's is there as
  // added (its own record lv-, or the tab's whole text when the tab held nothing); null otherwise (it is all the user's, or there is none)
  function dzLrParts(gid){
    if(!dzOn()) return null;
    const T = gnNoteText('lr-'+gid), V = gnNoteText('lv-'+gid), du = dzDu(gid), P = DZ.p.get(gid), of = (q)=> P && q && P.x===q[0] ? P : null;
    if(V) return { before:T, duet:V, P:of(du.w) };
    if(!dzLrLive(T, du.r)) return null;
    const before = dzLrCut(T, du.r), tail = T.slice(before.length);
    return { before, duet:before && tail.indexOf(DZ_LR_SEP)===0 ? tail.slice(DZ_LR_SEP.length) : tail, P:of(du.r) };
  }
  // ---- phase 3 (2026-11-29, ~/duet-work/phase3/CONTRACT.md 2 and 5): what a Mac that knows the automatic reviews says ----
  // its check-in, when it is fresh and knows phase 3 (cv); null: the lines of before
  function dzHb3(){ const hb = typeof DZ==='object' && DZ && DZ.m ? DZ.m.hb : null; return hb && hb.cv >= 1 && Date.now() - hb.at < DZ_LATE ? hb : null; }
  // why the Mac is paused, in the user's words (pr, CONTRACT 2). set: Settings, Game notes, where the switch is beside the words: the
  // sentence pointing there is left out (the main session's decision 4, 2026-11-30)
  function dzPaused(H, set){
    const pr = H.pr, pu = H.pu, at = (ms, s)=> ms ? s+dzWhen(ms)+'.' : '';
    if(pr==='user') return 'Paused by you '+dzWhen(H.since || H.at)+'.'+(set ? '' : ' Turn it back on in Settings, Game notes.');
    if(pr==='mac') return 'Paused on your Mac '+dzWhen(H.since || H.at)+'.';
    if(pr==='codex-tools') return 'Paused: a ChatGPT update changed what Larry can use on your Mac. It needs a look on the Mac.';
    if(pr==='claude-login') return 'Paused: Claude needs a sign-in on your Mac.';
    if(pr==='codex-login') return 'Paused: Larry needs ChatGPT signed in on your Mac.';
    if(pr==='claude-limit') return 'Paused: Claude reached your plan\u2019s usage limit.'+at(pu, ' It tries again ');
    if(pr==='codex-limit') return 'Paused: Larry reached your ChatGPT plan\u2019s usage limit.'+at(pu, ' It tries again ');
    if(pr==='codex-gone') return 'Paused: Larry can\u2019t be reached on your Mac (ChatGPT may be updating). It tries again in a few minutes.';
    if(pr==='engine') return 'Paused: Stockfish isn\u2019t working on your Mac.';
    if(pr==='night') return 'Paused while your Mac adds the night\u2019s CLAMP letters.'+(pu ? ' It goes on by '+dzClock(pu)+'.' : '');
    return 'Paused on your Mac.';
  }
  // a game's lines from a phase 3 check-in (CONTRACT 5): an Ask open, else an automatic review on its way; null: the lines of before.
  // mac: the Mac has the game (in line, asked, on it, held by a pause, or delivered and not read here yet): the tab hides its paste box
  // (the main session's decision 10, 2026-11-30)
  var DZ_IDLE = 35*60e3;          // (the Mac's check-in when idle: every 30 minutes, and 5 more for a tick's own wait)
  function dzLine3(gid, H, rq, Q, newRq){
    const L = dzLine3a(gid, H, rq, Q, newRq), P = DZ.p.get(gid);
    // (done: only while its delivery, listed in the check-in, is not read here yet; done without one: the box comes back)
    if(L && (L.wait || (L.done && H.d.some(y=> y[0]===gid && !(P && P.x >= y[1]))))) L.mac = 1;
    return L;
  }
  function dzLine3a(gid, H, rq, Q, newRq){
    const P = DZ.p.get(gid), PZ = H.st==='paused' ? ' '+dzPaused(H) : '', T = Q ? dzClock(Q[2]) : '';
    if(newRq || (Q && (Q[1]==='asked' || Q[1]==='working') && Q[4]==='deep' && !(P && P.pk==='deep' && P.x > Q[2]))){
      const at = newRq ? rq.at : Q[2], deep = newRq ? rq.pk==='deep' : true;
      // (the Mac is on this game's light review: it finishes and delivers that one first, then the deep one; CONTRACT 4 open point 2)
      if(deep && Q && Q[1]==='working' && Q[4]==='light') return { t:'Asked '+dzWhen(at)+'. Your Mac finishes this game\u2019s light review first (since '+T+'), then starts Larry-Duet\u2019s full analysis.'+PZ, wait:true };
      if(H.st==='working' && H.g===gid) return { t:'Your Mac is on it, since '+dzClock(H.since || H.at)+'. '+(deep ? 'Larry-Duet\u2019s full analysis takes about 70' : 'Larry-Duet\u2019s light review takes about 25')+' minutes.', wait:true };
      if(H.st==='paused' && H.g===gid) return { t:'Your Mac started it at '+(Q && Q[1]==='working' ? T : dzClock(H.since || H.at))+'.'+PZ, wait:true };
      if(Q && Q[1]==='failed' && Q[2] >= at) return { t:'Larry-Duet could not finish this game: '+(DZ_WHY[Q[3]] || 'it stopped')+'.' };
      if(Q && Q[1]==='done' && Q[2] >= at) return { t:'Your Mac finished it '+dzWhen(Q[2])+'. It shows here after Chess Arcade reads it, within about 10 minutes.', done:1 };          // (delivered, its request not taken down yet)
      if(Q && Q[1]==='asked' && Q[3]==='cap') return { t:'Asked '+dzWhen(at)+'. Today\u2019s Asks on your Mac are used up: it starts the next day.', wait:true };
      if(H.st==='paused') return { t:'Asked '+dzWhen(at)+'.'+PZ, wait:true };
      if(Q && Q[1]==='asked') return { t:'Asked '+dzWhen(at)+'. In line for your Mac.', wait:true };
      // (not read by the Mac yet, but it checked in within its idle beat and isn't paused: it is in line at once; decision 1, 2026-11-30)
      if(Date.now() - H.at < DZ_IDLE) return { t:'Asked '+dzWhen(at)+'. In line for your Mac.', wait:true };
      return { t:'Asked '+dzWhen(at)+'. Your Mac starts it when it is on.', wait:true };
    }
    if(!Q || ['queued', 'working', 'done'].indexOf(Q[1]) < 0) return null;
    // a review here already that is this one or newer (letters alone don't count): the lines of before. A done entry's ms is when it
    // was delivered, after its packet was made: its delivery's x in the check-in says which packet it is
    const R = P && !dzLet(P) && !P.bad ? P : null, dx = Q[1]==='done' ? (H.d.find(y=> y[0]===gid) || [])[1] : 0;
    if(R && (Q[1]==='done' ? R.x >= (dx || Q[2] - 6*3600e3) : R.x >= Q[2])) return null;
    if(Q[1]==='working' && H.st==='working' && H.g===gid) return { t:'Your Mac is on it, since '+T+'. '+(Q[4]==='deep' ? 'Larry-Duet\u2019s full analysis takes about 70' : 'Larry-Duet\u2019s light review takes about 25')+' minutes.', wait:true };
    if(Q[1]==='working' && H.st==='paused') return { t:'Your Mac started it at '+T+'.'+PZ, wait:true };
    if(Q[1]==='queued' && Q[3]==='cap') return { t:'In line for your Mac. Today\u2019s automatic reviews on your Mac are used up: it starts the next day.', wait:true };
    if(Q[1]==='queued') return { t:'In line for your Mac.'+PZ, wait:true };
    if(Q[1]==='done') return { t:'Your Mac finished it '+dzWhen(Q[2])+'. It shows here after Chess Arcade reads it, within about 10 minutes.', done:1 };
    return null;
  }
  // the line at the top of the tab: { t, wait }, null: nothing to say
  function dzLine(gid, game){
    if(!dzOn() || !DZ.user || !getLichessToken()) return null;
    const v = dzState(gid, game), M = DZ.m || {}, hb = M.hb, rq = DZ.rq.get(gid), q = hb ? hb.q.find(x=> x[0]===gid) : null, newRq = rq && (!v.P || rq.at > v.P.x);
    if(v.st==='newer') return { t:'A newer Larry-Duet review: reload to update Chess Arcade.' };
    { const H = dzHb3(), L3 = H ? dzLine3(gid, H, rq, q, newRq) : null; if(L3) return L3; }
    if(newRq){
      const deep = rq.pk==='deep';
      if(hb && hb.g===gid && hb.st==='working') return { t:'Your Mac is on it, since '+dzClock(hb.since || hb.at)+'. '+(deep ? 'Larry-Duet\u2019s full analysis takes about 70' : 'Larry-Duet\u2019s light review takes about 25')+' minutes.', wait:true };
      if(!(q && q[1]==='failed' && q[2] >= rq.at)) return { t:'Asked '+dzWhen(rq.at)+'. Your Mac starts it when it is on.', wait:true };
    }
    if(!v.P && q && q[1]==='failed') return { t:'Larry-Duet could not finish this game: '+(DZ_WHY[q[3]] || 'it stopped')+'.' };
    if(v.st==='failed') return { t:'Larry-Duet\u2019s review of this game did not pass a check. Nothing was added: '+v.say+(/\.$/.test(v.say) ? '' : '.') };
    if(v.st==='check') return { t:'A Larry-Duet review is here. Chess Arcade is checking it.' };
    if(v.st==='wait') return { t:v.why==='conflict' ? 'A Larry-Duet review is here. It is added once you have chosen between the two versions of your notes on this game.' : 'A Larry-Duet review is here. Chess Arcade adds it after reading your notes.' };
    if(v.st==='long') return { t:'Larry-Duet\u2019s marks were not added: with them, this game\u2019s analysis would leave fewer than 2,000 of its 10,000 characters for yours. Nothing was changed.' };
    if(v.st==='rvonly') return { t:'Larry-Duet\u2019s review is on this tab. This review\u2019s marks are not added yet: with them, this game\u2019s analysis would leave fewer than 2,000 of its 10,000 characters for yours. They are added once there is room.' };          // ("This review's": the bar may count an earlier delivery's marks; decision 9, 2026-11-30)
    if(v.st==='storage') return { t:'Larry-Duet\u2019s review could not be added: this browser\u2019s storage is full.' };
    if(v.st==='odd') return { t:'Larry-Duet\u2019s review was not added: this game\u2019s analysis could not be read here. Nothing was changed.' };
    const LK = (k)=> k==='mine' ? 'letters of yours' : k==='tactics' ? 'tactics' : 'letters of theirs';          // (the Mine backfill's words mirror the approved Theirs ones, 2026-11-27; tactics, 2026-12-01)
    if(v.st==='held') return { t:v.th ? 'Larry-Duet\u2019s '+(v.hk===v.ek ? 'newer ' : '')+LK(v.hk)+' were not added: this game has Larry-Duet\u2019s '+LK(v.ek)+' already. Nothing was changed.' : 'Larry-Duet\u2019s '+LK(v.hk)+' were not added: this game has a Larry-Duet review already. Nothing was changed.' };          // (words: pictures first; th: over letters of theirs)
    if(v.st==='undone' && v.both) return { t:'Larry-Duet\u2019s letters of yours and of theirs are off for this game, and so is Larry-Duet until you ask it for a review.' };          // (two sets of letters, 2026-11-27)
    if(v.st==='added' && v.offk) return { t:'Larry-Duet\u2019s '+LK(v.offk)+' are off for this game, and so is Larry-Duet until you ask it for a review.' };
    const ud = v.st==='undone' ? (dzLive(gid) || {}).d : null;          // (letters: which, by what the record's Undo took off, else the packet here)
    if(v.st==='undone' && v.P && dzTcP(v.P)) return { t:'Larry-Duet\u2019s tactics are off for this game, and so is Larry-Duet until you ask it for a review.' };          // (2026-12-01)
    if(v.st==='undone') return { t:v.P && dzLet(v.P) ? 'Larry-Duet\u2019s '+LK(ud && ud.th===1 ? dzLetOf(ud, v.P) : v.P.pk)+' are off for this game, and so is Larry-Duet until you ask it for a review.' : 'Larry-Duet\u2019s review and marks are off for this game, and so is Larry-Duet until you ask it for a review.' };          // (no Put back, the user's "Simplify Undo" 2026-11-27: words, pictures first)
    if(v.st==='lost') return { t:v.rm ? 'Larry-Duet\u2019s marks were taken off this game to make room for yours: its analysis holds 10,000 characters.' : 'Larry-Duet\u2019s marks are no longer on this game.' };
    if(v.st==='added'){
      const say = [];
      if(v.lo) say.push((v.lo===1 ? '1 of Larry-Duet\u2019s comments' : v.lo+' of Larry-Duet\u2019s comments')+' did not fit beside yours (2,000 characters a comment).');
      if(v.rl) say.push('Larry-Duet\u2019s review did not fit below yours: this tab holds 10,000 characters. Its marks were added.');
      return say.length ? { t:say.join(' ') } : null;
    }
    return null;
  }
  // something of yours waits on the Mac, and it hasn't checked in for an hour
  function dzLateText(wait){
    const hb = DZ.m && DZ.m.hb, now = Date.now();
    if(!wait || (hb && now - hb.at < DZ_LATE)) return '';
    // (phase 3: none while the Mac adds the night's letters, its check-ins wait then; CONTRACT 5)
    if(hb && hb.cv >= 1 && ((hb.nw[1] && now >= hb.nw[0] && now <= hb.nw[1] + 900e3) || (hb.st==='paused' && hb.pr==='night' && now < hb.pu + 900e3))) return '';
    return hb ? 'Your Mac last checked in '+relTime(hb.at)+'. It makes this review when it is on.' : 'Your Mac hasn\u2019t checked in yet. It makes this review when it is on.';
  }
  // may this game be asked for (phase 3): finished, against a person, no deep review yet, nothing asked; annotated or not (it adds)
  function dzAskable(gid, game){
    if(!DZ_ASK || !dzOn() || !DZ.user || !DZ.m || !DZ.m.desk.length || !game || game._summary || !ghIsStd(game) || ghVsComputer(game) || ['created', 'started', 'aborted', 'noStart'].indexOf(String(game.status || 'started')) >= 0) return false;
    const P = DZ.p.get(gid), rq = DZ.rq.get(gid), H = dzHb3(), Q = H ? H.q.find(x=> x[0]===gid) : null;
    if(Q && (Q[1]==='asked' || Q[1]==='working') && Q[4]==='deep') return false;          // (asked on another device: the Mac has it, CONTRACT 4)
    // (a deep one the Mac finished, its delivery listed and not read here yet: on its way, never asked for again; the review of ba37a37)
    if(Q && Q[1]==='done' && Q[4]==='deep' && H.d.some(y=> y[0]===gid && !(P && P.x >= y[1]))) return false;
    const failed = !!Q && !!rq && Q[1]==='failed' && Q[2] >= rq.at;          // (the Mac could not finish the one asked: it may be asked again, CONTRACT 4)
    return !(P && P.pk==='deep' && !P.bad && !(P.door && !P.door.ok)) && !(rq && (!P || rq.at > P.x) && !failed);
  }
  async function dzAsk(gid, game){
    if(!dzAskable(gid, game) || DZ.asking) return;
    DZ.asking = gid;          // (a second press while the first is on its way, or waits, is not taken)
    let ok = false, sent = false, late = false;
    try{
      // a look running (one starts about 2 s after a game's review opens): the press waits for it, as the pause switch does, then is
      // sent; never dropped without a word (the review of ba37a37, 2026-11-30). The look may have read this game's Ask from another
      // device meanwhile: then nothing is sent and the tab says that line
      for(let i = 0; i < 150 && DZ.busy; i++) await pdbNap(200);
      if(DZ.busy){ late = true; return; }
      if(!dzAskable(gid, game)) return;
      const at = Date.now(), by = gnFnv(dzTk()+navigator.userAgent).slice(0, 6), h = gnFnv(gid+'|'+at+'|deep');
      DZ.busy = true;          // (no look starts while it is written: one would put back a request list without it)
      DZ.run = dzTk();
      sent = true;
      try{
        const r = await dzCall('/api/study/'+DZ.m.desk[0]+'/import-pgn', { method:'POST', body:new URLSearchParams({ pgn:'[Event "Larry-Duet"]\n[Result "*"]\n[ChapterName "rq-'+gid+'"]\n\n{ duet-request v=1 id='+gid+' at='+at+' pk=deep by='+by+' h='+h+' end=1 } *', orientation:'white' }) });
        if(!r.ok) throw dzErr('('+r.status+')');
        DZ.rq.set(gid, { at, pk:'deep' });
        ok = true;
      }catch(e){}
      finally{
        DZ.busy = false;
        // (a look asked for meanwhile: after it; one that came due meanwhile found it busy and stopped: the looks go on, as after a look)
        if(DZ.again){ DZ.again = false; dzSoon(1500, true); } else if(!DZ.timer && dzOnScreen()) dzSoon(Math.max(5000, dzWait() + 500));
      }
    } finally {
      DZ.asking = '';
      hvLrDraw();          // (the keyboard goes to the new line, or stays on the Ask: dzDrawTab)
      const L = dzLine(gid, game);
      if(sent ? !ok : late) hvSay('That didn\u2019t go through. Try again in a minute.');          // (the write failed, or the look still ran after 30 s)
      else if(ok || L) hvSay(L ? L.t : 'Asked.');          // (screen readers hear the new line: decision 12, 2026-11-30)
    }
  }
  // the tab's lines and the Ask. Returns true while the Mac has the game (its paste box is hidden then: decision 10, 2026-11-30)
  function dzDrawTab(gid, game){
    const box = document.getElementById('dz-state');
    if(!box) return false;
    const L = gid ? dzLine(gid, game) : null, ask = gid ? dzAskable(gid, game) : false, late = gid ? dzLateText((L && L.wait) || ask) : '';
    // (a light review in line or on its way here: the Ask is for the deep one; decision 2, 2026-11-30)
    // (and one the Mac finished, delivered but not read here yet: it is on its way too; the review of ba37a37, 2026-11-30)
    const H = ask ? dzHb3() : null, Q = H ? H.q.find(x=> x[0]===gid) : null, lite = !!Q && Q[4]!=='deep' && (Q[1]==='queued' || Q[1]==='working' || (Q[1]==='done' && !!L && !!L.done && !!L.mac));
    const sig = JSON.stringify([L, ask, late, gid, lite]);
    box.hidden = !L && !ask;
    if(box._s===sig) return !!(L && L.mac);
    box._s = sig;
    // (the keyboard was in the box: it stays there, on the Ask drawn again or the new line, never the page's body; decision 12)
    const a = document.activeElement, had = !!a && a!==document.body && box.contains(a), onAsk = had && !!a.closest('.dz-ask');
    box.textContent = '';
    if(L){
      const p = hvEl('div', 'dz-line');
      p.tabIndex = -1;
      p.appendChild(hvEl('span', '', L.t));
      box.appendChild(p);
    }
    if(ask){
      const P = DZ.p.get(gid), p = hvEl('div', 'dz-line dz-ask'), b = hvEl('button', 'btn btn-ghost', 'Ask Larry-Duet');
      b.type = 'button';
      b.addEventListener('click', ()=> dzAsk(gid, game));
      p.append(b, hvEl('span', 'dz-sub', 'Larry-Duet\u2019s full analysis of this game. Your Mac makes it, about 70 minutes.'));
      box.appendChild(p);
    }
    if(late) box.appendChild(hvEl('div', 'dz-late', late));
    if(had){
      // (from the Ask: the Ask drawn again, else the new line; from a line: the line, else the tab's button. Never onto the Ask from
      // anywhere else: an Enter there asks for a 70-minute review; the review of ba37a37, 2026-11-30)
      const tab = document.getElementById('hv-lr-tab'), line = box.querySelector('.dz-line:not(.dz-ask)'), ab = box.querySelector('.dz-ask button');
      const to = box.hidden ? tab : onAsk ? ab || line : line || tab;
      if(to) try{ to.focus({ preventScroll:true }); }catch(e){}
    }
    return !!(L && L.mac);
  }
  // the review tab's view: what it held before, the divider, Larry-Duet's review and its foot (each part read as its own review)
  function dzLrView(view, gid, t){
    // (drawn again whenever any of it differs: the game, its parts, the foot. Two games' reviews of one day used to share a key, so the
    // tab kept the other game's review: 2026-11-30)
    const D = dzLrParts(gid), foot = D ? dzFoot(D.P) : '', k = JSON.stringify([gid, D ? [foot, D.before, D.duet] : null, t]);
    if(view._t===k) return false;
    view._t = k;
    if(!D){ hvLrBlocks(view, t); return true; }
    view.textContent = '';
    const part = (s)=>{ const box = document.createElement('div'); hvLrBlocks(box, s); while(box.firstChild) view.appendChild(box.firstChild); };
    if(D.before){ part(D.before); view.appendChild(hvEl('hr', 'hv-lr-hr')); }
    part(D.duet);
    view.appendChild(hvEl('p', 'hv-lr-p hv-lr-gap dz-foot', foot));
    return true;
  }
  // Repertoire Lab keeps the tab's old name (the user: its own name in Chess Arcade only, 2026-11-25; renamed "Arcade Review" 2026-11-27; RL another time)
  var HV_WAVY = [['hv-note-label', 'Arcade Review', 'Notes'], ['hv-tab-notes', 'Arcade Review', 'Notes']];
  function hvTabWords(){
    const rl = document.documentElement.classList.contains('rl-embed');
    HV_WAVY.forEach(([id, ca, rlw])=>{ const e = document.getElementById(id); if(e && e.textContent!==(rl ? rlw : ca)) e.textContent = rl ? rlw : ca; });
    const t = document.getElementById('hv-tab-notes');
    if(t) t.title = (rl ? 'Notes' : 'Arcade Review')+' (6)';
    const c = document.querySelector('#hvcards-row [data-card="notes"]');
    if(c && c.textContent!==(rl ? 'Notes' : 'Arcade Review')) c.textContent = rl ? 'Notes' : 'Arcade Review';
    if(rl && typeof HV_FOLD==='object' && HV_FOLD && HV_FOLD.notes[2]!=='Notes card'){ HV_FOLD.notes[2] = 'Notes card'; HV_FOLD.head[3] = 'Fold to its first lines (Notes takes the room)'; try{ hvApplyFold(); }catch(e){} }
  }

  // ---- Settings (Game notes): the line, and Sync now ----
  function dzSet(st, err){ DZ.status = st; DZ.err = err || ''; dzRenderSet(); }
  function dzRenderSet(){
    const box = document.getElementById('dz-sync'), t = document.getElementById('dz-sync-text');
    if(!box || !t || !DZ.m) return;
    const M = DZ.m, any = dzOn() && !!getLichessToken() && (DZ.n > 0 || ((M.desk.length || M.parts.length) && M.luser===(DZ.user || M.luser))), st = DZ.status;
    box.style.display = any ? '' : 'none';
    if(!any) return;
    let msg = 'Larry-Duet: ';
    if(st==='csp') msg += 'Chess Arcade can\u2019t reach Lichess from this page, so new reviews can\u2019t load here.';
    else if(st==='scope') msg += 'your Lichess sign-in can\u2019t read studies. Make a new token that also has study:read, and paste it below.';
    else if(st==='bad') msg += 'Lichess doesn\u2019t recognize your sign-in anymore.';
    else msg += ghoN(DZ.n, 'review')+(M.seen ? ', read from Lichess '+dzWhen(M.seen) : '')+'.'
      +(st==='busy' ? ' Reading now\u2026' : st==='error' ? ' The last try didn\u2019t work'+(DZ.err ? ' ('+DZ.err+')' : '')+'; it\u2019ll try again.' : st==='cap' ? ' It waits a while: many reviews were read this hour.' : '');
    if(M.hb && (st==='ok' || st==='' || st==='busy' || st==='none')){
      msg += ' Your Mac checked in '+relTime(M.hb.at)+'.';
      const H = dzHb3();          // (phase 3: paused and why, on a review, how many wait: CONTRACT 5)
      if(H){
        if(H.st==='paused') msg += ' '+dzPaused(H, true);          // (the switch is right here: decision 4, 2026-11-30)
        else if(H.st==='working') msg += ' It is on a review.';
        const n = H.q.filter(x=> x[1]==='asked' || x[1]==='queued').length;
        if(n) msg += ' '+ghoN(n, 'game')+' in line.';
      }
    }
    // the pause switch (CONTRACT 3): what this device's flip waits for (a game on: its end, decision 13), or that it failed
    const ps = dzPauseOk(), H5 = dzHb3(), pzd = !!H5 && H5.st==='paused';
    // (the Mac paused for another reason (a sign-in, a usage limit, the night ...): the switch keeps it paused after that, and never
    // says it "pauses" when the line beside it says it is paused; the review of ba37a37, 2026-11-30, CONTRACT 5 (15))
    const other = pzd && H5.pr!=='user';
    let pzs = '';
    if(ps && DZ.pzLater!=null) pzs = DZ.pzLater===1 ? (other ? ' Waits until your game ends, then keeps reviews paused.' : ' Waits until your game ends, then pauses.') : ' Waits until your game ends, then turns reviews back on.';
    else if(ps && DZ.pzErr && Date.now() - DZ.pzErr < 60e3) pzs = ' That didn\u2019t go through. Try again in a minute.';
    else if(ps && M.pz && M.pz.at > M.hb.pz[0]) pzs = M.pz.on===1 ? (other ? ' Your Mac stays paused until you turn reviews back on.' : ' Your Mac pauses at its next look.') : other ? '' : ' Your Mac goes on at its next look.';
    msg += pzs;
    DZ.pzLine = pzs;
    const bad = [];
    DZ.p.forEach(P=>{ if(P.bad || (P.door && !P.door.ok)) bad.push(P); });
    if(bad.length) msg += ' '+bad.length+' did not pass a check: '+bad.sort((a, b)=> b.x - a.x).slice(0, 3).map(P=>{ const g = dzGame(P.id); return (g ? 'vs '+ghOppName(ghPlayers(g, ghMe()).opp)+' ('+dzDay(g.createdAt || P.at)+')' : 'a game not loaded here'); }).join(', ')+(bad.length > 3 ? ' and '+(bad.length - 3)+' more' : '')+'.';
    if(t.textContent!==msg) t.textContent = msg;
    // (the dot: amber while the Mac says it is paused, whatever the reason, as the other lines' dots do; decision 5, 2026-11-30)
    box.dataset.state = st==='error' || st==='bad' || st==='scope' ? 'error' : st==='busy' ? 'busy' : st==='csp' || st==='off' ? 'off' : pzd ? 'paused' : 'ok';
    // (a button going away while it has the keyboard: the keyboard goes to the line it sits in, never the page's body, never the other
    // button: an Enter there would do something else)
    const keep = (b)=>{ if(b && document.activeElement===b){ t.tabIndex = -1; try{ t.focus({ preventScroll:true }); }catch(e){} } };
    // Sync now: while it reads, it stays where it is, off (aria-disabled), so the keyboard stays on it after Enter (the review of
    // ba37a37, 2026-11-30: hidden, the keyboard fell to the page's body); gone only where it cannot read at all
    const sn = document.getElementById('dz-sync-now'), snGone = st==='csp' || st==='off';
    if(snGone) keep(sn);
    sn.style.display = snGone ? 'none' : '';
    if((sn.getAttribute('aria-disabled')==='true')!==(st==='busy')){ if(st==='busy') sn.setAttribute('aria-disabled', 'true'); else sn.removeAttribute('aria-disabled'); }
    const pb = document.getElementById('dz-pause');
    if(pb){
      const will = DZ.pzLater!=null ? DZ.pzLater : M.pz && M.pz.on===1 ? 1 : 0;          // (a flip waiting for the game's end: its words already)
      const show = ps && ['csp', 'off', 'bad', 'scope'].indexOf(st) < 0, w = will===1 ? 'Turn reviews back on' : other ? 'Keep reviews paused' : 'Pause reviews', wait = Date.now() - DZ.pzAt < 30e3 || !!DZ.pzGo;
      if(!show) keep(pb);
      if(pb.hidden!==!show) pb.hidden = !show;
      if(pb.textContent!==w) pb.textContent = w;
      // (one flip every 30 s. aria-disabled, not disabled: the keyboard stays on the button after Enter, never the page's body; decision 12)
      if((pb.getAttribute('aria-disabled')==='true')!==wait){ if(wait) pb.setAttribute('aria-disabled', 'true'); else pb.removeAttribute('aria-disabled'); }
    }
  }
  // ---- the pause switch (phase 3, CONTRACT 3): a chapter pz-mac in the desk; the Mac reads it at its next look and says it obeyed (pz) ----
  function dzPauseOk(){ return dzOn() && !!getLichessToken() && !!DZ.user && !!DZ.m && DZ.m.desk.length > 0 && !!DZ.m.hb && DZ.m.hb.cv >= 1 && DZ.m.luser===DZ.user; }
  // w: the button's words when it was pressed. The way it goes is the one those words said, decided at the press: a look running then
  // may read another device's newer chapter, and a second press while the first waits is not taken (2026-11-30)
  async function dzPause(w){
    if(!dzPauseOk() || Date.now() - DZ.pzAt < 30e3 || DZ.pzGo) return;
    const pb = document.getElementById('dz-pause'), seen = typeof w==='string' ? w : pb ? pb.textContent : '';
    const on = seen==='Turn reviews back on' ? 0 : seen==='Pause reviews' || seen==='Keep reviews paused' ? 1 : DZ.m.pz && DZ.m.pz.on===1 ? 0 : 1;
    // a game on (Play Online): nothing goes to Lichess then. The flip waits for the game's end, said plainly, and is written after it; a
    // press while it waits takes it back (decision 13, 2026-11-30)
    if(dzGameOn() || DZ.pzLater!=null){
      const cur = DZ.m.pz && DZ.m.pz.on===1 ? 1 : 0;
      DZ.pzLater = on===cur ? null : on;
      DZ.pzErr = 0;
      if(DZ.pzLater!=null) dzPzWait(); else { clearTimeout(DZ.pzT); DZ.pzT = 0; }
      dzRenderSet();
      dzPzSay();
      return;
    }
    DZ.pzAt = Date.now(); DZ.pzErr = 0; DZ.pzGo = 1;          // (the 30 s start at the press: the button is off while it waits)
    dzRenderSet();
    try{
      for(let i = 0; i < 150 && DZ.busy; i++) await pdbNap(200);          // (a look running: after it)
      if(DZ.busy || !dzPauseOk()){ DZ.pzErr = Date.now(); return; }
      const M = DZ.m;
      if((M.pz && M.pz.on===1 ? 1 : 0)===on) return;          // (the switch says so already: another device's chapter, read by that look)
      const at = Math.max(Date.now(), (M.pz ? M.pz.at : 0) + 1), by = gnFnv(dzTk()+navigator.userAgent).slice(0, 6), h = gnFnv('pause|'+on+'|'+at);
      DZ.busy = true;
      DZ.run = dzTk();
      try{
        const r = await dzCall('/api/study/'+M.desk[0]+'/import-pgn', { method:'POST', body:new URLSearchParams({ pgn:'[Event "Larry-Duet"]\n[Result "*"]\n[ChapterName "pz-mac"]\n\n{ duet-pause v=1 on='+on+' at='+at+' by='+by+' h='+h+' end=1 } *', orientation:'white' }) });
        if(!r.ok) throw dzErr('('+r.status+')');
        M.pz = { at, on, me:1 };
        dzSaveM();
      }catch(e){ if(dzGameOn()){ DZ.pzLater = on; dzPzWait(); } else DZ.pzErr = Date.now(); }          // (a game began meanwhile: after it)
      finally{
        DZ.busy = false;
        if(DZ.again){ DZ.again = false; dzSoon(1500, true); }
      }
    } finally {          // (also after a press the look made needless, or one that could not wait: the button and the line said again)
      DZ.pzGo = 0;
      dzRenderSet();
      dzPzSay();
      setTimeout(dzRenderSet, 30500); setTimeout(dzRenderSet, 60500);
      try{ hvLrDraw(); }catch(e){}
    }
  }
  // a flip waiting for the game's end: tried every 5 s, written once the game is over (and 30 s after the last flip); dropped on a sign-out
  function dzPzWait(){
    clearTimeout(DZ.pzT);
    DZ.pzT = setTimeout(()=>{
      DZ.pzT = 0;
      if(DZ.pzLater==null) return;
      if(!dzPauseOk()){ DZ.pzLater = null; dzRenderSet(); return; }
      if(dzGameOn() || DZ.pzGo || Date.now() - DZ.pzAt < 30e3){ dzPzWait(); return; }
      const on = DZ.pzLater;
      DZ.pzLater = null;
      dzPause(on===1 ? 'Pause reviews' : 'Turn reviews back on');
    }, 5000);
  }
  // screen readers hear what the press changed: the switch's own sentence, else the whole line (decision 12, 2026-11-30)
  function dzPzSay(){
    const e = document.getElementById('dz-say'), t = document.getElementById('dz-sync-text');
    if(!e) return;
    const say = (DZ.pzLine || '').trim() || (t ? t.textContent : '');
    clearTimeout(DZ.sayT);
    e.textContent = '';
    DZ.sayT = setTimeout(()=>{ e.textContent = say; }, 60);
  }
  function dzTokenChanged(){
    if(!dzOn() || !DZ.m) return;
    DZ.lookAt = DZ.failAt = 0; DZ.rq = new Map();
    const tk = dzTk();
    dzOwner(tk && DZ.m.tk===tk ? DZ.m.user : '').then(()=>{ dzArrived(); if(tk) dzSoon(3500); });
    dzSet('');
  }
  (function dzBoot(){
    hvOnGame(hvTabWords);          // (Repertoire Lab's words too: before anything else)
    const b = document.getElementById('dz-sync-now');
    if(b) b.addEventListener('click', ()=>{ if(b.getAttribute('aria-disabled')==='true') return; DZ.badc.clear(); DZ.failAt = 0; dzSoon(200, true); });          // (off while it reads)
    const pz = document.getElementById('dz-pause');
    if(pz) pz.addEventListener('click', (e)=> dzPause(e.currentTarget.textContent));          // (the pause switch, phase 3: the way its words said when pressed)
    document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) dzShown(); });
    document.addEventListener('securitypolicyviolation', (e)=>{ try{ if(e.originalPolicy && !rlCspAllows(e.originalPolicy, 'lichess.org')) DZ.csp = true; }catch(x){} });
    setTimeout(async ()=>{
      hvTabWords();
      if(!dzOn()) return;
      // nothing kept before on this browser: no database made until there is something to keep
      let none = false;
      try{ if(typeof indexedDB.databases==='function') none = !(await Promise.race([indexedDB.databases(), pdbNap(3000).then(()=> [{ name:DZ_DBN }])])).some(x=> x && x.name===DZ_DBN); }catch(e){ none = false; }
      DZ.m = dzCleanM(none ? null : (await dzIn8(dzIdb().then(db=> db ? hrsAll(db, 'm') : []), [])).find(x=> x && x.k==='state'));
      await dzOwner(DZ.m.tk && DZ.m.tk===dzTk() ? DZ.m.user : '');
      DZ.loaded = true;
      hvOnGame(()=>{ const S = HV_STATE; if(DZ.off && !(S && S.game && String(S.game.id || '')===DZ.off)) DZ.off = ''; DZ.err2 = ''; dzShown(); });
      hvOnLeave(()=>{ DZ.off = ''; DZ.said = ''; DZ.err2 = ''; });
      hvOnPane(()=>{ if(DZ.off && HV_STATE) hvRenderMoveList(); });          // (the bar says it's off where the tab isn't on screen)
      try{
        DZ.bc = new BroadcastChannel('wavyChessPrepDuet');
        DZ.bc.onmessage = async (e)=>{          // another tab read or checked something: the copy here follows
          if(!e.data || e.data.o!==DZ.user || !DZ.user) return;
          if(e.data.look){ DZ.lookAt = Date.now(); const d2 = await dzIdb(); if(d2){ const M = dzCleanM((await hrsAll(d2, 'm')).find(x=> x && x.k==='state')); if(M.seen > DZ.m.seen) DZ.m = M; } }
          const d = await dzIdb(), user = DZ.user;
          if(!d) return;
          let n = 0;
          for(const id of Array.isArray(e.data.ids) ? e.data.ids.slice(0, 200) : []){
            const r = await new Promise(res=>{ try{ const q = d.transaction('p').objectStore('p').get(user+'/'+id); q.onsuccess = ()=> res(q.result || null); q.onerror = ()=> res(null); }catch(x){ res(null); } });
            const P = r && r.o===user && DZ.user===user ? dzKept(r) : null, cur = P && DZ.p.get(P.id);
            if(P && dzHoldTh(P, cur)){ n++; continue; }          // (letters of theirs alone beside a review here: held, dzHolder)
            if(P && cur && P.x===cur.x && P.door && cur.door && P.door.v < cur.door.v) continue;          // (an older build's verdict from another tab never replaces this one's: else each checks again what the other wrote, without end; 2026-12-01)
            if(P && (!cur || P.x > cur.x || (P.x===cur.x && JSON.stringify([P.door, P.nok])!==JSON.stringify([cur.door, cur.nok])))){ DZ.p.set(P.id, P); DZ.dq.add(P.id); n++; }
          }
          DZ.n = DZ.p.size;
          if(n || e.data.look) dzArrived();
        };
      }catch(e){ DZ.bc = null; }
      dzRenderSet();
      if(DZ.n) dzArrived();
      dzShown();
    }, 0);
  })();

