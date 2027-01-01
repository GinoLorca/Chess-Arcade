  /* ================= SHARED: SOUND + APPEARANCE ================= */
  // Move/capture sounds lifted straight from Repertoire Lab's board
  // defaults (public/sounds/move.mp3, capture.mp3), embedded so the
  // artifact stays self-contained.
  const SOUND_DATA = {
    move: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-move.mp3@@',
    capture: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-capture.mp3@@',
    check: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-check.mp3@@',
    checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-checkmate.mp3@@',
    win: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-win.mp3@@',
    lose: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-lose.mp3@@',
    matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-matchStart.mp3@@',
    // Button press / release (the buttons of Drills 12 and 13): the user's
    // own mechanical-keyboard recordings (key down / key up), trimmed to
    // the keystroke and levelled about 11-13 dB under a move. They play
    // through Web Audio (playClick, below).
    press: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-press.mp3@@',
    release: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-release.mp3@@',
    // The Tactics cue (2026-11-03): a soft two-note chime, A5 then E6, synthesized for this app (no samples), one for every
    // theme; mono 44.1 kHz 64 kbps, its loudest 50 ms at -20.3 dBFS (the move sounds' median). It plays after a move's
    // own sound when the review steps onto a move you marked (hvTacCue).
    // a comment coming up in a review: the user's own flashbulb recording (2026-11-23), from its pop, its crackle kept
    comment: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-comment.mp3@@',
    tactic: 'data:audio/mpeg;base64,@@b64:data/sounds/SOUND_DATA-tactic.mp3@@',
  };
  // Built-in defaults for a specific theme, layered between SOUND_DATA
  // (the generic fallback) and a user's own upload for that theme.
  // Converted from the user's source WAVs to MP3 (128kbps) before
  // embedding -- same lossless-duration conversion verified via ffprobe
  // for all six, shrinking ~3.4MB of WAV down to ~290KB. Drive-Thru, Rose,
  // Chess Book and Uptown Express carry full sets synthesized for this app (oscillators,
  // FM bells, plucked strings and filtered noise; no samples), mono 64kbps
  // and loudness-matched to SOUND_DATA. Skins without a key fall through
  // to SOUND_DATA.
  const SKIN_SOUND_DEFAULTS = {
    gameboy: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/gameboy-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/gameboy-capture.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/gameboy-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/gameboy-checkmate.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/gameboy-castle.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/gameboy-promote.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/gameboy-matchStart.mp3@@'
    },
    hustler: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/hustler-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/hustler-capture.mp3@@'
    },
    // Drive-Thru: tray clack, fry crunch, order-speaker chime, register
    // ka-ching, soda fizz, jukebox fanfare, sad trombone, counter bell.
    drivethru: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/drivethru-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/drivethru-capture.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/drivethru-castle.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/drivethru-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/drivethru-checkmate.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/drivethru-promote.mp3@@',
      win: 'data:audio/mpeg;base64,@@b64:data/sounds/drivethru-win.mp3@@',
      lose: 'data:audio/mpeg;base64,@@b64:data/sounds/drivethru-lose.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/drivethru-matchStart.mp3@@'
    },
    // Rose: crystal taps, a cork pop with fizz, harp glissando, music box,
    // two glasses clinking.
    rose: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/rose-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/rose-capture.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/rose-castle.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/rose-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/rose-checkmate.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/rose-promote.mp3@@',
      win: 'data:audio/mpeg;base64,@@b64:data/sounds/rose-win.mp3@@',
      lose: 'data:audio/mpeg;base64,@@b64:data/sounds/rose-lose.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/rose-matchStart.mp3@@'
    },
    // Chess Book: the user's own recordings of pencil on paper for a move,
    // a capture, castling, check and checkmate (only the dead air before
    // each was trimmed, and each was levelled to the sound it replaced).
    // Promotion, a won or lost game and a match opening keep the set
    // synthesized for the theme.
    chessbook: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/chessbook-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/chessbook-capture.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/chessbook-castle.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/chessbook-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/chessbook-checkmate.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/chessbook-promote.mp3@@',
      win: 'data:audio/mpeg;base64,@@b64:data/sounds/chessbook-win.mp3@@',
      lose: 'data:audio/mpeg;base64,@@b64:data/sounds/chessbook-lose.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/chessbook-matchStart.mp3@@'
    },
    // Court Cards: move, capture, castle, check and checkmate are the user's own playing-card recordings (2026-11-15,
    // iCloud .../1. Sound FX/Playing Cards/Edited/: Move 2, Capture 2, Castle, Check, Checkmate), made mono, the leading
    // silence trimmed and each levelled to the synthesized sound it replaced (check: with the move, which plays just
    // before it on a checking move), mp3 mono 96 kbps (test-kits/chess-arcade/
    // cards/snd/user/prep.py). The rest are synthesized for the theme in pure Python, mono 64 kbps: a flick, the card
    // whipping over (promote); chips stacked (win); the hand folded into the muck (lose); one chip tossed onto the pot
    // (solved); a riffle shuffle, the bridge and the deck squared (match start); the deck cut and squared (puzzles start).
    cards: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-capture.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-castle.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-checkmate.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-promote.mp3@@',
      win: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-win.mp3@@',
      lose: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-lose.mp3@@',
      solved: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-solved.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-matchStart.mp3@@',
      puzzleStart: 'data:audio/mpeg;base64,@@b64:data/sounds/cards-puzzleStart.mp3@@'
    },
    // Stained Glass: the user's own sound effects for every event: move, capture, castle, check (played alone on a
    // checking move), checkmate, promotion, win and solved (one sound), lose, match and puzzle start (one sound)
    // (test-kits/chess-arcade/glass/snd/user_glass.py: trimmed, levelled to the synthesized sounds they replaced).
    glass: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-capture.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-castle.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-checkmate.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-promote.mp3@@',
      win: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-win.mp3@@',
      lose: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-lose.mp3@@',
      solved: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-solved.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-matchStart.mp3@@',
      puzzleStart: 'data:audio/mpeg;base64,@@b64:data/sounds/glass-puzzleStart.mp3@@',
    },
    // Grand Theft: the user's own sound effects (2026-12-07; move, capture, check and lose 2026-12-11): move, capture, castle, check and
    // checkmate (each played alone on a checking or mating move), promotion, match start, and an arcade round, drill or
    // puzzle run lost; a won game and a solved puzzle play the checkmate's, a puzzle's start the match's
    // (test-kits/chess-arcade/neon/snd/user_neon.py: trimmed, levelled to the same sounds in the other themes, then
    // made louder to be heard over music: all eight by 2 dB on 2026-12-30 and by 3 dB more on 2026-12-31, the start by 5).
    neon: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/neon-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/neon-capture.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/neon-castle.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/neon-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/neon-checkmate.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/neon-promote.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/neon-matchStart.mp3@@',
      lose: 'data:audio/mpeg;base64,@@b64:data/sounds/neon-lose.mp3@@',
    },
    // Dino Land: every sound synthesized for the theme (test-kits/chess-arcade/dino/snd/synth_dino.py): a padded footstep in soft
    // ground, a chomp, two steps for castling, a small rawr for check (played alone on a checking move), a stomp and a
    // big happy roar for checkmate, an egg hatching for promotion, a bone xylophone, log drums and a long-neck's hoot.
    dino: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-capture.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-castle.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-checkmate.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-promote.mp3@@',
      win: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-win.mp3@@',
      lose: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-lose.mp3@@',
      solved: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-solved.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-matchStart.mp3@@',
      puzzleStart: 'data:audio/mpeg;base64,@@b64:data/sounds/dino-puzzleStart.mp3@@',
    },
    // Outer Space: the user's own sound effects (2026-12-30): move, capture, castle, check and checkmate (each played alone on
    // a checking or mating move), promotion, and the start of a game, which opens a puzzle session too. A won game, a lost run
    // and a solved puzzle have none of their own and play the plain ones (test-kits/chess-arcade/outerspace/snd/user_space.py:
    // levelled to Grand Theft's of 2026-12-30 by loudness as the ear weighs it, since these are high beeps and those low thumps).
    outerspace: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/outerspace-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/outerspace-capture.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/outerspace-castle.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/outerspace-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/outerspace-checkmate.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/outerspace-promote.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/outerspace-matchStart.mp3@@',
    },
    // Uptown Express: a rail-joint clack, a steel-pan busker for a won game
    // and the last train pulling out for a lost one (all synthesized), plus
    // the user's own station recordings: the MTA delay bell for a capture
    // (2026-10-28, levelled to the departure chime it replaced), the
    // turnstile for checkmate, "stand clear of the closing doors" to open a
    // match, the doors closing for castling, a beep for promotion. The door
    // chime and departure plays for check (it was the capture sound until
    // the bell) and for every solved puzzle or drill (see the aliases below).
    uptown: {
      move: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-move.mp3@@',
      capture: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-capture.mp3@@',
      castle: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-castle.mp3@@',
      check: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-check.mp3@@',
      checkmate: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-checkmate.mp3@@',
      promote: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-promote.mp3@@',
      win: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-win.mp3@@',
      lose: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-lose.mp3@@',
      matchStart: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-matchStart.mp3@@',
      // Button press / release: the user's own mechanical-keyboard
      // recordings (key down / key up), the same pair as the built-in one
      // played 6 dB quieter, since its level is set against this theme's
      // own move, which is quieter than the default one.
      press: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-press.mp3@@',
      release: 'data:audio/mpeg;base64,@@b64:data/sounds/uptown-release.mp3@@'
    }
  };
  // Uptown's solved-it sound is its departure chime (the check sound), and
  // its puzzle intro is the match intro -- shared, not stored twice.
  SKIN_SOUND_DEFAULTS.uptown.solved = SKIN_SOUND_DEFAULTS.uptown.check;
  SKIN_SOUND_DEFAULTS.uptown.puzzleStart = SKIN_SOUND_DEFAULTS.uptown.matchStart;
  SKIN_SOUND_DEFAULTS.neon.puzzleStart = SKIN_SOUND_DEFAULTS.neon.matchStart;       // Grand Theft: the match's sound opens a puzzle too
  SKIN_SOUND_DEFAULTS.outerspace.puzzleStart = SKIN_SOUND_DEFAULTS.outerspace.matchStart;       // Outer Space: the same
  SKIN_SOUND_DEFAULTS.neon.win = SKIN_SOUND_DEFAULTS.neon.solved = SKIN_SOUND_DEFAULTS.neon.checkmate;     // its checkmate is a won game's and a solved puzzle's too
  const SOUND_PREFS_KEY = 'wavyChessPrepSoundPrefs';
  // Sounds are per-theme now -- each skin keeps its own uploaded overrides
  // (Custom-the-skin included, with its own independent set, same as any
  // other skin) rather than sharing one global custom-sound map.
  const SOUND_SKIN_KEYS = ['felt','hustler','bauhaus','gameboy','outerspace','drivethru','rose','chessbook','uptown','cards','glass','neon','dino','custom'];
  function emptySoundBySkin(){
    const bySkin = {};
    for(const s of SOUND_SKIN_KEYS) bySkin[s] = { custom:{} };
    return bySkin;
  }
  // evenOut: play every upload at the level of the sound it replaces (see
  // measureUpload); off plays them exactly as recorded.
  // tactic: the Tactics cue in a review (Settings: Tactic sound, 2026-11-03), on unless turned off
  let soundPrefs = { enabled:true, volume:1, evenOut:true, tactic:true, comment:true, bySkin: emptySoundBySkin() };
  try{
    const rawPrefs = localStorage.getItem(SOUND_PREFS_KEY);
    if(rawPrefs){
      const parsed = JSON.parse(rawPrefs);
      if(parsed && typeof parsed==='object'){
        if(parsed.enabled!=null) soundPrefs.enabled = parsed.enabled;
        if(parsed.volume!=null) soundPrefs.volume = parsed.volume;
        if(parsed.evenOut!=null) soundPrefs.evenOut = parsed.evenOut!==false;
        if(parsed.tactic!=null) soundPrefs.tactic = parsed.tactic!==false;
        if(parsed.comment!=null) soundPrefs.comment = parsed.comment!==false;
        if(parsed.bySkin && typeof parsed.bySkin==='object'){
          for(const s of SOUND_SKIN_KEYS){
            const saved = parsed.bySkin[s];
            if(saved && saved.custom && typeof saved.custom==='object') soundPrefs.bySkin[s].custom = saved.custom;
          }
        } else if(parsed.custom && typeof parsed.custom==='object'){
          // Pre-per-skin save: one shared custom-sound map. Whatever was
          // customized almost certainly happened on Tournament Felt, the
          // default skin, so that's where it lands rather than being lost.
          soundPrefs.bySkin.felt.custom = parsed.custom;
        } else if(parsed.winSound){
          // Older still: a single flat winSound/winSoundName pair, from
          // before there was any general custom-sound map.
          soundPrefs.bySkin.felt.custom.win = { data: parsed.winSound, name: parsed.winSoundName || 'uploaded file' };
        }
      }
    }
  }catch(e){}
  function saveSoundPrefs(){
    try{ localStorage.setItem(SOUND_PREFS_KEY, JSON.stringify(soundPrefs)); }catch(e){}
  }
  function soundPrefsForSkin(skin){
    if(!soundPrefs.bySkin[skin]) soundPrefs.bySkin[skin] = { custom:{} };
    return soundPrefs.bySkin[skin];
  }
  // One loaded <audio> per sound, reused, instead of a new element (and a
  // fresh decode of its whole data: URL) for every single move. iOS in
  // particular is slow to spin up a media element, so a brand-new one per
  // sound made every move's click start noticeably late there. A second
  // copy only gets made when the same sound has to overlap itself.
  // iPhone and iPad: the app's sounds play over your music instead of stopping it. A media
  // element's sound took the device's audio session for itself (on a Mac it never did). The
  // Audio Session API (iOS 17 and later) makes the page's audio 'ambient', as a game's is: it
  // mixes with what's playing, and the silent switch mutes it. Older systems: as before.
  try{ if(navigator.audioSession && navigator.audioSession.type!=='ambient') navigator.audioSession.type = 'ambient'; }catch(e){}
  const soundPool = new Map();
  function pooledAudio(src){
    let list = soundPool.get(src);
    if(!list){
      if(soundPool.size > 40) soundPool.clear();   // old uploads, replaced since
      list = [];
      soundPool.set(src, list);
    }
    let a = list.find(el => el.paused || el.ended);
    if(!a){
      if(list.length >= 3) a = list[0];
      else { a = new Audio(src); a.preload = 'auto'; list.push(a); }
    }
    return a;
  }
  // What a sound event plays for a theme: your upload, then the theme's own,
  // then the built-in set. "Solved" (a puzzle or drill round done, an arcade
  // record) is newer than "win"; with nothing of its own it plays whatever
  // "win" plays, so themes and uploads from before keep sounding the same.
  // With it, the level trim an upload plays at (gainDb, set by measureUpload
  // below): 0 dB for a built-in sound, an upload not yet measured, or with
  // Even out volume off.
  function soundPick(skin, key){
    const custom = soundPrefsForSkin(skin).custom[key];
    if(custom && custom.data){
      const g = custom.gainDb;
      return { src:custom.data, gainDb: soundPrefs.evenOut!==false && typeof g==='number' && isFinite(g) ? g : 0 };
    }
    const src = builtinSoundFor(skin, key);
    if(!src && key==='solved') return soundPick(skin, 'win');
    return { src, gainDb:0 };
  }
  function builtinSoundFor(skin, key){
    return (SKIN_SOUND_DEFAULTS[skin] && SKIN_SOUND_DEFAULTS[skin][key]) || SOUND_DATA[key] || null;
  }
  function soundSourceFor(skin, key){ return soundPick(skin, key).src; }
  function playSound(key){
    if(!soundPrefs.enabled) return;
    if(key==='press' || key==='release'){ playClick(key); return; }   // Web Audio, below
    const skin = (lookPrefs && lookPrefs.skin) || 'felt';
    const p = soundPick(skin, key);
    playSoundSrc(p.src, p.gainDb);
  }
  // A trim in dB as a gain. A media element's volume tops out at 1, so on
  // the <audio> path (media) an upload can only be turned down.
  function soundTrim(gainDb, media){
    const g = gainDb ? Math.pow(10, gainDb/20) : 1;
    return media ? Math.min(1, g) : g;
  }
  function playSoundSrc(src, gainDb){
    if(!soundPrefs.enabled || !src) return;
    try{
      const a = pooledAudio(src);
      a.muted = false;
      a.volume = (soundPrefs.volume==null ? 1 : soundPrefs.volume) * soundTrim(gainDb, true);
      try{ a.currentTime = 0; }catch(e){}
      a.play().catch(()=>{});
    }catch(e){}
  }
  // For a move with more than one sound-worthy thing happening at once
  // (a promotion that also gives check, a capture that also mates) -- each
  // key fires in the order it "happened", staggered slightly so they read
  // as sequential events instead of one muddy simultaneous hit.
  function playSoundSequence(keys){
    keys.forEach((k,i)=>{ setTimeout(()=>playSound(k), i*110); });
  }
  function playWinSound(){ setTimeout(()=>{ if(!sndMateEcho('win')) playSound('win'); }, 180); }
  // A puzzle or drill round solved, or an arcade record: not a won game.
  function playSolvedSound(){ setTimeout(()=>{ if(!sndMateEcho('solved')) playSound('solved'); }, 180); }
  // A theme whose won game or solved puzzle plays its checkmate recording (Grand Theft, 2026-12-07): right after your mating
  // move it is already playing, so it is not started again on top of itself (it would echo). Outer Space has a checkmate of its
  // own but no sound for a won game: there the plain one is not laid over the mate either.
  function sndMateEcho(key){
    try{ const skin = (lookPrefs && lookPrefs.skin) || 'felt', src = soundPick(skin, key).src, mate = soundPick(skin, 'checkmate').src;
      return !!src && (src===mate || (skin==='outerspace' && key==='win' && src===SOUND_DATA.win)) && (soundPool.get(mate) || []).some((a)=> !a.paused && !a.ended && a.currentTime < 2.5); }catch(e){ return false; }
  }
  function playLoseSound(){ setTimeout(()=>playSound('lose'), 180); }

  // Even out volume. An upload is measured once, when it comes in: its
  // loudness (the loudest 50 ms of the mono mix, as RMS) against the
  // built-in sound it replaces in that theme, and the difference is kept on
  // the upload as gainDb (-24 to +9 dB), so a file recorded hot or quiet
  // plays at the level of the rest. Uploads saved before this are measured
  // in the background after the first gesture of a visit. Decoding goes
  // through an OfflineAudioContext, which needs no gesture and plays nothing.
  const EVEN_MIN_DB = -24, EVEN_MAX_DB = 9;
  const loudCache = new Map();   // src -> Promise of its loudness in dB (null: unreadable)
  function soundLoudness(src){
    if(!src) return Promise.resolve(null);
    let p = loudCache.get(src);
    if(p) return p;
    p = new Promise((done)=>{
      let settled = false;
      const ok = (buf)=>{ if(!settled){ settled = true; try{ done(loudestWindowDb(buf)); }catch(e){ done(null); } } };
      const bad = ()=>{ if(!settled){ settled = true; done(null); } };
      try{
        const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        const bytes = OAC && clickBytes(src);
        if(!bytes){ bad(); return; }
        const r = new OAC(1, 1, 44100).decodeAudioData(bytes, ok, bad);
        if(r && typeof r.then==='function') r.then(ok, bad);
      }catch(e){ bad(); }
    });
    if(loudCache.size >= 24) loudCache.clear();
    loudCache.set(src, p);
    return p;
  }
  function loudestWindowDb(buf){
    const n = buf.length, ch = buf.numberOfChannels;
    if(!n || !ch) return null;
    const mono = new Float32Array(n);
    for(let c=0;c<ch;c++){ const x = buf.getChannelData(c); for(let i=0;i<n;i++) mono[i] += x[i]/ch; }
    const w = Math.min(n, Math.max(1, Math.round(buf.sampleRate*0.05)));
    let sum = 0, best = 0;
    for(let i=0;i<n;i++){
      sum += mono[i]*mono[i];
      if(i>=w) sum -= mono[i-w]*mono[i-w];
      if(i>=w-1 && sum/w > best) best = sum/w;
    }
    return best > 1e-12 ? 10*Math.log10(best) : null;
  }
  // What an upload is levelled against: the theme's built-in sound for that
  // key, or for a key with none of its own what stands in for it.
  function soundRefSource(skin, key){
    return builtinSoundFor(skin, key)
      || (key==='solved' && builtinSoundFor(skin, 'win'))
      || (key==='puzzleStart' && builtinSoundFor(skin, 'matchStart'))
      || builtinSoundFor(skin, 'move');
  }
  // Resolves once rec.gainDb is set (0 when either side can't be read).
  function measureUpload(skin, key, rec){
    return Promise.all([soundLoudness(rec.data), soundLoudness(soundRefSource(skin, key))]).then(([up, ref])=>{
      const g = up==null || ref==null ? 0 : Math.max(EVEN_MIN_DB, Math.min(EVEN_MAX_DB, ref-up));
      rec.gainDb = Math.round(g*10)/10;
      return rec.gainDb;
    });
  }
  (function levelOldUploads(){
    const GO = ['pointerdown','keydown'];
    function go(){
      GO.forEach(t=> document.removeEventListener(t, go, true));
      setTimeout(()=>{
        const todo = [];
        for(const skin in soundPrefs.bySkin){
          const c = (soundPrefs.bySkin[skin] && soundPrefs.bySkin[skin].custom) || {};
          for(const key in c){ const rec = c[key]; if(rec && rec.data && typeof rec.gainDb!=='number') todo.push([skin, key, rec]); }
        }
        if(!todo.length) return;
        todo.reduce((chain, [skin, key, rec])=> chain.then(()=> measureUpload(skin, key, rec)).catch(()=>{}), Promise.resolve())
          .then(()=> saveSoundPrefs());
      }, 300);
    }
    GO.forEach(t=> document.addEventListener(t, go, { capture:true, passive:true }));
  })();

  // Button clicks: 'press' (a button in Drills 12 and 13: a chip turned on,
  // a tool, a setting) and 'release' (a chip, a picked piece or a toggle
  // turned back off). They fire on every tap, so they
  // can't go through an <audio> element: iOS starts those late, and a click
  // that trails the finger reads as an echo, not a button. They play through
  // Web Audio instead: one shared AudioContext (made and woken inside a user
  // gesture -- the first-gesture unlock below, a tap on the drill, the click
  // itself), each source decoded once into an AudioBuffer cached by its
  // data: URL (so an upload or a theme switch just decodes the new one), and
  // a BufferSource of its own for every tap, so quick taps overlap instead of
  // cutting each other off. No Web Audio, or a file it can't decode: the
  // <audio> path above. The context sleeps after two minutes without a
  // click (a running one keeps the audio hardware awake); a finger or a key
  // going down on the drill wakes it before the click it's about to make.
  // Same on/off switch and volume as every other sound; never throws.
  const CLICK_KEYS = ['press','release'];
  const CLICK_LATE_MS = 150;     // a click this long after its tap is dropped, not played late
  const CLICK_IDLE_MS = 120000;
  let clickCtx = null, clickGain = null, clickNoAudio = false, clickIdleTimer = 0;
  const clickBufs = new Map();   // src -> { buf, failed, wantAt }
  function clickContext(){
    if(clickCtx || clickNoAudio) return clickCtx;
    try{
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC){ clickNoAudio = true; return null; }
      const ctx = new AC();
      const gain = ctx.createGain();
      gain.connect(ctx.destination);
      clickCtx = ctx; clickGain = gain;
    }catch(e){ clickNoAudio = true; clickCtx = null; clickGain = null; }
    return clickCtx;
  }
  // The bytes of a base64 data: URL (every built-in sound and every upload
  // is one), read without fetch(), so there's nothing for a CSP to refuse.
  function clickBytes(src){
    const i = src.indexOf(',');
    if(i<0 || !/^data:[^,]*;base64$/i.test(src.slice(0, i))) return null;
    const bin = atob(src.slice(i+1));
    const bytes = new Uint8Array(bin.length);
    for(let j=0;j<bin.length;j++) bytes[j] = bin.charCodeAt(j);
    return bytes.buffer;
  }
  function clickEntry(src){
    let e = clickBufs.get(src);
    if(e) return e;
    if(clickBufs.size >= 8) clickBufs.clear();     // old uploads, replaced since
    e = { buf:null, failed:false, wantAt:0, wantDb:0 };
    clickBufs.set(src, e);
    let settled = false;
    const settle = (buf)=>{
      if(settled) return;
      settled = true;
      if(buf) e.buf = buf; else e.failed = true;
      const at = e.wantAt, db = e.wantDb;
      e.wantAt = 0;
      // a tap that came in while this was decoding plays now, if still in time
      if(at && performance.now()-at < CLICK_LATE_MS){ if(e.buf) clickStart(e.buf, src, at, db); else playSoundSrc(src, db); }
    };
    try{
      const bytes = clickBytes(src);
      if(!bytes){ settle(null); return e; }
      const p = clickCtx.decodeAudioData(bytes, (b)=> settle(b), ()=> settle(null));
      if(p && typeof p.then==='function') p.then((b)=> settle(b), ()=> settle(null));
    }catch(err){ settle(null); }
    return e;
  }
  // gainDb: an upload's Even out volume trim, all of it (a gain node can
  // boost), through a gain of its own ahead of the shared volume.
  function clickStart(buf, src, at, gainDb){
    try{
      const ctx = clickCtx;
      const go = ()=>{
        try{
          if(!soundPrefs.enabled) return;
          const node = ctx.createBufferSource();
          node.buffer = buf;
          clickGain.gain.value = soundPrefs.volume==null ? 1 : soundPrefs.volume;
          if(gainDb){
            const trim = ctx.createGain();
            trim.gain.value = soundTrim(gainDb, false);
            node.connect(trim);
            trim.connect(clickGain);
          } else node.connect(clickGain);
          node.start(0);
        }catch(e){}
      };
      if(ctx.state==='running'){ go(); return; }
      // Still waking (the resume this same tap asked for): play once it
      // runs, unless by then the click would trail the tap.
      const p = ctx.resume();
      if(p && typeof p.then==='function'){
        p.then(()=>{ if(ctx.state==='running' && performance.now()-at < CLICK_LATE_MS) go(); }, ()=> playSoundSrc(src, gainDb));
      } else go();
    }catch(e){ playSoundSrc(src, gainDb); }
  }
  // Inside a gesture: make the context if need be, get it running, and have
  // the current theme's pair decoded. Cheap once all that's done.
  function wakeClickAudio(){
    try{
      if(!soundPrefs.enabled) return null;
      const ctx = clickContext();
      if(!ctx) return null;
      if(ctx.state!=='running'){ const p = ctx.resume(); if(p && p.catch) p.catch(()=>{}); }
      const skin = (lookPrefs && lookPrefs.skin) || 'felt';
      for(const k of CLICK_KEYS){ const src = soundSourceFor(skin, k); if(src) clickEntry(src); }
      clearTimeout(clickIdleTimer);
      clickIdleTimer = setTimeout(()=>{
        try{ if(clickCtx && clickCtx.state==='running'){ const p = clickCtx.suspend(); if(p && p.catch) p.catch(()=>{}); } }catch(e){}
      }, CLICK_IDLE_MS);
      return ctx;
    }catch(e){ return null; }
  }
  function playClick(key){
    try{
      if(!soundPrefs.enabled) return;
      const skin = (lookPrefs && lookPrefs.skin) || 'felt';
      const pick = soundPick(skin, key), src = pick.src, db = pick.gainDb;
      if(!src) return;
      if(!wakeClickAudio()){ playSoundSrc(src, db); return; }
      const at = performance.now(), e = clickEntry(src);
      if(e.buf) clickStart(e.buf, src, at, db);
      else if(e.failed) playSoundSrc(src, db);
      else { e.wantAt = at; e.wantDb = db; }   // still decoding: plays the moment it's done
    }catch(err){}
  }

  // iOS Safari only allows audio playback that starts synchronously inside
  // a real user-gesture handler; a setTimeout-deferred call like
  // playWinSound's above falls outside that window and gets silently
  // blocked (no error -- the .catch() above swallows it, so it just never
  // makes a sound). Playing one real clip, muted, synchronously on the
  // very first tap/click/key of the session satisfies that gesture
  // requirement once, which unlocks every later deferred play() for the
  // rest of the session on iOS.
  (function unlockAudioForIOS(){
    let unlocked = false;
    function unlock(){
      if(unlocked) return;
      unlocked = true;
      try{
        // From the pool, so this same unlocked, already-loaded element is
        // the one the first real move sound plays through.
        const a = pooledAudio(SOUND_DATA.move);
        a.volume = 0;
        a.muted = true;     // iOS ignores volume on media elements; muted it honours
        a.play().then(()=>{ a.pause(); a.currentTime = 0; }).catch(()=>{});
      }catch(e){}
    }
    document.addEventListener('pointerdown', unlock, { once:true, passive:true });
    document.addEventListener('keydown', unlock, { once:true });
    // The Web Audio context the button clicks play through (see playClick)
    // wants a gesture every browser counts as one -- a touch's pointerdown
    // isn't, in Chrome, and iOS goes by the touchend -- so it asks on each
    // of these until the context has run once.
    const CLICK_UNLOCK = ['pointerdown','pointerup','touchend','click','keydown'];
    function unlockClicks(){
      const ctx = wakeClickAudio();
      if(clickNoAudio || (ctx && ctx.state==='running'))
        CLICK_UNLOCK.forEach(t=> document.removeEventListener(t, unlockClicks, true));
    }
    CLICK_UNLOCK.forEach(t=> document.addEventListener(t, unlockClicks, { capture:true, passive:true }));
  })();

