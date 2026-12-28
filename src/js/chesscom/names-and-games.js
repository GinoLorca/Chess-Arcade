  /* ---- Chess.com: your public games (cc*) ----
     Builder A of "chess.com games in Game History" (test-kits/chess-arcade/chesscom/SPEC.md,
     section A). The user's public chess.com archive, no sign-in: the archives list, then each
     listed month newest first, ONE request at a time (300 ms apart; across browser tabs too,
     through a Web Lock), with backoff on 429 / 5xx / network errors and a 20 s timeout. Months
     are kept in IndexedDB (wavyChessPrepChessCom: meta + months) in a compact form and
     normalized on load into the Lichess game shape Game History, rp* and the review already
     read, plus site:'cc', url, _me, ccAcc, ccKey, ccAfter and opening.{family, variation, cc}.
     A month fetched 48 h after it ended is final and never fetched again, so a visit normally
     asks for the current month only (the archives list at most every 6 hours). Storage failing
     = memory only for the visit (notes, reviews and everything else are untouched). One
     chess.com account per device; the Lichess name is only used after the user asks.
     Game History (builder B) and the review (builder C) use only SPEC section 1's functions. */
  var CC_KEY = 'wavyChessPrepChessCom', CC_DB_NAME = 'wavyChessPrepChessCom', CC_LOCK = 'wavyChessPrepChessComNet';
  var CC_API = 'https://api.chess.com/pub/player/', CC_OPEN = 'https://www.chess.com/openings/';
  var CC_GAP_MS = 300, CC_TIMEOUT_MS = 20000, CC_ARCH_TTL = 6*3600e3, CC_MONTH_TTL = 10*60e3, CC_FINAL_MS = 48*3600e3;
  var CC_IDB_MS = 3000, CC_FIRE_MS = 400, CC_SLICE_MS = 12, CC_DONE_MS = 4000, CC_WAIT_SCALE = 1;
  var CC_WAIT_429 = [60e3, 120e3, 240e3, 300e3, 300e3], CC_WAIT_ERR = [10e3, 30e3, 90e3];
  var CC_ID_RE = /^cc-d?\d{1,15}$/, CC_YM_RE = /^\d{4}\/(?:0[1-9]|1[0-2])$/, CC_USER_RE = /^[a-z0-9_-]{3,25}$/;
  var CC_ARCH_RE = /^https:\/\/api\.chess\.com\/pub\/player\/[a-z0-9_-]+\/games\/(\d{4})\/(\d{2})$/;
  var CC_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var CC_MSG = {
    bad:'Chess.com usernames are 3 to 25 letters, numbers, hyphens or underscores.',
    blocked:'Chess.com games load on the Chess Arcade site: wavychessarcade.netlify.app. This copy can\u2019t reach chess.com.',
    mem:'Kept for this visit only: this browser isn\u2019t letting Chess Arcade save chess.com games on this device.',
    checkSlow:'Chess.com asked Chess Arcade to slow down. Try again in a minute.',
    checkNet:'Couldn\u2019t reach chess.com. Try again in a moment.',
    checkOffline:'You\u2019re offline. Try again when you\u2019re back online.',
    unkept:'Couldn\u2019t save your chess.com name on this device: its storage is full, so it\u2019s kept for this visit only. Uploaded backgrounds and sounds take the most room.'
  };
  // Chess.com opening names -> Lichess-style names (SPEC A.7; the same tables as fixtures/cc-names.json)
  var CC_FAM_KEYWORDS = ['opening', 'defense', 'defence', 'game', 'gambit', 'attack', 'system', 'countergambit'];
  var CC_FAM_ABSORB = ['accepted', 'declined', 'refused', 'deferred'];
  var CC_FAM_ALIAS = {
    'kings pawn opening':'King\'s Pawn Game', 'kings pawn game':'King\'s Pawn Game',
    'queens pawn opening':'Queen\'s Pawn Game', 'queens pawn game':'Queen\'s Pawn Game',
    'indian game':'Indian Defense', 'ruy lopez opening':'Ruy Lopez',
    'petrovs defense':'Petrov\'s Defense', 'petroffs defense':'Petrov\'s Defense',
    'reti opening':'R\u00e9ti Opening', 'alekhines defense':'Alekhine Defense',
    'kings indian defense':'King\'s Indian Defense', 'kings indian attack':'King\'s Indian Attack',
    'queens indian defense':'Queen\'s Indian Defense',
    'queens gambit':'Queen\'s Gambit', 'queens gambit accepted':'Queen\'s Gambit Accepted', 'queens gambit declined':'Queen\'s Gambit Declined',
    'kings gambit':'King\'s Gambit', 'kings gambit accepted':'King\'s Gambit Accepted', 'kings gambit declined':'King\'s Gambit Declined',
    'bishops opening':'Bishop\'s Opening', 'owens defense':'Owen Defense', 'birds opening':'Bird Opening',
    'anderssens opening':'Anderssen\'s Opening', 'vant kruijs opening':'Van\'t Kruijs Opening', 'kadas opening':'K\u00e1das Opening',
    'grunfeld defense':'Gr\u00fcnfeld Defense', 'caro kann defense':'Caro-Kann Defense', 'nimzo indian defense':'Nimzo-Indian Defense',
    'nimzo larsen attack':'Nimzo-Larsen Attack', 'bogo indian defense':'Bogo-Indian Defense', 'semi slav defense':'Semi-Slav Defense',
    'rapport jobava system':'Rapport-Jobava System', 'blackmar diemer gambit':'Blackmar-Diemer Gambit', 'st george defense':'St. George Defense',
    // the user's real archive (REAL-DATA-FINDINGS F2): chess.com's spelling or family for a Lichess family; "Family: Variation" puts
    // the variation before chess.com's own words (fix5: every value is a lichess-org/chess-openings row name, kit fixtures/lichess-rows.tsv)
    'van t kruijs opening':'Van\'t Kruijs Opening', 'anderssen opening':'Anderssen\'s Opening', 'nimzowitsch larsen attack':'Nimzo-Larsen Attack',
    'richter veresov attack':'Richter-Veresov Attack', 'kings fianchetto opening':'Hungarian Opening', 'modern defense with 1 d4':'Queen\'s Pawn Game: Modern Defense',
    'old benoni defense':'Benoni Defense', 'old benoni':'Benoni Defense', 'alapin sicilian defense':'Sicilian Defense: Alapin Variation',
    'london system':'Queen\'s Pawn Game: London System', 'colle system':'Queen\'s Pawn Game: Colle System', 'bongcloud opening':'Bongcloud Attack',
    'durkin opening':'Sodium Attack',
    // Lichess files the accepted / declined Blackmar-Diemer lines as their own families (verify3 N1; CC_FAM_POS names them by position)
    'blackmar diemer gambit accepted':'Blackmar-Diemer Gambit Accepted', 'blackmar diemer gambit declined':'Blackmar-Diemer Gambit Declined'
  };
  var CC_NO_NAME = ['undefined'];      // chess.com's slug for a game it couldn't name (ECO A00): named from the moves instead (F3)
  // chess.com families that Lichess splits by position, and the first-move families a game leaves by transposing: for these (and a
  // game with no name) Lichess's name for the position decides, family and variation, by CC_FAM_POS (fix5: chess.com's own variation
  // words never stand here; they named lines the game never reached, e.g. "Chigorin Variation" for 1.d4 c6 2.Nc3 d5)
  var CC_POS_FAMS = ['Queen\'s Pawn Game', 'Indian Defense', 'King\'s Pawn Game', 'Zukertort Opening', 'R\u00e9ti Opening', 'Hungarian Opening', 'Englund Gambit',
    'Anderssen\'s Opening', 'Ware Opening', 'Nimzo-Larsen Attack', 'Polish Opening', 'Saragossa Opening', 'Mieses Opening', 'Van\'t Kruijs Opening',
    'Barnes Opening', 'Bird Opening', 'Grob Opening', 'Clemenz Opening', 'K\u00e1das Opening', 'Sodium Attack', 'Van Geet Opening', 'Amar Opening'];
  var CC_POS_PLY = 12;
  // Lichess's names by position: every entry is a row of lichess-org/chess-openings (a.tsv .. e.tsv), its pgn's moves and its name
  // verbatim (fix5: quoted rows in the kit's fixtures/lichess-rows.tsv, each confirmed twice; t_real_names R15). The deepest line the
  // game reaches, by position in any move order, within its first CC_POS_PLY plies, is Lichess's name for it. Which rows: every row
  // the user's real games reach in the 10 plies the kit's fixture holds, the rows of every name chess.com gives them, more rows of the
  // Englund, Rapport-Jobava, Chigorin, A45 Indian and A00-A03 listings (not all of them: Lichess has short rows this table lacks), and
  // (fix6, verify5) every row of 12 plies or fewer of the A43-A44, B12-B17, C41, D15-D17 and E10 listings plus the Kan, Taimanov and
  // Pseudo-Austrian rows. A line Lichess has and this table lacks is not seen: the game gets the deepest row it holds. A position keeps
  // its en passant square when the capture is legal, as Lichess's epd does (rpKey): 1.d4 c5 2.d5 d6 3.e4 e5 is not the Semi-Benoni
  // row (3...d6 last). A family is the name before ": " (so "Rapport-Jobava System, with e6" and "French Defense, Classical, 4. Bg5"
  // are families of their own, as on Lichess)
  var CC_FAM_POS = [
    // first moves other than 1.e4 / 1.d4 (A00-A09, English, Reti)
    ['a3', 'Anderssen\'s Opening'], ['a3 a5 b4', 'Anderssen\'s Opening: Polish Gambit'], ['a3 e5 Nc3', 'Van Geet Opening: Battambang Variation'],
    ['a4', 'Ware Opening'], ['a4 a5', 'Ware Opening: Symmetric Variation'], ['a4 e5 Ra3', 'Ware Opening: Meadow Hay Trap'],
    ['a4 e5 h4', 'Ware Opening: Crab Variation'], ['a4 b5 axb5 Bb7', 'Ware Opening: Wing Gambit'],
    ['a4 b6 d4 d5 Nc3 Nd7', 'Ware Opening: Cologne Gambit'], ['b3', 'Nimzo-Larsen Attack'], ['b3 Nf6', 'Nimzo-Larsen Attack: Indian Variation'],
    ['b3 b5', 'Nimzo-Larsen Attack: Polish Variation'], ['b3 b6', 'Nimzo-Larsen Attack: Symmetrical Variation'],
    ['b3 c5', 'Nimzo-Larsen Attack: English Variation'], ['b3 d5', 'Nimzo-Larsen Attack: Classical Variation'],
    ['b3 e5', 'Nimzo-Larsen Attack: Modern Variation'], ['b3 f5', 'Nimzo-Larsen Attack: Dutch Variation'],
    ['b3 d5 Ba3', 'Nimzo-Larsen Attack: Graz Attack'], ['b3 e5 Bb2 Nc6', 'Nimzo-Larsen Attack: Modern Variation'],
    ['b3 e5 Bb2 Nc6 e3', 'Nimzo-Larsen Attack: Modern Variation'], ['b3 e5 Bb2 Nc6 f4', 'Nimzo-Larsen Attack: Pachman Gambit'],
    ['b3 f5 Bb2 e6 e4', 'Nimzo-Larsen Attack: Ringelbach Gambit'], ['b3 e5 Bb2 Nc6 c4 Nf6', 'Nimzo-Larsen Attack: Modern Variation'],
    ['b4', 'Polish Opening'], ['b4 Nc6', 'Polish Opening: Grigorian Variation'], ['b4 Nh6', 'Polish Opening: Karniewski Variation'],
    ['b4 b5', 'Polish Opening: Symmetrical Variation'], ['b4 c5', 'Polish Opening: Birmingham Gambit'],
    ['b4 c6', 'Polish Opening: Outflank Variation'], ['b4 d5', 'Polish Opening, with d5'], ['b4 f5', 'Polish Opening: Dutch Defense'],
    ['b4 e5 a3', 'Polish Opening: Bugayev Attack'], ['b4 Nf6 Bb2 g6', 'Polish Opening: King\'s Indian Variation'],
    ['b4 d5 Bb2 Bf5', 'Polish Opening: Baltic Defense'], ['b4 d5 Bb2 Qd6', 'Polish Opening: German Defense'],
    ['b4 e5 Bb2 c5', 'Polish Opening: Wolferts Gambit'], ['b4 e5 Bb2 d6', 'Polish Opening: Czech Defense'],
    ['b4 Nf6 Bb2 g6 e4', 'Polish Opening: King\'s Indian Variation, Schiffler Attack'],
    ['b4 c6 Bb2 a5 b5', 'Polish Opening: Outflank Variation, Schuehler Gambit'], ['b4 d5 Bb2 Nf6 Nf3', 'Polish Opening, with d5'],
    ['b4 d5 Bb2 c6 a4', 'Polish Opening: Myers Variation'], ['b4 e5 Bb2 f6 b5', 'Polish Opening: Bugayev Advance Variation'],
    ['b4 e5 Bb2 f6 e4', 'Polish Opening: Tartakower Gambit'], ['b4 e6 Bb2 Nf6 b5 a6', 'Polish Opening: Queenside Defense'],
    ['b4 e6 Bb2 Nf6 b5 b6', 'Polish Opening: Queen\'s Indian Variation'], ['c3', 'Saragossa Opening'], ['c4', 'English Opening'],
    ['c4 Nc6', 'English Opening: Anglo-Lithuanian Variation'], ['c4 Nf6', 'English Opening: Anglo-Indian Defense'],
    ['c4 c6', 'English Opening: Caro-Kann Defensive System'], ['c4 e5', 'English Opening: King\'s English Variation'],
    ['c4 Nf6 Nc3', 'English Opening: Anglo-Indian Defense, Queen\'s Knight Variation'], ['c4 c5 Nf3', 'English Opening: Symmetrical Variation'],
    ['c4 c6 Nf3 d5 e3', 'R\u00e9ti Opening: Anglo-Slav Variation, Gurevich System'], ['d3', 'Mieses Opening'],
    ['d3 e5', 'Mieses Opening: Reversed Rat'], ['d3 e5 Nd2', 'Valencia Opening'], ['d3 g6 g4', 'Mieses Opening: Myers Spike Attack'],
    ['d3 c5 Nc3 Nc6 g3', 'Mieses Opening: Venezolana Variation'], ['e3', 'Van\'t Kruijs Opening'],
    ['e3 e5 Bc4 b5 Bb3', 'Van\'t Kruijs Opening: Bouncing Bishop Variation'], ['f3', 'Barnes Opening'], ['f3 e5 Kf2', 'Barnes Opening: Hammerschlag'],
    ['f3 e5 g4 Qh4#', 'Barnes Opening: Fool\'s Mate'], ['f3 f5 e4 fxe4 Nc3', 'Barnes Opening: Gedult Gambit'], ['f4', 'Bird Opening'],
    ['f4 Nh6', 'Bird Opening: Horsefly Defense'], ['f4 b5', 'Bird Opening: Myers Defense'], ['f4 d5', 'Bird Opening: Dutch Variation'],
    ['f4 e5', 'Bird Opening: From\'s Gambit'], ['f4 g5', 'Bird Opening: Hobbs Gambit'], ['f4 Nf6 c4', 'Bird Opening: Mujannah'],
    ['f4 d5 c4', 'Bird Opening: Sturm Gambit'], ['f4 d5 e4', 'Bird Opening: Williams Gambit'],
    ['f4 d5 g4', 'Bird Opening: Dutch Variation, Dudweiler Gambit'], ['f4 e5 Nc3', 'Bird Opening: From\'s Gambit, Bahr Gambit'],
    ['f4 f5 e4', 'Bird Opening: Wagner-Zwitersch Gambit'], ['f4 e5 fxe5 Nc6', 'Bird Opening: Schlechter Gambit'],
    ['f4 e5 fxe5 Ne7', 'Bird Opening: Platz Gambit'], ['f4 e5 fxe5 f6', 'Bird Opening: Lasker Gambit'],
    ['f4 f5 d4 d5', 'Bird Opening: Double Duck Formation'], ['f4 h6 Nf3 g5', 'Bird Opening: Hobbs-Zilbermints Gambit'],
    ['f4 Nf6 Nf3 g6 b4', 'Bird Opening: Batavo-Polish Attack'], ['f4 d5 Nf3 Nf6 e3 c5', 'Bird Opening: Lasker Variation'],
    ['f4 e5 fxe5 d6 exd6 Nf6', 'Bird Opening: From\'s Gambit, Langheld Gambit'], ['g3', 'Hungarian Opening'],
    ['g3 Nf6', 'Hungarian Opening: Indian Defense'], ['g3 c5', 'Hungarian Opening: Sicilian Invitation'],
    ['g3 f5', 'Hungarian Opening: Dutch Defense'], ['g3 g5', 'Hungarian Opening: Myers Defense'],
    ['g3 g6', 'Hungarian Opening: Symmetrical Variation'], ['g3 h5', 'Lasker Simul Special'], ['g3 e5 Nf3', 'Hungarian Opening: Reversed Alekhine'],
    ['g3 d5 Bg2 c5', 'Hungarian Opening: Reversed Modern Defense'], ['g3 d5 Bg2 c6', 'Hungarian Opening: Slav Formation'],
    ['g3 d5 Bg2 e6', 'Hungarian Opening: Catalan Formation'], ['g3 h5 Nf3 h4', 'Hungarian Opening: Van Kuijk Gambit'],
    ['g3 d5 Bg2 e5 b4', 'Hungarian Opening: B\u00fccker Gambit'], ['g3 e5 Nf3 e4 Nh4', 'Hungarian Opening: Reversed Norwegian Defense'],
    ['g3 f5 e4 fxe4 Qh5+ g6', 'Hungarian Opening: Pachman Gambit'], ['g4', 'Grob Opening'], ['g4 f5', 'Grob Opening: Alessi Gambit'],
    ['g4 g5', 'Grob Opening: Double Grob'], ['g4 d5 Bg2', 'Grob Opening: Grob Gambit'], ['g4 g5 f4', 'Grob Opening: Double Grob, Coca-Cola Gambit'],
    ['g4 d5 Bg2 c6', 'Grob Opening: Grob Gambit Declined'], ['g4 e5 h3 Nc6', 'Grob Opening: London Defense'],
    ['g4 d5 Bg2 Bxg4 c4', 'Grob Opening: Grob Gambit, Fritz Gambit'], ['g4 d5 Bg2 c6 g5', 'Grob Opening: Spike Attack'],
    ['g4 d5 Bg2 h5 gxh5', 'Grob Opening: Grob Gambit, Basman Gambit'], ['g4 d5 e4 dxe4 Nc3', 'Grob Opening: Zilbermints Gambit'],
    ['g4 e5 Bg2 d5 c4', 'Grob Opening: Spike, Hurst Attack'], ['g4 d5 Bg2 Bxg4 c4 d4', 'Grob Opening: Romford Countergambit'],
    ['g4 d5 e4 dxe4 Nc3 h5', 'Grob Opening: Zilbermints Gambit, Schiller Defense'], ['g4 d5 h3 e5 Bg2 c6', 'Grob Opening: Keene Defense'],
    ['h3', 'Clemenz Opening'], ['h3 e5 a3', 'Global Opening'], ['h3 h5 g4', 'Clemenz Opening: Spike Lee Gambit'],
    ['h3 d5 a3 e5', 'Creepy Crawly Formation: Classical Defense'], ['h4', 'K\u00e1das Opening'],
    ['h4 a5', 'K\u00e1das Opening: Koola-Koola Variation'], ['h4 g5', 'K\u00e1das Opening: Schneider Gambit'],
    ['h4 c5 b4', 'K\u00e1das Opening: K\u00e1das Gambit'], ['h4 d5 Rh3', 'K\u00e1das Opening: Beginner\'s Trap'],
    ['h4 d5 d4 c5 e4', 'K\u00e1das Opening: Myers Variation'], ['h4 e5 d4 exd4 c3', 'K\u00e1das Opening: K\u00e1das Gambit'],
    ['h4 f5 e4 fxe4 d3', 'K\u00e1das Opening: Steinbok Gambit'], ['Na3', 'Sodium Attack'], ['Na3 g6 g4', 'Sodium Attack: Chenoboskion Variation'],
    ['Na3 e5 Nc4 Nc6 e4 f5', 'Sodium Attack: Durkin Gambit'], ['Na3 e5 d3 Bxa3 bxa3 d5 e3 c5 Rb1', 'Sodium Attack: Celadon Variation'],
    ['Nc3', 'Van Geet Opening'], ['Nc3 b5', 'Van Geet Opening: Laroche Gambit'], ['Nc3 e5', 'Van Geet Opening: Reversed Nimzowitsch'],
    ['Nc3 Nf6 g4', 'Van Geet Opening: T\u00fcbingen Gambit'], ['Nc3 c5 Rb1', 'Van Geet Opening: Twyble Attack'],
    ['Nc3 c5 b4', 'Van Geet Opening: D\u00fcsseldorf Gambit'], ['Nc3 g6 h4', 'Van Geet Opening: Myers Attack'],
    ['Nc3 d5 f4 e5', 'Van Geet Opening: Damhaug Gambit'], ['Nc3 d5 f4 g5', 'Van Geet Opening: Warsteiner Gambit'],
    ['Nc3 e5 Nf3 Bc5', 'Van Geet Opening: Billockus-Johansen Gambit'], ['Nc3 d5 d3 Nf6 g3', 'Van Geet Opening: Venezolana Variation'],
    ['Nc3 d5 e4 dxe4 Bc4', 'Van Geet Opening: Hector Gambit'], ['Nc3 d5 e4 dxe4 d3', 'Van Geet Opening: Dunst-Perrenet Gambit'],
    ['Nc3 d5 e4 dxe4 f3', 'Van Geet Opening: Dougherty Gambit'], ['Nc3 e5 Nf3 Nc6 d4', 'Van Geet Opening: Napoleon Attack'],
    ['Nc3 e5 f4 exf4 e4', 'Van Geet Opening: Nowokunski Gambit'], ['Nc3 f5 e4 fxe4 d3', 'Van Geet Opening: Kluever Gambit'],
    ['Nc3 d5 e3 e5 d4 Bb4', 'Van Geet Opening: Sleipnir Gambit'], ['Nc3 d5 f4 d4 Ne4 c5', 'Van Geet Opening: Melleby Gambit'],
    ['Nc3 d5 f4 d4 Ne4 e5', 'Van Geet Opening: Pfeiffer Gambit'], ['Nc3 d6 f4 e5 fxe5 Nc6', 'Van Geet Opening: Hergert Gambit'],
    ['Nc3 e5 e3 d5 Qh5 Be6', 'Van Geet Opening: Hulsemann Gambit'], ['Nc3 e5 e3 d5 Qh5 Nf6', 'Van Geet Opening: Liebig Gambit'],
    ['Nh3', 'Amar Opening'], ['Nh3 d5 g3 e5 f4', 'Amar Opening: Paris Gambit'], ['Nf3', 'Zukertort Opening'], ['Nf3 Nf6', 'Zukertort Opening'],
    ['Nf3 c5', 'Zukertort Opening: Sicilian Invitation'], ['Nf3 c6', 'Zukertort Opening: Slav Invitation'], ['Nf3 d5', 'Zukertort Opening'],
    ['Nf3 d6', 'Zukertort Opening: Pirc Invitation'], ['Nf3 e5', 'Zukertort Opening: Ross Gambit'], ['Nf3 f6', 'Zukertort Opening: Arctic Defense'],
    ['Nf3 g6', 'Zukertort Opening: Kingside Fianchetto'], ['Nf3 h6', 'Zukertort Opening: Basman Defense'],
    ['Nf3 d5 Nc3', 'Zukertort Opening: Reversed Mexican Defense'], ['Nf3 d5 b3', 'Nimzo-Larsen Attack: Classical Variation'],
    ['Nf3 d5 c4', 'R\u00e9ti Opening'], ['Nf3 d5 g3', 'King\'s Indian Attack'], ['Nf3 Nf6 g3 d5', 'King\'s Indian Attack'],
    ['Nf3 d5 g3 c5 Bg2 Nc6', 'King\'s Indian Attack: French Variation'], ['Nf3 Nf6 g3 d5 Bg2 c6 O-O Bf5', 'King\'s Indian Attack, with Bf5'],
    ['Nf3 Nf6 g3 d5 Bg2 c6 O-O Bg4', 'King\'s Indian Attack: Yugoslav Variation'],
    // 1.e4: other replies (B00-B09, B20-B44)
    ['e4', 'King\'s Pawn Game'], ['e4 Nc6', 'Nimzowitsch Defense'], ['e4 Nf6', 'Alekhine Defense'], ['e4 a6', 'St. George Defense'],
    ['e4 b6', 'Owen Defense'], ['e4 c5', 'Sicilian Defense'], ['e4 d5', 'Scandinavian Defense'], ['e4 d6', 'Pirc Defense'],
    ['e4 g6', 'Modern Defense'], ['e4 Nc6 d4', 'Nimzowitsch Defense'], ['e4 c5 Bc4', 'Sicilian Defense: Bowdler Attack'],
    ['e4 c5 Nf3', 'Sicilian Defense'], ['e4 c5 c3', 'Sicilian Defense: Alapin Variation'], ['e4 d6 d4', 'Pirc Defense'],
    ['e4 Nf6 e5 Nd5', 'Alekhine Defense: Normal Variation'], ['e4 c5 Nf3 b6', 'Sicilian Defense: Katalimov Variation'],
    ['e4 c5 Nf3 e6', 'Sicilian Defense: French Variation'], ['e4 d6 d4 Nf6', 'Pirc Defense'], ['e4 g6 d4 Bg7', 'Modern Defense'],
    ['e4 Nf6 e5 Nd5 c4', 'Alekhine Defense: Two Pawns Attack'], ['e4 Nf6 e5 Nd5 d4', 'Alekhine Defense'],
    ['e4 g6 d4 Bg7 Nc3', 'Modern Defense: Standard Line'], ['e4 Nf6 e5 Nd5 c4 Nf4', 'Alekhine Defense: The Squirrel'],
    ['e4 Nf6 e5 Nd5 d4 d6', 'Alekhine Defense'], ['e4 d6 d4 Nf6 Nc3 c6', 'Czech Defense'], ['e4 d6 d4 Nf6 Nc3 g6', 'Pirc Defense'],
    ['e4 g6 d4 Bg7 Nc3 b6', 'Modern Defense: Mongredien Defense, with Nc3'], ['e4 g6 d4 Bg7 Nc3 d6', 'Modern Defense: Standard Defense'],
    ['e4 Nc6 d4 e5 dxe5 Nxe5 Nc3', 'Nimzowitsch Defense: Kennedy Variation, Keres Attack'],
    ['e4 d6 d4 Nf6 Nc3 g6 Nf3', 'Pirc Defense: Classical Variation'], ['e4 g6 d4 Bg7 Nc3 d6 Nf3', 'Modern Defense: Two Knights Variation'],
    ['e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7', 'Pirc Defense: Classical Variation'],
    // fix6 (verify5 F1): the Sicilian Kan / Taimanov rows (B41, B44) and the Pseudo-Austrian (B06)
    ['e4 g6 d4 Bg7 Nc3 d6 f4', 'Modern Defense: Pseudo-Austrian Attack'],
    ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6', 'Sicilian Defense: Kan Variation'],
    ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6', 'Sicilian Defense: Taimanov Variation'],
    ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 c4', 'Sicilian Defense: Kan Variation, Mar\u00f3czy Bind, R\u00e9ti Variation'],
    ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nb5', 'Sicilian Defense: Taimanov Variation, Sz\u00e9n Variation'],
    ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 c4 g6', 'Sicilian Defense: Kan Variation, Mar\u00f3czy Bind, Hedgehog Variation'],
    // 1.e4 c6: Caro-Kann (B10-B18)
    ['e4 c6', 'Caro-Kann Defense'], ['e4 c6 Bc4', 'Caro-Kann Defense: Hillbilly Attack'], ['e4 c6 Nc3', 'Caro-Kann Defense'],
    ['e4 c6 b3', 'Caro-Kann Defense: Euwe Attack'], ['e4 c6 b4', 'Caro-Kann Defense: Labahn Attack'],
    ['e4 c6 c4', 'Caro-Kann Defense: Accelerated Panov Attack'], ['e4 c6 d3', 'Caro-Kann Defense: Breyer Variation'],
    ['e4 c6 d4', 'Caro-Kann Defense'], ['e4 c6 g4', 'Caro-Kann Defense: Spike Variation'], ['e4 c6 Nc3 d5', 'Caro-Kann Defense'],
    ['e4 c6 c4 d5', 'Caro-Kann Defense: Accelerated Panov Attack'], ['e4 c6 c4 e5', 'Caro-Kann Defense: Accelerated Panov Attack, Open Variation'],
    ['e4 c6 d4 Na6', 'Caro-Kann Defense: De Bruycker Defense'], ['e4 c6 d4 Nf6', 'Caro-Kann Defense: Masi Variation'],
    ['e4 c6 d4 d5', 'Caro-Kann Defense'], ['e4 c6 d4 f5', 'Caro-Kann Defense: Massachusetts Defense'],
    ['e4 c6 Nc3 d5 Nf3', 'Caro-Kann Defense: Two Knights Attack'], ['e4 c6 Nc3 d5 Qf3', 'Caro-Kann Defense: Goldman Variation'],
    ['e4 c6 Nc3 d5 h3', 'Caro-Kann Defense: St. Patrick\'s Attack'], ['e4 c6 Nf3 d5 d3', 'Caro-Kann Defense: Endgame Offer'],
    ['e4 c6 b4 d5 b5', 'Caro-Kann Defense: Labahn Attack, Double Gambit'], ['e4 c6 b4 e5 Bb2', 'Caro-Kann Defense: Labahn Attack, Polish Variation'],
    ['e4 c6 c4 d5 e5', 'Caro-Kann Defense: Toikkanen Gambit'], ['e4 c6 d4 d5 Be3', 'Caro-Kann Defense: Mieses Gambit'],
    ['e4 c6 d4 d5 Nc3', 'Caro-Kann Defense'], ['e4 c6 d4 d5 Nd2', 'Caro-Kann Defense: Modern Variation'],
    ['e4 c6 d4 d5 e5', 'Caro-Kann Defense: Advance Variation'], ['e4 c6 d4 d5 exd5', 'Caro-Kann Defense: Exchange Variation'],
    ['e4 c6 d4 d5 f3', 'Caro-Kann Defense: Mar\u00f3czy Variation'],
    ['e4 c6 Nc3 d5 Nf3 Bg4', 'Caro-Kann Defense: Two Knights Attack, Mindeno Variation'],
    ['e4 c6 d4 Na6 Nc3 Nc7', 'Caro-Kann Defense: De Bruycker Defense'], ['e4 c6 d4 d5 Nc3 Nf6', 'Caro-Kann Defense: Campomanes Attack'],
    ['e4 c6 d4 d5 Nc3 b5', 'Caro-Kann Defense: Gurgenidze Counterattack'], ['e4 c6 d4 d5 Nc3 dxe4', 'Caro-Kann Defense'],
    ['e4 c6 d4 d5 Nc3 g6', 'Caro-Kann Defense: Gurgenidze System'], ['e4 c6 d4 d5 Nd2 Qb6', 'Caro-Kann Defense: Edinburgh Variation'],
    ['e4 c6 d4 d5 e5 c5', 'Caro-Kann Defense: Advance Variation, Botvinnik-Carls Defense'],
    ['e4 c6 d4 d5 exd5 cxd5', 'Caro-Kann Defense: Exchange Variation'],
    ['e4 c6 Bc4 d5 Bb3 dxe4 Qh5', 'Caro-Kann Defense: Hillbilly Attack, Schaeffer Gambit'],
    ['e4 c6 Nc3 d5 Nf3 dxe4 Ng5', 'Caro-Kann Defense: Hector Gambit'], ['e4 c6 Nc3 d5 d3 dxe4 Bg5', 'Caro-Kann Defense: Scorpion-Horus Gambit'],
    ['e4 c6 Nf3 d5 d3 dxe4 Ng5', 'Caro-Kann Defense: Dinic Gambit'], ['e4 c6 Nf3 d5 exd5 cxd5 Ne5', 'Caro-Kann Defense: Apocalypse Attack'],
    ['e4 c6 c4 d5 cxd5 cxd5 Qb3', 'Caro-Kann Defense: Accelerated Panov Attack, Van Weersel Attack'],
    ['e4 c6 d4 d5 Nc3 dxe4 Bc4', 'Caro-Kann Defense: von Hennig Gambit'], ['e4 c6 d4 d5 Nc3 dxe4 f3', 'Caro-Kann Defense: Rasa-Studier Gambit'],
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4', 'Caro-Kann Defense: Main Line'], ['e4 c6 d4 d5 Nf3 dxe4 Ng5', 'Caro-Kann Defense: Ulysses Gambit'],
    ['e4 c6 d4 d5 e5 Bf5 Nc3', 'Caro-Kann Defense: Advance Variation, Van der Wiel Attack'],
    ['e4 c6 d4 d5 e5 Bf5 Ne2', 'Caro-Kann Defense: Advance Variation, Bronstein Variation'],
    ['e4 c6 d4 d5 e5 Bf5 Nf3', 'Caro-Kann Defense: Advance Variation, Short Variation'],
    ['e4 c6 d4 d5 e5 Bf5 b4', 'Caro-Kann Defense: Advance Variation, Prins Attack'],
    ['e4 c6 d4 d5 e5 Bf5 g4', 'Caro-Kann Defense: Advance Variation, Bayonet Attack'],
    ['e4 c6 d4 d5 e5 Bf5 h4', 'Caro-Kann Defense: Advance Variation, Tal Variation'],
    ['e4 c6 d4 d5 exd5 cxd5 Bf4', 'Caro-Kann Defense: Exchange Variation'], ['e4 c6 d4 d5 exd5 cxd5 c4', 'Caro-Kann Defense: Panov Attack'],
    ['e4 c6 d4 d5 exd5 cxd5 g4', 'Caro-Kann Defense: Exchange Variation, Bulla Attack'],
    ['e4 c6 g4 d5 Nc3 dxe4 d3', 'Caro-Kann Defense: Spike Variation, Scorpion-Grob Gambit'],
    ['e4 c6 Nc3 d5 Nf3 Bg4 h3 Bh5', 'Caro-Kann Defense: Two Knights Attack, Mindeno Variation, Retreat Line'],
    ['e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3', 'Caro-Kann Defense: Two Knights Attack, Mindeno Variation, Exchange Line'],
    ['e4 c6 c4 d5 exd5 cxd5 cxd5 Nf6', 'Caro-Kann Defense: Accelerated Panov Attack, Modern Variation'],
    ['e4 c6 c4 d5 exd5 cxd5 cxd5 Qxd5', 'Caro-Kann Defense: Accelerated Panov Attack, Pseudo-Scandinavian'],
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5', 'Caro-Kann Defense: Classical Variation'],
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nd7', 'Caro-Kann Defense: Karpov Variation'],
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 h6', 'Caro-Kann Defense: Finnish Variation'],
    ['e4 c6 d4 d5 e5 Bf5 Nc3 Qb6', 'Caro-Kann Defense: Advance Variation, Van der Wiel Attack, Dreyev Defense'],
    ['e4 c6 d4 d5 exd5 cxd5 Nf3 Nc6', 'Caro-Kann Defense: Exchange Variation'],
    ['e4 c6 Nf3 d5 d3 dxe4 dxe4 Qxd1+ Kxd1', 'Caro-Kann Defense: Endgame Variation'],
    ['e4 c6 d4 d5 Bd3 Nf6 e5 Nfd7 e6', 'Caro-Kann Defense: Mieses Attack, Landau Gambit'],
    ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Bd3', 'Caro-Kann Defense: Alekhine Gambit'],
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nd7 Ng5', 'Caro-Kann Defense: Karpov Variation, Modern Variation'],
    ['e4 c6 d4 d5 e5 Bf5 c3 e6 Be2', 'Caro-Kann Defense: Advance, Short Variation'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3', 'Caro-Kann Defense: Panov Attack'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 c5', 'Caro-Kann Defense: Panov Attack, Gunderam Attack'],
    ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+ exf6', 'Caro-Kann Defense: Tartakower Variation'],
    ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+ gxf6', 'Caro-Kann Defense: Bronstein-Larsen Variation'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 Nc6', 'Caro-Kann Defense: Panov Attack, Modern Defense'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6', 'Caro-Kann Defense: Panov Attack'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 g6', 'Caro-Kann Defense: Panov Attack, Fianchetto Defense'],
    ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7', 'Caro-Kann Defense: Alien Gambit'],
    ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+ exf6 Bc4', 'Caro-Kann Defense: Forgacs Variation'],
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5 Ng3 Bg6 Nh3', 'Caro-Kann Defense: Classical Variation, Flohr Variation'],
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5 Ng3 Bg6 f4', 'Caro-Kann Defense: Classical Variation, Mar\u00f3czy Attack'],
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5 Ng3 Bg6 h4', 'Caro-Kann Defense: Classical Variation, Main Line'],
    ['e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4', 'Caro-Kann Defense: Exchange Variation, Rubinstein Variation'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Bb4', 'Caro-Kann Defense: Panov Attack, Main Line'],
    // fix6 (verify5 V5-2): the B12-B17 rows of 12 plies or fewer the table lacked (Panov / Karpov sub-lines, Maroczy Gambit)
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nd7 Ng5 Ndf6', 'Caro-Kann Defense: Karpov Variation, Modern Variation, Ivanchuk Defense'],
    ['e4 c6 d4 d5 f3 dxe4 fxe4 e5 Nf3 exd4 Bc4', 'Caro-Kann Defense: Mar\u00f3czy Variation, Mar\u00f3czy Gambit'],
    ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Ng3', 'Caro-Kann Defense: Karpov Variation, Modern Variation, Kasparov Attack'],
    ['e4 c6 d4 d5 Nd2 dxe4 Nxe4 Nd7 Bc4 Ngf6 Nxf6+ Nxf6', 'Caro-Kann Defense: Karpov Variation, Tiviakov-Fischer Attack'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 Nc6 Bg5 e6', 'Caro-Kann Defense: Panov Attack, Modern Defense, Carlsbad Line'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 Nc6 Bg5 Qa5', 'Caro-Kann Defense: Panov Attack, Modern Defense, Czerniak Line'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 Nc6 Bg5 Qb6', 'Caro-Kann Defense: Panov Attack, Modern Defense, Reifir-Spielmann Line'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 Nc6 Nf3 Bg4', 'Caro-Kann Defense: Panov Attack, Modern Defense, Mieses Line'],
    ['e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 g6 cxd5 Bg7', 'Caro-Kann Defense: Panov Attack, Fianchetto Defense, Fianchetto Gambit'],
    // 1.e4 e5 (C20-C70)
    ['e4 e5', 'King\'s Pawn Game'], ['e4 e5 Bc4', 'Bishop\'s Opening'], ['e4 e5 Ke2', 'Bongcloud Attack'], ['e4 e5 Nc3', 'Vienna Game'],
    ['e4 e5 Nf3', 'King\'s Knight Opening'], ['e4 e5 Qh5', 'King\'s Pawn Game: Wayward Queen Attack'],
    ['e4 e5 d3', 'King\'s Pawn Game: Leonardis Variation'], ['e4 e5 d4', 'Center Game'], ['e4 e5 f4', 'King\'s Gambit'],
    ['e4 e5 Nc3 Nc6', 'Vienna Game: Max Lange Defense'], ['e4 e5 Nc3 Nf6', 'Vienna Game: Falkbeer Variation'],
    ['e4 e5 Nf3 Nc6', 'King\'s Knight Opening: Normal Variation'], ['e4 e5 Nf3 Nf6', 'Petrov\'s Defense'], ['e4 e5 Nf3 d6', 'Philidor Defense'],
    ['e4 e5 Nf3 f6', 'King\'s Pawn Game: Damiano Defense'], ['e4 e5 Nf3 Nc6 Bb5', 'Ruy Lopez'], ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'],
    ['e4 e5 Nf3 Nc6 Nc3', 'Three Knights Opening'], ['e4 e5 Nf3 Nc6 d4', 'Scotch Game'],
    ['e4 e5 Nf3 Nf6 Bc4', 'Petrov\'s Defense: Italian Variation'], ['e4 e5 Nf3 Nf6 Nxe5', 'Petrov\'s Defense'],
    ['e4 e5 Nc3 Nc6 Bc4 Nf6', 'Vienna Game: Stanley Variation, Three Knights Variation'], ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'Four Knights Game'],
    ['e4 e5 Nf3 Nf6 Nxe5 d6', 'Petrov\'s Defense'], ['e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4', 'Petrov\'s Defense'],
    ['e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4', 'Petrov\'s Defense: Classical Attack'],
    ['e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 Nf6', 'Petrov\'s Defense: Classical Attack, Closed Variation'],
    // fix6 (verify5 F2): the Philidor rows (C41) of 12 plies or fewer; 1.e4 d6 2.d4 e5 3.Nf3 reaches its 3.d4 row
    ['e4 e5 Nf3 d6 Bc4', 'Philidor Defense'],
    ['e4 e5 Nf3 d6 d4', 'Philidor Defense'],
    ['e4 e5 Nf3 d6 Bc4 Be7', 'Philidor Defense'],
    ['e4 e5 Nf3 d6 Bc4 f5', 'Philidor Defense: Lopez Countergambit'],
    ['e4 e5 Nf3 d6 d4 Bd7', 'Philidor Defense: Philidor Gambit'],
    ['e4 e5 Nf3 d6 d4 Nd7', 'Philidor Defense: Hanham Variation'],
    ['e4 e5 Nf3 d6 d4 Nf6', 'Philidor Defense: Nimzowitsch Variation'],
    ['e4 e5 Nf3 d6 d4 exd4', 'Philidor Defense: Exchange Variation'],
    ['e4 e5 Nf3 d6 d4 f5', 'Philidor Defense: Philidor Countergambit'],
    ['e4 e5 Nf3 d6 Bc4 Be7 c3', 'Philidor Defense: Steinitz Variation'],
    ['e4 e5 Nf3 d6 d4 Nf6 Bc4', 'Philidor Defense: Nimzowitsch Variation, Klein Variation'],
    ['e4 e5 Nf3 d6 d4 Nf6 Ng5', 'Philidor Defense: Nimzowitsch, Locock Variation'],
    ['e4 e5 Nf3 d6 d4 Nf6 dxe5', 'Philidor Defense: Nimzowitsch Variation'],
    ['e4 e5 Nf3 d6 d4 exd4 Bc4', 'Philidor Defense: Morphy Gambit'],
    ['e4 e5 Nf3 d6 d4 exd4 Nxd4', 'Philidor Defense: Exchange Variation'],
    ['e4 e5 Nf3 d6 d4 exd4 c3', 'Philidor Defense: Bird Gambit'],
    ['e4 e5 Nf3 d6 d4 f5 Nc3', 'Philidor Defense: Philidor Countergambit, Zukertort Variation'],
    ['e4 e5 Nf3 d6 d4 Nd7 Bc4 Nb6', 'Philidor Defense: Hanham Variation, Sharp Variation'],
    ['e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7', 'Philidor Defense: Lion Variation'],
    ['e4 e5 Nf3 d6 d4 Bg4 dxe5 Nd7', 'Philidor Defense: Albin-Blackburne Gambit'],
    ['e4 e5 Nf3 d6 d4 exd4 Qxd4 Bd7', 'Philidor Defense: Boden Variation'],
    ['e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6', 'Philidor Defense: Exchange Variation'],
    ['e4 e5 Nf3 d6 d4 exd4 Nxd4 g6', 'Philidor Defense: Larsen Variation'],
    ['e4 e5 Nf3 d6 d4 Nd7 Bc4 c6 c3', 'Philidor Defense: Hanham Variation, Delmar Variation'],
    ['e4 e5 Nf3 d6 d4 Nd7 Bc4 c6 O-O', 'Philidor Defense: Hanham Variation, Krause Variation'],
    ['e4 e5 Nf3 d6 d4 Nd7 Bc4 c6 Nc3', 'Philidor Defense: Hanham Variation, Schlechter Variation'],
    ['e4 e5 Nf3 d6 d4 Nd7 Bc4 c6 Ng5', 'Philidor Defense: Hanham, Kmoch Variation'],
    ['e4 e5 Nf3 d6 d4 Nd7 Nc3 Ngf6 g4', 'Philidor Defense: Lion Variation, Shirov Gambit'],
    ['e4 e5 Nf3 d6 d4 Nf6 dxe5 Nxe4 Qd5', 'Philidor Defense: Nimzowitsch Variation, Rellstab Variation'],
    ['e4 e5 Nf3 d6 d4 Nf6 dxe5 Nxe4 Nbd2', 'Philidor Defense: Nimzowitsch Variation, Sokolsky Variation'],
    ['e4 e5 Nf3 d6 d4 exd4 Nxd4 d5 exd5', 'Philidor Defense: Paulsen Attack'],
    ['e4 e5 Nf3 d6 d4 Nd7 Bc4 c6 O-O Be7 dxe5', 'Philidor Defense: Hanham Variation, Steiner Variation'],
    ['e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 Bxf7+', 'Philidor Defense: Lion Variation, Bishop Sacrifice'],
    ['e4 e5 Nf3 d6 d4 f5 Bc4 exd4 Ng5 Nh6 Nxh7', 'Philidor Defense: Lopez Countergambit, Jaenisch Variation'],
    ['e4 e5 Nf3 d6 d4 f5 dxe5 fxe4 Ng5 d5 e6', 'Philidor Defense: Philidor Countergambit, del Rio Attack'],
    ['e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O h6', 'Philidor Defense: Lion Variation, Lion\'s Claw, with Bc4 and h6'],
    ['e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Be2 Be7 O-O c6', 'Philidor Defense: Lion Variation, Lion\'s Claw, with Be2 and c6'],
    // 1.e4 e6: French (C00-C17)
    ['e4 e6', 'French Defense'], ['e4 e6 d4', 'French Defense: Normal Variation'], ['e4 e6 d4 c5', 'French Defense: Franco-Sicilian Defense'],
    ['e4 e6 d4 d5', 'French Defense'], ['e4 e6 d4 d5 Nc3', 'French Defense: Paulsen Variation'],
    ['e4 e6 d4 d5 Nd2', 'French Defense: Tarrasch Variation'], ['e4 e6 d4 d5 Nc3 Bb4', 'French Defense: Winawer Variation'],
    ['e4 e6 d4 d5 Nc3 Nc6', 'French Defense: Hecht-Reefschl\u00e4ger Variation'], ['e4 e6 d4 d5 Nc3 Nf6', 'French Defense: Classical Variation'],
    ['e4 e6 d4 d5 Nc3 c5', 'French Defense: Marshall Gambit'], ['e4 e6 d4 d5 Nc3 dxe4', 'French Defense: Rubinstein Variation'],
    ['e4 e6 d4 d5 Nd2 Nc6', 'French Defense: Tarrasch Variation, Guimard Defense'],
    ['e4 e6 d4 d5 Nc3 Bb4 Bd2', 'French Defense: Winawer Variation, Fingerslip Variation'],
    ['e4 e6 d4 d5 Nc3 Bb4 Ne2', 'French Defense: Winawer Variation, Alekhine-Mar\u00f3czy Gambit'],
    ['e4 e6 d4 d5 Nc3 Bb4 e5', 'French Defense: Winawer Variation, Advance Variation'],
    ['e4 e6 d4 d5 Nc3 Nf6 Bd3', 'French Defense: Classical Variation, Swiss Variation'],
    ['e4 e6 d4 d5 Nc3 Nf6 Bg5', 'French Defense, Classical, 4. Bg5'],
    ['e4 e6 d4 d5 Nc3 Nf6 e5', 'French Defense: Classical Variation, Steinitz Variation'],
    ['e4 e6 d4 d5 Nc3 Bb4 e5 c5', 'French Defense: Winawer Variation, Advance Variation'],
    ['e4 e6 d4 d5 Nc3 Nf6 Bg5 Bb4', 'French Defense: McCutcheon Variation'],
    ['e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7', 'French Defense: Classical Variation, Normal Variation'],
    ['e4 e6 d4 d5 Nc3 dxe4 Nxe4 e5', 'French Defense: Rubinstein Variation, Ellis Gambit'],
    ['e4 e6 d4 d5 Nc3 Bb4 Ne2 Nf6 Bg5', 'French Defense: McCutcheon Variation, Wolf Gambit'],
    ['e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3', 'French Defense: Winawer Variation, Advance Variation'],
    ['e4 e6 d4 d5 Nc3 Nf6 Bg5 Bb4 e5', 'French Defense: McCutcheon Variation, Advance Variation'],
    ['e4 e6 d4 d5 Nc3 Nf6 Bg5 dxe4 Nxe4 Be7', 'French Defense: Classical Variation'],
    // 1.d4: other replies (A40-A44, A80-A82, Englund, Benoni, Modern)
    ['d4', 'Queen\'s Pawn Game'], ['d4 Nc6', 'Mikenas Defense'], ['d4 b5', 'Polish Defense'], ['d4 b6', 'English Defense'],
    ['d4 c5', 'Benoni Defense: Old Benoni'], ['d4 d6', 'Queen\'s Pawn Game'], ['d4 e5', 'Englund Gambit'], ['d4 e6', 'Horwitz Defense'],
    ['d4 f5', 'Dutch Defense'], ['d4 g5', 'Borg Defense: Borg Gambit'], ['d4 g6', 'Queen\'s Pawn Game: Modern Defense'],
    ['d4 c5 d5', 'Benoni Defense: Old Benoni'], ['d4 c5 dxc5', 'Benoni Defense: Benoni Gambit Accepted'], ['d4 d6 c4', 'Old Indian Defense'],
    ['d4 e5 Nf3', 'Englund Gambit Declined: Reversed Alekhine'], ['d4 e5 d5', 'Englund Gambit Declined'],
    ['d4 e5 e3', 'Englund Gambit Declined: Reversed French'], ['d4 f5 Nc3', 'Dutch Defense: Raphael Variation'],
    ['d4 c5 d5 Nf6', 'Benoni Defense: Benoni-Indian Defense'], ['d4 c5 d5 d6', 'Benoni Defense: Old Benoni'],
    ['d4 c5 d5 e5', 'Benoni Defense: Old Benoni'], ['d4 c6 c4 d6', 'Queen\'s Pawn Game: Anglo-Slav Opening'],
    ['d4 e5 Nf3 e4', 'Englund Gambit Declined: Reversed Krebs'], ['d4 e5 dxe5 Qh4', 'Englund Gambit: Mosquito Gambit'],
    ['d4 e5 dxe5 d6', 'Englund Gambit: Hartlaub-Charlick Gambit'], ['d4 e5 dxe5 f6', 'Englund Gambit: Soller Gambit'],
    ['d4 e6 c4 b6', 'English Defense'], ['d4 f5 Nc3 d5', 'Queen\'s Pawn Game: Veresov Attack, Dutch System'],
    ['d4 f5 e4 fxe4', 'Dutch Defense: Staunton Gambit Accepted'], ['d4 e5 Nf3 e4 Ne5', 'Englund Gambit Declined: Reversed Mokele Mbembe'],
    ['d4 e5 Nf3 e4 Ng1', 'Englund Gambit Declined: Reversed Brooklyn'], ['d4 c5 d5 Nf6 Nc3 Qa5', 'Benoni Defense: Woozle'],
    ['d4 e5 d5 Bc5 e4 Qh4', 'Englund Gambit Declined: Diemer Counterattack'], ['d4 e5 dxe5 Nc6 Nf3 Bc5', 'Englund Gambit: Felbecker Gambit'],
    ['d4 e5 dxe5 Nc6 Nf3 Nge7', 'Englund Gambit: Zilbermints Gambit'], ['d4 e5 dxe5 Nc6 Nf3 Qe7', 'Englund Gambit: Main Line'],
    ['d4 e5 dxe5 Nc6 Nf3 f6', 'Englund Gambit: Soller Gambit Deferred'], ['d4 g6 c4 Bg7 Nc3 d6', 'Modern Defense'],
    ['d4 e5 dxe5 Nc6 Nf3 Qe7 Qd5', 'Englund Gambit: Stockholm Variation'],
    // fix6 (verify5 V5-1): the A43 / A44 rows the table lacked; the Semi-Benoni is 3...d6 last (2...d6 3.e4 e5 keeps e.p.: not it)
    ['d4 c5 b4', 'Benoni Defense: Zilbermints-Benoni Gambit'],
    ['d4 c5 dxc5 Na6', 'Benoni Defense: Benoni Gambit, Schlenker Defense'],
    ['d4 c5 dxc5 b6', 'Benoni Defense: Cormorant Gambit'],
    ['d4 c5 d5 Na6', 'Benoni Defense: Snail Variation'],
    ['d4 c5 d5 f5', 'Benoni Defense: Old Benoni, Mujannah Formation'],
    ['d4 c5 c4 cxd4 e3', 'Queen\'s Pawn Game: Liedmann Gambit'],
    ['d4 c5 Nf3 cxd4 b4', 'Benoni Defense: Zilbermints-Benoni Gambit'],
    ['d4 c5 d5 Nf6 Nf3', 'Benoni Defense: Benoni-Indian Defense, Kingside Move Order'],
    ['d4 c5 d5 f5 e4', 'Benoni Defense: Benoni-Staunton Gambit'],
    ['d4 c5 Nf3 cxd4 b4 e5', 'Benoni Defense: Zilbermints-Benoni Gambit, Tamarkin Countergambit'],
    ['d4 c5 d5 d6 Nc3 g6', 'Benoni Defense: Old Benoni, Schmid Variation'],
    ['d4 c5 d5 e5 e4 d6', 'Benoni Defense: Semi-Benoni'],
    // 1.d4 Nf6 (A45-A53, D00-D01 transpositions, E10, E60-E70)
    ['d4 Nf6', 'Indian Defense'], ['d4 Nf6 Bf4', 'Indian Defense: Accelerated London System'], ['d4 Nf6 Bg5', 'Trompowsky Attack'],
    ['d4 Nf6 Nf3', 'Indian Defense: Knights Variation'], ['d4 Nf6 c4', 'Indian Defense: Normal Variation'],
    ['d4 Nf6 d5', 'Indian Defense: Pawn Push Variation'], ['d4 Nf6 e4', 'Indian Defense: Omega Gambit'], ['d4 Nf6 f3', 'Paleface Attack'],
    ['d4 Nf6 g3', 'Indian Defense: Tartakower Attack'], ['d4 Nf6 g4', 'Indian Defense: Gibbins-Weidenhagen Gambit'],
    ['d4 Nf6 Nc3 c5', 'Indian Defense: Reversed Chigorin Defense'], ['d4 Nf6 Nc3 d5', 'Queen\'s Pawn Game: Chigorin Variation'],
    ['d4 Nf6 Nc3 e5', 'Indian Defense: Maddigan Gambit'], ['d4 Nf6 Nd2 e5', 'Indian Defense: Lazard Gambit'],
    ['d4 Nf6 Nf3 d6', 'Indian Defense: Wade-Tartakower Defense'], ['d4 Nf6 Nf3 g6', 'East Indian Defense'], ['d4 Nf6 c4 c5', 'Benoni Defense'],
    ['d4 Nf6 c4 c6', 'Slav Indian'], ['d4 Nf6 c4 d6', 'Old Indian Defense'],
    ['d4 Nf6 g4 Nxg4', 'Indian Defense: Gibbins-Weidenhagen Gambit Accepted'],
    ['d4 Nf6 g4 e5', 'Indian Defense: Gibbins-Weidenhagen Gambit, Oshima Defense'], ['d4 Nf6 Nc3 d5 Bg5', 'Richter-Veresov Attack'],
    ['d4 Nf6 Nc3 d5 Qd3', 'Amazon Attack: Siberian Attack'], ['d4 Nf6 Nc3 d5 e4', 'Queen\'s Pawn Game: H\u00fcbsch Gambit'],
    ['d4 Nf6 Nf3 e6 Bf4', 'Indian Defense: London System'], ['d4 Nf6 Nf3 g6 Bf4', 'London System'], ['d4 Nf6 c4 e6 Qb3', 'Indian Defense'],
    ['d4 Nf6 c4 g6 Nc3', 'King\'s Indian Defense'], ['d4 Nf6 f3 d5 Nc3', 'Queen\'s Pawn Game: Veresov, Richter Attack'],
    ['d4 Nf6 f3 d5 e4', 'Indian Defense: Paleface Attack, Blackmar-Diemer Gambit Deferred'], ['d4 Nf6 f3 d5 g4', 'Indian Defense: Gedult Attack'],
    ['d4 Nf6 Nc3 d5 Bg5 Bf5', 'Richter-Veresov Attack'], ['d4 Nf6 Nc3 d5 Bg5 Ne4', 'Richter-Veresov Attack: Boyce Defense'],
    ['d4 Nf6 Nc3 d5 Bg5 Bf5 Bxf6', 'Richter-Veresov Attack: Veresov Variation'],
    ['d4 Nf6 Nc3 d5 Bg5 Bf5 f3', 'Richter-Veresov Attack: Richter Variation'],
    ['d4 Nf6 Nc3 d5 Bg5 Nbd7 Nf3', 'Richter-Veresov Attack: Two Knights System'],
    ['d4 Nf6 Nf3 e6 Nc3 d5 Bg5', 'Queen\'s Pawn Game: Veresov Attack, Classical Defense'],
    ['d4 Nf6 c4 g6 Nc3 Bg7 e4', 'King\'s Indian Defense: Normal Variation'],
    ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'King\'s Indian Defense: Normal Variation'],
    ['d4 Nf6 Nc3 d5 Bg5 c5 Bxf6 gxf6 e4 dxe4 d5', 'Richter-Veresov Attack: Malich Gambit'],
    // fix6 (verify5 F1): E10 (Anti-Nimzo-Indian, Dzindzi, Dory, Blumenfeld)
    ['d4 Nf6 c4 e6 Nf3', 'Indian Defense: Anti-Nimzo-Indian'],
    ['d4 Nf6 c4 e6 Nf3 a6', 'Indian Defense: Dzindzi-Indian Defense'],
    ['d4 Nf6 c4 e6 Nf3 Ne4', 'Indian Defense: D\u00f6ry Indian'],
    ['d4 Nf6 c4 e6 Nf3 c5 d5 b5', 'Blumenfeld Countergambit'],
    ['d4 Nf6 c4 e6 Nf3 c5 d5 b5 Bg5', 'Blumenfeld Countergambit: Duz-Khotimirsky Variation'],
    ['d4 Nf6 c4 e6 Nf3 c5 d5 b5 dxe6 fxe6 cxb5 d5', 'Blumenfeld Countergambit Accepted'],
    ['d4 Nf6 c4 e6 Nf3 c5 d5 b5 Bg5 exd5 cxd5 h6', 'Blumenfeld Countergambit: Spielmann Variation'],
    // 1.d4 d5 (D00-D20, D30)
    ['d4 d5', 'Queen\'s Pawn Game'], ['d4 d5 Bf4', 'Queen\'s Pawn Game: Accelerated London System'],
    ['d4 d5 Bg5', 'Queen\'s Pawn Game: Levitsky Attack'], ['d4 d5 Nc3', 'Queen\'s Pawn Game: Chigorin Variation'],
    ['d4 d5 Nf3', 'Queen\'s Pawn Game: Zukertort Variation'], ['d4 d5 c4', 'Queen\'s Gambit'], ['d4 d5 e3', 'Queen\'s Pawn Game'],
    ['d4 d5 e4', 'Blackmar-Diemer Gambit'], ['d4 d5 f4', 'Queen\'s Pawn Game: Mason Attack'], ['d4 d5 g4', 'Queen\'s Pawn Game: Zurich Gambit'],
    ['d4 d5 Bf4 c5', 'Queen\'s Pawn Game: Accelerated London System, Steinitz Countergambit'],
    ['d4 d5 Bg5 Bg4', 'Queen\'s Pawn Game: Levitsky Attack, Welling Variation'],
    ['d4 d5 Nc3 Bf5', 'Queen\'s Pawn Game: Chigorin Variation, Alburt Defense'],
    ['d4 d5 Nc3 Bg4', 'Queen\'s Pawn Game: Chigorin Variation, Anti-Veresov'],
    ['d4 d5 Nc3 c5', 'Queen\'s Pawn Game: Chigorin Variation, Irish Gambit'],
    ['d4 d5 Nc3 e5', 'Queen\'s Pawn Game: Chigorin Variation, Shaviliuk Gambit'], ['d4 d5 Nc3 e6', 'Queen\'s Pawn Game: Chigorin Variation'],
    ['d4 d5 Nc3 h5', 'Queen\'s Pawn Game: Chigorin Variation, Shropshire Defense'], ['d4 d5 Nf3 Nc6', 'Queen\'s Pawn Game: Chigorin Variation'],
    ['d4 d5 Nf3 Nf6', 'Queen\'s Pawn Game: Symmetrical Variation'], ['d4 d5 Nf3 c5', 'Queen\'s Pawn Game: Krause Variation'],
    ['d4 d5 c4 Nc6', 'Queen\'s Gambit Declined: Chigorin Defense'], ['d4 d5 c4 Nf6', 'Queen\'s Gambit Declined: Marshall Defense'],
    ['d4 d5 c4 c6', 'Slav Defense'], ['d4 d5 c4 dxc4', 'Queen\'s Gambit Accepted'], ['d4 d5 c4 e5', 'Queen\'s Gambit Declined: Albin Countergambit'],
    ['d4 d5 c4 e6', 'Queen\'s Gambit Declined'], ['d4 d5 e3 Nf6', 'Queen\'s Pawn Game'],
    ['d4 d5 Bf4 c5 dxc5', 'Queen\'s Pawn Game: Accelerated London System, Steinitz Countergambit Accepted'],
    ['d4 d5 Nc3 Nf6 Bf4', 'Rapport-Jobava System'], ['d4 d5 Nc3 e6 Bf4', 'Rapport-Jobava System, with e6'],
    ['d4 d5 Nf3 Nf6 Bf4', 'Queen\'s Pawn Game: London System'], ['d4 d5 Nf3 Nf6 Bg5', 'Queen\'s Pawn Game: Torre Attack'],
    ['d4 d5 Nf3 Nf6 e3', 'Queen\'s Pawn Game: Colle System'], ['d4 d5 Nf3 Nf6 g3', 'Queen\'s Pawn Game: Symmetrical Variation, Pseudo-Catalan'],
    ['d4 d5 c4 c6 Nc3', 'Slav Defense'], ['d4 d5 c4 c6 Nf3', 'Slav Defense: Modern Line'], ['d4 d5 c4 c6 cxd5', 'Slav Defense: Exchange Variation'],
    ['d4 d5 c4 c6 e4', 'Slav Defense: Diemer Gambit'], ['d4 d5 e3 Nf6 Bd3', 'Queen\'s Pawn Game: Stonewall Attack'],
    ['d4 d5 Nc3 Nf6 Bf4 e6', 'Rapport-Jobava System'], ['d4 d5 Nc3 Nf6 Bf4 g6', 'Rapport-Jobava System'],
    ['d4 d5 Nf3 Nf6 e3 e6', 'Queen\'s Pawn Game: Colle System'], ['d4 d5 Nf3 e6 Bf4 Nf6', 'Queen\'s Pawn Game: London System, with e6'],
    ['d4 d5 c4 c6 Nc3 dxc4', 'Slav Defense'], ['d4 d5 e4 dxe4 Nc3 Nf6', 'Blackmar-Diemer Gambit'],
    ['d4 d5 e4 dxe4 Nc3 e5', 'Blackmar-Diemer Gambit: Lemberger Countergambit'], ['d4 d5 Nf3 Nf6 Bf4 c5 e3', 'Queen\'s Pawn Game: London System'],
    ['d4 d5 Nf3 Nf6 e3 e6 Bd3', 'Queen\'s Pawn Game: Colle System'], ['d4 d5 Nf3 Nf6 e3 e6 b3', 'Queen\'s Pawn Game: Colle System'],
    ['d4 d5 c4 c6 Nc3 dxc4 e4', 'Slav Defense: Slav Gambit, Alekhine Attack'], ['d4 d5 c4 c6 Nf3 Nf6 Bg5', 'Slav Defense: Bonet Gambit'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nbd2', 'Slav Defense: Breyer Variation'], ['d4 d5 c4 c6 Nf3 Nf6 Nc3', 'Slav Defense: Three Knights Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 e3', 'Slav Defense: Quiet Variation'],
    ['d4 d5 e4 dxe4 Nc3 e5 dxe5', 'Blackmar-Diemer Gambit: Lemberger Countergambit, Endgame Variation'],
    ['d4 d5 Nf3 Nf6 g3 c6 Bg2 Bg4', 'Queen\'s Pawn Game: Symmetrical Variation, Pseudo-Catalan'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4', 'Slav Defense: Two Knights Attack'], ['d4 d5 c4 c6 Nf3 Nf6 cxd5 cxd5', 'Slav Defense: Exchange Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 e3 Bg4', 'Slav Defense: Quiet Variation, Pin Defense'],
    ['d4 d5 e4 dxe4 Nc3 Nf6 f3 Nc6', 'Blackmar-Diemer Gambit Declined: Lamb Defense'],
    ['d4 d5 e4 dxe4 Nc3 Nf6 f3 c6', 'Blackmar-Diemer Gambit Declined: O\'Kelly Defense'],
    ['d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3', 'Blackmar-Diemer Gambit Accepted'], ['d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2', 'Queen\'s Pawn Game: London System'],
    ['d4 d5 Nf3 c5 e3 Nf6 Nbd2 e6 b3', 'Queen\'s Pawn Game: Zukertort Variation'], ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e4', 'Slav Defense: Geller Gambit'],
    ['d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Qxf3', 'Blackmar-Diemer Gambit Accepted: Ryder Gambit'],
    ['d4 d5 Nf3 Nf6 e3 e6 b3 c5 Bb2 Nc6', 'Queen\'s Pawn Game: Colle System'],
    ['d4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6', 'Slav Defense: Quiet Variation, Schallopp Defense'],
    ['d4 d5 c4 c6 Nf3 Nf6 g3 dxc4 Bg2 g6', 'Slav Defense: Modern Line'],
    ['d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3 e6', 'Blackmar-Diemer Gambit Accepted: Euwe Defense'],
    ['d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2 e6 c3', 'Queen\'s Pawn Game: London System'],
    ['d4 d5 Nf3 Nf6 e3 e6 b3 c5 Bb2 Nc6 Bd3', 'Queen\'s Pawn Game: Colle System'],
    ['d4 d5 Nf3 Nf6 e3 e6 b3 c5 Bb2 Nc6 Nbd2', 'Queen\'s Pawn Game: Colle System'],
    ['d4 d5 Nf3 Nf6 g3 c6 Bg2 Bg4 O-O Nbd7 c4', 'Slav Defense: Modern Line'], ['d4 d5 c4 c6 Nf3 Nf6 g3 Bg4 Bg2 e6 O-O', 'Slav Defense: Modern Line'],
    // fix6 (verify5 F1): the Slav rows (D15-D17) of 12 plies or fewer (Chebanenko, Alapin, Czech, ...)
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 a6', 'Slav Defense: Chebanenko Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 g6', 'Slav Defense: Schlechter Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 Qb6', 'Slav Defense: S\u00fcchting Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4', 'Slav Defense: Alapin Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e3', 'Slav Defense: Alekhine Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 a6 c5', 'Slav Defense: Chebanenko Variation, Advance System'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Na6', 'Slav Defense: Smyslov Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 e6', 'Slav Defense: Soultanbeieff Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bg4', 'Slav Defense: Steiner Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5', 'Slav Defense: Czech Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 a6 e3 Bf5', 'Slav Defense: Chebanenko Variation'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e4 b5 e5', 'Slav Defense: Geller Gambit'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 Nh4', 'Slav Defense: Czech Variation, Bled Attack'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 Ne5', 'Slav Defense: Czech Variation, Krause Attack'],
    ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 Ne5 e6', 'Slav Defense: Czech Variation, Wiesbaden Variation']
  ];
  // chess.com's words in a variation lose Lichess's hyphens and apostrophes
  // (fix5: Lichess writes "Slav Indian" with no hyphen, A50; "Anglo-Slav" A40, "Anglo-Lithuanian" A10, "Pseudo-Catalan" D02,
  // "Mar\u00f3czy" B12 / C15, "Gr\u00fcnfeld" A16 / E60, "Hecht-Reefschl\u00e4ger" C10)
  var CC_VAR_FIX = [['Caro Kann', 'Caro-Kann'], ['Anglo Indian', 'Anglo-Indian'], ['Botvinnik Carls', 'Botvinnik-Carls'], ['Semi Benoni', 'Semi-Benoni'],
    ['Benoni Indian', 'Benoni-Indian'], ['Spielmann Indian', 'Spielmann-Indian'], ['Smith Morra', 'Smith-Morra'],
    ['Alekhine Chatard', 'Alekhine-Chatard'], ['Albin Chatard', 'Albin-Chatard'], ['Nimzo Indian', 'Nimzo-Indian'], ['Bogo Indian', 'Bogo-Indian'],
    ['Semi Slav', 'Semi-Slav'], ['Richter Rauzer', 'Richter-Rauzer'], ['Anglo Slav', 'Anglo-Slav'], ['Anglo Lithuanian', 'Anglo-Lithuanian'],
    ['Pseudo Catalan', 'Pseudo-Catalan'], ['Maroczy', 'Mar\u00f3czy'], ['Alekhine Mar\u00f3czy', 'Alekhine-Mar\u00f3czy'], ['Grunfeld', 'Gr\u00fcnfeld'],
    ['Reefschlager', 'Reefschl\u00e4ger'], ['Hecht Reefschl\u00e4ger', 'Hecht-Reefschl\u00e4ger'], ['Kings', 'King\'s'], ['Queens', 'Queen\'s']]
    .map(([a, b])=> [new RegExp('\\b'+a+'\\b', 'g'), b]);
  // chess.com drops the last word of Lichess's head variation before a sub-variation ("Advance Botvinnik-Carls Defense" is
  // Lichess's "Advance Variation, Botvinnik-Carls Defense"): family -> [chess.com's head, Lichess's head(, the heads under it)],
  // so the variation rows merge across sites (verify3 N2; the user's most-played lines)
  var CC_VAR_HEAD = {
    'Caro-Kann Defense': [['Advance', 'Advance Variation'], ['Two Knights', 'Two Knights Attack', [['Mindeno', 'Mindeno Variation']]],
      ['Exchange', 'Exchange Variation'], ['Accelerated Panov', 'Accelerated Panov Attack']],
    'French Defense': [['Winawer', 'Winawer Variation'], ['Advance', 'Advance Variation'], ['Exchange', 'Exchange Variation'], ['Tarrasch', 'Tarrasch Variation']],
    'Queen\'s Pawn Game': [['Chigorin', 'Chigorin Variation'], ['Accelerated London', 'Accelerated London System']],
    // fix5: no Lichess row is a Pirc "Main Line" (b.tsv B07-B09): the position names it
    'Pirc Defense': [['Main Line', '']]
  };
  var CC_VARIANTS = { chess:'standard', chess960:'chess960', kingofthehill:'kingOfTheHill', threecheck:'threeCheck', crazyhouse:'crazyhouse', bughouse:'bughouse', oddschess:'fromPosition' };
  var CC_STATUS = { checkmated:'mate', resigned:'resign', timeout:'outoftime', abandoned:'abandoned', agreed:'draw', repetition:'repetition', stalemate:'stalemate',
    insufficient:'insufficientMaterialClaim', '50move':'fiftyMove', timevsinsufficient:'timeVsInsufficient', kingofthehill:'variantEnd', threecheck:'variantEnd', bughousepartnerlose:'variantEnd' };
  var CC_GEN = 0;             // bumped by an account change / Forget / blocked: late answers of an older run are dropped
  var CC = { user:'', name:'', at:0, offer:'', via:'',
    months:new Map(),         // 'YYYY/MM' -> { at, final, c:[compact], g:[normalized], skip }
    games:[], byId:new Map(), people:0, archives:null, archAt:0, canonAt:0,
    read:false, readP:null, shown:false, runGen:-1, again:false, force:false, loadedAny:false,
    phase:'',                 // '' | 'loading' | 'waiting' | 'error' | 'offline'
    checking:'', nf:'', err:null, retryAt:0, prog:{ done:0, total:0, cur:'' },
    mem:false, blocked:false, cspAt:0, note:'', noteKind:'', doneAt:0, unkept:false, quiet:false, loud:false, runForce:false, retryForce:false,
    stats:{ requests:0, normalized:0, slices:0, maxSliceMs:0 } };
  var CC_LS = [], ccFireT = 0, ccFireLast = 0, ccWaitT = 0, ccWaitRes = null, ccTickT = 0, ccDoneT = 0;
  var ccNetAc = null, ccNetEnd = 0, ccNetTail = Promise.resolve(), ccLockAc = null, ccDbP = null, CC_POS = null, CC_POS_MEMO = new Map();
  var ccHas0 = Object.prototype.hasOwnProperty;

  // ---- the contracts (SPEC 1) ----
  function ccUser(){ return CC.user; }
  function ccName(){ return CC.user ? (CC.name || CC.user) : ''; }
  function ccGames(){ return CC.games; }
  function ccHas(id){ return CC.byId.has(id); }
  function ccGameById(id){ return CC.byId.get(id) || null; }
  function ccIsId(id){ return typeof id==='string' && CC_ID_RE.test(id); }
  function ccGameUrl(id){
    if(!ccIsId(id)) return null;
    return id.charAt(3)==='d' ? 'https://www.chess.com/game/daily/'+id.slice(4) : 'https://www.chess.com/game/live/'+id.slice(3);
  }
  function ccSiteOf(g){ return g && ccIsId(g.id) ? 'cc' : 'li'; }
  function ccLiName(){ let n = ''; try{ n = String(GH_STATE.username || ''); }catch(e){ n = ''; } return /^[A-Za-z0-9_-]{3,25}$/.test(n) ? n : ''; }
  function ccOfferHidden(){ return CC.offer==='hide'; }
  function ccHideOffer(){ CC.offer = 'hide'; ccWriteSetting(); ccFire('user'); }
  function ccMonthLabel(ym){ return CC_YM_RE.test(String(ym || '')) ? CC_MON[Number(ym.slice(5, 7)) - 1]+' '+ym.slice(0, 4) : ''; }
  function ccValidName(text){
    let s = String(text==null ? '' : text).trim();
    const m = /^(?:https?:\/\/)?(?:www\.)?chess\.com\/member\/([^\/?#\s]+)\/?(?:[?#]\S*)?$/i.exec(s);
    if(m) s = m[1];
    if(s.charAt(0)==='@') s = s.slice(1);
    return /^[A-Za-z0-9_-]{3,25}$/.test(s) ? s : null;
  }
  function ccState(){
    if(CC.blocked) return 'blocked';
    if(CC.checking) return 'checking';
    if(!CC.user) return 'off';
    if(CC.phase==='waiting' || CC.phase==='error' || CC.phase==='offline') return CC.phase;
    if(CC.phase==='loading' || !CC.read) return 'loading';
    return 'ready';
  }
  function ccFinal(){ const L = CC.archives; return !!L && L.every(ym=> CC.months.has(ym)); }
  function ccProgress(){
    return { done:CC.prog.done, total:CC.prog.total, cur:CC.prog.cur || '', n:CC.people, phase:ccState(), retryAt:CC.retryAt, mem:CC.mem, final:ccFinal(),
      quiet:CC.quiet, reading:!!CC.user && !CC.read };
  }
  function ccNum(n){ return n.toLocaleString('en-US'); }
  // "in 1 minute" / "in 30 seconds" (the nominal wait: tests shorten the real one)
  function ccIn(at){
    const ms = Math.max(0, (at - Date.now()) / (CC_WAIT_SCALE || 1));
    if(ms > 95000){ const m = Math.round(ms / 60000); return 'in '+m+' minutes'; }
    if(ms > 50000 && ms <= 61000) return 'in 1 minute';
    return 'in '+Math.max(5, Math.ceil(ms / 5000 - 1e-9) * 5)+' seconds';
  }
  function ccSay(text, kind){ CC.note = text || ''; CC.noteKind = text ? (kind || 'info') : ''; }
  // asReady: the words as they'll be when the run under way ends well (Game History's quiet look, ghCcSig)
  function ccMessage(asReady){
    if(CC.blocked) return { text:CC_MSG.blocked, kind:'error' };
    if(CC.note) return { text:CC.note, kind:CC.noteKind };
    if(!CC.user) return { text:'', kind:'' };
    const s = asReady ? 'ready' : ccState(), n = CC.people, e = CC.err || {};
    if(s==='waiting'){
      const w = ccIn(CC.retryAt);
      if(e.kind==='429') return { text:'Chess.com asked Chess Arcade to slow down. Trying again '+w+'.', kind:'info' };
      if(e.kind==='http') return { text:'Chess.com didn\u2019t answer (error '+e.status+'). Trying again '+w+'.', kind:'info' };
      return { text:'Couldn\u2019t reach chess.com. Trying again '+w+'.', kind:'info' };
    }
    if(s==='error'){
      if(e.kind==='gone') return { text:'Chess.com has no player named '+ccName()+' anymore. The games already on this device are still listed.', kind:'error' };
      return { text:e.ym ? 'Couldn\u2019t load your chess.com games from '+ccMonthLabel(e.ym)+' back.' : 'Couldn\u2019t load your chess.com games.', kind:'error' };
    }
    if(s==='offline') return n ? { text:'You\u2019re offline: showing the '+ccNum(n)+' chess.com game'+(n===1 ? '' : 's')+' saved on this device.', kind:'info' }
      : { text:'You\u2019re offline. Your chess.com games load when you\u2019re back online.', kind:'info' };
    if(s==='loading') return CC.prog.cur ? { text:'Loading chess.com games: '+ccMonthLabel(CC.prog.cur)+', '+ccNum(n)+' so far\u2026', kind:'info' }
      : { text:'Loading your chess.com games\u2026', kind:'info' };
    if(CC.unkept) return { text:CC_MSG.unkept, kind:'error' };
    if(CC.doneAt && Date.now() - CC.doneAt < CC_DONE_MS && n) return { text:n===1 ? 'Your chess.com game is loaded.' : 'All '+ccNum(n)+' chess.com games are loaded.', kind:'info' };
    if(CC.mem) return { text:CC_MSG.mem, kind:'info' };
    return { text:'', kind:'' };
  }
  // fn({kind:'games'|'state'|'user'}); 'games' at most every 400 ms while months arrive
  function ccOnChange(fn){
    if(typeof fn==='function') CC_LS.push(fn);
    return ()=>{ const i = CC_LS.indexOf(fn); if(i>=0) CC_LS.splice(i, 1); };
  }
  function ccEmit(kind){ CC_LS.slice().forEach(fn=>{ try{ fn({ kind }); }catch(e){ try{ console.error(e); }catch(x){} } }); }
  function ccFire(kind){
    if(kind==='games'){
      const wait = ccFireLast + CC_FIRE_MS - Date.now();
      if(!ccFireT){
        if(wait <= 0){ ccFireLast = Date.now(); ccEmit('games'); }
        else ccFireT = setTimeout(()=>{ ccFireT = 0; ccFireLast = Date.now(); ccEmit('games'); }, wait);
      }
    } else ccEmit(kind);
    ccRenderSettings();
  }

  // ---- the setting (localStorage: a few bytes; every access may throw) ----
  function ccReadSetting(){
    let o = null;
    try{ const s = localStorage.getItem(CC_KEY); o = s ? JSON.parse(s) : null; }catch(e){ o = null; }
    if(!o || typeof o!=='object' || o.v!==1) return null;
    const out = { user:'', name:'', at:0, offer:o.offer==='hide' ? 'hide' : '' };
    if(typeof o.user==='string' && CC_USER_RE.test(o.user)){
      const nm = typeof o.name==='string' ? ccValidName(o.name) : null;
      out.user = o.user; out.name = nm && nm.toLowerCase()===o.user ? nm : o.user; out.at = Number(o.at) || 0;
    }
    return out;
  }
  function ccWriteSetting(){
    const o = CC.user ? { v:1, user:CC.user, name:ccName(), at:CC.at } : { v:1 };
    if(CC.offer==='hide') o.offer = 'hide';
    let ok = true;
    try{
      if(!CC.user && !o.offer) localStorage.removeItem(CC_KEY);
      else localStorage.setItem(CC_KEY, JSON.stringify(o));
    }catch(e){ ok = false; }
    CC.unkept = !ok && !!CC.user;          // storage full: the name is used for this visit only (ccMessage says so)
    return ok;
  }

  // ---- opening names (A.7) ----
  function ccFamKey(words){ return ghFold(words.join(' ')).toLowerCase().replace(/'/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim(); }
  function ccPosKeys(sans, n){
    const out = new Set();
    let st = pzStartPosition();
    out.add(rpKey(st));
    for(let i = 0; i < sans.length && i < n; i++){
      const mv = rpSanToMove(st, sans[i]);
      if(!mv) break;
      st = pzApplyMoveRaw(st, mv); out.add(rpKey(st));
    }
    return out;
  }
  function ccPosTable(){
    if(!CC_POS){
      CC_POS = CC_FAM_POS.map(([line, name])=>{
        const l = line.split(' '), i = name.indexOf(': ');
        let st = pzStartPosition();
        l.forEach(s=>{ const mv = st && rpSanToMove(st, s); st = mv ? pzApplyMoveRaw(st, mv) : null; });
        return { line, fam:i<0 ? name : name.slice(0, i), var:i<0 ? '' : name.slice(i + 2), ply:l.length, key:st ? rpKey(st) : '' };
      });
      CC_POS.fams = new Set(CC_POS.map(o=> o.fam));
    }
    return CC_POS;
  }
  // what the moves reach within CC_POS_PLY plies (by position, any move order): the positions, the deepest CC_FAM_POS line, and the
  // deepest line of each family (memo by the moves, CC_POS_MEMO)
  function ccPosSeen(sans){
    const T = ccPosTable(), head = sans.slice(0, CC_POS_PLY), mk = head.join(' ');
    let m = CC_POS_MEMO.get(mk);
    if(m===undefined){
      let keys;
      try{ keys = ccPosKeys(head, CC_POS_PLY); }catch(e){ keys = new Set(); }
      m = { keys, hit:null, best:new Map() };
      T.forEach(o=>{
        if(!o.key || !keys.has(o.key)) return;
        if(!m.hit || o.ply > m.hit.ply) m.hit = o;
        const b = m.best.get(o.fam);
        if(!b || o.ply > b.ply) m.best.set(o.fam, o);
      });
      if(CC_POS_MEMO.size > 4000) CC_POS_MEMO.clear();
      CC_POS_MEMO.set(mk, m);
    }
    return m;
  }
  // a named defense's variation (fix5): Lichess's for the deepest line of the family the game reaches, unless chess.com's is that line
  // or a sub-line of it; at the family's own root chess.com's words stand, unless the table places them where the game never went
  function ccPosVar(fam, vr, best, keys){
    const hv = best.var;
    if(!vr) return hv;
    if(hv && vr!==hv && vr.indexOf(hv + ', ')!==0) return hv;
    const T = ccPosTable(), head = vr.split(', ')[0];
    let M = T.filter(o=> o.fam===fam && o.var===vr);
    if(!M.length) M = T.filter(o=> o.fam===fam && o.var.split(', ')[0]===head);
    if(M.length && !M.some(o=> o.key && keys.has(o.key))) return hv;
    return vr;
  }
  function ccVarFix(s){ CC_VAR_FIX.forEach(([re, to])=>{ s = s.replace(re, to); }); return s; }
  // chess.com's variation words -> Lichess's "Head Variation, rest" (CC_VAR_HEAD): "Two Knights Mindeno Exchange Line" ->
  // "Two Knights Attack, Mindeno Variation, Exchange Line"; words already in Lichess's form stay as they are
  function ccVarHead(heads, s){
    if(!Array.isArray(heads) || !s) return s;
    for(const [h, to, sub] of heads){
      if(s!==h && s.indexOf(h+' ')!==0) continue;
      let more = s.slice(h.length).trim();
      const suf = to.indexOf(h)===0 ? to.slice(h.length).trim() : '';
      if(suf && (more===suf || more.indexOf(suf+' ')===0)) more = more.slice(suf.length).trim();
      more = ccVarHead(sub, more);
      return to ? to + (more ? ', '+more : '') : more;      // '' = chess.com's words are no Lichess variation (the position names it)
    }
    return s;
  }
  function ccOpeningName(url, sans){
    const S = Array.isArray(sans) ? sans : String(sans || '').trim().split(/\s+/).filter(Boolean);
    const u = String(url || '').split(/[?#]/)[0];
    const m = /^https:\/\/www\.chess\.com\/openings\/([^\/\s]+)$/.exec(u);
    let slug = null;
    if(m){ try{ slug = decodeURIComponent(m[1]); }catch(e){ slug = null; } }
    let words = [];
    if(slug!=null && /^[A-Za-z0-9.'+=-]+$/.test(slug)){
      // F1: a move tail is not part of the name: "Indian-Game...3.Nc3-d5", "-2...Nf6-3.Bf4", "-4.e3"
      words = slug.replace(/(?:-\d+)?\.\.\..*$/, '').replace(/-\d+\..*$/, '').split('-').filter(Boolean);
      const cut = words.findIndex(w=> /^\d+\./.test(w));
      if(cut>=0) words = words.slice(0, cut);
      if(words.length && CC_NO_NAME.indexOf(ccFamKey(words))>=0) words = [];
    }
    const cc = words.join(' ');
    let fam = null, rest = [], avar = '';
    if(words.length){
      for(let k = words.length; k >= 1; k--){
        const key = ccFamKey(words.slice(0, k));
        if(ccHas0.call(CC_FAM_ALIAS, key)){
          const a = CC_FAM_ALIAS[key], i = a.indexOf(': ');
          fam = i<0 ? a : a.slice(0, i); avar = i<0 ? '' : a.slice(i + 2); rest = words.slice(k);
          break;
        }
      }
      if(!fam){
        let i = words.findIndex(w=> CC_FAM_KEYWORDS.indexOf(w.toLowerCase())>=0);
        if(i<0) i = words.length - 1;
        else if(i + 1 < words.length && CC_FAM_ABSORB.indexOf(words[i + 1].toLowerCase())>=0) i++;
        fam = ccVarFix(words.slice(0, i + 1).join(' ')); rest = words.slice(i + 1);
      }
    }
    const own = ccVarFix(rest.join(' '));
    let vr = avar ? avar + (own ? ', '+own : '') : ccVarHead(fam && ccHas0.call(CC_VAR_HEAD, fam) ? CC_VAR_HEAD[fam] : null, own);
    const seen = ccPosSeen(S), hit = seen.hit;
    if(fam===null || CC_POS_FAMS.indexOf(fam)>=0){
      // F2/F3 (fix5): a family Lichess splits by position (or no name at all): Lichess's name for the position decides, both parts
      if(hit){ fam = hit.fam; vr = hit.var; }
    } else {
      // a named defense keeps chess.com's family, unless the table shows a deeper Lichess line of another family, or the game never
      // reaches a line of the family the table knows ("Owen Defense" for 1.d4 b6 2.Nc3 Bb7 3.e4 is Lichess's English Defense; fix5)
      const best = seen.best.get(fam) || null;
      if(hit && hit.fam!==fam && (best ? hit.ply > best.ply : ccPosTable().fams.has(fam))){ fam = hit.fam; vr = hit.var; }
      else if(best) vr = ccPosVar(fam, vr, best, seen.keys);
    }
    if(!fam) return null;
    return { family:fam, variation:vr, name:fam + (vr ? ': '+vr : ''), cc };
  }

  // ---- normalization (A.5): a chess.com game -> the game GH, rp and the review read ----
  function ccIdOf(url){
    const s = String(url || '');
    const m = /\/game\/(live|daily)\/(\d{1,15})$/.exec(s) || /\/(live|daily)\/game\/(\d{1,15})$/.exec(s);
    return m ? (m[1]==='daily' ? 'cc-d' : 'cc-')+m[2] : null;
  }
  function ccTags(pgn){
    const t = Object.create(null);
    String(pgn).replace(/^\[(\w+) "([^"]*)"\]\s*$/gm, (_, k, v)=>{ t[k] = v; return ''; });
    return t;
  }
  function ccUtc(d, t){
    const a = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(String(d || '')), b = /^(\d{2}):(\d{2}):(\d{2})$/.exec(String(t || ''));
    return a && b ? Date.UTC(+a[1], +a[2] - 1, +a[3], +b[1], +b[2], +b[3]) : 0;
  }
  // SAN as chess.com writes it (a drop stays a token) and, for live games, the %clk reading after
  // each move in centiseconds, up to the first move without one (so plies stay aligned)
  function ccParseMoves(pgn, wantClk){
    const s = String(pgn || '').replace(/\r\n?/g, '\n'), at = s.indexOf('\n\n'), mt = at>=0 ? s.slice(at + 2) : '';
    const sans = [], clocks = [], re = /\{([^}]*)\}|\([^)]*\)|\$\d+|[^\s{}()]+/g;
    let m, ok = !!wantClk, pending = false;
    while((m = re.exec(mt))){
      const t = m[0], c0 = t.charAt(0);
      if(c0==='{'){
        if(pending && ok){
          const k = /\[%clk (\d+):(\d\d):(\d\d(?:\.\d+)?)\]/.exec(m[1]);
          if(k){ clocks.push(Math.round((Number(k[1])*3600 + Number(k[2])*60 + Number(k[3]))*100)); pending = false; }
        }
        continue;
      }
      if(c0==='(' || c0==='$') continue;
      const san = t.replace(/\d+\.(\.\.)?/g, '');
      if(!san || /^(?:1-0|0-1|1\/2-1\/2|\*)$/.test(san)) continue;
      if(pending) ok = false;
      sans.push(san); pending = ok;
    }
    return { sans, clocks };
  }
  function ccAccNum(x){ return typeof x==='number' && isFinite(x) ? x : null; }
  // a standard-rules game played from a set-up position (a friend challenge): its start FEN, else ''
  // (initial_setup, or the PGN's [SetUp "1"] [FEN] in a copy kept before this rule)
  function ccCustomStart(raw, t){
    let f = typeof raw.initial_setup==='string' ? raw.initial_setup.trim() : '';
    if(!f && t && t.SetUp==='1' && typeof t.FEN==='string') f = t.FEN.trim();
    if(!f) return '';
    return f.split(/\s+/).slice(0, 4).join(' ')==='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -' ? '' : f.slice(0, 120);
  }
  function ccNormalize(raw, user, name){
    if(!raw || typeof raw!=='object') return null;
    const id = ccIdOf(raw.url);
    if(!id) return null;
    const W = raw.white && typeof raw.white==='object' ? raw.white : {}, B = raw.black && typeof raw.black==='object' ? raw.black : {};
    const wu = String(W.username || '').slice(0, 50), bu = String(B.username || '').slice(0, 50), u = String(user || '').toLowerCase();
    const me = u && wu.toLowerCase()===u ? 'white' : u && bu.toLowerCase()===u ? 'black' : null;
    if(!me) return null;
    const pgn = typeof raw.pgn==='string' ? raw.pgn : '', t = ccTags(pgn), daily = raw.time_class==='daily';
    const wc = String(W.result || ''), bc = String(B.result || '');
    const winner = wc==='win' ? 'white' : bc==='win' ? 'black' : null;
    const code = winner==='white' ? bc : wc;
    const tc = String(raw.time_control || '');
    let clock = null, days = 0, mm;
    if((mm = /^1\/(\d+)$/.exec(tc))) days = Math.max(1, Math.round(Number(mm[1]) / 86400));
    else if((mm = /^(\d+)(?:\+(\d+))?$/.exec(tc))) clock = { initial:Number(mm[1]), increment:Number(mm[2] || 0), totalTime:Number(mm[1]) + 40*Number(mm[2] || 0) };
    const mv = ccParseMoves(pgn, !daily);
    const end = Number(raw.end_time) || 0;
    const created = daily && raw.start_time ? Number(raw.start_time)*1000 : (ccUtc(t.UTCDate, t.UTCTime) || ccUtc(t.Date, t.StartTime) || end*1000);
    const rules = String(raw.rules || 'chess'), custom = rules==='chess' ? ccCustomStart(raw, t) : '';
    const nm = rules==='chess' && !custom ? ccOpeningName(raw.eco || t.ECOUrl, mv.sans) : null;
    const variant = custom ? 'fromPosition' : ccHas0.call(CC_VARIANTS, rules) ? CC_VARIANTS[rules] : rules;
    const P = (side, r, un)=>{
      const pu = { name:side===me ? (name || un) : un, id:un.toLowerCase() };
      if(r.title && /^[A-Za-z]{1,12}$/.test(String(r.title))) pu.title = String(r.title).toUpperCase();
      return { user:pu, rating:r.rating };
    };
    const speed = daily ? 'correspondence' : String(raw.time_class || '');
    const g = { id, site:'cc', url:ccGameUrl(id), rated:!!raw.rated, variant, speed, perf:speed,
      createdAt:created, lastMoveAt:end*1000, status:ccHas0.call(CC_STATUS, code) ? CC_STATUS[code] : 'unknownFinish',
      players:{ white:P('white', W, wu), black:P('black', B, bu) }, _me:me,
      moves:mv.sans.join(' '), clocks:daily ? [] : mv.clocks, clock, lastFen:raw.fen, pgn,
      opening:nm ? { eco:/^[A-E]\d\d$/.test(t.ECO || '') ? t.ECO : null, name:nm.name, family:nm.family, variation:nm.variation, cc:nm.cc } : null,
      ccAcc:raw.accuracies && typeof raw.accuracies==='object' ? { white:ccAccNum(raw.accuracies.white), black:ccAccNum(raw.accuracies.black) } : null,
      ccKey:rules==='chess' ? String(raw.time_class || '') : rules+'-'+(daily ? 'daily' : 'live'),
      ccAfter:{ white:W.rating, black:B.rating } };
    if(winner) g.winner = winner;
    if(days) g.daysPerTurn = days;
    if(custom) g.initialFen = custom;
    else if(variant!=='standard' && typeof raw.initial_setup==='string') g.initialFen = raw.initial_setup;
    return g;
  }
  // A.8: chess.com reports ratings after the game. Your side reads like Lichess: the rating
  // before the game (after your previous rated game of the same ccKey) and the change
  // ccMyDiff (2026-11-30, a row's "you 1102 (+8)"): that change only where it can be trusted: every archive month from the previous
  // game's to this one's is here whole (none missing or gone, no game of it dropped), it agrees with the result (a loss that went
  // up has a fair-play refund in it, 4 in the user's 2,295), and its size fits the game: a refund between two games only ADDS points,
  // so a loss that shrank (-1 where about -7 was due) or a win that swelled (+15 where about +9) has one in it too. Due: K x (S - E),
  // S the result (1, 0.5, 0), E from yours before and theirs after (Elo's 400), K the median |change| / |S - E| of the 20 nearest decisive
  // games of the kind with |S - E| >= 0.1 (fewer than 8: none is set); left out when the change is above what was due by more than
  // max(4.5, 45% of it) (on the user's games 22 more: 8 with a refund, 8 first games of a kind or after a 4-month break, whose changes
  // are big, and the 6 daily ones, too few to tell). A change smaller than due (a bigger loss, a smaller win) can't hide a refund and
  // stays. ymOf: each game's month (ccRebuild); without it, none is set
  function ccDeriveRatings(games, ymOf){
    const by = new Map(), byYm = new Map(), pool = new Map();
    const arch = ymOf && Array.isArray(CC.archives) ? CC.archives.slice().sort() : null;
    const whole = (ym)=>{ const m = ym ? CC.months.get(ym) : null; return !!m && !m.gone && !m.skip && Array.isArray(m.g) && Array.isArray(m.c) && m.g.length===m.c.length; };
    const solid = (a, b)=>{
      if(!a || !b) return false;
      if(a===b) return whole(a);
      const i = arch ? arch.indexOf(a) : -1, j = arch ? arch.indexOf(b) : -1;
      if(i < 0 || j < i) return false;
      for(let k = i; k <= j; k++) if(!whole(arch[k])) return false;
      return true;
    };
    games.slice().sort((a, b)=> (a.lastMoveAt - b.lastMoveAt) || (a.id < b.id ? -1 : 1)).forEach(g=>{
      delete g.ccMyDiff;
      const mine = g.players && g.players[g._me];
      if(!mine || !g.ccAfter) return;
      const after = g.ccAfter[g._me];
      if(!g.rated){ mine.rating = after; delete mine.ratingDiff; return; }
      const prev = by.get(g.ccKey), ym = ymOf ? ymOf.get(g.id) : '';
      if(prev!=null && typeof after==='number'){
        mine.rating = prev; mine.ratingDiff = after - prev;
        const d = after - prev, res = !g.winner ? 0 : g.winner===g._me ? 1 : -1, o = g.ccAfter[g._me==='white' ? 'black' : 'white'];
        const x = typeof prev==='number' && solid(byYm.get(g.ccKey), ym) && typeof o==='number' && isFinite(o)
          ? (res > 0 ? 1 : res < 0 ? 0 : 0.5) - 1 / (1 + Math.pow(10, (o - prev) / 400)) : null;
        if(!pool.has(g.ccKey)) pool.set(g.ccKey, []);
        pool.get(g.ccKey).push({ g, d, x, ok:x!=null && (res===0 || (res > 0 ? d > 0 : d < 0)), ref:x!=null && res!==0 && Math.abs(x) >= 0.1 });
      }
      else { mine.rating = after; delete mine.ratingDiff; }
      by.set(g.ccKey, after); byYm.set(g.ccKey, ym);
    });
    pool.forEach(L=> L.forEach((e, i)=>{
      if(!e.ok) return;
      const K = [];
      for(let a = i - 1, b = i + 1; K.length < 20 && (a >= 0 || b < L.length); ){
        const y = b >= L.length || (a >= 0 && i - a <= b - i) ? L[a--] : L[b++];
        if(y.ref) K.push(Math.abs(y.d) / Math.abs(y.x));
      }
      if(K.length < 8) return;
      K.sort((p, q)=> p - q);
      const h = K.length >> 1, want = (K.length % 2 ? K[h] : (K[h - 1] + K[h]) / 2) * e.x;
      if(e.d - want <= Math.max(4.5, 0.45 * Math.abs(want))) e.g.ccMyDiff = e.d;
    }));
    return games;
  }
  // the compact copy kept in IndexedDB (A.4): normalization runs on load, so a later CA fixes old data
  function ccCompact(raw){
    const s = String(raw && raw.url || '');
    const m = /\/game\/(live|daily)\/(\d{1,15})$/.exec(s) || /\/(live|daily)\/game\/(\d{1,15})$/.exec(s);
    if(!m) return null;
    const pl = (p)=>{ p = p && typeof p==='object' ? p : {}; const a = [String(p.username || '').slice(0, 50), typeof p.rating==='number' ? p.rating : null, String(p.result || '').slice(0, 40)]; if(p.title) a.push(String(p.title).slice(0, 12)); return a; };
    const c = { u:m[2], tc:String(raw.time_control || '').slice(0, 20), tl:String(raw.time_class || '').slice(0, 20), r:raw.rated ? 1 : 0, e:Number(raw.end_time) || 0,
      w:pl(raw.white), b:pl(raw.black), f:typeof raw.fen==='string' ? raw.fen.slice(0, 120) : '', p:typeof raw.pgn==='string' ? raw.pgn : '' };
    if(m[1]==='daily') c.d = 1;
    if(raw.rules && raw.rules!=='chess'){ c.ru = String(raw.rules).slice(0, 30); if(typeof raw.initial_setup==='string') c.is = raw.initial_setup.slice(0, 120); }
    else if(ccCustomStart(raw, null)) c.is = String(raw.initial_setup).slice(0, 120);
    if(raw.start_time) c.s = Number(raw.start_time) || 0;
    if(raw.accuracies && typeof raw.accuracies==='object') c.a = [ccAccNum(raw.accuracies.white), ccAccNum(raw.accuracies.black)];
    if(typeof raw.eco==='string' && raw.eco) c.o = raw.eco.indexOf(CC_OPEN)===0 ? raw.eco.slice(CC_OPEN.length) : raw.eco.slice(0, 300);
    return c;
  }
  function ccExpand(c){
    const pl = (a)=>{ const o = { username:String(a[0] || ''), rating:a[1]==null ? undefined : a[1], result:String(a[2] || '') }; if(a[3]) o.title = a[3]; return o; };
    const raw = { url:'https://www.chess.com/game/'+(c.d ? 'daily' : 'live')+'/'+c.u, pgn:c.p, time_control:c.tc, end_time:c.e, rated:!!c.r,
      time_class:c.tl, rules:c.ru || 'chess', white:pl(c.w), black:pl(c.b) };
    if(c.f) raw.fen = c.f;
    if(c.is) raw.initial_setup = c.is;
    if(c.s) raw.start_time = c.s;
    if(c.a) raw.accuracies = { white:c.a[0], black:c.a[1] };
    if(c.o) raw.eco = /^https?:/.test(c.o) ? c.o : CC_OPEN + c.o;
    return raw;
  }
  function ccCompactOk(c){ return !!c && typeof c==='object' && typeof c.u==='string' && /^\d{1,15}$/.test(c.u) && Array.isArray(c.w) && Array.isArray(c.b) && typeof c.p==='string'; }
  function ccMySide(c, u){ return String(c.w[0] || '').toLowerCase()===u ? String(c.w[0]) : String(c.b[0] || '').toLowerCase()===u ? String(c.b[0]) : ''; }
  // compact copies -> normalized games, in slices of <= 12 ms (null when the account changed meanwhile)
  async function ccNormList(gen, list){
    const out = [];
    let t0 = performance.now();
    for(let i = 0; i < list.length; i++){
      const dt = performance.now() - t0;
      if(dt > CC_SLICE_MS){
        CC.stats.slices++; if(dt > CC.stats.maxSliceMs) CC.stats.maxSliceMs = Math.round(dt);
        await new Promise(r=> setTimeout(r, 0));
        if(gen!==CC_GEN) return null;
        t0 = performance.now();
      }
      const c = list[i];
      if(!ccCompactOk(c)) continue;
      let g = null;
      try{ g = ccNormalize(ccExpand(c), CC.user, ccName()); }catch(e){ g = null; }
      if(g){ out.push(g); CC.stats.normalized++; }
    }
    return gen===CC_GEN ? out : null;
  }
  // every month's games -> CC.games (newest first), ratings re-derived, your display spelling
  function ccRebuild(){
    const by = new Map(), ymOf = new Map();
    Array.from(CC.months.keys()).sort().forEach(ym=>{ CC.months.get(ym).g.forEach(g=>{ by.set(g.id, g); ymOf.set(g.id, ym); }); });
    const list = Array.from(by.values()), nm = ccName();
    list.forEach(g=>{ const p = g.players[g._me]; if(p && p.user) p.user.name = nm; });
    ccDeriveRatings(list, ymOf);
    list.sort((a, b)=> (b.createdAt - a.createdAt) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
    CC.games = list; CC.byId = by;
    let n = 0;
    list.forEach(g=>{ if(!ghVsComputer(g)) n++; });
    CC.people = n;
  }

