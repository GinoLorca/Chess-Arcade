  /* ---- Larry's review (2026-11-08, the user: "paste this analysis into the field, and all the move orders are linkable ...
     I go through analysis on ChatGPT, and then I have to go back through different windows"). Larry is the ChatGPT coach the
     user reviews games with. His reply is pasted once and kept with the game as an lr-<game> record, synced like a note; it
     shows beside the board as text only (never HTML), every move in it a link like Notes' (HV_MV_EDS: the same reading, the
     same click). The first line is his title, "1. Opening ..." lines are headings, a line in capitals is a label, a line with
     tabs is a row of a table, the rest are paragraphs. In the notes card as Notes | Larry Review. ---- */
  var hvLr = { editing:false, gid:null };
  const HV_LR_VIEW = 'wavyChessPrepNotesView';
  function hvLrId(){
    const S = HV_STATE, g = S && S.game;
    if(!g || g._puzzle || g._practice || g._model) return null;
    const id = 'lr-'+String(g.id);
    return gnIsLr(id) ? id : null;
  }
  function hvLrNorm(t){
    return String(t || '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u200b\u2060\ufeff]/g, '')
      .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  // A line's inline marks, as ChatGPT's copy button writes them (Markdown): **bold** and __bold__ kept bold, *italic*
  // italic, `code` and [text](link) as their text, \* and the like as the character. Text nodes only, never HTML.
  var HV_LR_INL = /\\([\\`*_{}\[\]()#+\-.!|>~])|\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`|\[([^\]]+)\]\([^)\s]*\)|(^|[^\w*])\*(?!\s)([^*]+?)\*(?!\w)/g;
  function hvLrInline(el, s){
    const re = new RegExp(HV_LR_INL.source, 'g'), add = (t)=> el.appendChild(document.createTextNode(t));
    let at = 0, m;
    while((m = re.exec(s))){
      if(m.index > at) add(s.slice(at, m.index));
      if(m[1]) add(m[1]);
      else if(m[2] || m[3]){ const b = document.createElement('strong'); b.textContent = (m[2] || m[3]).replace(/\\(.)/g, '$1'); el.appendChild(b); }
      else if(m[4]) add(m[4]);
      else if(m[5]) add(m[5]);
      else { if(m[6]) add(m[6]); const i = document.createElement('em'); i.textContent = m[7]; el.appendChild(i); }
      at = re.lastIndex;
    }
    if(at < s.length) add(s.slice(at));
    return el;
  }
  // His reply as blocks: plain text as ChatGPT's page shows it, or the Markdown its copy button gives. The first line his
  // title; "#" lines and "1. Opening ..." lines headings; a line in capitals a label; a table's rows ("|" or tabs); "-"
  // bullets; the rest paragraphs. Rules, code fences and pictures are left out.
  function hvLrBlocks(box, text){
    box.textContent = '';
    let first = true, gap = false;
    const cellsRow = (cells)=>{
      // its cells with a space between, so a move in one isn't run into the next
      const el = hvEl('div', 'hv-lr-row');
      cells.forEach((c, i)=>{ if(i) el.appendChild(document.createTextNode(' ')); el.appendChild(hvLrInline(hvEl('span', 'hv-lr-cell'), c.trim())); });
      return el;
    };
    text.split('\n').forEach(raw=>{
      let line = raw.trim().replace(/^>\s?/, '');
      if(!line || /^(```|~~~)/.test(line) || /^([-*_])(\s*\1){2,}$/.test(line) || /^!\[[^\]]*\]\([^)]*\)$/.test(line)){ gap = true; return; }
      let el;
      const hm = /^(#{1,6})\s+(.*)$/.exec(line);
      if(hm) line = hm[2].replace(/\s#+$/, '');
      if(/^\|.*\|$/.test(line) || (/\|/.test(line) && /^\|/.test(line))){
        if(/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(line)) return;      // the line under a table's head
        el = cellsRow(line.replace(/^\|/, '').replace(/\|$/, '').split('|'));
      }
      else if(raw.indexOf('\t')>=0) el = cellsRow(raw.split('\t'));
      else if(first) el = hvLrInline(hvEl('div', 'hv-lr-title'), line);
      else if(hm || (/^\d{1,2}\.\s+[A-Z][a-z]/.test(line) && !HV_MV_SAN.test(line.replace(/^\d{1,2}\.\s+/, '')))) el = hvLrInline(hvEl('h4', 'hv-lr-h'), line);
      else if(/^[-*+]\s+/.test(line)) el = hvLrInline(hvEl('p', 'hv-lr-p hv-lr-li'), line.replace(/^[-*+]\s+/, ''));
      else if(line.length > 3 && /[A-Z]/.test(line) && !/[a-z]/.test(line) && !/[*_`]/.test(line)) el = hvEl('div', 'hv-lr-k', line);
      else el = hvLrInline(hvEl('p', 'hv-lr-p'), line);
      if(gap && !first) el.classList.add('hv-lr-gap');
      gap = false; first = false;
      box.appendChild(el);
    });
  }
  function hvLrDraw(){
    const $ = (id)=> document.getElementById(id), id = hvLrId(), tab = $('hv-lr-tab');
    if(!tab) return;
    tab.hidden = !id;
    const gid = id ? id.slice(3) : '', G = HV_STATE && HV_STATE.game;
    if(!id){ dzDrawTab('', G); hvLrShow(false, true); return; }
    const t = gnNoteText(id), lv = dzOn() ? gnNoteText('lv-'+gid) : '', inp = $('hv-lr-in'), view = $('hv-lr');          // lv: Larry-Duet's review below yours
    const mac = dzDrawTab(gid, G);          // Larry-Duet's line at the top (waiting, off, did not pass a check ...); mac: the Mac has the game
    tab.classList.toggle('has-lr', !!t || !!lv);
    if(hvLr.gid!==id){ hvLr.gid = id; hvLr.editing = false; inp.value = ''; $('hv-lr-msg').textContent = ''; }
    // (nothing here yet: the box to paste a review into, but not while the Mac has the game: decision 10, 2026-11-30)
    const empty = !t && !lv, edit = hvLr.editing || (empty && !mac);
    // (the keyboard on one of the tab's own controls that this draw hides: the box after a paste or Save, Save, Cancel, Remove. Moved
    // below, once the buttons are drawn, never to the page's body and never onto the Ask: an Enter right after a paste must not ask
    // for a 70-minute review. The review of ba37a37, 2026-11-30)
    const fo = document.activeElement, wrap = $('hv-lr-wrap'), dzs = $('dz-state'), held = !!fo && fo!==document.body && !!wrap && wrap.contains(fo) && !(dzs && dzs.contains(fo));
    inp.hidden = !edit; view.hidden = edit || empty;
    if(!view.hidden && dzLrView(view, gid, t)) hvMvSoon();          // (Larry-Duet's added below what the tab held, after the divider)
    if(view.hidden) view._t = null;
    $('hv-lr-edit').hidden = $('hv-lr-del').hidden = edit || empty;
    { const U = dzUndoKs(gid), lp = !!dzLrParts(gid), u = $('hv-lr-undo'), k = U.two ? 'mine' : U.lk.length===1 ? U.lk[0] : '';          // (two sets of letters: Undo yours, Undo theirs, 2026-11-27; its tactics: Undo tactics, 2026-12-01)
      u.hidden = hvLr.editing || !(dzN(gid) || lp) || (!!U.tc && !U.lk.length && !lp);          // while anything of Larry-Duet's is on this game as it wrote it (its tactics alone: Undo tactics only)
      u.textContent = k ? (k==='mine' ? 'Undo yours' : 'Undo theirs') : 'Undo';
      u.dataset.k = k;
      u.title = k ? 'Take Larry-Duet\'s letters of '+(k==='mine' ? 'yours' : 'theirs')+' off this game, on all your devices.'+(U.two ? ' Its letters of theirs stay, and what you added or changed stays.' : U.tc ? ' Its tactics stay, and what you added or changed stays.' : ' What you added or changed stays.') : 'Take Larry-Duet\'s review and marks off this game, on all your devices. What you added or changed stays.';
      $('hv-lr-undo2').hidden = hvLr.editing || !U.two;
      $('hv-lr-undo3').hidden = hvLr.editing || !U.tc; }
    $('hv-lr-cancel').hidden = !hvLr.editing || (!t && !lv);
    $('hv-lr-save').hidden = !edit || !inp.value.trim();
    // (the line only when the box went because the Mac has the game, decision 10; else Edit, by what was just kept, or the tab's button)
    if(held && (fo.hidden || !fo.getClientRects().length)){
      const l = mac ? document.querySelector('#dz-state:not([hidden]) .dz-line[tabindex]:not(.dz-ask)') : null, e = $('hv-lr-edit');
      try{ (l || (!e.hidden && e.getClientRects().length ? e : tab)).focus({ preventScroll:true }); }catch(x){}
    }
  }
  function hvLrShow(on, quiet){
    const pane = document.getElementById('hv-pane-notes'), tab = document.getElementById('hv-lr-tab');
    on = !!on && !tab.hidden;
    pane.classList.toggle('is-lr', on);
    tab.setAttribute('aria-pressed', on ? 'true' : 'false');
    if(!quiet) try{ localStorage.setItem(HV_LR_VIEW, on ? 'larry' : 'notes'); }catch(e){}
    if(on) hvLrDraw();
    if(typeof DZ==='object' && DZ && DZ.off) hvRenderMoveList();          // (the bar says it's off only where the tab doesn't)
    hvMvSoon();
  }
  function hvLrSave(){
    const id = hvLrId(), inp = document.getElementById('hv-lr-in'), msg = document.getElementById('hv-lr-msg');
    if(!id) return;
    let t = hvLrNorm(inp.value);
    msg.textContent = '';
    if(t.length > GN_MAX){ t = t.slice(0, GN_MAX); msg.textContent = 'Longer than '+GN_MAX.toLocaleString('en-US')+' characters: the end of it wasn\'t kept.'; }
    if(!t) return;
    const lv = 'lv-'+id.slice(3), own = !gnNoteText(id) && hvLr.editing && !!gnNoteText(lv);          // Larry-Duet's own review edited: yours from now on, in the tab
    gnSetNote(id, t, HV_STATE.game);
    if(own) gnSetNote(lv, '', HV_STATE.game);
    hvLr.editing = false;
    inp.value = '';
    hvLrDraw();
  }
  (function hvLrWire(){
    const $ = (id)=> document.getElementById(id), inp = $('hv-lr-in');
    $('hv-lr-tab').addEventListener('click', ()=>{ hvUnfoldNotes(); hvLrShow(true); });
    // a paste into the empty box is kept at once; a paste while editing waits for Save
    inp.addEventListener('paste', ()=> setTimeout(()=>{ if(!hvLr.editing && inp.value.trim()) hvLrSave(); else hvLrDraw(); }, 0));
    inp.addEventListener('input', ()=>{ $('hv-lr-save').hidden = !inp.value.trim(); });
    $('hv-lr-save').addEventListener('click', hvLrSave);
    $('hv-lr-edit').addEventListener('click', ()=>{ const id = hvLrId(); if(!id) return; hvLr.editing = true; inp.value = gnNoteText(id) || gnNoteText('lv-'+id.slice(3)); hvLrDraw(); try{ inp.focus(); }catch(e){} });          // (yours; Larry-Duet's when the tab holds nothing of yours)
    $('hv-lr-cancel').addEventListener('click', ()=>{ hvLr.editing = false; inp.value = ''; hvLrDraw(); });
    $('hv-lr-del').addEventListener('click', ()=>{
      const id = hvLrId(), lv = id ? 'lv-'+id.slice(3) : '';
      if(id && !gnNoteText(id) && gnNoteText(lv)){ if(confirm('Remove the Larry-Duet review of this game? Its marks stay.')){ gnSetNote(lv, '', HV_STATE.game); hvLr.editing = false; inp.value = ''; hvLrDraw(); } return; }
      if(!id || !confirm(gnNoteText(lv) ? 'Remove the review you pasted? The Larry-Duet review below it stays.' : 'Remove Larry\'s review of this game?')) return;
      gnSetNote(id, '', HV_STATE.game);
      hvLr.editing = false; inp.value = '';
      hvLrDraw();
    });
    $('hv-lr-undo').addEventListener('click', (e)=> dzUndo(e.currentTarget.dataset.k || ''));
    $('hv-lr-undo3').addEventListener('click', ()=> dzUndo('tactics'));          // (its tactics alone, 2026-12-01)
    $('hv-lr-undo2').addEventListener('click', ()=> dzUndo('theirs'));          // (two sets of letters: Undo theirs, 2026-11-27)          // Larry-Duet's review and marks off (no Put back: the user, 2026-11-27)
    hvOnGame(()=>{ hvLrDraw(); let v = ''; try{ v = localStorage.getItem(HV_LR_VIEW) || ''; }catch(e){} hvLrShow(v==='larry', true); });
  })();

