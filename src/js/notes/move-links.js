  /* ---- Moves in your notes: in the review's note and the opening notes, "13. Nxe5",
     "13...Nxe5" or a whole line ("13. Nxe5 Qxe5 14. Bd4") is a link to that move on the
     board, when it's legal from the game's own position at that move number. A click
     goes there with the move played onto its square (a capture, a check: the board and
     its sound show it): the game's own move, or a side line for one it didn't play. The
     note's text never changes: the links are CSS highlights over it (::highlight(hv-mv)
     for the game's moves, hv-mv-alt for the others), found again whenever the text
     changes (typed, loaded, synced, a line added from the menu). Text you colored keeps
     its color as a link (an alternative you made yellow stays yellow): those pieces are
     in hv-mv-own / hv-mv-alt-own, only underlined. A word link (nbWl*, any words you linked to
     a move) is drawn the same way and comes first; a move written inside one is that link. ---- */
  var HV_MV_EDS = ['hv-note', 'hv-opx-fam', 'hv-opx-var', 'hv-lr'];
  var hvMvLinks = [], hvMvTimer = 0;
  var HV_MV_SAN = /^(?:O-O-O|O-O|0-0-0|0-0|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=?[QRBN])?|[a-h](?:x[a-h])?[1-8](?:=?[QRBN])?)[+#]?[!?]{0,2}/;
  var HV_MV_NUM = /(\d{1,3})[ \t]*(\.\.\.|\u2026|\.)[ \t]*/g;
  // The move sequences in a text: [{ toks:[{ ns, s, e, san, ply }] }] (ply: 0-based from the
  // start, White's move N at 2(N-1); ns: where the token's link starts, its number included).
  function hvMvScan(text){
    const out = [];
    const re = new RegExp(HV_MV_NUM.source, 'g');
    let m;
    while((m = re.exec(text)) && out.length < 60){
      if(m.index > 0 && /[\w.]/.test(text.charAt(m.index-1))) continue;
      const n = Number(m[1]);
      let p = m.index + m[0].length, ns = m.index, cur = n ? HV_MV_SAN.exec(text.slice(p)) : null;
      if(!cur){ re.lastIndex = m.index + m[0].length; continue; }
      let ply = (n-1)*2 + (m[2]==='.' ? 0 : 1);
      const toks = [];
      while(cur && toks.length < 40){
        const e = p + cur[0].length;
        if(e < text.length && /\w/.test(text.charAt(e))) break;           // "e4x" or "Nf3abc": not a move
        toks.push({ ns, s:p, e, san:cur[0], ply });
        ply++;
        const nx = /^[ \t]+(?:(\d{1,3})[ \t]*(\.\.\.|\u2026|\.)[ \t]*)?/.exec(text.slice(e));
        if(!nx) break;
        if(nx[1] && (Number(nx[1])-1)*2 + (nx[2]==='.' ? 0 : 1)!==ply) break;   // a number that isn't the next move's ends the line
        ns = nx[1] ? e + nx[0].search(/\d/) : e + nx[0].length;
        p = e + nx[0].length;
        cur = HV_MV_SAN.exec(text.slice(p));
      }
      if(toks.length) out.push({ toks });
      re.lastIndex = toks.length ? toks[toks.length-1].e : p;
    }
    return out;
  }
  // A token's move from a position: its SAN exactly, or (written a little differently:
  // "Nbd7" where "Nd7" is enough, no "x", "0-0") the one legal move it can mean.
  function hvMvFind(st, tok){
    const t = tok.replace(/[+#!?]+$/, '').replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O');
    const f = hvFindMoveBySan(st, t);
    if(f) return f;
    const m = /^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([QRBN]))?$/.exec(t);
    if(!m) return null;
    const piece = (m[1] || 'P').toLowerCase(), to = nbAlgIdx(m[4]), promo = m[5] ? m[5].toLowerCase() : null;
    const c = pzAllLegalMoves(st).filter(mv=> mv.piece===piece && mv.to===to && (mv.promotion || null)===promo
      && (!m[2] || idxToAlg(mv.from).charAt(0)===m[2]) && (!m[3] || idxToAlg(mv.from).charAt(1)===m[3]));
    return c.length===1 ? { move:c[0], next:pzApplyMoveRaw(st, c[0]) } : null;
  }
  // A sequence against this game: [{ tk, from, move, main }] up to its first move that isn't
  // legal there (nodes that don't exist yet are stand-ins until a click makes them); path.end:
  // the node after its last move. prev: the line written before it in the same text (hvMvPrev).
  // A sequence on the move right after a line that left the game continues that line first,
  // the way a book does ("13...a6 14. Nc7+. A check that ... after 14...Kd7"): its path then
  // starts with that line's moves (path.skip of them, not its own) so a click plays them all.
  // Not a move there: the game's position, as before.
  function hvMvResolve(seq, prev){
    const S = HV_STATE;
    if(prev && prev.ply===seq.toks[0].ply && prev.path.some(x=> !x.main)){
      const more = hvMvWalk(seq, prev.path.end);
      if(more.length){
        const path = prev.path.concat(more);
        path.skip = prev.path.length;
        path.end = more.end;
        return path;
      }
    }
    const base = seq.toks[0].ply - (S.root.off || 0);
    if(base < 0 || base > S.main.length) return [];
    return hvMvWalk(seq, base===0 ? S.root : S.main[base-1]);
  }
  function hvMvWalk(seq, node){
    const path = [];
    for(const tk of seq.toks){
      const f = hvMvFind(node.state, tk.san);
      if(!f) break;
      const uci = hvUci(f.move);
      const child = node.children.find(c=> c.uci===uci) || null;
      path.push({ tk, from:node, move:f.move, main:!!(child && child.main) });
      node = child || { state:f.next, children:[], stand:true };
    }
    path.end = node;
    return path;
  }
  // what the next sequence in the same text may continue (hvMvResolve's prev)
  function hvMvPrev(path, prev){
    return path.length > (path.skip || 0) ? { path, ply:path[path.length-1].tk.ply + 1 } : prev;
  }
  // a block's text, and where each of its text nodes starts in it (a diagram is skipped)
  function hvMvText(block){
    const parts = [];
    let text = '';
    const walk = (n)=>{
      for(let c = n.firstChild; c; c = c.nextSibling){
        if(c.nodeType===3){ parts.push({ node:c, at:text.length }); text += c.nodeValue; }
        else if(c.nodeType===1 && c.getAttribute('contenteditable')!=='false' && !c.classList.contains('nb-dg')) walk(c);
      }
    };
    walk(block);
    return { text, parts };
  }
  // Is a text node in a color of the note's own (a color span inside the editor)?
  function hvMvOwn(node, ed){
    for(let n = node.parentNode; n && n!==ed; n = n.parentNode) if(n.nodeType===1 && /(^| )nb-c-[GRBYOPKLN]( |$)/.test(n.getAttribute('class') || '')) return true;
    return false;
  }
  function hvMvPoint(map, off){
    for(let i = map.parts.length-1; i >= 0; i--){
      const pt = map.parts[i];
      if(off >= pt.at) return [pt.node, Math.min(off - pt.at, pt.node.nodeValue.length)];
    }
    return null;
  }
  // A word link's move, only if it's there now: nothing is made (hvNodeFromRef would play a line back),
  // so the words of a side line you deleted are plain text again, and a link again if you play it again.
  function hvWlNode(l){
    const S = HV_STATE, p = String(l || '').split('.'), bp = Number(p[0]);
    if(!S || !NB_WL_REF.test(l || '') || bp > S.main.length) return null;
    let n = bp===0 ? S.root : S.main[bp-1];
    for(let k=1; n && k<p.length; k++) n = n.children.find(c=> c.uci===p[k]) || null;
    return n && n.parent ? n : null;
  }
  // A move's ref as a word link stores it ('' for the start, or a side line longer than a ref's 60 moves).
  function hvWlRef(n){
    for(let x = n; x; x = x.parent) if(x.calc || x.peek) return '';         // a scratch move (the Capture Calculator's, a letter card link's): it goes
    const r = n && n.parent ? hvNodeRef(n) : null;
    if(!r) return '';
    const s = r.ply!=null ? String(r.ply) : r.line.join('.');
    return NB_WL_REF.test(s) ? s : '';
  }
  // Is this text in a word link that leads somewhere? (A move written there isn't a link of its own.)
  function hvWlOver(node){
    const p = node.parentElement, w = p && p.closest('a.nb-wl');
    return !!w && !!hvWlNode(w.getAttribute('data-l'));
  }
  // The note's word links: only an underline in the text's own color, solid for the game's moves, dotted for a side line.
  function hvWlDraw(own, altOwn){
    const ed = document.getElementById('hv-note');
    if(!ed || !ed.isConnected) return;
    ed.querySelectorAll('a.nb-wl').forEach(a=>{
      const ref = a.getAttribute('data-l'), n = hvWlNode(ref);
      if(!n) return;
      const r = document.createRange();
      r.selectNodeContents(a);
      hvMvLinks.push({ ed, range:r, ref, played:!!n.main });
      (n.main ? own : altOwn).push(r);
    });
  }
  function hvMvRefresh(){
    clearTimeout(hvMvTimer);
    hvMvLinks = [];
    const S = HV_STATE, play = [], alt = [], playOwn = [], altOwn = [];
    if(S && !S.game._puzzle && !S.game._practice && !S.game._model && hvViewActive()) hvWlDraw(playOwn, altOwn);
    if(S && S.std && !S.game._puzzle && !S.game._practice && !S.game._model && hvViewActive()){
      HV_MV_EDS.forEach(id=>{
        const ed = document.getElementById(id);
        if(!ed || !ed.isConnected) return;
        const blocks = ed.firstElementChild ? [...ed.children] : [ed];
        let prev = null;            // the line written last in this text, for the next to continue
        blocks.forEach(b=>{
          if(b.classList && b.classList.contains('hv-lr-hr')){ prev = null; return; }          // (Larry-Duet's review below one you pasted: read as its own)
          const map = hvMvText(b);
          if(!/\d/.test(map.text)) return;
          hvMvScan(map.text).forEach(seq=>{
            const path = hvMvResolve(seq, prev);
            prev = hvMvPrev(path, prev);
            path.forEach((x, i)=>{
              if(i < (path.skip || 0)) return;         // the line it continues: linked where it's written
              const a = hvMvPoint(map, x.tk.ns), z = hvMvPoint(map, x.tk.e);
              if(!a || !z || hvWlOver(a[0])) return;
              const r = document.createRange();
              try{ r.setStart(a[0], a[1]); r.setEnd(z[0], z[1]); }catch(e){ return; }
              const played = path.slice(0, i+1).every(y=> y.main);
              hvMvLinks.push({ ed, range:r, path, i, played });       // the whole link: what a click hits
              // drawn a text node at a time: a piece in your own color keeps it
              map.parts.forEach(pt=>{
                const a0 = Math.max(x.tk.ns, pt.at), z0 = Math.min(x.tk.e, pt.at + pt.node.nodeValue.length);
                if(z0 <= a0) return;
                const q = document.createRange();
                try{ q.setStart(pt.node, a0 - pt.at); q.setEnd(pt.node, z0 - pt.at); }catch(e){ return; }
                (hvMvOwn(pt.node, ed) ? (played ? playOwn : altOwn) : (played ? play : alt)).push(q);
              });
            });
          });
        });
      });
    }
    if(window.CSS && CSS.highlights && typeof Highlight==='function'){
      CSS.highlights.set('hv-mv', new Highlight(...play));
      CSS.highlights.set('hv-mv-alt', new Highlight(...alt));
      CSS.highlights.set('hv-mv-own', new Highlight(...playOwn));
      CSS.highlights.set('hv-mv-alt-own', new Highlight(...altOwn));
    }
  }
  function hvMvSoon(){ clearTimeout(hvMvTimer); hvMvTimer = setTimeout(hvMvRefresh, 150); }
  function hvMvHit(ed, x, y){
    return hvMvLinks.find(l=> l.ed===ed && [...l.range.getClientRects()].some(r=> x >= r.left - 1 && x <= r.right + 1 && y >= r.top && y <= r.bottom)) || null;
  }
  // the link's move on the board: the nodes it needs are made (a side line when the game
  // didn't play it), then the board steps onto it from the position before
  function hvMvGo(l, peek){          // (peek: a letter card's link, hvPeekDrop)
    if(!HV_STATE) return false;
    let n = l.ref ? hvWlNode(l.ref) : l.path[0].from;
    if(!n || n.stand) return false;
    if(!l.ref) for(let k = 0; k <= l.i; k++){ n = hvPlay(n, l.path[k].move, peek); if(!n) return false; }
    hvPeekTo = n;          // (its own scratch line stays while the board goes to the move before it)
    try{
      if(HV_STATE.cur!==n.parent) hvGoNode(n.parent);
      hvGoNode(n, { sound:true });
    } finally { hvPeekTo = null; }
    hvRevealBoard();
    hvMvRefresh();
    return true;
  }
  (function(){
    const mo = typeof MutationObserver==='function' ? new MutationObserver(hvMvSoon) : null;
    HV_MV_EDS.forEach(id=>{
      const ed = document.getElementById(id);
      if(!ed) return;
      if(mo) mo.observe(ed, { childList:true, subtree:true, characterData:true });
      ed.addEventListener('click', (e)=>{
        if(e.button!==0 || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return;
        const sel = window.getSelection();
        if(sel && !sel.isCollapsed) return;              // a drag that selected text isn't a click on a move
        const l = hvMvHit(ed, e.clientX, e.clientY);
        if(l) hvMvGo(l);
      });
      ed.addEventListener('mousemove', (e)=>{
        const on = !!hvMvHit(ed, e.clientX, e.clientY);
        if(ed._mvOn!==on){ ed._mvOn = on; ed.style.cursor = on ? 'pointer' : ''; }
      });
    });
    // the same note against another game, or the game's lines changed
    hvOnGame(()=> hvMvSoon());
  })();

