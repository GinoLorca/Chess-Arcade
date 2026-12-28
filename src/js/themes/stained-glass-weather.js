  /* ============ STAINED GLASS: THE WEATHER (2026-12-06) ============
     The real weather in Midtown Manhattan (Open-Meteo's current conditions at 40.76, -73.99: no key, no account, nothing
     of the user's sent; at most every 30 minutes while the page is shown and the theme is on; the last answer kept on this
     device for 3 hours), or the one picked in Settings > Weather. Cloudy: a gray sky behind the window, the sun or moon
     hidden, the light through the glass weak and diffuse, no stars. Rain: that, beads on the window's glass and a few
     drops running down. Snow: that, and flakes falling behind the glass. The sky, the beads and the flakes are #sg-wx, a
     layer over the rose's glass only (its mask the openings); the drops and flakes move by composited animations alone,
     and only between games: still on every screen with a board (sgWxHold, from showView) and with reduced motion;
     nothing per move. */
  const SG_WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=40.76&longitude=-73.99&current=weather_code,cloud_cover';
  const SG_WX_FIXED = { clear:{ kind:'clear', cover:0 }, partly:{ kind:'partly', cover:.5 }, cloudy:{ kind:'cloudy', cover:1 }, rain:{ kind:'rain', cover:1 }, snow:{ kind:'snow', cover:1 } };
  const SG_WX_NAME = { clear:'clear', partly:'partly cloudy', cloudy:'cloudy', rain:'rain', snow:'snow' };
  const SGW = { at:0, busy:false, data:null, el:null, ui:false, kind:'' };
  // WMO weather codes (Open-Meteo): 0-1 clear, 2 partly cloudy, 3 overcast, 45/48 fog, 51-67 drizzle and rain, 71-77
  // snow, 80-82 showers, 85-86 snow showers, 95-99 thunderstorms (shown as rain: no flashes)
  function sgWxKind(code, cloud){
    code = +code; cloud = cloud==null || isNaN(+cloud) ? (code >= 3 ? 100 : code * 30) : +cloud;
    if((code >= 71 && code <= 77) || code===85 || code===86) return { kind:'snow', cover:1 };
    if((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return { kind:'rain', cover:1 };
    if(code===45 || code===48 || code===3 || cloud >= 85) return { kind:'cloudy', cover:1 };
    if(code===2 || cloud >= 45) return { kind:'partly', cover:.5 };
    return { kind:'clear', cover:0 };
  }
  function sgWxPref(){ let v = 'live'; try{ v = lookPrefs.sgWeather; }catch(e){} return SG_WX_FIXED[v] || v==='live' ? v : 'live'; }
  function sgWxLoad(){
    if(SGW.data) return SGW.data;
    try{ const d = JSON.parse(localStorage.getItem('sgWeatherNow') || 'null'); if(d && d.t && Date.now() - d.t < 3 * 36e5) SGW.data = d; }catch(e){}
    return SGW.data;
  }
  function sgWx(){
    if(typeof window.__sgWxFn==='function') return window.__sgWxFn();      // the kit's
    const p = sgWxPref(); if(p!=='live') return SG_WX_FIXED[p];
    const d = sgWxLoad(); return d ? sgWxKind(d.code, d.cloud) : SG_WX_FIXED.clear;
  }
  function sgWxFetch(){
    if(sgWxPref()!=='live' || SGW.busy || document.hidden || typeof window.__sgWxFn==='function') return;
    const d = sgWxLoad(); if(d && Date.now() - d.t < 30 * 6e4) return;
    if(Date.now() - SGW.at < 10 * 6e4) return;                           // a try that failed waits 10 minutes
    SGW.busy = true; SGW.at = Date.now();
    fetch(SG_WX_URL, { cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer' }).then((r)=> r.ok ? r.json() : null).then((j)=>{
      const c = j && j.current; if(!c || c.weather_code==null) return;
      const before = sgWx().kind;
      SGW.data = { code:+c.weather_code, cloud:+c.cloud_cover, t:Date.now() };
      try{ localStorage.setItem('sgWeatherNow', JSON.stringify(SGW.data)); }catch(e){}
      sgWxUi();
      if(sgWx().kind!==before && document.documentElement.getAttribute('data-skin')==='glass' && !sgHeld()) sgLight(true);
    }).catch(()=>{}).finally(()=>{ SGW.busy = false; });
  }
  // the layer (made once) and the weather's name on the page's root (written only when it changes)
  function sgWxApply(w){
    const R = document.documentElement, k = w ? w.kind : '';
    if(!w){ if(R.hasAttribute('data-sg-wx')) R.removeAttribute('data-sg-wx'); SGW.kind = ''; return; }
    if(!SGW.el){
      const el = document.createElement('div'); el.id = 'sg-wx'; el.setAttribute('aria-hidden', 'true');
      el.innerHTML = "<i class='wx-sky'></i><i class='wx-beads'></i><i class='wx-rain wx-r1'></i><i class='wx-rain wx-r2'></i><i class='wx-snow wx-s1'></i><i class='wx-snow wx-s2'></i>";
      (SG.sun && SG.sun.parentNode ? SG.sun.after(el) : document.body.prepend(el)); SGW.el = el;
    }
    if(SGW.kind!==k){ R.setAttribute('data-sg-wx', k); SGW.kind = k; }
    sgWxHold();
  }
  // the drops and flakes move only between games: on any screen with a board (the review, the drills, puzzles, live
  // games: the views named play-*) they hold still where they are (measured: moving, they cost every step of a review
  // 8-13% more main-thread work at 4x; held, nothing)
  function sgWxHold(){ if(SGW.el){ let h = false; try{ h = String(currentView).indexOf('play')===0; }catch(e){} if(SGW.el.hasAttribute('data-hold')!==h) SGW.el.toggleAttribute('data-hold', h); } }
  // Settings > Weather (shown with this theme only): Live (Midtown Manhattan) / Clear / Cloudy / Rain / Snow
  function sgWxUi(){
    const f = document.getElementById('sg-wx-field'); if(!f) return;
    const on = document.documentElement.getAttribute('data-skin')==='glass';
    if((f.style.display==='none')===on) f.style.display = on ? '' : 'none';
    if(!on) return;
    const row = document.getElementById('sg-wx-row'), hint = document.getElementById('sg-wx-hint'), p = sgWxPref();
    if(!SGW.ui){
      SGW.ui = true;
      row.querySelectorAll('.toggle').forEach((b)=> b.addEventListener('click', ()=>{ lookPrefs.sgWeather = b.dataset.val; try{ saveLookPrefs(); }catch(e){} sgLight(true); }));
    }
    row.querySelectorAll('.toggle').forEach((b)=>{ const a = b.dataset.val===p; b.classList.toggle('active', a); b.setAttribute('aria-pressed', a ? 'true' : 'false'); });
    const d = sgWxLoad(), mins = d ? Math.max(0, Math.round((Date.now() - d.t) / 6e4)) : 0;
    const t = p!=='live' ? 'Always ' + SG_WX_NAME[p] + ' in this theme, on this device.'
      : d ? 'The weather in Midtown Manhattan, New York: ' + SG_WX_NAME[sgWxKind(d.code, d.cloud).kind] + ' (checked ' + (mins < 2 ? 'just now' : mins + ' minutes ago') + ').'
      : 'The weather in Midtown Manhattan, New York (clear until it is checked).';
    if(hint && hint.textContent!==t) hint.textContent = t;
  }

  // the clock boards hold the light still for as long as they are open
  function sgHeld(){ try{ return currentView==='play-online' || currentView==='play-rush'; }catch(e){ return false; } }
  function sgWrite(which, text){
    const el = SG[which], key = which==='board' ? 'kBoard' : which==='sky' ? 'kSky' : 'kCards';
    if(!el || SG[key]===text) return;
    el.textContent = text; SG[key] = text; if(which==='board') SG.writes++;
  }
  function sgPaint(){
    const s = sgState(), B = ':root[data-skin="glass"] .board:not(.arena):not(.nb-board):not(.plaque-board)::before';
    // the light is its own layer (each full board's ::before, between the panes and the squares): an update rewrites only
    // the light, never the panes' drawing (the board's own background, written once per day or night by the theme's CSS)
    const key = [s.night, sgMap(s).m.join(), Math.round(s.el * 100), Math.round(s.lit * 100), Math.round(s.low * 100), s.wx.kind].join('|');
    sgWxApply(s.wx);
    let board = SG.boardText;
    if(key!==SG.boardKey || !board){
      board = B + '{ background-image:' + sgBoard(s, false) + '; }\n'
        + ':root[data-skin="glass"] :is(#ol-board, #rush-board)::before{ background-image:' + sgBoard(s, true) + '; }\n';
      SG.boardKey = key; SG.boardText = board;
    }
    sgWrite('board', board); sgWrite('sky', sgSky(s)); sgWrite('cards', sgCardLight(s));
    SG.state = s; SG.paints++;
  }
  function sgLight(force){
    const on = document.documentElement.getAttribute('data-skin')==='glass';
    clearTimeout(SG.timer); SG.timer = 0;
    if(!on){ sgWrite('board', ''); sgWrite('sky', ''); sgWrite('cards', ''); SG.state = null; try{ sgPil(false); }catch(e){} try{ sgWxApply(null); sgWxUi(); }catch(e){} return; }
    if(!SG.board){
      SG.board = document.createElement('style'); SG.board.id = 'sg-light';
      SG.sky = document.createElement('style'); SG.sky.id = 'sg-sky';
      SG.cards = document.createElement('style'); SG.cards.id = 'sg-cards';
      document.head.append(SG.board, SG.sky, SG.cards);
    }
    if(!SG.sun){ SG.sun = document.createElement('div'); SG.sun.id = 'sg-sun'; SG.sun.setAttribute('aria-hidden', 'true'); document.body.prepend(SG.sun); }
    const still = !!(SG.mq && SG.mq.matches);
    try{ sgPil(true); }catch(e){}
    try{ sgWxFetch(); sgWxUi(); sgWxHold(); }catch(e){}
    if(force || !SG.kBoard || (!document.hidden && !sgHeld() && !still)) sgPaint();
    if(still) return;
    SG.timer = setTimeout(()=> sgLight(false), 60250 - Date.now() % 60000);
  }
  document.addEventListener('visibilitychange', ()=>{
    if(document.hidden){ SG.hiddenAt = Date.now(); return; }
    if(document.documentElement.getAttribute('data-skin')!=='glass') return;
    const still = !!(SG.mq && SG.mq.matches);
    if(still){ if(Date.now() - SG.hiddenAt > 60000) sgLight(true); return; }
    sgLight(false);
  });
  // the header's bloom follows the header's place when the window changes size (a quarter second after the last change)
  window.addEventListener('resize', ()=>{
    if(SG.rz || !SG.sky || document.documentElement.getAttribute('data-skin')!=='glass') return;
    SG.rz = setTimeout(()=>{ SG.rz = 0; if(document.documentElement.getAttribute('data-skin')==='glass' && SG.state && !sgHeld()){ sgWrite('sky', sgSky(SG.state)); sgWrite('cards', sgCardLight(SG.state)); } if(SGP.owner) sgPilPlace(SGP.owner); }, 250);
  });
  // reduced motion switched on or off while the page is open: one fresh picture, then the minute's update or none
  try{ SG.mq.addEventListener('change', ()=>{ if(document.documentElement.getAttribute('data-skin')==='glass') sgLight(true); }); }catch(e){}

