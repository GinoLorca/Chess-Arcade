  /* ---- Book moves (2026-11-17): your repertoire's own moves from the position on the board, above
     Stockfish's, the way Repertoire Lab's analysis board shows them. From the repertoire's index (RP,
     rpBuild): the openings of the side to move first, then the other side's (what they have ready for
     this move). Each move once, with the first line it's in; a tap plays it. They need no engine; they
     go with the suggested moves when those are hidden (E). Nothing without a repertoire. ---- */
  var HV_BOOK = { R:null, key:null, rows:[] };
  function hvBookAt(node){
    if(!RP || !node || !node.state) return [];
    if(!RP.built){
      const R = RP;
      rpBuild().then((ok)=>{ if(ok && RP===R && HV_STATE) hvRenderEngineNow(); });
      return [];
    }
    if(HV_BOOK.R===RP && HV_BOOK.key===node.fen4) return HV_BOOK.rows;
    const k = rpKey(node.state), mine = node.state.turn==='w' ? 'white' : 'black';
    const rows = [], seen = new Set();
    [mine, mine==='white' ? 'black' : 'white'].forEach(color=>{
      const side = RP.side[color], hs = side && side.idx ? side.idx.get(k) || [] : [];
      hs.forEach(h=>{
        const raw = h.l.moves[h.ply];
        if(!raw) return;
        const mv = rpSanToMove(node.state, raw);
        if(!mv) return;
        const san = pzMoveToSAN(node.state, mv, pzApplyMoveRaw(node.state, mv));
        if(seen.has(san)) return;
        seen.add(san);
        rows.push({ san, mv, o:h.o, c:h.c, l:h.l });
      });
    });
    HV_BOOK = { R:RP, key:node.fen4, rows:rows.slice(0, 8) };
    return HV_BOOK.rows;
  }
  // the rows, rebuilt only when the position or the repertoire changes; how many are shown
  function hvRenderBook(){
    const S = HV_STATE, box = document.getElementById('hv-eng-book');
    if(!box) return 0;
    const rows = S && S.std && !hvHidden() && !hvTerminal(S.cur) ? hvBookAt(S.cur) : [];
    box.hidden = !rows.length;
    const sig = rows.length ? S.cur.fen4+'|'+rows.map(r=> r.san+'/'+r.l.id).join(',') : '';
    if(box._sig===sig) return rows.length;
    const fIn = !!(document.activeElement && box.contains(document.activeElement));
    box._sig = sig;
    box.textContent = '';
    rows.forEach((r, i)=>{
      const b = hvEl('button', 'hv-eng-line hv-book-line');
      b.type = 'button';
      b.dataset.i = String(i);
      b.dataset.fen4 = S.cur.fen4;
      const pv = hvEl('span', 'hv-eng-pv');
      pv.appendChild(hvEl('strong', '', r.san));
      pv.appendChild(hvEl('span', 'hv-book-from', ' \u2014 '+r.o.name+': '+r.l.name));
      b.append(hvEl('span', 'hv-eng-pill hv-book-pill', 'BOOK'), pv);
      b.title = r.san+' \u2014 '+r.o.name+' \u203a '+r.c.name+' \u203a '+r.l.name;
      b.setAttribute('aria-label', 'Book move '+r.san+', in '+r.o.name+': '+r.l.name+'. Play it.');
      box.appendChild(b);
    });
    if(fIn && box.firstElementChild) try{ box.firstElementChild.focus({ preventScroll:true }); }catch(e){}
    return rows.length;
  }
  document.getElementById('hv-eng-book').addEventListener('click', (e)=>{
    const b = e.target.closest('.hv-book-line'), S = HV_STATE;
    if(!b || !S || b.dataset.fen4!==S.cur.fen4) return;
    const r = HV_BOOK.rows[+b.dataset.i];
    const n = r && hvPlay(S.cur, r.mv);
    if(n){ hvGoNode(n, { sound:true }); hvRevealBoard(); }
  });
  // the repertoire was read, refreshed, toggled or signed out: the rows follow
  rpOnChange(()=>{ HV_BOOK = { R:null, key:null, rows:[] }; if(HV_STATE) hvRenderEngineNow(); });
  function hvEngLine(k){
    const S = HV_STATE;
    if(!S || !hvPrefs.engine || !S.std || hvTerminal(S.cur)) return null;
    const c = hvLiveFor(S.cur), l = c && c.lines[k];
    return l && hvFen4(l.fen)===S.cur.fen4 ? l : null;
  }
  function hvBestLine(){ return hvEngLine(1); }
  function hvPlayBest(){
    // with the suggested moves hidden, B doesn't give the best one away
    if(hvHidden() && HV_STATE && HV_STATE.std && hvPrefs.engine && !hvTerminal(HV_STATE.cur)){ hvSay('Suggested moves are hidden. Press E to show them.'); return; }
    const l = hvBestLine();
    if(!l) return;
    const n = hvPlay(HV_STATE.cur, l.firstUci);
    if(n) hvGoNode(n, { sound:true });
  }
  function hvReviewScore(node){
    const R = HV_STATE && HV_STATE.review;
    if(!R || !node.main || !Array.isArray(R.ev)) return null;
    const s = R.ev[node.ply];
    return s && (s.type==='cp' || s.type==='mate') && Number.isFinite(s.value) ? s : null;
  }
  // Repertoire Lab's EvalBar: White's share on a gentle curve, from White's
  // side of the board.
  function hvEvalPct(score){
    const cp = score.type==='mate' ? (score.value > 0 ? 1500 : -1500) : score.value;
    return Math.max(3, Math.min(97, 50 + 50*(2/(1+Math.exp(-cp/320)) - 1)));
  }
  function hvRenderEval(){
    const S = HV_STATE;
    if(!S) return;
    const bar = document.getElementById('hv-eval'), fill = document.getElementById('hv-eval-w'), lab = document.getElementById('hv-eval-label');
    const n = S.cur, term = hvTerminal(n);
    let score = null;
    if(!term && S.std && !pxPlaying()){
      const c = hvLiveFor(n), live = hvPrefs.engine && c && c.lines[1] ? c.lines[1] : null, rv = hvReviewScore(n);
      if(rv && (!live || live.depth < 15)) score = rv;
      else if(live) score = live.score;
    }
    let pct = 50, text = '', aria = 'Evaluation not available', lead = 'w';
    if(term && term.kind==='mate'){
      const w = term.score.value > 0;
      pct = w ? 100 : 0; text = w ? '1-0' : '0-1'; lead = w ? 'w' : 'b';
      aria = 'Checkmate, '+(w ? 'White' : 'Black')+' won';
    } else if(term){
      pct = 50; text = '\u00bd'; aria = 'Draw'; lead = 'b';
    } else if(score){
      pct = hvEvalPct(score);
      lead = pct > 50 ? 'w' : 'b';
      if(score.type==='mate'){
        text = 'M'+Math.abs(score.value);
        aria = (score.value > 0 ? 'White' : 'Black')+' mates in '+Math.abs(score.value);
      } else {
        const a = Math.abs(score.value)/100;
        text = hvMqPhone.matches && a >= 10 ? String(Math.round(a)) : a.toFixed(1);
        const who = Math.abs(score.value) <= 25 ? 'Equal' : (score.value > 0 ? 'White is better' : 'Black is better');
        aria = 'Evaluation '+(score.value > 0 ? '+' : (score.value < 0 ? '-' : ''))+a.toFixed(1)+', '+who;
      }
    }
    bar.classList.toggle('flipped', !!S.flipped);
    bar.classList.toggle('is-empty', !term && !score);
    fill.style.height = pct+'%';
    lab.textContent = text;
    lab.className = 'hv-eval-label '+(lead==='w' ? 'low' : 'high');
    bar.setAttribute('aria-label', aria);
    bar.dataset.pct = String(Math.round(pct*100)/100);
  }
  // Repertoire Lab's engine arrows: the best move green, the 2nd blue, the
  // 3rd amber (three hues, so three candidates don't read as one plan),
  // each switched on its own from the cog or with 1, 2, 3 (none while E
  // hides the suggested moves). RL's look (AnalysisView): a user arrow's
  // shape, no halo, the group at .85 and the color's own alpha (.92 the
  // best, .85 the others); the group faded by ARROW_FADE since 2026-11-22
  // (arrowOp: .55). Drawn 3rd, 2nd, best, so the best move's arrow
  // is on top.
  const HV_ARROW_COLORS = ['rgb(56,176,120)', 'rgb(59,132,235)', 'rgb(226,142,46)'];
  const HV_ARROW_ALPHA = [0.92, 0.85, 0.85];
  const HV_ARROW_HUES = ['green', 'blue', 'amber'];
  const HV_ARROW_NAMES = ['Best move', '2nd best', '3rd best'];
  function hvDrawEngArrow(){
    while(hvEngSvg.firstChild) hvEngSvg.removeChild(hvEngSvg.firstChild);
    const S = HV_STATE;
    if(!S || hvHidden() || pxPlaying()) return;
    const cx = (i)=>{ const c = i%8; return (S.flipped ? 7-c : c) + 0.5; };
    const cy = (i)=>{ const r = Math.floor(i/8); return (S.flipped ? r : 7-r) + 0.5; };
    for(let k=3;k>=1;k--){
      if(!hvPrefs.arrows[k-1]) continue;
      const l = hvEngLine(k);
      if(!l || !/^[a-h][1-8][a-h][1-8]/.test(l.firstUci || '')) continue;
      const from = pzAlgToIdx(l.firstUci.slice(0, 2)), to = pzAlgToIdx(l.firstUci.slice(2, 4));
      const dr = Math.floor(to/8)-Math.floor(from/8), dc = to%8-from%8;
      const shp = annoArrowShape(cx(from), cy(from), cx(to), cy(to), dr, dc, 1);
      if(!shp) continue;
      const g = annoArrowG(shp, HV_ARROW_COLORS[k-1], { shaft:ARROW_SHAFT, halo:null, haloShaft:ARROW_SHAFT, haloHead:0, op:arrowOp(0.85), alpha:HV_ARROW_ALPHA[k-1], units:true });
      g.setAttribute('class', 'hv-eng-arrow'); g.setAttribute('data-uci', l.firstUci); g.setAttribute('data-mp', String(k));
      hvEngSvg.appendChild(g);
    }
  }
  // ---- the cog: which engine arrows to draw, and E's "Hide suggested moves" ----
  function hvArrowMenuOpen(from){      // from the engine card's cog, or (from) the Arrows button under the board
    hvMenuClose();
    const S = HV_STATE, btn = from || document.getElementById('hv-eng-arrow'), card = document.getElementById(from ? 'hv-controls' : 'hv-engine');
    if(!S || btn.disabled) return;
    const el = hvEl('div', 'hv-pop hv-eng-pop');
    el.id = 'hv-arrow-pop';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Engine arrows');
    el.appendChild(hvEl('div', 'hv-pop-head', 'Engine arrows'));
    const cap = (k)=>{ const c = hvEl('span', 'kbd', k); c.setAttribute('aria-hidden', 'true'); return c; };   // the box says it with aria-keyshortcuts
    HV_ARROW_NAMES.forEach((name, i)=>{
      const row = hvEl('label', 'hv-pop-check');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!hvPrefs.arrows[i];
      cb.dataset.k = String(i+1);
      cb.setAttribute('aria-keyshortcuts', String(i+1));
      cb.addEventListener('change', ()=>{
        hvPrefs.arrows[i] = cb.checked; hvSavePrefs();
        hvRenderEngineNow();
      });
      const dot = hvEl('span', 'hv-arrow-dot');
      dot.style.background = HV_ARROW_COLORS[i];
      row.appendChild(cb); row.appendChild(dot); row.appendChild(hvEl('span', 'hv-pop-name', name)); row.appendChild(cap(String(i+1)));
      el.appendChild(row);
    });
    // E's switch, set apart: while it's ticked, the boxes above only choose
    // which arrows come back.
    const sep = hvEl('div', 'hv-pop-sep');
    sep.setAttribute('role', 'separator');
    el.appendChild(sep);
    const hideRow = hvEl('label', 'hv-pop-check hv-pop-hide');
    const hb = document.createElement('input');
    hb.type = 'checkbox';
    hb.id = 'hv-pop-hide';
    hb.checked = hvHidden();
    hb.setAttribute('aria-keyshortcuts', 'E');
    hb.addEventListener('change', ()=> hvSetHide(hb.checked, true));
    hideRow.appendChild(hb); hideRow.appendChild(hvEl('span', 'hv-pop-name', 'Hide suggested moves')); hideRow.appendChild(cap('E'));
    el.appendChild(hideRow);
    const keyRow = hvEl('div', 'hv-pop-key');
    keyRow.append(hvEl('span', '', 'Play the best move'), hvEl('span', 'kbd', 'B'));
    el.appendChild(keyRow);
    if(from) el.classList.add('hv-arr-pop');
    card.appendChild(el);
    el.style.top = (btn.offsetTop + btn.offsetHeight + 6)+'px';
    if(from) el.style.left = Math.max(0, Math.min(btn.offsetLeft + (btn.offsetWidth - el.offsetWidth)/2, card.clientWidth - el.offsetWidth))+'px';
    // with the engine at the foot of the side column (card 2, under three columns) it opens upward where the screen ends under it
    const er = el.getBoundingClientRect(), bt = btn.getBoundingClientRect().top;
    if(er.bottom > window.innerHeight - 8 && bt - er.height - 6 >= 8) el.style.top = (btn.offsetTop - el.offsetHeight - 6)+'px';
    const outside = (e)=>{ if(!el.contains(e.target) && !btn.contains(e.target)) hvMenuClose(); };
    hvMenu = { el, node:null, opener:btn, outside, kind:'arrows', onClose: ()=> btn.setAttribute('aria-expanded', 'false') };
    btn.setAttribute('aria-expanded', 'true');
    setTimeout(()=>{ if(hvMenu && hvMenu.el===el) document.addEventListener('pointerdown', outside, true); }, 0);
    el.addEventListener('keydown', (e)=>{
      const boxes = [...el.querySelectorAll('input')];
      const i = boxes.indexOf(document.activeElement);
      const ak = hvArrowKeyOf(e);
      if(e.key==='ArrowDown'){ e.preventDefault(); e.stopPropagation(); boxes[(i+1) % boxes.length].focus(); }
      else if(e.key==='ArrowUp'){ e.preventDefault(); e.stopPropagation(); boxes[(i-1+boxes.length) % boxes.length].focus(); }
      else if(e.key==='Tab' && ((e.shiftKey && i===0) || (!e.shiftKey && i===boxes.length-1))){ hvMenuClose(); }
      // the keys it shows work in it too, as they do on the rest of the screen
      else if((ak || e.key==='e' || e.key==='E' || e.key==='b' || e.key==='B') && !e.ctrlKey && !e.metaKey && !e.altKey){
        e.preventDefault(); e.stopPropagation();
        if(!e.repeat){ if(ak) hvToggleArrow(ak); else if(e.key==='b' || e.key==='B') hvPlayBest(); else hvToggleHide(); }
      }
    });
    try{ el.querySelector('input').focus({ preventScroll:true }); }catch(e){}
  }
  document.getElementById('hv-eng-toggle').addEventListener('click', ()=> hvToggleEngine());
  document.getElementById('hv-eng-arrow').addEventListener('click', ()=>{
    if(hvMenu && hvMenu.kind==='arrows') hvMenuClose(true); else hvArrowMenuOpen();
  });
  document.getElementById('hv-arr-btn').addEventListener('click', (e)=>{
    if(hvMenu && hvMenu.kind==='arrows') hvMenuClose(true); else hvArrowMenuOpen(e.currentTarget);
  });
  // Settings > Engine arrows: the same three switches (hvSavePrefs keeps them in step with the keys and the cog)
  function hvArrPaint(){
    document.querySelectorAll('#hvarr-row .toggle').forEach(b=>{
      const on = !!hvPrefs.arrows[Number(b.dataset.k) - 1];
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on));
    });
  }
  document.getElementById('hvarr-row').addEventListener('click', (e)=>{
    const b = e.target.closest('.toggle');
    if(!b) return;
    hvPrefs.arrows[Number(b.dataset.k) - 1] = !hvPrefs.arrows[Number(b.dataset.k) - 1];
    hvSavePrefs();
    hvRenderEngineNow();
  });
  hvArrPaint();
  function hvToggleEngine(){
    if(!HV_STATE || !HV_STATE.std) return;
    hvPrefs.engine = !hvPrefs.engine;
    if(PX) PX.engWas = undefined;            // switched by hand: that's the setting to keep
    hvSavePrefs();
    if(hvPrefs.engine){
      if(hve.state==='failed') hve.state = 'off';   // switching it on again is the retry
      hvLiveAnalyze();
    } else if(hve.owner!=='review' && hve.state!=='off') hve.quit();
    hvRenderEngineNow();
  }
  // ---- keys 1 / 2 / 3 (the arrows) and E (hide the suggested moves) ----
  // The same prefs as the cog. They need the engine on: with it off they
  // change nothing and say why.
  function hvEngKeyBlocked(){
    if(!HV_STATE) return true;
    if(!HV_STATE.std){ hvSay('The engine works for standard chess games only.'); return true; }
    if(!hvPrefs.engine){ hvSay('The engine is off \u2014 press L to turn it on.'); return true; }
    return false;
  }
  // While E hides them, 1 / 2 / 3 brings the suggested moves back with that
  // arrow on (a toggle there would show nothing).
  function hvToggleArrow(k){
    if(hvEngKeyBlocked()) return;
    const back = hvHidden(), i = k-1;
    if(back && HV_STATE.mateHide && !hvPrefs.hide){
      // hidden for this visit only (a missed mate from Analytics): shown again, hvPrefs saved only if that arrow was off
      HV_STATE.mateHide = false;
      if(!hvPrefs.arrows[i]){ hvPrefs.arrows[i] = true; hvSavePrefs(); }
    } else {
      HV_STATE.mateHide = false;
      if(back){ hvPrefs.hide = false; hvPrefs.arrows[i] = true; }
      else hvPrefs.arrows[i] = !hvPrefs.arrows[i];
      hvSavePrefs();
    }
    hvSyncArrowPop();
    hvRenderEngineNow();
    hvMatePill();
    hvSay((back ? 'Suggested moves shown. ' : '')+HV_ARROW_NAMES[i]+' arrow '+(hvPrefs.arrows[i] ? 'on' : 'off'));
  }
  function hvToggleHide(){
    if(hvEngKeyBlocked()) return;
    if(HV_STATE.mateHide){
      HV_STATE.mateHide = false;            // this visit's hide (Analytics' missed mate) goes first; hvPrefs as they were
      if(!hvPrefs.hide){ hvSyncArrowPop(); hvRenderEngineNow(); hvMatePill(); hvSay('Suggested moves shown'); return; }
    }
    hvSetHide(!hvPrefs.hide);
  }
  // The engine keeps running: the eval bar, its number and the depth go on.
  // quiet: from the pop-up's box, which a screen reader already reads out.
  function hvSetHide(on, quiet){
    if(!on && HV_STATE) HV_STATE.mateHide = false;      // Show (the note's button, the cog's box): this visit's hide too
    hvPrefs.hide = !!on;
    hvSavePrefs();
    hvSyncArrowPop();
    hvRenderEngineNow();
    hvMatePill();
    if(!quiet) hvSay(on ? 'Suggested moves hidden. Press E to show them.' : 'Suggested moves shown');
  }
  // an open cog pop-up reads its boxes only when it opens
  function hvSyncArrowPop(){
    const el = hvMenu && hvMenu.kind==='arrows' ? hvMenu.el : null;
    if(!el) return;
    el.querySelectorAll('input[data-k]').forEach(cb=>{ cb.checked = !!hvPrefs.arrows[Number(cb.dataset.k)-1]; });
    const hb = el.querySelector('#hv-pop-hide');
    if(hb) hb.checked = hvHidden();
  }
  document.getElementById('hv-eng-show').addEventListener('click', ()=>{ if(HV_STATE) hvSetHide(false); });

  // ---- a forced mate from Analytics (2026-11-20; spec 6.5): opts.mate = { ply, n, src 'r' | 'l' | 'c' (the rules check), kind, pre, n0 }. The review
  // opens on the position with the mate on the board (opts.at, the ply before) and plays nothing, so it works as a puzzle.
  // The engine's suggested moves start hidden for this visit only (HV_STATE.mateHide; hvPrefs unchanged): every read of the
  // hide goes through hvHidden(), and E, 1 / 2 / 3 or Show bring them back. The eval bar stays, as under E. kind: 'x' missed,
  // 'd' drawn, 'w' still winning, 'f' found (its first position), 'k' your clock ran out, 'e' their mate (your escape: pre,
  // your move that let it in), 'wd' a quiet miss from What do I miss when nothing is hanging? (say: its words; the same hide). A pill on the board frame's top edge says what it is while the board is there. ----
  function hvHidden(){ return !!hvPrefs.hide || !!(HV_STATE && HV_STATE.mateHide); }
  function hvMateNode(){
    const S = HV_STATE, M = S && S.mate;
    if(!M) return null;
    const q = M.ply - 1;
    return q <= 0 ? S.root : (S.main[q - 1] || null);
  }
  function hvMateAt(node){ const n = hvMateNode(); return !!n && n===node; }
  function hvMateWords(M, hidden){
    const S = HV_STATE, N = M.n, src = M.src==='r' ? 'Chess Arcade\u2019s review' : M.src==='c' ? 'Checked by Chess Arcade' : 'Lichess\u2019s analysis';
    let a;
    if(M.kind==='wd') a = M.say;          // a quiet miss from Analytics (wd*): what the move cost, nothing named
    else if(M.kind==='e') a = (M.pre ? 'After '+M.pre+' they had mate in '+(M.n0 || N) : 'They had mate in '+N)+(M.n0 && M.n0!==N ? ' \u00b7 mate in '+N+' here' : '');
    else if(M.kind==='k') a = 'Mate in '+N+' for you here \u00b7 your clock ran out';
    else a = 'Mate in '+N+' for you here';
    const out = [a, src];
    if(hidden && hvPrefs.engine && S && S.std) out.push('E shows the engine\u2019s moves');
    return out;
  }
  function hvMatePill(){
    const S = HV_STATE, M = S && S.mate, old = document.getElementById('hv-mate-pill'), frame = hvBoardEl.closest('.hv-frame');
    if(!M || !frame || !hvMateAt(S.cur)){ if(old) old.remove(); return; }
    const w = hvMateWords(M, hvHidden()), key = w.join('|');
    if(old && old.dataset.k===key && old.parentNode===frame){ hvTacPillPlace(old); return; }
    if(old) old.remove();
    hvTacPillOff();                          // one pill at a time: a tactic you marked here shows its icon, the pill is this one
    const pill = hvEl('div', 'tx-pill ga-mpill');
    pill.id = 'hv-mate-pill';
    pill.dataset.k = key;
    pill.setAttribute('aria-hidden', 'true');           // hvMateGo says it
    pill.appendChild(hvEl('span', 'tx-pill-dot'));
    pill.appendChild(hvEl('span', 'tx-pill-n', w[0]));
    w.slice(1).forEach(t=> pill.appendChild(hvEl('span', 'tx-pill-w', t)));
    pill.title = w.join(' \u00b7 ');
    frame.appendChild(pill);
    hvTacPillPlace(pill);
  }
  // hvOpen's end with opts.mate: on the position, nothing played; the pill, then what it is, said
  function hvMateGo(){
    const S = HV_STATE, n = hvMateNode();
    if(!S || !n) return;
    if(S.cur!==n) hvGoNode(n);
    hvMatePill();
    const w = hvMateWords(S.mate, hvHidden());
    clearTimeout(hvLiveT);
    setTimeout(()=>{ if(HV_STATE===S && S.cur===n) hvSay(w.join('. ')+'.'); }, 120);
  }
  hvOnNode(()=>{ if(HV_STATE && HV_STATE.mate) hvMatePill(); });
  hvOnGame(()=>{ const p = document.getElementById('hv-mate-pill'); if(p && !(HV_STATE && HV_STATE.mate)) p.remove(); });
  onLeavePlay(()=>{ const p = document.getElementById('hv-mate-pill'); if(p) p.remove(); });

  // ---- opening a game ----
  // opts: at ({ply} or {line}: where it opens), flip (which way up; else your side at the bottom)
  function hvOpen(game, username, opts){
    opts = opts || {};
    if(CALC) hvCalcEnd('away');          // the Capture Calculator's moves go with the game they were played on
    try{ hvNoteFlush(); }catch(e){}      // the previous game's note, if one was open
    hvMenuClose();
    hvRemovePromo();
    if(PX && game._practice!==PX){
      pxDrop();       // a position being played out gives way (its engine switch and tab back as they were)
      if(!game._practice && !hvPrefs.engine && hve.owner!=='review' && hve.state!=='off') hve.quit();     // nothing here wants the engine now
    }
    // Show the view first: leaving another play view runs its leave hooks
    // (ours included) before this game's state exists.
    const dlWas = currentView;
    if(currentView!=='play-history') showView('play-history');
    if(dlGameOk(game)) dlWrite(dlGameHash(game, opts.at && opts.at.ply > 0 ? opts.at.ply : 0));
    else if(dlWas!=='play-history' && String(dlWas).indexOf('play')!==0) dlWrite(location.hash, { step:true });
    dzWho(game, username);
    const tree = hvTreeFor(game);
    const knowMe = !!(game._me || username);
    const me = knowMe ? ghMyColor(game, username) : null;
    const P = game.players || {};
    HV_STATE = { game, username: username || null, me, std: ghIsStd(game), tree, root: tree.root, nodes: tree.nodes, main: tree.main,
      cur: tree.root, flipped: opts.flip!=null ? !!opts.flip : me==='black', whiteName: ghOppName(P.white), blackName: ghOppName(P.black),
      plyStates: tree.plyStates, sanMoves: tree.sanMoves, review: null,
      mate: opts.mate || null, mateHide: !!opts.mate };
    hvSelected = null;
    hvAnnApply();                       // your saved side lines, comments and arrows on this game
    marksHv = hvMarksOf(tree.root);
    hvModeUi();
    hvFire(hvGameLs, HV_STATE);
    hvRenderHead();
    hvNoteLoad(game);
    hvBuildLabels();
    if(game._practice){ if(hvTab!=='moves'){ game._practice.tabWas = hvTab; hvTab = 'moves'; } }      // pxDrop gives it back
    else if(!game._puzzle && hvTabAway){ if(hvTab==='moves') hvTab = hvTabAway; hvTabAway = null; }
    hvSetTab(hvTab, { silent:true });
    hvGoNode(tree.root);
    if(opts.at) hvGoRef(opts.at);
    if(opts.clamp) hvClampGo(opts.clamp);       // Go to move from a CLAMP letter's box
    if(opts.tac) hvTacGo(opts.tac);             // Go to it from the Tactics tab or the brief: plays the move, then its cue
    if(opts.mate) hvMateGo();                   // a forced mate from Analytics: the position, nothing played, the pill
    hvFire(hvPaneLs, hvTab);
    if(hvNotesPinned() && hvTab!=='notes' && !hvNotesOff()) hvFire(hvPaneLs, 'notes');
    if(hvTabbed() && hvPaneShown('explorer')) hvFire(hvPaneLs, 'explorer');       // card 2 on the Explorer
    if(hvTabbed() && hvPaneShown('similar')) hvFire(hvPaneLs, 'similar');         // or on Similar openings
  }
  document.getElementById('hv-start').addEventListener('click', hvGoStart);
  document.getElementById('hv-prev').addEventListener('click', ()=> hvStep(-1));
  document.getElementById('hv-next').addEventListener('click', ()=> hvStep(1));
  document.getElementById('hv-end').addEventListener('click', hvGoEnd);
  function hvFlip(){
    if(!HV_STATE) return;
    HV_STATE.flipped = !HV_STATE.flipped;
    hvRemovePromo();
    if(hvMenu && hvMenu.kind==='clampsq') hvMenuClose();      // its square has moved
    hvBuildLabels();
    hvRenderBoard();
    hvRenderStrips();
    hvRenderEval();
    if(!HV_STATE.me){ hpfRender(); hctPawns(); }      // whose side unknown: the phase tab grades the side at the bottom, the structures are its
  }
  document.getElementById('hv-flip').addEventListener('click', hvFlip);
  // Copy PGN, beside Share (2026-11-02): the game's PGN as plain text, to paste anywhere. On a phone or an
  // iPad (a touch screen with a share sheet) it opens the share sheet with the text instead, so it goes
  // straight to Messages, Mail or another app; closing the sheet says nothing. A Mac copies.
  function hvPgnShares(){ return !!navigator.share && typeof matchMedia==='function' && matchMedia('(pointer:coarse)').matches; }
  function hvPgnLabel(){ return hvPgnShares() ? 'Share PGN' : 'Copy PGN'; }
  (function(){
    const btn = document.getElementById('hv-copy-pgn');
    btn.textContent = hvPgnLabel();
    if(hvPgnShares()) btn.title = 'Share the game\u2019s PGN as text';
    btn.addEventListener('click', async ()=>{
      const S = HV_STATE, text = document.getElementById('hv-pgn').value;
      if(!S || !text || text.charAt(0)==='(' || (S.game && S.game._trq)) return;          // "(PGN not available for this game)"; (2026-12-24) nor a Train it game made from its record
      if(hvPgnShares()){
        const title = S.game && S.game._practice ? (S.game._practice.gz ? 'Win it again' : 'Play it out') : S.whiteName+' vs '+S.blackName;
        try{ await navigator.share({ title, text }); return; }
        catch(e){ if(e && e.name==='AbortError') return; }      // any other failure: copy it instead
      }
      let ok = false;
      try{ if(navigator.clipboard && navigator.clipboard.writeText){ await navigator.clipboard.writeText(text); ok = true; } }catch(e){ ok = false; }
      if(!ok) ok = phExecCopy(text);
      clearTimeout(btn._t);
      btn.textContent = ok ? 'Copied' : 'Couldn\u2019t copy';
      btn._t = setTimeout(()=>{ btn.textContent = hvPgnLabel(); }, 1600);
    });
  })();
  // 1, 2 or 3 (0 for any other key): by the digit typed, or by the key's
  // place on the top row or the keypad, so AZERTY (whose top row types
  // symbols and accents unshifted) works too. Keypad keys with Num Lock off
  // are End, the arrows and so on, and stay those.
  function hvArrowKeyOf(e){
    if(e.key==='1' || e.key==='2' || e.key==='3') return Number(e.key);
    const m = /^(?:Digit|Numpad)([123])$/.exec(e.code || '');
    return m && e.key && e.key.length===1 ? Number(m[1]) : 0;
  }
  // 4, 5, 6 or 7 (0 for any other key), the same way: the tabs' keys
  function hvTabKeyOf(e){
    if(e.key==='4' || e.key==='5' || e.key==='6' || e.key==='7' || e.key==='8') return Number(e.key);
    const m = /^(?:Digit|Numpad)([45678])$/.exec(e.code || '');
    return m && e.key && e.key.length===1 ? Number(m[1]) : 0;
  }
  // ---- keys 4 / 5 / 6 / 7: the tabs (2026-11-02) ----
  // 4 Game review (again: along that card's own tabs, hctNext), 5 Moves, 6 Notes, 7 Explorer. Under three columns, a tab of the two tabbed
  // cards (picked as a click picks it, and remembered); in the three columns, the Review /
  // Moves / Explorer tab, 4 also opening the folded header card and 6 the folded Notes card
  // (brought into view, never focused). The keys stay where they were (the arrows still step).
  function hvTabKey(n){
    const t = ['review', 'moves', 'notes', 'explorer', 'similar'][n-4], name = t==='similar' ? 'Similar openings' : hvTabName(t);
    if(hvTabbed()){
      if(!hvTabOn(t)){ hvSay(name+' isn\u2019t shown here'); return; }
      if(t==='review' && hvShownTab(1)==='review' && hctNext()) return;
      hvSetTab(t, { save:true });
      hvSay(t==='review' ? hctName() : name);
      return;
    }
    const px = !!HV_STATE.game._practice;
    if(t==='notes'){
      if(hvNotesOff()){ hvSay(name+' isn\u2019t shown here'); return; }
      hvUnfoldNotes();
      try{ document.getElementById('hv-notes-card').scrollIntoView({ block:'nearest' }); }catch(e){}
      hvSay(name);
      return;
    }
    let did = false;
    if(t==='review' && !hvPrefs.fold.head && (hvTab==='review' || !hvPrefs.cards.tabs) && hctNext()) return;
    if(t==='review' && hvPrefs.fold.head && hvPrefs.cards.head){ hvPrefs.fold.head = false; hvSavePrefs(); hvApplyFold(); did = true; }
    if(hvPrefs.cards.tabs && !(px && !pxTabOk(t))){ hvSetTab(t, { save:true }); did = true; }
    hvSay(did ? name : name+' isn\u2019t shown here');
  }
  // E with card 2 on the Explorer (under three columns): back to the Engine, the suggested moves as they were
  function hvEKeyTab(){
    if(!hvTabbed() || (hvShownTab(2)!=='explorer' && hvShownTab(2)!=='similar') || !hvTabOn('engine')) return false;
    hvSetTab('engine', { save:true });
    hvSay('Engine');
    return true;
  }
  // In the Game Review arrow profile B is also the blue pen: the best move waits for B's release, and comes only when
  // nothing was drawn while it was held.
  var hvBWait = false;
  document.addEventListener('keyup', (e)=>{
    if(!hvBWait || String(e.key || '').toLowerCase()!=='b') return;
    hvBWait = false;
    if(!penKeyWasUsed('b') && HV_STATE && hvViewActive() && !pxPlaying()) hvPlayBest();
  });
  window.addEventListener('blur', ()=>{ hvBWait = false; });
  document.addEventListener('keydown', (e)=>{
    if(!HV_STATE || !hvViewActive()) return;
    if(document.querySelector('.modal-overlay.active')) return;   // Settings or a dialog has the keys
    if(HV_TAC_BOX){
      // the tactic box has the keys (hvTacBoxKey); outside it Escape closes it, and nothing moves the board meanwhile
      if(e.key==='Escape' && !HV_TAC_BOX.el.contains(e.target)){ e.preventDefault(); hvTacClose(true); }
      return;
    }
    if(e.key==='Escape' && (hvMenu || hvPromoOpen)){
      e.preventDefault();
      if(hvMenu) hvMenuClose(true); else { hvRemovePromo(); hvRenderBoard(); }
      return;
    }
    if(e.key==='Escape' && hvSqAsk){ e.preventDefault(); hvSqAskEnd(true); return; }     // "Mark a square": not taken
    const a = document.activeElement, tag = a && a.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT' || (a && a.isContentEditable)) return;
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(a && a.closest && a.closest('.hv-pop')) return;
    const k = e.key;
    if(pxPlaying() && (k==='l' || k==='L' || k==='e' || k==='E' || k==='b' || k==='B' || k==='t' || k==='T' || k==='m' || k==='M' || k==='h' || k==='H' || k==='a' || k==='A' || k==='n' || k==='N' || k==='s' || k==='S' || hvArrowKeyOf(e))){
      e.preventDefault(); return;
    }
    // a letter card open (2026-11-28): Escape closes it (never the review); Tab goes into it, its first move link (else its x);
    // the menu's, the tactic box's and the calculator's keys close it first
    if(HV_LC){
      if(k==='Escape'){ e.preventDefault(); hvLcClose(true); return; }
      if(k==='Tab' && !e.shiftKey && !HV_LC.el.contains(a)){
        const f = HV_LC.el.querySelector('.hv-com-mv') || HV_LC.el.querySelector('button');
        if(f){ e.preventDefault(); f.focus({ preventScroll:true }); }
        return;
      }
      if(k==='m' || k==='M' || k==='t' || k==='T' || k==='v' || k==='V') hvLcClose();
    }
    if(k==='ArrowLeft'){ e.preventDefault(); hvStep(-1); }
    else if(k==='ArrowRight'){ e.preventDefault(); hvStep(1, e.repeat); }
    else if(k==='Home' || k==='ArrowUp'){ e.preventDefault(); hvGoStart(); }
    else if(k==='End' || k==='ArrowDown'){ e.preventDefault(); hvGoEnd(); }
    else if(k==='x' || k==='X'){ e.preventDefault(); hvFlip(); }
    else if(k==='v' || k==='V'){ e.preventDefault(); if(!e.repeat) hvCalcToggle(); }      // the Capture Calculator (X flips the board)
    else if(k==='l' || k==='L'){ e.preventDefault(); hvToggleEngine(); }
    else if(hvArrowKeyOf(e)){ e.preventDefault(); if(!e.repeat) hvToggleArrow(hvArrowKeyOf(e)); }
    else if(hvTabKeyOf(e)){ e.preventDefault(); if(!e.repeat) hvTabKey(hvTabKeyOf(e)); }
    else if(k==='e' || k==='E'){ e.preventDefault(); if(!e.repeat && !hvEKeyTab()) hvToggleHide(); }
    // B plays the best move (2026-11-02: it was Space, which is now held for Space + right-click, a square's CLAMP
    // box: hvSpace). Held down, it plays one.
    else if(k==='b' || k==='B'){ e.preventDefault(); if(!e.repeat){ if(annoProfile()==='gamereview') hvBWait = true; else hvPlayBest(); } }
    // T marks a tactic on the move on the board, or edits the one there (2026-11-03)
    else if(k==='t' || k==='T'){ e.preventDefault(); if(!e.repeat) hvTacKey(); }
    // M: the menu of the move on the board (its badges, letters, comment), as a right-click or a press and hold on it (2026-11-24)
    else if(k==='m' || k==='M'){ e.preventDefault(); if(!e.repeat) hvMenuKey(); }
    // H: the move on the board's comment is a golden rule, or not anymore; Shift+H: on to the game's next one (2026-11-24)
    else if(k==='h' || k==='H'){ e.preventDefault(); if(!e.repeat){ if(e.shiftKey) hvGoldStep(); else hvGoldKey(); } }
    // A: the alternate move instead of the one on the board, again the next, then the original; deeper in a side line, back to
    // the move it replaced (2026-11-27). Not with Shift.
    else if((k==='a' || k==='A') && !e.shiftKey){ e.preventDefault(); if(!e.repeat) hvAltKey(); }
    // N: the card of the move on the board's CLAMP letters, all of them (yours, then theirs); N again closes it (2026-11-28)
    else if((k==='n' || k==='N') && !e.shiftKey){ e.preventDefault(); if(!e.repeat) hvLcKey(); }
    // S: the game is a favorite, or not anymore (2026-12-06, fv*: the star beside Groups). Not with Shift; a puzzle, a position played
    // out, a master game and Repertoire Lab's frame have no star (the key does nothing there)
    else if((k==='s' || k==='S') && !e.shiftKey && fvRevGame()){ e.preventDefault(); if(!e.repeat) fvKey(); }
    else if(k==='Escape' && hvCalcOn()){ e.preventDefault(); hvCalcToggle(); }      // Esc ends the Capture Calculator first
    else if(k==='Escape'){ e.preventDefault(); if(HV_STATE.game._practice) pxBack(); else if(HV_STATE.game._puzzle) pzaReturn(); else if(HV_STATE.game._model) plReturn(); else showView('history'); }
  });
  onLeavePlay(()=>{ try{ hvNoteFlush(); }catch(e){} try{ hvMenuClose(); }catch(e){} });   // before HV_STATE goes (and a menu open on the page goes with it)
  onLeavePlay(()=>{
    if(HV_STATE) hvFire(hvLeaveLs);
    hvMenuClose();
    hvRemovePromo();
    hvSelected = null;
    pxDrop();
    hve.owner = 'live';
    if(hve.state!=='off') hve.quit();
  });
  onLeavePlay(()=>{ HV_STATE = null; });
