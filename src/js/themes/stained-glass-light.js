  /* ============ STAINED GLASS: THE LIGHT (skin 'glass', 2026-11-30) ============
     By day the sun, by night the moon (Settings > Appearance: Day / Night / System, as dnNight() says) crosses the sky
     behind the rose window by the local clock, and the light of a two-light leaded window (two pointed lancets and a
     small roundel, in ruby, honey, periwinkle and clear gold) falls on every full board, placed away from the light:
     right and low in the morning, compact and high at midday, long and sheared to the left at the end of the day. By
     night a lantern's warm pool from above and the moon's cool panes, faint or long as the moon is. The light is its own
     layer, each full board's ::before, between the panes (the board's own background) and the squares (no blend mode, no
     mask, no filter): where it falls the pale glass is brighter and colored (round 2: the light shows through it), the
     cobalt lit in its own hue with points of light caught in it, and a touch of room shade outside the light; every
     square mark, piece and arrow paints over it.
     It never animates and never runs per move: one update when the theme or day and night change, then at most one a
     minute (a timer to the minute's turn), each written into <style id="sg-light"> (the boards) or <style id="sg-sky">
     (the sun or moon: a transform on #sg-sun and its mask moved the other way) only when its text changed. Held still
     while Play Online or Puzzle Rush is open (where it is dimmed) and while the page is hidden; with reduced motion one
     still picture (a theme or day/night change, or coming back after more than a minute away, repaints it).
     The sun keeps a 40 degrees north day from the date (no location is asked for): rise and set from the date, noon at
     12:00 standard time; Day picked after sunset holds it low in the west until midnight, low in the east after. The
     moon keeps its own hours: highest at 12:00 + 24 h x its phase, up for 6.2 h either side; down, it waits at the
     horizon nearer in time. Its phase comes from the date (a mean synodic month). */
  const SG = { board:null, sky:null, sun:null, timer:0, rz:0, kBoard:'', kSky:'', mq:null, state:null, hiddenAt:0, paints:0, writes:0,
    boardKey:'', boardText:'', seen:null, seenKey:'' };
  // switches, one constant each. frost: the page header as frosted glass, so the sun at midday blooms through it (on);
  // off, the header stays vellum and the disc's light is painted on it where it stands behind it (the bloom). No outline on
  // the frosted header: measured, an inset outline round it under the logo's always-running glow made Chrome repaint the
  // whole page every frame (Game History's scroll painted seven times Felt's). sunNormal: the sun at normal blend (alpha
  // .6), if a browser draws the screened sun wrong. flat: the light's panes in flat fills instead of soft gradients, if a
  // browser draws the gradients wrong.
  const SG_OPTS = { frost:true, sunNormal:false, flat:false };
  try{ SG.mq = matchMedia('(prefers-reduced-motion: reduce)'); }catch(e){}
  function sgNow(){ return typeof window.__sgClockFn==='function' ? window.__sgClockFn() : new Date(); }      // the kit's frozen clock, else now
  function sgDay(d){
    const y0 = new Date(d.getFullYear(), 0, 1), n = Math.floor((d - y0) / 864e5) + 1;
    const dec = -23.44 * Math.cos(2 * Math.PI * (n + 10) / 365) * Math.PI / 180, lat = 40.76 * Math.PI / 180;
    const half = Math.acos(Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(dec)))) * 12 / Math.PI;
    const jan = y0.getTimezoneOffset(), jul = new Date(d.getFullYear(), 6, 1).getTimezoneOffset();
    const noon = 12 + (d.getTimezoneOffset() < Math.max(jan, jul) ? 1 : 0);
    return { rise:noon - half, set:noon + half, noon };
  }
  // 0 new, .25 first quarter, .5 full, .75 last quarter (a mean synodic month from the new moon of 2000-01-06 18:14 UTC)
  function sgPhase(d){ const syn = 29.530588853; let p = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % syn; if(p < 0) p += syn; return p / syn; }
  // where the light comes from: t 0 at the eastern horizon (left) .. 1 at the western (right); el its height, az -1 east .. 1 west
  function sgState(d){
    d = d || sgNow();
    const night = dnNight(), h = d.getHours() + d.getMinutes() / 60, day = sgDay(d), phase = sgPhase(d);
    let t, held = false, lit = 1;
    if(!night){
      t = (h - day.rise) / (day.set - day.rise);
      if(t < 0 || t > 1){ held = true; t = h >= day.noon ? .975 : .025; }
    } else {
      lit = (1 - Math.cos(2 * Math.PI * phase)) / 2;
      let dt = h - (12 + 24 * phase); dt -= 24 * Math.round(dt / 24);           // hours from its crossing, -12 .. 12
      if(Math.abs(dt) <= 6.2) t = (dt + 6.2) / 12.4;
      else { held = true; t = dt > 0 ? .985 : .015; }                           // just set: west; rising soon: east
    }
    const el = Math.sin(Math.PI * t), az = -Math.cos(Math.PI * t);
    return { night, t, el, az, low:1 - el, held, phase, lit, h, wx:sgWx() };
  }
  const sgMix = (a, b, k)=> a.map((v, i)=> Math.round(v + (b[i] - v) * k));
  const sgRgba = (c, a)=> 'rgba(' + c.join(',') + ',' + (Math.round(a * 1000) / 1000) + ')';
  const sgHex = (c)=> '#' + c.map(v=> v.toString(16).padStart(2, '0')).join('');
  const sgRgb = (h)=> [1, 3, 5].map(i=> parseInt(h.slice(i, i + 2), 16));
  const SG_ESC = { '%':'%25', '<':'%3C', '>':'%3E', '#':'%23' };
  const sgEsc = (svg)=> svg.replace(/[%<>#]/g, (c)=> SG_ESC[c]);
  const sgUri = (svg)=> 'url("data:image/svg+xml,' + sgEsc(svg) + '")';

  // ---- the window thrown on the board, in window units (u, v from -.5 to .5, v down) ----
  // Two lancets (u -.47 .. -.05 and .05 .. .47; sill v .5, springing -.12, equilateral pointed heads, apex about -.48),
  // each with a clear-gold border .035 wide along its jambs and arch (cut in six, one path), a head pane and two field panes
  // (v -.12 .. .19, .19 .. .5); a small roundel (r .06) at (0, -.30) between the heads. Every pane is its shape inset by
  // .008 (the came between them: a thin unlit line), its light even over the pane and soft only at its corners.
  // [day colour, night role, path, bbox]: R ruby, H honey, P periwinkle, G clear gold; night: the fields silver, the rest lilac.
  const SG_WIN = (()=>{
    const n = (x)=> String(Math.round(x * 10000) / 10000), I = .008, BW = .035, SP = -.12, MID = .19, SILL = .5;
    const rect = (x0, y0, x1, y1)=> 'M' + n(x0) + ' ' + n(y0) + 'H' + n(x1) + 'V' + n(y1) + 'H' + n(x0) + 'Z';
    const out = [];
    // [colour, night role, path, bbox (u0, v0, u1, v1)]
    const bb = (p, b)=>{ p.push(b); return p; };
    for(const [u0, u1, K] of [[-.47, -.05, ['R', 'P', 'H']], [.05, .47, ['H', 'R', 'P']]]){
      const w = u1 - u0, um = (u0 + u1) / 2, hw = w / 2;
      // the head: arcs of radius w - BW - I about the opposite jambs' springing points
      const rH = w - BW - I, yb = SP - I, dx = Math.sqrt(rH * rH - I * I), ay = SP - Math.sqrt(rH * rH - hw * hw);
      out.push(bb([K[0], 'L', 'M' + n(u1 - dx) + ' ' + n(yb) + 'A' + n(rH) + ' ' + n(rH) + ' 0 0 1 ' + n(um) + ' ' + n(ay) + 'A' + n(rH) + ' ' + n(rH) + ' 0 0 1 ' + n(u0 + dx) + ' ' + n(yb) + 'Z'], [u1 - dx, ay, u0 + dx, yb, um]));
      out.push(bb([K[1], 'S', rect(u0 + BW + I, SP + I, u1 - BW - I, MID - I)], [u0 + BW + I, SP + I, u1 - BW - I, MID - I]));
      out.push(bb([K[2], 'S', rect(u0 + BW + I, MID + I, u1 - BW - I, SILL - I)], [u0 + BW + I, MID + I, u1 - BW - I, SILL - I]));
      // the border: the jambs in two pieces each, the arch in two (they meet at the apex): one path (its six pieces)
      let bd = '';
      for(const [x0, x1] of [[u0 + I, u0 + BW - I], [u1 - BW + I, u1 - I]]) bd += rect(x0, SP + I, x1, MID - I) + rect(x0, MID + I, x1, SILL - I);
      const ro = w - I, ri = w - BW + I, top = (r)=> SP - Math.sqrt(r * r - (hw + I) * (hw + I));
      const ao = Math.sqrt(ro * ro - I * I), ai = Math.sqrt(ri * ri - I * I);
      bd += 'M' + n(u1 - ao) + ' ' + n(yb) + 'A' + n(ro) + ' ' + n(ro) + ' 0 0 1 ' + n(um - I) + ' ' + n(top(ro)) + 'L' + n(um - I) + ' ' + n(top(ri)) + 'A' + n(ri) + ' ' + n(ri) + ' 0 0 0 ' + n(u1 - ai) + ' ' + n(yb) + 'Z';
      bd += 'M' + n(um + I) + ' ' + n(top(ro)) + 'A' + n(ro) + ' ' + n(ro) + ' 0 0 1 ' + n(u0 + ao) + ' ' + n(yb) + 'L' + n(u0 + ai) + ' ' + n(yb) + 'A' + n(ri) + ' ' + n(ri) + ' 0 0 0 ' + n(um + I) + ' ' + n(top(ri)) + 'Z';
      out.push(['G', 'L', bd]);
    }
    const rr = .06 - I;
    out.push(['G', 'L', 'M' + n(-rr) + ' -.3A' + n(rr) + ' ' + n(rr) + ' 0 1 1 ' + n(rr) + ' -.3A' + n(rr) + ' ' + n(rr) + ' 0 1 1 ' + n(-rr) + ' -.3Z']);
    return out;
  })();
  // the 32 pale and 32 cobalt pane interiors (inside the lead: 3.25 of a pane's 100) in screen space, so a flipped board
  // takes the same light
  const SG_CLIP = (()=>{
    const d = ['', ''];
    for(let r = 0; r < 8; r++) for(let c = 0; c < 8; c++) d[(r + c) % 2] += 'M' + (c * 100 + 3.25) + ' ' + (r * 100 + 3.25) + 'h93.5v93.5h-93.5z';
    return "<clipPath id='l'><path d='" + d[0] + "'/></clipPath><clipPath id='d'><path d='" + d[1] + "'/></clipPath>";
  })();
  // the light's SVG starts the same every time (the panes' shapes and the two clips): escaped once
  const SG_HEAD = sgEsc("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 800' preserveAspectRatio='none'><defs>" + SG_CLIP);
  // the tints (round 2: lighter than the pale glass, so where the light falls the glass is brighter as well as colored: the
  // light shows through it): [noon, low sun, alpha cap at noon, at low sun]; the clear gold of the borders and the roundel
  // kept faint, so a thin piece never tints a square on its own
  const SG_TINT = { R:['#ffe4db', '#ffe2cf', .92, .94], H:['#ffefb8', '#ffeaac', .86, .80], P:['#eaecff', '#f9e8f6', .80, .86], G:['#fff3d2', '#ffeec0', .52, .54] };
  const sgQ = (v)=> Math.round(v * 2) / 2, sgA = (v)=> Math.round(v * 100) / 100;
  // the map from window to board (0 .. 1): A and B the window's axes, C its middle (thrown away from the light; the lower
  // the light, the farther down the board, so the pool's middle moves well over a square and a half between 9, 13 and 18).
  // The window is drawn 12% larger than the first sketch (A.x .65, B.y .74), so a lancet's light at midday covers more
  // than one file and never sits on a lone line of squares; it grows less as the light drops (1 + .35 low) and its middle
  // is held where both lancets stay on the board, so the light the eye sees really moves (right in the morning, high at
  // midday, low and to the left at dusk) instead of the board's edge cutting each end of the day back to the middle
  function sgMap(s){
    const k = 1 + .35 * s.low;
    const A = [.65 * k, .10 * s.az * s.low], B = [-.42 * s.az * (1 - .6 * s.el), .74 * (.8 + .35 * s.low)];
    // kept on the board across (the half-width of the two lancets) and down (the sill), so neither lancet is cut to a sliver
    const hw = .49 * Math.abs(A[0]), hh = .5 * Math.abs(B[1]);
    const C = [Math.min(1 - hw, Math.max(hw, .5 - .30 * s.az)), Math.min(1.1 - hh, .36 + .30 * s.low)];
    return { A, B, C, m:[A[0], A[1], B[0], B[1], C[0], C[1]].map(v=> sgQ(v * 800)) };
  }
  function sgGrad(id, rgb, a){
    if(SG_OPTS.flat) return '';
    const c = sgHex(rgb);
    return "<radialGradient id='" + id + "' r='.72'><stop offset='0' stop-color='" + c + "' stop-opacity='" + sgA(a) + "'/><stop offset='.7' stop-color='" + c + "' stop-opacity='" + sgA(a)
      + "'/><stop offset='.94' stop-color='" + c + "' stop-opacity='" + sgA(.65 * a) + "'/><stop offset='1' stop-color='" + c + "' stop-opacity='0'/></radialGradient>";
  }
  // how much of a coloured pane lands on the board (a 6 x 6 sample of its box through the map): a pane cut by the board's
  // edge to a strip under 1.4 squares across, or to under 1.2 squares in all, would leave a lone line of tinted squares
  // there, so it fades out (gone under .8 squares across, or .6 in all)
  function sgSeen(p, mp){
    const b = p[3]; if(!b || p[0]==='G') return 1;
    let inside = 0; const cols = new Set(), rows = new Set();
    for(let i = 0; i < 6; i++) for(let j = 0; j < 6; j++){
      const u = b[0] + (b[2] - b[0]) * (i + .5) / 6, v = b[1] + (b[3] - b[1]) * (j + .5) / 6;
      const x = mp.C[0] + u * mp.A[0] + v * mp.B[0], y = mp.C[1] + u * mp.A[1] + v * mp.B[1];
      if(x > 0 && x < 1 && y > 0 && y < 1){ inside++; cols.add(i); rows.add(j); }
    }
    if(inside===36) return 1;
    const sq = Math.abs(mp.A[0] * mp.B[1] - mp.A[1] * mp.B[0]) * (b[2] - b[0]) * (b[3] - b[1]) * 64 * inside / 36;
    const wide = Math.min(Math.hypot(mp.A[0], mp.A[1]) * (b[2] - b[0]) * 8 * cols.size / 6, Math.hypot(mp.B[0], mp.B[1]) * (b[3] - b[1]) * 8 * rows.size / 6);
    return Math.max(0, Math.min(1, (sq - .6) / .6, (wide - .8) / .6));
  }
  // the sun's glints: where the light falls on the cobalt the sun glances off the glass in soft warm streaks (a bright
  // core in a faint haze, never a point: points read as stars), laid along one slant with small turns, as light catches a
  // sheet's ripples. A pattern in the window's own units, so the streaks move with the light and draw out long when the
  // sun is low. By night there are none: the stars show through the cobalt instead (SG_STARS, and the theme's twinkling
  // layer, the board's ::after)
  const sgGlint = (x, y, r)=> "<path d='M" + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + "Z'/>";
  const sgStreak = (x, y, rx, ry, a)=> "<ellipse cx='" + x + "' cy='" + y + "' rx='" + rx + "' ry='" + ry + "' transform='rotate(" + a + ' ' + x + ' ' + y + ")'/>";
  const SG_SPARK = "<radialGradient id='kg'><stop offset='0' stop-color='#fff8e4'/><stop offset='.35' stop-color='#ffeab8' stop-opacity='.75'/><stop offset='1' stop-color='#ffd98a' stop-opacity='0'/></radialGradient>"
    + "<radialGradient id='kh'><stop offset='0' stop-color='#ffe6a8' stop-opacity='.45'/><stop offset='1' stop-color='#ffe0a0' stop-opacity='0'/></radialGradient>"
    + "<pattern id='k' patternUnits='userSpaceOnUse' width='.2' height='.2' patternTransform='rotate(9)'>"
    + "<g fill='url(#kh)'>" + sgStreak(.05, .06, .05, .014, -34) + sgStreak(.15, .155, .034, .01, -28) + '</g>'
    + "<g fill='url(#kg)'>" + sgStreak(.05, .06, .036, .0042, -34) + sgStreak(.063, .072, .014, .0024, -40) + sgStreak(.15, .155, .024, .0034, -28) + sgStreak(.165, .045, .012, .0022, -36) + sgStreak(.03, .165, .016, .0026, -31) + '</g></pattern>';
  // the stars behind the cobalt by night: a field fixed to the board (seen only through the cobalt panes), small and
  // scattered, a few with four points
  const SG_STARS = "<pattern id='st' patternUnits='userSpaceOnUse' width='200' height='200'><g fill='#eef2ff'>"
    + "<circle cx='18' cy='22' r='1.3'/><circle cx='77' cy='9' r='.9'/><circle cx='131' cy='31' r='1.1'/><circle cx='186' cy='17' r='.8'/><circle cx='42' cy='68' r='.9'/>"
    + "<circle cx='163' cy='84' r='1.2'/><circle cx='12' cy='121' r='1'/><circle cx='88' cy='116' r='.8'/><circle cx='146' cy='138' r='1.3'/><circle cx='58' cy='171' r='1.1'/>"
    + "<circle cx='121' cy='189' r='.9'/><circle cx='191' cy='158' r='1'/>" + sgGlint(110, 72, 3.2) + sgGlint(27, 147, 2.6) + '</g>'
    + "<g fill='url(#sth)'><circle cx='110' cy='72' r='7'/><circle cx='27' cy='147' r='6'/><circle cx='163' cy='84' r='4.5'/></g></pattern>"
    + "<radialGradient id='sth'><stop offset='0' stop-color='#dfe6ff' stop-opacity='.55'/><stop offset='1' stop-color='#dfe6ff' stop-opacity='0'/></radialGradient>";
  const sgFill = (id, rgb, a)=> SG_OPTS.flat ? "fill='" + sgHex(rgb) + "' fill-opacity='" + sgA(.8 * a) + "'" : "fill='url(#" + id + ")'";
  // No lone patch of colour: a coarse model of where the coloured panes (and by night the lantern) light a square (more
  // than half of 16 points round it under a pane: a pane holds at least half its strength over its whole shape), grouped
  // as the eye groups them (8 neighbours); a pane whose lit squares all fall in groups under 4 squares is left out, so the
  // light never sits on one, two or three squares by itself (a fleck that would read as a highlight). Once a minute at
  // most: about 64 x 16 x 9 point tests.
  function sgLone(mp, lantern, seen){
    const det = mp.A[0] * mp.B[1] - mp.A[1] * mp.B[0], drop = new Set();
    if(Math.abs(det) < 1e-6) return drop;
    const inPane = (p, u, v)=>{
      const b = p[3]; if(!b || p[0]==='G') return false;
      if(u <= b[0] || u >= b[2] || v <= b[1] || v >= b[3]) return false;
      if(b.length > 4){ const hw = (b[2] - b[0]) / 2; return v >= b[1] + (b[3] - b[1]) * Math.abs(u - b[4]) / hw * .75; }   // a head: under its arch
      return true;
    };
    const lit = [], by = [];
    for(let q = 0; q < 64; q++){
      const r = q >> 3, c = q & 7, cnt = {};
      let n = 0, warm = 0;
      for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++){
        // 16 points round the square, a fifth of the way in (where a square's colour is read, clear of its piece)
        const f = [.18, .39, .61, .82][i], side = [[f, .18], [f, .82], [.18, f], [.82, f]][j];
        const x = (c + side[0]) / 8, y = (r + side[1]) / 8, dx = x - mp.C[0], dy = y - mp.C[1];
        const u = (dx * mp.B[1] - dy * mp.B[0]) / det, v = (mp.A[0] * dy - mp.A[1] * dx) / det;
        for(let k = 0; k < SG_WIN.length; k++) if(seen[k] >= .5 && inPane(SG_WIN[k], u, v)){ cnt[k] = (cnt[k] || 0) + 1; n++; break; }
        if(lantern && Math.hypot(x - .40, y - .36) < .25) warm++;
      }
      lit.push(n >= 9 || warm >= 9); by.push(cnt);
    }
    const group = new Array(64).fill(-1), size = [];
    for(let q = 0; q < 64; q++){
      if(!lit[q] || group[q] >= 0) continue;
      const g = size.length, st = [q]; group[q] = g; let m = 0;
      while(st.length){ const z = st.pop(); m++; const r = z >> 3, c = z & 7;
        for(let dr = -1; dr <= 1; dr++) for(let dc = -1; dc <= 1; dc++){ const r2 = r + dr, c2 = c + dc, z2 = r2 * 8 + c2; if(r2 >= 0 && r2 < 8 && c2 >= 0 && c2 < 8 && lit[z2] && group[z2] < 0){ group[z2] = g; st.push(z2); } } }
      size.push(m);
    }
    const keep = new Set();
    for(let q = 0; q < 64; q++) if(lit[q]) for(const k in by[q]){ if(size[group[q]] >= 4) keep.add(+k); else drop.add(+k); }
    keep.forEach(k=> drop.delete(k));
    return drop;
  }
  // which panes are drawn, and how strongly (sgSeen, sgLone): once per placement, shared by the full and the dim picture
  function sgSeenAll(mp, night){
    const key = night + mp.m.join();
    if(SG.seenKey!==key){ const seen = SG_WIN.map((p)=> sgSeen(p, mp)); sgLone(mp, night, seen).forEach(i=> seen[i] = 0); SG.seen = seen; SG.seenKey = key; }
    return SG.seen;
  }
  // the board's light: one SVG (the pale panes' tints and the cobalt's lift, each clipped to its panes) and, by day, the
  // room's shade as a CSS gradient round the light. dim: the clock boards' version (the pale tints only, at .4)
  function sgBoard(s, dim){
    const mp = sgMap(s), M = "transform='matrix(" + mp.m.join(' ') + ")'", f = dim ? .4 : 1;
    let defs = '', pale = '', cob = '', shade = '';
    // each pane drawn as its own path (a <use> of a shared one costs more to build than the bytes it saves)
    const use = (i, fill, id)=> "<path" + (id ? " id='c" + i + "'" : '') + " d='" + SG_WIN[i][2] + "'" + (fill ? ' ' + fill : '') + '/>';
    // the sparkles' pass: the cobalt panes again, by reference (their ids), not their paths written twice
    const spark = (seen)=> SG_WIN.map((p, i)=> seen[i] >= .5 && p[0]!=='G' ? "<use href='#c" + i + "'/>" : '').join('');
    if(!s.night){
      // (2026-12-06: under cloud the light through the glass is weaker and diffuse, no glints)
      const w = Math.pow(s.low, 1.6), k = (.78 + .22 * s.el) * (1 - .62 * s.wx.cover), fills = {};
      for(const key in SG_TINT){
        const T = SG_TINT[key], rgb = sgMix(sgRgb(T[0]), sgRgb(T[1]), w), a = (T[2] + (T[3] - T[2]) * w) * k * f;
        defs += sgGrad('g' + key, rgb, a); fills[key] = sgFill('g' + key, rgb, a);
      }
      const seen = sgSeenAll(mp, false);
      const op = (i)=> seen[i] < 1 ? " opacity='" + sgA(seen[i]) + "'" : '';
      pale = SG_WIN.map((p, i)=> seen[i] > 0 ? use(i, fills[p[0]] + op(i)) : '').join('');
      if(!dim){
        const C = [80, 112, 192], a = .58 * k;
        defs += sgGrad('gC', C, a);
        cob = "<g " + sgFill('gC', C, a) + ">" + SG_WIN.map((p, i)=> seen[i] > 0 && p[0]!=='G' ? use(i, op(i).trim(), true) : '').join('') + '</g>'
          + (s.wx.cover < .6 ? "<g fill='url(#k)' opacity='" + sgA(.95 * k) + "'>" + spark(seen) + '</g>' : '');
        if(s.wx.cover < .6) defs += SG_SPARK;
        // the room's shade round the light: clear over the window's footprint, then a long gentle rise (about 4.4 squares)
        // to a pale pane 5% darker at most (rgba .03: composited in sRGB a dark wash darkens far more than its alpha)
        const fx = 50 * Math.abs(mp.A[0]) + 50 * Math.abs(mp.B[0]) + 8, fy = 50 * Math.abs(mp.B[1]) + 50 * Math.abs(mp.A[1]) + 8;
        const rx = Math.round(fx + 55), ry = Math.round(fy + 55), clear = Math.round(100 * Math.min(fx / rx, fy / ry));
        shade = 'radial-gradient(ellipse ' + rx + '% ' + ry + '% at ' + Math.round(mp.C[0] * 100) + '% ' + Math.round(mp.C[1] * 100) + '%, transparent ' + clear + '%, rgba(66,46,30,.05))';
      }
    } else {
      // a lantern's warm pool from above (fixed; on the cobalt a lamplit blue as strong to the eye as the warm pale glass,
      // so the pool is one piece of light, not a checkerboard), and the moon's panes: silver fields, lilac heads, roundel and borders
      const km = s.lit * (.35 + .65 * s.el) * (1 - .9 * s.wx.cover), am = .34 * km * f;
      defs += "<radialGradient id='nL' gradientUnits='userSpaceOnUse' cx='320' cy='288' r='328'><stop offset='0' stop-color='#e6c999' stop-opacity='" + sgA(.38 * f) + "'/><stop offset='.45' stop-color='#e6c999' stop-opacity='" + sgA(.36 * f) + "'/><stop offset='.7' stop-color='#e6c999' stop-opacity='" + sgA(.22 * f) + "'/><stop offset='1' stop-color='#e6c999' stop-opacity='0'/></radialGradient>";
      defs += sgGrad('gS', [205, 204, 210], am) + sgGrad('gL', [211, 202, 215], am);
      const fS = sgFill('gS', [205, 204, 210], am), fL = sgFill('gL', [211, 202, 215], am);
      const seen = sgSeenAll(mp, true);
      const op = (i)=> seen[i] < 1 ? " opacity='" + sgA(seen[i]) + "'" : '';
      pale = "<rect width='800' height='800' fill='url(#nL)'/><g " + M + ">" + SG_WIN.map((p, i)=> seen[i] > 0 ? use(i, (p[1]==='S' ? fS : fL) + op(i)) : '').join('') + '</g>';
      if(!dim){
        defs += "<radialGradient id='nD' gradientUnits='userSpaceOnUse' cx='320' cy='288' r='328'><stop offset='0' stop-color='#4f64a0' stop-opacity='.41'/><stop offset='.45' stop-color='#4f64a0' stop-opacity='.39'/><stop offset='.7' stop-color='#4f64a0' stop-opacity='.23'/><stop offset='1' stop-color='#4f64a0' stop-opacity='0'/></radialGradient>";
        const C = [54, 96, 158], a = .45 * km;
        defs += sgGrad('gC', C, a);
        cob = "<rect width='800' height='800' fill='url(#nD)'/><g " + M + " " + sgFill('gC', C, a) + ">" + SG_WIN.map((p, i)=> seen[i] > 0 && p[0]!=='G' ? use(i, op(i).trim(), true) : '').join('') + '</g>'
          + (s.wx.cover < .6 ? "<rect width='800' height='800' fill='url(#st)' opacity='.85'/>" : '');
        if(s.wx.cover < .6) defs += SG_STARS;
        shade = 'radial-gradient(ellipse 90% 86% at 40% 36%, transparent 30%, rgba(40,26,16,.04))';
      }
    }
    if(!s.night){ pale = '<g ' + M + '>' + pale + '</g>'; if(cob) cob = '<g ' + M + '>' + cob + '</g>'; }
    else if(dim && s.wx.cover < .6){ defs += SG_STARS; cob = "<rect width='800' height='800' fill='url(#st)' opacity='.75'/>"; }
    const svg = defs + '</defs>' + "<g clip-path='url(#l)'>" + pale + '</g>' + (cob ? "<g clip-path='url(#d)'>" + cob + '</g>' : '') + '</svg>';
    return 'url("data:image/svg+xml,' + SG_HEAD + sgEsc(svg) + '")' + (shade ? ', ' + shade : '');
  }
  // the moon's face for its phase: the lit part a half disc and a half ellipse (lit on the right while it waxes), soft
  // maria inside it; earthshine (the whole disc, faint, exactly behind) only for a crescent; no dark limb otherwise
  function sgMoonUri(p, lit){
    const k = Math.cos(2 * Math.PI * p), rx = Math.abs(k) * 46, wax = p < .5;
    const litD = 'M50 4A46 46 0 0 ' + (wax ? 1 : 0) + ' 50 96A' + rx.toFixed(1) + ' 46 0 0 ' + ((k > 0) === wax ? 0 : 1) + ' 50 4Z';
    // (2026-12-01: seen through the glass its edge is soft: the whole face blurred a little (feathered limb and terminator),
    // a breath of the glass through it; drawn in a larger box (-16..116) so the blur is never cut off by the picture's edge)
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='-16 -16 132 132'><defs><filter id='f' x='-16' y='-16' width='132' height='132' filterUnits='userSpaceOnUse'><feGaussianBlur stdDeviation='1.4'/></filter><radialGradient id='l' cx='.42' cy='.4' r='.62'><stop offset='0' stop-color='#fbfaf3'/><stop offset='1' stop-color='#d9dbe0'/></radialGradient><clipPath id='c'><path d='" + litD + "'/></clipPath>"
      + "<radialGradient id='m'><stop offset='0' stop-color='#8e94a4' stop-opacity='.5'/><stop offset='.6' stop-color='#8e94a4' stop-opacity='.28'/><stop offset='1' stop-color='#8e94a4' stop-opacity='0'/></radialGradient></defs>"
      + "<g filter='url(#f)' opacity='.88'>" + (lit < .4 ? "<circle cx='50' cy='50' r='46' fill='#9aa3b8' opacity='.14'/>" : '')
      + "<g clip-path='url(#c)'><circle cx='50' cy='50' r='46' fill='url(#l)'/><g fill='url(#m)'><ellipse cx='37' cy='35' rx='15' ry='11' transform='rotate(-20 37 35)'/><ellipse cx='61' cy='31' rx='9' ry='7'/><ellipse cx='56' cy='58' rx='17' ry='12' transform='rotate(25 56 58)'/><ellipse cx='33' cy='63' rx='8' ry='9'/><ellipse cx='70' cy='47' rx='6' ry='9'/></g></g></g></svg>";
    return sgUri(svg);
  }
  // the sun: a white-gold disc of about 76 px (2026-12-01: was 60) and its glow, warm near the horizon; high in the sky
  // the glow spreads wider (sc, the element's scale), the disc's stops drawn smaller by the same factor so it keeps its
  // size. The moon: its face for the phase and a cool glow, never scaled; a supermoon (2026-12-01, the user's wish: was
  // 56 px): 11% of the screen's width, 84 to 176 px (about 166 on a 1512 screen), its glow widened with it
  function sgSunImg(s){
    // (2026-12-06) overcast: the disc hidden, only a dim brightening of the cloud where it stands
    if(s.wx.cover >= .8) return { sc:1, img:s.night ? 'radial-gradient(circle closest-side, rgba(150,160,190,.16), rgba(130,140,170,.06) 45%, transparent 80%)'
      : 'radial-gradient(circle closest-side, rgba(244,242,236,.42), rgba(232,232,228,.2) 40%, rgba(220,222,224,.07) 70%, transparent 95%)' };
    if(s.night && s.wx.cover > 0) return { sc:1, img:sgMoonUri(s.phase, s.lit) + ' 50% 50% / clamp(111px, 14.52vw, 232px) clamp(111px, 14.52vw, 232px) no-repeat, radial-gradient(circle closest-side, rgba(200,214,255,.42), rgba(176,196,246,.3) 20%, rgba(160,182,240,.16) 34%, rgba(140,160,230,.06) 58%, transparent 88%)' };
    if(s.night) return { sc:1, img:sgMoonUri(s.phase, s.lit) + ' 50% 50% / clamp(111px, 14.52vw, 232px) clamp(111px, 14.52vw, 232px) no-repeat, radial-gradient(circle closest-side, rgba(200,214,255,.55), rgba(176,196,246,.4) 20%, rgba(160,182,240,.22) 34%, rgba(140,160,230,.08) 58%, transparent 88%)' };
    const warm = Math.pow(1 - s.el, 1.5), sc = 1 + .9 * s.el * s.el, q = (v)=> (v / sc).toFixed(1) + '%';
    const core = sgMix([255, 251, 236], [255, 176, 92], warm), mid = sgMix([255, 238, 196], [255, 140, 70], warm), m = 1 - .5 * s.wx.cover;
    return { sc, img:'radial-gradient(circle closest-side, ' + sgRgba(core, m) + ' 0 ' + q(10.6) + ', ' + sgRgba(mid, .96 * m) + ' ' + q(13.1) + ', ' + sgRgba(mid, .72 * m) + ' ' + q(20) + ', '
      + sgRgba(mid, .46 * m) + ' 31%, ' + sgRgba(mid, .24 * m) + ' 52%, ' + sgRgba(mid, .09 * m) + ' 76%, transparent 100%)' };
  }
  // where the disc stands (vw, vh): wide screens (desktop, an iPad on its side) cross the whole sky, the side margins in
  // the morning and evening and the page's top at midday; narrow ones keep it in the top band, behind or over the header
  // (round 2: high in the sky the disc stands up to 5vh lower on wide screens, so its middle is under the frosted header
  // below the header's glass edge, not behind the band itself)
  function sgSunXY(s, wide){ return [50 - 37 * Math.cos(Math.PI * s.t), wide ? 84 - 82.5 * Math.pow(s.el, .35) + 5 * Math.pow(s.el, 3) : 3 + 9 * (1 - Math.pow(s.el, .5))]; }
  // #sg-sun's place: its centre on the disc (vw / vh), scaled about it by sc; its mask (the rose's openings, the wall's
  // size, centred on the window) drawn back by the same amounts, so the mask stays on the window (S = max(122vw, 122vh))
  function sgSunPlace(X, Y, sc){
    X = X.toFixed(2); Y = Y.toFixed(2);
    const k = sc.toFixed(3), mx = 'calc(360px + (50vw - max(61vw, 61vh) - ' + X + 'vw) / ' + k + ')', my = 'calc(360px + (50vh - max(61vw, 61vh) - ' + Y + 'vh) / ' + k + ')';
    const ms = 'calc(max(122vw, 122vh) / ' + k + ')';
    return 'transform:translate(calc(' + X + 'vw - 360px), calc(' + Y + 'vh - 360px)) scale(' + k + ');'
      + ' -webkit-mask-position:' + mx + ' ' + my + '; mask-position:' + mx + ' ' + my + ';'
      + ' -webkit-mask-size:' + ms + ' ' + ms + '; mask-size:' + ms + ' ' + ms + ';';
  }
  function sgSky(s){
    const R = ':root[data-skin="glass"]:not([data-custom-bg]) #sg-sun', sun = sgSunImg(s), nw = sgSunXY(s, false), ww = sgSunXY(s, true);
    let t = R + '{ ' + sgSunPlace(nw[0], nw[1], sun.sc) + ' background:' + sun.img + ';' + (SG_OPTS.sunNormal ? ' mix-blend-mode:normal; opacity:.6;' : '') + ' }\n'
      + '@media (min-width:1100px){ ' + R + '{ ' + sgSunPlace(ww[0], ww[1], sun.sc) + ' } }\n';
    const P = ':root[data-skin="glass"]:not([data-custom-bg]) .plaque';
    // (background-color only: the card's glass edge is its background's layers, round 2)
    // the frosted header is the theme's static CSS (round 2: a minute's update then restyles the sun alone); with the frost
    // off the header goes back to vellum here and takes the bloom
    if(SG_OPTS.frost) return t;
    t += P + '{ background-color:var(--surface); -webkit-backdrop-filter:none; backdrop-filter:none; }\n';
    // the bloom: while the disc stands behind the page header (at the top of the page), its light on the vellum there,
    // warm by day and cool by night, from the header's own place (written again when the window is resized)
    const pl = document.getElementById('page-header'), r = pl && pl.offsetParent ? pl.getBoundingClientRect() : null;
    if(r){
      const xy = sgSunXY(s, innerWidth >= 1100), X = innerWidth * xy[0] / 100, Y = innerHeight * xy[1] / 100, top = r.top + scrollY;
      if(Y < r.bottom + scrollY && X > r.left && X < r.right)
        t += P + '{ background-image:radial-gradient(circle 150px at ' + Math.round(X - r.left) + 'px ' + Math.max(-60, Math.round(Y - top)) + 'px, '
          + (s.night ? 'rgb(220 228 255 / .30)' : 'rgb(255 240 205 / .55)') + ', transparent); }\n';
    }
    return t;
  }

  // the sun's or moon's light on the cards: the window's cast (one of four still pictures, the theme's CSS) at the top of
  // every card, as far along it as the disc stands across the sky (light from far off falls the same way on each card):
  // gold while the sun is high, orange and leaning when it is low (from the left in the morning, the right in the
  // evening), silver by night while the moon is up and lit enough; none when it is down. Its own style element, written
  // only when it changes (the place in steps of 4% of the card: about every 25 minutes, so a minute's update leaves the
  // cards alone)
  function sgCardLight(s){
    if(s.wx.cover >= .8 || (s.night && s.lit * (.35 + .65 * s.el) < .15)) return '';
    const kind = s.night ? 'moon' : s.el > .3 ? 'gold' : s.t < .5 ? 'dawn' : 'dusk', W = kind==='dawn' || kind==='dusk' ? 430 : 330;
    // (kept between 12% and 88% of the card: a low light falls near the corner facing it, the whole cast on the card)
    const p = Math.round(Math.max(.12, Math.min(.88, (sgSunXY(s, innerWidth >= 1100)[0] - 13) / 74)) * 25) / 25, off = Math.round(W * (p - .5));
    const C = ':root[data-skin="glass"]:not([data-custom-bg]) ';
    return ['.drill-card', '.panel', '.arcade-bar', '.modal-card', '.hv-head', '.hv-card'].map((c)=> C + c).join(', ')
      + '{ --sg-cl-img:var(--sg-cl-' + kind + '); --sg-cl-pos:calc(' + (p * 100).toFixed(1) + '% + ' + off + 'px) -34px; }\n';
  }

