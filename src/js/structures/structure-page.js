  /* ---- the library and a structure's page (2026-11-24): the 40 cards (PS_CARDS) as the app shows them. A card is written
     once, for role a = White; m = 1 shows it with the colors reversed (psText, psMirrorSquare, psMirrorFen). The page's
     board is the structure's pawns, or its typical position, with an arrow for each candidate break (green: role a's, blue:
     role b's, as the review's arrows look) and a ring on each key square. Nothing is fetched; a model game is a link. ---- */
  var PS_LB = null;                // a card's id -> the card
  var PS_UI = { sig:'', cur:null, ps:null, mode:'pawns', brk:-1, flip:false, back:null, rv:null, lib:'', libPs:null, all:false, more:null, cnt:'', io:null };
  var PS_PREF_KEY = 'wavyChessPrepPawnPage', PS_PREF = null;       // this viewer's, on this device: { s:{ section: 1 open | 0 closed }, f: the library's chip, v r l: Your structures' view, rank, level }
  var PS_FAM = ['Caro-Kann', 'Jobava London', 'Slav', "Queen's pawn", "Queen's Gambit", 'Catalan', 'Indian defenses', 'Benoni and Benko', 'Dutch', 'English',
    'French', 'Scandinavian', 'Sicilian', 'Open games', 'Spanish', 'Pirc and Modern'];      // the library's chips
  var PS_OPEN = { plans:1 };       // the page's sections open until you say otherwise
  function psLib(id){
    if(!PS_LB){ PS_LB = Object.create(null); PS_CARDS.cards.forEach(c=>{ PS_LB[c.id] = c; }); }
    return PS_LB[id] || null;
  }
  function psPref(){
    if(PS_PREF) return PS_PREF;
    PS_PREF = { s:{}, f:'' };
    try{
      const p = JSON.parse(localStorage.getItem(PS_PREF_KEY) || 'null');
      if(p && p.s && typeof p.s==='object') Object.keys(p.s).forEach(k=>{ if(p.s[k]===1 || p.s[k]===0) PS_PREF.s[k] = p.s[k]; });
      if(p && PS_FAM.indexOf(p.f) >= 0) PS_PREF.f = p.f;
      if(p && (p.v==='o' || p.v==='s')) PS_PREF.v = p.v;
      if(p && PSN_RANKS.indexOf(p.r) >= 0) PS_PREF.r = p.r;
      if(p && (p.l==='o' || p.l==='c')) PS_PREF.l = p.l;
      // pl (2026-12-01): Plans' pick, per card: { s: the side shown, a, b: the plan picked on each side (0-based) }
      if(p && p.pl && typeof p.pl==='object') Object.keys(p.pl).forEach(k=>{
        const x = p.pl[k], n = (v)=> Number.isInteger(v) && v >= 0 && v < 9 ? v : 0;
        if(psIdOk(k) && x && typeof x==='object' && (x.s==='a' || x.s==='b')){ PS_PREF.pl = PS_PREF.pl || {}; PS_PREF.pl[k] = { s:x.s, a:n(x.a), b:n(x.b) }; }
      });
    }catch(e){}
    return PS_PREF;
  }
  function psPrefSave(){ try{ localStorage.setItem(PS_PREF_KEY, JSON.stringify(Object.assign({}, psPref()))); }catch(e){} }
  function psSay(t, m, fen){ return psText(t, m, fen).replace(/'/g, '\u2019'); }                 // a card text, the app's own apostrophe
  function psColor(role, m){ return (role==='a')!==!!m ? 'White' : 'Black'; }                      // who has a role
  function psRoleIs(id, role, m){ const r = psCard(id); return r ? psSay(r.roles[role].label, m) : ''; }      // "the minority attack"
  function psAt(sq, m){ return m ? psMirrorSquare(sq) : sq; }
  // "d-pawn", "half-open", "b4-b5": the line never breaks inside one (the text stays as it is, such a word gets a span)
  function psTie(root){
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = [];
    for(let t = w.nextNode(); t; t = w.nextNode()) if(t.data.indexOf('-') > 0 && t.parentNode.className!=='gh-ps-w') L.push(t);
    L.forEach(t=>{
      const fr = ghEl('span', 'ps-tied');              // (one span for it all: in a flex button the words would each be an item)
      t.data.split(/([ \n]+)/).forEach(x=>{ if(x) fr.appendChild(x.indexOf('-') > 0 && x.length <= 18 ? ghEl('span', 'gh-ps-w', x) : document.createTextNode(x)); });
      t.parentNode.replaceChild(fr, t);
    });
  }
  // ---- the page's words on its board (2026-12-06, the user: "anything ... I want to be able to click it and it to be shown on the
  // board, highlighted ... especially for my younger students"): every square (b4), pawn (the b-pawn), pawn move (...f6,
  // c3-c4, b5-b4, cxd4), piece move (Nd3: its square), file (the c-file) and chain (c3-d4) in the page's own explanations is
  // a button that marks it on the page's board, in the Sequential profile's colors by the order things are first mentioned
  // in their paragraph (1 green, 2 yellow, 3 blue, 4 red ...; the same thing again keeps its color). A press adds to that
  // paragraph's picture (again: off), a press in another paragraph starts a new one; while anything is pressed the board
  // shows only that, its usual arrows come back after. Automatic: a new structure's text written the same way (squares
  // a1-h8, "the b-pawn", "...e5", "c3-c4", "the c-file", "Nd3") gets its buttons with no other work.
  const PS_RCODES = ['G', 'Y', 'B', 'R', 'O', 'P', 'K', 'L', 'N', 'X', 'W'];
  const PS_RNAME = { G:'green', Y:'yellow', B:'blue', R:'red', O:'orange', P:'purple', K:'pink', L:'light blue', N:'brown', X:'black', W:'white' };
  const PS_RX = /(\.\.\.)?([NBRQK])?([a-h1-8])?(x)?([a-h][1-8])(?:-([a-h][1-8]))?(?![A-Za-z0-9])|\b([a-h])-pawns?\b|\b([a-h])-files?\b/g;
  // the paragraphs that explain this board (not the move orders of other positions: where it comes from, look-alikes, games);
  // a plan's card too, its Check first / Right when / Wrong when lines with it, on every plan (plDraw links each one it draws)
  const PS_RUNITS = '.ps-what, .ps-ul > li, .ps-two .ps-p, .ps-sec-x > .ps-p, .ps-dt > .ps-p, .pl-ul > li';
  function psRefsOn(){ return !!(PS_UI.refs && PS_UI.refs.on.size); }
  // what a match marks on the board shown (fen): squares [s], an arrow {f, t}, or null (nothing to show: no link)
  function psRefOf(m, fen, col){
    const at = (s)=> psPieceAt(fen, s), sq = (f, r)=> (r >= 1 && r <= 8) ? f+r : '';
    if(m[7]){        // the b-pawn: that side's pawns on the file (both sides' when the words don't say whose)
      const L = []; for(let r = 1; r <= 8; r++){ const p = at(m[7]+r); if((p==='P' && col!=='b') || (p==='p' && col!=='w')) L.push(m[7]+r); }
      return L.length ? { k:'pw:'+m[7]+':'+(col || ''), s:L } : null;
    }
    if(m[8]){ const L = []; for(let r = 1; r <= 8; r++) L.push(m[8]+r); return { k:'fl:'+m[8], s:L }; }
    const t = m[5], dots = !!m[1], piece = m[2], from = m[3], cap = !!m[4];
    if(m[6]){        // c3-c4, b5-b4: a pawn move (one file); c3-d4, a1-h8: two squares (a chain, a diagonal)
      return t.charAt(0)===m[6].charAt(0) ? { k:'mv:'+t+m[6], f:t, t:m[6] } : { k:'pr:'+t+m[6], s:[t, m[6]] };
    }
    if(piece) return { k:'sq:'+t, s:[t] };           // Nd3, ...Bd6: where the piece goes
    const black = dots || (!from && !cap ? false : col==='b');
    if(dots || cap){                                   // ...f6, ...e5, cxd4, ...cxd4: the pawn that moves, when the board shows it
      const f = cap && from ? from : t.charAt(0), rk = Number(t.charAt(1)), dir = black ? 1 : -1;
      for(let k = 1; k <= (cap || rk!==(black ? 5 : 4) ? 1 : 2); k++){          // (two squares: only from its first rank)
        const s = sq(f, rk + dir*k); if(!s) break;
        const p = at(s);
        if(p===(black ? 'p' : 'P')) return { k:'mv:'+s+t, f:s, t };
        if(p) break;
      }
    }
    return { k:'sq:'+t, s:[t] };
  }
  // the side the words are about: the last White or Black before it in its sentence, else its column's side
  function psRefSide(txt, col){
    const sen = txt.slice(Math.max(txt.lastIndexOf('. '), txt.lastIndexOf('; ')) + 1), w = sen.lastIndexOf('White'), b = sen.lastIndexOf('Black');
    return w < 0 && b < 0 ? col : w > b ? 'w' : 'b';
  }
  // the same in a plan's card (own: that plan's side): the last White, Black, or my / your / you (the plan's side) in its part of
  // the sentence, else the plan's side; "the c-pawns" with nobody named: both sides'
  function psRefOwn(txt, word, own){
    const L = txt.split(/[.?;,] /).pop().match(/(White|Black|\b([Mm]y|[Mm]ine|[Yy]ours?|[Yy]ou))\b/g), w = L ? L[L.length - 1] : '';
    return w==='White' ? 'w' : w==='Black' ? 'b' : !w && /[Tt]he $/.test(txt) && /s$/.test(word) ? null : own;
  }
  function psRefsLink(root){
    const X = PS_UI.cur;
    if(!X || !root) return 0;
    const fen = PS_UI.mode!=='pos' ? ghbPawnFen(X.fen) : X.fen;
    let n = 0;
    root.querySelectorAll(PS_RUNITS).forEach(u=>{
      if(u.closest('#ps-x-from, #ps-x-confused, #ps-x-games, .ps-src, .ps-hint') || u.querySelector('.ps-ref')) return;
      const cl = u.closest('.ps-col'), sw = cl && cl.querySelector('.ps-sw'), role = sw ? (sw.classList.contains('is-a') ? 'a' : 'b') : '';
      const ucol = role ? (psColor(role, X.m)==='White' ? 'w' : 'b') : null;
      const px = u.closest('.pl-dw') && PS_UI.pl && PS_UI.pl.X, own = px ? (psColor(px.role, px.m)==='White' ? 'w' : 'b') : '';
      const codes = new Map(), w = document.createTreeWalker(u, NodeFilter.SHOW_TEXT), T = [];
      let before = '';
      for(let t = w.nextNode(); t; t = w.nextNode()) if(!t.parentNode.closest('a, button')) T.push(t);
      T.forEach(t=>{
        const txt = t.data, fr = document.createDocumentFragment();
        let last = 0, any = false;
        PS_RX.lastIndex = 0;
        for(let m = PS_RX.exec(txt); m; m = PS_RX.exec(txt)){
          const say = before + txt.slice(0, m.index), pre = say.slice(-1);
          if(/[A-Za-z]/.test(pre) || (/[0-9]/.test(pre) && !m[1])) continue;          // (34...b4: a move after its number)
          const R = psRefOf(m, fen, m[7] && own ? psRefOwn(say, m[0], own) : /\d\.\w\S* $/.test(say) ? 'b' : psRefSide(say, ucol));          // (36.Bd2 bxc3: the second one is Black's)
          if(!R) continue;
          if(!codes.has(R.k)) codes.set(R.k, PS_RCODES[codes.size % PS_RCODES.length]);
          const c = codes.get(R.k), b = psBtn('ps-ref', m[0]);
          b.dataset.rk = R.k; b.dataset.rc = c;
          if(R.s) b.dataset.rs = R.s.join(','); else { b.dataset.rf = R.f; b.dataset.rt = R.t; }
          b.style.setProperty('--rc', NB_CODES[c]);
          b.setAttribute('aria-pressed', 'false');
          b.setAttribute('aria-label', 'Show '+m[0]+' on the board ('+PS_RNAME[c]+')');
          fr.appendChild(document.createTextNode(txt.slice(last, m.index)));
          fr.appendChild(b);
          last = m.index + m[0].length; any = true; n++;
        }
        before += txt;
        if(!any) return;
        fr.appendChild(document.createTextNode(txt.slice(last)));
        t.parentNode.replaceChild(fr, t);
      });
      if(codes.size) u.dataset.ru = '1';
    });
    return n;
  }
  // a press: that thing on the board (again: off); another paragraph's starts afresh
  function psRefPress(b){
    const u = b.closest('[data-ru]');
    if(!u) return;
    if(PS_UI.refs && PS_UI.refs.unit!==u) psRefsClear(false);
    if(!PS_UI.refs) PS_UI.refs = { unit:u, on:new Map() };
    const k = b.dataset.rk, on = PS_UI.refs.on;
    if(on.has(k)) on.delete(k);
    else on.set(k, b.dataset.rs ? { s:b.dataset.rs.split(','), c:b.dataset.rc } : { f:b.dataset.rf, t:b.dataset.rt, c:b.dataset.rc });
    u.querySelectorAll('.ps-ref').forEach(x=> x.setAttribute('aria-pressed', on.has(x.dataset.rk) ? 'true' : 'false'));
    if(!on.size) PS_UI.refs = null;
    if(PS_UI.brk >= 0 && on.size){ PS_UI.brk = -1; psDetail(); }        // (a pressed break gives way)
    psBoard();
    const bd = document.getElementById('ps-board'), r = bd && bd.getBoundingClientRect();
    if(r && (r.bottom < 0 || r.top > window.innerHeight)) bd.scrollIntoView({ block:'nearest', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function psRefsClear(draw){
    if(PS_UI.refs) PS_UI.refs.unit.querySelectorAll('.ps-ref[aria-pressed="true"]').forEach(x=> x.setAttribute('aria-pressed', 'false'));
    PS_UI.refs = null;
    if(draw) psBoard();
  }
  // ---- your own arrows on the board (2026-12-06, the user: "I can just draw arrows on the board itself, even if it's just for
  // calculation or demonstration or visualization"): right-click and drag (any time), or press Draw and drag with a finger
  // or the mouse (an iPad; or the app's Click to draw setting); right-click or tap a square to mark it; the same again takes
  // it off. The Sequential colors in the order you draw (1st green, 2nd yellow ...), over whatever the board shows. Kept
  // through Flip and Pawns only / Typical position; Clear, or another structure, takes them off. Nothing is saved.
  function psDrawMarks(){
    const D = PS_UI.draw || [], a = [], q = [];
    D.forEach((d, i)=>{ const c = PS_RCODES[i % PS_RCODES.length]; if(d.s) q.push({ s:d.s, c }); else a.push({ f:d.f, t:d.t, c }); });
    return { a, q };
  }
  function psSqAt(bd, x, y){
    const g = bd.querySelector('.nb-board');
    if(!g) return '';
    const r = g.getBoundingClientRect();
    if(x < r.left || y < r.top || x >= r.right || y >= r.bottom) return '';
    const col = Math.floor((x - r.left) / r.width * 8), row = Math.floor((y - r.top) / r.height * 8), flip = psBottom()==='black';
    return 'abcdefgh'.charAt(flip ? 7 - col : col) + (flip ? row + 1 : 8 - row);
  }
  // the arrow (or square) on its way, in the color it will take
  function psDrawGhost(bd, f, t){
    const w = bd.querySelector('.nb-board-wrap');
    let svg = bd.querySelector('.ps-ghost');
    if(!f){ if(svg) svg.remove(); return; }
    if(!w) return;
    if(!svg){ svg = document.createElementNS(ARROW_SVG_NS, 'svg'); svg.setAttribute('class', 'nb-board-svg ps-ghost'); svg.setAttribute('viewBox', '0 0 8 8'); svg.setAttribute('aria-hidden', 'true'); w.appendChild(svg); }
    svg.textContent = '';
    const flip = psBottom()==='black', at = (s)=>{ const c = 'abcdefgh'.indexOf(s.charAt(0)), r = Number(s.charAt(1)) - 1; return { x:(flip ? 7 - c : c) + 0.5, y:(flip ? r : 7 - r) + 0.5, r, c }; };
    const col = NB_CODES[PS_RCODES[(PS_UI.draw || []).length % PS_RCODES.length]], A = at(f);
    if(f===t){
      const e = document.createElementNS(ARROW_SVG_NS, 'rect');
      [['x', A.x - 0.46], ['y', A.y - 0.46], ['width', 0.92], ['height', 0.92], ['fill', 'none'], ['stroke', col], ['stroke-width', '.08'], ['opacity', '.8']].forEach(k=> e.setAttribute(k[0], k[1]));
      svg.appendChild(e);
      return;
    }
    const Z = at(t), sh = annoArrowShape(A.x, A.y, Z.x, Z.y, Z.r - A.r, Z.c - A.c, 1);
    if(sh){ const g = annoArrowG(sh, col, { shaft:ARROW_SHAFT, halo:null, op:0.5, units:true }); svg.appendChild(g); }
  }
  function psDrawToggle(f, t){
    const D = PS_UI.draw || (PS_UI.draw = []);
    const i = D.findIndex(d=> f===t ? d.s===f : d.f===f && d.t===t);
    if(i >= 0) D.splice(i, 1); else D.push(f===t ? { s:f } : { f, t });
    psBoard();
  }
  function psDrawClear(){ PS_UI.draw = []; psBoard(); const p = document.getElementById('ps-pen'); if(p) p.focus(); }
  function psPen(on){
    PS_UI.pen = !!on;
    const b = document.getElementById('ps-pen'), bd = document.getElementById('ps-board');
    if(b) b.setAttribute('aria-pressed', PS_UI.pen ? 'true' : 'false');
    if(bd) bd.classList.toggle('is-pen', PS_UI.pen || hvCdSet());
  }
  function psDrawWire(bd){
    let from = '', pid = null;
    bd.classList.toggle('is-pen', !!PS_UI.pen || hvCdSet());
    bd.addEventListener('contextmenu', e=> e.preventDefault());
    bd.addEventListener('pointerdown', e=>{
      const left = e.button===0, right = e.button===2;
      if(!(right || (left && (PS_UI.pen || hvCdSet())))) return;
      const s = psSqAt(bd, e.clientX, e.clientY);
      if(!s) return;
      from = s; pid = e.pointerId;
      e.preventDefault();
      try{ bd.setPointerCapture(pid); }catch(err){}
      psDrawGhost(bd, s, s);
    });
    bd.addEventListener('pointermove', e=>{ if(e.pointerId!==pid || !from) return; psDrawGhost(bd, from, psSqAt(bd, e.clientX, e.clientY) || from); });
    const end = (e)=>{
      if(e.pointerId!==pid || !from) return;
      const f = from, t = psSqAt(bd, e.clientX, e.clientY);
      from = ''; pid = null; psDrawGhost(bd, null);
      if(e.type==='pointercancel' || !t) return;
      psDrawToggle(f, t);
    };
    bd.addEventListener('pointerup', end);
    bd.addEventListener('pointercancel', end);
  }
  // the color key, pinned to the foot of the Info box on a structure's page whatever the box explains (the user 2026-12-06: "always
  // pinned to the bottom" of the Info box, "the same way you have the color coding, the legend"); built once, by the Info box
  function psRefKey(){
    const f = document.createDocumentFragment(), b = ghEl('div', 'ib-key-b');
    f.appendChild(ghEl('p', 'ib-key-k', 'Color key'));
    b.appendChild(ghEl('p', '', 'Tap an underlined square, pawn or move to see it on the board. Colors go in order within each paragraph:'));
    const row = ghEl('p', 'ib-key-row');
    ['1st', '2nd', '3rd', '4th', '5th'].forEach((o, i)=>{
      const c = PS_RCODES[i], x = ghEl('span', ''), sw = ghEl('i', '');
      sw.style.setProperty('--rc', NB_CODES[c]); sw.setAttribute('aria-hidden', 'true');
      x.append(sw, document.createTextNode(o+' '+PS_RNAME[c]+(i < 4 ? ',' : '.')));
      row.appendChild(x);
      if(i < 4) row.appendChild(document.createTextNode(' '));
    });
    b.appendChild(row);
    b.appendChild(ghEl('p', '', 'Tap it again to take it off; the board\u2019s own arrows come back.'));
    const d = ghEl('p', ''); d.append(ghEl('b', '', 'Draw your own:'), document.createTextNode(' right-click and drag for an arrow, or right-click a square to mark it. With Draw on, a finger or the mouse does the same. Yours use the colors above, in the order you draw. Clear removes them.'));
    b.appendChild(d);
    f.appendChild(b);
    return f;
  }
  function psBtn(cls, text){ const b = ghEl('button', cls, text); b.type = 'button'; return b; }
  // the games still coming in (chess.com asked to wait a moment: they come after it), so a count would be too low
  function psCcMore(){ return ghCcBusy() || (ghCcUp() && ccState()==='waiting' && !ccProgress().quiet && !ccFinal()); }
  function psLoading(){ return GH_UI.site==='chesscom' ? psCcMore() : (GH_STATE.loading || ghFilling() || (ghMixed() && psCcMore())); }
  // nothing is coming any more, yet games are missing (a page or a month that couldn't be read, older Lichess games not
  // loaded): the words say "the N games loaded so far", and nothing says a structure isn't in your games
  function psPart(){
    const li = GH_UI.site!=='chesscom' && !!getLichessToken() && GH_STATE.games.length > 0 && !GH_STATE.exhausted;
    return li || ((GH_UI.site==='chesscom' || ghMixed()) && ghCcUp() && !!ccUser() && ccState()!=='ready' && !ccFinal());
  }
  // how many of your games have each structure, or null while that isn't known (games loading, or still being read)
  function psCounts(){
    const A = psAll();
    if(!A.n || !A.ready || psLoading()) return null;
    const n = Object.create(null);
    A.list.forEach(x=>{ const had = new Set(); x.s.forEach(y=>{ if(!had.has(y.id)){ had.add(y.id); n[y.id] = (n[y.id] || 0) + 1; } }); });
    return n;
  }
  // the small boards, drawn as they come near the screen (each once; a new piece set empties them first)
  function psFill(root){
    const fill = (bd)=>{
      if(bd.firstChild || !bd.dataset.fen) return;
      try{ const x = nbMiniBoard({ fen:bd.dataset.fen, flip:false, arrows:[], squares:[], label:'', ply:null, line:null, extra:[] }); x.removeAttribute('role'); x.removeAttribute('aria-label'); bd.appendChild(x); }catch(e){}
    };
    const list = Array.from(root.querySelectorAll('.ps-card-bd')).filter(b=> !b.firstChild);
    if(!('IntersectionObserver' in window)){ list.forEach(fill); return; }
    if(!PS_UI.io){
      const cb = (ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ PS_UI.io.unobserve(en.target); fill(en.target); } }); };
      try{ PS_UI.io = new IntersectionObserver(cb, { root:document, rootMargin:'400px 0px' }); }catch(e){ PS_UI.io = new IntersectionObserver(cb, { rootMargin:'400px 0px' }); }
    }
    list.forEach(bd=> PS_UI.io.observe(bd));
  }
  // el at the top of the screen, clear of the corner buttons; sel: what the keyboard goes to
  function psShow(el, sel){
    if(!el || el.closest('[hidden]')) return;
    el.style.setProperty('--ps-top', gaTopPad(el)+'px');          // (its scroll-margin-top; a page that frames this one can ask for more)
    try{ el.scrollIntoView({ block:'start' }); }catch(e){}
    const f = sel ? document.querySelector(sel) : null;
    if(!f) return;
    if(f.tabIndex < 0) f.tabIndex = -1;
    try{ f.focus({ preventScroll:true }); }catch(e){}
  }
  // ---- the library: chips by opening, the Caro-Kann's, the Jobava London's and the Slav's structures first; built once, then only what changed is touched ----
  function psLibBuild(box){
    const row = (id, label, L)=>{
      const r = ghEl('div', 'toggle-row ghv-chips ps-fams');
      r.id = id; r.setAttribute('role', 'group'); r.setAttribute('aria-label', label);
      L.forEach(f=>{
        const b = psBtn('toggle', f || 'All');
        b.dataset.f = f;
        b.appendChild(ghEl('span', 'ghv-chip-n', String(f ? PS_CARDS.cards.filter(c=> c.f.indexOf(f) >= 0).length : PS_CARDS.cards.length)));
        r.appendChild(b);
      });
      return r;
    };
    const one = row('ps-fams', 'Structures by opening', [''].concat(PS_FAM.slice(0, 3))), two = row('ps-fams2', 'Structures by other openings', PS_FAM.slice(3));
    const mo = psBtn('btn-link ps-lk', 'Other openings');
    mo.id = 'ps-fams-b'; mo.setAttribute('aria-controls', 'ps-fams2');
    one.appendChild(mo);
    const grid = ghEl('div', 'ps-grid');
    grid.id = 'ps-grid';
    const put = (L, title)=>{
      const h = ghEl('h3', 'ps-gh', title);
      grid.appendChild(h);
      L.forEach(c=>{
        const r = psCard(c.id), b = psBtn('ps-card');
        b.dataset.id = c.id; b.dataset.fid = 'ps-card-'+c.id;
        const bd = ghEl('span', 'ps-card-bd');
        bd.dataset.fen = ghbPawnFen(c.fen); bd.setAttribute('aria-hidden', 'true');
        const t = ghEl('span', 'ps-card-t');
        t.appendChild(ghEl('span', 'ps-card-n', r.name));
        if(trOn(c.id) && !trRl()) t.appendChild(ghEl('span', 'ps-tag ps-trt', 'Train it'));
        if(r.aka.length) t.appendChild(ghEl('span', 'ps-card-aka', 'Also called '+(r.aka.length > 3 ? r.aka.slice(0, 3).concat('and '+(r.aka.length - 3)+' more') : r.aka).join(', ')));      // (its page has them all)
        psTie(t);
        t.appendChild(ghEl('span', 'ps-card-c', ''));
        b.appendChild(bd); b.appendChild(t);
        grid.appendChild(b);
      });
    };
    put(PS_CARDS.cards.filter(c=> c.y.length), 'Caro-Kann, Jobava London and Slav');
    put(PS_CARDS.cards.filter(c=> !c.y.length), 'Other structures');
    const all = psBtn('btn btn-ghost ps-all', '');
    all.id = 'ps-all'; all.setAttribute('aria-controls', 'ps-grid');
    box.textContent = '';
    [one, two, grid, all].forEach(e=> box.appendChild(e));
    PS_UI.lib = ''; PS_UI.cnt = '';
  }
  // which cards show: the chip's (all of them), or in All the first few until you ask for every one
  function psLibShow(box){
    const f = psPref().f, few = window.matchMedia && matchMedia('(max-width:640px)').matches ? 8 : 10, lim = f || PS_UI.all ? 99 : few;
    const more = PS_UI.more==null ? PS_FAM.indexOf(f) > 2 : PS_UI.more, sig = [f, lim, few, more ? 1 : 0].join('|');
    if(PS_UI.lib===sig) return;
    PS_UI.lib = sig;
    box.querySelectorAll('.ps-fams .toggle').forEach(b=>{ const on = b.dataset.f===f; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const mo = document.getElementById('ps-fams-b');
    mo.setAttribute('aria-expanded', more ? 'true' : 'false');
    document.getElementById('ps-fams2').hidden = !more;
    let n = 0, h = null, any = false;
    const close = ()=>{ if(h) h.hidden = !!f || !any; };
    Array.from(document.getElementById('ps-grid').children).forEach(el=>{
      if(el.tagName==='H3'){ close(); h = el; any = false; return; }
      const on = (!f || psLib(el.dataset.id).f.indexOf(f) >= 0) && n < lim;
      if(on){ n++; any = true; }
      if(el.hidden===on) el.hidden = !on;
    });
    close();
    const all = document.getElementById('ps-all'), N = PS_CARDS.cards.length;
    all.hidden = !!f || N <= few;
    all.textContent = PS_UI.all ? 'Show fewer' : 'Show all '+N;
    all.setAttribute('aria-expanded', PS_UI.all ? 'true' : 'false');
  }
  function psLibrary(){
    const box = document.getElementById('ps-lib-body');
    if(!box.firstChild) psLibBuild(box);
    psLibShow(box);
    if(PS_UI.libPs!==PIECE_SVG){ PS_UI.libPs = PIECE_SVG; box.querySelectorAll('.ps-card-bd').forEach(b=>{ b.textContent = ''; }); }
    const C = psCounts(), part = !!C && psPart(), sig = C ? (part ? 'p' : '')+PS_CARDS.cards.map(c=> C[c.id] || 0).join('.') : '';
    if(PS_UI.cnt!==sig){
      PS_UI.cnt = sig;
      box.querySelectorAll('.ps-card').forEach(b=>{
        const n = C ? C[b.dataset.id] || 0 : -1, t = n < 0 || (!n && part) ? '' : n ? 'In '+n.toLocaleString('en-US')+' of '+(part ? 'the games loaded so far' : 'your games') : 'Not in your games yet', el = b.querySelector('.ps-card-c');
        if(el.textContent!==t) el.textContent = t;
        el.classList.toggle('is-none', n===0 && !part);
      });
    }
    psFill(box);
  }
  // ---- a structure's page ----
  function psBottom(){ return ((GH_UI.pc==='black')!==PS_UI.flip) ? 'black' : 'white'; }        // the side at the bottom of its board
  function psPage(){
    const body = document.getElementById('ps-page-body'), id = GH_UI.pcard, r = psCard(id), c = r ? psLib(id) : null;
    const m = c && r.mirror && GH_UI.pm ? 1 : 0, sig = id+'|'+m+'|'+(GH_UI.pc || '');
    if(PS_UI.sig!==sig || !body.firstChild){
      if(!PS_UI.sig || !PS_UI.cur || PS_UI.cur.id!==id){ PS_UI.brk = -1; PS_UI.flip = false; }        // (the same structure with the colors reversed keeps its pressed break)
      PS_UI.sig = sig;
      psPageBuild(body, r, c, m);
    }
    else if(c && PS_UI.ps!==PIECE_SVG) psBoard();
  }
  // a section that opens and closes (a real button in its heading); what you left open stays open on every structure's page
  function psSec(box, key, title, n, fill){
    const P = psPref(), open = key in P.s ? !!P.s[key] : !!PS_OPEN[key];
    const s = ghEl('section', 'ps-sec'), h = ghEl('h3', 'ps-sec-h'), b = psBtn('ps-fold'), x = ghEl('div', 'ps-sec-x');
    b.id = 'ps-f-'+key; b.dataset.sec = key; b.dataset.fid = 'ps-f-'+key;
    b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.setAttribute('aria-controls', 'ps-x-'+key);
    b.appendChild(ghEl('span', 'ga-fold-i'));
    b.appendChild(ghEl('span', '', title));
    if(n) b.appendChild(ghEl('span', 'ps-n', String(n)));
    h.appendChild(b);
    x.id = 'ps-x-'+key; x.hidden = !open;
    fill(x);
    s.appendChild(h); s.appendChild(x);
    box.appendChild(s);
  }
  // White's and Black's columns (the side that has role a first; yours first when the page came from a game of yours)
  function psSides(m){ return GH_UI.pc && psColor('a', m).toLowerCase()!==GH_UI.pc ? ['b', 'a'] : ['a', 'b']; }
  function psWho(id, role, m, cls){
    const h = ghEl('div', 'ps-who'+(cls ? ' '+cls : '')), col = psColor(role, m);
    const i = ghEl('i', 'ps-sw is-'+role); i.setAttribute('aria-hidden', 'true');
    h.appendChild(i);
    h.appendChild(ghEl('b', '', col+(GH_UI.pc===col.toLowerCase() ? ' (you)' : '')));
    h.appendChild(ghEl('span', '', psRoleIs(id, role, m)));
    return h;
  }
  function psPageBuild(body, r, c, m){
    body.textContent = '';
    PS_UI.cur = null; PS_UI.pl = null;
    const head = ghEl('div', 'ps-head');
    body.appendChild(head);
    if(!c){
      const h = ghEl('h2', 'ps-name', 'No structure by that name'); h.id = 'ps-name';
      head.appendChild(h);
      head.appendChild(ghEl('p', 'ps-p', 'Press All pawn structures, above, to see every one.'));
      return;
    }
    const fen = m ? psMirrorFen(c.fen) : c.fen, id = c.id, sides = psSides(m);
    const B = c.b.map(b=> ({ role:b[0], from:psAt(b[1], m), via:b[2] ? psAt(b[2], m) : '', to:psAt(b[3], m), name:psBreakName(b[0], b[2] || b[1], b[3], m, fen), color:psColor(b[0], m), t:b.slice(4).map(t=> psSay(t, m, c.fen)) }));
    PS_UI.cur = { id, r, c, m, fen, B };
    // its name
    const eye = ghEl('div', 'ps-eye');
    eye.appendChild(ghEl('span', 'ghg-eyebrow ghg-eyebrow-plain', 'Pawn structure'));
    if(m && !r.sym) eye.appendChild(ghEl('span', 'ps-tag', 'Colors reversed'));
    head.appendChild(eye);
    const h2 = ghEl('h2', 'ps-name', r.name); h2.id = 'ps-name';
    head.appendChild(h2);
    const akaM = r.akaM || [], akaA = r.aka.filter(a=> akaM.indexOf(a) < 0);
    const aka = m && akaM.length ? akaM : akaA, rest = m && akaM.length ? akaA : akaM;
    const at = (aka.length ? 'Also called '+aka.join(', ') : '')+(rest.length ? (aka.length ? '; with colors reversed, ' : 'Also called, with colors reversed, ')+rest.join(', ') : '');
    if(at) head.appendChild(ghEl('p', 'ps-aka', at+'.'));
    const tm = psBtn('btn-link ps-lk ps-tomine', 'How you play it');          // (psnPage adds how many; "Your games in this structure" until 2026-12-01)
    tm.id = 'ps-tomine'; tm.dataset.fid = 'ps-tomine';
    if(trOn(id) && !trRl()){            // Train it (2026-12-20): its link beside, on the same line
      const row = ghEl('div', 'ps-tos'), dot = ghEl('span', 'ps-tos-sep', ' \u00b7 '), tt = psBtn('btn-link ps-lk ps-totrain', 'Train it');
      tt.id = 'ps-totrain'; tt.dataset.fid = 'ps-totrain'; dot.setAttribute('aria-hidden', 'true');
      row.appendChild(tm); row.appendChild(dot); row.appendChild(tt);
      head.appendChild(row);
    }
    else head.appendChild(tm);
    // the board and its controls, under them the rest of its column | what it is, the breaks (a phone: the board, the breaks, then that rest)
    const top = ghEl('div', 'ps-top'), L = ghEl('div', 'ps-bcol'), R = ghEl('div', 'ps-brk'), low = ghEl('div', 'ps-low');
    top.appendChild(L); top.appendChild(R); top.appendChild(low);
    body.appendChild(top);
    const bd = ghEl('div', 'ps-board'); bd.id = 'ps-board';
    PS_UI.draw = [];
    psDrawWire(bd);              // your own arrows (2026-12-06)
    L.appendChild(bd);
    const ctl = ghEl('div', 'ps-ctl'), mode = ghEl('div', 'toggle-row ghv-chips');
    mode.setAttribute('role', 'group'); mode.setAttribute('aria-label', 'What the board shows');
    [['pawns', 'Pawns only'], ['pos', 'Typical position']].forEach(x=>{ const b = psBtn('toggle', x[1]); b.dataset.mode = x[0]; b.dataset.fid = 'ps-mode-'+x[0]; mode.appendChild(b); });
    ctl.appendChild(mode);
    const fl = psBtn('btn btn-ghost ps-flip', 'Flip'); fl.id = 'ps-flip'; fl.dataset.fid = 'ps-flip'; fl.setAttribute('aria-label', 'Flip the board');
    const pen = psBtn('btn btn-ghost ps-pen', 'Draw'); pen.id = 'ps-pen'; pen.dataset.fid = 'ps-pen';
    pen.setAttribute('aria-pressed', PS_UI.pen ? 'true' : 'false'); pen.setAttribute('aria-label', 'Draw arrows on the board with a finger or the mouse');
    pen.addEventListener('click', ()=> psPen(!PS_UI.pen));
    const clr = psBtn('btn btn-ghost ps-clr', 'Clear'); clr.id = 'ps-clr'; clr.dataset.fid = 'ps-clr'; clr.hidden = true; clr.setAttribute('aria-label', 'Clear your arrows');
    clr.addEventListener('click', psDrawClear);
    ctl.appendChild(fl);
    L.appendChild(ctl);
    const drw = ghEl('div', 'ps-drw'); drw.appendChild(pen); drw.appendChild(clr);          // (your arrows: a row of their own under the board's)
    L.appendChild(drw);
    if(r.mirror && !r.sym){
      const o = ghEl('div', 'toggle-row ghv-chips ps-ori'); o.id = 'ps-ori';
      o.setAttribute('role', 'group'); o.setAttribute('aria-label', 'Which color has which side');
      [0, 1].forEach(k=>{
        const b = psBtn('toggle'+(k===m ? ' active' : ''), psColor('a', k)+' has '+psRoleIs(id, 'a', k));
        b.dataset.m = String(k); b.dataset.fid = 'ps-ori-'+k; b.setAttribute('aria-pressed', k===m ? 'true' : 'false');
        o.appendChild(b);
      });
      low.appendChild(o);
    }
    if(c.k.length){
      const k = ghEl('div', 'ps-keys');
      k.appendChild(ghEl('div', 'ps-k', 'Key squares'));
      const ul = ghEl('ul', 'ps-marks');
      c.k.forEach(x=>{
        const li = ghEl('li', ''), i = ghEl('i', 'ps-sw is-ring is-'+x[1]);
        i.setAttribute('aria-hidden', 'true');
        li.appendChild(i);
        const s = ghEl('span', '');
        s.appendChild(ghEl('b', '', psAt(x[0], m)));
        s.appendChild(document.createTextNode(' '+psSay(x[2], m, c.fen)));
        li.appendChild(s);
        ul.appendChild(li);
      });
      k.appendChild(ul);
      low.appendChild(k);
    }
    const px = ghEl('div', 'ps-px');
    if(c.n) px.appendChild(ghEl('p', 'ps-p ps-px-n', psSay(c.n, m, c.fen)));
    const pr = ghEl('div', 'ps-px-r');
    pr.appendChild(ghEl('span', 'ps-px-l', 'Play it out as'));
    ['White', 'Black'].forEach(w=>{
      const b = psBtn('btn btn-ghost ps-px-b', w);
      b.id = 'ps-px-'+w.toLowerCase(); b.dataset.px = w.toLowerCase(); b.dataset.fid = b.id;
      b.setAttribute('aria-label', 'Play it out as '+w); b.title = 'From the typical position, against Stockfish on this device. Nothing is saved.';
      pr.appendChild(b);
    });
    px.appendChild(pr);
    low.appendChild(px);
    R.appendChild(ghEl('p', 'ps-what ps-p', psSay(c.w, m, c.fen)));
    if(B.length){
      const h = ghEl('h3', 'ps-bh', 'Candidate pawn breaks');
      R.appendChild(h);
      sides.forEach(role=>{
        const mine = B.map((b, i)=> [b, i]).filter(x=> x[0].role===role);
        if(!mine.length) return;
        const g = ghEl('div', 'ps-side');
        g.setAttribute('role', 'group'); g.setAttribute('aria-label', psColor(role, m)+'\u2019s breaks');
        g.appendChild(psWho(id, role, m));
        const row = ghEl('div', 'toggle-row ghv-chips ps-chips');
        mine.forEach(x=>{
          const b = psBtn('toggle ps-chip is-'+role, x[0].name);
          b.dataset.i = String(x[1]); b.dataset.fid = 'ps-chip-'+x[1];
          b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-controls', 'ps-dt');
          b.setAttribute('aria-label', x[0].color+'\u2019s break '+x[0].name);
          row.appendChild(b);
        });
        g.appendChild(row);
        R.appendChild(g);
      });
      const dt = ghEl('div', 'ps-dt'); dt.id = 'ps-dt'; dt.setAttribute('aria-live', 'polite');
      R.appendChild(dt);
    } else R.appendChild(ghEl('p', 'ps-p ps-nobrk', 'No pawn breaks here: pieces and open files decide.'));
    // the rest, in sections that open and close
    const S = ghEl('div', 'ps-secs');
    body.appendChild(S);
    const two = (x, fill)=>{ const g = ghEl('div', 'ps-two'); sides.forEach(role=>{ const col = ghEl('div', 'ps-col'); col.appendChild(psWho(id, role, m)); fill(col, role); g.appendChild(col); }); x.appendChild(g); };
    // researched plans (PS_PLANS, 2026-12-01) take the place of "What each side wants"; every other card keeps it as it is
    const PL = plOf(id);
    if(PL) psSec(S, 'plans', 'Plans', 0, x=> psPlans(x, id, plM(id, m), PL));
    else psSec(S, 'plans', 'What each side wants', 0, x=> two(x, (col, role)=>{
      const ul = ghEl('ul', 'ps-ul');
      c.p[role].forEach(p=>{ const li = ghEl('li', ''); li.appendChild(ghEl('b', '', psSay(p[0], m, c.fen)+'.')); li.appendChild(document.createTextNode(' '+psSay(p[1], m, c.fen))); ul.appendChild(li); });
      col.appendChild(ul);
    }));
    psSec(S, 'pieces', 'Good and bad pieces', 0, x=> two(x, (col, role)=> col.appendChild(ghEl('p', 'ps-p', psSay(c.c[role], m, c.fen)))));
    if(c.t.length) psSec(S, 'tactics', 'Tactics', c.t.length, x=>{ const ul = ghEl('ul', 'ps-ul'); c.t.forEach(t=> ul.appendChild(ghEl('li', '', psSay(t, m, c.fen)))); x.appendChild(ul); });
    psSec(S, 'endgame', 'Endgame', 0, x=> x.appendChild(ghEl('p', 'ps-p', psSay(c.e, m, c.fen))));
    // the Caro-Kann's, the Jobava London's and the Slav's lines first, then the lines that reach it the way round it is shown
    const O = c.o.slice().sort((p, q)=> q[4] - p[4] || (p[2]===m ? 0 : 1) - (q[2]===m ? 0 : 1));
    psSec(S, 'from', 'Where it comes from', O.length, x=>{
      const ul = ghEl('ul', 'ps-ul ps-from');
      O.forEach(o=>{
        const li = ghEl('li', ''), h = ghEl('div', 'ps-from-h');
        h.appendChild(ghEl('b', '', o[0]));
        if(o[2]) h.appendChild(ghEl('span', 'ps-tag', 'Colors reversed'));
        li.appendChild(h);
        li.appendChild(ghEl('div', 'ps-moves', o[1]));
        if(o[3]) li.appendChild(ghEl('p', 'ps-p', psSay(o[3], 0)));
        ul.appendChild(li);
      });
      x.appendChild(ul);
    });
    // (with the colors reversed, a structure that only exists one way round is no near miss)
    // y[2]: the pointer is written for that structure with the colors reversed (from the page as it is written), and opens it so
    const X = c.x.filter(y=>{ const t = psCard(y[0]); return t && (!((m ? 1 : 0) ^ (y[2] ? 1 : 0)) || t.mirror || t.sym); });
    if(X.length) psSec(S, 'confused', 'Easily confused with', X.length, x=>{
      const ul = ghEl('ul', 'ps-ul');
      X.forEach(y=>{
        const li = ghEl('li', ''), b = psBtn('btn-link ps-lk ps-cf', psName(y[0]));
        b.dataset.id = y[0]; b.dataset.fid = 'ps-cf-'+y[0]; b.dataset.r = y[2] ? '1' : '';
        li.appendChild(b);
        li.appendChild(ghEl('p', 'ps-p', psSay(y[1], m, c.fen)));
        ul.appendChild(li);
      });
      x.appendChild(ul);
    });
    if(c.g.length) psSec(S, 'games', 'Model games', c.g.length, x=>{
      const ul = ghEl('ul', 'ps-ul ps-gms');
      c.g.forEach((g, i)=>{
        const li = ghEl('li', ''), h = ghEl('div', 'ps-from-h');
        h.appendChild(ghEl('b', '', g[0]+' vs '+g[1]));
        h.appendChild(ghEl('span', '', g[2]+', '+g[3]+' \u00b7 '+(g[4]==='1/2-1/2' ? '\u00bd-\u00bd' : g[4])));
        if(g[7]) h.appendChild(ghEl('span', 'ps-tag', 'Colors reversed'));
        li.appendChild(h);
        li.appendChild(ghEl('p', 'ps-p', psSay(g[9], 0)));
        const ft = ghEl('div', 'ps-gm-f');
        ft.appendChild(ghEl('span', '', 'The structure appears on move '+Math.ceil(g[6]/2)+(g[8] ? ' \u00b7 key move '+Math.ceil(g[8]/2)+' ('+(g[8] % 2 ? 'White' : 'Black')+')' : '')));
        const a = ghEl('a', 'btn-link ps-lk', 'Open on Lichess');
        a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dataset.g = String(i);
        a.setAttribute('aria-label', 'Open '+g[0]+' vs '+g[1]+' on Lichess, in a new tab');
        ft.appendChild(a);
        li.appendChild(ft);
        ul.appendChild(li);
      });
      x.appendChild(ul);
    });
    // (the line's words live here, not in PS_PLANS' psrc: the plans' build scripts keep writing the old wording, 2026-12-11 plain words)
    body.appendChild(ghEl('p', 'ps-src', PL ? 'Model games: from the Lichess masters database'+(plOnline(PL) ? ' and lichess.org games between players rated 2300+' : '')+'. Plans: checked by Stockfish 18. Other sections: general ideas, not checked by an engine.' : 'Model games: from the Lichess masters database. Breaks and plans: general ideas, not checked by an engine.'));
    psTie(body);
    const mine = ghEl('div', 'ps-mine'); mine.id = 'ps-mine'; mine.hidden = true;        // your games in this structure, last (psnPage fills it)
    body.appendChild(mine);
    PS_UI.refs = null;
    psBoard();
    psDetail();
    psRefsLink(body);           // the squares, pawns and moves in the words: buttons on the board (2026-12-06)
  }
  // a model game's page on Lichess (the explorer's own link to a master game), from the side that plays what the board's
  // bottom side plays here, at its key move
  function psGameLink(g, m){
    const role = (psBottom()==='white')!==!!m ? 'a' : 'b';
    return 'https://lichess.org/import/master/'+g[5]+'/'+psColor(role, g[7]).toLowerCase()+'#'+(g[8] || g[6]);
  }
  // the board: drawn again for the pawns or the typical position, the other side at the bottom, a new piece set
  function psBoard(){
    const X = PS_UI.cur, box = document.getElementById('ps-board');
    if(!X || !box) return;
    PS_UI.ps = PIECE_SVG;
    const pawns = PS_UI.mode!=='pos', flip = psBottom()==='black', f = pawns ? ghbPawnFen(X.fen) : X.fen;
    const RF = psRefsOn() ? [...PS_UI.refs.on.values()] : null;          // (pressed in the words: only that, 2026-12-06)
    const A0 = RF ? RF.filter(x=> x.f).map(x=> ({ f:x.f, t:x.t, c:x.c })) : X.B.map(b=> ({ f:b.from, t:b.to, c:b.role==='a' ? 'G' : 'B' })), DM = psDrawMarks();
    const bd = nbMiniBoard({ fen:f, flip, arrows:A0.concat(DM.a),
      squares:(RF ? RF.filter(x=> x.s).flatMap(x=> x.s.map(s=> ({ s, c:x.c }))) : X.c.k.map(k=> ({ s:psAt(k[0], X.m), c:NB_CODES[k[1]==='a' ? 'G' : 'B'], o:true }))).concat(DM.q), label:'', ply:null, line:null, extra:[] });
    // the squares' names along the edges
    Array.from(bd.querySelector('.nb-board').children).forEach((sq, i)=>{
      const row = i >> 3, col = i & 7;
      if(col===0) sq.appendChild(ghEl('span', 'ghp-coord r', String(flip ? row + 1 : 8 - row)));
      if(row===7) sq.appendChild(ghEl('span', 'ghp-coord f', 'abcdefgh'.charAt(flip ? 7 - col : col)));
    });
    Array.from(bd.querySelectorAll('.nb-board-svg > g')).forEach((g, i)=>{ if(i < A0.length) g.dataset.b = String(i); else g.dataset.d = '1'; });      // (yours after: never a break's)
    { const clr = document.getElementById('ps-clr'); if(clr) clr.hidden = !(PS_UI.draw || []).length; }
    const pw = { P:[], p:[] };
    for(let i = 0; i < 64; i++){ const s = 'abcdefgh'.charAt(i % 8)+(Math.floor(i/8) + 1), p = psPieceAt(f, s); if(pw[p]) pw[p].push(s); }
    bd.setAttribute('aria-label', (pawns ? 'The pawns of ' : 'A typical position of ')+psThe(X.id)+', '+(flip ? 'Black' : 'White')+' at the bottom. White pawns '+pw.P.join(', ')+'; Black pawns '+pw.p.join(', ')+'.'
      +(X.B.length ? ' Arrows for the breaks '+X.B.map(b=> b.name).join(', ')+'.' : ''));
    box.textContent = '';
    box.appendChild(bd);
    document.querySelectorAll('#ps-page-body .ps-ctl .toggle').forEach(b=>{ const on = (b.dataset.mode==='pos')===!pawns; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    document.querySelectorAll('#ps-page-body a[data-g]').forEach(a=>{ a.href = psGameLink(X.c.g[Number(a.dataset.g)], X.m); });
    psLight();
  }
  // the pressed break's arrow alone, or every one
  function psLight(){
    document.querySelectorAll('#ps-board .nb-board-svg > g').forEach(g=>{ const off = !psRefsOn() && PS_UI.brk >= 0 && g.dataset.b!=null && Number(g.dataset.b)!==PS_UI.brk; g.style.display = off ? 'none' : ''; });
    document.querySelectorAll('#ps-page-body .ps-chip').forEach(b=>{ const on = Number(b.dataset.i)===PS_UI.brk; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  // what the pressed break changes, what it needs first, what goes wrong too early, the answer
  function psDetail(){
    const X = PS_UI.cur, box = document.getElementById('ps-dt');
    if(!X || !box) return;
    const b = X.B[PS_UI.brk];
    box.className = 'ps-dt'+(b ? ' is-'+b.role : '');
    box.textContent = '';
    if(!b){ box.appendChild(ghEl('p', 'ps-p ps-hint', 'Press a break to see only its arrow and what it does.')); return; }
    const other = b.color==='White' ? 'Black' : 'White';
    const h = ghEl('h4', 'ps-dt-h', b.name);
    h.appendChild(ghEl('span', '', b.color+(b.via ? ', by way of '+b.via : '')));
    box.appendChild(h);
    box.appendChild(ghEl('p', 'ps-p', b.t[0]));
    [['Before executing the break', b.t[1]], ['If it comes too early', b.t[2]], ['How '+other+' answers', b.t[3]]].forEach(x=>{
      box.appendChild(ghEl('div', 'ps-k', x[0]));
      box.appendChild(ghEl('p', 'ps-p', x[1]));
    });
    psTie(box);
    psRefsLink(box);
  }
  function psPress(i){ if(psRefsOn()) psRefsClear(true); PS_UI.brk = PS_UI.brk===i ? -1 : i; psLight(); psDetail(); }
  // Play it out: the typical position against the built-in Stockfish (px*), as either color; never while a game of yours is on
  function psPlay(color, btn){
    const X = PS_UI.cur, was = btn.parentNode.querySelector('.px-note');
    if(!X) return;
    if(was) was.remove();
    if(olBusy()){ pxNote(btn, 'Finish your game first.'); return; }
    pxNote(btn, pxOpen({ fen:X.fen, color, title:X.r.name, meta:'A typical position of '+psThe(X.id), back:{ y:window.scrollY, sel:'#'+btn.id } }));
  }
  (function(){
    const body = document.getElementById('ps-page-body'), lib = document.getElementById('ps-lib-body');
    body.addEventListener('click', (e)=>{
      const b = e.target.closest('button'), X = PS_UI.cur;
      if(!b || !X) return;
      if(b.classList.contains('ps-chip')) psPress(Number(b.dataset.i));
      else if(b.classList.contains('ps-fold')){
        const x = document.getElementById('ps-x-'+b.dataset.sec), open = x.hidden;
        x.hidden = !open;
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
        psPref().s[b.dataset.sec] = open ? 1 : 0;
        psPrefSave();
      }
      else if(b.dataset.mode){ if(PS_UI.mode!==b.dataset.mode){ PS_UI.mode = b.dataset.mode; psBoard(); } }
      else if(b.id==='ps-flip'){ PS_UI.flip = !PS_UI.flip; psBoard(); }
      else if(b.dataset.m) psOpen(X.id, Number(b.dataset.m), { color:GH_UI.pc, stay:'#ps-ori .toggle[data-m="'+b.dataset.m+'"]' });
      else if(b.classList.contains('ps-cf')) psOpen(b.dataset.id, psCard(b.dataset.id).mirror && !!X.m!==!!b.dataset.r ? 1 : 0, { color:GH_UI.pc });
      else if(b.id==='ps-tomine') psShow(document.getElementById('ps-mine'), '#ps-mine-h');
      else if(b.id==='ps-totrain') psShow(document.getElementById('ps-train'), '#ps-train-h');
      else if(b.dataset.px) psPlay(b.dataset.px, b);
    });
    // Left and Right (Home, End) go along the breaks and press them; along the library's chips the same
    const keys = (e, sel, root, press)=>{
      const t = e.target.closest(sel);
      if(!t || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const L = Array.from(root.querySelectorAll(sel)).filter(x=> x.offsetParent), i = L.indexOf(t);
      const j = e.key==='ArrowRight' ? (i + 1) % L.length : e.key==='ArrowLeft' ? (i + L.length - 1) % L.length : e.key==='Home' ? 0 : e.key==='End' ? L.length - 1 : -1;
      if(j < 0) return;
      e.preventDefault();
      L[j].focus();
      press(L[j]);
    };
    body.addEventListener('keydown', (e)=> keys(e, '.ps-chip', body, b=>{ if(PS_UI.brk!==Number(b.dataset.i)) psPress(Number(b.dataset.i)); }));
    lib.addEventListener('keydown', (e)=> keys(e, '.ps-fams .toggle', lib, b=> b.click()));
    lib.addEventListener('click', (e)=>{
      const b = e.target.closest('button');
      if(!b) return;
      if(b.classList.contains('ps-card')) psOpen(b.dataset.id, 0, { fid:b.dataset.fid });
      else if(b.id==='ps-fams-b'){ PS_UI.more = b.getAttribute('aria-expanded')!=='true'; psLibShow(lib); }
      else if(b.id==='ps-all'){
        PS_UI.all = !PS_UI.all;
        psLibShow(lib);
        // the keyboard: on the first of the cards that just appeared
        const L = Array.from(lib.querySelectorAll('.ps-card')).filter(x=> !x.hidden), to = PS_UI.all ? L[window.matchMedia && matchMedia('(max-width:640px)').matches ? 8 : 10] : null;
        if(to) try{ to.focus({ preventScroll:true }); }catch(err){}
        else try{ b.scrollIntoView({ block:'nearest' }); }catch(err){}
      }
      else if(b.dataset.f!=null){ psPref().f = b.dataset.f; psPrefSave(); psLibShow(lib); }
    });
  })();
