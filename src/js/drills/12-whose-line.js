  /* ================= DRILL 12: WHOSE LINE IS IT ANYWAY? ================= */
  /* Chess Viz's "Who's Guarding Whom", rebuilt. The board is a photo of the
     start position and never moves; each round a move is called ("Bb5") and
     you mark who guards whom in the position in your head -- the start
     squares with every called move applied. Every guard is the app's own
     attacksSquare on that imagined position (wlGuards), and Check wants the
     exact set: nothing missing, nothing extra.

     A fixed line is built whole at Start (wlMakeLine), so Restart replays it
     exactly and nothing is computed mid-line; Endless grows one move at a
     time (wlExtend), which always finds one. The board takes no input and
     has no annotation layer (so none of wireAnnotations' capture-click
     clearing or the arrow profiles): Peek, held, and the truth view after a
     Reveal are the only times it shows anything but the photo, and its
     arrows are drawn with noProfile so a profile never recolors them. */
  /* WL-GEN-BEGIN -- Drill 12 line generator and guard rules. Pure and offline:
     it only uses attacksSquare and randInt from the engine bits above, so
     scratchpad/wl/final/wl-test.js can lift this block out and test it in Node.
     A position is a map type -> square ({q:38, r:22, ...}); there is one piece
     of each type, all White, so a type is a permanent identity and "Bb5" is
     never ambiguous. A guard is the string 'a>b': piece a guards piece b. */
  const WL_ORDER = ['k','q','r','b','n','p'];          // sheet row/column order
  const WL_NAME = {k:'king', q:'queen', r:'rook', b:'bishop', n:'knight', p:'pawn'};
  const WL_BAND0 = {3:[1,2], 4:[1,3], 5:[2,3], 6:[2,4]};   // guards in the start position
  const WL_GMAX  = {3:3, 4:5, 5:6, 6:8};                   // guards in any later position
  function wlAlg(i){ return 'abcdefgh'[i%8] + (Math.floor(i/8)+1); }
  function wlTypesFor(n){
    if(n===3){ const s=['q','r','b','n']; s.splice(randInt(4),1); return s; }
    if(n===4) return ['q','r','b','n'];
    if(n===5) return ['q','r','b','n', Math.random()<0.5 ? 'k' : 'p'];
    return ['k','q','r','b','n','p'];
  }
  function wlSorted(types){ return WL_ORDER.filter(t=> types.indexOf(t)>=0); }
  function wlBoardOf(sq){
    const b = new Array(64).fill(null);
    for(const t in sq) b[sq[t]] = {color:'w', type:t};
    return b;
  }
  // Every guard in a position, on that position's own squares (the imagined
  // board): sliders stop at the first piece in the way, knights jump, the king
  // covers the 8 squares around it, a White pawn the two diagonally ahead.
  function wlGuards(sq){
    const b = wlBoardOf(sq), g = new Set();
    for(const a in sq) for(const t in sq){
      if(a!==t && attacksSquare(b, sq[a], b[sq[a]], sq[t])) g.add(a+'>'+t);
    }
    return g;
  }
  function wlSameSet(A, B){ if(A.size!==B.size) return false; for(const x of A) if(!B.has(x)) return false; return true; }
  // Does a slider of this type share a line with that square at all?
  function wlAligned(type, from, to){
    const dr = Math.floor(to/8)-Math.floor(from/8), dc = to%8-from%8;
    if(from===to) return false;
    const straight = (dr===0)!==(dc===0), diag = Math.abs(dr)===Math.abs(dc);
    if(type==='r') return straight;
    if(type==='b') return diag;
    if(type==='q') return straight || diag;
    return false;
  }
  // Squares strictly between two aligned squares; [] when not aligned.
  function wlBetween(from, to){
    const fr=Math.floor(from/8), fc=from%8, tr=Math.floor(to/8), tc=to%8;
    const dr=tr-fr, dc=tc-fc;
    if(!(dr===0 || dc===0 || Math.abs(dr)===Math.abs(dc)) || from===to) return [];
    const sr=Math.sign(dr), sc=Math.sign(dc), n=Math.max(Math.abs(dr),Math.abs(dc)), out=[];
    for(let i=1;i<n;i++) out.push((fr+sr*i)*8 + fc+sc*i);
    return out;
  }
  // The first piece standing between slider a and piece t, or -1.
  function wlBlocker(sq, a, t){
    if(!wlAligned(a, sq[a], sq[t])) return -1;
    const b = wlBoardOf(sq);
    const hit = wlBetween(sq[a], sq[t]).find(s=> b[s]);
    return hit===undefined ? -1 : hit;
  }
  function wlBlockedPairs(sq){
    const out = [];
    for(const a in sq){ if('qrb'.indexOf(a)<0) continue;
      for(const t in sq){ if(a!==t && wlBlocker(sq, a, t)>=0) out.push(a+'>'+t); } }
    return out;
  }
  // Quiet moves on the imagined board: no captures (everything is a friend),
  // no castling, a pawn pushes one (two from its 2nd rank) and never reaches
  // the 8th, so there are no promotions.
  function wlLegalMoves(sq){
    const b = wlBoardOf(sq), out = [];
    for(const t in sq){
      const from = sq[t];
      if(t==='p'){
        const r = Math.floor(from/8), one = from+8;
        if(r+1<=6 && !b[one]){
          out.push({t, from, to:one});
          if(r===1 && !b[one+8]) out.push({t, from, to:one+8});
        }
        continue;
      }
      for(let to=0; to<64; to++) if(!b[to] && attacksSquare(b, from, b[from], to)) out.push({t, from, to});
    }
    return out;
  }
  function wlSan(m){ return (m.t==='p' ? '' : m.t.toUpperCase()) + wlAlg(m.to); }
  function wlKey(sq){ return Object.keys(sq).sort().map(t=> t+sq[t]).join(','); }
  function wlDiff(A, B){
    const d = [];
    A.forEach(x=>{ if(!B.has(x)) d.push('-'+x); });
    B.forEach(x=>{ if(!A.has(x)) d.push('+'+x); });
    return d;
  }
  // Guards where the photo misleads: a guard running over a square the photo
  // still shows occupied (that piece has left), or a guard cut by a moved
  // piece the photo shows somewhere else. Returns the changed-edge strings.
  function wlPhotoLies(sq, photo){
    const out = new Set(), b = wlBoardOf(sq);
    const ghost = new Set(Object.keys(photo).filter(t=> photo[t]!==sq[t]).map(t=> photo[t]));
    const movedNow = new Set(Object.keys(sq).filter(t=> photo[t]!==sq[t]).map(t=> sq[t]));
    for(const a in sq){ if('qrb'.indexOf(a)<0) continue;
      for(const t in sq){
        if(a===t || !wlAligned(a, sq[a], sq[t])) continue;
        const path = wlBetween(sq[a], sq[t]);
        const open = attacksSquare(b, sq[a], b[sq[a]], sq[t]);
        if(open && path.some(s=> ghost.has(s))) out.add('+'+a+'>'+t);
        if(!open && path.some(s=> movedNow.has(s))) out.add('-'+a+'>'+t);
      } }
    return out;
  }
  function wlMakeStart(types){
    const [lo, hi] = WL_BAND0[types.length];
    for(let tries=0; tries<4000; tries++){
      const sq = {}, used = new Set();
      for(const t of types){
        let s;
        do{ s = randInt(64); const r = Math.floor(s/8); if(t==='p' && (r<1 || r>4)) s = -1; }
        while(s<0 || used.has(s));
        used.add(s); sq[t] = s;
      }
      const g = wlGuards(sq);
      if(g.size<lo || g.size>hi) continue;
      if(wlBlockedPairs(sq).length) continue;            // step 0 hides nothing
      const mob = {};
      wlLegalMoves(sq).forEach(m=>{ mob[m.t] = (mob[m.t]||0)+1; });
      if(types.some(t=> t==='p' ? !(mob.p>0) : (mob[t]||0)<3)) continue;
      let mutual = 0;
      g.forEach(x=>{ const [a,b] = x.split('>'); if(g.has(b+'>'+a)) mutual++; });
      if(mutual>4) continue;                              // at most 2 mutual pairs (each counted twice)
      return sq;
    }
    return null;
  }
  function wlNewGen(start){
    const st = { sq:Object.assign({}, start), photo:start, ans0:wlGuards(start),
      seen:new Set([wlKey(start)]), lastMovers:[], zeroUsed:0, lastEmptyK:null, lastDelta:-1, trail:{} };
    for(const t in start) st.trail[t] = [start[t]];
    return st;
  }
  // Score every legal quiet move for move number k, keep the hard rules (the
  // higher `relax`, the fewer of them), pick at random among the best three.
  function wlPickMove(st, k, len, relax){
    const sq = st.sq, n = Object.keys(sq).length, g = wlGuards(sq);
    const photoOcc = new Set(Object.values(st.photo));
    const target = k<=2 ? 1 : 2;
    const zeroCap = Math.max(1, Math.floor(len/8));
    const wantZero = relax<2 && k>=3 && st.lastDelta>0 && st.zeroUsed<zeroCap && Math.random()<0.12;
    const emptyOk = k>=3 && (st.lastEmptyK===null || k-st.lastEmptyK>=15);
    const cands = [];
    for(const m of wlLegalMoves(sq)){
      const nsq = Object.assign({}, sq, {[m.t]:m.to});
      const lm = st.lastMovers;
      if(relax<3 && st.seen.has(wlKey(nsq))) continue;                        // no repeats, so no undo
      if(relax<3 && lm.length>=2 && lm[lm.length-1]===m.t && lm[lm.length-2]===m.t) continue;
      if(relax<1 && (st.trail[m.t]||[]).slice(-3).indexOf(m.to)>=0) continue;  // no shuffling back
      const ng = wlGuards(nsq);
      if(relax<3 && ng.size>WL_GMAX[n]) continue;
      if(relax<2 && ng.size===0 && !emptyOk) continue;
      if(relax<1 && k>=2 && wlSameSet(ng, st.ans0)) continue;                 // never just the photo's answer
      const diff = wlDiff(g, ng);
      if(relax<2 && diff.length===0 && !wantZero) continue;
      if(relax<2 && diff.length>0 && wantZero) continue;
      const bystander = diff.filter(d=>{ const [a,b] = d.slice(1).split('>'); return a!==m.t && b!==m.t; });
      if(relax<2 && k<=2){                                                       // the gentle ramp
        if(diff.length>2 || bystander.length) continue;
        if(photoOcc.has(m.to) || wlBetween(m.from, m.to).some(s=> photoOcc.has(s))) continue;
      }
      const lies = wlPhotoLies(nsq, st.photo);
      const newLie = diff.some(d=> lies.has(d));
      let score = Math.random();
      if(relax<4){
        score -= Math.abs(Math.min(diff.length,4)-target)*0.8;
        if(k>=3 && bystander.length) score += 1.2;                               // discoveries and blocks
        if(k>=4 && newLie) score += 1.4;                                         // the photo misleads
        const last = lm.lastIndexOf(m.t);
        score += Math.min(last<0 ? 5 : lm.length-1-last, 4)*0.45;                // spread the moves around
        if(lm.filter(t=> t===m.t).length >= Math.ceil(len/n)+1) score -= 1.5;    // no piece hogs the line
      }
      cands.push({m, nsq, ng, diff, by:bystander.length>0, lie:newLie, score});
    }
    if(!cands.length){
      if(wantZero) return wlPickMove(Object.assign({}, st, {zeroUsed:99}), k, len, relax);
      return null;
    }
    cands.sort((a,b)=> b.score-a.score);
    return cands[randInt(Math.min(3, cands.length))];
  }
  function wlApply(line, c, relax){
    const st = line.gen, k = line.moves.length;
    st.sq = c.nsq; st.seen.add(wlKey(c.nsq)); st.lastMovers.push(c.m.t); st.trail[c.m.t].push(c.m.to);
    if(!c.diff.length) st.zeroUsed++;
    if(c.ng.size===0) st.lastEmptyK = k;
    st.lastDelta = c.diff.length;
    line.moves.push({t:c.m.t, from:c.m.from, to:c.m.to, san:wlSan(c.m)});
    line.pos.push(c.nsq);
    line.ans.push(c.ng);
    line.tags.push({by:c.by, lie:c.lie, zero:!c.diff.length, relax});
  }
  // Always returns a move: each rung of the ladder drops more rules, and the
  // last rung takes any legal move (a knight or slider always has one).
  function wlExtend(line){
    const k = line.moves.length;
    const len = line.endless ? Math.max(10, k+6) : line.len;
    for(let relax=0; relax<=4; relax++){
      const c = wlPickMove(line.gen, k, len, relax);
      if(c){ wlApply(line, c, relax); return true; }
    }
    return false;
  }
  function wlEmptyLine(n, len, endless){
    const types = wlSorted(wlTypesFor(n));
    const start = wlMakeStart(types);
    if(!start) return null;
    return { n, len, endless, types, pos:[start], moves:[null], ans:[wlGuards(start)], tags:[null], gen:wlNewGen(start) };
  }
  // A fixed line is built whole at Start (so Restart replays it exactly):
  // every move at relax 0, with at least one discovery/block (6+ moves) and
  // one photo-lie move (8+ moves). Endless lines grow with wlExtend.
  function wlMakeLine(n, len){
    if(len==='endless'){
      let L = null; while(!L) L = wlEmptyLine(n, 0, true);
      return L;
    }
    for(let attempt=1; attempt<=40; attempt++){
      const L = wlEmptyLine(n, len, false);
      if(!L) continue;
      let ok = true;
      for(let k=1; k<=len; k++){
        const c = wlPickMove(L.gen, k, len, 0);
        if(!c){ ok = false; break; }
        wlApply(L, c, 0);
      }
      if(!ok) continue;
      const by = L.tags.some(x=> x && x.by), lie = L.tags.some(x=> x && x.lie);
      if(len>=6 && !by) continue;
      if(len>=8 && !lie) continue;
      L.attempts = attempt;
      return L;
    }
    let L = null; while(!L) L = wlEmptyLine(n, len, false);
    while(L.moves.length<=len) wlExtend(L);
    L.attempts = 41;
    return L;
  }

  /* Reasons, shown on Reveal: one short clause per relation. */
  function wlOrd(n){ return n + (n===1 ? 'st' : n===2 ? 'nd' : n===3 ? 'rd' : 'th'); }
  function wlLineName(from, to){
    const fr=Math.floor(from/8), fc=from%8, tr=Math.floor(to/8), tc=to%8;
    if(fr===tr) return 'the '+wlOrd(fr+1)+' rank';
    if(fc===tc) return 'the '+'abcdefgh'[fc]+'-file';
    const sr=Math.sign(tr-fr), sc=Math.sign(tc-fc);
    let a=[fr,fc], b=[fr,fc];
    while(a[0]-sr>=0 && a[0]-sr<8 && a[1]-sc>=0 && a[1]-sc<8) a=[a[0]-sr, a[1]-sc];
    while(b[0]+sr>=0 && b[0]+sr<8 && b[1]+sc>=0 && b[1]+sc<8) b=[b[0]+sr, b[1]+sc];
    const A = wlAlg(a[0]*8+a[1]), B = wlAlg(b[0]*8+b[1]);
    return 'the '+(A<B ? A+'-'+B : B+'-'+A)+' diagonal';
  }
  function wlWhyGuards(sq, a, t){
    if(a==='n') return 'by a knight jump';
    if(a==='k') return 'from the next square';
    if(a==='p') return 'diagonally forward';
    return 'along '+wlLineName(sq[a], sq[t]);
  }
  function wlWhyNot(sq, a, t){
    const blk = wlBlocker(sq, a, t);
    if(blk>=0){
      const bt = Object.keys(sq).find(x=> sq[x]===blk);
      return 'the '+WL_NAME[bt]+' on '+wlAlg(blk)+' blocks '+wlLineName(sq[a], sq[t]);
    }
    if(a==='n') return "that's not a knight jump";
    if(a==='k') return 'the king only guards the squares next to it';
    if(a==='p'){
      const dr = Math.floor(sq[t]/8)-Math.floor(sq[a]/8), dc = sq[t]%8-sq[a]%8;
      return (dr===-1 && Math.abs(dc)===1) ? 'pawns guard forward, not backward'
                                           : 'a pawn guards only the two squares diagonally in front of it';
    }
    if(a==='r') return "they don't share a rank or file";
    if(a==='b') return "they don't share a diagonal";
    return 'they share no rank, file or diagonal';
  }
  // Up to `max` reasons, missed guards first: [{kind:'missed'|'wrong', text}]
  function wlReasons(sq, marked, ans, max){
    const out = [], the = t=> 'the '+WL_NAME[t]+' on '+wlAlg(sq[t]);
    const key = e=> e.split('>');
    [...ans].filter(e=> !marked.has(e)).sort().forEach(e=>{ const [a,t] = key(e);
      out.push({kind:'missed', text:'Missed: '+the(a)+' guards '+the(t)+' '+wlWhyGuards(sq, a, t)+'.'}); });
    [...marked].filter(e=> !ans.has(e)).sort().forEach(e=>{ const [a,t] = key(e);
      out.push({kind:'wrong', text:'Not a guard: '+the(a)+" doesn't reach "+the(t)+' \u2014 '+wlWhyNot(sq, a, t)+'.'}); });
    return out.slice(0, max||4);
  }
  /* WL-GEN-END */

  views['setup-wl'] = document.getElementById('view-setup-wl');
  views['play-wl'] = document.getElementById('view-play-wl');
  document.getElementById('card-wl').addEventListener('click', ()=> showView('setup-wl'));

  const settingsWL = { pieces:4, length:10, time:0 };   // length 6|10|15|'endless'; time 0 = untimed
  wireToggleRow('wl-pieces-row','pieces',settingsWL);
  wireToggleRow('wl-length-row','length',settingsWL);
  wireCustomClock('wl-time-row','wl-time-custom',settingsWL);

  const WL_LIVES = 3;
  // Pen colors of the truth view: a guard you found, one you missed, and a
  // claim that isn't a guard (dashed, over the arrows). The CSS block's
  // --wl-found / --wl-missed / --wl-wrong are the same three, for the sheet.
  const WL_ARROW = { found:'#2ecc71', missed:'#e8b339', wrong:'#e5534b' };
  const statsWL = { positions:0, clean:0, streak:0, best:0 };   // session only, reset on Start drill
  let lineWL = null, runWL = null, announceTimerWL = null, calloutTimerWL = null;

  const viewElWL = views['play-wl'];
  const boardElWL = document.getElementById('wl-board');
  const frameElWL = document.getElementById('wl-frame');
  const rankLabelsWL = document.getElementById('wl-rank-labels');
  const fileLabelsWL = document.getElementById('wl-file-labels');
  const announceElWL = document.getElementById('wl-announce');
  const announceTextElWL = document.getElementById('wl-announce-text');
  const hudModeWL = document.getElementById('wl-hud-mode');
  const callWL = document.getElementById('wl-call');
  const callGlyphWL = document.getElementById('wl-call-glyph');
  const callMoveWL = document.getElementById('wl-call-move');
  const callSayWL = document.getElementById('wl-call-say');
  const callNoteWL = document.getElementById('wl-call-note');
  const livesWL = document.getElementById('wl-lives');
  const clockWL = document.getElementById('wl-clock');
  const trackWL = document.getElementById('wl-track');
  const askWL = document.getElementById('wl-ask');
  const countWL = document.getElementById('wl-count');
  const gridWL = document.getElementById('wl-grid');
  const verdictWL = document.getElementById('wl-verdict');
  const clearBtnWL = document.getElementById('wl-clear');
  const checkBtnWL = document.getElementById('wl-check');
  const restartBtnWL = document.getElementById('wl-restart');
  const listBtnWL = document.getElementById('wl-list-btn');
  const peekBtnWL = document.getElementById('wl-peek');
  const revealBtnWL = document.getElementById('wl-reveal');
  const listWL = document.getElementById('wl-list');
  const whyWL = document.getElementById('wl-why');
  const legendWL = document.getElementById('wl-legend');
  const bannerWL = document.getElementById('wl-result-banner');
  const resultLineWL = document.getElementById('wl-result-line');
  const resultSubWL = document.getElementById('wl-result-sub');
  const resultAnswerWL = document.getElementById('wl-result-answer');
  const bestValWL = document.getElementById('wl-stat-best');
  const bestLabelWL = document.getElementById('wl-stat-best-label');
  const nextOverlayWL = document.getElementById('next-overlay');
  const stepBannerWL = document.getElementById('wl-step-banner');
  const stepLineWL = document.getElementById('wl-step-line');
  const stepSubWL = document.getElementById('wl-step-sub');

  const marksWL = newMarks();
  marksWL.noProfile = true;          // the colors are the grading, never a profile's
  const arrowSvgWL = makeArrowOverlay();
  // The claims that aren't guards: dashed red lines ending in an X, drawn in
  // board units (8 x 8) so they scale with the board and need no resize code.
  const wrongSvgWL = document.createElementNS(ARROW_SVG_NS, 'svg');
  wrongSvgWL.setAttribute('class','wl-wrong-svg');
  wrongSvgWL.setAttribute('viewBox','0 0 8 8');
  wrongSvgWL.setAttribute('preserveAspectRatio','none');
  wrongSvgWL.setAttribute('aria-hidden','true');

  const wlCap = s=> s.charAt(0).toUpperCase()+s.slice(1);
  const wlGlyph = t=> '<span class="piece-wrap">'+PIECE_SVG['w'+t.toUpperCase()]+'</span>';
  const wlEdge = e=> e.split('>');
  function wlNewStep(){ return { result:null, checks:0, peeked:false, listed:false }; }

  /* ---- best (Endless only): the deepest line per piece count ---- */
  const WL_BEST_KEY = 'wavyChessPrepWhoseLineBest';      // {"deep":{"3":n,"4":n,"5":n,"6":n}}
  function wlLoadBest(){
    try{ const o = JSON.parse(localStorage.getItem(WL_BEST_KEY)||'{}');
      return (o && typeof o==='object') ? o : {}; }catch(e){ return {}; }
  }
  function wlRecordFor(n){
    const o = wlLoadBest();
    return (o.deep && typeof o.deep==='object') ? (Number(o.deep[n])||0) : 0;
  }
  function wlBankRecord(){                                   // idempotent; finish + leave
    if(!lineWL || !lineWL.endless || !runWL) return false;
    const o = wlLoadBest(), deep = (o.deep && typeof o.deep==='object') ? o.deep : {};
    if(runWL.depth <= (Number(deep[lineWL.n])||0)) return false;
    deep[lineWL.n] = runWL.depth; o.deep = deep;
    try{ localStorage.setItem(WL_BEST_KEY, JSON.stringify(o)); }catch(e){}
    return true;
  }

  /* ---- rendering ---- */
  function wlBuildLabels(flipped){
    rankLabelsWL.innerHTML='';
    (flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0]).forEach(r=>{
      const d=document.createElement('div'); d.className='rlabel'; d.textContent=r+1;
      rankLabelsWL.appendChild(d);
    });
    fileLabelsWL.innerHTML='';
    (flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7]).forEach(c=>{
      const d=document.createElement('div'); d.className='flabel'; d.textContent='abcdefgh'[c];
      fileLabelsWL.appendChild(d);
    });
  }

  // Photo: the start squares. Peek and truth: where everything stands now,
  // a ghost on each photo square a piece has left (when nothing stands
  // there now) and a brass ring on each moved piece.
  function wlRenderBoard(){
    const r = runWL;
    if(!r) return;
    const photo = lineWL.pos[0], live = r.view!=='photo';
    const now = live ? lineWL.pos[r.k] : photo;
    const at = {}, ghost = {}, moved = new Set();
    for(const t in now) at[now[t]] = t;
    if(live) for(const t in photo){
      if(photo[t]===now[t]) continue;
      moved.add(now[t]);
      if(at[photo[t]]===undefined) ghost[photo[t]] = t;
    }
    boardElWL.innerHTML='';
    const ranks = r.flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    const files = r.flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    ranks.forEach(rk=>{
      files.forEach(c=>{
        const idx = rcIdx(rk,c);
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((rk+c)%2===0) ? 'dark' : 'light');
        sq.dataset.idx = idx;
        const t = at[idx]!==undefined ? at[idx] : ghost[idx];
        if(t!==undefined){
          const wrap = document.createElement('span');
          wrap.className='piece-wrap';
          wrap.innerHTML = PIECE_SVG['w'+t.toUpperCase()];
          sq.appendChild(wrap);
          if(at[idx]===undefined) sq.classList.add('wl-ghost');
        }
        if(moved.has(idx)) sq.classList.add('wl-moved');
        boardElWL.appendChild(sq);
      });
    });
    boardElWL.appendChild(wrongSvgWL);
    boardElWL.appendChild(arrowSvgWL);
    frameElWL.classList.toggle('wl-peeking', r.view==='peek');
    clearMarksObj(marksWL);
    if(r.view==='truth') r.arrows.forEach(a=> marksWL.arrows.push({ from:a.from, to:a.to, color:a.color }));
    wlDrawWrong(r.view==='truth' ? r.wrong : []);
    renderMarks(boardElWL, arrowSvgWL, marksWL, wlBoardOf(now));
  }

  function wlDrawWrong(list){
    while(wrongSvgWL.firstChild) wrongSvgWL.removeChild(wrongSvgWL.firstChild);
    const flip = !!(runWL && runWL.flipped);
    const pt = i=>{ const f = i%8, rk = Math.floor(i/8);
      return [(flip ? 7-f : f)+0.5, (flip ? rk : 7-rk)+0.5]; };
    const mk = (tag, attrs, parent)=>{
      const el = document.createElementNS(ARROW_SVG_NS, tag);
      for(const k in attrs) el.setAttribute(k, attrs[k]);
      parent.appendChild(el);
      return el;
    };
    list.forEach(({from, to, beside})=>{
      let [x1,y1] = pt(from), [x2,y2] = pt(to);
      const d = 0.17;
      // A claim the wrong way round (the rook guards the queen, when it's
      // the queen that guards the rook) would lie inside that arrow's
      // shaft: it runs beside it instead, its X still on the target square.
      if(beside){
        const len = Math.hypot(x2-x1, y2-y1) || 1, nx = -(y2-y1)/len*0.22, ny = (x2-x1)/len*0.22;
        x1 += nx; y1 += ny; x2 += nx; y2 += ny;
      }
      const g = mk('g', { fill:'none', 'stroke-linecap':'round', opacity:'.9' }, wrongSvgWL);
      const strokes = [
        { x1, y1, x2, y2, dash:'.16 .12', w:0.075 },
        { x1:x2-d, y1:y2-d, x2:x2+d, y2:y2+d, w:0.1 },
        { x1:x2-d, y1:y2+d, x2:x2+d, y2:y2-d, w:0.1 }
      ];
      // A thin dark halo under each stroke, so the red reads on every board
      // color (this board's own arrows have none: it keeps out of the arrow
      // profiles, and Repertoire Lab's arrows have a halo only with one on).
      [true, false].forEach(halo=> strokes.forEach(s=>{
        const a = { x1:s.x1, y1:s.y1, x2:s.x2, y2:s.y2,
          stroke: halo ? 'rgba(0,0,0,.35)' : WL_ARROW.wrong, 'stroke-width': String(halo ? s.w+0.05 : s.w) };
        if(s.dash) a['stroke-dasharray'] = s.dash;
        mk('line', a, g);
      }));
    });
  }

  // One row per guard (K Q R B N P order), one chip per other piece showing
  // the guarded piece; the piece's own cell stays empty, so a column reads
  // "who guards the queen". Rebuilt each step, so a skin's new piece set
  // shows on the next move.
  function wlBuildSheet(){
    const types = lineWL.types, n = types.length;
    gridWL.innerHTML='';
    gridWL.dataset.n = n;
    gridWL.style.setProperty('--wl-n', n);
    types.forEach(a=>{
      const who = document.createElement('div');
      who.className = 'wl-who';
      who.dataset.t = a;
      who.innerHTML = wlGlyph(a)+'<span class="wl-letter">'+a.toUpperCase()+'</span><span class="wl-name">'+wlCap(WL_NAME[a])+'</span>';
      gridWL.appendChild(who);
      types.forEach(t=>{
        if(t===a){
          const s = document.createElement('div');
          s.className = 'wl-self';
          s.setAttribute('aria-hidden','true');
          gridWL.appendChild(s);
          return;
        }
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'wl-chip';
        b.dataset.e = a+'>'+t;
        b.setAttribute('aria-pressed','false');
        const label = wlCap(WL_NAME[a])+' guards '+WL_NAME[t];
        b.setAttribute('aria-label', label);
        b.title = label;
        b.innerHTML = wlGlyph(t);
        gridWL.appendChild(b);
      });
    });
  }

  function wlSyncSheet(){
    const r = runWL;
    if(!r) return;
    const ans = lineWL.ans[r.k];
    const graded = r.phase==='solved' || r.phase==='revealed' || r.phase==='done';
    gridWL.querySelectorAll('.wl-chip').forEach(ch=>{
      const e = ch.dataset.e, on = r.marks.has(e), [a, t] = wlEdge(e);
      const right = graded && on && ans.has(e), wrong = graded && on && !ans.has(e), missed = graded && !on && ans.has(e);
      ch.setAttribute('aria-pressed', on ? 'true' : 'false');
      ch.disabled = r.phase!=='answer';
      ch.classList.toggle('is-right', right);
      ch.classList.toggle('is-wrong', wrong);
      ch.classList.toggle('is-missed', missed);
      // the grade in words too, for a screen reader and the tooltip
      const label = wlCap(WL_NAME[a])+' guards '+WL_NAME[t]
        + (right ? ': found' : wrong ? ': not a guard' : missed ? ': missed' : '');
      ch.setAttribute('aria-label', label);
      ch.title = label;
    });
    gridWL.querySelectorAll('.wl-who').forEach(w=>{
      w.classList.toggle('is-armed', r.armed===w.dataset.t);
      w.classList.toggle('has-error', r.flags.has(w.dataset.t));
    });
    countWL.innerHTML = '<b>'+r.marks.size+'</b> marked';
  }

  function wlIsLast(){ return lineWL.endless ? runWL.over : runWL.k>=lineWL.len; }
  function wlCanPeek(){ return !!(runWL && lineWL && !lineWL.endless && runWL.phase==='answer' && runWL.k>=1); }

  function wlRenderHud(){
    const r = runWL, L = lineWL, k = r.k, mv = L.moves[k];
    let mode;
    if(r.phase==='done') mode = L.endless ? 'LINE DROPPED' : 'LINE COMPLETE';
    else if(r.view==='truth') mode = 'THE REAL POSITION';
    else if(r.view==='peek') mode = 'PEEKING<span class="wl-mode-more"> \u00B7 THE BOARD IN YOUR HEAD</span>';
    else if(!k) mode = 'START \u00B7 '+L.n+' PIECES';
    else mode = L.endless ? 'MOVE '+k+' \u00B7 DEPTH '+r.depth : 'MOVE '+k+' OF '+L.len;
    hudModeWL.innerHTML = mode;           // plain text, except the peek's long tail
    callWL.classList.toggle('is-start', !k);
    callWL.classList.toggle('is-good', r.note.tone==='good');
    callWL.classList.toggle('is-bad', r.note.tone==='bad');
    callGlyphWL.innerHTML = k ? wlGlyph(mv.t) : '';
    callMoveWL.textContent = k ? mv.san : 'Find every guard';
    // The live region says the move once, in words ("Move 3: knight to
    // b4."), in place of the SAN; written only when it changes, so a
    // re-render never repeats it.
    const say = k ? 'Move '+k+': '+WL_NAME[mv.t]+' to '+wlAlg(mv.to)+'.' : '';
    if(callSayWL.textContent!==say) callSayWL.textContent = say;
    if(k) callMoveWL.setAttribute('aria-hidden','true'); else callMoveWL.removeAttribute('aria-hidden');
    callNoteWL.textContent = r.note.text;
    livesWL.hidden = !L.endless;
    if(L.endless){
      livesWL.innerHTML='';
      for(let i=0;i<WL_LIVES;i++){
        const s = document.createElement('span');
        s.className = 'life'+(i<r.lives ? ' on' : '');
        s.textContent = '\u2665';
        livesWL.appendChild(s);
      }
      livesWL.setAttribute('aria-label', r.lives+(r.lives===1 ? ' life' : ' lives')+' left');
    }
    askWL.innerHTML = k ? 'After '+k+'. <span class="wl-san">'+mv.san+'</span>' : 'Start position';

    const p = r.phase, fixed = !L.endless;
    checkBtnWL.textContent = (p==='answer' || p==='intro') ? 'Check'
      : p==='done' ? 'Next line' : (wlIsLast() ? 'Finish line' : 'Next move');
    checkBtnWL.disabled = p==='intro';
    clearBtnWL.disabled = p!=='answer';
    revealBtnWL.disabled = p!=='answer';
    restartBtnWL.hidden = !fixed;
    listBtnWL.hidden = !fixed;
    peekBtnWL.hidden = !fixed;
    restartBtnWL.disabled = p==='intro';
    listBtnWL.disabled = p==='intro';
    peekBtnWL.disabled = !wlCanPeek();
    peekBtnWL.setAttribute('aria-pressed', r.peeking ? 'true' : 'false');
    legendWL.hidden = r.view!=='truth';
  }

  // The call slides in for each new move (transform/opacity; off under
  // reduced motion).
  function wlFresh(){
    callWL.classList.remove('is-fresh');
    void callWL.offsetWidth;
    callWL.classList.add('is-fresh');
  }

  // The move call-out: each new move flashes big over the board (the
  // Coordinates call-out), the board blurred under it as under the shared
  // announce, while the HUD card above keeps it. Nothing waits for it: the
  // sheet works at once, and a chip, Clear, Check, Peek, Reveal, List,
  // Restart, Esc or leaving ends it early. A timed step's countdown starts
  // when it ends.
  // About a second in all: held 0.65 s (the 0.15 s punch-in inside it),
  // then a 0.35 s fade. These two are the only knobs: the CSS reads them
  // as --wl-co-hold / --wl-co-fade.
  const WL_CALLOUT_HOLD = 650, WL_CALLOUT_FADE = 350;
  announceElWL.style.setProperty('--wl-co-hold', WL_CALLOUT_HOLD+'ms');
  announceElWL.style.setProperty('--wl-co-fade', WL_CALLOUT_FADE+'ms');
  function wlCalloutShow(){
    const k = runWL.k, mv = lineWL.moves[k];
    wlCalloutEnd(true);                    // a new move restarts it
    announceTextElWL.innerHTML = '<small class="wl-co-num">Move '+k+'</small><i class="wl-co-san">'+mv.san+'</i>';
    announceElWL.classList.remove('show');
    void announceElWL.offsetWidth;         // restart the animation
    announceElWL.classList.add('wl-callout', 'show');
    boardElWL.classList.add('pre-round');
    calloutTimerWL = setTimeout(()=> wlCalloutEnd(), WL_CALLOUT_HOLD+WL_CALLOUT_FADE);
  }
  // quiet: take it down without starting the clock (a new line, leaving)
  function wlCalloutEnd(quiet){
    if(!calloutTimerWL) return;
    clearTimeout(calloutTimerWL);
    calloutTimerWL = null;
    announceElWL.classList.remove('show', 'wl-callout');
    boardElWL.classList.remove('pre-round');
    if(!quiet && runWL && runWL.time && runWL.phase==='answer') wlStartClock();
  }

  // The centred Next box after a correct Check on a move with one to come
  // (Endless too; the end of a line has its own result box). wireNextBox
  // opens it from the never-drawn #wl-step-banner as it does every drill's
  // result banner: the same card, Enter = Next move (a fresh press, not the
  // Check's Enter held down), Esc = look at the board. Its Next move is the
  // side panel's, which stays. The banner goes with the step, so the box
  // closes with it: Next move, Restart, a new line, leaving.
  function wlStepBoxShow(){
    const k = runWL.k;
    stepLineWL.textContent = runWL.note.text;
    stepSubWL.textContent = (k ? 'After '+k+'. '+lineWL.moves[k].san : 'Start position')+' \u00B7 '+verdictWL.textContent;
    stepBannerWL.style.display = 'flex';
  }
  function wlStepBoxHide(){ if(stepBannerWL.style.display!=='none') stepBannerWL.style.display = 'none'; }

  // S 1 2 ... N: colored by result, never in a fixed order. Endless shows
  // the last ten and the live one.
  function wlRenderTrack(){
    const r = runWL, L = lineWL;
    const last = L.endless ? r.k : L.len, first = L.endless ? Math.max(0, r.k-10) : 0;
    trackWL.innerHTML='';
    for(let i=first;i<=last;i++){
      const st = r.steps[i], res = st && st.result;
      const d = document.createElement('span');
      d.className = 'wl-dot' + (res ? ' is-'+res : (i===r.k && r.phase!=='done' ? ' is-live' : ''));
      d.textContent = i ? i : 'S';
      const label = (i ? 'Move '+i : 'Start')+': '+(res || (i===r.k ? 'now' : 'to come'));
      d.title = label;
      d.setAttribute('aria-label', label);
      trackWL.appendChild(d);
    }
  }

  function wlRefreshStats(){
    document.getElementById('wl-stat-pos').textContent = statsWL.positions;
    renderSolvedStat('wl-stat-acc', statsWL.clean, statsWL.positions);
    document.getElementById('wl-stat-streak').textContent = statsWL.streak;
    const endless = !!(lineWL && lineWL.endless);
    bestLabelWL.textContent = endless ? 'Record' : 'Best streak';
    bestValWL.textContent = endless ? (runWL ? runWL.record : 0) : statsWL.best;
  }

  function wlRenderList(){
    const r = runWL;
    listWL.hidden = !r.listOpen;
    listBtnWL.setAttribute('aria-expanded', r.listOpen ? 'true' : 'false');
    if(!r.listOpen) return;
    if(!r.k){ listWL.textContent = 'No moves called yet.'; return; }
    listWL.innerHTML = lineWL.moves.slice(1, r.k+1).map((m,i)=>
      '<span class="wl-mv'+(i+1===r.k ? ' is-now' : '')+'"><i>'+(i+1)+'.</i> '+m.san+'</span>').join('');
  }

  function wlRenderWhy(list){
    whyWL.innerHTML='';
    list.forEach(x=>{
      const li = document.createElement('li');
      if(x.kind==='missed') li.className = 'is-missed';
      li.textContent = x.text;
      whyWL.appendChild(li);
    });
    whyWL.hidden = !list.length;
  }

  function wlSetVerdict(text, tone){
    verdictWL.textContent = text;
    verdictWL.className = 'wl-verdict'+(tone ? ' is-'+tone : '');
  }

  function wlRenderClock(){
    const r = runWL;
    clockWL.textContent = fmtTime(r.time ? r.left : r.elapsed);
    clockWL.classList.toggle('low', !!r.time && r.phase==='answer' && r.left<=5);
  }

  function wlRenderAll(){
    wlRenderBoard();
    wlRenderHud();
    wlSyncSheet();
    wlRenderTrack();
    wlRenderList();
    wlRenderClock();
  }

  /* ---- flow ---- */
  function wlStartLine(fresh){
    if(runWL){ clearInterval(runWL.timerId); wlPeekEnd(true); }
    wlCalloutEnd(true);
    clearAnnounce(announceElWL, boardElWL, announceTimerWL);
    announceTimerWL = null;
    if(fresh || !lineWL || lineWL.endless) lineWL = wlMakeLine(settingsWL.pieces, settingsWL.length);
    const L = lineWL;
    const time = settingsWL.time>0 ? Math.max(1, Math.round(settingsWL.time)) : 0;
    runWL = {
      k:0, phase:'intro', view:'photo', marks:new Set(), armed:null, flags:new Set(),
      steps:[], arrows:[], wrong:[], lives:WL_LIVES, depth:0, over:false,
      peeking:false, peekLatched:false, peekDownAt:0, listOpen:false,
      flipped: runWL ? runWL.flipped : false,
      timerId:null, time, left:time, elapsed:0,
      record: L.endless ? wlRecordFor(L.n) : 0,
      note:{ text:'This one you can see.', tone:'' }
    };
    for(let i=0;i<=(L.endless ? 0 : L.len);i++) runWL.steps.push(wlNewStep());
    bannerWL.style.display='none';
    wlStepBoxHide();
    resultAnswerWL.innerHTML='';
    viewElWL.style.setProperty('--wl-rows', L.n);
    wlSetVerdict('', '');
    wlRenderWhy([]);
    wlBuildLabels(runWL.flipped);
    wlBuildSheet();
    wlRefreshStats();
    wlRenderAll();
    announceTimerWL = showAnnounce(announceElWL, announceTextElWL, boardElWL,
      L.endless ? 'Hold the line' : 'Find every guard', ()=>{
        announceTimerWL = null;
        if(!views['play-wl'].classList.contains('active')) return;
        if(!runWL || runWL.phase!=='intro') return;
        runWL.phase = 'answer';
        wlRenderAll();
        wlStartClock();
      });
  }

  function wlEnterStep(k){
    const r = runWL, L = lineWL;
    wlStepBoxHide();
    if(L.endless){
      while(L.moves.length<=k){
        if(!wlExtend(L)){ r.over = true; wlFinish(); return; }
      }
    }
    r.k = k;
    r.marks = new Set(); r.armed = null; r.flags = new Set(); r.listOpen = false;
    r.steps[k] = wlNewStep();
    r.phase = 'answer'; r.view = 'photo'; r.arrows = []; r.wrong = [];
    r.note = { text:'Picture it. The board stays put.', tone:'' };
    if(r.time) r.left = r.time;
    wlSetVerdict('', '');
    wlRenderWhy([]);
    wlBuildSheet();
    wlRenderAll();
    wlFresh();
    wlCalloutShow();
    playSound('move');
  }

  // One place for step results and the session stats.
  function wlResolve(result){
    const st = runWL.steps[runWL.k];
    st.result = result;
    statsWL.positions++;
    if(result==='clean'){
      statsWL.clean++; statsWL.streak++; statsWL.best = Math.max(statsWL.best, statsWL.streak);
      if(lineWL.endless && runWL.k>0) runWL.depth++;
    } else statsWL.streak = 0;
    wlRefreshStats();
  }

  function wlCheck(){
    const r = runWL;
    if(!r || r.phase!=='answer') return;
    wlPeekEnd(true);
    wlCalloutEnd();
    const ans = lineWL.ans[r.k], st = r.steps[r.k];
    const exact = ans.size===r.marks.size && [...ans].every(e=> r.marks.has(e));
    if(exact) return wlSolved(st.checks===0 && !st.peeked ? 'clean' : 'fixed');
    if(lineWL.endless) return wlReveal('strike');
    st.checks++;
    const missing = [...ans].filter(e=> !r.marks.has(e)), extra = [...r.marks].filter(e=> !ans.has(e));
    const parts = [];
    if(missing.length) parts.push(missing.length+' missing');
    if(extra.length) parts.push(extra.length+' extra');
    let text = 'Not yet \u2014 '+parts.join(', ');
    r.flags = new Set();
    if(st.checks>=2){
      missing.concat(extra).forEach(e=> r.flags.add(wlEdge(e)[0]));
      text += ' \u00B7 the flagged rows are off';
    }
    r.armed = null;
    wlSetVerdict(text, 'near');
    wlRenderAll();
  }

  function wlSolved(result){
    const r = runWL, n = lineWL.ans[r.k].size;
    r.phase = 'solved'; r.armed = null; r.flags = new Set();
    r.note = { text: result==='clean' ? 'Excellent' : 'Solved', tone:'good' };
    wlSetVerdict(!n ? 'Nothing guards anything. Right.'
      : (n===1 ? 'One guard' : 'All '+n+' guards')+(result==='clean' ? ', first try.' : '.'), 'good');
    wlResolve(result);
    playSolvedSound();
    wlRenderAll();
    if(!wlIsLast()) wlStepBoxShow();
  }

  // Reveal, a timeout or an Endless strike: grade the sheet and show the
  // real position with its arrows and the reasons.
  function wlReveal(why){
    const r = runWL;
    if(!r || r.phase!=='answer') return;
    if(why==='reveal') playClick('press');     // the button (a timeout or a strike isn't one)
    wlPeekEnd(true);
    wlCalloutEnd(true);
    const k = r.k, now = lineWL.pos[k], ans = lineWL.ans[k], marks = r.marks;
    r.phase = 'revealed'; r.view = 'truth'; r.armed = null; r.flags = new Set();
    r.arrows = [...ans].map(e=>{ const [a,t] = wlEdge(e);
      return { from:now[a], to:now[t], color: marks.has(e) ? WL_ARROW.found : WL_ARROW.missed }; });
    r.wrong = [...marks].filter(e=> !ans.has(e)).map(e=>{ const [a,t] = wlEdge(e);
      return { from:now[a], to:now[t], beside: t!=='n' && ans.has(t+'>'+a) }; });
    wlRenderWhy(wlReasons(now, marks, ans, 4));
    const timeNote = 'Time \u2014 the board shows where everything stands now.';
    if(lineWL.endless){
      r.lives--;
      playSound('check');
      if(r.lives<=0){ r.lives = 0; r.over = true; }
      wlSetVerdict(r.over ? 'Last life gone'
        : 'Strike \u2014 '+r.lives+(r.lives===1 ? ' life left' : ' lives left'), 'bad');
      r.note = { text: why==='time' ? timeNote : 'Strike \u2014 the board shows the real position.', tone:'bad' };
    } else {
      const found = [...ans].filter(e=> marks.has(e)).length, bad = r.wrong.length;
      wlSetVerdict((ans.size ? found+' of '+ans.size+' found' : 'Nothing guards anything')
        + (bad ? ', '+bad+(bad===1 ? ' not a guard' : ' not guards') : ''), 'bad');
      r.note = why==='time' ? { text:timeNote, tone:'bad' }
        : { text:'Revealed \u2014 the board shows where everything stands now.', tone:'' };
    }
    wlResolve('missed');
    wlRenderAll();
  }

  function wlNext(){
    const r = runWL;
    if(!r || (r.phase!=='solved' && r.phase!=='revealed')) return;
    wlPeekEnd(true);
    if(wlIsLast()) wlFinish();
    else wlEnterStep(r.k+1);
  }

  function wlFinish(){
    const r = runWL, L = lineWL;
    if(!r || (r.phase!=='solved' && r.phase!=='revealed')) return;
    wlPeekEnd(true);
    wlStepBoxHide();
    clearInterval(r.timerId);
    if(r.phase==='solved'){
      const now = L.pos[r.k];
      r.arrows = [...L.ans[r.k]].map(e=>{ const [a,t] = wlEdge(e);
        return { from:now[a], to:now[t], color:WL_ARROW.found }; });
      r.wrong = [];
      wlRenderWhy([]);
    }
    r.phase = 'done'; r.view = 'truth';
    r.note = { text:'The board shows the final position.', tone:'' };

    const steps = r.steps.slice(0, r.k+1);
    const count = res=> steps.filter(s=> s.result===res).length;
    const clean = count('clean'), fixed = count('fixed'), missed = count('missed');
    const peeks = steps.filter(s=> s.peeked).length, looks = steps.filter(s=> s.listed).length;
    const tail = ' \u00B7 '+L.n+' pieces \u00B7 '+fmtTime(r.elapsed);
    // The line, with every move that wasn't first try in bold (wl-slip: so
    // the Next box's copy is styled as the banner's).
    const called = [];
    if(steps[0].result!=='clean') called.push('<b class="wl-slip">Start</b>');
    for(let i=1;i<=r.k;i++){
      const t = i+'. '+L.moves[i].san;
      called.push(steps[i].result==='clean' ? t : '<b class="wl-slip">'+t+'</b>');
    }
    let title, sub;
    if(L.endless){
      const isRecord = r.depth > r.record;
      wlBankRecord();
      title = isRecord ? 'New record' : 'Line dropped';
      sub = 'Held '+r.depth+' \u00B7 reached move '+r.k+tail+(isRecord ? '' : ' \u00B7 record '+r.record);
      if(isRecord){ r.record = r.depth; playSolvedSound(); }
      else playLoseSound();
    } else {
      const total = steps.length;
      title = clean===total ? 'Clean sheet' : (clean/total>=0.7 ? 'Line held' : 'Line slipped');
      const parts = [clean+' of '+total+' first try'];
      if(fixed) parts.push(fixed+' fixed');
      if(missed) parts.push(missed+' missed');
      if(peeks) parts.push(peeks+(peeks===1 ? ' peek' : ' peeks'));
      if(looks) parts.push(looks+(looks===1 ? ' list look' : ' list looks'));
      sub = parts.join(' \u00B7 ')+tail;
      if(clean===total) playWinSound();
    }
    resultLineWL.textContent = title;
    resultSubWL.textContent = sub;
    resultAnswerWL.innerHTML = r.k ? 'The line: '+called.join(' ') : 'The line: the start position only.';
    wlRefreshStats();
    wlRenderAll();
    bannerWL.style.display='flex';
  }

  // Enter and the primary button: Check, then Next move / Finish line, and
  // once the line is over, the next line.
  function wlPrimary(){
    const r = runWL;
    if(!r) return;
    if(r.phase==='answer') wlCheck();
    else if(r.phase==='solved' || r.phase==='revealed') wlNext();
    else if(r.phase==='done') wlStartLine(true);
  }

  function wlToggle(e){
    const r = runWL;
    if(!r || r.phase!=='answer') return;
    wlCalloutEnd();
    if(r.marks.has(e)) r.marks.delete(e); else r.marks.add(e);
    playClick(r.marks.has(e) ? 'press' : 'release');   // the chip goes in, or pops back up
    r.flags.delete(wlEdge(e)[0]);          // that row's flag was about the old marks
    wlSyncSheet();
  }

  function wlClear(){
    const r = runWL;
    if(!r || r.phase!=='answer') return;
    playClick('press');
    wlCalloutEnd();
    r.marks = new Set(); r.armed = null; r.flags = new Set();
    wlSyncSheet();
  }

  // Q then R: the queen guards the rook. The first letter arms a row; the
  // same letter again disarms it; letters of pieces not in play do nothing.
  function wlLetter(t){
    const r = runWL;
    if(!r || r.phase!=='answer' || lineWL.types.indexOf(t)<0) return;
    wlCalloutEnd();                        // answering by keys has begun
    if(!r.armed) r.armed = t;
    else if(r.armed===t) r.armed = null;
    else { const a = r.armed; r.armed = null; wlToggle(a+'>'+t); }
    wlSyncSheet();
  }

  function wlToggleList(){
    const r = runWL;
    if(!r || lineWL.endless || r.phase==='intro') return;
    playClick(r.listOpen ? 'release' : 'press');   // opens with a press, closes with a release
    wlCalloutEnd();
    r.listOpen = !r.listOpen;
    if(r.listOpen && r.phase==='answer' && r.k>0) r.steps[r.k].listed = true;
    wlRenderList();
  }

  function wlPeekStart(){
    const r = runWL;
    if(!wlCanPeek() || r.peeking) return;
    playClick('press');
    wlCalloutEnd();                        // the peek board, unblurred
    r.peeking = true; r.peekLatched = false;
    r.steps[r.k].peeked = true;
    r.view = 'peek';
    wlRenderBoard();
    wlRenderHud();
  }
  function wlPeekEnd(quiet){
    const r = runWL;
    if(!r || !r.peeking) return;
    r.peeking = false; r.peekLatched = false;
    if(r.view==='peek') r.view = 'photo';
    peekBtnWL.setAttribute('aria-pressed','false');
    if(!quiet){ wlRenderBoard(); wlRenderHud(); }
  }

  function wlStartClock(){
    const r = runWL;
    clearInterval(r.timerId);
    r.timerId = setInterval(wlTick, 1000);
    wlRenderClock();
  }
  function wlTick(){
    const r = runWL;
    if(!r || r.phase==='intro' || r.phase==='done') return;
    if(nextOverlayWL.classList.contains('active')) return;    // the clock holds while the Next box is up
    r.elapsed++;
    if(r.time && r.phase==='answer' && !calloutTimerWL){      // held under the call-out
      r.left = Math.max(0, r.left-1);
      if(r.left<=0){ wlRenderClock(); wlReveal('time'); return; }
    }
    wlRenderClock();
  }

  function wlFlip(){
    const r = runWL;
    if(!r) return;
    r.flipped = !r.flipped;
    wlBuildLabels(r.flipped);
    wlRenderBoard();
  }

  /* ---- input ---- */
  gridWL.addEventListener('click', (e)=>{
    const ch = e.target.closest('.wl-chip');
    if(!ch || !runWL || runWL.phase!=='answer') return;
    runWL.armed = null;
    wlToggle(ch.dataset.e);
  });
  // A mouse or finger click leaves no focus behind on this screen (the
  // sheet, the Solved toggle, the banner), so a later Space means Peek and
  // Enter means Check; keyboard focus stays put.
  viewElWL.addEventListener('click', (e)=>{
    const b = e.target.closest && e.target.closest('button');
    if(b && e.detail>0) b.blur();
  });
  // A finger or mouse going down anywhere on the drill wakes the click
  // audio (asleep after a long think) before the click itself lands.
  viewElWL.addEventListener('pointerdown', ()=> wakeClickAudio(), { capture:true, passive:true });
  checkBtnWL.addEventListener('click', wlPrimary);
  clearBtnWL.addEventListener('click', wlClear);
  revealBtnWL.addEventListener('click', ()=> wlReveal('reveal'));
  listBtnWL.addEventListener('click', wlToggleList);
  restartBtnWL.addEventListener('click', ()=>{
    if(!runWL || !lineWL || lineWL.endless || runWL.phase==='intro') return;
    playClick('press');
    wlStartLine(false);
  });

  // Peek: hold to see the board in your head; a quick tap latches it on and
  // the next press ends it.
  peekBtnWL.addEventListener('pointerdown', (e)=>{
    if(e.pointerType==='mouse' && e.button!==0) return;
    if(runWL && runWL.peekLatched){ e.preventDefault(); playClick('release'); wlPeekEnd(); return; }   // a kept peek let go
    if(!wlCanPeek()) return;
    e.preventDefault();
    try{ peekBtnWL.setPointerCapture(e.pointerId); }catch(err){}
    runWL.peekDownAt = performance.now();
    wlPeekStart();
  });
  peekBtnWL.addEventListener('pointerup', ()=>{
    const r = runWL;
    if(!r || !r.peeking || r.peekLatched) return;
    if(performance.now()-r.peekDownAt < 250) r.peekLatched = true;
    else wlPeekEnd();
  });
  peekBtnWL.addEventListener('pointercancel', ()=>{
    if(runWL && runWL.peeking && !runWL.peekLatched) wlPeekEnd();
  });
  // A click with no pointer behind it (assistive tech) toggles a latched peek.
  peekBtnWL.addEventListener('click', (e)=>{
    if(e.detail!==0 || !runWL) return;
    if(runWL.peeking){ playClick('release'); wlPeekEnd(); }
    else if(wlCanPeek()){ wlPeekStart(); runWL.peekLatched = true; }
  });
  peekBtnWL.addEventListener('contextmenu', (e)=> e.preventDefault());
  window.addEventListener('blur', ()=>{ if(runWL) wlPeekEnd(); });

  function wlKeysLive(e){
    if(!runWL || !views['play-wl'] || !views['play-wl'].classList.contains('active')) return false;
    if(e.defaultPrevented) return false;                         // the Next box took it
    if(nextOverlayWL && nextOverlayWL.classList.contains('active')) return false;
    if(document.querySelector('.modal-overlay.active')) return false;
    const tag = document.activeElement && document.activeElement.tagName;
    if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT') return false;
    if(e.ctrlKey || e.metaKey || e.altKey) return false;
    return true;
  }
  // A button reached with the keyboard keeps its own Enter and Space: a
  // chip toggles, Clear clears, Reveal reveals, Home goes home. A mouse or
  // finger click leaves no focus behind on this screen (see above), and a
  // clicked Home or Settings button outside it isn't :focus-visible, so
  // then Enter is Check / Next and Space is Peek.
  function wlFocusedControl(){
    const a = document.activeElement;
    if(!a || a.tagName!=='BUTTON' || a.disabled) return null;
    if(viewElWL.contains(a)) return a;
    try{ return a.matches(':focus-visible') ? a : null; }catch(err){ return a; }
  }
  // Space held on the Peek button is still a hold-to-peek.
  function wlSpaceIsNative(){ const a = wlFocusedControl(); return !!a && a!==peekBtnWL; }
  function wlEnterIsNative(){ return !!wlFocusedControl(); }
  document.addEventListener('keydown', (e)=>{
    if(!wlKeysLive(e)) return;
    wakeClickAudio();     // up before the key that clicks (a pair's first letter wakes it)
    const r = runWL, key = e.key, low = key.length===1 ? key.toLowerCase() : key;
    if(key==='Enter'){
      if(wlEnterIsNative()){ if(e.repeat) e.preventDefault(); return; }   // one click per press
      e.preventDefault();
      if(!e.repeat) wlPrimary();
      return;
    }
    if(key===' ' || key==='Spacebar'){
      if(wlSpaceIsNative()) return;
      e.preventDefault();
      if(!e.repeat) wlPeekStart();
      return;
    }
    if(key==='Escape'){
      wlCalloutEnd();
      if(r.armed){ r.armed = null; wlSyncSheet(); }
      if(r.peekLatched) wlPeekEnd();
      return;
    }
    if(key==='Backspace' || key==='Delete'){
      if(r.phase==='answer'){ e.preventDefault(); wlClear(); }
      return;
    }
    if(low==='x'){ e.preventDefault(); wlFlip(); return; }
    if(low==='l'){
      if(!lineWL.endless){ e.preventDefault(); wlToggleList(); }
      return;
    }
    if(low.length===1 && 'kqrbnp'.indexOf(low)>=0){
      if(r.phase!=='answer' || e.repeat) return;
      e.preventDefault();
      wlLetter(low);
    }
  });
  document.addEventListener('keyup', (e)=>{
    if(!runWL || (e.key!==' ' && e.key!=='Spacebar')) return;
    if(!views['play-wl'] || !views['play-wl'].classList.contains('active')) return;
    if(wlSpaceIsNative()) return;
    e.preventDefault();
    if(runWL.peeking && !runWL.peekLatched) wlPeekEnd();
  });

  onLeavePlay(()=>{
    if(runWL){ clearInterval(runWL.timerId); wlPeekEnd(true); wlBankRecord(); }
    wlStepBoxHide();                       // its Next box closes with it
    wlCalloutEnd(true);
    clearAnnounce(announceElWL, boardElWL, announceTimerWL);
    announceTimerWL = null;
  });

  document.getElementById('wl-next-line').addEventListener('click', ()=> wlStartLine(true));
  // the Next box's Next move: the side panel's Next move (wlPrimary when solved)
  document.getElementById('wl-step-next').addEventListener('click', ()=>{
    if(runWL && runWL.phase==='solved') wlPrimary();
  });
  document.getElementById('start-wl-drill').addEventListener('click', ()=>{
    statsWL.positions = 0; statsWL.clean = 0; statsWL.streak = 0; statsWL.best = 0;
    lineWL = null;
    wlRefreshStats();
    showView('play-wl');
    wlStartLine(true);
  });

