  /* ---- Phase of the game (hpf*): the game as a drive down a field ----
     Your goal line on the left. The opening is the green zone (your own
     territory, to your 35), the middlegame the yellow one (midfield, to
     their 20), the endgame the red zone. The phases follow the pieces, as
     Lichess splits a game (scalachess Divider): the middlegame starts once
     the pieces are developed or traded (10 or fewer pieces that aren't
     pawns or kings, a back rank under 4 pieces, or the two armies mixed),
     the endgame at 6 or fewer, or 8 or fewer once both queens are off (a
     queen trade brings the endgame sooner). The marker follows the move
     shown; the discs are your inaccuracies, mistakes and blunders where you
     played them; under the field, your accuracy in each phase (the
     review's own formula over your moves in it), and the same over your
     other reviewed games. */
  const HPF_Y = [[0, 35], [35, 80], [80, 100]];          // each phase's yards from your goal line
  const HPF_NAMES = ['Opening', 'Middlegame', 'Endgame'];
  const HPF_ZONE = ['#69a868', '#e9c85a', '#dc6a5f'];    // green, yellow, red (the cells' top edges too)
  const HPF_MARK_IDS = ['inaccuracy', 'mistake', 'blunder'];
  const HPF_GAMES = new Map();      // game id -> { h, d }: a reviewed game's phases, for "your reviewed games"
  let hpfSeasonKey = null, hpfSeasonRes = null, hpfSeasonT = 0;
  const hpfEl = {
    card: document.getElementById('hpf'), now: document.getElementById('hpf-now'), field: document.getElementById('hpf-field'),
    svg: document.getElementById('hpf-svg'), marks: document.getElementById('hpf-marks'), queens: document.getElementById('hpf-queens'),
    phases: document.getElementById('hpf-phases'), go: document.getElementById('hpf-go'), season: document.getElementById('hpf-season'), cells: [],
    src: document.getElementById('hpf-src'),
    mini: document.getElementById('hpf-mini'), none: document.getElementById('hpf-none')
  };
  // ---- the phases ----
  function hpfPieces(B){ let n = 0; for(let i=0; i<64; i++){ const p = B[i]; if(p && p.type!=='k' && p.type!=='p') n++; } return n; }
  function hpfQueens(B){ let n = 0; for(let i=0; i<64; i++){ const p = B[i]; if(p && p.type==='q') n++; } return n; }
  function hpfBackSparse(B){ let w = 0, b = 0; for(let c=0; c<8; c++){ const p = B[c], q = B[56+c]; if(p && p.color==='w') w++; if(q && q.color==='b') b++; } return w < 4 || b < 4; }
  // scalachess Divider: how mixed a 2x2 region's white and black pieces are, by its rank (y 1-7)
  function hpfMixScore(y, w, b){
    if(b===0){ if(w===1) return 1 + (8 - y); if(w===2) return y > 2 ? 2 + (y - 2) : 0; if(w===3 || w===4) return y > 1 ? 3 + (y - 1) : 0; return 0; }
    if(b===1){ if(w===0) return 1 + y; if(w===1) return 5 + Math.abs(4 - y); if(w===2) return 4 + (y - 1); if(w===3) return 5 + (y - 1); return 0; }
    if(b===2){ if(w===0) return y < 6 ? 2 + (6 - y) : 0; if(w===1) return 4 + (7 - y); if(w===2) return 7; return 0; }
    if(b===3){ if(w===0) return y < 7 ? 3 + (7 - y) : 0; if(w===1) return 5 + (7 - y); return 0; }
    if(b===4 && w===0) return y < 7 ? 3 + (7 - y) : 0;
    return 0;
  }
  function hpfMixed(B){
    let mix = 0;
    for(let y=0; y<7; y++) for(let x=0; x<7; x++){
      let w = 0, b = 0;
      [y*8+x, y*8+x+1, (y+1)*8+x, (y+1)*8+x+1].forEach(i=>{ const p = B[i]; if(p){ if(p.color==='w') w++; else b++; } });
      mix += hpfMixScore(y + 1, w, b);
    }
    return mix;
  }
  // { mid, end, q, plain, N } over the positions 0 (the start) to N (after the last move): where
  // the middlegame and the endgame begin, where both queens were off, and where the endgame would
  // have begun without the queen rule; -1 for none
  function hpfDivide(states){
    const N = states.length - 1;
    let mid = -1, end = -1, q = -1, plain = -1;
    for(let i=0; i<=N; i++){ const B = states[i].board; if(hpfPieces(B) <= 10 || hpfBackSparse(B) || hpfMixed(B) > 150){ mid = i; break; } }
    for(let i=0; i<=N; i++){
      const B = states[i].board, n = hpfPieces(B), off = hpfQueens(B)===0;
      if(q < 0 && off) q = i;
      if(plain < 0 && n <= 6) plain = i;
      if(mid >= 0 && end < 0 && (n <= 6 || (off && n <= 8))) end = i;
    }
    if(end >= 0 && !(mid < end)) mid = -1;
    return { mid, end, q, plain, N };
  }
  // where each phase begins: [0, middlegame, endgame]; one never reached begins at N+1
  function hpfBounds(d){ const a1 = d.mid >= 0 ? d.mid : (d.end >= 0 ? d.end : d.N + 1), a2 = d.end >= 0 ? d.end : d.N + 1; return [0, a1, a2]; }
  function hpfPhaseOf(d, pos){ const B = hpfBounds(d); return pos < B[1] ? 0 : (pos < B[2] ? 1 : 2); }
  function hpfReached(d, k){ const B = hpfBounds(d), next = k < 2 ? B[k+1] : d.N + 1; return B[k] <= d.N && next > B[k]; }
  // a position's yard line: each phase spreads over its zone; the last phase played stops short of the next zone
  function hpfYard(d, pos){
    const B = hpfBounds(d), k = hpfPhaseOf(d, pos), a = B[k], b = k < 2 ? B[k+1] : d.N + 1;
    return HPF_Y[k][0] + (HPF_Y[k][1] - HPF_Y[k][0]) * (pos - a) / Math.max(1, b - a);
  }
  // ---- the grades ----
  // your moves in each phase (a move counts in the phase it was played in): { n, loss, acc, marks }
  function hpfGrade(ev, b, d, mine){
    const out = [0, 1, 2].map(()=> ({ n:0, loss:0, acc:null, marks:{ inaccuracy:0, mistake:0, blunder:0 } }));
    for(let p=1; p<=d.N; p++){
      const mover = p % 2 ? 'w' : 'b';
      if(mover!==mine) continue;
      const o = out[hpfPhaseOf(d, p-1)];
      o.loss += Math.max(0, (hrMoverScore(ev[p-1], mover) - hrMoverScore(ev[p], mover)) - 15);      // as hrRun
      o.n++;
      if(b && o.marks[b[p-1]]!=null) o.marks[b[p-1]]++;
    }
    out.forEach(o=>{ o.acc = hrAccuracy(o.loss, o.n); });
    return out;
  }
  function hpfWord(acc){ return acc >= 90 ? 'Strong' : acc >= 80 ? 'Solid' : acc >= 70 ? 'Shaky' : 'Needs work'; }
  function hpfMarksText(m){
    const bits = [];
    if(m.blunder) bits.push(m.blunder+' blunder'+(m.blunder===1 ? '' : 's'));
    if(m.mistake) bits.push(m.mistake+' mistake'+(m.mistake===1 ? '' : 's'));
    if(m.inaccuracy) bits.push(m.inaccuracy+' inaccurac'+(m.inaccuracy===1 ? 'y' : 'ies'));
    return bits.length ? bits.join(', ') : 'No mistakes';
  }
  function hpfMine(S){ return String(S.me || (S.flipped ? 'black' : 'white')).charAt(0); }
  function hpfOn(S){ return !!(hvPrefs.cards.phase && S && S.std && S.game && !S.game._puzzle && !S.game._practice && !S.game._model && S.main.length > 0 && Array.isArray(S.plyStates)); }
  function hpfGraded(S){ const R = S.review; return !!(R && !R.partial && Array.isArray(R.ev) && R.ev.length===S.main.length + 1); }
  // ---- drawing ----
  function hpfSvg(tag, attrs, parent){ const el = hrSvgEl(tag, attrs); parent.appendChild(el); return el; }
  function hpfDrawStatic(){
    const svg = hpfEl.svg;
    if(svg.dataset.drawn) return;
    svg.dataset.drawn = '1';
    const g = hpfSvg('g', { 'class':'hpf-static' }, svg);
    // the end zones, then the three phase zones, each with a faint mowing stripe every 5 yards
    hpfSvg('rect', { x:0, y:0, width:10, height:30, fill:'#4c8a50' }, g);
    hpfSvg('rect', { x:110, y:0, width:10, height:30, fill:'#bf5248' }, g);
    [[10, 45], [45, 90], [90, 110]].forEach(([x1, x2], k)=>{
      hpfSvg('rect', { x:x1, y:0, width:x2 - x1, height:30, fill:HPF_ZONE[k] }, g);
      for(let x = x1 + 5; x < x2; x += 10) hpfSvg('rect', { x, y:0, width:Math.min(5, x2 - x), height:30, fill:'#ffffff', 'fill-opacity':0.07 }, g);
    });
    for(let yd=5; yd<100; yd+=5) hpfSvg('line', { x1:10+yd, y1:0, x2:10+yd, y2:30, stroke:'#ffffff', 'stroke-opacity': yd % 10 ? 0.4 : 0.7, 'stroke-width': yd % 10 ? 0.2 : 0.32 }, g);
    for(let yd=1; yd<100; yd++) if(yd % 5) [9.6, 20.4].forEach(y=> hpfSvg('line', { x1:10+yd, y1:y-0.45, x2:10+yd, y2:y+0.45, stroke:'#ffffff', 'stroke-opacity':0.45, 'stroke-width':0.18 }, g));
    [10, 110].forEach(x=> hpfSvg('line', { x1:x, y1:0, x2:x, y2:30, stroke:'#ffffff', 'stroke-width':0.6 }, g));
    for(let yd=10; yd<100; yd+=10){ const t = hpfSvg('text', { x:10+yd, y:27.6, 'text-anchor':'middle', 'class':'hpf-num' }, g); t.textContent = String(yd <= 50 ? yd : 100 - yd); }
    [['OPENING', 11.3], ['MIDDLEGAME', 46.3], ['RED ZONE', 91.3]].forEach(([s, x])=>{ const t = hpfSvg('text', { x, y:4.3, 'class':'hpf-zone' }, g); t.textContent = s; });
    hpfSvg('g', { 'class':'hpf-q' }, svg);
    hpfSvg('g', { 'class':'hpf-dyn' }, svg);
  }
  // where both queens came off: a dotted line
  function hpfDrawQueens(d){
    const g = hpfEl.svg.querySelector('.hpf-q');
    while(g.firstChild) g.removeChild(g.firstChild);
    if(d.q < 0) return;
    const x = 10 + hpfYard(d, d.q);
    hpfSvg('line', { x1:x, y1:0, x2:x, y2:30, stroke:'#1d231e', 'stroke-opacity':0.55, 'stroke-width':0.35, 'stroke-dasharray':'0.6 0.7' }, g);
    hpfSvg('rect', { x:x - 1.9, y:17.2, width:3.8, height:3.8, rx:1.9, fill:'#ffffff', 'fill-opacity':0.92, stroke:'#1d231e', 'stroke-opacity':0.5, 'stroke-width':0.25 }, g);
    const t = hpfSvg('text', { x, y:20.05, 'text-anchor':'middle', 'class':'hpf-qtext' }, g);
    t.textContent = 'Q';
    const tip = hrSvgEl('title', {});
    tip.textContent = 'Queens off';
    t.appendChild(tip);
  }
  // the move shown: a line across the field with a knob
  function hpfDrawMarker(x){
    const g = hpfEl.svg.querySelector('.hpf-dyn');
    while(g.firstChild) g.removeChild(g.firstChild);
    hpfSvg('line', { x1:x, y1:0.4, x2:x, y2:29.6, stroke:'#ffffff', 'stroke-width':1.1 }, g);
    hpfSvg('line', { x1:x, y1:0.4, x2:x, y2:29.6, stroke:'#141815', 'stroke-width':0.5 }, g);
    hpfSvg('circle', { cx:x, cy:15, r:1.7, fill:'#141815', stroke:'#ffffff', 'stroke-width':0.45 }, g);
  }
  function hpfBuild(){
    if(hpfEl.cells.length) return;
    for(let k=0; k<3; k++){
      const b = hvEl('button', 'hpf-ph');
      b.type = 'button';
      b.dataset.k = String(k);
      b.style.setProperty('--hpf-zone', HPF_ZONE[k]);
      b.appendChild(hvEl('span', 'hpf-ph-name', HPF_NAMES[k]));
      b.appendChild(hvEl('span', 'hpf-ph-num'));
      b.appendChild(hvEl('span', 'hpf-ph-word'));
      const sub = hvEl('span', 'hpf-ph-sub');          // what went wrong (a wide card only: the field's discs show it) and your average
      sub.appendChild(hvEl('span', 'hpf-ph-marks'));
      sub.appendChild(hvEl('span', 'hpf-ph-avg'));
      b.appendChild(sub);
      b.addEventListener('click', ()=>{
        const S = HV_STATE;
        if(!hpfOn(S) || !S._hpf || !hpfReached(S._hpf, k)) return;
        hvGoto(Math.max(0, hpfBounds(S._hpf)[k]));
        hvRevealBoard();
      });
      hpfEl.phases.appendChild(b);
      hpfEl.cells.push(b);
    }
  }
  function hpfRender(){
    const S = HV_STATE, E = hpfEl, on = hpfOn(S);
    if(!S || !hctShown('phase')) return;          // drawn when its tab shows (hctSync)
    E.card.hidden = !on;
    E.none.hidden = on;
    if(!on){ E.none.textContent = S.std ? 'No moves to split into phases.' : 'Not a standard game, so it isn\u2019t split into phases.'; return; }
    hpfBuild();
    hpfDrawStatic();
    if(!S._hpf) S._hpf = hpfDivide(S.plyStates);
    const d = S._hpf, R = S.review, job = hrJob && hrJob.S===S ? hrJob : null, graded = hpfGraded(S), mine = hpfMine(S);
    // no review here: the phases from Lichess's analysis, when you had Lichess analyze the game (oj*)
    const LS = !graded && !job && S.game ? ojLiSeries(S.game, S.main.length) : null;
    const LG = LS ? ojGradeGaps(LS, S.game._evj || null, d, mine) : null;
    const G = graded ? hpfGrade(R.ev, R.b, d, mine) : LG;
    S._hpfG = G;
    E.src.hidden = !LG;
    if(LG && E.src.textContent!=='From Lichess\u2019s analysis of this game') E.src.textContent = 'From Lichess\u2019s analysis of this game';
    hpfDrawQueens(d);
    // your other reviewed games (this one left out), a phase's average from 2 or more of them
    const O = job ? null : hpfOthers(hpfSeason(), S), avg = (k)=> O && O.cnt[k] >= 2 ? 'avg '+Math.round(O.avg[k]) : '';
    E.cells.forEach((b, k)=>{
      const reached = hpfReached(d, k), o = G ? G[k] : null;
      const num = !reached || (G && o.acc==null) ? '\u2013' : G ? Math.round(o.acc)+'%' : (job ? '\u2026' : '\u2013');
      const word = !reached ? 'Not reached' : G ? (o.acc==null ? (o.gap ? 'Not enough of Lichess\u2019s analysis' : 'No moves of yours') : hpfWord(o.acc)) : (job ? 'Grading\u2026' : 'Not graded');
      const marks = G && reached && o.acc!=null ? hpfMarksText(o.marks) : '', av = avg(k), sub = [marks, av].filter(Boolean).join(' \u00b7 ');
      b.querySelector('.hpf-ph-num').textContent = num;
      b.querySelector('.hpf-ph-word').textContent = word;
      b.querySelector('.hpf-ph-marks').textContent = marks;
      b.querySelector('.hpf-ph-avg').textContent = av;
      b.title = sub;
      b.disabled = !reached;
      b.setAttribute('aria-label', HPF_NAMES[k]+': '+(num!=='\u2013' && num!=='\u2026' ? 'your accuracy '+num+', ' : '')+word+(sub ? ', '+sub.replace('avg ', 'your average over your other analyzed games ') : '')+(reached ? '. Go to where it begins' : ''));
    });
    hpfRenderMarks(S, d, R, graded, mine);
    // the queen trade, when it brought the endgame sooner
    let qt = '';
    if(d.q >= 0 && d.q <= d.N){
      const at = d.q > 0 ? hvNodeLabel(S.main[d.q-1]) : 'the start';
      const sooner = d.end >= 0 && (d.plain < 0 || d.end < d.plain);
      const by = sooner && d.plain >= 0 ? Math.ceil(d.plain / 2) - Math.ceil(d.end / 2) : 0;
      qt = 'Queens off at '+at+(sooner ? ': endgame '+(by > 0 ? by+' move'+(by===1 ? '' : 's')+' sooner' : 'sooner') : '');
    }
    E.queens.textContent = qt;
    E.queens.hidden = !qt;
    // Analyze game (the review pane's own button, here too); when the engine can't run, why
    const goHad = document.activeElement===E.go;
    E.go.hidden = !!(graded || job || !S.std || (LG && LG.some((o, k)=> o.acc!=null && hpfReached(d, k))));
    const noEng = !graded && !job && (hve.state==='failed' || hrNotice==='engine');
    const goTxt = noEng ? (hve.state==='failed' && hve.failWhy==='slow' ? 'The engine didn\u2019t finish downloading, so the phases aren\u2019t graded. Try again'
      : 'Grading the phases needs the engine, which isn\u2019t available here. Try again') : 'Analyze game to grade each phase';
    if(E.go.textContent!==goTxt) E.go.textContent = goTxt;
    if(goHad && E.go.hidden){
      // the keys stay in the card (the review pane's Cancel may be in a tab that isn't shown)
      const to = E.cells.find(b=> !b.disabled);
      if(to) try{ to.focus({ preventScroll:true }); }catch(e){}
    }
    hpfRenderSeason(job, O);
    hpfRenderMarker();
  }
  // Your inaccuracies, mistakes and blunders where you played them, built again only when they
  // change (or the field's width does). Discs keep a disc's width apart, on two rows; one with no
  // room left joins the nearest disc, which then shows the worst of them and how many.
  let hpfFieldW = 0;
  function hpfRenderMarks(S, d, R, graded, mine){
    const E = hpfEl, fw = E.field.clientWidth || 300;
    const sig = graded ? (R.at || 0)+'|'+d.N+'|'+mine+'|'+R.b.join(',')+'|'+Math.round(fw / 10) : '';
    hpfFieldW = Math.round(fw / 10);
    if(E.marks.dataset.sig===sig) return;
    const fa = document.activeElement, fPly = fa && E.marks.contains(fa) ? fa.dataset.ply : null;
    E.marks.dataset.sig = sig;
    E.marks.textContent = '';
    if(!graded) return;
    const gap = 26 / fw * 100, rows = [[], []], all = [];
    for(let p=1; p<=d.N; p++){
      const id = R.b[p-1];
      if((p % 2 ? 'w' : 'b')!==mine || HPF_MARK_IDS.indexOf(id) < 0) continue;
      const x = (10 + hpfYard(d, p-1)) / 120 * 100;
      const r = rows.findIndex(row=> row.every(v=> Math.abs(v.x - x) > gap));
      if(r >= 0){ const ent = { x, r, plies:[p], ids:[id] }; rows[r].push(ent); all.push(ent); continue; }
      const near = all.reduce((m, v)=> !m || Math.abs(v.x - x) < Math.abs(m.x - x) ? v : m, null);
      near.plies.push(p); near.ids.push(id);
    }
    all.forEach(ent=>{
      const worst = ent.ids.reduce((w, id)=> HPF_MARK_IDS.indexOf(id) > HPF_MARK_IDS.indexOf(w) ? id : w, ent.ids[0]), badge = HR_BY_ID[worst];
      const labs = ent.plies.map((p, i)=> HR_BY_ID[ent.ids[i]].label+': '+hvNodeLabel(S.main[p-1])+' ('+HPF_NAMES[hpfPhaseOf(d, p-1)].toLowerCase()+')');
      const m = hvEl('button', 'hpf-mark hpf-mark-'+worst, badge.symbol);
      m.type = 'button';
      m.dataset.ply = String(ent.plies[0]);
      m.dataset.row = String(ent.r);
      if(ent.plies.length > 1){ m.appendChild(hvEl('span', 'hpf-mark-n', String(ent.plies.length))); m.dataset.n = String(ent.plies.length); }
      m.style.left = ent.x+'%';
      m.style.backgroundColor = badge.color;
      m.title = labs.join('\n');
      m.setAttribute('aria-label', labs.join('; ')+(ent.plies.length > 1 ? '. Go to the first' : '. Go to this move'));
      m.addEventListener('click', (e)=>{ e.stopPropagation(); hvGoto(ent.plies[0]); hvRevealBoard(); });
      E.marks.appendChild(m);
    });
    if(fPly){ const back = E.marks.querySelector('.hpf-mark[data-ply="'+fPly+'"]'); if(back) try{ back.focus({ preventScroll:true }); }catch(e){} }
  }
  // the move shown; on a side line, the game's move it branches from (as the review graph)
  function hpfRenderMarker(){
    const S = HV_STATE, E = hpfEl;
    if(!hctShown('phase') || !hpfOn(S) || !S._hpf || E.card.hidden) return;
    const base = hvBranchBase(S.cur) || S.root;
    const d = S._hpf, pos = Math.min(d.N, base.ply || 0), k = hpfPhaseOf(d, pos);
    hpfDrawMarker(10 + hpfYard(d, pos));
    hpfDrawMini(S, d, pos, k);
    // the phase you're in (and your accuracy in it, once graded); the move in the title
    const G = S._hpfG, acc = G && G[k] && G[k].acc!=null ? Math.round(G[k].acc)+'%' : '';
    const txt = (k===2 ? 'Endgame, red zone' : HPF_NAMES[k])+(acc ? ' \u00b7 '+acc : ''), key = txt+'|'+hvNodeLabel(S.cur);
    if(E.now.dataset.k!==key){
      E.now.dataset.k = key;
      E.now.textContent = '';
      const dot = hvEl('span', 'hpf-dot');
      dot.style.background = HPF_ZONE[k];
      dot.setAttribute('aria-hidden', 'true');
      E.now.appendChild(dot);
      E.now.appendChild(document.createTextNode(txt));
      E.now.title = hvNodeLabel(S.cur)+' \u00b7 '+txt;
    }
    E.cells.forEach((b, i)=>{ if(i===k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  }
  // ---- your reviewed games: each phase's accuracy, game by game ----
  // (the reviews whose games are loaded here; read a few at a time)
  function hpfGameGrades(g, e){
    const id = String(g.id);
    let c = HPF_GAMES.get(id);
    if(!c || c.h!==e.h){
      if(!ghIsStd(g) || g.initialFen) return null;
      const toks = String(g.moves || '').trim() ? String(g.moves).trim().split(/\s+/) : [];
      if(toks.length!==e.n) return null;
      const built = hvBuildPlyStates(toks, hvStartState(g));
      if(built.sanMoves.length!==e.n || gnFnv(built.sanMoves.join(' '))!==e.h) return null;
      c = { h:e.h, d:hpfDivide(built.plyStates) };
      HPF_GAMES.set(id, c);
    }
    const u = ghMe(), me = g._me || (u ? ghMyColor(g, u) : null);       // whose side: only once Game History knows your name
    return me ? hpfGrade(e.e.split(',').map(hrDecScore), null, c.d, me.charAt(0)) : null;
  }
  // { per: Map(game id -> [opening, middlegame, endgame accuracy or null]) } once read; null meanwhile
  function hpfSeason(){
    const st = hrReadStore().g, games = new Map();
    try{ ghBaseList('all').forEach(g=>{ if(g && g.id!=null) games.set(String(g.id), g); }); }catch(e){}
    const todo = Object.keys(st).filter(id=> games.has(id));
    // and the games you had Lichess analyze (no review here), from its evals (oj*)
    games.forEach((g, id)=>{ if(!st[id] && Array.isArray(g._ev) && EG.has(id)) todo.push(id); });
    const key = todo.map(id=> id+':'+(st[id] ? st[id].at : 'li')).sort().join(',');
    if(key===hpfSeasonKey) return hpfSeasonRes;
    hpfSeasonKey = key;
    hpfSeasonRes = null;
    clearTimeout(hpfSeasonT);
    const per = new Map();
    let i = 0;
    const step = ()=>{
      hpfSeasonT = 0;
      if(hpfSeasonKey!==key) return;
      const t0 = performance.now();
      while(i < todo.length && performance.now() - t0 < 10){
        const id = todo[i++];
        let r = null;
        try{ r = st[id] ? hpfGameGrades(games.get(id), st[id]) : ojLiGrades(games.get(id)); }catch(e){ r = null; }
        if(r && r.some(o=> o.acc!=null)) per.set(id, r.map(o=> o.acc));
      }
      if(i < todo.length){ hpfSeasonT = setTimeout(step, 16); return; }
      hpfSeasonRes = { per };
      hpfRender();
    };
    hpfSeasonT = setTimeout(step, 0);
    return null;
  }
  // the other games: { games, avg, cnt } (the game shown is never compared with itself)
  function hpfOthers(SE, S){
    if(!SE) return null;
    const cur = S && S.game && S.game.id!=null ? String(S.game.id) : '', vals = [[], [], []];
    let n = 0;
    SE.per.forEach((a, id)=>{ if(id===cur) return; n++; a.forEach((x, k)=>{ if(x!=null) vals[k].push(x); }); });
    return { games:n, avg:vals.map(v=> v.length ? v.reduce((s, x)=> s + x, 0) / v.length : null), cnt:vals.map(v=> v.length) };
  }
  function hpfRenderSeason(job, O){
    const S = HV_STATE, E = hpfEl.season;
    if(!hpfOn(S)) return;
    let lead = '', rest = '', work = '';
    if(job) rest = 'Grading each phase as the review runs\u2026';
    else if(!O) rest = 'Comparing with your other reviewed games\u2026';
    else if(O.games){
      // the averages are on the rows; here, the phase to work on (2 or more games in it, 3 points apart)
      const has = [0, 1, 2].filter(k=> O.cnt[k] >= 2);
      if(has.length >= 2){
        lead = 'Your '+O.games+' other game'+(O.games===1 ? '' : 's')+': ';
        const lo = has.reduce((m, k)=> O.avg[k] < O.avg[m] ? k : m, has[0]), hi = has.reduce((m, k)=> O.avg[k] > O.avg[m] ? k : m, has[0]);
        if(O.avg[hi] - O.avg[lo] >= 3) work = HPF_NAMES[lo].toLowerCase();
        else rest = 'even across the phases';
      } else rest = 'Review more of your games to compare the phases ('+O.games+' other so far).';
    }
    const sig = lead+'|'+rest+'|'+work;
    if(E.dataset.sig===sig) return;
    E.dataset.sig = sig;
    E.textContent = '';
    if(lead) E.appendChild(document.createTextNode(lead));
    E.appendChild(document.createTextNode(rest));
    if(work){ E.appendChild(document.createTextNode('work on the ')); E.appendChild(hvEl('b', '', work)); }
    E.hidden = !(lead || rest);
  }
  hpfEl.go.addEventListener('click', ()=> hrStart());
  // The small strip, the folded card's: the zones (the one you're in at full colour, the others faded), the
  // evaluation for you once graded (up is good for you, the middle even), the move shown.
  function hpfWinPct(score, mine){
    const cp = hrMoverScore(score, 'w') * (mine==='w' ? 1 : -1);      // a mate counts as 1000, as in the review
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);       // Lichess's winning chances
  }
  function hpfDrawMini(S, d, pos, k){
    const svg = hpfEl.mini;
    if(!hvPrefs.fold.head) return;              // the folded card's: drawn when it folds (hvApplyFold)
    while(svg.firstChild) svg.removeChild(svg.firstChild);
    const H = 12, fade = (z)=> z===k ? 1 : 0.4;
    hpfSvg('rect', { x:0, y:0, width:120, height:H, fill:'#ffffff' }, svg);       // the faded zones light tints on every skin
    hpfSvg('rect', { x:0, y:0, width:10, height:H, fill:HPF_ZONE[0], 'fill-opacity':fade(0) }, svg);
    hpfSvg('rect', { x:110, y:0, width:10, height:H, fill:HPF_ZONE[2], 'fill-opacity':fade(2) }, svg);
    [[10, 45], [45, 90], [90, 110]].forEach(([x1, x2], z)=> hpfSvg('rect', { x:x1, y:0, width:x2 - x1, height:H, fill:HPF_ZONE[z], 'fill-opacity':fade(z) }, svg));
    const R = S.review;
    if(hpfGraded(S)){
      const mine = hpfMine(S), pts = [];
      for(let p=0; p<=d.N; p++) pts.push((10 + hpfYard(d, p)).toFixed(2)+','+(H/2 - (hpfWinPct(R.ev[p], mine) - 50) / 50 * (H/2 - 1)).toFixed(2));
      hpfSvg('line', { x1:0, y1:H/2, x2:120, y2:H/2, stroke:'#ffffff', 'stroke-opacity':0.55, 'stroke-width':1, 'stroke-dasharray':'2 2', 'vector-effect':'non-scaling-stroke' }, svg);
      hpfSvg('polyline', { points:pts.join(' '), fill:'none', stroke:'#141815', 'stroke-width':1.6, 'stroke-linejoin':'round', 'vector-effect':'non-scaling-stroke' }, svg);
    }
    const x = 10 + hpfYard(d, pos);
    hpfSvg('line', { x1:x, y1:0, x2:x, y2:H, stroke:'#ffffff', 'stroke-width':4, 'vector-effect':'non-scaling-stroke' }, svg);
    hpfSvg('line', { x1:x, y1:0, x2:x, y2:H, stroke:'#141815', 'stroke-width':2, 'vector-effect':'non-scaling-stroke' }, svg);
  }
  // a new width spaces the discs again
  try{
    let raf = 0;
    new ResizeObserver(()=>{
      if(raf) return;
      raf = requestAnimationFrame(()=>{ raf = 0; if(!hpfEl.card.hidden && hpfEl.field.clientWidth && Math.round(hpfEl.field.clientWidth / 10)!==hpfFieldW) hpfRender(); });
    }).observe(hpfEl.field);
  }catch(e){}
  hvOnGame(()=>{ hpfEl.marks.dataset.sig = '-'; hpfEl.now.dataset.k = ''; hpfRender(); });
  hvOnNode(()=> hpfRenderMarker());

