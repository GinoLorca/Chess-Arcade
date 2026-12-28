  /* ---- Favorites (fv*, 2026-12-06, the user: "Let's please add the ability to favorite games."): a star on every Game History
     row (the first of its buttons from 1024px wide, under the time control 821-1023px, beside it 641-820px, under the mini board on
     a phone; no row taller for it at any width), the same star among the review's own actions (beside Groups, or S), and a Favorites chip beside Has notes.
     A favorite is a record of its own, fv-<the game's id>: '1' while the game is one, '' once it isn't (a tombstone, the way any
     record is taken back), with the game's summary (n.g), so the chip lists a favorite that isn't loaded. It syncs in the Game
     notes study as every record does, one chapter a game, and that settles the hard cases: two devices starring different games
     write different records (nothing to join); the same game, when both devices had seen its star, ends as the later press; a star
     one device added that the other never saw stays when that other takes its own star off (a delete only takes what it was shown:
     gnReconcile, gnMergeFrom; 2026-12-07, the check's case: B starred offline, A starred and unstarred, both keep B's star). The
     two texts are never two different non-empty ones, so there is never a box to choose from.
     Not a field of the game's analysis record (an-): that record can be full (GN_MAX), a different version of it waits in a box,
     and the Mac's Larry-Duet door reads any field it doesn't know there as work of the user's. Not a group (gp-): one record for
     every favorite is one chapter every device rewrites, joined by union, so a star taken off on one device while another starred
     a game came back. An older build refuses the id (gnIdOk): its sync never touches the chapter, and a tab of it that drops the
     record here gets it back from its copy (GN_FV_KEY, gnRestoreCc); its edits to the game's note or analysis are other records.
     A star counts nowhere: no list, number or tab reads it but the star, the chip and the chip's filter (and no count's cache
     key: gnSigN). Repertoire Lab's frame: none of it (fvOn). Its bridge carries every record of a game onto the game in Repertoire
     Lab, and a coach's records on a student's game go to the student, so a coach's star would land on the student's game; nor has
     the frame a study of its own. Until Repertoire Lab keeps favorites its own way: no star, no chip, no key there. ---- */
  const FV_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">'
    + '<path class="fv-p" d="M12 3.2l2.66 5.39 5.95.87-4.31 4.2 1.02 5.92L12 16.78l-5.32 2.8 1.02-5.92-4.31-4.2 5.95-.87z"/></svg>';
  function fvOn(){ return !document.documentElement.classList.contains('rl-embed'); }
  function fvIdOf(g){ const id = g && g.id!=null ? 'fv-'+String(g.id) : ''; return gnIsFv(id) ? id : ''; }
  function fvIs(gid){ return typeof GN==='object' && !!GN && !!gnNoteText('fv-'+String(gid)); }
  // how many records are kept, favorites left out (2026-12-07): the count the endgames, Openings' model, Openings' groups and
  // Analytics key their caches on (egEnsure, ouSig, agnSig, gaSig), so a star never has them count again (no number changes anyway)
  function gnSigN(){
    if(typeof GN!=='object' || !GN || !GN.notes) return 0;
    let k = 0;
    for(const id in GN.notes){ if(!(id.charCodeAt(0)===102 && (id.charCodeAt(1)===118 || id.charCodeAt(1)===110) && id.charCodeAt(2)===45)) k++; }          // (fv- and fn-: a favorite and why it is one)
    return k;
  }
  // how many games are favorites (any site, loaded or not): the empty list says "No favorites yet" only at none
  function fvCount(){
    if(typeof GN!=='object' || !GN) return 0;
    let k = 0;
    for(const id in GN.notes){ if(id.charCodeAt(0)===102 && id.charCodeAt(1)===118 && id.charCodeAt(2)===45 && GN.notes[id].text) k++; }
    return k;
  }
  // A star taken off a row while Favorites is on: its game stays on the list (the star empty) until the filters change or Game
  // History is left, so a slip is put right where it happened. GH_FAV_KEEP: { k: the filters and tab it was kept under, ids }
  var GH_FAV_KEEP = null;
  function fvKeepKey(){ return ghFilterParams().toString()+'|'+GH_UI.view+'|'+GH_UI.site; }
  function fvKept(gid){ return !!GH_FAV_KEEP && GH_FAV_KEEP.ids.has(String(gid)) && GH_FAV_KEEP.k===fvKeepKey(); }
  // a star as the game is: filled and pressed while it's a favorite; its name stays "Favorite" (a toggle's state is aria-pressed),
  // its tooltip says what a press does
  function fvBtnState(b, on){
    const w = on && b.id!=='hv-fav' && b.dataset.gid ? fnText(b.dataset.gid) : '';          // (a row's star of a game with a highlight: "Highlight: <text>", fn*)
    const k = b.id==='hv-fav' ? ' (S)' : '', t = w ? 'Highlight: '+w : (on ? 'Unfavorite' : 'Favorite')+k;
    if(b.classList.contains('is-on')!==on) b.classList.toggle('is-on', on);
    if(b.getAttribute('aria-pressed')!==(on ? 'true' : 'false')) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if(b.title!==t) b.title = t;
  }
  function fvBtn(g){
    const b = ghEl('button', 'gh-fav');
    b.type = 'button';
    b.dataset.gid = String(g.id);
    b.setAttribute('aria-label', 'Favorite');
    b.innerHTML = FV_SVG;
    fvBtnState(b, fvIs(g.id));
    b.addEventListener('click', e=>{ e.stopPropagation(); fvSet(g, !fvIs(g.id), 'row'); });
    b.addEventListener('keydown', e=>{ if(e.key==='Enter' || e.key===' ') e.stopPropagation(); });       // its Enter or Space isn't the row's (open the game)
    return b;
  }
  // the game's star on, or off: written at once (synced like any edit). from: 'row' (a row's star) or 'review'
  function fvSet(g, on, from){
    const id = fvIdOf(g);
    if(!id || !fvOn() || typeof GN!=='object' || !GN) return false;
    const gid = String(g.id);
    on = !!on;
    if(on===fvIs(gid)) return false;
    if(!on && from==='row' && GH_FILTERS.fav && currentView==='history'){
      const k = fvKeepKey();
      if(!GH_FAV_KEEP || GH_FAV_KEEP.k!==k) GH_FAV_KEEP = { k, ids:new Set() };
      GH_FAV_KEEP.ids.add(gid);
    }
    gnSetNote(id, on ? '1' : '', g);
    fvPageSync(gid);
    return true;
  }
  // every star on the page shows its game as it is now (rows in any list, the review); gid: that game's only. A row changed in
  // place is built again at the next redraw (ghKeepRows)
  function fvPageSync(gid){
    document.querySelectorAll(gid ? '.gh-fav[data-gid="'+CSS.escape(gid)+'"]' : '.gh-fav[data-gid]').forEach(b=>{
      const on = fvIs(b.dataset.gid);
      if(b.getAttribute('aria-pressed')===(on ? 'true' : 'false')) return;
      fvBtnState(b, on);
      const row = b.closest('.history-row');
      if(row) row._ghMark = '';
    });
    fvRevSync();
    fnPageSync(gid);           // its why: shown again with the star, hidden without it (kept: fn*)
  }
  // the review's star: a game of yours only (not a puzzle, a position played out or a master game), not in Repertoire Lab
  function fvRevGame(){
    let S = null;
    try{ S = HV_STATE; }catch(e){ S = null; }          // (HV_STATE is a let further down: nothing before it has run)
    const g = S && S.game;
    return g && !g._puzzle && !g._practice && !g._model && !g._trq && fvOn() && fvIdOf(g) ? g : null;          // (stage 3 review fix-up, check-1: nor a Train it game made from its record, trOwnGame: nothing of it kept, as a master game's)
  }
  function fvRevSync(){
    const b = document.getElementById('hv-fav');
    if(!b) return;
    const g = fvRevGame();
    if(b.hidden!==!g){ if(!g && document.activeElement===b) try{ document.getElementById('hv-groups').focus({ preventScroll:true }); }catch(e){} b.hidden = !g; }
    if(g) fvBtnState(b, fvIs(g.id));
    fnRevSync();               // Highlight, after the star: a favorite's only (fn*)
  }
  // S in the review (and the star there): the game on the board in, or out; said for a screen reader
  function fvKey(){
    const g = fvRevGame();
    if(!g || pxPlaying()) return;
    const on = !fvIs(g.id);
    fvSet(g, on, 'review');
    hvSay(on ? 'Favorite' : 'Not a favorite');
  }

  /* ---- Why a favorite (fn*, 2026-12-07, the user: a short description on each favorite, "checkmated in 13 moves", so the game
     isn't lost among the other Caro-Kann games): one line of plain text per favorite, FN_MAX characters at most (a count shows
     from FN_WARN), apart from the game's note.
     Shown on the Favorites tab only (the Games list with Favorites on): from 1024px wide a cell of its own (fnWide), beside the
     opening's column from 1340px (a column of its own, the rows no taller), under the time control and date 1024-1339px; under
     the opponent 641-1023px (one line, the rest in its tooltip); on a phone a line of the row's own under the opponent and the
     buttons (fnPhone, one line). A favorite without one: "Add highlight" there. On All games only the
     star's tooltip says it ("Highlight: <text>", fvBtnState). (On screen it is "Highlight" since 2026-12-07, the user: "Change the
     Y copy to highlight"; the code still calls it the why: fn*, gh-why*, hv-why.)
     Written there (a click on it, or Tab to it and Enter: a one-line box; Enter or leaving it saves, Esc puts it back as it was,
     saved empty it's gone) or in the review (Highlight, right after the star: the same box over the page, fnRevOpen). Starring opens
     nothing.
     A record of its own beside the star's, fn-<the game's id>: the text, '' once taken away (a tombstone), the game's summary
     with it; its own chapter in the Game notes study. Two devices' edits: the newer one, never a box (gnMergeFrom, gnReconcile,
     gnCleanNote); a delete only takes the text it was shown, as for any record. The star going off keeps it (hidden): starred
     again, it's back. The builds before it (7f5f5de) refuse the id (gnIdOk): their sync never reads or touches its chapter (they
     count it in its part, so parts still fill at SP_MAX_CHAPTERS), and a tab of theirs that drops it here gets it back from its
     copy (GN_FN_KEY, gnRestoreCc; their star's record, fv-, is untouched). Counted nowhere (gnSigN), never a game in a list
     (ghBaseList, ghCcBase, rpGames), no part of Larry-Duet's reading (dz*: an-, du-, lv- only), and none of it in Repertoire
     Lab's frame (fvOn). The Opening box doesn't search it: that box is the opening's (its list, its count, kept from tab to tab). ---- */
  var FN_MAX = 100, FN_WARN = 80;
  var GH_FN_ROWS = '';             // the Games list being drawn is the Favorites tab's: where its rows put the why ('col' or 'main'), else ''
  function fnIdOf(g){ const id = g && g.id!=null ? 'fn-'+String(g.id) : ''; return gnIsFn(id) ? id : ''; }
  // one plain line: no line breaks, control or invisible formatting characters (nor the notes' own mark, U+2063), no half of a
  // character (encodeURIComponent would throw on it), spaces collapsed, FN_MAX at most
  function fnClean(t){
    const s = String(t==null ? '' : t).slice(0, FN_MAX*4).replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g, ' ');
    let o = '';
    for(let i = 0; i < s.length; i++){
      const c = s.charCodeAt(i);
      if(c >= 0xd800 && c <= 0xdbff){ const d = s.charCodeAt(i+1); if(d >= 0xdc00 && d <= 0xdfff){ o += s[i]+s[i+1]; i++; } continue; }
      if(c >= 0xdc00 && c <= 0xdfff) continue;
      o += s[i];
    }
    o = o.replace(/\s+/g, ' ').trim();
    if(o.length > FN_MAX){ o = o.slice(0, FN_MAX); const c = o.charCodeAt(FN_MAX - 1); if(c >= 0xd800 && c <= 0xdbff) o = o.slice(0, -1); o = o.trim(); }
    return o;
  }
  function fnText(gid){ return typeof GN==='object' && GN ? fnClean(gnNoteText('fn-'+String(gid))) : ''; }
  // the game's why, written (synced like any edit); '' takes it away. false: nothing changed
  function fnSet(g, text){
    const id = fnIdOf(g);
    if(!id || !fvOn() || typeof GN!=='object' || !GN) return false;
    const t = fnClean(text);
    if(t===fnText(g.id)) return false;
    gnSetNote(id, t, g);
    fnPageSync(String(g.id));
    return true;
  }
  var FN_MQ = null, FN_MQP = null;
  function fnWide(){ try{ if(!FN_MQ) FN_MQ = matchMedia('(min-width:1024px)'); return FN_MQ.matches; }catch(e){ return true; } }
  function fnPhone(){ try{ if(!FN_MQP) FN_MQP = matchMedia('(max-width:640px)'); return FN_MQP.matches; }catch(e){ return false; } }
  // where a row's why sits: 'col', 'line' (a phone), 'main', '' (none)
  function fnRowAt(r){ const c = r && r.querySelector && r.querySelector('.gh-why'); return !c ? '' : c.classList.contains('gh-why-col') ? 'col' : c.classList.contains('gh-why-line') ? 'line' : 'main'; }
  function fnShown(){ return fvOn() && typeof GH_UI==='object' && GH_UI.view==='games' && !!GH_FILTERS.fav; }
  // a row's why (Favorites tab): a cell of the row's own ('col'), the last line under the opponent ('main'), or on a phone a line
  // of the row's own under the opponent and the buttons ('line')
  function fnCell(g, at){
    const c = ghEl('div', 'gh-why gh-why-'+at);
    c.dataset.gid = String(g.id);
    fnCellFill(c, g);
    return c;
  }
  function fnCellFill(c, g){
    c.textContent = '';
    if(!fvIs(g.id)) return;          // a star taken off here (its row kept till the filters change): its why kept, not shown
    const t = fnText(g.id), b = ghEl('button', 'gh-why-b'+(t ? '' : ' is-add'));
    b.type = 'button';
    b.dataset.gid = String(g.id);
    // (its words in a span of their own, cut to their lines there: the button itself clips nothing, so its reach to a finger shows)
    const w = ghEl('span', 'gh-why-in');
    if(t){
      w.appendChild(ghEl('span', 'gh-why-k', 'Highlight:'));
      w.appendChild(document.createTextNode(' '));
      w.appendChild(ghEl('span', 'gh-why-t', t));
      b.title = t;
      b.setAttribute('aria-label', 'Highlight: '+t+'. Edit');
    } else {
      w.appendChild(ghEl('span', 'gh-why-t', 'Add highlight'));
      b.setAttribute('aria-label', 'Add a highlight for this favorite');
    }
    b.appendChild(w);
    b.addEventListener('click', e=>{ e.stopPropagation(); fnEdit(c, g); });
    b.addEventListener('keydown', e=>{ if(e.key==='Enter' || e.key===' ') e.stopPropagation(); });       // its Enter or Space isn't the row's (open the game)
    c.appendChild(b);
  }
  // the one-line box (a row's, the review's): end(save, how) once, then close(how). how: 'key' (Enter, Esc: the keyboard goes
  // back to the button), 'blur', 'close'. save(): what's typed saved and the box left open (the page hidden or left, gnFlushAll; the
  // window behind another): Esc after it puts back the why the box opened with
  function fnBox(g, close){
    const inp = ghEl('input', 'fn-in');
    inp.type = 'text';
    inp.maxLength = FN_MAX;
    inp.autocomplete = 'off';
    inp.setAttribute('enterkeyhint', 'done');
    inp.setAttribute('aria-label', 'Highlight of this favorite');
    inp.placeholder = 'Your highlight';
    const orig = inp.value = fnText(g.id);
    const n = ghEl('span', 'fn-n');
    n.setAttribute('aria-hidden', 'true');
    const count = ()=>{ const k = inp.value.length; n.textContent = k >= FN_WARN ? k+'/'+FN_MAX : ''; n.classList.toggle('is-full', k >= FN_MAX); };
    let done = false, early = null;          // early: what save() wrote (2026-12-07, the review: never lost on a reload or a closed tab)
    const save = ()=>{ if(done) return; const t = fnClean(inp.value); if(fnSet(g, t)) early = t; };
    const end = (sv, how)=>{
      if(done) return;
      done = true;
      if(sv) fnSet(g, inp.value);
      else if(early!=null && fnText(g.id)===early) fnSet(g, orig);          // (Esc after an early save: as it was when the box opened, unless a newer edit came since)
      close(how);
    };
    inp._fnEnd = end;
    inp._fnSave = save;
    inp.addEventListener('input', count);
    inp.addEventListener('keydown', e=>{
      e.stopPropagation();          // the page's keys (the review's, a row's Enter) aren't this box's
      if(e.isComposing || e.keyCode===229) return;
      if(e.key==='Enter'){ e.preventDefault(); end(true, 'key'); }
      else if(e.key==='Escape'){ e.preventDefault(); end(false, 'key'); }
    });
    ['click', 'pointerdown', 'mousedown', 'dblclick'].forEach(t=> inp.addEventListener(t, e=> e.stopPropagation()));
    count();
    return { inp, n, end, save, done:()=> done };
  }
  // a row's box, in its why's place
  function fnEdit(c, g){
    if(c.querySelector('.fn-in') || !fvIs(g.id)) return;
    const box = fnBox(g, (how)=>{
      fnCellFill(c, g);
      const b = c.querySelector('.gh-why-b');
      if(how==='key' && b) try{ b.focus({ preventScroll:true }); }catch(e){}
    });
    box.inp.addEventListener('blur', ()=> box.end(true, 'blur'));          // leaving it saves
    const w = ghEl('div', 'gh-why-ed');
    w.appendChild(box.inp);
    w.appendChild(box.n);
    w.addEventListener('click', e=> e.stopPropagation());
    c.textContent = '';
    c.appendChild(w);
    try{ box.inp.focus({ preventScroll:true }); const k = box.inp.value.length; box.inp.setSelectionRange(k, k); }catch(e){}
  }
  // every why and star tooltip on the page as the game is now (gid: that game's only); a box being written in is left alone
  function fnPageSync(gid){
    const q = gid ? '[data-gid="'+CSS.escape(String(gid))+'"]' : '[data-gid]';
    document.querySelectorAll('.gh-why'+q).forEach(c=>{
      if(c.querySelector('.fn-in')) return;
      const row = c.closest('.history-row'), g = row && row._ghG;
      if(g) fnCellFill(c, g);
    });
    document.querySelectorAll('.gh-fav'+q).forEach(b=> fvBtnState(b, fvIs(b.dataset.gid)));
    fnRevSync();
  }
  // the Favorites tab's rows are drawn for the width (a cell from 1024px, a line under the opponent below, a line of the row's own
  // on a phone): across 1024 or 640, again
  function fnWideChanged(){ if(typeof currentView!=='undefined' && currentView==='history' && fnShown()) ghRender(); }
  try{ fnWide(); fnPhone(); [FN_MQ, FN_MQP].forEach(q=>{ if(q.addEventListener) q.addEventListener('change', fnWideChanged); else q.addListener(fnWideChanged); }); }catch(e){}
  // the review's Highlight (after the star): a favorite of yours only
  function fnRevSync(){
    const b = document.getElementById('hv-why');
    if(!b) return;
    const g = fvRevGame(), on = !!g && fvIs(g.id);
    if(b.hidden!==!on){
      if(!on){
        let m = null;
        try{ m = hvMenu; }catch(e){ m = null; }          // (hvMenu is a let further down)
        if(m && m.kind==='why') hvMenuClose();
        if(document.activeElement===b) try{ const f = document.getElementById('hv-fav'); (f && !f.hidden ? f : document.getElementById('hv-groups')).focus({ preventScroll:true }); }catch(e){}
      }
      b.hidden = !on;
    }
    if(on){
      const t = fnText(g.id), title = t ? 'Highlight: '+t : 'Add a highlight for this favorite';
      if(b.title!==title){ b.title = title; b.setAttribute('aria-label', title); }
      if(b.classList.contains('has-why')!==!!t) b.classList.toggle('has-why', !!t);
    }
    fnRevFit();
  }
  // the review's actions on one line where Highlight would go to a line of its own (narrow cards): first the buttons closer together
  // (fn-snug), then "Open on Lichess" saying "Lichess" too (fn-tight) (2026-12-07: "Highlight" is longer than "Why" was)
  function fnRevFit(){
    const b = document.getElementById('hv-why'), a = b && b.parentElement, f = document.getElementById('hv-fav');
    if(!a) return;
    const was = a.classList.contains('fn-tight') || a.classList.contains('fn-snug');
    if(b.hidden || !b.getClientRects().length){ if(was && b.hidden) a.classList.remove('fn-tight', 'fn-snug'); return; }
    if(was) a.classList.remove('fn-tight', 'fn-snug');
    const first = a.firstElementChild && [...a.children].find(x=> !x.hidden && x.getClientRects().length);
    const wraps = ()=> !!first && b.offsetTop > first.offsetTop + 2;
    if(wraps()){ a.classList.add('fn-snug'); if(wraps()) a.classList.add('fn-tight'); }
  }
  try{ const a = document.getElementById('hv-why'); if(a && window.ResizeObserver) new ResizeObserver(()=> fnRevFit()).observe(a.parentElement); }catch(e){}
  // the review's box: over the page under Highlight (or above it), like Groups' menu; Enter, Tab or leaving it saves, Esc puts it back
  function fnRevOpen(btn){
    let m = null;
    try{ m = hvMenu; }catch(e){ m = null; }
    if(m && m.kind==='why'){ hvMenuClose(true); return; }
    const g = fvRevGame();
    if(!g || !fvIs(g.id) || pxPlaying()) return;
    hvMenuClose();
    const el = hvEl('div', 'hv-pop fn-pop');
    el.id = 'fn-pop';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Highlight of this favorite');
    const box = fnBox(g, (how)=>{ if(hvMenu && hvMenu.el===el) hvMenuClose(how==='key'); });
    box.inp.id = 'fn-pop-in';
    const lab = hvEl('label', 'fn-pop-l', 'Your highlight of this game');
    lab.htmlFor = 'fn-pop-in';
    const line = hvEl('div', 'fn-pop-row');
    line.appendChild(box.inp);
    line.appendChild(box.n);
    el.appendChild(lab);
    el.appendChild(line);
    el.appendChild(hvEl('div', 'fn-pop-hint', 'Enter saves \u00b7 Esc cancels'));
    box.inp.addEventListener('keydown', e=>{ if(e.key==='Tab' && !box.done()){ e.preventDefault(); box.end(true, 'key'); } });          // (Tab leaves it: saved, the keyboard back on Highlight)
    // leaving it for something else on the page: saved and closed; the window going behind another (no element given): saved, left open
    box.inp.addEventListener('blur', e=>{ const t = e.relatedTarget; if(!t){ if(!document.hasFocus()) box.save(); return; } if(!el.contains(t) && t!==btn && hvMenu && hvMenu.el===el) hvMenuClose(); });
    el.addEventListener('keydown', e=>{ if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); box.end(false, 'key'); } });          // (Esc anywhere in it: put back, never saved)
    document.body.appendChild(el);
    // (2026-12-07) in the page, under Highlight (or above it, decided once): it goes with the page as it scrolls, so a scroll (the
    // iPhone's keyboard bringing it into view, a wheel) never closes it while it's being typed in; a panel that scrolls by
    // itself or a new size: placed again
    el.style.position = 'absolute';
    const r0 = btn.getBoundingClientRect(), h0 = el.offsetHeight;
    const below = r0.bottom + 4 + h0 <= innerHeight - 8 || r0.top - 4 - h0 < 8;
    const place = ()=>{
      if(!el.isConnected) return;
      const r = btn.getBoundingClientRect();
      if(!r.width && !r.height) return;
      el.style.left = '0px'; el.style.top = '0px';
      const o = el.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
      el.style.left = Math.round(Math.max(8, Math.min(r.left, innerWidth - w - 8)) - o.left)+'px';
      el.style.top = Math.round((below ? r.bottom + 4 : r.top - 4 - h) - o.top)+'px';
    };
    place();
    let raf = 0;
    const moved = ()=>{ if(!raf) raf = requestAnimationFrame(()=>{ raf = 0; place(); }); };
    const gone = ()=>{ if(hvMenu && hvMenu.el===el) hvMenuClose(); };          // (another screen, Back: saved and closed)
    btn.setAttribute('aria-expanded', 'true');
    const outside = (e)=>{ if(!el.contains(e.target) && !btn.contains(e.target)) hvMenuClose(); };
    hvMenu = { el, node:null, opener:btn, outside, kind:'why', onClose:()=>{ document.removeEventListener('scroll', moved, true); window.removeEventListener('resize', moved); window.removeEventListener('hashchange', gone); window.removeEventListener('popstate', gone);
      if(raf) cancelAnimationFrame(raf); btn.setAttribute('aria-expanded', 'false'); box.end(true, 'close'); } };
    document.addEventListener('scroll', moved, { capture:true, passive:true });
    window.addEventListener('resize', moved);
    window.addEventListener('hashchange', gone);
    window.addEventListener('popstate', gone);
    setTimeout(()=>{ if(hvMenu && hvMenu.el===el) document.addEventListener('pointerdown', outside, true); }, 0);
    try{ box.inp.focus({ preventScroll:true }); const k = box.inp.value.length; box.inp.setSelectionRange(k, k); }catch(e){}
  }

