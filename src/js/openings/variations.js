  /* ---- Openings -> Variations (ghv*, 2026-10-31): your chapters (or their lines; signed out, Lichess's openings or
     their variations) in one ranked list: by games, by score (Best: highest first; Struggling: lowest first) or by how
     often the opening did its job, for the speed and color you pick. Speed and Color are the Filters' own, so the two
     always agree, and the Games list a row opens keeps them. Best, Struggling and Job done rank the rows with 5+ games
     (5+ scored games for Job done); fewer go under them, unnumbered, as small samples. A row opens its games, newest
     first, with links to the same games in the Games list and as Boards. ---- */
  var GHV_RANKS = [['played', 'Most played'], ['best', 'Best'], ['worst', 'Struggling'], ['job', 'Job done']];
  var GHV_OPEN = '';            // the row whose games are open (one at a time; memory only)
  var GHV_ALL = '';             // that row showing all its games, not the newest GHV_FIRST
  var GHV_FIRST = 10;
  var GHV_PS = null;            // the piece set the open row's boards were drawn with
  function ghvOn(){ return ghoOn() && GH_UI.osub==='variations'; }
  function ghvRank(){ return GHV_RANKS.some(r=> r[0]===GH_UI.vrank) ? GH_UI.vrank : 'played'; }
  function ghvLvl(){ return GH_UI.vlvl==='l' ? 'l' : 'c'; }
  function ghvSetSub(v){
    v = v==='variations' ? 'variations' : 'overview';
    if((GH_UI.osub==='variations' ? 'variations' : 'overview')===v) return;
    GH_UI.osub = v;
    ghSaveFilters();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
  }
  // the games at each speed with every other filter on (the chips' counts), for the colors shown; once per model
  function ghvSpeeds(model){
    if(model.vsp) return model.vsp;
    const u = ghMe(), fo = Object.assign({}, GH_FILTERS, { opening:'', oq:'', result:'', rep:'', speed:'', ck:'', ga:'' }), c = new Map();
    let all = 0;
    ghBaseList().forEach(g=>{ if(!ghMatch(g, u, fo) || !rpCounted(g)) return; all++; c.set(g.speed, (c.get(g.speed) || 0) + 1); });
    return (model.vsp = { all, c });
  }
  // the rows: every played chapter (or line) of the colors shown, ranked; the small samples apart
  function ghvRows(model){
    const lvl = ghvLvl(), want = model.rep ? lvl : (lvl==='l' ? 'lv' : 'lf'), k = ghvRank(), rows = [];
    let unk = 0, idle = 0, out = 0, nov = 0;
    ['white', 'black'].forEach((color, ci)=>{
      const sd = model.sides[color];
      if(sd.hidden) return;
      if(model.rep) out += sd.list.filter(e=> e.r && e.r.kind!=='chapter').length;     // sorted ones only: the count line says when sorting goes on
      const walk = (n, up)=>{
        if(want==='lv' && n.type==='lf') nov += n.m.n - n.kids.reduce((s, x)=> s + x.m.n, 0);     // Lichess's name has no variation part
        if(n.type===want){
          if(n.li && n.li.opening==='none'){ unk += n.m.n; return; }
          if(!n.m.n){ if(n.type==='c' && n.ch.lines.length) idle++; return; }
          let ctx = '', ord = ci*1e9;
          if(n.type==='c'){ ctx = n.op.name+(n.ch.section ? ' \u203a '+n.ch.section : ''); ord += (RP.order.get(n.op.id) || 0)*1e6 + n.op.chapters.indexOf(n.ch)*1000; }
          else if(n.type==='l' && up){ ctx = up.op.name+' \u203a '+up.name; ord += (RP.order.get(up.op.id) || 0)*1e6 + up.op.chapters.indexOf(up.ch)*1000 + n.ord; }
          else if(n.type==='lv' && up) ctx = up.name;
          rows.push({ n, color, ctx, ord });
          return;
        }
        n.kids.forEach(x=> walk(x, n.type==='c' || n.type==='lf' ? n : up));
      };
      sd.tops.forEach(n=> walk(n, null));
    });
    const thin = (m)=> k==='job' ? m.jn < GHO_MIN : k!=='played' && m.n < GHO_MIN;
    const val = (m)=> k==='best' ? m.score : k==='worst' ? -m.score : k==='job' ? m.job : m.n;
    const cmp = (a, b)=>{
      const x = val(a.n.m), y = val(b.n.m);
      if(x==null || y==null){ if(x!=null) return -1; if(y!=null) return 1; }
      else if(y!==x) return y - x;
      return b.n.m.n - a.n.m.n || a.ord - b.ord || a.n.name.localeCompare(b.n.name);
    };
    return { lvl, k, ranked:rows.filter(r=> !thin(r.n.m)).sort(cmp), small:rows.filter(r=> thin(r.n.m)).sort(cmp),
      games:rows.reduce((s, r)=> s + r.n.m.n, 0), unk, idle, out, nov };
  }
  function ghvAgo(ts){ const a = ghoAgo(ts); return a==='now' ? 'within the hour' : a+' ago'; }
  function ghvItem(r, rank, k, open, u){
    const n = r.n, m = n.m, side = r.color==='white' ? 'White' : 'Black';
    const li = ghEl('li', 'ghv-item'+(rank ? '' : ' is-thin')+(open ? ' is-open' : ''));
    li.dataset.key = n.key;
    const b = ghEl('button', 'ghv-row');
    b.type = 'button';
    b.dataset.key = n.key;
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    b.appendChild(ghEl('span', 'ghv-rk', rank ? String(rank) : ''));
    const nm = ghEl('span', 'ghv-nm'), cx = ghEl('span', 'ghv-ctx'), dot = ghEl('span', 'ghv-dot is-'+(r.color==='white' ? 'w' : 'b'));
    dot.setAttribute('aria-hidden', 'true');
    cx.appendChild(dot);
    cx.appendChild(ghEl('span', '', side+(r.ctx ? ' \u00b7 '+r.ctx : '')));
    nm.appendChild(cx);
    nm.appendChild(ghEl('span', 'ghv-t', n.name));
    if(n.pre) nm.appendChild(ghEl('span', 'ghv-pre', n.pre));
    b.appendChild(nm);
    const gn = ghEl('span', 'ghv-n');
    gn.appendChild(ghEl('b', '', String(m.n)));
    gn.appendChild(document.createTextNode(m.n===1 ? ' game' : ' games'));
    b.appendChild(gn);
    const bar = ghEl('span', 'ghv-bar');
    bar.appendChild(ghoBar(m));
    b.appendChild(bar);
    const job = m.jn ? 'Job done '+ghoPct(m.job)+' of '+m.jn : 'Job done \u2014';
    b.appendChild(ghEl('span', 'ghv-v', k==='job' ? (m.jn ? ghoPct(m.job) : '\u2014') : ghoPct(m.score)));
    const meta = k==='job' ? [m.jn ? 'did its job in '+m.jd+' of '+m.jn : 'not scored yet', 'score '+ghoPct(m.score), 'W '+m.W+' \u00b7 D '+m.D+' \u00b7 L '+m.L]
      : ['W '+m.W+' \u00b7 D '+m.D+' \u00b7 L '+m.L, job];
    if(m.last) meta.push('last played '+ghvAgo(m.last));
    b.appendChild(ghEl('span', 'ghv-meta', meta.map(t=> t.replace(/ /g, '\u00a0')).join(' \u00b7 ')));      // breaks only between them
    b.setAttribute('aria-label', (rank ? rank+'. ' : '')+n.name+' ('+side+(r.ctx ? ', '+r.ctx : '')+'): '+ghoN(m.n, 'game')+', score '+ghoPct(m.score)
      +', '+(m.jn ? 'job done '+ghoPct(m.job)+' of '+m.jn+' scored' : 'job not scored')+(rank ? '' : ', a small sample')
      +'. '+m.W+' won, '+m.D+' drawn, '+m.L+' lost'+(m.last ? ', last played '+ghvAgo(m.last) : '')+(n.pre ? '. Moves: '+n.pre : '')+'. '+(open ? 'Hide' : 'Show')+' its games');
    li.appendChild(b);
    if(!open) return li;
    const box = ghEl('div', 'ghv-games'), acts = ghEl('div', 'ghv-acts');
    [['list', 'Show in Games'], ['boards', 'Show as boards']].forEach(([a, t])=>{
      const x = ghEl('button', 'btn-link ghv-act', t);
      x.type = 'button'; x.dataset.act = a; x.dataset.key = n.key;
      acts.appendChild(x);
    });
    box.appendChild(acts);
    const L = n.list.slice().sort((x, y)=> y.at - x.at), shown = GHV_ALL===n.key ? L : L.slice(0, GHV_FIRST);
    const gl = ghEl('div', 'history-list ghv-glist');
    gl.setAttribute('aria-label', 'Games: '+n.name);
    shown.forEach(e=> gl.appendChild(ghRow(e.g, u)));
    box.appendChild(gl);
    if(L.length > shown.length){
      const mb = ghEl('button', 'btn btn-ghost ghv-more', 'Show all '+ghoN(L.length, 'game'));
      mb.type = 'button'; mb.dataset.act = 'all'; mb.dataset.key = n.key;
      box.appendChild(mb);
    }
    li.appendChild(box);
    return li;
  }
  // the Speed chips (the Filters' own Speed) into el: items [[speed, label, count]], '' for All (Openings: ghvChipItems;
  // Analytics passes its own counts)
  function ghvChipItems(model){
    const cur = GH_FILTERS.speed || '', sp = ghvSpeeds(model);
    return [['', 'All', sp.all]].concat(GHO_SPEEDS.filter(([s])=> sp.c.get(s) || s===cur).map(([s, w])=> [s, w, sp.c.get(s) || 0]));
  }
  function ghvChips(el, items){
    const cur = GH_FILTERS.speed || '';
    const sig = cur+'|'+items.map(x=> x[0]+':'+x[2]).join(',');
    if(el.dataset.sig===sig) return;
    const fa = document.activeElement, fv = fa && el.contains(fa) ? fa.dataset.val : null;
    el.dataset.sig = sig;
    el.textContent = '';
    items.forEach(([s, w, c])=>{
      const b = ghEl('button', 'toggle'+(s===cur ? ' active' : ''));
      b.type = 'button';
      b.dataset.val = s;
      b.setAttribute('aria-pressed', s===cur ? 'true' : 'false');
      b.appendChild(document.createTextNode(w));
      b.appendChild(ghEl('span', 'ghv-chip-n', c.toLocaleString('en-US')));
      b.setAttribute('aria-label', (s ? w : 'All speeds')+': '+ghoN(c, 'game'));
      el.appendChild(b);
    });
    if(fv!=null){ const b = Array.from(el.children).find(x=> x.dataset.val===fv); if(b) try{ b.focus({ preventScroll:true }); }catch(e){} }
  }
  function ghvRender(model, loading){
    const list = document.getElementById('ghv-list'), sum = document.getElementById('ghv-sum'), note = document.getElementById('ghv-note');
    const k = ghvRank(), lvl = ghvLvl(), f = GH_FILTERS;
    const seg = (id, v)=> document.querySelectorAll('#'+id+' .toggle').forEach(b=>{
      const a = b.dataset.val===v;
      b.classList.toggle('active', a);
      b.setAttribute('aria-pressed', a ? 'true' : 'false');
    });
    seg('ghv-rank', k); seg('ghv-color', f.color || ''); seg('ghv-lvl', lvl);
    const lw = model.rep ? ['Chapters', 'Lines'] : ['Openings', 'Variations'];
    document.querySelectorAll('#ghv-lvl .toggle').forEach((b, i)=>{ if(b.textContent!==lw[i]) b.textContent = lw[i]; });
    if(loading){ list.textContent = ''; list.dataset.sig = ''; sum.textContent = ''; note.hidden = true; return; }
    const R = ghvRows(model), u = ghMe(), all = R.ranked.concat(R.small);
    if(!all.some(r=> r.n.key===GHV_OPEN)) GHV_OPEN = '';
    const word = model.rep ? (lvl==='l' ? 'line' : 'chapter') : (lvl==='l' ? 'variation' : 'opening');
    const spw = f.speed ? (GHO_SPEEDS.find(s=> s[0]===f.speed) || ['', ''])[1] : '';
    const how = { played:'most games first', best:'highest score first', worst:'lowest score first', job:'highest Job done first' }[k];
    const st = all.length ? ghoN(all.length, word)+' played'+(spw ? ' in '+spw : '')+(f.color ? ' as '+(f.color==='white' ? 'White' : 'Black') : '')
      +' \u00b7 '+ghoN(R.games, 'game')+' \u00b7 '+how : '';
    if(sum.textContent!==st) sum.textContent = st;
    // what isn't in the list, in numbers
    const nb = [];
    if(model.rep && R.out) nb.push(R.out===1 ? '1 game isn\u2019t in a chapter: it left your lines before your chapters split, or isn\u2019t in your repertoire (Overview has it).'
      : ghoN(R.out, 'game')+' aren\u2019t in a chapter: they left your lines before your chapters split, or aren\u2019t in your repertoire (Overview has them).');
    if(model.rep && lvl==='c' && R.idle) nb.push((R.idle===1 ? '1 of your chapters has' : R.idle+' of your chapters have')+' no games with these filters.');
    if(!model.rep && R.unk) nb.push(R.unk===1 ? '1 game with no opening name isn\u2019t listed.' : ghoN(R.unk, 'game')+' with no opening name aren\u2019t listed.');
    if(!model.rep && R.nov) nb.push(R.nov===1 ? '1 game has an opening name but no variation, so it isn\u2019t listed (Openings has it).'
      : ghoN(R.nov, 'game')+' have an opening name but no variation, so they aren\u2019t listed (Openings has them).');
    if(k==='job' && all.length && !all.some(r=> r.n.m.jn)) nb.push(ojHint());
    const nt = nb.join(' ');
    if(note.textContent!==nt) note.textContent = nt;
    note.hidden = !nt;
    const open = all.find(r=> r.n.key===GHV_OPEN);
    const GS = open ? ghGroupsNow() : [];
    const gsig = open ? open.n.list.map(e=> e.g.id+':'+gnFirstLine(gnNoteText(e.g.id))+':'+(gnWaiting(e.g.id) ? 1 : 0)+':'+gnAnnSummary(e.g.id)+':'+gnClampSig(e.g.id)+':'+GS.filter(G=> gpIn(G, e.g)).map(G=> G.name).join(';')).join(',') : '';
    const rs = (r)=>{ const m = r.n.m; return r.n.key+':'+r.n.name+':'+r.ctx+':'+m.n+':'+m.W+':'+m.D+':'+m.jn+':'+m.jd+':'+(m.last ? ghoAgo(m.last) : ''); };
    const sig = [k, lvl, model.rep ? 1 : 0, GH_MARKS ? 1 : 0, GHV_OPEN, GHV_ALL===GHV_OPEN ? 1 : 0, R.ranked.map(rs).join(','), R.small.map(rs).join(','), gsig].join('|');
    if(list.dataset.sig===sig && GHV_PS===PIECE_SVG){ blLines(); ghThumbsFill(list); return; }
    // the keyboard stays where it was: the same row, link or game (and the same button on it)
    const fa = document.activeElement, inL = fa && fa!==list && list.contains(fa);
    const fRow = inL && fa.classList.contains('ghv-row') ? fa.dataset.key : '';
    const fAct = inL && fa.dataset.act ? fa.dataset.act : '';
    const fGame = inL && !fRow && !fAct ? fa.closest('.history-row') : null;
    const fSel = !fGame || fa===fGame ? '' : ghRowFocusSel(fa);
    list.dataset.sig = sig;
    GHV_PS = PIECE_SVG;
    list.textContent = '';
    const frag = document.createDocumentFragment();
    if(!all.length){
      frag.appendChild(ghEl('li', 'ghv-empty', model.rep ? 'No games in your '+(lvl==='l' ? 'lines' : 'chapters')+' with these filters.'
        : R.nov ? 'None of these games has a variation name: Openings lists them.' : 'No games with these filters.'));
    }
    R.ranked.forEach((r, i)=> frag.appendChild(ghvItem(r, i + 1, k, r.n.key===GHV_OPEN, u)));
    if(R.small.length){
      frag.appendChild(ghEl('li', 'ghv-lbl', k==='job' ? 'Fewer than '+GHO_MIN+' scored games' : 'Small samples: fewer than '+GHO_MIN+' games'));
      R.small.forEach(r=> frag.appendChild(ghvItem(r, 0, k, r.n.key===GHV_OPEN, u)));
    }
    list.appendChild(frag);
    ghThumbsFill(list);
    let el = null;
    if(fRow) el = Array.from(list.querySelectorAll('.ghv-row')).find(x=> x.dataset.key===fRow);
    else if(fAct && GHV_OPEN) el = Array.from(list.querySelectorAll('[data-act]')).find(x=> x.dataset.act===fAct && x.dataset.key===GHV_OPEN)
      || Array.from(list.querySelectorAll('.ghv-row')).find(x=> x.dataset.key===GHV_OPEN);
    else if(fGame && fGame.dataset.gid){ const r = list.querySelector('.history-row[data-gid="'+CSS.escape(fGame.dataset.gid)+'"]'); el = r && ((fSel && r.querySelector(fSel)) || r); }
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  }
  (function ghvWire(){
    document.getElementById('gho-sub').addEventListener('click', e=>{ const b = e.target.closest('.gh-sub-b'); if(b) ghvSetSub(b.dataset.val); });
    document.getElementById('ga-sub').addEventListener('click', e=>{ const b = e.target.closest('.gh-sub-b'); if(b) bfSetSub(b.dataset.val); });
    document.getElementById('ghv-speed').addEventListener('click', e=>{ const t = e.target.closest('.toggle'); if(t && (GH_FILTERS.speed || '')!==(t.dataset.val || '')) ghSetFilters({ speed:t.dataset.val || '' }); });
    const sec = document.getElementById('ghv');
    sec.addEventListener('click', e=>{
      const t = e.target.closest('button');
      if(!t || !sec.contains(t)) return;
      const grp = t.classList.contains('toggle') ? t.closest('[role="group"]') : null;
      if(grp){
        const v = t.dataset.val || '';
        if(grp.id==='ghv-rank'){ if(ghvRank()!==v){ GH_UI.vrank = v; ghSaveFilters(); ghoRedraw(); } }
        else if(grp.id==='ghv-lvl'){ if(ghvLvl()!==v){ GH_UI.vlvl = v; ghSaveFilters(); ghoRedraw(); } }
        else if(grp.id==='ghv-color'){ if((GH_FILTERS.color || '')!==v) ghSetFilters({ color:v }); }
        return;
      }
      const key = t.dataset.key;
      if(!key) return;
      if(t.classList.contains('ghv-row')){ GHV_OPEN = GHV_OPEN===key ? '' : key; GHV_ALL = ''; ghoRedraw(); return; }
      if(t.dataset.act==='all'){
        // all of them: the keyboard goes on to the first game that wasn't shown
        GHV_ALL = key; ghoRedraw();
        const g = document.querySelectorAll('#ghv-list .ghv-item.is-open .ghv-glist .history-row')[GHV_FIRST];
        if(g) try{ g.focus({ preventScroll:true }); }catch(e2){}
        return;
      }
      const n = ghoFind(key), fl = n && ghoNodeFilter(n);
      if(!fl || (t.dataset.act!=='list' && t.dataset.act!=='boards')) return;
      ghbDrill(t.dataset.act==='boards', t.dataset.act==='boards' ? 'a' : null);
      ghoApply(fl);
    });
  })();
