  /* ================= CHALLENGES (2026-11-03) =================
     Games with the friends you follow on Lichess: answer theirs (Accept, or Decline with a reason) or send one, and the
     game is played on Play Online's board (olStartChallengeGame). No event stream: Lichess keeps one per token and a new
     one closes the old, so a screen here would knock another device's Play Online seek off (old builds too). Instead
     GET /api/challenge every 20 s on every screen while the page is visible (one request at a time, none while hidden,
     a minute's wait after a 429), and a challenge you send is kept open by its own POST's keepAliveStream (liKeepAlive),
     which also says how it ended. Friends only: a challenge from someone you don't follow is left out (not shown, not
     counted, never declined: it stays on Lichess). Ratings and the challenge's terms only, never your repertoire, your
     notes or your games against them (no prep: the user's rule, and Lichess's fair play). */
  views['challenges'] = document.getElementById('view-challenges');
  const CH_POLL_MS = 20000;
  const CH_SCOPES = ['challenge:read', 'challenge:write', 'board:play', 'follow:read'];
  const CH_SCOPE_WHY = { 'challenge:read':'see the challenges friends send you', 'challenge:write':'send, accept and decline challenges',
    'board:play':'play the game on this board', 'follow:read':'list the friends you follow' };
  // every permission Chess Arcade uses, so a new token never drops Saved Puzzles or the notes sync
  const LI_ALL_SCOPES = ['puzzle:read', 'puzzle:write', 'board:play', 'challenge:read', 'challenge:write', 'bot:play', 'follow:read', 'study:read', 'study:write'];
  const CH_TCS = ['1+0', '2+1', '3+0', '5+0', '5+3', '10+0', '15+10', '30+0'];     // Play Online's presets
  const CH_SPEED = { ultraBullet:'UltraBullet', bullet:'Bullet', blitz:'Blitz', rapid:'Rapid', classical:'Classical' };
  // Lichess sends the challenger its own words for each reason; the labels say the same in a few words
  const CH_REASONS = [['generic', 'Not taking challenges now'], ['later', 'Not now, ask me later'], ['tooFast', 'Too fast for me'],
    ['tooSlow', 'Too slow for me'], ['timeControl', 'Not this time control']];
  const CH_PREFS_KEY = 'wavyChessPrepChallengePrefs', CH_SEEN_KEY = 'wavyChessPrepChallengeSeen';
  const CH_START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
  const chEsc = (s)=> String(s==null ? '' : s).replace(/[&<>"]/g, (c)=> ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);

  // The token's permissions, one check for everything that needs them (Saved Puzzles' sync, Challenges): POST
  // /api/token/test answers { scopes, userId, expires } for a token Lichess knows, null for one it doesn't. Checked again
  // when a token is saved (spTokenChanged), when Challenges opens on a check older than 10 minutes, and after a 401 or
  // 403. Your own id comes only from here, never from a challenge. Two asks at once share one request.
  let spScopeCache = { token:'', scopes:null, userId:'', checkedAt:0, bad:false };
  let liTokenAsk = null;
  function liTokenDrop(){ spScopeCache = { token:'', scopes:null, userId:'', checkedAt:0, bad:false }; }
  async function liTokenInfo(maxAge){
    const token = getLichessToken();
    if(!token) return null;
    const c = spScopeCache;
    if(c.token===token && c.checkedAt && (maxAge==null || Date.now() - c.checkedAt < maxAge)) return c;
    if(liTokenAsk && liTokenAsk.token===token) return liTokenAsk.p;
    const p = (async ()=>{
      const res = await spApi('/api/token/test', { method:'POST', auth:false, headers:{ 'Content-Type':'text/plain' }, body:token });
      if(!res.ok) throw new Error('token check '+res.status);
      const data = await res.json(), info = data ? data[token] : null;
      const out = { token, scopes:new Set(info && typeof info.scopes==='string' ? info.scopes.split(',').map(s=> s.trim()).filter(Boolean) : []),
        userId: info && info.userId ? String(info.userId).toLowerCase() : '', checkedAt:Date.now(), bad:!info };
      if(getLichessToken()===token) spScopeCache = out;
      return out;
    })();
    liTokenAsk = { token, p };
    try{ return await p; }finally{ if(liTokenAsk && liTokenAsk.p===p) liTokenAsk = null; }
  }

  // state: in/out as Lichess lists them (in: friends only); gone: the ones that left since the last look (faded for
  // one refresh); notes: what happened to a challenge here (an accept Lichess turned down, a decline from them)
  const CH = { in:[], out:[], gone:{}, notes:{}, at:0, busy:false, again:false, timer:0, backoffUntil:0, lastAsk:0,
    state:'off',          // 'off' no token | 'wait' not checked yet | 'bad' Lichess no longer accepts it | 'scope' permissions missing | 'ok'
    missing:[], sent:null, hi:'', hiT:0, menu:'', err:'', sending:false, accepting:'',
    answered:{} };        // id -> when it was accepted, declined or canceled here (a look already on its way can't bring it back)
  function chLoadPrefs(){
    let p = {};
    try{ p = JSON.parse(localStorage.getItem(CH_PREFS_KEY) || '{}') || {}; }catch(e){ p = {}; }
    return { tc:CH_TCS.includes(p.tc) ? p.tc : '5+0', rated:p.rated===true, color:['random', 'white', 'black'].includes(p.color) ? p.color : 'random',
      friend:typeof p.friend==='string' ? p.friend : '' };
  }
  const chPref = chLoadPrefs();
  function chSavePrefs(){ try{ localStorage.setItem(CH_PREFS_KEY, JSON.stringify(chPref)); }catch(e){} }

  // Lichess's speed for a clock: its estimate of a game's length, limit + 40 x increment (seconds)
  function chSpeedOf(limit, inc){ const d = limit + 40 * inc; return d < 30 ? 'ultraBullet' : d < 180 ? 'bullet' : d < 480 ? 'blitz' : d < 1500 ? 'rapid' : 'classical'; }
  function chTc(tc){ const p = String(tc).split('+').map(Number); return { limit:(p[0] || 0) * 60, inc:p[1] || 0 }; }
  function chLive(c){ return c.status==='created' && !(c.challenger && c.challenger.online===false); }
  function chCount(){ return CH.state==='ok' ? CH.in.filter(chLive).length : 0; }
  function chName(u){ return u ? String(u.name || u.id || '') : ''; }
  function olBusy(){ return !!(roundOl && roundOl.phase!=='ended'); }    // a seek, or a game starting or on
  // the time control as Lichess shows it: "5+3", "3 days a move", "No clock"
  function chTcText(c){
    const t = c.timeControl || {};
    if(t.type==='clock'){
      if(t.show) return String(t.show);
      const m = (Number(t.limit) || 0) / 60;
      return ({ 0.25:'\u00bc', 0.5:'\u00bd', 0.75:'\u00be' }[m] || String(m))+'+'+(Number(t.increment) || 0);
    }
    if(t.type==='correspondence') return (t.daysPerTurn || 1)+(Number(t.daysPerTurn)===1 ? ' day' : ' days')+' a move';
    return 'No clock';
  }
  // your color in a challenge a friend sent: the other side of theirs (finalColor), or random
  function chYouPlay(c){
    if(c.color==='random') return '';
    const theirs = c.finalColor || c.color;
    return theirs==='white' ? 'black' : theirs==='black' ? 'white' : '';
  }
  function chColorText(col){ return col==='white' ? 'You play White' : col==='black' ? 'You play Black' : 'Random color'; }
  // a challenge this board plays: a clock, standard chess from the start, a minute or more
  function chWhyNot(c){
    const t = c.timeControl || {};
    if(t.type!=='clock') return 'Chess Arcade plays games with a clock only.';
    const v = c.variant ? (c.variant.key || c.variant) : 'standard';
    if(v!=='standard' || (c.initialFen && c.initialFen!=='startpos' && String(c.initialFen).split(' ')[0]!==CH_START)) return 'Chess Arcade plays standard chess only.';
    if(c.speed==='ultraBullet') return 'Chess Arcade plays games of a minute or more.';
    return '';
  }
  // a sent challenge of yours this board plays (a clock, standard chess, to a player): the one you wait on. A
  // correspondence or open challenge made on lichess.org is left to Lichess: not listed, never canceled, never blocks Send
  function chMine(c){ return !!(c && c.destUser && c.destUser.id && !chWhyNot(c)); }
  // the terms of a challenge again, as Send takes them ({limit, inc, rated, color: yours})
  function chTermsOf(c, received){
    const t = c.timeControl || {};
    return { limit:Number(t.limit) || 0, inc:Number(t.increment) || 0, rated:!!c.rated, color: received ? (chYouPlay(c) || 'random') : (c.color || 'random') };
  }

  // ---- reading the list ----
  function chTokenState(info){
    if(!getLichessToken()) return 'off';
    if(!info) return 'wait';
    if(info.bad) return 'bad';
    CH.missing = CH_SCOPES.filter(s=> !info.scopes.has(s));
    return CH.missing.length ? 'scope' : 'ok';
  }
  function chSchedule(){
    clearTimeout(CH.timer);
    if(document.hidden || !getLichessToken()) return;
    CH.timer = setTimeout(()=> chRefresh(), Math.max(CH_POLL_MS, CH.backoffUntil - Date.now()));
  }
  // one request at a time (a call while one runs is queued once); open: Challenges just came on screen (the token
  // check once it's older than 10 minutes, the friends you follow and who's online, now)
  async function chRefresh(open){
    if(CH.busy){ CH.again = open ? 'open' : (CH.again || true); return; }
    if(document.hidden || Date.now() < CH.backoffUntil){ chSchedule(); return; }
    const token = getLichessToken();
    if(!token){ CH.state = 'off'; CH.in = []; CH.out = []; chDraw(); return; }
    CH.busy = true; CH.lastAsk = Date.now();
    try{
      let info = null;
      try{ info = await liTokenInfo(open ? 600000 : null); }
      catch(e){ info = spScopeCache.token===token && spScopeCache.checkedAt ? spScopeCache : null; if(e && e.status===429) CH.backoffUntil = Date.now() + 60000; }
      if(getLichessToken()!==token) return;
      CH.state = chTokenState(info);
      if(CH.state!=='ok'){ CH.in = []; CH.out = []; return; }
      if(open || !friendsReady() || Date.now() - friendsLoadedAt > 300000) await loadFollowingList();
      if(open) await pollFriendsStatus();
      if(document.hidden || getLichessToken()!==token) return;
      const res = await fetch('https://lichess.org/api/challenge', { headers:{ Authorization:'Bearer '+token }, cache:'no-store', signal:liSignal(LI_WAIT_MS) });
      if(res.status===429){ CH.backoffUntil = Date.now() + 60000; return; }
      if(res.status===401 || res.status===403){ liTokenDrop(); return; }    // the token is checked again on the next look
      if(!res.ok) return;
      const data = await res.json();
      if(getLichessToken()===token) chTake(data);
    }catch(e){}
    finally{
      CH.busy = false;
      chDraw();
      const again = CH.again; CH.again = false;
      if(again) chRefresh(again==='open'); else chSchedule();
    }
  }
  function chTake(data){
    for(const id in CH.answered) if(Date.now() - CH.answered[id] > 60000) delete CH.answered[id];
    const answered = (c)=> !!CH.answered[c.id];
    // friends only: the list you follow, or while Lichess can't give it, the friends already on the rows
    const lc = (x)=> String(x || '').toLowerCase();
    const friends = new Set(friendsReady() ? friendsUsernames.map(lc) : CH.in.map(c=> lc(c.challenger && c.challenger.id)));
    const was = CH.in, ins = (data && Array.isArray(data.in) ? data.in : [])
      .filter(c=> c && c.id && c.challenger && friends.has(lc(c.challenger.id)) && (c.status==='created' || c.status==='offline') && !answered(c));
    const now = new Set(ins.map(c=> c.id)), gone = {};
    // gone since the last look (canceled, expired, accepted somewhere else): faded until the next refresh
    was.forEach(c=>{ if(!now.has(c.id) && !CH.notes[c.id] && !answered(c)) gone[c.id] = c; });
    CH.gone = gone;
    CH.in = ins;
    CH.out = (data && Array.isArray(data.out) ? data.out : []).filter(c=> c && c.id && c.status==='created' && chMine(c) && !answered(c));
    CH.at = Date.now();
    for(const id in CH.notes) if(Date.now() - CH.notes[id].at > 120000) delete CH.notes[id];
  }

  // ---- the doors: home's 00 card and the Play page's tile ----
  function chDrawDoors(){
    const n = chCount();
    const warn = CH.state==='off' ? 'Connect Lichess' : (CH.state==='scope' || CH.state==='bad') ? 'Needs a new token' : '';
    const hint = document.getElementById('home-challenges-hint'), head = document.getElementById('card-challenges-head');
    const html = warn ? chEsc(warn) : n ? '<span class="pd-count">'+n+'</span> to answer' : 'Challenge a friend';
    if(hint && hint._ch!==html){ hint._ch = html; hint.innerHTML = html; hint.classList.toggle('warn', !!warn); }
    const btn = document.getElementById('home-challenges');
    if(btn) btn.setAttribute('aria-label', 'Challenges, '+(warn || (n ? n+' to answer' : 'challenge a friend')));
    if(head){
      const h = warn ? chEsc(warn) : n ? '<span class="pd-count">'+n+'</span> to answer' : '';
      if(head._ch!==h){ head._ch = h; head.innerHTML = h; head.hidden = !h; head.classList.toggle('warn', !!warn); }
    }
    const desc = document.getElementById('card-challenges-desc');
    if(desc){
      const k = CH.missing.length;
      desc.textContent = CH.state==='off' ? 'Games with friends on Lichess. Connect Lichess in Settings first.'
        : CH.state==='scope' ? 'Games with friends on Lichess. Your token needs '+(k===1 ? 'one more permission' : k+' more permissions')+' first.'
        : CH.state==='bad' ? 'Games with friends on Lichess. Lichess no longer accepts your token.'
        : 'Games with friends on Lichess: answer theirs, or send one.';
    }
  }
  function chDraw(){
    chDrawDoors();
    if(currentView==='challenges') chRenderView();
    chBannerCheck();
  }

  // ---- the Challenges screen ----
  function chWho(u, perf, online){
    const r = u && u.rating ? '<span class="ch-rating">'+chEsc(perf ? perf+' ' : '')+u.rating+(u.provisional ? '?' : '')+'</span>' : '';
    const dot = online==null ? '' : '<span class="ch-dot'+(online ? '' : ' off')+'" role="img" aria-label="'+(online ? 'Online' : 'Offline')+'"></span>';
    return '<div class="ch-who">'+dot+'<span class="ch-name">'+chEsc(chName(u))+'</span>'+r+'</div>';
  }
  // the time control, rated or casual, your color; the variant only when no rating names it ("Chess960 1648")
  function chMeta(c, u, colorText){
    const clock = (c.timeControl || {}).type==='clock', v = c.variant || {};
    const named = u && u.rating && c.perf && c.perf.name===v.name;
    return '<div class="ch-meta-clip"><div class="ch-meta"><span'+(clock ? ' class="ch-tc"' : '')+'>'+chEsc(chTcText(c))+'</span><span>'+(c.rated ? 'Rated' : 'Casual')+'</span>'
      +'<span>'+chEsc(colorText)+'</span>'+(v.key && v.key!=='standard' && !named ? '<span>'+chEsc(v.name || v.key)+'</span>' : '')+'</div></div>';
  }
  function chMenu(c){
    if(CH.menu!==c.id) return '';
    const v = c.variant ? (c.variant.key || 'standard') : 'standard';
    const items = CH_REASONS.concat([c.rated ? ['casual', 'Send it casual instead'] : ['rated', 'Send it rated instead']]).concat(v!=='standard' ? [['standard', 'Standard chess only']] : []);
    const id = chEsc(c.id);
    return '<div class="ch-menu" role="menu" aria-label="Decline and tell them" data-for="'+id+'"><div class="ch-menu-head" aria-hidden="true">Decline and tell them</div>'
      + items.map(([k, t])=> '<button type="button" role="menuitem" tabindex="-1" data-act="reason" data-id="'+id+'" data-v="'+k+'" data-k="reason-'+id+'-'+k+'">'+t+'</button>').join('')+'</div>';
  }
  function chInRow(c){
    const u = c.challenger || {}, name = chName(u), id = chEsc(c.id), note = CH.notes[c.id];
    const cls = 'ch-row'+(CH.hi===c.id ? ' ch-hi' : '');
    const head = chWho(u, c.perf && c.perf.name, u.online==null ? null : !!u.online) + chMeta(c, u, chColorText(chYouPlay(c)));
    const decl = '<button class="btn btn-ghost ch-decline" type="button" data-act="decline" data-id="'+id+'" data-k="decline-'+id+'" aria-haspopup="menu" aria-expanded="'+(CH.menu===c.id)+'">Decline<span class="ch-caret" aria-hidden="true">&#9660;</span></button>';
    const open = '<button class="btn btn-ghost" type="button" data-act="open" data-id="'+id+'" data-k="open-'+id+'">Open on Lichess</button>';
    if(CH.gone[c.id]) return '<div class="'+cls+' gone" data-row="'+id+'">'+head+'<div class="ch-note"><b>'+chEsc(name)+' canceled it.</b></div></div>';
    if(note && note.kind==='failed') return '<div class="'+cls+'" data-row="'+id+'">'+head+'<div class="ch-err" role="alert">Lichess didn&rsquo;t start it here: '+chEsc(note.text)+'</div><div class="ch-acts">'+open+(CH.in.some(x=> x.id===c.id) ? decl : '')+'</div>'+chMenu(c)+'</div>';
    if(!chLive(c)) return '<div class="'+cls+' gone" data-row="'+id+'">'+head+'<div class="ch-note"><b>'+chEsc(name)+' went offline,</b> so it can&rsquo;t start now.</div><div class="ch-acts">'+decl+'</div>'+chMenu(c)+'</div>';
    const why = chWhyNot(c), err = note && note.kind==='err' ? '<div class="ch-err" role="alert">'+chEsc(note.text)+'</div>' : '';
    if(why) return '<div class="'+cls+'" data-row="'+id+'">'+head+'<div class="ch-note"><b>Can&rsquo;t be played here.</b> '+chEsc(why)+' You can play it on lichess.org.</div>'+err+'<div class="ch-acts">'+open+decl+'</div>'+chMenu(c)+'</div>';
    const off = olBusy() || !!CH.accepting || Date.now() < CH.backoffUntil;
    return '<div class="'+cls+'" data-row="'+id+'">'+head+err+'<div class="ch-acts"><button class="btn btn-primary" type="button" data-act="accept" data-id="'+id+'" data-k="accept-'+id+'"'+(off ? ' disabled' : '')+'>'
      +(CH.accepting===c.id ? 'Accepting&hellip;' : 'Accept')+'</button>'+decl+'</div>'+chMenu(c)+'</div>';
  }
  // the incoming rows: the list, then the ones that just left, then any whose start failed here
  function chInList(){
    const out = CH.in.slice(), ids = new Set(out.map(c=> c.id));
    Object.values(CH.gone).forEach(c=>{ if(!ids.has(c.id)){ ids.add(c.id); out.push(c); } });
    Object.values(CH.notes).forEach(n=>{ if(n.kind==='failed' && n.c && n.c.direction!=='out' && !ids.has(n.c.id)){ ids.add(n.c.id); out.push(n.c); } });
    return out;
  }
  // a challenge being sent has no Lichess record yet: drawn from its terms
  function chSentC(s){
    return s.c || { id:s.id || '', direction:'out', destUser:{ id:s.user.id, name:s.user.name }, rated:s.terms.rated, color:s.terms.color,
      timeControl:{ type:'clock', limit:s.terms.limit, increment:s.terms.inc } };
  }
  function chOutRow(c, kept){
    const u = c.destUser || {}, name = chName(u), id = chEsc(c.id || ''), note = CH.notes[c.id];
    const head = chWho(u, c.perf && c.perf.name, u.online==null ? null : !!u.online) + chMeta(c, u, chColorText(c.color==='random' ? '' : c.color));
    if(note && note.kind==='declined')
      return '<div class="ch-row gone" data-row="'+id+'">'+head+'<div class="ch-note"><b>'+chEsc(name)+' declined.</b>'+(note.text ? ' &ldquo;'+chEsc(note.text)+'&rdquo;' : '')+'</div></div>';
    if(note && note.kind==='failed')
      return '<div class="ch-row" data-row="'+id+'">'+head+'<div class="ch-err" role="alert">Lichess didn&rsquo;t start it here: '+chEsc(note.text)+'</div><div class="ch-acts"><button class="btn btn-ghost" type="button" data-act="open" data-id="'+id+'" data-k="open-'+id+'">Open on Lichess</button></div></div>';
    const answerable = CH.in.some(x=> chLive(x) && !chWhyNot(x));
    const wait = !c.id ? 'Sending it to '+name+'\u2026'
      : (kept ? 'Waiting for '+name+'. Stays open while Chess Arcade is open on this device.' : 'Waiting for '+name+'.') + (answerable ? ' Accepting a challenge above cancels it.' : '');
    return '<div class="ch-row" data-row="'+id+'">'+head+'<div class="ch-note">'+chEsc(wait)+'</div>'
      +'<div class="ch-acts"><button class="btn btn-ghost" type="button" data-act="cancel" data-id="'+id+'" data-k="cancel-'+id+'">Cancel</button></div></div>';
  }
  function chOutRows(){
    const rows = [], ids = new Set();
    if(CH.sent){ ids.add(CH.sent.id); rows.push(chOutRow(chSentC(CH.sent), true)); }
    CH.out.forEach(c=>{ if(!ids.has(c.id)){ ids.add(c.id); rows.push(chOutRow(c, false)); } });
    Object.values(CH.notes).forEach(n=>{ if((n.kind==='declined' || (n.kind==='failed' && n.c && n.c.direction==='out')) && n.c && !ids.has(n.c.id)){ ids.add(n.c.id); rows.push(chOutRow(n.c, false)); } });
    return rows.join('');
  }
  // the friends you follow, alphabetical, with who's online and playing (the friends pill's own poll)
  function chFriends(){
    const st = new Map((friendsStatus || []).map(u=> [String(u.id).toLowerCase(), u]));
    return friendsUsernames.map(id=>{
      const k = String(id).toLowerCase(), p = friendsPerfs[k] || {}, s = st.get(k) || {};
      return { id:k, name:String(s.name || p.name || id), perfs:p.perfs || {}, online:!!s.online, playing:!!s.playing };
    }).sort((a, b)=>{ const x = a.name.toLowerCase(), y = b.name.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
  }
  function chPending(){ return CH.sent ? CH.sent.user : (CH.out[0] ? CH.out[0].destUser : null); }
  function chSendBox(){
    const t = chTc(chPref.tc), sp = chSpeedOf(t.limit, t.inc), spName = CH_SPEED[sp];
    const fr = chFriends(), on = fr.filter(f=> f.online), off = fr.filter(f=> !f.online);
    const inBy = new Map(CH.in.filter(chLive).map(c=> [String(c.challenger.id).toLowerCase(), c]));
    const outTo = new Set(CH.out.map(c=> String((c.destUser || {}).id || '').toLowerCase()));
    if(CH.sent) outTo.add(CH.sent.user.id);
    const sel = on.find(f=> f.id===chPref.friend && !inBy.has(f.id) && !outTo.has(f.id)) || null;
    const row = (f)=>{
      const pr = f.perfs[sp], r = pr && pr.rating ? '<span class="ch-rating">'+spName+' '+pr.rating+(pr.prov ? '?' : '')+'</span>' : '';
      const sub = (extra)=> '<span class="ch-fr-sub">'+[r, extra].filter(Boolean).join(' &middot; ')+'</span>';
      const c = inBy.get(f.id), k = chEsc(f.id);
      if(c) return '<button class="ch-friend" type="button" data-act="jump" data-id="'+chEsc(c.id)+'" data-k="fr-'+k+'"><span class="ch-radio none" aria-hidden="true"></span>'
        +'<span class="ch-fr-main"><span class="ch-name">'+chEsc(f.name)+'</span>'+sub('<b>Challenged you</b>')+'</span><span class="ch-fr-go">See it</span></button>';
      if(outTo.has(f.id)) return '<div class="ch-friend" aria-disabled="true"><span class="ch-radio none" aria-hidden="true"></span>'
        +'<span class="ch-fr-main"><span class="ch-name">'+chEsc(f.name)+'</span>'+sub('Challenge sent')+'</span></div>';
      return '<button class="ch-friend'+(sel===f ? ' sel' : '')+'" type="button" aria-pressed="'+(sel===f)+'" data-act="friend" data-id="'+k+'" data-k="fr-'+k+'"><span class="ch-radio" aria-hidden="true"></span>'
        +'<span class="ch-fr-main"><span class="ch-name">'+chEsc(f.name)+'</span>'+sub(f.playing ? 'Playing a game' : '')+'</span></button>';
    };
    const OFF_MAX = 24;
    const offLine = off.length ? '<div class="ch-offline">Offline now: '+off.slice(0, OFF_MAX).map(f=> chEsc(f.name)).join(', ')+(off.length > OFF_MAX ? ' and '+(off.length - OFF_MAX)+' more' : '')+'</div>' : '';
    const tg = (act, vals, cur, label)=> '<div class="toggle-row" role="group" aria-label="'+label+'">'+vals.map(([v, txt])=>
      '<button class="toggle'+(v===cur ? ' active' : '')+'" type="button" aria-pressed="'+(v===cur)+'" data-act="'+act+'" data-v="'+v+'" data-k="'+act+'-'+v+'">'+txt+'</button>').join('')+'</div>';
    const pending = chPending(), slow = Date.now() < CH.backoffUntil;
    const dis = !sel || !!pending || CH.sending || olBusy() || slow;
    const notes = [];
    if(pending) notes.push('One challenge at a time. Cancel the one to '+chEsc(chName(pending))+' to send another.');
    else if(slow) notes.push('Lichess asked to slow down. Try again in a minute.');
    else if(!fr.length) notes.push(friendsReady() ? 'You don&rsquo;t follow anyone on Lichess yet. Follow your friends there to challenge them here.'
      : 'Couldn&rsquo;t load your friends from Lichess. Trying again in a moment.');
    else if(!on.length) notes.push('No one you follow is online right now.');
    else if(!sel) notes.push('Pick an online friend above.');
    return '<div class="panel ch-box" id="ch-send"><div class="ch-box-head"><h2 class="ch-box-title">Challenge a friend</h2></div>'
      +'<div class="field"><div class="field-label">Friend</div><div class="ch-friends">'+on.map(row).join('')+'</div>'+offLine+'</div>'
      +'<div class="field"><div class="field-label">Time control</div>'+tg('tc', CH_TCS.map(x=> [x, x]), chPref.tc, 'Time control')+'</div>'
      +'<div class="field"><div class="field-label">Rated</div>'+tg('rated', [['casual', 'Casual'], ['rated', 'Rated']], chPref.rated ? 'rated' : 'casual', 'Rated')+'</div>'
      +'<div class="field"><div class="field-label">Play as</div>'+tg('color', [['random', 'Random'], ['white', 'White'], ['black', 'Black']], chPref.color, 'Play as')+'</div>'
      +'<div class="ch-send-row"><button class="btn btn-primary" type="button" data-act="send" data-k="send"'+(dis ? ' disabled' : '')+'>'
      +(CH.sending ? 'Sending&hellip;' : sel ? 'Send challenge to '+chEsc(sel.name) : 'Send challenge')+'</button>'
      +notes.map(x=> '<div class="ch-note">'+x+'</div>').join('')+(CH.err ? '<div class="ch-err" role="alert">'+chEsc(CH.err)+'</div>' : '')+'</div></div>';
  }
  // Lichess fills its new-token form from ?scopes[]=...&description= (lila, app/controllers/OAuthToken.scala, create)
  function chNewTokenUrl(){ return 'https://lichess.org/account/oauth/token/create?'+LI_ALL_SCOPES.map(s=> 'scopes[]='+encodeURIComponent(s)).join('&')+'&description=Chess+Arcade'; }
  function chTokenBox(){
    const btns = '<div class="btn-row"><button class="btn btn-primary" type="button" data-act="newtoken" data-k="newtoken">Make a new token on Lichess</button>'
      +'<button class="btn btn-ghost" type="button" data-act="settings" data-k="settings">Open Settings</button></div>';
    const box = (title, body)=> '<div class="panel ch-box" id="ch-token"><div class="ch-box-head"><h2 class="ch-box-title">'+title+'</h2></div>'+body+'</div>';
    const made = 'it opens Lichess with every permission Chess Arcade uses already checked.';
    if(CH.state==='off') return box('Connect Lichess first', '<div class="ch-fix">Challenges are sent and played with your Lichess account. Make a token with the button below: '+made+' Then paste it in Settings.</div>'+btns);
    if(CH.state==='bad') return box('Lichess no longer accepts your token', '<div class="ch-fix">It may have been deleted on Lichess, or it ran out. Make a new one with the button below: '+made+' Then paste it in Settings in place of the old one.</div>'+btns);
    if(CH.state==='scope'){
      const m = CH.missing;
      return box('Your Lichess token needs '+(m.length===1 ? 'one more permission' : m.length+' more permissions'),
        '<ul class="ch-scopes">'+m.map(s=> '<li><b>'+chEsc(s)+'</b> to '+chEsc(CH_SCOPE_WHY[s] || '')+'</li>').join('')+'</ul>'
        +'<div class="ch-fix">Make a new token with the button below: '+made+' Then paste the new token in Settings in place of the old one.</div>'+btns);
    }
    return box('Checking your Lichess token&hellip;', '<div class="ch-fix">One moment.</div>');
  }
  function chViewHtml(){
    if(CH.state!=='ok') return chTokenBox();
    const n = chCount(), ins = chInList().map(chInRow).join(''), outs = chOutRows();
    return '<div class="ch-cols"><div class="ch-col">'
      +'<div class="panel ch-box" id="ch-in"><div class="ch-box-head"><h2 class="ch-box-title">Incoming</h2>'+(n ? '<span class="pd-count">'+n+'</span>' : '')+'</div>'
      +(ins || '<div class="ch-empty">Nothing waiting. A challenge a friend sends shows up here.</div>')+'</div>'
      +'<div class="panel ch-box" id="ch-out"><div class="ch-box-head"><h2 class="ch-box-title">Sent</h2></div>'+(outs || '<div class="ch-empty">Nothing sent.</div>')+'</div>'
      +'</div>'+chSendBox()+'</div>';
  }
  // drawn only when something changed; the focus stays on the same control across a redraw
  function chRenderView(force){
    const body = document.getElementById('ch-body');
    if(!body || currentView!=='challenges') return;
    const html = chViewHtml();
    if(!force && body._chHtml===html) return;
    const a = document.activeElement, key = a && body.contains(a) ? a.getAttribute('data-k') : null;
    body.innerHTML = html; body._chHtml = html;
    if(key){ const b = body.querySelector('[data-k="'+CSS.escape(key)+'"]'); if(b && !b.disabled) b.focus({ preventScroll:true }); }
    chPlaceMenu();
  }
  // the reason menu hangs from its Decline button
  function chPlaceMenu(){
    const m = document.querySelector('#ch-body .ch-menu');
    if(!m) return;
    const row = m.parentElement, b = row.querySelector('.ch-decline');
    if(!b) return;
    m.style.left = Math.max(4, Math.min(b.offsetLeft, row.clientWidth - m.offsetWidth - 4))+'px';
    m.style.top = (b.offsetTop + b.offsetHeight + 6)+'px';
  }
  function chShown(){
    chRenderView(true);
    chRefresh(true);
  }
  // See it: Challenges with that row in the middle of the screen, lit for a moment
  function chJump(id, focus){
    clearTimeout(CH.hiT);
    CH.hi = id;
    chRenderView();
    requestAnimationFrame(()=>{
      const row = document.querySelector('#ch-body [data-row="'+CSS.escape(id)+'"]');
      if(!row) return;
      row.scrollIntoView({ block:'center' });
      const b = focus && row.querySelector('.ch-acts button:not([disabled])');      // Accept, else Open on Lichess or Decline
      if(b) b.focus({ preventScroll:true });
    });
    CH.hiT = setTimeout(()=>{ CH.hi = ''; chRenderView(); }, 1800);
  }
  function chOpen(id, focus){
    if(currentView!=='challenges') showView('challenges');
    if(id) chJump(id, focus);
  }

  // ---- answering ----
  // token: the one a sent challenge went out with (a token change cancels it with the old one), else today's
  async function chPost(path, form, token){
    const tok = token || getLichessToken(), now = tok===getLichessToken();
    const body = form ? new URLSearchParams(form) : undefined;
    const headers = { Authorization:'Bearer '+tok };
    if(body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
    const res = await fetch('https://lichess.org'+path, { method:'POST', headers, body, cache:'no-store', signal:liSignal(LI_WAIT_MS) });
    if(now && (res.status===401 || res.status===403)) liTokenDrop();
    if(now && res.status===429) CH.backoffUntil = Date.now() + 60000;
    return res;
  }
  function chFirstText(v){
    if(typeof v==='string') return v;
    if(Array.isArray(v)){ for(const x of v){ const t = chFirstText(x); if(t) return t; } return ''; }
    if(v && typeof v==='object'){ for(const k in v){ const t = chFirstText(v[k]); if(t) return t; } }
    return '';
  }
  async function chErrText(res){
    let t = '';
    try{ const j = await res.json(); t = chFirstText(j && (j.error!=null ? j.error : j)); }catch(e){}
    return (t || 'error '+res.status).slice(0, 200);
  }
  // your own waiting challenges are canceled first (one game at a time): before an accept, or another game going live
  async function chCancelMine(except){
    const ids = new Set(CH.out.map(c=> c.id));
    const s = CH.sent;
    if(s){
      if(s.id) ids.delete(s.id);
      if(except && s.id===except){ s.closing = true; CH.sent = null; }      // the game that went live is this one
      else await chDropSent(s);
    }
    ids.delete(except || '');
    for(const id of ids){ if(id){ CH.answered[id] = Date.now(); try{ await chPost('/api/challenge/'+encodeURIComponent(id)+'/cancel'); }catch(e){} } }
    CH.out = CH.out.filter(c=> c.id===except);
  }
  // A sent challenge given up here is canceled on Lichess too: dropping its kept-alive connection alone leaves it open
  // for 20 s, long enough for the friend to accept a game no one is watching. One still being sent is canceled as soon
  // as its id arrives (chSentLine), or let go after a while if it never does. s.token: the token it went out with.
  async function chDropSent(s){
    if(!s) return;
    s.closing = true;
    if(CH.sent===s) CH.sent = null;
    if(!s.id){ clearTimeout(s.dropT); s.dropT = setTimeout(()=>{ if(!s.id) liKeepAlive.close(); }, LI_WAIT_MS); return; }
    clearTimeout(s.dropT);
    liKeepAlive.close();
    CH.answered[s.id] = Date.now();
    try{ await chPost('/api/challenge/'+encodeURIComponent(s.id)+'/cancel', null, s.token); }catch(e){}
  }
  async function chAccept(id, from){
    const c = CH.in.find(x=> x.id===id);
    if(!c || CH.accepting || olBusy() || chWhyNot(c) || !chLive(c)) return;
    CH.accepting = id; delete CH.notes[id]; chDraw();
    let started = false;
    try{
      await chCancelMine();
      let res = null, msg = '';
      try{ res = await chPost('/api/challenge/'+encodeURIComponent(id)+'/accept'); }catch(e){ msg = 'Chess Arcade couldn\u2019t reach Lichess.'; }
      if(res && res.ok){
        CH.answered[id] = Date.now();
        CH.in = CH.in.filter(x=> x.id!==id);
        CH.accepting = '';
        started = true;
        olStartChallengeGame(id, { name:chName(c.challenger), color:chYouPlay(c) || null, terms:chTermsOf(c, true), c });
        return;
      }
      if(res && res.status===404){ CH.in = CH.in.filter(x=> x.id!==id); CH.gone[id] = c; }    // canceled before it got there
      // Lichess turned it down (a 4xx): its words, and Open on Lichess
      else if(res && res.status >= 400 && res.status < 500 && res.status!==429){ msg = await chErrText(res); CH.notes[id] = { kind:'failed', text:msg, c, at:Date.now() }; }
      // no answer (a 5xx, a 429, the network, a timeout): it's still open on Lichess, so Accept stays
      else CH.notes[id] = { kind:'err', c, at:Date.now(), text: !res ? 'Not accepted: '+msg+' Try again.'
        : res.status===429 ? 'Not accepted: Lichess asked to slow down. Try again in a minute.' : 'Not accepted: Lichess didn\u2019t answer. Try again.' };
    }finally{
      CH.accepting = '';
      chDraw();
      if(!started && from==='banner') chOpen(id);
    }
  }
  async function chDecline(id, reason){
    CH.menu = '';
    const c = CH.in.find(x=> x.id===id);
    chDraw();
    let res = null;
    try{ res = await chPost('/api/challenge/'+encodeURIComponent(id)+'/decline', reason ? { reason } : null); }catch(e){}
    if(res && (res.ok || res.status===404)){ CH.answered[id] = Date.now(); CH.in = CH.in.filter(x=> x.id!==id); delete CH.gone[id]; delete CH.notes[id]; }
    else if(c) CH.notes[id] = { kind:'err', text:'Not declined: '+(res ? await chErrText(res) : 'Chess Arcade couldn\u2019t reach Lichess.'), c, at:Date.now() };
    chDraw();
    const f = document.querySelector('#ch-body [data-act="send"]') || document.querySelector('#ch-body .back-link');
    if(f && document.activeElement===document.body) f.focus({ preventScroll:true });
  }
  async function chCancel(id){
    const s = CH.sent;
    if(s && (s.id===id || !s.id)){
      const p = chDropSent(s);
      chDraw();
      await p;
    } else if(id){
      CH.answered[id] = Date.now();
      try{ await chPost('/api/challenge/'+encodeURIComponent(id)+'/cancel'); }catch(e){}
    }
    CH.out = CH.out.filter(c=> c.id!==id);
    chDraw();
    chRefresh();
  }
  // another game went live (a seek, the AI, the other device): a challenge you sent and still wait on is canceled
  function chGameLive(gameId){
    if((CH.sent && CH.sent.id!==gameId) || CH.out.some(c=> c.id!==gameId)) chCancelMine(gameId).then(chDraw);
  }

  // ---- sending: the held response of a sent challenge (POST /api/challenge/{user} with keepAliveStream) ----
  // Lichess keeps the challenge open while the response is held, and ends it with {"done":"accepted"|"declined"|
  // "canceled"}. A module of its own, not roundOl and not an onLeavePlay hook: it lives across every screen until it ends.
  const liKeepAlive = (()=>{
    let ctrl = null, gen = 0;
    return {
      // resolves once the response is over: { status, res (not ok), dropped, aborted }
      async open(url, opts, onLine){
        this.close();
        const g = ++gen, c = new AbortController();
        ctrl = c;
        let res;
        try{ res = await fetch(url, Object.assign({}, opts, { signal:c.signal })); }
        catch(e){ if(ctrl===c) ctrl = null; return { status:0, aborted:g!==gen || (e && e.name==='AbortError') }; }
        if(!res.ok){ if(ctrl===c) ctrl = null; return { status:res.status, res }; }
        const reader = res.body.getReader(), dec = new TextDecoder();
        let buf = '';
        const take = (line)=>{ line = line.trim(); if(!line) return; let o = null; try{ o = JSON.parse(line); }catch(e){} if(o && g===gen) onLine(o); };
        try{
          for(;;){
            const { done, value } = await reader.read();
            if(done) break;
            buf += dec.decode(value, { stream:true });
            let i;
            while((i = buf.indexOf('\n')) >= 0){ const line = buf.slice(0, i); buf = buf.slice(i + 1); take(line); }
          }
          take(buf);
          return { status:200, aborted:g!==gen };
        }catch(e){ return { status:200, dropped:true, aborted:g!==gen || (e && e.name==='AbortError') }; }
        finally{ if(ctrl===c) ctrl = null; }
      },
      close(){ gen++; if(ctrl){ try{ ctrl.abort(); }catch(e){} ctrl = null; } },
      get held(){ return !!ctrl; }
    };
  })();
  function chCanSend(){ return CH.state==='ok' && !chPending() && !CH.sending && !olBusy() && Date.now() >= CH.backoffUntil; }
  // user {id, name}; terms {limit (s), inc (s), rated, color: yours}
  async function chSend(user, terms){
    if(!chCanSend() || !user || !user.id) return;
    CH.err = ''; CH.sending = true;
    for(const id in CH.notes) if(CH.notes[id].kind==='declined') delete CH.notes[id];
    const s = { id:'', user:{ id:String(user.id).toLowerCase(), name:user.name || user.id }, terms, c:null, closing:false, done:'', token:getLichessToken() };
    CH.sent = s;
    chDraw();
    const body = new URLSearchParams();
    body.set('clock.limit', String(terms.limit)); body.set('clock.increment', String(terms.inc));
    body.set('rated', String(!!terms.rated)); body.set('color', terms.color || 'random'); body.set('keepAliveStream', 'true');
    const r = await liKeepAlive.open('https://lichess.org/api/challenge/'+encodeURIComponent(s.user.id), { method:'POST', cache:'no-store',
      headers:{ Authorization:'Bearer '+s.token, 'Content-Type':'application/x-www-form-urlencoded' }, body }, (o)=> chSentLine(s, o));
    CH.sending = false;
    if(CH.sent===s && !s.closing){
      if(r.res){
        CH.sent = null;
        if(r.status===429){ CH.backoffUntil = Date.now() + 60000; CH.err = 'Not sent. Lichess asked to slow down: try again in a minute.'; }
        else if(r.status===401 || r.status===403){ liTokenDrop(); CH.err = 'Not sent. Lichess turned your token down: check it in Settings.'; }
        else CH.err = 'Not sent. Lichess said: \u201c'+await chErrText(r.res)+'\u201d';
      } else if(r.status===0 && !r.aborted){ CH.sent = null; CH.err = 'Not sent: Chess Arcade couldn\u2019t reach Lichess.'; }
      else if(!s.done) CH.sent = null;        // the connection dropped: the challenge goes with it, and so does the row
    }
    chDraw();
    if(!s.done || s.done==='canceled') chRefresh();
  }
  function chSentLine(s, o){
    if(s.closing){        // given up here before its id came: canceled on Lichess now
      const c = o.challenge && o.challenge.id ? o.challenge : (o.id ? o : null);
      if(c && !s.id && !o.done){ s.id = c.id; chDropSent(s); }
      return;
    }
    if(CH.sent!==s) return;
    if(o.done){
      s.done = String(o.done);
      CH.sent = null; CH.sending = false;
      if(s.done==='accepted' && s.id){
        olStartChallengeGame(s.id, { name:s.user.name, color:s.terms.color!=='random' ? s.terms.color : null, terms:s.terms, c:chSentC(s) });
      } else if(s.done==='declined' && s.id){
        CH.notes[s.id] = { kind:'declined', text:'', c:chSentC(s), at:Date.now() };
        chDeclineWhy(s.id);
      }
      chDraw();
      return;
    }
    const c = o.challenge && o.challenge.id ? o.challenge : (o.id ? o : null);
    if(c && !s.id){ s.id = c.id; s.c = Object.assign({ direction:'out' }, c); CH.sending = false; chDraw(); }
  }
  // the reason they gave, in Lichess's words
  async function chDeclineWhy(id){
    try{
      const res = await fetch('https://lichess.org/api/challenge/'+encodeURIComponent(id)+'/show', { headers:{ Authorization:'Bearer '+getLichessToken() }, cache:'no-store' });
      if(!res.ok) return;
      const c = await res.json(), n = CH.notes[id];
      if(n && c && c.declineReason){ n.text = String(c.declineReason).slice(0, 160); chDraw(); }
    }catch(e){}
  }
  // a friend game that just ended: the same terms to the same friend (never a public seek), waiting in Sent
  function chAgain(friend, terms){
    if(currentView!=='challenges') showView('challenges');
    if(chCanSend()) chSend(friend, terms);
    else chRenderView(true);
  }

  // ---- a friend game on Play Online's board ----
  // The game id is the challenge id. The screen changes first (the leave hooks stop a drill's clock, close the review and
  // its engine), then roundOl is built as a new game (the VS splash, not "RECONNECTING") and the game's own stream opens.
  // Your color comes from the game (gameFull's white/black id against your own id, olOnGameFull). No event stream: a
  // seek's eventStreamHandle is never touched.
  function olStartChallengeGame(id, o){
    o = o || {};
    if(chBn && chBn.id===id) chBannerHide(); else chBannerHold();    // another friend's banner waits for the game's end
    olEndClose(false);
    olTeardown();
    showView('play-online');
    const gen = ++olGeneration;
    roundOl = { phase:'connecting', gameId:id, color:o.color || null, state:null,
      wtime:0, btime:0, winc:0, binc:0, status:'created', winner:null,
      wdraw:false, bdraw:false, lastMoveCount:0, whiteName:'White', blackName:'Black',
      clockTimer:null, eventStreamHandle:null, seekHandle:null, gameStreamHandle:null,
      manualFlip:false, viewPly:null, isResume:false, challenge:{ id, name:o.name || '', terms:o.terms || null, c:o.c || null } };
    hraTick();
    clearMarksObj(marksOl);
    olSetPhaseSeeking();
    document.getElementById('ol-seek-controls').style.display = 'none';
    document.getElementById('ol-hud-mode-text').textContent = 'STARTING';
    const w = 'Starting your game'+(o.name ? ' with '+o.name : '')+'\u2026';
    document.getElementById('ol-hud-round').textContent = w;
    document.getElementById('ol-prompt-hint').textContent = w;
    olStatusEl.textContent = w;
    olOpenGameStream(gen);
  }
  // A game whose id is a challenge you sent (Lichess gives the game the challenge's id) is that friend game, even when it
  // arrives through a seek's event stream and the keepAlive's {"done":"accepted"} never came (its connection dropped):
  // "Challenge <name> again" after it, never a public seek
  function chClaimGame(R){
    const id = R && R.gameId, s = CH.sent;
    if(!id) return;
    let c = null, terms = null, name = '';
    if(s && s.id===id){ c = chSentC(s); terms = s.terms; name = s.user.name; s.closing = true; CH.sent = null; CH.sending = false; liKeepAlive.close(); }
    else { c = CH.out.find(x=> x.id===id) || null; if(c){ terms = chTermsOf(c, false); name = chName(c.destUser); } }
    if(!c) return;
    CH.answered[id] = Date.now();
    CH.out = CH.out.filter(x=> x.id!==id);
    R.challenge = { id, name, terms, c };
    chDraw();
  }
  // the game's stream wouldn't open: back to Challenges, the reason on its row, with Open on Lichess
  function chStartFailed(ch, msg){
    const c = ch.c || { id:ch.id, direction:'in', challenger:{ id:ch.name, name:ch.name }, timeControl:{ type:'clock' } };
    CH.notes[ch.id] = { kind:'failed', text:msg || 'the game didn\u2019t open', c, at:Date.now() };
    chOpen(ch.id);
  }
  // the friend on the other side of a game that came from a challenge
  function olFriendOf(R){
    if(!R || !R.challenge || !R.full) return null;
    const s = R.full[R.color==='white' ? 'black' : 'white'];
    return s && s.id && s.ai==null ? { id:String(s.id).toLowerCase(), name:s.name || s.id } : null;
  }

  // ---- the banner: a friend's new challenge on any other screen ----
  // Once per challenge (CH_SEEN_KEY keeps the ids across a reload). Never during a live game or a seek, under an
  // overlay or on a hidden page: held, and shown again once that's over if the challenge is still open (seen is kept
  // apart from on screen). Never with Challenges on screen (the row is right there), never over the board, the move
  // controls, the corner buttons or the friends pill (chBannerSpot, checked again whenever the screen under it changes;
  // held while no spot is clear), and it never takes the focus or a key (Escape only from inside it; Space and Enter on
  // its buttons stop there). A screen reader hears it from #ch-bn-say.
  let chSeen = (()=>{ try{ return new Set(JSON.parse(localStorage.getItem(CH_SEEN_KEY) || '[]')); }catch(e){ return new Set(); } })();
  function chSeenAdd(id){
    if(chSeen.has(id)) return;
    chSeen.add(id);
    try{ localStorage.setItem(CH_SEEN_KEY, JSON.stringify([...chSeen].slice(-60))); }catch(e){}
  }
  let chBn = null;          // { id, c, shown } the challenge on the banner: on screen, or held (a game, an overlay, no clear spot)
  const chBnEl = document.getElementById('ch-banner'), chBnSayEl = document.getElementById('ch-bn-say');
  let chBnFrom = null;      // where the focus came into the banner from (it goes back there when the banner goes)
  function chBnFocusBack(){
    if(!chBnEl || !chBnEl.contains(document.activeElement)) return;
    const f = chBnFrom;
    if(f && f.isConnected && f.getClientRects().length) f.focus({ preventScroll:true });
    else document.activeElement.blur();          // it came from nowhere (a tap): nowhere it goes, never onto a key's target
  }
  // dropped: Later, Escape, See it, Accept, or the challenge gone or on its row in Challenges
  function chBannerHide(){
    chBnFocusBack();
    chBn = null; chBnFrom = null;
    if(chBnEl){ chBnEl.hidden = true; chBnEl._spot = null; chBnEl.classList.remove('ch-bn-in'); }
    if(chBnSayEl){ clearTimeout(chBnSayT); chBnSayEl.textContent = ''; }
    chBnWatch();
  }
  // held: off the screen for now, back once nothing blocks it
  function chBannerHold(){
    if(chBnEl && !chBnEl.hidden){ chBnFocusBack(); chBnEl.hidden = true; }
    chBnWatch();
  }
  function chBannerBlocked(){
    return CH.state!=='ok' || currentView==='challenges' || olBusy() || document.hidden
      || (currentView==='play-online' && !!roundOl && roundOl.phase==='ended' && !roundOl.endDone)    // the result box, still to come or open
      || !!document.querySelector('.modal-overlay.active, .next-overlay.active, .vs-overlay.active');
  }
  let chBnLast = 0;
  function chBannerCheck(){
    if(!chBnEl) return;
    chBnLast = performance.now();
    if(currentView==='challenges' && CH.state==='ok') CH.in.forEach(c=> chSeenAdd(c.id));     // seen on their rows
    // canceled, expired, accepted elsewhere; on its row in Challenges; no token to answer it with: dropped
    if(chBn && (currentView==='challenges' || CH.state!=='ok' || !CH.in.some(c=> c.id===chBn.id && chLive(c)))) chBannerHide();
    if(chBannerBlocked()){ chBannerHold(); return; }
    if(!chBn){
      const c = CH.in.find(x=> chLive(x) && !chSeen.has(x.id));
      if(!c){ chBnEl.hidden = true; return; }
      chBn = { id:c.id, c, shown:false };
      chBannerFill(c);
    }
    chBannerPlace();
    chBnWatch();
  }
  // the terms as the banner shows them: "5+3 Rated, you play Black"
  function chBnTerms(c){
    const col = chYouPlay(c), why = chWhyNot(c);
    const v = c.variant && c.variant.key && c.variant.key!=='standard' ? (c.variant.name || c.variant.key)+' ' : '';
    return v+chTcText(c)+' '+(c.rated ? 'Rated' : 'Casual')+', '+(col ? 'you play '+(col==='white' ? 'White' : 'Black') : 'random color')+(why ? '. '+why : '');
  }
  function chBannerFill(c){
    const u = c.challenger || {}, why = chWhyNot(c);
    const who = document.getElementById('ch-bn-who'), terms = document.getElementById('ch-bn-terms');
    who.innerHTML = chEsc(chName(u))+' challenges you '+(u.rating ? '<span class="ch-rating">'+chEsc(c.perf && c.perf.name ? c.perf.name+' ' : '')+u.rating+(u.provisional ? '?' : '')+'</span>' : '');
    terms.textContent = chBnTerms(c);
    document.getElementById('ch-bn-accept').hidden = !!why;
  }
  // said once, when it first shows: emptied, then filled a moment later (a live region is read on a change)
  let chBnSayT = 0;
  function chBnSay(c){
    if(!chBnSayEl) return;
    clearTimeout(chBnSayT);
    chBnSayEl.textContent = '';
    const t = chName(c.challenger)+' challenges you: '+chBnTerms(c)+(/\.$/.test(chBnTerms(c)) ? '' : '.');
    chBnSayT = setTimeout(()=>{ chBnSayEl.textContent = t; }, 120);
  }
  // While a banner waits it is looked at again. On screen: whenever the screen or the friends' list under it changes (a
  // tray filling in, a tab switching, the list opening), at once and then at most every 200 ms, so it moves off (or is
  // held) before it sits on anything. Held: once a second (an overlay or a game's result box closing, a spot clearing).
  // An overlay opening or closing (Settings, a game's result box, the VS splash) is looked at at once too. Nothing while
  // the page is hidden.
  let chBnMo = null, chBnRo = null, chBnOn = null, chBnTick = 0, chBnObsT = 0, chBnOvMo = null, chBnOvOn = false;
  function chBnObserved(){
    if(chBnObsT) return;
    const wait = chBnLast + 200 - performance.now();
    if(wait <= 0) chBannerSoon();
    else chBnObsT = setTimeout(()=>{ chBnObsT = 0; chBannerSoon(); }, wait);
  }
  function chBnWatch(){
    const on = chBn && !chBnEl.hidden ? (views[currentView] || null) : null;
    if(on!==chBnOn){
      if(chBnMo) chBnMo.disconnect();
      if(chBnRo) chBnRo.disconnect();
      chBnOn = on;
      if(on){
        if(!chBnMo) chBnMo = new MutationObserver(chBnObserved);
        if(!chBnRo && typeof ResizeObserver==='function') chBnRo = new ResizeObserver(chBnObserved);
        const opt = { subtree:true, childList:true, attributes:true, attributeFilter:['class', 'hidden', 'style', 'open', 'aria-selected', 'aria-expanded'] };
        chBnMo.observe(on, opt);
        const fw = document.getElementById('friends-widget');
        if(fw) chBnMo.observe(fw, opt);
        if(chBnRo) chBnRo.observe(on);
      }
    }
    if(!!chBn!==chBnOvOn){
      chBnOvOn = !!chBn;
      if(!chBnOvMo) chBnOvMo = new MutationObserver(chBannerSoon);
      chBnOvMo.disconnect();
      if(chBnOvOn) document.querySelectorAll('.modal-overlay, .next-overlay, .vs-overlay').forEach(el=> chBnOvMo.observe(el, { attributes:true, attributeFilter:['class'] }));
    }
    clearTimeout(chBnTick);
    if(chBn && chBnEl.hidden && !document.hidden) chBnTick = setTimeout(chBannerCheck, 1000);
  }
  // What the banner must never cover: the corner buttons, the friends pill (its list too, open), the other fixed widgets
  // and the logo; the screen's board (with its coordinates); and on a play screen (a drill, the review, Play Online) its
  // clock bar and every control on it, whole groups of them (a tray, a row of toggles, the tabs). A control scrolled
  // inside a box counts only where it shows. tier (chBannerSpot tries each in turn, the first with a clear spot wins):
  //   0  the board's whole frame and the moves of a move list kept clear too
  //   1  the frame's empty edge allowed, 8px off the squares and the coordinates (a drill whose frame fills the width)
  // The moves of a move list are never covered (the user, 2026-11-03: on an upright iPad or a phone the review has no
  // other clear spot, so the banner waits until you leave it), nor Puzzle Rush's clock, score, strikes, prompt and turn
  // badge (the user, 2026-11-03: a timed drill; on a phone the banner waits for the rush to end).
  const CH_KEEP_PLAY = 'button, input, select, textarea, a[href], [role="button"], [role="tab"], [role="switch"], [role="group"], [role="tablist"], [role="toolbar"], '
    + '.toggle, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"]), .timer-track';
  function chKeepClear(tier){
    tier = tier || 0;
    const out = [], vw = document.documentElement.clientWidth, vh = window.innerHeight, clips = new Map();
    // the scrolling box a control sits in, if any (its parent's, looked up once per parent)
    const clipOf = (el)=>{
      const p = el.parentElement;
      if(!p) return null;
      if(clips.has(p)) return clips.get(p);
      let c = null;
      for(let e = p, i = 0; e && e!==document.body && e!==document.documentElement && i < 8; e = e.parentElement, i++){
        if((e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) && getComputedStyle(e).overflow!=='visible'){
          const r = e.getBoundingClientRect(); c = { l:r.left, t:r.top, r:r.right, b:r.bottom }; break;
        }
      }
      clips.set(p, c);
      return c;
    };
    const add = (el, pad, clip)=>{
      if(!el) return;
      const k = clip ? clipOf(el) : null;
      for(const r of el.getClientRects()){
        if(!r.width || !r.height) continue;
        const l = k ? Math.max(r.left, k.l) : r.left, t = k ? Math.max(r.top, k.t) : r.top, rr = k ? Math.min(r.right, k.r) : r.right, b = k ? Math.min(r.bottom, k.b) : r.bottom;
        if(rr > l && b > t && rr > 0 && b > 0 && l < vw && t < vh) out.push({ l:l - pad, t:t - pad, r:rr + pad, b:b + pad });
      }
    };
    ['home-fab', 'settings-fab', 'ib-fab', 'ib-tab', 'ib', 'friends-widget', 'spotify-widget', 'lichess-activity-widget', 'plaque-logo-wrap', 'pull-refresh-indicator'].forEach(id=> add(document.getElementById(id), 8));
    const v = views[currentView];
    if(v){
      v.querySelectorAll('.board, .board-col').forEach(el=> add(el, 8));
      if(tier < 1) v.querySelectorAll('.board-frame').forEach(el=> add(el, 4));
      if(currentView.indexOf('play')===0){
        v.querySelectorAll(CH_KEEP_PLAY).forEach(el=> add(el, 4, true));
        v.querySelectorAll('.mv-san:not(:empty)').forEach(el=> add(el, 2, true));
        if(currentView==='play-rush') v.querySelectorAll('.hud, .rush-turn-badge, .rush-card, .arcade-prompt').forEach(el=> add(el, 4));
      }
    }
    return out;
  }
  // the banner's shape for a spot: stacked (360 wide, or as wide as a desktop's side gutter), one row (a band too low
  // for the stack), or slim (260 wide, beside a board)
  function chBannerShape(mode){
    const el = chBnEl, vw = document.documentElement.clientWidth, gutter = wrapEl.getBoundingClientRect().left - 32;
    el.classList.toggle('ch-bn-row', mode==='row');
    el.style.width = (mode==='row' ? Math.min(680, vw - 32) : mode==='slim' ? 260 : gutter >= 280 ? Math.min(360, Math.floor(gutter)) : Math.min(360, vw - 32))+'px';
    return { w:el.offsetWidth, h:el.offsetHeight };
  }
  function chSpotClear(keep, l, t, w, h){
    const vw = document.documentElement.clientWidth, vh = window.innerHeight, m = 12;
    return l >= m && t >= m && l + w <= vw - m && t + h <= vh - m && !keep.some(k=> k.l < l + w && l < k.r && k.t < t + h && t < k.b);
  }
  // the last spot while it stays clear (in its own tier); else the lowest clear one (the corners first, then across),
  // in the first tier and shape that has one; none: held until one clears (a scroll, a resize, another screen, the
  // screen changing under it)
  function chBannerSpot(){
    const el = chBnEl, vw = document.documentElement.clientWidth, vh = window.innerHeight, keeps = [];
    const keepOf = (tier)=> keeps[tier] || (keeps[tier] = chKeepClear(tier));
    if(el._spot){
      const [mode, l, t, tier] = el._spot, z = chBannerShape(mode);
      if(chSpotClear(keepOf(tier), l, t, z.w, z.h)) return { left:l, top:t };
    }
    for(const tier of [0, 1]){
      const keep = keepOf(tier);
      for(const mode of vw >= 560 ? ['stack', 'row', 'slim'] : ['stack']){
        const { w, h } = chBannerShape(mode);
        for(let t = vh - 16 - h; t >= 12; t -= 4){
          const band = keep.filter(k=> k.t < t + h && t < k.b);
          const free = (l)=> l >= 12 && l + w <= vw - 12 && !band.some(k=> k.l < l + w && l < k.r);
          const xs = [16, vw - 16 - w, Math.round((vw - w) / 2)].concat(band.map(k=> Math.ceil(k.r)));
          let l = xs.find(free);
          if(l==null) for(let x = 12; x + w <= vw - 12; x += 12) if(free(x)){ l = x; break; }
          if(l!=null){ el._spot = [mode, l, t, tier]; return { left:l, top:t }; }
        }
      }
    }
    el._spot = null;
    chBannerShape('stack');
    return null;
  }
  function chBannerPlace(){
    const el = chBnEl;
    if(!chBn) return;
    const was = el.hidden;
    if(was){ el.style.visibility = 'hidden'; el.hidden = false; }
    const spot = chBannerSpot();
    el.style.visibility = '';
    if(!spot){ if(!was) chBnFocusBack(); el.hidden = true; return; }      // held: nowhere clear right now
    el.style.left = spot.left+'px'; el.style.top = spot.top+'px';
    if(!chBn.shown){ chBn.shown = true; chSeenAdd(chBn.id); el.classList.remove('ch-bn-in'); void el.offsetWidth; el.classList.add('ch-bn-in'); chBnSay(chBn.c); }
  }
  let chBnRaf = 0;
  function chBannerSoon(){ if(chBnRaf) return; chBnRaf = requestAnimationFrame(()=>{ chBnRaf = 0; chBannerCheck(); }); }
  if(chBnEl){
    document.getElementById('ch-bn-accept').addEventListener('click', ()=>{ if(chBn) chAccept(chBn.id, 'banner'); });
    document.getElementById('ch-bn-see').addEventListener('click', ()=>{ if(!chBn) return; const id = chBn.id; chBannerHide(); chOpen(id, true); });
    document.getElementById('ch-bn-later').addEventListener('click', ()=>{ chBannerHide(); chBannerSoon(); });    // stays in Challenges and the count
    chBnEl.addEventListener('keydown', (e)=>{
      if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); chBannerHide(); chBannerSoon(); }
      else if(e.key===' ' || e.key==='Enter') e.stopPropagation();       // its own buttons only, never a drill's key (Ghosts' Space)
    });
    chBnEl.addEventListener('focusin', (e)=>{ const f = e.relatedTarget; if(f && !chBnEl.contains(f)) chBnFrom = f; });
  }
  // a scroll moves the screen under it: off at once if its spot stops being clear, a new spot once the scroll settles
  let chBnScrollT = 0, chBnScrollRaf = 0;
  window.addEventListener('scroll', ()=>{
    if(!chBn) return;
    if(!chBnScrollRaf) chBnScrollRaf = requestAnimationFrame(()=>{
      chBnScrollRaf = 0;
      const el = chBnEl;
      if(!el.hidden && el._spot && !chSpotClear(chKeepClear(el._spot[3]), el._spot[1], el._spot[2], el.offsetWidth, el.offsetHeight)) chBannerHold();
    });
    clearTimeout(chBnScrollT); chBnScrollT = setTimeout(chBannerSoon, 150);
  }, { passive:true });
  window.addEventListener('resize', ()=>{ if(chBn) chBannerSoon(); });

  // ---- the screen's controls ----
  const chViewEl = document.getElementById('view-challenges');
  chViewEl.addEventListener('click', (e)=>{
    const b = e.target.closest('[data-act]');
    if(!b || !chViewEl.contains(b) || b.disabled || b.getAttribute('aria-disabled')==='true') return;
    const act = b.dataset.act, id = b.dataset.id || '', v = b.dataset.v;
    if(act!=='decline' && act!=='reason' && CH.menu){ CH.menu = ''; chRenderView(); }
    if(act==='accept') chAccept(id, 'row');
    else if(act==='decline'){
      CH.menu = CH.menu===id ? '' : id;
      chRenderView();
      const first = document.querySelector('#ch-body .ch-menu [role="menuitem"]');
      if(first) first.focus({ preventScroll:true });
    }
    else if(act==='reason') chDecline(id, v);
    else if(act==='open'){ const c = CH.in.find(x=> x.id===id) || (CH.notes[id] && CH.notes[id].c) || {}; window.open(c.url || ('https://lichess.org/'+encodeURIComponent(id)), '_blank', 'noopener'); }
    else if(act==='cancel') chCancel(id);
    else if(act==='jump') chJump(id);
    else if(act==='friend'){ chPref.friend = id; chSavePrefs(); CH.err = ''; chRenderView(); }
    else if(act==='tc'){ chPref.tc = v; chSavePrefs(); chRenderView(); }
    else if(act==='rated'){ chPref.rated = v==='rated'; chSavePrefs(); chRenderView(); }
    else if(act==='color'){ chPref.color = v; chSavePrefs(); chRenderView(); }
    else if(act==='send'){
      const f = chFriends().find(x=> x.id===chPref.friend && x.online);
      if(f){ const t = chTc(chPref.tc); chSend({ id:f.id, name:f.name }, { limit:t.limit, inc:t.inc, rated:chPref.rated, color:chPref.color }); }
    }
    else if(act==='newtoken') window.open(chNewTokenUrl(), '_blank', 'noopener');
    else if(act==='settings') document.getElementById('settings-fab').click();
  });
  // the reason menu: arrows move (its items are out of the Tab order, as a menu's are), Escape closes it (back on its
  // Decline button), a Tab or a click elsewhere closes it
  chViewEl.addEventListener('keydown', (e)=>{
    if(!CH.menu) return;
    const items = [...document.querySelectorAll('#ch-body .ch-menu [role="menuitem"]')];
    const i = items.indexOf(document.activeElement);
    if(e.key==='Escape'){
      e.preventDefault(); e.stopPropagation();
      const id = CH.menu; CH.menu = ''; chRenderView();
      const b = document.querySelector('#ch-body [data-k="decline-'+CSS.escape(id)+'"]'); if(b) b.focus({ preventScroll:true });
    } else if((e.key==='ArrowDown' || e.key==='ArrowUp') && items.length){
      e.preventDefault();
      items[(i + (e.key==='ArrowDown' ? 1 : -1) + items.length) % items.length].focus({ preventScroll:true });
    }
  });
  // the focus moving out of it (a Tab) closes it: redrawn after the move, so the control it went to keeps the focus
  chViewEl.addEventListener('focusout', (e)=>{
    if(!CH.menu || !e.relatedTarget) return;
    setTimeout(()=>{
      const a = document.activeElement;
      if(!CH.menu || (a && a.closest && (a.closest('#ch-body .ch-menu') || a.closest('#ch-body .ch-decline')))) return;
      CH.menu = ''; chRenderView();
    }, 0);
  });
  document.addEventListener('pointerdown', (e)=>{
    if(!CH.menu || currentView!=='challenges') return;
    if(e.target.closest && (e.target.closest('#ch-body .ch-menu') || e.target.closest('#ch-body .ch-decline'))) return;
    CH.menu = ''; chRenderView();
  }, true);
  window.addEventListener('resize', ()=>{ if(CH.menu) chPlaceMenu(); });

  // ---- the doors ----
  document.getElementById('card-challenges').addEventListener('click', ()=> showView('challenges'));
  // home's options: the same handlers as the Play page's tiles
  document.querySelectorAll('#pd-opts [data-door]').forEach(b=> b.addEventListener('click', ()=> document.getElementById(b.dataset.door).click()));
  // the logo is a door to the Play page too (click, Enter, Space)
  const chLogo = document.getElementById('plaque-logo-wrap');
  chLogo.addEventListener('click', ()=> showView('hub'));
  chLogo.addEventListener('keydown', (e)=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); showView('hub'); } });

  // ---- home's option names: the skin's display face at one size (see the CSS) ----
  // read off a drill name (its arrow, sign or glow stay with the drill names); the largest size that fits every tile on
  // one line, down to 72% of the skin's own (12px at least); a face that still doesn't fit sets all five on two lines
  let pdFitDirty = true, pdFitRaf = 0;
  function pdFace(){
    const dn = document.querySelector('#card-kiss .drill-name'), card = document.getElementById('card-kiss');
    if(!dn || !card) return;
    const s = getComputedStyle(dn), cs = getComputedStyle(card), st = document.documentElement.style;
    const dfs = parseFloat(s.fontSize) || 20, uptown = document.documentElement.getAttribute('data-skin')==='uptown';
    const base = uptown ? 17 : Math.min(20, Math.round(dfs * .86));
    st.setProperty('--pd-ff', s.fontFamily);
    st.setProperty('--pd-tt', s.textTransform);
    st.setProperty('--pd-ls', s.letterSpacing==='normal' ? '0' : s.letterSpacing);
    st.setProperty('--pd-fv', s.fontVariant || 'normal');
    st.setProperty('--pd-opt-fs-base', base+'px');
    st.setProperty('--pd-box-fs', Math.min(21, Math.round(dfs * .92))+'px');
    st.setProperty('--pd-r', Math.round((parseFloat(cs.borderTopLeftRadius) || 0) * .7)+'px');
    st.setProperty('--pd-bw', cs.borderTopWidth);
    pdFitDirty = true;
  }
  function pdFit(){
    const opts = document.getElementById('pd-opts'), st = document.documentElement.style;
    if(!opts || !opts.offsetParent){ pdFitDirty = true; return null; }
    pdFitDirty = false;
    const base = parseFloat(st.getPropertyValue('--pd-opt-fs-base')) || 17, floor = Math.max(12, Math.round(base * .72));
    const names = [...opts.querySelectorAll('.pd-opt-name')];
    const over = ()=> names.some(n=> n.scrollWidth > n.clientWidth + .5);
    opts.classList.remove('two-line');
    let fs = base;
    st.setProperty('--pd-opt-fs', fs+'px');
    while(over() && fs > floor){ fs--; st.setProperty('--pd-opt-fs', fs+'px'); }
    if(over()){
      opts.classList.add('two-line'); fs = base; st.setProperty('--pd-opt-fs', fs+'px');
      while(over() && fs > 10){ fs--; st.setProperty('--pd-opt-fs', fs+'px'); }      // a single word wider than the tile
    }
    return { fs, base, twoLine:opts.classList.contains('two-line') };
  }
  function pdFitSoon(){ if(pdFitRaf) return; pdFitRaf = requestAnimationFrame(()=>{ pdFitRaf = 0; if(currentView==='menu') pdFit(); else pdFitDirty = true; }); }
  function pdRestyle(){ pdFace(); pdFitSoon(); }       // a skin change (applyLookPrefs)
  window.addEventListener('resize', ()=>{ pdFitDirty = true; pdFitSoon(); });
  try{ document.fonts.addEventListener('loadingdone', ()=>{ pdFace(); pdFitSoon(); }); }catch(e){}

  // showView: a screen came on
  function chOnView(name){
    if(name==='challenges') chShown();
    else if((name==='menu' || name==='hub') && Date.now() - CH.lastAsk > 2000) chRefresh();
    if(name==='menu' && pdFitDirty) pdFitSoon();
    if(chBnEl) chBnEl._spot = null;          // each screen gets its own best spot
    chBannerSoon();
  }
  // a token saved or disconnected in Settings
  function chTokenChanged(){
    chDropSent(CH.sent);            // canceled on Lichess with the token it went out with
    Object.assign(CH, { sent:null, in:[], out:[], gone:{}, notes:{}, answered:{}, err:'', backoffUntil:0, menu:'', missing:[], state:getLichessToken() ? 'wait' : 'off' });
    chBannerHide();
    chDraw();
    chRefresh(currentView==='challenges');
  }
  // back on screen: a look at once, unless one was just made (a quick run of tab or app switches is not a run of requests)
  document.addEventListener('visibilitychange', ()=>{
    if(document.hidden){ clearTimeout(CH.timer); clearTimeout(chBnTick); return; }
    chBannerSoon();
    if(Date.now() - CH.lastAsk > 5000) chRefresh(); else chSchedule();
  });
  chReady = true;
  CH.state = getLichessToken() ? 'wait' : 'off';
  pdFace();
  chDrawDoors();

