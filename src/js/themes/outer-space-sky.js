  /* ============ OUTER SPACE: THE SPACE STATION'S SKY (2026-12-29) ============
     The user: "I want to add like the live feed of the International Space Station in the background... I don't want it just
     a loop, but I definitely want like a feed coming from NASA. Or... a moving space station in the background with the Earth
     in the background as well, the moon, and some glistening stars as well."
     One layer behind the page (#os-sky, made once, for this theme only), from back to front: the stars, some of them
     glistening; the moon as it is tonight; Earth under the station, live (outer-space-earth.js: a worker with a canvas of
     its own); and the station, a photograph of the real one (NASA/Roscosmos iss056e201248, taken from a Soyuz on October 4,
     2018), drifting where the page leaves room for it. Everything on the page's side moves by composited animations alone
     (transform, opacity), nothing per move and no frame loop; a hidden page stops all of it. With a board on the screen
     (every view named play*) the view looks further down, and the board itself is glass (outer-space-sky.css).
     Settings > Space station: Live, Still (the same sky held still) or Off (the theme's plain stars). Without a network, or
     where the browser can't draw it, a picture made from the same NASA photographs stands in for the live Earth.
     Outside requests, with this theme on only: NASA's picture tiles (GIBS), the station's orbit (CelesTrak, once a day at
     most) and, with Settings open, the name of the country under it (wheretheiss.at). Nothing of the user's is sent. */
  const OS_ART = { station:'data:image/webp;base64,@@b64:data/outer-space/station.webp@@', moon:'data:image/webp;base64,@@b64:data/outer-space/moon.webp@@', earth:'data:image/webp;base64,@@b64:data/outer-space/earth.webp@@' };
  const OS_LIVE = 'https://www.youtube.com/playlist?list=PL2aBZuCeDwlQMf6xMgQAUAY_nbHAgW5jz';      // NASA's "Space Station Views": the station's own cameras
  const OS_ORBIT = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE';
  const OS_TLE = '1 25544U 98067A   26362.66833197  .00006687  00000+0  12486-3 0  9992\n2 25544  51.6325  57.4853 0006473 177.5750 182.5272 15.50035822601902';
  const OS_VIEW = { km:420, yaw:152, roll:6, fov:66, gain:.8 };      // the camera: how high, turned from the way the station flies, the horizon's tilt, how wide
  const OS = { el:null, wk:null, cv:null, orbit:null, orbitAt:0, tried:0, live:false, no:0, noAt:0, run:false, stopAt:0, timer:0, slow:0, size:'', ui:false, place:null, room:null, fly:0, look:0, mq:null };
  try{ OS.mq = matchMedia('(prefers-reduced-motion: reduce)'); }catch(e){}
  function osNow(){ return typeof window.__osClockFn==='function' ? window.__osClockFn() : Date.now(); }      // the kit's frozen clock, else now
  function osPref(){ let v = 'live'; try{ v = lookPrefs.osView; }catch(e){} return v==='still' || v==='off' ? v : 'live'; }
  function osOn(){ const R = document.documentElement; return R.getAttribute('data-skin')==='outerspace' && !R.hasAttribute('data-custom-bg') && osPref()!=='off' && !osLong(); }
  function osLong(){ return window.parent!==window && innerHeight > (screen.height || 1e9) * 1.2; }      // a frame as long as its page (Repertoire Lab has them, up to 30,000 px): no window to look out of, so the plain stars
  function osShut(){ try{ const f = window.frameElement; return !!f && !f.getClientRects().length; }catch(e){ return false; } }      // a frame that is put away (Repertoire Lab keeps its review so): Safari leaves it its size
  function osBoard(){ return String(currentView).indexOf('play')===0; }      // a screen with a board one plays on
  function osFps(){ return osBoard() ? 6 : 10; }      // pictures a second: the ground moves 3 to 9 px in that time, so more would look the same
  function osStill(){ return osPref()==='still' || !!(OS.mq && OS.mq.matches); }

  // the glistening ones: [left %, top %, size px, seconds, start, 1 = with a four-point glint]; most stand where the page leaves room
  const OS_STARS = [[3.4,7,15,7.3,.1,1],[7.6,33,2.2,4.9,.5],[1.8,46,2.6,6.1,.2],[13.2,5.5,2.4,5.3,.7],[16.4,24,2,7.9,.35],[11.8,52,17,9.1,.6,1],[4.9,60,2.2,5.7,.9],[17.6,41,2.4,6.7,.15],
    [24,3.2,2.2,8.3,.4],[33,8.4,2.6,5.1,.8],[41.5,2.6,13,8.7,.25,1],[52,6.8,2.2,6.3,.55],[60.5,3.1,2.4,7.1,.05],[69,8.8,2,5.9,.65],[76,3.8,2.6,6.9,.3],
    [82.6,13,16,8.1,.45,1],[88,5.4,2.4,5.5,.85],[93.4,17.5,2.6,7.7,.12],[97.2,9.2,2.2,6.5,.72],[84.4,29,2.2,5.2,.22],[96.4,33.5,18,9.7,.5,1],[90.6,40,2.4,6.2,.92],[86.2,68,2.2,7.4,.38],[97.8,62,2.6,5.8,.6],[45,47,2.2,8.9,.7],[57,58,14,9.4,.33,1]];

  // the moon as it is tonight: NASA's map of its near side, lit from where the sun stands
  function osMoonAt(ms){      // how far it has gone from the sun, in degrees: 0 new, 90 half (growing), 180 full, 270 half (shrinking)
    const D = Math.PI / 180, d = ms / 864e5 + 2440587.5 - 2451545, m = (134.963 + 13.064993 * d) * D, s = (357.529 + .98560028 * d) * D, e = (297.85 + 12.19074912 * d), f = e * D;
    return ((e + 6.289 * Math.sin(m) - 2.1 * Math.sin(s) + 1.274 * Math.sin(2 * f - m) + .658 * Math.sin(2 * f) + .214 * Math.sin(2 * m) - .11 * Math.sin(f)) % 360 + 360) % 360;
  }
  function osMoon(){
    const cv = OS.el && OS.el.querySelector('.os-moon'), a = Math.round(osMoonAt(osNow())); if(!cv || OS.moonAt===a) return;
    const im = OS.moonIm || (OS.moonIm = new Image()), paint = ()=>{ try{
      const N = cv.width = cv.height = 240, c = cv.getContext('2d'), sx = Math.sin(a * Math.PI / 180), sz = -Math.cos(a * Math.PI / 180); c.drawImage(im, 0, 0, N, N);
      const p = c.getImageData(0, 0, N, N), q = p.data;
      for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){
        const i = (y * N + x) * 4; if(!q[i + 3]) continue;
        const u = (x + .5) / N * 2 - 1, v = (y + .5) / N * 2 - 1, w = Math.sqrt(Math.max(0, 1 - u * u - v * v)), k = Math.max(0, u * sx + w * sz), l = Math.max(.19, .035 + 1.55 * Math.pow(k, .62)), e = Math.max(0, 1 - k * 5);      // (e: its dark side, lit by Earth alone, a shade bluer and never darker than the sky around it)
        q[i] = Math.min(255, q[i] * l * 1.02); q[i + 1] = Math.min(255, q[i + 1] * l * .99); q[i + 2] = Math.min(255, q[i + 2] * l * (.93 + .34 * e) + 3);
      }
      c.putImageData(p, 0, 0); OS.moonAt = a;
    }catch(e){} };
    if(im.complete && im.naturalWidth) paint(); else { im.onload = paint; if(!im.src) im.src = OS_ART.moon; }
  }

  function osMake(){
    if(OS.el || !document.body) return;
    const el = document.createElement('div'); el.id = 'os-sky'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = OS_STARS.map((s)=> "<i class='os-tw" + (s[5] ? ' os-gl' : '') + "' style='left:" + s[0] + '%;top:' + s[1] + '%;--z:' + s[2] + 'px;--t:' + s[3] + 's;--l:-' + (s[3] * s[4]).toFixed(1) + "s'></i>").join('')
      + "<canvas class='os-moon'></canvas><i class='os-earth'></i><i class='os-fly'><img class='os-iss' alt='' decoding='async'><canvas class='os-iss os-dim'></canvas></i>";
    const im = el.querySelector('img'), dim = el.querySelector('.os-dim');      // (its own outline, filled dark: laid over it on the night side, so it darkens and stays solid)
    im.onload = ()=>{ try{ const c = dim.getContext('2d'), w = dim.width = im.naturalWidth, h = dim.height = im.naturalHeight; c.drawImage(im, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#04070f'; c.fillRect(0, 0, w, h); }catch(e){} };
    im.src = OS_ART.station; el.setAttribute('data-full', '');
    document.body.prepend(el); OS.el = el;
  }
  // where everything stands on this screen: the horizon near the bottom, higher at the left; the worker gets the same numbers. With a
  // board on the screen the view looks further down: Earth's edge then passes behind the board's lower rows and shows through its
  // glass. The canvas is always as tall as that needs, so it never changes its size from screen to screen (same = the window hasn't changed)
  function osPlace(same){
    const el = OS.el; if(!el) return null;
    if(!same || !OS.box) OS.box = [el.clientWidth, el.clientHeight];
    const [W, H] = OS.box; if(!W || !H) return null;
    const wide = W > H * 1.05, rise = osBoard() ? .43 : wide ? .27 : .16, fl = Math.max(W, H * (wide ? 1.25 : .9)) / 2 / Math.tan(OS_VIEW.fov * Math.PI / 360);
    const dip = Math.acos(1 / (1 + OS_VIEW.km / 6371)), pitch = dip + Math.atan(H * rise * .5 / fl), tilt = Math.tan(OS_VIEW.roll * Math.PI / 180) * W / 2;
    const tall = Math.min(H, Math.ceil(H * .43 + tilt * .6 + fl * .075)), q = Math.min(1.25, window.devicePixelRatio || 1, 1900 / W);
    const w = Math.round(W * q), h = Math.round(tall * q);
    el.style.setProperty('--os-h', tall + 'px'); OS.edge = H * (1 - rise) - tilt - 24;      // (as low as the moon may stand)
    // the stand-in picture is one fixed view (2000 x 700, its horizon 210 down in the middle, focal length 1540): laid so its horizon is this one and it reaches the bottom
    const k = Math.max(fl / 1540, (H * rise + tilt * .3) / 488); el.style.setProperty('--os-pw', (2000 * k).toFixed(1) + 'px'); el.style.setProperty('--os-py', (tall - H * rise - 210 * k).toFixed(1) + 'px');
    return { w, h, cx:w / 2, cy:h - H * rise * q + fl * q * Math.tan(pitch - dip), fl:fl * q, view:{ km:OS_VIEW.km, yaw:OS_VIEW.yaw, roll:OS_VIEW.roll, pitch:pitch * 180 / Math.PI, gain:OS_VIEW.gain, dim:dnNight() ? .82 : .9, top:W > 700 ? 6 : 5 } };
  }

  // ---- Where the station flies, and the moon stands: clear of the page, so no card ever cuts them into pieces ----
  // What the page draws on this screen right now, as boxes with a little air around them: cards, boards, buttons, pictures, words. One
  // with a ground of its own stands for all that is in it, so this is a short walk. Each: left, top, right, bottom, and how far
  // scrolling can still move it up and down.
  function osTaken(W, H){
    const out = [], P = document.scrollingElement || document.documentElement, up = P.scrollTop, down = Math.max(0, P.scrollHeight - P.clientHeight - up), rg = document.createRange(), none = /^(transparent|rgba\(.*,\s*0(\.0\d*)?\)|.*\/\s*0(\.0\d*)?\))$/;
    const add = (r, fix)=>{ if(r.width > 1 && r.height > 1 && r.right > 0 && r.left < W && r.bottom > 0 && r.top < H) out.push([r.left - 9, r.top - 9, r.right + 9, r.bottom + 9, fix ? 0 : down, fix ? 0 : up]); };
    const walk = (el, fix)=>{
      for(let n = el.firstChild; n; n = n.nextSibling){
        if(n.nodeType===3){ if(/\S/.test(n.data)){ rg.selectNodeContents(n); add(rg.getBoundingClientRect(), fix); } continue; }
        if(n.nodeType!==1 || n===OS.el || n.tagName==='SCRIPT' || n.tagName==='STYLE') continue;
        const r = n.getBoundingClientRect(); if(r.width && r.height && (r.top >= H || r.bottom <= 0 || r.left >= W || r.right <= 0)) continue;
        const c = getComputedStyle(n); if(c.display==='none' || c.visibility==='hidden' || c.opacity==='0') continue;
        const f = fix || c.position==='fixed', all = r.width > W * .96 && r.height > H * .96; if(all && f) continue;      // (Settings and the like lie over everything: what is under them stays as it was)
        if(!all && (/^(svg|img|canvas|video|iframe|input|select|textarea)$/i.test(n.tagName) || !none.test(c.backgroundColor) || c.backgroundImage!=='none' || c.boxShadow!=='none' || parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth) > 0)) add(r, f);
        else walk(n, f);
      }
    };
    walk(document.body, false); return out;
  }
  // the free place, w wide and h high, nearest to a point: it always touches the point's own place, a box or the screen's edge, so only those are tried
  function osClear(boxes, w, h, px, py, x0, y0, x1, y1){
    const X = [px - w / 2, x0, x1 - w], Y = [py - h / 2, y0, y1 - h]; let best = null, far = Infinity;
    boxes.forEach((b)=>{ X.push(b[2], b[0] - w); Y.push(b[3], b[1] - h); });
    for(const x of X) if(x >= x0 && x + w <= x1) for(const y of Y) if(y >= y0 && y + h <= y1){
      const d = (x + w / 2 - px) ** 2 + (y + h / 2 - py) ** 2;
      if(d < far && !boxes.some((b)=> b[0] < x + w - .01 && b[2] > x + .01 && b[1] < y + h - .01 && b[3] > y + .01)){ far = d; best = [x, y]; }
    }
    return best;
  }
  function osSpan(W, H){ return W > H * 1.05 ? Math.min(420, Math.max(150, W * .196)) : Math.min(300, Math.max(128, W * .27)); }      // how wide the station is where there is room
  // the station's room: as large as fits (a small one, 60 to 84 px, only against the dark sky; smaller, none), and from there outwards, until
  // something stands in the way, the part of the screen its way may take
  function osRoom(boxes, W, H, top, low){
    const wide = W > H * 1.05, most = osSpan(W, H), px = W * (wide ? .88 : .8), py = H * (osBoard() ? (wide ? .78 : .92) : .42), x0 = 5, x1 = W - 5;
    let w = most, y1 = low; const at = (w)=> osClear(boxes, w * 1.2, w * .82, px, py, x0, top, x1, y1); let p = at(w);
    if(!p){
      let a = w = 84, b = most; p = at(a); if(!p){ y1 = OS.edge || low; a = w = 60; b = 84; p = at(a); } if(!p) return null;
      while(b - a > 4){ const c = (a + b) / 2, q = at(c); if(q){ a = w = c; p = q; } else b = c; }
    }
    const l = p[0], t = p[1], r = l + w * 1.2, u = t + w * .82; let L = Math.max(x0, l - w * .5), R = Math.min(x1, r + w * .5), T = Math.max(top, t - w * .62), B = Math.min(y1, u + w * .62);
    boxes.forEach((b)=>{ if(b[1] < u - .01 && b[3] > t + .01){ if(b[2] <= l + .01) L = Math.max(L, b[2]); else R = Math.min(R, b[0]); } });
    boxes.forEach((b)=>{ if(b[0] < R - .01 && b[2] > L + .01){ if(b[3] <= t + .01) T = Math.max(T, b[3]); else B = Math.min(B, b[1]); } });
    return { w, box:[L, T, R, B], x:(L + R) / 2, y:(T + B) / 2, ax:(R - L - w * 1.1) / 2, ay:(B - T - w * .7) / 2 };
  }
  // its way there by the clock (s): across, up and down (-1 to 1), a turn (degrees), near and far; the lengths never line up, so it doesn't repeat
  function osWay(t){ return [.62 * Math.sin(t / 55.3) + .38 * Math.sin(t / 33.7 + 1), .66 * Math.sin(t / 41.9 + 2) + .34 * Math.sin(t / 24.1), 4.4 * Math.sin(t / 67.3 + .5) - .5, .935 + .095 * Math.sin(t / 81.7)]; }
  // every 10 s the next stretch of its way, one long composited movement; fresh = another screen, so look for the best place anew. It stays in
  // its room as long as that is clear, else it flies over to another; where nothing is clear it isn't shown
  function osFly(fresh){
    clearTimeout(OS.fly); const el = OS.el; if(!el || document.hidden || osShut()) return;      // (osSky starts it again)
    const W = document.documentElement.clientWidth, H = innerHeight; if(!W || !H) return;
    const still = osStill(), at = performance.now(), cs = getComputedStyle(el), top = 5 + (parseFloat(cs.scrollPaddingTop) || 0), low = H - 5 - (parseFloat(cs.scrollPaddingBottom) || 0);
    const now = osTaken(W, H), ever = now.map((b)=> [b[0], b[1] - b[4], b[2], b[3] + b[5]]);      // (ever: wherever the page is scrolled to)
    const m = el.querySelector('.os-moon'), s = m.offsetWidth, mx = m.offsetLeft, my = m.offsetTop, sky = OS.edge || H * .5; let c = null, k = 1;
    for(const z of [[ever, 1], [ever, .8], [now, 1], [now, .8], [now, .62]]) if((c = osClear(z[0], s * z[1], s * z[1], mx + s / 2, my + s / 2, 4, top, W - 4, sky))){ k = z[1]; break; }
    el.toggleAttribute('data-nomoon', !c);
    if(c){ m.style.translate = (c[0] + s * k / 2 - mx - s / 2).toFixed(1) + 'px ' + (c[1] + s * k / 2 - my - s / 2).toFixed(1) + 'px'; m.style.scale = k; [now, ever].forEach((a)=> a.push([c[0] - 14, c[1] - 14, c[0] + s * k + 14, c[1] + s * k + 14])); }
    const f = el.querySelector('.os-fly'), most = osSpan(W, H), had = OS.room; let r = had;
    if(fresh || !r || r.W!==W || Math.abs(r.H - H) > 120 || now.some((b)=> b[0] < r.box[2] && b[2] > r.box[0] && b[1] < r.box[3] && b[3] > r.box[1])){
      const a = osRoom(ever, W, H, top, low), b = a && a.w > most * .6 ? null : osRoom(now, W, H, top, low); r = a && (!b || a.w > b.w * .6) ? a : b;
    }
    el.toggleAttribute('data-full', !r); OS.room = r; if(!r){ osNext(10000); return; }
    if(r!==had) Object.assign(r, { W, H });
    const put = (sec, ease)=>{
      const p = osWay(still ? 0 : osNow() / 1000 + sec); f.style.width = most.toFixed(1) + 'px'; f.style.transition = 'opacity 1.2s ease' + (sec ? ', transform ' + sec + 's ' + ease : '');
      f.style.transform = 'translate3d(' + (r.x + r.ax * p[0] - most / 2).toFixed(1) + 'px,' + (r.y + r.ay * p[1] - most * 7 / 24).toFixed(1) + 'px,0) rotate(' + p[2].toFixed(2) + 'deg) scale(' + (r.w / most * p[3]).toFixed(4) + ')';
    };
    if(still){ put(0); osNext(20000); return; }
    const same = had && Math.abs(had.x - r.x) + Math.abs(had.y - r.y) + Math.abs(had.w - r.w) < 3; let next = 10000;
    if(!had || had.W!==W){ put(0); void f.offsetWidth; put(11, 'linear'); }
    else if(!same){ put(2.4, 'cubic-bezier(.45,0,.25,1)'); OS.there = at + 2400; next = 2400; }
    else if(at < OS.there - 30) next = OS.there - at;      // (on its way over)
    else put(11, 'linear');
    osNext(next);
  }
  function osNext(ms){ OS.fly = setTimeout(osFly, ms); OS.next = performance.now() + ms; }
  function osLook(){ clearTimeout(OS.look); OS.look = setTimeout(()=>{ osFly(true); OS.look = setTimeout(osFly, 1600); }, 300); }      // another screen: once its cards stand, and again when the late ones are in

  // the station's orbit: the one on this device; a fresh one once a day (a failed try waits an hour), the built-in one at first
  function osOrbit(){
    if(!OS.orbit){
      try{ const s = JSON.parse(localStorage.getItem('osOrbit') || 'null'); if(s && s.o && Number.isFinite(s.o.n) && Number.isFinite(s.o.t)){ OS.orbit = s.o; OS.orbitAt = +s.at || 0; } }catch(e){}
      if(!OS.orbit){ OS.orbit = osTle(OS_TLE); OS.orbitAt = 0; }
    }
    if(Date.now() - OS.orbitAt > 24 * 36e5 && Date.now() - OS.tried > 36e5 && !document.hidden && osPref()==='live'){
      OS.tried = Date.now();
      osFetch(OS_ORBIT).then((r)=> r.ok ? r.text() : '').then((t)=>{
        const o = osTle(t); if(!o) return;
        OS.orbit = o; OS.orbitAt = Date.now(); try{ localStorage.setItem('osOrbit', JSON.stringify({ at:OS.orbitAt, o })); }catch(e){}
        if(OS.wk) OS.wk.postMessage({ orbit:o });
      }).catch(()=>{});
    }
    return OS.orbit;
  }
  function osFetch(url){ return (window.__osFetchFn || fetch)(url, { cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer' }); }

  // Earth, live: the worker is made when it is first needed and ends with the theme
  function osStart(){
    if(OS.wk || !OS.el || document.hidden) return;
    if(document.readyState!=='complete' || performance.now() < 1200){ clearTimeout(OS.soon); OS.soon = setTimeout(osSky, 500); return; }      // (the app first)
    if(OS.no && Date.now() - OS.noAt < OS.no * 6e4){ osPhoto(); return; }      // (also in a sky made anew: another theme and back)
    const p = osPlace(); if(!p) return;
    const cv = document.createElement('canvas'); cv.className = 'os-live';
    try{
      if(!cv.transferControlToOffscreen || typeof Worker!=='function') throw 0;
      const off = cv.transferControlToOffscreen(), url = URL.createObjectURL(new Blob([osEarthSrc()], { type:'text/javascript' })), wk = new Worker(url);
      setTimeout(()=> URL.revokeObjectURL(url), 10000);
      wk.onmessage = (e)=>{ if(OS.wk!==wk) return; const m = e.data || {}; if(m.ready){ OS.live = true; OS.okAt = Date.now(); clearTimeout(OS.slow); OS.el.setAttribute('data-live', ''); setTimeout(()=>{ if(OS.live) osNoPhoto(); }, 3000); } if(m.fail) osFail(m.fail); };
      wk.onerror = ()=>{ if(OS.wk===wk) osFail('worker'); };
      OS.el.querySelector('.os-earth').append(cv); OS.wk = wk; OS.cv = cv; OS.run = true; OS.size = JSON.stringify(p);
      wk.postMessage(Object.assign({ canvas:off, orbit:osOrbit(), fps:(OS.fps = osFps()), run:true, still:osStill(), lag:osNow() - Date.now(), layers:Math.max(screen.width, screen.height) > 1000 ? 52 : 32 }, window.__osTiles ? { from:window.__osTiles } : null, p), [off]);
      osWait();
    }catch(e){ OS.wk = null; OS.no = 1e9; OS.noAt = Date.now(); osPhoto(); }
  }
  function osFail(why){      // nothing came from NASA, or it can't be drawn here: the picture stands in; another try in 5 minutes, then ever rarer
    // (a drawing the system threw away, as an iPad does with a page left in the background: again in a few seconds)
    if(OS.live && Date.now() - OS.okAt > 60000) OS.no = 0;      // (it had been well: the first wait again)
    OS.why = why; osEnd(); OS.no = why==='no webgl2' ? 1e9 : Math.min(240, (OS.no || (why==='context lost' ? .1 : 2.5)) * 2); OS.noAt = Date.now(); osPhoto();
  }
  function osPhoto(){
    if(!OS.el || OS.el.querySelector('.os-photo')) return;
    const im = new Image(); im.className = 'os-photo'; im.alt = ''; im.decoding = 'async'; im.src = OS_ART.earth; osPlace(); OS.el.querySelector('.os-earth').prepend(im);
  }
  function osNoPhoto(){ const im = OS.el && OS.el.querySelector('.os-photo'); if(im) im.remove(); }
  function osEnd(){
    clearTimeout(OS.slow); if(OS.wk){ try{ OS.wk.terminate(); }catch(e){} OS.wk = null; } if(OS.cv){ OS.cv.remove(); OS.cv = null; }
    OS.live = false; OS.run = false; if(OS.el) OS.el.removeAttribute('data-live');
  }
  function osRun(on){      // a page out of sight stops it; back after more than a minute, Earth fades in anew where the station is by then
    if(!OS.wk || OS.run===on) return;
    OS.run = on;
    if(!on){ OS.stopAt = Date.now(); OS.wk.postMessage({ run:false }); return; }
    const again = Date.now() - OS.stopAt > 60000 ? 1 : 0;
    if(again){ OS.live = false; OS.el.removeAttribute('data-live'); osWait(); }
    OS.wk.postMessage({ run:true, again, orbit:osOrbit(), lag:osNow() - Date.now() });
  }
  function osWait(){ clearTimeout(OS.slow); OS.slow = setTimeout(()=>{ if(!OS.live) osPhoto(); }, 5000); }      // a slow network: the picture until the live one is in
  function osView(){ if(OS.el){ osHold(); osLook(); } }      // showView: another screen
  function osHold(){      // behind a board the view looks further down, Earth is drawn less often and only the six stars with a glint go on glistening
    const b = osBoard(); if(OS.el.hasAttribute('data-hold')===b) return;
    OS.el.toggleAttribute('data-hold', b); const p = osPlace(true); if(!OS.wk || !p) return;
    OS.fps = osFps(); OS.size = JSON.stringify(p); OS.wk.postMessage(Object.assign({ fps:OS.fps, glide:1 }, p));
  }

  // the whole of it, whenever something changed (the theme, the setting, the window, the page shown again) and every 20 s
  function osSky(){
    clearTimeout(OS.timer); OS.timer = 0;
    const R = document.documentElement, on = osOn();
    if(!on){
      if(R.hasAttribute('data-os')) R.removeAttribute('data-os');
      if(OS.el){ osEnd(); OS.el.remove(); OS.el = null; OS.moonAt = null; OS.room = null; OS.size = ''; clearTimeout(OS.fly); clearTimeout(OS.look); }
      osUi(); return;
    }
    const still = osStill(), mode = still ? 'still' : 'live';
    if(R.getAttribute('data-os')!==mode) R.setAttribute('data-os', mode);
    osMake(); if(!OS.el) return;
    osHold(); osMoon(); if(!OS.room) osLook(); else if(OS.still!==still || performance.now() > OS.next + 400) osFly();
    OS.held = still ? OS.held || osNow() : 0;      // (held still: the light stays as it was too)
    const ms = OS.held || osNow(), s = osOrbitAt(osOrbit(), ms), u = osSunAt(ms), up = s.p[0] * u[0] + s.p[1] * u[1] + s.p[2] * u[2] > -.34;      // the station is in the sun until well after sunset below
    if(OS.el.hasAttribute('data-shade')===up) OS.el.toggleAttribute('data-shade', !up);
    const p = document.hidden || osShut() ? null : osPlace();
    if(!p) osRun(false);      // out of sight: another tab, or a frame nobody sees
    if(!document.hidden){
      const k = p && JSON.stringify(p);
      if(p){ osRun(true); osStart(); }
      if(OS.wk && OS.still && !still && OS.live){ OS.live = false; OS.el.removeAttribute('data-live'); osWait(); }      // (live again: Earth fades in anew, where the station is by now)
      if(OS.wk && k && (k!==OS.size || OS.still!==still)){ OS.size = k; OS.wk.postMessage(Object.assign({ still, fps:(OS.fps = osFps()) }, p)); }
      OS.still = still;
      OS.timer = setTimeout(osSky, 20000);
    }
    osUi();
  }

  // Settings > Space station (shown with this theme only): the three choices, where the station is, and NASA's own camera
  function osUi(){
    const f = document.getElementById('os-field'); if(!f) return;
    const on = document.documentElement.getAttribute('data-skin')==='outerspace';
    if((f.style.display==='none')===on) f.style.display = on ? '' : 'none';
    if(!on) return;
    const row = document.getElementById('os-row'), hint = document.getElementById('os-hint'), p = osPref();
    if(!OS.ui){
      OS.ui = true;
      row.querySelectorAll('.toggle').forEach((b)=> b.addEventListener('click', ()=>{ lookPrefs.osView = b.dataset.val; try{ saveLookPrefs(); }catch(e){} osSky(); }));
      document.getElementById('os-cam').href = OS_LIVE;
      const box = document.getElementById('settings-overlay'); if(box) new MutationObserver(()=> osUi()).observe(box, { attributes:true, attributeFilter:['class', 'style'] });
    }
    row.querySelectorAll('.toggle').forEach((b)=>{ const a = b.dataset.val===p; b.classList.toggle('active', a); b.setAttribute('aria-pressed', a ? 'true' : 'false'); });
    const t = p==='off' ? 'The theme\u2019s plain stars.' : p==='still' ? 'The same sky, held still.' : osLine();
    if(hint.textContent!==t) hint.textContent = t;
  }
  function osLine(){
    const ms = osNow(), s = osOrbitAt(osOrbit(), ms), at = Math.abs(s.lat).toFixed(0) + '\u00B0 ' + (s.lat < 0 ? 'S' : 'N') + ', ' + Math.abs(s.lon).toFixed(0) + '\u00B0 ' + (s.lon < 0 ? 'W' : 'E');
    const own = document.documentElement.hasAttribute('data-custom-bg'); if(own) return 'Behind your own background picture it isn\u2019t shown; Reset under Background brings it back.';
    osWhere(s, ms);
    const over = OS.place && ms - OS.place.at < 90000 ? OS.place.name : '', day = new Date(ms - 30 * 36e5).toLocaleDateString('en-US', { month:'long', day:'numeric', timeZone:'UTC' });
    return 'The station is over ' + (over || at) + ' right now, ' + Math.round(s.km * .621371) + ' miles up. ' + (OS.live ? 'The Earth below it is NASA\u2019s satellite picture of ' + day + '.' + (osStill() ? ' (Held still: this device asks for less motion.)' : '') : 'The live Earth isn\u2019t here yet, so this is a still one, from NASA\u2019s pictures too.');
  }
  // the country under it, asked while Settings is open; over open water, the ocean
  function osWhere(s, ms){
    const box = document.getElementById('settings-overlay'); if(!box || !box.offsetParent && getComputedStyle(box).display==='none') return;
    if(OS.placeAt && Date.now() - OS.placeAt < 25000) return;
    OS.placeAt = Date.now();
    const la = s.lat, lo = s.lon, sea = ()=> la > 30 && la < 46 && lo > -5 && lo < 28 ? 'the Mediterranean' : la > 12 && la < 30 && lo > 32 && lo < 44 ? 'the Red Sea'
      : la > 9 && la < 19 && lo > -84 && lo < -61 ? 'the Caribbean' : la >= 18 && la < 31 && lo > -98 && lo <= -80 ? '' : lo > 22 && lo < (la < -8 ? 130 : 100) && la < 25 ? 'the Indian Ocean'
      : lo > (la > 31 ? -82 : la < 5 ? -66 : -75) && lo <= 22 ? (la < 0 ? 'the South Atlantic' : 'the North Atlantic') : la < 0 ? 'the South Pacific' : 'the North Pacific';
    osFetch('https://api.wheretheiss.at/v1/coordinates/' + s.lat.toFixed(2) + ',' + s.lon.toFixed(2)).then((r)=> r.ok ? r.json() : null).then((j)=>{
      const c = j && j.country_code; if(!c) return; let n = '';
      if(/^[A-Z]{2}$/.test(c)) try{ n = new Intl.DisplayNames(['en'], { type:'region' }).of(c); }catch(e){}
      OS.place = { at:ms, name:n && n!==c ? n.replace(/^(United|Philippines|Netherlands|Maldives|Bahamas|Dominican)/, 'the $1') : sea() }; osUi();
    }).catch(()=>{});
  }

  osSky();
  document.addEventListener('visibilitychange', ()=>{ if(osOn()) osSky(); });
  window.addEventListener('online', ()=>{ if(osOn() && OS.no < 1e8){ OS.no = 0; osSky(); } });
  let osMoved = 0; window.addEventListener('scroll', ()=>{ if(OS.el){ clearTimeout(osMoved); osMoved = setTimeout(osFly, 260); } }, { passive:true });
  let osSized = 0; window.addEventListener('resize', ()=>{ if(OS.el || osOn()){ clearTimeout(osSized); osSized = setTimeout(()=>{ osSky(); osFly(); }, 120); } });
  try{ OS.mq.addEventListener('change', ()=>{ if(osOn()) osSky(); }); }catch(e){}
