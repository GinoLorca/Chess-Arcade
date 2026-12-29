  /* ============ OUTER SPACE: EARTH, FROM WHERE THE SPACE STATION IS NOW (2026-12-29) ============
     The user asked for NASA's live view from the space station behind the app. That video only streams on YouTube, whose
     player allows nothing on top of it, so this draws the view instead, from NASA's own feed: the station's real place at
     this minute, the ground and clouds under it as NASA's satellites last photographed the whole planet (GIBS, the day's
     true-color tiles), the sun where it really is (so day, sunset and night come round every hour and a half) and, on the
     night side, NASA's map of the city lights. It never loops: the ground, the clouds and the light are different on every
     pass. Everything here runs in a worker with a canvas of its own (OffscreenCanvas), so the page never waits for it:
     the page only says how large, how often, and stop. outer-space-sky.js is the page's side. */

  // The station's orbit moved on to a moment (ms): the point under it as a unit vector (x to 0 N 0 E, y to 90 E, z north), its
  // height in km and that point's latitude and longitude. o = the published orbit (osTle). Two-body motion with the drift
  // Earth's bulge gives it: within about 20 km for days, which is far finer than anyone can see here.
  function osOrbitAt(o, ms){
    const D = Math.PI / 180, day = (ms - o.t) / 864e5, n = o.n * 2 * Math.PI, a = Math.cbrt(398600.4418 / (n / 86400) ** 2);
    const si = Math.sin(o.i * D), ci = Math.cos(o.i * D), k = 1.5 * 1.08262668e-3 * (6378.137 / (a * (1 - o.e * o.e))) ** 2 * n;
    const node = o.node * D - k * ci * day, M = o.m * D + n * day + o.nd * 2 * Math.PI * day * day;
    const u = o.w * D + k * (2 - 2.5 * si * si) * day + M + 2 * o.e * Math.sin(M) + 1.25 * o.e * o.e * Math.sin(2 * M);
    const turn = node - osTurn(ms), cu = Math.cos(u), su = Math.sin(u);
    const p = [Math.cos(turn) * cu - Math.sin(turn) * su * ci, Math.sin(turn) * cu + Math.cos(turn) * su * ci, su * si];
    const lat = Math.atan2(p[2], Math.hypot(p[0], p[1]) * .99330562);      // (on the real, slightly flat Earth)
    return { p, lat:lat / D, lon:Math.atan2(p[1], p[0]) / D, km:a * (1 - o.e * Math.cos(M)) - 6378.137 * (1 - .00335281 * Math.sin(lat) ** 2) };
  }
  // how far Earth has turned, in radians (sidereal time at Greenwich)
  function osTurn(ms){ return (280.46061837 + 360.98564736629 * (ms / 864e5 + 2440587.5 - 2451545)) % 360 * Math.PI / 180; }
  // where the sun stands straight overhead, as a unit vector in the same frame
  function osSunAt(ms){
    const D = Math.PI / 180, d = ms / 864e5 + 2440587.5 - 2451545, g = (357.528 + .9856003 * d) * D;
    const l = (280.46 + .9856474 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * D, e = 23.439 * D, t = osTurn(ms);
    const x = Math.cos(l), y = Math.cos(e) * Math.sin(l);
    return [Math.cos(t) * x + Math.sin(t) * y, Math.cos(t) * y - Math.sin(t) * x, Math.sin(e) * Math.sin(l)];
  }
  // the two published lines of an orbit read into numbers; null when they aren't the station's
  function osTle(text){
    const l = String(text).split(/\r?\n/).map((s)=> s.trimEnd()), a = l.find((s)=> s.startsWith('1 25544')), b = l.find((s)=> s.startsWith('2 25544'));
    if(!a || !b || a.length < 62 || b.length < 62) return null;
    const y = +a.slice(18, 20), o = { t:Date.UTC(y < 57 ? 2000 + y : 1900 + y, 0, 1) + (+a.slice(20, 32) - 1) * 864e5, nd:+a.slice(33, 43),
      i:+b.slice(8, 16), node:+b.slice(17, 25), e:+('.' + b.slice(26, 33).trim()), w:+b.slice(34, 42), m:+b.slice(43, 51), n:+b.slice(52, 63) };
    return Object.values(o).every(Number.isFinite) && o.i > 45 && o.i < 58 && o.n > 14 && o.n < 17 && o.e < .05 ? o : null;
  }

  // The worker. Its messages: { canvas, orbit, w, h, cx, cy, fl, fps, run, view, lag } once, later any of them again. It
  // answers { ready:1 } when the ground in view is there, { fail:why } when it can't draw or NASA's tiles don't come.
  function osEarthWorker(){
    const TILE = 512, ROW0 = { 3:0, 4:5, 5:15, 6:35 }, LOOK_W = 80, LOOK_H = 150, R = 6371;
    const DAY = 'VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/', NIGHT = 'VIIRS_CityLights_2012/default/default/500m/';      // (after "from": NASA's picture service, GIBS)
    const S = { gl:null, cv:null, u:{}, run:false, fps:20, w:0, h:0, cx:0, cy:0, fl:1, lag:0, still:false, glide:null, busy:0, bad:0, good:0, ready:false, dead:false, timer:0, want:[], wantAt:-1e9, last:0, frames:0, layers:52, from:'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/', keys:new Set(),
      view:{ km:900, yaw:0, pitch:30, roll:0, top:6, gain:1, dim:1 }, at:{ pitch:30, cy:0 }, held:0, from0:0 };
    const tiles = new Map(), free = [], look = new Uint8Array(LOOK_W * LOOK_H * 4);
    let dirty = true;
    const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
    const FS = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform vec3 uC, uX, uY, uZ, uSun;          // the camera's place and its right, up and forward; the sun
uniform vec4 uO, uK;                        // middle x, middle y, focal length (px), how bright on the page; height of the canvas, finest level, brightness, frame
uniform sampler2DArray uT; uniform sampler2D uL;
out vec4 o;
vec4 tile(int lv, vec2 g, int night){       // one level of the map at g (longitude and latitude, 0 to 1 from the upper left): color, and how far it has faded in
  float n = float(1 << (lv - 3)); vec2 c = vec2(10., 5.) * n, p = g * c, i = floor(p);
  i.y = clamp(i.y, 0., c.y - 1.); vec2 uv = p - i; i.x = mod(i.x, c.x);
  int y0 = lv==3 ? 0 : lv==4 ? 5 : lv==5 ? 15 : 35;
  vec4 e = texelFetch(uL, ivec2(int(i.x), int(i.y) + y0 + night * 75), 0);
  if(e.g==0.) return vec4(0.);
  return vec4(texture(uT, vec3(uv, floor(e.r * 255. + .5))).rgb, e.g);
}
vec4 ground(vec2 g, float lod, int night){  // the finest level that is in, over the coarser ones
  int a = int(floor(lod)); vec4 s = vec4(0.);
  for(int lv = 3; lv <= a + 1; lv++){
    if(lv < a - 1 && lv > 3) continue;
    vec4 t = tile(lv, g, night); float k = t.a * (lv <= a ? 1. : lod - float(a));
    s = vec4(mix(s.rgb, t.rgb, k), max(s.a, t.a * (lv <= a ? 1. : step(.5, lod - float(a)))));
  }
  return s;
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 rim(float st){                         // the air right at the edge: blue in the sun, red where it is setting
  float low = smoothstep(-.2, -.02, st) * (1. - smoothstep(.0, .22, st));
  return mix(vec3(.50, .74, 1.), vec3(1., .56, .28), low * .8) * smoothstep(-.16, .16, st);
}
vec3 land(vec3 P, vec3 d, float t, float px, float st){
  float mu = max(-dot(P, d), 0.), nl = dot(P, uSun);
  vec2 g = vec2(atan(P.y, P.x) / 6.2831853 + .5, .5 - asin(clamp(P.z, -1., 1.)) / 3.14159265);
  float lod = clamp(3. + log2(.0012272 / (px * t / sqrt(max(mu, .03)))), 3., uK.y);
  vec4 s = ground(g, lod, 0); vec3 c = mix(vec3(.012, .035, .085), s.rgb, s.a);
  float noon = P.z * uSun.z + length(P.xy) * length(uSun.xy);                            // how high the sun gets there: where it stays down there is no photograph
  c = mix(vec3(.30, .34, .40), c, smoothstep(.27, .39, noon) * smoothstep(.012, .045, max(c.r, max(c.g, c.b))));      // (their last passes end in a straight edge between .17 and .29: thinned out before it)
  c = c * c * (3. - 2. * c) * .35 + c * .65;                                             // a little more contrast than the satellite's flat light
  float day = smoothstep(-.05, .24, nl), warm = 1. - smoothstep(.02, .34, nl);
  float sea = smoothstep(.0, .07, c.b - c.r) * (1. - smoothstep(.12, .3, c.r));          // the sun's glint, on open water
  float gl = pow(max(dot(P, normalize(uSun - d)), 0.), 60.);
  vec3 dc = c * mix(vec3(1.), vec3(1.28, .80, .52), warm) * day + sea * gl * day * mix(vec3(.85, .92, 1.), vec3(1., .66, .36), warm) * .55;
  dc = dc * 1.12 / (1. + .34 * dot(dc, vec3(.3, .5, .2)));                               // white clouds kept short of glaring
  vec3 nc = c * vec3(.085, .125, .205);                                                  // clouds by the moon's light
  if(day < 1.){ vec4 n = ground(g, lod, 1); vec3 L = max(n.rgb - vec3(.03, .04, .16), 0.); nc += L * vec3(1.25, .98, .66) * n.a * 2.3; }
  vec3 col = mix(nc / uK.z, dc, day);                                                    // (the night as it is: only the day is toned down)
  float air = pow(1. - mu, 4.2), sun2 = smoothstep(-.12, .22, nl);
  col = mix(col, mix(vec3(.34, .56, .92), vec3(.95, .55, .32), warm * .55) * sun2, air * .72 * (.25 + .75 * sun2)) + vec3(.05, .12, .22) * (1. - mu) * sun2 * .5;
  return mix(col, rim(st) * .92 + vec3(.012, .030, .040) * (1. - smoothstep(-.16, .16, st)), smoothstep(.16, .0, mu) * .9);
}
vec4 space(float km, float st){             // the air above the edge, over the stars behind it
  float a1 = exp(-km / 11.), a2 = exp(-km / 34.), lit = smoothstep(-.16, .16, st), low = smoothstep(-.2, -.02, st) * (1. - smoothstep(.0, .22, st));
  vec3 col = rim(st) * a1 * .92 + mix(vec3(.10, .34, 1.), vec3(.55, .30, .62), low * .7) * a2 * (1. - a1 * .6) * .62 * lit;
  float glow = exp(-pow((km - 88.) / 12., 2.)) + .30 * exp(-km / 60.);
  col += (vec3(.17, .37, .22) / uK.z * glow * .42 + vec3(.012, .030, .040) * a1) * (1. - lit);      // at night: the thin green airglow
  return vec4(col, clamp(max(col.r, max(col.g, col.b)) * 1.15, 0., 1.));
}
void main(){
  vec2 q = vec2(gl_FragCoord.x - uO.x, uO.y - (uK.x - gl_FragCoord.y)) / uO.z;
  vec3 d = normalize(uZ + q.x * uX + q.y * uY);
  float b = dot(uC, d), cc = dot(uC, uC), px = 1. / uO.z;
  vec3 near = uC - b * d; float miss = length(near), st = dot(near / miss, uSun);
  float cover = b < 0. ? clamp((1. - miss) / sqrt(cc - 1.) / px + .5, 0., 1.) : 0.;      // how much of this pixel is Earth: a smooth edge
  vec4 s = b < 0. ? space(max(miss - 1., 0.) * ${R}., st) * uO.w : vec4(0.);
  if(cover > 0.){
    float t = -b - sqrt(max(1. - miss * miss, 0.)); vec3 P = uC + t * d;
    s = mix(s, vec4(land(P / length(P), d, t, px, st) * uO.w, 1.), cover);              // (dimmer, never see-through: no star shines through the ground)
  }
  o = vec4(clamp(s.rgb * uK.z, 0., 1.) + (hash(gl_FragCoord.xy + uK.w) - .5) / 255. * s.a, s.a);
  o.rgb = clamp(o.rgb, 0., o.a);
}`;
    const fail = (why)=>{ if(!S.dead){ S.dead = true; clearTimeout(S.timer); postMessage({ fail:String(why) }); } };
    const now = ()=> S.held || Date.now() + S.lag;      // (held: the moment a still sky stands at)
    const dot = (a, b)=> a[0]*b[0] + a[1]*b[1] + a[2]*b[2], cross = (a, b)=> [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
    const mixv = (a, x, b, y)=> [a[0]*x + b[0]*y, a[1]*x + b[1]*y, a[2]*x + b[2]*y], unit = (a)=>{ const l = Math.hypot(a[0], a[1], a[2]); return [a[0]/l, a[1]/l, a[2]/l]; };
    // the camera at a moment: over the station's place, "km" up, turned "yaw" from the way it flies, looking "pitch" below level
    function camera(ms, pitch){
      const D = Math.PI / 180, v = S.view, P = osOrbitAt(S.orbit, ms).p, Q = osOrbitAt(S.orbit, ms + 2000).p;
      const go = unit(mixv(Q, 1, P, -dot(P, Q))), left = cross(P, go), f0 = mixv(go, Math.cos(v.yaw * D), left, Math.sin(v.yaw * D));
      const Z = mixv(f0, Math.cos(pitch * D), P, -Math.sin(pitch * D)), Y0 = mixv(f0, Math.sin(pitch * D), P, Math.cos(pitch * D)), X0 = cross(Z, Y0);
      const c = Math.cos(v.roll * D), s = Math.sin(v.roll * D);
      return { C:mixv(P, 1 + v.km / R, P, 0), X:mixv(X0, c, Y0, s), Y:mixv(Y0, c, X0, -s), Z, sun:osSunAt(ms) };
    }
    // the tiles the view needs at a moment, the coarse ones first: a grid of rays, each asks for the level it is drawn with
    function needs(ms, out, soon){
      const c = camera(ms, S.view.pitch), px = 1 / S.fl, GX = 18, GY = 12;
      for(let j = 0; j <= GY; j++) for(let i = 0; i <= GX; i++){
        const x = (S.w * i / GX - S.cx) / S.fl, y = (S.cy - S.h * j / GY) / S.fl;
        const d = unit([0, 1, 2].map((k)=> c.Z[k] + x * c.X[k] + y * c.Y[k])), b = dot(c.C, d), h = b * b - dot(c.C, c.C) + 1;
        if(h <= 0 || b >= 0) continue;
        const t = -b - Math.sqrt(h), P = unit(mixv(c.C, 1, d, t)), mu = Math.max(-dot(P, d), 0), nl = dot(P, c.sun);
        const lod = Math.min(S.view.top, Math.max(3, 3 + Math.log2(.0012272 / (px * t / Math.sqrt(Math.max(mu, .03))))));
        const u = Math.atan2(P[1], P[0]) / (2 * Math.PI) + .5, v = .5 - Math.asin(Math.max(-1, Math.min(1, P[2]))) / Math.PI;
        for(const lv of new Set([Math.floor(lod), Math.min(S.view.top, Math.floor(lod + .85))])){
          const n = 1 << (lv - 3), col = Math.floor(u * 10 * n) % (10 * n), row = Math.min(5 * n - 1, Math.floor(v * 5 * n));
          for(const night of nl < .26 ? (nl < -.3 && lv > 5 ? [1] : [0, 1]) : [0]){ const key = night + '/' + lv + '/' + row + '/' + col; if(!out.has(key)) out.set(key, { key, night, lv, row, col, soon, rank:(soon ? 100 : 0) + lv * 2 + night }); }
        }
      }
    }
    const spot = (t)=> ((t.night * 75 + ROW0[t.lv] + t.row) * LOOK_W + t.col) * 4;
    function plan(ms){
      const out = new Map(); needs(ms, out, false); if(!S.still){ needs(ms + 45000, out, true); needs(ms + 90000, out, true); }
      S.want = [...out.values()].sort((a, b)=> a.rank - b.rank).slice(0, S.layers - 2); S.keys = new Set(S.want.map((w)=> w.key));      // (never more than there is room for: what comes into view last waits)
      S.want.forEach((w)=>{ const t = tiles.get(w.key); if(t) t.at = Date.now(); });
      feed();
    }
    function layer(){
      if(free.length) return free.pop();
      let old = null;
      for(const t of tiles.values()) if(t.on && !S.keys.has(t.key) && (!old || t.at < old.at)) old = t;      // (the one out of view the longest)
      if(!old) return -1;
      look.fill(0, spot(old), spot(old) + 4); dirty = true; tiles.delete(old.key); return old.layer;
    }
    async function get(w, back){
      const day = new Date(now() - (30 + back * 24) * 36e5).toISOString().slice(0, 10);      // the newest day that is complete (the satellite's last passes come in a few hours after midnight, Greenwich)
      const url = S.from + (w.night ? NIGHT + w.lv + '/' + w.row + '/' + w.col + '.jpg' : DAY + day + '/250m/' + w.lv + '/' + w.row + '/' + w.col + '.jpg');
      const r = await fetch(url, Object.assign({ credentials:'omit', referrerPolicy:'no-referrer' }, AbortSignal.timeout ? { signal:AbortSignal.timeout(20000) } : null)); if(!r.ok) throw new Error('tile ' + r.status);
      const blob = await r.blob();
      return !w.night && blob.size < 5200 && back < 1 ? get(w, back + 1) : createImageBitmap(blob);      // (nothing photographed there that day: the day before)
    }
    function feed(){
      while(S.busy < 4 && S.run && !S.dead){
        const w = S.want.find((x)=>{ const t = tiles.get(x.key); return !t || (t.no && Date.now() > t.no + (S.ready ? 60000 : 3000)); }); if(!w) return;
        const t = { key:w.key, night:w.night, lv:w.lv, row:w.row, col:w.col, at:Date.now() }; tiles.set(w.key, t); S.busy++;
        get(w, 0).then((img)=>{
          const n = S.keys.has(w.key) ? layer() : -1; if(n < 0){ tiles.delete(w.key); img.close(); return; }      // (out of view by now)
          const gl = S.gl; gl.activeTexture(gl.TEXTURE0); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, n, TILE, TILE, 1, gl.RGBA, gl.UNSIGNED_BYTE, img); img.close();
          t.layer = n; t.on = Date.now(); S.good++; S.bad = 0;
        }).catch(()=>{ t.no = Date.now(); S.bad++; if(S.bad >= (S.good ? 24 : 6) && (S.ready || Date.now() - S.from0 > 15000)) fail('no tiles'); }).finally(()=>{ S.busy--; if(S.still && S.ready) draw(); feed(); });
      }
    }
    function start(){
      const gl = S.gl = S.cv.getContext('webgl2', { alpha:true, premultipliedAlpha:true, antialias:false, depth:false, stencil:false, powerPreference:'low-power', desynchronized:false });
      if(!gl) return fail('no webgl2');
      S.cv.addEventListener('webglcontextlost', (e)=>{ e.preventDefault(); fail('context lost'); });
      const sh = (type, src)=>{ const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
      if(!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr); ['uC','uX','uY','uZ','uSun','uO','uK','uT','uL'].forEach((n)=> S.u[n] = gl.getUniformLocation(pr, n));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture()); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, TILE, TILE, S.layers); for(let i = 0; i < S.layers; i++) free.push(i);
      const par = (t, f)=>{ gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(t, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
      par(gl.TEXTURE_2D_ARRAY, gl.LINEAR);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, LOOK_W, LOOK_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, look); par(gl.TEXTURE_2D, gl.NEAREST);
      gl.uniform1i(S.u.uT, 0); gl.uniform1i(S.u.uL, 1); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
    }
    function draw(){
      const gl = S.gl, at = Date.now(), ms = now(); if(!gl || S.dead || !S.w) return;
      if(S.cv.width!==S.w || S.cv.height!==S.h){ S.cv.width = S.w; S.cv.height = S.h; }
      for(const t of tiles.values()) if(t.on && t.fade!==255){ t.fade = S.ready && !S.still ? Math.min(255, Math.max(1, Math.round((at - t.on) / 900 * 255))) : 255; const i = spot(t); look[i] = t.layer; look[i + 1] = t.fade; dirty = true; }
      if(dirty){ dirty = false; gl.activeTexture(gl.TEXTURE1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LOOK_W, LOOK_H, gl.RGBA, gl.UNSIGNED_BYTE, look); }
      const g = S.glide, a = g ? Math.min(1, (at - g.at) / 1300) : 1, k = a * a * (3 - 2 * a); if(a===1) S.glide = null;      // (the view on its way up or down, from screen to screen)
      const pitch = S.at.pitch = g ? g.pitch + (S.view.pitch - g.pitch) * k : S.view.pitch, cy = S.at.cy = g ? g.cy + (S.cy - g.cy) * k : S.cy;
      const c = camera(ms, pitch); gl.viewport(0, 0, S.w, S.h);
      gl.uniform3fv(S.u.uC, c.C); gl.uniform3fv(S.u.uX, c.X); gl.uniform3fv(S.u.uY, c.Y); gl.uniform3fv(S.u.uZ, c.Z); gl.uniform3fv(S.u.uSun, c.sun);
      gl.uniform4f(S.u.uO, S.cx, cy, S.fl, S.view.dim); gl.uniform4f(S.u.uK, S.h, S.view.top, S.view.gain, S.still ? 0 : S.frames % 61);
      gl.drawArrays(gl.TRIANGLES, 0, 3); S.frames++;
    }
    function tick(){
      clearTimeout(S.timer); if(!S.run || S.dead) return;
      const at = Date.now();
      try{
        if(at - S.wantAt > (S.ready ? 5000 : 400)){ S.wantAt = at; plan(now()); }
        if(!S.ready){
          const first = S.want.filter((w)=> !w.soon), got = first.map((w)=> tiles.get(w.key) || {}), on = got.filter((t)=> t.on).length;
          if(first.length && on > first.length / 2 && got.every((t)=> t.on || t.no)){ S.ready = true; draw(); postMessage({ ready:1, tiles:tiles.size }); }
        } else if(!S.still) draw();
      }catch(e){ return fail(e && e.message || e); }
      if(S.ready && S.still) return;
      S.timer = setTimeout(tick, S.ready ? Math.max(1, 1000 / (S.glide ? 30 : S.fps) - (Date.now() - at)) : 120);
    }
    onmessage = (e)=>{
      const m = e.data || {};
      try{
        if(S.still && m.still===false) m.again = 1;                             // (still, then live: from that moment to this one)
        S.glide = m.glide && S.ready && !S.still && !m.still ? { at:Date.now(), pitch:S.at.pitch, cy:S.at.cy } : 'w' in m ? null : S.glide;
        if(m.view) Object.assign(S.view, m.view);
        for(const k of ['orbit','w','h','cx','cy','fl','fps','lag','still','run','from','layers']) if(k in m) S[k] = m[k];
        S.held = S.still ? S.held || Date.now() + S.lag : 0;
        if(m.canvas){ S.cv = m.canvas; S.from0 = Date.now(); start(); }
        if(m.again){ S.ready = false; S.wantAt = -1e9; S.bad = 0; S.from0 = Date.now(); for(const [k, t] of tiles) if(t.no) tiles.delete(k); }                       // (back after a while: another part of the world, shown when it is in)
        if(m.stats) postMessage({ stats:{ frames:S.frames, tiles:tiles.size, on:[...tiles.values()].filter((t)=> t.on).length, want:S.want.length, first:S.want.filter((w)=> !w.soon).map((w)=> w.key), good:S.good, bad:S.bad, busy:S.busy, ready:S.ready } });
        if(S.gl && S.w && S.orbit){ if('w' in m || 'orbit' in m || 'view' in m || 'lag' in m) S.wantAt = -1e9; if(S.ready && (S.still || 'w' in m)) draw(); tick(); }
      }catch(x){ fail(x && x.message || x); }
    };
  }
  function osEarthSrc(){ return [osTurn, osOrbitAt, osSunAt, osEarthWorker].map(String).join('\n') + '\nosEarthWorker();'; }
