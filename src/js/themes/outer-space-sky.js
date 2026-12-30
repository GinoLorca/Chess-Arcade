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
      c.putImageData(p, 0, 0); if(cv.isConnected) OS.moonAt = a;      // (not if the sky went while the photograph was on its way)
    }catch(e){} };
    if(im.complete && im.naturalWidth) paint(); else { im.onload = paint; if(!im.src) im.src = OS_ART.moon; }
  }

  function osMake(){
    if(OS.el || !document.body) return;
    const el = document.createElement('div'); el.id = 'os-sky'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = OS_STARS.map((s)=> "<i class='os-tw" + (s[5] ? ' os-gl' : '') + "' style='left:" + s[0] + '%;top:' + s[1] + '%;--z:' + s[2] + 'px;--t:' + s[3] + 's;--l:-' + (s[3] * s[4]).toFixed(1) + "s'></i>").join('')
      + "<canvas class='os-moon'></canvas><i class='os-earth'></i><i class='os-fly'><img class='os-iss' alt='' decoding='async'><canvas class='os-small'></canvas><canvas class='os-iss os-dim'></canvas></i>";
    const im = el.querySelector('img'), dim = el.querySelector('.os-dim');      // (its own outline, filled dark: laid over it on the night side, so it darkens and stays solid)
    OS.copy = 0; im.onload = ()=>{ try{ osCopy(el, OS.room);
      const c = dim.getContext('2d'), w = dim.width = im.naturalWidth / 2 | 0, h = dim.height = im.naturalHeight / 2 | 0; c.drawImage(im, 0, 0, w, h); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#04070f'; c.fillRect(0, 0, w, h); }catch(e){} };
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
    const solid = (c)=>{ const m = /[,/]\s*([\d.]+%?)\s*\)$/.exec(c); return !/^rgba|\//.test(c) || !m || parseFloat(m[1]) >= (/%$/.test(m[1]) ? 90 : .9); };
    const add = (r, fix, glass)=>{ if(r.width > 1 && r.height > 1 && r.right > 0 && r.left < W && r.bottom > 0 && r.top < H) out.push([r.left - 9, r.top - 9, r.right + 9, r.bottom + 9, fix ? 0 : down, fix ? 0 : up, fix && r.height < 70 && r.width < W * .3 && (r.top < 70 || r.bottom > H - 70) ? 1 : 0, glass ? 1 : 0]); };      // (the last two: a small button that stands fixed in a corner; the sky shows through it: words, a board's glass)
    const walk = (el, fix, dim)=>{
      for(let n = el.firstChild; n; n = n.nextSibling){
        if(n.nodeType===3){ if(/\S/.test(n.data)){ rg.selectNodeContents(n); add(rg.getBoundingClientRect(), fix, true); } continue; }
        if(n.nodeType!==1 || n===OS.el || n.tagName==='SCRIPT' || n.tagName==='STYLE') continue;
        const r = n.getBoundingClientRect(); if(r.width && r.height && (r.top >= H || r.bottom <= 0 || r.left >= W || r.right <= 0)) continue;
        const c = getComputedStyle(n); if(c.display==='none' || c.visibility==='hidden' || c.opacity==='0') continue;
        const f = fix || c.position==='fixed', d = dim || parseFloat(c.opacity) < .9, all = r.width > W * .96 && r.height > H * .96; if(all && f && (!none.test(c.backgroundColor) || c.backgroundImage!=='none')) continue;      // (Settings and the like lie over everything: what is under them stays as it was)
        if(!all && (/^(svg|img|canvas|video|iframe|input|select|textarea)$/i.test(n.tagName) || !none.test(c.backgroundColor) || c.backgroundImage!=='none' || c.boxShadow!=='none' || parseFloat(c.borderTopWidth) > 0 && !none.test(c.borderTopColor) || parseFloat(c.borderBottomWidth) > 0 && !none.test(c.borderBottomColor))) add(r, f, d || none.test(c.backgroundColor) || !solid(c.backgroundColor));
        else walk(n, f, d);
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
  // ---- The station, close by (2026-12-29, the user: "It looks kind of small... We don't have to have the entire space station shown... it's just like
  // how the cameras, when they're mounted on the space station, you only can see some of it, but you see the grandeur of the Earth, the
  // moon, the stars... the space station could slowly be floating over... or maybe it can even be drifting back. So eventually the space station does
  // get into full view.") ----
  // It comes in from outside the screen, three to four times as large as the free place beside the page, and floats past that window from one
  // end to the other, behind the page's cards; then it drifts back until all of it is in view, stays a while and comes close again,
  // each time a little differently. It never passes behind a chessboard's glass or behind words that stand straight on the sky: beside
  // those one end of it stays in the window. Its way is a plain sum of the time, so any moment of it can be worked out.
  const OS_EYE = 1.35, OS_ROUND = 92;      // how far the eye is, in widths of the station; once past, back and close again, in seconds
  const OS_HULL = [[4, 122], [99, 76], [744, 5], [875, 3], [957, 30], [893, 554], [777, 555], [79, 487], [48, 303]].map((p)=> [p[0] / 960 - .5, (p[1] - 280) / 960]);      // its outline in the picture, from the middle
  function osMost(W){ return Math.round(Math.min(1300, Math.max(560, W * .95))); }      // its width close by where nothing asks for less
  // how far it reaches from its middle, s wide, tilted and turned (degrees): left, up, right, down
  function osReach(s, tilt, turn){
    const D = Math.PI / 180, ct = Math.cos(tilt * D), st = Math.sin(tilt * D), cy = Math.cos(turn * D), sy = Math.sin(turn * D), o = [1e9, 1e9, -1e9, -1e9];
    for(const [a, b] of OS_HULL){ const k = OS_EYE / (OS_EYE + a * sy) * s, x = (a * cy * ct - b * st) * k, y = (a * cy * st + b * ct) * k; o[0] = Math.min(o[0], x); o[1] = Math.min(o[1], y); o[2] = Math.max(o[2], x); o[3] = Math.max(o[3], y); }
    return o;
  }
  // one place beside the page, and how the station goes there. side: 1 = the page is at its left, 2 = at its right, 0 = neither; lim: how far the station may go
  // on each side (left, up, right, down) before it comes behind glass or words; see: how much of it shows there close by
  function osSpot(boxes, W, H, most, L, T, R, B){
    const w = R - L, h = B - T, side = (L > 1 ? 1 : 0) + (R < W - 1 ? 2 : 0), tall = h > H * .72; if(side===3 || w < (!side ? 240 : tall ? 75 : 125) || h < 90) return null;
    const strip = h < 220, c = [L, T, R, B], lim = [-1e4, strip ? T : -1e4, 1e4, 1e4], fit = (a)=> Math.min((a[2] - a[0]) / 1.07, (a[3] - a[1]) / .69);      // (a low strip under the page: its upper half rises there from the screen's edge)
    boxes.forEach((q)=>{
      if(q[6]){ if(q[0] < c[2] && q[2] > c[0] && q[1] < c[3] && q[3] > c[1]) [[c[0], c[1], q[0], c[3]], [q[2], c[1], c[2], c[3]], [c[0], c[1], c[2], q[1]], [c[0], q[3], c[2], c[3]]].sort((a, b)=> fit(b) - fit(a))[0].forEach((v, i)=>{ c[i] = v; }); return; }      // (small buttons in the corners: it may pass behind them, but all of it in view stands clear of them)
      if(!q[7]) return;      // (a solid card: it passes behind it)
      if(q[2] <= L + 1) lim[0] = Math.max(lim[0], q[2]); else if(q[0] >= R - 1) lim[2] = Math.min(lim[2], q[0]); else if(q[3] <= T + 1) lim[1] = Math.max(lim[1], q[3]); else lim[3] = Math.min(lim[3], q[1]);
    });
    const near = Math.min(most, w / .25, h / (tall ? .5 : strip ? .34 : .42), lim[1] > -1e4 && lim[3] < 1e4 ? (lim[3] - lim[1]) / .7 : 1e4, strip && (c[0] > L || c[2] < R) ? Math.max(150, (c[2] - c[0]) / 1.07) : 1e4);
    return { box:[L, T, R, B], clear:c, side, lim, W, H, near, far:Math.max(70, Math.min(fit(c), near * .7)), slide:side===1 ? lim[0]===-1e4 : side===2 ? lim[2]===1e4 : true,
      py:tall ? H * .47 : (T + B) / 2, tall, strip, see:Math.min(w, near * .9) * Math.min(h, near * .56) * (side===1 ? 1 : side===2 ? .92 : .8) };
  }
  // the windows of this screen: every free place along its right, left or lower edge. The best one is where most of the station shows
  function osWindow(boxes, W, H, top, low){
    const hard = boxes.filter((b)=> !b[6]), most = osMost(W); let best = null;
    const gaps = (iv, a, z)=>{ const g = []; let at = a; iv.sort((p, q)=> p[0] - q[0]).forEach(([p, q])=>{ if(p > at + 1) g.push([at, Math.min(p, z)]); at = Math.max(at, q); }); if(at < z) g.push([at, z]); return g; };
    const look = (L, T, R, B)=>{ const p = osSpot(boxes, W, H, most, L, T, R, B); if(p && (!best || p.see > best.see)) best = p; };
    new Set(hard.map((b)=> b[2]).concat(0)).forEach((x)=>{ if(x >= 0 && x < W - 74) gaps(hard.filter((b)=> b[2] > x + .01 && b[0] < W).map((b)=> [b[1], b[3]]), top, low).forEach((v)=> look(x, v[0], W, v[1])); });
    new Set(hard.map((b)=> b[0])).forEach((x)=>{ if(x > 74 && x <= W) gaps(hard.filter((b)=> b[0] < x - .01 && b[2] > 0).map((b)=> [b[1], b[3]]), top, low).forEach((v)=> look(0, v[0], x, v[1])); });
    new Set(hard.map((b)=> b[3])).forEach((y)=>{ if(y >= top && y < low - 90) gaps(hard.filter((b)=> b[3] > y + .01 && b[1] < low).map((b)=> [b[0], b[2]]), 0, W).forEach((v)=> look(v[0], y, v[1], low)); });
    return best;
  }
  // a screen so full of cards that no window is left at an edge, or hardly one: there all of it stands in the largest clear spot, as large as fits, and goes to
  // and fro in it. Smaller than 84 px only against the dark sky: over the clouds it would look like a smudge
  function osNook(boxes, W, H, top, low){
    const at = (w, end)=> osClear(boxes, w * 1.1, w * .7, W * .8, H * (osBoard() ? .85 : .42), 5, top, W - 5, end); let a = 84, b = osMost(W), end = low;
    if(!at(a, end)){ end = Math.min(low, OS.edge || low); a = 60; b = 84; if(!at(a, end)) return null; }
    while(b - a > 3){ const m = (a + b) / 2; if(at(m, end)) a = m; else b = m; }
    const p = at(a, end), T = p[1], B = T + a * .7, R = p[0] + a * 1.1; let l = Math.max(5, p[0] - a * 1.5), r = Math.min(W - 5, R + a * 1.5);
    boxes.forEach((q)=>{ if(q[1] < B - .01 && q[3] > T + .01){ if(q[2] <= p[0] + .01) l = Math.max(l, q[2]); else r = Math.min(r, q[0]); } });
    return { nook:1, box:[l, T, r, B], clear:[l, T, r, B], lim:[l, T, r, B], side:0, W, H, near:a, far:a, slide:true, py:(T + B) / 2, tall:false, strip:false, see:a * .9 * a * .56 };
  }
  const osEase = (x)=> x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10), osOut = (x)=> 1 - Math.pow(1 - x, 3), osDice = (n, k)=>{ const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  // where it is at a moment (s): its middle, its width, tilt and turn. u: 0 = close by, 1 = all of it in view; v: how far it has gone past (0 its one end in the window, 1 its other)
  function osPose(r, t, hold){
    const n = Math.floor(t / OS_ROUND), c = t - n * OS_ROUND, m = c < 62 ? n : n + 1, u = r.nook ? 1 : hold ? hold[0] : c < 38 ? 0 : c < 56 ? osEase((c - 38) / 18) : c < 70 ? 1 : 1 - osEase((c - 70) / 22);
    const e = Math.max(0, Math.min(1, (c - 2) / 38)), past = r.slide ? e * e * (3 - 2 * e) : 0, v0 = hold ? hold[1] : c < 62 ? past + (.5 - past) * osEase((c - 40) / 17) : .5 * (1 - osEase((c - 70) / 20)), v = r.side===2 ? 1 - v0 : v0;
    const a = osDice(m, 1) - .5, b = osDice(m, 2) - .5, d = osDice(m, 3), wave = (s, k)=> Math.sin(t / s + (k || 0));
    const s = r.near * Math.pow(r.far / r.near, u) * (1 - .07 * d * (1 - u)) * (1 + .02 * wave(9.7)), tilt = 4 + 6 * a * (1 - u) - u + 1.5 * wave(12.1, 1), turn = (r.nook ? 18 : 54) * (v - .5) + (2.5 + 4.5 * u) * wave(13.7, 2);
    const o = osReach(s, tilt, turn), air = 14 + 5 * wave(8.3), room = (k)=> air + (Math.min(air, Math.max(1, (r.clear[k + 2] - r.clear[k] - o[k + 2] + o[k]) / 2)) - air) * u, gx = room(0), gy = room(1);      // (the air it keeps around it: in a narrow place, less of it once all of it is in view)
    const z = r.strip ? 1 : u, i = r.box[0] + (r.clear[0] - r.box[0]) * z + gx - o[0], j = r.box[2] + (r.clear[2] - r.box[2]) * z - gx - o[2], hi = Math.max(i, j), lo = Math.min(i, j);
    const x = Math.min(r.lim[2] - gx - o[2], Math.max(r.lim[0] + gx - o[0], hi + (lo - hi) * v)), y0 = r.lim[1] + gy - o[1], y1 = r.lim[3] - gy - o[3];
    const T = r.clear[1] + 8 - o[1], B = r.clear[3] - 8 - o[3], want = r.py + (r.tall ? r.H * .06 * b : 0) * (1 - u) + (r.tall ? 12 : 6) * wave(10.9, 3) - (o[1] + o[3]) / 2, in1 = T <= B ? Math.max(T, Math.min(B, want)) : (T + B) / 2, y = want + (in1 - want) * u;
    return [x, y0 <= y1 ? Math.max(y0, Math.min(y1, y)) : (y0 + y1) / 2, s, tilt, turn];
  }
  function osCss(p, most){ return 'translate3d(' + (p[0] - most / 2).toFixed(1) + 'px,' + (p[1] - most * 7 / 24).toFixed(1) + 'px,0) scale(' + (p[2] / most).toFixed(4) + ') perspective(' + Math.round(OS_EYE * most) + 'px) rotate(' + p[3].toFixed(2) + 'deg) rotateY(' + p[4].toFixed(2) + 'deg)'; }
  // over from one place to another: back a little on the way, and round
  function osOver(p, q, e){ const h = Math.sin(Math.PI * e), g = (k)=> p[k] + (q[k] - p[k]) * e; return [g(0), g(1) - 26 * h, Math.exp(Math.log(p[2]) + Math.log(q[2] / p[2]) * e) * (1 - .3 * h * h), g(3) + (q[0] > p[0] ? 5 : -5) * h, g(4)]; }
  // the moment of its way that is on the screen, in seconds, by the clock of the movement itself: what is seen and what is reckoned stay one, also after a sleep, out of sight or when the clock is put right
  function osT(){ const a = OS.ways && OS.ways[0]; return OS.t0 + (a ? +a.currentTime || 0 : performance.now() - OS.wayAt) / 1000; }
  function osHere(){ const o = OS.over, t = osT(); return o && t < o.at + o.s ? osOver(o.from, osPose(OS.room, o.at + o.s), (o.ease ? osOut : osEase)((t - o.at) / o.s)) : osPose(OS.room, t); }      // (where it is right now)
  // far back it is its small copy one sees: the large picture's fine lines would flicker. In a small spot the copy is drawn as small as it is shown there
  function osCopy(el, r){
    const im = el.querySelector('img'), sm = el.querySelector('.os-small'), w = r && r.nook ? Math.max(160, Math.min(840, Math.round(r.near * 2.1))) : 840; if(OS.copy===w || !im.complete || !im.naturalWidth) return;
    OS.copy = sm.width = w; sm.height = Math.round(w * 7 / 12); const g = sm.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, sm.height);
  }
  // the next minute of its way from t on, sampled every second; if it comes from another place, the flight over first. All of it is one composited movement: two on
  // top of each other the browser would move itself, picture by picture. Where the flight crosses glass or bare words of this screen it isn't seen
  function osGlide(f, t, from){
    const most = OS.most, small = f.querySelector('.os-small'), old = OS.ways || [], A = [], B = [], ms = from ? from.ms : 0, go = (el, k, d, fill)=>{ try{ return el.animate(k, { duration:d, fill }); }catch(e){ return null; } };
    const put = (at, p)=>{ A.push({ offset:at / 60000, transform:osCss(p, most) }); B.push({ offset:at / 60000, opacity:Math.max(0, Math.min(1, (520 - p[2]) / 120)).toFixed(3) }); };
    OS.over = from ? { from:from.p, at:t, s:ms / 1000, ease:from.ease } : null; OS.t0 = t; OS.wayAt = performance.now(); let veil = null;
    if(from){
      const end = osPose(OS.room, t + ms / 1000), behind = [];
      for(let i = 0; i <= 28; i++){ const p = osOver(from.p, end, (from.ease ? osOut : osEase)(i / 28)), o = osReach(p[2], p[3], p[4]); put(ms * i / 28, p); behind.push(i < 25 && (from.glass || []).some((q)=> q[0] + 9 < p[0] + o[2] && q[2] - 9 > p[0] + o[0] && q[1] + 9 < p[1] + o[3] && q[3] - 9 > p[1] + o[1])); }
      const seen = 'seen' in from ? +from.seen : 1; if(seen < 1 || behind.some((x)=> x)) veil = behind.map((x, i)=> ({ opacity:Math.max(seen - i * .45, Math.min(seen + i * .34, 1 - Math.max(...behind.map((b, k)=> b ? [1, 1, .7, .3][Math.abs(k - i)] || 0 : 0)))).toFixed(3) }));
    }
    for(let i = from ? Math.floor(ms / 1000) + 1 : 0; i <= 60; i++) put(i * 1000, osPose(OS.room, t + i));
    OS.ways = [go(f, A, 60000, 'forwards'), go(small, B, 60000, 'forwards'), veil && go(f, veil, ms)];
    f.style.transform = A[A.length - 1].transform; old.forEach((x)=> x && x.cancel());      // (its own place: where the way ends, and where it stands in a browser that can't move it)
  }
  // looks after its way: every 10 s, is its window still clear? fresh = another screen, so look for the best one anew: it flies over and comes
  // close there. Where nothing is free it isn't shown
  function osFly(fresh){
    clearTimeout(OS.fly); const el = OS.el; if(!el || document.hidden || osShut()){ OS.next = 0; return; }      // (osSky starts it again, at once when the page is shown)
    const W = document.documentElement.clientWidth, H = innerHeight; if(!W || !H) return;
    const still = osStill(), cs = getComputedStyle(el), top = 5 + (parseFloat(cs.scrollPaddingTop) || 0), low = H - 5 - (parseFloat(cs.scrollPaddingBottom) || 0);
    const now = osTaken(W, H), ever = now.map((b)=> [b[0], b[1] - b[4], b[2], b[3] + b[5], 0, 0, b[6], b[7]]);      // (ever: wherever the page is scrolled to)
    const m = el.querySelector('.os-moon'), s = m.offsetWidth, mx = m.offsetLeft, my = m.offsetTop, sky = OS.edge || H * .5; let c = null, k = 1;
    for(const z of [[ever, 1], [ever, .8], [now, 1], [now, .8], [now, .62]]) if((c = osClear(z[0], s * z[1], s * z[1], mx + s / 2, my + s / 2, 4, top, W - 4, sky))){ k = z[1]; break; }
    el.toggleAttribute('data-nomoon', !c);
    if(c){ m.style.translate = (c[0] + s * k / 2 - mx - s / 2).toFixed(1) + 'px ' + (c[1] + s * k / 2 - my - s / 2).toFixed(1) + 'px'; m.style.scale = k; [now, ever].forEach((a)=> a.push([c[0] - 14, c[1] - 14, c[0] + s * k + 14, c[1] + s * k + 14])); }
    const f = el.querySelector('.os-fly'), most = osMost(W), had = OS.room, was = had && OS.ways ? osHere() : null, t = was ? osT() : 0, busy = !!was && !!OS.over && t < OS.over.at + OS.over.s, hits = (a)=> a.some((b)=> (r.nook || !b[6]) && b[0] < r.box[2] - 1 && b[2] > r.box[0] + 1 && b[1] < r.box[3] - 1 && b[3] > r.box[1] + 1); let r = had;
    const best = (find)=>{ const a = find(ever, W, H, top, low), b = a && a.see > W * H * .05 ? null : find(now, W, H, top, low); if(!b || a && a.see > b.see * .6) return a; b.now = 1; return b; };      // (wherever the page is scrolled to, or only as it stands now)
    if(fresh || !r || r.W!==W || Math.abs(r.H - H) > 120 || r.box[3] > H || hits(now)){
      r = best(osWindow); if(!r || r.see < W * H * .02){ const q = best(osNook); if(q && (!r || q.see > r.see * 1.2)) r = q; }
    }else{ if(!r.now && hits(ever)) r.now = 1; const q = r.nook ? null : osSpot(r.now ? now : ever, W, H, most, ...r.box); if(q && (q.lim[0] > r.lim[0] + 3 || q.lim[1] > r.lim[1] + 3 || q.lim[2] < r.lim[2] - 3 || q.lim[3] < r.lim[3] - 3)){ q.now = r.now; r = q; } const o = r.nook && best(osWindow); if(o && o.see > r.see * 2) r = o; }      // (glass or words have come in its way)
    el.toggleAttribute('data-full', !r); if(!r){ const v = (OS.ways || [])[2]; if(v && v.playState==='running'){ OS.ways[2] = f.animate([{ opacity:getComputedStyle(f).opacity }, { opacity:0 }], 1300); v.cancel(); } OS.room = r; osNext(10000); return; }
    if(OS.most!==most || !f.style.width){ OS.most = most; f.style.width = most + 'px'; f.querySelector('.os-small').style.transform = 'scale(' + (most / 420).toFixed(4) + ')'; }
    const near = (a, b)=> a.every((v, i)=> Math.abs(v - b[i]) < 3), same = had && had.W===W && near(had.box, r.box) && near(had.lim, r.lim); if(same) r = had; OS.room = r; osCopy(el, r);
    if(still){ (OS.ways || []).forEach((x)=> x && x.cancel()); OS.ways = null; const p = osPose(r, 0, [.3, .3]); f.style.transform = osCss(p, most); f.querySelector('.os-small').style.opacity = p[2] < 460 ? 1 : 0; osNext(20000); return; }
    if(!was || !same || fresh && osFar(t) && !r.nook){      // another place, or another screen while it was far back: it comes close (there at the start of a round)
      const ms = was ? 2800 : 5200, n = OS.n = (OS.n || 0) + 1, t1 = n * OS_ROUND - ms / 1000;
      if(was) osGlide(f, t1, { p:was, ms, ease:busy, seen:getComputedStyle(f).opacity, glass:now.filter((b)=> b[7] && !b[6]) });      // (busy: it is still on its way to the last place, so it goes on without a stop)
      else{ const p = osPose(r, n * OS_ROUND), o = osReach(p[2], p[3], p[4]), q = p.slice(); if(r.side===2) q[0] -= p[0] + o[2] + 40; else q[0] += W - p[0] - o[0] + 40; osGlide(f, t1, { p:q, ms, ease:1 }); }
    }else if(OS.t0 + 60 - t < 22) osGlide(f, t);
    osNext(10000);
  }
  function osFar(t){ const c = t % OS_ROUND; return c > 34 && c < 84; }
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
      if(OS.el){ osEnd(); OS.el.remove(); OS.el = null; OS.moonAt = null; OS.room = OS.ways = OS.over = null; OS.most = OS.held = 0; OS.size = ''; clearTimeout(OS.fly); clearTimeout(OS.look); }
      osUi(); return;
    }
    const still = osStill(), mode = still ? 'still' : 'live';
    if(R.getAttribute('data-os')!==mode) R.setAttribute('data-os', mode);
    osMake(); if(!OS.el) return;
    OS.held = still ? OS.held || osNow() : 0;      // (held still: the light stays as it was too)
    const ms = OS.held || osNow(), s = osOrbitAt(osOrbit(), ms), u = osSunAt(ms), up = s.p[0] * u[0] + s.p[1] * u[1] + s.p[2] * u[2] > -.34;      // the station is in the sun until well after sunset below
    if(OS.el.hasAttribute('data-shade')===up) OS.el.toggleAttribute('data-shade', !up);      // (before anything is measured: a sky made anew at night starts out dark)
    osHold(); osMoon(); if(!OS.room) osLook(); else if(OS.still!==still || performance.now() > OS.next + 400) osFly();
    const p = document.hidden || osShut() ? null : osPlace();
    if(!p) osRun(false);      // out of sight: another tab, or a frame nobody sees
    if(!document.hidden){
      const k = p && JSON.stringify(p);
      if(p){ osRun(true); osStart(); }
      if(OS.wk && OS.still && !still && OS.live){ OS.live = false; OS.el.removeAttribute('data-live'); osWait(); }      // (live again: Earth fades in anew, where the station is by now)
      if(OS.wk && k && (k!==OS.size || OS.still!==still)){ OS.size = k; OS.wk.postMessage(Object.assign({ still, fps:(OS.fps = osFps()) }, p)); }
      OS.still = still;
      OS.timer = setTimeout(osSky, p ? 20000 : 4000);      // (a frame put away says nothing when it is taken out again: looked after more often)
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
