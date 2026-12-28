  // ---- How do my games end? (6.8): every ending kind (Lichess draws split by replaying them), the phase games end in ----
  var GA_ENDO = ['mate', 'resign', 'time', 'left'];
  // [won by, lost by, "of your losses were ...", the aria words for a loss, for a win]
  var GA_ENDK = { mate:['checkmate', 'checkmated', 'checkmates', 'by being checkmated', 'by checkmate'], resign:['resignation', 'resigned', 'resignations', 'by resigning', 'when they resigned'],
    time:['on time', 'on time', 'on time', 'on time', 'on time'], left:['they left', 'left the game', 'games you left', 'by leaving the game', 'when they left'] };
  var GA_DRAWK = [['agree', 'agreement'], ['rep', 'repetition'], ['stale', 'stalemate'], ['insuf', 'insufficient material'], ['tvi', 'time vs insufficient material'], ['fifty', '50-move rule'], ['left', 'they left']];
  var GA_PHW = ['the opening', 'the middlegame', 'the endgame'];
  function gaEndPatch(res, k){ return k==='left' ? { result:res, ga:'how:left' } : { result:res, end:k, ga:'all' }; }
  function gaModelEnd(md){
    const z = ()=> ({ mate:0, resign:0, time:0, left:0 }), K = md.end = { L:z(), Wn:z(), D:{ agree:0, rep:0, stale:0, insuf:0, tvi:0, fifty:0, left:0 }, O:{ cheat:0, other:0 }, nL:0, nWin:0, nD:0 };
    // the window's facts first: a Lichess draw's kind is read with them (never replayed here, in the redraw's task)
    K.wait = md.unread > 0;
    if(K.wait){ K.ph = { ready:false, read:0, T:[gaT(), gaT(), gaT()] }; md.say['ga-end'] = { t:'', kind:'wait', bold:false }; return; }
    md.W.forEach(e=>{
      const k = gaHow(e.g);
      if(e.res==='loss') K.nL++; else if(e.res==='win') K.nWin++; else K.nD++;
      if(k==='cheat' || k==='other'){ K.O[k]++; return; }
      const box = e.res==='loss' ? K.L : e.res==='win' ? K.Wn : K.D;
      if(k in box) box[k]++;
    });
    // the phase each game ended in (Chess Arcade's phases: once the endgames pass has the game)
    const T = [gaT(), gaT(), gaT()];
    let read = 0;
    md.W.forEach(e=>{
      const x = EG.get(e.g.id);
      if(!x || !(x.n >= 0) || !x.all) return;
      read++;
      gaAdd(T[hpfPhaseOf({ mid:x.m, end:x.s, N:x.n }, x.n)], e.res);
    });
    K.ph = { ready:egReady(), read, T };
    // the number: the biggest share of your losses (how they end, not a pick from noisy groups)
    K.top = null;
    if(K.nL >= GHO_MIN){
      const k = GA_ENDO.slice().sort((a, b)=> K.L[b] - K.L[a] || GA_ENDO.indexOf(a) - GA_ENDO.indexOf(b))[0];
      if(K.L[k]) K.top = { k, n:K.L[k], pct:Math.round(100*K.L[k]/K.nL) };
    }
    // E1: the phase whose games score furthest from the rest (k 2.5)
    const C = [];
    if(K.ph.ready) T.forEach((t, i)=>{
      if(!t.n) return;
      const rest = gaSum(T.filter((y, j)=> j!==i)), x = gaTestScore(t, rest, 0, 2.5);
      if(x.pass && !md.partial) C.push({ t:'You score '+Math.round(gaSc(t)*100)+'% in games that end in '+GA_PHW[i]+', '+Math.round(gaSc(rest)*100)+'% in the rest.', z:x.z, n:x.n, pick:true, kind:'test', bold:true, o:i });
    });
    C.sort((a, b)=> b.z - a.z || b.n - a.n || a.o - b.o);
    let fb = '';
    if(md.W.length && !K.nL) fb = 'No losses in these '+ghoN(md.W.length, 'game')+'.';
    else if(K.nL){
      const bits = GA_ENDO.filter(k=> K.L[k]).sort((a, b)=> K.L[b] - K.L[a] || GA_ENDO.indexOf(a) - GA_ENDO.indexOf(b)).map(k=> K.L[k]+' '+GA_ENDK[k][1]);
      const oth = K.nL - GA_ENDO.reduce((s, k)=> s + K.L[k], 0);
      if(oth) bits.push(oth+' other');
      fb = (K.nL===1 ? 'Your 1 loss: ' : 'Your '+K.nL+' losses: ')+bits.join(', ')+'.';
    }
    md.say['ga-end'] = C[0] || { t:fb, kind:'fact', bold:false };
  }
  // a donut of how games ended (a color for each kind, small gaps between the parts; 0 degrees at the top, clockwise in the key's
  // order): its parts open their games by mouse or touch (the key beside it holds the same games as buttons, for the keys). A part too
  // small to see keeps a hairline (its key line is there all the same)
  function gaDonut(parts, fid){
    const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), R = 49, r = 31, GAP = 1.6;
    sv.setAttribute('viewBox', '-50 -50 100 100'); sv.setAttribute('aria-hidden', 'true'); sv.setAttribute('focusable', 'false');
    const live = parts.filter(p=> p[1] > 0), tot = live.reduce((t, p)=> t + p[1], 0), pt = (a, q)=> (q*Math.sin(a)).toFixed(3)+' '+(-q*Math.cos(a)).toFixed(3);
    let at = 0;
    parts.forEach(([k, v, patch], i)=>{
      if(!v) return;
      const sw = 2*Math.PI*v/tot, mid = at + sw/2, ho = Math.max(sw/2 - GAP/2/R, 0.3/R), hi = Math.max(sw/2 - GAP/2/r, 0.3/r);
      at += sw;
      const d = live.length===1 ? 'M'+pt(0, R)+'A'+R+' '+R+' 0 1 1 '+pt(Math.PI, R)+'A'+R+' '+R+' 0 1 1 '+pt(0, R)+'ZM'+pt(0, r)+'A'+r+' '+r+' 0 1 0 '+pt(Math.PI, r)+'A'+r+' '+r+' 0 1 0 '+pt(0, r)+'Z'
        : 'M'+pt(mid - ho, R)+'A'+R+' '+R+' 0 '+(2*ho > Math.PI ? 1 : 0)+' 1 '+pt(mid + ho, R)+'L'+pt(mid + hi, r)+'A'+r+' '+r+' 0 '+(2*hi > Math.PI ? 1 : 0)+' 0 '+pt(mid - hi, r)+'Z';
      const e = document.createElementNS(NS, 'path');
      e.setAttribute('d', d); e.setAttribute('fill-rule', 'evenodd'); e.setAttribute('class', 'ga-dnsl ga-k'+i); e.setAttribute('tabindex', '-1');
      e.dataset.k = k; e.dataset.n = String(v); e.dataset.q = JSON.stringify(patch); e.dataset.fid = fid+'|'+k;
      sv.appendChild(e);
    });
    const go = (s)=>{ let p = null; try{ p = JSON.parse(s.dataset.q); }catch(err){ p = null; } if(p && typeof p==='object') gaApply(p, s.dataset.fid || ''); };
    sv.addEventListener('click', (e)=>{ const s = e.target.closest('.ga-dnsl'); if(s) go(s); });
    sv.addEventListener('keydown', (e)=>{ const s = e.target.closest('.ga-dnsl'); if(!s || (e.key!=='Enter' && e.key!==' ')) return; e.preventDefault(); go(s); });
    return sv;
  }
  // a part and its key line lit together: the pointer over either, or the keyboard's focus on either (no motion loop: one step)
  function gaDnWire(w){
    const kOf = (t)=>{ const e = t && t.closest ? t.closest('[data-k]') : null; return e && w.contains(e) ? e.dataset.k : ''; };
    const hot = (k)=>{ w.classList.toggle('is-hot', !!k); w.querySelectorAll('[data-k]').forEach(e=> e.classList.toggle('is-hot', !!k && e.dataset.k===k)); };
    const rest = ()=> hot(w.contains(document.activeElement) ? kOf(document.activeElement) : '');
    w.addEventListener('pointerover', (e)=>{ const k = kOf(e.target); if(k) hot(k); else rest(); });
    w.addEventListener('pointerleave', rest);
    w.addEventListener('focusin', (e)=> hot(kOf(e.target)));
    w.addEventListener('focusout', (e)=>{ if(!w.contains(e.relatedTarget)) hot(''); });
  }
  function gaDrawEnd(md, frag){
    const K = md.end, c = gaCard('ga-end', 'How do my games end?', ''), top = ghEl('div', 'ga-num'), wds = 'in '+gaWinWords(md.v);
    c.appendChild(top);
    if(K.wait){ gaReading(c, frag, gaRead(md, md.W.length - md.unread)); return; }
    if(K.top){
      const k = K.top.k;
      gaBigNum(top, K.top.pct+'%', gaEndPatch('loss', k), 'end|big', gaOpenLab(K.top.n, 'you lost '+GA_ENDK[k][3], wds), K.top.n, K.top.pct);
      top.appendChild(ghEl('span', 'ct-what', 'of your losses were '+GA_ENDK[k][2]));
      top.appendChild(ghEl('span', 'ct-vs', K.top.n+' of '+K.nL+' losses'));
    }
    gaSay(c, md.say['ga-end']);
    const x = gaX(c);
    if(!md.W.length){ frag.appendChild(c); return; }
    // lost by / won by: a donut each, the total in the middle, its key beside it (each line a button: its games), in the same order
    const dns = ghEl('div', 'ga-dns');
    [['loss', K.L, 'Lost by', 1, 'is-l', ['loss', 'losses']], ['win', K.Wn, 'Won by', 0, 'is-w', ['win', 'wins']]].forEach(([res, box, head, wi, cls, wd])=>{
      const ks = GA_ENDO.filter(k=> box[k]);
      if(!ks.length) return;
      const n = ks.reduce((t, k)=> t + box[k], 0), r = ghEl('div', 'ga-endr'), w = ghEl('div', 'ga-dnw '+cls), dn = ghEl('div', 'ga-dn'), mid = ghEl('div', 'ga-dnc');
      r.dataset.res = res;
      r.appendChild(ghEl('span', 'ga-endh', head));
      w.setAttribute('role', 'group');
      w.setAttribute('aria-label', head+': '+ks.map(k=> box[k]+' '+GA_ENDK[k][wi]).join(', '));
      dn.appendChild(gaDonut(GA_ENDO.map(k=> [k, box[k], gaEndPatch(res, k)]), 'end|'+res+'|bar'));
      mid.appendChild(ghEl('span', 'ga-dnn', n.toLocaleString('en-US')));
      mid.appendChild(ghEl('span', 'ga-dnt', wd[n===1 ? 0 : 1]));
      dn.appendChild(mid);
      w.appendChild(dn);
      const p = ghEl('div', 'ga-endc');
      ks.forEach(k=>{
        const b = gaGo('', gaEndPatch(res, k), 'end|'+res+'|'+k, gaOpenLab(box[k], res==='loss' ? 'you lost '+GA_ENDK[k][3] : 'you won '+GA_ENDK[k][4], wds)), q = ghEl('span', 'ga-dnq');
        b.textContent = '';
        b.appendChild(ghEl('span', 'ga-sw ga-k'+GA_ENDO.indexOf(k)));
        b.appendChild(ghEl('span', 'ga-dnl', GA_ENDK[k][wi]));
        q.appendChild(ghEl('span', 'ga-dnv', box[k].toLocaleString('en-US')));
        q.appendChild(ghEl('span', 'ga-dnp', ' \u00b7 '+Math.round(100*box[k]/n)+'%'));
        b.appendChild(q);
        b.dataset.n = String(box[k]); b.dataset.k = k;
        p.appendChild(b);
      });
      w.appendChild(p);
      gaDnWire(w);
      r.appendChild(w);
      dns.appendChild(r);
    });
    if(dns.firstChild) x.appendChild(dns);
    // drawn by: one line of counts, kinds with none left out
    const dk = GA_DRAWK.filter(([k])=> K.D[k]);
    if(dk.length){
      const p = ghEl('p', 'ga-ln ga-endd');
      p.appendChild(ghEl('span', 'ga-endh', 'Drawn by '));
      dk.forEach(([k, w], i)=>{
        if(i) p.appendChild(document.createTextNode(' \u00b7 '));
        p.appendChild(document.createTextNode(w+' '));
        const b = gaGo(K.D[k], { result:'draw', ga:'how:'+k }, 'end|draw|'+k, gaOpenLab(K.D[k], k==='left' ? 'drawn when they left' : 'drawn by '+w, wds));
        b.dataset.n = String(K.D[k]); b.dataset.k = k;
        p.appendChild(b);
      });
      x.appendChild(p);
    }
    // other: cheat detected (Lichess's own label; the result as Lichess recorded it), anything else
    if(K.O.cheat || K.O.other){
      const p = ghEl('p', 'ga-ln ga-endo');
      p.appendChild(ghEl('span', 'ga-endh', 'Other: '));
      [['cheat', 'cheat detected'], ['other', 'other endings']].filter(([k])=> K.O[k]).forEach(([k, w], i)=>{
        if(i) p.appendChild(document.createTextNode(' \u00b7 '));
        p.appendChild(document.createTextNode(w+' '));
        const b = gaGo(K.O[k], { ga:'how:'+k }, 'end|o|'+k, gaOpenLab(K.O[k], k==='cheat' ? 'Lichess marked cheat detected' : 'with other endings', wds));
        b.dataset.n = String(K.O[k]); b.dataset.k = k;
        p.appendChild(b);
      });
      x.appendChild(p);
    }
    // ended in: the phase of the last position (after the endgames pass)
    if(!K.ph.ready) x.appendChild(ghEl('p', 'ga-ln ga-soft ga-phr', gaPhRead(md)));
    else if(K.ph.read){
      const box = ghEl('div', 'ga-rows4 ga-endph');
      box.appendChild(ghEl('p', 'ct-k', 'Ended in'));
      ['Opening', 'Middlegame', 'Endgame'].forEach((w, i)=>{
        const t = K.ph.T[i];
        if(!t.n) return;
        box.appendChild(gaTRow({ key:'ome'[i], label:w, t, patch:{ ga:'ph:'+'ome'[i] }, fid:'end|ph|'+'ome'[i], what:'that ended in '+GA_PHW[i]+' '+wds, extra:Math.round(100*t.n/K.ph.read)+'% of games' }));
      });
      x.appendChild(box);
    }
    const lk = ghEl('p', 'ga-ln');
    lk.appendChild(document.createTextNode('Endgames you reach, by kind: '));
    const b = gaBtn('ct-l', 'Where your games end up \u2192', 'ends', 'end|ends');
    b.setAttribute('aria-label', 'Where your games end up: open the Openings tab');
    lk.appendChild(b);
    x.appendChild(lk);
    gaSrc(x, 'Lichess draws: when Lichess gives no reason, replaying the game finds the 50-move rule, a repetition or insufficient material; the rest are agreements.'+(K.D.tvi ? ' Time vs insufficient material: time ran out, but the other side couldn\u2019t mate.' : '')+' Ended in: phases as in the game review.');
    frag.appendChild(c);
  }

