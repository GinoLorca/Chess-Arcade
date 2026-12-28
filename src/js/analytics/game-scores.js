  // ---- tier 3 (GA_E): a game's engine scores, from one source (spec 5.5), and what Analytics reads from them. Chess Arcade's
  // review first, used only when it is of these very moves (its hash and length); else Lichess's analysis,
  // accepted when it has a score for every position after a move, or one fewer when the game ended in checkmate (lila may
  // drop the last one). Never mixed within a game. Positions 0..n, White's side; Lichess has no score for position 0 (seeded
  // at +0.20, for accuracy only) and its final position is scored from the game's status (gaLiFinal; the missed-mate rule
  // never reads it). chess.com sends no scores: a chess.com game has them only when you reviewed it here. Kept per game
  // object (a WeakMap, as GA_F: no cap, so the facts job always settles), keyed by the review (when, which moves), the
  // analysis' length and the game; a review saved later changes the key, so the facts job reads that game again. Never the engine. ----
  var GA_MATE_KEYS = new Set(['mate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'mateIn5', 'anastasiaMate']);
  var GA_DRAWN = new Set(['draw', 'repetition', 'stalemate', 'fiftyMove', 'insufficientMaterialClaim']);
  function gaToks(g){ const mv = String(g.moves || '').trim(); return mv ? mv.split(/\s+/) : []; }
  function gaEKey(g, R){
    const e = R ? R[String(g.id)] : null;
    return (e ? e.at+':'+e.h+':'+e.n : '-')+'|'+(Array.isArray(g._ev) ? g._ev.length : '-')+'|'+gaPlies(g)+'|'+(g.status || '');
  }
  // Lichess's analysis: the final position's score, as the review scores it (hvTerminal): a checkmate M+-1 for the winner;
  // stalemate, a dead position, threefold and the 50-move rule 0 (a Lichess "draw" replayed by gaDrawKind); any other end
  // Lichess's own last score when it is a real one (lila may drop it, send {} or mate 0: then none, that move unscored)
  function gaLiFinal(g, n){
    const st = g.status || '';
    if(st==='mate') return g.winner==='white' ? { type:'mate', value:1 } : g.winner==='black' ? { type:'mate', value:-1 } : null;
    if(st==='stalemate' || st==='insufficientMaterialClaim' || st==='repetition' || st==='fiftyMove') return { type:'cp', value:0 };
    if(st==='draw'){ const k = gaDrawKind(g); if(k==='rep' || k==='fifty' || k==='insuf') return { type:'cp', value:0 }; }
    const s = Array.isArray(g._ev) && g._ev.length===n ? g._ev[n - 1] : null;
    return s && (s.type==='cp' || (s.type==='mate' && s.value)) ? s : null;
  }
  // the facts read for this game, or null when they need reading (R: the reviews, ojRevs())
  function gaE(g, R){
    const f = GA_E.get(g);
    if(!f) return null;
    R = R || ojRevs();
    const re = R[String(g.id)], ev = Array.isArray(g._ev) ? g._ev.length : -1;
    if(f.re===re && f.evn===ev && f.mv===g.moves && f.st===g.status) return f;          // the key's parts (the review entry itself)
    return f.key===gaEKey(g, R) ? f : null;
  }
  function gaEngine(g, u, R){
    R = R || ojRevs();
    const id = String(g.id), key = gaEKey(g, R);
    let f = GA_E.get(g);
    if(f && f.key===key) return f;
    f = { key, src:'', re:R[id], evn:Array.isArray(g._ev) ? g._ev.length : -1, mv:g.moves, st:g.status };
    const toks = gaToks(g), n = toks.length, me = ghMyColor(g, u)==='white' ? 'w' : 'b', e = R[id];
    let ev = null;
    if(n && e && e.n===n && typeof e.e==='string' && e.h===gnFnv(toks.join(' '))){
      ev = e.e.split(',').map(hrDecScore);
      if(ev.length===n + 1){
        f.src = 'r';
        const a = Array.isArray(e.a) ? e.a[me==='w' ? 0 : 1] : null;
        f.acc = typeof a==='number' ? a : null;
      } else ev = null;
    }
    if(!ev && n){
      ev = ojLiSeries(g, n);                            // the final position: from the status, else Lichess's own score (never {} or mate 0)
      if(ev) f.src = 'l';
    }
    if(f.src){
      f.n = n; f.me = me; f.ev = ev;
      // your moves: the loss of each (the review's formula, mate = 1000), by move number (1-10 ... 41+), the blunders (300+)
      const bins = [0, 1, 2, 3, 4].map(()=> ({ n:0, loss:0, blu:0 })), bp = [];
      let all = 0, sn = 0, sl = 0, mis = 0, ina = 0;
      for(let p = me==='w' ? 1 : 2; p <= n; p += 2){
        all++;
        const a = ev[p - 1], b = ev[p];
        if(!a || !b) continue;
        const loss = Math.max(0, hrMoverScore(a, me) - hrMoverScore(b, me) - 15), B = bins[Math.min(4, Math.floor((Math.ceil(p/2) - 1) / 10))];
        B.n++; B.loss += loss; sn++; sl += loss;
        if(loss > 300){ B.blu++; bp.push(p); } else if(loss > 100) mis++; else if(loss > 60) ina++;      // hrClassify's cut-offs
      }
      f.bins = bins;
      f.all = { all, n:sn, loss:sl, blu:bp.length, mis, ina };
      f.bp = bp;
      if(f.src==='l') f.acc = sn && sn >= 0.9*all ? hrAccuracy(sl, sn) : null;      // the whole game: 90% of your moves scored
      f.mates = gaMates(ev, n, g, me);
      f.pc = gaPcFacts(ev, toks, me);
      gaPoFacts(f, g, e, toks);                          // your opponents' side of the same game and scores
    }
    GA_E.set(g, f);
    return f;
  }
  // a game's phases from its engine scores (needs EG): accuracy per phase (the review's phase card: hpfGrade for a review,
  // ojGradeGaps with its 90% rule for Lichess), blunders per phase (a move's phase: the position before it)
  function gaEngPh(f, g){
    const x = EG.get(g.id);
    if(!f || !f.src || !x || !x.all || x.n!==f.n) return null;
    const k = x.m+'|'+x.s;
    if(f.ph && f.phk===k) return f.ph;
    const d = { mid:x.m, end:x.s, N:x.n };
    const G = f.src==='r' ? hpfGrade(f.ev, null, d, f.me) : ojGradeGaps(f.ev, null, d, f.me), blu = [0, 0, 0];
    f.bp.forEach(p=>{ blu[hpfPhaseOf(d, p - 1)]++; });
    f.ph = G.map((o, i)=> ({ n:o.n, loss:o.loss, acc:o.acc, blu:blu[i] }));
    f.phk = k;
    return f.ph;
  }
  // the engine atoms of the drill-down key: eng:y|n, acc:<part>:<src>, blu:<part>:<src> (games of more than 10 plies); acc:<part>:<src>b: yours and theirs (gaPoAcc)
  function gaEngAtom(g, u, t, v){
    const f = gaE(g);
    if(!f) return false;
    if(t==='eng') return v==='y' ? !!f.src : !f.src;
    const m = /^([ome1-5a]):([rl])(b?)$/.exec(v);
    if(!m || f.src!==m[2] || !(f.n > 10)) return false;
    const part = m[1];
    if(part==='a') return t==='acc' ? f.acc!=null : f.all.blu > 0;
    if(part >= '1' && part <= '5'){ const B = f.bins[Number(part) - 1]; return t==='acc' ? B.n > 0 && (!m[3] || f.ob[Number(part) - 1].n > 0) : B.blu > 0; }
    const ph = gaEngPh(f, g), i = 'ome'.indexOf(part);
    if(!ph) return false;
    const o = ph[i], op = m[3] ? gaPoPh(f, g) : null;
    return t==='acc' ? o.acc!=null && (!m[3] || (!!op && op[i]!=null)) : o.blu > 0;
  }
  function gaEngUnread(g){ return !gaE(g); }
  // ---- forced mates (spec 6.5): Lichess's MateLost rule with its Blunder line (+7), for you and for your opponent ----
  // the mate for side X at a score: its moves when X mates (positive), negative when the other side does; null for no mate
  function gaMateN(s, X){ return s && s.type==='mate' && s.value ? (X==='w' ? s.value : -s.value) : null; }
  // every chance in a game: [{ side 'm' you | 'o' them, out, p0, n0, p, nAt, af (the score after the move), how (the status) }]
  // out: 'f' found (mated), 'c' found (converted: they resigned, flagged or left), 'x' missed (left under +7, or they could
  // mate), 'd' missed (drawn with a mate on the board), 'w' not kept, still winning (+7 or more), 'k' your clock ran out.
  // A chance starts at X's turn with a mate in 1 to 5 on the board; the game's last moves are decided by its status (the
  // final position's score is never read); a gap, or the mate lost after their reply, drops it (it counts nowhere). p is
  // the move that decided it (n + 1: the game ended after their reply, nothing for X to play)
  function gaMates(ev, n, g, me){
    const out = [], st = g.status || '', win = g.winner==='white' ? 'w' : g.winner==='black' ? 'b' : '';
    [me, me==='w' ? 'b' : 'w'].forEach(X=>{
      const O = X==='w' ? 'b' : 'w', side = X===me ? 'm' : 'o';
      let c = null;
      const close = (o, p, nAt, extra)=>{ out.push(Object.assign({ side, out:o, p0:c.p0, n0:c.n0, p, nAt }, extra || {})); c = null; };
      for(let p = X==='w' ? 1 : 2; p <= n; p += 2){
        const nb = gaMateN(ev[p - 1], X);
        if(!c){ if(nb!=null && nb >= 1 && nb <= 5) c = { p0:p, n0:nb }; else continue; }
        const nAt = nb!=null && nb > 0 ? nb : c.n0;
        // 1. X's move ended the game: its status decides
        if(p===n){
          if(st==='mate' && win===X) close('f', p, nAt, { how:st });
          else if((st==='resign' || st==='outoftime' || st==='timeout' || st==='abandoned') && win===X) close('c', p, nAt, { how:st });
          else if(GA_DRAWN.has(st)) close('d', p, nAt, { how:st });
          else c = null;
          break;
        }
        // 2. the score after X's move
        const s = ev[p], ma = gaMateN(s, X);
        if(!s){ c = null; continue; }
        if(ma!=null && ma < 0){ close('x', p, nAt, { af:hrEncScore(s) }); continue; }
        if(!(ma!=null && ma > 0)){
          if(s.type!=='cp'){ c = null; continue; }
          if(p + 1 < n && (gaMateN(ev[p + 1], X) || 0) > 0) continue;          // the engine lost it for one move: found again after their reply
          close((X==='w' ? s.value : -s.value) >= 700 ? 'w' : 'x', p, nAt, { af:hrEncScore(s) });
          continue;
        }
        // 3. kept (a slower mate too): their reply
        if(p + 1===n){
          if(win===X) close('c', p, nAt, { how:st });
          else if((st==='outoftime' && win===O) || ((st==='outoftime' || st==='timeVsInsufficient') && !win)) close('k', n + 1, ma, { how:st });
          else if(GA_DRAWN.has(st)) close('d', n + 1, ma, { how:st });
          else c = null;
          break;
        }
        if(!((gaMateN(ev[p + 1], X) || 0) > 0)) c = null;                      // a gap, or the mate gone after their reply: dropped
      }
    });
    return out;
  }
  // its bucket: a found mate by the mate it started as, any other outcome by the mate on the board when it was decided
  function gaMateNo(it){ return it.out==='f' || it.out==='c' ? it.n0 : it.nAt; }
  function gaMateB(it){ const N = gaMateNo(it); return N <= 1 ? 1 : N===2 ? 2 : 3; }
  // the position a chance's board shows and its review opens on: a found mate's first position, else the one before the move
  function gaMateQ(it){ return it.out==='f' || it.out==='c' ? it.p0 - 1 : it.p - 1; }
  function gaMateChip(it){ return it.side==='o' ? (it.out==='x' || it.out==='d' ? 'e' : it.out==='f' || it.out==='c' ? 'o' : '') : it.out==='f' || it.out==='c' ? 'f' : it.out==='d' ? 'x' : it.out; }
  // the model's part: the window's games with engine scores (a game not read yet: "Reading N of M"), your chances and theirs
  function gaModelMates(md){
    const R = ojRevs(), K = md.mate = { wait:0, games:[], nr:0, nl:0, items:[] };
    md.eunread = 0;
    md.W.forEach(e=>{
      const f = gaE(e.g, R);
      if(!f){ md.eunread++; return; }
      if(!f.src) return;
      K.games.push(e);
      if(f.src==='r') K.nr++; else K.nl++;
      f.mates.forEach(it=>{ K.items.push({ e, it, src:f.src, q:gaMateQ(it), chip:gaMateChip(it), b:gaMateB(it) }); });
    });
    K.wait = md.eunread;
    if(K.wait){ md.say['ga-mate'] = { t:'', kind:'wait', bold:false }; return; }
    const tally = (side)=>{
      const t = { f:0, x:0, w:0, k:0, b:[null, { f:0, x:0 }, { f:0, x:0 }, { f:0, x:0 }] };
      K.items.forEach(x=>{
        if(x.it.side!==side) return;
        const o = x.it.out;
        if(o==='f' || o==='c'){ t.f++; t.b[x.b].f++; }
        else if(o==='x' || o==='d'){ t.x++; t.b[x.b].x++; }
        else if(o==='w') t.w++;
        else if(o==='k') t.k++;
      });
      return t;
    };
    K.m = tally('m'); K.o = tally('o');
    const m = K.m, ch = m.f + m.x, cov = 'In the '+ghoN(K.games.length, 'game')+' with engine scores, ';
    let s;
    if(!K.games.length) s = { t:!md.W.length ? '' : md.W.length===1 ? 'This game has no engine scores.' : 'None of these '+ghoN(md.W.length, 'game')+' has engine scores.', kind:'fact', bold:false };
    else if(!ch) s = { t:'No forced mates for you in these games.', kind:'fact', bold:false };
    else if(m.x){
      const m1 = m.b[1].x;
      let t = cov+'you missed '+m.x+' of '+ch+' forced mate'+(ch===1 ? '' : 's');
      if(m1) t += m.x===1 ? ', a mate in 1' : m1===m.x ? ', all of them mate in 1' : ', '+m1+' of them mate in 1';
      t += '.';
      const tr = K.items.filter(x=>{ if(x.it.side!=='m' || !(x.it.out==='x' || x.it.out==='d')) return false; const k = gaMateClock(x); return !!(k && k.trouble); }).length;
      if(m.x >= 3 && tr*2 >= m.x) t += ' '+tr+' of them came with under 10% of your clock.';
      s = { t, kind:'count', bold:true, out:true, n:ch };
    }
    else if(m.f >= 3) s = { t:cov+'you found all '+m.f+' forced mates.', kind:'fact', bold:false };
    else s = { t:cov+'you found '+m.f+' of '+ch+' forced mate'+(ch===1 ? '' : 's')+'.', kind:'fact', bold:false };
    md.say['ga-mate'] = s;
  }
  // the clock before the deciding move and the time it took (clock games; not a move after the game's end)
  function gaMateClock(x){ const p = x.it.p; return p <= gaPlies(x.e.g) ? kmClock(x.e.g, p) : null; }
  // m:ss for a clock (centiseconds); "took 0.2 s" / "took 12 s" / "took 1:05"
  function gaClockW(cs){ const s = Math.max(0, Math.floor(cs / 100)); return Math.floor(s/60)+':'+String(s % 60).padStart(2, '0'); }
  function gaTookW(cs){ const s = Math.max(0, cs) / 100; return s < 10 ? s.toFixed(1)+' s' : s < 60 ? Math.round(s)+' s' : gaClockW(cs); }
  // a score token from your side: "+0.3 for you", "you mate in 2", "they mate in 3"
  function gaScoreW(tok, me){
    const s = hrDecScore(String(tok || '0'));
    if(s.type==='mate'){ const v = me==='w' ? s.value : -s.value; return v > 0 ? 'you mate in '+v : 'they mate in '+(-v); }
    return gaSign((me==='w' ? s.value : -s.value) / 100, 1)+' for you';
  }
  var GA_SRC_W = { r:'Chess Arcade\u2019s review', l:'Lichess\u2019s analysis', c:'Checked by Chess Arcade' };

