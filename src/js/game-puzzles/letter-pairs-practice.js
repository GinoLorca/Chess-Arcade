  /* ---- Letter pairs: Practice (2026-12-28; ~/pairs-work/DESIGN.md; the user, on "The exercises for each pair were never built": "let's finish
     this"). On the CLAMP tab, Yours, "Letters on the same move": under each "What to train" line, for the other pairs behind "All ten pairs", and at
     the head of a pair's own moves, a button that plays up to 10 puzzles from your games in which their best move shows BOTH letters, on the
     puzzle board that is there, and comes back to the button. The puzzles are See it coming's and Defensive Intelligence's (their search is
     the Puzzles tab's: nothing is searched here), read by the block before this one; a try counts there and here alike, nothing new is
     stored for a pair, and nothing goes to Lichess. A pair with fewer than 10 also names an exercise the app already has. Nothing shows or
     starts while a game of yours is on. Repertoire Lab hides the Puzzles, so there is none of this there (lpOn) ---- */
  // L: each pair's puzzles in the games the tab shows, null until read; r: the boards' answers (the store's m shelf, 'lp'); q, st: the boards
  // still to read and the timer reading them; t, k: the look at what changed; sig: what the last look saw; all: "All ten pairs" is open
  var LP = { L:null, see:0, def:0, of:0, r:null, q:null, nw:false, st:0, t:0, k:0, sig:'', all:false };
  // an exercise the app has for a pair with few puzzles here: its words, where it opens (a drill's own settings: nothing starts, is sent or
  // counts before you press Start there), whether it is Lichess's (rated)
  const LP_MORE = {
    CA:['Discovered checks on Lichess', 'puzzle?theme=discoveredCheck', 1], CM:['Mate in 2 on Lichess', 'puzzle?theme=mateIn2', 1], CP:['Promotion on Lichess', 'puzzle?theme=promotion', 1],
    LA:['Forks on Lichess', 'puzzle?theme=fork', 1], LM:['Trapped pieces on Lichess', 'puzzle?theme=trappedPiece', 1], LP:['Endgame Reflexes, does the king catch the pawn?', 'endgame', 0],
    AM:['Pins on Lichess', 'puzzle?theme=pin', 1], AP:['Promotion on Lichess', 'puzzle?theme=promotion', 1], MP:['Train it, block the isolated d-pawn', '', 0],
  };
  function lpOn(){ return !hrRl(); }
  function lpHere(){ return lpOn() && currentView==='history' && ctOn() && !!document.querySelector('#ct .lp-row'); }
  // ---- the pieces of the card (ckDrawMx, ckDrawMoments) ----
  function lpBtn(cls, act, fid, t){ const b = ghEl('button', cls, t || ''); b.type = 'button'; b.dataset.act = act; b.dataset.fid = fid; return b; }
  // a pair's row; at: 'lp' under its line, 'lpm' at the head of its moves
  function lpRow(k, at){
    const r = ghEl('div', 'lp-row'), b = lpBtn('ct-chip lp-go', 'ckprac', at+'|'+k), m = lpBtn('ct-l lp-more', 'ckmore', at+'l|'+k), M = LP_MORE[k];
    r.dataset.lp = k; r.hidden = true;
    b.dataset.pair = m.dataset.pair = k;
    b.append(ctDisc(CLAMP_BY[k.charAt(0)], false), ctDisc(CLAMP_BY[k.charAt(1)], false), ghEl('span', 'lp-n'));
    if(M){
      m.appendChild(ghEl('span', '', 'More: '+M[0]));
      if(M[2]){ const w = ghEl('small', '', pzrWord()); w.dataset.pzr = ''; m.append(' ', w); }
    }
    r.append(b, ghEl('span', 'lp-t'), m);
    return r;
  }
  function lpNote(){ const d = ghEl('div', 'ct-sub lp-note'); d.id = 'lp-note'; return d; }
  // "All ten pairs": the ones without a line above (add puts a pair's line and row in)
  function lpFold(tl, ks, add){
    const b = lpBtn('ct-l', 'ckfold', 'lp|all'), d = ghEl('div', 'ck-train');
    b.id = 'lp-all'; d.id = 'lp-more';
    b.setAttribute('aria-controls', 'lp-more');
    ks.forEach(k=> add(d, k));
    tl.append(b, d);
    lpFoldSet(b, d, false);
  }
  function lpFoldSet(b, d, game){
    const t = LP.all ? 'Fewer pairs' : 'All ten pairs';
    if(b.textContent!==t) b.textContent = t;
    b.setAttribute('aria-expanded', LP.all ? 'true' : 'false');
    b.hidden = game; d.hidden = game || !LP.all;
  }
  // the tab's Info box, Yours
  function lpInfo(sec){
    ['Practice: puzzles from your own games that the Puzzles tab found on this device. See it coming: find their reply, then a better move. Defensive Intelligence: stop their threat. In each, their best move shows both letters on the board, read from the position and not from your marks.',
     'Which games: the site tab, the Filters and the Date choose them. The card\u2019s Period does not.',
     'A run is up to '+GZ_RUN+' puzzles: due ones first, then new ones, the newest games first. Solved clean, a puzzle comes back after 3 days, then 1 week, 2 weeks and 1 month, then it is Learned. Anything else comes back tomorrow. The Puzzles tab counts the same tries. A puzzle can show two pairs, so a run of one can change another\u2019s numbers.',
     'How the board is read. C + L: a check that wins a piece. C + A: a check from an opened line, a check through the king to a piece behind it, or a check that a pinned piece can\u2019t take. C + M: a move that leads to mate. C + P: a check that promotes or wins a passed pawn. L + A: a fork, a pin, a skewer, an opened line or a lost guard, and a piece falls. L + M: an attacked piece has no safe move. L + P: a passed pawn with no real guard is taken. A + M: a pinned piece has no safe move. A + P: a line frees a passed pawn, holds it or wins it. M + P: a piece stands in front of a passed pawn.',
     'More: shown when a pair has fewer than '+GZ_RUN+' puzzles here. A Lichess theme is one idea, so both letters are not promised. Those puzzles count toward your Lichess puzzle rating unless Puzzle rating is off in Settings, and nothing starts until you press Start there.']
      .forEach((t, i)=>{
        const p = ghEl('p', 'ct-sub info-only', t);
        if(!i){ const n = ghEl('span', ''); n.id = 'lp-src'; p.appendChild(n); }          // (how many games each kind has looked at: lpFill)
        sec.appendChild(p);
      });
  }
  // ---- what the rows say ----
  // 'game' a game of yours is on; no puzzles on this device: 'noeng' Stockfish can't run here, 'off' the search is off, 'none' it has found none
  // yet; 'wait' the store or the boards are not read yet; 'ok'
  function lpState(){
    if(hraPlaying()) return 'game';
    if(GZ_LOADED && !GZ_TR && !SE.P.size && !DI.P.size) return OJ_NOENG ? 'noeng' : GZ_ON ? 'none' : 'off';
    return LP.L ? 'ok' : 'wait';
  }
  // the one line under "What to train": [words, a button's words, its act, its name for the keyboard]
  function lpNoteW(s){
    if(s==='game') return ['Practice: finish your game first.'];
    if(s==='wait') return ['Reading your puzzles\u2026'];
    if(s==='noeng') return ['Stockfish can\u2019t run here, so this device has no puzzles from your games.'];
    if(s==='off') return ['No puzzles on this device yet. Turn on Puzzle search in Settings to look through your games with Stockfish 16.', 'Open Settings', 'ckset', 'lp|set'];
    if(s==='none') return ['No puzzles on this device yet. The search runs while the Puzzles tab is open.', 'Open Puzzles', 'ckpuz', 'lp|puz'];
    const N = (n)=> n.toLocaleString('en-US'), k = LP.see || LP.def;
    return ['Practice plays puzzles from your own games'+(!LP.of ? '' : k < LP.of ? ' ('+N(k)+' of '+N(LP.of)+' looked at so far)' : ' (all '+N(LP.of)+' looked at)')+', not the moves counted here.'];
  }
  // beside the button: how many the pair has and how they stand ("156 in all: due today 3, new 148, later 5")
  function lpRowW(X){
    const n = X.e.length, all = n.toLocaleString('en-US')+' in all', P = [];
    if(!n) return 'No puzzles with both letters '+(X.out && (ghActiveCount() > 0 || GH_UI.site!=='all') ? 'in these Filters.' : 'yet.');
    // (these two stand without the button: the number says what it counts)
    if(X.learned===n) return n===1 ? '1 puzzle, learned.' : 'All '+ghoN(n, 'puzzle')+' learned.';
    if(!X.run) return ghoN(n, 'puzzle')+(X.learned ? ', learned '+X.learned.toLocaleString('en-US') : '')+'. Nothing due today.'+(X.next ? ' Next: '+ctDay(gzDayTs(X.next))+'.' : '');
    if(X.nw===n) return n > X.run ? all+', all new' : 'all new';
    [['due today', X.due], ['new', X.nw], ['later', X.later], ['learned', X.learned]].forEach(([w, c])=>{ if(c) P.push(w+' '+c.toLocaleString('en-US')); });
    return (n > X.run ? all+': ' : '')+P.join(', ');
  }
  function lpRowFill(r, s){
    const k = r.dataset.lp, X = s==='ok' ? LP.L[k] : null, run = X ? X.run : 0, M = LP_MORE[k], t = X ? lpRowW(X) : s==='game' && r.closest('#ct-mom') ? 'Practice: finish your game first.' : '';          // (at the head of a pair's moves the one line is out of sight)
    const more = !!M && s!=='game' && s!=='wait' && (!X || X.e.length < GZ_RUN) && (!M[2] || !!getLichessToken());
    const sig = [s, run, t, more].join('|');
    if(r._lp===sig) return;
    r._lp = sig;
    const b = r.querySelector('.lp-go'), w = s==='wait', p = 'Practice '+ghoN(w ? GZ_RUN : run, 'puzzle');
    r.classList.toggle('is-wait', w);          // (its room is kept while the puzzles are read: the card doesn't grow under the finger)
    b.querySelector('.lp-n').textContent = p;
    b.setAttribute('aria-label', p+': '+CLAMP_BY[k.charAt(0)].short+' and '+CLAMP_BY[k.charAt(1)].short);
    b.hidden = !w && !run;
    r.querySelector('.lp-t').textContent = t;
    r.querySelector('.lp-more').hidden = !more;
    r.hidden = !w && !t && !more;
  }
  // everything of this on the tab, from what is known now; only what changed is written. The keyboard on something that is gone (nothing left
  // today, a line in the fold when a game begins): on the pair's own line, else on the heading over it
  function lpFill(){
    const box = document.getElementById('ct'), R = box ? Array.from(box.querySelectorAll('.lp-row')) : [];
    if(!R.length) return;
    const s = lpState(), fo = document.activeElement, d = document.getElementById('lp-note'), all = document.getElementById('lp-all');
    if(d){
      const w = lpNoteW(s), sig = w.join('|');
      if(d._lp!==sig){
        d._lp = sig;
        d.textContent = w[0];
        if(w[1]) d.append(' ', lpBtn('ct-l', w[2], w[3], w[1]));
      }
    }
    const src = document.getElementById('lp-src'), sw = !LP.L ? '' : ' Looked at so far: See it coming '+LP.see.toLocaleString('en-US')+' and Defensive Intelligence '+LP.def.toLocaleString('en-US')+' of '+ghoN(LP.of, 'game')+'.';
    if(src && src.textContent!==sw) src.textContent = sw;
    if(all) lpFoldSet(all, document.getElementById('lp-more'), s==='game');
    R.forEach(r=> lpRowFill(r, s));
    if(fo && fo.isConnected && box.contains(fo) && !fo.closest('[hidden]')) return;
    if(!fo || !fo.dataset || !/^(lp|tr\|)/.test(fo.dataset.fid || '')) return;
    const mo = fo.closest('#ct-mom'), el = !mo && fo.dataset.pair ? box.querySelector('.ck-tr[data-pair="'+fo.dataset.pair+'"]') : null;
    ctFocus(el && !el.closest('[hidden]') ? el : document.getElementById(mo ? 'ct-mom-h' : 'ck-mx-h'));
  }
  // ---- the puzzles, read ----
  // what the rows rest on: the games and Filters, a game of yours, the store, the attempts, the search's switch, the day
  function lpSig(){ return [gzQKey(), hraPlaying(), GZ_LOADED && !GZ_TR, GZ_ON, OJ_NOENG, GZ_AV, GZ_FV, SE.P.size, DI.P.size, gzDay(ghoBriefNow())].join('|'); }
  // the tab was drawn, or something changed: the store asked for, the boards read, the rows written. Nothing is loaded or read during a game
  function lpSync(){
    if(!lpHere()) return;
    if(!hraPlaying()){
      if(!nowPlayingAt && hraLiveDue(30000)) hraLive();          // (a game left with Back is forgotten: Lichess is asked once)
      if(lpSig()!==LP.sig || (LP.q && !LP.st)){
        if(GZ_TR || !GZ_LOADED){ GZ_TR = false; gzLoad(); }          // (the store the Puzzles tab reads; it may have been read for Train it alone)
        if(GZ_LOADED) lpLook();
      }
    }
    LP.sig = lpSig();
    lpFill();
    lpTick();
  }
  // a look every 2 s while a row is on screen (5 a second while the store is being read): a game that starts or ends, a try counted elsewhere
  function lpTick(){
    if(LP.t) return;
    LP.t = setTimeout(()=>{
      LP.t = 0;
      if(!lpHere()) return;          // (lpSync starts it again)
      if(!document.hidden){
        if(!olBusy() && (!nowPlayingAt || nowPlayingGame) && hraLiveDue(30000)) hraLive();          // is it over? (one left with Back is forgotten: is it still on?)
        if(lpSig()!==LP.sig || (LP.q && !LP.st)) lpSync();
      }
      lpTick();
    }, lpState()==='wait' && LP.k++ < 50 ? 200 : 2000);
  }
  // the boards without an answer yet, 8 ms at a time, then each pair's list. One that stopped (you left, a game began) goes on at the next look
  function lpLook(){
    if(!LP.r){ const K = GZ.M.lp; LP.r = K && K.v===LP_V && K.r && typeof K.r==='object' ? Object.assign({}, K.r) : {}; }
    LP.q = [];
    lpEach(it=>{ if(LP.r[lpKey(it)]===undefined) LP.q.push(it); });
    if(!LP.st) LP.st = setTimeout(lpStep, 0);
  }
  function lpEach(f){ [SE.P, DI.P].forEach(M=> M.forEach(f)); }
  function lpStep(){
    LP.st = 0;
    if(!LP.q || !lpHere() || document.hidden || hraPlaying()) return;
    const t0 = performance.now();
    while(LP.q.length && performance.now() - t0 < 8){ const it = LP.q.pop(); LP.r[lpKey(it)] = lpRead(it); LP.nw = true; }
    if(LP.q.length){ LP.st = setTimeout(lpStep, 0); return; }
    LP.q = null;
    if(LP.nw){          // kept on this device, without the puzzles that are gone
      const r = {};
      lpEach(it=>{ const k = lpKey(it); r[k] = LP.r[k] || ''; });
      LP.nw = false; LP.r = r;
      GZ.M.lp = { k:'lp', v:LP_V, r };
      gzPut({ m:[GZ.M.lp] });
    }
    lpMake();
    lpFill();
  }
  // each pair's puzzles, newest first, by the Puzzles tab's own joins (the site tab, the Filters, the Date; its model is not touched), with how they
  // stand. A defense on a position an older kind holds is left out: there the Puzzles tab asks the older kind's question
  function lpMake(){
    const u = ghMe(), f = Object.assign({}, GH_FILTERS, { ck:'', variant:'', ga:'' }), W = gzScope(u), today = gzDay(ghoBriefNow()), out = {};
    const md = { u, f, from:gaFrom(f.date || '', gaNow()), W, ent:[], n:{} }, inW = new Map(W.map(g=> [String(g.id), g])), other = GZ_FONLY.some(k=> !!f[k]);
    const own = (it)=> it.kind==='see' || !diHeldKey(it), ks = (it)=> (LP.r[lpKey(it)] || '').split(' ').filter(k=> out[k]);
    LP_KS.forEach(k=>{ out[k] = { e:[], due:0, nw:0, later:0, learned:0, next:0, run:0, out:false }; });
    seJoin(md, inW, other); diJoin(md, inW, other);
    md.ent.filter(e=> own(e.it) && !!gzRunAt(e.it.f, e)).sort((a, b)=> (b.at - a.at) || (a.q - b.q)).forEach(e=>{
      const A = GZ.A.get(e.it.f);
      ks(e.it).forEach(k=>{
        const X = out[k];
        X.e.push(e);
        if(!A || !Array.isArray(A.t) || !A.t.length) X.nw++;
        else if(A.lv >= GZ_LEARNED) X.learned++;
        else if(A.due > 0 && A.due <= today) X.due++;
        else { X.later++; if(A.due > today && (!X.next || A.due < X.next)) X.next = A.due; }
      });
    });
    LP_KS.forEach(k=>{ out[k].run = gzDeal(out[k].e, today).length; });          // (the number on the button is the run's)
    // a pair with none here: has this account any outside the Filters?
    const me = String(u || '').toLowerCase();
    if(LP_KS.some(k=> !out[k].e.length)) lpEach(it=>{ if(own(it) && Array.isArray(it.games) && it.games.some(G=> G.site==='c' || (!!me && G.u===me))) ks(it).forEach(k=>{ out[k].out = true; }); });
    LP.L = out; LP.of = W.length; LP.see = md.see.looked; LP.def = md.di.looked;
  }
  // ---- pressed (ckAct) ----
  function lpAct(t, a){
    if(!lpOn()) return;
    if(a==='ckfold'){ LP.all = !LP.all; lpFill(); return; }
    if(hraPlaying()) return lpSync();          // (a game of yours began since the last look: the line says so)
    if(a==='ckset') ghOpenSettingsAt('gz-field');
    else if(a==='ckpuz') ghoSetView('puzzles');
    else if(a==='ckmore') lpOpenMore(t.dataset.pair);
    else if(a==='ckprac') lpPlay(t.dataset.pair, t.dataset.fid);
  }
  function lpPlay(k, fid){
    const L = LP.L && LP.L[k] ? gzDeal(LP.L[k].e, gzDay(ghoBriefNow())) : [];
    if(!L.length) return lpSync();
    CT.back = { y:window.scrollY, fid };
    // (dik: Defensive Intelligence's plain question; without it the board would ask as the tile last pressed on the Puzzles tab does)
    spPlayQueue(L.map(e=> e.it.f), 0, GZ_KW.see, { home:'ga', to:'CLAMP', kind:'game', dik:'all', lp:k, n0:L.length, first:new Map(), again:0, ents:new Map(L.map(e=> [e.it.f, e])) });
  }
  function lpOpenMore(k){
    if(k!=='MP') return openDeepLink(LP_MORE[k][1]);
    ghoSetView('positions');
    psOpen('isolated-d-pawn', 0, { stay:'#ps-train-h' });
    // (new this visit, the page is still counting "How you play it" above, which pushes Train it down when it comes: shown again each time
    // the page grows, until you touch anything, for 10 s)
    const go = ()=>{ if(currentView==='history' && GH_UI.view==='positions' && GH_UI.pcard==='isolated-d-pawn') psShow(document.getElementById('ps-train'), '#ps-train-h'); };
    const T = ['wheel', 'touchstart', 'pointerdown', 'keydown'], ro = typeof ResizeObserver==='function' ? new ResizeObserver(go) : null;
    const off = ()=>{ if(ro) ro.disconnect(); T.forEach(t=> window.removeEventListener(t, off, true)); };
    go();
    if(ro) ro.observe(document.getElementById('ps-page'));
    T.forEach(t=> window.addEventListener(t, off, { passive:true, capture:true }));
    setTimeout(off, 10000);
  }
