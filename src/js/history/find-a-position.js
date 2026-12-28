  /* ---- Positions (ghp*): Game History's third tab (2026-11-23; a view of Games before). Set up a position on a
     board and find your games that reach it. Two sub-tabs share that one board (GH_UI.psub, ghpSub): Find a position
     looks for the exact position (every piece where it is); Pawn structures' own search (its third panel, "Find games
     by pawns") for its pawns only (a Carlsbad, an IQP, the Advance chain), every pawn on its square or up to two pawns
     different, closest first (GHP.pmode). With how those games went, so you can see the structures you play well and
     the ones you struggle in. GHP.mode is the search in force, worked out by ghpMode() from the two. Every game of the
     list (the site tab) is read once a session, a few at a time, into a small index: each ply's position as a hash
     and each new pawn structure as four 32-bit boards. ---- */
  var GHP = { board:Array(64).fill(''), tool:'move', sel:-1, flip:false, mode:'structure', pmode:'structure', color:'', q:null, res:null, built:false };
  var GHP_FEW = 5;                 // Find a position: with fewer games than this, the summary offers the board's pawn structure
  function ghpSub(){ return GH_UI.psub==='find' ? 'find' : 'structures'; }
  function ghpMode(){ return GHP.mode = (ghpSub()==='find' ? 'exact' : (GHP.pmode==='similar' ? 'similar' : 'structure')); }
  var GHP_IX = new Map(), ghpJobT = 0, ghpJobDrawn = 0;
  var GHP_CODES = { wP:1, wN:2, wB:3, wR:4, wQ:5, wK:6, bP:7, bN:8, bB:9, bR:10, bQ:11, bK:12 };
  var GHP_START = ['wR','wN','wB','wQ','wK','wB','wN','wR'].concat(Array(8).fill('wP'), Array(32).fill(''), Array(8).fill('bP'), ['bR','bN','bB','bQ','bK','bB','bN','bR']);
  var GHP_NAMES = { K:'king', Q:'queen', R:'rook', B:'bishop', N:'knight', P:'pawn' };
  function ghpHash(get){ let h = 0x811c9dc5|0; for(let i=0; i<64; i++){ h ^= get(i); h = Math.imul(h, 16777619); } return h|0; }
  function ghpPawns(get){
    let wl = 0, wh = 0, bl = 0, bh = 0;
    for(let i=0; i<64; i++){ const c = get(i); if(c===1){ if(i < 32) wl |= 1 << i; else wh |= 1 << (i-32); } else if(c===7){ if(i < 32) bl |= 1 << i; else bh |= 1 << (i-32); } }
    return [wl|0, wh|0, bl|0, bh|0];
  }
  function ghpPop(x){ x = x - ((x >>> 1) & 0x55555555); x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24; }
  // a game's index: { pl:Int32Array (ply -> position hash), pw:[[ply, white lo, white hi, black lo, black hi], ...] (each new pawn structure) }
  function ghpIndex(g){
    const mv = g.moves || '';
    let ix = GHP_IX.get(g.id);
    if(ix && ix.mv===mv) return ix;              // (a summary that became the whole game is read again)
    const pl = [], pw = [];
    if(ghIsStd(g) && !g.initialFen){
      let st = pzStartPosition();
      const add = (ply)=>{
        const B = st.board, get = (i)=>{ const p = B[i]; return p ? GHP_CODES[p.color+p.type.toUpperCase()] : 0; };
        pl.push(ghpHash(get));
        const w = ghpPawns(get), last = pw[pw.length-1];
        if(!last || last[1]!==w[0] || last[2]!==w[1] || last[3]!==w[2] || last[4]!==w[3]) pw.push([ply, w[0], w[1], w[2], w[3]]);
      };
      add(0);
      const toks = String(g.moves || '').trim() ? String(g.moves).trim().split(/\s+/).slice(0, 400) : [];
      for(let i=0; i<toks.length; i++){ const mv = rpSanToMove(st, toks[i]); if(!mv) break; st = pzApplyMoveRaw(st, mv); add(i+1); }
    }
    ix = { pl:Int32Array.from(pl), pw, mv };
    GHP_IX.set(g.id, ix);
    return ix;
  }
  // how many of one side's pawns differ: a pawn moved counts once, as does one missing or extra
  function ghpApart(al, ah, bl, bh){ return Math.max(ghpPop(al & ~bl) + ghpPop(ah & ~bh), ghpPop(bl & ~al) + ghpPop(bh & ~ah)); }
  // where a game first matches the query: { ply, d (pawns apart) } or null
  function ghpMatch(ix, q){
    if(q.mode==='exact'){ const i = ix.pl.indexOf(q.place); return i >= 0 ? { ply:i, d:0 } : null; }
    let best = null;
    for(const p of ix.pw){
      const d = ghpApart(p[1], p[2], q.pw[0], q.pw[1]) + ghpApart(p[3], p[4], q.pw[2], q.pw[3]);
      if(d===0) return { ply:p[0], d:0 };
      if(q.mode==='similar' && d <= 2 && (!best || d < best.d)) best = { ply:p[0], d };
    }
    return best;
  }
  // ---- the board you set up ----
  function ghpPlacement(){
    if(typeof GHP!=='object' || !GHP) return '8/8/8/8/8/8/8/8';     // a link written before this block ran
    const rows = [];
    for(let r=7; r>=0; r--){
      let row = '', e = 0;
      for(let c=0; c<8; c++){ const p = GHP.board[r*8+c]; if(!p){ e++; continue; } if(e){ row += e; e = 0; } row += p.charAt(0)==='w' ? p.charAt(1) : p.charAt(1).toLowerCase(); }
      rows.push(row + (e ? e : ''));
    }
    return rows.join('/');
  }
  function ghpLoadFen(f){
    if(typeof GHP!=='object' || !GHP) return false;
    const place = String(f || '').trim().split(/\s+/)[0];
    const rows = place.split('/');
    if(rows.length!==8) return false;
    const b = Array(64).fill('');
    for(let r=0; r<8; r++){
      let c = 0;
      for(const ch of rows[r]){
        if(/[1-8]/.test(ch)){ c += Number(ch); continue; }
        const t = ch.toUpperCase();
        if(!/[KQRBNP]/.test(t) || c > 7) return false;
        b[(7-r)*8 + c] = (ch===t ? 'w' : 'b')+t;
        c++;
      }
      if(c!==8) return false;
    }
    GHP.board = b; GHP.sel = -1;
    if(GHP.built) ghpDraw();
    return true;
  }
  function ghpPieceHtml(code){ const s = PIECE_SVG[code]; return s ? '<span class="piece-wrap">'+s+'</span>' : ''; }   // an app constant
  function ghpBuild(){
    if(GHP.built) return;
    GHP.built = true;
    const pal = document.getElementById('ghp-palette');
    const tools = [['move', 'Move'], 'wK', 'wQ', 'wR', 'wB', 'wN', 'wP', ['erase', 'Erase'], 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];
    tools.forEach(t=>{
      const b = ghEl('button', 'ghp-tool');
      b.type = 'button';
      if(Array.isArray(t)){ b.dataset.tool = t[0]; b.textContent = t[1]; b.setAttribute('aria-label', t[0]==='move' ? 'Move a piece' : 'Erase a piece'); }
      else { b.dataset.tool = t; b.setAttribute('aria-label', 'Place a '+(t.charAt(0)==='w' ? 'white' : 'black')+' '+GHP_NAMES[t.charAt(1)]); }
      pal.appendChild(b);
    });
    const bd = document.getElementById('ghp-board');
    for(let k=0; k<64; k++){
      const b = ghEl('button', 'sq');
      b.type = 'button';
      bd.appendChild(b);
    }
  }
  function ghpDraw(){
    ghpBuild();
    const pm = document.getElementById('ghp-px-msg');
    if(pm.textContent && pm.dataset.k!==pxSetupKey()) pm.textContent = '';      // Play it out's reason, about a board that's since changed
    const bd = document.getElementById('ghp-board');
    [...bd.children].forEach((el, k)=>{
      const row = Math.floor(k/8), col = k % 8;
      const r = GHP.flip ? row : 7 - row, c = GHP.flip ? 7 - col : col, i = r*8 + c, p = GHP.board[i];
      el.className = 'sq '+((r + c) % 2===0 ? 'dark' : 'light')+(GHP.sel===i ? ' ghp-sel' : '')+(p ? ' draggable' : '')
        +(el.classList.contains('dragging-from') ? ' dragging-from' : '')+(el.classList.contains('drag-over') ? ' drag-over' : '');     // a redraw mid-drag (a search ending) keeps the drag's look
      el.dataset.idx = i;
      const sig = p+'|'+(col===0 ? r : '')+'|'+(row===7 ? c : '');
      if(el.dataset.sig!==sig || el.dataset.set!==ghpSetKey()){
        el.innerHTML = ghpPieceHtml(p)
          +(col===0 ? '<span class="ghp-coord r">'+(r+1)+'</span>' : '')+(row===7 ? '<span class="ghp-coord f">'+'abcdefgh'.charAt(c)+'</span>' : '');
        el.dataset.sig = sig; el.dataset.set = ghpSetKey();
      }
      el.setAttribute('aria-label', idxToAlg(i)+', '+(p ? (p.charAt(0)==='w' ? 'white ' : 'black ')+GHP_NAMES[p.charAt(1)] : 'empty')+(GHP.sel===i ? ', picked up: choose a square to move it to' : ''));
    });
    document.querySelectorAll('#ghp-palette .ghp-tool').forEach(b=>{
      const t = b.dataset.tool;
      if(GHP_CODES[t] && b.dataset.set!==ghpSetKey()){ b.innerHTML = ghpPieceHtml(t); b.dataset.set = ghpSetKey(); }
      b.setAttribute('aria-pressed', GHP.tool===t ? 'true' : 'false');
    });
    const fen = document.getElementById('ghp-fen');
    if(document.activeElement!==fen) fen.value = ghpPlacement()+' w - - 0 1';
    const seg = (id, v)=> document.querySelectorAll('#'+id+' .toggle').forEach(b=>{ const on = b.dataset.val===v; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    seg('ghp-mode', ghpMode()); seg('ghp-color', GHP.color);
    const empty = GHP.board.every(x=> !x);
    const go = document.getElementById('ghp-go');
    go.disabled = !ghpCanSearch();
    go.title = empty ? 'Set up a position first' : (go.disabled ? 'A pawn structure needs pawns' : '');
  }
  function ghpSetKey(){ return typeof lookPrefs==='object' && lookPrefs ? String(lookPrefs.skin || '')+'|'+effectivePieceStyle(lookPrefs.skin) : ''; }
  function ghpTap(i){
    const p = GHP.board[i], t = GHP.tool;
    if(t==='erase'){ GHP.board[i] = ''; }
    else if(t==='move'){
      if(GHP.sel < 0){ if(p) GHP.sel = i; }
      else { if(GHP.sel!==i){ GHP.board[i] = GHP.board[GHP.sel]; GHP.board[GHP.sel] = ''; } GHP.sel = -1; }
    } else GHP.board[i] = p===t ? '' : t;
    ghpDraw();
    ghSyncHash();
  }
  // ---- the search ----
  // a position to search: not an empty board, and pawns for the pawn-structure modes
  function ghpCanSearch(){ return GHP.board.some(x=> !!x) && (ghpMode()==='exact' || GHP.board.some(x=> x==='wP' || x==='bP')); }
  function ghpSearch(){
    clearTimeout(ghpJobT); ghpJobT = 0;
    const list = document.getElementById('ghp-list');
    list.textContent = ''; delete list.dataset.sig;            // the last answer's rows go (not under the new progress bar)
    if(!ghpCanSearch()){ GHP.q = null; GHP.res = null; ghRender(); return; }
    const get = (i)=> GHP_CODES[GHP.board[i]] || 0;
    GHP.q = { mode:ghpMode(), color:GHP.color, place:ghpHash(get), pw:ghpPawns(get), fen:ghpPlacement() };
    GHP.res = null;
    clearTimeout(ghpJobT); ghpJobT = 0;
    ghpStep();
  }
  function ghpStep(){
    ghpJobT = 0;
    if(currentView!=='history' || GH_UI.view!=='positions' || !GHP.q) return;
    const base = ghBaseList(), t0 = performance.now();
    let left = false;
    for(const g of base){
      if(GHP_IX.has(g.id)) continue;
      if(performance.now() - t0 > 12){ left = true; break; }
      ghpIndex(g);
    }
    if(left){
      ghpJobT = setTimeout(ghpStep, 16);
      if(performance.now() - ghpJobDrawn > 250){ ghpJobDrawn = performance.now(); ghpShowProgress(base); }
      return;
    }
    const u = ghMe(), q = GHP.q, out = [];
    // Find a position also counts the games that reach the board's pawns (np; -1: no pawns on it): its summary offers
    // them when the exact position finds few
    const qp = q.mode==='exact' && (q.pw[0] || q.pw[1] || q.pw[2] || q.pw[3]) ? { mode:'structure', pw:q.pw } : null;
    let np = qp ? 0 : -1;
    base.forEach(g=>{
      if(q.color && ghMyColor(g, u)!==q.color) return;
      const ix = ghpIndex(g), m = ghpMatch(ix, q);
      if(m) out.push({ g, m });
      if(qp && ghpMatch(ix, qp)) np++;
    });
    out.sort((a, b)=> a.m.d - b.m.d || (b.g.createdAt || 0) - (a.g.createdAt || 0));
    GHP.res = { q, list:out, n:base.length, key:ghpBaseKey(base), np };
    ghRender();
  }
  function ghpBaseKey(base){ return base.length+'|'+(base[0] ? base[0].id : '')+'|'+(base.length ? base[base.length-1].id : ''); }
  function ghpShowProgress(base){
    let done = 0;
    base.forEach(g=>{ if(GHP_IX.has(g.id)) done++; });
    const pct = Math.floor(100*done/Math.max(1, base.length));
    document.getElementById('ghp-results').hidden = false;
    document.getElementById('ghp-progress').hidden = false;
    document.getElementById('ghp-progress-fill').style.width = pct+'%';
    document.getElementById('ghp-progress-bar').setAttribute('aria-valuenow', String(pct));
    document.getElementById('ghp-pct').textContent = pct+'%';
    ghpSay('', 'Reading your games\u2026 (later searches are instant)');
  }
  // the summary is a live region: written only when its words change, so a screen reader reads it once
  function ghpSay(lead, rest){
    const sum = document.getElementById('ghp-summary'), sig = lead+'|'+rest;
    if(sum.dataset.sig===sig) return;
    sum.dataset.sig = sig;
    sum.textContent = '';
    if(lead) sum.appendChild(ghEl('b', '', lead));
    sum.appendChild(document.createTextNode(rest));
  }
  // the set-up panel's words, per sub-tab (written only when they change)
  function ghpWords(find){
    const h = document.getElementById('ghp-h'), p = document.getElementById('ghp-hint'), mf = document.getElementById('ghp-mode-f');
    const ht = find ? 'Find a position' : 'Find games by pawns';
    const pt = find ? 'Set up a position: drag pieces from the tray onto the board and around it; drag one off the board to take it off. Or pick a piece and tap squares; right-click (or Erase) takes one off.'
      : 'Only the pawns count. Drag pawns from the tray onto the board, and off it to remove them. Or pick a pawn or Erase in the tray, then tap squares. Right-click a pawn to remove it.';
    if(h.textContent!==ht) h.textContent = ht;
    if(p.textContent!==pt) p.textContent = pt;
    if(mf.hidden!==find) mf.hidden = find;
  }
  function ghpRender(base){
    const find = ghpSub()==='find', page = psRender(base);      // Pawn structures' own panels; a structure's page takes the sub-tab over
    const R = GHP.res, box = document.getElementById('ghp-results');
    document.getElementById('ghp-setup').hidden = page;
    if(page){ box.hidden = true; return; }
    ghpWords(find);
    ghpDraw();
    // a search left half-read (you went to another view) picks up where it stopped
    if(!R){ if(!GHP.q) box.hidden = true; else if(!ghpJobT) ghpJobT = setTimeout(ghpStep, 0); return; }
    // more games loaded (or another site's tab): search them too, the old answer showing meanwhile
    if(base && R.key!==ghpBaseKey(base) && !ghpJobT) ghpJobT = setTimeout(ghpStep, 0);
    box.hidden = false;
    document.getElementById('ghp-progress').hidden = true;
    const u = ghMe(), games = R.list.map(x=> x.g), W = gpRecord(games, u), n = games.length;
    const what = R.q.mode==='exact' ? 'this position' : (R.q.mode==='similar' ? 'this pawn structure or one close to it' : 'this pawn structure');
    const as = R.q.color ? R.q.color.charAt(0).toUpperCase()+R.q.color.slice(1) : '';
    const of = 'of your '+R.n.toLocaleString('en-US')+' game'+(R.n===1 ? '' : 's');
    const busy = !R.n && (GH_UI.site==='chesscom' ? ghCcBusy() : (GH_STATE.loading || ghFilling() || (ghMixed() && ghCcBusy())));
    if(busy) ghpSay('', 'Loading your games\u2026');
    else if(!n) ghpSay('', 'None '+of+' here reach'+(R.n===1 ? 'es' : '')+' '+what+(as ? ' as '+as : '')+'.');
    else ghpSay(String(n), ' '+of+' reach '+what+(as ? ' with you as '+as : '')+' \u00b7 '+W.w+' won \u00b7 '+W.d+' drawn \u00b7 '+W.l+' lost \u00b7 you scored '+Math.round(100*(W.w + W.d/2)/n)+'%');
    // Find a position found nothing or little: the games that reach the same pawns, one press away (a real button)
    const off = document.getElementById('ghp-offer'), ob = document.getElementById('ghp-offer-b');
    const np = R.q.mode==='exact' && !busy && typeof R.np==='number' ? R.np : -1, offer = n < GHP_FEW && np > n;
    const ot = offer ? np.toLocaleString('en-US')+' of your games reach'+(np===1 ? 'es' : '')+' this pawn structure'+(as ? ' with you as '+as : '') : '';
    if(ob.textContent!==ot) ob.textContent = ot;
    if(off.hidden===offer) off.hidden = !offer;
    // rebuilt when the games or what a row shows (its note, your analysis) change
    const shown = R.list.slice(0, 200);
    const list = document.getElementById('ghp-list');
    const sig = R.q.fen+'|'+R.q.mode+'|'+R.q.color+'|'+R.list.length+'|'+shown.map(({ g, m })=> g.id+':'+m.ply+':'+m.d+':'+gnFirstLine(gnNoteText(g.id))+':'+(gnWaiting(g.id) ? 1 : 0)+':'+gnAnnSummary(g.id)+':'+gnClampSig(g.id)).join('\u0001');
    if(list.dataset.sig===sig){ blLines(); ghThumbsFill(list); return; }      // the same rows: boards that came on screen meanwhile get filled, a ?? a review brought
    list.dataset.sig = sig;
    // the keyboard stays on the same row or button through a rebuild, as in the Games list
    const fa = document.activeElement, fRow = fa && fa!==list && list.contains(fa) ? fa.closest('.history-row') : null;
    const fSel = !fRow || fa===fRow ? '' : ghRowFocusSel(fa);
    list.textContent = '';
    const frag = document.createDocumentFragment();
    shown.forEach(({ g, m })=>{
      const row = ghRow(g, u);
      const at = m.ply, mv = Math.ceil(at/2);
      const where = at===0 ? 'From the start' : 'After '+mv+(at % 2 ? '.' : '...')+' (move '+mv+')';
      row.appendChild(ghEl('div', 'ghp-at', where+' \u00b7 '+(R.q.mode==='exact' ? 'this position' : (m.d===0 ? 'same pawn structure' : m.d+' pawn'+(m.d===1 ? '' : 's')+' apart'))));
      // a click opens the game at that move
      row.addEventListener('click', (e)=>{ if(e.target.closest('button')) return; e.stopImmediatePropagation(); ghOpenGame(g, { at:{ ply:at } }); }, true);
      row.addEventListener('keydown', (e)=>{ if(e.target===row && (e.key==='Enter' || e.key===' ')){ e.preventDefault(); e.stopImmediatePropagation(); ghOpenGame(g, { at:{ ply:at } }); } }, true);
      frag.appendChild(row);
    });
    list.appendChild(frag);
    if(fRow && gnIdOk(fRow.dataset.gid || '')){
      const r = list.querySelector('.history-row[data-gid="'+CSS.escape(fRow.dataset.gid)+'"]');
      const el = r && ((fSel && r.querySelector(fSel)) || r);
      if(el) el.focus({ preventScroll:true });
    }
    if(R.list.length > 200) list.appendChild(ghEl('div', 'ghp-more', 'And '+(R.list.length - 200)+' more: narrow it down ('
      +(R.q.mode==='exact' ? 'your color' : R.q.mode==='similar' ? 'your color, Same pawns' : 'your color, or the exact position under Find a position')+').'));
    ghThumbsFill(list);
  }
  // from a game on the board: its position, ready to search. sub 'structures': by its pawns (Pawn structures' own search,
  // Same pawns), the board scrolled to; anything else, and a position without pawns: that very position (Find a position)
  function ghpFrom(fen, flip, sub){
    ghpLoadFen(fen);
    const pawns = GHP.board.some(x=> x==='wP' || x==='bP');
    GH_UI.psub = sub==='structures' && pawns ? 'structures' : 'find';      // no pawns, no pawn structure
    GH_UI.pcard = ''; GH_UI.pm = 0;
    if(GH_UI.psub==='structures') GHP.pmode = 'structure';
    GHP.flip = !!flip;
    GHP.res = null; GHP.q = null;
    if(currentView!=='history') showView('history');
    ghoSetView('positions');
    ghSaveFilters(); ghSyncHash();           // (already on Positions: ghoSetView wrote nothing)
    ghRender();
    ghpSearch();
    if(GH_UI.psub==='structures') ghpReveal(false);
  }
  // Pawn structures' search, asked from elsewhere (a game, the offer): its set-up board (the third panel) brought to the top
  // of the screen; where that fills the screen (a phone, one column) its answer instead. The panels above may still be
  // drawing their rows and numbers: to it again then, unless you have touched anything. focus: on the pressed Match button
  function ghpReveal(focus){
    const el = document.getElementById('ghp-setup'), res = document.getElementById('ghp-results');
    if(!el || el.hidden) return;
    const go = ()=> psShow(GHP.q && !res.hidden && window.matchMedia && matchMedia('(max-width:760px)').matches ? res : el);
    const tk = GHP.rev = {}, off = ()=>{ if(GHP.rev===tk) GHP.rev = null; };
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t=> window.addEventListener(t, off, { once:true, passive:true, capture:true }));
    go();
    [120, 400, 1000].forEach(ms=> setTimeout(()=>{ if(GHP.rev===tk && currentView==='history' && GH_UI.view==='positions' && !GH_UI.pcard && !el.hidden) go(); }, ms));
    const b = focus ? document.querySelector('#ghp-mode .toggle[aria-pressed="true"]') : null;
    if(b) try{ b.focus({ preventScroll:true }); }catch(e){}
  }
  // Positions' sub-tabs: Pawn structures | Find a position (remembered, and in the link as sub=). The board stays as it
  // is; a search already made is asked again the new way (the exact position, or its pawns)
  function ghpSetSub(v){
    v = v==='find' ? 'find' : 'structures';
    if(ghpSub()===v){ if(v==='structures' && GH_UI.pcard) psOpen(''); return; }      // Pawn structures again: back from a structure's page
    const again = !!GHP.q;
    GH_UI.psub = v; GH_UI.pcard = ''; GH_UI.pm = 0;
    if(again){ clearTimeout(ghpJobT); ghpJobT = 0; GHP.q = null; GHP.res = null; }
    ghSaveFilters();
    ghSyncHash();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
    if(again) ghpSearch();
  }
  // the summary's offer, pressed: the same board in Pawn structures' search (Same pawns), scrolled to, the keyboard on Match
  function ghpOfferGo(){
    if(!GHP.board.some(x=> x==='wP' || x==='bP')) return;
    clearTimeout(ghpJobT); ghpJobT = 0;
    GH_UI.psub = 'structures'; GH_UI.pcard = ''; GH_UI.pm = 0;
    GHP.pmode = 'structure';
    GHP.q = null; GHP.res = null;
    ghSaveFilters();
    ghSyncHash();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
    ghpSearch();
    ghpReveal(true);
  }
