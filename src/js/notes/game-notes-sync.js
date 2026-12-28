  /* ---- Another tab of the app saved: merge its copy (deferred while a sync
     runs). Per game the newer edit wins; a losing text that the winner never
     saw is kept as the conflict; links and push marks come from either copy.
     This tab writes back only when it held something the other didn't. ---- */
  function gnMergeFrom(raw){
    const o = gnLoad(raw==null ? 'null' : raw);
    let localNewer = false, switched = false;
    if(o.sync.user && GN.sync.user && o.sync.user!==GN.sync.user){
      if(o.sync.lastSync > GN.sync.lastSync){ GN.sync = o.sync; switched = true; }
      else localNewer = true;
    } else {
      if(!GN.sync.user && o.sync.user) GN.sync.user = o.sync.user;
      o.sync.studies.forEach(st=>{
        const m = GN.sync.studies.find(x=> x.id===st.id);
        if(!m) GN.sync.studies.push(st); else m.count = Math.max(m.count, st.count);
      });
      if(GN.sync.studies.some(st=> !o.sync.studies.some(x=> x.id===st.id))) localNewer = true;
      o.sync.deletes.forEach(d=>{ if(!GN.sync.deletes.some(x=> x.s===d.s && x.c===d.c)) GN.sync.deletes.push(d); });
      if(o.sync.lastSync > GN.sync.lastSync) GN.sync.lastSync = o.sync.lastSync;
      else if(GN.sync.lastSync > o.sync.lastSync) localNewer = true;
    }
    Object.keys(o.notes).sort((a, b)=> (gnIsDu(b) ? 1 : 0) - (gnIsDu(a) ? 1 : 0)).forEach(id=>{          // (du- first, dzOpLater)
      const on = o.notes[id], n = GN.notes[id];
      if(!n){ GN.notes[id] = on; return; }
      if(gnIsDu(id) && on.text!==n.text){          // your choices join, key by key: never a conflict
        const t = dzDuMerge(n.text, on.text), w = t===on.text ? on : t===n.text ? n : null;
        if(t!==on.text) localNewer = true;
        n.updatedAt = w ? w.updatedAt : Math.max(Date.now(), n.updatedAt + 1, on.updatedAt + 1);
        n.pushedAt = w ? w.pushedAt : 0;
        n.text = t; n.conflict = null;
        if(switched) n.link = on.link; else if(!n.link && on.link) n.link = on.link;
        n.g = n.g || on.g;
        return;
      }
      const seen = gnSeenUnion(n.seen, on.seen);
      n.seen = on.seen = seen;
      if(on.updatedAt > n.updatedAt){
        const lost = n.text && n.text!==on.text && on.base < n.updatedAt;    // the other tab never saw this edit
        if(lost && !on.text){
          // The other tab deleted an older version: this text stays, as a
          // newer edit (a delete only removes text it was shown).
          n.base = n.updatedAt;
          n.updatedAt = on.updatedAt + 1;
          if(switched) n.link = on.link;
          else { if(!n.link && on.link) n.link = on.link; n.pushedAt = Math.max(n.pushedAt, on.pushedAt); }
          n.g = n.g || on.g;
          localNewer = true;
          return;
        }
        // one copy a pure write of Larry-Duet's and the other the user's (2026-11-25): both, with no box (dzAuto)
        const dj = lost && on.text ? dzAuto(id, n, n.text, on.text) : null, ju = lost && !dj && on.text ? dzUnsentUndo(id, n, n.text, on.text) : null;
        if(dj){ on.base = on.updatedAt; on.text = dj; on.updatedAt = Math.max(on.updatedAt, n.updatedAt) + 1; }
        if(ju){ on.base = on.updatedAt; on.text = ju; on.updatedAt = Math.max(on.updatedAt, n.updatedAt) + 1; }          // (an Undo pressed in this tab on an unsent edit: on the other tab's copy, the edit in the box)
        if(gnBoxCut(n, on)) on.conflict = n.conflict;
        // this tab's own text lost: kept, and labeled as this device's version
        on.conflict = lost && !dj && !gnIsFn(id) ? gnBoxAdd(id, on.conflict, { text:n.text, at:n.updatedAt, mine:true, lost:true }) : on.conflict;          // (why a favorite: the newer edit, no box: fn*)
        // an older build's copy of a game's analysis (in another tab): this tab's badges and CLAMP marks stay in it
        const kb = dj || ju ? '' : gnAnKeepB(id, n.text, on.text);
        if(kb){ on.base = on.updatedAt; on.text = kb; on.updatedAt += 1; localNewer = true; if(on.conflict && on.conflict.text===kb) on.conflict = null; }
        if(!on.link && !switched) on.link = n.link;
        if(!switched) on.pushedAt = Math.max(on.pushedAt, n.pushedAt);
        on.g = on.g || n.g;
        GN.notes[id] = on;
        if(lost) localNewer = true;
      } else if(on.updatedAt < n.updatedAt){
        localNewer = true;
        if(switched) n.link = on.link;
        else { if(!n.link && on.link) n.link = on.link; n.pushedAt = Math.max(n.pushedAt, on.pushedAt); }
        n.g = n.g || on.g;
      } else {
        if(switched) n.link = on.link;
        else if(on.link && !n.link) n.link = on.link;
        else if(n.link && !on.link) localNewer = true;
        if(on.pushedAt > n.pushedAt) n.pushedAt = on.pushedAt; else if(n.pushedAt > on.pushedAt) localNewer = true;
        if(gnBoxCut(n, on)) localNewer = true; else n.conflict = on.conflict;
        n.g = n.g || on.g;
      }
    });
    Object.keys(GN.notes).forEach(id=>{ if(!o.notes[id]){ localNewer = true; if(switched) GN.notes[id].link = null; } });
    return localNewer;
  }
  window.addEventListener('storage', e=>{
    if(e.key!==GN_KEY) return;
    if(gnSyncRunning){ gnOtherTabValue = e.newValue==null ? 'null' : e.newValue; return; }
    if(gnMergeFrom(e.newValue)) gnPersist();
    gnAfterChange(false, true);
  });

  /* ---- Chapters: one per noted game. The opening comment is ONE comment
     (Lichess merges a node's comments by the same author, strips [%...]
     and braces): the machine line first, then a readable copy. ---- */
  function gnFnv(s){
    let h = 0x811c9dc5;
    for(let i=0; i<s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  function gnEnc(v){ return encodeURIComponent(String(v==null ? '' : v)); }
  function gnDec(v){ try{ return decodeURIComponent(String(v==null ? '' : v)); }catch(e){ return ''; } }
  function gnStudyName(part){ return GN_STUDY_NAME + (part > 1 ? ' ('+part+')' : ''); }
  function gnStudyPart(name){
    if(name===GN_STUDY_NAME) return 1;
    const m = typeof name==='string' && name.indexOf(GN_STUDY_NAME+' (')===0 ? /^ \((\d+)\)$/.exec(name.slice(GN_STUDY_NAME.length)) : null;
    return m ? Math.max(1, Number(m[1])||1) : 0;
  }
  function gnMovetext(san){
    const toks = String(san||'').trim() ? String(san).trim().split(/\s+/) : [];
    return toks.map((t, i)=> i%2===0 ? (i/2+1)+'. '+t : t).join(' ');
  }
  function gnResultTag(g){ return g.res==='draw' ? '1/2-1/2' : ((g.res==='win')===(g.me==='white') ? '1-0' : '0-1'); }
  function gnFamilyOf(g){ return g.opening ? g.opening.split(':')[0].trim() : (g.variant && g.variant!=='standard' ? ghVariantLabel(g.variant) : ''); }
  function gnChapterName(n){
    if(gnIsOp(n.id)) return (n.id+' \u00b7 Opening \u00b7 '+((n.g && n.g.opening) || '?')).slice(0, 100);
    if(gnIsMeta(n.id)) return (n.id+' \u00b7 '+(gnIsGp(n.id) ? 'Group' : bfIsEx(n.id) ? 'Habit' : 'Group notes')+' \u00b7 '+((n.g && n.g.opening) || '?')).slice(0, 100);
    const g = n.g || {}, fam = gnFamilyOf(g);
    return (n.id+' \u00b7 '+(gnIsAn(n.id) ? 'Analysis \u00b7 ' : gnIsLr(n.id) ? 'Larry review \u00b7 ' : gnIsDu(n.id) ? 'Larry-Duet choice \u00b7 ' : gnIsLv(n.id) ? 'Larry-Duet review \u00b7 ' : gnIsFv(n.id) ? 'Favorite \u00b7 ' : gnIsFn(n.id) ? 'Highlight \u00b7 ' : '')+'vs '+(g.opp || '?')+(fam ? ' \u00b7 '+fam : '')).slice(0, 100);
  }
  function gnReadable(t){
    let r = nbPlain(String(t||'')).replace(/\r/g, '').replace(/\{/g, '(').replace(/\}/g, ')').replace(/\[%/g, '[ %').replace(/\n[ \t]*(\n[ \t]*)+/g, '\n');
    if(r.length > 2000) r = r.slice(0, 2000)+'...';
    return r.trim();
  }
  function gnMeta(n){
    const g = n.g || gnCleanG({});
    const kv = [['v',1], ['game',n.id], ['up',n.updatedAt], ['cr',n.createdAt||n.updatedAt], ['del',n.text ? 0 : 1], ['h',gnFnv(n.text)], ['n',n.text.length],
      ['me',g.me==='black' ? 'b' : 'w'], ['res',g.res], ['sp',g.speed], ['ra',g.rated ? 1 : 0], ['tc',g.tc], ['st',g.status], ['at',g.at||0],
      ['eco',g.eco], ['op',gnEnc(g.opening)], ['opp',gnEnc(g.opp)], ['oid',g.oppId], ['ot',g.oppTitle],
      ['or',g.oppRating==null ? '' : g.oppRating], ['mr',g.myRating==null ? '' : g.myRating], ['pl',g.plies||0], ['var',g.variant],
      ['fen',gnEnc(g.fen)], ['tx',gnEnc(n.text)], ['end',1]];
    return 'arcade-note '+kv.map(([k, v])=> k+'='+(v==null ? '' : v)).join(' ');
  }
  function gnChapterPgn(n){
    const g = n.g || gnCleanG({});
    const t = [];
    const tag = (k, v)=>{ if(v!=null && v!=='') t.push('['+k+' "'+spTagVal(v)+'"]'); };
    if(gnIsMeta(n.id)){
      // an opening note, a group or a group's note: the opening's (or the group's) moves, no players
      tag('Event', GN_STUDY_NAME);
      tag('ECO', g.eco);
      tag('Opening', g.opening);
      tag('Result', '*');
      tag('ChapterName', gnChapterName(n));
      const mv = gnMovetext(g.san);
      const rd = !n.text ? '(deleted)' : (gnIsGp(n.id) ? 'A group of games in Chess Arcade: '+((n.g && n.g.opening) || '') : bfIsEx(n.id) ? 'A habit you test in Chess Arcade: '+String((n.g && n.g.opening) || '').replace(/^Habit: /, '') : gnReadable(n.text));
      return t.join('\n')+'\n\n{ '+gnMeta(n)+'\n'+rd+' } '+(mv ? mv+' ' : '')+'*';
    }
    const an = gnIsAn(n.id), gid = an || gnIsLr(n.id) || gnIsDu(n.id) || gnIsLv(n.id) || gnIsFv(n.id) || gnIsFn(n.id) ? n.id.slice(3) : n.id;      // an analysis record or Larry's review (or the game's star): its game's tags
    const cc = ccIsId(gid);      // a chess.com game's note: its chess.com page, your chess.com name
    const mine = cc ? ((ghCcUp() && ccName()) || 'Me') : (GH_STATE.username || GN.sync.user || 'Me'), opp = g.opp || '?';
    const pad = x=> String(x).padStart(2, '0');
    tag('Event', GN_STUDY_NAME);
    tag('Site', cc ? ccGameUrl(gid) : 'https://lichess.org/'+gid);
    if(g.at){ const d = new Date(g.at); tag('Date', d.getUTCFullYear()+'.'+pad(d.getUTCMonth()+1)+'.'+pad(d.getUTCDate())); }
    tag('White', g.me==='white' ? mine : opp);
    tag('Black', g.me==='white' ? opp : mine);
    tag('WhiteElo', g.me==='white' ? g.myRating : g.oppRating);
    tag('BlackElo', g.me==='white' ? g.oppRating : g.myRating);
    const result = gnResultTag(g);
    tag('Result', result);
    const tcm = /^(\d+)-(\d+)$/.exec(g.tc||'');
    if(tcm) tag('TimeControl', tcm[1]+'+'+tcm[2]);
    tag('ECO', g.eco);
    tag('Opening', g.opening);
    tag('ChapterName', gnChapterName(n));
    // Moves only for standard chess: another variant's moves need its own
    // start position, which the summary doesn't keep.
    const moves = (!g.variant || g.variant==='standard') ? gnMovetext(g.san) : '';
    if(an){
      // the game with your side lines and comments, as Lichess shows a study chapter
      let mt = moves;
      if(moves && n.text){ try{ mt = gnAnnMovetext(g.san, n.text) || moves; }catch(e){ mt = moves; } }
      return t.join('\n')+'\n\n{ '+gnMeta(n)+'\n'+(n.text ? 'Your analysis from Chess Arcade: comments, badges, CLAMP marks and side lines.' : '(analysis deleted)')+' } '+(mt ? mt+' ' : '')+result;
    }
    return t.join('\n')+'\n\n{ '+gnMeta(n)+'\n'+(n.text ? (gnIsDu(n.id) ? 'What happened to the Larry-Duet review of this game (added, Undo). Chess Arcade keeps it here.' : gnIsFv(n.id) ? 'One of your favorite games in Chess Arcade.' : gnIsFn(n.id) ? 'Highlight of this favorite game: '+gnReadable(n.text) : gnReadable(n.text)) : gnIsFv(n.id) ? '(not a favorite anymore)' : gnIsFn(n.id) ? '(no highlight anymore)' : '(note deleted)')+' } '+(moves ? moves+' ' : '')+result;
  }
  // A game's moves with an analysis record's side lines, comments and badges, as PGN movetext:
  // '1. d4 d5 2. Nc3 $1 { Jobava } (2. c4 e6) 2... Nf6'. Every move is replayed and written by
  // the app's own SAN, so Lichess takes it; a line that doesn't replay is left out. A badge with a
  // PGN glyph (RL's nag numbers: !! $3, ! $1, ?! $6, ? $2, ?? $4) follows its move; the rest have none.
  // CLAMP marks (k) follow theirs as a comment: '{ CLAMP L: left the knight on e5 loose }', several
  // letters joined ('{ CLAMP C; L: ... }'), a mark's squares (q) after its letter ('{ CLAMP L (h2): ... }'),
  // braces in a note turned to parentheses (the PGN stays valid).
  function gnAnnMovetext(san, text){
    const A = JSON.parse(text);
    const toks = String(san || '').trim() ? String(san).trim().split(/\s+/) : [];
    const mk = (parent, move, state, s)=> ({ parent, move, state, san:s, uci:move ? hvUci(move) : '', ply:parent ? parent.ply+1 : 0, kids:[], main:false, com:'' });
    const root = mk(null, null, pzStartPosition(), '');
    root.main = true;
    const main = [root];
    for(const t of toks){
      const at = main[main.length-1], f = hvFindMoveBySan(at.state, t);
      if(!f) break;
      const n = mk(at, f.move, f.next, pzMoveToSAN(at.state, f.move, f.next));
      n.main = true; at.kids.push(n); main.push(n);
    }
    const walk = (ref, make)=>{
      if(typeof ref==='number') return ref >= 0 && ref < main.length ? main[ref] : null;
      if(!Array.isArray(ref) || !(ref[0] >= 0) || ref[0] >= main.length) return null;
      let n = main[ref[0]];
      for(const u of ref.slice(1)){
        let c = n.kids.find(k=> k.uci===u);
        if(!c){
          if(!make) return null;
          let r = null;
          try{ r = pzApplyUCI(n.state, u); }catch(e){ r = null; }
          if(!r || !r.move) return null;
          c = mk(n, r.move, r.next, pzMoveToSAN(n.state, r.move, r.next));
          n.kids.push(c);
        }
        n = c;
      }
      return n;
    };
    (Array.isArray(A.l) ? A.l : []).forEach(L=> walk(L, true));
    (Array.isArray(A.c) ? A.c : []).forEach(x=>{ const n = Array.isArray(x) ? walk(x[0], false) : null; if(n && typeof x[1]==='string') n.com = x[1]; });
    (Array.isArray(A.b) ? A.b : []).forEach(x=>{ const n = Array.isArray(x) ? walk(x[0], false) : null, B = n && n.parent && typeof x[1]==='string' && x[1].length===1 && HR_BY_CODE[x[1]]; if(B && B.nag) n.nag = B.nag; });
    gnClampList(A).forEach(x=>{ const n = walk(x[0], false); if(n && n.parent) (n.clamp || (n.clamp = [])).push(x); });
    gnClampOList(A).forEach(x=>{ const n = walk(x[0], false); if(n && n.parent) (n.clampO || (n.clampO = [])).push(x); });
    // a tactic (2026-11-03): '{ Tactic for Black, missed: Capture the defender }' after its move, and its moves as a side
    // line while they are legal in order ('(18... Bxb3 19. axb3 exd4)'), so the study replays it. On the game's last move
    // (Game over) PGN has no place for a variation: the moves go in the comment ('...: Fork: 34... Qxb5'), never after the
    // game's last move, where the study would read them as the game's own
    gnTacList(A).list.forEach(c=>{
      const n = walk(c.plies[0], false);
      if(!n || !n.parent) return;
      n.tac = 'Tactic for '+(c.side==='w' ? 'White' : 'Black')+', '+(c.out==='p' ? 'played' : c.out==='m' ? 'missed' : 'game over')+': '+c.keys.map(pzThemeLabel).join(', ')+(c.note ? ' ('+c.note+')' : '');
      const run = [], sans = [];
      let st = n.state;
      for(const a of c.arrows){
        let r = null;
        try{ r = pzApplyUCI(st, a[0]+a[1]+(a[2] || '')); }catch(e){ r = null; }
        if(!r || !r.move) break;
        const p = n.ply + run.length + 1;
        sans.push((p % 2 ? Math.ceil(p/2)+'. ' : !run.length ? Math.ceil(p/2)+'... ' : '')+pzMoveToSAN(st, r.move, r.next));
        run.push(a[0]+a[1]+(a[2] || '')); st = r.next;
      }
      if(!run.length) return;
      if(n.kids.some(k=> k.main)) walk([c.plies[0]].concat(run), true);
      else n.tac += ': '+sans.join(' ');
    });
    const sq = {};          // a mark's squares (q) after its letter: '{ CLAMP L (h2): the rook hangs }'
    gnClampSqList(A).forEach(x=>{ (sq[x[0]+x[1]] || (sq[x[0]+x[1]] = [])).push(x[2]); });
    const com = (t)=> '{ '+String(t).replace(/[{}]/g, m=> m==='{' ? '(' : ')').replace(/\[%/g, '[ %').replace(/\s+/g, ' ').trim()+' }';
    const out = [];
    const line = (start)=>{
      let n = start, num = true;
      while(n){
        const white = n.ply % 2===1, no = Math.ceil(n.ply/2);
        if(white) out.push(no+'.'); else if(num) out.push(no+'...');
        out.push(n.san);
        if(n.nag) out.push('$'+n.nag);
        num = false;
        if(n.com){ out.push(com(n.com)); num = true; }
        if(n.clamp){ out.push(com('CLAMP '+n.clamp.map(x=> x[1]+(sq[x[0]+x[1]] ? ' ('+sq[x[0]+x[1]].join(', ')+')' : '')+(x[2] ? ': '+x[2] : '')).join('; '))); num = true; }
        if(n.clampO){
          const r = (n.clampO.find(x=> x[3]) || [])[3];
          out.push(com('CLAMP theirs '+n.clampO.map(x=> x[1]+(x[4].length ? ' ('+x[4].join(', ')+')' : '')+(x[2] ? ': '+x[2] : '')).join('; ')+(r ? '; you '+(r==='p' ? 'punished' : 'missed')+' it' : '')));
          num = true;
        }
        if(n.tac){ out.push(com(n.tac)); num = true; }
        const p = n.parent;
        if(p.kids[0]===n && p.kids.length > 1){
          p.kids.slice(1).forEach(v=>{ out.push('('); line(v); out.push(')'); });
          num = true;
        }
        // the game's main line goes on with its own moves only: a side line played from the game's last position has
        // no place in PGN (a variation stands for the move before it), so it is written as a comment (2026-11-03)
        if(!n.main){ n = n.kids[0] || null; continue; }
        const nx = n.kids.find(k=> k.main) || null;
        if(!nx && n.kids.length){ n.kids.forEach(k=> out.push(com('Side line: '+sanOf(k)))); num = true; }
        n = nx;
      }
    };
    const sanOf = (k)=>{
      const s = [];
      for(let m = k, first = true; m; m = m.kids[0] || null, first = false) s.push((m.ply % 2 ? Math.ceil(m.ply/2)+'. ' : first ? Math.ceil(m.ply/2)+'... ' : '')+m.san);
      return s.join(' ');
    };
    if(root.com) out.push(com(root.com));
    if(root.kids[0]) line(root.kids[0]);
    return out.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
  }
  function gnSanFromMovetext(s){
    return gnCleanSan(String(s||'').replace(/\$\d+/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, ''));
  }
  // A chapter of ours: { s, c, gid, ok, up, cr, del, text, g }. ok=false is
  // damaged (the text fails its hash or length): never applied. A chapter
  // without the machine line isn't ours (null): never touched.
  function gnParseChapter(ch){
    const m = /arcade-note\s+((?:\w+=\S*\s+)*?)end=1/.exec(ch.body || '');
    if(!m) return null;
    const kv = {};
    m[1].trim().split(/\s+/).forEach(p=>{ const i = p.indexOf('='); if(i>0) kv[p.slice(0, i)] = p.slice(i+1); });
    if(!gnIdOk(kv.game)) return null;
    const out = { s:ch.studyId, c:ch.chapterId, gid:kv.game, ok:false };
    if(!/^\d+$/.test(kv.up||'') || kv.tx==null) return out;
    let tx = null;
    try{ tx = decodeURIComponent(kv.tx); }catch(e){ tx = null; }
    if(tx==null || gnFnv(tx)!==kv.h || String(tx.length)!==kv.n || tx.length > GN_MAX) return out;
    out.ok = true;
    out.up = Number(kv.up);
    out.cr = Number(kv.cr) || out.up;
    if(gnIsFn(kv.game) && tx) tx = fnClean(tx);          // (why a favorite: one plain line, FN_MAX at most, whoever wrote the chapter)
    out.del = kv.del==='1' || !tx;
    out.text = out.del ? '' : tx;
    out.g = gnCleanG({ me:kv.me==='b' ? 'black' : 'white', res:kv.res, speed:kv.sp, rated:kv.ra==='1', tc:kv.tc, status:kv.st, at:kv.at,
      eco:kv.eco, opening:gnDec(kv.op), opp:gnDec(kv.opp), oppId:kv.oid, oppTitle:kv.ot, oppRating:kv.or, myRating:kv.mr,
      plies:kv.pl, variant:kv.var, fen:gnDec(kv.fen), san:gnSanFromMovetext(ch.san) });
    return out;
  }

  /* ---- Sync ---- */
  // ---- A2 (phase 3, 2026-11-29): a sync reads only the parts of the notes that changed ----
  // Lichess moves a study's updatedAt (listed with the studies) whenever a chapter is added, replaced or deleted (lila StudyApi:
  // setStudyUpdated, at most 5 s later; updateSomeFields at once). A part listed with the updatedAt it had when this device last read
  // it whole (sync.studies[i].ua, its chapters ix: [game, chapter, ok]) is not read again, unless: this sync may write into it (an edit
  // here not sent yet, a record here not filed, a Larry-Duet review to add on one of its games), a game in
  // it has a copy in another part, this device's records and its chapters disagree, or GN_FULL has passed since every part was read.
  // A part read now that holds a game of a part not read: that one too (gnLiteNeeds). An edit made during the sync into a part not
  // read waits for the next sync (gnPushEdits). An older build drops ua, ix and fullAt (gnLoad): the next sync here reads them all.
  var GN_LITE = true, GN_FULL = 6*3600e3, gnLiteSkip = new Set();
  function gnLitePlan(ours){
    const skip = new Set();
    if(!GN_LITE || !(Date.now() - (GN.sync.fullAt || 0) < GN_FULL)) return skip;
    const E = new Map(GN.sync.studies.map(x=> [x.id, x])), seen = new Map(), multi = new Set(), want = new Set();
    GN.sync.studies.forEach(x=> (x.ix || []).forEach(y=>{ if(!y[0]) return; if(seen.has(y[0])) multi.add(y[0]); seen.set(y[0], x.id); }));
    Object.values(GN.notes).forEach(n=>{ if((n.updatedAt > n.pushedAt && (n.text || n.link)) || (!n.link && n.text)) want.add(n.id); });
    try{ dzWillWrite().forEach(id=> want.add(id)); }catch(e){ return skip; }
    const into = new Map();          // this device's records, by the part they point into
    Object.values(GN.notes).forEach(n=>{ if(n.link){ if(!into.has(n.link.s)) into.set(n.link.s, []); into.get(n.link.s).push(n); } });
    ours.forEach(st=>{
      const e = E.get(st.id), ua = Number(st.updatedAt);
      if(!e || !e.ix || !(ua > 0) || e.ua!==ua || e.count!==e.ix.length) return;
      // (2026-12-07) a chapter that wasn't read as a record in an index an older build made (no fn: it knew no whys, fn-, and a new
      // part's first chapter is a record too, gnImport's initial): read again; in this build's own index only a first chapter may
      // be no record of ours (Lichess's own, in a part from before initial)
      if(e.ix.some((y, i)=> !y[0] && (i > 0 || e.fn!==1))) return;
      for(const [g, c, ok] of e.ix){
        if(!g) continue;          // (not a chapter of ours: Lichess's own first chapter)
        if(multi.has(g) || want.has(g)) return;
        const n = GN.notes[g];
        if(!n ? ok : !n.link || n.link.s!==st.id || n.link.c!==c) return;
      }
      if((into.get(st.id) || []).some(n=> !e.ix.some(y=> y[0]===n.id && y[1]===n.link.c))) return;
      skip.add(st.id);
    });
    return skip;
  }
  // a part not read holds a game read now (got), or a record that points into it isn't where it says
  function gnLiteNeeds(sid, got){
    const e = GN.sync.studies.find(x=> x.id===sid);
    if(!e || !e.ix) return true;
    if(e.ix.some(y=> y[0] && got.has(y[0]))) return true;
    return [...got].some(g=>{ const n = GN.notes[g]; return !!n && !!n.link && n.link.s===sid; });
  }
  function gnScheduleSync(ms){
    clearTimeout(gnSyncTimer);
    gnSyncTimer = setTimeout(()=> gnSync(), Math.max(ms==null ? 4000 : ms, spBackoffUntil - Date.now()));
  }
  function gnSetSync(status, detail){ gnSyncState = { status, detail:detail||'' }; gnRenderSync(); gnRefreshFields(); }
  function gnRenderSync(){
    const box = document.getElementById('gn-sync'), t = document.getElementById('gn-sync-text');
    if(!box || !t || typeof GN!=='object' || !GN) return;
    const tok = !!getLichessToken();
    const any = Object.values(GN.notes).some(n=> n.text);
    box.style.display = !tok && !any ? 'none' : '';
    let st = tok ? gnSyncState.status : 'off';
    let msg, atRisk = false;
    if(gnUnsaved && any && st!=='busy'){
      atRisk = true;
      const safe = tok && st==='ok' && !gnHasPending();
      msg = (gnStore==='blocked' ? 'This browser isn\u2019t letting the app save notes on this device.' : 'Couldn\u2019t save notes on this device: its storage is full.')
        + (safe ? ' They\u2019re synced with Lichess, so they\u2019re safe there.'
          : ' Copy any new note somewhere safe'+(gnStore==='full' ? ', or free up space (uploaded backgrounds and sounds take the most).' : '.'));
      st = 'error';
    }
    else if(st==='off') msg = 'Notes are saved on this device. Connect Lichess in Settings to keep them on all your devices.';
    else if(st==='scope') msg = 'Notes are saved on this device. To sync them, make a new Lichess token that also has study:read and study:write, and paste it in Settings.';
    else if(st==='busy') msg = 'Syncing notes with Lichess\u2026';
    else if(st==='error') msg = 'Couldn\u2019t sync notes'+(gnSyncState.detail ? ' ('+gnSyncState.detail+')' : '')+'. They\u2019re saved on this device; it\u2019ll try again.';
    else if(GN.sync.lastSync && GN.sync.studies.length) msg = 'Notes synced with Lichess '+relTime(GN.sync.lastSync)+', in a private study named \u201c'+GN_STUDY_NAME+'\u201d.';
    else if(GN.sync.lastSync) msg = 'Notes you write here sync to your other devices, in a private Lichess study named \u201c'+GN_STUDY_NAME+'\u201d.';
    else msg = 'Notes are saved on this device.';
    t.textContent = msg;
    box.dataset.state = st;
    document.getElementById('gn-sync-now').style.display = st==='off' || st==='busy' ? 'none' : '';
    // Game History says it only when it needs you: notes this device can't save, or a token that can't sync them
    // (the routine line, its time and Sync now are in Settings: Game notes)
    const warn = document.getElementById('gn-warn'), wt = document.getElementById('gn-warn-text');
    if(warn && wt){
      const need = atRisk || st==='scope';
      warn.style.display = need ? '' : 'none';
      if(need){ if(wt.textContent!==msg) wt.textContent = msg; warn.dataset.state = st; }
    }
  }
  function gnTokenChanged(){
    gnSetSync(getLichessToken() ? 'idle' : 'off');
    if(getLichessToken()) gnScheduleSync(2500);
  }
  function gnViewShown(){
    gnRenderSync();
    if(getLichessToken() && !gnSyncRunning && Date.now() - GN.sync.lastSync > 120000) gnScheduleSync(600);
  }
  async function gnImport(studyId, notes, initial, color){
    const body = new URLSearchParams({ pgn:notes.map(gnChapterPgn).join('\n\n'), orientation:color });
    if(initial) body.set('initial', 'true');    // drops the empty chapter a new study starts with
    const res = await spApi('/api/study/'+studyId+'/import-pgn', { method:'POST', body });
    if(!res.ok){ const err = new Error('couldn\u2019t add notes to the study ('+res.status+')'); if(res.status===429) err.status = 429; throw err; }
    const data = await res.json();
    const got = {};
    ((data && data.chapters) || []).forEach(ch=>{
      const m = String(ch.name||'').match(/^(\w{8}|cc-d?\d{1,15}|op-[0-9a-f]{8}|(?:an|lr|du|lv|fv|fn)-(?:\w{8}|cc-d?\d{1,15})|g[pq]-[0-9a-f]{8}|ex-[0-9a-f]{8}) /);
      if(m && /^\w{8}$/.test(String(ch.id||''))) got[m[1]] = String(ch.id);
    });
    return got;
  }
  // Every device keeps the same copy of a game's note: the lowest chapter id.
  function gnReconcile(remote, readSet, readAll){
    const by = new Map();
    remote.forEach(p=>{ if(!by.has(p.gid)) by.set(p.gid, []); by.get(p.gid).push(p); });
    const ids = new Set(Object.keys(GN.notes));
    by.forEach((v, k)=> ids.add(k));
    const dels = [];
    [...ids].sort((a, b)=> (gnIsDu(b) ? 1 : 0) - (gnIsDu(a) ? 1 : 0)).forEach(gid=>{          // (du- first: an analysis record's replay asks it, dzOpLater)
      const copies = (by.get(gid) || []).slice().sort((a, b)=> a.c < b.c ? -1 : a.c > b.c ? 1 : 0);
      const usable = copies.filter(p=> p.ok), damaged = copies.filter(p=> !p.ok);
      let n = GN.notes[gid];
      if(!usable.length){
        if(!n) return;                      // a damaged copy of a note this device doesn't have: left alone
        if(damaged.length){
          // repair: this device's text goes back into the chapter
          const keep = (n.link && damaged.find(d=> d.s===n.link.s && d.c===n.link.c)) || damaged[0];
          n.link = { s:keep.s, c:keep.c };
          n.pushedAt = 0;
          damaged.forEach(d=>{ if(d!==keep) dels.push({ s:d.s, c:d.c, gid }); });
        } else if(n.link && readSet.has(n.link.s)) n.link = null;   // gone: filed again (never deleted)
        return;
      }
      const canon = usable[0];
      let best = canon;
      usable.forEach(p=>{ if(p.up > best.up) best = p; });
      if(gnIsDu(gid)){          // your choices on a game's Larry-Duet layer: every copy's, joined key by key (never a conflict, nothing lost)
        let t = n ? n.text : '';
        usable.forEach(p=>{ t = dzDuMerge(t, p.del ? '' : p.text); });
        if(!n) n = GN.notes[gid] = gnCleanNote({ text:t, createdAt:best.cr, updatedAt:best.up, pushedAt:best.up, link:null, g:best.g }, gid);
        n.text = t; n.conflict = null;
        n.link = { s:canon.s, c:canon.c };
        if(!n.g && best.g) n.g = best.g;
        if(!canon.del && canon.text===t) n.pushedAt = n.updatedAt = Math.max(n.updatedAt, canon.up);
        else { n.updatedAt = Math.max(Date.now(), best.up + 1, n.updatedAt); n.pushedAt = 0; }
        usable.slice(1).concat(damaged).forEach(p=> dels.push({ s:p.s, c:p.c, gid }));
        return;
      }
      const rt = best.del ? '' : best.text;
      if(!n){
        n = GN.notes[gid] = gnCleanNote({ text:rt, createdAt:best.cr, updatedAt:best.up, pushedAt:best.up, link:{ s:canon.s, c:canon.c }, g:best.g }, gid);
        gnSaw(n, rt);
      } else {
        // A delete only removes text the deleting device was shown: text that
        // never reached Lichess (here) or that this device never had (there)
        // outlives it, as a new edit that goes out with this sync.
        if(best.up > n.updatedAt){
          const unsent = !!n.text && n.text!==rt && n.updatedAt > n.pushedAt && !gnSeen(n, n.text);
          const dj = dzAuto(gid, n, n.text, rt);          // one copy a pure write of Larry-Duet's, the other the user's (2026-11-25): both, no box
          if(dj){
            n.base = n.updatedAt;
            n.text = dj; n.updatedAt = Math.max(Date.now(), best.up + 1); n.pushedAt = best.up;
            gnSaw(n, rt);
            if(!n.g && best.g) n.g = best.g;
            if(!n.createdAt) n.createdAt = best.cr;
          } else if(unsent && !rt){
            n.base = n.updatedAt;
            n.updatedAt = Math.max(Date.now(), best.up + 1);
          } else {
            // this device's unsent edit lost to a newer one: kept, as its own
            if(unsent && !gnIsFn(gid)) n.conflict = gnBoxAdd(gid, n.conflict, { text:n.text, at:n.updatedAt, mine:true, lost:true });          // (why a favorite: the newer edit, no box: fn*)
            // (an Undo pressed here on that edit: on the newer copy at once, the edit in the box: dzUnsentUndo)
            const ju = unsent ? dzUnsentUndo(gid, n, n.text, rt) : null;
            // an older build's copy of a game's analysis: this device's badges and CLAMP marks stay in it (gnAnKeepB)
            const kb = ju || gnAnKeepB(gid, n.text, rt);
            n.base = n.updatedAt;
            n.text = kb || rt; n.updatedAt = kb ? Math.max(Date.now(), best.up + 1) : best.up; n.pushedAt = best.up;
            gnSaw(n, rt);
            if(!n.g && best.g) n.g = best.g;
            if(!n.createdAt) n.createdAt = best.cr;
          }
        } else if(best.up < n.updatedAt){
          // this device's edit wins; a remote change made since this device
          // last wrote, that it never had, is kept
          // (an older build's copy of this very text, only its badges or CLAMP marks gone, is nothing new: gnAnKeepB)
          const olderCopy = !!n.text && gnAnKeepB(gid, n.text, rt)===n.text;
          const news = !!rt && rt!==n.text && best.up > n.pushedAt && !gnSeen(n, rt) && !olderCopy;
          const dj = news ? dzAuto(gid, n, n.text, rt) : null;          // (the same, this device's copy the newer: dzAuto)
          if(dj){
            n.base = n.updatedAt;
            n.text = dj; n.updatedAt = Math.max(Date.now(), n.updatedAt + 1); n.pushedAt = Math.min(n.pushedAt, best.up);
            gnSaw(n, rt);
            if(!n.g && best.g) n.g = best.g;
          } else if(news && !n.text){
            n.base = n.updatedAt;
            n.text = rt;
            n.updatedAt = Math.max(Date.now(), n.updatedAt + 1);
            n.pushedAt = Math.min(n.pushedAt, best.up);
            gnSaw(n, rt);
            if(!n.g && best.g) n.g = best.g;
          } else {
            if(news && !gnIsFn(gid)) n.conflict = gnBoxAdd(gid, n.conflict, { text:rt, at:best.up, mine:false });
            n.pushedAt = Math.min(n.pushedAt, best.up);
          }
        } else { n.pushedAt = Math.max(n.pushedAt, best.up); if(n.text===rt) gnSaw(n, rt); }
        if(n.conflict && n.conflict.text===n.text) n.conflict = null;
        n.link = { s:canon.s, c:canon.c };
      }
      const dup = usable.length > 1 ? dzDupJoin(gid, usable) : null;          // (two first copies, one Larry-Duet's and one the user's: both)
      if(dup && n.text!==dup && usable.some(p=> !p.del && p.text===n.text)){
        n.base = n.updatedAt;
        usable.forEach(p=>{ if(!p.del && p.text) gnSaw(n, p.text); });
        n.text = dup; n.updatedAt = Math.max(Date.now(), best.up + 1, n.updatedAt + 1); n.pushedAt = 0;
        if(n.conflict && n.conflict.text===n.text) n.conflict = null;
      }
      if(best!==canon) n.pushedAt = 0;      // canon is rewritten with the winning text
      usable.slice(1).concat(damaged).forEach(p=> dels.push({ s:p.s, c:p.c, gid }));
    });
    if(readAll) GN.sync.deletes = dels;
  }
  async function gnPushNew(){
    let list = Object.values(GN.notes).filter(n=> n.text && !n.link).sort((a, b)=> (a.g && a.g.me==='black') - (b.g && b.g.me==='black') || a.updatedAt - b.updatedAt);
    while(list.length){
      let st = GN.sync.studies.filter(x=> x.count < SP_MAX_CHAPTERS).sort((a, b)=> a.part - b.part)[0];
      let initial = false;
      if(!st){
        const part = GN.sync.studies.reduce((m, x)=> Math.max(m, x.part), 0) + 1;
        const id = await spCreateStudy(gnStudyName(part));
        st = { id, part, count:1 };
        GN.sync.studies.push(st);
        initial = true;
        gnPersist();
      }
      // one board orientation per request: a batch is all one color
      const color = list[0].g && list[0].g.me==='black' ? 'black' : 'white';
      const room = SP_MAX_CHAPTERS - (initial ? 0 : st.count);
      const same = list.filter(n=> (n.g && n.g.me==='black' ? 'black' : 'white')===color);
      const batch = same.slice(0, Math.max(1, Math.min(room, 20)));
      const ups = batch.map(n=> n.updatedAt), txs = batch.map(n=> n.text);
      const got = await gnImport(st.id, batch, initial, color);
      if(initial) st.count = 0;
      let added = 0;
      batch.forEach((n, i)=>{
        if(!got[n.id]) return;
        n.link = { s:st.id, c:got[n.id] };
        n.pushedAt = Math.max(n.pushedAt, ups[i]);
        gnSaw(n, txs[i]);
        st.count++; added++;
      });
      gnPersist();
      if(!added){
        st.count = SP_MAX_CHAPTERS;      // Lichess took none (the study may be full): next part
        if(GN.sync.studies.length > 50) throw new Error('Lichess didn\u2019t take the notes');
        continue;
      }
      const done = new Set(batch);
      list = list.filter(n=> !done.has(n));
    }
  }
  // Chapters that answered 400/404 to an update in this session. A 400 also
  // means "invalid PGN": a chapter that is still listed and refuses again is
  // not gone, so it isn't re-filed in a 1.5 s loop; the sync reports an error
  // and retries on its 90 s timer instead.
  var gnRefused = new Set();
  async function gnPushEdits(){
    let refused = 0;
    for(const n of Object.values(GN.notes)){
      if(!n.link || !(n.updatedAt > n.pushedAt)) continue;
      const l = n.link, up = n.updatedAt, tx = n.text, key = l.s+'/'+l.c;
      if(gnLiteSkip.has(l.s)){ gnSyncAgain = true; continue; }          // (a part this sync did not read: read first, by the next sync; A2)
      const res = await spApi('/api/study/'+l.s+'/'+l.c+'/moves', { method:'POST', body:new URLSearchParams({ pgn:gnChapterPgn(n) }) });
      if(res.status===400 || res.status===404){
        if(gnRefused.has(key)){ refused = res.status; continue; }
        gnRefused.add(key);
        if(n.link===l) n.link = null;       // the chapter is gone: filed again next time
        gnSyncAgain = true;
        gnPersist();
        continue;
      }
      if(res.status===401 || res.status===403) throw new Error('Lichess refused a change ('+res.status+')');
      if(!res.ok){ const err = new Error('couldn\u2019t update a note ('+res.status+')'); if(res.status===429) err.status = 429; throw err; }
      gnRefused.delete(key);
      n.pushedAt = Math.max(n.pushedAt, up);
      gnSaw(n, tx);
      gnPersist();
    }
    if(refused) throw new Error('Lichess didn\u2019t take a note\u2019s update ('+refused+')');
  }
  // Only after a complete read and after the pushes: duplicates (gid-guarded:
  // the note must be filed in another chapter) and tombstones past 30 days.
  async function gnRunDeletes(remote){
    const now = Date.now(), jobs = [];
    GN.sync.deletes.forEach(d=>{
      const n = GN.notes[d.gid];
      if(n && n.link && !(n.link.s===d.s && n.link.c===d.c)) jobs.push({ s:d.s, c:d.c, gid:d.gid, tomb:false });
    });
    remote.forEach(p=>{
      if(!p.ok || !p.del || now - p.up <= GN_TOMB_TTL) return;
      const n = GN.notes[p.gid];
      if(n && !n.text && !n.conflict && n.updatedAt <= p.up && !jobs.some(j=> j.s===p.s && j.c===p.c)) jobs.push({ s:p.s, c:p.c, gid:p.gid, tomb:true });
    });
    for(const j of jobs){
      const res = await spApi('/api/study/'+j.s+'/'+j.c, { method:'DELETE' });
      if(res.ok || res.status===404){
        GN.sync.deletes = GN.sync.deletes.filter(x=> !(x.s===j.s && x.c===j.c));
        const st = GN.sync.studies.find(x=> x.id===j.s);
        if(st && st.count > 0) st.count--;
        const n = GN.notes[j.gid];
        if(j.tomb && n && !n.text && !n.conflict && n.link && n.link.s===j.s && n.link.c===j.c) delete GN.notes[j.gid];
      } else if(res.status===401 || res.status===403) throw new Error('Lichess refused a change ('+res.status+')');
      else if(res.status===429){ const err = new Error('Lichess asked to slow down'); err.status = 429; throw err; }
      gnPersist();
    }
    Object.values(GN.notes).forEach(n=>{ if(!n.text && !n.link && !n.conflict && now - n.updatedAt > GN_TOMB_TTL) delete GN.notes[n.id]; });
  }
  async function gnSync(){
    clearTimeout(gnSyncTimer);
    if(gnSyncRunning){ gnSyncAgain = true; return; }
    if(spSyncRunning || ghFetching || hrsReq()){ gnScheduleSync(1500); return; }     // one request at a time (the reviews' too)
    if(Date.now() < spBackoffUntil){ gnScheduleSync(0); return; }
    if(!getLichessToken()){ gnSetSync('off'); return; }
    gnSyncRunning = true;
    gnSetSync('busy');
    const began = Date.now();
    try{
      const access = await spStudyAccess();
      if(access!=='ok'){ gnSetSync(access); return; }
      const user = await ghEnsureUsername();
      if(!user) throw new Error('couldn\u2019t read your Lichess account');
      const uid = String(user).toLowerCase();
      if(GN.sync.user && GN.sync.user!==uid){
        // Another Lichess account: keep every note and file it afresh in this
        // account's study, instead of reading the old one's as deleted.
        Object.values(GN.notes).forEach(n=>{ n.link = null; n.pushedAt = 0; });
        GN.sync.studies = []; GN.sync.deletes = [];
      }
      GN.sync.user = uid;
      gnPersist();
      const listRes = await spApi('/api/study/by/'+encodeURIComponent(user), { headers:{ Accept:'application/x-ndjson' } });
      if(!listRes.ok) throw new Error('couldn\u2019t list your studies ('+listRes.status+')');
      const studies = (await listRes.text()).split('\n').map(l=> l.trim()).filter(Boolean)
        .map(l=>{ try{ return JSON.parse(l); }catch(e){ return null; } }).filter(x=> x && /^\w{8}$/.test(String(x.id||'')));
      dzList(uid, studies);
      const listed = new Set(studies.map(x=> x.id));
      const spIds = new Set();
      Object.values(SP.collections).forEach(c=> c.studies.forEach(st=> spIds.add(st.id)));
      const known = new Set(GN.sync.studies.map(x=> x.id));
      let readAll = true;
      const gone = new Set();
      // A known study missing from the list is gone only when Lichess says so.
      for(const st of GN.sync.studies){
        if(listed.has(st.id)) continue;
        const h = await spApi('/api/study/'+st.id+'.pgn', { method:'HEAD', auth:false });
        if(h.status===404) gone.add(st.id); else readAll = false;
      }
      GN.sync.studies = GN.sync.studies.filter(st=> !gone.has(st.id));
      const ours = studies.filter(st=> !spIds.has(st.id) && (gnStudyPart(st.name) > 0 || known.has(st.id)));
      const remote = [], readSet = new Set(gone);
      // (phase 3, A2: only the parts that changed since this device last read them, gnLitePlan; the rest as they were)
      const skip = gnLitePlan(ours), read1 = async (st)=>{
        const res = await spApi('/api/study/'+st.id+'.pgn?clocks=false&comments=true&variations=false');
        let entry = GN.sync.studies.find(x=> x.id===st.id);
        if(entry){ delete entry.ua; delete entry.ix; delete entry.fn; }
        if(!res.ok){ readAll = false; return; }
        const text = await res.text(), chapters = spParseExport(text), ix = [];
        readSet.add(st.id);
        if(!entry){ entry = { id:st.id, part:gnStudyPart(st.name) || 1, count:0 }; GN.sync.studies.push(entry); }
        entry.count = chapters.length;
        chapters.forEach(ch=>{ const p = gnParseChapter(ch); if(p) remote.push(p); ix.push([p ? p.gid : '', String(ch.chapterId || ''), p && p.ok ? 1 : 0]); });
        // what this part held, by the updatedAt it was listed with (a reply cut off half-way: read again next time)
        const ua = Number(st.updatedAt);
        if(ua > 0 && /(?:\*|1-0|0-1|1\/2-1\/2)\s*$/.test(text) && ix.every(y=> /^\w{8}$/.test(y[1]))){ entry.ua = ua; entry.ix = ix; entry.fn = 1; }
      };
      for(const st of ours) if(!skip.has(st.id)) await read1(st);
      // a game read now that has a copy in a part not read, or a record of this device's that points into one: that part too
      for(let k = 0; k < 64 && skip.size; k++){
        const got = new Set(remote.map(p=> p.gid)), more = ours.filter(st=> skip.has(st.id) && gnLiteNeeds(st.id, got));
        if(!more.length) break;
        for(const st of more){ skip.delete(st.id); await read1(st); }
      }
      gnLiteSkip = skip;
      gnReconcile(remote, readSet, readAll);
      if(readAll && !skip.size) GN.sync.fullAt = Date.now();
      gnPersist();
      // New chapters first, then edits, deletions last (and only after a
      // complete read): a note is never missing from every study.
      await gnPushNew();
      await gnPushEdits();
      // Larry-Duet's reviews that passed their checks, into their games' records (after a whole read, and after this device's own
      // edits went out), and sent at once
      if(readAll && dzApplyDue(began)){ await gnPushNew(); await gnPushEdits(); }
      if(readAll) await gnRunDeletes(remote);
      GN.sync.lastSync = Date.now();
      gnPersist();
      gnSetSync('ok');
    }catch(err){
      if(err && err.status===429) spBackoffUntil = Math.max(spBackoffUntil, Date.now() + 65000);
      gnSetSync('error', (err && err.message) || '');
      gnScheduleSync(err && err.status===429 ? 65000 : 90000);
    }finally{
      gnSyncRunning = false;
      gnLiteSkip = new Set();
      if(gnOtherTabValue!=null){ const v = gnOtherTabValue; gnOtherTabValue = null; gnMergeFrom(v); gnPersist(); gnSyncAgain = true; }
      gnAfterChange(false, true);
      if(gnSyncAgain){ gnSyncAgain = false; gnScheduleSync(1500); }
    }
  }
  document.getElementById('gn-sync-now').addEventListener('click', ()=> gnSync());
  (function gnSettingsLine(){
    const ov = document.getElementById('settings-overlay');
    if(!ov || typeof MutationObserver!=='function') return;
    let was = ov.classList.contains('active');
    new MutationObserver(()=>{
      const on = ov.classList.contains('active');
      if(on && !was){ gnRenderSync(); try{ spRenderSync(); }catch(e){} try{ phRenderSync(); }catch(e){} }
      was = on;
    }).observe(ov, { attributes:true, attributeFilter:['class'] });
  })();

