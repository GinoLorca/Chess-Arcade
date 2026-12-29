  /* Day | Night | System (Settings, Appearance; the user, 2026-11-23).
     System is the page as it always was: the CSS's prefers-color-scheme blocks follow the device, and a page that holds this
     one may put data-theme on <html> itself (the hosted Artifact's own switch; Repertoire Lab's look(), in its frame, where
     this setting is hidden). Day and Night put data-theme there for the same reason it was made: every prefers-color-scheme
     block has a [data-theme] twin, so no rule, picture or drawing needs to know. A NEW prefers-color-scheme rule needs its
     twin too (the daynight kit, t_daynight A, compares them), and code asks dnNight(), never matchMedia.
     color-scheme (the browser's own scrollbars and menus) goes with a pick; System leaves it as it was, unset.
     Kept on this device (lookPrefs.dayNight). #dn-boot, in <head>, puts a pick on before the first paint and leaves what
     data-theme was in __dnHost. */
  const DN_ROOT = document.documentElement, DN_BOOT = Array.isArray(window.__dnHost) ? window.__dnHost : null;
  let DN_MQ = null, DN_OBS = null;
  try{ DN_MQ = matchMedia('(prefers-color-scheme: dark)'); }catch(e){}
  const DN = { t:DN_BOOT ? DN_BOOT[1] : '', host:DN_BOOT ? DN_BOOT[0] : null, back:[], print:false };      // t: what the pick put there ('' with System); host: whatever else did
  let dnShow = function(){};      // Settings' row (wireLookSettings)
  // (in Repertoire Lab's frame, rl-embed: always its own day or night, whatever is saved there)
  function dnChoice(){ const v = DN_ROOT.classList.contains('rl-embed') ? '' : lookPrefs.dayNight; return v==='day' || v==='night' ? v : v==='twilight' ? (lookPrefs.skin==='neon' ? 'twilight' : 'day') : 'system'; }
  function dnWant(){ const c = dnChoice(); return c==='day' || c==='twilight' || (c==='night' && DN.print) ? 'light' : c==='night' ? 'dark' : ''; }
  // is the page in its night colors now, whoever decided
  function dnNight(){ const t = DN_ROOT.getAttribute('data-theme'); return t==='dark' || (t!=='light' && !!DN_MQ && DN_MQ.matches); }
  function dnApply(){
    const want = dnWant(), t = DN_ROOT.getAttribute('data-theme');
    if(!want && !DN.t) return;
    // anything waiting in DN_OBS is the host's (what's written here is taken out of it, below): even the pick's own value
    const moved = !!DN_OBS && DN_OBS.takeRecords().length > 0;
    if(moved || t!==DN.t) DN.host = t;
    DN.t = want;
    if(want){
      if(t!==want) DN_ROOT.setAttribute('data-theme', want);
      if(DN_ROOT.style.colorScheme!==want) DN_ROOT.style.colorScheme = want;
    } else {
      if(DN.host==null) DN_ROOT.removeAttribute('data-theme'); else DN_ROOT.setAttribute('data-theme', DN.host);
      DN_ROOT.style.removeProperty('color-scheme');
    }
    if(DN_OBS) DN_OBS.takeRecords();
  }
  function dnPick(v){
    lookPrefs.dayNight = v==='day' || v==='night' || v==='twilight' ? v : 'system';
    DN.back = [];
    dnApply(); saveLookPrefs();
    dnChanged();
  }
  // day turned to night or back: Custom's logo is drawn from its tokens, and Settings says which it is
  function dnChanged(){ try{ paintThemeLogo(); }catch(e){} try{ sgLight(true); }catch(e){} try{ if(typeof nnTime==='function') nnTime(); }catch(e){} try{ pfxSync(); }catch(e){} dnShow(); }
  try{ DN_MQ.addEventListener('change', dnChanged); }catch(e){}
  // picked in another tab: this one follows (and its next save of the look keeps the pick)
  window.addEventListener('storage', (e)=>{
    if(e.key!==LOOK_PREFS_KEY) return;
    let v = null; try{ v = (JSON.parse(e.newValue) || {}).dayNight; }catch(x){}
    if(!v || v===lookPrefs.dayNight) return;
    lookPrefs.dayNight = v; dnApply(); dnChanged();
  });
  // paper is always day, as the browser makes it for System
  window.addEventListener('beforeprint', ()=>{ DN.print = true; dnApply(); });
  window.addEventListener('afterprint', ()=>{ DN.print = false; dnApply(); });
  // the page holding this one moved its own switch: kept for System (DN.host), and a pick stays on (three times a second at
  // most, so two that disagree can't go round and round)
  DN_OBS = new MutationObserver(()=>{
    const now = Date.now();
    if(DN.t) DN.host = DN_ROOT.getAttribute('data-theme');
    DN.back = DN.back.filter(x=> now - x < 1000);
    if(DN.t && DN_ROOT.getAttribute('data-theme')!==DN.t && DN.back.length < 3){ DN.back.push(now); dnApply(); }
    dnChanged();
  });
  DN_OBS.observe(DN_ROOT, { attributes:true, attributeFilter:['data-theme'] });
  function applyLookPrefs(){
    const root = document.documentElement;
    dnApply();
    try{ queueMicrotask(()=> sgLight(true)); }catch(e){}
    try{ queueMicrotask(()=> osSky()); }catch(e){}      // Outer Space: the space station's sky comes and goes with the theme
    try{ queueMicrotask(()=> dnShow()); }catch(e){}     // Grand Theft: the Twilight button comes and goes with the theme
    // Tournament Felt is the bare root; every other skin names itself.
    if(lookPrefs.skin && lookPrefs.skin!=='felt') root.setAttribute('data-skin', lookPrefs.skin);
    else root.removeAttribute('data-skin');
    if(lookPrefs.sqStroke==='none') root.removeAttribute('data-sq-stroke');
    else root.setAttribute('data-sq-stroke', lookPrefs.sqStroke);
    root.setAttribute('data-glass', lookPrefs.glass==='off' ? 'off' : 'on');
    root.setAttribute('data-ux-lines', lookPrefs.uxLines==='off' ? 'off' : 'on');
    root.style.setProperty('--glass-alpha', (Number(lookPrefs.glassAlpha)||0)/100);
    const bg = currentBg();
    if(bg && bg.data){
      root.setAttribute('data-custom-bg','');
      root.style.setProperty('--custom-bg', 'url("'+bg.data+'")');
    } else {
      root.removeAttribute('data-custom-bg');
      root.style.removeProperty('--custom-bg');
    }
    // the set's own look (the Court Cards Chess Set's pips, laminate and gilt) is CSS keyed on data-pset
    const pieceStyleSaved = effectivePieceStyle(lookPrefs.skin), pieceStyleNow = PIECE_SETS[pieceStyleSaved] ? pieceStyleSaved : 'default';
    root.setAttribute('data-pset', pieceStyleNow);
    const pieceSetNow = pfxSet(PIECE_SETS[pieceStyleNow], lookPrefs.skin, pieceStyleNow);
    if(pieceSetNow!==PIECE_SVG){
      PIECE_SVG = pieceSetNow;
      // every board on the page changes at once, not at its next redraw; so do the pieces drawn bare (a puzzle's turn
      // icon, an open promotion picker), or a set's CSS would dress the old drawing
      document.querySelectorAll('.piece-wrap > svg[data-p], .pz-turn-icon > svg[data-p], .promo-picker button > svg[data-p]').forEach(s=>{ const h = PIECE_SVG[s.getAttribute('data-p')]; if(h) s.outerHTML = h; });
    }
    // The "custom" skin starts from Tournament Felt's bare-:root palette (no
    // dedicated [data-skin="custom"] CSS block exists) and layers whichever
    // individual tokens the user actually picked on top, the same override
    // technique already used for --custom-bg above. Switching away from
    // "custom" clears them so they don't leak into the other skins.
    const CUSTOM_COLOR_VARS = {
      accent:['--brass','--brass-soft'], bg:['--bg'], surface:['--surface'],
      boardLight:['--board-light'], boardDark:['--board-dark']
    };
    if(lookPrefs.skin==='custom' && lookPrefs.customColors){
      for(const key in CUSTOM_COLOR_VARS){
        const val = lookPrefs.customColors[key];
        for(const cssVar of CUSTOM_COLOR_VARS[key]){
          if(val) root.style.setProperty(cssVar, val);
          else root.style.removeProperty(cssVar);
        }
      }
    } else {
      for(const key in CUSTOM_COLOR_VARS){
        for(const cssVar of CUSTOM_COLOR_VARS[key]) root.style.removeProperty(cssVar);
      }
    }
    // Piece colors: --pw-white-fill/--pw-black-fill/--pw-stroke, read by
    // both PIECE_SVG_DEFAULT and PIECE_SVG_WAVY_COACH (every fill/stroke
    // in each is now var(--pw-*, its own original hex), so leaving these
    // unset on every other skin reproduces the exact original look with
    // zero changes there). Custom-theme-only, same restriction as the five
    // colors above -- separate from CUSTOM_COLOR_VARS's simple loop since
    // the stroke one needs extra logic: pieceStrokeEnabled:false forces it
    // transparent regardless of whatever color is actually saved, rather
    // than just leaving the outline at its default color.
    if(lookPrefs.skin==='custom' && lookPrefs.customColors){
      const cc = lookPrefs.customColors;
      if(cc.pieceWhite) root.style.setProperty('--pw-white-fill', cc.pieceWhite);
      else root.style.removeProperty('--pw-white-fill');
      if(cc.pieceBlack) root.style.setProperty('--pw-black-fill', cc.pieceBlack);
      else root.style.removeProperty('--pw-black-fill');
      if(lookPrefs.pieceStrokeEnabled===false) root.style.setProperty('--pw-stroke', 'transparent');
      else if(cc.pieceStroke) root.style.setProperty('--pw-stroke', cc.pieceStroke);
      else root.style.removeProperty('--pw-stroke');
    } else {
      root.style.removeProperty('--pw-white-fill');
      root.style.removeProperty('--pw-black-fill');
      root.style.removeProperty('--pw-stroke');
    }
    try{ paintThemeLogo(); }catch(e){}      // a canvas the browser won't read leaves the neon logo
    try{ pfxSync(); }catch(e){}             // Outer Space: the pieces' glow as pictures (piece-effects.js)
    if(chReady) pdRestyle();                // home's option names take the new skin's face
  }
  applyLookPrefs();

  /* The Solved stat on the scoreboards of Puzzles (so also its Saved and
     Puzzle History practice runs), Knight's Tour, Sneaky Checks, Whose Line and Static Boards: a click,
     or Enter/Space, shows it as solved/total ("3/4") instead of the
     percentage, and back. One choice for the whole app, kept with the look
     prefs (solvedAs: 'pct' | 'frac'), so it holds across puzzles, drills and
     reloads. Each value keeps its counts in data-solved/data-total, so a
     click redraws all three. Before any result it is the dash either way. */
  function solvedAsFraction(){ return lookPrefs.solvedAs==='frac'; }
  function renderSolvedStat(id, solved, total){
    const val = document.getElementById(id);
    if(!val) return;
    if(total!==undefined){ val.dataset.solved = solved; val.dataset.total = total; }
    const s = Number(val.dataset.solved)||0, t = Number(val.dataset.total)||0;
    const frac = solvedAsFraction(), pct = t ? Math.round(100*s/t)+'%' : '';
    val.firstElementChild.textContent = !t ? '\u2014' : frac ? s+'/'+t : pct;
    const name = val.parentNode.querySelector('.stat-label');   // "Solved"; Whose Line's is "First try"
    val.parentNode.setAttribute('aria-label', (name ? name.textContent : 'Solved')+': '+(!t ? 'no results yet' : frac ? s+' of '+t : pct)
      +'. Show as '+(frac ? 'a percentage' : t ? s+' of '+t : 'a fraction'));
    fitSolvedStat(val.parentNode);
  }
  // Digits wider than their cell (a long "12/15" on a narrow strip, or
  // Uptown's LED housing around them) get a smaller font, never a wider
  // cell, and keep the full-size line height: the page has no doctype, and
  // in quirks mode the line would otherwise shrink with them and lift the
  // label. Only on the drill on screen: a hidden one measures nothing, and
  // the ResizeObserver below fits it when it shows.
  function fitSolvedStat(btn){
    const val = btn.firstElementChild, fit = val.firstElementChild;
    fit.style.fontSize = ''; fit.style.lineHeight = '';
    if(!btn.closest('.view.active') || !btn.clientWidth) return;
    const px = (v)=> parseFloat(v)||0;
    const bs = getComputedStyle(btn), vs = getComputedStyle(val);
    const room = btn.clientWidth - px(bs.paddingLeft) - px(bs.paddingRight)
      - px(vs.paddingLeft) - px(vs.paddingRight) - px(vs.borderLeftWidth) - px(vs.borderRightWidth);
    const need = fit.offsetWidth;
    if(need <= room) return;
    const lineH = px(vs.height) - px(vs.paddingTop) - px(vs.paddingBottom) - px(vs.borderTopWidth) - px(vs.borderBottomWidth);
    fit.style.fontSize = Math.max(9, Math.floor(px(vs.fontSize)*room/need*2)/2)+'px';
    if(lineH > 0) fit.style.lineHeight = lineH+'px';
  }
  function fitSolvedStats(){ document.querySelectorAll('.stat-toggle').forEach(fitSolvedStat); }
  document.querySelectorAll('.stat-toggle').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      lookPrefs.solvedAs = solvedAsFraction() ? 'pct' : 'frac';
      saveLookPrefs();
      document.querySelectorAll('.stat-toggle > .stat-val').forEach(v=> renderSolvedStat(v.id));
    });
  });
  if(typeof ResizeObserver==='function'){
    const solvedRO = new ResizeObserver(entries=> entries.forEach(e=> fitSolvedStat(e.target)));
    document.querySelectorAll('.stat-toggle').forEach(b=> solvedRO.observe(b));
  }
  // A skin brings its own digits, and web fonts arrive late: both change
  // the digits' width without resizing a cell.
  new MutationObserver(fitSolvedStats).observe(document.documentElement, { attributes:true, attributeFilter:['data-skin'] });
  if(document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fitSolvedStats);
  document.querySelectorAll('.stat-toggle > .stat-val').forEach(v=> renderSolvedStat(v.id));

  // Assigned once wireSoundSettings runs below; called from wireLookSettings's
  // skin-toggle handler so the sound list refreshes to whichever skin was
  // just switched to. A no-op default in case anything ever calls it first.
  let refreshSoundSettingsUI = function(){};

  (function wireLookSettings(){
    const SKIN_HINTS = {
      felt: 'Brass, green baize and ivory \u2014 the default.',
      hustler: 'Washington Square: sidewalk concrete, stone tables, taxi yellow.',
      bauhaus: 'Primaries over paper, hard rules, geometric type.',
      gameboy: 'Grey plastic shell, magenta accent, dot-matrix green board.',
      outerspace: 'Void black, amber terminal glow, and the space station passing over the real Earth.',
      drivethru: 'Tray-liner paper, mustard buttons, a fries-and-ketchup board. Late night after dark.',
      rose: 'Blush satin, raspberry and rose gold, Bodoni italics. Velvet plum after dark.',
      chessbook: 'A printed chess book: paper, ink and hatched diagrams, over a designer\u2019s pencil sheet. Calm for long study.',
      uptown: 'Station tile, black signs and line colours \u2014 every piece rides its own line. Lit signs after dark.',
      cards: 'A fine printed deck: linen card stock, court red and a blue card-back board, a suit on every officer. The red deck in gold foil after dark.',
      glass: 'A leaded rose window in ruby, cobalt and amber. The real sun crosses the sky behind the tracery and its colored light moves over the board with the hours; by night, lantern light and the moon.',
      neon: 'An 80s Florida bayfront: the boulevard in the morning (Day), the sun going down over the bay (Twilight), the city lit in pink and teal neon after dark (Night); with System it keeps the real time. A teal and cream board with palms printed on the squares.',
      dino: 'Dinosaurs doodled in ink on cream canvas by day and on black by night, with stars and sparkles all round; a cream and fern-green board with little prints on the squares, and a footprint for every move.',
      custom: 'Pick your own accent, background, surface and board colors below.'
    };
    const skinRow = document.getElementById('skin-row');
    const dnRow = document.getElementById('dn-row');
    const dnHint = document.getElementById('dn-hint');
    const strokeRow = document.getElementById('sq-stroke-row');
    const glassRow = document.getElementById('glass-row');
    const introRow = document.getElementById('intro-row');
    const holdDrawRow = document.getElementById('holddraw-row');
    const clickDrawRow = document.getElementById('clickdraw-row');
    const uxLinesRow = document.getElementById('uxlines-row');
    const uxLinesField = document.getElementById('uxlines-field');
    const glassAlpha = document.getElementById('glass-alpha');
    const glassAlphaVal = document.getElementById('glass-alpha-val');
    const skinHint = document.getElementById('skin-hint');
    const bgStatus = document.getElementById('bg-status');
    const bgUploadBtn = document.getElementById('bg-upload-btn');
    const bgResetBtn = document.getElementById('bg-reset-btn');
    const bgArtBtn = document.getElementById('bg-art-btn');
    const bgFile = document.getElementById('bg-file');
    const MAX_BG_BYTES = 2 * 1024 * 1024;
    const customColorsField = document.getElementById('custom-colors-field');
    const customColorsResetBtn = document.getElementById('custom-colors-reset');
    const CUSTOM_COLOR_KEYS = ['accent','bg','surface','boardLight','boardDark'];
    const CUSTOM_COLOR_FALLBACK_VAR = { accent:'--brass', bg:'--bg', surface:'--surface', boardLight:'--board-light', boardDark:'--board-dark' };
    // Piece colors are wired separately from the five above -- those five
    // each read their unset-swatch preview from a CSS var that's always
    // defined regardless of skin (--brass etc.), but there's no equivalent
    // for piece colors: the default lives baked into the SVG string itself
    // (var(--pw-white-fill,#f4ecd6), not a separate readable custom
    // property), so the preview fallback is just a plain hex constant
    // instead, matching PIECE_SVG_DEFAULT's own white/black/outline
    // colors (Custom's own default piece style).
    const pieceStrokeField = document.getElementById('custom-piece-stroke-field');
    const pieceStrokeRow = document.getElementById('piece-stroke-row');
    const PIECE_COLOR_KEYS = ['pieceWhite','pieceBlack','pieceStroke'];
    const PIECE_COLOR_FALLBACK = { pieceWhite:'#f4ecd6', pieceBlack:'#20180c', pieceStroke:'#20180c' };
    const pieceStyleRow = document.getElementById('piece-style-row');
    const pieceStyleHint = document.getElementById('piece-style-hint');
    const PIECE_STYLE_HINTS = { default:'The classic Staunton set.', wavyCoach:'A clean, geometric hand-drawn set.', rimLight:'Rounded pieces with soft shading and a lit edge.', royalMinimal:'Clean outlines for White, solid shapes for Black.', courtCards:'The classic shapes as a deck\u2019s court cards: a suit printed on every officer, gilt on Black.', cardCrown:'Flat cream and navy pieces in a fine deck\u2019s style: crowned queens, kings with a cross, suit pips and printed keylines.', minimalOne:'Bold flat icons with thick black outlines and solid black pieces; the king wears a teardrop.', minimalTwo:'Crisp flat icons with thick black outlines and solid black pieces; the king wears a cross.', bauhausOriginal:'Blocky poster pieces: cream in heavy ink outlines for White, solid ink with cream bands for Black; the queen wears a four-point crown.', stainedGlass:'Leaded glass pieces: milk glass with a honey pane for White, smoked glass in gold lead for Black; the king keeps its cross.', neonPalms:'Black in gloss with a hot-pink neon rim, White in cream and teal; a neon band on every base, gold on the king\u2019s dollar sign, the queen\u2019s crown and the bishops, palm fronds for the knights\u2019 manes.', dinoDoodle:'Chess pieces with a dinosaur in each: a T-rex knight, castle rooks with a little dinosaur peeking out the door, a smiling triceratops queen crowned by her frill, a bone cross for the king, spiky bishops and baby brontosaurus pawns; cream and ink, doodled.' };

    function syncButtons(){
      skinRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val===lookPrefs.skin);
      });
      strokeRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val===lookPrefs.sqStroke);
      });
      holdDrawRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val===(lookPrefs.holdDrawPieces==='off' ? 'off' : 'on'));
      });
      clickDrawRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val===(lookPrefs.clickDraw==='on' ? 'on' : 'off'));
      });
      introRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val===(lookPrefs.intro==='off' ? 'off' : 'on'));
      });
      uxLinesRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val===(lookPrefs.uxLines==='off' ? 'off' : 'on'));
      });
      uxLinesField.style.display = lookPrefs.skin==='uptown' ? '' : 'none';
      glassRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val===lookPrefs.glass);
      });
      glassAlpha.value = lookPrefs.glassAlpha;
      glassAlpha.disabled = lookPrefs.glass==='off';
      glassAlphaVal.textContent = lookPrefs.glassAlpha + '%';
      skinHint.textContent = SKIN_HINTS[lookPrefs.skin] || '';
      customColorsField.style.display = lookPrefs.skin==='custom' ? 'flex' : 'none';
      pieceStrokeField.style.display = lookPrefs.skin==='custom' ? 'flex' : 'none';
      if(lookPrefs.skin==='custom'){
        syncCustomColorInputs();
        syncPieceColorInputs();
      }
      pieceStrokeRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val===(lookPrefs.pieceStrokeEnabled===false ? 'off' : 'on'));
      });
      const curPieceStyle = effectivePieceStyle(lookPrefs.skin);
      pieceStyleRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val===curPieceStyle);
      });
      pieceStyleHint.textContent = PIECE_STYLE_HINTS[curPieceStyle] || '';
    }
    // Shows the resolved current color (whatever's actually painted right
    // now, whether that's a saved override or the Tournament Felt default
    // it started from) rather than defaulting every swatch to black.
    function syncCustomColorInputs(){
      const computed = getComputedStyle(document.documentElement);
      for(const key of CUSTOM_COLOR_KEYS){
        const input = document.getElementById('custom-color-'+key);
        if(!input) continue;
        const saved = lookPrefs.customColors && lookPrefs.customColors[key];
        input.value = saved || computed.getPropertyValue(CUSTOM_COLOR_FALLBACK_VAR[key]).trim() || '#000000';
      }
    }
    function syncPieceColorInputs(){
      for(const key of PIECE_COLOR_KEYS){
        const input = document.getElementById('custom-color-'+key);
        if(!input) continue;
        const saved = lookPrefs.customColors && lookPrefs.customColors[key];
        input.value = saved || PIECE_COLOR_FALLBACK[key];
      }
    }
    const SKIN_LABEL = { felt:'Tournament Felt', hustler:'Hustler', bauhaus:'Bauhaus', gameboy:'Game Boy', outerspace:'Outer Space', drivethru:'Drive-Thru', rose:'Ros\u00e9', chessbook:'Chess Book', uptown:'Uptown Express', cards:'Court Cards', glass:'Stained Glass', neon:'Grand Theft', dino:'Dino Land', custom:'Custom' };
    function syncBgStatus(msg){
      if(msg){ bgStatus.textContent = msg; return; }
      const bg = currentBg();
      const where = SKIN_LABEL[lookPrefs.skin] || lookPrefs.skin;
      const own = !!customBgs[lookPrefs.skin];
      const hasArt = !!THEME_ART[lookPrefs.skin];
      bgStatus.innerHTML = own
        ? 'For ' + where + ' \u00B7 <b>' + ((bg && bg.name) || 'uploaded image').replace(/</g,'&lt;') + '</b>'
        : bg && bg.art
          ? 'Default artwork \u00B7 ' + where
          : hasArt
            ? 'Pattern \u00B7 ' + where
            : 'None \u00B7 ' + where;
      // Reset only means something once there's a picture of your own; the
      // artwork/pattern switch covers the rest.
      bgResetBtn.style.display = own ? '' : 'none';
      bgArtBtn.style.display = (!own && hasArt) ? '' : 'none';
      bgArtBtn.textContent = artOff(lookPrefs.skin) ? 'Show artwork' : 'Show pattern';
    }
    syncButtons(); syncBgStatus();

    // Appearance: the row, its line, and Custom's swatches (an unset one shows the color painted now)
    dnShow = function(){
      const c = dnChoice(), now = dnNight() ? 'night' : 'day';
      dnRow.querySelectorAll('.toggle').forEach(b=>{ const on = b.dataset.val===c; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      const t = c==='twilight' ? 'Always the twilight bayfront, with the day colors, on this device.' : c==='day' && lookPrefs.skin==='neon' ? 'Always the morning bayfront, with the day colors, on this device.' : c==='system' && lookPrefs.skin==='neon' ? 'Follows this device\u2019s light or dark setting ('+now+' now); with the day colors the bayfront keeps the real time (morning, twilight, night).' : c==='day' ? 'Always the day colors, on this device.' : c==='night' ? 'Always the night colors, on this device.'
        : 'Follows this device\u2019s light or dark setting ('+now+' now).';
      if(dnHint.textContent!==t) dnHint.textContent = t;
      if(lookPrefs.skin==='custom') syncCustomColorInputs();
    };
    dnShow();
    dnRow.querySelectorAll('.toggle').forEach(btn=> btn.addEventListener('click', ()=> dnPick(btn.dataset.val)));
    skinRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        lookPrefs.skin = btn.dataset.val;
        // applyLookPrefs swaps in whichever background belongs to this theme.
        applyLookPrefs(); saveLookPrefs(); syncButtons(); syncBgStatus();
        // Sound customization is per-skin too -- the list needs to show
        // this skin's own saved/default sounds, not whatever the last
        // skin had.
        refreshSoundSettingsUI();
        // Each skin's title font wraps to a different height (Game Boy's
        // pixel face especially), which the activity widget's desktop/iPad
        // top-left position is measured against.
        positionActivityWidget();
      });
    });
    strokeRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        lookPrefs.sqStroke = btn.dataset.val;
        applyLookPrefs(); saveLookPrefs(); syncButtons();
      });
    });
    pieceStyleRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        if(!lookPrefs.pieceStyleBySkin) lookPrefs.pieceStyleBySkin = {};
        lookPrefs.pieceStyleBySkin[lookPrefs.skin] = btn.dataset.val;
        applyLookPrefs(); saveLookPrefs(); syncButtons();
      });
    });
    for(const key of CUSTOM_COLOR_KEYS){
      const input = document.getElementById('custom-color-'+key);
      if(!input) continue;
      input.addEventListener('input', ()=>{
        if(!lookPrefs.customColors) lookPrefs.customColors = {};
        lookPrefs.customColors[key] = input.value;
        applyLookPrefs();
      });
      input.addEventListener('change', saveLookPrefs);
    }
    for(const key of PIECE_COLOR_KEYS){
      const input = document.getElementById('custom-color-'+key);
      if(!input) continue;
      input.addEventListener('input', ()=>{
        if(!lookPrefs.customColors) lookPrefs.customColors = {};
        lookPrefs.customColors[key] = input.value;
        applyLookPrefs();
      });
      input.addEventListener('change', saveLookPrefs);
    }
    pieceStrokeRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        lookPrefs.pieceStrokeEnabled = btn.dataset.val==='on';
        applyLookPrefs(); saveLookPrefs(); syncButtons();
      });
    });
    customColorsResetBtn.addEventListener('click', ()=>{
      lookPrefs.customColors = { accent:null, bg:null, surface:null, boardLight:null, boardDark:null, pieceWhite:null, pieceBlack:null, pieceStroke:null };
      lookPrefs.pieceStrokeEnabled = true;
      applyLookPrefs(); saveLookPrefs(); syncCustomColorInputs(); syncPieceColorInputs(); syncButtons();
    });
    document.querySelectorAll('#anno-profile-row .toggle').forEach(btn=>{
      // setAnnoProfile saves, syncs this row and every board's label, and
      // repaints the marks on screen.
      btn.addEventListener('click', ()=> setAnnoProfile(btn.dataset.val));
    });
    introRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        lookPrefs.intro = btn.dataset.val;
        saveLookPrefs(); syncButtons();
      });
    });
    holdDrawRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        lookPrefs.holdDrawPieces = btn.dataset.val;
        saveLookPrefs(); syncButtons();
      });
    });
    clickDrawRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        lookPrefs.clickDraw = btn.dataset.val==='on' ? 'on' : 'off';
        saveLookPrefs(); syncButtons(); hvCdPaint();
      });
    });
    uxLinesRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        lookPrefs.uxLines = btn.dataset.val;
        applyLookPrefs(); saveLookPrefs(); syncButtons();
      });
    });
    glassRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        lookPrefs.glass = btn.dataset.val;
        applyLookPrefs(); saveLookPrefs(); syncButtons();
      });
    });
    // Live while dragging, so the opacity can be judged against the cards
    // behind the open panel.
    glassAlpha.addEventListener('input', ()=>{
      lookPrefs.glassAlpha = Number(glassAlpha.value);
      glassAlphaVal.textContent = lookPrefs.glassAlpha + '%';
      applyLookPrefs();
    });
    glassAlpha.addEventListener('change', saveLookPrefs);

    bgUploadBtn.addEventListener('click', ()=> bgFile.click());
    bgFile.addEventListener('change', ()=>{
      const file = bgFile.files && bgFile.files[0];
      bgFile.value = '';
      if(!file) return;
      if(file.size > MAX_BG_BYTES){
        syncBgStatus('Too large \u2014 keep it under 2MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = ()=>{
        customBgs[lookPrefs.skin] = { data:reader.result, name:file.name };
        applyLookPrefs();
        // Out of storage: keep it on screen for this visit, but say so rather
        // than pretending it will still be there next time.
        syncBgStatus(saveCustomBg() ? null : 'Showing now \u2014 too big to remember');
      };
      reader.onerror = ()=> syncBgStatus('Could not read that image');
      reader.readAsDataURL(file);
    });
    // Reset drops your own picture for this theme, back to its artwork (or
    // its pattern, if that's what the theme was set to).
    bgResetBtn.addEventListener('click', ()=>{
      customBgs[lookPrefs.skin] = null;
      applyLookPrefs(); saveCustomBg(); syncBgStatus();
    });
    bgArtBtn.addEventListener('click', ()=>{
      setArtOff(lookPrefs.skin, !artOff(lookPrefs.skin));
      applyLookPrefs(); syncBgStatus();
    });
  })();

  (function wireSoundSettings(){
    const fab = document.getElementById('settings-fab');
    const overlay = document.getElementById('settings-overlay');
    const closeBtn = document.getElementById('settings-close');
    const enabledRow = document.getElementById('sound-enabled-row');
    const volumeSlider = document.getElementById('sound-volume-slider');
    const volumeValueEl = document.getElementById('sound-volume-value');
    const listEl = document.getElementById('sound-events-list');
    const evenRow = document.getElementById('sound-even-row');
    const fileInput = document.getElementById('sound-event-file');
    const MAX_BYTES = 3 * 1024 * 1024;

    const SOUND_EVENTS = [
      { key:'move', label:'Move', hint:'A normal move' },
      { key:'capture', label:'Capture', hint:'A piece is taken' },
      { key:'castle', label:'Castle', hint:'O-O or O-O-O' },
      { key:'check', label:'Check', hint:'A move giving check' },
      { key:'checkmate', label:'Checkmate', hint:'A move that ends the game' },
      { key:'promote', label:'Promote', hint:'A pawn reaches the last rank' },
      { key:'win', label:'Win', hint:'You win a game, online or against the bot' },
      { key:'solved', label:'Solved', hint:'A puzzle or drill round solved, or an arcade record' },
      { key:'lose', label:'Lose', hint:'An arcade round ends without one' },
      { key:'matchStart', label:'Match start', hint:'A live online game or a Puzzle Rush begins' },
      { key:'puzzleStart', label:'Puzzles start', hint:'You start the Puzzles drill' },
      { key:'press', label:'Button press', hint:'A button pressed in Whose Line Is It Anyway? or Static Boards' },
      { key:'release', label:'Button release', hint:'A chip, a picked piece or a toggle turned back off in Whose Line Is It Anyway? or Static Boards' },
      { key:'tactic', label:'Tactic', hint:'A move you marked with a tactic, stepped onto in a game\u2019s review' },
      { key:'comment', label:'Comment', hint:'A comment coming up in a game\u2019s review' },
    ];

    listEl.innerHTML = SOUND_EVENTS.map(ev =>
      '<div class="sound-event-row" data-key="'+ev.key+'">'
      + '<div class="sound-event-label" title="'+ev.hint+'">'+ev.label+'</div>'
      + '<div class="sound-event-status" id="sound-status-'+ev.key+'">Built-in</div>'
      + '<div class="sound-event-btns">'
      + '<button class="sound-event-btn" data-act="play" aria-label="Play '+ev.label+'" title="Play">&#9654;</button>'
      + '<button class="sound-event-btn" data-act="upload" aria-label="Upload custom '+ev.label+' sound" title="Upload">&#8593;</button>'
      + '<button class="sound-event-btn" data-act="reset" aria-label="Reset '+ev.label+' to default" title="Reset to default" style="display:none;">&#8634;</button>'
      + '</div></div>'
    ).join('');

    const tacRow = document.getElementById('tac-sound-row'), ccRow = document.getElementById('cc-sound-row');
    function refreshStatus(){
      enabledRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val === (soundPrefs.enabled ? 'on' : 'off'));
      });
      // the Tactic sound: its own switch, under Sound Effects (which silences it too)
      tacRow.querySelectorAll('.toggle').forEach(b=>{
        const on = b.dataset.val === (soundPrefs.tactic!==false ? 'on' : 'off');
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      ccRow.querySelectorAll('.toggle').forEach(b=>{
        const on = b.dataset.val === (soundPrefs.comment!==false ? 'on' : 'off');
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      evenRow.querySelectorAll('.toggle').forEach(b=>{
        b.classList.toggle('active', b.dataset.val === (soundPrefs.evenOut!==false ? 'on' : 'off'));
      });
      const vol = soundPrefs.volume==null ? 1 : soundPrefs.volume;
      volumeSlider.value = Math.round(vol*100);
      volumeValueEl.textContent = Math.round(vol*100)+'%';
      const skin = (lookPrefs && lookPrefs.skin) || 'felt';
      const skinPrefs = soundPrefsForSkin(skin);
      for(const ev of SOUND_EVENTS){
        const row = listEl.querySelector('[data-key="'+ev.key+'"]');
        if(!row) continue;
        const custom = skinPrefs.custom[ev.key];
        const statusEl = row.querySelector('.sound-event-status');
        const resetBtn = row.querySelector('[data-act="reset"]');
        if(custom){
          statusEl.innerHTML = 'Custom &#183; <b>' + (custom.name || 'uploaded file').replace(/</g,'&lt;') + '</b>';
        } else if(SKIN_SOUND_DEFAULTS[skin] && SKIN_SOUND_DEFAULTS[skin][ev.key]){
          statusEl.textContent = 'Theme default';
        } else if(SOUND_DATA[ev.key]){
          statusEl.textContent = 'Built-in';
        } else if(ev.key==='solved' && soundSourceFor(skin, 'solved')){
          statusEl.textContent = 'Same as Win';
        } else {
          statusEl.textContent = 'Silent';
        }
        resetBtn.style.display = custom ? 'flex' : 'none';
      }
    }
    refreshStatus();
    refreshSoundSettingsUI = refreshStatus;

    fab.addEventListener('click', ()=> overlay.classList.add('active'));
    closeBtn.addEventListener('click', ()=> overlay.classList.remove('active'));
    overlay.addEventListener('click', (e)=>{ if(e.target===overlay) overlay.classList.remove('active'); });

    enabledRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        soundPrefs.enabled = btn.dataset.val==='on';
        saveSoundPrefs();
        refreshStatus();
        if(soundPrefs.enabled) playSound('move');
      });
    });

    tacRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        soundPrefs.tactic = btn.dataset.val==='on';
        saveSoundPrefs();
        refreshStatus();
        if(soundPrefs.tactic) playSound('tactic');
      });
    });
    ccRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        soundPrefs.comment = btn.dataset.val==='on';
        saveSoundPrefs();
        refreshStatus();
        if(soundPrefs.comment) playSound('comment');
      });
    });

    evenRow.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        soundPrefs.evenOut = btn.dataset.val==='on';
        saveSoundPrefs();
        refreshStatus();
      });
    });

    volumeSlider.addEventListener('input', ()=>{
      soundPrefs.volume = Number(volumeSlider.value)/100;
      volumeValueEl.textContent = volumeSlider.value+'%';
    });
    volumeSlider.addEventListener('change', ()=>{
      saveSoundPrefs();
      playSound('move');
    });

    let uploadTargetKey = null;
    listEl.addEventListener('click', (e)=>{
      const btn = e.target.closest('.sound-event-btn');
      if(!btn) return;
      const row = btn.closest('.sound-event-row');
      const key = row && row.dataset.key;
      if(!key) return;
      const act = btn.dataset.act;
      const skin = (lookPrefs && lookPrefs.skin) || 'felt';
      if(act==='play'){
        playSound(key);
      } else if(act==='upload'){
        uploadTargetKey = key;
        fileInput.click();
      } else if(act==='reset'){
        delete soundPrefsForSkin(skin).custom[key];
        saveSoundPrefs();
        refreshStatus();
      }
    });

    fileInput.addEventListener('change', ()=>{
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      const key = uploadTargetKey;
      uploadTargetKey = null;
      if(!file || !key) return;
      const statusEl = document.getElementById('sound-status-'+key);
      if(file.size > MAX_BYTES){
        if(statusEl) statusEl.textContent = 'File too large \u2014 keep it under 3MB';
        return;
      }
      const reader = new FileReader();
      reader.onload = ()=>{
        const skin = (lookPrefs && lookPrefs.skin) || 'felt';
        const rec = { data: reader.result, name: file.name };
        soundPrefsForSkin(skin).custom[key] = rec;
        saveSoundPrefs();
        refreshStatus();
        // measured first, so the preview plays at the level it will play at
        const preview = ()=>{ if(soundPrefsForSkin(skin).custom[key]===rec) playSound(key); };
        measureUpload(skin, key, rec).then(()=>{ saveSoundPrefs(); preview(); }, preview);
      };
      reader.onerror = ()=>{ if(statusEl) statusEl.textContent = 'Could not read that file'; };
      reader.readAsDataURL(file);
    });
  })();

  const PIECE_NAME = {p:'Pawn', n:'Knight', b:'Bishop', r:'Rook', q:'Queen', k:'King'};
  function idxToAlg(idx){
    const [r,c] = idxRC(idx);
    return 'abcdefgh'[c] + (r+1);
  }

