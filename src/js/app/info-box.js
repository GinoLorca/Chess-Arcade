  /* ================= INFO BOX (ib*, 2026-11-25) =================
     One box for the app's data screens that says how what you point at is counted and where it comes from, in place of the fine
     print on the cards. Closed until you open it (the "i" beside the gear, or the key I), open or closed kept on this device only.
     Mouse and trackpad: what you point at, or reach with Tab. A finger: the card you are looking at as you scroll, or the one you
     tap (a tap does what it always did). It reads the page: every .ct-src / .ps-src line, the lines under Openings' headings
     (.gho-gap-sub), .info-only and .info-part (the CSS at "Info box"), the ones in a card for that card, the ones outside every card
     for the whole screen. A new card needs nothing here. */
  // a paragraph some of whose words are in the Info box: [[words, 1 in the box | 0 on the card], ...]; every word in it as before
  // for a screen reader and on paper
  function ibWords(el, parts){
    const P = parts.filter(p=> p[0]), sig = JSON.stringify(P), t = P.map(p=> p[0]).join('');
    if(el._ib!==sig || el.textContent!==t || (P.some(p=> p[1]) && !el.querySelector('.info-part'))){
      el._ib = sig;
      el.textContent = '';
      P.forEach(p=> el.appendChild(p[1] ? ghEl('span', 'info-part', p[0]) : document.createTextNode(p[0])));
    }
    const all = P.length > 0 && P.every(p=> p[1]);
    if(el.classList.contains('info-only')!==all) el.classList.toggle('info-only', all);
    return el;
  }
  (function ibBoot(){
    const KEY = 'wavyChessPrepInfoBox', root = document.documentElement, $ = (id)=> document.getElementById(id);
    const mq = (q)=> !!window.matchMedia && matchMedia(q).matches;
    // the screens that have it: Game History's tabs (GH_UI.view: the tab's section, its name), the Puzzle Dashboard, the review of a game
    const TABS = { analytics:['ga', 'Analytics'], openings:['gho', 'Openings'], positions:['ghp', 'Positions'], clamp:['ct', 'CLAMP'], tactics:['tt', 'Tactics'], puzzles:['gz', 'Puzzles'] };
    const FP = ':is(#ga, #ct, #tt, #gz, #ghp, #gho, #view-play-history, #view-puzzle-dash) .ct-src:not(.info-stay), #gho :not(.gho-gap-col) > .gho-gap-sub:not(.info-stay), .ps-src, .info-only, .info-part';
    // a card: what one explanation is about ([data-info="Title"] makes one anywhere)
    const SCOPE = '[data-info], .ct-card, .pzd-brief, .pzd-card, .pzd-col, #view-history section section, .hct-pane, #gho > :is(.gho-top, .gho-facts, .gho-side), .gho-same, #ghp > .panel';
    // the longest paragraphs, sentence by sentence: pointing at a part of these cards puts its own sentences first. [the part, the
    // sentences' first words]; a sentence that no longer starts that way is simply not put first
    const LIT = {
      'ga-clk':[['.ga-num, .ga-say, .ga-rows3:not(.ga-go25):not(.ga-up)', /^(Behind: |Ahead: |Within 10%: )/], ['.ga-up', /^(Up by 3: |Later under a minute: |Engine scores: |Other rapid and blitz games )/], ['.ga-wyfl', /^(Engine scores: |Other rapid and blitz games )/], ['.ga-tt', /^Under 10%: /], ['.ga-flag', /^Up 3\+ in material: /], ['.ga-gohd', /^Where your clock goes: /], ['.ga-gosay', /^(The line under the heading: |It calls a gap real|\u201cAim for\u201d: )/],
        ['.ga-r25e', /^(Engine: |Only games with a game review)/], ['.ga-go25', /^(Score: |Engine: |Only games with a game review)/], ['.ga-got', /^(A move\u2019s time: |Long thinks: |Time those moves took: |Seconds a move: |A number in the table)/]],
      'ga-pc':[['.ga-say', /^(Weak spot: |Contested: |Top line: |Outlined: )/], ['.ga-pcb:not(.is-o)', /^(Accuracy: |Each number: |Under each |Faint: |Press a |Share: |Outlined: )/], ['.ga-pcr:is([data-t="0"], [data-t="5"])', /^Castling counts/], ['.ga-pcb.is-o', /^(Opponents: |Weak spot: |Contested: )/]],
      'ga-acc':[['.ga-acop, .ga-aco, .ga-bino', /^(Opponents: |Weak phase: )/], ['.ga-err, .ga-acx', /^(Inaccuracy: |Mistake: |Blunder: )/], ['.ga-cov, .ga-acco', /^Sources: /], ['.ga-acr.is-thin, .ga-bin.is-thin, .ga-big.ga-faint', /^Faint: /]],
      'ga-blu':[['.ga-bfbig, .ct-what', /^(\?\?: |Your own badge |A badge on the move|In the balance: |Already lost: |Kept a won game: |Per 100 moves: )/], ['.ga-bfbase', /^(Only games with |Per 100 moves: )/], ['.ga-bftyp, .ga-bftypb', /^(Typical at your rating: |Good for your rating: |Chance alone allows: )/], ['.ga-bfadv', /^To be at good: /], ['.ga-bfsplit', /^(In the balance: |Already lost: |Kept a won game: )/]],
      'ga-marks':[['.ga-big, .ct-what, .ga-k1', /^(Missed: |Top line: )/], ['.ga-k2', /^Your moves allowed: /], ['.ga-k3', /^Marked games: /], ['.ct-vs:not(.ga-whose)', /^(Marked games: |Your moves allowed: )/], ['.ga-say', /^Top line: /], ['.ga-whose', /^Larry-Duet\u2019s tactics: /]],
      'ga-why':[['.ga-num', /^Ahead: /], ['.ga-wyr[data-k="n"]', /^Never ahead: /], ['.ga-wyr[data-k="c"]', /^A chance not taken: /],
        ['.ga-wyr[data-k="o"]', /^(Gone in one move: |A tactic at once: |No tactic at once: )/], ['.ga-wyr[data-k="s"]', /^Slid away: /],
        ['.ga-wyr:is([data-k="t"], [data-k="e"], [data-k="r"], [data-k="d"], [data-k="x"], [data-k="z"])', /^While better: /], ['.ga-wyr[data-k="3"]', /^(Score once up by 3: |Opponents: the same rules, from their side)/],
        ['.ga-wyr.is-head > :nth-child(3), .ga-wyr:not(.is-head) > .ga-goc:nth-child(3)', /^Opponents: the same rules, from their side/], ['.ga-wysrc', /^(Scores: |Quick scores: )/], ['.ga-wybd', /^(Gone in one move: |A tactic at once: |No tactic at once: |Quick scores: )/]],
      'ga-ah':[['.ga-ahh, .ga-ahr.is-head > :first-child', /^(Up by 3: |The climb: |Their move: )/], ['.ga-ahr[data-k="ho"]', /^(Built in the opening: |Ahead when the opening ended: )/],
        ['.ga-ahlit', /^Ahead when the opening ended: /], ['.ga-ahr[data-k="hc"]', /^Combination: /], ['.ga-ahr[data-k="hp"]', /^Under pressure: /], ['.ga-ahr[data-k="hg"]', /^A gift: /],
        ['.ga-ahr[data-k="ht"]', /^Time trouble: /], ['.ga-ahr[data-k="hb"]', /^Bit by bit: /],
        ['.ga-ahr.is-head > :nth-child(3), .ga-ahr:not(.is-head) > .ga-goc:nth-child(3)', /^Opponents: how they got ahead/], ['.ga-ahcov', /^(Up by 3: |Checked: |A percentage shows once )/], ['.ga-ahbd', /^(Their move: |Boards: )/]],
      'ga-ou':[['.ga-say, .ga-num', /^(Your usual: |Below: |A loss before )/]],
      'ga-mate':[['.ga-num, .ga-mb', /^(Forced mates: |Found: |Missed: )/], ['.ga-mopp', /^(Mates against you: |Forced mates: )/]],
      'gz-list':[['.gz-m.is-job, .gz-m.is-win, #gz-show :is([data-val="job"], [data-val="win"])', /^(Found in: |Every Finish the job|Winning = )/], ['.gz-m.is-mate, #gz-show [data-val="mate"]', /^(Found in: |Every Finish the job|Mates in 1: )/],
        ['.gz-m.is-king, #gz-show [data-val="king"]', /^(Find the king move: |Each checked by |Right: |At most )/], ['.gz-m.is-punish, #gz-show [data-val="punish"]', /^(Punish it: |Each checked by |Right: |At most )/],
        ['.gz-m.is-see, #gz-show [data-val="see"]', /^(See it coming: |Two steps: )/]]
    };
    const get = ()=>{ try{ return localStorage.getItem(KEY)==='1'; }catch(e){ return false; } }, put = (v)=>{ try{ localStorage.setItem(KEY, v ? '1' : '0'); }catch(e){} };
    const SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 10.5v7.2M9.6 10.5H12M9.4 17.7h5.2"/><circle cx="12" cy="6.1" r=".9" fill="currentColor" stroke-width="1.1"/></svg>';
    const mk = (id)=>{ const b = ghEl('button', 'ib-fab'); b.type = 'button'; b.id = id; b.innerHTML = SVG; b.title = 'Info box (I)'; b.setAttribute('aria-label', 'Info box'); b.setAttribute('aria-keyshortcuts', 'I'); b.setAttribute('aria-controls', 'ib'); b.setAttribute('aria-expanded', 'false'); return b; };
    const fab = mk('ib-fab'), rv = mk('ib-rv'), rvw = ghEl('div', 'ib-rvw'), gear = $('settings-fab'), bk = document.querySelector('#view-play-history .hv-boardcol > .back-link');
    fab.hidden = rvw.hidden = true;
    rvw.appendChild(rv);
    if(!gear || !bk) return;
    gear.insertAdjacentElement('beforebegin', fab);
    bk.insertAdjacentElement('afterend', rvw);
    // From the side (2026-11-26): the drawer's tab on the left edge, the one way in where the drawer is used (the "i" hides there); its
    // icon turns into an X while the drawer is open
    const sTab = ghEl('button', 'ib-tab');
    sTab.type = 'button'; sTab.id = 'ib-tab'; sTab.hidden = true; sTab.title = 'Info box (I)';
    sTab.setAttribute('aria-label', 'Info box'); sTab.setAttribute('aria-keyshortcuts', 'I'); sTab.setAttribute('aria-controls', 'ib'); sTab.setAttribute('aria-expanded', 'false');
    sTab.innerHTML = '<span class="ib-tab-ic">'+SVG+'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg></span><span class="ib-tab-w" aria-hidden="true">Info</span>';
    fab.insertAdjacentElement('beforebegin', sTab);
    const box = ghEl('section', 'ib'), hd = ghEl('div', 'ib-hd'), k = ghEl('p', 'ib-k'), t = ghEl('h2', 'ib-t'), m = ghEl('div', 'ib-m'), cl = ghEl('button', 'ib-close', '\u00d7');
    box.id = 'ib'; box.hidden = true;
    box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Info box');
    // (a screen reader hears which card it is, once; the words it reads in their place on the card)
    const say = ghEl('span', 'ph-sr');
    say.setAttribute('role', 'status');
    t.id = 'ib-t'; m.setAttribute('role', 'group'); m.setAttribute('aria-labelledby', 'ib-t');
    cl.type = 'button'; cl.title = 'Close (I)'; cl.setAttribute('aria-label', 'Close the Info box');
    // the foot (2026-12-06): a structure page's color key, under whatever the box explains
    const kf = ghEl('div', 'ib-key'); kf.hidden = true; kf.setAttribute('role', 'group'); kf.setAttribute('aria-label', 'Color key');
    hd.append(k, t); box.append(hd, m, kf, cl, say);
    document.body.appendChild(box);

    let open = get(), touch = mq('(hover:none)'), cur = null, scr = '', sig = '', onEl = null, pend = null, pendT = 0, lastT = 0, px = -1, py = -1, trail = [], byKey = false, due = 0;
    let fitK = '', fitW = 0, fitN = 0, last = null, downAt = null, hush = false, kv = null, kg = 0, kh = 0;          // (its height: for which words and width; what it says; where a press began; a try, not shown yet)
    const fade = ()=>{ box.classList.remove('is-in'); void box.offsetWidth; box.classList.add('is-in'); };
    // ---- which screen: { el, name, key }, or null where there is no Info box (never over a live game or a position played out) ----
    function screen(){
      if(currentView==='history'){
        const x = TABS[GH_UI.view], el = x && $(x[0]);
        if(GH_UI.view==='positions' && !GH_UI.pcard && GH_UI.psub==='find') return null;          // a board to set up: nothing there is counted
        return el && !el.hidden ? { el, name:x[1], key:GH_UI.view+(GH_UI.view==='positions' ? '|'+(GH_UI.pcard || '')+'|'+(GH_UI.psub || '') : '') } : null;
      }
      if(currentView==='puzzle-dash') return { el:$('view-puzzle-dash'), name:'Puzzle Dashboard', key:'pzd' };
      if(currentView==='play-history'){
        const g = HV_STATE && HV_STATE.game;
        return g && !g._practice && !g._puzzle && !g._model ? { el:$('view-play-history'), name:'Game review', key:'rv|'+g.id, rv:true } : null;
      }
      return null;
    }
    // ---- what a card says ----
    const clean = (s)=> s.replace(/\s+/g, ' ').trim();
    const scopeOf = (n, S)=>{ const c = n && n.closest ? n.closest(SCOPE) : null; return c && S.el.contains(c) ? c : null; };
    function blocks(S, c){          // the moved words of card c (null: of the screen, outside every card), in order
      const out = [], seen = [];
      (c || S.el).querySelectorAll(FP).forEach(e=>{
        if(e.hidden || !e.parentElement || e.parentElement.closest('.info-only')) return;
        if(scopeOf(e.parentElement, S)!==c) return;
        const b = e.classList.contains('info-part') ? e.parentElement : e;
        if(b.hidden || seen.indexOf(b) >= 0) return;
        seen.push(b);
        const x = clean(b.textContent);
        if(x) out.push({ n:b, t:x });
      });
      const rank = (b)=> !shown(b.n) ? 2 : c && !ownLine(b.n.parentElement, c) ? 1 : 0;          // the card's own lines, then its parts', a closed fold's last
      return [0, 1, 2].reduce((L, r)=> L.concat(out.filter(b=> rank(b)===r)), []);
    }
    // a line of the card's own: in the card itself, its .ga-x, or around its heading
    function ownLine(p, c){ if(p===c || p.matches('.ga-x')) return true; const h = head(c); return !!h && p.contains(h); }
    const head = (c)=>{ const l = c.getAttribute('aria-labelledby'); return (l && $(l)) || Array.prototype.find.call(c.querySelectorAll('h2, h3, h4, .ct-k'), h=> h.closest(SCOPE)===c) || null; };
    const shown = (n)=> n.parentElement.getClientRects().length > 0;
    function titleOf(c){
      if(c.dataset.info) return c.dataset.info;
      const h = head(c);
      if(!h) return c.getAttribute('aria-label') || '';
      if(h.getAttribute('aria-label')) return h.getAttribute('aria-label');
      let x = '';
      h.childNodes.forEach(n=>{ if(n.nodeType===3) x += n.data; else if(n.nodeType===1 && !n.matches('.ct-chip, .ct-tag')) x += n.textContent; });
      return clean(x);
    }
    const sents = (x)=> x.replace(/\. +(?=[A-Z0-9\u201c]|chess\.com)/g, '.\u0001').split('\u0001');
    // n: what is pointed at -> { c, key, title, lit:[..], more:[..] }; null when it is in no card, or the card has nothing to say
    function explain(S, n){
      const c = scopeOf(n, S);
      if(!c) return null;
      let B = blocks(S, c);
      if(!B.length){ const o = scopeOf(head(c), S); if(o && o!==c) B = blocks(S, o); }          // a part that goes by another card's heading: that card's words
      const src = blocks(S, null), title = titleOf(c);
      if(!title || (!B.length && !src.length)) return null;          // (the chips over the cards have no name)
      let lit = [], more = [];
      const tab = LIT[c.id], up = (e)=>{ let k = 0; for(let x = n; x && x!==e; x = x.parentElement) k++; return k; };          // (how far up the part is)
      const hit = tab ? tab.map(x=> [x[1], n.closest(x[0])]).filter(x=> x[1] && c.contains(x[1])).sort((a, b)=> up(a[1]) - up(b[1])).map(x=> x[0]) : [];          // the nearest part's first
      const inner = (b)=>{ const p = b.n.parentElement; return p!==c && !p.matches('.ga-x') && p.contains(n) && n!==c; };       // a part of the card with words of its own
      if(hit.length){ B.forEach(b=> sents(b.t).forEach(s=> (hit.some(r=> r.test(s)) ? lit : more).push({ s, b }))); const at = (s)=> hit.findIndex(r=> r.test(s)); lit.sort((a, b)=> at(a.s) - at(b.s)); }
      if(!lit.length){ more = []; B.forEach(b=> (inner(b) ? lit : more).push({ s:b.t, b })); }
      if(!lit.length || !more.length){ lit = B.map(b=> ({ s:b.t, b })); more = []; }
      const join = (L)=>{ const out = []; L.forEach((x, i)=>{ if(i && L[i - 1].b===x.b) out[out.length - 1] += ' '+x.s; else out.push(x.s); }); return out; };
      return { c, n, title, lit:join(lit), more:join(more), src:src.map(b=> b.t).join(' '), all:B.map(b=> b.t) };
    }
    // ---- drawn ----
    function ring(c){
      if(onEl===c) return;
      if(onEl) onEl.classList.remove('ib-on', 'ib-on-out');
      onEl = null;
      if(!c || /^T/.test(c.tagName)) return;          // (a table's part: its name in the box says it)
      onEl = c;
      c.classList.add('ib-on');
      const g = getComputedStyle(c);
      if(Math.min(parseFloat(g.paddingTop), parseFloat(g.paddingLeft), parseFloat(g.paddingRight)) < 8) c.classList.add('ib-on-out');
    }
    // a structure's page, its words linked: the color key at the foot
    function keyOn(S){
      if(!S || currentView!=='history' || GH_UI.view!=='positions' || !GH_UI.pcard || typeof psRefKey!=='function') return false;
      const p = $('ps-page'); return !!p && !p.hidden && !!p.querySelector('.ps-ref');
    }
    function foot(on){
      if(on && !kf.firstChild) kf.appendChild(psRefKey());
      if(kf.hidden===on) kf.hidden = !on;
      if(box.classList.contains('has-key')!==on) box.classList.toggle('has-key', on);
    }
    function draw(S, title, lit, more, src, c, all){
      const kk = keyOn(S), s = JSON.stringify([S.name, title, lit, more, src, kk]), turn = !cur || cur.title!==title;
      cur = c ? { c, id:c.id, title } : null;
      ring(c);
      if(s===sig) return;
      sig = s;
      last = [S, title, lit, more, src, c, all];
      k.textContent = S.name; t.textContent = title;
      foot(kk);
      // How tall: set when the box opens and when the card it explains changes (or its words, or the box's width). A part of the
      // same card pointed at only puts other sentences first: the box holds still, at the larger of the whole card's height and this.
      const key = JSON.stringify([S.name, title, src, lit.concat(more).map(sents).reduce((a, x)=> a.concat(x), []).sort(), kk]), again = key!==fitK || box.clientWidth!==fitW;
      let h = 0;
      if(box.classList.contains('is-side')){ fill(lit, more, src, c); fitK = ''; }          // (the drawer: top to bottom, nothing to fit)
      else {
        if(again && c && all && (more.length || lit.join('\u0001')!==all.join('\u0001'))){ fill(all, [], src, c); h = natural(); }
        fill(lit, more, src, c);
        if(again){ h = Math.max(h, natural()); fitK = h > 0 ? key : ''; fitW = box.clientWidth; if(h > 0) setFit(h); }
      }
      m.scrollTop = 0;
      if(c && !touch && say.textContent!==title) say.textContent = title;
      if(turn && !hush) fade();
      if(S.rv && box.classList.contains('is-strip')) stand(S, 'is-strip');
      reach();
      settle();
    }
    function fill(lit, more, src, c){
      m.textContent = '';
      lit.forEach(x=>{ if(c) lines(x, 'ib-lit'); else m.appendChild(ghEl('p', 'ib-lit', x)); });
      more.forEach(x=> lines(x, 'ib-more'));
      if(src){ const p = ghEl('p', 'ib-src'); p.append(ghEl('b', '', 'Everywhere on this screen: '), document.createTextNode(src)); m.appendChild(p); }
    }
    // the height the box needs for all its words (and its heading, where that stands beside them), read where they stand
    function natural(){
      const was = box.classList.contains('is-slim'); if(was) box.classList.remove('is-slim');
      const L = m.children, a = L[0], z = L[L.length - 1];
      let h = 0;
      if(a && m.getClientRects().length){
        const wh = z.getBoundingClientRect().bottom - a.getBoundingClientRect().top + (parseFloat(getComputedStyle(z).marginBottom) || 0), hr = hd.getBoundingClientRect(), mr = m.getBoundingClientRect();
        const side = Math.abs(hr.top - mr.top) < 4 && hr.right <= mr.left + 1;
        // (the color key at the foot taller than the room the box has now: the words' row is squeezed to nothing, so the box's height
        // is short of its fixed part by what runs past its foot; that is added back)
        let over = 0;
        if(!kf.hidden){ const br = box.getBoundingClientRect(), cs = getComputedStyle(box); over = Math.max(0, kf.getBoundingClientRect().bottom - (br.bottom - (parseFloat(cs.paddingBottom) || 0) - (parseFloat(cs.borderBottomWidth) || 0))); }
        h = Math.ceil(box.offsetHeight - m.clientHeight + over + (side ? Math.max(wh, hd.scrollHeight, 32) : wh)) + 1;
      }
      if(was) box.classList.add('is-slim');
      return h;
    }
    function setFit(h){ fitN = h; const v = h+'px'; if(box.style.getPropertyValue('--ib-fit')!==v) box.style.setProperty('--ib-fit', v); }
    // one sentence a line: "Behind = ...", "Move 25: ..."
    function lines(x, cls){
      sents(x).forEach((y, i)=>{
        const p = ghEl('p', cls+(i ? '' : ' is-1')), z = /^(?:chess\.com)?[^.,;:=]{2,36}?(?=( =|:) )/.exec(y);
        if(z) p.appendChild(ghEl('b', '', z[0]));
        p.appendChild(document.createTextNode(y.slice(z ? z[0].length : 0)));
        m.appendChild(p);
      });
    }
    // words past the box's height (only where they are taller than its cap): reached with Tab, then the arrow keys; the wheel, a
    // trackpad or a finger anywhere over the box scrolls them (below)
    function reach(){
      if(box.hidden) return;
      let o = m.scrollHeight > m.clientHeight + 1;
      if(o && fitN && !box.classList.contains('is-side') && Math.abs(box.offsetHeight - fitN) < 1.5){ setFit(fitN + m.scrollHeight - m.clientHeight); o = m.scrollHeight > m.clientHeight + 1; }          // (a few pixels more than measured: it grows to them, up to its cap)
      if(o!==(m.tabIndex===0)) m.tabIndex = o ? 0 : -1;
      const ko = !kf.hidden && kf.scrollHeight > kf.clientHeight + 1;          // (the color key past its room: reached with Tab too)
      if(ko!==(kf.tabIndex===0)) kf.tabIndex = ko ? 0 : -1;
      if(box.classList.contains('is-over')!==o) box.classList.toggle('is-over', o);
      more();
    }
    function more(){ m.classList.toggle('is-more', m.scrollHeight - m.clientHeight - m.scrollTop > 3); }
    m.addEventListener('scroll', more, { passive:true });
    kf.addEventListener('keydown', (e)=>{ if(kf.tabIndex===0 && /^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) e.stopPropagation(); });
    m.addEventListener('keydown', (e)=>{ if(m.tabIndex===0 && /^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) e.stopPropagation(); });      // the arrows scroll the words, never the review's moves
    // over the heading, the margins or the X: the wheel and a finger scroll the words too, never the page behind (over the words they
    // scroll as ever, and stop at their ends)
    const inKey = (n)=> kf.contains(n) && kf.scrollHeight > kf.clientHeight + 1;          // (the color key, where it scrolls in its own room: it scrolls itself)
    box.addEventListener('wheel', (e)=>{
      if(!box.classList.contains('is-over') || m.contains(e.target) || inKey(e.target) || e.ctrlKey) return;
      e.preventDefault();
      m.scrollTop += e.deltaY*(e.deltaMode===1 ? 18 : e.deltaMode===2 ? m.clientHeight : 1);
    }, { passive:false });
    let fy = null;
    let fz = false;
    box.addEventListener('touchstart', (e)=>{ const k = inKey(e.target); fy = box.classList.contains('is-over') && e.touches.length===1 && !m.contains(e.target) && !k ? e.touches[0].clientY : null; fz = box.classList.contains('is-side') && !box.classList.contains('is-over') && !k; }, { passive:true });
    box.addEventListener('touchmove', (e)=>{ if(fz){ if(e.cancelable) e.preventDefault(); return; } if(fy==null || e.touches.length!==1) return; const y = e.touches[0].clientY; if(e.cancelable) e.preventDefault(); m.scrollTop += fy - y; fy = y; }, { passive:false });
    box.addEventListener('touchend', ()=>{ fy = null; fz = false; }, { passive:true });
    function rest(S){
      cur = null;
      draw(S, 'Info box', [touch ? 'Scroll: the rule or source of the card you are looking at shows here, if it has one.' : 'Point at a number or a card, or reach it with Tab: its rule or source shows here, if it has one.'], [], blocks(S, null).map(b=> b.t).join(' '), null);
    }
    function show(S, x){ draw(S, x.title, x.lit, x.more, x.src, x.c, x.all); if(cur && cur.c===x.c) cur.n = x.n; }          // (n: the part pointed at)
    // ---- where it stands ----
    // In Repertoire Lab this page is a frame that can be taller than the window (its player page) or partly scrolled out of it: then
    // what of it is on screen there counts, not the frame's own edges
    function tall(){
      try{
        const fe = window.frameElement, P = window.parent;
        if(!fe || P===window || !root.classList.contains('rl-embed')) return null;
        const r = fe.getBoundingClientRect();
        return r.height > 0 && (r.top < -2 || r.bottom > P.innerHeight + 2) ? { fe, P } : null;
      }catch(e){ return null; }
    }
    function seen(T){
      const r = T.fe.getBoundingClientRect(), D = T.P.document, x = r.left + r.width/2, H = T.P.innerHeight;
      let b = Math.min(H, r.bottom), a = Math.max(0, r.top);
      for(let i = 0; i < 24 && b > a && D.elementFromPoint(x, b - 1)!==T.fe; i++) b -= 8;          // under the page's own bars
      for(let i = 0; i < 24 && b > a && D.elementFromPoint(x, a + 1)!==T.fe; i++) a += 8;
      return { top:a - r.top, bottom:b - r.top };
    }
    function view(){ const T = tall(), top = T ? seen(T) : { top:0, bottom:window.innerHeight }; return { top:top.top, bottom:top.bottom - (box.hidden || box.classList.contains('is-off') || !box.classList.contains('is-strip') ? 0 : box.offsetHeight) }; }
    function place(){
      const S = screen(), on = !!S && open, W = S ? sideW(S) : 0;
      // (the drawer opened or put away, or another width, by no hand or key: at once; else it slides, unless motion is reduced)
      const was = !box.hidden && box.classList.contains('is-side') && box.classList.contains('is-open'), calm = (!anim || still()) && ((on && W > 0)!==was || (was && box.style.getPropertyValue('--ib-sw')!==W+'px'));
      if(calm){ box.classList.add('is-still'); sTab.classList.add('is-still'); }
      fab.hidden = !S || W > 0; sTab.hidden = !W; rvw.hidden = !(S && S.rv);
      const vh = $('view-history').classList;
      fab.classList.toggle('in-rv', !!(S && S.rv)); fab.classList.toggle('is-wide', vh.contains('is-gho') || vh.contains('is-gha') || vh.contains('is-ghz') || !(vh.contains('is-ghp') && vh.contains('is-psp')));     // (every tab is wide since 2026-12-03/06, but a structure's own page)
      [fab, rv, sTab].forEach(b=>{ const x = on ? 'true' : 'false'; if(b.getAttribute('aria-expanded')!==x) b.setAttribute('aria-expanded', x); });
      atShow();
      if(W) stick(W);
      if(!on){
        if(root.classList.contains('ib-strip')) root.classList.remove('ib-strip');          // (only when it is there: a class list written to the same value still tells every observer of <html>, and one here calls this again, each frame)
        box.style.removeProperty('--ib-lift'); box.style.removeProperty('--ib-cap'); ring(null);
        shift(W ? gut() : 0);
        if(was && W && anim && !still()){          // (slides out with its words, then is put away)
          box.classList.remove('is-open');
          clearTimeout(hideT); hideT = setTimeout(()=>{ hideT = 0; if(!open && box.classList.contains('is-side')){ box.hidden = true; box.classList.remove('is-side'); } }, 760);
        }
        else if(!(hideT && W)){ clearTimeout(hideT); hideT = 0; if(!box.hidden) box.hidden = true; if(box.classList.contains('is-side') || box.classList.contains('is-open')) box.classList.remove('is-side', 'is-open'); }          // (on its way out it goes on)
        unstill(calm); settle(); mode0 = ''; return;
      }
      clearTimeout(hideT); hideT = 0;
      if(kv){ const K = kg + kh - (root.classList.contains('rl-history') ? kg + 20 : 14); unkeep(); if(K > 0 && !W) rooms().forEach(e=> e.style.setProperty('--ib-room', K+'px')); }          // (opened again where its room was kept: that room at first, so the page holds still)
      let mode = 'is-strip', host = document.body, css = null;
      if(W) mode = 'is-side';
      else if(S.rv && mq('(min-width:900px)')){
        const three = mq('(min-width:1440px) and (min-height:561px)'), side = document.querySelector('#view-play-history .hv-side'), L = document.querySelector('#view-play-history .hv-sidecol-review');
        const r = three ? L.getBoundingClientRect() : null;
        mode = 'is-flow'; host = three ? L : side;
        const T = three && tall(), foot = T ? Math.min(window.innerHeight, seen(T).bottom) : window.innerHeight;
        if(three && foot - r.bottom >= 130){ mode = 'is-col'; host = document.body; css = { left:r.left+'px', width:r.width+'px', top:(r.bottom + 6)+'px', maxHeight:(foot - r.bottom - 12)+'px' }; }          // (as tall as its words, down to the window's foot)
        else css = { maxHeight:Math.max(150, Math.round(Math.min(host.clientHeight || window.innerHeight, window.innerHeight)*.5))+'px' };          // (in its column: half of it at most, the cards above keep the rest)
      }
      if(box.parentNode!==host) host.appendChild(box);
      ['left', 'width', 'top', 'height', 'maxHeight'].forEach(p=>{ const v = css && css[p] || ''; if(box.style[p]!==v) box.style[p] = v; });
      ['is-strip', 'is-col', 'is-flow', 'is-side'].forEach(c=> box.classList.toggle(c, c===mode));
      box.hidden = false;
      if(root.classList.contains('ib-strip')!==(mode==='is-strip')) root.classList.toggle('ib-strip', mode==='is-strip');
      if(W){ if(!box.classList.contains('is-open')){ void box.offsetWidth; box.classList.add('is-open'); } shift(W + TABW, true); }          // (from where it is: off the screen's edge, or on its way out)
      else { box.classList.remove('is-open'); shift(0); }
      unstill(calm);
      stand(S, mode);
      if(last && last[0].key===S.key && (mode!==mode0 || (mode!=='is-side' && fitW && box.clientWidth!==fitW))){ sig = ''; fitK = ''; draw.apply(null, last); }          // (another width, or another place: the words wrap anew)
      mode0 = mode;
      reach();
    }
    // ---- from the side (2026-11-26) ----
    // The drawer's width where this window has room for it and the page beside it (0: none, the box comes from the bottom): min(34rem,
    // 44vw), less where the page needs its 780px (Game History's wide tabs lay out well down to there), never under 360px; never on a
    // phone, nor in the review (its board, the cards it explains on its left and the moves fill the width: it keeps its own box beside
    // the board), nor where Settings says From the bottom (lookPrefs.infoBoxAt, this device only; Repertoire Lab has no Settings: the side)
    const TABW = 32, SIDE_MIN = 360, PAGE_MIN = 780, N1 = 1180, N2 = 900;
    const ibAt = ()=>{ try{ return lookPrefs.infoBoxAt==='bottom' ? 'bottom' : 'side'; }catch(e){ return 'side'; } };
    let REM = 0, anim = false, anc = null, pushed = 0, hideT = 0, flipT = 0, mode0 = '', hold = null, sideT = 0, selfS = 0;
    function sideRoom(){
      if(mq('(max-width:700px)')) return 0;
      if(!REM) REM = parseFloat(getComputedStyle(root).fontSize) || 16;
      const vw = root.clientWidth || window.innerWidth, w = Math.floor(Math.min(34*REM, window.innerWidth*.44, vw - (root.classList.contains('rl-history') ? 700 : PAGE_MIN) - TABW));          // (Repertoire Lab's player page: its tabs, without Game History's head, lay out well down to 700px)
      return w >= SIDE_MIN ? w : 0;
    }
    const sideW = (S)=> !S || S.rv || ibAt()==='bottom' ? 0 : sideRoom();
    const still = ()=> mq('(prefers-reduced-motion:reduce)');
    function unstill(calm){ if(calm) requestAnimationFrame(()=> requestAnimationFrame(()=>{ box.classList.remove('is-still'); sTab.classList.remove('is-still'); })); }
    const setp = (e, k, v)=>{ if(e.style.getPropertyValue(k)!==v){ if(v) e.style.setProperty(k, v); else e.style.removeProperty(k); } };
    // its width, and in Repertoire Lab's frame (taller than the window) what of it is on screen: the drawer over that, the tab at its middle
    function stick(W){
      const T = tall(), v = T ? seen(T) : null, H = window.innerHeight, top = v ? Math.max(0, Math.round(v.top)) : 0, bot = v ? Math.max(0, Math.round(H - v.bottom)) : 0;
      setp(box, '--ib-sw', W+'px'); setp(sTab, '--ib-sw', W+'px');
      setp(box, '--ib-top', top ? top+'px' : ''); setp(box, '--ib-bot', bot ? bot+'px' : ''); setp(sTab, '--ib-tt', v ? Math.round((top + H - bot)/2)+'px' : '');
    }
    let sideF = 0;
    const sideSoon = ()=>{
      if(sTab.hidden) return;
      if(tall() && performance.now() - selfS > 250){ [box, sTab].forEach(e=>{ if(!e.classList.contains('is-scr')) e.classList.add('is-scr'); }); clearTimeout(sideT); sideT = setTimeout(sideRest, 170); return; }          // (Repertoire Lab's page scrolling: what is placed by what is on screen would follow a frame late)
      if(!sideF) sideF = requestAnimationFrame(()=>{ sideF = 0; const W = sideW(screen()); if(W && !sTab.hidden) stick(W); });
    };
    function sideRest(){ sideT = 0; const W = sideW(screen()); if(W && !sTab.hidden) stick(W); [box, sTab].forEach(e=>{ if(e.classList.contains('is-scr')) e.classList.remove('is-scr'); }); if(open && touch && box.classList.contains('is-side')) read(true); }
    // The page beside it: #wrap moved right by P (0: back) and as narrow as what is left, the home button to the drawer's edge; smoothly when it is
    // opened or closed (the wrap laid out at once, then slid from where it was), and what was in sight (the card explained, else the
    // one a third down the screen) stays where it was on the screen
    function shift(P, D){
      const w = $('wrap');
      if(!w) return;
      P = Math.max(0, Math.round(P));
      const room = P ? (root.clientWidth || window.innerWidth) - P : 0, n1 = !!P && room < N1, n2 = !!P && room < N2, dr = !!P && !!D && room <= 1100;          // (dr: the open drawer, not its closed tab; 1100 as the tiles' own rule for a window. Nothing read when there is nothing to move: the bottom box's kept room is set before the page is laid out again)
      if(Math.abs(P - pushed) < 1 && w.classList.contains('ib-n1')===n1 && w.classList.contains('ib-n2')===n2 && w.classList.contains('ib-dr')===dr) return;
      const T = tall(), a = anc || pivot(), a0 = a ? a.getBoundingClientRect().top : 0, x0 = w.getBoundingClientRect().left, go = anim && !still();
      pushed = P;
      root.style.overflowAnchor = 'none';          // (the browser's own scroll anchoring would move the page twice; a plain property, which restyles <html> alone)
      if(P){ w.style.setProperty('--ib-px', P+'px'); w.classList.add('ib-push'); } else { w.classList.remove('ib-push'); w.style.removeProperty('--ib-px'); }
      if(w.classList.contains('ib-n1')!==n1) w.classList.toggle('ib-n1', n1);
      if(w.classList.contains('ib-n2')!==n2) w.classList.toggle('ib-n2', n2);
      if(w.classList.contains('ib-dr')!==dr) w.classList.toggle('ib-dr', dr);
      const x1 = w.getBoundingClientRect().left;
      if(a && a.isConnected){ const dy = a.getBoundingClientRect().top - a0; if(Math.abs(dy) >= 1){ if(T) selfS = performance.now(); try{ (T ? T.P : window).scrollBy({ top:dy, behavior:'instant' }); }catch(e){} } }          // (Repertoire Lab's page moved by this, not by you: the drawer's words stay as it slides in)
      requestAnimationFrame(()=>{ if(root.style.overflowAnchor) root.style.overflowAnchor = ''; });
      const h = $('home-fab');
      if(h){ h.style.transition = go ? 'translate .72s cubic-bezier(0.14, 0.9, 0.22, 1)' : 'none'; h.style.translate = D && P ? (P - TABW - 8)+'px 0' : ''; }          // (on the drawer's edge, above its tab: clear of the cards)
      clearTimeout(flipT);
      if(go && Math.abs(x1 - x0) > 1){
        w.style.transition = 'none'; w.style.translate = Math.round(x0 - x1)+'px 0';
        void w.offsetWidth;
        w.style.transition = 'translate .72s cubic-bezier(0.14, 0.9, 0.22, 1)'; w.style.translate = '';
      } else { w.style.translate = ''; w.style.transition = ''; }
      flipT = setTimeout(()=>{ w.style.transition = ''; if(h) h.style.transition = ''; }, 800);
    }
    // the closed tab's room: where the page's cards would start under the tab and its finger's reach (a wide page, 1180px, in a window
    // under about 1230px: an iPad on its side), the page starts beside it, 16px past the tab
    function gut(){
      const w = $('wrap');
      if(!w || w.classList.contains('play-mode')) return 0;
      const g = getComputedStyle(w), pl = parseFloat(g.paddingLeft) || 0, mw = parseFloat(g.maxWidth), vw = root.clientWidth || window.innerWidth, need = TABW + 16;
      return (vw - Math.min(mw > 0 ? mw : vw, vw))/2 + pl < need ? need - pl : 0;
    }
    function pivot(){
      const S = screen();
      if(!S) return null;
      const v = view(), y = v.top + (v.bottom - v.top)*.3, ok = (r)=> r.height > 2 && r.bottom > v.top && r.top < v.bottom;
      if(cur && cur.c.isConnected && ok(cur.c.getBoundingClientRect())) return cur.c;
      let below = null;
      for(const c of S.el.querySelectorAll(SCOPE)){ const r = c.getBoundingClientRect(); if(!ok(r)) continue; if(r.top <= y && r.bottom > y) return c; if(!below && r.top > y) below = c; }
      return below;
    }
    // Settings: From the bottom | From the side, and what it means on this screen
    const atRow = $('ibat-row'), atHint = $('ibat-hint'), AT_HINT = atHint ? atHint.textContent : '';
    const AT_PHONE = 'On a phone the Info box always comes from the bottom. From the side is for an iPad or a Mac.';
    const AT_NARROW = ()=> navigator.maxTouchPoints > 1 ? (window.innerHeight > window.innerWidth ? 'Upright, this screen is too narrow for the drawer beside the page, so here the box comes from the bottom. Turn the iPad on its side for the drawer.' : 'This screen is too narrow for the drawer beside the page, so here the box comes from the bottom.')
      : 'This window is too narrow for the drawer beside the page, so here the box comes from the bottom. Widen the window for the drawer.';
    function atShow(){
      if(!atRow || !atHint) return;
      const v = ibAt();
      atRow.querySelectorAll('.toggle').forEach(b=>{ const on = b.dataset.val===v, p = on ? 'true' : 'false'; if(b.classList.contains('active')!==on) b.classList.toggle('active', on); if(b.getAttribute('aria-pressed')!==p) b.setAttribute('aria-pressed', p); });
      const t = mq('(max-width:700px)') ? AT_PHONE : v==='side' && !sideRoom() ? AT_NARROW() : AT_HINT;
      if(atHint.textContent!==t) atHint.textContent = t;
    }
    if(atRow) atRow.addEventListener('click', (e)=>{
      const b = e.target.closest ? e.target.closest('.toggle') : null;
      if(!b || !atRow.contains(b)) return;
      const v = b.dataset.val==='bottom' ? 'bottom' : 'side';
      if(ibAt()!==v){ try{ lookPrefs.infoBoxAt = v; saveLookPrefs(); }catch(err){} }
      atShow(); soon();
    });
    // the strip: never over the board and its controls (one column), in Repertoire Lab's player page at the foot of what is on screen
    function stand(S, mode){
      let off = false, slim = false;
      if(mode==='is-strip'){
        const T = tall(), v = T ? seen(T) : null;
        if(v){ off = v.bottom - v.top < 220; box.style.setProperty('--ib-lift', Math.max(0, Math.round(window.innerHeight - v.bottom))+'px'); box.style.setProperty('--ib-cap', Math.round((v.bottom - v.top)*(mq('(max-width:700px)') ? .85 : .7))+'px'); }          // (its cap: of what is on screen)
        else { box.style.removeProperty('--ib-lift'); box.style.removeProperty('--ib-cap'); }
        const ed = S.rv ? null : editor(S);
        if(ed && !off){ const H = v ? v.bottom : window.innerHeight, h = strip(); off = ed.some(e=>{ const r = e && e.getClientRects().length ? e.getBoundingClientRect() : null; return !!r && r.height > 0 && r.bottom > H - h && r.top < H; }); }
        if(S.rv){
          const H = v ? v.bottom : window.innerHeight;
          const h = strip(), low = ['hv-row-top', 'hv-row-bottom', 'hv-controls', 'hv-cd', 'hv-sq-ask'].map($).concat(document.querySelector('#view-play-history .hv-frame'))
            .reduce((a, e)=>{ const r = e && e.getClientRects().length ? e.getBoundingClientRect() : null; return r && r.top < H ? Math.max(a, r.bottom) : a; }, 0);
          slim = !cur || low > H - h; off = off || low > H - 48;          // (nothing to say yet: one line of it)
        }
      }
      box.classList.toggle('is-slim', slim); box.classList.toggle('is-off', off);
      settle();
      const x = cur ? cur.title : slim ? (touch ? 'Info box: scroll to a card' : 'Info box: point at a card') : 'Info box';
      if(t.textContent!==x) t.textContent = x;
    }
    // the board to set up, on Positions: its pieces and buttons
    const editor = (S)=> S.key.slice(0, 9)==='positions' && $('ghp-setup').getClientRects().length ? [$('ghp-board'), $('ghp-palette')].concat(Array.from($('ghp-setup').querySelectorAll('button, input'))) : null;
    // the strip's whole height, slim or not
    function strip(){ const was = box.classList.contains('is-slim'); if(was) box.classList.remove('is-slim'); const h = box.offsetHeight; if(was) box.classList.add('is-slim'); return h; }
    // once its height may have changed: the corner pills stand on the strip, the page gets room for it at its foot, a chip it meets steps aside
    function settle(){
      const on = open && !box.hidden && box.classList.contains('is-strip'), now = (on && !box.classList.contains('is-off') ? box.offsetHeight : 0)+'px';
      document.querySelectorAll('.friends-widget, #rl-menu, .spotify-widget').forEach(e=>{ const v = e.style.getPropertyValue('--ib-now'); if(!on){ if(v) e.style.removeProperty('--ib-now'); } else if(v!==now) e.style.setProperty('--ib-now', now); });
      room(on);
      aside();
    }
    // the room: as tall as the strip; never made smaller where that would pull the page down under the pointer (it is, at the next card)
    function room(on){
      const was = parseFloat($('view-history').style.getPropertyValue('--ib-room')) || 0;
      if(!on){ liftN = 0; if(was) rooms().forEach(e=> e.style.removeProperty('--ib-room')); if(root.style.scrollPaddingBottom) root.style.scrollPaddingBottom = ''; return; }
      let h = strip();
      const se = document.scrollingElement || root, ih = window.innerHeight;
      if(h < was - .5){ if(tall() || se.scrollTop + ih > se.scrollHeight - (was - h) - 2) h = was; }
      // taller with the window's foot in the room (2026-11-26, the merge review: at the page's end the strip grew over the last card and
      // nothing moved): the page goes up as much, so what was clear of the strip stays clear. Not when it opens, nor in Repertoire Lab's
      // player page (its frame is as tall as its page: nothing of its own to scroll)
      const up = was > .5 && h > was + .5 && !tall() && se.scrollHeight - ih > 1 && se.scrollTop + ih > se.scrollHeight - was + .5 ? h - was : 0;
      if(Math.abs(h - was) > .5) rooms().forEach(e=> e.style.setProperty('--ib-room', h+'px'));
      if(up) lift(up);
      const sp = Math.round(h + 14)+'px'; if(root.style.scrollPaddingBottom!==sp) root.style.scrollPaddingBottom = sp;          // (the page's scroll padding: what is scrolled into view stays above the strip; a plain property, which restyles <html> alone)
    }
    // the page up by dy, at once; while you scroll it waits until the page rests (lifted()). The pointer held still: the card it was on
    // stays explained until it has gone 40px, as when the page moves beside the drawer
    let liftN = 0;
    function lift(dy){
      if(performance.now() - lastT < 150){ liftN += dy; return; }
      liftN = 0;
      if(!touch && mx >= 0) hold = [mx, my, performance.now()];
      try{ window.scrollBy({ top:dy, behavior:'instant' }); }catch(e){}
    }
    function lifted(){          // (once the page rests: the lift kept while you scrolled, if the window's foot is still in the room)
      const n = liftN; liftN = 0;
      if(!n || !open || box.hidden || !box.classList.contains('is-strip')) return;
      const se = document.scrollingElement || root, r = parseFloat($('view-history').style.getPropertyValue('--ib-room')) || 0;
      if(r > .5 && se.scrollTop + window.innerHeight > se.scrollHeight - r + .5) lift(n);
    }
    const rooms = ()=> [$('view-history'), $('view-puzzle-dash'), $('view-play-history')].filter(Boolean);          // (where --ib-room is read; it is not inherited; never <html>, whose every change restyles the whole page)
    // Put away at the page's foot (2026-11-26): the room it had stays while it is in sight and goes as the page is scrolled up, so
    // the page never jumps down under the pointer: a box of its own after the view's last child (Repertoire Lab's frame follows the
    // view's content height), so nothing of the page is read while it is put away. kv: the view kept taller, kg: the gap before
    // that box, kh: the box's height
    const ROOMV = '#view-history.active, #view-puzzle-dash.active, .wrap.play-mode #view-play-history.active';
    function roll(){          // [scrolled, window, page], of Repertoire Lab's page where this one is a frame taller than the window
      const T = tall(), D = T ? T.P.document : document, se = D.scrollingElement || D.documentElement;
      return [se.scrollTop, T ? T.P.innerHeight : window.innerHeight, se.scrollHeight];
    }
    function keepPre(){          // (while it is still open: the room's height, where the page is)
      if(box.hidden || box.classList.contains('is-off') || !root.classList.contains('ib-strip')) return null;
      const v = document.querySelector(ROOMV); if(!v) return null;
      const g = getComputedStyle(v), a = root.classList.contains('rl-history') ? getComputedStyle(v, '::after') : null, gap = parseFloat(g.rowGap) || 0;
      return { v, gap, p:(parseFloat(g.paddingBottom) || 0) + (a && a.content!=='none' ? (parseFloat(a.height) || 0) + gap : 0), s:roll() };
    }
    function keepPost(k){          // (once it is put away; nothing read, so the page is not laid out before the room is back)
      unkeep();
      const need = Math.min(k.p, k.s[0] + k.s[1] - k.s[2] + k.p);          // (as if the view had no padding of its own when closed: a few pixels too many at most)
      if(need < 1 || !k.v.isConnected) return;
      kv = k.v; kg = k.gap; kh = Math.max(0, need - kg);
      kv.style.setProperty('--ib-keep', kh+'px'); kv.classList.add('ib-kept');
      window.addEventListener('scroll', kfit, { passive:true }); window.addEventListener('resize', kfit);
    }
    function kfit(){
      if(!kv) return;
      if(open || !kv.isConnected || !kv.matches(ROOMV)){ unkeep(); return; }
      const s = roll(), K = kg + kh, need = s[0] + s[1] - (s[2] - K);          // (how far the window's foot is into the room)
      if(need >= K - .5) return;
      if(need <= .5){ unkeep(); return; }
      kh = Math.max(0, need - kg); kv.style.setProperty('--ib-keep', kh+'px');
    }
    function unkeep(){ if(!kv) return; const v = kv; kv = null; v.classList.remove('ib-kept'); v.style.removeProperty('--ib-keep'); window.removeEventListener('scroll', kfit); window.removeEventListener('resize', kfit); }
    const CHIPS = ['lichess-activity-widget', 'friends-widget', 'spotify-widget'];
    let chipT = 0;
    const chipSoon = ()=>{ if(!chipT) chipT = requestAnimationFrame(()=>{ chipT = 0; aside(); }); };          // (a chip filled in, opened or moved while the box is open)
    const chipRo = typeof ResizeObserver==='function' ? new ResizeObserver(chipSoon) : null, chipMo = new MutationObserver(chipSoon);
    function aside(){
      const sd = open && !box.hidden && box.classList.contains('is-side'), b = sd ? { left:0, top:0, right:pushed || (box.offsetWidth + TABW), bottom:window.innerHeight, height:window.innerHeight }
        : open && !box.hidden && !box.classList.contains('is-off') ? box.getBoundingClientRect() : null, hi = !!b && box.classList.contains('is-strip') && b.height > window.innerHeight*.4;
      CHIPS.forEach(id=>{
        const e = $(id); if(!e) return;
        let x = false;
        if(b){ const r = e.getBoundingClientRect(); x = (hi && id==='friends-widget') || (r.width > 0 && r.height > 0 && r.left < b.right - 1 && r.right > b.left + 1 && r.top < b.bottom - 1 && r.bottom > b.top + 1); }          // (the Friends pill stands on the strip: on one taller than 40% of the window it would float over the cards)
        if(e.classList.contains('ib-aside')!==x) e.classList.toggle('ib-aside', x);
      });
    }
    // ---- opened, closed ----
    function under(S){          // what the pointer is on right now, else what the keyboard is on
      let x = null;
      const n = mx < 0 ? null : document.elementFromPoint(mx, my);
      if(n && !box.contains(n)) x = explain(S, n);
      if(!x){ const a = document.activeElement; if(a && a!==document.body && a.matches(':focus-visible')) x = explain(S, a); }
      return x;
    }
    function set(v, why){
      const k = !v && open ? keepPre() : null;
      open = v; put(v);
      const S = screen();
      if(v) listen(); else unlisten();
      const side = !!(v && S && sideW(S)), x0 = side && (why==='key' || !touch) ? under(S) : null;          // (the drawer: what the pointer is on before the page moves beside it)
      anc = x0 ? x0.c : null; anim = true;
      hold = v && x0 && mx >= 0 ? [mx, my, performance.now()] : null;          // (the page moves beside the drawer under the still pointer: the card it was on stays explained until the pointer has gone 40px)
      try{ place(); }finally{ anim = false; anc = null; }
      if(k) keepPost(k);
      if(!v){ cur = null; sig = ''; fitK = ''; last = null; return; }
      if(!S) return;
      const x = side ? x0 : why==='key' || !touch ? under(S) : null;
      if(x) show(S, x); else if(touch) read(true); else rest(S);
    }
    const toggle = (why)=> set(!open, why);
    [fab, rv, sTab].forEach(b=> b.addEventListener('click', (e)=>{ if(e.pointerType) touch = e.pointerType==='touch'; toggle('icon'); }));
    cl.addEventListener('click', (e)=>{ set(false); if(e.detail===0){ const b = [rv, sTab, fab].find(x=> x.getClientRects().length); if(b) try{ b.focus({ preventScroll:true }); }catch(err){} } });
    const typing = (T)=> !!T && (/^(INPUT|TEXTAREA|SELECT)$/.test(T.tagName) || T.isContentEditable);
    const free = (e)=> (e.key==='i' || e.key==='I') && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing && !e.defaultPrevented;
    const esc = (e)=> e.key==='Escape' && open && !box.hidden && !box.classList.contains('is-off') && !e.metaKey && !e.ctrlKey && !e.altKey && !e.defaultPrevented;
    document.addEventListener('keydown', (e)=>{
      const x = esc(e);
      if(!(free(e) || x) || !screen() || typing(e.target) || typing(document.activeElement) || document.querySelector('.modal-overlay.active')) return;
      if((typeof HV_TAC_BOX!=='undefined' && HV_TAC_BOX) || (e.target.closest && e.target.closest('[role="menu"], [role="dialog"]')) || document.querySelector('.hv-pop, #gh-clamp-pop, #nb-wl')) return;
      if(x && screen().rv) return;          // (in the review Esc goes back to Game History, as ever: I and the X close the box there)
      e.preventDefault();
      if(x){ const f = box.contains(document.activeElement); set(false, 'key'); if(f){ const b = [rv, sTab, fab].find(y=> y.getClientRects().length); if(b) try{ b.focus({ preventScroll:true }); }catch(err){} } }
      else if(!e.repeat){ const f = box.contains(document.activeElement); toggle('key'); if(f && !open){ const b = [rv, sTab, fab].find(y=> y.getClientRects().length); if(b) try{ b.focus({ preventScroll:true }); }catch(err){} } }
    });
    // ---- pointing ----
    const NONE = { none:true };          // (nothing to say about what is pointed at)
    function later(x, ms){ pend = x; clearTimeout(pendT); pendT = setTimeout(()=>{ const y = pend; pend = null; const S = screen(); if(!y || !S || box.hidden) return; if(y===NONE){ if(cur) rest(S); } else if(y.c.isConnected) show(S, y); }, ms); }
    // the page between and behind the cards (what holds cards is no card): the box holds still there
    const gap = (S, n)=> !S.el.contains(n) ? n.contains(S.el) : !!n.querySelector(SCOPE);
    const drop = ()=>{ pend = null; clearTimeout(pendT); };
    const same = (x)=>{ if(!cur || cur.c!==x.c) return false; const S = screen(); return sig===JSON.stringify([S.name, x.title, x.lit, x.more, x.src, keyOn(S)]); };          // (as draw() signs it)
    // on its way to the box: the line of the pointer's last moves ends in it
    function heading(x, y){
      const a = trail[0], r = box.getBoundingClientRect();
      if(!a || r.width===0) return false;
      const dx = x - a[0], dy = y - a[1];
      if(Math.abs(dx) + Math.abs(dy) < 6) return false;
      for(let i = 1; i <= 24; i++){ const q = i*i*.35, X = x + dx*q, Y = y + dy*q; if(X >= r.left - 20 && X <= r.right + 20 && Y >= r.top && Y <= r.bottom + 40) return true; if(X < -50 || Y < -50 || X > window.innerWidth + 50 || Y > window.innerHeight + 50) break; }
      return false;
    }
    let memoN = null, memoX = null;
    function onMove(e){
      if(e.pointerType==='touch') return;
      if(e.clientX===px && e.clientY===py) return;          // the page moved, not the pointer
      const now = performance.now(), first = px < 0;
      px = e.clientX; py = e.clientY;
      trail.push([px, py, now]);
      while(trail.length > 1 && now - trail[0][2] > 110) trail.shift();
      if(first || now - lastT < 130) return;                // (scrolling)
      hand(false);
      const S = screen();
      if(!S || box.hidden) return;
      if(hold){ if(Math.hypot(px - hold[0], py - hold[1]) < 40){ drop(); return; } hold = null; }
      if(e.target.closest && e.target.closest('.modal-overlay')){ drop(); return; }          // (Settings or another dialog over the page: what the box says stays)
      if(box.contains(e.target) || sTab.contains(e.target)){ drop(); return; }
      if(e.target!==memoN){ memoN = e.target; memoX = explain(S, memoN); }          // (worked out once for each thing the pointer comes to)
      const x = memoX;
      if(!x){
        if(!cur || gap(S, memoN)) drop();
        else if(heading(px, py)) later(NONE, 600);
        else if(pend!==NONE) later(NONE, 350);
        return;
      }
      if(same(x)){ drop(); return; }
      if(heading(px, py)) later(x, 340);
      else if(!pend || pend===NONE || pend.c!==x.c || pend.title!==x.title) later(x, 70);
      else pend = x;
    }
    // ---- a finger: the card at the reading line, or the one tapped ----
    let cand = null, readT = 0, idleT = 0;
    function atLine(S){
      const v = view(), line = v.top + (v.bottom - v.top)*.4;
      let best = null, bd = 1e9;
      S.el.querySelectorAll(SCOPE).forEach(c=>{
        if(!c.getClientRects().length) return;
        const r = c.getBoundingClientRect();
        if(r.height < 2 || r.bottom < v.top + 40 || r.top > v.bottom - 20) return;
        const d = line < r.top ? r.top - line : line > r.bottom ? line - r.bottom : 0;
        if(d < bd - .5 || (d < bd + .5 && best && (best.contains(c) || (cur && cur.c===c)))){ best = c; bd = d; }
      });
      return best && bd < (v.bottom - v.top)*.35 ? best : null;
    }
    function read(now){
      const S = screen();
      if(!S || !open) return;
      const c = atLine(S);
      if(now || c===cand){ if(!c){ if(now) rest(S); } else if(!(cur && cur.c===c)) readOn(S, c); }
      cand = c;
    }
    // the next card, if it is still at the reading line once the box is as tall as its words are (the line is 40% down what the box
    // leaves of the screen); if the line would fall back on the card before, that one stays a little longer, so the box never goes
    // back and forth as you scroll (all before the screen is drawn again)
    function readOn(S, c){
      const back = cur && last ? last : null, x = explain(S, c);
      if(!x){ rest(S); return; }
      hush = true; show(S, x); hush = false;
      const c2 = back ? atLine(S) : c;
      if(c2 && c2!==c && c2===back[5]){ hush = true; sig = ''; draw.apply(null, back); hush = false; return; }
      fade();
    }
    function onScroll(e){
      const T = e && e.target;
      if(T && T!==document && T!==root && T!==document.body) return;
      lastT = performance.now();
      drop();
      if(hold && lastT - hold[2] > 300) hold = null;          // (a scroll of yours, not the page's own as it moved beside the drawer)
      if(box.hidden && !open) return;
      if(!e){          // the page around this frame scrolled: out of the way, then back at the foot of what is on screen
        if(box.classList.contains('is-side')){ sideSoon(); return; }          // (the drawer: over what is on screen at once)
        if(!box.hidden) box.classList.add('is-off');
        clearTimeout(idleT);
        idleT = setTimeout(()=>{ const S = screen(); if(S && open){ place(); if(touch) read(true); } }, 170);
        return;
      }
      if(!readT) readT = setTimeout(()=>{ readT = 0; const S = screen(); if(!S || box.hidden) return; if((S.rv || /^positions/.test(S.key)) && box.classList.contains('is-strip')) stand(S, 'is-strip'); if(touch) read(false); }, 130);
      clearTimeout(idleT);
      idleT = setTimeout(()=>{ const S = screen(); if(!S || box.hidden) return; if((S.rv || /^positions/.test(S.key)) && box.classList.contains('is-strip')) stand(S, 'is-strip'); if(liftN) lifted(); if(touch) read(true); }, 170);
    }
    function hand(v){ if(touch===v) return; touch = v; if(!cur){ const S = screen(); if(S && open && !box.hidden) rest(S); } }          // a finger, or a mouse or trackpad: the words at rest are its own
    function onDown(e){ byKey = false; hand(e.pointerType==='touch'); downAt = box.contains(e.target) ? null : [e.clientX, e.clientY, performance.now()]; }
    const away = (n, d0, x, y)=> !!d0 && open && !box.hidden && !box.classList.contains('is-off') && !!n && !box.contains(n) && !(n.closest && n.closest('.ib-fab, .ib-tab, .modal-overlay')) && Math.abs(x - d0[0]) + Math.abs(y - d0[1]) <= 12;
    function onUp(e){
      if(e.pointerType!=='touch') return;
      const d0 = downAt;
      if(!d0) return;
      downAt = null;          // (the click that may follow does nothing more; nor does a long press)
      if(performance.now() - d0[2] < 500 && away(e.target, d0, e.clientX, e.clientY)) tapped(e.target);
    }
    function onCancel(){ downAt = null; }
    // Put away by a click or a tap on an empty spot outside it (2026-11-26, the user: "have it put away by just outer clicking on an
    // empty spot on the page"). A control (a link, a button, a field, a tab, a row, a board, a move: anything with a hand pointer) does
    // its own job and the box stays. Not a drag, nor a selection begun in the box, nor the keys, nor its "i" buttons (they close it
    // themselves), nor while it is out of the way
    const CTRL = 'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"], [contenteditable]:not([contenteditable="false"]), [tabindex="0"], .board-frame, .board, [data-node]';
    function control(n){
      if(!n || !n.closest) return false;
      if(n.closest(CTRL)) return true;
      try{ return /^(pointer|grab|grabbing|move|crosshair|cell|copy|zoom-in|zoom-out|context-menu|col-resize|row-resize|ew-resize|ns-resize)$/.test(n.ownerDocument.defaultView.getComputedStyle(n).cursor); }catch(e){ return false; }
    }
    function onClick(e){
      const d0 = downAt;
      downAt = null;
      if(e.detail && away(e.target, d0, e.clientX, e.clientY) && !control(e.target)) set(false, 'out');
      soon();
    }
    // a tap (no pointer hovers on a touch screen): on a card the box does not explain yet, that card is explained, as pointing does;
    // on the card it explains, or on an empty spot, it is put away; a control does its own job
    function tapped(n){
      const S = screen(), x = S ? explain(S, n) : null;
      if(x && !(cur && cur.c===x.c)){ requestAnimationFrame(()=>{ const S2 = screen(); if(!S2 || S2.key!==scr || !open || !n.isConnected) return; const y = explain(S2, n); if(y) show(S2, y); }); return; }
      if(!control(n)) set(false, 'out');
    }
    function onKey(e){ byKey = e.key==='Tab'; if(byKey) hand(false); soon(); }
    function onFocus(e){
      const S = screen();
      if(!S || box.hidden || box.contains(e.target) || !byKey) return;
      drop();
      const x = explain(S, e.target);
      if(x) show(S, x); else if(cur) later(NONE, 350);
      clear(e.target);
    }
    // what the keyboard reached is never under the strip
    function clear(n){
      if(!box.classList.contains('is-strip') || box.classList.contains('is-off') || box.contains(n)) return;
      const r = n.getBoundingClientRect(), b = box.getBoundingClientRect(), T = tall();
      if(r.bottom > b.top - 8 && r.top < b.bottom) try{ (T ? T.P : window).scrollBy({ top:Math.min(r.bottom - b.top + 24, r.top - (T ? seen(T).top : 0) - 8), behavior:'instant' }); }catch(e){}          // (one taller than the room above the box: its top in sight)
    }
    // ---- another screen, another game, a card drawn again ----
    function sync(){
      due = 0; memoN = memoX = null; const re = redo; redo = false;
      const S = screen(), key = S ? S.key : '';
      if(key!==scr){ unkeep(); scr = key; cur = null; cand = null; sig = ''; hold = null; drop(); place(); if(S && open){ rest(S); if(touch) read(true); } return; }
      place();
      if(!S || !open || !cur) { if(S && open && !cur && touch) read(true); else if(S && open && !cur) rest(S); return; }
      let c = cur.c;
      if(!c.isConnected){ const id = cur.id; ring(null); c = id ? $(id) : null; }
      if(!c || !S.el.contains(c) || !c.getClientRects().length){ cur = null; rest(S); if(touch) read(true); return; }
      if(c!==cur.c){ const x = explain(S, c); if(x) show(S, x); else { cur = null; rest(S); } return; }
      // the same card, its words changed in it (a line drawn again: CLAMP's Moments as the blunder bar is pressed): explained again,
      // from the part pointed at if it is still there; only when its words, its name or the screen's own words differ (2026-11-26)
      const x = re && last ? explain(S, cur.n && cur.n.isConnected && c.contains(cur.n) ? cur.n : c) : null;
      if(x && x.c===c && JSON.stringify([x.title, x.all, x.src])!==JSON.stringify([last[1], last[6], last[4]])) show(S, x);
      else if(!c.classList.contains('ib-on')){ onEl = null; ring(c); }
    }
    function soon(){ if(!due) due = requestAnimationFrame(sync); }
    // the screens themselves: shown, hidden, another tab (cheap: these attributes change when you go somewhere)
    const mo = new MutationObserver(soon);
    document.querySelectorAll('section.view').forEach(v=> mo.observe(v, { attributes:true, attributeFilter:['class'] }));
    Object.keys(TABS).forEach(x=>{ const e = $(TABS[x][0]); if(e) mo.observe(e, { attributes:true, attributeFilter:['hidden'] }); });
    ['ps-page', 'ps-you', 'ghp-setup'].forEach(id=>{ const e = $(id); if(e) mo.observe(e, { attributes:true, attributeFilter:['hidden'] }); });
    hvOnGame(soon);
    onLeavePlay(soon);
    // only while it is open
    let redo = false;          // (a change inside the card explained)
    const mo2 = new MutationObserver((L)=>{ let any = false; L.forEach(x=>{ if(box.contains(x.target)) return; any = true; if(!redo && cur && cur.c.contains(x.target)) redo = true; }); if(any) soon(); });
    let heard = false, par = null, mx = -1, my = -1;
    // all it does while it is closed: where the mouse is, for the key I
    document.addEventListener('pointermove', (e)=>{ if(e.pointerType!=='touch'){ mx = e.clientX; my = e.clientY; } }, { passive:true });
    root.addEventListener('pointerleave', (e)=>{ if(e.pointerType!=='touch') mx = my = -1; });
    document.addEventListener('pointerdown', (e)=>{ if(e.pointerType==='touch') mx = my = -1; }, { passive:true, capture:true });
    function listen(){
      if(heard) return;
      heard = true; px = py = -1; trail = [];
      document.addEventListener('pointermove', onMove, { passive:true });
      document.addEventListener('pointerdown', onDown, { passive:true, capture:true });
      document.addEventListener('click', onClick, true);
      document.addEventListener('pointerup', onUp, { passive:true, capture:true });
      document.addEventListener('pointercancel', onCancel, { passive:true, capture:true });
      document.addEventListener('focusin', onFocus);
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('scroll', onScroll, { passive:true });
      Object.keys(TABS).forEach(x=>{ const e = $(TABS[x][0]); if(e) mo2.observe(e, { childList:true, subtree:true }); });
      const z = $('pzd-body'); if(z) mo2.observe(z, { childList:true });
      CHIPS.forEach(id=>{ const e = $(id); if(!e) return; if(chipRo) chipRo.observe(e); chipMo.observe(e, { attributes:true, attributeFilter:['style', 'class'] }); });
    }
    function unlisten(){
      if(!heard) return;
      heard = false; drop(); clearTimeout(readT); clearTimeout(idleT); readT = 0;
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onCancel, true);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onScroll);
      mo2.disconnect(); if(chipRo) chipRo.disconnect(); chipMo.disconnect();
    }
    // Repertoire Lab: its page's scroll moves this frame; on its player page the key I reaches it when the keyboard is on that page
    function frame(){
      if(par || window.parent===window || !root.classList.contains('rl-embed')) return;
      let P = null;
      try{ P = window.parent; if(P.location.origin!==location.origin || !window.frameElement) return; }catch(e){ return; }
      const gone = ()=>{ if(!par) return; try{ P.removeEventListener('scroll', onP, true); P.removeEventListener('resize', onP); P.document.removeEventListener('keydown', onPK); P.document.removeEventListener('pointerdown', onPD, true); P.document.removeEventListener('click', onPC, true); P.document.removeEventListener('pointerup', onPU, true); }catch(e){} par = null; };
      const live = ()=>{ if(window.frameElement && window.frameElement.isConnected) return true; gone(); return false; };
      const onP = ()=>{ if(!live()) return; if(kv) kfit(); if(!sTab.hidden) sideSoon(); if(open && screen()) onScroll(null); };
      const onPK = (e)=>{
        const x = esc(e);
        if(!live() || !root.classList.contains('rl-history') || !(free(e) || x) || e.repeat || !screen() || typing(e.target) || typing(P.document.activeElement) || P.document.querySelector('[role="dialog"], dialog[open]') || !window.frameElement.getClientRects().length) return;
        e.preventDefault(); if(x) set(false, 'key'); else toggle('key');
      };
      let pd = null;
      const onPD = (e)=>{ pd = [e.clientX, e.clientY, performance.now()]; };
      const onPC = (e)=>{ const a = pd; pd = null; if(!a || !e.detail || !live() || !open || box.hidden || box.classList.contains('is-off') || Math.abs(e.clientX - a[0]) + Math.abs(e.clientY - a[1]) > 12 || control(e.target)) return; set(false, 'out'); };
      const onPU = (e)=>{ const a = pd; if(e.pointerType!=='touch' || !a) return; pd = null; if(performance.now() - a[2] >= 500 || !live() || !open || box.hidden || box.classList.contains('is-off') || Math.abs(e.clientX - a[0]) + Math.abs(e.clientY - a[1]) > 12 || control(e.target)) return; set(false, 'out'); };
      par = gone;
      P.addEventListener('scroll', onP, { passive:true, capture:true });
      P.addEventListener('resize', onP);
      P.document.addEventListener('keydown', onPK);
      P.document.addEventListener('pointerdown', onPD, { passive:true, capture:true });
      P.document.addEventListener('click', onPC, true);
      P.document.addEventListener('pointerup', onPU, { passive:true, capture:true });
      window.addEventListener('pagehide', gone);
    }
    new MutationObserver(()=>{ frame(); soon(); }).observe(root, { attributes:true, attributeFilter:['class'] });
    frame();
    // the icon where the page runs under it: gone while you scroll down
    let wy = window.scrollY;
    window.addEventListener('scroll', ()=>{
      if(fab.hidden) return;
      const y = window.scrollY, d = y - wy;
      if(Math.abs(d) < 8 && y > 8) return;
      wy = y;
      const away = d > 0 && y > 60;
      if(fab.classList.contains('is-away')!==away) fab.classList.toggle('is-away', away);
    }, { passive:true });
    let rz = 0;
    window.addEventListener('resize', ()=>{ REM = 0; soon(); clearTimeout(rz); rz = setTimeout(soon, 180); });          // (and once the review has laid itself out again)
    if(open) listen();
    soon();
  })();

