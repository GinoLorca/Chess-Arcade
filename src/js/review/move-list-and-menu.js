  // ---- move list ----
  function hvMoveCell(node){
    const S = HV_STATE;
    const el = hvEl('div', 'mv-san'+(node===S.cur ? ' mv-viewed' : ''), node.san);
    el.dataset.node = node.id;
    hvAddBadge(el, node);
    hvAddClamp(el, node);
    hvAddTac(el, node);                               // a tactic on the move: its icon
    if(typeof hpMark==='function') hpMark(el, node);  // review prep: your prep, the move that left it
    return el;
  }
  // the move's badge after its SAN: yours (a thin ring; the engine's verdict stays in its
  // tooltip) or the engine review's
  function hvAddBadge(el, node){
    if(typeof hvBadgeFor!=='function') return;
    let eng = null, own = null;
    try{ eng = hvBadgeFor(node); own = hvOwnBadge(node); }catch(e){ eng = own = null; }
    const b = own || (node.noBadge ? null : eng);
    if(!b || !b.id) return;
    const s = hvEl('span', 'hv-badge hv-badge-'+String(b.id).replace(/[^a-z]/g, '')+(own ? ' hv-own' : ''), b.symbol || '');
    const tip = own ? own.label+' (your badge)'+(eng ? ' \u00b7 Engine: '+eng.short : '') : String(b.label || b.id);
    s.setAttribute('aria-label', tip);
    s.title = tip;
    if(b.color && /^#[0-9a-f]{3,8}$/i.test(b.color)) s.style.background = b.color;
    el.appendChild(s);
  }
  // your CLAMP letters on the move, after its badge (2026-11-02): a small disc each in the letter's color, in
  // C L A M P order, the name and your note in its tooltip. Only your own main-line moves carry them.
  function hvAddClamp(el, node){
    const c = node.clamp;
    if(!c || typeof c!=='object' || Array.isArray(c)) return;
    CLAMP_K.forEach(K=>{
      if(!(K.ch in c)) return;
      const t = hvClampIsT(node, K.ch), s = hvEl('span', 'hv-clamp-m'+(t ? ' is-theirs' : ''), K.ch);
      if(t) s.style.setProperty('--cw', K.color); else s.style.background = K.color;
      const tip = (t ? 'Their CLAMP slip: ' : 'CLAMP: ')+K.name+(c[K.ch] ? ' \u00b7 '+c[K.ch] : '')+(t && node.clampR ? ' \u00b7 you '+(node.clampR==='p' ? 'punished' : 'missed')+' it' : '');
      s.setAttribute('aria-label', tip);
      s.title = tip;
      el.appendChild(s);
    });
  }
  function hvInlineLine(host, start){
    const S = HV_STATE;
    const nodes = [start];
    for(let n = start; n.children.length; ){ n = n.children[0]; nodes.push(n); }
    // written the way a book writes it, '14...Nd7 15. Nf3 (15. Qe2 Qe7) Qe7',
    // with real spaces so it copies and reads the same as it looks
    let started = false;
    const sp = ()=>{ if(started) host.appendChild(document.createTextNode(' ')); started = true; };
    nodes.forEach((node, i)=>{
      sp();
      const a = node.ply + (node.off || 0);
      if(a % 2===1 || i===0){
        const num = Math.ceil(a/2), white = a % 2===1;
        host.appendChild(hvEl('span', 'hv-var-num', white ? num+'.' : num+'...'));
        if(white) host.appendChild(document.createTextNode(' '));
      }
      const m = hvEl('span', 'mv-san'+(node===S.cur ? ' mv-viewed' : '')+(node.calc || node.peek ? ' is-calc' : ''), node.san);
      m.dataset.node = node.id;
      hvAddBadge(m, node);
      host.appendChild(m);
      if(node.comment){
        host.appendChild(document.createTextNode(' '));
        const c = hvEl('span', 'hv-com-inline'+(hvGoldCom(node) ? ' is-gold hv-gold-ink' : ''));
        c.dataset.node = node.id;
        hvComText(c, node.comment, hvSilverAt(node));
        host.appendChild(c);
      }
      if(i>0) nodes[i-1].children.slice(1).forEach(sib=>{
        sp();
        const nest = hvEl('span', 'hv-nest'+hvHlClass(sib));
        nest.appendChild(document.createTextNode('('));
        hvInlineLine(nest, sib);
        nest.appendChild(document.createTextNode(')'));
        host.appendChild(nest);
      });
    });
  }
  function hvVarRow(branch){
    const row = hvEl('div', 'hv-var'+hvHlClass(branch)+(branch.calc || branch.peek ? ' is-calc' : ''));
    const btn = hvEl('button', 'hv-var-menu', '\u22ee');
    btn.type = 'button';
    btn.dataset.node = branch.id;
    btn.setAttribute('aria-label', 'Line options');
    btn.setAttribute('aria-haspopup', 'menu');
    row.appendChild(btn);
    const line = hvEl('span', 'hv-var-line');
    // highlighted: the ink is an inline span, so each wrapped line gets its own stroke of the pen
    hvInlineLine(hvHlClass(branch) ? line.appendChild(hvEl('span', 'hv-hl-ink')) : line, branch);
    row.appendChild(line);
    return row;
  }
  function hvRenderMoveList(){
    const S = HV_STATE;
    if(!S) return;
    const el = document.getElementById('hv-movelist');
    const frag = document.createDocumentFragment();
    const cf = hvAnnConflictRow(), ov = hvAnnOverRow(), db = dzBar();
    if(ov) frag.appendChild(ov);          // what isn't saved, there being no room
    if(cf) frag.appendChild(cf);
    if(db) frag.appendChild(db);          // what Larry-Duet added, and Undo
    // a set position where Black moves first starts '1. ... Kf5'; one played out from a game keeps its move numbers
    const off = S.root.off || 0, pad = off % 2, base = (off - pad)/2, main = (pad ? [null] : []).concat(S.main), rows = Math.ceil(main.length/2);
    const alts = (i)=> main[i] ? main[i].parent.children.filter(c=> c!==main[i]) : [];
    for(let r=0;r<rows;r++){
      frag.appendChild(hvEl('div', 'mv-num', (base+r+1)+'.'));
      frag.appendChild(main[2*r] ? hvMoveCell(main[2*r]) : hvEl('div', 'mv-san', '\u2026'));
      frag.appendChild(main[2*r+1] ? hvMoveCell(main[2*r+1]) : hvEl('div', 'mv-san'));
      [main[2*r], main[2*r+1]].forEach(n=>{ if(n && n.comment) frag.appendChild(hvComRow(n)); });
      alts(2*r).concat(alts(2*r+1)).forEach(b=> frag.appendChild(hvVarRow(b)));
    }
    // moves tried after the game's last move
    (S.main.length ? S.main[S.main.length-1] : S.root).children.forEach(b=> frag.appendChild(hvVarRow(b)));      // (main's first slot is a gap when Black moved first)
    const g = S.game, Z = g._puzzle, bits = g._practice ? pxResultBits(g._practice) : Z ? ['Puzzle'] : [hvResultText(g)];
    if(g._practice){}
    else if(Z){ if(PZA_OUT[Z.outcome]) bits.push(PZA_OUT[Z.outcome][1]); }     // a puzzle: how it went, never a result
    else if(g.winner==='white') bits.push('White wins'); else if(g.winner==='black') bits.push('Black wins');
    else if(bits[0]!=='*') bits.push('Draw');
    if(g._practice){}
    else if(g.status && g.status!=='draw') bits.push(OL_STATUS_LABELS[g.status] || String(g.status));
    else if(g.status==='draw') bits.push(OL_STATUS_LABELS.draw);
    if(g._trq) frag.appendChild(hvEl('div', 'hv-trq-row', 'Moves up to this position'));          // (2026-12-24) a Train it game made from its record (trOwnGame) stops at the position: the result below is the game's
    frag.appendChild(hvEl('div', 'hv-result-row', bits.join(' \u00b7 ')));
    el.textContent = '';
    el.appendChild(frag);
    hvHlDraw();
    hvComCard();          // before the scroll: the card's coming or going changes the pane's height
    hvGoldMark();
    hvTacCard();
    hvKeepInView();
    if(document.querySelector('#hv-note a.nb-wl')) hvMvSoon();       // a side line came or went: the word links to it (hvWlDraw)
  }
  // The current move stays in view inside its pane; the page never scrolls.
  function hvKeepInView(){
    const el = document.getElementById('hv-movelist');
    const cur = el.querySelector('.mv-viewed');
    const pane = document.getElementById('hv-pane-moves');
    if(!cur){ if(HV_STATE && !HV_STATE.cur.parent) pane.scrollTop = 0; return; }
    if(pane.scrollHeight <= pane.clientHeight + 1) return;   // phone: the page scrolls, not the pane
    // with room around it: about two rows, so the next move and its
    // variations show below the current one
    const pr = pane.getBoundingClientRect(), cr = cur.getBoundingClientRect();
    const room = Math.max(4, Math.min(48, (pr.height - cr.height) / 3));
    if(cr.top < pr.top + room) pane.scrollTop -= (pr.top + room - cr.top);
    else if(cr.bottom > pr.bottom - room) pane.scrollTop += (cr.bottom - pr.bottom + room);
  }
  // ---- the comment card (hvComCard): the comment on the move on the board, over the engine card ----
  // Repertoire Lab's floating note: only the comment of the exact move on the board (main line or
  // side line, never an earlier one), there the moment the board reaches it and gone the moment it
  // moves to a move without one. Another commented move floats in again; the same move drawn again
  // (an edit, a badge, a sync) keeps its float, and a focused link its focus. Read-only: the move
  // menu adds and edits. Its moves play like the move list's. Off with Settings' Analysis board
  // cards (Comment), in Play it out, and with no game open. hvRenderMoveList draws it.
  // The comment card's corner (2026-11-23): the logo, pulsing, so a comment is noticed without looking up from the board.
  // A light swings across the glass (.r: the streak, cut to the logo's shape) and the glow (.g), the body and the D-pad's
  // light (.l) brighten as it passes the middle; a comment that has just come up starts with one stronger flash (is-hit).
  const HV_CC_LOGO = 'data:image/webp;base64,@@b64:data/move-list-and-menu/HV_CC_LOGO.webp@@';
  const HV_CC_ICON = '<span class="hv-cc-logo" aria-hidden="true" style="--cl:url('+HV_CC_LOGO+')"><i class="g"></i><i class="m"></i><i class="r"><b></b></i><i class="l"></i></span>';
  function hvComCardOff(el){
    if(el.hidden && !el._n) return;
    el.hidden = true;
    el.textContent = '';
    el.removeAttribute('aria-label');
    el.removeAttribute('data-node');
    el._n = el._k = null;      // _at stays: the same move back in the same redraw (a sync opening the game again) doesn't float in again
  }
  // The flash's sound (2026-11-23): with the logo's flash, a moment after the move's own sound; a held key's run through
  // commented moves stays silent. Settings: Comment sound.
  var hvCcT = 0, hvCcStep = false, hvCcRep = false;
  const HV_CC_DELAY = 90;
  function hvCcCue(logo, edge){
    const wait = hvCcStep ? HV_CC_DELAY : 0, S = HV_STATE, n = S.cur, rep = hvCcRep;
    [logo, edge].forEach(x=>{ x.style.setProperty('--cc-d', wait+'ms'); x.classList.add('is-hit'); });
    clearTimeout(hvCcT); hvCcT = 0;
    if(rep || soundPrefs.comment===false) return;
    hvCcT = setTimeout(()=>{ hvCcT = 0; if(HV_STATE===S && S.cur===n && hvViewActive() && !document.hidden) playSound('comment'); }, wait);
  }
  function hvComCard(){
    const el = document.getElementById('hv-com-card'), S = HV_STATE, n = S ? S.cur : null;
    const text = n && n.parent && !S.game._practice && hvPrefs.cards.comment && typeof n.comment==='string' ? n.comment.trim() : '';
    let fk = '';
    try{ fk = n && n.parent && !S.game._practice ? bfFpKey(S, n) : ''; }catch(e){ fk = ''; }          // a ?? move: its own facts (Blunder Forensics, bf*)
    if(!text && !fk){ hvComCardOff(el); return; }
    let own = null, eng = null;
    try{ own = hvOwnBadge(n); eng = hvBadgeFor(n); }catch(e){ own = eng = null; }
    const lab = hvNodeLabel(n), at = String(S.game.id || '')+' '+JSON.stringify(hvNodeRef(n));
    const k = [lab, own ? own.id : n.noBadge ? '-' : '', eng ? eng.id : '', n.clamp ? JSON.stringify(n.clamp) : '', hvTacAt(n) ? JSON.stringify(gnTacRow(n.tac))+(S.me || '') : '', n.gold ? 'g' : '', text, hvSilverAt(n), fk].join('\n');          // (silver: Larry-Duet's words, from where they start)
    if(!el.hidden && el._n===n && el._k===k) return;       // nothing new
    const again = el._at!==at, hit = (again || el.hidden) && !!text;          // (the flash and its sound: a comment's)
    el._n = n; el._k = k; el._at = at;
    el.textContent = '';
    const head = hvEl('div', 'hv-cc-head');
    head.innerHTML = HV_CC_ICON;
    const edge = hvEl('i', 'hv-cc-edge');
    edge.setAttribute('aria-hidden', 'true');
    edge.appendChild(document.createElement('b'));
    if(hit) hvCcCue(head.firstChild, edge);
    head.appendChild(hvEl('span', 'hv-cc-move', lab));
    hvAddBadge(head, n);          // yours over the engine's, as in the move list
    hvAddClamp(head, n);
    hvAddTac(head, n);
    const body = hvEl('div', 'hv-cc-body'), p = hvEl('p', 'hv-cc-text'), gold = !!text && hvGoldCom(n);
    el.classList.toggle('is-golden', gold);
    if(fk){ let fp = null; try{ fp = bfFpEl(S, n); }catch(e){ fp = null; } if(fp) body.appendChild(fp); }
    if(gold) body.appendChild(hvEl('span', 'hv-cc-gold', 'Golden rule'));
    if(text){ hvComText(p, text, hvSilverAt(n)); body.appendChild(p); }
    el.appendChild(edge);
    el.appendChild(head);
    el.appendChild(body);
    el.dataset.node = n.id;
    el.setAttribute('aria-label', (gold ? 'Golden rule: comment on ' : text ? 'Comment on ' : 'The facts of the ?? ')+lab);
    el.hidden = false;
    // a card already showing starts its arrival again (one shown after being hidden starts it by itself)
    if(again){ el.classList.add('is-again'); void el.offsetWidth; el.classList.remove('is-again'); }
  }
  document.getElementById('hv-com-card').addEventListener('click', (e)=>{
    const mv = HV_STATE && e.target.closest('.hv-com-mv');
    if(mv && mv._mv) hvMvGo(mv._mv);
  });
  onLeavePlay(()=> hvComCardOff(document.getElementById('hv-com-card')));
  // ---- variation menu ----
  let hvMenu = null;   // { el, node, opener }
  function hvLineRoot(node){
    let n = node;
    while(n.parent && !n.parent.main && n.parent.children[0]===n) n = n.parent;
    return n;
  }
  function hvMenuClose(refocus){
    if(!hvMenu) return;
    const m = hvMenu;
    hvMenu = null;
    m.el.remove();
    document.removeEventListener('pointerdown', m.outside, true);
    if(m.onClose) m.onClose();
    if(refocus && m.opener && document.contains(m.opener)) try{ m.opener.focus({ preventScroll:true }); }catch(e){}
  }
  function hvMenuOpen(node, anchor, x, y, opener){
    hvMenuClose();
    hvLcClose();          // (the M key's menu: no letter card beside it)
    const S = HV_STATE;
    const com = !!hvAnnId();            // comments: a game's moves (not a puzzle's)
    if(!S || !node || !node.parent || (node.main && !com && !S.std)) return;
    const root = node.main ? null : hvLineRoot(node);
    const pane = document.getElementById('hv-pane-moves');
    const el = hvEl('div', 'hv-pop');
    el.id = 'hv-var-pop';
    el.setAttribute('role', 'menu');
    el.setAttribute('aria-label', node.main ? 'Move options' : 'Line options');
    const add = (label, fn, cls)=>{
      const b = hvEl('button', 'hv-pop-item'+(cls ? ' '+cls : ''), label);
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.addEventListener('click', (e)=>{ e.stopPropagation(); hvMenuClose(); fn(); });
      el.appendChild(b);
    };
    const kept = !node.calc;            // a Capture Calculator move (scratch): only Go to, Find games and Delete
    if(com && kept) hvBadgeRow(el, node, opener);      // a game's move, main line or side line: your badge on it
    if(com && !node.main && kept) hvHlRow(el, root, opener);        // a side line: its highlight (2026-11-04)
    if(com && kept && hvClampOk(node)) hvClampRow(el, node);        // a move of the game, either side's: its CLAMP letters
    if(com && kept && hvTacOk(node)) hvTacRow(el, node);            // any move of the game: a tactic it allowed (2026-11-03)
    if(com && kept && dzOnNode(node)) el.appendChild(hvEl('div', 'dz-menu', 'Larry-Duet\u2019s. Changing it makes it yours.'));
    if(!node.main) add('Go to this line', ()=>{ hvGoNode(node); hvRevealBoard(); }, 'hv-pop-go');
    if(com && kept){
      add(node.comment ? 'Edit comment' : 'Add a comment', ()=> hvComEdit(node), 'hv-pop-com');
      // beside it: the comment a golden rule (a move without one: the box opens, its switch on)
      const row = hvEl('div', 'hv-pop-comrow'), gb = hvEl('button', 'hv-pop-gold', 'Golden rule');
      gb.type = 'button';
      gb.setAttribute('role', 'menuitemcheckbox');
      gb.setAttribute('aria-checked', hvGoldCom(node) ? 'true' : 'false');
      gb.setAttribute('aria-label', node.comment ? 'The comment is a golden rule' : 'Write a golden rule');
      gb.title = node.comment ? (hvGoldCom(node) ? 'This comment is a golden rule: tap to make it an ordinary one' : 'Make this comment a golden rule')+' (H)' : 'Write a golden rule on this move (H)';
      gb.addEventListener('click', (e)=>{ e.stopPropagation(); hvMenuClose(); if(node.comment) hvGoldSet(node, !hvGoldCom(node), opener); else hvComEdit(node, true); });
      row.appendChild(el.lastChild);
      row.appendChild(gb);
      el.appendChild(row);
      if(node.comment) add('Delete comment', ()=> hvComSet(node, ''), 'hv-pop-com-del');
    }
    // your games that reach this very position (Game History's Positions, Find a position), or its pawns wherever
    // the pieces are (Pawn structures' own search); a position without pawns has no pawn structure
    if(S.std) add('Find games with this position', ()=> ghpFrom(node.fen, S.flipped, 'find'), 'hv-pop-findpos');
    if(S.std && /[pP]/.test(String(node.fen || '').split(' ')[0])) add('Find games with this pawn structure', ()=> ghpFrom(node.fen, S.flipped, 'structures'), 'hv-pop-findpawns');
    // Play it out: this position against Stockfish (not while one is being played)
    if(S.std && !pxPlaying() && !hvTerminal(node) && !(hrJob && hrJob.S===S) && !hvCalcOn()) add('Play it out from here', ()=> pxFromBoard(node), 'hv-pop-px');
    if(!node.main){
      if(typeof nbInsertLine==='function' && !hvNotesOff() && kept) add('Add this line to notes', ()=>{ try{ nbInsertLine(root); }catch(e){} }, 'hv-pop-notes');
      if(!root.parent.main && root.parent.children[0]!==root && kept) add('Promote this line', ()=> hvPromote(root), 'hv-pop-promote');
      add(node===root ? 'Delete this line' : 'Delete from this move', ()=> hvDeleteFrom(node), 'hv-pop-delete');
    } else {
      // a game move: the side lines that branch here (in its place, or in place of the next move) can be deleted from it too,
      // each by its first move ("Delete the line 13...Qe8"), so a line is never only reachable through its own row
      const alts = [...new Set(node.parent.children.concat(node.children).filter(c=> !c.main))];
      alts.slice(0, 4).forEach(c=> add('Delete the line '+hvNodeLabel(c), ()=> hvDeleteFrom(c), 'hv-pop-delete-alt'));
    }
    pane.appendChild(el);
    // its width as it opened, kept: the Badge and CLAMP rows' names (the one under the pointer) changing never narrows it,
    // which moved the discs out from under the pointer between its arrival and its click
    el.style.boxSizing = 'border-box';
    el.style.width = Math.ceil(el.getBoundingClientRect().width)+'px';
    const pr = pane.getBoundingClientRect();
    let left = x - pr.left + pane.scrollLeft;
    left = Math.max(4, Math.min(left, pane.clientWidth - el.offsetWidth - 4));
    // below the press; where it doesn't fit on screen, above its move (the move stays in sight). Nothing
    // scrolls: a list moved under a still pointer, or under the finger of the press and hold that opened
    // the menu, puts an item there for its next click or its lift. Room on neither side: the roomier
    // one, the menu scrolling inside.
    const vt = Math.max(pr.top, 0) + 4, vb = Math.min(pr.bottom, innerHeight) - 4;
    const ar = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
    const up = (ar && ar.top <= y && y - ar.top < 48 ? ar.top : y) - 4;
    const h = el.offsetHeight, below = vb - (y + 4), above = up - vt;
    let top = y + 4;
    if(h > below){
      if(above > below) top = up - Math.min(h, above);
      if(h > Math.max(above, below)){ el.style.maxHeight = Math.floor(Math.max(above, below))+'px'; el.style.overflowY = 'auto'; }
    }
    el.style.left = left+'px';
    el.style.top = (top - pr.top + pane.scrollTop)+'px';
    // a click counts from a press that began in the menu, or from a key (Enter, Space) or a screen
    // reader (no pointer): never the lift of the press and hold that opened it
    let down = false;
    el.addEventListener('pointerdown', ()=>{ down = true; }, true);
    el.addEventListener('click', (e)=>{
      if(down || !(e.pointerType!==undefined ? e.pointerType : e.detail)) return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    const outside = (e)=>{ if(!el.contains(e.target)) hvMenuClose(); };
    hvMenu = { el, node, opener, outside };
    setTimeout(()=>{ if(hvMenu && hvMenu.el===el) document.addEventListener('pointerdown', outside, true); }, 0);
    el.addEventListener('keydown', (e)=>{
      const items = [...el.querySelectorAll('.hv-pop-item, .hv-clamp-whob, .hv-clamp-outb')].filter(x=> x.getClientRects().length), picks = [...el.querySelectorAll('.hv-bdg-pick, .hv-bdg-word, .hv-clamp-pick, .hv-hl-pick')];
      const a = document.activeElement, gold = !!a && a.classList.contains('hv-pop-gold'), i = items.indexOf(gold ? a.previousSibling : a), p = picks.indexOf(a);
      // the badge grid (HV_BDG_COLS a row) and the CLAMP row come before the items: Left/Right along its own
      // grid, Up/Down a row at a time and on into the items (in the same column coming back: the checked
      // badge's, else the first)
      if((p >= 0 || (a && a.matches && a.matches('.hv-clamp-whob, .hv-clamp-outb'))) && (e.key==='ArrowLeft' || e.key==='ArrowRight')){
        e.preventDefault(); e.stopPropagation();
        const own = [...a.parentNode.children], q = own.indexOf(a);
        own[(q + (e.key==='ArrowRight' ? 1 : -1) + own.length) % own.length].focus();
      } else if((e.key==='ArrowLeft' || e.key==='ArrowRight') && a && a.parentNode && a.parentNode.className==='hv-pop-comrow'){          // the comment and its Golden rule are one row
        e.preventDefault(); e.stopPropagation();
        a.parentNode.querySelector(gold ? '.hv-pop-com' : '.hv-pop-gold').focus();
      } else if(e.key==='ArrowDown' || e.key==='ArrowUp'){
        e.preventDefault(); e.stopPropagation();
        // the pick rows as they show, each grid by its own columns (the highlights are six a row since 2026-11-12)
        const R = [];
        [...new Set(picks.map(b=> b.parentNode))].forEach(g=>{
          const kids = [...g.children].filter(x=> picks.indexOf(x) >= 0), w = Math.max(1, getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length);
          for(let j = 0; j < kids.length; j += w) R.push(kids.slice(j, j + w));
        });
        const rows = R.length, n = rows + items.length, pr = R.findIndex(r=> r.indexOf(a) >= 0);
        const on = picks.find(b=> b.getAttribute('aria-checked')==='true' && !b.matches('.hv-bdg-word')), onR = on ? R.find(r=> r.indexOf(on) >= 0) : null;
        const col = pr >= 0 && R[pr].length > 1 ? R[pr].indexOf(a) : onR ? onR.indexOf(on) : 0;      // (the Golden rule bar is a row of its own: no column)
        const at = pr >= 0 ? pr : (i >= 0 ? rows + i : (e.key==='ArrowDown' ? n - 1 : rows));
        const to = (at + (e.key==='ArrowDown' ? 1 : -1) + n) % n;
        (to < rows ? R[to][Math.min(col, R[to].length - 1)] : items[to - rows]).focus();
      }
      else if(e.key==='Tab'){ hvMenuClose(); }
      else if((e.key==='m' || e.key==='M') && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName)){ e.preventDefault(); e.stopPropagation(); hvMenuClose(true); }      // M opened it
      else if((e.key==='t' || e.key==='T') && !e.ctrlKey && !e.metaKey && !e.altKey){          // the Tactic row's key: this menu's move
        const add = el.querySelector('.tx-add');
        if(add){ e.preventDefault(); e.stopPropagation(); add.click(); }
      }
      else if((e.key==='h' || e.key==='H') && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName)){          // Golden rule: this menu's move
        const gb = el.querySelector('.hv-pop-gold');
        if(gb){ e.preventDefault(); e.stopPropagation(); gb.click(); }
      }
    });
    const first = el.querySelector('.hv-pop-item:not(.hv-clamp-sq):not(.tx-has):not(.tx-add):not(.tx-none)') || el.querySelector('.hv-pop-item') || el.querySelector('.hv-bdg-pick');
    if(first) try{ first.focus({ preventScroll:true }); }catch(e){}
  }
  function hvMenuKey(){
    const S = HV_STATE, n = S && S.cur;
    if(pxPlaying()) return;
    if(!n || !n.parent || (n.main && !hvAnnId() && !S.std)){ hvSay('Step to a move first.'); return; }
    const a = document.activeElement, opener = a && a!==document.body ? a : null;
    if(!hvPaneShown('moves') && (hvTabbed() ? hvTabOn('moves') : hvPrefs.cards.tabs)) hvSetTab('moves');          // (for now: the tab you keep stays yours)
    if(!hvPaneShown('moves')){ hvSay('Moves isn\u2019t shown here'); return; }
    const cell = document.querySelector('#hv-movelist .mv-san[data-node="'+n.id+'"]');
    if(!cell) return;
    cell.scrollIntoView({ block:'nearest' });
    const r = cell.getBoundingClientRect();
    hvMenuOpen(n, cell, r.left, r.bottom, opener);
  }
  // ---- your badge on a move: the move menu's Badge row (chess.com's ten) ----
  const HV_BDG_COLS = 5;
  function hvBadgeRow(el, node, opener){
    const own = hvOwnBadge(node), eng = hvBadgeFor(node), off = !own && !!node.noBadge;
    const wrap = hvEl('div', 'hv-bdg');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Badge');
    const head = hvEl('div', 'hv-bdg-head');
    head.appendChild(hvEl('span', 'hv-pop-head', 'Badge'));
    // the badge under the pointer or the keyboard's focus by name; else yours, else the engine's
    const name = hvEl('span', 'hv-bdg-name');
    name.setAttribute('aria-hidden', 'true');
    const rest = own ? 'Yours: '+own.short : off ? (eng ? 'Taken off: '+eng.short : 'No badge') : (eng ? 'Engine: '+eng.short : '');
    name.textContent = rest;
    head.appendChild(name);
    wrap.appendChild(head);
    const grid = hvEl('div', 'hv-bdg-grid');
    HR_BADGES.forEach(b=>{
      const on = !!own && own.id===b.id;
      const btn = hvEl('button', 'hv-bdg-pick'+(on ? ' is-on' : ''));
      btn.type = 'button';
      btn.dataset.bdg = b.id;
      btn.setAttribute('role', 'menuitemradio');
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.setAttribute('aria-label', b.label);
      const disc = hvEl('span', 'hv-badge hv-badge-'+b.id, b.symbol);
      disc.setAttribute('aria-hidden', 'true');
      disc.style.background = b.color;
      btn.appendChild(disc);
      const say = ()=>{ name.textContent = b.label; };
      btn._say = b.label;
      btn.addEventListener('pointerenter', say);
      btn.addEventListener('focus', say);
      btn.addEventListener('pointerleave', ()=>{ const f = document.activeElement; name.textContent = f && wrap.contains(f) ? f._say || rest : rest; });
      btn.addEventListener('blur', ()=>{ name.textContent = rest; });
      btn.addEventListener('click', (e)=>{       // (the lift of the menu's own press and hold never gets here: hvMenuOpen)
        e.stopPropagation();
        hvMenuClose();
        hvBadgeSet(node, on || (off && eng && eng.id===b.id) ? '' : b.id, opener);      // the review's own again: back on
      });
      grid.appendChild(btn);
    });
    wrap.appendChild(grid);
    // a move the review gives a badge (2026-11-24): No badge takes it off (hidden here, still counted in the review's
    // numbers); Use the review's puts it back. One of the twelve is always the chosen one. Yours on a move without one is
    // taken off as before, by picking it again.
    if(eng || off){
      const words = hvEl('div', 'hv-bdg-words');
      const word = (key, label, aria, on, id)=>{
        const w = hvEl('button', 'hv-bdg-word'+(on ? ' is-on' : ''), label);
        w.type = 'button';
        w.dataset.word = key;
        w.setAttribute('role', 'menuitemradio');
        w.setAttribute('aria-checked', on ? 'true' : 'false');
        w.setAttribute('aria-label', aria);
        w.addEventListener('click', (e)=>{ e.stopPropagation(); hvMenuClose(); hvBadgeSet(node, id, opener); });
        words.appendChild(w);
      };
      word('none', 'No badge', 'No badge on this move', off, '-');
      word('review', 'Use the review\u2019s', eng ? 'Use the review\u2019s badge: '+eng.label : 'Use the review\u2019s badge', !own && !off, '');
      wrap.appendChild(words);
    }
    el.appendChild(wrap);
    el.appendChild(hvEl('div', 'hv-pop-sep'));
  }
  // Your badge on a move ('' takes it off: the review's shows again; '-': no badge at all, a move of the game only): the
  // move list, the board, the cards and the record follow at once.
  function hvBadgeSet(node, id, opener){
    const S = HV_STATE, none = id==='-', was = hvOwnBadge(node);
    if(!S || !node || !node.parent || !S.nodes.has(node.id) || !hvAnnId() || (id && !none && !HR_BY_ID[id]) || (none && (!node.main || !(node.noBadge || hvBadgeFor(node))))) return;
    if(none ? !node.badge && node.noBadge : (node.badge || '')===(id || '') && !node.noBadge) return;
    const before = hvAnnText(false).length, b0 = node.badge, n0 = node.noBadge;
    if(id && !none) node.badge = id; else delete node.badge;
    if(none) node.noBadge = true; else delete node.noBadge;
    if(!hvAnnRoom(before)){ if(b0) node.badge = b0; else delete node.badge; if(n0) node.noBadge = n0; else delete node.noBadge; hvAnnNo(); return; }
    if(node===S.cur) hvRenderBoard();
    hvRenderMoveList();
    // a line's menu button gets the keyboard back (the list was drawn again)
    if(opener && opener.classList && opener.classList.contains('hv-var-menu')){
      const nb = document.querySelector('#hv-movelist .hv-var-menu[data-node="'+opener.dataset.node+'"]');
      if(nb) try{ nb.focus({ preventScroll:true }); }catch(e){}
    }
    const rv = hvBadgeFor(node);
    hvSay(hvNodeLabel(node)+': '+(none ? 'no badge' : id ? HR_BY_ID[id].label+' (your badge)' : was ? 'your badge taken off' : rv ? 'the review\u2019s badge, '+rv.label : 'the review\u2019s badge'));
    hvAnnSave();                 // kept at once, like a comment
    // the comment card again, from the record just saved: its ?? facts read your badges there (bfMarks), and the board above was drawn
    // before the save (a ?? of yours taken off left its facts on the card: the Larry-Duet review, 2026-11-26)
    if(node===S.cur && HV_STATE===S) try{ hvComCard(); }catch(e){}
  }
  // A side line's highlight (2026-11-04, the user: alternate moves "stand out a little more along with" their comments; "the
  // main moves have a floating panel, the alternates have highlights"): the move menu's row on any move of the line, kept on
  // the line's first move as h:[[ref, code]] in the game's record.
  const HV_HL = [{ c:'y', name:'Yellow' }, { c:'g', name:'Neon green' }, { c:'b', name:'Blue' }, { c:'p', name:'Purple' }, { c:'w', name:'White' }, { c:'r', name:'Red' }, { c:'d', name:'Golden rule' }];      // purple (2026-11-10): lines you worried about; white 2026-11-11; red 2026-11-12 (a blunder that should have cost you)
  const HV_GOLD = 'd';          // Golden rule (2026-11-24): in the record's own g, never in h (gnGoldList)
  function hvHlOf(n){ return !n || n.main ? '' : n.goldLine ? HV_GOLD : hvHlInk(n); }          // a golden line keeps the color it had under the gold (the user's colors mean something): gold off, it shows again
  function hvHlInk(n){ return n.hl && n.hl!==HV_GOLD && HV_HL.some(h=> h.c===n.hl) ? n.hl : ''; }
  function hvHlClass(n){ const c = hvHlOf(n); return c ? ' hv-hl hv-hl-'+c : ''; }
  // The pen (the user, 2026-11-04): people go straight to the side, and going fast they drift low, then correct high. So one
  // straight stroke per line of text: a little high or low by turns, a little off level, ending a little early or late, never
  // past the pane's edge. Seeded by the line's own text, so its strokes are the same every time the list is drawn.
  function hvHlDraw(){
    const list = document.getElementById('hv-movelist');
    if(!list) return;
    list.querySelectorAll('.hv-hl-st').forEach(s=> s.remove());
    list.querySelectorAll('.hv-hl-ink, .hv-nest.hv-hl, .hv-gold-ink, .hv-silver-ink').forEach(el=>{
      const silver = el.classList.contains('hv-silver-ink'), own = silver || el.classList.contains('hv-gold-ink'), line = el.closest('.hv-hl');
      if(own && !silver && line && line.classList.contains('hv-hl-'+HV_GOLD)) return;          // a golden comment in a golden line: the line's strokes are its own
      const host = el.closest('.hv-var-line, .hv-com-text');
      if(!host) return;
      const box = host.getBoundingClientRect(), code = silver ? ['', 's'] : own ? ['', HV_GOLD] : /\bhv-hl-([a-z])\b/.exec(line.className);
      if(!code || (code[1]!=='s' && !HV_HL.some(x=> x.c===code[1]))) return;      // any color HV_HL lists (purple's strokes were once missing from a list kept here), and silver
      let h = 7;
      for(let i = 0; i < el.textContent.length; i++) h = (h*31 + el.textContent.charCodeAt(i)) >>> 0;
      const rnd = ()=>{ h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h/4294967296; };
      const first = rnd() < .5 ? -1 : 1;
      [...el.getClientRects()].forEach((r, i)=>{
        if(r.width < 1) return;
        const high = (i % 2 ? -first : first)*(.6 + rnd()*1.4), rise = (rnd() - .5)*3, ht = r.height - 1 + rnd()*1.5;
        const x0 = Math.max(-3, r.left - box.left + rnd()*6 - 4), x1 = Math.min(box.width, r.right - box.left + rnd()*6 + 1), wd = x1 - x0;
        // the chisel tip: both ends slanted the same way, a little differently each time; the top and bottom edges not quite level
        let a = 2 + rnd()*4, c = 2 + rnd()*4;
        const t1 = rnd()*1.4, t2 = rnd()*1.4;
        if(code[1]===HV_GOLD || code[1]==='s'){ const pad = own ? 5 : 6; a = Math.max(0, Math.min(a, r.left - box.left + pad - x0 - 1.5)); c = Math.max(0, Math.min(c, x1 - (r.right - box.left - pad) - 1.5)); }          // the slanted ends clear of the words
        const s = hvEl('span', 'hv-hl-st hv-hl-'+code[1]);
        s.style.cssText = 'left:'+x0.toFixed(1)+'px;top:'+(r.top - box.top + high + (r.height - ht)/2).toFixed(1)+'px;width:'+wd.toFixed(1)+'px;height:'+ht.toFixed(1)+'px;transform:rotate('+Math.atan2(rise, wd).toFixed(4)+'rad)'
          +';clip-path:polygon('+a.toFixed(1)+'px 0, 100% '+t1.toFixed(1)+'px, calc(100% - '+c.toFixed(1)+'px) 100%, 0 calc(100% - '+t2.toFixed(1)+'px))';
        if(code[1]===HV_GOLD || code[1]==='s') s.style.setProperty('--gx', Math.round(wd*(.18 + rnd()*.6))+'px');          // where its streak of light falls
        host.appendChild(s);
      });
    });
  }
