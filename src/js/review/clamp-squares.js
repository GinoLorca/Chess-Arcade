  /* ---- CLAMP squares (2026-11-02, the user: "it wasn't the bishop that was loose, it was the rook that was loose"):
     a letter of yours on a move can name the squares it's about (node.clampSq, the record's q). Hold Space and
     right-click a square of the review's board for its box (on a touch screen, the move menu's "Mark a square" and a
     tap): the five letters, each on or off for that square on the move on the board. On the board, the move's letters
     show as discs in the bottom-left corner of their squares (the badge has the top-right); a letter with no square,
     on the square the piece moved to. ---- */
  const HV_SQ_PIECE = { k:'king', q:'queen', r:'rook', b:'bishop', n:'knight', p:'pawn' };
  // the discs of the move on the board (hvRenderBoard): never a side line's, a puzzle's or a played-out position's
  function hvClampSqDraw(){
    hvClampSqDraw0();
    if(HV_LC) hvLcAfter();          // a letter card open: its letters again, its squares lit, beside its circle
  }
  function hvClampSqDraw0(){
    hvBoardEl.querySelectorAll('.hv-sq-ck, .hv-sq-ckr').forEach(x=> x.remove());
    const S = HV_STATE, n = S && S.cur, c = n && n.main ? n.clamp : null;
    if(!c || !n.move || !hvAnnId()) return;
    const at = new Map(), rd = {}, rings = new Map();
    CLAMP_K.forEach(K=>{
      if(!(K.ch in c)) return;
      const L = n.clampSq && n.clampSq[K.ch];
      if(L && L.length) rd[K.ch] = hvCkRead(S, n, K.ch);          // (2026-11-30) the piece in trouble vs a square in the line
      (L && L.length ? L.map(nbAlgIdx) : [n.move.to]).forEach(i=>{ if(!at.has(i)) at.set(i, []); at.get(i).push(K); });
    });
    at.forEach((Ks, i)=>{
      const sq = hvBoardEl.querySelector('.sq[data-idx="'+i+'"]');
      if(!sq) return;
      const box = hvEl('span', 'hv-sq-ck'+(Ks.length > 2 ? ' is-many' : ''));
      box.setAttribute('aria-hidden', 'true');          // the move list's discs carry the names
      Ks.forEach(K=>{
        const t = hvClampIsT(n, K.ch), r = rd[K.ch], kind = r && r.kind ? (r.piece.indexOf(i) >= 0 ? 'piece' : 'line') : '';
        const d = hvEl('span', 'hv-sq-ckd'+(t ? ' is-theirs' : '')+(kind==='line' ? ' is-line' : kind==='piece' ? ' is-piece' : ''), K.ch);
        d.dataset.ck = K.ch; if(t) d.style.setProperty('--cw', K.color); else d.style.background = K.color;
        if(kind==='piece' && !rings.has(i)) rings.set(i, K);
        box.appendChild(d);
      });
      sq.appendChild(box);
    });
    // the piece a letter is about: ringed in the letter's color (an empty square never is)
    rings.forEach((K, i)=>{
      const sq = hvBoardEl.querySelector('.sq[data-idx="'+i+'"]');
      if(!sq) return;
      const r = hvEl('span', 'hv-sq-ckr');
      r.setAttribute('aria-hidden', 'true');
      r.dataset.ck = K.ch;
      r.style.setProperty('--cw', K.color);
      sq.appendChild(r);
    });
  }
  // a letter of the move on the board, read (ckRead): which of its squares holds the piece in trouble, its kind and mechanism
  function hvCkRead(S, n, ch){
    try{
      if(!S || !S.game || !n || !n.main || !n.ply || !n.clamp || !(ch in n.clamp)) return null;
      return ckRead(S.game, hvClampIsT(n, ch) ? 'theirs' : 'mine', n.ply, ch, String(n.clamp[ch] || '').trim(), (n.clampSq && n.clampSq[ch]) || []);
    }catch(e){ return null; }
  }
  // the letter card's link: Game History's CLAMP tab at the letter's view, the moments of that mechanism (this period's, else the
  // days before, else All)
  function ckFromReview(f){
    hvLcClose();
    showView('history');
    ghoSetView('clamp');
    ctFlt({ v:f.ch });
    const fid = 'ckt|'+f.mech+'|cur';
    if(CT.model && CT.model.D){
      if(!ckMomList(f).length && CT.flt.p!=='all'){ const q = Object.assign({}, f, { per:'prior' }); if(ckMomList(q).length) f = q; else ctFlt({ p:'all' }); }
    }
    ckSetMoments(f, fid);
  }
  /* ---- the letter card (2026-11-28, the user: "tapping the note and tapping the letter, and a note appears. That way, a lot
     of ambiguity can be erased"; an L on the knight on d5 read as "the knight is loose" when the slip was the knight leaving
     f6): a CLAMP letter's circle on the board, tapped or clicked, opens a small card beside it, inside the board, never over
     the circle: the letter and its name, whose mark it is (Larry-Duet's, or "Marked by hand": the app can't tell the user's
     hand marks from Muse's, so never "you"), whose slip, its note (its moves links, as the comment card's), the squares it
     names (lit lightly while it's open; none named: the circle is on the piece that moved, and the card says so) and, a slip
     of theirs, punished or missed; one of yours, what the review says they did (ctTheyOut, read only). Several letters on
     one circle: one card listing them. N: the card of the move on the board with all its letters (yours, then theirs).
     N again, Escape, its x, a tap elsewhere, the same circle or another move closes it (the card never follows the moves:
     its circle is gone). Read only: opening it writes nothing (a link to a move the game didn't play: a scratch move, hvPeekDrop). Repertoire Lab: no whose line (nothing there names
     Larry-Duet, and "Marked by hand" alone would hint at it). Never in Play it out or the Capture Calculator, whose boards
     keep their own keys, nor with Click to draw on (every press there draws). ---- */
  var HV_LC = null, hvLcDown = null;          // { el, node, idx: the circle's square, chs: its letters, kb: N's card, opener, key } (var: hvRenderBoard may read it first)
  const HV_LC_INFO = 'Tap or click a CLAMP letter\u2019s circle on the board for its card: the letter, whose mark it is (Larry-Duet\u2019s, or marked by hand: the app can\u2019t tell whose hand), whose slip, its note (its moves are links), the squares it names (lit while the card is open; with none named, the circle sits on the piece that moved) and, for a slip of theirs, whether you punished it (for one of yours, whether they did, as the CLAMP tab reads it: their reply\u2019s badge, else the review). N opens the card of the move on the board with all its letters, yours first. N again, Escape, the x, a tap elsewhere, the same circle or another move closes it. Opening a card saves nothing: a move in its note that the game didn\u2019t play shows in italics and goes when you step off it (play on from it to keep it).';
  const HV_LC_INFO_RL = 'Tap or click a CLAMP letter\u2019s circle on the board for its card: the letter, whose slip, its note (its moves are links), the squares it names (lit while the card is open; with none named, the circle sits on the piece that moved) and, for a slip of theirs, whether you punished it (for one of yours, whether they did, as the CLAMP tab reads it: their reply\u2019s badge, else the review). N opens the card of the move on the board with all its letters, yours first. N again, Escape, the x, a tap elsewhere, the same circle or another move closes it. Opening a card saves nothing: a move in its note that the game didn\u2019t play shows in italics and goes when you step off it (play on from it to keep it).';
  function hvLcRl(){ return document.documentElement.classList.contains('rl-embed'); }
  function hvLcSqOf(n, ch){ const L = n.clampSq && n.clampSq[ch]; return L && L.length ? L.map(nbAlgIdx) : [n.move.to]; }
  // a move's letters on its circle at square idx (the disc order, CLAMP's), or all of them (idx null: yours, then theirs);
  // only where the board draws them (hvClampSqDraw0)
  function hvLcChs(n, idx){
    const c = n && n.main && n.move && hvAnnId() ? n.clamp : null;
    if(!c || typeof c!=='object') return [];
    const on = CLAMP_K.filter(K=> K.ch in c).map(K=> K.ch);
    if(idx==null) return on.filter(ch=> !hvClampIsT(n, ch)).concat(on.filter(ch=> hvClampIsT(n, ch)));
    return on.filter(ch=> hvLcSqOf(n, ch).indexOf(idx) >= 0);
  }
  // what the card says of each letter (read off the move, never written)
  function hvLcRows(S, n, chs){
    const rl = hvLcRl(), gid = String(S.game.id || '');
    return chs.map(ch=>{
      const K = CLAMP_BY[ch], t = hvClampIsT(n, ch), L = ((n.clampSq && n.clampSq[ch]) || []).slice();
      let dz = false, out = '', how = '';
      try{ dz = !rl && dzIs(gid, 'C|'+n.ply+'|'+ch); }catch(e){ dz = false; }
      if(t){
        const r = hvClampReply(n);
        out = n.clampR==='p' ? 'You punished it' : n.clampR==='m' ? 'You missed it' : 'Not said yet';
        how = n.clampR==='p' || n.clampR==='m' ? (r ? hvNodeLabel(r) : '') : '';
      } else {
        let v = '';
        // (only where the CLAMP tab knows whose side is yours as the review does: else it would read the wrong reply)
        try{ v = S.me && ghMyColor(S.game, ghMe())===S.me ? (ctTheyOut(S.game, [n.ply]) || {})[n.ply] || '' : ''; }catch(e){ v = ''; }
        out = v==='p' ? 'They punished it' : v==='m' ? 'They missed it' : '';
        const r = out ? S.main[n.ply - 1 + (hvMoveMine(n) ? 1 : 2)] : null;          // (their next move, as ctTheyOut reads it)
        how = r && r.move ? hvNodeLabel(r) : '';
      }
      const rd = hvCkRead(S, n, ch);
      // (2026-11-30) a passed-up chance: did the other side's reply fix it in time, or leave it (ckFixOf; no review: the board)
      if(rd && rd.kind==='passed'){
        let f = 'n';
        try{ f = ckFixOf(S.game, n.ply, false); }catch(e){ f = 'n'; }
        if(f==='x') f = rd.fixB;
        out = f==='fixed' ? (t ? 'You fixed it in time' : 'They fixed it in time') : f==='left' ? (t ? 'You left it' : 'They left it') : '';
        const rp = out ? S.main[n.ply] : null;
        how = rp && rp.move ? hvNodeLabel(rp) : '';
      }
      return { K, t, note:String(n.clamp[ch] || '').trim(), L, dz, out, how, rd };
    });
  }
  function hvLcFill(el, S, n, rows){
    const rl = hvLcRl(), lab = hvNodeLabel(n);
    el.textContent = '';
    el.classList.toggle('is-multi', rows.length > 1);          // (2026-11-30: a phone's card of several letters leaves the mechanism lines to each circle's own card)
    el.setAttribute('aria-label', 'CLAMP '+(rows.length > 1 ? 'letters' : 'letter')+' on '+lab);
    const head = hvEl('div', 'hv-lc-head'), x = hvEl('button', 'hv-lc-x', '\u00d7');
    head.appendChild(hvEl('span', 'hv-lc-mv', lab));
    x.type = 'button';
    x.title = 'Close (N)';
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', (e)=>{ e.stopPropagation(); hvLcClose(true); });
    head.appendChild(x);
    el.appendChild(head);
    rows.forEach(r=>{
      const sec = hvEl('div', 'hv-lc-l'+(r.t ? ' is-theirs' : '')+(r.dz ? ' is-dz' : ''));
      sec.dataset.ck = r.K.ch;
      const top = hvEl('div', 'hv-lc-top'), d = hvEl('span', 'hv-lc-d'+(r.t ? ' is-theirs' : ''), r.K.ch);
      d.setAttribute('aria-hidden', 'true');
      if(r.t) d.style.setProperty('--cw', r.K.color); else d.style.background = r.K.color;
      top.append(d, hvEl('span', 'hv-lc-name', r.K.ch+' \u2013 '+r.K.name));
      sec.appendChild(top);
      const who = hvEl('div', 'hv-lc-who');
      if(!rl){ who.appendChild(hvEl('span', r.dz ? 'hv-lc-dz' : 'hv-lc-hand', r.dz ? 'Larry-Duet' : 'Marked by hand')); who.appendChild(hvEl('span', 'hv-lc-dot', '\u00b7')); }
      who.appendChild(hvEl('span', 'hv-lc-side', r.t ? 'Their slip' : 'Your slip'));
      sec.appendChild(who);
      const p = hvEl('p', 'hv-lc-note'+(r.note ? '' : ' is-none'));
      if(r.note) hvComText(p, r.note, -1);
      else p.textContent = !rl && !r.dz ? 'No note: marked by hand.' : 'No note.';
      sec.appendChild(p);
      const rd = r.rd, B = rd && rd.kind ? (()=>{ try{ return ckGame(S.game).st[n.ply].board; }catch(e){ return null; } })() : null;
      const pc = (i)=> idxToAlg(i)+(B && B[i] ? ' ('+CK_PN[B[i].type]+')' : '');
      sec.appendChild(hvEl('div', 'hv-lc-sq', !r.L.length ? 'No square named: the circle is on the piece that moved, '+idxToAlg(n.move.to)
        : B && (rd.piece.length || rd.line.length) ? [rd.piece.length ? (rd.piece.length > 1 ? 'Pieces: ' : 'Piece: ')+rd.piece.slice().sort((a, b)=> idxToAlg(a) < idxToAlg(b) ? -1 : 1).map(pc).join(', ') : '', rd.line.length ? 'In the line: '+rd.line.map(idxToAlg).sort().join(', ') : ''].filter(Boolean).join(' \u00b7 ')
        : (r.L.length > 1 ? 'Squares: ' : 'Square: ')+r.L.join(', ')));
      // (2026-11-30) how it happened, read here (never saved), and the way to every slip like it in the CLAMP tab
      const kd = rd || hvCkRead(S, n, r.K.ch);
      if(kd){
        const ml = hvEl('div', 'hv-lc-mech');
        ml.append(hvEl('span', 'hv-lc-mk', 'Mechanism: '), document.createTextNode(kd.kind ? ckMechName(r.K.ch, kd.mech)+' \u00b7 '+ckKindWord(kd.kind) : 'can\u2019t tell (marked by hand, nothing of this letter on its squares)'));
        sec.appendChild(ml);
        if(kd.kind && !rl){          // (on the same line, shorter on a phone's board, so a card of two letters still fits beside its circle)
          ml.appendChild(document.createTextNode(' \u00b7 '));
          const a = hvEl('button', 'hv-lc-ckl');
          a.append(hvEl('span', 'hv-lc-lw', 'All '+r.K.what), hvEl('span', 'hv-lc-ls', 'All'), document.createTextNode(' in CLAMP'));
          a.type = 'button';
          a.setAttribute('aria-label', 'All '+(r.t ? 'their' : 'your')+' slips like it in the CLAMP tab: '+ckMechName(r.K.ch, kd.mech)+', '+ckKindWord(kd.kind).toLowerCase());
          const f = { side:r.t ? 'theirs' : 'mine', ch:r.K.ch, kind:kd.kind, mech:kd.mech, per:'cur' };
          a.addEventListener('click', (e)=>{ e.stopPropagation(); ckFromReview(f); });
          ml.appendChild(a);
        }
      }
      if(r.out) sec.appendChild(hvEl('div', 'hv-lc-out', r.out+(r.how ? ' ('+r.how+')' : '')));
      el.appendChild(sec);
    });
    el.appendChild(hvEl('p', 'info-only', rl ? HV_LC_INFO_RL : HV_LC_INFO));
  }
  // the circle the card is beside: its square's discs (letters sharing a square sit side by side, one circle), [] when gone (hvLcDiscs, below)
  // its letters' squares, lit lightly (a ring and a tint in the letter's color, under the circles); its circle marked
  function hvLcLight(){
    hvBoardEl.querySelectorAll('.hv-lc-q').forEach(x=> x.remove());
    hvBoardEl.querySelectorAll('.hv-sq-ckd.is-lc').forEach(x=> x.classList.remove('is-lc'));
    const C = HV_LC;
    if(!C) return;
    const n = C.node;
    C.chs.forEach(ch=>{
      ((n.clampSq && n.clampSq[ch]) || []).forEach(a=>{
        const sq = hvBoardEl.querySelector('.sq[data-idx="'+nbAlgIdx(a)+'"]');
        if(!sq || sq.querySelector('.hv-lc-q')) return;
        const q = hvEl('span', 'hv-lc-q');
        q.dataset.ck = ch;
        q.setAttribute('aria-hidden', 'true');
        q.style.setProperty('--lc', CLAMP_BY[ch].color);
        sq.insertBefore(q, sq.firstChild);
      });
    });
    hvLcDiscs().forEach(d=> d.classList.add('is-lc'));
  }
  // beside its circle inside the board: right, left, below, above, the first that holds it all; else where most of it fits
  // (scrolling inside), never over the circle. N's card (all the move's letters): beside whichever of its circles holds it all
  // (theirs, in the card's order), else the one with the most room
  function hvLcDiscs(idx){
    const C = HV_LC, at = idx==null && C ? C.idx : idx;
    return C && hvBoardEl.querySelector('.sq[data-idx="'+at+'"] .hv-sq-ckd') ? [...hvBoardEl.querySelectorAll('.sq[data-idx="'+at+'"] .hv-sq-ckd')] : [];
  }
  function hvLcSpot(idx, w, h, b){
    const D = hvLcDiscs(idx);
    if(!D.length) return null;
    const R = D.map(d=> d.getBoundingClientRect()), r = { left:Math.min(...R.map(x=> x.left)), top:Math.min(...R.map(x=> x.top)), right:Math.max(...R.map(x=> x.right)), bottom:Math.max(...R.map(x=> x.bottom)) };
    r.width = r.right - r.left; r.height = r.bottom - r.top;
    const pad = 4, gap = 6, Lx = b.left + pad, Rx = b.right - pad, Ty = b.top + pad, By = b.bottom - pad;
    const side = r.right + gap + w <= Rx ? r.right + gap : r.left - gap - w >= Lx ? r.left - gap - w : null;
    const cx = Math.max(Lx, Math.min(r.left + r.width/2 - w/2, Rx - w)), sy = (hh)=> Math.max(Ty, Math.min(r.top + r.height/2 - 16, By - hh));
    const below = By - (r.bottom + gap), above = r.top - gap - Ty, tall = By - Ty;
    if(side!=null && h <= tall) return { idx, at:[side, sy(h)], room:h, fits:true };
    if(h <= below) return { idx, at:[cx, r.bottom + gap], room:h, fits:true };
    if(h <= above) return { idx, at:[cx, r.top - gap - h], room:h, fits:true };
    const m = Math.max(side!=null ? tall : 0, below, above), hh = Math.max(60, Math.floor(m));
    return { idx, at:side!=null && m===tall ? [side, Ty] : m===below ? [cx, r.bottom + gap] : [cx, r.top - gap - hh], room:hh, fits:false };
  }
  function hvLcPlace(){
    const C = HV_LC;
    if(!C) return;
    const el = C.el, b = hvBoardEl.getBoundingClientRect();
    if(!hvLcDiscs().length || !b.width){ hvLcClose(); return; }
    el.style.maxHeight = '';
    el.classList.toggle('is-sm', b.width < 420);          // (a phone's board: the board's width and tighter lines, so it's shorter)
    el.style.width = Math.round(Math.max(150, Math.min(b.width < 420 ? 360 : 272, b.width - 8)))+'px';          // (a phone's board: its width, so it's shorter)
    const w = el.offsetWidth, h = el.offsetHeight;
    const cand = C.kb ? [...new Set(C.chs.map(ch=> hvLcSqOf(C.node, ch)[0]))] : [C.idx];
    const S = cand.map(i=> hvLcSpot(i, w, h, b)).filter(Boolean);
    const best = S.find(x=> x.fits) || S.sort((x, y)=> y.room - x.room)[0];
    if(!best){ hvLcClose(); return; }
    if(best.idx!==C.idx){ C.idx = best.idx; hvLcLight(); }
    if(!best.fits) el.style.maxHeight = best.room+'px';
    const op = el.offsetParent;
    let ox = -scrollX, oy = -scrollY;
    if(op && op!==document.body && op!==document.documentElement){ const o = op.getBoundingClientRect(); ox = o.left + op.clientLeft - op.scrollLeft; oy = o.top + op.clientTop - op.scrollTop; }
    el.style.left = Math.round(best.at[0] - ox)+'px';
    el.style.top = Math.round(best.at[1] - oy)+'px';
  }
  // after the board is drawn: the same move still on it, its letters again (a sync, a flip), lit and placed; none left: closed
  function hvLcAfter(){
    const C = HV_LC, S = HV_STATE, n = S && S.cur;
    if(!C) return;
    if(!S || n!==C.node || !hvViewActive() || pxPlaying() || hvCalcOn()){ hvLcClose(); return; }
    const chs = hvLcChs(n, C.kb ? null : C.idx);
    if(!chs.length){ hvLcClose(); return; }
    const rows = hvLcRows(S, n, chs), key = JSON.stringify([chs, rows.map(r=> [r.t, r.note, r.L, r.dz, r.out, r.how, r.rd ? [r.rd.kind, r.rd.mech, r.rd.piece, r.rd.line] : null])]);
    C.chs = chs;
    if(C.kb) C.idx = hvLcSqOf(n, chs[0])[0];
    if(key!==C.key){ C.key = key; hvLcFill(C.el, S, n, rows); }
    hvLcLight();
    hvLcPlace();
  }
  // idx: the circle's square; kb: N's card (all the move's letters)
  function hvLcOpen(n, idx, kb){
    hvLcClose();
    hvMenuClose();
    const S = HV_STATE;
    if(!S || !n || n!==S.cur || !hvLcChs(n, kb ? null : idx).length) return;
    const a = document.activeElement, el = hvEl('div', 'hv-lc');
    el.id = 'hv-lc';
    el.dataset.info = 'CLAMP letter card';
    el.setAttribute('role', 'dialog');
    HV_LC = { el, node:n, idx, chs:[], kb:!!kb, opener:a && a!==document.body && a.isConnected ? a : null, key:'' };
    el.addEventListener('click', (e)=>{ const mv = e.target.closest('.hv-com-mv'); if(mv && mv._mv && HV_STATE) hvMvGo(mv._mv, true); });          // (true: a move the game didn't play is scratch)
    // Tab past its last control (Shift+Tab before its first) leaves it, back where the keyboard was
    el.addEventListener('keydown', (e)=>{
      if(e.key!=='Tab') return;
      const f = [...el.querySelectorAll('button')].filter(x=> x.getClientRects().length), at = document.activeElement;
      if(f.length && (e.shiftKey ? at===f[0] : at===f[f.length - 1])){ e.preventDefault(); e.stopPropagation(); hvLcClose(true); }
    });
    (document.getElementById('view-play-history') || document.body).appendChild(el);
    hvLcAfter();
    if(HV_LC && HV_LC.el===el) hvSay(el.getAttribute('aria-label')+': '+HV_LC.chs.map(ch=> CLAMP_BY[ch].name).join(', '));
  }
  function hvLcClose(refocus){
    const C = HV_LC;
    if(!C) return;
    HV_LC = null;
    const inside = C.el.contains(document.activeElement);
    C.el.remove();
    hvLcLight();
    if(refocus || inside){
      const b = C.opener;
      if(b && b.isConnected) try{ b.focus({ preventScroll:true }); }catch(e){}
    }
  }
  // N: the card of the move on the board, or closed again
  function hvLcKey(){
    const S = HV_STATE;
    if(!S) return;
    if(HV_LC){ hvLcClose(true); return; }
    if(hvCalcOn()){ hvSay('No letter card in the Capture Calculator'); return; }
    const n = S.cur, chs = hvLcChs(n, null);
    if(!chs.length){ hvSay(n.parent ? 'No CLAMP letters on '+hvNodeLabel(n) : 'No CLAMP letters here'); return; }
    hvRevealBoard();
    hvLcOpen(n, hvLcSqOf(n, chs[0])[0], true);
  }
  // a press on a circle (the main button, a finger, a pen): the card's, never the board's (no piece picked up, no drawing);
  // not while a square is asked for, the tactic box is open, Play it out or the Capture Calculator has the board, or a piece
  // picked up can move there (the move, as before)
  function hvLcHit(e){
    const t = e.target, d = t && t.closest ? t.closest('.hv-sq-ckd') : null;
    if(!d || !hvBoardEl.contains(d) || !HV_STATE || !hvViewActive() || !hvAnnId()) return null;
    if(pxPlaying() || hvCalcOn() || hvSqAsk || HV_TAC_BOX || hvPromoOpen) return null;
    const sq = d.closest('.sq'), idx = sq ? Number(sq.dataset.idx) : NaN;
    if(!Number.isInteger(idx)) return null;
    if(hvSelected!=null && hvCanMove() && pzLegalMovesFrom(HV_STATE.cur.state, hvSelected).some(m=> m.to===idx)) return null;
    return { d, idx };
  }
  document.addEventListener('pointerdown', (e)=>{
    hvLcDown = null;
    const C = HV_LC, hit = e.button===0 && e.isPrimary!==false ? hvLcHit(e) : null;
    if(hit){
      e.stopPropagation();
      if(e.pointerType==='mouse') e.preventDefault();
      hvLcDown = { idx:hit.idx, was:!!C && !C.kb && C.idx===hit.idx };
      return;
    }
    if(C && !C.el.contains(e.target) && !(e.target.closest && e.target.closest('#ib, #ib-rv, #ib-fab, #ib-tab'))) hvLcClose();          // (the Info box's own: it explains the card)
  }, true);
  document.addEventListener('click', (e)=>{
    const D = hvLcDown;
    if(!D) return;
    hvLcDown = null;
    const t = e.target, d = t && t.closest ? t.closest('.hv-sq-ckd') : null, sq = d && d.closest('.sq');
    if(!sq || !hvBoardEl.contains(sq) || Number(sq.dataset.idx)!==D.idx || !HV_STATE) return;
    e.stopPropagation();
    e.preventDefault();
    if(D.was){ hvLcClose(); return; }          // the same circle again
    hvLcOpen(HV_STATE.cur, D.idx, false);
  }, true);
  hvOnNode((node)=>{ if(HV_LC && HV_LC.node!==node) hvLcClose(); });
  hvOnGame(()=> hvLcClose());
  onLeavePlay(()=> hvLcClose());
  let hvLcRaf = 0;
  const hvLcSoon = ()=>{ if(!HV_LC || hvLcRaf) return; hvLcRaf = requestAnimationFrame(()=>{ hvLcRaf = 0; hvLcPlace(); }); };
  window.addEventListener('resize', hvLcSoon);
  if(typeof ResizeObserver==='function') try{ new ResizeObserver(hvLcSoon).observe(hvBoardEl); }catch(e){}
  function hvSqHas(n, ch, s){ return !!(n.clampSq && n.clampSq[ch] && n.clampSq[ch].indexOf(s) >= 0); }
  // A letter on or off a square of a move of yours, kept at once. On: the letter goes on the move too when it isn't.
  // Off: the letter stays on the move, unless this box (B.added) put it on and that was its last square (a pick
  // taken back). true, or what stopped it (no room: the record or CLAMP_SQ_MAX squares)
  // theirs: a letter it puts on the move goes on as theirs (the box's Mine | Theirs; left out, the side the move's CLAMP row starts on)
  function hvSqToggle(n, ch, s, B, theirs){
    const K = CLAMP_BY[ch];
    if(!K || !hvClampOk(n)) return '';
    const on = hvSqHas(n, ch, s), had = !!n.clamp && ch in n.clamp, before = hvAnnText(false).length, defT = theirs==null ? hvClampDefT(n) : !!theirs;
    const letterOff = ()=>{ delete n.clamp[ch]; hvClampSetT(n, ch, false); if(!Object.keys(n.clamp).length) delete n.clamp; };
    if(on){
      hvClampSqOff(n, ch, s);
      if(B && B.added.has(ch) && !(n.clampSq && n.clampSq[ch])){ letterOff(); B.added.delete(ch); }
    } else {
      if(n.clampSq && n.clampSq[ch] && n.clampSq[ch].length >= CLAMP_SQ_MAX){ hvSay(HV_SQ_FULL); return HV_SQ_FULL; }
      if(!had){
        (n.clamp || (n.clamp = {}))[ch] = '';
        if(defT){ hvClampSetT(n, ch, true); if(!n.clampR){ const g = hvClampGuess(n); if(g) n.clampR = g; } }
      }
      hvClampSqAdd(HV_STATE, n.ply, ch, s);
      if(!hvAnnFits(before)){ hvClampSqOff(n, ch, s); if(!had) letterOff(); hvSay(GH_CLAMP_FULL); return GH_CLAMP_FULL; }
      if(!had && B) B.added.add(ch);
    }
    hvSay(hvNodeLabel(n)+': '+K.name+(on ? ' off ' : ' on ')+s);
    hvClampShown(n);
    hvAnnSave();
    return true;
  }
  const HV_SQ_FULL = 'Up to '+CLAMP_SQ_MAX+' squares for a letter on one move.';
  // The box for a square (idx) on the move on the board, under the square (above it where that doesn't fit), inside
  // the screen. Not a move of yours: one line saying so, so the gesture never does nothing. o.kb: opened from the
  // keyboard (the prompt's square name): the keyboard goes into it, and back to o.back when it closes.
  function hvSqOpen(idx, o){
    o = o || {};
    hvMenuClose();
    hvLcClose();
    const S = HV_STATE, sqEl = hvBoardEl.querySelector('.sq[data-idx="'+idx+'"]');
    if(!S || !sqEl) return;
    const n = S.cur, s = idxToAlg(idx), el = hvEl('div', 'hv-pop hv-sq-pop');
    el.id = 'hv-sq-pop';
    el.setAttribute('role', 'dialog');
    let first = null;
    if(!hvClampOk(n)){
      const t = !S.me || !hvAnnId() ? 'CLAMP marks go on moves in your own games.' : 'Step to a move of the game to mark a square.';
      el.classList.add('is-line');
      el.setAttribute('aria-label', 'CLAMP');
      el.appendChild(hvEl('div', 'hv-sq-line', t));
      hvSay(t);
    } else {
      const lab = hvNodeLabel(n), p = n.state.board[idx];
      const what = p ? (p.color===(S.me==='white' ? 'w' : 'b') ? 'your ' : 'their ')+HV_SQ_PIECE[p.type] : 'empty square';
      el.setAttribute('aria-label', 'CLAMP on '+s+' for '+lab+', '+what);
      const head = hvEl('div', 'hv-sq-head'), x = hvEl('button', 'hv-sq-x', '\u00d7');
      head.appendChild(hvEl('span', 'hv-sq-title', lab+' \u00b7 '+s));
      x.type = 'button';
      x.title = 'Close';
      x.setAttribute('aria-label', 'Close');
      x.addEventListener('click', (e)=>{ e.stopPropagation(); hvMenuClose(true); });
      head.appendChild(x);
      el.appendChild(head);
      el.appendChild(hvEl('div', 'hv-sq-what', what));
      const grid = hvEl('div', 'hv-bdg-grid hv-clamp-grid'), name = hvEl('div', 'hv-sq-name'), msg = hvEl('div', 'hv-clamp-msg');
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', 'CLAMP');
      name.setAttribute('aria-hidden', 'true');
      msg.setAttribute('role', 'alert');
      msg.hidden = true;
      const B = { added:new Set() };
      // whose slip a letter it puts on the move is (2026-11-12): the box's own Mine | Theirs, under the letters as in the
      // move menu, starting where the move's CLAMP row would; a letter the move has already shows as whoever's it is
      let theirs = hvClampDefT(n);
      const who = hvEl('div', 'hv-clamp-who'), whoRow = hvEl('div', 'hv-clamp-whorow');
      who.setAttribute('role', 'group');
      who.setAttribute('aria-label', 'Whose slip');
      const whoB = [[false, 'Mine'], [true, 'Theirs']].map(([t, label])=>{
        const b = hvEl('button', 'hv-clamp-whob', label);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.addEventListener('click', (e)=>{ e.stopPropagation(); theirs = t; paintWho(); });
        who.appendChild(b);
        return b;
      });
      whoRow.append(hvEl('span', 'hv-clamp-whol', 'Whose slip'), who);
      const shows = [];
      const paintWho = ()=>{ whoB.forEach((b, i)=>{ const on = (i===1)===theirs; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); }); shows.forEach(f=> f()); };
      // under the discs: the letter under the pointer or the keyboard's focus by name; else those on this square
      const rest = ()=>{ const on = CLAMP_K.filter(K=> hvSqHas(n, K.ch, s)); return on.length ? on.map(K=> K.short).join(', ') : ''; };
      CLAMP_K.forEach(K=>{
        const btn = hvEl('button', 'hv-clamp-pick'), disc = hvEl('span', 'clamp-d is-on', K.ch);
        btn.type = 'button';
        btn.dataset.ck = K.ch;
        btn.setAttribute('role', 'checkbox');
        btn.setAttribute('aria-label', K.name);
        disc.setAttribute('aria-hidden', 'true');
        disc.style.setProperty('--cw', K.color);
        btn.appendChild(disc);
        // the letter as the move has it, yours or theirs (a ring); one it hasn't: the side the move's CLAMP row starts on
        const show = ()=>{
          const on = hvSqHas(n, K.ch, s), t = n.clamp && K.ch in n.clamp ? hvClampIsT(n, K.ch) : theirs;
          disc.classList.toggle('is-theirs', t);
          disc.style.background = t ? '' : K.color;
          btn.classList.toggle('is-on', on);
          btn.setAttribute('aria-checked', on ? 'true' : 'false');
          btn.setAttribute('aria-label', K.name+(t ? ' (theirs)' : ''));
        };
        show();
        let pt = '';
        btn.addEventListener('pointerdown', (e)=>{ pt = e.pointerType; });
        btn.addEventListener('pointerenter', ()=>{ name.textContent = K.short; });
        btn.addEventListener('pointerleave', ()=>{ name.textContent = rest(); });
        btn.addEventListener('focus', ()=>{ if(btn.matches(':focus-visible')) name.textContent = K.short; });
        btn.addEventListener('blur', ()=>{ name.textContent = rest(); });
        btn.addEventListener('click', (e)=>{
          e.stopPropagation();
          const r = hvSqToggle(n, K.ch, s, B, theirs);
          show();
          if(e.detail > 0 && pt && pt!=='mouse') name.textContent = rest();      // a tap: the pointer's gone
          pt = '';
          msg.textContent = r===true ? '' : r;
          msg.hidden = r===true;
        });
        grid.appendChild(btn);
        shows.push(show);
      });
      name.textContent = rest();
      el.append(grid, name, whoRow, msg);
      paintWho();
      first = grid.querySelector('.hv-clamp-pick.is-on') || grid.firstChild;
      el.addEventListener('keydown', (e)=>{
        const picks = [...grid.children], w = whoB.indexOf(document.activeElement), i = w >= 0 ? -1 : picks.indexOf(document.activeElement);
        if(w >= 0 && (e.key==='ArrowRight' || e.key==='ArrowLeft')){ e.preventDefault(); e.stopPropagation(); whoB[1 - w].focus(); }
        else if(i >= 0 && (e.key==='ArrowRight' || e.key==='ArrowLeft')){
          e.preventDefault(); e.stopPropagation();
          picks[(i + (e.key==='ArrowRight' ? 1 : -1) + picks.length) % picks.length].focus();
        } else if(e.key==='Tab'){
          // Tab past its last control (Shift+Tab before its first) leaves it, back where the keyboard was: the page's
          // order, the x first (it's in the head), then C to P
          const f = [x].concat(picks, whoB), a = document.activeElement;
          if(e.shiftKey ? a===f[0] : a===f[f.length - 1]){ e.preventDefault(); hvMenuClose(true); }
        }
      });
    }
    el.addEventListener('keydown', (e)=>{ if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); hvMenuClose(true); } });
    // over it is over the board for Space (no scroll, no button). Space + a right-click on it is for the square under
    // it (that square's box), as on the board; every left click stays its own, Space held or not (2026-11-02: a box
    // the pointer went through gave its letters' clicks to the pieces under them)
    el.addEventListener('pointerover', ()=>{ hvSpace.ptr = true; });
    el.addEventListener('pointerleave', ()=>{ hvSpace.ptr = false; });
    let rAt = null;
    el.addEventListener('mousedown', (e)=>{ rAt = e.button===2 && hvSpace.down ? hvSqUnder(e) : null; });
    el.addEventListener('mouseup', (e)=>{
      if(e.button!==2 || rAt==null) return;
      const i = rAt;
      rAt = null;
      if(hvSqUnder(e)===i) hvSqOpen(i);
    });
    el.addEventListener('contextmenu', (e)=>{ if(hvSpace.down) e.preventDefault(); });
    document.body.appendChild(el);
    // hung under its square (over it where that doesn't fit), centered on it, inside the screen; again when the layout
    // moves the square or the box changes size (hvSqFollow). own: only the box changed (a refusal under the letters, a
    // pointer of another kind): it stays on its side of the square, over it growing upward. Its square gone from sight
    // (the board hidden): it closes.
    let up = false;
    const place = (own)=>{
      const q = hvBoardEl.querySelector('.sq[data-idx="'+idx+'"]'), r = q ? q.getBoundingClientRect() : null;
      if(!r || !r.width){ if(hvMenu && hvMenu.el===el) hvMenuClose(); return; }
      const vw = document.documentElement.clientWidth || innerWidth, vh = innerHeight, w = el.offsetWidth, h = el.offsetHeight;
      if(!own){ const below = vh - 8 - (r.bottom + 4), above = r.top - 4 - 8; up = h > below && (h <= above || above > below); }
      el.style.left = (Math.max(8, Math.min(r.left + r.width/2 - w/2, vw - 8 - w)) + scrollX)+'px';
      el.style.top = ((up ? Math.max(8, r.top - 4 - h) : r.bottom + 4) + scrollY)+'px';
    };
    place(false);
    const outside = (e)=>{ if(!el.contains(e.target)) hvMenuClose(); };
    const a = document.activeElement, ro = typeof ResizeObserver==='function' ? new ResizeObserver(()=> hvSqFollow(true)) : null;
    if(ro) ro.observe(el);
    hvMenu = { el, node:n, opener:o.back || (a && a!==document.body && !el.contains(a) ? a : null), outside, kind:'clampsq', idx, place,
      onClose:()=>{ if(ro) ro.disconnect(); } };
    setTimeout(()=>{ if(hvMenu && hvMenu.el===el) document.addEventListener('pointerdown', outside, true); }, 0);
    if(o.kb && first) try{ first.focus({ preventScroll:true }); }catch(e){}
  }
  // Space held, for Space + right-click: from its keydown to its keyup, never while typing; let go when the window loses
  // the keys. Space does nothing else on the review (B plays the best move, 2026-11-02). over: the press began with the
  // pointer over the review's board, where Space scrolls nothing and presses no button; anywhere else it's the page's
  // and the focused button's as always.
  const hvSpace = { down:false, over:false, ptr:false };
  function hvSpaceKey(e){ return e.code==='Space' || e.key===' ' || e.key==='Spacebar'; }
  function hvSpaceOff(){ hvSpace.down = hvSpace.over = false; }
  // the board's square under a point of the square's box (its index), or null
  function hvSqUnder(e){
    const t = document.elementsFromPoint(e.clientX, e.clientY).find(x=> x.classList && x.classList.contains('sq') && hvBoardEl.contains(x));
    return t ? Number(t.dataset.idx) : null;
  }
  // the square's box after its square when the layout moves (the window resized, a device turned, the board's size) or
  // only the box changed size (own: true, it keeps its side of the square), once a frame (2026-11-02)
  let hvSqRaf = 0, hvSqAll = false;
  function hvSqFollow(own){
    if(!hvMenu || hvMenu.kind!=='clampsq') return;
    if(own!==true) hvSqAll = true;
    if(hvSqRaf) return;
    hvSqRaf = requestAnimationFrame(()=>{
      const all = hvSqAll;
      hvSqRaf = 0; hvSqAll = false;
      if(hvMenu && hvMenu.kind==='clampsq') hvMenu.place(!all);
    });
  }
  window.addEventListener('resize', hvSqFollow);
  if(typeof ResizeObserver==='function') try{ new ResizeObserver(hvSqFollow).observe(hvBoardEl); }catch(e){}
  // the box's or the line's control the keyboard took the focus to (Tab, the arrows, a square's name and Enter), read as
  // the focus arrives: any key pressed after makes a focus :focus-visible, a mouse's too
  let hvSqKbEl = null;
  document.addEventListener('focusin', (e)=>{
    const t = e.target;
    hvSqKbEl = t && t.closest && t.closest('#hv-sq-pop, #hv-sq-ask') && t.matches(':focus-visible') ? t : null;
  });
  // the pointer over the board (its own events: a redraw under a still pointer keeps it, a finger's lift ends it)
  hvBoardEl.addEventListener('pointerover', ()=>{ hvSpace.ptr = true; });
  hvBoardEl.addEventListener('pointerleave', ()=>{ hvSpace.ptr = false; });
  document.addEventListener('keydown', (e)=>{
    if(!hvSpaceKey(e) || HV_TAC_BOX) return;          // the tactic box open: Space presses its focused chip (no square box then)
    const a = e.target, tag = a && a.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT' || (a && a.isContentEditable) || e.ctrlKey || e.metaKey || e.altKey) return;
    // a letter or button of the square's box or the "Mark a square" line reached by the keyboard: Space is its own (it
    // ticks the letter, presses the button), wherever the pointer is (2026-11-02). Focus a click left there isn't: a
    // Space held for the next right-click doesn't untick the letter just clicked.
    if(!hvSpace.down && a && a===hvSqKbEl) return;
    // Undo clear reached by the keyboard: Space presses it, even with the pointer still over the board where the clearing
    // click left it (a Mac mouse, an iPad's trackpad; 2026-11-28)
    if(!hvSpace.down && a && a.id==='hv-undo-clear' && a.matches(':focus-visible')) return;
    if(!e.repeat || !hvSpace.down){
      hvSpaceOff();
      hvSpace.down = true;
      hvSpace.over = !!HV_STATE && hvViewActive() && hvSpace.ptr;
    }
    if(hvSpace.over) e.preventDefault();
  });
  document.addEventListener('keyup', (e)=>{
    if(!hvSpaceKey(e) || !hvSpace.down) return;
    if(hvSpace.over) e.preventDefault();
    hvSpaceOff();
  });
  window.addEventListener('blur', hvSpaceOff);
  document.addEventListener('visibilitychange', ()=>{ if(document.hidden) hvSpaceOff(); });
  // the annotations stand down (no highlight, no arrow) while Space is held or a square is being asked for
  function hvSqSkip(){ return hvSpace.down || !!hvSqAsk; }
  // Space + a right-click (its press and lift on the same square): that square's box
  let hvSqDown = null;
  hvBoardEl.addEventListener('mousedown', (e)=>{
    hvSqDown = null;
    if(e.button!==2 || !hvSpace.down || !HV_STATE) return;
    const sq = e.target.closest('.sq');
    if(sq && hvBoardEl.contains(sq)) hvSqDown = Number(sq.dataset.idx);
  });
  hvBoardEl.addEventListener('mouseup', (e)=>{
    if(e.button!==2 || hvSqDown==null) return;
    const sq = e.target.closest('.sq'), i = hvSqDown;
    hvSqDown = null;
    if(!sq || !hvBoardEl.contains(sq) || Number(sq.dataset.idx)!==i) return;
    hvSqOpen(i);
  });
  // "Mark a square" (the move menu's CLAMP row): a line in the bottom player strip's place asks for a square, and the
  // next one tapped or clicked on the board opens its box (never a piece's move, a highlight or a drawing); a square's
  // name typed there and Enter does the same from the keyboard. It stays for the next square until Done or Cancel,
  // Escape, the board moving to another move, or a press anywhere else.
  let hvSqAsk = null, hvSqPress = null;       // { node, back: where the keyboard goes after }
  const hvSqAskEl = document.getElementById('hv-sq-ask'), hvSqAskT = document.getElementById('hv-sq-ask-t');
  const hvSqAskIn = document.getElementById('hv-sq-ask-in'), hvSqAskX = document.getElementById('hv-sq-ask-x');
  function hvSqAskStart(node, kb, back){
    hvSqAskEnd();
    const S = HV_STATE;
    if(!S || !hvClampOk(node)) return;
    if(S.cur!==node) hvGoNode(node);
    hvRevealBoard();
    hvSqAsk = { node, back:back || null };
    hvSqAskT.textContent = 'Tap or click a square for '+hvNodeLabel(node);
    hvSqAskX.textContent = 'Cancel';
    hvSqAskIn.value = '';
    hvSqAskIn.removeAttribute('aria-invalid');
    hvSqAskEl.hidden = false;
    hvSqAskEl.parentNode.classList.add('is-asking');
    if(kb) try{ hvSqAskIn.focus({ preventScroll:true }); }catch(e){}
  }
  function hvSqAskEnd(refocus){
    if(!hvSqAsk) return;
    const A = hvSqAsk, had = hvSqAskEl.contains(document.activeElement);
    hvSqAsk = hvSqPress = null;
    hvSqAskEl.hidden = true;
    hvSqAskEl.parentNode.classList.remove('is-asking');
    if(hvMenu && hvMenu.kind==='clampsq') hvMenuClose();
    // back where the keyboard came from: a move's cell drawn again since (the board went to the move) is found by its move
    const b = A.back && !document.contains(A.back) && A.back.dataset && A.back.dataset.node ? document.querySelector('#hv-movelist .mv-san[data-node="'+A.back.dataset.node+'"]') : A.back;
    if((refocus || had) && b && document.contains(b)) try{ b.focus({ preventScroll:true }); }catch(e){}
  }
  function hvSqAskOpen(idx, kb){
    hvSqAskX.textContent = 'Done';
    hvSqOpen(idx, kb ? { kb:true, back:hvSqAskIn } : {});
  }
  hvSqAskX.addEventListener('click', ()=> hvSqAskEnd(true));
  hvSqAskIn.addEventListener('keydown', (e)=>{
    if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); hvSqAskEnd(true); return; }
    if(e.key!=='Enter' || !hvSqAsk) return;
    e.preventDefault();
    const v = hvSqAskIn.value.trim().toLowerCase();
    if(!/^[a-h][1-8]$/.test(v)){
      hvSqAskIn.setAttribute('aria-invalid', 'true');
      hvSqAskT.textContent = 'Type a square like h2, then Enter';
      return;
    }
    hvSqAskIn.removeAttribute('aria-invalid');
    hvSqAskT.textContent = 'Tap or click a square for '+hvNodeLabel(hvSqAsk.node);
    hvSqAskOpen(nbAlgIdx(v), true);
  });
  // asking: a press on a square is the box's, opened on its lift on the same square; one anywhere but the prompt and
  // the box puts the prompt away. On the window, first: the board's own listeners never hear of it.
  window.addEventListener('pointerdown', (e)=>{
    if(!hvSqAsk) return;
    const t = e.target && e.target.closest ? e.target : null, sq = t ? t.closest('.sq') : null;
    if(sq && hvBoardEl.contains(sq)){
      e.preventDefault(); e.stopPropagation();
      hvSqPress = e.isPrimary ? { id:e.pointerId, idx:Number(sq.dataset.idx) } : null;
      return;
    }
    if(t && (t.closest('#hv-sq-ask') || t.closest('#hv-sq-pop'))) return;
    hvSqAskEnd();
  }, true);
  window.addEventListener('pointerup', (e)=>{
    const P = hvSqPress;
    if(!P || e.pointerId!==P.id) return;
    hvSqPress = null;
    e.stopPropagation();
    const u = document.elementFromPoint(e.clientX, e.clientY), sq = u && u.closest ? u.closest('.sq') : null;
    if(hvSqAsk && sq && hvBoardEl.contains(sq) && Number(sq.dataset.idx)===P.idx) hvSqAskOpen(P.idx, false);
  }, true);
  window.addEventListener('click', (e)=>{
    if(hvSqAsk && e.target && hvBoardEl.contains(e.target)){ e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  hvOnNode((node)=>{
    if(hvMenu && hvMenu.kind==='clampsq' && hvMenu.node!==node) hvMenuClose();
    if(hvSqAsk && hvSqAsk.node!==node) hvSqAskEnd();
    if(hvClampGoT){ clearTimeout(hvClampGoT); hvClampGoT = 0; }      // Go to move's step waits on nothing you moved to
  });
  hvOnGame(()=> hvSqAskEnd());
  onLeavePlay(()=>{ hvSqAskEnd(); clearTimeout(hvClampGoT); hvClampGoT = 0; });
