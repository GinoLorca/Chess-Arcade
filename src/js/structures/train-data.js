  /* ---- PS_TRAIN (Train it, 2026-12-20): Train it's master positions, by card id. Written by the Train it kit's
     tr_embed.py (test-kits/chess-arcade/train-it) from the checked positions file and the games' PGNs (Lichess masters
     database; every position checked by Stockfish 18 at its own depth d); do not edit by hand. Its own variable because
     PS_PLANS' build rewrites PS_PLANS whole. A card: { by, sig:{ a:[plans], b:[plans] }, pos:[...] }. sig is plSig's
     vocabulary: a plan matches a move if any of its tests holds, a test if all its fields hold; squares are written for
     the card's m = 0 board and flipped when a position's m is 1. A position: f (the attempt key 'w:' + fen4), r (role),
     p (the plan of sol), m, fen, q (plies before it), id (Lichess masters), w, b, we, be, ev, yr, res, mv (the whole
     game in SAN), mu (the master's move), d (depth), top [[uci, cp]], ok, ok2, bl (best line), my [mu, cp], pass, mt,
     sol (the first ok move in top order that carries out a plan). Scores in centipawns from the side to move. ---- */
  var PS_TRAIN = "@@json:data/train-data/PS_TRAIN.json@@";
  /* end of PS_TRAIN */
