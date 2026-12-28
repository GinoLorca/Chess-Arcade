  /* ---- Repertoire Lab: your repertoire, read only ----
     Builder A of "your repertoire in Game History" (rl*, rp*). You sign in
     to Repertoire Lab once in Settings (Firebase email + password over
     REST, no SDK). Chess Arcade keeps only the uid, the email and the
     refresh token (never the password, never the id token, which lives in
     memory), reads your openings, chapters and lines with GETs (nothing is
     ever written to Repertoire Lab), keeps a compact copy, and files every
     game against it the way Repertoire Lab's own matcher does: by position,
     so transpositions count. Requests go to Google's three hosts only;
     nothing here ever reaches Lichess, the notes sync or a URL.
     Contracts for Game History's Openings view (gho*) and the review's prep
     header (hp*): RP, rlState, rpReady, rpResult, rpResultNow, rpCounted,
     rpOnChange, rpPathLabel, rpMoveText, rpMovesList, rpSanToMove,
     rpLineFrom, rlOpenSettings, rpRepMatch, plus rpProgress, rlMessage,
     rlRefresh, rpLookup, rpChapterPath, rpFullLabel, rpBookAt. */
  var RL_API_KEY = 'AIzaSyC7de4rfDdDbdndJplT-O6HbabI7CeVJrk';
  var RL_PROJECT = 'repertoire-lab';
  var RL_ID_HOST = 'https://identitytoolkit.googleapis.com', RL_ST_HOST = 'https://securetoken.googleapis.com', RL_FS_HOST = 'https://firestore.googleapis.com';
  var RL_AUTH_KEY = 'wavyChessPrepRLAuth', RL_CACHE_KEY = 'wavyChessPrepRepertoire', RL_PREFS_KEY = 'wavyChessPrepRepertoirePrefs';
  var RL_STALE_MS = 20*3600e3, RL_RETRY_MS = 10*60e3, RL_TIMEOUT_MS = 20000;
  var RL_ID_RE = /^[A-Za-z0-9_-]{1,64}$/, RL_UID_RE = /^[A-Za-z0-9_-]{1,128}$/;
  var RL_SAN_RE = /^(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[QRBN])?|O-O(?:-O)?)[+#]?$/;
  var RL_FEN_RE = /^[1-8pnbrqkPNBRQK]{1,8}(\/[1-8pnbrqkPNBRQK]{1,8}){7} [wb] (-|(?=[KQkq])K?Q?k?q?) (-|[a-h][36]) \d{1,3} \d{1,4}$/;
  var RL_START4 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
  var RL_AUTHOR_RE = /\s*\(([^()]{3,60})\)\s*$/;
  var RL_MSG = {
    creds:'That email and password don\u2019t match a Repertoire Lab account.',
    email:'That doesn\u2019t look like an email address.',
    password:'Enter your password.',
    noemail:'Enter your Repertoire Lab email.',
    disabled:'This Repertoire Lab account is turned off.',
    many:'Too many attempts. Wait a few minutes and try again.',
    expired:'Your Repertoire Lab sign-in has expired. Sign in again.',
    denied:'Repertoire Lab didn\u2019t let this account read its openings. Sign out, then sign in again.',
    quota:'Repertoire Lab is over its daily limit for now. Try again later.',
    timeout:'Repertoire Lab didn\u2019t answer. Try again in a moment.',
    offline:'No connection. Try again when you\u2019re online.',
    blocked:'This copy of Chess Arcade can\u2019t reach Repertoire Lab. Sign in on the Chess Arcade site: wavychessarcade.netlify.app',
    empty:'Signed in. This account has no openings yet.',
    full:'Couldn\u2019t keep a copy on this device (storage is full), so it\u2019s read again next time.',
    out:'Signed out. Your repertoire was removed from this device.'
  };
  var rlAuth = null;          // {v:1, uid, email, rt, at} as stored (rt '' = the sign-in expired)
  var rlId = null;            // {tok, uid, exp}: the id token, memory only
  var rlIdP = null;           // a token refresh in flight (callers share it)
  var rlGen = 0;              // bumped by sign-in / sign-out: late answers of an older one are dropped
  var rlPhase = '';           // '' | 'signing' | 'reading'
  var rlExpired = false, rlBlocked = false, rlCspAt = 0;
  var rlMsgText = '', rlMsgKind = '', rlSignErr = '';
  var rlReadP = null, rlReadG = -1, rlAutoAt = 0, rlMemOnly = false, rlListFor = '';
  var rlPrefs = { v:1, uid:null, off:[] };
  var RP = null;              // the repertoire in use (SPEC 1), or null
  var RP_RES = new Map();     // game id -> classification, for RP.hash
  var RP_LS = [], RP_JOB = null, RP_NONE = [];
  var RP_STATS = { builds:0, buildMs:0, classified:0, slices:0, maxSliceMs:0 };

  // ---- storage (every access may throw: private mode, quota, blocked) ----
  function rlGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function rlSet(k, v){ try{ localStorage.setItem(k, v); return true; }catch(e){ return false; } }
  function rlDel(k){ try{ localStorage.removeItem(k); }catch(e){} }
  function rlJson(k){ const s = rlGet(k); if(!s) return null; try{ return JSON.parse(s); }catch(e){ return null; } }
  function rlReadAuth(){
    const a = rlJson(RL_AUTH_KEY);
    if(!a || typeof a!=='object' || a.v!==1 || typeof a.uid!=='string' || !RL_UID_RE.test(a.uid) || typeof a.email!=='string' || typeof a.rt!=='string') return null;
    return { v:1, uid:a.uid, email:a.email.slice(0, 200), rt:a.rt.slice(0, 4096), at:Number(a.at) || 0 };
  }
  function rlWriteAuth(){ if(rlAuth) rlSet(RL_AUTH_KEY, JSON.stringify({ v:1, uid:rlAuth.uid, email:rlAuth.email, rt:rlAuth.rt, at:rlAuth.at })); }
  function rlReadPrefs(uid){
    const p = rlJson(RL_PREFS_KEY);
    if(!p || typeof p!=='object' || p.v!==1 || p.uid!==uid || !Array.isArray(p.off)) return { v:1, uid, off:[] };
    return { v:1, uid, off:p.off.filter(x=> typeof x==='string' && RL_ID_RE.test(x)).slice(0, 500) };
  }

  // ---- requests: Google's three hosts only, no cookies, 20 s each ----
  function rlErr(kind, status){ const e = new Error('rl '+kind); e.rl = kind; e.status = status; return e; }
  function rlErrText(e, signIn){
    if(e && e.rl && RL_MSG[e.rl]) return RL_MSG[e.rl];
    const s = e && e.status!=null ? e.status : '?';
    return signIn ? 'Couldn\u2019t sign in to Repertoire Lab (error '+s+'). Try again in a moment.' : 'Couldn\u2019t read your repertoire (error '+s+'). Try again in a moment.';
  }
  async function rlNetErr(e, timedOut){
    if(timedOut || (e && e.name==='AbortError')) return rlErr('timeout');
    await new Promise(r=> setTimeout(r, 150));      // a CSP report is its own task, just after the refusal
    if(rlCspAt && Date.now() - rlCspAt < 1500) return rlErr('blocked');
    return rlErr('offline');
  }
  async function rlReq(url, opts){
    const ac = typeof AbortController==='function' ? new AbortController() : null;
    let timedOut = false;
    const timer = setTimeout(()=>{ timedOut = true; if(ac) ac.abort(); }, RL_TIMEOUT_MS);
    try{
      const o = { method:(opts && opts.method) || 'GET', headers:(opts && opts.headers) || {}, cache:'no-store', credentials:'omit' };
      if(opts && opts.body!=null) o.body = opts.body;
      if(ac) o.signal = ac.signal;
      let res, text = '';
      try{ res = await fetch(url, o); text = await res.text(); }
      catch(e){ throw await rlNetErr(e, timedOut); }
      let data = null;
      try{ data = text ? JSON.parse(text) : {}; }catch(e){ data = null; }
      return { ok:res.ok, status:res.status, data };
    } finally { clearTimeout(timer); }
  }
  // Google's error code: the message up to ' : ' ("TOO_MANY_ATTEMPTS_TRY_LATER : Access to ...")
  function rlCode(d){ const m = d && d.error && typeof d.error.message==='string' ? d.error.message : ''; return m.split(' : ')[0].trim(); }

  // ---- sign in, token refresh ----
  async function rlSignIn(email, password){
    if(rlPhase) return false;
    const gen = ++rlGen;
    rlPhase = 'signing'; rlBlocked = false; rlSignErr = ''; rlSay('', '');
    rlChanged();
    let r;
    try{
      r = await rlReq(RL_ID_HOST+'/v1/accounts:signInWithPassword?key='+encodeURIComponent(RL_API_KEY),
        { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ email, password, returnSecureToken:true }) });
    }catch(e){
      password = '';
      if(gen===rlGen){ rlPhase = ''; if(e.rl==='blocked') rlBlocked = true; rlSignErr = e.rl || 'http'; rlSay(rlErrText(e, true), 'error'); rlChanged(); }
      return false;
    }
    password = '';
    if(gen!==rlGen) return false;
    const d = r.data || {};
    if(!r.ok || typeof d.idToken!=='string' || typeof d.refreshToken!=='string' || typeof d.localId!=='string' || !RL_UID_RE.test(d.localId)){
      const k = { INVALID_LOGIN_CREDENTIALS:'creds', EMAIL_NOT_FOUND:'creds', INVALID_PASSWORD:'creds', INVALID_EMAIL:'email',
        MISSING_PASSWORD:'password', MISSING_EMAIL:'noemail', USER_DISABLED:'disabled', TOO_MANY_ATTEMPTS_TRY_LATER:'many' }[rlCode(d)];
      rlPhase = ''; rlSignErr = k || 'http';
      rlSay(k ? RL_MSG[k] : rlErrText({ status:r.status }, true), 'error');
      rlChanged();
      return false;
    }
    const uid = d.localId;
    if((rlAuth && rlAuth.uid!==uid) || (RP && RP.uid!==uid)) rlForget();     // another account: its copy, prefs and results go first
    rlAuth = { v:1, uid, email: typeof d.email==='string' && d.email ? d.email.slice(0, 200) : email, rt:d.refreshToken, at:Date.now() };
    rlWriteAuth();
    rlId = { tok:d.idToken, uid, exp:Date.now() + (Number(d.expiresIn) || 3600)*1000 };
    rlExpired = false;
    if(rlPrefs.uid!==uid) rlPrefs = rlReadPrefs(uid);
    rlPhase = '';
    rlRead('signin');
    return true;
  }
  // The id token: the one in memory while it has a minute left, else one
  // refresh (concurrent callers share it).
  function rlIdToken(force){
    if(!force && rlId && rlAuth && rlId.uid===rlAuth.uid && rlId.exp - Date.now() > 60000) return Promise.resolve(rlId.tok);
    if(rlIdP) return rlIdP;
    const gen = rlGen;
    const p = (async()=>{
      if(!rlAuth || !rlAuth.rt) throw rlErr('expired');
      const r = await rlReq(RL_ST_HOST+'/v1/token?key='+encodeURIComponent(RL_API_KEY),
        { method:'POST', headers:{ 'Content-Type':'application/x-www-form-urlencoded' }, body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(rlAuth.rt) });
      if(gen!==rlGen || !rlAuth) throw rlErr('stale');
      const d = r.data || {};
      if(!r.ok){
        const c = rlCode(d);
        if(r.status===401 || ['TOKEN_EXPIRED','INVALID_REFRESH_TOKEN','USER_NOT_FOUND','USER_DISABLED','INVALID_GRANT_TYPE','MISSING_REFRESH_TOKEN','INVALID_ID_TOKEN','CREDENTIAL_TOO_OLD_LOGIN_AGAIN'].indexOf(c)>=0) throw rlErr('expired');
        throw rlErr(r.status===429 ? 'quota' : 'http', r.status);
      }
      if(typeof d.id_token!=='string' || (d.user_id!=null && String(d.user_id)!==rlAuth.uid)) throw rlErr('expired');
      rlId = { tok:d.id_token, uid:rlAuth.uid, exp:Date.now() + (Number(d.expires_in) || 3600)*1000 };
      if(typeof d.refresh_token==='string' && d.refresh_token && d.refresh_token!==rlAuth.rt){ rlAuth.rt = d.refresh_token.slice(0, 4096); rlWriteAuth(); }
      return rlId.tok;
    })();
    rlIdP = p;
    p.then(()=>{ if(rlIdP===p) rlIdP = null; }, ()=>{ if(rlIdP===p) rlIdP = null; });
    return p;
  }
  function rlSetExpired(){
    rlExpired = true; rlId = null;
    if(rlAuth){ rlAuth.rt = ''; rlWriteAuth(); }      // a dead token isn't kept; the email and uid are (the copy still sorts games)
    rlSay(RL_MSG.expired, 'error');
  }

  // ---- Firestore REST: GET only ----
  async function rlFsGet(path, gen){
    const url = RL_FS_HOST+'/v1/projects/'+RL_PROJECT+'/databases/(default)/documents/users/'+encodeURIComponent(rlAuth.uid)+path;
    for(let attempt = 0; ; attempt++){
      const tok = await rlIdToken(attempt > 0);
      if(gen!==rlGen) throw rlErr('stale');
      const r = await rlReq(url, { headers:{ Authorization:'Bearer '+tok } });
      if(gen!==rlGen) throw rlErr('stale');
      const st = r.data && r.data.error && r.data.error.status;
      if(r.status===401 || st==='UNAUTHENTICATED'){ rlId = null; if(attempt===0) continue; throw rlErr('expired'); }
      if(r.status===403 || st==='PERMISSION_DENIED') throw rlErr('denied');
      if(r.status===429 || st==='RESOURCE_EXHAUSTED') throw rlErr('quota');
      return r;
    }
  }
  async function rlFsList(coll, size, fields, gen){
    const mask = fields.map(f=> '&mask.fieldPaths='+f).join('');
    const out = [], seen = new Set();
    let tok = '';
    for(let page = 0; page < 1000; page++){
      const r = await rlFsGet('/'+coll+'?pageSize='+size+mask+(tok ? '&pageToken='+encodeURIComponent(tok) : ''), gen);
      if(r.status===404) return out;
      if(!r.ok || !r.data || typeof r.data!=='object') throw rlErr('http', r.status);
      (Array.isArray(r.data.documents) ? r.data.documents : []).forEach(d=> out.push(d));
      tok = typeof r.data.nextPageToken==='string' ? r.data.nextPageToken : '';
      if(!tok || seen.has(tok)) break;
      seen.add(tok);
    }
    return out;
  }
  // Firestore's typed values -> plain values (A.3)
  function rlVal(v){
    if(!v || typeof v!=='object') return null;
    if('nullValue' in v) return null;
    if('booleanValue' in v) return !!v.booleanValue;
    if('integerValue' in v) return Number(v.integerValue);
    if('doubleValue' in v) return Number(v.doubleValue);
    if('stringValue' in v) return String(v.stringValue);
    if('timestampValue' in v) return String(v.timestampValue);
    if('arrayValue' in v){ const a = v.arrayValue && v.arrayValue.values; return Array.isArray(a) ? a.map(rlVal) : []; }
    if('mapValue' in v){
      const f = (v.mapValue && v.mapValue.fields) || {}, o = {};
      Object.keys(f).forEach(k=>{ if(k!=='__proto__') o[k] = rlVal(f[k]); });
      return o;
    }
    return null;
  }
  // Repertoire Lab's own boxes (shape.js decodeFromStore): {__json} and {__arr}
  function rlUnbox(x){
    if(Array.isArray(x)) return x.map(rlUnbox);
    if(x && typeof x==='object'){
      if(typeof x.__json==='string'){ try{ return JSON.parse(x.__json); }catch(e){ return null; } }
      if(Array.isArray(x.__arr)) return rlUnbox(x.__arr);
      const o = {};
      Object.keys(x).forEach(k=>{ if(k!=='__proto__') o[k] = rlUnbox(x[k]); });
      return o;
    }
    return x;
  }
  function rlDoc(d){
    if(!d || typeof d!=='object') return null;
    const o = rlUnbox(rlVal({ mapValue:{ fields:d.fields || {} } }));
    const name = typeof d.name==='string' ? d.name : '';
    if(typeof o.id!=='string' || !o.id) o.id = name.slice(name.lastIndexOf('/') + 1);
    return o;
  }
  // shape.js fromCloud, minus pictures: chapters by opening (an orphan is
  // dropped), each opening's chapters in its chapterOrder (unknown ids last,
  // in read order), openings in lists.order (unknown last), yours only.
  function rlAssemble(opDocs, chDocs, lists){
    const by = new Map();
    chDocs.forEach(c=>{ const k = c.openingId; if(!by.has(k)) by.set(k, []); by.get(k).push(c); });
    let ops = opDocs.map(d=>{
      const ord = new Map((Array.isArray(d.chapterOrder) ? d.chapterOrder : []).map((id, i)=> [id, i]));
      const at = (c)=> ord.has(c.id) ? ord.get(c.id) : 1e9;
      return { d, chapters:(by.get(d.id) || []).slice().sort((a, b)=> at(a) - at(b)) };
    });
    const ids = lists && lists.order && Array.isArray(lists.order.openings) ? lists.order.openings : null;
    if(ids){
      const pos = new Map(ids.map((id, i)=> [id, i]));
      const at = (x)=> pos.has(x.d.id) ? pos.get(x.d.id) : 1e9;
      ops = ops.slice().sort((a, b)=> at(a) - at(b));
    }
    return ops.filter(x=> x.d.ownerId==null);
  }

  // ---- the compact copy (A.5) ----
  function rlName(s){ s = typeof s==='string' ? s.trim().slice(0, 200) : ''; return s || 'Untitled'; }
  function rlText(s){ return typeof s==='string' ? s.trim().slice(0, 200) : ''; }
  function rlMoves(a){
    const out = [];
    if(!Array.isArray(a)) return out;
    for(let i = 0; i < a.length && i < 600; i++){
      if(typeof a[i]!=='string') break;
      const t = a[i].trim().replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O');
      if(!RL_SAN_RE.test(t)) break;          // a bad move ends the line (as in Repertoire Lab)
      out.push(t);
    }
    return out;
  }
  function rlValidFen(f){
    if(typeof f!=='string' || f.length > 100 || !RL_FEN_RE.test(f)) return false;
    let wk = 0, bk = 0;
    for(const r of f.split(' ')[0].split('/')){
      let n = 0;
      for(const ch of r){ if(ch >= '1' && ch <= '8') n += Number(ch); else { n++; if(ch==='K') wk++; else if(ch==='k') bk++; } }
      if(n!==8) return false;
    }
    return wk===1 && bk===1;
  }
  function rlStartFen(f){
    if(typeof f!=='string') return null;
    f = f.trim();
    return rlValidFen(f) && f.split(' ').slice(0, 4).join(' ')!==RL_START4 ? f : null;
  }
  // plain = { v, uid, email, at, o:[{ i, n, c, k:[[id,name]], ch:[{ i, n, k, s, ss, l:[[id, name, moves[], fen|null]] }] }] }
  function rlPlainFrom(own, uid, email, at){
    const o = [];
    own.forEach(x=>{
      const d = x.d;
      if(typeof d.id!=='string' || !RL_ID_RE.test(d.id)) return;
      const k = (Array.isArray(d.courses) ? d.courses : []).filter(c=> c && typeof c.id==='string' && RL_ID_RE.test(c.id)).map(c=> [c.id, rlName(c.name)]);
      const ch = [];
      x.chapters.forEach(c=>{
        if(typeof c.id!=='string' || !RL_ID_RE.test(c.id)) return;
        const l = [];
        (Array.isArray(c.variations) ? c.variations : []).forEach(v=>{
          if(!v || typeof v!=='object' || typeof v.id!=='string' || !RL_ID_RE.test(v.id)) return;
          const m = rlMoves(v.moves), f = rlStartFen(v.startFen);
          if(m.length || f) l.push([v.id, rlName(v.name), m, f]);
        });
        ch.push({ i:c.id, n:rlName(c.name), k: typeof c.courseId==='string' && RL_ID_RE.test(c.courseId) ? c.courseId : '', s:rlText(c.section), ss:rlText(c.subsection), l });
      });
      const op = { i:d.id, n:rlName(d.name), c: d.color==='black' ? 'b' : 'w', k, ch };
      if(d.freeChapterOrder===true) op.f = 1;        // arranged by hand in RL: folders sit where they were put
      o.push(op);
    });
    return { v:1, uid, email, at, o };
  }
  // front coding: "N|rest", N = moves shared with the previous line of the chapter (same start)
  function rlEncode(p){
    const o = p.o.map(x=> Object.assign({ i:x.i, n:x.n, c:x.c }, x.f===1 ? { f:1 } : {}, { k:x.k.map(a=> [a[0], a[1]]), ch:x.ch.map(y=>{
      let prev = [], prevF = '';
      return { i:y.i, n:y.n, k:y.k, s:y.s, ss:y.ss, l:y.l.map(r=>{
        const m = r[2], f = r[3] || '';
        let s = 0;
        if(f===prevF) while(s < m.length && s < prev.length && m[s]===prev[s]) s++;
        const row = [r[0], r[1], s+'|'+m.slice(s).join(' ')];
        if(f) row.push(f);
        prev = m; prevF = f;
        return row;
      }) };
    }) }));
    return { v:1, uid:p.uid, email:p.email, at:p.at, h:gnFnv(JSON.stringify(o)), o };
  }
  // A stored copy -> plain, dropping whatever fails (never throws).
  function rlDecode(c, uid){
    try{
      if(!c || typeof c!=='object' || c.v!==1 || c.uid!==uid || !Array.isArray(c.o)) return null;
      const o = [];
      c.o.forEach(x=>{
        if(!x || typeof x!=='object' || typeof x.i!=='string' || !RL_ID_RE.test(x.i)) return;
        const k = (Array.isArray(x.k) ? x.k : []).filter(a=> Array.isArray(a) && typeof a[0]==='string' && RL_ID_RE.test(a[0])).map(a=> [a[0], rlName(a[1])]);
        const ch = [];
        (Array.isArray(x.ch) ? x.ch : []).forEach(y=>{
          if(!y || typeof y!=='object' || typeof y.i!=='string' || !RL_ID_RE.test(y.i)) return;
          const l = [];
          let prev = [];
          (Array.isArray(y.l) ? y.l : []).forEach(r=>{
            const m = Array.isArray(r) && typeof r[2]==='string' ? /^(\d{1,4})\|(.*)$/.exec(r[2]) : null;
            if(!m){ return; }
            const N = Number(m[1]), rest = m[2] ? m[2].split(' ') : [];
            const full = N ? prev.slice(0, N).concat(rest) : rest, bad = N > prev.length;
            prev = full;
            if(bad || typeof r[0]!=='string' || !RL_ID_RE.test(r[0])) return;
            const mv = rlMoves(full), f = r.length > 3 ? rlStartFen(r[3]) : null;
            if(mv.length || f) l.push([r[0], rlName(r[1]), mv, f]);
          });
          ch.push({ i:y.i, n:rlName(y.n), k: typeof y.k==='string' && RL_ID_RE.test(y.k) ? y.k : '', s:rlText(y.s), ss:rlText(y.ss), l });
        });
        const op = { i:x.i, n:rlName(x.n), c: x.c==='b' ? 'b' : 'w', k, ch };
        if(x.f===1) op.f = 1;
        o.push(op);
      });
      const at = Number(c.at) || 0;
      // h from what is stored, never trusted from the copy: an edited copy is a different repertoire
      return { v:1, uid, email: typeof c.email==='string' ? c.email.slice(0, 200) : '', at, o, h:gnFnv(JSON.stringify(c.o)) };
    }catch(e){ return null; }
  }
  // storage is full and something kept for good (a note) needs the room: the
  // copy (re-readable) goes first; this visit keeps using it from memory
  function rlDropCache(){
    if(rlGet(RL_CACHE_KEY)==null) return false;
    rlDel(RL_CACHE_KEY);
    if(rlGet(RL_CACHE_KEY)!=null) return false;
    rlMemOnly = true;
    if(!rlMsgText) rlSay(RL_MSG.full, 'info');
    try{ rlRenderSettings(); }catch(e){}
    return true;
  }
  function rlStore(enc){
    if(rlSet(RL_CACHE_KEY, JSON.stringify(enc))){ rlMemOnly = false; return true; }
    rlMemOnly = true;          // storage full: kept in memory, read again next visit (nothing else is evicted for it)
    return false;
  }

  // ---- the repertoire in use ----
  function rpPlyOffset(fen){
    const p = String(fen || '').trim().split(/\s+/);
    const full = Math.max(1, parseInt(p[5], 10) || 1);
    return (full - 1)*2 + (p[1]==='b' ? 1 : 0);
  }
  function rpMoveSeq(start, sans){
    return sans.map((s, j)=>{ const ply = start + j, no = Math.floor(ply/2) + 1; return ply % 2===0 ? no+'.'+s : (j===0 ? no+'...'+s : s); }).join(' ');
  }
  function rpDropShared(s, base){
    const a = s.split(/\s+/), b = String(base || '').split(/\s+/);
    let k = 0;
    while(k < a.length && k < b.length && a[k].toLowerCase()===b[k].toLowerCase()) k++;
    return k >= 2 && k < a.length ? a.slice(k).join(' ') : s;
  }
  // A.11: your names minus what repeats (full names stay in titles)
  function rpNames(o){
    const chs = o.chapters;
    const m0 = chs.length ? RL_AUTHOR_RE.exec(chs[0].name) : null;
    const dropAuthor = !!m0 && chs.every(c=>{ const m = RL_AUTHOR_RE.exec(c.name); return !!m && m[1]===m0[1]; });
    chs.forEach(c=>{
      let s = c.name;
      if(dropAuthor) s = s.replace(RL_AUTHOR_RE, '');
      s = s.replace(/^\d{1,3}[.)]\s+/, '');
      s = rpDropShared(s, c.section || o.name);
      s = s.replace(/^[\s:\-\u2013\u2014]+/, '').trim();
      c.short = s || c.name;
      const L = c.lines, words = L.map(l=> l.name.split(/\s+/));
      let k = 0;
      if(L.length > 1){
        k = words[0].length;
        words.forEach(w=>{ let j = 0; while(j < k && j < w.length && w[j]===words[0][j]) j++; k = j; });
        if(k < 2) k = 0;
      }
      L.forEach((l, i)=>{
        let t = words[i].slice(k).join(' ').replace(/^[\s:;,.\-\u2013\u2014]+/, '').trim();
        if(!t || /^\(alt\.? ?\d+\)$/i.test(t)){
          const ref = i ? L[0] : L[1];
          let p = 0;
          if(ref && (ref.fen || '')===(l.fen || '')) while(p < l.moves.length && p < ref.moves.length && l.moves[p]===ref.moves[p]) p++;
          const seq = l.moves.slice(p, p + 6);
          t = seq.length ? rpMoveSeq(l.off + p, seq) + (l.moves.length > p + 6 ? '\u2026' : '') : '';
        }
        l.short = t || l.name;
      });
    });
  }
  function rpSideOf(R, color, prev){
    const ops = R.openings.filter(o=> o.color===color && R.on.has(o.id));
    let maxPly = 0, has = false;
    ops.forEach(o=> o.chapters.forEach(c=> c.lines.forEach(l=>{ has = true; if(l.len + l.off > maxPly) maxPly = l.len + l.off; })));
    const sig = ops.map(o=> o.id).join(',');
    // the same openings in use as before: keep that side's index (and its games' results)
    const reuse = !!prev && prev.h===R.h && prev.side[color].sig===sig && !!prev.side[color].idx;
    return { idx: reuse ? prev.side[color].idx : null, maxPly, has, openings:ops, sig, reused:reuse };
  }
  function rpMake(p, prev){
    const off = rlPrefs.uid===p.uid ? rlPrefs.off.slice() : [];
    const ops = [], OPS = new Map(), CHS = new Map(), LNS = new Map(), ORDER = new Map();
    p.o.forEach(x=>{
      const o = { id:x.i, name:x.n, color: x.c==='b' ? 'black' : 'white', courses:x.k.map(a=> ({ id:a[0], name:a[1] })), chapters:[], lines:0, short:x.n, free:x.f===1 };
      x.ch.forEach(y=>{
        const ch = { id:y.i, name:y.n, short:y.n, courseId:y.k || null, section:y.s || null, subsection:y.ss || null, lines:[], openingId:o.id };
        y.l.forEach(r=>{
          const fen = r[3] || null;
          const l = { id:r[0], name:r[1], short:r[1], moves:r[2], fen, off: fen ? rpPlyOffset(fen) : 0, chapterId:ch.id, openingId:o.id, len:r[2].length };
          ch.lines.push(l); LNS.set(l.id, l);
        });
        o.lines += ch.lines.length; o.chapters.push(ch); CHS.set(ch.id, ch);
      });
      rpNames(o);
      ORDER.set(o.id, ops.length); ops.push(o); OPS.set(o.id, o);
    });
    const R = { uid:p.uid, email:p.email, at:p.at, h:p.h, hash:p.h+':'+gnFnv(off.slice().sort().join(',')),
      openings:ops, on:new Set(ops.filter(o=> off.indexOf(o.id)<0).map(o=> o.id)), side:null,
      ops:OPS, chs:CHS, lns:LNS, order:ORDER, plain:p, built:false, buildP:null, job:null };
    R.side = { white:rpSideOf(R, 'white', prev), black:rpSideOf(R, 'black', prev) };
    R.built = !!(R.side.white.idx && R.side.black.idx);
    const old = RP_RES;
    RP_RES = new Map();
    if(prev) old.forEach((r, id)=>{ if(R.side[r.color] && R.side[r.color].reused) RP_RES.set(id, r); });
    RP = R;
    return R;
  }

  // ---- moves: SAN -> CA's move objects, position keys ----
  var RP_SAN_RE = /^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([QRBN]))?$/;
  function rpSanToMove(state, san){
    if(!state || !state.board || typeof san!=='string') return null;
    let s = san.trim().replace(/[+#!?]+$/, '');
    if(s==='0-0') s = 'O-O'; else if(s==='0-0-0') s = 'O-O-O';
    const turn = state.turn, B = state.board;
    const legal = (mv)=> !pzIsInCheck(pzApplyMoveRaw(state, mv), turn);
    if(s==='O-O' || s==='O-O-O'){
      const want = s==='O-O' ? 'K' : 'Q', k = turn==='w' ? 4 : 60, p = B[k];
      if(p && p.type==='k' && p.color===turn){ const mv = pzPseudoMovesFor(state, k).find(m=> m.isCastle===want); if(mv && legal(mv)) return mv; }
      return null;
    }
    const m = RP_SAN_RE.exec(s);
    if(m){
      const piece = m[1] ? m[1].toLowerCase() : 'p', to = (m[4].charCodeAt(1) - 49)*8 + (m[4].charCodeAt(0) - 97);
      const ff = m[2] ? m[2].charCodeAt(0) - 97 : -1, fr = m[3] ? m[3].charCodeAt(0) - 49 : -1, pr = m[5] ? m[5].toLowerCase() : null;
      let found = null, count = 0;
      for(let i = 0; i < 64; i++){
        const p = B[i];
        if(!p || p.color!==turn || p.type!==piece || (ff>=0 && (i & 7)!==ff) || (fr>=0 && (i >> 3)!==fr)) continue;
        const ms = pzPseudoMovesFor(state, i);
        for(let j = 0; j < ms.length; j++){
          const mv = ms[j];
          if(mv.to!==to || (pr ? mv.promotion!==pr : !!mv.promotion) || !legal(mv)) continue;
          found = mv; count++;
        }
      }
      if(count===1) return found;
    }
    const f = hvFindMoveBySan(state, san);       // anything odd: the review's own resolver
    return f ? f.move : null;
  }
  // fen4, as chess.js writes it: the en passant square only when the capture is legal
  // (CA's FEN has it whenever a pawn stands beside it, even a pinned one)
  function rpKey(st){
    const f = pzStateToFEN(st, 0).split(' ', 4);
    if(f[3] && f[3]!=='-' && !pzAllLegalMoves(st).some(mv=> mv.isEP)) f[3] = '-';
    return f.join(' ');
  }

  // ---- the index (A.8): a move trie per start, fen4 -> [{o, c, l, ply}] ----
  function rpAddLine(j, e){
    const l = e.l, rk = l.fen || '';
    let node = j.roots.get(rk);
    if(!node){ const st = l.fen ? hvStateFromFen(l.fen) : pzStartPosition(); node = { st, key:rpKey(st), kids:new Map() }; j.roots.set(rk, node); }
    const put = (key, ply)=>{ const a = j.idx.get(key); const en = { o:e.o, c:e.c, l, ply }; if(a) a.push(en); else j.idx.set(key, [en]); };
    put(node.key, 0);
    for(let i = 0; i < l.moves.length; i++){
      const san = l.moves[i].replace(/[+#!?]+$/, '');
      let nx = node.kids.get(san);
      if(nx===undefined){
        const mv = rpSanToMove(node.st, l.moves[i]);
        if(mv){ const st = pzApplyMoveRaw(node.st, mv); nx = { st, key:rpKey(st), kids:new Map() }; } else nx = null;
        node.kids.set(san, nx);
      }
      if(!nx) break;                     // a bad move ends the line
      node = nx;
      put(node.key, i + 1);
    }
  }
  function rpBuild(sync){
    const R = RP;
    if(!R) return Promise.resolve(false);
    if(R.built) return Promise.resolve(true);
    if(!R.job){
      R.job = ['white', 'black'].filter(c=> !R.side[c].idx).map(color=>{
        const S = R.side[color], lines = [];
        S.openings.forEach(o=> o.chapters.forEach(c=> c.lines.forEach(l=> lines.push({ o, c, l }))));
        return { S, idx:new Map(), roots:new Map(), lines, i:0 };
      });
      R.job.t0 = performance.now(); R.job.ms = 0;
    }
    const step = (budget)=>{
      const t = performance.now();
      try{
        for(const j of R.job){ while(j.i < j.lines.length){ rpAddLine(j, j.lines[j.i++]); if(budget && performance.now() - t > budget) return false; } }
        return true;
      } finally { R.job.ms += performance.now() - t; }
    };
    const finish = ()=>{
      if(R.built) return;
      R.job.forEach(j=>{ j.S.idx = j.idx; j.roots = null; });
      R.built = true; R.job = null; RP_STATS.builds++;
    };
    if(sync){ step(0); RP_STATS.buildMs = R.job.ms; finish(); return Promise.resolve(true); }
    if(!R.buildP){
      R.buildP = new Promise(res=>{
        const tick = ()=>{
          if(RP!==R){ res(false); return; }
          if(R.built){ res(true); return; }
          if(step(12)){ RP_STATS.buildMs = R.job.ms; finish(); res(true); return; }
          setTimeout(tick, 0);
        };
        setTimeout(tick, 0);
      });
    }
    return R.buildP;
  }
  function rpBookMoves(hs){
    const out = [];
    for(let i = 0; i < hs.length; i++){ const nx = hs[i].l.moves[hs[i].ply]; if(nx && out.indexOf(nx)<0) out.push(nx); }
    return out;
  }
  // hits that say something: a from-start line's start says nothing; set-up
  // (model) lines count only where no from-start line is
  function rpUseful(hs){
    const h = hs.filter(x=> !(x.ply===0 && !x.l.fen));
    const fs = h.filter(x=> !x.l.fen);
    return fs.length ? fs : h;
  }
  function rpHasUseful(hs){ for(let i = 0; i < hs.length; i++) if(!(hs[i].ply===0 && !hs[i].l.fen)) return true; return false; }
  function rpBookAt(color, key){ const S = RP && RP.side[color]; if(!S) return []; if(!S.idx) rpBuild(true); return rpBookMoves(S.idx.get(key) || RP_NONE); }

  // ---- classification (A.9) ----
  function rpCounted(g){ return !!g && typeof g.id==='string' && !ghVsComputer(g) && ghIsStd(g) && !!String(g.moves || '').trim(); }
  function rpClassify(g){
    if(!RP || !rpCounted(g)) return null;
    const color = ghMyColor(g, ghMe())==='white' ? 'white' : 'black';
    const S = RP.side[color];
    const toks = String(g.moves || '').trim().split(/\s+/);
    const res = { kind:'norep', color, openingId:null, chapterId:null, courseId:null, lineId:null, split:[], alsoIn:[], depth:0, prepPly:0,
      transposed:false, enteredAt:null, left:{ who:'none', atPly:null, played:null, expected:[], spot:null, key:null }, marks:[], n:toks.length };
    if(!S || !S.has) return res;
    if(!S.idx) rpBuild(true);
    const idx = S.idx, cap = S.maxPly + 16;
    let st = pzStartPosition();
    const keys = [rpKey(st)];
    for(let i = 0; i < toks.length && i < cap; i++){
      const mv = rpSanToMove(st, toks[i]);
      if(!mv) break;
      st = pzApplyMoveRaw(st, mv); keys.push(rpKey(st));
    }
    const m = keys.length - 1, n = m >= cap && m < toks.length ? toks.length : m;
    const hits = (i)=> idx.get(keys[i]) || RP_NONE;
    // M: matchGameToRepertoire (contiguous)
    let D = 0, dev = null;
    for(let i = 0; i < m; i++){
      if(hits(i + 1).length){ D = i + 1; continue; }
      const ex = rpBookMoves(hits(i));
      if(ex.length) dev = { atPly:i, played:toks[i], expected:ex };
      break;
    }
    // C: classifyGame (deepest hit anywhere: re-entry after a transposition)
    let best = null, bestScore = -1, bestPly = 0;
    for(let i = 0; i <= m; i++){
      const hs = hits(i);
      for(let j = 0; j < hs.length; j++){
        const h = hs[j];
        if(h.ply===0 && !h.l.fen) continue;
        const sc = (h.ply + h.l.off)*1000 + h.l.len;
        if(!best || sc > bestScore){ best = h; bestScore = sc; bestPly = i; }
      }
    }
    let at = null, transposed = false;
    if(D > 0 && !(best && bestPly > D)) at = D;
    else if(best){ at = bestPly; transposed = true; }
    // who left first. A game that reached your line by another move order is
    // judged from there on (M's walk, from the deepest point): the move-order
    // choice before it isn't where the game left the line it's filed under.
    const mover = (i)=> i % 2===0 ? 'white' : 'black';
    let E = D;
    if(transposed){
      dev = null;
      for(E = at; E < m; E++){
        if(hits(E + 1).length) continue;
        const ex = rpBookMoves(hits(E));
        if(ex.length) dev = { atPly:E, played:toks[E], expected:ex };
        break;
      }
    }
    let left;
    if(E > 0){
      if(dev) left = { who: mover(dev.atPly)===color ? 'you' : 'opp', atPly:dev.atPly, played:dev.played, expected:dev.expected };
      else if(E >= n) left = { who:'inbook', atPly:null, played:null, expected:[] };
      else left = { who:'end', atPly:E, played:toks[E] || null, expected:[] };
    } else {
      const ex = rpBookMoves(hits(0));
      left = ex.length && n > 0 ? { who: color==='white' ? 'you' : 'opp', atPly:0, played:toks[0], expected:ex } : { who:'none', atPly:null, played:null, expected:[] };
    }
    left.key = left.atPly!=null && left.atPly <= m ? keys[left.atPly] : null;
    left.spot = (left.who==='you' || left.who==='opp') ? gnFnv(color+'|'+left.who+'|'+left.key+'|'+left.played) : null;
    res.left = left; res.n = n; res.depth = D;
    for(let i = 1; i <= m; i++) if(rpHasUseful(hits(i))) res.marks.push(i);
    if(at==null){ res.kind = 'outside'; res.depth = 0; return res; }
    const u = rpUseful(hits(at));
    if(!u.length){ res.kind = 'outside'; res.depth = 0; return res; }
    let first = u[0].o;
    u.forEach(h=>{ if(RP.order.get(h.o.id) < RP.order.get(first.id)) first = h.o; });
    const mine = u.filter(h=> h.o===first), chs = [];
    mine.forEach(h=>{ if(chs.indexOf(h.c)<0) chs.push(h.c); });
    u.forEach(h=>{ if(h.o!==first && res.alsoIn.indexOf(h.o.name)<0) res.alsoIn.push(h.o.name); });
    res.openingId = first.id; res.prepPly = at; res.transposed = transposed; res.enteredAt = transposed ? at : null;
    if(chs.length===1){
      let bl = mine[0];
      mine.forEach(h=>{ if(h.l.len > bl.l.len) bl = h; });      // the longest line (index order on a tie)
      res.kind = 'chapter'; res.chapterId = chs[0].id; res.courseId = chs[0].courseId || null; res.lineId = bl.l.id;
      res.lineEnd = bl.l.off + bl.l.len;                         // the ply your longest line there ends at (the prep reach bar)
      // the chapter's lines that reach that position: the count, and up to three of them (the one above first) for the review
      const ls = [];
      mine.forEach(h=>{ if(ls.indexOf(h.l)<0) ls.push(h.l); });
      res.nLines = ls.length;
      res.lineIds = [bl.l.id].concat(ls.filter(l=> l!==bl.l).slice(0, 2).map(l=> l.id));
    } else {
      res.kind = 'trunk';                                        // left book before the chapters split
      res.split = chs.slice().sort((a, b)=> first.chapters.indexOf(a) - first.chapters.indexOf(b)).map(c=> c.id);
    }
    return res;
  }

  // ---- per-game results (A.10) ----
  function rpReady(){ return !!RP; }
  function rpResult(g){
    if(!RP || !g) return null;
    const r = RP_RES.get(g.id);
    return r && r.color===(ghMyColor(g, ghMe())==='white' ? 'white' : 'black') ? r : null;
  }
  function rpResultNow(g){
    if(!RP || !rpCounted(g)) return null;
    const have = rpResult(g);
    if(have) return have;
    const r = rpClassify(g);
    if(r){ RP_RES.set(g.id, r); RP_STATS.classified++; }
    return r;
  }
  // every counted game Game History has: the loaded ones and noted ones not loaded
  function rpGames(){
    const out = GH_STATE.games.filter(rpCounted);
    if(ghCcUp()) ccGames().forEach(g=>{ if(rpCounted(g)) out.push(g); });
    if(typeof GN==='object' && GN && GN.notes){
      Object.values(GN.notes).forEach(n=>{
        if(!n || !n.g || gnIsMeta(n.id) || gnIsAn(n.id) || gnIsLr(n.id) || gnIsDu(n.id) || gnIsLv(n.id) || gnIsFv(n.id) || gnIsFn(n.id) || (ccIsId(n.id) ? ghCcUp() && ccHas(n.id) : GH_STATE.ids.has(n.id))) return;
        let g = GH_STATE.extras.get(n.id);
        if(!g){ try{ g = ghGameFromSummary(n); }catch(e){ g = null; } }
        if(g && rpCounted(g)) out.push(g);
      });
    }
    return out;
  }
  function rpProgress(){
    if(!RP) return { done:0, total:0, running:false, building:false };
    const all = rpGames();
    let done = 0;
    all.forEach(g=>{ if(rpResult(g)) done++; });
    return { done, total:all.length, running:!!RP_JOB, building:!RP.built };
  }
  function rpQueue(){
    if(!RP) return;
    if(RP_JOB && RP_JOB.R===RP){ RP_JOB.more = true; return; }
    // every game already sorted: no job (its end would redraw Game History for nothing)
    if(RP.built){ const p = rpProgress(); if(p.done===p.total) return; }
    const R = RP, job = RP_JOB = { R, more:true, list:[], i:0 };
    rpBuild().then(ok=>{
      if(!ok || RP!==R){ if(RP_JOB===job) RP_JOB = null; return; }
      const tick = ()=>{
        if(RP!==R || RP_JOB!==job){ if(RP_JOB===job) RP_JOB = null; return; }
        if(job.more){
          job.more = false;
          job.list = rpGames().filter(g=> !rpResult(g)).sort((a, b)=> (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
          job.i = 0;
        }
        const t = performance.now();
        let did = 0;
        while(job.i < job.list.length && performance.now() - t < 10){
          const g = job.list[job.i++];
          if(!rpResult(g)){ const r = rpClassify(g); if(r){ RP_RES.set(g.id, r); RP_STATS.classified++; did++; } }
        }
        const ms = performance.now() - t;
        RP_STATS.slices++; if(ms > RP_STATS.maxSliceMs) RP_STATS.maxSliceMs = ms;
        const more = job.i < job.list.length || job.more;
        if(!more) RP_JOB = null;
        if(did || !more) rpFire('batch');
        if(more) setTimeout(tick, 0);
      };
      setTimeout(tick, 0);
    });
  }
  // Game History drew: games without a result and nothing sorting them (a note
  // from another device for a game that isn't loaded) are queued
  function rpEnsure(){
    if(!RP || (RP_JOB && RP_JOB.R===RP)) return;
    const p = rpProgress();
    if(p.done < p.total) rpQueue();
  }
  function rpOnChange(fn){
    if(typeof fn==='function') RP_LS.push(fn);
    return ()=>{ const i = RP_LS.indexOf(fn); if(i>=0) RP_LS.splice(i, 1); };
  }
  function rpFire(kind){ RP_LS.slice().forEach(fn=>{ try{ fn({ kind }); }catch(e){ console.error(e); } }); }

  // ---- names and helpers for Game History and the review ----
  function rpLookup(r){
    if(!RP || !r) return null;
    return { opening:RP.ops.get(r.openingId) || null, chapter:RP.chs.get(r.chapterId) || null, line:RP.lns.get(r.lineId) || null,
      split:(r.split || []).map(id=> RP.chs.get(id)).filter(Boolean) };
  }
  function rpChapterPath(o, c){ return o.name+' \u203a '+(c.section ? c.section+' \u203a ' : '')+c.short; }
  function rpPathLabel(r){
    if(!RP || !r || (r.kind!=='chapter' && r.kind!=='trunk')) return null;
    const o = RP.ops.get(r.openingId);
    if(!o) return null;
    const c = r.kind==='chapter' ? RP.chs.get(r.chapterId) : null;
    return c ? rpChapterPath(o, c) : o.name;
  }
  function rpFullLabel(r){
    const L = rpLookup(r);
    if(!L || !L.opening) return null;
    return [L.opening.name, L.chapter ? L.chapter.name : '', L.line ? L.line.name : ''].filter(Boolean).join(' \u203a ');
  }
  // Lichess's family name when it says something your own names don't (the
  // Englund Gambit filed under "vs Sub-Sidelines"): none of its words of 4+
  // letters, other than generic ones, is in your names
  var RP_GENERIC = /^(?:defen[cs]e|game|system|variation|opening|attack|gambit|countergambit|pawn|queens?|kings?|lines?|main|mainline|sidelines?|with|declined|accepted|other)$/;
  function rpWords(s){ return ghFold(String(s || '')).toLowerCase().replace(/'s\b/g, 's').split(/[^a-z]+/).filter(w=> w.length >= 4 && !RP_GENERIC.test(w)); }
  function rpLiNew(fam, names){
    const w = rpWords(fam);
    if(!w.length) return false;
    const have = new Set();
    names.forEach(n=> rpWords(n).forEach(x=> have.add(x)));
    return !w.some(x=> have.has(x));
  }
  function rpMoveText(i, san){ return (Math.floor(i/2) + 1)+(i % 2 ? '...' : '.')+san; }
  function rpMovesList(i, sans){
    const t = (sans || []).map(s=> rpMoveText(i, s));
    if(t.length < 2) return t[0] || '';
    if(t.length===2) return t[0]+' or '+t[1];
    if(t.length===3) return t[0]+', '+t[1]+' or '+t[2];
    return t.slice(0, 3).join(', ')+' or '+(t.length - 3)+' more';
  }
  // C.4: for a you-left game, the line to show from the deviation
  function rpLineFrom(r){
    if(!RP || !r || !r.left || r.left.who!=='you' || !r.left.key) return null;
    const S = RP.side[r.color];
    if(!S) return null;
    if(!S.idx) rpBuild(true);
    const want = (r.left.expected || [])[0];
    if(!want) return null;
    const all = S.idx.get(r.left.key) || RP_NONE, u = rpUseful(all);
    const pick = (hs)=>{ let b = null; hs.forEach(h=>{ if(h.l.moves[h.ply]===want && (!b || h.l.len > b.l.len)) b = h; }); return b; };
    const b = pick(u.filter(h=> h.o.id===r.openingId)) || pick(u) || pick(all);
    return b ? { line:b.l, from:b.ply, moves:b.l.moves.slice(b.ply, b.ply + 24) } : null;
  }
  // B.7: is game g in the repertoire filter value rep?
  function rpRepMatch(g, rep){
    if(typeof rep==='string' && rep.indexOf('m.')===0) return agnMatch(g, rep);      // Same mistake again: a position and a move
    const r = rpResult(g);
    if(!r || typeof rep!=='string') return false;
    const p = rep.split('.'), t = p[0], inRep = r.kind==='chapter' || r.kind==='trunk';
    if(t==='o') return inRep && r.openingId===p[1];
    if(t==='t') return r.kind==='trunk' && r.openingId===p[1];
    if(t==='k') return r.kind==='chapter' && r.openingId===p[1] && r.courseId===p[2];
    if(t==='c') return r.kind==='chapter' && r.openingId===p[1] && r.chapterId===p[2];
    if(t==='l') return r.kind==='chapter' && r.openingId===p[1] && r.chapterId===p[2] && r.lineId===p[3];
    if(t==='x') return !inRep && r.color===(p[1]==='b' ? 'black' : 'white') && (p.length < 3 || ghOpeningSlug(g)===p[2]);
    if(t==='s') return (r.left.who==='you' || r.left.who==='opp') && r.left.spot===p[1] && (p.length < 3 || rpRepMatch(g, p.slice(2).join('.')));
    if(t==='w') return p.length===5 && ghwMatch(g, r, p);         // Work on next: a chapter + the same pawn structure, since a time
    return false;
  }

  // ---- reading (A.3, A.4) ----
  function rlRead(why){
    if(!rlAuth || !rlAuth.rt) return Promise.resolve(false);
    if(rlReadP && rlReadG===rlGen) return rlReadP;
    const gen = rlReadG = rlGen;
    rlPhase = 'reading';
    if(why!=='auto') rlSay('', '');
    rlChanged();
    const p = (async()=>{
      try{
        const ops = await rlFsList('openings', 100, ['id', 'name', 'color', 'ownerId', 'chapterOrder', 'courses', 'freeChapterOrder'], gen);
        const chs = await rlFsList('chapters', 20, ['id', 'name', 'openingId', 'section', 'subsection', 'courseId', 'variations'], gen);
        const lr = await rlFsGet('/singletons/lists?mask.fieldPaths=order', gen);
        let lists = null;
        if(lr.ok && lr.data) lists = rlDoc(lr.data);
        else if(lr.status!==404) throw rlErr('http', lr.status);
        const plain = rlPlainFrom(rlAssemble(ops.map(rlDoc).filter(Boolean), chs.map(rlDoc).filter(Boolean), lists), rlAuth.uid, rlAuth.email, Date.now());
        if(gen!==rlGen) return false;
        const enc = rlEncode(plain);
        plain.h = enc.h;
        rlStore(enc);
        if(RP && RP.uid===plain.uid && RP.h===plain.h){ RP.at = plain.at; RP.plain = plain; }     // nothing changed: no re-sorting
        else { rpMake(plain, null); rpFire('rep'); rpQueue(); }
        rlSay(!plain.o.length ? RL_MSG.empty : (rlMemOnly ? RL_MSG.full : ''), 'info');
        return true;
      }catch(e){
        if(gen!==rlGen || (e && e.rl==='stale')) return false;
        if(e && e.rl==='expired') rlSetExpired();
        else {
          if(e && e.rl==='blocked') rlBlocked = true;
          const t = rlErrText(e, false);
          rlSay(RP ? 'Couldn\u2019t update your repertoire. '+t+' The copy from '+relTime(RP.at)+' is still in use.' : t, 'error');
        }
        return false;
      }finally{
        if(gen===rlGen){ rlPhase = ''; rlChanged(); }
      }
    })();
    rlReadP = p;
    p.then(()=>{ if(rlReadP===p) rlReadP = null; });
    return p;
  }
  function rlRefresh(){ return rlRead('refresh'); }
  // Game History came on screen: a copy older than 20 h is read again in the background
  function rlShown(){
    if(rlAuth && rlAuth.rt && !rlExpired && !rlPhase && !rlReadP){
      const age = Date.now() - (RP ? RP.at : 0);
      if(age > RL_STALE_MS && Date.now() - rlAutoAt > RL_RETRY_MS){ rlAutoAt = Date.now(); rlRead('auto'); }
    }
    rpQueue();
  }
  function rlState(){
    if(rlPhase) return 'reading';
    if(rlBlocked) return 'blocked';
    if(!rlAuth) return 'off';
    if(rlExpired) return 'expired';
    return 'in';
  }
  function rlMessage(){ return { text:rlMsgText, kind:rlMsgKind }; }
  function rlSay(text, kind){ rlMsgText = text || ''; rlMsgKind = text ? (kind || 'info') : ''; }
  function rlChanged(){ rlRenderSettings(); rpFire('state'); }
  function rlDropRepFilter(){ try{ if(GH_FILTERS && GH_FILTERS.rep) ghSetFilters({ rep:'' }); }catch(e){} }
  function rlForget(){
    rlDel(RL_CACHE_KEY); rlDel(RL_PREFS_KEY);
    RP = null; RP_RES = new Map(); RP_JOB = null; rlMemOnly = false; rlListFor = '';
    rlPrefs = { v:1, uid:null, off:[] };
  }
  // A.6: nothing is sent (a refresh token can't be revoked over REST); this device forgets it
  function rlSignOut(){
    rlGen++;
    rlDel(RL_AUTH_KEY); rlForget();
    rlAuth = null; rlId = null; rlIdP = null; rlReadP = null; rlPhase = ''; rlExpired = false; rlBlocked = false; rlSignErr = '';
    rlDropRepFilter();
    rlSay(RL_MSG.out, 'info');
    rlChanged();
    rpFire('rep');
  }
  // boot, and another tab's change (storage event on the three keys)
  function rlFromStorage(live){
    const before = RP ? RP.hash : '';
    const a = rlReadAuth();
    if(!a){
      if(rlAuth || RP){
        rlGen++;
        rlAuth = null; rlId = null; rlIdP = null; rlReadP = null; rlPhase = ''; rlExpired = false;
        RP = null; RP_RES = new Map(); RP_JOB = null; rlMemOnly = false; rlPrefs = { v:1, uid:null, off:[] };
        rlDropRepFilter();
        if(live) rlSay(RL_MSG.out, 'info');
      }
    } else {
      if(rlAuth && rlAuth.uid!==a.uid){ rlGen++; rlId = null; rlIdP = null; rlReadP = null; rlPhase = ''; RP = null; RP_RES = new Map(); RP_JOB = null; }
      rlAuth = a;
      rlExpired = !a.rt;
      if(rlExpired){ rlId = null; if(live) rlSay(RL_MSG.expired, 'error'); }
      rlPrefs = rlReadPrefs(a.uid);
      const p = rlDecode(rlJson(RL_CACHE_KEY), a.uid);
      if(p){
        const hash = p.h+':'+gnFnv(rlPrefs.off.slice().sort().join(','));
        if(!RP || RP.hash!==hash) rpMake(p, RP && RP.h===p.h ? RP : null);
        else RP.at = p.at;
      } else if(RP && (RP.uid!==a.uid || !rlMemOnly)) { RP = null; RP_RES = new Map(); RP_JOB = null; }
    }
    if(!live) return;          // boot: the index is built when Game History or a review first needs it
    if((RP ? RP.hash : '')!==before){ rpFire('rep'); rpQueue(); }
    rlChanged();
  }
  function rlToggleOpening(id, on){
    if(!RP || !RP.ops.has(id)) return;
    const off = rlPrefs.off.filter(x=> x!==id);
    if(!on) off.push(id);
    rlPrefs = { v:1, uid:RP.uid, off };
    rlSet(RL_PREFS_KEY, JSON.stringify(rlPrefs));
    rpMake(RP.plain, RP);
    rpFire('rep'); rpQueue();
    rlRenderSettings();
  }

  // ---- Settings > Repertoire Lab (A.1) ----
  function rlCount(n, w){ return n.toLocaleString('en-US')+' '+w+(n===1 ? '' : 's'); }
  function rlSummary(){
    if(!RP) return '';
    const W = RP.openings.filter(o=> o.color==='white').length, Bk = RP.openings.length - W;
    let ch = 0, ln = 0;
    RP.openings.forEach(o=>{ ch += o.chapters.length; ln += o.lines; });
    return W+' White opening'+(W===1 ? '' : 's')+', '+Bk+' Black \u00b7 '+rlCount(ch, 'chapter')+', '+rlCount(ln, 'line');
  }
  function rlRenderList(box){
    const key = RP ? RP.h+'|'+RP.openings.length : '';
    if(rlListFor!==key){
      rlListFor = key;
      box.textContent = '';
      if(RP) RP.openings.forEach(o=>{
        const lab = document.createElement('label'); lab.className = 'rl-op';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.dataset.id = o.id;
        cb.addEventListener('change', ()=> rlToggleOpening(o.id, cb.checked));
        const nm = document.createElement('span'); nm.className = 'rl-op-name'; nm.textContent = o.name;
        const sub = document.createElement('span'); sub.className = 'rl-op-sub';
        sub.textContent = (o.color==='black' ? 'Black' : 'White')+' \u00b7 '+(o.lines ? rlCount(o.chapters.length, 'chapter')+' \u00b7 '+rlCount(o.lines, 'line') : 'no lines yet');
        lab.append(cb, ' ', nm, ' ', sub);
        box.appendChild(lab);
      });
    }
    box.querySelectorAll('input[type=checkbox]').forEach(cb=>{ const on = !!RP && RP.on.has(cb.dataset.id); cb.checked = on; cb.closest('.rl-op').classList.toggle('is-off', !on); });
  }
  // does a Content-Security-Policy let fetch() reach https://<host>? (connect-src, else default-src)
  var RL_HOSTS = ['identitytoolkit.googleapis.com', 'securetoken.googleapis.com', 'firestore.googleapis.com'];
  function rlCspAllows(policy, host){
    const dirs = {};
    String(policy || '').split(';').forEach(d=>{ const t = d.trim().split(/\s+/); if(t[0] && !(t[0].toLowerCase() in dirs)) dirs[t[0].toLowerCase()] = t.slice(1); });
    const src = dirs['connect-src'] || dirs['default-src'];
    if(!src) return true;
    return src.some(x=>{
      x = x.toLowerCase();
      if(x==='*' || x==='https:') return true;
      const m = /^(?:https:\/\/)?(\*\.)?([a-z0-9.-]+)(?::(?:\d+|\*))?(?:\/.*)?$/.exec(x);
      if(!m) return false;
      return m[1] ? host.slice(-(m[2].length + 1))==='.'+m[2] : host===m[2];
    });
  }
  function rlRenderSettings(){
    const $ = (id)=> document.getElementById(id);
    const status = $('rl-status');
    if(!status) return;
    const fa = document.activeElement, field = $('rl-field'), hadFocus = !!fa && fa!==document.body && !!field && field.contains(fa);
    const s = rlState(), signing = rlPhase==='signing', reading = rlPhase==='reading';
    const label = signing ? 'Signing in\u2026' : reading ? 'Reading your repertoire\u2026' : s==='blocked' ? 'Can\u2019t connect here'
      : s==='expired' ? 'Sign-in expired' : s==='in' ? 'Connected' : 'Not connected';
    status.textContent = label;
    status.classList.toggle('connected', s==='in' && !rlPhase);
    status.classList.toggle('error', !rlPhase && (s==='blocked' || s==='expired'));
    const showForm = signing || !rlAuth || rlExpired;
    $('rl-form').hidden = !showForm;
    $('rl-hint').hidden = !showForm;
    const btn = $('rl-signin');
    btn.disabled = signing;
    btn.textContent = signing ? 'Signing in\u2026' : 'Sign in';
    const em = $('rl-email');
    if(rlExpired && rlAuth && !em.value) em.value = rlAuth.email;
    const signed = $('rl-signed');
    signed.hidden = !(rlAuth && !signing);
    $('rl-who').hidden = rlExpired;
    $('rl-who').textContent = rlAuth ? 'Signed in as '+rlAuth.email : '';
    rlRenderSum();
    const list = $('rl-openings');
    list.hidden = !RP || rlExpired || !RP.openings.length;
    $('rl-list-hint').hidden = list.hidden;
    if(!list.hidden) rlRenderList(list);
    $('rl-refresh').hidden = rlExpired;
    $('rl-refresh').disabled = reading;
    const msg = $('rl-msg');
    msg.textContent = rlMsgText;
    msg.classList.toggle('is-error', rlMsgKind==='error');
    // the control that had the keyboard was hidden or turned off (signed in, Refresh, signed out):
    // it goes to "Signed in as ..." or the email field, not to the page behind the dialog
    if(hadFocus && (!fa.isConnected || fa.disabled || fa.closest('[hidden]'))){
      const t = !$('rl-signed').hidden && !$('rl-who').hidden ? $('rl-who') : !$('rl-form').hidden ? $('rl-email') : null;
      if(t) try{ t.focus({ preventScroll:true }); }catch(e){}
    }
  }
  // the summary: what's in your repertoire, when it was read, and the sorting while a job runs
  function rlRenderSum(){
    const sum = document.getElementById('rl-sum');
    if(!sum) return;
    const sp = RP && !rlExpired && RP_JOB ? rpProgress() : null, sorting = !!sp && sp.running && sp.total > 0;
    const t = RP ? rlSummary()+(rlExpired ? ' (still using the copy from '+relTime(RP.at)+')' : ' \u00b7 updated '+relTime(RP.at))
      +(sorting ? ' \u00b7 sorting '+sp.done.toLocaleString('en-US')+' of '+sp.total.toLocaleString('en-US')+' games\u2026' : '') : '';
    if(sum.textContent!==t) sum.textContent = t;
    sum.hidden = !RP;
  }
  // the sorting moves on while Settings is open: that line follows, a few times a second at most
  // (and the job's last batch clears it even with Settings closed)
  let rlSortT = 0;
  rpOnChange(()=>{
    const ov = document.getElementById('settings-overlay');
    if(rlSortT || (RP_JOB && (!ov || !ov.classList.contains('active')))) return;
    rlSortT = setTimeout(()=>{ rlSortT = 0; rlRenderSum(); }, RP_JOB ? 300 : 0);
  });
  function rlOpenSettings(){
    const ov = document.getElementById('settings-overlay');
    if(ov) ov.classList.add('active');
    rlRenderSettings();
    const f = document.getElementById('rl-field');
    if(f && f.scrollIntoView) f.scrollIntoView({ block:'start' });
    const t = document.getElementById(rlAuth && !rlExpired ? (rlPhase ? 'rl-signout' : 'rl-refresh') : 'rl-email');
    if(t){ try{ t.focus({ preventScroll:true }); }catch(e){ t.focus(); } }
  }
  document.getElementById('rl-form').addEventListener('submit', async (e)=>{
    e.preventDefault();
    if(rlPhase==='signing') return;
    const em = document.getElementById('rl-email'), pw = document.getElementById('rl-password');
    const email = em.value.trim();
    if(!email){ rlSay(RL_MSG.noemail, 'error'); rlRenderSettings(); em.focus(); return; }
    if(!pw.value){ rlSay(RL_MSG.password, 'error'); rlRenderSettings(); pw.focus(); return; }
    em.value = email;
    const ok = await rlSignIn(email, pw.value);
    if(ok) pw.value = '';
    else if(rlSignErr){
      const f = (rlSignErr==='email' || rlSignErr==='noemail') ? em : pw;
      const ov = document.getElementById('settings-overlay');
      if(ov && ov.classList.contains('active')) f.focus();
    }
  });
  document.getElementById('rl-refresh').addEventListener('click', ()=> rlRead('refresh'));
  document.getElementById('rl-signout').addEventListener('click', rlSignOut);
  document.getElementById('settings-fab').addEventListener('click', ()=> rlRenderSettings());
  document.addEventListener('securitypolicyviolation', (e)=>{
    try{ if(/^https:\/\/[a-z]+\.googleapis\.com/.test(String(e.blockedURI || '')) || /connect-src/.test(String(e.violatedDirective || e.effectiveDirective || ''))) rlCspAt = Date.now(); }catch(x){}
    // any refused request (a Lichess call in the hosted copy) carries the page's policy: when it
    // wouldn't let Repertoire Lab's hosts through either, say so before anyone types a password
    try{
      if(!rlBlocked && !rlPhase && e.originalPolicy && RL_HOSTS.some(h=> !rlCspAllows(e.originalPolicy, h))){
        rlBlocked = true;
        if(!rlMsgText) rlSay(RL_MSG.blocked, 'error');
        rlChanged();
      }
    }catch(x){}
  });
  window.addEventListener('storage', (e)=>{
    if(e.key===null || e.key===RL_AUTH_KEY || e.key===RL_CACHE_KEY || e.key===RL_PREFS_KEY) rlFromStorage(true);
  });
  rlFromStorage(false);
  rlRenderSettings();

