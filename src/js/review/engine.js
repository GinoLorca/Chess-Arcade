  // ---- engine: a faithful port of Repertoire Lab's lib/engine.js ----
  // One Stockfish 16 worker for the whole screen (the live lines and the
  // game review share it; the review pauses the live search), created only
  // while the review is open and needed, terminated on leaving.
  const hve = {
    state:'off', multiPV:3, worker:null, ready:null, currentFen:null, pendingFen:null, pendingDepth:null,
    searching:false, owner:'live', loadStart:0, kind:'', limited:false, _pxCb:null, _thinkSeq:0, _mk:null,
    _ls:new Set(), _ss:new Set(), _done:new Set(), _readyRes:null, _readyWait:[], _bestWait:[], _stopSent:false, _uciok:false, _t1:0, _t2:0, _stopT:0,
    onInfo(cb){ this._ls.add(cb); return ()=> this._ls.delete(cb); },
    onState(cb){ this._ss.add(cb); return ()=> this._ss.delete(cb); },
    onDone(cb){ this._done.add(cb); return ()=> this._done.delete(cb); },
    send(cmd){ if(this.worker && String(cmd).slice(0, 3)==='go ') hraNudge(); if(this.worker) try{ this.worker.postMessage(cmd); }catch(e){} },
    async analyze(fen, o){
      const w = this.worker;
      if(!w) return;
      await this.ready;
      if(this.worker!==w || this.state!=='ready') return;
      this.pendingFen = fen;
      this.pendingDepth = o && o.depth;
      if(this.searching) hveSendStop();
      else hveStartNext();
    },
    stop(){
      this.pendingFen = null;
      if(this.searching) hveSendStop();
    },
    // Play it out (px*): one move from Stockfish at a set strength (UCI_LimitStrength + UCI_Elo), handed to
    // cb(fen, uci). Not an analysis: its lines go to no listener, and the next analysis puts full strength back first.
    // o: { elo, ms, fresh }: fresh (Win it again only, spec 12.2) sends ucinewgame first, so the judge's full-strength
    // hash never helps the limited engine pick its move; plain Play it out never passes it.
    async think(fen, o, cb){
      const w = this.worker, my = ++this._thinkSeq;
      if(!w) return false;
      await this.ready;
      // only the newest request goes on (Take back / Start again pressed while it loads or thinks)
      if(this.worker!==w || this.state!=='ready' || my!==this._thinkSeq) return false;
      this.pendingFen = null;
      for(let k = 0; k < 5 && this.searching && this.worker===w && my===this._thinkSeq; k++){
        hveSendStop();
        await new Promise(res=>{ const t = setTimeout(res, 1000); this._bestWait.push(()=>{ clearTimeout(t); res(); }); });
      }
      if(this.worker!==w || this.searching || this.state!=='ready' || my!==this._thinkSeq) return false;
      this.pendingFen = null;
      this.send('setoption name MultiPV value 1');
      this.send('setoption name UCI_LimitStrength value true');
      this.send('setoption name UCI_Elo value '+o.elo);
      if(o.fresh) this.send('ucinewgame');
      this.limited = true;
      this.kind = 'px'; this._pxCb = cb;
      this.currentFen = fen; this.searching = true; this._stopSent = false;
      this.send('position fen '+fen);
      this.send('go movetime '+o.ms);
      return true;
    },
    // Opening checks (oj*): one position's score, full strength, one line, a fixed number of nodes from a fresh
    // hash (the same answer on every device), handed to cb(fen, bestmove, info). Its lines go to no listener.
    async check(fen, nodes, cb){
      const w = this.worker, my = ++this._thinkSeq;
      if(!w) return false;
      await this.ready;
      if(this.worker!==w || this.state!=='ready' || my!==this._thinkSeq) return false;
      this.pendingFen = null;
      for(let k = 0; k < 5 && this.searching && this.worker===w && my===this._thinkSeq; k++){
        hveSendStop();
        await new Promise(res=>{ const t = setTimeout(res, 1000); this._bestWait.push(()=>{ clearTimeout(t); res(); }); });
      }
      if(this.worker!==w || this.searching || this.state!=='ready' || my!==this._thinkSeq) return false;
      this.pendingFen = null;
      this.send('setoption name UCI_LimitStrength value false');
      this.send('setoption name MultiPV value 1');
      this.limited = true;                 // the next analysis puts its three lines back
      this.send('ucinewgame');
      this.kind = 'ck'; this._pxCb = cb; this._ck = null;
      this.currentFen = fen; this.searching = true; this._stopSent = false;
      this.send('position fen '+fen);
      this.send('go nodes '+nodes);
      return true;
    },
    // Puzzles from your games (gz*, spec 8.1): one position at full strength, the k best lines (MultiPV k), a fixed number
    // of nodes, from a fresh hash when o.fresh (the same answer on every device, in any order, after any stop). Its lines go
    // to its own collector (kind 'mk'), never to a listener or a _done listener. The promise settles exactly once, on every
    // ending: { lines:[{ score (White's side), ucis, depth }], nodes, ms } on a natural bestmove (the deepest depth with all
    // k exact lines, or every legal move when fewer; bound lines skipped; lines:[] when no depth has them all); null when
    // stopped (a newer think/check/multi, stop(), pxCancel), when the worker goes (quit, a failure), when a newer request
    // wins before it starts, or when o.live() says it's no longer wanted. A terminal position is never sent: null.
    // o.mv (Same mistake again): that one move's score, the best play after it (UCI's searchmoves); several moves (Find the plan,
    // with k 2: the engine's move and yours) give one line each, searched together from the same position
    async multi(fen, o){
      o = o || {};
      const w = this.worker, my = ++this._thinkSeq;
      const gone = ()=> this.worker!==w || this.state!=='ready' || my!==this._thinkSeq || !!(o.live && !o.live());
      if(!w) return null;
      let legal = 0;
      try{ legal = pzAllLegalMoves(hvStateFromFen(fen)).length; }catch(e){ legal = 0; }
      if(!legal) return null;                // mated or stalemated: scored off the board (a mated root answers bestmove (none))
      await this.ready;
      if(gone()) return null;
      this.pendingFen = null;
      for(let i = 0; i < 5 && this.searching && !gone(); i++){
        hveSendStop();
        await new Promise(res=>{ const t = setTimeout(res, 1000); this._bestWait.push(()=>{ clearTimeout(t); res(); }); });
      }
      if(this.searching || gone()) return null;
      const k = Math.max(1, Math.min(10, Math.floor(Number(o.k) || 1)));          // (up to 10: See it coming's ten best, 2026-12-25; the others ask for 5 at most)
      let done = false, settle = null;
      const out = new Promise(res=> settle = res);
      const M = { k, want: o.mv ? Math.min(k, String(o.mv).trim().split(/\s+/).length) : Math.min(k, legal), d:[], nodes:0, ms:0, end(v){ if(done) return; done = true; settle(v); } };      // (o.mv: one move, or several (Find the plan: the engine's and yours), one line each)
      this.pendingFen = null;
      this.send('setoption name UCI_LimitStrength value false');
      this.send('setoption name MultiPV value '+k);
      this.limited = true;                   // the next analysis puts its three lines back
      if(o.fresh) this.send('ucinewgame');
      this.kind = 'mk'; this._mk = M; this._pxCb = null; this._ck = null;
      this.currentFen = fen; this.searching = true; this._stopSent = false;
      this.send('position fen '+fen);
      this.send('go nodes '+Math.max(1, Math.floor(Number(o.nodes) || 20000))+(o.mv ? ' searchmoves '+o.mv : ''));
      return out;
    },
    // A fresh hash, like Repertoire Lab's new Engine for a review.
    async reset(){
      const w = this.worker;
      if(!w) return false;
      await this.ready;
      if(this.worker!==w || this.state!=='ready') return false;
      this.pendingFen = null;
      if(this.searching){
        hveSendStop();
        await new Promise(res=>{ const t = setTimeout(res, 1000); this._bestWait.push(()=>{ clearTimeout(t); res(); }); });
      }
      if(this.worker!==w) return false;
      this.send('ucinewgame');
      this.send('isready');
      await new Promise(res=> this._readyWait.push(res));
      return this.worker===w && this.state==='ready';
    },
    quit(){
      if(this.worker){ this.send('quit'); try{ this.worker.terminate(); }catch(e){} }
      hveDrop('off');
    },
  };
  function hveEmit(){ hve._ss.forEach(cb=>{ try{ cb(hve.state); }catch(e){} }); }
  // A stop that reaches the worker in the same breath as its go (stepping
  // while the engine is still starting) can be lost, which left the search
  // running to depth 24 with the next position waiting behind it. Until the
  // bestmove comes, the stop is sent again every 250 ms; one arriving after
  // the search ended is a no-op, since the worker reads them in order.
  function hveSendStop(){
    hve._stopSent = true;
    hve.send('stop');
    clearTimeout(hve._stopT);
    let n = 0;
    const again = ()=>{
      if(!hve.searching || !hve.worker || ++n > 40) return;
      hve.send('stop');
      hve._stopT = setTimeout(again, 250);
    };
    hve._stopT = setTimeout(again, 250);
  }
  function hveDrop(state){
    clearTimeout(hve._t1); clearTimeout(hve._t2); clearTimeout(hve._stopT);
    hve.worker = null; hve.searching = false; hve.pendingFen = null; hve.pendingDepth = null; hve.currentFen = null;
    hve.kind = ''; hve._pxCb = null; hve._ck = null; hve.limited = false;          // a new worker starts at full strength
    const mk = hve._mk; hve._mk = null;
    const rr = hve._readyRes; hve._readyRes = null; if(rr) rr(false);
    hve._readyWait.splice(0).forEach(f=> f(false));
    hve._bestWait.splice(0).forEach(f=> f());
    if(mk) mk.end(null);                                      // a Puzzles search settles (null): the worker went
    const was = hve.state;
    hve.state = state;
    if(was!==state) hveEmit();
  }
  function hveFail(w, why){
    if(w && hve.worker!==w) return;
    if(hve.worker){ try{ hve.worker.terminate(); }catch(e){} }
    hve.failWhy = why || 'blocked';
    hveDrop('failed');
  }
  function hveStartNext(){
    if(hve.searching || !hve.pendingFen || hve.state!=='ready') return;
    hve.currentFen = hve.pendingFen;
    const depth = hve.pendingDepth!=null ? hve.pendingDepth : 24;
    hve.pendingFen = null; hve.pendingDepth = null;
    hve.searching = true; hve._stopSent = false;
    // after a move played out (think): full strength and three lines again
    if(hve.limited){ hve.limited = false; hve.send('setoption name UCI_LimitStrength value false'); hve.send('setoption name MultiPV value '+hve.multiPV); }
    hve.kind = '';
    hve.send('position fen '+hve.currentFen);
    hve.send('go depth '+depth);
  }
  function hveParse(line, at){
    const dm = line.match(/\bdepth (\d+)/), mm = line.match(/\bmultipv (\d+)/);
    const cp = line.match(/\bscore cp (-?\d+)/), mt = line.match(/\bscore mate (-?\d+)/);
    const pv = line.match(/\bpv (.+)$/);
    if(!pv || (!cp && !mt)) return null;
    const ucis = pv[1].trim().split(/\s+/);
    // White's point of view, by the side to move in the searched position.
    const fen = at || hve.currentFen;
    const sign = (!fen || fen.split(' ')[1]==='w') ? 1 : -1;
    const score = cp ? { type:'cp', value: Number(cp[1])*sign } : { type:'mate', value: Number(mt[1])*sign };
    return { depth: Number(dm ? dm[1] : 0), multipv: Number(mm ? mm[1] : 1), score, ucis: ucis.slice(0, 12), firstUci: ucis[0], fen, bound: / (?:lower|upper)bound\b/.test(line) };
  }
  // a Puzzles search's info line (kind 'mk'): exact lines only (a node-limited search can end on a lowerbound or upperbound
  // line, which isn't a score), kept per depth and multipv; the nodes and time of the last one
  function hveMkInfo(line){
    const M = hve._mk;
    if(!M) return;
    const nm = line.match(/\bnodes (\d+)/), tm = line.match(/\btime (\d+)/);
    if(nm) M.nodes = Number(nm[1]);
    if(tm) M.ms = Number(tm[1]);
    const dm = line.match(/\bdepth (\d+)/), dd = dm ? Number(dm[1]) : 0;
    if(dd < (M.maxd || 0)) return;                 // a line printed again from the depth before (not searched at this one)
    M.maxd = Math.max(M.maxd || 0, dd);           // bound lines count for the depth reached
    if(/\b(lowerbound|upperbound)\b/.test(line)) return;
    const x = hveParse(line);
    if(!x || x.multipv < 1 || x.multipv > M.k || !x.depth) return;
    (M.d[x.depth] || (M.d[x.depth] = []))[x.multipv - 1] = { score:x.score, ucis:x.ucis, depth:x.depth };
  }
  // its answer: the deepest depth that has all the lines asked for (or every legal move, when fewer)
  function hveMkOut(M){
    for(let d = M.d.length - 1; d >= 1; d--){
      const L = M.d[d];
      if(!L) continue;
      let ok = true;
      for(let i = 0; i < M.want && ok; i++) if(!L[i]) ok = false;
      if(ok) return { lines:L.slice(0, M.want), nodes:M.nodes, ms:M.ms };
    }
    return { lines:[], nodes:M.nodes, ms:M.ms };
  }
  function hveMsg(w, line){
    if(w!==hve.worker) return;
    if(line==='uciok'){
      hve._uciok = true;
      clearTimeout(hve._t1);
      hve.send('setoption name MultiPV value '+hve.multiPV);
      hve.send('setoption name Use NNUE value true');
      hve.send('isready');
      return;
    }
    if(line==='readyok'){
      if(hve.state==='loading'){
        clearTimeout(hve._t2);
        hve.state = 'ready';
        const rr = hve._readyRes; hve._readyRes = null; if(rr) rr(true);
        hveEmit();
      }
      hve._readyWait.splice(0).forEach(f=> f(true));
      return;
    }
    if(line.indexOf('bestmove')===0){
      const fen = hve.currentFen, natural = !hve._stopSent, px = hve.kind==='px' || hve.kind==='ck' ? hve._pxCb : null, ck = hve.kind==='ck' ? hve._ck : null, mk = hve.kind==='mk' ? hve._mk : null;
      hve.searching = false; hve.kind = ''; hve._pxCb = null; hve._ck = null; hve._mk = null;
      clearTimeout(hve._stopT);
      hve._bestWait.splice(0).forEach(f=> f());
      // a Puzzles search settles on every ending (null when it was stopped) and never reaches a _done listener (which would
      // mark a shallow live line as finished on the review board)
      if(mk) mk.end(natural ? hveMkOut(mk) : null);
      else if(px){ if(natural) try{ px(fen, line.split(/\s+/)[1] || '', ck); }catch(e){} }
      else if(natural && fen) hve._done.forEach(cb=>{ try{ cb(fen); }catch(e){} });
      hveStartNext();
      return;
    }
    if(line.indexOf('info ')===0 && line.indexOf(' pv ')>=0){
      if(hve.kind==='px') return;          // a move being played out isn't analysis
      if(hve.kind==='mk'){ hveMkInfo(line); return; }      // a Puzzles search: its own collector, never a listener
      if(hve.kind==='ck'){ const ci = hveParse(line); if(ci && ci.multipv===1) hve._ck = ci; return; }      // an opening check: its last score
      const info = hveParse(line);
      if(info) hve._ls.forEach(cb=>{ try{ cb(info); }catch(e){} });
    }
  }
  // Stockfish, for the live engine and Similar openings' own (smEngine)
  function hvSfUrl(){ return new URL('stockfish/stockfish-nnue-16-single.js', document.baseURI); }
  const HVE_LOAD_MS = 600000;
  function hveBoot(){
    if(hve.state==='loading' || hve.state==='ready') return;
    hraNudge();                  // the background reviews' Stockfish gives way
    let w;
    try{ w = new Worker(hvSfUrl()); }
    catch(e){ hveDrop('failed'); return; }
    hve.worker = w;
    hve._uciok = false;
    hve.loadStart = Date.now();
    hve.ready = new Promise(res=>{ hve._readyRes = res; });
    hve.state = 'loading';
    w.onmessage = (e)=> hveMsg(w, String(e.data));
    w.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} hveFail(w); };
    w.onmessageerror = ()=> hveFail(w);
    hve._t1 = setTimeout(()=>{ if(hve.worker===w && !hve._uciok) hveFail(w); }, 20000);
    // After uciok the worker downloads the 40 MB network before its
    // readyok, and can't report progress: on a slow link (tournament Wi-Fi,
    // weak cellular) that takes minutes. Only a load that never finishes
    // is given up: 10 minutes is about 70 KB/s.
    hve._t2 = setTimeout(()=>{ if(hve.worker===w && hve.state!=='ready') hveFail(w, hve._uciok ? 'slow' : 'blocked'); }, HVE_LOAD_MS);
    hveEmit();
    hve.send('uci');
  }
  // The engine, started when it isn't running. A failed engine is tried
  // again here: only the engine switch and the review's Analyze call it.
  function hveGet(){ hveBoot(); return hve; }
  // The review (hr*) takes the engine with 'review' and hands it back with
  // 'live': then the live lines resume, or the engine quits when its switch
  // is off.
  function hveSetOwner(owner){
    hve.owner = owner==='review' ? 'review' : 'live';
    if(hve.owner==='live'){
      if(!(HV_STATE && hvPrefs.engine && hvViewActive())){ if(hve.state!=='off') hve.quit(); }
      else hvLiveAnalyze();
    }
    hvRenderEngineNow();
  }

  // ---- live analysis: 3 lines to depth 24, cached per position ----
  const HV_EVAL_CACHE = new Map();   // fen4 -> { depth, lines:[, line1, line2, line3], done }
  function hvFen4(fen){ return String(fen||'').split(' ').slice(0, 4).join(' '); }
  function hvLiveFor(node){ return node ? HV_EVAL_CACHE.get(node.fen4) || null : null; }
  function hvLiveWanted(){ return !!(HV_STATE && HV_STATE.std && hvPrefs.engine && hvViewActive() && !document.hidden && !pxPlaying()); }
  function hvLiveAnalyze(){
    if(!hvLiveWanted() || hve.owner==='review') return;
    const n = HV_STATE.cur;
    const c = hvLiveFor(n);
    if(hvTerminal(n) || (c && (c.depth >= 24 || c.done))){ if(hve.state==='ready') hve.stop(); return; }
    if(hve.state==='failed') return;
    hveBoot();
    hve.analyze(n.fen, { depth:24 });
  }
  hve.onInfo((info)=>{
    if(hve.owner!=='live' || !info.fen) return;
    const k = hvFen4(info.fen);
    let c = HV_EVAL_CACHE.get(k);
    if(!c){
      c = { depth:0, lines:[], done:false };
      if(HV_EVAL_CACHE.size >= 3000) HV_EVAL_CACHE.delete(HV_EVAL_CACHE.keys().next().value);
      HV_EVAL_CACHE.set(k, c);
    }
    const mp = info.multipv;
    if(mp < 1 || mp > 3) return;
    const old = c.lines[mp];
    if(!old || info.depth >= old.depth) c.lines[mp] = info;
    c.depth = c.lines[1] ? c.lines[1].depth : 0;
    if(HV_STATE && HV_STATE.cur.fen4===k) hvScheduleEngRender();
  });
  hve.onDone((fen)=>{
    if(hve.owner!=='live') return;
    const c = HV_EVAL_CACHE.get(hvFen4(fen));
    if(c && c.lines[1]) c.done = true;
    if(HV_STATE && HV_STATE.cur.fen4===hvFen4(fen)) hvScheduleEngRender();
  });
  hve.onState(()=>{ if(HV_STATE) hvRenderEngineNow(); });
  let hvLoadNoteT = 0;
  hve.onState((s)=>{
    clearTimeout(hvLoadNoteT);
    if(s!=='loading') return;
    // the status grows a download note after 4 s and a slow-link one after 20 s
    const again = (ms)=>{ hvLoadNoteT = setTimeout(()=>{
      if(hve.state!=='loading' || !HV_STATE) return;
      hvRenderEngineNow();
      try{ if(hrJob) hrRenderPane(); }catch(e){}
      if(ms < 20000) again(20100);
    }, ms - (Date.now() - hve.loadStart)); };
    again(4100);
  });
  document.addEventListener('visibilitychange', ()=>{
    if(!HV_STATE || !hvViewActive()) return;
    if(document.hidden){ if(hve.owner==='live' && hve.state==='ready' && hve.kind!=='px' && hve.kind!=='ck' && hve.kind!=='mk') hve.stop(); }      // a move being played out still comes
    else hvLiveAnalyze();
  });
  // RL formatScore: +0.35, -1.20, #3, #-2
  function hvFormatScore(score){
    if(!score) return '\u2014';
    if(score.type==='mate') return '#'+score.value;
    const p = score.value/100;
    return (p > 0 ? '+' : '')+p.toFixed(2);
  }
  function hvWhiteAhead(score){ return score.type==='mate' ? score.value > 0 : score.value >= 0; }

  // ---- engine card, eval bar, engine arrow (redrawn at most once a frame) ----
  let hvEngRaf = 0, hvEngTo = 0;
  function hvScheduleEngRender(){
    if(hvEngRaf) return;
    const run = ()=>{ cancelAnimationFrame(hvEngRaf); clearTimeout(hvEngTo); hvEngRaf = 0; hvRenderEngineNow(); };
    hvEngRaf = requestAnimationFrame(run);
    hvEngTo = setTimeout(run, 150);   // a hidden or throttled tab still catches up
  }
  function hvEngineStatus(){
    const S = HV_STATE;
    if(!S.std) return 'Analysis works for standard chess games only.';
    const t = hvTerminal(S.cur);
    if(t) return { mate:'Checkmate', stalemate:'Stalemate', threefold:'Draw by repetition', insufficient:'Draw: insufficient material', fifty:'Draw: fifty-move rule' }[t.kind];
    if(!hvPrefs.engine) return hve.owner==='review' ? 'Paused while the game review runs' : 'Engine off';
    if(hve.owner==='review') return 'Paused while the game review runs';
    if(hve.state==='failed'){
      return hve.failWhy==='slow' ? 'The engine didn\u2019t finish downloading. Check your connection, then switch the engine off and on to try again. Everything else on this screen still works.'
        : 'The engine isn\u2019t available here. Everything else on this screen still works.';
    }
    if(hve.state==='loading' || hve.state==='off') return hvLoadingText();
    const c = hvLiveFor(S.cur);
    return c && c.depth ? 'Stockfish 16 \u00b7 depth '+c.depth : 'Stockfish 16';
  }
  function hvLoadingText(){
    const t = hve.state==='loading' ? Date.now() - hve.loadStart : 0;
    if(t >= 20000) return 'Still downloading Stockfish 16 (about 40 MB, only the first time). A slow connection takes a few minutes: keep this screen open.';
    return 'Loading Stockfish 16\u2026'+(t >= 4000 ? ' The first time downloads about 40 MB.' : '');
  }
  function hvRenderEngineNow(){
    const S = HV_STATE;
    if(!S) return;
    const tog = document.getElementById('hv-eng-toggle');
    tog.setAttribute('aria-checked', hvPrefs.engine ? 'true' : 'false');
    tog.disabled = !S.std;
    const ar = document.getElementById('hv-eng-arrow');
    ar.disabled = !S.std || !hvPrefs.engine;
    document.getElementById('hv-arr-btn').disabled = ar.disabled;
    if(ar.disabled && hvMenu && hvMenu.kind==='arrows') hvMenuClose();
    const st = document.getElementById('hv-eng-status');
    const nBook = hvRenderBook();
    let txt = hvEngineStatus();
    // with book moves here, the status says so (short: the engine's header is narrow)
    const sfDepth = nBook ? /^Stockfish 16(?: \u00b7 depth (\d+))?$/.exec(txt) : null;
    if(sfDepth) txt = 'Book move'+(sfDepth[1] ? ' \u00b7 depth '+sfDepth[1] : '');
    else if(nBook && !hvPrefs.engine) txt = 'Book move \u00b7 engine off';
    // announced when the engine's state changes, not at every new depth
    const deepening = S.std && hvPrefs.engine && hve.state==='ready' && hve.owner==='live' && !hvTerminal(S.cur);
    st.setAttribute('aria-live', deepening ? 'off' : 'polite');
    if(st.textContent!==txt) st.textContent = txt;
    const card = document.getElementById('hv-engine');
    card.classList.toggle('is-off', !hvPrefs.engine || !S.std);
    card.classList.toggle('is-failed', hve.state==='failed' && hvPrefs.engine && S.std);
    hvRenderLines();
    hvRenderEval();
    hvDrawEngArrow();
    pxRender();
  }
  // Three steady rows, updated in place (never rebuilt): a line keeps being
  // the same button while the engine deepens, so a click on it lands.
  function hvRenderLines(){
    const S = HV_STATE, box = document.getElementById('hv-eng-lines'), note = document.getElementById('hv-eng-hidden');
    const n = S.cur;
    const show = S.std && hvPrefs.engine && hve.state!=='failed' && !hvTerminal(n);
    const fa = document.activeElement, fIn = !!(fa && box.contains(fa)), fNote = !!(fa && note.contains(fa));
    // E hides the rows (they keep updating out of sight) and shows the note
    box.hidden = !show || hvHidden();
    note.hidden = !show || !hvHidden();
    if(!show){
      box.textContent = '';
      if(fIn || fNote) try{ document.getElementById('hv-eng-toggle').focus({ preventScroll:true }); }catch(e){}
      return;
    }
    if(fIn && hvHidden()) try{ document.getElementById('hv-eng-show').focus({ preventScroll:true }); }catch(e){}
    const c = hvLiveFor(n);
    const rows = [];
    for(let k=1;k<=3;k++){
      const l = c && c.lines[k];
      if(l && hvFen4(l.fen)===n.fen4) rows.push(l);
    }
    const want = Math.max(1, Math.min(3, pzAllLegalMoves(n.state).length));
    while(box.children.length > want) box.lastChild.remove();
    while(box.children.length < want){
      const b = hvEl('button', 'hv-eng-line');
      b.type = 'button';
      b.appendChild(hvEl('span', 'hv-eng-dot'));
      b.appendChild(hvEl('span', 'hv-eng-pill'));
      b.appendChild(hvEl('span', 'hv-eng-pv'));
      box.appendChild(b);
    }
    box.classList.toggle('no-dots', !hvPrefs.arrows.some(Boolean));
    [...box.children].forEach((b, k)=>{
      const l = rows[k], dot = b.firstChild, pill = b.children[1], pvEl = b.lastChild;
      if(!l){
        dot.className = 'hv-eng-dot is-off'; dot.style.background = '';
        b.className = 'hv-eng-line is-wait'; b.setAttribute('aria-disabled', 'true');   // not disabled: a focused row keeps the focus
        delete b.dataset.uci; delete b.dataset.fen4; delete b.dataset.mp;
        b.removeAttribute('title'); b.removeAttribute('aria-label');
        pill.className = 'hv-eng-pill hv-eng-pill-wait'; pill.textContent = '\u2026'; pvEl.textContent = '';
        return;
      }
      const sc = hvFormatScore(l.score), pv = hvSanLine(n, l.ucis, 12);
      b.className = 'hv-eng-line'; b.disabled = false; b.removeAttribute('aria-disabled');
      b.dataset.uci = l.firstUci; b.dataset.fen4 = hvFen4(l.fen); b.dataset.mp = String(l.multipv);
      const on = !!hvPrefs.arrows[l.multipv-1];
      dot.className = 'hv-eng-dot'+(on ? '' : ' is-off');
      dot.style.background = HV_ARROW_COLORS[l.multipv-1] || '';
      pill.className = 'hv-eng-pill '+(hvWhiteAhead(l.score) ? 'is-w' : 'is-b');
      if(pill.textContent!==sc) pill.textContent = sc;
      if(pvEl.textContent!==pv) pvEl.textContent = pv;
      b.title = pv;
      b.setAttribute('aria-label', 'Line '+l.multipv+(on ? ' ('+HV_ARROW_HUES[l.multipv-1]+' arrow)' : '')+', '+sc+': '+pv+'. Play the first move.');
    });
    if(fIn && !fa.isConnected && box.firstElementChild) try{ box.firstElementChild.focus({ preventScroll:true }); }catch(e){}
    if(fNote && !hvHidden() && box.firstElementChild) try{ box.firstElementChild.focus({ preventScroll:true }); }catch(e){}
  }
  document.getElementById('hv-eng-lines').addEventListener('click', (e)=>{
    const b = e.target.closest('.hv-eng-line[data-uci]');
    if(!b || !HV_STATE || hvHidden() || b.dataset.fen4!==HV_STATE.cur.fen4) return;
    const n = hvPlay(HV_STATE.cur, b.dataset.uci);
    if(n){ hvGoNode(n, { sound:true }); hvRevealBoard(); }
  });
