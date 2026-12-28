  /* ---- Train it on a structure's page, stage 2 (2026-12-21; SPEC 8.1-8.4 and 11, STAGE2.md): a Mac's look on the page. trDraw
     draws the look's state line (trlState and trlLine: 8.3's words, the first that holds) under the lead, the bar and "Start uses
     what is found so far." while it checks, and Find my positions or Stop in one place (data-fid train|look: when one takes the
     other's place the keyboard stays there). It hears the look's news (TRL.ls: trLookNews): the look's progress changes only the
     line's words and the bar's value (trLookSet); a state with other buttons, or the bar, draws the section again (the section's
     signature holds the state's shape, trLookShape). (Stage 3: any other device draws its own line, trSyncLine, SPEC 8.3's iPad /
     iPhone rows, set in place by trSyncSet.) Train it's own dates keep their month
     and day together (trDay) ---- */
  // the shape of the look's state in the section: 'off' (no line of the look: not a Mac, the answers not read yet, the look off),
  // 'line' (its line alone), 'find' (Find my positions), 'stop' (Stop), 'bar' (checking: the bar, its sentence and Stop)
  function trLookShape(L){
    const k = L && L.k;
    if(!k || k==='off') return 'off';
    return k==='new' || k==='part' ? 'find' : k==='other' ? 'stop' : k==='on' ? 'bar' : 'line';
  }
  // a side's sources (8.2), on every device but Repertoire Lab: "2 from your games \u00b7 10 from master games", "None from your games yet \u00b7 10 from master games"
  function trSrcWords(T){
    const own = T.n - T.m;
    return [own > 0 ? own+' from your games' : 'None from your games yet', T.m ? T.m+' from master games' : ''].filter(Boolean).join(' \u00b7 ');
  }
  // (stage 3, 2026-12-23; SPEC 8.3) the state line on an iPad or iPhone once the answers are read: its rows in order, the first that
  // holds. No account; no Lichess token or no sync here (the page's policy refusing Lichess too: then the sync can't run, as the
  // Settings line says); a token without study access; the last read failed (the sync's error or rest); connected, not read yet;
  // read, none of yours in this structure; read, some (the cards' own count of your positions, both sides; relTime of the last good
  // whole read). '' while your records here aren't read yet (TR.ld: their count would be wrong)
  function trSyncLine(id){
    if(!trAcct()) return 'Connect Lichess or add your chess.com username in Settings to add positions from your games.';
    const st = TRS.st.status;
    if(!getLichessToken() || !trsOn() || st==='csp') return 'Your positions come from the Mac\u2019s check. Connect Lichess in Settings to get them here.';
    if(st==='scope') return 'Your positions come from the Mac\u2019s check. To get them here, give your Lichess token study access in Settings.';
    if((st==='error' || st==='rest') && !TRS.posted) return 'Couldn\u2019t read from Lichess just now. It tries again later.';          // (stage 3 review, page-2) a run that failed before it sent anything; one that failed after: the last good read's row
    const S = trsState();
    if(!S || !S.readAt) return 'Looking on Lichess for the positions your Mac found\u2026';
    if(TR.ld!==2) return '';
    let n = 0;
    ['a', 'b'].forEach(r=> trSide(id, r).forEach(it=>{ if(!trMasterIt(it)) n++; }));
    return n ? 'Your positions come from the Mac\u2019s check: '+n.toLocaleString('en-US')+' so far, synced '+relTime(S.readAt)+'.' : 'None from your Mac yet. Your Mac looks for them while this page is open there.';
  }
  // that line in place (the section's signature doesn't hold it): its words, shown or hidden, each only when it changed
  function trSyncSet(w){
    const st = document.getElementById('ps-train-st');
    if(!st) return;
    const k = (s)=> String(s).replace(/ synced [^.]*\.$/, '');
    if(st.textContent!==w){ if(st.textContent && w && k(st.textContent)===k(w)) st.setAttribute('aria-live', 'off'); else st.removeAttribute('aria-live'); st.textContent = w; }          // (stage 3 review, page-1) only "synced 2 minutes ago" moved (the 2-s watch): not read out again; another row or count: read out (role status's own polite)
    if(st.hidden!==!w) st.hidden = !w;
  }
  // the look's part of the section around its state line st (a shape other than 'off'): the line, the bar and its sentence while it
  // checks, and Find my positions or Stop (a real button: a click, a tap, Enter or Space) in a row of its own right above the line
  // (stage 3, page-1: a fixed place under the lead, so the button keeps its top and left when one takes the other's place)
  function trLookDraw(tr, st, L, lk){
    st.hidden = false;
    if(lk==='bar'){
      st.setAttribute('aria-live', 'off');          // (while it checks its words change with every move: the bar says how far)
      const bar = ghEl('div', 'tr-bar');
      bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-labelledby', 'ps-train-st'); bar.setAttribute('aria-valuemin', '0');
      bar.appendChild(ghEl('span', 'tr-bar-in'));
      tr.appendChild(bar);
      tr.appendChild(ghEl('p', 'ct-sub tr-sub', String(L.sub || '')));
    }
    if(lk!=='line'){
      const find = lk==='find', act = ghEl('div', 'tr-act'), b = psBtn(find ? 'btn btn-ghost tr-find' : 'btn btn-ghost tr-stop', find ? 'Find my positions' : 'Stop');
      b.id = find ? 'tr-find' : 'tr-stop'; b.dataset.fid = 'train|look';
      b.addEventListener('click', (e)=>{ if(e && e.detail > 1) return; if(find) trlFind(); else trlStop(); trLookNews(); });          // (a double click is one press: its second click would land on the button that took this one's place)
      act.appendChild(b);
      tr.insertBefore(act, st);          // (stage 3, page-1) above the line: what is over it (the heading, the lead) never changes
    }
    trLookSet(L);
  }
  // the look's progress in place: the state line's words, the bar's value (aria-valuenow of aria-valuemax, its inner width); each
  // only when it changed
  function trLookSet(L){
    const st = document.getElementById('ps-train-st');
    if(!st || !st.parentNode) return;
    const w = trlLine(L);
    if(L && L.k==='on'){ const lv = TRL_WAIT[L.why] ? 'polite' : 'off'; if(st.getAttribute('aria-live')!==lv) st.setAttribute('aria-live', lv); }          // (while it checks only a hold's words are read out, "Waiting: ..."; set before the words change)
    if(st.textContent!==w) st.textContent = w;
    const bar = st.parentNode.querySelector(':scope > .tr-bar'), S = (L && L.S) || {};
    if(!bar) return;
    const tot = Math.max(0, Number(S.total) || 0), done = Math.min(tot, Math.max(0, Number(S.done) || 0)), wd = (tot ? Math.round(1000 * done / tot) / 10 : 0)+'%';
    if(bar.getAttribute('aria-valuemax')!==String(tot)) bar.setAttribute('aria-valuemax', String(tot));
    if(bar.getAttribute('aria-valuenow')!==String(done)) bar.setAttribute('aria-valuenow', String(done));
    const f = bar.firstChild;
    if(f && f.style.width!==wd) f.style.width = wd;
  }
  // the look's news (TRL.ls; a Mac's page listens): its progress in place; a state of another shape draws the section again (trDraw,
  // whose psnKeep keeps the keyboard on the button it was on)
  function trLookNews(){
    const tr = document.getElementById('ps-train');
    if(!tr || !tr.isConnected || tr.hidden || !tr.dataset.lk || tr.closest('[hidden]') || currentView!=='history' || trRl()) return;
    const L = hraClass()==='mac' && GZ_LOADED ? trlState() : { k:'off' };
    if(trLookShape(L)!==tr.dataset.lk) trDraw(null);
    else if(tr.dataset.lk!=='off') trLookSet(L);
  }
  // Train it's own day words (the sub line's "Next: Nov 21.", a side's "Next due Nov 21."): ctDay's, never broken inside
  function trDay(ts){ return String(ctDay(ts)).replace(/ /g, '\u00a0'); }
  // ---- from Analytics' card: set (wdSet's) position i and on through the next ones of its list not yet right twice (Try it), or with
  // i -1 the chip's set (Train: Find the plan: up to WD_TRAIN not yet right twice, one clear move first). Back to the card at the
  // button pressed (fid). Why nothing opened, in the card's live line ----
  function wdpOpen(set, i, fid){
    WDP.last = { set, i };
    const live = document.getElementById('wd-live'), say = (t)=>{ if(live) live.textContent = t; }, u = ghMe(), ents = [];
    (Array.isArray(set) ? set : []).forEach(x=>{
      const it = x && x.m && x.g ? wdpItem(x.m, x.g, u) : null;
      if(!it || ents.some(e=> e.it.f===it.f)) return;
      const G = it.games.find(y=> y.id===String(x.g.id) && y.q===x.m.p) || it.games[0];
      ents.push({ it, G, g:x.g, fid:'gz|'+it.f, at:Number(G.at) || 0, q:Number(G.q) || 0 });
    });
    let L = [];
    if(i >= 0){
      const k = set[i] && set[i].fen ? wdpKey(set[i].fen) : '', j = ents.findIndex(e=> e.it.f===k);
      if(j >= 0) L = [ents[j]].concat(ents.slice(j + 1).filter(e=> wdpRight(e.it.f) < 2)).slice(0, GZ_RUN);
    } else L = wdpSort(ents.filter(e=> wdpRight(e.it.f) < 2)).slice(0, Math.min(GZ_RUN, WD_TRAIN));
    L = L.filter(e=> !!gzRunItem(e.it.f, e));
    if(!L.length){ say(i >= 0 ? 'This position can\u2019t be opened as a puzzle.' : 'Every position here was answered right twice: none is left to train.'); return false; }
    say('');
    GA.back = { y:window.scrollY, fid:fid || '' };
    GA.y = null;
    spPlayQueue(L.map(e=> e.it.f), 0, GZ_KW.plan, { home:'ga', kind:'game', n0:L.length, first:new Map(), again:0, ents:new Map(L.map(e=> [e.it.f, e])) });
    return true;
  }
  // { reach: entries that reached an endgame, kinds: [[kind, entries], ...] most first } over entries L
  function egGroups(L){
    const reach = [], by = new Map();
    L.forEach(e=>{ const x = EG.get(e.g.id); if(!x || x.s < 0) return; reach.push(e); x.t.forEach(k=>{ if(!by.has(k)) by.set(k, []); by.get(k).push(e); }); });
    return { reach, kinds:Array.from(by.entries()).sort((a, b)=> b[1].length - a[1].length || EG_ORD[a[0]] - EG_ORD[b[0]]) };
  }
  function ghoDrawOj(model){
    const box = document.getElementById('gho-oj');
    box.hidden = true;
    if(!model || !ojReady()) return;
    let any = false;
    ['white', 'black'].forEach(color=>{
      const col = document.getElementById('gho-oj-'+color), sd = model.sides[color];
      col.textContent = '';
      const L = sd && !sd.hidden && sd.list ? sd.list.filter(e=> e.j) : [];
      col.hidden = !L.length;
      if(col.hidden) return;
      any = true;
      const side = color==='white' ? 'White' : 'Black', S = L.filter(e=> e.j.k!=='wait');
      const done = S.filter(e=> e.j.k==='done'), not = S.filter(e=> e.j.k==='not'), lost = S.filter(e=> e.j.lost), open = S.filter(e=> e.j.open);
      col.appendChild(ghEl('h4', '', 'As '+side));
      const md = ghoMetrics(done), wait = L.length - S.length;
      col.appendChild(ghEl('p', 'gho-ends-sum', S.length
        ? 'Did its job in '+done.length+' of '+ghoN(S.length, 'scored game')+' ('+Math.round(100*done.length/S.length)+'%)'+(done.length ? '. You score '+ghoPct(md.score)+' in them.' : '.')
          +(wait > 0 ? ' '+ghoN(wait, 'game')+' not scored yet.' : '')
        : 'None of your '+ghoN(L.length, 'game')+' as '+side+' scored yet.'));
      if(!S.length){ col.appendChild(ghEl('p', 'gho-oj-note', ojHint())); return; }
      const ul = ghEl('ul', 'gho-ends-list');
      const row = (name, oj, list, sub)=>{
        if(!list.length && oj!=='lost') return;
        const cnt = oj==='lost' || oj==='away';          // a count: the score of those is plain (lost, or not won)
        const m = ghoMetrics(list), li = ghEl('li', ''), b = ghEl('button', 'gho-end-b gho-oj-b'+(m.n < GHO_MIN ? ' is-thin' : ''));
        b.type = 'button'; b.dataset.oj = oj; b.dataset.ojc = color; b.dataset.fid = 'oj|'+color+'|'+oj;
        b.appendChild(ghEl('span', 'gho-end-k', name));
        b.appendChild(ghoBar(m));
        b.appendChild(ghEl('span', 'gho-end-v', cnt ? String(m.n) : m.n+' \u00b7 '+ghoPct(m.score)));
        if(sub) b.appendChild(ghEl('span', 'gho-oj-sub', sub));
        const lab = name+' as '+side+': '+ghoN(m.n, 'game')+(cnt ? '' : ', score '+ghoPct(m.score))+(sub ? ' ('+sub+')' : '')+(oj==='away' ? '. Show their key moments as boards' : '. Show them');
        b.title = lab; b.setAttribute('aria-label', lab);
        li.appendChild(b); ul.appendChild(li);
      };
      row('Did its job', 'done', done);
      row('Didn\u2019t', 'not', not);
      // where the games that did their job were lost: the bigger drop in your winning chances
      const jm = lost.filter(e=> e.j.slip==='mid').length, je = lost.filter(e=> e.j.slip==='end').length, jw = lost.length - jm - je;
      row('Did its job, then lost', 'lost', lost, lost.length ? [jm ? 'went wrong before the endgame: '+jm : '', je ? 'still fine into the endgame: '+je : '', jw ? 'endgame not scored yet: '+jw : ''].filter(Boolean).join(' \u00b7 ') : '');
      // where it got away (lost or drawn after the opening did its job): each game's key moment, in time trouble or not
      const away = S.filter(e=> e.j.k==='done' && !e.j.open && e.j.res!=='win');
      if(away.length){
        const K = { tt:0, wt:0, nc:0, kept:0, wait:0 };
        away.forEach(e=>{ const r = kmOf(e.g); if(!r || r.k==='wait' || r.k==='gap') K.wait++; else if(r.k!=='away') K.kept++; else if(!r.clk) K.nc++; else if(r.clk.trouble) K.tt++; else K.wt++; });
        row('Where it got away', 'away', away, [K.tt ? 'key move in time trouble: '+K.tt : '', K.wt ? 'with time on the clock: '+K.wt : '', K.nc ? 'no clock kept: '+K.nc : '',
          K.kept ? 'never clearly left the zone: '+K.kept : '', K.wait ? 'not looked at yet: '+K.wait : ''].filter(Boolean).join(' \u00b7 '));
      }
      row('Over before a middlegame', 'open', open, open.length ? 'by the result' : '');
      col.appendChild(ul);
    });
    box.hidden = !any;
  }
  // how the scores come (the section's line when nothing is scored yet)
  function ojHint(){
    if(OJ_NOENG) return 'Stockfish can\u2019t run here: only games you reviewed or had Lichess analyze can be scored.';
    if(!OJ_ON) return 'Turn on Opening checks in Settings to score your games, or review them on the analysis board.';
    return 'Stockfish is scoring where your games leave the opening, newest first.';
  }
  function ghoDrawEnds(model){
    const box = document.getElementById('gho-ends');
    box.hidden = true;
    if(!model || !egReady()) return;
    let any = false;
    ['white', 'black'].forEach(color=>{
      const col = document.getElementById('gho-ends-'+color), sd = model.sides[color];
      col.textContent = '';
      col.hidden = !sd || sd.hidden || !sd.list || !sd.list.length;
      if(col.hidden) return;
      any = true;
      const L = sd.list, G = egGroups(L), side = color==='white' ? 'White' : 'Black';
      col.appendChild(ghEl('h4', '', 'As '+side));
      const mr = ghoMetrics(G.reach);
      col.appendChild(ghEl('p', 'gho-ends-sum', G.reach.length
        ? G.reach.length+' of '+ghoN(L.length, 'game')+' reach an endgame ('+Math.round(100*G.reach.length/L.length)+'%). You score '+ghoPct(mr.score)+' in them.'
        : 'None of your '+ghoN(L.length, 'game')+' as '+side+' reached an endgame.'));
      const ul = ghEl('ul', 'gho-ends-list');
      const row = (name, eg, list)=>{
        const m = ghoMetrics(list), li = ghEl('li', ''), b = ghEl('button', 'gho-end-b'+(m.n < GHO_MIN ? ' is-thin' : ''));
        b.type = 'button'; b.dataset.eg = eg; b.dataset.egc = color; b.dataset.fid = 'end|'+color+'|'+eg;
        b.appendChild(ghEl('span', 'gho-end-k', name));
        b.appendChild(ghoBar(m));
        b.appendChild(ghEl('span', 'gho-end-v', m.n+' \u00b7 '+ghoPct(m.score)));
        const lab = name+' as '+side+': '+ghoN(m.n, 'game')+', score '+ghoPct(m.score)+(m.n < GHO_MIN ? ' (few games)' : '')+'. Show them';
        b.title = lab; b.setAttribute('aria-label', lab);
        li.appendChild(b); ul.appendChild(li);
      };
      G.kinds.forEach(([k, list])=> row(EG_NAME[k], k, list));
      const none = L.filter(e=>{ const x = EG.get(e.g.id); return !x || x.s < 0; });
      if(none.length && G.reach.length) row('No endgame', 'no', none);
      col.appendChild(ul);
    });
    levDraw(any ? model : null);
    box.hidden = !any;
  }
