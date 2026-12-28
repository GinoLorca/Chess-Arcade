  /* ---- See it coming on the Puzzles tab (2026-12-25; ~/seeit-work/DESIGN.md; the user: "Let's use some of the blundering moves that I make
     as some of the puzzles"): one more kind, 'see', in the list, the Show chips, the cards and the runs that are there, a second row of
     letter tiles on the Defensive Intelligence card (your own move lets the threat in), one line when you keep missing the same letter, and
     "Practice" beside a kind of Blunder Forensics' What fell. Nothing about a puzzle you have not tried is said anywhere: not its letter,
     not the score after your move, not what fell; not in words, in a name read out, in the link or in a color. (The finder and the store are
     the block before this one, the two steps on the board the block before Train it.) ---- */
  GZ_KW.see = 'See it coming';
  var SE_LS = ['C', 'L', 'A', 'P'];                    // row two's letters (Mobility is counted under L; no Countering: nothing is threatened yet)
  var SE_PAT = { last:6, miss:3 };                     // the pattern line: the last 6 you tried of a letter, said at 3 or more missed
  var SE_ASK = false;                                  // Blunder Forensics has asked for the store this visit
  // the pressed tile: the same key as the first row's (the filters' and the link's dil), read as this row's (Countering is not here: All)
  function seValidL(v){ return v==='C' || v==='L' || v==='A' || v==='P' ? v : 'all'; }
  // how your last day on a puzzle went, the one reading of it (the cards' record words, the tiles' "missed", the pattern line): that day's
  // FIRST try, the one the ladder counted (a try the trim folded into A.b reads from it). null: not tried; miss: anything but a clean solve
  function seLast(f){
    const A = GZ.A.get(f);
    if(!A || !Array.isArray(A.t) || !A.t.length) return null;
    const L = A.t[A.t.length - 1], d = gzDay(L[0]), F = A.t.find(y=> gzDay(y[0])===d) || L;
    const b = Array.isArray(A.b) && A.b.length===3 && Number(A.b[2])===d ? A.b : null, r = b ? (Number(b[0]) > 0 ? 's' : 'x') : F[1];
    return { r, at:Number(F[0]) || 0, miss:r!=='s' };
  }
  // ---- the list: its items with a game in scope, into the tab's model (gzModelOf calls it beside diJoin; the same test of the scope). Never
  // folded into another kind's item on the same position: this one asks another question (their reply first) ----
  function seJoin(md, inW, other){
    md.n.see = 0;
    md.sel = seValidL(GH_UI.dil);
    md.see = { ent:[], looked:0, un:new Set() };
    if(hrRl()) return;
    md.W.forEach(g=>{ if(seLooked(g)) md.see.looked++; });
    if(!SE.P.size) return;
    const rk = { loss:0, draw:1, win:2 };
    let loaded = null;
    SE.P.forEach(it=>{
      if(it.kind!=='see' || !Array.isArray(it.games) || typeof it.fen!=='string' || !Array.isArray(it.line) || !it.line.length) return;
      let G = null, g = null;
      for(const x of it.games){ const y = inW.get(String(x.id)); if(y){ G = x; g = y; break; } }
      if(!G && !other){
        if(!loaded){ loaded = new Set(GH_STATE.games.map(x=> String(x.id))); if(ghCcUp()) ccGames().forEach(x=> loaded.add(String(x.id))); }
        G = it.games.find(x=> !loaded.has(String(x.id)) && gzFactsOk(x, md.f, md.from, md.u)) || null;
      }
      if(!G) return;
      const e = { it, G, g, fid:'gz|'+it.f, r:rk[G.res]!=null ? rk[G.res] : 1, at:Number(G.at) || (g ? Number(g.createdAt) || 0 : 0), q:Number(G.q) || 0 };
      md.ent.push(e); md.see.ent.push(e);
      if(!seLast(it.f)) md.see.un.add(seF4(it)+'|'+G.san);
    });
    md.n.see = md.see.ent.length;
  }
  // a puzzle of an older kind from the same move as an untried one of these: on All their cards stand side by side, and its score after the
  // move would say what is coming
  function seVeil(md, e){ return e.it.kind!=='see' && md.see.un.size > 0 && md.see.un.has(seF4(e.it)+'|'+e.G.san); }
  // its own view (the chip or a tile pressed): the tile's entries, newest first
  function seList(md){
    return md.see.ent.filter(e=> md.sel==='all' || seFacts(e.it).L===md.sel).sort((a, b)=> (b.at - a.at) || (a.q - b.q));
  }
  // row two's numbers in the tab's scope: [puzzles, tried, missed] for All kinds and each letter, how many have no letter, the pattern line
  function seStats(md){
    const S = { none:0, all:[0, 0, 0] };
    SE_LS.forEach(k=>{ S[k] = [0, 0, 0]; });
    md.see.ent.forEach(e=>{
      const L = seFacts(e.it).L, x = SE_LS.indexOf(L) >= 0 ? S[L] : null, T = seLast(e.it.f);
      if(!x) S.none++;
      [S.all, x].forEach(z=>{ if(!z) return; z[0]++; if(T){ z[1]++; if(T.miss) z[2]++; } });
    });
    const p = sePat(md);
    S.pat = p ? { L:p.L, n:p.n, miss:p.miss, k:sePatList(p).length } : null;          // (k: how many of them its press plays)
    return S;
  }
  // the pattern line (the user, 2026-11-21: "if I keep blundering the same kind of way ... I keep solving that wrong"): only puzzles you have
  // tried, one entry a puzzle (its newest day, seLast), the last 6 of a letter, 3 or more missed. One line: the letter with the most missed,
  // then the one tried last. { L, n: how many of the 6 there are, miss, list: the missed ones, the longest ago first }, or null
  function sePat(md){
    let best = null;
    SE_LS.forEach(L=>{
      const T = [];
      md.see.ent.forEach(e=>{ const t = seFacts(e.it).L===L ? seLast(e.it.f) : null; if(t) T.push({ e, t }); });
      T.sort((a, b)=> b.t.at - a.t.at);
      const six = T.slice(0, SE_PAT.last), M = six.filter(x=> x.t.miss);
      if(M.length < SE_PAT.miss) return;
      if(!best || M.length > best.miss || (M.length===best.miss && six[0].t.at > best.at)) best = { L, n:six.length, miss:M.length, at:six[0].t.at, list:M.map(x=> x.e).reverse() };
    });
    return best;
  }
  // ---- the card's second row (diDraw calls it under the first) ----
  function seRowLab(name, words, tail, cls){
    const p = ghEl('p', 'se-rl'+(cls || ''));
    p.appendChild(ghEl('b', '', name));
    p.appendChild(document.createTextNode(' \u00b7 '+words));
    if(tail) p.appendChild(ghEl('span', 'se-tail', tail));          // (left out at 640px and below)
    return p;
  }
  function seDrawRow(md, c, S){
    const N = (n)=> n.toLocaleString('en-US');
    c.appendChild(seRowLab(GZ_KW.see, 'from your blunders', ': your own move lets it in', ' is-2'));
    if(!S.all[0]){ c.appendChild(ghEl('p', 'di-say', seEmptyW(md))); return; }
    const k = S.pat ? S.pat.k : 0;
    if(k){
      const p = S.pat, b = gaBtn('di-gap se-pat', '', 'sepat', 'se|pat'), d = ghEl('span', 'di-ld', p.L);
      d.style.setProperty('--dc', DI_L[p.L].color);
      d.setAttribute('aria-hidden', 'true');
      b.appendChild(d);
      b.appendChild(ghEl('b', '', DI_L[p.L].name+':'));
      b.appendChild(document.createTextNode(' missed '+p.miss+' of your last '+p.n+'. '));
      b.appendChild(ghEl('span', 'di-go', k < p.miss ? 'Practice '+k+' of these' : 'Practice these'));
      c.appendChild(b);
    }
    const row = ghEl('div', 'di-tiles se-tiles'), L = md.k==='see' ? md.sel : '';
    row.setAttribute('role', 'group'); row.setAttribute('aria-label', GZ_KW.see+' by letter');
    const tile = (k, o)=>{ const x = S[k]; return diTile(k, L===k, Object.assign({ act:'sel', n:x[0], nf:0, x:!x[0] ? 'None in these games' : x[1] ? N(x[1])+' tried, '+(x[2] ? N(x[2]) : 'none')+' missed' : 'None tried yet', x0:!x[1] }, o)); };
    row.appendChild(tile('all', { name:'All kinds', qq:true, tab:!L, extra:S.none ? N(S.none)+' with no letter' : '' }));
    ['C', 'L', 'A', 'M', 'P'].forEach(k=>{ row.appendChild(k==='M' ? diTile('M', false, { off:true, name:DI_L.M.name, offw:'Counted under L for now' }) : tile(k, { name:DI_L[k].name })); });
    c.appendChild(row);
  }
  // the row's words when it has no puzzle yet
  function seEmptyW(md){
    if(md.see.looked) return 'None found yet in the '+ghoN(md.see.looked, 'game')+' looked at.';
    if(OJ_NOENG) return 'Stockfish can\u2019t run here, so none can be found on this device.';
    return 'None yet. Puzzle search finds them in your games on this device.';
  }
  // the top card's words when the pressed tile has none in scope (diNone's)
  function seNone(md, none){
    if(md.list.length || !md.n.see || md.sel==='all') return none;
    return 'No '+DI_L[md.sel].name+' puzzles '+(md.v || ghActiveCount() > 0 ? 'in these Filters' : 'yet')+'. Press All kinds to see '+(md.n.see===1 ? 'the 1 puzzle' : 'all '+md.n.see.toLocaleString('en-US'))+'.';
  }
  // the rules, in the Info box only (under the source line at the foot, and the card's own: there after the defense puzzles', so they name the kind)
  function seRules(card){
    return [[(card ? 'A See it coming puzzle' : 'A puzzle')+' = a ?? of yours that one reply punished clearly: their best reply is 20+ points of winning chances ahead of the next one (3 replies, 30,000 nodes), and you end up 15+ points worse. ', 1],
      ['Left out: a plain take-back, moves where you already stood below \u22121.50, and positions with fewer than 3 replies. ', 1],
      ['Two steps: their reply, then a better move of yours. A better move = any move within 15 points of the best (the 10 best before your move, 100,000 nodes; a move near that line, or not among the 10, is checked when you play it). ', 1],
      ['Its letter is read from the board along their reply, not taken from your CLAMP marks, and shows after your first try. Trapped pieces are counted under L. With no letter = the reply fits none of them; those are listed under All kinds only. ', 1],
      ['Tried = you finished or missed it. Missed = the first try of its last day was not a clean solve. The line above the tiles reads the last '+SE_PAT.last+' you tried of a letter and shows at '+SE_PAT.miss+' or more missed. ', 1]];
  }
  // the source line: one sentence on the card, the rules in the Info box
  function seDrawSrc(md, el){
    if(!el) return;
    if(!md.see.looked && !md.n.see){ el.hidden = true; return; }
    const N = (n)=> Number(n || 0).toLocaleString('en-US');
    ibWords(el, [[GZ_KW.see+': '+N(md.see.looked)+' of '+ghoN(md.W.length, 'game')+' looked at (Stockfish 16 on this device). ', 0]]
      .concat(seRules(), [GZ_MEM ? ['Kept for this visit only, never reported to Lichess.', 0] : ['Kept on this device, never reported to Lichess.', 0]]));
    el.hidden = false;
  }
  // Settings: how far this kind has got and what it found (diStatus's rule: while it has games left, or once it has puzzles)
  function seStatus(all){
    let n = 0, p = 0;
    all.forEach(g=>{ if(seLooked(g)) n++; });
    const lu = String(ghMe() || '').toLowerCase(), ids = new Set(all.map(g=> String(g.id)));
    SE.P.forEach(it=>{ if(Array.isArray(it.games) && it.games.some(G=> ids.has(String(G.id)) || (!!G.u && G.u===lu))) p++; });
    if(!p && !(GZ_ON && n < all.length)) return '';
    return ' '+GZ_KW.see+': '+n.toLocaleString('en-US')+' of '+ghoN(all.length, 'game')+' looked at \u00b7 '+ghoN(p, 'puzzle')+'.';
  }
  // a tile pressed (it presses the chip too), kept in the filters key and the link
  function seSetL(v){
    v = seValidL(v);
    if(gzValidK(GH_UI.gzk)==='see' && seValidL(GH_UI.dil)===v) return;
    GH_UI.dil = v; GH_UI.gzk = 'see'; GZ.shown = 0;
    ghSaveFilters();
    ghSyncHash();
    ghUserGo = true; try{ ghRender(); } finally{ ghUserGo = false; }
  }
  // "Practice these": the missed ones the line counts, due or not (a try on the same day never moves the ladder twice); of two that give
  // each other away one waits, as in every run. The run's own words name the kind only, never the letter
  function sePatList(P){ return seApart(P.list.filter(e=> !!gzRunItem(e.it.f, e)), Infinity); }          // what the pattern line plays: two of one moment never in one run
  function sePatRun(){
    const md = GZ.model, P = md && md.see ? sePat(md) : null, L = P ? sePatList(P) : [];
    if(!L.length) return;
    GZ.back = { y:window.scrollY, fid:'se|pat', fid2:'sel|all' };
    GZ.y = null;
    GZ.shown = Math.max(GZ.shown || 0, document.querySelectorAll('#gz-grid .gz-m').length);
    gzRun(L.map(e=> e.it.f), L);
  }
  // ---- a card's words (gzCardWords for 'see') ----
  // the letter: after your first try, or in a letter's own view (you pressed it)
  function seShowL(T){ return !!T || (gzValidK(GH_UI.gzk)==='see' && seValidL(GH_UI.dil)!=='all'); }
  function seCardWords(e){
    const it = e.it, G = e.G, me = G.me==='b' ? 'b' : 'w', lab = ghClampLabel((Number(G.q) || 0) + 1, G.san || '', 0), T = seLast(it.f), F = seFacts(it);
    const L = DI_L[F.L] && seShowL(T) ? F.L : '', sc = Array.isArray(it.sc) ? it.sc : [], a = diDec(sc[0]), z = diDec(sc[2]);
    // before the first try the move alone: a score after it (a mate's above all) would say what is coming
    const l1 = T ? lab+': '+ghbScoreText(a, me)+' \u2192 '+ghbScoreText(z, me) : 'You played '+lab, say1 = 'You played '+lab+(T ? ', '+gzSay(a, me)+' to '+gzSay(z, me) : '');
    const site = G.site==='c' ? 'chess.com' : 'Lichess', sp = String(gaSpeedW(G.speed) || '').toLowerCase(), opp = G.opp || 'Anonymous';
    const also = (Array.isArray(it.games) ? it.games.length : 1) - 1;
    const l2 = ctRes(G.res)+' vs '+opp+(G.oppR!=null ? ' ('+G.oppR+')' : '')+' \u00b7 '+ctDay(G.at)+' \u00b7 '+site+(sp ? ' '+sp : '')+(also > 0 ? ' \u00b7 also in '+ghoN(also, 'other game') : '');
    const bits = [L ? DI_L[L].name : GZ_KW.see], ph = { o:0, m:1, e:2 }[G.ph];
    if(ph!=null) bits.push(CT_PHASES[ph]);
    const say = GZ_KW.see+(L ? ', '+DI_L[L].name : '')+'. '+say1+'. '+ctRes(G.res)+' vs '+opp+', '+gzLongDay(G.at)+', '+site+(sp ? ' '+sp : '')+'.';
    return { l1, l2, l3:bits.join(' \u00b7 '), tt:false, fact:'', say, di:L };
  }
  // ---- the same moment in two kinds: in one run a See it coming puzzle is never beside one that gives its answer away, or whose answer it
  // gives away: the same game 2 plies or less apart (a reveal plays their real reply), or the same position before the move. The first in
  // the run's order stays, the other waits for another run. Two puzzles of the older kinds: as before ----
  function seF4(it){ return String((it.kind==='see' ? it.fen0 : it.fen) || '').split(' ').slice(0, 4).join(' '); }
  function seTwin(a, b){
    if(a.f===b.f || (a.kind!=='see' && b.kind!=='see')) return false;
    const x = seTw(a), y = seTw(b);
    return x.p===y.p || x.g.some(m=> y.g.some(n=> m[0]===n[0] && Math.abs(m[1] - n[1]) <= 2));
  }
  var SE_TW = new WeakMap();          // by item (one is replaced, never changed in place)
  function seTw(it){
    let t = SE_TW.get(it);
    if(!t) SE_TW.set(it, t = { p:seF4(it), g:(Array.isArray(it.games) ? it.games : []).map(x=> [String(x.id), Number(x.q) || 0]) });
    return t;
  }
  // the puzzles tried on a day (gzDay), any kind
  function seDid(day){
    const out = [];
    GZ.A.forEach((A, f)=>{
      if(!A || !Array.isArray(A.t) || !A.t.length || gzDay(A.t[A.t.length - 1][0])!==day) return;
      const it = SE.P.get(f) || GZ.P.get(f) || DI.P.get(f) || WDP.P.get(f);
      if(it) out.push(it);
    });
    return out;
  }
  // a run's entries, in order, up to max; day (Solve): one whose twin was tried that day waits too
  function seApart(L, max, day){
    if(!SE.P.size) return L.slice(0, max);
    const out = [], did = day ? seDid(day) : [];
    for(const e of L){
      if(out.length >= max) break;
      if(!out.some(x=> seTwin(x.it, e.it)) && !did.some(it=> seTwin(it, e.it))) out.push(e);
    }
    return out;
  }
  // ---- "Practice 40" beside a kind of Blunder Forensics' What fell: the puzzles made from the ?? that very row counts (the card's games, its
  // window, its speed, its own name for what fell: a row never practices more than it counts, so a ?? the card hasn't named yet waits); a run
  // of exactly that many, back to the card. None for Something else, none in Repertoire Lab ----
  // the store is read by the Puzzles tab; the section asks for it once a visit and draws itself again when it is there (gaWyPz's way)
  function sePracLoad(){
    if(SE_ASK || (GZ_LOADED && !GZ_TR)) return;
    SE_ASK = true;
    GZ_TR = false; gzLoad();
    let k = 0;
    const w = ()=>{ if(GZ_LOADED){ if(gaOn() && bfOn()) gaSoon(); } else if(k++ < 50) setTimeout(w, 200); };
    setTimeout(w, 0);
  }
  // what the links read, for the section's stamp (bfLive): the store there, what it holds, the letters' version
  function sePracKey(){ return hrRl() || !GZ_LOADED || GZ_TR ? '' : GZ_FV+':'+SE.P.size+':'+SE_RV; }
  function sePracOf(K){
    const out = {}, at = new Map();
    if(hrRl() || !GZ_LOADED || GZ_TR) return out;
    if(!SE.P.size) return out;
    K.items.forEach(x=> at.set(String(x.e.g.id)+'|'+x.p, x));
    SE.P.forEach(it=>{
      if(it.kind!=='see' || !Array.isArray(it.games)) return;
      const G = it.games.find(y=> at.has(String(y.id)+'|'+((Number(y.q) || 0) + 1)));
      if(!G) return;
      const x = at.get(String(G.id)+'|'+(Number(G.q) + 1)), k = x.how ? x.how.k : '', e = { it, G, g:x.e.g, fid:'gz|'+it.f, at:Number(G.at) || 0, q:Number(G.q) || 0 };
      if(k==='other' || BF_HK.indexOf(k) < 0) return;          // not named (yet), or something else
      if(gzRunItem(it.f, e)) (out[k] = out[k] || []).push(e);
    });
    Object.keys(out).forEach(k=>{ out[k] = seApart(out[k].sort((a, b)=> (b.at - a.at) || (a.q - b.q)), Infinity); });      // (the number on the link is the run's)
    return out;
  }
  // the link beside a row's own button (a button inside a button is not allowed); its column is kept in every row, so the numbers stay in line
  function sePracAdd(it, k, L){
    const n = L ? L.length : 0, w = BF_HOW[k] || '';
    it.classList.add('is-pr');
    if(!n){ it.appendChild(ghEl('span', 'ga-bffx')); return; }
    const b = gaBtn('ct-l ga-bffx', 'Practice '+bfF(n), 'bfprac', 'bf|p|'+k);
    b.dataset.val = k;
    b.setAttribute('aria-label', 'Practice '+ghoN(n, 'puzzle')+': '+w.charAt(0).toLowerCase()+w.slice(1));
    it.appendChild(b);
  }
  // pressed: due first (the most overdue first), then new, then the rest, the learned ones last; newest first in each
  GA_ACTS.bfprac = (b)=>{
    const K = GA.model && GA.model.bf, L = ((K && K.prac && K.prac[b.dataset.val]) || []).slice(), today = gzDay(ghoBriefNow());
    if(!L.length || hrRl()) return;
    const rk = (e)=>{ const A = GZ.A.get(e.it.f); return !A || !Array.isArray(A.t) || !A.t.length ? 1 : A.lv >= GZ_LEARNED ? 3 : A.due > 0 && A.due <= today ? 0 : 2; };
    L.sort((x, y)=> (rk(x) - rk(y)) || (rk(x) ? 0 : GZ.A.get(x.it.f).due - GZ.A.get(y.it.f).due) || (y.at - x.at) || (x.q - y.q));
    GA.back = { y:window.scrollY, fid:b.dataset.fid };
    GA.y = null;
    spPlayQueue(L.map(e=> e.it.f), 0, GZ_KW.see, { home:'ga', to:'Blunder Forensics', kind:'game', n0:L.length, first:new Map(), again:0, ents:new Map(L.map(e=> [e.it.f, e])) });
  };
