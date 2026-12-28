  // ---- What stands out (6.1) ----
  function gaDrawOut(md, frag){
    if(!md.out.length && md.W.length < 40) return;
    const c = ghEl('section', 'ct-card ga-q ga-wide ga-out');
    c.id = 'ga-out';
    c.setAttribute('aria-labelledby', 'ga-out-h');
    const h = ghEl('h3', 'ct-k ga-qh', 'What stands out');
    h.id = 'ga-out-h';
    c.appendChild(h);
    // a partly loaded window feeds no test (4.4): it says what it waits for, never "Nothing stands out"
    if(!md.out.length && md.partial){ const p = gaWaitP(md, 'ga-say ga-wait'); p.dataset.say = p.textContent; c.appendChild(p); frag.appendChild(c); return; }
    if(!md.out.length){ const p = ghEl('p', 'ga-say', 'Nothing stands out in these '+ghoN(md.W.length, 'game')+'.'); p.dataset.say = p.textContent; c.appendChild(p); frag.appendChild(c); return; }
    const ul = ghEl('ul', 'ga-outl');
    md.out.forEach(x=>{
      const li = ghEl('li', ''), b = gaBtn('ga-outb', x.t, 'out', 'out|'+x.id);
      b.dataset.card = x.id;
      b.dataset.say = x.t;
      li.appendChild(b);
      ul.appendChild(li);
    });
    c.appendChild(ul);
    if(md.partial) c.appendChild(gaWaitP(md, 'ga-ln ga-soft ga-wait'));
    frag.appendChild(c);
  }
  // what a partly loaded window waits for: "Comparisons wait ...", with Load more while Lichess has more to load, and
  // chess.com's months still coming (the window table's own lines say how far back each site is loaded)
  function gaWaitP(md, cls){
    const p = ghEl('p', cls), L = md.L || {}, cap = L.li!=null && GH_STATE.capped;
    p.appendChild(document.createTextNode(cap ? 'No comparisons here: Lichess loads your newest '+GH_CAP.toLocaleString('en-US')+' games only.' : 'Comparisons wait until these games are all loaded.'));
    if(L.li!=null && !cap && !GH_STATE.loading){ p.appendChild(document.createTextNode(' ')); p.appendChild(gaBtn('ct-l', 'Load more', 'loadmore', 'out|loadmore')); }
    if(L.cc && (L.ccBusy || L.ccMiss)) p.appendChild(document.createTextNode(' chess.com still loading.'));
    return p;
  }
  // ---- Is this stretch better than the one before? (6.2): every window, the window before, the change ----
  function gaDrawRes(md, frag){
    const c = gaCard('ga-res', 'Is this stretch better than the one before?', '', true);
    gaSay(c, md.say['ga-res']);
    const tb = ghEl('div', 'ga-wt');
    tb.setAttribute('role', 'table');
    tb.setAttribute('aria-label', 'Results by window');
    const hd = ghEl('div', 'ga-wr ga-wh');
    hd.setAttribute('role', 'row');
    ['Window', 'Games', 'Won-Drawn-Lost', 'Score', 'Before', 'Change'].forEach((w, i)=>{ const s = ghEl('span', 'ga-wc'+i, w); s.setAttribute('role', 'columnheader'); hd.appendChild(s); });
    tb.appendChild(hd);
    md.rows.forEach(r=>{
      const row = ghEl('div', 'ga-wr'+(r.cur ? ' is-cur' : '')+(r.t.n < GHO_MIN ? ' is-thin' : ''));
      row.setAttribute('role', 'row');
      row.dataset.win = r.val;
      if(r.cur) row.setAttribute('aria-current', 'true');
      const cell = (i, cls)=>{ const s = ghEl('span', 'ga-wc'+i+(cls ? ' '+cls : '')); s.setAttribute('role', i ? 'cell' : 'rowheader'); row.appendChild(s); return s; };
      const words = r.val==='' ? 'of all dates' : r.val==='year' ? 'this year' : 'in the last '+r.val+' days';
      const patch = { date:r.val, ga:'all' }, fid = 'w|'+(r.val || 'all');
      const l = cell(0);
      l.appendChild(ghEl('span', 'ga-wn', r.words));
      if(r.part || (r.b && r.bpart)) l.appendChild(ghEl('span', 'ga-soft', 'partly loaded'));
      const g = cell(1);
      g.dataset.n = String(r.t.n);
      g.appendChild(r.t.n ? gaGo(r.t.n.toLocaleString('en-US'), patch, fid+'|n', gaOpenLab(r.t.n, words)) : ghEl('span', 'ga-z', '0'));
      g.appendChild(ghEl('span', 'ga-ph', r.t.n===1 ? ' game' : ' games'));
      const bw = cell(2);
      if(r.t.n){ bw.appendChild(gaBar(r.t, patch, gaBarLab(r.words, r.t), fid+'|bar')); bw.appendChild(gaWdl(r.t, patch, words, fid)); }
      const sc = cell(3);
      if(r.t.n >= GHO_MIN){ sc.textContent = Math.round(gaSc(r.t)*100)+'%'; sc.dataset.pct = String(Math.round(gaSc(r.t)*100)); }
      else sc.textContent = r.t.n ? '\u2014' : '';
      const bf = cell(4);
      if(r.b){
        const pv = 'prev:'+r.val, bwords = r.val==='year' ? 'in the same stretch before this year' : 'in the '+r.val+' days before';
        bf.dataset.n = String(r.b.n);
        bf.appendChild(ghEl('span', 'ga-ph', 'before '));
        if(r.b.n >= GHO_MIN){ bf.appendChild(document.createTextNode(Math.round(gaSc(r.b)*100)+'% ')); bf.dataset.pct = String(Math.round(gaSc(r.b)*100)); }
        if(r.b.n){ bf.appendChild(document.createTextNode('(')); bf.appendChild(gaGo(r.b.n.toLocaleString('en-US'), { date:'', ga:pv }, fid+'|b', gaOpenLab(r.b.n, bwords))); bf.appendChild(document.createTextNode(')')); }
        else bf.appendChild(document.createTextNode('\u2014'));
      }
      const ch = cell(5);
      if(r.b && r.t.n >= GHO_MIN && r.b.n >= GHO_MIN){
        const d = Math.round(gaSc(r.t)*100) - Math.round(gaSc(r.b)*100);
        ch.textContent = d > 0 ? '\u25b2 '+d : d < 0 ? '\u25bc '+(-d) : '\uff1d';
        ch.dataset.n = String(d);
        ch.classList.add(r.ok ? (d > 0 ? 'is-up' : d < 0 ? 'is-down' : 'is-flat') : 'is-flat');
        ch.setAttribute('aria-label', (d > 0 ? 'Up ' : d < 0 ? 'Down ' : 'No change')+(d ? Math.abs(d)+' points' : '')+(r.ok ? '' : ', within normal ups and downs'));
      }
      tb.appendChild(row);
    });
    c.appendChild(tb);
    const x = gaX(c);
    // by speed (the Speed chip on All, 2+ speeds with 5+ games)
    if(!md.f.speed && md.bySpeed.length >= 2){
      const p = ghEl('p', 'ga-ln ga-bysp');
      md.bySpeed.forEach(([s, t], i)=>{
        if(i) p.appendChild(document.createTextNode(' \u00b7 '));
        const it = ghEl('span', 'ga-nw');
        it.appendChild(document.createTextNode(gaSpeedW(s)+' '+Math.round(gaSc(t)*100)+'% ('));
        it.appendChild(gaGo(t.n.toLocaleString('en-US'), { speed:s, ga:'all' }, 'sp|'+s, gaOpenLab(t.n, gaSpeedW(s).toLowerCase(), 'in '+gaWinWords(md.v))));
        it.appendChild(document.createTextNode(')'));
        p.appendChild(it);
      });
      x.appendChild(p);
    }
    // rating: rated games, per site and speed (never added across sites)
    if(md.ratings.length){
      const box = ghEl('div', 'ga-rat');
      md.ratings.forEach(r=>{
        const p = ghEl('p', 'ga-ln'), site = r.site==='cc' ? 'chess.com' : 'Lichess', patch = { speed:r.speed, rated:'rated', ga:'all' };
        if(GH_UI.site==='all') patch.site = r.site==='cc' ? 'chesscom' : 'lichess';
        p.appendChild(document.createTextNode('Rating: '));
        const sb = gaGo(gaSpeedW(r.speed), patch, 'rt|'+r.site+'|'+r.speed, 'Open your '+ghoN(r.n, 'rated '+gaSpeedW(r.speed).toLowerCase()+' game')+' on '+site);
        sb.dataset.n = String(r.n);
        p.appendChild(sb);
        const d = r.end - r.start;
        p.appendChild(document.createTextNode(' on '+site+': '+r.start+' \u2192 '+r.end+' ('+(d > 0 ? '+' : d < 0 ? '\u2212' : '')+Math.abs(d)+')'));
        box.appendChild(p);
      });
      x.appendChild(box);
    }
    // what isn't loaded yet, when a window shown reaches past it
    if(md.rows.some(r=> r.part || r.bpart)){
      const L = md.L;
      if(L.li!=null){
        const p = ghEl('p', 'ga-ln ga-soft'), back = isFinite(L.li) ? ', back to '+ctDay(L.li) : '';
        p.appendChild(document.createTextNode('Lichess: newest '+ghoN(L.liN || 0, 'game')+' loaded'+back+'. '));
        if(!GH_STATE.loading && !GH_STATE.capped) p.appendChild(gaBtn('ct-l', 'Load more', 'loadmore', 'loadmore'));
        x.appendChild(p);
      }
      if(L.cc && (L.ccBusy || L.ccMiss)){
        const m = /^(\d{4})\/(\d{2})$/.exec(L.ccBack || ''), mon = m ? new Date(+m[1], +m[2] - 1, 15).toLocaleString('en-US', { month:'short' })+(+m[1]!==new Date(md.now).getFullYear() ? ' '+m[1] : '') : '';
        x.appendChild(ghEl('p', 'ga-ln ga-soft', 'chess.com still loading'+(mon ? ': back to '+mon : '')+'.'));
      }
    }
    gaSrc(x, 'Score: wins plus half the draws. Before: as many days just before. Change: colored only when the gap is too big to be luck. Partly loaded: some games aren\u2019t loaded yet, so no color. Rating: before the Window\u2019s first rated game and after its last.');
    frag.appendChild(c);
  }
  GA_DRAW_CARDS.push(['ga-out', gaDrawOut], ['ga-res', gaDrawRes]);
  // ---- Am I scoring worse with one color? (6.3) ----
  function gaDrawCol(md, frag){
    const C = md.col, c = gaCard('ga-col', 'Am I scoring worse with one color?', '');
    const halves = ghEl('div', 'tt-halves ga-halves'), cols = C.one ? [C.one] : ['white', 'black'];
    if(C.one) halves.classList.add('is-one');
    const W = (k)=> k==='white' ? 'White' : 'Black', xs = [];
    cols.forEach(k=>{
      const t = C.T[k], h = ghEl('div', 'tt-half no-ring ga-half'), words = 'as '+W(k)+' in '+gaWinWords(md.v), patch = { color:k, ga:'all' };
      h.dataset.color = k;
      h.appendChild(ghEl('p', 'ct-k', W(k)));
      if(t.n >= GHO_MIN){ const b = gaGo(Math.round(gaSc(t)*100)+'%', patch, 'col|'+k+'|big', gaOpenLab(t.n, 'you played '+words), 'ct-big ga-big'); b.dataset.pct = String(Math.round(gaSc(t)*100)); b.dataset.n = String(t.n); h.appendChild(b); }
      else { const s = ghEl('span', 'ct-big ga-big is-thin', t.n ? ghoN(t.n, 'game') : '\u2014'); s.dataset.n = String(t.n); h.appendChild(s); }
      const x = ghEl('div', 'ga-x ga-hx');
      x.id = 'ga-col-x'+(xs.length + 1);
      xs.push(x.id);
      if(t.n){ x.appendChild(gaBar(t, patch, gaBarLab(W(k), t), 'col|'+k+'|bar')); }
      const line = ghEl('p', 'ct-vs');
      if(t.n){ line.appendChild(gaGo(ghoN(t.n, 'game'), patch, 'col|'+k+'|n', gaOpenLab(t.n, 'you played '+words))); line.appendChild(document.createTextNode(' \u00b7 '+t.W+' won, '+t.D+' drawn, '+t.L+' lost')); }
      else line.textContent = 'No games as '+W(k)+'.';
      x.appendChild(line);
      if(md.v){
        const p = C.Pv[k], pl = ghEl('p', 'ct-vs ga-before'), part = !!md.pw && gaPartialAt(md.L, md.pw[0]);
        pl.dataset.n = String(p.n);
        if(p.n){
          pl.appendChild(document.createTextNode((p.n >= GHO_MIN ? Math.round(gaSc(p)*100)+'% in ' : 'In ')+gaBeforeWords(md.v)+' ('));
          pl.appendChild(gaGo(ghoN(p.n, 'game'), { color:k, date:'', ga:'prev:'+md.v }, 'col|'+k+'|prev', gaOpenLab(p.n, 'you played as '+W(k), md.v==='year' ? 'in the same stretch before this year' : 'in the '+md.v+' days before')));
          pl.appendChild(document.createTextNode(')'));
          if(part) pl.appendChild(ghEl('span', 'ga-soft', ' \u00b7 partly loaded'));
        } else pl.textContent = part ? 'In '+gaBeforeWords(md.v)+': partly loaded.' : 'No games as '+W(k)+' in '+gaBeforeWords(md.v)+'.';
        x.appendChild(pl);
      }
      h.appendChild(x);
      halves.appendChild(h);
    });
    c.appendChild(halves);
    const fb = c.querySelector('.ga-fold');
    if(C.one){
      const p = ghEl('p', 'ga-say ga-one');
      p.appendChild(document.createTextNode('Showing '+W(C.one)+' only (the Color filter). '));
      p.appendChild(gaBtn('ct-l', 'Show both', 'both', 'col|both'));
      c.appendChild(p);
    } else gaSay(c, md.say['ga-col']);
    const x = gaX(c);
    xs.push(x.id);
    if(fb) fb.setAttribute('aria-controls', xs.join(' '));
    // by speed
    C.sp.forEach(r=>{
      const p = ghEl('p', 'ga-ln');
      const w = ghEl('span', 'ga-nw'), b = ghEl('span', 'ga-nw');
      p.appendChild(document.createTextNode(gaSpeedW(r.s)+': '));
      w.appendChild(document.createTextNode('White '+Math.round(gaSc(r.w)*100)+'% ('));
      w.appendChild(gaGo(r.w.n, { color:'white', speed:r.s, ga:'all' }, 'col|sp|'+r.s+'|w', gaOpenLab(r.w.n, gaSpeedW(r.s).toLowerCase()+' games you played as White')));
      w.appendChild(document.createTextNode(')'));
      b.appendChild(document.createTextNode('Black '+Math.round(gaSc(r.b)*100)+'% ('));
      b.appendChild(gaGo(r.b.n, { color:'black', speed:r.s, ga:'all' }, 'col|sp|'+r.s+'|b', gaOpenLab(r.b.n, gaSpeedW(r.s).toLowerCase()+' games you played as Black')));
      b.appendChild(document.createTextNode(')'));
      p.append(w, document.createTextNode(' \u00b7 '), b);
      x.appendChild(p);
    });
    // did the opening do its job? (the grade Openings shows; its bars differ by color, so the two are never compared)
    const oj = cols.filter(k=> C.oj[k].n >= GHO_MIN);
    if(C.ojOn && oj.length){
      const p = ghEl('p', 'ga-ln ga-oj');
      p.appendChild(document.createTextNode('Did the opening do its job? '+oj.map(k=> W(k)+' '+Math.round(100*C.oj[k].done/C.oj[k].n)+'% of '+C.oj[k].n+' checked').join(' \u00b7 ')+'. '));
      p.appendChild(gaBtn('ct-l', 'See it in Openings', 'oj', 'col|oj'));
      x.appendChild(p);
    }
    const lk = ghEl('p', 'ga-ln ga-links');
    cols.forEach((k, i)=>{
      if(i) lk.appendChild(document.createTextNode(' \u00b7 '));
      const b = gaBtn('ct-l', 'Your openings as '+W(k)+' \u2192', 'opn', 'col|opn|'+k);
      b.dataset.val = k;
      b.setAttribute('aria-label', 'Your openings as '+W(k)+': open the Openings tab');
      lk.appendChild(b);
    });
    x.appendChild(lk);
    gaSrc(x, 'Score: wins plus half the draws, out of the games played. White usually scores about 52% to Black\u2019s 48%. The card\u2019s sentence turns bold only when your gap clearly differs from that.'+(C.ojOn && oj.length ? ' Did the opening do its job: the Openings tab\u2019s grade, from engine scores when the middlegame began.' : ''));
    frag.appendChild(c);
  }
  // ---- Am I down a lot on the clock? (6.4) ----
  function gaDrawClk(md, frag){
    const K = md.clk, c = gaCard('ga-clk', 'Am I down a lot on the clock?', '');
    const top = ghEl('div', 'ga-num');
    c.appendChild(top);
    if(K.wait){
      top.appendChild(ghEl('p', 'ct-vs ga-reading', 'Reading '+(md.W.length - md.unread).toLocaleString('en-US')+' of '+ghoN(md.W.length, 'game')+'\u2026'));
      frag.appendChild(c);
      gaX(c);
      return;
    }
    const tp = K.top;
    if(tp){
      const cl = tp.cell[20], pct = Math.round(100*cl.behind/cl.n), tl = ghTcLabelKey(tp.tc);
      const b = gaGo(pct+'%', { tc:tp.tc, ga:'clk:b20' }, 'clk|big', gaOpenLab(cl.behind, 'of your '+tl+' games where you were behind on the clock after 20 moves each', 'in '+gaWinWords(md.v)), 'ct-big ga-big');
      b.dataset.pct = String(pct); b.dataset.n = String(cl.behind);
      top.appendChild(b);
      top.appendChild(ghEl('span', 'ct-what', 'of your '+tl+' games behind on the clock after 20 moves each'));
      top.appendChild(ghEl('span', 'ct-vs', 'Ahead in '+Math.round(100*cl.ahead/cl.n)+'% \u00b7 '+ghoN(cl.n, 'game')+' reached move 20'));
    }
    gaSay(c, md.say['ga-clk']);
    const x = gaX(c);
    if(!K.G.length){ gaPart(x); x.appendChild(ghEl('p', 'ct-vs ga-cov', 'Games with full clocks only: daily and correspondence games have none.')); frag.appendChild(c); return; }
    // coverage: the games left out of this card
    if(K.corr || K.inc){
      const p = ghEl('p', 'ct-vs ga-cov');
      p.appendChild(document.createTextNode('Counted: '));
      p.appendChild(gaGo(K.G.length.toLocaleString('en-US'), { ga:'clkg' }, 'clk|cov', gaOpenLab(K.G.length, 'with full clocks', 'in '+gaWinWords(md.v))));
      p.appendChild(document.createTextNode(' of '+ghoN(md.W.length, 'game')+', not '));
      if(K.corr){ const b = gaGo(K.corr.toLocaleString('en-US'), { speed:'correspondence', ga:'all' }, 'clk|corr', gaOpenLab(K.corr, 'daily or correspondence', 'in '+gaWinWords(md.v))); b.dataset.n = String(K.corr); p.appendChild(b); p.appendChild(document.createTextNode(' daily or correspondence (no clock)')); }
      if(K.inc) p.appendChild(document.createTextNode((K.corr ? ', ' : '')+K.inc+' missing clock times'));
      p.appendChild(document.createTextNode('.'));
      x.appendChild(p);
    }
    // 1. flagging
    const f1 = ghEl('p', 'ga-ln ga-flag');
    f1.appendChild(document.createTextNode('Lost on time: '));
    if(K.lostT) f1.appendChild(gaGo(K.lostT, { result:'loss', end:'time', ga:'clkg' }, 'clk|lt', gaOpenLab(K.lostT, 'you lost on time'))); else f1.appendChild(document.createTextNode('0'));
    f1.appendChild(document.createTextNode(' of '));
    if(K.losses) f1.appendChild(gaGo(K.losses===1 ? '1 loss' : K.losses.toLocaleString('en-US')+' losses', { result:'loss', ga:'clkg' }, 'clk|ls', gaOpenLab(K.losses, 'you lost with full clocks', 'in '+gaWinWords(md.v)))); else f1.appendChild(document.createTextNode('0 losses'));
    if(K.losses >= GHO_MIN) f1.appendChild(document.createTextNode(' ('+Math.round(100*K.lostT/K.losses)+'%)'));
    if(K.lta){
      f1.appendChild(document.createTextNode(', '));
      f1.appendChild(gaGo(K.lta, { ga:'clk:lta' }, 'clk|lta', gaOpenLab(K.lta, 'you lost on time while up 3 or more in material')));
      f1.appendChild(document.createTextNode(' of them up 3+ in material at the end'));
    }
    f1.appendChild(document.createTextNode('. '));
    const won = ghEl('span', 'ga-nw');                  // "Won on time: 26 of 119 wins." kept on one line
    won.appendChild(document.createTextNode('Won on time: '));
    if(K.wonT) won.appendChild(gaGo(K.wonT, { result:'win', end:'time', ga:'clkg' }, 'clk|wt', gaOpenLab(K.wonT, 'you won on time'))); else won.appendChild(document.createTextNode('0'));
    won.appendChild(document.createTextNode(' of '));
    if(K.wins) won.appendChild(gaGo(K.wins===1 ? '1 win' : K.wins.toLocaleString('en-US')+' wins', { result:'win', ga:'clkg' }, 'clk|ws', gaOpenLab(K.wins, 'you won with full clocks', 'in '+gaWinWords(md.v)))); else won.appendChild(document.createTextNode('0 wins'));
    won.appendChild(document.createTextNode('.'));
    f1.appendChild(won);
    x.appendChild(f1);
    gaDrawFlag(md, x);                      // by the engine's score when your flag fell (gaUp*)
    // 2. under 10% of your clock, 5+ moves to go
    const f2 = ghEl('p', 'ga-ln ga-tt');
    if(K.tt.n) f2.appendChild(gaGo(K.tt.n, { ga:'clk:tt' }, 'clk|tt', gaOpenLab(K.tt.n, 'where your clock fell under 10% with 5 or more moves to go'))); else f2.appendChild(document.createTextNode('0'));
    f2.appendChild(document.createTextNode(' of '));
    f2.appendChild(gaGo(K.G.length, { ga:'clkg' }, 'clk|g', gaOpenLab(K.G.length, 'with full clocks', 'in '+gaWinWords(md.v))));
    f2.appendChild(document.createTextNode(' games went under 10% of your clock with 5+ moves to go.'+(K.tt.n >= GHO_MIN && K.rest.n >= GHO_MIN ? ' You scored '+Math.round(gaSc(K.tt)*100)+'% in them and '+Math.round(gaSc(K.rest)*100)+'% in the rest.' : '')));
    x.appendChild(f2);
    // 3. after 20 moves each: behind / within 10% / ahead
    const at = K.at20, n20 = at.b.n + at.e.n + at.a.n;
    if(n20){
      const box = ghEl('div', 'ga-rows3');
      box.appendChild(ghEl('p', 'ct-k', 'After 20 moves each'));
      [['b', 'Behind', 'clk:b20', 'when you were behind on the clock after 20 moves each'], ['e', 'Within 10%', 'clk:e20', 'when the clocks were within 10% after 20 moves each'],
       ['a', 'Ahead', 'clk:a20', 'when you were ahead on the clock after 20 moves each']].forEach(([k, w, atom, lab])=>{
        const t = at[k], r = ghEl('div', 'ga-r3'+(t.n < GHO_MIN ? ' is-thin' : ''));
        r.dataset.k = k;
        r.appendChild(ghEl('span', 'ga-r3l', w));
        r.appendChild(t.n ? gaBar(t, { ga:atom }, gaBarLab(w, t), 'clk|'+k) : ghEl('span', 'gho-bar'));
        const n = ghEl('span', 'ga-r3n');
        n.dataset.n = String(t.n);
        if(t.n) n.appendChild(gaGo(ghoN(t.n, 'game'), { ga:atom }, 'clk|'+k+'|n', gaOpenLab(t.n, lab))); else n.textContent = '0 games';
        r.appendChild(n);
        const s = ghEl('span', 'ga-r3s', t.n >= GHO_MIN ? Math.round(gaSc(t)*100)+'%' : '');
        if(t.n >= GHO_MIN) s.dataset.pct = String(Math.round(gaSc(t)*100));
        r.appendChild(s);
        box.appendChild(r);
      });
      x.appendChild(box);
    }
    gaDrawUp(md, x);                        // up by 3, then the clock
    // 4. where your clock goes (2026-11-24): in place of the folded move 20/30/40 table
    gaDrawGo(md, x);
    if(!hrRl()){ const d = ghEl('p', 'ga-ln ga-bfclk'), b = gaBtn('ct-l', 'Blunders by clock: Blunder Forensics', 'bfat', 'clk|bf'); b.dataset.val = 'ga-bfk'; d.appendChild(b); x.appendChild(d); }      // (2026-11-26)
    gaSrc(x, 'Behind: your clock was a tenth of your starting time or more below theirs (1:30 in a 15-minute game). Ahead: the other way round. Within 10%: closer than that. Under 10%: below a tenth of your starting time.'+(K.lta ? ' Up 3+ in material: you ran out of time with 3 pawns\u2019 worth of extra material or more.' : '')+gaGoSrc(md)+gaUpSrc(md));
    frag.appendChild(c);
  }
