  /* ---- Lichess token: localStorage only, never written into this file ---- */
  const LICHESS_TOKEN_KEY = 'wavyChessPrepLichessToken';
  function getLichessToken(){
    try{ return localStorage.getItem(LICHESS_TOKEN_KEY) || ''; }catch(e){ return ''; }
  }
  function setLichessToken(tok){
    try{
      if(tok) localStorage.setItem(LICHESS_TOKEN_KEY, tok);
      else localStorage.removeItem(LICHESS_TOKEN_KEY);
    }catch(e){}
  }
  function refreshTokenStatus(){
    const tok = getLichessToken();
    const statusEl = document.getElementById('lichess-token-status');
    statusEl.textContent = tok ? 'Connected' : 'Not connected';
    statusEl.classList.toggle('connected', !!tok);
    const warn = document.getElementById('puzzle-token-warning');
    if(warn) warn.style.display = tok ? 'none' : '';
    const startBtn = document.getElementById('start-puzzle-drill');
    if(startBtn) startBtn.disabled = !tok;
  }
  refreshTokenStatus();
  document.getElementById('lichess-token-save').addEventListener('click', ()=>{
    const input = document.getElementById('lichess-token-input');
    const val = input.value.trim();
    if(!val) return;
    setLichessToken(val);
    input.value = '';
    refreshTokenStatus();
    spTokenChanged();
    startFriendsWidget();                   // the new token's friends
    if(chReady) chTokenChanged();
  });
  document.getElementById('lichess-token-clear').addEventListener('click', ()=>{
    setLichessToken('');
    document.getElementById('lichess-token-input').value = '';
    refreshTokenStatus();
    spTokenChanged();
    friendsUsernames = [];
    friendsAuthOk = false;
    friendsPerfs = {}; friendsStatus = [];
    renderFriendsWidget([]);
    if(chReady) chTokenChanged();
  });

  /* ---- Friends online: /api/rel/following (needs follow:read) crossed
     with the public, unauthenticated /api/users/status poll. ---- */
  const FRIENDS_POLL_MS = 15000;
  let friendsUsernames = [];
  let friendsAuthOk = null;
  let friendsTimer = null;
  // Challenges reads these too: each friend's name and ratings by speed ({rating, prov}), and the last status poll
  let friendsPerfs = {};
  let friendsStatus = [];
  let friendsLoading = null, friendsLoadedAt = 0;
  // the token the list was read with (another account's list is never used), and a minute's wait after a 429
  let friendsFor = '', friendsBackoffUntil = 0, friendsStatusBackoffUntil = 0;
  // a request that never answers is given up (Lichess under load, Wi-Fi switching, waking from sleep): the friends'
  // loads here and Challenges' requests
  const LI_WAIT_MS = 15000;
  function liSignal(ms){ const c = new AbortController(); setTimeout(()=>{ try{ c.abort(); }catch(e){} }, ms); return c.signal; }

  // one load at a time per token (the widget and Challenges both ask; a token saved mid-load starts its own)
  function loadFollowingList(){
    const token = getLichessToken();
    if(!friendsLoading || friendsLoading.token!==token){
      const p = loadFollowingNow(token).finally(()=>{ if(friendsLoading && friendsLoading.p===p) friendsLoading = null; });
      friendsLoading = { token, p };
    }
    return friendsLoading.p;
  }
  // the list is this token's (Challenges keeps a friend's challenge only by it)
  function friendsReady(){ return friendsAuthOk===true && !!friendsFor && friendsFor===getLichessToken(); }
  // A list Lichess turns down (401/403: the token, or no follow:read) is cleared; a passing failure (a 5xx, a 429, a
  // network error, a timeout) leaves the last list standing, so friends' challenges don't vanish for one look
  async function loadFollowingNow(token){
    const drop = ()=>{ friendsAuthOk = false; friendsUsernames = []; friendsPerfs = {}; friendsFor = ''; };
    if(!token){ drop(); return; }
    if(friendsFor && friendsFor!==token){ friendsAuthOk = null; friendsUsernames = []; friendsPerfs = {}; friendsFor = ''; }    // another account's
    if(Date.now() < friendsBackoffUntil) return;
    try{
      const res = await fetch('https://lichess.org/api/rel/following', {
        headers:{ 'Authorization':'Bearer '+token }, signal:liSignal(LI_WAIT_MS)
      });
      if(getLichessToken()!==token) return;          // the token changed meanwhile: the old account's list
      if(res.status===401 || res.status===403){ drop(); return; }
      if(res.status===429){ friendsBackoffUntil = Date.now() + 60000; return; }
      if(!res.ok) return;
      const text = await res.text();
      if(getLichessToken()!==token) return;
      const rows = text.trim().split('\n').filter(Boolean).map(line=>{
        try{ return JSON.parse(line); }catch(e){ return null; }
      }).filter(u=> u && u.id);
      friendsAuthOk = true; friendsFor = token;
      friendsLoadedAt = Date.now();
      friendsUsernames = rows.map(u=> u.id);
      friendsPerfs = {};
      rows.forEach(u=>{
        const perfs = {};
        for(const k in (u.perfs || {})){ const p = u.perfs[k]; if(p && p.rating) perfs[k] = { rating:p.rating, prov:!!p.prov }; }
        friendsPerfs[String(u.id).toLowerCase()] = { name:u.username || u.id, perfs };
      });
    }catch(e){}
  }

  async function pollFriendsStatus(){
    if(friendsAuthOk!==true || !friendsUsernames.length){ renderFriendsWidget([]); return; }
    if(Date.now() < friendsStatusBackoffUntil) return;
    try{
      const ids = friendsUsernames.slice(0,100).join(',');
      const res = await fetch('https://lichess.org/api/users/status?ids='+encodeURIComponent(ids), { signal:liSignal(LI_WAIT_MS) });
      if(res.status===429){ friendsStatusBackoffUntil = Date.now() + 60000; return; }
      if(!res.ok) return;
      const list = await res.json();
      friendsStatus = Array.isArray(list) ? list : [];
      renderFriendsWidget(list.filter(u=>u.online));
    }catch(e){}
  }

  function renderFriendsWidget(onlineList){
    const label = document.getElementById('friends-tab-label');
    const dot = document.getElementById('friends-widget').querySelector('.friends-tab .friends-dot');
    const listEl = document.getElementById('friends-list');
    if(friendsAuthOk!==true){
      label.textContent = 'Friends offline';
      dot.classList.add('offline');
      listEl.innerHTML = '<div class="friends-empty">Connect a Lichess token with the <b>follow:read</b> scope in Settings to see who\u2019s online.</div>';
      return;
    }
    dot.classList.toggle('offline', onlineList.length===0);
    label.textContent = onlineList.length ? (onlineList.length+' friend'+(onlineList.length===1?'':'s')+' online') : 'Friends offline';
    if(!onlineList.length){
      listEl.innerHTML = '<div class="friends-empty">No one you follow on Lichess is online right now.</div>';
      return;
    }
    listEl.innerHTML = onlineList.map(u=>
      '<div class="friend-row"><span class="friends-dot"></span>'
      + (u.title ? '<b>'+u.title+'</b>&nbsp;' : '')
      + (u.name || u.id)
      + (u.playing ? ' <span class="friend-playing">playing</span>' : '')
      + '</div>'
    ).join('');
  }

  /* ---- Friend activity, via /api/user/{name}/activity per followed
     friend -- public per-user, but there's no API for what a user might
     first expect (lichess's own "X likes Y study" line comes from their
     internal Timeline feature, which has no REST endpoint at all --
     confirmed against the real schema at
     lichess-org/api/doc/specs/schemas/UserActivity.yaml before writing any
     of this). What IS real and public: games played, tournament results,
     studies created, forum posts, teams joined, Patron status, puzzles
     solved. One followed-friend fetch per person in the list, so it's
     capped and on its own slower timer -- this has nothing to do with the
     15s online-status poll and doesn't need to run nearly that often. */
  const ACTIVITY_FRIEND_CAP = 15;
  const ACTIVITY_POLL_MS = 5 * 60 * 1000;
  let activityTimer = null;

  function relTime(ms){
    const diff = Date.now() - ms;
    const min = Math.floor(diff/60000);
    if(min < 1) return 'just now';
    if(min < 60) return min+' minute'+(min===1?'':'s')+' ago';
    const hr = Math.floor(min/60);
    if(hr < 24) return hr+' hour'+(hr===1?'':'s')+' ago';
    const day = Math.floor(hr/24);
    return day+' day'+(day===1?'':'s')+' ago';
  }

  function gamesTotalInBucket(games){
    if(!games) return 0;
    let nb = 0;
    for(const k in games){
      const v = games[k];
      if(v && v.win!=null) nb += (v.win||0)+(v.loss||0)+(v.draw||0);
    }
    return nb;
  }

  // Picks the single most "story-worthy" line out of one activity bucket,
  // in roughly the same priority a person would actually care about --
  // a tournament result over a routine game count, say.
  function activityHeadline(username, entry){
    if(entry.tournaments && entry.tournaments.best && entry.tournaments.best.length){
      const b = entry.tournaments.best[0];
      return username+' ranked #'+b.rank+' in '+b.tournament.name;
    }
    if(entry.studies && entry.studies.length){
      return username+' created a study: '+entry.studies[0].name;
    }
    if(entry.patron){
      return username+' became a Patron';
    }
    if(entry.posts && entry.posts.length){
      return username+' posted in '+entry.posts[0].topicName;
    }
    if(entry.teams && entry.teams.length){
      return username+' joined '+entry.teams[0].name;
    }
    if(entry.puzzles && entry.puzzles.score && entry.puzzles.score.nb){
      const nb = entry.puzzles.score.nb;
      return username+' solved '+nb+' puzzle'+(nb===1?'':'s');
    }
    const nb = gamesTotalInBucket(entry.games);
    if(nb) return username+' played '+nb+' game'+(nb===1?'':'s');
    if(entry.follows && entry.follows.out && entry.follows.out.ids && entry.follows.out.ids.length){
      const n = entry.follows.out.ids.length;
      return username+' followed '+n+' player'+(n===1?'':'s');
    }
    return null;
  }

  async function loadFriendActivity(){
    const usernames = friendsUsernames.slice(0, ACTIVITY_FRIEND_CAP);
    if(!usernames.length) return [];
    const results = await Promise.all(usernames.map(async u=>{
      try{
        const res = await fetch('https://lichess.org/api/user/'+encodeURIComponent(u)+'/activity');
        if(!res.ok) return null;
        const data = await res.json();
        const entry = (data||[]).find(e=> activityHeadline(u,e));
        if(!entry) return null;
        return { when: entry.interval.end, text: activityHeadline(u, entry) };
      }catch(e){ return null; }
    }));
    return results.filter(Boolean).sort((a,b)=> b.when-a.when).slice(0,8);
  }

  function renderActivityList(rows){
    const el = document.getElementById('activity-list');
    const label = document.getElementById('activity-section-label');
    if(!rows.length){ el.innerHTML=''; label.style.display='none'; return; }
    label.style.display='';
    el.innerHTML = rows.map(r=>
      '<div class="activity-row">'+escapeHtml(r.text)
      + '<span class="activity-time">'+relTime(r.when)+'</span></div>'
    ).join('');
  }

  async function refreshActivityWidgets(){
    const activity = await loadFriendActivity();
    renderActivityList(activity);
    document.getElementById('lichess-activity-widget')
      .classList.toggle('is-empty', !activity.length);
  }

  // Desktop/iPad only (the CSS breakpoint below is what actually switches
  // the widget to top-left; under that width this is a no-op and the
  // widget stays on its normal bottom-left CSS position). offsetTop/
  // offsetHeight rather than getBoundingClientRect() specifically -- those
  // are scroll-independent, so this only has to run on load/resize/theme
  // change, not on every scroll event, to stay correct.
  function positionActivityWidget(){
    const widget = document.getElementById('lichess-activity-widget');
    if(!widget) return;
    // A manually-dragged widget owns its own left/top from here on -- don't
    // fight the user's own placement on the next resize/theme change, same
    // rule the Spotify widget's own drag already follows.
    if(widget.style.left) return;
    if(window.innerWidth < 768){
      // Below the breakpoint the widget belongs at its normal bottom-left
      // CSS position -- clear any inline top a previous wider layout left
      // behind, or it would keep pinning the widget up top even after a
      // resize (a real browser-window resize across 768px, not just a
      // device rotation, but real enough to fix properly).
      widget.style.top = '';
      return;
    }
    const header = document.getElementById('page-header');
    if(!header) return;
    widget.style.top = (header.offsetTop + header.offsetHeight + 16) + 'px';
  }
  window.addEventListener('resize', positionActivityWidget);

  async function startFriendsWidget(){
    await loadFollowingList();
    await pollFriendsStatus();
    clearInterval(friendsTimer);
    friendsTimer = setInterval(pollFriendsStatus, FRIENDS_POLL_MS);
    refreshActivityWidgets();
    clearInterval(activityTimer);
    activityTimer = setInterval(refreshActivityWidgets, ACTIVITY_POLL_MS);
  }

  document.getElementById('friends-tab').addEventListener('click', ()=>{
    const widget = document.getElementById('friends-widget');
    const panel = document.getElementById('friends-panel');
    const isOpen = widget.classList.toggle('open');
    panel.style.display = isOpen ? 'block' : 'none';
    if(chReady) chBannerSoon();         // a friend's challenge banner moves off the list (or waits)
  });

  // Draggable like the Spotify widget, per the user's own request after the
  // activity monitor blocked the Puzzles view on their iPad. The tab button
  // is the only substantial always-visible surface (the panel above it is
  // its own scrollable area, excluded below so a finger scrolling the list
  // doesn't drag the whole widget) -- but it already has a "toggle open"
  // action, so this can't just reuse the Spotify pattern of excluding
  // buttons from the drag surface outright, or nothing would be draggable
  // at all. Instead the toggle itself moves into this same pointer handler,
  // decided at pointerup by whether real movement happened -- the same
  // click-vs-drag disambiguation wireDrag already uses for board pieces --
  // rather than relying on a separate native `click` listener, since a
  // captured pointer can redirect (swallow) the synthesized click event
  // entirely, per this file's own hard-won lesson from the Spotify widget's
  // drag implementation.
  const ACTIVITY_WIDGET_PREFS_KEY = 'wavyChessPrepActivityWidgetPrefs';
  function getActivityWidgetPrefs(){
    try{ return JSON.parse(localStorage.getItem(ACTIVITY_WIDGET_PREFS_KEY) || 'null') || {}; }
    catch(e){ return {}; }
  }
  function saveActivityWidgetPrefs(prefs){
    try{ localStorage.setItem(ACTIVITY_WIDGET_PREFS_KEY, JSON.stringify(prefs)); }catch(e){}
  }
  (function wireActivityWidgetDrag(){
    const widget = document.getElementById('lichess-activity-widget');
    const panel = document.getElementById('activity-panel');
    const prefs = getActivityWidgetPrefs();
    if(prefs.x!=null && prefs.y!=null){
      widget.style.left = prefs.x+'px';
      widget.style.top = prefs.y+'px';
      widget.style.bottom = 'auto';
    }
    let drag = null;
    widget.addEventListener('pointerdown', (e)=>{
      if(e.button!==0 || e.target.closest('.activity-panel')) return;
      const rect = widget.getBoundingClientRect();
      // onTab is recorded now, at pointerdown, because it can't be read
      // back off the pointerup/click event later -- once setPointerCapture
      // below fires, the *widget* (the capturing element, an ANCESTOR of
      // the tab) becomes e.target for every subsequent event, and
      // e.target.closest('.activity-tab') on an ancestor never matches its
      // own descendant. Found live: pointerdown targeted the tab's inner
      // <span>, but the matching pointerup/click both reported
      // DIV.lichess-activity-widget as their target instead.
      drag = { startX:e.clientX, startY:e.clientY, origLeft:rect.left, origTop:rect.top, moved:false, pointerId:e.pointerId, onTab: !!e.target.closest('.activity-tab') };
      // Capture immediately, not once slop is exceeded -- otherwise the
      // very pointermove that would cross the slop threshold gets routed
      // to whatever's physically under the cursor by then, not back here.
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
    });
    function endDrag(){
      if(!drag) return;
      widget.classList.remove('dragging');
      if(drag.moved){
        const rect = widget.getBoundingClientRect();
        const p = getActivityWidgetPrefs();
        p.x = rect.left; p.y = rect.top;
        saveActivityWidgetPrefs(p);
      } else if(drag.onTab){
        const isOpen = widget.classList.toggle('open');
        panel.style.display = isOpen ? 'block' : 'none';
      }
      drag = null;
    }
    widget.addEventListener('pointerup', endDrag);
    widget.addEventListener('pointercancel', ()=>{
      if(drag){ widget.classList.remove('dragging'); drag = null; }
    });
  })();

  startFriendsWidget();
  positionActivityWidget();

