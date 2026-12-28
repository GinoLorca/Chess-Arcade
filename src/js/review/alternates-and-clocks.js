  /* ---- A: the alternate move (2026-11-27) ----
     The user: "You come up to the move where you have the original move, and you hit the shortcut. It goes to the alternate
     instead. And as you play the line, once you get to the last [move] of the alternate and you hit forward again, it just
     continues on to the original game with the original move." A on a move that has alternates (other moves from the same
     position: any saved side line, the user's, Larry-Duet's, a kept engine line) puts the first one's first move on the board,
     again the next one, after the last the original move again. Deeper in a side line, A goes back to the move the line
     replaced (in a line inside a line, one level up). The right arrow (and its button) at a side line's last move goes on with
     the move it replaced (hvStep). Only the move on the board changes: nothing is saved. Never in the Capture Calculator's
     sequence (a move out of it would end it, its moves gone) or while a position is played out (the key handler). */
  // the first move of the side line n is on (n itself, or up its line); null on the game's own moves
  function hvAltStart(n){
    let x = n;
    while(x && x.parent && x.parent.children[0]===x) x = x.parent;
    return x && x.parent ? x : null;
  }
  // the original of a side line's first move: the move it replaced, from the same position
  function hvAltOrig(s){ return s && s.parent ? s.parent.children[0] : null; }
  function hvAltSay(to){
    const sib = to.parent.children, i = sib.indexOf(to);
    clearTimeout(hvLiveT);          // (the move's own announcement gives way)
    hvSay(i > 0 ? 'Alternate'+(sib.length > 2 ? ' '+i+' of '+(sib.length-1) : '')+': '+hvNodeLabel(to) : (to.main ? 'Back to the game: ' : 'Back to the line: ')+hvNodeLabel(to));
  }
  // the move put on the board in place of another: its sound (no slide: the board was showing another position)
  function hvAltGo(to, rep){
    hvGoNode(to, { sound:true, rep:!!rep });
    let keys = [];
    if(to.move) try{ keys = pzMoveSoundKeys(to.state, to.move, !!to.move.captured || !!to.move.isEP); playSoundSequence(keys); }catch(e){}
    hvTacCue(to, keys, !!rep);              // a marked move: the tactic's cue after the move's own sound, as a step plays it
    hvAltSay(to);
  }
  function hvAltKey(){
    const S = HV_STATE;
    if(!S) return;
    if(hvCalcOn()){ hvSay('No alternate moves in the Capture Calculator'); return; }
    const n = S.cur, sib = n.parent ? n.parent.children : [];
    const to = sib.length > 1 ? sib[(sib.indexOf(n)+1) % sib.length] : hvAltOrig(hvAltStart(n));
    if(!to || to===n){ hvSay('No alternate move here'); return; }
    hvAltGo(to, false);
  }
  function hvRedraw(){ if(!HV_STATE) return; hvRenderBoard(); hvRenderMoveList(); hvRenderEngineNow(); }

  // ---- clocks, names, ratings ----
  // clocks[i] (0-indexed, centiseconds) is the mover's own remaining time
  // immediately after ply i+1 was played -- confirmed against Lichess's own
  // spec for the games-export endpoint's clocks param before building this
  // (its PGN-comment example shows exactly this: White's clock after their
  // move, then Black's after their reply, alternating). Finds the most
  // recent reading for the given color at or before the viewed ply -- odd
  // plies are White's moves, even plies are Black's.
  function hvClockAt(ply, isWhite){
    const clocks = HV_STATE && HV_STATE.game.clocks;
    if(!clocks || !clocks.length) return null;
    let p = ply;
    if(isWhite){ if(p%2===0) p -= 1; } else { if(p%2===1) p -= 1; }
    if(p<1) return null;
    const idx = p-1;
    return idx<clocks.length ? clocks[idx] : null;
  }
  function hvFmtClock(cs){
    if(cs==null) return '\u2014';
    const totalSec = Math.max(0, Math.round(cs/100));
    const h = Math.floor(totalSec/3600), m = Math.floor((totalSec%3600)/60), s = totalSec%60;
    return h ? h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0') : m+':'+String(s).padStart(2,'0');
  }
  // The clock a side shows at a node: the start time at the root, the
  // reading after that side's last move on the main line, and in a
  // variation the reading at the game move it branches from (dimmed).
  function hvClockFor(node, isWhite){
    const g = HV_STATE.game;
    if(!g.clock || g.clock.initial==null || !Number.isFinite(Number(g.clock.initial))) return { cs:null, dim:false };
    const base = hvBranchBase(node) || HV_STATE.root, dim = !node.main;
    const ini = Number(g.clock.initial)*100;
    if(base.ply===0) return { cs:ini, dim };
    const clocks = g.clocks;
    if(!clocks || !clocks.length) return { cs:null, dim };
    let p = base.ply;
    if(isWhite){ if(p%2===0) p -= 1; } else { if(p%2===1) p -= 1; }
    if(p<1) return { cs:ini, dim };
    return { cs: p-1 < clocks.length ? clocks[p-1] : null, dim };
  }
  function hvRenderStrips(){
    const S = HV_STATE;
    if(!S) return;
    const n = S.cur, P = S.game.players || {};
    const topWhite = S.flipped;
    const { capturedByWhite, capturedByBlack, diff } = olMaterialInfo(n.state.board);
    [['top', topWhite], ['bottom', !topWhite]].forEach(([pos, white])=>{
      const p = P[white ? 'white' : 'black'] || {};
      const $ = (k)=> document.getElementById('hv-'+pos+'-'+k);
      $('chip').className = 'hv-chip hv-chip-'+(white ? 'w' : 'b');
      const t = p.user && p.user.title ? String(p.user.title) : '';
      $('title').textContent = t; $('title').hidden = !t;
      $('name').textContent = ghOppName(p);
      // your chess.com side: the change since your previous rated game of the kind only where ccDeriveRatings trusts it (ccMyDiff, as
      // the row); where it doesn't (a refund or a missing month in between), the rating before it isn't known either: your rating after
      const ccMine = ccIsId(String(S.game.id || '')) && (white ? 'white' : 'black')===S.game._me && S.game.rated && p.ratingDiff!=null && typeof S.game.ccMyDiff!=='number';
      const ccA = ccMine && S.game.ccAfter ? S.game.ccAfter[S.game._me] : null;
      $('rating').textContent = ccMine ? (typeof ccA==='number' ? String(ccA) : '') : p.rating!=null && p.rating!=='' ? String(p.rating)+(p.provisional ? '?' : '') : '';
      if(ccMine && typeof ccA==='number') $('rating').title = 'Your rating after this game'; else $('rating').removeAttribute('title');
      const d = Number(p.ratingDiff), rd = $('rdiff');
      if(p.ratingDiff!=null && Number.isFinite(d) && !ccMine){
        rd.textContent = d>0 ? '+'+d : (d<0 ? '\u2212'+Math.abs(d) : '\u00b10');
        rd.className = 'hv-rdiff '+(d>0 ? 'up' : (d<0 ? 'down' : 'even'));
        rd.title = ccIsId(String(S.game.id || '')) && (white ? 'white' : 'black')===S.game._me
          ? 'Rating change after this game (from your previous rated '+hvCcKeyWord(S.game.ccKey)+'game on chess.com)' : 'Rating change after this game';
        rd.hidden = false;
      } else { rd.textContent = ''; rd.hidden = true; }
      const captured = white ? capturedByWhite : capturedByBlack;
      const mine = white ? diff : -diff;
      // (the Capture Calculator's Hide the count: the lead and the pieces taken would give the answer away)
      $('material').innerHTML = hvCalcOn() && hvPrefs.calcHide ? '' : olMaterialHtml(captured, white ? 'b' : 'w', mine, mine>0);
      const c = hvClockFor(n, white), clk = $('clock');
      clk.textContent = hvFmtClock(c.cs);
      clk.classList.toggle('active', n.state.turn===(white ? 'w' : 'b') && c.cs!=null);
      clk.classList.toggle('is-dim', !!c.dim && c.cs!=null);
      if(c.dim && c.cs!=null) clk.title = 'Clock at the game move'; else clk.removeAttribute('title');
    });
  }
  function hvRenderControls(){
    const S = HV_STATE;
    if(!S) return;
    const n = S.cur, c = hvCalcAt(n);
    const back = c!=null ? c < 0 : !n.parent, fwd = c!=null ? !CALC.path[c+1] && !n.children.length : !n.children.length;
    const off = { 'hv-start':back, 'hv-prev':back, 'hv-next':fwd && (c!=null || pxPlaying() || !hvAltStart(n)), 'hv-end':fwd };      // (next: a side line's last move goes on with the move it replaced)
    const a = document.activeElement, aid = a && a.id;
    Object.keys(off).forEach(id=>{ document.getElementById(id).disabled = off[id]; });
    // Play it out: not on a finished position, not while one is played, not while the game review runs (it would end it)
    const ph = document.getElementById('hv-px-here'), phOff = !S.std || pxPlaying() || !!hvTerminal(n) || !!(hrJob && hrJob.S===S) || hvCalcOn();
    // the Capture Calculator: on a board that takes moves, never while a position is played out
    const cb = document.getElementById('hv-calc-btn'), cbOff = !hvCalcOk();
    if(cbOff && document.activeElement===cb) try{ document.getElementById('hv-flip').focus({ preventScroll:true }); }catch(e){}
    if(cb.hidden!==cbOff) cb.hidden = cbOff;
    if(phOff && document.activeElement===ph) try{ document.getElementById('hv-flip').focus({ preventScroll:true }); }catch(e){}
    if(ph.hidden!==phOff) ph.hidden = phOff;
    // the focused step button just ran out of moves: the keys stay on the
    // controls (a disabled button would drop them on the page)
    if(aid && Object.prototype.hasOwnProperty.call(off, aid) && off[aid]){
      const alt = (aid==='hv-next' || aid==='hv-end') ? ['hv-prev', 'hv-start', 'hv-flip'] : ['hv-next', 'hv-end', 'hv-flip'];
      const to = alt.map(x=> document.getElementById(x)).find(b=> b && !b.disabled);
      if(to) try{ to.focus({ preventScroll:true }); }catch(e){}
    }
  }
  // the kind of game a chess.com rating change counts from (chesscom SPEC A.8): "rapid ", "Chess960 live "
  function hvCcKeyWord(k){
    k = String(k || '');
    if(/^(rapid|blitz|bullet|daily)$/.test(k)) return k+' ';
    const m = /^([a-z0-9]{1,30})-(live|daily)$/.exec(k);
    if(!m) return '';
    const v = Object.prototype.hasOwnProperty.call(CC_VARIANTS, m[1]) ? CC_VARIANTS[m[1]] : '';
    return v ? ghVariantLabel(v)+' '+m[2]+' ' : '';
  }
  function hvResultText(g){
    if(g.winner==='white') return '1-0';
    if(g.winner==='black') return '0-1';
    return (g.status==='started' || g.status==='created' || g.status==='aborted' || g.status==='noStart') ? '*' : '\u00bd-\u00bd';
  }
  // A puzzle (pzaOpen): its id, how it went (never a result: it's one moment
  // of a game), its rating and themes; no opening, no prep (S.me is null).
  function hvRenderPuzzleHead(S){
    const Z = S.game._puzzle, o = PZA_OUT[Z.outcome];
    document.getElementById('hv-title').textContent = 'Puzzle #'+Z.id;    // as the Puzzles card writes it
    const res = document.getElementById('hv-result');
    res.textContent = '';
    if(o) res.appendChild(hvEl('span', 'history-result-pill '+o[0], o[1]));
    const th = Z.themes.filter(t=> !PH_HIDE_THEMES.includes(t)).slice(0, 3).map(pzThemeLabel);
    document.getElementById('hv-meta').textContent = (Z.rating ? ['Rating '+Z.rating] : []).concat(th).join(' \u00b7 ');
    const op = document.getElementById('hv-opening');
    op.textContent = ''; op.hidden = true; op.removeAttribute('title');
    document.getElementById('hv-pgn').value = S.sanMoves.length ? gnMovetext(S.sanMoves.join(' ')) : '';
    if(typeof hpRender==='function') hpRender(S);
  }
  // What a puzzle changes on this screen, put back for a game: the eyebrow,
  // the back link (to where Analyze was pressed), Notes (a puzzle has nowhere
  // to keep them; hidden also hides the pinned pane) and the clocks (none).
  function hvModeUi(){
    const Z = HV_STATE ? HV_STATE.game._puzzle : null, P = HV_STATE ? HV_STATE.game._practice : null, M = HV_STATE ? HV_STATE.game._model : null;
    document.querySelector('#hv-head .eyebrow').textContent = P ? (P.gz ? 'Win it again' : 'Play it out') : Z ? 'Puzzle analysis' : M ? (plLi(M) ? 'Model game' : 'Master game') : 'Game review';
    document.getElementById('hv-head').classList.toggle('is-game', !P && !Z && !M);       // (in the Game review tab its eyebrow would be the tab's name again)
    const back = document.querySelector('#view-play-history .back-link');
    back.textContent = '\u2190 '+(P ? pxBackText(P) : Z ? Z.back : M ? M.back : 'Game History');      // (a master game: back to its structure's page, plReturn)
    back.dataset.nav = Z && !P ? Z.view : 'history';
    ['hv-top-clock', 'hv-bottom-clock', 'hv-groups'].forEach(id=>{ document.getElementById(id).hidden = !!(Z || P || M); });
    fvRevSync();                             // the game's star: a game of yours only (fv*)
    pxModeClass();
    ['hv-tab-notes', 'hv-pane-notes', 'hv-notes-card'].forEach(id=>{ document.getElementById(id).hidden = hvNotesOff(); });
  }
  function hvRenderHead(){
    const S = HV_STATE, g = S.game;
    document.getElementById('hv-copy-pgn').hidden = !!g._trq;          // (2026-12-24) a Train it game made from its record (trOwnGame): its moves stop at the position, so no PGN to copy or share
    psHead(S);
    if(g._practice) return pxRenderHead(S);
    if(g._puzzle) return hvRenderPuzzleHead(S);
    if(g._model) return plRenderHead(S);          // a master game from a structure's Plans (2026-12-01)
    document.getElementById('hv-title').textContent = S.whiteName+' vs '+S.blackName;
    const res = document.getElementById('hv-result');
    res.textContent = '';
    if(S.me){
      const r = ghGameResult(g, S.username);
      res.appendChild(hvEl('span', 'history-result-pill history-result-'+r, r==='draw' ? 'DRAW' : (r==='win' ? 'WON' : 'LOST')));
    }
    const bits = [hvResultText(g)];
    if(g.status) bits.push(OL_STATUS_LABELS[g.status] || String(g.status));
    res.appendChild(hvEl('span', 'hv-result-text', bits.join(' \u00b7 ')));
    const meta = [];
    const sp = g.speed ? g.speed.charAt(0).toUpperCase()+g.speed.slice(1) : '';
    const tc = (g.clock || g.daysPerTurn) ? ghTcLabel(g) : '';
    meta.push(sp==='Correspondence' ? (tc && tc!=='Correspondence' ? 'Correspondence '+tc : 'Correspondence') : [sp, tc].filter(Boolean).join(' '));
    if(!S.std) meta.push(ghVariantLabel(g.variant));
    meta.push(g.rated ? 'Rated' : 'Casual');
    if(g.createdAt) meta.push(new Date(g.createdAt).toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' }));
    const isCc = ccIsId(String(g.id || ''));
    document.getElementById('hv-meta').textContent = (isCc ? 'Chess.com \u00b7 ' : '')+meta.filter(Boolean).join(' \u00b7 ');
    const op = document.getElementById('hv-opening');
    const on = g.opening && g.opening.name ? String(g.opening.name) : '';
    op.textContent = on ? (g.opening.eco ? String(g.opening.eco)+' \u00b7 ' : '')+on : '';
    op.hidden = !on;
    // chess.com's own name, when it says it differently ("Queens Pawn Opening Chigorin Variation")
    if(isCc && on && g.opening.cc && ghSlug(g.opening.cc)!==ghSlug(on)) op.title = 'chess.com: '+String(g.opening.cc); else op.removeAttribute('title');
    document.getElementById('hv-pgn').value = g.pgn || (g._summary && S.sanMoves.length ? gnMovetext(S.sanMoves.join(' ')) : (S.sanMoves.length ? gnMovetext(S.sanMoves.join(' ')) : '(PGN not available for this game)'));
    if(typeof hpRender==='function') hpRender(S);     // review prep (hp*): your Repertoire Lab line
  }
  // the game on its own site: chess.com (its game page, rebuilt from the id) or Lichess (at the move shown)
  // "Open on <site>": its first words a span of their own, left out on a narrow card when the review's Highlight needs the room
  // (fnRevFit, .fn-tight); its name stays the whole words
  function hvSiteLabel(a, site){
    // (one inline span round both: as two of the button's flex items, the space after "Open on" was dropped)
    const t = hvEl('span', 'hv-site-t');
    t.appendChild(hvEl('span', 'hv-site-pre', 'Open on '));
    t.appendChild(document.createTextNode(site));
    a.textContent = '';
    a.appendChild(t);
    a.setAttribute('aria-label', 'Open on '+site);
  }
  function hvUpdateSiteLink(){
    const S = HV_STATE, a = document.getElementById('hv-lichess');
    const id = S && S.game.id ? String(S.game.id) : '';
    const cu = S ? ccGameUrl(id) : null;
    if(S && S.game._practice){ a.hidden = true; a.removeAttribute('href'); return; }     // played out here: no page anywhere
    // a puzzle: its own page (the source game's id is never this board's)
    if(S && S.game._puzzle){ if(a.textContent!=='Open on Lichess') hvSiteLabel(a, 'Lichess'); a.hidden = false; a.href = 'https://lichess.org/training/'+S.game._puzzle.id; return; }
    // a master game: the masters database's own page of it (a lichess.org game: its own page), at the move shown (its id is never this board's)
    if(S && S.game._model){ if(a.textContent!=='Open on Lichess') hvSiteLabel(a, 'Lichess'); const b = hvBranchBase(S.cur); a.hidden = false; a.href = plMasterUrl(S.game._model, b ? b.ply : 0); return; }
    if(cu){ if(a.textContent!=='Open on chess.com') hvSiteLabel(a, 'chess.com'); a.hidden = false; a.href = cu; return; }
    if(a.textContent!=='Open on Lichess') hvSiteLabel(a, 'Lichess');
    if(!S || !/^[A-Za-z0-9]{8}$/.test(id)){ a.hidden = true; a.removeAttribute('href'); return; }
    const base = hvBranchBase(S.cur);
    a.hidden = false;
    a.href = 'https://lichess.org/'+id+(S.me==='black' ? '/black' : '')+'#'+(base ? base.ply : 0);
  }

