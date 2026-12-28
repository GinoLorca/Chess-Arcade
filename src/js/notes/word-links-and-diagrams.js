  // ---- word links: words in the review's note as a link to a move (2026-11-04, the user: "almost like
  // linking ... click on that title, and the move ... would go to 14...Kd7"). Select the words, then the
  // toolbar's chain or Cmd/Ctrl+K: a small prompt names the move on the board. The board is the choice, so
  // a click in the move list or a step of the board changes it; the prompt stays through those (it has the
  // focus, the board's keys still work) and goes with Link, Cancel, Escape, or an edit of the note. In a
  // link (a caret in it too): Change, Remove, for the whole of it. A run holds the ref (r.l), never the words.
  // The look, and which refs still lead somewhere, are hvWlDraw's and hvWlNode's. ----
  var nbWl = null;       // { ed, el, lab, hint, go, rm, s, e, l, ref, range, notes, back } (back: the note's own selection, for a Cancel)
  var NB_WL_HINT = 'Select words to link them to a move';
  function nbWlGame(){
    const g = typeof HV_STATE!=='undefined' && HV_STATE && HV_STATE.game, id = g && g.id ? String(g.id) : '';
    return /^[\w-]{1,24}$/.test(id) ? id : '';
  }
  // a pasted data-nb-l: its ref when copied from this game's note, else nothing (the words, no link)
  function nbWlPasted(x){
    const m = x ? /^([\w-]{1,24})\|(.{1,370})$/.exec(x) : null;
    return m && m[1]===nbWlGame() && NB_WL_REF.test(m[2]) ? m[2] : null;
  }
  // The link a selection is in (all of it in one link; a caret: the link it touches), with the whole of
  // that link, over the line breaks too (a link made over two lines is one link): { l, s, e }, or null.
  function nbWlAt(B, s, e){
    let l = null;
    if(!nbCmp(s, e)){
      const b = B[s.k];
      if(!b || nbIsl(b)) return null;
      const L = nbSlice(b.runs, s.o-1, s.o)[0], R = nbSlice(b.runs, s.o, s.o+1)[0];
      l = (L && L.l) || (R && R.l) || null;
      if(!l) return null;
    } else {
      for(let k=s.k; k<=e.k; k++){
        if(!B[k] || nbIsl(B[k])) continue;
        const [a, z] = nbRangeIn(B, k, s, e);
        for(const r of nbSlice(B[k].runs, a, z)){ if(!r.l || (l && r.l!==l)) return null; l = r.l; }
      }
      if(!l) return null;
    }
    const inL = (b, o)=>{ const r = b && !nbIsl(b) ? nbSlice(b.runs, o, o+1)[0] : null; return !!r && r.l===l; };
    const text = (k)=> !!B[k] && !nbIsl(B[k]);
    let ka = s.k, a = s.o, kz = e.k, z = e.o, j;
    for(;;){
      while(a > 0 && inL(B[ka], a-1)) a--;
      if(a > 0) break;
      for(j = ka-1; text(j) && !nbBlockLen(B[j]); j--);    // empty lines don't end it
      if(!text(j) || !inL(B[j], nbBlockLen(B[j])-1)) break;
      ka = j; a = nbBlockLen(B[j]);
    }
    for(;;){
      while(inL(B[kz], z)) z++;
      if(!text(kz) || z < nbBlockLen(B[kz])) break;
      for(j = kz+1; text(j) && !nbBlockLen(B[j]); j++);
      if(!inL(B[j], 0)) break;
      kz = j; z = 0;
    }
    return { l, s:{ k:ka, o:a }, e:{ k:kz, o:z } };
  }
  // What the chain button can link now (the live selection, or the one the note had before it lost
  // the focus): { s, e, l } (l: the link it's in), or null with no words in it.
  function nbWlState(ed, r){
    r = r || nbRead(ed);
    const L = r.a ? { a:r.a, f:r.f } : ed.lastSel;
    if(!L || !r.blocks.length) return null;
    const B = r.blocks, a = nbClampPos(B, L.a), f = nbClampPos(B, L.f), fwd = nbCmp(a, f) <= 0, s = fwd ? a : f, e = nbLineEnd(B, s, fwd ? f : a);
    const at = nbWlAt(B, s, e);
    if(at) return at;
    if(!nbCmp(s, e)) return null;
    for(let k=s.k; k<=e.k; k++){
      if(!B[k] || nbIsl(B[k])) continue;
      const [x, z] = nbRangeIn(B, k, s, e);
      if(z > x) return { l:null, s, e };
    }
    return null;
  }
  function nbWlRange(B, s, e, l){
    for(let k=s.k; k<=e.k; k++){
      const b = B[k];
      if(!b || nbIsl(b)) continue;
      const [a, z] = nbRangeIn(B, k, s, e);
      if(z <= a) continue;
      const mid = nbSlice(b.runs, a, z).map(r=> nbRun(r.text, r.b, r.i, r.u, r.c, l));
      b.runs = nbConcat(nbConcat(nbSlice(b.runs, 0, a), mid), nbSlice(b.runs, z, Infinity));
    }
  }
  // A caret at a link's edge: the browser would type inside it (from just after it too), the model (nbTypeText) doesn't.
  // A selection with link words in it: the browser's first key would go inside, its next ones outside.
  function nbWlEdge(ed){
    if(!ed.el.querySelector('a.nb-wl')) return false;
    const r = nbRead(ed), c = r.a ? nbCmp(r.a, r.f) : 0;
    if(c) return nbSliceBlocks(r.blocks, c < 0 ? r.a : r.f, c < 0 ? r.f : r.a).some(b=> b.runs && b.runs.some(x=> x.l));
    const b = r.a ? r.blocks[r.a.k] : null;
    if(!b || nbIsl(b)) return false;
    const L = nbSlice(b.runs, r.a.o-1, r.a.o)[0], R = nbSlice(b.runs, r.a.o, r.a.o+1)[0];
    return ((L && L.l) || '')!==((R && R.l) || '');
  }
  // A key at a link's end that was its last word being retyped ("King" to "Queen") or backed over (a typo): the next
  // key goes on in the link, until the caret moves (ed.pending's own rule). A caret put there stays outside it (nbMarksAt).
  function nbWlTail(ed, l){
    const r = nbRead(ed), b = r.a && !nbCmp(r.a, r.f) ? r.blocks[r.a.k] : null;
    if(!b || nbIsl(b)) return;
    const L = nbSlice(b.runs, r.a.o-1, r.a.o)[0], R = nbSlice(b.runs, r.a.o, r.a.o+1)[0];
    if(L && L.l===l && !(R && R.l===l)) ed.pending = { b:L.b, i:L.i, u:L.u, c:L.c || null, l, at:r.a, tail:true };
  }
  // the link what's typed or pasted now would land inside, or null
  function nbWlInside(ed){
    if(!ed.el.querySelector('a.nb-wl')) return null;
    const r = nbRead(ed);
    return r.a ? nbMarksAt(r.blocks, nbCmp(r.a, r.f) < 0 ? r.a : r.f).l : null;
  }
  // before a Backspace: the link whose end it's about to eat, or null
  function nbWlTailDel(ed){
    if(!ed.el.querySelector('a.nb-wl')) return null;
    const r = nbRead(ed);
    if(!r.a) return null;
    const P = nbCmp(r.a, r.f) < 0 ? r.f : r.a, b = r.blocks[P.k];
    if(!b || nbIsl(b)) return null;
    const L = nbSlice(b.runs, P.o-1, P.o)[0], R = nbSlice(b.runs, P.o, P.o+1)[0];
    return L && L.l && !(R && R.l===L.l) ? L.l : null;
  }
  function nbWlToggle(ed){
    if(nbWl && nbWl.ed===ed){ nbWlClose(true); return true; }
    const r = nbRead(ed), st = nbWlState(ed, r);
    if(!st){ nbSay(ed, NB_WL_HINT); return false; }
    nbMenuClose(false);
    const el = nbEl('div', 'nb-wlp');
    el.id = 'nb-wl';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Link to a move');
    const t = nbEl('div', 'nb-wlp-t'), lab = nbEl('div', 'nb-wlp-l'), hint = nbEl('div', 'nb-wlp-h'), acts = nbEl('div', 'nb-wlp-acts');
    lab.setAttribute('aria-live', 'polite');
    t.appendChild(lab); t.appendChild(hint);
    const btn = (cls, text, fn)=>{ const b = nbEl('button', 'btn '+cls, text); b.type = 'button'; b.addEventListener('click', fn); acts.appendChild(b); return b; };
    const go = btn('btn-primary nb-wlp-go', 'Link', ()=>{ if(nbWl && nbWl.ref) nbWlSet(nbWl.ref); });
    const rm = btn('btn-ghost nb-wlp-rm', 'Remove', ()=>{ nbWlSet(null); });
    btn('btn-ghost nb-wlp-x', 'Cancel', ()=>{ nbWlClose(true); });
    el.appendChild(t); el.appendChild(acts);
    document.body.appendChild(el);
    nbWl = { ed, el, lab, hint, go, rm, s:st.s, e:st.e, l:st.l, ref:'', range:null, notes:hvPaneShown('notes'), back:r.a ? { a:r.a, f:r.f } : ed.lastSel };
    nbWlMark(nbWl);
    nbWlShow();
    nbWlPlace(nbWl);
    try{ go.focus({ preventScroll:true }); }catch(e){}
    return true;
  }
  // the words being linked stay marked: the focus and the clicks are elsewhere now
  function nbWlMark(m){
    m.range = null;
    try{
      const A = nbDomPt(m.ed.el, m.s), F = nbDomPt(m.ed.el, m.e), r = document.createRange();
      r.setStart(A.node, A.off); r.setEnd(F.node, F.off);
      m.range = r;
      if(window.CSS && CSS.highlights && typeof Highlight==='function') CSS.highlights.set('nb-wl-pick', new Highlight(r));
    }catch(e){}
  }
  // The prompt's words and buttons: the move on the board against the link it's in.
  function nbWlShow(){
    const m = nbWl;
    if(!m) return;
    const n = hvNode(), ref = hvWlRef(n), name = ref ? hvNodeLabel(n) : '', old = m.l ? hvWlNode(m.l) : null;
    const was = m.l ? (old ? 'Linked to '+hvNodeLabel(old) : 'Its move is gone') : '';
    m.ref = ref && ref!==m.l ? ref : '';
    m.lab.textContent = !m.l ? (ref ? 'Link to '+name : 'Pick a move to link to') : (m.ref ? was+'. Change to '+name : was);
    m.hint.textContent = !ref && !m.l ? '' : (m.l ? 'Pick a move to change it' : 'Or pick another move');
    m.go.textContent = m.l ? 'Change' : 'Link';
    m.go.setAttribute('aria-disabled', m.ref ? 'false' : 'true');
    m.rm.hidden = !m.l;
  }
  // By the words (under them, or over them with no room); at the foot of the screen in one column, where
  // it leaves the note and the moves free, and while Notes is behind another tab (the words aren't there).
  function nbWlPlace(m){
    const el = m.el, r = m.range ? m.range.getBoundingClientRect() : null, dock = hvMqPhone.matches || !r || !r.width || !hvPaneShown('notes');
    el.classList.toggle('nb-wlp-dock', dock);
    el.style.left = el.style.top = el.style.maxWidth = '';
    if(dock) return;
    const n = m.ed.el.getBoundingClientRect(), inN = (y)=> Math.max(n.top, Math.min(y, n.bottom));      // words scrolled out of the note: its edge
    el.style.maxWidth = Math.max(240, Math.floor(n.width))+'px';         // inside the note's own column
    const w = el.offsetWidth, h = el.offsetHeight, y0 = inN(r.top), y1 = inN(r.bottom), up = y1 + 6 + h > innerHeight - 8 && y0 - 6 - h >= 8;
    el.style.left = Math.max(8, Math.min(r.left, n.right - w, innerWidth - w - 8))+'px';
    el.style.top = Math.max(8, Math.min(up ? y0 - 6 - h : y1 + 6, innerHeight - 8 - h))+'px';
  }
  // back: Notes in view again and (not on a touch screen, whose keyboard would come up) the focus and the note's selection as it was
  function nbWlClose(back){
    const m = nbWl;
    if(!m) return;
    nbWl = null;
    m.el.remove();
    try{ CSS.highlights.delete('nb-wl-pick'); }catch(e){}
    if(!back || !m.ed.el.isConnected) return;
    if(HV_STATE && m.notes && !hvPaneShown('notes')) hvSetTab('notes', { save:true });
    if(!(window.matchMedia && matchMedia('(pointer:coarse)').matches)){ nbFocus(m.ed); nbSetSel(m.ed, m.back.a, m.back.f); }
  }
  // l: a ref, or null to take the link away. The words and their looks stay; the caret goes after them.
  function nbWlSet(l){
    const m = nbWl;
    if(!m) return false;
    nbWlClose(true);
    return nbApply(m.ed, (B, s, e)=>{ nbWlRange(B, s, e, l); return e; }, { sel:{ a:m.s, f:m.e } });
  }
  // a new selection of words while it's open: those words
  function nbWlFollow(ed, r){
    const m = nbWl;
    if(!m || m.ed!==ed) return;
    m.back = { a:r.a, f:r.f };
    if(!nbCmp(r.a, r.f)) return;
    const st = nbWlState(ed, r);
    if(!st || (!nbCmp(st.s, m.s) && !nbCmp(st.e, m.e))) return;
    m.s = st.s; m.e = st.e; m.l = st.l;
    nbWlMark(m);
    nbWlShow();
    nbWlPlace(m);
  }
  // Escape, and the same key again (before the board's keys; a dialog, a menu or a box opened over it keeps its own
  // Escape). Enter with the words chosen in the note, the focus still there: links them, never types over them.
  document.addEventListener('keydown', (e)=>{
    const m = nbWl;
    if(!m || e.isComposing || document.querySelector('.modal-overlay.active')) return;
    const k = e.key && e.key.length===1 ? e.key.toLowerCase() : e.key, T = e.target;
    if(k==='Escape' && (hvMenu || nbMenu)) return;
    if(k==='Escape' && T && T.closest){
      const box = T.closest('input, textarea, [contenteditable="true"]');
      if(box && box!==m.ed.el && !m.el.contains(box)) return;
    }
    if(k==='Enter' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && T===m.ed.el){
      const r = nbRead(m.ed), st = r.a && nbCmp(r.a, r.f) ? nbWlState(m.ed, r) : null;
      if(st && !nbCmp(st.s, m.s) && !nbCmp(st.e, m.e)){ e.preventDefault(); e.stopImmediatePropagation(); if(m.ref) nbWlSet(m.ref); }
      return;
    }
    if(k==='Escape' || (k==='k' && !e.altKey && !e.shiftKey && (NB_MAC ? e.metaKey : e.ctrlKey))){ e.preventDefault(); e.stopImmediatePropagation(); nbWlClose(true); }
  }, true);
  window.addEventListener('resize', ()=>{ if(nbWl) nbWlPlace(nbWl); });
  document.addEventListener('scroll', ()=>{ if(nbWl) nbWlPlace(nbWl); }, true);
  hvOnPane(()=>{ if(nbWl) nbWlPlace(nbWl); });
  hvOnGame(()=> nbWlClose(false));
  onLeavePlay(()=> nbWlClose(false));
  // the board moved: that's the choice now, and the keys stay with the prompt
  hvOnNode(()=>{
    const m = nbWl;
    if(!m) return;
    nbWlShow();
    const a = document.activeElement;
    if(a!==m.ed.el && !m.el.contains(a)){ try{ m.go.focus({ preventScroll:true }); }catch(e){} }
  });
  // the menu's keys, before anything else hears them (the pop-up's Escape, the board's arrows)
  document.addEventListener('keydown', (e)=>{
    const m = nbMenu;
    if(!m) return;
    if(!m.el.isConnected || !m.btn.getClientRects().length){ nbMenuClose(false); return; }       // its note closed under it
    const k = e.key, inMenu = m.el.contains(document.activeElement);
    if(k==='Escape'){ e.preventDefault(); e.stopImmediatePropagation(); nbMenuClose(true); return; }
    if(k==='Tab'){ nbMenuClose(inMenu); return; }       // from its button, Tab goes on as usual
    if(e.isComposing || /^(Shift|Control|Alt|AltGraph|Meta|CapsLock|Fn)$/.test(k || '')) return;
    const it = nbMenuItems(m), i = it.indexOf(document.activeElement), on = Math.max(0, it.findIndex(x=> x.getAttribute('aria-checked')==='true'));
    if(!inMenu){
      if(k==='ArrowDown' || k==='ArrowUp'){ e.preventDefault(); e.stopImmediatePropagation(); nbMenuFocus(m, k==='ArrowUp' ? it.length-1 : on); }
      else nbMenuClose(false);
      return;
    }
    e.stopImmediatePropagation();
    if(k==='Enter' || k===' ' || k==='Spacebar'){ e.preventDefault(); if(i >= 0) nbMenuPick(it[i]); return; }
    // Text style: a list; Text color: Default, then the swatches three to a row
    const grid = m.kind==='tc', n = it.length;
    let j = null;
    if(k==='Home') j = 0;
    else if(k==='End') j = n-1;
    else if(k==='ArrowDown') j = !grid ? i+1 : (i===0 ? 1 : (i+3 <= n-1 ? i+3 : 0));
    else if(k==='ArrowUp') j = !grid ? i-1 : (i===0 ? n-1 : (i-3 >= 1 ? i-3 : 0));
    else if(grid && k==='ArrowRight') j = i+1;
    else if(grid && k==='ArrowLeft') j = i-1;
    if(/^Arrow|^Home$|^End$/.test(k)) e.preventDefault();
    if(j!=null) nbMenuFocus(m, j);
  }, true);
  document.addEventListener('pointerdown', (e)=>{ const m = nbMenu; if(m && !m.el.contains(e.target) && !m.btn.contains(e.target)) nbMenuClose(false); }, true);
  // it follows its button (a scroll, a turn of the device), and goes when the button does
  document.addEventListener('scroll', ()=>{ if(nbMenu) nbMenuPlace(nbMenu); }, { capture:true, passive:true });
  window.addEventListener('resize', ()=>{ if(nbMenu) nbMenuPlace(nbMenu); });
  // Mod+Alt+1 to 4: Heading 1 to 4, Mod+Alt+0: normal text (as in Google Docs), or null. Read
  // by the key's place (e.code): Option+1 types a character on a Mac. On Windows Ctrl+Alt is
  // also AltGr: a key that types a character with it ('\u00b2' for AltGr+2 on a German
  // keyboard) is left to type it.
  function nbHeadKey(e){
    if(!e.altKey || e.shiftKey || !(NB_MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey)) return null;
    const m = /^(?:Digit|Numpad)([0-4])$/.exec(e.code || '');
    if(!m) return null;
    if(!NB_MAC && e.key && e.key.length===1 && !/[0-9]/.test(e.key)) return null;
    return Number(m[1]);
  }
  // el: the note field (a contenteditable div with its id). opts.context
  // 'review' | 'popup'; opts.barHost: where the toolbar goes (else just
  // above the field).
  function nbMount(el, opts){
    if(!el || el._nb) return nbEdOf(el);
    opts = opts || {};
    const ed = { el, ctx:opts.context || 'popup', bar:null, count:null, lastSel:null, pending:null, composing:false, firing:false,
      len:0, msg:'', msgT:0, good:null, undo:{ stack:[], i:-1, t:0 }, raf:0 };
    el._nb = ed;
    el.classList.add('nb-doc');
    const wrap = nbEl('div', 'nb-wrap');
    el.parentNode.insertBefore(wrap, el);
    ed.bar = nbBuildBar(ed, ed.ctx==='review');
    if(opts.barHost) opts.barHost.appendChild(ed.bar); else wrap.appendChild(ed.bar);
    wrap.appendChild(el);
    ed.count = nbEl('div', 'nb-count');
    ed.count.setAttribute('aria-live', 'polite');
    ed.count.hidden = true;
    wrap.appendChild(ed.count);
    // the textarea shim the GN code uses
    Object.defineProperty(el, 'value', { configurable:true,
      get(){ return nbSerialize({ blocks:nbFromDom(el).blocks }); },
      set(v){ nbLoad(ed, v); } });
    el.setSelectionRange = function(){ nbCaretEnd(ed); };
    el.select = function(){
      if(document.activeElement!==el){ try{ el.focus({ preventScroll:true }); }catch(e){} }
      try{ const s = window.getSelection(), r = document.createRange(); r.selectNodeContents(el); s.removeAllRanges(); s.addRange(r); }catch(e){}
    };
    el.addEventListener('beforeinput', (e)=>{
      if(ed.composing || e.isComposing) return;
      const it = e.inputType || '';
      if(it==='insertCompositionText') return;
      ed.wlDel = null;
      if(it==='historyUndo'){ e.preventDefault(); nbUndo(ed); return; }
      if(it==='historyRedo'){ e.preventDefault(); nbRedo(ed); return; }
      if(it==='formatBold' || it==='formatItalic' || it==='formatUnderline'){ e.preventDefault(); nbMark(ed, it==='formatBold' ? 'b' : (it==='formatItalic' ? 'i' : 'u')); return; }
      if(/^format/.test(it)){ e.preventDefault(); return; }               // no fonts, colors or alignment
      if(it==='insertUnorderedList' || it==='insertOrderedList'){ e.preventDefault(); nbBlockCmd(ed, it==='insertOrderedList' ? 'ol' : 'li'); return; }
      if(it==='insertLink' || it==='insertHorizontalRule' || it==='insertTranspose'){ e.preventDefault(); return; }
      if(it==='insertParagraph' || it==='insertLineBreak'){ e.preventDefault(); nbEnter(ed); return; }
      if(/^insertFrom/.test(it)){ e.preventDefault(); return; }           // paste is ours (below); drops are refused
      if(it==='insertText'){
        let data = e.data;
        if(data==null && e.dataTransfer){ try{ data = e.dataTransfer.getData('text/plain'); }catch(x){} }
        if(data==null) return;
        if(data===' ' && nbQuickHead(ed)){ e.preventDefault(); return; }
        const q = nbQuick(ed);
        if(/[\n\r\u2063]/.test(data) || ed.pending || !q || q.cross || ed.len + 2*data.length + 4 > NB_MAX || nbWlEdge(ed)){ e.preventDefault(); nbTypeText(ed, data); }
        return;
      }
      if(/^delete/.test(it)){
        const q = nbQuick(ed);
        if(!q) return;
        const back = /Backward/.test(it);
        if(!q.collapsed && q.cross){ e.preventDefault(); nbDel(ed, back ? -1 : 1); return; }
        if(q.collapsed && (q.cross || (back && q.atStart) || (!back && q.atEnd))){ e.preventDefault(); nbDel(ed, back ? -1 : 1); return; }
        if(back) ed.wlDel = nbWlTailDel(ed);
      }
    });
    el.addEventListener('keydown', (e)=>{
      if(e.isComposing || e.keyCode===229) return;
      const k = e.key, mod = NB_MAC ? e.metaKey : e.ctrlKey;
      const hk = nbHeadKey(e);
      if(hk!=null){ e.preventDefault(); nbHeadCmd(ed, hk); return; }
      if(mod && !e.altKey){
        const lk = k && k.length===1 ? k.toLowerCase() : k;
        if(!e.shiftKey && (lk==='b' || lk==='i' || lk==='u')){ e.preventDefault(); nbMark(ed, lk); return; }
        if(!e.shiftKey && lk==='k' && ed.ctx==='review'){ e.preventDefault(); nbWlToggle(ed); return; }
        if(e.shiftKey && (e.code==='Digit8' || k==='*' || k==='8')){ e.preventDefault(); nbBlockCmd(ed, 'li'); return; }
        if(e.shiftKey && (e.code==='Digit7' || k==='&' || k==='7')){ e.preventDefault(); nbBlockCmd(ed, 'ol'); return; }
        if(lk==='z'){ e.preventDefault(); if(e.shiftKey) nbRedo(ed); else nbUndo(ed); return; }
        if(lk==='y' && !NB_MAC){ e.preventDefault(); nbRedo(ed); return; }
      }
      if(k==='Enter' && !e.metaKey && !e.ctrlKey && !e.altKey){ e.preventDefault(); nbEnter(ed); return; }
      if((k==='Backspace' || k==='Delete') && !e.metaKey && !e.ctrlKey && !e.altKey){
        const q = nbQuick(ed);
        if(!q) return;
        const back = k==='Backspace';
        if(!q.collapsed && q.cross){ e.preventDefault(); nbDel(ed, back ? -1 : 1); return; }
        if(q.collapsed && (q.cross || (back && q.atStart) || (!back && q.atEnd))){ e.preventDefault(); nbDel(ed, back ? -1 : 1); }
        return;
      }
      if(/^Arrow(Left|Up|Right|Down)$/.test(k) && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey
        && nbEdgeLine(ed, k==='ArrowLeft' || k==='ArrowUp' ? -1 : 1)){ e.preventDefault(); return; }
      if(k==='Escape' && ed.ctx==='review'){ e.preventDefault(); e.stopPropagation(); ed.el.blur(); }     // back to the board's keys
    });
    el.addEventListener('input', (e)=>{
      if(ed.firing || ed.composing || e.isComposing) return;
      nbNormalize(ed);
      const t = el.value;
      if(t.length > NB_MAX && ed.good){ nbRestore(ed, ed.good); nbSay(ed, NB_LIMIT_MSG); return; }
      ed.good = { text:t, sel:ed.lastSel };
      ed.pending = null;
      if(ed.wlDel){ const l = ed.wlDel; ed.wlDel = null; nbWlTail(ed, l); }
      nbAfter(ed, t, false);
      nbSnapSoon(ed);
    });
    el.addEventListener('compositionstart', ()=>{ ed.composing = true; });
    el.addEventListener('compositionend', ()=>{
      ed.composing = false;
      setTimeout(()=>{ if(!ed.composing) el.dispatchEvent(new Event('input', { bubbles:true })); }, 0);
    });
    el.addEventListener('paste', (e)=>{
      e.preventDefault();
      const dt = e.clipboardData;
      if(!dt) return;
      let html = '', txt = '';
      try{ html = dt.getData('text/html') || ''; txt = dt.getData('text/plain') || ''; }catch(x){}
      let frag = null, plain = false;
      if(html){ try{ frag = nbFromHtml(html); }catch(x){ frag = null; } }
      if(ed.ctx!=='review' && frag) frag.forEach(b=>{ if(b.runs) b.runs.forEach(r=>{ delete r.l; }); });     // a word link is a move of this game: the words, elsewhere
      if((!frag || !frag.length) && txt){ frag = nbFromPlain(txt, true); plain = true; }
      if(!frag || !frag.length) return;            // a picture or a file: notes don't take them
      const inL = nbWlInside(ed);
      if(inL) frag.forEach(b=>{ if(b.runs) b.runs.forEach(r=>{ if(!r.l) r.l = inL; }); });     // inside a link, as typing there
      ed.pending = null;
      nbInsertFrag(ed, frag, plain);
    });
    el.addEventListener('dragover', (e)=> e.preventDefault());
    el.addEventListener('drop', (e)=> e.preventDefault());
    const copy = (e, cut)=>{
      const r = nbRead(ed);
      if(!r.a || !e.clipboardData) return;
      const B = r.blocks, a = nbClampPos(B, r.a), f = nbClampPos(B, r.f);
      const s = nbCmp(a, f) <= 0 ? a : f, z = s===a ? f : a;
      if(!nbCmp(s, z)) return;
      const frag = nbSliceBlocks(B, s, z);
      e.preventDefault();
      try{ e.clipboardData.setData('text/plain', nbFragPlain(frag)); e.clipboardData.setData('text/html', nbFragHtml(frag, ed.ctx==='review')); }catch(x){}
      if(cut) nbDel(ed, 0);
    };
    el.addEventListener('copy', (e)=> copy(e, false));
    el.addEventListener('cut', (e)=> copy(e, true));
    // the diagram islands' buttons; a click on a divider line puts the caret just after it (the
    // start of the next line, or past it when it ends the note), where Backspace removes it
    el.addEventListener('mousedown', (e)=>{
      if(e.target.closest && e.target.closest('.nb-dg button')){ e.preventDefault(); return; }
      const hr = e.target.closest && e.target.closest('.nb-hr');
      if(!hr || hr.parentNode!==el || e.button!==0) return;
      e.preventDefault();
      if(document.activeElement!==el){ try{ el.focus({ preventScroll:true }); }catch(x){ el.focus(); } }
      nbNormalize(ed);
      const k = nbIslandIndex(ed, hr);
      if(k < 0) return;
      const p = k+1 < el.childNodes.length ? { k:k+1, o:0 } : { k, o:1 };
      ed.pending = null;
      nbSetSel(ed, p, p);
    });
    el.addEventListener('click', (e)=>{
      const t = e.target, isl = t.closest && t.closest('.nb-dg');
      if(!isl || isl.parentNode!==el) return;
      const dg = nbDgData.get(isl);
      if(!dg) return;
      if(t.closest('.nb-dg-x')){ e.preventDefault(); nbRemoveIsland(ed, isl); return; }
      if(t.closest('.nb-dg-open')){ e.preventDefault(); nbOpenFromPopup(dg); return; }
      if(ed.ctx==='review' && (t.closest('.nb-dg-go') || t.closest('.nb-board-wrap'))){ e.preventDefault(); nbGoDiagram(dg, isl); }
    });
    el.addEventListener('blur', ()=>{ const r = nbRead(ed); if(r.a) ed.lastSel = { a:r.a, f:r.f }; });
    NB_EDS.push(ed);
    nbLoad(ed, '');
    return ed;
  }
  document.addEventListener('selectionchange', ()=>{
    NB_EDS.forEach(ed=>{
      if(ed.raf) return;
      ed.raf = requestAnimationFrame(()=>{
        ed.raf = 0;
        const r = nbRead(ed);
        if(r.a){
          ed.lastSel = { a:r.a, f:r.f };
          if(ed.pending && (nbCmp(ed.pending.at, r.a) || nbCmp(r.a, r.f))) ed.pending = null;
          nbWlFollow(ed, r);
        }
        nbBarState(ed, r);
      });
    });
  });
  function nbFragPlain(frag){
    let n = 0;
    return frag.map(b=>{
      if(b.t==='dg'){ n = 0; return nbSerDiagram(b.dg); }
      if(b.t==='hr'){ n = 0; return '---'; }
      const t = nbRunsText(b.runs);
      if(b.t==='ol'){ n++; return n+'. '+t; }
      n = 0;
      return b.t==='li' ? '- '+t : t;
    }).join('\n');
  }
  // A heading as <h1>-<h4> by its level, a divider as <hr>, a color as data-nb-c (what our paste
  // reads back; other apps get the text without it), and from the review's note a word link as
  // data-nb-l, with its game: pasted into that game's note it stays a link (nbWlPasted)
  function nbFragHtml(frag, review){
    const esc = (s)=> String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const gid = review ? nbWlGame() : '';
    const inl = (runs)=> runs.map(r=>{
      let h = esc(r.text);
      if(r.i) h = '<i>'+h+'</i>';
      if(r.b) h = '<b>'+h+'</b>';
      if(r.u) h = '<u>'+h+'</u>';
      if(r.l && gid) h = '<a data-nb-l="'+gid+'|'+r.l+'">'+h+'</a>';      // both checked: a game's id, NB_WL_REF
      if(r.c && NB_TC_RE.test(r.c)) h = '<span data-nb-c="'+r.c+'">'+h+'</span>';
      return h;
    }).join('');
    let out = '', list = null;
    const close = ()=>{ if(list){ out += '</'+list+'>'; list = null; } };
    frag.forEach(b=>{
      if(b.t==='li' || b.t==='ol'){
        const L = b.t==='li' ? 'ul' : 'ol';
        if(list!==L){ close(); out += '<'+L+'>'; list = L; }
        out += '<li>'+inl(b.runs)+'</li>';
        return;
      }
      close();
      if(b.t==='dg') out += '<p>'+esc(nbSerDiagram(b.dg))+'</p>';
      else if(b.t==='hr') out += '<hr>';
      else if(b.t==='h') out += '<h'+nbLv(b)+'>'+inl(b.runs)+'</h'+nbLv(b)+'>';
      else out += '<p>'+(b.runs.length ? inl(b.runs) : '<br>')+'</p>';
    });
    close();
    return out;
  }

  // ---- diagrams from the review ----
  function nbCodeOf(hex){
    const h = String(hex || '').toLowerCase();
    for(const c in NB_CODES) if(NB_CODES[c]===h) return c;
    return 'G';
  }
  // The node's position with its marks as shown (the profile's colors, or
  // the stored ones in Default), its label, its place in the game, the
  // board's orientation.
  function nbDgFromNode(node){
    if(!node || !nbValidFen(node.fen)) return null;
    const lab = hvNodeLabel(node);
    const dg = { label: NB_LABEL_RE.test(lab) ? lab : '', fen:node.fen, arrows:[], squares:[], ply:null, line:null,
      flip: !!(HV_STATE && HV_STATE.flipped), extra:[] };
    let ref = hvNodeRef(node);
    for(let x = node; x; x = x.parent) if(x.calc) ref = null;          // a Capture Calculator scratch move: its position only (its line goes when it ends)
    if(ref && ref.ply!=null) dg.ply = ref.ply;
    else if(ref && ref.line && ref.line.length >= 2 && ref.line.length <= 61) dg.line = ref.line.slice();
    const m = node.marks;
    if(m){
      const prof = m.noProfile ? null : annoResolveColors(m, annoProfile());
      m.arrows.forEach((a, i)=>{
        if(dg.arrows.length >= 24 || a.from===a.to || a.from==null || a.to==null) return;
        dg.arrows.push({ c:nbCodeOf(prof ? prof.arrows[i] : a.color), f:idxToAlg(a.from), t:idxToAlg(a.to) });
      });
      Object.keys(m.squares).forEach(k=>{
        if(dg.squares.length >= 32) return;
        dg.squares.push({ c:nbCodeOf(prof ? prof.squares[k] : m.squares[k]), s:idxToAlg(Number(k)) });
      });
    }
    return dg;
  }
  function nbReviewEd(){ return nbEdOf(document.getElementById('hv-note')); }
  // A short confirmation over the side panel's active pane (wide), or near
  // the bottom of the screen (phone, where the panes run down the page).
  function nbToast(msg, ms){          // ms: a longer one, that may take two lines (how long it stays)
    let t = document.getElementById('nb-toast');
    if(!t){ t = nbEl('div', 'nb-toast'); t.id = 'nb-toast'; t.setAttribute('role', 'status'); }
    const tabs = document.getElementById('hv-tabs');
    const host = tabs && tabs.offsetParent && window.innerWidth >= 900 ? tabs : document.body;
    if(t.parentNode!==host) host.appendChild(t);
    t.classList.toggle('nb-toast-in', host!==document.body);
    t.classList.toggle('is-long', !!ms);
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(()=> t.classList.remove('show'), ms || 2200);
  }
  // Into the review's note at the remembered caret (else at the end).
  function nbInsertBlocks(frag){
    const ed = nbReviewEd();
    if(!ed || !HV_STATE || typeof hvNote==='undefined' || !hvNote || !frag.length) return false;
    hvUnfoldNotes();                     // folded (three columns): it opens, so what's added is seen
    const B0 = nbFromDom(ed.el).blocks;
    if(B0.filter(b=> b.t==='dg').length + frag.filter(b=> b.t==='dg').length > NB_MAX_DG){
      nbSay(ed, 'A note holds up to 20 diagrams.');
      if(!hvPaneShown('notes')) nbToast('A note holds up to 20 diagrams.');
      return false;
    }
    let at;
    const L = document.activeElement===ed.el ? null : ed.lastSel;
    if(document.activeElement===ed.el){ const r = nbRead(ed); if(r.a){ const p = nbCmp(r.a, r.f) >= 0 ? r.a : r.f; at = { a:p, f:p }; } }
    if(!at && L){ const p = nbCmp(L.a, L.f) >= 0 ? L.a : L.f; at = { a:p, f:p }; }
    if(!at){
      const lb = B0[B0.length-1];
      const p = lb && lb.t==='p' && !lb.runs.length ? { k:B0.length-1, o:0 } : nbEndPos(B0);
      at = { a:p, f:p };
    }
    const ok = nbInsertFrag(ed, frag, false, { sel:at, whole:true });
    if(!ok){ if(!hvPaneShown('notes')) nbToast(NB_LIMIT_MSG); return false; }
    if(!hvPaneShown('notes')) nbToast('Added to your notes');
    else {
      const isl = ed.el.querySelectorAll('.nb-dg');
      const tgt = ed.lastSel && ed.el.childNodes[ed.lastSel.a.k];
      const el = tgt && tgt.nodeType===1 ? tgt : isl[isl.length-1];
      if(el){ const d = el.getBoundingClientRect().bottom - ed.el.getBoundingClientRect().bottom; if(d > 0) ed.el.scrollTop += d + 8; }
    }
    return true;
  }
  function nbInsertDiagram(node){
    node = node || (typeof hvNode==='function' ? hvNode() : null);
    const dg = nbDgFromNode(node);
    return dg ? nbInsertBlocks([{ t:'dg', dg }]) : false;
  }
  // A variation, kept: a diagram of the position it leaves from (with that
  // position's marks), then the line's moves as text.
  function nbInsertLine(varRoot){
    if(!varRoot || !varRoot.parent) return false;
    const base = varRoot.parent, ucis = [];
    for(let n = varRoot; n && !n.calc && ucis.length < 60; n = n.children[0]) ucis.push(n.uci);      // (never into the Capture Calculator's scratch moves)
    const frag = [];
    const dg = nbDgFromNode(base);
    if(dg) frag.push({ t:'dg', dg });
    const line = hvSanLine(base, ucis, 60);
    if(line) frag.push({ t:'p', runs:[nbRun(line)] });
    return nbInsertBlocks(frag);
  }
  function nbDgRef(dg){ return dg.line ? { line:dg.line.slice() } : (dg.ply!=null ? { ply:dg.ply } : null); }
  // Does the ref lead to the diagram's position in this game? (checked
  // before any variation is rebuilt)
  function nbRefMatches(ref, fen){
    const S = HV_STATE, f4 = nbFen4(fen);
    if(!S || !ref) return false;
    if(ref.ply!=null){
      if(ref.ply > S.main.length) return false;
      return (ref.ply===0 ? S.root : S.main[ref.ply-1]).fen4===f4;
    }
    const bp = ref.line[0];
    if(bp > S.main.length) return false;
    let st = (bp===0 ? S.root : S.main[bp-1]).state, ply = bp;
    for(const u of ref.line.slice(1)){
      try{ st = pzApplyUCI(st, u).next; }catch(e){ return false; }
      ply++;
    }
    return nbFen4(pzStateToFEN(st, ply))===f4;
  }
  function nbCopyMarks(n, dg){
    if(!n || (!dg.arrows.length && !dg.squares.length)) return;
    const m = hvMarksOf(n);
    if(hasMarks(m)) return;
    dg.arrows.forEach(a=> m.arrows.push({ from:nbAlgIdx(a.f), to:nbAlgIdx(a.t), color:NB_CODES[a.c] }));      // stored colors: profiles leave them alone
    dg.squares.forEach(q=>{ m.squares[nbAlgIdx(q.s)] = NB_CODES[q.c]; });
    if(typeof hvRedraw==='function') hvRedraw();
  }
  function nbFindMain(fen){
    const S = HV_STATE, f4 = nbFen4(fen);
    if(!S) return null;
    return [S.root].concat(S.main).find(x=> x.fen4===f4) || null;
  }
  function nbGoDiagram(dg, isl){
    if(!HV_STATE) return false;
    const ref = nbDgRef(dg);
    let n = null;
    if(ref && nbRefMatches(ref, dg.fen)) n = hvGoRef(ref);
    if(!n){ n = nbFindMain(dg.fen); if(n) hvGoNode(n); }
    const b = isl && isl.querySelector('.nb-dg-go');
    if(!n){
      if(b){ b.textContent = 'This position isn\u2019t in the game'; b.classList.add('is-miss'); clearTimeout(b._t); b._t = setTimeout(()=>{ b.textContent = 'Go to position'; b.classList.remove('is-miss'); }, 4000); }
      return false;
    }
    nbCopyMarks(n, dg);
    if(typeof hvRevealBoard==='function') hvRevealBoard();
    return true;
  }
  function nbOpenFromPopup(dg){
    if(!gnEd || !gnEd.F || !gnEd.F.game) return;
    const g = gnEd.F.game, ref = nbDgRef(dg);
    gnCloseEditor(true);
    Promise.resolve(ghOpenGame(g, ref ? { at:ref } : undefined)).then(()=>{
      if(!HV_STATE || HV_STATE.game.id!==g.id) return;
      let n = HV_STATE.cur;
      if(n.fen4!==nbFen4(dg.fen)){ n = nbFindMain(dg.fen); hvGoNode(n || HV_STATE.root); }
      if(n) nbCopyMarks(n, dg);
    }).catch(()=>{});
  }

  nbMount(document.getElementById('hv-note'), { context:'review', barHost:document.querySelector('#hv-pane-notes .hv-notes-head') });
  nbMount(document.getElementById('gn-text'), { context:'popup' });
  document.getElementById('hv-note-label').addEventListener('click', (e)=>{ e.preventDefault(); hvLrShow(false); hvUnfoldNotes(); nbFocus(nbReviewEd()); });

