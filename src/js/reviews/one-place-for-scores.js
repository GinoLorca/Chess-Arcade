  /* ================= A GAME'S SCORES, ONE PLACE (gev*, 2026-11-25) =================
     For the cards. A game's scores come from ONE source, the most trusted it has: your own review (Chess Arcade's, of these very
     moves), else Lichess's analysis, else the quick scores (qk*). Never mixed within a game. Reads only: no engine, no
     requests, nothing is stored. Kept per game and dropped when the review, the analysis or the quick scores change.
     Quick scores carry quick:true. They are for shares over many games: never name one of their moves as a mistake, and
     gevMove gives null for them. (spec: ~/found-work/spec.md) */
  var GEV_C = new Map(), GEV_NONE = -32768, GEV_MATE = 30000;
  // a score as a number (White's side): centipawns held to +-20000; a mate in n: +-(30000 - n); none: GEV_NONE
  function gevNum(s){ return !s ? GEV_NONE : s.type==='mate' ? (s.value < 0 ? -1 : 1) * (GEV_MATE - Math.min(999, Math.abs(Math.round(s.value)))) : Math.max(-20000, Math.min(20000, Math.round(s.value))); }
  function gevObj(v){ return v===GEV_NONE || v==null ? null : v > 20000 ? { type:'mate', value:GEV_MATE - v } : v < -20000 ? { type:'mate', value:-(GEV_MATE + v) } : { type:'cp', value:v }; }
  function gevText(t){
    const s = new Int16Array(t.length);
    for(let i = 0; i < t.length; i++){ const c = t[i]; s[i] = c.charCodeAt(0)===77 ? gevNum({ type:'mate', value:Number(c.slice(1)) }) : Math.max(-20000, Math.min(20000, Number(c) || 0)); }
    return s;
  }
  // { id, h, n, src:'review'|'lichess'|'quick', quick, d: depth | null, nd: nodes | null, at, from, s: Int16Array(n + 1), known, bm, bg, bl
  // (the review's own best moves, gaps, lines), ab (what "Add best moves to older reviews" added: hrd*), abm, abg (its best moves, gaps) } or null
  function gevOf(g){
    if(!g || g.id==null) return null;
    const id = String(g.id), re = ojRevs()[id] || null, L = HRS_ID.get(id) || null, mem = HR_MEM.get(id) || null, li = Array.isArray(g._ev) ? g._ev : null, q = QK_DB.get(id) || null;
    if(!re && !L && !mem && !li && !q) return null;
    const c = GEV_C.get(id), bt = re ? re.bm : undefined, bl = re ? re.bl : undefined, ab = re ? re.ab : undefined;
    if(c && c.mv===g.moves && c.st===g.status && c.re===re && c.bt===bt && c.bl===bl && c.ab===ab && c.L===L && c.mem===mem && c.li===li && c.q===q) return c.E;
    const E = gevMake(g, id, re, mem, li, q);
    if(GEV_C.size > 6000) GEV_C.clear();
    GEV_C.set(id, { mv:g.moves, st:g.status, re, bt, bl, ab, L, mem, li, q, E });
    return E;
  }
  function gevMake(g, id, re, mem, li, q){
    const x = hraSigOf(g), n = x.n, h = x.h;
    if(!n) return null;
    const out = (src, s, o)=>{ let k = 0; for(let i = 0; i <= n; i++) if(s[i]!==GEV_NONE) k++; return Object.assign({ id, h, n, src, quick:src==='quick', d:null, nd:null, at:0, from:'', s, known:k, bm:'', bg:'', bl:'', ab:'', abm:'', abg:'', b:'' }, o); };
    let e = re && re.n===n && re.h===h && typeof re.e==='string' ? re : null;
    if(!e && hrsOn()){ const a = HRS.get(id+'.'+h); if(a && a.n===n) e = a; }
    if(e){ const t = e.e.split(','); if(t.length===n + 1){          // (what "Add best moves" added, hrd*: kept apart as ab / abm / abg, never read as the review's own)
      const A = hrdOf(e.ab, n);
      return out('review', gevText(t), { d:e.d, at:e.at, from:e.from || '', bm:e.bm || '', bg:e.bm && hrgOk(e.bg, n) ? e.bg : '', bl:e.bm && hrlOk(e.bl, n, e.bm) ? e.bl : '',
        ab:A ? e.ab : '', abm:A ? A.bm : '', abg:A ? A.bg : '', b:e.b || '' }); } }
    if(mem && mem.sig===h && mem.n===n && mem.review && Array.isArray(mem.review.ev) && mem.review.ev.length===n + 1){          // this session's, not kept (no room)
      const R = mem.review;
      return out('review', Int16Array.from(R.ev, gevNum), { d:R.d, at:R.at, bm:hrbEnc(R.best, n), bg:hrgOk(R.gaps, n) ? R.gaps : '', bl:hrlOk(R.lines, n, hrbEnc(R.best, n)) ? R.lines : '', b:(R.b || []).map(z=> (HR_BY_ID[z] || { code:'.' }).code).join('') });
    }
    if(li){ const A = ojLiSeries(g, n); if(A) return out('lichess', Int16Array.from(A, gevNum), {}); }
    if(q && q.h===h && q.n===n){
      const s = new Int16Array(n + 1);
      for(let i = 0; i <= n; i++) s[i] = gevNum(qkScore(q.s.charCodeAt(i)));
      return out('quick', s, { nd:q.nd, at:q.at });
    }
    return null;
  }
  // the score at position p (0 = the start, n = the last): { s: { type, value } White's side, src, quick, d, nd } or null
  function gevAt(g, p){
    const E = gevOf(g), s = E && p >= 0 && p <= E.n ? gevObj(E.s[p]) : null;
    return s ? { s, src:E.src, quick:E.quick, d:E.d, nd:E.nd } : null;
  }
  // a score number from `me`'s side ('w' | 'b') in centipawns, held to +-1500, a mate +-1500; null when there is none
  function gevCp(v, me){
    if(v===GEV_NONE || v==null) return null;
    const c = Math.max(-1500, Math.min(1500, v));
    return me==='b' ? -c : c;
  }
  // `me`'s winning chances there, 0..100 (Lichess's curve, held to +-10.00: Accuracy by piece's); null when there is none
  function gevWin(v, me){ const c = gevCp(v, me); return c==null ? null : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, c)))) - 1); }
  // the engine's best move at position p (UCI), from a review that kept them; '' when it isn't known (or the game is over there).
  // added: also those "Add best moves to older reviews" added (abm: a run of its own, and only where its scores agree)
  function gevBest(g, p, added){
    const E = gevOf(g), bm = E ? E.bm || (added ? E.abm : '') : '';
    if(!bm || !(p >= 0 && p <= E.n)) return '';
    if(E.best===undefined) E.best = hrbDec(bm, E.n);
    return (E.best && E.best[p]) || '';
  }
  // how far the second and third moves there were behind the best, in points of winning chances: { two, three, one } (at least
  // 0, 5, 10, 15, 20, 30 or 50; one: the only legal move), from a review that kept them; null when it isn't known
  function gevGap(g, p, added){ const E = gevOf(g), bg = E ? E.bg || (added ? E.abg : '') : ''; return bg && p >= 0 && p <= E.n ? hrgRead(bg.charAt(p)) : null; }
  // (hrl*, 2026-11-30) whether the game's review kept the engine's lines where a move cost 5 points or more (a review since 2026-11-30,
  // or one Settings' "Add best moves to older reviews" has done). True and no line at a position: the move from it didn't cost 5
  // points, the game wasn't open (the best move's score past +-4.00, or a mate), the move was the best one, or (an older review done
  // afterwards) that run neither gave the review's own score there nor found the move costly itself. Read gevMove for the points,
  // these for what the engine saw
  function gevHasLines(g){ const E = gevOf(g); return !!(E && (E.bl || E.ab)); }
  // where the lines came from: 'review' (the review's own search), 'added' (added later by "Add best moves to older reviews": a run
  // of its own at the review's depth, so its best moves can be other near-equal moves than the review's search would have shown;
  // they're read with gevBest(g, p, true) only), 'added-lines' (the review's own best moves, the lines added later where that run's
  // best move was the same), '' (none kept)
  function gevLineSrc(g){ const E = gevOf(g); return !E ? '' : E.bl ? 'review' : E.ab ? (E.bm ? 'added-lines' : 'added') : ''; }
  // the lines a review keeps: { m: hrlBody's Map, best: the best moves they go with (UCI) }, or null (the review's own, else added)
  function gevLines(E){
    if(E.lines===undefined){
      const own = E.bl ? hrlDec(E.bl, E.n, E.bm) : null, A = own ? null : E.ab ? hrdDec(E.ab, E.n) : null;
      E.lines = own ? { m:own, best:hrbDec(E.bm, E.n) } : A ? { m:A.m, best:hrbDec(A.bm, E.n) } : null;
    }
    return E.lines;
  }
  // the engine's line from position p (UCI, up to 10 plies, its first the best move it was made with: gevBest's, or for lines
  // "added" gevBest(g, p, true)'s), kept at the position before such a move and at the one after it (the reply: what the move
  // allowed); null where none was kept. Not checked for legality (as gevBest)
  function gevLine(g, p){
    const E = gevOf(g);
    if(!E || !(p >= 0 && p <= E.n)) return null;
    const M = gevLines(E), x = M && M.m.get(p), b = x && M.best ? M.best[p] || '' : '';
    return x && b ? [b].concat(x.pv) : null;
  }
  // the engine's second move at position p (MultiPV 2), kept at the position before such a move: { move: its first move (UCI), s: its
  // score (White's side, the app's { type, value }), best: the top line's score in that same search (the review's own score; for lines
  // added later, that run's), pts: how many points of winning chances the second is behind it (the mover's, Lichess's curve, >= 0) };
  // null where none was kept (or there was one legal move)
  function gevSecond(g, p){
    const E = gevOf(g);
    if(!E || !(p >= 0 && p <= E.n) || E.s[p]===GEV_NONE) return null;
    const M = gevLines(E), x = M && M.m.get(p), mv = gevTurn(g, p);
    if(!x || !x.two) return null;
    const top = x.best || gevObj(E.s[p]), a = gevWin(gevNum(top), mv), b = gevWin(gevNum(x.two.s), mv);
    return { move:x.two.u, s:x.two.s, best:top, pts:a==null || b==null ? null : Math.max(0, a - b) };
  }
  // who is to move at position p ('w' | 'b')
  function gevTurn(g, p){ const bf = !ghIsStd(g) && (/ b /.test(String(g.initialFen || '')) || !!g._bf); return (p % 2===0)!==bf ? 'w' : 'b'; }
  // what one move did (ply 1..n), from a review or Lichess's analysis only: null for quick scores, or where a score is missing
  function gevMove(g, ply){
    const E = gevOf(g);
    if(!E || E.quick || !(ply >= 1 && ply <= E.n) || E.s[ply - 1]===GEV_NONE || E.s[ply]===GEV_NONE) return null;
    const mover = gevTurn(g, ply - 1), a = gevObj(E.s[ply - 1]), b = gevObj(E.s[ply]);
    return { ply, mover, before:a, after:b, pts:Math.max(0, gevWin(E.s[ply - 1], mover) - gevWin(E.s[ply], mover)),
      cp:Math.max(0, hrMoverScore(a, mover) - hrMoverScore(b, mover)), badge:E.b && HR_BY_CODE[E.b.charAt(ply - 1)] ? HR_BY_CODE[E.b.charAt(ply - 1)].id : '', best:gevBest(g, ply - 1), src:E.src };
  }
  // where `me` stood better by x centipawns or more over two positions in a row (150: better, 300: clearly): every stretch,
  // [{ from, to, held, hold }] (positions; held: a pair of them starts on me's turn, so me moved and stayed better; hold: the
  // last such position (the score held after me's move from it), -1 when there is none). null: no scores
  function gevStand(g, me, x){
    const E = gevOf(g);
    if(!E) return null;
    const out = [], bar = x || 150, odd = gevTurn(g, 0)===me ? 0 : 1;          // me is to move at the even positions, or the odd ones
    for(let p = 0; p <= E.n; p++){
      const c = gevCp(E.s[p], me);
      if(c==null || c < bar) continue;
      let q = p;
      for(let d; q < E.n && (d = gevCp(E.s[q + 1], me))!=null && d >= bar; ) q++;
      if(q > p){ const h = (q - 1) % 2===odd ? q - 1 : q - 2; out.push({ from:p, to:q, held:h >= p, hold:h >= p ? h : -1 }); }
      p = q;
    }
    return out;
  }
  function gevStood(g, me, x){ const L = gevStand(g, me, x); return L && L.length ? L[0] : null; }
  // where a phase begins by the phase bar ('m' the middlegame, 'e' the endgame), and the score there: { p, s, cp (me's side),
  // src, quick } (s, cp null: no score there); null: the game never gets there (or its moves can't be read to the end, or the pass never
  // reads it: a bot's, a variant's); undefined: not read yet (the endgames pass)
  function gevPhase(g, me, k){
    const x = EG.get(g.id);
    if(!x) return rpCounted(g) ? undefined : null;
    if(!x.all || x.n!==hraSigOf(g).n) return null;
    const p = k==='m' ? x.m : x.s;
    if(!(p >= 0)) return null;
    const a = gevAt(g, p);
    return a ? { p, s:a.s, cp:gevCp(gevNum(a.s), me), src:a.src, quick:a.quick } : { p, s:null, cp:null, src:'', quick:false };
  }
  function gevEndgame(g, me){ return gevPhase(g, me, 'e'); }
  // games by source: { all, review, lichess, quick, none }
  function gevCounts(list){
    const o = { all:0, review:0, lichess:0, quick:0, none:0 };
    list.forEach(x=>{ const E = gevOf(x && x.g ? x.g : x); o.all++; o[E ? E.src : 'none']++; });
    return o;
  }
  // for a card's signature: moves when any of these may have changed (quick scores at most every 30 s); and a call when they did
  function gevVer(){ return OJ_VER+'.'+HRS_VER+'.'+QK_VER; }
  function gevOnNews(f){ QK_LS.add(f); return ()=> QK_LS.delete(f); }
  // the quick scores are read from the device the first time a card asks (gevOnNews calls when they're in); true when they are
  function gevReady(){
    if(!QK_OK || !hrsOn() || (hraClass()==='phone' && !qsHas())) return true;          // none here (a phone: until a sync read brought some, qs*)
    if(!QK_LOADED) qkLoad();
    return QK_LOADED;
  }

  // ---- the review pane ----
  const HR_SVG_NS = 'http://www.w3.org/2000/svg';
  const hrUI = (function(){
    const pane = document.getElementById('hv-pane-review');
    const wrap = hvEl('div', 'hr-wrap');
    const start = hvEl('div', 'hr-start');
    const auto = hvEl('p', 'hr-msg'); auto.id = 'hr-auto'; auto.hidden = true;      // under way in the background (hra*)
    const go = hvEl('button', 'btn btn-primary hr-go', 'Analyze game');
    go.type = 'button'; go.id = 'hr-analyze';
    const lead = hvEl('p', 'hr-lead', 'Stockfish checks every move at depth 15. It takes a few minutes; you can keep looking around meanwhile.');
    const msg = hvEl('p', 'hr-msg'); msg.id = 'hr-msg';
    const gone = hvEl('div', 'hr-msg hr-gone'); gone.id = 'hr-gone'; gone.hidden = true;          // just cleared (hrClear): Undo for a few seconds
    const goneT = hvEl('span', ''), undo = hvEl('button', 'hr-link', 'Undo'); undo.type = 'button'; undo.id = 'hr-undo';
    gone.append(goneT, undo);
    start.append(gone, auto, go, lead, msg);
    const run = hvEl('div', 'hr-run'); run.id = 'hr-run';
    const prog = hvEl('div', 'hr-prog');
    prog.setAttribute('role', 'progressbar'); prog.setAttribute('aria-label', 'Game review progress'); prog.setAttribute('aria-valuemin', '0');
    const fill = hvEl('span', 'hr-prog-fill');
    prog.appendChild(fill);
    const row = hvEl('div', 'hr-run-row');
    const ptext = hvEl('span', 'hr-prog-text'); ptext.id = 'hr-prog-text';
    const cancel = hvEl('button', 'btn btn-ghost hr-cancel', 'Cancel');
    cancel.type = 'button'; cancel.id = 'hr-cancel';
    row.append(ptext, cancel);
    run.append(prog, row);
    const acc = hvEl('div', 'hr-acc'); acc.id = 'hr-acc';
    const gwrap = hvEl('div', 'hr-graph-wrap');
    const svg = document.createElementNS(HR_SVG_NS, 'svg');
    svg.setAttribute('id', 'hr-graph');
    svg.setAttribute('class', 'hr-graph');
    svg.setAttribute('role', 'slider');
    svg.setAttribute('tabindex', '0');
    svg.setAttribute('aria-label', 'Evaluation graph: pick a move');
    svg.setAttribute('aria-valuemin', '0');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('focusable', 'true');
    gwrap.appendChild(svg);
    const counts = hvEl('table', 'hr-counts'); counts.id = 'hr-counts';
    const foot = hvEl('div', 'hr-foot'); foot.id = 'hr-foot';
    const ftext = hvEl('span', 'hr-foot-text'); ftext.id = 'hr-foot-text';
    const again = hvEl('button', 'hr-link', 'Run again'); again.type = 'button'; again.id = 'hr-again';
    const clear = hvEl('button', 'hr-link', 'Clear analysis'); clear.type = 'button'; clear.id = 'hr-clear';
    clear.setAttribute('aria-expanded', 'false'); clear.setAttribute('aria-controls', 'hr-ask');
    const fbtns = hvEl('span', 'hr-foot-btns');
    fbtns.append(again, clear);
    foot.append(ftext, fbtns);
    // its question, in the card: Clear or Keep
    const ask = hvEl('div', 'hr-ask'); ask.id = 'hr-ask'; ask.hidden = true;
    ask.setAttribute('role', 'group'); ask.setAttribute('aria-labelledby', 'hr-ask-text');
    const askT = hvEl('p', ''); askT.id = 'hr-ask-text';
    const own = hvEl('label', 'hr-own'), ownC = document.createElement('input'), ownT = hvEl('span', '');
    ownC.type = 'checkbox'; ownC.id = 'hr-ask-own';
    own.append(ownC, ownT);
    const askRow = hvEl('div', 'hr-ask-row'), yes = hvEl('button', 'btn btn-primary hr-go', 'Clear'), no = hvEl('button', 'btn btn-ghost', 'Keep');
    yes.type = no.type = 'button'; yes.id = 'hr-ask-yes'; no.id = 'hr-ask-no';
    askRow.append(yes, no);
    ask.append(askT, own, askRow);
    const cc = hvEl('div', 'hr-cc'); cc.id = 'hr-cc'; cc.hidden = true;      // chess.com's own accuracy (chesscom SPEC C.3)
    wrap.append(cc, start, run, acc, gwrap, counts, foot, ask);
    pane.textContent = '';
    pane.appendChild(wrap);
    go.addEventListener('click', ()=>{ hrStart(); });
    again.addEventListener('click', ()=>{ hrStart(); });
    clear.addEventListener('click', ()=> hrAskOpen(!hrAsk));
    yes.addEventListener('click', ()=>{ if(hrAsk && HV_STATE && hrAsk===hrAskKey(HV_STATE)) hrClear(!own.hidden && ownC.checked); });
    no.addEventListener('click', ()=> hrAskOpen(false));
    ask.addEventListener('keydown', (e)=>{ if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); hrAskOpen(false); } });
    undo.addEventListener('click', ()=> hrUndoClear());
    cancel.addEventListener('click', ()=> hrCancel());
    counts.addEventListener('click', (e)=>{
      const b = e.target.closest('.hr-count[data-id]');
      if(b && !b.disabled) hrJump(b.dataset.c, b.dataset.id);
    });
    return { pane, wrap, cc, start, auto, go, lead, msg, run, prog, fill, ptext, cancel, acc, gwrap, svg, counts, foot, ftext, again, clear, ask, askT, own, ownC, ownT, yes, no, gone, goneT, undo };
  })();
  function hrTopFirst(S){ return S.flipped ? ['white', 'black'] : ['black', 'white']; }
  function hrMoverOf(S, i){ return S.main[i].parent.state.turn==='w' ? 'white' : 'black'; }
  function hrLeft(job){
    const N = job.total, done = job.done + 1, run = done - (job.skip || 0);   // positions searched, the start included (run: in this run)
    if(!job.t0 || run < 5) return '';
    const per = (Date.now() - job.t0) / run, left = per * (N + 1 - done);
    if(left < 60000) return 'less than a minute left';
    return 'about '+Math.max(1, Math.round(left / 60000))+' min left';
  }
