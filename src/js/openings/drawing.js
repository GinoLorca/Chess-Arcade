  // ---- drawing ----
  function ghoIsOpen(n){
    if(GHO_QS && n.q){ const s = GHO_QTOG.get(n.key); if(s!=null) return s; if(!n.q.path && n.q.kid) return true; }    // the way down to a match stands open
    const t = GHO_TOG.get(n.key); return t==null ? (n.type==='o') : t;
  }
  function ghoHasKids(n){
    const ex = ghoQExtras(n), kids = n.kidsAreSpots ? ex && n.kids.length > 0 : GHO_QS && n.q ? n.q.kid : n.kids.length > 0;
    return kids || (ex && (!!(n.spots && n.spots.length) || !!(n.ends && (n.ends.end || n.ends.inbook)) || ghoSplitsOn(n)));
  }
  // a chapter (or a Lichess opening) opened: its results by opponent strength and by speed
  function ghoSplitsOn(n){ return (n.type==='c' || n.type==='lf') && !!n.m && n.m.n >= 2 && !!ghoNodeFilter(n); }
  var GHO_SPEEDS = [['ultraBullet', 'UltraBullet'], ['bullet', 'Bullet'], ['blitz', 'Blitz'], ['rapid', 'Rapid'], ['classical', 'Classical'], ['correspondence', 'Daily']];
  function ghoSplits(n, lvl){
    const box = ghEl('div', 'gho-splits');
    box.style.setProperty('--lvl', String(lvl));
    box.setAttribute('role', 'listitem');
    box.setAttribute('aria-level', String(lvl + 1));
    box.setAttribute('aria-label', 'Results by opponent, speed and endgame: '+n.name);
    const group = (title, items)=>{
      items = items.filter(x=> x.list.length);
      if(!items.length) return;
      const g = ghEl('div', 'gho-sp-g');
      g.setAttribute('role', 'group');
      g.setAttribute('aria-label', title+': '+n.name);
      g.appendChild(ghEl('span', 'gho-sp-h', title));
      items.forEach(x=>{
        const m = ghoMetrics(x.list), b = ghEl('button', 'gho-sp'+(m.n < GHO_MIN ? ' is-thin' : ''));
        b.type = 'button';
        b.dataset.key = n.key;
        if(x.gap) b.dataset.gap = x.gap; else if(x.eg) b.dataset.eg = x.eg; else b.dataset.speed = x.speed;
        b.appendChild(ghEl('span', 'gho-sp-k', x.name));
        b.appendChild(ghoBar(m));
        b.appendChild(ghEl('span', 'gho-sp-v', m.n+' \u00b7 '+ghoPct(m.score)));
        const lab = x.name+': '+ghoN(m.n, 'game')+', score '+ghoPct(m.score)+(m.n < GHO_MIN ? ' (few games)' : '')+'. Show them';
        b.title = lab;
        b.setAttribute('aria-label', lab);
        g.appendChild(b);
      });
      box.appendChild(g);
    };
    const L = n.list, d = (e)=> e.opp!=null && e.me!=null ? e.opp - e.me : null;
    group('Opponent', [
      { name:'Stronger (100+)', gap:'higher', list:L.filter(e=>{ const x = d(e); return x!=null && x >= 100; }) },
      { name:'About even', gap:'even', list:L.filter(e=>{ const x = d(e); return x!=null && Math.abs(x) < 100; }) },
      { name:'Weaker (100+)', gap:'lower', list:L.filter(e=>{ const x = d(e); return x!=null && x <= -100; }) }]);
    if(!GH_FILTERS.speed) group('Speed', GHO_SPEEDS.map(([k, w])=> ({ name:w, speed:k, list:L.filter(e=> e.g.speed===k) })));      // one speed picked: nothing to split
    // where this opening's games end up: the endgames reached, most first (step 2, 2026-10-31)
    if(egReady()){
      const G = egGroups(L);
      if(G.reach.length) group('Endgame', [{ name:'Reached an endgame', eg:'yes', list:G.reach }].concat(G.kinds.slice(0, 5).map(([k, list])=> ({ name:EG_NAME[k], eg:k, list }))));
    }
    return box;
  }
  function ghoFormWords(form){ return form.map(r=> r==='win' ? 'won' : r==='draw' ? 'drew' : 'lost').join(', '); }
  // a performance in words ("1637", "under 100") and as a cell value ("<100" shown, "under 100" read)
  function ghoPerfTxt(q){ return q.low ? 'under '+q.floor : String(q.perf); }
  function ghoPerfVal(el, q){
    if(!q.low){ el.appendChild(document.createTextNode(String(q.perf))); return el; }
    const v = ghEl('span', '', '<'+q.floor); v.setAttribute('aria-hidden', 'true');
    el.appendChild(v); el.appendChild(ghEl('span', 'ph-sr', 'under '+q.floor));
    return el;
  }
  function ghoTitle(n, sideN, mode){
    const m = n.m, b = [];
    if(n.full && n.full!==n.name) b.push(n.full);
    if(!m.n){ b.push('No games with these filters'); return b.join('\n'); }
    b.push(ghoN(m.n, 'game')+' ('+Math.round(100*m.n/Math.max(1, sideN))+'% of this color)'
      +' \u00b7 score '+ghoPct(m.score)+': '+m.W+' won, '+m.D+' drawn, '+m.L+' lost \u00b7 won '+ghoPct(m.win));
    if(m.all){
      const L = m.sites.li, C = m.sites.cc;
      if(L.rn && C.rn) b.push('Performance '+ghoPerfTxt(L)+' on Lichess (against an average of '+L.avgOpp+') and '+ghoPerfTxt(C)+' on chess.com ('+C.avgOpp+'). Ratings from the two sites are on different scales, so they\u2019re shown apart.');
      else if(L.rn || C.rn) b.push('Performance '+(L.rn ? ghoPerfTxt(L)+' on Lichess against an average of '+L.avgOpp : ghoPerfTxt(C)+' on chess.com against an average of '+C.avgOpp));
    } else if(m.perf!=null) b.push('Performance '+ghoPerfTxt({ perf:m.perf, low:m.perfLow, floor:m.floor })+' against an average of '+m.avgOpp);
    if(!mode.lichess && n.type!=='x'){
      if(m.prep!=null) b.push(m.prep.toFixed(1)+' moves in your prep on average');
      b.push('Left your prep first: you '+m.left.you+', your opponent '+m.left.opp+', ran past your line '+m.left.end
        +(m.left.inbook ? ' \u00b7 the whole game stayed in your prep: '+m.left.inbook : ''));
    }
    if(GH_UI.site==='chesscom') b.push(m.accN ? 'chess.com accuracy '+m.acc+' (average of the '+ghoN(m.accN, 'game')+' that have one)' : 'No chess.com accuracy for these games');
    else b.push(m.accN ? 'Accuracy '+m.acc+' (average of the '+ghoN(m.accN, 'game')+' reviewed)' : 'No reviews of these games');
    if(m.last) b.push('Last played '+ghFormatDate(m.last));
    if(m.small) b.push('Fewer than '+GHO_MIN+' games: these numbers can swing a lot');
    return b.join('\n');
  }
  // Did the opening do its job: the share of the row's scored games, with how many were scored
  function ghoJobCell(m){
    const c = ghoCell('gho-c-win gho-c-job gho-pctc'+(m.jn && m.jn < GHO_MIN ? ' is-thin' : ''), 'Job done', m.jn ? ghoPct(m.job) : '\u2014', m.jn ? ghEl('span', 'gho-share', 'of '+m.jn) : null);
    const wait = m.jg - m.jn;
    c.title = m.jn ? 'The opening did its job in '+m.jd+' of '+ghoN(m.jn, 'scored game')+(wait > 0 ? ' ('+wait+' not scored yet)' : '')
      +': as White +0.50 or better where the opening ends, as Black \u22120.30 or better'
      : m.jg ? 'Not scored yet' : 'Not scored (Chess960, set positions, aborted games)';
    return c;
  }
  function ghoCell(cls, label, value, extra){
    const c = ghEl('div', 'gho-c '+cls);
    if(label) c.appendChild(ghEl('span', 'gho-lab', label));
    const v = ghEl('span', 'gho-v', value);
    c.appendChild(v);
    if(extra) c.appendChild(extra);
    return c;
  }
  // The won / drawn / lost bar. On a row (n given) each colour is a button: those games in the list
  // (the row's name already takes the keys there, so these stay out of the Tab order).
  function ghoBar(m, n){
    const f = n ? ghoNodeFilter(n) : null;
    const b = ghEl('span', 'gho-bar'+(f ? ' is-live' : ''));
    if(!f) b.setAttribute('aria-hidden', 'true');
    const Lq = m.Lq || 0, Lt = m.Lt || 0, Ll = m.L - Lq - Lt, them = (v)=> v===1 ? 'it' : 'them';
    [['w', m.W, 'win', '', m.W+' won: show '+them(m.W)], ['d', m.D, 'draw', '', m.D+' drawn: show '+them(m.D)],
     ['lq', Lq, 'loss', 'short', Lq+' lost in 25 moves or fewer: show '+them(Lq)],
     ['lt', Lt, 'loss', 'time', Lt+' lost on time after move 25: show your losses on time here'],
     ['l', Ll, 'loss', '', (Lq || Lt ? Ll+' lost later in the game: show all '+m.L+' losses' : m.L+' lost: show '+them(m.L))]].forEach(([k, v, res, kind, lab])=>{
      if(!v) return;
      const s = ghEl(f ? 'button' : 'span', 'gho-seg gho-seg-'+k);
      s.style.flexGrow = String(v);
      if(f){
        s.type = 'button';
        s.tabIndex = -1;
        s.dataset.key = n.key;
        s.dataset.res = res;
        if(kind) s.dataset.kind = kind;
        s.title = lab;
        s.setAttribute('aria-label', lab);
      }
      b.appendChild(s);
    });
    return b;
  }
  function ghoFormEl(form){
    const f = ghEl('span', 'gho-form');
    f.setAttribute('role', 'img');
    f.setAttribute('aria-label', 'Last '+form.length+': '+ghoFormWords(form)+' (newest last)');
    form.forEach(r=>{ const s = ghEl('span', 'gho-fq gho-fq-'+(r==='win' ? 'w' : r==='draw' ? 'd' : 'l'), r==='win' ? 'W' : r==='draw' ? 'D' : 'L'); s.setAttribute('aria-hidden', 'true'); f.appendChild(s); });
    return f;
  }
  function ghoRow(n, lvl, sd, mode){
    const m = n.m, kids = ghoHasKids(n), open = kids && ghoIsOpen(n);
    const row = ghEl('div', 'gho-row gho-t-'+n.type+(m.small && m.n ? ' is-small' : '')+(!m.n ? ' is-none' : ''));
    row.setAttribute('role', 'listitem');
    row.setAttribute('aria-level', String(lvl + 1));
    row.dataset.key = n.key;
    row.style.setProperty('--lvl', String(lvl));
    row.title = ghoTitle(n, sd.m.n, mode);
    const nc = ghEl('div', 'gho-c gho-c-name');
    const line = ghEl('div', 'gho-nm');
    if(kids){
      const d = ghEl('button', 'gho-dis');
      d.type = 'button';
      d.dataset.key = n.key;
      d.setAttribute('aria-expanded', open ? 'true' : 'false');
      d.setAttribute('aria-label', (open ? 'Hide' : 'Show')+' what\u2019s inside: '+n.name);
      line.appendChild(d);
    } else line.appendChild(ghEl('span', 'gho-dis-sp'));
    const act = n.type==='f' ? 'fold' : (m.n ? ghoNodeFilter(n) : null);
    if(act){
      const b = ghEl('button', 'gho-name', n.name);
      b.type = 'button';
      b.dataset.key = n.key;
      if(act==='fold'){ b.dataset.fold = '1'; b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
      else b.title = 'Show '+(m.n===1 ? 'this game' : 'these '+m.n+' games')+' in the list';
      line.appendChild(b);
    } else line.appendChild(ghEl('span', 'gho-name is-plain', n.name));
    if(GHO_QS && n.type!=='s') ghoQPaint(line.querySelector('.gho-name'), n.name);
    if(m.small && m.n){
      const t = ghEl('span', 'gho-tag', 'small sample');
      t.title = 'Fewer than '+GHO_MIN+' games: these numbers can swing a lot';
      line.appendChild(t);
    }
    nc.appendChild(line);
    if(n.sub){
      const sb = nc.appendChild(ghEl('div', 'gho-sub', n.type==='s' ? n.sub.charAt(0).toUpperCase()+n.sub.slice(1) : n.sub));
      if(GHO_QS && n.type!=='s') ghoQPaint(sb, n.sub);
    }
    if(GHO_QS && n.q && n.q.games && !n.q.kid) nc.appendChild(ghoQFound(n.q.games));
    if(GHO_QS && n.q && n.q.hid){
      const fl = ghEl('div', 'gho-sub gho-found'), fn = ghEl('span', 'gho-found-n');
      fl.appendChild(document.createTextNode('Full name: '));
      ghoQPaint(fn, n.full);
      fl.appendChild(fn);
      nc.appendChild(fl);
    }
    if(n.pre) nc.appendChild(ghEl('div', 'gho-pre', n.pre));
    if(m.n){
      const mid = [ m.job!=null ? 'Job done '+ghoPct(m.job)+' of '+m.jn : 'Job done \u2014' ];
      if(m.acc!=null) mid.push('Acc. '+m.acc);
      if(m.last) mid.push(ghoAgo(m.last));
      nc.appendChild(ghEl('div', 'gho-mid', mid.join(' \u00b7 ')));
      const who = ghoWho(n.list, 3);          // who you met in it (2026-11-09)
      if(who) nc.appendChild(ghEl('div', 'gho-who', 'vs '+who));
    }
    row.appendChild(nc);
    if(!m.n){ row.appendChild(ghEl('div', 'gho-c gho-c-empty', '')); return row; }
    const share = ghEl('span', 'gho-share', Math.round(100*m.n/Math.max(1, sd.m.n))+'%');
    row.appendChild(ghoCell('gho-c-n', 'Games', String(m.n), share));
    const sc = ghEl('div', 'gho-c gho-c-score');
    sc.appendChild(ghEl('span', 'gho-lab', 'Score'));
    sc.appendChild(ghoBar(m, n));
    sc.appendChild(ghEl('span', 'gho-v gho-pct', ghoPct(m.score)));
    sc.appendChild(ghEl('span', 'gho-wdl', 'W '+m.W+' \u00b7 D '+m.D+' \u00b7 L '+m.L));      // a touch screen has no tooltips: the counts under the bar
    if(m.L) sc.title = 'Losses: '+[m.Lq ? m.Lq+' in 25 moves or fewer' : '', m.Lt ? m.Lt+' on time after move 25' : '', m.L - m.Lq - m.Lt ? (m.L - m.Lq - m.Lt)+' later' : ''].filter(Boolean).join(' \u00b7 ');
    row.appendChild(sc);
    row.appendChild(ghoJobCell(m));
    if(m.all){
      // one line per site with rated games ("Lichess 1637", "Chess.com 1545"); the averages are in the row's title
      const pc = ghoCell('gho-c-perf gho-c-psite', 'Perf.', ''), pv = pc.querySelector('.gho-v');
      [['li', 'Lichess'], ['cc', 'Chess.com']].forEach(([k, w])=>{
        const q = m.sites[k];
        if(!q.rn) return;
        const l = ghEl('span', 'gho-ps');
        l.appendChild(ghEl('span', 'gho-ps-k', w));
        l.appendChild(document.createTextNode(' '));
        pv.appendChild(ghoPerfVal(l, q));
      });
      if(!pv.childNodes.length) pv.textContent = '\u2014';
      const xr = ghoXrEl(m);
      if(xr) pc.appendChild(xr);
      row.appendChild(pc);
    } else {
      const pc = ghoCell('gho-c-perf', 'Perf.', m.perf==null ? '\u2014' : '', m.avgOpp==null ? null : ghEl('span', 'gho-vs', 'vs '+m.avgOpp));
      if(m.perf!=null) ghoPerfVal(pc.querySelector('.gho-v'), { perf:m.perf, low:m.perfLow, floor:m.floor });
      const xr = ghoXrEl(m);
      if(xr) pc.appendChild(xr);
      row.appendChild(pc);
    }
    if(!mode.lichess){
      const pc2 = ghoCell('gho-c-prep', 'Prep', n.type==='x' || m.prep==null ? '\u2014' : m.prep.toFixed(1));
      if(n.type!=='x' && m.prep!=null && m.lineLen && m.reach!=null){
        // a thin bar: the share of your line the games got through, on average
        const rb = ghEl('span', 'gho-reach'), fill = ghEl('span', 'gho-reach-f');
        fill.style.width = Math.round(m.reach*100)+'%';
        rb.appendChild(fill);
        rb.setAttribute('aria-hidden', 'true');
        pc2.appendChild(rb);
        pc2.title = 'Your games got '+Math.round(m.reach*100)+'% of the way through your line, on average ('+m.lineLen.toFixed(1)+' moves long here)';
      }
      row.appendChild(pc2);
      const lf = ghoCell('gho-c-left', 'Left first', '');
      const v = lf.querySelector('.gho-v');
      // from 680px a column per count under the header's "you / opp / end" (the words stay for screen readers); a card says them
      [['you', m.left.you], ['opp', m.left.opp], ['end', m.left.end]].forEach(([w, k], i)=>{
        if(i) v.appendChild(ghEl('span', 'gho-ls', ' \u00b7 '));
        const p = ghEl('span', 'gho-lp');
        p.appendChild(ghEl('span', 'gho-lw', w+' '));
        p.appendChild(document.createTextNode(String(k)));
        v.appendChild(p);
      });
      row.appendChild(lf);
    }
    const ac = ghoCell('gho-c-acc', 'Acc.', m.acc==null ? '\u2014' : String(m.acc));
    if(GH_UI.site==='chesscom' && m.accN) ac.title = 'chess.com accuracy, average of '+ghoN(m.accN, 'game');
    row.appendChild(ac);
    const fc = ghEl('div', 'gho-c gho-c-form');
    fc.appendChild(ghEl('span', 'gho-lab', 'Last 5'));
    fc.appendChild(ghoFormEl(m.form));
    row.appendChild(fc);
    const lc = ghoCell('gho-c-last', 'Last', ghoAgo(m.last));
    if(m.last) lc.title = ghFormatDate(m.last);
    row.appendChild(lc);
    return row;
  }
  function ghoLabel(text, lvl, cls){
    const l = ghEl('div', 'gho-lbl'+(cls ? ' '+cls : ''), text);
    l.setAttribute('role', 'listitem');
    l.setAttribute('aria-level', String(lvl + 1));
    l.style.setProperty('--lvl', String(lvl));
    return l;
  }
  function ghoAddRows(box, nodes, lvl, sd, mode){
    nodes.forEach(n=>{
      if(GHO_QS && n.q && !n.q.vis) return;
      box.appendChild(ghoRow(n, lvl, sd, mode));
      if(!ghoHasKids(n) || !ghoIsOpen(n)) return;
      const ex = ghoQExtras(n);
      if(n.kidsAreSpots && !ex) return;
      if(n.kidsAreSpots && n.kids.length) box.appendChild(ghoLabel('Where games left it', lvl + 1));
      ghoAddRows(box, n.kids, lvl + 1, sd, mode);
      if(!ex) return;
      if(n.spots && n.spots.length){
        box.appendChild(ghoLabel('Where games left it', lvl + 1));
        ghoAddRows(box, n.spots, lvl + 1, sd, mode);
      }
      if(n.ends && n.ends.end) box.appendChild(ghoLabel('Ran past your line: '+ghoN(n.ends.end, 'game'), lvl + 1, 'is-note'));
      if(n.ends && n.ends.inbook) box.appendChild(ghoLabel('Stayed in your prep to the end: '+ghoN(n.ends.inbook, 'game'), lvl + 1, 'is-note'));
      if(ghoSplitsOn(n)) box.appendChild(ghoSplits(n, lvl + 1));
    });
  }
  function ghoHead(mode){
    const h = ghEl('div', 'gho-row gho-head');
    h.setAttribute('aria-hidden', 'true');
    const cols = [['gho-c-name', mode.lichess || mode.outside ? 'Opening' : 'Line', ''], ['gho-c-n', 'Games', 'Games, and their share of this color'],
      ['gho-c-score', 'Score', 'Won, drawn, lost; points scored'], ['gho-c-win', 'Job done', 'Did the opening do its job: the share of scored games with White +0.50 or better, Black \u22120.30 or better, where the opening ends'],
      ['gho-c-perf', 'Perf.', (ghMixed() ? 'Performance rating on each site (Lichess and chess.com ratings are on different scales)' : 'Performance rating, and the average opponent')+'; under it, the points you scored above (or below) what the ratings expected']];
    if(!mode.lichess) cols.push(['gho-c-prep', 'Prep', 'Moves in your prep, on average'], ['gho-c-left', 'Left first', 'Who left your prep first: you \u00b7 your opponent \u00b7 ran past your line']);
    cols.push(['gho-c-acc', 'Acc.', GH_UI.site==='chesscom' ? 'chess.com\u2019s accuracy: average of the games that have one' : 'Average accuracy of the games with a game review'],
      ['gho-c-form', 'Form', 'The last five results, newest last'], ['gho-c-last', 'Last', 'Last played']);
    cols.forEach(([c, t, ti])=>{
      const e = ghEl('div', 'gho-c '+c, t);
      if(ti) e.title = ti;
      if(c==='gho-c-left'){
        const k = ghEl('span', 'gho-hl');
        ['you', 'opp', 'end'].forEach(w=> k.appendChild(ghEl('span', '', w)));
        e.appendChild(k);
      }
      h.appendChild(e);
    });
    return h;
  }
  function ghoSideSum(sd){
    const m = sd.m;
    const b = [ghoN(m.n, 'game'), 'score '+ghoPct(m.score), m.W+' won, '+m.D+' drawn, '+m.L+' lost'];
    if(m.all){
      const L = m.sites.li, C = m.sites.cc, ps = [];
      if(L.rn) ps.push(ghoPerfTxt(L)+' on Lichess');
      if(C.rn) ps.push(ghoPerfTxt(C)+' on chess.com');
      if(ps.length) b.push('performance '+ps.join(', '));
    } else if(m.perf!=null) b.push('performance '+ghoPerfTxt({ perf:m.perf, low:m.perfLow, floor:m.floor }));
    return b.join(' \u00b7 ');
  }
  // the caption under the totals: half the games that left your prep had left it by this move
  function ghoSidePrep(sd){
    if(sd.prepTxt!=null) return sd.prepTxt;           // once per model (a search draws the sides again)
    const lp = (sd.list || []).filter(e=> e.r && (e.r.kind==='chapter' || e.r.kind==='trunk') && e.r.left && (e.r.left.who==='you' || e.r.left.who==='opp' || e.r.left.who==='end'))
      .map(e=> e.r.prepPly).sort((a, c)=> a - c);
    return (sd.prepTxt = lp.length >= 10 ? 'Half the games that leave your prep leave it by move '+(Math.floor(lp[Math.floor((lp.length - 1)/2)]/2) + 1)+'.' : '');
  }
  function ghoDrawSide(el, sd, mode, loading){
    el.textContent = '';
    el.hidden = sd.hidden || loading;
    if(el.hidden) return;
    const word = sd.color==='white' ? 'White' : 'Black';
    el.appendChild(ghEl('h2', 'gho-h', 'As '+word));
    if(!sd.m.n){
      el.appendChild(ghEl('div', 'gho-empty', 'No games as '+word+' with these filters.'));
      if(mode.rep && sd.norep) el.appendChild(ghEl('div', 'gho-sub', sd.outSub));
      return;
    }
    el.appendChild(ghEl('div', 'gho-sum', ghoSideSum(sd)));
    const sp2 = mode.lichess ? '' : ghoSidePrep(sd);
    if(sp2) el.appendChild(ghEl('div', 'gho-sum2', sp2));
    // searching: only the rows that match (and the way down to them)
    const tops = GHO_QS ? sd.tops.filter(n=> n.q && n.q.vis) : sd.tops, outs = GHO_QS ? sd.out.filter(n=> n.q && n.q.vis) : sd.out;
    if(GHO_QS && !tops.length && !(mode.rep && outs.length)) el.appendChild(ghEl('div', 'gho-empty gho-q-none', 'Nothing as '+word+' matches \u201c'+GHO_Q.trim()+'\u201d.'));
    if(tops.length){
      const tree = ghEl('div', 'gho-tree');
      tree.setAttribute('role', 'list');
      tree.setAttribute('aria-label', (mode.lichess ? 'Your openings as ' : 'Your repertoire as ')+word);
      tree.appendChild(ghoHead(mode));
      ghoAddRows(tree, sd.tops, 0, sd, mode);
      el.appendChild(tree);
    }
    if(mode.rep && (sd.outList.length || sd.norep) && (!GHO_QS || outs.length)){
      const out = ghEl('div', 'gho-out');
      const h = ghEl('h3', 'gho-oh');
      h.appendChild(ghEl('span', 'gho-oh-t', 'Outside your repertoire'));
      h.appendChild(ghEl('span', 'gho-oh-n', ghoN(sd.outList.length, 'game')));
      out.appendChild(h);
      out.appendChild(ghEl('div', 'gho-sub gho-out-sub', sd.outSub));
      if(sd.outList.length){
        const all = ghEl('button', 'btn-link gho-out-all', 'Show these games');
        all.type = 'button';
        all.dataset.rep = 'x.'+(sd.color==='white' ? 'w' : 'b');
        out.appendChild(all);
        const tree = ghEl('div', 'gho-tree');
        tree.setAttribute('role', 'list');
        tree.setAttribute('aria-label', 'Outside your repertoire as '+word);
        tree.appendChild(ghoHead({ lichess:false, outside:true }));
        ghoAddRows(tree, sd.out, 0, { m:sd.m }, { lichess:false });
        out.appendChild(tree);
      }
      el.appendChild(out);
    }
  }
  // The repertoire's line (updated when, Refresh, sorting, a sign-in to renew) lives in Settings,
  // Repertoire Lab (2026-10-30, the user: it didn't look good above the cards)
  function ghoStatus(model){
    const el = document.getElementById('gho-status');
    el.textContent = '';
    el.hidden = true;
  }
  // the six first; more behind one line ("More from your games (2)"), so the strip never grows on its own
  var GHO_MORE = false;
  function ghoDrawInsights(model){
    const box = document.getElementById('gho-ins');
    box.textContent = '';
    box.hidden = !model.ins.length;
    model.ins.forEach((c, i)=>{
      if(i >= 6 && !GHO_MORE) return;
      const b = ghEl('button', 'gho-card');
      b.type = 'button';
      b.dataset.ins = String(i);
      b.title = 'Show these games in the list';
      b.appendChild(ghEl('span', 'gho-card-k', c.k));
      b.appendChild(ghEl('span', 'gho-card-t', c.t));
      b.appendChild(ghEl('span', 'gho-card-d', c.d));
      if(c.m && c.m.n){
        const sd = model.sides && model.sides[c.color], usual = sd && sd.m ? sd.m.score : null;
        const res = ghEl('span', 'gho-card-res'), w = ghEl('span', 'gho-card-barw');
        w.appendChild(ghoBar(c.m));
        if(usual!=null){ const tk = ghEl('span', 'gho-tick'); tk.style.left = usual+'%'; w.appendChild(tk); }
        res.appendChild(w);
        res.appendChild(ghEl('span', 'gho-card-pct', ghoPct(c.m.score)));
        b.appendChild(res);
        b.title = 'Show these games in the list'+(usual!=null ? '. The mark on the bar: your usual score as '+(c.color==='white' ? 'White' : 'Black')+', '+ghoPct(usual) : '');
        b.setAttribute('aria-label', c.k+': '+c.t+'. '+c.d+'. Score '+ghoPct(c.m.score)+(usual!=null ? ', against your usual '+ghoPct(usual) : ''));
      }
      box.appendChild(b);
    });
    // after the cards: open the rest, or fold them away again
    if(model.ins.length > 6){
      const mb = ghEl('button', 'btn-link gho-more', GHO_MORE ? 'Fewer cards' : 'More from your games ('+(model.ins.length - 6)+')');
      mb.type = 'button';
      mb.id = 'gho-more';
      mb.setAttribute('aria-expanded', GHO_MORE ? 'true' : 'false');
      box.appendChild(mb);
    }
  }
  function ghoRender(base, reuse){
    const sec = document.getElementById('gho');
    if(!sec) return;
    const t0 = performance.now();
    const model = reuse || ghoModel(base || ghBaseList());
    GHO_LAST = model;
    GHO_STATS.renders++;
    const qn = ghoQMark(model);
    model.qn = qn; GHO_QDRAWN = model;
    const mode = { rep:model.rep, lichess:!model.rep };
    const site = GH_UI.site, mix = ghMixed(), named = site==='chesscom' || mix;     // chess.com's games are in this tab
    sec.classList.toggle('is-lichess', mode.lichess);
    sec.classList.toggle('is-all', mix);
    const vOn = ghvOn();          // Variations: the ranked list in place of the overview
    sec.classList.toggle('is-var', vOn);
    document.getElementById('ghv').hidden = !vOn;
    // focus stays on the same control across a redraw
    const fa = document.activeElement, inSec = fa && sec.contains(fa);
    const fKey = inSec && fa.dataset ? (fa.dataset.key || '') : '', fCls = inSec ? (fa.classList.contains('gho-dis') ? 'gho-dis' : fa.classList.contains('gho-name') ? 'gho-name' : '') : '';
    const spId = (e)=> e.dataset.gap ? 'g:'+e.dataset.gap : e.dataset.eg ? 'e:'+e.dataset.eg : 's:'+(e.dataset.speed || ''), fSp = inSec && fa.classList.contains('gho-sp') ? spId(fa) : '', fMore = inSec && fa.id==='gho-more';
    const fIns = inSec && fa.dataset && fa.dataset.ins!=null ? fa.dataset.ins : null;
    const fFid = inSec && fa.dataset && fa.dataset.fid ? fa.dataset.fid : '';      // the step 2 controls (gaps, endgames, facts)
    const fStat = inSec && (fa.classList.contains('gho-status-btn') || fa.id==='gho-status'), fOut = inSec && fa.classList.contains('gho-out-all') ? fa.dataset.rep : '';
    const st = rlState();
    const conn = document.getElementById('gho-connect');
    // sorted by an old copy while the sign-in is dead: the one state with a copy that needs you
    // (the routine line, updated when and Refresh, is in Settings)
    const stale = model.rep && st==='expired';
    conn.hidden = model.rep && !stale;
    if(stale){
      const ct = document.getElementById('gho-connect-text');
      ct.textContent = 'Sorted by your repertoire as it was '+relTime(RP.at)+'. Your Repertoire Lab sign-in has expired, so changes there don\u2019t reach Chess Arcade.';
      ct.removeAttribute('title');
      const cb = document.getElementById('gho-connect-btn');
      cb.hidden = false;
      cb.textContent = 'Sign in again';
    } else if(!model.rep){
      document.getElementById('gho-connect-text').textContent = st==='blocked'
        ? 'Your repertoire can\u2019t be read in this copy of Chess Arcade. Open the Chess Arcade site to see your games by your own repertoire.'
        : st==='in' || st==='reading' ? (named ? 'Grouped by opening name' : 'Grouped by Lichess\u2019s opening names')+' until your repertoire is read from Repertoire Lab.'
        : (named ? 'Grouped by opening name' : 'Grouped by Lichess\u2019s opening names')+'. Connect Repertoire Lab to see your games by your own repertoire, chapter by chapter.';
      const ct = document.getElementById('gho-connect-text');
      if(named) ct.title = 'chess.com\u2019s opening names are matched to Lichess\u2019s, so one opening is one row'; else ct.removeAttribute('title');
      // signed in, no copy yet: read it now, or (it failed) why, in Settings (the status line moved there)
      const noCopy = st==='in', failed = noCopy && rlMessage().kind==='error';
      document.getElementById('gho-connect-btn').hidden = !(st==='off' || st==='expired' || noCopy);
      document.getElementById('gho-connect-btn').textContent = st==='expired' ? 'Sign in to Repertoire Lab' : failed ? 'Couldn\u2019t read it: see Settings'
        : noCopy ? 'Read your repertoire now' : 'Connect Repertoire Lab';
    }
    ghoStatus(model);
    const ccN = ghCcUp() ? ccGames().length : 0;
    const loading = site==='chesscom' ? !ccN && ghCcBusy() : !GH_STATE.games.length && !(mix && ccN);
    // the Speed row (both views): each speed's games; none while loading (no counts from another tab)
    const spr = document.getElementById('gho-speed');
    if(loading){ const sp = document.getElementById('ghv-speed'); sp.textContent = ''; sp.dataset.sig = ''; spr.hidden = true; }
    else { ghvChips(document.getElementById('ghv-speed'), ghvChipItems(model)); spr.hidden = false; }
    if(vOn){ ghoBriefTimer(false); ghvRender(model, loading); }
    else {
      ghoDrawBrief(loading ? null : model);
      ghoDrawInsights(loading ? { ins:[] } : model);
      ghoDrawGaps(loading || !model.rep ? null : model);
      ghoDrawOpps(loading ? null : model);
      ghoDrawOj(loading ? null : model);
      ghoDrawEnds(loading ? null : model);
    }
    const sel = document.getElementById('gho-sort');
    const po = sel.querySelector('option[value="perf"]');
    if(po){ po.disabled = mix; const pt = mix ? 'Performance (pick a site)' : 'Performance'; if(po.textContent!==pt) po.textContent = pt; }
    if(sel.value!==ghoSortKey()) sel.value = ghoSortKey();
    document.querySelector('#gho .gho-tools').hidden = loading || !model.counted;
    if(!vOn){
      ghoDrawSide(document.getElementById('gho-white'), model.sides.white, mode, loading);
      ghoDrawSide(document.getElementById('gho-black'), model.sides.black, mode, loading);
    }
    const qi = document.getElementById('gho-q'), qp = model.rep ? 'Search openings and chapters' : 'Search openings';
    if(qi.placeholder!==qp) qi.placeholder = qp;
    ghoQShow(qn);
    const foot = document.getElementById('gho-foot');
    const ft = [], fadd = (t, box)=> ft.push([(ft.length ? ' ' : '')+t, box]);          // [words, in the Info box]
    if(!loading){
      fadd('Games against the computer aren\u2019t counted.', 1);
      if(model.other) fadd((model.other===1 ? '1 game in another variant isn\u2019t' : model.other+' games in other variants aren\u2019t')+' counted either.', 1);
      const ccMore = named && ghCcUp() && !!ccUser() && (ghCcBusy() || ccState()==='waiting');
      if(site!=='chesscom' && !GH_STATE.exhausted && (!mix || GH_STATE.games.length)) fadd(mix ? 'Built from the '+GH_STATE.games.length.toLocaleString('en-US')+' Lichess games loaded so far: load more for a longer view.'
        : 'Built from the '+GH_STATE.games.length.toLocaleString('en-US')+' games loaded so far: load more games for a longer view.', 0);
      if(ccMore) fadd('Chess.com games are still loading ('+(GH_STATE.ccHumans || 0).toLocaleString('en-US')+' so far).', 0);
      if(mix) fadd('Lichess and chess.com ratings are on different scales, so performance is shown per site and never averaged.', 1);
    }
    ibWords(foot, ft);
    foot.hidden = !ft.length;
    const cnt = document.getElementById('gh-count');
    cnt.textContent = loading && ghTabBusy() ? '' : 'Built from '+ghoN(model.counted, 'game')+' against people';
    if(model.rep && cnt.textContent){
      const p = rpProgress();
      if(p.running || p.done < p.total){ cnt.appendChild(document.createTextNode(' ')); cnt.appendChild(ghEl('span', 'gh-count-hint', 'still sorting games by your repertoire')); }
    }
    if(vOn && !fStat){ /* the Variations view keeps its own focus (ghvRender) */ }
    else if(fFid){
      const el = Array.from(sec.querySelectorAll('[data-fid]')).find(e=> e.dataset.fid===fFid);
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    } else if(fKey || fIns!=null){
      const el = fIns!=null ? sec.querySelector('.gho-card[data-ins="'+fIns+'"]')
        : (fSp && Array.from(sec.querySelectorAll('.gho-sp')).find(e=> e.dataset.key===fKey && spId(e)===fSp))      // the same split, else its row's name
          || Array.from(sec.querySelectorAll('.'+(fCls || 'gho-name'))).find(e=> e.dataset.key===fKey);
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    } else if(fMore){
      const mb = document.getElementById('gho-more');
      if(mb) try{ mb.focus({ preventScroll:true }); }catch(e){}
    } else if(fStat || fOut){
      // the link was rebuilt (or is gone while the repertoire is read): its new copy, else the line itself
      const st2 = document.getElementById('gho-status');
      const el = fOut ? Array.from(sec.querySelectorAll('.gho-out-all')).find(e=> e.dataset.rep===fOut) : (st2.hidden ? null : (st2.querySelector('.gho-status-btn') || st2));
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    }
    GHO_STATS.ms = Math.round(performance.now() - t0);
  }
  // re-draw when the repertoire or a sorting batch changes (batches at most every 250 ms, and none while you
  // type in the Openings search: they catch up 0.9 s after your last key, so a key never waits for a redraw)
  var GHO_QAT = 0;              // when the search box last changed
  function ghoSoon(kind){
    if(currentView!=='history') return;
    if(kind==='batch' && ghRpBatchIdle()) return;
    const now = Date.now();
    if(kind!=='batch'){ clearTimeout(ghoTimer); ghoTimer = setTimeout(()=>{ ghoTimer = 0; ghoLastAt = Date.now(); if(currentView==='history') ghRender(); }, 0); return; }
    // while sorting goes on the Openings view redraws at most once a second (each redraw is the whole model); the batch
    // that ends the sorting is drawn on the usual 250 ms (a redraw already waiting is brought forward)
    const gap = ghoOn() && RP_JOB ? 1000 : 250;
    if(ghoTimer){ if(RP_JOB) return; clearTimeout(ghoTimer); ghoTimer = 0; }
    const fire = ()=>{
      const wait = GHO_QAT + 900 - Date.now();
      if(wait > 0 && ghoOn()){ ghoTimer = setTimeout(fire, wait); return; }
      ghoTimer = 0; ghoLastAt = Date.now();
      if(currentView==='history' && !ghRpBatchIdle()) ghRender();
    };
    ghoTimer = setTimeout(fire, Math.max(0, gap - (now - ghoLastAt)));
  }
  rpOnChange(ev=> ghoSoon(ev && ev.kind));
  (function ghoWire(){
    const sel = document.getElementById('gho-sort');
    GHO_SORTS.forEach(([v, t])=> sel.appendChild(new Option(t, v)));
    sel.value = ghoSortKey();
    sel.addEventListener('change', ()=>{ GH_UI.osort = sel.value; ghSaveFilters(); ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; } });
    // the search box: as you type (a short pause first), Escape or the cross to clear it
    const qi = document.getElementById('gho-q'), qx = document.getElementById('gho-q-x');
    let qt = 0;
    const qNow = (v)=>{ clearTimeout(qt); qt = 0; ghoQSet(v); };
    qi.addEventListener('input', ()=>{ GHO_QAT = Date.now(); qx.hidden = !qi.value; clearTimeout(qt); qt = setTimeout(()=> qNow(qi.value), ghoQPause()); });
    qi.addEventListener('keydown', e=>{
      if(e.key==='Escape' && qi.value){ e.preventDefault(); e.stopPropagation(); qi.value = ''; qNow(''); }
      else if(e.key==='Enter'){ e.preventDefault(); qNow(qi.value); if(matchMedia('(pointer:coarse)').matches) qi.blur(); }    // a phone's keyboard goes away
    });
    qx.addEventListener('click', ()=>{ qi.value = ''; qNow(''); try{ qi.focus({ preventScroll:true }); }catch(e){} });
    // Games: from another tab (Openings, Positions, CLAMP ...), back to the Games view you were on (All games or Groups);
    // from Groups, All games (the list). The other tabs: those views
    document.getElementById('gh-view').addEventListener('click', e=>{
      const b = e.target.closest('.toggle');
      if(!b) return;
      if(b.dataset.val==='openings' || b.dataset.val==='positions' || b.dataset.val==='clamp' || b.dataset.val==='tactics' || b.dataset.val==='analytics' || b.dataset.val==='puzzles') ghoSetView(b.dataset.val);
      else ghoSetView(ghoOn() || GH_UI.view==='positions' || ctOn() || ttOn() || gaOn() || gzOn() ? GH_GSUB : 'games');
    });
    document.getElementById('gh-sub').addEventListener('click', e=>{ const b = e.target.closest('.gh-sub-b'); if(b) ghGamesSub(b.dataset.val); });
    document.getElementById('gh-rep-chip').addEventListener('click', ()=>{ if(!ghoOn()){ ghSetFilters({ rep:'' }); ctFocusList(); } });
    document.getElementById('gho-connect-btn').addEventListener('click', ()=>{
      if(rlState()==='in' && !RP && rlMessage().kind!=='error') rlRefresh(); else rlOpenSettings();      // no copy, nothing wrong: read it here
    });
    const sec = document.getElementById('gho');
    sec.addEventListener('click', e=>{
      const wk = e.target.closest('.gho-work-go');
      if(wk){ const w = GHO_BRIEF.work && GHO_BRIEF.work[Number(wk.dataset.wi)]; if(w){ ghbDrill(wk.dataset.act==='boards', wk.dataset.act==='boards' ? 'a' : null); ghoApply({ rep:w.rep }); } return; }
      const card = e.target.closest('.gho-card');
      if(card){ const c = GHO_LAST && GHO_LAST.ins[Number(card.dataset.ins)]; if(c) ghoApply(c.f); return; }
      const dot = e.target.closest('.gho-brief-dot');
      if(dot){ ghoBriefShow(Number(dot.dataset.i), true); return; }
      const fg = e.target.closest('.gho-fact-go');
      if(fg){ const F = GHO_BRIEF.facts[Number(fg.dataset.fi)]; const a = F && F.acts[Number(fg.dataset.ai)]; if(a && a.go){ const why = a.go(); if(typeof why==='string') pxNote(fg, why); } return; }
      const fm = e.target.closest('.gho-facts-more');
      if(fm){ GHO_BRIEF.allFacts = !GHO_BRIEF.allFacts; ghoDrawFacts(); const nb = document.querySelector('.gho-facts-more'); if(nb) try{ nb.focus({ preventScroll:true }); }catch(err){} return; }
      if(e.target.closest('#gho-same, #gho-same-wide') && agnClick(e)) return;
      const gpx = e.target.closest('.gho-gap-px');
      if(gpx){
        const y = GHO_LAST && GHO_LAST.gaps && GHO_LAST.gaps[gpx.dataset.gapk] ? GHO_LAST.gaps[gpx.dataset.gapk][Number(gpx.dataset.gapi)] : null;
        if(y) pxNote(gpx, pxFromSpot(y.s, y.s.list, y.color, ghoGapWhere(y), gpx.dataset.fid));
        return;
      }
      const gap = e.target.closest('.gho-gap-go');
      if(gap){
        const y = GHO_LAST && GHO_LAST.gaps && GHO_LAST.gaps[gap.dataset.gapk] ? GHO_LAST.gaps[gap.dataset.gapk][Number(gap.dataset.gapi)] : null;
        if(y) ghoApply({ rep:'s.'+y.s.spot+'.'+ghoSpotScope(y.s.where, y.color) });
        return;
      }
      const gm = e.target.closest('.gho-gap-more');
      if(gm){
        const k = gm.dataset.gapmore, more = gm.dataset.gapdir==='more';
        GHO_GAPS_SHOW[k] = more ? Math.max(GHO_GAPS_N, GHO_GAPS_SHOW[k] || GHO_GAPS_N) + GHO_GAPS_STEP : GHO_GAPS_N;
        ghoRedraw();
        // focus: the same button, else the other one, else the list's first entry
        const nb = document.querySelector('.gho-gap-more[data-fid="'+(more ? 'gapmore|' : 'gapfewer|')+k+'"]') || document.querySelector('#gho-gap-'+k+' .gho-gap-more') || document.querySelector('#gho-gap-'+k+' .gho-gap-go');
        if(nb) try{ nb.focus({ preventScroll:true }); }catch(err){}
        return;
      }
      const all = e.target.closest('.gho-out-all');
      if(all){ ghoApply({ rep:all.dataset.rep }); return; }
      const seg = e.target.closest('.gho-seg[data-res]');
      if(seg){
        const n = ghoFind(seg.dataset.key), f = n && ghoNodeFilter(n), k = seg.dataset.kind;
        if(f) ghoApply(Object.assign({}, f, { result:seg.dataset.res }, k==='short' ? { len:'short' } : k==='time' ? { end:'time' } : null));
        return;
      }
      const sp = e.target.closest('.gho-sp[data-key]');
      if(sp){ const n = ghoFind(sp.dataset.key), f = n && ghoNodeFilter(n); if(f) ghoApply(Object.assign({}, f, sp.dataset.gap ? { gap:sp.dataset.gap } : sp.dataset.eg ? { eg:sp.dataset.eg } : { speed:sp.dataset.speed })); return; }
      const ob = e.target.closest('.gho-oj-b');
      if(ob){ if(ob.dataset.oj==='away') ghbDrill(true, 'k'); ghoApply({ color:ob.dataset.ojc, oj:ob.dataset.oj }); return; }     // where it got away: their key moments
      const lb = e.target.closest('.gho-lev-b');
      if(lb){ levGo(lb.dataset); return; }
      if(e.target.closest('.gho-lev-x')){ levClear(); return; }
      const eb = e.target.closest('.gho-end-b');
      if(eb){ ghoApply({ color:eb.dataset.egc, eg:eb.dataset.eg }); return; }
      const more = e.target.closest('#gho-more');
      if(more){ GHO_MORE = !GHO_MORE; ghoRedraw(); return; }
      const b = e.target.closest('.gho-dis, .gho-name[data-fold]');
      if(b){
        const n = ghoFind(b.dataset.key);
        if(n){ (GHO_QS ? GHO_QTOG : GHO_TOG).set(n.key, !ghoIsOpen(n)); ghoRedraw(); }
        return;
      }
      const nb = e.target.closest('.gho-name');
      if(nb && nb.dataset.key){ const n = ghoFind(nb.dataset.key); if(n) ghoApply(ghoNodeFilter(n)); }
    });
  })();
