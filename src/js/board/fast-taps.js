  // Fast taps on every board. iOS Safari only fires `click` 50-80ms after
  // the finger lifts (measured in the iPhone simulator; touch-action:
  // manipulation didn't shorten it), and every tap-to-move, and every
  // tap drill like Coordinates, runs on that click. For a touch or pencil
  // TAP on a .board -- moved less than wireDrag's 4px slop, so it can
  // never also be a drag -- the click is fired right at pointerup instead,
  // and the browser's own late one is swallowed when it arrives near the
  // same spot. Mouse and trackpad clicks are untouched.
  (function fastBoardTaps(){
    const TAP_SLOP = ANNO_HOLD_SLOP, TAP_MAX_MS = 600, SWALLOW_MS = 700, SWALLOW_PX = 30;     // a finger's six pixels, as a hold to draw and a pick-up allow
    let down = null, sentAt = -Infinity, sentX = 0, sentY = 0;
    document.addEventListener('pointerdown', (e)=>{
      down = null;
      if((e.pointerType!=='touch' && e.pointerType!=='pen') || !e.isPrimary || e.button!==0) return;
      const board = e.target && e.target.closest ? e.target.closest('.board') : null;
      if(board) down = { x:e.clientX, y:e.clientY, t:e.timeStamp };
    }, true);
    document.addEventListener('pointercancel', ()=>{ down = null; }, true);
    // Bubble phase on document: runs after the board's own pointerup
    // handlers (wireDrag's included), exactly where the native click would
    // otherwise come later.
    document.addEventListener('pointerup', (e)=>{
      const d = down; down = null;
      if(!d || (e.pointerType!=='touch' && e.pointerType!=='pen')) return;
      // The lift that ends a held-finger drawing (wireAnnotations) isn't a tap.
      if(annoHoldActive || performance.now()-annoHoldEndedAt < 100) return;
      if(Math.hypot(e.clientX-d.x, e.clientY-d.y) >= TAP_SLOP || e.timeStamp-d.t > TAP_MAX_MS) return;
      const target = document.elementFromPoint(e.clientX, e.clientY);
      if(!target || !target.closest || !target.closest('.board')) return;
      sentAt = performance.now(); sentX = e.clientX; sentY = e.clientY;
      target.dispatchEvent(new MouseEvent('click', {
        bubbles:true, cancelable:true, view:window, clientX:e.clientX, clientY:e.clientY, button:0
      }));
    });
    window.addEventListener('click', (e)=>{
      if(!e.isTrusted || performance.now()-sentAt > SWALLOW_MS) return;
      if(Math.hypot(e.clientX-sentX, e.clientY-sentY) > SWALLOW_PX) return;
      sentAt = -Infinity;                  // one native click per synthetic one
      e.stopImmediatePropagation();
      e.preventDefault();
    }, true);
  })();

