  /* ---- Your record (2026-11-30, the user: "a simple big number that tells me my record in the last 24 hours, 3 days, and the last
     7 days ... and then 14 days the most. And then I want it to default to the last 24 hours. That way, when I play a spate of games
     and I go to analytics, I have automatically right there what my record is for the night"): the top of the tab, above the Window
     and Speed chips. Its own windows count back from now (the hour, gaNow, as every window of the tab) by when a game started, over
     every game of the site tab against people, standard chess (gaInBase): the Filters, the Window and the Speed don't change it, and
     the card says so. 24 hours each time Analytics opens (gaRecReset); back from a drill-down (a number of the tab, then its Games
     list and nothing else of Game History: GA_REC.keep), the window you had.
     A number opens its games: ga 'rec:<days>' with every Filter off (gaApply's way back puts them on again) ---- */
  var GA_REC_WINS = [['1', '24 hours', 'the last 24 hours', 1], ['3', '3 days', 'the last 3 days', 3], ['7', '7 days', 'the last 7 days', 7], ['14', '14 days', 'the last 14 days', 14]];
  var GA_REC = { v:'1', sig:'', keep:false };
  function gaRecWin(v){ return GA_REC_WINS.find(w=> w[0]===v) || GA_REC_WINS[0]; }
  function gaRecReset(){ if(GA_REC.keep){ GA_REC.keep = false; return; } GA_REC.v = '1'; GA_REC.sig = ''; }
  function gaRecMatch(g, v){ return (Number(g.createdAt) || 0) >= gaNow() - gaRecWin(v)[3]*864e5; }
  // every window's tally; for the one shown, your rating in each site and speed you played rated (before the first game, after
  // the last; most games first, then the one played last; two at most)
  function gaRecModel(base, v){
    const u = ghMe(), now = gaNow(), W = GA_REC_WINS.map(w=> ({ v:w[0], from:now - w[3]*864e5, t:gaT() })), cur = W.find(x=> x.v===v) || W[0];
    const R = new Map(), first = W[W.length - 1].from, C = { white:gaT(), black:gaT() }, PF = new Map();
    base.forEach(g=>{
      if(!gaInBase(g)) return;
      const at = Number(g.createdAt) || 0;
      if(at < first) return;
      const e = gaEntry(g, u, at);
      W.forEach(x=>{ if(at >= x.from) gaAdd(x.t, e.res); });
      if(at >= cur.from) gaAdd(C[e.color], e.res);          // as White / as Black, in the window shown
      // the rating you played at (performance rating, 2026-11-30): rated games, the opponent's rating before the game (gaOpp), per site
      if(at >= cur.from && g.rated){ const o = gaOpp(g, u); if(o.ok){ const f = PF.get(e.site) || { site:e.site, n:0, sum:0, wl:0, last:0 };
        f.n++; f.sum += o.opp; f.wl += e.res==='win' ? 1 : e.res==='loss' ? -1 : 0; f.last = Math.max(f.last, at); PF.set(e.site, f); } }
      if(at >= cur.from && g.rated){ const k = e.site+'|'+e.speed; if(!R.has(k)) R.set(k, []); R.get(k).push(e); }
    });
    const rt = Array.from(R.values()).map(L=>{
      L.sort((a, b)=> a.at - b.at);
      const a = L[0], b = L[L.length - 1], P0 = ghPlayers(a.g, u), P1 = ghPlayers(b.g, u), start = P0.mine.rating==null ? NaN : Number(P0.mine.rating);
      let end = null;
      if(b.site==='cc'){ const x = b.g.ccAfter && b.g.ccAfter[b.color]; if(typeof x==='number') end = x; }
      else if(typeof P1.mine.ratingDiff==='number' && P1.mine.rating!=null && isFinite(Number(P1.mine.rating))) end = Number(P1.mine.rating) + P1.mine.ratingDiff;
      return { site:a.site, speed:a.speed, n:L.length, start, end, last:b.at };
    }).filter(r=> isFinite(r.start) && r.end!=null).sort((a, b)=> b.n - a.n || b.last - a.last).slice(0, 2);
    const pf = Array.from(PF.values()).map(f=> ({ site:f.site, n:f.n, last:f.last, r:Math.round(f.sum/f.n + 400*f.wl/f.n) })).sort((a, b)=> b.n - a.n || b.last - a.last);
    return { v:cur.v, now, W, cur, rt, C, pf, part:gaPartialAt(gaLoaded(), cur.from) };
  }
  // from when it counts: "9:00 AM yesterday", else "Thu, Nov 26, 9:00 AM" (this device's time)
  function gaRecSince(from, now){
    const d = new Date(from), y = new Date(now);
    y.setDate(y.getDate() - 1);
    let tm = '';
    try{ tm = d.toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' }); }catch(e){ tm = d.getHours()+':00'; }
    if(d.toDateString()===y.toDateString()) return tm+' yesterday';
    let dy = '';
    try{ dy = d.toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' }); }catch(e){ dy = ctDay(from); }
    return dy+', '+tm;
  }
  function gaRecWords(K){ return K.W.map(x=> x.v+':'+x.t.W+'-'+x.t.D+'-'+x.t.L).join(' '); }
  function gaRecDraw(base, em){
    const c = document.getElementById('ga-rec');
    if(!c) return;
    const show = !em || !!em.chips;            // hidden while the tab has nothing to count (no account, loading, no games against people)
    if(c.hidden!==!show) c.hidden = !show;
    if(!show){ GA_REC.sig = ''; return; }
    const K = gaRecModel(base, GA_REC.v), t = K.cur.t, w = gaRecWin(K.v), words = 'in '+w[2];
    const sig = [GH_UI.site, K.v, K.now, gaRecWords(K), JSON.stringify(K.rt), JSON.stringify(K.C), JSON.stringify(K.pf), K.part ? 1 : 0].join('|');
    if(sig===GA_REC.sig && c.firstChild) return;
    GA_REC.sig = sig;
    const fa = document.activeElement, fid = fa && c.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '', frag = document.createDocumentFragment();
    // the head: the name and its own chips (one Tab stop; Left / Right move and press, as the Window chips)
    const hd = ghEl('div', 'ga-rech'), k = ghEl('h3', 'ct-k', 'Your record');
    k.id = 'ga-rec-k';
    hd.appendChild(k);
    const row = ghEl('div', 'toggle-row ghv-chips ga-chips ga-recw');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Your record: how far back');
    GA_REC_WINS.forEach(([val, chip])=>{
      const on = val===K.v, b = gaBtn('toggle'+(on ? ' active' : ''), chip, 'recw', 'recw|'+val), n = K.W.find(x=> x.v===val).t.n;
      b.dataset.val = val;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', 'Last '+chip+': '+ghoN(n, 'game'));
      b.tabIndex = on ? 0 : -1;
      row.appendChild(b);
    });
    hd.appendChild(row);
    frag.appendChild(hd);
    if(!t.n){
      // nothing in this window: said, and the shortest longer one that has games one tap away
      const e = ghEl('div', 'ga-rece'), nx = K.W.slice(K.W.indexOf(K.cur) + 1).find(x=> x.t.n);
      e.appendChild(ghEl('p', 'ga-receh', 'No games in '+w[2]+'.'+(!nx && K.cur!==K.W[K.W.length - 1] ? ' None in the last 14 days either.' : '')));
      if(nx){ const b = gaBtn('btn btn-ghost ga-recnx', 'Show the last '+gaRecWin(nx.v)[1]+': '+ghoN(nx.t.n, 'game'), 'recw', 'recnx'); b.dataset.val = nx.v; e.appendChild(b); }
      frag.appendChild(e);
    } else {
      const patch = (x)=> Object.assign({}, GH_F_DEFAULT, { ga:'rec:'+K.v }, x || {}), body = ghEl('div', 'ga-recb'), n = ghEl('div', 'ga-recn');
      n.setAttribute('role', 'group');
      n.setAttribute('aria-label', 'Your record in '+w[2]+': '+t.W+' won, '+t.D+' drawn, '+t.L+' lost');
      [['W', 'win', 'won', 'w', 'you won'], ['D', 'draw', 'drawn', 'd', 'you drew'], ['L', 'loss', 'lost', 'l', 'you lost']].forEach(([key, r, lab, sw, ow], i)=>{
        const v = t[key];
        if(i){ const d = ghEl('span', 'ga-recd', '\u2013'); d.setAttribute('aria-hidden', 'true'); d.style.gridColumn = String(2*i); n.appendChild(d); }
        let b;
        if(v){ b = gaBtn('ga-recv', String(v), 'go', 'rec|'+r); b.dataset.q = JSON.stringify(patch({ result:r })); b.setAttribute('aria-label', gaOpenLab(v, ow, words)); }
        else { b = ghEl('span', 'ga-recv', '0'); b.setAttribute('aria-label', 'None '+lab); }
        b.dataset.k = r;
        b.style.gridColumn = String(2*i + 1);
        n.appendChild(b);
        const l = ghEl('span', 'ga-recl');
        l.style.gridColumn = String(2*i + 1);
        l.setAttribute('aria-hidden', 'true');
        l.appendChild(ghEl('span', 'rb-sw is-'+sw));
        l.appendChild(document.createTextNode(lab));
        n.appendChild(l);
      });
      n.appendChild(gaBar(t, patch(), 'Won, drawn and lost in '+w[2]+': '+t.W+', '+t.D+', '+t.L, 'rec|bar'));
      // "Played at 1400 Elo" (the user, 2026-11-30: "based on your opponent's rating and your head to head, you have a certain rating that
      // you're playing at"): the performance rating of the window's rated games, each site on its own (both shown on the All tab)
      if(K.pf.length){
        const pl = ghEl('p', 'ga-recp'), two = K.pf.length > 1, sw = (s)=> s==='cc' ? 'chess.com' : 'Lichess';
        pl.appendChild(document.createTextNode('Played at '));
        K.pf.forEach((f, i)=>{ if(i) pl.appendChild(document.createTextNode(' \u00b7 '));
          const s = ghEl('span', 'ga-recpp');          // one site's words stay together when a phone wraps the line
          s.appendChild(ghEl('b', '', String(f.r)));
          s.appendChild(document.createTextNode(' Elo'+(two ? ' on '+sw(f.site) : '')));
          pl.appendChild(s); });
        pl.title = K.pf.map(f=> 'Your performance rating in '+ghoN(f.n, 'rated game')+(two ? ' on '+sw(f.site) : '')+': '+f.r).join('; ');
        n.appendChild(pl);
      }
      body.appendChild(n);
      const stat = (val, lab, q, fid, al)=>{
        const s = ghEl('div', 'ga-recs');
        let b;
        if(q){ b = gaBtn('ga-recsv', val, 'go', fid); b.dataset.q = JSON.stringify(q); b.setAttribute('aria-label', al); }
        else b = ghEl('span', 'ga-recsv', val);
        s.appendChild(b);
        s.appendChild(ghEl('span', 'ga-recsl', lab));
        body.appendChild(s);
        return s;
      };
      stat(Math.round(gaSc(t)*100)+'%', 'score', null).dataset.k = 'score';
      K.rt.forEach(r=>{
        const pw = (r.site==='cc' ? 'chess.com' : 'Lichess')+' '+gaSpeedW(r.speed).toLowerCase(), d = r.end - r.start;
        const q = patch(Object.assign({ speed:r.speed, rated:'rated' }, GH_UI.site==='all' ? { site:r.site==='cc' ? 'chesscom' : 'lichess' } : {}));
        stat(gaSign(d), pw+' '+r.start+' \u2192 '+r.end, q, 'rec|rt|'+r.site+'|'+r.speed, gaOpenLab(r.n, 'rated, '+pw, words)+': your rating '+r.start+' to '+r.end).dataset.k = 'rt|'+r.site+'|'+r.speed;
      });
      // as White and as Black (2026-11-30, the user: "I don't see what was my record as black and white ... in that white space ... display
      // the win-loss rate with the colors"): each row its won-drawn-lost (each number opens those games), a results bar and the score
      const cb = ghEl('div', 'ga-recc');
      cb.setAttribute('role', 'group');
      cb.setAttribute('aria-label', 'By color in '+w[2]);
      // (2026-12-07, the user: "make as white and as black ... as links, so I can click them and I can easily see the games that are
      // being referenced"): the words open all that color's games of the window, as the bar does (every result); a color with no
      // games: plain words, as a 0
      [['white', 'As White'], ['black', 'As Black']].forEach(([col, lab])=>{
        const x = K.C[col], Lc = col==='white' ? 'White' : 'Black';
        const l = x.n ? gaGo(lab, patch({ color:col }), 'rec|colall|'+col, gaOpenLab(x.n, 'you played as '+Lc, words), 'ga-reccl') : ghEl('span', 'ga-reccl', lab);
        cb.appendChild(l);
        if(!x.n){ const z = ghEl('span', 'ga-recc0', 'no games'); cb.appendChild(z); return; }
        const nums = ghEl('span', 'ga-reccn');
        [['W', 'win', 'you won'], ['D', 'draw', 'you drew'], ['L', 'loss', 'you lost']].forEach(([key, r, ow], i)=>{
          if(i){ const d = ghEl('span', 'ga-reccd', '\u2013'); d.setAttribute('aria-hidden', 'true'); nums.appendChild(d); }
          const v = x[key];
          nums.appendChild(v ? gaGo(v, patch({ color:col, result:r }), 'rec|col|'+col+'|'+r, gaOpenLab(v, ow+' as '+Lc, words)) : ghEl('span', 'ga-reccz', '0'));
        });
        cb.appendChild(nums);
        cb.appendChild(gaBar(x, patch({ color:col }), gaBarLab(lab, x), 'rec|colbar|'+col));
        cb.appendChild(ghEl('span', 'ga-reccs', Math.round(gaSc(x)*100)+'%'));
      });
      body.appendChild(cb);
      frag.appendChild(body);
      // from when it counts, and what doesn't change it
      const f = ghEl('p', 'ga-recf');
      f.appendChild(gaGo(ghoN(t.n, 'game'), patch(), 'rec|all', gaOpenLab(t.n, 'against people', words)));
      f.appendChild(document.createTextNode(' against people since '+gaRecSince(K.cur.from, K.now)+'. '));
      f.appendChild(ghEl('span', 'ga-recf2', 'The Filters, Window and Speed don\u2019t change this record.'));
      frag.appendChild(f);
    }
    if(K.part) frag.appendChild(ghEl('p', 'ct-vs ga-part', 'Partly loaded: games not loaded yet are left out.'));
    frag.appendChild(ghEl('p', 'ct-src ga-src', 'Your record: every game that started in '+w[2]
      +', counting back from the start of this hour. It follows the site tab you\u2019re on (All, Lichess or Chess.com). Score: wins plus half the draws, out of the games played. Rating: yours before these games and after, for the one or two kinds you played most, like Lichess blitz. Played at: the rating your results were worth. Each rated game counts as their rating, plus 400 for a win or minus 400 for a loss, and these are averaged.'));
    c.textContent = '';
    c.appendChild(frag);
    if(fid){
      const el = Array.from(c.querySelectorAll('[data-fid]')).find(x=> x.dataset.fid===fid) || (/^rec(w|nx)/.test(fid) ? c.querySelector('.ga-recw .toggle[aria-pressed="true"]') : null);
      if(el && el!==document.activeElement) try{ el.focus({ preventScroll:true }); }catch(e){}
    }
  }
  function gaRecSet(v){
    if(!GA_REC_WINS.some(w=> w[0]===v) || v===GA_REC.v) return;
    GA_REC.v = v;
    gaRecDraw(ghBaseList(), null);
  }
  // folds: your own choice (GH_UI.gaf, kept), else the width's default; What stands out and Results never fold; a What
  // stands out link unfolds its card for the visit (GA.unf)
  function gaFoldDefault(id){
    if(!window.matchMedia) return false;
    if(matchMedia('(max-width:640px)').matches) return true;
    if(!matchMedia('(min-width:960px)').matches) return GA_MORE.indexOf(id) >= 0;
    return false;
  }
  function gaFolded(id){
    if(GA_NOFOLD.indexOf(id) >= 0) return false;
    if(GA.unf && GA.unf[id]) return false;
    const c = GH_UI.gaf ? GH_UI.gaf[id] : undefined;
    if(c===0) return true;
    if(c===1) return false;
    return gaFoldDefault(id);
  }
  function gaApplyFold(card){
    if(!card || GA_NOFOLD.indexOf(card.id) >= 0) return;
    const f = gaFolded(card.id), b = card.querySelector('.ga-fold');
    card.classList.toggle('is-folded', f);
    if(b && b.getAttribute('aria-expanded')!==(f ? 'false' : 'true')) b.setAttribute('aria-expanded', f ? 'false' : 'true');
    if(card.id==='ga-mate'){ const m = document.getElementById('ga-mom'); if(m && m.firstChild) m.hidden = f; }      // its boards with it
    if(card.id==='ga-pc'){ const m = document.getElementById('ga-pcm'); if(m && m.firstChild) m.hidden = f; }
  }
  function gaFoldToggle(id){
    const f = !gaFolded(id);
    GH_UI.gaf = Object.assign({}, GH_UI.gaf || {}, { [id]:f ? 0 : 1 });
    if(GA.unf) delete GA.unf[id];
    ghSaveFilters();
    gaApplyFold(document.getElementById(id));
    if(id==='ga-wd') wdFoldNews(f);          // (the Weakness Detector's card reads only while it is unfolded)
  }
  // a What stands out line: its card unfolded, scrolled to (its title showing) and the keyboard on its title
  function gaOutGo(id){
    const card = document.getElementById(id);
    if(!card) return;
    GA.unf = Object.assign({}, GA.unf || {}, { [id]:true });
    gaApplyFold(card);
    window.scrollTo({ top:Math.max(0, window.scrollY + card.getBoundingClientRect().top - 12) });
    const t = card.querySelector('.ga-fold') || card.querySelector('.ga-qh');
    if(t){ if(!t.hasAttribute('tabindex') && t.tagName!=='BUTTON') t.tabIndex = -1; try{ t.focus({ preventScroll:true }); }catch(e){} }
  }
  // the Openings tab at a spot (the Color card's links); back here where you were
  function gaToOpenings(anchor, fid){
    GA.back = { y:window.scrollY, fid:fid || '' };
    GA.y = null;
    GH_UI.osub = 'overview';
    ghoSetView('openings');
    const el = document.getElementById(anchor);
    if(el && !el.hidden && el.offsetParent) window.scrollTo({ top:Math.max(0, window.scrollY + el.getBoundingClientRect().top - 12) });
  }
  function gaBack(){
    const B = GA.back;
    if(!B || currentView!=='history' || !gaOn()) return;
    GA.back = null;
    const put = ()=>{
      if(currentView!=='history' || !gaOn()) return;
      window.scrollTo({ top:B.y });
      const el = B.fid ? Array.from(document.querySelectorAll('#ga [data-fid]')).find(x=> x.dataset.fid===B.fid) : null;
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    };
    put();
    requestAnimationFrame(put);
  }
  // [ a shorter window, ] a longer one (3d 7d 15d 30d 90d All; This year sits before All); no wrap, a held key changes it once
  function gaStep(d){
    const seq = ['3', '7', '15', '30', '90', ''], v = GH_FILTERS.date || '';
    const j = v==='year' ? (d < 0 ? 4 : 5) : seq.indexOf(v) + d;
    if(j < 0 || j >= seq.length || seq[j]===v) return;
    ghSetFilters({ date:seq[j] });
  }
  // ---- small parts ----
  function gaBtn(cls, text, act, fid){ const b = ghEl('button', cls, text); b.type = 'button'; b.dataset.act = act; if(fid) b.dataset.fid = fid; return b; }
  // a number that opens the games behind it (the Games list narrowed by patch; ga:'all' at least)
  function gaGo(text, patch, fid, label, cls){
    const b = gaBtn('ga-b'+(cls ? ' '+cls : ''), String(text), 'go', fid);
    b.dataset.q = JSON.stringify(patch);
    if(label) b.setAttribute('aria-label', label);
    return b;
  }
  function gaOpenLab(n, what, words){ return 'Open the '+(n===1 ? 'game' : n.toLocaleString('en-US')+' games')+' '+what+(words ? ' '+words : ''); }
  // a results bar (wins, draws, losses): a picture for the screen reader; its parts open their games by mouse or touch
  // (the counts beside it are the same buttons for the keys)
  function gaBar(t, patch, label, fid){
    const b = ghEl('span', 'gho-bar is-live ga-bar');
    b.setAttribute('role', 'img');
    b.setAttribute('aria-label', label);
    [['w', t.W, 'win'], ['d', t.D, 'draw'], ['l', t.L, 'loss']].forEach(([k, v, r])=>{
      if(!v) return;
      const s = ghEl('button', 'gho-seg gho-seg-'+k);
      s.type = 'button'; s.tabIndex = -1; s.setAttribute('aria-hidden', 'true');
      s.style.flexGrow = String(v);
      s.dataset.act = 'go'; s.dataset.q = JSON.stringify(Object.assign({}, patch, { result:r })); s.dataset.fid = fid+'|'+k;
      b.appendChild(s);
    });
    return b;
  }
  function gaBarLab(name, t){ return name+': '+ghoN(t.n, 'game')+', '+t.W+' won, '+t.D+' drawn, '+t.L+' lost'; }
  // won / drawn / lost as three buttons ("41-9-28")
  function gaWdl(t, patch, words, fid){
    const s = ghEl('span', 'ga-wdl');
    [['W', 'win', 'you won'], ['D', 'draw', 'you drew'], ['L', 'loss', 'you lost']].forEach(([k, r, w], i)=>{
      if(i) s.appendChild(document.createTextNode('-'));
      const v = t[k];
      if(v) s.appendChild(gaGo(v, Object.assign({}, patch, { result:r }), fid+'|'+r, gaOpenLab(v, w, words)));
      else s.appendChild(ghEl('span', 'ga-z', '0'));
    });
    return s;
  }
  // a card: its title (a fold button, unless it never folds), a tag naming its source
  function gaCard(id, title, tag, wide){
    const c = ghEl('section', 'ct-card ga-q'+(wide ? ' ga-wide' : ''));
    c.id = id;
    const h = ghEl('h3', 'ct-h ga-qh');
    h.id = id+'-h';
    c.setAttribute('aria-labelledby', id+'-h');
    if(GA_NOFOLD.indexOf(id) >= 0) h.appendChild(ghEl('span', '', title));
    else {
      const b = gaBtn('ga-fold', '', 'fold', 'fold|'+id);
      b.dataset.card = id;
      b.setAttribute('aria-controls', id+'-x');
      b.appendChild(ghEl('span', 'ga-fold-i'));
      b.appendChild(ghEl('span', '', title));
      h.appendChild(b);
    }
    if(tag) h.appendChild(ghEl('span', 'ct-chip ga-tag', tag));
    c.appendChild(h);
    return c;
  }
  // the card's details (hidden when folded): one box per card, id <card>-x
  function gaX(card){ const x = ghEl('div', 'ga-x'); x.id = card.id+'-x'; card.appendChild(x); return x; }
  function gaSay(card, s, at){
    const p = ghEl('p', 'ga-say'+(s && s.bold ? ' is-bold' : ''), s ? s.t : '');
    p.dataset.say = s ? s.t : '';
    if(at) card.insertBefore(p, at); else card.appendChild(p);
    return p;
  }
  // a card's source line: words in the Info box (ib*), not on the card. In a partly loaded window the card's first one has that
  // before it, as its own line on the card (GA.pd: set for each card drawn, spec 4.4)
  function gaSrc(box, t){
    gaPart(box);
    box.appendChild(ghEl('p', 'ct-src ga-src', t));
  }
  function gaPart(box){ if(GA.pd){ GA.pd = false; box.appendChild(ghEl('p', 'ct-vs ga-part', 'Partly loaded: games not loaded yet are left out.')); } }
  // ---- every card, into one fragment, swapped in at once ----
  var GA_DRAW_CARDS = [];           // [[id, fn(md, frag)]] in the page's order (the later steps add theirs)
  function gaDrawAll(md, em){
    const body = document.getElementById('ga-body'), empty = document.getElementById('ga-empty'), src = document.getElementById('ga-src');
    empty.textContent = '';
    empty.hidden = !em || !em.t;
    src.hidden = !!em;
    if(em){
      gaRecHome();
      body.textContent = '';
      if(!em.t) return;
      empty.appendChild(ghEl('p', 'ct-k', 'Analytics'));
      empty.appendChild(ghEl('h3', 'ct-h', em.t));
      if(em.b){ const b = gaBtn('btn btn-ghost ct-empty-b', em.b[0], em.b[1], 'empty'); b.dataset.val = em.b[2]; empty.appendChild(b); }
      return;
    }
    const frag = document.createDocumentFragment();
    if(bfOn()){ GA.pd = false; try{ bfDraw(md, frag); }catch(e){ try{ console.warn('Blunder Forensics', e); }catch(e2){} } }          // Blunder Forensics: its blocks in place of the cards
    else GA_DRAW_CARDS.forEach(([id, fn])=>{ GA.pd = !!md.partial; try{ fn(md, frag); }catch(e){ try{ console.warn('Analytics card '+id, e); }catch(e2){} } });
    GA.pd = false;
    frag.querySelectorAll('.ga-q').forEach(gaApplyFold);
    gaRecHome();
    body.textContent = '';
    body.appendChild(frag);
    gaRecPlace();
  }
  // Your record sits right under What stands out (the top when that card isn't drawn, and on Blunder Forensics); it goes back home above
  // the Window and Speed chips while the cards are drawn again, so clearing them never drops it (the user's order, 2026-11-30)
  function gaRecHome(){ const rc = document.getElementById('ga-rec'), rows = document.getElementById('ga-rows'); if(rc && rows && rc.nextElementSibling!==rows) rows.before(rc); }
  function gaRecPlace(){
    const body = document.getElementById('ga-body'), rc = document.getElementById('ga-rec'), oc = document.getElementById('ga-out');
    if(!body || !rc) return;
    if(oc && oc.parentNode===body){ if(oc.nextElementSibling!==rc) oc.after(rc); }
    else if(body.firstElementChild!==rc) body.prepend(rc);
  }
  // one card drawn again in place (its fold kept), the rest untouched
  function gaDrawOne(md, id){
    if(bfOn()) return;            // Blunder Forensics shows none of the cards: a card's own news waits for the Overview (drawn whole when it's back)
    const old = document.getElementById(id), D = GA_DRAW_CARDS.find(x=> x[0]===id);
    if(!old || !D){ gaDrawAll(md, null); return; }
    const frag = document.createDocumentFragment();
    GA.pd = !!md.partial;
    try{ D[1](md, frag); }catch(e){ try{ console.warn('Analytics card '+id, e); }catch(e2){} }
    GA.pd = false;
    const el = frag.querySelector('#'+id);
    if(!el){ gaDrawAll(md, null); return; }
    gaApplyFold(el);
    old.replaceWith(el);
  }
  (function gaWire(){
    const sec = document.getElementById('ga');
    if(!sec) return;
    sec.addEventListener('click', (e)=>{
      const t = e.target.closest('button');
      if(!t || !sec.contains(t) || t.disabled) return;
      if(t.closest('#ga-speed')){ if(t.dataset.val!=null && (GH_FILTERS.speed || '')!==t.dataset.val) ghSetFilters({ speed:t.dataset.val }); return; }
      const a = t.dataset.act;
      if(a==='win'){ if((GH_FILTERS.date || '')!==t.dataset.val) ghSetFilters({ date:t.dataset.val }); }
      else if(a==='go'){ let p = null; try{ p = JSON.parse(t.dataset.q); }catch(err){ p = null; } if(p && typeof p==='object') gaApply(p, t.dataset.fid || ''); }
      else if(a==='recw'){ const nx = t.dataset.fid==='recnx'; gaRecSet(t.dataset.val); if(nx){ const f = document.querySelector('#ga-rec .ga-recw .toggle[aria-pressed="true"]'); if(f) try{ f.focus({ preventScroll:true }); }catch(err){} } }
      else if(a==='fold') gaFoldToggle(t.dataset.card);
      else if(a==='out') gaOutGo(t.dataset.card);
      else if(a==='both') ghSetFilters({ color:'' });
      else if(a==='clear'){ ghClearFilters(); const f = document.querySelector('#ga-win .toggle[aria-pressed="true"]') || document.querySelector('#gh-view .toggle[aria-pressed="true"]'); if(f) try{ f.focus({ preventScroll:true }); }catch(err){} }
      else if(a==='date'){ ghSetFilters({ date:t.dataset.val }); const f = document.querySelector('#ga-win .toggle[aria-pressed="true"]'); if(f) try{ f.focus({ preventScroll:true }); }catch(err){} }
      else if(a==='loadmore') ghLoadMoreClick();
      else if(a==='settings') ghOpenSettingsAt(t.dataset.val || 'li');
      else if(a==='oj') gaToOpenings('gho-oj', t.dataset.fid);
      else if(a==='opn') gaToOpenings(t.dataset.val==='black' ? 'gho-black' : 'gho-white', t.dataset.fid);
      else if(GA_ACTS[a]) GA_ACTS[a](t);
    });
    // the chip rows: Left / Right (Home / End on a Mac) move and press, as the site tabs
    sec.addEventListener('keydown', (e)=>{
      const row = e.target.closest && e.target.closest('#ga-win, #ga-speed, .ga-recw, .ga-pcsw, .ga-gosw, .ga-bfsw, .ga-opsw');
      if(!row || e.altKey || e.ctrlKey || e.metaKey) return;
      const tabs = Array.from(row.querySelectorAll('.toggle')), i = tabs.indexOf(document.activeElement);
      if(i < 0) return;
      const j = e.key==='ArrowRight' ? (i + 1) % tabs.length : e.key==='ArrowLeft' ? (i + tabs.length - 1) % tabs.length
        : e.key==='Home' ? 0 : e.key==='End' ? tabs.length - 1 : -1;
      if(j < 0) return;
      e.preventDefault();
      tabs[j].focus();
      tabs[j].click();
    });
    // [ and ] while Analytics or Puzzles is on screen (never while typing, with a modifier, in a dialog; a held key once)
    document.addEventListener('keydown', (e)=>{
      if(currentView!=='history' || !(gaOn() || gzOn()) || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const d = e.key==='[' ? -1 : e.key===']' ? 1 : (e.key==='{' || e.key==='}') ? 0 : e.code==='BracketLeft' ? -1 : e.code==='BracketRight' ? 1 : 0;
      if(!d) return;
      const T = e.target, tag = T && T.tagName;
      if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT' || (T && T.isContentEditable)) return;
      if(document.querySelector('.modal-overlay.active')) return;
      e.preventDefault();
      if(e.repeat) return;
      gaStep(d);
    });
    // the folds' defaults follow the width (your own choices stay)
    try{
      ['(max-width:640px)', '(min-width:960px)'].forEach(q=>{
        const mq = matchMedia(q), redo = ()=>{ document.querySelectorAll('#ga-body .ga-q').forEach(gaApplyFold); };
        if(mq.addEventListener) mq.addEventListener('change', redo); else if(mq.addListener) mq.addListener(redo);
      });
    }catch(e){}
  })();
  var GA_ACTS = {};                 // more card actions (the later steps add theirs): act -> fn(button)
