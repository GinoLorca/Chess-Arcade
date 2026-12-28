  /* ---- Train it's sync, its data (stage 3, 2026-12-22; SPEC 10): the tokens (each ASCII, with its own gnFnv checksum of
     everything before its last ':'): r1, one record of yours without its games; g1, one game of a record; t1, this device's
     attempts of one key (split when over HRS_CMT). The chapter's PGN (trsPgn, as qsPgn: the tokens after atr1, packed by hrsPack)
     and its reader (trsChapter, trsStudy, as qsChapter and qsReadAll read theirs: a cut export or a cut chapter reads as nothing;
     a refused token is counted and never stops the rest). The merges: records (trsMergeR: union by key, the smaller at, the same
     pick on every device; games joined by id+q, newest first, each with the record's own move (check-1); stored with rx:1 by
     trPut) and attempts (trMergeA: one readwrite transaction on Puzzles' store a, each key's stored row joined with GZ.A's, the
     incoming entries and this device's own from the outbox). The outbox (trNoteAttempt: this device's attempts of Train it's keys,
     store o and TR.o, held until the answers store and your records are read: must-never 12). Two windows: { a:[keys] } reads those
     rows again and joins them into GZ.A (trARead), never writing. Nothing here asks Lichess: the sync's run reads and writes ---- */
  // TRS_LIP: a Lichess token's shape (must-never 10): no token that holds it is made, so no chapter holds one (only a g1 could:
  // base64url of an opponent's name that isn't plain ASCII; the game is then not sent)
  var TRS_UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/, TRS_SAN = /^[A-Za-z0-9+#=!?-]{2,12}$/, TRS_LIP = /l[i]p_[0-9A-Za-z]{16,}/;
  // a key's four FEN fields as Train it writes them (wdFen): 8 ranks of 8 (no two digits side by side), one king a side, no pawn on
  // the first or last rank; the side; castling (- or KQkq in that order); en passant (- or a square of the rank it can be on)
  function trsFen4Ok(s){
    const p = typeof s==='string' ? s.split(' ') : [];
    if(p.length!==4 || !/^[wb]$/.test(p[1]) || !p[2] || !/^(?:-|K?Q?k?q?)$/.test(p[2]) || !(p[3]==='-' || (p[1]==='w' ? /^[a-h]6$/ : /^[a-h]3$/).test(p[3]))) return false;
    const R = p[0].split('/');
    if(R.length!==8 || !R.every(r=> /^(?:[pnbrqkPNBRQK]|[1-8](?![1-8]))+$/.test(r) && r.replace(/[1-8]/g, (d)=> '.'.repeat(Number(d))).length===8)) return false;
    return !/[pP]/.test(R[0] + R[7]) && (p[0].match(/K/g) || []).length===1 && (p[0].match(/k/g) || []).length===1;
  }
  // text as base64url (UTF-8, no padding), and back (null unless it is exactly what trsB64 writes)
  function trsB64(s){
    let b = '';
    new TextEncoder().encode(String(s==null ? '' : s)).forEach(c=>{ b += String.fromCharCode(c); });
    return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function trsB64Dec(t){
    if(typeof t!=='string' || !/^[A-Za-z0-9_-]*$/.test(t)) return null;
    try{
      const b = atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), u = new Uint8Array(b.length);
      for(let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      const s = new TextDecoder('utf-8', { fatal:true }).decode(u);
      return trsB64(s)===t ? s : null;
    }catch(e){ return null; }
  }
  function trsInt(v, max){ return typeof v==='number' && Number.isInteger(v) && Math.abs(v) <= max ? String(v) : null; }
  // ---- the tokens ('' when a value doesn't fit the token, or the token wouldn't fit a comment: HRS_CMT - 6, as qsPend sends) ----
  // r1:<fen4 with _>:<top u.cp,...>:<ok u,...>:<ok2 u,...>:<bl u,...>:<my u.cp>:<pass>:<mt a.b>:<card.m.role.pl>:<sol>:<at base36>:<fnv>
  function trsR1(r){
    if(!trRecOk(r)) return '';
    const f4 = r.f.slice(2), U = (u)=> typeof u==='string' && TRS_UCI.test(u), I = (v)=> trsInt(v, 999999);
    const L = (a)=> Array.isArray(a) && a.every(U) ? a.join(',') : null;
    const top = r.top.every(x=> U(x[0]) && I(x[1])!==null) ? r.top.map(x=> x[0]+'.'+I(x[1])).join(',') : null;
    const ok = L(r.ok), ok2 = L(r.ok2==null ? [] : r.ok2), bl = L(r.bl==null ? [] : r.bl), pass = I(r.pass);
    const my = U(r.my[0]) && I(r.my[1])!==null ? r.my[0]+'.'+I(r.my[1]) : null;
    const mt = Array.isArray(r.mt) && I(r.mt[0])!==null && I(r.mt[1])!==null ? I(r.mt[0])+'.'+I(r.mt[1]) : null;
    const st = /^[a-z0-9-]{1,40}$/.test(r.st[0]) && trsInt(r.st[1], 9)!==null && r.st[1] >= 0 && trsInt(r.pl, 999)!==null && r.pl >= 0 ? r.st[0]+'.'+r.st[1]+'.'+r.st[2]+'.'+r.pl : null;
    const at = Number.isInteger(r.at) && r.at > 0 ? r.at.toString(36) : null;
    if(!trsFen4Ok(f4) || !ok || [top, ok2, bl, my, pass, mt, st, at].some(x=> x===null) || !U(r.sol)) return '';
    const t = 'r1:'+f4.replace(/ /g, '_')+':'+[top, ok, ok2, bl, my, pass, mt, st, r.sol, at].join(':'), T = t+':'+gnFnv(t);
    return T.length <= HRS_CMT - 6 && !TRS_LIP.test(T) ? T : '';
  }
  // g1:<fen4 with _>:<id.q.at36.site.speed.res.me.gm.myR.oppR.tc.ph.len>:<u b64url>:<opp b64url>:<toks SAN,...>:<fnv> (empty values allowed)
  function trsG1(r, G){
    if(!r || typeof r.f!=='string' || !G || typeof G!=='object') return '';
    const f4 = r.f.slice(2), toks = String(G.toks || '').split(' ').filter(Boolean), R = (v)=> v==null ? '' : trsInt(v, 99999);
    const x = [String(G.id || ''), trsInt(G.q, 600), G.at==null || G.at==='' ? '' : Number.isInteger(G.at) && G.at >= 0 ? G.at.toString(36) : null, G.site || '', G.speed || '', G.res || '', G.me || '',
      G.gm || '', R(G.myR), R(G.oppR), G.tc || '', G.ph || '', trsInt(G.len, 9999)];
    if(!trsFen4Ok(f4) || x.some(v=> v===null || typeof v!=='string') || !HRS_GID.test(x[0]) || !(G.q >= 1) || toks.length!==G.q || !toks.every(s=> TRS_SAN.test(s))) return '';
    if(!/^[cl]?$/.test(x[3]) || !/^[A-Za-z]{0,20}$/.test(x[4]) || !/^(?:win|loss|draw)?$/.test(x[5]) || !/^[wb]?$/.test(x[6]) || !(x[7]==='' || TRS_UCI.test(x[7]))
      || !/^(?:\d{1,6}\+\d{1,6})?$/.test(x[10]) || !/^[ome]?$/.test(x[11]) || G.len < 0) return '';
    const u = String(G.u || ''), opp = String(G.opp==null ? '' : G.opp);
    if(!/^[a-z0-9_-]{0,40}$/.test(u) || opp.length > 80) return '';
    const t = 'g1:'+f4.replace(/ /g, '_')+':'+x.join('.')+':'+trsB64(u)+':'+trsB64(opp)+':'+toks.join(','), T = t+':'+gnFnv(t);
    return T.length <= HRS_CMT - 6 && !TRS_LIP.test(T) ? T : '';
  }
  // t1:<fen4 with _>:<at36.r.ms36.dv[.uci]>,...:<fnv>, as many tokens as it takes (a list over HRS_CMT is split); an entry that
  // doesn't fit (r not in shxvc, dv not 4 of [a-z0-9], a uci that isn't one) is left out
  function trsT1(f, L){
    const f4 = typeof f==='string' ? f.slice(2) : '';
    if(!trsFen4Ok(f4) || f.slice(0, 2)!=='w:' || !Array.isArray(L)) return [];
    const one = (e)=> Array.isArray(e) && Number.isInteger(e[0]) && e[0] > 0 && /^[shxvc]$/.test(String(e[1])) && Number.isFinite(e[2]) && e[2] >= 0 && /^[a-z0-9]{4}$/.test(String(e[3]))
      && (e[4]==null || e[4]==='' || TRS_UCI.test(String(e[4]))) ? e[0].toString(36)+'.'+e[1]+'.'+Math.round(e[2]).toString(36)+'.'+e[3]+(e[4] ? '.'+e[4] : '') : '';
    const head = 't1:'+f4.replace(/ /g, '_')+':', tok = (P)=>{ const t = head+P.join(','); return t+':'+gnFnv(t); }, out = [];
    let cur = [];
    L.map(one).filter(Boolean).forEach(p=>{
      if(cur.length && head.length + cur.join(',').length + 1 + p.length + 9 > HRS_CMT - 6){ out.push(tok(cur)); cur = []; }
      cur.push(p);
    });
    if(cur.length) out.push(tok(cur));
    return out.filter(t=> t.length <= HRS_CMT - 6 && !TRS_LIP.test(t));
  }
  // a token read: { r1 }, { g1 } or { t1 } (each with f, the key), or { why } when refused: cmt (over HRS_CMT), type (not a kind
  // this build knows: a newer build's), bad (it doesn't parse), sum (the checksum), fen (the FEN doesn't parse), sol (the solution
  // isn't one of the right moves), q (not 1-600), toks (not q moves), at (later than now + 1 day). Never throws
  function trsDec(t, now){
    try{
      now = typeof now==='number' ? now : Date.now();
      if(typeof t!=='string' || !t) return { why:'bad' };
      if(t.length > HRS_CMT) return { why:'cmt' };
      const p = t.split(':'), n = p[0]==='r1' ? 13 : p[0]==='g1' ? 7 : p[0]==='t1' ? 4 : 0;
      if(!n) return { why:'type' };
      if(p.length!==n || !/^[0-9a-f]{8}$/.test(p[n - 1])) return { why:'bad' };
      if(gnFnv(t.slice(0, t.lastIndexOf(':')))!==p[n - 1]) return { why:'sum' };
      const f4 = p[1].replace(/_/g, ' ');
      if(!trsFen4Ok(f4)) return { why:'fen' };
      const f = 'w:'+f4, soon = now + 86400e3;
      if(n===13){
        const N = (s)=> /^-?\d{1,6}$/.test(s) ? Number(s) : NaN, U = (u)=> TRS_UCI.test(u);
        const L = (s, empty)=>{ if(!s) return empty ? [] : null; const a = s.split(','); return a.every(U) ? a : null; };
        const top = p[2] ? p[2].split(',').map(x=>{ const y = x.split('.'); return y.length===2 && U(y[0]) && !isNaN(N(y[1])) ? [y[0], N(y[1])] : null; }) : [];
        const ok = L(p[3], false), ok2 = L(p[4], true), bl = L(p[5], true), my = p[6].split('.'), pass = N(p[7]), mt = p[8].split('.'), st = /^([a-z0-9-]{1,40})\.(\d)\.([ab])\.(\d{1,3})$/.exec(p[9]);
        if(!top.length || top.some(x=> !x) || !ok || !ok2 || !bl || my.length!==2 || !U(my[0]) || isNaN(N(my[1])) || isNaN(pass) || mt.length!==2 || isNaN(N(mt[0])) || isNaN(N(mt[1]))
          || !st || !U(p[10]) || !/^[0-9a-z]{1,10}$/.test(p[11]) || !(parseInt(p[11], 36) > 0)) return { why:'bad' };
        if(ok.indexOf(p[10]) < 0) return { why:'sol' };
        const at = parseInt(p[11], 36);
        if(at > soon) return { why:'at' };
        return { r1:{ f, top, ok, ok2, bl, my:[my[0], N(my[1])], pass, mt:[N(mt[0]), N(mt[1])], sol:p[10], st:[st[1], Number(st[2]), st[3]], pl:Number(st[4]), at, t } };
      }
      if(n===7){
        const x = p[2].split('.');
        if(x.length!==13 || !HRS_GID.test(x[0]) || !/^\d{1,6}$/.test(x[1]) || !/^[0-9a-z]{0,10}$/.test(x[2]) || !/^[cl]?$/.test(x[3]) || !/^[A-Za-z]{0,20}$/.test(x[4]) || !/^(?:win|loss|draw)?$/.test(x[5])
          || !/^[wb]?$/.test(x[6]) || !(x[7]==='' || TRS_UCI.test(x[7])) || !/^(?:-?\d{1,5})?$/.test(x[8]) || !/^(?:-?\d{1,5})?$/.test(x[9]) || !/^(?:\d{1,6}\+\d{1,6})?$/.test(x[10])
          || !/^[ome]?$/.test(x[11]) || !/^\d{1,4}$/.test(x[12])) return { why:'bad' };
        const u = trsB64Dec(p[3]), opp = trsB64Dec(p[4]), toks = p[5] ? p[5].split(',') : [];
        if(u===null || opp===null || !/^[a-z0-9_-]{0,40}$/.test(u) || opp.length > 80 || !toks.every(s=> TRS_SAN.test(s))) return { why:'bad' };
        const q = Number(x[1]), at = x[2]==='' ? null : parseInt(x[2], 36);
        if(!(q >= 1 && q <= 600)) return { why:'q' };
        if(toks.length!==q) return { why:'toks' };
        if(at!==null && at > soon) return { why:'at' };
        return { g1:{ f, G:{ opp, oppR:x[9]==='' ? null : Number(x[9]), myR:x[8]==='' ? null : Number(x[8]), me:x[6], at, site:x[3], speed:x[4], tc:x[10], ph:x[11],
          id:x[0], q, toks, gm:x[7], res:x[5], len:Number(x[12]), u }, t } };
      }
      if(!p[2]) return { why:'bad' };
      const e = [];
      for(const s of p[2].split(',')){
        const y = /^([0-9a-z]{1,10})\.([shxvc])\.([0-9a-z]{1,8})\.([a-z0-9]{4})(?:\.([a-h][1-8][a-h][1-8][qrbn]?))?$/.exec(s), at = y ? parseInt(y[1], 36) : 0;
        if(!y || !(at > 0)) return { why:'bad' };
        if(at > soon) return { why:'at' };
        const a = [at, y[2], parseInt(y[3], 36), y[4]];
        if(y[5]) a.push(y[5]);
        e.push(a);
      }
      return { t1:{ f, e, t } };
    }catch(x){ return { why:'bad' }; }
  }
  // ---- chapters: as the quick scores' (hrsPack: comments of HRS_CMT characters, HRS_PER a chapter, HRS_PARTS chapters a study) ----
  function trsPgn(dev, seq, comments){
    const c = comments.map((L, i)=> HRS_MV[i]+' { '+TR_TAG+' '+L.join(' ')+' }');
    if(!c.length) c.push(HRS_MV[0]);
    return '[Event "'+TR_NAME+'"]\n[Result "*"]\n[ChapterName "tr-'+dev+'-'+seq+'"]\n\n{ Train it progress kept by Chess Arcade for your other devices. '+TR_TAG+' @'+dev+'-'+seq+' } '+c.join(' ')+' *';
  }
  // one chapter of the study's export: { s, c, dev, seq, toks (as written), r1, g1, t1, bad (refused, by why) }; null when it isn't
  // one of ours, or is cut (it doesn't end with its result). A kind this build doesn't know stays in toks as it came
  function trsChapter(text, now){
    if(typeof text!=='string') return null;
    const u = /\[ChapterURL "[^"]*\/study\/(\w{8})\/(\w{8})"\]/.exec(text);
    if(!u || !/(?:\*|1-0|0-1|1\/2-1\/2)\s*$/.test(text)) return null;
    const out = { s:u[1], c:u[2], dev:'', seq:0, toks:[], r1:[], g1:[], t1:[], bad:{}, ours:false }, re = /\{([^}]*)\}/g;
    now = typeof now==='number' ? now : Date.now();
    let m;
    while((m = re.exec(text))){
      const w = m[1].trim().split(/\s+/), i = w.indexOf(TR_TAG);
      if(i < 0) continue;
      out.ours = true;
      for(let j = i + 1; j < w.length; j++){
        const t = w[j];
        if(t.charAt(0)==='@'){ const d = /^@([a-z0-9]{6})-(\d{1,6})$/.exec(t); if(d){ out.dev = d[1]; out.seq = Number(d[2]); } continue; }
        if(out.toks.length >= 3000) continue;
        const x = trsDec(t, now);
        if(x.r1){ out.r1.push(x.r1); out.toks.push(t); }
        else if(x.g1){ out.g1.push(x.g1); out.toks.push(t); }
        else if(x.t1){ out.t1.push(x.t1); out.toks.push(t); }
        else {
          out.bad[x.why] = (out.bad[x.why] || 0) + 1;
          if(x.why==='type' && t.length <= HRS_CMT && /^[a-z]\d{1,3}:[!-z|~]+$/.test(t)) out.toks.push(t);          // a newer build's: kept as it came
        }
      }
    }
    return out.ours ? out : null;
  }
  // a study's export (every chapter, as qsReadAll splits it), or null when the reply is cut (it doesn't end with a result): then
  // nothing of that study is read. { n (its chapters), chs (ours) }
  function trsStudy(text, now){
    if(typeof text!=='string' || !/(?:\*|1-0|0-1|1\/2-1\/2)\s*$/.test(text)) return null;
    const chs = [];
    let n = 0;
    for(const g of text.trim().split(/\n\n(?=\[)/)){
      if(!g) continue;
      n++;
      const c = trsChapter(g, now);
      if(c) chs.push(c);
    }
    return { n, chs };
  }
  // ---- the merge of records (SPEC 10): union by key. The same key from two devices: the smaller at wins (then the smaller r1:
  // the same pick on every device), its games joined with every other copy's by id+q, newest first, each with the record's own
  // move (check-1, the lead's L2: a g1 with another game move is refused, a game of yours with another is left out), each game's
  // moves reaching the record's board; the read ones stored with rx:1 (never sent again by this device). A master position's board
  // keeps the master (trTake). cnt(why) counts what was refused; the records to store ----
  function trsRecOf(it){ const r = {}; TRL_REC.forEach(k=>{ if(it[k]!==undefined) r[k] = it[k]; }); return r; }
  function trsBoard(toks){
    let b = wdbStart();
    for(let i = 0; i < toks.length && b; i++){ const mv = wdParseSan(b, toks[i]); b = mv ? wdPush(b, mv) : null; }
    return b;
  }
  // a g1's game as 3.3 keeps it (san: the game move's, wdSan, as trlRecord has it from the game), or null when its moves don't reach
  // the record's board or its move isn't legal there; fen: that board's, with this game's counters
  function trsGame(x){
    const G = x.G, b = trsBoard(G.toks);
    if(!b || wdpKey(wdFen(b))!==x.f) return null;
    const m = wdLegal(b).find(y=> wdUci(y)===G.gm);
    if(!m) return null;
    return { G:{ opp:G.opp, oppR:G.oppR, myR:G.myR, me:G.me, at:G.at, site:G.site, speed:G.speed, tc:G.tc, ph:G.ph, id:G.id, q:G.q, san:wdSan(b, m), toks:G.toks.join(' '),
      gm:G.gm, src:'s', res:G.res, len:G.len, u:G.u }, fen:wdFen(b) };
  }
  function trsNewest(a, b){ return (Number(b.at) || 0) - (Number(a.at) || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || a.q - b.q; }
  function trsMergeR(chs, cnt){
    const cand = new Map(), inG = new Map(), put = [], by = (a, b)=> a.t < b.t ? -1 : a.t > b.t ? 1 : 0;
    chs.forEach(c=> c.r1.forEach(x=>{ if(!cand.has(x.f)) cand.set(x.f, []); cand.get(x.f).push(x); }));
    chs.forEach(c=> c.g1.forEach(x=>{ if(!cand.has(x.f)){ cnt('orphan'); return; } if(!inG.has(x.f)) inG.set(x.f, []); inG.get(x.f).push(x); }));
    cand.forEach((L, f)=>{
      const it = TR.P.get(f);
      if(it && trMasterIt(it)){ cnt('master'); return; }
      const w = L.slice().sort((a, b)=> a.at - b.at || by(a, b))[0], loc = it ? trsRecOf(it) : null;
      const mine = !!loc && (loc.at < w.at || (loc.at===w.at && trsR1(loc) <= w.t)), my0 = String(mine ? loc.my[0] : w.my[0]), seen = new Map(), fens = new Map();
      if(loc) (loc.games || []).forEach(G=>{ if(!G) return; if(String(G.gm)!==my0){ cnt('mine'); return; } seen.set(G.id+'|'+G.q, G); });
      (inG.get(f) || []).slice().sort(by).forEach(x=>{
        if(x.G.gm!==my0){ cnt('gm'); return; }
        const k = x.G.id+'|'+x.G.q;
        if(seen.has(k)) return;
        const y = trsGame(x);
        if(!y){ cnt('board'); return; }
        seen.set(k, y.G); fens.set(k, y.fen);
      });
      const games = Array.from(seen.values()).sort(trsNewest);
      if(!games.length){ cnt('nog'); return; }
      let r;
      if(mine){ r = Object.assign({}, loc, { games }); if(JSON.stringify(r)===JSON.stringify(loc)) return; }
      else {
        let fen = '';
        for(const G of games){ const k = G.id+'|'+G.q, b = fens.has(k) ? null : trsBoard(String(G.toks || '').split(' ').filter(Boolean)); fen = fens.get(k) || (b && wdpKey(wdFen(b))===f ? wdFen(b) : ''); if(fen) break; }
        r = { f, v:1, fen, top:w.top, ok:w.ok, ok2:w.ok2, bl:w.bl, my:w.my, pass:w.pass, mt:w.mt, sol:w.sol, st:w.st, pl:w.pl, src:'g', nd:TR_NODES.top, at:w.at, dv:'',
          rx:1, u:loc && loc.u===0 ? 0 : 1, games };
      }
      if(trRecOk(r)) put.push(r); else cnt('bad');
    });
    return put;
  }
  // ---- the merge of attempts (trMergeA) and its join. Entries by (at, dv): the same one twice keeps the further state (c 1, x 2,
  // h s v 3; a tie the longer ms, then the text: the same on every device); a new one on or before a fold's last day (A.b[2]) is
  // late (counted, dropped); then by at, the fold past 20 into A.b exactly as gzRecord, gzLadder. rows: the stored row and GZ.A's ----
  function trARank(x){ return x==='c' ? 1 : x==='x' ? 2 : (x==='h' || x==='s' || x==='v') ? 3 : 0; }
  function trABetter(a, b){
    const ra = trARank(a[1]), rb = trARank(b[1]);
    if(ra!==rb) return rb > ra ? b : a;
    if(Number(a[2])!==Number(b[2])) return Number(b[2]) > Number(a[2]) ? b : a;
    return JSON.stringify(b) > JSON.stringify(a) ? b : a;
  }
  function trAEntOk(e){ return Array.isArray(e) && e.length >= 4 && Number.isInteger(e[0]) && e[0] > 0 && /^[shxvc]$/.test(String(e[1])) && Number.isFinite(e[2]) && typeof e[3]==='string'; }
  function trASig(A){ return A ? JSON.stringify([A.lv, A.due, A.t, A.b || null]) : ''; }
  function trAJoin(f, rows, extra){
    const R = rows.filter(r=> !!r && typeof r==='object' && Array.isArray(r.t)), E = new Map(), bOk = (b)=> Array.isArray(b) && b.length===3 && Number.isFinite(Number(b[2]));
    let b = null, late = 0;
    R.forEach(r=>{ if(bOk(r.b) && (!b || Number(r.b[2]) > Number(b[2]))) b = r.b; });
    const owns = (r)=> !b || (bOk(r.b) && JSON.stringify(r.b)===JSON.stringify(b));
    const add = (e, old)=>{
      if(old ? !(Array.isArray(e) && Number.isFinite(e[0])) : !trAEntOk(e)) return;
      const k = e[0]+'|'+e[3], o = E.get(k);
      if(o){ E.set(k, trABetter(o, e)); return; }
      if(!old && b && gzDay(e[0]) <= Number(b[2])){ late++; return; }
      E.set(k, e.slice());
    };
    R.forEach(r=>{ if(owns(r)) r.t.forEach(e=> add(e, true)); });
    R.forEach(r=>{ if(!owns(r)) r.t.forEach(e=> add(e, false)); });
    (extra || []).forEach(e=> add(e, false));
    if(!R.length && !E.size) return { A:null, late };
    const t = Array.from(E.values()).sort((x, y)=> x[0] - y[0] || (String(x[3]) < String(y[3]) ? -1 : String(x[3]) > String(y[3]) ? 1 : 0));
    const A = Object.assign({}, R.length ? R[R.length - 1] : { f, lv:0, due:0 }, { t });
    if(b) A.b = b.slice(); else delete A.b;
    if(A.t.length > 20){
      const cut = A.t.slice(0, A.t.length - 20), B = gzLadder({ b:A.b, t:cut });
      A.b = [B.lv, B.due, gzDay(cut[cut.length - 1][0])]; A.t = A.t.slice(-20);
    }
    gzLadder(A);
    return { A, late };
  }
  // the read's attempts (inc: key -> entries) into this device: only Train it's keys (TR.P; the others counted, nokey), joined with
  // this device's own from the outbox (store o read again first) in ONE readwrite transaction on Puzzles' store a: each key's row
  // read, joined (trAJoin) and put when it changed; then GZ.A, GZ_AV++, GZ_FV++, TR_BC { a:[keys] } and the page. A.b is never sent.
  // With the answers store in memory only (GZ_MEM): joined in memory. Resolves { ok, keys (rows changed), late, nokey }; null before
  // the answers store is read, and in Repertoire Lab
  function trMergeA(inc){
    if(trRl() || !GZ_LOADED) return Promise.resolve(null);
    const X = new Map(), no = new Set(), add = (f, e)=>{ if(!X.has(f)) X.set(f, []); X.get(f).push(e); };
    if(inc instanceof Map) inc.forEach((L, f)=>{ if(typeof f!=='string' || !TR.P.has(f)){ no.add(f); return; } if(!X.has(f)) X.set(f, []); (Array.isArray(L) ? L : []).forEach(e=> add(f, e)); });
    return trOLoad().then(()=>{
      TR.o.forEach(r=>{ if(TR.P.has(r.f)) add(r.f, r.e); });
      const keys = Array.from(X.keys()), snap = new Map(), stored = [], mem = [];
      let late = 0;
      const join = (f, row)=>{
        const cur = GZ.A.get(f), J = trAJoin(f, [row, cur], X.get(f));
        snap.set(f, cur); late += J.late;
        if(!J.A) return;
        if(trASig(J.A)!==trASig(row)) stored.push([f, J.A]);
        if(trASig(J.A)!==trASig(cur)) mem.push([f, J.A]);
      };
      const done = (ok, post)=>{
        mem.forEach(([f, A])=>{ const cur = GZ.A.get(f); GZ.A.set(f, cur && cur!==snap.get(f) ? trAJoin(f, [A, cur], []).A : A); });          // (an answer meanwhile: joined too)
        if(mem.length){ GZ_AV++; GZ_FV++; }
        if(post && stored.length) trBcPost({ a:stored.map(x=> x[0]) });
        if(mem.length) trSeen();
        return { ok, keys:stored.map(x=> x[0]), late, nokey:no.size };
      };
      if(!keys.length) return { ok:true, keys:[], late:0, nokey:no.size };
      if(GZ_MEM){ keys.forEach(f=> join(f, null)); stored.length = 0; return done(false, false); }
      return gzIdb().then((db)=> new Promise((res)=>{
        if(!db){ keys.forEach(f=> join(f, null)); stored.length = 0; return res(done(false, false)); }
        try{
          const tx = db.transaction(['a'], 'readwrite'), st = tx.objectStore('a');
          keys.forEach(f=>{ const q = st.get(f); q.onsuccess = ()=>{ const n = stored.length; join(f, q.result || null); if(stored.length > n) st.put(stored[stored.length - 1][1]); }; });
          tx.oncomplete = ()=> res(done(true, true));
          tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} gzLost(); res(done(false, false)); };
          tx.onabort = ()=>{ gzLost(); res(done(false, false)); };
        }catch(e){ gzLost(); res(done(false, false)); }
      })).catch(()=> done(false, false));
    });
  }
  // what a whole read found (the chapters of every part): the records, then the attempts. { stored (the records kept by the
  // database), recs (records put), A (trMergeA's: null before the answers store is read), bad (refused, by why, with the chapters' own) }
  async function trsMerge(chs){
    if(trRl()) return { stored:false, recs:0, A:null, bad:{} };
    if(TR.ld!==2) await trLoad();          // (your records read first: a record of this device's is never put over unread)
    const bad = {}, cnt = (k)=>{ bad[k] = (bad[k] || 0) + 1; }, L = Array.isArray(chs) ? chs.filter(c=> !!c && Array.isArray(c.r1)) : [];
    L.forEach(c=> Object.keys(c.bad || {}).forEach(k=>{ bad[k] = (bad[k] || 0) + c.bad[k]; }));
    const P = trsMergeR(L, cnt), stored = P.length ? await trPut({ p:P }) : true, inc = new Map();
    L.forEach(c=> c.t1.forEach(x=>{ if(!inc.has(x.f)) inc.set(x.f, []); x.e.forEach(e=> inc.get(x.f).push(e)); }));
    const A = await trMergeA(inc);
    return { stored, recs:P.length, A, bad };
  }
  // ---- the outbox (SPEC 3.6, store o; SPEC 4's trNoteAttempt): this device's attempts of Train it's keys. Before the answers
  // store and your records are read, held (TR.oq) and noted once they are (must-never 12: nothing written over an unread row,
  // nothing lost); then only a key of TR.P, an attempt of this device's (its tag, GZ.M.dv) and never in Repertoire Lab: the row
  // { k:f|at|dv, f, e, s:0 } in store o and TR.o (an upgrade of the same attempt overwrites it, s:0 again), and once written the
  // other windows told (TR_BC { a:[f] }, after gzIdb() and one task, so gzRecord's own gzPut has run). No write is asked here ----
  function trORowOk(r){ return !!r && typeof r==='object' && typeof r.k==='string' && typeof r.f==='string' && Array.isArray(r.e) && r.k===r.f+'|'+r.e[0]+'|'+r.e[3]; }
  function trNoteAttempt(f, e){
    if(trRl() || typeof f!=='string' || !Array.isArray(e)) return;
    if(!GZ_LOADED || TR.ld!==2){
      TR.oq.push([f, e.slice()]);
      if(!GZ_LOADED && !GZ_LOADING){ GZ_TR = true; gzLoad(); }          // (read for Train it alone, as trReadAnswers asks)
      else if(!TR.ld) trLoad();
      if(!TR.oqT){
        let k = 0;
        // (until both are read, never given up: every 400 ms the first minute, then every 5 s; nothing held is dropped)
        const w = ()=>{ if(GZ_LOADED && TR.ld===2){ TR.oqT = 0; TR.oq.splice(0).forEach(x=> trNoteAttempt(x[0], x[1])); } else TR.oqT = setTimeout(w, k++ < 150 ? 400 : 5000); };
        TR.oqT = setTimeout(w, 400);
      }
      return;
    }
    if(!TR.P.has(f) || !GZ.M.dv || typeof GZ.M.dv.v!=='string' || e[3]!==GZ.M.dv.v) return;
    const row = { k:f+'|'+e[0]+'|'+e[3], f, e:e.slice(), s:0 }, told = ()=>{ gzIdb().then(()=> setTimeout(()=> trBcPost({ a:[f] }), 0)).catch(()=>{}); };
    TR.o.set(row.k, row);
    if(TR.mem){ told(); return; }
    trIdb().then((db)=>{
      if(!db){ trLost(); told(); return; }
      try{
        const tx = db.transaction(['o'], 'readwrite');
        tx.oncomplete = told;
        tx.onerror = (x)=>{ try{ x.preventDefault(); }catch(y){} trLost(); told(); };
        tx.onabort = ()=>{ trLost(); told(); };
        tx.objectStore('o').put(row);
      }catch(x){ trLost(); told(); }
    }).catch(()=>{ trLost(); told(); });
  }
  // the outbox's rows read again (another window may have noted some): a stored row takes the place of this window's unless this
  // window's entry is further (trABetter). Resolves true when read
  function trOLoad(){
    if(trRl() || TR.mem) return Promise.resolve(false);
    return trIdb().then((db)=> new Promise((res)=>{
      if(!db) return res(false);
      try{
        const tx = db.transaction(['o']), q = tx.objectStore('o').getAll();
        q.onsuccess = ()=> (q.result || []).forEach(r=>{ if(!trORowOk(r)) return; const m = TR.o.get(r.k); if(!m || trABetter(m.e, r.e)===r.e) TR.o.set(r.k, r); });
        tx.oncomplete = ()=> res(true);
        tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} res(false); };
        tx.onabort = ()=> res(false);
      }catch(e){ res(false); }
    })).catch(()=> false);
  }
  // two windows (TR_BC { a:[keys] }: another window changed those rows): they are read again from store a and joined into GZ.A
  // (trAJoin), never written; only Train it's keys, once the answers store is read here
  function trARead(keys){
    if(trRl() || !GZ_LOADED || GZ_MEM || !Array.isArray(keys)) return;
    const K = keys.filter(f=> typeof f==='string' && TR.P.has(f));
    if(!K.length) return;
    gzIdb().then((db)=>{
      if(!db) return;
      try{
        const tx = db.transaction(['a']), st = tx.objectStore('a'), got = new Map();
        K.forEach(f=>{ const q = st.get(f); q.onsuccess = ()=>{ if(q.result) got.set(f, q.result); }; });
        tx.oncomplete = ()=>{
          let n = 0;
          got.forEach((row, f)=>{ const cur = GZ.A.get(f), J = trAJoin(f, [row, cur], []); if(J.A && trASig(J.A)!==trASig(cur)){ GZ.A.set(f, J.A); n++; } });
          if(n){ GZ_AV++; GZ_FV++; trSeen(); }
        };
        tx.onerror = (e)=>{ try{ e.preventDefault(); }catch(x){} };
      }catch(e){}
    }).catch(()=>{});
  }
