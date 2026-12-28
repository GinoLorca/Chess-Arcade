  /* ---- Sync with private Lichess studies ----
     One request at a time (Lichess asks API clients to). Each sync: send
     queued chapter deletions, read every "Chess Arcade \u00b7 ..." study,
     reconcile -- chapters gone from a study were removed on another device,
     chapters not known here were added on one -- fill in puzzles another
     device saved, then add this device's new ones as chapters. Metadata
     rides in each chapter's opening comment, since Lichess keeps only
     standard PGN tags. */
  let spSyncTimer = 0, spSyncRunning = false, spSyncAgain = false;
  let spSyncState = { status:'idle', detail:'' };
  function spScheduleSync(ms){
    clearTimeout(spSyncTimer);
    spSyncTimer = setTimeout(()=> spSync(), Math.max(ms==null ? 2000 : ms, spBackoffUntil - Date.now()));
  }
  function spTokenChanged(){
    liTokenDrop();
    if(pdbReady) pdbTokenChanged();         // the Puzzle Dashboard's kept numbers wait until the new token's account is known
    GH_STATE.username = null;
    // Loaded games stay while the new token's account is checked (the same
    // account keeps them all); another account's are cleared then, by
    // ghVerifyAccount. Notes are kept and re-filed by the notes sync.
    if(!getLichessToken()) ghReset();
    if(currentView==='history') ghShown();
    gnTokenChanged();
    hrsTokenChanged();
    qsTokenChanged();
    trsTokenChanged();          // (stage 3) Train it's sync (SPEC 10)
    dzTokenChanged();
    spSetSync(getLichessToken() ? 'idle' : 'off');
    if(getLichessToken()) spScheduleSync(800);
  }
  function spSetSync(status, detail){ spSyncState = { status, detail:detail||'' }; spRenderSync(); }
  function spRenderSync(){
    const t = document.getElementById('saved-sync-text'), box = document.getElementById('saved-sync');
    if(!t || !box) return;
    const st = getLichessToken() ? spSyncState.status : 'off';
    let msg;
    if(st==='off') msg = 'Saved on this device. Connect Lichess in Settings to keep them on all your devices.';
    else if(st==='scope') msg = 'Saved on this device. To sync, make a new Lichess token that also has study:read and study:write, and paste it in Settings.';
    else if(st==='busy') msg = 'Syncing with Lichess\u2026';
    else if(st==='error') msg = 'Couldn\u2019t sync with Lichess'+(spSyncState.detail ? ' ('+spSyncState.detail+')' : '')+'. Everything is saved on this device; it\u2019ll try again.';
    else if(SP.sync.lastSync) msg = 'Synced with Lichess '+relTime(SP.sync.lastSync)+', in private studies named \u201cChess Arcade \u00b7 \u2026\u201d.';
    else msg = 'Saved on this device.';
    t.textContent = msg;
    box.dataset.state = st;
    document.getElementById('saved-sync-now').style.display = st==='off' || st==='busy' ? 'none' : '';
    spWarn(st==='scope' ? msg : '');
  }
  // the Saved Puzzles screen says it only when it needs you (the routine line and Sync now are in Settings: Puzzles)
  function spWarn(msg){
    const w = document.getElementById('saved-warn'), wt = document.getElementById('saved-warn-text');
    if(!w || !wt) return;
    w.style.display = msg ? '' : 'none';
    if(msg && wt.textContent!==msg) wt.textContent = msg;
  }
  async function spApi(path, opts){
    const token = getLichessToken();
    const o = Object.assign({ cache:'no-store' }, opts || {});
    const auth = o.auth !== false;
    delete o.auth;
    o.headers = Object.assign({}, o.headers || {});
    if(auth && token) o.headers.Authorization = 'Bearer '+token;
    const ctrl = typeof AbortController==='function' ? new AbortController() : null;
    if(ctrl) o.signal = ctrl.signal;
    const killer = ctrl ? setTimeout(()=> ctrl.abort(), 20000) : null;
    try{
      let res;
      try{ res = await fetch('https://lichess.org'+path, o); }
      catch(e){
        const err = new Error(ctrl && ctrl.signal.aborted ? 'Lichess didn\u2019t answer in time' : 'no connection');
        err.cause = e;
        throw err;
      }
      if(res.status===429){ const err = new Error('Lichess asked to slow down'); err.status = 429; throw err; }
      return res;
    } finally { clearTimeout(killer); }
  }
  // A personal token's scopes are fixed when it's made, so check them once:
  // without study access, saving stays on this device and says why.
  async function spStudyAccess(){
    if(!getLichessToken()) return 'off';
    const info = await liTokenInfo();       // the one check Challenges shares (liTokenInfo, the CHALLENGES block)
    if(!info) return 'off';
    if(info.bad) throw new Error('Lichess doesn\u2019t recognize that token');
    return info.scopes.has('study:read') && info.scopes.has('study:write') ? 'ok' : 'scope';
  }
  function spParseStudyName(name){
    if(typeof name!=='string' || name.indexOf(SP_STUDY_PREFIX)!==0) return null;
    let rest = name.slice(SP_STUDY_PREFIX.length).trim(), part = 1;
    if(/^(?:game notes|larry suggestions|larry history)(?: \(\d+\))?$/i.test(rest)) return null;   // Game History's notes study and Larry's two: never a collection
    const m = rest.match(/^(.*?) \((\d+)\)$/);
    if(m){ rest = m[1].trim(); part = Number(m[2]) || 1; }
    return rest ? { name:spCleanName(rest), part } : null;
  }
  function spStudyName(cname, part){ return (SP_STUDY_PREFIX + cname + (part > 1 ? ' ('+part+')' : '')).slice(0, 100); }
  function spParseExport(text){
    const out = [];
    String(text||'').trim().split(/\n\n(?=\[)/).forEach(game=>{
      const tags = {};
      game.replace(/^\[(\w+) "((?:[^"\\]|\\.)*)"\][ \t]*$/gm, (m, k, v)=>{ tags[k] = v.replace(/\\(.)/g, '$1'); return m; });
      const url = (tags.ChapterURL||'').match(/\/study\/(\w{8})\/(\w{8})/);
      const site = (tags.Site||'').match(/\/training\/(\w{5})\b/);
      const body = game.replace(/^\[.*\][ \t]*$/gm, '');
      const cm = body.match(/\{\s*arcade\s+([^}]*)\}/);
      const meta = {};
      if(cm) cm[1].trim().split(/\s+/).forEach(kv=>{ const i = kv.indexOf('='); if(i>0) meta[kv.slice(0,i)] = kv.slice(i+1); });
      const pid = site ? site[1] : (/^\w{5}$/.test(meta.id||'') ? meta.id : null);
      // the solution as written, kept for filing a puzzle not yet filled in
      const after = cm ? body.slice(body.indexOf(cm[0]) + cm[0].length) : body;
      const san = after.replace(/\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').replace(/\s*\*\s*$/, '').trim();
      if(url) out.push({ studyId:url[1], chapterId:url[2], pid, tags, meta, san, body });   // body: Game notes reads its own comment
    });
    return out;
  }
  function spTagVal(v){ return String(v==null ? '' : v).replace(/["\\\r\n\]]/g, '').slice(0, 200); }
  function spChapterName(p){ return p.id+' \u00b7 '+p.rating+' \u00b7 '+(p.solver==='b' ? 'Black' : 'White')+' to move'; }
  function spSolutionSan(p){
    try{
      let state = pzReplayPGNWithStates(p.tokens).state, ply = p.tokens.length;
      const parts = [];
      p.solution.forEach((uci, i)=>{
        const before = state;
        const { next, move } = pzApplyUCI(state, uci);
        const san = pzMoveToSAN(before, move, next);
        const num = Math.floor(ply/2)+1;
        parts.push(before.turn==='w' ? num+'. '+san : (i===0 ? num+'... ' : '')+san);
        state = next; ply++;
      });
      return parts.join(' ');
    }catch(e){ return ''; }
  }
  function spChapterPgn(p, cname){
    const t = [];
    const tag = (k, v)=>{ if(v!=null && v!=='') t.push('['+k+' "'+spTagVal(v)+'"]'); };
    tag('Event', cname);
    tag('Site', 'https://lichess.org/training/'+p.id);
    if(p.gameId) tag('GameId', p.gameId);
    const w = p.players.find(x=> x.color==='white'), b = p.players.find(x=> x.color==='black');
    if(w){ tag('White', w.name); if(w.rating!=null) tag('WhiteElo', w.rating); }
    if(b){ tag('Black', b.name); if(b.rating!=null) tag('BlackElo', b.rating); }
    tag('Result', '*');
    tag('ChapterName', spChapterName(p));
    tag('FEN', p.fen);
    tag('SetUp', '1');
    const meta = 'arcade id='+p.id+' rating='+Math.round(p.rating)+' themes='+(p.themes.join(',') || '-')
      +' saved='+Math.round(p.savedAt)+' first='+(p.firstTry || '-')+' edited='+Math.round(p.editedAt||0)+(p.note ? ' note='+encodeURIComponent(p.note) : '');
    return t.join('\n')+'\n\n{ '+meta+' } '+(p.tokens.length ? spSolutionSan(p) : (p.san || ''))+' *';
  }
  function spStubFromChapter(ch, cid){
    const t = ch.tags, m = ch.meta;
    const players = [];
    if(t.White) players.push({ name:t.White, rating:t.WhiteElo, color:'white' });
    if(t.Black) players.push({ name:t.Black, rating:t.BlackElo, color:'black' });
    let note = '';
    try{ note = m.note ? decodeURIComponent(m.note) : ''; }catch(e){ note = ''; }
    return spCleanPuzzle({ id:ch.pid, rating:Number(m.rating)||0, themes: m.themes && m.themes!=='-' ? m.themes.split(',') : [],
      tokens:[], solution:[], gameId:t.GameId||'', players, fen:t.FEN||'', savedAt:Number(m.saved)||Date.now(), note,
      firstTry:m.first, practice:{}, collections: cid===SP_UNSORTED ? [] : [cid], links:{}, editedAt:Number(m.edited)||0, pushedAt:Number(m.edited)||0,
      san:ch.san || '' });
  }
  function spFill(it){
    if(!it || !it.puzzle || !it.game) return false;
    const p = SP.puzzles[String(it.puzzle.id)];
    if(!p) return false;
    const ip = Number(it.puzzle.initialPly);
    const tokens = String(it.game.pgn||'').trim().split(/\s+/).filter(Boolean).slice(0, ip+1);
    if(!tokens.length || !Array.isArray(it.puzzle.solution) || !it.puzzle.solution.length) return false;
    let state;
    try{ state = pzReplayPGNWithStates(tokens).state; }catch(e){ return false; }
    p.tokens = tokens.map(String);
    p.solution = it.puzzle.solution.map(String);
    p.fillTriedAt = 0;
    if(!p.fen) p.fen = pzStateToFEN(state, tokens.length);
    p.solver = state.turn;
    if(!p.themes.length && Array.isArray(it.puzzle.themes)) p.themes = it.puzzle.themes.map(String).slice(0, 24);
    p.plays = Number(it.puzzle.plays)||p.plays;
    if(/^\w{8}$/.test(String(it.game.id||''))) p.gameId = String(it.game.id);
    p.gamePerf = String((it.game.perf && it.game.perf.name) || p.gamePerf).slice(0, 20);
    p.gameClock = String(it.game.clock || p.gameClock).slice(0, 12);
    if(Array.isArray(it.game.players) && it.game.players.length===2) p.players = spCleanPlayers(it.game.players);
    if(!p.rating) p.rating = Number(it.puzzle.rating)||0;
    return true;
  }
  // By id, without the token: these endpoints are public, and /many refuses
  // a personal token outright.
  async function spHydrateOne(id){
    try{
      const res = await spApi('/api/puzzle/'+id, { auth:false });
      if(!res.ok) return false;
      return spFill(await res.json());
    }catch(e){ return false; }
  }
  // Fills in puzzles another device saved. One Lichess can't serve (removed,
  // or the puzzle API is down) is tried again after six hours, not every
  // sync; a 429 here just stops filling in for this sync.
  async function spHydrate(){
    const now = Date.now();
    const need = Object.values(SP.puzzles).filter(p=> !p.tokens.length && now - (p.fillTriedAt||0) > 6*3600e3).map(p=> p.id);
    for(let i=0; i<need.length; i+=50){
      const ids = need.slice(i, i+50);
      const got = new Set();
      try{
        const res = await spApi('/api/puzzle/many?ids='+ids.join(','), { auth:false });
        if(res.ok){ const d = await res.json(); ((d && d.puzzles) || []).forEach(it=>{ if(spFill(it)) got.add(String(it.puzzle.id)); }); }
      }catch(e){ if(e && e.status===429) return; }
      for(const id of ids){
        if(got.has(id)) continue;
        if(!(await spHydrateOne(id)) && SP.puzzles[id]) SP.puzzles[id].fillTriedAt = Date.now();
      }
    }
  }
  async function spRunDeletes(){
    const uniq = new Map();
    SP.sync.deletes.forEach(d=> uniq.set(d.s+'/'+d.c, d));
    SP.sync.deletes = Array.from(uniq.values());
    const list = SP.sync.deletes.slice();
    for(const d of list){
      const keep = d.pid && SP.puzzles[d.pid];
      if(keep && !Object.keys(keep.links).length) continue;   // waits until it's filed in its new place
      const res = await spApi('/api/study/'+d.s+'/'+d.c, { method:'DELETE' });
      if(res.ok || res.status===404){
        SP.sync.deletes = SP.sync.deletes.filter(x=> !(x.s===d.s && x.c===d.c));
        Object.values(SP.collections).forEach(c=> c.studies.forEach(st=>{ if(st.id===d.s && st.count>0) st.count--; }));
      } else if(res.status===401 || res.status===403){
        throw new Error('Lichess refused a change ('+res.status+')');
      }
    }
    spPersist();
  }
  async function spCreateStudy(name){
    const body = new URLSearchParams({ name, visibility:'private', computer:'everyone', explorer:'everyone',
      cloneable:'owner', shareable:'owner', chat:'nobody' });
    const res = await spApi('/api/study', { method:'POST', body });
    if(!res.ok) throw new Error('couldn\u2019t create a study ('+res.status+')');
    const data = await res.json();
    if(!data || !/^\w{8}$/.test(String(data.id||''))) throw new Error('no study id came back');
    return data.id;
  }
  async function spImport(studyId, puzzles, cname, initial){
    // conceal: on lichess.org the moves stay hidden until played through.
    const body = new URLSearchParams({ pgn:puzzles.map(p=> spChapterPgn(p, cname)).join('\n\n'), mode:'conceal' });
    if(initial) body.set('initial', 'true');    // drops the empty chapter a new study starts with
    const res = await spApi('/api/study/'+studyId+'/import-pgn', { method:'POST', body });
    if(!res.ok) throw new Error('couldn\u2019t add to a study ('+res.status+')');
    const data = await res.json();
    const got = {};
    ((data && data.chapters) || []).forEach(ch=>{
      const m = String(ch.name||'').match(/^(\w{5}) /);
      if(m && /^\w{8}$/.test(String(ch.id||''))) got[m[1]] = ch.id;
    });
    return got;
  }
  function spReconcile(remoteAll, listed){
    const remote = remoteAll.filter(s=> !s.retiredTo), retiredRemote = remoteAll.filter(s=> s.retiredTo);
    // collections <-> studies: a study already linked keeps its collection;
    // a new one joins the collection of the same name, or makes one.
    const studyCol = {};
    Object.values(SP.collections).forEach(c=> c.studies.forEach(st=> studyCol[st.id] = c.id));
    remote.forEach(s=>{
      let cid = studyCol[s.id];
      if(!cid && s.chapters.length){
        cid = spCreateCollection(s.name);
        const c = cid && SP.collections[cid];
        if(!c) return;
        c.studies.push({ id:s.id, part:s.part, count:s.total });
        studyCol[s.id] = cid;
      }
      s.cid = cid || null;
    });
    remote.forEach(s=>{
      const c = s.cid && SP.collections[s.cid];
      const st = c && c.studies.find(x=> x.id===s.id);
      if(st) st.count = s.total;
    });
    // what each study holds now; a study of ours that's gone holds nothing
    const seen = {};
    remoteAll.forEach(s=>{ seen[s.id] = new Set(s.chapters.map(ch=> ch.chapterId)); });
    Object.values(SP.collections).forEach(c=> c.studies.forEach(st=>{ if(!listed.has(st.id)) seen[st.id] = new Set(); }));   // deleted on lichess.org
    const pendingDel = new Set(SP.sync.deletes.map(d=> d.c));
    const lostCols = new Set(), lostPids = new Set();
    // a) chapters gone from a study we just read: removed on another device
    Object.values(SP.puzzles).forEach(p=>{
      Object.keys(p.links).forEach(cid=>{
        const l = p.links[cid];
        if(seen[l.s] && !seen[l.s].has(l.c)){
          delete p.links[cid];
          p.collections = p.collections.filter(x=> x!==cid);
          lostCols.add(cid); lostPids.add(p.id);
        }
      });
    });
    // b) chapters this device doesn't know: saved or filed on another device
    remote.forEach(s=>{
      const cid = s.cid;
      if(!cid || !SP.collections[cid]) return;
      s.chapters.forEach(ch=>{
        if(!ch.pid || pendingDel.has(ch.chapterId)) return;
        let p = SP.puzzles[ch.pid];
        if(!p){
          if(SP.sync.deletedPids[ch.pid]){ SP.sync.deletes.push({ s:s.id, c:ch.chapterId }); return; }
          p = spStubFromChapter(ch, cid);
          if(!p) return;
          SP.puzzles[p.id] = p;
        }
        // a newer note / first-try result from another device
        const re = Number(ch.meta.edited)||0;
        if(re > (p.editedAt||0)){
          let n = p.note; try{ n = ch.meta.note ? decodeURIComponent(ch.meta.note) : ''; }catch(e){}
          p.note = String(n).slice(0, 300);
          if(ch.meta.first==='solved' || ch.meta.first==='missed') p.firstTry = ch.meta.first;
          p.editedAt = re; p.pushedAt = Math.max(p.pushedAt||0, re);
        }
        const link = p.links[cid];
        if(link && link.c!==ch.chapterId && seen[link.s] && seen[link.s].has(link.c)){
          // the same puzzle filed twice: every device keeps the same copy (lowest chapter id)
          if(ch.chapterId < link.c){ SP.sync.deletes.push({ s:link.s, c:link.c, pid:p.id }); p.links[cid] = { s:s.id, c:ch.chapterId }; }
          else SP.sync.deletes.push({ s:s.id, c:ch.chapterId, pid:p.id });
          return;
        }
        if(spDesired(p).includes(cid)){ p.links[cid] = { s:s.id, c:ch.chapterId }; return; }
        // Filed differently here. Only a change made on this device deletes a
        // chapter, so this copy is linked, never deleted: another device may be
        // moving the puzzle right now.
        if(cid!==SP_UNSORTED && !p.collections.includes(cid)) p.collections.push(cid);
        p.links[cid] = { s:s.id, c:ch.chapterId };
      });
    });
    // b2) a study this device renamed or deleted that another device (which
    //     hadn't heard yet) filed a puzzle into: move it to where that went
    retiredRemote.forEach(s=>{
      const to = SP.collections[s.retiredTo] ? s.retiredTo : SP_UNSORTED;
      s.chapters.forEach(ch=>{
        if(!ch.pid || pendingDel.has(ch.chapterId)) return;
        let p = SP.puzzles[ch.pid];
        if(!p){
          if(SP.sync.deletedPids[ch.pid]){ SP.sync.deletes.push({ s:s.id, c:ch.chapterId }); return; }
          p = spStubFromChapter(ch, to); if(!p) return; SP.puzzles[p.id] = p;
        }
        if(to!==SP_UNSORTED && !p.collections.includes(to)) p.collections.push(to);
        SP.sync.deletes.push({ s:s.id, c:ch.chapterId, pid:p.id });
      });
    });
    // c) every chapter of a puzzle gone, nothing pending here: deleted elsewhere
    const remotePids = new Set();
    remoteAll.forEach(s=> s.chapters.forEach(ch=> remotePids.add(ch.pid)));
    lostPids.forEach(pid=>{
      const p = SP.puzzles[pid];
      // Deleted only if no study holds it any more: a copy still there means
      // it was moved or taken out of a collection, not deleted.
      if(p && !Object.keys(p.links).length && !p.collections.length && !remotePids.has(pid)) delete SP.puzzles[pid];
    });
    // d) a collection emptied from another device, with nothing in it here, goes too
    Object.values(SP.collections).forEach(c=>{
      c.studies = c.studies.filter(st=> listed.has(st.id));
      if(c.id===SP_UNSORTED || !lostCols.has(c.id)) return;
      const remoteHas = remote.some(s=> s.cid===c.id && s.chapters.length);
      const localHas = Object.values(SP.puzzles).some(p=> p.collections.includes(c.id));
      // Not retired: if a puzzle is filed into it again from another
      // device, the study comes back here as the collection.
      if(!remoteHas && !localHas) delete SP.collections[c.id];
    });
    // tombstones for deleted puzzles can go once no study holds them
    Object.keys(SP.sync.deletedPids).forEach(pid=>{ if(!remotePids.has(pid)) delete SP.sync.deletedPids[pid]; });
  }
  async function spPush(){
    const byCol = {};
    Object.values(SP.puzzles).forEach(p=>{
      if(!p.fen || !(p.tokens.length || p.san)) return;      // nothing to write a chapter from
      spDesired(p).forEach(cid=>{ if(!p.links[cid] && SP.collections[cid]) (byCol[cid] = byCol[cid] || []).push(p); });
    });
    for(const cid of Object.keys(byCol)){
      const c = SP.collections[cid];
      let list = byCol[cid];
      while(list.length){
        let st = c.studies.filter(x=> x.count < SP_MAX_CHAPTERS && !SP.sync.retired[x.id]).sort((a,b)=> a.part-b.part)[0];
        let initial = false;
        if(!st){
          const part = c.studies.reduce((m, x)=> Math.max(m, x.part), 0) + 1;
          const id = await spCreateStudy(spStudyName(c.name, part));
          st = { id, part, count:1 };
          c.studies.push(st);
          initial = true;
          spPersist();
        }
        const room = SP_MAX_CHAPTERS - (initial ? 0 : st.count);
        const batch = list.slice(0, Math.max(1, Math.min(room, 20)));
        const got = await spImport(st.id, batch, c.name, initial);
        if(initial) st.count = 0;
        let added = 0;
        batch.forEach(p=>{ if(got[p.id]){ p.links[cid] = { s:st.id, c:got[p.id] }; st.count++; added++; } });
        spPersist();
        if(!added){
          // Lichess took none of them (the study may be full): next part.
          st.count = SP_MAX_CHAPTERS;
          if(c.studies.length > 50) throw new Error('Lichess didn\u2019t take the puzzles');
          continue;
        }
        list = list.slice(batch.length);
      }
    }
    // notes / first-try results changed since their chapters were written
    for(const p of Object.values(SP.puzzles)){
      if(!p.tokens.length || !p.fen || !((p.editedAt||0) > (p.pushedAt||0))) continue;
      for(const cid of Object.keys(p.links)){
        const l = p.links[cid], c = SP.collections[cid];
        const res = await spApi('/api/study/'+l.s+'/'+l.c+'/moves', { method:'POST', body:new URLSearchParams({ pgn: spChapterPgn(p, c ? c.name : 'Unsorted') }) });
        if(!res.ok && res.status!==404) throw new Error('couldn\u2019t update a saved puzzle ('+res.status+')');
      }
      p.pushedAt = p.editedAt;
      spPersist();
    }
  }
  async function spSync(){
    clearTimeout(spSyncTimer);
    if(spSyncRunning){ spSyncAgain = true; return; }
    if(gnSyncRunning || ghFetching || hrsReq()){ spScheduleSync(1500); return; }   // Game notes / Game History / the reviews: one request at a time
    if(Date.now() < spBackoffUntil){ spScheduleSync(0); return; }
    if(!getLichessToken()){ spSetSync('off'); return; }
    spSyncRunning = true;
    spSetSync('busy');
    try{
      const access = await spStudyAccess();
      if(access!=='ok'){ spSetSync(access); return; }
      const user = await ghEnsureUsername();
      if(!user) throw new Error('couldn\u2019t read your Lichess account');
      const uid = String(user).toLowerCase();
      if(SP.sync.user && SP.sync.user!==uid){
        // Another Lichess account: its studies aren't this library's. Keep
        // every puzzle and file it afresh there, instead of reading the old
        // account's studies as deleted.
        Object.values(SP.collections).forEach(c=> c.studies = []);
        Object.values(SP.puzzles).forEach(p=> p.links = {});
        SP.sync.deletes = []; SP.sync.retired = {}; SP.sync.deletedPids = {};
      }
      SP.sync.user = uid;
      const listRes = await spApi('/api/study/by/'+encodeURIComponent(user), { headers:{ Accept:'application/x-ndjson' } });
      if(!listRes.ok) throw new Error('couldn\u2019t list your studies ('+listRes.status+')');
      const studies = (await listRes.text()).split('\n').map(l=> l.trim()).filter(Boolean)
        .map(l=>{ try{ return JSON.parse(l); }catch(e){ return null; } }).filter(x=> x && /^\w{8}$/.test(String(x.id||'')));
      dzList(uid, studies);
      // Every study of ours that exists; one we couldn't read this time is
      // left as it was (nothing in it counts as removed).
      const listed = new Set(studies.map(x=> x.id));
      // A linked study missing from the list counts as deleted only when
      // Lichess says so for that study (HEAD needs no permission).
      for(const c of Object.values(SP.collections)) for(const st of c.studies){
        if(listed.has(st.id)) continue;
        const h = await spApi('/api/study/'+st.id+'.pgn', { method:'HEAD', auth:false });
        if(h.status!==404) listed.add(st.id);
      }
      const remote = [];
      for(const st of studies){
        const pn = spParseStudyName(st.name);
        if(!pn) continue;
        const ret = SP.sync.retired[st.id];
        if(ret && ret.emptySince && Date.now() - ret.emptySince > 30*86400e3) continue;
        const res = await spApi('/api/study/'+st.id+'.pgn?clocks=false&comments=true&variations=false&orientation=true');
        if(!res.ok) continue;
        const chapters = spParseExport(await res.text());
        if(ret){ if(chapters.some(ch=> ch.pid)) ret.emptySince = 0; else if(!ret.emptySince) ret.emptySince = Date.now(); }
        remote.push({ id:st.id, name:pn.name, part:pn.part, total:chapters.length, chapters:chapters.filter(ch=> ch.pid), retiredTo: ret ? ((ret && ret.to) || SP_UNSORTED) : null });
      }
      spReconcile(remote, listed);
      spPersist();
      await spHydrate();
      spPersist();
      // New chapters first, deletions after: a puzzle being moved or renamed
      // is never missing from every study, so another device mid-sync can't
      // take it for deleted.
      await spPush();
      await spRunDeletes();
      SP.sync.lastSync = Date.now();
      spPersist();
      spSetSync('ok');
    }catch(err){
      if(err && err.status===429) spBackoffUntil = Date.now() + 65000;
      spSetSync('error', (err && err.message) || '');
      spScheduleSync(err && err.status===429 ? 65000 : 90000);
    }finally{
      spSyncRunning = false;
      // Another tab saved while this sync ran: fold its copy in, then sync it.
      if(spOtherTabValue!=null){ const v = spOtherTabValue; spOtherTabValue = null; spMergeFrom(v); spPersist(); spSyncAgain = true; }
      spPassiveRender = true;
      try{ spAfterChange(false); } finally { spPassiveRender = false; }
      if(spSyncAgain){ spSyncAgain = false; spScheduleSync(1500); }
    }
  }
  // Another tab of the app saved: take its copy (unless a sync is mid-way).
  window.addEventListener('storage', e=>{
    if(e.key!==SAVED_KEY) return;
    if(spSyncRunning){ spOtherTabValue = e.newValue; return; }
    SP = spLoad(); spAfterChange(false);
  });
  // Another tab's copy, merged into this one: puzzles and collections this
  // tab doesn't have (unless deleted here), and newer notes.
  function spMergeFrom(raw){
    const o = spLoad(raw || 'null');
    Object.values(o.collections).forEach(c=>{ if(!SP.collections[c.id]) SP.collections[c.id] = c; });
    Object.values(o.puzzles).forEach(op=>{
      const p = SP.puzzles[op.id];
      if(!p){ if(!SP.sync.deletedPids[op.id]) SP.puzzles[op.id] = op; return; }
      if((op.editedAt||0) > (p.editedAt||0)){ p.note = op.note; p.firstTry = op.firstTry || p.firstTry; p.editedAt = op.editedAt; }
      op.collections.forEach(cid=>{ if(SP.collections[cid] && !p.collections.includes(cid)) p.collections.push(cid); });
    });
  }
  // First sync a few seconds after the app opens, once everything is up.
  spRenderSync();
  if(getLichessToken()) setTimeout(()=> spSync(), 5000);

