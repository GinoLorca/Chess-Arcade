  /* ---- Train it on the puzzle board (2026-12-20; SPEC 4-7, stage 1): a run of a structure's positions (SP_PLAY.home 'ps', the
     round's door 'ps') on the runner Find the plan uses (gzStartCurrent, gzRecord, gzLadder ...), with its own words (SPEC 5);
     one judge for both doors (plTry: the record's own moves and scores, never an engine while you answer); once answered the
     plan block (trReveal: the plan, the board fact, the plan's words, Read the plan); and the ways out: the structure's page
     with its scroll and the keyboard on the Start pressed (trHome, trBack; and a run left any other way ends there), the master
     game (trOpenMaster), the plan in the Plan Explorer (trReadPlan). Stage 1 has master positions only (src 'm'): the words of
     your own positions come with stage 2 ---- */
  // a move of the round's position by name: "21.Nc5", "14...Qd8"
  function trName(R, uci){
    const q = Number(R.replay.G.q) || 0;
    try{ const st = hvStateFromFen(R.replay.P.fen), x = pzApplyUCI(st, String(uci)); return wdMoveName(q + 1, pzMoveToSAN(st, x.move, x.next)); }catch(e){ return String(uci); }
  }
  // a move on a plan position (gzTryMove's branch, SPEC 6.2), judged from a record: the item itself (Train it) or the one Find the
  // plan's copy carries (P.rec, stage 2); with none, Find the plan's live check (wdpTry). Right: the solution, or a move within 0.25
  // of the best (ok: the solution drawn as a green arrow beside it); close: 0.25 to 0.50 behind (ok2: c at once, the board goes
  // back, no red flash; at Find the plan's door only with TR_FTP_BANDS); else wrong (x at once): your game move says so, a move
  // the search named (top) says how far behind it is, any other is 0.50 or more behind at that search
  function plTry(move){
    const R = roundPz, rp = R.replay, P = rp.P, rec = P.tr ? P : (P.rec || null);
    if(!rec || !Array.isArray(rec.top)) return wdpTry(move);
    if(R.done || R.wdpBusy) return;
    const ftp = rp.door!=='ps', G = rp.G, st = R.state, nm = (u)=> gzCastleNorm(st, String(u || ''));
    const nu = nm(gzUci(move)), sol = nm(rec.sol);
    if(nu===sol){ pzApplySolverMove(move); return; }
    const top = rec.top.filter(x=> Array.isArray(x) && x.length >= 2), has = (L)=> Array.isArray(L) && L.some(u=> nm(u)===nu);
    const row = top.find(x=> nm(x[0])===nu), b0 = top.length ? Number(top[0][1]) : NaN;
    const behind = row && isFinite(b0) && isFinite(Number(row[1])) && Math.abs(b0) < 9000 && Math.abs(Number(row[1])) < 9000 ? ((b0 - Number(row[1])) / 100).toFixed(2) : '';          // (never from a mate score)
    let after = null;
    try{ after = pzApplyMoveRaw(st, move); }catch(e){ after = null; }
    const name = wdMoveName((Number(G.q) || 0) + 1, after ? pzMoveToSAN(st, move, after) : nu);
    if(has(rec.ok)){
      R.trGood = nu;
      marksPz.arrows.push({ from:pzAlgToIdx(sol.slice(0, 2)), to:pzAlgToIdx(sol.slice(2, 4)), color:'#2ecc71' });      // the solution beside yours
      if(ftp && row && isFinite(b0)){
        const sg = st.turn==='w' ? 1 : -1, sc = (cp)=> Math.abs(cp) >= 9000 ? { type:'mate', value:(cp > 0 ? 1 : -1)*(10000 - Math.abs(cp))*sg } : { type:'cp', value:cp*sg };
        R.wdpGood = { u:nu, b:sc(b0), y:sc(Number(row[1])), rec:1 };          // (White's side, as wdpAsk's)
      }
      gzEndSolved(move, 'That works too: '+name+' is within 0.25 of '+trName(R, sol)+' (the green arrow).');
      return;
    }
    if(G.gm && nu===nm(G.gm)){ wdpWrong(R, nu, 'That\u2019s the move you played in the game.'); return; }
    if(has(rec.ok2) && behind && (!ftp || TR_FTP_BANDS)){
      R.close = true;
      if(!R.failed) gzRecord();
      clearTimeout(pzWrongTimer);
      pzStatusEl.style.color = '';
      pzStatusEl.textContent = 'Close: '+behind+' behind '+(ftp ? 'the engine\u2019s move' : 'the best')+'. Try again, or View the solution.';
      renderBoardPz();
      return;
    }
    if(ftp) wdpWrong(R, nu, 'Not the plan: '+name+' is '+(behind || '0.50 or more')+' behind the engine\u2019s move. Try again.');
    else wdpWrong(R, nu, 'Not the move: '+(behind || '0.50 or more')+' behind the best. Try again.');
  }
  // the HUD's line: "Position 1 of 3 . Train it . Isolated d-pawn" (the Again pass: "Again: 2 you missed . 1 of 2 . ...")
  function trHudLine(rp){
    return (rp.again ? 'Again: '+rp.total+' you missed \u00b7 '+rp.pos+' of '+rp.total : 'Position '+rp.pos+' of '+rp.total)+' \u00b7 '+rp.label+' \u00b7 '+psName(rp.P.st[0]);
  }
  // the meta card (gzMeta's last word): a master position's game, its players White first (gzNames), "Train it" until answered,
  // then who checked it
  function trMeta(R){
    const rp = R.replay, G = rp.G, P = rp.P, q = Number(G.q) || 0, sub = document.getElementById('pz-meta-gzsub');
    if(!trMasterG(G)){          // (stage 2) your own position: gzMeta's title ("From your game . move 19 . Middlegame"), game row and players; this line
      if(sub) sub.textContent = R.done ? 'Found by '+trBy(P)+' ('+(Number(P.nd) > 0 ? Number(P.nd) : 400000).toLocaleString('en-US')+'\u00a0nodes)' : 'Train it';          // (stage 3) "400,000 nodes" kept together
      if(!(rp.g && rp.g.players) && ccIsId(String(G.id)) && Array.isArray(R.players) && R.players.length===2){          // (stage 3 review, page-3) a chess.com game this device doesn't have: you as chess.com knows you (trMyName), never the Lichess name
        const i = G.me==='b' ? 1 : 0, nm = trMyName(G), pl = document.getElementById('pz-meta-players');
        if(pl && R.players[i].name!==nm){ pl.textContent = ''; R.players.forEach((p, k)=>{ if(k) pl.appendChild(document.createElement('br')); pl.appendChild(document.createTextNode((k===i ? nm : (p.name || '?'))+(p.rating!=null ? ' ('+p.rating+')' : ''))); }); }
      }
      return;
    }
    const t = document.getElementById('pz-meta-gz'), row = document.getElementById('pz-meta-game-row'), gm = document.getElementById('pz-meta-game');
    if(t) t.textContent = 'From a master game \u00b7 move\u00a0'+Math.ceil((q + 1) / 2);          // move and its number on one line (a no-break space)
    if(sub) sub.textContent = R.done ? 'Checked by '+trBy(P) : 'Train it';
    if(row) row.style.display = '';
    if(gm) gm.textContent = String(G.ev).indexOf(String(G.yr)) < 0 ? G.ev+' \u00b7 '+G.yr : String(G.ev);          // the year once (an event named with it)
  }
  // the result line (also the box's title): what you played, right or how
  function trResultWords(R){
    const P = R.replay.P, sol = String(P.sol);
    if(R.phRevealed) return 'Solution shown: '+trName(R, sol);
    const yours = R.trGood || sol, nm = trName(R, yours);
    if(R.failed) return 'Right after a miss: '+nm;
    if(R.close) return 'Close, then right: '+nm;
    const ok = Array.isArray(P.ok) ? P.ok.map(String) : [];
    const also = (Array.isArray(P.top) ? P.top : []).map(x=> Array.isArray(x) ? String(x[0]) : '').filter(u=> u && u!==yours && ok.indexOf(u) >= 0);
    return also.length ? 'Right: '+nm+'. Also right: '+also.map(u=> trName(R, u)).join(', ')+'.' : 'Right: '+nm;
  }
  // the sub line: the master's move and how good it was, the best move (and the plan move when it isn't the best), then the ladder's
  // next day and, on the run's last round, the run (gzSubLine's own words); the plan block and the badge are filled with it
  function trSubLine(R){
    const P = R.replay.P, top = Array.isArray(P.top) ? P.top.filter(x=> Array.isArray(x)) : [];
    trReveal(R);
    trBadgeAfter(R);
    let t = '';
    if(!trMasterIt(P) && top.length){          // (stage 2) your own position: your move, its score and the game's result; Stockfish 16's best (and the plan move)
      const best = String(top[0][0]), sc = trSc(top[0][1]), my = Array.isArray(P.my) ? P.my : [], sol = String(P.sol), res = { loss:'lost', draw:'drew', win:'won' }[R.replay.G.res];
      t = 'In the game: '+trName(R, String(my[0] || ''))+', '+sc+' \u2192 '+trSc(my[1])+(res ? ', '+res : '')+'. Stockfish 16: '+trName(R, best)+', '+sc+' after it'+(best!==sol ? '; '+trName(R, sol)+', the plan move, is within 0.25 of it' : '')+'.';
    }
    else if(trMasterIt(P) && top.length){
      const by = trBy(P), best = String(top[0][0]), sc = trSc(top[0][1]), mu = String(Array.isArray(P.my) ? P.my[0] : ''), sol = String(P.sol);
      const pm = best!==sol && mu!==sol ? '; '+trName(R, sol)+', the plan move, is within 0.25 of it' : '';
      if(mu===best) t = 'In the game: '+trName(R, mu)+', the best move here ('+sc+', '+by+')'+pm+'.';
      else if((P.ok || []).map(String).indexOf(mu) >= 0) t = 'In the game: '+trName(R, mu)+', also right (within 0.25 of '+trName(R, best)+', '+sc+', '+by+')'+pm+'.';
      else t = 'In the game: '+trName(R, mu)+', '+trSc(P.my[1])+'. '+by+': '+trName(R, best)+', '+sc+' after it'+pm+'.';
    }
    const A = GZ.A.get(P.f);
    if(A && A.lv >= GZ_LEARNED) t += ' Learned.';
    else if(A && A.due > 0) t += ' Next: '+trDay(gzDayTs(A.due))+'.';          // (stage 2) "Nov 21" kept together
    const S = SP_PLAY;
    if(gzRunLast()){ t += ' Run done: '+Array.from(S.first.values()).filter(c=> c==='s').length+' of '+S.n0+' on the first try.'; TRS.end = S; trsSoon(); }          // (stage 3) the last round's result shown: a sync write is asked (SPEC 10)
    return t.trim();
  }
  // the plan block (#pz-wdp, the box shows a copy): your right move's plan by its signature (the lowest), else the solution's (the
  // item's pl); its title with the role's color, "Also right: <sol> is the plan move." when yours carries out none, the board fact
  // of the move shown (SPEC 7), the plan's words, and Read the plan
  // (fix round 2, 2026-12-21) a text with each word that holds a hyphen (the d5-pawn, e-files, d4-d5) in a span that never breaks
  // (.tr-nw), so a line never ends at its hyphen; the words themselves are unchanged
  function trNoBreak(el, s){
    String(s).split(/(\S*\w-\w\S*)/).forEach((x, i)=>{ if(x) el.appendChild(i % 2 ? ghEl('span', 'tr-nw', x) : document.createTextNode(x)); });
    return el;
  }
  // a plan's title for the move on the board: "Break with {e3-e4}" names the usual pawn move, so when the pawn came from another square
  // of that file the title says that one ("Break with {e2-e4}")
  function trPlanT(s, fen, mv, mm){
    const u = (q)=> mm ? wdFlipSq(q) : q, f = u(String(mv).slice(0, 2)), t = u(String(mv).slice(2, 4));
    if(!/^p$/i.test(psPieceAt(fen, String(mv).slice(0, 2)))) return s;
    return String(s).replace(/\{([a-h])[1-8]-([a-h][1-8])\}/g, (all, x, y)=> y===t && x===f.charAt(0) ? '{'+f+'-'+t+'}' : all);
  }
  function trReveal(R){
    const box = document.getElementById('pz-wdp'), rp = R && R.replay, P = rp && rp.P;
    if(!box || !P || !Array.isArray(P.st)) return;
    box.textContent = '';
    box.classList.add('tr-rev');
    const card = P.st[0], m = Number(P.st[1]) || 0, role = P.st[2], PL = plOf(card), L = PL && Array.isArray(PL[role]) ? PL[role] : [];
    let mv = String(P.sol), i = Number(P.pl) || 0, also = false;
    if(!R.phRevealed && R.trGood){
      const s = plSig(P.fen, R.trGood, card, role, m);
      if(s.length){ mv = R.trGood; i = s[0]; } else also = true;
    }
    const plan = L[i], lib = psLib(card);
    if(!plan || !lib){ box.hidden = true; return; }
    const mm = plM(card, m), row = ghEl('div', 'wdp-chips'), c = ghEl('span', 'wdp-cat'), sw = ghEl('i', 'ps-sw is-'+role);
    sw.setAttribute('aria-hidden', 'true');
    c.appendChild(sw);
    c.appendChild(trNoBreak(ghEl('span'), psSay(trPlanT(plan.t, P.fen, mv, mm), mm, lib.fen)));          // ONE child (the chip is inline-flex: "Hold c5 with " and "b2-b4" were two items)
    row.appendChild(ghEl('span', 'ps-k', 'The plan'));
    row.appendChild(c);
    box.appendChild(row);
    if(also) box.appendChild(trNoBreak(ghEl('p', 'wdp-why'), 'Also right: '+trName(R, P.sol)+' is the plan move.'));
    const f = plFacts(P.fen, mv, Number(rp.G.q) || 0);
    if(f) box.appendChild(trNoBreak(ghEl('p', 'wdp-why'), f));
    const own = (plSigTests(P.fen, mv, card, role, m).find(x=> x[0]===i) || [0, {}])[1].say, does = typeof own==='string' && own ? own : plan.does;
    if(does) box.appendChild(trNoBreak(ghEl('p', 'wdp-why'), psSay(does, mm, lib.fen)));
    const lk = ghEl('div', 'wdp-links'), b = ghEl('button', 'btn-link tr-pl');
    b.appendChild(trNoBreak(ghEl('span'), 'Read the plan: '+psName(card)));          // ONE child: on a touch screen the link is inline-flex, and two children ("Isolated ", "d-pawn") were two flex items that lost the space
    b.type = 'button'; b.dataset.id = card; b.dataset.role = role; b.dataset.i = String(i);
    lk.appendChild(b);
    box.appendChild(lk);
    box.hidden = false;
  }
  // the badge once answered: the best move's score
  function trBadgeAfter(R){
    const P = R.replay.P, lab = document.querySelector('#pz-rating-badge .pz-rating-label'), val = document.getElementById('pz-my-rating');
    if(lab) lab.textContent = 'Best move';
    if(val) val.textContent = trSc(Array.isArray(P.top) && Array.isArray(P.top[0]) ? P.top[0][1] : null) || '\u2014';
  }
  // the banner and the back link for a run (gzPlayUi's branch): Next position / Back to <structure>, Skip, "<- <structure>"; home
  // is written as data-nav="history" (Game History is still on the structure's page)
  function trPlayUi(){
    const last = gzRunLast(), to = 'Back to '+psName(SP_PLAY.card), nx = document.getElementById('pz-next');
    if(last) nx.replaceChildren(trNoBreak(ghEl('span'), to)); else nx.textContent = 'Next position';          // ("the d-pawn" never breaks at its hyphen; ONE child: a button can be a flex box)
    document.getElementById('pz-skip').textContent = 'Skip';
    [pzResultBanner, pzErrorBanner].forEach(b=>{
      const btn = b.querySelector('.btn-row button[data-nav]');
      if(!btn) return;
      btn.dataset.nav = 'history';
      btn.replaceChildren(trNoBreak(ghEl('span'), to));
      btn.style.display = last && b===pzResultBanner ? 'none' : '';          // Next says it already
    });
    const back = document.querySelector('#view-play-puzzle > .back-link');
    if(back){ back.dataset.nav = 'history'; back.textContent = '\u2190 '+psName(SP_PLAY.card); }
  }
  // the "solved it" box goes with the run: a board left with it open (the browser's Back) would leave it over the next screen, its
  // Enter taking the Start's (R20's way: Look at the board)
  function trBoxOff(){
    const ov = document.getElementById('next-overlay'), lk = document.getElementById('next-review');
    if(ov && lk && ov.classList.contains('active')) lk.click();
  }
  // the end of a run (gzHome's branch): back to the structure's page as it was (end: the whole run; stage 3 asks a sync write then)
  function trHome(end){
    trBoxOff();
    if(SP_PLAY && SP_PLAY.kind==='game'){ SP_PLAY = null; spPlayUi(); }
    showView('history');
    trBack();
    trsSoon();          // (stage 3) the run ends: a sync write is asked (SPEC 10)
  }
  // back on the structure's page: where it was scrolled to and the keyboard on the Start pressed, once (gzBack's pattern)
  function trBack(){
    const B = TR.back;
    TR.back = null;
    if(!B || currentView!=='history') return;
    const put = ()=>{
      if(currentView!=='history' || GH_UI.pcard!==B.card) return;
      window.scrollTo({ top:B.y });
      const el = document.querySelector('#ps-page-body [data-fid="train|'+B.role+'"]');
      if(el && el.offsetParent) try{ el.focus({ preventScroll:true }); }catch(e){}
    };
    let n = 4;          // (batch 1: a page left at its very end: the room below its end (fl-room) comes back a frame or two after the page)
    const again = ()=>{ put(); if(--n && window.scrollY < B.y - 1) requestAnimationFrame(again); };
    put();
    requestAnimationFrame(again);
  }
  // Open the game on a master position (gzOpenGame's branch): the run ends, the game opens in the review at the position (as the
  // Plan Explorer opens its games: plOpenGame's object); its Back (plReturn) puts the page back and the keyboard on the Start pressed
  function trOpenMaster(R){
    const G = R.replay.G, P = R.replay.P, B = TR.back || {}, color = G.me==='b' ? 'black' : 'white';
    if(SP_PLAY && SP_PLAY.kind==='game'){ SP_PLAY = null; spPlayUi(); }
    trsSoon();          // (stage 3) the run ends: a sync write is asked (SPEC 10)
    TR.back = null;
    const game = { id:'pm-'+G.mid, variant:'standard', moves:G.mv, players:{ white:{ user:{ name:G.w } }, black:{ user:{ name:G.b } } },
      winner:G.res==='1-0' ? 'white' : G.res==='0-1' ? 'black' : undefined,
      _model:{ id:G.mid, site:'', color, ev:G.ev, yr:G.yr, res:G.res, back:psName(P.st[0]), ret:{ y:B.y!=null ? B.y : null, top:null, fid:'train|'+(B.role || P.st[2]) } } };
    hvOpen(game, null, { at:{ ply:Number(G.q) || 0 }, flip:color==='black' });
  }
  // (stage 3 review, L2) your name in a game of yours as its site knows you, as Game History's summary rows name you
  // (ghGameFromSummary): chess.com's name for a chess.com game, the Lichess name for a Lichess one, else "You"
  function trMyName(G){ return ccIsId(String(G.id)) ? (ghCcUp() && ccName()) || 'You' : GH_STATE.username || 'You'; }
  // (stage 3 review, L2; SPEC 8's amendment of 2026-12-24) the game of your own position on a device whose list doesn't have it
  // (a record read from the study on an iPad with no chess.com name): made from the record, as trOpenMaster makes a master's: its
  // moves up to the position, its players and ratings, date, result, site and id, your side. Open the game opens it at the
  // position (gzOpenGame, through ghOpenGame: a Lichess game is still fetched whole when it can be). A summary (_summary: Larry-Duet
  // leaves it alone); _trq (the position's ply): nothing of it is kept, as a master game's: no analysis record read or written on
  // it (hvAnnId: its moves stop at the position, the record's marks after it would be lost), a review of it shown this session only
  // (hrSave). Picked: Rated for a chess.com game (the record doesn't say; nearly all are), Casual for a Lichess one
  function trOwnGame(G){
    const id = String(G.id), cc = ccIsId(id), me = G.me==='b' ? 'black' : 'white', op = me==='white' ? 'black' : 'white', q = Number(G.q) || 0;
    const tc = /^(\d+)\+(\d+)$/.exec(String(G.tc || '')), r = (x)=> x!=null && x!=='' && Number.isFinite(Number(x)) ? Number(x) : undefined, P = {};
    P[me] = { user:{ id:cc ? (ghCcUp() ? String(ccUser() || '') : '') : String(ghMe() || '').toLowerCase(), name:trMyName(G) }, rating:r(G.myR) };
    P[op] = G.opp ? { user:{ id:String(G.opp).toLowerCase(), name:String(G.opp) }, rating:r(G.oppR) } : { rating:r(G.oppR) };
    const g = { id, _summary:true, _trq:q, _me:me, _plies:q, rated:cc, speed:String(G.speed || ''), variant:'standard', createdAt:Number(G.at) || undefined,
      winner:G.res==='win' ? me : G.res==='loss' ? op : undefined, clock:tc ? { initial:Number(tc[1]), increment:Number(tc[2]) } : null, moves:String(G.toks || ''), players:P };
    if(cc){ g.site = 'cc'; g.url = ccGameUrl(id); }
    return g;
  }
  // Read the plan (the plan block's link, in the banner and in the box): the run ends; the structure's page with that plan picked
  // in its Plans (the page's own orientation), the fold opened, the keyboard on the plan, as the P key does
  function trReadPlan(id, role, i){
    if(SP_PLAY && SP_PLAY.kind==='game'){ SP_PLAY = null; spPlayUi(); }
    trsSoon();          // (stage 3) the run ends: a sync write is asked (SPEC 10)
    TR.back = null;
    showView('history');
    if(PS_UI.pl && PS_UI.pl.id===id){ const x = plPick(id, PS_UI.pl.m); x.s = role; x[role] = i; plSave(id, x); plDraw(); }
    const f = document.getElementById('ps-f-plans'), x = document.getElementById('ps-x-plans'), list = document.getElementById('pl-list');
    if(f && x && x.hidden) f.click();
    const b = document.querySelector('#pl-list [aria-checked="true"]');
    if(b){ try{ b.focus({ preventScroll:true }); }catch(e){} if(list) plShow(f ? f.closest('.ps-sec') || f : list, list); }
  }
  // a run's board left any other way (its back link, a Back button, the browser's Back, home, a game of yours starting): the run
  // ends there (a board left is never shown again) and the page is put back as trHome does; a game takes the screen as it would
  onLeavePlay(()=>{
    if(currentView!=='play-puzzle' || !SP_PLAY || SP_PLAY.kind!=='game' || SP_PLAY.home!=='ps') return;
    SP_PLAY = null;
    spPlayUi();
    trBoxOff();
    setTimeout(trBack, 0);
    trsSoon();          // (stage 3) the run ends: a sync write is asked (SPEC 10)
  });
