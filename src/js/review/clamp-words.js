  // the strokes follow the text: a tab shown, a narrower window, another skin's letters
  if(typeof ResizeObserver==='function') new ResizeObserver(hvHlDraw).observe(document.getElementById('hv-movelist'));
  new MutationObserver(hvHlDraw).observe(document.documentElement, { attributes:true, attributeFilter:['data-skin'] });
  if(document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', hvHlDraw);
  function hvHlRow(el, root, opener){
    const wrap = hvEl('div', 'hv-bdg hv-hl-row'), head = hvEl('div', 'hv-bdg-head'), name = hvEl('span', 'hv-bdg-name'), grid = hvEl('div', 'hv-bdg-grid hv-hl-grid');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Highlight this line');
    head.appendChild(hvEl('span', 'hv-pop-head', 'Highlight'));
    const cur = HV_HL.find(h=> h.c===hvHlOf(root)), rest = cur ? cur.name : '';
    name.setAttribute('aria-hidden', 'true');
    name.textContent = rest;
    head.appendChild(name);
    wrap.appendChild(head);
    HV_HL.forEach(h=>{
      const on = !!cur && cur.c===h.c, gold = h.c===HV_GOLD, btn = hvEl('button', 'hv-hl-pick'+(gold ? ' is-gold' : '')+(on ? ' is-on' : ''));
      btn.type = 'button';
      btn.dataset.hl = h.c;
      btn.setAttribute('role', 'menuitemradio');
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.setAttribute('aria-label', gold ? h.name+': this line' : h.name);
      btn.title = on ? h.name+': tap to take it off' : h.name;
      btn.appendChild(hvEl('span', 'hv-hl-sw hv-hl-'+h.c));
      if(gold) btn.appendChild(hvEl('span', '', h.name+': this line'));
      const say = ()=>{ name.textContent = h.name; };
      btn.addEventListener('pointerenter', say);
      btn.addEventListener('focus', say);
      btn.addEventListener('pointerleave', ()=>{ name.textContent = rest; });
      btn.addEventListener('blur', ()=>{ name.textContent = rest; });
      btn.addEventListener('click', (e)=>{
        e.stopPropagation();
        hvMenuClose();
        hvHlSet(root, on ? '' : h.c, opener);
      });
      grid.appendChild(btn);
    });
    wrap.appendChild(grid);
    el.appendChild(wrap);
    el.appendChild(hvEl('div', 'hv-pop-sep'));
  }
  function hvHlSet(root, code, opener){
    const S = HV_STATE;
    if(!S || !root || root.main || !S.nodes.has(root.id) || !hvAnnId()) return;
    const h = HV_HL.find(x=> x.c===code), gold = code===HV_GOLD, off = !h && !!root.goldLine, before = hvAnnText(false).length, hl0 = root.hl, g0 = root.goldLine;
    if(gold) root.goldLine = true; else delete root.goldLine;
    if(!gold && !off){ if(h) root.hl = h.c; else delete root.hl; }          // gold on or off: the color under it stays as it is
    if(!(gold ? hvAnnFits(before) : hvAnnRoom(before))){ if(hl0) root.hl = hl0; else delete root.hl; if(g0) root.goldLine = g0; else delete root.goldLine; hvAnnNo(); return; }
    hvRenderMoveList();
    if(opener && opener.classList && opener.classList.contains('hv-var-menu')){
      const nb = document.querySelector('#hv-movelist .hv-var-menu[data-node="'+opener.dataset.node+'"]');
      if(nb) try{ nb.focus({ preventScroll:true }); }catch(e){}
    }
    const left = off ? HV_HL.find(x=> x.c===hvHlInk(root)) : null;
    hvSay(hvNodeLabel(root)+(gold ? ': the line is a golden rule' : off ? ': the line is not a golden rule anymore'+(left ? ', '+left.name.toLowerCase()+' again' : '') : h ? ': line highlighted '+h.name.toLowerCase() : ': highlight taken off'));
    hvAnnSave();                 // kept at once, like a badge
  }
  // ---- Golden rules (2026-11-24) ----
  // "the only time that that'll be like a global thing where it's a very important message, even if it's a blunder or if it's a
  // good move or whatever. It's a golden rule": a comment (of any move) or a whole side line. A comment: n.gold, the menu's button
  // beside Edit comment, the comment box's switch, H for the move on the board (a move with no comment: the box, its switch on).
  // A side line: n.goldLine, the Highlight row's bar. The game's mark beside its title (hvGoldMark) counts them and steps along them; Shift+H
  // too. In the record: g (gnGoldList).
  function hvGoldCom(n){ return !!(n && n.gold && typeof n.comment==='string' && n.comment.trim()); }
  function hvIsGold(n){ return hvGoldCom(n) || (!!n && !n.main && !!n.goldLine); }
  // A golden line inside another line that isn't a line of its own any more (the one beside it deleted, or itself promoted):
  // the mark goes to the line it is now part of, its color too where that has none. Left where it was nothing would draw it,
  // and no menu could take it off.
  function hvGoldUp(S){
    S.nodes.forEach(n=>{
      if(!n.goldLine || n.main) return;
      const r = hvLineRoot(n);
      if(r===n || r.main) return;
      delete n.goldLine;
      r.goldLine = true;
      if(!hvHlInk(r) && hvHlInk(n)){ r.hl = n.hl; delete n.hl; }
    });
  }
  // in the move list's order: the two game moves of a row, then the lines in their place
  function hvGoldOrder(S){
    const out = [], pad = (S.root.off || 0) % 2;
    let at = 0;
    (function walk(n){
      if(n.parent){ const p = n.main ? n.ply : (hvBranchBase(n) || S.root).ply + 1; out.push({ n, k:[Math.floor((p - 1 + pad)/2), n.main ? 0 : 1, p, ++at] }); }
      n.children.forEach(c=>{ if(!c.calc) walk(c); });
    })(S.root);
    return out.sort((a, b)=> a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2] || a.k[3] - b.k[3]).map(x=> x.n);
  }
  const hvGoldB = hvEl('button', 'hv-gold');          // (in the title only while the game has one)
  hvGoldB.type = 'button';
  hvGoldB.id = 'hv-gold';
  hvGoldB.setAttribute('aria-keyshortcuts', 'Shift+H');
  hvGoldB.addEventListener('click', ()=>{ hvGoldStep(); if(!hvMqPhone.matches) hvRevealBoard(); });
  function hvGoldMark(){
    const S = HV_STATE, h = document.getElementById('hv-title');
    let n = 0;
    if(S && hvAnnId()) S.nodes.forEach(x=>{ if(x.parent && !x.calc && hvIsGold(x)) n++; });
    if(!n){
      const sp = hvGoldB.previousSibling;
      hvGoldB.remove();
      if(sp && sp.nodeValue===' ') sp.remove();
      return;
    }
    if(hvGoldB.parentNode!==h) h.append(' ', hvGoldB);
    if(hvGoldB.textContent===String(n)) return;
    hvGoldB.textContent = String(n);
    hvGoldB.title = (n===1 ? 'One golden rule in this game' : n+' golden rules in this game')+': go to '+(n===1 ? 'it' : 'the next')+' (Shift+H)';
    hvGoldB.setAttribute('aria-label', hvGoldB.title);
  }
  function hvGoldStep(){
    const S = HV_STATE;
    if(!S || !hvAnnId()) return;
    const all = hvGoldOrder(S), L = all.filter(hvIsGold);
    if(!L.length){ hvSay('No golden rules in this game yet'); return; }
    const at = all.indexOf(S.cur), n = all.slice(at + 1).find(hvIsGold) || L[0];
    hvGoNode(n, { sound:true });
    // its words on screen: a comment's on its card (the mark stays to be tapped again); a line's, or a comment's with the card
    // off in Settings, in Moves
    const card = document.getElementById('hv-com-card');
    if(!(hvGoldCom(n) && !card.hidden && card.getClientRects().length) && !hvPaneShown('moves') && (hvTabbed() ? hvTabOn('moves') : hvPrefs.cards.tabs)) hvSetTab('moves');
    if(hvMqPhone.matches) hvGoldReveal(n, card);
    clearTimeout(hvLiveT);          // in place of the plain move's
    hvSay('Golden rule '+(L.indexOf(n) + 1)+' of '+L.length+': '+hvNodeLabel(n));
  }
  // one column (phone, iPad upright): the words where they are nearest (in Moves while it shows, else the card), with the board
  // where both fit, else the words alone
  function hvGoldReveal(n, card){
    const cell = hvPaneShown('moves') && document.querySelector('#hv-movelist '+(hvGoldCom(n) ? ':is(.hv-com, .hv-com-inline)' : '.mv-san')+'[data-node="'+n.id+'"]');
    const el = !cell ? card : hvGoldCom(n) ? cell : cell.closest('.hv-nest, .hv-var') || cell, r = el.getBoundingClientRect();
    if(!r.height || !hvViewActive()) return;
    const vh = window.innerHeight || document.documentElement.clientHeight, fab = document.getElementById('home-fab'), fr = fab ? fab.getBoundingClientRect() : null;
    const clear = fr && fr.height ? fr.bottom + 6 : 8;          // under the corner buttons
    const board = window.scrollY + document.getElementById('hv-row-top').getBoundingClientRect().top - clear, top = window.scrollY + r.top, bottom = top + r.height;
    const both = bottom - board <= vh - 8, b = hvBoardEl.getBoundingClientRect();
    // the card is above the tabs there (2026-11-24): the coin under it stays to be tapped again, where the card still fits over it
    const coin = el===card ? document.getElementById('hv-gold') : null, cr = coin ? coin.getBoundingClientRect() : null, coinY = cr && cr.height ? window.scrollY + cr.bottom + 14 - vh : 0;
    const keep = coinY > 0 && top - coinY >= clear, coinOff = keep && coinY > window.scrollY;
    if(!coinOff && r.top >= clear && r.bottom <= vh - 8 && (!both || Math.min(b.bottom, vh) - Math.max(b.top, 0) >= b.height*.98)) return;
    const y = Math.max(0, keep ? coinY : 0, both ? board : r.height > vh - clear - 16 ? top - clear : bottom - vh + 16);
    try{ window.scrollTo({ top:y, behavior: reducedMotion() ? 'auto' : 'smooth' }); }catch(e){ window.scrollTo(0, y); }
  }
  // a comment made a golden rule, or an ordinary one again
  function hvGoldSet(node, on, opener){
    const S = HV_STATE;
    if(!S || !node || !node.parent || !S.nodes.has(node.id) || !hvAnnId() || !!node.gold===!!on || (on && !node.comment)) return;
    const before = hvAnnText(false).length;
    if(on) node.gold = true; else delete node.gold;
    if(on && !hvAnnFits(before)){ delete node.gold; hvAnnNo(); return; }
    hvRenderMoveList();
    if(opener && opener.classList && opener.classList.contains('hv-var-menu')){
      const nb = document.querySelector('#hv-movelist .hv-var-menu[data-node="'+opener.dataset.node+'"]');
      if(nb) try{ nb.focus({ preventScroll:true }); }catch(e){}
    }
    hvSay(hvNodeLabel(node)+': '+(on ? 'the comment is a golden rule' : 'not a golden rule anymore'));
    hvAnnSave();
  }
  function hvGoldKey(){
    const S = HV_STATE, n = S && S.cur;
    if(!S || pxPlaying() || !hvAnnId()) return;
    if(!n || !n.parent){ hvSay('Step to a move first.'); return; }
    if(n.calc) return;
    if(n.comment){ hvGoldSet(n, !n.gold); return; }
    if(!hvPaneShown('moves') && (hvTabbed() ? hvTabOn('moves') : hvPrefs.cards.tabs)) hvSetTab('moves');
    if(!hvPaneShown('moves')){ hvSay('Moves isn\u2019t shown here'); return; }
    hvComEdit(n, true);
  }
  // ---- CLAMP on a move (2026-11-02; any move of the game since 2026-11-04, the user: 21. e7 made a passed pawn only once it
  // was played): the move menu's CLAMP row, under the badges, on a main-line move of your own game, either side's
  // (never a puzzle's, a played-out position's or a side line's). A move can
  // have several letters: each disc is a checkbox, a click puts it on or takes it off and the menu stays open. ----
  function hvClampOk(node){
    const S = HV_STATE;
    return !!(S && S.me && node && node.main && node.parent && S.nodes.has(node.id) && hvAnnId());
  }
  function hvMoveMine(node){ const S = HV_STATE; return !!S && ((node.ply + (node.off || 0)) % 2===1 ? 'white' : 'black')===S.me; }
  // Their CLAMP slips (2026-11-12): a letter on a move is yours or theirs (node.clampT[letter], never both), its note, its
  // squares as yours are (node.clamp, node.clampSq); punished or missed (node.clampR 'p' | 'm') is said once for the move
  function hvClampIsT(n, ch){ return !!(n && n.clampT && n.clampT[ch]); }
  function hvClampHasT(n){ return !!(n && n.clamp && n.clampT && Object.keys(n.clampT).some(ch=> ch in n.clamp)); }
  function hvClampSetT(n, ch, t){
    if(t) (n.clampT || (n.clampT = {}))[ch] = 1;
    else if(n.clampT){ delete n.clampT[ch]; if(!Object.keys(n.clampT).length) delete n.clampT; }
    if(!hvClampHasT(n)){ delete n.clampT; delete n.clampR; }
  }
  // whose letters a move's CLAMP row starts on: the owner of the letters it has (theirs only when all are), else
  // whoever played it
  function hvClampDefT(n){
    const c = n && n.clamp ? Object.keys(n.clamp) : [];
    return c.length ? c.every(ch=> hvClampIsT(n, ch)) : !!n && !hvMoveMine(n);
  }
  // your next move after a slip of theirs on n (the move that punished it, or didn't): null when the game ended first
  function hvClampReply(n){
    const S = HV_STATE;
    if(!S || !n || !n.main) return null;
    const r = S.main[n.ply - 1 + (hvMoveMine(n) ? 2 : 1)];
    return r && r.move ? r : null;
  }
  // punished or missed, read off the badge on your reply (yours, else the engine's) when it says so plainly; '' else
  function hvClampGuess(n){
    const r = hvClampReply(n), b = r ? hvShownBadge(r) : null;
    if(!b) return '';
    return ['brilliant', 'great', 'best', 'excellent'].indexOf(b.id) >= 0 ? 'p' : ['miss', 'mistake', 'blunder'].indexOf(b.id) >= 0 ? 'm' : '';
  }
  // A tree's marks as a record's k, and a record's k onto a tree's main line (exactly those). Marks past where the
  // tree's replay ends (a Chess960 castle, a set-up game opened from its summary without its start) are kept with
  // the tree as they came (clampPast), so opening the game never takes them out of the record.
  function hvClampListOf(T){
    const k = [];
    T.main.forEach(n=>{ if(n.clamp) CLAMP_K.forEach(K=>{ if(K.ch in n.clamp && !hvClampIsT(n, K.ch)) k.push(n.clamp[K.ch] ? [n.ply, K.ch, n.clamp[K.ch]] : [n.ply, K.ch]); }); });
    return k.concat((T.tree || T).clampPast || []);
  }
  // A tree's slips of theirs as gnClampOList gives them (the record's o: gnClampORow); past the replay's end as they came
  function hvClampOListOf(T){
    const o = [];
    T.main.forEach(n=>{ if(n.clamp && n.clampT) CLAMP_K.forEach(K=>{ if(K.ch in n.clamp && n.clampT[K.ch]) o.push([n.ply, K.ch, n.clamp[K.ch] || '', n.clampR || '', ((n.clampSq && n.clampSq[K.ch]) || []).slice()]); }); });
    return o.concat(((T.tree || T).clampOPast || []).map(x=> x.slice(0, 4).concat([x[4].slice()])));
  }
  // theirs onto a tree that has yours already (hvClampOnto): a letter yours on that move stays yours
  function hvClampOPut(T, o){
    const past = [];
    o.forEach(x=>{
      if(x[0] > T.main.length){ past.push(x.slice(0, 4).concat([x[4].slice()])); return; }
      const n = T.main[x[0]-1];
      if(!n || (n.clamp && x[1] in n.clamp)) return;
      (n.clamp || (n.clamp = {}))[x[1]] = x[2] || '';
      hvClampSetT(n, x[1], true);
      if(x[3] && !n.clampR) n.clampR = x[3];
      x[4].forEach(s=> hvClampSqAdd(T, x[0], x[1], s));
    });
    (T.tree || T).clampOPast = past;
  }
  // q: the marks' squares (a record's q, gnClampSqList); left out, the tree's own stay with the letters kept
  // o: theirs (gnClampOList's); left out, the tree's own (a letter now yours on that move goes)
  function hvClampOnto(T, k, q, o){
    if(!q) q = hvClampSqOf(T);
    if(!o) o = hvClampOListOf(T);
    T.main.forEach(n=>{ if(n.clamp) delete n.clamp; if(n.clampSq) delete n.clampSq; delete n.clampT; delete n.clampR; });
    k.forEach(x=>{ const n = T.main[x[0]-1]; if(n) (n.clamp || (n.clamp = {}))[x[1]] = x[2] || ''; });
    const past = k.filter(x=> x[0] > T.main.length).map(x=> x.slice());
    (T.tree || T).clampPast = past;
    (T.tree || T).clampSqPast = [];
    q.forEach(x=> hvClampSqAdd(T, x[0], x[1], x[2]));
    hvClampOPut(T, o);
  }
  // The squares of a tree's marks (node.clampSq = { L:['h2'] } on a main-line move with that letter), as a record's q;
  // past the replay's end (clampSqPast) as they came, with their marks (clampPast).
  function hvClampSqOf(T){
    const q = [];
    T.main.forEach(n=>{ if(n.clampSq && n.clamp) CLAMP_K.forEach(K=>{ if(K.ch in n.clamp && !hvClampIsT(n, K.ch) && n.clampSq[K.ch]) n.clampSq[K.ch].forEach(s=> q.push([n.ply, K.ch, s])); }); });
    return q.concat((T.tree || T).clampSqPast || []);
  }
  // a square onto a mark of the tree's (the letter on that move already): false when it has no room (CLAMP_SQ_MAX) or no mark
  function hvClampSqAdd(T, p, ch, s){
    const n = T.main[p-1], R = T.tree || T;
    if(p > T.main.length){
      const past = R.clampSqPast || (R.clampSqPast = []);
      if(!(R.clampPast || []).some(y=> y[0]===p && y[1]===ch) || past.some(y=> y[0]===p && y[1]===ch && y[2]===s)) return false;
      if(past.filter(y=> y[0]===p && y[1]===ch).length >= CLAMP_SQ_MAX) return false;
      past.push([p, ch, s]);
      past.sort(gnClampSqCmp);
      return true;
    }
    if(!n || !n.clamp || !(ch in n.clamp)) return false;
    const Q = n.clampSq || (n.clampSq = {}), L = Q[ch] || (Q[ch] = []);
    if(L.indexOf(s) >= 0) return true;
    if(L.length >= CLAMP_SQ_MAX) return false;
    L.push(s);
    L.sort();
    return true;
  }
  function hvClampSqOff(n, ch, s){
    const Q = n.clampSq;
    if(!Q || !Q[ch]) return;
    if(s) Q[ch] = Q[ch].filter(x=> x!==s);
    if(!s || !Q[ch].length) delete Q[ch];
    if(!Object.keys(Q).length) delete n.clampSq;
  }
  // an edit fits the game's record when it doesn't push it past GN_MAX, or makes it no longer than it was (before)
  function hvAnnFits(before){ const n = hvAnnText(false).length; return n <= GN_MAX || n <= before; }
  function hvClampRow(el, node){
    const wrap = hvEl('div', 'hv-clamp'), head = hvEl('div', 'hv-bdg-head'), name = hvEl('span', 'hv-bdg-name');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'CLAMP');
    head.appendChild(hvEl('span', 'hv-pop-head', 'CLAMP'));
    // the letter under the pointer or the keyboard's focus by name; else what this move has, yours and theirs (a disc a
    // click left focused names nothing: the state shows once the pointer leaves it)
    name.setAttribute('aria-hidden', 'true');
    head.appendChild(name);
    wrap.appendChild(head);
    // whose slip (2026-11-12, the user: "my opponent had the loose piece"): a letter on this move is yours or theirs. The
    // switch (under the letters, where the arrow keys meet it) starts on the owner of the move's letters, else on whoever
    // played the move; the letters are that side's (theirs as rings), and a click on a letter the other side has here moves it over
    let theirs = hvClampDefT(node);
    const who = hvEl('div', 'hv-clamp-who');
    who.setAttribute('role', 'group');
    who.setAttribute('aria-label', 'Whose slip');
    const whoB = [[false, 'Mine'], [true, 'Theirs']].map(([t, label])=>{
      const b = hvEl('button', 'hv-clamp-whob', label);
      b.type = 'button';
      b.setAttribute('role', 'menuitemradio');
      b.title = t ? 'The other player\u2019s slip (the CLAMP tab counts how often you punish them)' : 'Your own slip';
      b.addEventListener('click', (e)=>{ e.stopPropagation(); theirs = t; paint(true); });
      who.appendChild(b);
      return b;
    });
    const rest = ()=>{
      const of = (t)=> CLAMP_K.filter(K=> node.clamp && K.ch in node.clamp && hvClampIsT(node, K.ch)===t);
      const say = (L)=> L.length > 2 ? L.map(K=> K.ch).join(' ') : L.map(K=> K.short).join(', ');
      const y = of(false), t = of(true);
      return [y.length ? 'Yours: '+say(y) : '', t.length ? 'Theirs: '+say(t) : ''].filter(Boolean).join(' \u00b7 ');
    };
    const grid = hvEl('div', 'hv-bdg-grid hv-clamp-grid'), msg = hvEl('div', 'hv-clamp-msg');
    msg.setAttribute('role', 'alert');
    msg.hidden = true;
    const picks = CLAMP_K.map(K=>{
      const btn = hvEl('button', 'hv-clamp-pick'), disc = hvEl('span', 'clamp-d is-on', K.ch);
      btn.type = 'button';
      btn.dataset.ck = K.ch;
      btn.setAttribute('role', 'menuitemcheckbox');
      disc.setAttribute('aria-hidden', 'true');
      disc.style.setProperty('--cw', K.color);
      btn.appendChild(disc);
      let pt = '';
      btn.addEventListener('pointerdown', (e)=>{ pt = e.pointerType; });
      btn.addEventListener('pointerenter', ()=>{ name.textContent = K.short; });
      btn.addEventListener('focus', ()=>{ if(btn.matches(':focus-visible')) name.textContent = K.short; });     // the keyboard's, not a tap's
      btn.addEventListener('pointerleave', ()=>{ const f = document.activeElement; name.textContent = f && grid.contains(f) && f.matches(':focus-visible') && CLAMP_BY[f.dataset.ck] ? CLAMP_BY[f.dataset.ck].short : rest(); });
      btn.addEventListener('blur', ()=>{ name.textContent = rest(); });
      btn.addEventListener('click', (e)=>{       // (the lift of the menu's own press and hold never gets here: hvMenuOpen)
        e.stopPropagation();
        const ok = hvClampToggle(node, K.ch, theirs);
        paint();
        if(e.detail > 0 && pt && pt!=='mouse') name.textContent = rest();      // a tap: the pointer's gone, the line says what's on now
        pt = '';
        msg.textContent = ok ? '' : GH_CLAMP_FULL;
        msg.hidden = ok;
      });
      grid.appendChild(btn);
      return { K, btn, disc };
    });
    wrap.appendChild(grid);
    const whoRow = hvEl('div', 'hv-clamp-whorow');
    whoRow.append(hvEl('span', 'hv-clamp-whol', 'Whose slip'), who);
    wrap.appendChild(whoRow);
    // a slip of theirs: did your next move punish it? Said once for the move; pre-filled from the badge on your reply
    // when it says so plainly (hvClampGuess), a click on the one picked takes it back to not said
    const out = hvEl('div', 'hv-clamp-out'), outQ = hvEl('div', 'hv-clamp-outq'), outBs = hvEl('div', 'hv-clamp-outbs'), reply = hvClampReply(node);
    const outB = [['p', 'Punished'], ['m', 'Missed']].map(([v, label])=>{
      const b = hvEl('button', 'hv-clamp-outb', label);
      b.type = 'button';
      b.dataset.out = v;
      b.setAttribute('role', 'menuitemradio');
      b.addEventListener('click', (e)=>{ e.stopPropagation(); hvClampSetR(node, node.clampR===v ? '' : v); paint(); });
      outBs.appendChild(b);
      return b;
    });
    out.append(outQ, outBs);
    wrap.appendChild(out);
    wrap.appendChild(msg);
    function paint(say){
      whoB.forEach((b, i)=>{ const on = (i===1)===theirs; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      picks.forEach(({ K, btn, disc })=>{
        const has = !!node.clamp && K.ch in node.clamp, t = hvClampIsT(node, K.ch), on = has && t===theirs;
        disc.classList.toggle('is-theirs', theirs);
        disc.style.background = theirs ? '' : K.color;
        btn.classList.toggle('is-on', on);
        btn.classList.toggle('is-other', has && !on);
        btn.setAttribute('aria-checked', on ? 'true' : 'false');
        btn.setAttribute('aria-label', K.name+(has && !on ? (t ? ', theirs on this move: a click makes it yours' : ', yours on this move: a click makes it theirs') : ''));
      });
      if(say) name.textContent = rest();
      out.hidden = !(theirs && hvClampHasT(node));
      if(!out.hidden){
        const b = reply ? hvShownBadge(reply) : null;
        outQ.textContent = reply ? 'Your reply '+hvNodeLabel(reply)+(b ? ' ('+b.short+')' : '')+': did you punish it?' : 'The game ended before your reply.';
        outBs.hidden = !reply;
        outB.forEach(b=>{ const on = node.clampR===b.dataset.out; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      }
    }
    paint(true);
    // the squares the letters are about, on the board (a touch screen has no Space + right-click): the menu closes,
    // the board shows this move, and the next square tapped or clicked opens its box (hvSqAskStart). An item under the
    // discs (the arrow keys reach it), never the one the menu's keyboard starts on.
    const sqb = hvEl('button', 'hv-pop-item hv-clamp-sq', 'Mark a square\u2026');
    sqb.type = 'button';
    sqb.setAttribute('role', 'menuitem');
    sqb.title = 'Pick a square on the board for this move\u2019s letters (or hold Space and right-click the square)';
    sqb.addEventListener('click', (e)=>{
      e.stopPropagation();
      const back = hvMenu && hvMenu.opener;
      hvMenuClose();
      hvSqAskStart(node, !e.detail, back);
    });
    wrap.appendChild(sqb);
    el.appendChild(wrap);
    el.appendChild(hvEl('div', 'hv-pop-sep'));
  }
  // a letter on or off a move (any move of the game), yours or theirs (2026-11-12), kept at once: off when that side has
  // it, moved over (its note and squares with it) when the other side has it, else on; false when the record has no room
  // for it (nothing changes). A first letter of theirs pre-fills punished or missed (hvClampGuess)
  function hvClampToggle(node, ch, theirs){
    const K = CLAMP_BY[ch];
    if(!K || !hvClampOk(node)) return false;
    theirs = !!theirs;
    const c = node.clamp || {}, on = ch in c, off = on && hvClampIsT(node, ch)===theirs, before = hvAnnText(false).length;
    const was = { clamp:node.clamp ? Object.assign({}, c) : null, clampSq:node.clampSq ? JSON.parse(JSON.stringify(node.clampSq)) : null,
      clampT:node.clampT ? Object.assign({}, node.clampT) : null, clampR:node.clampR || null };
    if(off){
      delete c[ch];
      if(!Object.keys(c).length) delete node.clamp;
      hvClampSqOff(node, ch);          // a letter taken off takes its squares with it
      hvClampSetT(node, ch, false);
    } else {
      node.clamp = c;
      if(!on) c[ch] = '';
      hvClampSetT(node, ch, theirs);
      if(theirs && !node.clampR){ const g = hvClampGuess(node); if(g) node.clampR = g; }
    }
    if(!hvAnnFits(before)){
      Object.keys(was).forEach(f=>{ if(was[f]) node[f] = was[f]; else delete node[f]; });
      hvSay(GH_CLAMP_FULL);
      return false;
    }
    hvSay(hvNodeLabel(node)+': '+K.name+(off ? ' taken off' : theirs ? ' (their CLAMP slip)' : ' (CLAMP)'));
    hvClampShown(node);
    hvAnnSave();
    return true;
  }
  // punished ('p'), missed ('m') or not said ('') for a move's slips of theirs, kept at once
  function hvClampSetR(n, v){
    if(!hvClampOk(n) || !hvClampHasT(n)) return;
    if(v) n.clampR = v; else delete n.clampR;
    const r = hvClampReply(n);
    hvSay(hvNodeLabel(r || n)+': '+(v==='p' ? 'you punished it' : v==='m' ? 'you missed it' : 'not said'));
    hvClampShown(n);
    hvAnnSave();
  }
  // a move's letters changed: its cell in the list (redrawn in place, so a menu open over it stays put), the comment
  // card and, the move on the board, its discs there
  function hvClampShown(node){
    const cell = document.querySelector('#hv-movelist .mv-san[data-node="'+node.id+'"]');
    if(cell){ cell.querySelectorAll('.hv-clamp-m').forEach(x=> x.remove()); hvAddClamp(cell, node); }
    hvComCard();
    if(HV_STATE && HV_STATE.cur===node) hvClampSqDraw();
  }
  // Go to move (a row's letter box, the CLAMP tab's columns and cards, the brief): the review opens at the position
  // before the marked move (hvOpen's at), and after a short beat, so the eye finds the piece, plays it as the right
  // arrow does: the board lands ON the marked move, the list's highlight on it, its letters on their squares.
  // Reduced motion: straight onto it. The board moved meanwhile (or another game, or away): it stays where you took it.
  // (2026-11-02, the user: "when we click go to move, I would like you to actually play the move"; before v109 it
  // stopped before the move with the move drawn as an arrow, which read as the wrong move picked.)
  const HV_CLAMP_GO_MS = 350;
  let hvClampGoT = 0;
  function hvClampGo(at){
    clearTimeout(hvClampGoT);
    const S = HV_STATE, K = at && ctK(at.ch), n = S && K ? S.main[at.ply-1] : null;          // (a blunder's as a letter's)
    if(!n || !n.move) return;
    const say = ()=>{ clearTimeout(hvLiveT); hvSay(hvNodeLabel(n)+' ('+(K.one || K.name)+')'); };     // in place of the plain move's words
    if(reducedMotion()){ if(S.cur!==n) hvGoNode(n); say(); return; }
    if(S.cur!==n.parent) hvGoNode(n.parent);
    clearTimeout(hvLiveT);          // the move before isn't read out: the marked one is, as it lands
    hvClampGoT = setTimeout(()=>{
      hvClampGoT = 0;
      if(HV_STATE!==S || S.cur!==n.parent || !hvViewActive()) return;
      hvGoNode(n, { sound:true });
      say();
    }, HV_CLAMP_GO_MS);
  }
