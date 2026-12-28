  /* ---------------- chess engine bits ---------------- */

  const KNIGHT_OFFSETS=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];

  function idxRC(i){ return [Math.floor(i/8), i%8]; }
  function rcIdx(r,c){ return r*8+c; }
  function opp(color){ return color==='w'?'b':'w'; }

  function pathClear(board, fr,fc, stepR, stepC, dist){
    for(let i=1;i<dist;i++){
      const r=fr+stepR*i, c=fc+stepC*i;
      if(board[rcIdx(r,c)]) return false;
    }
    return true;
  }

  function attacksSquare(board, fromIdx, piece, toIdx){
    if(fromIdx===toIdx) return false;
    const [fr,fc]=idxRC(fromIdx), [tr,tc]=idxRC(toIdx);
    const dr=tr-fr, dc=tc-fc;
    switch(piece.type){
      case 'n': return KNIGHT_OFFSETS.some(([a,b])=>a===dr&&b===dc);
      case 'k': return Math.max(Math.abs(dr),Math.abs(dc))===1;
      case 'p': {
        const dir = piece.color==='w' ? 1 : -1;
        return dr===dir && Math.abs(dc)===1;
      }
      case 'b': {
        if(Math.abs(dr)!==Math.abs(dc) || dr===0) return false;
        return pathClear(board, fr,fc, Math.sign(dr), Math.sign(dc), Math.abs(dr));
      }
      case 'r': {
        if((dr===0)===(dc===0)) return false;
        const stepR = dr===0?0:Math.sign(dr), stepC = dc===0?0:Math.sign(dc);
        return pathClear(board, fr,fc, stepR, stepC, Math.max(Math.abs(dr),Math.abs(dc)));
      }
      case 'q': {
        const diag = Math.abs(dr)===Math.abs(dc) && dr!==0;
        const straight = (dr===0) !== (dc===0);
        if(!diag && !straight) return false;
        const stepR = dr===0?0:Math.sign(dr), stepC = dc===0?0:Math.sign(dc);
        return pathClear(board, fr,fc, stepR, stepC, Math.max(Math.abs(dr),Math.abs(dc)));
      }
    }
    return false;
  }

  function attackersOf(board, targetIdx, color){
    const res=[];
    for(let i=0;i<64;i++){
      const p=board[i];
      if(!p || p.color!==color) continue;
      if(attacksSquare(board,i,p,targetIdx)) res.push(i);
    }
    return res;
  }

  // A piece is "loose" if undefended and not currently attacked; "hanging" if
  // undefended AND attacked (a free capture sitting on the board right now).
  // The two sets are mutually exclusive by construction.
  function analyzeBoard(board){
    const loose=[], hanging=[];
    for(let i=0;i<64;i++){
      const p=board[i];
      if(!p || p.type==='k') continue;
      const defenders = attackersOf(board, i, p.color).length;
      if(defenders>0) continue;
      const attackers = attackersOf(board, i, opp(p.color)).length;
      (attackers>0 ? hanging : loose).push(i);
    }
    return {loose, hanging};
  }

  function kingsAdjacent(a,b){
    const [ar,ac]=idxRC(a), [br,bc]=idxRC(b);
    return Math.abs(ar-br)<=1 && Math.abs(ac-bc)<=1;
  }

  function randInt(n){ return Math.floor(Math.random()*n); }

  const DIFF_BANDS = {
    easy:   { min:8,  max:11, band:[1,2] },
    medium: { min:13, max:17, band:[2,4] },
    hard:   { min:19, max:24, band:[3,6] }
  };

  function pickPool(count){
    const basePool=['p','p','p','p','p','p','p','p','n','n','b','b','r','r','q'];
    const pool = basePool.slice();
    for(let i=pool.length-1;i>0;i--){
      const j=randInt(i+1);
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    return pool.slice(0, Math.min(count, pool.length));
  }

  function placeRandomPieces(board, color, count){
    const types = pickPool(count);
    // A side only ever has one light-squared and one dark-squared bishop
    // (bishops can't change square colour) — cap each side to one bishop
    // per square parity so we never deal a pair that couldn't exist.
    const bishopParities = new Set();
    for(const type of types){
      let placed=false, tries=0;
      while(!placed && tries<200){
        tries++;
        const r = randInt(8), c = randInt(8);
        if(type==='p' && (r===0 || r===7)) continue;
        const idx = rcIdx(r,c);
        if(board[idx]) continue;
        const parity = (r+c)%2;
        if(type==='b' && bishopParities.has(parity)) continue;
        board[idx] = {type, color};
        if(type==='b') bishopParities.add(parity);
        placed = true;
      }
    }
  }

  function tryGenerate(cfg){
    const board = new Array(64).fill(null);
    let wk, bk, guard=0;
    do{
      wk = rcIdx(randInt(3), randInt(8));
      bk = rcIdx(5+randInt(3), randInt(8));
      guard++;
    } while(kingsAdjacent(wk,bk) && guard<200);
    board[wk] = {type:'k', color:'w'};
    board[bk] = {type:'k', color:'b'};

    const total = cfg.min + randInt(cfg.max - cfg.min + 1);
    const perSide = Math.round(total/2);
    placeRandomPieces(board, 'w', perSide);
    placeRandomPieces(board, 'b', perSide);
    return board;
  }

  function findKing(board, color){
    for(let i=0;i<64;i++){
      const p=board[i];
      if(p && p.type==='k' && p.color===color) return i;
    }
    return -1;
  }

  // Only the opponent's pieces are ever targets: whoever is on move is
  // hunting for what the other side has left hanging, not scanning both
  // armies at once.
  function generatePosition(difficulty, opponentColor){
    const cfg = DIFF_BANDS[difficulty];
    const moverColor = opp(opponentColor);
    const targetMid = (cfg.band[0]+cfg.band[1])/2;
    let bandMatch=null, best=null;
    for(let attempt=0; attempt<60; attempt++){
      const board = tryGenerate(cfg);
      // A position where the side NOT on move is sitting in check is
      // impossible — they couldn't have left themselves that way. Discard it.
      const oppKingIdx = findKing(board, opponentColor);
      if(oppKingIdx>=0 && attackersOf(board, oppKingIdx, moverColor).length>0) continue;

      const full = analyzeBoard(board);
      const loose = full.loose.filter(idx => board[idx].color===opponentColor);
      const hanging = full.hanging.filter(idx => board[idx].color===opponentColor);
      const analysis = {loose, hanging};
      const total = loose.length + hanging.length;
      if(total>=cfg.band[0] && total<=cfg.band[1]){
        if(!bandMatch) bandMatch = {board, analysis};
        if(loose.length>0 && hanging.length>0) return {board, analysis};
      }
      const dist = Math.abs(total-targetMid);
      if(!best || dist<best.dist) best={board, analysis, dist};
    }
    if(bandMatch) return bandMatch;
    if(best) return {board:best.board, analysis:best.analysis};
    // Extremely unlikely fallback: 60 attempts all landed on an illegal
    // opponent-in-check board. Take whatever the next attempt produces.
    const board = tryGenerate(cfg);
    const full = analyzeBoard(board);
    return {
      board,
      analysis: {
        loose: full.loose.filter(idx => board[idx].color===opponentColor),
        hanging: full.hanging.filter(idx => board[idx].color===opponentColor)
      }
    };
  }

