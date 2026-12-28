  /* ---------------- appearance: skin + square outlines ---------------- */
  /* Both are pure presentation, applied as attributes on the root element so
     the whole palette swaps through the existing CSS tokens. No drill logic
     reads either one — a skin can never change what a position means. */
  const LOOK_PREFS_KEY = 'wavyChessPrepLookPrefs';
  // The background image lives under its own key: it is far larger than the
  // rest, and if it ever blows the storage quota the theme settings must not
  // go down with it.
  const BG_KEY = 'wavyChessPrepBackground';
  // annoProfile: the arrow color profile, one for the whole app, not per
  // theme ('default' | 'sequential' | 'strategic'; see ANNO_PROFILES).
  // dayNight: Settings > Appearance, 'day' | 'night' | 'system' (the device's own; dnApply).
  let lookPrefs = { skin:'felt', dayNight:'system', sqStroke:'none', glass:'on', glassAlpha:50, intro:'on', annoProfile:'default', bauhausBgCleared:false,
    gameboyBgCleared:false,
    pieceStyleBySkin:{},
    // pieceStrokeEnabled is Custom-theme-only, same as customColors itself --
    // true means the piece outline uses either pieceStroke (if set) or each
    // SVG's own built-in outline color; false forces it transparent
    // regardless of pieceStroke, a flat no-outline look.
    pieceStrokeEnabled:true,
    customColors:{ accent:null, bg:null, surface:null, boardLight:null, boardDark:null, pieceWhite:null, pieceBlack:null, pieceStroke:null } };
  // One background per theme. A photo chosen for Bauhaus has no business
  // sitting behind Tournament Felt — and when it did, it buried the felt
  // palette so completely that the theme looked like it had gone missing.
  let customBgs = { felt:null, hustler:null, bauhaus:null };
  // Bauhaus ships with its own default artwork rather than a blank card —
  // a hand-built flat-primaries piece grid, so there's nothing to fetch and
  // nothing raster to add to the file. "Reset" turns it off for good rather
  // than restoring it, matching what Reset already does for the other skins;
  // the flag is what remembers that choice across reloads.
  const BAUHAUS_DEFAULT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 960">'
    + '<rect x="0" y="0" width="480" height="480" fill="#ece7dc"/>'
    + '<rect x="480" y="0" width="480" height="480" fill="#141414"/>'
    + '<rect x="0" y="480" width="480" height="480" fill="#1a4fa0"/>'
    + '<rect x="480" y="480" width="480" height="480" fill="#f2c200"/>'
    + '<rect x="18" y="18" width="444" height="444" fill="none" stroke="#e8453c" stroke-width="2"/>'
    + '<rect x="498" y="18" width="444" height="444" fill="none" stroke="#f2c200" stroke-width="2"/>'
    + '<rect x="18" y="498" width="444" height="444" fill="none" stroke="#ece7dc" stroke-width="2"/>'
    + '<rect x="498" y="498" width="444" height="444" fill="none" stroke="#141414" stroke-width="2"/>'
    + '<g><circle cx="240" cy="110" r="26" fill="#e8453c"/>'
    + '<polygon points="170,140 310,140 280,240 200,240" fill="#141414"/>'
    + '<rect x="215" y="240" width="50" height="140" fill="#141414"/>'
    + '<rect x="150" y="380" width="180" height="36" fill="#141414"/></g>'
    + '<g transform="translate(480,0)"><circle cx="240" cy="160" r="55" fill="#e8453c"/>'
    + '<polygon points="180,220 300,220 330,380 150,380" fill="#f2c200"/>'
    + '<rect x="140" y="380" width="200" height="36" fill="#f2c200"/></g>'
    + '<g transform="translate(0,480)"><circle cx="240" cy="120" r="22" fill="#e8453c"/>'
    + '<rect x="220" y="140" width="40" height="60" fill="#ece7dc"/>'
    + '<polygon points="190,200 290,200 320,360 160,360" fill="#ece7dc"/>'
    + '<rect x="150" y="360" width="180" height="40" fill="#ece7dc"/></g>'
    + '<g transform="translate(480,480)">'
    + '<polygon points="180,360 180,260 210,180 260,140 320,150 320,220 280,220 300,280 300,360" fill="#141414"/>'
    + '<rect x="150" y="360" width="180" height="36" fill="#141414"/></g>'
    + '</svg>';
  const BAUHAUS_DEFAULT_BG = 'data:image/svg+xml,' + encodeURIComponent(BAUHAUS_DEFAULT_SVG);
  // Game Boy ships with its own default artwork too -- the user-supplied
  // pixel-art hillside, compressed to a 1200px JPEG so the embedded data
  // URI stays a reasonable size. Same opt-out mechanism as Bauhaus above:
  // Reset sets gameboyBgCleared rather than restoring a blank card.
  const GAMEBOY_DEFAULT_BG = 'data:image/jpeg;base64,' + '@@b64:data/appearance/GAMEBOY_DEFAULT_BG.jpg@@';
  // Drive-Thru, Rose and Chess Book ship default artwork too, SVGs drawn for
  // this app (no logos; Chess Book's is an artist's pencil design sheet, so
  // its notes are <text> in fonts every Mac and iPhone already has -- an SVG
  // used as an image can't load web fonts). Like Bauhaus and Game Boy's, it
  // shows until the theme is switched to its pattern or the user uploads
  // their own picture.
  // Themes that came with a pattern of their own (Tournament Felt, Hustler,
  // Outer Space and the rest) keep that as their background.
  const THEME_ART_SVG = {
    rose: "@@str:data/appearance/rose.svg@@",
    drivethru: "@@str:data/appearance/drivethru.svg@@",
    chessbook: "@@str:data/appearance/chessbook.svg@@"
  };
  const THEME_ART = { bauhaus: BAUHAUS_DEFAULT_BG, gameboy: GAMEBOY_DEFAULT_BG };
  Object.keys(THEME_ART_SVG).forEach(k => { THEME_ART[k] = 'data:image/svg+xml,' + encodeURIComponent(THEME_ART_SVG[k]); });
  // Artwork switched off for a theme shows that theme's own pattern
  // instead. Bauhaus and Game Boy kept their own flags before every theme
  // had artwork; those still count.
  function artOff(skin){
    if(lookPrefs.artOff && lookPrefs.artOff[skin]) return true;
    return (skin==='bauhaus' && lookPrefs.bauhausBgCleared) || (skin==='gameboy' && lookPrefs.gameboyBgCleared);
  }
  function setArtOff(skin, off){
    lookPrefs.artOff = Object.assign({}, lookPrefs.artOff, { [skin]: !!off });
    if(skin==='bauhaus') lookPrefs.bauhausBgCleared = !!off;
    if(skin==='gameboy') lookPrefs.gameboyBgCleared = !!off;
    saveLookPrefs();
  }
  try{
    const rawLook = localStorage.getItem(LOOK_PREFS_KEY);
    if(rawLook){
      const parsed = JSON.parse(rawLook);
      if(parsed && typeof parsed==='object') lookPrefs = Object.assign(lookPrefs, parsed);
    }
  }catch(e){}
  // One-time migration from a short-lived flat pieceStyle/pieceStyleTouched
  // shape (a single app-wide choice) to the per-skin map below -- that flat
  // shape let picking a style on one theme silently override every other
  // theme's default too, which is exactly what per-skin storage fixes.
  if(!lookPrefs.pieceStyleBySkin) lookPrefs.pieceStyleBySkin = {};
  if(lookPrefs.pieceStyleTouched && lookPrefs.pieceStyle){
    lookPrefs.pieceStyleBySkin[lookPrefs.skin] = lookPrefs.pieceStyle;
  }
  delete lookPrefs.pieceStyle;
  delete lookPrefs.pieceStyleTouched;
  // One-time (2026-11-15): the Court Cards theme's pieces became a set of their own (courtCards, the theme's default).
  // Before that, "Default Chess Set" on Court Cards still wore the deck's look, so a 'default' saved there meant that
  // look: drop it once and the theme falls back to its own set. psetV marks it done, so a later pick of Default stays.
  if(!(lookPrefs.psetV >= 2)){
    if(lookPrefs.pieceStyleBySkin.cards==='default') delete lookPrefs.pieceStyleBySkin.cards;
    lookPrefs.psetV = 2;
  }
  // One-time (2026-11-17): the Game Boy theme's own set became Minimal Chess TWO. A 'default' saved on Game Boy before
  // then is dropped once, so the theme shows TWO (an old pick of Default there too); psetV 3 marks it done, so a pick of
  // Default made after it stays.
  if(!(lookPrefs.psetV >= 3)){
    if(lookPrefs.pieceStyleBySkin.gameboy==='default') delete lookPrefs.pieceStyleBySkin.gameboy;
    lookPrefs.psetV = 3;
  }
  // One-time (2026-11-22): Game Boy's own set became Minimal Chess ONE (the user's pick). TWO saved on Game Boy before then
  // was the old default shown back, not a choice: dropped once so the theme shows ONE. Chess Book loads its own set, the
  // standard one (the user, the same day: "make sure that the default piece set is the standard ... for the chess book
  // theme"): any set saved there is dropped once too. psetV 4 marks it done, so a pick made after it stays.
  if(!(lookPrefs.psetV >= 4)){
    if(lookPrefs.pieceStyleBySkin.gameboy==='minimalTwo') delete lookPrefs.pieceStyleBySkin.gameboy;
    delete lookPrefs.pieceStyleBySkin.chessbook;
    if(lookPrefs.pieceStyleBySkin.rose==='default') delete lookPrefs.pieceStyleBySkin.rose;      // Rose's own set became Royal Minimal
    if(lookPrefs.pieceStyleBySkin.drivethru==='default') delete lookPrefs.pieceStyleBySkin.drivethru;      // Drive-Thru's, Rim Light
    lookPrefs.psetV = 4;
  }
  // Bauhaus wears Bauhaus Original since 2026-11-23 (the user's pick): an old pick of Default there is dropped once, so the
  // theme shows its own set; psetV 5 marks it done, so a pick made after it stays.
  if(!(lookPrefs.psetV >= 5)){
    if(lookPrefs.pieceStyleBySkin.bauhaus==='default') delete lookPrefs.pieceStyleBySkin.bauhaus;
    lookPrefs.psetV = 5;
  }
  // Object.assign above is shallow -- an existing user's saved customColors
  // (the old 5-key shape, before pieceWhite/pieceBlack/pieceStroke existed)
  // would otherwise wholesale REPLACE the fresh 8-key default rather than
  // merge into it, silently dropping the three new keys to undefined
  // instead of the null every other piece of code expects. Rebuilding a
  // fresh default and layering whatever was actually saved on top fixes
  // that for both old and new save shapes alike.
  lookPrefs.customColors = Object.assign(
    { accent:null, bg:null, surface:null, boardLight:null, boardDark:null, pieceWhite:null, pieceBlack:null, pieceStroke:null },
    lookPrefs.customColors || {}
  );
  try{
    const rawBg = localStorage.getItem(BG_KEY);
    if(rawBg){
      const parsed = JSON.parse(rawBg);
      if(parsed && typeof parsed==='object'){
        // Older builds stored a single {data,name}; keep it, as the felt one.
        if(parsed.data) customBgs.felt = { data:parsed.data, name:parsed.name||null };
        else customBgs = Object.assign(customBgs, parsed);
      }
    }
  }catch(e){}
  function currentBg(){
    if(customBgs[lookPrefs.skin]) return customBgs[lookPrefs.skin];
    if(THEME_ART[lookPrefs.skin] && !artOff(lookPrefs.skin)){
      return { data: THEME_ART[lookPrefs.skin], name: null, art: true };
    }
    return null;
  }
  function saveLookPrefs(){
    try{ localStorage.setItem(LOOK_PREFS_KEY, JSON.stringify(lookPrefs)); }catch(e){}
  }
  // Piece style is saved per skin, same idea as sound: a skin with no saved
  // choice of its own falls back to PIECE_STYLE_DEFAULTS, never to whatever
  // another skin happens to have saved.
  function effectivePieceStyle(skin){
    // a saved set this build doesn't have (a newer build's, then an older one) falls back to the theme's own set, so the
    // board, the lit button and the hint all agree (Court Cards keeps its deck pieces instead of going plain)
    const saved = lookPrefs.pieceStyleBySkin && lookPrefs.pieceStyleBySkin[skin];
    if(saved && PIECE_SETS[saved]) return saved;
    return PIECE_STYLE_DEFAULTS[skin] || 'default';
  }
  // Reports failure so an over-quota image can be surfaced instead of
  // silently appearing to work until the next reload.
  function saveCustomBg(){
    try{
      const any = Object.keys(customBgs).some(k => customBgs[k]);
      if(any) localStorage.setItem(BG_KEY, JSON.stringify(customBgs));
      else localStorage.removeItem(BG_KEY);
      return true;
    }catch(e){ return false; }
  }
  // Every board's rank and file labels carry their own text as data-l, so a
  // theme can style each one (Uptown's line signs). Tagged as the boards
  // build them; labels are only ever rebuilt, never edited in place.
  (function tagCoordLabels(){
    const tag = box => { for(const el of box.children) el.dataset.l = el.textContent.trim().toLowerCase(); };
    const mo = new MutationObserver(recs => recs.forEach(r => tag(r.target)));
    document.querySelectorAll('.rank-labels, .file-labels').forEach(box => { tag(box); mo.observe(box, { childList:true }); });
  })();
  /* The Chess Arcade logo (the user's, 2026-11-23): a glass rook with a D-pad. The glass takes the theme's colors (`glass`,
     from its top left to its bottom right) as it would on a table that color: see-through, its bevels still white where
     the light hits, its rainbow still there; the D-pad and the edge take the theme's dark. The header and the comment
     card wear it; the Dock and tab icons stay silver. The glow behind it is the theme's too. */
