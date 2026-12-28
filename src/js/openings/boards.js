  /* ---- Boards (2026-10-31, the user: "a tool that creates snapshots of the piece setup heading into the middle game /
     endgame for those games so that I can compare/contrast/analyze"). The listed games (any filter: Opening's job, a line, a
     result) as boards at one moment: out of the opening (the opening check's position) or into the endgame (the endgame's
     first calm position), your side at the bottom, the score there from your side when it's known. Grouped by pawn
     structure, one color at a time: a group is the commonest exact structure left and every game within 2 pawns of it (the
     Positions count), so a group never drifts; structures seen once go last. Each group: its pawns, how you scored, "Make a
     group from these". A board opens the review at that move. Boards fill in as they come on screen. ---- */
  var GHB_OPEN = new Set(), GHB_ROWS = null, GHB_IO = null, GHB_SIG = '', GHB_PS = null;
  const GHB_N = 6;
  function ghbOn(){ return !!GH_UI.boards && GH_UI.view==='games'; }
  // a drill-down that shows its games as boards (or as the list) for itself only: back in Openings, the switch and the
  // moment are yours again (unless you changed them meanwhile)
  var GHB_DRILL = null;
  function ghbDrill(boards, mom){
    if(!GHB_DRILL) GHB_DRILL = { boards:!!GH_UI.boards, bmom:GH_UI.bmom };
    GH_UI.boards = !!boards;
    if(mom) GH_UI.bmom = mom;
  }
  function ghbPawns(fen){ const B = boardFromFENChecks(fen).board; return ghpPawns(i=>{ const p = B[i]; return p && p.type==='p' ? (p.color==='w' ? 1 : 7) : 0; }); }
  // the FEN's pawns only (a group's picture)
  function ghbPawnFen(fen){
    return String(fen).split(' ')[0].split('/').map(r=>{
      let out = '', gap = 0;
      for(const ch of r){
        if(ch >= '1' && ch <= '8') gap += Number(ch);
        else if(ch==='p' || ch==='P'){ if(gap) out += gap; gap = 0; out += ch; }
        else gap++;
      }
      return out + (gap ? gap : '');
    }).join('/')+' w - - 0 1';
  }
  // a group: the commonest exact structure left (ties: the newest game's) and every game within 2 pawns of it
  function ghbGroup(L){
    let left = L.slice();
    const out = [];
    while(left.length){
      const by = new Map();
      left.forEach(e=>{ const k = e.pw.join(','); by.set(k, (by.get(k) || 0) + 1); });
      let seedK = null, best = 0;
      by.forEach((n, k)=>{ if(n > best){ best = n; seedK = k; } });
      const sp = seedK.split(',').map(Number), grp = [], rest = [];
      left.forEach(e=>{ const d = ghpApart(e.pw[0], e.pw[1], sp[0], sp[1]) + ghpApart(e.pw[2], e.pw[3], sp[2], sp[3]); (d <= 2 ? grp : rest).push(e); });
      if(best < 2 || grp.length < 2) break;
      out.push({ key:seedK, seedFen:grp.find(e=> e.pw.join(',')===seedK).fen, exact:best, list:grp });
      left = rest;
    }
    // every structure left is a one-off: the game with the most others within 2 pawns of it seeds a group, then the next
    if(left.length > 1){
      const near = (a, b)=> ghpApart(a.pw[0], a.pw[1], b.pw[0], b.pw[1]) + ghpApart(a.pw[2], a.pw[3], b.pw[2], b.pw[3]) <= 2;
      const nb = left.map((a, i)=> left.reduce((t, b, k)=> t + (k!==i && near(a, b) ? 1 : 0), 0));
      const order = left.map((e, i)=> i).sort((a, b)=> nb[b] - nb[a] || a - b), used = new Set();
      order.forEach(i=>{
        if(used.has(i) || !nb[i]) return;
        const grp = [left[i]].concat(left.filter((b, k)=> k!==i && !used.has(k) && near(left[i], b)));
        if(grp.length < 2) return;
        used.add(i); left.forEach((b, k)=>{ if(k!==i && !used.has(k) && near(left[i], b)) used.add(k); });
        out.push({ key:left[i].pw.join(','), seedFen:left[i].fen, exact:1, list:grp });
      });
      left = left.filter((e, k)=> !used.has(k));
    }
    out.sort((a, b)=> b.list.length - a.list.length || b.exact - a.exact);
    return { groups:out, rest:left };
  }
  // the score from your side: "+0.4", "-1.2", "M3" (you mate) / "-M3"
  function ghbScoreText(sc, mine){
    if(!sc) return '';
    const sg = mine==='w' || mine==='white' ? 1 : -1;
    if(sc.type==='mate') return '#'+(sc.value * sg);                       // as the review writes a mate: #3, #-3
    const v = sc.value * sg / 100;
    return (v > 0 ? '+' : v < 0 ? '\u2212' : '')+Math.abs(v).toFixed(2);  // two decimals, as the bars are written
  }
  const GHB_SRC = { review:'your review', lichess:'Lichess\u2019s analysis', sf:'Opening checks' };
  function ghbCard(e, u){
    const g = e.g, b = ghEl('button', 'ghb-card is-'+e.res), mine = e.color==='white' ? 'w' : 'b', km = e.km;
    b.type = 'button'; b.dataset.gid = String(g.id); b.dataset.ply = String(e.p);
    const bd = ghEl('div', 'ghb-bd');
    bd.dataset.fen = e.fen; if(e.color==='black') bd.dataset.flip = '1';
    if(e.arrow) bd.dataset.arrow = e.arrow;
    b.appendChild(bd);
    const toks = String(g.moves || '').trim().split(/\s+/), q = km ? km.p : e.p, mv = rpMoveText(q - 1, toks[q - 1] || '');
    const sc = e.sc, st = e.st, was = km ? ghbScoreText(km.before, mine) : '';
    const cap = ghEl('div', 'ghb-cap');
    cap.appendChild(ghEl('span', '', km ? mv+' \u00b7 '+was+' \u2192' : 'after '+mv));
    cap.appendChild(ghEl('b', '', st || '\u2014'));
    b.appendChild(cap);
    // the line under it: at a key moment, what the move was and the clocks then; otherwise the material and the clocks
    const ck = km ? km.clk : ghbClocks(g, e.p, mine), mat = km ? '' : ghbMaterial(e.fen, mine), first = km ? (km.tag || 'left the zone') : mat;
    const xl = ghEl('div', 'ghb-x');
    if(first) xl.appendChild(ghEl('span', km && km.tag ? 'ghb-tag is-'+km.tag : '', first));
    if(e.was){ if(first) xl.appendChild(ghEl('span', 'ghb-sep', ' \u00b7 ')); xl.appendChild(ghEl('span', '', e.was+' when it began')); }          // (lev*) the row it counts in is by the score there
    if(ck){
      if(first || e.was) xl.appendChild(ghEl('span', 'ghb-sep', ' \u00b7 '));
      const cs = ghEl('span', 'ghb-clk');
      cs.appendChild(ghEl('span', ck.trouble ? 'is-low' : '', hvFmtClock(ck.me)));             // yours: time trouble marks only it
      cs.appendChild(document.createTextNode(' v '+hvFmtClock(ck.opp)));
      xl.appendChild(cs);
    }
    if(xl.childNodes.length) b.appendChild(xl);
    const P = ghPlayers(g, u), opp = ghOppName(P.opp), rw = ghbEnd(g, e.res);
    const ow = ghEl('div', 'ghb-opp');
    ow.appendChild(ghEl('b', 'ghb-rw', rw));
    ow.appendChild(ghEl('span', 'ghb-vs', ' vs '+opp));
    b.appendChild(ow);
    const d = g.createdAt ? new Date(Number(g.createdAt)).toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' }) : '';
    const clk = ck ? (km ? ' You had '+hvFmtClock(ck.me)+(ck.spent!=null ? ' and it took '+hvFmtClock(ck.spent) : '')+'; your opponent had '+hvFmtClock(ck.opp)+(ck.trouble ? ': time trouble' : '')+'.'
      : ' Clocks: yours '+hvFmtClock(ck.me)+', your opponent\u2019s '+hvFmtClock(ck.opp)+(ck.trouble ? ' (time trouble)' : '')+'.') : '';
    const lab = km ? rw+' against '+opp+(d ? ', '+d : '')+'. '+(km.from===km.p - 1 ? 'Your move '+mv+' took your score from '+was+' to '+st : 'Your score was '+was+' after an earlier move of yours; after '+mv+' it was '+st)+', out of the opening\u2019s zone for good'
        +(km.tag ? ': '+(km.tag==='inaccuracy' ? 'an ' : 'a ')+km.tag+', '+Math.round(km.drop)+' points of winning chances' : '')+' ('+(GHB_SRC[km.src] || 'Opening checks')+').'+clk+' Open the review before that move'
      : rw+' against '+opp+(d ? ', '+d : '')+'. After '+mv+(st ? ', '+st+' for you ('+(GHB_SRC[sc.src] || 'Opening checks')+')' : ', not scored')+(e.was ? ' ('+e.was+' when the endgame began)' : '')+(mat ? ', '+mat : '')+'.'+clk+' Open the review at this move';
    b.title = lab; b.setAttribute('aria-label', lab);
    const cell = ghEl('div', 'ghb-cell'), sh = ghEl('button', 'ghb-share');
    sh.type = 'button';
    sh.innerHTML = SHARE_SVG;
    sh.title = 'Share this position';
    sh.dataset.share = String(g.id);
    sh.setAttribute('aria-label', 'Share this position, '+(km ? 'before ' : 'after ')+mv);
    sh.addEventListener('click', (ev)=>{
      ev.stopPropagation();
      shareOut(sh, { title:(km ? 'Before ' : 'After ')+mv, url:shareLiPos(e.fen, e.color),
        text:(km ? 'Before '+mv+', the move that took me out of the opening\u2019s zone for good' : 'After '+mv)+' \u00b7 my game vs '+opp+(d ? ', '+d : '') });
    });
    cell.appendChild(b); cell.appendChild(sh);
    return cell;
  }
  // boards drawn as they come near the screen (a board is ~230 elements)
  function ghbFill(root){
    const fill = (bd)=>{ if(bd.firstChild || !bd.dataset.fen) return; const ar = bd.dataset.arrow; try{ bd.appendChild(nbMiniBoard({ fen:bd.dataset.fen, flip:!!bd.dataset.flip, arrows: ar ? [{ f:ar.slice(0, 2), t:ar.slice(2, 4), c:'R' }] : [], squares:[], label:'', ply:null, line:null, extra:[] })); }catch(e){} };
    const list = root.querySelectorAll('.ghb-bd');
    if(!('IntersectionObserver' in window)){ list.forEach(fill); return; }
    if(!GHB_IO){
      const cb = (ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ GHB_IO.unobserve(en.target); fill(en.target); } }); };
      try{ GHB_IO = new IntersectionObserver(cb, { root:document, rootMargin:'600px 0px' }); }catch(e){ GHB_IO = new IntersectionObserver(cb, { rootMargin:'600px 0px' }); }
    }
    list.forEach(bd=>{ if(!bd.firstChild) GHB_IO.observe(bd); });
  }
  function ghbRender(rows){
    GHB_ROWS = rows;
    const box = document.getElementById('ghb'), wrap = document.getElementById('ghb-groups'), sum = document.getElementById('ghb-sum');
    const mom = GH_UI.bmom==='b' || GH_UI.bmom==='k' ? GH_UI.bmom : 'a';
    document.querySelectorAll('#ghb-mom .toggle').forEach(t=>{ const on = t.dataset.m===mom; t.classList.toggle('active', on); t.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if(!egReady()){ sum.textContent = 'Reading your games\u2026'; wrap.textContent = ''; GHB_SIG = ''; return; }
    const u = ghMe(), E = [];
    let none = 0, scored = 0;
    const K = { won:0, notjob:0, open:0, unscored:0, other:0, kept:0, wait:0, trouble:0 };       // Key moment: the games without one, and why
    const sq = (i)=> 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1);
    const lv = mom==='b' && levFilterOn();          // the games of a row of "When the endgame began": the position it began at
    let lq = 0;                                     // ... but not those counted by a quick score (never a board from one)
    rows.forEach(g=>{
      const x = EG.get(String(g.id)), mine = ojMine(g);
      if(!x || !x.all || !mine || !ghIsStd(g) || g.initialFen){ if(mom==='k') K.other++; else none++; return; }
      if(mom==='k'){
        // the position before your key move, the move as an arrow, the score after it
        const r = kmOf(g);
        if(!r){
          const jo = ojOf(g);
          if(!jo) K.other++; else if(jo.k==='wait') K.unscored++; else if(jo.open) K.open++; else if(jo.res==='win') K.won++; else if(jo.k==='not') K.notjob++; else K.wait++;
          return;
        }
        if(r.k==='wait' || r.k==='gap'){ K.wait++; return; }
        if(r.k!=='away'){ K.kept++; return; }
        const A = kmAt(g, r.p - 1), mv = A && rpSanToMove(A.st, String(g.moves || '').trim().split(/\s+/)[r.p - 1]);
        if(!A || !mv){ K.wait++; return; }
        if(r.clk && r.clk.trouble) K.trouble++;
        scored++;
        E.push({ g, x, p:r.p - 1, fen:A.fen, color: mine==='w' ? 'white' : 'black', pw:ghbPawns(A.fen), res:ghGameResult(g, u || ''), sc:{ s:r.after, src:r.src }, st:ghbScoreText(r.after, mine), km:r, arrow:sq(mv.from)+sq(mv.to) });
        return;
      }
      const p = mom==='a' ? x.qa : lv ? x.ps : x.qb, fen = mom==='a' ? x.fa : lv ? x.fs : x.fb;
      if(p < 0 || !fen){ none++; return; }
      if(lv){ const v = gevOf(g); if(v && v.quick){ lq++; return; } }
      const sc = lv ? levScore(g, p) : ojEvalAt(g, x, p);
      if(sc) scored++;
      E.push({ g, x, p, fen, color: mine==='w' ? 'white' : 'black', pw:ghbPawns(fen), res:ghGameResult(g, u || ''), sc, st:ghbScoreText(sc && sc.s, mine), was:lv ? levWas(g, x, mine, sc) : '' });
    });
    // what's shown (each board's score included, and the piece set): the same again touches nothing
    const sig = mom+(lv ? 'l'+lq : '')+'|'+[...GHB_OPEN].join(',')+'|'+rows.length+'|'+(mom==='k' ? JSON.stringify(K)+(OJ_NOENG ? 1 : 0)+(OJ_ON ? 1 : 0) : '')+'|'+E.map(e=> e.g.id+':'+e.st+(e.km ? ':'+e.km.p+e.km.tag : '')).join(',');
    if(sig===GHB_SIG && GHB_PS===PIECE_SVG && wrap.childNodes.length) return;
    GHB_SIG = sig; GHB_PS = PIECE_SVG;
    const where = mom==='a' ? 'out of the opening' : 'going into the endgame';
    const hint = OJ_NOENG ? ' (Stockfish can\u2019t run here)' : !OJ_ON ? ' (turn on Opening checks in Settings)' : '';
    const kmWhy = [K.kept ? ghoN(K.kept, 'game')+' never clearly left the zone (lost on time, resigned or drew while still fine)' : '',
      K.wait ? K.wait+' not looked at yet'+hint : '', K.unscored ? ghoN(K.unscored, 'game')+' with the opening not scored yet'+hint : '',
      K.won ? K.won+' won' : '', K.notjob ? K.notjob+' where the opening didn\u2019t do its job' : '', K.open ? K.open+' over before a middlegame' : '',
      K.other ? K.other+' not graded (Chess960, set positions, bots, unfinished)' : ''].filter(Boolean).join(' \u00b7 ');
    if(mom==='k') sum.textContent = !rows.length ? '' : (E.length
      ? ghoN(E.length, 'key moment')+': in games where the opening did its job and you lost or drew, your move that took your score out of the opening\u2019s zone for good (White +0.50, Black \u22120.30). '
        +'The position before it, your move as the arrow, your score after it'+(K.trouble ? '; '+K.trouble+' in time trouble (under 10% of your clock)' : '')+'. '
      : 'No key moments in these games. ')+(kmWhy ? kmWhy+'. ' : '')+(E.length ? 'Tap a board for the review at that move.' : '');
    else if(lv) levBoardsSay(sum, rows, E, scored, none, lq);
    else sum.textContent = !rows.length ? '' : E.length
      ? ghoN(E.length, 'game')+' '+where+(none ? ' ('+ghoN(none, 'other')+' never got there)' : '')+', your side at the bottom, grouped by pawn structure: the same pawns, or within 2 pawns of them. '
        +'Scored on '+scored+' of '+E.length+' (\u2014 means not scored'+(mom==='b' ? '; an endgame is checked only for games where the opening did its job and you lost' : '')+'). Tap a board for the review at that move.'
      : 'None of the '+ghoN(rows.length, 'game')+' listed got '+(mom==='a' ? 'out of the opening' : 'to an endgame')+'.';
    sum.hidden = !sum.textContent;
    const fa = document.activeElement, fk = fa && wrap.contains(fa) ? (fa.dataset.gid ? 'g|'+fa.dataset.gid : fa.dataset.share ? 's|'+fa.dataset.share : fa.dataset.grp ? 'x|'+fa.dataset.grp+'|'+fa.dataset.act : '') : '';
    if(GHB_IO) GHB_IO.disconnect();
    wrap.textContent = '';
    const ENT = new Map(ghoEntries(E.map(e=> e.g), u, false).map(x=> [String(x.g.id), x]));       // the reviews read once
    ['white', 'black'].forEach(color=>{
      const L = E.filter(e=> e.color===color);
      if(!L.length) return;
      const side = ghEl('div', 'ghb-side');
      side.appendChild(ghEl('h4', '', 'As '+(color==='white' ? 'White' : 'Black')+' \u00b7 '+ghoN(L.length, 'game')));
      const G = ghbGroup(L);
      const draw = (list, key, title, seedFen, exact)=>{
        const sec = ghEl('section', 'ghb-grp'), gk = color+'|'+key, open = GHB_OPEN.has(gk);
        const m = ghoMetrics(list.map(e=> ENT.get(String(e.g.id))).filter(Boolean));
        const head = ghEl('div', 'ghb-gh');
        if(seedFen){
          const pb = ghEl('div', 'ghb-pawns'), bd = ghEl('div', 'ghb-bd');
          bd.dataset.fen = ghbPawnFen(seedFen); if(color==='black') bd.dataset.flip = '1';
          pb.appendChild(bd);
          head.appendChild(pb);
        }
        const tx = ghEl('div', 'ghb-gt');
        tx.appendChild(ghEl('div', 'ghb-gk', title));
        tx.appendChild(ghEl('div', 'ghb-gm', 'You scored '+ghoPts(m)+' \u00b7 W '+m.W+' \u00b7 D '+m.D+' \u00b7 L '+m.L+(exact!=null && exact < list.length ? ' \u00b7 '+exact+' with exactly these pawns' : '')));
        tx.appendChild(ghoBar(m));
        const acts = ghEl('div', 'ghb-acts');
        const mk = ghEl('button', 'btn-link', 'Make a group from these');
        mk.type = 'button'; mk.dataset.grp = gk; mk.dataset.act = 'make';
        mk.addEventListener('click', ()=> gpNewDialog({ suggest:(color==='white' ? 'White' : 'Black')+' structure, '+ghoN(list.length, 'game'), fen:seedFen || '', flip:color==='black', label:'', games:list.map(e=> String(e.g.id)) }));
        acts.appendChild(mk);
        tx.appendChild(acts);
        head.appendChild(tx);
        sec.appendChild(head);
        const grid = ghEl('div', 'ghb-grid');
        (open ? list : list.slice(0, GHB_N)).forEach(e=> grid.appendChild(ghbCard(e, u)));
        sec.appendChild(grid);
        if(list.length > GHB_N){
          const more = ghEl('button', 'btn-link ghb-more', open ? 'Show fewer' : 'Show all '+list.length);
          more.type = 'button'; more.dataset.grp = gk; more.dataset.act = 'more';
          more.addEventListener('click', ()=>{ if(GHB_OPEN.has(gk)) GHB_OPEN.delete(gk); else GHB_OPEN.add(gk); ghbRender(GHB_ROWS || []); });
          sec.appendChild(more);
        }
        side.appendChild(sec);
      };
      G.groups.forEach(gr=> draw(gr.list, gr.key, ghoN(gr.list.length, 'game')+' with these pawns or within 2 of them', gr.seedFen, gr.exact));
      if(G.rest.length) draw(G.rest, 'rest', G.groups.length ? 'Other structures \u00b7 '+ghoN(G.rest.length, 'game') : ghoN(G.rest.length, 'game')+', no two with the same pawns', null, null);
      wrap.appendChild(side);
    });
    ghbFill(wrap);
    if(fk){
      const el = fk.charAt(0)==='g' ? wrap.querySelector('.ghb-card[data-gid="'+CSS.escape(fk.slice(2))+'"]') : fk.charAt(0)==='s' ? wrap.querySelector('.ghb-share[data-share="'+CSS.escape(fk.slice(2))+'"]') : Array.from(wrap.querySelectorAll('[data-grp]')).find(x=> 'x|'+x.dataset.grp+'|'+x.dataset.act===fk);
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    }
  }
  (function ghbWire(){
    document.getElementById('gh-bv').addEventListener('click', (e)=>{
      const b = e.target.closest('.toggle');
      if(!b) return;
      GH_UI.boards = b.dataset.v==='boards';
      GHB_DRILL = null;                // your own choice: kept
      ghSaveFilters();
      ghRender();
    });
    document.getElementById('ghb-mom').addEventListener('click', (e)=>{
      const b = e.target.closest('.toggle');
      if(!b) return;
      GH_UI.bmom = b.dataset.m==='b' || b.dataset.m==='k' ? b.dataset.m : 'a';
      GHB_DRILL = null;
      ghSaveFilters();
      ghbRender(GHB_ROWS || []);
    });
    document.getElementById('ghb-groups').addEventListener('click', (e)=>{
      const c = e.target.closest('.ghb-card');
      if(!c) return;
      const g = (GHB_ROWS || []).find(x=> String(x.id)===c.dataset.gid);
      if(g) ghOpenGame(g, { at:{ ply:Number(c.dataset.ply) } });
    });
  })();
  function ghbSyncToggle(){
    document.querySelectorAll('#gh-bv .toggle').forEach(t=>{ const on = (t.dataset.v==='boards')===!!GH_UI.boards; t.classList.toggle('active', on); t.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
