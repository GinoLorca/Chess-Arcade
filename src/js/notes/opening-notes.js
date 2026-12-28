  /* ---- The opening (hv-opx, in the review's header): what Wikibooks' Chess Opening
     Theory says about the line played, and your own notes on the opening, one for every
     game of its family and one for this variation. The notes are GN notes (gnOpId ids)
     and sync with the game notes. The description is the deepest Wikibooks page the
     game's moves reach (transpositions redirect) that has real text; its theory table,
     references and the like are left out. Wikibooks is CC BY-SA: the excerpt names and
     links its page. Its HTML is never inserted: wbClean keeps only the text, bold and
     italic, as blocks this code builds. ---- */
  var hvOpF = { fam:null, var:null };
  var hvOpxOpen = false;          // folded under 1440px wide; your choice stays for the session
  var hvOpxSeq = 0;
  var WB_API = 'https://en.wikibooks.org/w/api.php', WB_CACHE_KEY = 'wavyChessPrepOpeningWiki', WB_PLIES = 24;
  var WB_SKIP = /^(theory table|references|see also|statistics|external links|further reading|sources|footnotes|all possible)/i;
  var wbMem = new Map();
  function hvOpxFields(){ return [hvOpF.fam, hvOpF.var].filter(Boolean); }
  function hvOpxFlush(){
    const fs = hvOpxFields();
    fs.forEach(F=>{ clearTimeout(F.timer); clearTimeout(F.undoTimer); gnFieldSave(F); });
    hvOpF = { fam:null, var:null };
    return fs.length;
  }
  // the names a game's opening notes go under: its family ("Sicilian Defense") and, when it
  // has one, its whole name ("Sicilian Defense: Najdorf Variation")
  function hvOpxNames(game){
    const full = game && !game._puzzle && game.opening && game.opening.name ? String(game.opening.name).trim() : '';
    if(!full) return null;
    return { full, fam:ghFamily(game), v:ghVariation(game), eco:game.opening.eco ? String(game.opening.eco) : '' };
  }
  function hvOpxLoad(game){
    hvOpxFlush();
    const box = document.getElementById('hv-opx');
    const N = hvOpxNames(game);
    box.hidden = !N;
    hvOpxFold(hvOpxOpen);
    hvOpxAbout(null);
    if(!N) return;
    const san = ((HV_STATE && HV_STATE.sanMoves) || []).slice(0, 12).join(' ');
    [['fam', N.fam, N.fam, ''], ['var', N.v ? N.full : '', N.v, N.eco]].forEach(([k, name, label, eco])=>{
      const wrap = document.getElementById('hv-opx-'+k+'-wrap');
      wrap.hidden = !name;
      if(!name) return;
      document.getElementById('hv-opx-'+k+'-name').textContent = label;
      const F = gnField(document.getElementById('hv-opx-'+k));
      F.op = k;
      F.st = document.getElementById('hv-opx-'+k+'-status');
      gnFieldLoad(F, { id:gnOpId(name), _op:gnCleanG({ opening:name, eco, san, variant:'standard' }) });
      hvOpF[k] = F;
      gnRenderField(F);
    });
    hvOpxCount();
    hvOpxWiki(game);
  }
  function hvOpxFold(open){
    hvOpxOpen = !!open;
    document.getElementById('hv-opx').classList.toggle('open', hvOpxOpen);
    document.getElementById('hv-opx-toggle').setAttribute('aria-expanded', hvOpxOpen ? 'true' : 'false');
  }
  // the folded line says whether you've written anything here
  function hvOpxCount(){
    const k = hvOpxFields().filter(F=> gnNoteText(F.gid)).length;
    document.getElementById('hv-opx-toggle-text').textContent = 'About this opening'+(k ? ' \u00b7 your notes ('+k+')' : ' \u00b7 your notes');
  }
  // An opening note's status line: quiet unless there's something to do (a deleted note to
  // undo, another device's version to choose, storage that won't save).
  function hvOpxStatus(F){
    const st = F.st;
    if(!st) return;
    const n = GN.notes[F.gid], c = n && n.conflict;
    const sig = F.undo ? 'undo' : (c ? 'c:'+c.at+':'+(n.text ? 1 : 0)+':'+(c.mine ? 1 : 0) : (gnStore!=='ok' ? 'm:'+gnStatusText(F.gid) : ''));
    hvOpxCount();
    if(st.dataset.sig===sig) return;
    st.dataset.sig = sig;
    st.textContent = '';
    const btn = (label, fn)=>{
      const b = ghEl('button', 'btn-link', label);
      b.type = 'button';
      b.addEventListener('mousedown', e=> e.preventDefault());
      b.addEventListener('click', fn);
      st.appendChild(document.createTextNode(' '));
      st.appendChild(b);
    };
    if(sig==='undo'){
      st.appendChild(document.createTextNode('Note deleted.'));
      btn('Undo', ()=>{ if(!F.undo) return; F.ta.value = F.undo; F.undo = null; gnFieldSave(F); gnRenderField(F); F.ta.focus(); });
    } else if(c){
      const first = nbFirstLine(c.text);
      const said = first ? ' (\u201c'+(first.length > 60 ? first.slice(0, 60)+'\u2026' : first)+'\u201d)' : '';
      st.appendChild(document.createTextNode(c.mine ? 'Your earlier version'+said+' was replaced by one from another device.'
        : (!n.text ? 'You deleted this note, but another device had saved a version'+said+' '+relTime(c.at)+'.'
          : 'Another device saved a different version'+said+' '+relTime(c.at)+'.')));
      btn(c.mine ? 'Use mine' : (!n.text ? 'Restore it' : 'Use that version'), ()=> gnUseOther(F));
      btn(c.mine ? 'Discard mine' : (!n.text ? 'Keep it deleted' : 'Keep mine'), ()=> gnKeepMine(F));
    } else if(sig) st.textContent = sig.slice(2);
  }
  // ---- Wikibooks ----
  function wbTitle(sans){ return 'Chess Opening Theory/'+sans.map((m, i)=> i%2===0 ? (i/2+1)+'. '+m : ((i+1)/2)+'...'+m).join('/'); }
  function wbCacheRead(){
    try{ const d = JSON.parse(localStorage.getItem(WB_CACHE_KEY) || 'null'); if(d && d.v===1 && d.e && typeof d.e==='object') return d; }catch(e){}
    return { v:1, e:{} };
  }
  function wbCacheGet(k){
    const e = wbCacheRead().e[k];
    return e && Date.now() - e.at < (e.r ? 30 : 7)*86400e3 ? (e.r || null) : undefined;     // a line with no page is asked again after a week
  }
  function wbCachePut(k, r){
    const d = wbCacheRead();
    d.e[k] = { at:Date.now(), r };
    Object.keys(d.e).sort((a, b)=> d.e[b].at - d.e[a].at).slice(60).forEach(x=>{ delete d.e[x]; });
    try{ localStorage.setItem(WB_CACHE_KEY, JSON.stringify(d)); }catch(e){ try{ localStorage.removeItem(WB_CACHE_KEY); }catch(e2){} }   // only a cache: never in the notes' way
  }
  async function wbApi(params){
    const q = new URLSearchParams(Object.assign({ action:'query', format:'json', formatversion:'2', origin:'*' }, params));
    const res = await fetch(WB_API+'?'+q.toString(), { credentials:'omit', referrerPolicy:'no-referrer' });
    if(!res.ok) throw new Error('Wikibooks answered '+res.status);
    return res.json();
  }
  // A page's extract as plain blocks: { head, blocks:[{ k:'p'|'h'|'li', r:[[text, 'b'|'i'|'']] }], chars }.
  // The first heading is the page's own ("3. Bf4 \u00b7 Jobava London"); a section whose heading
  // is in WB_SKIP is dropped with everything under it.
  function wbClean(html){
    const root = new DOMParser().parseFromString('<div>'+String(html || '')+'</div>', 'text/html').body.firstChild;
    const out = { head:'', blocks:[], chars:0 };
    if(!root) return out;
    const runs = (el, mark, r)=>{
      el.childNodes.forEach(ch=>{
        if(ch.nodeType===3){ const t = ch.nodeValue.replace(/\s+/g, ' '); if(t) r.push([t, mark]); }
        else if(ch.nodeType===1){
          const tag = ch.tagName.toLowerCase();
          if(tag==='br') r.push([' ', mark]);
          else if(!/^(style|script|sup|table|img|math)$/.test(tag)) runs(ch, tag==='b' || tag==='strong' ? 'b' : (tag==='i' || tag==='em' ? (mark || 'i') : mark), r);
        }
      });
      return r;
    };
    const push = (k, r)=>{
      while(r.length && !r[0][0].trim()) r.shift();
      if(!r.length) return;
      r[0][0] = r[0][0].replace(/^\s+/, ''); r[r.length-1][0] = r[r.length-1][0].replace(/\s+$/, '');
      const n = r.reduce((a, x)=> a + x[0].length, 0);
      if(!n) return;
      out.blocks.push({ k, r }); out.chars += n;
    };
    let skip = false, first = true;
    root.childNodes.forEach(el=>{
      if(el.nodeType!==1) return;
      const tag = el.tagName.toLowerCase();
      if(/^h[1-6]$/.test(tag)){
        const t = el.textContent.replace(/\s+/g, ' ').trim();
        if(tag==='h2' || tag==='h1'){ skip = WB_SKIP.test(t); if(first && !skip){ out.head = t; first = false; return; } }
        else if(WB_SKIP.test(t)){ skip = true; return; }
        first = false;
        if(!skip && t) push('h', [[t, '']]);
        return;
      }
      first = false;
      if(skip) return;
      if(tag==='ul' || tag==='ol') el.querySelectorAll(':scope > li').forEach(li=> push('li', runs(li, '', [])));
      else if(tag==='p' || tag==='div' || tag==='blockquote' || tag==='dl') push('p', runs(el, '', []));
    });
    if(out.blocks.length > 40) out.blocks.length = 40;
    return out;
  }
  async function wbExtract(title){
    const d = await wbApi({ titles:title, prop:'extracts', redirects:'1' });
    const pg = d && d.query && Array.isArray(d.query.pages) ? d.query.pages[0] : null;
    return pg && typeof pg.extract==='string' ? wbClean(pg.extract) : null;
  }
  // The deepest page of the line with something to say (120+ characters), or null.
  async function wbLookup(sans){
    const line = sans.slice(0, WB_PLIES);
    const key = line.join(' ');
    if(!key) return null;
    if(wbMem.has(key)) return wbMem.get(key);
    const cached = wbCacheGet(key);
    if(cached!==undefined){ wbMem.set(key, cached); return cached; }
    const titles = line.map((m, i)=> wbTitle(line.slice(0, i+1)));
    const d = await wbApi({ titles:titles.join('|'), redirects:'1' });
    const q = (d && d.query) || {};
    const norm = new Map((q.normalized || []).map(x=> [x.from, x.to]));
    const redir = new Map((q.redirects || []).map(x=> [x.from, x.to]));
    const have = new Set((q.pages || []).filter(pg=> pg && pg.title && !pg.missing && !pg.invalid).map(pg=> pg.title));
    const found = [];
    titles.forEach((t, i)=>{ let f = norm.get(t) || t; f = redir.get(f) || f; if(have.has(f) && !found.some(x=> x.title===f)) found.push({ ply:i+1, title:f }); });
    let r = null;
    for(const c of found.reverse().slice(0, 3)){
      const x = await wbExtract(c.title);
      if(x && x.chars >= 120){ r = { ply:c.ply, title:c.title, head:x.head, blocks:x.blocks }; break; }
    }
    wbMem.set(key, r);
    wbCachePut(key, r);
    return r;
  }
  async function hvOpxWiki(game){
    const seq = ++hvOpxSeq;
    const S = HV_STATE;
    // standard chess from the usual start only (Wikibooks' tree starts there)
    if(!S || !S.std || game.initialFen || !S.sanMoves || !S.sanMoves.length) return;
    let r = null;
    try{ r = await wbLookup(S.sanMoves); }catch(e){ r = null; }
    if(seq!==hvOpxSeq || HV_STATE!==S) return;           // another game opened meanwhile
    hvOpxAbout(r);
  }
  function hvOpxAbout(r){
    const box = document.getElementById('hv-opx-about'), text = document.getElementById('hv-opx-text');
    box.hidden = !r;
    text.textContent = '';
    text.classList.remove('open');
    const more = document.getElementById('hv-opx-more');
    more.textContent = 'More'; more.setAttribute('aria-expanded', 'false');
    if(!r) return;
    const t = document.getElementById('hv-opx-title');
    const moves = r.title.replace(/^Chess Opening Theory\//, '').split('/').join(' ');
    t.textContent = r.head || moves;
    t.dataset.ply = String(r.ply);
    t.title = 'Show '+moves+' on the board';
    let list = null;
    r.blocks.forEach(b=>{
      const el = document.createElement(b.k==='li' ? 'li' : (b.k==='h' ? 'div' : 'p'));
      if(b.k==='h') el.className = 'wb-h';
      b.r.forEach(([tx, m])=>{ const n = m ? document.createElement(m) : null; if(n){ n.textContent = tx; el.appendChild(n); } else el.appendChild(document.createTextNode(tx)); });
      if(b.k==='li'){ if(!list){ list = document.createElement('ul'); text.appendChild(list); } list.appendChild(el); }
      else { list = null; text.appendChild(el); }
    });
    const a = document.getElementById('hv-opx-src');
    a.href = 'https://en.wikibooks.org/wiki/'+encodeURI(r.title.replace(/ /g, '_'));
    requestAnimationFrame(()=>{ more.hidden = text.scrollHeight <= text.clientHeight + 2; });
  }
  (function(){
    document.getElementById('hv-opx-toggle').addEventListener('click', ()=> hvOpxFold(!hvOpxOpen));
    document.getElementById('hv-opx-more').addEventListener('click', (e)=>{
      const text = document.getElementById('hv-opx-text'), on = !text.classList.contains('open');
      text.classList.toggle('open', on);
      e.currentTarget.textContent = on ? 'Less' : 'More';
      e.currentTarget.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
    document.getElementById('hv-opx-title').addEventListener('click', (e)=>{
      const ply = Number(e.currentTarget.dataset.ply);
      if(HV_STATE && ply > 0) hvGoto(ply);
    });
    ['fam', 'var'].forEach(k=>{
      const el = document.getElementById('hv-opx-'+k);
      nbMount(el, { context:'opening' });
      el.addEventListener('input', ()=>{
        const F = hvOpF[k];
        if(!F) return;
        clearTimeout(F.timer);
        F.timer = setTimeout(()=>{ gnFieldSave(F); gnRenderField(F); }, 600);
        if(F.undo && el.value.trim()){ F.undo = null; gnRenderField(F); }
      });
      el.addEventListener('blur', ()=>{ const F = hvOpF[k]; if(F){ gnFieldSave(F); gnRenderField(F); } });
    });
  })();

