  /* ---- Level when the endgame began (lev*, 2026-11-25): in "Where your games end up", both colors together, the games by how they
     stood for you where the phase bar starts the endgame (gevEndgame: your review's score there, else Lichess's, else the
     quick scores): ahead or behind by 1.5 pawns or more, or level. Shares only: a percentage from 30 games on, counts under
     that; beside the level row the par your opponents' ratings set, how the level ones were lost on time, and the score with
     queens on and off (once the recapture, if one is due, has been made). A row opens its games as the list; Boards there shows
     those you reviewed or had Lichess analyze, after that recapture (never a game a quick score put there). ---- */
  const LEV_CP = 150, LEV_MIN = 30;
  const LEV_V = new Set(['ahead', 'level', 'behind', 'levelq', 'levelo']);
  var LEV_ON = false, LEV_WAS = false, LEV_T = 0, LEV_SIG = '';
  // '' no endgame (or its moves can't be read), '?' no score there, else 'ahead' | 'level' | 'behind'
  function levOf(g){
    const me = ojMine(g), r = me ? gevEndgame(g, me) : null;
    return !r ? '' : r.cp==null ? '?' : r.cp >= LEV_CP ? 'ahead' : r.cp <= -LEV_CP ? 'behind' : 'level';
  }
  function levQueens(g){ const x = EG.get(g.id); return !!x && /q/i.test(String(x.fs || '').split(' ')[0]); }
  function levEgSet(){ return !!GH_FILTERS.eg && GH_FILTERS.eg!=='yes'; }          // the Endgame filter narrows these games to other ones than a row would open
  function levMatch(g, v){ const k = levOf(g); return v==='levelq' || v==='levelo' ? k==='level' && levQueens(g)===(v==='levelq') : k===v; }
  function levFilterOn(){ return LEV_V.has(GH_FILTERS.eg); }
  function levWaiting(base, u){
    if(!egReady()) return 0;
    const fo = Object.assign({}, GH_FILTERS, { eg:'' });
    let n = 0;
    base.forEach(g=>{ if(levOf(g)==='?' && ghMatch(g, u, fo)) n++; });
    return n;
  }
  // the score shown on a board there: a review's or Lichess's, never a quick one; levWas: the score the game counts by, when the board's own (the
  // recapture made, or not) belongs in another row
  function levScore(g, p){ const a = gevAt(g, p); return a && !a.quick ? { s:a.s, src:a.src } : null; }
  function levWas(g, x, me, sc){
    const a = x.ps > x.s && sc ? levScore(g, x.s) : null, k = (s)=>{ const v = gevCp(gevNum(s), me); return v >= LEV_CP ? 1 : v <= -LEV_CP ? -1 : 0; };
    return a && k(a.s)!==k(sc.s) ? ghbScoreText(a.s, me) : '';
  }
  // the quick scores are read once, when this is first drawn; news redraws this part only (a filtered list keeps still while you
  // read it: it is drawn again once, when they are in)
  function levReady(){
    if(!LEV_ON){ LEV_ON = true; gevOnNews(levNews); }
    LEV_WAS = gevReady();
    return LEV_WAS;
  }
  function levNews(){
    const first = !LEV_WAS;
    LEV_WAS = gevReady();
    if(levFilterOn()) GA.pk = '';                        // Analytics counts other games then: its numbers are made again at its next draw
    if(currentView!=='history') return;
    if(first && levFilterOn()){ ghRender(); return; }
    clearTimeout(LEV_T);
    const go = ()=>{
      if(currentView!=='history' || !ghoOn() || ghvOn() || !GHO_LAST || document.getElementById('gho-ends').hidden) return;
      if(Date.now() - GHO_QAT < 900 || ghScrollBusy()){ LEV_T = setTimeout(go, 900); return; }
      levDraw(GHO_LAST);
    };
    LEV_T = setTimeout(go, 0);
  }
  // { reach, n (with a score), src:{ review, lichess, quick }, wait (the quick pass still has them to score), other (not rapid or blitz), gap (no score
  //   to come there), back (the oldest quick one), ahead, level, behind, lq, lo (level, queens on and off): entries }
  function levModel(model){
    const K = { all:0, reach:0, n:0, src:{ review:0, lichess:0, quick:0 }, wait:0, other:0, gap:0, back:0, ahead:[], level:[], behind:[], lq:[], lo:[] };
    const todo = qkAble() ? new Set(qkTodo().list.map(x=> x.id)) : new Set();
    ['white', 'black'].forEach(c=>{
      const sd = model.sides[c];
      if(!sd || sd.hidden || !sd.list) return;
      sd.list.forEach(e=>{
        K.all++;
        const x = EG.get(e.g.id);
        if(!x || x.s < 0) return;
        K.reach++;
        const r = gevEndgame(e.g, c==='white' ? 'w' : 'b');
        if(!r || r.cp==null){ if(todo.has(String(e.g.id))) K.wait++; else if(e.g.speed==='rapid' || e.g.speed==='blitz') K.gap++; else K.other++; return; }
        K.n++; K.src[r.src]++;
        if(r.quick && (!K.back || e.at < K.back)) K.back = e.at;
        const k = r.cp >= LEV_CP ? 'ahead' : r.cp <= -LEV_CP ? 'behind' : 'level';
        K[k].push(e);
        if(k==='level') K[levQueens(e.g) ? 'lq' : 'lo'].push(e);
      });
    });
    return K;
  }
  // "32 reviewed, 4 analyzed on Lichess, 387 quick scores (newest games first, back to Mar 2025 so far)"
  function levFrom(K){
    const N = (n)=> n.toLocaleString('en-US'), by = [];
    if(K.src.review) by.push(N(K.src.review)+' reviewed');
    if(K.src.lichess) by.push(N(K.src.lichess)+' analyzed on Lichess');
    if(K.src.quick) by.push(N(K.src.quick)+(K.src.quick===1 ? ' quick score' : ' quick scores')+(K.wait && K.back ? ' (newest games first, back to '+new Date(K.back).toLocaleDateString('en-US', { month:'short', year:'numeric' })+' so far)' : ''));
    return by.join(', ');
  }
  // what becomes of the rest (Settings' own line says more: qkText)
  function levHint(K){
    if(!qkAble()) return K.n < K.reach ? ' Here a game counts once it is reviewed or analyzed on Lichess.' : '';
    if(K.wait) return !QK_LOADED ? ' The quick scores kept on this device aren\u2019t read yet.' : !qkOn() ? ' Turn on Quick scores for older games in Settings to fill in the rest.'
      : QK.paused ? ' Quick scores for the rest are paused in Settings.' : QK.dead || HRA.dead || QK.full ? ' Quick scores have stopped on this device: Settings says why.'
      : QK.why==='game' || QK.why==='reviews' || HRA.bat || HRA.save || (!QK.cur && QK.visit >= QK_BUDGET[hraClass()].games) ? ' Quick scores for the rest are waiting: Settings says why.'
      : ' Quick scores are filling in the rest while the app is open.';
    return (K.other ? ' Quick scores cover rapid and blitz games.' : '')+(K.gap ? ' '+ghoN(K.gap, 'game')+' can\u2019t be scored there.' : '');
  }
  function levMedian(L){ const a = L.slice().sort((x, y)=> x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  // the par for a list of games: the opponents' rating edge before the game (gaOpp's, as Who do I drop points against?; the median, points) and the
  // score Elo expects at that edge; null under 30 games with both ratings
  function levPar(L){
    const u = ghMe(), R = [];
    L.forEach(e=>{ const o = gaOpp(e.g, u); if(o.ok) R.push(o.gap); });
    if(R.length < LEV_MIN) return null;
    const d = levMedian(R);
    return { n:R.length, d:Math.round(d), par:100 / (1 + Math.pow(10, d / 400)) };
  }
  function levDraw(model){
    const box = document.getElementById('gho-lev');
    const K = model ? levModel(model) : null;
    levReady();
    // with a kind of endgame picked, a row (one setting of the same filter) would open other games than it counts
    if(K && K.all && levEgSet()){
      box.hidden = false;
      if(LEV_SIG==='eg' && box.firstChild) return;
      LEV_SIG = 'eg';
      box.textContent = '';
      const c = ghEl('div', 'gho-ends-col'), p = ghEl('p', 'gho-ends-sum', 'Shown without the Endgame filter. '), b = ghEl('button', 'btn-link gho-lev-x', 'Clear it');
      b.type = 'button'; b.dataset.fid = 'lev|clear'; b.setAttribute('aria-label', 'Clear the Endgame filter');
      p.appendChild(b);
      c.appendChild(ghEl('h4', '', 'When the endgame began'));
      c.appendChild(p);
      box.appendChild(c);
      return;
    }
    if(!K || !K.reach){ box.hidden = true; box.textContent = ''; LEV_SIG = ''; return; }
    const N = (n)=> n.toLocaleString('en-US'), T = {}, where = (n)=> ' a score where '+(n===1 ? 'it' : 'they')+' began';
    T.sum = !K.n ? (K.reach===1 ? 'The one endgame here has' : 'None of these '+N(K.reach)+' endgames has')+(K.reach===1 ? ' no' : ' a')+' score where it began.'+levHint(K)
      : K.n===K.reach ? (K.n===1 ? 'The one endgame has' : 'All '+N(K.n)+' endgames have')+where(K.n)+': '+levFrom(K)+'.'
      : N(K.n)+' of '+ghoN(K.reach, 'endgame')+(K.n===1 ? ' has' : ' have')+where(K.n)+': '+levFrom(K)+'.'+levHint(K);
    T.rows = K.n ? [['ahead', 'Ahead by 1.5 or more', K.ahead], ['level', 'Level, within 1.5', K.level], ['behind', 'Behind by 1.5 or more', K.behind]] : [];
    const P = levPar(K.level), LL = K.level.filter(e=> e.res==='loss'), LW = K.level.filter(e=> e.res==='win'), lt = LL.filter(e=> e.end==='time').length, wt = LW.filter(e=> e.end==='time').length;
    T.par = P ? 'Par here is about '+Math.round(P.par)+'%: your opponents are rated '+(P.d ? 'a median '+ghoN(Math.abs(P.d), 'point')+(P.d > 0 ? ' higher' : ' lower') : 'as you are (median)')+' ('+ghoN(P.n, 'game')+' with both ratings).' : '';
    T.kinds = [['levelq', 'Queens on', K.lq], ['levelo', 'Queens off', K.lo]].filter(x=> x[2].length >= LEV_MIN);
    T.time = K.level.length ? [['loss', 'You lost on time', lt, LL.length], ['win', 'They lost on time', wt, LW.length]].filter(x=> x[3]) : [];
    const sig = JSON.stringify([T.sum, T.rows.map(r=> [r[0], r[2].length, r[2].filter(e=> e.res==='win').length, r[2].filter(e=> e.res==='draw').length, r[2].filter(e=> e.res==='loss' && e.mv <= 25).length, r[2].filter(e=> e.res==='loss' && e.mv > 25 && e.end==='time').length]), T.par,
      T.kinds.map(r=> [r[0], r[2].length, ghoMetrics(r[2]).score]), T.time, qkAble() ? 1 : 0]);
    box.hidden = false;
    if(sig===LEV_SIG && box.firstChild) return;
    LEV_SIG = sig;
    const fa = document.activeElement, fid = fa && box.contains(fa) ? fa.dataset.fid || '' : '';
    box.textContent = '';
    const cols = ghEl('div', 'gho-ends-cols'), a = ghEl('div', 'gho-ends-col'), b = ghEl('div', 'gho-ends-col');
    const row = (ul, v, name, list, sub)=>{
      const m = ghoMetrics(list), li = ghEl('li', ''), t = ghEl('button', 'gho-end-b gho-lev-b'), pct = m.n >= LEV_MIN;
      t.type = 'button'; t.dataset.eg = v; t.dataset.fid = 'lev|'+v; t.dataset.n = String(m.n);
      t.disabled = !m.n;
      t.appendChild(ghEl('span', 'gho-end-k', name));
      const wdl = 'W'+m.W+' D'+m.D+' L'+m.L;
      t.appendChild(pct ? ghoBar(m) : ghEl('span', 'gho-lev-n', m.n ? wdl : ''));
      t.appendChild(ghEl('span', 'gho-end-v', pct ? m.n+' \u00b7 '+ghoPct(m.score) : String(m.n)));
      if(sub) t.appendChild(ghEl('span', 'gho-oj-sub', sub));
      const lab = name+' when the endgame began: '+ghoN(m.n, 'game')+(pct ? ', score '+ghoPct(m.score) : m.n ? ', '+m.W+' won, '+m.D+' drawn, '+m.L+' lost' : '')+(sub ? '. '+sub : '.')+(m.n ? ' Show them' : '');
      t.title = lab; t.setAttribute('aria-label', lab);
      li.appendChild(t); ul.appendChild(li);
    };
    a.appendChild(ghEl('h4', '', 'When the endgame began'));
    a.appendChild(ghEl('p', 'gho-ends-sum', T.sum));
    if(T.rows.length){
      const ul = ghEl('ul', 'gho-ends-list');
      T.rows.forEach(r=> row(ul, r[0], r[1], r[2], r[0]==='level' ? T.par : ''));
      a.appendChild(ul);
    }
    cols.appendChild(a);
    if(T.time.length || T.kinds.length){
      b.appendChild(ghEl('h4', '', 'The level ones'));
      const ul = ghEl('ul', 'gho-ends-list');
      T.time.forEach(([res, name, n, of])=>{
        const li = ghEl('li', ''), t = ghEl('button', 'gho-end-b gho-lev-b gho-lev-t');
        t.type = 'button'; t.dataset.eg = 'level'; t.dataset.res = res; t.dataset.end = 'time'; t.dataset.fid = 'lev|time|'+res; t.dataset.n = String(n);
        t.disabled = !n;
        t.appendChild(ghEl('span', 'gho-end-k', name));
        const v = N(n)+' of '+(res==='loss' ? 'your ' : 'their ')+N(of)+(of===1 ? ' loss' : ' losses');
        t.appendChild(ghEl('span', 'gho-end-v', v));
        const lab = 'Level when the endgame began: '+name.charAt(0).toLowerCase()+name.slice(1)+' in '+v+(n ? '. Show them' : '');
        t.title = lab; t.setAttribute('aria-label', lab);
        li.appendChild(t); ul.appendChild(li);
      });
      T.kinds.forEach(r=> row(ul, r[0], r[1], r[2], ''));
      b.appendChild(ul);
      cols.appendChild(b);
    }
    box.appendChild(cols);
    if(K.n) box.appendChild(ghEl('p', 'gho-gap-sub', 'Scored where the phase bar starts the endgame, from your side: your review\u2019s score, else Lichess\u2019s'+(qkAble() ? ', else a quick one (against a deep search, about 3 in 100 quick scores put a game in another row; of the games they call level, 4 to 10 in 100 are not, so that row can be a point or two off)' : '')
      +'. A percentage shows from '+LEV_MIN+' games. Queens on or off: once the recapture, if one is due, is made. Par is the score ratings that far apart expect.'));
    if(fid){ const el = Array.from(box.querySelectorAll('[data-fid]')).find(z=> z.dataset.fid===fid); if(el) try{ el.focus({ preventScroll:true }); }catch(e){} }
  }
  // a row: the list of its games (Openings' own rows ignore a CLAMP letter picked elsewhere: so does this list). Back in Openings, the result and the
  // letter are as they were too (ghoApply puts the rest back)
  function levGo(d){
    const set = { result:d.res || '', ck:'' }, was = Object.keys(set).map(k=> [k, GH_FILTERS[k] || '', set[k]]).filter(x=> x[1]!==x[2]);
    ghbDrill(false);
    ghoApply(Object.assign({ eg:d.eg, ck:'' }, d.res ? { result:d.res, end:d.end } : null));
    if(GHO_DRILL) GHO_DRILL.push(...was);
  }
  function levClear(){
    ghSetFilters({ eg:'' });
    const b = document.querySelector('#gho-lev .gho-lev-b:not(:disabled)') || document.getElementById('gh-eg');
    if(b) try{ b.focus({ preventScroll:true }); }catch(e){}
  }
  // Boards of such a list: the line over them, and the way back to all the games
  function levBoardsSay(p, rows, E, scored, none, lq){
    p.textContent = !rows.length ? '' : (E.length
      ? ghoN(E.length, 'game')+' where the endgame began (after the recapture, where one was due)'+(none ? ' ('+ghoN(none, 'other')+' can\u2019t be read)' : '')+', your side at the bottom, grouped by pawn structure: the same pawns, or within 2 pawns of them. '
        +'The score is from your review or Lichess\u2019s analysis'+(scored < E.length ? ' (\u2014 means it has none there)' : '')+'. Tap a board for the review at that move.'
      : lq ? '' : 'No endgame to show in the '+ghoN(rows.length, 'game')+' listed.')
      +(lq ? (E.length ? ' '+lq.toLocaleString('en-US')+' more here' : lq===1 ? 'The one game here' : 'All '+lq.toLocaleString('en-US')+' games here')+(lq===1 ? ' is' : ' are')+' counted by '+(lq===1 ? 'a quick score' : 'quick scores')+', good for shares, not for judging one board: ' : '');
    if(!lq) return;
    const b = ghEl('button', 'btn-link', 'see them in the list');
    b.type = 'button';
    b.addEventListener('click', ()=>{ const t = document.querySelector('#gh-bv .toggle[data-v="list"]'); if(t){ t.click(); try{ t.focus({ preventScroll:true }); }catch(e){} } });
    p.appendChild(b);
    p.appendChild(document.createTextNode('.'));
  }
  // a tap that changes only what's drawn (a row opened or closed, More): the last model drawn again, its games not read
  // again (a full redraw is ~140 ms at 4x CPU with 2,300 games); a background redraw still waiting stays waiting
  function ghoRedraw(){
    const sec = document.getElementById('gho');
    if(!GHO_LAST || !sec || sec.hidden || !ghoOn() || currentView!=='history'){ ghRender(); return; }
    ghoRender(null, GHO_LAST);
  }
  function ghoFind(key){
    if(!GHO_LAST || !key) return null;
    let hit = null;
    const walk = (ns)=> ns.some(n=> (n.key===key && (hit = n)) || walk(n.kids) || (n.spots ? walk(n.spots) : false));
    ['white', 'black'].some(c=> walk(GHO_LAST.sides[c].tops) || walk(GHO_LAST.sides[c].out));
    return hit;
  }

