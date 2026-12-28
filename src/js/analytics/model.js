  /* ---- Analytics (ga*, 2026-11-20; the user, 2026-11-19: "wins over the last 90, 30, 15, 7 and 3 days" and "am I losing
     more with Black? winning more with White? down a lot on my time?"): the fifth Game History tab, a short list of
     questions. Each card answers one with a number, one plain sentence and the games behind them; every number is a button
     (the Games list narrowed by the drill-down key ga, a board, or the right spot in another tab). The window is the Filters'
     own Date (one setting, the user's choice of 2026-11-20). Analytics reads only what Game History already has: it never
     starts the engine. Its one store is the mate-in-1 rules check's (wavyChessPrepMateChecks, device-only; see gaMmIdb). Spec: analytics-work/SPEC.md (sections 2-9). ---- */
  var GA = { sig:'', model:null, y:null, back:null, ms:0, open:{ go:false }, fold:null };
  var GA_F = new WeakMap();         // tier 1, per game object: plies, your castling move, clock facts, the material at the end (gaFacts)
  var GA_DRAW = new Map();          // tier 2: a Lichess draw's kind, by id + moves (gaDrawKind)
  var GA_E = new WeakMap();         // tier 3: engine facts per game object (the missed mates' build step fills it)
  var GA_FV = 0;                    // bumped when the facts job adds facts (part of the signature)
  var GA_JOB = null, GA_DRILL = null, GA_WAIT = 0, GA_SOON = 0, GA_SOON_AT = 0;
  // the windows: [Date value, chip, words, days]
  var GA_WINS = [['3', '3d', 'Last 3 days', 3], ['7', '7d', 'Last 7 days', 7], ['15', '15d', 'Last 15 days', 15], ['30', '30d', 'Last 30 days', 30],
    ['90', '90d', 'Last 90 days', 90], ['', 'All', 'All dates', 0]];
  // the cards, in the page's order (their folds are kept per card in GH_UI.gaf; the list is also in gaFoldsValid)
  var GA_CARDS = ['ga-out', 'ga-res', 'ga-col', 'ga-clk', 'ga-ou', 'ga-pc', 'ga-mate', 'ga-marks', 'ga-opp', 'ga-end', 'ga-why', 'ga-acc', 'ga-cas', 'ga-blu', 'ga-cal'];
  var GA_MORE = ['ga-opp', 'ga-end', 'ga-why', 'ga-acc', 'ga-cas', 'ga-blu', 'ga-cal'];       // "More questions": folded by default below 960px
  var GA_NOFOLD = ['ga-out', 'ga-res'];                                     // never folded (the first screen's answers)
  function gaOn(){ return GH_UI.view==='analytics'; }
  // "now" for Analytics and its drill-downs, floored to the hour: a number and the list it opens count the same games
  function gaNow(){ return Math.floor(ghoBriefNow()/36e5)*36e5; }
  // a game whose result can be counted (ghGameResult calls a game with no winner a draw: these go first)
  function gaNoRes(st){ return st==='aborted' || st==='noStart' || st==='created' || st==='started' || st==='unknownFinish'; }
  // the Analytics base: games against people (ghBaseList), standard chess from the normal start, with a result, not a summary
  function gaInBase(g){ return !!g && !g._summary && ghIsStd(g) && !g.initialFen && !gaNoRes(g.status); }
  // the drill-down key's grammar: one atom, optionally after one "prev:N+" (the window before the last N days / this year).
  // Self-contained: ghLoadFilters reads it before this block has run.
  function gaValid(s){
    if(typeof s!=='string' || !s || s.length > 40) return false;
    if(!gaValid.re){
      const P = 'prev:(?:3|7|15|30|90|year)';
      const A = '(?:all|how:(?:left|agree|rep|stale|insuf|tvi|fifty|cheat|other)|ph:[ome]|cs:[omen]|clkg|clk:(?:tt|b20|b30|b40|e20|a20|lta)'
        +'|clk:(?:[me]25[abc]|[nq][yo]\\d{1,3}|s[yo][ome]\\d{1,4})'
        +'|why:(?:all|a|cg|nl|no|sl|3|o[tqu]|[ncosterdxz]|h[ocpgtbuwx])|whyo:(?:all|a|cg|3|[ncosterdxz]|h[ocpgtbuwx])|clk:(?:[ul]3[yn]|lt[ws])'
        +'|rec:(?:1|3|7|14)|opp:(?:all|hi|ev|lo|[bua]\\d{1,2})|dow:[0-6]|tod:[nmae]|eng:[yn]|(?:acc|blu):[ome1-5a]:[rl]|cca|nomark|pf:[pnbrqk][aome]:[hl](?:100|[1-9]?\\d))';
      gaValid.re = new RegExp('^(?:'+P+'|(?:'+P+'\\+)?'+A+')$');
    }
    return gaValid.re.test(s) || /^acc:[ome1-5]:[rl]b$/.test(s);          // (..b: the games that hold your number and your opponents', gaPoAcc)
  }
  // the folds you chose ({ cardId: 0 | 1 }), known cards only (self-contained, as gaValid)
  function gaFoldsValid(o){
    const out = {};
    if(!o || typeof o!=='object') return out;
    if(o['ga-pcf']===1) out['ga-pcf'] = 1;                              // ... and Accuracy by piece's other view, How often (gaPfOn)
    if(o['ga-opr']===0 || o['ga-opr']===1) out['ga-opr'] = o['ga-opr'];  // ... and the Opponents card's view: 1 By their rating, 0 By the gap (gaOprOn)
    ['ga-col', 'ga-clk', 'ga-ou', 'ga-pc', 'ga-mate', 'ga-marks', 'ga-opp', 'ga-end', 'ga-why', 'ga-acc', 'ga-cas', 'ga-blu', 'ga-cal'].forEach(k=>{ if(o[k]===0 || o[k]===1) out[k] = o[k]; });
    return out;
  }
  // { prev:'30' | 'year' | '', atom } (a bare prev:N is the window before, all its games)
  function gaParse(s){
    const c = gaParse.c || (gaParse.c = new Map());
    let q = c.get(s);
    if(q) return q;
    const m = /^prev:(3|7|15|30|90|year)(?:\+(.+))?$/.exec(s);
    q = m ? { prev:m[1], atom:m[2] || 'all' } : { prev:'', atom:s };
    if(c.size > 200) c.clear();
    c.set(s, q);
    return q;
  }
  // a window's start (Date value v: '3' ... '90', 'year'; '' = all dates: 0) and the window before it [from, to), at now
  function gaYear0(now){ return new Date(new Date(now).getFullYear(), 0, 1).getTime(); }
  function gaFrom(v, now){
    if(!v) return 0;
    if(v==='year') return gaYear0(now);
    return now - Number(v)*86400e3;
  }
  function gaPrev(v, now){
    if(!v) return null;
    if(v==='year'){ const y0 = gaYear0(now); return [y0 - (now - y0), y0]; }
    const d = Number(v)*86400e3;
    return [now - 2*d, now - d];
  }
  // daily and correspondence games (no clock; their start time says nothing about when you played)
  function gaCorr(g){ return g.speed==='correspondence' || !!g.daysPerTurn; }
  // ---- tier 1 (GA_F): a game's plies, your castling move, its clock facts and, for a time-out, the material at the end ----
  // a game's ply count, kept per game object while its moves stay the same (ghPlies splits the moves every call)
  var GA_PL = new WeakMap();
  function gaPlies(g){ const m = g.moves, c = GA_PL.get(g); if(c && c[0]===m) return c[1]; const n = ghPlies(g); GA_PL.set(g, [m, n]); return n; }
  function gaFKey(g){ return String(g.id)+'|'+gaPlies(g)+'|'+(Array.isArray(g.clocks) ? g.clocks.length : 0)+'|'+(g.status || ''); }
  function gaF(g){
    const f = GA_F.get(g);
    if(!f) return null;
    if(f.mv===g.moves && f.st===g.status && f.cl===(Array.isArray(g.clocks) ? g.clocks.length : 0)) return f;      // the key's parts, no string
    return f.key===gaFKey(g) ? f : null;
  }
  // material from one side in a FEN's placement (P1 N3 B3 R5 Q9): yours minus theirs
  function gaMaterial(fen, me){
    const V = { p:1, n:3, b:3, r:5, q:9 }, pl = String(fen || '').split(' ')[0];
    let d = 0;
    for(let i = 0; i < pl.length; i++){ const c = pl[i], v = V[c.toLowerCase()]; if(!v) continue; d += (c===c.toUpperCase()) === (me==='w') ? v : -v; }
    return d;
  }
  function gaFacts(g, u){
    const key = gaFKey(g);
    let f = GA_F.get(g);
    if(f && f.key===key) return f;
    const mv = String(g.moves || '').trim(), toks = mv ? mv.split(/\s+/) : [], n = toks.length;
    const me = ghMyColor(g, u)==='white' ? 'w' : 'b', first = me==='w' ? 1 : 2;
    let cas = 0;
    for(let p = first; p <= n; p += 2) if(toks[p - 1].indexOf('O-O')===0){ cas = p; break; }
    const C = g.clocks, ini = g.clock ? Number(g.clock.initial) || 0 : 0;
    // full clocks: a clock game (not daily), its clock readings to the last move or the one before (chess.com's %clk can stop early)
    const clk = ini > 0 && !gaCorr(g) && Array.isArray(C) && C.length > 0 && C.length >= n - 1;
    const P = g.players || {}, bz = !!((P.white && P.white.berserk) || (P.black && P.black.berserk));
    const gap = {}, gs = {};
    let tt = false;
    if(clk){
      if(!bz){
        const start = kmStart(g, me).ini;
        [20, 30, 40].forEach(N=>{
          // your clock right after your own Nth move, theirs right after their own Nth (White at ply 2N-1, Black at 2N)
          if(n < 2*N || typeof C[2*N - 2]!=='number' || typeof C[2*N - 1]!=='number' || !start) return;
          const mine = me==='w' ? C[2*N - 2] : C[2*N - 1], theirs = me==='w' ? C[2*N - 1] : C[2*N - 2];
          gap[N] = (mine - theirs) / start;
          gs[N] = (mine - theirs) / 100;             // seconds
        });
      }
      // clock trouble: before one of your moves, under 10% of your starting clock, with 5 or more of your moves to play
      // (that one counted): CLAMP's "Low on time" with Lichess's "5 moves to go"
      const mine = [];
      for(let p = first; p <= n; p += 2) mine.push(p);
      for(let i = 0; i + 5 <= mine.length; i++){ const k = kmClock(g, mine[i]); if(k && k.trouble){ tt = true; break; } }
    }
    f = { key, n, cas, clk, bz, gap, gs, tt, mat: g.status==='outoftime' ? gaMaterial(g.lastFen, me) : null, go:clk && !bz ? gaGoFacts(g, C, n, me) : null };
    if(g.status==='draw' && g.site!=='cc') gaDrawKind(g);          // tier 2: a Lichess draw replayed once (How games end reads it)
    f.mv = g.moves; f.st = g.status; f.cl = Array.isArray(C) ? C.length : 0;
    GA_F.set(g, f);
    return f;
  }
  // tier 0: the opponent's rating before the game, from the game's own site, and whether it counts (both ratings, the
  // opponent's not provisional). chess.com sends ratings after the game: theirs is put back by your own change in it
  function gaOpp(g, u){
    const P = ghPlayers(g, u), me = Number(P.mine.rating), op = Number(P.opp.rating);
    if(!(P.mine.rating!=null && P.opp.rating!=null && isFinite(me) && isFinite(op))) return { ok:false, why:'none' };
    if(P.opp.provisional) return { ok:false, why:'prov', me, opp:op };
    let ob = op;
    if(g.site==='cc' && g.rated && typeof P.mine.ratingDiff==='number') ob = op + P.mine.ratingDiff;
    return { ok:true, me, opp:ob, gap:ob - me };
  }
  // the kind of ending (the words of ghbEnd): mate, resign, time, left, agree, rep, stale, insuf, tvi, fifty, cheat, other
  function gaHow(g){
    const st = g.status, w = !!g.winner;
    if(st==='mate') return 'mate';
    if(st==='resign') return 'resign';
    if(st==='outoftime') return w ? 'time' : 'tvi';
    if(st==='timeVsInsufficient') return 'tvi';
    if(st==='abandoned' || st==='timeout') return 'left';          // Lichess timeout: left (won, lost, or a draw claimed when the other side left)
    if(st==='repetition') return 'rep';
    if(st==='stalemate') return 'stale';
    if(st==='insufficientMaterialClaim') return 'insuf';
    if(st==='fiftyMove') return 'fifty';
    if(st==='cheat') return 'cheat';
    if(st==='draw') return g.site==='cc' ? 'agree' : gaDrawKind(g);
    return 'other';
  }
  function gaDrawId(g){ return String(g.id)+'|'+gnFnv(String(g.moves || '').trim()); }
  // a Lichess draw, replayed once: in Lichess's own order, the 50-move rule, threefold repetition, a dead position; else agreed
  function gaDrawKind(g){
    const id = gaDrawId(g);
    if(GA_DRAW.has(id)) return GA_DRAW.get(id);
    const toks = String(g.moves || '').trim().split(/\s+/).filter(Boolean);
    let st = hvStartState(g), half = 0, k = 'agree', ok = true;
    const seen = new Map(), pos = (s)=> pzStateToFEN(s, 0).split(' ').slice(0, 4).join(' ');
    try{
      seen.set(pos(st), 1);
      for(let i = 0; i < toks.length; i++){
        let m = null;
        try{ m = rpSanToMove(st, toks[i]); }catch(e){ m = null; }
        if(!m){ ok = false; break; }
        half = (m.piece==='p' || m.captured || m.isEP) ? 0 : half + 1;
        st = pzApplyMoveRaw(st, m);
        const p = pos(st);
        seen.set(p, (seen.get(p) || 0) + 1);
      }
      if(ok){
        if(half >= 100) k = 'fifty';
        else if((seen.get(pos(st)) || 0) >= 3) k = 'rep';
        else if(hvInsufficient(st.board)) k = 'insuf';
      }
    }catch(e){ k = 'agree'; }
    if(GA_DRAW.size > 4000) GA_DRAW.clear();
    GA_DRAW.set(id, k);
    return k;
  }
  // what an atom needs read first: 'f' tier 1, 'eg' the phases, 'e' engine facts ('' nothing)
  function gaNeeds(s){
    const a = s ? gaParse(s).atom : '';
    if(/^why/.test(a)) return /^whyo?:h/.test(a) ? 'qeg' : 'q';          // Why didn't I win?: the scores (gevOf; the quick ones read in); How you got ahead: the phases too
    if(/^clk:(?:[ul]3|lt[ws])/.test(a)) return 'fq';
    if(/^clk:e25/.test(a)) return 'ef';                                 // Where your clock goes: the engine's scores at move 25 too
    if(/^clk:s/.test(a)) return 'feg';                                  // ... the phases
    if(/^clk/.test(a) || a==='cs:n') return 'f';
    if(/^cs:/.test(a)) return 'feg';
    if(/^ph:/.test(a) || /^pf:/.test(a)) return 'eg';
    if(/^(acc|blu):[ome]:/.test(a)) return 'eeg';
    if(/^(eng|acc|blu):/.test(a)) return 'e';
    return '';
  }
  function gaNeedsEg(s){ return !!s && gaNeeds(s).indexOf('eg') >= 0; }
  // the atom's own test for one game of the base (cheap; facts not read yet: no match, counted in GA_WAIT by ghRender)
  function gaAtom(g, u, a){
    if(a==='all') return true;
    const k = a.indexOf(':'), t = k > 0 ? a.slice(0, k) : a, v = k > 0 ? a.slice(k + 1) : '';
    if(t==='why' || t==='whyo') return gaWyAtom(g, u, t, v);
    if(t==='clkg' || t==='clk'){
      const f = gaF(g);
      if(!f || !f.clk) return false;
      if(t==='clkg') return true;
      if(/^(?:[ul]3[yn]|lt[ws])$/.test(v)) return gaUpAtom(g, u, f, v);
      if(v==='tt') return f.tt;
      if(v==='lta') return g.status==='outoftime' && ghGameResult(g, u)==='loss' && f.mat!=null && f.mat >= 3;
      if(/^(?:[me]25|[nq][yo]|s[yo])/.test(v)) return gaGoAtom(g, u, f, v);
      const N = Number(v.slice(1)), x = f.gap[N];
      if(x==null) return false;
      return v[0]==='b' ? x <= -0.1 : v[0]==='a' ? x >= 0.1 : x > -0.1 && x < 0.1;
    }
    if(t==='rec') return gaRecMatch(g, v);          // Your record: started in its window (gaRecMatch)
    if(t==='opp'){
      const o = gaOpp(g, u);
      if(!o.ok) return false;
      // By their rating: b<k> the opponent's rating before the game in k*100 .. k*100+99, u<k> under k*100, a<k> k*100 and up
      if(v==='all') return true;
      const c = v.charAt(0);
      if(/^[bua]\d+$/.test(v)){ const k = Number(v.slice(1)), b = Math.floor(o.opp/100); return c==='b' ? b===k : c==='u' ? b < k : b >= k; }
      return (v==='hi' ? o.gap >= 100 : v==='lo' ? o.gap <= -100 : o.gap > -100 && o.gap < 100);
    }
    if(t==='dow' || t==='tod'){
      if(gaCorr(g)) return false;
      const d = new Date(Number(g.createdAt) || 0);
      if(t==='dow') return d.getDay()===Number(v);
      return 'nmae'[Math.floor(d.getHours()/6)]===v;
    }
    if(t==='how') return gaHow(g)===v;
    if(t==='ph' || t==='cs'){
      let f = null;
      if(t==='cs'){
        f = gaF(g);
        if(!f || f.n < 30) return false;
        if(v==='n') return !f.cas;
        if(!f.cas) return false;
      }
      const x = EG.get(g.id);
      if(!x || !(x.n >= 0) || !x.all) return false;
      const d = { mid:x.m, end:x.s, N:x.n };
      return 'ome'[hpfPhaseOf(d, t==='ph' ? d.N : f.cas - 1)]===v;
    }
    if(t==='cca'){ const me = ghMyColor(g, u); return g.site==='cc' && !!g.ccAcc && typeof g.ccAcc[me]==='number'; }
    if(t==='nomark') return !gnClampOf(String(g.id)).length && !gnTacUser(String(g.id));          // (Larry-Duet's tactics are not yours, 2026-12-01)
    if(t==='pf') return gaPfAtom(g, u, v);
    if(t==='eng' || t==='acc' || t==='blu') return gaEngAtom(g, u, t, v);
    return false;
  }
  // the engine atoms (eng, acc, blu): gaEngAtom / gaEngUnread, with the engine facts (GA_E) further down
  // ghMatch's test for the drill-down key: the Analytics base, the window before (prev), then the atom
  function gaMatch(g, u, s){
    if(!gaInBase(g)) return false;
    const q = gaParse(s);
    if(q.prev){
      const w = gaPrev(q.prev, gaNow()), at = Number(g.createdAt) || 0;
      if(!w || at < w[0] || at >= w[1]) return false;
    }
    return gaAtom(g, u, q.atom);
  }
  // a game this atom needs facts for that Analytics hasn't read yet (the footer's "N games not read yet")
  function gaUnread(g, s){
    const n = gaNeeds(s);
    if(!n || !gaInBase(g)) return false;
    if(n.indexOf('f') >= 0 && !gaF(g)) return true;
    if(n.indexOf('eg') >= 0 && !EG.has(g.id)) return true;
    if(n.charAt(0)==='e' && n.indexOf('eg')!==0 && gaEngUnread(g)) return true;
    if(n.indexOf('q') >= 0 && gaWyUnread(g, s)) return true;
    return false;
  }
  // the chip's words for a drill-down key
  function gaLabel(s){
    if(!s || !gaValid(s)) return 'From Analytics';
    const q = gaParse(s), a = q.atom, D = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
    const W = { all:'', clkg:'Games with full clocks', 'clk:tt':'Under 10% of your clock, 5+ moves to go', 'clk:b20':'Behind on the clock after 20 moves',
      'clk:b30':'Behind on the clock after 30 moves', 'clk:b40':'Behind on the clock after 40 moves', 'clk:e20':'Within 10% on the clock after 20 moves',
      'clk:a20':'Ahead on the clock after 20 moves', 'clk:lta':'Lost on time, up 3+ in material',
      'opp:all':'Opponents with both ratings', 'opp:hi':'Opponents 100+ above you', 'opp:ev':'Opponents within 100', 'opp:lo':'Opponents 100+ below you',
      'tod:n':'Started at night', 'tod:m':'Started in the morning', 'tod:a':'Started in the afternoon', 'tod:e':'Started in the evening',
      'how:left':'Left the game', 'how:agree':'Drawn by agreement', 'how:rep':'Drawn by repetition', 'how:stale':'Drawn by stalemate',
      'how:insuf':'Drawn: insufficient material', 'how:tvi':'Drawn: time vs insufficient material', 'how:fifty':'Drawn by the 50-move rule',
      'how:cheat':'Cheat detected', 'how:other':'Other endings', 'ph:o':'Ended in the opening', 'ph:m':'Ended in the middlegame', 'ph:e':'Ended in the endgame',
      'cs:o':'Castled in the opening', 'cs:m':'Castled in the middlegame', 'cs:e':'Castled in the endgame', 'cs:n':'Never castled',
      'eng:y':'With engine scores', 'eng:n':'No engine scores', cca:'With chess.com\u2019s accuracy', nomark:'No marks of yours',
      'rec:1':'Your record, last 24 hours', 'rec:3':'Your record, last 3 days', 'rec:7':'Your record, last 7 days', 'rec:14':'Your record, last 14 days' };
    let t = W[a];
    if(t==null) t = gaWyLabel(a);
    if(t==null){
      const m = /^dow:(\d)$/.exec(a), e = /^(acc|blu):(.):([rl])$/.exec(a), ob = /^opp:([bua])(\d+)$/.exec(a);
      if(m) t = 'Started on '+D[Number(m[1])];
      else if(ob) t = gaOprLabel(ob[1], Number(ob[2]));
      else if(a.indexOf('pf:')===0) t = gaPfLabel(a.slice(3));
      else if(a.indexOf('clk:')===0) t = gaGoLabel(a.slice(4));
      else if(e){
        const part = ({ o:'the opening', m:'the middlegame', e:'the endgame', a:'the game', 1:'moves 1-10', 2:'moves 11-20', 3:'moves 21-30', 4:'moves 31-40', 5:'moves 41+' })[e[2]];
        t = (e[1]==='acc' ? 'Accuracy in ' : 'A blunder in ')+part+', '+(e[3]==='r' ? 'Chess Arcade\u2019s review' : 'Lichess\u2019s analysis');
      } else t = '';
    }
    const pv = q.prev ? (q.prev==='year' ? 'the same stretch before this year' : 'the '+q.prev+' days before') : '';
    const body = [t, pv].filter(Boolean).join(', ');
    return 'From Analytics'+(body ? ': '+body : '');
  }
  // the Games list narrowed from a number on the tab (ctApply's way): the keys Analytics ignores cleared, the patch on,
  // what it changed remembered (put back on return unless changed since); patch.site switches the site tab too
  // room above an element scrolled to the top: 12px, or clear of the fixed corner buttons (home, settings) where they sit
  // over it (phones, the iPad), so they never cover the chips' WINDOW label or the drill-down's count line
  function gaTopPad(el){
    let pad = 12;
    const e = el.getBoundingClientRect();
    ['home-fab', 'settings-fab'].forEach(id=>{
      const b = document.getElementById(id), f = b && b.getBoundingClientRect();
      if(f && f.width && f.top < 120 && f.right > e.left && f.left < e.right) pad = Math.max(pad, Math.round(f.bottom) + 8);
    });
    return pad;
  }
  function gaApply(patch, fid){
    GA.back = { y:window.scrollY, fid:fid || '' };
    GA_REC.keep = true;               // Your record: its window kept for the way back (gaRecReset)
    GA.y = null;
    const p = Object.assign({ result:'', ck:'', variant:'', ga:'all' }, patch);
    if(p.ga && gaParse(p.ga).prev && patch.date==null) p.date = '';          // the window before: the Date off
    const site = p.site; delete p.site;
    GA_DRILL = Object.keys(p).map(k=> [k, GH_FILTERS[k]==null ? '' : GH_FILTERS[k], p[k]]);
    if(site && site!==GH_UI.site){ GA_DRILL.push(['site', GH_UI.site, site]); GH_UI.site = site; GH_STATE.shown = GH_WINDOW; }
    GH_UI.view = 'games';
    GH_GSUB = 'games';
    GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, p));
    GA.dsig = gaDrillSig(GH_FILTERS);
    gaDrillSave();
    ghFiltersChanged(true);
    const bar = document.querySelector('#view-history .gh-fbar');
    if(bar){
      const top = bar.getBoundingClientRect().top;
      if(top < 0 || top > innerHeight*0.6) window.scrollTo({ top:Math.max(0, scrollY + top - gaTopPad(bar)) });
    }
    const first = ghbOn() ? document.querySelector('#ghb .ghb-card, #ghb button') : document.querySelector('#history-list .history-row');
    const chip = document.getElementById('gh-ga-chip'), l = document.getElementById('gh-ga-l');
    try{ (first || (chip && !chip.hidden ? l : null) || document.getElementById('gh-count')).focus({ preventScroll:true }); }catch(e){}
  }
  // back on Analytics: a drill-down's filters as they were, unless you changed them since (CT_DRILL's way)
  function gaUndrill(){
    if(!GA_DRILL){ const s = gaDrillLoad(); if(s) GA_DRILL = s.d; }          // after a reload: this tab's copy
    gaDrillDrop();
    if(!GA_DRILL) return;
    const back = {};
    GA_DRILL.forEach(([k, was, set])=>{
      if(k==='site'){ if(GH_UI.site===set && was!==set && /^(all|lichess|chesscom)$/.test(String(was))){ GH_UI.site = was; GH_STATE.shown = GH_WINDOW; } return; }
      if(String(GH_FILTERS[k]==null ? '' : GH_FILTERS[k])===String(set)) back[k] = was;
    });
    GA_DRILL = null;
    if(Object.keys(back).length) GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, back));
  }
  // the drill-down's undo list in this tab's sessionStorage (a reload, or iPad Safari bringing a discarded tab back, keeps the
  // drilled list from its link): { d:GA_DRILL, f:the filters it set }. A link that sets other filters drops it (gaDrillKeep)
  function gaDrillSig(f){ return JSON.stringify(GH_PARAM_KEYS.map(k=> f && f[k]!=null ? String(f[k]) : '')); }
  function gaDrillSave(){ try{ sessionStorage.setItem('wavyChessPrepGaDrill', JSON.stringify({ d:GA_DRILL, f:gaDrillSig(GH_FILTERS) })); }catch(e){} }
  function gaDrillDrop(){ try{ sessionStorage.removeItem('wavyChessPrepGaDrill'); }catch(e){} }
  function gaDrillLoad(){
    let o = null;
    try{ o = JSON.parse(sessionStorage.getItem('wavyChessPrepGaDrill') || 'null'); }catch(e){ o = null; }
    const ok = o && typeof o.f==='string' && Array.isArray(o.d) && o.d.every(x=> Array.isArray(x) && x.length===3 && typeof x[0]==='string' && (x[0]==='site' || GH_PARAM_KEYS.indexOf(x[0]) >= 0));
    return ok ? o : null;
  }
  function gaDrillKeep(){
    const sig = gaDrillSig(GH_FILTERS), s = gaDrillLoad();
    if((GA_DRILL && GA && GA.dsig===sig) || (s && s.f===sig)) return;
    GA_DRILL = null;
    gaDrillDrop();
  }
  // the Games list's drill-down chip: its label goes back to Analytics, its x takes the key off (two sibling buttons)
  function gaSyncChip(){
    const chip = document.getElementById('gh-ga-chip');
    if(!chip) return;
    const v = GH_FILTERS.ga, show = !!v && GH_UI.view==='games';
    if(chip.hidden!==!show) chip.hidden = !show;          // written only when it changes (a redraw with nothing new touches nothing)
    if(!show) return;
    const t = gaLabel(v), l = document.getElementById('gh-ga-l'), x = document.getElementById('gh-ga-x');
    if(l.textContent!==t){ l.textContent = t; l.setAttribute('aria-label', t+'. Back to Analytics'); }
    const xl = 'Remove the filter: '+(t.indexOf(': ') > 0 ? t.slice(t.indexOf(': ') + 2) : t);
    if(x.getAttribute('aria-label')!==xl) x.setAttribute('aria-label', xl);
  }
  // ---- the facts job (GA_JOB): tier 1 for the tab's games that lack it, newest first, in 10 ms slices; only while Analytics
  // is on screen (or a drill-down key that needs it is set) and the page is visible. Never the engine. One redraw at its end ----
  function gaJobWant(){ return currentView==='history' && !document.hidden && (gaOn() || (GH_UI.view==='games' && !!gaNeeds(GH_FILTERS.ga))); }
  function gaJobKick(){
    if(GA_JOB || !gaJobWant()) return;
    const R = ojRevs(), list = ghBaseList().filter(g=> gaInBase(g) && (!gaF(g) || !gaE(g, R)));
    if(!list.length) return;
    list.sort((a, b)=> (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
    const job = GA_JOB = { list, i:0, u:ghMe(), R };
    const tick = ()=>{
      if(GA_JOB!==job) return;
      if(!gaJobWant()){ GA_JOB = null; return; }           // picked up again by the next redraw on Analytics
      if(GA.ttWant){ const w = GA.ttWant; GA.ttWant = null; try{ GA.tt = { k:w.k, T:ttModel(w.base, { result:'', variant:'', ga:'' }) }; }catch(e){ GA.tt = null; } setTimeout(tick, 0); return; }
      const t = performance.now();
      while(job.i < job.list.length && performance.now() - t < 10){ const g = job.list[job.i++]; try{ gaFacts(g, job.u); gaEngine(g, job.u, job.R); const w = gaWyOf(g, job.u); if(w && !w.gap) gaAhOf(g, w); }catch(e){} }
      if(job.i < job.list.length){ gaCountLine(); setTimeout(tick, 0); return; }
      GA_JOB = null;
      GA_FV++;
      gaSoon();
    };
    setTimeout(tick, 0);
  }
  // one redraw for news (the facts job ended): at most once a second; gaSoonAt(t): a redraw at t (an earlier one wins)
  var GA_SOON_T = 0;
  function gaSoon(){ gaSoonAt(Math.max(Date.now(), GA_SOON_AT + 1000)); }
  function gaSoonAt(t){
    if(currentView!=='history') return;
    if(GA_SOON){ if(GA_SOON_T <= t) return; clearTimeout(GA_SOON); }
    GA_SOON_T = t;
    GA_SOON = setTimeout(()=>{ GA_SOON = 0; GA_SOON_AT = Date.now(); if(currentView==='history' && (gaOn() || GH_FILTERS.ga)) ghRender(); }, Math.max(0, t - Date.now()));
  }
  // the count line while the facts are read (no redraw: the cards wait for the job's end)
  function gaCountLine(){
    const md = GA.model;
    if(!gaOn() || !md || md.loading) return;
    let read = 0;
    md.W.forEach(e=>{ if(gaF(e.g)) read++; });
    const el = document.getElementById('gh-count'), t = gaCountWords(md, read);
    if(el && el.textContent!==t) el.textContent = t;
  }
  try{ document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && gaJobWant()) gaJobKick(); }); }catch(e){}
  (function gaWireChip(){
    const l = document.getElementById('gh-ga-l'), x = document.getElementById('gh-ga-x');
    if(l) l.addEventListener('click', ()=>{ if(GH_UI.view==='games') ghoSetView('analytics'); });
    if(x) x.addEventListener('click', ()=>{ if(GH_UI.view==='games'){ ghSetFilters({ ga:'' }); ctFocusList(); } });
  })();
  // ---- the tests (spec 5.3): when a sentence may call a gap real ----
  // a tally of results: n, W, D, L (and x: the ratings' expected points, when kept)
  function gaT(){ return { n:0, W:0, D:0, L:0 }; }
  function gaAdd(t, r){ t.n++; if(r==='win') t.W++; else if(r==='draw') t.D++; else t.L++; return t; }
  function gaSc(t){ return t && t.n ? (t.W + t.D/2) / t.n : null; }          // 0..1
  function gaPv(t){ const p = gaSc(t); return Math.max(0.05, (t.W + t.D/4) / t.n - p*p); }    // per-game variance, floored
  // score, group A against group B (draws count half); b: the baseline gap in points (White's usual edge); k: the bar
  var GA_EPS = 1e-9;                // the bars are met exactly at their edge (5.0 points from 59% - 50% is 4.9999... in floats)
  function gaTestScore(a, b, base, k){
    if(!a || !b || !a.n || !b.n) return { pass:false, z:0, gap:null, d:null };
    const pA = gaSc(a), pB = gaSc(b), se = Math.sqrt(gaPv(a)/a.n + gaPv(b)/b.n) * 100, gap = (pA - pB) * 100, d = gap - (base || 0);
    return { pass:a.n >= 20 && b.n >= 20 && Math.abs(d) >= 5 - GA_EPS && Math.abs(d) >= k*se - GA_EPS, z:se > 0 ? Math.abs(d)/se : 0, gap, d, se, n:a.n + b.n };
  }
  // points vs ratings, one band against the rest: a, b tallies with x (expected points); the per-game variance as above
  function gaTestBand(a, b, k){
    if(!a || !b || !a.n || !b.n) return { pass:false, z:0, diff:null };
    const rA = ((a.W + a.D/2) - a.x) / a.n, rB = ((b.W + b.D/2) - b.x) / b.n, se = Math.sqrt(gaPv(a)/a.n + gaPv(b)/b.n) * 100, diff = (rA - rB) * 100;
    return { pass:a.n >= 20 && b.n >= 20 && Math.abs(diff) >= 5 - GA_EPS && Math.abs(diff) >= k*se - GA_EPS, z:se > 0 ? Math.abs(diff)/se : 0, diff, se, n:a.n + b.n };
  }
  // two shares of the same n games (behind vs ahead on the clock)
  function gaTestShare(p1, p2, n){
    const d = p1 - p2, q = n > 0 ? (p1 + p2 - d*d) / n : 0, se = q > 0 ? Math.sqrt(q) : 0;
    return { pass:n >= 20 && Math.abs(d) >= 0.10 - GA_EPS && Math.abs(d) >= 2*se - GA_EPS, z:se > 0 ? Math.abs(d)/se : 0, d:d*100, n };
  }
  // means (per-game accuracy, one source): xs, ys arrays
  function gaTestMean(xs, ys){
    const m = (a)=> a.reduce((s, v)=> s + v, 0) / a.length;
    const sd = (a, mu)=> Math.max(5, Math.sqrt(a.reduce((s, v)=> s + (v - mu)*(v - mu), 0) / Math.max(1, a.length - 1)));
    if(!xs.length || !ys.length) return { pass:false, z:0, gap:null };
    const a = m(xs), b = m(ys), se = Math.sqrt(sd(xs, a)**2/xs.length + sd(ys, b)**2/ys.length), gap = a - b;
    return { pass:xs.length >= 10 && ys.length >= 10 && Math.abs(gap) >= 3 - GA_EPS && Math.abs(gap) >= 2*se - GA_EPS, z:se > 0 ? Math.abs(gap)/se : 0, gap, n:xs.length + ys.length };
  }
  // What stands out's stricter bars: z 2.5 for a fixed pair, 3.0 for a pick
  function gaOutOk(s){ return !!s && s.bold && !s.partial && s.z >= (s.pick ? 3.0 : 2.5) - GA_EPS; }

  // ---- words ----
  function gaPctT(t){ return t && t.n >= GHO_MIN ? Math.round(gaSc(t)*100)+'%' : ''; }
  function gaWinWords(v){ return !v ? 'all dates' : v==='year' ? 'this year' : 'the last '+v+' days'; }
  function gaBeforeWords(v){ return v==='year' ? 'the same stretch before it' : 'the '+v+' days before'; }
  var GA_SPEED_W = { ultraBullet:'UltraBullet', bullet:'Bullet', blitz:'Blitz', rapid:'Rapid', classical:'Classical', correspondence:'Daily' };
  function gaSpeedW(s){ return GA_SPEED_W[s] || String(s || ''); }
  function gaSign(x, dp){ const v = Number(x.toFixed(dp || 0)); return (v > 0 ? '+' : v < 0 ? '\u2212' : '')+Math.abs(v).toFixed(dp || 0); }

  // ---- what's loaded (spec 4.4): a window that, or whose window before, reaches past it is "partly loaded" ----
  function gaLoaded(){
    const site = GH_UI.site, L = { li:null, liMiss:false, cc:false, ccBusy:false, ccMiss:null, liOff:false };
    if(site!=='chesscom'){
      if(!getLichessToken()) L.liOff = ghCcUp() && !!ccUser();
      else if(!GH_STATE.exhausted){
        let o = Infinity;
        GH_STATE.games.forEach(g=>{ const at = Number(g.createdAt) || 0; if(at && at < o) o = at; });
        L.li = o===Infinity ? Infinity : o;
        L.liN = GH_STATE.games.length;
      }
    }
    if(site!=='lichess' && ghCcUp() && ccUser()){
      L.cc = true;
      L.ccBusy = ghCcBusy();
      if(!ccFinal()){
        const miss = (CC.archives || []).filter(ym=> !CC.months.has(ym));
        L.ccMiss = miss.map(ym=>{ const m = /^(\d{4})\/(\d{2})$/.exec(ym); return m ? Date.UTC(+m[1], +m[2], 1) : 0; });      // each missing month's end
        const have = (CC.archives || []).filter(ym=> CC.months.has(ym)).sort();
        L.ccBack = have.length ? have[0] : '';
      }
    }
    return L;
  }
  function gaPartialAt(L, start){
    if(L.li!=null && start < L.li) return true;
    if(L.cc && (L.ccBusy || (L.ccMiss && L.ccMiss.some(end=> end > start)))) return true;
    return false;
  }

  // ---- the model: one loop over the tab's games at gaNow(), from cached facts only (no replay, no DOM) ----
  function gaEntry(g, u, at){
    const res = ghGameResult(g, u);
    return { g, at, res, pt:res==='win' ? 1 : res==='draw' ? 0.5 : 0, color:ghMyColor(g, u)==='white' ? 'white' : 'black', site:g.site==='cc' ? 'cc' : 'li', speed:g.speed || '' };
  }
  function gaModel(base){
    const u = ghMe(), now = gaNow(), F = GH_FILTERS;
    const f = Object.assign({}, F, { result:'', ck:'', variant:'', ga:'' });
    const f0 = Object.assign({}, f, { date:'', speed:'' });
    const B = base.filter(gaInBase);
    const v = f.date || '', from = gaFrom(v, now), pw = gaPrev(v, now);
    const md = { u, now, f, v, from, pw, nBase:base.length, nB:B.length, A:[], W:[], P:[], sp:new Map(), spAll:0, say:{}, loading:!base.length && ghTabBusy() };
    // the usual card counts the window with the Opening's job filter left out (its number opens Below your usual)
    const fu = f.oj ? Object.assign({}, f0, { oj:'' }) : null;
    if(fu) md.Wou = [];
    B.forEach(g=>{
      if(fu){ const at = Number(g.createdAt) || 0; if(at >= from && !(f.speed && g.speed!==f.speed) && ghMatch(g, u, fu)) md.Wou.push(gaEntry(g, u, at)); }
      if(!ghMatch(g, u, f0)) return;
      const at = Number(g.createdAt) || 0, inW = at >= from;
      if(inW){ md.spAll++; md.sp.set(g.speed, (md.sp.get(g.speed) || 0) + 1); }
      if(f.speed && g.speed!==f.speed) return;
      const e = gaEntry(g, u, at);
      md.A.push(e);
      if(inW) md.W.push(e);
      else if(pw && at >= pw[0] && at < pw[1]) md.P.push(e);
    });
    md.hash = gnFnv(md.A.map(e=> e.g.id+e.res[0]).join(','));
    // facts read for the window's games (tier 1): the cards that need them wait for the rest
    md.unread = 0;
    md.W.forEach(e=>{ e.x = gaF(e.g); if(!e.x) md.unread++; });
    md.P.forEach(e=>{ e.x = gaF(e.g); });
    md.L = gaLoaded();
    md.partial = !!v ? gaPartialAt(md.L, from) || (pw ? gaPartialAt(md.L, pw[0]) : false) : gaPartialAt(md.L, 0);
    gaModelResults(md);
    gaModelColor(md);
    gaModelUsual(md);
    gaModelClock(md);
    gaModelMates(md);
    gaModelPc(md);
    gaModelMm(md);
    gaModelMarks(md, base);
    gaModelMore(md);
    gaModelWhy(md);
    gaModelBf(md, base);
    gaModelWd(md);
    gaModelOut(md);
    md.countText = gaCountWords(md);
    return md;
  }
  // "212 games against people \u00b7 last 30 days \u00b7 blitz", with "\u00b7 reading 1,200 of 2,253" while facts are read
  function gaCountWords(md, read){
    if(md.loading) return '';
    const bits = [ghoN(md.W.length, 'game')+' against people'];
    if(md.v) bits.push(md.v==='year' ? 'this year' : 'last '+md.v+' days');
    if(md.f.speed) bits.push(gaSpeedW(md.f.speed).toLowerCase());
    if(md.f.color) bits.push('as '+(md.f.color==='white' ? 'White' : 'Black'));
    if(md.f.rated) bits.push(md.f.rated);
    if(md.L.liOff && GH_UI.site==='all') bits.push('chess.com only: Lichess not connected');
    const r = read==null ? md.W.length - md.unread : read;
    if(r < md.W.length) bits.push('reading '+r.toLocaleString('en-US')+' of '+md.W.length.toLocaleString('en-US'));
    return bits.join(' \u00b7 ');
  }
  // Results by window (6.2): every window whatever the Date (the table ignores it), the window before each
  function gaModelResults(md){
    const now = md.now, wins = GA_WINS.slice();
    if(md.v==='year') wins.splice(5, 0, ['year', 'This year', 'This year', 0]);
    md.rows = wins.map(([val, chip, words])=>{
      const wf = gaFrom(val, now), wp = gaPrev(val, now), t = gaT(), b = gaT();
      md.A.forEach(e=>{ if(e.at >= wf) gaAdd(t, e.res); else if(wp && e.at >= wp[0] && e.at < wp[1]) gaAdd(b, e.res); });
      const part = gaPartialAt(md.L, wf), bpart = wp ? gaPartialAt(md.L, wp[0]) : false;
      const r = { val, chip, words, t, b:wp ? b : null, part, bpart, cur:val===md.v };
      r.test = wp ? gaTestScore(t, b, 0, 2) : null;
      r.ok = !!r.test && r.test.pass && !part && !bpart;           // the change takes a color (the test passed, both loaded)
      return r;
    });
    md.win = gaT();
    md.W.forEach(e=> gaAdd(md.win, e.res));
    md.prev = gaT();
    md.P.forEach(e=> gaAdd(md.prev, e.res));
    // the window's speeds (Speed chip on All): 5+ games each
    const bySp = new Map();
    md.W.forEach(e=>{ if(!bySp.has(e.speed)) bySp.set(e.speed, gaT()); gaAdd(bySp.get(e.speed), e.res); });
    md.bySpeed = Array.from(bySp.entries()).filter(([, t])=> t.n >= GHO_MIN).sort((a, b)=> b[1].n - a[1].n || GH_SPEED_ORDER.indexOf(a[0]) - GH_SPEED_ORDER.indexOf(b[0]));
    md.bySpeedAll = bySp;
    // ratings, rated games only, per site and speed: before the window's first, after its last (most games first, 3 at most)
    const rk = new Map();
    md.W.forEach(e=>{
      if(!e.g.rated) return;
      const k = e.site+'|'+e.speed;
      if(!rk.has(k)) rk.set(k, []);
      rk.get(k).push(e);
    });
    md.ratings = Array.from(rk.entries()).map(([k, L])=>{
      L = L.slice().sort((a, b)=> a.at - b.at);
      const first = L[0], last = L[L.length - 1], P0 = ghPlayers(first.g, md.u), P1 = ghPlayers(last.g, md.u);
      const start = Number(P0.mine.rating);
      let end = null;
      if(last.site==='cc'){ const a = last.g.ccAfter && last.g.ccAfter[last.color]; if(typeof a==='number') end = a; }
      else if(typeof P1.mine.ratingDiff==='number' && isFinite(Number(P1.mine.rating))) end = Number(P1.mine.rating) + P1.mine.ratingDiff;
      return { site:first.site, speed:first.speed, n:L.length, start, end };
    }).filter(r=> isFinite(r.start) && r.end!=null).sort((a, b)=> b.n - a.n).slice(0, 3);
    // the sentence: R1 this window vs the one before (k 2, a day window or This year, neither partly loaded); R2 a speed vs
    // your other games (k 2.5, Speed on All); the highest z of those that pass; else the fallback fact
    const C = [];
    const cur = md.rows.find(r=> r.cur);
    if(md.v && cur && cur.test && cur.test.pass && !cur.part && !cur.bpart){
      C.push({ t:'You score '+Math.round(gaSc(cur.t)*100)+'% in '+gaWinWords(md.v)+', '+Math.round(gaSc(cur.b)*100)+'% in '+gaBeforeWords(md.v)+'.', z:cur.test.z, n:cur.test.n, pick:false, kind:'test', bold:true });
    }
    if(!md.f.speed){
      bySp.forEach((t, s)=>{
        const o = gaT();
        bySp.forEach((t2, s2)=>{ if(s2!==s){ o.n += t2.n; o.W += t2.W; o.D += t2.D; o.L += t2.L; } });
        const x = gaTestScore(t, o, 0, 2.5);
        if(x.pass && !md.partial) C.push({ t:'You score '+Math.round(gaSc(t)*100)+'% in '+gaSpeedW(s).toLowerCase()+', '+Math.round(gaSc(o)*100)+'% in your other games.', z:x.z, n:x.n, pick:true, kind:'test', bold:true });
      });
    }
    C.sort((a, b)=> b.z - a.z || b.n - a.n);
    const w = md.win;
    md.say['ga-res'] = C[0] || { t:ghoN(w.n, 'game')+': '+w.W+' won, '+w.D+' drawn, '+w.L+' lost'+(w.n >= GHO_MIN ? ' (score '+Math.round(gaSc(w)*100)+'%)' : '')+'.', kind:'fact', bold:false };
  }
  // Am I scoring worse with one color? (6.3)
  function gaModelColor(md){
    const T = { white:gaT(), black:gaT() }, Pv = { white:gaT(), black:gaT() }, S = new Map(), OJ = { white:{ n:0, done:0 }, black:{ n:0, done:0 } };
    const oj = ojReady();
    md.W.forEach(e=>{
      gaAdd(T[e.color], e.res);
      const k = e.speed+'|'+e.color;
      if(!S.has(k)) S.set(k, gaT());
      gaAdd(S.get(k), e.res);
      if(oj){ const r = ojOf(e.g); if(r && (r.k==='done' || r.k==='not')){ OJ[e.color].n++; if(r.k==='done') OJ[e.color].done++; } }
    });
    md.P.forEach(e=> gaAdd(Pv[e.color], e.res));
    // by speed: speeds with 5+ games for each color (shown when 2+ such speeds and the Speed chip is on All), most games first
    const sp = [];
    (md.bySpeedAll || new Map()).forEach((t, s)=>{ const w = S.get(s+'|white'), b = S.get(s+'|black'); if(w && b && w.n >= GHO_MIN && b.n >= GHO_MIN) sp.push({ s, w, b, n:w.n + b.n }); });
    sp.sort((a, b)=> b.n - a.n);
    const one = md.f.color || '';
    md.col = { T, Pv, sp:!md.f.speed && sp.length >= 2 ? sp.slice(0, 3) : [], oj:OJ, ojOn:oj, one };
    if(one){ md.say['ga-col'] = { t:'', kind:'none', bold:false }; return; }
    const x = gaTestScore(T.white, T.black, 4, 2);
    const hi = gaSc(T.white) >= gaSc(T.black) ? 'white' : 'black', lo = hi==='white' ? 'black' : 'white', W = (c)=> c==='white' ? 'White' : 'Black';
    if(x.pass && !md.partial) md.say['ga-col'] = { t:'You score '+Math.round(gaSc(T[hi])*100)+'% with '+W(hi)+' and '+Math.round(gaSc(T[lo])*100)+'% with '+W(lo)+'.', z:x.z, n:x.n, pick:false, kind:'test', bold:true };
    else {
      const p = (c)=> T[c].n >= GHO_MIN ? ' ('+Math.round(gaSc(T[c])*100)+'%)' : '';
      md.say['ga-col'] = { t:ghoN(T.white.n, 'game')+' with White'+p('white')+', '+T.black.n+' with Black'+p('black')+'.', kind:'fact', bold:false };
    }
  }
  // Am I down a lot on the clock? (6.4) Waits for the facts job (tier 1) on the window's games.
  function gaModelClock(md){
    const K = md.clk = { wait:md.unread > 0, n:md.W.length };
    if(K.wait) return;
    const G = [], all = gaT(), tt = gaT(), rest = gaT(), at20 = { b:gaT(), e:gaT(), a:gaT() };
    let corr = 0, inc = 0, losses = 0, lostT = 0, lta = 0, wins = 0, wonT = 0;
    const byTc = new Map();
    md.W.forEach(e=>{
      const x = e.x;
      if(gaCorr(e.g)){ corr++; return; }
      if(!x || !x.clk){ inc++; return; }
      G.push(e);
      gaAdd(all, e.res);
      gaAdd(x.tt ? tt : rest, e.res);
      if(e.res==='loss'){ losses++; if(e.g.status==='outoftime'){ lostT++; if(x.mat!=null && x.mat >= 3) lta++; } }
      if(e.res==='win'){ wins++; if(e.g.status==='outoftime') wonT++; }
      const g20 = x.gap[20];
      if(g20!=null) gaAdd(g20 <= -0.1 ? at20.b : g20 >= 0.1 ? at20.a : at20.e, e.res);
      const tc = ghTcKey(e.g);
      if(!byTc.has(tc)) byTc.set(tc, { tc, n:0, cp:{ 20:[], 30:[], 40:[] } });
      const c = byTc.get(tc);
      c.n++;
      [20, 30, 40].forEach(N=>{ if(x.gap[N]!=null) c.cp[N].push([x.gap[N], x.gs[N]]); });
    });
    Object.assign(K, { G, all, tt, rest, at20, corr, inc, losses, lostT, lta, wins, wonT });
    // per time control: your 3 most-played with 10+ games reaching move 20; each checkpoint's behind share and median gap
    const tcs = Array.from(byTc.values()).filter(c=> c.cp[20].length >= 10).sort((a, b)=> b.cp[20].length - a.cp[20].length || b.n - a.n);
    tcs.forEach(c=>{
      c.cell = {};
      [20, 30, 40].forEach(N=>{
        const L = c.cp[N];
        if(L.length < 10){ c.cell[N] = null; return; }
        const s = L.map(y=> y[1]).sort((a, b)=> a - b), mid = s.length >> 1, med = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
        c.cell[N] = { n:L.length, behind:L.filter(y=> y[0] <= -0.1).length, ahead:L.filter(y=> y[0] >= 0.1).length, med:med*100 };
      });
    });
    K.tcs = tcs.slice(0, 3);
    K.top = tcs[0] || null;
    // the sentence (highest z of those that pass), else lost on time while up material (3+), else the fallback
    const C = [];
    const k1 = gaTestScore(tt, rest, 0, 2);
    if(k1.pass) C.push({ t:'You scored '+Math.round(gaSc(tt)*100)+'% in the '+tt.n+' games where your clock fell under 10%, '+Math.round(gaSc(rest)*100)+'% in the rest.', z:k1.z, n:k1.n, pick:false, kind:'test', bold:true });
    if(K.top){
      const c = K.top.cell[20], p1 = c.behind / c.n, p2 = c.ahead / c.n, k2 = gaTestShare(p1, p2, c.n), tl = ghTcLabelKey(K.top.tc);
      if(k2.pass) C.push({ t:'After 20 moves each in your '+tl+' games, you were '+(p1 >= p2 ? 'behind on the clock in '+Math.round(p1*100)+'% and ahead in '+Math.round(p2*100)+'%.' : 'ahead on the clock in '+Math.round(p2*100)+'% and behind in '+Math.round(p1*100)+'%.'), z:k2.z, n:c.n, pick:false, kind:'test', bold:true });
    }
    const other = gaT();
    ['e', 'a'].forEach(k=>{ const t = at20[k]; other.n += t.n; other.W += t.W; other.D += t.D; other.L += t.L; });
    const k3 = gaTestScore(at20.b, other, 0, 2);
    if(k3.pass) C.push({ t:'You scored '+Math.round(gaSc(at20.b)*100)+'% when you were behind on the clock after 20 moves, '+Math.round(gaSc(other)*100)+'% otherwise.', z:k3.z, n:k3.n, pick:false, kind:'test', bold:true });
    C.forEach(c=>{ c.partial = md.partial; });
    C.sort((a, b)=> b.z - a.z || b.n - a.n);
    K.lta3 = lta >= 3 ? { t:'You lost '+lta+' games on time while up 3 or more points of material.', kind:'count', bold:true } : null;
    md.say['ga-clk'] = C.find(c=> !c.partial) || K.lta3 || { t:!G.length ? 'No games with clocks here.' : !losses ? 'No losses in your '+ghoN(G.length, 'game')+' with clocks.'
      : (losses===1 ? (lostT ? 'Your 1 loss in games with clocks was on time.' : 'Your 1 loss in games with clocks was not on time.') : lostT+' of your '+losses+' losses in games with clocks were on time.'), kind:'fact', bold:false };
    gaModelGo(md);
  }
  // What stands out (6.1): up to 3 sentences, one per card: the missed mates first (when it fired), the card verdicts past the
  // stricter bars (highest z first), then lost on time while up material (3+) in a free slot
  function gaModelOut(md){
    const L = [], s = md.say;
    if(s['ga-mate'] && s['ga-mate'].out) L.push({ id:'ga-mate', t:s['ga-mate'].t });
    const T = GA_CARDS.filter(id=> id!=='ga-mate' && gaOutOk(s[id])).map(id=> ({ id, t:s[id].t, z:s[id].z, n:s[id].n || 0, o:GA_CARDS.indexOf(id) }));
    T.sort((a, b)=> b.z - a.z || b.n - a.n || a.o - b.o);
    T.forEach(x=>{ if(L.length < 3 && !L.some(y=> y.id===x.id)) L.push(x); });
    if(L.length < 3 && md.clk && md.clk.lta3 && !L.some(y=> y.id==='ga-clk')) L.push({ id:'ga-clk', t:md.clk.lta3.t });
    md.out = L;
  }
  // the signature: what the cards show depends on nothing else (no DOM work when it's the same)
  function gaSig(md){ return gaSigB(md)+'|'+gaMmStamp(md); }
  // everything but the rules check's numbers (when only those changed, only the mates card is drawn again)
  function gaSigB(md){
    return [GH_UI.site, JSON.stringify(md.f), Math.floor(ghoBriefNow()/36e5), md.nBase, md.nB, md.A.length, md.W.length, md.P.length, md.hash, md.unread,
      md.loading ? 1 : 0, EG_DONE ? 1 : 0, EG_DONE ? EG.size : -1, GA_FV, OJ_VER, ghMe() || '', gaMarksStamp(md),
      JSON.stringify(md.L), gaPhone() ? 1 : 0, md.ou ? md.ou.stamp : '', md.ou && md.ou.wait ? (OJ_ON ? 1 : 0)+':'+(OJ_NOENG ? 1 : 0) : '', md.pc ? md.pc.auto : '', GH_UI.asub==='blunders' ? 'bf' : '', md.bf ? (GH_UI.asub==='blunders' ? md.bf.sig : md.bf.sigO) : ''].join('|');
  }
  // your marks on the scope's games (spec 9.2): each marked game's id and record, hashed (gaModelMarks)
  function gaMarksStamp(md){ return md.marks ? md.marks.stamp : ''; }
  function gaPhone(){ return !!(window.matchMedia && matchMedia('(max-width:640px)').matches); }
  // what the model reads, as a key that costs a few ms (a redraw with nothing new reuses the model): the site, the Filters, the
  // hour, every game of the tab (id, result, moves, clocks and Lichess's analysis, kept per game object), the facts read (GA_FV,
  // the rules check's records, the phases, the reviews), your marks, what's loaded. Never while the facts job runs
  var GA_GK = new WeakMap();
  function gaGameKey(g){
    const c = GA_GK.get(g), ev = Array.isArray(g._ev) ? g._ev.length : -1, cl = Array.isArray(g.clocks) ? g.clocks.length : -1;
    if(c && c[0]===g.moves && c[1]===g.status && c[2]===g.winner && c[3]===ev && c[4]===cl) return c[5];
    const k = gnFnv(String(g.id)+'|'+(g.status || '')+'|'+(g.winner || '')+'|'+ev+'|'+cl+'|'+String(g.moves || '').length);
    let h = 0;
    for(let i = 0; i < k.length; i++) h = (h*31 + k.charCodeAt(i)) | 0;
    GA_GK.set(g, [g.moves, g.status, g.winner, ev, cl, h]);
    return h;
  }
  function gaRevStamp(){
    const R = ojRevs();
    if(GA.rsR===R) return GA.rs;
    let h = 0;
    for(const id in R){ const e = R[id]; if(e) h = (h*31 + ((Number(e.at) || 0) % 1000000007) + (Number(e.n) || 0) + id.length) | 0; }
    GA.rsR = R; GA.rs = h;
    return h;
  }
  function gaPreKey(base){
    let h = base.length;
    for(let i = 0; i < base.length; i++) h = (h*31 + gaGameKey(base[i])) | 0;
    return [gevVer(), gevReady() ? 1 : 0,          // the scores the cards read (gev*)
      GH_UI.site, JSON.stringify(GH_FILTERS), gaNow(), h, GA_FV, MM_V, EG_DONE ? EG.size : -1, EG_DONE ? 1 : 0, OJ_VER, gaRevStamp(),
      ghMe() || '', gaNotesStamp(), bfExStamp(), gaPhone() ? 1 : 0, JSON.stringify(gaLoaded()), ghTabBusy() ? 1 : 0, GA_DRAW.size,
      // the usual card's own inputs the terms above don't cover (the endgames and scores are: EG gated, OJ_VER): which repertoire,
      // how far the games are sorted into it, the other site's games and noted ones (the usual reads every game you have)
      RP ? RP.hash : '', RP_RES.size, GH_STATE.games.length, ghCcUp() ? ccGames().length : 0, gnSigN(), gaPcAutoOn() ? 1+':'+(HRA_OLD ? 1 : 0)+':'+HRA_FV : ''].join('|');
  }
  // ---- the tab's drawing: chip rows (their own signature), then the cards when the model's signature changed ----
  function gaRender(base){
    const sec = document.getElementById('ga'), t0 = performance.now();
    gaMmLoad();
    if(GA_JOB && GA.model && !ghUserGo && !GA.emp){ gaCountLine(); gaRecDraw(base, null); GA.ms = performance.now() - t0; return; }
    const pk = GA_JOB || !GA.pm ? '' : gaPreKey(base);
    const md = pk && pk===GA.pk && GA.pm ? GA.pm : gaModel(base);       // GA.pm: the model last computed (GA.model: the one drawn)
    GA.pk = pk; GA.pm = md;
    if(md.bf && bfOn() && md.bfS!==bfLive()) gaModelBf(md, base);          // (Blunder Forensics' own part: bf*)
    const cnt = document.getElementById('gh-count'), ct = md.countText;
    if(cnt.textContent!==ct) cnt.textContent = ct;
    const em = gaEmpty(md);
    gaRecDraw(base, em);
    gaDrawChips(md, !em || em.chips);
    const sigB = gaSigB(md)+'|'+(em ? em.t : ''), sig = sigB+'|'+gaMmStamp(md);
    if(sig!==GA.sig || !GA.model){
      const fa = document.activeElement, body = document.getElementById('ga-body');
      const fid = fa && body.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
      // news in the background (a page loaded, a job ended): one rebuild a second at most, one in 3 s while pages still load;
      // what you asked for (a chip, a tab, a filter, a key) is drawn at once, as is the first draw after an empty state
      const hold = GA.model && !GA.emp && !em && !ghUserGo ? (GH_STATE.loading || ghCcBusy() ? 3000 : 1000) : 0, at = GA.drawAt || 0;
      if(hold && (md.unread > 0 || md.eunread > 0)){}              // facts still being read (a review that arrived or was cleared too): the job's end draws the cards
      else if(hold && Date.now() - at < hold) gaSoonAt(at + hold);
      else if(GA.model && !GA.emp && !em && sigB===GA.sigB){ GA.sig = sig; GA.model = md; gaDrawOne(md, 'ga-mate'); }      // the rules check only
      else {
        GA.sig = sig; GA.sigB = sigB; GA.emp = !!em; GA.drawAt = Date.now();
        GA.model = md;
        gaDrawAll(md, em);
      }
      if(fid && GA.model===md){ const el = Array.from(body.querySelectorAll('[data-fid]')).find(x=> x.dataset.fid===fid); if(el && el!==document.activeElement) try{ el.focus({ preventScroll:true }); }catch(e){} }
    } else GA.model.countText = md.countText;
    gaWySync(md, em, sig);
    // the endgames pass still reading: its lines move in place (its end redraws the cards: egEnsure's own redraw)
    if(!EG_DONE && GA.model===md && !GA.emp){ const t = gaPhRead(md); document.querySelectorAll('#ga-body .ga-phr').forEach(p=>{ if(p.textContent!==t) p.textContent = t; }); }
    gaDrawMoments();
    gaDrawPcm();
    gaBack();
    let kick = md.unread > 0 || md.eunread > 0 || md.eunreadP > 0;
    if(!kick && md.W.length && !GA_JOB && (!pk || GA.fk!==pk)){ kick = md.A.some(e=> !gaF(e.g)); if(!kick) GA.fk = pk; }
    if(kick) gaJobKick();
    if(!GA_MM_JOB && (md.mm.wait || GA.mmk!==pk || !pk)) setTimeout(gaMmKick, 0);          // its list in a task of its own
    GA.ms = performance.now() - t0;
  }
  // the tab's empty states (spec 4.5): null when the cards show; chips: whether the Window and Speed rows still show
  function gaEmpty(md){
    // no account at all, or the Lichess tab with no Lichess token: say so, never "Loading" (2026-11-21, Puzzles fold-in 16.1)
    if(!getLichessToken()){
      if(!(ghCcUp() && ccUser())) return { t:'No account connected. Connect Lichess in Settings, or add your chess.com name on the Chess.com tab.', b:['Open Settings', 'settings', 'li'], chips:false };
      if(GH_UI.site==='lichess') return { t:'No Lichess account connected. Connect Lichess in Settings.', b:['Open Settings', 'settings', 'li'], chips:false };
    }
    if(md.loading) return { t:'Loading your games\u2026', chips:false };
    if(!md.nBase) return { t:'No games against people yet.', chips:false };
    if(!md.nB) return { t:'Analytics counts standard games only.', chips:false };
    if(!md.A.length) return { t:'No games match the Filters.', b:['Clear filters', 'clear', ''], chips:true };
    if(!md.W.length){
      const days = (v)=> v==='' ? 1e9 : v==='year' ? (md.now - gaYear0(md.now)) / 864e5 : Number(v), cur = days(md.v);
      const nx = ['30', '90', ''].filter(v=> days(v) > cur).find(v=> md.A.some(e=> e.at >= gaFrom(v, md.now)));
      return { t:'No games in '+gaWinWords(md.v)+'.', b:nx==null ? null : [nx ? 'Show '+nx+' days' : 'Show all dates', 'date', nx], chips:true };
    }
    return null;
  }
  // the Window row (the Filters' Date; 3d ... All, with This year while the Date holds it) and the Speed row (Openings'
  // chips drawn with Analytics' own counts): one Tab stop each, Left and Right move and press
  function gaDrawChips(md, show){
    const rows = document.getElementById('ga-rows'), wr = document.getElementById('ga-win'), sr = document.getElementById('ga-speed');
    rows.hidden = !show;
    if(!show) return;
    const cur = md.v, items = GA_WINS.map(w=> [w[0], w[1], w[2]]);
    if(cur==='year') items.splice(5, 0, ['year', 'This year', 'This year']);
    const n = (val)=>{ const r = md.rows.find(x=> x.val===val); return r ? r.t.n : 0; };
    const sig = cur+'|'+items.map(x=> x[0]+':'+n(x[0])).join(',');
    if(wr.dataset.sig!==sig){
      const fa = document.activeElement, fv = fa && wr.contains(fa) ? fa.dataset.val : null;
      wr.dataset.sig = sig;
      wr.textContent = '';
      items.forEach(([val, chip, words])=>{
        const on = val===cur, c = n(val), b = ghEl('button', 'toggle'+(on ? ' active' : ''));
        b.type = 'button'; b.dataset.act = 'win'; b.dataset.val = val;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
        b.appendChild(document.createTextNode(chip));
        b.appendChild(ghEl('span', 'ghv-chip-n', c.toLocaleString('en-US')));
        b.setAttribute('aria-label', words+': '+ghoN(c, 'game'));
        wr.appendChild(b);
      });
      if(fv!=null){ const kids = Array.from(wr.children), b = kids.find(x=> x.dataset.val===cur) || kids.find(x=> x.dataset.val===fv); if(b) try{ b.focus({ preventScroll:true }); }catch(e){} }
    }
    const sp = md.f.speed || '';
    ghvChips(sr, [['', 'All', md.spAll]].concat(GHO_SPEEDS.filter(([s])=> md.sp.get(s) || s===sp).map(([s, w])=> [s, w, md.sp.get(s) || 0])));
    const kids = Array.from(sr.children);
    if(!kids.some(b=> b.getAttribute('aria-pressed')==='true') && kids[0]) kids[0].tabIndex = 0;
    kids.forEach(b=>{ const t = b.getAttribute('aria-pressed')==='true' ? 0 : -1; if(b.tabIndex!==t) b.tabIndex = t; });
  }
