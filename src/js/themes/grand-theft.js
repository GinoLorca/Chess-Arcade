  /* ============ GRAND THEFT: THE TIME OF DAY (2026-12-07) ============
     The theme's backdrop is one of the user's three pictures: Day the morning, Twilight the twilight, Night the night
     (2026-12-07, the user: with Day following the clock, after dark "it seemed like there's two nighttime themes"); with
     System, by the real clock: twilight from 35 min before sunrise to
     half an hour after it, morning through the day, twilight again from an hour and a quarter before sunset to 45 min
     after it, night after that. One attribute on the root (data-nn-time; the CSS picks the picture, and the Night
     appearance keeps the night picture whatever the hour), written only when the time of day changes: a timer to the
     next change (at most half an hour, so a sleep or a clock change is caught), and a look when the page is shown again.
     During a live game on this theme it waits: a minute, then it looks again. */
  const NN_T = { timer:0 };
  function nnNow(){ return typeof window.__nnClockFn==='function' ? window.__nnClockFn() : new Date(); }      // the kit's frozen clock, else now
  // the hours each time of day begins (local hours): twilight, morning, twilight, night. The sun's hours as Stained Glass's
  // sgDay works them out (the same latitude, 40.76, and summer time)
  function nnBounds(d){
    const y0 = new Date(d.getFullYear(), 0, 1), n = Math.floor((d - y0) / 864e5) + 1;
    const dec = -23.44 * Math.cos(2 * Math.PI * (n + 10) / 365) * Math.PI / 180, lat = 40.76 * Math.PI / 180;
    const half = Math.acos(Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(dec)))) * 12 / Math.PI;
    const jan = y0.getTimezoneOffset(), jul = new Date(d.getFullYear(), 6, 1).getTimezoneOffset();
    const noon = 12 + (d.getTimezoneOffset() < Math.max(jan, jul) ? 1 : 0);
    return [noon - half - .6, noon - half + .5, noon + half - 1.25, noon + half + .75];
  }
  function nnTime(){
    clearTimeout(NN_T.timer); NN_T.timer = 0;
    const root = document.documentElement, d = nnNow(), h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600, b = nnBounds(d);
    // Settings > Appearance: Twilight and Day each keep their own picture (the Night appearance's is the CSS's); System by the clock
    let pin = ''; try{ if(!root.classList.contains('rl-embed')) pin = lookPrefs.dayNight==='twilight' ? 'twilight' : lookPrefs.dayNight==='day' ? 'morning' : ''; }catch(e){}
    const slot = pin ? pin : h < b[0] ? 'night' : h < b[1] ? 'twilight' : h < b[2] ? 'morning' : h < b[3] ? 'twilight' : 'night';
    let held = false;
    try{ held = root.getAttribute('data-skin')==='neon' && root.hasAttribute('data-nn-time') && (currentView==='play-online' || currentView==='play-rush'); }catch(e){}
    if(!held && root.getAttribute('data-nn-time')!==slot) root.setAttribute('data-nn-time', slot);
    const next = b.find((x)=> x > h), wait = held ? 60000 : ((next===undefined ? b[0] + 24 : next) - h) * 36e5 + 5000;
    NN_T.timer = setTimeout(nnTime, Math.min(wait, 30 * 60000));
  }
  /* The moving sky (round 6, 2026-12-07): the clouds, the sun, the boat, the helicopter and the cut-outs that lie over
     them, made once (the theme's CSS shows them with this theme only: #nn-sky). It runs on every screen, games too
     (2026-12-07, the user: "the helicopter is not too distracting, and the boat passing is not too distracting... allow that during real games, during solving puzzles, and through drills... just allow it through all parts of the app"). */
  const NN_SKY = { el:null };
  function nnSky(){
    if(NN_SKY.el || !document.body) return;
    const el = document.createElement('div'); el.id = 'nn-sky'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = "<div class='nn-box'><i class='nn-glow'></i><i class='nn-rayw'><i class='nn-rays'></i></i><i class='nn-sun'></i><i class='nn-ar-s1'></i><i class='nn-ar-s2'></i><i class='nn-ar-s3'></i><i class='nn-ar-s4'></i>"
      + [1, 2, 3, 4, 5, 6].map((k)=> "<i class='nn-c" + k + "'></i>").join('')
      + "<i class='nn-far'></i><i class='nn-wr nn-wr1'></i><i class='nn-wr nn-wr2'></i><i class='nn-wr nn-wr3'></i><i class='nn-wr nn-wr4'></i><i class='nn-wg'></i><i class='nn-wt-c'></i><i class='nn-wt-f nn-wt-f1'></i><i class='nn-wt-f nn-wt-f2'></i><i class='nn-wt-f nn-wt-f3'></i><i class='nn-wt-g'></i><i class='nn-wt-o'></i>"
      + "<i class='nn-hw'><i class='nn-heli'><i class='nn-beam'></i><i class='nn-hb'></i><i class='nn-rotor'></i><i class='nn-glare'></i></i></i>"
      + "<i class='nn-fg'></i><i class='nn-ar-n'></i><i class='nn-fr-w nn-fr-w1'></i><i class='nn-fr-w nn-fr-w2'></i><i class='nn-fr-w nn-fr-w3'></i><i class='nn-fr-tr'><i class='nn-fr-ts1'></i><i class='nn-fr-ts2'></i></i><i class='nn-fr-b nn-fr-b1'></i><i class='nn-fr-b nn-fr-b2'></i><i class='nn-fr-g nn-fr-g1'></i><i class='nn-fr-g nn-fr-g2'></i><i class='nn-fr-bloom'></i><i class='nn-pmw nn-pmw1'></i><i class='nn-pmw nn-pmw2'></i><i class='nn-pmw nn-pmw3'></i><i class='nn-pmw nn-pmw4'></i><i class='nn-pm nn-pm1'><i><i></i></i></i><i class='nn-pm nn-pm2'><i><i></i></i></i><i class='nn-pm nn-pm3'><i><i></i></i></i><i class='nn-pm nn-pm4'><i><i></i></i></i><i class='nn-pm nn-pm5'><i><i></i></i></i><i class='nn-pm nn-pm6'><i><i></i></i></i><i class='nn-bw'><i class='nn-boat'><i class='nn-brf'></i><i class='nn-bwk'></i><i class='nn-bk'><i class='nn-bh'></i></i><i class='nn-bfm'></i></i></i><i class='nn-lane'></i><i class='nn-rdw'><i class='nn-rds'></i></i><i class='nn-rdh'></i><i class='nn-rd1'></i><i class='nn-rd2'></i><i class='nn-rd3'></i><i class='nn-ca-gw'><i class='nn-ca-g1'></i></i><i class='nn-ca-g2'></i><i class='nn-ca-g3'></i><i class='nn-ca-tl'></i></div>";
    document.body.prepend(el); NN_SKY.el = el; nnSkyHold();
    // a pass is over when its carrier's own animation ends (a pass held still on a board screen ends later, never cut short)
    el.addEventListener('animationend', (e)=>{
      for(const k in NN_PASS) if(e.animationName===NN_PASS[k].anim && el.hasAttribute('data-' + k)){
        el.removeAttribute('data-' + k); nnPass(k, Math.max(10000, NN_PASS[k].every * 1000 - (Date.now() - NN_PASS[k].at)));
      }
    });
    for(const k in NN_PASS) nnPass(k, NN_PASS[k].first * 1000);
  }
  /* The helicopter and the boat come by on their own clocks (the user: the helicopter once every 10 minutes, the clouds
     always moving, "those animations should not be interlocked"): a pass shows its carrier (data-heli / data-boat on
     #nn-sky) and its animations run once; between passes nothing of it runs (display:none). A pass that falls due in a
     hidden tab, with reduced motion or another theme waits 20 s and tries again (on any screen: no screen holds now).
     One timer each, no frame loop. */
  const NN_PASS = { heli:{ first:60, every:600, anim:'nn-hw' }, boat:{ first:25, every:230, anim:'nn-bs' } };
  function nnPass(k, delay){
    clearTimeout(NN_PASS[k].t);
    NN_PASS[k].t = setTimeout(()=>{
      const el = NN_SKY.el; if(!el || !el.isConnected) return;
      let calm = false; try{ calm = matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
      if(document.documentElement.getAttribute('data-skin')!=='neon' || el.hasAttribute('data-hold') || document.hidden || calm){ nnPass(k, 20000); return; }
      NN_PASS[k].at = Date.now(); el.setAttribute('data-' + k, '');
    }, delay);
  }
  function nnSkyHold(){
    const el = NN_SKY.el; if(!el) return;
    // No screen holds the sky any more (2026-12-07, the user, after seeing the passes on the review: "allow it through
    // all parts of the app"; before, live games, bot games, Rush and the drills held it). The hook stays, so a hold
    // could come back here alone; it now only clears a data-hold left by an older page.
    if(el.hasAttribute('data-hold')) el.removeAttribute('data-hold');
  }
  /* The stamp (2026-12-07, the user's word: "Wasted"): a Play Online game on this theme that ends in checkmate is stamped
     across the final board in rubber-stamp ink, WASTED when you are mated, CHECKMATE when you mate (the theme's CSS
     draws it: .nn-stamp, and #nn-ink, a flash of the ink round the screen, gone when its animation ends). After a few
     seconds the stamp fades away (the user: so the final position shows) and is taken off the board. Called from
     olFinishGame: true when it stamped, and the end box then waits for it. */
  function nnStamp(R){
    if(document.documentElement.getAttribute('data-skin')!=='neon' || !R || R.status!=='mate' || !R.winner) return false;
    const b = document.getElementById('ol-board'); if(!b) return false;
    const mine = R.winner===(R.color==='white' ? 'w' : 'b');
    b.querySelectorAll('.nn-stamp').forEach((x)=> x.remove());
    const s = document.createElement('div'); s.className = 'nn-stamp' + (mine ? ' nn-mate' : ''); s.setAttribute('aria-hidden', 'true');
    s.addEventListener('animationend', (e)=>{ if(e.animationName==='nn-unstamp') s.remove(); });
    b.appendChild(s);
    const old = document.getElementById('nn-ink'); if(old) old.remove();
    const k = document.createElement('div'); k.id = 'nn-ink'; if(mine) k.className = 'nn-mate'; k.setAttribute('aria-hidden', 'true');
    k.addEventListener('animationend', ()=> k.remove());
    let calm = false; try{ calm = matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
    if(!calm) document.body.appendChild(k);
    return true;
  }
  nnSky();
  nnTime();
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) nnTime(); });

