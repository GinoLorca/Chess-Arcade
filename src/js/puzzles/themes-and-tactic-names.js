  /* ================= PUZZLES =================
     Real Lichess puzzles, filtered by theme, solved on this app's own board.
     Needs a personal API token (Settings -> Lichess Puzzles) with puzzle:read
     and puzzle:write -- write is needed because Lichess only serves a new
     puzzle once the previous one's result is reported (see pzReportResult).
     The token lives only in this browser's localStorage and is never
     written into the shipped file.

     The move engine below reuses this app's own attack-detection primitives
     (opp, idxRC, rcIdx, attackersOf, findKing, KNIGHT_OFFSETS) rather than
     duplicating them, and was validated standalone against Stockfish perft
     (17/17 positions) and against live Lichess puzzle data (13/13 puzzles,
     including full solution replay to checkmate) before being ported here. */

  const PZ_BISHOP_DIRS=[[1,1],[1,-1],[-1,1],[-1,-1]];
  const PZ_ROOK_DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
  const PZ_KING_DIRS=[...PZ_BISHOP_DIRS,...PZ_ROOK_DIRS];
  function pzOnBoard(r,c){ return r>=0&&r<8&&c>=0&&c<8; }
  function pzAlgToIdx(s){ return rcIdx(Number(s[1])-1, s.charCodeAt(0)-97); }

  function pzStartPosition(){
    const board=new Array(64).fill(null);
    const back=['r','n','b','q','k','b','n','r'];
    for(let c=0;c<8;c++){
      board[rcIdx(0,c)]={type:back[c],color:'w'};
      board[rcIdx(1,c)]={type:'p',color:'w'};
      board[rcIdx(6,c)]={type:'p',color:'b'};
      board[rcIdx(7,c)]={type:back[c],color:'b'};
    }
    return { board, turn:'w', castling:{wK:true,wQ:true,bK:true,bQ:true}, epSquare:null };
  }
  function pzCloneState(s){
    return { board:s.board.slice(), turn:s.turn, castling:Object.assign({},s.castling), epSquare:s.epSquare };
  }

  function pzPseudoMovesFor(state, from){
    const {board}=state;
    const p=board[from];
    if(!p) return [];
    const [fr,fc]=idxRC(from);
    const out=[];
    const push=(to,extra)=>out.push(Object.assign({from,to,piece:p.type,captured:board[to]?board[to].type:null},extra));

    if(p.type==='n'){
      for(const [dr,dc] of KNIGHT_OFFSETS){
        const r=fr+dr,c=fc+dc; if(!pzOnBoard(r,c)) continue;
        const t=rcIdx(r,c), occ=board[t];
        if(!occ || occ.color!==p.color) push(t);
      }
    } else if(p.type==='b' || p.type==='r' || p.type==='q'){
      const dirs = p.type==='b'?PZ_BISHOP_DIRS : p.type==='r'?PZ_ROOK_DIRS : PZ_KING_DIRS;
      for(const [dr,dc] of dirs){
        let r=fr+dr,c=fc+dc;
        while(pzOnBoard(r,c)){
          const t=rcIdx(r,c), occ=board[t];
          if(!occ){ push(t); }
          else { if(occ.color!==p.color) push(t); break; }
          r+=dr; c+=dc;
        }
      }
    } else if(p.type==='k'){
      for(const [dr,dc] of PZ_KING_DIRS){
        const r=fr+dr,c=fc+dc; if(!pzOnBoard(r,c)) continue;
        const t=rcIdx(r,c), occ=board[t];
        if(!occ || occ.color!==p.color) push(t);
      }
      const rights=state.castling, back=p.color==='w'?0:7, home=rcIdx(back,4);
      if(from===home && attackersOf(board,home,opp(p.color)).length===0){
        if((p.color==='w'?rights.wK:rights.bK)){
          const f=rcIdx(back,5), g=rcIdx(back,6), h=rcIdx(back,7);
          if(!board[f] && !board[g] && board[h] && board[h].type==='r' && board[h].color===p.color
             && attackersOf(board,f,opp(p.color)).length===0 && attackersOf(board,g,opp(p.color)).length===0){
            push(g,{isCastle:'K'});
          }
        }
        if((p.color==='w'?rights.wQ:rights.bQ)){
          const d=rcIdx(back,3), cSq=rcIdx(back,2), b=rcIdx(back,1), a=rcIdx(back,0);
          if(!board[d] && !board[cSq] && !board[b] && board[a] && board[a].type==='r' && board[a].color===p.color
             && attackersOf(board,d,opp(p.color)).length===0 && attackersOf(board,cSq,opp(p.color)).length===0){
            push(cSq,{isCastle:'Q'});
          }
        }
      }
    } else if(p.type==='p'){
      const dir=p.color==='w'?1:-1, startRank=p.color==='w'?1:6, promoRank=p.color==='w'?7:0;
      const one=rcIdx(fr+dir,fc);
      if(pzOnBoard(fr+dir,fc) && !board[one]){
        if(fr+dir===promoRank) for(const pr of ['q','r','b','n']) push(one,{promotion:pr});
        else push(one);
        if(fr===startRank){
          const two=rcIdx(fr+2*dir,fc);
          if(!board[two]) push(two,{doubleStep:true});
        }
      }
      for(const dc of [-1,1]){
        const r=fr+dir,c=fc+dc; if(!pzOnBoard(r,c)) continue;
        const t=rcIdx(r,c), occ=board[t];
        if(occ && occ.color!==p.color){
          if(r===promoRank) for(const pr of ['q','r','b','n']) push(t,{promotion:pr});
          else push(t);
        } else if(!occ && state.epSquare===t){
          push(t,{isEP:true});
        }
      }
    }
    return out;
  }

  function pzApplyMoveRaw(state, move){
    const s=pzCloneState(state);
    const {board}=s;
    const mover=board[move.from];
    const color=mover.color;
    if(move.isEP){
      const [tr,tc]=idxRC(move.to);
      board[rcIdx(tr-(color==='w'?1:-1),tc)]=null;
    }
    board[move.from]=null;
    board[move.to] = move.promotion ? {type:move.promotion,color} : mover;
    if(move.isCastle){
      const back=color==='w'?0:7;
      if(move.isCastle==='K'){ board[rcIdx(back,7)]=null; board[rcIdx(back,5)]={type:'r',color}; }
      else { board[rcIdx(back,0)]=null; board[rcIdx(back,3)]={type:'r',color}; }
    }
    if(mover.type==='k'){ if(color==='w'){ s.castling.wK=false; s.castling.wQ=false; } else { s.castling.bK=false; s.castling.bQ=false; } }
    const revokeIfRook=(sq)=>{
      if(sq===rcIdx(0,0)) s.castling.wQ=false;
      if(sq===rcIdx(0,7)) s.castling.wK=false;
      if(sq===rcIdx(7,0)) s.castling.bQ=false;
      if(sq===rcIdx(7,7)) s.castling.bK=false;
    };
    revokeIfRook(move.from); revokeIfRook(move.to);
    s.epSquare = move.doubleStep ? rcIdx((idxRC(move.from)[0]+idxRC(move.to)[0])/2, idxRC(move.from)[1]) : null;
    s.turn = opp(color);
    return s;
  }

  function pzIsInCheck(state, color){
    const k = findKing(state.board, color);
    return k>=0 && attackersOf(state.board, k, opp(color)).length>0;
  }

  function pzLegalMovesFrom(state, from){
    const p=state.board[from];
    if(!p || p.color!==state.turn) return [];
    return pzPseudoMovesFor(state, from).filter(m=>{
      const next=pzApplyMoveRaw(state, m);
      return !pzIsInCheck(next, p.color);
    });
  }
  function pzAllLegalMoves(state){
    const out=[];
    for(let i=0;i<64;i++){
      const p=state.board[i];
      if(p && p.color===state.turn) out.push(...pzLegalMovesFrom(state,i));
    }
    return out;
  }

  function pzApplySAN(state, san){
    let s = san.replace(/[+#!?]+$/,'').trim();
    if(s==='O-O' || s==='0-0'){
      const m = pzAllLegalMoves(state).find(m=>m.isCastle==='K');
      if(!m) throw new Error('no legal kingside castle for SAN '+san);
      return { next: pzApplyMoveRaw(state,m), move:m };
    }
    if(s==='O-O-O' || s==='0-0-0'){
      const m = pzAllLegalMoves(state).find(m=>m.isCastle==='Q');
      if(!m) throw new Error('no legal queenside castle for SAN '+san);
      return { next: pzApplyMoveRaw(state,m), move:m };
    }
    let promotion=null;
    const promoMatch = s.match(/=?([QRBN])$/);
    if(promoMatch){ promotion = promoMatch[1].toLowerCase(); s = s.slice(0, s.length-promoMatch[0].length); }
    let pieceType='p';
    if(/^[KQRBN]/.test(s)){ pieceType = s[0].toLowerCase(); s = s.slice(1); }
    s = s.replace('x','');
    const destStr = s.slice(-2);
    const dest = pzAlgToIdx(destStr);
    const disambig = s.slice(0, s.length-2);
    let fileHint=null, rankHint=null;
    for(const ch of disambig){
      if(ch>='a'&&ch<='h') fileHint = ch.charCodeAt(0)-97;
      else if(ch>='1'&&ch<='8') rankHint = Number(ch)-1;
    }
    const candidates = pzAllLegalMoves(state).filter(m=>{
      if(m.to!==dest) return false;
      if(m.piece!==pieceType) return false;
      if(promotion && m.promotion!==promotion) return false;
      if(!promotion && m.promotion) return false;
      const [fr,fc]=idxRC(m.from);
      if(fileHint!=null && fc!==fileHint) return false;
      if(rankHint!=null && fr!==rankHint) return false;
      return true;
    });
    if(candidates.length!==1){
      throw new Error('SAN "'+san+'" resolved to '+candidates.length+' candidate moves (expected 1)');
    }
    return { next: pzApplyMoveRaw(state, candidates[0]), move: candidates[0] };
  }

  function pzReplayPGN(sanTokens){
    let state = pzStartPosition();
    for(const tok of sanTokens) state = pzApplySAN(state, tok).next;
    return state;
  }

  // Same replay as pzReplayPGN, but also keeps every intermediate position
  // (plyStates[0] is the start position, plyStates[N] is the position
  // after ply N) and every move object along the way -- needed for the
  // move-list browser (jump straight to any prior position without
  // re-replaying) and for the reveal animation, which needs the actual
  // from/to squares of the puzzle's setup-defining move, not just its SAN
  // text.
  function pzReplayPGNWithStates(sanTokens){
    let state = pzStartPosition();
    const plyStates = [state];
    const moves = [];
    for(const tok of sanTokens){
      const { next, move } = pzApplySAN(state, tok);
      moves.push(move);
      state = next;
      plyStates.push(state);
    }
    return { state, plyStates, moves };
  }

  function pzApplyUCI(state, uci){
    const from = pzAlgToIdx(uci.slice(0,2));
    const to = pzAlgToIdx(uci.slice(2,4));
    const promotion = uci.length>4 ? uci[4].toLowerCase() : null;
    const m = pzAllLegalMoves(state).find(m=> m.from===from && m.to===to && (m.promotion||null)===(promotion||null));
    if(!m) throw new Error('UCI move "'+uci+'" is not legal in this position');
    return { next: pzApplyMoveRaw(state, m), move: m };
  }

  // For the Online move list: reconstruct algebraic notation from a move
  // object and the position it was played from/into. Matches against
  // pzAllLegalMoves for disambiguation rather than hand-rolling it, same
  // principle as pzApplySAN's own parsing in the other direction.
  function pzMoveToSAN(stateBefore, move, stateAfter){
    if(move.isCastle){
      // with its + or # like any other move (2026-12-25: castling that gave check was written bare)
      const c = move.isCastle==='K' ? 'O-O' : 'O-O-O';
      return stateAfter && pzIsInCheck(stateAfter, stateAfter.turn) ? c+(pzAllLegalMoves(stateAfter).length ? '+' : '#') : c;
    }
    const capture = !!move.captured || !!move.isEP;
    const dest = idxToAlg(move.to);
    let san;
    if(move.piece==='p'){
      san = (capture ? 'abcdefgh'[idxRC(move.from)[1]]+'x' : '') + dest + (move.promotion ? '='+move.promotion.toUpperCase() : '');
    } else {
      const others = pzAllLegalMoves(stateBefore).filter(m=> m.piece===move.piece && m.to===move.to && m.from!==move.from);
      let disambig = '';
      if(others.length){
        const [fr,fc] = idxRC(move.from);
        const sameFile = others.some(m=>idxRC(m.from)[1]===fc);
        const sameRank = others.some(m=>idxRC(m.from)[0]===fr);
        disambig = !sameFile ? 'abcdefgh'[fc] : (!sameRank ? String(fr+1) : idxToAlg(move.from));
      }
      san = move.piece.toUpperCase() + disambig + (capture?'x':'') + dest;
    }
    if(stateAfter && pzIsInCheck(stateAfter, stateAfter.turn)){
      san += pzAllLegalMoves(stateAfter).length===0 ? '#' : '+';
    }
    return san;
  }

  const PUZZLE_THEMES = [
    {v:'mix',l:'Healthy mix',d:'A mix of everything. You don\'t know what to expect, so be ready for anything! Just like in real games.',i:'&#9678;'},
    {v:'advancedPawn',l:'Advanced pawn',d:'One of your pawns is deep into the opponent position, maybe threatening to promote.',i:'&#9817;'},
    {v:'advantage',l:'Advantage',d:'Seize your chance to get a decisive advantage.',i:'&#9651;'},
    {v:'anastasiaMate',l:'Anastasia\'s mate',d:'A knight and rook or queen team up to trap the opposing king between the side of the board and a friendly piece.',i:'&#9822;'},
    {v:'arabianMate',l:'Arabian mate',d:'A knight and a rook team up to trap the opposing king on a corner of the board.',i:'&#9822;'},
    {v:'attackingF2F7',l:'Attacking f2 or f7',d:'An attack focusing on the f2 or f7 pawn, such as in the fried liver opening.',i:'&#9823;'},
    {v:'attraction',l:'Attraction',d:'An exchange or sacrifice encouraging or forcing an opponent piece to a square that allows a follow-up tactic.',i:'&#10022;'},
    {v:'backRankMate',l:'Back rank mate',d:'Checkmate the king on the home rank, when it is trapped there by its own pieces.',i:'&#9820;'},
    {v:'balestraMate',l:'Balestra mate',d:'A bishop delivers the checkmate, while a queen blocks the remaining escape squares.',i:'&#9821;'},
    {v:'bishopEndgame',l:'Bishop endgame',d:'An endgame with only bishops and pawns.',i:'&#9821;'},
    {v:'blindSwineMate',l:'Blind Swine mate',d:'Two rooks team up to mate the king in an area of 2 by 2 squares.',i:'&#9820;'},
    {v:'bodenMate',l:'Boden\'s mate',d:'Two attacking bishops on criss-crossing diagonals deliver mate to a king obstructed by friendly pieces.',i:'&#9821;'},
    {v:'capturingDefender',l:'Capture the defender',d:'Removing a piece that is critical to defense of another piece, allowing the now undefended piece to be captured on a following move.',i:'&#9671;'},
    {v:'castling',l:'Castling',d:'Bring the king to safety, and deploy the rook for attack.',i:'&#9818;'},
    {v:'mate',l:'Checkmate',d:'Win the game with style.',i:'&#9819;'},
    {v:'clearance',l:'Clearance',d:'A move, often with tempo, that clears a square, file or diagonal for a follow-up tactical idea.',i:'&#8596;'},
    {v:'collinearMove',l:'Collinear move',d:'Two opposing pieces face each other, and one slides along the line of attack without capturing the enemy piece.',i:'&#8596;'},
    {v:'cornerMate',l:'Corner mate',d:'Confine the king to the corner using a rook or queen and a knight to engage the checkmate.',i:'&#9633;'},
    {v:'crushing',l:'Crushing',d:'Spot the opponent blunder to obtain a crushing advantage.',i:'&#9651;'},
    {v:'defensiveMove',l:'Defensive move',d:'A precise move or sequence of moves that is needed to avoid losing material or another advantage.',i:'&#9633;'},
    {v:'deflection',l:'Deflection',d:'A move that distracts an opposing piece from another duty it performs, such as guarding a key square. Sometimes also called "overloading".',i:'&#8596;'},
    {v:'discoveredAttack',l:'Discovered attack',d:'Moving a piece that previously blocked an attack by another long range piece, such as a knight out of the way of a rook.',i:'&#10022;'},
    {v:'discoveredCheck',l:'Discovered check',d:'Move a piece to reveal a check from a hidden attacking piece which often leads to a decisive advantage.',i:'&#10022;'},
    {v:'doubleBishopMate',l:'Double bishop mate',d:'Two attacking bishops on adjacent diagonals deliver mate to a king obstructed by friendly pieces.',i:'&#9821;'},
    {v:'doubleCheck',l:'Double check',d:'Checking with two pieces at once, as a result of a discovered attack where both the moving piece and the unveiled piece attack the opponent\'s king.',i:'&#8224;'},
    {v:'dovetailMate',l:'Dovetail mate',d:'A queen delivers mate to an adjacent king, whose only two escape squares are obstructed by friendly pieces.',i:'&#9819;'},
    {v:'enPassant',l:'En passant',d:'A tactic involving the en passant rule, where a pawn can capture an opponent pawn that has bypassed it using its initial two-square move.',i:'&#9817;'},
    {v:'endgame',l:'Endgame',d:'A tactic during the last phase of the game.',i:'&#9679;'},
    {v:'epauletteMate',l:'Epaulette mate',d:'Two adjacent escape squares for a checked king are occupied by other pieces.',i:'&#9818;'},
    {v:'equality',l:'Equality',d:'Come back from a losing position, and secure a draw or a balanced position.',i:'&#9671;'},
    {v:'exposedKing',l:'Exposed king',d:'A tactic involving a king with few defenders around it, often leading to checkmate.',i:'&#9818;'},
    {v:'fork',l:'Fork',d:'A move where the moved piece attacks two opponent pieces at once.',i:'&#9822;'},
    {v:'hangingPiece',l:'Hanging piece',d:'A tactic involving an opponent piece being undefended or insufficiently defended and free to capture.',i:'&#9633;'},
    {v:'hookMate',l:'Hook mate',d:'Checkmate with a rook, knight, and pawn along with one enemy pawn to limit the enemy king\'s escape.',i:'&#9820;'},
    {v:'interference',l:'Interference',d:'Moving a piece between two opponent pieces to leave one or both opponent pieces undefended, such as a knight on a defended square between two rooks.',i:'&#8597;'},
    {v:'intermezzo',l:'Intermezzo',d:'Instead of playing the expected move, first interpose another move posing an immediate threat that the opponent must answer. Also known as "Zwischenzug" or "In between".',i:'&#10022;'},
    {v:'killBoxMate',l:'Kill box mate',d:'A rook is next to the enemy king and supported by a queen that also blocks the king\'s escape squares. The rook and the queen catch the enemy king in a 3 by 3 "kill box".',i:'&#9820;'},
    {v:'kingsideAttack',l:'Kingside attack',d:'An attack of the opponent\'s king, after they castled on the king side.',i:'&#9818;'},
    {v:'knightEndgame',l:'Knight endgame',d:'An endgame with only knights and pawns.',i:'&#9822;'},
    {v:'long',l:'Long puzzle',d:'Three moves to win.',i:'&#9651;'},
    {v:'master',l:'Master games',d:'Puzzles from games played by titled players.',i:'&#9734;'},
    {v:'masterVsMaster',l:'Master vs Master games',d:'Puzzles from games between two titled players.',i:'&#9733;'},
    {v:'mateIn1',l:'Mate in 1',d:'Deliver checkmate in one move.',i:'&#9819;'},
    {v:'mateIn2',l:'Mate in 2',d:'Deliver checkmate in two moves.',i:'&#9819;'},
    {v:'mateIn3',l:'Mate in 3',d:'Deliver checkmate in three moves.',i:'&#9819;'},
    {v:'mateIn4',l:'Mate in 4',d:'Deliver checkmate in four moves.',i:'&#9819;'},
    {v:'mateIn5',l:'Mate in 5 or more',d:'Figure out a long mating sequence.',i:'&#9819;'},
    {v:'middlegame',l:'Middlegame',d:'A tactic during the second phase of the game.',i:'&#9670;'},
    {v:'morphysMate',l:'Morphy\'s mate',d:'Use the bishop to check the king, while your rook helps to confine it.',i:'&#9821;'},
    {v:'oneMove',l:'One-move puzzle',d:'A puzzle that is only one move long.',i:'&#9675;'},
    {v:'opening',l:'Opening',d:'A tactic during the first phase of the game.',i:'&#9651;'},
    {v:'operaMate',l:'Opera mate',d:'Check the king with a rook and use a bishop to defend the rook.',i:'&#9820;'},
    {v:'pawnEndgame',l:'Pawn endgame',d:'An endgame with only pawns.',i:'&#9823;'},
    {v:'pillsburysMate',l:'Pillsbury\'s mate',d:'The rook delivers checkmate, while the bishop helps to confine it.',i:'&#9820;'},
    {v:'pin',l:'Pin',d:'A tactic involving pins, where a piece is unable to move without revealing an attack on a higher value piece.',i:'&#167;'},
    {v:'promotion',l:'Promotion',d:'Promote one of your pawns to a queen or minor piece.',i:'&#9813;'},
    {v:'queenRookEndgame',l:'Queen and Rook',d:'An endgame with only queens, rooks, and pawns.',i:'&#9819;'},
    {v:'queenEndgame',l:'Queen endgame',d:'An endgame with only queens and pawns.',i:'&#9819;'},
    {v:'queensideAttack',l:'Queenside attack',d:'An attack of the opponent\'s king, after they castled on the queen side.',i:'&#9819;'},
    {v:'quietMove',l:'Quiet move',d:'A move that does not check, capture, or create an immediate threat to capture. Instead, it prepares a hidden and unavoidable threat for a later move.',i:'&#182;'},
    {v:'rookEndgame',l:'Rook endgame',d:'An endgame with only rooks and pawns.',i:'&#9820;'},
    {v:'sacrifice',l:'Sacrifice',d:'A tactic involving giving up material in the short-term, to gain an advantage again after a forced sequence of moves.',i:'&#9671;'},
    {v:'short',l:'Short puzzle',d:'Two moves to win.',i:'&#9651;'},
    {v:'skewer',l:'Skewer',d:'A motif involving a high value piece being attacked, moving out the way, and allowing a lower value piece behind it to be captured or attacked, the inverse of a pin.',i:'&#167;'},
    {v:'smotheredMate',l:'Smothered mate',d:'A checkmate delivered by a knight in which the mated king is unable to move because it is surrounded by its own pieces.',i:'&#9822;'},
    {v:'superGM',l:'Super GM games',d:'Puzzles from games played by the best players in the world.',i:'&#9733;'},
    {v:'swallowstailMate',l:'Swallow\'s tail mate',d:'A checkmate pattern that visually resembles the appearance of a swallow\'s tail, similar to a V shape.',i:'&#9819;'},
    {v:'trappedPiece',l:'Trapped piece',d:'A piece is unable to escape capture as it has limited moves.',i:'&#9632;'},
    {v:'triangleMate',l:'Triangle mate',d:'The queen and rook, one square away from the enemy king, are on the same rank or file, separated by one square, forming a triangle.',i:'&#9819;'},
    {v:'underPromotion',l:'Underpromotion',d:'Promotion to a knight, bishop, or rook.',i:'&#9816;'},
    {v:'veryLong',l:'Very long puzzle',d:'Four moves or more to win.',i:'&#9651;'},
    {v:'vukovicMate',l:'Vukovi\u0107 mate',d:'A rook and knight team up to mate the king. The rook delivers mate while supported by a third piece, and the knight is used to block the king\'s escape squares.',i:'&#9820;'},
    {v:'xRayAttack',l:'X-Ray attack',d:'A piece attacks or defends a square, through an enemy piece.',i:'&#8596;'},
    {v:'zugzwang',l:'Zugzwang',d:'The player is limited in the moves they can make, and all moves worsen their position.',i:'&#9881;&#xFE0E;'},
  ];
  function pzThemeLabel(key){
    const t = PUZZLE_THEMES.find(t=>t.v===key);
    return t ? t.l : key;
  }

  /* ---- Tactics (2026-11-03): the user's 31 tactic icons and their names. A tactic is one of these 31, stored under its
     Lichess puzzle theme key (PUZZLE_THEMES), so a name reads the same here, in Puzzles and on Lichess, and every one has
     a Practice link (#puzzle?theme=<key>&start=1). The picker's order before you have marks of your own follows
     Lichess's puzzle counts per theme, then the mates, then the situations. ---- */
  const TAC_KEYS = ['fork', 'sacrifice', 'pin', 'defensiveMove', 'discoveredAttack', 'deflection', 'quietMove', 'hangingPiece', 'attraction', 'skewer',
    'discoveredCheck', 'clearance', 'intermezzo', 'trappedPiece', 'zugzwang', 'capturingDefender', 'doubleCheck', 'interference', 'collinearMove',
    'mate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'mateIn5', 'anastasiaMate', 'kingsideAttack', 'advancedPawn', 'exposedKing', 'queensideAttack', 'attackingF2F7'];
  const TAC_SET = new Set(TAC_KEYS);
  // More: all 31 in Lichess's own groups (its puzzle themes page: Motifs, Advanced, Mates; PuzzleTheme.scala, read 2026-11-03)
  const TAC_GROUPS = [
    ['Motifs', ['advancedPawn', 'attackingF2F7', 'capturingDefender', 'discoveredAttack', 'doubleCheck', 'exposedKing', 'fork', 'hangingPiece', 'kingsideAttack', 'pin', 'queensideAttack', 'sacrifice', 'skewer', 'trappedPiece']],
    ['Advanced', ['attraction', 'clearance', 'collinearMove', 'discoveredCheck', 'defensiveMove', 'deflection', 'interference', 'intermezzo', 'quietMove', 'zugzwang']],
    ['Mates', ['mate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'mateIn5', 'anastasiaMate']]];
  // the search knows the other names ("removal of the guard", "zwischenzug"...): each points to the one it is on Lichess
  const TAC_ALIAS = [
    [/remov\w* (of )?the (guard|defender)|remove the defender|capture the defender/, ['capturingDefender']],
    [/double attack/, ['fork']], [/overload/, ['deflection']], [/decoy/, ['attraction']], [/zwischenzug|in.?between/, ['intermezzo']],
    [/back.?rank|smother|arabian|boden|hook mate|opera|pillsbury|epaulette|dovetail|swallow|corner mate|triangle mate|vukovic|kill.?box|double bishop/, ['mate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'mateIn5']],
    [/x.?ray/, ['skewer', 'pin']], [/promot/, ['advancedPawn']]];
  // "Practice forks": a name's plural (or how it reads after "Practice")
  const TAC_PLURAL = { fork:'forks', pin:'pins', skewer:'skewers', capturingDefender:'capture the defender', hangingPiece:'hanging pieces',
    discoveredAttack:'discovered attacks', doubleCheck:'double checks', discoveredCheck:'discovered checks', deflection:'deflections',
    sacrifice:'sacrifices', attraction:'attraction', clearance:'clearance', interference:'interference', intermezzo:'intermezzos',
    quietMove:'quiet moves', trappedPiece:'trapped pieces', defensiveMove:'defensive moves', collinearMove:'collinear moves',
    mate:'checkmates', mateIn1:'mate in 1', mateIn2:'mate in 2', mateIn3:'mate in 3', mateIn4:'mate in 4', mateIn5:'mate in 5 or more',
    anastasiaMate:'Anastasia\'s mate', zugzwang:'zugzwang', kingsideAttack:'kingside attacks', queensideAttack:'queenside attacks',
    exposedKing:'exposed kings', advancedPawn:'advanced pawns', attackingF2F7:'attacks on f2 or f7' };
  // the CLAMP letter a tactic your move allowed usually is (the box offers it as one chip; never set by itself)
  const TAC_CLAMP_OF = { hangingPiece:'L', fork:'L', capturingDefender:'L', attackingF2F7:'L', trappedPiece:'M', pin:'A', skewer:'A', discoveredAttack:'A',
    collinearMove:'A', discoveredCheck:'C', doubleCheck:'C', mate:'C', mateIn1:'C', mateIn2:'C', mateIn3:'C', mateIn4:'C', mateIn5:'C', anastasiaMate:'C', advancedPawn:'P' };
  function tacName(k){ return pzThemeLabel(k); }
  function tacPlural(k){ return TAC_PLURAL[k] || tacName(k).toLowerCase(); }
  // which icon a chance shows at ply (the move list, the board, the pill): its outcome (the green check: you played it;
  // the coral x: you missed it) only on YOUR chances (me: 'w' | 'b'), on its last turn; the plain icon on chances your
  // moves allowed, a Game over, an earlier turn of a chance that stood several turns, and a name on its own
  function tacIconOut(c, me, ply){
    if(!c || !(c.out==='p' || c.out==='m') || !me || c.side!==me) return '';
    if(ply!=null && c.plies && ply!==c.plies[c.plies.length - 1]) return '';
    return c.out;
  }
  // an icon as an element: the image a CSS background (--ic), so the gradient each icon carries never meets another copy;
  // ring: the badges' white ring round it, for a colored ground
  function tacIcon(k, out, cls){
    const e = document.createElement('span');
    e.className = 'tx-ic'+(cls ? ' '+cls : '');
    e.style.setProperty('--ic', 'url("'+tacIconUri(k, out)+'")');
    e.setAttribute('aria-hidden', 'true');
    return e;
  }
  // the user's tactic icons (branding/tactic-icons-2026-11-03-v2, 31 motifs): the teal disc once, each motif's marks, and
  // the found / missed overlays; tacIconUri composes one image (a data: URI, so the shared gradient id never clashes)
  const TAC_ICON_FACE = '<defs><linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#18868B"/><stop offset="55%" stop-color="#075E6B"/><stop offset="100%" stop-color="#033647"/></linearGradient></defs><circle cx="32" cy="32" r="29.2" fill="url(#face)" /><circle cx="32" cy="32" r="28.5" fill="none" stroke="#BEE8E9" stroke-opacity=".42" stroke-width=".8" /><path d="M 14 17 Q 23 9 37 11" fill="none" stroke="#FFFFFF" stroke-opacity=".12" stroke-width="1.4" stroke-linecap="round"/>';
  const TAC_ICON_GLYPH = {
    zugzwang:'<rect x="18.2" y="18" width="5" height="26" rx="1.6" fill="#F7FFFF"/><rect x="40.8" y="18" width="5" height="26" rx="1.6" fill="#F7FFFF"/><g transform="translate(32 33.2) scale(0.82 0.82)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/></g><path d="M 9.4 25.2 L 14.8 32 L 9.4 38.8" fill="none" stroke="#F7FFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 54.6 25.2 L 49.2 32 L 54.6 38.8" fill="none" stroke="#F7FFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>',
    mate:'<path d="M 9.82 45.83 H 31.82" fill="none" stroke="#F7FFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(22.82 44.13) rotate(62) scale(1.0) translate(-10.2 -11.6)"><path d="M -8.8 11.6 H 8.8 Q 10.2 11.6 10.2 10.2 V 9.4 Q 10.2 8.2 9 8.2 H 7.4 C 5.2 5.6 4 1 4 -3.2 H 5.6 Q 6.4 -3.2 6.4 -4.2 Q 6.4 -5.2 5.6 -5.2 H 4.2 L 7 -11.4 Q 7.2 -12.6 6 -12.8 Q 0 -14.2 -6 -12.8 Q -7.2 -12.6 -7 -11.4 L -4.2 -5.2 H -5.6 Q -6.4 -5.2 -6.4 -4.2 Q -6.4 -3.2 -5.6 -3.2 H -4 C -4 1 -5.2 5.6 -7.4 8.2 H -9 Q -10.2 8.2 -10.2 9.4 V 10.2 Q -10.2 11.6 -8.8 11.6 Z" fill="#F7FFFF"/><path d="M 0 -13 V -21.6" fill="none" stroke="#F7FFFF" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M -4.3 -18.3 H 4.3" fill="none" stroke="#F7FFFF" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/></g>',
    mateIn1:'<g transform="translate(23.5 33) rotate(0) scale(0.92)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 35 21 L 35 45" fill="none" stroke="#C7EFF1" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" opacity="0.7"/><path d="M 41 25 L 45 22 L 45 43 M 40 43 L 50 43" fill="none" stroke="#F7FFFF" stroke-width="3.25" stroke-linejoin="round" stroke-linecap="round"/>',
    mateIn2:'<g transform="translate(23.5 33) rotate(0) scale(0.92)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 35 21 L 35 45" fill="none" stroke="#C7EFF1" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" opacity="0.7"/><path d="M 39 27 Q 41 21 46 23 Q 52 25 49 31 Q 46 36 40 42 L 51 42" fill="none" stroke="#F7FFFF" stroke-width="3.25" stroke-linejoin="round" stroke-linecap="round"/>',
    mateIn3:'<g transform="translate(23.5 33) rotate(0) scale(0.92)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 35 21 L 35 45" fill="none" stroke="#C7EFF1" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" opacity="0.7"/><path d="M 40 25 Q 47 20 50 26 Q 51 31 44 32 Q 51 33 50 39 Q 47 46 40 41" fill="none" stroke="#F7FFFF" stroke-width="3.25" stroke-linejoin="round" stroke-linecap="round"/>',
    mateIn4:'<g transform="translate(23.5 33) rotate(0) scale(0.92)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 35 21 L 35 45" fill="none" stroke="#C7EFF1" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" opacity="0.7"/><path d="M 48 43 L 48 22 M 39 23 L 38 36 L 52 36" fill="none" stroke="#F7FFFF" stroke-width="3.25" stroke-linejoin="round" stroke-linecap="round"/>',
    mateIn5:'<g transform="translate(23.5 33) rotate(0) scale(0.92)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 35 21 L 35 45" fill="none" stroke="#C7EFF1" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" opacity="0.7"/><path d="M 50 23 L 40 23 L 39 32 Q 49 28 50 36 Q 52 45 40 42" fill="none" stroke="#F7FFFF" stroke-width="3.25" stroke-linejoin="round" stroke-linecap="round"/><path d="M 51 17 L 57 17" fill="none" stroke="#F7FFFF" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M 54 14 L 54 20" fill="none" stroke="#F7FFFF" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>',
    anastasiaMate:'<g transform="translate(19 32) rotate(0) scale(0.92)"><path d="M -9.5 10 L 9.7 10 L 7 5.5 C 5 2 3.7 -0.2 -0.5 -2 L 4 -4 L 2.7 -13 L -4.5 -14.4 L -10.5 -7 L -8 -3 L -13 1.7 L -6 2.3 Z" fill="#F7FFFF"/><circle cx="-3.6" cy="-8.3" r="1.6" fill="#0A4E5C" stroke="none" stroke-width="0"/><path d="M -7 10 L 9.7 10" fill="none" stroke="#C7EFF1" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></g><g transform="translate(33 43) rotate(0) scale(0.67)"><path d="M -9 -11 H -5 V -7 H -2 V -11 H 2 V -7 H 5 V -11 H 9 V -4 H 7 L 6.5 7 H -6.5 L -7 -4 H -9 Z" fill="#F7FFFF"/><rect x="-10" y="7" width="20" height="3.5" rx="1.4" fill="#F7FFFF" stroke="none" stroke-width="0"/></g><g transform="translate(46 29) rotate(0) scale(0.65)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 52 16 L 52 48" fill="none" stroke="#F7FFFF" stroke-width="3.0" stroke-linejoin="round" stroke-linecap="round"/><path d="M 32 29 L 38.4 29.0" fill="none" stroke="#F7FFFF" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M 41.0 29.0 L 37.5 27.0 L 37.5 31.0 Z" fill="#F7FFFF"/>',
    clearance:'<path d="M 47 12 L 31.00 32.00" fill="none" stroke="#F7FFFF" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M 28.44 26.88 L 36.56 33.37 L 33.56 37.12 L 25.44 30.63 Z" fill="#F7FFFF"/><path d="M 25.44 30.63 L 33.56 37.12 L 32.5 44.6 Q 32.5 46 31.1 46 L 11.4 46 Q 10 46 10.4 44.6 Z" fill="#F7FFFF"/><path d="M 24.17 36.62 L 16.07 46.50" fill="none" stroke="#0A4E5C" stroke-width="1.8" stroke-linecap="butt" stroke-linejoin="round"/><path d="M 27.27 37.75 L 21.70 46.50" fill="none" stroke="#0A4E5C" stroke-width="1.8" stroke-linecap="butt" stroke-linejoin="round"/><path d="M 30.26 38.84 L 27.10 46.50" fill="none" stroke="#0A4E5C" stroke-width="1.8" stroke-linecap="butt" stroke-linejoin="round"/><circle cx="8.9" cy="40.8" r="2" fill="#F7FFFF"/><circle cx="12.5" cy="35.4" r="1.6" fill="#F7FFFF"/><circle cx="7.6" cy="34.4" r="1.25" fill="#F7FFFF"/>',
    collinearMove:'<path d="M 14.5 49.5 L 50.5 13.5" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(22 42) scale(0.8 0.8)"><path d="M -12 -5 L -9 5 H 9 L 12 -5 L 5 -1 L 0 -11 L -5 -1 Z" fill="#F7FFFF"/><circle cx="-12" cy="-6.2" r="2.2" fill="#F7FFFF"/><circle cx="0" cy="-12.2" r="2.2" fill="#F7FFFF"/><circle cx="12" cy="-6.2" r="2.2" fill="#F7FFFF"/><rect x="-10" y="6" width="20" height="3.8" rx="1.1" fill="#F7FFFF"/></g><g transform="translate(45 19.5) scale(0.66 0.66)"><circle cx="0" cy="-8" r="4.6" fill="#F7FFFF"/><path d="M -4.5 -3 C -5 -1 -8 2 -7.6 7 L 7.6 7 C 8 2 5 -1 4.5 -3 Z" fill="#F7FFFF"/><rect x="-9" y="7" width="18" height="3.5" rx="1.3" fill="#F7FFFF"/></g><path d="M 38.2 25.8 L 36.15 34.36 L 29.64 27.85 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/>',
    discoveredCheck:'<path d="M 8.5 32 L 31.6 32" fill="none" stroke="#F7FFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 38.6 32 L 30.6 36.8 L 30.6 27.2 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/><g transform="translate(46.5 26.5) scale(0.88 0.88)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/></g><g transform="translate(24.5 16.5) scale(-0.6 0.6)"><path d="M -9.5 10 L 9.7 10 L 7 5.5 C 5 2 3.7 -0.2 -0.5 -2 L 4 -4 L 2.7 -13 L -4.5 -14.4 L -10.5 -7 L -8 -3 L -13 1.7 L -6 2.3 Z" fill="#F7FFFF"/><circle cx="-3.6" cy="-8.3" r="1.6" fill="#0A4E5C"/><path d="M -7 10 L 9.7 10" fill="none" stroke="#C7EFF1" stroke-width="2.2" stroke-linecap="round"/></g><path d="M 11.5 28 Q 12 19.5 17.5 18" fill="none" stroke="#F7FFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    defensiveMove:'<g transform="translate(32 33) rotate(0) scale(1.2)"><path d="M 0 -17 L 13 -12 V -2 C 12 6 6 12 0 16 C -6 12 -12 6 -13 -2 V -12 Z" fill="none" stroke="#F7FFFF" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round"/></g><g transform="translate(32 36) rotate(0) scale(0.68)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g>',
    deflection:'<g transform="translate(46.5 28) scale(0.6)"><path d="M 0 -17 L 13 -12 V -2 C 12 6 6 12 0 16 C -6 12 -12 6 -13 -2 V -12 Z" fill="#F7FFFF"/></g><path d="M 13 15 L 35.5 28 L 19.5 41" fill="none" stroke="#F7FFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 13.50 46.00 L 16.88 36.74 L 23.24 44.45 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/><path d="M 33.5 20.5 L 31 18.5 M 33 35.5 L 30.5 37.5" fill="none" stroke="#F7FFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    interference:'<g transform="translate(13.8 32.5) scale(0.74 0.74)"><path d="M -9 -11 H -5 V -7 H -2 V -11 H 2 V -7 H 5 V -11 H 9 V -4 H 7 L 6.5 7 H -6.5 L -7 -4 H -9 Z" fill="#F7FFFF"/><rect x="-10" y="7" width="20" height="3.5" rx="1.4" fill="#F7FFFF"/></g><path d="M 22.4 32 L 23.8 32" fill="none" stroke="#F7FFFF" stroke-width="3.0" stroke-linecap="round" stroke-linejoin="round"/><path d="M 29 32 L 22.8 36 L 22.8 28 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/><rect x="30" y="19.5" width="6.5" height="4.88" rx="0.7" fill="#F7FFFF"/><rect x="38" y="19.5" width="6.5" height="4.88" rx="0.7" fill="#F7FFFF"/><rect x="30" y="25.88" width="2.5" height="4.88" rx="0.7" fill="#F7FFFF"/><rect x="34" y="25.88" width="6.5" height="4.88" rx="0.7" fill="#F7FFFF"/><rect x="42" y="25.88" width="2.5" height="4.88" rx="0.7" fill="#F7FFFF"/><rect x="30" y="32.25" width="6.5" height="4.88" rx="0.7" fill="#F7FFFF"/><rect x="38" y="32.25" width="6.5" height="4.88" rx="0.7" fill="#F7FFFF"/><rect x="30" y="38.62" width="2.5" height="4.88" rx="0.7" fill="#F7FFFF"/><rect x="34" y="38.62" width="6.5" height="4.88" rx="0.7" fill="#F7FFFF"/><rect x="42" y="38.62" width="2.5" height="4.88" rx="0.7" fill="#F7FFFF"/>',
    intermezzo:'<path d="M 7.5 35.5 H 17" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M 23.00 35.50 L 16.50 39.40 L 16.50 31.60 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/><path d="M 40 35.5 H 46" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M 52.00 35.50 L 45.50 39.40 L 45.50 31.60 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/><path d="M 15 13.5 C 26 8.5 31.5 13 31.5 22.5" fill="none" stroke="#F7FFFF" stroke-width="4.0" stroke-linecap="round" stroke-linejoin="round"/><path d="M 31.50 32.00 L 26.30 23.50 L 36.70 23.50 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/>',
    quietMove:'<path d="M 29 14 C 14 15 13 41 32 47 C 40 49 47 45 50 40 C 38 43 26 34 29 14 Z" fill="#F7FFFF"/><g transform="translate(39 35) rotate(0) scale(0.65)"><circle cx="0" cy="-8" r="4.6" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M -4.5 -3 C -5 -1 -8 2 -7.6 7 L 7.6 7 C 8 2 5 -1 4.5 -3 Z" fill="#F7FFFF"/><rect x="-9" y="7" width="18" height="3.5" rx="1.3" fill="#F7FFFF" stroke="none" stroke-width="0"/></g><circle cx="16" cy="18" r="1.7" fill="#C7EFF1" stroke="none" stroke-width="0"/>',
    kingsideAttack:'<g transform="translate(43 32) rotate(0) scale(0.93)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 14 17 L 29.294674860536492 24.244845986569917" fill="none" stroke="#F7FFFF" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round"/><path d="M 33.0 26.0 L 29.7 21.3 L 27.3 26.4 Z" fill="#F7FFFF"/><path d="M 15 49 L 29.415955167901693 40.99113601783239" fill="none" stroke="#F7FFFF" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round"/><path d="M 33.0 39.0 L 27.2 38.9 L 30.0 43.9 Z" fill="#F7FFFF"/><path d="M 51 14 L 51 49" fill="none" stroke="#C7EFF1" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/><path d="M 8.6 27.5 V 36.5" fill="none" stroke="#F7FFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 14.6 27.5 L 9.2 32.1 L 14.8 36.5" fill="none" stroke="#F7FFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    pin:'<g transform="translate(29 32.1) rotate(45) scale(1.12)"><path d="M -7.6 -22.6 H 7.6 Q 9.2 -22.6 9.2 -21 V -19.2 Q 9.2 -17.6 7.6 -17.6 H -7.6 Q -9.2 -17.6 -9.2 -19.2 V -21 Q -9.2 -22.6 -7.6 -22.6 Z" fill="#F7FFFF"/><path d="M -5 -18 H 5 V -10.5 C 5 -7.6 11 -6.6 11 -1.8 Q 11 0 9.2 0 H -9.2 Q -11 0 -11 -1.8 C -11 -6.6 -5 -7.6 -5 -10.5 Z" fill="#F7FFFF"/><path d="M -1.75 -0.5 H 1.75 L 0.55 15 Q 0 15.9 -0.55 15 Z" fill="#F7FFFF"/></g><path d="M 9.5 44.6 H 26.5" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    queensideAttack:'<g transform="translate(21 32) rotate(0) scale(0.93)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 50 17 L 34.70532513946351 24.244845986569917" fill="none" stroke="#F7FFFF" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round"/><path d="M 31.0 26.0 L 36.7 26.4 L 34.3 21.3 Z" fill="#F7FFFF"/><path d="M 49 49 L 34.58404483209831 40.99113601783239" fill="none" stroke="#F7FFFF" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round"/><path d="M 31.0 39.0 L 34.0 43.9 L 36.8 38.9 Z" fill="#F7FFFF"/><path d="M 13 14 L 13 49" fill="none" stroke="#C7EFF1" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/><circle cx="51.8" cy="32" r="3.7" fill="none" stroke="#F7FFFF" stroke-width="2.5"/><path d="M 53.4 33.8 L 56.4 37" fill="none" stroke="#F7FFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
    sacrifice:'<rect x="9.6" y="34.6" width="5.8" height="15.4" rx="1.6" fill="#F7FFFF"/><g transform="translate(16.6 36.6) rotate(0) scale(1.03)"><path d="M 0 1.6 C 2 1.2 3.4 0.4 4.6 -1.6 C 6 -4.2 7.6 -6.4 10 -7.2 C 12.2 -7.8 13.4 -5.8 12.2 -4 C 11.2 -2.6 10.6 -1.2 10.4 0 Q 18 1.6 25.5 0.2 C 28.5 -0.4 30.6 -2 32.4 -3 C 34.6 -4.2 36.2 -1.6 34.4 0.4 C 31.2 4.2 26.6 7 20.5 8.6 C 13.5 10.4 6.5 11 0 11 Z" fill="#F7FFFF"/></g><g transform="translate(32 23.6) rotate(0) scale(-1.04 1.04)"><path d="M -9.5 10 L 9.7 10 L 7 5.5 C 5 2 3.7 -0.2 -0.5 -2 L 4 -4 L 2.7 -13 L -4.5 -14.4 L -10.5 -7 L -8 -3 L -13 1.7 L -6 2.3 Z" fill="none" stroke="#08606C" stroke-width="3.4" stroke-linejoin="round"/></g><g transform="translate(32 23.6) rotate(0) scale(-1.04 1.04)"><path d="M -9.5 10 L 9.7 10 L 7 5.5 C 5 2 3.7 -0.2 -0.5 -2 L 4 -4 L 2.7 -13 L -4.5 -14.4 L -10.5 -7 L -8 -3 L -13 1.7 L -6 2.3 Z" fill="#F7FFFF"/><circle cx="-3.6" cy="-8.3" r="1.6" fill="#0A4E5C"/><path d="M -7 10 L 9.7 10" fill="none" stroke="#C7EFF1" stroke-width="2.2" stroke-linecap="round"/></g>',
    skewer:'<path d="M 8 38 L 51 28.97" fill="none" stroke="#F7FFFF" stroke-width="3.3" stroke-linecap="butt" stroke-linejoin="round"/><path d="M 57 27.71 L 50.34 32.48 L 48.98 26.02 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/><circle cx="7.6" cy="38.08" r="2.7" fill="#F7FFFF"/><g transform="translate(19 34.79) scale(0.9 0.9)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/></g><g transform="translate(39 30.29) scale(0.8 0.8)"><path d="M -9 -11 H -5 V -7 H -2 V -11 H 2 V -7 H 5 V -11 H 9 V -4 H 7 L 6.5 7 H -6.5 L -7 -4 H -9 Z" fill="#F7FFFF"/><rect x="-10" y="7" width="20" height="3.5" rx="1.4" fill="#F7FFFF"/></g>',
    trappedPiece:'<path d="M 17.5 44.8 V 25 C 17.5 16.4 25.0 12.4 32.0 12.4 C 39.0 12.4 46.5 16.4 46.5 25 V 44.8" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32.0" cy="9.0" r="2.3" fill="none" stroke="#F7FFFF" stroke-width="2.2"/><path d="M 24.75 15.600000000000001 V 44.8" fill="none" stroke="#F7FFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M 32.00 13.9 V 44.8" fill="none" stroke="#F7FFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M 39.25 15.600000000000001 V 44.8" fill="none" stroke="#F7FFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(31.6 34.2) scale(0.86)"><path d="M -9.5 10 L 9.7 10 L 7 5.5 C 5 2 3.7 -0.2 -0.5 -2 L 4 -4 L 2.7 -13 L -4.5 -14.4 L -10.5 -7 L -8 -3 L -13 1.7 L -6 2.3 Z" fill="#F7FFFF" stroke="#0A4E5C" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke"/><circle cx="-3.6" cy="-8.3" r="1.6" fill="#0A4E5C"/><path d="M -7 10 L 9.7 10" fill="none" stroke="#C7EFF1" stroke-width="2.2" stroke-linecap="round"/></g><rect x="14.5" y="44.199999999999996" width="35.0" height="4.4" rx="1.6" fill="#F7FFFF"/>',
    attraction:'<g transform="translate(22 38) rotate(-40)"><path d="M 6.4 -8.6 H 0 A 8.6 8.6 0 0 0 0 8.6 H 6.4" fill="none" stroke="#F7FFFF" stroke-width="7.2" stroke-linecap="butt"/><rect x="9.0" y="-12.2" width="5.8" height="7.2" rx="1.2" fill="#F7FFFF"/><rect x="9.0" y="5.0" width="5.8" height="7.2" rx="1.2" fill="#F7FFFF"/><path d="M 18.2 -4.2 Q 20.4 0 18.2 4.2" fill="none" stroke="#F7FFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g><g transform="translate(45.2 19.8) rotate(-16) scale(0.62)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/></g>',
    advancedPawn:'<g transform="translate(32 35.5) rotate(0) scale(1.04)"><circle cx="0" cy="-8" r="4.6" fill="#F7FFFF"/><path d="M -4.5 -3 C -5 -1 -8 2 -7.6 7 L 7.6 7 C 8 2 5 -1 4.5 -3 Z" fill="#F7FFFF"/><rect x="-9" y="7" width="18" height="3.5" rx="1.3" fill="#F7FFFF"/></g><path d="M 21.8 16.4 L 32 7.8 L 42.2 16.4" fill="none" stroke="#F7FFFF" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M 24 22.8 L 32 16.1 L 40 22.8" fill="none" stroke="#C7EFF1" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M 25.5 49.5 V 54.0" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M 32 49.5 V 57.0" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M 38.5 49.5 V 54.0" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    attackingF2F7:'<circle cx="35" cy="27.5" r="16" fill="none" stroke="#F7FFFF" stroke-width="3.0"/><circle cx="35" cy="27.5" r="11.6" fill="none" stroke="#C7EFF1" stroke-width="1.9"/><g transform="translate(35 27.5) scale(1.18) translate(-1.7 0.25)"><path d="M 0 9 V -3 C 0 -7.4 2.2 -9.5 5.6 -9.5 C 6.6 -9.5 7.4 -9.3 8 -9" fill="none" stroke="#F7FFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M -4.6 -2.2 H 5.2" fill="none" stroke="#F7FFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M -3.4 9 H 3.6" fill="none" stroke="#F7FFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></g><path d="M 13.72 48.78 L 18.74 43.76" fill="none" stroke="#F7FFFF" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M 22.55 39.95 L 20.72 47.16 L 15.34 41.78 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/><path d="M 14.99 52.04 L 14.56 47.94 L 10.46 47.51" fill="none" stroke="#F7FFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    capturingDefender:'<g transform="translate(26 31) rotate(0) scale(0.81)"><path d="M 0 -17 L 13 -12 V -2 C 12 6 6 12 0 16 C -6 12 -12 6 -13 -2 V -12 Z" fill="none" stroke="#F7FFFF" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 24.2 28.2 L 29.8 33.8" fill="none" stroke="#F7FFFF" stroke-width="2.2399999999999998" stroke-linejoin="round" stroke-linecap="round"/><path d="M 29.8 28.2 L 24.2 33.8" fill="none" stroke="#F7FFFF" stroke-width="2.2399999999999998" stroke-linejoin="round" stroke-linecap="round"/><path d="M 35 31 L 41.4 31.0" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M 45.0 31.0 L 40.5 28.4 L 40.5 33.6 Z" fill="#F7FFFF"/><g transform="translate(49 37) rotate(0) scale(0.7)"><circle cx="0" cy="-8" r="4.6" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M -4.5 -3 C -5 -1 -8 2 -7.6 7 L 7.6 7 C 8 2 5 -1 4.5 -3 Z" fill="#F7FFFF"/><rect x="-9" y="7" width="18" height="3.5" rx="1.3" fill="#F7FFFF" stroke="none" stroke-width="0"/></g>',
    discoveredAttack:'<path d="M 8.5 34 H 48.5" fill="none" stroke="#F7FFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 56.50 34.00 L 47.50 39.00 L 47.50 29.00 Z" fill="#F7FFFF" stroke="#F7FFFF" stroke-width="0.8" stroke-linejoin="round"/><g transform="translate(33.5 18) scale(-0.7 0.7)"><path d="M -9.5 10 L 9.7 10 L 7 5.5 C 5 2 3.7 -0.2 -0.5 -2 L 4 -4 L 2.7 -13 L -4.5 -14.4 L -10.5 -7 L -8 -3 L -13 1.7 L -6 2.3 Z" fill="#F7FFFF"/><circle cx="-3.6" cy="-8.3" r="1.6" fill="#0A4E5C"/><path d="M -7 10 L 9.7 10" fill="none" stroke="#C7EFF1" stroke-width="2.2" stroke-linecap="round"/></g><path d="M 14 30 Q 14.5 20.5 24 19.5" fill="none" stroke="#F7FFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    doubleCheck:'<g transform="translate(32 36) rotate(0) scale(1.1)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF" stroke="none" stroke-width="0"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M 10 17 L 22 17 L 17 29 L 25 29 L 12 43 L 15 31 L 8 31 Z" fill="#F7FFFF"/><path d="M 53 17 L 41 17 L 46 29 L 39 29 L 52 43 L 49 31 L 56 31 Z" fill="#F7FFFF"/>',
    exposedKing:'<path d="M 10.5 31 L 23.6 18.4" fill="none" stroke="#F7FFFF" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 53.5 31 L 40.4 18.4" fill="none" stroke="#F7FFFF" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/><rect x="24.6" y="8.2" width="6" height="4.2" rx="1" transform="rotate(-30 27.6 10.3)" fill="#C7EFF1"/><rect x="35.2" y="7.4" width="4.6" height="3.4" rx="0.9" transform="rotate(24 37.5 9.1)" fill="#C7EFF1"/><g transform="translate(32 38) rotate(0) scale(1.06)"><path d="M -7.7 5 C -9 2 -9 -1 -6.5 -3.8 C -4 -6.5 -1 -5 0 -2.3 C 1 -5 4 -6.5 6.5 -3.8 C 9 -1 9 2 7.7 5 L 8.5 8 H -8.5 Z" fill="#F7FFFF"/><rect x="-9.6" y="7.8" width="19.2" height="3.5" rx="1.2" fill="#F7FFFF"/><path d="M 0 -16 L 0 -8.6" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/><path d="M -4 -12.2 L 4 -12.2" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linecap="round"/></g>',
    fork:'<path d="M 20.60 12.05 Q 20.60 10.4 22.25 10.4 Q 23.90 10.4 23.90 12.05 L 23.90 25.0 A 1.60 1.60 0 0 0 27.10 25.0 L 27.10 12.05 Q 27.10 10.4 28.75 10.4 Q 30.40 10.4 30.40 12.05 L 30.40 25.0 A 1.60 1.60 0 0 0 33.60 25.0 L 33.60 12.05 Q 33.60 10.4 35.25 10.4 Q 36.90 10.4 36.90 12.05 L 36.90 25.0 A 1.60 1.60 0 0 0 40.10 25.0 L 40.10 12.05 Q 40.10 10.4 41.75 10.4 Q 43.40 10.4 43.40 12.05 L 43.40 26.5 C 43.40 32.2 38.5 34.8 34.4 35.8 L 35.3 48.5 Q 35.5 52.5 32 52.5 Q 28.5 52.5 28.7 48.5 L 29.6 35.8 C 25.5 34.8 20.60 32.2 20.60 26.5 Z" fill="#F7FFFF"/>',
    hangingPiece:'<circle cx="34.2" cy="6.6" r="1.9" fill="#F7FFFF"/><path d="M 34.2 7 V 12.6 A 3.4 3.4 0 0 1 27.4 12.6 L 28.4 10.6" fill="none" stroke="#F7FFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 30.8 16 V 21" fill="none" stroke="#F7FFFF" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(30.8 20.4) rotate(4) scale(0.9) translate(0 11)"><path d="M -9 -11 H -5 V -7 H -2 V -11 H 2 V -7 H 5 V -11 H 9 V -4 H 7 L 6.5 7 H -6.5 L -7 -4 H -9 Z" fill="#F7FFFF"/><rect x="-10" y="7" width="20" height="3.5" rx="1.4" fill="#F7FFFF"/></g>',
  };
  const TAC_ICON_OVER = { p:'<circle cx="49.6" cy="49.6" r="9.3" fill="#16A572" stroke="#FFFFFF" stroke-width="2.2"/><path d="M 45.4 49.8 L 48.3 52.7 L 53.9 46.3" fill="none" stroke="#F7FFFF" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>', m:'<circle cx="49.6" cy="49.6" r="9.3" fill="#E64855" stroke="#FFFFFF" stroke-width="2.2"/><path d="M 46.4 46.4 L 53.0 53.0 M 53.0 46.4 L 46.4 53.0" fill="none" stroke="#F7FFFF" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' };
  const TAC_ICON_URI = new Map();
  function tacIconUri(key, out){
    const id = key+'|'+(out==='p' || out==='m' ? out : '');
    let u = TAC_ICON_URI.get(id);
    if(!u){ u = 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'+TAC_ICON_FACE+(TAC_ICON_GLYPH[key] || '')+(TAC_ICON_OVER[out] || '')+'</svg>'); TAC_ICON_URI.set(id, u); }
    return u;
  }

  // The account-wide puzzle rating (distinct from roundPz.rating, which is
  // this ONE puzzle's own difficulty) comes back for free on every puzzle
  // fetch -- both GET .../batch/{angle} (PuzzleBatchSelect) and the POST
  // report (PuzzleBatchSolveResponse) include a "glicko" object
  // (rating/deviation/provisional), verified against Lichess's own API
  // schemas before writing this rather than assumed -- so no separate
  // /api/account call is needed, and the number updates for free every
  // time fetchNewPuzzle runs after a solve, exactly the moment it changes.
  let pzMyRating = null;
  let pzMyRatingProv = false;
  function pzRefreshMyRating(){
    const el = document.getElementById('pz-my-rating');
    if(!el || gzRoundOn()) return;           // a puzzle from your game shows its score there
    el.textContent = pzMyRating!=null ? (pzMyRating + (pzMyRatingProv ? '?' : '')) : '\u2014';
    const card = document.getElementById('pz-rating-badge'), on = pzRated();
    card.querySelector('.pz-rating-label').textContent = on ? 'Your Rating' : 'Rating off';
    card.classList.toggle('is-off', !on);
  }

  // Aligns the badge's own vertical center with #pz-board's -- since the
  // board has no padding around its 8 equal-height rows, that's exactly
  // the boundary between ranks 4 and 5, matching the user's own framing of
  // where they wanted it. position:absolute (set in CSS, scoped to the
  // same 1330px breakpoint) is what makes this safe: an earlier attempt
  // used a plain margin-top on a grid item sharing row 1 with the HUD, and
  // a grid item's margin counts toward its OWN row's auto-sized height --
  // so a large margin-top needed to reach the board inflated row 1, which
  // pushed the hint legend and the board down by that same amount,
  // confirmed live as a 507px gap that hadn't existed before. Absolutely
  // positioning the badge removes it from row-height calculations
  // entirely, so no `top` value here can ever push anything else on the
  // page -- it only ever moves the badge itself, relative to
  // #view-play-puzzle's own top edge (its containing block once
  // position:relative is set on that view at the same breakpoint).
  function pzPositionRatingBadge(force){
    pzFitSide();
    pzCentreBoard(force === true);
    const badge = document.getElementById('pz-glance');
    const board = document.getElementById('pz-board');
    const view = document.getElementById('view-play-puzzle');
    if(!badge || !board || !view) return;
    // getComputedStyle, not window.innerWidth, is the source of truth for
    // whether the 1330px rule actually won -- checking the resolved
    // position keeps this in sync with the CSS breakpoint by construction
    // instead of a second hardcoded number that could drift out of sync
    // with it.
    if(getComputedStyle(badge).position !== 'absolute'){ badge.style.top = ''; return; }
    const boardRect = board.getBoundingClientRect();
    const viewRect = view.getBoundingClientRect();
    const badgeHeight = badge.getBoundingClientRect().height;
    if(!boardRect.height || !viewRect.height) return;
    const top = (boardRect.top - viewRect.top) + boardRect.height/2 - badgeHeight/2;
    badge.style.top = Math.round(top) + 'px';
  }
  window.addEventListener('resize', ()=> pzPositionRatingBadge());
  // Re-centre whenever the board or the cards change size for any other
  // reason too: the view opening (before the first puzzle arrives), a skin
  // or piece-style change, a font loading. Padding on the view doesn't
  // resize either, so this can't feed itself.
  if(typeof ResizeObserver==='function'){
    const ro = new ResizeObserver(()=> pzPositionRatingBadge(true));
    ro.observe(document.querySelector('#view-play-puzzle .board-frame'));
    ro.observe(document.getElementById('pz-glance'));
  }
  // Keep the board in the middle of the screen, not riding up near the top.
  // One column wide the board lands wherever the cards above it leave it,
  // with the page running on below; a big screen centres the whole view,
  // which leaves the board a little high. Pad above the view's content
  // until the board's middle sits at the screen's middle (never less than
  // nothing: if what's above is already taller, it just starts lower). On a
  // touch screen, height-only changes under 160px are ignored, so a phone's
  // toolbar sliding in and out while scrolling doesn't nudge the board; a
  // new puzzle, a new width or a real layout change (force) re-runs it.
  let pzCentreW = 0, pzCentreH = 0;
  function pzCentreBoard(force){
    const view = document.getElementById('view-play-puzzle');
    const frame = view && view.querySelector('.board-frame');
    if(!frame || !view.classList.contains('active')) return;
    const tol = window.matchMedia('(pointer:coarse)').matches ? 160 : 1;
    if(!force && window.innerWidth === pzCentreW && Math.abs(window.innerHeight - pzCentreH) < tol
       && view.dataset.centred === String(pzFetchToken)) return;
    pzCentreW = window.innerWidth; pzCentreH = window.innerHeight;
    view.dataset.centred = String(pzFetchToken);
    // A few passes: when the whole view fits, its auto margins (which
    // centre it) give back half of whatever is added, so each step only
    // gets halfway there. It stops as soon as it's within a pixel.
    for(let i=0; i<8; i++){
      const cur = parseFloat(view.style.getPropertyValue('--pz-centre')) || 0;
      const r = frame.getBoundingClientRect();
      if(!r.height) return;
      const want = (window.innerHeight - r.height) / 2;
      const next = Math.max(0, Math.round(cur + want - (r.top + window.scrollY)));
      if(Math.abs(next - cur) <= 1) return;
      view.style.setProperty('--pz-centre', next + 'px');
    }
  }
  // The side card: the board's own king artwork on a board-light tile, the
  // side's name, and "to move" (dimmed once the puzzle is done). A short pop
  // when the colour changes from the last puzzle, as in Rush.
  let pzSideShown = null, pzSideKingSrc = null;
  // The king art on both turn cards, redrawn only when it changes -- also
  // from renderBoardPz, so a skin or piece-style change mid-puzzle switches
  // the cards' king when the board's pieces switch (as Rush's card does).
  function pzDrawSideKing(color){
    const src = color ? PIECE_SVG[color+'K'] : '';
    if(src === pzSideKingSrc) return;
    pzSideKingSrc = src;
    document.getElementById('pz-side-king').innerHTML = src ? '<span class="piece-wrap">' + src + '</span>' : '';
    if(src) document.getElementById('pz-turn-icon').innerHTML = src;
  }
  // Between puzzles the card keeps its side but dims and says it's loading;
  // after an error, or at the start of a session, it goes blank.
  function pzSideBadgeLoading(){
    const badge = document.getElementById('pz-side-badge');
    document.getElementById('pz-side-label').textContent = 'loading';
    badge.classList.add('over');
  }
  function pzSideBadgeReset(){
    pzDrawSideKing(null);
    document.getElementById('pz-side-name').textContent = '\u2014';
    document.getElementById('pz-side-label').textContent = '';
    document.getElementById('pz-side-badge').classList.remove('over');
  }
  function pzRenderSideBadge(){
    if(!roundPz) return;
    const color = roundPz.solverColor;
    const badge = document.getElementById('pz-side-badge');
    pzDrawSideKing(color);
    document.getElementById('pz-side-name').textContent = color==='w' ? 'White' : 'Black';
    document.getElementById('pz-side-label').textContent = roundPz.done ? (gzRoundOn() && roundPz.replay.door==='ps' ? 'position done' : 'puzzle done') : 'to move';          // (Train it: a position)
    badge.classList.toggle('over', !!roundPz.done);
    if(pzSideShown && pzSideShown !== color && badge.getClientRects().length){
      badge.classList.remove('flip'); void badge.offsetWidth; badge.classList.add('flip');
    }
    pzSideShown = color;
  }
  // WHITE / BLACK beside the board (2026-12-25): 44 px where a look's face, or the one standing in until it loads, would leave the
  // word less than 10 px at its card's sides (Court Cards' serif ran past them). Both words are tried, so the two sides match.
  // Measured when the stats are (fitSolvedStats): a new round or a resize, a skin, a font that arrives
  function pzFitSide(){
    const n = document.getElementById('pz-side-name'), b = document.getElementById('pz-side-badge'), t = n.textContent;
    if(!b.clientWidth) return;
    n.classList.remove('is-fit');
    const w = ['White', 'Black'].map(x=>{ n.textContent = x; return n.offsetWidth; });
    n.textContent = t;
    n.classList.toggle('is-fit', Math.max(...w) > b.clientWidth - 20);
  }
  new MutationObserver(pzFitSide).observe(document.documentElement, { attributes:true, attributeFilter:['data-skin'] });
  if(document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', pzFitSide);
  ['animationend', 'animationcancel'].forEach(type=>
    document.getElementById('pz-side-badge').addEventListener(type, e=> e.currentTarget.classList.remove('flip')));
  // The glance card repeats the HUD's puzzle line (number, rating, theme)
  // for the layouts where the HUD steps aside; it follows every update.
  (function mirrorPzRound(){
    const src = document.getElementById('pz-hud-round'), dst = document.getElementById('pz-glance-round');
    const copy = ()=>{ dst.textContent = src.textContent; };
    copy(); new MutationObserver(copy).observe(src, { childList:true, characterData:true, subtree:true });
  })();

  // Same markup/CSS (.ol-movelist-wrap/.ol-movelist/.mv-num/.mv-san/
  // .mv-viewed) and the same click-to-jump/mv-viewed-highlight pattern
  // Play Online's own move list already uses (olRenderMoveList) -- ported
  // over rather than designed fresh, since browsing back through a
  // puzzle's setup moves to see how the position arose is exactly the
  // same "jump to any prior ply" need Play Online already solved.
  function pzRenderMoveList(){
    if(!roundPz) return;
    const el = document.getElementById('pz-movelist');
    if(!el) return;
    const moves = roundPz.sanMoves || [];
    const viewedPly = pzEffectivePly();
    let html = '';
    for(let i=0;i<moves.length;i+=2){
      const num = i/2+1;
      const whitePly = i+1, blackPly = i+2;
      html += '<div class="mv-num">'+num+'.</div>'
        + '<div class="mv-san'+(whitePly===viewedPly?' mv-viewed':'')+'" data-ply="'+whitePly+'">'+moves[i]+'</div>'
        + '<div class="mv-san'+(blackPly===viewedPly?' mv-viewed':'')+'" data-ply="'+blackPly+'">'+(moves[i+1]||'')+'</div>';
    }
    el.innerHTML = html;
    if(pzIsLiveView()) el.scrollTop = el.scrollHeight;
    else {
      const viewedEl = el.querySelector('.mv-viewed');
      if(viewedEl) viewedEl.scrollIntoView({ block:'nearest' });
    }
  }
  document.getElementById('pz-movelist').addEventListener('click', (e)=>{
    const cell = e.target.closest('.mv-san');
    if(!cell || !cell.textContent || !roundPz) return;
    const ply = Number(cell.dataset.ply);
    const maxPly = roundPz.plyStates ? roundPz.plyStates.length-1 : 0;
    pzSelected = null;
    roundPz.viewPly = (ply>=maxPly) ? null : ply;
    renderBoardPz();
    pzRenderMoveList();
  });

  function pzRefreshMeta(){
    if(!roundPz) return;
    if(gzRoundOn()){ gzMeta(); return; }
    spRefreshPlaySave();
    document.getElementById('pz-meta-id').textContent = '#'+roundPz.id;
    document.getElementById('pz-meta-rating').textContent = roundPz.rating;
    document.getElementById('pz-meta-plays').textContent = roundPz.plays!=null ? roundPz.plays.toLocaleString() : '\u2014';
    const gameRow = document.getElementById('pz-meta-game-row');
    if(roundPz.players && roundPz.players.length===2){
      gameRow.style.display = '';
      document.getElementById('pz-meta-game').textContent = 'From game'
        + (roundPz.gameClock ? ' \u00b7 '+roundPz.gameClock : '')
        + (roundPz.gamePerf ? ' \u00b7 '+roundPz.gamePerf : '');
      // As text: a saved puzzle's names can come back from a Lichess study.
      const playersEl = document.getElementById('pz-meta-players');
      playersEl.textContent = '';
      roundPz.players.forEach((p, i)=>{
        if(i) playersEl.appendChild(document.createElement('br'));
        playersEl.appendChild(document.createTextNode((p.name||p.userId||'?') + (p.rating!=null ? ' ('+p.rating+')' : '')));
      });
    } else {
      gameRow.style.display = 'none';
    }
  }

  function pzRefreshTurnCard(){
    if(!roundPz) return;
    pzRenderSideBadge();
    const color = roundPz.solverColor;
    pzDrawSideKing(color);
    document.getElementById('pz-turn-title').textContent = roundPz.done ? (gzRoundOn() && roundPz.replay.door==='ps' ? 'Done' : 'Puzzle complete') : 'Your turn';
    document.getElementById('pz-turn-sub').textContent = roundPz.done
      ? ''
      : 'Find the best move for '+(color==='w'?'white':'black')+'.';
    const hintBtn = document.getElementById('pz-hint');
    const solBtn = document.getElementById('pz-view-solution');
    hintBtn.disabled = roundPz.done;
    solBtn.disabled = roundPz.done;
    // Done: Analyze takes their place in the same one-line row, so the
    // board never moves (pzCentreBoard); an unfinished puzzle never offers it.
    hintBtn.hidden = solBtn.hidden = roundPz.done;
    document.getElementById('pz-analyze').hidden = !roundPz.done;
    const gz = gzRoundOn();
    document.getElementById('pz-gzgame').hidden = !(gz && roundPz.done);
    if(!gz) return;
    document.getElementById('pz-analyze').hidden = true;
    if(roundPz.replay.door==='ps') hintBtn.hidden = true;          // Train it: no hint
    if(!roundPz.done) document.getElementById('pz-turn-sub').textContent = gzTurnWords(roundPz.replay);
    gzMeta();
    seTurn();          // See it coming: "1 of 2" beside the title, their reply with what it did, the phone's line
  }

  function pzGetHint(){
    // Live-only, same reasoning as the board's own input handlers -- a
    // hint mark drawn on roundPz.state while the board is displaying an
    // old, browsed position would land on squares that don't match what's
    // on screen.
    if(!roundPz || roundPz.done || roundPz.locked || !pzIsLiveView()) return;
    if(gzRoundOn() && roundPz.replay.door==='ps') return;         // Train it: no hint
    if(gzRoundOn() && roundPz.replay.P.kind==='def' && diHint()) return;      // Defensive Intelligence: their threat first
    const uci = roundPz.solution[roundPz.solIndex];
    const fromIdx = pzAlgToIdx(gzRoundOn() && roundPz.replay.P.kind==='king' ? uci.slice(2,4) : uci.slice(0,2));      // a king move to find: its name says the piece, so the square it goes to
    if(roundPz.replay){ roundPz.hinted = true; if(gzRoundOn()) gzRecord(); }     // help: a later solve is "solved with help"
    marksPz.squares[fromIdx] = '#e8b339';
    renderMarks(pzBoardEl, arrowSvgPz, marksPz, roundPz.state.board);
  }

  function pzRevealSolution(){
    if(!roundPz || roundPz.done) return;
    clearTimeout(pzReplyTimer); clearTimeout(pzWrongTimer);
    clearAnnounce(pzAnnounceEl, pzBoardEl, pzAnnounceTimer);
    pzAnnounceTimer = null;
    removePromoPickerPz();
    const myFetch = pzFetchToken;
    roundPz.locked = true;
    roundPz.phRevealed = true;   // Puzzle History: "Solution viewed", not "Missed"
    roundPz.wdpPend = null; roundPz.wdpBusy = false;          // Find the plan: a move being checked is dropped (its answer is ignored)
    // Force back to the live position regardless of whatever the user was
    // browsing when they clicked this -- "view the solution" is explicit
    // enough that it shouldn't matter what was on screen a moment ago.
    roundPz.viewPly = null;
    if(gzRoundOn()) gzRecord();              // a puzzle from your game: "Solution shown", kept now (leaving during the steps keeps it)
    // Skips the report/stats entirely if an earlier wrong guess already
    // sealed this puzzle's result (see roundPz.failed in pzTryMove) --
    // otherwise clicking "View the solution" after already guessing wrong
    // once would report a second loss for the same puzzle id and double-
    // count the attempt in rounds/streak.
    if(!roundPz.failed && !gzRoundOn()){
      roundPz.failed = true;
      pzReportResult(roundPz.id, false);
      statsPz.rounds++; statsPz.streak=0;
      refreshStatsPz();
      if(!roundPz.replay) spRoundEnded(false);
    }
    pzStatusEl.textContent = 'Playing out the solution\u2026';
    if(roundPz.land){ roundPz.land(); pzRenderMoveList(); renderBoardPz(); }          // asked for before the first move slid in
    function stepNext(){
      if(myFetch!==pzFetchToken || !roundPz) return;
      if(seOn() && seSolve(stepNext)) return;          // See it coming: their reply, then back to before your move, before the better move
      if(roundPz.solIndex >= roundPz.solution.length){
        roundPz.done = true;
        spRoundEnded(false);
        pzStatusEl.textContent = '';
        pzRefreshTurnCard();
        pzResultLine.textContent = gzRoundOn() && roundPz.replay.door==='ps' ? trResultWords(roundPz) : 'Solution shown';
        pzLineSet(pzResultLine, pzResultLine.textContent);
        pzResultSub.textContent = gzRoundOn() ? gzSubLine(roundPz) : 'Rating '+roundPz.rating+' \u00b7 '+(roundPz.replay ? roundPz.replay.label : pzThemeLabel(settingsPz.theme));
        pzResultBanner.style.display='flex';
        if(seOn()) seResult(roundPz);
        renderBoardPz();
        return;
      }
      const uci = roundPz.solution[roundPz.solIndex];
      const stateBefore = roundPz.state;
      const { next, move } = pzApplyUCI(roundPz.state, uci);
      const wasCapture = !!move.captured || !!move.isEP;
      roundPz.state = next;
      roundPz.sanMoves.push(pzMoveToSAN(stateBefore, move, roundPz.state));
      roundPz.plyStates.push(roundPz.state);
      pzRenderMoveList();
      animatePieceMove(pzBoardEl, move.from, move.to, renderBoardPz);
      playSoundSequence(pzMoveSoundKeys(roundPz.state, move, wasCapture));
      roundPz.solIndex++;
      pzReplyTimer = setTimeout(stepNext, 550);
    }
    stepNext();
  }

