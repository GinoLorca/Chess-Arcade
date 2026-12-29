  /* ============ PIECES' TINT AND GLOW, WORKED OUT ONCE ============
     Outer Space tints every piece and rings it in a cyan glow, with CSS filters. Safari works a filter out again for all
     32 pieces whenever anything on the board changes (a lit square, a press, a move): 56 ms a frame on an iPad against 17
     with the filters off, which was the lag in Puzzle Rush (the user, 2026-12-28). So for the themes in PFX_SKINS the same
     look is worked out once: the tint goes into the drawings' own colors (--t-*), and the glow and the shadow behind a
     piece become one small picture, made here from the drawings themselves, at a few sizes (a glow keeps its width in
     pixels, whatever the board's size).
     The theme's CSS stays the one place the look is written: this reads its filters, and they are what shows until the
     pictures are in, on paper, on a piece being dragged, and in a browser that can't make them. <html data-pfx> = pictures on. */
  const PFX_SKINS = { outerspace:1 };
  const PFX_SIZES = [11, 14, 17, 21, 27, 34, 43, 54, 68, 86, 108];      // a piece's width on the screen, px (68: an 85px square)
  const PFX_ROOM = 17;      // px round a piece in its picture: the glow ends there (and the 68 sheet stays under 500 KB, past which Safari may draw it a frame late)
  const PFX_CODES = ['wK','wQ','wR','wB','wN','wP','bK','bQ','bR','bB','bN','bP'];      // six across, two down
  const PFX_SETS = new Map(), PFX_MADE = new Map();
  const PFX = { key:'', el:null };
  const PFX_OK = (()=>{ try{ return CSS.supports('container-type:inline-size'); }catch(e){ return false; } })();
  function pfxOn(skin, pset){ return PFX_OK && !!PFX_SKINS[skin] && pset!=='courtCards'; }      // (the Court Cards set turns a theme's filter off)
  // a set's drawings with every color open to the tint: #f4ecd6 becomes var(--t-f4ecd6,#f4ecd6), the same color until --t-* is there
  function pfxSet(set, skin, pset){
    if(!pfxOn(skin, pset)) return set;
    let d = PFX_SETS.get(set);
    if(!d){
      d = {};
      for(const code in set) d[code] = set[code].replace('<svg ', '<svg data-t="" ').replace(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi, h=> 'var(--t-'+pfxHex(h).slice(1)+','+h+')');
      PFX_SETS.set(set, d);
    }
    return d;
  }
  function pfxHex(h){ return (h.length===4 ? h.replace(/[0-9a-f]/gi, '$&$&') : h).toLowerCase(); }
  // the browser's own sums for each color filter (Filter Effects): red, green, blue 0 to 1, cut to that after every step
  function pfxStep(name, a){
    const lin = (m)=> (p)=> m.map(r=> Math.min(1, Math.max(0, r[0]*p[0] + r[1]*p[1] + r[2]*p[2])));
    const each = (f)=> (p)=> p.map(v=> Math.min(1, Math.max(0, f(v))));
    if(name==='sepia'){ const k = 1 - Math.min(1, a); return lin([[.393 + .607*k, .769 - .769*k, .189 - .189*k], [.349 - .349*k, .686 + .314*k, .168 - .168*k], [.272 - .272*k, .534 - .534*k, .131 + .869*k]]); }
    if(name==='saturate') return lin([[.213 + .787*a, .715 - .715*a, .072 - .072*a], [.213 - .213*a, .715 + .285*a, .072 - .072*a], [.213 - .213*a, .715 - .715*a, .072 + .928*a]]);
    if(name==='hue-rotate'){ const c = Math.cos(a*Math.PI/180), s = Math.sin(a*Math.PI/180);
      return lin([[.213 + c*.787 - s*.213, .715 - c*.715 - s*.715, .072 - c*.072 + s*.928], [.213 - c*.213 + s*.143, .715 + c*.285 + s*.14, .072 - c*.072 - s*.283], [.213 - c*.213 - s*.787, .715 - c*.715 + s*.715, .072 + c*.928 + s*.072]]); }
    if(name==='contrast') return each(v=> (v - .5)*a + .5);
    if(name==='brightness') return each(v=> v*a);
    return null;
  }
  // a filter as the browser spells it out: the color steps, then the shadows; null = something this can't work out
  function pfxRead(css){
    const steps = [], shadows = [];
    if(css && css!=='none') for(const m of css.matchAll(/([a-z-]+)\(((?:[^()]|\([^()]*\))*)\)/g)){
      if(m[1]==='drop-shadow'){
        const s = /^(.*\)|#\w+|[a-z]+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px$/.exec(m[2].trim());
        if(!s) return null;
        shadows.push({ color:s[1], x:Number(s[2]), y:Number(s[3]), r:Number(s[4]) });
      } else {
        const f = shadows.length ? null : pfxStep(m[1], parseFloat(m[2]));      // a color step after a shadow would tint the shadow too
        if(!f) return null;
        steps.push(f);
      }
    }
    return { steps, shadows };
  }
  // the glow and shadow of all twelve pieces at one size, without the pieces. The browser runs its own drop shadows, once: the pieces stand in the
  // upper half of a drawing and each shadow falls from what is above it into the lower half, which so holds the shadows alone, the first on top.
  async function pfxSheet(set, size, shadows){
    const k = (window.devicePixelRatio || 1) > 1.4 ? 2 : 1, cell = (size + 2*PFX_ROOM)*k, W = cell*6, H = cell*2;
    const drop = (s, i, away)=> '<feDropShadow in="'+(i ? 'a'+(i - 1) : 'SourceGraphic')+'" x="0" y="'+away+'" width="'+cell+'" height="'+cell+'" dx="'+s.x*k+'" dy="'+(s.y*k + away)+'" stdDeviation="'+s.r*k+'" flood-color="'+s.color+'" result="'+(away ? 'b' : 'a')+i+'"/>';
    const img = new Image();
    await new Promise((ok, no)=>{
      img.onload = ok; img.onerror = no;
      img.src = 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+2*H+'" viewBox="0 0 '+W+' '+2*H+'">'
        +'<filter id="f" filterUnits="userSpaceOnUse" x="0" y="0" width="'+cell+'" height="'+(H + cell)+'" color-interpolation-filters="sRGB">'
        +shadows.map((s, i)=> (i < shadows.length - 1 ? drop(s, i, 0) : '')+drop(s, i, H)).join('')
        +'<feMerge x="0" y="'+H+'" width="'+cell+'" height="'+cell+'">'+shadows.map((s, i)=> '<feMergeNode in="b'+i+'"/>').reverse().join('')+'</feMerge></filter>'
        +PFX_CODES.map((c, i)=> '<g transform="translate('+i % 6*cell+' '+(i > 5 ? cell : 0)+')" filter="url(#f)">'+set[c].replace('<svg ', '<svg x="'+PFX_ROOM*k+'" y="'+PFX_ROOM*k+'" width="'+size*k+'" height="'+size*k+'" ')+'</g>').join('')+'</svg>');
    });
    const make = (w, h)=>{ const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently:true }); };
    const big = make(W, H), out = make(W/k, H/k); big.drawImage(img, 0, -H, W, 2*H); out.drawImage(big.canvas, 0, 0, W/k, H/k);      // worked out at the screen's sharpness, kept at one dot a pixel: a glow has no fine lines
    // a browser that can't do this, or hides what a canvas holds, gives back something else: then the theme's own filters stay
    const seen = (x, y)=> out.getImageData(Math.round(x), Math.round(y), 1, 1).data[3];
    if(seen(1, 1) > 8 || seen(W/k - 2, H/k - 2) > 8 || seen(PFX_ROOM + size/2, PFX_ROOM + size*.72) < 40) throw new Error('canvas');
    return out.canvas.toDataURL('image/png');
  }
  async function pfxBuild(key, skin, pset){
    const set = pfxSet(PIECE_SETS[pset], skin, pset), root = document.documentElement;
    // what the theme asks for, off a piece nobody sees
    const probe = document.createElement('span'); probe.className = 'piece-wrap'; probe.hidden = true; probe.innerHTML = set.wK;
    document.body.appendChild(probe);
    let own, around, tints = '', named = '';
    try{
      own = pfxRead(getComputedStyle(probe.firstElementChild).filter); around = pfxRead(getComputedStyle(probe).filter);
      if(!own || !around || around.steps.length) return;
      const text = Object.values(set).join(''), tint = (p)=> 'rgb('+own.steps.reduce((q, f)=> f(q), p).map(v=> Math.round(v*255)).join(' ')+')', done = new Set();
      for(const m of text.matchAll(/var\(--t-([0-9a-f]{6}),/g)) if(!done.has(m[1])){ done.add(m[1]); tints += '--t-'+m[1]+':'+tint([0, 2, 4].map(i=> parseInt(m[1].slice(i, i + 2), 16)/255))+';'; }
      // a color the theme gives the set by name (--pw-*) is tinted under that name
      for(const m of text.matchAll(/var\((--(?!t-)[\w-]+)/g)) if(!done.has(m[1])){
        done.add(m[1]);
        if(!getComputedStyle(root).getPropertyValue(m[1]).trim()) continue;
        probe.style.color = 'var('+m[1]+')';
        const c = getComputedStyle(probe).color, n = (c.match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number), k = /^color\(srgb /.test(c) ? 1 : 255;
        if(n.length!==3) return;
        named += m[1]+':'+tint(n.map(v=> v/k))+';';
      }
    } finally { probe.remove(); }
    // on a board the picture is the drawing's border image: its own cell of the sheet, painted under it and PFX_ROOM past it, which moves nothing.
    // (No :has() here: a list of small boards pays for each one.)
    const R = ':root[data-pfx] ', D = '>.sq>.piece-wrap:not(.sb-mini)', most = Math.max(Math.min(screen.width, screen.height), Math.min(innerWidth, innerHeight))/8*.9;      // the widest piece that fits here: a phone needs no big ones
    let css = R.trim()+'{'+tints+'}'+R+':not(.piece-wrap)>svg[data-t]{'+tints.replace(/:[^;]+/g, ':initial')+'}'      // (a bare icon keeps its own colors)
      +R+'.piece-wrap>svg[data-t]{'+named+'filter:'+(own.shadows.map(s=> 'drop-shadow('+s.color+' '+s.x+'px '+s.y+'px '+s.r+'px)').join(' ') || 'none')+'}'
      +R+':not(.plaque-board)'+D+'{filter:none;contain:layout;container-type:inline-size}'
      +R+D.slice(1)+'>svg[data-t]{filter:none;border-image-width:0}'
      +PFX_CODES.map((c, i)=> R+D.slice(1)+'>svg[data-p="'+c+'"]{border-image-slice:'+[i > 5 ? 50 : 0, (5 - i % 6)*100/6, i > 5 ? 0 : 50, i % 6*100/6].map(v=> v.toFixed(4)+'%').join(' ')+' fill}').join('');
    const all = own.shadows.concat(around.shadows), jobs = PFX_SIZES.filter((s, i)=> !i || PFX_SIZES[i - 1] < most)
      .map((s, i)=> [s, all, ':not(.plaque-board)', '100cqw', '@container (min-width:'+(i ? Math.sqrt(s*PFX_SIZES[i - 1]).toFixed(1) : 0)+'px)']);
    jobs.push([10, own.shadows, '.plaque-board', 'var(--tsq)*.8'], [6, own.shadows, '.history-thumb', 'var(--tsq)*.8']);      // a list's small boards (squares of 10 to 13px, 7 in Game History): a piece there has no shadow of its own
    const ready = [];
    for(const [s, list, on, wide, at] of jobs){
      const pic = await pfxSheet(set, s, list);
      if(PFX.key!==key) return;
      const rule = R+on+D+'>svg[data-t]{border-image-outset:calc('+wide+'*'+(PFX_ROOM/s).toFixed(5)+');border-image-source:url('+pic+')}';
      css += at ? at+'{'+rule+'}' : rule;
      const im = new Image(); im.src = pic; ready.push(im);      // loaded before it is used, and kept: no moment without a glow
      await im.decode().catch(()=>{}); await new Promise(r=> setTimeout(r));      // a breath between two sizes
    }
    if(PFX_MADE.size > 3) PFX_MADE.delete(PFX_MADE.keys().next().value);
    PFX_MADE.set(key, { css, ready });
    pfxPut(css);
  }
  function pfxPut(css){
    if(!PFX.el){ PFX.el = document.createElement('style'); PFX.el.id = 'pfx-css'; document.head.appendChild(PFX.el); }
    PFX.el.textContent = '@media screen{'+css+'}';
    document.documentElement.setAttribute('data-pfx', '');
  }
  // after a change of theme, set or day and night (applyLookPrefs, dnChanged): the pictures this look needs, or none
  function pfxSync(){
    const root = document.documentElement, skin = root.getAttribute('data-skin') || '', pset = root.getAttribute('data-pset') || 'default';
    const key = pfxOn(skin, pset) ? skin+'|'+pset+'|'+(dnNight() ? 'night' : 'day') : '';
    if(key===PFX.key) return;
    const first = !PFX.key;
    PFX.key = key;
    root.removeAttribute('data-pfx');      // the theme's own filters, until the pictures are in
    if(!key) return;
    const made = PFX_MADE.get(key);
    if(made) pfxPut(made.css);
    else setTimeout(()=>{ if(PFX.key===key) pfxBuild(key, skin, pset).catch(()=>{}); }, first && document.readyState!=='complete' ? 600 : 0);
  }
