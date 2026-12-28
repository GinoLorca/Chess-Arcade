  /* Fight-game style pre-round call-out, shared by every drill that opens
     with one. Holds the board blurred with input closed for a beat, so the
     clock and the position start on the same instant instead of handing away
     a free look, then gives control back through onStart. Returns the timer
     id so a drill can cancel it if the round is torn down early. */
  const reducedMotion = ()=> window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Slides a piece from one square to another across a board rebuild.
     `render` must be the function that redraws the board; this measures the
     piece before and after, then plays the difference backwards so the new
     element appears to travel from the old square. */
  // Where a dragged piece was let go, recorded by wireDrag just before it
  // calls onDrop and cleared at the end of that same task. A move made by
  // dragging then snaps in from under the finger instead of replaying the
  // whole trip from its start square: the piece used to vanish at the
  // drop point, reappear back where it was picked up and slide over again,
  // which on a touch screen read as the move landing late every time.
  let dragDropOrigin = null;
  function animatePieceMove(boardEl, fromIdx, toIdx, render){
    const drop = dragDropOrigin && dragDropOrigin.boardEl===boardEl && dragDropOrigin.to===toIdx ? dragDropOrigin : null;
    dragDropOrigin = null;
    const fromEl = boardEl.querySelector('[data-idx="'+fromIdx+'"] .piece-wrap');
    const before = drop ? drop.rect : (fromEl ? fromEl.getBoundingClientRect() : null);
    render();
    const toEl = boardEl.querySelector('[data-idx="'+toIdx+'"] .piece-wrap');
    if(!before || !toEl) return;
    if(reducedMotion()) return;
    const after = toEl.getBoundingClientRect();
    const dx = before.left - after.left, dy = before.top - after.top;
    if(!dx && !dy) return;
    // Anticipation stretch: the piece starts the slide elongated along its
    // own direction of travel (leading edge stretched ahead, trailing edge
    // held back) and eases back to its normal shape as it arrives -- the
    // classic animation cue that reads as fast motion, rather than a rigid
    // shape just sliding at constant speed. Computed per-move from the
    // actual dx/dy (via a rotate-scale-rotate sandwich around the piece's
    // own center) instead of a fixed keyframe, since a chess move's travel
    // angle varies move to move -- straight, diagonal, or knight-shaped --
    // and a static keyframe can't know that angle in advance. Sharing the
    // same transition/easing as the translate itself means the stretch is
    // most pronounced at the start (matching cubic-bezier(.22,1,.36,1)'s
    // fast-out shape) and has fully resolved by the time the piece
    // decelerates into place, rather than lingering after arrival.
    // A drop only travels the few pixels from the finger to the square's
    // centre, so it gets a short plain snap: no stretch, which reads as
    // fast travel and would look wrong over that distance.
    const angleDeg = Math.atan2(dy, dx) * 180/Math.PI;
    const stretch = drop ? '' : 'rotate('+angleDeg+'deg) scaleX(1.28) scaleY(.82) rotate('+(-angleDeg)+'deg)';
    toEl.style.transition = 'none';
    toEl.style.transform = 'translate('+dx+'px,'+dy+'px) '+stretch;
    void toEl.offsetWidth;                       // commit the start frame
    toEl.style.transition = drop ? 'transform .09s ease-out' : 'transform .19s cubic-bezier(.22,1,.36,1)';
    toEl.style.transform = 'translate(0,0) scale(1)';
    const done = ()=>{
      toEl.removeEventListener('transitionend', done);
      // clear the inline transform before the settle keyframes take over,
      // or the two fight each other
      toEl.style.transition = '';
      toEl.style.transform = '';
      toEl.classList.add('settle');
      setTimeout(()=>toEl.classList.remove('settle'), 340);
    };
    toEl.addEventListener('transitionend', done);
  }

  /* Drag-and-drop for boards where a piece actually moves. Click-to-move
     still works — a press that never travels more than a few pixels falls
     through to the board's own click handler. */
  // Each board that drags, with what it was wired with: wireAnnotations asks
  // whether the square under a finger is a piece that can be picked up.
  const dragBoards = new WeakMap();
  // Whether a finger resting on this square is a piece being picked up, and
  // so never a hold to draw (as in Repertoire Lab: Learn and Practice always,
  // its analysis board by a switch). A parent whose student rested a finger
  // on the piece to be moved, then moved it, got an arrow instead of the
  // move. So: on a board where pieces are played (puzzles, Puzzle Rush, a
  // game, a drill) a piece that can be moved always comes up. On a board for
  // going over a game (`opts.holdDraws`: Game Review) a rested finger still
  // draws from a piece, unless that is switched off (Settings). An empty
  // square, or a piece that can't move, draws as ever; so does a pencil.
  function pieceComesFirst(boardEl, idx, e){
    const d = dragBoards.get(boardEl);
    if(!d || (e && e.pointerType==='pen')) return false;
    const sq = boardEl.querySelector('[data-idx="'+idx+'"]');
    if(!sq || !sq.querySelector('.piece-wrap')) return false;
    let can = false;
    try{ can = !!d.canDragFrom(idx); }catch(err){ can = false; }
    if(!can) return false;
    return d.holdDraws ? !d.holdDraws() : true;
  }
  function wireDrag(boardEl, opts){
    let drag = null;
    // How far a press may travel and still be a click: a mouse's four
    // pixels; a finger's six, the same as give up a hold to draw
    // (ANNO_HOLD_SLOP) -- as in Repertoire Lab (lib/grab sureAfter).
    const DRAG_SLOP = 4;
    dragBoards.set(boardEl, opts);
    opts.cancel = ()=> teardown();      // wireAnnotations: a hold that starts drawing ends the pick-up

    // The piece goes with the pointer from the first pixel, as on lichess
    // and in Repertoire Lab (components/useCarry): pressed, it's a copy
    // sitting exactly on the piece (nothing jumps to the pointer); as it
    // travels it settles centred under the pointer over the first 0.45 of a
    // square (lib/grab carriedCentre). It used to wait for DRAG_SLOP before
    // it moved at all, and then jumped the difference.
    function place(x,y){
      const k = Math.min(1, drag.far / (drag.size * 0.45));
      drag.ghost.style.transform =
        'translate('+(x-drag.offX-drag.grabX*(1-k))+'px,'+(y-drag.offY-drag.grabY*(1-k))+'px)';
    }
    // The piece itself, out of sight under its copy from the press on (a
    // class of its own: `dragging-from` still means a drag that has begun).
    // Asked again each frame: a board redrawn mid-press (the square picked,
    // on this same pointerdown) is made of new squares.
    function lift(){
      if(!drag) return;
      const src = boardEl.querySelector('[data-idx="'+drag.from+'"]');
      if(src && !src.classList.contains('drag-lifted')) src.classList.add('drag-lifted');
    }
    function unlift(){
      boardEl.querySelectorAll('.sq.drag-lifted').forEach(s=>s.classList.remove('drag-lifted'));
    }
    function squareUnder(x,y){
      const el = document.elementFromPoint(x,y);
      const sq = el && el.closest ? el.closest('.sq') : null;
      return sq && boardEl.contains(sq) ? sq : null;
    }
    function clearHover(){
      boardEl.querySelectorAll('.sq.drag-over').forEach(s=>s.classList.remove('drag-over'));
    }
    // A pointermove can fire far faster than the screen repaints (trackpads
    // especially), and elementFromPoint forces a synchronous layout -- doing
    // that plus a hover-class DOM scan on every single event is real work
    // piling up on the main thread mid-drag, which is exactly what reads as
    // the piece lagging behind the cursor. Recording the latest position is
    // free and happens every event; the expensive hit-test and the ghost's
    // own transform are coalesced to at most once per animation frame,
    // which is also the fastest a person could ever actually see it move.
    let rafId = null, pendingX = 0, pendingY = 0;
    function paintFrame(){
      rafId = null;
      if(!drag) return;
      lift();
      place(pendingX, pendingY);
      // (Until the press is a drag there's no square to light, and no
      // hit-test to pay for.)
      if(!drag.started) return;
      clearHover();
      const over = squareUnder(pendingX, pendingY);
      if(over && drag.targets.has(Number(over.dataset.idx))) over.classList.add('drag-over');
    }
    function schedulePaint(x, y){
      pendingX = x; pendingY = y;
      if(rafId==null) rafId = requestAnimationFrame(paintFrame);
    }
    function teardown(){
      if(!drag) return;
      if(rafId!=null){ cancelAnimationFrame(rafId); rafId = null; }
      clearHover();
      const wasStarted = drag.started;
      const src = boardEl.querySelector('[data-idx="'+drag.from+'"]');
      if(src) src.classList.remove('dragging-from');
      unlift();
      if(drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
      drag = null;
      // Only for a real drag (matching onPickup, which only fires once a
      // drag actually starts) -- firing this on a plain click's teardown
      // would re-render the board (onRelease rebuilds it) before the
      // browser's own click event has fired, and a click event whose
      // target element got destroyed out from under it never reaches the
      // board's separate click-to-move handler.
      if(wasStarted && opts.onRelease) opts.onRelease();
    }

    boardEl.addEventListener('pointerdown', (e)=>{
      if(e.button!==0 || drag) return;
      const sqEl = e.target.closest('.sq');
      if(!sqEl || !boardEl.contains(sqEl)) return;
      const from = Number(sqEl.dataset.idx);
      if(!opts.canDragFrom(from)) return;
      const wrap = sqEl.querySelector('.piece-wrap');
      if(!wrap) return;
      const rect = wrap.getBoundingClientRect();
      const ghost = wrap.cloneNode(true);
      ghost.className = 'piece-wrap drag-ghost';
      ghost.style.width = rect.width+'px';
      ghost.style.height = rect.height+'px';
      document.body.appendChild(ghost);
      drag = { from, ghost, started:false, startX:e.clientX, startY:e.clientY,
               offX:rect.width/2, offY:rect.height/2,
               // where on the piece it was pressed, from its centre; how far it has gone
               grabX:e.clientX-(rect.left+rect.width/2), grabY:e.clientY-(rect.top+rect.height/2),
               far:0, size:rect.width,
               slop:e.pointerType==='mouse' ? DRAG_SLOP : ANNO_HOLD_SLOP,
               targets:new Set(opts.targetsFor(from)) };
      place(e.clientX, e.clientY);
      // Once this pointerdown's other listeners have run (one of them
      // redraws the board, to pick the square), and before anything is drawn.
      requestAnimationFrame(lift);
      try{ boardEl.setPointerCapture(e.pointerId); }catch(err){}
    });

    boardEl.addEventListener('pointermove', (e)=>{
      if(!drag) return;
      // A finger held to draw an arrow (wireAnnotations): not a piece drag.
      if(annoHoldActive){ teardown(); return; }
      const gone = Math.hypot(e.clientX-drag.startX, e.clientY-drag.startY);
      if(gone > drag.far) drag.far = gone;
      if(!drag.started && gone >= drag.slop){
        drag.started = true;
        const src = boardEl.querySelector('[data-idx="'+drag.from+'"]');
        if(src) src.classList.add('dragging-from');
        // A real drag (past the click threshold) deserves the same
        // legal-move dots a click gets -- fired only here, not on every
        // pointerdown, so it never fights the click handler's own toggle.
        if(opts.onPickup) opts.onPickup(drag.from);
      }
      // (Before it's a drag, too: the piece is with the pointer all the way.)
      schedulePaint(e.clientX, e.clientY);
    });

    function finish(e){
      if(!drag) return;
      if(!drag.started){
        // A fast flick can deliver pointerup before any pointermove ever
        // crossed DRAG_SLOP -- trackpads especially can coalesce or drop
        // intermediate move events under load, so "no move event reached
        // the threshold" is not the same as "the pointer never moved."
        // Check the release position itself before giving up on the drag,
        // or a quick real drag silently gets treated as a stray click and
        // the piece never appears to grab.
        const movedEnough = Math.hypot(e.clientX-drag.startX, e.clientY-drag.startY) >= drag.slop;
        if(!movedEnough){ teardown(); return; }   // a genuine plain click: let it through
        drag.started = true;
        const src = boardEl.querySelector('[data-idx="'+drag.from+'"]');
        if(src) src.classList.add('dragging-from');
        if(opts.onPickup) opts.onPickup(drag.from);
      }
      const over = squareUnder(e.clientX, e.clientY);
      const to = over ? Number(over.dataset.idx) : null;
      if(to!=null && drag.targets.has(to)){
        const from = drag.from;
        // The ghost's own box, measured before teardown removes it -- see
        // dragDropOrigin above animatePieceMove. Only good for this task:
        // a move applied later (a promotion pick) slides normally, since
        // the piece is back on its start square by then.
        dragDropOrigin = { boardEl, to, rect: drag.ghost.getBoundingClientRect() };
        setTimeout(()=>{ dragDropOrigin = null; }, 0);
        teardown();
        opts.onDrop(from, to);
        return;
      }
      // Not a legal square: float the piece home instead of snapping.
      const src = boardEl.querySelector('[data-idx="'+drag.from+'"] .piece-wrap');
      const ghost = drag.ghost;
      if(src && ghost && !reducedMotion()){
        const r = src.getBoundingClientRect();
        ghost.classList.add('returning');
        ghost.style.transform = 'translate('+r.left+'px,'+r.top+'px)';
        if(rafId!=null){ cancelAnimationFrame(rafId); rafId = null; }
        const d = drag;
        drag = null;
        if(opts.onRelease) opts.onRelease();
        setTimeout(()=>{
          clearHover();
          const s = boardEl.querySelector('[data-idx="'+d.from+'"]');
          if(s) s.classList.remove('dragging-from');
          // (unless another piece is in hand by now: that one's is its own)
          if(!drag) unlift();
          if(ghost.parentNode) ghost.parentNode.removeChild(ghost);
        }, 170);
        return;
      }
      teardown();
    }
    boardEl.addEventListener('pointerup', finish);
    boardEl.addEventListener('pointercancel', ()=> teardown());
    // Safety net: setPointerCapture can silently fail or get revoked mid-
    // gesture (seen in the wild on trackpads, especially Safari/macOS), and
    // when that happens the release event never reaches boardEl's own
    // listeners above -- drag is left stuck non-null forever, which the
    // pointerdown handler's `|| drag` guard then reads as "already
    // dragging" and silently ignores every future grab on this board until
    // a full reload. document-level listeners still see the release (it
    // always bubbles to document regardless of where capture landed), so
    // they can force the same finish/teardown even when boardEl's own
    // listeners never fired. A normal, successful drag already nulls
    // `drag` inside finish/teardown before the event finishes bubbling
    // here, so the `if(drag)` guard makes this a true no-op in that case.
    document.addEventListener('pointerup', (e)=>{ if(drag) finish(e); });
    document.addEventListener('pointercancel', ()=>{ if(drag) teardown(); });

    // A completed drag must not also fire the board's click-to-move handler.
    boardEl.addEventListener('click', (e)=>{
      if(drag && drag.started){ e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
  }

