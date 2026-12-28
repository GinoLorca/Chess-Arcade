  /* ---- Editing: the editor over the list, and the review's Notes field.
     Both autosave; a textarea the user is typing in is never overwritten
     (if the stored note changed underneath, that text is kept as the
     conflict when this one is saved). ---- */
  function gnField(ta){ return { ta, gid:null, game:null, saved:'', base:'', timer:0, undo:null, undoTimer:0 }; }
  function gnFieldLoad(F, game){
    F.gid = game.id; F.game = game;
    F.base = gnNoteText(game.id);
    F.ta.value = F.base;
    F.saved = F.ta.value;       // read back: a stored text the editor would write differently isn't an edit
    F.undo = null;
  }
  function gnFieldSave(F){
    if(!F || !F.gid) return;
    clearTimeout(F.timer);
    const v = F.ta.value;
    if(v===F.saved) return;
    const nv = nbBlank(v) ? '' : v;
    const n = GN.notes[F.gid], cur = n ? n.text : '';
    const stash = cur && cur!==F.base && cur!==nv ? { text:cur, at:n.updatedAt, mine:false } : null;
    gnSetNote(F.gid, v, F.game);
    if(stash && GN.notes[F.gid]){ GN.notes[F.gid].conflict = stash; gnPersist(); }
    F.saved = v;
    F.base = gnNoteText(F.gid);
    if(cur && !F.base){
      F.undo = cur;
      clearTimeout(F.undoTimer);
      F.undoTimer = setTimeout(()=>{ F.undo = null; gnRenderField(F); }, 10000);
    } else if(F.base) F.undo = null;
  }
  function gnFieldRefresh(F){
    if(!F || !F.gid) return;
    const cur = gnNoteText(F.gid);
    if(F.ta.value===F.saved && cur!==F.base){ F.ta.value = cur; F.saved = F.ta.value; F.base = cur; }
  }
  function gnStatusText(gid){
    const again = gnEd && gnEd.warned && gnUnsaved ? ' Close again to leave it unsaved on this device.' : '';
    if(gnStore==='blocked') return 'This browser isn\u2019t letting the app save. Copy your note somewhere safe.'+again;
    if(gnStore==='full') return 'Couldn\u2019t save on this device: its storage is full.'+(again ? ' Copy your note somewhere safe, or free up space (uploaded backgrounds and sounds take the most) and try again.'+again : '');
    const n = GN.notes[gid], tok = !!getLichessToken();
    if(!n || (!n.text && !n.link)) return tok ? '' : 'Notes are saved on this device. Connect Lichess in Settings to keep them on all your devices.';
    if(!tok) return 'Saved on this device. Connect Lichess in Settings to keep your notes on all your devices.';
    if(n.link && n.pushedAt >= n.updatedAt) return 'Saved \u00b7 synced with Lichess '+relTime(GN.sync.lastSync || Date.now())+'.';
    if(gnSyncState.status==='scope') return 'Saved on this device. To sync notes, the Lichess token needs study:read and study:write.';
    if(gnSyncState.status==='error') return 'Saved on this device. Couldn\u2019t reach Lichess to sync; it\u2019ll try again.';
    return 'Saved on this device.';
  }
  function gnRenderField(F){
    if(!F || !F.gid) return;
    if(F.op) return hvOpxStatus(F);          // an opening note: its own quieter line
    const st = document.getElementById(F===hvNote ? 'hv-note-status' : 'gn-status');
    if(!st) return;
    const n = GN.notes[F.gid];
    const msg = F.undo ? '' : gnStatusText(F.gid) + (F===hvNote && n && n.conflict ? ' There\u2019s another version of this note: open it from Game History to choose.' : '');
    const sig = F.undo ? 'undo:'+F.gid : 'msg:'+msg;
    if(st.dataset.sig!==sig){         // unchanged: left alone, so a click on Undo can't lose its button
      st.dataset.sig = sig;
      st.textContent = msg;
      if(F.undo){
        st.appendChild(document.createTextNode('Note deleted. '));
        const b = ghEl('button', 'btn-link', 'Undo');
        b.type = 'button';
        b.addEventListener('mousedown', e=> e.preventDefault());    // keeps the focus (and the caret) in the note
        b.addEventListener('click', ()=>{ if(!F.undo) return; F.ta.value = F.undo; F.undo = null; gnFieldSave(F); gnRenderField(F); F.ta.focus(); });
        st.appendChild(b);
      }
    }
    if(F===(gnEd && gnEd.F)) gnRenderConflict(F.gid);
  }
  function gnRenderConflict(gid){
    const box = document.getElementById('gn-conflict'), n = GN.notes[gid], c = n && n.conflict;
    box.hidden = !c;
    if(!c) return;
    // The box holds either this device's own text (mine) or another
    // device's; the buttons say which one they keep.
    let msg, use, keep;
    if(c.mine){
      msg = c.lost ? 'Your version, saved here '+relTime(c.at)+', was replaced by a newer one from another device or tab. It\u2019s kept below.'
        : 'Your previous version, from '+relTime(c.at)+', is kept below.';
      use = 'Use my version'; keep = 'Discard mine';
    } else if(!n.text){
      msg = 'You deleted this note, but another device had saved a version '+relTime(c.at)+' that you hadn\u2019t seen.';
      use = 'Restore it'; keep = 'Keep it deleted';
    } else {
      msg = 'Another device saved a different version '+relTime(c.at)+'.';
      use = 'Use that version'; keep = 'Keep mine';
    }
    document.getElementById('gn-conflict-msg').textContent = msg;
    nbShowText(document.getElementById('gn-conflict-text'), c.text);
    document.getElementById('gn-use-other').textContent = use;
    document.getElementById('gn-keep').textContent = keep;
  }
  function gnRefreshFields(){
    if(gnEd){ gnFieldRefresh(gnEd.F); gnRenderField(gnEd.F); }
    if(hvNote){ gnFieldRefresh(hvNote); gnRenderField(hvNote); }
    hvOpxFields().forEach(F=>{ gnFieldRefresh(F); gnRenderField(F); });
    if(ghgF){ gnFieldRefresh(ghgF); gnRenderField(ghgF); }
    if(GH_LC && GH_LC.F) gnFieldRefresh(GH_LC.F);      // the line card's idea (a field you're typing in is left alone)
    if(typeof hvLrDraw==='function') hvLrDraw();        // Larry's review, from another device (not while you edit it)
    hvAnnRefresh();
    ghClampBoxSync();             // an open CLAMP box's list
  }
  var gnOverlay = document.getElementById('gn-overlay');
  var gnTextEl = document.getElementById('gn-text');
  function gnSumText(g){
    const u = ghMe(), P = ghPlayers(g, u), r = ghGameResult(g, u);
    const bits = ['vs '+ghOppName(P.opp)+(P.opp.rating!=null ? ' ('+P.opp.rating+')' : ''), r==='win' ? 'WON' : (r==='loss' ? 'LOST' : 'DRAW')];
    const fam = ghFamily(g), eco = g.opening && g.opening.eco;
    if(fam) bits.push((eco ? eco+' ' : '')+fam);
    else if(!ghIsStd(g)) bits.push(ghVariantLabel(g.variant));
    bits.push(ghTcLabel(g)+' '+(g.rated ? 'Rated' : 'Casual'));
    if(g.createdAt) bits.push(ghFormatDate(g.createdAt));
    return bits.join(' \u00b7 ');
  }
  function gnOpenEditor(game){
    if(!game || !gnIdOk(game.id)) return;
    if(gnEd) gnCloseEditor(true);
    gnEd = { F:gnField(gnTextEl) };
    gnFieldLoad(gnEd.F, game);
    document.getElementById('gn-sum').textContent = gnSumText(game);
    gnRenderField(gnEd.F);
    gnOverlay.classList.add('active');
    // Opened to read first: a note shows from its top. On a touch screen a
    // written note isn't focused (no keyboard over it) until a tap in it;
    // an empty one is ready to type. With a keyboard the caret waits at
    // the end, for adding to the note.
    const card = gnOverlay.querySelector('.modal-card');
    const coarse = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
    if(!coarse || !gnTextEl.value){
      gnTextEl.focus({ preventScroll:true });
      const L = gnTextEl.value.length;
      try{ gnTextEl.setSelectionRange(L, L); }catch(e){}
    }
    gnTextEl.scrollTop = 0;
    card.scrollTop = 0;
  }
  function gnCloseEditor(quiet){
    if(!gnEd) return;
    const F = gnEd.F;
    gnFieldSave(F);
    if(gnUnsaved) gnPersist();          // try again: space may have been freed
    if(gnUnsaved && !quiet && !gnEd.warned && gnHasNote(F.gid)){
      // Nothing is saved on this device: the text stays open, with the
      // warning, until the user closes again.
      gnEd.warned = true;
      gnRenderField(F);
      F.ta.focus({ preventScroll:true });
      return;
    }
    clearTimeout(F.undoTimer);
    gnEd = null;
    gnOverlay.classList.remove('active');
    if(currentView==='history') ghRender();
    if(!quiet){
      const b = [...document.querySelectorAll('#view-history .gh-note-btn[data-gid="'+F.gid+'"]')].find(x=> x.offsetParent);
      if(b) b.focus({ preventScroll:true });
    }
    if(getLichessToken() && gnHasPending()) gnScheduleSync(800);
  }
  gnTextEl.addEventListener('input', ()=>{
    if(!gnEd) return;
    const F = gnEd.F;
    clearTimeout(F.timer);
    F.timer = setTimeout(()=>{ gnFieldSave(F); gnRenderField(F); }, 600);
    if(F.undo && gnTextEl.value.trim()){ F.undo = null; gnRenderField(F); }
  });
  gnTextEl.addEventListener('blur', ()=>{ if(gnEd){ gnFieldSave(gnEd.F); gnRenderField(gnEd.F); } });
  document.getElementById('gn-done').addEventListener('click', ()=> gnCloseEditor());
  document.getElementById('gn-close').addEventListener('click', ()=> gnCloseEditor());
  gnOverlay.addEventListener('click', e=>{ if(e.target===gnOverlay) gnCloseEditor(); });
  document.getElementById('gn-open-game').addEventListener('click', ()=>{
    if(!gnEd) return;
    const g = gnEd.F.game;
    gnCloseEditor(true);
    ghOpenGame(g);
  });
  // A note's other version (the conflict box): use it, or keep this one. The
  // pop-up's buttons and the opening notes' (hvOpxStatus) both come here.
  function gnUseOther(F){
    gnFieldSave(F);
    const n = GN.notes[F.gid];
    if(!n || !n.conflict) return;
    const other = n.conflict.text, cur = n.text, at = n.updatedAt, wasMine = !!n.conflict.mine;
    gnSetNote(F.gid, other, F.game);
    // the text it replaces goes into the box, owned by whoever owned it
    n.conflict = cur && cur!==other ? { text:cur, at, mine:!wasMine } : null;
    gnPersist();
    F.ta.value = n.text;
    F.saved = F.ta.value;
    F.base = n.text;
    gnRenderField(F);
  }
  function gnKeepMine(F){
    const n = GN.notes[F.gid];
    if(n && n.conflict){ n.conflict = null; gnPersist(); }
    gnRenderField(F);
  }
  document.getElementById('gn-use-other').addEventListener('click', ()=>{ if(gnEd) gnUseOther(gnEd.F); });
  document.getElementById('gn-keep').addEventListener('click', ()=>{ if(gnEd) gnKeepMine(gnEd.F); });
  // While the editor is open it has the keyboard: Escape and Cmd/Ctrl+Enter
  // save and close, and nothing reaches the shortcuts underneath. Keys
  // inside the pop-up reach the note editor's own handler first (bold,
  // lists, undo), then stop at the overlay.
  document.addEventListener('keydown', e=>{
    if(!gnOverlay.classList.contains('active')) return;
    if(e.key==='Escape' || (e.key==='Enter' && (e.metaKey || e.ctrlKey))){ e.preventDefault(); e.stopImmediatePropagation(); gnCloseEditor(); return; }
    if(e.target && e.target.nodeType===1 && gnOverlay.contains(e.target)) return;
    e.stopImmediatePropagation();
  }, true);
  gnOverlay.addEventListener('keydown', e=> e.stopPropagation());
  // The review's Notes field (#hv-note): hvOpen loads it, leaving the review
  // (or opening another game) flushes it.
  function hvNoteLoad(game){
    hvNote = gnField(document.getElementById('hv-note'));
    gnFieldLoad(hvNote, game);
    gnRenderField(hvNote);
    hvOpxLoad(game);
  }
  function hvNoteFlush(){
    try{ hvAnnSave(); }catch(e){}       // the analysis on the board, before HV_STATE moves on
    const ops = hvOpxFlush();
    if(!hvNote && !ops) return;
    if(hvNote){ gnFieldSave(hvNote); clearTimeout(hvNote.undoTimer); hvNote = null; }
    if(getLichessToken() && gnHasPending()) gnScheduleSync(800);
  }
  (function(){
    const ta = document.getElementById('hv-note');
    ta.addEventListener('input', ()=>{
      if(!hvNote) return;
      const F = hvNote;
      clearTimeout(F.timer);
      F.timer = setTimeout(()=>{ gnFieldSave(F); gnRenderField(F); }, 600);
      if(F.undo && ta.value.trim()){ F.undo = null; gnRenderField(F); }
    });
    ta.addEventListener('blur', ()=>{ if(hvNote){ gnFieldSave(hvNote); gnRenderField(hvNote); } });
  })();

