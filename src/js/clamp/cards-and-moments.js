  // ---- the CLAMP tab's data (2026-11-30): Made / Passed up on the card, the mechanisms card (a letter's view), the letters on the
  // same move (the Overview), their moments; every number opens exactly its moments. Read at view time (ckRead), never written ----
  function ckKindLoad(){ try{ return localStorage.getItem('wavyChessPrepClampKind')==='passed' ? 'passed' : 'made'; }catch(e){ return 'made'; } }
  var CK = { kind:ckKindLoad(), opener:'', E:[], ver:0 };
  var CK_E = new Map();          // side|game id -> the game as a Moments card reads it (ckMomEntry)
  const CK_TRAIN = { CL:'checks that win material (a check that also hits a loose piece, or clears the way to take it)', LA:'forks, pins, skewers and removing the defender (loose pieces standing on a line)',
    CA:'discovered checks and checks along a line (pins and skewers through the king)', CM:'mating nets (a king short of squares)', MP:'blockades (a passer stopped, a piece shut in front of it)',
    AP:'promotion tactics (a line that stops or clears a passed pawn)', LP:'loose passed pawns (a passer with no guard)', CP:'checks that stop, win or promote a passed pawn',
    LM:'trapped loose pieces', AM:'pinned pieces short of squares' };
  const CK_FAC = ['p', 'n', 'b', 'r', 'q'];
  // every letter of the card's slips (both sides, the period and the days before), read, with its outcome: made 'p' | 'm' | 'x' | '',
  // passed up 'fixed' | 'left' | '' (not said)
  function ckEntries(D){
    // the same slips with the same records (each game's record text, as kept): the entries as they are, readings and all
    const C = CK.ec;
    if(C && C.sig===D.sig && C.ids.every(([id, t])=> gnNoteText('an-'+id)===t)) return C.E;
    const out = [];
    ['mine', 'theirs'].forEach(sd=>{
      const memo = new Map();
      D.S[sd].forEach(s=>{
        let rows = memo.get(s.id);
        if(!rows){
          if(sd==='mine'){ const q = gnClampSqOf(s.id); rows = gnClampOf(s.id).map(x=> [x[0], x[1], x[2] || '', q.filter(y=> y[0]===x[0] && y[1]===x[1]).map(y=> y[2])]); }
          else rows = gnClampOOf(s.id).map(x=> [x[0], x[1], x[2] || '', x[4] || []]);
          memo.set(s.id, rows);
        }
        s.chs.forEach(ch=>{
          const x = rows.find(y=> y[0]===s.p && y[1]===ch) || [s.p, ch, '', []];
          let k;
          try{ k = ckKind(s.g, sd, s.p, ch, x[2], x[3]); }catch(e){ k = { kind:'' }; }
          const e = { side:sd, s, g:s.g, id:s.id, at:s.at, res:s.res, p:s.p, ch, note:x[2], sqs:x[3], r:{ kind:k.kind, how:k.how || '', mech:'', what:null, when:'', piece:[], line:[], fixB:'', lite:true }, out:s.out || '' };
          if(e.r.kind==='passed'){ let f = 'n'; try{ f = ckFixOf(s.g, s.p, false); }catch(err){ f = 'n'; } if(f==='x') f = ckFull(e).r.fixB; e.out = f==='fixed' || f==='left' ? f : ''; }
          out.push(e);
        });
      });
    });
    CK.ec = { sig:D.sig, ids:[...new Set(out.map(x=> x.id))].map(id=> [id, gnNoteText('an-'+id)]), E:out };
    return out;
  }
  // an entry's whole reading (its mechanism, piece, circles), read when it's shown
  function ckFull(x){
    if(x.r.lite){ try{ x.r = ckRead(x.g, x.side, x.p, x.ch, x.note, x.sqs); }catch(e){ x.r = { kind:'', how:'', mech:'cant', tgt:null, what:null, when:'', piece:[], line:[], fixB:'' }; } }
    return x;
  }
  // the window of an entry: 'cur' the period (from D.from), 'prior' the same number of days before it
  function ckIn(x, D, per){ return per==='prior' ? x.at >= D.from0 && x.at < D.from : x.at >= D.from; }
  // the games of a side in a window: those with a letter of that side there { n, nl: reviewed games there with none of that side's
  // letters yet, left out }. (2026-11-30 review: Larry-Duet letters Theirs a night before Yours, so a reviewed game counted with
  // no letters made the newest days read as fewer slips a game)
  function ckGamesIn(md, sd, per){
    const D = md.D, ids = new Set(), nl = new Set();
    D.S[sd].forEach(s=>{ if(ckIn(s, D, per)) ids.add(s.id); });
    (md.BG || []).forEach(e=>{ const id = String(e.g.id); if(ckIn(e, D, per) && !ids.has(id)) nl.add(id); });
    return { n:ids.size, nl:nl.size };
  }
  // slips a game, as the mechanisms card shows it beside a count ("0.27 a game")
  function ckRate(n, g){ const r = g ? n/g : 0; return (!r ? '0' : r >= 10 ? String(Math.round(r)) : r >= 1 ? r.toFixed(1) : r.toFixed(2))+' a\u00a0game'; }
  // a mechanism's change in slips per game, the period against the days before; a percent only from 3 slips before, 6 in all and 5
  // checked games each side, under 10% = the same; else the plain difference, too few to call. { k: down | up | flat | none, t, l }
  function ckTrend(a, b, ga, gb){
    const w = (n)=> ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] || String(n);
    if(!ga) return { k:'none', t:'no games before', l:'No checked games in the days before' };
    if(ga >= 5 && gb >= 5 && a===0 && b >= 3) return { k:'up', t:'new', l:'New: none in the days before, '+b+' now' };
    if(a >= 3 && a + b >= 6 && ga >= 5 && gb >= 5){
      const ra = a/ga, c = (b/gb - ra)/ra, pc = Math.round(Math.abs(c)*100);
      if(pc < 10) return { k:'flat', t:'same', l:'About the same per game ('+a+' in '+ga+' games before, '+b+' in '+gb+' now)' };
      return c < 0 ? { k:'down', t:'\u2193 down '+pc+'%', l:'Down '+pc+'% per game, fewer slips ('+a+' in '+ga+' games before, '+b+' in '+gb+' now)' }
        : { k:'up', t:'\u2191 up '+pc+'%', l:'Up '+pc+'% per game, more slips ('+a+' in '+ga+' games before, '+b+' in '+gb+' now)' };
    }
    const d = b - a;
    return { k:'flat', t:!d ? 'same' : (d > 0 ? '+'+d : '-'+(-d)), l:(!d ? 'the same' : w(Math.abs(d))+(d > 0 ? ' more' : ' fewer'))+', too few to call a trend' };
  }
  function ckOutWord(x){
    const my = x.side==='mine';
    if(x.r.kind==='passed') return x.out==='fixed' ? (my ? 'they fixed it in time' : 'you fixed it in time') : x.out==='left' ? (my ? 'they left it' : 'you left it') : '';
    return x.out==='p' ? (my ? 'they punished it' : 'you punished it') : x.out==='m' ? (my ? 'they missed it' : 'you missed it') : '';
  }
  function ckKindWord(k){ return k==='made' ? 'Made' : k==='passed' ? 'Passed up' : 'Can\u2019t tell'; }
  // a number of the card as a button that opens its moments (0: a plain number)
  function ckNum(n, f, lab, fid){
    if(!n) return ghEl('span', 'ck-z', '0');
    const b = ghEl('button', 'ck-n', String(n));
    b.type = 'button'; b.dataset.act = 'ckm'; b.dataset.f = JSON.stringify(f); b.dataset.fid = fid;
    b.setAttribute('aria-label', lab+': '+ghoN(n, 'slip')+'. Show them');
    return b;
  }
  // the side's slips (moves) in the period, each as one of its letters: a slip with a Made letter is Made, else with a Passed-up
  // one Passed up, else can't tell; that letter stands for it (its others beside it on a Moments card). The Overview's unit, so
  // its kind line and its punished line add up to the slips above them (2026-11-30 review: letters under a count of moves didn't)
  function ckSlips(sd, D){
    const by = new Map(), out = [];
    CK.E.forEach(x=>{ if(x.side!==sd || !ckIn(x, D, 'cur')) return; const k = x.id+'|'+x.p; let L = by.get(k); if(!L){ L = []; by.set(k, L); } L.push(x); });
    by.forEach(L=>{
      L.sort((a, b)=> 'CLAMP'.indexOf(a.ch) - 'CLAMP'.indexOf(b.ch));
      const kind = L.some(x=> x.r.kind==='made') ? 'made' : L.some(x=> x.r.kind==='passed') ? 'passed' : '', x = L.find(y=> y.r.kind===kind) || L[0], o = L.filter(y=> y!==x).map(y=> y.ch);
      out.push(Object.assign({}, x, { pair:o.length ? o : null }));
    });
    return out;
  }
  // a side's column on the card: Made N . Passed up N (and those that can't be told), each a button. A letter's view counts its
  // letters (one a slip); the Overview counts slips (ckSlips)
  function ckKindLine(md, sd, K){
    const D = md.D, L = K ? CK.E.filter(x=> x.side===sd && ckIn(x, D, 'cur') && x.ch===K.ch) : ckSlips(sd, D);
    const c = { made:0, passed:0, '':0 };
    L.forEach(x=>{ c[x.r.kind]++; });
    const el = ghEl('div', 'ct-dkind'), my = sd==='mine';
    el.dataset.side = sd;
    [['made', 'Made '], ['passed', 'Passed up '], ['', 'can\u2019t tell ']].forEach(([k, t], i)=>{
      if(k==='' && !c['']) return;
      if(i) el.appendChild(document.createTextNode(' \u00b7 '));
      const f = K ? { side:sd, ch:K.ch, kind:k || 'cant', per:'cur' } : { side:sd, ch:'', kind:k || 'cant', per:'cur', slip:1 };
      el.appendChild(document.createTextNode(t));
      el.appendChild(ckNum(c[k], f, (my ? 'Your ' : 'Their ')+(K ? K.what : 'slips')+', '+ckKindWord(k).toLowerCase(), 'ck|'+sd+'|'+(K ? K.ch : '')+'|'+(k || 'cant')));
    });
    return { el, c, L };
  }
  // the Moments card of one letter read here: its game as the card's board reads it (ctMomFill / ctOpen)
  function ckMomEntry(x){
    ckFull(x);
    const key = x.side+'|'+x.id;
    let e = CK_E.get(key);
    if(!e || e.g!==x.g){
      const g = x.g, u = ghMe(), O = x.side==='theirs' ? gnClampOOf(x.id) : null, o = {};
      if(O) O.forEach(y=>{ if(y[3] && !o[y[0]]) o[y[0]] = y[3]; });
      e = { g, r:ctReplay(g), at:x.at, res:x.res, o:O ? o : null, q:O ? O.flatMap(y=> (y[4] || []).map(sq=> [y[0], y[1], sq])) : gnClampSqOf(x.id), color:ghMyColor(g, u)==='white' ? 'white' : 'black' };
      if(CK_E.size > 800) CK_E.clear();
      CK_E.set(key, e);
    }
    const r = e.r, ok = r.std && x.p <= r.can;
    return { e, p:x.p, ch:x.ch, note:x.note || '', ph:ok && r.d ? hpfPhaseOf(r.d, x.p - 1) : null, out:x.r.kind==='passed' ? '' : x.side==='theirs' ? (x.out==='p' || x.out==='m' ? x.out : '') : '', ck:x, chs2:x.pair || null };
  }
  // the letters (or pairs) a filter keeps, newest first: f { side, ch, kind ('made' | 'passed' | 'cant'), mech, per, what, when, pair }
  function ckMomList(f){
    const md = CT.model;
    if(!md || !md.D) return [];
    const D = md.D;
    let L;
    if(f.pair){
      const a = f.pair.charAt(0), b = f.pair.charAt(1);
      L = D.S[f.side].filter(s=> ckIn(s, D, 'cur') && s.chs.indexOf(a) >= 0 && s.chs.indexOf(b) >= 0).map(s=>{
        const x = CK.E.find(y=> y.side===f.side && y.id===s.id && y.p===s.p && y.ch===a);
        return x ? Object.assign({}, x, { pair:[b] }) : null;
      }).filter(Boolean);
    } else if(f.slip) L = ckSlips(f.side, D).filter(x=> f.kind==='cant' ? !x.r.kind : x.r.kind===f.kind);
    else L = CK.E.filter(x=> x.side===f.side && (!f.ch || x.ch===f.ch) && ckIn(x, D, f.per || 'cur') && (!f.kind || (f.kind==='cant' ? !x.r.kind : x.r.kind===f.kind))
      && (!(f.mech || f.what || f.when) || (ckFull(x), (!f.mech || x.r.mech===f.mech) && (!f.what || x.r.what===f.what) && (!f.when || x.r.when===f.when))));
    return L.sort((x, y)=> y.at - x.at || y.p - x.p || 'CLAMP'.indexOf(x.ch) - 'CLAMP'.indexOf(y.ch));
  }
  function ckFiltName(f){
    const D = CT.model && CT.model.D, p = D ? D.p : CT.flt.p, K = f.ch ? CLAMP_BY[f.ch] : null, bits = [];
    if(f.pair) bits.push(f.pair.charAt(0)+' + '+f.pair.charAt(1));
    else if(K) bits.push(K.ch);
    if(f.mech) bits.push(ckMechName(f.ch, f.mech));
    if(f.what) bits.push(CK_PN[f.what]);
    if(f.when) bits.push(f.when==='moved' ? 'just moved there' : 'left standing');
    if(f.kind) bits.push(ckKindWord(f.kind==='cant' ? '' : f.kind)+(f.slip ? ' slips' : ''));
    bits.push(f.side==='mine' ? 'yours' : 'theirs');
    bits.push(f.per==='prior' ? 'the '+p+' days before' : D && D.cut ? D.dw : ctPerName(p));
    return bits.join(' \u00b7 ');
  }
  // Moments for a filter of the card (a number, a cell of the letters on the same move): drawn from the first, the keyboard on the
  // Moments heading; Escape there (or the chip's x) goes back to the number that opened them
  function ckSetMoments(f, fid){
    if(f.side && f.side!==CT.side) ctSide(f.side);
    CK.opener = fid || '';
    CT.m = { ch:'', b:null, out:'', ck:f };
    CT.shown = CT_MOM_N;
    ctDrawMoments();
    const box = document.getElementById('ct-mom');
    if(!box || box.hidden) return;
    window.scrollTo({ top:Math.max(0, window.scrollY + box.getBoundingClientRect().top - 12) });
    const h = document.getElementById('ct-mom-h');
    if(h) try{ h.focus({ preventScroll:true }); }catch(e){}
  }
  // the pair's moments for a side (Defensive Intelligence links here: ckPairMoments('LA', 'mine'))
  function ckPairMoments(pair, side){ return ckSetMoments({ side:side==='theirs' ? 'theirs' : 'mine', pair:String(pair || '').toUpperCase().slice(0, 2), per:'cur' }, 'ckpair|'+pair); }
  function ckClear(back){
    const op = CK.opener;
    CT.m = { ch:'', b:null, out:'' };
    CT.shown = CT_MOM_N;
    ctDrawMoments();
    const el = back && op ? Array.from(document.querySelectorAll('#ct [data-fid]')).find(x=> x.dataset.fid===op) : null;
    ctFocus(el || document.querySelector('#ct-mom .ct-chip[aria-pressed="true"]') || document.getElementById('ct-mom-h'));
    // back on the number that opened them: on screen again (Moments had scrolled the page down to them)
    if(el){ const r = el.getBoundingClientRect(); if(r.top < 0 || r.bottom > window.innerHeight) try{ el.scrollIntoView({ block:'center' }); }catch(e){} }
  }
  function ckDrawMoments(box, md){
    const f = CT.m.ck, L = ckMomList(f);
    if(!L.length){ CT.m = { ch:'', b:null, out:'' }; return false; }
    const shown = L.slice(0, Math.max(CT_MOM_N, CT.shown));
    const msig = 'ck|'+CT.sig+'|'+JSON.stringify(f)+'|'+L.length+'|'+shown.length+'|'+CT.psN+'|'+CK.ver;
    if(msig===CT.msig && box.firstChild){ box.hidden = false; return true; }
    const fa = document.activeElement, fid = fa && box.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '', onH = fa && fa.id==='ct-mom-h';
    CT.msig = msig; CT.csig = '';
    box.hidden = false;
    box.textContent = '';
    const head = ghEl('div', 'ct-mom-h'), ht = ghEl('div', ''), h = ghEl('h3', 'ct-h', 'Moments');
    h.id = 'ct-mom-h'; h.tabIndex = -1;
    ht.append(h, ghEl('p', 'ct-sub info-only', 'The slips the card\u2019s number counts, newest first: the position before the move, the move drawn in its letter\u2019s color, how it happened beside it. A card opens the review at that move. Escape or the x on the chip goes back.'));
    const chips = ghEl('div', 'ct-chips'), b = ghEl('button', 'ct-chip is-b'), t = ckFiltName(f);
    chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Show');
    b.type = 'button'; b.dataset.act = 'ckclear'; b.dataset.fid = 'chip|ck';
    b.appendChild(ghEl('span', '', t+' ('+L.length+')'));
    const x = ghEl('span', 'gh-rep-x', '\u00d7');
    x.setAttribute('aria-hidden', 'true');
    b.appendChild(x);
    b.setAttribute('aria-label', 'Remove: '+t+', '+ghoN(L.length, 'slip'));
    chips.appendChild(b);
    head.append(ht, chips);
    box.appendChild(head);
    const lp = !!f.pair && f.side==='mine' && LP_KS.indexOf(f.pair) >= 0 && lpOn();
    if(lp) box.appendChild(lpRow(f.pair, 'lpm'));          // a pair's moves: its Practice here too
    const grid = ghEl('div', 'ct-mgrid');
    shown.forEach(y=> grid.appendChild(ctMomCard(ckMomEntry(y))));
    box.appendChild(grid);
    if(L.length > shown.length){
      const k = Math.min(CT_MOM_N, L.length - shown.length), m = ghEl('button', 'ct-l ct-more', 'Show '+k+' more');
      m.type = 'button'; m.dataset.act = 'more'; m.dataset.fid = 'more';
      m.setAttribute('aria-label', 'Show '+k+' more of '+L.length);
      box.appendChild(m);
    }
    ctMomFill(grid);
    if(lp) lpSync();          // (filled before the keyboard goes back: a hidden button can't take it)
    const el = onH ? h : fid ? Array.from(box.querySelectorAll('[data-fid]')).find(y=> y.dataset.fid===fid) : null;
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    return true;
  }
  // a segmented switch: [label, value, pressed][]; act names what a press does
  function ckSeg(label, act, opts){
    const g = ghEl('div', 'ck-seg');
    g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
    opts.forEach(([t, v, on, lab])=>{
      const b = ghEl('button', 'ck-sb', t);
      b.type = 'button'; b.dataset.act = act; b.dataset.v = v; b.dataset.fid = act+'|'+v;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      if(lab) b.setAttribute('aria-label', lab);
      g.appendChild(b);
    });
    return g;
  }
  // the mechanisms card (a letter's view): how this side's slips with the letter happened, the period against the days before
  function ckDrawMech(box, md, K){
    const D = md.D, sd = CT.side, my = sd==='mine', kind = CK.kind, p = D.p, all = p==='all', cut = D.cut, pr0 = !all && !cut;
    // no games in the days before: drawn as All (the Current column only; the subtitle says why)
    const GC = ckGamesIn(md, sd, 'cur'), GP = pr0 ? ckGamesIn(md, sd, 'prior') : { n:0, nl:0 }, gC = GC.n, gP = GP.n, pri = pr0 && gP > 0;
    const E = CK.E.filter(x=> x.side===sd && x.ch===K.ch && (ckIn(x, D, 'cur') || (pri && ckIn(x, D, 'prior')))).map(ckFull), cur = E.filter(x=> ckIn(x, D, 'cur')), pre = pri ? E.filter(x=> ckIn(x, D, 'prior')) : [];
    const nk = (L, k)=> L.filter(x=> x.r.kind===k).length;
    const sec = ghEl('div', 'ck-mech'), hd = ghEl('div', 'ck-mhead'), ht = ghEl('div', ''), h = ghEl('h4', 'ck-mt', K.name);
    h.id = 'ck-mech-h';
    sec.setAttribute('role', 'group'); sec.setAttribute('aria-labelledby', 'ck-mech-h');          // (part of the card: its rules in the card's Info box)
    const d = ctDisc(K, !my);
    d.classList.add('ck-md');
    const wn = cut ? D.dw : ctPerName(p), sub = (my ? 'Your' : 'Their')+' slips by how they happened \u00b7 '+(all ? 'all your games' : wn+(pr0 ? (pri ? ' vs the '+p+' days before' : ' (no games in the '+p+' days before)') : ''));
    ht.append(h, ghEl('p', 'ct-sub ck-msub', sub));
    hd.append(d, ht);
    sec.appendChild(hd);
    const sw = ghEl('div', 'ck-sw');
    sw.append(ckSeg('Whose slips', 'ckside', [['Yours', 'mine', my], ['Theirs', 'theirs', !my]]),
      ckSeg('Made or passed up', 'ckkind', [['Made '+nk(cur, 'made'), 'made', kind==='made', 'Made: '+nk(cur, 'made')+' in the period'], ['Passed up '+nk(cur, 'passed'), 'passed', kind==='passed', 'Passed up: '+nk(cur, 'passed')+' in the period']]));
    sec.appendChild(sw);
    const rows = (CK_MECH[K.ch] || []).filter(m=> kind==='made' || !CK_MADE_ONLY[m[0]]).concat([['other', 'Other']]);
    const cnt = (L, m)=> L.filter(x=> x.r.kind===kind && x.r.mech===m).length;
    const tb = ghEl('table', 'ck-mtab'), th = ghEl('thead'), tr0 = ghEl('tr'), bd = ghEl('tbody'), hcell = (t, g, cls)=>{ const c = ghEl('th', cls || ''); c.scope = 'col'; c.appendChild(ghEl('span', 'ck-th', t)); if(g!=null) c.appendChild(ghEl('span', 'ck-tg', ghoN(g, 'game'))); return c; };
    tr0.append(hcell('Mechanism', null, 'ck-c0'));
    if(pri) tr0.append(hcell('Prior', gP), hcell('Current', gC), hcell('Trend per game', null, 'ck-ct'));
    else tr0.append(hcell(all ? 'All' : 'Current', gC));
    th.appendChild(tr0);
    const unseen = [], perW = (per)=> per==='prior' ? 'the '+p+' days before' : wn;
    rows.forEach(([m, name])=>{
      const a = pri ? cnt(pre, m) : 0, b = cnt(cur, m);
      if(!a && !b){ if(m!=='other') unseen.push(name); return; }
      const tr = ghEl('tr'), c0 = ghEl('th', 'ck-c0', name);
      c0.scope = 'row';
      tr.appendChild(c0);
      const f = (per)=> ({ side:sd, ch:K.ch, kind, mech:m, per });
      // with a trend, each count shows the slips a game the trend compares (the windows hold different numbers of games)
      if(pri){ const c1 = ghEl('td'); c1.append(ckNum(a, f('prior'), name+', '+perW('prior'), 'ckt|'+m+'|prior'), ghEl('span', 'ck-rate', ckRate(a, gP))); tr.appendChild(c1); }
      const c2 = ghEl('td'); c2.appendChild(ckNum(b, f('cur'), name+', '+perW('cur'), 'ckt|'+m+'|cur')); if(pri) c2.appendChild(ghEl('span', 'ck-rate', ckRate(b, gC))); tr.appendChild(c2);
      if(pri){
        const T = ckTrend(a, b, gP, gC), c3 = ghEl('td', 'ck-ct'), s = ghEl('span', 'ck-trend is-'+T.k, T.t);
        s.setAttribute('aria-label', name+': '+T.l);
        c3.appendChild(s); tr.appendChild(c3);
      }
      bd.appendChild(tr);
    });
    tb.append(th, bd);
    if(bd.children.length){ const sc = ghEl('div', 'ck-mscroll'); sc.appendChild(tb); sec.appendChild(sc); }
    else sec.appendChild(ghEl('p', 'ct-sub', 'No '+(kind==='made' ? 'made' : 'passed-up')+' slips with this letter '+(all ? 'yet.' : 'in these periods.')));
    if(unseen.length && bd.children.length) sec.appendChild(ghEl('p', 'ct-sub ck-unseen', 'Not seen in these periods: '+unseen.join(', ')+'.'));
    const cant = cur.filter(x=> !x.r.kind);
    if(cant.length){
      const pc = ghEl('p', 'ct-sub ck-cant'), nh = cant.filter(x=> !x.note).length, nn = cant.length - nh;
      pc.appendChild(ckNum(cant.length, { side:sd, ch:K.ch, kind:'cant', per:'cur' }, (my ? 'Your ' : 'Their ')+K.ch+' letters that can\u2019t be told, '+wn, 'ckt|cant'));
      pc.append(document.createTextNode(' of '+(my ? 'your ' : 'their ')+K.ch+' letters can\u2019t be told: '+(nh ? (nn ? nh+' ' : '')+'marked by hand, with nothing of that letter on their squares' : '')
        +(nh && nn ? '; ' : '')+(nn ? (nh ? nn+' ' : '')+'with a note whose moves can\u2019t be played on the board and whose words say neither' : '')+'.'));
      sec.appendChild(pc);
    }
    // reviewed games with none of this side's letters yet: left out of the games above (counted for neither column)
    const nl = GC.nl + (pri ? GP.nl : 0);
    if(nl) sec.appendChild(ghEl('p', 'ct-sub ck-nl', ghoN(nl, 'reviewed game')+' with no letters of '+(my ? 'yours' : 'theirs')+' yet '+(nl===1 ? 'is' : 'are')+' left out of the games counted.'));
    // L: which piece, and whether it had just moved there or was left standing (the period's, the kind shown)
    if(K.ch==='L'){
      const W = cur.filter(x=> x.r.kind===kind && x.r.what);
      if(W.length){
        const fp = ghEl('p', 'ck-fac'), fw = ghEl('p', 'ck-fac');
        fp.appendChild(ghEl('span', 'ck-fk', 'Which piece: '));
        CK_FAC.map(t=> [t, W.filter(x=> x.r.what===t).length]).filter(x=> x[1]).sort((x, y)=> y[1] - x[1]).forEach(([t, n], i)=>{
          if(i) fp.appendChild(document.createTextNode(' \u00b7 '));
          fp.appendChild(document.createTextNode(CK_PN[t].charAt(0).toUpperCase()+CK_PN[t].slice(1)+' '));
          fp.appendChild(ckNum(n, { side:sd, ch:'L', kind, what:t, per:'cur' }, 'Loose '+CK_PN[t]+'s, '+wn, 'ckf|'+t));
        });
        fw.appendChild(ghEl('span', 'ck-fk', 'When: '));
        [['moved', kind==='made' ? 'just moved there ' : 'it had just moved there '], ['stood', 'left standing ']].forEach(([t, w], i)=>{
          if(i) fw.appendChild(document.createTextNode(' \u00b7 '));
          fw.appendChild(document.createTextNode(w));
          fw.appendChild(ckNum(W.filter(x=> x.r.when===t).length, { side:sd, ch:'L', kind, when:t, per:'cur' }, 'Loose pieces that '+(t==='moved' ? 'had just moved there' : 'were left standing')+', '+wn, 'ckf|'+t));
        });
        sec.append(fp, fw);
      }
    }
    ['How each slip happened is read here, never saved: from the letter\u2019s note (its words and the moves it names, played on the board) and the board itself (attacked, guarded, pinned, lines, passed pawns, safe squares); a letter marked by hand, from the board alone: its squares and the game\u2019s next moves.',
     'Made: the move left something the other side could use (the note\u2019s line starts with the reply). Passed up: the move skipped a chance of its own (the note\u2019s line starts with another move in its place). Passed up, fixed in time or left: the badge on the reply, else the review\u2019s scores (half the chance back or more = left it); a game with no review, the board.',
     pri ? 'Trend: slips per game, the period against the same number of days before it (Prior); under each count, its slips a game. Games: those with a letter of that side (a reviewed game not lettered on that side yet is left out, and said so). A percent only from 3 slips before and 6 in all, with 5 games each side; under 10% reads same. Down (fewer slips) is green, up red.' : pr0 ? 'No games with letters of that side in the days before: nothing to set the period against, so no trend.' : 'All: nothing before to set it against, so no trend.',
     'Each slip gets one mechanism: the first of the letter\u2019s rules that fits (C: mate, a wasted check, winning material, forcing a trade, driving the king, gaining time; L: the guard moved away, a double attack, the defender removed, an overloaded defender, an exchange that lost material, a piece left hanging (takeable right after the move), a piece won a move later (the line\u2019s capture, not takeable yet); A: skewer, pin, discovered attack, an opened line; M: trapped, shut in, the king short of squares, short of squares; P: created, promotion, lost, pushed, blockade). Other: Made or Passed up is known but no rule fits. A number opens its moments.']
      .forEach(t=> sec.appendChild(ghEl('p', 'ct-sub info-only', t)));
    box.appendChild(sec);
  }
  // the letters on the same move (the Overview): a half grid of the side's moves in the period with two letters, each pair a button
  function ckDrawMx(box, md){
    const D = md.D, sd = CT.side, my = sd==='mine', L = D.S[sd].filter(s=> ckIn(s, D, 'cur')), two = L.filter(s=> s.chs.length > 1).length, P = {};
    const K5 = CLAMP_K.map(K=> K.ch);
    L.forEach(s=>{ const c = K5.filter(ch=> s.chs.indexOf(ch) >= 0); for(let i = 0; i < c.length; i++) for(let j = i + 1; j < c.length; j++){ const k = c[i]+c[j]; P[k] = (P[k] || 0) + 1; } });
    const max = Math.max(1, ...Object.values(P)), wn = D.cut ? D.dw : ctPerName(D.p);
    const sec = ghEl('div', 'ck-mx'), h = ghEl('h4', 'ct-k', 'Letters on the same move \u00b7 '+(my ? 'yours' : 'theirs'));
    h.id = 'ck-mx-h';
    if(lpOn()){ h.tabIndex = -1; h.dataset.fid = 'lp|h'; }          // (the keyboard comes here when a pair's button goes away and it has no line of its own)
    sec.setAttribute('role', 'group'); sec.setAttribute('aria-labelledby', 'ck-mx-h');
    sec.append(h, ghEl('p', 'ct-sub ck-mxsub', two+' of '+ghoN(L.length, 'move')+' of '+(my ? 'yours' : 'theirs')+' with letters carry two or more ('+wn+').'));
    const g = ghEl('div', 'ck-mxg');
    g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Letters on the same move');
    for(let i = 1; i < 5; i++){
      const rl = ghEl('span', 'ck-mxl'); rl.appendChild(ctDisc(CLAMP_K[i], !my)); g.appendChild(rl);
      for(let j = 0; j < 4; j++){
        if(j >= i){ g.appendChild(ghEl('span', 'ck-mxx')); continue; }
        const k = K5[j]+K5[i], n = P[k] || 0;
        if(!n){ const z = ghEl('span', 'ck-mxc is-0', '0'); z.setAttribute('aria-label', K5[j]+' and '+K5[i]+': none'); g.appendChild(z); continue; }
        const b = ghEl('button', 'ck-mxc is-'+Math.min(4, Math.max(1, Math.ceil(4*n/max))), String(n));
        b.type = 'button'; b.dataset.act = 'ckpair'; b.dataset.pair = k; b.dataset.fid = 'mx|'+k;
        b.setAttribute('aria-label', CLAMP_BY[K5[j]].name+' and '+CLAMP_BY[K5[i]].name+' on the same move: '+ghoN(n, 'move')+'. Show them');
        g.appendChild(b);
      }
    }
    g.appendChild(ghEl('span', 'ck-mxl'));
    for(let j = 0; j < 4; j++){ const cl = ghEl('span', 'ck-mxl'); cl.appendChild(ctDisc(CLAMP_K[j], !my)); g.appendChild(cl); }
    sec.appendChild(g);
    const top = Object.entries(P).filter(x=> x[1] >= 3).sort((a, b)=> b[1] - a[1] || K5.indexOf(a[0][0]) - K5.indexOf(b[0][0])).slice(0, 3);
    const lp = my && lpOn();          // (2026-12-28) Yours: each pair's Practice (letter-pairs-practice.js), the pairs without a line of their own too
    if(top.length || lp){
      const tl = ghEl('div', 'ck-train');
      tl.appendChild(ghEl('span', 'ct-k', 'What to train'));
      const line = (to, k, n)=>{
        const b = ghEl('button', 'ck-tr'), lab = ghEl('b', '', k.charAt(0)+' + '+k.charAt(1));
        b.type = 'button'; b.dataset.act = 'ckpair'; b.dataset.pair = k; b.dataset.fid = 'tr|'+k;
        b.append(lab, document.createTextNode(' \u00b7 '+ghoN(n, 'move')+': '+(CK_TRAIN[k] || 'these two together')));
        b.setAttribute('aria-label', k.charAt(0)+' and '+k.charAt(1)+', '+ghoN(n, 'move')+': train '+(CK_TRAIN[k] || 'these two together')+'. Show them');
        to.appendChild(b);
        if(lp) to.appendChild(lpRow(k, 'lp'));
      };
      if(lp) tl.appendChild(lpNote());
      if(!top.length) tl.appendChild(ghEl('p', 'ct-sub', 'No pair with 3 moves or more ('+wn+').'));
      top.forEach(([k, n])=> line(tl, k, n));
      if(lp) lpFold(tl, LP_KS.filter(k=> !top.some(x=> x[0]===k)).sort((a, b)=> (P[b] || 0) - (P[a] || 0)), (to, k)=>{
        if(P[k]) return line(to, k, P[k]);
        const z = ghEl('span', 'ck-tr is-0');          // no move with both letters in the period: nothing to open, its puzzles all the same
        z.append(ghEl('b', '', lpName(k)), document.createTextNode(' \u00b7 no moves: '+CK_TRAIN[k]));
        to.append(z, lpRow(k, 'lp'));
      });
      else if(!my && lpOn()){
        const b = ghEl('button', 'ct-l', 'Practice is under Yours');
        b.type = 'button'; b.dataset.act = 'ckside'; b.dataset.v = 'mine'; b.dataset.fid = 'lp|all';
        tl.appendChild(b);
      }
      sec.appendChild(tl);
    }
    sec.appendChild(ghEl('p', 'ct-sub info-only', 'Letters on the same move: each cell counts the moves of '+(my ? 'yours' : 'theirs')+' in the period that carry both letters (the card\u2019s Yours or Theirs); a darker cell, more moves. A cell opens those moves. What to train: the side\u2019s three strongest pairs with 3 moves or more.'+(lp ? ' All ten pairs opens the others.' : '')));
    if(lp) lpInfo(sec);
    box.appendChild(sec);
    if(lp) lpFill();          // (what this visit knows already, at once: the way back from a run finds its button)
  }
  // the click on any of the card's ck controls
  function ckAct(t, a){
    if(a==='ckprac' || a==='ckmore' || a==='ckfold' || a==='ckset' || a==='ckpuz') return lpAct(t, a);          // a pair's Practice
    if(a==='ckm'){ let f = null; try{ f = JSON.parse(t.dataset.f || 'null'); }catch(e){ f = null; } if(f) ckSetMoments(f, t.dataset.fid); return; }
    if(a==='ckside'){ const f = t.dataset.fid || ''; ctSide(t.dataset.v); if(/^lp/.test(f) && document.activeElement===document.body) ctFocus(document.getElementById('ck-mx-h')); return; }          // ("Practice is under Yours", pressed during a game)
    if(a==='ckkind'){
      const v = t.dataset.v==='passed' ? 'passed' : 'made';
      if(CK.kind===v) return;
      CK.kind = v;
      try{ localStorage.setItem('wavyChessPrepClampKind', v); }catch(e){}
      const fid = t.dataset.fid;
      if(CT.model) ctDrawHead(CT.model);
      const el = Array.from(document.querySelectorAll('#ct-pat [data-fid]')).find(x=> x.dataset.fid===fid);
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
      return;
    }
    if(a==='ckpair'){ ckSetMoments({ side:CT.side, pair:t.dataset.pair, per:'cur' }, t.dataset.fid); return; }
    if(a==='ckclear'){ ckClear(true); return; }
  }
  // both sides' slips in the games the Filters keep (marked games not loaded yet too), the period's and the days before it:
  // { p, from, from0, cut, dw, S:{ mine, theirs }: [{ id, g, at, res, p, chs, out }] newest first, bl: the ?? row, sig }. The quick
  // part (records read once per text, ctTheyOut kept per game): drawn again only when sig changes.
  // all: the tab's games before the Filters; df: the Date filter's first day (0: none). A Date filter shorter than the period (it
  // starts after the period does, or any with All): the card counts its days, dw names them, and has no days before (cut). Else
  // the days before are counted without the Date filter, the other Filters still applying (Analytics' rule), never cut by it
  function ctDuo(md, base, u, f, now, all, df){
    const p = CT.flt.p, from = ctPerFrom(p, now), from0 = p==='all' ? 0 : now - 2*Number(p)*86400e3;
    const cut = !!df && df > from, wide = p!=='all' && !cut && df > from0, dw = !cut ? '' : /^\d+$/.test(f.date) ? 'last '+f.date+' days' : 'this year';
    const fb = wide ? Object.assign({}, f, { date:'' }) : f, have = new Set(md.scope.map(g=> String(g.id)));
    const pre = wide ? all.filter(g=>{ const at = Number(g.createdAt) || 0; return at >= from0 && at < from && !have.has(String(g.id)) && ghMatch(g, u, fb); }) : [];
    pre.forEach(g=> have.add(String(g.id)));
    const more = ctExtras(base, false, md.T ? 'mine' : 'theirs').filter(g=> !have.has(String(g.id)) && ghMatch(g, u, fb));
    const S = { mine:[], theirs:[] };
    md.scope.concat(pre, more).forEach(g=>{
      const id = String(g.id), k = gnClampOf(id), o = gnClampOOf(id);
      if(!k.length && !o.length) return;
      const at = Number(g.createdAt) || 0;
      if(at < from0) return;
      const res = ghGameResult(g, u), add = (L, sd)=>{
        const by = new Map();
        L.forEach(x=>{
          let s = by.get(x[0]);
          if(!s){ s = { id, g, at, res, p:x[0], chs:[], out:'' }; by.set(x[0], s); S[sd].push(s); }
          s.chs.push(x[1]);
          if(sd==='theirs' && !s.out && x[3]) s.out = x[3];
        });
        return by;
      };
      const bm = add(k, 'mine');
      if(bm.size){ const v = ctTheyOut(g, [...bm.keys()]); bm.forEach((s, pl)=>{ s.out = v[pl]==='n' ? '' : v[pl] || ''; }); }
      add(o, 'theirs');
    });
    const ord = (a, b)=> b.at - a.at || b.p - a.p;
    S.mine.sort(ord); S.theirs.sort(ord);
    // the ?? row: the period's games with a review or a badge, each side's ?? moves in them
    const bl = { g:0, mine:0, theirs:0 };
    md.BG.forEach(e=>{ if(e.at < from) return; const v = blOf(e.g); bl.g++; bl.mine += v.mine.length; bl.theirs += v.theirs.length; });
    const sl = (L)=> L.map(s=> s.id+'@'+s.at+s.res+':'+s.p+s.chs.join('')+s.out).join(';');
    return { p, from, from0, cut, dw, S, bl, sig:[p, dw, Math.floor(now/36e5), sl(S.mine), sl(S.theirs), bl.g, bl.mine, bl.theirs].join('|') };
  }
  // a side's slips in the period (ch: those with that letter): how many, in how many games, punished, missed, without a review
  // (yours), the days before (null for All), your score in those games
  function ctDuoStat(L, D, ch){
    const has = (s)=> !ch || s.chs.indexOf(ch) >= 0, W = L.filter(s=> s.at >= D.from && has(s)), games = new Map();
    W.forEach(s=>{ if(!games.has(s.id)) games.set(s.id, s); });
    return { n:W.length, g:games.size, p:W.filter(s=> s.out==='p').length, m:W.filter(s=> s.out==='m').length, x:W.filter(s=> s.out==='x').length,
      nB:D.p==='all' || D.cut ? null : L.filter(s=> s.at >= D.from0 && s.at < D.from && has(s)).length, score:ctPts([...games.values()]), W };
  }
  function ctHeadSig(md){ return [md.D.sig, CT.flt.v, CT.side, md.loss, md.lossWhen, md.BG.length, md.BM ? md.BM.length : '', CK.kind].join('|'); }
  // the card: the view's two sides, the letters side by side, the side's blunders strip and losses not marked yet
  function ctDrawHead(md){
    const box = document.getElementById('ct-pat'), D = md.D, K = CT.flt.v ? CLAMP_BY[CT.flt.v] : null, p = D.p, T = md.T;
    CT.hsig = ctHeadSig(md);
    box.textContent = '';
    // how each letter of these slips happened (ckRead, kept per letter): the kind lines, the mechanisms card, their moments
    CK.E = ckEntries(D);
    { const v = CK.E.map(x=> x.id+x.p+x.ch+x.r.kind+x.out).join(';'); if(v!==CK.vs){ CK.vs = v; CK.ver++; } }
    const sides = T ? ['theirs', 'mine'] : ['mine', 'theirs'], st = { mine:ctDuoStat(D.S.mine, D, K && K.ch), theirs:ctDuoStat(D.S.theirs, D, K && K.ch) };
    const games = new Set(st.mine.W.concat(st.theirs.W).map(s=> s.id)).size, what = K ? K.what : 'slips', before = 'the '+p+' days before';
    // what the card counts: the period, or the Date filter's days when they are fewer (named so in the heading)
    const wn = D.cut ? D.dw : ctPerName(p), inWn = wn==='this year' ? wn : 'in the '+wn;
    const head = ghEl('div', 'ct-head'), h = ghEl('h3', 'ct-k', (K ? K.name : 'Overview')+' \u00b7 '+wn+(D.cut ? ' (Date filter)' : ''));
    h.id = 'ct-pat-k';
    head.append(h, ghEl('span', 'ct-n', ghoN(games, 'game')+' with '+what+' marked'));
    box.appendChild(head);
    const duo = ghEl('div', 'ct-duo');
    sides.forEach(sd=>{
      const X0 = st[sd], my = sd==='mine', col = ghEl('div', 'ct-dcol'), kl = ckKindLine(md, sd, K), split = kl.c.passed > 0;
      // passed-up slips (a letter's view or the Overview): the punished line counts the made ones; the passed-up ones read fixed in
      // time / left it
      const X = split ? (()=>{ const M = kl.L.filter(x=> x.r.kind==='made'); return Object.assign({}, X0, { n:M.length, p:M.filter(x=> x.out==='p').length, m:M.filter(x=> x.out==='m').length, x:M.filter(x=> x.out==='x').length }); })() : X0, nn = X.n - X.p - X.m;
      col.dataset.side = sd;
      col.appendChild(ghEl('h4', 'ct-k', (my ? 'Your ' : 'Their ')+what));
      const big = ghEl('div', 'ct-dbig');
      if(K) big.appendChild(ctDisc(K, !my));
      big.appendChild(ghEl('span', 'ct-big', String(X0.n)));
      col.append(big, ghEl('div', 'ct-what', (X0.n===1 ? 'slip' : 'slips')+' in '+ghoN(X0.g, 'game')));
      if(X0.n) col.appendChild(kl.el);
      if(X.n){
        const tr = ghEl('span', 'ct-tr ct-pbar');
        tr.setAttribute('aria-hidden', 'true');
        [['p', X.p], ['m', X.m], ['n', nn]].forEach(([c, v])=>{ const i = ghEl('i', 'is-'+c); i.style.width = (100*v/X.n).toFixed(1)+'%'; i.style.setProperty('--cw', K ? K.color : 'var(--ink-soft)'); tr.appendChild(i); });
        col.append(tr, ghEl('div', 'ct-dpun', (split ? 'Made: '+(my ? 'they punished ' : 'you punished ') : (my ? 'They punished ' : 'You punished '))+X.p+' ('+ghoPct(100*X.p/X.n)+') \u00b7 missed '+X.m+(nn ? ' \u00b7 '+nn+' not said' : '')));
        if(nn && my && X.x) col.appendChild(ghEl('div', 'ct-vs', X.x===nn ? (nn===1 ? 'It is in a game with no review yet.' : 'All '+nn+' are in games with no review yet.') : X.x+' of them in games with no review yet.'));
        if(nn && !my) col.appendChild(ghEl('div', 'ct-vs', (nn===1 ? 'It isn\u2019t' : 'They aren\u2019t')+' said yet: punished or missed is in the review\u2019s move menu.'));
      }
      if(split){
        const P = kl.L.filter(x=> x.r.kind==='passed'), fx = P.filter(x=> x.out==='fixed').length, lf = P.filter(x=> x.out==='left').length, ns = P.length - fx - lf;
        col.appendChild(ghEl('div', 'ct-dpass', 'Passed up: '+(my ? 'they' : 'you')+' fixed it in time '+fx+' \u00b7 left it '+lf+(ns ? ' \u00b7 '+ns+' not said' : '')));
      }
      if(!X0.n) col.appendChild(ghEl('div', 'ct-vs', p==='all' && !D.cut ? 'None marked yet.' : 'None marked '+inWn+'.'));
      if(X0.nB!=null){
        const d = X0.n - X0.nB;
        col.appendChild(ghEl('div', 'ct-vs ct-dvs', d ? Math.abs(d)+(d > 0 ? ' more' : ' fewer')+' than '+before+' ('+X0.nB+').' : 'As many as '+before+' ('+X0.nB+').'));
      }
      if(X0.g) col.appendChild(ghEl('div', 'ct-vs', 'You scored '+ghoPct(X0.score)+' in '+(X0.g===1 ? 'that game.' : 'those games.')));
      if(K && X0.n){
        const acts = ghEl('div', 'ct-acts'), a = ghEl('button', 'ct-l', X0.n===1 ? 'See the moment' : 'See the '+X0.n+' moments');
        a.type = 'button'; a.dataset.act = 'momp'; a.dataset.side = sd; a.dataset.ch = K.ch; a.dataset.fid = 'head|mom|'+sd;
        a.setAttribute('aria-label', 'See '+(my ? 'your ' : 'their ')+ghoN(X0.n, 'slip')+' with '+K.name+', '+wn);
        acts.appendChild(a);
        if(my){          // the Games view: every game of the period with the letter of yours (its CLAMP filter is yours)
          const g = ghEl('button', 'ct-l', 'Their games');
          g.type = 'button'; g.dataset.act = 'games'; g.dataset.ch = K.ch; g.dataset.win = '1'; g.dataset.fid = 'head|games';
          g.setAttribute('aria-label', 'Their games: your games with '+K.name+', '+wn);
          acts.appendChild(g);
        }
        col.appendChild(acts);
      }
      duo.appendChild(col);
    });
    box.appendChild(duo);
    // a Date filter shorter than the period: no days before to set against (the card says why, once for both sides)
    if(D.cut && p!=='all') box.appendChild(ghEl('p', 'ct-sub ct-dcut', 'No comparison with '+before+': the Date filter above keeps only '+(wn==='this year' ? wn : 'the '+wn)+'.'));
    if(K) ckDrawMech(box, md, K);          // a letter's view: how its slips happened, the period against the days before
    // the letters, yours and theirs in the same unit; a row shows that letter (the View), the ?? row the side's blunder moments
    const tab = ghEl('div', 'ct-ltab'), th = ghEl('div', 'ct-lrow is-head');
    th.append(ghEl('span', ''), ghEl('span', 'ct-k', T ? 'Theirs' : 'Yours'), ghEl('span', 'ct-k', T ? 'Yours' : 'Theirs'));
    tab.append(ghEl('h4', 'ct-k', 'By letter \u00b7 slips'), th);
    const c = {};
    CLAMP_K.forEach(X=>{ c[X.ch] = { mine:D.S.mine.filter(s=> s.at >= D.from && s.chs.indexOf(X.ch) >= 0).length, theirs:D.S.theirs.filter(s=> s.at >= D.from && s.chs.indexOf(X.ch) >= 0).length }; });
    const max = Math.max(1, ...CLAMP_K.map(X=> Math.max(c[X.ch].mine, c[X.ch].theirs)), md.BG.length ? Math.max(D.bl.mine, D.bl.theirs) : 0);          // (the ?? row's too: every bar inside its track)
    const cell = (n, sd, color)=>{
      const e = ghEl('span', 'ct-lcell'), tr = ghEl('span', 'ct-tr'), i = ghEl('i', sd==='mine' ? '' : 'is-t');
      i.style.width = Math.min(100, 100*n/max).toFixed(1)+'%';
      i.style.setProperty('--cw', color);
      tr.appendChild(i);
      e.append(tr, ghEl('b', '', String(n)));
      return e;
    };
    CLAMP_K.forEach(X=>{
      const r = ghEl('button', 'ct-lrow'), nm = ghEl('span', 'ct-lname');
      r.type = 'button'; r.dataset.act = 'vw'; r.dataset.ch = X.ch; r.dataset.fid = 'head|vw|'+X.ch;
      r.setAttribute('aria-pressed', CT.flt.v===X.ch ? 'true' : 'false');
      r.setAttribute('aria-label', X.name+': '+c[X.ch].mine+' of yours, '+c[X.ch].theirs+' of theirs, '+wn+'. Show this letter');
      nm.append(ctDisc(X), ghEl('span', 'ct-bar-n', X.short));
      r.appendChild(nm);
      sides.forEach(sd=> r.appendChild(cell(c[X.ch][sd], sd, X.color)));
      tab.appendChild(r);
    });
    if(md.BG.length){
      const r = ghEl(D.bl[T ? 'theirs' : 'mine'] ? 'button' : 'div', 'ct-lrow is-bl'), nm = ghEl('span', 'ct-lname');
      nm.append(blDisc(), ghEl('span', 'ct-bar-n', BL_K.short));
      r.appendChild(nm);
      sides.forEach(sd=> r.appendChild(cell(D.bl[sd], sd, BL_K.color)));
      if(r.tagName==='BUTTON'){
        r.type = 'button'; r.dataset.act = 'momp'; r.dataset.side = CT.side; r.dataset.ch = BL_CH; r.dataset.fid = 'head|bl';
        r.setAttribute('aria-label', 'Blunders, ?? moves: '+D.bl.mine+' of yours, '+D.bl.theirs+' of theirs in '+ghoN(D.bl.g, 'game')+' with a review or a badge, '+wn+'. Show '+(T ? 'theirs' : 'yours'));
      }
      tab.appendChild(r);
      tab.appendChild(ghEl('p', 'ct-sub ct-blnote', '??: moves, in the '+ghoN(D.bl.g, 'game')+' with a review or a badge.'));
    }
    box.appendChild(tab);
    if(!K) ckDrawMx(box, md);          // the Overview: the letters on the same move
    // the rules, in the Info box
    [(p==='all' ? 'Period: All = every game the Filters above keep; with a Date filter there, its days (the heading names them).'
      : 'Period: the games played in the '+ctPerName(p)+', as the Filters above keep them; '+before+' = as many days just before them, counted without the Date filter (the other Filters still apply). When the Date filter above is shorter than the period, the card counts its days instead (the heading names them) and has no comparison.')
      +' A slip = one move marked with CLAMP letters, its letters together: a move with two letters is one slip in the totals and counts in both letters\u2019 rows.',
     'Their slips, punished or missed: as said in the review\u2019s move menu (filled in from your reply\u2019s badge when that was plain).',
     'Made: the move left something the other side could use; Passed up: it skipped a chance of its own (read here from each letter\u2019s note and the board, never saved; a letter\u2019s view shows how). '+(K ? 'A letter\u2019s view counts its own letters, one a slip.' : 'The Overview counts slips: a move with a Made letter counts as Made, else one with a Passed-up letter as Passed up, else can\u2019t tell.')+' With passed-up ones among them, punished or missed counts the made ones and a passed-up one reads fixed in time or left it (the badge on the reply, else the review\u2019s scores; no review, the board).',
     'Your slips, punished or missed: read here from the game\u2019s saved review, never written to your marks. First the badge on their reply as the board shows it (your own badge on that move first): Brilliant, Great, Best or Excellent = punished; Miss, Mistake or Blunder = missed. Else the review\u2019s scores: punished when their reply kept at least half of the winning chances your move gave them, missed when it kept less. Not said: your move gave them under 5 points of winning chances, the game ended on it, the letter is on one of their moves, or the game has no review.',
     'Letters Larry-Duet put on a game are in the same set as yours, counted once. The grid, Where they happen and Moments below cover every game the Filters keep, whatever the period; a See the moments link opens them for the period.']
      .forEach(t=> box.appendChild(ghEl('p', 'ct-sub info-only', t)));
    if(md.BG.length && md.BM) box.appendChild(blStrip(md));
    if(!games && p!=='all'){
      // (never with a shorter Date filter: its days are all the Filters keep, so a game with marks there has slips in the card)
      const todo = ghEl('div', 'ct-todo'), o = ghEl('button', 'ct-l', 'Show All');
      todo.append(ghEl('span', 'ct-k', 'Nothing marked'), ghEl('span', 'ct-todo-t', 'No slips marked, yours or theirs, in the '+ctPerName(p)+'.'));
      o.type = 'button'; o.dataset.act = 'per'; o.dataset.per = 'all'; o.dataset.fid = 'head|all';
      o.setAttribute('aria-label', 'Show all your games: the Period All');
      todo.appendChild(o);
      box.appendChild(todo);
    }
    if(!T && md.loss){
      const todo = ghEl('div', 'ct-todo'), t = ghEl('span', 'ct-todo-t'), o = ghEl('button', 'ct-l', 'Open them');
      todo.appendChild(ghEl('span', 'ct-k', 'Not marked yet'));
      t.append(ghEl('b', '', md.loss===1 ? '1 loss' : md.loss+' losses'), document.createTextNode((md.lossWhen ? ' '+md.lossWhen : '')+(md.loss===1 ? ' has' : ' have')+' no letters.'));
      o.type = 'button'; o.dataset.act = 'todo'; o.dataset.fid = 'todo';
      o.setAttribute('aria-label', 'Open them: your '+(md.loss===1 ? 'loss' : md.loss+' losses')+(md.lossWhen ? ' '+md.lossWhen : '')+' with no CLAMP letters');
      todo.append(t, o);
      box.appendChild(todo);
    }
  }
  function ctDrawGrid(md){
    const box = document.getElementById('ct-grid'), GG = md.GG.slice().reverse(), n = GG.length, u = ghMe(), H = md.half;
    box.textContent = '';
    const T = md.T, h = ghEl('h3', 'ct-h', T ? (n===1 ? 'Your last game with their slips' : 'Your last '+n+' games with their slips') : n===1 ? 'Your last marked game' : 'Your last '+n+' marked games');
    h.id = 'ct-grid-h';
    box.append(h, ghEl('p', 'ct-sub', T ? 'One column per game, oldest on the left. A ringed letter: '+(dzGames(md.G, 'o') ? 'that kind of slip of theirs was marked' : 'you marked that kind of slip of theirs')+' in the game. A column opens the game at its first marked move.'
      : 'One column per game, oldest on the left. A filled letter: '+(dzGames(md.G, 'k') ? 'that kind of mistake was marked' : 'you marked that kind of mistake')+' in the game. A column opens the game at its first marked move.'));
    { const p = box.lastChild, t = p.textContent, i = t.indexOf(' in the game. '); ibWords(p, [[t.slice(0, i), 0], [' in the game', 1], ['.', 0], [t.slice(i + 13), 1]]); }      // what a column and a letter are stay on the card; what a press does is in the Info box
    const sc = ghEl('div', 'ct-scroll'), g = ghEl('div', 'ct-g');
    g.style.gridTemplateColumns = 'var(--ct-lw) repeat('+n+', minmax(var(--ct-cw), 1fr)) 46px'+(H ? ' 76px' : '')+' 52px';
    g.style.minWidth = 'calc(var(--ct-lw) + '+n+' * (var(--ct-cw) + 2px) + '+(H ? 174 : 98)+'px)';
    // the letters (each opens its games)
    const lab = ghEl('div', 'ct-gc ct-glab');
    lab.appendChild(ghEl('span', 'ct-gh'));
    CLAMP_K.forEach(K=>{
      const b = ghEl(T ? 'span' : 'button', 'ct-gl');
      if(!T){ b.type = 'button'; b.dataset.act = 'games'; b.dataset.ch = K.ch; b.dataset.fid = 'gl|'+K.ch; b.setAttribute('aria-label', K.name+': show your games with it'); }
      b.append(ctDisc(K, T), ghEl('span', 'ct-gl-n', K.short));
      lab.appendChild(b);
    });
    // blunders under P (2026-11-23), when any of these games has a review or a badge; a game without one has an empty cell
    const bv = new Map(GG.map(e=>{ const v = blOf(e.g); return [e, v.has ? (T ? v.theirs : v.mine).length : -1]; })), hasB = GG.some(e=> bv.get(e) >= 0);
    if(hasB){ const b = ghEl('button', 'ct-gl'); b.type = 'button'; b.dataset.act = 'mom'; b.dataset.ch = BL_CH; b.dataset.fid = 'gl|'+BL_CH; b.setAttribute('aria-label', 'Blunders: show the moments'); b.append(blDisc(), ghEl('span', 'ct-gl-n', BL_K.short)); if(!md.BM.length) b.disabled = true; lab.appendChild(b); }
    lab.appendChild(ghEl('span', 'ct-gr ct-grl', 'Result'));
    g.appendChild(lab);
    // a column per game: one button (the review at its first marked move the review can show; none: it opens nothing)
    GG.forEach(e=>{
      const b = ghEl('button', 'ct-gc ct-gcol'), go = e.k.find(x=> x[0] <= e.r.can), opp = ghOppName(ghPlayers(e.g, u).opp);
      b.type = 'button'; b.dataset.gid = String(e.g.id); b.dataset.fid = 'gc|'+e.g.id;
      b.appendChild(ghEl('span', 'ct-gh'));
      CLAMP_K.forEach(K=>{ const c = ghEl('span', 'ct-gx'); c.appendChild(ctHas(e, K.ch) ? ctDisc(K, T) : ghEl('span', 'ct-ring')); b.appendChild(c); });
      if(hasB){ const c = ghEl('span', 'ct-gx'), nb = bv.get(e); if(nb >= 0) c.appendChild(nb ? blDisc() : ghEl('span', 'ct-ring')); b.appendChild(c); }
      const r = ghEl('span', 'ct-gr'), ri = ghEl('i', 'is-'+e.res);
      r.appendChild(ri);
      b.appendChild(r);
      const names = CLAMP_K.filter(K=> ctHas(e, K.ch)).map(K=> K.name).join(', ')+(hasB && bv.get(e) > 0 ? '; '+(T ? 'their ' : '')+(bv.get(e)===1 ? '1 blunder' : bv.get(e)+' blunders') : '');
      let t = ctDay(e.at)+': '+ctRes(e.res).toLowerCase()+' against '+opp+'. '+names+'. ';
      if(go){ b.dataset.ply = String(go[0]); b.dataset.ck = go[1]; t += 'Open the review at '+ghClampLabel(go[0], e.r.toks[go[0]-1], e.r.off); }
      else{ b.setAttribute('aria-disabled', 'true'); b.classList.add('is-off'); t += 'The review can\u2019t show its marked moves'; }
      b.setAttribute('aria-label', t);
      b.title = t;
      g.appendChild(b);
    });
    // each letter over these games: in how many, Last 12 (the newest half against the half before), your score in them.
    // Each value names its letter for a screen reader ([shown, read]: the shown part is hidden from it)
    const col = (head, vals, cls)=>{
      const c = ghEl('div', 'ct-gc ct-gs'+(cls ? ' '+cls : ''));
      c.appendChild(ghEl('span', 'ct-gh', head));
      vals.forEach(([v, sr])=>{
        const x = ghEl('span', 'ct-gv'), w = v && v.nodeType ? v : ghEl('span', '', v);
        w.setAttribute('aria-hidden', 'true');
        x.append(ghEl('span', 'ph-sr', sr), w);
        c.appendChild(x);
      });
      c.appendChild(ghEl('span', 'ct-gr'));
      return c;
    };
    // the blunders' totals count only the games with a review or a badge; the halves are compared when both have as many of them
    const bs = (L)=> L.filter(e=> bv.get(e) >= 0), bn = (L)=> L.filter(e=> bv.get(e) > 0);
    g.appendChild(col('Games', md.rows.map(x=> [String(x.n), x.K.name+': in '+x.n+' of '+n+' games']).concat(hasB ? [[String(bn(GG).length), 'Blunders: in '+bn(GG).length+' of '+bs(GG).length+' of these games with a review or a badge']] : [])));
    if(H) g.appendChild(col('Last '+H.n, md.rows.concat(hasB ? [{ bl:true }] : []).map(x=>{
      if(x.bl){
        const A = [bn(H.a).length, bs(H.a).length], B = [bn(H.b).length, bs(H.b).length], same = A[1]===B[1] && A[1] > 0, kb = A[0]===B[0] ? 'flat' : A[0] > B[0] ? 'up' : 'down';
        const tb = 'Blunders: in '+A[0]+' of your newest '+H.n+' marked games ('+A[1]+' with a review or a badge), '+B[0]+' of the '+H.n+' before them ('+B[1]+')';
        const sb = ghEl('span', 'ct-trend is-'+(same ? kb : 'flat'), same ? (kb==='up' ? '\u2191 ' : kb==='down' ? '\u2193 ' : '')+A[0]+' vs '+B[0] : '\u2014');
        sb.title = tb;
        return [sb, tb];
      }
      const k = x.a===x.b ? 'flat' : x.a > x.b ? 'up' : 'down', t = x.K.name+': '+x.a+' of your newest '+H.n+' marked games, '+x.b+' of the '+H.n+' before them';
      const s = ghEl('span', 'ct-trend is-'+k, (k==='up' ? '\u2191 ' : k==='down' ? '\u2193 ' : '')+x.a+' vs '+x.b);
      s.title = t;
      return [s, t];
    }), 'ct-gt'));
    g.appendChild(col('Scored', md.rows.map(x=> x.n ? [ghoPct(x.score), x.K.name+': you scored '+ghoPct(x.score)+' in its games'] : ['\u2014', x.K.name+': in none of them']).concat(hasB ? [bn(GG).length ? [ghoPct(ctPts(bn(GG))), 'Blunders: you scored '+ghoPct(ctPts(bn(GG)))+' in the games with one'] : ['\u2014', 'Blunders: in none of them']] : [])));
    // the dates under the columns, every sixth
    const dt = (t, c)=>{ const d = ghEl('span', 'ct-gd'+(c ? ' '+c : ''), t); d.setAttribute('aria-hidden', 'true'); g.appendChild(d); };
    dt('', 'ct-gd0');
    GG.forEach((e, j)=> dt(j % 6===0 ? ctDay(e.at) : ''));
    dt(''); if(H) dt(''); dt('');
    sc.appendChild(g);
    box.appendChild(sc);
    // (which games each total counts stays on the card; the rest of the key is in the Info box)
    box.appendChild(ibWords(ghEl('p', 'ct-sub ct-foot'), [[H ? 'Last '+H.n+': your newest '+H.n+' marked games against the '+H.n+' before them. ' : '', 0], ['Scored: your points in the games with that letter'+(hasB ? ', or with a blunder' : '')+'. ', 1],
      [hasB ? 'Blunders: in '+bn(GG).length+' of the '+(bs(GG).length===1 ? '1 game here that has' : bs(GG).length+' games here that have')+' a review or a badge' : '', 0], [hasB ? '; an empty cell has neither' : '', 1],
      [hasB ? (H && bs(H.a).length!==bs(H.b).length ? ' (a dash: the two halves don\u2019t have as many of those games)' : '')+'. ' : '', 0], ['Result: a solid bar won, a thin line drew, an outline lost.', 1]]));
    // a narrow screen: opened at the newest games and the totals (the letters stay at the left); drawn again, where you had it
    sc.addEventListener('scroll', ()=>{ CT.gx = { x:sc.scrollLeft, end:sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 1 }; ctGridDates(sc); }, { passive:true });
    requestAnimationFrame(()=>{
      const max = sc.scrollWidth - sc.clientWidth;
      if(max > 1) sc.scrollLeft = !CT.gx || CT.gx.end ? max : Math.min(CT.gx.x, max);
      ctGridDates(sc);
    });
  }
  // a date whose column has slid under the letters isn't shown at all (not cut to "ct 19")
  function ctGridDates(sc){
    const lab = sc.querySelector('.ct-glab'), lw = lab ? lab.offsetWidth : 0, x = sc.scrollLeft;
    sc.querySelectorAll('.ct-gd').forEach(d=>{
      if(!d.textContent) return;
      const v = x > 0 && d.offsetLeft < x + lw ? 'hidden' : '';
      if(d.style.visibility!==v) d.style.visibility = v;
    });
  }
  function ctDrawWhere(md){
    const box = document.getElementById('ct-where'), M = md.M;
    box.textContent = '';
    const h = ghEl('h3', 'ct-h', 'Where they happen');
    h.id = 'ct-where-h';
    const off = M.length - md.phN, BN = md.BM.length, boff = BN - md.BM.filter(m=> m.ph!=null).length;
    const nclk = [md.clkN ? md.clkN+' of '+ghoN(M.length, 'move') : '', md.bClkN && !M.length ? md.bClkN+' of '+ghoN(BN, 'blunder') : ''].filter(Boolean).join('');
    // (how many had clocks, and what isn't in it, stay on the card; the rules are in the Info box)
    const wp = [], wadd = (t, b)=>{ if(t) wp.push([t, b]); };
    wadd((!M.length ? (md.T ? 'Their' : 'Your')+' blunders, counted.' : md.T ? (dzGames(md.G, 'o') ? 'Their marked slips, counted.' : 'Their slips you marked, counted.') : 'Your marked moves, counted.')+(M.length ? ' An outlined count is where a letter shows up most in its group.' : ' An outlined count is the most in its group.')+' Phase: as the review\u2019s phase card divides the game.'
      +(md.clkN || md.bClkN ? ' Low on time: under 10% of '+(md.T ? 'their' : 'your')+' starting time left before the move' : ''), 1);
    if(md.clkN || md.bClkN){
      wadd('.', 1);
      wadd(md.clkN ? ' '+nclk+' had clocks'+(md.bClkN && M.length && BN ? '; blunders: '+md.bClkN+' of '+BN : '')+'.' : !M.length ? ' '+nclk+' had clocks.' : BN ? ' Blunders: '+md.bClkN+' of '+BN+' had clocks.' : '', 0);
    }
    wadd(off ? ' '+(off===1 ? '1 move' : off+' moves')+' from Chess960, other variants or set-up games '+(off===1 ? 'isn\u2019t' : 'aren\u2019t')+' in Phase'+(md.clkN ? ' or Clock' : '')+'.' : '', 0);
    if(M.length && BN) wadd(' Blunders: every ?? of '+(md.T ? 'theirs' : 'yours')+', with a letter or not.', 1);
    wadd(boff ? ' '+(boff===1 ? '1 blunder' : boff+' blunders')+' from Chess960, other variants or set-up games '+(boff===1 ? 'isn\u2019t' : 'aren\u2019t')+' in Phase'+(md.bClkN ? ' or Clock' : '')+'.' : '', 0);
    box.append(h, ibWords(ghEl('p', 'ct-sub'), wp));
    const groups = [['phase', 'Phase', ['0', '1', '2']], ['color', 'Color', ['white', 'black']], ['speed', 'Speed', md.sp]];
    if(md.clkN || md.bClkN) groups.push(['clock', 'Clock', ['low']]);
    const T = ghEl('table', 'ct-w'), hd = ghEl('thead'), r1 = ghEl('tr'), r2 = ghEl('tr'), bd = ghEl('tbody');
    const c1 = ghEl('th', 'ct-wr'), c2 = ghEl('th', 'ct-wr');
    c1.appendChild(ghEl('span', 'ph-sr', 'Letter'));
    r1.appendChild(c1); r2.appendChild(c2);
    groups.forEach(([k, name, vals])=>{
      const th = ghEl('th', 'ct-wg gs', name);
      th.colSpan = vals.length; th.scope = 'colgroup';
      r1.appendChild(th);
      vals.forEach((v, i)=>{ const x = ghEl('th', (i ? '' : 'gs')+(k==='clock' ? ' ct-wclk' : ''), ctBucketName(k, v)); x.scope = 'col'; r2.appendChild(x); });
    });
    hd.append(r1, r2);
    CLAMP_K.concat(md.BM.length ? [BL_K] : []).forEach(K=>{
      const tr = ghEl('tr'), th = ghEl('th', 'ct-wr'), sp = ghEl('span', 'ct-wrn'), bl = K.ch===BL_CH;
      tr.style.setProperty('--c', K.color);
      th.scope = 'row';
      sp.append(bl ? blDisc() : ctDisc(K, md.T), document.createTextNode(K.short));
      th.appendChild(sp);
      tr.appendChild(th);
      const mine = bl ? md.BM : M.filter(m=> m.ch===K.ch);
      groups.forEach(([k, name, vals])=>{
        const n = vals.map(v=> mine.filter(m=> ctBucket(m, k)===v).length), mx = Math.max(0, ...n);
        const one = mx > 0 && vals.length > 1 && n.filter(x=> x===mx).length===1;
        vals.forEach((v, i)=>{
          const td = ghEl('td', (i ? '' : 'gs ')+(n[i] ? 'has' : 'z'));
          if(!n[i]){ td.textContent = '0'; tr.appendChild(td); return; }
          td.style.backgroundColor = 'color-mix(in srgb, '+K.color+' '+Math.round(8 + 40*n[i]/mx)+'%, transparent)';      // (the color alone: the group's gap stays clear)
          if(one && n[i]===mx) td.classList.add('max');
          const b = ghEl('button', 'ct-wc', String(n[i])), what = ctBucketName(k, v);
          b.type = 'button'; b.dataset.act = 'bucket'; b.dataset.ch = K.ch; b.dataset.g = k; b.dataset.v = v; b.dataset.fid = 'wc|'+K.ch+'|'+k+'|'+v;
          b.setAttribute('aria-label', K.name+', '+(k==='speed' ? what : what.toLowerCase())+': '+(n[i]===1 ? '1 move' : n[i]+' moves')+(td.classList.contains('max') ? ', the most' : '')+'. Show them');
          td.appendChild(b);
          tr.appendChild(td);
        });
      });
      bd.appendChild(tr);
    });
    T.append(hd, bd);
    const sc = ghEl('div', 'ct-scroll');
    sc.appendChild(T);
    box.appendChild(sc);
  }
  // Moments: the marked moves the chips keep, newest first (16, then 16 more a tap); drawn again only when they change
  function ctDrawMoments(){
    const box = document.getElementById('ct-mom'), md = CT.model;
    if(!md || !(md.G.length || md.BM.length)){ box.hidden = true; box.textContent = ''; CT.msig = ''; return; }
    if(CT.ps!==PIECE_SVG){ CT.ps = PIECE_SVG; CT.psN++; }          // a new piece set: the boards drawn again
    if(CT.m.ck && ckDrawMoments(box, md)) return;          // a number of the card's (ckSetMoments): its own moments
    // a letter (or one of Where's groups) with no moves left here (the Filters changed, its last mark went): back to All
    // (All: the letters' moves. The blunders are the ?? chip's: many carry a letter too. With no letters here, they're all there is)
    const pool = ()=> CT.m.ch===BL_CH ? md.BM : md.M;
    if(CT.m.ch && !pool().some(x=> x.ch===CT.m.ch)){ CT.m = { ch:'', b:null, out:'' }; CT.shown = CT_MOM_N; }
    if(!CT.m.ch && !md.M.length) CT.m = { ch:BL_CH, b:null, out:'' };
    if(CT.m.b && !pool().some(x=> x.ch===CT.m.ch && ctInB(x, CT.m.b))){ CT.m = { ch:CT.m.ch, b:null, out:CT.m.out }; CT.shown = CT_MOM_N; }
    if(CT.m.out && (!md.T || CT.m.ch===BL_CH || !md.M.some(x=> x.out===CT.m.out))){ CT.m = Object.assign({}, CT.m, { out:'' }); CT.shown = CT_MOM_N; }
    const m = CT.m, bk = m.b, L = pool().filter(x=> (!m.ch || x.ch===m.ch) && (!bk || ctInB(x, bk)) && (!m.out || x.out===m.out));
    const shown = L.slice(0, Math.max(CT_MOM_N, CT.shown));
    const msig = CT.sig+'|'+m.ch+'|'+(bk ? bk.g+':'+bk.v : '')+'|'+m.out+'|'+shown.length+'|'+CT.psN;
    if(msig===CT.msig && box.firstChild){ box.hidden = false; return; }
    const fa = document.activeElement, fid = fa && box.contains(fa) && fa.dataset ? fa.dataset.fid || '' : '';
    const chips = ghEl('div', 'ct-chips');
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Show');
    const chip = (ch, n)=>{
      const K = ctK(ch), b = ghEl('button', 'ct-chip'+(K ? '' : ' is-all')), bl = ch===BL_CH;
      b.type = 'button'; b.dataset.act = 'chip'; b.dataset.ch = ch; b.dataset.fid = 'chip|'+(ch || 'all');
      if(K) b.append(bl ? blDisc() : ctDisc(K, md.T), document.createTextNode(String(n))); else b.textContent = (md.BM.length ? 'All letters ' : 'All ')+n;
      b.setAttribute('aria-pressed', (ch ? m.ch===ch : !m.ch && !bk && !m.out) ? 'true' : 'false');
      b.setAttribute('aria-label', K ? K.name+': '+(n===1 ? '1 move' : n+' moves') : (md.BM.length ? 'All letters: ' : 'All: ')+(n===1 ? '1 move' : n+' moves'));
      chips.appendChild(b);
    };
    if(md.M.length) chip('', md.M.length);
    CLAMP_K.forEach(K=>{ const n = md.M.filter(x=> x.ch===K.ch).length; if(n) chip(K.ch, n); });
    if(md.BM.length) chip(BL_CH, md.BM.length);
    // theirs: punished / missed, on top of a letter (a second click takes it off)
    if(md.T) [['p', 'Punished'], ['m', 'Missed']].forEach(([v, t])=>{
      const n = md.M.filter(x=> x.out===v).length;
      if(!n) return;
      const b = ghEl('button', 'ct-chip is-out', t+' '+n);
      b.type = 'button'; b.dataset.act = 'out'; b.dataset.out = v; b.dataset.fid = 'chip|o'+v;
      b.setAttribute('aria-pressed', m.out===v ? 'true' : 'false');
      b.setAttribute('aria-label', t+': '+(n===1 ? '1 move' : n+' moves'));
      chips.appendChild(b);
    });
    if(bk && ctK(m.ch)){
      const t = ctK(m.ch).short+' \u00b7 '+ctBucketName(bk.g, bk.v), b = ghEl('button', 'ct-chip is-b');
      b.type = 'button'; b.dataset.act = 'unb'; b.dataset.fid = 'chip|b';
      b.appendChild(ghEl('span', '', t+' ('+L.length+')'));
      const x = ghEl('span', 'gh-rep-x', '\u00d7');
      x.setAttribute('aria-hidden', 'true');
      b.appendChild(x);
      b.setAttribute('aria-label', 'Remove: '+t);
      chips.appendChild(b);
    }
    // the same cards (a review elsewhere changed a count, or nothing here): the chips alone
    const csig = [GH_UI.site, CT.side, Math.floor(ghoBriefNow()/36e5), m.ch, bk ? bk.g+':'+bk.v : '', m.out, L.length, CT.psN, shown.map(x=> JSON.stringify([x.e.g.id, x.p, x.ch, x.note, x.out, x.ph, x.own, x.dz, x.chs, x.e.at, x.e.res, x.p <= x.e.r.can, (x.e.q || []).filter(y=> y[0]===x.p && y[1]===x.ch)])).join(';')].join('|');
    const was = CT.msig && csig===CT.csig ? box.querySelector('.ct-chips') : null;
    CT.csig = csig;
    if(was){
      CT.msig = msig;
      box.hidden = false;
      if(was.outerHTML===chips.outerHTML) return;
      was.replaceWith(chips);
      const el = fid ? Array.from(chips.querySelectorAll('[data-fid]')).find(x=> x.dataset.fid===fid) : null;
      if(el && document.activeElement!==el) try{ el.focus({ preventScroll:true }); }catch(e){}
      return;
    }
    CT.msig = msig;
    box.hidden = false;
    box.textContent = '';
    const head = ghEl('div', 'ct-mom-h'), ht = ghEl('div', ''), h = ghEl('h3', 'ct-h', 'Moments');
    h.id = 'ct-mom-h';
    ht.append(h, ghEl('p', 'ct-sub info-only', m.ch===BL_CH ? (md.T ? 'Every blunder of theirs' : 'Every blunder of yours')+(md.BM.some(x=> x.dz) ? ' (a ?? badge, yours or Larry-Duet\u2019s, or the game review\u2019s where there is none)' : ' (your ?? badge, or the game review\u2019s where you have none)')+', newest first: the position before it, the move drawn in the badge\u2019s color, its letters beside it. A card opens the review at that move.'
      : md.T ? (dzGames(md.G, 'o') ? 'Every marked slip of theirs' : 'Every slip of theirs you marked')+', newest first: the position before their move, the move drawn in its letter\u2019s color, punished or missed as you said it. A card opens the review at that move.'
      : (dzGames(md.G, 'k') ? 'Every marked move of yours' : 'Every move you marked')+', newest first: the position before it, the move drawn in its letter\u2019s color. A card opens the review at that move.'));
    head.appendChild(ht);
    head.appendChild(chips);
    box.appendChild(head);
    const grid = ghEl('div', 'ct-mgrid');
    shown.forEach(x=> grid.appendChild(ctMomCard(x)));
    box.appendChild(grid);
    if(L.length > shown.length){
      const k = Math.min(CT_MOM_N, L.length - shown.length), b = ghEl('button', 'ct-l ct-more', 'Show '+k+' more');
      b.type = 'button'; b.dataset.act = 'more'; b.dataset.fid = 'more';
      b.setAttribute('aria-label', 'Show '+k+' more of '+L.length);
      box.appendChild(b);
    }
    ctMomFill(grid);
    if(fid){
      const el = Array.from(box.querySelectorAll('[data-fid]')).find(x=> x.dataset.fid===fid);
      if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
    }
  }
  function ctMomCard(x){
    const e = x.e, g = e.g, K = ctK(x.ch), bl = x.ch===BL_CH, r = e.r, lab = ghClampLabel(x.p, r.toks[x.p-1], r.off), opp = ghOppName(ghPlayers(g, ghMe()).opp);
    const can = x.p <= r.can, b = ghEl(can ? 'button' : 'div', 'ct-m'+(can ? '' : ' is-off'));
    if(can) b.type = 'button';
    b.style.setProperty('--c', K.color);
    b.dataset.gid = String(g.id); b.dataset.ply = String(x.p); b.dataset.ck = x.ch; b.dataset.fid = 'm|'+g.id+'|'+x.p+'|'+x.ch;
    if(x.ck){ b.dataset.src = 'ck'; b.dataset.side = x.ck.side; }
    if(can) b.appendChild(ghEl('span', 'ct-mbd'));          // the board: filled as it comes on screen (ctMomFill)
    else b.append(ghEl('span', 'ph-sr', K.name+': '), ghEl('span', 'ct-moff', 'The review can\u2019t show this move'));     // past a Chess960 castle, say: no board, nothing to open
    const mv = ghEl('span', 'ct-mmv'), T = !!e.o;
    mv.append(bl ? blDisc() : ctDisc(K, T));
    if(bl) x.chs.forEach(ch=> mv.appendChild(ctDisc(CLAMP_BY[ch], T)));          // a blunder's letters, beside its badge
    if(x.chs2) x.chs2.forEach(ch=> mv.appendChild(ctDisc(CLAMP_BY[ch], T)));          // a pair's other letter (the letters on the same move)
    mv.appendChild(ghEl('span', 'ct-mlab', lab));
    if(T && !bl && !x.ck) mv.appendChild(ghEl('span', 'ct-mout is-'+(x.out || 'n'), x.out==='p' ? 'Punished' : x.out==='m' ? 'Missed' : 'Not said'));
    if(x.ph!=null) mv.appendChild(ghEl('span', 'ct-mph', CT_PHASES[x.ph]));
    b.appendChild(mv);
    const ckl = x.ck ? ckKindWord(x.ck.r.kind)+(x.ck.r.kind ? ' \u00b7 '+ckMechName(x.ch, x.ck.r.mech) : '')+(ckOutWord(x.ck) ? ' \u00b7 '+ckOutWord(x.ck) : '') : '';
    if(ckl) b.appendChild(ghEl('span', 'ck-mm', ckl));
    if(x.note) b.appendChild(ghEl('span', 'ct-mnt', '\u201c'+x.note+'\u201d'));
    const ft = ghEl('span', 'ct-mft');
    ft.append(ghEl('b', '', ctRes(e.res)), document.createTextNode(' vs '+opp+' \u00b7 '+ctDay(e.at)+(bl ? ' \u00b7 '+(x.own ? (x.dz ? 'Larry-Duet' : 'your badge') : 'game review') : '')));
    b.appendChild(ft);
    const sqs = (e.q || []).filter(y=> y[0]===x.p && y[1]===x.ch).map(y=> y[2]);          // its squares: outlined on the board (ctMomFill)
    if(can && bl) b.setAttribute('aria-label', (T ? 'Their blunder: ' : 'Blunder: ')+lab+(x.ph!=null ? ', '+CT_PHASES[x.ph].toLowerCase() : '')+'. '+(x.chs.length ? x.chs.map(ch=> CLAMP_BY[ch].name).join(', ') : 'No letter yet')+'. '
      +(x.own ? (x.dz ? 'Larry-Duet\u2019s badge. ' : 'Your badge. ') : 'The game review\u2019s. ')+ctRes(e.res)+' against '+opp+', '+ctDay(e.at)+'. Open the review at this move');
    else if(can) b.setAttribute('aria-label', (T ? 'Their slip, ' : '')+K.name+': '+lab+(sqs.length ? ' on '+sqs.join(', ') : '')+(x.ph!=null ? ', '+CT_PHASES[x.ph].toLowerCase() : '')+'. '
      +(T ? (x.out==='p' ? 'You punished it. ' : x.out==='m' ? 'You missed it. ' : '') : '')+(x.note ? 'Your note: '+x.note+'. ' : '')
      +ctRes(e.res)+' against '+opp+', '+ctDay(e.at)+'. Open the review at this move');
    if(ckl && b.getAttribute('aria-label')) b.setAttribute('aria-label', ckl+'. '+(x.chs2 ? 'With '+x.chs2.map(ch=> CLAMP_BY[ch].name).join(', ')+'. ' : '')+b.getAttribute('aria-label'));
    return b;
  }
  // a card's board: the position before the move, from your side, your move as an arrow in its letter's color, the
  // squares the mark is about (q) outlined in it
  function ctMomFill(root){
    const sq = (i)=> 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1);
    const fill = (bd)=>{
      if(bd.firstChild || !bd.isConnected) return;
      const c = bd.closest('.ct-m'), K = c ? ctK(c.dataset.ck) : null, e = c && CT.model ? (c.dataset.src==='ck' ? CK_E.get(c.dataset.side+'|'+c.dataset.gid) : (c.dataset.ck===BL_CH ? CT.model.blById : CT.model.byId).get(c.dataset.gid)) : null;
      if(!e || !K) return;
      const p = Number(c.dataset.ply), r = e.r && e.r.at ? e.r : c.dataset.ck===BL_CH ? ctReplay(e.g, blPlies(e.g)) : ctReplay(e.g), x = r.at[p], st = x && x[0], mv = x && x[1];
      if(!st || !mv) return;
      const sqs = (e.q || []).filter(y=> y[0]===p && y[1]===K.ch).map(y=> ({ s:y[2], c:K.color, o:1 }));
      try{ bd.appendChild(nbMiniBoard({ fen:pzStateToFEN(st, p - 1), flip:e.color==='black', arrows:[{ f:sq(mv.from), t:sq(mv.to), c:K.color }], squares:sqs, label:'', ply:null, line:null, extra:[] })); }catch(err){}
    };
    const list = root.querySelectorAll('.ct-mbd');
    if(!('IntersectionObserver' in window)){ list.forEach(fill); return; }
    if(!CT_IO){
      const cb = (ents)=>{ ents.forEach(en=>{ if(en.isIntersecting){ CT_IO.unobserve(en.target); fill(en.target); } }); };
      try{ CT_IO = new IntersectionObserver(cb, { root:document, rootMargin:'600px 0px' }); }catch(e){ CT_IO = new IntersectionObserver(cb, { rootMargin:'600px 0px' }); }
    }
    list.forEach(bd=>{ if(!bd.firstChild) CT_IO.observe(bd); });
  }
  // Moments for a letter (and one of the table's groups), drawn from the first again; go: scrolled to, the keyboard on its chip
  function ctSetMoments(ch, b, go, out){
    CT.m = { ch:ctK(ch) ? ch : '', b:b && ctK(ch) ? { g:String(b.g), v:String(b.v) } : null, out:out==='p' || out==='m' ? out : '' };
    CT.shown = CT_MOM_N;
    ctDrawMoments();
    if(!go) return;
    const box = document.getElementById('ct-mom');
    if(!box || box.hidden) return;
    window.scrollTo({ top:Math.max(0, window.scrollY + box.getBoundingClientRect().top - 12) });
    const el = box.querySelector(CT.m.b ? '.ct-chip.is-b' : CT.m.out && !CT.m.ch ? '.ct-chip.is-out[aria-pressed="true"]' : '.ct-chip[aria-pressed="true"]');
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  }
  // from the brief's CLAMP fact: the tab, its Moments for that letter
  function ctFromBrief(ch){
    if(ch===BL_CH && ctT()) ctSide('mine');            // the brief counts your own blunders
    ghoSetView('clamp');
    ctSetMoments(ch, null, true);
  }
  // the review at a marked move (Go to move: the position before it, then the move played, hvClampGo); back here
  // where you were, the keyboard on what opened it
  function ctOpen(e, p, ch, fid){
    CT.back = { y:window.scrollY, fid };
    ghOpenGame(e.g, { at:{ ply:p - 1 }, clamp:{ ply:p, ch } });
  }
  function ctBack(){
    const B = CT.back;
    if(!B || currentView!=='history') return;
    CT.back = null;
    const put = ()=>{
      if(currentView!=='history' || !ctOn()) return;
      window.scrollTo({ top:B.y });
      ctFocus(B.fid ? Array.from(document.querySelectorAll('#ct [data-fid]')).find(x=> x.dataset.fid===B.fid) : null);     // a column: in view in its grid too
    };
    put();
    requestAnimationFrame(put);
  }
  // the Games view narrowed by a CLAMP drill-down (a letter's games, your losses with no letters); its filters go back on return
  function ctApply(patch){
    CT.y = window.scrollY;
    CT_DRILL = Object.keys(patch).map(k=> [k, GH_FILTERS[k] || '', patch[k]]);
    GH_UI.view = 'games';
    GH_FILTERS = ghValidFilters(Object.assign({}, GH_FILTERS, patch));
    ghFiltersChanged(true);
    const bar = document.querySelector('#view-history .gh-fbar');
    if(bar){
      const top = bar.getBoundingClientRect().top;
      if(top < 0 || top > innerHeight*0.6) window.scrollTo({ top:Math.max(0, scrollY + top - 12) });
    }
    const first = ghbOn() ? document.querySelector('#ghb .ghb-card, #ghb button') : document.querySelector('#history-list .history-row');
    const chip = document.getElementById('gh-ck-chip');
    try{ (first || (chip && !chip.hidden ? chip : null) || document.getElementById('gh-count')).focus({ preventScroll:true }); }catch(e){}
  }
  // a letter's games: in the card's period too when win is set (the Date filter's days when they are fewer)
  function ctGames(ch, win){
    const md = CT.model, patch = { ck:ch };
    if(win && md) patch.date = md.lossDate;
    ctApply(patch);
  }
  // the Games view's CLAMP filter, as a chip to take it off (Openings and CLAMP don't use it)
  function ctSyncChip(on, cv){
    const chip = document.getElementById('gh-ck-chip');
    if(!chip) return;
    const v = GH_FILTERS.ck, K = CLAMP_BY[v];
    chip.hidden = !v;
    if(!v){ chip.textContent = ''; return; }
    const text = K ? 'CLAMP: '+K.name : 'No CLAMP marks';
    if(chip.dataset.v!==v){
      chip.dataset.v = v;
      chip.textContent = '';
      if(K) chip.appendChild(ctDisc(K));
      chip.appendChild(ghEl('span', 'gh-rep-l', text));
      const x = ghEl('span', 'gh-rep-x', '\u00d7');
      x.setAttribute('aria-hidden', 'true');
      chip.appendChild(x);
    }
    chip.setAttribute('aria-label', 'Remove the filter: '+text);
    chip.disabled = on || cv;
    chip.title = on ? 'Not used in the Openings view' : cv ? 'Not used in the '+(cv===true ? 'CLAMP' : cv)+' view' : 'Remove this filter';
  }
  // after a chip takes a filter off (the CLAMP and repertoire chips): the keyboard on the list's first game, else on the
  // view switch, never lost to the page
  function ctFocusList(){
    const el = (ghbOn() ? document.querySelector('#ghb .ghb-card') : document.querySelector('#history-list .history-row')) || document.querySelector('#gh-view .toggle[aria-pressed="true"]');
    if(el) try{ el.focus({ preventScroll:true }); }catch(e){}
  }
  // the keyboard on an element of the tab: a column or a cell inside a card's sideways scroll is brought into view there
  // (clear of the letters that stay at its left)
  function ctFocus(el, scroll){
    if(!el) return;
    try{ el.focus({ preventScroll:!scroll }); }catch(e){}
    const sc = el.closest('.ct-scroll');
    if(!sc) return;
    const st = sc.querySelector('.ct-glab, th.ct-wr'), lw = st ? st.getBoundingClientRect().width : 0, r = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
    if(r.left < b.left + lw) sc.scrollLeft -= b.left + lw - r.left + 4;
    else if(r.right > b.right) sc.scrollLeft += r.right - b.right + 4;
  }
  (function ctWire(){
    // the View's letters (their names shown from 521px), and Left / Right (Home, End) along a row of chips, pressing them
    const vw = document.getElementById('ct-fvw');
    CLAMP_K.forEach(K=>{
      const b = ghEl('button', 'ct-fchip is-l');
      b.type = 'button'; b.dataset.vw = K.ch;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', K.name);
      b.append(ctDisc(K), ghEl('span', 'ct-fn', K.short));
      vw.appendChild(b);
    });
    ctFltSync();
    document.getElementById('ct-flt').addEventListener('keydown', (e)=>{
      const t = e.target.closest('.ct-fchip');
      if(!t || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const L = Array.from(t.parentNode.querySelectorAll('.ct-fchip')), i = L.indexOf(t);
      const j = e.key==='ArrowRight' ? (i + 1) % L.length : e.key==='ArrowLeft' ? (i + L.length - 1) % L.length : e.key==='Home' ? 0 : e.key==='End' ? L.length - 1 : -1;
      if(j < 0) return;
      e.preventDefault();
      L[j].focus();
      L[j].click();
    });
    document.getElementById('gh-ck-chip').addEventListener('click', ()=>{ if(!ghoOn() && !ctOn()){ ghSetFilters({ ck:'' }); ctFocusList(); } });
    const sec = document.getElementById('ct');
    sec.addEventListener('keydown', (e)=>{
      if(e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target && e.target.closest ? e.target.closest('.ck-sb') : null;
      if(t && !e.shiftKey){
        const L = Array.from(t.parentNode.querySelectorAll('.ck-sb')), i = L.indexOf(t);
        const j = e.key==='ArrowRight' ? (i + 1) % L.length : e.key==='ArrowLeft' ? (i + L.length - 1) % L.length : e.key==='Home' ? 0 : e.key==='End' ? L.length - 1 : -1;
        if(j < 0) return;
        e.preventDefault();
        L[j].focus();
        if(L[j].getAttribute('aria-pressed')!=='true') L[j].click();
        return;
      }
      // Escape in a number's moments: back to the number (the card) that opened them
      if(e.key==='Escape' && CT.m.ck && e.target && e.target.closest && e.target.closest('#ct-mom')){ e.preventDefault(); e.stopPropagation(); ckClear(true); }
    });
    sec.addEventListener('click', (e)=>{
      const t = e.target.closest('button');
      if(!t || !sec.contains(t)) return;
      if(t.classList.contains('ct-sideb')){ ctSide(t.dataset.side); return; }
      if(t.classList.contains('ct-fchip')){ ctFlt(t.dataset.per!=null ? { p:t.dataset.per } : { v:t.dataset.vw }); return; }
      const md = CT.model, a = t.dataset.act;
      if(!md) return;
      if(a && a.slice(0, 2)==='ck'){ ckAct(t, a); return; }          // the card's data (ck*): its numbers, switches, pairs
      if(t.classList.contains('ct-gcol') || t.classList.contains('ct-m')){
        const x = t.dataset.src==='ck' ? CK_E.get(t.dataset.side+'|'+t.dataset.gid) : (t.dataset.ck===BL_CH ? md.blById : md.byId).get(t.dataset.gid);
        if(!x || !t.dataset.ply || t.getAttribute('aria-disabled')==='true') return;      // a game the review can't show at its marks
        ctOpen(x, Number(t.dataset.ply), t.dataset.ck, t.dataset.fid);
        return;
      }
      if(a==='mom') ctSetMoments(t.dataset.ch, null, true);
      else if(a==='vw') ctFlt({ v:t.dataset.ch });
      else if(a==='per'){ ctFlt({ p:t.dataset.per }); ctFocus(document.querySelector('#ct-fper .ct-fchip[aria-pressed="true"]')); }
      else if(a==='momp'){
        // the card's link: that side's moments of the letter (or its blunders) in the period; the Date filter's days when they are
        // fewer (Moments keep the Filters' games: no period chip then, it would name days the Date filter leaves out)
        const sd = t.dataset.side, ch = t.dataset.ch, p = CT.flt.p, cut = !!(CT.model && CT.model.D && CT.model.D.cut);
        if(sd!==CT.side) ctSide(sd);
        ctSetMoments(ch, p==='all' || cut ? null : { g:'per', v:p }, true);
      }
      else if(a==='games') ctGames(t.dataset.ch, !!t.dataset.win);
      else if(a==='todo') ctApply({ result:'loss', date:md.lossDate, ck:'none' });
      else if(a==='bucket') ctSetMoments(t.dataset.ch, { g:t.dataset.g, v:t.dataset.v }, true);
      else if(a==='nolet') ctSetMoments(BL_CH, { g:'none', v:'1' }, true);
      else if(a==='blbf') bfOpen('');
      else if(a==='chip') ctSetMoments(t.dataset.ch || '', null, false, t.dataset.ch && t.dataset.ch!==BL_CH ? CT.m.out : '');
      else if(a==='out') ctSetMoments(CT.m.ch===BL_CH ? '' : CT.m.ch, null, false, CT.m.out===t.dataset.out ? '' : t.dataset.out);
      else if(a==='momo') ctSetMoments('', null, true, t.dataset.out);
      else if(a==='unb'){ ctSetMoments(CT.m.ch, null, false, CT.m.out); ctFocus(document.querySelector('#ct-mom .ct-chip[aria-pressed="true"]')); }
      else if(a==='more'){
        // the keyboard on the first new card, scrolled to (the button has moved below them)
        const was = document.querySelectorAll('#ct-mom .ct-m').length;
        CT.shown = Math.max(CT_MOM_N, CT.shown) + CT_MOM_N;
        ctDrawMoments();
        const next = Array.from(document.querySelectorAll('#ct-mom .ct-m')).slice(was).find(c=> c.tagName==='BUTTON') || document.querySelector('#ct-mom .ct-more');
        if(next) try{ next.focus(); }catch(e2){}
      }
      else if(a==='to-games'){ ghoSetView('games'); ctFocusList(); }
      else if(a==='clear' || a==='all'){
        if(a==='clear') ghClearFilters(); else ghSetSite('all');
        ctFocus(document.querySelector('#ct-flt:not([hidden]) #ct-fvw .ct-fchip[aria-pressed="true"], #ct-empty:not([hidden]) button') || document.querySelector('#gh-view .toggle[aria-pressed="true"]'));
      }
    });
  })();
  // The brief's CLAMP number and fact (2026-11-02): your marks in the window's games, the letter in most of them (ctTop),
  // against every marked game the tab counts (all); null when none of the window's games is marked
  function ctBriefOf(W, all){
    const mk = (L)=> L.map(e=> ({ g:e.g, at:e.at, res:e.res, k:gnClampOf(String(e.g.id)) })).filter(x=> x.k.length).sort((a, b)=> b.at - a.at);
    const MW = mk(W);
    if(!MW.length) return null;
    const n = ctCount(MW);
    return { MW, n, ch:ctTop(MW, n), MA:all ? mk(all) : null };
  }
  // The brief's one line on blunders (2026-11-23): yours in your last 12 games with a review or a badge (all: the games the
  // Openings tab counts), the phase most of them are in, and the letter most of those with one carry (no tie claimed)
  function blBriefFact(all){
    const L = all.map(e=> ({ e, v:blOf(e.g) })).filter(x=> x.v.has).sort((a, b)=> b.e.at - a.e.at).slice(0, CT_LAST);
    const X = [];
    L.forEach(x=>{
      if(!x.v.mine.length) return;
      const r = ctReplay(x.e.g, blPlies(x.e.g)), k = gnClampOf(String(x.e.g.id));
      x.v.mine.forEach(y=>{ const ok = r.std && r.d && y[0] <= r.can; X.push({ g:x.e.g, p:y[0], can:y[0] <= r.can, ph:ok ? hpfPhaseOf(r.d, y[0] - 1) : -1, chs:CLAMP_K.filter(K=> k.some(z=> z[0]===y[0] && z[1]===K.ch)).map(K=> K.ch) }); });
    });
    const n = X.length;
    if(!n) return null;
    const top = (vals, f)=>{ const c = vals.map(v=> [v, X.filter(x=> f(x, v)).length]).sort((a, b)=> b[1] - a[1]); return c[0][1] && c[0][1]!==c[1][1] ? c[0] : null; };
    const P = top([0, 1, 2], (x, v)=> x.ph===v), C = top(CLAMP_K.map(K=> K.ch), (x, v)=> x.chs.indexOf(v) >= 0), w = X.filter(x=> x.chs.length).length;
    // the letters: how many of the blunders have one is said with them (most often, only from 2 on and with no tie)
    const lt = !w ? (n===1 ? ', with no letter yet' : ', none with a letter yet') : n===1 ? ', '+X[0].chs.map(ch=> CLAMP_BY[ch].short).join(', ')
      : C && C[1] > 1 ? ', most often '+CLAMP_BY[C[0]].short+' ('+C[1]+' of the '+w+' with a letter)' : ', '+w+' with a letter';
    const text = [ghoN(n, 'blunder')+' in your last '+ghoN(L.length, 'game')+' with a review or a badge (since '+ctDay(L[L.length - 1].e.at)+')'
      +(P ? ', '+(n===1 ? '' : P[1]===n ? 'all ' : P[1]+' ')+'in the '+CT_PHASES[P[0]].toLowerCase() : '')+lt+'.'];
    const go = X.find(x=> x.can), acts = [{ t:'See them in CLAMP', go:()=>{ ctFromBrief(BL_CH); } }];
    // Go to move: the newest one (the newest game's last)
    if(go){ const G = X.filter(x=> x.g===go.g && x.can), y = G[G.length - 1]; acts.unshift({ t:'Go to move', go:()=>{ ghOpenGame(y.g, { at:{ ply:y.p - 1 }, clamp:{ ply:y.p, ch:BL_CH } }); } }); }
    if(!hrRl()) acts.push({ t:'Blunder Forensics', go:()=>{ bfOpen(''); } });          // (2026-11-26) every ?? and the rates
    return { tag:'Blunders', cls:'is-bl', bg:BL_K.color, text, acts };
  }
  // "Loose pieces again: 3 of your 5 marked games this week. Your note on 9. Bg6: ..." when the letter is in 2+ of them
  function ctBriefFact(W, week){
    const cb = ctBriefOf(W, null);
    if(!cb || cb.n[cb.ch] < 2) return null;
    const K = CLAMP_BY[cb.ch];
    // its newest mark the review can show (the newest game, its last such move; not one past a Chess960 castle), and its newest note
    let go = null, nt = null;
    cb.MW.forEach(x=> x.k.slice().reverse().forEach(y=>{ if(y[1]!==cb.ch) return; if(!go && y[0] <= ctReplay(x.g).can) go = { x, p:y[0] }; if(!nt && y[2]) nt = { x, p:y[0], t:y[2] }; }));
    const text = [K.what.charAt(0).toUpperCase()+K.what.slice(1)+' again: '+cb.n[cb.ch]+(week ? ' of your '+cb.MW.length+' marked games this week.' : ' of the '+cb.MW.length+' marked games among your last '+W.length+'.')];
    if(nt){ const r = ctReplay(nt.x.g); text.push(' Your note on ', [ghClampLabel(nt.p, r.toks[nt.p-1], r.off)], ': \u201c'+nt.t+'\u201d.'); }
    const acts = [{ t:'See them in CLAMP', go:()=>{ ctFromBrief(cb.ch); } }];
    if(go) acts.unshift({ t:'Go to move', go:()=>{ ghOpenGame(go.x.g, { at:{ ply:go.p - 1 }, clamp:{ ply:go.p, ch:cb.ch } }); } });
    return { tag:'CLAMP', cls:'is-clamp', bg:K.color, text, acts };
  }
