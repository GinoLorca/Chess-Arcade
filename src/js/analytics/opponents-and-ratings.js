  // ---- More questions (6.7-6.11): Opponents, How games end, Where does my play drop (engine numbers), Castling, Calendar.
  // Each fills md.say[card] (a verdict only past its test, never from a partly loaded window) and its own part of the model ----
  var GA_MQ = ['ga-opp', 'ga-end', 'ga-acc', 'ga-cas', 'ga-cal'];
  function gaModelMore(md){
    // what they read: the scope's games and results (hash, the hour, the windows), the facts read so far, the phases, the reviews
    const k = [GH_UI.site, JSON.stringify(md.f), md.hash, md.now, md.W.length, md.P.length, md.unread, md.eunread, GA_FV, EG.size, EG_DONE ? 1 : 0, OJ_VER,
      md.partial ? 1 : 0, md.mate ? md.mate.games.length : 0, ghMe() || ''].join('|');
    const C = GA.more;
    if(C && C.k===k){ Object.assign(md, C.parts); GA_MQ.forEach(id=>{ md.say[id] = C.say[id]; }); return; }
    gaModelOpp(md);
    gaModelEnd(md);
    gaModelAcc(md);
    gaModelCas(md);
    gaModelCal(md);
    const say = {};
    GA_MQ.forEach(id=>{ say[id] = md.say[id]; });
    GA.more = { k, parts:{ opp:md.opp, end:md.end, acc:md.acc, cas:md.cas, cal:md.cal, eunreadP:md.eunreadP }, say };
  }
  function gaTx(){ const t = gaT(); t.x = 0; return t; }                  // a tally with the ratings' expected points (x)
  function gaSum(list){ const o = gaTx(); list.forEach(t=>{ o.n += t.n; o.W += t.W; o.D += t.D; o.L += t.L; o.x += t.x || 0; }); return o; }
  function gaPts(v){ const r = Math.round(v*2)/2; return r % 1 ? r.toFixed(1) : String(r); }      // "41", "41.5"
  function gaMean(a){ return a.length ? a.reduce((s, v)=> s + v, 0) / a.length : null; }
  function gaRead(md, n){ return 'Reading '+n.toLocaleString('en-US')+' of '+ghoN(md.W.length, 'game')+'\u2026'; }
  function gaPhRead(md){ let r = 0; md.W.forEach(e=>{ if(EG.has(e.g.id)) r++; }); return 'Reading phases: '+r.toLocaleString('en-US')+' of '+ghoN(md.W.length, 'game'); }
  // a row of results: label, bar, the count (a button), extra words, the score (Opponents' bands, phases, castling, time of day)
  function gaTRow(o){
    const t = o.t, r = ghEl('div', 'ga-r4'+(t.n < GHO_MIN ? ' is-thin' : ''));
    if(o.key) r.dataset.k = o.key;
    const l = ghEl('span', 'ga-r4l', o.label);
    if(o.sub) l.appendChild(ghEl('span', 'ga-soft ga-r4sub', o.sub));
    r.appendChild(l);
    const bw = ghEl('span', 'ga-r4b');
    bw.appendChild(t.n ? gaBar(t, o.patch, gaBarLab(o.label, t), o.fid+'|bar') : ghEl('span', 'gho-bar'));
    r.appendChild(bw);
    const n = ghEl('span', 'ga-r4n');
    n.dataset.n = String(t.n);
    if(t.n) n.appendChild(gaGo(ghoN(t.n, 'game'), o.patch, o.fid+'|n', gaOpenLab(t.n, o.what))); else n.textContent = '0 games';
    r.appendChild(n);
    r.appendChild(ghEl('span', 'ga-r4x', o.extra || ''));
    const s = ghEl('span', 'ga-r4s', t.n >= GHO_MIN ? Math.round(gaSc(t)*100)+'%' : '');
    if(t.n >= GHO_MIN) s.dataset.pct = String(Math.round(gaSc(t)*100));
    r.appendChild(s);
    return r;
  }
  // a card's number: a button that opens its games (data-n, data-pct / data-v for the kit)
  function gaBigNum(top, text, patch, fid, label, n, pct, v, faint){
    const b = gaGo(text, patch, fid, label, 'ct-big ga-big'+(faint ? ' ga-faint' : ''));
    if(n!=null) b.dataset.n = String(n);
    if(pct!=null) b.dataset.pct = String(pct);
    if(v!=null) b.dataset.v = String(v);
    top.appendChild(b);
    return b;
  }
  function gaReading(c, frag, t){ c.querySelector('.ga-num').appendChild(ghEl('p', 'ct-vs ga-reading', t)); gaX(c); frag.appendChild(c); }

  // ---- Who do I drop points against? (6.7): points vs ratings in the three +/-100 bands of the gap filter, the opponent's
  // rating before the game (chess.com's estimated back from yours), provisional opponents left out ----
  var GA_BANDS = [['hi', 'players 100+ above you', '100+ above you'], ['ev', 'players within 100 of you', 'Within 100'], ['lo', 'players 100+ below you', '100+ below you']];
  function gaModelOpp(md){
    const u = md.u, B = { hi:gaTx(), ev:gaTx(), lo:gaTx() }, all = gaTx(), K = md.opp = { prov:0, none:0, all, B, flip:0, ncc:0 }, PL = new Map();
    md.W.forEach(e=>{
      const o = gaOpp(e.g, u);
      if(!o.ok){ if(o.why==='prov') K.prov++; else K.none++; return; }
      const x = 1 / (1 + Math.pow(10, (o.opp - o.me) / 400)), k = o.gap >= 100 ? 'hi' : o.gap <= -100 ? 'lo' : 'ev';
      gaAdd(all, e.res); all.x += x;
      gaAdd(B[k], e.res); B[k].x += x;
      // By their rating: the same games by rating pool (site + speed, never added together) and 100-point band of their rating
      const pk = e.site+'|'+e.speed, bk = Math.floor(o.opp/100);
      let pl = PL.get(pk), b;
      if(!pl) PL.set(pk, pl = { key:pk, site:e.site, speed:e.speed, t:gaT(), B:new Map(), end:null, rows:null });
      if(!(b = pl.B.get(bk))) pl.B.set(bk, b = { t:gaT(), me:[] });
      gaAdd(pl.t, e.res); gaAdd(b.t, e.res); b.me.push(o.me);
      if(e.g.site==='cc'){                        // the band chess.com's after-game rating would give (the estimate's effect)
        K.ncc++;
        const raw = Number(ghPlayers(e.g, u).opp.rating) - o.me, k0 = raw >= 100 ? 'hi' : raw <= -100 ? 'lo' : 'ev';
        if(k0!==k) K.flip++;
      }
    });
    K.pools = gaOprPools(md, PL);
    // O1: the band whose points vs ratings differ most from your other bands' (k 2.5)
    const C = [], vs = (r)=> r < 0 ? (-r)+' point'+(r===-1 ? '' : 's')+' under' : r+' point'+(r===1 ? '' : 's')+' over';
    GA_BANDS.forEach(([k, w], i)=>{
      const a = B[k];
      if(!a.n) return;
      const rest = gaSum(GA_BANDS.filter(y=> y[0]!==k).map(y=> B[y[0]])), x = gaTestBand(a, rest, 2.5);
      if(!x.pass || md.partial) return;
      // the gaps from the numbers shown (score and expected, each rounded), so the sentence and its row agree; the test keeps the exact values
      const rA = Math.round(gaSc(a)*100) - Math.round(100*a.x/a.n), rB = Math.round(gaSc(rest)*100) - Math.round(100*rest.x/rest.n);
      C.push({ t:'Against '+w+', you score '+Math.round(gaSc(a)*100)+'%, '+(rA ? vs(rA)+' what the ratings expected' : 'just what the ratings expected')
        +' ('+(rB ? Math.abs(rB)+(rB < 0 ? ' under' : ' over') : 'even')+' in your other games).', z:x.z, n:x.n, pick:true, kind:'test', bold:true, o:i });
    });
    C.sort((a, b)=> b.z - a.z || b.n - a.n || a.o - b.o);
    md.say['ga-opp'] = C[0] || { t:all.n ? 'You scored '+gaPts(all.W + all.D/2)+' of '+all.n+' points; the ratings expected '+(Math.round(all.x*10)/10).toFixed(1)+'.'
      : md.W.length ? 'No games here with both ratings.' : '', kind:'fact', bold:false };
  }
  function gaDrawOpp(md, frag){
    const K = md.opp, all = K.all, c = gaCard('ga-opp', 'Who do I drop points against?', ''), top = ghEl('div', 'ga-num'), wds = 'in '+gaWinWords(md.v);
    gaOppHead(c);
    c.appendChild(top);
    if(all.n >= GHO_MIN){
      const d = (all.W + all.D/2) - all.x;
      gaBigNum(top, gaSign(d, 1), { ga:'opp:all' }, 'opp|big', gaOpenLab(all.n, 'against opponents with both ratings', wds), all.n, null, (Math.round(d*10)/10).toFixed(1));
      top.appendChild(ghEl('span', 'ct-what', 'points vs ratings'));
      top.appendChild(ghEl('span', 'ct-vs', gaPts(all.W + all.D/2)+' points from '+ghoN(all.n, 'game')+' \u00b7 expected '+(Math.round(all.x*10)/10).toFixed(1)));
    }
    // By their rating: the charts' sentences are the card's (the gap rows' sentence is about rows that view doesn't show)
    if(!gaOprOn()) gaSay(c, md.say['ga-opp']);
    const x = gaX(c);
    if(K.prov || K.none){
      const p = ghEl('p', 'ct-vs ga-cov'), bits = [];
      if(K.prov) bits.push(K.prov+' with a provisional opponent');
      if(K.none) bits.push(K.none+' without both ratings');
      if(all.n){ const b = gaGo(all.n.toLocaleString('en-US'), { ga:'opp:all' }, 'opp|cov', gaOpenLab(all.n, 'against opponents with both ratings', wds)); b.dataset.n = String(all.n); p.appendChild(b); }
      else p.appendChild(document.createTextNode('0'));
      p.appendChild(document.createTextNode(' of '+ghoN(md.W.length, 'game')+': '+bits.join(' and ')+' left out.'));
      x.appendChild(p);
    }
    if(gaOprOn()){ gaDrawOpr(md, x, wds); frag.appendChild(c); return; }
    if(all.n){
      const box = ghEl('div', 'ga-rows4');
      GA_BANDS.forEach(([k, w, lab])=>{
        const t = K.B[k];
        box.appendChild(gaTRow({ key:k, label:lab, t, patch:{ ga:'opp:'+k }, fid:'opp|'+k, what:'against '+w+' '+wds, extra:t.n >= GHO_MIN ? 'expected '+Math.round(100*t.x/t.n)+'%' : '' }));
      });
      x.appendChild(box);
    }
    gaSrc(x, 'Points vs ratings: your points minus what the ratings predicted. Expected: what the ratings predict, like 50% against an equal rating or 24% against someone 200 higher. Ratings are from before the game. chess.com opponents\u2019 ratings are worked out from your rating change.');
    frag.appendChild(c);
  }

  // ---- By their rating (2026-11-29, the user: "head to head record vs ratings in Analytics (vs 300's, vs 400, vs 500, vs 1000, vs
  // 1100)", drawn the way chess.com's old Insights did, "a vertical bar ... green ... won ... gray ... drew ... red ... lost", made calmer:
  // design/WINNER.md, Style A "Slim columns"): the Opponents card's second view. Your record against each 100-point band of the
  // opponent's rating before the game (gaOpp, so the counts are the gap rows' games), one chart per rating pool: the game's site and
  // speed (chess.com rapid and blitz are different scales, and chess.com's and Lichess's too), never added together, most games first;
  // only the pools with a band of 5+ games get a chart (the rest are one "Not shown" line), the legend under the first chart.
  // One 100% column per band, low to high: won on top, drawn, lost at the bottom; the score above it (from 5 games), the band and its
  // games under it; lighter under 20 games, pale under 5; the outer bands of under 5 games each merged into "<N" / "N+" (two or more,
  // never your band); a band without games between two that have some drawn empty. Your band (your rating after your last rated game
  // of the pool in the window) on a panel with a "You N" tag, shown even without games. Under it a readout: the band you point at, tap
  // or reach with the keys (your band at first), its won / drawn / lost and Open N games as buttons. Every band opens its games: ga
  // 'opp:b<k>' | 'opp:u<k>' | 'opp:a<k>' with the pool's speed (and site on the All tab). The view is kept with the folds
  // (GH_UI.gaf['ga-opr'], 0 By the gap). ----
  var GA_OPR_SRC = 'Points vs ratings: your points minus what the ratings predicted. Against someone rated the same, the ratings predict half a point a game; against someone 200 higher, about a quarter. '
    +'Each column is a 100-point range of opponent ratings before the game, like the 1200s. Each site and speed is kept apart. '
    +'chess.com opponents\u2019 ratings before the game are worked out from your rating change. '
    +'You were ~N: your average rating in those games. Ranges with few games at either end are joined, like <500 or 1200+.';
  var GA_RB_FULL = 20;              // under 20 games a band is drawn lighter (its score swings about 50/sqrt(n) points: 11 at 20 games)
  var GA_RB = new WeakMap();        // a chart's block -> { p (the pool), pw (its words), site (the patch's site), wds }
  var GA_RB_RO = null;              // the charts' ResizeObserver: a chart wider than its card opens on its band, the edge with more faded
  var GA_RB_PT = null;              // the last press on a column: { el, type, at, sel: chosen before it (a browser that focuses on a tap chooses it first) }
  function gaOprOn(){ return !(GH_UI.gaf && GH_UI.gaf['ga-opr']===0); }
  // the pools, most games first: each with your rating after its last rated game in the window, and its columns
  function gaOprPools(md, PL){
    const last = new Map();
    md.W.forEach(e=>{
      if(!e.g.rated) return;
      const k = e.site+'|'+e.speed, x = last.get(k);
      if(!PL.has(k) || !isFinite(Number(ghPlayers(e.g, md.u).mine.rating)) || ghPlayers(e.g, md.u).mine.rating==null) return;
      if(!x || e.at >= x.at) last.set(k, e);
    });
    const out = Array.from(PL.values());
    out.forEach(p=>{
      const e = last.get(p.key);
      if(e){
        const P = ghPlayers(e.g, md.u);
        let r = null;
        if(e.site==='cc'){ const a = e.g.ccAfter && e.g.ccAfter[e.color]; if(typeof a==='number') r = a; }
        else if(typeof P.mine.ratingDiff==='number' && isFinite(Number(P.mine.rating))) r = Number(P.mine.rating) + P.mine.ratingDiff;
        if(r!=null) p.end = { r, prov:e.site!=='cc' && !!P.mine.provisional };
      }
      p.rows = gaOprRows(p);
    });
    const so = (s)=> GH_SPEED_ORDER.indexOf(s);
    return out.sort((a, b)=> (b.t.n - a.t.n) || (so(b.speed) - so(a.speed)) || ((a.site==='cc' ? 0 : 1) - (b.site==='cc' ? 0 : 1)));
  }
  // a pool's columns, low to high: the bands with games and your band; the outer bands of under 5 games each merged when there are two
  // or more of them (never your band, and only when some band has 5 games: else every band stays as it is), a merged tail reaching to
  // its neighbor; then a band without games between two columns drawn empty (gap). me: your average rating in the band's games
  function gaOprRows(p){
    const yk = p.end ? Math.floor(p.end.r/100) : null;
    let L = Array.from(p.B.entries()).sort((a, b)=> a[0] - b[0]).map(([k, b])=> ({ kind:'b', k0:k, k1:k, t:b.t, me:b.me }));
    if(yk!=null && !L.some(r=> r.k0===yk)){ L.push({ kind:'b', k0:yk, k1:yk, t:gaT(), me:[] }); L.sort((a, b)=> a.k0 - b.k0); }
    const merge = (S, kind, k0, k1)=>{ const t = gaT(); let me = []; S.forEach(r=>{ t.n += r.t.n; t.W += r.t.W; t.D += r.t.D; t.L += r.t.L; me = me.concat(r.me); }); return { kind, k0, k1, t, me }; };
    if(L.some(r=> r.t.n >= GHO_MIN)){
      let j = L.length;
      while(j > 0 && L[j - 1].t.n < GHO_MIN && L[j - 1].k0!==yk) j--;
      if(L.length - j >= 2) L = L.slice(0, j).concat([merge(L.slice(j), 'a', L[j - 1].k1 + 1, L[L.length - 1].k1)]);
      let i = 0;
      while(i < L.length && L[i].t.n < GHO_MIN && L[i].k0!==yk) i++;
      if(i >= 2) L = [merge(L.slice(0, i), 'u', L[0].k0, L[i].k0 - 1)].concat(L.slice(i));
    }
    const out = [];
    L.forEach(r=>{
      const q = out[out.length - 1];
      if(q) for(let k = q.k1 + 1; k < r.k0; k++) out.push({ kind:'b', k0:k, k1:k, t:gaT(), me:[], gap:true });
      out.push(r);
    });
    return out.map(r=>{
      const m = gaMean(r.me);
      return { key:r.kind==='b' ? 'b'+r.k0 : r.kind==='u' ? 'u'+(r.k1 + 1) : 'a'+r.k0, kind:r.kind, k0:r.k0, k1:r.k1, t:r.t, gap:!!r.gap,
        you:yk!=null && r.kind==='b' && r.k0===yk, me:m==null ? null : Math.round(m) };
    });
  }
  // a band's words: its column's label ("300s", "<500", "1200+"), its name ("the 300s", "under 500", "1200 and up"), the games' words
  function gaOprName(r){ return r.kind==='u' || (r.kind==='b' && !r.k0) ? 'under '+(r.k1 + 1)*100 : r.kind==='a' ? r.k0*100+' and up' : 'the '+r.k0*100+'s'; }
  function gaOprWho(r){ return r.kind==='b' && r.k0 ? r.k0*100+'-'+(r.k0*100 + 99) : gaOprName(r); }
  // the chip's words for a band key (gaLabel)
  function gaOprLabel(c, k){
    if(c==='u' || (c==='b' && k===0)) return 'Opponents rated under '+(c==='b' ? 100 : k*100);
    return c==='a' ? 'Opponents rated '+k*100+' and up' : 'Opponents rated '+k*100+'-'+(k*100 + 99);
  }
  function gaOprPoolW(p){ return (p.site==='cc' ? 'chess.com' : 'Lichess')+' '+gaSpeedW(p.speed).toLowerCase(); }
  // the chart's answer in one sentence, from the bands of 20+ games only: you outscore (54%+), break even (47-53%) or drop points
  // (46% or less) against them, the bands next to each other in one group ("from the 500s to the 900s"); none from fewer than two
  // such bands. "From the 1000s up" only when every band above the last is thin and those bands, added together (5 games at least),
  // land in the last group's kind too: else the group ends at its last band of 20+ (chess.com blitz, 2026-11-30: "break even from the
  // 200s up" over a 400s of 1-0-6 and a 500+ of 1-0-3 was not true)
  function gaOprSay(rows){
    const Q = rows.filter(r=> r.kind==='b' && r.k0 && r.t.n >= GA_RB_FULL);
    if(Q.length < 2) return '';
    const kind = (t)=>{ const s = Math.round(gaSc(t)*100); return s >= 54 ? 'o' : s <= 46 ? 'd' : 'e'; };
    const G = [], nm = (r)=> 'the '+r.k0*100+'s', top = Q[Q.length - 1], above = rows.filter(r=> r.k0 > top.k1 && r.t.n), ab = gaT();
    above.forEach(r=>{ ab.n += r.t.n; ab.W += r.t.W; ab.D += r.t.D; ab.L += r.t.L; });
    Q.forEach(r=>{ const c = kind(r.t), g = G[G.length - 1]; if(g && g.c===c) g.R.push(r); else G.push({ c, R:[r] }); });
    const upOk = above.length > 0 && above.every(r=> r.t.n < GA_RB_FULL) && ab.n >= GHO_MIN && kind(ab)===G[G.length - 1].c;
    const parts = G.map((g, i)=>{
      const a = g.R[0], b = g.R[g.R.length - 1], up = i===G.length - 1 && upOk;
      const w = up ? 'from '+nm(a)+' up' : g.R.length===1 ? nm(a) : g.R.length===2 ? nm(a)+' and '+nm(b) : 'from '+nm(a)+' to '+nm(b);
      return g.c==='o' ? 'outscore '+w : (g.c==='e' ? 'break even ' : 'drop points ')+(up || g.R.length > 2 ? w : 'against '+w);
    });
    return 'You '+(parts.length < 3 ? parts.join(' and ') : parts.slice(0, -1).join(', ')+', and '+parts[parts.length - 1])+'.';
  }
  // the card's head: its title and the two views, "By the gap | By their rating" (one Tab stop, Left and Right; kept with the folds)
  function gaOppHead(c){
    const hd = ghEl('div', 'ga-pchd'), sw = ghEl('div', 'toggle-row ghv-chips ga-chips ga-opsw'), cur = gaOprOn() ? 'r' : 'g';
    sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Show');
    [['g', 'By the gap'], ['r', 'By their rating']].forEach(([v, w])=>{
      const b = gaBtn('toggle'+(v===cur ? ' active' : ''), w, 'opview', 'opview|'+v);
      b.dataset.val = v;
      b.setAttribute('aria-pressed', v===cur ? 'true' : 'false');
      b.tabIndex = v===cur ? 0 : -1;
      sw.appendChild(b);
    });
    c.insertBefore(hd, c.firstChild);
    hd.appendChild(c.querySelector('.ga-qh'));
    hd.appendChild(sw);
    return c;
  }
  function gaDrawOpr(md, x, wds){
    // a chart only for a pool with a band of 5+ games (a score to read): the others go in the "Not shown" line, their games a tap
    // away (2026-11-30: the All tab drew six charts, three of them all pale with no score at all); none: the biggest pool alone
    const K = md.opp, P = K.pools || [], big = P.filter(p=> p.rows.some(r=> !r.gap && r.t.n >= GHO_MIN)), S = big.length ? big : P.slice(0, 1);
    if(!GA_RB_RO && window.ResizeObserver) GA_RB_RO = new ResizeObserver((E)=> E.forEach(y=> gaRbFit(y.target, true)));
    if(GA_RB_RO) GA_RB_RO.disconnect();
    // the band to start on: the one whose games you are coming back from, or the one under the keys when the card is drawn again;
    // else your band (a chip changed: back to your band)
    const fa = document.activeElement, ff = fa && fa.closest && fa.closest('#ga-opp') && fa.dataset ? fa.dataset.fid || '' : '';
    const from = String((GA.back && GA.back.fid) || ff).split('|');
    S.forEach((p, i)=> x.appendChild(gaRbBlock(p, from[0]==='opr' && from[1]+'|'+from[2]===p.key ? from[3] : '', wds, i===0)));
    // the pools too small for a chart of their own: their games still open
    const sm = P.filter(p=> S.indexOf(p) < 0);
    if(sm.length){
      const NF = GHO_NUM || (GHO_NUM = new Intl.NumberFormat('en-US')), q = ghEl('p', 'ct-vs ga-opsm');
      q.appendChild(document.createTextNode('Not shown, too few games per range: '+ghoN(sm.reduce((a, y)=> a + y.t.n, 0), 'game')+' ('));
      sm.forEach((y, i)=>{
        const sw = (y.site==='cc' ? 'chess.com' : 'Lichess'), patch = Object.assign({ ga:'opp:all', speed:y.speed }, GH_UI.site==='all' ? { site:y.site==='cc' ? 'chesscom' : 'lichess' } : {});
        q.appendChild(document.createTextNode((i ? ', ' : '')+gaSpeedW(y.speed)+' on '+sw+': '));
        const b = gaGo(NF.format(y.t.n), patch, 'opsm|'+y.key+'|n', gaOpenLab(y.t.n, 'against opponents with both ratings, '+gaOprPoolW(y), wds));
        b.dataset.n = String(y.t.n);
        q.appendChild(b);
      });
      q.appendChild(document.createTextNode(').'));
      x.appendChild(q);
    }
    gaSrc(x, GA_OPR_SRC);
  }
  // one pool's block: its sentence, its line (pool, you, games), the chart, the legend (under the first chart only), the readout
  function gaRbBlock(p, k0, wds, first){
    const NF = GHO_NUM || (GHO_NUM = new Intl.NumberFormat('en-US')), pw = gaOprPoolW(p), R = p.rows;
    const blk = ghEl('div', 'rb'), D = { p, pw, site:GH_UI.site==='all' ? { site:p.site==='cc' ? 'chesscom' : 'lichess' } : {}, wds };
    blk.dataset.pool = p.key;
    GA_RB.set(blk, D);
    const say = gaOprSay(R);
    if(say) blk.appendChild(ghEl('p', 'rb-say', say));
    const k = ghEl('p', 'rb-k');
    k.appendChild(ghEl('b', '', pw));
    k.appendChild(document.createTextNode((p.end ? ' \u00b7 You '+p.end.r+(p.end.prov ? ' (provisional)' : '') : '')+' \u00b7 '+ghoN(p.t.n, 'game')));
    blk.appendChild(k);
    // your band at first (else, without a rating of yours, the band with the most games)
    const sel = R.find(r=> r.key===k0 && !r.gap) || R.find(r=> r.you) || R.reduce((a, r)=> r.t.n > a.t.n ? r : a, R[0]);
    const ch = ghEl('div', 'rb-chart'), gut = ghEl('div', 'rb-gut'), sc = ghEl('div', 'rb-sc'), cols = ghEl('div', 'rb-cols');
    gut.setAttribute('aria-hidden', 'true');
    [['rb-gp', '%'], ['rb-g50', '50%'], ['rb-gvs', 'vs'], ['rb-gn', 'games']].forEach(([c, t])=> gut.appendChild(ghEl('span', c, t)));
    cols.setAttribute('role', 'group');
    cols.setAttribute('aria-label', 'Your record by opponent rating, '+pw+'. Arrow keys move between bands, Enter opens a band\u2019s games.');
    cols.style.setProperty('--n', String(R.length));
    cols.appendChild(ghEl('div', 'rb-guide'));
    R.forEach((r, i)=>{
      const t = r.t, c = ghEl(r.gap ? 'div' : 'button', 'rb-col'+(!t.n ? ' is-none' : t.n < GHO_MIN ? ' is-thin' : t.n < GA_RB_FULL ? ' is-light' : '')
        +(r.you ? ' is-you' : '')+(r===sel ? ' is-sel' : '')+(i===0 ? ' is-first' : '')+(i===R.length - 1 ? ' is-last' : ''));
      c.dataset.k = r.key;
      if(r.gap){ c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'vs '+gaOprName(r)+': no games'); }
      else {
        c.type = 'button';
        c.tabIndex = r===sel ? 0 : -1;
        c.dataset.act = 'rbcol';
        c.dataset.fid = 'opr|'+p.key+'|'+r.key;
        c.dataset.q = JSON.stringify(Object.assign({ ga:'opp:'+r.key, speed:p.speed }, D.site));
        c.dataset.n = String(t.n);
        const sc5 = t.n >= GHO_MIN ? ', score '+Math.round(gaSc(t)*100)+' percent' : '';
        c.setAttribute('aria-label', 'vs '+gaOprName(r)+(r.kind==='b' && r.k0 ? ', '+r.k0*100+' to '+(r.k0*100 + 99) : '')+': '
          +(t.n ? t.W+' won, '+t.D+' drawn, '+t.L+' lost'+sc5+', '+ghoN(t.n, 'game')+(t.n < GHO_MIN ? ', too few to score' : '')+'.' : 'no games yet.')
          +(r.you ? ' Your band, you '+p.end.r+'.' : ''));
      }
      if(r.you) c.appendChild(ghEl('span', 'rb-tag', 'You '+p.end.r));
      const pc = ghEl('span', 'rb-pct');
      if(t.n >= GHO_MIN){ pc.textContent = String(Math.round(gaSc(t)*100)); pc.appendChild(ghEl('span', 'rb-pc', '%')); }
      c.appendChild(pc);
      const bar = ghEl('span', 'rb-bar');
      [['w', t.W], ['d', t.D], ['l', t.L]].forEach(([y, v])=>{ if(v){ const s = ghEl('i', 'rb-'+y); s.style.flexGrow = String(v); bar.appendChild(s); } });
      c.appendChild(bar);
      const lab = ghEl('span', 'rb-lab');
      if(r.kind==='a'){ lab.textContent = String(r.k0*100); lab.appendChild(ghEl('span', 'rb-plus', '+')); }
      else if(r.kind==='u' || !r.k0) lab.textContent = '<'+(r.k1 + 1)*100;
      else { lab.textContent = String(r.k0*100); lab.appendChild(ghEl('span', 'rb-s', 's')); }
      c.appendChild(lab);
      c.appendChild(ghEl('span', 'rb-n', NF.format(t.n)));
      cols.appendChild(c);
    });
    sc.appendChild(cols);
    ch.appendChild(gut);
    ch.appendChild(sc);
    blk.appendChild(ch);
    if(first){
      const leg = ghEl('ul', 'rb-leg'), li = (y, w)=>{ const e = ghEl('li'); if(y) e.appendChild(y); e.appendChild(document.createTextNode(w)); leg.appendChild(e); };
      [['w', 'Won'], ['d', 'Drawn'], ['l', 'Lost']].forEach(([y, w])=> li(ghEl('span', 'rb-sw is-'+y), w));
      const mini = ghEl('span', 'rb-mini');
      ['w', 'd', 'l'].forEach(y=> mini.appendChild(ghEl('i', 'rb-'+y)));
      li(mini, 'Faded: under 20 games');
      li(null, '% = your score, a draw counts half');
      blk.appendChild(leg);
    }
    const rd = ghEl('div', 'rb-read');
    rd.setAttribute('aria-live', 'polite');
    blk.appendChild(rd);
    gaRbShow(blk, sel ? sel.key : '');
    // pointer: the band under it in the readout until the pointer leaves the block (so its numbers can be reached); a touch's tap
    // goes through the click (GA_ACTS.rbcol). Keys: Left / Right / Home / End move (one Tab stop), Enter or Space opens
    cols.addEventListener('pointerdown', (e)=>{ const c = e.target.closest && e.target.closest('.rb-col'); GA_RB_PT = { el:c, type:e.pointerType, at:Date.now(), sel:!!c && c.classList.contains('is-sel') }; });
    cols.addEventListener('pointerover', (e)=>{ if(e.pointerType==='touch') return; const c = e.target.closest && e.target.closest('button.rb-col'); if(c) gaRbShow(blk, c.dataset.k); });
    blk.addEventListener('pointerleave', (e)=>{ if(e.pointerType!=='touch') gaRbRest(blk); });
    cols.addEventListener('focusin', (e)=>{ const c = e.target.closest && e.target.closest('button.rb-col'); if(c) gaRbSel(blk, c); });
    cols.addEventListener('keydown', (e)=>{
      if(e.metaKey || e.ctrlKey || e.altKey) return;
      const c = e.target.closest && e.target.closest('button.rb-col');
      if(!c) return;
      const all = Array.from(cols.querySelectorAll('button.rb-col')), i = all.indexOf(c);
      const j = e.key==='ArrowRight' ? Math.min(all.length - 1, i + 1) : e.key==='ArrowLeft' ? Math.max(0, i - 1) : e.key==='Home' ? 0 : e.key==='End' ? all.length - 1 : -1;
      if(j < 0) return;
      e.preventDefault();
      if(j!==i) all[j].focus();
    });
    sc.addEventListener('scroll', ()=> gaRbFit(sc), { passive:true });
    if(GA_RB_RO) GA_RB_RO.observe(sc);
    return blk;
  }
  // the readout: band k of the block (its column tinted)
  function gaRbShow(blk, k){
    const D = GA_RB.get(blk), rd = blk.querySelector('.rb-read');
    if(!D || !rd || rd.dataset.k===k) return;
    rd.dataset.k = k;
    rd.textContent = '';
    blk.querySelectorAll('.rb-col').forEach(c=> c.classList.toggle('is-on', c.dataset.k===k));
    const r = D.p.rows.find(y=> y.key===k);
    if(!r) return;
    const t = r.t, l1 = ghEl('p', 'rb-r1'), patch = Object.assign({ ga:'opp:'+r.key, speed:D.p.speed }, D.site), fid = 'opr|'+D.p.key+'|'+r.key;
    const nm = ghEl('b', 'rb-rb', 'vs '+gaOprName(r)+(r.kind==='b' && r.k0 ? ' ('+gaOprWho(r)+')' : ''));
    if(r.you) nm.appendChild(ghEl('span', 'rb-ry', ' \u00b7 your band'));
    if(!t.n) nm.appendChild(ghEl('span', 'rb-ry', ' \u00b7 no games yet'));
    l1.appendChild(nm);
    rd.appendChild(l1);
    if(!t.n) return;
    if(r.me!=null) l1.appendChild(ghEl('span', 'rb-rw', 'you were ~'+r.me+' in these games'));
    const l2 = ghEl('p', 'rb-r2'), who = 'against opponents rated '+gaOprWho(r)+', '+D.pw+', '+D.wds;
    [['W', 'win', 'won', 'w', 'you won'], ['D', 'draw', 'drawn', 'd', 'you drew'], ['L', 'loss', 'lost', 'l', 'you lost']].forEach(([y, res, w, sw, aw])=>{
      const s = ghEl('span', 'rb-rc');
      s.appendChild(ghEl('span', 'rb-sw is-'+sw));
      s.appendChild(t[y] ? gaGo(t[y]+' '+w, Object.assign({}, patch, { result:res }), fid+'|'+res, gaOpenLab(t[y], aw, who)) : ghEl('span', 'rb-z', '0 '+w));
      l2.appendChild(s);
    });
    l2.appendChild(ghEl('b', 'rb-rs', t.n >= GHO_MIN ? Math.round(gaSc(t)*100)+'%' : 'too few to score'));
    l2.appendChild(gaGo('Open '+ghoN(t.n, 'game'), patch, fid+'|n', gaOpenLab(t.n, who), 'rb-ro'));
    rd.appendChild(l2);
  }
  // the readout back on the chosen band (the pointer left); a band chosen (a tap, the keys): the chart's one Tab stop and the readout
  function gaRbRest(blk){ const s = blk.querySelector('.rb-col.is-sel'); if(s) gaRbShow(blk, s.dataset.k); }
  function gaRbSel(blk, c){
    blk.querySelectorAll('button.rb-col').forEach(b=>{ const on = b===c; b.classList.toggle('is-sel', on); if(b.tabIndex!==(on ? 0 : -1)) b.tabIndex = on ? 0 : -1; });
    gaRbShow(blk, c.dataset.k);
  }
  // a chart wider than its card scrolls sideways in its own box: it opens centered on the chosen band (and brings it back into view when
  // the box changes size: a turned iPad, the Info box), the edge with more faded. sized: the box's size changed (its ResizeObserver)
  function gaRbFit(sc, sized){
    const w = sc.clientWidth, m = sc.scrollWidth - w;
    if(sized && w && String(w)!==sc.dataset.w){
      const first = !sc.dataset.w, s = sc.querySelector('.rb-col.is-sel');
      sc.dataset.w = String(w);
      if(s && m > 1 && (first || s.offsetLeft < sc.scrollLeft || s.offsetLeft + s.offsetWidth > sc.scrollLeft + w)) sc.scrollLeft = Math.max(0, s.offsetLeft + s.offsetWidth/2 - w/2);
    }
    sc.classList.toggle('is-more-l', sc.scrollLeft > 1);
    sc.classList.toggle('is-more-r', m > 1 && sc.scrollLeft < m - 1);
  }
  // a column pressed: by mouse, pen or the keys its games open; a touch's first tap shows the band (the readout, the tint) and a
  // second tap on it opens them. A band without games only shows
  GA_ACTS.rbcol = (c)=>{
    const blk = c.closest('.rb'), pt = GA_RB_PT, touch = !!pt && pt.type==='touch' && pt.el===c && Date.now() - pt.at < 2000;
    GA_RB_PT = null;
    if(!blk) return;
    if((touch && !pt.sel) || !Number(c.dataset.n)){
      try{ c.focus({ preventScroll:true }); }catch(e){}
      gaRbSel(blk, c);
      return;
    }
    let p = null;
    try{ p = JSON.parse(c.dataset.q); }catch(e){ p = null; }
    if(p && typeof p==='object') gaApply(p, c.dataset.fid || '');
  };
  // the other view drawn in place (the buttons stay under your finger); a view chosen on a folded card opens it for the visit
  GA_ACTS.opview = (b)=>{
    const v = b.dataset.val==='g' ? 0 : 1;
    if((gaOprOn() ? 1 : 0)===v || !GA.model) return;
    const top = b.getBoundingClientRect().top;
    GH_UI.gaf = Object.assign({}, GH_UI.gaf || {}, { 'ga-opr':v });
    ghSaveFilters();
    if(gaFolded('ga-opp')) GA.unf = Object.assign({}, GA.unf || {}, { 'ga-opp':true });
    gaDrawOne(GA.model, 'ga-opp');
    const el = document.querySelector('#ga-opp .ga-opsw [data-val="'+(v ? 'r' : 'g')+'"]');
    if(!el) return;
    try{ el.focus({ preventScroll:true }); }catch(e){}
    const keep = ()=>{ const dy = el.isConnected ? el.getBoundingClientRect().top - top : 0; if(Math.abs(dy) > 1) window.scrollBy(0, dy); };
    keep();
    requestAnimationFrame(keep);
  };

