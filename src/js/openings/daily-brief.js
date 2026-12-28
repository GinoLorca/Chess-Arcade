  // ---- the daily brief (step 2, 2026-10-31). Your last 7 days of the games the Openings tab counts (the filters you
  // set apply); fewer than 5 games in them, your last 10 instead. A big number with a ring, cycling (every 7 s; still for
  // reduced motion, and once you pick one) through the ones that say most, starting with the furthest from your usual;
  // under the cards, a few facts, each naming one move, line or opening and opening it. The user's choices: score,
  // prep depth, kept to prep, accuracy and games; unprepared, forgot your line, underperforming, seen a lot lately, the
  // latest game's opening, middlegame drop-off (reviewed games only) and your notes. ----
  var GHO_NOW = 0;                                    // a test's clock (0: now)
  var GHO_BRIEF = { stats:[], i:0, user:false, facts:[], allFacts:false, timer:0, key:'', mg:null, model:null, work:[] };
  const GHO_FACTS_N = 4;
  function ghoBriefNow(){ return GHO_NOW || Date.now(); }
  // a ring: a fraction f of the circle in the accent, the rest a track; or arcs (wins, draws, losses); gap: a sliver
  // of track between arcs (the CLAMP letters, side by side in colors that can sit close)
  function ghoRing(parts, gap){
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), R = 40, C = 2*Math.PI*R;
    svg.setAttribute('viewBox', '0 0 100 100');
    const arc = (col, from, len)=>{
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', '50'); c.setAttribute('cy', '50'); c.setAttribute('r', String(R)); c.setAttribute('fill', 'none');
      c.setAttribute('stroke-width', '11'); c.style.stroke = col;
      c.setAttribute('stroke-dasharray', (len*C).toFixed(2)+' '+C.toFixed(2));
      c.setAttribute('stroke-dashoffset', (-from*C).toFixed(2));
      c.setAttribute('transform', 'rotate(-90 50 50)');
      svg.appendChild(c);
    };
    arc('var(--line)', 0, 1);
    let at = 0;
    parts.forEach(([col, f])=>{ f = Math.max(0, Math.min(1, f)); if(f > 0) arc(col, at, gap ? Math.max(0.004, f - gap) : f); at += f; });
    return svg;
  }
  function ghoSignedTxt(x, dp){ const v = Math.abs(x).toFixed(dp); return (x > 0 ? '+' : x < 0 ? '\u2212' : '\u00b1')+v; }
  function ghoBriefWindow(all){
    const now = ghoBriefNow(), from = now - 7*86400e3;
    const wk = all.filter(e=> e.at >= from && e.at <= now + 6e4);
    if(wk.length >= 5) return { list:wk, week:true, label:'Your last 7 days' };
    const last = all.slice().sort((a, b)=> b.at - a.at).slice(0, 10);
    return { list:last, week:false, label:'Your last '+ghoN(last.length, 'game'), note:'Fewer than 5 in the last 7 days' };
  }
  function ghoBriefStats(W, all, rep, week){
    const out = [], m = ghoMetrics(W), mu = ghoMetrics(all);
    // score
    out.push({ k:'score', dot:'Score', big:ghoPct(m.score), what:'Your score',
      vs:m.W+' won, '+m.D+' drawn, '+m.L+' lost \u00b7 your usual '+ghoPct(mu.score),
      fig:[['var(--good)', m.n ? m.W/m.n : 0], ['var(--ink-soft)', m.n ? m.D/m.n : 0], ['var(--bad)', m.n ? m.L/m.n : 0]], d:Math.abs(m.score - mu.score)/10 });
    if(rep){
      const inRep = (e)=> e.r && (e.r.kind==='chapter' || e.r.kind==='trunk');
      const R = W.filter(inRep), RU = all.filter(inRep);
      if(R.length){
        const avg = (L)=> L.reduce((s, e)=> s + e.r.prepPly/2, 0)/Math.max(1, L.length);
        const reachL = R.filter(e=> e.r.kind==='chapter' && e.r.lineEnd), reach = reachL.length ? reachL.reduce((s, e)=> s + Math.min(1, e.r.prepPly/e.r.lineEnd), 0)/reachL.length : null;
        const p = avg(R), pu = avg(RU);
        out.push({ k:'prep', dot:'Prep', big:p.toFixed(1), what:'Moves of prep, on average',
          vs:(reach!=null ? 'Games got '+Math.round(100*reach)+'% of the way through your lines. ' : '')+'Your usual '+pu.toFixed(1)+' moves',
          fig:[['var(--brass-soft)', reach!=null ? reach : 0]], d:Math.abs(p - pu)/1.5 });
        const kept = (L)=> L.filter(e=> e.r.left && e.r.left.who!=='you').length;
        const kw = kept(R), ku = kept(RU);
        out.push({ k:'kept', dot:'Kept to prep', big:kw+' of '+R.length, what:'Kept to your prep',
          vs:'Games where you never left your line first \u00b7 your usual '+ghoPct(100*ku/Math.max(1, RU.length)),
          fig:[['var(--brass-soft)', kw/R.length]], d:Math.abs(100*kw/R.length - 100*ku/Math.max(1, RU.length))/10 });
      }
    }
    const A = W.filter(e=> e.acc!=null), AU = all.filter(e=> e.acc!=null), cc = GH_UI.site==='chesscom';
    if(A.length){
      const a = A.reduce((s, e)=> s + e.acc, 0)/A.length, au = AU.reduce((s, e)=> s + e.acc, 0)/AU.length;
      // the Chess.com tab's accuracies are chess.com's own (ghoEntries); the others, Chess Arcade's review
      out.push({ k:'acc', dot:'Accuracy', big:String(Math.round(a)), what: cc ? 'chess.com accuracy, in '+ghoN(A.length, 'game')+' that have one' : 'Accuracy, in '+ghoN(A.length, 'reviewed game'),
        vs:'Your usual '+Math.round(au)+(cc ? ' (chess.com\u2019s accuracy)' : ' (Chess Arcade\u2019s review)'), fig:[['var(--brass-soft)', a/100]], d:Math.abs(a - au)/5 });
    }
    // games, and how they went
    const span = all.length ? Math.max(7, (ghoBriefNow() - Math.min(...all.map(e=> e.at)))/86400e3) : 7;
    // the last 10 games (a quiet week): over how many days they were played, beside the weekly rate
    const wd = W.length ? Math.max(1, Math.round((Math.max(...W.map(e=> e.at)) - Math.min(...W.map(e=> e.at)))/86400e3)) : 0;
    out.push({ k:'games', dot:'Games', big:String(W.length), what:W.length===1 ? 'Game' : 'Games',
      vs:(week ? '' : 'Played over '+ghoN(wd, 'day')+'. ')+'Usually about '+Math.round(all.length/span*7)+' a week', fig:[['var(--good)', m.n ? m.W/m.n : 0], ['var(--ink-soft)', m.n ? m.D/m.n : 0], ['var(--bad)', m.n ? m.L/m.n : 0]], d:0 });
    // CLAMP (2026-11-02): the letter in most of these games you marked, against all your marked games here (ctBriefOf)
    const cb = ctBriefOf(W, all);
    if(cb){
      const K = CLAMP_BY[cb.ch], tot = CLAMP_K.reduce((t, X)=> t + cb.n[X.ch], 0);
      const by = CLAMP_K.filter(X=> cb.n[X.ch]).sort((a, b)=> (b.ch===cb.ch) - (a.ch===cb.ch) || cb.n[b.ch] - cb.n[a.ch]);      // the letter in the middle first, then most first (a tie in CLAMP order)
      const sW = cb.n[cb.ch]/cb.MW.length, sU = cb.MA.filter(x=> ctHas(x, cb.ch)).length/cb.MA.length, same = cb.MA.length===cb.MW.length;
      out.push({ k:'clamp', dot:'CLAMP', big:cb.n[cb.ch]+' of '+cb.MW.length, what:(cb.MW.length===1 ? 'marked game had ' : 'marked games had ')+K.what,
        vs:'Your marks'+(week ? ' this week' : '')+': '+by.map(X=> X.ch+' '+cb.n[X.ch]).join(' \u00b7 ')+'.'+(same ? '' : ' Usually '+ctRate(sU, cb.ch)+'.'),
        fig:by.map(X=> [X.color, cb.n[X.ch]/tot]), gap:by.length > 1 ? 0.012 : 0, mid:{ ch:K.ch, color:K.color }, d:same ? 0 : Math.abs(sW - sU)*10 });
    }
    return out;
  }
  function ghoBriefShow(i, user, anim){
    const B = GHO_BRIEF, S = B.stats;
    if(!S.length) return;
    B.i = ((i % S.length) + S.length) % S.length;
    if(user) B.user = true;
    const st = S[B.i], hero = document.getElementById('gho-brief-hero');
    hero.setAttribute('aria-live', user || B.user ? 'polite' : 'off');   // the 7 s cycle is never read out; a number you pick is (a redraw keeps it)
    const fig = document.getElementById('gho-brief-fig');
    fig.textContent = ''; fig.appendChild(ghoRing(st.fig, st.gap));
    if(st.mid){ const c = ghEl('span', 'gho-brief-mid', st.mid.ch); c.style.color = st.mid.color; fig.appendChild(c); }     // CLAMP: its top letter
    document.getElementById('gho-brief-big').textContent = st.big;
    document.getElementById('gho-brief-what').textContent = st.what;
    document.getElementById('gho-brief-vs').textContent = st.vs;
    document.querySelectorAll('#gho-brief-dots .gho-brief-dot').forEach((b, j)=> b.setAttribute('aria-pressed', j===B.i ? 'true' : 'false'));
    if(anim!==false){ hero.classList.remove('is-in'); void hero.offsetWidth; hero.classList.add('is-in'); }
  }
  // the next number every 7 s, while the brief is on screen and you haven't picked one; never for reduced motion
  function ghoBriefTick(){
    const B = GHO_BRIEF, box = document.getElementById('gho-brief');
    if(B.user || B.stats.length < 2 || !box || box.hidden || document.hidden || currentView!=='history' || !ghoOn()) return;
    if(box.matches(':hover') || box.contains(document.activeElement)) return;
    ghoBriefShow(B.i + 1, false);
  }
  function ghoBriefTimer(on){
    const B = GHO_BRIEF;
    const still = typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(on && !still && !B.timer) B.timer = setInterval(ghoBriefTick, 7000);
    if((!on || still) && B.timer){ clearInterval(B.timer); B.timer = 0; }
  }
  // the facts under the cards: each { tag, cls, text (parts: strings or [move] in bold), acts: [{ t, go | href }] }
  function ghoBriefFacts(W, rep, week, all){
    const F = [], when = (n)=> (n===1 ? 'once' : n===2 ? 'twice' : n+' times')+(week ? ' this week' : ' in these games');
    const games = (rep)=> ()=> ghoApply(week ? { rep, date:'7' } : { rep });
    const GT = week ? 'Games' : 'All games';                        // the last 10 games aren't a date range: the link opens every game there
    const inRep = W.filter(e=> e.r && (e.r.kind==='chapter' || e.r.kind==='trunk' || e.r.kind==='outside'));
    // the latest game's opening ("in your openings" when your newest game isn't in them)
    const last = inRep.slice().sort((a, b)=> b.at - a.at)[0], newest = W.slice().sort((a, b)=> b.at - a.at)[0];
    if(last){
      const t = hpTexts({ game:last.g, main:[] }, last.r), L = last.r.left || {}, acts = [];
      const at = (L.who==='you' || L.who==='opp') && L.atPly!=null ? L.atPly : null;
      acts.push({ t:at!=null ? 'Review from '+rpMoveText(at, L.played) : 'Review', go:()=> ghOpenGame(last.g, at!=null ? { at:{ ply:at + 1 } } : undefined) });
      const l = rpLineFor(last.r);
      if(l){ acts.push({ t:'Learn', line:l, mode:'learn' }); acts.push({ t:'Practice', line:l, mode:'practice' }); }   // always both (2026-11-09)
      const vs = ghoOppOf(last.g), named = vs && (t.left || '').indexOf(vs)>=0;
      F.push({ tag:last===newest ? 'Latest game' : 'Latest in your openings', text:[(vs && !named ? 'vs '+vs+': ' : '')+t.name+(t.sub || '')+'. ', [t.depth, t.left].filter(Boolean).join(' ')], acts });
    }
    const cf = ctBriefFact(W, week);            // a CLAMP letter again (2026-11-02)
    if(cf) F.push(cf);
    const bf = blBriefFact(all || W);           // your blunders (2026-11-23): right after it
    if(bf) F.push(bf);
    const tf = ttBriefFact();                   // the one Tactics line (2026-11-03): after the CLAMP fact, else after the first fact
    if(tf && (cf || F.length)) F.push(tf);
    if(rep){
      const spots = (who)=>{
        const m = new Map();
        W.forEach(e=>{ const L = e.r && e.r.left; if(!L || L.who!==who || !L.spot || (who==='you' && e.r.kind==='outside')) return; const s = m.get(L.spot) || { L, r:e.r, color:e.color, list:[] }; s.list.push(e); m.set(L.spot, s); });
        return Array.from(m.values()).sort((a, b)=> b.list.length - a.list.length || a.L.atPly - b.L.atPly);
      };
      const where = (s)=> s.r.kind==='chapter' ? 'in '+RP.chs.get(s.r.chapterId).short : s.r.kind==='trunk' ? 'against your '+RP.ops.get(s.r.openingId).name : 'when you have '+(s.color==='white' ? 'White' : 'Black');
      const scope = (s)=> s.r.kind==='chapter' ? 'c.'+s.r.openingId+'.'+s.r.chapterId : s.r.kind==='trunk' ? 't.'+s.r.openingId : 'x.'+(s.color==='black' ? 'b' : 'w');
      const u = spots('opp')[0];
      if(u){
        const acts = [{ t:GT, go:games('s.'+u.L.spot+'.'+scope(u)) }];
        if(u.r.kind==='chapter'){ const c = RP.chs.get(u.r.chapterId); acts.push({ t:'Repertoire Lab', href:'https://repertoirelabs.com/chapter/'+encodeURIComponent(c.openingId)+'/'+encodeURIComponent(c.id) }); }
        acts.push({ t:'Play it out', go:()=> pxFromSpot(u.L, u.list, u.color, where(u), 'fact|Unprepared|Play it out') });
        const uw = ghoWho(u.list);
        F.push({ tag:'Unprepared', cls:'is-bad', text:[[rpMoveText(u.L.atPly, u.L.played)], ' '+where(u)+', '+when(u.list.length)+(uw ? ', played by '+uw : '')+'. You scored '+ghoPts(ghoMetrics(u.list))+'. '
          +((u.L.expected || []).length ? 'You prepared '+rpMovesList(u.L.atPly, u.L.expected)+'.' : 'Your lines have no answer to it.')], acts });
      }
      const f = spots('you')[0];
      if(f){
        const acts = [{ t:GT, go:games('s.'+f.L.spot+'.'+scope(f)) }], l = rpLineFor(f.r);
        if(l){ acts.push({ t:'Learn', line:l, mode:'learn' }); acts.push({ t:'Practice', line:l, mode:'practice' }); }
        acts.push({ t:'Play it out', go:()=> pxFromSpot(f.L, f.list, f.color, where(f), 'fact|Forgot your line|Play it out') });
        const fw = ghoWho(f.list);
        F.push({ tag:'Forgot your line', cls:'is-you', text:[[rpMoveText(f.L.atPly, f.L.played)], ' instead of '+rpMovesList(f.L.atPly, f.L.expected || [])+' '+where(f)+', '+when(f.list.length)+(fw ? ', against '+fw : '')+'.'], acts });
      }
      // chapters met in these games
      const ch = new Map();
      W.forEach(e=>{ if(!e.r || e.r.kind!=='chapter') return; const k = e.r.openingId+'.'+e.r.chapterId; const c = ch.get(k) || { k, o:RP.ops.get(e.r.openingId), c:RP.chs.get(e.r.chapterId), list:[] }; c.list.push(e); ch.set(k, c); });
      const C = Array.from(ch.values()).filter(c=> c.o && c.c).map(c=> Object.assign(c, { m:ghoMetrics(c.list) }));
      const lineOf = (c)=>{ const n = new Map(); c.list.forEach(e=>{ if(e.r.lineId) n.set(e.r.lineId, (n.get(e.r.lineId) || 0) + 1); }); const best = Array.from(n.entries()).sort((a, b)=> b[1] - a[1])[0]; return best ? RP.lns.get(best[0]) || null : null; };
      // with 3+ rated games, only a point or more below what the ratings predicted counts (a low score against stronger
      // players isn't underperforming); without, a score of 34% or less
      const under = C.filter(c=> c.list.length >= 3 && (c.m.xn >= 3 ? c.m.xpts - c.m.xexp <= -1 : c.m.score <= 34))
        .sort((a, b)=> (a.m.xpts - a.m.xexp) - (b.m.xpts - b.m.xexp) || a.m.score - b.m.score)[0];
      if(under){
        const acts = [{ t:GT, go:games('c.'+under.k) }], l = lineOf(under);
        if(l){ acts.push({ t:'Practice', line:l, mode:'practice' }); acts.push({ t:'Play it out', go:()=> pxFromLine(l, { y:window.scrollY, fid:'fact|Underperforming|Play it out' }) }); }
        F.push({ tag:'Underperforming', cls:'is-bad', text:[rpChapterPath(under.o, under.c)+': you scored '+ghoPts(under.m)
          +(under.m.xn >= 3 ? ' ('+ghoSignedTxt(under.m.xpts - under.m.xexp, 1)+' against what the ratings predicted)' : '')+'.'], acts });
      }
      const seen = C.filter(c=> c.list.length >= 3 && c!==under).sort((a, b)=> b.list.length - a.list.length)[0];
      if(seen){
        const acts = [{ t:GT, go:games('c.'+seen.k) }], l = lineOf(seen);
        if(l){ acts.push({ t:'Practice it', line:l, mode:'practice' }); acts.push({ t:'Play it out', go:()=> pxFromLine(l, { y:window.scrollY, fid:'fact|Seen a lot|Play it out' }) }); }
        F.push({ tag:'Seen a lot', text:[rpChapterPath(seen.o, seen.c)+': '+ghoN(seen.list.length, 'game')+(week ? ' this week' : '')+'. You scored '+ghoPts(seen.m)+'. Worth a brush-up.'], acts, seen });
      }
    }
    // middlegame drop-off: reviewed games only (worked out after the brief draws)
    const mg = GHO_BRIEF.mg;
    if(mg && mg.res && mg.res.n >= 2 && mg.res.open - mg.res.mid >= 5){
      const last2 = mg.res.last;
      F.push({ tag:'Middlegame', cls:'is-you', text:['Your accuracy drops after the opening: '+Math.round(mg.res.open)+' in the opening, '+Math.round(mg.res.mid)+' in the middlegame ('+ghoN(mg.res.n, 'reviewed game')+').'],
        acts: last2 ? [{ t:'Review the latest', go:()=> ghOpenGame(last2) }] : [] });
    }
    // your notes on the opening you met most
    const fam = new Map();
    W.forEach(e=>{ const f = ghFamily(e.g); if(f) fam.set(f, (fam.get(f) || 0) + 1); });
    const top = Array.from(fam.entries()).sort((a, b)=> b[1] - a[1])[0];
    if(top){
      const txt = gnNoteText(gnOpId(top[0]));
      if(txt){ const line = gnFirstLine(txt); if(line) F.push({ tag:'Your notes', text:[top[0]+': \u201c'+line+'\u201d'], acts:[] }); }
    }
    if(tf && F.indexOf(tf) < 0) F.splice(Math.min(1, F.length), 0, tf);
    return F;
  }
  // per-phase accuracy over the window's games reviewed in Chess Arcade (never chess.com's figure): the phases from a
  // fast replay of the moves (the review's own replay is ~20 ms a game), and only games with both an opening and a
  // middlegame graded, so the two averages come from the same games. Worked out a few at a time after the brief draws.
  function ghoGradeFast(g, e){
    if(!ghIsStd(g) || g.initialFen) return null;
    const toks = String(g.moves || '').trim() ? String(g.moves).trim().split(/\s+/) : [];
    if(toks.length!==e.n || gnFnv(toks.join(' '))!==e.h) return null;           // the review is of these moves
    let st = pzStartPosition();
    const states = [st];
    for(let i = 0; i < toks.length; i++){ const mv = rpSanToMove(st, toks[i]); if(!mv) return null; st = pzApplyMoveRaw(st, mv); states.push(st); }
    const u = ghMe(), me = g._me || (u ? ghMyColor(g, u) : null);
    return me ? hpfGrade(e.e.split(',').map(hrDecScore), null, hpfDivide(states), me.charAt(0)) : null;
  }
  function ghoBriefMg(W, key){
    const B = GHO_BRIEF;
    let store = {};
    try{ store = hrReadStore().g || {}; }catch(e){ store = {}; }
    const list = W.filter(e=> store[e.g.id]).sort((a, b)=> b.at - a.at).slice(0, 12);
    const mk = key+'|'+list.map(e=> e.g.id+':'+(store[e.g.id].h || '')+':'+(store[e.g.id].at || '')).join(',');    // a new review: worked out again
    if(B.mg && B.mg.key===mk) return;
    const job = B.mg = { key:mk, res:null };
    if(list.length < 2) return;
    const pairs = [];
    let i = 0;
    const step = ()=>{
      if(B.mg!==job) return;
      const t = performance.now();
      while(i < list.length && performance.now() - t < 8){
        const e = list[i++];
        let gr = null;
        try{ gr = ghoGradeFast(e.g, store[e.g.id]); }catch(err){ gr = null; }
        if(gr && gr[0] && gr[1] && gr[0].n && gr[1].n && gr[0].acc!=null && gr[1].acc!=null) pairs.push([gr[0].acc, gr[1].acc, e.g]);
      }
      if(i < list.length){ setTimeout(step, 0); return; }
      if(pairs.length >= 2){
        const avg = (k)=> pairs.reduce((s, p)=> s + p[k], 0)/pairs.length;
        job.res = { n:pairs.length, open:avg(0), mid:avg(1), last:pairs[0][2] };
      }
      if(GHO_BRIEF.model) ghoDrawFacts();
    };
    setTimeout(step, 0);
  }
  // ---- Work on next (2026-10-31): in the brief, one of your chapters to practice for each color. The user: the openings
  // you keep meeting where you don't get the most out of them, counting similar structures too. Their choices: the last 30
  // days (a quiet month, under 15 games of that color: your last 40 games of it); ranked by the points you dropped there
  // (losses and half your draws), so how often and how it went count together, 65% and better left out; a chapter's games
  // plus your other games of that color whose pawns where the opening ends are within 2 pawns of the chapter's usual
  // structure (Boards' count); Practice in Repertoire Lab, its games, Boards. Its games are the filter 'w.<opening>.<chapter>.
  // <its pawns, 32 hex or n>.<since, base 36>', so the Games list and Boards open exactly the games the card counts. ----
  const GHW_DAYS = 30, GHW_QUIET = 15, GHW_LAST = 40, GHW_OWN = 3, GHW_MIN = 5, GHW_TOP = 65;
  var GHW_PW = new Map();       // game id -> { fa, pw }: its pawns where the opening ends (EG's checkpoint), or pw null
  function ghwPawns(g){
    const id = String(g.id), x = EG.get(id);
    if(!x || !x.all || !(x.qa >= 0) || !x.fa || !ghIsStd(g) || g.initialFen) return null;
    const c = GHW_PW.get(id);
    if(c && c.fa===x.fa) return c.pw;
    let pw = null;
    try{ pw = ghbPawns(x.fa); }catch(e){ pw = null; }
    GHW_PW.set(id, { fa:x.fa, pw });
    return pw;
  }
  function ghwNear(p, sp){ return ghpApart(p[0], p[1], sp[0], sp[1]) + ghpApart(p[2], p[3], sp[2], sp[3]) <= 2; }
  function ghwHex(sp){ return sp ? sp.map(x=> (x >>> 0).toString(16).padStart(8, '0')).join('') : 'n'; }
  function ghwUnhex(h){ return /^[0-9a-f]{32}$/.test(h) ? [0, 1, 2, 3].map(i=> parseInt(h.slice(i*8, i*8 + 8), 16) | 0) : null; }
  // rpRepMatch's 'w' scope: the chapter's games, or (same color, sorted) pawns within 2 of its structure; since the start
  function ghwMatch(g, r, p){
    if(!(Number(g.createdAt) >= parseInt(p[4], 36))) return false;
    if(r.kind==='chapter' && r.openingId===p[1] && r.chapterId===p[2]) return true;
    const o = RP && RP.ops.get(p[1]), sp = ghwUnhex(p[3]);
    if(!o || !sp || r.color!==o.color) return false;
    const pw = ghwPawns(g);
    return !!pw && ghwNear(pw, sp);
  }
  // the games of one color the card looks at: the last 30 days, or (a quiet month) the last 40
  function ghwWindow(L){
    const now = ghoBriefNow(), from = now - GHW_DAYS*86400e3;
    const m = L.filter(e=> e.at >= from && e.at <= now + 6e4);
    if(m.length >= GHW_QUIET) return { list:m, since:from, days:true };
    const last = L.filter(e=> e.at <= now + 6e4).sort((a, b)=> b.at - a.at).slice(0, GHW_LAST);
    return { list:last, since:last.length ? last[last.length - 1].at : from, days:false };
  }
  function ghwPick(color, L){
    const Wn = ghwWindow(L), W = Wn.list;
    if(W.length < GHW_MIN) return null;
    const by = new Map();
    W.forEach(e=>{
      const r = e.r;
      if(!r || r.kind!=='chapter') return;
      const k = r.openingId+'.'+r.chapterId;
      let c = by.get(k);
      if(!c){ c = { k, o:RP.ops.get(r.openingId), c:RP.chs.get(r.chapterId), own:[] }; by.set(k, c); }
      c.own.push(e);
    });
    const pws = new Map(W.map(e=> [e, ghwPawns(e.g)]));
    const out = [];
    by.forEach(c=>{
      if(!c.o || !c.c || c.own.length < GHW_OWN) return;
      // its usual structure: the commonest among its games (ties: the one met most recently)
      const cnt = new Map(), newest = c.own.slice().sort((a, b)=> b.at - a.at);
      newest.forEach(e=>{ const p = pws.get(e); if(p){ const k = p.join(','); cnt.set(k, (cnt.get(k) || 0) + 1); } });
      let key = null, best = 0;
      newest.forEach(e=>{ const p = pws.get(e); if(!p) return; const k = p.join(','), n = cnt.get(k); if(n > best){ best = n; key = k; } });
      const sp = key ? key.split(',').map(Number) : null, own = new Set(c.own);
      const sim = sp ? W.filter(e=> !own.has(e) && e.r && pws.get(e) && ghwNear(pws.get(e), sp)) : [];
      const all = c.own.concat(sim), m = ghoMetrics(all);
      if(all.length < GHW_MIN || m.score >= GHW_TOP) return;
      out.push({ c, sp, sim, all, m, drop:m.L + m.D/2, ord:(RP.order.get(c.o.id) || 0)*1e5 + c.o.chapters.indexOf(c.c) });
    });
    out.sort((a, b)=> b.drop - a.drop || b.c.own.length - a.c.own.length || b.all.length - a.all.length || a.ord - b.ord);
    const w = out[0];
    if(!w) return null;
    // Practice opens its line met most in these games
    const n = new Map();
    w.c.own.forEach(e=>{ if(e.r.lineId) n.set(e.r.lineId, (n.get(e.r.lineId) || 0) + 1); });
    const top = Array.from(n.entries()).sort((a, b)=> b[1] - a[1])[0];
    return Object.assign(w, { color, win:Wn, line: top ? RP.lns.get(top[0]) || null : null,
      rep:'w.'+w.c.o.id+'.'+w.c.c.id+'.'+ghwHex(w.sp)+'.'+Math.floor(Wn.since).toString(36) });
  }
  function ghwDraw(model){
    const box = document.getElementById('gho-work'), ul = document.getElementById('gho-work-list'), B = GHO_BRIEF;
    const P = model && model.rep && rpReady() ? ['white', 'black'].map(c=> model.sides[c] && !model.sides[c].hidden ? ghwPick(c, model.sides[c].list || []) : null).filter(Boolean) : [];
    B.work = P;
    const sig = P.map(w=> [w.rep, w.c.own.length, w.sim.length, w.m.W, w.m.D, w.m.L, w.line ? w.line.id : ''].join(':')).join('|');
    box.hidden = !P.length;
    if(ul.dataset.sig===sig) return;
    const fa = document.activeElement, ff = fa && ul.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
    ul.dataset.sig = sig;
    ul.textContent = '';
    P.forEach((w, i)=>{
      const side = w.color==='white' ? 'White' : 'Black', li = ghEl('li', 'gho-work-i'), fid = 'work|'+w.color;
      const cx = ghEl('span', 'gho-work-ctx'), dot = ghEl('span', 'ghv-dot is-'+(w.color==='white' ? 'w' : 'b'));
      dot.setAttribute('aria-hidden', 'true');
      cx.appendChild(dot);
      cx.appendChild(ghEl('span', '', 'As '+side+' \u00b7 '+w.c.o.name+(w.c.c.section ? ' \u203a '+w.c.c.section : '')));
      li.appendChild(cx);
      li.appendChild(ghEl('span', 'gho-work-t', (w.c.c.subsection ? w.c.c.subsection+': ' : '')+w.c.c.short));
      const own = w.c.own.length, ws = w.win.days ? ghoN(own, 'game')+' in '+GHW_DAYS+' days' : own+' of your last '+w.win.list.length+' games as '+side;
      li.appendChild(ghEl('span', 'gho-work-d', ws+(w.sim.length ? ' (+'+w.sim.length+' with the same structure)' : '')));
      li.appendChild(ghEl('span', 'gho-work-d', 'dropped '+ghoHalf(w.drop)+' of '+ghoN(w.all.length, 'point')+' \u00b7 score '+ghoPct(w.m.score)));
      const ls = ghEl('span', 'gho-work-ls');
      if(w.line){
        const x = ghEl('a', 'gho-fact-l', 'Practice'), y = document.createElement('a');
        rlLineLinks(w.line, y, x);
        x.target = '_blank'; x.rel = 'noopener'; x.dataset.fid = fid+'|practice';
        x.setAttribute('aria-label', 'Practice '+w.line.name+' in Repertoire Lab');
        ls.appendChild(x);
      }
      [['games', 'Games'], ['boards', 'Boards']].forEach(([a, t])=>{
        const b = ghEl('button', 'gho-fact-go gho-work-go', t);
        b.type = 'button'; b.dataset.wi = String(i); b.dataset.act = a; b.dataset.fid = fid+'|'+a;
        b.setAttribute('aria-label', (a==='games' ? 'Show the games' : 'Show the games as boards')+': '+(w.all.length===1 ? '1 game' : w.all.length+' games')+' as '+side);
        ls.appendChild(b);
      });
      li.appendChild(ls);
      ul.appendChild(li);
    });
    if(ff){ const el = Array.from(ul.querySelectorAll('[data-fid]')).find(e=> e.dataset.fid===ff); if(el) try{ el.focus({ preventScroll:true }); }catch(e){} }
  }
  function ghoDrawFacts(){
    const B = GHO_BRIEF, ul = document.getElementById('gho-facts'), M = B.model;
    const fa = document.activeElement, ff = fa && ul.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';     // kept across an async redraw
    if(!M){ ul.hidden = true; return; }
    B.facts = ghoBriefFacts(M.W, M.rep, M.week, M.all);
    ul.textContent = '';
    ul.hidden = !B.facts.length;
    const shown = B.allFacts ? B.facts : B.facts.slice(0, GHO_FACTS_N);
    shown.forEach((f, fi)=>{
      const li = ghEl('li', 'gho-fact'), fid = 'fact|'+f.tag;
      const tg = li.appendChild(ghEl('span', 'gho-fact-tag'+(f.cls ? ' '+f.cls : ''), f.tag));
      if(f.bg) tg.style.background = f.bg;            // a CLAMP letter's color
      const t = ghEl('span', 'gho-fact-t');
      f.text.forEach(p=> t.appendChild(Array.isArray(p) ? ghEl('b', '', p[0]) : p && p.ic ? tacIcon(p.ic, '') : document.createTextNode(p)));     // { ic }: a tactic's icon
      li.appendChild(t);
      if(f.acts.length){
        const ls = ghEl('span', 'gho-fact-ls');
        f.acts.forEach((a, ai)=>{
          if(a.line){ const x = ghEl('a', 'gho-fact-l', a.t), y = document.createElement('a'); rlLineLinks(a.line, a.mode==='learn' ? x : y, a.mode==='learn' ? y : x); x.target = '_blank'; x.rel = 'noopener'; x.dataset.fid = fid+'|'+a.t; ls.appendChild(x); return; }
          if(a.href){ const x = ghEl('a', 'gho-fact-l', a.t); x.href = a.href; x.target = '_blank'; x.rel = 'noopener'; x.dataset.fid = fid+'|'+a.t; ls.appendChild(x); return; }
          const b = ghEl('button', 'gho-fact-go', a.t); b.type = 'button'; b.dataset.fi = String(fi); b.dataset.ai = String(ai); b.dataset.fid = fid+'|'+a.t; ls.appendChild(b);
          if(a.lab){ b.setAttribute('aria-label', a.lab); b.title = a.lab; }          // which move it opens (the Tactics line)
        });
        li.appendChild(ls);
      }
      ul.appendChild(li);
    });
    if(B.facts.length > GHO_FACTS_N){
      const m = ghEl('button', 'gho-facts-more', B.allFacts ? 'Show fewer' : 'Show '+(B.facts.length - GHO_FACTS_N)+' more');
      m.type = 'button'; m.setAttribute('aria-expanded', B.allFacts ? 'true' : 'false'); m.dataset.fid = 'factsmore';
      const li = ghEl('li', ''); li.appendChild(m); ul.appendChild(li);
    }
    if(ff){ const el = Array.from(ul.querySelectorAll('[data-fid]')).find(e=> e.dataset.fid===ff); if(el) try{ el.focus({ preventScroll:true }); }catch(e){} }
  }
  function ghoDrawBrief(model){
    const B = GHO_BRIEF, box = document.getElementById('gho-brief'), top = document.getElementById('gho-top');
    const all = model ? ['white', 'black'].flatMap(c=> model.sides[c] && !model.sides[c].hidden ? model.sides[c].list || [] : []) : [];
    if(!model || !all.length){ box.hidden = true; top.classList.remove('has-brief'); B.model = null; B.work = []; ghoDrawFacts(); ghoBriefTimer(false); return; }
    const Wn = ghoBriefWindow(all), W = Wn.list;
    document.getElementById('gho-brief-k').textContent = Wn.label;
    document.getElementById('gho-facts').setAttribute('aria-label', Wn.week ? 'Your last 7 days, in detail' : Wn.label+', in detail');
    document.getElementById('gho-brief-n').textContent = Wn.week ? ghoN(W.length, 'game') : (Wn.note || '');
    const key = model.rep+'|'+W.map(e=> e.g.id).join(',');
    const prev = B.stats[B.i] ? B.stats[B.i].k : '';
    B.stats = ghoBriefStats(W, all, model.rep, Wn.week);
    B.model = { W, rep:model.rep, week:Wn.week, all };
    if(B.key!==key){
      // a new set of games: start on the number furthest from your usual, cycling again
      B.key = key; B.user = false;
      let best = 0; B.stats.forEach((st, j)=>{ if(st.d > B.stats[best].d) best = j; });
      B.i = best;
    } else { const j = B.stats.findIndex(st=> st.k===prev); B.i = j >= 0 ? j : 0; }
    const dots = document.getElementById('gho-brief-dots'), fd = dots.contains(document.activeElement) ? document.activeElement.dataset.i : null;
    dots.textContent = '';
    B.stats.forEach((st, j)=>{ const b = ghEl('button', 'gho-brief-dot', st.dot); b.type = 'button'; b.dataset.i = String(j); b.setAttribute('aria-pressed', 'false'); dots.appendChild(b); });
    box.hidden = false; top.classList.add('has-brief');
    ghoBriefShow(B.i, false, false);                 // a redraw doesn't replay the entrance
    if(fd!=null){ const b = dots.querySelector('.gho-brief-dot[data-i="'+fd+'"]'); if(b) try{ b.focus({ preventScroll:true }); }catch(e){} }
    ghoBriefMg(W, key);
    ghoDrawFacts();
    ghwDraw(model);
    ghoBriefTimer(true);
  }
  // ---- prep gaps (step 2, 2026-10-31): the full lists behind "Opponents surprise you", "Biggest gap" and "You leave your
  // prep". Each entry is one place games left your lines (the same move from the same position, in one chapter, before the
  // split, or outside your openings for Black's first move), from the spots the model already grouped. ----
  var GHO_GAPS_SHOW = { opp:5, you:5 };              // how many of each list show: 5, then 20 more a tap
  const GHO_GAPS_N = 5, GHO_GAPS_STEP = 20;
  function ghoGapList(model){
    const out = { opp:[], you:[] };
    ['white', 'black'].forEach(color=>{
      const sd = model.sides[color];
      if(!sd || sd.hidden) return;
      sd.spots.forEach(s=>{
        if(!s.m || !s.list.length) return;
        if(s.who==='you' && s.where.kind==='outside') return;              // another first move as White is a choice, not a forgotten line
        out[s.who==='opp' ? 'opp' : 'you'].push({ s, color });
      });
    });
    const by = (a, b)=> b.s.list.length - a.s.list.length || a.s.m.score - b.s.m.score || a.s.atPly - b.s.atPly;
    out.opp.sort(by); out.you.sort(by);
    return out;
  }
  function ghoGapWhere(y){
    const w = y.s.where;
    if(w.kind==='chapter') return 'in '+w.c.short;
    if(w.kind==='trunk') return 'against your '+w.o.name+', before the chapters split';
    return 'when you have '+(y.color==='white' ? 'White' : 'Black');
  }
  // "1\u00bd of 3": your points in those games
  function ghoPts(m){ const p = m.W + m.D/2, w = Math.floor(p); return (w || p===0 ? String(w) : '')+(p % 1 ? '\u00bd' : '')+' of '+m.n; }
  function ghoDrawGaps(model){
    const box = document.getElementById('gho-gaps');
    const L = model ? ghoGapList(model) : null;
    const ag = agnDraw(model || null);                  // Same mistake again, under Forgot your line
    box.hidden = !L || (!L.opp.length && !L.you.length && !ag);
    if(model) model.gaps = L;
    if(box.hidden) return;
    const draw = (key, list)=>{
      const ul = document.getElementById('gho-gap-'+key);
      ul.textContent = '';
      if(!list.length){ ul.appendChild(ghEl('li', 'gho-gap-none', key==='opp' ? 'None: your lines answered every move your opponents played.' : 'None: you played your prepared move every time.')); return; }
      const shown = list.slice(0, Math.max(GHO_GAPS_N, GHO_GAPS_SHOW[key] || GHO_GAPS_N));
      shown.forEach((y, i)=>{
        const s = y.s, li = ghEl('li', 'gho-gap'), b = ghEl('button', 'gho-gap-go'), fid = 'gap|'+key+'|'+s.spot+'|'+ghoSpotScope(s.where, y.color);
        b.type = 'button'; b.dataset.gapk = key; b.dataset.gapi = String(i); b.dataset.fid = fid;
        const t = ghEl('span', 'gho-gap-t');
        t.appendChild(ghEl('b', '', rpMoveText(s.atPly, s.played)));
        t.appendChild(document.createTextNode(key==='you' && s.expected.length ? ' instead of '+rpMovesList(s.atPly, s.expected)+' ' : ' '));
        t.appendChild(document.createTextNode(ghoGapWhere(y)));
        b.appendChild(t);
        const met = s.list.length===1 ? 'once' : s.list.length+' times';
        const who = ghoWho(s.list, 3);
        b.appendChild(ghEl('span', 'gho-gap-d', (key==='opp' ? 'Met '+met+(who ? ', played by '+who : '') : 'Played '+met+(who ? ' against '+who : ''))+' \u00b7 you scored '+ghoPts(s.m)
          + (key==='opp' ? ' \u00b7 '+(s.expected.length ? 'you prepared '+rpMovesList(s.atPly, s.expected) : 'no line for it') : '')));
        b.title = 'Show '+(s.list.length===1 ? 'this game' : 'these '+s.list.length+' games')+', each on the move';
        li.appendChild(b);
        // Repertoire Lab: your opponents' move, the chapter to add an answer in; yours, the line to learn and practice
        const ls = ghEl('span', 'gho-gap-ls');
        if(key==='opp'){
          const c = s.where.kind==='chapter' ? s.where.c : null;           // before the split: no one chapter is the place
          if(c){ const a = ghEl('a', 'gho-gap-l', 'Repertoire Lab'); a.dataset.fid = fid+'|rl'; a.href = 'https://repertoirelabs.com/chapter/'+encodeURIComponent(c.openingId)+'/'+encodeURIComponent(c.id); a.target = '_blank'; a.rel = 'noopener'; a.title = 'Open '+c.short+' in Repertoire Lab'; ls.appendChild(a); }
        } else {
          const l = rpLineFor(s.list[0].r);
          if(l){ const a = ghEl('a', 'gho-gap-l', 'Learn'), p = ghEl('a', 'gho-gap-l', 'Practice'); a.dataset.fid = fid+'|learn'; p.dataset.fid = fid+'|practice'; a.target = p.target = '_blank'; a.rel = p.rel = 'noopener'; rlLineLinks(l, a, p); ls.appendChild(a); ls.appendChild(p); }
        }
        // Play it out: the position itself, against Stockfish
        const px = ghEl('button', 'gho-gap-l gho-gap-px', 'Play it out');
        px.type = 'button'; px.dataset.gapk = key; px.dataset.gapi = String(i); px.dataset.fid = fid+'|px';
        px.title = 'Play this position out against Stockfish, on this device';
        ls.appendChild(px);
        li.appendChild(ls);
        ul.appendChild(li);
      });
      if(list.length > GHO_GAPS_N){
        const li = ghEl('li', 'gho-gap-mores');
        if(shown.length < list.length){
          const n = Math.min(GHO_GAPS_STEP, list.length - shown.length), m = ghEl('button', 'gho-gap-more', 'Show '+n+' more');
          m.type = 'button'; m.dataset.gapmore = key; m.dataset.gapdir = 'more'; m.dataset.fid = 'gapmore|'+key;
          m.setAttribute('aria-label', 'Show '+n+' more of '+list.length); li.appendChild(m);
        }
        if(shown.length > GHO_GAPS_N){
          const f = ghEl('button', 'gho-gap-more', 'Show fewer');
          f.type = 'button'; f.dataset.gapmore = key; f.dataset.gapdir = 'fewer'; f.dataset.fid = 'gapfewer|'+key; li.appendChild(f);
        }
        ul.appendChild(li);
      }
    };
    draw('opp', L.opp); draw('you', L.you);
  }
