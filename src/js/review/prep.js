  /* ---- Review prep (hp*): this game against your Repertoire Lab lines ----
     Builder C of "your repertoire in Game History" (SPEC section C; kit
     test-kits/chess-arcade/repertoire). In the header card (#hv-prep): the
     line the game followed (opening > chapter, or the opening alone when it
     left book before the chapters split), how deep it stayed in your prep,
     who left it first and what your repertoire has there. In the move list
     (main line only): a dotted underline on every move in your prep and a
     dashed box on the move that left it. "Show my line" plays your line from
     that spot as an ordinary variation (this session only, never in Copy
     PGN; the line menu deletes it). Reads A's rp* contracts only; without a
     repertoire (RP null) every entry point returns at once. ---- */
  var HP = { S:null, R:null, r:null, marks:null, dev:0 };
  // the open review's result (cached per review and per repertoire)
  function hpFor(S){
    if(HP && HP.S===(S || null) && HP.R===RP) return HP;
    HP = { S:S || null, R:RP, r:null, marks:null, dev:0, line:undefined };
    if(!S || !RP || !S.std || !S.me || !S.main || !S.main.length) return HP;
    let r = null;
    try{ r = rpResultNow(S.game); }catch(e){ r = null; }
    if(!r || r.kind==='norep' || r.color!==S.me) return HP;
    HP.r = r;
    HP.marks = new Set(r.marks || []);
    const L = r.left || {};
    if((L.who==='you' || L.who==='opp') && L.atPly!=null && S.main[L.atPly]) HP.dev = L.atPly + 1;
    return HP;
  }
  function hpJoin(a){ return a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ')+' and '+a[a.length - 1]; }
  // the header's words for result r (C.1)
  function hpTexts(S, r){
    const toks = String(S.game.moves || '').trim().split(/\s+/), L = r.left || {};
    const mv = (i)=> i >= 0 && i < toks.length ? rpMoveText(i, toks[i]) : '';
    const played = L.played ? rpMoveText(L.atPly, L.played) : '';
    const ex = L.expected || [], side = r.color==='white' ? 'White' : 'Black';
    const t = { name:'', sub:'', title:'', line:'', depth:'', left:'', also:'', go:'', show:false, games:null };
    const youText = ()=> 'You played '+played+'. '+(ex.length > 1 ? 'Your lines have ' : 'Your line has ')+rpMovesList(L.atPly, ex)+'.';
    const opp = ghoOppOf(S.game), oppS = opp ? opp+'\u2019s' : 'Your opponent\u2019s';      // by name, when the game says (2026-11-09)
    const oppText = ()=> oppS+' '+played+' isn\u2019t in your repertoire.'+(ex.length ? ' You prepared '+rpMovesList(L.atPly, ex)+'.' : '');
    if(r.kind==='chapter' || r.kind==='trunk'){
      const K = rpLookup(r) || {};
      if(r.kind==='chapter'){
        t.name = rpPathLabel(r) || '';
        t.title = rpFullLabel(r) || t.name;
        t.games = { rep:'c.'+r.openingId+'.'+r.chapterId, label:'Games in this chapter' };
        // the lines that reach where the game was deepest in prep: all of them when there are up to three
        // (two lines can share it: "Englund Gambit 1...e5 #2" beside a longer one), else the longest and how many
        const L3 = (r.lineIds || []).map(id=> RP.lns.get(id)).filter(Boolean);
        if(L3.length > 1 && r.nLines <= 3){ t.line = 'Your lines: '+hpJoin(L3.map(l=> l.short)); t.lineTitle = L3.map(l=> l.name).join('; '); }
        else if(K.line){ t.line = 'Your line: '+K.line.short+(r.nLines > 1 ? ' (one of '+r.nLines+' that reach this position)' : ''); t.lineTitle = K.line.name; }
      } else {
        t.name = K.opening ? K.opening.name : '';
        t.sub = ' \u00b7 left book before the chapters split';
        t.title = t.name+': the game left your book while these chapters still share their moves: '+(K.split || []).map(c=> c.short).join(', ');
        t.games = { rep:'t.'+r.openingId, label:'Games before the split' };
      }
      const at = mv(r.prepPly - 1);
      t.depth = r.transposed ? 'Reached your line by another move order, at '+at+'.' : 'Your prep through '+at+'.';
      if(L.who==='you') t.left = youText();
      else if(L.who==='opp') t.left = oppText();
      else if(L.who==='end') t.left = 'The game ran past the end of your line'+(r.transposed ? ' after '+mv(L.atPly - 1) : '')+'.';   // the depth line names the move
      else if(L.who==='inbook') t.left = r.transposed ? 'From there, the game stayed in your prep to the end.' : 'The whole game stayed in your prep.';
      if(r.alsoIn && r.alsoIn.length) t.also = 'Also in '+hpJoin(r.alsoIn)+'.';
    } else {
      t.name = 'Not in your repertoire';
      if(L.who==='you') t.left = L.atPly===0 ? 'You played '+played+'. Your '+side+' repertoire starts '+rpMovesList(0, ex)+'.' : youText();
      else if(L.who==='opp') t.left = L.atPly===0 ? oppS+' '+played+' isn\u2019t covered by your '+side+' openings.' : oppText();
    }
    if((L.who==='you' || L.who==='opp') && played && S.main[L.atPly]) t.go = 'Go to '+played;
    t.show = L.who==='you';
    return t;
  }
  // your usual (ou*, 2026-11-22): this game's score out of the opening against your usual in its line, and below it, the move
  // where it left your better games (a button that goes to it, unless the prep line above already names that move). Only when
  // Game History has read the game's opening and loaded the stored scores (never a made-up score): until then it starts that
  // reading and waits (the review is drawn again when it ends)
  function hpUsual(S){
    const el = document.getElementById('hv-prep-usual');
    if(!el) return;
    el.textContent = '';
    el.hidden = true;
    if(!S || !S.game || !S.main) return;
    const id = String(S.game.id);
    if(!egReady() || !EG.has(id) || !ojReady()){ try{ ojLoad(); egEnsure(); }catch(e){} return; }
    let r = null;
    try{ r = ouOf(S.game); }catch(e){ r = null; }
    if(!r || r.k!=='ok') return;
    const K = OU.G.get(r.grp), W = (c)=> c==='white' ? 'White' : 'Black';
    const where = K && /^n\./.test(K.key) ? 'Your usual in '+K.label+' as '+W(K.color) : 'Your usual in this line';
    const lost = r.open && r.res==='loss';
    el.appendChild(document.createTextNode((r.open ? (lost ? 'Lost before a middlegame' : 'Over before a middlegame') : 'Out of the opening: '+ouPawns(r.my, r.mt))+'. '+where+': '+ouPawns(r.usual)+' ('+ghoN(r.n, 'other game')+').'));
    if(r.below){
      let sp = null;
      try{ sp = ouSplit(S.game); }catch(e){ sp = null; }
      const node = sp && sp.at!=null ? S.main[sp.at] : null;
      if(node){
        const H = hpFor(S), L = H && H.r ? H.r.left || {} : {};
        const named = (L.who==='you' || L.who==='opp') && L.atPly===sp.at;          // the prep line above names this move already
        const alt = sp.alt.length ? 'Your better games here went '+sp.alt.map(m=> rpMoveText(sp.at, m.mv)+' ('+m.nb+')').join(', ') : '';
        if(named){ el.appendChild(document.createTextNode(' Below it'+(alt ? '. '+alt+'.' : '.'))); }
        else {
          el.appendChild(document.createTextNode(' Below it. '+(alt ? alt+'; this game ' : 'This game: ')));
          const mt = rpMoveText(sp.at, sp.mv), b = hvEl('button', 'btn-link hv-prep-usual-go', mt);
          b.type = 'button';
          b.setAttribute('aria-label', 'Go to '+mt+(alt ? ', the move that left your better games' : ''));
          b.addEventListener('click', ()=>{ if(HV_STATE===S && S.main[sp.at]===node){ hvGoNode(node); hvRevealBoard(); } });
          el.appendChild(b);
          const P = sp.who==='opp' ? { in:'their move, in your lines', out:'their move, not in your lines', past:'their move, after your prep' }
            : { in:'your move, one of your lines', out:'your move, not your line', past:'your move, after your prep' };
          el.appendChild(document.createTextNode((P[sp.prep] ? ' ('+P[sp.prep]+')' : sp.who==='opp' ? ' (their move)' : ' (your move)')+'.'));
        }
      } else el.appendChild(document.createTextNode(' Below it.'));
    }
    el.hidden = false;
  }
  function hpSet(id, text){ const e = document.getElementById(id); e.textContent = text || ''; e.hidden = !text; }
  // C.1: the header line; hidden (and nothing marked) without a repertoire,
  // without your side, for a variant game or a game with no moves
  function hpRender(S){
    S = S || HV_STATE;
    const box = document.getElementById('hv-prep');
    if(!box) return;
    const H = hpFor(S);
    if(!H.r){
      // no line of yours for this game (signed out, or no repertoire for this color): only your usual, by the game's opening name
      ['hv-prep-name', 'hv-prep-line', 'hv-prep-depth', 'hv-prep-left', 'hv-prep-also', 'hv-prep-acts', 'hv-prep-rl', 'hv-prep-key'].forEach(id=>{ const e = document.getElementById(id); if(e) e.hidden = true; });
      hpUsual(S);
      const u = document.getElementById('hv-prep-usual');
      box.hidden = !u || u.hidden || getComputedStyle(u).display==='none';
      return;
    }
    const t = hpTexts(S, H.r);
    const nm = document.getElementById('hv-prep-name');
    nm.hidden = false;
    nm.textContent = t.name;
    if(t.sub) nm.appendChild(hvEl('span', 'hv-prep-sub', t.sub));
    nm.title = t.title || '';
    hpSet('hv-prep-line', t.line);
    const ln = document.getElementById('hv-prep-line');
    ln.title = t.line ? t.lineTitle || '' : '';
    hpSet('hv-prep-depth', t.depth);
    hpSet('hv-prep-left', t.left);
    hpSet('hv-prep-also', t.also);
    hpUsual(S);
    const go = document.getElementById('hv-prep-go'), show = document.getElementById('hv-prep-show'), games = document.getElementById('hv-prep-games');
    go.textContent = t.go; go.hidden = !t.go;
    show.hidden = !(t.show && hpShowState(H));
    hpSyncShow(H);
    games.hidden = !t.games;
    if(t.games){ games.textContent = t.games.label; games.dataset.rep = t.games.rep; }
    document.getElementById('hv-prep-acts').hidden = go.hidden && show.hidden && games.hidden;
    hpRlLinks(H);
    const m = H.marks.size > 0, d = H.dev > 0;
    hpSet('hv-prep-key', m && d ? 'In the moves, a dotted underline marks your prep and a dashed box the move that left it.'
      : m ? 'In the moves, a dotted underline marks your prep.' : d ? 'In the moves, a dashed box marks the move that left your prep.' : '');
    box.hidden = false;
  }
  // C.2 / C.3: one hook line in hvMoveCell (main-line cells only; variations never)
  function hpMark(el, node){
    if(!RP || !node || !node.main || !node.parent) return;
    const H = hpFor(HV_STATE);
    if(!H.r) return;
    if(H.marks.has(node.ply)){ el.classList.add('is-prep'); el.title = 'Your prep'; }
    if(node.ply===H.dev){
      const you = H.r.left.who==='you', t = you ? 'You left your prep here' : 'Your opponent left your prep here';
      el.classList.add('is-dev');
      el.title = t;
      el.appendChild(hvEl('span', 'hv-sr', ', '+t.charAt(0).toLowerCase()+t.slice(1)));
      hpSyncShow(H);          // the list was just redrawn: a deleted line reads "Show my line" again
    }
  }
  // C.4: your line from the spot you left it: { L:{line, from, moves}, base, child }
  function hpShowState(H){
    const S = H.S, r = H.r;
    if(!S || !r || !r.left || r.left.who!=='you') return null;
    if(H.line===undefined){ try{ H.line = rpLineFrom(r) || null; }catch(e){ H.line = null; } }
    const L = H.line, at = r.left.atPly;
    if(!L || !L.moves || !L.moves.length || at==null) return null;
    const base = at > 0 ? S.main[at - 1] : S.root;
    const mv = base ? rpSanToMove(base.state, L.moves[0]) : null;
    if(!mv) return null;
    const u = hvUci(mv);
    return { L, base, child: base.children.find(c=> c.uci===u) || null };
  }
  function hpSyncShow(H){
    const b = document.getElementById('hv-prep-show');
    if(!b || !H || !H.r || b.hidden) return;
    const st = hpShowState(H);
    const t = st && st.child && !st.child.main ? 'Go to my line' : 'Show my line';
    if(b.textContent!==t) b.textContent = t;
  }
  function hpShowLine(){
    const S = HV_STATE, H = hpFor(S), st = H.r ? hpShowState(H) : null;
    if(!st) return;
    let n = st.base, first = null;
    for(let i = 0; i < st.L.moves.length; i++){
      const mv = rpSanToMove(n.state, st.L.moves[i]);
      const nx = mv ? hvPlay(n, mv) : null;
      if(!nx) break;                      // not legal here: the line stops
      if(!first) first = nx;
      n = nx;
    }
    if(!first) return;
    hvGoNode(first);
    hvAnnounce(first);
    hvRevealBoard();
  }
  // your line in Repertoire Lab: the one you were meant to play where you left it, else the line the game is filed
  // under; Learn and Practice open straight on it there (repertoirelabs.com's ?line=&go= links)
  function hpRlLine(H){
    const r = H && H.r;
    if(!r || (r.kind!=='chapter' && r.kind!=='trunk')) return null;         // outside your openings: no one line is yours to learn
    if(r.left && r.left.who==='you'){ const st = hpShowState(H); if(st && st.L && st.L.line) return st.L.line; }
    return r.kind==='chapter' && r.lineId ? RP.lns.get(r.lineId) || null : null;
  }
  // the same for a result with no review open (the end of a game): the line you were meant to play, else the game's
  function rpLineFor(r){
    if(!RP || !r || (r.kind!=='chapter' && r.kind!=='trunk')) return null;
    if(r.left && r.left.who==='you'){ let f = null; try{ f = rpLineFrom(r); }catch(e){ f = null; } if(f && f.line) return f.line; }
    return r.kind==='chapter' && r.lineId ? RP.lns.get(r.lineId) || null : null;
  }
  // a Repertoire Lab line's Learn and Practice links onto two anchors (repertoirelabs.com reads ?line=&go=)
  function rlLineLinks(l, learn, pr){
    const base = 'https://repertoirelabs.com/chapter/'+encodeURIComponent(l.openingId)+'/'+encodeURIComponent(l.chapterId)+'?line='+encodeURIComponent(l.id)+'&go=';
    learn.href = base+'learn'; pr.href = base+'practice';
    learn.title = 'Learn '+l.name+' in Repertoire Lab'; pr.title = 'Practice '+l.name+' in Repertoire Lab';
  }
  function hpRlLinks(H){
    const box = document.getElementById('hv-prep-rl');
    if(!box) return;
    const l = hpRlLine(H);
    box.hidden = !l;
    if(l) rlLineLinks(l, document.getElementById('hv-prep-learn'), document.getElementById('hv-prep-practice'));
  }
  function hpGoDev(){
    const S = HV_STATE, H = hpFor(S);
    if(!H.r || !H.dev || !S.main[H.dev - 1]) return;
    hvGoNode(S.main[H.dev - 1]);
    hvRevealBoard();
  }
  // "Games in this chapter": Game History's Games view filtered to it (B.7)
  function hpGames(){
    const H = hpFor(HV_STATE), r = H.r;
    if(!r || (r.kind!=='chapter' && r.kind!=='trunk')) return;
    const patch = { rep: r.kind==='chapter' ? 'c.'+r.openingId+'.'+r.chapterId : 't.'+r.openingId };
    if(GH_FILTERS.color && GH_FILTERS.color!==r.color) patch.color = '';
    GH_UI.view = 'games';
    showView('history');
    if(typeof ghoApply==='function') ghoApply(patch); else ghSetFilters(patch);
  }
  document.getElementById('hv-prep-go').addEventListener('click', hpGoDev);
  document.getElementById('hv-prep-show').addEventListener('click', hpShowLine);
  document.getElementById('hv-prep-games').addEventListener('click', hpGames);
  // the repertoire was read, refreshed, toggled or signed out while a review is open
  rpOnChange((e)=>{
    const S = HV_STATE;
    if(!S || currentView!=='play-history') return;
    if(HP && HP.S===S && HP.R===RP){ if(e && e.kind==='batch' && !RP_JOB) hpUsual(S); return; }     // sorted: your usual can show
    hpRender(S);
    hvRenderMoveList();
  });
  /* ---- end of review prep ---- */

