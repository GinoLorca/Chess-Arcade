  /* ---- Puzzle rating on or off (2026-12-28; the user: "I want to be able to toggle off the puzzles affecting my rating in case students want
     to try puzzles under my account, or if I'm doing something during class"). On, as always: each result counts toward your Lichess puzzle
     rating. Off: it goes out with rated:false (pzReportResult), Lichess's own unrated puzzle: no rating moves, yours or the puzzle's; it still
     goes in your history there, and the next puzzle is a new one. The switch as it stands when the result goes out is what counts. One switch
     in two places ([data-pzr-row]): the Puzzles setup and Settings > Puzzles. Kept on this device, off until it is turned on again, never part
     of a link. Puzzle Rush, practice and the puzzles from your games never move the rating, on or off ---- */
  const PZR_KEY = 'wavyChessPrepPuzzleRated';          // 'off', or nothing: on
  // this device's storage is full, so the pick couldn't be kept: it holds in this tab (a reload too), 'on' | 'off'
  let pzrHeld = '';
  try{ if(sessionStorage.getItem(PZR_KEY)==='off') pzrHeld = 'off'; }catch(e){}
  function pzRated(){
    if(pzrHeld) return pzrHeld!=='off';
    try{ return localStorage.getItem(PZR_KEY)!=='off'; }catch(e){ return true; }
  }
  function pzrSet(on){
    pzrHeld = '';
    try{ if(on) localStorage.removeItem(PZR_KEY); else localStorage.setItem(PZR_KEY, 'off'); }catch(e){}
    if(pzRated()!==on) pzrHeld = on ? 'on' : 'off';
    try{ if(pzrHeld==='off') sessionStorage.setItem(PZR_KEY, 'off'); else sessionStorage.removeItem(PZR_KEY); }catch(e){}
    pzrShow();
  }
  function pzrWord(cap){ const w = pzRated() ? 'rated' : 'unrated'; return cap ? w.charAt(0).toUpperCase()+w.slice(1) : w; }
  // everything that says which: both rows and their hints, the puzzle screen's card (pzRefreshMyRating), and the tags on the buttons that start
  // Lichess puzzles ([data-pzr], 'R' with a capital: the Puzzle Dashboard's, the tactics' Practice, a letter pair's More)
  function pzrShow(){
    const on = pzRated();
    document.querySelectorAll('[data-pzr-row] .toggle').forEach(b=>{
      const is = (b.dataset.val==='on')===on;
      b.classList.toggle('active', is);
      b.setAttribute('aria-pressed', is ? 'true' : 'false');
    });
    const hint = on ? 'Each puzzle counts toward your Lichess puzzle rating. Turn it off for class, or when someone else is solving.'
      : 'Right or wrong, your Lichess puzzle rating won\u2019t change. The puzzles still show in your history. '
        +(pzrHeld ? 'This device\u2019s storage is full, so it is off only until you close this tab.' : 'Stays off on this device until you turn it on.');
    document.querySelectorAll('[data-pzr-hint]').forEach(h=>{ if(h.textContent!==hint) h.textContent = hint; });
    document.querySelectorAll('[data-pzr]').forEach(t=>{
      const w = pzrWord(t.dataset.pzr==='R');
      if(t.textContent===w) return;
      t.textContent = w;
      const b = t.closest('button[aria-label]');
      if(b) b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/, (un)?rated: /, ', '+pzrWord()+': '));
    });
    pzRefreshMyRating();
  }
  document.querySelectorAll('[data-pzr-row]').forEach(r=> r.addEventListener('click', (e)=>{
    const b = e.target.closest('.toggle');
    if(b) pzrSet(b.dataset.val==='on');
  }));
  window.addEventListener('storage', (e)=>{ if(e.key===null || e.key===PZR_KEY) pzrShow(); });          // turned in another tab
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) pzrShow(); });
  pzrShow();

