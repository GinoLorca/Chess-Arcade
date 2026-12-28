  /* ---- Rendering ---- */
  function ghEl(tag, cls, text){
    const e = document.createElement(tag);
    if(cls) e.className = cls;
    if(text!=null) e.textContent = text;
    return e;
  }
  // Add to group: a stack of cards; filled when the game is in a group of yours
  const GH_GROUP_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    +'<rect x="3" y="8" width="14" height="12" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v10"/></svg>';
  // your groups, read once for all the rows of a redraw (each read goes through every note); any note change drops it
  var GH_GP_NOW = null;
  function ghGroupsNow(){
    if(!GH_GP_NOW){ const all = gpAll(); GH_GP_NOW = all; Promise.resolve().then(()=>{ if(GH_GP_NOW===all) GH_GP_NOW = null; }); }
    return GH_GP_NOW;
  }
  function ghGroupBtnState(b, g){
    const names = ghGroupsNow().filter(G=> gpIn(G, g)).map(G=> G.name);
    const row = b.closest('.history-row');
    if(row) row._ghMark = '';            // changed in place: the next redraw builds this row again (ghKeepRows)
    b.classList.toggle('in-group', names.length > 0);
    b.title = names.length ? 'In '+names.join(', ')+' \u00b7 add to a group' : 'Add to group';
    b.setAttribute('aria-label', b.title);
  }
  const GH_NOTE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M14.5 3h-8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14.5 3v5h5"/><path d="M8.5 13h7M8.5 17h4.5"/></svg>';
  // CLAMP (2026-11-02): the blunder check of the user's Chessable course (Checks, Loose pieces, Alignments, Mobility,
  // Passed pawns). You mark a move of yours with its letters, from the review's move menu (hvClampRow) or a Game
  // History row's letter box (ghClampOpen); the game's analysis record keeps them as k. Nothing is marked for you.
  // A white letter reads at 4.5:1 or more on each color; the hues stay apart on every skin, light and dark.
  // what: the CLAMP tab's and the brief's words for it ("6 of 12 games had loose pieces")
  const CLAMP_K = [
    { ch:'C', name:'Checks', short:'Checks', what:'checks', color:'#d73b33' },
    { ch:'L', name:'Loose pieces & loose squares', short:'Loose pieces', what:'loose pieces', color:'#be570d' },
    { ch:'A', name:'Alignments', short:'Alignments', what:'alignments', color:'#2675cd' },
    { ch:'M', name:'Mobility restrictions', short:'Mobility', what:'mobility restrictions', color:'#845cdc' },
    { ch:'P', name:'Passed pawns', short:'Passed pawns', what:'passed pawns', color:'#1b864a' },
  ];
  const CLAMP_BY = {};
  CLAMP_K.forEach(K=>{ CLAMP_BY[K.ch] = K; });
  // Blunders beside CLAMP (2026-11-23, the user: "I do want to have blunders in here ... what parts of the games I'm
  // blundering, where, why, how ... we can just use the regular symbol, the badge that is for blundering"). Not a letter
  // of the word: a move whose badge shows as ?? (blOf), drawn with that same badge (blDisc). 'x': its code in HR_BADGES
  const BL_CH = 'x', BL_K = { ch:BL_CH, name:'Blunders', short:'Blunders', what:'a blunder', one:'Blunder', color:'#d4504a' };
  function ctK(ch){ return ch===BL_CH ? BL_K : CLAMP_BY[ch]; }
  function blDisc(){
    const d = ghEl('span', 'hv-badge hv-badge-blunder bl-d', '??');
    d.style.background = BL_K.color;
    d.setAttribute('aria-hidden', 'true');
    return d;
  }
  const CLAMP_NOTE_MAX = 140, CLAMP_SQ_MAX = 4;       // a note's length; the squares a letter can have on one move (q)
  var ghClampBox = null;          // the open letter box: { gid, ch, g, el, btn, ... }
  function ghThumb(g){
    if(ghThumbStyle!==PIECE_SVG){ GH_THUMBS.clear(); ghThumbStyle = PIECE_SVG; }   // a new piece set redraws them
    const key = g.id+'|'+(g.lastFen||'');
    let t = GH_THUMBS.get(key);
    if(t){ GH_THUMBS.delete(key); GH_THUMBS.set(key, t); return t; }      // the newest at the end
    if(GH_THUMBS.size >= 200) GH_THUMBS.delete(GH_THUMBS.keys().next().value);
    t = ghEl('div', 'plaque-board history-thumb');
    t.setAttribute('aria-hidden', 'true');
    if(g.lastFen){ try{ ghBuildMiniBoard(t, boardFromFENChecks(g.lastFen).board); }catch(e){} }
    GH_THUMBS.set(key, t);
    return t;
  }
  // A row's mini board is ~230 elements (Uptown adds a tile per square and a shadow per piece): 50 rows of them made every
  // filter click and every letter typed restyle 12,000-21,000 elements (2,300 games, 2026-10-30). A row starts with an empty
  // board of the same size; ghThumbsFill fills the ones on screen (and a screen-half around it) at once, the rest as you scroll.
  const GH_THUMB_WAIT = new Map();          // empty board -> its game, while it waits
  let ghThumbIO = null;
  function ghThumbSlot(g){
    const t = ghEl('div', 'plaque-board history-thumb gh-thumb-wait');
    t.setAttribute('aria-hidden', 'true');
    GH_THUMB_WAIT.set(t, g);
    return t;
  }
  function ghThumbFill(slot){
    const g = GH_THUMB_WAIT.get(slot);
    GH_THUMB_WAIT.delete(slot);
    if(ghThumbIO) ghThumbIO.unobserve(slot);
    if(!g || !slot.parentNode) return;
    const t = ghThumb(g);
    slot.replaceWith(t.isConnected ? t.cloneNode(true) : t);
  }
  function ghThumbsFill(root){
    // boards of rows rebuilt away: let go of them
    GH_THUMB_WAIT.forEach((g, slot)=>{ if(!slot.isConnected && !(root && root.contains(slot))){ GH_THUMB_WAIT.delete(slot); if(ghThumbIO) ghThumbIO.unobserve(slot); } });
    if(!root) return;
    const slots = root.querySelectorAll('.gh-thumb-wait');
    if(!slots.length) return;
    if(!ghThumbIO && typeof IntersectionObserver==='function'){
      // the document as the root: its margin also holds inside a frame (the hosted copy), where the implicit root drops it
      const cb = (es)=> es.forEach(e=>{ if(e.isIntersecting) ghThumbFill(e.target); });
      try{ ghThumbIO = new IntersectionObserver(cb, { root:document, rootMargin:'600px 0px' }); }
      catch(e){ try{ ghThumbIO = new IntersectionObserver(cb, { rootMargin:'600px 0px' }); }catch(e2){ ghThumbIO = null; } }
    }
    if(!ghThumbIO){ slots.forEach(ghThumbFill); return; }
    // all the reads, then all the writes: one layout of the light rows, none per board
    const vh = window.innerHeight || document.documentElement.clientHeight || 800, near = [];
    slots.forEach(t=>{
      const r = t.getBoundingClientRect();
      if((r.width || r.height) && r.bottom > -600 && r.top < vh + 600) near.push(t);
      else ghThumbIO.observe(t);          // hidden (another view) or further down: filled when it comes near
    });
    near.forEach(ghThumbFill);
  }
  function ghRow(g, u){
    const P = ghPlayers(g, u), result = ghGameResult(g, u);
    const row = ghEl('div', 'history-row'+(g._summary ? ' gh-summary' : ''));
    row.dataset.gid = g.id;
    row._ghG = g;
    row.style.cursor = 'pointer';
    if(g.opening && g.opening.name) row.title = String(g.opening.name)
      +(ccIsId(g.id) && g.opening.cc && ghSlug(g.opening.cc)!==ghSlug(g.opening.name) ? ' (chess.com: '+String(g.opening.cc)+')' : '');
    row.addEventListener('click', ()=> ghOpenGame(g, ghoOpenOpts(g)));
    // reachable from the keyboard: Tab to the row, Enter or Space opens the review
    row.tabIndex = 0;
    row.addEventListener('keydown', e=>{
      if(e.target!==row || (e.key!=='Enter' && e.key!==' ') || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault(); e.stopPropagation();
      ghOpenGame(g, ghoOpenOpts(g));
    });
    row.appendChild(ghThumbSlot(g));

    const main = ghEl('div', 'history-main');
    const l1 = ghEl('div', 'history-line1');
    l1.appendChild(ghEl('span', 'history-result-pill history-result-'+result, result==='draw' ? 'DRAW' : (result==='win' ? 'WON' : 'LOST')));
    const title = P.opp.user && P.opp.user.title;
    if(title) l1.appendChild(ghEl('span', 'history-opp-title', String(title)));
    l1.appendChild(ghEl('span', 'history-opp', ghOppName(P.opp)));
    // the opponent's rating after the game, like yours (the number as it came only where that isn't known: a summary row)
    const oa = ghAfter(g, P.opp, ''), my = ghMyRatingEl(g, P);
    if(oa || P.opp.rating!=null){
      const or = ghEl('span', 'history-opp-rating', '('+(oa ? oa.r : P.opp.rating)+')');
      if(oa) or.title = 'Their rating after this game';
      l1.appendChild(or);
    }
    main.appendChild(l1);
    if(my){ my.classList.add('gh-myr-wide'); main.appendChild(my); }
    const bits = [];
    const vn = ghVariation(g);
    if(vn) bits.push(vn);
    const mv = Math.ceil(ghPlies(g)/2);
    bits.push(mv+' move'+(mv===1 ? '' : 's'));
    if(g.status) bits.push(OL_STATUS_LABELS[g.status] || String(g.status));
    main.appendChild(ghEl('div', 'history-line2', bits.join(' \u00b7 ')));
    const note = gnNoteText(g.id), waiting = !note && gnWaiting(g.id), ann = gnAnnSummary(g.id);
    const dzn = dzN(String(g.id)), dzu = dzn ? dzUserToo(String(g.id)) : true;          // (one set: whose it is, in words, 2026-11-26)
    if(ann || dzn) main.appendChild(ghEl('div', 'gh-ann-line', (!dzn ? 'Your analysis: ' : dzu ? 'Your analysis and Larry-Duet\u2019s: ' : 'Larry-Duet\u2019s analysis: ')+(ann || ghoN(dzn, 'mark'))));
    if(note || waiting){
      const line = waiting ? 'Another version of this note is waiting: open to choose.' : gnFirstLine(note);
      const nl = ghEl('button', 'gh-note-line', line);
      nl.type = 'button';
      nl.dataset.gid = g.id;
      nl.setAttribute('aria-label', 'Edit note: '+line);
      nl.addEventListener('click', e=>{ e.stopPropagation(); gnOpenEditor(g); });
      main.appendChild(nl);
    }
    if(GH_FN_ROWS==='main') main.appendChild(fnCell(g, 'main'));          // the Favorites tab 641-1023px: why it's one, under the opponent (fn*; empty, and no line, while the star is off)
    row.appendChild(main);
    if(GH_FN_ROWS==='line') row.appendChild(fnCell(g, 'line'));          // a phone's (up to 640px): a line of the row's own under the opponent and the buttons, as wide as both (fn*, 2026-12-07)

    const op = ghEl('div', 'gh-open');
    const fam = ghFamily(g);
    const rr = rpReady() ? rpResult(g) : null;
    if(rr && (rr.kind==='chapter' || rr.kind==='trunk') && rpPathLabel(rr)){
      op.classList.add('is-rep');
      // one span per part ("Jobava London System \u203a", "vs. 3.Bf5"): a narrow column breaks the path after a \u203a, not inside a name
      const pn = ghEl('div', 'gh-open-name'), pp = rpPathLabel(rr).split(' \u203a ');
      pp.forEach((t, i)=>{ if(i) pn.appendChild(document.createTextNode(' ')); pn.appendChild(ghEl('span', 'gh-rp-part', i < pp.length - 1 ? t+' \u203a' : t)); });
      op.appendChild(pn);
      // under it: ECO, Lichess's name when it says more than yours ("A40 Englund Gambit"), how deep in prep
      const li = fam && rpLiNew(fam, [rpFullLabel(rr) || '', rpPathLabel(rr)]) ? fam : '';
      const head = [g.opening && g.opening.eco ? String(g.opening.eco) : '', li].filter(Boolean).join(' ');
      op.appendChild(ghEl('div', 'gh-open-eco', (head ? head+' \u00b7 ' : '')+(rr.kind==='chapter' ? 'prep to move '+Math.ceil(rr.prepPly/2) : 'before the chapters split')));
      row.title = 'Your repertoire: '+(rpFullLabel(rr) || rpPathLabel(rr))+(rr.kind==='trunk' ? ' (before the chapters split)' : '')
        +(g.opening && g.opening.name ? (ccIsId(g.id) ? ' \u2014 chess.com: '+String(g.opening.cc || g.opening.name) : ' \u2014 Lichess: '+String(g.opening.name)) : '');
    } else if(fam){
      op.appendChild(ghEl('div', 'gh-open-name', fam));
      if(g.opening.eco) op.appendChild(ghEl('div', 'gh-open-eco', String(g.opening.eco)));
    } else if(!ghIsStd(g)){
      op.appendChild(ghEl('div', 'gh-open-name', ghVariantLabel(g.variant)));
    } else {
      op.classList.add('is-unknown');
      op.appendChild(ghEl('div', 'gh-open-name', 'Unknown'));
    }
    if(gnIsAn('an-'+g.id)) op.appendChild(ghClampLine(g));       // CLAMP, under the opening (any game the review keeps analysis for)
    row.appendChild(op);
    psRow(row, g);               // the game's pawn structure, under the opening's lines: what's known now (else it comes in place, psTick)
    if(GH_FN_ROWS==='col') row.appendChild(fnCell(g, 'col'));          // the Favorites tab from 1024px: why it's one, a cell of its own (fn*)

    const when = ghEl('div', 'gh-when');
    // the game's star (fv*, 2026-12-06): first in this cell, the time and date's (2026-12-07); on screen it's the first of the
    // row's buttons from 1024px wide, by the time control down to 641px, under the mini board on a phone (CSS, "the star")
    if(fvOn() && fvIdOf(g)) when.appendChild(fvBtn(g));
    const tc = ghEl('div', 'history-tc');
    tc.appendChild(ghEl('div', 'history-tc-label', ghTcLabel(g)));
    tc.appendChild(ghEl('div', 'history-tc-tag', g.rated ? 'Rated' : 'Casual'));
    if(my){ const n = my.cloneNode(true); n.classList.replace('gh-myr-wide', 'gh-myr-narrow'); tc.appendChild(n); }
    when.appendChild(tc);
    const dt = ghEl('div', 'history-date', g.createdAt ? ghFormatDate(g.createdAt) : '');
    if(GH_MARKS){
      // All, with chess.com games in it: which site, in words (never color alone), under the date
      const ws = ghEl('div', 'gh-dsite'), isCc = ccIsId(g.id);
      ws.appendChild(dt);
      ws.appendChild(ghEl('span', 'gh-site gh-site-'+(isCc ? 'cc' : 'li'), isCc ? 'Chess.com' : 'Lichess'));
      when.appendChild(ws);
    } else when.appendChild(dt);
    row.appendChild(when);

    const nb = ghEl('button', 'gh-note-btn'+(note || waiting ? ' has-note' : ''));
    nb.type = 'button';
    nb.dataset.gid = g.id;
    nb.title = note || waiting ? 'Edit note' : 'Add note';
    nb.setAttribute('aria-label', nb.title);
    nb.innerHTML = GH_NOTE_SVG;
    nb.addEventListener('click', e=>{ e.stopPropagation(); gnOpenEditor(g); });
    // Add to group (gpMenu), beside the note button: one cell, so the row's columns stay as they were
    const acts = ghEl('div', 'gh-acts');
    const gb = ghEl('button', 'gh-grp-btn');
    gb.type = 'button';
    gb.dataset.gid = g.id;
    gb.setAttribute('aria-haspopup', 'menu');
    gb.setAttribute('aria-expanded', 'false');
    gb.innerHTML = GH_GROUP_SVG;
    ghGroupBtnState(gb, g);
    gb.addEventListener('click', e=>{ e.stopPropagation(); gpMenu(gb, g, ()=> ({ suggest:'', game:String(g.id) }), ()=> ghGroupBtnState(gb, g)); });
    gb.addEventListener('keydown', e=> e.stopPropagation());       // Enter on it isn't the row's Enter (open the game)
    acts.appendChild(gb);
    acts.appendChild(nb);
    row.appendChild(acts);
    if(GH_MARKS) row.title = (row.title ? row.title+'\n' : '')+(ccIsId(g.id) ? 'Played on chess.com' : 'Played on Lichess');
    return row;
  }
  /* ---- CLAMP on a row (2026-11-02): a button per letter, filled once a move of the game is marked with it. A
     click (or Enter) opens the letter's box and does nothing else: it never marks a move by itself and never
     opens the game (the row's click and keys stop at the letter). ---- */
  function ghClampLine(g){
    const gid = String(g.id), line = ghEl('div', 'gh-clamp');
    line.dataset.gid = gid;
    line.setAttribute('role', 'group');
    line.setAttribute('aria-label', 'CLAMP');
    CLAMP_K.forEach((K, i)=>{
      const b = ghEl('button', 'gh-clamp-l'), d = ghEl('span', 'clamp-d', K.ch);
      b.type = 'button';
      b.tabIndex = i ? -1 : 0;          // one Tab stop for the five (the last one focused): the arrow keys go along them
      b.dataset.gid = gid;
      b.dataset.ck = K.ch;
      b.setAttribute('aria-haspopup', 'dialog');
      d.setAttribute('aria-hidden', 'true');
      b.appendChild(d);
      line.appendChild(b);
    });
    ghBlBtn(line, blOf(g).mine.length);
    ghClampShow(line, gnClampOf(gid));
    line.addEventListener('click', e=>{
      const b = e.target.closest('.gh-clamp-l, .gh-bl');
      if(!b) return;              // beside the letters: the row's click (the game opens)
      e.stopPropagation();
      ghClampOpen(b, g, b.dataset.ck || BL_CH);
    });
    line.addEventListener('keydown', e=>{
      const b = e.target.closest('.gh-clamp-l, .gh-bl');
      if(!b) return;
      e.stopPropagation();        // Enter on a letter isn't the row's Enter
      const all = [...line.querySelectorAll('.gh-clamp-l, .gh-bl')], i = all.indexOf(b), n = all.length;
      const j = e.key==='ArrowRight' ? (i + 1) % n : e.key==='ArrowLeft' ? (i + n - 1) % n : e.key==='Home' ? 0 : e.key==='End' ? n - 1 : -1;
      if(j < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      all[j].focus();
    });
    line.addEventListener('focusin', e=>{
      const b = e.target.closest('.gh-clamp-l, .gh-bl');
      if(b) line.querySelectorAll('.gh-clamp-l, .gh-bl').forEach(x=>{ x.tabIndex = x===b ? 0 : -1; });
    });
    return line;
  }
  // after them, past a small gap: the ?? badge, when the game has a blunder of yours (how many, from 2). It opens the same
  // kind of box (2026-11-23). On a line already in the page too (blLines): put in, its count changed or taken out, true when so
  function ghBlBtn(line, n){
    let b = line.querySelector('.gh-bl');
    if((b ? b._n : 0)===n) return false;
    if(!n){
      const l = line.querySelector('.gh-clamp-l');
      if(b.tabIndex===0 && l) l.tabIndex = 0;                             // the line's one Tab stop
      if(document.activeElement===b && l) try{ l.focus({ preventScroll:true }); }catch(e){}
      b.remove();
      line.setAttribute('aria-label', 'CLAMP');
      return true;
    }
    if(!b){
      b = ghEl('button', 'gh-bl');
      b.type = 'button';
      b.tabIndex = -1;
      b.dataset.gid = line.dataset.gid;
      b.setAttribute('aria-haspopup', 'dialog');
      b.appendChild(blDisc());
      line.setAttribute('aria-label', 'CLAMP and blunders');
      line.appendChild(b);
    }
    b._n = n;
    b.title = n===1 ? '1 blunder of yours' : n+' blunders of yours';
    b.setAttribute('aria-label', b.title);
    let c = b.querySelector('.gh-bl-n');
    if(n < 2){ if(c) c.remove(); return true; }
    if(!c){ c = ghEl('span', 'gh-bl-n'); c.setAttribute('aria-hidden', 'true'); b.appendChild(c); }
    c.textContent = String(n);
    return true;
  }
  // A review came in by itself (the game just reviewed in the background, another device's, another tab's; hrsDraw): the rows
  // on the page show their game's ?? and count at once, in that line alone. The mark a redraw compares (ghKeepRows) follows,
  // so the next one keeps the row; an open ?? box shows the list as it is now
  var BL_VER = 0;                   // the reviews (HRS_VER) the lines were last put right for
  function blLines(){
    BL_VER = HRS_VER;
    document.querySelectorAll('.gh-clamp').forEach(line=>{
      const row = line.closest('.history-row'), g = row && row._ghG;
      if(!g || !ghBlBtn(line, blOf(g).mine.length)) return;
      ghClampShow(line, gnClampOf(String(g.id)));
      const m = row._ghMark || '', a = m.indexOf('<div class="gh-clamp"'), z = a < 0 ? -1 : m.indexOf('</div>', a);      // (no div inside a line)
      row._ghMark = z < 0 ? '' : m.slice(0, a)+ghClampLine(g).outerHTML+m.slice(z + 6);
    });
    const B = ghClampBox;
    if(B && B.ch===BL_CH && hvMenu && hvMenu.el===B.el && B.bs!==blOf(B.g).sig) ghClampList(B);
  }
  // a line's letters as the record has them: filled and counted, ringed while its box is open; a dashed ring in
  // its color on a letter with moves only in a waiting other version of the record (gnClampWait: open the game to choose)
  function ghClampShow(line, k){
    const B = ghClampBox, w = gnClampWait(line.dataset.gid) || [];
    line.querySelectorAll('.gh-clamp-l').forEach(b=>{
      const K = CLAMP_BY[b.dataset.ck], n = k.filter(x=> x[1]===K.ch).length, nw = w.filter(x=> x[1]===K.ch).length, d = b.firstChild;
      const t = K.name+': '+(n ? n+' move'+(n===1 ? '' : 's')+' marked' : 'not marked')+(nw ? '; '+nw+' more in another version, waiting' : '');
      if(b.title!==t){ b.title = t; b.setAttribute('aria-label', t); }
      const open = !!B && B.gid===b.dataset.gid && B.ch===K.ch;
      b.classList.toggle('is-open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      d.classList.toggle('is-on', n > 0);
      d.classList.toggle('is-wait', nw > 0);
      if(!n && !nw){ if(d.hasAttribute('style')) d.removeAttribute('style'); return; }
      d.style.background = n ? K.color : '';
      if(nw) d.style.setProperty('--cw', K.color); else d.style.removeProperty('--cw');
    });
    const bb = line.querySelector('.gh-bl');
    if(bb){ const open = !!B && B.gid===bb.dataset.gid && B.ch===BL_CH; bb.classList.toggle('is-open', open); bb.setAttribute('aria-expanded', open ? 'true' : 'false'); }
  }
  // every row of this game on the page shows its marks again, in place (the next redraw builds those rows again)
  function ghClampSync(gid){
    const k = gnClampOf(gid);
    document.querySelectorAll('.gh-clamp-l[data-ck="C"][data-gid="'+CSS.escape(gid)+'"]').forEach(b=>{
      const row = b.closest('.history-row');
      if(row) row._ghMark = '';
      ghClampShow(b.parentNode, k);
    });
  }
  // the letter a box hangs from (a redraw of its list may have built that row again since)
  function ghClampLetter(B){
    if(B.btn && B.btn.isConnected) return B.btn;
    const all = [...document.querySelectorAll((B.ch===BL_CH ? '.gh-bl' : '.gh-clamp-l[data-ck="'+B.ch+'"]')+'[data-gid="'+CSS.escape(B.gid)+'"]')];
    const b = all.find(x=> x.getClientRects().length) || all[0] || null;
    if(b) B.btn = b;
    return b;
  }
  // the button of a row that had the keyboard, found again after a rebuild ('' for the row itself)
  function ghRowFocusSel(fa){
    if(fa.classList.contains('gh-clamp-l')) return '.gh-clamp-l[data-ck="'+fa.dataset.ck+'"]';
    if(fa.classList.contains('gh-ps')) return '.gh-ps[data-k="'+fa.dataset.k+'"]';
    return ['.gh-bl', '.gh-note-btn', '.gh-grp-btn', '.gh-fav', '.gh-note-line', '.ghg-out', '.gh-why-b', '.gh-why .fn-in'].find(q=> fa.matches(q)) || '';
  }
  // a move as you'd write it ("12. Rf1", "12...Rf1"); off 1 in a game from a set position where Black moved first
  function ghClampLabel(p, san, off){ const a = p + (off || 0), n = Math.ceil(a/2); return n+(a % 2 ? '. ' : '...')+(san || '\u2026'); }
  // "12. Rf1", "12.Rf1" or "12...Rf1" (+ or # as you like) against the game's moves: { ok, ply, label } for a move
  // of the game, else { ok:false, why }. Black's moves are written 12...; no other numbering is read (2026-11-02, the
  // user's choice): a move written as the other side's says how. Q: { toks, me, off (hvMkNode's: 1 when
  // Black moved first), can (the plies the review can show: a Chess960 castle ends its replay) }. Until done (Enter,
  // Save, leaving the field) a move still being typed has no reason: only text that can't become the move does.
  function ghClampParse(text, Q, done){
    const toks = Q.toks, me = Q.me, off = Q.off || 0, can = Q.can==null ? toks.length : Q.can;
    const s = String(text || '').replace(/\u2026/g, '...').trim();       // a phone's ellipsis character
    if(!s || !toks.length) return { ok:false, why:'' };
    const how = 'Write it like '+(me==='white' ? '12. Rf1' : '12...Rf1')+'.';
    if(/^\d{1,3}\s*\.{0,3}$/.test(s)) return { ok:false, why:done ? how : '' };
    const m = /^(\d{1,3})\s*(\.\.\.|\.)\s*(\S+)$/.exec(s);
    if(!m) return { ok:false, why:how };
    const strip = (t)=> String(t || '').replace(/[+#]+$/, '');
    const san = strip(m[3]).replace(/^[0O](-[0O]?)*$/, t=> t.replace(/0/g, 'O'));
    const no = Number(m[1]), black = m[2]==='...', ply = 2*no - (black ? 0 : 1) - off, o = black ? ply - 1 : ply + 1;
    const tok = (p)=> no >= 1 && p >= 1 && p <= toks.length ? strip(toks[p-1]) : '';
    if(tok(ply)===san){
      if(ply > can) return { ok:false, why:can ? 'The review can\u2019t show this game past '+ghClampLabel(can, toks[can-1], off)+'.' : 'The review can\u2019t show this game\u2019s moves.' };
      return { ok:true, ply, why:'', label:ghClampLabel(ply, toks[ply-1], off) };
    }
    if(tok(o)===san) return { ok:false, why:'That move is written '+ghClampLabel(o, toks[o-1], off)+'.' };
    if(!done && san && [ply, o].some(p=> tok(p).startsWith(san))) return { ok:false, why:'' };       // still being typed
    return { ok:false, why:'That move isn\u2019t in this game.' };
  }
  // Your marks changed from a row's box: the game's analysis record is written at once (and synced like any edit),
  // its other fields as they were. The review open on this game: its tree and the record together. A tree kept
  // from earlier in the session gets the same marks, so opening and leaving the game can't put the old ones back.
  // mutate(k) gives the new list. Returns 'ok', 'same', or 'full' (past GN_MAX: nothing changes, nothing saved).
  const GH_CLAMP_FULL = 'No room left to keep more analysis for this game.';
  function ghClampWrite(g, mutate){
    const gid = String(g.id), id = 'an-'+gid;
    if(!gnIsAn(id)) return 'same';
    if(HV_STATE && hvAnnId()===id){
      const S = HV_STATE, old = hvClampListOf(S), oldQ = hvClampSqOf(S), oldO = hvClampOListOf(S), before = hvAnnText(false).length;
      hvClampOnto(S, gnClampList({ k:mutate(old.map(x=> x.slice())) }));      // a mark taken off takes its squares (theirs stay, but where yours now are)
      if(!hvAnnFits(before)){ hvClampOnto(S, old, oldQ, oldO); return 'full'; }
      hvAnnSave();
      return 'ok';
    }
    const cur = gnNoteText(id);
    let A = null;
    try{ A = cur ? JSON.parse(cur) : null; }catch(e){ A = null; }
    if(!A || typeof A!=='object' || Array.isArray(A)) A = { v:1, l:[], c:[], m:[] };
    const k = gnClampList({ k:mutate(gnClampList(A)) });
    const out = { v:1, l:'l' in A ? A.l : [], c:'c' in A ? A.c : [], m:'m' in A ? A.m : [] };
    GN_AN_KNOWN.forEach(f=>{ if(!(f in out) && f in A) out[f] = A[f]; });       // badges, tactics, highlights ... as they are
    out.k = k;
    if('q' in A) out.q = gnClampSqList(A, k);          // the squares of the marks kept
    if('o' in A) out.o = gnClampOList(Object.assign({}, A, { k })).map(gnClampORow);      // theirs, but where yours now are
    const t = JSON.stringify(gnAnCanon(Object.assign(out, gnAnExtra(A))));          // the fields in the order the review writes them
    if(t===cur) return 'same';
    if(t.length > GN_MAX) return 'full';
    gnSetNote(id, t, g);
    const tree = HV_TREES.get(gid);
    if(tree){ hvClampOnto(tree, k, out.q || [], gnClampOList(out)); if(tree.rec===cur) tree.rec = gnNoteText(id); }
    return 'ok';
  }
  // A letter's box: the moves of this game marked with it, in game order (the move as you'd write it, your note,
  // Go to move, an x), and Mark a move (a move of the game, checked against it as you type, and a note). One
  // box at a time (it is the page's hvMenu); Escape, the x, Cancel or a click outside closes it.
  function ghClampOpen(btn, g, ch){
    const K = ctK(ch), bl = ch===BL_CH;          // bl: the ?? badge's box: your blunders in the game, nothing to mark in it
    if(!K) return;
    const gid = String(g.id);
    if(hvMenu && hvMenu.kind==='clamp' && ghClampBox && ghClampBox.gid===gid && ghClampBox.ch===ch){ ghClampClose(true); return; }    // its letter again: closed
    hvMenuClose();
    const el = ghEl('div', 'gh-clamp-pop');
    el.id = 'gh-clamp-pop';
    el.tabIndex = -1;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-labelledby', 'gh-clamp-title');
    el.setAttribute('aria-describedby', 'gh-clamp-sub');
    // the game's moves as the review replays them (hvTreeFor): numbered from its start (off 1 when Black moved
    // first) and only as far as the replay goes (can: a Chess960 castle ends it), so every move marked here is one
    // the review's main line has. A set-up game kept only as its summary has no start (opened, it's fetched with
    // one): open the game to mark a move.
    const toks = String(g.moves || '').trim() ? String(g.moves).trim().split(/\s+/) : [];
    const noStart = !!g._summary && !ghIsStd(g) && !(typeof g.initialFen==='string' && g.initialFen.trim());
    const st = hvStartState(g), can = toks.length && !noStart ? hvBuildPlyStates(toks, st).moves.length : 0;
    const B = { gid, ch, g, el, btn, toks, me:ghMyColor(g, ghMe()), off:st.turn==='b' ? 1 : 0, can, noStart, parsed:null, up:false, aTop:0, t:'', wt:'' };
    ghClampBox = B;
    const head = ghEl('div', 'gcp-head'), d = bl ? blDisc() : ghEl('span', 'clamp-d is-on', K.ch), title = ghEl('div', 'gcp-title', K.name), x = ghEl('button', 'gcp-x', '\u00d7');
    d.setAttribute('aria-hidden', 'true');
    d.style.background = K.color;
    title.id = 'gh-clamp-title';
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', ()=> ghClampClose(true));
    head.append(d, title, x);
    B.sub = ghEl('div', 'gcp-sub');
    B.sub.id = 'gh-clamp-sub';
    B.wait = ghEl('div', 'gcp-wait');
    B.list = ghEl('div', 'gcp-list');
    B.msg = ghEl('div', 'gcp-msg');
    B.msg.setAttribute('role', 'status');
    el.append(head, B.sub, B.wait, B.list);
    if(!bl) el.appendChild(ghClampForm(B));
    el.appendChild(B.msg);
    ghClampList(B);
    document.body.appendChild(el);
    ghClampPlace(B);
    // placed above its letter, it grows upward: its foot stays by the letter
    if(typeof ResizeObserver==='function'){ B.ro = new ResizeObserver(()=>{ if(B.up && el.isConnected) el.style.top = (B.aTop - 6 - el.offsetHeight)+'px'; }); B.ro.observe(el); }
    // It follows its letter when that moves: the window resized or turned, or the list drawn again with rows above
    // it (games arriving); never while a press in it is held. Its row gone, it closes. (ghClampFollow)
    const follow = ()=>{ if(!B.raf) B.raf = requestAnimationFrame(()=>{ B.raf = 0; ghClampFollow(B); }); };
    const up = ()=>{ if(!B.down) return; B.down = false; if(B.pend){ B.pend = false; follow(); } };
    el.addEventListener('pointerdown', e=>{ B.pt = e.pointerType; B.down = true; }, true);
    window.addEventListener('resize', follow);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    const host = (btn.closest && btn.closest('#view-history')) || document.body;
    if(typeof MutationObserver==='function'){ B.mo = new MutationObserver(follow); B.mo.observe(host, { childList:true, subtree:true }); }
    B.unhook = ()=>{
      window.removeEventListener('resize', follow);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      if(B.mo) B.mo.disconnect();
      if(B.raf) cancelAnimationFrame(B.raf);
    };
    el.addEventListener('keydown', e=>{
      e.stopPropagation();
      if(e.key==='Escape'){ e.preventDefault(); ghClampClose(true); return; }
      if(e.key!=='Tab') return;
      // Tab past its last control (Shift+Tab before its first) leaves it for its letter: the keyboard goes on from there
      const f = [...el.querySelectorAll('button, input')].filter(x=> !x.disabled && x.getClientRects().length), a = document.activeElement;
      if(!f.length || (e.shiftKey ? (a===el || a===f[0]) : a===f[f.length - 1])){ e.preventDefault(); ghClampClose(true); }
    });
    el.addEventListener('focusout', e=>{ const t = e.relatedTarget; if(t && !el.contains(t) && t!==ghClampLetter(B) && hvMenu && hvMenu.el===el) hvMenuClose(); });    // Tab out of it (its letter toggles it)
    // a click or tap outside puts it away, and on a game row itself does nothing more (the row would open its game, and
    // what was typed would go with the box); a row's own buttons (another letter, Groups, the note) do what they do
    const outside = (e)=>{
      const a = ghClampLetter(B), t = e.target && e.target.closest ? e.target : null;
      if(el.contains(e.target) || (a && a.contains(e.target))) return;
      hvMenuClose();
      if(t && t.closest('.history-row') && !t.closest('button, a, input, select, textarea, label')) ghSwallowClick();
    };
    hvMenu = { el, node:null, opener:btn, outside, kind:'clamp', onClose:()=>{ if(B.ro) B.ro.disconnect(); B.unhook(); if(ghClampBox===B) ghClampBox = null; ghClampSync(gid); } };
    setTimeout(()=>{ if(hvMenu && hvMenu.el===el) document.addEventListener('pointerdown', outside, true); }, 0);
    ghClampSync(gid);
    try{ el.focus({ preventScroll:true }); }catch(e){}
  }
  function ghClampClose(refocus){
    if(!hvMenu || hvMenu.kind!=='clamp') return;
    const a = ghClampBox ? ghClampLetter(ghClampBox) : null;
    if(a) hvMenu.opener = a;
    hvMenuClose(refocus);
  }
  // Under its letter, or above it when it doesn't fit below; 16px inside the screen's sides. Placed as it opens and
  // again only when its letter moves (ghClampFollow), so it never moves under the pointer; no room either way: the
  // roomier side, scrolling inside.
  function ghClampPlace(B){
    const el = B.el, a = ghClampLetter(B) || B.btn, r = a.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || innerWidth, vh = innerHeight;
    el.style.maxHeight = el.style.overflowY = '';
    const w = el.offsetWidth, h = el.offsetHeight;
    const below = vh - 8 - (r.bottom + 6), above = r.top - 6 - 8;
    B.up = h > below && (h <= above || above > below);
    B.aTop = r.top + scrollY;
    B.at = [Math.round(r.left + scrollX), Math.round(B.aTop), vw];
    const room = B.up ? above : below;
    if(h > room){ el.style.maxHeight = Math.max(160, Math.floor(room))+'px'; el.style.overflowY = 'auto'; }
    const x = Math.max(16, Math.min(r.left + r.width/2 - 25, vw - 16 - w)), sx = scrollX;
    el.style.left = (x + sx)+'px';
    if(sx && scrollX!==sx) el.style.left = (x + scrollX)+'px';          // a screen just turned can be a few px sideways until the box is back inside it
    el.style.top = (B.up ? B.aTop - 6 - el.offsetHeight : r.bottom + 6 + scrollY)+'px';
  }
  // the box by its letter again when the letter has moved on the page (or the screen's width changed); closed when
  // its row is gone; a press held in it first lets go
  function ghClampFollow(B){
    if(ghClampBox!==B || !hvMenu || hvMenu.el!==B.el) return;
    const a = ghClampLetter(B);
    if(!a || !a.getClientRects().length){
      const had = B.ch===BL_CH && B.el.contains(document.activeElement);
      ghClampClose(false);
      // the ?? gone from its row (its last blunder taken off on another device): the keyboard on the row's letters, not lost
      const l = had ? [...document.querySelectorAll('.gh-clamp-l[data-ck="P"][data-gid="'+CSS.escape(B.gid)+'"]')].find(x=> x.getClientRects().length) : null;
      if(l) try{ l.focus({ preventScroll:true }); }catch(e){}
      return;
    }
    const r = a.getBoundingClientRect(), vw = document.documentElement.clientWidth || innerWidth;
    if(B.at && Math.round(r.left + scrollX)===B.at[0] && Math.round(r.top + scrollY)===B.at[1] && vw===B.at[2]) return;
    if(B.down){ B.pend = true; return; }
    ghClampPlace(B);
  }
  // the click that follows a press: dropped (that one only: the next press, or 800ms, ends it)
  function ghSwallowClick(){
    const stop = (e)=>{ e.preventDefault(); e.stopPropagation(); done(); };
    const done = ()=>{ clearTimeout(t); document.removeEventListener('click', stop, true); document.removeEventListener('pointerdown', done, true); };
    const t = setTimeout(done, 800);
    document.addEventListener('click', stop, true);
    document.addEventListener('pointerdown', done, true);
  }
  function ghClampSay(B, text, bad){
    B.msg.classList.toggle('is-bad', !!bad);
    B.msg.textContent = text;
  }
  // the box's moves for its letter (drawn again after each change; what's typed below stays)
  function ghClampList(B){
    if(B.ch===BL_CH){ blList(B); return; }
    const K0 = CLAMP_BY[B.ch], k = gnClampOf(B.gid).filter(x=> x[1]===B.ch), n = k.length, an = typeof GN==='object' && GN ? GN.notes['an-'+B.gid] : null, q = gnClampSqOf(B.gid);
    B.t = gnNoteText('an-'+B.gid);
    B.wt = an && an.conflict ? an.conflict.text : '';
    B.sub.textContent = n ? n+' move'+(n===1 ? '' : 's')+' in this game' : 'No moves marked yet';
    // another version of the record waiting with different marks (a sync): the review's notice chooses (hvAnnConflictRow)
    const w = gnClampWait(B.gid);
    B.wait.textContent = '';
    B.wait.hidden = !w;
    if(w){
      const here = w.filter(x=> x[1]===B.ch).map(x=> ghClampLabel(x[0], B.toks[x[0]-1], B.off));
      B.wait.appendChild(ghEl('span', '', 'Another version of this game\u2019s CLAMP marks is waiting'+(here.length ? ', with '+here.join(', ') : '')+'. '));
      const ob = ghEl('button', 'btn-link gcp-waitgo', 'Open the game to choose');
      ob.type = 'button';
      ob.addEventListener('click', ()=>{ ghClampClose(false); ghOpenGame(B.g, ghoOpenOpts(B.g)); });
      B.wait.appendChild(ob);
    }
    B.list.textContent = '';
    k.forEach((x, i)=>{
      const p = x[0], label = ghClampLabel(p, B.toks[p-1], B.off);
      const row = ghEl('div', 'gcp-row'), go = ghEl('button', 'btn btn-ghost gcp-go', 'Go to move'), rm = ghEl('button', 'gcp-rm', '\u00d7');
      row.dataset.ply = String(p);
      go.type = rm.type = 'button';
      go.setAttribute('aria-label', 'Go to move '+label);
      // the game in the review at the move: the position before it, then the move played (hvClampGo);
      // a mark past where the review's replay ends (another device's) can't be shown there
      go.addEventListener('click', ()=>{ ghClampClose(false); ghOpenGame(B.g, { at:{ ply:p-1 }, clamp:{ ply:p, ch:B.ch } }); });
      if(!B.noStart && B.toks.length && p > B.can){ go.disabled = true; go.title = 'The review can\u2019t show this move'; }
      rm.title = 'Remove '+label;
      rm.setAttribute('aria-label', rm.title);
      rm.addEventListener('click', (e)=>{
        // a double click is one x: the next mark's x slides up under the pointer and would take the second click
        if(e.detail > 1 || Date.now() - (B.rmAt || 0) < 400) return;
        if(ghClampWrite(B.g, (all)=> all.filter(y=> !(y[0]===p && y[1]===B.ch)))==='full') return;
        B.rmAt = Date.now();
        ghClampRefresh(B);
        ghClampSay(B, label+' unmarked.');
        const rms = B.list.querySelectorAll('.gcp-rm');
        ghClampRefocus(B, e, rms[Math.min(i, rms.length - 1)] || B.mv);
      });
      // its squares after it ("24...Be5 \u00b7 h2"), on a line of their own when they don't fit beside it
      const mv = ghEl('span', 'gcp-mv', label), sqt = gnClampSqText(q, p, B.ch);
      if(sqt) mv.appendChild(ghEl('span', 'gcp-sq', sqt));
      // (2026-11-30) how it happened, read here, never saved
      let kd = null;
      try{ kd = ckRead(B.g, 'mine', p, B.ch, x[2] || '', q.filter(y=> y[0]===p && y[1]===B.ch).map(y=> y[2])); }catch(e){ kd = null; }
      row.append(mv, ghClampNoteBtn(B, p, x[2] || '', label), go, rm);
      if(kd && kd.kind) row.appendChild(ghEl('span', 'gcp-mech', ckMechName(B.ch, kd.mech)+', '+ckKindWord(kd.kind).toLowerCase()));
      B.list.appendChild(row);
    });
    if(n && !hrRl()){
      const a = ghEl('button', 'btn-link gcp-ckl', 'All your '+K0.what+' in CLAMP');
      a.type = 'button';
      a.setAttribute('aria-label', 'All your '+K0.what+' in the CLAMP tab, by how they happened');
      a.addEventListener('click', ()=>{ ghClampClose(false); ghoSetView('clamp'); if(CT.side!=='mine') ctSide('mine'); ctFlt({ v:B.ch }); const h = document.getElementById('ck-mech-h'); if(h){ h.tabIndex = -1; try{ h.focus(); }catch(e){} h.scrollIntoView({ block:'center' }); } });
      B.list.appendChild(a);
    }
  }
  // the ?? badge's box: your blunders in the game, in game order: the move, its CLAMP letters, the phase (the position before
  // it, as the review's phase card divides the game), whose badge, Go to move (as a letter's)
  function blList(B){
    const v = blOf(B.g), L = v.mine, k = gnClampOf(B.gid), an = typeof GN==='object' && GN ? GN.notes['an-'+B.gid] : null;
    B.bs = v.sig;
    B.t = gnNoteText('an-'+B.gid);
    B.wt = an && an.conflict ? an.conflict.text : '';
    B.sub.textContent = L.length===1 ? '1 move of yours in this game' : L.length+' moves of yours in this game';
    B.wait.hidden = true;
    B.list.textContent = '';
    const r = L.length ? ctReplay(B.g, blPlies(B.g)) : null;
    L.forEach(x=>{
      const p = x[0], label = ghClampLabel(p, B.toks[p-1], B.off), ph = r.std && r.d && p <= r.can ? CT_PHASES[hpfPhaseOf(r.d, p - 1)] : '';
      const row = ghEl('div', 'gcp-row gcp-blr'), go = ghEl('button', 'btn btn-ghost gcp-go', 'Go to move'), m = ghEl('div', 'gcp-blm'), l1 = ghEl('div', 'gcp-bl1');
      row.dataset.ply = String(p);
      go.type = 'button';
      const chs = CLAMP_K.filter(K=> k.some(y=> y[0]===p && y[1]===K.ch));
      chs.forEach(K=>{ const d = ctDisc(K); d.title = K.name; l1.appendChild(d); });
      l1.appendChild(ghEl('span', 'gcp-bltx', chs.length ? chs.map(K=> K.short).join(', ') : 'No letter yet'));
      m.append(l1, ghEl('div', 'gcp-bl2', [ph, x[1]==='own' ? (dzIs(B.gid, 'b|'+p) ? 'Larry-Duet' : 'your badge') : 'game review'].filter(Boolean).join(' \u00b7 ')));
      go.setAttribute('aria-label', 'Go to move '+label);
      go.addEventListener('click', ()=>{ ghClampClose(false); ghOpenGame(B.g, { at:{ ply:p-1 }, clamp:{ ply:p, ch:BL_CH } }); });
      if(!B.noStart && B.toks.length && p > B.can){ go.disabled = true; go.title = 'The review can\u2019t show this move'; }
      row.append(ghEl('span', 'gcp-mv', label), m, go);
      B.list.appendChild(row);
    });
  }
  function ghClampRefresh(B){
    ghClampList(B);
    ghClampSync(B.gid);
    if(B.check) B.check();
  }
  // another device's (or tab's) marks arrived while a box is open: its list follows (what's being typed stays)
  function ghClampBoxSync(){
    const B = ghClampBox, an = B && typeof GN==='object' && GN ? GN.notes['an-'+B.gid] : null;
    if(!B || !hvMenu || hvMenu.el!==B.el || B.list.querySelector('.gcp-noteed')) return;
    if(B.t===gnNoteText('an-'+B.gid) && B.wt===(an && an.conflict ? an.conflict.text : '')) return;
    ghClampRefresh(B);
  }
  // after a Save or an x: the keyboard on f (the move field, the next x), unless that came from a finger and f is the
  // move field (a phone would raise its keyboard over the list): then the box itself
  function ghClampRefocus(B, e, f){
    const touch = !!e && e.detail > 0 && !!B.pt && B.pt!=='mouse';
    try{ (touch && f===B.mv ? B.el : f).focus({ preventScroll:true }); }catch(x){}
  }
  // a mark's note: a click edits it in place (Enter or leaving the field keeps it, Escape leaves it as it was)
  function ghClampNoteBtn(B, p, text, label){
    const b = ghEl('button', 'gcp-note'+(text ? '' : ' is-empty'), text || 'Add a note');
    b.type = 'button';
    b.setAttribute('aria-label', text ? 'Edit the note on '+label+': '+text : 'Add a note to '+label);
    b.addEventListener('click', ()=>{
      const inp = ghEl('input', 'text-input gcp-noteed');
      inp.type = 'text';
      inp.maxLength = CLAMP_NOTE_MAX;
      inp.value = text;
      inp.placeholder = 'What you missed';
      inp.setAttribute('aria-label', 'Note on '+label);
      let done = false;
      const end = (keep)=>{
        if(done) return;
        done = true;
        const t = gnClampNote(inp.value);
        const res = keep && t!==text ? ghClampWrite(B.g, (k)=> k.map(y=> y[0]===p && y[1]===B.ch ? (t ? [p, B.ch, t] : [p, B.ch]) : y)) : 'same';
        if(res==='full') ghClampSay(B, GH_CLAMP_FULL, true);
        if(res==='ok') B.t = gnNoteText('an-'+B.gid);
        const nb = ghClampNoteBtn(B, p, res==='ok' ? t : text, label), had = document.activeElement===inp;
        inp.replaceWith(nb);
        if(had) try{ nb.focus({ preventScroll:true }); }catch(e){}
      };
      inp.addEventListener('keydown', e=>{
        if(e.key==='Enter'){ e.preventDefault(); end(true); }
        else if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); end(false); }
      });
      inp.addEventListener('blur', ()=> end(true));
      b.replaceWith(inp);
      try{ inp.focus({ preventScroll:true }); inp.setSelectionRange(inp.value.length, inp.value.length); }catch(e){}
    });
    return b;
  }
  // Mark a move: the move (checked as you type: a tick, or a short reason), what you missed (optional), Cancel / Save.
  // Saving a move that has this letter already changes its note.
  function ghClampForm(B){
    const add = ghEl('div', 'gcp-add'), lab = ghEl('label', 'gcp-lab', 'Mark a move'), field = ghEl('div', 'text-input gcp-field');
    const mv = ghEl('input', 'gcp-mvin'), ok = ghEl('span', 'gcp-ok'), why = ghEl('div', 'gcp-why'), note = ghEl('input', 'text-input gcp-notein');
    const btns = ghEl('div', 'gcp-btns'), cancel = ghEl('button', 'btn btn-ghost gcp-cancel', 'Cancel'), save = ghEl('button', 'btn btn-primary gcp-save', 'Save');
    lab.htmlFor = mv.id = 'gh-clamp-mv';
    mv.type = note.type = 'text';
    mv.maxLength = 24;
    mv.autocomplete = note.autocomplete = 'off';
    mv.spellcheck = false;
    mv.setAttribute('autocapitalize', 'off');
    mv.setAttribute('autocorrect', 'off');
    ok.id = 'gh-clamp-ok';
    why.id = 'gh-clamp-why';
    why.setAttribute('aria-live', 'polite');
    mv.setAttribute('aria-describedby', 'gh-clamp-ok gh-clamp-why');
    note.maxLength = CLAMP_NOTE_MAX;
    note.placeholder = 'What you missed (optional)';
    note.setAttribute('aria-label', note.placeholder);
    cancel.type = save.type = 'button';
    save.disabled = true;
    field.append(mv, ok);
    btns.append(cancel, save);
    add.append(lab, field, why, note, btns);
    if(!B.toks.length || B.noStart){
      // a game kept only as its note's summary, without its moves (or a set-up game's start): the review has them
      mv.disabled = note.disabled = true;
      mv.placeholder = 'Open the game to mark a move';
    } else mv.placeholder = B.me==='white' ? '12. Rf1' : '12...Rf1';
    const check = (done)=>{
      const r = ghClampParse(mv.value, B, done===true);
      const had = r.ok && gnClampOf(B.gid).some(x=> x[0]===r.ply && x[1]===B.ch);
      ok.textContent = r.ok ? (had ? '\u2713 marked already' : '\u2713 in this game') : '';
      if(why.textContent!==r.why) why.textContent = r.why;
      save.disabled = !r.ok;
      B.parsed = r;
    };
    const go = (e)=>{
      check(true);
      const r = B.parsed;
      if(!r || !r.ok) return;
      const t = gnClampNote(note.value);
      const res = ghClampWrite(B.g, (k)=>{
        const i = k.findIndex(x=> x[0]===r.ply && x[1]===B.ch);
        if(i < 0) k.push(t ? [r.ply, B.ch, t] : [r.ply, B.ch]);
        else if(t) k[i] = [r.ply, B.ch, t];
        return k;
      });
      if(res==='full'){ ghClampSay(B, GH_CLAMP_FULL, true); return; }
      mv.value = note.value = '';
      ghClampRefresh(B);
      ghClampSay(B, 'Marked '+r.label+'.');
      ghClampRefocus(B, e, mv);
    };
    mv.addEventListener('input', check);
    mv.addEventListener('blur', ()=>{ if(mv.value.trim()) check(true); });      // left half typed: why it isn't a move
    [mv, note].forEach(i=> i.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); go(null); } }));
    save.addEventListener('click', go);
    cancel.addEventListener('click', ()=> ghClampClose(true));
    B.mv = mv;
    B.check = check;
    return add;
  }
  function ghSyncCombo(id, text, picked){
    const input = document.getElementById(id);
    if(!input) return;
    const wrap = input.parentElement;
    if((ghComboForce || document.activeElement!==input) && input.value!==text) input.value = text;
    wrap.dataset.picked = picked ? '1' : '';
    wrap.querySelector('.gh-combo-clear').hidden = !input.value;
  }
  function ghBadge(id, n){ const b = document.getElementById(id); if(!b) return; b.hidden = !n; b.textContent = n ? String(n) : ''; }
  function ghSyncFilterUI(){
    const f = GH_FILTERS, fc = GH_STATE.facets || ghFacets([]);
    const setSel = (id, v)=>{ const el = document.getElementById(id); if(el && el.value!==v) el.value = v; };
    setSel('history-speed-filter', f.speed); setSel('history-result-filter', f.result);
    setSel('gh-gap', f.gap); setSel('gh-end', f.end); setSel('gh-eg', f.eg); setSel('gh-oj', f.oj); setSel('gh-len', f.len); setSel('gh-date', f.date);
    // the exact time controls listed (one that isn't loaded yet still shows while picked)
    const tcEl = document.getElementById('gh-tc');
    const tcs = fc.tcs.slice();
    if(f.tc && !tcs.some(t=> t.key===f.tc)) tcs.push({ key:f.tc, count:0, pending:true });
    const sig = tcs.map(t=> t.key+':'+t.count).join(',');
    if(tcEl.dataset.sig!==sig){
      tcEl.dataset.sig = sig;
      tcEl.textContent = '';
      tcEl.appendChild(new Option('All time controls', ''));
      tcs.forEach(t=> tcEl.appendChild(new Option(ghTcLabelKey(t.key)+(t.pending ? '' : ' ('+t.count+')'), t.key)));
    }
    if(tcEl.value!==f.tc) tcEl.value = f.tc;
    const vEl = document.getElementById('gh-variant');
    const vars = fc.variants.slice();
    if(f.variant && !vars.includes(f.variant)) vars.push(f.variant);
    vEl.hidden = vars.length < 2 && !f.variant;
    const vsig = vars.join(',');
    if(vEl.dataset.sig!==vsig){
      vEl.dataset.sig = vsig;
      vEl.textContent = '';
      vEl.appendChild(new Option('All variants', ''));
      vars.forEach(v=> vEl.appendChild(new Option(ghVariantLabel(v), v)));
    }
    if(vEl.value!==f.variant) vEl.value = f.variant;
    [['gh-color', f.color], ['gh-rated', f.rated]].forEach(([id, v])=>{
      document.querySelectorAll('#'+id+' .toggle').forEach(b=>{
        const on = b.dataset.val===v;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
    const nb = document.getElementById('gh-notes');
    nb.classList.toggle('active', !!f.notes);
    nb.setAttribute('aria-pressed', f.notes ? 'true' : 'false');
    const gb = document.getElementById('gh-gold');
    gb.classList.toggle('active', !!f.gold);
    gb.setAttribute('aria-pressed', f.gold ? 'true' : 'false');
    const fb = document.getElementById('gh-fav'), fo = !!f.fav && fvOn();
    fb.classList.toggle('active', fo);
    fb.setAttribute('aria-pressed', fo ? 'true' : 'false');
    ghSyncCombo('gh-opening', f.opening ? ghOpeningLabel(f.opening) : f.oq, !!f.opening);
    ghSyncCombo('gh-opp', f.opp, false);
    const n = ghActiveCount();
    ghBadge('gh-filter-badge', n);
    ghBadge('gh-more-badge', ghSecondaryCount());
    document.getElementById('gh-clear').hidden = !n;
    const panel = document.getElementById('gh-fpanel');
    panel.classList.toggle('open', !!GH_UI.open);
    panel.classList.toggle('more-open', !!GH_UI.more);
    document.getElementById('gh-filter-toggle').setAttribute('aria-expanded', GH_UI.open ? 'true' : 'false');
    document.getElementById('gh-more-toggle').setAttribute('aria-expanded', GH_UI.more ? 'true' : 'false');
    ghSyncSites();
    ghoSyncControls();
  }
  // A finger on the screen, or the page still gliding after one: Game History's redraws (a page
  // of games loaded, chess.com, a sync) wait until it settles. On an iPhone a list rebuilt under
  // the finger stopped the scroll, again and again while the first visit's loads came in.
  // Only touch-driven scrolling counts: a mouse or trackpad never waits.
  var ghTouching = false, ghTouchMoveAt = -Infinity, ghTouchScrollAt = -Infinity, ghRenderWait = 0;
  document.addEventListener('touchstart', ()=>{ ghTouching = true; }, { capture:true, passive:true });
  document.addEventListener('touchmove', ()=>{ ghTouchMoveAt = performance.now(); }, { capture:true, passive:true });
  document.addEventListener('touchend', (e)=>{ if(!e.touches || !e.touches.length) ghTouching = false; }, { capture:true, passive:true });
  document.addEventListener('touchcancel', (e)=>{ if(!e.touches || !e.touches.length) ghTouching = false; }, { capture:true, passive:true });
  window.addEventListener('scroll', ()=>{ if(performance.now() - ghTouchMoveAt < 3000) ghTouchScrollAt = performance.now(); }, { passive:true });
  function ghScrollBusy(){ return ghTouching || performance.now() - ghTouchScrollAt < 350; }
  var ghUserGo = false;          // a redraw you asked for (a filter, a tab): a tap comes after the scroll stopped, so it never waits
  var GH_RENDER_MS = 0, GH_RENDER_SEQ = 0;     // how long the last Games-list redraw took (the typing pause grows with it)
  function ghRender(){
    const listEl = document.getElementById('history-list');
    if(!listEl) return;
    clearTimeout(ghRenderWait); ghRenderWait = 0;
    if(currentView==='history' && !ghUserGo && ghScrollBusy()){ ghRenderWait = setTimeout(ghRender, 400); return; }
    const keepY = ghYAt(listEl);                     // read before anything above the list is drawn again (ghYKeep)
    // this redraw shows all the waiting background ones would (a sorting batch, chess.com news): they're dropped
    if(ghoTimer){ clearTimeout(ghoTimer); ghoTimer = 0; ghoLastAt = Date.now(); }
    if(ghCcT){ clearTimeout(ghCcT); ghCcT = 0; ghCcAt = Date.now(); }
    if(GA_SOON){ clearTimeout(GA_SOON); GA_SOON = 0; GA_SOON_AT = Date.now(); }
    if(GZ_SOON){ clearTimeout(GZ_SOON); GZ_SOON = 0; GZ_SOON_AT = Date.now(); }
    const t0 = performance.now();
    const u = ghMe();
    GH_MARKS = ghMixed();                            // All with chess.com in it: rows say their site
    const base = ghBaseList();
    GH_STATE.facets = ghFacetsFor(base);
    ghFixOldSlugs(base);
    if(typeof rpEnsure==='function') rpEnsure();     // games waiting to be sorted (a note synced for an older game) get sorted
    egEnsure();                                      // the endgames, for the Endgame filter and the Openings tab
    if(agnFilterOn()) agnEnsure();                   // a list of one repeated move's games (Same mistake again): the moves are read for it
    if(levFilterOn()) levReady();                    // a list by how the games stood when the endgame began: the quick scores are read for it
    ojEnsure();                                      // the opening checks (Openings tab, the filter, Boards): only scores what's missing
    psEnsure();                                      // the pawn structures of the rows on screen (and of every game, once something wants them all)
    ghSyncFilterUI();
    ghShowSub();
    // the Chess.com tab with no account: the setup card instead of the list (chesscom SPEC B.4)
    const only = ghCcPanel(base);
    const ov = ghoOn(), gv = ghgOn(), pv = GH_UI.view==='positions', cv = ctOn(), tv = ttOn(), av = gaOn(), zv = gzOn();
    document.getElementById('ga').hidden = !av || only;
    document.getElementById('gz').hidden = !zv || only;
    document.getElementById('gho').hidden = !ov || only;
    document.getElementById('ghg').hidden = !gv || only;
    document.getElementById('ghp').hidden = !pv || only;
    document.getElementById('ct').hidden = !cv || only;
    document.getElementById('tt').hidden = !tv || only;
    const bv = ghbOn() && !(ov || gv || pv || tv || av || zv || only);
    listEl.hidden = ov || gv || pv || cv || tv || av || zv || only || bv;
    document.getElementById('ghb').hidden = !bv;
    document.getElementById('gh-bv').hidden = ov || gv || pv || cv || tv || av || zv || only;
    ghbSyncToggle();
    if(ov || gv || pv || cv || tv || av || zv || only) ghLineCard(null);
    ['.gh-filters', '.history-footer'].forEach(q=>{ const el = document.querySelector('#view-history '+q); if(el) el.hidden = only || gv || (pv && q==='.gh-filters'); });
    document.getElementById('view-history').classList.toggle('is-gho', ov);
    document.getElementById('view-history').classList.toggle('is-ghg', gv);
    document.getElementById('view-history').classList.toggle('is-ghp', pv);
    document.getElementById('view-history').classList.toggle('is-ghc', cv);
    document.getElementById('view-history').classList.toggle('is-ght', tv);
    document.getElementById('view-history').classList.toggle('is-gha', av);
    document.getElementById('view-history').classList.toggle('is-ghz', zv);
    if(only){
      document.getElementById('gh-list-note').hidden = true;
      document.getElementById('gh-count').textContent = '';
      return;
    }
    if(gv){
      document.getElementById('gh-list-note').hidden = true;
      document.getElementById('gh-count').textContent = '';
      ghgRender(base);
      return;
    }
    if(pv){
      document.getElementById('gh-list-note').hidden = true;
      document.getElementById('gh-count').textContent = '';
      ghpRender(base);
      ghRenderFooter(0, false);        // Loading more / Load more games: Positions searches what's loaded
      return;
    }
    if(!ov) ghoBriefTimer(false);                  // the brief's 7 s cycle runs only on the Openings tab
    if(cv){
      document.getElementById('gh-list-note').hidden = true;
      ctRender(base);
      ghRenderFooter(0, false);
      try{ ghOpeningCombo.refresh(); ghOppCombo.refresh(); }catch(e){}
      return;
    }
    if(tv){
      document.getElementById('gh-list-note').hidden = true;
      ttRender(base);
      ghRenderFooter(0, false);
      try{ ghOpeningCombo.refresh(); ghOppCombo.refresh(); }catch(e){}
      return;
    }
    if(av){
      document.getElementById('gh-list-note').hidden = true;
      gaRender(base);
      ghRenderFooter(0, false);
      try{ ghOpeningCombo.refresh(); ghOppCombo.refresh(); }catch(e){}
      return;
    }
    if(zv){
      document.getElementById('gh-list-note').hidden = true;
      gzRender(base);
      ghRenderFooter(0, false);          // Load more games: Puzzles looks at the games loaded so far
      try{ ghOpeningCombo.refresh(); ghOppCombo.refresh(); }catch(e){}
      return;
    }
    if(ov){
      document.getElementById('gh-list-note').hidden = true;
      ghoRender(base);
      ghRenderFooter(0, false);
      try{ ghOpeningCombo.refresh(); ghOppCombo.refresh(); }catch(e){}
      return;
    }
    const active = ghActiveCount() > 0;
    const rows = active ? base.filter(g=> ghMatch(g, u, GH_FILTERS)) : base;
    // with the opening's job as a filter: how many of the games it would list aren't scored yet (the footer says)
    GH_OJ_WAIT = 0; GH_OU_GAP = 0;
    GH_LEV_WAIT = levFilterOn() ? levWaiting(base, u) : 0;
    if(GH_FILTERS.oj && ojReady()){
      const fo = Object.assign({}, GH_FILTERS, { oj:'' }), bw = GH_FILTERS.oj==='below';
      base.forEach(g=>{
        const r = ojOf(g), wt = !!r && r.k==='wait';
        if(!wt && !bw) return;
        if(!ghMatch(g, u, fo)) return;
        if(wt){ GH_OJ_WAIT++; return; }
        const o = ouOf(g);                       // Below your usual: a game with no usual to compare (a thin line, not sorted yet)
        if(o && (o.k==='thin' || o.why==='rp')) GH_OU_GAP++;
      });
    }
    // a drill-down from Analytics: the games it can't place until Analytics has read them (the footer says; the job reads them)
    GA_WAIT = 0;
    if(GH_FILTERS.ga && gaNeeds(GH_FILTERS.ga)){ const q = GH_FILTERS.ga, fo = Object.assign({}, GH_FILTERS, { ga:'' }); base.forEach(g=>{ if(gaUnread(g, q) && ghMatch(g, u, fo)) GA_WAIT++; }); if(GA_WAIT) gaJobKick(); }
    ghLineCard(rows, base, u);
    const total = base.length, plural = total===1 ? '' : 's';
    const cnt = document.getElementById('gh-count'), nc = document.createElement('div');
    nc.textContent = !total && !active && ghTabBusy() ? ''
      : (active ? rows.length.toLocaleString('en-US')+' of '+total.toLocaleString('en-US')+' game'+plural : total.toLocaleString('en-US')+' game'+plural);
    const hint = active ? ghCountHintText() : '';
    if(hint){
      nc.appendChild(document.createTextNode(' '));
      nc.appendChild(ghEl('span', 'gh-count-hint', hint));
    }
    ghoCountHint(nc);
    if(cnt.innerHTML!==nc.innerHTML){ cnt.textContent = ''; while(nc.firstChild) cnt.appendChild(nc.firstChild); }
    document.getElementById('gh-list-note').hidden = !(GH_STATE.offline && base.some(g=> g._summary));
    // The rows are rebuilt (a page loaded, a sync finished): the keyboard
    // stays on the same row, note line or note button instead of falling to <body>.
    const fa = document.activeElement, fRow = fa && fa!==listEl && listEl.contains(fa) ? fa.closest('.history-row') : null;
    const fSel = !fRow || fa===fRow ? '' : ghRowFocusSel(fa);
    if(bv){
      ghbRender(rows);
      ghRenderFooter(rows.length, active);
      try{ ghOpeningCombo.refresh(); ghOppCombo.refresh(); }catch(e){}
      GH_RENDER_MS = performance.now() - t0;
      return;
    }
    const shownG = rows.slice(0, GH_STATE.shown);
    GH_FN_ROWS = fnShown() ? (fnWide() ? 'col' : fnPhone() ? 'line' : 'main') : '';          // the Favorites tab: each row's why (fn*)
    if(listEl.classList.contains('gh-fvl')!==(GH_FN_ROWS==='col')) listEl.classList.toggle('gh-fvl', GH_FN_ROWS==='col');
    try{ ghKeepRows(listEl, shownG.map(g=> ghRow(g, u))); } finally{ GH_FN_ROWS = ''; }
    ghYKeep(listEl, keepY);
    ghThumbsFill(listEl);
    // what the rows' repertoire lines were drawn from: a sorting batch that changes none of them redraws nothing (ghoSoon)
    GH_DRAWN = { games:shownG, rp:shownG.map(g=> rpReady() ? rpResult(g) : null) };
    if(fRow && !fa.isConnected && gnIdOk(fRow.dataset.gid||'')){
      const r = listEl.querySelector('.history-row[data-gid="'+CSS.escape(fRow.dataset.gid)+'"]');
      const el = r && ((fSel && r.querySelector(fSel)) || r);
      if(el) el.focus({ preventScroll:true });
    }
    ghRenderFooter(rows.length, active);
    try{ ghOpeningCombo.refresh(); ghOppCombo.refresh(); }catch(e){}   // an open list follows newly loaded games
    GH_RENDER_MS = performance.now() - t0;
    // through the paint, for the latest redraw only, and only on screen (a hidden tab holds the frame back: that wait isn't the redraw's)
    const seq = ++GH_RENDER_SEQ;
    if(!document.hidden) try{ requestAnimationFrame(()=> setTimeout(()=>{ if(seq===GH_RENDER_SEQ && !document.hidden) GH_RENDER_MS = Math.max(GH_RENDER_MS, Math.min(1000, performance.now() - t0)); }, 0)); }catch(e){}
  }
  var GH_DRAWN = null, GH_OJ_WAIT = 0, GH_OU_GAP = 0, GH_LEV_WAIT = 0;
  // the Games list is on screen and a sorting batch gave none of its rows a new line (no repertoire filter, sorting goes on):
  // nothing to redraw. The batch that ends the sorting always redraws.
  function ghRpBatchIdle(){
    // the batch that ends the sort reaches the views that read your lines through ou* (Analytics' usual card, Below your usual)
    if(currentView==='history' && !RP_JOB && (gaOn() || GH_FILTERS.oj==='below')) return false;
    if(currentView==='history' && ghbOn() && !GH_FILTERS.rep && !ghoOn()) return true;     // Boards shows no repertoire lines
    if(currentView==='history' && (ctOn() || ttOn()) && !GH_FILTERS.rep) return true;       // nor do CLAMP and Tactics (their games don't change)
    if(currentView==='history' && (gaOn() || gzOn()) && !GH_FILTERS.rep) return true;       // nor Analytics and Puzzles
    if(currentView!=='history' || ghoOn() || ghgOn() || GH_UI.view==='positions' || GH_FILTERS.rep || !RP_JOB || !GH_DRAWN) return false;
    const L = document.getElementById('history-list');
    if(!L || L.hidden) return false;
    return GH_DRAWN.games.every((g, i)=> rpResult(g)===GH_DRAWN.rp[i]);
  }
  // The rows a redraw wants, put in the list keeping every row already there that shows the same thing for the same game
  // (and the same board): a redraw from a sync, the repertoire sorting or chess.com's check that changed nothing touches
  // nothing, and a narrower filter only takes rows out, so the page restyles only what's new (2,300 games, 2026-10-30).
  // A row's mark is what it shows (its markup, the waiting board's game position) and the piece set its board was drawn with.
  // The pawn structure's line isn't in it: psRow keeps that in step in place, whenever a game's result comes.
  function ghRowMark(r){
    const g = GH_THUMB_WAIT.get(r.querySelector('.gh-thumb-wait')), p = r.querySelector('.gh-ps-l');
    if(!p) return r.outerHTML+'|'+(g ? g.lastFen || '' : '');
    const at = p.parentNode, nx = p.nextSibling;          // (a new row, not on the page yet)
    p.remove();
    const m = r.outerHTML+'|'+(g ? g.lastFen || '' : '');
    at.insertBefore(p, nx);
    return m;
  }
  // A redraw that came by itself (new games arrived, a sync) while you're down the Games list, its first row above the screen:
  // the row you're reading stays where it is on screen, whatever comes in above it, rows or a line over the list (2026-12-07,
  // the page left open: ghRecheck). Chrome's scroll anchoring does it already (this then finds nothing moved); Safari's doesn't.
  function ghYAt(listEl){
    if(ghUserGo || currentView!=='history' || !(window.scrollY > 0)) return null;
    const f = listEl.firstElementChild;
    if(!f || f.getBoundingClientRect().top >= 0) return null;               // the list's top in sight: a new game shows there
    for(let r = f; r; r = r.nextElementSibling){
      if(!r.dataset || !r.dataset.gid) continue;
      const t = r.getBoundingClientRect();
      if(t.bottom > 0) return { gid:r.dataset.gid, top:t.top };
    }
    return null;
  }
  function ghYKeep(listEl, at){
    if(!at) return;
    let r = null;
    for(let x = listEl.firstElementChild; x && !r; x = x.nextElementSibling) if(x.dataset && x.dataset.gid===at.gid) r = x;
    const dy = r ? r.getBoundingClientRect().top - at.top : 0;
    if(Math.abs(dy) > 1) window.scrollBy(0, dy);
  }
  var GH_ROWS_PS = null;            // the piece set the list's rows were drawn with (a board filled since may have reset ghThumbStyle)
  function ghKeepRows(listEl, want){
    const same = GH_ROWS_PS===PIECE_SVG;                  // a new piece set: every row and board is drawn again
    GH_ROWS_PS = PIECE_SVG;
    if(BL_VER!==HRS_VER) blLines();                        // a review came in and this redraw is sooner than hrsDraw: its ?? in place, the row stays
    want.forEach(r=>{ r._ghMark = ghRowMark(r); });
    // a why being written in a row that goes (fn*): saved first (a removed box says nothing in every browser), wherever the row
    // goes from (a row that moved too: 2026-12-07); the game's new row then shows what was saved (it was drawn before: fnPageSync)
    const ended = new Set();
    const endBox = (x)=>{ const i = x && x.querySelector && x.querySelector('.gh-why .fn-in'); if(i && i._fnEnd){ ended.add(x.dataset.gid); i._fnEnd(true, 'close'); } };
    const drop = (x)=>{ endBox(x); x.remove(); };
    listEl.querySelectorAll('.gh-why .fn-in').forEach(i=>{ const p = i.closest('.history-row'), at = fnRowAt(p);
      if(!p._ghMark || !want.some(r=> r.dataset.gid===p.dataset.gid && fnRowAt(r)===at)) endBox(p); });
    const ids = new Set(want.map(r=> r.dataset.gid));
    let p = listEl.firstChild;
    want.forEach(r=>{
      while(p && !(p._ghMark && ids.has(p.dataset.gid))){ const nx = p.nextSibling; drop(p); p = nx; }    // rows no longer wanted
      if(same && p && p.dataset.gid===r.dataset.gid && p._ghMark===r._ghMark && p._ghG===r._ghG){ psRow(p, r._ghG); p = p.nextSibling; return; }
      if(p && p.dataset.gid===r.dataset.gid && p.querySelector('.gh-why .fn-in') && fnRowAt(p)===fnRowAt(r)){ p = p.nextSibling; return; }          // its why being written (fn*): kept till the box closes
      listEl.insertBefore(r, p);
      if(p && p.dataset.gid===r.dataset.gid){ const nx = p.nextSibling; drop(p); p = nx; }                 // that game's row, changed
    });
    while(p){ const nx = p.nextSibling; drop(p); p = nx; }
    ended.forEach(gid=> fnPageSync(gid));
  }
  function ghFilling(){
    return !!getLichessToken() && !GH_STATE.error && !GH_STATE.exhausted && !GH_STATE.capped
      && GH_STATE.games.length > 0 && GH_STATE.games.length < GH_FILL_TO;
  }
  function ghRenderFooter(n, active){
    const loading = document.getElementById('history-loading'), empty = document.getElementById('history-empty');
    const more = document.getElementById('gh-show-more'), load = document.getElementById('history-load-more'), note = document.getElementById('gh-foot-note');
    const site = GH_UI.site, liOn = site!=='chesscom', mix = ghMixed();
    const filling = liOn && ghFilling();
    loading.style.display = liOn && (GH_STATE.loading || filling) ? 'block' : 'none';
    loading.textContent = GH_STATE.games.length ? 'Loading more games\u2026' : 'Loading\u2026';
    more.style.display = n > GH_STATE.shown ? '' : 'none';
    const onClear = !!document.activeElement && document.activeElement!==empty && empty.contains(document.activeElement);
    empty.textContent = '';
    empty.style.display = 'none';
    if(!n && !(liOn && GH_STATE.loading)){
      if(active){
        // Favorites on with no favorite anywhere yet (fv*): what the chip is for, and how to start (more games loaded would add none)
        const noFav = !!GH_FILTERS.fav && fvOn() && !fvCount();
        empty.appendChild(document.createTextNode(noFav ? 'No favorites yet. Press the star on a game to keep it here. ' : 'No games match these filters. '));
        const c = ghEl('button', 'btn-link', 'Clear filters');
        c.type = 'button';
        c.addEventListener('click', ghClearFilters);
        empty.appendChild(c);
        if(onClear){ empty.style.display = 'block'; try{ c.focus({ preventScroll:true }); }catch(e){} }
        if(liOn && !GH_STATE.exhausted && GH_STATE.games.length && !noFav) empty.appendChild(ghEl('div', 'gh-empty-more', mix ? 'Load more Lichess games to search further back.' : 'Load more games to search further back.'));
        empty.style.display = 'block';
      } else if(site==='chesscom' || (mix && ghCcBusy())){
        // waiting / gave up / offline / blocked: the progress line says so
        const line = !document.getElementById('cc-progress').hidden;      // the loading line says it already
        // a quiet check (a later visit's newest month) changes nothing on screen: the empty line stays
        const cs = ccState(), calm = cs==='ready' || ((cs==='loading' || cs==='waiting') && ccProgress().quiet);
        const t = ghCcBusy() ? (line ? '' : 'Loading your chess.com games\u2026') : calm && ccUser() ? 'No chess.com games found for '+ccName()+'.' : '';
        empty.textContent = t;
        empty.style.display = t ? 'block' : 'none';
      } else if(GH_STATE.exhausted || (mix && !getLichessToken())){
        empty.textContent = 'No games against people found.';
        empty.style.display = 'block';
      } else if(GH_STATE.games.length && !filling){
        empty.textContent = 'No games against people in your newest '+GH_STATE.games.length+' games. Load more games to look further back.';
        empty.style.display = 'block';
      }
    }
    const backoff = liOn && Date.now() < spBackoffUntil;
    let msg = '';
    if(!liOn) msg = '';
    else if(backoff && GH_STATE.error==='429') msg = 'Lichess asked to slow down. Try again in a minute.';
    else if(GH_STATE.error==='load' && GH_STATE.games.length) msg = 'Couldn\u2019t load more games. Try again in a moment.';
    else if(GH_STATE.capped) msg = 'Showing your newest '+GH_CAP.toLocaleString('en-US')+' games.';
    // the opening's job: the games this list would show that it can't place yet (never a silent gap)
    if(GH_UI.view==='games' && GH_FILTERS.oj && GH_OJ_WAIT > 0){
      msg = (msg ? msg+' ' : '')+ghoN(GH_OJ_WAIT, 'game')+' not scored yet. '+(OJ_NOENG ? 'Stockfish can\u2019t run here.' : OJ_ON ? 'They join this list once the Openings tab has checked them.' : 'Turn on Opening checks in Settings to score them.');
    }
    if(GH_UI.view==='games' && GH_FILTERS.oj==='below' && GH_OU_GAP > 0) msg = (msg ? msg+' ' : '')+ghoN(GH_OU_GAP, 'game')+(GH_OU_GAP===1 ? ' has no usual to compare yet (fewer than '+OU_MIN+' other scored games in its line, or not sorted into your lines yet).'
      : ' have no usual to compare yet (fewer than '+OU_MIN+' other scored games in their line, or not sorted into your lines yet).');
    // how the endgame began: the games that reached one but have no score there
    if(GH_UI.view==='games' && GH_LEV_WAIT > 0 && levFilterOn()) msg = (msg ? msg+' ' : '')+(GH_LEV_WAIT===1 ? '1 more game here reached an endgame and has' : GH_LEV_WAIT.toLocaleString('en-US')+' more games here reached an endgame and have')+' no score where it began.';
    // Analytics' drill-down key: the games it can't place yet (never a silent gap)
    if(GH_UI.view==='games' && GH_FILTERS.ga && GA_WAIT > 0) msg = (msg ? msg+' ' : '')+ghoN(GA_WAIT, 'game')+' not read yet. They join this list as Analytics reads them.';
    note.textContent = msg;
    note.hidden = !msg;
    const showLoad = liOn && !!getLichessToken() && !GH_STATE.loading && !filling && !GH_STATE.exhausted && !GH_STATE.capped
      && (GH_STATE.games.length > 0 || !!GH_STATE.error);
    load.style.display = showLoad ? '' : 'none';
    load.textContent = GH_STATE.games.length ? (mix ? 'Load more Lichess games' : 'Load more games') : 'Try again';
    load.disabled = backoff;
    if(ghoOn() || GH_UI.view==='positions' || ctOn() || ttOn() || gaOn() || gzOn()){ more.style.display = 'none'; empty.style.display = 'none'; }
    if(ghbOn()) more.style.display = 'none';         // Boards shows every listed game, by structure
    clearTimeout(ghBackoffTimer);
    if(backoff && showLoad) ghBackoffTimer = setTimeout(()=>{ if(currentView==='history') ghRender(); }, spBackoffUntil - Date.now() + 100);
  }

