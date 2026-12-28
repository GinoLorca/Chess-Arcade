  /* ================= GAME NOTES =================
     The user's own analysis notes on their games, written from Game History
     (a note button on every row) and from the game review (a Notes field).
     Kept in this browser (wavyChessPrepGameNotes) and synced across the
     user's devices through ONE private Lichess study, "Chess Arcade \u00b7
     Game notes" (rolling over to "(2)" past 64 chapters), one chapter per
     noted game: the game's moves plus a single opening comment holding a
     machine line (game id, updated-at, a hash and length of the text, the
     text itself, encoded, and a summary of the game) and a readable copy for
     lichess.org. Lichess's own per-game private notes can't be reached with
     a personal token (lila serves /game/{id}/note to a logged-in browser
     session only), so they aren't used.
     The rules are the Saved Puzzles sync's, and so are its helpers: one
     request at a time, never alongside that sync or a games load; the notes
     are tied to one Lichess account; the newest edit wins per game and the
     losing text is kept as a "conflict" the editor offers; a missing chapter
     or study never deletes a note; nothing is deleted after a failed or
     partial read; a cleared note is a tombstone that reaches the other
     devices and is collected after 30 days.
     Everything here is a var: Game History and the Saved Puzzles sync, both
     earlier in the file, look at these names. */
  var GN_KEY = 'wavyChessPrepGameNotes', GN_CC_KEY = 'wavyChessPrepGameNotesChessCom';
  // Your notes on an opening (op-<hash of its name>: the whole opening, its family, or one
  // variation) live here too and sync in the same study, one chapter each. An older build's
  // gnIdOk refuses their ids, so its sync never touches those chapters; like the chess.com
  // notes they keep a second copy (GN_OP_KEY) that loading takes back from (gnRestoreCc).
  var GN_OP_KEY = 'wavyChessPrepOpeningNotes';
  // Your analysis on a game (an-<game id>): its comments on moves, side lines and arrows, as
  // one record (hvAnnText) beside the game's note, synced the same way in its own chapter (an
  // annotated PGN on Lichess); like the opening notes, an older build leaves it alone, and it
  // keeps a second copy (GN_AN_KEY).
  var GN_AN_KEY = 'wavyChessPrepGameAnnotations';
  // Your groups of games (gp-<hex>: name, color, position, games added and taken out) and each
  // group's north-star note (gq-<the same hex>), synced the same way (gp*); their copy, GN_GP_KEY.
  var GN_GP_KEY = 'wavyChessPrepGameGroups';
  var GN_DU_KEY = 'wavyChessPrepDuetChoices', GN_LV_KEY = 'wavyChessPrepDuetReviews';          // what happened to Larry-Duet's review of a game (du-<game id>, dzDuParse), and its review when it has a record of its own (lv-): their copies
  // A habit you test in Blunder Forensics (ex-<hex>, 2026-11-26: bf*): its copy, GN_EX_KEY.
  var GN_EX_KEY = 'wavyChessPrepExperiments';
  // Your favorite games (fv-<game id>, 2026-12-06: fv*): their copy, GN_FV_KEY.
  var GN_FV_KEY = 'wavyChessPrepFavorites';
  // Why a game is one of your favorites (fn-<game id>, 2026-12-07: fn*): their copy, GN_FN_KEY. A record of its own, beside the
  // star's: the builds before it (7f5f5de) refuse the id (gnIdOk), so their sync leaves its chapter alone and a tab of theirs that
  // drops it here gets it back from this copy (gnRestoreCc), as the star's own record was kept from the builds before it.
  var GN_FN_KEY = 'wavyChessPrepFavoriteNotes';
  var GN_COPIES = [[GN_CC_KEY, /^cc-d?\d{1,15}$/], [GN_OP_KEY, /^op-[0-9a-f]{8}$/], [GN_AN_KEY, /^an-(?:\w{8}|cc-d?\d{1,15})$/], [GN_GP_KEY, /^g[pq]-[0-9a-f]{8}$/], [GN_DU_KEY, /^du-(?:\w{8}|cc-d?\d{1,15})$/], [GN_LV_KEY, /^lv-(?:\w{8}|cc-d?\d{1,15})$/], [GN_EX_KEY, /^ex-[0-9a-f]{8}$/], [GN_FV_KEY, /^fv-(?:\w{8}|cc-d?\d{1,15})$/], [GN_FN_KEY, /^fn-(?:\w{8}|cc-d?\d{1,15})$/]];
  var GN_STUDY_NAME = SP_STUDY_PREFIX + 'Game notes';
  var GN_MAX = 10000, GN_TOMB_TTL = 30*86400e3;
  var GN_BOX = 4*GN_MAX;          // a version waiting in the other-version notice (on this device only, never sent) may be longer: two versions of a game's analysis, or an edit there was no room for (2026-12-28)
  var gnSyncTimer = 0, gnSyncRunning = false, gnSyncAgain = false, gnOtherTabValue = null;
  var gnSyncState = { status:'idle', detail:'' };
  var gnStore = 'ok';            // 'ok' | 'full' | 'blocked' (localStorage refused)
  var GN = gnLoad();
  var gnEd = null, hvNote = null;

  function gnBlank(){ return { v:1, notes:{}, sync:{ user:'', studies:[], deletes:[], lastSync:0 } }; }
  function gnStr(v, max, re){
    v = typeof v==='string' ? v : (v==null ? '' : String(v));
    v = v.replace(/[\u0000-\u001f]/g, '').slice(0, max);
    return re && !re.test(v) ? '' : v;
  }
  function gnNum(v){ return v==null || v==='' || !isFinite(Number(v)) ? null : Math.round(Number(v)); }
  function gnCleanSan(s){
    s = typeof s==='string' ? s.replace(/[^A-Za-z0-9+#=@\- ]/g, ' ').replace(/\s+/g, ' ').trim() : '';
    if(s.length > 6000) s = s.slice(0, 6001).replace(/\s+\S*$/, '');
    return s;
  }
  // The game summary kept with a note: enough to list it, filter it, open it
  // (from the SAN moves) and file it, with the game not loaded or offline.
  function gnCleanG(s){
    if(!s || typeof s!=='object') return null;
    return {
      me: s.me==='black' ? 'black' : 'white',
      res: ['win','loss','draw'].includes(s.res) ? s.res : 'draw',
      speed: gnStr(s.speed, 20, /^[A-Za-z]*$/),
      rated: !!s.rated,
      tc: gnStr(s.tc, 12, /^(\d{1,5}-\d{1,3}|corr-\d{1,2}|corr)?$/),
      status: gnStr(s.status, 30, /^[A-Za-z]*$/),
      at: gnNum(s.at) || 0,
      eco: gnStr(s.eco, 3, /^([A-E]\d\d)?$/),
      opening: gnStr(s.opening, 120),
      opp: gnStr(s.opp, 40),
      oppId: gnStr(s.oppId, 30, /^[\w-]*$/),
      oppTitle: gnStr(s.oppTitle, 4, /^[A-Za-z]*$/),
      oppRating: gnNum(s.oppRating), myRating: gnNum(s.myRating),
      plies: Math.max(0, gnNum(s.plies) || 0),
      variant: gnStr(s.variant, 20, /^[A-Za-z0-9]*$/) || 'standard',
      fen: gnStr(s.fen, 100, /^([1-8pnbrqkPNBRQK\/\[\]~]+( [ -~]{0,60})?)?$/),
      san: gnCleanSan(s.san)
    };
  }
  // what a note can belong to: a Lichess game (8 characters), a chess.com one (cc-<n>, daily
  // cc-d<n>) or an opening (op-<hash>, gnOpId)
  function gnIdOk(id){ return /^(?:\w{8}|cc-d?\d{1,15}|op-[0-9a-f]{8}|(?:an|lr|du|lv|fv|fn)-(?:\w{8}|cc-d?\d{1,15})|g[pq]-[0-9a-f]{8}|ex-[0-9a-f]{8})$/.test(String(id || '')); }
  function gnIsOp(id){ return /^op-[0-9a-f]{8}$/.test(String(id || '')); }
  function gnIsGp(id){ return /^gp-[0-9a-f]{8}$/.test(String(id || '')); }
  // a record that isn't a game's (an opening's note, a group, a group's note): never listed as a game
  function gnIsMeta(id){ return /^(?:op|gp|gq|ex)-[0-9a-f]{8}$/.test(String(id || '')); }
  function gnIsAn(id){ return /^an-(?:\w{8}|cc-d?\d{1,15})$/.test(String(id || '')); }
  // Larry's review of a game (2026-11-08, hvLr*): its own record, a game's but never listed as one. An older build
  // reads its chapter as not its own and leaves it alone (gnParseChapter: gnIdOk).
  function gnIsLr(id){ return /^lr-(?:\w{8}|cc-d?\d{1,15})$/.test(String(id || '')); }
  // what happened to Larry-Duet's review of a game (2026-11-25, dzDuParse: added, Undo, Put back, its part of the review tab, the bar
  // closed): its own record, joined key by key, never listed as a game; an older build reads its chapter as not its own and leaves it alone, as it does lr-'s
  function gnIsDu(id){ return /^du-(?:\w{8}|cc-d?\d{1,15})$/.test(String(id || '')); }
  function gnIsLv(id){ return /^lv-(?:\w{8}|cc-d?\d{1,15})$/.test(String(id || '')); }          // Larry-Duet's review in a record of its own (2026-11-26)
  // a favorite game (2026-12-06, fv*): '1' while it is one, '' once it isn't; a game's record, never listed as a game itself
  function gnIsFv(id){ return /^fv-(?:\w{8}|cc-d?\d{1,15})$/.test(String(id || '')); }
  // why a game is a favorite (2026-12-07, fn*): one line of plain text (FN_MAX), '' once it has none; a game's record, never listed
  // as a game itself, never another version waiting in a box (the newer edit wins: gnMergeFrom, gnReconcile)
  function gnIsFn(id){ return /^fn-(?:\w{8}|cc-d?\d{1,15})$/.test(String(id || '')); }
  function gnListed(gid){ const n = GN.notes[gid]; return !!(n && (n.text || n.conflict) && n.g); }      // a note that lists its game by itself (an emptied one stays, with no text)
  function gnHasAnn(gid){ return !!gnAnnSummary(gid); }      // (a record with only b:[] in it is none; nor one with only CLAMP marks: the row's letters show those)
  // "2 comments \u00b7 1 badge \u00b7 1 side line \u00b7 arrows" for a game's saved analysis ('' when none)
  function gnAnnSummary(gid){
    let A = null;
    try{ A = JSON.parse(gnNoteText('an-'+gid) || 'null'); }catch(e){ A = null; }
    if(!A) return '';
    const c = Array.isArray(A.c) ? A.c.length : 0, l = Array.isArray(A.l) ? A.l.length : 0, m = Array.isArray(A.m) ? A.m.length : 0, b = Array.isArray(A.b) ? A.b.length : 0;
    const bits = [];
    if(c) bits.push(c+' comment'+(c===1 ? '' : 's'));
    if(b) bits.push(b+' badge'+(b===1 ? '' : 's'));
    const T = gnTacList(A), tn = T.list.length;          // your tactics (2026-11-03), or "No tactics" (a game you found none in)
    if(tn) bits.push(tn+' tactic'+(tn===1 ? '' : 's'));
    else if(T.none) bits.push('No tactics');
    if(l) bits.push(l+' side line'+(l===1 ? '' : 's'));
    if(m) bits.push('arrows');
    return bits.join(' \u00b7 ');
  }
  // A record's fields in the order this build writes them: v, l, c, m, then b, k, q and t when it has them, then any
  // field a newer build added (gnAnExtra), kept as it came: this build never drops what it doesn't know. t (the
  // tactics, 2026-11-03) is last, so builds v106-v113 (which keep it as a field they don't know, after theirs) write
  // the same text as this one and the sync sees no difference.
  const GN_AN_KNOWN = ['v', 'l', 'c', 'm', 'b', 'k', 'q', 't', 'h', 'o', 'z', 'n', 'g', 'd'];        // o: their CLAMP slips (2026-11-12), last like t; z: the Larry suggestions added or skipped (2026-11-19 to 2026-11-25, [[key, ...]]), after o: nothing reads them any more, and a record keeps them as they came (gnZJoin); n: the moves you took the review's badge off (2026-11-24, gnNoBadges), last the same way; g: your golden rules (2026-11-24, gnGoldList), last the same way; d: what Larry-Duet wrote into the record (2026-11-25, dzD: its entries' hashes; an entry changed since is the user's), last the same way; no mark of its own, kept as it came by every build from v106, and never given to a copy that came without it (gnAnKeepB)
  // two versions' z, by key (a's where both have one), in the builds' order that wrote it: by move, then C L A M P, then key
  function gnZJoin(a, b){
    const z = new Map(), L = (x)=> 'CLAMP'.indexOf((/[CLAMP]/.exec(x) || [''])[0]);
    b.concat(a).forEach(x=>{ if(Array.isArray(x) && typeof x[0]==='string') z.set(x[0], x); });
    return Array.from(z.values()).sort((x, y)=> parseInt(x[0], 10) - parseInt(y[0], 10) || L(x[0]) - L(y[0]) || (x[0] < y[0] ? -1 : 1));
  }
  // n: [ply, ...], the game's own moves that show no badge though the review gives one. Your badge on the same move (b) wins.
  function gnNoBadges(A){ return [...new Set((A && Array.isArray(A.n) ? A.n : []).filter(p=> Number.isInteger(p) && p >= 1 && p <= 3000))].sort((a, b)=> a - b); }
  // g: your golden rules, [[ref, 'c'], [ref, 'l']]: a move's comment, or a side line by its first move (where h's refs are too).
  // A field of their own, never a color of h: a build that doesn't know a color of h drops it as it saves the game, while every
  // build from v106 (2026-11-02) on keeps a field it doesn't know as it came. A ref whose comment or line an older build has
  // deleted since means nothing (gnGoldLive, hvAnnMerge: it never brings the line back).
  function gnGoldRef(r){
    return Number.isInteger(r) ? r >= 1 && r <= 3000
      : Array.isArray(r) && r.length >= 2 && r.length <= 61 && Number.isInteger(r[0]) && r[0] >= 0 && r[0] <= 3000 && r.every((u, i)=> !i || (typeof u==='string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)));
  }
  function gnGoldList(A){
    const out = [], seen = new Set();
    (A && Array.isArray(A.g) ? A.g : []).forEach(x=>{
      if(!Array.isArray(x) || (x[1]!=='c' && x[1]!=='l') || !gnGoldRef(x[0]) || (x[1]==='l' && !Array.isArray(x[0]))) return;
      const k = x[1]+JSON.stringify(x[0]);
      if(seen.has(k)) return;
      seen.add(k);
      out.push([x[0], x[1]]);
    });
    return out;
  }
  function gnGoldLive(A){
    const c = Array.isArray(A && A.c) ? A.c : [], l = Array.isArray(A && A.l) ? A.l : [];
    return gnGoldList(A).filter(x=>{
      const k = JSON.stringify(x[0]);
      if(x[1]==='c') return c.some(y=> Array.isArray(y) && typeof y[1]==='string' && !!y[1].trim() && JSON.stringify(y[0])===k);
      return l.some(L=> Array.isArray(L) && L.length >= x[0].length && x[0].every((u, i)=> L[i]===u)) || c.some(y=> Array.isArray(y) && Array.isArray(y[0]) && x[0].every((u, i)=> y[0][i]===u));
    });
  }
  function gnHasGold(gid){
    const t = gnNoteText('an-'+gid);
    if(!t || t.indexOf('"g":[[') < 0) return false;
    try{ return gnGoldLive(JSON.parse(t)).length > 0; }catch(e){ return false; }
  }
  function gnAnExtra(A){
    const x = {};
    if(A && typeof A==='object' && !Array.isArray(A)) Object.keys(A).forEach(f=>{ if(GN_AN_KNOWN.indexOf(f) < 0 && f!=='__proto__') x[f] = A[f]; });
    return x;
  }
  function gnAnCanon(A){
    const out = {};
    GN_AN_KNOWN.forEach(f=>{ if(f in A) out[f] = A[f]; });
    return Object.assign(out, gnAnExtra(A));
  }
  // A record's CLAMP marks (k, 2026-11-02): [[ply, letter, note?]], a main-line move of yours by its ply, one per
  // move and letter, by ply and then C L A M P. Read past anything else.
  function gnClampNote(t){ return typeof t==='string' ? t.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CLAMP_NOTE_MAX) : ''; }
  function gnClampList(A){
    const out = [], seen = new Set();
    (A && Array.isArray(A.k) ? A.k : []).forEach(x=>{
      if(!Array.isArray(x) || !Number.isInteger(x[0]) || x[0] < 1 || x[0] > 3000 || typeof x[1]!=='string' || !CLAMP_BY[x[1]] || seen.has(x[0]+x[1])) return;
      seen.add(x[0]+x[1]);
      const note = gnClampNote(x[2]);
      out.push(note ? [x[0], x[1], note] : [x[0], x[1]]);
    });
    return out.sort((a, b)=> a[0] - b[0] || 'CLAMP'.indexOf(a[1]) - 'CLAMP'.indexOf(b[1]));
  }
  // Their CLAMP slips (o, 2026-11-12, the user: "my opponent had the loose piece"): a letter on a move marked as the
  // other player's slip, [[ply, letter, note?, out?, squares?]]. out: 'p' you punished it, 'm' you missed it ('' not said);
  // squares: 'g5 h2', in the entry itself (q's rule, CLAMP_SQ_MAX), so an older build, which keeps o whole as a field it
  // doesn't know, never splits them off. One owner a move and letter: yours (k) wins. By ply, then C L A M P. As the app
  // uses it: [ply, letter, note, out, [squares]]
  function gnClampOList(A){
    const out = [], seen = new Set(A && Array.isArray(A.k) ? gnClampList(A).map(x=> x[0]+x[1]) : []);
    (A && Array.isArray(A.o) ? A.o : []).forEach(x=>{
      if(!Array.isArray(x) || !Number.isInteger(x[0]) || x[0] < 1 || x[0] > 3000 || typeof x[1]!=='string' || !CLAMP_BY[x[1]] || seen.has(x[0]+x[1])) return;
      seen.add(x[0]+x[1]);
      const sq = [...new Set(String(x[4] || '').split(' ').filter(t=> /^[a-h][1-8]$/.test(t)))].sort().slice(0, CLAMP_SQ_MAX);
      out.push([x[0], x[1], gnClampNote(x[2]), x[3]==='p' || x[3]==='m' ? x[3] : '', sq]);
    });
    return out.sort((a, b)=> a[0] - b[0] || 'CLAMP'.indexOf(a[1]) - 'CLAMP'.indexOf(b[1]));
  }
  // an entry as the record keeps it, its empty end left off: [14, 'L'], [14, 'L', '', 'm', 'g5']
  function gnClampORow(x){
    const r = [x[0], x[1], x[2] || '', x[3] || '', (x[4] || []).join(' ')];
    while(r.length > 2 && !r[r.length - 1]) r.pop();
    return r;
  }
  // A record's CLAMP squares (q, 2026-11-02): [[ply, letter, square]], the squares a mark of yours is about ("L: the
  // rook on h2 was left loose"), up to CLAMP_SQ_MAX a letter on a move, by ply, then C L A M P, then square. Only a
  // mark the record has (k) has squares: one without is dropped. k: the record's marks when already read.
  function gnClampSqCmp(a, b){ return a[0] - b[0] || 'CLAMP'.indexOf(a[1]) - 'CLAMP'.indexOf(b[1]) || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0); }
  function gnClampSqList(A, k){
    const has = new Set((k || gnClampList(A)).map(x=> x[0]+x[1])), seen = new Set(), n = {}, out = [];
    (A && Array.isArray(A.q) ? A.q : []).forEach(x=>{
      if(!Array.isArray(x) || !Number.isInteger(x[0]) || typeof x[1]!=='string' || !has.has(x[0]+x[1]) || typeof x[2]!=='string' || !/^[a-h][1-8]$/.test(x[2])) return;
      const m = x[0]+x[1];
      if(seen.has(m+x[2]) || (n[m] || 0) >= CLAMP_SQ_MAX) return;
      seen.add(m+x[2]);
      n[m] = (n[m] || 0) + 1;
      out.push([x[0], x[1], x[2]]);
    });
    return out.sort(gnClampSqCmp);
  }
  // a game's marks, read once per text of its record (every row of a redraw asks); its squares when asked for
  const GN_CLAMP_MEMO = new Map();
  function gnClampOf(gid){
    const t = gnNoteText('an-'+gid);          // (one set: Larry-Duet's marks are in the record, counted once)
    if(!t) return [];
    const was = GN_CLAMP_MEMO.get(gid);
    if(was && was.t===t) return was.k;
    let A = null;
    try{ A = JSON.parse(t); }catch(e){ A = null; }
    const k = gnClampList(A);
    if(GN_CLAMP_MEMO.size > 600) GN_CLAMP_MEMO.clear();
    GN_CLAMP_MEMO.set(gid, { t, k, q:null, o:null });
    return k;
  }
  // a game's slips of theirs (o), read once per text of its record like its marks
  function gnClampOOf(gid){
    const t = gnNoteText('an-'+gid);
    if(!t) return [];
    gnClampOf(gid);
    const was = GN_CLAMP_MEMO.get(gid);
    if(!was || was.t!==t) return [];
    if(!was.o){
      let A = null;
      if(t.indexOf('"o":') >= 0) try{ A = JSON.parse(t); }catch(e){ A = null; }
      was.o = gnClampOList(A);
    }
    return was.o;
  }
  function gnClampSqOf(gid){
    if(!gnClampOf(gid).length) return [];
    const was = GN_CLAMP_MEMO.get(gid);
    if(!was) return [];
    if(!was.q){
      let A = null;
      try{ A = JSON.parse(was.t); }catch(e){ A = null; }
      was.q = gnClampSqList(A, was.k);
    }
    return was.q;
  }
  // a mark's squares as written after its move ("24...Be5 \u00b7 h2"): '' when it has none
  function gnClampSqText(q, p, ch){
    const s = q.filter(x=> x[0]===p && x[1]===ch).map(x=> x[2]);
    return s.length ? ' \u00b7 '+s.join(', ') : '';
  }
  // A waiting other version of the game's record (gnReconcile's conflict: this device's unsent edit that lost, or
  // another device's that didn't win) with different marks: those only it has ([] when it differs only in notes or
  // has fewer); null when there's none. Its row and box say so; the review's notice chooses (hvAnnConflictRow).
  function gnClampWait(gid){
    const n = typeof GN==='object' && GN && gid ? GN.notes['an-'+gid] : null;
    if(!n || !n.conflict || gnOverText(n.id)) return null;
    let A = null;
    try{ A = JSON.parse(n.conflict.text); }catch(e){ return null; }
    const w = gnClampList(A), cur = gnClampOf(gid);
    if(JSON.stringify(w)===JSON.stringify(cur)) return null;
    const have = new Set(cur.map(x=> x[0]+x[1]));
    return w.filter(x=> !have.has(x[0]+x[1]));
  }
  // ---- a game's blunders (2026-11-23): the moves whose badge is ??, as the review's move list shows it: your own badge on
  // the move (the record's b) over the game review's mark (the review hrLoad shows: hrFind). No engine, no replay: read
  // once per game, kept while its record, its reviews (here and from the other devices) and its moves are the same.
  // a record's badges on the game's own moves: { ply: badge id } (a side line's aren't the game's), null with none
  var GN_BDG_MEMO = new Map();
  function gnBadgesOf(gid){
    const t = gnNoteText('an-'+gid);
    if(!t || (t.indexOf('"b"') < 0 && t.indexOf('"n"') < 0)) return null;
    const was = GN_BDG_MEMO.get(gid);
    if(was && was.t===t) return was.v;
    let A = null, v = null;
    try{ A = JSON.parse(t); }catch(e){ A = null; }
    (A && Array.isArray(A.b) ? A.b : []).forEach(x=>{
      if(!Array.isArray(x) || !Number.isInteger(x[0]) || x[0] < 1 || x[0] > 3000 || typeof x[1]!=='string' || x[1].length!==1 || !HR_BY_CODE[x[1]]) return;
      if(!v) v = {};
      v[x[0]] = HR_BY_CODE[x[1]].id;
    });
    gnNoBadges(A).forEach(p=>{ if(!v) v = {}; if(!(p in v)) v[p] = ''; });          // '': "No badge", the review's is taken off this move
    if(GN_BDG_MEMO.size > 3000) GN_BDG_MEMO.clear();
    GN_BDG_MEMO.set(gid, { t, v });
    return v;
  }
  // { has: the game has a review or a badge of yours on a move (a game without isn't counted), rv: a review, mine, theirs:
  // [[ply, 'own' | 'rv']] in game order (whose badge the ?? is), sig }
  const BL_NONE = { has:false, rv:false, mine:[], theirs:[], sig:'' };
  var BL_C = new Map();
  function blOf(g){
    const id = String(g.id), b = gnBadgesOf(id);
    let mem = null, loc = null, arc = null;
    try{ ojRevs(); mem = HR_MEM.get(id) || null; loc = OJ_RS.loc[id] || null; arc = (hrsOn() && HRS_ID.get(id)) || null; }catch(e){ mem = loc = arc = null; }
    if(!b && !mem && !loc && !arc) return BL_NONE;
    const mv = String(g.moves || '').trim(), me = ghMyColor(g, ghMe()), bf = !ghIsStd(g) && (/ b /.test(String(g.initialFen || '')) || !!g._bf);
    const was = BL_C.get(id);
    if(was && was.b===b && was.mem===mem && was.loc===loc && was.arc===arc && was.me===me && was.bf===bf && was.mv===mv) return was.v;
    const sg = mv ? hraSigOf(g) : null, n = sg ? sg.n : 0, mine = [], theirs = [];
    const x = n && (mem || loc || arc) ? hrFind(id, n, sg.h, loc) : null, ids = x ? (x.R ? x.R.b : x.e.b) : null, bad = x && x.R ? 'blunder' : BL_CH;      // (an entry's: one character a move)
    let own = 0;
    for(let p = 1; p <= n; p++){
      const o = b && b[p];
      if(o) own++;
      if(o ? o!=='blunder' : o==='' || !ids || ids[p-1]!==bad) continue;
      ((((p + (bf ? 1 : 0)) % 2===1)===(me==='white')) ? mine : theirs).push([p, o ? 'own' : 'rv']);
    }
    const v = !ids && !own ? BL_NONE : { has:true, rv:!!ids, mine, theirs, sig:(ids ? 'r' : 'b')+JSON.stringify(mine)+JSON.stringify(theirs) };
    if(BL_C.size > 3000) BL_C.clear();
    BL_C.set(id, { b, mem, loc, arc, me, bf, mv, v });
    return v;
  }
  // what a row's letters show ('C1L2', '~L' for a waiting version's L): part of the game lists' redraw signatures
  function gnClampSig(gid){
    const n = {}, w = gnClampWait(gid);
    gnClampOf(gid).forEach(x=>{ n[x[1]] = (n[x[1]] || 0) + 1; });
    return CLAMP_K.map(K=> n[K.ch] ? K.ch+n[K.ch] : '').join('')+(w ? '~'+w.map(x=> x[1]).join('') : '');
  }
  // A record's tactics (t, 2026-11-03): the chances you marked by hand, one per main-line move that allowed it (either
  // side's move): [[ply | [ply, ply...], 'key key', side, out, 'uci uci', 'sq sq', note?, icon?], ...], sorted by first
  // ply. ply: the move that allowed it (several, ascending and the same side to move, when the same chance stood several
  // turns); keys: 1 to 3 of the 31 (TAC_KEYS); side: who HAD it ('w' | 'b', the side to move after the move); out: 'p'
  // played, 'm' missed (by the side who had it), 'e' game over (no next move); up to 6 arrows (UCI, a promotion's letter
  // kept) and 6 squares; a one-line note (140); the icon's square when you moved it off its default. [[0, 'none']]: you
  // reviewed the game and found none. Read past anything else. A chance as the app uses it:
  // { plies, keys, side, out, arrows:[[from, to, promo]], sq, note, ic }
  const TAC_NOTE_MAX = 140, TAC_ARROW_MAX = 6, TAC_SQ_MAX = 6, TAC_NAME_MAX = 3, TAC_TURN_MAX = 6;
  const TAC_UCI_RE = /^([a-h][1-8])([a-h][1-8])([qrbn]?)$/, TAC_SQ_RE = /^[a-h][1-8]$/;
  function gnTacNote(t){ return typeof t==='string' ? t.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TAC_NOTE_MAX) : ''; }
  function gnTacRead(x){
    if(!Array.isArray(x)) return null;
    const P = (Array.isArray(x[0]) ? x[0] : [x[0]]).slice();
    if(!P.length || P.length > TAC_TURN_MAX || !P.every(p=> Number.isInteger(p) && p >= 1 && p <= 3000)) return null;
    if(P.some((p, i)=> i && (p <= P[i-1] || (p - P[i-1]) % 2))) return null;          // ascending, the same side to move
    const keys = typeof x[1]==='string' ? Array.from(new Set(x[1].split(' ').filter(k=> TAC_SET.has(k)))).slice(0, TAC_NAME_MAX) : [];
    if(!keys.length || (x[2]!=='w' && x[2]!=='b') || (x[3]!=='p' && x[3]!=='m' && x[3]!=='e')) return null;
    const arrows = [], sq = [];
    if(typeof x[4]==='string') x[4].split(' ').forEach(u=>{ const m = TAC_UCI_RE.exec(u); if(m && m[1]!==m[2] && arrows.length < TAC_ARROW_MAX) arrows.push([m[1], m[2], m[3]]); });
    if(typeof x[5]==='string') x[5].split(' ').forEach(s=>{ if(TAC_SQ_RE.test(s) && sq.indexOf(s) < 0 && sq.length < TAC_SQ_MAX) sq.push(s); });
    return { plies:P, keys, side:x[2], out:x[3], arrows, sq, note:gnTacNote(x[6]), ic:typeof x[7]==='string' && TAC_SQ_RE.test(x[7]) ? x[7] : '' };
  }
  function gnTacRow(c){
    const r = [c.plies.length > 1 ? c.plies.slice() : c.plies[0], c.keys.join(' '), c.side, c.out, c.arrows.map(a=> a[0]+a[1]+(a[2] || '')).join(' '), c.sq.join(' ')];
    if(c.note || c.ic) r.push(c.note || '');
    if(c.ic) r.push(c.ic);
    return r;
  }
  // { none, list }: list sorted by first ply, a move in one chance only (the first listed keeps it); none only with no chances
  function gnTacList(A){
    const list = [], taken = new Set();
    let none = false;
    (A && Array.isArray(A.t) ? A.t : []).forEach(x=>{
      if(Array.isArray(x) && x[0]===0 && x[1]==='none'){ none = true; return; }
      const c = gnTacRead(x);
      if(!c || c.plies.some(p=> taken.has(p))) return;
      c.plies.forEach(p=> taken.add(p));
      list.push(c);
    });
    list.sort((a, b)=> a.plies[0] - b.plies[0]);
    return { none:none && !list.length, list };
  }
  function gnTacRows(list, none){ return list.length ? list.slice().sort((a, b)=> a.plies[0] - b.plies[0]).map(gnTacRow) : (none ? [[0, 'none']] : []); }
  // a game's tactics, read once per text of its record (every row and the tab ask): { has: marked (chances, or none), none, list }
  const GN_TAC_MEMO = new Map();
  function gnTacOf(gid){
    const t = gnNoteText('an-'+gid);
    if(!t) return { has:false, none:false, list:[] };
    const was = GN_TAC_MEMO.get(gid);
    if(was && was.t===t) return was.v;
    let A = null;
    try{ A = JSON.parse(t); }catch(e){ A = null; }
    const L = gnTacList(A), v = { has:L.none || L.list.length > 0, none:L.none, list:L.list };
    if(GN_TAC_MEMO.size > 600) GN_TAC_MEMO.clear();
    GN_TAC_MEMO.set(gid, { t, v });
    return v;
  }
  // what a game's tactics are, for the redraw signatures
  function gnTacSig(gid){ const v = gnTacOf(gid); return v.none ? 'none' : JSON.stringify(v.list.map(gnTacRow)); }
  // is chance c of game gid Larry-Duet's own (its record says it wrote it, and it is still as written); a game's tactics of the user's own
  // (No tactics is the user's): the "no marks of yours" count leaves Larry-Duet's out (2026-12-01)
  function gnTacLd(gid, c){ return typeof dzIs==='function' && dzIs(gid, 't|'+dzRk(c.plies)); }
  function gnTacUser(gid){ const T = gnTacOf(gid); return T.none || T.list.some(c=> !gnTacLd(gid, c)); }
  // the side to move after ply p of game g ('w' | 'b'): whose a chance on that move is (a set-up with Black to move first: one later)
  // (a game known only from its summary has no start position: _bf, from its last position, ghGameFromSummary)
  function gnTacSideAfter(g, p){ const bf = / b /.test(String(g && g.initialFen || '')) || !!(g && g._bf); return ((p + (bf ? 1 : 0)) % 2===1) ? 'b' : 'w'; }
  // A build from before badges writes a game's analysis record again without its b just by opening
  // the game (its hvAnnText has no b), and a badges-only one as deleted; a build from before CLAMP
  // (a54537d and older) the same with k, and one from before v106 (which drops a field it doesn't
  // know) with q, the marks' squares. A newer build keeps b, k and q in a record that has had them
  // (b:[], k:[], q:[] once they're all off), so a newer copy without one, over badges, marks or
  // squares of this device's, is an older build's: the text to keep in its place (that copy with
  // this device's b, k and q, sent out again by the sync), or '' when it isn't one.
  function gnAnKeepB(id, mine, inc){
    if(!gnIsAn(id) || !mine || mine===inc) return '';
    let M = null, I = null;
    try{ M = JSON.parse(mine); I = inc ? JSON.parse(inc) : { v:1, l:[], c:[], m:[] }; }catch(e){ return ''; }
    if(!M || typeof M!=='object' || !I || typeof I!=='object' || Array.isArray(I)) return '';
    let kept = false;
    ['b', 'k', 'q', 't', 'h', 'o', 'z', 'n', 'g'].forEach(f=>{ if(Array.isArray(M[f]) && M[f].length && !(f in I)){ I[f] = M[f]; kept = true; } });      // t: the tactics (2026-11-03), h: side lines' highlights (2026-11-04), the same rule
    if(!kept) return '';
    const t = JSON.stringify(gnAnCanon(I));
    return t.length <= GN_MAX ? t : '';
  }
  // ---- the other-version notice of a game's analysis holds one text, on this device only (GN_BOX; 2026-12-28) ----
  // Its board as this device left it, there being no room for it in the record (hvAnnAside): '' once the record is another one
  // (over: the record it stands on), when it is a version like any other
  function gnOverText(id){ const n = GN.notes[id], c = n && n.conflict; return c && c.over && c.over===gnFnv(n.text) ? c.text : ''; }
  // Two different comments on one move, as one: each on its own lines; one with every line of the other: that one alone
  function gnComJoin(a, b){
    const A = a.split('\n'), B = b.split('\n');
    return B.every(x=> A.includes(x)) ? a : A.every(x=> B.includes(x)) ? b : a+'\n'+b;
  }
  // Two versions as one. a, the newer: its badge, letter or drawing on a move stays; two comments on a move: both. '' when one can't
  // be read, or together they are too long
  function gnAnJoin(a, b){
    const A = dzObj(a), B = dzObj(b), key = (f, r)=> JSON.stringify(!Array.isArray(r) ? r : 'cmbh'.includes(f) ? r[0] : 'ko'.includes(f) ? r.slice(0, 2) : r);
    if(!A || !B) return '';
    Object.keys(B).forEach(f=>{
      if(!(f in A)){ A[f] = B[f]; return; }
      if(!Array.isArray(A[f]) || !Array.isArray(B[f])) return;
      const at = new Map(A[f].map(r=> [key(f, r), r]));
      B[f].forEach(r=>{
        const x = at.get(key(f, r));
        if(!x) A[f].push(r);
        else if(f==='c') x[1] = gnComJoin(String(x[1]), String(r[1]));
        else if(f==='k' && !x[2] && r[2]) x[2] = r[2];          // (a mark's note)
      });
    });
    const t = JSON.stringify(A);
    return t.length <= GN_BOX ? t : '';
  }
  // A version comes to wait there (b) where one waits already (a), not answered yet: they wait together, never one over the other.
  // b the very record a stands on (no room for it: gnOverText): a has all of it
  function gnBoxAdd(id, a, b){
    if(!a || !gnIsAn(id) || a.text===b.text) return b;
    const has = !!a.over && a.over===gnFnv(b.text), t = has ? a.text : gnAnJoin(b.text, a.text);
    return t ? { text:t, at:has ? a.at : b.at, mine:b.mine, lost:has || !!(a.lost && b.lost) } : b;
  }
  // (a tab still on an older build keeps the first 10,000 characters of it: n's, the whole one, stays)
  function gnBoxCut(n, on){ const a = n.conflict && n.conflict.text, b = on.conflict && on.conflict.text; return !!a && !!b && b.length===GN_MAX && a.length > GN_MAX && a.startsWith(b); }
  function gnOpId(name){ return 'op-'+gnFnv(String(name || '').trim().toLowerCase()); }
  function gnCleanNote(n, id){
    if(!n || typeof n!=='object' || !gnIdOk(id)) return null;
    const link = n.link && /^\w{8}$/.test(String(n.link.s)) && /^\w{8}$/.test(String(n.link.c)) ? { s:String(n.link.s), c:String(n.link.c) } : null;
    const c = n.conflict;
    const conflict = c && typeof c.text==='string' && c.text && !gnIsFn(id) ? { text:c.text.slice(0, GN_BOX), at:Number(c.at)||0, mine:!!c.mine, lost:!!c.lost } : null;          // (a why: never a box, fn*)
    if(conflict && /^[0-9a-f]{8}$/.test(String(c.over))) conflict.over = String(c.over);          // (this device's own, there being no room for it: gnOverText)
    return { id:String(id), text: typeof n.text==='string' ? n.text.slice(0, GN_MAX) : '',
      createdAt:Number(n.createdAt)||0, updatedAt:Number(n.updatedAt)||0, pushedAt:Number(n.pushedAt)||0, base:Number(n.base)||0,
      link, conflict, g:gnCleanG(n.g), seen:gnSeenList(n.seen) };
  }
  function gnLoad(raw){
    const out = gnBlank();
    let d = null;
    if(raw!=null){ try{ d = JSON.parse(raw); }catch(e){ d = null; } }
    else {
      let stored = null;
      try{ stored = localStorage.getItem(GN_KEY); }catch(e){ gnStore = 'blocked'; }
      // Unreadable notes are set aside, never overwritten by the next save.
      if(stored){ try{ d = JSON.parse(stored); }catch(e){ d = null; try{ localStorage.setItem(GN_KEY+'Unreadable', stored); }catch(e2){} } }
    }
    if(!d || typeof d!=='object'){ if(raw==null) gnRestoreCc(out); return out; }
    const N = d.notes && typeof d.notes==='object' ? d.notes : {};
    Object.keys(N).forEach(id=>{ const n = gnCleanNote(N[id], id); if(n) out.notes[n.id] = n; });
    const S = d.sync && typeof d.sync==='object' ? d.sync : {};
    out.sync.user = typeof S.user==='string' ? S.user.slice(0, 30) : '';
    out.sync.studies = Array.isArray(S.studies) ? S.studies.filter(x=> x && /^\w{8}$/.test(String(x.id)))
      .map(x=>{ const o = { id:String(x.id), part:Math.max(1, Number(x.part)||1), count:Math.max(0, Number(x.count)||0) };
        // (A2: what the part held when this device last read it, by its updatedAt; anything odd: read it again)
        const ix = Array.isArray(x.ix) && x.ix.length <= 200 ? x.ix.filter(y=> Array.isArray(y) && (y[0]==='' || gnIdOk(y[0])) && /^\w{8}$/.test(String(y[1])) && (y[2]===0 || y[2]===1)) : null;
        if(ix && ix.length===x.ix.length && Number.isFinite(x.ua) && x.ua > 0){ o.ua = x.ua; o.ix = ix.map(y=> [String(y[0]), String(y[1]), y[2]]); if(x.fn===1) o.fn = 1; }          // (fn: read by a build that knows whys, gnLitePlan)
        return o; }) : [];
    out.sync.deletes = Array.isArray(S.deletes) ? S.deletes.filter(x=> x && /^\w{8}$/.test(String(x.s)) && /^\w{8}$/.test(String(x.c)) && gnIdOk(x.gid))
      .map(x=>({ s:String(x.s), c:String(x.c), gid:String(x.gid) })) : [];
    out.sync.lastSync = Number(S.lastSync)||0;
    if(Number.isFinite(S.fullAt) && S.fullAt > 0 && S.fullAt <= Date.now()) out.sync.fullAt = S.fullAt;
    if(raw==null) gnRestoreCc(out);       // after out.sync: a restored note's chapter link is checked against it
    return out;
  }
  /* chess.com notes (chesscom SPEC B.8) are also kept under GN_CC_KEY. A tab still on an older
     build knows only Lichess ids: when it saves, GN_KEY loses them. Loading here takes back
     every one GN_KEY lost. The copy is exact or absent: written after each save of GN_KEY,
     removed when that write fails, and the first thing given up when storage is full.
     A restored note whose chapter is in a study this device no longer files into (the older tab
     re-filed its notes: the study was deleted on Lichess, or another Lichess account was
     connected) is filed afresh by the next sync, as gnSync's account switch does. */
  // (the opening notes' copy, GN_OP_KEY, works the same way: GN_COPIES)
  function gnRestoreCc(out){
    const known = new Set(out.sync.studies.map(x=> x.id));
    GN_COPIES.forEach(([key, re])=>{
      let d = null;
      try{ const t = localStorage.getItem(key); d = t ? JSON.parse(t) : null; }catch(e){ d = null; }
      const N = d && typeof d==='object' && d.v===1 && d.notes && typeof d.notes==='object' ? d.notes : null;
      if(!N) return;
      Object.keys(N).forEach(id=>{
        if(!re.test(id) || out.notes[id]) return;
        const n = gnCleanNote(N[id], id);
        if(!n) return;
        if(n.link && !known.has(n.link.s)){ n.link = null; n.pushedAt = 0; }
        out.notes[n.id] = n;
      });
    });
  }
  function gnMirrorCc(src){
    GN_COPIES.forEach(([key, re])=>{
      const o = {};
      let k = 0;
      Object.keys(src.notes || {}).forEach(id=>{ if(re.test(id)){ o[id] = src.notes[id]; k++; } });
      try{
        if(k) localStorage.setItem(key, JSON.stringify({ v:1, notes:o }));
        else localStorage.removeItem(key);
      }catch(e){ try{ localStorage.removeItem(key); }catch(e2){} }
    });
  }
  // Reports failure: the notes share this browser's storage with uploaded
  // backgrounds and sounds, so a save can run out of room.
  // gnUnsaved: the last save failed, so this device's storage is behind
  // what is on screen (the sync line and the editor say so).
  var gnUnsaved = false;
  function gnPersist(){
    GH_GP_NOW = null;
    if(gnHold){ gnHeld = true; return true; }          // (a batch of records: kept once, at its end, gnBatch)
    let json, src = GN;
    if(gnOtherTabValue!=null){
      // Another tab saved while this one syncs (its copy is merged when the
      // sync ends): what this tab writes meanwhile includes its notes, so
      // closing this tab mid-sync can't lose them.
      const keep = GN;
      try{ GN = JSON.parse(JSON.stringify(keep)); gnMergeFrom(gnOtherTabValue); src = GN; json = JSON.stringify(GN); }
      catch(e){ src = keep; json = JSON.stringify(keep); }
      finally{ GN = keep; }
    } else json = JSON.stringify(GN);
    const was = gnUnsaved;
    let ok = true;
    try{ localStorage.setItem(GN_KEY, json); gnStore = 'ok'; }
    catch(e){
      const full = e && (e.name==='QuotaExceededError' || e.name==='NS_ERROR_DOM_QUOTA_REACHED' || e.code===22 || e.code===1014);
      gnStore = full ? 'full' : 'blocked';
      ok = false;
      if(full){ try{ if(GN_COPIES.some(([k])=> localStorage.getItem(k)!=null)){ GN_COPIES.forEach(([k])=> localStorage.removeItem(k)); localStorage.setItem(GN_KEY, json); gnStore = 'ok'; ok = true; } }catch(e4){} }   // the chess.com notes' second copy goes first (its protection only)
      if(!ok && full && hrDropCache()){ try{ localStorage.setItem(GN_KEY, json); gnStore = 'ok'; ok = true; }catch(e2){} }   // notes first: the game reviews give way, then one more try
      if(!ok && full && typeof rlDropCache==='function' && rlDropCache()){ try{ localStorage.setItem(GN_KEY, json); gnStore = 'ok'; ok = true; }catch(e3){} }   // then the Repertoire Lab copy (read again next visit)
    }
    if(ok) gnMirrorCc(src);
    gnUnsaved = !ok;
    if(was!==gnUnsaved) gnRenderSync();
    return ok;
  }
  function gnNoteText(id){ const n = typeof GN==='object' && GN && GN.notes[id]; return n ? n.text : ''; }
  function gnHasNote(id){ return !!gnNoteText(id) || gnWaiting(id); }
  function gnFirstLine(t){ return nbFirstLine(t); }      // one plain line (a rich note's first text, or "Board diagram")
  function gnHasPending(){ return Object.values(GN.notes).some(n=> n.updatedAt > n.pushedAt && (n.link || n.text)); }
  // A note deleted here while another version waits in its conflict box
  // still counts as a note: it is listed, filtered and never collected.
  function gnWaiting(id){ const n = typeof GN==='object' && GN && GN.notes[id]; return !!(n && !n.text && n.conflict); }
  /* Texts this device has had on Lichess for a note (sent or received), as
     FNV-1a hashes, newest last. A copy on Lichess whose text is one of them
     is nothing new here: it raises no conflict, and a delete made here after
     seeing it applies. Kept across an account switch, which resets pushedAt. */
  function gnSeenList(a){ return Array.isArray(a) ? a.filter(h=> /^[0-9a-f]{8}$/.test(String(h))).map(String).slice(-12) : []; }
  function gnSeen(n, t){ return !!t && !!n.seen && n.seen.indexOf(gnFnv(t)) >= 0; }
  function gnSaw(n, t){
    if(!t) return;
    const h = gnFnv(t);
    n.seen = (n.seen || []).filter(x=> x!==h).concat(h).slice(-12);
  }
  function gnSeenUnion(a, b){ const out = (a || []).slice(); (b || []).forEach(h=>{ if(out.indexOf(h) < 0) out.push(h); }); return out.slice(-12); }
  function gnSummary(g){
    const u = ghMe(), P = ghPlayers(g, u);
    const san = String(g.moves||'').trim();
    return gnCleanG({ me:P.me, res:ghGameResult(g, u), speed:g.speed, rated:!!g.rated, tc:ghTcKey(g), status:g.status, at:g.createdAt,
      eco:g.opening && g.opening.eco, opening:g.opening && g.opening.name, opp:ghOppName(P.opp),
      oppId:P.opp.user ? P.opp.user.id : '', oppTitle:P.opp.user && P.opp.user.title, oppRating:P.opp.rating, myRating:P.mine.rating,
      plies:ghPlies(g), variant:g.variant, fen:g.lastFen, san });
  }
  // The one way a note changes on this device. '' (after a trim) is a
  // tombstone. Returns whether the text changed.
  function gnSetNote(gid, text, game){
    GH_GP_NOW = null;
    if(!gnIdOk(gid)) return false;
    let t = String(text==null ? '' : text).replace(/\r\n?/g, '\n').slice(0, GN_MAX);
    if(nbBlank(t)) t = '';
    let n = GN.notes[gid];
    if(gnIsAn(gid)) t = dzPrune(t);          // Larry-Duet's entries changed since it wrote them: the user's, for good (d)
    const g = game ? (game._op || (game._trq ? null : gnSummary(game))) : null;      // _op: an opening note's own summary (hvOpxLoad); _trq: a Train it game made from its record (trOwnGame) stops at its position: never a game's summary (stage 3 review fix-up, check-1)
    if(n && n.text===t){ if(g && !n.g){ n.g = g; gnPersist(); } return false; }
    if(!n){
      if(!t) return false;
      n = GN.notes[gid] = { id:gid, text:'', createdAt:Date.now(), updatedAt:0, pushedAt:0, base:0, link:null, conflict:null, g:null, seen:[] };
    }
    n.base = n.updatedAt;
    n.text = t;
    n.updatedAt = Math.max(Date.now(), n.updatedAt + 1, n.pushedAt + 1);
    if(g) n.g = g;
    if(n.conflict && n.conflict.text===t) n.conflict = null;
    gnPersist();
    gnAfterChange(!gnQuiet, false);          // (inside a notes sync's batch, gnBatch: sent by that sync)
    return true;
  }
  function gnAfterChange(sync, outside){
    gnRenderSync();
    if(outside){
      gnRefreshFields();
      fvPageSync();                  // stars another tab or device pressed (fv*): every star on the page as it is now (and their whys: fnPageSync)
      if(typeof currentView!=='undefined' && currentView==='history' && !gnEd) ghRender();
    }
    if(sync && getLichessToken()) gnScheduleSync(4000);
  }

