  /* ============ STAINED GLASS: THE PILLARS (round 2) ============
     A tall lancet window each side of the board, as in a nave: a white knight in glass on the left (White's side), a
     black knight on the right, each facing the board, in leaded panes of cobalt lozenges with ruby, an amber border, a
     quatrefoil roundel under the arch and a fleur-de-lis in the roundel at the foot. Only where the page has room for
     them: in the stone beside the board (drills, puzzles, live games: the frame is wider than the board there), else in
     the page's own margins beside the review; never over a card, a clock or the move list, never on a phone. Measured
     only when a board's frame changes size (a view opens or closes, the window is resized: a ResizeObserver), never per
     move; drawn once per size and day or night, as a background of the frame or two still elements behind the page. */
  const SGP = { ro:null, out:null, owner:null, cache:new Map(), night:null };
  const sgpF = (v)=> String(Math.round(v * 10) / 10);
  // the fleur-de-lis and the quatrefoil in a box of 2 (-1 .. 1), drawn plain (one fill)
  const SG_FLEUR = 'M0 -1C.2 -.72 .22 -.38 .07 -.06L.07 .06H-.07L-.07 -.06C-.22 -.38 -.2 -.72 0 -1Z'
    + 'M.1 .02C.24 -.3 .62 -.42 .8 -.14C.92 .06 .78 .3 .56 .24C.66 .14 .64 -.02 .52 -.06C.38 -.1 .24 .02 .14 .1Z'
    + 'M-.1 .02C-.24 -.3 -.62 -.42 -.8 -.14C-.92 .06 -.78 .3 -.56 .24C-.66 .14 -.64 -.02 -.52 -.06C-.38 -.1 -.24 .02 -.14 .1Z'
    + 'M-.42 .1H.42V.27H-.42Z M-.1 .3H.1L.2 .72L0 .6L-.2 .72Z';
  function sgpQuatre(cx, cy, r){
    const q = r * .52, d = r * .48;
    let p = '';
    for(const [dx, dy] of [[0, -d], [d, 0], [0, d], [-d, 0]]) p += 'M' + sgpF(cx + dx - q) + ' ' + sgpF(cy + dy) + 'a' + sgpF(q) + ' ' + sgpF(q) + ' 0 1 0 ' + sgpF(2 * q) + ' 0a' + sgpF(q) + ' ' + sgpF(q) + ' 0 1 0 ' + sgpF(-2 * q) + ' 0Z';
    return p;
  }
  // the glass's colours by day (lit from behind) and by night (the same glass unlit: dark, a little blue)
  function sgpCol(c, night){
    if(!night) return c;
    const v = sgRgb(c); return sgHex([Math.round(v[0] * .34 + 6), Math.round(v[1] * .34 + 8), Math.round(v[2] * .34 + 20)]);
  }
  // the herald angel (gen_angel.py writes it in at build time: day colours, recoloured here for the night)
  const SG_ANGEL = "@@str:data/stained-glass-pillars/SG_ANGEL.txt@@", SG_ANGEL_HULL = [[5,3],[24,20],[38,16],[50,12.5],[62,17],[88,5],[97,0.5],[99,8.5],[82,22],[67,30],[57,50],[61,80],[66,112],[74,146],[82,178],[60,178],[40,178],[16,178],[24,148],[31,112],[35,84],[22,80],[10,68],[6,44],[6,22]];
  const sgAngel = (C, lead)=> SG_ANGEL.replace(/fill='(#[0-9a-f]{6})'/g, (m, c)=> "fill='" + C(c) + "'").replace(/stroke='#1b1a1f'/g, "stroke='" + lead + "'");
  function sgPilSvg(w, h, black, night){
    const C = (c)=> sgpCol(c, night), lead = night ? '#060609' : '#1b1a1f', L = 2.2;
    const cob = ['#1f428f', '#24499a', '#2a51a6', '#1d3e88', '#2b55aa', '#203f86'], rub = ['#9e1129', '#a8142d', '#8a0e24', '#b51a33'];
    const amb = ['#e0a12b', '#eab040', '#d08f1c', '#f2c25a'];
    const bw = Math.max(4, w * .13), sp = w * .92;           // the amber border's width; the arch springs at sp
    const x0 = 0, x1 = w, cx = w / 2, inX0 = bw, inX1 = w - bw, iw = inX1 - inX0;
    // the lancet: an equilateral pointed head over straight jambs, its sill at the foot
    const apex = sp - .866 * w;
    const outline = 'M' + x0 + ' ' + h + 'V' + sgpF(sp) + 'A' + w + ' ' + w + ' 0 0 1 ' + sgpF(cx) + ' ' + sgpF(apex) + 'A' + w + ' ' + w + ' 0 0 1 ' + x1 + ' ' + sgpF(sp) + 'V' + h + 'Z';
    const ri = w - bw, apexI = sp - Math.sqrt(ri * ri - (iw / 2 + 0) * (iw / 2 + 0)) - 0;
    const inner = 'M' + sgpF(inX0) + ' ' + sgpF(h - bw) + 'V' + sgpF(sp) + 'A' + sgpF(ri) + ' ' + sgpF(ri) + ' 0 0 1 ' + sgpF(cx) + ' ' + sgpF(apexI + bw * .2) + 'A' + sgpF(ri) + ' ' + sgpF(ri) + ' 0 0 1 ' + sgpF(inX1) + ' ' + sgpF(sp) + 'V' + sgpF(h - bw) + 'Z';
    let o = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + sgpF(w) + ' ' + sgpF(h) + "' preserveAspectRatio='none'><defs><clipPath id='i'><path d='" + inner + "'/></clipPath>"
      + "<radialGradient id='g' cx='.4' cy='.35' r='.7'><stop offset='0' stop-color='#fff' stop-opacity='" + (night ? .06 : .24) + "'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></radialGradient></defs>";
    // the border: amber, cut into pieces by lead
    o += "<path d='" + outline + "' fill='" + C(amb[0]) + "'/>";
    let cuts = '';
    for(let y = sp + w * .5; y < h - bw; y += w * .62) cuts += 'M0 ' + sgpF(y) + 'H' + sgpF(bw) + 'M' + sgpF(inX1) + ' ' + sgpF(y + w * .31) + 'H' + sgpF(w);
    o += "<path d='" + cuts + "' stroke='" + lead + "' stroke-width='1.6'/>";
    // the field: cobalt lozenges, now and then a ruby one, each its own shade
    const top = sp + w * .95, foot = h - bw - w * 1.05;    // under the roundel, over the foot's roundel
    let g = "<g clip-path='url(#i)'><rect x='0' y='0' width='" + sgpF(w) + "' height='" + sgpF(h) + "' fill='" + C(cob[0]) + "'/>";
    const lh = iw * 1.5;
    let k = 0;
    for(let y = top - lh; y < h; y += lh / 2){
      const row = Math.round((y - top) / (lh / 2));
      const xs = row % 2 ? [cx - iw / 2, cx + iw / 2] : [cx];
      for(const x of xs){
        const ruby = (((k * 5 + row * 3) % 9) + 9) % 9 === 4;
        const fill = ruby ? rub[k % rub.length] : cob[(((k * 3 + row) % cob.length) + cob.length) % cob.length];
        g += "<path d='M" + sgpF(x) + ' ' + sgpF(y) + 'L' + sgpF(x + iw / 2) + ' ' + sgpF(y + lh / 2) + 'L' + sgpF(x) + ' ' + sgpF(y + lh) + 'L' + sgpF(x - iw / 2) + ' ' + sgpF(y + lh / 2) + "Z' fill='" + C(fill) + "'/>";
        k++;
      }
    }
    // the lozenges' lead: two families of diagonals
    let dd = '';
    for(let y = top - 2 * lh; y < h + lh; y += lh){
      dd += 'M' + sgpF(cx - iw) + ' ' + sgpF(y) + 'L' + sgpF(cx + iw) + ' ' + sgpF(y + 2 * lh);
      dd += 'M' + sgpF(cx + iw) + ' ' + sgpF(y) + 'L' + sgpF(cx - iw) + ' ' + sgpF(y + 2 * lh);
    }
    g += "<path d='" + dd + "' stroke='" + lead + "' stroke-width='" + L + "' fill='none'/>";
    // the roundel under the arch: a quatrefoil of amber on ruby
    const rr = iw * .5, ry = sp + rr * .55;
    g += "<circle cx='" + sgpF(cx) + "' cy='" + sgpF(ry) + "' r='" + sgpF(rr + 1.2) + "' fill='" + C(rub[1]) + "' stroke='" + lead + "' stroke-width='" + L + "'/>";
    g += "<path d='" + sgpQuatre(cx, ry, rr * .82) + "' fill='" + C(amb[3]) + "' stroke='" + lead + "' stroke-width='1.4'/>";
    g += "<circle cx='" + sgpF(cx) + "' cy='" + sgpF(ry) + "' r='" + sgpF(rr * .16) + "' fill='" + C(rub[3]) + "' stroke='" + lead + "' stroke-width='1.1'/>";
    // the arch's head above the roundel: a trefoil-like piece of amber and ruby
    g += "<path d='M" + sgpF(inX0) + ' ' + sgpF(sp) + 'H' + sgpF(inX1) + "' stroke='" + lead + "' stroke-width='" + L + "'/>";
    // the foot's roundel: a fleur-de-lis of amber on cobalt
    const fy = h - bw - rr - w * .12;
    g += "<circle cx='" + sgpF(cx) + "' cy='" + sgpF(fy) + "' r='" + sgpF(rr + 1.2) + "' fill='" + C(cob[1]) + "' stroke='" + lead + "' stroke-width='" + L + "'/>";
    g += "<path transform='translate(" + sgpF(cx) + ' ' + sgpF(fy) + ') scale(' + sgpF(rr * .78) + ")' d='" + SG_FLEUR + "' fill='" + C(amb[1]) + "' stroke='" + lead + "' stroke-width='" + sgpF(1.2 / (rr * .78)) + "'/>";
    // the knight's panel: an arched panel of ruby glass in the middle, the knight in glass on it, facing the board
    const pw = iw, ph = Math.min(w * .98 + pw * .62, h * .32), py = (top + foot) / 2 - ph / 2;   // the niche: just taller than its knight
    const parch = 'M' + sgpF(inX0) + ' ' + sgpF(py + ph) + 'V' + sgpF(py + pw * .5) + 'A' + sgpF(pw / 2) + ' ' + sgpF(pw / 2) + ' 0 0 1 ' + sgpF(inX1) + ' ' + sgpF(py + pw * .5) + 'V' + sgpF(py + ph) + 'Z';
    g += "<path d='" + parch + "' fill='" + C(rub[1]) + "' stroke='" + lead + "' stroke-width='" + sgpF(L + .6) + "'/>";
    g += "<path d='M" + sgpF(inX0 + 3) + ' ' + sgpF(py + ph - 3) + 'V' + sgpF(py + pw * .5) + 'A' + sgpF(pw / 2 - 3) + ' ' + sgpF(pw / 2 - 3) + ' 0 0 1 ' + sgpF(inX1 - 3) + ' ' + sgpF(py + pw * .5) + 'V' + sgpF(py + ph - 3) + "' fill='none' stroke='" + C(amb[3]) + "' stroke-opacity='.75' stroke-width='1.2'/>";
    // a herald angel above the knight, in its own arched niche of deep cobalt, its trumpet raised toward the board (the
    // drawing is the rose window's angels', SG_ANGEL: a box of 100 x 180)
    const as = iw * 1.02 / 100, ah = 180 * as, anH = ah + iw * .42, any = Math.max(top + iw * .3, (top + py) / 2 - anH / 2);
    if(py - any - anH > iw * .2){
      const narch = 'M' + sgpF(inX0) + ' ' + sgpF(any + anH) + 'V' + sgpF(any + iw * .5) + 'A' + sgpF(iw / 2) + ' ' + sgpF(iw / 2) + ' 0 0 1 ' + sgpF(inX1) + ' ' + sgpF(any + iw * .5) + 'V' + sgpF(any + anH) + 'Z';
      const ax = black ? cx + 50 * as : cx - 50 * as, ay = any + anH - ah - iw * .06, sx = black ? -as : as;
      // the niche's ground cut as a glazier cuts it round a figure: pieces of cobalt leaded out from the angel's outline to
      // the niche's edge (every other point of its outline, out from its middle), each its own shade
      const hull = SG_ANGEL_HULL.map(([x, y])=> [ax + sx * x, ay + as * y]);
      const mx = hull.reduce((t, p)=> t + p[0], 0) / hull.length, my = hull.reduce((t, p)=> t + p[1], 0) / hull.length;
      const an = hull.filter((p, k)=> k % 2 === 0), far = an.map(([x, y])=>{ const dx = x - mx, dy = y - my, n = Math.hypot(dx, dy) || 1; return [x + dx / n * w * 3, y + dy / n * w * 3]; });
      let ground = "<path d='M" + hull.map(p=> sgpF(p[0]) + ' ' + sgpF(p[1])).join('L') + "Z' fill='" + C(cob[3]) + "'/>";
      an.forEach((a, k)=>{ const b = an[(k + 1) % an.length], F = far[k], G = far[(k + 1) % an.length];
        ground += "<path d='M" + [a, F, G, b].map(p=> sgpF(p[0]) + ' ' + sgpF(p[1])).join('L') + "Z' fill='" + C(cob[(k * 2 + 1) % cob.length]) + "'/>"; });
      o += "<defs><clipPath id='n'><path d='" + narch + "'/></clipPath></defs>";
      g += "<g clip-path='url(#n)'><g stroke='" + lead + "' stroke-width='" + sgpF(L * .8) + "' stroke-linejoin='round'>" + ground + '</g></g>';
      g += "<path d='" + narch + "' fill='none' stroke='" + lead + "' stroke-width='" + sgpF(L + .6) + "'/>";
      g += "<g transform='translate(" + sgpF(ax) + ' ' + sgpF(ay) + ') scale(' + (Math.round(sx * 1000) / 1000) + ' ' + (Math.round(as * 1000) / 1000) + ")'>" + sgAngel(C, lead) + '</g>';
    }
    g += '</g>';
    o += g; g = '';
    const kn = (typeof PIECE_SVG_STAINED_GLASS!=='undefined' && PIECE_SVG_STAINED_GLASS[black ? 'bN' : 'wN']) || '';
    const inner2 = kn.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/"/g, "'");
    // the knight's own 45 box: its drawing spans x 6 .. 38.5, y 7 .. 39.5; drawn as wide as the window, its base on the niche's sill
    const ks = (w * .98) / 33, kx = black ? cx - 22.25 * ks : cx + 22.25 * ks, ky = py + ph - 39.5 * ks - 2;
    o += "<g transform='translate(" + sgpF(kx) + ' ' + sgpF(ky) + ') scale(' + (black ? '' : '-') + (Math.round(ks * 1000) / 1000) + ' ' + (Math.round(ks * 1000) / 1000) + ")'" + (night ? " opacity='.82'" : '') + '>' + inner2 + '</g>';
    g = "<g clip-path='url(#i)'>";
    g += "<rect width='" + sgpF(w) + "' height='" + sgpF(h) + "' fill='url(#g)'/></g>";
    o += g;
    // the lead round the glass and the stone's edge
    o += "<path d='" + inner + "' fill='none' stroke='" + lead + "' stroke-width='" + L + "'/><path d='" + outline + "' fill='none' stroke='" + lead + "' stroke-width='2.6'/></svg>";
    return o;
  }
  function sgPilUri(w, h, black, night){
    const key = [Math.round(w), Math.round(h), black, night].join();
    let u = SGP.cache.get(key);
    if(!u){ u = sgUri(sgPilSvg(Math.round(w), Math.round(h), black, night)); if(SGP.cache.size > 24) SGP.cache.clear(); SGP.cache.set(key, u); }
    return u;
  }
  function sgPilOut(){
    if(SGP.out) return SGP.out;
    const mk = (id)=>{ const e = document.createElement('div'); e.id = id; e.setAttribute('aria-hidden', 'true'); return e; };
    SGP.out = [mk('sg-pil-l'), mk('sg-pil-r')];
    const sun = document.getElementById('sg-sun');
    if(sun) sun.after(SGP.out[0], SGP.out[1]); else document.body.prepend(SGP.out[0], SGP.out[1]);
    return SGP.out;
  }
  function sgPilHideOut(fr){ if(SGP.out && (!fr || SGP.owner===fr)){ SGP.out.forEach(e=> e.removeAttribute('data-on')); SGP.owner = null; } }
  function sgPilClear(fr){
    if(fr.hasAttribute('data-sg-pil')){ fr.removeAttribute('data-sg-pil'); ['--sg-pil-l', '--sg-pil-r', '--sg-pil-w', '--sg-pil-h', '--sg-pil-x', '--sg-pil-y'].forEach(p=> fr.style.removeProperty(p)); }
  }
  // one frame: room inside its stone (between its edge and its contents), else in the page's margins beside it
  function sgPilPlace(fr){
    const r = fr.getBoundingClientRect();
    if(r.width < 50 || r.height < 200 || innerWidth < 1000 || document.documentElement.getAttribute('data-skin')!=='glass'){ sgPilClear(fr); sgPilHideOut(fr); return; }
    const night = dnNight(), GAP = 9, MIN = 38, MAX = 60;
    let lo = Infinity, hi = -Infinity;
    for(const c of fr.children){ const b = c.getBoundingClientRect(); if(b.width > 0 && b.height > 0){ lo = Math.min(lo, b.left); hi = Math.max(hi, b.right); } }
    const room = Math.min(lo - r.left, r.right - hi);
    if(isFinite(room) && room - 2 * GAP >= MIN){
      const w = Math.min(MAX, room - 2 * GAP), h = r.height - 2 * 14;
      const x = Math.round((room - w) / 2);
      fr.setAttribute('data-sg-pil', 'in');
      const st = fr.style, set = (p, v)=>{ if(st.getPropertyValue(p)!==v) st.setProperty(p, v); };
      set('--sg-pil-l', sgPilUri(w, h, false, night)); set('--sg-pil-r', sgPilUri(w, h, true, night));
      set('--sg-pil-w', Math.round(w) + 'px'); set('--sg-pil-h', Math.round(h) + 'px'); set('--sg-pil-x', x + 'px'); set('--sg-pil-y', '14px');
      if(SGP.owner===fr) sgPilHideOut(fr);
      return;
    }
    sgPilClear(fr);
    // the page's margins: the nearest card or panel beside the frame's band on each side, out to the window's edge
    let L = r.left, R = r.right;
    for(const e of document.querySelectorAll('.panel,.hv-card,.hv-head,.plaque,.side-panel,.hv-tabs,.arcade-bar,.ol-player-row')){
      const b = e.getBoundingClientRect();
      if(!b.width || !b.height || b.bottom < r.top + 8 || b.top > r.bottom - 8) continue;
      L = Math.min(L, b.left); R = Math.max(R, b.right);
    }
    const mL = L - 8, mR = innerWidth - R - 8;                 // keep clear of the window's very edge (the corner buttons sit there)
    const m = Math.min(mL, mR);
    if(m - 2 * GAP >= MIN){
      const w = Math.min(MAX, m - 2 * GAP), h = r.height, top = r.top + scrollY;
      const [el, er] = sgPilOut();
      el.style.cssText = 'left:' + Math.round(8 + (mL - w) / 2) + 'px; top:' + Math.round(top) + 'px; width:' + Math.round(w) + 'px; height:' + Math.round(h) + 'px; background-image:' + sgPilUri(w, h, false, night) + ';';
      er.style.cssText = 'left:' + Math.round(R + (mR - w) / 2) + 'px; top:' + Math.round(top) + 'px; width:' + Math.round(w) + 'px; height:' + Math.round(h) + 'px; background-image:' + sgPilUri(w, h, true, night) + ';';
      el.setAttribute('data-on', ''); er.setAttribute('data-on', ''); SGP.owner = fr;
      return;
    }
    sgPilHideOut(fr);
  }
  // on with the theme: watch every board's frame (a view opening gives it a size, closing takes it away); off: clear all
  function sgPil(on){
    if(!on){
      if(SGP.ro){ SGP.ro.disconnect(); SGP.ro = null; }
      document.querySelectorAll('.board-frame[data-sg-pil]').forEach(sgPilClear); sgPilHideOut(null); return;
    }
    const night = dnNight();
    if(!SGP.ro && typeof ResizeObserver==='function'){
      // the frame and what it holds (a puzzle's board arrives after its frame has its size: the frame alone would be measured
      // once, empty)
      SGP.ro = new ResizeObserver((es)=>{ const seen = new Set(); for(const e of es){ const f = e.target.closest('.board-frame'); if(f && !seen.has(f)){ seen.add(f); try{ sgPilPlace(f); }catch(err){} } } });
      document.querySelectorAll('.board-frame').forEach(f=>{ SGP.ro.observe(f); for(const c of f.children) SGP.ro.observe(c); });
    } else if(SGP.night!==night){
      document.querySelectorAll('.board-frame').forEach(f=>{ if(f.getBoundingClientRect().width) sgPilPlace(f); });
    }
    SGP.night = night;
  }
  const LOGO_PAL = {
    felt:      { field:'#142a1b', cool:'#e9dfc3', warm:'#e0b13c', light:'#fdfaf1', glass:['#3f8a5c', '#e0b13c'] },
    hustler:   { field:'#121110', cool:'#5fcab0', warm:'#d9c9a3', light:'#efece3', glass:['#4fbfa4', '#d8bf86'] },
    bauhaus:   { field:'#141414', cool:'#3d7bd1', warm:'#e8453c', third:'#f2c200', light:'#f5f2ea', glass:['#2f6fd0', '#e8453c', '#f2c200'] },
    gameboy:   { steps:['#0f380f', '#306230', '#8bac0f', '#9bbc0f'], field:'#0f380f', light:'#e6f4b0', glass:['#8bac0f', '#306230'] },
    outerspace:{ field:'#05060a', cool:'#5eead4', warm:'#ff6a45', third:'#ffc266', light:'#f0ead8', glass:['#3fd9c2', '#ff6a45'] },
    drivethru: { field:'#2a1810', cool:'#ffc72c', warm:'#e8352b', light:'#fff6e3', glass:['#ffc72c', '#e8352b'] },
    rose:      { field:'#3a1a2a', cool:'#fbe6eb', warm:'#f48fb1', light:'#fffcfd', glass:['#f7a8c3', '#b0386a'] },
    chessbook: { paper:'#f6f1e5', cool:'#2b2824', warm:'#7a2e1f', light:'#9a9384', field:'#2b2824', glass:['#cdb98f', '#9a4a36'] },
    // Court Cards: black card stock, ivory, court red and gold foil
    cards:     { field:'#14161f', cool:'#f3ede0', warm:'#c21f39', third:'#d6ad5c', light:'#fdfbf6', glass:['#c21f39', '#d6ad5c'] },
    // Stained Glass: lead came, pale glass, ruby, cobalt and amber through the rook (the glow amber and ruby)
    glass:     { field:'#17141b', cool:'#e8e2d2', warm:'#b3122f', third:'#e0a12b', light:'#fbf6ea', glass:['#1f4fa8', '#b3122f', '#e0a12b'], glow:['#e0a12b', '#b3122f'] },
    // Neon: a night sky, hot pink and teal neon, a sunset gold (the glow pink and teal)
    neon:      { field:'#140a26', cool:'#2fe6df', warm:'#ff3d9a', third:'#ffb347', light:'#fff1f7', glass:['#ff3d9a', '#2fe6df', '#ffb347'], glow:['#ff3d9a', '#2fe6df'] },
    // Dino: black ink and cream canvas, the T-rex's green, a sunny yellow and coral (the glow green and yellow)
    dino:      { field:'#1e1b17', cool:'#3fa65a', warm:'#f6d43a', third:'#ee5c47', light:'#f5eedb', glass:['#3fa65a', '#f6d43a', '#ee5c47'], glow:['#3fa65a', '#f6d43a'] },
    // Uptown: a subway car (the user, 2026-10-31): black, brushed steel, MTA blue and yellow; the glow yellow and blue
    uptown:    { field:'#101113', cool:'#c3c9d0', warm:'#2563d9', third:'#fccc0a', light:'#f4f5f7', metal:['#4c535c', '#eef1f4'], glow:['#fccc0a', '#2563d9'], glass:['#2563d9', '#fccc0a'] }
  };
  let LOGO_KEY = '', LOGO_IMG = null;
  function logoRgb(c){
    c = String(c || '').trim();
    let m = /^#([0-9a-f]{3})$/i.exec(c);
    if(m) return m[1].split('').map(x=> parseInt(x + x, 16));
    m = /^#([0-9a-f]{6})/i.exec(c);
    if(m) return [0, 2, 4].map(i=> parseInt(m[1].slice(i, i + 2), 16));
    m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(c);
    return m ? [+m[1], +m[2], +m[3]] : null;
  }
  function paintThemeLogo(){
    const img = document.querySelector('.plaque-logo');
    if(!img) return;
    if(!img.dataset.src) img.dataset.src = img.src;
    const skin = lookPrefs.skin || 'felt';
    let pal = LOGO_PAL[skin];
    if(!pal){
      const cs = getComputedStyle(document.documentElement), v = (n)=> cs.getPropertyValue(n).trim();
      pal = { field:v('--board-border'), cool:v('--board-light'), warm:v('--brass-soft'), light:v('--surface') };
      if(!['field', 'cool', 'warm', 'light'].every(k=> logoRgb(pal[k]))) pal = LOGO_PAL.felt;
    }
    const key = skin + '|' + JSON.stringify(pal);
    if(key===LOGO_KEY) return;
    LOGO_KEY = key;
    // the glow: the logo's two colours for this skin (paper skins glow softly)
    const wrap = img.parentNode && img.parentNode.classList.contains('plaque-logo-wrap') ? img.parentNode : null;
    const lg = (a, b, o)=>{ if(!wrap) return; wrap.style.setProperty('--lg-a', a); wrap.style.setProperty('--lg-b', b); wrap.style.setProperty('--lg-o', String(o)); };
    if(pal.glow) lg(pal.glow[0], pal.glow[1], .9);
    else if(pal.steps) lg(pal.steps[3], pal.steps[2], .9);
    else if(pal.paper) lg(pal.warm, pal.cool, .35);
    else lg(pal.cool, pal.warm, 1);
    const gl = pal.glass || [pal.cool, pal.warm], root = document.documentElement;
    root.style.setProperty('--glass-a', gl[0]); root.style.setProperty('--glass-b', gl[gl.length - 1]);
    const draw = ()=>{ try{
      if(LOGO_KEY!==key) return;
      const W = LOGO_IMG.naturalWidth, H = LOGO_IMG.naturalHeight, cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const cx = cv.getContext('2d'); cx.drawImage(LOGO_IMG, 0, 0);
      const im = cx.getImageData(0, 0, W, H), p = im.data;
      const C = gl.map(logoRgb), dark = logoRgb(pal.field) || [20, 22, 28], lite = logoRgb(pal.light) || [255, 255, 255];
      const mix = (a, b, t)=> a + (b - a)*t, st = (a, b, x)=>{ const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return t*t*(3 - 2*t); };
      for(let i = 0; i < p.length; i += 4){
        if(!p[i + 3]) continue;
        const r = p[i]/255, g = p[i + 1]/255, b = p[i + 2]/255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn)/mx : 0;
        const L = .3*r + .59*g + .11*b, n = i/4, x = (n % W)/W, y = Math.floor(n/W)/H;
        // the theme's light through the glass, its colors from the top left to the bottom right (a soft bend across)
        let t = Math.max(0, Math.min(1, .12 + .5*x + .55*y - .25 + .06*Math.sin(x*9 + y*4)));
        let tint;
        if(C.length > 2){ const k = t*2, j = k < 1 ? 0 : 1; tint = [0, 1, 2].map(c=> mix(C[j][c], C[j + 1][c], k - j)); }
        else tint = [0, 1, 2].map(c=> mix(C[0][c], C[1][c], t));
        const glass = st(.34, .56, L), hi = st(.86, .985, L), rain = st(.14, .42, sat)*glass;
        for(let c = 0; c < 3; c++){
          const v = p[i + c];
          const body = mix(tint[c]*mix(.5, 1.06, st(.5, .88, L)), lite[c], .16 + .34*st(.74, .9, L));      // colored glass: deeper in its shadows
          const bev = mix(body, 255, hi*.92), rb = mix(bev, v, rain*.55);                                  // white where the light hits; the rainbow kept
          const solid = mix(dark[c], 255, Math.max(0, L - .16)*.42);                                        // the D-pad, the edge: the theme's dark, their own sheen
          const led = r > .72 && g < .6 && sat > .4 && !(y > .6);
          p[i + c] = Math.max(0, Math.min(255, Math.round(led ? mix(C[C.length - 1][c], 255, .28) : mix(solid, rb, glass))));
        }
        // see-through: the theme's own page shows in the glass's flat parts
        p[i + 3] = Math.round(p[i + 3]*mix(1, .8, glass*(1 - hi)*(1 - rain)));
      }
      cx.putImageData(im, 0, 0);
      img.src = cv.toDataURL('image/png');
      const sm = document.createElement('canvas'); sm.width = sm.height = 108;
      const sx = sm.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(cv, W*.02, H*.02, W*.96, H*.96, 0, 0, 108, 108);
      root.style.setProperty('--cc-logo', 'url('+sm.toDataURL('image/png')+')');
    }catch(e){ img.src = img.dataset.src; root.style.removeProperty('--cc-logo'); } };
    if(!LOGO_IMG){ LOGO_IMG = new Image(); LOGO_IMG.src = img.dataset.src; }
    if(LOGO_IMG.complete && LOGO_IMG.naturalWidth) draw(); else LOGO_IMG.onload = draw;
  }
