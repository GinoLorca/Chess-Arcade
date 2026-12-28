  /* ================= GAME HISTORY ================= */
  // Chess.com-style browsable game list, built on Lichess's own game-export
  // API (GET /api/games/user/{username}) -- reverse-chronological, paged
  // with `until` (the oldest game's createdAt in the current batch minus
  // 1ms), and lastFen=true so each row's mini-board thumbnail comes for
  // free without replaying the whole game. The first page is 50 games; while
  // the list is on screen the rest of the newest 200 load in the background
  // (100 a request, one request at a time, never during a sync), then "Load
  // more games" adds 100 a click, up to 2,000 kept in memory. Filtering is
  // done here, over what's loaded; the filters are remembered and ride in
  // the #history link. Each row also has the user's own notes (GAME NOTES,
  // after Saved Puzzles), and noted games that aren't loaded can still show,
  // built from the summary kept with each note.
  const GH_STATE = { games:[], ids:new Set(), username:null, loadedFor:null, cursor:null, exhausted:false, loading:false,
    error:'', offline:false, capped:false, shown:50, extras:new Map(), facets:null, gen:0, fillTimer:0 };
  const GH_FIRST = 50, GH_PAGE = 100, GH_FILL_TO = 200, GH_CAP = 2000, GH_WINDOW = 50;
  const GH_FILTERS_KEY = 'wavyChessPrepGameHistoryFilters';
  const GH_THUMBS = new Map();     // id|lastFen -> built .plaque-board, reused across renders
  let ghThumbStyle = null, ghFetching = false, ghTextTimer = 0, ghBackoffTimer = 0;
  let ghComboForce = false;       // a filter set from outside the box (a pick, a link, Clear) rewrites it even while focused

  function ghPieceCode(entry){
    return entry ? (entry.color + entry.type.toUpperCase()) : null;
  }
  function ghBuildMiniBoard(container, board){
    container.innerHTML = '';
    for(let r=7;r>=0;r--){
      for(let c=0;c<8;c++){
        const idx = r*8+c;
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0) ? 'dark' : 'light');
        const code = ghPieceCode(board[idx]);
        if(code && PIECE_SVG[code]){
          const wrap = document.createElement('span');
          wrap.className = 'piece-wrap';
          wrap.innerHTML = PIECE_SVG[code];
          sq.appendChild(wrap);
        }
        container.appendChild(sq);
      }
    }
  }
  // Time controls, keyed like the filter: '900-10', 'corr-3' (days a move),
  // 'corr'. Labels: "15+10", "5 min", Lichess's 15/30/45-second starts as
  // quarter/half/three-quarter minutes, "3 days".
  function ghTcKey(g){
    if(g && g.clock && g.clock.initial!=null) return Math.round(Number(g.clock.initial)||0)+'-'+Math.round(Number(g.clock.increment)||0);
    return g && g.daysPerTurn ? 'corr-'+Math.round(Number(g.daysPerTurn)||0) : 'corr';
  }
  function ghMinStr(sec){
    if(sec % 60 === 0) return String(sec/60);
    const f = { 15:'\u00bc', 30:'\u00bd', 45:'\u00be' }[sec];
    return f || String(Math.round(sec/6)/10);
  }
  function ghTcLabelKey(key){
    let m = /^(\d+)-(\d+)$/.exec(key||'');
    if(m){ const ini = Number(m[1]), inc = Number(m[2]); return inc ? ghMinStr(ini)+'+'+inc : ghMinStr(ini)+' min'; }
    m = /^corr-(\d+)$/.exec(key||'');
    if(m && Number(m[1])) return m[1]==='1' ? '1 day' : m[1]+' days';
    return 'Correspondence';
  }
  function ghTcLabel(g){ return ghTcLabelKey(ghTcKey(g)); }
  function ghFormatClock(clock){ return clock ? ghTcLabelKey(ghTcKey({ clock })) : 'Correspondence'; }
  var GH_DATE_FMT = null;
  function ghFormatDate(ts){
    // one formatter, made once: toLocaleDateString with options builds a new one on every call (a row each)
    try{
      if(!GH_DATE_FMT) GH_DATE_FMT = new Intl.DateTimeFormat(undefined, { month:'short', day:'numeric', year:'numeric' });
      return GH_DATE_FMT.format(new Date(ts));
    }catch(e){ return new Date(ts).toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' }); }
  }
  async function ghEnsureUsername(){
    if(GH_STATE.username) return GH_STATE.username;
    const token = getLichessToken();
    if(!token) return null;
    try{
      const res = await fetch('https://lichess.org/api/account', { headers:{ Authorization:'Bearer '+token } });
      if(!res.ok) return null;
      const acct = await res.json();
      if(getLichessToken()!==token) return null;     // the token changed while this was out
      GH_STATE.username = acct.username;
      return GH_STATE.username;
    }catch(e){ return null; }
  }
  // The account the listed games belong to (also while a new token's account
  // is being checked).
  function ghMe(){ return GH_STATE.username || GH_STATE.loadedFor || null; }
  // Whose game it is: a summary row (a noted game not loaded) says so itself.
  function ghMyColor(g, username){
    if(g._me) return g._me;
    const u = String(username||'').toLowerCase();
    return g.players && g.players.white && g.players.white.user && g.players.white.user.id===u ? 'white' : 'black';
  }
  function ghPlayers(g, username){
    const me = ghMyColor(g, username), P = g.players || {};
    return { me, mine:P[me] || {}, opp:P[me==='white' ? 'black' : 'white'] || {} };
  }
  function ghOppName(p){
    return (p && p.user && p.user.name) || (p && p.aiLevel!=null ? 'Lichess AI level '+p.aiLevel : 'Anonymous');
  }
  // A rating after the game, for a row (2026-11-30, the user: "you see the opponent's rating after the game, but you don't see my
  // own rating after the game"): both numbers on a row mean the same thing. chess.com sends ratings after the game (the opponent's
  // as it comes, yours kept in ccAfter); Lichess sends them before the game with the change (ratingDiff): the opponent's after = the
  // two added, yours from ghLiChain. A casual game changes nothing. d, the change: Lichess's own; chess.com's only where
  // ccDeriveRatings could trust it (ccMyDiff). prov: Lichess calls the rating provisional.
  // { r, d, prov } (d null when not known), or null when the rating after the game isn't known (never a guess). A summary row (a noted
  // game not loaded, a game Repertoire Lab hands over from a PGN, Play Online's game just ended) keeps one number a side and not which:
  // null (ghMyRatingEl shows Repertoire Lab's own as its PGN has it). me: your color when p is your side, else ''
  function ghAfter(g, p, me){
    if(!g || !p || g._summary) return null;
    if(g.site==='cc'){
      const r = me ? (g.ccAfter ? g.ccAfter[me] : null) : p.rating;
      if(typeof r!=='number' || !isFinite(r)) return null;
      return { r, d:me && g.rated && typeof g.ccMyDiff==='number' ? g.ccMyDiff : null, prov:false };
    }
    if(me){ const m = ghLiChain(); if(m.has(g.id)) return m.get(g.id); }
    return ghLiOwn(g, p, !!me);
  }
  function ghRatingNum(v){ return typeof v==='number' ? v : v!=null && v!=='' ? Number(v) : NaN; }
  // a Lichess game's numbers on their own: rated, the rating + its change (none without one); casual, the rating as it stands, but
  // never yours while Lichess calls it provisional (with no rated game of the kind before it, that is Lichess's 1500 for a kind not
  // played yet: ghLiChain shows one it can tell from the game before)
  function ghLiOwn(g, p, mine){
    const s = ghRatingNum(p.rating), d = typeof p.ratingDiff==='number' && isFinite(p.ratingDiff) ? p.ratingDiff : null, prov = !!p.provisional;
    if(!isFinite(s)) return null;
    if(!g.rated) return mine && prov ? null : { r:s, d:null, prov };
    return d==null ? null : { r:s + d, d, prov };
  }
  // Your Lichess ratings after the game, game by game (2026-11-30, from the review): Lichess keeps your rating at a game's start and
  // adds the game's change to your rating as it stands when the game ENDS. So the games of a kind (perf), in the order they ended
  // (lastMoveAt), each one's start checked against the rated one before it: its rating after (rating + change): the start is right,
  // rating + change; its START: the two were played at the same time (the user's 2024-05-16: three blitz games all started at 1255),
  // each change went on top of the rating left by whichever ended first, and the export doesn't say which did (they ended by a claim
  // after the last move), so none of the run shows one (only their sum is known: the next game starts at 1255 - 162 - 32 - 50 = 1011);
  // anything else (points given back in between, a game not here): none. The first rated game of a kind here: rating + change. A
  // casual game: the rating, when its start is the rated one before it's rating after, or with none before it when not provisional.
  // id -> { r, d, prov } or null; worked out again when the list changes. A game not in the list (a noted one fetched alone): ghLiOwn.
  var GH_LICH = null;
  function ghLiChain(){
    const L = GH_STATE.games, u = ghMe();
    if(GH_LICH && GH_LICH.L===L && GH_LICH.n===L.length && GH_LICH.u===u) return GH_LICH.m;
    const m = new Map(), last = new Map();          // per kind, its last rated game: { id, s (its start), a (the rating after it) }
    const t = (g)=> Number(g.lastMoveAt) || Number(g.createdAt) || 0;
    L.filter(g=> g && g.players && !g._summary && g.site!=='cc').sort((a, b)=> (t(a) - t(b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).forEach(g=>{
      const p = ghPlayers(g, u).mine, s = ghRatingNum(p.rating), d = typeof p.ratingDiff==='number' && isFinite(p.ratingDiff) ? p.ratingDiff : null;
      const k = g.perf || g.speed || '', q = last.get(k), prov = !!p.provisional;
      if(!isFinite(s)){ m.set(g.id, null); return; }
      if(!g.rated){ m.set(g.id, (q ? s===q.a : !prov) ? { r:s, d:null, prov } : null); return; }
      if(d==null){ m.set(g.id, null); return; }
      let a = s + d, ok = !q || s===q.a;
      if(!ok && s===q.s){ a = q.a + d; m.set(q.id, null); }       // at the same time as the one before: the change went on top of its
      m.set(g.id, ok ? { r:a, d, prov } : null);
      last.set(k, { id:g.id, s, a });
    });
    GH_LICH = { L, n:L.length, u, m };
    return m;
  }
  function ghDiffText(d){ return d > 0 ? '+'+d : d < 0 ? '\u2212'+(-d) : '\u00b10'; }
  // Where "you 1102 (+8)" goes: a line of its own under the opponent's name on wide screens (one place to look on every row);
  // on phones after Rated in the time control (no extra line per row). Chosen 2026-11-30 from the pictures (A / B / C).
  // "you 1102 (+8)": the number in the opponent's rating's style; its words for a pointer and a screen reader
  function ghMyRatingEl(g, P){
    const a = ghAfter(g, P.mine, P.me);
    // a game Repertoire Lab hands over from its own PGN ('r_' and six characters): yours as its Elo tag has it, like the opponent's
    const pgn = !a && !!g && g._summary && /^r_[0-9a-z]{6}$/.test(String(g.id || '')) && isFinite(ghRatingNum(P.mine.rating)) ? ghRatingNum(P.mine.rating) : null;
    if(!a && pgn==null) return null;
    const s = ghEl('span', 'history-my-rating', 'you\u00a0'+(a ? a.r : pgn));     // "you 1102" stays together; the change may go under it on a narrow phone
    if(!a){ s.title = 'Your rating in this game\'s PGN: '+pgn; return s; }
    if(a.d!=null){ s.appendChild(document.createTextNode(' ')); s.appendChild(ghEl('span', 'gh-mr-d', '('+ghDiffText(a.d)+')')); }
    const site = g.site==='cc' ? 'chess.com' : 'Lichess';
    const kind = String((g.site==='cc' ? g.ccKey : g.perf) || g.speed || '').replace(/-live$/, '').replace(/-daily$/, ' daily');
    s.title = 'Your '+(a.prov ? 'provisional ' : '')+site+(kind ? ' '+kind : '')+' rating after this game: '+a.r
      +(a.d!=null ? ' ('+ghDiffText(a.d)+(g.site==='cc' ? ' since your previous rated '+(kind ? kind+' ' : '')+'game' : '')+')' : g.rated ? '' : ' (a casual game: no change)');
    return s;
  }
  // Who you played, by name (2026-11-09, the user: "names identified to openings ... so we can attribute certain
  // openings and certain patterns to certain people"): a game's opponent ('' when the game doesn't say), and the
  // opponents of a list of games ("Samuel Htun", "Samuel Htun ×2 and Leo Park", "Ann Lee, Bo Kim and 3 more").
  // Still in your words: "you" is whoever's games these are.
  function ghoOppOf(g){
    const n = g ? ghOppName(ghPlayers(g, ghMe()).opp) : '';
    return n==='Anonymous' || /^(opponent|\?)$/i.test(n.trim()) ? '' : n.trim();
  }
  function ghoWho(list, max){
    max = max || 2;
    const m = new Map();
    (list || []).forEach(e=>{ const n = ghoOppOf(e.g); if(!n) return; const k = n.toLowerCase(), x = m.get(k) || { n, k:0, at:0 }; x.k++; x.at = Math.max(x.at, e.at || 0); m.set(k, x); });
    const a = Array.from(m.values()).sort((p, q)=> q.k - p.k || q.at - p.at || p.n.localeCompare(q.n));
    if(!a.length) return '';
    const nm = (x)=> x.k > 1 ? x.n+' \u00d7'+x.k : x.n;
    if(a.length <= max) return a.length===2 ? nm(a[0])+' and '+nm(a[1]) : nm(a[0]);
    return a.slice(0, max).map(nm).join(', ')+' and '+(a.length - max)+' more';
  }
  function ghGameResult(g, username){
    const me = ghMyColor(g, username);
    return !g.winner ? 'draw' : (g.winner===me ? 'win' : 'loss');
  }
  // Opening family = Lichess's name before its first ":" or "," ("Caro-Kann Defense"; "Rapport-Jobava System"
  // for "Rapport-Jobava System, with e6"); the variation is the rest. Accents are folded for slugs and searching.
  function ghFold(s){
    s = String(s==null ? '' : s);
    try{ s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }catch(e){}
    return s;
  }
  function ghSlug(s){ return ghFold(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); }
  function ghFamily(g){ const n = g.opening && g.opening.name ? String(g.opening.name) : ''; return n.split(/[:,]/)[0].trim(); }
  function ghVariation(g){ const n = g.opening && g.opening.name ? String(g.opening.name) : ''; const i = n.search(/[:,]/); return i>=0 ? n.slice(i+1).trim() : ''; }
  function ghOpeningSlug(g){ const f = ghFamily(g); return f ? ghSlug(f) : 'none'; }
  const GH_VARIANTS = { standard:'Standard', chess960:'Chess960', fromPosition:'From position', kingOfTheHill:'King of the Hill',
    threeCheck:'Three-check', antichess:'Antichess', atomic:'Atomic', horde:'Horde', racingKings:'Racing Kings', crazyhouse:'Crazyhouse', bughouse:'Bughouse' };
  function ghVariantLabel(v){ return GH_VARIANTS[v] || String(v||''); }
  function ghIsStd(g){ return !g.variant || g.variant==='standard'; }
  function ghPlies(g){
    if(g._plies!=null) return g._plies;
    const m = String(g.moves||'').trim();
    return m ? m.split(/\s+/).length : 0;
  }
  function ghEndGroup(st){
    if(st==='mate') return 'mate';
    if(st==='resign') return 'resign';
    if(st==='outoftime') return 'time';
    if(st==='draw' || st==='stalemate' || st==='insufficientMaterialClaim' || st==='repetition' || st==='fiftyMove' || st==='timeVsInsufficient') return 'draw';
    return 'other';
  }
  function ghPrettySlug(slug){
    if(slug==='none') return 'Unknown';
    return String(slug||'').split('-').filter(Boolean).map(w=> w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
  }

  /* ---- Filters: state, validation, storage, the #history link ---- */
  const GH_F_DEFAULT = { speed:'', result:'', opening:'', oq:'', color:'', tc:'', rated:'', opp:'', gap:'', end:'', eg:'', oj:'', len:'', date:'', variant:'', notes:false, rep:'', ck:'', ga:'', gold:false, fav:false };
  const GH_F_SETS = { speed:['ultraBullet','bullet','blitz','rapid','classical','correspondence'], result:['win','loss','draw'],
    color:['white','black'], rated:['rated','casual'], gap:['higher','even','lower'], end:['mate','resign','time','draw','other'],
    len:['short','medium','long'], date:['3','7','15','30','90','year'], oj:['done','not','lost','away','open','below'], eg:['yes','no','ahead','level','behind','levelq','levelo','pawn','rook','queen','bishopOpp','bishopSame','knight','bishopKnight','minor','rookMinor','queenMix','uneven'] };
  const GH_PARAM_KEYS = ['speed','result','opening','oq','color','tc','rated','opp','gap','end','eg','oj','len','date','variant','notes','rep','ck','ga','gold','fav'];
  var EG = new Map(), EG_JOB = null, EG_SIG = '', EG_DONE = false;       // each game's endgame (where it begins, the kinds it went through): egEnsure
  // the repertoire filter (gho*, SPEC B.7): opening / trunk / course / chapter / line, outside, or a spot
  const GH_REP_RE = /^(?:w\.[A-Za-z0-9_-]{1,64}\.[A-Za-z0-9_-]{1,64}\.(?:[0-9a-f]{32}|n)\.[0-9a-z]{1,12}|[ot]\.[A-Za-z0-9_-]{1,64}|[kc]\.[A-Za-z0-9_-]{1,64}\.[A-Za-z0-9_-]{1,64}|l(?:\.[A-Za-z0-9_-]{1,64}){3}|x\.[wb](?:\.(?:none|[a-z0-9]+(?:-[a-z0-9]+)*))?|s\.[0-9a-f]{8}(?:\.(?:t\.[A-Za-z0-9_-]{1,64}|c\.[A-Za-z0-9_-]{1,64}\.[A-Za-z0-9_-]{1,64}|x\.[wb]))?|m\.[0-9a-f]{16})$/;
  const GH_SECONDARY = ['rated','gap','end','eg','oj','len','date','opp','variant','gold'];
  let GH_FILTERS = Object.assign({}, GH_F_DEFAULT);
  const GH_UI = { more:false, open:false, view:'games', osort:'games', site:'all', osub:'overview', asub:'overview', vrank:'played', vlvl:'c', gaf:{}, gzk:'all', psub:'structures', pcard:'', pm:0, pc:'' };   // site: the All | Lichess | Chess.com tab (chesscom SPEC B.1); psub: Positions' sub-tab; pcard, pm: the pawn structure whose page is open (links only)
  // Typed text: what a link can carry safely (the hash is decoded twice).
  function ghCleanText(s){ return ghFold(s).replace(/[^A-Za-z0-9 _.:'-]/g, '').replace(/\s{2,}/g, ' ').replace(/^\s+/, '').slice(0, 40); }
  function ghValidFilters(f){
    const o = Object.assign({}, GH_F_DEFAULT);
    if(!f || typeof f!=='object') return o;
    Object.keys(GH_F_SETS).forEach(k=>{ if(GH_F_SETS[k].includes(String(f[k]))) o[k] = String(f[k]); });
    if(typeof f.opening==='string' && f.opening.length<=60 && /^(none|[a-z0-9]+(-[a-z0-9]+)*)$/.test(f.opening)) o.opening = f.opening;
    if(typeof f.tc==='string' && /^(\d{1,5}-\d{1,3}|corr-\d{1,2}|corr)$/.test(f.tc)) o.tc = f.tc;
    if(typeof f.variant==='string' && /^[A-Za-z0-9]{1,20}$/.test(f.variant)) o.variant = f.variant;
    o.oq = o.opening ? '' : ghCleanText(f.oq).trim();
    o.opp = ghCleanText(f.opp).trim();
    o.notes = f.notes===true || f.notes==='1' || f.notes===1;
    o.gold = f.gold===true || f.gold==='1' || f.gold===1;      // Golden rules (2026-11-24): games whose analysis has one
    o.fav = f.fav===true || f.fav==='1' || f.fav===1;          // Favorites (2026-12-06): your starred games (fv*)
    if(typeof f.rep==='string' && f.rep.length<=200 && GH_REP_RE.test(f.rep)) o.rep = f.rep;
    if(/^(?:[CLAMP]|none)$/.test(String(f.ck))) o.ck = String(f.ck);      // CLAMP: games with that letter, or with no marks (ct*)
    // Analytics' drill-down key (ga*): links only, never saved. The app decodes the hash before URLSearchParams reads it, so a
    // link's "prev:30+acc:a:r" arrives as "prev:30 acc:a:r": the grammar has no spaces, so a space is its '+'
    const ga = typeof f.ga==='string' ? f.ga.replace(/ /g, '+') : '';
    if(gaValid(ga)) o.ga = ga;
    return o;
  }
  (function ghLoadFilters(){
    try{
      const d = JSON.parse(localStorage.getItem(GH_FILTERS_KEY) || 'null');
      if(d && typeof d==='object'){
        GH_FILTERS = ghValidFilters(d.f); GH_FILTERS.ga = ''; GH_UI.more = !!(d.ui && d.ui.more);
        GH_UI.view = d.ui && (d.ui.view==='openings' || d.ui.view==='groups' || d.ui.view==='positions' || d.ui.view==='clamp' || d.ui.view==='tactics' || d.ui.view==='analytics' || d.ui.view==='puzzles') ? d.ui.view : 'games';
        GH_UI.gzk = gzValidK(d.ui && d.ui.gzk);                             // Puzzles: the Show chip
        GH_UI.dil = diValidL(d.ui && d.ui.dil);                             // Puzzles: Defensive Intelligence's tile
        if(d.ui && typeof d.ui.osort==='string' && /^[a-z]{1,8}$/.test(d.ui.osort)) GH_UI.osort = d.ui.osort;
        if(d.ui && /^(all|lichess|chesscom)$/.test(String(d.ui.site))) GH_UI.site = d.ui.site;
        GH_UI.boards = !!(d.ui && d.ui.boards); GH_UI.bmom = d.ui && (d.ui.bmom==='b' || d.ui.bmom==='k') ? d.ui.bmom : 'a';
        GH_UI.osub = d.ui && d.ui.osub==='variations' ? 'variations' : 'overview';     // Openings: Overview | Variations
        GH_UI.asub = d.ui && d.ui.asub==='blunders' ? 'blunders' : 'overview';         // Analytics: Overview | Blunder Forensics
        GH_UI.same = !!(d.ui && d.ui.same);                                            // Openings: Same mistake again opened
        GH_UI.psub = d.ui && d.ui.psub==='find' ? 'find' : 'structures';               // Positions: Pawn structures | Find a position
        if(d.ui && /^(played|best|worst|job)$/.test(String(d.ui.vrank))) GH_UI.vrank = d.ui.vrank;
        GH_UI.vlvl = d.ui && d.ui.vlvl==='l' ? 'l' : 'c';
        GH_UI.gaf = gaFoldsValid(d.ui && d.ui.gaf);                         // Analytics: the cards you folded or opened
      }
    }catch(e){}
  })();
  function ghSaveFilters(){
    try{ localStorage.setItem(GH_FILTERS_KEY, JSON.stringify({ v:1, f:Object.assign({}, GH_FILTERS, { ga:'' }), ui:{ more:!!GH_UI.more, view:GH_UI.view, osort:GH_UI.osort, site:GH_UI.site, boards:!!GH_UI.boards, bmom:GH_UI.bmom==='b' || GH_UI.bmom==='k' ? GH_UI.bmom : 'a', osub:GH_UI.osub==='variations' ? 'variations' : 'overview', asub:GH_UI.asub==='blunders' ? 'blunders' : 'overview', same:!!GH_UI.same, psub:GH_UI.psub==='find' ? 'find' : 'structures', vrank:GH_UI.vrank, vlvl:GH_UI.vlvl==='l' ? 'l' : 'c', gaf:gaFoldsValid(GH_UI.gaf), gzk:gzValidK(GH_UI.gzk), dil:diValidL(GH_UI.dil) } })); }catch(e){}
  }
  function ghIsOn(k){ return k==='oq' ? (!GH_FILTERS.opening && !!GH_FILTERS.oq) : k==='fav' ? !!GH_FILTERS.fav && fvOn() : !!GH_FILTERS[k]; }      // (no Favorites in Repertoire Lab's frame: fvOn)
  function ghActiveCount(){ return GH_PARAM_KEYS.filter(ghIsOn).length; }
  function ghSecondaryCount(){ return GH_SECONDARY.filter(ghIsOn).length; }
  function ghFilterParams(){
    const p = new URLSearchParams();
    GH_PARAM_KEYS.forEach(k=>{ if(!ghIsOn(k)) return; p.set(k, k==='notes' || k==='gold' || k==='fav' ? '1' : GH_FILTERS[k]); });
    return p;
  }
  // A link with any filter in it replaces the whole set (and is remembered);
  // a bare #history keeps the remembered one.
  function ghApplyFilterParams(params){
    if(!params || !GH_PARAM_KEYS.some(k=> params.has(k))) return false;
    const raw = {};
    GH_PARAM_KEYS.forEach(k=>{ if(params.has(k)) raw[k] = params.get(k); });
    GH_FILTERS = ghValidFilters(raw);
    GHO_DRILL = null;                // a link sets the filters itself: nothing to put back
    gaDrillKeep();                   // (Analytics' drill-down: only a reload of its own list keeps its undo list)
    ghFiltersChanged(true);
    return true;
  }
  function ghSyncHash(){ if(currentView==='history') dlSyncHash('history', false, GH_TAB_STEP ? { step:true } : null); }      // (a Games sub-tab pressed: a step, ghGamesSub)
  function ghFiltersChanged(now){
    GH_STATE.shown = GH_WINDOW;
    GH_FAV_KEEP = null;              // (a star taken off under Favorites: its game goes with any change of the filters, fvKept)
    ghSaveFilters();
    clearTimeout(ghTextTimer);
    // the link first, then the redraw: written while the page is still clean, the address costs nothing
    if(now){ ghSyncHash(); ghComboForce = true; ghUserGo = true; try{ ghRender(); } finally{ ghComboForce = false; ghUserGo = false; } }
    else { ghSyncFilterUI(); ghTextTimer = setTimeout(()=>{ ghSyncHash(); ghRender(); }, ghTextPause()); }     // typed: it still waits for a finger scrolling the list
  }
  // the pause after a letter before the list follows: longer on a touch keyboard and after a slow redraw, so it lands
  // when you stop typing, not between letters
  function ghTextPause(){
    const touch = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
    return Math.min(450, Math.max(touch ? 250 : 150, Math.round(GH_RENDER_MS*3)));
  }
  function ghSetFilters(patch){
    GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, patch));
    ghFiltersChanged(true);
  }
  function ghSetFilterText(k, text){
    const v = ghCleanText(text).trim();
    const patch = { [k]:v };
    if(k==='oq') patch.opening = '';
    GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, patch));
    ghFiltersChanged(false);
  }
  function ghClearFilters(){
    GH_FILTERS = Object.assign({}, GH_F_DEFAULT);
    ['gh-opening', 'gh-opp'].forEach(id=>{ const el = document.getElementById(id); if(el) el.value = ''; });
    ghFiltersChanged(true);
  }
  // a game's "Family: Variation" group as an Openings row filters by it (ghoCut, then cut like ghCleanText); '' when no variation.
  // "X, with e6" groups as "X: with e6" (ghoCut), so its row lists those games only, as a "X: Variation" row does (fix8 F2)
  function ghOqKey(g){ const q = g && g.opening && g.opening.name ? ghoCut(g.opening.name) : ''; return q.indexOf(':')>=0 ? ghCleanText(q).trim().toLowerCase() : ''; }
  // every such group of the loaded games (both sites), rebuilt when a list changes
  var GH_OQ_GROUPS = null;
  function ghOqGroups(){
    const li = GH_STATE.games, cc = ccGames(), c = GH_OQ_GROUPS;
    if(c && c.li===li && c.nl===li.length && c.cc===cc && c.nc===cc.length) return c.set;
    const set = new Set();
    li.forEach(g=>{ const k = ghOqKey(g); if(k) set.add(k); });
    cc.forEach(g=>{ const k = ghOqKey(g); if(k) set.add(k); });
    GH_OQ_GROUPS = { li, nl:li.length, cc, nc:cc.length, set };
    return set;
  }
  var ghOmQ = null, ghOmT = '';
  const GH_NAME_FOLD = new WeakMap();      // game -> { n, c, nf, cf }: its names folded once
  function ghNameFold(g){
    const n = g.opening && g.opening.name || '', c = g.opening && g.opening.cc || '';
    let f = GH_NAME_FOLD.get(g);
    if(!f || f.n!==n || f.c!==c){ f = { n, c, nf:ghFold(n).toLowerCase(), cf:c ? ghFold(c).toLowerCase() : '' }; GH_NAME_FOLD.set(g, f); }
    return f;
  }
  function ghOpeningMatchesText(g, q){
    if(q!==ghOmQ){ ghOmQ = q; ghOmT = ghFold(q).toLowerCase().trim(); }      // the same text for every game of a redraw
    const t = ghOmT;
    if(!t) return true;
    // the whole name of a variation group (an Openings row, or typed out in full): that group only, so "Englund Gambit
    // Complex: Soller Gambit" leaves out "... Soller Gambit Deferred" (verify3 V3-1); other text matches anywhere in the name
    if(t.indexOf(':')>0 && ghOqGroups().has(t)) return ghOqKey(g)===t;
    const nf = ghNameFold(g);
    if(nf.nf.indexOf(t) >= 0) return true;
    if(nf.cf && nf.cf.indexOf(t) >= 0) return true;     // chess.com's own name ("Indian Game")
    const eco = String(g.opening && g.opening.eco || '').toUpperCase();
    return !!eco && /^[a-e]\d{0,2}$/i.test(t) && eco.indexOf(t.toUpperCase())===0;
  }
  function ghMatch(g, u, f){
    if(f.speed && g.speed!==f.speed) return false;
    if(f.result && ghGameResult(g, u)!==f.result) return false;
    if(f.opening){ if(ghOpeningSlug(g)!==f.opening) return false; }
    else if(f.oq && !ghOpeningMatchesText(g, f.oq)) return false;
    if(f.color && ghMyColor(g, u)!==f.color) return false;
    if(f.tc && ghTcKey(g)!==f.tc) return false;
    if(f.rated && (f.rated==='rated')!==!!g.rated) return false;
    if(f.opp || f.gap){
      const P = ghPlayers(g, u);
      if(f.opp && ghFold(ghOppName(P.opp)).toLowerCase().indexOf(ghFold(f.opp).toLowerCase())<0) return false;
      if(f.gap){
        if(P.opp.rating==null || P.mine.rating==null) return false;
        const d = Number(P.opp.rating) - Number(P.mine.rating);
        if(f.gap==='higher' ? d<100 : f.gap==='lower' ? d>-100 : Math.abs(d)>=100) return false;
      }
    }
    if(f.end && ghEndGroup(g.status)!==f.end) return false;
    if(f.eg && egReady() && !egMatch(g, f.eg)) return false;           // kept but ignored until every game's endgame is known
    if(f.oj && ojReady() && !ojMatch(g, f.oj)) return false;           // the opening's job: a game not scored yet matches no setting
    if(f.len){
      const mv = Math.ceil(ghPlies(g)/2);
      if(f.len==='short' ? mv>25 : f.len==='medium' ? (mv<26 || mv>50) : mv<51) return false;
    }
    if(f.date){
      // now: the kits' clock (ghoBriefNow); a drill-down from Analytics counts at Analytics' own hour (gaNow), as its number did
      const now = f.ga ? gaNow() : ghoBriefNow();
      const from = f.date==='year' ? new Date(new Date(now).getFullYear(), 0, 1).getTime() : now - Number(f.date)*86400e3;
      if((Number(g.createdAt)||0) < from) return false;
    }
    if(f.variant && (g.variant || 'standard')!==f.variant) return false;
    if(f.notes && !gnHasNote(g.id) && !gnHasAnn(g.id)) return false;      // a note, or your analysis on the board
    if(f.gold && !gnHasGold(g.id)) return false;                          // a golden rule in your analysis (its synced record)
    if(f.fav && fvOn() && !fvIs(g.id) && !fvKept(g.id)) return false;    // a favorite (or one whose star was just taken off here, fvKept)
    if(f.rep && rpReady() && !rpRepMatch(g, f.rep)) return false;     // kept but ignored until your repertoire is here
    if(f.ck){ const k = gnClampOf(String(g.id)); if(f.ck==='none' ? k.length > 0 || !ctHasMine(g, u) : !k.some(x=> x[1]===f.ck)) return false; }     // your CLAMP marks (none: a game with a move of yours to mark)
    if(f.ga && !gaMatch(g, u, f.ga)) return false;                    // a number from Analytics (its base rules, then the atom)
    return true;
  }

  /* ---- What the list holds: loaded games, plus noted games from their
     summaries when "Has notes" is on or the games couldn't load ---- */
  function ghGameFromSummary(n){
    const s = n.g, me = s.me==='black' ? 'black' : 'white', other = me==='white' ? 'black' : 'white';
    const tcm = /^(\d+)-(\d+)$/.exec(s.tc||''), cm = /^corr-(\d+)$/.exec(s.tc||'');
    const cc = ccIsId(n.id), ai = !cc && /^Lichess AI level (\d)$/.exec(s.opp||'');
    const players = {};
    players[me] = cc ? { user:{ id:ghCcUp() ? ccUser() : '', name:(ghCcUp() && ccName()) || 'You' }, rating:s.myRating }
      : { user:{ id:String(ghMe()||'').toLowerCase(), name:GH_STATE.username || 'You' }, rating:s.myRating };
    players[other] = ai ? { aiLevel:Number(ai[1]) }
      : (s.oppId ? { user:{ id:s.oppId, name:s.opp || s.oppId, title:s.oppTitle || undefined }, rating:s.oppRating } : { rating:s.oppRating });
    const out = { id:n.id, _summary:true, _me:me, _plies:s.plies, rated:s.rated, speed:s.speed, variant:s.variant || 'standard',
      status:s.status, createdAt:s.at, winner: s.res==='draw' ? undefined : (s.res==='win' ? me : other),
      opening: s.opening ? { name:s.opening, eco:s.eco } : null,
      clock: tcm ? { initial:Number(tcm[1]), increment:Number(tcm[2]) } : null, daysPerTurn: cm ? Number(cm[1]) : undefined,
      lastFen:s.fen, moves:s.san, players };
    // whether a set-up began with Black to move: the summary keeps no start position, so it is read from the last one
    // (its side to move against the number of moves); unknown (no side to move in it): left out (2026-11-03, Tactics)
    const turn = / ([wb]) /.exec(String(s.fen || ''));
    if(turn && s.plies > 0 && (s.variant || 'standard')!=='standard') out._bf = (turn[1]==='w')!==(s.plies % 2===0);
    if(cc){ out.site = 'cc'; out.url = ccGameUrl(n.id); }
    return out;
  }
  // Game History lists games against people only: Lichess AI (aiLevel) and
  // BOT accounts never show, nor count. They're still read from Lichess, so
  // paging and the 200/2,000 limits are unchanged, and their notes are kept.
  function ghVsComputer(g){
    const P = g.players || {};
    return ['white','black'].some(c=>{ const p = P[c] || {}; return p.aiLevel!=null || !!(p.user && p.user.title==='BOT'); });
  }
  // site (chesscom SPEC B.2): 'all' (both sites merged, newest first), 'lichess', 'chesscom'; the tab's by default
  function ghBaseList(site){
    site = site || GH_UI.site;
    const out = GH_STATE.games.filter(g=> !ghVsComputer(g));
    GH_STATE.humans = out.length;
    const cc = ghCcBase();
    if(site==='chesscom') return cc;
    const fav = !!GH_FILTERS.fav && fvOn();
    if(typeof GN==='object' && GN && (GH_FILTERS.notes || GH_FILTERS.gold || fav || GH_STATE.offline)){
      let added = false;
      Object.values(GN.notes).forEach(n=>{
        if(!(n.text || n.conflict) || !n.g || ccIsId(n.id) || gnIsMeta(n.id) || gnIsLr(n.id) || gnIsDu(n.id) || gnIsLv(n.id) || gnIsFn(n.id) || GH_STATE.ids.has(n.id)) return;
        // your analysis on a game not loaded (CLAMP marks too: its row's letters show them): that game (once, if it has a note too)
        if(gnIsAn(n.id)){ const gid = n.id.slice(3); if(ccIsId(gid) || GH_STATE.ids.has(gid) || gnListed(gid) || (!n.conflict && !gnHasAnn(gid) && !gnClampOf(gid).length) || out.some(x=> x.id===gid)) return; n = Object.assign({}, n, { id:gid }); }
        // a favorite not loaded (2026-12-06): with Favorites on only, so a star never adds a game anywhere else (fv*)
        else if(gnIsFv(n.id)){ const gid = n.id.slice(3); if(!fav || ccIsId(gid) || GH_STATE.ids.has(gid) || gnListed(gid) || out.some(x=> x.id===gid)) return; n = Object.assign({}, n, { id:gid }); }
        else if(out.some(x=> x.id===n.id)) return;
        const g = GH_STATE.extras.get(n.id) || ghGameFromSummary(n);
        if(ghVsComputer(g)) return;
        out.push(g);
        added = true;
      });
      if(added) out.sort((a, b)=> (Number(b.createdAt)||0) - (Number(a.createdAt)||0));
    }
    return site==='lichess' || !cc.length ? out : ghMergeSites(out, cc);
  }
  const GH_SPEED_ORDER = ['ultraBullet','bullet','blitz','rapid','classical','correspondence'];
  function ghTcSortKey(k){
    let m = /^(\d+)-(\d+)$/.exec(k);
    if(m) return [Number(m[1]), Number(m[2])];
    m = /^corr-(\d+)$/.exec(k);
    return m ? [1e9 + Number(m[1]), 0] : [2e9, 0];
  }
  // The option lists only change with the games listed: the same games (the same objects, in the same order) for the
  // same player reuse the last ones (a real chess.com history has ~2,000 different opponents to sort: ~12 ms at 4x CPU a redraw)
  var GH_FACETS_MEMO = null;
  function ghFacetsFor(base){
    const me = ghMe(), m = GH_FACETS_MEMO;
    if(m && m.me===me && m.base.length===base.length && m.base.every((g, i)=> g===base[i])) return m.facets;
    const facets = ghFacets(base);
    GH_FACETS_MEMO = { base, me, facets };
    return facets;
  }
  // Option lists, counted over everything listed (not narrowed by the other filters).
  function ghFacets(list){
    const u = ghMe();
    const op = new Map(), opp = new Map(), tc = new Map(), vr = new Map();
    list.forEach(g=>{
      const fam = ghFamily(g), slug = fam ? ghSlug(fam) : 'none';
      let o = op.get(slug);
      if(!o){ o = { slug, label:fam || 'Unknown', count:0, ecos:new Set(), li:false }; op.set(slug, o); }
      if(!o.li && fam && !ccIsId(g.id)){ o.label = fam; o.li = true; }
      o.count++;
      if(g.opening && g.opening.eco) o.ecos.add(String(g.opening.eco).toUpperCase());
      const on = ghOppName(ghPlayers(g, u).opp);
      opp.set(on, (opp.get(on)||0) + 1);
      const k = ghTcKey(g);
      const t = tc.get(k) || { key:k, speed:g.speed, count:0 };
      t.count++; tc.set(k, t);
      const v = g.variant || 'standard';
      vr.set(v, (vr.get(v)||0) + 1);
    });
    const byCount = (a, b)=> b.count - a.count || a.label.localeCompare(b.label);
    const openings = Array.from(op.values()).map(o=>{
      const ecos = Array.from(o.ecos).sort();
      return { slug:o.slug, label:o.label, count:o.count, ecos, fold:ghFold(o.label).toLowerCase(),
        sub: ecos.length > 3 ? ecos.slice(0, 3).join(', ')+'\u2026' : ecos.join(', ') };
    }).sort((a, b)=> (a.slug==='none') - (b.slug==='none') || byCount(a, b));
    const opponents = Array.from(opp.entries()).map(([label, count])=> ({ label, count, fold:ghFold(label).toLowerCase() })).sort(byCount);
    const spIdx = s=>{ const i = GH_SPEED_ORDER.indexOf(s); return i<0 ? 9 : i; };
    const tcs = Array.from(tc.values()).sort((a, b)=>{
      const A = ghTcSortKey(a.key), B = ghTcSortKey(b.key);
      return spIdx(a.speed) - spIdx(b.speed) || A[0] - B[0] || A[1] - B[1];
    });
    return { openings, opponents, tcs, variants:Array.from(vr.keys()) };
  }
  function ghOpeningLabel(slug){
    if(slug==='none') return 'Unknown';
    const o = GH_STATE.facets && GH_STATE.facets.openings.find(x=> x.slug===slug);
    return o ? o.label : ghPrettySlug(slug);
  }
  // a filter saved while "X, with e6" was a family of its own ("rapport-jobava-system-with-e6"): the family those games are in now.
  // Looked up in this tab's list, then in every loaded game of both sites, so a saved or linked old slug moves the same on every
  // tab, even one that holds none of those games (fix8 F1: "French Defense, Classical, 4. Bg5" is on chess.com only)
  function ghSlugNow(slug, list){
    if(!slug || slug==='none' || GH_STATE.facets.openings.some(o=> o.slug===slug)) return slug;
    const was = (x)=>{ const n = x && x.opening && x.opening.name ? String(x.opening.name) : ''; return n.indexOf(',')>=0 && ghSlug(n.split(':')[0].trim())===slug; };
    const g = list.find(was) || GH_STATE.games.find(was) || ccGames().find(was);
    return g ? ghOpeningSlug(g) : slug;
  }
  function ghFixOldSlugs(list){
    const f = GH_FILTERS, x = /^(x\.[wb]\.)(.+)$/.exec(f.rep || ''), o = ghSlugNow(f.opening, list), r = x ? x[1]+ghSlugNow(x[2], list) : f.rep;
    if(o===f.opening && r===f.rep) return;
    f.opening = o; f.rep = r;
    ghSaveFilters(); ghSyncHash();
  }
  function ghOpeningOptions(text){
    const t = ghFold(text).toLowerCase().trim();
    const eco = /^[a-e]\d{0,2}$/i.test(t) ? t.toUpperCase() : '';
    const all = (GH_STATE.facets || ghFacets([])).openings;
    return all.filter(o=> !t || o.fold.indexOf(t)>=0 || (eco && o.ecos.some(e=> e.indexOf(eco)===0)))
      .slice(0, 80).map(o=> ({ value:o.slug, label:o.label, sub:o.sub, count:o.count }));
  }
  function ghOppOptions(text){
    const t = ghFold(text).toLowerCase().trim();
    const all = (GH_STATE.facets || ghFacets([])).opponents;
    return all.filter(o=> !t || o.fold.indexOf(t)>=0).slice(0, 80).map(o=> ({ value:o.label, label:o.label, count:o.count }));
  }

