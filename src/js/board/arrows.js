  /* ---------------- arrow & highlight annotations ---------------- */
  /* Same interaction model as Repertoire Lab's analysis board: right-click-
     drag draws an arrow, a plain right-click highlights a square, and any
     left-click on the board clears both. Holding Z/R/F/C while releasing
     picks green/red/blue/yellow, matching Repertoire Lab's default pen
     keys exactly. Shared across both drills; each drill gets its own
     independent marks store. */
  const PEN_KEYS = [
    {key:'z', color:'#2ecc71'},
    {key:'r', color:'#e5534b'},
    {key:'f', color:'#3b9cff'},
    {key:'c', color:'#e8b339'}
  ];
  const DEFAULT_PEN_COLOR = '#2ecc71';
  // The Game Review profile's pen keys (the user, 2026-11-08): hold a color's first letter while you draw. Z, F and C
  // still work as in Default. Colors from ANNO_SEQ_COLORS.
  const ANNO_REVIEW_KEYS = [
    {key:'r', color:'#e5534b', name:'red'}, {key:'o', color:'#f97316', name:'orange'}, {key:'y', color:'#e8b339', name:'yellow'},
    {key:'g', color:'#2ecc71', name:'green'}, {key:'b', color:'#3b9cff', name:'blue'}, {key:'p', color:'#8b5cf6', name:'purple'},
    {key:'w', color:'#ffffff', name:'white'}        // transparent white (2026-11-10; the user asked for T, which is the review's tactic key)
  ];
  function penKeysNow(){ return annoProfile()==='gamereview' ? ANNO_REVIEW_KEYS.concat(PEN_KEYS.filter(p=> p.key!=='r')) : PEN_KEYS; }
  // Every letter held right now, and the ones a mark was drawn with since they went down (a key that is also a
  // shortcut, the review's B, does its other job on release only when nothing was drawn with it).
  // By physical key (with Option down a letter's release has another name). A Mac and an iPad never report the release
  // of a letter pressed with Command: after Cmd+R the R stayed down here and every mark was red, whatever letter was held
  // (2026-11-24). So a letter with Command is no pen, Command lets every letter go, and the last pen letter pressed wins:
  // one whose release was missed can't outlive the next.
  const heldPenKeys = new Map(), penKeysUsed = new Set();
  function penKeyId(e){ return e.code || String(e.key || '').toLowerCase(); }
  document.addEventListener('keydown', (e)=>{
    if(e.key==='Meta'){ heldPenKeys.clear(); return; }
    const k = String(e.key || '').toLowerCase(), id = penKeyId(e);
    if(e.metaKey || k.length!==1 || k<'a' || k>'z') return;
    if(heldPenKeys.has(id) && e.repeat) return;
    penKeysUsed.delete(k);
    if(penKeysNow().some(p=> p.key===k)) heldPenKeys.clear();
    heldPenKeys.set(id, k);
  });
  document.addEventListener('keyup', (e)=>{ if(e.key==='Meta') heldPenKeys.clear(); else heldPenKeys.delete(penKeyId(e)); });
  window.addEventListener('blur', ()=> heldPenKeys.clear());
  function penKeyWasUsed(k){ return penKeysUsed.has(k); }
  function currentPenColor(){ return heldPenColor() || DEFAULT_PEN_COLOR; }
  // The held pen key ({key, color}), or null when no pen key is held. While Click to draw makes a mark, its picked color.
  let annoClickPen = null;
  function heldPenKey(){
    if(annoClickPen) return annoClickPen;
    const held = Array.from(heldPenKeys.values());
    return penKeysNow().find(p=> held.indexOf(p.key)>=0) || null;
  }
  function heldPenColor(){ const p = heldPenKey(); return p ? p.color : null; }

  /* ---- arrow color profiles ----
     A profile decides the color of the marks the USER draws without a pen
     key. One app-wide setting, lookPrefs.annoProfile:
       default    -- the free pen above, exactly as it always was. Stored
                     colors are drawn as stored; nothing is derived.
       sequential -- arrows take ANNO_SEQ_COLORS in the order they were
                     drawn on the position, the 12th starting over at green (transparent white,
                     the last, from 2026-11-10).
       strategic  -- by side and captures: White green, Black blue, a White
                     capture red, a Black capture yellow.
     In both, a highlight takes the color of the step you are on: the arrow
     drawn just before it (Sequential: green with none yet; Strategic: the
     side to move's plain color with none yet). A held pen key still wins
     and keeps its own color: in Sequential that arrow takes no step, in
     Strategic it still counts as a move of the imagined line.
     Colors are worked out at render time from draw order (annoResolveColors),
     so removing an arrow recolors the later ones and a switch of profile
     recolors what is already on the board.
     Bookkeeping on a marks store (newMarks): every mark the user draws
     carries `auto` (true = no pen key), `seq` (draw order across arrows AND
     squares; squares have no order of their own) and `seg`, an index into
     marks.segs: one snapshot {key, colors, turn} per position the user
     has drawn on, as SHOWN. Marks outlive positions on several boards (a
     puzzle's reply, browsing moves), so each position has its own run: the
     first arrow drawn on a new position is step 1 again, earlier arrows
     keep the colors of their own run, and browsing back to a position
     drawn on before carries on with its run. Clearing the marks resets it
     all. Each board supplies the shown position through
     marks.pos() -> {board, turn}; a board without one is read as empty
     with White to move.
     Marks the app draws itself (Knight's Tour route, Sneaky Checks reveal,
     the Puzzles hint square) and forced colors (Sneaky Checks' answer
     arrows) have no `auto`, so no profile ever touches them. A board can
     also opt out entirely with marks.noProfile.
     Kept self-contained -- constants plus one pure resolver -- so it can be
     copied to Repertoire Lab and the planners as is. */
  const ANNO_SEQ_COLORS = ['#2ecc71','#e8b339','#3b9cff','#e5534b','#f97316',
                           '#8b5cf6','#f472b6','#7dd3fc','#8b5a2b','#1a1a1a','#ffffff'];
  const ANNO_SEQ_NAMES  = ['green','yellow','blue','red','orange',
                           'purple','pink','light blue','brown','black','white'];
  const ANNO_STRATEGIC  = { w:'#2ecc71', b:'#3b9cff', wx:'#e5534b', bx:'#e8b339' };
  const ANNO_PROFILES = {
    default:    { label:'Default' },
    sequential: { label:'Sequential' },
    strategic:  { label:'Strategic' },
    gamereview: { label:'Game Review' }
  };
  // Click order of the label in each board's hint row. A fourth profile is planned
  // but not designed yet: it gets an entry here and in ANNO_PROFILES when it
  // is built. Until then any other stored id behaves exactly like Default.
  const ANNO_PROFILE_ORDER = ['default','sequential','strategic','gamereview'];
  // The profiles that work out a mark's color for you (Game Review is Default with more pen keys)
  function annoDerived(){ const p = annoProfile(); return p==='sequential' || p==='strategic'; }
  // The two darkest colors get a light halo instead of the usual dark one,
  // or they sink into dark squares (Hustler, Outer Space, Game Boy, Felt).
  const ANNO_LIGHT_HALO = ['#8b5a2b','#1a1a1a'];
  function annoProfile(){
    // lookPrefs is declared further down this script; a board can render
    // before that line runs at boot, and then this is just Default.
    try{
      const p = lookPrefs.annoProfile;
      return ANNO_PROFILE_ORDER.indexOf(p)>=0 ? p : 'default';
    }catch(e){ return 'default'; }
  }
  function annoPosSnapshot(marks){
    let p = null;
    try{ p = typeof marks.pos==='function' ? marks.pos() : null; }catch(e){ p = null; }
    const board = (p && p.board) || [];
    const colors = [], types = [];
    let key = '';
    for(let i=0;i<board.length;i++){
      const pc = board[i];
      colors.push(pc ? pc.color : null);
      types.push(pc ? (pc.type || '?') : null);
      key += pc ? pc.color + (pc.type || '?') : '.';
    }
    const turn = p && p.turn==='b' ? 'b' : 'w';
    // The en passant square, when the shown position has one (Puzzles,
    // Rush, Play, Game History). King's Ground's grid is 5 or 6 wide.
    const ep = p && typeof p.ep==='number' ? p.ep : null;
    const cols = board.length===25 ? 5 : board.length===36 ? 6 : 8;
    return { key: key + turn + (ep==null ? '' : ep), colors, types, turn, ep, cols };
  }
  // Draw order and position run for a mark the user is drawing right now.
  function annoStamp(marks){
    if(!marks.segs) marks.segs = [];
    const snap = annoPosSnapshot(marks);
    let seg = marks.segs.findIndex(s=> s.key===snap.key);
    if(seg<0){ marks.segs.push(snap); seg = marks.segs.length-1; }
    marks.n = (marks.n || 0) + 1;
    return { seq: marks.n, seg };
  }
  // The one place a profile picks colors. Pure: reads only the marks store
  // and the profile id. Returns null for Default (draw the stored colors),
  // else { arrows:[a color per marks.arrows entry], squares:{idx:color} }.
  // Strategic walks the user's arrows of each run, in draw order, over an
  // imagined copy of that run's position: the mover is the piece on the
  // from-square there; on an empty from-square it is the other side from
  // the previous arrow (the side to move, for the first). Landing on the
  // other side's piece is a capture. Then the arrow is played on the copy,
  // the mover's piece going to the to-square, with no legality check
  // (arrows are ideas) -- which is how Nf3-g5 then g5-f7 stays White's.
  // Arrows are also drawn side by side, as alternatives, so two more rules
  // keep a piece's ideas its own: a from-square an earlier arrow moved a
  // piece off (and nothing has landed on since) still belongs to that
  // piece -- a fork, a bishop's two checks, a fan of knight hops are all
  // one side's -- and a square holding your own piece only because an
  // earlier arrow of yours landed there is judged by what that arrow took
  // (a battery: Bxf7, then Ng5xf7 is a capture too). En passant counts as
  // a capture, on the shown position's square or one a pawn's double step
  // in the imagined line opened.
  function annoResolveColors(marks, profile){
    if(profile!=='sequential' && profile!=='strategic') return null;
    const out = { arrows: marks.arrows.map(a=> a.color), squares: Object.assign({}, marks.squares) };
    const meta = marks.sqMeta || {};
    const items = [];
    marks.arrows.forEach((a,i)=>{
      if(typeof a.auto==='boolean') items.push({ i, a, seq:a.seq||0, seg:a.seg||0 });
    });
    Object.keys(marks.squares).forEach(idx=>{
      const m = meta[idx];
      // A square the app has since painted over (the Puzzles hint) is the
      // app's now: its color no longer matches what the user drew.
      if(m && typeof m.auto==='boolean' && m.color===marks.squares[idx]) items.push({ idx, m, seq:m.seq||0, seg:m.seg||0 });
    });
    items.sort((x,y)=> x.seq-y.seq);
    const runs = {};
    items.forEach(it=>{
      let r = runs[it.seg];
      if(!r){
        const s = (marks.segs && marks.segs[it.seg]) || { colors:[], turn:'w' };
        r = runs[it.seg] = { step:0, cur:null, board:s.colors.slice(), types:(s.types || []).slice(), turn:s.turn, prev:null,
          cols:s.cols || 8, left:{}, landed:{}, under:{}, ep:{} };
        // ep[square] = the side that may take en passant there.
        if(s.ep!=null) r.ep[s.ep] = s.turn;
      }
      if(it.a){
        let c;
        if(profile==='sequential'){
          if(!it.a.auto) return;
          c = ANNO_SEQ_COLORS[r.step % ANNO_SEQ_COLORS.length];
          r.step++;
        } else {
          const from = it.a.from, to = it.a.to, B = r.board, T = r.types, N = r.cols;
          let mover = B[from], kind = T[from] || null;
          if(!mover && r.left[from]){ mover = r.left[from].c; kind = r.left[from].t; }   // another idea for that piece
          if(!mover){ mover = r.prev ? (r.prev==='w' ? 'b' : 'w') : r.turn; kind = null; }
          const ownLanded = B[to]===mover && r.landed[to];
          const victim = ownLanded ? r.under[to] : B[to];
          let capture = !!victim && victim!==mover, epTaken = null;
          if(!B[to] && kind==='p' && r.ep[to]===mover && Math.abs(from%N - to%N)===1
             && Math.floor(to/N) - Math.floor(from/N)===(mover==='w' ? 1 : -1)){
            const v = Math.floor(from/N)*N + to%N;
            if(B[v] && B[v]!==mover && T[v]==='p'){ capture = true; epTaken = v; }
          }
          c = mover==='w' ? (capture ? ANNO_STRATEGIC.wx : ANNO_STRATEGIC.w)
                          : (capture ? ANNO_STRATEGIC.bx : ANNO_STRATEGIC.b);
          // Play it on the imagined copy.
          if(B[from]===mover){ r.left[from] = { c:mover, t:kind }; B[from] = null; T[from] = null; r.landed[from] = false; }
          if(!ownLanded) r.under[to] = B[to];
          if(epTaken!=null){ B[epTaken] = null; T[epTaken] = null; }
          B[to] = mover; T[to] = kind; r.landed[to] = true; delete r.left[to];
          if(kind==='p' && from%N===to%N && Math.abs(to-from)===2*N) r.ep[(from+to)/2] = mover==='w' ? 'b' : 'w';
          r.prev = mover;
        }
        r.cur = c;
        if(it.a.auto) out.arrows[it.i] = c;
      } else if(it.m.auto){
        out.squares[it.idx] = r.cur || (profile==='sequential' ? ANNO_SEQ_COLORS[0]
          : (r.turn==='w' ? ANNO_STRATEGIC.w : ANNO_STRATEGIC.b));
      }
    });
    return out;
  }
  // With a profile on, a highlight's ring gets the same thin halo as an
  // arrow: a profile picks colors without asking, so one can land on a
  // square of its own hue (red on Drive-Thru's red, blue on Bauhaus's and
  // Uptown's blue, yellow on Outer Space's orange, pink on Rose's pink),
  // and the halo keeps the ring visible there. The fill is also stronger
  // than Default's 40%: at 40% it takes on the square's own hue, so on a
  // colored square two steps blur into one (yellow and orange on Drive-Thru's
  // red, red and orange on Game Boy's green, blue and light blue on Rose's
  // pink). At 70% each step keeps its own color; black stays at 55% so a
  // dark piece standing on it does not vanish (its light halo marks it).
  // Default draws as it always did.
  function annoSquareShadow(color, profiled){
    if(!profiled) return 'inset 0 0 0 3px '+color+', inset 0 0 0 999px '+color+'66';
    const halo = ANNO_LIGHT_HALO.indexOf(color)>=0 ? '5px rgba(255,255,255,.6)' : '4.5px rgba(0,0,0,.45)';
    const fill = color==='#1a1a1a' ? '8c' : 'b3';
    return 'inset 0 0 0 3px '+color+', inset 0 0 0 '+halo+', inset 0 0 0 999px '+color+fill;
  }
  // Every board's last renderMarks arguments (and the width its arrows were
  // drawn at), so a profile switch can repaint the marks already on screen.
  // A board out of sight (another view) has no size to draw arrows at, so it
  // is repainted when it shows; one that changes size (a window resized, a
  // panel opened) is repainted at its new size, as Repertoire Lab draws its
  // arrows at the board's current width: they are in px, so left alone they
  // would stay where the old size put them (2026-11-20).
  const annoBoards = new Map();
  const annoShowRO = typeof ResizeObserver==='function' ? new ResizeObserver(entries=>{
    entries.forEach(en=>{
      const el = en.target, v = annoBoards.get(el), w = el.clientWidth;
      if(!v || !w) return;
      if(v.stale || (w!==v.w && hasMarks(v.marks))){ v.stale = false; renderMarks(el, v.svgEl, v.marks, null, v.cols); }
    });
  }) : null;
  function annoRepaintAll(){
    annoBoards.forEach((v, el)=>{
      if(!el.isConnected || !hasMarks(v.marks)) return;
      if(el.clientWidth || !annoShowRO) renderMarks(el, v.svgEl, v.marks, null, v.cols);
      else v.stale = true;
    });
  }
  function setAnnoProfile(id){
    if(ANNO_PROFILE_ORDER.indexOf(id)<0) id = 'default';
    try{ lookPrefs.annoProfile = id; saveLookPrefs(); }catch(e){}
    annoSyncLabels();
    annoRepaintAll();
    nbHaloSyncAll();          // the notes diagrams and Game History's small boards: their halos as the profile has them
  }
  function cycleAnnoProfile(){
    const i = ANNO_PROFILE_ORDER.indexOf(annoProfile());
    setAnnoProfile(ANNO_PROFILE_ORDER[(i+1) % ANNO_PROFILE_ORDER.length]);
  }
  function annoDot(color){
    return '<span class="pen-dot'+(ANNO_LIGHT_HALO.indexOf(color)>=0 ? ' pen-dot-ring' : '')+(color==='#ffffff' ? ' pen-dot-white' : '')+'" style="background:'+color+';"></span>';
  }
  // One profile's text in a board's label. Every label holds all three, on
  // top of each other in one grid cell with only the active one visible,
  // so the label is as wide as the widest and switching never re-wraps the
  // row: the board does not move and the label stays under the pointer.
  function annoLabelHTML(id){
    const head = '<span aria-hidden="true">&#183; </span>Arrows: <span class="anno-profile-name">'+ANNO_PROFILES[id].label+'</span>';
    if(id==='sequential') return head+' '+ANNO_SEQ_COLORS.slice(0,4).map(annoDot).join('')+'&#8230;';
    if(id==='strategic') return head+' '+annoDot(ANNO_STRATEGIC.w)+'W '+annoDot(ANNO_STRATEGIC.b)+'B '
      +annoDot(ANNO_STRATEGIC.wx)+annoDot(ANNO_STRATEGIC.bx)+'x';
    if(id==='gamereview') return head+' '+ANNO_REVIEW_KEYS.map(p=> annoDot(p.color)).join('');
    return head;
  }
  function annoLabelTitle(id){
    if(id==='sequential') return 'Arrow colors follow the order you draw them on this position: '
      +ANNO_SEQ_NAMES.map((n,i)=> (i+1)+' '+n).join(', ')+', then green again. A highlight takes the color of the arrow before it. Click for Strategic.';
    if(id==='strategic') return 'Arrow colors follow the side: W = White green, B = Black blue, x = a capture, White red, Black yellow. A highlight takes the color of the arrow before it. Click for Game Review.';
    if(id==='gamereview') return 'Hold a color\'s first letter while you draw: '+ANNO_REVIEW_KEYS.map(p=> p.key.toUpperCase()+' '+p.name).join(', ')+'. No letter: green. Click for Default.';
    return 'Arrows use the pen color (hold Z, R, F or C to pick one). Click for Sequential: colors in the order you draw.';
  }
  // A strip of dots that must not break across lines.
  function annoDots(colors){ return '<span class="anno-dots">'+colors.map(annoDot).join('')+'</span>'; }
  function annoSettingsHint(id){
    const tail = ' Hold a pen key to pick a color yourself. Sneaky Checks keeps its own colors: there they are the answer.';
    if(id==='sequential') return 'Each arrow you draw on a position takes the next color: '
      +annoDots(ANNO_SEQ_COLORS)+' then green again. A highlight takes the color of the arrow before it.'+tail;
    if(id==='strategic') return 'Colors follow the side that moves: <span class="anno-dots">White '+annoDot(ANNO_STRATEGIC.w)+'</span>, <span class="anno-dots">Black '+annoDot(ANNO_STRATEGIC.b)
      +'</span>, <span class="anno-dots">a White capture '+annoDot(ANNO_STRATEGIC.wx)+'</span>, <span class="anno-dots">a Black capture '+annoDot(ANNO_STRATEGIC.bx)
      +'</span>. A piece keeps its side all along the line you draw, and two arrows from one square are two ideas for the same piece. A highlight takes the color of the arrow before it.'+tail;
    if(id==='gamereview') return 'Hold a color&#8217;s first letter while you draw an arrow or highlight a square: '
      +ANNO_REVIEW_KEYS.map(p=> '<span class="anno-dots">'+annoDot(p.color)+' '+p.key.toUpperCase()+' '+p.name+'</span>').join(', ')
      +'. White is see-through. No letter: green. Z, F and C still pick green, blue and yellow. On the review board B tapped on its own still plays the engine&#8217;s best move. Sneaky Checks keeps its own colors: there they are the answer.';
    // Where the label is: its tips line sits above some boards and below
    // others; Sneaky Checks has none, Game History only with a profile on.
    return 'The pen color: green, or hold Z, R, F or C while you draw for green, red, blue or yellow. You can also switch by clicking &#8220;Arrows&#8221; in the tips line above or below most boards.';
  }
  function annoMakeLabel(){
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'anno-profile';
    b.innerHTML = ANNO_PROFILE_ORDER.map(id=> '<span class="anno-pv" data-prof="'+id+'">'+annoLabelHTML(id)+'</span>').join('');
    // No focus on click: Space and the drill's letter keys must keep going
    // to the drill, not press this button again.
    b.addEventListener('mousedown', (e)=> e.preventDefault());
    b.addEventListener('click', cycleAnnoProfile);
    // Reached with Tab, Enter and Space switch the profile and go no
    // further: the drills' own Enter / Space keys (Check Storm's lock-in,
    // Ghosts' threat, King's Ground's push) listen on the document.
    b.addEventListener('keydown', (e)=>{
      if(e.key!=='Enter' && e.key!==' ') return;
      e.preventDefault(); e.stopPropagation();
      if(!e.repeat) cycleAnnoProfile();
    });
    b.addEventListener('keyup', (e)=>{
      if(e.key!=='Enter' && e.key!==' ') return;
      e.preventDefault(); e.stopPropagation();
    });
    return b;
  }
  function annoSyncLabels(){
    const id = annoProfile();
    document.documentElement.setAttribute('data-anno-prof', id==='default' ? 'off' : 'on');
    document.querySelectorAll('.anno-profile').forEach(el=>{
      el.querySelectorAll('.anno-pv').forEach(v=> v.classList.toggle('on', v.dataset.prof===id));
      el.title = annoLabelTitle(id);
      el.setAttribute('aria-label', 'Arrow colors: '+ANNO_PROFILES[id].label+'. Switch arrow colors');
      el.classList.toggle('is-default', id==='default');
    });
    document.querySelectorAll('.anno-profile-off').forEach(el=>{
      el.innerHTML = id==='default' ? '' : '&#183; Arrows: this drill sets its own colors';
      el.title = id==='default' ? '' : ANNO_PROFILES[id].label+' arrow colors are off in this drill: its yellow and purple arrows are the answer.';
    });
    document.querySelectorAll('#anno-profile-row .toggle').forEach(b=>{
      b.classList.toggle('active', b.dataset.val===id);
    });
    const hint = document.getElementById('anno-profile-hint');
    if(hint) hint.innerHTML = annoSettingsHint(id);
  }
  // One label per hint row (an off note instead on a row marked
  // data-anno-profile="off"), at the end of the row. Runs once at boot,
  // before the rows get their collapse toggle; that keeps both out of the
  // collapsible text, as their own item at the end of the row, so the row's
  // text wraps exactly as it always did. A collapsed row hides them in
  // Default (it looks as it always did) and keeps them with a profile on.
  function annoMountLabels(){
    document.querySelectorAll('.anno-hint').forEach(row=>{
      if(row.dataset.annoProfile==='off'){
        const s = document.createElement('span');
        s.className = 'anno-profile-off';
        row.appendChild(s);
      } else row.appendChild(annoMakeLabel());
    });
    annoSyncLabels();
  }

  const ARROW_SVG_NS = 'http://www.w3.org/2000/svg';
  function makeArrowOverlay(){
    const svg = document.createElementNS(ARROW_SVG_NS,'svg');
    svg.setAttribute('class','arrow-overlay');
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '5';
    return svg;
  }

  // A square's center in the overlay's px. With the board's square size given: the exact center of the grid cell its
  // element sits in, (col + .5) * size as Repertoire Lab works it out (an element's offsets are whole px, a square often
  // isn't); offsets, not the screen rect, so a transform on the board never moves it.
  function squareCenterPx(boardEl, idx, sqSize){
    const el = boardEl.querySelector('[data-idx="'+idx+'"]');
    if(!el) return null;
    const x0 = el.offsetLeft + el.offsetWidth/2, y0 = el.offsetTop + el.offsetHeight/2;
    if(!sqSize) return { x:x0, y:y0 };
    const x = (Math.floor(x0/sqSize) + 0.5)*sqSize, y = (Math.floor(y0/sqSize) + 0.5)*sqSize;
    return { x: Math.abs(x - x0) < 1 ? x : x0, y: Math.abs(y - y0) < 1 ? y : y0 };
  }

  // ---- the arrow: ONE shape for every board, Repertoire Lab's (BoardArrows.jsx, 2026-11-20; its proportions "lifted
  // from chess.com's own arrow polygons") ----
  // In squares: a .22 shaft; a head .36 long and .52 across, its tip on the target square's center; the tail .36 up the
  // FIRST leg, clear of the piece it leaves; the shaft stops exactly where the head begins. A knight's hop bends at a right
  // angle, long leg first, the corner on the bend square's center, with a sharp (mitered) outer corner. Nothing rounded.
  const ARROW_SHAFT = 0.22, ARROW_HEAD_LEN = 0.36, ARROW_HEAD_HALF = 0.26, ARROW_TAIL = 0.36;
  // ax..by: the two squares' centers in any unit; dr, dc: the hop in ranks and files (a knight's is bent); sq: a square
  // in that unit (1 in a viewBox of 0 0 8 8, the px of one on a board's own overlay); k: the head's scale (1 = RL's).
  // -> null for one square, else { pts: the shaft's points (tail, [corner,] head base), head: [tip, wing, wing],
  //    pathD: the shaft as a path, triPoints: the head's points, len1: the shaft's first leg (tail to corner or base) }
  function annoArrowShape(ax, ay, bx, by, dr, dc, sq, k){
    sq = sq || 1; k = k || 1;
    if(ax===bx && ay===by) return null;
    const headLen = sq*ARROW_HEAD_LEN*k, headHalf = sq*ARROW_HEAD_HALF*k;
    const start = { x:ax, y:ay }, end = { x:bx, y:by };
    const corner = KNIGHT_OFFSETS.some(([x,y])=> x===dr && y===dc)
      ? (Math.abs(dr)>Math.abs(dc) ? { x:ax, y:by } : { x:bx, y:ay }) : null;
    // the head aimed along the last leg
    const legFrom = corner || start;
    const vx = end.x - legFrom.x, vy = end.y - legFrom.y, len = Math.hypot(vx, vy) || 1;
    const ux = vx/len, uy = vy/len;
    // the tail walked up the first leg
    const legTo = corner || end;
    const tx = legTo.x - start.x, ty = legTo.y - start.y, tlen = Math.hypot(tx, ty) || 1;
    const tail = sq*ARROW_TAIL;
    const tailX = start.x + (tx/tlen)*tail, tailY = start.y + (ty/tlen)*tail;
    const baseX = end.x - ux*headLen, baseY = end.y - uy*headLen;
    const px = -uy, py = ux;
    const pts = corner ? [[tailX, tailY], [corner.x, corner.y], [baseX, baseY]] : [[tailX, tailY], [baseX, baseY]];
    const head = [[end.x, end.y], [baseX + px*headHalf, baseY + py*headHalf], [baseX - px*headHalf, baseY - py*headHalf]];
    return { pts, head,
      pathD: 'M '+pts.map(p=> p[0]+','+p[1]).join(' L '),
      triPoints: head.map(p=> p[0]+','+p[1]).join(' '),
      len1: Math.hypot(pts[1][0] - tailX, pts[1][1] - tailY) };
  }
  // Safari (WebKit) draws a mitered join as a bevel when the stroke is thin in its own element's user units: a .22 shaft
  // in a viewBox of 0 0 8 8 lost the knight L's sharp corner on iPad and iPhone (2026-11-20; .44 wide, or x10, x100 or px
  // numbers, were sharp; Chrome draws all of them sharp). So an arrow drawn in square units (the engine's, the tactic's,
  // the small boards') is drawn ARROW_UNIT_K times bigger inside its own group, scaled back by 1/K: every stroke
  // in it 1 unit wide or more where it is drawn, the same picture on screen. The px boards (renderMarks) need none.
  const ARROW_UNIT_K = 100;
  // the one place that applies it: g (the arrow's group) scaled by 1/K -> geo (annoArrowShape, in square units) in g's own
  // units, with K; the caller's widths, dash lengths and dash offset inside g are times K too
  function annoArrowUnits(g, geo){
    const K = ARROW_UNIT_K, s = (p)=> [p[0]*K, p[1]*K], pts = geo.pts.map(s), head = geo.head.map(s);
    g.setAttribute('transform', 'scale('+(1/K)+')');
    return { pts, head, K,
      pathD: 'M '+pts.map(p=> p[0]+','+p[1]).join(' L '),
      triPoints: head.map(p=> p[0]+','+p[1]).join(' '),
      len1: geo.len1*K };
  }
  // Faded arrows (2026-11-22; the user: arrows "cover information or marks that I have", so "at least 30% more
  // transparent"): every arrow on every board is drawn ARROW_FADE times as solid as before. RL's .85 is .55 now, the
  // engine's group .85 is .55 (its colors' own alpha kept) and the tactic's 1 is .65. Chess Arcade's
  // transparent white was .55 already and keeps it (2026-11-23), so white matches the rest. This is the one number that
  // tunes them all. It is on each arrow's own group, so a halo or
  // a white edge fades with its arrow and the head and shaft never darken where they meet. Arrows only: square marks,
  // highlights, CLAMP rings and letters, tactic icons and step numbers, last-move squares, the side-line highlighter and
  // the eval bar keep their own.
  const ARROW_FADE = 0.65;
  // an arrow group's opacity attribute: v (its look before 2026-11-22) times ARROW_FADE, to 2 places
  function arrowOp(v){ return String(Math.round(v * ARROW_FADE * 100) / 100); }
  // RL's finish: each arrow its own group, faded as one (annoArrowOp, arrowOp), the shaft and
  // head in it opaque (an engine arrow's color has RL's own alpha too, o.alpha, the same on both), so a halo never shows
  // through the arrow and the corner and the head's joint have no darker seam; butt ends, a mitered corner (the default
  // miter limit, 4, keeps a right angle sharp). Inside, always these four: [halo shaft, halo head, shaft, head]; the halo
  // pair is stroke none where there is no halo.
  // o: { shaft, halo (a color or null), haloShaft, haloHead (its widths), op (the group's), alpha (the color's own), units
  //      (true: geo and the widths in square units, drawn at ARROW_UNIT_K, annoArrowUnits) }
  function annoArrowG(geo, color, o){
    const mk = (tag, attrs)=>{ const e = document.createElementNS(ARROW_SVG_NS, tag); Object.keys(attrs).forEach(k=> e.setAttribute(k, attrs[k])); return e; };
    const g = mk('g', { opacity:String(o.op) }), h = o.halo || 'none';
    if(o.units) geo = annoArrowUnits(g, geo);
    const K = o.units ? geo.K : 1;
    g.appendChild(mk('path', { d:geo.pathD, fill:'none', stroke:h, 'stroke-width':String(o.haloShaft*K), 'stroke-linecap':'butt', 'stroke-linejoin':'miter' }));
    g.appendChild(mk('polygon', { points:geo.triPoints, fill:'none', stroke:h, 'stroke-width':String(o.haloHead*K), 'stroke-linejoin':'round' }));
    const line = mk('path', { d:geo.pathD, fill:'none', stroke:color, 'stroke-width':String(o.shaft*K), 'stroke-linecap':'butt', 'stroke-linejoin':'miter' });
    const tri = mk('polygon', { points:geo.triPoints, fill:color });
    if(o.alpha!=null && o.alpha<1){ line.setAttribute('stroke-opacity', String(o.alpha)); tri.setAttribute('fill-opacity', String(o.alpha)); }
    g.appendChild(line); g.appendChild(tri);
    return g;
  }
  // the group's opacity: RL's .85 faded by ARROW_FADE (2026-11-22), .55; the Game Review pens' transparent white
  // (2026-11-10) stays at its .55 (the user, 2026-11-23: at .36 it nearly vanished on light squares)
  function annoArrowOp(color){ return String(color).toLowerCase()==='#ffffff' ? '0.55' : arrowOp(0.85); }
  // RL's halo rule: a halo while an arrow profile is on (Sequential, Strategic, Game Review), never in Default; light for
  // the two darkest colors, dark for the rest
  function annoHaloOn(){ return annoProfile()!=='default'; }
  function annoHaloOf(color){ return ANNO_LIGHT_HALO.indexOf(String(color).toLowerCase())>=0 ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.45)'; }

  // sqMeta / segs / n are the profile bookkeeping (see ANNO_PROFILES); a
  // board adds marks.pos() for the position it shows.
  function newMarks(){ return { arrows:[], squares:{}, sqMeta:{}, segs:[], n:0 }; }
  function hasMarks(marks){ return marks.arrows.length>0 || Object.keys(marks.squares).length>0; }
  function clearMarksObj(marks){
    marks.arrows.length = 0;
    Object.keys(marks.squares).forEach(k=> delete marks.squares[k]);
    // The count starts over with the marks: the next arrow is step 1.
    if(marks.sqMeta) Object.keys(marks.sqMeta).forEach(k=> delete marks.sqMeta[k]);
    if(marks.segs) marks.segs.length = 0;
    marks.n = 0;
  }

  // Redraws both the highlight box-shadows and the arrow SVG for one board.
  // Call after every renderBoard() (which wipes the squares) and whenever
  // marks change.
  // cols defaults to 8 for every normal chess board; King's Ground is the
  // one board in the file that isn't 8-wide (its mini-puzzles run on a 5 or
  // 6-wide grid), and both the square-size math and the rank/col decoding
  // below need to know that or arrows come out sized and bent for the
  // wrong board entirely -- idxRC() itself is hardcoded to /8 and %8, so
  // it's deliberately not reused here.
  function renderMarks(boardEl, svgEl, marks, board, cols){
    cols = cols || 8;
    if(annoShowRO && !annoBoards.has(boardEl)) annoShowRO.observe(boardEl);
    annoBoards.set(boardEl, { svgEl, marks, cols, stale:false, w:boardEl.clientWidth });
    // null in Default and on a board that opts out: every mark is drawn in
    // its stored color, exactly as before profiles existed.
    const prof = marks.noProfile ? null : annoResolveColors(marks, annoProfile());
    boardEl.querySelectorAll('.sq').forEach(sq=>{ sq.style.boxShadow=''; if(sq.classList.contains('anno-hl')){ sq.classList.remove('anno-hl'); sq.style.removeProperty('--hl'); } });
    Object.entries(marks.squares).forEach(([idx,color])=>{
      if(prof) color = prof.squares[idx];
      const sq = boardEl.querySelector('[data-idx="'+idx+'"]');
      if(sq){ sq.style.boxShadow = annoSquareShadow(color, !!prof); sq.classList.add('anno-hl'); sq.style.setProperty('--hl', color); }
    });

    while(svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
    const w = boardEl.clientWidth || 1;
    const sqSize = w/cols, shaft = sqSize*ARROW_SHAFT;
    // Repertoire Lab's arrows (annoArrowShape, annoArrowG) in px, so the halo's 3 px are px; the halo while a profile is
    // on, never on a board that opts out of profiles. A knight-shaped hop on this board's own grid (cols) bends.
    const halo = !marks.noProfile && annoHaloOn();
    marks.arrows.forEach(({from,to,color}, ai)=>{
      if(prof) color = prof.arrows[ai];
      const a = squareCenterPx(boardEl, from, sqSize), b = squareCenterPx(boardEl, to, sqSize);
      if(!a || !b) return;
      const dr = Math.floor(to/cols) - Math.floor(from/cols), dc = to%cols - from%cols;
      const geo = annoArrowShape(a.x, a.y, b.x, b.y, dr, dc, sqSize);
      if(!geo) return;
      svgEl.appendChild(annoArrowG(geo, color, { shaft, halo: halo ? annoHaloOf(color) : null, haloShaft:shaft + 3, haloHead:3, op:annoArrowOp(color) }));
    });
  }

  // shouldSkip lets a drill reserve certain right-click modifier combos for
  // its own purposes (Drill 1's tag hotkeys) — annotation backs off when it
  // returns true, leaving that gesture entirely to the drill.
  // forceColor pins every arrow this board draws to one colour — used by
  // drills where the arrows are the answer, not free annotation. Pass a
  // function when the colour depends on what the drill is asking for.
  // Hold to draw, with a finger or a pencil (wireAnnotations below): a
  // press resting this long on a square turns into drawing, and one that
  // moves this far first is a piece drag or a scroll instead. While one is
  // drawing, wireDrag stands down and the page doesn't scroll under it; and
  // the lift isn't a tap (fastBoardTaps, and the click after it).
  const ANNO_HOLD_MS = 350, ANNO_HOLD_SLOP = 6;
  let annoHoldActive = false, annoHoldEndedAt = -Infinity;
  // Held: the page doesn't scroll. The listener sits on each board (wireAnnotations), where a
  // hold starts and its touch stays, never on the window: there a non-passive touchmove made
  // iOS wait for this page's script before every scroll anywhere (Game History, busy loading,
  // wouldn't scroll at all).
  function annoHoldNoScroll(e){ if(annoHoldActive && e.cancelable) e.preventDefault(); }
  // On a touch-first screen the boards' tips say what a finger does (the
  // hold above), not what the right button does. Only the plain tips are
  // reworded; a drill's own instructions are left as written.
  (function touchAnnoHints(){
    if(!window.matchMedia || !matchMedia('(pointer:coarse)').matches) return;
    const SWAP = [
      [/^(\u00b7\s*)?right-click-drag: arrow$/i, 'hold, then drag: arrow'],
      [/^(\u00b7\s*)?(plain )?right-click: highlight$/i, 'hold and lift: highlight'],
      [/^(\u00b7\s*)?left-click: clear$/i, 'tap: clear'],
    ];
    document.querySelectorAll('.anno-hint > span').forEach(sp=>{
      if(sp.children.length) return;
      const t = sp.textContent.trim();
      for(const [re, txt] of SWAP){
        const m = t.match(re);
        if(!m) continue;
        sp.textContent = m[1] ? '\u00b7 '+txt : txt.charAt(0).toUpperCase()+txt.slice(1);
        break;
      }
    });
  })();
  // The click a browser may send after the lift that ends a drawing. Only
  // until the next press: a tap straight after is a tap.
  function annoSwallowClickNear(x, y){
    const done = ()=>{
      window.removeEventListener('click', swallow, true);
      window.removeEventListener('pointerdown', done, true);
    };
    const swallow = (ev)=>{
      if(Math.hypot(ev.clientX-x, ev.clientY-y) > 30) return;
      ev.stopImmediatePropagation(); ev.preventDefault();
      done();
    };
    window.addEventListener('click', swallow, true);
    window.addEventListener('pointerdown', done, true);
    setTimeout(done, 700);
  }

  function wireAnnotations(boardEl, getMarks, onChange, shouldSkip, forceColor, moveFirst){
    let fromIdx = null;
    boardEl.addEventListener('touchmove', annoHoldNoScroll, { passive:false });
    // A mark from one square to another (the same square: a highlight) onto
    // `marks` - a right button's release, or a held finger's lift.
    function applyMark(marks, fromIdx, toIdx){
      const forced = (typeof forceColor==='function' ? forceColor() : forceColor);
      const hk = forced ? null : heldPenKey(), held = hk ? hk.color : null;
      if(hk) penKeysUsed.add(hk.key);
      const color = forced || held || DEFAULT_PEN_COLOR;   // the same color as ever
      // A forced color is the drill's, so it is stored plain like the
      // app's own marks and no profile touches it. Anything else is a user
      // mark: auto when no pen key was held.
      const user = !forced, auto = !held;
      // Redrawing a mark removes it when it is the same mark. In Default
      // that means the same color, as always; with a profile on, a keyless
      // mark only matches a keyless one (its shown color is derived).
      const prof = user && !marks.noProfile && annoDerived();
      const sameAs = (exColor, exAuto)=> (prof && typeof exAuto==='boolean')
        ? (exAuto===auto && exColor===color) : exColor===color;
      if(toIdx===fromIdx){
        if(!marks.sqMeta) marks.sqMeta = {};
        const m = marks.sqMeta[toIdx];
        const exColor = marks.squares[toIdx];
        if(sameAs(exColor, m && m.color===exColor ? m.auto : undefined)){
          delete marks.squares[toIdx]; delete marks.sqMeta[toIdx];
        } else {
          marks.squares[toIdx] = color;
          if(user){ const st = annoStamp(marks); marks.sqMeta[toIdx] = { auto, color, seq:st.seq, seg:st.seg }; }
          else delete marks.sqMeta[toIdx];
        }
      } else {
        const make = ()=>{
          const a = {from:fromIdx, to:toIdx, color};
          if(user){ const st = annoStamp(marks); a.auto = auto; a.seq = st.seq; a.seg = st.seg; }
          return a;
        };
        const i = marks.arrows.findIndex(a=> a.from===fromIdx && a.to===toIdx);
        if(i>=0){
          const existing = marks.arrows[i];
          marks.arrows.splice(i,1);
          if(!sameAs(existing.color, existing.auto)) marks.arrows.push(make());
        } else {
          marks.arrows.push(make());
        }
      }
    }
    // What a mark from one square to another (the same square: a highlight)
    // would make, drawn from a copy of the marks, so nothing (a drill's answer
    // check) hears of it until it is made; to null: the marks as they are.
    function annoPreview(from, to){
      const ab = annoBoards.get(boardEl);
      if(!ab) return;
      const real = getMarks();
      if(to==null){ renderMarks(boardEl, ab.svgEl, real, null, ab.cols); return; }
      const copy = Object.assign({}, real, {
        arrows: real.arrows.slice(), squares: Object.assign({}, real.squares),
        sqMeta: real.sqMeta ? Object.assign({}, real.sqMeta) : undefined,
        segs: real.segs ? real.segs.slice() : undefined,
      });
      applyMark(copy, from, to);
      renderMarks(boardEl, ab.svgEl, copy, null, ab.cols);
    }
    // A right-drag shows its arrow as the pointer goes, square by square, as
    // Repertoire Lab's drawing boards (Practice, Learn, Study, the line
    // viewer) do, and is gone again over the start square or off the board.
    // Not on the review board: RL's analysis board shows none either. Only
    // while the right button is down (e.buttons); the release draws, as ever.
    const dragLive = boardEl.id!=='hv-board';
    let dragTo = null;
    function dragShow(to){ if(to===dragTo) return; dragTo = to; annoPreview(fromIdx, to===fromIdx ? null : to); }
    boardEl.addEventListener('contextmenu', (e)=> e.preventDefault());
    boardEl.addEventListener('mousedown', (e)=>{
      if(e.button!==2) return;
      if(shouldSkip && shouldSkip(e)){ fromIdx=null; return; }
      const sqEl = e.target.closest('.sq');
      fromIdx = sqEl ? Number(sqEl.dataset.idx) : null;
      dragTo = fromIdx;
    });
    boardEl.addEventListener('mousemove', (e)=>{
      if(!dragLive || fromIdx==null) return;
      if(!(e.buttons & 2)){ dragShow(fromIdx); return; }
      const sqEl = e.target.closest ? e.target.closest('.sq') : null;
      dragShow(sqEl && boardEl.contains(sqEl) ? Number(sqEl.dataset.idx) : null);
    });
    boardEl.addEventListener('mouseleave', ()=>{ if(dragLive && fromIdx!=null) dragShow(null); });
    boardEl.addEventListener('mouseup', (e)=>{
      if(e.button!==2) return;
      if(fromIdx==null) return;
      const shown = dragTo!=null && dragTo!==fromIdx;
      dragTo = null;
      if(shouldSkip && shouldSkip(e)){ if(shown) annoPreview(fromIdx, null); fromIdx=null; return; }
      const sqEl = e.target.closest('.sq');
      const toIdx = sqEl ? Number(sqEl.dataset.idx) : null;
      if(toIdx!=null){
        applyMark(getMarks(), fromIdx, toIdx);
        onChange();
      } else if(shown) annoPreview(fromIdx, null);
      fromIdx = null;
    });

    // Hold to draw: a finger or a pencil has no right button, so one held
    // on a square for a moment stands in for it (the Private Student
    // Planner's gesture, as in Repertoire Lab). Hold, then drag to another
    // square for an arrow, or lift where it is for a highlight; what the
    // lift will do shows as the finger goes, drawn from a copy of the marks
    // so nothing (a drill's answer check) hears about it until the lift.
    // A finger that moves first is a piece drag or a scroll, and a quick tap
    // is the click below, which clears.
    let hold = null;
    function sqIdxAt(x, y){
      const el = document.elementFromPoint(x, y);
      const sq = el && el.closest ? el.closest('.sq') : null;
      return sq && boardEl.contains(sq) ? Number(sq.dataset.idx) : null;
    }
    function holdPreview(){
      if(hold) annoPreview(hold.from, hold.to);
    }
    function onHoldMove(e){
      if(!hold || e.pointerId!==hold.id) return;
      if(!hold.held){
        if(Math.hypot(e.clientX-hold.x, e.clientY-hold.y) >= ANNO_HOLD_SLOP) endHold(false);
        return;
      }
      const to = sqIdxAt(e.clientX, e.clientY);
      if(to!=null && to!==hold.to){ hold.to = to; holdPreview(); }
    }
    function onHoldUp(e){
      if(!hold || e.pointerId!==hold.id) return;
      endHold(true, e);
    }
    function onHoldCancel(e){
      if(!hold || e.pointerId!==hold.id) return;
      endHold(false);
    }
    function endHold(commit, e){
      const h = hold;
      if(!h) return;
      hold = null;
      clearTimeout(h.timer);
      window.removeEventListener('pointermove', onHoldMove, true);
      window.removeEventListener('pointerup', onHoldUp, true);
      window.removeEventListener('pointercancel', onHoldCancel, true);
      if(!h.held) return;
      annoHoldActive = false;
      annoHoldEndedAt = performance.now();
      if(commit && e){
        annoSwallowClickNear(e.clientX, e.clientY);
        applyMark(getMarks(), h.from, h.to);
        onChange();
      } else {
        // Given up: back to the marks as they are.
        const ab = annoBoards.get(boardEl);
        if(ab) renderMarks(boardEl, ab.svgEl, getMarks(), null, ab.cols);
      }
    }
    boardEl.addEventListener('pointerdown', (e)=>{
      if(e.pointerType==='mouse' || !e.isPrimary || e.button!==0) return;
      if(shouldSkip && shouldSkip(e)) return;
      const from = sqIdxAt(e.clientX, e.clientY);
      if(from==null) return;
      // A finger on a piece that can be picked up is picking it up, however
      // long it rests there: no hold to draw from it (pieceComesFirst).
      if(pieceComesFirst(boardEl, from, e)){ endHold(false); return; }
      endHold(false);
      const h = { id:e.pointerId, from, to:from, x:e.clientX, y:e.clientY, held:false, timer:0 };
      hold = h;
      h.timer = setTimeout(()=>{
        // A piece already on its way (dragged past wireDrag's own slop) is
        // a move, not a drawing.
        if(hold!==h || boardEl.querySelector('.dragging-from') || (shouldSkip && shouldSkip(e))){ endHold(false); return; }
        h.held = true;
        annoHoldActive = true;
        // The piece under the finger was coming up with it (wireDrag, from the
        // press): it goes back down now, not at the finger's next move.
        const dragging = dragBoards.get(boardEl);
        if(dragging && dragging.cancel) dragging.cancel();
        holdPreview();
      }, ANNO_HOLD_MS);
      window.addEventListener('pointermove', onHoldMove, true);
      window.addEventListener('pointerup', onHoldUp, true);
      window.addEventListener('pointercancel', onHoldCancel, true);
    });

    // Capture phase so this runs before a drill's own bubble-phase click
    // handling — a click that lands on marks just dismisses them, exactly
    // like lichess/chess.com.
    boardEl.addEventListener('click', (e)=>{
      const marks = getMarks();
      if(hasMarks(marks)){
        const after = api.onClear ? api.onClear(marks) : null;      // (the review board: what this click takes off, for its Undo clear)
        clearMarksObj(marks);
        onChange();
        if(after) after();
        // the puzzle board only (moveFirst): with a piece picked this click is its move (after a hint, the target square)
        if(!(moveFirst && moveFirst())) e.stopImmediatePropagation();
      }
    }, true);
    const api = { apply:(from, to)=>{ applyMark(getMarks(), from, to); onChange(); }, onClear:null };      // apply: Click to draw (hvCd); onClear: Undo clear (hvUc)
    return api;
  }

