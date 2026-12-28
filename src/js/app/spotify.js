  /* ================= SPOTIFY "now playing" =================
     Authorization Code + PKCE -- the only OAuth flow that works from a
     static page with no backend to hold a client secret. The Client ID
     itself isn't secret (that's the point of PKCE); the access/refresh
     tokens are, and live in localStorage only, same as the Lichess token.
     Needs a real https origin: crypto.subtle (for the PKCE challenge) only
     works in a secure context, so this can't run from a local file even
     though plain fetch-based features (Puzzles, Online) can. */

  const SPOTIFY_CLIENT_ID_KEY = 'wavyChessPrepSpotifyClientId';
  const SPOTIFY_TOKEN_KEY = 'wavyChessPrepSpotifyToken';
  const SPOTIFY_VERIFIER_KEY = 'wavyChessPrepSpotifyVerifier';
  const SPOTIFY_SCOPES = 'user-read-currently-playing user-read-playback-state user-library-read user-library-modify user-modify-playback-state playlist-read-private playlist-read-collaborative';
  const SPOTIFY_REDIRECT_URI = window.location.origin + window.location.pathname;

  function getSpotifyClientId(){ try{ return localStorage.getItem(SPOTIFY_CLIENT_ID_KEY) || ''; }catch(e){ return ''; } }
  function setSpotifyClientId(id){ try{ localStorage.setItem(SPOTIFY_CLIENT_ID_KEY, id); }catch(e){} }
  function getSpotifyTokens(){ try{ return JSON.parse(localStorage.getItem(SPOTIFY_TOKEN_KEY) || 'null'); }catch(e){ return null; } }
  function setSpotifyTokens(t){ try{ localStorage.setItem(SPOTIFY_TOKEN_KEY, JSON.stringify(t)); }catch(e){} }
  function clearSpotifyTokens(){ try{ localStorage.removeItem(SPOTIFY_TOKEN_KEY); }catch(e){} }

  function spotifyRandomString(len){
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    let out = '';
    for(let i=0;i<len;i++) out += chars[arr[i] % chars.length];
    return out;
  }
  function spotifyBase64Url(buffer){
    let str = '';
    const bytes = new Uint8Array(buffer);
    for(let i=0;i<bytes.length;i++) str += String.fromCharCode(bytes[i]);
    return btoa(str).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  async function spotifyChallenge(verifier){
    const data = new TextEncoder().encode(verifier);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return spotifyBase64Url(digest);
  }

  async function startSpotifyLogin(){
    const clientId = getSpotifyClientId();
    if(!clientId){
      spotifyConnectError = 'Paste and save your Client ID first.';
      refreshSpotifySettingsStatus();
      return;
    }
    spotifyConnectError = null;
    const verifier = spotifyRandomString(64);
    try{ sessionStorage.setItem(SPOTIFY_VERIFIER_KEY, verifier); }catch(e){}
    const challenge = await spotifyChallenge(verifier);
    const params = new URLSearchParams({
      client_id: clientId, response_type: 'code', redirect_uri: SPOTIFY_REDIRECT_URI,
      scope: SPOTIFY_SCOPES, code_challenge_method: 'S256', code_challenge: challenge
    });
    window.location.href = 'https://accounts.spotify.com/authorize?' + params.toString();
  }

  async function handleSpotifyRedirect(){
    const params = new URLSearchParams(window.location.search);
    // Spotify sends this back instead of `code` when the user declines on
    // its own consent screen, or when it rejects the request outright
    // (most commonly: the redirect_uri this app sent doesn't exactly match
    // one registered in the Spotify app's own dashboard settings -- an
    // easy mismatch to introduce, e.g. a trailing slash either side).
    const oauthError = params.get('error');
    const code = params.get('code');
    if(!oauthError && !code) return;
    history.replaceState({}, '', window.location.pathname);
    if(oauthError){
      spotifyConnectError = oauthError==='access_denied'
        ? 'Sign-in was cancelled.'
        : 'Spotify rejected the request (' + oauthError + '). Check the Redirect URI below matches your Spotify app\u2019s settings exactly.';
      return;
    }
    let verifier = null;
    try{ verifier = sessionStorage.getItem(SPOTIFY_VERIFIER_KEY); sessionStorage.removeItem(SPOTIFY_VERIFIER_KEY); }catch(e){}
    const clientId = getSpotifyClientId();
    if(!verifier){
      spotifyConnectError = 'Sign-in session was lost \u2014 try Connect again without closing the tab midway.';
      return;
    }
    if(!clientId){
      spotifyConnectError = 'Client ID went missing \u2014 paste and save it again, then Connect.';
      return;
    }
    const body = new URLSearchParams({
      grant_type: 'authorization_code', code, redirect_uri: SPOTIFY_REDIRECT_URI,
      client_id: clientId, code_verifier: verifier
    });
    try{
      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body
      });
      if(!res.ok){
        let detail = '';
        try{ const errBody = await res.json(); if(errBody && errBody.error_description) detail = errBody.error_description; }catch(e){}
        spotifyConnectError = 'Spotify sign-in failed' + (detail ? ': '+detail : ' (HTTP '+res.status+')') + '. Double-check the Client ID and Redirect URI below.';
        return;
      }
      const data = await res.json();
      setSpotifyTokens({ access_token: data.access_token, refresh_token: data.refresh_token, expires_at: Date.now() + data.expires_in*1000 });
      spotifyConnectError = null;
    }catch(e){
      spotifyConnectError = 'Couldn\u2019t reach Spotify to finish signing in \u2014 try again.';
    }
  }

  // Every control tap, favorite toggle, poll tick, and playlist fetch calls
  // getValidSpotifyToken() independently -- fine almost all the time, but
  // if several of those land within the same "token is about to expire"
  // window, each one used to fire its OWN refreshSpotifyToken() call.
  // Spotify's refresh tokens rotate on every use (a new refresh_token comes
  // back with each refresh, and the old one stops working) -- so of several
  // concurrent refresh calls all reading the SAME not-yet-rotated
  // refresh_token, only the first one Spotify sees actually succeeds; every
  // other one gets back a 400 invalid_grant for a refresh_token that's now
  // stale. That 400 branch below calls clearSpotifyTokens() -- which wiped
  // out the perfectly good NEW tokens the first call had just saved,
  // moments earlier, disconnecting a connection that was never actually
  // broken. This is very plausibly what "the player randomly loses its
  // head after enough button presses" and "Liked Songs suddenly comes back
  // empty" both were: more taps in a short window meant more concurrent
  // getValidSpotifyToken() calls, meaning a higher chance of landing
  // several of them inside that same expiry window at once. Fixed by
  // sharing one in-flight refresh promise across every caller -- however
  // many places ask for a token at once, only one real network call to
  // Spotify's token endpoint happens, and everyone awaits that same result
  // instead of racing each other for it.
  let spotifyRefreshInFlight = null;
  async function refreshSpotifyToken(){
    if(spotifyRefreshInFlight) return spotifyRefreshInFlight;
    spotifyRefreshInFlight = (async ()=>{
      const t = getSpotifyTokens();
      const clientId = getSpotifyClientId();
      if(!t || !t.refresh_token || !clientId) return null;
      const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: clientId });
      try{
        const res = await fetch('https://accounts.spotify.com/api/token', {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body
        });
        if(!res.ok){ if(res.status===400) clearSpotifyTokens(); return null; }
        const data = await res.json();
        const updated = { access_token: data.access_token, refresh_token: data.refresh_token || t.refresh_token, expires_at: Date.now() + data.expires_in*1000 };
        setSpotifyTokens(updated);
        return updated;
      }catch(e){ return null; }
    })();
    try{ return await spotifyRefreshInFlight; }
    finally{ spotifyRefreshInFlight = null; }
  }

  async function getValidSpotifyToken(){
    let t = getSpotifyTokens();
    if(!t) return null;
    if(Date.now() > t.expires_at - 15000) t = await refreshSpotifyToken();
    return t ? t.access_token : null;
  }

  // Every failure branch below used to just `return` -- clicking Connect
  // with no Client ID saved, Spotify sending back an access_denied/other
  // error, a lost session-storage verifier, or a rejected token exchange
  // (most commonly a Client ID that doesn't match, or a redirect URI that
  // doesn't exactly match what's registered in the Spotify app's own
  // settings) all looked identical to the user: nothing happens, no
  // indication why, reading exactly like "Spotify won't connect" with
  // zero information to act on. This one variable plus the status-line
  // rendering below is what turns each of those into an actual message.
  let spotifyConnectError = null;
  // "Client ID saved, but not connected yet" is a real, valid, PERSISTENT
  // state, not just a transient toast -- it was originally built as a
  // 3-second flash that reverted to a bare "Not connected" afterward, and
  // a user landed on exactly the wrong read of that revert: since the
  // Client ID genuinely was saved (confirmed live: it's sitting in
  // localStorage the whole time), watching the confirmation disappear
  // back into "Not connected" looks identical to the save having failed
  // or been undone, even though nothing was actually wrong. Computing the
  // status from the real saved Client ID on every refresh, instead of a
  // timeout guessing how long the confirmation should stay up, means it's
  // always correct regardless of how long the user leaves Settings open.
  function refreshSpotifySettingsStatus(){
    const statusEl = document.getElementById('spotify-status');
    const connected = !!getSpotifyTokens();
    if(connected){
      statusEl.textContent = 'Connected';
      statusEl.classList.add('connected');
      statusEl.classList.remove('error');
    } else if(spotifyConnectError){
      statusEl.textContent = spotifyConnectError;
      statusEl.classList.add('error');
      statusEl.classList.remove('connected');
    } else if(getSpotifyClientId()){
      statusEl.textContent = 'Client ID saved \u2014 click Connect Spotify';
      statusEl.classList.remove('connected','error');
    } else {
      statusEl.textContent = 'Not connected';
      statusEl.classList.remove('connected','error');
    }
    document.getElementById('spotify-redirect-uri').textContent = SPOTIFY_REDIRECT_URI;
  }
  refreshSpotifySettingsStatus();
  document.getElementById('spotify-save-client-id').addEventListener('click', ()=>{
    const input = document.getElementById('spotify-client-id-input');
    const val = input.value.trim();
    if(!val) return;
    setSpotifyClientId(val);
    // Read it straight back rather than trusting that setItem worked --
    // this is the one thing that can tell "the write actually landed"
    // apart from "the browser is silently refusing to store anything for
    // this site at all" (private-browsing storage limits, an explicit
    // cookie/site-data block, etc.), which otherwise looks identical to a
    // successful save right up until the moment something later depends
    // on the value still being there and it isn't.
    if(getSpotifyClientId() !== val){
      spotifyConnectError = 'Could not save \u2014 this browser may be blocking local storage for this site (check privacy/cookie settings, or try leaving private/incognito mode).';
      refreshSpotifySettingsStatus();
      return;
    }
    input.value = '';
    spotifyConnectError = null;
    refreshSpotifySettingsStatus();
  });
  document.getElementById('spotify-connect').addEventListener('click', startSpotifyLogin);
  document.getElementById('spotify-disconnect').addEventListener('click', ()=>{
    clearSpotifyTokens();
    spotifyConnectError = null;
    refreshSpotifySettingsStatus();
    renderSpotifyWidget(null);
  });

  // A single global widget now (#spotify-widget, outside .wrap so it's
  // never tied to one view) rather than one embedded per view that wants
  // one -- this array used to loop over ['pz','ol'] card instances; every
  // function below stays unchanged, they were already prefix-generic.
  const SPOTIFY_CARD_PREFIXES = ['gl'];

  // Minimize state and a manually-dragged position both persist across
  // reloads, same idea as every other saved preference in this file --
  // localStorage, read once at startup, written on every change.
  const SPOTIFY_WIDGET_PREFS_KEY = 'wavyChessPrepSpotifyWidgetPrefs';
  function getSpotifyWidgetPrefs(){
    try{ return JSON.parse(localStorage.getItem(SPOTIFY_WIDGET_PREFS_KEY) || 'null') || {}; }
    catch(e){ return {}; }
  }
  function saveSpotifyWidgetPrefs(prefs){
    try{ localStorage.setItem(SPOTIFY_WIDGET_PREFS_KEY, JSON.stringify(prefs)); }catch(e){}
  }
  (function wireSpotifyWidgetChrome(){
    const widget = document.getElementById('spotify-widget');
    const minToggle = document.getElementById('spotify-min-toggle');
    const prefs = getSpotifyWidgetPrefs();
    if(prefs.minimized){
      widget.classList.add('minimized');
      minToggle.innerHTML = '&#9633;'; minToggle.title = 'Restore';
    }
    if(prefs.x!=null && prefs.y!=null){
      widget.style.left = prefs.x+'px';
      widget.style.top = prefs.y+'px';
      widget.style.bottom = 'auto';
      widget.style.transform = 'none';
    }

    minToggle.addEventListener('click', (e)=>{
      e.stopPropagation();
      const minimized = widget.classList.toggle('minimized');
      const p = getSpotifyWidgetPrefs();
      p.minimized = minimized;
      saveSpotifyWidgetPrefs(p);
      minToggle.innerHTML = minimized ? '&#9633;' : '&#8722;';
      minToggle.title = minimized ? 'Restore' : 'Minimize';
      spotifyReserveWidgetSpace();
    });

    // Drag anywhere on the card except its own buttons. A real drag (past
    // a small slop, so a plain click on the art still reaches other
    // handlers untouched) switches the widget from the centered
    // bottom:16px default to an explicit left/top this owns from here on,
    // and once that's happened even once, spotifyReserveWidgetSpace stops
    // padding the page for it -- the user just told it exactly where they
    // want it out of the way, on their own terms.
    let drag = null;
    widget.addEventListener('pointerdown', (e)=>{
      // Excluding just <button> elements wasn't enough -- the playlist
      // panel's rows are plain clickable <div>s, not buttons, so every
      // click inside it (browsing playlists, picking a track) was ALSO
      // starting a drag and capturing the pointer immediately (see the
      // capture call below). Per the Pointer Events spec, a captured
      // pointer redirects the synthesized click too, not just move/up --
      // so the row's own click listener silently never ran at all, read
      // as "clicking a song does nothing." Worse, if the click happened to
      // include even a few px of movement (entirely plausible while
      // scrolling a long playlist), it registered as a real drag of the
      // WHOLE WIDGET, potentially flinging it off-screen -- "the player
      // disappears" was this, not a separate bug. The drag surface is
      // meant to be the now-playing card itself, never the playlist
      // browser underneath it.
      if(e.button!==0 || e.target.closest('button') || e.target.closest('.spotify-playlist-panel') || e.target.closest('.spotify-progress')) return;
      const rect = widget.getBoundingClientRect();
      drag = { startX:e.clientX, startY:e.clientY, origLeft:rect.left, origTop:rect.top, moved:false, pointerId:e.pointerId };
      // Capture right away, not once slop is exceeded -- without it, the
      // very pointermove that would have crossed the slop threshold is
      // routed to whatever element the pointer physically sits over by
      // then (a drill card several hundred px away, mid-drag), not to
      // this widget, since capture is what keeps every subsequent event
      // targeted here regardless of where the pointer travels on screen.
      try{ widget.setPointerCapture(e.pointerId); }catch(err){}
    });
    widget.addEventListener('pointermove', (e)=>{
      if(!drag) return;
      const dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
      if(!drag.moved){
        if(Math.abs(dx)+Math.abs(dy) < 4) return;
        drag.moved = true;
        widget.classList.add('dragging');
      }
      const w = widget.offsetWidth, h = widget.offsetHeight;
      const left = Math.max(4, Math.min(window.innerWidth - w - 4, drag.origLeft + dx));
      const top = Math.max(4, Math.min(window.innerHeight - h - 4, drag.origTop + dy));
      widget.style.left = left+'px';
      widget.style.top = top+'px';
      widget.style.bottom = 'auto';
      widget.style.transform = 'none';
    });
    function endDrag(){
      if(!drag) return;
      widget.classList.remove('dragging');
      if(drag.moved){
        const rect = widget.getBoundingClientRect();
        const p = getSpotifyWidgetPrefs();
        p.x = rect.left; p.y = rect.top;
        saveSpotifyWidgetPrefs(p);
        spotifyReserveWidgetSpace();
      }
      drag = null;
    }
    widget.addEventListener('pointerup', endDrag);
    widget.addEventListener('pointercancel', endDrag);
  })();

  let spotifyCurrentTrackId = null;
  // Spotify track relinking: when the currently-playing track isn't
  // available in the user's market under its original id, the API
  // transparently substitutes a playable alternative and reports ITS id as
  // item.id, while item.linked_from.id carries the original track's id --
  // the one actually referenced by "Your Library" (confirmed against
  // Spotify's own track-relinking docs, which explicitly say library
  // operations must use linked_from.id, not the substitute's id). Library
  // reads/writes (favorite check, favorite toggle) use this; everything
  // about what's actually playing (art, name, progress, track-change
  // detection) keeps using spotifyCurrentTrackId as before.
  let spotifyCurrentLibraryId = null;
  let spotifyCurrentTrackFav = false;
  // Whether spotifyCurrentTrackFav actually reflects a confirmed answer from
  // /me/tracks/contains, vs. just the "false" it's reset to whenever the
  // track changes. Until confirmed, the heart shows a dim "unknown" state
  // and clicks are ignored -- otherwise a slow/failed lookup on a track
  // that's genuinely already favorited would flash an empty heart the user
  // could mistake for the real state.
  let spotifyFavConfirmed = false;
  // Distinguishes "still checking" from "gave up after 3 retries" -- both
  // used to show the identical dim heart with the identical "Checking
  // favorite status..." tooltip forever, which reads as a stuck spinner
  // rather than the actual failure it is (most likely a token missing the
  // user-library-read scope). Reset alongside the other two whenever a new
  // track starts checking.
  let spotifyFavCheckFailed = false;

  function updateFavButtons(){
    for(const p of SPOTIFY_CARD_PREFIXES){
      const favBtn = document.getElementById(p+'-spotify-fav');
      if(!favBtn) continue;
      favBtn.disabled = !spotifyFavConfirmed;
      favBtn.classList.toggle('is-fav', spotifyFavConfirmed && spotifyCurrentTrackFav);
      favBtn.classList.toggle('is-unknown', !spotifyFavConfirmed);
      favBtn.innerHTML = (spotifyFavConfirmed && spotifyCurrentTrackFav) ? '&#9829;' : '&#9825;';
      favBtn.title = spotifyFavConfirmed ? 'Favorite'
        : spotifyFavCheckFailed ? 'Couldn\u2019t check \u2014 reconnect Spotify if your token is missing the library scope'
        : 'Checking favorite status\u2026';
    }
  }

  // Tracked separately from the render loop so the scrub handler (wired
  // once, not re-created on every poll) always has the current track's
  // length to convert a click/drag position into a seek target.
  let spotifyCurrentDurationMs = 0;
  let spotifyScrubbing = false;
  let spotifyIsPlaying = false;
  // The single play/pause toggle button needs SOME track info to keep
  // showing while paused -- Spotify's own currently-playing endpoint has
  // been observed to stop returning anything at all (204, no item) once
  // paused for a session started from an explicit track list rather than
  // a real playlist/album context (exactly how Liked Songs plays here).
  // Remembering the last real item lets a manual pause stay visually
  // "paused on this track" instead of the whole widget vanishing.
  let spotifyLastKnownItem = null;
  let spotifyLastKnownProgressMs = 0;
  // Set the moment the user presses pause here, cleared the moment real
  // data confirms playback again (a resume, or someone changing the track
  // from another device) -- while true, an empty poll result is read as
  // "still paused" rather than "nothing playing at all."
  let spotifyJustPaused = false;
  function updatePlayPauseButton(){
    for(const p of SPOTIFY_CARD_PREFIXES){
      const btn = document.getElementById(p+'-spotify-playpause');
      if(!btn) continue;
      btn.innerHTML = spotifyIsPlaying ? '&#9208;' : '&#9654;';
      btn.title = spotifyIsPlaying ? 'Pause' : 'Play';
      btn.setAttribute('aria-label', btn.title);
    }
  }
  function renderSpotifyWidget(data){
    const has = !!(data && data.item);
    if(has){
      spotifyLastKnownItem = data.item;
      spotifyLastKnownProgressMs = data.progress_ms || 0;
    }
    spotifyCurrentDurationMs = has ? (data.item.duration_ms || 0) : 0;
    spotifyIsPlaying = has ? data.is_playing !== false : false;
    updatePlayPauseButton();
    for(const p of SPOTIFY_CARD_PREFIXES){
      const card = document.getElementById(p+'-spotify-card');
      if(!card) continue;
      card.style.display = has ? 'flex' : 'none';
      if(!has) continue;
      const art = (data.item.album && data.item.album.images && data.item.album.images.length)
        ? data.item.album.images[data.item.album.images.length-1].url : '';
      document.getElementById(p+'-spotify-art').src = art;
      document.getElementById(p+'-spotify-track').textContent = data.item.name;
      document.getElementById(p+'-spotify-artist').textContent = (data.item.artists||[]).map(a=>a.name).join(', ');
      // A live scrub drag owns the fill's width until release -- an
      // in-flight poll landing mid-drag shouldn't yank it back to the
      // pre-seek position out from under the user's finger.
      if(!spotifyScrubbing){
        const pct = data.item.duration_ms ? Math.min(100, 100*data.progress_ms/data.item.duration_ms) : 0;
        document.getElementById(p+'-spotify-progress-fill').style.width = pct+'%';
      }
    }
    updateFavButtons();
    spotifyReserveWidgetSpace();
  }

  // The widget is position:fixed (floats above the page, doesn't scroll
  // with it -- stays put on screen through scrolling, same as the
  // friends/activity widgets) so nothing pushes page content out of its
  // way on its own -- this reserves that room explicitly via a body
  // padding-bottom. Uses window.innerHeight minus the widget's own
  // getBoundingClientRect().top (distance from its top edge down to the
  // bottom of the viewport) rather than offsetHeight alone, which forgets
  // its CSS bottom:16px inset and would under-reserve by that much.
  // Reads the card's own current display rather than trusting a passed-in
  // flag, so every call site can just say "something about my size might
  // have changed" without also having to track whether a track is still
  // playing by the time a deferred call (a timeout, a rAF) actually runs.
  // That re-check has to happen INSIDE the rAF callback, not before it's
  // scheduled -- calls can queue up in quick succession (e.g. a poll
  // finding playback stopped right as a note's 4s auto-hide timer also
  // fires), and reading "showing?" only at schedule time let an earlier,
  // now-stale "yes, still showing" callback win the race and reapply a
  // padding the page no longer needed, for up to one poll cycle (~5s)
  // until the next call happened to correct it.
  function spotifyReserveWidgetSpace(){
    requestAnimationFrame(()=>{
      const root = document.documentElement;
      const card = document.getElementById('gl-spotify-card');
      const widget = document.getElementById('spotify-widget');
      if(document.body.classList.contains('ol-full-on')) return;      // hidden there: it has no top to measure (olFullPaint asks again after)
      // A widget the user has dragged to their own spot, or minimized, is
      // no longer at the default bottom-center this offset exists to clear
      // -- trust their own placement instead of still padding the page for
      // where the widget *used* to always be.
      const customized = widget && (widget.style.left || widget.classList.contains('minimized'));
      const showing = card && widget && card.style.display!=='none' && !customized;
      root.style.setProperty('--spotify-offset', showing ? (window.innerHeight - widget.getBoundingClientRect().top + 16) + 'px' : '0px');
    });
  }

  // fetch() never throws on a non-2xx response -- a 401 (bad/expired token)
  // or 403 (token valid but missing a scope this app added after the user
  // first connected -- playback control and playlist browsing both shipped
  // after the original read-only version) "succeeds" as far as JS is
  // concerned. Every call site below checks for this explicitly and, when
  // it happens, disconnects and resets the widget to "Not connected"
  // instead of quietly doing nothing -- that's the one visible signal that
  // tells the user to hit Disconnect/Connect again to pick up new scopes.
  function spotifyHandleAuthFailure(status){
    if(status===401 || status===403){
      clearSpotifyTokens();
      refreshSpotifySettingsStatus();
      renderSpotifyWidget(null);
      return true;
    }
    return false;
  }

  // Deliberately does NOT call spotifyHandleAuthFailure on a bad status --
  // that disconnects the whole account and hides the entire widget, and
  // this is the one Spotify call that's just a heart icon. The real bug
  // this guarded against: a token missing only the narrower
  // user-library-read scope (plausible for anyone who connected before
  // that scope existed, or any other account-specific reason this one
  // endpoint 401s/403s while every other call keeps succeeding) tore down
  // the entire connection the instant a new track started playing --
  // reading exactly as "the player shows up for a second then disappears"
  // once from the outside, since the primary currently-playing poll had
  // *just* successfully populated it a moment earlier. If the token is
  // truly invalid, the next currently-playing poll (pollSpotifyNowPlaying,
  // 5s later) already catches that on its own -- this function doesn't
  // need to duplicate that, only to leave the heart honestly unconfirmed.
  // GET /me/tracks/contains (bare track ids) is deprecated -- Spotify's
  // February 2026 migration replaced every per-type "contains" endpoint
  // (tracks, albums, episodes, shows, ...) with one generic
  // GET /me/library/contains that takes full Spotify URIs
  // (spotify:track:{id}) instead of bare ids, and Development Mode apps
  // (which this is -- a personal, never-extended-quota Spotify app, like
  // virtually every hobbyist integration) were moved onto the new
  // restrictions by March 9, 2026, per Spotify's own migration guide.
  // The deprecated endpoint kept returning 200 with no error at all -- just
  // a wrong answer -- which is exactly why this bug read as "the heart
  // looks normal, just never matches what's really saved" rather than any
  // kind of visible failure: nothing here was ever positioned to catch a
  // silently-stale endpoint the way the auth-failure/scope-failure paths
  // catch an explicit 401/403. Same required scope (user-library-read),
  // so existing connected users don't need to reconnect for this fix.
  async function checkSpotifyFavorite(token, playingId, libraryId, attempt){
    attempt = attempt || 0;
    try{
      const res = await fetch('https://api.spotify.com/v1/me/library/contains?uris='+encodeURIComponent('spotify:track:'+libraryId), {
        headers: { Authorization: 'Bearer '+token }
      });
      if(playingId !== spotifyCurrentTrackId) return;  // track moved on while this was in flight
      if(!res.ok) throw new Error('bad status');
      const arr = await res.json();
      spotifyCurrentTrackFav = !!arr[0];
      spotifyFavConfirmed = true;
      spotifyFavCheckFailed = false;
      updateFavButtons();
    }catch(e){
      if(playingId !== spotifyCurrentTrackId) return;
      if(attempt < 3){
        setTimeout(()=>{
          if(playingId === spotifyCurrentTrackId) checkSpotifyFavorite(token, playingId, libraryId, attempt+1);
        }, 1000 * (attempt+1));
      } else {
        // Past the retry budget: leave spotifyFavConfirmed false rather
        // than guessing -- the heart stays dim/disabled instead of
        // asserting a state that might be wrong -- but flag that this is a
        // genuine give-up, not still-in-progress, so updateFavButtons can
        // say so instead of showing "Checking..." forever.
        spotifyFavCheckFailed = true;
        updateFavButtons();
      }
    }
  }

  async function toggleSpotifyFavorite(){
    if(!spotifyFavConfirmed) return;
    const token = await getValidSpotifyToken();
    if(!token || !spotifyCurrentLibraryId) return;
    const wasFav = spotifyCurrentTrackFav;
    try{
      // PUT/DELETE /me/tracks (bare ids) are the same deprecated pair
      // checkSpotifyFavorite's comment above describes -- migrated to the
      // generic PUT/DELETE /me/library (full spotify:track:{id} URIs),
      // same user-library-modify scope as before.
      const res = await fetch('https://api.spotify.com/v1/me/library?uris='+encodeURIComponent('spotify:track:'+spotifyCurrentLibraryId), {
        method: wasFav ? 'DELETE' : 'PUT',
        headers: { Authorization: 'Bearer '+token }
      });
      // Same reasoning as checkSpotifyFavorite just above: a scope this one
      // endpoint needs (user-library-modify) failing shouldn't disconnect
      // the whole account either. But it used to just `if(!res.ok) return;`
      // with no message at all -- clicking the heart and having it fail
      // for a missing scope or any other reason looked identical to it
      // being unresponsive/broken, the same silent-failure shape this file
      // has already found and fixed at several other Spotify call sites
      // this session. spotifyReportFavoriteFailure (NOT the plain
      // spotifyReportFailure other actions use, which would reintroduce the
      // exact disconnect-on-scope-failure bug just fixed for this same
      // endpoint family) gives it a real message instead of nothing,
      // without also tearing down a connection that's otherwise fine.
      if(await spotifyReportFavoriteFailure(res)) return;
      spotifyCurrentTrackFav = !wasFav;
      updateFavButtons();
    }catch(e){ spotifyShowNote('Couldn\u2019t reach Spotify \u2014 try again.'); }
  }
  for(const p of SPOTIFY_CARD_PREFIXES){
    const favBtn = document.getElementById(p+'-spotify-fav');
    if(favBtn) favBtn.addEventListener('click', toggleSpotifyFavorite);
  }

  // Playback control -- needs Spotify Premium and an active device on the
  // account (Spotify's own restriction, not this app's); a device/Premium
  // failure is a 403 that looks identical to a scope failure, so it also
  // disconnects here rather than pretending to succeed. That's an
  // acceptable trade: worst case a Premium-less user sees "Not connected"
  // and has to reconnect (a two-click fix), versus the alternative of the
  // button silently doing nothing forever with zero signal either way.
  let spotifyNoteTimers = {};
  function spotifyShowNote(msg){
    for(const p of SPOTIFY_CARD_PREFIXES){
      const note = document.getElementById(p+'-spotify-note');
      if(!note) continue;
      note.textContent = msg;
      note.style.display = '';
      clearTimeout(spotifyNoteTimers[p]);
      spotifyNoteTimers[p] = setTimeout(()=>{
        note.style.display = 'none';
        spotifyReserveWidgetSpace();
      }, 4000);
    }
    spotifyReserveWidgetSpace();
  }
  // For the two favorite endpoints specifically (a narrower scope,
  // user-library-read/-modify, than the rest of this integration needs) --
  // deliberately does NOT call spotifyHandleAuthFailure the way
  // spotifyReportFailure below does, for the same reason checkSpotifyFavorite
  // doesn't: a 401/403 here shouldn't disconnect the whole account and hide
  // a widget that's otherwise working fine, it should just say so. Used to
  // fall through silently (`if(!res.ok) return;`, no message at all) --
  // clicking the heart and having it fail looked identical to it doing
  // nothing, the same silent-failure shape found and fixed at every other
  // Spotify call site this session.
  async function spotifyReportFavoriteFailure(res){
    if(res.ok) return false;
    let msg = 'Couldn\u2019t update favorite \u2014 try again.';
    try{
      const body = await res.json();
      if(body && body.error && body.error.message) msg = body.error.message;
    }catch(e){}
    spotifyShowNote(msg);
    return true;
  }
  // 401/403 mean "reconnect" and are handled above by spotifyHandleAuthFailure.
  // Everything else non-2xx -- most commonly a 404 NO_ACTIVE_DEVICE, since
  // the Spotify Web API can only direct playback to a device that's already
  // open somewhere (phone, desktop, spotify.com) -- previously fell through
  // both checks and did nothing visible at all: the button just appeared to
  // not work. Returns true if it handled (and should stop) the caller.
  async function spotifyReportFailure(res){
    if(spotifyHandleAuthFailure(res.status)) return true;
    if(!res.ok){
      let msg = 'Playback failed \u2014 try again.';
      try{
        const body = await res.json();
        if(body && body.error && body.error.reason==='NO_ACTIVE_DEVICE') msg = 'Open Spotify on a device first, then try again.';
        else if(body && body.error && body.error.message) msg = body.error.message;
      }catch(e){}
      spotifyShowNote(msg);
      return true;
    }
    return false;
  }
  async function spotifyPlaybackAction(action){
    const token = await getValidSpotifyToken();
    if(!token) return;
    try{
      let res;
      if(action==='previous'){
        res = await fetch('https://api.spotify.com/v1/me/player/previous', {
          method:'POST', headers:{ Authorization:'Bearer '+token }
        });
      } else if(action==='next'){
        res = await fetch('https://api.spotify.com/v1/me/player/next', {
          method:'POST', headers:{ Authorization:'Bearer '+token }
        });
      } else if(action==='play'){
        res = await fetch('https://api.spotify.com/v1/me/player/play', {
          method:'PUT', headers:{ Authorization:'Bearer '+token }
        });
      } else if(action==='pause'){
        res = await fetch('https://api.spotify.com/v1/me/player/pause', {
          method:'PUT', headers:{ Authorization:'Bearer '+token }
        });
      }
      if(res && await spotifyReportFailure(res)) return;
      if(action==='pause'){
        // Optimistic, and deliberately doesn't lean on the usual
        // poll-and-render round trip: see renderSpotifyEmpty's comment --
        // some sessions stop reporting anything via currently-playing the
        // moment they're paused, so waiting on a poll to reflect "paused"
        // could instead render as "nothing playing" and hide the widget.
        spotifyJustPaused = true;
        spotifyIsPlaying = false;
        updatePlayPauseButton();
      } else if(action==='play'){
        spotifyJustPaused = false;
        spotifyIsPlaying = true;
        updatePlayPauseButton();
      }
      pollSpotifyAfterAction();
    }catch(e){ spotifyShowNote('Couldn\u2019t reach Spotify \u2014 try again.'); }
  }
  function spotifyTogglePlayPause(){
    spotifyPlaybackAction(spotifyIsPlaying ? 'pause' : 'play');
  }
  for(const p of SPOTIFY_CARD_PREFIXES){
    const prevBtn = document.getElementById(p+'-spotify-prev');
    const playPauseBtn = document.getElementById(p+'-spotify-playpause');
    const nextBtn = document.getElementById(p+'-spotify-next');
    if(prevBtn) prevBtn.addEventListener('click', ()=> spotifyPlaybackAction('previous'));
    if(playPauseBtn) playPauseBtn.addEventListener('click', spotifyTogglePlayPause);
    if(nextBtn) nextBtn.addEventListener('click', ()=> spotifyPlaybackAction('next'));
  }

  function escapeHtml(s){
    return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  async function spotifyPlayContext(contextUri, trackUri){
    const token = await getValidSpotifyToken();
    if(!token) return;
    const body = { context_uri: contextUri };
    if(trackUri) body.offset = { uri: trackUri };
    try{
      const res = await fetch('https://api.spotify.com/v1/me/player/play', {
        method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
        body: JSON.stringify(body)
      });
      if(await spotifyReportFailure(res)) return;
      pollSpotifyAfterAction();
    }catch(e){ spotifyShowNote('Couldn\u2019t reach Spotify \u2014 try again.'); }
  }

  // "Liked Songs" has no context_uri Spotify's Play endpoint will accept --
  // it isn't a real playlist/album/artist object, just the user's saved-
  // tracks library -- so playing it means sending the actual track URIs
  // instead of a context. Per Spotify's own docs, `offset` is documented
  // as "only available when context_uri corresponds to an album or
  // playlist object," so starting at a specific clicked track can't use
  // offset here either -- the caller instead passes the URI list already
  // sliced to start at the right song.
  async function spotifyPlayUris(uris){
    if(!uris.length) return;
    const token = await getValidSpotifyToken();
    if(!token) return;
    try{
      const res = await fetch('https://api.spotify.com/v1/me/player/play', {
        method:'PUT', headers:{ Authorization:'Bearer '+token, 'Content-Type':'application/json' },
        body: JSON.stringify({ uris })
      });
      if(await spotifyReportFailure(res)) return;
      pollSpotifyAfterAction();
    }catch(e){ spotifyShowNote('Couldn\u2019t reach Spotify \u2014 try again.'); }
  }

  async function spotifySeek(positionMs){
    const token = await getValidSpotifyToken();
    if(!token) return;
    try{
      const res = await fetch('https://api.spotify.com/v1/me/player/seek?position_ms='+Math.round(positionMs), {
        method:'PUT', headers:{ Authorization:'Bearer '+token }
      });
      if(await spotifyReportFailure(res)) return;
      pollSpotifyAfterAction();
    }catch(e){ spotifyShowNote('Couldn\u2019t reach Spotify \u2014 try again.'); }
  }

  // Click-or-drag-to-scrub on the progress bar. Uses pointer capture (set
  // right at pointerdown, same lesson as the widget's own drag handler
  // learned the hard way earlier) so a drag that leaves the bar's own
  // bounds -- entirely normal for a quick scrub gesture -- still keeps
  // reporting to this same element instead of whatever's underneath.
  (function wireSpotifyScrub(){
    const bar = document.getElementById('gl-spotify-progress');
    const fill = document.getElementById('gl-spotify-progress-fill');
    if(!bar || !fill) return;
    function ratioFromEvent(e){
      const rect = bar.getBoundingClientRect();
      return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    }
    bar.addEventListener('pointerdown', (e)=>{
      if(e.button!==0 || !spotifyCurrentDurationMs) return;
      spotifyScrubbing = true;
      try{ bar.setPointerCapture(e.pointerId); }catch(err){}
      fill.style.width = (ratioFromEvent(e)*100)+'%';
    });
    bar.addEventListener('pointermove', (e)=>{
      if(!spotifyScrubbing) return;
      fill.style.width = (ratioFromEvent(e)*100)+'%';
    });
    bar.addEventListener('pointerup', (e)=>{
      if(!spotifyScrubbing) return;
      spotifyScrubbing = false;
      spotifySeek(ratioFromEvent(e) * spotifyCurrentDurationMs);
    });
    bar.addEventListener('pointercancel', ()=>{ spotifyScrubbing = false; });
  })();

  // Fetched once per session and reused across both cards -- playlists
  // don't change often enough mid-session to justify refetching every time
  // the panel is opened.
  let spotifyPlaylistsCache = null;
  // "Liked Songs" is the one library shortcut every Spotify user reaches
  // for constantly, but it isn't a real playlist object -- GET /me/playlists
  // never returns it -- so it's stitched in here as its own always-first
  // row, marked with a sentinel id ('__liked__', never a real Spotify id
  // shape) rather than fetched. Same one-request-per-session caching as
  // the real playlists below it: a request for the count (limit:1, cheap)
  // alongside the real playlist fetch.
  const SPOTIFY_LIKED_SONGS_ID = '__liked__';
  async function spotifyFetchPlaylists(){
    if(spotifyPlaylistsCache) return spotifyPlaylistsCache;
    const token = await getValidSpotifyToken();
    if(!token) return [];
    try{
      const [plRes, likedRes] = await Promise.all([
        fetch('https://api.spotify.com/v1/me/playlists?limit=50', { headers: { Authorization: 'Bearer '+token } }),
        fetch('https://api.spotify.com/v1/me/tracks?limit=1', { headers: { Authorization: 'Bearer '+token } })
      ]);
      if(spotifyHandleAuthFailure(plRes.status)) return [];
      if(!plRes.ok) return [];
      const data = await plRes.json();
      const playlists = (data.items||[]).filter(Boolean).map(p=>(
        { id:p.id, name:p.name, uri:p.uri, count: p.tracks ? p.tracks.total : null }
      ));
      let likedCount = null;
      if(likedRes.ok){
        const likedData = await likedRes.json();
        if(likedData.total!=null) likedCount = likedData.total;
      }
      spotifyPlaylistsCache = [{ id:SPOTIFY_LIKED_SONGS_ID, name:'Liked Songs', uri:null, count:likedCount }].concat(playlists);
      return spotifyPlaylistsCache;
    }catch(e){ return []; }
  }

  // Fetched (and cached) the same way as spotifyPlaylistsCache above, once
  // per session -- up to Spotify's own 50-per-request limit, which is
  // plenty for "play from here" on a shortcut list, not meant to be a full
  // library browser.
  let spotifyLikedTracksCache = null;
  // Returns null (not []) when the tracks genuinely couldn't be fetched --
  // no token, an auth failure, a bad response, a network error -- reserving
  // [] for "the request succeeded and you really do have zero saved
  // tracks." Collapsing those into a single "return []" used to make a
  // connection hiccup (most plausibly the concurrent-refresh-token race
  // fixed above, which could silently leave getValidSpotifyToken()
  // returning null for a while) look indistinguishable from an empty
  // library -- exactly what "my liked songs stopped showing up" reads as
  // from the outside, even though nothing about the account actually
  // changed.
  async function spotifyFetchLikedTracks(){
    if(spotifyLikedTracksCache) return spotifyLikedTracksCache;
    const token = await getValidSpotifyToken();
    if(!token) return null;
    try{
      const res = await fetch('https://api.spotify.com/v1/me/tracks?limit=50', {
        headers: { Authorization: 'Bearer '+token }
      });
      if(spotifyHandleAuthFailure(res.status)) return null;
      if(!res.ok) return null;
      const data = await res.json();
      spotifyLikedTracksCache = (data.items||[]).map(it=>it.track).filter(Boolean);
      return spotifyLikedTracksCache;
    }catch(e){ return null; }
  }
  // Plays from the given index through the rest of the cached batch --
  // the substitute for context_uri's offset.uri, which Spotify's own docs
  // say only works alongside a real context_uri, never a bare uris list.
  async function spotifyPlayLikedSongs(startIndex){
    const tracks = await spotifyFetchLikedTracks();
    if(!tracks || !tracks.length) return;
    spotifyPlayUris(tracks.slice(startIndex).map(t=>t.uri));
  }

  async function spotifyRenderPlaylistList(prefix){
    const listEl = document.getElementById(prefix+'-spotify-playlist-list');
    if(!listEl) return;
    listEl.innerHTML = '<div class="spotify-playlist-loading">Loading playlists\u2026</div>';
    const playlists = await spotifyFetchPlaylists();
    if(!playlists.length){
      listEl.innerHTML = '<div class="spotify-playlist-empty">No playlists found.</div>';
      return;
    }
    listEl.innerHTML = playlists.map(p=>
      '<div class="spotify-playlist-row" data-id="'+p.id+'" data-uri="'+(p.uri||'')+'">'
      + '<span class="spotify-playlist-name">'+escapeHtml(p.name)+'</span>'
      + (p.count!=null ? '<span class="spotify-playlist-count">'+p.count+'</span>' : '')
      + '<button class="spotify-playlist-expand" title="Show songs">&#8250;</button>'
      + '</div>'
    ).join('');
  }

  async function spotifyToggleExpandPlaylist(playlistId, playlistUri, rowEl){
    const panel = rowEl.closest('.spotify-playlist-panel');
    const existing = rowEl.nextElementSibling;
    if(existing && existing.classList.contains('spotify-track-list')){
      existing.remove();
      rowEl.classList.remove('expanded');
      spotifyReserveWidgetSpace();
      return;
    }
    panel.querySelectorAll('.spotify-track-list').forEach(el=>el.remove());
    panel.querySelectorAll('.spotify-playlist-row.expanded').forEach(r=>r.classList.remove('expanded'));
    rowEl.classList.add('expanded');
    const wrap = document.createElement('div');
    wrap.className = 'spotify-track-list';
    wrap.innerHTML = '<div class="spotify-playlist-loading">Loading tracks\u2026</div>';
    rowEl.insertAdjacentElement('afterend', wrap);
    spotifyReserveWidgetSpace();
    try{
      const token = await getValidSpotifyToken();
      if(!token){ wrap.innerHTML = '<div class="spotify-playlist-empty">Not connected.</div>'; return; }
      const res = await fetch('https://api.spotify.com/v1/playlists/'+playlistId+'/tracks?limit=50&fields=items(track(name,uri,artists(name)))', {
        headers: { Authorization: 'Bearer '+token }
      });
      if(spotifyHandleAuthFailure(res.status)) return;
      if(!res.ok){ wrap.innerHTML = '<div class="spotify-playlist-empty">Could not load tracks.</div>'; return; }
      const data = await res.json();
      const tracks = (data.items||[]).map(it=>it.track).filter(Boolean);
      if(!tracks.length){ wrap.innerHTML = '<div class="spotify-playlist-empty">Empty playlist.</div>'; return; }
      wrap.innerHTML = tracks.map(t=>
        '<div class="spotify-track-row" data-uri="'+t.uri+'">'
        + '<div style="min-width:0;flex:1 1 auto;">'
        + '<div class="spotify-track-title">'+escapeHtml(t.name)+'</div>'
        + '<div class="spotify-track-by">'+escapeHtml((t.artists||[]).map(a=>a.name).join(', '))+'</div>'
        + '</div></div>'
      ).join('');
      wrap.querySelectorAll('.spotify-track-row').forEach(row=>{
        row.addEventListener('click', ()=> spotifyPlayContext(playlistUri, row.dataset.uri));
      });
    }catch(e){ wrap.innerHTML = '<div class="spotify-playlist-empty">Could not load tracks.</div>'; }
    finally{ spotifyReserveWidgetSpace(); }
  }

  // Same expand/collapse shape as spotifyToggleExpandPlaylist above, but
  // sourced from the cached saved-tracks fetch instead of a real
  // playlist's /tracks endpoint, and each row plays via spotifyPlayUris
  // (sliced to start at that row) rather than spotifyPlayContext, since
  // there's no context_uri here for offset to work against.
  async function spotifyToggleExpandLiked(rowEl){
    const panel = rowEl.closest('.spotify-playlist-panel');
    const existing = rowEl.nextElementSibling;
    if(existing && existing.classList.contains('spotify-track-list')){
      existing.remove();
      rowEl.classList.remove('expanded');
      spotifyReserveWidgetSpace();
      return;
    }
    panel.querySelectorAll('.spotify-track-list').forEach(el=>el.remove());
    panel.querySelectorAll('.spotify-playlist-row.expanded').forEach(r=>r.classList.remove('expanded'));
    rowEl.classList.add('expanded');
    const wrap = document.createElement('div');
    wrap.className = 'spotify-track-list';
    wrap.innerHTML = '<div class="spotify-playlist-loading">Loading tracks\u2026</div>';
    rowEl.insertAdjacentElement('afterend', wrap);
    spotifyReserveWidgetSpace();
    try{
      const tracks = await spotifyFetchLikedTracks();
      if(tracks===null){ wrap.innerHTML = '<div class="spotify-playlist-empty">Couldn\u2019t load your Liked Songs \u2014 try again in a moment.</div>'; return; }
      if(!tracks.length){ wrap.innerHTML = '<div class="spotify-playlist-empty">No liked songs found.</div>'; return; }
      wrap.innerHTML = tracks.map((t,i)=>
        '<div class="spotify-track-row" data-index="'+i+'">'
        + '<div style="min-width:0;flex:1 1 auto;">'
        + '<div class="spotify-track-title">'+escapeHtml(t.name)+'</div>'
        + '<div class="spotify-track-by">'+escapeHtml((t.artists||[]).map(a=>a.name).join(', '))+'</div>'
        + '</div></div>'
      ).join('');
      wrap.querySelectorAll('.spotify-track-row').forEach(row=>{
        row.addEventListener('click', ()=> spotifyPlayLikedSongs(Number(row.dataset.index)));
      });
    }catch(e){ wrap.innerHTML = '<div class="spotify-playlist-empty">Could not load tracks.</div>'; }
    finally{ spotifyReserveWidgetSpace(); }
  }

  for(const p of SPOTIFY_CARD_PREFIXES){
    const toggleBtn = document.getElementById(p+'-spotify-playlists-toggle');
    const panel = document.getElementById(p+'-spotify-playlists');
    const listEl = document.getElementById(p+'-spotify-playlist-list');
    if(!toggleBtn || !panel || !listEl) continue;
    toggleBtn.addEventListener('click', async ()=>{
      const opening = panel.style.display === 'none';
      panel.style.display = opening ? 'block' : 'none';
      spotifyReserveWidgetSpace();
      if(opening) await spotifyRenderPlaylistList(p);
      spotifyReserveWidgetSpace();
    });
    listEl.addEventListener('click', (e)=>{
      const row = e.target.closest('.spotify-playlist-row');
      if(!row) return;
      if(row.dataset.id === SPOTIFY_LIKED_SONGS_ID) spotifyToggleExpandLiked(row);
      else spotifyToggleExpandPlaylist(row.dataset.id, row.dataset.uri, row);
    });
  }

  // Returns whether it found real playback data (renderSpotifyWidget(...))
  // vs. came up empty (renderSpotifyWidget(null)) -- used by
  // pollSpotifyAfterAction below to tell a real "nothing's playing" apart
  // from a transient gap right after a transport command.
  // A poll finding literally nothing playing (204, an error, or no item)
  // is ambiguous between two very different situations: playback has
  // genuinely ended, or the user just paused a session that Spotify has
  // stopped reporting on entirely (observed for sessions started from an
  // explicit track list -- Liked Songs here -- rather than a real
  // playlist/album context). spotifyJustPaused disambiguates: while it's
  // set, keep showing the last known track in a paused state instead of
  // hiding the whole widget, which otherwise read as the player vanishing
  // the instant pause was pressed.
  function renderSpotifyEmpty(){
    if(spotifyJustPaused && spotifyLastKnownItem){
      renderSpotifyWidget({ item: spotifyLastKnownItem, progress_ms: spotifyLastKnownProgressMs, is_playing:false });
      return true;
    }
    renderSpotifyWidget(null);
    return false;
  }
  async function pollSpotifyNowPlaying(){
    const token = await getValidSpotifyToken();
    if(!token) return renderSpotifyEmpty();
    try{
      const res = await fetch('https://api.spotify.com/v1/me/player/currently-playing?additional_types=track', {
        headers: { Authorization: 'Bearer '+token }
      });
      if(spotifyHandleAuthFailure(res.status)) return false;
      if(res.status===204 || !res.ok) return renderSpotifyEmpty();
      const data = await res.json();
      if(!data || !data.item) return renderSpotifyEmpty();
      spotifyJustPaused = false;
      if(data.item.id !== spotifyCurrentTrackId){
        spotifyCurrentTrackId = data.item.id;
        // See the comment at spotifyCurrentLibraryId's declaration --
        // linked_from.id (when Spotify relinked this track for the user's
        // market) is what "Your Library" actually references, not the
        // substitute track's own id.
        spotifyCurrentLibraryId = (data.item.linked_from && data.item.linked_from.id) || data.item.id;
        spotifyCurrentTrackFav = false;
        spotifyFavConfirmed = false;
        spotifyFavCheckFailed = false;
        checkSpotifyFavorite(token, data.item.id, spotifyCurrentLibraryId);
      }
      renderSpotifyWidget(data);
      return true;
    }catch(e){ return renderSpotifyEmpty(); }
  }

  // Spotify's transport endpoints (previous/next/play/pause, and starting
  // a context or an explicit uris list) return success immediately while
  // the actual state change lags a beat server-side -- polling once at a
  // fixed 400ms could land in that gap and see nothing playing yet, which
  // hid the whole widget ("the player disappears") even though playback
  // was genuinely about to resume a moment later. This is the one poll
  // every action below should use instead of calling pollSpotifyNowPlaying
  // directly: if the first check comes up empty, it tries once more
  // before accepting that nothing's actually playing.
  function pollSpotifyAfterAction(){
    setTimeout(async ()=>{
      const found = await pollSpotifyNowPlaying();
      if(!found) setTimeout(pollSpotifyNowPlaying, 900);
    }, 400);
  }

  (async function initSpotify(){
    await handleSpotifyRedirect();
    refreshSpotifySettingsStatus();
    if(getSpotifyTokens()){
      pollSpotifyNowPlaying();
      setInterval(pollSpotifyNowPlaying, 5000);
    }
  })();

  views['setup-puzzle'] = document.getElementById('view-setup-puzzle');
  views['play-puzzle'] = document.getElementById('view-play-puzzle');
  document.getElementById('card-puzzle').addEventListener('click', ()=>{
    refreshTokenStatus();
    showView('setup-puzzle');
  });

