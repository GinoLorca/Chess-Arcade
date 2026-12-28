  /* ---- Rich notes ----
     A game note stays ONE string in GN.notes[id].text (at most 10,000
     characters), so the store, the Lichess sync and its data-safety rules
     (seen lists, conflicts, tombstones, base) work on it unchanged. Three
     kinds, told apart by the first characters:
       plain: anything not starting with U+2063 (every note written before
         rich notes). Each line is a paragraph, verbatim; no markup is read.
       rich (v1): one U+2063, then one block per line: '# ' heading, '- '
         bullet, 'N. ' numbered, a whole-line '[diagram ...]' board
         diagram, else a paragraph. Inline: ** bold, * italic, __ underline
         (toggles, reset at the end of each line); a backslash makes the
         next character literal. Every rich note before 2026-11-02, read
         and written exactly as then.
       rich (v2, 2026-11-02): two U+2063, then v1 and: '## ' to '#### '
         Heading 2 to 4, '---' a divider line, {G} {R} {B} {Y} {O} {P} {K}
         {L} {N} a text color (the arrow colors' letters) and {/} back to
         the note's own (inside a line). Written only when a note uses one
         of these; a first line that's a diagram is written '\[diagram'.
         Since 2026-11-04 also a word link: {>28} a main-line move (its
         ply), {>25.a7a6.d5c7} a side line (the ply it leaves the game
         from and its moves), up to {>} (always written): words as a link
         to a move, a state of the line as a color is, so marks and colors
         may change inside it. The move isn't checked here (hvWlNode): gone,
         the words read as plain text. An old build sees text it doesn't
         escape, as with colors; one that knows v2 but not word links (2026-11-02
         to 11-04) writes a note whose only v2 feature is a link as v1, or
         plain, with the tokens as they were. So an open and a close on one
         line read as a word link in any note (only those: colors stay text
         there, a plain note's other lines stay verbatim), and this build
         never writes such text unescaped, even a plain note's (v2 then).
     Old builds read v2 as v1 with the second U+2063 starting its first
     line: they show the new markup as text and write it back unchanged
     ('{' is no escape of theirs; the doubled marker keeps it rich), so an
     edit on a device still on an old build keeps the formatting. Typing
     before that U+2063 there (Cmd+Up, Home, a new line above the first)
     leaves it inside the text, and the old build writes the note as v1,
     or as plain text when it sees no formatting of its own. No build
     types or pastes a U+2063, and this one escapes one in the text
     wherever it could read as a marker, so a bare one after the markers
     is that marker moved: when
     the note then reads something of v2's it reads as v2 again, the
     U+2063 gone (2026-11-02; else as before). From plain text (the old
     build's lines, its escapes gone) only what it can't read is taken as
     markup: '---', '## ' to '#### ', the colors, and on the marker's own
     line any v2 line. Backspace at the very start, or the first line
     deleted whole, takes the marker away: then the note is what the old
     build saved, so every device should be on this build before notes
     use the new formatting. A line
     of text the new markup would read ('\---', '\## x', '\{R}') comes back
     from an old build without its backslash. Old builds show the markup
     as text (the markers are invisible), which reads fine on lichess.org.
     The editor writes plain whenever nothing is formatted, so typing with
     no formatting stores exactly what the old textarea did.
     Note text never goes into innerHTML, an attribute, CSS or a URL: the
     DOM is built from text nodes, b/i/u elements and color spans (a class
     per letter, nb-c-R), and a word link's <a> (data-l holds only what
     NB_WL_REF lets through); a diagram is drawn only from values that passed
     their regexes, colors only from the code map below and the CSS. Both
     note fields (#hv-note in the review, #gn-text in the
     pop-up) are contenteditable divs with a textarea-like shim (value,
     select, setSelectionRange), so the GN code below drives them as it
     drove the textareas. Everything here is a var or a function: the GN
     block reads these names. */
  var NB_MARK = '\u2063', NB_MAX = 10000, NB_MAX_DG = 20;
  var NB_LIMIT_MSG = 'That\u2019s the 10,000-character limit for a note.';
  // diagram color codes -> app constants (ANNO_SEQ_COLORS; G/R/Y/B are Lichess's %cal letters)
  var NB_CODES = { G:'#2ecc71', Y:'#e8b339', B:'#3b9cff', R:'#e5534b', O:'#f97316', P:'#8b5cf6', K:'#f472b6', L:'#7dd3fc', N:'#8b5a2b', X:'#1a1a1a', W:'#ffffff' };
  var NB_LABEL_RE = /^[A-Za-z0-9.+#=\- ]{0,40}$/;
  var NB_FEN_RE = /^[1-8pnbrqkPNBRQK]{1,8}(\/[1-8pnbrqkPNBRQK]{1,8}){7} [wb] (-|(?=[KQkq])K?Q?k?q?) (-|[a-h][36]) \d{1,3} \d{1,4}$/;
  var NB_ARROW_RE = /^[GYBROPKLNXW][a-h][1-8][a-h][1-8]$/, NB_SQ_RE = /^[GYBROPKLNXW][a-h][1-8]$/;
  var NB_UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
  var NB_EXTRA_RE = /^[a-z][a-z0-9-]{0,19}( [A-Za-z0-9 .,:;+#=\/-]{1,200})?$/;   // fields a later version may add: kept verbatim
  var NB_KNOWN = ['fen', 'arrows', 'squares', 'ply', 'line', 'flip'];
  // text colors: the arrow colors but black (X), in the menu's order; drawn from CSS custom properties per skin
  // (--nb-c-R ...), each at least 4.5:1 on the note's background
  var NB_TCODES = ['G', 'R', 'B', 'Y', 'O', 'P', 'K', 'L', 'N'];
  var NB_TNAMES = { G:'Green', R:'Red', B:'Blue', Y:'Yellow', O:'Orange', P:'Purple', K:'Pink', L:'Light blue', N:'Brown' };
  var NB_TC_RE = /^[GRBYOPKLN]$/;
  var NB_ESC1 = /[\\*_\[\u2063]/g, NB_ESC2 = /[\\*_\[\u2063]|\{(?=[GRBYOPKLN\/]\})|\{(?=>(?:(?:0|[1-9]\d{0,3})(?:\.[a-h][1-8][a-h][1-8][qrbn]?){0,60})?\})/g;     // v1's escapes (as before 2026-11-02, and a U+2063: never a marker); v2's add a '{' that would read as a color or a word link
  // a word link's move: a main-line ply, or a side line's base ply and its moves (hvNodeRef's two kinds, as text); its token
  var NB_WL_REF = /^(?:0|[1-9]\d{0,3})(?:\.[a-h][1-8][a-h][1-8][qrbn]?){0,60}$/;
  var NB_WL_TOK = /^\{>((?:0|[1-9]\d{0,3})(?:\.[a-h][1-8][a-h][1-8][qrbn]?){0,60})?\}/;
  var NB_WL_PAIR = /\{>(?:0|[1-9]\d{0,3})(?:\.[a-h][1-8][a-h][1-8][qrbn]?){0,60}\}[^\n]+?\{>\}/;      // an open and a close: words linked, whatever the note's version (above)
  var nbDgData = new WeakMap();      // diagram island element -> its diagram
  var nbHrEls = new WeakSet();       // divider line islands
  var NB_EDS = [];
  var NB_MAC = /Mac|iPhone|iPad|iPod/.test((navigator.platform || '') + ' ' + (navigator.userAgent || ''));

  // ---- the model: { rich, blocks:[ {t:'p'|'h'|'li'|'ol', lv?, runs:[{text,b,i,u,c?}]} | {t:'dg', dg} | {t:'hr'} ] } ----
  // lv: a heading's level 2-4 (none: Heading 1, as every heading before 2026-11-02); c: a text color's letter
  // (none: the note's own color); l: a word link's move (a ref, NB_WL_REF). The two islands (a diagram, a divider line) hold no text and count as one unit.
  function nbRun(text, b, i, u, c, l){
    const r = { text:String(text), b:!!b, i:!!i, u:!!u };
    if(c && NB_TC_RE.test(c)) r.c = c;
    if(l && NB_WL_REF.test(l)) r.l = l;
    return r;
  }
  function nbPush(runs, r){
    if(!r || !r.text) return runs;
    const l = runs[runs.length-1];
    if(l && l.b===!!r.b && l.i===!!r.i && l.u===!!r.u && (l.c || '')===(r.c || '') && (l.l || '')===(r.l || '')) l.text += r.text;
    else runs.push(nbRun(r.text, r.b, r.i, r.u, r.c, r.l));
    return runs;
  }
  function nbIsl(b){ return !!b && (b.t==='dg' || b.t==='hr'); }
  function nbIslEl(el){ return !!el && (nbDgData.has(el) || nbHrEls.has(el)); }
  function nbLv(b){ return b && b.t==='h' ? Math.max(1, Math.min(4, b.lv || 1)) : 0; }
  // a block's type (and a heading's level), as the model writes it: {t:'h', lv:2, runs} with lv only from 2
  function nbSetT(b, t, lv){
    b.t = t;
    if(t==='h' && lv > 1) b.lv = lv; else delete b.lv;
    return b;
  }
  function nbWithRuns(b, runs){ return b.t==='h' && b.lv > 1 ? { t:'h', lv:b.lv, runs } : { t:b.t, runs }; }
  function nbRunsText(runs){ let s = ''; for(const r of runs) s += r.text; return s; }
  function nbRunsLen(runs){ let n = 0; for(const r of runs) n += r.text.length; return n; }
  function nbSlice(runs, a, b){
    const out = [];
    let p = 0;
    for(const r of runs){
      const L = r.text.length, s = Math.max(a, p), e = Math.min(b, p+L);
      if(e > s) nbPush(out, nbRun(r.text.slice(s-p, e-p), r.b, r.i, r.u, r.c, r.l));
      p += L;
    }
    return out;
  }
  function nbConcat(a, b){ const out = []; a.forEach(r=> nbPush(out, r)); b.forEach(r=> nbPush(out, r)); return out; }
  function nbCopyBlock(b){
    if(b.t==='dg') return { t:'dg', dg:b.dg };
    if(b.t==='hr') return { t:'hr' };
    return nbWithRuns(b, b.runs.map(r=> nbRun(r.text, r.b, r.i, r.u, r.c, r.l)));
  }
  function nbBlockLen(b){ return nbIsl(b) ? 1 : nbRunsLen(b.runs); }
  function nbCmp(p, q){ return (p.k - q.k) || (p.o - q.o); }
  function nbClampPos(B, p){
    if(!B.length) return { k:0, o:0 };
    const k = Math.max(0, Math.min(p ? p.k : B.length-1, B.length-1));
    return { k, o: Math.max(0, Math.min(p ? p.o : Infinity, nbBlockLen(B[k]))) };
  }
  function nbEndPos(B){ return B.length ? { k:B.length-1, o:nbBlockLen(B[B.length-1]) } : { k:0, o:0 }; }

  function nbValidFen(f){
    if(typeof f!=='string' || f.length > 100 || !NB_FEN_RE.test(f)) return false;
    let wk = 0, bk = 0;
    for(const r of f.split(' ')[0].split('/')){
      let n = 0;
      for(const ch of r){
        if(ch >= '1' && ch <= '8') n += Number(ch);
        else { n++; if(ch==='K') wk++; else if(ch==='k') bk++; }
      }
      if(n!==8) return false;
    }
    return wk===1 && bk===1;
  }
  // A whole line '[diagram LABEL | fen ... | arrows ... | squares ... | ply N | line P uci... | flip]',
  // or null (then it shows as text).
  function nbParseDiagram(line){
    if(typeof line!=='string' || line.length > 1500 || line.slice(0, 8)!=='[diagram' || line.charAt(line.length-1)!==']') return null;
    const parts = line.slice(8, -1).split(' | ');
    const head = parts.shift();
    let label = '';
    if(head){
      if(head.charAt(0)!==' ') return null;
      label = head.slice(1);
      if(!NB_LABEL_RE.test(label)) return null;
    }
    const dg = { label, fen:null, arrows:[], squares:[], ply:null, line:null, flip:false, extra:[] };
    const seen = {};
    for(const f of parts){
      const sp = f.indexOf(' '), k = sp < 0 ? f : f.slice(0, sp), v = sp < 0 ? '' : f.slice(sp+1);
      if(NB_KNOWN.indexOf(k) >= 0){ if(seen[k]) return null; seen[k] = 1; }
      if(k==='fen'){ if(!nbValidFen(v)) return null; dg.fen = v; }
      else if(k==='arrows'){
        const a = v ? v.split(' ') : [];
        if(!a.length || a.length > 24) return null;
        for(const t of a){
          if(!NB_ARROW_RE.test(t) || t.slice(1, 3)===t.slice(3, 5)) return null;
          dg.arrows.push({ c:t.charAt(0), f:t.slice(1, 3), t:t.slice(3, 5) });
        }
      } else if(k==='squares'){
        const a = v ? v.split(' ') : [];
        if(!a.length || a.length > 32) return null;
        const have = {};
        for(const t of a){
          if(!NB_SQ_RE.test(t) || have[t.slice(1)]) return null;
          have[t.slice(1)] = 1;
          dg.squares.push({ c:t.charAt(0), s:t.slice(1) });
        }
      } else if(k==='ply'){
        if(!/^\d{1,3}$/.test(v)) return null;
        dg.ply = Number(v);
      } else if(k==='line'){
        const a = v.split(' ');
        if(a.length < 2 || a.length > 61 || !/^\d{1,3}$/.test(a[0])) return null;
        for(const u of a.slice(1)) if(!NB_UCI_RE.test(u)) return null;
        dg.line = [Number(a[0])].concat(a.slice(1));
      } else if(k==='flip'){
        if(v) return null;
        dg.flip = true;
      } else {
        if(!NB_EXTRA_RE.test(f) || dg.extra.length >= 8) return null;
        dg.extra.push(f);
      }
    }
    if(!dg.fen || (dg.ply!=null && dg.line)) return null;
    return dg;
  }
  function nbSerDiagram(dg){
    let s = '[diagram' + (dg.label ? ' '+dg.label : '') + ' | fen ' + dg.fen;
    if(dg.arrows.length) s += ' | arrows ' + dg.arrows.map(a=> a.c+a.f+a.t).join(' ');
    if(dg.squares.length) s += ' | squares ' + dg.squares.map(q=> q.c+q.s).join(' ');
    if(dg.line) s += ' | line ' + dg.line.join(' ');
    else if(dg.ply!=null) s += ' | ply ' + dg.ply;
    if(dg.flip) s += ' | flip';
    dg.extra.forEach(x=>{ s += ' | '+x; });
    return s + ']';
  }
  // v2: a color token, {R} from here on, {/} back to the note's own (any other '{' is text);
  // lit: only those (an old build's plain lines: no escapes, no marks)
  // v2: true, or 'l' for word links only (nbParse: tokens an old build kept in a v1 or plain note)
  function nbParseInline(s, v2, lit){
    const runs = [];
    let b = false, i = false, u = false, col = null, lk = null, buf = '';
    const flush = ()=>{ if(buf){ nbPush(runs, nbRun(buf, b, i, u, col, lk)); buf = ''; } };
    for(let k=0; k<s.length; k++){
      const c = s.charAt(k);
      if(!lit){
        if(c==='\\' && k+1 < s.length){ buf += s.charAt(++k); continue; }
        if(c==='*' && s.charAt(k+1)==='*'){ flush(); b = !b; k++; continue; }
        if(c==='_' && s.charAt(k+1)==='_'){ flush(); u = !u; k++; continue; }
        if(c==='*'){ flush(); i = !i; continue; }
      }
      if(v2===true && c==='{' && s.charAt(k+2)==='}' && (s.charAt(k+1)==='/' || NB_TC_RE.test(s.charAt(k+1)))){
        flush(); col = s.charAt(k+1)==='/' ? null : s.charAt(k+1); k += 2; continue;
      }
      if(v2 && c==='{' && s.charAt(k+1)==='>'){
        const m = NB_WL_TOK.exec(s.slice(k, k+370));
        if(m){ flush(); lk = m[1] || null; k += m[0].length-1; continue; }
      }
      buf += c;
    }
    flush();
    return runs;
  }
  function nbEsc(t, v2){ return t.replace(v2 ? NB_ESC2 : NB_ESC1, '\\$&'); }
  // Between two runs only the marks that change are toggled: those that end
  // (italic, bold, underline), then those that start (underline, bold,
  // italic), so marks nest as they read (__***x***__) and a run of * is at
  // most 3 long, never misread. (Opening and closing every run in full
  // would be: *a* then ***b*** reads back as *a****b***, bold lost.)
  // v2: a color token goes between the marks that end and those that start,
  // only where the color changes ({R}**red bold**{/} plain); none at the end,
  // as the line's end resets it. Its runs are merged first, so a '{' ending
  // one run's text is always followed by a mark or a token, never read as one.
  // A word link's token goes there too, before the color's; its {>} is written
  // at the line's end as well, so what an old build adds after the link stays out.
  function nbSerInline(runs, v2){
    let out = '', b = false, i = false, u = false, col = '', lk = '';
    const to = (nb, ni, nu, nc, nl)=>{
      let g = '';
      if(i && !ni) g += '*';
      if(b && !nb) g += '**';
      if(u && !nu) g += '__';
      if(v2 && nl!==lk) g += '{>'+nl+'}';
      if(v2 && nc!==col && nc!=null) g += '{'+(nc || '/')+'}';
      if(nu && !u) g += '__';
      if(nb && !b) g += '**';
      if(ni && !i) g += '*';
      b = nb; i = ni; u = nu; lk = nl; if(nc!=null) col = nc;
      return g;
    };
    const R = v2 ? nbConcat(runs, []) : runs;
    for(const r of R) if(r.text) out += to(!!r.b, !!r.i, !!r.u, r.c || '', r.l || '') + nbEsc(r.text, v2);
    return out + to(false, false, false, null, '');
  }
  // A note's version: v2 when it uses Heading 2-4, a divider line, a color or a word link, else v1.
  function nbIsV2(B){ return B.some(b=> b.t==='hr' || nbLv(b) > 1 || (!nbIsl(b) && b.runs.some(r=> r.c || r.l))); }
  // A bare U+2063 in a line: one not escaped (n, the markers: 1 or 2), or any (plain text, n 0).
  function nbBareMark(l, n){
    for(let k=0; k<l.length; k++){
      const c = l.charAt(k);
      if(c==='\\' && n){ k++; continue; }
      if(c===NB_MARK) return true;
    }
    return false;
  }
  function nbParse(text){
    const s = String(text==null ? '' : text);
    const plain = ()=> ({ rich:false, blocks: s ? s.split('\n').map(l=> ({ t:'p', runs: l ? [nbRun(l)] : [] })) : [] });
    const wl = NB_WL_PAIR.test(s);
    if(s.indexOf(NB_MARK) < 0 && !wl) return plain();
    const n = s.charAt(0)!==NB_MARK ? 0 : s.charAt(1)===NB_MARK ? 2 : 1, ls = s.slice(n).split('\n');
    // a v2 marker an old build moved into the text (see above): v2 again, the bare U+2063s gone, when
    // that reads something of v2's (else the text as before: a U+2063 pasted into an old textarea)
    if(n < 2 && ls.some(l=> nbBareMark(l, n))){
      const B = nbParseLines(ls, n, true);
      if(nbIsV2(B)) return { rich:true, blocks:B };
    }
    if(!n && wl) return { rich:true, blocks:ls.map(l=> ({ t:'p', runs:nbParseInline(l, 'l', true) })) };     // written plain by an old build (above)
    return n ? { rich:true, blocks:nbParseLines(ls, n, false, wl) } : plain();
  }
  // The lines after the markers (n): v1, v2 (two markers, or a moved one), or (moved, n 0) plain text. wl: v1 with word links (nbParse).
  function nbParseLines(ls, n, moved, wl){
    const v2 = n===2 || moved, inl = v2 || (wl ? 'l' : false);
    let dgs = 0, m;
    const dgOf = (l)=>{ const dg = dgs < NB_MAX_DG ? nbParseDiagram(l) : null; if(dg) dgs++; return dg; };
    return ls.map((L, k)=>{
      const own = moved && L.charAt(0)===NB_MARK;          // the line the moved marker starts: the first line once
      let l = L;
      if(moved && !n){          // from plain text: the old build's lines as they showed, no escapes
        l = L.replace(/\u2063/g, '');
        if(own && l.slice(0, 8)==='[diagram'){ const dg = dgOf(l); if(dg) return { t:'dg', dg }; }
        if(l==='---') return { t:'hr' };
        if((m = /^(#{1,4}) /.exec(l)) && (own || m[1].length > 1)) return nbWithRuns({ t:'h', lv:m[1].length }, nbParseInline(l.slice(m[0].length), true, true));
        if(own && l.slice(0, 2)==='- ') return { t:'li', runs:nbParseInline(l.slice(2), true, true) };
        if(own && (m = /^\d{1,3}\. /.exec(l))) return { t:'ol', runs:nbParseInline(l.slice(m[0].length), true, true) };
        return { t:'p', runs:nbParseInline(l, true, true) };
      }
      if(moved) l = L.replace(/\\[\s\S]|\u2063/g, x=> x===NB_MARK ? '' : x);
      // v2's first line: a diagram is written '\[diagram ...]' (what an old build writes back there)
      if(v2 && (n===2 ? !k : own) && l.slice(0, 9)==='\\[diagram'){
        const dg = dgOf(l.slice(1));
        if(dg) return { t:'dg', dg };
      }
      if(l.slice(0, 8)==='[diagram'){
        const dg = dgOf(l);
        if(dg) return { t:'dg', dg };
        return { t:'p', runs: [nbRun(l)] };          // not a valid diagram: the line as it is
      }
      if(v2 && l==='---') return { t:'hr' };
      if(v2 && (m = /^(#{1,4}) /.exec(l))) return nbWithRuns({ t:'h', lv:m[1].length }, nbParseInline(l.slice(m[0].length), true));
      if(!v2 && l.slice(0, 2)==='# ') return { t:'h', runs:nbParseInline(l.slice(2), inl) };
      if(l.slice(0, 2)==='- ') return { t:'li', runs:nbParseInline(l.slice(2), inl) };
      if((m = /^\d{1,3}\. /.exec(l))) return { t:'ol', runs:nbParseInline(l.slice(m[0].length), inl) };
      return { t:'p', runs:nbParseInline(l, inl) };
    });
  }
  function nbSerialize(doc){
    const B = (doc && doc.blocks) || [];
    if(B.every(b=> b.t==='p' && b.runs.every(r=> !r.b && !r.i && !r.u && !r.c && !r.l))){
      const s = B.map(b=> nbRunsText(b.runs)).join('\n');
      if(!NB_WL_PAIR.test(s) && (s.indexOf(NB_MARK) < 0 || !nbParse(s).rich)) return s;          // plain: the lines verbatim, as a textarea would (rich, escaped, when a U+2063 in them would read as a moved marker, or the text as a word link)
    }
    let v2 = nbIsV2(B), n = 0;
    const write = ()=>{ n = 0; return B.map((b, k)=>{
      if(b.t==='dg'){ n = 0; return (v2 && !k ? '\\' : '')+nbSerDiagram(b.dg); }
      if(b.t==='hr'){ n = 0; return '---'; }
      const inl = nbSerInline(b.runs, v2);
      if(b.t==='ol'){ n++; return Math.min(n, 999)+'. '+inl; }
      n = 0;
      if(b.t==='h') return '#'.repeat(nbLv(b))+' '+inl;
      if(b.t==='li') return '- '+inl;
      // a line of text that reads as markup stays text
      if(v2 ? /^(#{1,4}|-) /.test(inl) || inl==='---' : /^[#-] /.test(inl)) return '\\'+inl;
      const m = /^(\d{1,3})\. /.exec(inl);
      if(m) return m[1]+'\\'+inl.slice(m[1].length);
      if(v2 && !k && inl.slice(0, 9)==='\\[diagram') return '\\[\\'+inl.slice(2);     // text, not v2's first-line diagram
      return inl;
    }).join('\n'); };
    // only empty lines (a heading or bullet with nothing in it, as select-all
    // and Delete leaves): no note, the '' a textarea would give
    if(B.every(b=> !nbIsl(b) && !nbRunsLen(b.runs))) return '';
    let body = write();
    if(!v2 && NB_WL_PAIR.test(body)){ v2 = true; body = write(); }       // text that would read as a word link in v1: v2 escapes it
    return NB_MARK + (v2 ? NB_MARK : '') + body;
  }
  // Nothing to read: blank text, or only blank lines of any kind (divider
  // lines too: a line under nothing isn't a note). Saved as '' (a deleted
  // note), like the plain trim() it extends.
  function nbBlank(text){
    const s = String(text==null ? '' : text);
    if(s.indexOf(NB_MARK) < 0) return !s.trim();
    return nbParse(s).blocks.every(b=> b.t==='hr' || (b.t!=='dg' && !nbRunsText(b.runs).trim()));
  }
  function nbDgTitle(dg){ const l = dg.label.trim(); return l==='Start' ? 'Diagram of the starting position' : (l ? 'Diagram after '+l : 'Diagram'); }
  function nbDgCaption(dg){ const l = dg.label.trim(); return l==='Start' ? 'Starting position' : (l ? 'After '+l : 'Board diagram'); }
  // The readable plain text (the Lichess study copy, copy and paste).
  function nbPlain(text){
    const s = String(text==null ? '' : text);
    if(s.indexOf(NB_MARK) < 0 && !NB_WL_PAIR.test(s)) return s;
    let n = 0;
    return nbParse(s).blocks.map(b=>{
      if(b.t==='dg'){ n = 0; return '['+nbDgTitle(b.dg)+': '+b.dg.fen+']'; }
      if(b.t==='hr'){ n = 0; return '---'; }
      const t = nbRunsText(b.runs);          // headings of every level as their text, colors gone
      if(b.t==='ol'){ n++; return n+'. '+t; }
      n = 0;
      return b.t==='li' ? '- '+t : t;
    }).join('\n');
  }
  // The Game History row's one plain line.
  function nbFirstLine(text){
    const s = String(text==null ? '' : text);
    if(s.indexOf(NB_MARK) < 0 && !NB_WL_PAIR.test(s)){ const l = s.split('\n').find(x=> x.trim()); return l ? l.trim() : ''; }
    let dg = false;
    for(const b of nbParse(s).blocks){
      if(b.t==='hr') continue;
      if(b.t==='dg'){ dg = true; continue; }
      const t = nbRunsText(b.runs).trim();
      if(t) return t;
    }
    return dg ? 'Board diagram' : '';
  }

  // ---- drawing: blocks, runs and diagram islands ----
  function nbEl(tag, cls, text){ const e = document.createElement(tag); if(cls) e.className = cls; if(text!=null) e.textContent = text; return e; }
  function nbAlgIdx(a){ return rcIdx(Number(a.charAt(1))-1, 'abcdefgh'.indexOf(a.charAt(0))); }
  function nbFen4(f){ return String(f || '').split(' ').slice(0, 4).join(' '); }
  function nbMiniBoard(dg){
    const wrap = nbEl('div', 'nb-board-wrap');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', nbDgTitle(dg));
    const grid = nbEl('div', 'nb-board');
    const board = boardFromFENChecks(dg.fen).board;
    for(let row=0; row<8; row++) for(let col=0; col<8; col++){
      const r = dg.flip ? row : 7-row, c = dg.flip ? 7-col : col;
      const sq = nbEl('div', 'sq ' + ((r+c)%2===0 ? 'dark' : 'light'));
      const p = board[rcIdx(r, c)];
      if(p && PIECE_SVG[p.color+p.type.toUpperCase()]){
        const w = nbEl('span', 'piece-wrap');
        w.innerHTML = PIECE_SVG[p.color+p.type.toUpperCase()];     // an app constant
        sq.appendChild(w);
      }
      // dg.coords (2026-12-01, Plans' maneuver board): the rank numbers down the left edge, the file letters along the bottom,
      // as the structure page's board has them (its CSS places .ghp-coord)
      if(dg.coords){
        if(col===0) sq.appendChild(nbEl('span', 'ghp-coord r', String(r + 1)));
        if(row===7) sq.appendChild(nbEl('span', 'ghp-coord f', 'abcdefgh'.charAt(c)));
      }
      grid.appendChild(sq);
    }
    wrap.appendChild(grid);
    const svg = document.createElementNS(ARROW_SVG_NS, 'svg');
    svg.setAttribute('class', 'nb-board-svg');
    svg.setAttribute('viewBox', '0 0 8 8');
    svg.setAttribute('aria-hidden', 'true');
    const at = (alg)=>{ const c = 'abcdefgh'.indexOf(alg.charAt(0)), r = Number(alg.charAt(1))-1; return { x:(dg.flip ? 7-c : c)+0.5, y:(dg.flip ? r : 7-r)+0.5, r, c }; };
    const mk = (tag, attrs)=>{ const e = document.createElementNS(ARROW_SVG_NS, tag); Object.keys(attrs).forEach(k=> e.setAttribute(k, attrs[k])); svg.appendChild(e); return e; };
    dg.squares.forEach(q=>{
      const p = at(q.s);
      if(q.o){
        // an outline only, in a #hex color of the app's own (a CLAMP mark's square, ct*), a light line inside it
        mk('rect', { x:p.x-0.45, y:p.y-0.45, width:0.9, height:0.9, fill:'none', stroke:'rgba(255,255,255,.75)', 'stroke-width':'.16' });
        mk('rect', { x:p.x-0.45, y:p.y-0.45, width:0.9, height:0.9, fill:'none', stroke:String(q.c), 'stroke-width':'.1' });
        return;
      }
      const col = NB_CODES[q.c];
      mk('rect', { x:p.x-0.5, y:p.y-0.5, width:1, height:1, fill:col, 'fill-opacity':'.45' });
      mk('rect', { x:p.x-0.46, y:p.y-0.46, width:0.92, height:0.92, fill:'none', stroke:col, 'stroke-width':'.08' });
    });
    // a note's color code (NB_CODES), or a #hex color of the app's own (a CLAMP letter's, ct*): Repertoire Lab's arrows
    // (annoArrowShape, annoArrowG) as the big boards draw them; the halo (while a profile is on) follows the profile and its
    // 3 px this board's size (nbHaloFit)
    const halo = annoHaloOn();
    dg.arrows.forEach(a=>{
      const hex = /^#[0-9a-f]{6}$/i.test(String(a.c)), A = at(a.f), Z = at(a.t), col = hex ? String(a.c) : NB_CODES[a.c];
      const sh = annoArrowShape(A.x, A.y, Z.x, Z.y, Z.r-A.r, Z.c-A.c, 1);
      if(!sh) return;
      svg.appendChild(annoArrowG(sh, col, { shaft:ARROW_SHAFT, halo: halo ? annoHaloOf(col) : null, haloShaft:ARROW_SHAFT + 0.1, haloHead:0.1, op:annoArrowOp(col), units:true }));
    });
    if(dg.arrows.length) nbHaloFit(svg);
    wrap.appendChild(svg);
    return wrap;
  }
  // A mini board's arrow halos are 3 px on screen, as on the big boards (RL's are px). Their widths (square units times
  // ARROW_UNIT_K, inside the arrow's own scaled group; see annoArrowUnits) follow the board's size (drawn at 30 px a
  // square until it has one), and their color follows the arrow profile (none in Default). Every
  // mini board with arrows is watched, from before it is on the page (one put on a frame or two later fits when it gets
  // there) for as long as it lives: one taken off and put back (a moved diagram, a kept row) fits again, at its new size
  // and the profile of the moment. A watched board that is dropped is still collected: a ResizeObserver holds its boards
  // weakly (Chrome, Safari). A profile switch recolors the ones on the page at once (setAnnoProfile, nbHaloSyncAll).
  var nbHaloRO = null;
  function nbHaloSync(svg, w){
    const on = annoHaloOn(), px = w > 0 ? 8 / w : 0;
    Array.from(svg.children).forEach(g=>{
      if(g.tagName!=='g' || g.hasAttribute('class') || g.children.length!==4) return;      // (the Tactics tab's tx-arrow: its own white edge)
      const h = on ? annoHaloOf(g.children[2].getAttribute('stroke')) : 'none';
      if(g.children[0].getAttribute('stroke')!==h){ g.children[0].setAttribute('stroke', h); g.children[1].setAttribute('stroke', h); }
      if(px){ g.children[0].setAttribute('stroke-width', String((ARROW_SHAFT + 3*px)*ARROW_UNIT_K)); g.children[1].setAttribute('stroke-width', String(3*px*ARROW_UNIT_K)); }
    });
  }
  function nbHaloFit(svg){
    if(typeof ResizeObserver!=='function') return;
    if(!nbHaloRO) nbHaloRO = new ResizeObserver(es=> es.forEach(en=>{
      const w = en.contentRect.width;
      if(w > 0 && en.target.isConnected) nbHaloSync(en.target, w);
    }));
    nbHaloRO.observe(svg);
  }
  function nbHaloSyncAll(){ document.querySelectorAll('svg.nb-board-svg').forEach(s=> nbHaloSync(s, 0)); }
  // ctx: 'review' (Go to position + remove), 'popup' (Open the game here + remove), 'ro' (read-only)
  function nbIsland(dg, ctx){
    const el = nbEl('div', 'nb-dg');
    el.setAttribute('data-b', 'dg');
    el.setAttribute('contenteditable', 'false');
    nbDgData.set(el, dg);
    el.appendChild(nbMiniBoard(dg));
    const foot = nbEl('div', 'nb-dg-foot');
    foot.appendChild(nbEl('span', 'nb-dg-cap', nbDgCaption(dg)));
    const btn = (cls, text)=>{ const b = nbEl('button', cls, text); b.type = 'button'; foot.appendChild(b); return b; };
    if(ctx==='review') btn('nb-dg-go', 'Go to position');
    else if(ctx==='popup') btn('nb-dg-open', 'Open the game here');
    if(ctx==='review' || ctx==='popup'){
      const x = btn('nb-dg-x', '\u00d7');
      x.setAttribute('aria-label', 'Remove diagram');
      x.title = 'Remove diagram';
    }
    el.appendChild(foot);
    return el;
  }
  // a divider line: an island like a diagram (the caret goes around it, Backspace or Delete next to it removes it).
  // The line is a real <hr> in it: an empty island gave the caret two invisible stops beside it.
  function nbHrEl(){
    const el = nbEl('div', 'nb-hr');
    el.setAttribute('data-b', 'hr');
    el.setAttribute('contenteditable', 'false');
    el.setAttribute('role', 'separator');
    el.appendChild(document.createElement('hr')).setAttribute('aria-hidden', 'true');
    nbHrEls.add(el);
    return el;
  }
  function nbRunNode(r){
    let n = document.createTextNode(r.text);
    if(r.i){ const e = document.createElement('i'); e.appendChild(n); n = e; }
    if(r.b){ const e = document.createElement('b'); e.appendChild(n); n = e; }
    if(r.u){ const e = document.createElement('u'); e.appendChild(n); n = e; }
    if(r.l){ const e = document.createElement('a'); e.className = 'nb-wl'; e.setAttribute('data-l', r.l); e.appendChild(n); n = e; }     // a word link: no href, no look of its own (hvWlDraw)
    if(r.c && NB_TC_RE.test(r.c)){ const e = document.createElement('span'); e.className = 'nb-c-'+r.c; e.appendChild(n); n = e; }     // outermost: its underline takes the color
    return n;
  }
  function nbBlockEl(b, ctx, num){
    if(b.t==='dg') return nbIsland(b.dg, ctx);
    if(b.t==='hr') return nbHrEl();
    const d = document.createElement('div');
    d.setAttribute('data-b', b.t);
    if(nbLv(b) > 1) d.setAttribute('data-lv', String(nbLv(b)));
    if(b.t==='ol') d.setAttribute('data-n', String(num));
    if(b.runs.length) b.runs.forEach(r=> d.appendChild(nbRunNode(r)));
    else d.appendChild(document.createElement('br'));          // keeps an empty line's height (and a place for the caret)
    return d;
  }
  function nbRenderBlocks(root, blocks, ctx){
    root.textContent = '';
    const B = blocks.length ? blocks : [{ t:'p', runs:[] }];
    let n = 0;
    B.forEach(b=>{ n = b.t==='ol' ? n+1 : 0; root.appendChild(nbBlockEl(b, ctx, n)); });
  }
  // A note shown read-only (the conflict box): a plain note exactly as
  // before (its text), a rich one through the same renderer.
  function nbShowText(el, text){
    const s = String(text==null ? '' : text);
    const P = nbParse(s);
    if(!P.rich){ el.classList.remove('nb-ro'); el.textContent = s; return; }
    el.classList.add('nb-ro');
    nbRenderBlocks(el, P.blocks, 'ro');
  }

  // ---- reading the DOM back (the editor's own, or pasted HTML) ----
  var NB_SKIP = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|HEAD|TITLE|META|LINK|BASE|IFRAME|FRAME|FRAMESET|OBJECT|EMBED|APPLET|SVG|MATH|CANVAS|VIDEO|AUDIO|SOURCE|TRACK|IMG|PICTURE|MAP|AREA|SELECT|TEXTAREA|INPUT|BUTTON|OPTION|DATALIST|PARAM|WBR)$/;
  var NB_BLOCK = /^(P|DIV|BLOCKQUOTE|PRE|SECTION|ARTICLE|HEADER|FOOTER|ASIDE|NAV|MAIN|FIGURE|FIGCAPTION|ADDRESS|DL|DT|DD|UL|OL|MENU|TABLE|THEAD|TBODY|TFOOT|TR|CAPTION|DETAILS|SUMMARY|FORM|FIELDSET|LEGEND|CENTER)$/;
  // The letter whose color (this skin's --nb-c-X) a CSS color is, or null. Chrome types on in
  // a deleted word's color as <font color> or a style color (its typing style), not our span.
  function nbTcOfColor(css){
    const probe = nbEl('span');
    probe.style.display = 'none';
    document.documentElement.appendChild(probe);
    try{
      const rgb = (v)=>{ probe.style.color = ''; probe.style.color = v; return probe.style.color ? getComputedStyle(probe).color : ''; };
      const want = rgb(css);
      if(!want) return null;
      const root = getComputedStyle(document.documentElement);
      return NB_TCODES.find(c=> rgb(root.getPropertyValue('--nb-c-'+c).trim())===want) || null;
    } finally { probe.remove(); }
  }
  // A text color only from our own markup: the editor's color spans, or (pasted) the
  // data-nb-c our copy writes, one of the nine letters; any other page's colors (style,
  // <font>) are dropped. In the editor's own DOM, Chrome's typing style in one of our
  // colors is that color again (a red word deleted and typed over stays red, as bold does).
  function nbMarksOf(el, m, paste){
    const tag = el.tagName.toUpperCase();
    let b = m.b, i = m.i, u = m.u, c = m.c || null, l = m.l || null;
    if(paste){ const x = el.getAttribute('data-nb-c'); if(x && NB_TC_RE.test(x)) c = x; const y = nbWlPasted(el.getAttribute('data-nb-l')); if(y) l = y; }
    else {
      if(tag==='A'){ const x = el.getAttribute('data-l'); if(x && NB_WL_REF.test(x)) l = x; }
      const x = tag==='SPAN' ? /^nb-c-([GRBYOPKLN])$/.exec(el.getAttribute('class') || '') : null;
      if(x) c = x[1];
      else {
        const fc = (el.style && el.style.color) || (tag==='FONT' ? el.getAttribute('color') : '');
        const y = fc ? nbTcOfColor(fc) : null;
        if(y) c = y;
      }
    }
    if(tag==='B' || tag==='STRONG') b = true;
    else if(tag==='I' || tag==='EM' || tag==='CITE' || tag==='DFN' || tag==='VAR') i = true;
    else if(tag==='U' || tag==='INS') u = true;
    const st = el.style;              // the element's own declarations (Chrome's merge spans, Google Docs' wrappers)
    if(st){
      const fw = st.fontWeight;
      if(fw) b = fw==='bold' || fw==='bolder' || Number(fw) >= 600;
      const fs = st.fontStyle;
      if(fs) i = fs==='italic' || fs==='oblique';
      const td = st.textDecorationLine || st.textDecoration;
      if(td) u = td.indexOf('underline') >= 0;
    }
    return { b, i, u, c, l };
  }
  // A block's type: 'p', 'li', 'ol', or 'h' / 'h2' / 'h3' / 'h4' (a heading and its level; nbFromDom's start() makes the block).
  // Pasted, <h1> to <h4> keep their level (our own copy writes them so), <h5> and <h6> are a Heading 4.
  function nbBlockType(el, tag, t, paste){
    if(!paste && tag==='DIV'){
      const x = el.getAttribute('data-b');
      if(x==='h'){ const lv = el.getAttribute('data-lv') || ''; return /^[234]$/.test(lv) ? 'h'+lv : 'h'; }
      if(x==='p' || x==='li' || x==='ol') return x;
    }
    const hm = /^H([1-6])$/.exec(tag);
    if(hm) return hm[1]==='1' ? 'h' : 'h'+Math.min(4, Number(hm[1]));
    if(tag==='LI'){ const p = el.parentElement; return p && p.tagName.toUpperCase()==='OL' ? 'ol' : 'li'; }
    if(NB_BLOCK.test(tag)) return (t==='li' || t==='ol' || (!paste && t)) ? t : 'p';
    return null;
  }
  // The model a DOM tree holds. points: DOM positions to map to model
  // positions {k, o} (hit[]), e.g. the selection. paste: HTML from the
  // clipboard (whitespace collapses, empty blocks drop, tags we don't keep
  // give only their text, scripts and styles give nothing).
  function nbFromDom(root, opts){
    opts = opts || {};
    const paste = !!opts.paste, pts = opts.points || [];
    const blocks = [], hit = pts.map(()=> null);
    let cur = null, pend = [];
    const start = (t, br)=>{
      const hm = /^h([234])$/.exec(t);
      cur = hm ? { t:'h', lv:Number(hm[1]), runs:[] } : { t, runs:[] };
      if(br) cur.br = true;
      blocks.push(cur);
      if(pend.length){ pend.forEach(j=>{ hit[j] = { k:blocks.length-1, o:0 }; }); pend = []; }
    };
    const point = (node, off)=>{
      for(let j=0; j<pts.length; j++){
        if(hit[j]!=null || pts[j].node!==node || pts[j].off!==off) continue;
        if(cur) hit[j] = { k:blocks.length-1, o:nbRunsLen(cur.runs) };
        else if(pend.indexOf(j) < 0) pend.push(j);
      }
    };
    const text = (node, m, t, pre)=>{
      let s = node.nodeValue || '';
      if(paste){
        s = s.replace(/[\u2063\r\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
        if(!pre){
          s = s.replace(/[ \t\n\f]+/g, ' ');
          if(!cur && !s.trim()) return;
          if(!cur) s = s.replace(/^ +/, '');
        }
        if(pre && s.indexOf('\n') >= 0){
          s.split('\n').forEach((part, i)=>{
            if(i){ if(!cur) start(t || 'p', true); cur = null; }
            if(part){ if(!cur) start(t || 'p'); nbPush(cur.runs, nbRun(part, m.b, m.i, m.u, m.c, m.l)); }
          });
          return;
        }
      }
      for(let j=0; j<pts.length; j++){
        if(hit[j]!=null || pts[j].node!==node) continue;
        if(!s && !cur){ if(pend.indexOf(j) < 0) pend.push(j); continue; }
        if(!cur) start(t || 'p');
        hit[j] = { k:blocks.length-1, o:nbRunsLen(cur.runs) + Math.min(pts[j].off, s.length) };
      }
      if(!s) return;
      if(!cur) start(t || 'p');
      nbPush(cur.runs, nbRun(s, m.b, m.i, m.u, m.c, m.l));
    };
    const walk = (node, m, t, pre)=>{
      let idx = 0;
      for(let c = node.firstChild; c; c = c.nextSibling, idx++){
        if(pts.length) point(node, idx);
        if(c.nodeType===3){ text(c, m, t, pre); continue; }
        if(c.nodeType!==1) continue;
        // an island (ours: a diagram, a divider line), or a pasted <hr>: a divider line
        if((!paste && nbIslEl(c)) || c.tagName.toUpperCase()==='HR'){
          cur = null;
          blocks.push(!paste && nbDgData.has(c) ? { t:'dg', dg:nbDgData.get(c) } : { t:'hr' });
          const k = blocks.length-1;
          pend.forEach(j=>{ hit[j] = { k, o:0 }; }); pend = [];
          pts.forEach((p, j)=>{ if(hit[j]==null && c.contains(p.node)) hit[j] = { k, o:0 }; });
          continue;
        }
        const tag = c.tagName.toUpperCase();
        if(NB_SKIP.test(tag)) continue;
        if(tag==='BR'){ if(!cur) start(t || 'p', true); cur = null; continue; }
        const bt = nbBlockType(c, tag, t, paste);
        if(bt){
          cur = null;
          const n0 = blocks.length;
          walk(c, m, bt, pre || tag==='PRE');
          if(!paste && node===root && blocks.length===n0) start(bt, true);     // our empty line keeps its place
          cur = null;
          continue;
        }
        if(paste && (tag==='TD' || tag==='TH') && cur && nbRunsLen(cur.runs)) nbPush(cur.runs, nbRun(' ', m.b, m.i, m.u, m.c, m.l));
        walk(c, nbMarksOf(c, m, paste), t, pre);
      }
      if(pts.length) point(node, idx);
    };
    walk(root, { b:false, i:false, u:false, c:null, l:null }, null, false);
    if(pend.length){
      if(!blocks.length) start('p');
      const e = nbEndPos(blocks);
      pend.forEach(j=>{ hit[j] = e; });
    }
    for(let j=0; j<hit.length; j++) if(hit[j]==null && pts[j]) hit[j] = nbEndPos(blocks);
    return { blocks, hit };
  }
  function nbCleanPaste(blocks){
    const out = [];
    blocks.forEach(b=>{
      if(nbIsl(b)){ out.push(b); return; }
      let runs = b.runs.slice();
      if(runs.length){ runs[0] = nbRun(runs[0].text.replace(/^ +/, ''), runs[0].b, runs[0].i, runs[0].u, runs[0].c, runs[0].l); const L = runs.length-1; runs[L] = nbRun(runs[L].text.replace(/ +$/, ''), runs[L].b, runs[L].i, runs[L].u, runs[L].c, runs[L].l); runs = runs.filter(r=> r.text); }
      if(!runs.length && !b.br) return;          // an empty HTML block isn't a line
      const txt = nbRunsText(runs);
      if(b.t==='p' && txt.slice(0, 8)==='[diagram' && runs.every(r=> !r.b && !r.i && !r.u && !r.c)){
        const dg = nbParseDiagram(txt);
        if(dg){ out.push({ t:'dg', dg }); return; }
      }
      out.push(nbWithRuns(b, runs));
    });
    return out;
  }
  function nbFromHtml(html){
    const doc = new DOMParser().parseFromString(String(html), 'text/html');     // inert: nothing runs or loads
    return nbCleanPaste(nbFromDom(doc.body, { paste:true }).blocks);
  }
