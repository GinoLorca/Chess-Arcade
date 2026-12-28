  /* ================= FLOATING CONTROLS STAY OFF THE PAGE =================
     (2026-12-22; the CSS: "The floating controls stay off the page".) One frame after every scroll, every change of the page's
     size and every press of the Friends pill, the page's blocks (the header, and each block of the view on show: a card's edge
     counts, not only its words) are measured against the floating controls:
       fab-under (on <html>): a block can scroll under the home button or the gear (it reaches across one, and the page scrolls
         far enough to bring it up there). Elsewhere (a wide window's margin, a page that does not scroll) nothing changes.
       fab-away: there, scrolling down (8px of travel, past the page's first 8px): the corner buttons step aside.
       fab-bar: there, scrolled down and not going down (scrolling up, or a page opened part way down): the bar. Not while a
         column that stays put (position:sticky, a wide review's or drill's) is up at the top, where the bar would cover it:
         then the buttons come back as they were.
       fl-tuck (on the Friends pill, or the Lichess activity chip at a phone's bottom left): a block is under it, or 6px from
         it. Never while its list is open, while it is dragged, or once it was moved by hand (where it was put is the user's).
       fl-room (on <html>, with --fl-room on the view): a page that scrolls and would end under one of them gets the room it
         needs below its end, and 8px, so it is back at the end of every page. (Held while one is dragged or the Info box's
         strip is up, which keeps its own room.) */
  (function(){
    const root = document.documentElement, wrap = document.getElementById('wrap');
    const home = document.getElementById('home-fab'), gear = document.getElementById('settings-fab'), info = document.getElementById('ib-fab');
    const btns = [home, info, gear].filter(Boolean);
    const pill = document.getElementById('friends-widget'), tab = document.getElementById('friends-tab'), chip = document.getElementById('lichess-activity-widget');
    if(!wrap || !btns.length) return;
    const bar = document.createElement('div'); bar.id = 'fab-bar'; bar.setAttribute('aria-hidden', 'true');
    if(btns[0].parentNode===document.body) document.body.insertBefore(bar, btns[0]); else document.body.appendChild(bar);
    let wy = window.scrollY, py = wy, down = false, away = false, raf = 0, roomed = null;
    const set = (el, c, on)=>{ if(el.classList.contains(c)!==on) el.classList.toggle(c, on); };
    const rect = (e)=>{ if(!e || e.hidden || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return r.width >= 1 && r.height >= 1 ? r : null; };
    const fixed = (e)=> rect(e) && getComputedStyle(e).position==='fixed' ? e.getBoundingClientRect() : null;
    const xs = (a, r)=> a.L < r.right - 1 && a.R > r.left + 1;
    function run(){
      raf = 0;
      const y = window.scrollY, step = y - py, view = wrap.querySelector(':scope > .view.active');
      py = y;
      if(step > 0) down = true; else if(step < 0) down = false;
      // the blocks: where they are now (now), and in the page's own terms (flow: not the ones that stay put)
      const now = [], flow = [];
      let stuck = false;
      for(const c of [...wrap.children].filter(c=> c!==view).concat(view ? [...view.children] : [])){
        const r = rect(c); if(!r) continue;
        const pos = getComputedStyle(c).position;
        if(pos==='fixed') continue;
        now.push({ L:r.left, R:r.right, T:r.top, B:r.bottom });
        if(pos==='sticky'){ if(r.top < 64 && r.bottom > 0) stuck = true; continue; }
        flow.push({ L:r.left, R:r.right, T:r.top + y, B:r.bottom + y });
      }
      const room = view && roomed===view ? (parseFloat(view.style.getPropertyValue('--fl-room')) || 0) : 0;
      const max = Math.max(0, root.scrollHeight - window.innerHeight), max0 = Math.max(0, max - room);
      // the corner buttons: home and the gear (Info sits between them, or under the gear, and goes with them)
      const tops = [home, gear].map(fixed).filter(Boolean);
      if(!tops.length){ const r = fixed(info); if(r) tops.push(r); }
      const under = max > 8 && tops.some(b=> flow.some(c=> xs(c, b) && c.T - max < b.bottom));
      if(y <= 8 || !under){ wy = y; away = false; }
      else if(Math.abs(y - wy) >= 8){ away = y > wy; wy = y; }
      set(root, 'fab-under', under);
      set(root, 'fab-away', away);
      set(root, 'fab-bar', under && !away && !down && y > 8 && !stuck);
      // the Friends pill and the activity chip at a phone's bottom left
      let need = 0, hold = root.classList.contains('ib-strip');
      for(const [w, g] of [[pill, tab || pill], [chip, chip]]){
        if(!w) continue;
        if(w.classList.contains('dragging')) hold = true;
        const free = !w.style.left && !w.classList.contains('dragging') && !(w===chip && window.innerWidth >= 768);
        const r = free && getComputedStyle(w).position==='fixed' ? rect(g) : null;
        set(w, 'fl-tuck', !!r && !(w===pill && w.classList.contains('open')) && now.some(c=> xs(c, r) && c.T < r.bottom + 6 && c.B > r.top - 6));
        if(r && max0 > 8) for(const c of flow) if(xs(c, r)) need = Math.max(need, c.B - max0 - (r.top - 8));
      }
      const want = hold ? room : need > 0 ? Math.ceil(need / 4) * 4 : 0;
      if(want!==room || (want && roomed!==view)){
        if(roomed && roomed!==view) roomed.style.removeProperty('--fl-room');
        if(view && want){ view.style.setProperty('--fl-room', want + 'px'); roomed = view; }
        else{ if(view) view.style.removeProperty('--fl-room'); roomed = null; }
        set(root, 'fl-room', !!want);
      }
    }
    const soon = ()=>{ if(!raf) raf = requestAnimationFrame(run); };
    window.addEventListener('scroll', soon, { passive:true });
    window.addEventListener('resize', soon);
    // (#wrap keeps the window's height and the page runs out of it: the header and the views are watched themselves)
    try{ const ro = new ResizeObserver(soon); for(const c of wrap.children) ro.observe(c); }catch(e){}
    document.addEventListener('focusin', (e)=>{ if(btns.includes(e.target) && (away || down)){ away = false; down = false; wy = window.scrollY; soon(); } });
    if(pill) pill.addEventListener('click', ()=> setTimeout(soon, 0));
    soon();
  })();

