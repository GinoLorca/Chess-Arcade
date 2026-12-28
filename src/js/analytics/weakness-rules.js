  /* ================= WHAT DO I MISS WHEN NOTHING IS HANGING? (the Weakness Detector, wd*, 2026-12-01) =================
     The rules: classify6.py (~/weakness-work/v6, rules v6) ported as it is, a pure function over what a review keeps (its scores, best
     moves, and at a costly move the engine's lines before and after it with the second line's first move and score: gevLine /
     gevSecond), the board, the phase rule (egOf's) and the structure cards (psMatchAt, the cards' breaks). Checked against
     classify6.py itself on 240 of the user's games, every moment's label and words (test-kits/chess-arcade/wd-card, t_card).
     It needs python-chess's answers to the letter (its move order where the rules take the first of equals, its SAN, its
     repetitions), so it has a small board of its own (wdb*), never the app's. Reads only: no engine, no storage, no requests. */
  var WD_P = 1, WD_N = 2, WD_B = 3, WD_R = 4, WD_Q = 5, WD_K = 6;
  var WD_VAL = [0, 1, 3, 3, 5, 9, 100], WD_NAME = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'], WD_SYM = ' PNBRQK', WD_FILES = 'abcdefgh';
  var WD_T = (function(){
    const kn = [], kg = [], pa = [[], []], inb = (f, r)=> f >= 0 && f < 8 && r >= 0 && r < 8, asc = (a, b)=> a - b;
    for(let s = 0; s < 64; s++){
      const f = s & 7, r = s >> 3, K = [], G = [];
      [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]].forEach(([a, b])=>{ if(inb(f + a, r + b)) K.push((r + b)*8 + f + a); });
      for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++) if((a || b) && inb(f + a, r + b)) G.push((r + b)*8 + f + a);
      kn.push(K.sort(asc)); kg.push(G.sort(asc));
      [0, 1].forEach(c=>{ const rr = r + (c ? -1 : 1), A = []; [-1, 1].forEach(a=>{ if(inb(f + a, rr)) A.push(rr*8 + f + a); }); pa[c].push(A.sort(asc)); });
    }
    return { kn, kg, pa, dB:[[1, 1], [1, -1], [-1, 1], [-1, -1]], dR:[[1, 0], [-1, 0], [0, 1], [0, -1]] };
  })();
  // ---- the board (python-chess's semantics): { q: Int8Array(64) (0 empty, 1-6 White's P N B R Q K, 9-14 Black's), t: 0 White / 1 Black
  // to move, c: castling (1 K, 2 Q, 4 k, 8 q), e: the en passant square after any double push (-1 none), h: halfmove clock, f: fullmove
  // number, pv: the board before (null at the start), mv: the move from it }. Never changed once made. A move: { f, t, pr: 0 or 2-5 } ----
  function wdbStart(){
    const q = new Int8Array(64), back = [WD_R, WD_N, WD_B, WD_Q, WD_K, WD_B, WD_N, WD_R];
    for(let f = 0; f < 8; f++){ q[f] = back[f]; q[8 + f] = WD_P; q[48 + f] = 8 + WD_P; q[56 + f] = 8 + back[f]; }
    return { q, t:0, c:15, e:-1, h:0, f:1, pv:null, mv:null };
  }
  function wdCo(p){ return p > 8 ? 1 : 0; }
  function wdSq(s){ return WD_FILES.charAt(s & 7) + ((s >> 3) + 1); }
  function wdRank(s, color){ const r = s >> 3; return color ? 7 - r : r; }
  function wdDist(a, b){ return Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3))); }
  // the squares the piece on s attacks (python-chess's attacks(s)), low to high
  function wdAtt(b, s){
    const p = b.q[s];
    if(!p) return [];
    const t = p & 7;
    if(t===WD_N) return WD_T.kn[s];
    if(t===WD_K) return WD_T.kg[s];
    if(t===WD_P) return WD_T.pa[wdCo(p)][s];
    const out = [], ds = t===WD_B ? WD_T.dB : t===WD_R ? WD_T.dR : WD_T.dB.concat(WD_T.dR);
    for(const d of ds){ let f = (s & 7) + d[0], r = (s >> 3) + d[1]; while(f >= 0 && f < 8 && r >= 0 && r < 8){ const x = r*8 + f; out.push(x); if(b.q[x]) break; f += d[0]; r += d[1]; } }
    return out.sort((a, b2)=> a - b2);
  }
  // color's pieces that attack s, low to high; one: stop at the first
  function wdAttackers(b, color, s, one){
    const out = [], q = b.q, cb = color ? 8 : 0;
    for(const x of WD_T.kn[s]) if(q[x]===cb + WD_N){ out.push(x); if(one) return out; }
    for(const x of WD_T.kg[s]) if(q[x]===cb + WD_K){ out.push(x); if(one) return out; }
    for(const x of WD_T.pa[1 - color][s]) if(q[x]===cb + WD_P){ out.push(x); if(one) return out; }
    for(let k = 0; k < 8; k++){
      const d = k < 4 ? WD_T.dB[k] : WD_T.dR[k - 4], a = k < 4 ? WD_B : WD_R;
      let f = (s & 7) + d[0], r = (s >> 3) + d[1];
      while(f >= 0 && f < 8 && r >= 0 && r < 8){
        const x = r*8 + f, p = q[x];
        if(p){ if(p===cb + a || p===cb + WD_Q){ out.push(x); if(one) return out; } break; }
        f += d[0]; r += d[1];
      }
    }
    return out.sort((a, b2)=> a - b2);
  }
  function wdHit(b, color, s){ return wdAttackers(b, color, s, true).length > 0; }
  function wdKing(b, color){ const k = (color ? 8 : 0) + WD_K; for(let s = 0; s < 64; s++) if(b.q[s]===k) return s; return -1; }
  function wdCheck(b){ const k = wdKing(b, b.t); return k >= 0 && wdHit(b, 1 - b.t, k); }
  function wdPush(b, m){
    const q = b.q.slice(), p = q[m.f], t = p & 7, me = b.t, cap = q[m.t];
    let e = -1, h = b.h + 1, c = b.c;
    if(t===WD_P){
      h = 0;
      if(m.t===b.e && !cap && (m.t & 7)!==(m.f & 7)) q[m.t + (me ? 8 : -8)] = 0;
      if(Math.abs(m.t - m.f)===16) e = (m.f + m.t) >> 1;
    }
    if(cap) h = 0;
    q[m.f] = 0; q[m.t] = m.pr ? (me ? 8 : 0) + m.pr : p;
    if(t===WD_K && Math.abs((m.t & 7) - (m.f & 7)) > 1){
      if((m.t & 7)===6){ q[m.f + 3] = 0; q[m.f + 1] = (me ? 8 : 0) + WD_R; } else { q[m.f - 4] = 0; q[m.f - 1] = (me ? 8 : 0) + WD_R; }
    }
    if(t===WD_K) c &= me ? 3 : 12;
    for(const s of [m.f, m.t]){ if(s===0) c &= ~2; else if(s===7) c &= ~1; else if(s===56) c &= ~8; else if(s===63) c &= ~4; }
    return { q, t:1 - me, c, e, h, f:b.f + (me ? 1 : 0), pv:b, mv:m };
  }
  function wdNull(b){ return { q:b.q, t:1 - b.t, c:b.c, e:-1, h:b.h + 1, f:b.f + (b.t ? 1 : 0), pv:b, mv:null }; }
  // the pseudo-legal moves in python-chess's order: pieces (high square first, its targets high first), castling (the h-rook's
  // first), pawn captures (high first, a promotion Q R B N), single pushes and double pushes (by target, high first), en passant
  function wdPseudo(b){
    const out = [], q = b.q, me = b.t, cb = me ? 8 : 0, prom = (f, t)=>{ if((t >> 3)===0 || (t >> 3)===7){ for(const pr of [WD_Q, WD_R, WD_B, WD_N]) out.push({ f, t, pr }); } else out.push({ f, t, pr:0 }); };
    for(let s = 63; s >= 0; s--){
      const p = q[s];
      if(!p || wdCo(p)!==me || (p & 7)===WD_P) continue;
      const A = wdAtt(b, s);
      for(let i = A.length - 1; i >= 0; i--){ const y = q[A[i]]; if(!y || wdCo(y)!==me) out.push({ f:s, t:A[i], pr:0 }); }
    }
    const k0 = me ? 60 : 4;
    if(q[k0]===cb + WD_K && !wdHit(b, 1 - me, k0)){
      if((b.c & (me ? 4 : 1)) && q[k0 + 3]===cb + WD_R && !q[k0 + 1] && !q[k0 + 2] && !wdHit(b, 1 - me, k0 + 1) && !wdHit(b, 1 - me, k0 + 2)) out.push({ f:k0, t:k0 + 2, pr:0 });
      if((b.c & (me ? 8 : 2)) && q[k0 - 4]===cb + WD_R && !q[k0 - 1] && !q[k0 - 2] && !q[k0 - 3] && !wdHit(b, 1 - me, k0 - 1) && !wdHit(b, 1 - me, k0 - 2)) out.push({ f:k0, t:k0 - 2, pr:0 });
    }
    for(let s = 63; s >= 0; s--){
      if(q[s]!==cb + WD_P) continue;
      const A = WD_T.pa[me][s];
      for(let i = A.length - 1; i >= 0; i--){ const y = q[A[i]]; if(y && wdCo(y)!==me) prom(s, A[i]); }
    }
    const dir = me ? -8 : 8, one = [], two = [];
    for(let s = 0; s < 64; s++){
      if(q[s]!==cb + WD_P) continue;
      const x = s + dir;
      if(x < 0 || x > 63 || q[x]) continue;
      one.push(x);
      if((s >> 3)===(me ? 6 : 1) && !q[x + dir]) two.push(x + dir);
    }
    one.sort((a, c)=> c - a).forEach(x=> prom(x - dir, x));
    two.sort((a, c)=> c - a).forEach(x=> out.push({ f:x - 2*dir, t:x, pr:0 }));
    if(b.e >= 0 && !q[b.e]){
      const A = WD_T.pa[1 - me][b.e];
      for(let i = A.length - 1; i >= 0; i--){ const s = A[i]; if(q[s]===cb + WD_P && (s >> 3)===(me ? 3 : 4)) out.push({ f:s, t:b.e, pr:0 }); }
    }
    return out;
  }
  function wdLegal(b){
    if(b._lg) return b._lg;
    const me = b.t;
    return (b._lg = wdPseudo(b).filter(m=>{ const a = wdPush(b, m); return !wdHit(a, 1 - me, wdKing(a, me)); }));
  }
  function wdSame(a, b){ return !!a && !!b && a.f===b.f && a.t===b.t && (a.pr || 0)===(b.pr || 0); }
  function wdIsLegal(b, m){ return !!m && wdLegal(b).some(x=> wdSame(x, m)); }
  function wdUci(m){ return wdSq(m.f) + wdSq(m.t) + (m.pr ? WD_SYM.charAt(m.pr).toLowerCase() : ''); }
  function wdMv(u){          // chess.Move.from_uci (no board): { f, t, pr } or null
    const x = /^([a-h])([1-8])([a-h])([1-8])([qrbn]?)$/.exec(u || '');
    return x ? { f:WD_FILES.indexOf(x[1]) + 8*(x[2] - 1), t:WD_FILES.indexOf(x[3]) + 8*(x[4] - 1), pr:x[5] ? ' pnbrqk'.indexOf(x[5]) : 0 } : null;
  }
  function wdEp(b, m){ return (b.q[m.f] & 7)===WD_P && m.t===b.e && !b.q[m.t] && (m.t & 7)!==(m.f & 7); }
  function wdCap(b, m){ const y = b.q[m.t]; return (!!y && wdCo(y)!==b.t) || wdEp(b, m); }
  function wdCastle(b, m){ return (b.q[m.f] & 7)===WD_K && Math.abs((m.t & 7) - (m.f & 7)) > 1; }
  function wdGives(b, m){ return wdCheck(wdPush(b, m)); }
  function wdSan(b, m){
    const p = b.q[m.f], t = p & 7;
    let s;
    if(wdCastle(b, m)) s = (m.t & 7) < (m.f & 7) ? 'O-O-O' : 'O-O';
    else {
      const cap = wdCap(b, m);
      s = t===WD_P ? '' : WD_SYM.charAt(t);
      if(t!==WD_P){
        const others = wdLegal(b).filter(x=> x.t===m.t && x.f!==m.f && b.q[x.f]===p).map(x=> x.f);
        if(others.length){
          let row = false, col = false;
          if(others.some(o=> (o >> 3)===(m.f >> 3))) col = true;
          if(others.some(o=> (o & 7)===(m.f & 7))) row = true; else col = true;
          if(col) s += WD_FILES.charAt(m.f & 7);
          if(row) s += String((m.f >> 3) + 1);
        }
      } else if(cap) s += WD_FILES.charAt(m.f & 7);
      if(cap) s += 'x';
      s += wdSq(m.t);
      if(m.pr) s += '=' + WD_SYM.charAt(m.pr);
    }
    const a = wdPush(b, m);
    if(wdCheck(a)) s += wdLegal(a).length ? '+' : '#';
    return s;
  }
  // a game's SAN (Lichess's or chess.com's) as a legal move, or null
  function wdParseSan(b, san){
    const w = String(san || '').replace(/[+#!?]+$/, '').replace(/^0-0(-0)?$/, (x)=> x.replace(/0/g, 'O'));
    const bare = (x)=> x.replace(/[+#]$/, ''), alt = w.replace(/([a-h][18])([QRBN])$/, '$1=$2');
    return wdLegal(b).find(m=>{ const s = bare(wdSan(b, m)); return s===w || s===alt; }) || null;
  }
  function wdVarSan(b, ms){          // python-chess's variation_san
    const out = [];
    let c = b;
    ms.forEach(m=>{
      const s = wdSan(c, m);
      out.push(c.t===0 ? c.f+'. '+s : !out.length ? c.f+'...'+s : s);
      c = wdPush(c, m);
    });
    return out.join(' ');
  }
  function wdFen(b){
    let s = '';
    for(let r = 7; r >= 0; r--){
      let n = 0;
      for(let f = 0; f < 8; f++){ const p = b.q[r*8 + f]; if(!p){ n++; continue; } if(n){ s += n; n = 0; } const ch = WD_SYM.charAt(p & 7); s += p > 8 ? ch.toLowerCase() : ch; }
      if(n) s += n;
      if(r) s += '/';
    }
    const c = (b.c & 1 ? 'K' : '') + (b.c & 2 ? 'Q' : '') + (b.c & 4 ? 'k' : '') + (b.c & 8 ? 'q' : '');
    return s+' '+(b.t ? 'b' : 'w')+' '+(c || '-')+' '+(wdEpLegal(b) ? wdSq(b.e) : '-')+' '+b.h+' '+b.f;
  }
  function wdEpLegal(b){ return b.e >= 0 && wdLegal(b).some(m=> m.t===b.e && wdEp(b, m)); }
  function wdKey(b){ return b._k || (b._k = Array.from(b.q).join(',')+'|'+b.t+'|'+b.c+'|'+(wdEpLegal(b) ? b.e : -1)); }
  // python-chess's is_repetition(count): the same position (count - 1) times before since the last move that can't be undone
  function wdRep(b, count){
    const k = wdKey(b);
    let n = count, x = b;
    for(;;){
      if(n <= 1) return true;
      const P = x.pv, m = x.mv;
      if(!P || !m) break;
      const zero = (P.q[m.f] & 7)===WD_P || wdCap(P, m), cr = P.c, ks = [[1, 7], [2, 0], [4, 63], [8, 56]];
      const red = ks.some(([bit, s])=> (cr & bit) && (m.f===s || m.t===s)) || ((cr & 3) && (P.q[m.f]===WD_K || P.q[m.t]===WD_K)) || ((cr & 12) && (P.q[m.f]===8 + WD_K || P.q[m.t]===8 + WD_K));
      if(zero || red || wdEpLegal(P)) break;
      if(wdKey(P)===k) n--;
      x = P;
    }
    return false;
  }
  function wdInsufficient(b, color){
    const q = b.q, mine = [], theirs = [];
    for(let s = 0; s < 64; s++){ const p = q[s]; if(p) (wdCo(p)===color ? mine : theirs).push([s, p & 7]); }
    if(mine.some(x=> x[1]===WD_P || x[1]===WD_R || x[1]===WD_Q)) return false;
    if(mine.some(x=> x[1]===WD_N)) return mine.length <= 2 && !theirs.some(x=> x[1]!==WD_K && x[1]!==WD_Q);
    if(mine.some(x=> x[1]===WD_B)){
      let lt = 0, dk = 0, pawns = 0, kn = 0;
      for(let s = 0; s < 64; s++){ const p = q[s]; if(!p) continue; const t = p & 7; if(t===WD_B){ if(((s >> 3) + (s & 7)) % 2) lt++; else dk++; } if(t===WD_P) pawns++; if(t===WD_N) kn++; }
      return (!dk || !lt) && !pawns && !kn;
    }
    return true;
  }
  function wdOver(b){ return !wdLegal(b).length || (wdInsufficient(b, 0) && wdInsufficient(b, 1)) || b.h >= 150 || wdRep(b, 5); }
  function wdPiece(b, s){ return b.q[s] || 0; }
  function wdPieces(b, type, color){ const out = [], k = (color ? 8 : 0) + type; for(let s = 0; s < 64; s++) if(b.q[s]===k) out.push(s); return out; }
  function wdBetween(a, c){
    const df = (c & 7) - (a & 7), dr = (c >> 3) - (a >> 3);
    if(!(df===0 || dr===0 || Math.abs(df)===Math.abs(dr)) || a===c) return [];
    const sf = Math.sign(df), sr = Math.sign(dr), out = [];
    for(let f = (a & 7) + sf, r = (a >> 3) + sr; f!==(c & 7) || r!==(c >> 3); f += sf, r += sr) out.push(r*8 + f);
    return out;
  }
  // CPython's iteration order of set(d) for a dict d of small non-negative ints (its keys in insertion order): max() takes the first of equals
  function wdPySet(keys){
    let mask = 7;
    if(keys.length*5 >= mask*3){ let n = 8; while(n <= keys.length*2) n <<= 1; mask = n - 1; }
    const T = new Array(mask + 1).fill(null);
    keys.forEach(k=>{
      let i = k & mask, per = k;
      for(;;){
        let probes = i + 9 <= mask ? 9 : 0, j = i, done = false;
        do { if(T[j]===null){ T[j] = k; done = true; break; } if(T[j]===k){ done = true; break; } j++; } while(probes--);
        if(done) break;
        per = Math.floor(per / 32);
        i = (i*5 + 1 + per) & mask;
      }
    });
    return T.filter(x=> x!==null);
  }
  // Python's '%.*f' (and round()): a tie of the binary value goes to the even digit
  function wdF(x, d){
    const k = Math.pow(10, d), tie = Number.isInteger(x*Math.pow(2, d + 1)) && !Number.isInteger(x*k);
    let n;
    if(tie){ const fl = Math.floor(x*k); n = fl % 2===0 ? fl : fl + 1; }
    else n = Math.round(Number(Math.abs(x).toFixed(d))*k)*(x < 0 ? -1 : 1);
    const neg = n < 0 || (n===0 && (x < 0 || Object.is(x, -0))), a = Math.abs(n), ip = Math.floor(a / k), fp = a - ip*k;
    return (neg ? '-' : '')+ip+(d ? '.'+String(fp).padStart(d, '0') : '');
  }

  // ---- the rules' thresholds (classify6.py's) ----
  var WD_MIN = 5, WD_MAX = 15, WD_OPEN = 400, WD_CLEAR = 5, WD_CLEAR_CP = 50, WD_FLAT = 150, WD_SH_PTS = 2.5, WD_SH_CP = 25, WD_Y = 8, WD_BEHIND = -2;
  var WD_PLY = 10, WD_H = 3, WD_V4 = 6, WD_LINE = 6, WD_PUSH = 6, WD_KW = 6, WD_QP = 4, WD_ANY = 4;
  var WD_CATS = ['activity', 'breaks', 'king', 'exchanges', 'passed'];
  function wdWc(cp){ cp = Math.max(-1000, Math.min(1000, cp)); return 50 + 50*(2 / (1 + Math.exp(-0.00368208*cp)) - 1); }
  function wdPw(n){ n = Math.abs(n); return n+' pawn'+(n===1 ? '' : 's'); }

  // ---- board facts ----
  function wdSeeSq(b, sq){
    if(!b.q[sq]) return 0;
    let m = null;
    for(const x of wdLegal(b)) if(x.t===sq && (!m || WD_VAL[b.q[x.f] & 7] < WD_VAL[b.q[m.f] & 7])) m = x;
    if(!m) return 0;
    return Math.max(0, WD_VAL[b.q[sq] & 7] - wdSeeSq(wdPush(b, m), sq));
  }
  function wdSeeMove(b, m){
    if(!wdCap(b, m)) return 0;
    const v = wdEp(b, m) ? 1 : WD_VAL[b.q[m.t] & 7];
    return v - wdSeeSq(wdPush(b, m), m.t);
  }
  function wdMat(b, color){ let t = 0; for(let s = 0; s < 64; s++){ const p = b.q[s]; if(!p || (p & 7)===WD_K) continue; t += wdCo(p)===color ? WD_VAL[p & 7] : -WD_VAL[p & 7]; } return t; }
  function wdBestCap(b){ let g = 0; for(const m of wdLegal(b)) if(wdCap(b, m)){ const v = wdSeeMove(b, m); if(v > g) g = v; } return g; }
  function wdThreatOf(b2, sq){
    if(wdCheck(b2)) return [0, 0];
    const b3 = wdNull(b2);
    let g = 0, n = 0;
    for(const m of wdLegal(b3)) if(m.f===sq && wdCap(b3, m)){ const v = wdSeeMove(b3, m); if(v >= 1) n++; g = Math.max(g, v); }
    return [g, n];
  }
  function wdForcing(b, mv){
    if(wdCheck(b) || wdCap(b, mv) || wdGives(b, mv) || mv.pr) return true;
    const x = wdThreatOf(wdPush(b, mv), mv.t);
    return x[0] >= 2 || x[1] >= 2;
  }
  function wdRecap(b, sq){ let g = 0; for(const m of wdLegal(b)) if(m.t===sq && wdCap(b, m)) g = Math.max(g, wdSeeMove(b, m)); return g; }
  function wdLineRead(b, ucis, mover, m0, early, v4){
    let b2 = b;
    const d = [], who = [], frc = [];
    for(let i = 0; i < ucis.length; i++){
      const mv = wdMv(ucis[i]);
      if(!wdIsLegal(b2, mv)) break;
      who.push(b2.t); frc.push(wdForcing(b2, mv));
      b2 = wdPush(b2, mv);
      const g = (i < early || v4) ? wdBestCap(b2) : wdRecap(b2, mv.t);
      d.push(wdMat(b2, mover) - m0 + (b2.t===mover ? g : -g));
    }
    if(!d.length || Math.abs(d[d.length - 1]) < 1) return [d, 0, null];
    const end = d[d.length - 1], sg = end > 0 ? 1 : -1;
    let j = d.length - 1;
    while(j > 0 && d[j - 1]*sg >= 1) j--;
    if(j < early) return [d, end, 'early'];
    if(Math.abs(end) >= 2) return [d, end, 'piece'];
    const gainer = sg > 0 ? mover : 1 - mover, idx = [];
    for(let i = 0; i < d.length; i++) if(who[i]===gainer) idx.push(i);
    const inside = idx.filter(i=> i < early), i0 = inside.length ? inside[inside.length - 1] : (idx.length ? idx[0] : null);
    const span = idx.filter(i=> i0!=null && i0 <= i && i <= j);
    if(span.length && span.every(i=> frc[i])) return [d, end, 'forcing'];
    return [d, 0, 'late'];
  }
  function wdSwing(d){ for(let i = 0; i < d.length - 1; i++) if((d[i] >= 2 && d[i + 1] >= 2) || (d[i] <= -2 && d[i + 1] <= -2)) return i; return null; }
  function wdHasPromo(b, ucis){
    let b2 = b;
    for(const u of ucis){ const mv = wdMv(u); if(!wdIsLegal(b2, mv)) return null; if(mv.pr) return wdSan(b2, mv); b2 = wdPush(b2, mv); }
    return null;
  }
  function wdPlay(b, ucis, n){
    let b2 = b, k = 0;
    for(const u of n==null ? ucis : ucis.slice(0, n)){ const mv = wdMv(u); if(!wdIsLegal(b2, mv)) break; b2 = wdPush(b2, mv); k++; }
    return [b2, k];
  }
  function wdLineFull(b, ucis, need){
    if(ucis.length >= need) return true;
    let b2 = b;
    for(const u of ucis){ const mv = wdMv(u); if(!wdIsLegal(b2, mv)) return false; b2 = wdPush(b2, mv); }
    return wdOver(b2) || wdRep(b2, 2);
  }
  function wdPassed(b, sq, color){
    const f = sq & 7, r = sq >> 3;
    for(let ff = f - 1; ff <= f + 1; ff++){
      if(ff < 0 || ff > 7) continue;
      for(let rr = color ? 0 : r + 1; color ? rr < r : rr < 8; rr++){ const p = b.q[rr*8 + ff]; if(p && (p & 7)===WD_P && wdCo(p)!==color) return false; }
    }
    return true;
  }
  function wdPassers(b, color){ return wdPieces(b, WD_P, color).filter(s=> wdPassed(b, s, color)); }
  function wdLever(b, m){
    const p = b.q[m.f];
    if(!p || (p & 7)!==WD_P || wdCap(b, m)) return null;
    const b2 = wdPush(b, m);
    for(const s of wdAtt(b2, m.t)){ const q = b2.q[s]; if(q && (q & 7)===WD_P && wdCo(q)!==wdCo(p)) return s; }
    return null;
  }
  function wdMob(b, sq){ const c = wdCo(b.q[sq]); let n = 0; for(const t of wdAtt(b, sq)){ const q = b.q[t]; if(!q || wdCo(q)!==c) n++; } return n; }
  function wdOwnPawnOn(b, f, color){ for(let r = 0; r < 8; r++) if(b.q[r*8 + f]===(color ? 8 : 0) + WD_P) return true; return false; }
  function wdCandidate(b, sq, color){
    const f = sq & 7, r = sq >> 3;
    for(let rr = color ? 0 : r + 1; color ? rr < r : rr < 8; rr++){ const p = b.q[rr*8 + f]; if(p && (p & 7)===WD_P && wdCo(p)!==color) return false; }
    const wing = f <= 2 ? [0, 1, 2] : f <= 4 ? [3, 4] : [5, 6, 7];
    const mine = wdPieces(b, WD_P, color).filter(s=> wing.indexOf(s & 7) >= 0).length, theirs = wdPieces(b, WD_P, 1 - color).filter(s=> wing.indexOf(s & 7) >= 0).length;
    return mine > theirs;
  }
  function wdTotMob(b, color){ let n = 0; for(let s = 0; s < 64; s++){ const p = b.q[s]; if(p && wdCo(p)===color && (p & 7) >= WD_N && (p & 7) <= WD_Q) n += wdMob(b, s); } return n; }
  function wdFrees(b, m, color){ const b2 = wdPush(b, m); return wdTotMob(b2, color) - wdTotMob(b, color); }
  function wdFlipSq(s){ return s ? s.charAt(0) + (9 - Number(s.charAt(1))) : s; }
  // the structure on this board: psMatchAt's { id, m, f } or null
  function wdStruct(b){
    psReady();
    let wl = 0, wh = 0, bl = 0, bh = 0;
    for(let s = 0; s < 64; s++){
      const p = b.q[s];
      if(p===WD_P){ if(s < 32) wl |= 1 << s; else wh |= 1 << (s - 32); }
      else if(p===8 + WD_P){ if(s < 32) bl |= 1 << s; else bh |= 1 << (s - 32); }
    }
    return psMatchAt(wl | 0, wh | 0, bl | 0, bh | 0);
  }
  function wdCardBreak(b, m, st, color){
    if(!st) return null;
    const c = psLib(st.id);
    if(!c) return null;
    const mir = st.m===1, R = psCard(st.id);
    let role = (color===0)!==mir ? 'a' : 'b';
    if(R && R.sym) role = null;
    const u = wdUci(m);
    for(const br of c.b || []){
      if(role && br[0]!==role) continue;
      let fr = br[1], via = br[2] || '', to = br[3];
      if(mir){ fr = wdFlipSq(fr); to = wdFlipSq(to); via = via ? wdFlipSq(via) : ''; }
      if(u.slice(0, 2)===fr && (u.slice(2, 4)===to || (via && u.slice(2, 4)===via))) return { card:st.id, name:psName(st.id), sq:fr+'-'+to };
    }
    return null;
  }
  function wdKingZone(b, m, color){
    const p = b.q[m.f];
    if(!p || (p & 7)!==WD_P) return null;
    const k = wdKing(b, color);
    if(k < 0 || wdRank(k, color)!==0) return null;
    const kf = k & 7;
    if(Math.abs((m.f & 7) - kf) <= 1 && [1, 2].indexOf(wdRank(m.f, color)) >= 0) return kf===3 || kf===4 ? 'center' : 'wing';
    return null;
  }
  function wdPawnHits(b1, sq, them){
    const out = [];
    for(const s of wdPieces(b1, WD_P, them)){
      if(wdAtt(b1, s).indexOf(sq) >= 0){ out.push(s); continue; }
      for(const mv of wdLegal(b1)){ if(mv.f!==s || mv.pr) continue; if(WD_T.pa[them][mv.t].indexOf(sq) >= 0){ out.push(s); break; } }
    }
    return out;
  }
  function wdLineHitsKing(b1, ucis, color){
    let b2 = b1;
    for(const u of ucis){
      const mv = wdMv(u);
      if(!wdIsLegal(b2, mv)) return null;
      if(b2.t!==color){ const k = wdKing(b2, color); if(wdGives(b2, mv) || (k >= 0 && wdDist(k, mv.t) <= 2)) return wdSan(b2, mv); }
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  function wdCheckThrough(b1, ucis, color, sq){
    let b2 = b1;
    for(const u of ucis){
      const mv = wdMv(u);
      if(!wdIsLegal(b2, mv)) return null;
      if(b2.t!==color && wdGives(b2, mv)){
        const b3 = wdPush(b2, mv), k = wdKing(b3, color);
        for(const c of wdAttackers(b3, 1 - color, k)){ const t = b3.q[c] & 7; if((t===WD_B || t===WD_R || t===WD_Q) && wdBetween(c, k).indexOf(sq) >= 0) return wdSan(b2, mv); }
      }
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  function wdLineGoesFor(b1, ucis, sq, color){
    let b2 = b1;
    for(const u of ucis){
      const mv = wdMv(u);
      if(!wdIsLegal(b2, mv)) return null;
      const q = b2.q[sq];
      if(!q || (q & 7)!==WD_P || wdCo(q)!==color) return null;
      if(b2.t!==color){
        if(mv.t===sq) return wdSan(b2, mv);
        const b3 = wdPush(b2, mv);
        if(wdAtt(b3, mv.t).indexOf(sq) >= 0) return wdSan(b2, mv);
      }
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  function wdPushIn(b, ucis, sq, owner){
    let b2 = b, cur = sq;
    for(let i = 0; i < ucis.length; i++){
      const mv = wdMv(ucis[i]);
      if(!wdIsLegal(b2, mv)) return null;
      if(b2.t===owner && mv.f===cur) return [i, wdSan(b2, mv)];
      if(b2.t!==owner && mv.t===cur) return null;
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  function wdShelter(b, color){
    const k = wdKing(b, color);
    if(k < 0 || wdRank(k, color) > 1) return null;
    const kf = k & 7, kr = wdRank(k, color), out = new Set();
    for(let f = kf - 1; f <= kf + 1; f++){
      if(f < 0 || f > 7) continue;
      for(const d of [1, 2]){ const rr = kr + d; if(rr <= 7) out.add((color ? 7 - rr : rr)*8 + f); }
    }
    return out;
  }
  function wdQueensOn(b){ return wdPieces(b, WD_Q, 0).length > 0 && wdPieces(b, WD_Q, 1).length > 0; }
  function wdNoQueens(b){ return !wdPieces(b, WD_Q, 0).length && !wdPieces(b, WD_Q, 1).length; }
  function wdCd(s){ return Math.floor(Math.max(Math.abs((s & 7)*2 - 7), Math.abs((s >> 3)*2 - 7)) / 2); }
  function wdCd2(s){ return Math.abs((s & 7)*2 - 7) + Math.abs((s >> 3)*2 - 7); }
  function wdNearPawn(b, sq){ let m = 9; for(let s = 0; s < 64; s++) if((b.q[s] & 7)===WD_P && b.q[s]) m = Math.min(m, wdDist(sq, s)); return m; }
  function wdEven(b, m){
    if(!wdCap(b, m) || wdEp(b, m) || m.pr) return false;
    const p = b.q[m.f], q = b.q[m.t];
    return (p & 7)!==WD_P && !!q && (q & 7)!==WD_P && wdSeeMove(b, m)===0;
  }
  function wdSanLine(b, ucis){
    let b2 = b;
    const ms = [];
    for(const u of ucis){ const mv = wdMv(u); if(!wdIsLegal(b2, mv)) break; ms.push(mv); b2 = wdPush(b2, mv); }
    return ms.length ? wdVarSan(b, ms) : '';
  }
  function wdFileWord(b, f){ for(let r = 0; r < 8; r++) if((b.q[r*8 + f] & 7)===WD_P && b.q[r*8 + f]) return 'half-open'; return 'open'; }
  function wdHangBefore(b, color){
    if(wdCheck(b)) return null;
    const b3 = wdNull(b);
    let best = null;
    for(const m of wdLegal(b3)){
      if(!wdCap(b3, m) || wdEp(b3, m)) continue;
      const q = b3.q[m.t];
      if(q && wdCo(q)===color && (q & 7)!==WD_P && (q & 7)!==WD_K){ const g = wdSeeMove(b3, m); if(g >= 2 && (!best || g > best[1])) best = [m.t, g, wdSan(b3, m)]; }
    }
    return best;
  }
  function wdStillHang(b, bm, sq){
    const b2 = wdPush(b, bm);
    if(wdCheck(b2)) return false;
    for(const m of wdLegal(b2)) if(m.t===sq && wdCap(b2, m) && wdSeeMove(b2, m) >= 2) return true;
    return false;
  }
  function wdReplyThreat(b, ucis, color){
    if(ucis.length < 5) return null;
    const [b1, n] = wdPlay(b, ucis, 2);
    if(n!==2) return null;
    const r = wdMv(ucis[1]);
    let hit = wdAtt(b1, r.t).filter(s=> b1.q[s] && wdCo(b1.q[s])===color);
    if(!hit.length) return null;
    const unit = {};
    hit.forEach(s=>{ unit[s] = b1.q[s]; });
    let ft = null;
    for(const k of [3, 5]){
      const [b3, n3] = wdPlay(b, ucis, k);
      if(n3!==k || wdCheck(b3)) return null;
      if(b3.q[r.t]!==b1.q[r.t]) return null;
      ft = new Map();
      for(const m of wdLegal(b3)){
        if(m.f===r.t && hit.indexOf(m.t) >= 0 && wdCap(b3, m) && b3.q[m.t]===unit[m.t]){ const g = wdSeeMove(b3, m); if(g >= 1) ft.set(m.t, g); }
      }
      hit = [...ft.keys()];
      if(!hit.length) return null;
    }
    let s_ = null;
    for(const s of wdPySet(hit)) if(s_===null || ft.get(s) > ft.get(s_)) s_ = s;
    return [s_, ft.get(s_), unit[s_] & 7];
  }
  function wdPieceThreat(b, mv){
    const p = b.q[mv.f];
    if(!p || (p & 7)===WD_P || (p & 7)===WD_K || wdCap(b, mv) || mv.pr) return [0, 0];
    const b2 = wdPush(b, mv);
    if(wdCheck(b2)) return [0, 0];
    return wdThreatOf(b2, mv.t);
  }
  function wdRealThreat(b, mv){
    const p = b.q[mv.f];
    if(!p || (p & 7)===WD_P || (p & 7)===WD_K || wdCap(b, mv) || mv.pr) return null;
    const b2 = wdPush(b, mv);
    if(wdCheck(b2)) return null;
    const b3 = wdNull(b2);
    let best = null;
    for(const m of wdLegal(b3)){
      if(m.f!==mv.t || !wdCap(b3, m) || wdEp(b3, m)) continue;
      if(wdAtt(b2, m.t).indexOf(mv.t) >= 0) continue;
      const g = wdSeeMove(b3, m);
      if(g >= 2 && (!best || g > best[0])) best = [g, wdSan(b3, m)];
    }
    return best ? best[1] : null;
  }
  function wdAnswers(b1, r){
    if(wdCheck(b1)) return true;
    const t0 = wdBestCap(wdNull(b1));
    if(t0 < 2) return false;
    return wdBestCap(wdPush(b1, r)) < t0;
  }
  function wdTradedAnyway(b, pm, L0){
    let sq = pm.f, b2 = b;
    for(const u of L0.slice(0, WD_ANY)){
      const mv = wdMv(u);
      if(!wdIsLegal(b2, mv)) return null;
      if(mv.t===sq && wdCap(b2, mv) && b2.t!==b.t) return wdSan(b2, mv);
      if(mv.f===sq && b2.t===b.t) sq = mv.t;
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  function wdStorm(b, color, ksq){
    const them = 1 - color, kf = ksq & 7;
    return wdPieces(b, WD_P, them).filter(s=> Math.abs((s & 7) - kf) <= 2 && wdRank(s, them) >= 3 && (s & 7)!==3 && (s & 7)!==4);
  }
  function wdHook(b1, ucis, sq, color){
    let b2 = b1;
    for(const u of ucis){
      const mv = wdMv(u);
      if(!wdIsLegal(b2, mv)) return null;
      const q = b2.q[sq];
      if(!q || (q & 7)!==WD_P || wdCo(q)!==color) return null;
      if(b2.t!==color && (b2.q[mv.f] & 7)===WD_P && !mv.pr && WD_T.pa[1 - color][mv.t].indexOf(sq) >= 0) return wdSan(b2, mv);
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  function wdLaterLever(b, bm, L0, color){
    let b2 = wdPush(b, bm), cur = bm.t;
    const L = L0.slice(1, 5);
    for(let i = 1; i <= L.length; i++){
      const mv = wdMv(L[i - 1]);
      if(!wdIsLegal(b2, mv)) return null;
      if(b2.t===color && mv.f===cur){ const t = wdLever(b2, mv); return t!=null ? [t, wdSanLine(b, L0.slice(0, i + 1))] : null; }
      if(b2.t!==color && mv.t===cur) return null;
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  function wdPremature(b, pm, L0, color){
    let b2 = b;
    for(let i = 0; i < L0.length; i++){
      const mv = wdMv(L0[i]);
      if(!wdIsLegal(b2, mv)) return null;
      if(i > 0 && b2.t===color && mv.f===pm.f && mv.t===pm.t && wdCap(b2, mv)) return [i, wdSanLine(b, L0.slice(0, i + 1))];
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  function wdBForcing(b, bm, L0){
    if(wdGives(b, bm)) return ['check', 'the engine\'s move '+wdSan(b, bm)+' is a check'];
    const [b2, k] = wdPlay(b, L0, 2);
    if(k===2 && L0.length >= 3){
      const m3 = wdMv(L0[2]);
      if(wdIsLegal(b2, m3) && m3.f===bm.t && wdGives(b2, m3)) return ['attack', 'the engine\'s '+wdSan(b, bm)+' goes after their king, the same piece giving check next ('+wdSanLine(b, L0.slice(0, 3))+')'];
    }
    return [null, null];
  }
  function wdBCat(b, bm, pm, color, phase, st, L0){
    const bp = b.q[bm.f], bt = bp & 7, quiet = !wdCap(b, bm) && !bm.pr, them = 1 - color;
    if(bt===WD_P && quiet){
      if(wdPassed(b, bm.f, color)) return ['passed', 'it pushes your passed '+wdSq(bm.f).charAt(0)+'-pawn'];
      if(phase==='e' && wdCandidate(b, bm.f, color)) return ['passed', 'it advances your pawn majority to make a passed pawn'];
    }
    if(wdCap(b, bm) && !wdEp(b, bm) && wdPieces(b, WD_Q, them).length && wdSeeMove(b, bm) >= 0){
      const q = b.q[bm.t];
      let z = wdShelter(b, color);
      if(z && [3, 4].indexOf(wdKing(b, color) & 7) >= 0) z = null;
      if(q && (q & 7)===WD_P && z){
        const hit = wdAtt(b, bm.t).filter(s=> z.has(s) && b.q[s] && (b.q[s] & 7)===WD_P && wdCo(b.q[s])===color);
        if(hit.length || z.has(bm.t)) return ['king', 'it takes the pawn on '+wdSq(bm.t)+' that '+(hit.length ? 'hits your '+hit.map(s=> wdSq(s).charAt(0)).join('/')+'-pawn in front of it' : 'stands in front of it')+', a lever at your king'];
      }
    }
    if(bt===WD_P && wdCap(b, bm) && !bm.pr && !wdGives(b, bm) && wdSeeMove(b, bm)===0 && b.q[bm.t] && (b.q[bm.t] & 7)===WD_P) return ['breaks', 'it trades pawns on '+wdSq(bm.t)+' and opens the position'];
    const cb = wdCardBreak(b, bm, st, color);
    if(cb) return ['breaks', 'it is the '+cb.sq.split('-')[0].charAt(0)+'-pawn break '+cb.sq+' from the '+cb.name+' card'];
    if(bt===WD_P){
      const t = wdLever(b, bm);
      if(t!=null) return ['breaks', 'it is a pawn lever against the pawn on '+wdSq(t)];
      if(quiet && L0.length > 2){ const ll = wdLaterLever(b, bm, L0, color); if(ll) return ['breaks', 'it starts a lever in two steps: the pawn goes on to hit the pawn on '+wdSq(ll[0])+' ('+ll[1]+')']; }
    }
    if(wdCastle(b, bm) && !wdCastle(b, pm)) return ['king', 'it castles'];
    if(bt===WD_K && !wdCastle(b, bm) && phase!=='e' && wdPieces(b, WD_Q, them).length && wdRank(bm.f, color) <= 1){
      const kf = bm.f & 7, storm = wdPieces(b, WD_P, them).filter(s=> Math.abs((s & 7) - kf) <= 2 && wdRank(s, them) >= 3 && (s & 7)!==3 && (s & 7)!==4);
      if(storm.length){
        const d0 = Math.min(...storm.map(s=> Math.abs((s & 7) - kf))), d1 = Math.min(...storm.map(s=> Math.abs((s & 7) - (bm.t & 7))));
        if(d1 > d0) return ['king', 'it steps your king away from their pawn storm ('+storm.map(wdSq).sort().join(', ')+')'];
      }
    }
    if(bt!==WD_P && wdCap(b, bm) && !wdGives(b, bm) && wdSeeMove(b, bm)===0 && L0.length > 1 && wdMv(L0[1]).t===bm.t)
      return ['exchanges', 'it trades your '+WD_NAME[bt]+' for their '+WD_NAME[b.q[bm.t] & 7]+' on '+wdSq(bm.t)];
    if(quiet && !wdGives(b, bm)){
      if(bt >= WD_N && bt <= WD_Q){
        const m0 = wdMob(b, bm.f), b2 = wdPush(b, bm), m1 = wdMob(b2, bm.t), ff = bm.f & 7, tf = bm.t & 7;
        if(bt===WD_R && tf!==ff && !wdOwnPawnOn(b, tf, color)) return ['activity', 'it puts your rook on the '+wdFileWord(b, tf)+' '+WD_FILES.charAt(tf)+'-file'];
        if(m1 - m0 >= 3) return ['activity', 'it gives your '+WD_NAME[bt]+' '+(m1 - m0)+' more squares'];
        let worst = -1, wm = 0;
        for(let s = 63; s >= 0; s--){ const p = b.q[s]; if(!p || wdCo(p)!==color || (p & 7) < WD_N || (p & 7) > WD_Q) continue; const v = wdMob(b, s); if(worst < 0 || v < wm){ worst = s; wm = v; } }
        if(worst===bm.f && m1 - m0 >= 2) return ['activity', 'it brings out your least active piece, the '+WD_NAME[bt]+' on '+wdSq(bm.f)+' (+'+(m1 - m0)+' squares)'];
      }
      if(bt===WD_K && phase==='e'){
        if(wdCd(bm.t) < wdCd(bm.f) || wdNearPawn(b, bm.t) < wdNearPawn(b, bm.f)) return ['activity', 'it brings your king into play (endgame)'];
      }
      if(bt===WD_P){ const fr = wdFrees(b, bm, color); if(fr >= 4) return ['activity', 'it frees your pieces (+'+fr+' squares in all)']; }
    }
    return [null, null];
  }
  function wdPushStatic(b, b1, pm, bm, color){
    const p = b.q[pm.f], bp = b.q[bm.f];
    if((p & 7)!==WD_P || wdCap(b, pm) || pm.pr || !wdPassed(b, pm.f, color)) return false;
    if((bp & 7)===WD_P && bm.f===pm.f) return false;
    const front = pm.t + (color ? -8 : 8), blk = front >= 0 && front < 64 ? b1.q[front] : 0;
    return !!(blk && wdCo(blk)!==color && wdAttackers(b, color, pm.f, true).length && !wdAttackers(b1, color, pm.t, true).length);
  }
  function wdPushedPast(b, pm, bm, color, L0){
    const p = b.q[pm.f];
    if(!p || (p & 7)!==WD_P || wdCap(b, pm) || pm.pr) return null;
    if(L0.filter((u, i)=> i % 2===0).indexOf(wdUci(pm)) >= 0) return null;
    const tries = [[b, bm]], [b2, k] = wdPlay(b, L0, 2);
    if(k===2 && L0.length >= 3) tries.push([b2, wdMv(L0[2])]);
    for(const [bb, c] of tries){
      if(!c || c.f!==pm.f || !wdIsLegal(bb, c) || !wdCap(bb, c) || wdEp(bb, c)) continue;
      const q = bb.q[c.t];
      if(q && (q & 7)===WD_P && wdSeeMove(bb, c)===0) return wdSan(bb, c);
    }
    return null;
  }
  function wdYCat(b, pm, bm, m2, color, L0, L1, b1, pts, phase, anyway){
    const sanY = wdSan(b, pm), mat = wdMat(b, color), behind = mat <= WD_BEHIND, need = behind ? WD_MIN : WD_Y, bw = behind ? ' while you were '+wdPw(mat)+' behind' : '';
    if(pts >= need && wdEven(b, pm) && L1.length && wdMv(L1[0]).t===pm.t && !wdEven(b, bm) && !(anyway && wdTradedAnyway(b, pm, L0))){
      const p = b.q[pm.f], q = b.q[pm.t], r = wdMv(L1[0]);
      return ['exchanges', 'trade'+(behind && pts < WD_Y ? '-behind' : ''), 'your '+sanY+' traded your '+WD_NAME[p & 7]+' for their '+WD_NAME[q & 7]+bw+' ('+(wdIsLegal(b1, r) ? wdSan(b1, r) : L1[0])+' took back)'];
    }
    const p = b.q[pm.f];
    if(pts >= need && (p & 7)===WD_Q && !wdCap(b, pm) && wdQueensOn(b)){
      let b2 = b1, off = 0;
      const L = L1.slice(0, WD_QP);
      for(let i = 0; i < L.length; i++){ const mv = wdMv(L[i]); if(!wdIsLegal(b2, mv)) break; b2 = wdPush(b2, mv); if(wdNoQueens(b2)){ off = i + 1; break; } }
      const [bE, k] = wdPlay(b, L0);
      if(off && k >= 2 && wdQueensOn(bE)) return ['exchanges', 'queens', 'your '+sanY+' led to the queens coming off ('+wdSanLine(b, [wdUci(pm)].concat(L1.slice(0, off)))+') while the engine\'s line kept them on'+(behind ? ', and you were '+wdPw(mat)+' behind' : '')];
    }
    const bp = b.q[bm.f], zone = wdKingZone(b, pm, color);
    if(zone){
      if(!((bp & 7)===WD_P && !wdCap(b, bm) && wdKingZone(b, bm, color))){
        const th = wdCheckThrough(b1, L1, color, pm.f);
        if(th) return ['king', 'line', 'your '+sanY+' moved a pawn from in front of your king and opened a line to it: '+th+' checks through '+wdSq(pm.f)+' in the engine\'s line'];
      }
      if(zone==='wing' && !((bp & 7)===WD_P && wdKingZone(b, bm, color)==='wing')){
        const hit = wdPawnHits(b1, pm.t, 1 - color);
        if(hit.length){
          const at = wdLineHitsKing(b1, L1, color);
          if(at) return ['king', 'pawn', 'your '+sanY+' pushed a pawn in front of your king where their '+hit.map(s=> wdSq(s).charAt(0)).sort().join('/')+'-pawn'+(hit.length===1 ? '' : 's')+' can hit it, and the engine\'s line goes at the king ('+at+')'];
          const storm = wdStorm(b, color, wdKing(b, color));
          if(storm.length && phase==='m' && wdQueensOn(b)){
            const hk = wdHook(b1, L1, pm.t, color);
            if(hk) return ['king', 'hook', 'your '+sanY+' gave their pawn storm ('+storm.map(wdSq).sort().join(', ')+') a hook in front of your king: '+hk+' hits it in the engine\'s line ('+wdSanLine(b1, L1)+')'];
          }
        }
      }
    }
    if(pts >= WD_Y){
      const pp = wdPushedPast(b, pm, bm, color, L0);
      if(pp) return ['breaks', 'past', 'your '+sanY+' pushed the pawn past the trade '+pp+' that the engine\'s top lines play'];
    }
    if(wdPushStatic(b, b1, pm, bm, color)){
      const front = pm.t + (color ? -8 : 8), blk = b1.q[front], at = wdLineGoesFor(b1, L1, pm.t, color);
      if(at) return ['passed', 'push', 'your '+sanY+' pushed your passed '+wdSq(pm.f).charAt(0)+'-pawn off its protection onto '+wdSq(pm.t)+', blockaded by their '+WD_NAME[blk & 7]+' on '+wdSq(front)+', and the engine\'s line goes for it ('+at+')'];
    }
    if((p & 7)===WD_K && phase==='e' && wdNoQueens(b) && (bp & 7)===WD_K && !wdCastle(b, bm) && wdCd2(bm.t) < wdCd2(bm.f) && (wdCastle(b, pm) || wdCd2(pm.t) > wdCd2(pm.f)))
      return ['activity', 'kingwing', 'your '+sanY+' took your king '+(wdCastle(b, pm) ? 'to the wing by castling' : 'away from the center')+' in a queenless ending, while the engine\'s '+wdSan(b, bm)+' brings it toward the center'];
    return [null, null, null];
  }
  function wdStopTheirs(b, b1, pm, bm, color, L0, L1, useForced){
    if(!L1.length || L0.length < 2) return null;
    const them = 1 - color, r = wdMv(L1[0]);
    if(!wdIsLegal(b1, r)) return null;
    const rp = b1.q[r.f], br = wdMv(L0[1]), bB = wdPlay(b, L0, 1)[0], other = wdIsLegal(bB, br) ? wdSan(bB, br) : L0[1];
    const forced = useForced ? wdAnswers(b1, r) : false;
    if(rp && (rp & 7)===WD_P && !r.pr && !wdCap(b1, r) && !wdGives(b1, r) && L0[1]!==L1[0] && !forced){
      const [b3, k] = wdPlay(b1, L1, WD_H);
      if(k >= 1 && wdPassers(b3, them).length > wdPassers(b1, them).length)
        return ['passed', 'stop', 'your '+wdSan(b, pm)+' let them play '+wdSan(b1, r)+' at once, which gives them a new passed pawn ('+wdSanLine(b1, L1.slice(0, k))+'), while after the engine\'s '+wdSan(b, bm)+' their reply is '+other];
    }
    for(const s of wdPassers(b, them)){
      if(wdRank(s, them) < 4 || pm.t===s) continue;
      const a = wdPushIn(b1, L1.slice(0, WD_PUSH), s, them);
      if(a===null || wdPushIn(b, L0, s, them)!==null) continue;
      if(a[0]===0 && forced) continue;
      return ['passed', 'passer', 'your '+wdSan(b, pm)+' let their passed '+wdSq(s).charAt(0)+'-pawn advance ('+wdSanLine(b1, L1.slice(0, a[0] + 1))+'), while in the engine\'s line after '+wdSan(b, bm)+' it never moves'];
    }
    return null;
  }
  function wdSharedIdea(b, b1, bm, color, L1, kind){
    if(wdCap(b, bm) || bm.pr) return null;
    const bp = b.q[bm.f];
    let b2 = b1;
    for(const u of L1){
      const mv = wdMv(u);
      if(!wdIsLegal(b2, mv)) return null;
      if(b2.t===color){
        const q = b2.q[mv.f];
        if((q & 7)===(bp & 7) && wdCastle(b2, mv)===wdCastle(b, bm) && mv.t===bm.t && wdCap(b2, mv)===wdCap(b, bm)) return wdSan(b2, mv);
        if(kind==='king' && (q & 7)===WD_K && !wdCastle(b2, mv) && wdCd2(mv.t) < wdCd2(mv.f)) return wdSan(b2, mv);
      }
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  var WD_WEAK = ['it advances your pawn majority', 'it frees your pieces'];
  function wdOwnDecision(b, pm){ return wdCap(b, pm) || wdGives(b, pm) || wdCastle(b, pm); }
  function wdSameIdea(c1, m1, c2, m2){
    if(!c1[0] || c1[0]!==c2[0] || WD_WEAK.some(w=> c1[1].indexOf(w)===0 || c2[1].indexOf(w)===0)) return false;
    return c1[0]!=='activity' || m1.f===m2.f;
  }
  function wdSharedTwo(b, bm, m2, pm, color, phase, st, L0, L1, bc){
    if(!m2 || wdSame(m2, pm) || wdSame(m2, bm) || !wdIsLegal(b, m2) || wdGives(b, m2)) return null;
    const c2 = wdBCat(b, m2, pm, color, phase, st, [wdUci(m2)]);
    let out = null;
    if(wdSameIdea(bc, bm, c2, m2)){
      if(wdPieceThreat(b, bm)[0] >= 1 || wdPieceThreat(b, m2)[0] >= 1) return null;
      out = [bc[0], 'the engine\'s '+wdSan(b, bm)+' and its second choice '+wdSan(b, m2)+' both carry it: '+(bc[1]===c2[1] ? bc[1] : bc[1]+'; '+c2[1])];
    } else if(c2[0] && !WD_WEAK.some(w=> c2[1].indexOf(w)===0) && L0.length >= 3){
      const [b2, k] = wdPlay(b, L0, 2);
      if(k===2 && L0[2]===wdUci(m2) && wdIsLegal(b2, m2) && !(L1.length >= 2 && L1[1]===wdUci(m2)) && wdPieceThreat(b2, m2)[0] < 1)
        out = [c2[0], 'the engine\'s second choice '+wdSan(b, m2)+' ('+c2[1]+') is also its line\'s next move for you ('+wdSanLine(b, L0.slice(0, 3))+')'];
    }
    if(!out || wdOwnDecision(b, pm)) return null;
    const pc = wdBCat(b, pm, pm, color, phase, st, [wdUci(pm)].concat(L1));
    if(pc[0] && (pc[0]===out[0] || pc[0]!=='activity')) return null;
    return out;
  }
  function wdKeptTension(b, pm, bm, m2, color, L0, L1){
    if(!wdCap(b, pm) || wdGives(b, pm) || wdEp(b, pm) || pm.pr || !m2 || wdSame(m2, pm)) return null;
    const p = b.q[pm.f], q = b.q[pm.t], pawns = (p & 7)===WD_P && (q & 7)===WD_P && wdSeeMove(b, pm)===0;
    if(!(pawns || wdEven(b, pm))) return null;
    for(const mv of [bm, m2]) if(!wdIsLegal(b, mv) || wdCap(b, mv) || wdGives(b, mv) || mv.f===pm.f || mv.t===pm.t) return null;
    const pr = wdPremature(b, pm, L0, color);
    if(!pr || !L1.length) return null;
    const r1 = wdMv(L1[0]), b1 = wdPush(b, pm);
    if(!wdIsLegal(b1, r1)) return null;
    const [bE, k] = wdPlay(b, L0, pr[0] + 1);
    if(k!==pr[0] + 1 || L0.length <= pr[0] + 1) return null;
    const r2 = wdMv(L0[pr[0] + 1]);
    if(!wdIsLegal(bE, r2)) return null;
    const t1 = r1.t===pm.t && wdCap(b1, r1) ? b1.q[r1.f] & 7 : null, t2 = r2.t===pm.t && wdCap(bE, r2) ? bE.q[r2.f] & 7 : null;
    if(t1===null || t1===t2) return null;
    const rec = ' ('+WD_NAME[t1]+' takes back after yours, '+(t2 ? WD_NAME[t2] : 'nothing')+' after the engine\'s)';
    if(pawns) return ['breaks', 'your '+wdSan(b, pm)+' released the pawn tension early: the engine\'s '+wdSan(b, bm)+' and its second choice '+wdSan(b, m2)+' keep it, and its line makes your capture later ('+pr[1]+')'+rec];
    return ['exchanges', 'your '+wdSan(b, pm)+' made the trade early: the engine\'s '+wdSan(b, bm)+' and its second choice '+wdSan(b, m2)+' keep it, and its line makes it later ('+pr[1]+')'+rec];
  }
  function wdLeverNow(b, bm, pm, color, L0, L1){
    const bp = b.q[bm.f];
    if((bp & 7)!==WD_P || wdCap(b, bm) || bm.pr) return null;
    const t = wdLever(b, bm);
    if(t==null || L0.length < 3) return null;
    const [b2, k] = wdPlay(b, L0, 2);
    if(k!==2) return null;
    const c = wdMv(L0[2]);
    if(!wdIsLegal(b2, c) || c.f!==bm.t || !wdCap(b2, c) || wdSeeMove(b2, c)!==0) return null;
    if([wdUci(pm)].concat(L1).filter((u, i)=> i % 2===0).indexOf(wdUci(bm)) >= 0) return null;
    return ['breaks', 'the engine\'s '+wdSan(b, bm)+' is a lever against '+wdSq(t)+' that its line carries out at once ('+wdSanLine(b, L0.slice(0, 3))+'), and the line after your '+wdSan(b, pm)+' never plays it'];
  }
  function wdKingWalk(b, b1, pm, color, L1){
    if((b.q[pm.f] & 7)!==WD_K || wdCastle(b, pm)) return null;
    let b2 = b1;
    for(const u of L1.slice(0, WD_KW)){
      const mv = wdMv(u);
      if(!wdIsLegal(b2, mv)) return null;
      if(b2.t!==color && wdGives(b2, mv)) return wdSan(b2, mv);
      b2 = wdPush(b2, mv);
    }
    return null;
  }
  // -> [label, kind, source]
  function wdDecide(clear, short, yc, bf, bc, sh, s2, sp, yf, unstable, kt, ln, bt){
    if(yf) return ['no category', 'kingwalk', null];
    if(unstable) return ['several good moves', 'unstable', null];
    if(clear===false){
      if(yc[0] && !short) return [yc[0], yc[1], 'yours'];
      if(bf[0]) return ['no category', bf[0], null];
      if(sh && bc[0] && !short) return [bc[0], 'shared', 'shared'];
      if(s2 && !short) return [s2[0], 'both', 'both'];
      if(kt && !short) return [kt[0], 'tension', 'both'];
      if(ln && !short) return [ln[0], 'lever', 'engine'];
      return ['several good moves', null, null];
    }
    if(bf[0]) return ['no category', bf[0], null];
    if(short) return ['no category', 'short', null];
    if(yc[0]) return [yc[0], yc[1], 'yours'];
    if(sp) return [sp[0], sp[1], 'theirs'];
    if(bt) return ['no category', 'threat', null];
    if(bc[0]) return [bc[0], null, 'engine'];
    return ['no category', null, null];
  }
  // the phases (egOf's rule, as the structure kit's engine.phases): [the middlegame's first position, the endgame's] (-1 none)
  function wdPhases(bs){
    let mid = -1, s = -1;
    for(let p = 1; p < bs.length; p++){
      const B = bs[p].q;
      let n = 0, qn = 0, wb = 0, kb = 0;
      for(let i = 0; i < 64; i++){ const x = B[i] & 7; if(B[i] && x!==WD_K && x!==WD_P) n++; if(B[i] && x===WD_Q) qn++; }
      for(let c = 0; c < 8; c++){ if(B[c] && !wdCo(B[c])) wb++; if(B[56 + c] && wdCo(B[56 + c])) kb++; }
      if(mid < 0){
        let mix = 0;
        if(!(n <= 10 || wb < 4 || kb < 4)) for(let y = 0; y < 7; y++) for(let x = 0; x < 7; x++){
          let w = 0, k = 0;
          for(const i of [y*8 + x, y*8 + x + 1, (y + 1)*8 + x, (y + 1)*8 + x + 1]) if(B[i]){ if(wdCo(B[i])) k++; else w++; }
          mix += hpfMixScore(y + 1, w, k);
        }
        if(n <= 10 || wb < 4 || kb < 4 || mix > 150) mid = p;
      }
      if(s < 0 && (n <= 6 || (n <= 8 && qn===0))) s = p;
    }
    return [s >= 0 && !(mid < s) ? -1 : mid, s];
  }

  // ---- one game, one side (classify6.py's classify_side). I: { id, sans, ev (gevNum's White's-side numbers, positions 0..n), best: the
  // engine's best moves (UCI, '' none),
  // lines: Map(position -> the engine's line, UCI, its best move first), two: Map(position -> { u: the second line's first move, s: its
  // score, top: the top line's score in that same search (both White's side, { type, value })}) }. -> { moments, base } ----
  function wdRules(I, color){
    const sans = I.sans, n = sans.length, bs = [wdbStart()], out = [], base = { moves:0, notlost:0, window:0, skip:{} };
    for(let i = 0; i < n; i++){ const m = wdParseSan(bs[i], sans[i]); if(!m) return { moments:out, base, bad:i }; bs.push(wdPush(bs[i], m)); }
    const [mid, end] = wdPhases(bs), cpW = (v)=> v===GEV_NONE || v==null ? null : Math.max(-1500, Math.min(1500, v));
    const sg = color ? -1 : 1, mate = (v)=> Math.abs(v) > 20000;
    for(let p = 0; p < n; p++){
      const b = bs[p];
      if(b.t!==color || I.ev[p]===GEV_NONE || I.ev[p + 1]===GEV_NONE) continue;
      base.moves++;
      const bcp = sg*cpW(I.ev[p]), after = sg*cpW(I.ev[p + 1]), w0 = wdWc(bcp), w1 = wdWc(after);
      if(w0 > 15) base.notlost++;
      if(!mate(I.ev[p]) && Math.abs(bcp) <= WD_OPEN) base.window++;
      const pts = w0 - w1;
      if(pts < WD_MIN) continue;
      const bm = wdMv(I.best[p] || ''), pm = wdParseSan(b, sans[p]);
      if(!bm) continue;
      if(wdSame(bm, pm)) continue;
      if(mate(I.ev[p]) || Math.abs(bcp) > WD_OPEN){ base.skip.outside = (base.skip.outside || 0) + 1; continue; }
      if(wdCheck(b) || wdLegal(b).length===1){ base.skip.check = (base.skip.check || 0) + 1; continue; }
      const L0 = I.lines.get(p), L1 = I.lines.get(p + 1) || [];
      if(!L0 || L0[0]!==I.best[p]){ base.skip.unread = (base.skip.unread || 0) + 1; continue; }          // (no line kept there: a review's lines stop at their cap)
      const phase = end >= 0 && p >= end ? 'e' : mid >= 0 && p >= mid ? 'm' : 'o';
      const two = I.two.get(p) || null, m2 = two && two.u ? wdMv(two.u) : null;
      const top = two && two.top ? sg*cpW(gevNum(two.top)) : bcp, cp2 = two ? sg*cpW(gevNum(two.s)) : null;
      const gap2 = two ? wdWc(top) - wdWc(cp2) : null, gapcp = two ? top - cp2 : null;
      const b1 = wdPush(b, pm), m0 = wdMat(b, color);
      let [dA, endA, howA] = wdLineRead(b, [wdUci(pm)].concat(L1), color, m0, 1 + WD_H);
      let [dB, endB, howB] = wdLineRead(b, L0, color, m0, WD_H);
      const six = [];
      if(!endA){ const x = wdLineRead(b, [wdUci(pm)].concat(L1.slice(0, WD_V4)), color, m0, 1 + WD_H, true); if(x[1] && x[2]==='early'){ endA = x[1]; howA = 'early, held at ply 6'; six.push('line after'); } }
      if(!endB){ const x = wdLineRead(b, L0.slice(0, WD_V4), color, m0, WD_H, true); if(x[1] && x[2]==='early'){ endB = x[1]; howB = 'early, held at ply 6'; six.push('best line'); } }
      const st = wdStruct(b), sanP = sans[p], sB = wdSan(b, bm);
      const mv = { id:I.id+'@'+(p + 1), ply:p + 1, p, color:color ? 'b' : 'w', fen:wdFen(b), played:wdSan(b, pm), pu:wdUci(pm), best:sB, bu:wdUci(bm),
        second:m2 && wdIsLegal(b, m2) ? wdSan(b, m2) : null, pts, loss:Number(wdF(pts, 1)), before:bcp, after, gap2:gap2==null ? null : Number(wdF(gap2, 1)), gap_cp:gapcp,
        phase, struct:st ? st.id : null, sm:st ? st.m : 0, line_after:wdSanLine(b1, L1), best_line:wdSanLine(b, L0), refuted:null, clear:null };
      const late = [['line after', howA], ['best line', howB]].filter(x=> x[1]==='late').map(x=> x[0]);
      const hb = wdHangBefore(b, color), rt = wdReplyThreat(b, [wdUci(pm)].concat(L1), color);
      const pp = b.q[pm.f];
      let played = null;
      if((pp & 7)===WD_P && !wdCap(b, pm)){ if(wdPassed(b, pm.f, color)) played = 'passed'; else if(wdLever(b, pm)!=null || wdCardBreak(b, pm, st, color)) played = 'breaks'; }
      else if(wdCap(b, pm) && (pp & 7)!==WD_P && wdSeeMove(b, pm)===0) played = 'exchanges';
      let tac = null;
      const reply = dA.length > 1 ? dA[1] : null, r = L1.length ? wdMv(L1[0]) : null, rf = !!(r && wdIsLegal(b1, r) && (wdCap(b1, r) || wdGives(b1, r)));
      if(pts >= WD_MAX) tac = ['big', sanP+' cost '+wdF(pts, 0)+' points, blunder size (15+): counted with the blunders, not as a quiet miss.'];
      else if(rf && reply!=null && reply <= -1) tac = ['reply', 'The engine\'s reply to '+sanP+', '+wdSan(b1, r)+', wins '+wdPw(reply)+' ('+mv.line_after+').'];
      else if(endA <= -1) tac = ['lost', 'The engine\'s line after '+sanP+' wins '+wdPw(endA)+' from you ('+(mv.line_after || '-')+(six.indexOf('line after') >= 0 ? '; held through ply 6' : '')+').'];
      else if(endA >= 1) tac = ['grab', 'The engine\'s line after your '+sanP+' ends '+wdPw(endA)+' up on where you stood before it ('+(mv.line_after || '-')+'): material moves, so it is not counted as a quiet miss.'];
      else if(endB >= 1) tac = ['missed', 'The engine\'s own line wins '+wdPw(endB)+' for you ('+mv.best_line+'): material moves, so it is not counted as a quiet miss.'];
      else if(endB <= -1) tac = ['sac', 'The engine\'s own line gives up '+wdPw(endB)+' for play ('+mv.best_line+'): concrete, not a quiet plan.'];
      else if(wdHasPromo(b1, L1) || wdHasPromo(b, L0)) tac = ['promo', 'A pawn promotes in the engine\'s lines ('+(wdHasPromo(b1, L1) || wdHasPromo(b, L0))+'): a race, concrete, not a quiet plan.'];
      else if(wdSwing(dA)!==null || wdSwing(dB)!==null){
        const a = wdSwing(dA)!==null;
        tac = ['swing', 'In the '+(a ? 'line after '+sanP : 'engine\'s own line')+' a piece changes hands and comes back ('+(a ? mv.line_after : mv.best_line)+'): concrete, not a quiet plan.'];
      }
      else if(hb && bm.f!==hb[0] && !wdCap(b, bm) && wdStillHang(b, bm, hb[0])) tac = ['threat', 'Before '+sanP+' your '+WD_NAME[b.q[hb[0]] & 7]+' on '+wdSq(hb[0])+' was attacked ('+hb[2]+' would win it), and the engine\'s answer '+sB+' leaves it there ('+mv.best_line+'): concrete play around a threat, not a quiet plan.'];
      else if(rt) tac = ['offer', 'In the engine\'s line after '+sanP+', their reply '+wdSan(b1, wdMv(L1[0]))+' attacks your '+WD_NAME[rt[2]]+' on '+wdSq(rt[0])+', and that piece can take it for free at their next two turns while the line leaves it there ('+mv.line_after+'): a deeper search may take it, so it is not counted as a quiet miss.'];
      if(tac){
        Object.assign(mv, { label:'tactical', kind:tac[0], why:tac[1], source:null, detail:null });
        if(played && (tac[0]==='reply' || tac[0]==='lost')) mv.refuted = played;
        out.push(mv); continue;
      }
      if(phase==='o'){
        Object.assign(mv, { label:'opening', kind:null, source:null, detail:null, why:'In the opening: '+sanP+' cost '+wdF(pts, 0)+' points with no material changing hands; counted under Openings (prep).' });
        out.push(mv); continue;
      }
      const ycRaw = wdYCat(b, pm, bm, m2, color, L0, L1, b1, pts, phase, true), yc = m2 && wdSame(m2, pm) ? [null, null, null] : ycRaw;
      const bf = wdBForcing(b, bm, L0), bc = !bf[0] ? wdBCat(b, bm, pm, color, phase, st, L0) : [null, null];
      const bcKind = bc[0]==='activity' && (b.q[bm.f] & 7)===WD_K ? 'king' : null;
      const half = gap2!=null && (gap2 >= WD_SH_PTS || gapcp >= WD_SH_CP);
      const shAny = bc[0] && !wdOwnDecision(b, pm) && wdPieceThreat(b, bm)[0] < 1 ? wdSharedIdea(b, b1, bm, color, L1, bcKind) : null, sh = half ? shAny : null;
      const s2x = !bf[0] ? wdSharedTwo(b, bm, m2, pm, color, phase, st, L0, L1, bc) : null;
      const btx = !bf[0] ? wdRealThreat(b, bm) : null;
      const ktx = !bf[0] ? wdKeptTension(b, pm, bm, m2, color, L0, L1) : null;
      const lnRaw = !bf[0] ? wdLeverNow(b, bm, pm, color, L0, L1) : null, lnx = half && !wdCap(b, pm) && !wdGives(b, pm) ? lnRaw : null;
      const yf = wdKingWalk(b, b1, pm, color, L1), sp = wdStopTheirs(b, b1, pm, bm, color, L0, L1, true);
      const short = !wdLineFull(b1, L1, WD_LINE) || !wdLineFull(b, L0, WD_LINE);
      const arm = gapcp!=null && gapcp >= WD_CLEAR_CP && Math.abs(bcp) >= WD_FLAT;
      const clear = gap2==null ? null : gap2 >= WD_CLEAR || arm;
      const unstable = !!(m2 && wdSame(m2, pm) && gap2!=null && gap2 < WD_MIN);
      const [label, kind, source] = wdDecide(clear, short, yc, bf, bc, sh, s2x, sp, yf, unstable, ktx, lnx, btx);
      Object.assign(mv, { label, kind, source, clear, short, sh, both:s2x, stop:sp });
      let gapw;
      if(clear===false) gapw = 'Several moves were fine here (the engine\'s '+sB+' was only '+wdF(Math.max(0, gap2), 1)+' points and '+wdF(Math.max(0, gapcp) / 100, 2)+' pawns ahead of its second choice '+(mv.second || '-')+(gap2 < 0 ? '; the second line even scored higher, an unstable ranking' : '')+')';
      else if(clear) gapw = 'The engine\'s '+sB+' was clearly best (its second choice '+(mv.second || '-')+' '+wdF(gap2, 0)+' points'+(gap2 < WD_CLEAR ? ' and '+wdF(gapcp / 100, 2)+' pawns' : '')+' behind)';
      else gapw = 'The engine\'s move was '+sB+' (its lead over a second move is not known)';
      const quietW = 'with no material changing hands in the engine\'s 10-ply lines'+(late.length ? ' (a pawn that changes hands later after quiet moves is not counted)' : '');
      const isCat = WD_CATS.indexOf(label) >= 0, P0 = wdF(pts, 0);
      if(isCat && source==='yours'){ mv.detail = yc[2]; mv.why = 'Read from your move: '+yc[2]+'; it cost '+P0+' points '+quietW+'. '+gapw+'.'; }
      else if(isCat && source==='shared'){
        mv.detail = bc[1]+', and the engine\'s line after your move plays it too ('+sh+')';
        mv.why = gapw+', but the idea was the point: the engine\'s '+sB+' '+(bc[1].indexOf('it ')===0 ? bc[1].replace('it ', '') : bc[1])+', and its line after your '+sanP+' still plays it ('+sh+'); your move cost '+P0+' points '+quietW+'.';
      }
      else if(isCat && kind==='tension'){ mv.detail = ktx[1]; mv.why = gapw+', but '+ktx[1]+'; it cost '+P0+' points '+quietW+'.'; }
      else if(isCat && kind==='lever'){ mv.detail = lnx[1]; mv.why = gapw+', but '+lnx[1]+'; it cost '+P0+' points '+quietW+'.'; }
      else if(isCat && source==='both'){ mv.detail = s2x[1]; mv.why = gapw+', but the idea was the point: '+s2x[1]+', and your '+sanP+' does not; it cost '+P0+' points '+quietW+'.'; }
      else if(isCat && source==='theirs'){ mv.detail = sp[2]; mv.why = gapw+'; '+sp[2]+'. It cost '+P0+' points '+quietW+'.'; }
      else if(isCat){ mv.detail = bc[1]; mv.why = gapw+' and '+bc[1]+'; your '+sanP+' cost '+P0+' points '+quietW+'.'; }
      else if(kind==='unstable'){ mv.detail = null; mv.why = 'Not sorted: the engine\'s second line is your own '+sanP+', scored only '+wdF(Math.max(0, gap2), 1)+' points below its '+sB+', while the search after the move put it '+P0+' points down: the two searches disagree on whether it was costly.'; }
      else if(label==='several good moves'){ mv.detail = null; mv.why = gapw+'; your '+sanP+' was not one of them and cost '+P0+' points, and it fits none of the rules read from your own move.'; }
      else if(kind==='kingwalk'){ mv.detail = 'your king move '+sanP+' walked into checks ('+yf+' in the engine\'s line after it)'; mv.why = 'Not sorted: your king move '+sanP+' walked into checks ('+yf+' in the engine\'s line after it): forcing play around your king, not a quiet plan.'; }
      else if(kind==='check' || kind==='attack'){ mv.detail = bf[1]; mv.why = 'Not sorted: '+bf[1]+', forcing play against their king rather than a quiet plan.'; }
      else if(kind==='threat'){ mv.detail = 'the engine\'s '+sB+' threatens '+btx; mv.why = gapw+', but it threatens to win material ('+btx+' next, '+mv.best_line+'): its point is concrete, so it is not sorted.'; }
      else if(kind==='short'){ mv.detail = null; mv.why = 'A line is too short to check that nothing was hanging (line after '+sanP+': '+L1.length+' plies; the engine\'s line: '+L0.length+'), so it is not sorted.'; }
      else { mv.detail = null; mv.why = gapw+' but fits none of the five categories, and neither does your '+sanP+'; it cost '+P0+' points.'; }
      out.push(mv);
    }
    return { moments:out, base };
  }
  /* ================= END OF THE WEAKNESS DETECTOR'S RULES (wdRules); its card follows ================= */
