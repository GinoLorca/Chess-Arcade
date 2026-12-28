  /* ---- Pawn structures (ps*, 2026-11-23): the Positions tab's first sub-tab. Top to bottom: Your structures (#ps-you),
     The library (#ps-lib) and Find games by pawns (the set-up board, #ghp-setup, and its answer, #ghp-results). A
     structure's own page (#ps-page) takes their place while one is open: GH_UI.pcard is its id, GH_UI.pm 1 = with
     colors reversed; both ride in the link (ps=, m=1) and are not remembered. psRender is called by ghpRender on every
     Game History redraw that shows Positions. ---- */
  function psIdOk(id){ return typeof id==='string' && id.length <= 40 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id); }
  // false: a structure that stands only one way round (m=1 means nothing to it). A link can come before the rules are here
  function psFlips(id){ if(!PS_OF) return true; const r = psCard(id); return !r || r.mirror; }
  // open a structure's page (id; m 1: with the colors reversed), or with '' go back to the three panels. o.color: your color,
  // when it comes from a game of yours (that side at the bottom); o.fid: the pressed button's data-fid, where Back puts the
  // keyboard; o.stay: a selector of the page the keyboard stays on (nothing scrolls then)
  function psOpen(id, m, o){
    o = o || {};
    id = psIdOk(id) ? id : ''; m = id && m ? 1 : 0;
    const pc = id && (o.color==='white' || o.color==='black') ? o.color : '';
    if((GH_UI.pcard || '')===id && (GH_UI.pm ? 1 : 0)===m && (GH_UI.pc || '')===pc) return;
    const pg = document.getElementById('ps-page'), inPage = !!pg && pg.contains(document.activeElement), bk = id ? null : PS_UI.back;
    if(id && !GH_UI.pcard) PS_UI.back = { y:window.scrollY, fid:o.fid || '' };
    if(!id){ PS_UI.back = null; PS_UI.sig = ''; PS_UI.rv = null; }
    GH_UI.pcard = id; GH_UI.pm = m; GH_UI.pc = pc;
    if(id && pc) plArrive(id, m);          // from a game of yours: your side's plans first (before the link is written)
    if(id) GH_UI.psub = 'structures';
    ghSaveFilters();
    ghSyncHash();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
    // the keyboard: onto the page's Back link; back from the page, onto the button that opened it, else the sub-tab's own
    const was = bk && bk.fid ? document.querySelector('#ghp [data-fid="'+bk.fid+'"]') : null;
    const to = id ? (o.stay && document.querySelector(o.stay)) || document.getElementById('ps-back')
      : was && was.offsetParent ? was : (inPage ? document.querySelector('#ghp-sub .gh-sub-b[data-val="structures"]') : null);
    if(to) try{ to.focus({ preventScroll:true }); }catch(e){}
    if(id ? !o.stay : !!bk) try{ window.scrollTo({ top:id ? Math.max(0, Math.round(window.scrollY + pg.getBoundingClientRect().top - gaTopPad(pg))) : bk.y }); }catch(e){}
  }
  // shows the sub-tab's panels or the open structure's page; true while a page is open (the set-up board hides then)
  function psRender(base){
    const on = ghpSub()==='structures', page = on && !!GH_UI.pcard;
    const set = (id, hide)=>{ const el = document.getElementById(id); if(el && el.hidden!==hide) el.hidden = hide; };
    set('ps-page', !page);
    set('ps-you', !on || page);
    set('ps-lib', !on || page);
    set('ps-rv', !PS_UI.rv);
    const vh = document.getElementById('view-history');
    if(vh.classList.contains('is-psp')!==page) vh.classList.toggle('is-psp', page);          // (a structure's page: the column widens on a wide screen)
    if(page){ psPage(); psnPage(base); trDraw(base); }
    else if(on){ PSN.few = false; psnYou(base); if(!PSN.few) psLibrary(); }          // (into an empty list: the library after its rows)
    return page;
  }
  (function(){
    document.getElementById('ghp-palette').addEventListener('click', (e)=>{
      const b = e.target.closest('.ghp-tool');
      if(!b) return;
      GHP.tool = b.dataset.tool; GHP.sel = -1;
      ghpDraw();
    });
    const bd = document.getElementById('ghp-board');
    bd.addEventListener('click', (e)=>{ const sq = e.target.closest('.sq'); if(sq && sq.dataset.idx!=null) ghpTap(Number(sq.dataset.idx)); });
    bd.addEventListener('contextmenu', (e)=>{
      const sq = e.target.closest('.sq');
      if(!sq || sq.dataset.idx==null) return;
      e.preventDefault();
      GHP.board[Number(sq.dataset.idx)] = ''; GHP.sel = -1;
      ghpDraw(); ghSyncHash();
    });
    document.getElementById('ghp-start').addEventListener('click', ()=>{ GHP.board = GHP_START.slice(); GHP.sel = -1; ghpDraw(); ghSyncHash(); });
    document.getElementById('ghp-clear').addEventListener('click', ()=>{ GHP.board = Array(64).fill(''); GHP.sel = -1; ghpDraw(); ghSyncHash(); });
    document.getElementById('ghp-flip').addEventListener('click', ()=>{ GHP.flip = !GHP.flip; ghpDraw(); });
    const fen = document.getElementById('ghp-fen');
    fen.addEventListener('input', ()=>{ if(ghpLoadFen(fen.value)){ fen.removeAttribute('aria-invalid'); ghSyncHash(); } else fen.setAttribute('aria-invalid', 'true'); });
    fen.addEventListener('blur', ()=>{ fen.removeAttribute('aria-invalid'); ghpDraw(); });
    document.getElementById('ghp-mode').addEventListener('click', (e)=>{ const b = e.target.closest('.toggle'); if(!b) return; GHP.pmode = b.dataset.val==='similar' ? 'similar' : 'structure'; ghpDraw(); if(GHP.q) ghpSearch(); });
    document.getElementById('ghp-sub').addEventListener('click', (e)=>{ const b = e.target.closest('.gh-sub-b'); if(b) ghpSetSub(b.dataset.val); });
    document.getElementById('ghp-offer-b').addEventListener('click', ghpOfferGo);
    document.getElementById('ps-back').addEventListener('click', ()=> psOpen(''));
    document.getElementById('ps-rv').addEventListener('click', hctBack);
    document.getElementById('ghp-color').addEventListener('click', (e)=>{ const b = e.target.closest('.toggle'); if(!b) return; GHP.color = b.dataset.val; ghpDraw(); if(GHP.q) ghpSearch(); });
    document.getElementById('ghp-go').addEventListener('click', ()=>{ if(ghpCanSearch()) ghpSearch(); });
  })();
  // Drag a piece (as the Static Boards tray): from the tray onto a square, from one square to
  // another, or off the board to take it off. A tap still picks, places and erases as before.
  (function(){
    const SLOP = 4, sec = document.getElementById('ghp'), bd = document.getElementById('ghp-board'), pal = document.getElementById('ghp-palette');
    let drag = null, raf = null, X = 0, Y = 0, justEnded = false;
    function target(x, y){
      const el = document.elementFromPoint(x, y), sq = el && el.closest ? el.closest('.sq') : null;
      if(sq && bd.contains(sq)) return { kind:'sq', i:Number(sq.dataset.idx), el:sq };
      const r = bd.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? { kind:'frame' } : { kind:'off' };
    }
    sec.addEventListener('pointerdown', (e)=>{
      if(drag || !e.isPrimary || (e.pointerType==='mouse' && e.button!==0)) return;
      const tool = e.target.closest && e.target.closest('.ghp-tool'), sq = e.target.closest && e.target.closest('.sq');
      let d = null;
      if(tool && pal.contains(tool) && GHP_CODES[tool.dataset.tool]) d = { from:'tray', k:tool.dataset.tool, el:tool };
      else if(sq && bd.contains(sq) && GHP.board[Number(sq.dataset.idx)]) d = { from:'sq', i:Number(sq.dataset.idx), k:GHP.board[Number(sq.dataset.idx)], el:sq };
      if(d) drag = Object.assign(d, { id:e.pointerId, x0:e.clientX, y0:e.clientY, started:false, ghost:null, size:0 });
    }, { capture:true, passive:true });
    function begin(d){
      d.started = true;
      if(GHP.sel >= 0){ GHP.sel = -1; ghpDraw(); }        // a drag lets go of a Move pick
      const s = bd.querySelector('.sq');
      d.size = s ? s.getBoundingClientRect().width * 0.9 : 40;
      const g = document.createElement('span');
      g.className = 'piece-wrap drag-ghost';
      g.innerHTML = PIECE_SVG[d.k] || '';
      g.style.width = d.size+'px';
      g.style.height = d.size+'px';
      document.body.appendChild(g);
      d.ghost = g;
      if(d.from==='sq') d.el.classList.add('dragging-from');
    }
    function paint(){
      raf = null;
      const d = drag;
      if(!d || !d.ghost) return;
      d.ghost.style.transform = 'translate('+(X - d.size/2)+'px,'+(Y - d.size/2)+'px)';
      const over = target(X, Y);
      bd.querySelectorAll('.sq.drag-over').forEach(x=> x.classList.remove('drag-over'));
      if(over.kind==='sq') over.el.classList.add('drag-over');
      bd.classList.toggle('ghp-drop-off', d.from==='sq' && over.kind==='off');
    }
    function cleanup(d){
      if(raf!=null){ cancelAnimationFrame(raf); raf = null; }
      if(d.ghost && d.ghost.parentNode) d.ghost.remove();
      if(d.el) d.el.classList.remove('dragging-from');
      bd.querySelectorAll('.sq.drag-over').forEach(x=> x.classList.remove('drag-over'));
      bd.classList.remove('ghp-drop-off');
      if(drag===d) drag = null;
    }
    document.addEventListener('pointermove', (e)=>{
      const d = drag;
      if(!d || e.pointerId!==d.id) return;
      if(!d.started){
        if(Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < SLOP) return;
        begin(d);
      }
      X = e.clientX; Y = e.clientY;
      if(raf==null) raf = requestAnimationFrame(paint);
    });
    // capture: before the click a drag can end with, which is then swallowed (never also a tap)
    document.addEventListener('pointerup', (e)=>{
      const d = drag;
      if(!d || e.pointerId!==d.id) return;
      if(!d.started){ drag = null; return; }                // a tap: its click does the rest
      justEnded = true;
      setTimeout(()=>{ justEnded = false; }, 0);
      if(e.pointerType!=='mouse') annoSwallowClickNear(e.clientX, e.clientY);   // touch, pen: the click comes later (iOS 50-80 ms), never also a tap
      if(document.activeElement===d.el) d.el.blur();
      const over = target(e.clientX, e.clientY);
      cleanup(d);
      if(over.kind==='sq' && !(d.from==='sq' && over.i===d.i)){
        if(d.from==='sq') GHP.board[d.i] = '';
        GHP.board[over.i] = d.k;
      } else if(over.kind==='off' && d.from==='sq') GHP.board[d.i] = '';
      else return;                                          // the frame, or back where it was: nothing changes
      GHP.sel = -1;
      ghpDraw();
      ghSyncHash();
    }, true);
    document.addEventListener('pointercancel', (e)=>{ if(drag && e.pointerId===drag.id) cleanup(drag); });
    window.addEventListener('blur', ()=>{ if(drag) cleanup(drag); });
    sec.addEventListener('click', (e)=>{ if(justEnded){ justEnded = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  })();

