  /* ---- Plans (Plan Explorer, first cut, 2026-12-01): on the page of a structure with researched plans (PS_PLANS: the
     Isolated d-pawn first) the Plans section takes the place of "What each side wants". "Plans for" picks a side (yours first
     when the page came from a game of yours, else role a's); its plans are a radio list; the picked plan's key point, when
     it has one, sits under the list (a position where the plan is right or not yet, with the engine's two moves and the
     board facts behind it); every board is a master game's position, never one of the user's games (2026-12-01); its card says what it does, what to check first, right when / wrong when, shows a typical maneuver on a small board
     with its letters (each move a button that steps the board) and its master games, each opened on the review board at the
     plan's move (plOpenGame). A board is shown as it was played, never mirrored: one from the other orientation says
     "Colors reversed"; only the general text follows the page's colors (psSay). The pick is remembered per card on this
     device (PS_PREF.pl) and rides in the link (pl=a2) when it is not the page's first. Keys, Magic Keyboard first: P the
     list; in it Up, Down, Home, End and 1-3 pick, Left and Right the side, Enter opens the picked plan's master game (G too,
     anywhere on the page); M the maneuver (one Tab stop), Left and Right along its moves. Nothing is written but the pick
     (a review run on a master game stays in memory, hrSave); nothing is fetched but a master game's moves
     the first time it opens without them in the app (plGameMoves). ---- */
  function plOf(id){ return typeof PS_PLANS==='object' && PS_PLANS && PS_PLANS.cards && Object.prototype.hasOwnProperty.call(PS_PLANS.cards, id) ? PS_PLANS.cards[id] : null; }
  // a plan's game is from the Lichess masters database unless it says site:'lichess.org' (an online game on lichess.org itself,
  // both players rated 2300+; 2026-12-12). A card citing any such game heads its lists "Model games" and names them in the page's
  // source line; such a game links to its own page and is never asked of the masters database (the app has its moves).
  function plLi(g){ return !!g && g.site==='lichess.org'; }
  function plOnline(PL){ return !!PL && ['a', 'b'].some(r=> (PL[r] || []).some(p=> p.g.some(plLi))); }
  // a plan's game on Lichess, from side's view (white, black), at ply
  function plGameUrl(g, side, ply){ return 'https://lichess.org/'+(plLi(g) ? '' : 'import/master/')+g.id+'/'+side+(ply ? '#'+ply : ''); }
  // the way round the plans are read: a structure that is the same for both sides (sym: the open center, 2026-12-10) has
  // its plans written with White as role a, so they never turn round with the page; every other card follows the page's m
  function plM(id, m){ const r = psCard(id); return r && r.sym ? 0 : (m ? 1 : 0); }
  // the side a page shows first: yours when it came from a game of yours, else role a (a side with no plans never)
  function plFirst(id, m){ const PL = plOf(id), L = psSides(m).filter(r=> PL && PL[r] && PL[r].length); return L[0] || 'a'; }
  // the pick: { s, a, b } (a link's pl= first, then what this device remembers, else the first plan of the first side)
  function plPick(id, m){
    const PL = plOf(id), P = psPref(), was = P.pl && P.pl[id], ok = (r, i)=> !!(PL && PL[r] && i >= 0 && i < PL[r].length);
    const x = was ? { s:was.s, a:was.a, b:was.b } : { s:plFirst(id, m), a:0, b:0 };
    if(!ok(x.s, 0)) x.s = plFirst(id, m);
    ['a', 'b'].forEach(r=>{ if(!ok(r, x[r])) x[r] = 0; });
    return x;
  }
  function plSave(id, x){ const P = psPref(); P.pl = P.pl || {}; P.pl[id] = { s:x.s, a:x.a, b:x.b }; psPrefSave(); }
  // the page opened from a game of yours (psOpen with your color, a link with as= and no pl=): your side's plans first, the
  // plan picked on each side kept (2026-12-01: a side remembered from before never wins over yours then)
  function plArrive(id, m){
    const mm = plM(id, m && psFlips(id) ? 1 : 0);
    if(!plOf(id) || !GH_UI.pc) return;
    const x = plPick(id, mm), s = plFirst(id, mm);
    if(x.s===s) return;
    x.s = s; plSave(id, x);
    if(PS_UI.pl && PS_UI.pl.id===id && PS_UI.pl.m===mm) plDraw();
  }
  // pl=a2 for the link, or '' when the page shows its first plan
  function plLink(id, m){
    if(!plOf(id)) return '';
    m = plM(id, m);
    const x = plPick(id, m);
    return x.s===plFirst(id, m) && !x[x.s] ? '' : x.s+(x[x.s] + 1);
  }
  // a link's pl= (ghApplyViewParams): kept for that card, drawn at once when its page is the one open
  function plFromLink(id, v){
    const PL = plOf(id), k = /^([ab])([1-9])$/.exec(String(v || ''));
    if(!PL || !k || !PL[k[1]] || Number(k[2]) > PL[k[1]].length) return;
    const x = plPick(id, plM(id, GH_UI.pm ? 1 : 0)); x.s = k[1]; x[k[1]] = Number(k[2]) - 1;
    plSave(id, x);
    if(PS_UI.pl && PS_UI.pl.id===id) plDraw();
  }
  function plScore(s){ return String(s).replace(/^-/, '\u2212'); }
  function plSay(t){ return String(t).replace(/'/g, '\u2019'); }      // a board's own text: its squares as played
  function plNum(fen, ply){ const f = String(fen).split(' '), n = Number(f[5]) || 1, b = f[1]==='b' ? 1 : 0, i = ply + b; return Math.floor(i/2 + n)+(i % 2 ? '...' : '.'); }
  // a list of SAN from a position, numbered as a book writes it: [[number or '', san], ...]
  function plNumbered(fen, L){ return L.map((s, i)=>{ const f = String(fen).split(' '), b = f[1]==='b' ? 1 : 0; return [(i + b) % 2 && i ? '' : plNum(fen, i), s]; }); }
  // the plan side's color on a board of orientation bm (1: Black has the pawn there)
  function plColor(role, bm){ const pawn = bm ? 'black' : 'white'; return role==='a' ? pawn : (pawn==='white' ? 'black' : 'white'); }
  function psPlans(x, id, m, PL){
    const w = ghEl('div', 'pl-x'), sd = ghEl('div', 'pl-sides'), lab = ghEl('span', 'ghv-k', 'Plans for'), row = ghEl('div', 'toggle-row ghv-chips pl-for');
    PS_UI.pl = { id, m, PL, step:-1, root:w };          // (the section is filled before it is on the page: its parts are found from root)
    lab.id = 'pl-for-k';
    row.setAttribute('role', 'group'); row.setAttribute('aria-labelledby', 'pl-for-k');
    psSides(m).forEach(r=>{
      const col = psColor(r, m), has = !!(PL[r] && PL[r].length), b = psBtn('toggle', '');
      b.dataset.plSide = r; b.dataset.fid = 'pl-side-'+r;
      const i = ghEl('i', 'ps-sw is-'+r); i.setAttribute('aria-hidden', 'true');
      b.appendChild(i);
      b.appendChild(ghEl('b', '', col+(GH_UI.pc===col.toLowerCase() ? ' (you)' : '')));
      b.appendChild(ghEl('span', 'pl-sl', '\u00b7 '+(has ? psRoleIs(id, r, m) : 'plans not written yet')));
      if(!has) b.disabled = true;
      row.appendChild(b);
    });
    sd.appendChild(lab); sd.appendChild(row);
    w.appendChild(sd);
    const g = ghEl('div', 'pl-grid'), lw = ghEl('div', 'pl-lw'), list = ghEl('div', 'pl-list'), kp = ghEl('div', 'pl-kpw'), dt = ghEl('div', 'pl-dw ps-dt');
    list.id = 'pl-list'; list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-keyshortcuts', 'P');
    kp.id = 'pl-kp'; dt.id = 'pl-dt';
    lw.appendChild(list);
    g.appendChild(lw); g.appendChild(kp); g.appendChild(dt);
    w.appendChild(g);
    w.appendChild(ghEl('p', 'pl-src', PL.src));
    x.appendChild(w);
    plDraw();
  }
  // the side's toggles, its list, the key point and the card, for the pick as it is now
  function plDraw(){
    const U = PS_UI.pl, list = U && U.root.querySelector('.pl-list');
    if(!U || !list) return;
    const { id, m, PL } = U, x = plPick(id, m), role = x.s, L = PL[role] || [], k = x[role];
    U.root.querySelectorAll('.pl-for .toggle').forEach(b=>{ const on = b.dataset.plSide===role; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    list.setAttribute('aria-label', psColor(role, m)+'\u2019s plans');
    const fa = list.contains(document.activeElement);
    list.textContent = '';
    L.forEach((p, i)=>{
      const b = psBtn('pl-it', '');
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i===k ? 'true' : 'false'); b.tabIndex = i===k ? 0 : -1;
      b.dataset.plI = String(i); b.dataset.fid = 'pl-it-'+i;
      const rd = ghEl('span', 'pl-rd'); rd.setAttribute('aria-hidden', 'true');
      b.appendChild(rd);
      b.appendChild(ghEl('span', 'pl-t', psSay(p.t, m, psLib(id).fen)));
      b.appendChild(ghEl('span', 'pl-d', psSay(p.d, m, psLib(id).fen)));
      list.appendChild(b);
    });
    psTie(list);
    if(fa){ const b = list.querySelector('[aria-checked="true"]'); if(b) try{ b.focus({ preventScroll:true }); }catch(e){} }
    U.step = -1;
    const X = { id, m, role, i:k, plan:L[k], fen:psLib(id).fen };
    U.X = X;
    plKeyPoint(U.root.querySelector('.pl-kpw'), X);
    const dt = U.root.querySelector('.pl-dw');
    if(PS_UI.refs && dt.contains(PS_UI.refs.unit)) psRefsClear(true);          // (its pressed words leave the board with it)
    plCard(dt, X);
    if(dt.isConnected) psRefsLink(dt);          // (the page's first card: psPageBuild links it with the rest)
    ghSyncHash();
  }
  // the key point: a position where the plan is right, or not yet; the engine's moves there, why, the facts behind it
  function plKeyPoint(box, X){
    box.textContent = '';
    const k = X.plan && X.plan.kp;
    if(!k) return;
    const d = ghEl('div', 'pl-kp'), hh = ghEl('div', 'pl-hh');
    hh.appendChild(ghEl('span', 'ps-k', 'The key point'));
    if(k.m!==X.m) hh.appendChild(ghEl('span', 'ps-tag', 'Colors reversed'));
    d.appendChild(hh);
    d.appendChild(ghEl('p', 'pl-kp-h', plSay(k.h)));
    d.appendChild(ghEl('p', 'pl-meta', plSay(k.at)));
    const r = ghEl('div', 'pl-kp-r');
    k.rows.forEach(x=>{ r.appendChild(ghEl('b', '', plNum(k.fen, 0)+x[0])); r.appendChild(ghEl('span', 'pl-s', plScore(x[1]))); r.appendChild(ghEl('span', 'pl-w', plSay(x[2]))); });
    d.appendChild(r);
    d.appendChild(ghEl('p', 'ps-p', plSay(k.why)));
    const f = ghEl('div', 'pl-facts');
    k.facts.forEach(t=> f.appendChild(ghEl('span', 'ps-tag', plSay(t))));
    d.appendChild(f);
    box.appendChild(d);
    psTie(box);
  }
  // the picked plan's card
  function plCard(box, X){
    const p = X.plan, m = X.m, t = (s)=> psSay(s, m, X.fen);
    box.textContent = '';
    box.className = 'pl-dw ps-dt is-'+X.role;
    if(!p) return;
    const h = ghEl('h4', 'ps-dt-h', t(p.t));
    const sym = !!(psCard(X.id) || {}).sym;          // (the same structure for both: "White, in the open center")
    h.appendChild(ghEl('span', '', psColor(X.role, m)+(sym ? ', in ' : X.role==='a' ? ', with ' : ', against ')+psRoleIs(X.id, sym ? X.role : 'a', m)));
    box.appendChild(h);
    box.appendChild(ghEl('p', 'ps-p', t(p.does)));
    const ul = (L)=>{ const u = ghEl('ul', 'pl-ul'); L.forEach(s=> u.appendChild(ghEl('li', '', t(s)))); return u; };
    if(p.chk.length){ box.appendChild(ghEl('div', 'ps-k', 'Check first')); box.appendChild(ul(p.chk)); }
    if(p.ok.length || p.no.length){
      const c = ghEl('div', 'pl-cols'), A = ghEl('div', ''), B = ghEl('div', '');
      A.appendChild(ghEl('div', 'ps-k', 'Right when')); A.appendChild(ul(p.ok));
      B.appendChild(ghEl('div', 'ps-k', 'Wrong when')); B.appendChild(ul(p.no));
      c.appendChild(A); c.appendChild(B);
      box.appendChild(c);
    }
    if(p.bd){
      const bd = p.bd, hh = ghEl('div', 'pl-hh');
      hh.appendChild(ghEl('span', 'ps-k', 'Typical maneuver'));
      if(bd.m!==m) hh.appendChild(ghEl('span', 'ps-tag', 'Colors reversed'));
      box.appendChild(hh);
      const mv = ghEl('div', 'pl-mv'), b = ghEl('div', 'pl-bd'), r = ghEl('div', 'pl-mvr'), ms = ghEl('div', 'pl-mvs');
      b.id = 'pl-bd';
      ms.setAttribute('role', 'group'); ms.setAttribute('aria-label', 'The maneuver, move by move: each move shows the board after it; Left and Right step'); ms.setAttribute('aria-keyshortcuts', 'M');
      let grp = null;
      plNumbered(bd.fen, bd.mv).forEach((y, i)=>{
        if(y[0] || !grp){ grp = ghEl('span', 'pl-g'); ms.appendChild(grp); }
        if(y[0]) grp.appendChild(ghEl('span', 'pl-n', y[0]));
        const s = psBtn('', y[1]);
        s.dataset.plStep = String(i); s.dataset.fid = 'pl-step-'+i; s.setAttribute('aria-pressed', 'false'); s.tabIndex = i ? -1 : 0;          // (one Tab stop: plBoard moves it)
        s.setAttribute('aria-label', (y[0] || plNum(bd.fen, i))+y[1]);
        grp.appendChild(s);
      });
      r.appendChild(ms);
      r.appendChild(ghEl('p', 'ps-p', plSay(bd.say)));
      r.appendChild(ghEl('p', 'pl-meta', plSay(bd.src)));
      mv.appendChild(b); mv.appendChild(r);
      box.appendChild(mv);
      plBoard(-1);
    }
    if(p.g.length){
      box.appendChild(ghEl('div', 'ps-k', (plOnline(plOf(X.id)) ? 'Model game' : 'Master game')+(p.g.length===1 ? '' : 's')));
      const gl = ghEl('ul', 'ps-ul ps-gms');
      p.g.forEach((g, i)=>{
        const li = ghEl('li', ''), hh = ghEl('div', 'ps-from-h');
        hh.appendChild(ghEl('b', '', g.w+' vs '+g.b));
        hh.appendChild(ghEl('span', '', g.ev+', '+g.yr+' \u00b7 '+(g.res==='1/2-1/2' ? '\u00bd-\u00bd' : g.res)));
        if(g.m!==m) hh.appendChild(ghEl('span', 'ps-tag', 'Colors reversed'));
        li.appendChild(hh);
        li.appendChild(ghEl('p', 'ps-p', plSay(g.what)));
        const f = ghEl('div', 'pl-gm-b'), mvn = Math.ceil(g.ply/2);
        // (Repertoire Lab's copy has no Lichess connection: there a game opens here only with its moves in the app or kept)
        if(!hrRl() || g.mv || plMgLoad()[g.id]){
          const o = psBtn('btn btn-ghost pl-open', 'Open at move '+mvn);
          o.dataset.plG = String(i); o.dataset.fid = 'pl-open-'+X.role+X.i+'-'+i;
          o.setAttribute('aria-label', 'Open '+g.w+' vs '+g.b+' on the board at move '+mvn+', '+(g.ply % 2 ? 'White' : 'Black')+'\u2019s '+g.san);
          if(!i){ o.setAttribute('aria-keyshortcuts', 'G'); o.title = 'Open at move '+mvn+' (G)'; }
          f.appendChild(o);
        }
        f.appendChild(ghEl('span', 'ps-gm-f', g.at));
        const a = ghEl('a', 'btn-link ps-lk', 'Lichess');
        a.href = plGameUrl(g, plColor(X.role, g.m), g.ply);
        a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.setAttribute('aria-label', 'Open '+g.w+' vs '+g.b+' on Lichess, in a new tab');
        f.appendChild(a);
        li.appendChild(f);
        const n = ghEl('p', 'pl-note'); n.setAttribute('role', 'status');
        li.appendChild(n);
        gl.appendChild(li);
      });
      box.appendChild(gl);
    }
    psTie(box);
  }
  // the maneuver's board after its first n+1 moves (-1: the start, with the plan's arrows), the plan's side at the bottom
  function plBoard(n){
    const U = PS_UI.pl, X = U && U.X, bd = X && X.plan && X.plan.bd, box = U && U.root.querySelector('.pl-bd');
    if(!bd || !box) return;
    let st = hvStateFromFen(bd.fen), last = null;
    for(let i = 0; i <= n && i < bd.mv.length; i++){ const f = hvFindMoveBySan(st, bd.mv[i]); if(!f) break; last = f.move; st = f.next; }
    U.step = n;
    const col = X.role==='a' ? 'G' : 'B', flip = plColor(X.role, bd.m)==='black';
    const ar = last ? [{ f:idxToAlg(last.from), t:idxToAlg(last.to), c:col }] : bd.ar.map(a=> ({ f:a[0], t:a[1], c:col }));
    const fen = last ? pzStateToFEN(st) : bd.fen, el = nbMiniBoard({ fen, flip, arrows:ar, squares:[], label:'', ply:null, line:null, extra:[], coords:true });
    const mv = n >= 0 ? plNum(bd.fen, n)+bd.mv[n] : '';
    el.setAttribute('aria-label', (mv ? 'After '+mv : 'The position')+', '+(flip ? 'Black' : 'White')+' at the bottom'+(mv ? '' : '; arrows for '+bd.ar.map(a=> a[0]+'-'+a[1]).join(', ')));
    box.textContent = '';
    box.appendChild(el);
    U.root.querySelectorAll('.pl-mvs button').forEach(b=>{ const k = Number(b.dataset.plStep), on = k===n; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.tabIndex = k===Math.max(0, n) ? 0 : -1; });
  }
  // a part of Plans its key brings on screen (P, M): from top down, under the page's top bar, when el isn't all on the screen
  function plShow(top, el){
    const r = el.getBoundingClientRect(), pad = gaTopPad(top);
    if(r.top >= pad && r.bottom <= window.innerHeight) return;
    try{ window.scrollTo({ top:Math.max(0, Math.round(window.scrollY + top.getBoundingClientRect().top - pad)) }); }catch(e){}
  }
  function plSide(r){
    const U = PS_UI.pl;
    if(!U || !U.PL[r] || !U.PL[r].length) return;
    const x = plPick(U.id, U.m);
    if(x.s===r) return;
    x.s = r; plSave(U.id, x); plDraw();
  }
  function plSet(i, focus){
    const U = PS_UI.pl;
    if(!U) return;
    const x = plPick(U.id, U.m), L = U.PL[x.s] || [];
    if(i < 0 || i >= L.length) return;
    if(x[x.s]!==i){ x[x.s] = i; plSave(U.id, x); plDraw(); }
    if(focus){ const b = document.querySelector('#pl-list [data-pl-i="'+i+'"]'); if(b) try{ b.focus({ preventScroll:false }); }catch(e){} }
  }
  // ---- a master game on the review board: never the source id (notes, reviews and marks never land on a game that isn't
  // yours: 'pm-'+id, the pzaOpen rule), the marker _model (as _puzzle: no notes, no structures header or tab, no phase card,
  // no per-game cards), its moves checked against the plan's position first, the plan's side at the bottom, Back to the page ----
  var PL_MG_KEY = 'wavyChessPrepMasterGames', PL_MG = null;          // on this device: { v:1, g:{ id: its SAN moves } }, a master game's moves once fetched
  function plMgLoad(){
    if(PL_MG) return PL_MG;
    PL_MG = Object.create(null);
    try{ const o = JSON.parse(localStorage.getItem(PL_MG_KEY) || 'null'); if(o && o.v===1 && o.g && typeof o.g==='object') Object.keys(o.g).forEach(k=>{ if(/^[A-Za-z0-9]{8}$/.test(k) && typeof o.g[k]==='string' && o.g[k].length < 8000) PL_MG[k] = gnCleanSan(o.g[k]); }); }catch(e){}
    return PL_MG;
  }
  function plMgKeep(id, mv){
    const G = plMgLoad(), ks = Object.keys(G);
    G[id] = mv;
    while(ks.length >= 24) delete G[ks.shift()];
    try{ localStorage.setItem(PL_MG_KEY, JSON.stringify({ v:1, g:G })); }catch(e){}
  }
  // its moves: the app's own copy (embed_plans.py: every game of the Isolated d-pawn's plans has them, 2026-12-01), the one
  // kept here, else once from the Lichess masters database by id (the explorer's host, hxFetch: only the id is sent, with your
  // Lichess token as every explorer call; a card whose games are not in the app yet). { mv } or { why }
  async function plGameMoves(g){
    if(g.mv) return { mv:g.mv };
    const k = plMgLoad()[g.id];
    if(k) return { mv:k };
    if(hrRl() || plLi(g)) return { why:'rl' };          // (a lichess.org game is not in the masters database)
    if(!getLichessToken()) return { why:'token' };
    if(Date.now() < hxBackoffUntil) return { why:'429' };
    try{
      const r = await hxFetch(HX_HOST+'/masters/pgn/'+encodeURIComponent(g.id));
      if(r.status===429){ hxBackoffUntil = Math.max(hxBackoffUntil, Date.now() + 60000); return { why:'429' }; }
      if(r.status===404) return { why:'gone' };
      if(!r.ok) return { why:'net' };
      const t = await r.text(), mv = gnSanFromMovetext(String(t).split('\n').filter(l=> !/^\s*\[/.test(l)).join(' ').replace(/\{[^}]*\}/g, ' '));
      if(!mv || !plGameOk(g, mv)) return { why:'bad' };          // (kept only once it is known to reach the plan's position)
      plMgKeep(g.id, mv);
      return { mv };
    }catch(e){ return { why:'net' }; }
  }
  var PL_WHY = { token:'To open this game here, connect Lichess in Settings. The Lichess link opens it on Lichess.',
    rl:'The Lichess link opens this game.', '429':'Lichess asked to slow down. Try again in a minute.',
    net:'Couldn\u2019t reach Lichess for this game\u2019s moves. Check the connection and try again.',
    gone:'Lichess didn\u2019t send this game\u2019s moves, so it can\u2019t open here. Try the Lichess link.',
    bad:'This game\u2019s moves don\u2019t reach the plan\u2019s position, so it can\u2019t open here. The Lichess link opens it.' };
  // the moves reach the plan's position (when it is known) and play its move at its ply
  function plGameOk(g, mv){
    const T = String(mv).split(' ').filter(Boolean);
    if(T.length < g.ply) return false;
    const st = hvBuildPlyStates(T, pzStartPosition());
    if(st.sanMoves.length!==T.length) return false;
    if(g.fen && pzStateToFEN(st.plyStates[g.ply - 1]).split(' ').slice(0, 3).join(' ')!==g.fen.split(' ').slice(0, 3).join(' ')) return false;
    return String(T[g.ply - 1]).replace(/[+#!?]+$/, '')===g.san;
  }
  function plNote(btn, t){ const n = btn.closest('li') && btn.closest('li').querySelector('.pl-note'); if(n && n.textContent!==t) n.textContent = t; }
  async function plOpenGame(i, btn){
    const U = PS_UI.pl, X = U && U.X, g = X && X.plan && X.plan.g[i];
    if(!g || !btn || btn.dataset.busy) return;
    plNote(btn, '');
    if(olBusy()){ plNote(btn, 'Finish your game first.'); return; }
    const far = !g.mv && !plMgLoad()[g.id];
    if(far) pzaBusy(btn, true);
    const r = await plGameMoves(g);
    if(far) pzaBusy(btn, false);
    if(currentView!=='history' || !PS_UI.pl || PS_UI.pl.X!==X) return;          // moved on while it fetched
    if(!r.mv){ plNote(btn, PL_WHY[r.why] || PL_WHY.net); return; }
    if(!plGameOk(g, r.mv)){ plNote(btn, PL_WHY.bad); return; }
    if(olBusy()){ plNote(btn, 'Finish your game first.'); return; }
    const side = plColor(X.role, g.m);
    const game = { id:'pm-'+g.id, variant:'standard', moves:r.mv, players:{ white:{ user:{ name:g.w } }, black:{ user:{ name:g.b } } },
      winner:g.res==='1-0' ? 'white' : g.res==='0-1' ? 'black' : undefined,
      _model:{ id:g.id, site:g.site || '', color:side, ev:g.ev, yr:g.yr, res:g.res, back:psName(X.id), ret:{ y:window.scrollY, top:btn.getBoundingClientRect().top, fid:btn.dataset.fid } } };
    hvOpen(game, null, { at:{ ply:g.ply }, flip:side==='black' });
  }
  // Back (the link, Escape): the structure's page as it was, the keyboard on the same Open button
  function plReturn(){
    const Z = HV_STATE ? HV_STATE.game._model : null;
    showView('history');
    if(!Z) return;
    const r = Z.ret;
    const put = ()=>{
      if(currentView!=='history') return;
      const el = r.fid ? document.querySelector('#ps-page-body [data-fid="'+CSS.escape(r.fid)+'"]') : null;
      if(el && r.top!=null) window.scrollTo({ top:Math.max(0, window.scrollY + el.getBoundingClientRect().top - r.top) });
      else if(r.y!=null) window.scrollTo({ top:r.y });
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    };
    put();
    requestAnimationFrame(put);
  }
  // the review's header for a master game: its players, event and year, its result; no opening, no prep
  function plRenderHead(S){
    const Z = S.game._model;
    document.getElementById('hv-title').textContent = S.whiteName+' vs '+S.blackName;
    const res = document.getElementById('hv-result');
    res.textContent = '';
    res.appendChild(hvEl('span', 'hv-result-text', Z.res==='1/2-1/2' ? '\u00bd-\u00bd' : Z.res));
    document.getElementById('hv-meta').textContent = Z.ev+', '+Z.yr+(plLi(Z) ? '' : ' \u00b7 Lichess masters database');          // (a lichess.org game's event says so)
    const op = document.getElementById('hv-opening');
    op.textContent = ''; op.hidden = true; op.removeAttribute('title');
    document.getElementById('hv-pgn').value = S.sanMoves.length ? gnMovetext(S.sanMoves.join(' ')) : '';
  }
  function plMasterUrl(Z, ply){ return plGameUrl(Z, Z.color, ply); }
  (function(){
    const body = document.getElementById('ps-page-body');
    body.addEventListener('click', (e)=>{
      const b = e.target.closest('button');
      if(!b || !PS_UI.pl || !b.closest('#ps-x-plans')) return;
      if(b.dataset.plSide) plSide(b.dataset.plSide);
      else if(b.dataset.plI!=null) plSet(Number(b.dataset.plI), false);
      else if(b.dataset.plStep!=null){ const n = Number(b.dataset.plStep); plBoard(PS_UI.pl.step===n ? -1 : n); }
      else if(b.dataset.plG!=null) plOpenGame(Number(b.dataset.plG), b);
    });
    body.addEventListener('keydown', (e)=>{
      const U = PS_UI.pl, t = e.target;
      if(!U || e.metaKey || e.ctrlKey || e.altKey || !t.closest || e.isComposing) return;
      const it = t.closest('#pl-list .pl-it'), st = t.closest('#pl-dt .pl-mvs button');
      if(it){
        const L = Array.from(document.querySelectorAll('#pl-list .pl-it')), i = L.indexOf(it), k = e.key;
        let j = -1;
        // Left and Right: the side on the left or on the right of "Plans for" (2026-12-01: iPad Safari's Tab can skip buttons)
        if(k==='ArrowLeft' || k==='ArrowRight'){
          const R = Array.from(U.root.querySelectorAll('.pl-for .toggle')).filter(b=> !b.disabled).map(b=> b.dataset.plSide), to = R[R.indexOf(plPick(U.id, U.m).s) + (k==='ArrowRight' ? 1 : -1)];
          e.preventDefault();
          if(to) plSide(to);          // (plDraw puts the keyboard on that side's picked plan)
          return;
        }
        if(k==='ArrowDown') j = (i + 1) % L.length;
        else if(k==='ArrowUp') j = (i + L.length - 1) % L.length;
        else if(k==='Home') j = 0;
        else if(k==='End') j = L.length - 1;
        else if(/^[1-9]$/.test(k) && Number(k) <= L.length) j = Number(k) - 1;
        else if(k==='Enter'){ e.preventDefault(); const o = document.querySelector('#pl-dt .pl-open'); if(o) o.click(); return; }
        if(j < 0) return;
        e.preventDefault();
        plSet(j, true);
      }
      else if(st && U.X && U.X.plan && U.X.plan.bd){
        const n = U.X.plan.bd.mv.length, k = e.key;
        const j = k==='ArrowRight' ? Math.min(n - 1, U.step + 1) : k==='ArrowLeft' ? Math.max(-1, U.step - 1) : k==='Home' ? -1 : k==='End' ? n - 1 : null;
        if(j==null) return;
        e.preventDefault();
        plBoard(j);
        const b = document.querySelector('#pl-dt .pl-mvs button[data-pl-step="'+Math.max(0, j)+'"]');
        if(b) try{ b.focus({ preventScroll:true }); }catch(err){}
      }
    });
    // T: Train it (2026-12-20, SPEC 8.4): its section at the top of the screen and the keyboard on the first side's Start (on its
    // heading while no Start can be pressed). A structure's page with Train it only, never in Repertoire Lab; the guards of P, G and M
    document.addEventListener('keydown', (e)=>{
      if(!(e.key==='t' || e.key==='T') || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.defaultPrevented || e.repeat) return;
      if(currentView!=='history' || GH_UI.view!=='positions' || ghpSub()!=='structures' || !GH_UI.pcard || !trOn(GH_UI.pcard) || trRl()) return;
      const T = e.target;
      if(T && (/^(INPUT|TEXTAREA|SELECT)$/.test(T.tagName) || T.isContentEditable)) return;
      if(document.querySelector('.modal-overlay.active') || (T && T.closest && T.closest('[role="menu"], [role="dialog"]'))) return;
      const sec = document.getElementById('ps-train');
      if(!sec || sec.closest('[hidden]') || !sec.firstChild) return;
      e.preventDefault();
      const go = sec.querySelector('.tr-find:not(:disabled)') || sec.querySelector('.tr-go:not(:disabled)');          // (stage 2) Find my positions first (a Mac's look)
      psShow(sec, go ? null : '#ps-train-h');
      if(go) try{ go.focus({ preventScroll:true }); }catch(err){}
    });
    // P: the plan list (its section opened first); M: the picked plan's maneuver (2026-12-01); G: its master game. On a
    // structure's page with plans only, never in a text field, a menu, a dialog or with a modifier (the pen keys only count a
    // held letter: these are pressed). P and M bring what they put the keyboard on under the page's top bar when it isn't all there
    document.addEventListener('keydown', (e)=>{
      const k = e.key;
      if(!(k==='p' || k==='P' || k==='g' || k==='G' || k==='m' || k==='M') || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.defaultPrevented || e.repeat) return;
      if(currentView!=='history' || GH_UI.view!=='positions' || ghpSub()!=='structures' || !GH_UI.pcard || !PS_UI.pl || PS_UI.pl.id!==GH_UI.pcard) return;
      const T = e.target;
      if(T && (/^(INPUT|TEXTAREA|SELECT)$/.test(T.tagName) || T.isContentEditable)) return;
      if(document.querySelector('.modal-overlay.active') || (T && T.closest && T.closest('[role="menu"], [role="dialog"]'))) return;
      const x = document.getElementById('ps-x-plans'), f = document.getElementById('ps-f-plans'), mv = document.querySelector('#pl-dt .pl-mv');
      if(!x || !f || ((k==='m' || k==='M') && !mv)) return;          // (a plan with no maneuver: M is nobody's)
      e.preventDefault();
      if(x.hidden){ x.hidden = false; f.setAttribute('aria-expanded', 'true'); psPref().s.plans = 1; psPrefSave(); }
      if(k==='p' || k==='P'){ const b = document.querySelector('#pl-list [aria-checked="true"]'); if(b){ try{ b.focus({ preventScroll:true }); }catch(err){} plShow(f.closest('.ps-sec') || f, document.getElementById('pl-list')); } }
      else if(k==='m' || k==='M'){ const b = mv.querySelector('.pl-mvs button[tabindex="0"]') || mv.querySelector('.pl-mvs button'); if(b){ try{ b.focus({ preventScroll:true }); }catch(err){} plShow(mv.previousElementSibling || mv, mv); } }
      else { const o = document.querySelector('#pl-dt .pl-open'); if(o){ try{ o.scrollIntoView({ block:'nearest' }); }catch(err){} o.click(); } }
    });
    // the review board's Back link while a master game is open (capture: ahead of its own data-nav listener, which it stops)
    const back = document.querySelector('#view-play-history .back-link');
    document.addEventListener('click', (e)=>{
      if(!back.contains(e.target) || !HV_STATE || !HV_STATE.game._model) return;
      e.preventDefault();
      e.stopPropagation();
      plReturn();
    }, true);
  })();
