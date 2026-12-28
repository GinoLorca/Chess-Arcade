  /* ---- Groups (gp*): games you gather yourself under a name of yours ("vs 3...c5"). You make
     a group and add games to it, one by one, from a game on the board (its Groups button); a
     group's page has its north star on top (gq-<the group's hex>, a note of its own: the line's
     main ideas, its motto, the pawn structure to strive for), with the board it was made from,
     and the games you added under it. Nothing is grouped for you. ---- */
  var ghgF = null;                          // the open group's north-star note (a gnField)
  function ghgOn(){ return GH_UI.view==='groups'; }
  function gpParse(id, text){
    let d = null;
    try{ d = JSON.parse(text); }catch(e){ d = null; }
    if(!d || typeof d!=='object') return null;
    const ids = (a)=> Array.isArray(a) ? [...new Set(a.filter(x=> typeof x==='string' && /^(?:\w{8}|cc-d?\d{1,15})$/.test(x)))].slice(0, 1000) : [];
    return { id, hex:id.slice(3), name:String(d.name || 'Untitled group').slice(0, 60), fen: nbValidFen(String(d.fen || '')) ? String(d.fen) : '',
      line:gnCleanSan(String(d.line || '')), flip:!!d.flip, inc:ids(d.inc), at:Number(d.at) || 0, rl:gpRlLink(d.rl) };
  }
  function gpGet(id){ const n = typeof GN==='object' && GN ? GN.notes[id] : null; return n && n.text ? gpParse(id, n.text) : null; }
  function gpAll(){
    if(typeof GN!=='object' || !GN) return [];
    const out = [];
    Object.values(GN.notes).forEach(n=>{
      if(!n || !gnIsGp(n.id)) return;
      // another device's version of a group: the games either one added are kept, then it's settled
      if(n.conflict && n.text){
        const a = gpParse(n.id, n.text), c = gpParse(n.id, n.conflict.text);
        n.conflict = null;
        if(a && c){ a.inc = [...new Set(a.inc.concat(c.inc))]; gpSave(a); } else gnPersist();
      }
      const G = n.text ? gpParse(n.id, n.text) : null;
      if(G) out.push(G);
    });
    return out.sort((x, y)=> x.name.localeCompare(y.name));
  }
  // a Repertoire Lab chapter link (repertoirelabs.com/chapter/<opening>/<chapter>, the address bar of a chapter there),
  // tidied to one form; anything else is ''
  function gpRlLink(u){
    const m = /^(?:https?:\/\/)?(?:www\.)?(?:repertoirelabs\.com|repertoirelab\.netlify\.app)\/chapter\/([A-Za-z0-9_-]{3,64})\/([A-Za-z0-9_-]{3,64})\/?(?:[?#]\S*)?$/i.exec(String(u || '').trim());
    return m ? 'https://repertoirelabs.com/chapter/'+m[1]+'/'+m[2] : '';
  }
  // where a group's moves sit in your Repertoire Lab lines: the deepest of its positions your lines reach (by position,
  // so another move order counts), looked for first on the side the board shows, then the other. A group kept as a
  // position alone is looked up by that position.
  function gpRlPlace(G){
    if(!RP) return null;
    const toks = String(G.line || '').trim() ? String(G.line).trim().split(/\s+/) : [];
    let st = !toks.length && G.fen ? hvStateFromFen(G.fen) : pzStartPosition();
    if(!st) return null;
    const keys = [rpKey(st)];
    for(let i = 0; i < toks.length; i++){
      const mv = rpSanToMove(st, toks[i]);
      if(!mv) break;
      st = pzApplyMoveRaw(st, mv); keys.push(rpKey(st));
    }
    const sides = G.flip ? ['black', 'white'] : ['white', 'black'];
    for(let k = 0; k < 2; k++){
      const S = RP.side[sides[k]];
      if(!S || !S.has) continue;
      if(!S.idx) rpBuild(true);
      for(let i = keys.length - 1; i >= 0; i--){
        const u = rpUseful(S.idx.get(keys[i]) || RP_NONE);
        if(!u.length) continue;
        let first = u[0].o;
        u.forEach(h=>{ if(RP.order.get(h.o.id) < RP.order.get(first.id)) first = h.o; });
        const chs = [];
        u.forEach(h=>{ if(h.o===first && chs.indexOf(h.c)<0) chs.push(h.c); });
        chs.sort((a, b)=> first.chapters.indexOf(a) - first.chapters.indexOf(b));
        return { o:first, chs, ply:i, all:i===keys.length - 1, toks };
      }
    }
    return null;
  }
  // the same moves on Lichess's analysis board (1.d4_d5_2.Nc3...: Lichess reads the underscores as spaces); a position
  // with no moves opens as that position
  function gpLichessUrl(G){
    const t = String(G.line || '').trim() ? String(G.line).trim().split(/\s+/) : [];
    if(t.length) return 'https://lichess.org/analysis/pgn/'+t.map((m, i)=> (i % 2 ? '' : (i/2 + 1)+'.')+encodeURIComponent(m)).join('_');
    return G.fen ? 'https://lichess.org/analysis/standard/'+String(G.fen).replace(/ /g, '_') : '';
  }
  function gpSave(G){
    G.at = G.at || Date.now();
    // fields this build doesn't know (written by a newer one) are kept, so a save here never loses them
    let keep = {};
    try{ const n = GN.notes[G.id], o = n && n.text ? JSON.parse(n.text) : null; if(o && typeof o==='object' && !Array.isArray(o)) keep = o; }catch(e){ keep = {}; }
    const rec = Object.assign({}, keep, { v:1, name:G.name, fen:G.fen, line:G.line, flip:!!G.flip, inc:G.inc, at:G.at });
    delete rec.cx;                                   // the Chessable link of 2026-10-31's first build (now Repertoire Lab)
    if(G.rl) rec.rl = G.rl; else delete rec.rl;
    gnSetNote(G.id, JSON.stringify(rec),
      { id:G.id, _op:gnCleanG({ opening:G.name, san:G.line, variant:'standard' }) });
  }
  function gpNew(name, from){
    const hex = gnFnv(name+'|'+Date.now()+'|'+Math.random());
    const G = { id:'gp-'+hex, hex, name, fen:(from && from.fen) || '', line:(from && from.line) || '', flip:!!(from && from.flip),
      inc:from && Array.isArray(from.games) ? [...new Set(from.games.map(String))].slice(0, 1000) : from && from.game ? [String(from.game)] : [], at:Date.now() };
    gpSave(G);
    return G;
  }
  function gpIn(G, g){ return G.inc.includes(String(g.id)); }
  function gpToggle(G, g){
    const id = String(g.id);
    G.inc = G.inc.includes(id) ? G.inc.filter(x=> x!==id) : G.inc.concat([id]);
    gpSave(G);
  }
  // a group's games as Game History has them (any site, loaded or kept with a note); the rest
  // as a bare id, opened from Lichess when it can
  function gpGames(G){
    const by = new Map();
    const add = (g)=>{ if(g && g.id && !by.has(String(g.id))) by.set(String(g.id), g); };
    (GH_STATE.games || []).forEach(add);
    GH_STATE.extras.forEach(add);
    if(ghCcUp()) ccGames().forEach(add);
    ghBaseList().forEach(add);
    const have = [], miss = [];
    G.inc.forEach(id=>{ const g = by.get(id); if(g) have.push(g); else miss.push(id); });
    have.sort((a, b)=> (b.createdAt || 0) - (a.createdAt || 0));
    return { have, miss };
  }
  function gpRecord(games, u){
    let w = 0, dr = 0, l = 0;
    games.forEach(g=>{ const r = ghGameResult(g, u); if(r==='win') w++; else if(r==='loss') l++; else dr++; });
    return { w, d:dr, l };
  }
  function gpStats(G, u){
    const { have, miss } = gpGames(G), n = have.length + miss.length, R = gpRecord(have, u);
    return n+' game'+(n===1 ? '' : 's')+(have.length ? ' \u00b7 '+R.w+' won \u00b7 '+R.d+' drawn \u00b7 '+R.l+' lost' : '');
  }
  function ghgRender(base){
    const G = GH_UI.group ? gpGet(GH_UI.group) : null;
    if(GH_UI.group && !G){ ghgLeave(); ghSyncHash(); }     // deleted (here or on another device)
    document.getElementById('ghg-index').hidden = !!G;
    document.getElementById('ghg-page').hidden = !G;
    const u = ghMe();
    if(G) ghgPage(G, u); else ghgIndex(u);
  }
  function ghgIndex(u){
    const groups = gpAll();
    document.getElementById('ghg-intro').textContent = groups.length ? groups.length+' group'+(groups.length===1 ? '' : 's')+' \u00b7 open one for its north star and its games.'
      : 'No groups yet. Make one here, or from a game on the board (its Groups button), and add the games you come across to it there.';
    const box = document.getElementById('ghg-cards');
    box.textContent = '';
    groups.forEach(G=>{
      const b = ghEl('button', 'ghg-card');
      b.type = 'button';
      b.dataset.group = G.id;
      b.appendChild(ghEl('span', 'ghg-card-name', G.name));
      if(G.line) b.appendChild(ghEl('span', 'ghg-card-line', gnMovetext(G.line)));
      b.appendChild(ghEl('span', 'ghg-card-stats', gpStats(G, u)));
      b.appendChild(ghEl('span', 'ghg-card-star', gnFirstLine(gnNoteText('gq-'+G.hex)) || ''));
      box.appendChild(b);
    });
  }
  function ghgPage(G, u){
    const name = document.getElementById('ghg-name');
    if(document.activeElement!==name) name.value = G.name;
    document.getElementById('ghg-meta').textContent = gpStats(G, u);
    // the line card: the moves (or what the group was made from), the Repertoire Lab chapter they're in, the moves on Lichess
    const line = document.getElementById('ghg-line');
    line.textContent = G.line ? gnMovetext(G.line) : (G.fen ? 'A position (no moves were kept with this group).' : 'No moves: this group was made without a position.');
    line.classList.toggle('is-none', !G.line);
    gpRlCard(G);
    const li = document.getElementById('ghg-li');
    const lu = gpLichessUrl(G);
    li.hidden = !lu; if(lu) li.href = lu; else li.removeAttribute('href');
    li.textContent = G.line ? 'Open these moves on Lichess' : 'Open this position on Lichess';
    const pf = pxGroupFen(G);
    document.getElementById('ghg-px').hidden = !pf || !!pxCheck(pf);        // (a group kept at a checkmate has nothing to play)
    const bd = document.getElementById('ghg-board'), sig = G.fen+'|'+G.flip;
    document.getElementById('ghg-page').classList.toggle('ghg-noboard', !G.fen);
    if(bd.dataset.sig!==sig){
      bd.textContent = '';
      if(G.fen) bd.appendChild(nbMiniBoard({ fen:G.fen, flip:G.flip, arrows:[], squares:[], label:G.name, ply:null, line:null, extra:[] }));
      bd.dataset.sig = sig;
    }
    // the north star: loaded once per group (redraws never touch what's being typed)
    const el = document.getElementById('ghg-note');
    if(!ghgF || ghgF.gid!=='gq-'+G.hex){
      if(ghgF) gnFieldSave(ghgF);
      if(!el._nb) nbMount(el, { context:'group' });
      ghgF = gnField(el);
      ghgF.op = 'gq';
      ghgF.st = document.getElementById('ghg-note-status');
      gnFieldLoad(ghgF, { id:'gq-'+G.hex, _op:gnCleanG({ opening:G.name, san:G.line, variant:'standard' }) });
      gnRenderField(ghgF);
    }
    const { have, miss } = gpGames(G);
    document.getElementById('ghg-count').textContent = have.length + miss.length ? 'Games'
      : 'No games in this group yet. Open a game (a row in Games), then its Groups button adds it here.';
    // rebuilt when the games or what a row shows (its note, your analysis) change
    const list = document.getElementById('ghg-list');
    const lsig = have.map(g=> g.id+':'+gnFirstLine(gnNoteText(g.id))+':'+(gnWaiting(g.id) ? 1 : 0)+':'+gnAnnSummary(g.id)+':'+gnClampSig(g.id)).concat(miss).join('\u0001');
    if(list.dataset.sig===lsig && list.dataset.group===G.id){ blLines(); ghThumbsFill(list); return; }
    list.dataset.sig = lsig; list.dataset.group = G.id;
    // the keyboard stays on the same row or button through a rebuild, as in the Games list
    const fa = document.activeElement, fRow = fa && fa!==list && list.contains(fa) ? fa.closest('.history-row') : null;
    const fSel = !fRow || fa===fRow ? '' : ghRowFocusSel(fa);
    list.textContent = '';
    const out = (row, id)=>{
      const x = ghEl('button', 'ghg-out', '\u00d7');
      x.type = 'button';
      x.dataset.gid = id;
      x.title = 'Take this game out of the group';
      x.setAttribute('aria-label', 'Take this game out of '+G.name);
      row.appendChild(x);
      return row;
    };
    const frag = document.createDocumentFragment();
    have.forEach(g=> frag.appendChild(out(ghRow(g, u), g.id)));
    // a game that isn't loaded here (an older one, another site's not yet read): opened from Lichess when it can
    miss.forEach(id=>{
      const row = ghEl('div', 'history-row ghg-missing');
      row.dataset.gid = id;
      row.tabIndex = 0;
      row.appendChild(ghEl('div', 'ghg-missing-t', ccIsId(id) ? 'A chess.com game (load your chess.com games to see it)' : 'A game not loaded here: open it'));
      if(!ccIsId(id)){
        const go = ()=> ghOpenGame({ id, _summary:true, moves:'', players:{ white:{}, black:{} }, variant:'standard' });
        row.style.cursor = 'pointer';
        row.addEventListener('click', go);
        row.addEventListener('keydown', e=>{ if(e.target===row && (e.key==='Enter' || e.key===' ')){ e.preventDefault(); go(); } });
      }
      frag.appendChild(out(row, id));
    });
    list.appendChild(frag);
    ghThumbsFill(list);
    if(fRow && gnIdOk(fRow.dataset.gid || '')){
      const r = list.querySelector('.history-row[data-gid="'+CSS.escape(fRow.dataset.gid)+'"]');
      const el = r && ((fSel && r.querySelector(fSel)) || r);
      if(el) el.focus({ preventScroll:true });
    }
  }
  // the group's Repertoire Lab chapter: the one a link you saved points at, otherwise the one its moves are in
  function gpRlCard(G){
    const el = document.getElementById('ghg-rl'), open = document.getElementById('ghg-rl-open');
    const pick = document.getElementById('ghg-rl-pick'), sum = document.getElementById('ghg-rl-sum');
    const inp = document.getElementById('ghg-rl-in'), msg = document.getElementById('ghg-rl-msg');
    if(inp.dataset.for!==G.id){ inp.dataset.for = G.id; msg.textContent = ''; msg.classList.remove('is-bad'); pick.open = false; }
    if(document.activeElement!==inp && inp.dataset.g!==G.id+'|'+G.rl){ inp.value = G.rl || ''; inp.dataset.g = G.id+'|'+G.rl; }
    el.textContent = '';
    const say = (lead, name, sub)=>{
      el.append(lead);
      if(name){ const b = document.createElement('b'); b.textContent = name; el.append(b); }
      if(sub){ const s = document.createElement('span'); s.className = 'ghg-rl-sub'; s.textContent = sub; el.append(s); }
    };
    let href = '';
    if(G.rl){
      const m = /\/chapter\/([^/]+)\/([^/]+)$/.exec(G.rl), o = m && RP ? RP.ops.get(m[1]) : null, c = m && RP ? RP.chs.get(m[2]) : null;
      href = G.rl;
      say('Repertoire Lab: ', o && c && c.openingId===o.id ? rpChapterPath(o, c) : 'the chapter you linked', 'Your link, saved with this group.');
      sum.textContent = 'Change or remove the link';
    } else if(!RP){
      say('Sign in to Repertoire Lab in Settings and this card links the chapter these moves are in.', '', '');
      sum.textContent = 'Link a chapter';
    } else {
      const p = gpRlPlace(G);
      if(!p){
        say(G.line || G.fen ? 'None of your Repertoire Lab lines reach ' + (G.line ? 'these moves.' : 'this position.') : 'This group has no moves to look up in Repertoire Lab.', '', '');
        sum.textContent = 'Link a chapter';
      } else {
        const c = p.chs[0];
        href = 'https://repertoirelabs.com/chapter/'+encodeURIComponent(p.o.id)+'/'+encodeURIComponent(c.id);
        const reach = !p.toks.length || !p.ply ? '' : p.all ? 'Your lines cover every move here.'
          : 'Your lines reach the position after '+rpMoveText(p.ply - 1, p.toks[p.ply - 1])+'; '+rpMoveText(p.ply, p.toks[p.ply])+' isn\u2019t in them.';
        if(p.chs.length===1) say('Repertoire Lab: ', rpChapterPath(p.o, c), reach);
        else say('Repertoire Lab: ', p.o.name+', before the chapters split',
          (reach ? reach+' ' : '')+'The position is in '+p.chs.length+' chapters; the link opens the first, '+c.short+'.');
        sum.textContent = 'Link a different chapter';
      }
    }
    open.hidden = !href;
    if(href) open.href = href; else open.removeAttribute('href');
  }
  // ---- the line card over the Games list (2026-10-31): the list narrowed to one of your chapters (c.) or lines (l.) ----
  var GH_LC = null;                                   // { key, F (the idea's note field), line, o, c, moves, color, rows }
  // "1. d4 d5 2. Nc3": moves from ply off (a set-up line starts later)
  function ghLcMovetext(moves, off){
    let out = '';
    moves.forEach((m, i)=>{ const p = off + i; if(p % 2===0) out += (out ? ' ' : '')+(p/2 + 1)+'. '+m; else out += (i===0 ? (Math.floor(p/2) + 1)+'... ' : ' ')+m; });
    return out;
  }
  function ghLcIdeaId(kind, id){ return gnOpId('repertoire lab '+kind+' '+id); }
  // the index into line's moves after which the position is in chapter c only (of the opening's chapters); -1 for none
  function ghLcSplitAt(line, o, c){
    const S = RP && RP.side[o.color];
    if(!S || !S.has) return -1;
    if(!S.idx) rpBuild(true);
    let st = line.fen ? hvStateFromFen(line.fen) : pzStartPosition();
    for(let i = 0; st && i < line.moves.length; i++){
      const mv = rpSanToMove(st, line.moves[i]);
      if(!mv) break;
      st = pzApplyMoveRaw(st, mv);
      const hs = (S.idx.get(rpKey(st)) || RP_NONE).filter(h=> h.o.id===o.id);       // by id: a reused index keeps older objects
      if(hs.length && hs.every(h=> h.c.id===c.id)) return i;
    }
    return -1;
  }
  // The line's record on its card (the user, 2026-11-06: the score shows on Openings but not once you click in). The same numbers as its
  // Openings card: the games the filters keep, whatever the Result filter says (the list narrows, the record stays), and your usual
  // score for the color. Worked out once per filter set: this reads every game of that color.
  var GH_LC_REC = null;
  function ghLcRecord(base, u, color){
    const f = Object.assign({}, GH_FILTERS, { opening:'', oq:'', result:'', ck:'', ga:'' });
    const key = JSON.stringify(f)+'|'+base.length+'|'+GH_UI.site+'|'+color;
    if(GH_LC_REC && GH_LC_REC.key===key && GH_LC_REC.rp===RP) return GH_LC_REC;
    GHO_MIX = ghMixed();
    const fs = Object.assign({}, f, { rep:'' });
    const side = ghoEntries(base.filter(g=> rpCounted(g) && ghMatch(g, u, fs)), u, true).filter(e=> e.color===color);
    const mine = side.filter(e=> ghMatch(e.g, u, f));
    GH_LC_REC = { key, rp:RP, m:ghoMetrics(mine), sideN:side.length, usual:side.length ? ghoMetrics(side).score : null };
    return GH_LC_REC;
  }
  function ghLcRecordDraw(rec, color){
    const box = document.getElementById('gh-lc-rec'), m = rec && rec.m;
    box.textContent = '';
    box.hidden = !m || !m.n;
    if(box.hidden) return;
    const word = color==='white' ? 'White' : 'Black', res = ghEl('div', 'gho-card-res'), w = ghEl('span', 'gho-card-barw');
    w.appendChild(ghoBar(m));
    if(rec.usual!=null){ const tk = ghEl('span', 'gho-tick'); tk.style.left = rec.usual+'%'; w.appendChild(tk); }
    res.appendChild(w);
    res.appendChild(ghEl('span', 'gho-card-pct', ghoPct(m.score)));
    box.appendChild(res);
    const bits = [ghoN(m.n, 'game')+(m.n < GHO_MIN ? ' (small sample)' : ''), 'W '+m.W+' \u00b7 D '+m.D+' \u00b7 L '+m.L, Math.round(100*m.n/Math.max(1, rec.sideN))+'% of your games as '+word];
    if(rec.usual!=null) bits.push('The mark: your usual '+ghoPct(rec.usual)+' as '+word);
    box.appendChild(ghEl('div', 'gh-lc-rec-d', bits.join(' \u00b7 ')));
  }
  function ghLineCard(rows, base, u){
    const box = document.getElementById('gh-lc');
    const rep = GH_FILTERS.rep || '', m = /^([cl])\.([^.]+)\.([^.]+)(?:\.([^.]+))?$/.exec(rep);
    const off = ()=>{ box.hidden = true; if(GH_LC && GH_LC.F){ clearTimeout(GH_LC.F.timer); gnFieldSave(GH_LC.F); if(getLichessToken() && gnHasPending()) gnScheduleSync(800); } GH_LC = null; };
    if(!rows || !m || !rpReady() || !RP) return off();
    const o = RP.ops.get(m[2]), c = RP.chs.get(m[3]), L = m[1]==='l' ? RP.lns.get(m[4]) : null;
    if(!o || !c || (m[1]==='l' && !L)) return off();
    // the moves: the line itself, or for a chapter the line its games follow most (else its first line), the move where
    // the chapter begins (its position is in no other chapter of the opening) in bold
    let line = L;
    if(!line){
      const n = new Map();
      rows.forEach(g=>{ const r = rpResult(g); if(r && r.lineId && r.chapterId===c.id) n.set(r.lineId, (n.get(r.lineId) || 0) + 1); });
      const best = Array.from(n.entries()).sort((a, b)=> b[1] - a[1])[0];
      line = (best && RP.lns.get(best[0])) || c.lines[0] || null;
    }
    const moves = line ? line.moves.slice(0, 40) : [], from = line ? line.off : 0, at = line ? ghLcSplitAt(line, o, c) : -1;
    const key = rep+'|'+(line ? line.id : '');
    const title = m[1]==='l' ? rpChapterPath(o, c)+' \u203a '+L.short : rpChapterPath(o, c);
    document.getElementById('gh-lc-title').textContent = title;
    ghLcRecordDraw(base ? ghLcRecord(base, u, o.color) : null, o.color);
    const mv = document.getElementById('gh-lc-moves');
    mv.textContent = '';
    if(!moves.length) mv.textContent = 'No moves in this chapter yet.';
    else ghLcMovetext(moves, from).split(/\s+/).reduce((acc, tok)=>{
      // tokens: "1." numbers and moves; the moves count up from the line's own start
      if(/^\d+\.+$/.test(tok)){ mv.appendChild(document.createTextNode((mv.childNodes.length ? ' ' : '')+tok+' ')); return acc; }
      if(acc===at){ const b = ghEl('b', 'gh-lc-split', tok); b.title = 'Where this chapter begins'; mv.appendChild(b); }
      else mv.appendChild(document.createTextNode(tok));
      mv.appendChild(document.createTextNode(' '));
      return acc + 1;
    }, 0);
    const rl = document.getElementById('gh-lc-rl');
    rl.href = 'https://repertoirelabs.com/chapter/'+encodeURIComponent(o.id)+'/'+encodeURIComponent(c.id);
    const learn = document.getElementById('gh-lc-learn'), pr = document.getElementById('gh-lc-practice');
    learn.hidden = pr.hidden = !line;
    if(line) rlLineLinks(line, learn, pr);
    // the idea: one line of yours, kept like an opening note (synced with your notes)
    if(!GH_LC || GH_LC.key!==key){
      if(GH_LC && GH_LC.F){ clearTimeout(GH_LC.F.timer); gnFieldSave(GH_LC.F); }
      const F = gnField(document.getElementById('gh-lc-idea'));
      gnFieldLoad(F, { id:ghLcIdeaId(m[1]==='l' ? 'line' : 'chapter', m[1]==='l' ? L.id : c.id), _op:gnCleanG({ opening:title.slice(0, 120), san:moves.slice(0, 24).join(' '), variant:'standard' }) });
      GH_LC = { key, F };
    }
    Object.assign(GH_LC, { line, o, c, moves, from, color:o.color, title, rows });
    // Play it out from where the line ends, once that position replays and can be played (worked out once per line)
    if(GH_LC.pxKey!==key){ GH_LC.pxKey = key; const f = line ? pxAfter(line.moves, line.moves.length, line.fen || null) : null; GH_LC.pxOk = !!f && !pxCheck(f); }
    document.getElementById('gh-lc-px').hidden = !GH_LC.pxOk;
    box.hidden = false;
  }
  (function ghLcWire(){
    const inp = document.getElementById('gh-lc-idea');
    inp.addEventListener('input', ()=>{ const F = GH_LC && GH_LC.F; if(!F) return; clearTimeout(F.timer); F.timer = setTimeout(()=> gnFieldSave(F), 600); });
    inp.addEventListener('blur', ()=>{ const F = GH_LC && GH_LC.F; if(F){ gnFieldSave(F); if(getLichessToken() && gnHasPending()) gnScheduleSync(800); } });
    inp.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); inp.blur(); } });
    // a group from the line: its moves and position, and the games listed (what you're looking at)
    document.getElementById('gh-lc-group').addEventListener('click', ()=>{
      const X = GH_LC;
      if(!X) return;
      let st = X.from ? null : pzStartPosition(), fen = '';
      if(st){ for(let i = 0; i < X.moves.length; i++){ const mv = rpSanToMove(st, X.moves[i]); if(!mv){ st = null; break; } st = pzApplyMoveRaw(st, mv); } }
      if(st) fen = pzStateToFEN(st, X.moves.length);
      const last = X.moves.length ? rpMoveText(X.from + X.moves.length - 1, X.moves[X.moves.length - 1]) : '';
      gpNewDialog({ suggest:X.title.split(' \u203a ').pop().slice(0, 60), fen, line: st ? X.moves.join(' ') : '', flip:X.color==='black', label:last, games:(X.rows || []).map(g=> g.id) });
    });
  })();
  // a Repertoire Lab chapter link for the open group: saved with the group (synced with it); empty takes it off
  document.getElementById('ghg-rl-form').addEventListener('submit', (e)=>{
    e.preventDefault();
    const G = GH_UI.group ? gpGet(GH_UI.group) : null;
    if(!G) return;
    const inp = document.getElementById('ghg-rl-in'), msg = document.getElementById('ghg-rl-msg');
    const raw = inp.value.trim(), v = gpRlLink(raw);
    msg.classList.remove('is-bad');
    if(raw && !v){ msg.textContent = 'That isn\u2019t a Repertoire Lab chapter link. Open the chapter in Repertoire Lab and copy its address (it looks like repertoirelabs.com/chapter/\u2026).'; msg.classList.add('is-bad'); return; }
    if(v===(G.rl || '')){ msg.textContent = v ? 'Saved.' : ''; return; }
    G.rl = v;
    gpSave(G);
    msg.textContent = v ? 'Saved.' : RP && gpRlPlace(G) ? 'Link removed. The card shows the chapter these moves are in.' : 'Link removed.';
    inp.dataset.g = '';
    ghRender();
  });
  function ghgOpen(id){
    ghgLeave();
    GH_UI.view = 'groups';
    GH_UI.group = id || '';
    ghSaveFilters();
    ghRender();
    ghSyncHash();
    window.scrollTo({ top:0 });
  }
  // leaving a group's page: its note is saved (and synced soon)
  function ghgLeave(){
    if(ghgF){ clearTimeout(ghgF.timer); gnFieldSave(ghgF); ghgF = null; if(getLichessToken() && gnHasPending()) gnScheduleSync(800); }
    GH_UI.group = '';
  }
  // New group (the Groups index, or a game's Groups menu with the board's position): a name, then its page
  function gpNewDialog(from){
    const ov = document.getElementById('gp-new'), name = document.getElementById('gp-new-name'), useB = document.getElementById('gp-new-board');
    ov._from = from || null;
    name.value = (from && from.suggest) || '';
    document.getElementById('gp-new-boardrow').hidden = !(from && from.fen);
    useB.checked = !!(from && from.fen);
    document.getElementById('gp-new-boardtext').textContent = from && from.label ? 'Show the position after '+from.label+' on its page' : 'Show this position on its page';
    document.getElementById('gp-new-gamerow').hidden = !(from && from.game);
    ov.classList.add('active');
    try{ name.focus({ preventScroll:true }); name.select(); }catch(e){}
  }
  function gpNewClose(){ document.getElementById('gp-new').classList.remove('active'); }
  function gpNewCreate(){
    const ov = document.getElementById('gp-new'), from = ov._from || {}, name = document.getElementById('gp-new-name');
    const v = name.value.replace(/\s+/g, ' ').trim().slice(0, 60);
    if(!v){ name.focus(); name.setAttribute('aria-invalid', 'true'); return; }
    name.removeAttribute('aria-invalid');
    const board = document.getElementById('gp-new-board').checked && from.fen;
    const G = gpNew(v, { fen: board ? from.fen : '', line: board ? from.line : '', flip:!!from.flip, game:from.game || '', games:from.games || null });
    gpNewClose();
    if(currentView!=='history') showView('history');
    ghgOpen(G.id);
  }
  (function(){
    document.getElementById('ghg-cards').addEventListener('click', (e)=>{ const b = e.target.closest('.ghg-card'); if(b) ghgOpen(b.dataset.group); });
    document.getElementById('ghg-new').addEventListener('click', ()=> gpNewDialog(null));
    document.getElementById('ghg-back').addEventListener('click', ()=> ghgOpen(''));
    const name = document.getElementById('ghg-name');
    const rename = ()=>{
      const G = GH_UI.group ? gpGet(GH_UI.group) : null, v = name.value.replace(/\s+/g, ' ').trim().slice(0, 60);
      if(!G) return;
      if(!v){ name.value = G.name; return; }
      if(v!==G.name){ G.name = v; gpSave(G); }
    };
    name.addEventListener('change', rename);
    name.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ e.preventDefault(); name.blur(); } else if(e.key==='Escape'){ const G = gpGet(GH_UI.group); if(G) name.value = G.name; name.blur(); } });
    const note = document.getElementById('ghg-note');
    note.addEventListener('input', ()=>{
      const F = ghgF;
      if(!F) return;
      clearTimeout(F.timer);
      F.timer = setTimeout(()=>{ gnFieldSave(F); gnRenderField(F); }, 600);
      if(F.undo && note.value.trim()){ F.undo = null; gnRenderField(F); }
    });
    note.addEventListener('blur', ()=>{ if(ghgF){ gnFieldSave(ghgF); gnRenderField(ghgF); } });
    document.getElementById('ghg-list').addEventListener('click', (e)=>{
      const x = e.target.closest('.ghg-out');
      if(!x) return;
      e.stopPropagation();
      const G = gpGet(GH_UI.group);
      if(!G) return;
      G.inc = G.inc.filter(y=> y!==x.dataset.gid);
      gpSave(G);
      ghRender();
    }, true);
    document.getElementById('ghg-delete').addEventListener('click', ()=>{
      const G = gpGet(GH_UI.group);
      if(!G || !window.confirm('Delete the group \u201c'+G.name+'\u201d and its north star? Your games stay as they are.')) return;
      if(ghgF){ clearTimeout(ghgF.timer); ghgF = null; }
      gnSetNote('gq-'+G.hex, '', null);
      gnSetNote(G.id, '', null);
      ghgOpen('');
    });
    const ov = document.getElementById('gp-new');
    document.getElementById('gp-new-ok').addEventListener('click', gpNewCreate);
    document.getElementById('gp-new-cancel').addEventListener('click', gpNewClose);
    document.getElementById('gp-new-close').addEventListener('click', gpNewClose);
    ov.addEventListener('click', (e)=>{ if(e.target===ov) gpNewClose(); });
    ov.addEventListener('keydown', (e)=>{
      e.stopPropagation();
      if(e.key==='Escape'){ e.preventDefault(); gpNewClose(); }
      else if(e.key==='Enter' && e.target.id==='gp-new-name'){ e.preventDefault(); gpNewCreate(); }
    });
  })();

