  /* ---- Tactics on the review (2026-11-03, the user: "a tactic repository" from the games they review by hand). On a
     main-line move that allowed a tactic (played or not) you mark one chance: 1 to 3 names of your 31 icons, its moves as
     arrows on the board, what happened, the pieces, a note. Its side is never chosen: the side to move after the move
     (your opponent's move allowed it: yours; your own move: theirs). Replaying the game, the move shows it: the tactic's
     arrows (numbered while they are legal moves in order) and rings round its pieces under the move's badge, CLAMP discs,
     engine arrows and your pens; its icon on the top-left corner of its key square and after the move in the move list;
     a pill on the board frame's top edge; the tactic card above the comment card; and, on a single step forward onto it,
     one short cue after the move's own sound. Marks are manual only: nothing is ever guessed by the engine. Kept in the
     game's analysis record (field t, gnTacList) and synced with it. ---- */
  const TAC_COLOR = '#c2187a';           // magenta: white text on it 5.7:1; clear of the engine's, the pens', CLAMP's and the phases' colors
  const TAC_FULL = 'This game\u2019s notes are full: remove a side line or a comment first.';
  // A tree's chances: on each of their moves' nodes (node.tac, the same object on every turn of a chance that stood
  // several), and kept as they came where the review can't show them (past where its replay ends, a Chess960 castle say,
  // or a side that isn't the side to move after the move: kept, never drawn or counted): tree.tacPast. tree.tacNone:
  // you found none in this game.
  function hvTacRoot(T){ return T.tree || T; }
  function hvTacPut(T, c){
    const ok = c.plies.every(p=> p >= 1 && p <= T.main.length && T.main[p-1].state.turn===c.side && !T.main[p-1].tac);
    if(!ok){ (hvTacRoot(T).tacPast || (hvTacRoot(T).tacPast = [])).push(c); return false; }
    c.plies.forEach(p=>{ T.main[p-1].tac = c; });
    return true;
  }
  function hvTacDrop(T, c){
    T.main.forEach(n=>{ if(n.tac===c) delete n.tac; });
    const R = hvTacRoot(T);
    if(R.tacPast) R.tacPast = R.tacPast.filter(x=> x!==c);
  }
  // the record's tactics onto a tree (exactly those: the record wins on a tree kept from earlier in the session, as
  // hvClampOnto), L: gnTacList's { none, list }
  function hvTacOnto(T, L){
    const R = hvTacRoot(T);
    T.main.forEach(n=>{ if(n.tac) delete n.tac; });
    R.tacPast = [];
    L.list.forEach(c=> hvTacPut(T, c));
    R.tacNone = !!L.none && !L.list.length;
  }
  function hvTacListOf(T){
    const seen = new Set(), out = [];
    T.main.forEach(n=>{ if(n.tac && !seen.has(n.tac)){ seen.add(n.tac); out.push(n.tac); } });
    return out.concat(hvTacRoot(T).tacPast || []).sort((a, b)=> a.plies[0] - b.plies[0]);
  }
  // the chance on a move as the review shows it: a game's main-line move (never a puzzle's, a side line's or a played-out
  // position's)
  function hvTacAt(node){
    const S = HV_STATE;
    return S && node && node.main && node.parent && node.tac && hvAnnId() && !S.game._practice ? node.tac : null;
  }
  function hvTacMe(){ const S = HV_STATE; return S && S.me ? (S.me==='white' ? 'w' : 'b') : null; }
  function hvTacSideName(s){ return s==='w' ? 'White' : 'Black'; }
  function hvTacOpp(){ const S = HV_STATE; return !S || !S.me ? '' : (S.me==='white' ? S.blackName : S.whiteName) || 'They'; }
  // a chance in words: the pill ('You had it \u00b7 missed'), the move menu ('Yours \u00b7 missed') or the card ('You (Black)
  // had it and missed it.'); whose side unknown (no Game History name): by color
  function hvTacWords(c, form){
    const me = hvTacMe(), mine = c.side===me, col = hvTacSideName(c.side), D = ' \u00b7 ';
    if(!me){
      if(form==='pill') return col+' had it'+D+(c.out==='p' ? 'played' : c.out==='e' ? 'game over' : 'missed');
      if(form==='menu') return col+'\u2019s'+D+(c.out==='p' ? 'played' : c.out==='e' ? 'game over' : 'missed');
      return col+(c.out==='p' ? ' had it and played it.' : c.out==='e' ? ' had it; the game ended here.' : ' had it and missed it.');
    }
    if(form==='pill') return mine ? 'You had it'+D+(c.out==='p' ? 'played' : c.out==='e' ? 'game over' : 'missed')
      : 'You allowed it'+D+(c.out==='p' ? 'they played it' : c.out==='e' ? 'game over' : 'they missed it');
    if(form==='menu') return mine ? 'Yours'+D+(c.out==='p' ? 'played' : c.out==='e' ? 'game over' : 'missed')
      : 'Theirs'+D+(c.out==='p' ? 'they played it' : c.out==='e' ? 'game over' : 'they missed it');
    if(mine) return 'You ('+col+') had it'+(c.out==='p' ? ' and played it.' : c.out==='e' ? '; the game ended here.' : ' and missed it.');
    return c.out==='e' ? 'Your move allowed it; the game ended here.' : 'Your move allowed it. '+hvTacOpp()+' ('+col+(c.out==='p' ? ') played it.' : ') missed it.');
  }
  function hvTacNames(c, sep){ return c.keys.map(tacName).join(sep || ' and '); }
  // what a screen reader hears on arriving at the move: 'Tactic: Capture the defender. You had it and missed it.'
  function hvTacSay(c){ return 'Tactic: '+hvTacNames(c)+'. '+hvTacWords(c, 'long'); }
  // the icon's square: where you put it, else where the tactic's first move lands, else its first piece, else where the
  // marked move landed; and why it is there (the box's chip says so)
  function hvTacKeySq(c, node){ return c.ic || (c.arrows[0] && c.arrows[0][1]) || c.sq[0] || (node && node.move ? idxToAlg(node.move.to) : ''); }
  function hvTacKeyWhy(c){ return c.ic ? 'moved by you' : c.arrows[0] ? 'where move 1 lands' : c.sq[0] ? 'on the first piece' : 'where the move landed'; }
  // which of a chance's arrows are legal moves in order from the position after its move: a number each, in order; an
  // arrow that isn't (a pin's line, an x-ray) is drawn with none, and ends the run
  function hvTacLegal(state, arrows){
    const ok = [];
    let st = state;
    arrows.forEach(a=>{
      let r = null;
      if(st) try{ r = pzApplyUCI(st, a[0]+a[1]+(a[2] || '')); }catch(e){ r = null; }
      if(!r || !r.move){ ok.push(false); st = null; return; }
      ok.push(true); st = r.next;
    });
    return ok;
  }
  // The tactic in square units (viewBox 0 0 8 8): rings round its pieces and its arrows, magenta with a white edge (3 px or
  // more on screen each side, so they read on every skin's dark squares); the arrows Repertoire Lab's shape (annoArrowShape),
  // 15% bigger on the review board (shaft and head) so an engine arrow on the same move sits inside one, RL's own size on
  // the small boards; the step numbers (19 px or more across) in their own layer (numSvg), above the engine's arrows, on
  // the shaft (along a knight's L).
  // o: { flip, sqPx (a square on screen), state (the position after the move; none: no numbers), numSvg, anim, mini }
  function hvTacPaint(svg, c, o){
    const NS = ARROW_SVG_NS, mk = (tag, attrs, kid)=>{ const e = document.createElementNS(NS, tag); Object.keys(attrs).forEach(k=> e.setAttribute(k, attrs[k])); kid.appendChild(e); return e; };
    const at = (s)=>{ const c = 'abcdefgh'.indexOf(s.charAt(0)), r = Number(s.charAt(1)) - 1; return { x:(o.flip ? 7-c : c) + 0.5, y:(o.flip ? r : 7-r) + 0.5, r, c }; };
    const sqPx = o.sqPx || 60, edge = Math.max(3 / sqPx, 0.035);
    const big = o.mini ? 1 : 1.15, shaft = ARROW_SHAFT*big;
    c.sq.forEach((s, i)=>{
      const p = at(s), g = mk('g', { 'class':'tx-ring' }, svg);
      if(o.anim) g.style.animationDelay = (i * 60)+'ms';
      mk('rect', { x:p.x - 0.45, y:p.y - 0.45, width:0.9, height:0.9, rx:0.12, fill:TAC_COLOR, 'fill-opacity':'.08', stroke:'#fff', 'stroke-opacity':'.9', 'stroke-width':String(0.07 + 2 * edge) }, g);
      mk('rect', { x:p.x - 0.45, y:p.y - 0.45, width:0.9, height:0.9, rx:0.12, fill:'none', stroke:TAC_COLOR, 'stroke-width':'.07' }, g);
    });
    const legal = o.state ? hvTacLegal(o.state, c.arrows) : [];
    let n = 0;
    c.arrows.forEach((a, i)=>{
      const A = at(a[0]), Z = at(a[1]), sh = annoArrowShape(A.x, A.y, Z.x, Z.y, Z.r - A.r, Z.c - A.c, 1, big);
      if(!sh) return;
      // (drawn at K: Safari's sharp corner; faded as one with its white edge, arrowOp, 2026-11-22: the arrival animation,
      // tx-arrow-in, has no end keyframe, so it ends at the group's own opacity)
      const g = mk('g', { 'class':'tx-arrow', opacity:arrowOp(1) }, svg), u = annoArrowUnits(g, sh), K = u.K;
      if(o.anim){ g.style.animation = 'tx-arrow-in .25s ease-out both'; g.style.animationDelay = (180 + i * 160)+'ms'; }
      mk('path', { d:u.pathD, fill:'none', stroke:'#fff', 'stroke-opacity':'.92', 'stroke-width':String((shaft + 2 * edge)*K), 'stroke-linecap':'butt', 'stroke-linejoin':'miter' }, g);
      mk('polygon', { points:u.triPoints, fill:'#fff', 'fill-opacity':'.92', stroke:'#fff', 'stroke-opacity':'.92', 'stroke-width':String(2 * edge * K), 'stroke-linejoin':'round' }, g);
      mk('path', { d:u.pathD, fill:'none', stroke:TAC_COLOR, 'stroke-width':String(shaft*K), 'stroke-linecap':'butt', 'stroke-linejoin':'miter' }, g);
      mk('polygon', { points:u.triPoints, fill:TAC_COLOR }, g);
      if(o.mini || !legal[i] || !o.numSvg) return;
      n++;
      // 42% of the way along the move: on a knight's L (3 squares), 63% up its 2-square first leg
      const C = sh.pts.length > 2 ? { x:sh.pts[1][0], y:sh.pts[1][1] } : Z, f = sh.pts.length > 2 ? 0.63 : 0.42;
      const r = Math.max(0.165, 9.75 / sqPx), mx = A.x + (C.x - A.x) * f, my = A.y + (C.y - A.y) * f;
      const gn = mk('g', { 'class':'tx-num' }, o.numSvg);
      if(o.anim){ gn.style.opacity = '0'; gn.style.animation = 'tx-arrow .25s ease-out forwards'; gn.style.animationDelay = (180 + i * 160)+'ms'; }
      mk('circle', { cx:mx, cy:my, r:String(r), fill:TAC_COLOR, stroke:'#fff', 'stroke-width':String(Math.max(0.045, 1.6 / sqPx)) }, gn);
      mk('text', { x:mx, y:my + r * 0.44, 'text-anchor':'middle', fill:'#fff', 'font-size':String(r * 1.27), 'font-weight':'800', 'font-family':'JetBrains Mono, monospace' }, gn).textContent = String(n);
    });
  }
  // The board's tactic layers (hvRenderBoard, after the badge and the CLAMP discs): the chance on the move on the board,
  // or the one being marked (the box). Its arrival (a move reached, not the same one drawn again) pops the pill and the
  // icon, pulses the rings and draws the arrows in order (about 0.6 s; none with reduced motion).
  var hvTacSeen = '';
  function hvTacDraw(){
    hvBoardEl.querySelectorAll(':scope > .hv-tac-svg, :scope > .hv-tac-num, .hv-sq-tac').forEach(x=> x.remove());
    const S = HV_STATE, X = HV_TAC_BOX, n = S && S.cur, c = X ? X.c : hvTacAt(n), node = X ? X.node : n;
    if(!c || !node){ hvTacPillOff(); hvTacSeen = ''; return; }
    const key = node.id+'|'+JSON.stringify(gnTacRow(c));
    const anim = !X && key!==hvTacSeen && !reducedMotion();
    hvTacSeen = key;
    const sq0 = hvBoardEl.querySelector('.sq'), w = sq0 ? sq0.getBoundingClientRect().width * 8 : hvBoardEl.getBoundingClientRect().width, sqPx = w > 0 ? w / 8 : 60;
    const mkSvg = (cls)=>{ const e = document.createElementNS(ARROW_SVG_NS, 'svg'); e.setAttribute('class', cls); e.setAttribute('viewBox', '0 0 8 8'); e.setAttribute('preserveAspectRatio', 'none'); e.setAttribute('aria-hidden', 'true'); return e; };
    const svg = mkSvg('hv-tac-svg'+(anim ? ' is-anim' : '')), num = mkSvg('hv-tac-num');
    hvTacPaint(svg, c, { flip:!!S.flipped, sqPx, state:node.state, numSvg:num, anim });
    hvBoardEl.appendChild(svg);
    hvBoardEl.appendChild(num);
    // the icon: on the top-left corner of its key square, 12% out (the move's badge has the top-right, CLAMP's discs the
    // bottom-left); inside on the board's top or left edge; inside at 34% where a neighbor's badge or disc would be under it
    const ks = hvTacKeySq(c, node);
    if(ks && c.keys.length){
      const i = nbAlgIdx(ks), sq = hvBoardEl.querySelector('.sq[data-idx="'+i+'"]'), fc = i % 8, fr = Math.floor(i / 8);
      if(sq){
        const ic = hvEl('span', 'hv-sq-tac'+(anim ? ' tx-pop' : '')+(X && X.pick ? ' is-pick' : ''));
        if((S.flipped ? 7 - fc : fc)===0) ic.classList.add('is-edge-l');
        if((S.flipped ? fr : 7 - fr)===0) ic.classList.add('is-edge-t');
        ic.style.setProperty('--ic', 'url("'+tacIconUri(c.keys[0], tacIconOut(c, hvTacMe(), node.ply))+'")');
        ic.setAttribute('aria-hidden', 'true');
        sq.appendChild(ic);
        const r = ic.getBoundingClientRect();
        if(r.width && Array.from(hvBoardEl.querySelectorAll('.hv-sq-badge, .hv-sq-ckd')).some(o2=>{
          if(sq.contains(o2)) return false;
          const q = o2.getBoundingClientRect();
          return Math.min(r.right, q.right) - Math.max(r.left, q.left) > -1.5 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > -1.5;
        })) ic.classList.add('is-in');
      }
    }
    if(hvMateAt(node)) hvTacPillOff(); else hvTacPill(c, node, anim);
  }
  // ---- the pill on the board frame's top edge: never on the squares, never over the top strip's words ----
  function hvTacPillOff(){ const p = document.getElementById('hv-tac-pill'); if(p) p.remove(); }
  function hvTacPill(c, node, anim){
    const frame = hvBoardEl.closest('.hv-frame'), X = HV_TAC_BOX;
    if(!frame) return;
    hvTacPillOff();
    const pill = hvEl('div', 'tx-pill'+(X ? ' is-mark' : '')+(anim ? ' tx-pop' : ''));
    pill.id = 'hv-tac-pill';
    if(c.keys.length) pill.appendChild(tacIcon(c.keys[0], tacIconOut(c, hvTacMe(), node.ply), 'is-ring'));
    else pill.appendChild(hvEl('span', 'tx-pill-dot'));
    if(X){
      const touch = hvTacTouch();
      pill.appendChild(hvEl('span', 'tx-pill-n', X.pick ? (touch ? 'Tap the square for the icon' : 'Click the square for the icon')
        : touch ? 'Marking: tap pieces, hold and drag moves' : 'Marking: click pieces, right-click and drag moves'));
      pill.setAttribute('aria-hidden', 'true');
    } else {
      pill.appendChild(hvEl('span', 'tx-pill-n', tacName(c.keys[0])));
      if(c.keys.length > 1) pill.appendChild(hvEl('span', 'tx-pill-plus', '+'+(c.keys.length - 1)));
      pill.appendChild(hvEl('span', 'tx-pill-w', hvTacWords(c, 'pill')));
      pill.title = hvTacSay(c);
      pill.setAttribute('aria-hidden', 'true');          // the move's announcement says it (hvAnnounce)
    }
    frame.appendChild(pill);
    hvTacPillPlace();
  }
  // centred on the frame's top edge with its bottom at most at the squares' top; where that gap is short (thin frames) a
  // smaller pill between the strip's words and the squares; then right-aligned; at worst, small and on the edge
  function hvTacPillPlace(el){
    const pill = el || document.getElementById('hv-tac-pill') || document.getElementById('hv-mate-pill'), frame = pill && pill.parentNode;
    if(!pill || !frame || !frame.getClientRects().length) return;
    const fr = frame.getBoundingClientRect(), br = hvBoardEl.getBoundingClientRect(), strip = document.getElementById('hv-row-top');
    const leaves = strip && strip.getClientRects().length ? Array.from(strip.querySelectorAll('*')).filter(t=> t.getClientRects().length && ((!t.children.length && t.textContent.trim()) || t.matches('button, input'))).map(t=> t.getBoundingClientRect()) : [];
    const put = (left, cy, ph)=>{ pill.style.left = (left - fr.left - frame.clientLeft)+'px'; pill.style.top = (cy - ph / 2 - fr.top - frame.clientTop)+'px'; };
    // its words cut sideways (a long name on a phone): the next size down (review, 2026-11-03)
    const cut = ()=> Array.from(pill.children).some(x=> x.scrollWidth > x.clientWidth + 0.5);
    for(const size of ['', 'is-tight', 'is-tiny']){
      pill.classList.toggle('is-tight', size==='is-tight');
      pill.classList.toggle('is-tiny', size==='is-tiny');
      if(size!=='is-tiny' && cut()) continue;
      const pw = pill.offsetWidth, ph = pill.offsetHeight;
      for(const left of [fr.left + fr.width / 2 - pw / 2, fr.right - 12 - pw]){
        const hit = leaves.filter(r=> r.right > left - 4 && r.left < left + pw + 4);
        const tb = hit.length ? Math.max.apply(null, hit.map(r=> r.bottom)) : -1e9;
        let cy = Math.min(fr.top, br.top - 1 - ph / 2);
        if(cy - ph / 2 < tb + 1) cy = tb + 1 + ph / 2;
        if(cy + ph / 2 <= br.top - 0.5){ put(left, cy, ph); return; }
      }
    }
    // at worst the smallest, on the edge: its top under the strip's words (their descenders whole), else at the squares
    const pw = pill.offsetWidth, ph = pill.offsetHeight, left = fr.left + fr.width / 2 - pw / 2;
    const hit = leaves.filter(r=> r.right > left - 4 && r.left < left + pw + 4), tb = hit.length ? Math.max.apply(null, hit.map(r=> r.bottom)) : -1e9;
    put(left, Math.max(br.top - 1 - ph / 2, Math.min(tb + 0.5 + ph / 2, br.top - 0.5 - ph / 2)), ph);
  }
  var hvTacRaf = 0;
  function hvTacFollow(){ if(hvTacRaf) return; hvTacRaf = requestAnimationFrame(()=>{ hvTacRaf = 0; if(HV_STATE && hvViewActive()){ hvTacPillPlace(); if(HV_TAC_BOX){ hvTacCap(); hvTacFit(); } } }); }
  window.addEventListener('resize', hvTacFollow);
  if(typeof ResizeObserver==='function') try{ new ResizeObserver(hvTacFollow).observe(hvBoardEl); }catch(e){}
  function hvTacTouch(){ return !!(window.matchMedia && matchMedia('(pointer:coarse)').matches); }
  // ---- the move list: the icon after the move's badge and CLAMP letters (and in the comment card's head) ----
  function hvAddTac(el, node){
    const c = hvTacAt(node);
    if(!c) return;
    const s = hvEl('span', 'hv-tac-m');
    s.style.setProperty('--ic', 'url("'+tacIconUri(c.keys[0], tacIconOut(c, hvTacMe(), node.ply))+'")');
    const tip = 'Tactic: '+hvTacNames(c, ', ')+' \u00b7 '+hvTacWords(c, 'menu');
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', tip);
    s.title = tip;
    el.appendChild(s);
  }
  // a move's tactic changed: its cells in the list (in place), the board, the cards
  function hvTacShown(c){
    const S = HV_STATE;
    if(!S) return;
    S.main.forEach(n=>{
      const cell = document.querySelector('#hv-movelist .mv-san[data-node="'+n.id+'"]');
      if(cell){ cell.querySelectorAll('.hv-tac-m').forEach(x=> x.remove()); hvAddTac(cell, n); }
    });
    hvComCard();
    hvTacCard();
    hvTacDraw();
  }
  // ---- the tactic card: the names, whose and what happened, the tactic's moves and the move played instead (links that
  // play, like a comment's), your note, Edit. Beside the board the comment card's slot, above it; in one column right
  // under the board's controls (CSS order) ----
  function hvTacCard(){
    const el = document.getElementById('hv-tac-card'), S = HV_STATE, n = S ? S.cur : null;
    const c = HV_TAC_BOX ? null : hvTacAt(n);
    if(!c){ if(!el.hidden || el._k){ el.hidden = true; el.textContent = ''; el._k = ''; el.removeAttribute('aria-label'); } return; }
    const k = n.id+'|'+JSON.stringify(gnTacRow(c))+'|'+(S.me || '')+'|'+hvTacOpp();
    if(!el.hidden && el._k===k) return;
    const again = el._at!==n.id;
    el._k = k; el._at = n.id;
    el.textContent = '';
    const lab = hvNodeLabel(n), head = hvEl('div', 'tx-cc-head');
    head.appendChild(hvEl('span', 'tx-cc-t', 'Tactic \u00b7 '+lab));
    const ed = hvEl('button', 'tx-lnk tx-cc-ed', 'Edit');
    ed.type = 'button';
    ed.setAttribute('aria-label', 'Edit the tactic on '+lab+' (T)');
    head.appendChild(ed);
    el.appendChild(head);
    const tags = hvEl('div', 'tx-tags');
    c.keys.forEach(key=>{ const t = hvEl('span', 'tx-tag'); t.appendChild(tacIcon(key, tacIconOut(c, hvTacMe(), n.ply))); t.appendChild(hvEl('span', '', tacName(key))); tags.appendChild(t); });
    el.appendChild(tags);
    el.appendChild(hvEl('p', 'tx-cc-what', hvTacWords(c, 'long')));
    const legal = hvTacLegal(n.state, c.arrows), run = [];
    for(let i = 0; i < c.arrows.length && legal[i]; i++) run.push(c.arrows[i][0]+c.arrows[i][1]+(c.arrows[i][2] || ''));
    const line = hvSanLine(n, run, TAC_ARROW_MAX);
    if(line){ const p = hvEl('p', 'tx-cc-line'); p.appendChild(document.createTextNode('The tactic: ')); const b = hvEl('span', 'tx-cc-mv'); hvComText(b, line); p.appendChild(b); el.appendChild(p); }
    const next = n.children.find(x=> x.main);
    if(next && c.out!=='p'){ const p = hvEl('p', 'tx-cc-line'); p.appendChild(document.createTextNode('Played instead: ')); const b = hvEl('span', 'tx-cc-mv'); hvComText(b, hvNodeLabel(next)); p.appendChild(b); el.appendChild(p); }
    if(c.note) el.appendChild(hvEl('p', 'tx-cc-note', '\u201c'+c.note+'\u201d'));
    el.dataset.node = n.id;
    el.setAttribute('aria-label', 'Tactic on '+lab);
    el.hidden = false;
    if(again){ el.classList.add('is-again'); void el.offsetWidth; el.classList.remove('is-again'); }
  }
  document.getElementById('hv-tac-card').addEventListener('click', (e)=>{
    const mv = HV_STATE && e.target.closest('.hv-com-mv');
    if(mv && mv._mv){ hvMvGo(mv._mv); return; }
    if(e.target.closest('.tx-cc-ed') && HV_STATE) hvTacOpen(HV_STATE.cur, e.target.closest('.tx-cc-ed'));
  });
  // ---- the cue: one short sound when the review steps one move forward onto a marked move (Lichess plays a move's sound
  // only on a single forward step: ctrl.ts), never when jumping, going back, opening a game or another device's version
  // reopening it. It starts when the move's own sound has had its loud part (TAC_CUE_TAIL: until its 50 ms loudness falls
  // 12 dB under its peak, measured per theme and sound, 120 to 450 ms), so neither masks the other. Held right arrow:
  // marked moves pass silently, and letting go on one plays it then. Settings: Tactic sound (on); Sound Effects and Volume
  // rule it as every sound. One cue for every theme (the user, 2026-11-03), levelled like the move sounds (about -20 dBFS,
  // loudest 50 ms). After Uptown's soft move and castle sounds it plays 7.4 dB softer (6 dB under that soft move); after its
  // louder station sounds (the bell, the chime) at its full level, so their tails don't hide it (review, 2026-11-03).
  const TAC_CUE_TAIL = { felt:{ move:120, capture:215, check:275, checkmate:450 }, gameboy:{ move:355, capture:450, check:335, checkmate:450, castle:450, promote:450 },
    hustler:{ move:450, capture:395, check:275, checkmate:450 }, drivethru:{ move:120, capture:120, castle:120, check:450, checkmate:450, promote:305 },
    rose:{ move:120, capture:120, castle:255, check:450, checkmate:450, promote:445 }, chessbook:{ move:450, capture:145, castle:450, check:450, checkmate:450, promote:285 },
    uptown:{ move:145, capture:450, castle:450, check:450, checkmate:450, promote:450 },
    cards:{ move:375, capture:435, castle:450, check:215, checkmate:385, promote:185 },
    glass:{ move:450, capture:450, castle:450, check:450, checkmate:450, promote:450 },
    neon:{ move:175, capture:450, castle:450, check:210, checkmate:450, promote:450 },
    dino:{ move:120, capture:120, castle:255, check:445, checkmate:450, promote:450 },
    outerspace:{ move:125, capture:280, castle:120, check:450, checkmate:450, promote:450 } };
  const TAC_CUE_TRIM = { uptown:-7.4 }, TAC_CUE_SOFT = ['move', 'castle'];
  var hvTacCueT = 0, hvTacCueN = null, hvTacHeld = null;          // hvTacHeld: { node, keys, at } of a held key's step
  function hvTacCueMs(keys){
    const skin = (lookPrefs && lookPrefs.skin) || 'felt', T = TAC_CUE_TAIL[skin] || TAC_CUE_TAIL.felt;
    let ms = 120;
    (keys || []).forEach((k, i)=>{ if(soundSourceFor(skin, k)) ms = Math.max(ms, i * 110 + (T[k] || TAC_CUE_TAIL.felt[k] || 450)); });
    return ms;
  }
  // keys: the move's own sounds (the trim only after soft ones); an upload of yours gets the same trim, since Even out
  // volume levels it to the built-in cue
  function hvTacCuePlay(keys){
    if(!soundPrefs.enabled || soundPrefs.tactic===false) return;
    const skin = (lookPrefs && lookPrefs.skin) || 'felt', p = soundPick(skin, 'tactic');
    const soft = (keys || []).every(k=> TAC_CUE_SOFT.indexOf(k) >= 0 || !soundSourceFor(skin, k));
    playSoundSrc(p.src, (p.gainDb || 0) + (soft ? (TAC_CUE_TRIM[skin] || 0) : 0));
  }
  // hvGoNode's single step onto node (keys: the move's own sounds); rep: a held key's repeat
  function hvTacCue(node, keys, rep){
    clearTimeout(hvTacCueT); hvTacCueT = 0;
    if(!hvTacAt(node)) return;
    if(rep){ hvTacHeld = { node, keys:keys || [], at:performance.now() }; return; }
    const S = HV_STATE;
    hvTacCueN = node;
    hvTacCueT = setTimeout(()=>{ hvTacCueT = 0; if(HV_STATE===S && S.cur===node && hvViewActive()) hvTacCuePlay(keys); }, hvTacCueMs(keys));
  }
  // the held key let go on a marked move: the cue once that step's own move sound has had its loud part (review,
  // 2026-11-03: it played at once, over the move's sound)
  document.addEventListener('keyup', (e)=>{
    if(e.key!=='ArrowRight' || !hvTacHeld) return;
    const H = hvTacHeld, n = H.node, S = HV_STATE;
    hvTacHeld = null;
    if(!S || S.cur!==n || !hvViewActive() || !hvTacAt(n)) return;
    clearTimeout(hvTacCueT);
    hvTacCueN = n;
    hvTacCueT = setTimeout(()=>{ hvTacCueT = 0; if(HV_STATE===S && S.cur===n && hvViewActive() && hvTacAt(n)) hvTacCuePlay(H.keys); }, Math.max(0, H.at + hvTacCueMs(H.keys) - performance.now()));
  });
  hvOnNode((node)=>{
    if(hvTacHeld && hvTacHeld.node!==node) hvTacHeld = null;
    if(hvTacCueT && node!==hvTacCueN){ clearTimeout(hvTacCueT); hvTacCueT = 0; }          // moved on before it played: none
    if(HV_TAC_BOX && HV_TAC_BOX.node!==node) hvTacClose(false);
  });
  // Go to it (the Tactics tab's rows and cards, the brief): the review opens at the position before the marked move and,
  // after CLAMP's beat, plays it as the right arrow does, so the cue follows; reduced motion lands on it, silent
  var hvTacGoT = 0;
  function hvTacGo(at){
    clearTimeout(hvTacGoT); hvTacGoT = 0;
    const S = HV_STATE, n = S && at ? S.main[at.ply - 1] : null;
    if(!n || !n.move) return;
    const say = ()=>{ clearTimeout(hvLiveT); const c = hvTacAt(n); hvSay(hvNodeLabel(n)+(c ? '. '+hvTacSay(c) : '')); };
    if(reducedMotion()){ if(S.cur!==n) hvGoNode(n); say(); return; }
    if(S.cur!==n.parent) hvGoNode(n.parent);
    clearTimeout(hvLiveT);
    hvTacGoT = setTimeout(()=>{
      hvTacGoT = 0;
      if(HV_STATE!==S || S.cur!==n.parent || !hvViewActive()) return;
      hvGoNode(n, { sound:true });
    }, HV_CLAMP_GO_MS);
  }
  hvOnGame(()=>{ clearTimeout(hvTacGoT); hvTacGoT = 0; clearTimeout(hvTacCueT); hvTacCueT = 0; hvTacHeld = null; hvTacClose(false); hvTacSeen = ''; });
  onLeavePlay(()=>{ clearTimeout(hvTacGoT); hvTacGoT = 0; clearTimeout(hvTacCueT); hvTacCueT = 0; hvTacHeld = null; hvTacClose(false); hvTacPillOff(); });
  // ---- the move menu's Tactic row (every main-line move of a game, either side's): the chance on the move (its name and
  // what happened; it opens the box), Mark a tactic... or Edit the tactic... (T), and on a game with no chances "No
  // tactics in this game" (you reviewed it and found none: it counts as marked) ----
  function hvTacOk(node){ const S = HV_STATE; return !!(S && node && node.main && node.parent && S.nodes.has(node.id) && hvAnnId() && !S.game._practice); }
  function hvTacRow(el, node){
    const c = hvTacAt(node), S = HV_STATE;
    const wrap = hvEl('div', 'tx-row'), head = hvEl('div', 'hv-bdg-head');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Tactic');
    head.appendChild(hvEl('span', 'hv-pop-head', 'Tactic'));
    wrap.appendChild(head);
    const item = (cls, fn)=>{
      const b = hvEl('button', 'hv-pop-item '+cls);
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.addEventListener('click', (e)=>{ e.stopPropagation(); const back = hvMenu && hvMenu.opener; hvMenuClose(); fn(back); });
      wrap.appendChild(b);
      return b;
    };
    if(c){
      const b = item('tx-has', (back)=> hvTacOpen(node, back));
      const tag = hvEl('span', 'tx-tag');
      tag.appendChild(tacIcon(c.keys[0], tacIconOut(c, hvTacMe(), node.ply)));
      tag.appendChild(hvEl('span', 'tx-tag-n', hvTacNames(c, ' + ')));
      b.appendChild(tag);
      b.appendChild(hvEl('span', 'tx-had', hvTacWords(c, 'menu')));
      b.setAttribute('aria-label', hvTacNames(c)+', '+hvTacWords(c, 'menu')+'. Edit');
    }
    const add = item('tx-add', (back)=> hvTacOpen(node, back));
    const plus = hvEl('span', 'tx-plus', c ? '\u270e' : '+');
    plus.setAttribute('aria-hidden', 'true');
    add.appendChild(plus);
    add.appendChild(hvEl('span', 'tx-add-t', c ? 'Edit the tactic\u2026' : 'Mark a tactic\u2026'));
    const k = hvEl('span', 'kbd', 'T');
    k.setAttribute('aria-hidden', 'true');
    add.appendChild(k);
    add.setAttribute('aria-keyshortcuts', 'T');
    if(!hvTacListOf(S).length){
      const none = !!hvTacRoot(S).tacNone;
      const nb = item('tx-none', ()=> hvTacNone(!none));
      nb.setAttribute('role', 'menuitemcheckbox');
      nb.setAttribute('aria-checked', none ? 'true' : 'false');
      nb.appendChild(hvEl('span', 'tx-none-box', none ? '\u2713' : ''));
      nb.appendChild(hvEl('span', '', 'No tactics in this game'));
    }
    el.appendChild(wrap);
    el.appendChild(hvEl('div', 'hv-pop-sep'));
  }
  // "No tactics in this game": on, or off again (only on a game with no chances)
  function hvTacNone(on){
    const S = HV_STATE;
    if(!S || !hvAnnId() || hvTacListOf(S).length) return;
    hvTacRoot(S).tacNone = !!on;
    hvAnnSave();
    hvSay(on ? 'Marked: no tactics in this game.' : 'No longer marked as a game with no tactics.');
  }
  // T: mark or edit the move on the board
  function hvTacKey(){
    const S = HV_STATE, n = S && S.cur;
    if(!hvTacOk(n)){ hvSay('Step to a move of the game to mark a tactic.'); return; }
    hvTacOpen(n, document.activeElement && document.activeElement!==document.body ? document.activeElement : null);
  }
  // ---- the tactic box (role=dialog: a head, a body that scrolls, the actions always in view). Where it goes: three columns,
  // the right column in the Engine card's place (the moves stay under it); two columns, the top of the right column in
  // card 1's place; one column, under the board in place of the strips and the controls, the page scrolled so the board's
  // top is at the screen's top (the corner buttons step aside). It never runs past the screen's bottom: the body scrolls.
  // While it is open the board marks: a click or tap on a square puts a piece in or out (with Icon on: Move, the icon's
  // square); right-click and drag (press, hold and drag on touch) draws one of the tactic's moves, the same one again takes
  // it off; nothing on the board moves. What happened is preset from the game's next move; the pieces from the moves. ----
  var HV_TAC_BOX = null;      // { node, c (the chance being marked), was (the one edited), el, pick, outSet, sqSet, clampOn, q, more, err, back, noteOpen, promo, order, temp, band }
  // the names in the order the chips offer them: your most used first (every game's record), then TAC_KEYS's
  function hvTacOrder(){
    const n = {};
    try{ Object.keys(GN.notes).forEach(id=>{ if(gnIsAn(id)) gnTacOf(id.slice(3)).list.forEach(c=> c.keys.forEach(k=>{ n[k] = (n[k] || 0) + 1; })); }); }catch(e){}
    return TAC_KEYS.slice().sort((a, b)=> (n[b] || 0) - (n[a] || 0) || TAC_KEYS.indexOf(a) - TAC_KEYS.indexOf(b));
  }
  // what happened, from the game's next move: played when it is arrow 1, or when arrow 1 is a capture and the next move
  // captures on the same square (the same piece taken another way); missed otherwise; '' (you pick) when arrow 1 isn't a
  // legal move there; 'e' on the game's last move
  function hvTacPreset(node, arrows){
    const S = HV_STATE, next = S.main[node.ply];
    if(!next) return 'e';
    const a = arrows[0];
    if(!a) return '';
    let r = null;
    try{ r = pzApplyUCI(node.state, a[0]+a[1]+(a[2] || '')); }catch(e){ r = null; }
    if(!r || !r.move) return '';
    if(next.uci===a[0]+a[1]+(a[2] || '')) return 'p';
    const cap = (m)=> !!(m.captured || m.isEP);
    return cap(r.move) && next.move && cap(next.move) && next.move.to===r.move.to && (r.move.promotion || '')===(next.move.promotion || '') ? 'p' : 'm';      // (a pawn taking on the last rank: the same piece too)
  }
  // the pieces, from the moves: those the side who has it moves and the other side's its arrows land on, in the position
  // after the marked move (18.Rd4 Bxb3 axb3 exd4: Be6, Nb3, e5, Rd4)
  function hvTacPieces(node, c){
    const out = [], b = node.state.board, add = (s)=>{ if(out.indexOf(s) < 0 && out.length < TAC_SQ_MAX) out.push(s); };
    c.arrows.forEach(a=>{
      const f = b[nbAlgIdx(a[0])], t = b[nbAlgIdx(a[1])];
      if(f && f.color===c.side) add(a[0]);
      if(t && t.color!==c.side) add(a[1]);
    });
    return out;
  }
  // "Same chance as after 18. Rd4": the same side's chance two moves earlier, still standing (its last turn), with this
  // first name and first move
  function hvTacSameAs(node, c){
    const S = HV_STATE, prev = node.ply > 2 ? S.main[node.ply - 3] : null, c0 = prev && prev.tac;
    if(!c0 || node.tac || c0.plies[c0.plies.length - 1]!==node.ply - 2 || c0.plies.length >= TAC_TURN_MAX || c0.side!==c.side) return null;
    if(!c.keys.length || c0.keys.indexOf(c.keys[0]) < 0 || !c.arrows[0] || !c0.arrows[0] || c.arrows[0][0]!==c0.arrows[0][0] || c.arrows[0][1]!==c0.arrows[0][1]) return null;
    return { c0, at:prev };
  }
  // the game's next move as a "+ 19. axb3 (game)" chip, while the moves so far follow the game
  function hvTacGameNext(node, c){
    const S = HV_STATE;
    if(c.arrows.length >= TAC_ARROW_MAX) return null;
    for(let i = 0; i < c.arrows.length; i++){
      const m = S.main[node.ply + i], a = c.arrows[i];
      if(!m || m.uci!==a[0]+a[1]+(a[2] || '')) return null;
    }
    return S.main[node.ply + c.arrows.length] || null;
  }
  function hvTacSquareLabel(node, s){ const p = node.state.board[nbAlgIdx(s)]; return (p && p.type!=='p' ? p.type.toUpperCase() : '')+s; }
  function hvTacOpen(node, back){
    const S = HV_STATE;
    if(!hvTacOk(node) || pxPlaying()) return;
    hvMenuClose();
    hvLcClose();
    hvSqAskEnd();
    if(HV_TAC_BOX) hvTacClose(false);
    if(hvAnnTimer) hvAnnSave();          // an edit still waiting to be saved goes first: the box's save may go to the record
    if(S.cur!==node) hvGoNode(node);
    const was = node.tac || null;
    const c = was ? { plies:was.plies.slice(), keys:was.keys.slice(), side:was.side, out:was.out, arrows:was.arrows.map(a=> a.slice()), sq:was.sq.slice(), note:was.note, ic:was.ic }
      : { plies:[node.ply], keys:[], side:node.state.turn, out:'', arrows:[], sq:[], note:'', ic:'' };
    if(!was) c.out = hvTacPreset(node, c.arrows);
    const el = hvEl('div', 'tx-box');
    el.id = 'tx-box';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Tactic after '+hvNodeLabel(node));
    HV_TAC_BOX = { node, c, was, el, pick:false, outSet:!!was, sqSet:!!was, clampOn:false, q:'', more:false, err:'', back:back || null, noteOpen:false, promo:-1, order:hvTacOrder(), temp:null, band:'', flip:false };
    el.addEventListener('keydown', hvTacBoxKey);
    el.addEventListener('focusin', (e)=>{ if(e.target.closest && e.target.closest('.tx-chips[role="group"]')) hvTacRove(e.target); });
    el.addEventListener('click', hvTacBoxClick);
    el.addEventListener('input', hvTacBoxInput);
    hvTacPlace();
    hvTacRender();
    hvRenderBoard();
    hvTacCard();
    hvBoardEl.closest('.hv-frame').classList.add('is-tx-marking');
    // the chips' two rows again once the fonts are in (a name's width changes with them)
    const X0 = HV_TAC_BOX;
    try{ if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ if(HV_TAC_BOX===X0) hvTacFit(); }); }catch(e){}
    const f = el.querySelector(HV_TAC_BOX.band==='one' ? '.tx-chip.is-ico' : '#tx-q') || el.querySelector('.tx-chip');
    if(f) try{ f.focus({ preventScroll:true }); }catch(e){}
    hvSay('Marking a tactic after '+hvNodeLabel(node)+'. '+hvTacSideName(c.side)+' to move.');
  }
  // the box where it goes for the layout (and again when the layout changes while it is open)
  function hvTacPlace(){
    const X = HV_TAC_BOX;
    if(!X) return;
    const $ = (id)=> document.getElementById(id), box = X.el, frame = hvBoardEl.closest('.hv-frame'), col = document.querySelector('#view-play-history .hv-boardcol');
    ['hv-engine', 'hv-tabs'].forEach(id=> $(id).classList.remove('tx-hide'));
    col.classList.remove('is-tx');
    document.body.classList.remove('tx-marking-phone');
    const band = hvMqPhone.matches ? 'one' : hvMqWide.matches ? 'three' : 'two';
    X.band = band;
    box.classList.toggle('is-phone', band==='one');
    if(band==='one'){ frame.after(box); col.classList.add('is-tx'); document.body.classList.add('tx-marking-phone'); }
    else if(band==='two'){ const t = $('hv-tabs'); t.parentNode.insertBefore(box, t); t.classList.add('tx-hide'); }
    else { const e = $('hv-engine'); e.parentNode.insertBefore(box, e); e.classList.add('tx-hide'); }
    box.querySelector('.tx-bh') && (box.querySelector('.tx-bh').style.paddingRight = '');
    requestAnimationFrame(()=>{
      if(HV_TAC_BOX!==X) return;
      if(band==='one'){
        const pill = document.getElementById('hv-tac-pill'), t = (pill || frame).getBoundingClientRect().top;
        window.scrollBy(0, t - 8);
      } else {
        // the floating Settings button sits over the right column's top corner: the head keeps clear of it
        const fab = $('settings-fab'), h = box.querySelector('.tx-bh');
        if(fab && h && fab.getClientRects().length){
          const f = fab.getBoundingClientRect(), r = box.getBoundingClientRect();
          if(f.left < r.right && f.right > r.left && f.bottom > r.top && f.top < r.top + 60) h.style.paddingRight = Math.ceil(r.right - f.left + 6)+'px';
        }
      }
      hvTacCap(true);
      hvTacFit();
      // three columns: the marked move is the moves pane's first row (the box at its height first), so the game's next
      // moves (the box's "Game:" and "+ (game)") show under it (review, 2026-11-03: it sat on the pane's bottom edge)
      const cur = band==='three' && document.querySelector('#hv-movelist .mv-viewed'), pane = cur && cur.closest('#hv-pane-moves, .hv-pane');
      if(pane) pane.scrollTop = Math.max(0, pane.scrollTop + cur.getBoundingClientRect().top - pane.getBoundingClientRect().top - 4);
    });
  }
  // the box never runs past the screen's bottom (its body scrolls; Save and Cancel stay in view)
  // (place: the box was just put; in one column a screen too short for 220 px under the board (a phone on its side)
  // scrolls the page on, the board's top going off the screen, so Save stays on it: review, 2026-11-03)
  function hvTacCap(place){
    const X = HV_TAC_BOX;
    if(!X) return;
    X.el.style.maxHeight = '';
    let t = X.el.getBoundingClientRect().top;
    if(place && X.band==='one' && window.innerHeight - t - 8 < 220){ window.scrollBy(0, Math.ceil(t + 228 - window.innerHeight)); t = X.el.getBoundingClientRect().top; }
    X.el.style.maxHeight = Math.max(220, Math.floor(window.innerHeight - Math.max(0, t) - 8))+'px';
  }
  if(hvMqWide.addEventListener){ [hvMqWide, hvMqPhone].forEach(mq=> mq.addEventListener('change', ()=>{ if(HV_TAC_BOX) requestAnimationFrame(()=>{ hvTacPlace(); hvTacRender(); }); })); }
  function hvTacClose(refocus){
    const X = HV_TAC_BOX;
    if(!X) return;
    HV_TAC_BOX = null;
    hvTacPress = null;
    if(annoHoldActive && X.held) annoHoldActive = false;
    X.el.remove();
    ['hv-engine', 'hv-tabs'].forEach(id=>{ const e = document.getElementById(id); if(e) e.classList.remove('tx-hide'); });
    const col = document.querySelector('#view-play-history .hv-boardcol');
    if(col) col.classList.remove('is-tx');
    document.body.classList.remove('tx-marking-phone');
    const frame = hvBoardEl.closest('.hv-frame');
    if(frame) frame.classList.remove('is-tx-marking');
    hvTacSeen = '';
    if(HV_STATE){ hvRenderBoard(); hvTacCard(); setTimeout(()=>{ try{ if(!HV_TAC_BOX) hvAnnRefresh(); }catch(e){} }, 0); }      // a version that arrived meanwhile
    if(refocus){
      const b = X.back && !document.contains(X.back) && X.back.dataset && X.back.dataset.node ? document.querySelector('#hv-movelist .mv-san[data-node="'+X.back.dataset.node+'"]') : X.back;
      if(b && document.contains(b)) try{ b.focus({ preventScroll:true }); }catch(e){}
    }
  }
  // the box drawn again from its state (the keyboard's place kept by data-fid, the body's scroll kept)
  function hvTacRender(){
    const X = HV_TAC_BOX;
    if(!X) return;
    const S = HV_STATE, el = X.el, node = X.node, c = X.c, phone = X.band==='one', touch = hvTacTouch(), me = hvTacMe(), mine = !me || c.side===me;
    const fa = document.activeElement, fid = fa && el.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '', caret = fa && fa.tagName==='INPUT' ? [fa.selectionStart, fa.selectionEnd] : null;
    const oldBody = el.querySelector('.tx-body'), y = oldBody ? oldBody.scrollTop : 0;
    el.textContent = '';
    const btn = (cls, text, fid2)=>{ const b = hvEl('button', cls, text); b.type = 'button'; if(fid2) b.dataset.fid = fid2; return b; };
    // head
    const h = hvEl('div', 'tx-bh'), bt = hvEl('div', 'tx-bt');
    bt.appendChild(hvEl('b', '', 'Tactic after '+hvNodeLabel(node)));
    bt.appendChild(hvEl('span', '', hvTacSideName(c.side)+' to move \u00b7 '+(!me ? hvTacSideName(c.side)+'\u2019s' : mine ? 'yours' : hvTacOpp()+'\u2019s')));
    h.appendChild(bt);
    const x = btn('tx-x', '\u00d7', 'x');
    x.dataset.act = 'cancel';
    x.setAttribute('aria-label', 'Close');
    h.appendChild(x);
    el.appendChild(h);
    const body = hvEl('div', 'tx-body');
    el.appendChild(body);
    const field = (label, hint, cls)=>{
      const f = hvEl('div', 'tx-f'+(cls ? ' '+cls : ''));
      const l = hvEl('div', 'tx-fl', label);
      if(hint){ if(typeof hint==='string') l.appendChild(hvEl('i', '', hint)); else l.appendChild(hint); }
      f.appendChild(l);
      body.appendChild(f);
      return f;
    };
    // 1. the tactic: up to 3 names (search, chips with their icons, More); a phone: the search is the first chip of one sideways row
    const f1 = field('Tactic', phone ? '' : 'up to 3 names', phone ? 'is-nolabel' : '');
    const offer = X.order.filter(k=> mine || k!=='defensiveMove');
    if(!phone || X.qOpen){
      const q = hvEl('input', 'tx-in');
      q.id = 'tx-q'; q.type = 'search'; q.value = X.q; q.dataset.fid = 'q';
      q.placeholder = 'Search: fork, removal of the guard\u2026';
      q.setAttribute('aria-label', 'Search tactics');
      q.setAttribute('autocomplete', 'off');
      f1.appendChild(q);
    }
    const chip = (k, fidp)=>{
      const on = c.keys.indexOf(k) >= 0, b = btn('tx-chip is-ico', '', fidp+k);
      b.appendChild(tacIcon(k, '', on ? 'is-ring' : ''));
      b.appendChild(document.createTextNode(tacName(k)));
      b.dataset.act = 'key'; b.dataset.k = k;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      return b;
    };
    const qs = X.q.trim().toLowerCase();
    if(qs){
      const hits = hvTacFind(qs, offer), res = hvEl('div', 'tx-chips tx-res');
      res.setAttribute('role', 'group');
      res.setAttribute('aria-label', 'Tactics found');
      if(hits.length) hits.forEach(k=> res.appendChild(chip(k, 'r|')));
      else res.appendChild(hvEl('p', 'tx-none-t', 'No tactic named \u201c'+X.q.trim()+'\u201d. The list is your 31 icons.'));
      f1.appendChild(res);
    } else {
      const chips = hvEl('div', 'tx-chips'+(phone ? ' is-scroll' : ' is-fill'));
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', 'Tactic names');
      if(phone && !X.qOpen){ const f = btn('tx-chip is-find', '', 'find'); f.dataset.act = 'find'; f.setAttribute('aria-label', 'Search tactics'); f.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m10.4 10.4 3.6 3.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'; chips.appendChild(f); }
      c.keys.concat(offer.filter(k=> c.keys.indexOf(k) < 0)).slice(0, phone ? 8 : 12).forEach((k, i)=>{ const b = chip(k, 'k|'); b.dataset.o = String(i); chips.appendChild(b); });
      const more = btn('tx-chip is-more', X.more ? 'Fewer' : 'More\u2026', 'more');
      more.dataset.act = 'more';
      more.setAttribute('aria-expanded', X.more ? 'true' : 'false');
      chips.appendChild(more);
      f1.appendChild(chips);
      if(X.more){
        const all = hvEl('div', 'tx-more');
        TAC_GROUPS.forEach(G=>{
          const ks = G[1].filter(k=> offer.indexOf(k) >= 0);
          if(!ks.length) return;
          all.appendChild(hvEl('div', 'tx-fl tx-more-h', G[0]));
          const g = hvEl('div', 'tx-chips');
          g.setAttribute('role', 'group');
          g.setAttribute('aria-label', G[0]);
          ks.forEach(k=> g.appendChild(chip(k, 'm|')));
          all.appendChild(g);
        });
        f1.appendChild(all);
      }
    }
    // 2. its moves, from the board: numbered while they are legal moves in order
    const f2 = field('Moves', phone ? '' : (touch ? 'hold and drag on the board' : 'right-click and drag on the board'), phone ? 'is-row' : '');
    const mc = hvEl('div', 'tx-chips');
    const legal = hvTacLegal(node.state, c.arrows);
    let st = node.state, num = 0;
    c.arrows.forEach((a, i)=>{
      const m = hvEl('span', 'tx-chip is-sq');
      if(legal[i]){
        let r = null;
        try{ r = pzApplyUCI(st, a[0]+a[1]+(a[2] || '')); }catch(e){ r = null; }
        num++;
        const n = hvEl('span', 'tx-num', String(num));
        n.setAttribute('aria-hidden', 'true');
        m.appendChild(n);
        m.appendChild(document.createTextNode(r ? pzMoveToSAN(st, r.move, r.next) : a[0]+'-'+a[1]));
        if(r) st = r.next;
      } else m.appendChild(document.createTextNode(a[0]+'-'+a[1]+(a[2] ? '='+a[2].toUpperCase() : '')));
      mc.appendChild(m);
    });
    const gn = hvTacGameNext(node, c);
    if(gn){ const g = btn('tx-chip is-game', '+ '+hvNodeLabel(gn)+' (game)', 'game'); g.dataset.act = 'game'; g.setAttribute('aria-label', 'Add the game\u2019s move '+hvNodeLabel(gn)); mc.appendChild(g); }
    if(c.arrows.length){ const u = btn('tx-lnk', 'Undo', 'undo'); u.dataset.act = 'undo'; u.setAttribute('aria-label', 'Take off the last move'); mc.appendChild(u); }
    if(!touch){ const t = hvEl('input', 'tx-in tx-type'); t.id = 'tx-mv'; t.dataset.fid = 'mv'; t.placeholder = c.arrows.length ? 'more' : 'Bxb3 axb3'; t.setAttribute('aria-label', 'Type the tactic\u2019s moves, then Enter (Bxb3 axb3, or f3-d4)'); t.setAttribute('autocomplete', 'off'); mc.appendChild(t); }
    f2.appendChild(mc);
    if(X.promo >= 0 && c.arrows[X.promo]){
      const pr = hvEl('div', 'tx-chips tx-promo');
      pr.setAttribute('role', 'radiogroup');
      pr.setAttribute('aria-label', 'Promote to');
      pr.appendChild(hvEl('span', 'tx-promo-l', 'Promote to'));
      [['q', 'Queen'], ['n', 'Knight'], ['r', 'Rook'], ['b', 'Bishop']].forEach(p=>{
        const b = btn('tx-chip', p[1], 'pr|'+p[0]);
        b.dataset.act = 'promo'; b.dataset.p = p[0];
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', c.arrows[X.promo][2]===p[0] ? 'true' : 'false');
        pr.appendChild(b);
      });
      f2.appendChild(pr);
    }
    const same = hvTacSameAs(node, c);
    if(same){
      const sl = hvEl('div', 'tx-same');
      sl.appendChild(document.createTextNode('Same chance as after '+hvNodeLabel(same.at)+': '));
      const sb = btn('tx-lnk', 'add this turn', 'same');
      sb.dataset.act = 'same';
      sb.setAttribute('aria-label', 'Same chance as after '+hvNodeLabel(same.at)+': add this turn to it');
      sl.appendChild(sb);
      f2.appendChild(sl);
    }
    // 3. what happened, with the game's move beside it (the preset can be checked)
    const next = S.main[node.ply];
    const gm = hvEl('span', 'tx-game');
    gm.appendChild(document.createTextNode('Game: '));
    gm.appendChild(hvEl('b', '', next ? hvNodeLabel(next) : 'ended here'));
    const f3 = field('What happened', gm);
    if(!next){ c.out = 'e'; X.flip = false; f3.appendChild(hvEl('p', 'tx-over', 'Game over: the game ended after this move.')); }
    else {
      // Four choices (2026-11-05, the user: "it's supposed to be from Black's perspective, so it has to be they played it
      // or they missed it ... have all 4 options"): this side's chance, played or missed, and the other side's. The other
      // side's is their tactic starting WITH this move (4. Bb5, setting up Bxc6 against the knight that holds e5): it is
      // filed where the review keeps that side's chances, after the move before (3...Nc6, White to move), with this move
      // first in its moves (hvTacFinal). Not on the game's first move (nothing before it), a chance over several turns, or
      // when the move before already holds a tactic.
      const two = hvEl('div', 'tx-two is-four');
      two.setAttribute('role', 'radiogroup');
      two.setAttribute('aria-label', 'What happened');
      const other = c.side==='w' ? 'b' : 'w', flipWhy = hvTacFlipWhy(X);
      const say = (side, verb)=> me ? (side===me ? 'You ' : 'They ')+verb+' it' : hvTacSideName(side)+' '+verb+' it';
      [[c.side, 'p', false], [c.side, 'm', false], [other, 'p', true], [other, 'm', true]].forEach(([side, v, flip], i)=>{
        const on = c.out===v && !!X.flip===flip, b = btn('', say(side, v==='p' ? 'played' : 'missed'), 'out|'+v+(flip ? '|f' : ''));
        b.dataset.act = 'out'; b.dataset.v = v; b.dataset.flip = flip ? '1' : '0';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        b.tabIndex = on || (!c.out && !i) ? 0 : -1;
        if(flip && flipWhy){ b.disabled = true; b.title = flipWhy; }
        two.appendChild(b);
      });
      f3.appendChild(two);
      if(X.flip && !flipWhy){
        const prev = S.main[node.ply - 2];
        f3.appendChild(hvEl('p', 'tx-flip-note', 'Saved as '+hvTacSideName(other)+'\u2019s tactic starting with '+hvNodeLabel(node)+' \u2014 kept after '+hvNodeLabel(prev)+', '+hvTacSideName(other)+' to move.'));
      } else if(flipWhy && X.flip){ X.flip = false; }
    }
    // 4. the pieces (preset from the moves; a click on the board adds or removes one)
    const f4 = field('Pieces', phone ? '' : (touch ? 'from the moves; tap a piece to add or remove' : 'from the moves; click a piece to add or remove'), phone ? 'is-row' : '');
    const pc = hvEl('div', 'tx-chips');
    c.sq.forEach(s=>{
      const lab = hvTacSquareLabel(node, s), b = btn('tx-chip is-sq', lab, 'sq|'+s);
      b.dataset.act = 'unsq'; b.dataset.s = s;
      const xx = hvEl('span', 'tx-cx', '\u00d7');
      xx.setAttribute('aria-hidden', 'true');
      b.appendChild(xx);
      b.setAttribute('aria-label', 'Take '+lab+' off');
      pc.appendChild(b);
    });
    if(!c.sq.length) pc.appendChild(hvEl('span', 'tx-none-t', 'None yet'));
    if(!touch){ const t = hvEl('input', 'tx-in tx-type'); t.id = 'tx-sqin'; t.dataset.fid = 'sqin'; t.placeholder = 'b3 d4'; t.setAttribute('aria-label', 'Type squares to add or remove, then Enter (b3 d4)'); t.setAttribute('autocomplete', 'off'); pc.appendChild(t); }
    f4.appendChild(pc);
    // 4b. the icon's square: where move 1 lands unless you move it (Move, then a square); one line, its hint the chip's title
    if(c.keys.length){
      const ks = hvTacKeySq(c, node), why = X.pick ? (touch ? 'now tap a square' : 'now click a square') : hvTacKeyWhy(c);
      const fI = field('Icon on', null, 'is-row is-line');
      const ir = hvEl('div', 'tx-chips tx-icon-row');
      const ch = hvEl('span', 'tx-chip is-sq');
      ch.appendChild(tacIcon(c.keys[0], tacIconOut(c, me, node.ply), 'is-ring'));
      ch.appendChild(document.createTextNode(ks || '-'));
      ch.title = 'Icon on '+ks+': '+why;
      ch.setAttribute('aria-label', 'Icon on '+ks+', '+why);
      ir.appendChild(ch);
      const mv = btn('tx-lnk', X.pick ? 'Cancel moving' : 'Move', 'icmove');
      mv.dataset.act = 'pick';
      mv.setAttribute('aria-pressed', X.pick ? 'true' : 'false');
      mv.setAttribute('aria-label', X.pick ? 'Stop moving the icon' : 'Move the icon: then '+(touch ? 'tap' : 'click')+' a square');
      ir.appendChild(mv);
      if(c.ic && !X.pick){ const rs = btn('tx-lnk', 'Back to '+hvTacKeySq(Object.assign({}, c, { ic:'' }), node), 'icback'); rs.dataset.act = 'icback'; ir.appendChild(rs); }
      fI.appendChild(ir);
    }
    // 5. a chance your own move allowed: one optional CLAMP letter, offered from its name (never set by itself)
    const L = hvClampOk(node) && hvMoveMine(node) ? (c.keys.map(k=> TAC_CLAMP_OF[k]).find(Boolean) || '') : '';
    X.clampL = L;
    if(L){
      const K = CLAMP_BY[L], f5 = field('CLAMP', phone ? '' : 'your move', phone ? 'is-row' : ''), cc = hvEl('div', 'tx-chips'), has = !!(node.clamp && L in node.clamp);
      const d = hvEl('span', 'tx-ckd', L);
      d.style.background = K.color;
      d.setAttribute('aria-hidden', 'true');
      if(has){ const s = hvEl('span', 'tx-chip is-ck is-on'); s.appendChild(d); s.appendChild(document.createTextNode(K.short+' \u00b7 on this move')); cc.appendChild(s); }
      else {
        const b = btn('tx-chip is-ck', '', 'clamp');
        b.dataset.act = 'clamp';
        b.setAttribute('aria-pressed', X.clampOn ? 'true' : 'false');
        b.appendChild(d);
        b.appendChild(document.createTextNode('Also mark '+K.short));
        cc.appendChild(b);
      }
      f5.appendChild(cc);
    }
    // 6. a note (one line; a phone: "Add a note" in the actions bar opens it)
    if(!phone || X.noteOpen){
      const f6 = hvEl('div', 'tx-f');
      const nt = hvEl('input', 'tx-in');
      nt.id = 'tx-note'; nt.dataset.fid = 'note'; nt.maxLength = TAC_NOTE_MAX; nt.value = c.note;
      nt.placeholder = 'Note (optional): what you saw, or didn\u2019t';
      nt.setAttribute('aria-label', 'Note');
      f6.appendChild(nt);
      body.appendChild(f6);
    }
    if(phone && X.was){ const d = btn('tx-lnk tx-del', 'Delete this tactic', 'del'); d.dataset.act = 'delete'; body.appendChild(d); }
    const msg = hvEl('p', 'tx-err', X.err);
    msg.setAttribute('role', 'alert');
    msg.hidden = !X.err;
    body.appendChild(msg);
    // the actions: Delete (editing) or, on a phone, the note; Cancel; Save
    const acts = hvEl('div', 'tx-acts');
    if(phone && !X.noteOpen){ const nb = btn('tx-lnk tx-note-l', c.note ? 'Edit the note' : 'Add a note', 'notel'); nb.dataset.act = 'note'; acts.appendChild(nb); }
    else if(!phone && X.was){ const d = btn('tx-lnk tx-del', 'Delete', 'del'); d.dataset.act = 'delete'; d.setAttribute('aria-label', 'Delete this tactic'); acts.appendChild(d); }
    acts.appendChild(hvEl('span', 'tx-sp'));
    const ca = btn('tx-btn', 'Cancel', 'cancel'); ca.dataset.act = 'cancel'; acts.appendChild(ca);
    const sv = btn('tx-btn is-go', 'Save', 'save'); sv.dataset.act = 'save'; acts.appendChild(sv);
    el.appendChild(acts);
    body.scrollTop = y;
    if(X.band) hvTacFit();          // first: a chip it moves loses the focus (review, 2026-11-03)
    if(fid){
      const t = Array.from(el.querySelectorAll('[data-fid]')).find(e=> e.dataset.fid===fid && !e.hidden) || (fid.indexOf('|') > 0 ? Array.from(el.querySelectorAll('[data-fid]')).find(e=> !e.hidden && e.dataset.fid.split('|')[0]===fid.split('|')[0]) : null);
      if(t){ try{ t.focus({ preventScroll:true }); }catch(e){} if(caret && t.setSelectionRange) try{ t.setSelectionRange(caret[0], caret[1]); }catch(e){} }
    }
    hvTacRove();
  }
  // beside a board the chips fill TWO rows: the names you picked first, then your most used, each in the first row it
  // fits (a short name fills the gap a long one leaves), More last on the second; the rest stay under More
  function hvTacFit(){
    const X = HV_TAC_BOX;
    if(!X || X.band==='one') return;
    const chips = X.el.querySelector('.tx-chips.is-fill');
    if(!chips || !chips.clientWidth) return;
    const more = chips.querySelector('.is-more'), cs = Array.from(chips.querySelectorAll('.tx-chip.is-ico')).sort((a, b)=> Number(a.dataset.o) - Number(b.dataset.o));      // their own order, however a fit before left them
    cs.forEach(b=>{ b.hidden = false; });
    const W = chips.clientWidth, G = 4, mw = more.getBoundingClientRect().width, w = new Map(cs.map(b=> [b, b.getBoundingClientRect().width]));
    const rows = [[], []], used = [0, 0];
    const put = (b, i)=>{ const cap = W - (i===1 ? mw + G : 0), need = used[i] + (rows[i].length ? G : 0) + w.get(b); if(need <= cap + 0.5){ used[i] = need; rows[i].push(b); return true; } return false; };
    cs.forEach(b=>{ if(!(put(b, 0) || put(b, 1))) b.hidden = true; });
    const fa = document.activeElement, had = fa && chips.contains(fa);          // a chip moved keeps the keyboard's place
    rows[0].concat(rows[1]).forEach(b=> chips.insertBefore(b, more));
    if(had && document.activeElement!==fa && !fa.hidden) try{ fa.focus({ preventScroll:true }); }catch(e){}
    hvTacRove();
  }
  // a group of name chips (the row, a More group, the search's finds): one Tab stop, the arrow keys move along it, as
  // the two-way choice (review, 2026-11-03: each name was its own stop, 13 from the search to Save). The stop: the chip
  // the keyboard is on (at), else the first one shown
  function hvTacRove(at){
    const X = HV_TAC_BOX;
    if(!X) return;
    X.el.querySelectorAll('.tx-chips[role="group"]').forEach(row=>{
      const own = Array.from(row.querySelectorAll('button')).filter(b=> b.closest('.tx-chips')===row), vis = own.filter(b=> !b.hidden);
      const cur = (at && vis.indexOf(at) >= 0 && at) || vis.find(b=> b===document.activeElement) || vis[0];
      own.forEach(b=>{ b.tabIndex = b===cur ? 0 : -1; });
    });
  }
  // the names a search finds (in the order offered): a name or its key containing it, or another name for it
  function hvTacFind(q, offer){
    const hit = new Set();
    offer.forEach(k=>{ if(tacName(k).toLowerCase().indexOf(q) >= 0 || k.toLowerCase().indexOf(q.replace(/\s+/g, '')) >= 0) hit.add(k); });
    TAC_ALIAS.forEach(A=>{ if(A[0].test(q)) A[1].forEach(k=>{ if(offer.indexOf(k) >= 0) hit.add(k); }); });
    return offer.filter(k=> hit.has(k)).sort((a, b)=> (tacName(a).toLowerCase().indexOf(q)===0 ? 0 : 1) - (tacName(b).toLowerCase().indexOf(q)===0 ? 0 : 1));
  }
  function hvTacErr(t){ const X = HV_TAC_BOX; if(!X) return; X.err = t || ''; if(t) hvSay(t); }
  // a name on or off the chance (up to 3)
  function hvTacToggleKey(k){
    const X = HV_TAC_BOX, c = X.c, i = c.keys.indexOf(k);
    if(i >= 0) c.keys.splice(i, 1);
    else if(c.keys.length >= TAC_NAME_MAX){ hvTacErr('Up to 3 names for one chance.'); return; }
    else c.keys.push(k);
    hvTacErr('');
    hvSay(tacName(k)+(i >= 0 ? ' off' : ' on'));
  }
  // the moves changed: the presets follow (what happened, the pieces) unless you set them yourself
  function hvTacMovesChanged(){
    const X = HV_TAC_BOX, c = X.c;
    if(!X.outSet) c.out = hvTacPreset(X.node, c.arrows);
    if(!X.sqSet) c.sq = hvTacPieces(X.node, c);
    if(X.promo >= c.arrows.length) X.promo = -1;
  }
  // an arrow from the board (the same one again takes it off); a pawn's move to its last rank asks for the piece (queen first)
  function hvTacArrow(f, t){
    const X = HV_TAC_BOX;
    if(!X) return;
    const c = X.c, a = idxToAlg(f), b = idxToAlg(t), i = c.arrows.findIndex(x=> x[0]===a && x[1]===b);
    X.temp = null;
    if(i >= 0){ c.arrows.splice(i, 1); hvSay('Move '+a+'-'+b+' taken off'); }
    else if(c.arrows.length >= TAC_ARROW_MAX){ hvTacErr('Up to '+TAC_ARROW_MAX+' moves.'); hvTacRender(); hvTacDraw(); return; }
    else {
      // the position the arrow is played from, while the moves so far are legal in order
      const legal = hvTacLegal(X.node.state, c.arrows);
      let st = legal.every(Boolean) ? X.node.state : null;
      if(st) c.arrows.forEach(x=>{ try{ st = pzApplyUCI(st, x[0]+x[1]+(x[2] || '')).next; }catch(e){ st = null; } });
      const promos = st ? pzAllLegalMoves(st).filter(m=> m.from===f && m.to===t && m.promotion) : [];
      c.arrows.push([a, b, promos.length ? 'q' : '']);
      X.promo = promos.length ? c.arrows.length - 1 : -1;
      hvSay('Move '+a+'-'+b);
    }
    hvTacErr('');
    hvTacMovesChanged();
    hvTacRender();
    hvTacDraw();
  }
  // a square tapped or clicked: a piece in or out of the tactic (Move on: the icon goes there)
  function hvTacTap(i){
    const X = HV_TAC_BOX;
    if(!X) return;
    const c = X.c, s = idxToAlg(i);
    if(X.pick){
      X.pick = false;
      c.ic = s===hvTacKeySq(Object.assign({}, c, { ic:'' }), X.node) ? '' : s;
      hvSay('Icon on '+s);
    } else {
      const j = c.sq.indexOf(s);
      if(j >= 0) c.sq.splice(j, 1);
      else if(c.sq.length >= TAC_SQ_MAX){ hvTacErr('Up to '+TAC_SQ_MAX+' pieces.'); hvTacRender(); return; }
      else c.sq.push(s);
      X.sqSet = true;
      hvSay(hvTacSquareLabel(X.node, s)+(j >= 0 ? ' off' : ' on'));
    }
    hvTacErr('');
    hvTacRender();
    hvTacDraw();
  }
  // typed moves ("Bxb3 axb3 exd4", or "f3-d4" for a line that isn't a move) after the ones there; typed squares in or out
  function hvTacTyped(kind, v){
    const X = HV_TAC_BOX, c = X.c, toks = String(v || '').trim().split(/[\s,]+/).filter(Boolean);
    if(!toks.length) return true;
    if(kind==='sq'){
      const bad = toks.filter(t=> !TAC_SQ_RE.test(t.toLowerCase()));
      if(bad.length){ hvTacErr('Type squares like b3 d4.'); return false; }
      toks.forEach(t=>{ const s = t.toLowerCase(), j = c.sq.indexOf(s); if(j >= 0) c.sq.splice(j, 1); else if(c.sq.length < TAC_SQ_MAX) c.sq.push(s); });
      X.sqSet = true;
      hvTacErr('');
      return true;
    }
    const legal = hvTacLegal(X.node.state, c.arrows);
    let st = legal.every(Boolean) ? X.node.state : null;
    if(st) c.arrows.forEach(x=>{ try{ st = pzApplyUCI(st, x[0]+x[1]+(x[2] || '')).next; }catch(e){ st = null; } });
    const add = [];
    for(const t0 of toks){
      const t = t0.replace(/^\d+\.+/, '');
      if(!t) continue;
      const m = /^([a-h][1-8])-?([a-h][1-8])(?:=?([qrbnQRBN]))?$/.exec(t);
      let f = st ? hvFindMoveBySan(st, t) : null;
      // a pawn's move to the last rank typed without its piece ('bxa8', 'b8', 'b7a8'): a queen, as a drawn arrow gets
      // (the piece chips change it)
      if(st && !(f && f.move) && /^[a-h](x[a-h])?[18]$/.test(t)){ f = hvFindMoveBySan(st, t+'=Q'); if(f && f.move) X.promo = c.arrows.length + add.length; }
      if(f && f.move){ add.push([idxToAlg(f.move.from), idxToAlg(f.move.to), f.move.promotion || '']); st = f.next; continue; }
      if(m && m[1]!==m[2]){
        let p = (m[3] || '').toLowerCase(), r = null;
        if(st && !p && pzAllLegalMoves(st).some(x=> x.promotion && idxToAlg(x.from)===m[1] && idxToAlg(x.to)===m[2])){ p = 'q'; X.promo = c.arrows.length + add.length; }
        if(st) try{ r = pzApplyUCI(st, m[1]+m[2]+p); }catch(e){ r = null; }
        add.push([m[1], m[2], p]); st = r && r.move ? r.next : null; continue;
      }
      hvTacErr('\u201c'+t0+'\u201d isn\u2019t a move here. Type moves like Bxb3 axb3, or f3-d4.');
      return false;
    }
    if(c.arrows.length + add.length > TAC_ARROW_MAX){ hvTacErr('Up to '+TAC_ARROW_MAX+' moves.'); return false; }
    add.forEach(a=> c.arrows.push(a));
    hvTacErr('');
    hvTacMovesChanged();
    return true;
  }
  function hvTacBoxInput(e){
    const X = HV_TAC_BOX, t = e.target;
    if(!X) return;
    if(t.id==='tx-q'){ X.q = t.value; hvTacRender(); }
    else if(t.id==='tx-note') X.c.note = t.value.slice(0, TAC_NOTE_MAX);
  }
  function hvTacBoxClick(e){
    const X = HV_TAC_BOX, b = e.target.closest('button');
    if(!X || !b || !X.el.contains(b)) return;
    const c = X.c, a = b.dataset.act;
    if(a==='cancel'){ hvTacClose(true); return; }
    if(a==='save'){ hvTacSave(); return; }
    if(a==='delete'){ hvTacDelete(); return; }
    if(a==='same'){ hvTacAddTurn(); return; }
    if(a==='key'){ hvTacToggleKey(b.dataset.k); if(X.q && c.keys.indexOf(b.dataset.k) >= 0){ X.q = ''; } }
    else if(a==='find'){ X.qOpen = true; hvTacRender(); const q = document.getElementById('tx-q'); if(q) try{ q.focus(); }catch(err){} return; }
    else if(a==='more') X.more = !X.more;
    else if(a==='game'){ const n = hvTacGameNext(X.node, c); if(n){ c.arrows.push([n.uci.slice(0, 2), n.uci.slice(2, 4), n.uci.slice(4)]); hvTacMovesChanged(); hvSay('Added '+hvNodeLabel(n)); } }
    else if(a==='undo'){ c.arrows.pop(); hvTacMovesChanged(); hvSay('Last move taken off'); }
    else if(a==='promo'){ if(c.arrows[X.promo]) c.arrows[X.promo][2] = b.dataset.p; hvTacMovesChanged(); }
    else if(a==='out'){ c.out = b.dataset.v; X.flip = b.dataset.flip==='1'; X.outSet = true; }
    else if(a==='unsq'){ const j = c.sq.indexOf(b.dataset.s); if(j >= 0) c.sq.splice(j, 1); X.sqSet = true; }
    else if(a==='pick') X.pick = !X.pick;
    else if(a==='icback') c.ic = '';
    else if(a==='clamp') X.clampOn = !X.clampOn;
    else if(a==='note'){ X.noteOpen = true; hvTacRender(); const n = document.getElementById('tx-note'); if(n){ try{ n.focus(); n.scrollIntoView({ block:'nearest' }); }catch(err){} } return; }
    else return;
    if(a!=='key') X.err = '';
    hvTacRender();
    hvTacDraw();
  }
  // the box's keys: Escape cancels; Enter saves from the note or an empty field (in the search: picks the top match; in a
  // typed field: takes it; on a chip or any button: presses it); the arrow keys move along a row of chips and the two-way choice
  function hvTacBoxKey(e){
    const X = HV_TAC_BOX, t = e.target;
    if(!X) return;
    if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); if(t.id==='tx-q' && X.q){ X.q = ''; hvTacRender(); return; } hvTacClose(true); return; }
    if(e.key==='Enter' && !e.shiftKey && !e.altKey){
      if(t.id==='tx-q'){
        e.preventDefault(); e.stopPropagation();
        const me = hvTacMe(), offer = X.order.filter(k=> !me || X.c.side===me || k!=='defensiveMove'), top = X.q.trim() ? hvTacFind(X.q.trim().toLowerCase(), offer)[0] : null;
        if(top){ if(X.c.keys.indexOf(top) < 0) hvTacToggleKey(top); X.q = ''; hvTacRender(); hvTacDraw(); }
        else if(!X.q.trim()) hvTacSave();
        return;
      }
      if(t.id==='tx-mv' || t.id==='tx-sqin'){
        e.preventDefault(); e.stopPropagation();
        if(!t.value.trim()){ hvTacSave(); return; }
        if(hvTacTyped(t.id==='tx-mv' ? 'mv' : 'sq', t.value)) t.value = '';
        hvTacRender(); hvTacDraw();
        return;
      }
      if(t.matches && t.matches('.tx-btn, .tx-lnk, .tx-x, .tx-chip, .tx-two button')) return;      // its own button (a chip, a choice: pressed)
      e.preventDefault(); e.stopPropagation();
      hvTacSave();
      return;
    }
    if((e.key==='ArrowLeft' || e.key==='ArrowRight') && t.tagName==='BUTTON'){
      const row = t.closest('.tx-chips, .tx-two');
      if(!row) return;
      const own = Array.from(row.querySelectorAll('button')).filter(b=> !b.hidden && !b.disabled && b.closest('.tx-chips, .tx-two')===row), i = own.indexOf(t);
      if(i < 0) return;
      e.preventDefault(); e.stopPropagation();
      const n = own[(i + (e.key==='ArrowRight' ? 1 : -1) + own.length) % own.length];
      if(row.classList.contains('tx-two')){ X.c.out = n.dataset.v; X.flip = n.dataset.flip==='1'; X.outSet = true; hvTacRender(); const f = X.el.querySelector('[data-fid="out|'+n.dataset.v+(X.flip ? '|f' : '')+'"]'); if(f) f.focus(); return; }
      try{ n.focus(); }catch(err){}
    }
  }
  // Why the other side's two choices can't be had for this move ('' when they can): see What happened in hvTacRender
  function hvTacFlipWhy(X){
    const S = HV_STATE, node = X.node, prev = node.ply >= 2 ? S.main[node.ply - 2] : null;
    if(!prev) return 'The game\u2019s first move: there\u2019s no move before it to keep the other side\u2019s tactic after.';
    if(X.c.plies.length > 1) return 'A chance over several turns stays this side\u2019s.';
    if(prev.tac && prev.tac!==X.was) return 'There\u2019s already a tactic after '+hvNodeLabel(prev)+': open it there.';
    return '';
  }
  // ---- Save, Delete, add this turn ----
  function hvTacFinal(){
    const X = HV_TAC_BOX, c = X.c, node = X.node, S = HV_STATE;
    if(!c.keys.length){ hvTacErr('Pick a tactic first: a name, or search for one.'); return null; }
    if(!S.main[node.ply]) c.out = 'e';
    if(!c.out){ hvTacErr('Pick what happened.'); return null; }
    if(X.flip && c.out!=='e' && !hvTacFlipWhy(X)){
      // the other side's tactic, starting with this move: kept after the move before, this move first in its moves
      const prev = S.main[node.ply - 2], m = node.move;
      const first = [idxToAlg(m.from), idxToAlg(m.to), m.promotion || ''];
      const arrows = [first].concat(c.arrows.map(a=> a.slice())).slice(0, TAC_ARROW_MAX);
      const out = { plies:[prev.ply], keys:c.keys.slice(0, TAC_NAME_MAX), side:prev.state.turn, out:c.out, arrows,
        sq:c.sq.slice(0, TAC_SQ_MAX), note:gnTacNote(c.note), ic:'' };
      if(c.ic && c.ic!==hvTacKeySq(Object.assign({}, out, { ic:'' }), prev)) out.ic = c.ic;
      return out;
    }
    const out = { plies:c.plies.slice(), keys:c.keys.slice(0, TAC_NAME_MAX), side:node.state.turn, out:c.out, arrows:c.arrows.slice(0, TAC_ARROW_MAX).map(a=> a.slice()),
      sq:c.sq.slice(0, TAC_SQ_MAX), note:gnTacNote(c.note), ic:'' };
    if(c.ic && c.ic!==hvTacKeySq(Object.assign({}, out, { ic:'' }), node)) out.ic = c.ic;
    return out;
  }
  // Another device's version came while the box was open (hvAnnRefresh waits for the box): the review's tree is from
  // before it, and saving the tree would write over that version's comments, badges, marks and lines. The edit goes into
  // the record as it now is instead (as ghClampWrite does with the review closed), and closing the box opens the game
  // again on it (review, 2026-11-03). drop: the moves whose chance goes; add: the chance put in (or null); ck: [ply,
  // letter], the CLAMP chip's letter. False: no room in the record (nothing changed).
  function hvTacStale(){ const S = HV_STATE, id = hvAnnId(); return !!(S && id && gnNoteText(id)!==(S.annText || '')); }
  function hvTacIntoRecord(drop, add, ck){
    const S = HV_STATE, id = hvAnnId(), cur = gnNoteText(id);
    let A = null;
    try{ A = cur ? JSON.parse(cur) : null; }catch(e){ A = null; }
    if(!A || typeof A!=='object' || Array.isArray(A)) A = { v:1, l:[], c:[], m:[] };
    const T = gnTacList(A), gone = new Set(drop.concat(add ? add.plies : []));
    const list = T.list.filter(x=> !x.plies.some(p=> gone.has(p)));
    if(add) list.push(add);
    if('t' in A || list.length) A.t = gnTacRows(list, T.none);
    if(ck){
      A.k = gnClampList({ k:gnClampList(A).concat([ck]) });
      if(Array.isArray(A.o)) A.o = gnClampOList(A).map(gnClampORow);          // theirs on that move and letter: yours now
    }
    const t = JSON.stringify(gnAnCanon(A));
    if(t.length > GN_MAX) return false;
    if(t!==cur) gnSetNote(id, t, S.game);
    return true;
  }
  function hvTacSave(){
    const X = HV_TAC_BOX, S = HV_STATE;
    if(!X || !S) return;
    const c = hvTacFinal();
    if(!c){ hvTacRender(); return; }
    if(hvTacStale()){
      const L = X.clampOn && X.clampL ? X.clampL : '';
      if(!hvTacIntoRecord(X.was ? X.was.plies : [], c, L ? [X.node.ply, L] : null)){ hvTacErr(TAC_FULL); hvTacRender(); return; }
      const lab = hvNodeLabel(X.node);
      hvTacClose(true);
      hvSay(lab+': '+hvTacNames(c)+' saved. '+hvTacWords(c, 'long'));
      return;
    }
    const R = hvTacRoot(S), wasNone = !!R.tacNone, before = hvAnnText(false).length, node = X.node;
    if(X.was) hvTacDrop(S, X.was);
    R.tacNone = false;
    const ok = hvTacPut(S, c);
    if(!ok || !hvAnnFits(before)){
      hvTacDrop(S, c);
      if(X.was) hvTacPut(S, X.was);
      R.tacNone = wasNone;
      hvTacErr(ok ? TAC_FULL : 'This move can\u2019t hold a tactic.');
      hvTacRender();
      return;
    }
    const L = X.clampOn && X.clampL && !(node.clamp && X.clampL in node.clamp) ? X.clampL : '';
    hvAnnSave();                           // kept before the box closes (another device's version waiting opens after it)
    hvTacClose(true);
    if(L) hvClampToggle(node, L);          // kept at once too; it says why when the record has no room
    hvTacShown(c);
    const at = c.plies[0]!==node.ply && S.main[c.plies[0] - 1] ? S.main[c.plies[0] - 1] : node;
    hvSay(hvNodeLabel(at)+': '+hvTacNames(c)+' saved. '+hvTacWords(c, 'long'));
  }
  function hvTacDelete(){
    const X = HV_TAC_BOX, S = HV_STATE;
    if(!X || !S || !X.was) return;
    const node = X.node, was = X.was;
    if(hvTacStale()){ hvTacIntoRecord(was.plies, null, null); hvTacClose(true); hvSay(hvNodeLabel(node)+': tactic deleted.'); return; }
    hvTacDrop(S, was);
    hvAnnSave();
    hvTacClose(true);
    hvTacShown(was);
    hvSay(hvNodeLabel(node)+': tactic deleted.');
  }
  // this turn onto the same chance two moves earlier (its outcome is now this turn's)
  function hvTacAddTurn(){
    const X = HV_TAC_BOX, S = HV_STATE;
    if(!X || !S) return;
    const same = hvTacSameAs(X.node, X.c);
    if(!same) return;
    const c0 = same.c0, node = X.node, before = hvAnnText(false).length, was = { plies:c0.plies.slice(), out:c0.out };
    if(hvTacStale()){
      const c1 = Object.assign({}, c0, { plies:c0.plies.concat([node.ply]), out:!S.main[node.ply] ? 'e' : (X.c.out || hvTacPreset(node, c0.arrows) || c0.out) });
      if(!hvTacIntoRecord(c0.plies, c1, null)){ hvTacErr(TAC_FULL); hvTacRender(); return; }
      hvTacClose(true);
      hvSay(hvNodeLabel(node)+': added to the chance after '+hvNodeLabel(same.at)+'.');
      return;
    }
    c0.plies.push(node.ply);
    c0.out = !S.main[node.ply] ? 'e' : (X.c.out || hvTacPreset(node, c0.arrows) || c0.out);
    node.tac = c0;
    if(!hvAnnFits(before)){ delete node.tac; c0.plies = was.plies; c0.out = was.out; hvTacErr(TAC_FULL); hvTacRender(); return; }
    hvAnnSave();
    hvTacClose(true);
    hvTacShown(c0);
    hvSay(hvNodeLabel(node)+': added to the chance after '+hvNodeLabel(same.at)+'.');
  }
  // ---- the board while the box is open (on the window, first: the board's own drag, drawing and clearing never hear of it) ----
  var hvTacPress = null;
  function hvTacSqAt(x, y){
    const el = document.elementFromPoint(x, y), sq = el && el.closest ? el.closest('.sq') : null;
    return sq && hvBoardEl.contains(sq) ? Number(sq.dataset.idx) : null;
  }
  function hvTacPreview(P){
    const X = HV_TAC_BOX;
    if(!X) return;
    X.temp = P && P.to!==P.from ? [idxToAlg(P.from), idxToAlg(P.to), ''] : null;
    const real = X.c;
    if(X.temp && !real.arrows.some(a=> a[0]===X.temp[0] && a[1]===X.temp[1])) X.c = Object.assign({}, real, { arrows:real.arrows.concat([X.temp]) });
    hvTacDraw();
    X.c = real;
  }
  window.addEventListener('pointerdown', (e)=>{
    if(!HV_TAC_BOX) return;
    const sq = e.target && e.target.closest ? e.target.closest('.sq') : null;
    if(!sq || !hvBoardEl.contains(sq)) return;
    e.preventDefault(); e.stopPropagation();
    if(!e.isPrimary) return;
    const P = { id:e.pointerId, from:Number(sq.dataset.idx), to:Number(sq.dataset.idx), btn:e.button, touch:e.pointerType!=='mouse', held:false, x:e.clientX, y:e.clientY, timer:0 };
    hvTacPress = P;
    if(P.touch) P.timer = setTimeout(()=>{ if(hvTacPress===P){ P.held = true; HV_TAC_BOX.held = true; annoHoldActive = true; } }, ANNO_HOLD_MS);
  }, true);
  window.addEventListener('pointermove', (e)=>{
    const P = hvTacPress;
    if(!P || e.pointerId!==P.id) return;
    if(P.touch && !P.held){ if(Math.hypot(e.clientX - P.x, e.clientY - P.y) >= 10){ clearTimeout(P.timer); hvTacPress = null; } return; }    // a swipe: the page scrolls
    if(!P.touch && P.btn!==2) return;
    const to = hvTacSqAt(e.clientX, e.clientY);
    if(to!=null && to!==P.to){ P.to = to; hvTacPreview(P); }
  }, true);
  window.addEventListener('pointerup', (e)=>{
    const P = hvTacPress;
    if(!P || e.pointerId!==P.id) return;
    hvTacPress = null;
    clearTimeout(P.timer);
    if(P.held){ annoHoldActive = false; annoHoldEndedAt = performance.now(); if(HV_TAC_BOX) HV_TAC_BOX.held = false; }
    if(!HV_TAC_BOX) return;
    e.stopPropagation();
    const to = hvTacSqAt(e.clientX, e.clientY);
    if(to!=null && to!==P.from && (P.btn===2 || P.held)) hvTacArrow(P.from, to);
    else if(to!=null && to===P.from) hvTacTap(to);
    else hvTacPreview(null);
  }, true);
  window.addEventListener('pointercancel', (e)=>{
    const P = hvTacPress;
    if(!P || e.pointerId!==P.id) return;
    hvTacPress = null;
    clearTimeout(P.timer);
    if(P.held){ annoHoldActive = false; if(HV_TAC_BOX) HV_TAC_BOX.held = false; }
    hvTacPreview(null);
  }, true);
  ['mousedown', 'mouseup', 'click', 'dblclick'].forEach(t=> window.addEventListener(t, (e)=>{
    if(HV_TAC_BOX && e.target && hvBoardEl.contains(e.target)){ e.preventDefault(); e.stopImmediatePropagation(); }
  }, true));
  window.addEventListener('contextmenu', (e)=>{ if(HV_TAC_BOX && e.target && hvBoardEl.contains(e.target)){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);
