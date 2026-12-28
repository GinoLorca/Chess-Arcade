  /* ---------------- piece artwork ---------------- */
  /* Lifted from Repertoire Lab's board (the Cburnett set), recoloured to the
     tournament-felt ink pair used across this drill. */
  const PIECE_SVG_DEFAULT = "@@jsonp:data/piece-sets/PIECE_SVG_DEFAULT.json@@";
  const PIECE_SVG_WAVY_COACH = "@@jsonp:data/piece-sets/PIECE_SVG_WAVY_COACH.json@@";
  // Drawn from the user's uploads, 2026-11-05 (test-kits/chess-arcade/piece-sets/mk_psets.py): rook, knight, bishop, queen and king the same height, the pawn slightly smaller
  const PIECE_SVG_RIM_LIGHT = "@@jsonp:data/piece-sets/PIECE_SVG_RIM_LIGHT.json@@";
  const PIECE_SVG_ROYAL_MINIMAL = "@@jsonp:data/piece-sets/PIECE_SVG_ROYAL_MINIMAL.json@@";
  // The Card Crown Chess Set (2026-11-15), drawn after the user's reference icon (a deck's crown with a diamond pip;
  // Repertoire Lab/branding/card-crown-2026-11-15: src/gen.py makes it, test-kits/chess-arcade/piece-sets/put_cardcrown.py
  // puts it here). Queen = the crown, king = the crown with a cross; flat cream and navy with a thin outline in the other
  // side's color, printed keylines, pips by suit color. Every color is a --crown-* variable with the reference color as
  // its fallback (none is set anywhere, so it looks the same on every theme). No theme's default.
  const PIECE_SVG_CARD_CROWN = "@@jsonp:data/piece-sets/PIECE_SVG_CARD_CROWN.json@@";
  // The Court Cards Chess Set is the Default set's own drawings: what makes it the deck's (a suit printed on each officer,
  // the bishops in their king's suit, laminated ivory, gilt on Black) is CSS keyed on <html data-pset="courtCards">
  // (applyLookPrefs), so any theme can wear it. 2026-11-15: extracted from the Court Cards theme, which now picks it by default.
  // Minimal Chess ONE and Minimal Chess TWO (2026-11-17), from the user's two uploads: traced flat icons, kept as traced
  // and placed in the 100 box to the user's sizes (rook, knight, bishop, queen and king one height, the pawn 80% of it, one
  // base) by test-kits/chess-arcade/piece-sets/mk_onetwo.py. White: --pw-white-fill body, --pw-stroke ink; Black:
  // --pw-black-fill with a thin light edge, its gaps see-through as uploaded. TWO's white king is drawn there from TWO's
  // black king (the upload had none). TWO is the Game Boy theme's own set; ONE is no theme's default.
  const PIECE_SVG_MINIMAL_ONE = "@@jsonp:data/piece-sets/PIECE_SVG_MINIMAL_ONE.json@@";
  const PIECE_SVG_MINIMAL_TWO = "@@jsonp:data/piece-sets/PIECE_SVG_MINIMAL_TWO.json@@";
  // Bauhaus Original (2026-11-23), the user's upload (Repertoire Lab/branding/bauhaus-original-2026-11-23/src), kept as
  // drawn: test-kits/chess-arcade/piece-sets/bauhaus/mk_bauhaus.py moves and scales every path the same way into the 100
  // box (one base line; the queen 87 tall, rook/bishop/knight 80, the pawn 65: the set's own proportions; the king 91, 5% bigger
  // than drawn, the user's size, its cross drawn past the box's top: overflow) and
  // put_bauhaus.py writes the line. Two colors, each a piece token with the upload's color as its fallback: White is
  // cream shapes (--pw-white-fill) on an ink silhouette (--pw-stroke); Black an ink silhouette (--pw-black-fill) whose
  // cream details take a theme's detail color where it has one (--pw-detail: Uptown's line colors), else the theme's
  // White. Added to the upload: a thin edge in the details' color around Black, so it reads on a dark square (bare ink
  // measured under 3:1 on seven themes), and a cream copy of White's silhouette under its ink (hidden, until Custom's
  // outline switch makes the ink transparent: White then stays a full-size cream piece). The Bauhaus theme's own set.
  const PIECE_SVG_BAUHAUS_ORIGINAL = "@@jsonp:data/piece-sets/PIECE_SVG_BAUHAUS_ORIGINAL.json@@";
  const PIECE_SVG_STAINED_GLASS = "@@jsonp:data/piece-sets/PIECE_SVG_STAINED_GLASS.json@@";
  const PIECE_SVG_NEON_PALMS = "@@jsonp:data/piece-sets/PIECE_SVG_NEON_PALMS.json@@";
  const PIECE_SVG_DINO_DOODLE = "@@jsonp:data/piece-sets/PIECE_SVG_DINO_DOODLE.json@@";
  const PIECE_SETS = { default: PIECE_SVG_DEFAULT, wavyCoach: PIECE_SVG_WAVY_COACH, rimLight: PIECE_SVG_RIM_LIGHT, royalMinimal: PIECE_SVG_ROYAL_MINIMAL, courtCards: PIECE_SVG_DEFAULT, cardCrown: PIECE_SVG_CARD_CROWN, minimalOne: PIECE_SVG_MINIMAL_ONE, minimalTwo: PIECE_SVG_MINIMAL_TWO, bauhausOriginal: PIECE_SVG_BAUHAUS_ORIGINAL, stainedGlass: PIECE_SVG_STAINED_GLASS, neonPalms: PIECE_SVG_NEON_PALMS, dinoDoodle: PIECE_SVG_DINO_DOODLE };
  // Tag each piece SVG with its code (data-p="bQ") so a skin can style piece types, and route
  // the black set's hard-coded cream detail strokes through --pw-detail (same cream when unset,
  // so every other skin is unchanged). The Wavy Coach set has no such strokes.
  for (const set of new Set(Object.values(PIECE_SETS))) {      // once per drawing: two sets may share one
    for (const code in set) {
      set[code] = set[code]
        .replace('<svg ', '<svg data-p="' + code + '" ')
        .replace(/stroke:#f4ecd6/g, 'stroke:var(--pw-detail,#f4ecd6)');
    }
  }
  // Court Cards' suit marks (CSS keyed on .board[data-pick] and .sq.move-cap): the code of the piece on this board's
  // picked square (wQ, bN ...), or the code given, written on the board, or none, so the legal-move pips can wear that
  // piece's suit; with the position (st), every capture target gets move-cap, en passant included (its square is
  // empty), so it reads as a capture. A board-level CSS :has() would restyle the whole board on every pick (Play Online
  // picks in place). Nothing is written when unchanged.
  function ccMarkPick(boardEl, st, code){
    if(!boardEl) return;
    // only Court Cards draws these marks: in any other theme nothing is written (a press there costs what it did before);
    // a board drawn before a switch to Court Cards shows the plain pip until its next draw
    const skin = document.documentElement.getAttribute('data-skin');
    if(skin!=='cards' && skin!=='glass' && skin!=='neon' && skin!=='dino'){ if(boardEl.hasAttribute('data-pick')) boardEl.removeAttribute('data-pick'); return; }
    const s = code ? null : boardEl.querySelector(':scope > .sq.picked > .piece-wrap > svg[data-p]'), v = code || (s ? s.getAttribute('data-p') : '');
    // (Stained Glass reads the code too, for the side: its legal-move marks are ruby for White's piece, emerald for Black's)
    if((boardEl.getAttribute('data-pick') || '')!==v){ if(v) boardEl.setAttribute('data-pick', v); else boardEl.removeAttribute('data-pick'); }
    if(st && st.board) boardEl.querySelectorAll(':scope > .sq.move-dot, :scope > .sq.move-cap').forEach(sq=>{
      const i = Number(sq.dataset.idx);
      sq.classList.toggle('move-cap', sq.classList.contains('move-dot') && (!!st.board[i] || (v[1]==='P' && i===st.epSquare)));
    });
  }
  // Per-skin default: Hustler's marble board reads best with the Wavy Coach
  // set, so that's what a skin with no saved override of its own falls back
  // to. Court Cards wears its own set (the Court Cards Chess Set) and Game Boy
  // Minimal Chess ONE (the user's pick, 2026-11-22; TWO from 2026-11-17 until then), and Rose the Royal Minimal
  // Chess Set and Drive-Thru the Rim Light Chess Set (the user's picks, 2026-11-22), and Bauhaus Bauhaus Original (2026-11-23);
  // every other skin defaults to the classic Staunton set, same as ever.
  const PIECE_STYLE_DEFAULTS = { felt:'default', hustler:'wavyCoach', bauhaus:'bauhausOriginal', gameboy:'minimalOne', outerspace:'default', drivethru:'rimLight', rose:'royalMinimal', chessbook:'default', uptown:'default', cards:'courtCards', glass:'stainedGlass', neon:'neonPalms', dino:'dinoDoodle', custom:'default' };
  let PIECE_SVG = PIECE_SVG_DEFAULT;

  /* A tiny static tableau in the header -- not a real board, just enough
     pieces to show the skin's board colours, border and piece style at a
     glance. Reuses the plain .sq/.piece-wrap classes, so it needs no JS to
     react to a theme change: the colours are custom properties and already
     follow the same cascade the real boards do. */
  (function buildThemePreviewBoard(){
    const el = document.getElementById('theme-preview-board');
    if(!el) return;
    const layout = {};
    const BACK_RANK = ['R','N','B','Q','K','B','N','R'];
    for(let c=0;c<8;c++){
      layout[rcIdx(0,c)] = 'w'+BACK_RANK[c];
      layout[rcIdx(1,c)] = 'wP';
      layout[rcIdx(6,c)] = 'bP';
      layout[rcIdx(7,c)] = 'b'+BACK_RANK[c];
    }
    for(let r=7;r>=0;r--){
      for(let c=0;c<8;c++){
        const idx = r*8+c;
        const sq = document.createElement('div');
        sq.className = 'sq ' + (((r+c)%2===0) ? 'dark' : 'light');
        const code = layout[idx];
        if(code){
          const wrap = document.createElement('span');
          wrap.className = 'piece-wrap';
          wrap.innerHTML = PIECE_SVG[code];
          sq.appendChild(wrap);
        }
        el.appendChild(sq);
      }
    }
  })();

