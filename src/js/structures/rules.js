  /* PS_RULES and its matcher: made by embed_rules.py from the rules file and the reference matcher. Don't edit by hand. */
  var PS_RULES = { "version":"r1-v2-final-2026-11-23g", "perGame":{"minPawns":4,"bridge":2,"minPlies":8,"standPly":16}, "rules":[
    {"id":"benko","card":31,"name":"Benko","aka":[],"akaM":[],"rank":10,"mirror":false,"sym":false,"forms":[{"W":"d5","noW":"c","B":"c5 d6","noB":"a b"}],"roles":{"a":{"label":"the extra pawn"},"b":{"label":"the open queenside files"}}},
    {"id":"nimzo-indian","card":32,"name":"Nimzo-Indian","aka":[],"akaM":[],"rank":20,"mirror":false,"sym":false,"forms":[{"W":"c3 c4","noW":"b","W1":["d4 d5","e2 e3 e4"]}],"roles":{"a":{"label":"the doubled c-pawns"},"b":{"label":"the pressure on [c4]"}}},
    {"id":"stonewall","card":13,"name":"Stonewall","aka":[],"akaM":[],"rank":30,"mirror":true,"sym":false,"forms":[{"W":"d4","B":"d5 e6 f5","B1":["c6 c7"],"noW":"e5"}],"roles":{"a":{"label":"the [e5] outpost"},"b":{"label":"the wall"}},"by":40},
    {"id":"hedgehog","card":22,"name":"Hedgehog","aka":[],"akaM":[],"rank":40,"mirror":true,"sym":false,"forms":[{"W":"c4","noW":"d","B":"a6 b6 d6 e6","noB":"c"}],"roles":{"a":{"label":"the bind"},"b":{"label":"the hedgehog"}}},
    {"id":"rossolimo","card":23,"name":"Rossolimo","aka":[],"akaM":[],"rank":45,"mirror":true,"sym":false,"forms":[{"tag":"dxc6","W":"e4","noW":"d4","B":"c5 c6","noB":"d"},{"tag":"bxc6","W":"e4","noW":"d4","B":"c5 c6","noB":"b"}],"roles":{"a":{"label":"the healthy pawns"},"b":{"label":"the doubled c-pawns"}}},
    {"id":"botvinnik","card":20,"name":"Botvinnik","aka":[],"akaM":[],"rank":50,"mirror":true,"sym":false,"forms":[{"W":"c4 d3 e4 g3","noB":"d4 d5"}],"roles":{"a":{"label":"the Botvinnik triangle"},"b":{"label":"the [d4] outpost"}}},
    {"id":"closed-sicilian","card":24,"name":"Closed Sicilian","aka":[],"akaM":[],"rank":60,"mirror":true,"sym":false,"forms":[{"W":"d3 e4 g3","noW":"c4","B":"c5 d6","noB":"d5"}],"roles":{"a":{"label":"the kingside pawn storm"},"b":{"label":"the queenside expansion"}}},
    {"id":"maroczy-bind","card":19,"name":"Maroczy Bind","aka":[],"akaM":[],"rank":70,"mirror":true,"sym":false,"forms":[{"W":"c4 e4","noW":"d","B1":["d6 d7"],"noB":"c d5 e5"}],"roles":{"a":{"label":"the bind"},"b":{"label":"the half-open c-file"}}},
    {"id":"sveshnikov","card":21,"name":"Sveshnikov","aka":[],"akaM":[],"rank":80,"mirror":true,"sym":false,"forms":[{"tag":"hole","W":"e4","noW":"d","B":"d6 e5","noB":"c"},{"tag":"exd5","W":"d5","noW":"e","B":"d6 e5","noB":"c"}],"roles":{"a":{"label":"the [d5] outpost"},"b":{"label":"the [d6]-[e5] pawns"}}},
    {"id":"scheveningen","card":17,"name":"Scheveningen","aka":[],"akaM":[],"rank":90,"mirror":true,"sym":false,"forms":[{"W":"e4","noW":"d c4","B":"d6 e6","noB":"c"}],"roles":{"a":{"label":"the space advantage"},"b":{"label":"the small center"}}},
    {"id":"dragon","card":18,"name":"Dragon","aka":[],"akaM":[],"rank":100,"mirror":true,"sym":false,"forms":[{"W":"e4","noW":"d c4","B":"g6 e7","B1":["d6 d7"],"noB":"c"}],"roles":{"a":{"label":"the space advantage"},"b":{"label":"the Dragon bishop"}}},
    {"id":"closed-spanish","card":26,"name":"Closed Spanish","aka":[],"akaM":[],"rank":110,"mirror":true,"sym":false,"forms":[{"W":"d4 e4","B":"d6 e5 b5"}],"roles":{"a":{"label":"the [d4]-[e4] center"},"b":{"label":"the [e5] strongpoint"}}},
    {"id":"pirc-modern","card":29,"name":"Pirc-Modern","aka":[],"akaM":[],"rank":120,"mirror":true,"sym":false,"forms":[{"W":"d4 e4","noW":"c4","B":"d6 g6","B1":["e7 e5"],"noB":"c5 d5"}],"roles":{"a":{"label":"the [d4]-[e4] center"},"b":{"label":"the fianchetto"}}},
    {"id":"kings-indian","card":33,"name":"King's Indian","aka":[],"akaM":[],"rank":130,"mirror":true,"sym":false,"forms":[{"W":"d5 e4","B":"d6 e5"}],"roles":{"a":{"label":"the queenside space"},"b":{"label":"the kingside attack"}}},
    {"id":"benoni","card":30,"name":"Benoni","aka":[],"akaM":[],"rank":140,"mirror":true,"sym":false,"forms":[{"W":"d5","noW":"c","B":"c5 d6","noB":"e"}],"roles":{"a":{"label":"the central majority"},"b":{"label":"the queenside majority"}}},
    {"id":"advance-chain","card":1,"name":"Advance structure","aka":["Caro-Kann Advance","French Advance"],"akaM":[],"rank":150,"mirror":true,"sym":false,"forms":[{"W":"d4 e5","B":"d5 e6"}],"roles":{"a":{"label":"the [e5] wedge"},"b":{"label":"the [d5]-[e6] chain"}}},
    {"id":"advance-e5","card":35,"name":"Advance without the d-pawn","aka":["Botvinnik-Carls","London after dxe5","French Advance after dxc5","French Steinitz","Lone e5 pawn"],"akaM":[],"rank":152,"mirror":true,"sym":false,"forms":[{"tag":"c5","W":"c5 e5","noW":"d","B":"d5 e6","also":"Caro-Kann Botvinnik-Carls with the c5 pawn kept"},{"tag":"dxe5","W":"e5","W1":["e2 e3"],"noW":"d c5","B":"d5 e6","also":"London or Jobava London after dxe5"},{"tag":"e5","W":"e5","noW":"d c5","B":"d5 e6","also":"Advance with the d- and c-pawns traded"}],"roles":{"a":{"label":"the advanced [e5] pawn"},"b":{"label":"the [d5]-[e6] chain"}}},
    {"id":"exchange-spanish","card":27,"name":"Exchange Spanish","aka":[],"akaM":[],"rank":170,"mirror":true,"sym":false,"forms":[{"W":"e4","B":"c7","B1":["c6 c5"],"noB":"d"}],"roles":{"a":{"label":"the kingside majority"},"b":{"label":"the doubled c-pawns"}}},
    {"id":"scotch","card":25,"name":"Scotch","aka":[],"akaM":[],"rank":180,"mirror":true,"sym":false,"forms":[{"W":"e4","noW":"d c4","B":"d6","B1":["c7 c6"],"noB":"e"}],"roles":{"a":{"label":"the space advantage"},"b":{"label":"the half-open e-file"}}},
    {"id":"petroff","card":28,"name":"Petroff","aka":["French Exchange"],"akaM":[],"rank":190,"mirror":false,"sym":true,"forms":[{"W":"d4","noW":"e","W1":["c2 c3 c4"],"B":"d5","noB":"e","B1":["c7 c6"]}],"roles":{"a":{"label":"the extra tempo"},"b":{"label":"the symmetry"}}},
    {"id":"panov","card":5,"name":"Panov","aka":[],"akaM":[],"rank":200,"mirror":true,"sym":false,"forms":[{"tag":"c4","W":"c4 d4","noW":"e","B":"d5","B1":["e6 e7"],"noB":"c"},{"tag":"c5","W":"c5 d4","noW":"e","B":"d5","B1":["e6 e7"],"noB":"c"}],"roles":{"a":{"label":"the advanced c-pawn"},"b":{"label":"the [d5] strongpoint"}}},
    {"id":"hanging-pawns","card":7,"name":"Hanging pawns","aka":[],"akaM":[],"rank":210,"mirror":true,"sym":false,"forms":[{"tag":"c4","W":"c4 d4","noW":"b e","noB":"c d"},{"tag":"c3","W":"c3 d4","noW":"b e","noB":"c d"}],"roles":{"a":{"label":"the hanging pawns"},"b":{"label":"the pressure on them"}}},
    {"id":"isolated-d-pawn","card":6,"name":"Isolated d-pawn","aka":["IQP","isolani"],"akaM":[],"rank":220,"mirror":true,"sym":false,"forms":[{"W":"d4","noW":"c e","noB":"d","cnt":[["W","d",1,1]]}],"roles":{"a":{"label":"the isolated pawn"},"b":{"label":"the blockade"}}},
    {"id":"englund","card":39,"name":"Doubled e-pawns (Englund)","aka":["Jobava London ...e5 gambit","Englund Gambit","Englund structure","Extra e-pawn after ...e5","Albin Countergambit","Blackmar-Diemer Gambit"],"akaM":["Blackmar-Diemer Gambit"],"rank":225,"mirror":true,"sym":false,"forms":[{"W":"e5","W1":["e2 e3"],"noW":"d","noB":"e"}],"roles":{"a":{"label":"the doubled e-pawns"},"b":{"label":"the open lines"}},"by":24},
    {"id":"semi-tarrasch","card":15,"name":"Semi-Tarrasch","aka":[],"akaM":[],"rank":230,"mirror":true,"sym":false,"forms":[{"W":"d4 e4","noW":"c","B":"e6","noB":"c d"}],"roles":{"a":{"label":"the [d4]-[e4] center"},"b":{"label":"the queenside majority"}}},
    {"id":"carlsbad","card":2,"name":"Carlsbad","aka":["Caro-Kann Exchange","QGD Exchange"],"akaM":["Caro-Kann Exchange"],"rank":240,"mirror":true,"sym":false,"forms":[{"W":"d4","W1":["e2 e3"],"noW":"c","B":"d5","B1":["c6 c7"],"noB":"e"}],"roles":{"a":{"label":"the minority attack"},"b":{"label":"the [c6]-[d5] chain"}}},
    {"id":"exchange-d3","card":38,"name":"Caro-Kann Exchange without d4","aka":["Two Knights Exchange","Exchange with d3","Exchange with the d-pawn held back"],"akaM":[],"rank":245,"mirror":true,"sym":false,"forms":[{"W1":["d2 d3"],"noW":"e","B":"d5","B1":["e6 e7"],"noB":"c","cnt":[["W","d",1,1]]}],"roles":{"a":{"label":"the held-back d-pawn"},"b":{"label":"the [d5] center"}},"by":40},
    {"id":"exchange-slav","card":12,"name":"Exchange Slav","aka":[],"akaM":[],"rank":260,"mirror":false,"sym":true,"forms":[{"W":"d4","W1":["e2 e3"],"noW":"c","B":"d5","B1":["e6 e7"],"noB":"c","cnt":[["W","d",1,1],["B","d",1,1]]}],"roles":{"a":{"label":"the extra tempo"},"b":{"label":"the symmetry"}}},
    {"id":"open-catalan","card":16,"name":"Open Catalan","aka":[],"akaM":[],"rank":270,"mirror":false,"sym":false,"forms":[{"W":"d4 g3","W1":["e2 e3"],"noW":"c","B":"e6","noB":"d"}],"roles":{"a":{"label":"the Catalan bishop"},"b":{"label":"the c-pawn break"}}},
    {"id":"slav-formation","card":11,"name":"Slav formation","aka":[],"akaM":[],"rank":280,"mirror":true,"sym":false,"forms":[{"W":"d4","W1":["e2 e3 e4"],"noW":"c","B":"c6 e6","noB":"d"}],"roles":{"a":{"label":"the center pawns"},"b":{"label":"the [c6]-[e6] formation"}}},
    {"id":"caro-kann-classical","card":3,"name":"Caro-Kann Classical","aka":["Caro-Kann formation","c3 Scandinavian","French Rubinstein"],"akaM":[],"rank":290,"mirror":true,"sym":false,"forms":[{"tag":"c2","W":"d4 c2","noW":"e","B":"e6","B1":["c6 c7"],"noB":"d","cnt":[["W","d",1,1],["B","e",1,1]]},{"tag":"c3","W":"d4 c3","noW":"e","B":"e6","B1":["c6 c7"],"noB":"d","cnt":[["W","d",1,1],["B","e",1,1]]}],"roles":{"a":{"label":"the [d4] center"},"b":{"label":"the solid [e6] setup"}}},
    {"id":"tartakower","card":37,"name":"Caro-Kann Tartakower","aka":["Tartakower Variation","Korchnoi Variation","Caro-Kann with ...exf6"],"akaM":[],"rank":295,"mirror":true,"sym":false,"forms":[{"W":"d4","W1":["c2 c3 c4"],"noW":"e","B":"c6","noB":"d e","cnt":[["B","f",2,8]]}],"roles":{"a":{"label":"the queenside majority"},"b":{"label":"the doubled f-pawns"}}},
    {"id":"c4-scandinavian","card":4,"name":"c4 Scandinavian","aka":["Caro-Kann formation with c4"],"akaM":[],"rank":300,"mirror":true,"sym":false,"forms":[{"W":"d4 c4","noW":"e","B":"c6 e6","noB":"d"}],"roles":{"a":{"label":"the [c4]-[d4] center"},"b":{"label":"the [c6]-[e6] formation"}}},
    {"id":"slav-triangle","card":10,"name":"Slav triangle","aka":["Semi-Slav"],"akaM":[],"rank":310,"mirror":false,"sym":false,"forms":[{"W":"c4 d4","B":"c6 d5 e6"}],"roles":{"a":{"label":"the [c4]-[d4] center"},"b":{"label":"the triangle"}}},
    {"id":"london-system","card":9,"name":"London","aka":[],"akaM":[],"rank":320,"mirror":false,"sym":false,"forms":[{"W":"c3 d4 e3","noW":"f4","B":"d5","cnt":[["W","b",1,8]]}],"roles":{"a":{"label":"the London pyramid"},"b":{"label":"the [d5] center"}},"by":40},
    {"id":"jobava-london","card":8,"name":"Jobava London","aka":[],"akaM":[],"rank":330,"mirror":false,"sym":false,"forms":[{"tag":"e3","W":"c2 d4 e3","noW":"f4","B":"d5"},{"tag":"e2","W":"c2 d4 e2","noW":"f4 g3","B":"d5","lead":1}],"roles":{"a":{"label":"the Jobava setup"},"b":{"label":"the [d5] center"}},"by":40},
    {"id":"advance-d4","card":36,"name":"d4 against the d5-e6 chain","aka":["Caro-Kann Exchange after ...bxc6","London after exf4","Advance without the e-pawn","French after the f-pawn break"],"akaM":[],"rank":335,"mirror":false,"sym":false,"forms":[{"tag":"bxc6","W":"d4","noW":"e","B":"c6 d5 e6","noB":"b","also":"Caro-Kann Exchange after ...bxc6"},{"tag":"f","W":"d4","noW":"e","B":"c6 d5 e6","noB":"f7","also":"Advance after the f-pawn break"},{"tag":"f","W":"d4","noW":"e","B":"d5 e6","noB":"c f7","cnt":[["W","a b c d e f g h",5,8],["B","a b c d e f g h",5,8]],"also":"French after the f-pawn break"},{"tag":"exf4","W":"d4 f4","noW":"e","B":"d5 e6","B1":["c6 c7"],"cnt":[["W","f",2,2]],"also":"London after exf4"},{"tag":"c6","W":"d4","noW":"e","B":"c6 d5 e6","also":"the e-pawn gone another way"}],"roles":{"a":{"label":"the half-open e-file"},"b":{"label":"the [d5]-[e6] chain"}}},
    {"id":"queens-indian","card":34,"name":"Queen's Indian","aka":[],"akaM":[],"rank":340,"mirror":true,"sym":false,"forms":[{"W":"c4 d4","noW":"e4","B":"b6 e6 c7","noB":"d5"}],"roles":{"a":{"label":"the [c4]-[d4] center"},"b":{"label":"the queenside fianchetto"}}},
    {"id":"majorities","card":14,"name":"Queenside majority vs kingside majority","aka":["Competing majorities"],"akaM":[],"rank":900,"mirror":true,"sym":false,"forms":[{"noW":"d","noB":"d","diff":[["a b c",1,1],["e f g h",-1,-1]],"cnt":[["W","a b c d e f g h",5,8],["B","a b c d e f g h",5,8]]}],"roles":{"a":{"label":"the queenside majority"},"b":{"label":"the kingside majority"}},"by":40},
    {"id":"open-center","card":40,"name":"Open center","aka":["Open d-file and e-file","No center pawns"],"akaM":[],"rank":950,"mirror":true,"sym":true,"forms":[{"tag":"e","W1":["e2 e3"],"noW":"d","noB":"d e","cnt":[["W","e",1,1],["W","a b c d e f g h",5,8],["B","a b c d e f g h",5,8]]},{"tag":"open","noW":"d e","noB":"d e","cnt":[["W","a b c d e f g h",5,8],["B","a b c d e f g h",5,8]]}],"roles":{"a":{"label":"the open center"},"b":{"label":"the open center"}},"by":40}
  ] };
  var PS_FILES = 'abcdefgh';
  var PS_C = null;                                  // the compiled rules: { minPawns, bridge, minPlies, standPly, by, rules }

  function psPop(x){ x = x - ((x >>> 1) & 0x55555555); x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24; }
  // "d4 e5", or a file by its letter ("c" = no matter which rank) -> [lo, hi]
  function psMask(s){
    let lo = 0, hi = 0;
    String(s || '').split(/\s+/).forEach(t=>{
      if(!t) return;
      const f = PS_FILES.indexOf(t.charAt(0));
      for(let r = 0; r < 8; r++){
        if(t.length > 1 && r !== Number(t.charAt(1)) - 1) continue;
        const i = r * 8 + f;
        if(i < 32) lo |= 1 << i; else hi |= 1 << (i - 32);
      }
    });
    return [lo | 0, hi | 0];
  }
  // a mask seen from the other side of the board (rank 1 <-> rank 8)
  function psSwap(x){ return (((x & 0xFF) << 24) | ((x & 0xFF00) << 8) | ((x >>> 8) & 0xFF00) | (x >>> 24)) | 0; }
  function psFlip(m){ return [psSwap(m[1]), psSwap(m[0])]; }
  // one form of a rule, ready to test; mir = the same form with the colors reversed
  function psForm(f, mir){
    const c = { W:psMask(f.W), B:psMask(f.B), noW:psMask(f.noW), noB:psMask(f.noB), W1:(f.W1 || []).map(psMask), B1:(f.B1 || []).map(psMask),
      cnt:(f.cnt || []).map(x=> [x[0], psMask(x[1]), x[2], x[3]]), diff:(f.diff || []).map(x=> [psMask(x[0]), x[1], x[2]]), f:f.tag || '', lead:f.lead ? 1 : 0 };
    if(!mir) return c;
    return { W:psFlip(c.B), B:psFlip(c.W), noW:psFlip(c.noB), noB:psFlip(c.noW), W1:c.B1.map(psFlip), B1:c.W1.map(psFlip),
      cnt:c.cnt.map(x=> [x[0]==='W' ? 'B' : 'W', psFlip(x[1]), x[2], x[3]]), diff:c.diff.map(x=> [psFlip(x[0]), -x[2], -x[1]]), f:c.f, lead:c.lead };
  }
  function psTest(c, wl, wh, bl, bh){
    if((wl & c.W[0])!==c.W[0] || (wh & c.W[1])!==c.W[1] || (bl & c.B[0])!==c.B[0] || (bh & c.B[1])!==c.B[1]) return false;
    if((wl & c.noW[0]) || (wh & c.noW[1]) || (bl & c.noB[0]) || (bh & c.noB[1])) return false;
    for(const g of c.W1) if(!((wl & g[0]) || (wh & g[1]))) return false;
    for(const g of c.B1) if(!((bl & g[0]) || (bh & g[1]))) return false;
    for(const x of c.cnt){
      const n = x[0]==='W' ? psPop(wl & x[1][0]) + psPop(wh & x[1][1]) : psPop(bl & x[1][0]) + psPop(bh & x[1][1]);
      if(n < x[2] || n > x[3]) return false;
    }
    for(const x of c.diff){
      const n = psPop(wl & x[0][0]) + psPop(wh & x[0][1]) - psPop(bl & x[0][0]) - psPop(bh & x[0][1]);
      if(n < x[1] || n > x[2]) return false;
    }
    return true;
  }
  // the rules file -> the compiled rules (kept in PS_C): tried by rank, the unmirrored forms of a rule first
  function psCompile(doc){
    const g = doc.perGame || {}, by = Object.create(null);
    doc.rules.forEach(r=>{ if(r.by!=null) by[r.id] = r.by; });
    PS_C = { minPawns:g.minPawns || 4, bridge:g.bridge==null ? 2 : g.bridge, minPlies:g.minPlies || 8, standPly:g.standPly==null ? 16 : g.standPly, by,
      rules:doc.rules.slice().sort((a, b)=> a.rank - b.rank).map(r=> ({ id:r.id,
        forms:r.forms.map(f=> [0, psForm(f, false)]).concat(r.mirror ? r.forms.map(f=> [1, psForm(f, true)]) : []) })) };
    return PS_C;
  }
  // the first rule and form that fit one pawn skeleton: [rule, [m, form]] or null. skip = { id:1, ... }: rules not to try
  function psFindAt(wl, wh, bl, bh, skip){
    const C = PS_C;
    if(!C || psPop(wl) + psPop(wh) < C.minPawns || psPop(bl) + psPop(bh) < C.minPawns) return null;
    for(const r of C.rules){
      if(skip && skip[r.id]) continue;
      for(const x of r.forms) if(psTest(x[1], wl, wh, bl, bh)) return [r, x];
    }
    return null;
  }
  // the structure of one pawn skeleton: { id, m (1 = colors reversed: role a is Black), f (the form) } or null
  function psMatchAt(wl, wh, bl, bh, skip){
    const h = psFindAt(wl, wh, bl, bh, skip);
    return h ? { id:h[0].id, m:h[1][0], f:h[1][1].f } : null;
  }
  function psMatch(pw){ return psMatchAt(pw[0] | 0, pw[1] | 0, pw[2] | 0, pw[3] | 0); }
  // a game's structures. pwList = ghpIndex(g).pw ([[ply, wl, wh, bl, bh], ...]: each new pawn skeleton), plies = the
  // game's last ply. O (the ply the middlegame starts) is not used by the rule and may be left out:
  // psGameStretches(pwList, plies) and psGameStretches(pwList, O, plies) give the same answer.
  // -> [{ id, m, f, a (first ply), z (last ply), n (plies in all), p (the ply a link opens) }], in the order they stood; [] = no name
  function psGameStretches(pwList, O, plies){
    const C = PS_C, out = [], segs = [];
    if(plies===undefined) plies = O;
    if(!C || !pwList || !pwList.length) return out;
    for(let i = 0; i < pwList.length; i++){
      const p = pwList[i], a = p[0], z = (i + 1 < pwList.length ? pwList[i + 1][0] : plies + 1) - 1;
      if(z >= a) segs.push([a, z, p[1] | 0, p[2] | 0, p[3] | 0, p[4] | 0]);
    }
    const skip = segs.map(()=> null);
    let runs;
    for(;;){
      // 1. label each pawn change; one run per stretch of the same structure with the same colors
      runs = [];
      for(let i = 0; i < segs.length; i++){
        const s = segs[i], a = s[0], z = s[1], h = psFindAt(s[2], s[3], s[4], s[5], skip[i]);
        const key = h ? h[0].id + (h[1][0] ? '/m' : '') : '', last = runs[runs.length - 1];
        if(last && last.key===key){ last.z = z; last.i1 = i; if(h) last.fs.push([h[1][1].f, z - a + 1, a, h[1][1].lead]); }
        else runs.push({ key, id:h ? h[0].id : '', m:h ? h[1][0] : 0, a, z, i0:i, i1:i, fs:h ? [[h[1][1].f, z - a + 1, a, h[1][1].lead]] : [] });
      }
      // 2. join: a gap of 2 plies or fewer inside one structure is ignored (a capture and the recapture)
      for(let i = 0; i < runs.length; i++){
        const r = runs[i];
        if(!r.key) continue;
        for(;;){
          let j = i + 1, gap = 0;
          while(j < runs.length && runs[j].key!==r.key && gap + runs[j].z - runs[j].a + 1 <= C.bridge){ gap += runs[j].z - runs[j].a + 1; j++; }
          if(j >= runs.length || runs[j].key!==r.key || j===i + 1) break;
          r.z = runs[j].z; r.i1 = runs[j].i1; r.fs = r.fs.concat(runs[j].fs); runs.splice(i + 1, j - i);
        }
      }
      // 2b. a rule with "by": a stretch of it that starts later is read again without that rule (then all over)
      let late = false;
      for(const r of runs){
        if(!r.key || C.by[r.id]===undefined || r.a <= C.by[r.id]) continue;
        late = true;
        for(let k = r.i0; k <= r.i1; k++){ const o = Object.assign(Object.create(null), skip[k]); o[r.id] = 1; skip[k] = o; }
      }
      if(!late) break;
    }
    // 3. a stretch counts with minPlies plies in all when it still stands at ply standPly or later; f = the form that
    //    stood longest; p = the first ply that is not a lead-in form (a when there is none)
    for(const r of runs){
      if(!r.key) continue;
      const n = r.z - r.a + 1;
      if(n < C.minPlies || r.z < C.standPly) continue;
      const tot = {};
      let best = null, p = -1;
      r.fs.forEach(x=>{ tot[x[0]] = (tot[x[0]] || 0) + x[1]; if(p < 0 && !x[3]) p = x[2]; });
      r.fs.forEach(x=>{ if(best===null || tot[x[0]] > tot[best]) best = x[0]; });
      out.push({ id:r.id, m:r.m, f:best, a:r.a, z:r.z, n, p:p < 0 ? r.a : p });
    }
    return out;
  }
  /* end of PS_RULES and its matcher */
